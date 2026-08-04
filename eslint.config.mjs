import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    // Existing client pages intentionally fetch and synchronize state in effects.
    // Migrate those flows to a server-data layer before enabling this compiler rule.
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "LAMPSI-VERCEL-READY*/**",
    "_references/**",
  ]),
]);

export default eslintConfig;
