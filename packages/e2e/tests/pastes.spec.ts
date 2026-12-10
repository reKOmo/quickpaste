import { createPaste, expect, login, openOptions, test, unlock } from "./helpers.ts";

test("guest creates a paste and opens it", async ({ page }) => {
    const path = await createPaste(page, { title: "Guest paste" });
    await page.locator(`a[href='${path}']`).click();

    await expect(page.getByRole("heading", { name: "Guest paste by Guest" })).toBeVisible();
    await expect(page.locator("textarea")).toHaveValue("const a = 'zażółć 🔥';");
    await expect(page.locator("textarea")).not.toBeEditable();
    await expect(page.getByRole("combobox")).toHaveValue("javascript");
    await expect(page).toHaveTitle("Quickpaste | Guest paste");
});

test("highlights code and numbers lines", async ({ page }) => {
    await page.goto(await createPaste(page, { title: "Code", content: "const a = 1;\nconst b = 2;" }));

    await expect(page.locator("code .token.keyword")).toHaveText(["const", "const"]);
    await expect(page.locator("pre.line-numbers")).toHaveText("1\n2\n");
});

test("scrolls a long paste", async ({ page }) => {
    const content = Array.from({ length: 100 }, (_, i) => `line ${i} ${"x".repeat(200)}`).join("\n");
    await page.goto(await createPaste(page, { title: "Long", content }));
    // the highlighted code is under the textarea and has to follow it
    const code = page.locator("pre.pre-code");
    await expect(page.locator("pre.line-numbers")).toContainText("100");

    await page.locator("textarea").hover();
    await page.mouse.wheel(0, 300);
    await expect.poll(() => code.evaluate(e => e.scrollTop)).toBeGreaterThan(0);
    await expect.poll(() => page.locator("pre.line-numbers").evaluate(e => e.scrollTop)).toBeGreaterThan(0);
    await page.mouse.wheel(150, 0);
    await expect.poll(() => code.evaluate(e => e.scrollLeft)).toBeGreaterThan(0);
});

test("creates a paste with multiple snippets", async ({ page }) => {
    await page.goto("/");
    await openOptions(page);
    await page.getByRole("button", { name: "Add snippet" }).click();
    await page.getByPlaceholder("Add paste title").fill("Two snippets");
    for (const i of [0, 1]) {
        await page.getByPlaceholder("Name this snippet").nth(i).fill(`file ${i}`);
        await page.locator("textarea").nth(i).fill(`content ${i}`);
    }
    await page.getByRole("button", { name: "Paste !" }).click();
    await page.locator("a[href^='/paste/']").click();

    await expect(page.locator("textarea")).toHaveCount(2);
    await expect(page.locator("textarea").nth(1)).toHaveValue("content 1");
});

test("adds and removes snippets of an existing paste", async ({ page }) => {
    await login(page);
    const path = await createPaste(page, { title: "Growing" });
    const snippets = page.locator("textarea");

    await page.goto(`${path}?edit=1`);
    await page.getByRole("button", { name: "Add snippet" }).click();
    await expect(snippets).toHaveCount(2);
    await page.getByRole("button", { name: "Add snippet" }).click();
    await expect(snippets).toHaveCount(3);
    await page.getByRole("button", { name: "Remove last" }).click();
    await expect(snippets).toHaveCount(2);

    await page.getByPlaceholder("Name this snippet").nth(1).fill("second");
    await snippets.nth(1).fill("added later");
    await page.getByRole("button", { name: "Re-Paste !" }).click();
    await expect(page.getByText("Paste created!")).toBeVisible();

    await page.goto(path);
    await expect(snippets).toHaveCount(2);
    await expect(snippets.nth(0)).toHaveValue("const a = 'zażółć 🔥';");
    await expect(snippets.nth(1)).toHaveValue("added later");
});

test("explains what is missing in the form", async ({ page }) => {
    await page.goto("/");
    await openOptions(page);
    await page.getByRole("button", { name: "Paste !" }).click();
    await expect(page.getByText("Paste title is missing")).toBeVisible();

    await page.getByPlaceholder("Add paste title").fill("Title");
    await page.getByRole("button", { name: "Paste !" }).click();
    await expect(page.getByText("One or more fragments are missing a title")).toBeVisible();
});

test("tells guests about the daily limit", async ({ page }) => {
    for (let i = 0; i < 3; i++) await createPaste(page, { title: `Paste ${i}` });

    await page.goto("/");
    await openOptions(page);
    await page.getByPlaceholder("Add paste title").fill("One too many");
    await page.getByPlaceholder("Name this snippet").fill("a");
    await page.locator("textarea").fill("a");
    await page.getByRole("button", { name: "Paste !" }).click();
    await expect(page.getByText("Daily paste limit reached")).toBeVisible();
});

test.describe("opening a shared link", () => {
    // the visitor has no cookies yet
    test("works on the first visit", async ({ page, browser }) => {
        const path = await createPaste(page, { title: "Shared" });
        const visitor = await (await browser.newContext()).newPage();
        const response = await visitor.goto(path);

        await expect(visitor.getByRole("heading", { name: "Shared by Guest" })).toBeVisible();

        const key = (await visitor.context().cookies()).find(c => c.name === "quickpaste_auth")!;
        expect(key.httpOnly).toBe(true);
        expect(await response!.text()).not.toContain(key.value);
    });

    for (const password of ["secret", "zażółć 🔥", " spaces "]) {
        test(`asks for the password '${password}'`, async ({ page, browser }) => {
            const path = await createPaste(page, { title: "Locked", password });
            const visitor = await (await browser.newContext()).newPage();
            await visitor.goto(path, { waitUntil: "networkidle" });

            await expect(visitor.getByText("Enter password to view the paste")).toBeVisible();
            await unlock(visitor, "wrong");
            await expect(visitor.getByText("Incorrect password")).toBeVisible();
            await unlock(visitor, password);
            await expect(visitor.getByRole("heading", { name: "Locked by Guest" })).toBeVisible();
            await expect(visitor.locator("textarea")).toHaveValue("const a = 'zażółć 🔥';");
        });
    }

    test("shows a message for unknown pastes", async ({ page }) => {
        await page.goto("/paste/aaaaaaaa");
        await expect(page.getByRole("heading", { name: "No paste here" })).toBeVisible();
    });

    test("doesn't show private pastes to others", async ({ page, browser }) => {
        await login(page);
        const path = await createPaste(page, { title: "Private", isPrivate: true });
        const visitor = await (await browser.newContext()).newPage();

        await visitor.goto(path);
        await expect(visitor.getByRole("heading", { name: "No paste here" })).toBeVisible();
        await page.goto(path);
        await expect(page.getByRole("heading", { name: "Private by" })).toBeVisible();
    });
});
