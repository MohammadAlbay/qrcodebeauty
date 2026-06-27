// src/index.ts

// Core Class
export { QRCodeBeauty } from "./style/QRCodeBeauty.js";
export type { QRCodeBeautyOptions } from "./style/QRCodeBeauty.js";

// Data Types & Enums
export type { QRDataInput } from "./core/dataTypes.js";
export { ErrorCorrectionLevel } from "./core/tables.js";

// Styling Helpers
export { solid, linearGradient, radialGradient } from "./style/types.js";
export type { LogoConfig } from "./style/logo.js";
export type {
  Fill,
  GradientStop,
  DotShape,
  FinderRingShape,
  FinderEyeShape,
} from "./style/types.js";
