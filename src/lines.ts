import { decodeText, type Source } from "./input.ts";

/** One line of the data, which the specification calls a "record". */
export interface Line {
  /** Trimmed fields. The first one is the record number (table 3-5), except on the version line. */
  readonly fields: readonly string[];
  /** The original bytes, without the line end. */
  readonly raw: Uint8Array;
}

const LF = 0x0a;
const CR = 0x0d;
const EOF = 0x1a;

const HALF_WIDTH_KATAKANA = /[\uff61-\uff9f]+/g;

/** Makes half-width katakana full-width for readability. Letters and digits stay as written. */
const widenKatakana = (text: string): string =>
  text.replace(HALF_WIDTH_KATAKANA, (katakana) => katakana.normalize("NFKC"));

/**
 * Splits a payload into lines (table 3-1).
 *
 * Cutting bytes before decoding is safe, because neither Shift_JIS nor UTF-8 uses the bytes of a line feed or a comma
 * inside another character. Quotation marks have no meaning in this format (table 3-4), so this is not a CSV parser.
 * Lines that end with LF alone, blank lines and surrounding spaces are accepted, because they exist in real data.
 */
export function splitLines({ bytes: payload, encoding }: Source): Line[] {
  const end = payload.indexOf(EOF);
  const data = end < 0 ? payload : payload.subarray(0, end);
  const lines: Line[] = [];
  for (let start = 0; start < data.length;) {
    const lineFeed = data.indexOf(LF, start);
    const next = lineFeed < 0 ? data.length : lineFeed;
    let stop = next;
    while (stop > start && data[stop - 1] === CR) stop -= 1;
    const raw = data.subarray(start, stop);
    const fields = widenKatakana(decodeText({ bytes: raw, encoding }))
      .split(",")
      .map((field) => field.trim());
    if (fields.some(Boolean)) lines.push({ fields, raw });
    start = next + 1;
  }
  return lines;
}

/** Joins lines into a payload, keeping the original bytes of each line and ending all of them with CRLF. */
export function joinLines(lines: readonly Pick<Line, "raw">[]): Uint8Array<ArrayBuffer> {
  const payload = new Uint8Array(lines.reduce((total, { raw }) => total + raw.length + 2, 0));
  let offset = 0;
  for (const { raw } of lines) {
    payload.set(raw, offset);
    payload.set([CR, LF], offset + raw.length);
    offset += raw.length + 2;
  }
  return payload;
}

/** The record number of a line. */
export const recordNumberOf = ({ fields }: Line): string => fields[0] ?? "";
