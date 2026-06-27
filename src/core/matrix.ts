import { ALIGNMENT_PATTERN_POSITIONS, ecLevelBits, ErrorCorrectionLevel, moduleCountForVersion } from "./tables.js";

export const enum ModuleType {
  Unset = 0,
  FinderPattern = 1,
  Separator = 2,
  TimingPattern = 3,
  AlignmentPattern = 4,
  FormatInfo = 5,
  VersionInfo = 6,
  Data = 7,
  QuietZone = 8,
}

export interface Module {
  dark: boolean;
  type: ModuleType;
  /** True if this module is reserved (function pattern) and must not be touched by data placement or masking-eligibility for data. */
  reserved: boolean;
}

export class QRMatrix {
  readonly size: number;
  readonly version: number;
  private modules: (Module | null)[][];

  constructor(version: number) {
    this.version = version;
    this.size = moduleCountForVersion(version);
    this.modules = Array.from({ length: this.size }, () => new Array(this.size).fill(null));
  }

  get(row: number, col: number): Module | null {
    return this.modules[row]?.[col] ?? null;
  }

  set(row: number, col: number, dark: boolean, type: ModuleType, reserved = true): void {
    if (row < 0 || row >= this.size || col < 0 || col >= this.size) return;
    this.modules[row][col] = { dark, type, reserved };
  }

  isReserved(row: number, col: number): boolean {
    return this.modules[row]?.[col]?.reserved ?? false;
  }

