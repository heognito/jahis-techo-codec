import { JahisTcError } from "./errors.ts";

/** Far more than a notebook needs: 1,000 visits can each repeat 16 kB about the patient. */
const MAX_REPEATED = 16_000_000;

/** Counts content that a result holds more than once. */
export interface RepetitionLimit {
  /**
   * Call it before content is repeated.
   * @param size bytes or characters of the content
   * @param times how often the result holds it. The first time is free, so data without repetition has no limit
   * @throws {JahisTcError} `too_complex`
   */
  repeat(size: number, times: number): void;
}

/**
 * Creates a limit for one call of a public function.
 *
 * Each record repeats the lines about the patient, and each medication the directions of its group. With many of both,
 * the result would grow with the square of the payload, and a few kilobytes could use up the memory.
 */
export function createRepetitionLimit(): RepetitionLimit {
  let left = MAX_REPEATED;
  return {
    repeat(size, times) {
      left -= size * Math.max(0, times - 1);
      if (left < 0) throw new JahisTcError("too_complex");
    },
  };
}
