# 使い方

[English](usage.md) | 日本語

型と説明はパッケージに入っているので、エディターでも見られる。結果はすべて、JSON に直せる普通のオブジェクトである。`payload` だけは、バイト列を渡すと `Uint8Array` になる。

## データを用意する

| 手元にあるもの                              | 渡し方                                |
| ------------------------------------------- | ------------------------------------- |
| QR コードのバイト列か、Shift_JIS のファイル | `parse(bytes)`                        |
| ほかのプログラムが UTF-8 に変換したバイト列 | `parse(bytes, { encoding: "utf-8" })` |
| 正しく変換された文字列                      | `parse(text)`                         |

`describe()`、`layOutSlips()`、`getSplitPart()`、`groupParts()`、`joinParts()` も同じである。`isJahisTc()` はバイト列か文字列を受け取り、文字コードの指定は要らない。

- **QR コードでは、元のバイト列を使う。** 文字列しか返さない読み取り方では、文字がすでに壊れていることがある。変換し直しても元に戻らない。
- **文字コードは自動で見分けない。** UTF-8 を Shift_JIS として読んだり、その逆をしたりすると、名前が化ける。`unreadable_text` の警告が付くことが多いが、必ずではない。
- **記録の `payload` は、渡したものと同じ形になる。** Shift_JIS、UTF-8、文字列のどれかである。もう一度読むときに要るので、文字コードも一緒に保存する。
- UTF-8 と文字列の先頭にある BOM は読み飛ばす。`utf-8` を指定しないと、BOM の付いたバイト列は `not_jahis_tc` になる。

ブラウザで [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) を使う例:

```ts
import { readBarcodes } from "zxing-wasm/reader";
import { isJahisTc } from "jahis-techo-codec";

const codes = await readBarcodes(imageFile, { formats: ["QRCode"] });
const payloads = codes.map(({ bytes }) => bytes).filter(isJahisTc);
```

Node.js でファイルから読む例:

```ts
import { readFile } from "node:fs/promises";

const payload = await readFile("notebook.csv"); // Buffer は Uint8Array でもある。
```

データの大きさに上限はない。誰からでもデータを受け取るなら、渡す前に大きさを制限する。上限があるのは、繰り返しだけである。患者についての行は記録ごとに繰り返すので、細工したデータではメモリーを使い切るおそれがある。繰り返しが約 16 MB を超えるデータは `too_complex` になる。実際の手帳が近づく量ではない。

## 記録を読む

```ts
import { parse } from "jahis-techo-codec";

const { version, patient, records } = parse(payload);
```

1 つのデータに、複数の日付が入ることがある。日付ごとに、`visit` の記録を 1 件作る。市販薬は、全部をまとめて `self_purchase` の記録 1 件にする。

| 値                         | 意味                                                              |
| -------------------------- | ----------------------------------------------------------------- |
| `dispensedOn`、`visitedOn` | どちらか 1 つだけが入る。薬局は調剤した日、病院は処方した日を書く |
| `hospital`、`pharmacy`     | 病院が薬を渡したときは、`pharmacy` が `null` になる               |
| `medications[].doseAmount` | 10 進の文字列。意味は、下のとおり剤形ごとに違う                   |
| `medications[].usage`      | 用法の文。元の項目ごとに 1 要素とする。内容は解釈しない           |
| `medications[].count`      | 日数。`as_needed` では回数                                        |
| `medications[].code`       | 薬品コードと、その種別（`receipt`、`mhlw`、`yj`、`hot`）          |
| `remarks[]`                | 医師、注意、残薬などの文と、それが関わる薬                        |
| `payload`                  | この記録だけのデータ。同じ指定でもう一度読むと、同じ記録になる    |

`doseAmount` の意味は、仕様書のとおりとする。

| `dosageForm`                                                   | `doseAmount` が表す量 |
| -------------------------------------------------------------- | --------------------- |
| `internal`、`decoction`、`hot_water`                           | 1 日量                |
| `as_needed`                                                    | 1 回量                |
| `internal_drops`、`injection`、`external`、`material`、`other` | 全量                  |

計算に使うときは、`Number()` で直さない。`0.1` のような量がずれないように、10 進か整数で計算する。

## 分割されたデータをつなぐ

大きなデータは、2 つの方法で分割される。両方が同時に使われることもある。

1. **QR コードの連結**は、QR コードの機能である。読み取るソフトウェアがつなぐか、順番を知らせる。先に、**すべて**の QR コードのバイト列をつないでおく。終わりの方が足りないと、後からは気づけず、薬が抜ける。
2. **JAHIS の分割**は、データの中に書かれている。このライブラリが扱う。

読み取ったものを、すべて `groupParts()` に渡す。順番は問わない。組ごとに分け、揃った組をつないで返す。

```ts
import { groupParts, parse } from "jahis-techo-codec";

for (const { payload, problem, missing, total } of groupParts(payloads)) {
  if (payload) show(parse(payload));
  else if (problem === "incomplete") ask(`${total} 枚のうち、${missing.join("、")} 枚目も読み取ってください。`);
  else ask("1 枚の紙にある QR コードを、読み取り直してください。");
}
```

