import { decodeText } from "./input.ts";
import { recordNumberOf, splitLines, type Line } from "./lines.ts";
import { layoutOf, VERSION, type Field, type RecordLayout } from "./spec/records.ts";
import type { DescribedItem, DescribedSection, Description, Payload, ReadOptions } from "./types.ts";
import { quietReader } from "./values.ts";
import { openPayload } from "./version.ts";

/** Describes one field. Returns `null` for an empty value, and for a code whose meaning is not worth showing. */
function describeField(line: Line, index: number, field: Field | undefined): DescribedItem | null {
  const value = line.fields[index];
  if (!value) return null;
  // A field added by a newer version.
  if (!field) return { index, label: null, text: value, date: null };
  const [, label, , reading] = field;
  if (reading === "date") return { index, label, text: value, date: quietReader.date(line, index) };
  // A code that is not in the table is shown as written.
  const text = reading?.get(value) ?? value;
  return text ? { index, label, text, date: null } : null;
}

/** Describes the fields of a line, from the position where its layout starts. */
function describeLine(line: Line, { fields }: RecordLayout, first: number): DescribedItem[] {
  return line.fields.slice(first).flatMap((_, offset) => describeField(line, first + offset, fields[offset]) ?? []);
}

/** Describes one line. */
function describeSection(line: Line, isVersion: boolean): DescribedSection {
  if (isVersion) return { recordNumber: null, title: VERSION.title, items: describeLine(line, VERSION, 0) };
  const recordNumber = recordNumberOf(line);
  const layout = layoutOf(recordNumber);
  if (layout) return { recordNumber, title: layout.title, items: describeLine(line, layout, 1) };
  // The whole line is the best clue to a record that is not known.
  return {
    recordNumber,
    title: null,
    items: [{ index: 0, label: null, text: line.fields.join(","), date: null }],
  };
}

/**
 * Describes everything in a payload, line by line, with headings in Japanese.
 *
 * Unlike `parse()`, it drops nothing that has a meaning: unknown records and fields are included without a heading.
 * It also accepts one part of a divided set.
 * @param payload the bytes in a QR code or file, or text
 * @param options the encoding of bytes. A string needs none
 * @throws {JahisTcError} `not_jahis_tc`
 */
export function describe(payload: Uint8Array, options?: ReadOptions): Description;
export function describe(payload: string): Description;
export function describe(payload: Payload, options?: ReadOptions): Description {
  const source = openPayload(payload, options);
  return {
    sections: splitLines(source)
      .map((line, position) => describeSection(line, position === 0))
      .filter(({ items }) => items.length > 0),
    text: decodeText(source),
  };
}
