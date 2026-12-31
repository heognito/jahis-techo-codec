/**
 * Why data could not be created.
 *
 * - `missing_value`: something that the format requires is missing
 * - `invalid_value`: a value does not have the right form, such as a date that does not exist
 * - `conflicting_value`: values do not fit together, such as a prescriber when a hospital dispensed by itself
 * - `unsupported_character`: a character cannot be written in this format
 * - `unsupported_version`: the version chosen with the `version` option has no place for a value
 * - `too_long`: a value is longer than the format allows, or a line does not fit in a part
 */
export type JahisTcEncodeErrorCode =
  | "missing_value"
  | "invalid_value"
  | "conflicting_value"
  | "unsupported_character"
  | "unsupported_version"
  | "too_long";

const MESSAGES: Readonly<Record<JahisTcEncodeErrorCode, string>> = {
  missing_value: "A required value is missing",
  invalid_value: "A value is not valid",
  conflicting_value: "A value does not fit the other values",
  unsupported_character: "A value has a character that cannot be written",
  unsupported_version: "The chosen version has no place for a value",
  too_long: "A value is too long",
};

/**
 * Thrown when data cannot be created exactly as asked.
 * The message names the place but never the value, because callers may log it.
 * @experimental
 */
export class JahisTcEncodeError extends Error {
  readonly code: JahisTcEncodeErrorCode;
  /** Where the problem is, such as `visits[0].prescriptions[1].medications[0].name`. */
  readonly path: string;

  constructor(code: JahisTcEncodeErrorCode, path: string) {
    super(`${MESSAGES[code]}: ${path}`);
    this.name = "JahisTcEncodeError";
    this.code = code;
    this.path = path;
  }
}
