/** Character encoding of bytes. The specification uses Shift_JIS, so QR codes do too. */
export type TextEncoding = "shift_jis" | "utf-8";

/** The data: the original bytes, or text that was already decoded correctly. */
export type Payload = Uint8Array | string;

/** Options for reading bytes. */
export interface ReadOptions {
  /**
   * `shift_jis` when not given. Use `utf-8` only for data that another program converted.
   * It is never detected, because some Shift_JIS text is valid UTF-8 with a different meaning.
   */
  readonly encoding?: TextEncoding | undefined;
}

/**
 * Dosage form (appended table 4 of the specification).
 *
 * The meaning of {@link Medication.doseAmount} depends on it: the amount per day for `internal`, `decoction` and
 * `hot_water`, the amount per use for `as_needed`, and the total amount for the others (table 3-20).
 */
export type DosageForm =
  | "internal"
  | "internal_drops"
  | "as_needed"
  | "injection"
  | "external"
  | "decoction"
  | "hot_water"
  | "material"
  | "other";

/**
 * Something the reader should have a person check.
 *
 * - `newer_version`: the data declares a version newer than this library knows, so something may have been missed
 * - `unreadable_text`: some bytes are not valid in the encoding, or the text already had U+FFFD
 * - `invalid_value`: a date, amount or count could not be read and was left `null`
 * - `missing_dosage_form`: no usable dosage form was given, so `internal` was assumed
 * - `missing_unit`: a medication has no unit
 * - `unmapped_data`: the payload has records that {@link NotebookRecord} has no place for (for example, allergies).
 *   They are still available through `describe()`
 */
export type WarningCode =
  "newer_version" | "unreadable_text" | "invalid_value" | "missing_dosage_form" | "missing_unit" | "unmapped_data";

/** Who created the data for whom (table 3-9). */
export type Direction = "provider_to_patient" | "patient_to_provider";

/** The version record, which is always the first line. */
export interface VersionInfo {
  /** The two digits after `JAHISTC`. This is not the version of the specification document. */
  readonly number: number;
  /** `null` when it is missing, as in versions 01 and 02, or unknown. */
  readonly direction: Direction | null;
}

/** The person the notebook belongs to (table 3-10). */
export interface Patient {
  readonly name: string;
  /** Reading of the name in katakana. Empty when not given. */
  readonly kana: string;
  /** `YYYY-MM-DD`, or `null` when it is missing or cannot be read. */
  readonly birthDate: string | null;
  readonly sex: "male" | "female" | null;
}

/** A drug code and the system it belongs to (table 3-20). */
export interface MedicationCode {
  /**
   * - `receipt`: code for electronic medical fee claims
   * - `mhlw`: code of the drug price standard, by the Ministry of Health, Labour and Welfare
   * - `yj`: YJ code
   * - `hot`: HOT code
   * - `null`: a system this library does not know
   */
  readonly system: "receipt" | "mhlw" | "yj" | "hot" | null;
  readonly value: string;
}

/** One medication. */
export interface Medication {
  readonly kind: "prescription" | "otc";
  readonly name: string;
  readonly genericName: string | null;
  readonly code: MedicationCode | null;
  readonly dosageForm: DosageForm;
  /** A decimal string, never a number, so that no precision is lost. `null` when it cannot be read. */
  readonly doseAmount: string | null;
  /** Unit name. Common abbreviations such as `Ｔ` are expanded. */
  readonly unit: string | null;
  /** Directions for use and their supplements, one element per field of the original data. */
  readonly usage: readonly string[];
  /** Number of days, or the number of doses for `as_needed`. `null` for forms where the format fixes it to 1. */
  readonly count: number | null;
  /** Period in which an over-the-counter medicine was taken (`YYYY-MM-DD`). */
  readonly takenFrom: string | null;
  readonly takenUntil: string | null;
}

/** Free text attached to a record. */
export interface Remark {
  readonly kind: "doctor" | "pharmacist" | "caution" | "information" | "leftover" | "remark" | "patient_note";
  /** Names of the medications it is about. Empty when it is about the whole record. */
  readonly medications: readonly string[];
  readonly text: string;
}

/**
 * One visit, or the over-the-counter medicines a person bought by themselves.
 * @typeParam P `Uint8Array` when bytes were read, `string` when text was read
 */
export interface NotebookRecord<P extends Payload = Uint8Array> {
  readonly kind: "visit" | "self_purchase";
  /** Date of prescription, given when a hospital dispensed the medicine (`YYYY-MM-DD`). */
  readonly visitedOn: string | null;
  /** Date of dispensing, given when a pharmacy dispensed the medicine (`YYYY-MM-DD`). */
  readonly dispensedOn: string | null;
  readonly hospital: string | null;
  readonly pharmacy: string | null;
  readonly medications: readonly Medication[];
  readonly remarks: readonly Remark[];
  readonly warnings: readonly WarningCode[];
  /**
   * The part of the original data that belongs to this record, including the version and patient lines.
   * Parsing it again, with the same options, gives this record alone, so records can be stored and deleted independently.
   */
  readonly payload: P;
}

