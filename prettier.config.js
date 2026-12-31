/** @type {import("prettier").Config} */
export default {
  printWidth: 120,
  // Do not wrap prose, so that a small change in a sentence stays a small diff.
  proseWrap: "never",
  plugins: ["@mermaid-lint/prettier-plugin"],
};
