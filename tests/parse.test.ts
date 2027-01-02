import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parse, type NotebookRecord } from "../src/index.ts";
import { encode, HOSPITAL, PATIENT, PHARMACY, SEVERAL_DOCTORS, shiftJis, simple, TWO_DATES, VERSION } from "./data.ts";

const recordsOf = (lines: readonly string[]) => parse(encode(lines)).records;
/** A record without its original bytes, to compare records of payloads that are written differently. */
const contentOf = (record: NotebookRecord) => ({ ...record, payload: null });

describe("parse", () => {
  it("reads medications according to their dosage form", () => {
    const { patient, records } = parse(encode(SEVERAL_DOCTORS));
    assert.deepEqual(patient, { name: "見本 太郎", kana: "", birthDate: "1980-01-01", sex: "male" });
    assert.equal(records.length, 1);
    const [record] = records;
    assert.equal(record!.kind, "visit");
    assert.deepEqual([record!.visitedOn, record!.dispensedOn], [null, "2026-04-15"]);
    assert.deepEqual([record!.hospital, record!.pharmacy], ["医療法人 見本病院", "株式会社 見本薬局 駅前店"]);
    assert.deepEqual(record!.warnings, []);

    const [capsule, tablet, powder, gargle, needle, ointment] = record!.medications;
    assert.deepEqual(capsule, {
      kind: "prescription",
      name: "ミホンカプセル10mg",
      genericName: null,
      code: { system: "receipt", value: "600000001" },
      dosageForm: "internal",
      doseAmount: "4",
      unit: "カプセル",
      usage: ["【分３ 毎食後服用】", "一包化", "朝：２Ｃ、昼：１Ｃ、夕：１Ｃ"],
      count: 14,
      takenFrom: null,
      takenUntil: null,
    });
    assert.equal(
      tablet!.usage.at(-1),
      "朝：２錠、昼：２錠、夕：３錠",
      "a supplement is about the medication before it",
    );
    assert.deepEqual([powder!.name, powder!.doseAmount, powder!.unit], ["(局)ミホン末「テスト」", "2.5", "g"]);
    assert.deepEqual([gargle!.dosageForm, gargle!.count, gargle!.unit], ["external", null, "mL"]);
    assert.deepEqual([needle!.dosageForm, needle!.usage], ["material", []]);
    assert.deepEqual(record!.remarks, [
      {
        kind: "doctor",
        medications: [capsule, tablet, powder, gargle, needle].map((one) => one!.name),
        text: "見本 次郎（内科）",
      },
      { kind: "doctor", medications: [ointment!.name], text: "見本 四郎（皮膚科）" },
      { kind: "pharmacist", medications: [], text: "見本 三郎" },
      { kind: "leftover", medications: [], text: "ミホンカプセルが8個残っています" },
      { kind: "remark", medications: [], text: "わからないことは薬局に聞いてください。" },
    ]);
  });

  it("separates dates and over-the-counter medicines", () => {
    const [newer, older, otc] = recordsOf(TWO_DATES);
    assert.deepEqual([newer!.dispensedOn, older!.dispensedOn], ["2026-04-15", "2026-04-08"]);
    assert.deepEqual([newer!.medications[0]!.dosageForm, newer!.medications[0]!.count], ["as_needed", 5]);
    assert.deepEqual(newer!.remarks, []);
    assert.deepEqual(
      older!.remarks.map(({ kind, medications }) => [kind, medications]),
      [
        ["caution", ["ミホンCR錠15mg"]],
        ["caution", ["ミホンCR錠15mg"]],
        ["patient_note", []],
      ],
    );
    assert.deepEqual([otc!.kind, otc!.dispensedOn], ["self_purchase", null]);
    assert.deepEqual(
      otc!.medications.map(({ kind, name, takenFrom, takenUntil }) => [kind, name, takenFrom, takenUntil]),
      [
        ["otc", "ミホン鎮痛薬", "2026-04-01", "2026-04-03"],
        ["otc", "見本かぜ薬", null, null],
      ],
    );
    for (const record of [newer, older, otc]) assert.deepEqual(record!.warnings, ["unmapped_data"]);
  });

  it("gives each record a payload that reads as that record alone", () => {
    for (const lines of [SEVERAL_DOCTORS, TWO_DATES, simple()]) {
      const { patient, records } = parse(encode(lines));
      for (const record of records)
        assert.deepEqual(parse(record.payload), { ...parse(encode(lines)), patient, records: [record] });
    }
    const older = new TextDecoder("shift_jis").decode(recordsOf(TWO_DATES)[1]!.payload);
    assert.ok(older.includes("見本 太郎") && older.includes("ﾐﾎﾝCR錠"));
    assert.ok(!older.includes("ﾐﾎﾝ錠30mg") && !older.includes("ﾐﾎﾝ鎮痛薬"));
  });

  it("uses the date and name of a hospital that dispensed by itself", () => {
    const hospital = "11,医療法人 見本病院,13,1,1234567,,,,1";
    const [record] = recordsOf([VERSION, "5,20260401,1", hospital, "201,1,ﾃｽﾄ錠,4,錠,1,,1", "301,1,,5,日分,1,1,,1"]);
    assert.deepEqual([record!.visitedOn, record!.dispensedOn], ["2026-04-01", null]);
    assert.deepEqual([record!.hospital, record!.pharmacy], ["医療法人 見本病院", null]);
    assert.deepEqual(record!.medications[0]!.usage, []);

    // Information given without any medicine.
    const { patient, records } = parse(encode([VERSION, "5,20260401,1", hospital, "411,粉砕して飲む。,31,1"]));
    assert.equal(patient, null);
    assert.deepEqual(records[0]!.medications, []);
    assert.deepEqual(records[0]!.remarks, [{ kind: "information", medications: [], text: "粉砕して飲む。" }]);
  });

  it("decides who dispensed by record 51 when there is no fee table", () => {
    const [byPharmacy] = recordsOf([VERSION, "5,20260401,1", "11,見本,,,", HOSPITAL]);
    assert.deepEqual([byPharmacy!.pharmacy, byPharmacy!.dispensedOn], ["見本", "2026-04-01"]);
    const [byHospital] = recordsOf([VERSION, "5,20260401,1", "11,見本,,,"]);
    assert.deepEqual([byHospital!.hospital, byHospital!.visitedOn], ["見本", "2026-04-01"]);
  });

  it("leaves unreadable values empty and warns", () => {
    const [record] = recordsOf([
      "JAHISTC09,1",
      "5,20260230,1",
      PHARMACY,
      HOSPITAL,
      "201,1,量が文字の薬,abc,錠,1,,1",
      "301,1,毎食後,0,日分,1,1,,1",
      "201,2,用法のない薬,1.50000,,1,,1",
      "201,3,小数の薬,.5,ｇ,1,,1",
      "301,3,朝,007,日分,01,1,,1",
      "999,知らないレコード",
    ]);
    const [first, second, third] = record!.medications;
    assert.equal(record!.dispensedOn, null);
    assert.deepEqual([first!.doseAmount, first!.count], [null, null]);
    assert.deepEqual(
      [second!.doseAmount, second!.unit, second!.dosageForm, second!.count],
      ["1.5", null, "internal", null],
    );
    assert.deepEqual([third!.doseAmount, third!.unit, third!.count], ["0.5", "g", 7]);
    assert.deepEqual([...record!.warnings].sort(), [
      "invalid_value",
      "missing_dosage_form",
      "missing_unit",
      "newer_version",
      "unmapped_data",
    ]);
    const broken = encode(simple({ name: "@" })).map((byte) => (byte === 0x40 ? 0xfd : byte));
    assert.deepEqual(parse(broken).records[0]!.warnings, ["unreadable_text"]);
  });

  it("warns about a medication before the first date, because it belongs to no visit", () => {
    const [record] = recordsOf([VERSION, PATIENT, "201,1,ﾃｽﾄ錠,3,錠,1,,1,,,", "5,20260401,1", PHARMACY, HOSPITAL]);
    assert.deepEqual([record!.medications, record!.warnings], [[], ["unmapped_data"]]);
  });

  it("warns about every line that has no place in the result", () => {
    const drug = "201,1,ﾃｽﾄ錠,3,錠,1,,1";
    const usage = "301,1,毎食後,7,日分,1,1,,1";
    const warningsOf = (...lines: string[]) => recordsOf([VERSION, PATIENT, ...lines])[0]!.warnings;
    const visit = ["5,20260401,1", PHARMACY, HOSPITAL];
    assert.deepEqual(warningsOf(...visit, "55,見本 次郎,,1", drug, usage), []);
    for (const lines of [
      [...visit, drug, usage, "301,1,就寝前,14,日分,1,1,,1"],
      [...visit, drug, usage, "301,2,就寝前,14,日分,1,1,,1"],
      [...visit, drug, usage, "311,2,一包化,1"],
      [...visit, "281,1,粉砕,1", drug, usage],
      [...visit, "291,1,お酒を控える,1", drug, usage],
      [...visit, drug, usage, "55,見本 次郎,,1"],
      [...visit, "55,見本 次郎,,1", "55,見本 四郎,,1", drug, usage],
      [...visit, PHARMACY, drug, usage],
      [...visit, HOSPITAL, drug, usage],
      ["5,20260401,1", "11,見本病院,13,1,,,,,1", HOSPITAL, drug, usage],
      ["1,見本 花子,2,19900101", ...visit, drug, usage],
    ]) {
      assert.deepEqual(warningsOf(...lines), ["unmapped_data"], lines.join("|"));
    }
  });

  it("does not name a doctor for a medication before the first doctor", () => {
    const [record] = recordsOf([VERSION, "5,20260401,1", "201,1,A,1,錠", "55,見本 次郎,,1", "201,2,B,1,錠"]);
    assert.deepEqual(record!.remarks, [{ kind: "doctor", medications: ["B"], text: "見本 次郎" }]);
  });

  it("reads every known version in the same way, and warns only about newer ones", () => {
    const [, ...lines] = simple();
    const expected = recordsOf(simple()).map(contentOf);
    for (let version = 1; version <= 9; version += 1) {
      const notebook = parse(encode([`JAHISTC0${version},2`, ...lines]));
      const warnings = version > 8 ? ["newer_version"] : [];
      assert.deepEqual(notebook.version, { number: version, direction: "patient_to_provider" });
      assert.deepEqual(notebook.records.map(contentOf), [{ ...expected[0], warnings }]);
    }
    // Version 01 has neither a direction nor the author of each line.
    const first = parse(
      encode([
        "JAHISTC01",
        "5,20260401",
        "11,薬局,13,4,1234567",
        "51,病院,13,1,1234567",
        "201,1,ﾃｽﾄ錠,3,錠,1,",
        "301,1,毎食後,7,日分,1,1,",
      ]),
    );
    assert.deepEqual(first.version, { number: 1, direction: null });
    assert.deepEqual(first.records[0]!.warnings, []);
  });

  it("reads dates of both calendars", () => {
    const cases: [string, string | null][] = [
      ["S640107", "1989-01-07"],
      ["H010108", "1989-01-08"],
      ["r010501", "2019-05-01"],
      ["Ｒ０１０５０１", "2019-05-01"],
      ["20240229", "2024-02-29"],
      ["20230229", null],
      ["R000101", null],
      ["X010101", null],
      ["R20260401", null],
      ["260401", null],
      ["26", null],
    ];
    for (const [text, expected] of cases)
      assert.equal(recordsOf(simple({ date: text }))[0]!.dispensedOn, expected, text);
  });

  it("names the system of a drug code", () => {
    const codeOf = (fields: string) =>
      recordsOf([VERSION, "5,20260401,1", `201,1,ﾃｽﾄ錠,1,錠,${fields},1,【般】ﾃｽﾄ錠`])[0]!.medications[0]!;
    assert.deepEqual(codeOf("4,1234567F1234").code, { system: "yj", value: "1234567F1234" });
    assert.deepEqual(codeOf("9,X").code, { system: null, value: "X" });
    assert.equal(codeOf("1,").code, null);
    assert.equal(codeOf("1,").genericName, "【般】テスト錠");
  });

  it("accepts LF alone, a missing last line end, and an end-of-file mark", () => {
    const expected = recordsOf(simple()).map(contentOf);
    const text = simple().join("\r\n");
    for (const payload of [encode(simple(), "\n"), shiftJis(text), shiftJis(`${text}\r\n\x1a201,1,\x00`)]) {
      assert.deepEqual(parse(payload).records.map(contentOf), expected);
    }
  });

  it("returns no records without a date or an over-the-counter medicine", () => {
    assert.deepEqual(parse(encode([VERSION, PATIENT])).records, []);
  });
});
