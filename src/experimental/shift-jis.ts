import { decodeText } from "../input.ts";

/** Two bytes of `■`, which stands for a character that cannot be written (table 3-4). */
export const REPLACEMENT: readonly number[] = [0x81, 0xa1];

/**
 * Ranges of JIS X 0208-1983 in Shift_JIS, without the additions of vendors and of later editions (table 3-4).
 * Other systems may show those additions as different characters, which is dangerous in a name.
 */
const RANGES: readonly (readonly [first: number, last: number])[] = [
  [0x8140, 0x84fc],
  [0x889f, 0x9ffc],
  [0xe040, 0xeaa2],
];

/** Characters that decoders disagree about. Either one of a pair is accepted. */
const VARIANTS = ["〜～", "−－", "—―", "‖∥", "¢￠", "£￡", "¬￢", "\u00c5\u212b"];

/** Builds a table from characters to bytes, because the standard library can only decode. */
function createTable(): ReadonlyMap<string, readonly number[]> {
  const table = new Map<string, readonly number[]>();
  const add = (bytes: readonly number[]) => {
    const character = decodeText({ bytes: Uint8Array.from(bytes), encoding: "shift_jis" });
    if (character.length === 1 && character !== "\ufffd" && !table.has(character)) table.set(character, bytes);
  };
  // Printable ASCII, except the comma, which separates fields.
  for (let byte = 0x20; byte <= 0x7e; byte += 1) if (byte !== 0x2c) table.set(String.fromCharCode(byte), [byte]);
  // Half-width katakana.
  for (let byte = 0xa1; byte <= 0xdf; byte += 1) add([byte]);
  for (const [first, last] of RANGES) {
    for (let code = first; code <= last; code += 1) {
      const trail = code & 0xff;
      if (trail >= 0x40 && trail !== 0x7f && trail <= 0xfc) add([code >> 8, trail]);
    }
  }
  for (const [one, other] of VARIANTS.map((pair) => [...pair] as [string, string])) {
    const bytes = table.get(one) ?? table.get(other);
    if (bytes) table.set(one, bytes).set(other, bytes);
  }
  // It has a meaning of its own, so a text must not contain it.
  table.delete("■");
  return table;
}

let table: ReadonlyMap<string, readonly number[]> | undefined;

/**
 * Finds the bytes of one character. `undefined` when it cannot be written.
 * The table is built on first use, so that applications that only read do not pay for it.
 */
export function bytesOf(character: string): readonly number[] | undefined {
  table ??= createTable();
  return table.get(character);
}
