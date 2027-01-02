import { joinLines } from "../lines.ts";
import { CODE_SYSTEMS, COUNTED_FORMS, DIRECTIONS, DOSAGE_FORMS, PREFECTURE_LABELS, SEXES } from "../spec/codes.ts";
import { RECORDS, VERSION } from "../spec/records.ts";
import type { DosageForm } from "../types.ts";
import { LATEST_SUPPORTED_VERSION } from "../version.ts";
import type {
  Author,
  Authored,
  EncodeOptions,
  HistoryInput,
  MedicationInput,
  NotebookInput,
  OtcInput,
  PatientInput,
  PrescriptionInput,
  UsageInput,
  VisitInput,
} from "./types.ts";
import {
  amountField,
  choiceField,
  createLineWriter,
  dateField,
  fail,
  patternField,
  type EncodedLine,
  type LineWriter,
} from "./writer.ts";

/** Turns a table for reading into one for writing. */
const invert = <Code, Meaning>(table: ReadonlyMap<Code, Meaning>): ReadonlyMap<NonNullable<Meaning>, string> =>
  new Map([...table].map(([code, meaning]) => [meaning!, String(code)]));

const DIRECTION_CODES = invert(DIRECTIONS);
const SEX_CODES = invert(SEXES);
const DOSAGE_FORM_CODES = invert(DOSAGE_FORMS);
const SYSTEM_CODES = invert(CODE_SYSTEMS);
const AUTHOR_CODES: ReadonlyMap<Author, string> = new Map([
  ["medical_staff", "1"],
  ["patient", "2"],
  ["other", "8"],
  ["unknown", "9"],
]);
const HISTORY_CODES: ReadonlyMap<HistoryInput["type"], string> = new Map([
  ["allergy", "1"],
  ["side_effect", "2"],
  ["medical_history", "3"],
  ["other", "9"],
]);
const FEE_TABLE_CODES: ReadonlyMap<"medical" | "dental" | "dispensing", string> = new Map([
  ["medical", "1"],
  ["dental", "3"],
  ["dispensing", "4"],
]);
type InformationType = NonNullable<VisitInput["information"]>[number]["type"];
const INFORMATION_CODES: ReadonlyMap<InformationType, string> = new Map([
  ["side_effect_in_hospital", "30"],
  ["care_after_discharge", "31"],
  ["other", "99"],
]);

/** The unit of a count (table 3-23). */
const countUnitOf = (form: DosageForm): string =>
  form === "as_needed" ? "回分" : COUNTED_FORMS.has(form) ? "日分" : "調剤";

/** Forms that may have no directions (table 3-23). */
const FORMS_WITHOUT_TEXT: ReadonlySet<DosageForm> = new Set(["material", "other"]);

/** RP numbers and serial numbers have 3 digits. */
const MAX_NUMBER = 999;

/** Letters, digits, periods and hyphens (type X of table 3-2). */
const CODE = /^[\dA-Za-z.-]+$/;
const DIGITS = /^\d+$/;
const INSTITUTION_CODE = /^\d{7}$/;
const PHONE = /^[\d-]+$/;
const POSTAL_CODE = /^\d{3}-?\d{4}$/;
const WEIGHT = /^(0|[1-9]\d{0,2})(\.\d{0,2}[1-9])?$/;

/** The first version that has data from patients, authors and divided data. */
const OLDEST_WRITABLE_VERSION = 3;

/** What the functions below share. */
interface Context {
  readonly writer: LineWriter;
  /** The version number to write. */
  readonly version: number;
  /** Data from a provider has more required values than data from a patient (table 3-8). */
  readonly isFromProvider: boolean;
  readonly authorOf: (input: Authored, path: string) => string;
}

