# データを作る（実験的な機能）

[English](encoding.md) | 日本語

`jahis-techo-codec/experimental` は、JAHIS TC のデータを作る。たとえば、アプリの手帳を薬局に渡すときに使う。

> [!WARNING]
>
> **実験的な機能である。** MAJOR の版を上げずに、MINOR の版で変わるか、なくなることがある。使うなら、版を 1 つに固定する。できたデータは、このライブラリだけで確かめていて、薬局や病院のシステムでは確かめていない。読み取る側のシステムで試し、人が元の内容と見比べる。

## 例

```ts
import { divide, encode } from "jahis-techo-codec/experimental";

const payload = encode({
  direction: "patient_to_provider",
  patient: { name: "見本 太郎", sex: "male", birthDate: "1980-01-01" },
  histories: [{ type: "allergy", text: "乳製品" }],
  visits: [
    {
      date: "2026-04-01",
      author: "medical_staff",
      dispenser: { name: "見本薬局" },
      prescriber: { name: "見本病院" },
      prescriptions: [
        {
          medications: [{ name: "見本錠", doseAmount: "3", unit: "錠" }],
          usage: { text: "毎食後", dosageForm: "internal", count: 7 },
        },
      ],
    },
  ],
});

// 1 つの QR コードに入るのは、誤り訂正レベル L で 2,953 バイト、M で 2,331 バイトまで。小さいほうが読み取りやすい。
const parts = divide(payload, { id: "20260401123456", maxBytes: 1000 });
```

## 入力

入力は普通のオブジェクトである。型を公開しているので、エディターが名前を補い、値の意味も見せる。

| 型 | 内容 | 主な項目 |
| --- | --- | --- |
| `NotebookInput` | 1 つのデータの全体 | `direction`、`patient`、`histories`、`otc`、`memos`、`visits`、`familyPharmacists` |
| `PatientInput` | 患者 | `name`、`sex`、`birthDate`、`kana`、`address`、`phone`、`bloodType`、`weight` |
| `HistoryInput` | アレルギー、副作用、病歴 | `type`、`text` |
| `OtcInput`、`IngredientInput` | 市販薬と、その成分 | `name`、`takenFrom`、`takenUntil`、`janCode`、`ingredients` |
| `MemoInput` | 手帳のメモ | `text`、`enteredOn` |
| `VisitInput` | 1 回の受診 | `date`、`dispenser`、`pharmacist`、`prescriber`、`prescriptions`、`cautions`、`information`、`leftovers`、`remarks`、`patientNotes` |
| `DispenserInput`、`PrescriberInput` | 薬局か医療機関 | `name`、`prefecture`、`feeTable`、`code` |
| `PrescriptionInput` | 用法が同じ薬のまとまり | `doctor`、`medications`、`usage`、`usageSupplements`、`cautions` |
| `MedicationInput` | 1 つの薬 | `name`、`doseAmount`、`unit`、`code`、`genericName`、`genericCode`、`supplements`、`cautions` |
| `UsageInput` | 用法 | `text`、`dosageForm`、`count`、`code` |
| `FamilyPharmacistInput` | かかりつけ薬剤師 | `name`、`pharmacy`、`contact`、`from`、`until` |

ほとんどのものに、書いた人を表す `author` も付けられる。番号、コードの種別、数量の単位は自動で書くので、入力にはない。

## 古い版しか知らないシステムに渡す

