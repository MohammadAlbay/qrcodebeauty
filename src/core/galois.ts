/**
 * GF(256) Galois Field arithmetic for Reed-Solomon error correction,
 * as specified in ISO/IEC 18004 Annex A.
 * Field generator polynomial: x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
 */
export class GaloisField {
  private static readonly EXP_TABLE: number[] = new Array(512);
  private static readonly LOG_TABLE: number[] = new Array(256);
  private static initialized = false;

  static init(): void {
    if (GaloisField.initialized) return;
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GaloisField.EXP_TABLE[i] = x;
      GaloisField.LOG_TABLE[x] = i;
      x <<= 1;
      if (x & 0x100) {
        x ^= 0x11d;
      }
    }
    for (let i = 255; i < 512; i++) {
      GaloisField.EXP_TABLE[i] = GaloisField.EXP_TABLE[i - 255];
    }
    GaloisField.initialized = true;
  }

  static exp(n: number): number {
    GaloisField.init();
    let idx = n;
    while (idx < 0) idx += 255;
    return GaloisField.EXP_TABLE[idx % 255];
  }

  static log(n: number): number {
    GaloisField.init();
    if (n === 0) throw new Error("log(0) is undefined in GF(256)");
    return GaloisField.LOG_TABLE[n];
  }

  static multiply(a: number, b: number): number {
    if (a === 0 || b === 0) return 0;
    return GaloisField.exp(GaloisField.log(a) + GaloisField.log(b));
  }

  static divide(a: number, b: number): number {
    if (b === 0) throw new Error("Division by zero in GF(256)");
    if (a === 0) return 0;
    return GaloisField.exp(GaloisField.log(a) - GaloisField.log(b));
  }
}

/** Polynomial over GF(256), coefficients in descending order of degree. */
export class GFPoly {
  readonly coefficients: number[];

  constructor(coefficients: number[]) {
    if (coefficients.length === 0) throw new Error("GFPoly requires at least one coefficient");
    let firstNonZero = 0;
    while (firstNonZero < coefficients.length - 1 && coefficients[firstNonZero] === 0) {
      firstNonZero++;
    }
    this.coefficients = coefficients.slice(firstNonZero);
  }

  get degree(): number {
    return this.coefficients.length - 1;
  }

  isZero(): boolean {
    return this.coefficients[0] === 0;
  }

  coeffAt(degree: number): number {
    return this.coefficients[this.coefficients.length - 1 - degree] ?? 0;
  }

  multiply(other: GFPoly): GFPoly {
    if (this.isZero() || other.isZero()) return new GFPoly([0]);
    const a = this.coefficients;
    const b = other.coefficients;
    const result = new Array(a.length + b.length - 1).fill(0);
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b.length; j++) {
        result[i + j] ^= GaloisField.multiply(a[i], b[j]);
      }
    }
    return new GFPoly(result);
  }

  multiplyByMonomial(degree: number, coefficient: number): GFPoly {
    if (coefficient === 0) return new GFPoly([0]);
    const result = new Array(this.coefficients.length + degree).fill(0);
    for (let i = 0; i < this.coefficients.length; i++) {
      result[i] = GaloisField.multiply(this.coefficients[i], coefficient);
    }
    return new GFPoly(result);
  }

  xor(other: GFPoly): GFPoly {
    if (this.isZero()) return other;
    if (other.isZero()) return this;
    let smaller = this.coefficients;
    let larger = other.coefficients;
    if (smaller.length > larger.length) [smaller, larger] = [larger, smaller];
    const diff = larger.length - smaller.length;
    const result = larger.slice(0, diff);
    for (let i = diff; i < larger.length; i++) {
      result.push(larger[i] ^ smaller[i - diff]);
    }
    return new GFPoly(result);
  }

  divide(divisor: GFPoly): { quotient: GFPoly; remainder: GFPoly } {
    let remainder: GFPoly = this;
    const quotientCoeffs = new Array(Math.max(0, this.degree - divisor.degree + 1)).fill(0);
    while (!remainder.isZero() && remainder.degree >= divisor.degree) {
      const degreeDiff = remainder.degree - divisor.degree;
      const scale = GaloisField.divide(remainder.coeffAt(remainder.degree), divisor.coeffAt(divisor.degree));
      quotientCoeffs[quotientCoeffs.length - 1 - degreeDiff] = scale;
      const term = divisor.multiplyByMonomial(degreeDiff, scale);
      remainder = remainder.xor(term);
    }
    return { quotient: new GFPoly(quotientCoeffs.length ? quotientCoeffs : [0]), remainder };
  }
}

/** Reed-Solomon encoder producing error correction codewords per ISO/IEC 18004 Annex A. */
export class ReedSolomonEncoder {
  private static generatorCache = new Map<number, GFPoly>();

  private static buildGenerator(degree: number): GFPoly {
    const cached = ReedSolomonEncoder.generatorCache.get(degree);
    if (cached) return cached;
    let g = new GFPoly([1]);
    for (let i = 0; i < degree; i++) {
      g = g.multiply(new GFPoly([1, GaloisField.exp(i)]));
    }
    ReedSolomonEncoder.generatorCache.set(degree, g);
    return g;
  }

  /** Returns the error correction codewords (length = ecCount) for the given data codewords. */
  static encode(dataCodewords: number[], ecCount: number): number[] {
    const generator = ReedSolomonEncoder.buildGenerator(ecCount);
    const paddedData = [...dataCodewords, ...new Array(ecCount).fill(0)];
    const messagePoly = new GFPoly(paddedData);
    const { remainder } = messagePoly.divide(generator);
    const remainderCoeffs = remainder.coefficients;
    const ec = new Array(ecCount).fill(0);
    const offset = ecCount - remainderCoeffs.length;
    for (let i = 0; i < remainderCoeffs.length; i++) {
      ec[offset + i] = remainderCoeffs[i];
    }
    return ec;
  }
}
