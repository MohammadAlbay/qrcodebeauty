import { ErrorCorrectionLevel } from './tables.js';
export declare const enum ModuleType {
    Unset = 0,
    FinderPattern = 1,
    Separator = 2,
    TimingPattern = 3,
    AlignmentPattern = 4,
    FormatInfo = 5,
    VersionInfo = 6,
    Data = 7,
    QuietZone = 8
}
export interface Module {
    dark: boolean;
    type: ModuleType;
    /** True if this module is reserved (function pattern) and must not be touched by data placement or masking-eligibility for data. */
    reserved: boolean;
}
export declare class QRMatrix {
    readonly size: number;
    readonly version: number;
    private modules;
    constructor(version: number);
    get(row: number, col: number): Module | null;
    set(row: number, col: number, dark: boolean, type: ModuleType, reserved?: boolean): void;
    isReserved(row: number, col: number): boolean;
    /** Places the 7x7 finder pattern (with separator) at the given top-left anchor. */
    placeFinderPattern(topRow: number, topCol: number): void;
    placeAlignmentPattern(centerRow: number, centerCol: number): void;
    placeAllAlignmentPatterns(): void;
    placeTimingPatterns(): void;
    /** Reserves format info areas (filled in later) and the dark module fixed at (4*version+9, 8). */
    reserveFormatInfoAreas(): void;
    /**
     * Places the 18-bit version information blocks, required for versions 7 and above
     * (ISO/IEC 18004 §7.10). Two identical 6x3 / 3x6 copies: one above the bottom-left
     * finder pattern, one to the left of the top-right finder pattern. Must be called
     * before placeData() so the zigzag placement correctly skips these reserved cells.
     */
    placeVersionInfo(): void;
    placeFormatInfo(level: ErrorCorrectionLevel, maskPattern: number): void;
    /** Zigzag-places data bits into all non-reserved modules, per ISO/IEC 18004 §7.7.3. */
    placeData(dataBits: (0 | 1)[]): void;
    /** Applies one of the 8 standard masks (XOR'd only onto non-reserved/data modules). */
    applyMask(maskPattern: number): void;
    toDarkGrid(): boolean[][];
    toTypeGrid(): ModuleType[][];
    clone(): QRMatrix;
}
/** Computes the standard QR penalty score (lower is better) for mask evaluation, per §7.8.3. */
export declare function penaltyScore(grid: boolean[][]): number;
