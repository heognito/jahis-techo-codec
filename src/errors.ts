/**
 * Why a payload was rejected as a whole.
 *
 * - `not_jahis_tc`: the payload does not start with `JAHISTC` and two digits
 * - `split_payload`: the payload is one part of a divided set. Join the parts first
 * - `invalid_part`: a payload is not part of a divided set, or its position is broken
 * - `mixed_parts`: the parts belong to different sets
 * - `incomplete_parts`: some parts are missing
 */
export type JahisTcErrorCode = "not_jahis_tc" | "split_payload" | "invalid_part" | "mixed_parts" | "incomplete_parts";

const MESSAGES: Readonly<Record<JahisTcErrorCode, string>> = {
  not_jahis_tc: "The payload is not JAHIS TC data.",
  split_payload: "The payload is one part of a divided set. Join all parts before reading it.",
  invalid_part: "A payload is not a valid part of a divided set.",
  mixed_parts: "The parts belong to different sets.",
  incomplete_parts: "Some parts of the set are missing.",
};

/**
 * The only error this library throws on purpose.
 * Messages are fixed and never include the payload, because callers may log them.
 */
export class JahisTcError extends Error {
  readonly code: JahisTcErrorCode;

  constructor(code: JahisTcErrorCode) {
    super(MESSAGES[code]);
    this.name = "JahisTcError";
    this.code = code;
  }
}
