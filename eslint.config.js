import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist/"]),
  tseslint.configs.strict,
  tseslint.configs.stylistic,
  {
    rules: {
      // Regular expressions and checks on the line above make some of these certain.
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-empty-function": "off",
      "@typescript-eslint/no-invalid-void-type": "off",
    },
  },
  { files: ["src/**/*.ts"], rules: { "no-console": "error" } },
  {
    files: ["src/**/*.ts"],
    ignores: ["src/experimental/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { regex: "^[^.]", message: "src/ has no dependencies, not even on Node.js." },
            { regex: "/experimental/", message: "Stable code must not depend on experimental code." },
          ],
        },
      ],
    },
  },
  {
    files: ["src/experimental/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: "^[^.]", message: "src/ has no dependencies, not even on Node.js." }] },
      ],
    },
  },
]);
