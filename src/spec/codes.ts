import type { Direction, DosageForm, MedicationCode } from "../types.ts";

// Codes come from untrusted data. They are looked up in a `Map`, not in an object, so that values such as
// `constructor` do not match anything.

/** Meaning of a code in Japanese. An empty string marks a meaning that is not worth showing, such as "no code". */
export type CodeLabels = ReadonlyMap<string, string>;

/** Forms whose count is a number of days or doses. For the others the format fixes it to 1 (table 3-23). */
export const COUNTED_FORMS: ReadonlySet<DosageForm> = new Set(["internal", "as_needed", "decoction", "hot_water"]);

/** Dosage forms (appended table 4). */
export const DOSAGE_FORMS: ReadonlyMap<number, DosageForm> = new Map([
  [1, "internal"],
  [2, "internal_drops"],
  [3, "as_needed"],
  [4, "injection"],
  [5, "external"],
  [6, "decoction"],
  [7, "hot_water"],
  [9, "material"],
  [10, "other"],
]);

/** Reads a dosage form code. A leading zero, as in `01`, is accepted. */
export const dosageFormOf = (code: string): DosageForm | undefined =>
  /^\d{1,2}$/.test(code) ? DOSAGE_FORMS.get(Number(code)) : undefined;

/** Direction of the data (table 3-9). */
export const DIRECTIONS: ReadonlyMap<string, Direction> = new Map([
  ["1", "provider_to_patient"],
  ["2", "patient_to_provider"],
]);

/** Systems of drug codes (table 3-20). `1` means that there is no code. */
export const CODE_SYSTEMS: ReadonlyMap<string, MedicationCode["system"]> = new Map([
  ["2", "receipt"],
  ["3", "mhlw"],
  ["4", "yj"],
  ["6", "hot"],
]);

/** Sex of the patient (table 3-10). */
export const SEXES: ReadonlyMap<string, "male" | "female"> = new Map([
  ["1", "male"],
  ["2", "female"],
]);

/** Years before the first year of each era (appended table 1). */
export const ERA_OFFSETS: ReadonlyMap<string, number> = new Map([
  ["M", 1867],
  ["T", 1911],
  ["S", 1925],
  ["H", 1988],
  ["R", 2018],
]);

/** Abbreviated units, as they appear in the examples of the specification and in real data. */
const UNIT_ALIASES: ReadonlyMap<string, string> = new Map([
  ["c", "カプセル"],
  ["cap", "カプセル"],
  ["t", "錠"],
  ["tab", "錠"],
  ["g", "g"],
  ["ml", "mL"],
]);

/** Makes spelling variants of a unit the same. An unknown unit stays as written. */
export const normalizeUnit = (unit: string): string => UNIT_ALIASES.get(unit.normalize("NFKC").toLowerCase()) ?? unit;

/** The fee table code of pharmacies (appended table 3). */
const PHARMACY_FEE_TABLE = "4";

/**
 * Whether record 11 is about a pharmacy. If not, a hospital dispensed the medicine by itself.
 * Without a fee table, it depends on record 51, which only pharmacies write (table 3-8).
 */
export const isDispensedByPharmacy = (feeTable: string, hasPrescriber: boolean): boolean =>
  feeTable ? feeTable === PHARMACY_FEE_TABLE : hasPrescriber;

export const SEX_LABELS: CodeLabels = new Map([
  ["1", "男"],
  ["2", "女"],
]);

export const DIRECTION_LABELS: CodeLabels = new Map([
  ["1", "医療機関・薬局から患者へ"],
  ["2", "患者から医療機関・薬局へ"],
]);

/** Author of a line (note 1 of table 3-11). Almost every line is by medical staff, so only the others are shown. */
export const AUTHOR_LABELS: CodeLabels = new Map([
  ["1", ""],
  ["2", "患者等"],
  ["8", "その他"],
  ["9", "不明"],
]);

export const HISTORY_LABELS: CodeLabels = new Map([
  ["1", "アレルギー歴"],
  ["2", "副作用歴"],
  ["3", "既往歴"],
  ["9", "その他"],
]);

/** Fee tables (appended table 3). */
export const FEE_TABLE_LABELS: CodeLabels = new Map([
  ["1", "医科"],
  ["3", "歯科"],
  [PHARMACY_FEE_TABLE, "調剤"],
]);

export const INGREDIENT_CODE_LABELS: CodeLabels = new Map([
  ["1", ""],
  ["2", "成分名コード"],
]);

export const MEDICATION_CODE_LABELS: CodeLabels = new Map([
  ["1", ""],
  ["2", "レセプト電算コード"],
  ["3", "厚労省コード"],
  ["4", "YJ コード"],
  ["6", "HOT コード"],
]);

export const GENERIC_CODE_LABELS: CodeLabels = new Map([
  ["1", ""],
  ["2", "一般名コード"],
]);

export const USAGE_CODE_LABELS: CodeLabels = new Map([
  ["1", ""],
  ["2", "JAMI 用法コード"],
]);

export const DOSAGE_FORM_LABELS: CodeLabels = new Map([
  ["1", "内服"],
  ["2", "内滴"],
  ["3", "屯服"],
  ["4", "注射"],
  ["5", "外用"],
  ["6", "浸煎"],
  ["7", "湯"],
  ["9", "材料"],
  ["10", "その他"],
]);

export const INFORMATION_LABELS: CodeLabels = new Map([
  ["30", "入院中に副作用が出た薬"],
  ["31", "退院後の療養に必要な、服薬の状況と工夫"],
  ["99", "その他"],
]);

/** Prefectures (appended table 2). The codes are numbered from 01 in this order. */
export const PREFECTURE_LABELS: CodeLabels = new Map(
  (
    "北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 " +
    "滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄"
  )
    .split(" ")
    .map((name, index) => [String(index + 1).padStart(2, "0"), name]),
);