function patientLine({ writer }: Context, patient: PatientInput): EncodedLine {
  const path = "patient";
  return writer.line(
    RECORDS.patient,
    path,
    {
      ...patient,
      sex: choiceField(patient.sex, SEX_CODES, `${path}.sex`),
      birthDate: dateField(patient.birthDate, `${path}.birthDate`),
      postalCode: patternField(patient.postalCode, POSTAL_CODE, `${path}.postalCode`),
      phone: patternField(patient.phone, PHONE, `${path}.phone`),
      weight: patternField(patient.weight, WEIGHT, `${path}.weight`),
    },
    ["name", "sex", "birthDate"],
  );
}

/** Creates the lines of one over-the-counter medicine: the medicine, and then its ingredients. */
function otcLines({ writer, version, authorOf }: Context, otc: OtcInput, index: number): EncodedLine[] {
  const path = `otc[${index}]`;
  if (index >= MAX_NUMBER) fail("invalid_value", "otc");
  const serial = String(index + 1);
  const author = authorOf(otc, path);
  return [
    writer.line(
      RECORDS.otc,
      path,
      {
        name: otc.name,
        takenFrom: dateField(otc.takenFrom, `${path}.takenFrom`),
        takenUntil: dateField(otc.takenUntil, `${path}.takenUntil`),
        author,
        // It only connects the ingredients, and older versions have none.
        serial: version >= 8 ? serial : "",
        janCode: patternField(otc.janCode, DIGITS, `${path}.janCode`),
      },
      ["name"],
    ),
    ...(otc.ingredients ?? []).map(({ name, code }, position) => {
      const ingredientPath = `${path}.ingredients[${position}]`;
      return writer.line(
        RECORDS.otcIngredient,
        ingredientPath,
        {
          serial,
          name,
          codeType: code ? "2" : "1",
          code: patternField(code, CODE, `${ingredientPath}.code`),
          author,
        },
        ["name"],
      );
    }),
  ];
}

/** Creates the lines of one medication: the medication, its supplements and its cautions. */
function medicationLines(
  { writer, version, isFromProvider }: Context,
  medication: MedicationInput,
  path: string,
  shared: { readonly rp: string; readonly author: string },
): EncodedLine[] {
  const { code, genericCode, genericName } = medication;
  // A code in an unknown system cannot be written, because its number is not known.
  if (code && !code.system) fail("invalid_value", `${path}.code`);
  // Otherwise the error would name the type of the code, which the caller did not write.
  if (genericCode && version < 8) fail("unsupported_version", `${path}.genericCode`);
  if (code && !code.value) fail("missing_value", `${path}.code`);
  return [
    writer.line(
      RECORDS.medication,
      path,
      {
        ...shared,
        name: medication.name,
        doseAmount: amountField(medication.doseAmount, `${path}.doseAmount`),
        unit: medication.unit,
        codeType: code ? choiceField(code.system, SYSTEM_CODES, `${path}.code`) : "1",
        code: patternField(code?.value, CODE, `${path}.code`),
        genericName,
        genericCodeType: genericCode ? "2" : genericName ? "1" : "",
        genericCode: patternField(genericCode, CODE, `${path}.genericCode`),
      },
      // Ver. 2.5 still required them in data from patients too. Only Ver. 2.6, which is also version 8, does not.
      isFromProvider || version < 8 ? ["name", "doseAmount", "unit"] : ["name"],
    ),
    ...(medication.supplements ?? []).map((text, index) =>
      writer.line(RECORDS.medicationSupplement, `${path}.supplements[${index}]`, { ...shared, text }, ["text"]),
    ),
    ...(medication.cautions ?? []).map((text, index) =>
      writer.line(RECORDS.medicationCaution, `${path}.cautions[${index}]`, { ...shared, text }, ["text"]),
    ),
  ];
}

