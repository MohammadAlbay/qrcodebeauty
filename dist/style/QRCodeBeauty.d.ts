import { EncodedQR } from '../core/encoder.js';
import { ModuleType } from '../core/matrix.js';
import { ErrorCorrectionLevel } from '../core/tables.js';
import { QRDataInput } from '../core/dataTypes.js';
import { Fill, StyleRegion, DotShape, FinderRingShape, FinderEyeShape } from './types.js';
import { LogoConfig } from './logo.js';
import { ScanQualityReport } from './quality.js';
export interface QRBorderConfig {
    /** Border stroke color. */
    color: Fill;
    /** Border thickness in pixels. */
    width: number;
    /** Corner rounding of the border rectangle, in pixels. 0 = sharp corners. */
    cornerRadius?: number;
}
export interface QRCodeBeautyOptions {
    data: QRDataInput;
    errorCorrectionLevel?: ErrorCorrectionLevel;
    /** Pixel size of one QR module. Final image size = (moduleCount + 2*quietZoneModules) * moduleSize. */
    moduleSize?: number;
    /** Quiet zone width in modules (the required blank margin around the code). ISO/IEC 18004 recommends 4; going below 2 risks scan failures on real printers/cameras. */
    quietZoneModules?: number;
}
/**
 * QRCodeBeauty: a fully-styleable QR code generator. Every functional region of the
 * code, background, data modules, finder ring, finder eye, separators, timing pattern,
 * alignment patterns, and an optional center logo, can be independently colored (solid
 * or gradient) and shaped, while the underlying data payload and error-correction
 * behavior remain spec-correct regardless of styling choices.
 *
 * Usage:
 *   const qr = new QRCodeBeauty({ data: { type: "url", url: "https://einv.ly/weddings/maram-and-omar" } });
 *   qr.setDotShape("roundedSquare");
 *   qr.setDotColor(linearGradient([{offset:0,color:"#B8893A"},{offset:1,color:"#1F3A5F"}]));
 *   qr.setFinderEyeColor(solid("#1F3A5F"));
 *   qr.setLogo({ source: "data:image/png;base64,...", sizeRatio: 0.2 });
 *   const svg = qr.toSVG();
 */
export declare class QRCodeBeauty {
    private readonly encoded;
    private readonly moduleSize;
    private readonly quietZoneModules;
    private backgroundFill;
    private dotRegion;
    private finderRingRegion;
    private finderEyeRegion;
    private separatorFill;
    private timingPatternRegion;
    private alignmentPatternRegion;
    private logoConfig;
    private borderConfig;
    constructor(options: QRCodeBeautyOptions);
    setBackgroundColor(fill: Fill): this;
    setDotColor(fill: Fill): this;
    setDotShape(shape: DotShape): this;
    /**
     * 0 = modules touch edge-to-edge, up to a shape-dependent maximum where modules shrink
     * with visible gaps. The star shape has inherently less fill area per inset step than
     * other shapes (its points taper to near-zero width), so it is capped more tightly than
     * the general 0.6 ceiling to keep its rendered center reliably solid at print resolution.
     */
    setDotInset(inset: number): this;
    /** 0 = sharp corners, 1 = maximum rounding (a full circle for square-based shapes). Only affects shapes that support rounding (square, roundedSquare). */
    setDotCornerRadius(radius: number): this;
    setFinderRingColor(fill: Fill): this;
    setFinderRingShape(shape: FinderRingShape): this;
    setFinderRingCornerRadius(radius: number): this;
    /** Thickness of the finder ring frame, 1.0 = standard spec width. Range 0.4-2.0 — below 0.4 risks scanners failing to detect the finder pattern at all; above 2.0 starts encroaching on the separator and eye. */
    setFinderRingWidth(width: number): this;
    /** Optional fill drawn behind the finder ring (e.g. a colored backing plate), distinct from the overall QR background. */
    setFinderRingBackground(fill: Fill): this;
    setFinderEyeColor(fill: Fill): this;
    setFinderEyeShape(shape: FinderEyeShape): this;
    setFinderEyeCornerRadius(radius: number): this;
    /** Convenience: sets both the ring and eye of all 3 finder patterns to the same color in one call. */
    setFinderPatternColor(fill: Fill): this;
    setSeparatorColor(fill: Fill): this;
    setTimingPatternColor(fill: Fill): this;
    setTimingPatternShape(shape: DotShape): this;
    setAlignmentPatternColor(fill: Fill): this;
    setAlignmentPatternShape(shape: FinderRingShape): this;
    /** Makes the alignment pattern visually match the finder eye's current color and shape, the most "elegant blend" option — call this AFTER setting finder eye style, since it copies the current finder eye configuration at call time rather than tracking it live. */
    matchAlignmentPatternToFinderEye(): this;
    setLogo(config: LogoConfig): this;
    clearLogo(): this;
    setQRBorder(config: QRBorderConfig): this;
    clearQRBorder(): this;
    /** Returns the resolved error correction level actually used (auto-selected version is available via getVersion()). */
    getErrorCorrectionLevel(): ErrorCorrectionLevel;
    getVersion(): number;
    getModuleCount(): number;
    getPayload(): string;
    /** Total rendered image size in pixels (square), accounting for module size, quiet zone, and border width if set. */
    getImageSizePixels(): number;
    /**
     * Analyzes the current styling configuration for known real-world scan-reliability risk
     * factors (quiet zone too small, aggressive styling on a small/low-version code, low-
     * contrast finder pattern, oversized logo for the EC level, etc). This is a static
     * analysis of the configuration, not an actual rasterize-and-decode test — call this
     * before shipping a styled code to production, especially for short payloads (phone
     * numbers, short URLs) which produce small, low-version codes where styling choices
     * that are safe on larger codes can become unreliable.
     */
    getScanQualityReport(): ScanQualityReport;
    /**
     * Renders the styled QR code as an SVG string. By default, runs the scan quality check
     * first and logs any warnings/errors to the console (visible by default, since silent
     * quality problems are exactly what caused real scan failures during development) — set
     * skipQualityCheck: true to suppress this if you've already checked via
     * getScanQualityReport() yourself, e.g. in a UI that displays the report directly.
     */
    toSVG(options?: {
        skipQualityCheck?: boolean;
    }): string;
    /** Internal accessors used by the renderer module — not intended for direct external use. */
    _internal(): {
        encoded: EncodedQR;
        moduleSize: number;
        quietZoneModules: number;
        backgroundFill: Fill;
        dotRegion: StyleRegion;
        finderRingRegion: StyleRegion;
        finderEyeRegion: StyleRegion;
        separatorFill: Fill;
        timingPatternRegion: StyleRegion;
        alignmentPatternRegion: StyleRegion;
        logoConfig: LogoConfig | null;
        borderConfig: QRBorderConfig | null;
    };
}
export { ModuleType };
