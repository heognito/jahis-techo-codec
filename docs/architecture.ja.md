# 設計

[English](architecture.md) | 日本語

## 全体

このライブラリは、純粋な関数の集まりである。バイト列か文字列を受け取り、新しいオブジェクトを返し、状態を持たない。その前と後の処理は、すべてアプリが行う。

```mermaid
flowchart LR
    qr[QR コード] --> reader[QR の読み取り]
    reader -->|バイト列か文字列| lib[jahis-techo-codec]
    lib -->|オブジェクトと警告| review[人が確かめる]
    review --> store[保存と利用]

    subgraph app[使う側のアプリ]
        reader
        review
        store
    end
```

## モジュール

矢印は import を表す。矢印は下にだけ向くので、形式についての事実が、結果の形に依存することはない。

```mermaid
flowchart TB
    index[index.ts<br>公開する API]
    parse[parse/<br>記録]
    describe[describe.ts<br>見出し]
    slip[slip.ts<br>シール]
    segments[segments.ts<br>記録ごとに分ける]
    split[split.ts<br>分割されたデータ]
    version[version.ts<br>データの見分け]
    values[values.ts<br>日付と量]
    limits[limits.ts<br>繰り返しの上限]
    lines[lines.ts<br>バイト列と行]
    input[input.ts<br>文字コード]
    spec[spec/<br>項目とコード]

    index --> parse & describe & slip
    parse & slip --> segments
    segments --> limits
    segments --> split
    describe & split --> version
    parse & describe & slip --> values
    version & values --> lines & spec
    lines --> input
```

`experimental/` はデータを作る、もう 1 つの入口である。`spec/`、`input.ts`、`lines.ts`、`values.ts`、`version.ts`、`split.ts` を使い、ほかからは import されない。

どこからでも使う `types.ts` と `errors.ts`、段を飛ばした import は、図から省いた。

| モジュール | 役割 |
| --- | --- |
| `spec/` | 仕様書にある事実。レコードごとの項目と、コードの意味 |
| `input.ts` | バイト列か文字列を受け取り、バイト列と文字コードを一緒に持つ。文字に直す |
| `lines.ts` | バイト列を行と項目に分ける。元のバイト列を変えずに、行をつなぐ |
| `values.ts` | 項目 1 つを、文、日付、量、数として読み、読めないものを知らせる |
| `version.ts` | データの種類と版を見分ける |
| `split.ts` | 分割されたデータを見つけ、組に分け、つなぐ |
| `segments.ts` | データを記録ごとに分ける。`parse()` と `layOutSlips()` が一緒に使うので、必ず一致する |
| `limits.ts` | 結果の中で同じ内容を繰り返しすぎるデータを止める |
| `parse/` | 記録を作る。`visit.ts` は受診、`self-purchase.ts` は市販薬を扱う |
| `describe.ts` | すべての行に見出しを付ける |
| `slip.ts` | 記録をシールの形に並べる。レコードの種類ごとに、処理を 1 つ持つ |
| `experimental/` | データを作る。`encode.ts` はレコードの順番と組み合わせ、`writer.ts` は 1 行ずつの検査と書き出し、`divide.ts` は分割を扱う |

## 読み取りの流れ

```mermaid
sequenceDiagram
    participant App as アプリ
    participant Parse as parse()
    participant Segments as segmentPayload()
    participant Reader as ValueReader

    App->>Parse: バイト列か文字列
    Parse->>Segments: バイト列か文字列
    alt JAHIS TC ではないか、分割された 1 つ
        Segments-->>App: JahisTcError
    else 全体が揃っている
        Segments-->>Parse: 記録ごとの行
        loop 記録ごと
            Parse->>Reader: 項目
            Reader-->>Parse: 値、または null と警告
        end
        Parse-->>App: Notebook
    end
```

## 記録に分ける

患者についての行は、すべての記録に関わる。記録ごとの `payload` に写しを入れるので、ほかの記録がなくても、読み、保存し、消せる。

```mermaid
flowchart LR
    subgraph payload[1 つのデータ]
        version[版]
        shared[患者、特記、メモ、<br>かかりつけ薬剤師]
        otc[市販薬]
        first[日付 A と、その行]
        second[日付 B と、その行]
    end
    version & shared --> visitA & visitB & purchase
    first --> visitA[visit A]
    second --> visitB[visit B]
    otc --> purchase[self_purchase]
```

## 結果の形

```mermaid
classDiagram
    class Notebook {
        version
        patient
    }
    class NotebookRecord {
        kind
        visitedOn
        dispensedOn
        hospital
        pharmacy
        warnings
        payload
    }
    class Medication {
        name
        code
        dosageForm
        doseAmount
        unit
        usage
        count
    }
    class Remark {
        kind
        medications
        text
    }
    Notebook "1" --> "*" NotebookRecord
    NotebookRecord "1" --> "*" Medication
    NotebookRecord "1" --> "*" Remark
```

## 広げ方

- **新しいレコードか項目**: `spec/records.ts` の `RECORDS` に足す。位置は並び順から計算する。これだけで、`describe()` が見出しを付けて見せる。ほかの結果にも入れるなら、`parse/` を変え、`slip.ts` に処理を足す。
- **新しいコード**: `spec/codes.ts` の表に足す。
- **新しい結果**（別の形式への書き出しなど）: `describe.ts` の隣にモジュールを足す。記録ごとの結果なら、`segmentPayload()` から始める。
- **別の形式**（処方箋の QR コードなど）: 別のパッケージにする。レコードも決まりも違うためである。

## 安全

データは、誰が作ったか分からない。次のように備える。

| 脅威 | 備え |
| --- | --- |
| 壊れたデータで止まる | 投げるのは `JahisTcError` だけとする。でたらめに壊したデータを、すべての関数に渡して試す |
| 細工したデータで時間がかかる | 行は 1 度だけまとめ、長さに比例する時間で終わる正規表現だけを使う。時間を測るテストがある |
| 小さいのに、結果が巨大になるデータ | 共通の行を繰り返す量を、`too_complex` で制限する |
| `constructor` や `__proto__` のようなコード | オブジェクトではなく `Map` で引く |
| 書き出す文が、余分なレコードを作る | 制御文字はエラーにし、カンマは全角にする |
| 個人情報がログに残る | エラーの文は決まったものだけにし、ログを書かない |
| 誤った医療の情報 | 推測しない。仮に決めた値と読めない値は、警告で知らせる |
| 依存を通した攻撃 | 実行時の依存はない。開発用の道具は版を 1 つに決め、CI ではインストール時の処理を動かさない |

入力の大きさは、アプリが制限する。データがどこから来るかを知っているのは、アプリだけだからである。
