import { recordNumberOf, type Line } from "../lines.ts";
import { CODE_SYSTEMS, COUNTED_FORMS, dosageFormOf, isDispensedByPharmacy, normalizeUnit } from "../spec/codes.ts";
import { RECORDS } from "../spec/records.ts";
import type { Medication, MedicationCode, Remark, WarningCode } from "../types.ts";
import type { ValueReader } from "../values.ts";
import type { RecordContent } from "./content.ts";

/** A medication line, with what the lines around it say about it. */
interface Drug {
  readonly line: Line;
  readonly rp: string;
  readonly name: string;
  readonly doctor: string | null;
  readonly supplements: string[];
  readonly cautions: string[];
}

/** Collects medications, and attaches the lines that belong to one by their position. */
function collectDrugs(lines: readonly Line[], read: ValueReader): Drug[] {
  const { doctor, medication, medicationSupplement, medicationCaution } = RECORDS;
  const drugs: Drug[] = [];
  let currentDoctor: string | null = null;
  for (const line of lines) {
    switch (recordNumberOf(line)) {
      case doctor.number: {
        // This doctor prescribed everything until the next doctor line (table 3-19).
        const department = read.text(line, doctor.at.department);
        currentDoctor = `${read.text(line, doctor.at.name)}${department && `（${department}）`}` || null;
        break;
      }
      case medication.number:
        drugs.push({
          line,
          rp: read.text(line, medication.at.rp),
          name: read.text(line, medication.at.name),
          doctor: currentDoctor,
          supplements: [],
          cautions: [],
        });
        break;
      // These two have only an RP number, which several medications can share. They are about the one just before.
      case medicationSupplement.number:
        drugs.at(-1)?.supplements.push(read.text(line, medicationSupplement.at.text));
        break;
      case medicationCaution.number:
        drugs.at(-1)?.cautions.push(read.text(line, medicationCaution.at.text));
        break;
    }
  }
  return drugs;
}

/** Reads the code of a medication line. */
function readCode(line: Line, read: ValueReader): MedicationCode | null {
  const { at } = RECORDS.medication;
  const value = read.text(line, at.code);
  return value ? { system: CODE_SYSTEMS.get(read.text(line, at.codeType)) ?? null, value } : null;
}

/** Joins medication lines with the directions that have the same RP number. */
function readMedications(
  drugs: readonly Drug[],
  lines: readonly Line[],
  read: ValueReader,
  warn: (code: WarningCode) => void,
): Medication[] {
  const { medication, usage, usageSupplement } = RECORDS;
  // Grouped once, so that a crafted payload cannot make every medication scan every line.
  const groupByRp = (number: string, rpIndex: number) =>
    Map.groupBy(
      lines.filter((line) => recordNumberOf(line) === number),
      (line) => read.text(line, rpIndex),
    );
  const usages = groupByRp(usage.number, usage.at.rp);
  const supplements = groupByRp(usageSupplement.number, usageSupplement.at.rp);

  return drugs.map((drug) => {
    const usageLine = usages.get(drug.rp)?.[0];
    const knownForm = usageLine && dosageFormOf(read.text(usageLine, usage.at.dosageForm));
    if (!knownForm) warn("missing_dosage_form");
    const dosageForm = knownForm ?? "internal";
    const unit = read.text(drug.line, medication.at.unit);
    if (!unit) warn("missing_unit");
    const usageTexts = [
      usageLine ? read.text(usageLine, usage.at.text) : "",
      ...(supplements.get(drug.rp) ?? []).map((line) => read.text(line, usageSupplement.at.text)),
      ...drug.supplements,
    ];
    return {
      kind: "prescription",
      name: drug.name,
      genericName: read.text(drug.line, medication.at.genericName) || null,
      code: readCode(drug.line, read),
      dosageForm,
      doseAmount: read.amount(drug.line, medication.at.doseAmount),
      unit: unit ? normalizeUnit(unit) : null,
      usage: usageTexts.filter(Boolean),
      count: usageLine && COUNTED_FORMS.has(dosageForm) ? read.count(usageLine, usage.at.count) : null,
      takenFrom: null,
      takenUntil: null,
    };
  });
}

