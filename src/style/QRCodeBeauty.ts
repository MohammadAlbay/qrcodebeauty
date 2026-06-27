import { encodeQR, EncodedQR } from "../core/encoder.js";
import { ModuleType } from "../core/matrix.js";
import { ErrorCorrectionLevel } from "../core/tables.js";
import { QRDataInput } from "../core/dataTypes.js";
import { Fill, StyleRegion, DotShape, FinderRingShape, FinderEyeShape, solid, validateFill } from "./types.js";
import { LogoConfig, resolveLogoSizeRatio, validateLogoSource } from "./logo.js";
import { assessScanQuality, ScanQualityReport } from "./quality.js";
import { renderSVG } from "./render.js";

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

const DEFAULT_DARK: Fill = solid("#000000");
const DEFAULT_LIGHT: Fill = solid("#ffffff");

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
export class QRCodeBeauty {
  private readonly encoded: EncodedQR;
  private readonly moduleSize: number;
  private readonly quietZoneModules: number;

  private backgroundFill: Fill = DEFAULT_LIGHT;
  private dotRegion: StyleRegion = { fill: DEFAULT_DARK, shape: "square", inset: 0, cornerRadius: 0 };
  private finderRingRegion: StyleRegion = { fill: DEFAULT_DARK, shape: "square" };
  private finderEyeRegion: StyleRegion = { fill: DEFAULT_DARK, shape: "square" };
  private separatorFill: Fill = DEFAULT_LIGHT;
  // Timing and alignment patterns default to "inherit from the dot region" (null fill means
  // "not explicitly set"), so a person who only calls setDotColor/setDotShape gets a visually
  // consistent code without needing to separately style every minor region by hand. Calling
  // setTimingPatternColor/setAlignmentPatternColor overrides this inheritance explicitly.
  private timingPatternRegion: StyleRegion | null = null;
  private alignmentPatternRegion: StyleRegion | null = null;
  private logoConfig: LogoConfig | null = null;
  private borderConfig: QRBorderConfig | null = null;

  constructor(options: QRCodeBeautyOptions) {
    const level = options.errorCorrectionLevel ?? ErrorCorrectionLevel.H;
    this.encoded = encodeQR(options.data, level);
    this.moduleSize = options.moduleSize ?? 10;
    this.quietZoneModules = options.quietZoneModules ?? 4;

    if (this.moduleSize <= 0) {
      throw new Error(`QRCodeBeauty: moduleSize must be greater than 0, got ${this.moduleSize}.`);
    }
    if (this.quietZoneModules < 0) {
      throw new Error(`QRCodeBeauty: quietZoneModules cannot be negative, got ${this.quietZoneModules}.`);
    }
    if (this.quietZoneModules < 2) {
      // Not a hard error — some print contexts add their own margin — but flag it,
      // since the spec-recommended quiet zone is 4 modules and going below 2 measurably
      // increases scan failures on real-world cameras and printers.
      // eslint-disable-next-line no-console
      console.warn(
        `QRCodeBeauty: quietZoneModules is set to ${this.quietZoneModules}, below the recommended minimum of 2. ` +
        `This increases the risk of scan failures, especially on lower-quality prints. Recommended: 4.`
      );
    }
  }

  // ---- Background ----

  setBackgroundColor(fill: Fill): this {
    validateFill(fill, "background");
    this.backgroundFill = fill;
    return this;
  }

  // ---- Data modules ("dots") ----

  setDotColor(fill: Fill): this {
    validateFill(fill, "data modules");
    this.dotRegion = { ...this.dotRegion, fill };
    return this;
  }

  setDotShape(shape: DotShape): this {
    const currentInset = this.dotRegion.inset ?? 0;
    if (shape === "star" && currentInset > 0.4) {
      throw new Error(
        `QRCodeBeauty: cannot switch to the "star" shape while dot inset is set to ${currentInset}. ` +
        `The star shape has less fill area per inset step than other shapes, so it requires inset <= 0.4. ` +
        `Call setDotInset(0.4) or lower before switching to star, or reduce the inset after switching.`
      );
    }
    this.dotRegion = { ...this.dotRegion, shape };
    return this;
  }

  /**
   * 0 = modules touch edge-to-edge, up to a shape-dependent maximum where modules shrink
   * with visible gaps. The star shape has inherently less fill area per inset step than
   * other shapes (its points taper to near-zero width), so it is capped more tightly than
   * the general 0.6 ceiling to keep its rendered center reliably solid at print resolution.
   */
  setDotInset(inset: number): this {
    const currentShape = this.dotRegion.shape ?? "square";
    const maxForShape = currentShape === "star" ? 0.4 : 0.6;
    if (inset < 0 || inset > maxForShape) {
      throw new Error(
        `QRCodeBeauty: dot inset must be between 0 and ${maxForShape} for shape "${currentShape}"` +
        (currentShape === "star" ? ` (the star shape has less fill area per inset step than other shapes, so its safe ceiling is lower).` : ` (values above this risk unscannable modules).`) +
        ` Got ${inset}.`
      );
    }
    this.dotRegion = { ...this.dotRegion, inset };
    return this;
  }

