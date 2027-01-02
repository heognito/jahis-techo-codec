import assert from "node:assert/strict";
import { describe as suite, it } from "node:test";
import { divide, encode, type EncodeOptions, type NotebookInput, type VisitInput } from "../src/experimental/index.ts";
import { describe, getSplitPart, joinParts, parse } from "../src/index.ts";
import { createRandom, encode as encodeLines, simple } from "./data.ts";

const textOf = (payload: Uint8Array) => new TextDecoder("shift_jis").decode(payload);
const linesOf = (payload: Uint8Array) => textOf(payload).split("\r\n").slice(0, -1);

const PATIENT = { name: "見本 太郎", sex: "male", birthDate: "1980-01-01" } as const;
const PHARMACY = { name: "見本薬局", prefecture: "13", feeTable: "dispensing", code: "1234567" } as const;
const HOSPITAL = { name: "見本病院", prefecture: "13", feeTable: "medical", code: "7654321" } as const;
const TABLET = { name: "見本錠", doseAmount: "3", unit: "錠" } as const;
const USAGE = { text: "毎食後", dosageForm: "internal", count: 7 } as const;

/** A visit to a pharmacy, with changes. */
const visit = (changes: Partial<VisitInput> = {}): VisitInput => ({
  date: "2026-04-01",
  dispenser: PHARMACY,
  prescriber: HOSPITAL,
  prescriptions: [{ medications: [TABLET], usage: USAGE }],
  ...changes,
});
const fromPharmacy = (changes: Partial<VisitInput> = {}): NotebookInput => ({
  direction: "provider_to_patient",
  patient: PATIENT,
  visits: [visit(changes)],
});
const fails = (input: unknown, code: string, path: string) =>
  assert.throws(() => encode(input as NotebookInput), { name: "JahisTcEncodeError", code, path }, `${code} ${path}`);

