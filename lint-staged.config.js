const format = "prettier --write --ignore-unknown";

/**
 * Each file matches one pattern only. lint-staged runs the patterns at the same time, so a file in two of them could be
 * checked while it is being formatted.
 *
 * @type {import("lint-staged").Configuration}
 */
export default {
  "*.{js,ts}": [format, "eslint"],
  "*.md": [format, "node scripts/check-docs.ts"],
  "!(*.js|*.ts|*.md)": format,
};
