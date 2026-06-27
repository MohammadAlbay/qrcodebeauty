/**
 * GF(256) Galois Field arithmetic for Reed-Solomon error correction,
 * as specified in ISO/IEC 18004 Annex A.
 * Field generator polynomial: x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
 */
export declare class GaloisField {
    private static readonly EXP_TABLE;
    private static readonly LOG_TABLE;
    private static initialized;
    static init(): void;
    static exp(n: number): number;
    static log(n: number): number;
    static multiply(a: number, b: number): number;
    static divide(a: number, b: number): number;
}
/** Polynomial over GF(256), coefficients in descending order of degree. */
export declare class GFPoly {
    readonly coefficients: number[];
    constructor(coefficients: number[]);
    get degree(): number;
    isZero(): boolean;
    coeffAt(degree: number): number;
    multiply(other: GFPoly): GFPoly;
    multiplyByMonomial(degree: number, coefficient: number): GFPoly;
    xor(other: GFPoly): GFPoly;
    divide(divisor: GFPoly): {
        quotient: GFPoly;
        remainder: GFPoly;
    };
}
/** Reed-Solomon encoder producing error correction codewords per ISO/IEC 18004 Annex A. */
export declare class ReedSolomonEncoder {
    private static generatorCache;
    private static buildGenerator;
    /** Returns the error correction codewords (length = ecCount) for the given data codewords. */
    static encode(dataCodewords: number[], ecCount: number): number[];
}
