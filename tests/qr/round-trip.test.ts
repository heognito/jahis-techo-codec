/**
 * Draws the result of `divide()` as QR codes, reads the images again, and compares the bytes.
 *
 * Other tests cannot notice when a generator or reader changes the bytes, for example by converting the text or by
 * adding an ECI. The options here are those that `docs/encoding.md` recommends.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { prepareZXingModule as prepareReader, readBarcodes } from "zxing-wasm/reader";
import { prepareZXingModule as prepareWriter, writeBarcode } from "zxing-wasm/writer";
import { divide, encode, type NotebookInput } from "../../src/experimental/index.ts";
import { groupParts, isJahisTc, parse } from "../../src/index.ts";
import { encode as encodeLines, SEVERAL_DOCTORS, TWO_DATES } from "../data.ts";

/** The largest number of bytes in a QR code with each level of error correction. */
const CAPACITY = { M: 2_331, L: 2_953 } as const;
type Level = keyof typeof CAPACITY;

/** A character that takes a whole byte. Letters and digits are packed closer, so more of them would fit. */
const KATAKANA = 0xb1;

/** Loads the module from the installed package. Without this, it would be downloaded while the tests run. */
const load = async (path: string) => {
  const { buffer, byteOffset, length } = await readFile(fileURLToPath(import.meta.resolve(path)));
  return { overrides: { wasmBinary: buffer.slice(byteOffset, byteOffset + length) as ArrayBuffer } };
};

async function draw(part: Uint8Array, level: Level): Promise<Blob> {
  const { image, error } = await writeBarcode(part, { format: "QRCode", scale: 4, options: `ecLevel=${level},eci=-1` });
  assert.equal(error, "");
  assert.ok(image);
  return image;
}

async function scan(image: Blob): Promise<Uint8Array> {
  const codes = await readBarcodes(image, { formats: ["QRCode"] });
  assert.equal(codes.length, 1);
  assert.equal(codes[0]!.hasECI, false);
  return codes[0]!.bytes;
}

/** Has characters whose second byte in Shift_JIS is `\` or `|`, and half-width katakana. These break most easily. */
const createInput = (memos: number): NotebookInput => ({
  direction: "patient_to_provider",
  patient: { name: "見本 太郎", sex: "male", birthDate: "1980-01-01" },
  memos: Array.from({ length: memos }, (_, index) => ({ text: `表示能力ソ十 ﾃｽﾄﾒﾓ ${index} ～−` })),
});

describe("QR codes", () => {
  before(async () => {
    prepareWriter(await load("zxing-wasm/writer/zxing_writer.wasm"));
    prepareReader(await load("zxing-wasm/reader/zxing_reader.wasm"));
  });

  for (const [memos, maxBytes, level] of [
    [0, 1_000, "M"],
    [60, 300, "M"],
    [200, CAPACITY.M, "M"],
    [200, CAPACITY.L, "L"],
  ] as const) {
    it(`keep every byte of ${memos} memos in parts of up to ${maxBytes} bytes`, async () => {
      const payload = encode(createInput(memos));
      const parts = divide(payload, { id: "20260401123456", maxBytes });
      const scanned = await Promise.all(parts.map(async (part) => scan(await draw(part, level))));
      assert.deepEqual(
        scanned.map((bytes) => Uint8Array.from(bytes)),
        parts,
      );

      const [group, ...rest] = groupParts(scanned.reverse());
      assert.equal(rest.length, 0);
      assert.deepEqual(Uint8Array.from(group!.payload!), payload);
      assert.equal(parse(group!.payload!).patient?.name, "見本 太郎");
    });
  }

  it("can be full to the last byte", async () => {
    for (const level of ["M", "L"] as const) {
      const start = new TextEncoder().encode("JAHISTC08,1\r\n");
      const full = new Uint8Array(CAPACITY[level]).fill(KATAKANA);
      full.set(start);
      assert.deepEqual(Uint8Array.from(await scan(await draw(full, level))), full);
      const { image, error } = await writeBarcode(new Uint8Array(CAPACITY[level] + 1).fill(KATAKANA), {
        format: "QRCode",
        options: `ecLevel=${level},eci=-1`,
      });
      assert.ok(!image && error, "one more byte does not fit");
    }
  });

  it("of two sets and another code are told apart, and a missing one is noticed", async () => {
    const sets = [encodeLines(SEVERAL_DOCTORS), encodeLines(TWO_DATES)];
    const [first, second] = sets.map((payload, index) => divide(payload, { id: String(index + 1), maxBytes: 400 }));
    const other = new TextEncoder().encode("https://example.com/");
    const scanAll = async (parts: Uint8Array[]) =>
      (await Promise.all(parts.map(async (part) => scan(await draw(part, "M"))))).filter(isJahisTc);

    const all = groupParts(await scanAll([second![1]!, other, ...first!, second![0]!, ...second!.slice(2)]));
    assert.deepEqual(
      all.map(({ id, payload }) => [id, payload && Uint8Array.from(payload)]),
      [
        ["2", sets[1]],
        ["1", sets[0]],
      ],
    );
    const [incomplete] = groupParts(await scanAll(first!.slice(1)));
    assert.deepEqual([incomplete!.problem, incomplete!.missing], ["incomplete", [1]]);
  });
});
