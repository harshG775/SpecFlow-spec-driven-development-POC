import { defineConfig } from "vite-plus";

export default defineConfig({
    fmt: {
        singleQuote: false,
        useTabs: false,
        tabWidth: 4,
        printWidth: 120,
        ignorePatterns: ["**/dist/**", "examples/**", "pnpm-lock.yaml", "*.md"],
    },
    test: {
        include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
        passWithNoTests: true,
    },
    lint: {
        plugins: ["oxc", "typescript", "unicorn"],
        categories: {
            correctness: "error",
        },
        ignorePatterns: ["**/dist/**", "**/node_modules/**", "examples/**"],
        options: {
            typeAware: true,
            typeCheck: true,
        },
        jsPlugins: [
            {
                name: "vite-plus",
                specifier: "vite-plus/oxlint-plugin",
            },
        ],
        rules: {
            "typescript/no-explicit-any": "error",
            "vite-plus/prefer-vite-plus-imports": "error",
        },
    },
});
