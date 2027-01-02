# Architecture

English | [日本語](architecture.ja.md)

## Overview

The library is a set of pure functions. They take bytes or text, return new objects, and keep no state. Applications do everything before and after that.

```mermaid
flowchart LR
    qr[QR code] --> reader[QR reader]
    reader -->|bytes or text| lib[jahis-techo-codec]
    lib -->|objects and warnings| review[Review by a person]
    review --> store[Storage and use]

    subgraph app[Your application]
        reader
        review
        store
    end
```

## Modules

An arrow means "imports". Arrows only go down, so facts about the format never depend on the shape of a result.

```mermaid
flowchart TB
    index[index.ts<br>public API]
    parse[parse/<br>records]
    describe[describe.ts<br>headings]
    slip[slip.ts<br>stickers]
    segments[segments.ts<br>one record each]
    split[split.ts<br>divided data]
    version[version.ts<br>signature]
    values[values.ts<br>dates and amounts]
    limits[limits.ts<br>repetition]
    lines[lines.ts<br>bytes and lines]
    input[input.ts<br>encoding]
    spec[spec/<br>layouts and codes]

    index --> parse & describe & slip
    parse & slip --> segments
    segments --> limits
    segments --> split
    describe & split --> version
    parse & describe & slip --> values
    version & values --> lines & spec
    lines --> input
```

`experimental/` creates data and is a second entry point. It uses `spec/`, `input.ts`, `lines.ts`, `values.ts`, `version.ts` and `split.ts`, and nothing else imports it.

`types.ts` and `errors.ts` are used everywhere and are left out here, as are direct imports that skip a level.

| Module | Responsibility |
| --- | --- |
| `spec/` | Facts from the specification: the fields of each record, and the meaning of codes |
| `input.ts` | Accepts bytes or a string, keeps the encoding with the bytes, and decodes text |
| `lines.ts` | Splits bytes into lines and fields, and joins lines without changing their bytes |
| `values.ts` | Reads a single field as text, date, amount or count, and reports what cannot be read |
| `version.ts` | Recognizes the data and its version |
| `split.ts` | Finds, groups and joins the parts of divided data |
| `segments.ts` | Divides a payload into records. `parse()` and `layOutSlips()` share it, so they always agree |
| `limits.ts` | Stops data whose result would repeat the same content too often |
| `parse/` | Creates the records: `visit.ts` for visits, `self-purchase.ts` for over-the-counter medicines |
| `describe.ts` | Adds headings to every line |
| `slip.ts` | Arranges a record like a sticker, with one handler for each record type |
| `experimental/` | Creates data: `encode.ts` orders and checks records, `writer.ts` checks and writes single lines, `divide.ts` divides |

## Reading a payload

```mermaid
sequenceDiagram
    participant App as Application
    participant Parse as parse()
    participant Segments as segmentPayload()
    participant Reader as ValueReader

    App->>Parse: bytes or text
    Parse->>Segments: bytes or text
    alt not JAHIS TC, or one part of a set
        Segments-->>App: JahisTcError
    else complete
        Segments-->>Parse: lines of each record
        loop each record
            Parse->>Reader: field
            Reader-->>Parse: value, or null and a warning
        end
        Parse-->>App: Notebook
    end
```

## Dividing into records

Lines about the patient belong to every record. Each record gets a copy of them in its `payload`, so that it can be read, stored and deleted without the others.

```mermaid
flowchart LR
    subgraph payload[One payload]
        version[Version]
        shared[Patient, history, memos,<br>family pharmacist]
        otc[Over-the-counter medicines]
        first[Date A and its lines]
        second[Date B and its lines]
    end
    version & shared --> visitA & visitB & purchase
    first --> visitA[visit A]
    second --> visitB[visit B]
    otc --> purchase[self_purchase]
```

## Results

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

## Extending

- **A new record or field**: add it to `RECORDS` in `spec/records.ts`. Positions are calculated from the order. `describe()` then shows it with a heading. To put it in the other results, change `parse/` and add a handler in `slip.ts`.
- **A new code**: add it to its table in `spec/codes.ts`.
- **A new result**, such as an export to another format: add a module next to `describe.ts`. Start from `segmentPayload()` if it is about records.
- **Another format**, such as the QR code on prescriptions: this belongs in a separate package. The formats have different records and rules.

## Security

Payloads come from strangers. The measures are:

| Threat | Measure |
| --- | --- |
| Crash by broken data | Only `JahisTcError` is thrown. Tests feed randomly broken data to all functions |
| Slow processing by crafted data | Lines are grouped once, and all regular expressions take linear time. A test measures it |
| Small data with a huge result | `too_complex` limits how often shared lines are repeated |
| Codes such as `constructor` or `__proto__` | Codes are looked up in a `Map`, not in an object |
| Text that creates extra records when data is written | Control characters are errors, and commas become full-width |
| Personal information in logs | Error messages are fixed texts, and nothing is logged |
| Wrong medical information | Nothing is guessed. Assumptions and unreadable values are reported as warnings |
| Attack through dependencies | There are none at runtime. Development tools have exact versions and run no install scripts in CI |

The size of the input is up to the application, because only it knows where the data comes from.
