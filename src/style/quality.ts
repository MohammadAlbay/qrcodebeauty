import { ErrorCorrectionLevel } from "../core/tables.js";
import { StyleRegion, DotShape } from "./types.js";
import { LogoConfig, maxSafeLogoRatio } from "./logo.js";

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
export function assessScanQuality(params: {
  moduleCount: number;
  errorCorrectionLevel: ErrorCorrectionLevel;
  moduleSize: number;
  quietZoneModules: number;
  dotRegion: StyleRegion;
  finderRingRegion: StyleRegion;
  finderEyeRegion: StyleRegion;
  logoConfig: LogoConfig | null;
}): ScanQualityReport {
  const issues: QualityIssue[] = [];
  const { moduleCount, errorCorrectionLevel, moduleSize, quietZoneModules, dotRegion, finderRingRegion, finderEyeRegion, logoConfig } = params;

  // --- Quiet zone ---
  if (quietZoneModules < 2) {
    issues.push({
      severity: "error",
      message: `Quiet zone is ${quietZoneModules} modules, below the safe minimum of 2. The ISO/IEC 18004 spec recommends 4. A too-small quiet zone is one of the most common real-world causes of scan failures, especially when the code is placed near other graphics or text (e.g. on a printed card next to other design elements) — scanners use the quiet zone to locate the code's edges.`,
    });
  } else if (quietZoneModules < 4) {
    issues.push({
      severity: "warning",
      message: `Quiet zone is ${quietZoneModules} modules; the spec-recommended value is 4. This may still scan reliably in good conditions but has less margin for off-angle or lower-quality scans.`,
    });
  }

  // --- Small-version codes with aggressive styling ---
  // The same inset value (e.g. 0.3) that looks fine on a large, dense code shrinks modules
  // to a much smaller ABSOLUTE size on a small/low-version code once printed at a typical
  // size, because there are fewer, larger modules to begin with relative to image size —
  // but the printed/displayed total size is often similar regardless of version, so each
  // module ends up physically smaller on screen/paper for a low-version code styled the
  // same way as a high-version one. This is very likely the root cause behind the "even
  // simple phone numbers fail to scan" symptom: short payloads produce low versions
  // (small module counts), and styling choices that are safe at version 5+ can tip into
  // unreliable at version 1-3.
  const isSmallVersion = moduleCount <= 25; // roughly versions 1-2
  const dotInset = dotRegion.inset ?? 0;
  if (isSmallVersion && dotInset > 0.2) {
    issues.push({
      severity: "warning",
      message: `This code is small (${moduleCount}x${moduleCount} modules — typical of short payloads like a phone number or short URL) and uses a dot inset of ${dotInset}. Insets that look fine on larger codes shrink each module's effective printed/displayed size more noticeably on small codes. If this code will be printed small (e.g. on a business card) or displayed at a small size, consider reducing inset to 0.2 or lower, or increasing moduleSize to compensate.`,
    });
  }
  if (isSmallVersion && dotRegion.shape && dotRegion.shape !== "square" && dotRegion.shape !== "circle" && dotRegion.shape !== "roundedSquare") {
    issues.push({
      severity: "info",
      message: `This code is small (${moduleCount}x${moduleCount} modules) and uses the "${dotRegion.shape}" dot shape. Simpler shapes (square, circle, roundedSquare) tend to scan more reliably at small sizes than star/diamond/hexagon, since they preserve more fill area near each module's center.`,
    });
  }

  // --- Low error correction with any non-default styling ---
  const hasNonDefaultStyling =
    (dotRegion.shape && dotRegion.shape !== "square") || dotInset > 0 || (dotRegion.cornerRadius ?? 0) > 0;
  if (errorCorrectionLevel === ErrorCorrectionLevel.L && hasNonDefaultStyling) {
    issues.push({
      severity: "warning",
      message: `Error correction level is L (~7% recovery) and custom dot styling is in use. L leaves very little margin for the module-shape/inset effects described above, print imperfections, or screen glare. Consider M or Q as a safer default whenever any styling beyond plain square modules is used; reserve L only for plain, unstyled codes where file size or visual density is the priority.`,
    });
  }

  // --- Finder ring/eye low-contrast risk (can't check actual perceptual contrast against
  // an arbitrary background without a color-parsing/contrast library, so this flags the
  // specific known-bad case: ring and eye sharing a fill that's identical to plain white,
  // which silently makes the whole finder pattern invisible against a typical white background.) ---
  if (finderRingRegion.fill.type === "solid" && isNearWhite(finderRingRegion.fill.color)) {
    issues.push({
      severity: "error",
      message: `Finder ring color is set to a near-white color ("${finderRingRegion.fill.color}"). Against a typical white or light background, this makes the finder pattern (the 3 corner squares scanners use to locate the code) effectively invisible, which will cause scan failures regardless of error correction level.`,
    });
  }
  if (finderEyeRegion.fill.type === "solid" && isNearWhite(finderEyeRegion.fill.color)) {
    issues.push({
      severity: "warning",
      message: `Finder eye color is set to a near-white color ("${finderEyeRegion.fill.color}"). If the ring around it is also light, the finder pattern as a whole will be hard for scanners to detect.`,
    });
  }

  // --- Logo size relative to error correction level ---
  if (logoConfig) {
    const requestedRatio = logoConfig.sizeRatio ?? maxSafeLogoRatio(errorCorrectionLevel);
    const safeMax = maxSafeLogoRatio(errorCorrectionLevel);
    if (logoConfig.allowUnsafeSize && requestedRatio > safeMax) {
      issues.push({
        severity: "warning",
        message: `Logo size ratio (${requestedRatio}) exceeds the conservative safe default (${safeMax}) for error correction level ${errorCorrectionLevel}, using the allowUnsafeSize escape hatch. This trades scan reliability for a larger logo. Test the actual printed or displayed output with several different phone cameras before shipping this to customers — don't rely on a single test scan.`,
      });
    }
    if (errorCorrectionLevel !== ErrorCorrectionLevel.H) {
      issues.push({
        severity: "info",
        message: `A logo is in use with error correction level ${errorCorrectionLevel}. Level H is recommended whenever a logo is present, since it provides the most redundancy budget to spend on the area the logo covers.`,
      });
    }
  }

  // --- Module size in absolute terms (for print contexts) ---
  if (moduleSize < 4) {
    issues.push({
      severity: "warning",
      message: `moduleSize is ${moduleSize}px. If this SVG is rendered/printed at native size rather than scaled up, modules this small risk falling below the minimum reliably-printable dot size on typical home/office printers (roughly 0.3-0.5mm per module is a common safe floor, depending on printer DPI).`,
    });
  }

  const passed = !issues.some((i) => i.severity === "error");
  return { passed, issues };
}

function isNearWhite(color: string): boolean {
  const trimmed = color.trim().toLowerCase();
  if (trimmed === "white" || trimmed === "#fff" || trimmed === "#ffffff") return true;
  const hexMatch = trimmed.match(/^#([0-9a-f]{6})$/);
  if (hexMatch) {
    const hex = hexMatch[1];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    // Simple near-white heuristic: all channels above 240. Not a full perceptual contrast
    // model (that would need the actual background color, which can itself be a gradient),
    // but catches the common, clearly-bad case of accidentally leaving a finder region at
    // or near pure white.
    return r > 240 && g > 240 && b > 240;
  }
  return false;
}
