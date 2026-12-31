import type { Direction, DosageForm, MedicationCode } from "../types.ts";

// Property names follow `src/spec/records.ts`, so that the path in an error names the property of the caller.
// Every optional value also accepts `null`, because `parse()` returns `null` for missing values.

/** Who wrote something (note 1 of table 3-11). */
export type Author = "medical_staff" | "patient" | "other" | "unknown";

/** Something written by an author. */
export interface Authored {
  /**
   * By default `medical_staff` for data from a provider and `patient` for data from a patient.
   * When a patient passes on what a pharmacy wrote, without changes, set `medical_staff`.
   */
  readonly author?: Author | null;
}

export interface PatientInput {
  readonly name: string;
  readonly sex: "male" | "female";
  /** `YYYY-MM-DD` */
  readonly birthDate: string;
  readonly postalCode?: string | null;
  readonly address?: string | null;
  readonly phone?: string | null;
  readonly emergencyContact?: string | null;
  readonly bloodType?: string | null;
  /** Kilograms, as a decimal string with up to 3 digits before and after the decimal point. */
  readonly weight?: string | null;
  readonly kana?: string | null;
}

export interface HistoryInput extends Authored {
  readonly type: "allergy" | "side_effect" | "medical_history" | "other";
  readonly text: string;
}

export interface IngredientInput {
  readonly name: string;
  /** Code of the self-medication database. */
  readonly code?: string | null;
}

/** An over-the-counter medicine. */
export interface OtcInput extends Authored {
  readonly name: string;
  readonly takenFrom?: string | null;
  readonly takenUntil?: string | null;
  readonly janCode?: string | null;
  readonly ingredients?: readonly IngredientInput[];
}

export interface MemoInput extends Authored {
  readonly text: string;
  readonly enteredOn?: string | null;
}

export interface FamilyPharmacistInput extends Authored {
  readonly name: string;
  readonly pharmacy: string;
  readonly contact: string;
  readonly from?: string | null;
  readonly until?: string | null;
}

/** A hospital or pharmacy. Data from a provider requires `prefecture` and `feeTable`. */
interface InstitutionInput<FeeTable extends string> {
  readonly name: string;
  /** Prefecture code, from `01` to `47`. */
  readonly prefecture?: string | null;
  readonly feeTable?: FeeTable | null;
  /** Institution code of 7 digits. Leave it out only while it is being applied for. */
  readonly code?: string | null;
}

/** Who dispensed the medicine. `feeTable` is `dispensing` for a pharmacy. */
export interface DispenserInput extends InstitutionInput<"medical" | "dental" | "dispensing"> {
  readonly postalCode?: string | null;
  readonly address?: string | null;
  readonly phone?: string | null;
}

/** The hospital that wrote the prescription. */
export type PrescriberInput = InstitutionInput<"medical" | "dental">;

export interface MedicationInput {
  readonly name: string;
  /** A decimal string, up to 6 digits before the decimal point and 5 after it. Its meaning depends on the form. */
  readonly doseAmount?: string | null;
  readonly unit?: string | null;
  readonly code?: MedicationCode | null;
  readonly genericName?: string | null;
  readonly genericCode?: string | null;
  readonly supplements?: readonly string[];
  readonly cautions?: readonly string[];
}

export interface UsageInput {
  readonly text?: string | null;
  readonly dosageForm?: DosageForm | null;
  /** Days, or doses for `as_needed`. Leave it out for forms where the format fixes it to 1. */
  readonly count?: number | null;
  /** JAMI usage code. */
  readonly code?: string | null;
}

/** Medications that share the same directions (an "RP" in the specification). */
export interface PrescriptionInput {
  /** Give it for every prescription of a visit, or for none. */
  readonly doctor?: { readonly name: string; readonly department?: string | null } | null;
  readonly medications: readonly MedicationInput[];
  readonly usage?: UsageInput | null;
  readonly usageSupplements?: readonly string[];
  readonly cautions?: readonly string[];
}

/** One visit. `author` applies to everything in it. */
export interface VisitInput extends Authored {
  /** The date of dispensing for a pharmacy, and of prescription for a hospital (`YYYY-MM-DD`). */
  readonly date: string;
  readonly dispenser?: DispenserInput | null;
  /** The pharmacist, or the doctor if there was none, who dispensed. */
  readonly pharmacist?: { readonly name: string; readonly contact?: string | null } | null;
  readonly prescriber?: PrescriberInput | null;
  readonly prescriptions?: readonly PrescriptionInput[];
  readonly cautions?: readonly string[];
  readonly information?: readonly {
    readonly type: "side_effect_in_hospital" | "care_after_discharge" | "other";
    readonly text: string;
  }[];
  readonly leftovers?: readonly string[];
  readonly remarks?: readonly string[];
  readonly patientNotes?: readonly { readonly text: string; readonly enteredOn?: string | null }[];
}

/** Everything that one payload can hold. */
export interface NotebookInput {
  /** Decides what is required, as in the specification. */
  readonly direction: Direction;
  /** Required for data from a patient. */
  readonly patient?: PatientInput | null;
  readonly histories?: readonly HistoryInput[];
  readonly otc?: readonly OtcInput[];
  readonly memos?: readonly MemoInput[];
  /** At least one is required for data from a provider. They are written from the newest to the oldest. */
  readonly visits?: readonly VisitInput[];
  readonly familyPharmacists?: readonly FamilyPharmacistInput[];
}

/** A version number that can be written: the two digits after `JAHISTC`. */
export type WritableVersion = 3 | 4 | 5 | 6 | 7 | 8;

export interface EncodeOptions {
  /**
   * The version to write. 8, the newest, when not given.
   *
   * Choose an older one for a system that refuses newer data. A value that the version has no place for causes
   * `unsupported_version`. Nothing is left out silently.
   */
  readonly version?: WritableVersion;
  /**
   * What to do with a character that the format does not have, such as `髙` or an emoji.
   *
   * - `error` (default): throw `unsupported_character`, so that a person can choose another one
   * - `replace`: write `■`, as the specification describes for characters without a substitute
   */
  readonly unsupportedCharacters?: "error" | "replace";
}

export interface DivideOptions {
  /** Identifies the set. 1 to 14 digits, different for each payload. */
  readonly id: string;
  /** The most bytes one part may have. It depends on the size of the QR code. */
  readonly maxBytes: number;
}
