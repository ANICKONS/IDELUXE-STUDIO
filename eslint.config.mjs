import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // «IDX PACK — сборка»: the pack build scripts (gitignored); «IDX ORBIT KIT», «IDX CARDS»: design
  // sources the site's assets were taken from — none of them part of the site
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "IDX PACK*/**", "IDX ORBIT KIT/**", "IDX CARDS/**"]),
]);

export default eslintConfig;
