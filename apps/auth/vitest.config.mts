import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["test/**/*.test.ts"],
        globalSetup: "../../packages/test-utils/src/globalSetup.ts",
        setupFiles: "./test/setup.ts",
        // all files share one database
        fileParallelism: false,
        // the apps log handled errors, show them only when something fails
        silent: "passed-only"
    }
});