`encode()` は、最も新しい版の `JAHISTC08` で書く。古い版のために作られたシステムでも、読めることがある。版が変わっても足されるだけで、前からある項目の位置は変わらないためである。ただし、新しいデータをどう扱うかは仕様書に決まりがなく、断るシステムもありうる。詳しくは[仕様への対応](specification.ja.md#版の間の互換性)に書く。

そのようなシステムには、相手が知っている版を 3 から 8 で選ぶ。

```ts
const older = encode(input, { version: 7 });
```

| 値                                                     | 必要な版 |
| ------------------------------------------------------ | -------- |
| `familyPharmacists`                                    | 4 以上   |
| `leftovers`                                            | 7 以上   |
| `genericName`、`genericCode`、`janCode`、`ingredients` | 8        |

選んだ版で書けない値が入力にあれば、`encode()` は場所を付けて `unsupported_version` を投げる。何が抜けるかを人に見せ、了解を得たときだけ除く。8 より前の版では、患者からのデータにも `doseAmount` と `unit` が要る。1 と 2 は書けない。患者からのデータも、書いた人の項目もない版だからである。

## QR コードを描く

描く機能はない。`encode()` と `divide()` は、書き込むバイト列を、必ず Shift_JIS の `Uint8Array` で返す。**QR コードを作るものには、文字列ではなく、バイト列のまま渡す。** 文字列を渡すと、多くは UTF-8 で書くので、読み取ったシステムで名前が化ける。

[zxing-wasm](https://github.com/Sec-ant/zxing-wasm) を使う例:

```ts
import { writeBarcode } from "zxing-wasm/writer";

// 何も指定しないと、バイト列に ECI が付く。"eci=-1" で外す。
const options = { format: "QRCode", options: "ecLevel=M,eci=-1" } as const;
const images = await Promise.all(parts.map((part) => writeBarcode(part, options)));
```

- **ECI を付けない。** ECI は、文字コードを知らせる QR コードの印である。仕様書に記述がなく、読めないリーダーもある。
- 1 つの部分を 1 つの QR コードにし、すべてを見せる。読み取る順番は問わない。
- `divide()` が受け取るのは、Shift_JIS のデータだけである。UTF-8 や文字列として読んだ `payload` を渡さない。
- できた QR コードを、バイト列を返すもので読み取り、元の部分と比べて確かめる。このライブラリのテストは zxing-wasm でこれを行うが、薬局のシステムでは確かめていない。

## 自動で行うこと

```mermaid
flowchart LR
    input[NotebookInput] --> check[値と組み合わせを<br>調べる]
    check --> order[番号を付け、<br>順番に並べる]
    order --> bytes[Shift_JIS で書く]
    bytes --> payload[データ]
    payload -->|大きすぎる| divide[divide]
    check & bytes -.->|書けない| error[JahisTcEncodeError]
```

- 処方と市販薬に番号を付け、すべてのレコードを決まった順に並べる。受診は新しいものを先にする。
- 剤形から決まる単位と数量を書く。
- 必須のものがあるかを調べる。仕様書のとおり、患者からのデータより、医療機関と薬局からのデータのほうが、必須のものが多い。
- すべての値の長さを、バイト数で調べる。

値を縮めたり、省いたりはしない。変えるのは文の形だけである。半角のカンマは、仕様書の決まりのとおり全角にする。前後の空白は除き、分かれた濁点などは 1 文字にまとめる。

## 使える文字

仕様書のとおり、JIS X 0201 と JIS X 0208-1983 の文字だけを書ける。`髙`、`①`、`凜`、`福`（U+FA1B）のような異体字、絵文字などは入っていない。ほかのシステムでは、違う文字に見えることがある。

何も指定しなければ、このような文字はエラーになる。別の書き方を人が選ぶためである。患者の氏名では、仕様書は全体をカナで書くように勧めている。`encode(input, { unsupportedCharacters: "replace" })` とすると、1 文字ずつ `■` に置き換える。

改行などの制御文字は、必ずエラーになる。誰も頼んでいないレコードができてしまうためである。

## エラー

`encode()` と `divide()` は、`JahisTcEncodeError` を投げる。`path` は、`visits[0].prescriptions[1].usage.count` のように場所を表す。エラーの文に値は入らない。

| コード                  | 意味                                                    |
| ----------------------- | ------------------------------------------------------- |
| `missing_value`         | 必須のものがない                                        |
| `invalid_value`         | 存在しない日付のように、値の形が正しくない              |
| `conflicting_value`     | 値の組み合わせが合わない                                |
| `unsupported_character` | 書けない文字がある                                      |
| `unsupported_version`   | `version` で選んだ版に、値を書く場所がない              |
| `too_long`              | 値が形式の上限より長いか、1 行が分割した 1 つに入らない |

`divide()` は、渡されたものが JAHIS TC の全体のデータでなければ、`JahisTcError` を投げる。

## できないこと

- 書ける版は `JAHISTC03` から `JAHISTC08` までである。古い版のためのシステムでは確かめていない。
- `parse()` の結果は、そのままでは渡せない。都道府県のように、形式には必須でも `parse()` が返さないものがあるためである。原文をそのまま残したいときは、作り直さず、`payload` を保存する。
- `decoction` と `hot_water` は、必ず日数で数える。仕様書では、回数で数えることもできる。
- 仕様書では、QR コードのときに終わりの印（EOF、`0x1A`）を省けるので、書かない。ファイルに保存するときは、自分で足す。
- 日付は西暦で書く。
