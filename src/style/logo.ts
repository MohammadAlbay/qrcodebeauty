import { ErrorCorrectionLevel } from "../core/tables.js";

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
export function detectLogoSourceFormat(source: string): LogoSourceFormat {
  const trimmed = source.trim();
  if (trimmed.startsWith("data:image/png")) return "png";
  if (
    trimmed.startsWith("data:image/jpeg") ||
    trimmed.startsWith("data:image/jpg")
  )
    return "jpeg";
  if (trimmed.startsWith("data:image/svg+xml") || trimmed.startsWith("<svg"))
    return "svg";
  if (/^https?:\/\//.test(trimmed)) return "url";
  return "unknown";
}

export function validateLogoSource(source: string): void {
  if (!source || source.trim().length === 0) {
    throw new Error("QRCodeBeauty: logo source cannot be empty.");
  }
  const format = detectLogoSourceFormat(source);
  if (format === "unknown") {
    throw new Error(
      `QRCodeBeauty: logo source format not recognized. Supported formats: ` +
        `PNG (data:image/png;base64,...), JPEG (data:image/jpeg;base64,...), ` +
        `SVG (data:image/svg+xml;...  or raw "<svg>...</svg>" markup), or an http(s) URL. ` +
        `Got a string starting with "${source.trim().slice(0, 30)}${source.trim().length > 30 ? "..." : ""}".`,
    );
  }
  if (format === "url") {
    // eslint-disable-next-line no-console
    console.warn(
      `QRCodeBeauty: logo source is an external URL. This works, but means the rendered SVG ` +
        `depends on that URL staying reachable — if it goes offline, printed cards already in ` +
        `circulation are unaffected (the QR code's data doesn't change), but anyone re-rendering ` +
        `or re-exporting the SVG later (e.g. regenerating a PNG/PDF for reprint) will get a broken ` +
        `logo. A data: URI is recommended for anything intended for print.`,
    );
  }
}

/**
 * Maximum safe logo size as a fraction of QR width, per error correction level.
 * These are deliberately conservative relative to the theoretical max (which is close to
 * the EC level's raw recovery percentage), because a logo knocks out a contiguous block
 * of modules in the visually densest part of the code (the center), which is a worse-case
 * pattern for scanners than the same percentage of randomly-distributed damage.
 */
const SAFE_LOGO_RATIO: Record<ErrorCorrectionLevel, number> = {
  [ErrorCorrectionLevel.L]: 0, // not recommended: ~7% recovery leaves no real margin once a logo is added
  [ErrorCorrectionLevel.M]: 0.12,
  [ErrorCorrectionLevel.Q]: 0.18,
  [ErrorCorrectionLevel.H]: 0.24,
};

/**
 * Hard ceiling available via allowUnsafeSize, still grounded in EC math (not arbitrary):
 * H-level correction recovers up to 30% of codewords. Reserving roughly 1/4 of that budget
 * for incidental print/scan damage (creases, glare, low-quality printing) and spending the
 * rest on the logo gives this ceiling. Going beyond this isn't exposed at all, regardless
 * of allowUnsafeSize, because beyond this point a clean, undamaged, perfectly-lit scan is
 * required for ANY successful read, which defeats the purpose of error correction entirely.
 */
const UNSAFE_MAX_LOGO_RATIO: Record<ErrorCorrectionLevel, number> = {
  [ErrorCorrectionLevel.L]: 0,
  [ErrorCorrectionLevel.M]: 0.12, // no escape hatch at M — too little baseline margin to spend further
  [ErrorCorrectionLevel.Q]: 0.26,
  [ErrorCorrectionLevel.H]: 0.33,
};

export function maxSafeLogoRatio(level: ErrorCorrectionLevel): number {
  return SAFE_LOGO_RATIO[level];
}

export function maxUnsafeLogoRatio(level: ErrorCorrectionLevel): number {
  return UNSAFE_MAX_LOGO_RATIO[level];
}

export function resolveLogoSizeRatio(
  requested: number | undefined,
  level: ErrorCorrectionLevel,
  allowUnsafeSize = false,
): number {
  const safeMax = maxSafeLogoRatio(level);
  if (safeMax === 0) {
    throw new Error(
      `QRCodeBeauty: a center logo requires error correction level M, Q, or H. ` +
        `Level L does not leave enough redundancy to safely cover the center with a logo. ` +
        `Re-create this code with a higher error correction level (recommended: H) before adding a logo.`,
    );
  }

  const effectiveMax = allowUnsafeSize ? maxUnsafeLogoRatio(level) : safeMax;
  if (allowUnsafeSize && effectiveMax === safeMax) {
    // eslint-disable-next-line no-console
    console.warn(
      `QRCodeBeauty: allowUnsafeSize has no additional headroom at error correction level ${level} ` +
        `(the safe and unsafe ceilings are the same at this level). Use level H for the largest ` +
        `available logo size.`,
    );
  }

  const requestedRatio = requested ?? safeMax;
  if (requestedRatio > effectiveMax) {
    throw new Error(
      `QRCodeBeauty: requested logo size ratio ${requestedRatio} exceeds the ${allowUnsafeSize ? "maximum (even with allowUnsafeSize)" : "safe maximum"} ` +
        `of ${effectiveMax} for error correction level ${level}. ` +
        (allowUnsafeSize
          ? `This is a hard ceiling — beyond it, even a perfect scan can fail. Reduce sizeRatio, or reduce other sources of damage (use level H, avoid heavy dot insets, ensure clean prints).`
          : `Either reduce sizeRatio to ${effectiveMax} or below, set allowUnsafeSize: true to opt into a higher (riskier) ceiling of ${maxUnsafeLogoRatio(level)}, or regenerate the code at a higher error correction level.`),
    );
  }
  if (requestedRatio > safeMax && allowUnsafeSize) {
    // eslint-disable-next-line no-console
    console.warn(
      `QRCodeBeauty: logo size ratio ${requestedRatio} exceeds the conservative safe default of ${safeMax} ` +
        `for error correction level ${level}. This trades scan reliability for a larger logo — test ` +
        `the printed/displayed result with multiple phone cameras before shipping it to customers.`,
    );
  }
  if (requestedRatio <= 0) {
    throw new Error(
      `QRCodeBeauty: logo sizeRatio must be greater than 0, got ${requestedRatio}.`,
    );
  }
  return requestedRatio;
}

/** Computes the pixel-space knockout rectangle (centered) for the logo, in module coordinates. */
export function computeLogoSafeZone(
  moduleCount: number,
  sizeRatio: number,
): { startModule: number; endModule: number; moduleSpan: number } {
  const moduleSpan = Math.max(1, Math.round(moduleCount * sizeRatio));
  const start = Math.floor((moduleCount - moduleSpan) / 2);
  const end = start + moduleSpan;
  return { startModule: start, endModule: end, moduleSpan };
}
