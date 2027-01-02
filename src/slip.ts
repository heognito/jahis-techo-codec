import { createRepetitionLimit } from "./limits.ts";
import { recordNumberOf, type Line } from "./lines.ts";
import { segmentPayload } from "./segments.ts";
import { dosageFormOf, HISTORY_LABELS, isDispensedByPharmacy, normalizeUnit, SEX_LABELS } from "./spec/codes.ts";
import { layoutOf, RECORDS } from "./spec/records.ts";
import type { DosageForm, Payload, PersonalCategory, ReadOptions, Slip, SlipItem } from "./types.ts";
import { quietReader as read } from "./values.ts";

interface MutableMedication {
  readonly name: string;
  readonly amount: string | null;
  readonly notes: SlipItem[];
}

interface MutableGroup {
  dosageForm: DosageForm | null;
  readonly medications: MutableMedication[];
  readonly usage: string[];
  quantity: string | null;
  readonly notes: SlipItem[];
}

/** A slip while its lines are being added. */
interface Draft {
  date: string | null;
  readonly patient: SlipItem[];
  readonly prescriber: SlipItem[];
  readonly groups: Map<string, MutableGroup>;
  readonly notes: SlipItem[];
  readonly dispenser: SlipItem[];
  readonly dispenserCategory: "pharmacy" | "hospital";
  readonly hasSeveralDoctors: boolean;
  /** Items about the doctor of the medications that follow. */
  doctor: readonly SlipItem[];
  /** The doctor last written on each group, when there are several. */
  readonly doctors: Map<MutableGroup, readonly SlipItem[]>;
  /** Whether {@link doctor} has a place on the slip already. */
  isDoctorWritten: boolean;
  /** Groups that have a dosage form and a quantity already. */
  readonly withUsage: Set<MutableGroup>;
  /** The last medication, which records 281 and 291 are about. */
  medication: MutableMedication | undefined;
  /** Over-the-counter medicines by their serial number, to attach their ingredients. */
  readonly otc: Map<string, MutableMedication>;
}

/** Creates one item, or none for an empty value. */
const item = (label: string | null, text: string, personal: PersonalCategory | null = null): SlipItem[] =>
  text ? [{ label, text, date: null, personal }] : [];

/** Creates one item for a date, or none. */
const dateItem = (label: string, line: Line, index: number, personal: PersonalCategory | null = null): SlipItem[] =>
  item(label, read.text(line, index), personal).map((one) => ({ ...one, date: read.date(line, index) }));

/** Finds a group, or adds it. */
function groupOf({ groups }: Draft, key: string): MutableGroup {
  const group = groups.get(key) ?? { dosageForm: null, medications: [], usage: [], quantity: null, notes: [] };
  groups.set(key, group);
  return group;
}

/** The group of an RP number. The prefix keeps it apart from over-the-counter medicines, which have none. */
const rpGroupOf = (draft: Draft, rp: string): MutableGroup => groupOf(draft, `rp ${rp}`);

/** Writes a doctor on the whole slip, if no group has them. */
function finishDoctor(draft: Draft): void {
  if (!draft.isDoctorWritten) draft.prescriber.push(...draft.doctor);
  draft.isDoctorWritten = true;
}

/** Adds one line to a draft. */
type Handler = (draft: Draft, line: Line) => void;

/** Creates a handler for a record that only has a text about the whole visit. */
const noteHandler =
  (label: string, index: number): Handler =>
  (draft, line) =>
    void draft.notes.push(...item(label, read.text(line, index), "note"));

