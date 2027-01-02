import type { Line } from "../lines.ts";
import { countFields, type RecordLayout } from "../spec/records.ts";
import { isExistingDate, toAmount } from "../values.ts";
import { JahisTcEncodeError, type JahisTcEncodeErrorCode } from "./errors.ts";
import { bytesOf, REPLACEMENT } from "./shift-jis.ts";

type Optional<Value> = Value | null | undefined;

/** A line that is ready to be joined. It has no fields to read. */
export type EncodedLine = Pick<Line, "raw">;

/** The fields of a line, by the keys of its layout. */
type Fields<Key extends string> = Partial<Record<Key, string | null | undefined>>;

/** Throws at a place in the input. */
export function fail(code: JahisTcEncodeErrorCode, path: string): never {
  throw new JahisTcEncodeError(code, path);
}

/** Creates lines. Everything that is written goes through here, so every field is checked. */
export interface LineWriter {
  /**
   * Creates one line, with all of its fields in order.
   * @param path place of the values in the input, for errors
   * @param required fields that must not be empty
   */
  line<Key extends string>(
    layout: RecordLayout<Key>,
    path: string,
    fields: Fields<Key>,
    required?: readonly NoInfer<Key>[],
  ): EncodedLine;
}

/**
 * Turns a missing value into an empty text.
 * Callers without types can pass anything, so a value that is not a string is an error like any other.
 */
function textOf(value: unknown, path: string): string {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : fail("invalid_value", path);
}

const COMMA = 0x2c;
/** A character with the marks that belong to it, such as a separate voiced sound mark. */
const COMBINED = /\P{M}\p{M}+/gu;
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/**
 * @param version the version number of the data. Records and fields that it does not have are refused
 * @param replaces whether a character that cannot be written becomes `■` instead of an error
 */
export function createLineWriter(version: number, replaces = false): LineWriter {
  const encode = (value: string, path: string): number[] => {
    // A line break inside a value could start a record that nobody asked for.
    if (CONTROL_CHARACTER.test(value)) fail("unsupported_character", path);
    // The specification requires a full-width comma, because a half-width one separates fields (table 3-4).
    // Only marks are composed. Normalizing everything would also replace some variants of kanji in names.
    const text = value
      .trim()
      .replace(COMBINED, (combined) => combined.normalize("NFC"))
      .replaceAll(",", "，");
    return [...text].flatMap(
      (character) => bytesOf(character) ?? (replaces ? REPLACEMENT : fail("unsupported_character", path)),
    );
  };
  return {
    line(layout, path, values, required = []) {
      const { number, fields: layoutFields } = layout;
      const available = countFields(layout, version);
      if (available === 0) fail("unsupported_version", path);
      const cells = layoutFields.map(([key, , maxBytes], index) => {
        const fieldPath = path ? `${path}.${key}` : key;
        const cell = encode(textOf(values[key], fieldPath), fieldPath);
        if (cell.length === 0 && required.includes(key)) fail("missing_value", fieldPath);
        if (cell.length > maxBytes) fail("too_long", fieldPath);
        if (cell.length > 0 && index >= available) fail("unsupported_version", fieldPath);
        return cell;
      });
      const start = number ? [[...number].map((digit) => digit.charCodeAt(0))] : [];
      const raw = Uint8Array.from(
        [...start, ...cells.slice(0, available)].flatMap((cell, index) => (index > 0 ? [COMMA, ...cell] : cell)),
      );
      return { raw };
    },
  };
}

/** Writes a date, as 8 digits. */
export function dateField(value: Optional<string>, path: string): string {
  const date = textOf(value, path);
  return !date || isExistingDate(date) ? date.replaceAll("-", "") : fail("invalid_value", path);
}

/** Writes an amount without extra zeros. It accepts exactly what `parse()` reads back as the same amount. */
export function amountField(value: Optional<string>, path: string): string {
  const amount = textOf(value, path);
  if (!amount) return "";
  return (/^\d+(\.\d+)?$/.test(amount) ? toAmount(amount) : null) ?? fail("invalid_value", path);
}

/** Writes a value that must have a certain form. */
export function patternField(value: Optional<string>, pattern: RegExp, path: string): string {
  const text = textOf(value, path);
  return !text || pattern.test(text) ? text : fail("invalid_value", path);
}

/** Writes the code of a choice. The value is checked, because callers without types can pass anything. */
export function choiceField<Choice extends string>(
  value: Optional<Choice>,
  codes: ReadonlyMap<Choice, string>,
  path: string,
): string {
  if (value === null || value === undefined) return "";
  return codes.get(value) ?? fail("invalid_value", path);
}
