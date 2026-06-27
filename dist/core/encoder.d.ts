import { ErrorCorrectionLevel } from './tables.js';
import { ModuleType, QRMatrix } from './matrix.js';
import { QRDataInput } from './dataTypes.js';
export interface EncodedQR {
    matrix: QRMatrix;
    version: number;
    errorCorrectionLevel: ErrorCorrectionLevel;
    maskPattern: number;
    payload: string;
    moduleCount: number;
}
export declare function encodeQR(input: QRDataInput, level?: ErrorCorrectionLevel): EncodedQR;
export { ModuleType };
