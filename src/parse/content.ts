import type { NotebookRecord } from "../types.ts";

/** The part of a record that is read from its own lines. */
export type RecordContent = Omit<NotebookRecord, "kind" | "warnings" | "payload">;
