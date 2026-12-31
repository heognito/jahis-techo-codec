import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getSplitPart, groupParts, isJahisTc, joinParts, parse } from "../src/index.ts";
import { divide, encode, SEVERAL_DOCTORS, simple, TWO_DATES } from "./data.ts";

describe("isJahisTc", () => {
  it("looks only at the signature", () => {
    assert.ok(isJahisTc(encode(simple())));
    for (const text of ["", "JAHISTC", "JAHISTC8,1", "JAHIS10", " JAHISTC08,1", "https://example.com/"]) {
      assert.ok(!isJahisTc(new TextEncoder().encode(text)), text);
    }
  });
});

describe("divided data", () => {
  it("is joined into the original bytes, in any order", () => {
    for (const [lines, cuts] of [
      [SEVERAL_DOCTORS, [8, 14]],
      [TWO_DATES, [5, 10]],
    ] as const) {
      const [first, second, third] = divide(lines, cuts) as [Uint8Array, Uint8Array, Uint8Array];
      for (const parts of [
        [first, second, third],
        [third, first, second],
        [second, third, second, first],
      ]) {
        assert.deepEqual(joinParts(parts), encode(lines));
      }
    }
  });

  it("is not needed for a set of one", () => {
    const payload = encode([...simple(), "911,12345678901234,1,1"]);
    assert.equal(getSplitPart(payload), null);
    assert.equal(getSplitPart(encode(simple())), null);
    assert.deepEqual(parse(payload), parse(encode(simple())));
  });

  it("tells its position", () => {
    assert.deepEqual(getSplitPart(divide(simple(), [6])[1]!), { id: "12345678901234", total: 2, number: 2 });
  });

  it("is refused until it is joined, because directions may be in another part", () => {
    assert.throws(() => parse(divide(simple(), [6])[0]!), { code: "split_payload" });
  });

  it("is refused when parts are missing or do not belong together", () => {
    const [first, second] = divide(simple(), [6]) as [Uint8Array, Uint8Array];
    const other = divide(simple({ name: "ﾍﾞﾂﾉ錠" }), [6], "2");
    const sameId = divide(simple({ name: "ﾍﾞﾂﾉ錠" }), [6]);
    assert.throws(() => joinParts([]), { code: "incomplete_parts" });
    assert.throws(() => joinParts([first, first]), { code: "incomplete_parts" });
    assert.throws(() => joinParts([first, other[1]!]), { code: "mixed_parts" });
    assert.throws(() => joinParts([first, second, sameId[0]!]), { code: "mixed_parts" });
    assert.throws(() => joinParts([first, divide(simple(), [3, 6])[2]!]), { code: "mixed_parts" });
    assert.throws(() => joinParts([first, encode(simple())]), { code: "invalid_part" });
    assert.throws(() => joinParts([new Uint8Array()]), { code: "not_jahis_tc" });
  });

  it("is refused when the position is broken", () => {
    for (const control of [
      "1,2,3",
      "1,2,0",
      "1,2,",
      "1,0,1",
      "1,-2,1",
      "1,1.5,1",
      "1,1000,1",
      "1,x,y",
      "",
      "1,1e9,1",
    ]) {
      const payload = encode([...simple(), `911,${control}`]);
      assert.throws(() => joinParts([payload]), { code: "invalid_part" }, control);
      assert.throws(() => parse(payload), { code: "split_payload" }, control);
    }
  });
});

describe("groupParts", () => {
  const whole = encode(simple());
  const [first, second] = divide(TWO_DATES, [5]) as [Uint8Array, Uint8Array];
  const others = divide(SEVERAL_DOCTORS, [8, 14, 18], "2");
  const complete = (payload: Uint8Array) => ({ id: null, total: 1, missing: [], problem: null, payload });

  it("joins every set that is complete, however the payloads are mixed", () => {
    const groups = groupParts([others[2]!, second, whole, others[0]!, others[3]!, first, others[1]!]);
    assert.deepEqual(groups, [
      { id: "2", total: 4, missing: [], problem: null, payload: encode(SEVERAL_DOCTORS) },
      { id: "12345678901234", total: 2, missing: [], problem: null, payload: encode(TWO_DATES) },
      complete(whole),
    ]);
  });

  it("tells which parts are missing, and still returns the other sets", () => {
    assert.deepEqual(groupParts([others[2]!, whole, others[0]!]), [
      { id: "2", total: 4, missing: [2, 4], problem: "incomplete", payload: null },
      complete(whole),
    ]);
  });

  it("counts a payload that was scanned twice once", () => {
    assert.equal(groupParts([whole, first, whole.slice(), second, first.slice()]).length, 2);
    assert.deepEqual(groupParts([]), []);
  });

  it("does not join sets that share an ID", () => {
    const sameId = divide(simple({ name: "ﾍﾞﾂﾉ錠" }), [6]);
    assert.deepEqual(groupParts([first, second, sameId[0]!]), [
      { id: "12345678901234", total: 2, missing: [], problem: "conflicting", payload: null },
    ]);
    // Another total makes it certain which part belongs to which set.
    const three = divide(simple(), [3, 6]);
    assert.deepEqual(
      groupParts([three[0]!, first, three[1]!, second, three[2]!]).map(({ payload }) => payload),
      [whole, encode(TWO_DATES)],
    );
  });

  it("reports a broken position without hiding the rest", () => {
    for (const control of ["1,2,3", "1,2,0", "1,0,1", "1,1000,1", "1,x,y", "", "1,1e9,1"]) {
      const broken = encode([...simple(), `911,${control}`]);
      assert.deepEqual(
        groupParts([broken, whole]),
        [{ id: null, total: null, missing: [], problem: "invalid", payload: null }, complete(whole)],
        control,
      );
    }
  });

  it("keeps the form of the payloads", () => {
    const decode = (payload: Uint8Array) => new TextDecoder("shift_jis").decode(payload);
    assert.equal(groupParts([second, first].map(decode))[0]!.payload, decode(encode(TWO_DATES)));
    const utf8 = [second, first].map((part) => new TextEncoder().encode(decode(part)));
    const [group] = groupParts(utf8, { encoding: "utf-8" });
    assert.deepEqual(group!.payload, new TextEncoder().encode(decode(encode(TWO_DATES))));
  });

  it("refuses other data and mixed types", () => {
    assert.throws(() => groupParts([whole, new Uint8Array()]), { code: "not_jahis_tc" });
    assert.throws(() => groupParts([whole, "JAHISTC08,1"] as unknown as string[]), TypeError);
  });

  it("does not become slow with many payloads", () => {
    // Comparing each one with all others would take minutes.
    const many = Array.from({ length: 20_000 }, (_, index) =>
      new TextEncoder().encode(`JAHISTC08,1\r\n911,${index % 2 ? index : 7},${index % 2 ? 2 : 999},1\r\n`),
    );
    const start = performance.now();
    assert.equal(groupParts([...many, ...many.map((one) => one.slice(0, 11))]).length, 10_002);
    assert.ok(performance.now() - start < 5_000);
  });
});
