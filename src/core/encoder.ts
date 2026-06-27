import { GaloisField, ReedSolomonEncoder } from "./galois.js";
import { BitBuffer, utf8Bytes } from "./bitbuffer.js";
import {
  EncodingMode,
  ErrorCorrectionLevel,
  MODE_INDICATOR,
  charCountBits,
  getVersionInfo,
  totalDataCodewords,
} from "./tables.js";
import { ModuleType, QRMatrix, penaltyScore } from "./matrix.js";
import { QRDataInput, buildPayload } from "./dataTypes.js";

export interface EncodedQR {
  matrix: QRMatrix;
  version: number;
  errorCorrectionLevel: ErrorCorrectionLevel;
  maskPattern: number;
  payload: string;
  moduleCount: number;
}

function buildDataBits(payload: string, version: number): BitBuffer {
  const buffer = new BitBuffer();
  const bytes = utf8Bytes(payload);
  const mode = EncodingMode.Byte; // Byte mode (UTF-8) is used universally: it is the only
  // mode guaranteed to correctly represent every data type this library supports — URLs,
  // emails, vCards, and WiFi configs all contain characters outside the QR "alphanumeric"
  // charset (lowercase letters, @, /, etc.), so byte mode avoids silent mis-encoding.
  buffer.putBits(MODE_INDICATOR[mode], 4);
  buffer.putBits(bytes.length, charCountBits(mode, version));
  for (const byte of bytes) {
    buffer.putBits(byte, 8);
  }
  return buffer;
}

const PAD_BYTES = [0xec, 0x11];

function finalizeDataCodewords(buffer: BitBuffer, capacityCodewords: number): number[] {
  const capacityBits = capacityCodewords * 8;

  // Terminator: up to 4 zero bits.
  const terminatorLength = Math.min(4, capacityBits - buffer.length);
  if (terminatorLength > 0) buffer.putBits(0, terminatorLength);

  // Pad to a byte boundary.
  while (buffer.length % 8 !== 0) buffer.putBit(0);

  // Pad with alternating pad bytes until capacity is reached.
  const bytes = buffer.toBytes();
  let padIndex = 0;
  while (bytes.length < capacityCodewords) {
    bytes.push(PAD_BYTES[padIndex % 2]);
    padIndex++;
  }

  if (bytes.length > capacityCodewords) {
    throw new Error(
      `QRCodeBeauty: encoded data (${bytes.length} codewords) exceeds capacity ` +
      `(${capacityCodewords} codewords) even after selecting the largest supported version. ` +
      `Shorten the input data or use a higher error-correction-capable version range.`
    );
  }

  return bytes;
}

/** Selects the smallest version (1-9) that can hold the given payload at the requested EC level. */
function selectVersion(payload: string, level: ErrorCorrectionLevel): number {
  const byteLength = utf8Bytes(payload).length;
  for (let version = 1; version <= 9; version++) {
    const headerBits = 4 + charCountBits(EncodingMode.Byte, version);
    const capacityBits = totalDataCodewords(version, level) * 8;
    const capacityBytes = Math.floor((capacityBits - headerBits) / 8);
    if (byteLength <= capacityBytes) return version;
  }
  throw new Error(
    `QRCodeBeauty: payload of ${byteLength} bytes is too long to encode at error-correction ` +
    `level ${level} within supported versions 1-9 (max ~${Math.floor(((totalDataCodewords(9, level) * 8) - 16) / 8)} bytes at this level). ` +
    `Use a shorter payload (e.g. a short link instead of a long URL), or a lower EC level if a logo overlay is not required.`
  );
}

function interleaveCodewords(dataCodewords: number[], version: number, level: ErrorCorrectionLevel): number[] {
  const info = getVersionInfo(version, level);
  const blocks: { data: number[]; ec: number[] }[] = [];
  let offset = 0;

  for (let i = 0; i < info.group1Blocks; i++) {
    const data = dataCodewords.slice(offset, offset + info.group1DataCodewords);
    offset += info.group1DataCodewords;
    const ec = ReedSolomonEncoder.encode(data, info.ecCodewordsPerBlock);
    blocks.push({ data, ec });
  }
  for (let i = 0; i < info.group2Blocks; i++) {
    const data = dataCodewords.slice(offset, offset + info.group2DataCodewords);
    offset += info.group2DataCodewords;
    const ec = ReedSolomonEncoder.encode(data, info.ecCodewordsPerBlock);
    blocks.push({ data, ec });
  }

  const maxDataLen = Math.max(...blocks.map((b) => b.data.length));
  const result: number[] = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of blocks) {
      if (i < block.data.length) result.push(block.data[i]);
    }
  }
  for (let i = 0; i < info.ecCodewordsPerBlock; i++) {
    for (const block of blocks) {
      result.push(block.ec[i]);
    }
  }
  return result;
}

function codewordsToBits(codewords: number[]): (0 | 1)[] {
  const bits: (0 | 1)[] = [];
  for (const byte of codewords) {
    for (let i = 7; i >= 0; i--) {
      bits.push((((byte >> i) & 1) === 1 ? 1 : 0) as 0 | 1);
    }
  }
  return bits;
}

function buildBaseMatrix(version: number): QRMatrix {
  const matrix = new QRMatrix(version);
  matrix.placeFinderPattern(0, 0);
  matrix.placeFinderPattern(0, matrix.size - 7);
  matrix.placeFinderPattern(matrix.size - 7, 0);
  matrix.placeAllAlignmentPatterns();
  matrix.placeTimingPatterns();
  matrix.reserveFormatInfoAreas();
  matrix.placeVersionInfo();
  return matrix;
}

export function encodeQR(input: QRDataInput, level: ErrorCorrectionLevel = ErrorCorrectionLevel.H): EncodedQR {
  GaloisField.init();
  const payload = buildPayload(input);
  if (payload.length === 0) {
    throw new Error("QRCodeBeauty: cannot encode an empty payload.");
  }

  const version = selectVersion(payload, level);
  const capacityCodewords = totalDataCodewords(version, level);

  const bitBuffer = buildDataBits(payload, version);
  const dataCodewords = finalizeDataCodewords(bitBuffer, capacityCodewords);
  const interleaved = interleaveCodewords(dataCodewords, version, level);
  const dataBits = codewordsToBits(interleaved);

  // Build matrix once with function patterns, then try all 8 masks and keep the lowest penalty.
  let best: { matrix: QRMatrix; mask: number; score: number } | null = null;
  for (let mask = 0; mask < 8; mask++) {
    const matrix = buildBaseMatrix(version);
    matrix.placeData(dataBits);
    matrix.applyMask(mask);
    matrix.placeFormatInfo(level, mask);
    const score = penaltyScore(matrix.toDarkGrid());
    if (!best || score < best.score) {
      best = { matrix, mask, score };
    }
  }

  if (!best) {
    throw new Error("QRCodeBeauty: internal error — no mask candidate was produced.");
  }

  return {
    matrix: best.matrix,
    version,
    errorCorrectionLevel: level,
    maskPattern: best.mask,
    payload,
    moduleCount: best.matrix.size,
  };
}

export { ModuleType };