/** What to do with each record. A record that is not here is kept as a note. */
const HANDLERS: ReadonlyMap<string, Handler> = new Map<string, Handler>([
  [
    RECORDS.patient.number,
    ({ patient }, line) => {
      const { at } = RECORDS.patient;
      const sex = read.text(line, at.sex);
      patient.push(
        ...item("氏名", read.text(line, at.name), "name"),
        ...item("カナ", read.text(line, at.kana), "name"),
        ...item("性別", SEX_LABELS.get(sex) ?? sex, "sex"),
        ...dateItem("生年月日", line, at.birthDate, "birth_date"),
        ...item("郵便番号", read.text(line, at.postalCode), "address"),
        ...item("住所", read.text(line, at.address), "address"),
        ...item("電話番号", read.text(line, at.phone), "phone"),
        ...item("緊急連絡先", read.text(line, at.emergencyContact), "emergency_contact"),
        ...item("血液型", read.text(line, at.bloodType), "body"),
        ...item("体重（kg）", read.text(line, at.weight), "body"),
      );
    },
  ],
  [
    RECORDS.history.number,
    ({ patient }, line) => {
      const { at } = RECORDS.history;
      const type = read.text(line, at.type);
      // "Other" says nothing by itself on a slip, so it gets the same heading as an unknown type.
      const label = type === "9" ? undefined : HISTORY_LABELS.get(type);
      patient.push(...item(label ?? "特記", read.text(line, at.text), "history"));
    },
  ],
  [
    RECORDS.otc.number,
    (draft, line) => {
      const { at } = RECORDS.otc;
      const medication: MutableMedication = {
        name: read.text(line, at.name),
        amount: null,
        notes: [...dateItem("服用の開始日", line, at.takenFrom), ...dateItem("服用の終了日", line, at.takenUntil)],
      };
      draft.medication = medication;
      draft.otc.set(read.text(line, at.serial), medication);
      // They have no directions to share, so each gets a group of its own.
      groupOf(draft, `otc ${draft.groups.size}`).medications.push(medication);
    },
  ],
  [
    RECORDS.otcIngredient.number,
    ({ otc, notes }, line) => {
      const { at } = RECORDS.otcIngredient;
      const target = otc.get(read.text(line, at.serial))?.notes ?? notes;
      target.push(...item("成分", read.text(line, at.name)));
    },
  ],
  [
    RECORDS.memo.number,
    ({ notes }, line) => {
      const { at } = RECORDS.memo;
      notes.push(...item("手帳のメモ", read.text(line, at.text), "note"), ...dateItem("入力日", line, at.enteredOn));
    },
  ],
  [
    RECORDS.date.number,
    (draft, line) => {
      const { at } = RECORDS.date;
      draft.date = read.date(line, at.date);
      // Kept as written, so that a person can still read it.
      if (!draft.date) draft.notes.push(...item("日付", read.text(line, at.date)));
    },
  ],
  [
    RECORDS.dispenser.number,
    ({ dispenser, dispenserCategory: category }, line) => {
      const { at } = RECORDS.dispenser;
      dispenser.push(
        ...item(category === "pharmacy" ? "薬局" : "医療機関", read.text(line, at.name), category),
        ...item("郵便番号", read.text(line, at.postalCode), category),
        ...item("住所", read.text(line, at.address), category),
        ...item("電話番号", read.text(line, at.phone), category),
      );
    },
  ],
  [
    RECORDS.pharmacist.number,
    ({ dispenser }, line) => {
      const { at } = RECORDS.pharmacist;
      dispenser.push(
        ...item("薬剤師・医師", read.text(line, at.name), "pharmacist"),
        ...item("連絡先", read.text(line, at.contact), "pharmacist"),
      );
    },
  ],
  [
    RECORDS.prescriber.number,
    ({ prescriber }, line) =>
      void prescriber.push(...item("医療機関", read.text(line, RECORDS.prescriber.at.name), "hospital")),
  ],
  [
    RECORDS.doctor.number,
    (draft, line) => {
      const { at } = RECORDS.doctor;
      finishDoctor(draft);
      // This doctor prescribed everything until the next doctor line (table 3-19).
      draft.doctor = [
        ...item("処方医", read.text(line, at.name), "doctor"),
        ...item("診療科", read.text(line, at.department), "doctor"),
      ];
      draft.isDoctorWritten = false;
      if (!draft.hasSeveralDoctors) finishDoctor(draft);
    },
  ],
  [
    RECORDS.medication.number,
    (draft, line) => {
      const { at } = RECORDS.medication;
      const group = rpGroupOf(draft, read.text(line, at.rp));
      // Doctors are written per group only when there are several.
      if (draft.hasSeveralDoctors && draft.doctors.get(group) !== draft.doctor) {
        group.notes.push(...draft.doctor);
        draft.doctors.set(group, draft.doctor);
        draft.isDoctorWritten = true;
      }
      const amount = read.amount(line, at.doseAmount) ?? read.text(line, at.doseAmount);
      draft.medication = {
        name: read.text(line, at.name),
        amount: `${amount}${normalizeUnit(read.text(line, at.unit))}` || null,
        notes: item("一般名", read.text(line, at.genericName)),
      };
      group.medications.push(draft.medication);
    },
  ],
  [
    RECORDS.medicationSupplement.number,
    ({ medication, notes }, line) => {
      const text = read.text(line, RECORDS.medicationSupplement.at.text);
      (medication?.notes ?? notes).push(...item("補足", text));
    },
  ],
  [
    RECORDS.medicationCaution.number,
    ({ medication, notes }, line) => {
      const text = read.text(line, RECORDS.medicationCaution.at.text);
      (medication?.notes ?? notes).push(...item("注意", text));
    },
  ],
  [
    RECORDS.usage.number,
    (draft, line) => {
      const { at } = RECORDS.usage;
      const group = rpGroupOf(draft, read.text(line, at.rp));
      const text = read.text(line, at.text);
      const quantity = `${read.text(line, at.count)}${read.text(line, at.countUnit)}`;
      if (text) group.usage.push(text);
      if (draft.withUsage.has(group)) {
        // `parse()` uses the first directions too. The quantity of others must not replace it.
        group.notes.push(...item("数量", quantity));
        return;
      }
      draft.withUsage.add(group);
      group.dosageForm = dosageFormOf(read.text(line, at.dosageForm)) ?? null;
      group.quantity = quantity || null;
    },
  ],
  [
    RECORDS.usageSupplement.number,
    (draft, line) => {
      const { at } = RECORDS.usageSupplement;
      const text = read.text(line, at.text);
      const group = rpGroupOf(draft, read.text(line, at.rp));
      if (text) group.usage.push(text);
    },
  ],
  [
    RECORDS.prescriptionCaution.number,
    (draft, line) => {
      const { at } = RECORDS.prescriptionCaution;
      rpGroupOf(draft, read.text(line, at.rp)).notes.push(...item("注意", read.text(line, at.text)));
    },
  ],
  [RECORDS.caution.number, noteHandler("服用の注意", RECORDS.caution.at.text)],
  [RECORDS.information.number, noteHandler("医療機関などからの情報", RECORDS.information.at.text)],
  [RECORDS.leftover.number, noteHandler("残薬", RECORDS.leftover.at.text)],
  [RECORDS.remark.number, noteHandler("備考", RECORDS.remark.at.text)],
  [
    RECORDS.patientNote.number,
    ({ notes }, line) => {
      const { at } = RECORDS.patientNote;
      notes.push(
        ...item("患者などの記入", read.text(line, at.text), "note"),
        ...dateItem("入力日", line, at.enteredOn),
      );
    },
  ],
  [
    RECORDS.familyPharmacist.number,
    ({ notes }, line) => {
      const { at } = RECORDS.familyPharmacist;
      notes.push(
        ...item("かかりつけ薬剤師", read.text(line, at.name), "pharmacist"),
        ...item("勤務先の薬局", read.text(line, at.pharmacy), "pharmacy"),
        ...item("連絡先", read.text(line, at.contact), "pharmacist"),
        ...dateItem("担当の開始日", line, at.from),
        ...dateItem("担当の終了日", line, at.until),
      );
    },
  ],
]);

