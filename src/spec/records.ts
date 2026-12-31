import * as codes from "./codes.ts";

/** How to show a field: as a date, or by the meaning of its code. Without it, the field is plain text. */
export type Reading = "date" | codes.CodeLabels;

/**
 * One field: a key for the code, a heading in Japanese, the size limit, and how to show it.
 * The limit is in bytes of Shift_JIS. Only the encoder enforces it, because real data sometimes exceeds it.
 */
export type Field<Key extends string = string> = readonly [
  key: Key,
  label: string,
  maxBytes: number,
  reading?: Reading,
];

/** The layout of one record type. */
export interface RecordLayout<Key extends string = string> {
  readonly number: string;
  readonly title: string;
  readonly fields: readonly Field<Key>[];
  /** Position of each field in a line. */
  readonly at: Readonly<Record<Key, number>>;
}

/**
 * Defines a record type. Positions come from the order of the fields, so an index is never written by hand.
 * @param first position of the first field. It is 1, after the record number, except on the version line
 */
function defineRecord<const Key extends string>(
  number: string,
  title: string,
  fields: readonly Field<Key>[],
  first = 1,
): RecordLayout<Key> {
  const at = Object.fromEntries(fields.map(([key], index) => [key, first + index])) as Record<Key, number>;
  return { number, title, fields, at };
}

const AUTHOR = ["author", "作成者", 1, codes.AUTHOR_LABELS] as const;
const RP = ["rp", "RP 番号", 3] as const;
const PREFECTURE = ["prefecture", "都道府県", 2, codes.PREFECTURE_LABELS] as const;
const FEE_TABLE = ["feeTable", "点数表", 1, codes.FEE_TABLE_LABELS] as const;

/** The first line (table 3-9). It has no record number. */
export const VERSION = defineRecord(
  "",
  "データの版",
  [
    ["version", "版", 9],
    ["direction", "出力区分", 1, codes.DIRECTION_LABELS],
  ],
  0,
);

/**
 * Every record type (tables 3-10 to 3-32), and the only place that knows their fields.
 * New versions of the specification have only added records, and fields at the end of a line.
 */
