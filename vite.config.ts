import { defineConfig } from "vite-plus"

export default defineConfig({
  fmt: {
    semi: false,
    sortImports: true,
  },
  lint: {
    plugins: ["typescript"],
    jsPlugins: [
      {
        name: "landmines",
        specifier: "@interfere/landmines",
      },
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
    options: {
      denyWarnings: true,
      reportUnusedDisableDirectives: "deny",
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      "landmines/no-test-doubles": "error",
      "landmines/strict-msw": "error",
      "landmines/no-fixed-sleep": "error",
      "landmines/no-unsignaled-poll": "error",
      "landmines/no-flake-masking": "error",
      "typescript/ban-ts-comment": [
        "error",
        {
          "ts-ignore": true,
          "ts-nocheck": true,
          "ts-expect-error": "allow-with-description",
        },
      ],
      "typescript/consistent-type-assertions": [
        "error",
        {
          assertionStyle: "never",
        },
      ],
      "typescript/no-explicit-any": "error",
      "typescript/no-non-null-assertion": "error",
      "typescript/no-unsafe-argument": "error",
      "typescript/no-unsafe-assignment": "error",
      "typescript/no-unsafe-call": "error",
      "typescript/no-unsafe-member-access": "error",
      "typescript/no-unsafe-return": "error",
      "typescript/no-unsafe-type-assertion": "error",
      "typescript/no-unnecessary-type-assertion": "error",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json"],
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/log-test-fixtures.ts"],
    },
  },
})
