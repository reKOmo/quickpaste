import { defineConfig, devices } from "@playwright/test";
import { URL } from "./src/config.ts";

export default defineConfig({
    testDir: "./tests",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: URL,
        trace: "retain-on-failure",
        screenshot: "only-on-failure"
    },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        // the editor depends on details that differ between browsers
        { name: "firefox", testMatch: "pastes.spec.ts", use: { ...devices["Desktop Firefox"] } }
    ],
    webServer: {
        command: "node src/stack.ts",
        url: URL,
        // builds all apps first
        timeout: 180_000,
        reuseExistingServer: false,
        gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 }
    }
});
