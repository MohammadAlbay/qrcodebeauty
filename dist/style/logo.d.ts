import { ErrorCorrectionLevel } from '../core/tables.js';
export type LogoSourceFormat = "png" | "jpeg" | "svg" | "url" | "unknown";
export interface LogoConfig {
    /** Image source: a data: URI (PNG/JPEG/SVG), a raw SVG markup string, or an http(s) URL. */
    source: string;
    /** Logo size as a fraction of the total QR image width. Clamped to the safe maximum for the chosen EC level, unless allowUnsafeSize is set. */
    sizeRatio?: number;
    /**
     * Opt-in past the conservative default safe-size ceiling, up to a hard ISO/IEC 18004-
     * grounded maximum. Requires explicit acknowledgement because larger logos measurably
     * increase scan failures, especially on lower-quality prints or older scanner apps.
     * Recommended only when: EC level is H, the surrounding modules use simple shapes (not
     * star/inset-heavy styling), and the printed/displayed size is reasonably large.
     */
    allowUnsafeSize?: boolean;
    /** Shape of the knockout area behind the logo. */
    frameShape?: "square" | "roundedSquare" | "circle";
    /** Corner radius for a rounded-square logo frame, expressed as a fraction of the frame size. */
    cornerRadius?: number;
    /** Optional background fill drawn behind the logo (e.g. white), so transparent-background logos stay legible. */
    backgroundFill?: string;
    /** Padding between the logo image and the edge of its frame, as a fraction of the frame size. */
    padding?: number;
}
/** Detects the logo source format for validation/diagnostic purposes. Does not transform the source. */
export declare function detectLogoSourceFormat(source: string): LogoSourceFormat;
export declare function validateLogoSource(source: string): void;
export declare function maxSafeLogoRatio(level: ErrorCorrectionLevel): number;
export declare function maxUnsafeLogoRatio(level: ErrorCorrectionLevel): number;
export declare function resolveLogoSizeRatio(requested: number | undefined, level: ErrorCorrectionLevel, allowUnsafeSize?: boolean): number;
/** Computes the pixel-space knockout rectangle (centered) for the logo, in module coordinates. */
export declare function computeLogoSafeZone(moduleCount: number, sizeRatio: number): {
    startModule: number;
    endModule: number;
    moduleSpan: number;
};
