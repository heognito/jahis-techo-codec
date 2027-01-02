import { createRepetitionLimit, type RepetitionLimit } from "../limits.ts";
import { recordNumberOf, type Line } from "../lines.ts";
import { segmentPayload, type Segment } from "../segments.ts";
import { SEXES } from "../spec/codes.ts";
import { RECORDS } from "../spec/records.ts";
import type { Notebook, NotebookRecord, Patient, Payload, ReadOptions, WarningCode } from "../types.ts";
import { createValueReader, quietReader } from "../values.ts";
import { LATEST_SUPPORTED_VERSION, readVersion } from "../version.ts";
import { readSelfPurchase } from "./self-purchase.ts";
import { readVisit } from "./visit.ts";

/** Records of a visit or purchase whose main content has a place in the result. */
const MAPPED: ReadonlySet<string> = new Set(
  [
    RECORDS.otc,
    RECORDS.date,
    RECORDS.dispenser,
    RECORDS.pharmacist,
    RECORDS.prescriber,
    RECORDS.doctor,
    RECORDS.medication,
    RECORDS.medicationSupplement,
    RECORDS.medicationCaution,
    RECORDS.usage,
    RECORDS.usageSupplement,
    RECORDS.prescriptionCaution,
    RECORDS.caution,
    RECORDS.information,
    RECORDS.leftover,
    RECORDS.remark,
    RECORDS.patientNote,
  ].map(({ number }) => number),
);

/** Reads the patient. Values that cannot be read become `null` without a warning, because they belong to no record. */
function readPatient(shared: readonly Line[]): Patient | null {
  const { number, at } = RECORDS.patient;
  const line = shared.find((one) => recordNumberOf(one) === number);
  if (!line) return null;
  return {
    name: quietReader.text(line, at.name),
    kana: quietReader.text(line, at.kana),
    birthDate: quietReader.date(line, at.birthDate),
    sex: SEXES.get(quietReader.text(line, at.sex)) ?? null,
  };
}

/** Reads one record. Its warnings depend only on the lines in its own payload. */
function readRecord(
  { kind, own, payload }: Segment,
  isSharedLeftOut: boolean,
  isNewer: boolean,
  limit: RepetitionLimit,
): NotebookRecord<Payload> {
  const warnings = new Set<WarningCode>();
  const warn = (code: WarningCode) => void warnings.add(code);
  if (isNewer) warn("newer_version");
  const read = createValueReader(warn);
  const content = kind === "visit" ? readVisit(own, read, warn, limit) : readSelfPurchase(own, read);
  if (isSharedLeftOut || own.some((line) => !MAPPED.has(recordNumberOf(line)))) warn("unmapped_data");
  return { kind, ...content, warnings: [...warnings], payload };
}

/**
 * Reads a complete payload into records.
 *
 * Broken values never cause an exception. They are left empty and reported in {@link NotebookRecord.warnings}.
 * Show the result to a person before relying on it.
 * @param payload the bytes in a QR code or file, or text. Join divided data with `joinParts()` first
 * @param options the encoding of bytes. A string needs none
 * @returns the notebook. `records` is empty when the data has neither a date nor an over-the-counter medicine
 * @throws {JahisTcError} `not_jahis_tc`, `split_payload` or `too_complex`
 */
export function parse(payload: Uint8Array, options?: ReadOptions): Notebook;
export function parse(payload: string): Notebook<string>;
export function parse(payload: Payload, options?: ReadOptions): Notebook<Payload> {
  const limit = createRepetitionLimit();
  const { version: versionLine, shared, segments } = segmentPayload(payload, options, limit);
  const version = readVersion(versionLine);
  const isNewer = version.number > LATEST_SUPPORTED_VERSION;
  // Among the shared lines, only the first patient is in the result. A medication before the first date is one of them.
  const isSharedLeftOut = shared.some((line) => recordNumberOf(line) !== RECORDS.patient.number) || shared.length > 1;
  return {
    version,
    patient: readPatient(shared),
    records: segments.map((segment) => readRecord(segment, isSharedLeftOut, isNewer, limit)),
  };
}
