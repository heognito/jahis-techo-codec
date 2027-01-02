import assert from "node:assert/strict";
import { describe as suite, it } from "node:test";
import { describe, getSplitPart, JahisTcError, joinParts, layOutSlips, parse } from "../src/index.ts";
import { createRandom, encode, SEVERAL_DOCTORS, simple, TWO_DATES, VERSION } from "./data.ts";

/** Runs every function that takes a payload, as Shift_JIS, as UTF-8 and as text. */
function readAll(payload: Uint8Array): void {
  const text = new TextDecoder("latin1").decode(payload);
  const reads: (() => unknown)[] = [undefined, { encoding: "utf-8" } as const].flatMap((options) => [
    () => parse(payload, options),
    () => layOutSlips(payload, options),
    () => describe(payload, options),
    () => getSplitPart(payload, options),
    () => joinParts([payload], options),
  ]);
  reads.push(
    () => parse(text),
    () => layOutSlips(text),
    () => describe(text),
    () => getSplitPart(text),
    () => joinParts([text]),
  );
  for (const read of reads) {
    try {
      read();
    } catch (error) {
      if (!(error instanceof JahisTcError)) throw error;
    }
  }
}

suite("hostile input", () => {
  it("never causes an error other than JahisTcError", () => {
    const random = createRandom(20_260_401);
    for (let round = 0; round < 3_000; round += 1) {
      const payload = encode([SEVERAL_DOCTORS, TWO_DATES, simple()][round % 3]!);
      for (let count = random(20); count >= 0; count -= 1) payload[9 + random(payload.length - 9)] = random(256);
      readAll(payload.subarray(0, 9 + random(payload.length)));
    }
  });

  it("does not match names that every object has", () => {
    for (const name of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      const lines = [
        VERSION,
        `1,x,${name},${name}`,
        "5,20260401",
        `201,${name},x,1,${name},${name},x`,
        `301,${name},x,1,x,${name}`,
      ];
      const { patient, records } = parse(encode(lines));
      const [medication] = records[0]!.medications;
      assert.equal(patient!.sex, null);
      assert.deepEqual([medication!.unit, medication!.dosageForm], [name, "internal"]);
      assert.deepEqual(medication!.code, { system: null, value: "x" });
      const [slip] = layOutSlips(encode(lines));
      assert.equal(slip!.patient[1]!.text, name);
      assert.equal(slip!.groups[0]!.medications[0]!.amount, `1${name}`);
    }
  });

  it("takes time in proportion to the size", () => {
    const many = Array.from({ length: 20_000 }, (_, index) => [
      `201,${index},a,1,g`,
      `301,${index},b`,
      `391,${index},c`,
    ]);
    // Long fields, for regular expressions that would go back again and again.
    const zeros = "0".repeat(200_000);
    const long = ["x", ".", ".1"].map((end) => `201,1,a,${zeros}${end}${zeros}x,g`);
    const payload = encode([VERSION, `5,${zeros}x`, ...many.flat(), ...long, `301,1,a,${zeros},x,${zeros}`]);
    const start = performance.now();
    readAll(payload);
    // About a second on a laptop. Quadratic behavior would take minutes.
    assert.ok(performance.now() - start < 10_000);
  });

  it("accepts a line with more fields than a function can take arguments", () => {
    const wide = ",x".repeat(300_000);
    const [slip] = layOutSlips([VERSION, "5,20260401,1", `201,1,a,1,g${wide}`, `999${wide}`].join("\r\n"));
    assert.ok(slip!.notes.length > 290_000);
  });

  it("refuses small data whose result would use up the memory", () => {
    const repeat = (line: string) => Array.from({ length: 20_000 }, () => line);
    const visits = [VERSION, ...repeat("4,a"), ...repeat("5")].join("\n");
    for (const read of [parse, layOutSlips]) assert.throws(() => read(visits), { code: "too_complex" });
    for (const shared of ["311,1,a", "391,1,a"]) {
      const payload = [VERSION, "5", ...repeat("201,1"), ...repeat(shared)].join("\n");
      assert.throws(() => parse(payload), { code: "too_complex" });
    }
    const cautions = [VERSION, "5", `201,1,${"a".repeat(100_000)}`, ...repeat("291,1,a")].join("\n");
    assert.throws(() => parse(cautions), { code: "too_complex" });
  });

  it("reads a notebook of many years", () => {
    const shared = Array.from({ length: 200 }, (_, index) => `4,${"メモ".repeat(10)}${index},,2`);
    const visits = Array.from({ length: 1_000 }, () => simple().slice(2)).flat();
    const payload = [VERSION, ...shared, ...visits].join("\r\n");
    assert.equal(parse(payload).records.length, 1_000);
    assert.equal(layOutSlips(payload).length, 1_000);
  });

  it("does not put the content in error messages", () => {
    for (const payload of [
      new TextEncoder().encode("SECRET"),
      encode([...simple({ name: "SECRET" }), "911,SECRET,2,1"]),
    ]) {
      assert.throws(
        () => parse(payload),
        (error) => error instanceof JahisTcError && !String(error.stack).includes("SECRET"),
      );
    }
  });
});