/** Collects the names of medications under a key. */
const namesBy = <Key>(drugs: readonly Drug[], keyOf: (drug: Drug) => Key): Map<Key, string[]> =>
  new Map([...Map.groupBy(drugs, keyOf)].map(([key, group]) => [key, group.map(({ name }) => name)]));

/** Collects free text, in a fixed order that does not depend on the order of the lines. */
function readRemarks(drugs: readonly Drug[], lines: readonly Line[], read: ValueReader): Remark[] {
  const { prescriptionCaution } = RECORDS;
  /** Remarks about the whole visit. All of these records have the text in the same field. */
  const general = (kind: Remark["kind"], number: string, index: number): Remark[] =>
    lines
      .filter((line) => recordNumberOf(line) === number)
      .map((line) => ({ kind, medications: [], text: read.text(line, index) }));

  const doctors = [...namesBy(drugs, ({ doctor }) => doctor)];
  const namedDoctors = doctors.filter((entry): entry is [string, string[]] => entry[0] !== null);
  const namesByRp = namesBy(drugs, ({ rp }) => rp);

  const remarks: Remark[] = [
    // With a single doctor, there is no need to say which medications are theirs.
    ...namedDoctors.map(([text, names]) => ({
      kind: "doctor" as const,
      medications: namedDoctors.length > 1 ? names : [],
      text,
    })),
    ...general("pharmacist", RECORDS.pharmacist.number, RECORDS.pharmacist.at.name),
    ...drugs.flatMap(({ name, cautions }) =>
      cautions.map((text) => ({ kind: "caution" as const, medications: [name], text })),
    ),
    ...lines
      .filter((line) => recordNumberOf(line) === prescriptionCaution.number)
      .map((line) => ({
        kind: "caution" as const,
        medications: namesByRp.get(read.text(line, prescriptionCaution.at.rp)) ?? [],
        text: read.text(line, prescriptionCaution.at.text),
      })),
    ...general("caution", RECORDS.caution.number, RECORDS.caution.at.text),
    ...general("information", RECORDS.information.number, RECORDS.information.at.text),
    ...general("leftover", RECORDS.leftover.number, RECORDS.leftover.at.text),
    ...general("remark", RECORDS.remark.number, RECORDS.remark.at.text),
    ...general("patient_note", RECORDS.patientNote.number, RECORDS.patientNote.at.text),
  ];
  return remarks.filter(({ text }) => text);
}

/** Reads the date, and who prescribed and dispensed. */
function readPlaces(
  lines: readonly Line[],
  read: ValueReader,
): Pick<RecordContent, "visitedOn" | "dispensedOn" | "hospital" | "pharmacy"> {
  const { date, dispenser, prescriber } = RECORDS;
  const lineOf = (number: string) => lines.find((line) => recordNumberOf(line) === number);
  const dateLine = lineOf(date.number);
  const dispenserLine = lineOf(dispenser.number);
  const prescriberLine = lineOf(prescriber.number);

  const day = dateLine ? read.date(dateLine, date.at.date) : null;
  const dispenserName = dispenserLine ? read.text(dispenserLine, dispenser.at.name) || null : null;
  const prescriberName = prescriberLine ? read.text(prescriberLine, prescriber.at.name) || null : null;
  const feeTable = dispenserLine ? read.text(dispenserLine, dispenser.at.feeTable) : "";
  // Record 5 is the date of dispensing for a pharmacy, and of prescription for a hospital (table 3-15).
  return isDispensedByPharmacy(feeTable, prescriberLine !== undefined)
    ? { visitedOn: null, dispensedOn: day, hospital: prescriberName, pharmacy: dispenserName }
    : { visitedOn: day, dispensedOn: null, hospital: dispenserName, pharmacy: null };
}

/** Reads one visit, from its date line up to the next one. */
export function readVisit(lines: readonly Line[], read: ValueReader, warn: (code: WarningCode) => void): RecordContent {
  const drugs = collectDrugs(lines, read);
  return {
    ...readPlaces(lines, read),
    medications: readMedications(drugs, lines, read, warn),
    remarks: readRemarks(drugs, lines, read),
  };
}
