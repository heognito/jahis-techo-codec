# Specification

English | [日本語](specification.ja.md)

## Source

This library was written from the following document. The names of tables in the code, such as "table 3-20", refer to it.

- **Title**: JAHIS電子版お薬手帳データフォーマット仕様書 Ver.2.6 (JAHIS技術文書 24-104, September 2024)
- **Publisher**: 一般社団法人 保健医療福祉情報システム工業会 (Japanese Association of Healthcare Information Systems Industry, JAHIS)
- **Information page**: <https://www.jahis.jp/standard/detail/id=1124>
- **PDF**: [24-104 Ver.2.6](https://www.jahis.jp/files/user/04_JAHIS%20standard/24-104_JAHIS%E9%9B%BB%E5%AD%90%E7%89%88%E3%81%8A%E8%96%AC%E6%89%8B%E5%B8%B3%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A9%E3%83%BC%E3%83%9E%E3%83%83%E3%83%88%E4%BB%95%E6%A7%98%E6%9B%B8Ver.2.6.pdf)
- **All JAHIS standards**: <https://www.jahis.jp/standard/>

In December 2026, no newer version was found. This library is not certified by JAHIS and does not claim conformance.

## Supported versions

The number in the data (`JAHISTC08`) is not the version of the document (Ver. 2.6).

| In the data | Document | Main additions | Support |
| --- | --- | --- | --- |
| `01` | Ver. 1.0 (2012) | First version | Yes |
| `02` | [Ver. 1.1](https://www.mhlw.go.jp/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/dl/01-06.pdf) (2013) | Address and other details of the patient, patient history (2), cautions (291, 391, 401) | Yes |
| `03` | [Ver. 2.0](https://www.jahis.jp/standard/detail/id=188) (2015) | Data from patients, over-the-counter medicines (3), memos (4, 601), several dates, division (911) | Yes |
| `04` | [Ver. 2.1](https://www.jahis.jp/standard/detail/id=446) (2016) | Family pharmacist (701) | Yes |
| `05` | [Ver. 2.2](https://www.jahis.jp/standard/detail/id=584) (2017) | Exchange by file | Yes |
| `06` | [Ver. 2.3](https://www.jahis.jp/files/user/04_JAHIS%20standard/19-102_JAHIS%E9%9B%BB%E5%AD%90%E7%89%88%E3%81%8A%E8%96%AC%E6%89%8B%E5%B8%B3%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A9%E3%83%BC%E3%83%9E%E3%83%83%E3%83%88%E4%BB%95%E6%A7%98%E6%9B%B8Ver.2.3.pdf) (2019) | The era Reiwa (`R`) | Yes |
| `07` | [Ver. 2.4](https://www.jahis.jp/standard/detail/id=715) (2020) | Leftover medicine (421) | Yes |
| `08` | [Ver. 2.5](https://www.jahis.jp/standard/detail/id=1058) and [Ver. 2.6](https://www.jahis.jp/standard/detail/id=1124) (2024) | Ingredients (31), serial number and JAN code in record 3, generic names in record 201 | Yes |
| `09` and up | Not known |  | Known parts, with a warning |

All versions are read in the same way, and missing fields count as empty.

## Compatibility between versions

The documents Ver. 1.1 and Ver. 2.0 to 2.6 were compared in December 2026. Ver. 1.0 could not be obtained, so `01` is based on the revision history.

- **Newer data in older systems**: records were only added, and fields only at the end of a line. No field was moved, removed or given another meaning, and from Ver. 2.0 on, no size limit was changed. A system that ignores what it does not know can read newer data.
- **There is no rule for it.** No version of the document says that a system must ignore unknown records and fields, or accept a higher number. Some systems may refuse such data. `encode()` can therefore [write an older version](encoding.md#systems-that-know-only-an-older-version).
- **Older data in newer systems**: everything that existed before is still valid.
- **A change that is not in the history**: Ver. 2.6 made the amount and the unit optional in data from patients. Its number is still `08`, so a system made for Ver. 2.5 may expect them.
- **This library** reads numbers above `08` as far as it knows them, and adds the `newer_version` warning.

## Records

"Yes" for `parse()` means that the main content has a place in the result. Addresses, phone numbers, institution codes and authors are only in `describe()`.

| Number | Content | `parse()` | `describe()` | `layOutSlips()` |
| --- | --- | --- | --- | --- |
| (none) | Version | `version` | Yes | Left out |
| 1 | Patient | `patient` | Yes | Yes |
| 2 | Allergies, side effects, medical history | No (`unmapped_data`) | Yes | Yes |
| 3 | Over-the-counter medicine | `medications` | Yes | Yes |
| 31 | Ingredient of an over-the-counter medicine | No (`unmapped_data`) | Yes | Yes |
| 4 | Memo | No (`unmapped_data`) | Yes | Yes |
| 5 | Date | `dispensedOn` or `visitedOn` | Yes | Yes |
| 11 | Pharmacy or hospital that dispensed | `pharmacy` or `hospital` | Yes | Yes |
| 15 | Pharmacist or doctor who dispensed | `remarks` | Yes | Yes |
| 51 | Hospital that prescribed | `hospital` | Yes | Yes |
| 55 | Doctor who prescribed | `remarks` | Yes | Yes |
| 201 | Medication | `medications` | Yes | Yes |
| 281 | Supplement to a medication | `usage` | Yes | Yes |
| 291 | Caution about a medication | `remarks` | Yes | Yes |
| 301 | Directions | `usage`, `count`, `dosageForm` | Yes | Yes |
| 311 | Supplement to directions | `usage` | Yes | Yes |
| 391 | Caution about a group of medications | `remarks` | Yes | Yes |
| 401 | Caution about all medications | `remarks` | Yes | Yes |
| 411 | Information from a hospital or pharmacy | `remarks` | Yes | Yes |
| 421 | Leftover medicine | `remarks` | Yes | Yes |
| 501 | Remark | `remarks` | Yes | Yes |
| 601 | Note by the patient | `remarks` | Yes | Yes |
| 701 | Family pharmacist | No (`unmapped_data`) | Yes | Yes |
| 911 | Control of division | `getSplitPart()`, `groupParts()` | Yes | Left out |
| Others | Not known | No (`unmapped_data`) | As written | As a note |

## Interpretation

The document leaves some cases open, and real data does not always follow it. This is how they are handled.

- **Date**: record 5 is the date of dispensing if the fee table of record 11 is 4 (dispensing), and the date of prescription if it is another. If there is no fee table, a record 51 means that it was a pharmacy, because only pharmacies write it.
- **Doctor**: record 55 applies to all medications until the next record 55. A medication before the first one has no doctor.
- **Records 281 and 291** have an RP number but not the medication. They are about the record 201 just before them.
- **Lines that `parse()` has no place for**: a second record 1, 11, 51 or 301 (for the same RP number), directions without a medication, a doctor without a medication, a record 281 or 291 before the first medication, and a record 51 when a hospital dispensed the medicine itself. The first record counts, and a warning (`unmapped_data`) says so. `layOutSlips()` shows their text too.
- **Missing dosage form**: `internal` is assumed, with a warning.
- **Lines before the first date** that belong to a visit, such as a medication, are not in the result of `parse()`. A warning (`unmapped_data`) says so.
- **Over-the-counter medicines** have neither a date nor a place of purchase, so these are `null`.
- **Amounts**: up to 6 digits before the decimal point and 5 after it. Zero counts as unreadable.
- **Dates**: 8 digits, or an era (`M`, `T`, `S`, `H`, `R`) and 6 digits. The end of an era is not checked.
- **Units**: abbreviations such as `Ｔ`, `Ｃ` and `ｇ` are changed to `錠`, `カプセル` and `g`.
- **Encoding**: Shift_JIS, as in the document. UTF-8 and strings are an addition of this library.
- **Text**: half-width katakana becomes full-width, except in `describe().text`. Other characters stay as written.
- **Lenient reading**: LF without CR, blank lines, surrounding spaces, a missing end-of-file mark and full-width digits in dates and amounts are accepted.

## Out of scope

- Creating data of the versions `01` and `02`. Creating `03` to `08` is [experimental](encoding.md)
- Reading images, and structured append of QR codes
- Interpreting directions such as `分３ 毎食後`
- Checking drug codes or names against a master file
- Other JAHIS formats, such as the QR code on prescriptions
