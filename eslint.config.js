import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import eslintConfigPrettier from "eslint-config-prettier";

export default tseslint.config(
  {
    ignores: [
      "dist",
      "coverage",
      "conformance/fixture",
      "conformance/fixture-server",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    // Its page.evaluate callbacks run in the browser.
    files: ["conformance/runtime-navigation.mjs"],
    languageOptions: { globals: globals.browser },
  },
  eslintConfigPrettier
);
