export declare enum ErrorCorrectionLevel {
    L = "L",// ~7% recovery
    M = "M",// ~15% recovery
    Q = "Q",// ~25% recovery
    H = "H"
}
export declare enum EncodingMode {
    Numeric = "Numeric",
    Alphanumeric = "Alphanumeric",
    Byte = "Byte"
}
export declare const MODE_INDICATOR: Record<EncodingMode, number>;
export declare function ecLevelBits(level: ErrorCorrectionLevel): number;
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
export declare const VERSION_EC_TABLE: VersionTable[];
/** Alignment pattern center coordinates per version. 1-indexed: index 0 is unused (version 1 has no alignment patterns), index 1 = version 2, etc. */
export declare const ALIGNMENT_PATTERN_POSITIONS: number[][];
export declare function moduleCountForVersion(version: number): number;
export declare function getVersionInfo(version: number, level: ErrorCorrectionLevel): VersionECInfo;
export declare function totalDataCodewords(version: number, level: ErrorCorrectionLevel): number;
/** Character count indicator bit length, depends on mode and version range. Per Table 3, ISO/IEC 18004. */
export declare function charCountBits(mode: EncodingMode, version: number): number;
export {};