  /** Places the 7x7 finder pattern (with separator) at the given top-left anchor. */
  placeFinderPattern(topRow: number, topCol: number): void {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const row = topRow + r;
        const col = topCol + c;
        if (row < 0 || row >= this.size || col < 0 || col >= this.size) continue;
        if (r >= 0 && r <= 6 && c >= 0 && c <= 6) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          const dark = isBorder || isCenter;
          this.set(row, col, dark, ModuleType.FinderPattern);
        } else {
          this.set(row, col, false, ModuleType.Separator);
        }
      }
    }
  }

  placeAlignmentPattern(centerRow: number, centerCol: number): void {
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const isBorder = r === -2 || r === 2 || c === -2 || c === 2;
        const isCenter = r === 0 && c === 0;
        const dark = isBorder || isCenter;
        this.set(centerRow + r, centerCol + c, dark, ModuleType.AlignmentPattern);
      }
    }
  }

  placeAllAlignmentPatterns(): void {
    const positions = ALIGNMENT_PATTERN_POSITIONS[this.version] ?? [];
    for (const row of positions) {
      for (const col of positions) {
        // Skip positions that overlap the finder patterns (top-left, top-right, bottom-left).
        const overlapsFinder =
          (row <= 8 && col <= 8) ||
          (row <= 8 && col >= this.size - 9) ||
          (row >= this.size - 9 && col <= 8);
        if (overlapsFinder) continue;
        this.placeAlignmentPattern(row, col);
      }
    }
  }

  placeTimingPatterns(): void {
    for (let i = 8; i < this.size - 8; i++) {
      const dark = i % 2 === 0;
      if (!this.get(6, i)) this.set(6, i, dark, ModuleType.TimingPattern);
      if (!this.get(i, 6)) this.set(i, 6, dark, ModuleType.TimingPattern);
    }
  }

  /** Reserves format info areas (filled in later) and the dark module fixed at (4*version+9, 8). */
  reserveFormatInfoAreas(): void {
    for (let i = 0; i <= 8; i++) {
      if (!this.get(8, i)) this.set(8, i, false, ModuleType.FormatInfo);
      if (!this.get(i, 8)) this.set(i, 8, false, ModuleType.FormatInfo);
    }
    for (let i = 0; i < 8; i++) {
      this.set(8, this.size - 1 - i, false, ModuleType.FormatInfo);
      this.set(this.size - 1 - i, 8, false, ModuleType.FormatInfo);
    }
    // The fixed dark module, present in every version, always at (4V+9, 8).
    this.set(4 * this.version + 9, 8, true, ModuleType.FormatInfo);
  }

  /**
   * Places the 18-bit version information blocks, required for versions 7 and above
   * (ISO/IEC 18004 §7.10). Two identical 6x3 / 3x6 copies: one above the bottom-left
   * finder pattern, one to the left of the top-right finder pattern. Must be called
   * before placeData() so the zigzag placement correctly skips these reserved cells.
   */
  placeVersionInfo(): void {
    if (this.version < 7) return;
    const bits = computeVersionInfoBits(this.version);
    // 18 bits arranged as a 6 (rows) x 3 (cols) block, bit i at (row, col) = (i % 6, i / 6 floored... )
    // per spec: module (row, col) for the bottom-left copy is at column = i % 3, row = i / 3 (0-indexed
    // from the block's top-left), placed in the size-11..size-9 columns, rows 0..5.
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >> i) & 1) === 1;
      const row = Math.floor(i / 3);
      const col = i % 3;
      // Top-right copy: rows 0-5, cols (size-11)..(size-9)
      this.set(row, this.size - 11 + col, bit, ModuleType.VersionInfo);
      // Bottom-left copy: rows (size-11)..(size-9), cols 0-5 (transposed)
      this.set(this.size - 11 + col, row, bit, ModuleType.VersionInfo);
    }
  }

  placeFormatInfo(level: ErrorCorrectionLevel, maskPattern: number): void {
    const bits = computeFormatBits(level, maskPattern);
    for (let i = 0; i < 15; i++) {
      // Bit 14 (MSB) is placed first in the sequence, per ISO/IEC 18004 Figure 25.
      const bit = ((bits >> (14 - i)) & 1) === 1;
      // Around top-left finder
      if (i < 6) {
        this.set(i, 8, bit, ModuleType.FormatInfo);
      } else if (i < 8) {
        this.set(i + 1, 8, bit, ModuleType.FormatInfo);
      } else {
        this.set(8, this.size - 15 + i, bit, ModuleType.FormatInfo);
      }
      // Mirror copy
      if (i < 8) {
        this.set(8, this.size - 1 - i, bit, ModuleType.FormatInfo);
      } else {
        this.set(this.size - 15 + i, 8, bit, ModuleType.FormatInfo);
      }
    }
  }

  /** Zigzag-places data bits into all non-reserved modules, per ISO/IEC 18004 §7.7.3. */
  placeData(dataBits: (0 | 1)[]): void {
    let bitIndex = 0;
    let upward = true;
    let col = this.size - 1;

    while (col > 0) {
      if (col === 6) col--; // skip the vertical timing column entirely

      for (let i = 0; i < this.size; i++) {
        const row = upward ? this.size - 1 - i : i;
        for (const c of [col, col - 1]) {
          if (this.isReserved(row, c)) continue;
          const bit = bitIndex < dataBits.length ? dataBits[bitIndex] : 0;
          this.set(row, c, bit === 1, ModuleType.Data, false);
          bitIndex++;
        }
      }
      upward = !upward;
      col -= 2;
    }
  }

  /** Applies one of the 8 standard masks (XOR'd only onto non-reserved/data modules). */
  applyMask(maskPattern: number): void {
    const maskFn = MASK_FUNCTIONS[maskPattern];
    for (let row = 0; row < this.size; row++) {
      for (let col = 0; col < this.size; col++) {
        const m = this.get(row, col);
        if (!m || m.reserved) continue;
        if (maskFn(row, col)) {
          this.modules[row][col] = { ...m, dark: !m.dark };
        }
      }
    }
  }

  toDarkGrid(): boolean[][] {
    return this.modules.map((row) => row.map((m) => m?.dark ?? false));
  }

  toTypeGrid(): ModuleType[][] {
    return this.modules.map((row) => row.map((m) => m?.type ?? ModuleType.Unset));
  }

  clone(): QRMatrix {
    const copy = new QRMatrix(this.version);
    copy.modules = this.modules.map((row) => row.map((m) => (m ? { ...m } : null)));
    return copy;
  }
}

