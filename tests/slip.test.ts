import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { layOutSlips, parse, type SlipItem } from "../src/index.ts";
import { divide, encode, HOSPITAL, PATIENT, PHARMACY, SEVERAL_DOCTORS, simple, TWO_DATES, VERSION } from "./data.ts";

const show = (items: readonly SlipItem[]) =>
  items.map(({ label, text, date, personal }) => [label, date ?? text, personal]);

describe("layOutSlips", () => {
  it("arranges a record, marks personal information, and keeps what it does not know", () => {
    const [slip] = layOutSlips(
      encode([
        VERSION,
        "1,見本 太郎,1,S550101,000-0000,見本市 1-2,03-0000-0000,見本 花子,Ａ＋,50.5,ﾐﾎﾝ ﾀﾛｳ,後の版の項目",
        "2,1,乳製品,1",
        "2,constructor,謎,1",
        "2,9,その他の文,1",
        "4,飲みにくい,R020401,2",
        "5,R020410,1",
        PHARMACY,
        "15,薬剤師 太郎,03-1111-1111,1",
        HOSPITAL,
        "55,見本 次郎,内科,1",
        "201,1,ﾃｽﾄ錠,多め,Ｔ,4,1234567F1234,1,【般】テスト錠,1,",
        "281,1,粉砕,1",
        "291,1,お酒を控える,1",
        "201,1,ﾃｽﾄ散,1.50,ｇ,1,,1,,,",
        "301,1,【分３】,7,日分,1,1,,1",
        "311,1,一包化,1",
        "391,1,眠くなる,1",
        "501,備考の文,1",
        "701,薬剤師 次郎,見本薬局,03-2222-2222,R020401,,1",
        "999,新しい,行",
      ]),
    );
    assert.equal(slip!.date, "2020-04-10");
    assert.deepEqual(show(slip!.patient), [
      ["氏名", "見本 太郎", "name"],
      ["カナ", "ミホン タロウ", "name"],
      ["性別", "男", "sex"],
      ["生年月日", "1980-01-01", "birth_date"],
      ["郵便番号", "000-0000", "address"],
      ["住所", "見本市 1-2", "address"],
      ["電話番号", "03-0000-0000", "phone"],
      ["緊急連絡先", "見本 花子", "emergency_contact"],
      ["血液型", "Ａ＋", "body"],
      ["体重（kg）", "50.5", "body"],
      ["アレルギー歴", "乳製品", "history"],
      ["特記", "謎", "history"],
      ["特記", "その他の文", "history"],
    ]);
    assert.deepEqual(show(slip!.prescriber), [
      ["医療機関", "医療法人 見本病院", "hospital"],
      ["処方医", "見本 次郎", "doctor"],
      ["診療科", "内科", "doctor"],
    ]);
    assert.deepEqual(show(slip!.dispenser), [
      ["薬局", "株式会社 見本薬局 駅前店", "pharmacy"],
      ["薬剤師・医師", "薬剤師 太郎", "pharmacist"],
      ["連絡先", "03-1111-1111", "pharmacist"],
    ]);
    const [group] = slip!.groups;
    assert.equal(slip!.groups.length, 1);
    assert.deepEqual(
      group!.medications.map(({ name, amount }) => [name, amount]),
      [
        ["テスト錠", "多め錠"],
        ["テスト散", "1.5g"],
      ],
    );
    assert.deepEqual(show(group!.medications[0]!.notes), [
      ["一般名", "【般】テスト錠", null],
      ["補足", "粉砕", null],
      ["注意", "お酒を控える", null],
    ]);
    assert.deepEqual([group!.dosageForm, group!.usage, group!.quantity], ["internal", ["【分３】", "一包化"], "7日分"]);
    assert.deepEqual(show(group!.notes), [["注意", "眠くなる", null]]);
    assert.deepEqual(show(slip!.notes), [
      [null, "後の版の項目", "note"],
      ["手帳のメモ", "飲みにくい", "note"],
      ["入力日", "2020-04-01", null],
      ["かかりつけ薬剤師", "薬剤師 次郎", "pharmacist"],
      ["勤務先の薬局", "見本薬局", "pharmacy"],
      ["連絡先", "03-2222-2222", "pharmacist"],
      ["担当の開始日", "2020-04-01", null],
      ["備考", "備考の文", "note"],
      [null, "999,新しい,行", "note"],
    ]);
  });

  it("writes the doctor on each group when there are several", () => {
    const [slip] = layOutSlips(encode(SEVERAL_DOCTORS));
    assert.deepEqual(show(slip!.prescriber), [["医療機関", "医療法人 見本病院", "hospital"]]);
    assert.deepEqual(
      slip!.groups.map(({ medications, notes }) => [medications.length, notes[0]!.text]),
      [
        [2, "見本 次郎"],
        [1, "見本 次郎"],
        [1, "見本 次郎"],
        [1, "見本 次郎"],
        [1, "見本 四郎"],
      ],
    );
  });

  it("makes one slip for each record, and never mixes dates that use the same RP number", () => {
    const payload = encode(TWO_DATES);
    const [newer, older, otc] = layOutSlips(payload);
    assert.deepEqual([newer!.date, older!.date, otc!.date], ["2026-04-15", "2026-04-08", null]);
    assert.deepEqual(
      newer!.groups[0]!.medications.map(({ name }) => name),
      ["ミホン錠30mg"],
    );
    assert.deepEqual(
      older!.groups[0]!.medications.map(({ name }) => name),
      ["ミホンCR錠15mg"],
    );
    assert.deepEqual(show(older!.notes.filter(({ label }) => label === "患者などの記入")), [
      ["患者などの記入", "飲んだ後に頭が重かった", "note"],
    ]);
    const [painkiller, cold] = otc!.groups.map(({ medications }) => medications[0]!);
    assert.deepEqual(cold, { name: "見本かぜ薬", amount: null, notes: [] });
    assert.deepEqual(show(painkiller!.notes), [
      ["服用の開始日", "2026-04-01", null],
      ["服用の終了日", "2026-04-03", null],
      ["成分", "見本成分", null],
    ]);
    const single = parse(payload).records.flatMap((record) => layOutSlips(record.payload));
    assert.deepEqual(single, [newer, older, otc]);
  });

  it("keeps over-the-counter medicines apart even when they have no number", () => {
    const [slip] = layOutSlips(encode([VERSION, "3,見本薬A,,,2,,", "3,見本薬B,,,2,,"]));
    assert.deepEqual(
      slip!.groups.map(({ medications }) => medications.map(({ name }) => name)),
      [["見本薬A"], ["見本薬B"]],
    );
  });

  it("does not call a hospital a pharmacy", () => {
    const [slip] = layOutSlips(encode([VERSION, PATIENT, "5,20260401,1", "11,見本病院,13,1,1234567,,,,1"]));
    assert.deepEqual(show(slip!.dispenser), [["医療機関", "見本病院", "hospital"]]);
  });

  it("keeps second directions, and never mixes their quantity with the first", () => {
    const first = "301,1,朝,7,日分,1,1,,1";
    const [slip] = layOutSlips(encode([VERSION, "5,20260401,1", "201,1,A,1,錠", first, "301,1,夜,14,日分,3,1,,1"]));
    const [group] = slip!.groups;
    assert.deepEqual([group!.dosageForm, group!.usage, group!.quantity], ["internal", ["朝", "夜"], "7日分"]);
    assert.deepEqual(show(group!.notes), [["数量", "14日分", null]]);
  });

  it("keeps every doctor, and a date that cannot be read", () => {
    const doctors = ["55,医師A,,1", "201,1,A,1,錠", "55,医師B,,1", "201,1,B,1,錠", "55,医師C,,1"];
    const [slip] = layOutSlips(encode([VERSION, "5,2026ABCD,1", ...doctors]));
    assert.deepEqual(show(slip!.groups[0]!.notes), [
      ["処方医", "医師A", "doctor"],
      ["処方医", "医師B", "doctor"],
    ]);
    assert.deepEqual(show(slip!.prescriber), [["処方医", "医師C", "doctor"]]);
    assert.deepEqual([slip!.date, show(slip!.notes)], [null, [["日付", "2026ABCD", null]]]);

    const [late] = layOutSlips(encode([VERSION, "5,20260401,1", "201,1,A,1,錠", "55,医師A,,1", "201,2,B,1,錠"]));
    assert.deepEqual(late!.prescriber, []);
    assert.deepEqual(
      late!.groups.map(({ notes }) => notes.length),
      [0, 1],
    );
  });

  it("refuses one part of a divided set", () => {
    assert.throws(() => layOutSlips(divide(simple(), [6])[0]!), { code: "split_payload" });
  });
});
