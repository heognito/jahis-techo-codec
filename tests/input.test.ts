import assert from "node:assert/strict";
import { describe as suite, it } from "node:test";
import { divide as divideForQr } from "../src/experimental/index.ts";
import {
  describe,
  getSplitPart,
  isJahisTc,
  joinParts,
  layOutSlips,
  parse,
  type Notebook,
  type Payload,
  type ReadOptions,
} from "../src/index.ts";
import { divide, encode, SEVERAL_DOCTORS, simple, TWO_DATES } from "./data.ts";

const UTF_8: ReadOptions = { encoding: "utf-8" };
const BOM = "\ufeff";
const textOf = (lines: readonly string[]) => lines.map((line) => `${line}\r\n`).join("");
const utf8 = (text: string) => new TextEncoder().encode(text);
const fromShiftJis = (payload: Uint8Array) => new TextDecoder("shift_jis").decode(payload);

/** Everything except the payloads, which differ by encoding. */
const contentOf = <P extends Payload>({ records, ...rest }: Notebook<P>) => ({
  ...rest,
  records: records.map((record) => ({ ...record, payload: null })),
});

suite("bytes and text", () => {
  it("give the same result in every form", () => {
    for (const lines of [SEVERAL_DOCTORS, TWO_DATES, simple()]) {
      const original = encode(lines);
      const text = textOf(lines);
      const bytes = utf8(text);
      const expected = contentOf(parse(original));
      assert.deepEqual(contentOf(parse(original, { encoding: "shift_jis" })), expected);
      assert.deepEqual(contentOf(parse(bytes, UTF_8)), expected);
      assert.deepEqual(contentOf(parse(text)), expected);
      assert.deepEqual(describe(bytes, UTF_8), describe(original));
      assert.deepEqual(describe(text), describe(original));
      assert.deepEqual(layOutSlips(bytes, UTF_8), layOutSlips(original));
      assert.deepEqual(layOutSlips(text), layOutSlips(original));
    }
  });

  it("return each record in the form that was passed", () => {
    const text = textOf(TWO_DATES);
    const fromText = parse(text).records;
    const fromBytes = parse(utf8(text), UTF_8).records;
    parse(encode(TWO_DATES)).records.forEach(({ payload }, index) => {
      assert.equal(fromText[index]!.payload, fromShiftJis(payload));
      assert.deepEqual(fromBytes[index]!.payload, utf8(fromShiftJis(payload)));
    });
    for (const record of fromText) assert.deepEqual(parse(record.payload).records, [record]);
    for (const record of fromBytes) assert.deepEqual(parse(record.payload, UTF_8).records, [record]);
  });

  it("can hold characters that Shift_JIS does not have", () => {
    const text = textOf(simple({ name: "𠮷野錠😀" }));
    for (const { records } of [parse(text), parse(utf8(text), UTF_8)]) {
      assert.equal(records[0]!.medications[0]!.name, "𠮷野錠😀");
      assert.deepEqual(records[0]!.warnings, []);
    }
  });

  it("can be joined, in any order", () => {
    const parts = divide(TWO_DATES, [5, 10]).reverse().map(fromShiftJis);
    const text = textOf(TWO_DATES);
    assert.equal(joinParts(parts), text);
    assert.deepEqual(joinParts(parts.map(utf8), UTF_8), utf8(text));
    // Each file may have its own mark, and none may end up in the middle.
    assert.equal(joinParts(parts.map((part) => BOM + part)), text);
    assert.deepEqual(getSplitPart(parts[0]!), { id: "12345678901234", total: 3, number: 3 });
    assert.deepEqual(getSplitPart(utf8(parts[0]!), UTF_8), getSplitPart(parts[0]!));
  });

  it("may start with a byte order mark", () => {
    const text = textOf(simple());
    const marked = utf8(BOM + text);
    assert.ok(isJahisTc(text) && isJahisTc(BOM + text) && isJahisTc(marked));
    assert.deepEqual(parse(BOM + text), parse(text));
    assert.deepEqual(parse(marked, UTF_8), parse(utf8(text), UTF_8));
    assert.equal(describe(marked, UTF_8).text, text);
    // The mark shows that it is not Shift_JIS, so the option was forgotten.
    assert.throws(() => parse(marked), { code: "not_jahis_tc" });
    for (const other of ["", BOM, ` ${text}`, "JAHISTC0"]) assert.ok(!isJahisTc(other));
  });
});

suite("the wrong encoding", () => {
  it("is not detected, but text that cannot be decoded has a warning", () => {
    const [asShiftJis] = parse(utf8(textOf(simple()))).records;
    const [asUtf8] = parse(encode(simple()), UTF_8).records;
    assert.ok(asShiftJis!.warnings.includes("unreadable_text"));
    assert.ok(asUtf8!.warnings.includes("unreadable_text"));
    // Half of a surrogate pair, and a character that was lost before.
    for (const name of ["錠\ud800", "錠\ufffd"]) {
      assert.deepEqual(parse(textOf(simple({ name }))).records[0]!.warnings, ["unreadable_text"]);
    }
  });

  it("is a TypeError when the arguments are wrong", () => {
    // Calls that the types do not allow, but JavaScript does.
    const call = parse as (payload: unknown, options?: unknown) => unknown;
    const text = textOf(simple());
    for (const payload of [undefined, null, 1, [74], {}, new ArrayBuffer(9), new Uint16Array(9)]) {
      assert.throws(() => call(payload), TypeError);
      assert.throws(() => isJahisTc(payload as Payload), TypeError);
    }
    for (const encoding of ["utf8", "UTF-8", "", null, "constructor"]) {
      assert.throws(() => call(encode(simple()), { encoding }), TypeError);
    }
    assert.throws(() => call(text, { encoding: "shift_jis" }), TypeError);
    assert.throws(() => joinParts([text, encode(simple())] as unknown as string[]), TypeError);
    assert.throws(() => divideForQr(text as unknown as Uint8Array, { id: "1", maxBytes: 100 }), TypeError);
  });

  it("accepts the usual kinds of byte arrays", () => {
    const payload = encode(simple());
    assert.deepEqual(parse(Buffer.from(payload)), parse(payload));
    // `map()` also passes the position, which is not an option.
    assert.equal([payload, payload].filter(isJahisTc).length, 2);
  });
});
