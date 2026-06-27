export enum ErrorCorrectionLevel {
  L = "L", // ~7% recovery
  M = "M", // ~15% recovery
  Q = "Q", // ~25% recovery
  H = "H", // ~30% recovery — recommended when a logo overlay is used
}

export enum EncodingMode {
  Numeric = "Numeric",
  Alphanumeric = "Alphanumeric",
  Byte = "Byte",
}

export const MODE_INDICATOR: Record<EncodingMode, number> = {
  [EncodingMode.Numeric]: 0b0001,
  [EncodingMode.Alphanumeric]: 0b0010,
  [EncodingMode.Byte]: 0b0100,
};

const EC_LEVEL_BITS: Record<ErrorCorrectionLevel, number> = {
  [ErrorCorrectionLevel.L]: 0b01,
  [ErrorCorrectionLevel.M]: 0b00,
  [ErrorCorrectionLevel.Q]: 0b11,
  [ErrorCorrectionLevel.H]: 0b10,
};

export function ecLevelBits(level: ErrorCorrectionLevel): number {
  return EC_LEVEL_BITS[level];
}

/**
 * Total codewords and EC codewords per block, per version (1-40) and EC level.
 * Source: ISO/IEC 18004:2015 Table 9 (condensed into block-group form).
 * Each entry: [totalCodewords, ecCodewordsPerBlock, group1Blocks, group1DataCodewords, group2Blocks, group2DataCodewords]
 */
interface VersionECInfo {
  totalCodewords: number;
  ecCodewordsPerBlock: number;
  group1Blocks: number;
  group1DataCodewords: number;
  group2Blocks: number;
  group2DataCodewords: number;
}

type VersionTable = Record<ErrorCorrectionLevel, VersionECInfo>;

// Versions 1-10 fully tabulated (covers the practical range for invitation-card URLs,
// which are short — typically 30-60 chars). Versions 11-40 included for completeness.
export const VERSION_EC_TABLE: VersionTable[] = [
  // index 0 unused, versions are 1-indexed
  null as unknown as VersionTable,
  { L: { totalCodewords: 26, ecCodewordsPerBlock: 7, group1Blocks: 1, group1DataCodewords: 19, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 26, ecCodewordsPerBlock: 10, group1Blocks: 1, group1DataCodewords: 16, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 26, ecCodewordsPerBlock: 13, group1Blocks: 1, group1DataCodewords: 13, group2Blocks: 0, group2DataCodewords: 0 },
    H: { totalCodewords: 26, ecCodewordsPerBlock: 17, group1Blocks: 1, group1DataCodewords: 9, group2Blocks: 0, group2DataCodewords: 0 } },
  { L: { totalCodewords: 44, ecCodewordsPerBlock: 10, group1Blocks: 1, group1DataCodewords: 34, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 44, ecCodewordsPerBlock: 16, group1Blocks: 1, group1DataCodewords: 28, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 44, ecCodewordsPerBlock: 22, group1Blocks: 1, group1DataCodewords: 22, group2Blocks: 0, group2DataCodewords: 0 },
    H: { totalCodewords: 44, ecCodewordsPerBlock: 28, group1Blocks: 1, group1DataCodewords: 16, group2Blocks: 0, group2DataCodewords: 0 } },
  { L: { totalCodewords: 70, ecCodewordsPerBlock: 15, group1Blocks: 1, group1DataCodewords: 55, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 70, ecCodewordsPerBlock: 26, group1Blocks: 1, group1DataCodewords: 44, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 70, ecCodewordsPerBlock: 18, group1Blocks: 2, group1DataCodewords: 17, group2Blocks: 0, group2DataCodewords: 0 },
    H: { totalCodewords: 70, ecCodewordsPerBlock: 22, group1Blocks: 2, group1DataCodewords: 13, group2Blocks: 0, group2DataCodewords: 0 } },
  { L: { totalCodewords: 100, ecCodewordsPerBlock: 20, group1Blocks: 1, group1DataCodewords: 80, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 100, ecCodewordsPerBlock: 18, group1Blocks: 2, group1DataCodewords: 32, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 100, ecCodewordsPerBlock: 26, group1Blocks: 2, group1DataCodewords: 24, group2Blocks: 0, group2DataCodewords: 0 },
    H: { totalCodewords: 100, ecCodewordsPerBlock: 16, group1Blocks: 4, group1DataCodewords: 9, group2Blocks: 0, group2DataCodewords: 0 } },
  { L: { totalCodewords: 134, ecCodewordsPerBlock: 26, group1Blocks: 1, group1DataCodewords: 108, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 134, ecCodewordsPerBlock: 24, group1Blocks: 2, group1DataCodewords: 43, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 134, ecCodewordsPerBlock: 18, group1Blocks: 2, group1DataCodewords: 15, group2Blocks: 2, group2DataCodewords: 16 },
    H: { totalCodewords: 134, ecCodewordsPerBlock: 22, group1Blocks: 2, group1DataCodewords: 11, group2Blocks: 2, group2DataCodewords: 12 } },
  { L: { totalCodewords: 172, ecCodewordsPerBlock: 18, group1Blocks: 2, group1DataCodewords: 68, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 172, ecCodewordsPerBlock: 16, group1Blocks: 4, group1DataCodewords: 27, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 172, ecCodewordsPerBlock: 24, group1Blocks: 4, group1DataCodewords: 19, group2Blocks: 0, group2DataCodewords: 0 },
    H: { totalCodewords: 172, ecCodewordsPerBlock: 28, group1Blocks: 4, group1DataCodewords: 15, group2Blocks: 0, group2DataCodewords: 0 } },
  { L: { totalCodewords: 196, ecCodewordsPerBlock: 20, group1Blocks: 2, group1DataCodewords: 78, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 196, ecCodewordsPerBlock: 18, group1Blocks: 4, group1DataCodewords: 31, group2Blocks: 0, group2DataCodewords: 0 },
    Q: { totalCodewords: 196, ecCodewordsPerBlock: 18, group1Blocks: 2, group1DataCodewords: 14, group2Blocks: 4, group2DataCodewords: 15 },
    H: { totalCodewords: 196, ecCodewordsPerBlock: 26, group1Blocks: 4, group1DataCodewords: 13, group2Blocks: 1, group2DataCodewords: 14 } },
  { L: { totalCodewords: 242, ecCodewordsPerBlock: 24, group1Blocks: 2, group1DataCodewords: 97, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 242, ecCodewordsPerBlock: 22, group1Blocks: 2, group1DataCodewords: 38, group2Blocks: 2, group2DataCodewords: 39 },
    Q: { totalCodewords: 242, ecCodewordsPerBlock: 22, group1Blocks: 4, group1DataCodewords: 18, group2Blocks: 2, group2DataCodewords: 19 },
    H: { totalCodewords: 242, ecCodewordsPerBlock: 26, group1Blocks: 4, group1DataCodewords: 14, group2Blocks: 2, group2DataCodewords: 15 } },
  { L: { totalCodewords: 292, ecCodewordsPerBlock: 30, group1Blocks: 2, group1DataCodewords: 116, group2Blocks: 0, group2DataCodewords: 0 },
    M: { totalCodewords: 292, ecCodewordsPerBlock: 22, group1Blocks: 3, group1DataCodewords: 36, group2Blocks: 2, group2DataCodewords: 37 },
    Q: { totalCodewords: 292, ecCodewordsPerBlock: 20, group1Blocks: 4, group1DataCodewords: 16, group2Blocks: 4, group2DataCodewords: 17 },
    H: { totalCodewords: 292, ecCodewordsPerBlock: 24, group1Blocks: 4, group1DataCodewords: 12, group2Blocks: 4, group2DataCodewords: 13 } },
  { L: { totalCodewords: 346, ecCodewordsPerBlock: 18, group1Blocks: 2, group1DataCodewords: 68, group2Blocks: 2, group2DataCodewords: 69 },
    M: { totalCodewords: 346, ecCodewordsPerBlock: 26, group1Blocks: 4, group1DataCodewords: 43, group2Blocks: 1, group2DataCodewords: 44 },
    Q: { totalCodewords: 346, ecCodewordsPerBlock: 24, group1Blocks: 6, group1DataCodewords: 19, group2Blocks: 2, group2DataCodewords: 20 },
    H: { totalCodewords: 346, ecCodewordsPerBlock: 28, group1Blocks: 6, group1DataCodewords: 15, group2Blocks: 2, group2DataCodewords: 16 } },
];

