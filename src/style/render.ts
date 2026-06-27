import { ModuleType } from "../core/matrix.js";
import { Fill, StyleRegion, DotShape, GradientStop } from "./types.js";
import { computeLogoSafeZone, resolveLogoSizeRatio } from "./logo.js";
import type { QRCodeBeauty } from "./QRCodeBeauty.js";

/** Creates a fresh gradient-ID generator scoped to a single render call, so concurrent or
 * multiple QRCodeBeauty renders embedded together in one document (e.g. an admin dashboard
 * listing many invitation QR codes) never collide on gradient element IDs. */
function createGradientIdGenerator(): () => string {
  let counter = 0;
  // Includes a short random component so even if two renders somehow share a counter
  // start point, IDs still don't collide when concatenated into the same DOM.
  const salt = Math.random().toString(36).slice(2, 8);
  return () => {
    counter += 1;
    return `qrb-grad-${salt}-${counter}`;
  };
}

function renderGradientStops(stops: GradientStop[]): string {
  return stops
    .map(
      (s) =>
        `<stop offset="${(s.offset * 100).toFixed(2)}%" stop-color="${escapeAttr(s.color)}" />`,
    )
    .join("");
}

/** Resolves a Fill into an SVG paint reference (a literal color, or a url(#id) for gradients), emitting a <defs> entry if needed. */
function resolveFill(fill: Fill, defs: string[], nextId: () => string): string {
  if (fill.type === "solid") {
    return fill.color;
  }
  const id = nextId();
  if (fill.type === "linearGradient") {
    const angle = fill.angleDegrees ?? 0;
    const rad = (angle * Math.PI) / 180;
    const x1 = 50 - Math.cos(rad) * 50;
    const y1 = 50 - Math.sin(rad) * 50;
    const x2 = 50 + Math.cos(rad) * 50;
    const y2 = 50 + Math.sin(rad) * 50;
    defs.push(
      `<linearGradient id="${id}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${renderGradientStops(fill.stops)}</linearGradient>`,
    );
  } else {
    defs.push(
      `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">${renderGradientStops(fill.stops)}</radialGradient>`,
    );
  }
  return `url(#${id})`;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Renders a single module as an SVG path/shape fragment, given its top-left pixel coords and cell size. */
function renderModuleShape(
  x: number,
  y: number,
  cellSize: number,
  shape: DotShape | undefined,
  inset: number,
  cornerRadius: number,
  paint: string,
): string {
  const insetAmount = (cellSize * inset) / 2;
  const size = cellSize - insetAmount * 2;
  const cx = x + cellSize / 2;
  const cy = y + cellSize / 2;
  const left = x + insetAmount;
  const top = y + insetAmount;

  switch (shape) {
    case "circle":
      return `<circle cx="${cx}" cy="${cy}" r="${size / 2}" fill="${paint}" />`;
    case "diamond": {
      const r = size / 2;
      return `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="${paint}" />`;
    }
    case "star": {
      const points = starPoints(cx, cy, size / 2, size / 4.5, 5);
      return `<polygon points="${points}" fill="${paint}" />`;
    }
    case "hexagon": {
      const points = hexagonPoints(cx, cy, size / 2);
      return `<polygon points="${points}" fill="${paint}" />`;
    }
    case "roundedSquare": {
      const r = (size / 2) * Math.max(0, Math.min(1, cornerRadius || 0.5));
      return `<rect x="${left}" y="${top}" width="${size}" height="${size}" rx="${r}" ry="${r}" fill="${paint}" />`;
    }
    case "square":
    default: {
      const r = (size / 2) * Math.max(0, Math.min(1, cornerRadius || 0));
      return `<rect x="${left}" y="${top}" width="${size}" height="${size}" rx="${r}" ry="${r}" fill="${paint}" />`;
    }
  }
}

function starPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  spikes: number,
): string {
  const points: string[] = [];
  const step = Math.PI / spikes;
  let angle = -Math.PI / 2;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    points.push(`${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`);
    angle += step;
  }
  return points.join(" ");
}

function hexagonPoints(cx: number, cy: number, r: number): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    points.push(`${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`);
  }
  return points.join(" ");
}

