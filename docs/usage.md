# Usage

English | [日本語](usage.ja.md)

Types and comments are included in the package, so an editor shows them as well. All results are plain objects that can be converted to JSON, except for `payload`, which is a `Uint8Array` when you pass bytes.

## Preparing the data

| What you have                                  | How to pass it                        |
| ---------------------------------------------- | ------------------------------------- |
| The bytes of a QR code, or a file in Shift_JIS | `parse(bytes)`                        |
| Bytes that another program converted to UTF-8  | `parse(bytes, { encoding: "utf-8" })` |
| A string that was decoded correctly            | `parse(text)`                         |

`describe()`, `layOutSlips()`, `getSplitPart()`, `groupParts()` and `joinParts()` work in the same way. `isJahisTc()` takes bytes or a string and needs no encoding.

- **For QR codes, use the original bytes.** If a reader returns only a string, the text may already be broken, and converting it again does not repair it.
- **The encoding is not detected.** UTF-8 that is read as Shift_JIS, or the other way round, gives wrong names. There is often an `unreadable_text` warning, but not always.
- **The payload of a record has the form that you passed**: Shift_JIS, UTF-8 or a string. Store the encoding with it, because you need it to read the record again.
- A byte order mark at the start of UTF-8 or of a string is skipped. Without the `utf-8` option, such bytes cause `not_jahis_tc`.

With [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) in a browser:

```ts
import { readBarcodes } from "zxing-wasm/reader";
import { isJahisTc } from "jahis-techo-codec";

const codes = await readBarcodes(imageFile, { formats: ["QRCode"] });
const payloads = codes.map(({ bytes }) => bytes).filter(isJahisTc);
```

From a file in Node.js:

```ts
import { readFile } from "node:fs/promises";

const payload = await readFile("notebook.csv"); // A Buffer is a Uint8Array.
```

The library has no limit for the size of the data. If anyone can send you data, limit its size before you call it. There is only a limit for repetition: each record repeats the lines about the patient, so crafted data could use up the memory. Data that would repeat more than about 16 MB causes `too_complex`. A real notebook does not come near it.

## Reading records

```ts
import { parse } from "jahis-techo-codec";

const { version, patient, records } = parse(payload);
```

One payload can hold several dates. Each date is one record of the kind `visit`. All over-the-counter medicines together are one more record, of the kind `self_purchase`.

| Value | Meaning |
| --- | --- |
| `dispensedOn`, `visitedOn` | Only one of them is set. A pharmacy writes the date of dispensing, and a hospital the date of prescription |
| `hospital`, `pharmacy` | `pharmacy` is `null` when the hospital dispensed the medicine itself |
| `medications[].doseAmount` | A decimal string. What it means depends on the dosage form, see below |
| `medications[].usage` | Directions as free text, one element per field. They are not interpreted |
| `medications[].count` | Days, or the number of doses for `as_needed` |
| `medications[].code` | The drug code and its system: `receipt`, `mhlw`, `yj` or `hot` |
| `remarks[]` | Doctors, cautions, leftover medicine and other text, with the medications they are about |
| `payload` | The data of this record alone. Parsing it again with the same options gives the same record |

`doseAmount` follows the specification:

| `dosageForm`                                                   | `doseAmount` is the amount |
| -------------------------------------------------------------- | -------------------------- |
| `internal`, `decoction`, `hot_water`                           | per day                    |
| `as_needed`                                                    | per use                    |
| `internal_drops`, `injection`, `external`, `material`, `other` | in total                   |

Do not convert it with `Number()` if you calculate with it. Use a decimal or integer calculation, so that amounts such as `0.1` stay exact.

## Joining divided data

Large data can be divided in two ways, which may be used together.

1. **Structured append** is a feature of QR codes. The reader handles it, or tells you the order. Concatenate the bytes of **all** codes first. A gap at the end cannot be noticed later, and medicines would be missing.
2. **Division by JAHIS** is part of the data. This library handles it.

Pass everything that was scanned to `groupParts()`, in any order. It sorts the payloads into sets, and joins the complete ones:

```ts
import { groupParts, parse } from "jahis-techo-codec";

for (const { payload, problem, missing, total } of groupParts(payloads)) {
  if (payload) show(parse(payload));
  else if (problem === "incomplete") ask(`Scan code ${missing.join(", ")} of ${total}.`);
  else ask("Scan the codes of one sheet again.");
}
```