/** Creates the line of the directions. */
function usageLine(
  { writer, isFromProvider }: Context,
  { text, dosageForm: form, count, code }: UsageInput,
  path: string,
  shared: { readonly rp: string; readonly author: string },
  isByHospital: boolean,
): EncodedLine {
  const formCode = choiceField(form, DOSAGE_FORM_CODES, `${path}.dosageForm`);
  if (!form && (isFromProvider || typeof count === "number")) fail("missing_value", `${path}.dosageForm`);

  const isCounted = form ? COUNTED_FORMS.has(form) : false;
  if (form && !isCounted && typeof count === "number") fail("conflicting_value", `${path}.count`);
  if (typeof count === "number" && (!Number.isInteger(count) || count < 1 || count > MAX_NUMBER)) {
    fail("invalid_value", `${path}.count`);
  }
  if (isCounted && isFromProvider && typeof count !== "number") fail("missing_value", `${path}.count`);
  const countText = isCounted ? String(count ?? "") : form ? "1" : "";

  // Systems of hospitals are allowed to leave the text out when they cannot provide it.
  const isTextOptional = isByHospital || (form ? FORMS_WITHOUT_TEXT.has(form) : false);
  return writer.line(
    RECORDS.usage,
    path,
    {
      ...shared,
      text,
      count: countText,
      countUnit: form && countText ? countUnitOf(form) : "",
      dosageForm: formCode,
      codeType: code ? "2" : isFromProvider ? "1" : "",
      code: patternField(code, CODE, `${path}.code`),
    },
    isTextOptional ? [] : ["text"],
  );
}

/** Creates the lines of all prescriptions of a visit, with RP numbers and doctors. */
function prescriptionLines(
  context: Context,
  prescriptions: readonly PrescriptionInput[],
  visitPath: string,
  author: string,
  isByHospital: boolean,
): EncodedLine[] {
  const { writer, isFromProvider } = context;
  if (prescriptions.length > MAX_NUMBER) fail("invalid_value", `${visitPath}.prescriptions`);
  const hasDoctors = prescriptions.some(({ doctor }) => doctor);
  let currentDoctor: string | undefined;

  return prescriptions.flatMap(({ doctor, medications, usage, usageSupplements = [], cautions = [] }, index) => {
    const path = `${visitPath}.prescriptions[${index}]`;
    const shared = { rp: String(index + 1), author };
    if (medications.length === 0) fail("missing_value", `${path}.medications`);
    // A doctor line applies until the next one, so a prescription without a doctor would get the one before it.
    if (hasDoctors && !doctor) fail("missing_value", `${path}.doctor`);
    if (!usage && (isFromProvider || usageSupplements.length > 0)) fail("missing_value", `${path}.usage`);

    const doctorLines: EncodedLine[] = [];
    if (doctor) {
      const key = JSON.stringify([doctor.name, doctor.department ?? ""]);
      if (key !== currentDoctor) {
        const { name, department } = doctor;
        doctorLines.push(writer.line(RECORDS.doctor, `${path}.doctor`, { name, department, author }, ["name"]));
      }
      currentDoctor = key;
    }
    return [
      ...doctorLines,
      ...medications.flatMap((medication, position) =>
        medicationLines(context, medication, `${path}.medications[${position}]`, shared),
      ),
      ...(usage ? [usageLine(context, usage, `${path}.usage`, shared, isByHospital)] : []),
      ...usageSupplements.map((text, position) =>
        writer.line(RECORDS.usageSupplement, `${path}.usageSupplements[${position}]`, { ...shared, text }, ["text"]),
      ),
      ...cautions.map((text, position) =>
        writer.line(RECORDS.prescriptionCaution, `${path}.cautions[${position}]`, { ...shared, text }, ["text"]),
      ),
    ];
  });
}

