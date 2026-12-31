# Rules for src/

The structure is explained in [Architecture](../docs/architecture.md).

- `spec/` holds facts from the specification: record layouts and code tables. It has no logic about results.
- `input.ts` turns bytes or a string into a `Source`. Every public function that reads data starts with `openPayload()`, and the encoding travels with the bytes from there.
- `lines.ts` and `values.ts` read bytes and single fields. `split.ts` and `segments.ts` divide and join payloads. They know nothing about results either.
- `parse/`, `describe.ts` and `slip.ts` each create one kind of result. They must not import each other.
- `types.ts` defines the results. Only `index.ts` decides what is public.
- `parse()` and `layOutSlips()` must both use `segmentPayload()`, so that they agree on what a record is.
- When a new version of the specification adds a record or a field, also add it to `ADDITIONS` in `spec/records.ts`, so that `encode()` refuses it in older versions.
- To support a new record: add it to `RECORDS`, and then decide for each result whether it needs a place there. Without one, `parse()` reports `unmapped_data`, `describe()` shows it with headings, and `layOutSlips()` keeps it as a note.
- `experimental/` is a separate entry point. Stable code must not import it. Every value it writes goes through `LineWriter`, which checks characters and length.
- Property names in `experimental/types.ts` match the field keys in `RECORDS`, because errors are built from these keys.
- Use `quietReader` only where warnings have nowhere to go. In `parse/`, pass on the reader you receive.
