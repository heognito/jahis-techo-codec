import type { Payload, ReadOptions, TextEncoding } from "./types.ts";

/** Bytes together with the encoding of their text, so that neither is used without the other. */
export interface Source {
  readonly bytes: Uint8Array;
  readonly encoding: TextEncoding;
}

const ENCODINGS: ReadonlySet<unknown> = new Set<TextEncoding>(["shift_jis", "utf-8"]);
const BOM = [0xef, 0xbb, 0xbf];

/** Decodes text without changing anything else. Bytes that are not valid become U+FFFD. */
export const decodeText = ({ bytes, encoding }: Source): string =>
  new TextDecoder(encoding, { ignoreBOM: true }).decode(bytes);

/** Removes the byte order mark that some programs put at the start of a UTF-8 file. */
export const skipBom = (bytes: Uint8Array): Uint8Array =>
  BOM.every((byte, index) => bytes[index] === byte) ? bytes.subarray(BOM.length) : bytes;

/** `instanceof` would refuse an array that comes from another realm, such as an iframe or a test environment. */
const isBytes = (value: unknown): value is Uint8Array =>
  Object.prototype.toString.call(value) === "[object Uint8Array]";

/**
 * Turns the input of a public function into bytes. A string becomes UTF-8, which can hold every character.
 * @throws {TypeError} when the caller made a mistake. The content of the data never causes it
 */
export function toSource(payload: Payload, options?: ReadOptions): Source {
  const encoding = options?.encoding;
  if (typeof payload === "string") {
    // The caller probably believes that the string still holds the original bytes.
    if (encoding !== undefined) throw new TypeError("The encoding option is only for bytes, not for a string.");
    return { bytes: skipBom(new TextEncoder().encode(payload)), encoding: "utf-8" };
  }
  if (!isBytes(payload)) throw new TypeError("The payload must be a Uint8Array or a string.");
  if (encoding !== undefined && !ENCODINGS.has(encoding)) {
    throw new TypeError('The encoding must be "shift_jis" or "utf-8".');
  }
  return encoding === "utf-8" ? { bytes: skipBom(payload), encoding } : { bytes: payload, encoding: "shift_jis" };
}

/** Turns bytes made from a source back into the kind of value that the caller passed. */
export const toSameKind = (payload: Payload, { bytes, encoding }: Source): Payload =>
  typeof payload === "string" ? decodeText({ bytes, encoding }) : bytes;
