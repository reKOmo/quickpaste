import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";

// Fails every test during which the page throws an error or renders something else than the server did
export const test = base.extend<{ pageErrors: void }>({
    // tests should never depend on other sites
    context: async ({ context }, use) => {
        await context.route(url => url.hostname !== "localhost", route => route.abort());
        await use(context);
    },
    pageErrors: [async ({ page }, use) => {
        const errors: string[] = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("console", (message) => {
            if (/hydration/i.test(message.text())) errors.push(`${page.url()}: ${message.text()}`);
        });
        await use();
        expect(errors).toEqual([]);
    }, { auto: true }]
});

export { expect };

interface Paste {
    title: string,
    content?: string,
    password?: string,
    isPrivate?: boolean
}

// Goes through the whole GitHub login, only GitHub's own page is replaced
export async function login(page: Page, username = `user-${randomUUID().slice(0, 8)}`): Promise<string> {
    await page.context().route(/^https:\/\/github\.com\/login\/oauth\/authorize\?/, (route) => {
        const redirect = new URL(route.request().url()).searchParams.get("redirect_uri");
        return route.fulfill({
            contentType: "text/html",
            body: `<script>location.replace(${JSON.stringify(`${redirect}?code=${username}`)})</script>`
        });
    });
    await page.goto("/login");
    await page.getByRole("link", { name: "Continue with Github" }).click();
    await page.waitForURL(url => url.pathname === "/" || url.searchParams.has("failedLogin"));

    return username;
}

export async function openOptions(page: Page) {
    // works only after the page is hydrated
    await expect(async () => {
        await page.getByText("Options").click();
        await expect(page.getByText("Password", { exact: true })).toBeVisible({ timeout: 500 });
    }).toPass();
}

// Creates a paste with the form on the home page and returns its path
export async function createPaste(page: Page, { title, content = "const a = 'zażółć 🔥';", password, isPrivate }: Paste): Promise<string> {
    await page.goto("/");
    await openOptions(page);
    await page.getByPlaceholder("Add paste title").fill(title);
    await page.getByPlaceholder("Name this snippet").fill("main.js");
    await page.getByRole("combobox").selectOption("javascript");
    await page.locator("textarea").fill(content);
    if (password) await page.locator("input[type=password]").fill(password);
    if (isPrivate) await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Paste !" }).click();

    return (await page.locator("a[href^='/paste/']").getAttribute("href"))!;
}

// Faster way for tests that need many pastes, uses the account logged in on the page
export async function createPastesWithApi(page: Page, titles: string[]) {
    for (const title of titles) {
        const res = await page.request.post("/api/paste/", {
            data: { title, fragments: [{ name: "a", syntax: "text", content: "a" }] }
        });
        expect(res.status()).toBe(200);
    }
}

export async function unlock(page: Page, password: string) {
    await page.locator("input[type=password]").fill(password);
    await page.getByRole("button", { name: "Enter" }).click();
}
