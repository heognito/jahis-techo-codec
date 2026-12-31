# Rules for docs/

- Every document has an English version (`X.md`) and a Japanese one (`X.ja.md`). English is the main one. If they differ, fix the Japanese one.
- The first lines are the title and a language link: `English | [日本語](X.ja.md)` and `[English](X.md) | 日本語`.
- Both versions have the same headings in the same order. Links lead to documents in the same language.
- Write in plain and short sentences. The Japanese documents use the plain style (だ・である).
- Use ` ```mermaid ` for diagrams. Lists of folders and command output are not diagrams and may stay as `text`.
- Add a new document to `docs/README.md` and `docs/README.ja.md`.
- `npm run check:docs` checks the links, the headings and the syntax of the diagrams.
