export class BitBuffer {
  private bits: number[] = [];

  get length(): number {
    return this.bits.length;
  }

  putBit(bit: 0 | 1): void {
    this.bits.push(bit);
  }

  putBits(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i--) {
      this.putBit(((value >>> i) & 1) as 0 | 1);
    }
  }

  toBytes(): number[] {
    const bytes: number[] = [];
    for (let i = 0; i < this.bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) {
        byte = (byte << 1) | (this.bits[i + j] ?? 0);
      }
      bytes.push(byte);
    }
    return bytes;
  }

  clone(): BitBuffer {
    const b = new BitBuffer();
    b.bits = [...this.bits];
    return b;
  }
}

const ALPHANUMERIC_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

export function isNumeric(str: string): boolean {
  return /^[0-9]*$/.test(str);
}

export function isAlphanumeric(str: string): boolean {
  return [...str].every((c) => ALPHANUMERIC_CHARS.includes(c));
}

/** UTF-8 byte encoding for arbitrary text (URLs, messages, etc). */
export function utf8Bytes(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}