| `problem` | 意味 | すること |
| --- | --- | --- |
| `null` | `payload` に、揃ったデータが入っている。つないだものか、初めから分割されていないもの | 読む |
| `incomplete` | `missing` の番号のものが渡されていない | その番号の QR コードも読み、全部をもう一度渡す |
| `conflicting` | ID、個数、番号が同じで、中身の違うものがある。2 つの組が混ざっていて、どれとどれが同じ組か分からない | 1 枚の紙の QR コードだけで、やり直す |
| `invalid` | 番号か個数が壊れている | 読み取り直す。変わらなければ、データが誤っている |

- 同じものを 2 回読み取っても、1 つと数える。
- 組は、ID と分割した個数で見分ける。ID が薬局の間で重ならないとは、仕様書に書かれていない。ID と個数が同じ 2 つの組で、同じ番号が 1 つも重ならなければ、1 つの組に見える。いつものとおり、結果を人に見せて確かめる。

すべてが 1 つの組だと分かっているときは、`joinParts()` でつなげる。つなげなければエラーになる。`getSplitPart()` は、1 つのデータの位置を `{ id: "12345678901234", total: 3, number: 1 }` のように返す。分割されていなければ `null` を返す。データが壊れていれば、`total` と `number` は `NaN` や範囲の外の数になる。

薬と用法が離れているかもしれないので、`parse()` は、分割された 1 つだけを渡すと断る。

## 原文を見せる

`describe()` は、すべての行を見出し付きで返す。アレルギー歴のように、`parse()` の結果に入らないものも含む。

```ts
import { describe } from "jahis-techo-codec";

for (const { title, items } of describe(payload).sections) {
  console.log(title ?? "その他");
  for (const { label, text, date } of items) console.log(" ", label ?? "その他", date ?? text);
}
```

見出しとコードの意味は、データと同じく日本語である。ほかの言語で見せるときは、`recordNumber` と `index` から、自分で用意した見出しを選ぶ。

`layOutSlips()` は、記録ごとに、薬局が紙の手帳に貼るシールの形に並べる。項目には `personal` の種類が付いているので、隠すものを選べる。

```ts
import { layOutSlips } from "jahis-techo-codec";

const hidden = new Set(["name", "birth_date", "address", "phone", "note"]);
for (const slip of layOutSlips(payload)) {
  for (const { label, text, personal } of slip.patient) {
    console.log(label, personal && hidden.has(personal) ? "■■■" : text);
  }
}
```

`null` は、その項目だけでは個人情報にならないことを表す。それでも、薬の一覧からは、その人について多くのことが分かる。

## 警告

値が壊れていても、読み取りは止めない。値を `null` にし、何が起きたかを `record.warnings` に入れる。

| コード | 意味 | すること |
| --- | --- | --- |
| `newer_version` | 版が `LATEST_SUPPORTED_VERSION` より新しい | このライブラリの更新を探す |
| `unreadable_text` | 文字コードに合わないバイトか、前に失われた文字がある。`U+FFFD` になる | 文字コードを確かめるか、人に文字を直してもらう |
| `invalid_value` | 日付、量、日数などのどれかが読めなかった | 人に入れてもらう |
| `missing_dosage_form` | 分かる剤形がないので、`internal` とみなした | 人に選んでもらう |
| `missing_unit` | 単位のない薬がある | 人に入れてもらう |
| `unmapped_data` | アレルギー歴や、同じ薬への 2 つ目の用法のように、結果に入らない行がある | `describe()` で原文を見せる |

患者の情報はどの記録にも属さない。そのため、患者の値が読めないときは、警告なしで `null` にする。

## エラー

まったく読めないデータのときだけ、エラーになる。必ず `JahisTcError` で、次のコードのどれかを持つ。`TypeError` は、呼び出し方の間違いを表す。知らない文字コード、文字列への文字コードの指定、バイト列でも文字列でもない値が当たる。

| コード             | 投げる関数                 | 意味                                         |
| ------------------ | -------------------------- | -------------------------------------------- |
| `not_jahis_tc`     | `isJahisTc()` 以外のすべて | 別の種類のデータである                       |
| `split_payload`    | `parse()`、`layOutSlips()` | 分割されたデータの 1 つである。先につなぐ    |
| `too_complex`      | `parse()`、`layOutSlips()` | 結果の中で、同じ内容の繰り返しが多すぎる     |
| `invalid_part`     | `joinParts()`              | 分割されたデータではないか、番号が壊れている |
| `mixed_parts`      | `joinParts()`              | 別の組のデータが混ざっている                 |
| `incomplete_parts` | `joinParts()`              | 足りないものがある                           |

```ts
import { JahisTcError, parse } from "jahis-techo-codec";

try {
  parse(payload);
} catch (error) {
  if (error instanceof JahisTcError && error.code === "split_payload") askForTheOtherCodes();
  else throw error;
}
```

警告とエラーのコードは、マイナー版で増えることがある。知らないコードを受け取ったときの処理も書いておく。

## 安全に使うために

- 保存したり、飲む時刻を知らせたりする前に、結果を人に見せ、紙と見比べてもらう。
- 文はすべて、QR コードを作った人が書いたものである。HTML に入れる前にエスケープし、SQL ではプレースホルダーを使う。
- 元のデータと結果を、ログに書かない。
