import type { Line } from "./lines.ts";
import { ERA_OFFSETS } from "./spec/codes.ts";
import type { WarningCode } from "./types.ts";

/** Reads fields. A value that cannot be read becomes `null` and a warning, never a guess or an exception. */
export interface ValueReader {
  /** The text of a field. Empty when it is empty or the line is too short, as in older versions. */
  text(line: Line, index: number): string;
  /** A date in the Western calendar (8 digits) or the Japanese one (an era letter and 6 digits), as `YYYY-MM-DD`. */
  date(line: Line, index: number): string | null;
  /** A positive amount, as a decimal string without extra zeros. */
  amount(line: Line, index: number): string | null;
  /** A whole number from 1 to 999. */
  count(line: Line, index: number): number | null;
}

/** Same limits as the format: 6 digits before the decimal point and 5 after it (table 3-20). */
const AMOUNT = /^0*(\d{1,6})(?:\.(\d{1,5}?)0*)?$/;

const DATE = /^([MTSHR])?(\d{4}|\d{2})(\d{2})(\d{2})$/;

/** Whether a text is a date that exists, as `YYYY-MM-DD`. */
export function isExistingDate(date: string): boolean {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : Number.NaN;
  // `Date` moves 30 February to March, so a date that changes does not exist.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date);
}

/** Turns a date field into `YYYY-MM-DD`, or `null` when it is not a date that exists. */
function toIsoDate(text: string): string | null {
  const [, era, year = "", month = "", day = ""] = DATE.exec(text.normalize("NFKC").toUpperCase()) ?? [];
  // A year has 2 digits with an era and 4 without one. There is no year 0 in an era.
  if (!year || (era === undefined) !== (year.length === 4) || (era !== undefined && year === "00")) return null;
  const fullYear = (ERA_OFFSETS.get(era ?? "") ?? 0) + Number(year);
  const date = `${String(fullYear).padStart(4, "0")}-${month}-${day}`;
  return isExistingDate(date) ? date : null;
}

/** Turns an amount field into a decimal string, or `null` when it is not a positive number. */
export function toAmount(text: string): string | null {
  const [, whole, fraction] = AMOUNT.exec(text.normalize("NFKC").replace(/^\./, "0.")) ?? [];
  if (whole === undefined) return null;
  const amount = fraction && Number(fraction) > 0 ? `${Number(whole)}.${fraction}` : String(Number(whole));
  return amount === "0" ? null : amount;
}

/** Turns a count field into a number, or `null` when it is not between 1 and 999. */
function toCount(text: string): number | null {
  const digits = text.normalize("NFKC");
  return /^\d{1,3}$/.test(digits) && Number(digits) > 0 ? Number(digits) : null;
}

/**
 * Creates a reader.
 * @param warn receives a warning each time a value cannot be read. It may receive the same one many times
 */
export function createValueReader(warn: (code: WarningCode) => void = () => {}): ValueReader {
  const text = ({ fields }: Line, index: number): string => {
    const value = fields[index] ?? "";
    if (value.includes("\ufffd")) warn("unreadable_text");
    return value;
  };
  const converted =
    <Value>(convert: (text: string) => Value | null) =>
    (line: Line, index: number): Value | null => {
      const value = text(line, index);
      const result = convert(value);
      // An empty field is a value that was left out, not a broken one.
      if (value && result === null) warn("invalid_value");
      return result;
    };
  return { text, date: converted(toIsoDate), amount: converted(toAmount), count: converted(toCount) };
}

/** A reader for places where warnings have nowhere to go, because `parse()` already reports them. */
export const quietReader: ValueReader = createValueReader();