  /** 0 = sharp corners, 1 = maximum rounding (a full circle for square-based shapes). Only affects shapes that support rounding (square, roundedSquare). */
  setDotCornerRadius(radius: number): this {
    if (radius < 0 || radius > 1) {
      throw new Error(`QRCodeBeauty: corner radius must be between 0 and 1, got ${radius}.`);
    }
    this.dotRegion = { ...this.dotRegion, cornerRadius: radius };
    return this;
  }

  // ---- Finder pattern: outer ring (the big square frame in each corner) ----

  setFinderRingColor(fill: Fill): this {
    validateFill(fill, "finder ring");
    this.finderRingRegion = { ...this.finderRingRegion, fill };
    return this;
  }

  setFinderRingShape(shape: FinderRingShape): this {
    this.finderRingRegion = { ...this.finderRingRegion, shape };
    return this;
  }

  setFinderRingCornerRadius(radius: number): this {
    if (radius < 0 || radius > 1) {
      throw new Error(`QRCodeBeauty: corner radius must be between 0 and 1, got ${radius}.`);
    }
    this.finderRingRegion = { ...this.finderRingRegion, cornerRadius: radius };
    return this;
  }

  /** Thickness of the finder ring frame, 1.0 = standard spec width. Range 0.4-2.0 — below 0.4 risks scanners failing to detect the finder pattern at all; above 2.0 starts encroaching on the separator and eye. */
  setFinderRingWidth(width: number): this {
    if (width < 0.4 || width > 2.0) {
      throw new Error(
        `QRCodeBeauty: finder ring width must be between 0.4 and 2.0 (1.0 = standard), got ${width}. ` +
        `Below 0.4 risks scanners failing to detect the finder pattern; above 2.0 encroaches on the separator and eye.`
      );
    }
    this.finderRingRegion = { ...this.finderRingRegion, ringWidth: width };
    return this;
  }

  /** Optional fill drawn behind the finder ring (e.g. a colored backing plate), distinct from the overall QR background. */
  setFinderRingBackground(fill: Fill): this {
    validateFill(fill, "finder ring background");
    this.finderRingRegion = { ...this.finderRingRegion, backgroundFill: fill };
    return this;
  }

  // ---- Finder pattern: inner eye (the solid center block) ----

  setFinderEyeColor(fill: Fill): this {
    validateFill(fill, "finder eye");
    this.finderEyeRegion = { ...this.finderEyeRegion, fill };
    return this;
  }

  setFinderEyeShape(shape: FinderEyeShape): this {
    this.finderEyeRegion = { ...this.finderEyeRegion, shape };
    return this;
  }

  setFinderEyeCornerRadius(radius: number): this {
    if (radius < 0 || radius > 1) {
      throw new Error(`QRCodeBeauty: corner radius must be between 0 and 1, got ${radius}.`);
    }
    this.finderEyeRegion = { ...this.finderEyeRegion, cornerRadius: radius };
    return this;
  }

  /** Convenience: sets both the ring and eye of all 3 finder patterns to the same color in one call. */
  setFinderPatternColor(fill: Fill): this {
    this.setFinderRingColor(fill);
    this.setFinderEyeColor(fill);
    return this;
  }

  // ---- Separators (the quiet ring immediately surrounding each finder pattern) ----

  setSeparatorColor(fill: Fill): this {
    validateFill(fill, "separator");
    this.separatorFill = fill;
    return this;
  }

  // ---- Timing pattern (the dashed line connecting finder patterns) ----
  // Defaults to following the data-module ("dot") style until explicitly overridden here.

  setTimingPatternColor(fill: Fill): this {
    validateFill(fill, "timing pattern");
    const base = this.timingPatternRegion ?? { ...this.dotRegion };
    this.timingPatternRegion = { ...base, fill };
    return this;
  }

  setTimingPatternShape(shape: DotShape): this {
    const base = this.timingPatternRegion ?? { ...this.dotRegion };
    this.timingPatternRegion = { ...base, shape };
    return this;
  }

  // ---- Alignment patterns (the smaller squares scattered in the body, version 2+) ----
  // Defaults to following the data-module ("dot") style until explicitly overridden here.
  //
  // Note on "hiding" the alignment pattern: its center module cannot be made to disappear
  // (e.g. rendered as background color), because it is structurally required by scanners to
  // re-lock onto the grid on any photo that isn't perfectly flat and head-on — phone cameras
  // almost always introduce some perspective skew. Removing it measurably increases scan
  // failures rather than improving appearance. What IS offered is making it blend in
  // elegantly: either inheriting the dot style (default), or matching the finder eye's
  // exact style via matchFinderEyeStyle(), so it doesn't read as a visually stray mark.

  setAlignmentPatternColor(fill: Fill): this {
    validateFill(fill, "alignment pattern");
    const base = this.alignmentPatternRegion ?? { ...this.dotRegion };
    this.alignmentPatternRegion = { ...base, fill };
    return this;
  }

  setAlignmentPatternShape(shape: FinderRingShape): this {
    const base = this.alignmentPatternRegion ?? { ...this.dotRegion };
    this.alignmentPatternRegion = { ...base, shape };
    return this;
  }