/** Renders one finder pattern's ring + eye, anchored at the given top-left module coordinate. */
function renderFinderPattern(
  topRow: number,
  topCol: number,
  cellSize: number,
  offsetX: number,
  offsetY: number,
  ringRegion: StyleRegion,
  eyeRegion: StyleRegion,
  qrBackgroundPaint: string,
  defs: string[],
  nextId: () => string,
): string {
  const ringPaint = resolveFill(ringRegion.fill, defs, nextId);
  const eyePaint = resolveFill(eyeRegion.fill, defs, nextId);
  // The area inside the ring frame (between the outer edge and the eye) shows either an
  // explicit backgroundFill override, or falls through to the overall QR background color
  // — previously this was hardcoded to literal white, which broke on any non-white QR
  // background (the ring would show a white square mismatched against the rest of the code).
  const ringInnerPaint = ringRegion.backgroundFill
    ? resolveFill(ringRegion.backgroundFill, defs, nextId)
    : qrBackgroundPaint;
  const x = offsetX + topCol * cellSize;
  const y = offsetY + topRow * cellSize;

  // ringWidth scales how far the outer ring's frame extends inward before hitting the
  // inner (background) hole. 1.0 = standard spec proportions (1-module-thick frame).
  const ringWidth = Math.max(0.4, Math.min(2.0, ringRegion.ringWidth ?? 1.0));
  const frameThickness = cellSize * ringWidth;

  let ringShapeMarkup: string;
  const ringShape = ringRegion.shape ?? "square";
  if (ringShape === "circle") {
    const outerR = (cellSize * 7) / 2;
    const innerR = outerR - frameThickness;
    const cx = x + (cellSize * 7) / 2;
    const cy = y + (cellSize * 7) / 2;
    ringShapeMarkup =
      `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="${ringPaint}" />` +
      `<circle cx="${cx}" cy="${cy}" r="${Math.max(0, innerR)}" fill="${ringInnerPaint}" />`;
  } else {
    const r =
      ringShape === "roundedSquare"
        ? cellSize *
          1.5 *
          Math.max(0, Math.min(1, ringRegion.cornerRadius ?? 0.5))
        : 0;
    const outerSize = cellSize * 7;
    const innerSize = Math.max(0, outerSize - frameThickness * 2);
    const innerOffset = frameThickness;
    ringShapeMarkup =
      `<rect x="${x}" y="${y}" width="${outerSize}" height="${outerSize}" rx="${r}" ry="${r}" fill="${ringPaint}" />` +
      `<rect x="${x + innerOffset}" y="${y + innerOffset}" width="${innerSize}" height="${innerSize}" rx="${Math.max(0, r - frameThickness)}" ry="${Math.max(0, r - frameThickness)}" fill="${ringInnerPaint}" />`;
  }

  const eyeShape = eyeRegion.shape ?? "square";
  const eyeX = x + cellSize * 2;
  const eyeY = y + cellSize * 2;
  const eyeSize = cellSize * 3;
  let eyeMarkup: string;
  if (eyeShape === "circle") {
    eyeMarkup = `<circle cx="${eyeX + eyeSize / 2}" cy="${eyeY + eyeSize / 2}" r="${eyeSize / 2}" fill="${eyePaint}" />`;
  } else if (eyeShape === "diamond") {
    const cx = eyeX + eyeSize / 2;
    const cy = eyeY + eyeSize / 2;
    const r = eyeSize / 2;
    eyeMarkup = `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="${eyePaint}" />`;
  } else {
    const r =
      eyeShape === "roundedSquare"
        ? (eyeSize / 2) *
          Math.max(0, Math.min(1, eyeRegion.cornerRadius ?? 0.5))
        : 0;
    eyeMarkup = `<rect x="${eyeX}" y="${eyeY}" width="${eyeSize}" height="${eyeSize}" rx="${r}" ry="${r}" fill="${eyePaint}" />`;
  }

  return `<g>${ringShapeMarkup}${eyeMarkup}</g>`;
}

/** Returns true if (row, col) falls within any of the 3 finder-pattern 9x9 footprints (including separator), used to skip double-rendering data/separator modules under finder areas. */
function isInFinderFootprint(row: number, col: number, size: number): boolean {
  return (
    (row < 8 && col < 8) ||
    (row < 8 && col >= size - 8) ||
    (row >= size - 8 && col < 8)
  );
}

