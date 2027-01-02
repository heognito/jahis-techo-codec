# Creating data (experimental)

English | [日本語](encoding.ja.md)

`jahis-techo-codec/experimental` creates JAHIS TC data, for example to pass a notebook from an app to a pharmacy.

> [!WARNING]
>
> **Experimental.** These functions can change or disappear in a MINOR version, without a new MAJOR version. Pin the exact version if you use them. The data has been tested with this library only, not with the systems of pharmacies and hospitals. Test it with the system that will read it, and let a person compare the result with the original.

## Example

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

// One QR code holds up to 2,953 bytes with error correction level L, and 2,331 with M. Smaller codes are easier to scan.
const parts = divide(payload, { id: "20260401123456", maxBytes: 1000 });
```

## Input

The input is a plain object. Its types are exported, so an editor completes the names and shows what each value means.

| Type | Content | Main properties |
| --- | --- | --- |
| `NotebookInput` | Everything in one payload | `direction`, `patient`, `histories`, `otc`, `memos`, `visits`, `familyPharmacists` |
| `PatientInput` | The patient | `name`, `sex`, `birthDate`, `kana`, `address`, `phone`, `bloodType`, `weight` |
| `HistoryInput` | An allergy, a side effect or an illness | `type`, `text` |
| `OtcInput`, `IngredientInput` | An over-the-counter medicine and its ingredients | `name`, `takenFrom`, `takenUntil`, `janCode`, `ingredients` |
| `MemoInput` | A memo in the notebook | `text`, `enteredOn` |
| `VisitInput` | One visit | `date`, `dispenser`, `pharmacist`, `prescriber`, `prescriptions`, `cautions`, `information`, `leftovers`, `remarks`, `patientNotes` |
| `DispenserInput`, `PrescriberInput` | A pharmacy or hospital | `name`, `prefecture`, `feeTable`, `code` |
| `PrescriptionInput` | Medications with the same directions | `doctor`, `medications`, `usage`, `usageSupplements`, `cautions` |
| `MedicationInput` | One medication | `name`, `doseAmount`, `unit`, `code`, `genericName`, `genericCode`, `supplements`, `cautions` |
| `UsageInput` | The directions | `text`, `dosageForm`, `count`, `code` |
| `FamilyPharmacistInput` | The family pharmacist | `name`, `pharmacy`, `contact`, `from`, `until` |

Most parts also accept an `author`. Numbers, codes for the kind of a code, and units of a count are written for you, so they are not in the input.

## Systems that know only an older version

`encode()` writes the newest version, `JAHISTC08`. A system that was made for an older version may still read it, because versions have only added things, and fields that existed before stay at the same position. But the specification does not say how a system should treat newer data, so it may also refuse it. [Specification](specification.md#compatibility-between-versions) has the details.

For such a system, choose the version it knows, from 3 to 8:

```ts
const older = encode(input, { version: 7 });
```

| Value                                                  | Needs at least |
| ------------------------------------------------------ | -------------- |
| `familyPharmacists`                                    | 4              |
| `leftovers`                                            | 7              |
| `genericName`, `genericCode`, `janCode`, `ingredients` | 8              |

If the input has a value that the version has no place for, `encode()` throws `unsupported_version` with its path. Show the person what would be missing, and remove it only if they agree. Versions before 8 also require `doseAmount` and `unit` in data from patients. Versions 1 and 2 cannot be written, because they have neither data from patients nor authors.

## Drawing the QR code

Drawing is not part of this library. `encode()` and `divide()` always return the bytes to write, as `Uint8Array` in Shift_JIS. **Pass them to a generator as bytes, never as a string.** Most generators write a string in UTF-8, and the system that reads it would show wrong names.

With [zxing-wasm](https://github.com/Sec-ant/zxing-wasm):

```ts
import { writeBarcode } from "zxing-wasm/writer";

// "eci=-1" leaves out the ECI, which this generator adds to bytes by default.
const options = { format: "QRCode", options: "ecLevel=M,eci=-1" } as const;
const images = await Promise.all(parts.map((part) => writeBarcode(part, options)));
```

- **Leave out the ECI**, a mark in the QR code that declares the encoding. The format does not mention it, and not every reader understands it.
- One part is one QR code. Show all of them. The order in which they are scanned does not matter.
- `divide()` takes only data in Shift_JIS. Do not pass it a payload that you read as UTF-8 or as a string.
- Scan the finished code with a reader that returns bytes, and compare them with the part. The tests of this library do so with zxing-wasm, but not with the systems of pharmacies.

## What it does for you

```mermaid
flowchart LR
    input[NotebookInput] --> check[Check values<br>and combinations]
    check --> order[Number and order<br>the records]
    order --> bytes[Write Shift_JIS]
    bytes --> payload[Payload]
    payload -->|too large| divide[divide]
    check & bytes -.->|cannot be written| error[JahisTcEncodeError]
```

- Numbers prescriptions and over-the-counter medicines, and puts all records in the required order, with the newest visit first.
- Writes the units and counts that follow from the dosage form.
- Checks what is required. Data from a provider needs more than data from a patient, as in the specification.
- Checks the length of every value in bytes.

It never shortens or leaves out a value. It only changes the form of a text: a half-width comma becomes a full-width one, as the specification requires, spaces around it are removed, and combining marks, such as a separate voiced sound mark, are composed with the character before them.

## Characters

Only the characters of JIS X 0201 and JIS X 0208-1983 can be written, as the specification says. Characters such as `髙`, `①`, `凜`, variants of kanji such as `福` (U+FA1B), and emoji are not among them. Another system could show them as something else.

By default, such a character is an error, so that a person can choose another spelling. For the name of a patient, the specification recommends writing the whole name in katakana. With `encode(input, { unsupportedCharacters: "replace" })`, each of them becomes `■`.

Line breaks and other control characters are always an error, because they could create a record that nobody asked for.

## Errors

`encode()` and `divide()` throw a `JahisTcEncodeError`. Its `path` names the place, such as `visits[0].prescriptions[1].usage.count`. The message never contains the value.

| Code                    | Meaning                                                                    |
| ----------------------- | -------------------------------------------------------------------------- |
| `missing_value`         | Something required is missing                                              |
| `invalid_value`         | A value has the wrong form, such as a date that does not exist             |
| `conflicting_value`     | Values do not fit together                                                 |
| `unsupported_character` | A character cannot be written                                              |
| `unsupported_version`   | The version chosen with `version` has no place for the value               |
| `too_long`              | A value is longer than the format allows, or a line does not fit in a part |

`divide()` also throws a `JahisTcError` when its payload is not complete JAHIS TC data.

## Limits

- It writes `JAHISTC03` to `JAHISTC08`. The result has not been tested with systems made for the older ones.
- It takes its own input type, not the result of `parse()`, because `parse()` leaves out things that the format requires, such as the prefecture. To keep an original unchanged, store `payload` instead of creating it again.
- `decoction` and `hot_water` are always counted in days. The specification also allows doses.
- The mark for the end of a file (`0x1A`) is not written, because it is optional in a QR code. Add it yourself if you save the data as a file.
- Dates are written in the Western calendar.