/** Prepares a draft with what has to be known before the first line is added. */
function createDraft(lines: readonly Line[]): Draft {
  const { dispenser, prescriber, doctor, medication } = RECORDS;
  const linesOf = (number: string) => lines.filter((line) => recordNumberOf(line) === number);
  const [dispenserLine] = linesOf(dispenser.number);
  // A medication before the only doctor was not prescribed by them.
  const first = lines.find((line) => [doctor.number, medication.number].includes(recordNumberOf(line)));
  const doctorCount = linesOf(doctor.number).length;
  const isBeforeDoctor = first !== undefined && recordNumberOf(first) === medication.number;
  const feeTable = dispenserLine ? read.text(dispenserLine, dispenser.at.feeTable) : "";
  return {
    date: null,
    patient: [],
    prescriber: [],
    groups: new Map(),
    notes: [],
    dispenser: [],
    dispenserCategory: isDispensedByPharmacy(feeTable, linesOf(prescriber.number).length > 0) ? "pharmacy" : "hospital",
    hasSeveralDoctors: doctorCount > 1 || (doctorCount === 1 && isBeforeDoctor),
    doctor: [],
    doctors: new Map(),
    isDoctorWritten: true,
    withUsage: new Set(),
    medication: undefined,
    otc: new Map(),
  };
}

/** Arranges the lines of one record. */
function layOutSlip(lines: readonly Line[]): Slip {
  const draft = createDraft(lines);
  for (const line of lines) {
    const number = recordNumberOf(line);
    const handle = HANDLERS.get(number);
    handle?.(draft, line);
    // Nobody knows what an unknown record or an added field holds, so it is marked as personal.
    const layout = handle && layoutOf(number);
    const unknown = layout ? line.fields.slice(layout.fields.length + 1) : [line.fields.join(",")];
    // One by one, because a line can have more fields than a function can take arguments.
    for (const text of unknown) draft.notes.push(...item(null, text, "note"));
  }
  finishDoctor(draft);
  const { date, patient, prescriber, groups, notes, dispenser } = draft;
  return { date, patient, prescriber, groups: [...groups.values()], notes, dispenser };
}

/**
 * Arranges a payload like the stickers in a paper medication notebook, one slip for each record of `parse()`.
 *
 * Numbers and codes that are not printed on such stickers are left out. Everything else is kept, and each item says
 * whether it holds personal information, so that it can be hidden.
 * @param payload a complete payload, or {@link NotebookRecord.payload}
 * @param options the encoding of bytes. A string needs none
 * @throws {JahisTcError} `not_jahis_tc`, `split_payload` or `too_complex`
 */
export function layOutSlips(payload: Uint8Array, options?: ReadOptions): Slip[];
export function layOutSlips(payload: string): Slip[];
export function layOutSlips(payload: Payload, options?: ReadOptions): Slip[] {
  return segmentPayload(payload, options, createRepetitionLimit()).segments.map(({ lines }) => layOutSlip(lines));
}