suite("encode", () => {
  it("writes every record in the order of the specification", () => {
    const payload = encode({
      direction: "provider_to_patient",
      patient: {
        ...PATIENT,
        postalCode: "000-0000",
        address: "見本市 1-2",
        phone: "03-0000-0000",
        emergencyContact: "見本 花子",
        bloodType: "Ａ＋",
        weight: "50.5",
        kana: "ミホン タロウ",
      },
      histories: [{ type: "allergy", text: "乳製品" }],
      otc: [
        {
          name: "見本鎮痛薬",
          takenFrom: "2026-03-01",
          author: "patient",
          ingredients: [{ name: "見本成分", code: "1234567" }, { name: "別の成分" }],
        },
        { name: "見本かぜ薬", janCode: "4900000000000" },
      ],
      memos: [{ text: "メモ", enteredOn: "2026-03-02" }],
      visits: [
        visit({
          pharmacist: { name: "見本 三郎" },
          prescriptions: [
            {
              doctor: { name: "見本 次郎", department: "内科" },
              medications: [
                {
                  ...TABLET,
                  code: { system: "yj", value: "1234567F1234" },
                  genericName: "【般】見本錠",
                  genericCode: "1234567F1ZZZ",
                  supplements: ["朝１錠、夕２錠"],
                  cautions: ["お酒を控える"],
                },
                { ...TABLET, name: "見本散", doseAmount: "0.50", unit: "g", genericName: "【般】見本散" },
              ],
              usage: { ...USAGE, code: "1013044400000000" },
              usageSupplements: ["一包化"],
              cautions: ["眠くなる"],
            },
            {
              doctor: { name: "見本 次郎", department: "内科" },
              medications: [TABLET],
              usage: { text: "頭痛時", dosageForm: "as_needed", count: 5 },
            },
            {
              doctor: { name: "見本 四郎" },
              medications: [{ ...TABLET, name: "見本針" }],
              usage: { dosageForm: "material" },
            },
          ],
          cautions: ["服用の注意"],
          information: [{ type: "care_after_discharge", text: "粉砕する" }],
          leftovers: ["8錠"],
          remarks: ["備考"],
          patientNotes: [{ text: "眠い", enteredOn: "2026-04-02" }],
        }),
      ],
      familyPharmacists: [{ name: "見本 五郎", pharmacy: "見本薬局", contact: "03-0000-0001", from: "2026-01-01" }],
    });
    assert.deepEqual(linesOf(payload), [
      "JAHISTC08,1",
      "1,見本 太郎,1,19800101,000-0000,見本市 1-2,03-0000-0000,見本 花子,Ａ＋,50.5,ミホン タロウ",
      "2,1,乳製品,1",
      "3,見本鎮痛薬,20260301,,2,1,",
      "31,1,見本成分,2,1234567,2",
      "31,1,別の成分,1,,2",
      "3,見本かぜ薬,,,1,2,4900000000000",
      "4,メモ,20260302,1",
      "5,20260401,1",
      "11,見本薬局,13,4,1234567,,,,1",
      "15,見本 三郎,,1",
      "51,見本病院,13,1,7654321,1",
      "55,見本 次郎,内科,1",
      "201,1,見本錠,3,錠,4,1234567F1234,1,【般】見本錠,2,1234567F1ZZZ",
      "281,1,朝１錠、夕２錠,1",
      "291,1,お酒を控える,1",
      "201,1,見本散,0.5,g,1,,1,【般】見本散,1,",
      "301,1,毎食後,7,日分,1,2,1013044400000000,1",
      "311,1,一包化,1",
      "391,1,眠くなる,1",
      // The same doctor is not written again.
      "201,2,見本錠,3,錠,1,,1,,,",
      "301,2,頭痛時,5,回分,3,1,,1",
      "55,見本 四郎,,1",
      "201,3,見本針,3,錠,1,,1,,,",
      "301,3,,1,調剤,9,1,,1",
      "401,服用の注意,1",
      "411,粉砕する,31,1",
      "421,8錠,1",
      "501,備考,1",
      "601,眠い,20260402",
      "701,見本 五郎,見本薬局,03-0000-0001,20260101,,1",
    ]);
    for (const { title, items } of describe(payload).sections) {
      assert.ok(title && items.every(({ label }) => label), "the reader knows everything that is written");
    }
    assert.deepEqual(parse(payload).records[0]!.warnings, ["unmapped_data"]);
  });

  it("asks patients for less than providers", () => {
    const payload = encode({
      direction: "patient_to_provider",
      patient: PATIENT,
      visits: [
        {
          date: "2026-04-01",
          author: "medical_staff",
          dispenser: { name: "見本薬局" },
          prescriber: { name: "見本病院" },
          prescriptions: [{ medications: [{ name: "見本錠" }], usage: { text: "毎食後" } }, { medications: [TABLET] }],
        },
      ],
    });
    assert.deepEqual(linesOf(payload), [
      "JAHISTC08,2",
      "1,見本 太郎,1,19800101,,,,,,,",
      "5,20260401,1",
      "11,見本薬局,,,,,,,1",
      "51,見本病院,,,,1",
      "201,1,見本錠,,,1,,1,,,",
      "301,1,毎食後,,,,,,1",
      "201,2,見本錠,3,錠,1,,1,,,",
    ]);
    assert.equal(parse(payload).records[0]!.pharmacy, "見本薬局");
  });

  it("writes visits from the newest to the oldest, and names their place in the input", () => {
    const dates = ["2026-04-01", "2026-06-01", "2026-05-01"];
    const visits = dates.map((date) => visit({ date }));
    const { records } = parse(encode({ direction: "provider_to_patient", visits }));
    assert.deepEqual(
      records.map(({ dispensedOn }) => dispensedOn),
      ["2026-06-01", "2026-05-01", "2026-04-01"],
    );
    fails(
      { direction: "provider_to_patient", visits: [...visits, visit({ date: "2026-07-01", remarks: ["😀"] })] },
      "unsupported_character",
      "visits[3].remarks[0].text",
    );
  });

  it("lets a hospital dispense by itself, without a prescriber", () => {
    const [record] = parse(
      encode(
        fromPharmacy({
          dispenser: HOSPITAL,
          prescriber: null,
          prescriptions: [{ medications: [TABLET], usage: { dosageForm: "internal", count: 3 } }],
        }),
      ),
    ).records;
    assert.deepEqual([record!.hospital, record!.visitedOn, record!.pharmacy], ["見本病院", "2026-04-01", null]);
    // Information without any medicine.
    const information = [{ type: "other", text: "お知らせ" }] as const;
    assert.equal(parse(encode(fromPharmacy({ prescriber: null, prescriptions: [], information }))).records.length, 1);
  });

  it("requires what the specification requires", () => {
    const usage = "visits[0].prescriptions[0].usage";
    const medication = "visits[0].prescriptions[0].medications[0]";
    const prescribe = (changes: object, tablet: object = {}) =>
      fromPharmacy({ prescriptions: [{ medications: [{ ...TABLET, ...tablet }], usage: USAGE, ...changes }] });
    fails({ direction: "patient_to_provider" }, "missing_value", "patient");
    fails({ direction: "provider_to_patient" }, "missing_value", "visits");
    fails({ patient: PATIENT }, "missing_value", "direction");
    fails({ direction: "both", patient: PATIENT }, "invalid_value", "direction");
    fails({ direction: "patient_to_provider", patient: { ...PATIENT, name: " " } }, "missing_value", "patient.name");
    fails(fromPharmacy({ date: "" }), "missing_value", "visits[0].date");
    fails(fromPharmacy({ dispenser: null }), "missing_value", "visits[0].dispenser");
    fails(
      fromPharmacy({ dispenser: { ...PHARMACY, prefecture: null } }),
      "missing_value",
      "visits[0].dispenser.prefecture",
    );
    fails(fromPharmacy({ prescriber: null }), "missing_value", "visits[0].prescriber");
    fails(prescribe({ medications: [] }), "missing_value", "visits[0].prescriptions[0].medications");
    fails(prescribe({ usage: null }), "missing_value", usage);
    fails(prescribe({ usage: { ...USAGE, text: "" } }), "missing_value", `${usage}.text`);
    fails(prescribe({ usage: { text: "毎食後" } }), "missing_value", `${usage}.dosageForm`);
    fails(prescribe({ usage: { ...USAGE, count: null } }), "missing_value", `${usage}.count`);
    fails(prescribe({}, { unit: null }), "missing_value", `${medication}.unit`);
    fails(prescribe({}, { code: { system: "yj", value: "" } }), "missing_value", `${medication}.code`);
  });

  it("refuses values that do not fit together", () => {
    const [prescription] = visit().prescriptions!;
    const doctor = { name: "見本 次郎" };
    fails(fromPharmacy({ dispenser: HOSPITAL }), "conflicting_value", "visits[0].prescriber");
    fails(
      fromPharmacy({ dispenser: HOSPITAL, prescriber: null, prescriptions: [{ ...prescription!, doctor }] }),
      "conflicting_value",
      "visits[0].prescriptions[0].doctor",
    );
    fails(fromPharmacy({ prescriptions: [] }), "conflicting_value", "visits[0].prescriber");
    fails(
      fromPharmacy({ prescriptions: [], prescriber: null, cautions: ["注意"] }),
      "conflicting_value",
      "visits[0].cautions",
    );
    fails(
      fromPharmacy({
        prescriptions: [{ ...prescription!, usage: { text: "塗布", dosageForm: "external", count: 3 } }],
      }),
      "conflicting_value",
      "visits[0].prescriptions[0].usage.count",
    );
    // Without this error, the second prescription would be read as one by the first doctor.
    fails(
      fromPharmacy({ prescriptions: [{ ...prescription!, doctor }, prescription!] }),
      "missing_value",
      "visits[0].prescriptions[1].doctor",
    );
  });

  it("refuses values of the wrong form instead of changing them", () => {
    const medication = "visits[0].prescriptions[0].medications[0]";
    const usage = "visits[0].prescriptions[0].usage";
    const prescribe = (tablet: object, directions: object = {}) =>
      fromPharmacy({
        prescriptions: [{ medications: [{ ...TABLET, ...tablet }], usage: { ...USAGE, ...directions } }],
      });
    for (const doseAmount of ["0", "-1", "1,5", "１", "1e3", ".5", "1.123456", "1234567", 3]) {
      fails(prescribe({ doseAmount }), "invalid_value", `${medication}.doseAmount`);
    }
    for (const count of [0, 1.5, 1000, Number.NaN]) fails(prescribe({}, { count }), "invalid_value", `${usage}.count`);
    for (const date of ["2026-02-30", "20260401", "R080401", 20260401]) {
      fails(fromPharmacy({ date: date as string }), "invalid_value", "visits[0].date");
    }
    fails(prescribe({ code: { system: null, value: "1" } }), "invalid_value", `${medication}.code`);
    fails(prescribe({ name: 5 }), "invalid_value", `${medication}.name`);
    fails(prescribe({}, { dosageForm: "constructor" }), "invalid_value", `${usage}.dosageForm`);
    fails(
      fromPharmacy({ dispenser: { ...PHARMACY, prefecture: "48" } }),
      "invalid_value",
      "visits[0].dispenser.prefecture",
    );
    fails(fromPharmacy({ prescriber: PHARMACY as never }), "invalid_value", "visits[0].prescriber.feeTable");
    fails({ ...fromPharmacy(), patient: { ...PATIENT, weight: "50.50" } }, "invalid_value", "patient.weight");
    fails(
      fromPharmacy({ prescriptions: Array.from({ length: 1000 }, () => visit().prescriptions![0]!) }),
      "invalid_value",
      "visits[0].prescriptions",
    );
    const otc = Array.from({ length: 1000 }, () => ({ name: "薬" }));
    fails({ ...fromPharmacy(), otc }, "invalid_value", "otc");
  });

  it("never lets a text become another field or record", () => {
    const payload = encode(fromPharmacy({ remarks: [" 1,234円 "] }));
    assert.equal(linesOf(payload).at(-1), "501,1，234円,1");
    for (const text of ["a\r\n201,1,x", "a\nb", "a\tb", "\u001a", "a\u2028b"]) {
      const input = fromPharmacy({ remarks: [text] });
      fails(input, "unsupported_character", "visits[0].remarks[0].text");
      assert.throws(() => encode(input, { unsupportedCharacters: "replace" }), { code: "unsupported_character" });
    }
  });

  it("writes only characters that every system shows in the same way", () => {
    const remark = (text: string) => fromPharmacy({ remarks: [text] });
    // Vendor characters, later editions of JIS X 0208, and characters outside it.
    for (const text of ["髙", "﨑", "①", "㈱", "凜", "熙", "■", "😀", "é", "𠮷"]) {
      fails(remark(text), "unsupported_character", "visits[0].remarks[0].text");
      const replaced = encode(remark(`前${text}後`), { unsupportedCharacters: "replace" });
      assert.equal(linesOf(replaced).at(-1), "501,前■後,1");
    }
    for (const text of ["堯槇遙瑤", "ﾐﾎﾝ", "Ω≠♪", "か\u3099", "abc~\\"]) {
      const written = parse(encode(remark(text))).records[0]!.remarks[0]!.text;
      assert.equal(written, text.normalize("NFC").replace("ﾐﾎﾝ", "ミホン"));
    }
    // Decoders disagree about these, so both forms give the same bytes.
    for (const [one, other] of ["〜～", "−－", "—―", "‖∥", "¢￠", "£￡", "¬￢"].map((pair) => [...pair])) {
      assert.deepEqual(encode(remark(one!)), encode(remark(other!)));
    }
  });

  it("writes Å in each of its forms, and never replaces a variant of a kanji", () => {
    const nameOf = (name: string, options?: EncodeOptions) =>
      parse(encode({ direction: "patient_to_provider", patient: { ...PATIENT, name } }, options)).patient!.name;
    for (const name of ["\u212b", "\u00c5", "A\u030a"]) assert.equal(nameOf(name).normalize("NFC"), "\u00c5");
    assert.equal(nameOf("か\u3099"), "が");
    // Normalizing would silently turn this into U+798F.
    assert.throws(() => nameOf("\ufa1b"), { code: "unsupported_character", path: "patient.name" });
    assert.equal(nameOf("\ufa1b", { unsupportedCharacters: "replace" }), "■");
  });

  it("writes more medications than a function can take arguments", () => {
    const medications = Array.from({ length: 150_000 }, () => ({ name: "A" }));
    const visits = [{ date: "2026-04-01", prescriptions: [{ medications }] }];
    const payload = encode({ direction: "patient_to_provider", patient: PATIENT, visits });
    assert.equal(linesOf(payload).length, medications.length + 3);
  });

  it("refuses a code without a system", () => {
    const code = { value: "123" };
    fails(
      fromPharmacy({ prescriptions: [{ medications: [{ ...TABLET, code } as never], usage: USAGE }] }),
      "invalid_value",
      "visits[0].prescriptions[0].medications[0].code",
    );
  });

  it("counts length in bytes", () => {
    const name = (text: string) => fromPharmacy({ pharmacist: { name: text } });
    assert.ok(encode(name("あ".repeat(20))));
    assert.ok(encode(name("ｱ".repeat(40))));
    fails(name("あ".repeat(21)), "too_long", "visits[0].pharmacist.name");
  });

  it("does not put values in error messages", () => {
    assert.throws(
      () => encode(fromPharmacy({ remarks: ["SECRET😀"] })),
      (error) => error instanceof Error && !String(error.stack).includes("SECRET"),
    );
  });

  it("gives back what was written, for random input", () => {
    const random = createRandom(4_242);
    const pick = <Item>(items: readonly Item[]): Item => items[random(items.length)]!;
    const forms = ["internal", "as_needed", "external", "decoction", "injection", "other"] as const;
    for (let round = 0; round < 1_000; round += 1) {
      const medications = Array.from({ length: 1 + random(3) }, (_, index) => ({
        name: `見本${pick(["錠", "散", "カプセル"])}${index}`,
        doseAmount: pick(["1", "0.5", "12.25", "123456", "0.00001"]),
        unit: pick(["錠", "g", "mL", "包"]),
        code: pick([null, { system: "hot", value: "123456789" } as const]),
        genericName: pick([null, "【般】見本"]),
      }));
      const prescriptions = Array.from({ length: 1 + random(4) }, () => {
        const dosageForm = pick(forms);
        const isCounted = ["internal", "as_needed", "decoction"].includes(dosageForm);
        return {
          medications,
          usage: { text: pick(["毎食後", "痛む時"]), dosageForm, count: isCounted ? 1 + random(999) : null },
        };
      });
      const { patient, records } = parse(encode(fromPharmacy({ prescriptions })));
      assert.deepEqual(patient, { ...PATIENT, kana: "" });
      assert.deepEqual(records[0]!.warnings, []);
      assert.deepEqual(
        records[0]!.medications,
        prescriptions.flatMap(({ medications, usage: { text, dosageForm, count } }) =>
          medications.map((one) => ({
            kind: "prescription",
            ...one,
            dosageForm,
            usage: [text],
            count,
            takenFrom: null,
            takenUntil: null,
          })),
        ),
      );
    }
  });
});

