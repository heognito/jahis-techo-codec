import { JahisTcError } from "./errors.ts";
import { toSameKind } from "./input.ts";
import type { RepetitionLimit } from "./limits.ts";
import { joinLines, recordNumberOf, splitLines, type Line } from "./lines.ts";
import { RECORDS } from "./spec/records.ts";
import { isSplitControl, partOfLines } from "./split.ts";
import type { Payload, ReadOptions } from "./types.ts";
import { openPayload } from "./version.ts";

/** The lines of one notebook record. */
export interface Segment {
  readonly kind: "visit" | "self_purchase";
  /** Lines of this record alone. */
  readonly own: readonly Line[];
  /** Lines shared by every record, followed by {@link own}. The version line is not included. */
  readonly lines: readonly Line[];
  /** The version line and {@link lines} as the same kind of value as the input. */
  readonly payload: Payload;
}

/** A payload divided into records. */
export interface SegmentedPayload {
  readonly version: Line;
  /** Lines about the patient and the whole data. */
  readonly shared: readonly Line[];
  readonly segments: readonly Segment[];
}

/** Records that belong to no date, wherever they are written (table 3-6). */
const SHARED: ReadonlySet<string> = new Set(
  [RECORDS.patient, RECORDS.history, RECORDS.memo, RECORDS.familyPharmacist].map(({ number }) => number),
);

const OTC: ReadonlySet<string> = new Set([RECORDS.otc, RECORDS.otcIngredient].map(({ number }) => number));

/**
 * Divides a payload into records: one for each date, and one for all over-the-counter medicines.
 *
 * `parse()` and `layOutSlips()` both start here, so that prescriptions of different dates are never mixed. RP numbers
 * start again from 1 on each date.
 * @param limit counts the shared lines, which every record repeats
 * @throws {JahisTcError} `not_jahis_tc`, `split_payload` or `too_complex`
 */
export function segmentPayload(
  payload: Payload,
  options: ReadOptions | undefined,
  limit: RepetitionLimit,
): SegmentedPayload {
  const source = openPayload(payload, options);
  const all = splitLines(source);
  if (partOfLines(all)) throw new JahisTcError("split_payload");
  const [version, ...lines] = all as [Line, ...Line[]];

  const shared: Line[] = [];
  const otc: Line[] = [];
  const visits: Line[][] = [];
  for (const line of lines) {
    const number = recordNumberOf(line);
    const visit = visits.at(-1);
    if (isSplitControl(line)) continue;
    else if (OTC.has(number)) otc.push(line);
    else if (number === RECORDS.date.number) visits.push([line]);
    // Without a date yet, there is no visit that an unknown line could belong to.
    else if (SHARED.has(number) || !visit) shared.push(line);
    else visit.push(line);
  }

  limit.repeat(joinLines(shared).length, visits.length + (otc.length > 0 ? 1 : 0));
  const toSegment = (kind: Segment["kind"], own: readonly Line[]): Segment => {
    const lines = [...shared, ...own];
    return { kind, own, lines, payload: toSameKind(payload, { ...source, bytes: joinLines([version, ...lines]) }) };
  };
  const segments = visits.map((visit) => toSegment("visit", visit));
  if (otc.length > 0) segments.push(toSegment("self_purchase", otc));
  return { version, shared, segments };
}
