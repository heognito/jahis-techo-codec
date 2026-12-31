import assert from "node:assert/strict";
import { describe as suite, it } from "node:test";
import { describe } from "../src/index.ts";
import { divide, encode, PHARMACY, SEVERAL_DOCTORS, simple, TWO_DATES, VERSION } from "./data.ts";

suite("describe", () => {
  it("adds headings, and keeps unknown lines, fields and codes", () => {
    const lines = [
      VERSION,
      "1,見本 太郎,1,S550101,000-0000,見本市 1-2,03-0000-0000,見本 花子,Ａ＋,50.5,ﾐﾎﾝ ﾀﾛｳ",
      "2,1,乳製品,2",
      "2,constructor,謎,1",
      "5,20260231,1",
      `${PHARMACY},後の項目`,
      "201,1,ﾃｽﾄ錠,3,錠,4,1234567F1234,1,【般】テスト錠,1,",
      "301,1,【分３】,7,日分,1,1,,1",
      "999,新しい,行,1",
      "constructor,<b>x</b>",
    ];
    const { sections, text } = describe(encode(lines));
    assert.equal(text, lines.map((line) => `${line}\r\n`).join(""), "katakana is not changed here");
    const shown = sections.map(({ recordNumber, title, items }) => [
      recordNumber,
      title,
      items.map((item) => [item.index, item.label, item.date ?? item.text]),
    ]);
    assert.deepEqual(shown, [
      [
        null,
        "データの版",
        [
          [0, "版", "JAHISTC08"],
          [1, "出力区分", "医療機関・薬局から患者へ"],
        ],
      ],
      [
        "1",
        "患者",
        [
          [1, "氏名", "見本 太郎"],
          [2, "性別", "男"],
          [3, "生年月日", "1980-01-01"],
          [4, "郵便番号", "000-0000"],
          [5, "住所", "見本市 1-2"],
          [6, "電話番号", "03-0000-0000"],
          [7, "緊急連絡先", "見本 花子"],
          [8, "血液型", "Ａ＋"],
          [9, "体重（kg）", "50.5"],
          [10, "氏名（カナ）", "ミホン タロウ"],
        ],
      ],
      [
        "2",
        "患者の特記",
        [
          [1, "種別", "アレルギー歴"],
          [2, "内容", "乳製品"],
          [3, "作成者", "患者等"],
        ],
      ],
      [
        "2",
        "患者の特記",
        [
          [1, "種別", "constructor"],
          [2, "内容", "謎"],
        ],
      ],
      ["5", "調剤などの日", [[1, "日付", "20260231"]]],
      [
        "11",
        "調剤した薬局・医療機関",
        [
          [1, "名称", "株式会社 見本薬局 駅前店"],
          [2, "都道府県", "東京"],
          [3, "点数表", "調剤"],
          [4, "コード", "1234567"],
          [9, null, "後の項目"],
        ],
      ],
      [
        "201",
        "薬",
        [
          [1, "RP 番号", "1"],
          [2, "薬品名", "テスト錠"],
          [3, "用量", "3"],
          [4, "単位", "錠"],
          [5, "コードの種別", "YJ コード"],
          [6, "薬品コード", "1234567F1234"],
          [8, "一般名", "【般】テスト錠"],
        ],
      ],
      [
        "301",
        "用法",
        [
          [1, "RP 番号", "1"],
          [2, "用法", "【分３】"],
          [3, "調剤数量", "7"],
          [4, "調剤単位", "日分"],
          [5, "剤形", "内服"],
        ],
      ],
      ["999", null, [[0, null, "999,新しい,行,1"]]],
      ["constructor", null, [[0, null, "constructor,<b>x</b>"]]],
    ]);
  });

  it("knows every line and field of data that follows the specification", () => {
    for (const payload of [encode(SEVERAL_DOCTORS), encode(TWO_DATES), ...divide(simple(), [6])]) {
      for (const { title, items } of describe(payload).sections) {
        assert.ok(title);
        for (const { label } of items) assert.ok(label);
      }
    }
  });
});
