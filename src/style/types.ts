/**
 * Style primitives shared across every region of the QR code. Every styleable area
 * (background, data modules, finder rings, finder eyes, timing pattern, alignment
 * patterns, logo frame) accepts the same Fill and Shape vocabulary, so customizing
 * one region works identically to customizing any other.
 */

export type Fill =
  | { type: "solid"; color: string }
  | { type: "linearGradient"; stops: GradientStop[]; angleDegrees?: number }
  | { type: "radialGradient"; stops: GradientStop[] };

export interface GradientStop {
  offset: number; // 0 to 1
  color: string;
}

/** Shapes available for individual data modules ("dots"). */
export type DotShape =
  | "square"
  | "circle"
  | "roundedSquare"
  | "diamond"
  | "star"
  | "hexagon";

/** Shapes available for the finder pattern's outer ring (the big square frame). */
export type FinderRingShape = "square" | "roundedSquare" | "circle";

/** Shapes available for the finder pattern's inner eye (the center 3x3 block). */
export type FinderEyeShape = "square" | "roundedSquare" | "circle" | "diamond";

export interface StyleRegion {
  fill: Fill;
  shape?: DotShape | FinderRingShape | FinderEyeShape;
  /** 0 (no rounding / smallest) to 1 (maximum rounding / largest), where applicable to the shape. */
  cornerRadius?: number;
  /** Shrinks each module within its cell, 0 = fills the full cell, 0.5 = half size. Creates visual spacing between modules. */
  inset?: number;
  /**
   * Finder ring only: thickness of the ring frame as a fraction of one module width.
   * 1.0 = the standard spec-width ring (the default). Values below 1 produce a thinner
   * frame; values above 1 produce a thicker frame, up to 2.0. Bounded because a ring that's
   * too thin loses contrast for scanners, and one that's too thick starts encroaching on
   * the inner white separator and the eye itself.
   */
  ringWidth?: number;
  /** Optional fill drawn behind this region (e.g. a colored backing behind the finder ring), distinct from the overall QR background. */
  backgroundFill?: Fill;
}

export function solid(color: string): Fill {
  return { type: "solid", color };
}

export function linearGradient(stops: GradientStop[], angleDegrees = 0): Fill {
  if (stops.length < 2) {
    throw new Error("QRCodeBeauty: a gradient needs at least 2 color stops.");
  }
  return { type: "linearGradient", stops, angleDegrees };
}

export function radialGradient(stops: GradientStop[]): Fill {
  if (stops.length < 2) {
    throw new Error("QRCodeBeauty: a gradient needs at least 2 color stops.");
  }
  return { type: "radialGradient", stops };
}

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const NAMED_OR_FUNC_COLOR_RE = /^(rgb|rgba|hsl|hsla)\(.+\)$|^[a-zA-Z]+$/;

export function isValidColor(color: string): boolean {
  return HEX_COLOR_RE.test(color) || NAMED_OR_FUNC_COLOR_RE.test(color.trim());
}

export function validateFill(fill: Fill, context: string): void {
  if (fill.type === "solid") {
    if (!isValidColor(fill.color)) {
      throw new Error(`QRCodeBeauty: invalid color "${fill.color}" for ${context}. Use a hex code (#rrggbb), rgb()/rgba()/hsl()/hsla(), or a CSS named color.`);
    }
    return;
  }
  if (fill.stops.length < 2) {
    throw new Error(`QRCodeBeauty: ${context} gradient needs at least 2 stops, got ${fill.stops.length}.`);
  }
  for (const stop of fill.stops) {
    if (stop.offset < 0 || stop.offset > 1) {
      throw new Error(`QRCodeBeauty: gradient stop offset for ${context} must be between 0 and 1, got ${stop.offset}.`);
    }
    if (!isValidColor(stop.color)) {
      throw new Error(`QRCodeBeauty: invalid gradient stop color "${stop.color}" for ${context}.`);
    }
  }
}