  /** Makes the alignment pattern visually match the finder eye's current color and shape, the most "elegant blend" option — call this AFTER setting finder eye style, since it copies the current finder eye configuration at call time rather than tracking it live. */
  matchAlignmentPatternToFinderEye(): this {
    this.alignmentPatternRegion = { ...this.finderEyeRegion };
    return this;
  }

  // ---- Logo overlay ----

  setLogo(config: LogoConfig): this {
    validateLogoSource(config.source);
    // Validates against this code's actual error correction level immediately, so
    // configuration mistakes surface at setup time, not silently at render time.
    resolveLogoSizeRatio(config.sizeRatio, this.encoded.errorCorrectionLevel, config.allowUnsafeSize ?? false);
    this.logoConfig = config;
    return this;
  }

  clearLogo(): this {
    this.logoConfig = null;
    return this;
  }

  // ---- Overall QR border (a frame drawn around the full image, outside the quiet zone) ----

  setQRBorder(config: QRBorderConfig): this {
    validateFill(config.color, "QR border");
    if (config.width <= 0) {
      throw new Error(`QRCodeBeauty: border width must be greater than 0, got ${config.width}.`);
    }
    this.borderConfig = config;
    return this;
  }

  clearQRBorder(): this {
    this.borderConfig = null;
    return this;
  }

  // ---- Introspection ----

  /** Returns the resolved error correction level actually used (auto-selected version is available via getVersion()). */
  getErrorCorrectionLevel(): ErrorCorrectionLevel {
    return this.encoded.errorCorrectionLevel;
  }

  getVersion(): number {
    return this.encoded.version;
  }

  getModuleCount(): number {
    return this.encoded.moduleCount;
  }

  getPayload(): string {
    return this.encoded.payload;
  }

  /** Total rendered image size in pixels (square), accounting for module size, quiet zone, and border width if set. */
  getImageSizePixels(): number {
    const contentPx = (this.encoded.moduleCount + this.quietZoneModules * 2) * this.moduleSize;
    const borderPx = this.borderConfig ? this.borderConfig.width * 2 : 0;
    return contentPx + borderPx;
  }

  // ---- Scan quality check ----

  /**
   * Analyzes the current styling configuration for known real-world scan-reliability risk
   * factors (quiet zone too small, aggressive styling on a small/low-version code, low-
   * contrast finder pattern, oversized logo for the EC level, etc). This is a static
   * analysis of the configuration, not an actual rasterize-and-decode test — call this
   * before shipping a styled code to production, especially for short payloads (phone
   * numbers, short URLs) which produce small, low-version codes where styling choices
   * that are safe on larger codes can become unreliable.
   */
  getScanQualityReport(): ScanQualityReport {
    return assessScanQuality({
      moduleCount: this.encoded.moduleCount,
      errorCorrectionLevel: this.encoded.errorCorrectionLevel,
      moduleSize: this.moduleSize,
      quietZoneModules: this.quietZoneModules,
      dotRegion: this.dotRegion,
      finderRingRegion: this.finderRingRegion,
      finderEyeRegion: this.finderEyeRegion,
      logoConfig: this.logoConfig,
    });
  }

  // ---- Rendering ----

  /**
   * Renders the styled QR code as an SVG string. By default, runs the scan quality check
   * first and logs any warnings/errors to the console (visible by default, since silent
   * quality problems are exactly what caused real scan failures during development) — set
   * skipQualityCheck: true to suppress this if you've already checked via
   * getScanQualityReport() yourself, e.g. in a UI that displays the report directly.
   */
  toSVG(options?: { skipQualityCheck?: boolean }): string {
    if (!options?.skipQualityCheck) {
      const report = this.getScanQualityReport();
      for (const issue of report.issues) {
        const prefix = issue.severity === "error" ? "QRCodeBeauty [SCAN RISK]" : issue.severity === "warning" ? "QRCodeBeauty [warning]" : "QRCodeBeauty [info]";
        // eslint-disable-next-line no-console
        if (issue.severity === "error") console.error(`${prefix}: ${issue.message}`);
        // eslint-disable-next-line no-console
        else console.warn(`${prefix}: ${issue.message}`);
      }
    }
    return renderSVG(this);
  }

  /** Internal accessors used by the renderer module — not intended for direct external use. */
  _internal() {
    return {
      encoded: this.encoded,
      moduleSize: this.moduleSize,
      quietZoneModules: this.quietZoneModules,
      backgroundFill: this.backgroundFill,
      dotRegion: this.dotRegion,
      finderRingRegion: this.finderRingRegion,
      finderEyeRegion: this.finderEyeRegion,
      separatorFill: this.separatorFill,
      // Resolved here (not in render.ts) so the renderer never has to know about the
      // "inherit from dot region until explicitly overridden" rule — it always receives
      // a concrete StyleRegion.
      timingPatternRegion: this.timingPatternRegion ?? this.dotRegion,
      alignmentPatternRegion: this.alignmentPatternRegion ?? this.dotRegion,
      logoConfig: this.logoConfig,
      borderConfig: this.borderConfig,
    };
  }
}

export { ModuleType };