/** Checks which places fit together. Only data from a provider has these rules (notes 1 and 2 of table 3-8). */
function checkPlaces({ isFromProvider }: Context, visit: VisitInput, path: string): void {
  if (!isFromProvider) return;
  const { dispenser, prescriber, prescriptions = [], cautions = [] } = visit;
  if (!dispenser) fail("missing_value", `${path}.dispenser`);
  const isPharmacy = dispenser.feeTable === "dispensing";
  const hasMedicine = prescriptions.length > 0;
  if (isPharmacy && hasMedicine && !prescriber) fail("missing_value", `${path}.prescriber`);
  if (prescriber && !(isPharmacy && hasMedicine)) fail("conflicting_value", `${path}.prescriber`);
  const doctorIndex = prescriptions.findIndex(({ doctor }) => doctor);
  if (!isPharmacy && doctorIndex >= 0) fail("conflicting_value", `${path}.prescriptions[${doctorIndex}].doctor`);
  if (!hasMedicine && cautions.length > 0) fail("conflicting_value", `${path}.cautions`);
}

/** Creates the lines of one visit, in the order of tables 3-6 and 3-7. */
function visitLines(context: Context, visit: VisitInput, path: string): EncodedLine[] {
  const { writer, isFromProvider, authorOf } = context;
  checkPlaces(context, visit, path);
  const author = authorOf(visit, path);
  const { dispenser, pharmacist, prescriber } = visit;

  /** The fields that hospitals and pharmacies have in common. */
  const institution = (input: NonNullable<VisitInput["dispenser"]>, place: string) => {
    if (input.prefecture && !PREFECTURE_LABELS.has(input.prefecture)) fail("invalid_value", `${place}.prefecture`);
    return {
      name: input.name,
      prefecture: input.prefecture,
      feeTable: choiceField(input.feeTable, FEE_TABLE_CODES, `${place}.feeTable`),
      code: patternField(input.code, INSTITUTION_CODE, `${place}.code`),
      author,
    };
  };
  const required = isFromProvider ? (["name", "prefecture", "feeTable"] as const) : (["name"] as const);

  const lines = [writer.line(RECORDS.date, path, { date: dateField(visit.date, `${path}.date`), author }, ["date"])];
  if (dispenser) {
    const place = `${path}.dispenser`;
    const fields = {
      ...institution(dispenser, place),
      postalCode: patternField(dispenser.postalCode, POSTAL_CODE, `${place}.postalCode`),
      address: dispenser.address,
      phone: patternField(dispenser.phone, PHONE, `${place}.phone`),
    };
    lines.push(writer.line(RECORDS.dispenser, place, fields, required));
  }
  if (pharmacist) {
    const { name, contact } = pharmacist;
    lines.push(writer.line(RECORDS.pharmacist, `${path}.pharmacist`, { name, contact, author }, ["name"]));
  }
  if (prescriber) {
    const place = `${path}.prescriber`;
    // Only a hospital can prescribe.
    if ((prescriber.feeTable as string) === "dispensing") fail("invalid_value", `${place}.feeTable`);
    lines.push(writer.line(RECORDS.prescriber, place, institution(prescriber, place), required));
  }

  /** Lines that have nothing but a text. */
  const textLines = (
    layout: typeof RECORDS.caution | typeof RECORDS.leftover | typeof RECORDS.remark,
    texts: readonly string[] = [],
    key: string,
  ) => texts.map((text, index) => writer.line(layout, `${path}.${key}[${index}]`, { text, author }, ["text"]));

  const isByHospital = dispenser?.feeTable === "medical" || dispenser?.feeTable === "dental";
  return [
    ...lines,
    ...prescriptionLines(context, visit.prescriptions ?? [], path, author, isByHospital),
    ...textLines(RECORDS.caution, visit.cautions, "cautions"),
    ...(visit.information ?? []).map(({ type, text }, index) => {
      const place = `${path}.information[${index}]`;
      const fields = { text, type: choiceField(type, INFORMATION_CODES, `${place}.type`), author };
      return writer.line(RECORDS.information, place, fields, ["text", "type"]);
    }),
    ...textLines(RECORDS.leftover, visit.leftovers, "leftovers"),
    ...textLines(RECORDS.remark, visit.remarks, "remarks"),
    ...(visit.patientNotes ?? []).map(({ text, enteredOn }, index) => {
      const place = `${path}.patientNotes[${index}]`;
      const fields = { text, enteredOn: dateField(enteredOn, `${place}.enteredOn`) };
      return writer.line(RECORDS.patientNote, place, fields, ["text"]);
    }),
  ];
}

