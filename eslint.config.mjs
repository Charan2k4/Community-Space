// Lints repository tooling (tests/, scripts/). The app is linted by frontend/eslint.config.mjs.
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["frontend/**", "node_modules/**", ".cache/**", "playwright-report/**", "test-results/**"] },
  ...tseslint.configs.recommended,
);