suite("older versions", () => {
  const VERSIONS = [3, 4, 5, 6, 7, 8] as const;
  const input: NotebookInput = {
    ...fromPharmacy({ cautions: ["注意"], information: [{ type: "other", text: "情報" }], remarks: ["備考"] }),
    otc: [{ name: "見本鎮痛薬" }, { name: "見本かぜ薬", takenFrom: "2026-03-01" }],
    memos: [{ text: "メモ" }],
  };
  const refuses = (more: Partial<NotebookInput>, version: number, path: string) =>
    assert.throws(() => encode({ ...input, ...more }, { version } as EncodeOptions), {
      name: "JahisTcEncodeError",
      code: "unsupported_version",
      path,
    });

  it("have the same fields at the same positions", () => {
    const newest = encode(input);
    assert.deepEqual(encode(input, { version: 8 }), newest);
    for (const version of VERSIONS) {
      const payload = encode(input, { version });
      const [first, ...lines] = linesOf(payload);
      assert.equal(first, `JAHISTC0${version},1`);
      // A system that only knows an older version finds everything where it expects it, even in the newest data.
      linesOf(newest)
        .slice(1)
        .forEach((line, index) => assert.ok(line.startsWith(lines[index]!)));
      const read = (data: Uint8Array) => parse(data).records.map((record) => ({ ...record, payload: null }));
      assert.deepEqual(read(payload), read(newest));
    }
    assert.ok(linesOf(encode(input, { version: 7 })).includes("201,1,見本錠,3,錠,1,,1"));
    assert.ok(linesOf(encode(input, { version: 7 })).includes("3,見本鎮痛薬,,,1"));
  });

  it("refuse what they have no place for", () => {
    const pharmacist = { name: "見本 五郎", pharmacy: "見本薬局", contact: "03-0000-0001" };
    const withMedication = (changes: object) => ({
      visits: [visit({ prescriptions: [{ medications: [{ ...TABLET, ...changes }], usage: USAGE }] })],
    });
    const medication = "visits[0].prescriptions[0].medications[0]";
    const cases: [since: number, more: Partial<NotebookInput>, path: string][] = [
      [4, { familyPharmacists: [pharmacist] }, "familyPharmacists[0]"],
      [7, { visits: [visit({ leftovers: ["8錠"] })] }, "visits[0].leftovers[0]"],
      [8, { otc: [{ name: "見本鎮痛薬", ingredients: [{ name: "見本成分" }] }] }, "otc[0].ingredients[0]"],
      [8, { otc: [{ name: "見本鎮痛薬", janCode: "4900000000000" }] }, "otc[0].janCode"],
      [8, withMedication({ genericName: "【般】見本錠" }), `${medication}.genericName`],
      [8, withMedication({ genericCode: "1234567F1ZZZ" }), `${medication}.genericCode`],
    ];
    for (const [since, more, path] of cases) {
      for (const version of VERSIONS) {
        if (version < since) refuses(more, version, path);
        else encode({ ...input, ...more }, { version });
      }
    }
  });

  it("require an amount from patients too, until Ver. 2.6", () => {
    const prescriptions = [{ medications: [{ name: "見本錠" }], usage: { text: "毎食後" } }];
    const fromPatient: NotebookInput = {
      direction: "patient_to_provider",
      patient: PATIENT,
      visits: [{ date: "2026-04-01", prescriptions }],
    };
    encode(fromPatient, { version: 8 });
    assert.throws(() => encode(fromPatient, { version: 7 }), {
      code: "missing_value",
      path: "visits[0].prescriptions[0].medications[0].doseAmount",
    });
  });

  it("can be divided and joined", () => {
    const payload = encode(input, { version: 4 });
    const parts = divide(payload, { id: "1", maxBytes: 150 });
    assert.ok(parts.length > 1 && parts.every((part) => linesOf(part)[0] === "JAHISTC04,1"));
    assert.deepEqual(joinParts(parts), payload);
  });

  it("are limited to those with data from patients", () => {
    for (const version of [0, 2, 9, 7.5, Number.NaN, "7", null]) {
      assert.throws(() => encode(input, { version } as EncodeOptions), { code: "invalid_value", path: "version" });
    }
  });
});

