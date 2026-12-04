import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

/** Запрет импорта из слоёв выше: shared < platform < features < app. */
const forbid = (...layers) => ({
  "no-restricted-imports": [
    "error",
    {
      patterns: layers.map((layer) => ({
        regex: `^(@/${layer}(/|$)|(\\.\\./)+${layer}(/|$))`,
        message: `Слой ниже не знает про «${layer}». Общее вынесите вниз, а компонент фичи передайте пропом из app.`,
      })),
    },
  ],
});

export default tseslint.config(
  { ignores: ["dist", "node_modules"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  { files: ["src/shared/**/*.{ts,tsx}"], rules: forbid("platform", "features", "app") },
  { files: ["src/platform/**/*.{ts,tsx}"], rules: forbid("features", "app") },
  { files: ["src/features/**/*.{ts,tsx}"], rules: forbid("app") },
);
