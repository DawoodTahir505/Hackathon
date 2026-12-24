import tseslint from "typescript-eslint"
export default [
  {
    files: ["app/**/*.{ts,tsx}", "core/**/*.ts"],
    languageOptions: { parser: tseslint.parser },
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: {
      "no-debugger": "error",
      "no-unreachable": "error",
      "no-dupe-keys": "error",
      "no-constant-condition": "error",
      "@typescript-eslint/no-unused-vars": "error",
      "@typescript-eslint/no-duplicate-enum-values": "error",
    },
  },
]