suite("divide", () => {
  const visits = Array.from({ length: 10 }, (_, index) => visit({ date: `2026-04-${10 + index}` }));
  const payload = encode({ direction: "provider_to_patient", patient: PATIENT, visits });

  it("makes parts that fit and can be joined", () => {
    for (const maxBytes of [100, 128, 400, payload.length - 1]) {
      const parts = divide(payload, { id: "42", maxBytes });
      assert.ok(parts.length > 1 && parts.every(({ length }) => length <= maxBytes));
      assert.deepEqual(getSplitPart(parts.at(-1)!), { id: "42", total: parts.length, number: parts.length });
      assert.deepEqual(joinParts([...parts].reverse()), payload);
    }
  });

  it("leaves a payload alone when it fits", () => {
    assert.deepEqual(divide(payload, { id: "42", maxBytes: payload.length }), [payload]);
  });

  it("returns plain byte arrays that hold nothing but the part", () => {
    // A small `Buffer` is a view of a larger one, which `.buffer` would give away.
    const pooled = Buffer.from(encodeLines(simple()));
    for (const maxBytes of [100, 1000]) {
      for (const part of [payload, ...divide(pooled, { id: "42", maxBytes })]) {
        assert.equal(Object.getPrototypeOf(part), Uint8Array.prototype);
        assert.equal(part.buffer.byteLength, part.length);
        assert.ok(part.buffer !== pooled.buffer);
      }
    }
  });

  it("returns Shift_JIS, which is not valid UTF-8", () => {
    const strict = new TextDecoder("utf-8", { fatal: true });
    for (const part of divide(payload, { id: "42", maxBytes: 400 })) assert.throws(() => strict.decode(part));
  });

  it("removes the control line of a set of one before it divides", () => {
    const single = encodeLines([...simple(), "911,1,1,1"]);
    assert.deepEqual(joinParts(divide(single, { id: "2", maxBytes: 100 })), encodeLines(simple()));
  });

  it("never returns nothing for data without content", () => {
    const blank = encodeLines(["JAHISTC08,1", "", ""]);
    assert.deepEqual(divide(blank, { id: "1", maxBytes: 13 }).map(textOf), ["JAHISTC08,1\r\n"]);
    assert.throws(() => divide(blank, { id: "1", maxBytes: 12 }), { code: "too_long", path: "maxBytes" });
  });

  it("refuses options and data that cannot work", () => {
    const attempt =
      (options: object, data: Uint8Array = payload) =>
      () =>
        divide(data, { id: "1", maxBytes: 200, ...options });
    assert.throws(attempt({ id: "" }), { code: "missing_value", path: "id" });
    for (const id of ["x", "1".repeat(15), "1,2"])
      assert.throws(attempt({ id }), { code: "invalid_value", path: "id" });
    for (const maxBytes of [0, 1.5, Number.NaN]) assert.throws(attempt({ maxBytes }), { code: "invalid_value" });
    assert.throws(attempt({ maxBytes: 50 }), { code: "too_long", path: "maxBytes" });
    const many = encodeLines([...simple(), ...Array.from({ length: 1000 }, () => `501,${"x".repeat(60)},1`)]);
    assert.throws(attempt({ maxBytes: 110 }, many), { code: "too_long", path: "maxBytes" });
    assert.throws(attempt({}, divide(payload, { id: "1", maxBytes: 200 })[0]), { code: "split_payload" });
    assert.throws(attempt({}, new Uint8Array([1])), { code: "not_jahis_tc" });
  });
});