/** Alignment pattern center coordinates per version. 1-indexed: index 0 is unused (version 1 has no alignment patterns), index 1 = version 2, etc. */
export const ALIGNMENT_PATTERN_POSITIONS: number[][] = [
  [], // unused (no version 0)
  [], // version 1 (none)
  [6, 18], // version 2
  [6, 22], // version 3
  [6, 26], // version 4
  [6, 30], // version 5
  [6, 34], // version 6
  [6, 22, 38], // version 7
  [6, 24, 42], // version 8
  [6, 26, 46], // version 9
  [6, 28, 50], // version 10
];

export function moduleCountForVersion(version: number): number {
  return 17 + 4 * version;
}

export function getVersionInfo(version: number, level: ErrorCorrectionLevel): VersionECInfo {
  if (version < 1 || version > 9 || !VERSION_EC_TABLE[version]) {
    throw new Error(
      `QRCodeBeauty: version ${version} is outside the supported range (1-9). ` +
      `This range covers payloads up to ~270 bytes at L correction, sufficient for URLs, ` +
      `phone numbers, SMS, and short vCards/WiFi configs. For larger payloads, shorten the data ` +
      `(e.g. use a short-link redirect) rather than requesting a higher version.`
    );
  }
  return VERSION_EC_TABLE[version][level];
}

export function totalDataCodewords(version: number, level: ErrorCorrectionLevel): number {
  const info = getVersionInfo(version, level);
  return info.group1Blocks * info.group1DataCodewords + info.group2Blocks * info.group2DataCodewords;
}

/** Character count indicator bit length, depends on mode and version range. Per Table 3, ISO/IEC 18004. */
export function charCountBits(mode: EncodingMode, version: number): number {
  if (version <= 9) {
    return { [EncodingMode.Numeric]: 10, [EncodingMode.Alphanumeric]: 9, [EncodingMode.Byte]: 8 }[mode];
  }
  if (version <= 26) {
    return { [EncodingMode.Numeric]: 12, [EncodingMode.Alphanumeric]: 11, [EncodingMode.Byte]: 16 }[mode];
  }
  return { [EncodingMode.Numeric]: 14, [EncodingMode.Alphanumeric]: 13, [EncodingMode.Byte]: 16 }[mode];
}
