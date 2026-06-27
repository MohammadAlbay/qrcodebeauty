import { ErrorCorrectionLevel } from '../core/tables.js';
import { StyleRegion } from './types.js';
import { LogoConfig } from './logo.js';
export type QualityIssueSeverity = "error" | "warning" | "info";
export interface QualityIssue {
    severity: QualityIssueSeverity;
    message: string;
}
export interface ScanQualityReport {
    /** Overall pass/fail — false if any "error"-severity issue is present. */
    passed: boolean;
    issues: QualityIssue[];
}
/**
 * Evaluates the current style configuration for known real-world scan-reliability risk
 * factors. This is a static analysis of the configuration (shape, inset, contrast, logo
 * size, quiet zone, module count) — it does not rasterize or actually attempt a decode,
 * since that would require a camera/scanner simulation far beyond what a styling library
 * should own. What it catches is the class of mistake that's easy to make and easy to
 * miss visually: e.g. a high inset on a very small (low-version) code, where the same
 * inset value that looks fine on a large code shrinks modules to near-unreadable size in
 * absolute terms once printed small.
 */
export declare function assessScanQuality(params: {
    moduleCount: number;
    errorCorrectionLevel: ErrorCorrectionLevel;
    moduleSize: number;
    quietZoneModules: number;
    dotRegion: StyleRegion;
    finderRingRegion: StyleRegion;
    finderEyeRegion: StyleRegion;
    logoConfig: LogoConfig | null;
}): ScanQualityReport;
