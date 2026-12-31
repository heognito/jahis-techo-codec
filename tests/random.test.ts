import assert from "node:assert/strict";
import { describe as suite, it } from "node:test";
import { divide } from "../src/experimental/index.ts";
import { describe, groupParts, joinParts, layOutSlips, parse } from "../src/index.ts";
import { createRandom, encode, SEVERAL_DOCTORS, simple, TWO_DATES } from "./data.ts";

const SOURCES = [SEVERAL_DOCTORS, TWO_DATES, simple()];
const ALL_LINES = SOURCES.flatMap((lines) => lines.slice(1));
const ROUNDS = 6_000;

/** Drops, repeats and moves lines, and then breaks some bytes in half of the cases. */
function createPayload(random: (max: number) => number, round: number): Uint8Array {
  const [version, ...lines] = SOURCES[round % SOURCES.length]!;
  const changed = lines.filter(() => random(12) > 0);
  for (let count = random(4); count > 0; count -= 1) {
    changed.splice(random(changed.length + 1), 0, ALL_LINES[random(ALL_LINES.length)]!);
  }
  const payload = encode([version!, ...changed]);
  if (round % 2 === 1) {
    for (let count = random(5); count > 0; count -= 1) {
      // Commas, line feeds, digits and era letters change more than random bytes do. 0x1a would cut the data.
      const byte = [0x2c, 0x0a, 0x31, 0x39, 0x52, 0x80 + random(0x80)][random(6)]!;
      payload[9 + random(payload.length - 9)] = byte;
    }
  }
  return payload;
}

/** Counts lines by record number, without using the library. */
const countLines = (payload: Uint8Array, number: string) =>
  new TextDecoder("latin1")
    .decode(payload)
    .split(/[\r\n]+/)
    .slice(1)
    .filter((line) => line.split(",")[0]!.trim() === number).length;

suite("random changes to valid data", () => {
  it("keep what the functions promise about each other", () => {
    const random = createRandom(31_337);
    let compared = 0;
    for (let round = 0; round < ROUNDS; round += 1) {
      const payload = createPayload(random, round);
      // Broken bytes can turn a line into a control line. That case is tested elsewhere.
      if (countLines(payload, "911") > 0) continue;
      const notebook = parse(payload);
      const slips = layOutSlips(payload);
      const visits = notebook.records.filter(({ kind }) => kind === "visit");
      assert.equal(visits.length, countLines(payload, "5"), "one record for each date");
      assert.equal(slips.length, notebook.records.length, "one slip for each record");

      const purchased = notebook.records.find(({ kind }) => kind === "self_purchase")?.medications.length ?? 0;
      assert.equal(purchased, countLines(payload, "3"), "no over-the-counter medicine is lost");
      const described = describe(payload).sections.filter(({ recordNumber }) => recordNumber === "201").length;
      const dispensed = visits.flatMap(({ medications }) => medications).length;
      assert.ok(dispensed <= countLines(payload, "201") && described <= countLines(payload, "201"));

      notebook.records.forEach((record, index) => {
        assert.deepEqual(parse(record.payload).records, [record], "a record can be read again from its payload");
        assert.deepEqual(layOutSlips(record.payload), [slips[index]]);
        // A medication before the first date belongs to no visit. A slip keeps it, and `parse()` has to warn.
        const onSlip = slips[index]!.groups.flatMap(({ medications }) => medications.map(({ name }) => name));
        const inRecord = record.medications.map(({ name }) => name);
        if (!record.warnings.includes("unmapped_data")) assert.deepEqual(onSlip.sort(), inRecord.sort());
        else assert.ok(onSlip.length >= inRecord.length);
        compared += 1;
      });

      const parts = divide(payload, { id: String(round), maxBytes: 200 + random(400) });
      const whole = parts.length > 1 ? joinParts(parts.reverse()) : payload;
      assert.deepEqual(parse(whole), notebook, "dividing and joining changes nothing");
      const lost = parts.length > 1 ? random(parts.length) : -1;
      const [group] = groupParts(parts.filter((_, index) => index !== lost));
      // The parts are in reverse order.
      assert.deepEqual(group!.missing, lost < 0 ? [] : [parts.length - lost], "a lost part is noticed");
    }
    assert.ok(compared > ROUNDS, `only ${compared} records were compared`);
  });
});