export const RECORDS = {
  patient: defineRecord("1", "患者", [
    ["name", "氏名", 40],
    ["sex", "性別", 1, codes.SEX_LABELS],
    ["birthDate", "生年月日", 8, "date"],
    ["postalCode", "郵便番号", 8],
    ["address", "住所", 800],
    ["phone", "電話番号", 13],
    ["emergencyContact", "緊急連絡先", 800],
    ["bloodType", "血液型", 20],
    ["weight", "体重（kg）", 7],
    ["kana", "氏名（カナ）", 40],
  ]),
  history: defineRecord("2", "患者の特記", [["type", "種別", 1, codes.HISTORY_LABELS], ["text", "内容", 120], AUTHOR]),
  otc: defineRecord("3", "市販薬", [
    ["name", "薬品名", 120],
    ["takenFrom", "服用の開始日", 8, "date"],
    ["takenUntil", "服用の終了日", 8, "date"],
    AUTHOR,
    ["serial", "市販薬の番号", 3],
    ["janCode", "JAN コード", 13],
  ]),
  otcIngredient: defineRecord("31", "市販薬の成分", [
    ["serial", "市販薬の番号", 3],
    ["name", "成分名", 256],
    ["codeType", "コードの種別", 1, codes.INGREDIENT_CODE_LABELS],
    ["code", "成分コード", 20],
    AUTHOR,
  ]),
  memo: defineRecord("4", "手帳のメモ", [["text", "内容", 400], ["enteredOn", "入力日", 8, "date"], AUTHOR]),
  // The date of dispensing for a pharmacy, and of prescription for a hospital (table 3-15).
  date: defineRecord("5", "調剤などの日", [["date", "日付", 8, "date"], AUTHOR]),
  dispenser: defineRecord("11", "調剤した薬局・医療機関", [
    ["name", "名称", 120],
    PREFECTURE,
    FEE_TABLE,
    ["code", "コード", 7],
    ["postalCode", "郵便番号", 8],
    ["address", "住所", 800],
    ["phone", "電話番号", 13],
    AUTHOR,
  ]),
  pharmacist: defineRecord("15", "調剤した薬剤師・医師", [["name", "氏名", 40], ["contact", "連絡先", 800], AUTHOR]),
  prescriber: defineRecord("51", "処方した医療機関", [
    ["name", "名称", 120],
    PREFECTURE,
    FEE_TABLE,
    ["code", "コード", 7],
    AUTHOR,
  ]),
  doctor: defineRecord("55", "処方した医師", [["name", "氏名", 40], ["department", "診療科", 80], AUTHOR]),
  medication: defineRecord("201", "薬", [
    RP,
    ["name", "薬品名", 120],
    ["doseAmount", "用量", 12],
    ["unit", "単位", 12],
    ["codeType", "コードの種別", 1, codes.MEDICATION_CODE_LABELS],
    ["code", "薬品コード", 13],
    AUTHOR,
    ["genericName", "一般名", 120],
    ["genericCodeType", "一般名コードの種別", 1, codes.GENERIC_CODE_LABELS],
    ["genericCode", "一般名コード", 12],
  ]),
  medicationSupplement: defineRecord("281", "薬の補足", [RP, ["text", "内容", 100], AUTHOR]),
  medicationCaution: defineRecord("291", "薬の注意", [RP, ["text", "内容", 400], AUTHOR]),
  usage: defineRecord("301", "用法", [
    RP,
    ["text", "用法", 100],
    ["count", "調剤数量", 3],
    ["countUnit", "調剤単位", 100],
    ["dosageForm", "剤形", 2, codes.DOSAGE_FORM_LABELS],
    ["codeType", "コードの種別", 1, codes.USAGE_CODE_LABELS],
    ["code", "用法コード", 16],
    AUTHOR,
  ]),
  usageSupplement: defineRecord("311", "用法の補足", [RP, ["text", "内容", 100], AUTHOR]),
  prescriptionCaution: defineRecord("391", "処方の注意", [RP, ["text", "内容", 400], AUTHOR]),
  caution: defineRecord("401", "服用の注意", [["text", "内容", 400], AUTHOR]),
  information: defineRecord("411", "医療機関などからの情報", [
    ["text", "内容", 400],
    ["type", "種別", 2, codes.INFORMATION_LABELS],
    AUTHOR,
  ]),
  leftover: defineRecord("421", "残薬", [["text", "内容", 400], AUTHOR]),
  remark: defineRecord("501", "備考", [["text", "内容", 400], AUTHOR]),
  patientNote: defineRecord("601", "患者などの記入", [
    ["text", "内容", 400],
    ["enteredOn", "入力日", 8, "date"],
  ]),
  familyPharmacist: defineRecord("701", "かかりつけ薬剤師", [
    ["name", "氏名", 40],
    ["pharmacy", "勤務先の薬局", 120],
    ["contact", "連絡先", 800],
    ["from", "担当の開始日", 8, "date"],
    ["until", "担当の終了日", 8, "date"],
    AUTHOR,
  ]),
  splitControl: defineRecord("911", "分割の情報", [
    ["id", "データの ID", 14],
    ["total", "分割数", 3],
    ["number", "連番", 3],
  ]),
} as const;

/**
 * What was added after `JAHISTC03`, the first version with data from patients. Fields are only added at the end of a
 * line, so the first new field is enough. Without a field, the whole record is new.
 *
 * This was checked by comparing the documents Ver. 2.0 to 2.6. The history in Ver. 2.6 does not mention the new fields
 * of record 3.
 */
const ADDITIONS: readonly { readonly version: number; readonly record: string; readonly firstField?: number }[] = [
  { version: 4, record: RECORDS.familyPharmacist.number },
  { version: 7, record: RECORDS.leftover.number },
  { version: 8, record: RECORDS.otcIngredient.number },
  { version: 8, record: RECORDS.otc.number, firstField: RECORDS.otc.at.serial },
  { version: 8, record: RECORDS.medication.number, firstField: RECORDS.medication.at.genericName },
];

/**
 * How many fields a record has in a version, not counting the record number. 0 when the version has no such record.
 * @param version 3 or higher
 */
export function countFields({ number, fields }: RecordLayout, version: number): number {
  const missing = ADDITIONS.find((addition) => addition.record === number && addition.version > version);
  return missing ? (missing.firstField ?? 1) - 1 : fields.length;
}

const LAYOUTS: ReadonlyMap<string, RecordLayout> = new Map(
  Object.values(RECORDS).map((layout) => [layout.number, layout]),
);

/** Finds the layout of a record number. `undefined` when this library does not know it. */
export const layoutOf = (number: string): RecordLayout | undefined => LAYOUTS.get(number);