const MASK_FUNCTIONS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r, _c) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

const FORMAT_GENERATOR = 0b10100110111;
const FORMAT_MASK = 0b101010000010010;

const VERSION_INFO_GENERATOR = 0b1111100100101;
const VERSION_INFO_MASK = 0; // version info, unlike format info, is not XOR-masked

/** Computes the 18-bit version info field (6 data bits + 12 BCH error correction bits), per §7.10. */
function computeVersionInfoBits(version: number): number {
  let remainder = version << 12; // 6 data bits, shifted to leave room for 12 BCH bits
  for (let i = 17; i >= 12; i--) {
    if ((remainder >> i) & 1) {
      remainder ^= VERSION_INFO_GENERATOR << (i - 12);
    }
  }
  return ((version << 12) | remainder) ^ VERSION_INFO_MASK;
}

function computeFormatBits(level: ErrorCorrectionLevel, maskPattern: number): number {
  const data = (ecLevelBits(level) << 3) | maskPattern; // 5 data bits
  let remainder = data << 10; // shift up to make room for 10 BCH remainder bits
  for (let i = 14; i >= 10; i--) {
    if ((remainder >> i) & 1) {
      remainder ^= FORMAT_GENERATOR << (i - 10);
    }
  }
  const bits = ((data << 10) | remainder) ^ FORMAT_MASK;
  return bits;
}

/** Computes the standard QR penalty score (lower is better) for mask evaluation, per §7.8.3. */
export function penaltyScore(grid: boolean[][]): number {
  const size = grid.length;
  let score = 0;

  // Rule 1: runs of 5+ same-color modules in a row/column.
  for (let r = 0; r < size; r++) {
    score += runPenalty(grid[r]);
    score += runPenalty(grid.map((row) => row[r]));
  }

  // Rule 2: 2x2 blocks of same color.
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // Rule 3: finder-like patterns (1:1:3:1:1 dark-light ratio) in rows/columns.
  const pattern1 = [true, false, true, true, true, false, true, false, false, false, false];
  const pattern2 = [false, false, false, false, true, false, true, true, true, false, true];
  for (let r = 0; r < size; r++) {
    score += findPatternMatches(grid[r], pattern1) * 40;
    score += findPatternMatches(grid[r], pattern2) * 40;
  }
  for (let c = 0; c < size; c++) {
    const col = grid.map((row) => row[c]);
    score += findPatternMatches(col, pattern1) * 40;
    score += findPatternMatches(col, pattern2) * 40;
  }

  // Rule 4: overall dark module ratio deviation from 50%.
  let darkCount = 0;
  for (const row of grid) for (const v of row) if (v) darkCount++;
  const percentDark = (darkCount / (size * size)) * 100;
  const deviation = Math.abs(percentDark - 50);
  score += Math.floor(deviation / 5) * 10;

  return score;
}

function runPenalty(line: boolean[]): number {
  let score = 0;
  let runLength = 1;
  for (let i = 1; i < line.length; i++) {
    if (line[i] === line[i - 1]) {
      runLength++;
    } else {
      if (runLength >= 5) score += runLength - 2;
      runLength = 1;
    }
  }
  if (runLength >= 5) score += runLength - 2;
  return score;
}

function findPatternMatches(line: boolean[], pattern: boolean[]): number {
  let count = 0;
  for (let i = 0; i <= line.length - pattern.length; i++) {
    let matches = true;
    for (let j = 0; j < pattern.length; j++) {
      if (line[i + j] !== pattern[j]) {
        matches = false;
        break;
      }
    }
    if (matches) count++;
  }
  return count;
}
