import { JahisTcError } from "../errors.ts";
import { joinLines, splitLines, type Line } from "../lines.ts";
import { RECORDS } from "../spec/records.ts";
import { isSplitControl, MAX_PARTS, partOfLines } from "../split.ts";
import { LATEST_SUPPORTED_VERSION, openPayload } from "../version.ts";
import type { DivideOptions } from "./types.ts";
import { createLineWriter, fail, patternField, type EncodedLine } from "./writer.ts";

const LINE_END_LENGTH = 2;
const sizeOf = ({ raw }: EncodedLine): number => raw.length + LINE_END_LENGTH;

/**
 * Divides a payload that is too large for one QR code, as the specification describes in 3.2.9 (3).
 *
 * It cuts only between lines. `joinParts()` puts the parts together again.
 * @param payload a complete payload in Shift_JIS, such as the result of `encode()`
 * @returns the parts in order. A payload that already fits is returned alone, as a copy with the same bytes
 * @throws {JahisTcError} `not_jahis_tc` or `split_payload`
 * @throws {JahisTcEncodeError} `invalid_value` for an option, or `too_long` when `maxBytes` is too small
 * @experimental The options and the result can change in any MINOR version.
 */
export function divide(payload: Uint8Array, { id, maxBytes }: DivideOptions): Uint8Array<ArrayBuffer>[] {
  // The option makes a string an error. The parts would silently be in UTF-8, which pharmacies cannot read.
  const source = openPayload(payload, { encoding: "shift_jis" });
  const checkedId = patternField(id, /^\d{1,14}$/, "id") || fail("missing_value", "id");
  if (!Number.isInteger(maxBytes) || maxBytes < 1) fail("invalid_value", "maxBytes");
  const all = splitLines(source);
  if (partOfLines(all)) throw new JahisTcError("split_payload");
  // A copy, because a `Buffer` may be a view of a larger buffer that holds other data.
  if (payload.length <= maxBytes) return [new Uint8Array(payload)];

  const writer = createLineWriter(LATEST_SUPPORTED_VERSION);
  const controlLine = (total: number, number: number) =>
    writer.line(RECORDS.splitControl, "", { id: checkedId, total: String(total), number: String(number) });
  const [version, ...lines] = all as [Line, ...Line[]];
  // The number of parts is not known yet, so leave space for the longest control line.
  const available = maxBytes - sizeOf(version) - sizeOf(controlLine(MAX_PARTS, MAX_PARTS));

  const contents = lines.filter((one) => !isSplitControl(one));
  if (contents.length === 0) {
    // Only blank lines made it too large.
    return sizeOf(version) <= maxBytes ? [joinLines([version])] : fail("too_long", "maxBytes");
  }
  const parts: Line[][] = [];
  let used = Number.POSITIVE_INFINITY;
  for (const line of contents) {
    const size = sizeOf(line);
    if (size > available) fail("too_long", "maxBytes");
    if (used + size > available) {
      parts.push([]);
      used = 0;
    }
    parts.at(-1)!.push(line);
    used += size;
  }
  if (parts.length > MAX_PARTS) fail("too_long", "maxBytes");
  return parts.map((part, index) => joinLines([version, ...part, controlLine(parts.length, index + 1)]));
}