/**
 * The result of `parse()`.
 * @typeParam P `Uint8Array` when bytes were read, `string` when text was read
 */
export interface Notebook<P extends Payload = Uint8Array> {
  readonly version: VersionInfo;
  readonly patient: Patient | null;
  /** Visits in the original order, then the over-the-counter medicines, if any, as one record. */
  readonly records: readonly NotebookRecord<P>[];
}

/** The position of a payload that was divided into several (table 3-32). */
export interface SplitPart {
  /** Shared by all parts of one set. */
  readonly id: string;
  /** Number of parts. `NaN` or out of range when the data is broken. */
  readonly total: number;
  /** Position, counted from 1. `NaN` or out of range when the data is broken. */
  readonly number: number;
}

/**
 * Why a group of `groupParts()` has no payload.
 *
 * - `incomplete`: some parts are missing. `missing` has their numbers
 * - `conflicting`: two different payloads claim to be the same part, so parts of two sets with one ID are mixed
 * - `invalid`: the position in the divided set is broken
 */
export type PartProblem = "incomplete" | "conflicting" | "invalid";

/**
 * One complete payload, or what is known about a divided set. Exactly one of `payload` and `problem` is `null`.
 * @typeParam P `Uint8Array` when bytes were passed, `string` when text was passed
 */
export interface PartGroup<P extends Payload = Uint8Array> {
  /** Shared by all parts of one set. `null` for a payload that was not divided, or when the position is broken. */
  readonly id: string | null;
  /** Number of parts. 1 for a payload that was not divided, `null` when the position is broken. */
  readonly total: number | null;
  /** Numbers of the parts that were not passed, counted from 1. */
  readonly missing: readonly number[];
  readonly problem: PartProblem | null;
  /** The complete data, already joined, for `parse()` and the other functions. */
  readonly payload: P | null;
}

/** One field, with its heading. */
export interface DescribedItem {
  /** Position in the line, counted from 0, where 0 is the record number. Use it to show headings of your own. */
  readonly index: number;
  /** Heading in Japanese. `null` for a field this library does not know. */
  readonly label: string | null;
  /** The value. A known code is replaced by its meaning in Japanese. */
  readonly text: string;
  /** `YYYY-MM-DD` when the field is a date that can be read. */
  readonly date: string | null;
}

/** One line, with its heading. */
export interface DescribedSection {
  /** Record number such as `"201"`. `null` for the version line. */
  readonly recordNumber: string | null;
  /** Heading in Japanese. `null` for a record this library does not know. */
  readonly title: string | null;
  readonly items: readonly DescribedItem[];
}

/** The result of `describe()`. */
export interface Description {
  readonly sections: readonly DescribedSection[];
  /** The whole payload as text. Only the character encoding is changed. */
  readonly text: string;
}

/**
 * What kind of personal information an item holds, so that it can be hidden when shown or printed.
 * `note` covers free text and data this library does not know, because anything may be written there.
 */
export type PersonalCategory =
  | "name"
  | "birth_date"
  | "sex"
  | "address"
  | "phone"
  | "emergency_contact"
  | "body"
  | "history"
  | "hospital"
  | "doctor"
  | "pharmacy"
  | "pharmacist"
  | "note";

/** One item on a slip. */
export interface SlipItem {
  /** Heading in Japanese. `null` for data this library does not know. */
  readonly label: string | null;
  readonly text: string;
  /** `YYYY-MM-DD` when the item is a date that can be read. */
  readonly date: string | null;
  /** `null` when the item is not personal information in itself. */
  readonly personal: PersonalCategory | null;
}

/** A medication on a slip. */
export interface SlipMedication {
  readonly name: string;
  /** Amount and unit, such as `3錠`. An amount that cannot be read is kept as written. */
  readonly amount: string | null;
  readonly notes: readonly SlipItem[];
}

/** Medications that share the same directions (an "RP" in the specification). */
export interface SlipGroup {
  readonly dosageForm: DosageForm | null;
  readonly medications: readonly SlipMedication[];
  readonly usage: readonly string[];
  /** Such as `14日分`. */
  readonly quantity: string | null;
  readonly notes: readonly SlipItem[];
}

/** One record arranged like the sticker a pharmacy puts in a paper notebook. */
export interface Slip {
  readonly date: string | null;
  readonly patient: readonly SlipItem[];
  readonly prescriber: readonly SlipItem[];
  readonly groups: readonly SlipGroup[];
  readonly notes: readonly SlipItem[];
  readonly dispenser: readonly SlipItem[];
}
