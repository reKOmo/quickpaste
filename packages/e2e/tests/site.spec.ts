import { devices } from "@playwright/test";
import { expect, test } from "./helpers.ts";

test("API documentation is rendered from markdown", async ({ page }) => {
    await page.goto("/api-docs");

    await expect(page.getByRole("heading", { name: "Using the API" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Creating a paste" })).toBeVisible();
    await expect(page.locator(".article pre code").first()).toContainText("Authorization: ApiKey");
    await expect(page.locator(".article table").first()).toBeVisible();
});

test("serves the favicon", async ({ request }) => {
    const res = await request.get("/favicon.ico");

    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("icon");
});

test("icons are visible", async ({ page }) => {
    await page.goto("/login");

    await expect(page.locator("svg[data-icon=github] path")).toHaveAttribute("d", /.+/);
});

// catches missing styles after upgrades of UnoCSS, without comparing whole screenshots
test("styles are applied", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Paste !" });

    await expect(page.locator("nav")).toHaveCSS("background-color", "rgb(174, 217, 224)");
    await expect(page.getByRole("link", { name: "Login" })).toHaveCSS("background-color", "rgb(182, 198, 73)");
    await expect(button).toHaveCSS("background-image", /^linear-gradient\(to right top, rgb\(182, 198, 73\).*rgb\(237, 106, 90\)/);
    await expect(button).toHaveCSS("border-radius", "4px");
    await expect(page.getByRole("button", { name: "Open main menu" })).toBeHidden();
});

test.describe("on mobile", () => {
    test.use({ viewport: devices["Pixel 7"].viewport });

    test("menu opens and closes", async ({ page }) => {
        await page.goto("/", { waitUntil: "networkidle" });
        const link = page.locator("#mobile-menu").getByRole("link", { name: "Api" });

        await expect(link).toBeHidden();
        await page.getByRole("button", { name: "Open main menu" }).click();
        await expect(link).toBeVisible();
        await link.click();
        await expect(page).toHaveURL("/api-docs");
        await expect(link).toBeHidden();
    });
});
