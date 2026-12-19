import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // «IDX PACK — сборка»: the pack build scripts, not part of the site (gitignored)
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "IDX PACK*/**"]),
]);

export default eslintConfig;