/**
 * Creates JAHIS TC data.
 *
 * It writes the newest version unless `options.version` is set, numbers and orders the records, and checks what the
 * specification requires. A value is never shortened or left out. If it cannot be written, an error says where the problem is.
 *
 * Only the form of a text is changed: a half-width comma becomes a full-width one, as the specification requires, spaces
 * around it are removed, and combining marks are composed with the character before them.
 * @returns the bytes to put in a QR code, always in Shift_JIS. Give them to a QR code generator as bytes: as a string,
 * most generators would write them in UTF-8. Use `divide()` if they do not fit in one
 * @throws {JahisTcEncodeError}
 * @experimental The input and the output can change in any MINOR version.
 */
export function encode(input: NotebookInput, options: EncodeOptions = {}): Uint8Array<ArrayBuffer> {
  const { direction, patient, histories = [], otc = [], memos = [], visits = [], familyPharmacists = [] } = input;
  const isFromProvider = direction === "provider_to_patient";
  const { version = LATEST_SUPPORTED_VERSION } = options;
  // Callers without types can pass anything.
  if (!Number.isInteger(version) || version < OLDEST_WRITABLE_VERSION || version > LATEST_SUPPORTED_VERSION) {
    fail("invalid_value", "version");
  }
  const writer = createLineWriter(version, options.unsupportedCharacters === "replace");
  const context: Context = {
    writer,
    version,
    isFromProvider,
    authorOf: ({ author }, path) =>
      choiceField(author ?? (isFromProvider ? "medical_staff" : "patient"), AUTHOR_CODES, `${path}.author`),
  };
  const { authorOf } = context;

  const signature = `JAHISTC${String(version).padStart(2, "0")}`;
  const directionCode = choiceField(direction, DIRECTION_CODES, "direction");
  const versionLine = writer.line(VERSION, "", { version: signature, direction: directionCode }, ["direction"]);
  if (!isFromProvider && !patient) fail("missing_value", "patient");
  if (isFromProvider && visits.length === 0) fail("missing_value", "visits");

  // Errors name the position in the input, so remember it before sorting.
  const newestFirst = visits
    .map((visit, index) => ({ visit, path: `visits[${index}]` }))
    .sort((a, b) => (a.visit.date < b.visit.date ? 1 : a.visit.date > b.visit.date ? -1 : 0));

  return joinLines([
    versionLine,
    ...(patient ? [patientLine(context, patient)] : []),
    ...histories.map((history, index) => {
      const path = `histories[${index}]`;
      const type = choiceField(history.type, HISTORY_CODES, `${path}.type`);
      const fields = { type, text: history.text, author: authorOf(history, path) };
      return writer.line(RECORDS.history, path, fields, ["type", "text"]);
    }),
    ...otc.flatMap((one, index) => otcLines(context, one, index)),
    ...memos.map((memo, index) => {
      const path = `memos[${index}]`;
      const enteredOn = dateField(memo.enteredOn, `${path}.enteredOn`);
      return writer.line(RECORDS.memo, path, { text: memo.text, enteredOn, author: authorOf(memo, path) }, ["text"]);
    }),
    ...newestFirst.flatMap(({ visit, path }) => visitLines(context, visit, path)),
    ...familyPharmacists.map((pharmacist, index) => {
      const path = `familyPharmacists[${index}]`;
      const fields = {
        ...pharmacist,
        from: dateField(pharmacist.from, `${path}.from`),
        until: dateField(pharmacist.until, `${path}.until`),
        author: authorOf(pharmacist, path),
      };
      return writer.line(RECORDS.familyPharmacist, path, fields, ["name", "pharmacy", "contact"]);
    }),
  ]);
}
