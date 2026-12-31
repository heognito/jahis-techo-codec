import { JahisTcError } from "./errors.ts";
import { toSameKind, type Source } from "./input.ts";
import { joinLines, recordNumberOf, splitLines, type Line } from "./lines.ts";
import { RECORDS } from "./spec/records.ts";
import type { PartGroup, Payload, ReadOptions, SplitPart } from "./types.ts";
import { openPayload } from "./version.ts";

/** The largest number of parts the format can express (table 3-32). */
export const MAX_PARTS = 999;

const { number: SPLIT_CONTROL, at } = RECORDS.splitControl;

/** Whether a line only describes the division. It is not part of the content. */
export const isSplitControl = (line: Line): boolean => recordNumberOf(line) === SPLIT_CONTROL;

/** Finds the position in a divided set, from lines that are already split. */
export function partOfLines(lines: readonly Line[]): SplitPart | null {
  const fields = lines.find(isSplitControl)?.fields;
  // A set of one part is already complete.
  if (!fields || Number(fields[at.total]) === 1) return null;
  return { id: fields[at.id] ?? "", total: Number(fields[at.total]), number: Number(fields[at.number]) };
}

/**
 * Tells which part of a divided set a payload is.
 *
 * This is the division of the data itself (record 911). It is separate from the structured append feature of QR codes,
 * which has to be resolved before the bytes are passed to this library.
 * @returns `null` when the payload is complete by itself. A broken position is returned as it is, so check it before use
 * @param options the encoding of bytes. A string needs none
 * @throws {JahisTcError} `not_jahis_tc`
 */
export function getSplitPart(payload: Uint8Array, options?: ReadOptions): SplitPart | null;
export function getSplitPart(payload: string): SplitPart | null;
export function getSplitPart(payload: Payload, options?: ReadOptions): SplitPart | null {
  return partOfLines(splitLines(openPayload(payload, options)));
}

const isSameBytes = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

const isPosition = (value: number, max: number): boolean => Number.isInteger(value) && value >= 1 && value <= max;

/** A payload with a valid position in a divided set. */
interface Part extends SplitPart {
  readonly source: Source;
  readonly lines: readonly Line[];
}

/** Checks the position in a divided set. Returns `null` when it is broken. */
function openPart(source: Source): Part | "complete" | null {
  const lines = splitLines(source);
  const part = partOfLines(lines);
  if (!part) return "complete";
  if (!isPosition(part.total, MAX_PARTS) || !isPosition(part.number, part.total)) return null;
  return { ...part, source, lines };
}

/** Joins a whole set, in the order of the numbers. */
function joinWhole(parts: Iterable<Part>): Source {
  const ordered = [...parts].sort((a, b) => a.number - b.number);
  // Every part repeats the version line and has its own control line (3.2.9 of the specification).
  const [version] = ordered[0]!.lines;
  const contents = ordered.flatMap(({ lines }) => lines.slice(1).filter((line) => !isSplitControl(line)));
  return { ...ordered[0]!.source, bytes: joinLines([version!, ...contents]) };
}

/** Their encodings would be mixed in one result. */
function checkSameKind(payloads: readonly Payload[]): void {
  if (new Set(payloads.map((payload) => typeof payload)).size > 1) {
    throw new TypeError("The payloads must be all bytes or all strings.");
  }
}

/**
 * Joins the parts of one divided set into a complete payload.
 *
 * The data may be cut in the middle of a prescription, so parts must be joined before they are parsed.
 * Use {@link groupParts} when the payloads can belong to different sets, or when some can be missing.
 * @param payloads all parts, in any order. The same part may appear more than once
 * @param options the encoding of bytes. Strings need none
 * @returns the data as it was before it was divided, as bytes or as a string like the parts
 * @throws {JahisTcError} `not_jahis_tc`, `invalid_part`, `mixed_parts` or `incomplete_parts`
 */