export function renderSVG(qr: QRCodeBeauty): string {
  const {
    encoded,
    moduleSize,
    quietZoneModules,
    backgroundFill,
    dotRegion,
    finderRingRegion,
    finderEyeRegion,
    separatorFill,
    timingPatternRegion,
    alignmentPatternRegion,
    logoConfig,
    borderConfig,
  } = qr._internal();

  const size = encoded.moduleCount;
  const contentPx = (size + quietZoneModules * 2) * moduleSize;
  const borderWidth = borderConfig ? borderConfig.width : 0;
  const totalPx = contentPx + borderWidth * 2;
  // Everything else renders shifted inward by borderWidth, so the border itself occupies
  // the outermost ring of the canvas without overlapping the quiet zone / code content.
  const contentOffset = borderWidth;
  const offset = quietZoneModules * moduleSize + contentOffset;
  const defs: string[] = [];
  const nextId = createGradientIdGenerator();

  const grid = encoded.matrix.toDarkGrid();
  const typeGrid = encoded.matrix.toTypeGrid();

  // Logo safe zone (if configured), computed in module coordinates.
  let logoZone: {
    startModule: number;
    endModule: number;
    moduleSpan: number;
  } | null = null;
  if (logoConfig) {
    // Must mirror QRCodeBeauty.setLogo's resolution exactly (same default-when-unset and
    // allowUnsafeSize logic), or the validated ratio and the actually-rendered ratio can
    // silently diverge.
    const ratio = resolveLogoSizeRatio(
      logoConfig.sizeRatio,
      encoded.errorCorrectionLevel,
      logoConfig.allowUnsafeSize ?? false,
    );
    logoZone = computeLogoSafeZone(size, ratio);
  }

  const bgPaint = resolveFill(backgroundFill, defs, nextId);
  const dotPaint = resolveFill(dotRegion.fill, defs, nextId);
  const sepPaint = resolveFill(separatorFill, defs, nextId);
  const timingPaint = resolveFill(timingPatternRegion.fill, defs, nextId);
  const alignPaint = resolveFill(alignmentPatternRegion.fill, defs, nextId);

  const parts: string[] = [];
  parts.push(
    `<rect x="${contentOffset}" y="${contentOffset}" width="${contentPx}" height="${contentPx}" fill="${bgPaint}" />`,
  );
  if (borderConfig) {
    const borderPaint = resolveFill(borderConfig.color, defs, nextId);
    const half = borderConfig.width / 2;
    const r = borderConfig.cornerRadius ?? 0;
    // Stroked rect centered on the border ring, so the stroke is fully contained within
    // the canvas bounds (an SVG stroke straddles its path's centerline, so without this
    // inset the outer half of the stroke would be clipped at the image edge).
    parts.push(
      `<rect x="${half}" y="${half}" width="${totalPx - borderConfig.width}" height="${totalPx - borderConfig.width}" ` +
        `rx="${r}" ry="${r}" fill="none" stroke="${borderPaint}" stroke-width="${borderConfig.width}" />`,
    );
  }

  // Finder patterns: render as 3 composite shapes, skip their footprint when walking the grid below.
  const finderAnchors: [number, number][] = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [r, c] of finderAnchors) {
    parts.push(
      renderFinderPattern(
        r,
        c,
        moduleSize,
        offset,
        offset,
        finderRingRegion,
        finderEyeRegion,
        bgPaint,
        defs,
        nextId,
      ),
    );
  }

  // Walk every remaining module: separators, timing, alignment, and data.
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (isInFinderFootprint(row, col, size)) continue; // already drawn as composite finder shapes

      // Skip modules under the logo safe zone entirely (logo will be drawn on top, but
      // skipping avoids wasted markup and keeps the SVG output cleaner / smaller).
      if (
        logoZone &&
        row >= logoZone.startModule &&
        row < logoZone.endModule &&
        col >= logoZone.startModule &&
        col < logoZone.endModule
      ) {
        continue;
      }

      const moduleType = typeGrid[row][col];
      const dark = grid[row][col];
      const x = offset + col * moduleSize;
      const y = offset + row * moduleSize;

      if (moduleType === ModuleType.Separator) {
        parts.push(
          `<rect x="${x}" y="${y}" width="${moduleSize}" height="${moduleSize}" fill="${sepPaint}" />`,
        );
        continue;
      }

      if (moduleType === ModuleType.TimingPattern) {
        if (!dark) continue; // timing pattern light modules show background, nothing to draw
        parts.push(
          renderModuleShape(
            x,
            y,
            moduleSize,
            timingPatternRegion.shape,
            timingPatternRegion.inset ?? 0,
            timingPatternRegion.cornerRadius ?? 0,
            timingPaint,
          ),
        );
        continue;
      }

      if (moduleType === ModuleType.AlignmentPattern) {
        if (!dark) continue;
        const shape = alignmentPatternRegion.shape ?? "square";
        const r =
          shape === "roundedSquare"
            ? moduleSize *
              Math.max(
                0,
                Math.min(1, alignmentPatternRegion.cornerRadius ?? 0.5),
              )
            : 0;
        if (shape === "circle") {
          parts.push(
            `<circle cx="${x + moduleSize / 2}" cy="${y + moduleSize / 2}" r="${moduleSize / 2}" fill="${alignPaint}" />`,
          );
        } else {
          parts.push(
            `<rect x="${x}" y="${y}" width="${moduleSize}" height="${moduleSize}" rx="${r}" ry="${r}" fill="${alignPaint}" />`,
          );
        }
        continue;
      }

      // Data, format info, and version info modules: render light ones as background (no-op)
      // and dark ones using the data-module ("dot") style. Format/version info modules carry
      // real, required data (EC level, mask, version) and must remain visually consistent
      // with the data region — styling them differently would not break scanning by itself,
      // but mixing styles there has no benefit and adds visual noise, so they share the dot style.
      if (!dark) continue;
      parts.push(
        renderModuleShape(
          x,
          y,
          moduleSize,
          dotRegion.shape,
          dotRegion.inset ?? 0,
          dotRegion.cornerRadius ?? 0,
          dotPaint,
        ),
      );
    }
  }

  // Logo overlay: background knockout shape + the image itself.
  if (logoConfig && logoZone) {
    const zoneX = offset + logoZone.startModule * moduleSize;
    const zoneY = offset + logoZone.startModule * moduleSize;
    const zoneSize = logoZone.moduleSpan * moduleSize;
    const frameShape = logoConfig.frameShape ?? "roundedSquare";
    const frameCornerFrac = logoConfig.cornerRadius ?? 0.18;
    const padding = (logoConfig.padding ?? 0.08) * zoneSize;

    const imgX = zoneX + padding;
    const imgY = zoneY + padding;
    const imgSize = zoneSize - padding * 2;

    if (logoConfig.backgroundFill) {
      if (frameShape === "circle") {
        parts.push(
          `<circle cx="${zoneX + zoneSize / 2}" cy="${zoneY + zoneSize / 2}" r="${zoneSize / 2}" fill="${escapeAttr(logoConfig.backgroundFill)}" />`,
        );
      } else {
        const r =
          frameShape === "roundedSquare" ? frameCornerFrac * zoneSize : 0;
        parts.push(
          `<rect x="${zoneX}" y="${zoneY}" width="${zoneSize}" height="${zoneSize}" rx="${r}" ry="${r}" fill="${escapeAttr(logoConfig.backgroundFill)}" />`,
        );
      }
    }

    const logoClipId = `logo-clip-${nextId()}`;
    if (frameShape === "circle") {
      const cx = imgX + imgSize / 2;
      const cy = imgY + imgSize / 2;
      const r = imgSize / 2;
      defs.push(
        `<clipPath id="${logoClipId}" clipPathUnits="userSpaceOnUse"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath>`,
      );
    } else {
      const rx =
        frameShape === "roundedSquare"
          ? Math.max(0, Math.min(1, frameCornerFrac)) * imgSize
          : 0;
      defs.push(
        `<clipPath id="${logoClipId}" clipPathUnits="userSpaceOnUse"><rect x="${imgX}" y="${imgY}" width="${imgSize}" height="${imgSize}" rx="${rx}" ry="${rx}" /></clipPath>`,
      );
    }

    parts.push(
      `<image x="${imgX}" y="${imgY}" width="${imgSize}" height="${imgSize}" href="${escapeAttr(logoConfig.source)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${logoClipId})" />`,
    );
  }

  const defsMarkup = defs.length ? `<defs>${defs.join("")}</defs>` : "";

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalPx}" height="${totalPx}" viewBox="0 0 ${totalPx} ${totalPx}">` +
    defsMarkup +
    parts.join("") +
    `</svg>`
  );
}
