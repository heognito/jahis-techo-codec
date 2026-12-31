/**
 * Test data. Every person, place and medicine is made up. Never add data from a real QR code.
 * It follows the format of the specification, but copies none of its examples.
 */

/** Reverse table from characters to Shift_JIS, because there is a decoder in the standard library but no encoder. */
const SHIFT_JIS = new Map<string, number[]>();
{
  const decoder = new TextDecoder("shift_jis");
  const add = (...bytes: number[]) => {
    const character = decoder.decode(Uint8Array.from(bytes));
    if ([...character].length === 1 && character !== "\ufffd" && !SHIFT_JIS.has(character)) {
      SHIFT_JIS.set(character, bytes);
    }
  };
  // ASCII is set directly, because some decoders swap control characters.
  for (let byte = 0; byte < 0x80; byte += 1) SHIFT_JIS.set(String.fromCharCode(byte), [byte]);
  for (let byte = 0x80; byte < 0x100; byte += 1) add(byte);
  for (let lead = 0x81; lead <= 0xfc; lead += 1) {
    for (let trail = 0x40; trail <= 0xfc; trail += 1) add(lead, trail);
  }
}

/** Encodes text in Shift_JIS. */
export const shiftJis = (text: string): Uint8Array =>
  Uint8Array.from(
    [...text].flatMap((character) => {
      const bytes = SHIFT_JIS.get(character);
      if (!bytes) throw new Error("The test data has a character that Shift_JIS does not have.");
      return bytes;
    }),
  );

/** Encodes lines as a payload. */
export const encode = (lines: readonly string[], lineEnd = "\r\n"): Uint8Array =>
  shiftJis(lines.map((line) => line + lineEnd).join(""));

export const VERSION = "JAHISTC08,1";
export const PATIENT = "1,見本 太郎,1,19800101,,,,,,,";
export const PHARMACY = "11,株式会社 見本薬局 駅前店,13,4,1234567,,,,1";
export const HOSPITAL = "51,医療法人 見本病院,13,1,1234567,1";

/** Prescriptions of several departments, with extra spaces, as some systems write them, and a material without directions. */
export const SEVERAL_DOCTORS = [
  VERSION,
  PATIENT,
  "5,R080415,1",
  PHARMACY,
  "15,見本 三郎,,1 ",
  HOSPITAL,
  "55,見本 次郎,内科,1",
  "201,1,ﾐﾎﾝｶﾌﾟｾﾙ10mg,4,Ｃ,2,600000001,1,,,",
  "281,1,朝：２Ｃ、昼：１Ｃ、夕：１Ｃ,1",
  "201,1,ﾐﾎﾝ配合錠,7,錠,2,600000002,1,,,",
  "281,1,朝：２錠、昼：２錠、夕：３錠,1",
  "301,1,【分３ 毎食後服用】,14,日分,1,1,,1",
  "311,1,一包化,1",
  "201,2, (局)ﾐﾎﾝ末「ﾃｽﾄ」,2.5,g,2,600000003,1,,,",
  "301,2,【分３ 毎食後服用】,14,日分,1,1,,1",
  "201,3,ﾐﾎﾝうがい液5%,30,ml,2,600000004,1,,,",
  "301,3,【１日数回 うがい】,1,調剤,5,1,,1",
  "201,4,ﾐﾎﾝ注射針 4mm,50,本,2,700000001,1,,,",
  "301,4,,1,調剤,9,1,,1",
  "55,見本 四郎,皮膚科,1",
  "201,5,ﾐﾎﾝ軟膏0.05%,5,g,2,600000006,1,,,",
  "301,5,【患部に塗布】,1,調剤,5,1,,1",
  "421,ﾐﾎﾝｶﾌﾟｾﾙが8個残っています,1",
  "501,わからないことは薬局に聞いてください。,1",
];

/** Two dates, over-the-counter medicines, an allergy and more in one payload. Both dates use RP number 1. */
export const TWO_DATES = [
  VERSION,
  `${PATIENT}ミホン タロウ`,
  "2,1,そば,1",
  "3,ﾐﾎﾝ鎮痛薬,R080401,R080403,2,1,",
  "31,1,見本成分,2,1234567,2",
  "3,見本かぜ薬,,,2,2,",
  "5,R080415,1",
  PHARMACY,
  HOSPITAL,
  "201,1,ﾐﾎﾝ錠30mg,1,錠,2,600000007,1,,,",
  "301,1,【頭痛時】,5,回分,3,1,,1",
  "5,20260408,1",
  PHARMACY,
  HOSPITAL,
  "201,1,ﾐﾎﾝCR錠15mg,1,錠,2,600000008,1,,,",
  "291,1,この薬を飲む間は、お酒を控えてください。,1",
  "301,1,【分１ 朝食後服用】,21,日分,1,1,,1",
  "391,1,眠くなることがあります。,1",
  "601,飲んだ後に頭が重かった,R080408",
  "701,見本 五郎,見本薬局 駅前店,,,,1",
];

/** The shortest useful data, with one medication. */
export const simple = ({ name = "ﾃｽﾄ錠", date = "20260401" } = {}): string[] => [
  VERSION,
  PATIENT,
  `5,${date},1`,
  PHARMACY,
  HOSPITAL,
  `201,1,${name},3,錠,1,,1,,,`,
  "301,1,【分３ 毎食後服用】,7,日分,1,1,,1",
];

/** Divides data before the given lines, as the specification describes in 3.2.9 (3). */
export const divide = (lines: readonly string[], cuts: readonly number[], id = "12345678901234"): Uint8Array[] => {
  const edges = [1, ...cuts, lines.length];
  return edges
    .slice(1)
    .map((end, index) =>
      encode([lines[0]!, ...lines.slice(edges[index], end), `911,${id},${edges.length - 1},${index + 1} `]),
    );
};

/** A small generator with a fixed seed, so that a failure can be repeated. */
export function createRandom(seed: number): (max: number) => number {
  let state = seed;
  return (max) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) & 0x7fff_ffff;
    return (state >> 8) % max;
  };
}
