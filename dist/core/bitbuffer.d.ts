export declare class BitBuffer {
    private bits;
    get length(): number;
    putBit(bit: 0 | 1): void;
    putBits(value: number, length: number): void;
    toBytes(): number[];
    clone(): BitBuffer;
}
export declare function isNumeric(str: string): boolean;
export declare function isAlphanumeric(str: string): boolean;
/** UTF-8 byte encoding for arbitrary text (URLs, messages, etc). */
export declare function utf8Bytes(str: string): number[];