| `problem` | Meaning | What to do |
| --- | --- | --- |
| `null` | `payload` has the complete data. It was joined, or not divided at all | Read it |
| `incomplete` | The parts in `missing` were not passed | Ask for these codes, and call the function again with all of them |
| `conflicting` | Different payloads have the same ID, total and number. Two sets are mixed, and it is not known which parts belong together | Start again with the codes of one sheet |
| `invalid` | The number or the total is broken | Scan the code again. If it stays, the data is wrong |

- A payload that was scanned twice counts once.
- A set is recognized by its ID and its number of parts. The specification does not say that IDs are unique between pharmacies. If two sets have the same ID and total, and no number appears in both, they look like one. Show the result to a person, as always.

When you know that all payloads belong to one set, `joinParts()` joins them or throws an error. `getSplitPart()` tells the position of a single payload, such as `{ id: "12345678901234", total: 3, number: 1 }`, or `null`. Its `total` and `number` are `NaN` or out of range when the data is broken.

`parse()` refuses a single part, because a medicine could be separated from its directions.

## Showing the original

`describe()` returns every line with headings, including what `parse()` has no place for, such as allergies.

```ts
import { describe } from "jahis-techo-codec";

for (const { title, items } of describe(payload).sections) {
  console.log(title ?? "その他");
  for (const { label, text, date } of items) console.log(" ", label ?? "その他", date ?? text);
}
```

Headings and meanings are in Japanese, like the data itself. For other languages, choose your own by `recordNumber` and `index`.

`layOutSlips()` arranges each record like the sticker that a pharmacy puts in a paper notebook. Each item has a `personal` category, so that you can hide it:

```ts
import { layOutSlips } from "jahis-techo-codec";

const hidden = new Set(["name", "birth_date", "address", "phone", "note"]);
for (const slip of layOutSlips(payload)) {
  for (const { label, text, personal } of slip.patient) {
    console.log(label, personal && hidden.has(personal) ? "■■■" : text);
  }
}
```

`null` means that the item is not personal information in itself. A list of medicines can still say a lot about a person.

## Warnings

Broken values do not stop the reading. They become `null`, and `record.warnings` says what happened.

| Code | Meaning | What to do |
| --- | --- | --- |
| `newer_version` | The version is newer than `LATEST_SUPPORTED_VERSION` | Look for an update of this library |
| `unreadable_text` | Some bytes are not valid in the encoding, or were lost before. They appear as `U+FFFD` | Check the encoding, or ask the person to correct the text |
| `invalid_value` | A date, amount or count could not be read | Ask the person to fill it in |
| `missing_dosage_form` | There is no known dosage form, so `internal` was assumed | Ask the person to choose it |
| `missing_unit` | A medication has no unit | Ask the person to fill it in |
| `unmapped_data` | Some lines have no place in the result, such as allergies or second directions for the same medicine | Offer to show the original by `describe()` |

The patient belongs to no record, so values of the patient that cannot be read become `null` without a warning.

## Errors

Only data that cannot be read at all causes an error. It is always a `JahisTcError`, with one of these codes. A `TypeError` means a mistake in the calling code, such as an unknown encoding, an encoding for a string, or a value that is neither bytes nor a string.

| Code               | Thrown by                          | Meaning                                               |
| ------------------ | ---------------------------------- | ----------------------------------------------------- |
| `not_jahis_tc`     | All functions except `isJahisTc()` | The data is something else                            |
| `split_payload`    | `parse()`, `layOutSlips()`         | It is one part of a divided set. Join the parts first |
| `too_complex`      | `parse()`, `layOutSlips()`         | The result would repeat the same content too often    |
| `invalid_part`     | `joinParts()`                      | It is not a part, or its position is broken           |
| `mixed_parts`      | `joinParts()`                      | The parts belong to different sets                    |
| `incomplete_parts` | `joinParts()`                      | Some parts are missing                                |

```ts
import { JahisTcError, parse } from "jahis-techo-codec";

try {
  parse(payload);
} catch (error) {
  if (error instanceof JahisTcError && error.code === "split_payload") askForTheOtherCodes();
  else throw error;
}
```

New warning and error codes can be added in a minor version. Have a default case for codes you do not know.

## Safe use

- Show the result to a person, and let them compare it with the paper, before you store it or remind them of a dose.
- All texts come from whoever made the QR code. Escape them before you put them in HTML, and use placeholders in SQL.
- Do not write payloads or results to logs.
