import { recordNumberOf, type Line } from "../lines.ts";
import { RECORDS } from "../spec/records.ts";
import type { ValueReader } from "../values.ts";
import type { RecordContent } from "./content.ts";

/** Reads over-the-counter medicines (table 3-12). The format does not say where or when they were bought. */
export function readSelfPurchase(lines: readonly Line[], read: ValueReader): RecordContent {
  const { number, at } = RECORDS.otc;
  return {
    visitedOn: null,
    dispensedOn: null,
    hospital: null,
    pharmacy: null,
    medications: lines
      .filter((line) => recordNumberOf(line) === number)
      .map((line) => ({
        kind: "otc",
        name: read.text(line, at.name),
        genericName: null,
        code: null,
        dosageForm: "internal",
        doseAmount: null,
        unit: null,
        usage: [],
        count: null,
        takenFrom: read.date(line, at.takenFrom),
        takenUntil: read.date(line, at.takenUntil),
      })),
    remarks: [],
  };
}
