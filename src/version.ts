import { JahisTcError } from "./errors.ts";
import { skipBom, toSource, type Source } from "./input.ts";
import type { Line } from "./lines.ts";
import { DIRECTIONS } from "./spec/codes.ts";
import { VERSION } from "./spec/records.ts";
import type { Payload, ReadOptions, VersionInfo } from "./types.ts";

/**
 * The newest version number this library knows. It is used by Ver. 2.5 and Ver. 2.6 of the specification.
 * Versions 01 to 08 differ only in added records and in fields added at the end of a line, so all are read the same way.
 */
export const LATEST_SUPPORTED_VERSION = 8;

/** `JAHISTC` and a version number of two digits (table 3-9). */
const SIGNATURE = /^JAHISTC\d{2}/;
const SIGNATURE_LENGTH = 9;

const hasSignature = (bytes: Uint8Array): boolean =>
  SIGNATURE.test(String.fromCharCode(...bytes.subarray(0, SIGNATURE_LENGTH)));

/**
 * Tells whether a payload is JAHIS TC data. It looks only at the start, so it is cheap for any input.
 *
 * It needs no encoding, because the start is the same in all of them. It cannot tell which encoding the rest is in.
 * @param payload the bytes in a QR code or file, or text. A byte order mark of UTF-8 is skipped
 * @throws {TypeError} when `payload` is neither
 */
export const isJahisTc = (payload: Payload): boolean =>
  // A few characters are enough. The rest of a long string does not have to be converted.
  hasSignature(skipBom(toSource(typeof payload === "string" ? payload.slice(0, SIGNATURE_LENGTH + 1) : payload).bytes));

/**
 * Prepares the input of a public function that reads data.
 * @throws {JahisTcError} `not_jahis_tc`
 * @throws {TypeError} for an argument of the wrong type
 */
export function openPayload(payload: Payload, options?: ReadOptions): Source {
  const source = toSource(payload, options);
  if (!hasSignature(source.bytes)) throw new JahisTcError("not_jahis_tc");
  return source;
}

/** Reads the version line of data that passed {@link openPayload}. */
export const readVersion = ({ fields }: Line): VersionInfo => ({
  number: Number(fields[VERSION.at.version]!.slice(SIGNATURE_LENGTH - 2, SIGNATURE_LENGTH)),
  direction: DIRECTIONS.get(fields[VERSION.at.direction] ?? "") ?? null,
});