export function joinParts(payloads: readonly Uint8Array[], options?: ReadOptions): Uint8Array;
export function joinParts(payloads: readonly string[]): string;
export function joinParts(payloads: readonly Payload[], options?: ReadOptions): Payload {
  checkSameKind(payloads);
  const parts = payloads.map((payload) => {
    const part = openPart(openPayload(payload, options));
    if (part === null || part === "complete") throw new JahisTcError("invalid_part");
    return part;
  });
  const [first] = parts;
  if (!first) throw new JahisTcError("incomplete_parts");

  const byNumber = new Map<number, Part>();
  for (const part of parts) {
    const known = byNumber.get(part.number);
    const isOther = part.id !== first.id || part.total !== first.total;
    // Two sets can share an ID. Different content at the same position gives that away.
    if (isOther || (known && !isSameBytes(known.source.bytes, part.source.bytes)))
      throw new JahisTcError("mixed_parts");
    byNumber.set(part.number, part);
  }
  if (byNumber.size < first.total) throw new JahisTcError("incomplete_parts");
  return toSameKind(payloads[0]!, joinWhole(byNumber.values()));
}

/**
 * Sorts any number of payloads into sets, joins those that are complete, and tells what the others lack.
 *
 * Use it for everything that a person has scanned. Unlike {@link joinParts}, it does not refuse all payloads because of
 * one of them.
 * @param payloads complete payloads and parts of any sets, in any order. One that appears twice counts once
 * @param options the encoding of bytes. Strings need none
 * @returns one group for each set and each complete payload, in the order in which they first appear
 * @throws {JahisTcError} `not_jahis_tc`. Sort out other data with `isJahisTc()` first
 */
export function groupParts(payloads: readonly Uint8Array[], options?: ReadOptions): PartGroup[];
export function groupParts(payloads: readonly string[]): PartGroup<string>[];
export function groupParts(payloads: readonly Payload[], options?: ReadOptions): PartGroup<Payload>[] {
  checkSameKind(payloads);
  // Functions, because a set is known only after the last payload. A `Map` keeps the order in which keys were added.
  const groups = new Map<string, () => PartGroup<Payload>>();
  const sets = new Map<string, { byNumber: Map<number, Part>; isConflicting: boolean }>();
  for (const payload of payloads) {
    const source = openPayload(payload, options);
    const part = openPart(source);
    if (part === null || part === "complete") {
      // The content is the key. Comparing each payload with all others would take too long for many of them.
      const group: PartGroup<Payload> =
        part === null
          ? { id: null, total: null, missing: [], problem: "invalid", payload: null }
          : { id: null, total: 1, missing: [], problem: null, payload };
      groups.set(`payload:${BYTES_AS_TEXT.decode(source.bytes)}`, () => group);
      continue;
    }
    // Sets with another total are certainly different, even if they share an ID.
    const key = `set:${part.total}:${part.id}`;
    let set = sets.get(key);
    if (!set) {
      const added = { byNumber: new Map<number, Part>(), isConflicting: false };
      set = added;
      sets.set(key, added);
      groups.set(key, () => finishGroup(part, added.byNumber, added.isConflicting, payload));
    }
    const known = set.byNumber.get(part.number);
    if (!known) set.byNumber.set(part.number, part);
    else if (!isSameBytes(known.source.bytes, source.bytes)) set.isConflicting = true;
  }
  return [...groups.values()].map((finish) => finish());
}

/** Gives each byte its own character, so that equal text means equal bytes. */
const BYTES_AS_TEXT = new TextDecoder("latin1");

function finishGroup(
  { id, total }: Part,
  byNumber: ReadonlyMap<number, Part>,
  isConflicting: boolean,
  sample: Payload,
): PartGroup<Payload> {
  const missing = Array.from({ length: total }, (_, index) => index + 1).filter((number) => !byNumber.has(number));
  // It is not known which of the parts belong together, so joining them could mix two patients.
  if (isConflicting) return { id, total, missing, problem: "conflicting", payload: null };
  if (missing.length > 0) return { id, total, missing, problem: "incomplete", payload: null };
  return { id, total, missing, problem: null, payload: toSameKind(sample, joinWhole(byNumber.values())) };
}
