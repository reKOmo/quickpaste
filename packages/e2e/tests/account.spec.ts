import { createPaste, createPastesWithApi, expect, login, openOptions, test } from "./helpers.ts";

test("logs in with GitHub and out", async ({ page }) => {
    const username = await login(page);
    await expect(page.getByRole("link", { name: username })).toBeVisible();

    await page.getByRole("link", { name: "Logout" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
});

test("shows a message when the login fails", async ({ page }) => {
    await login(page, "invalid");

    await expect(page.getByText("Failed to login. Please try again")).toBeVisible();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
});

test("user pages require login", async ({ page }) => {
    for (const path of ["/user", "/user/settings"]) {
        await page.goto(path);
        await expect(page).toHaveURL("/login");
    }
});

test.describe("private option", () => {
    test("is disabled for guests", async ({ page }) => {
        await page.goto("/");
        await openOptions(page);

        await expect(page.getByRole("checkbox")).toBeDisabled();
        await expect(page.getByText("Logged in users only")).toBeVisible();
    });

    test("is available for logged in users", async ({ page }) => {
        await login(page);
        await openOptions(page);

        await expect(page.getByRole("checkbox")).toBeEnabled();
        await expect(page.getByText("Logged in users only")).toBeHidden();
    });

    test("is available as soon as a slow account loads", async ({ page }) => {
        await login(page);
        let loadAccount = () => {};
        const loading = new Promise<void>(resolve => loadAccount = resolve);
        await page.route("**/api/user", async (route) => {
            await loading;
            await route.continue();
        });
        await page.goto("/");

        // the page has to work in the meantime
        await openOptions(page);
        await expect(page.getByRole("checkbox")).toBeDisabled();
        loadAccount();
        await expect(page.getByRole("checkbox")).toBeEnabled();
    });
});

test.describe("own pastes", () => {
    test("can be edited", async ({ page }) => {
        await login(page);
        const path = await createPaste(page, { title: "Before" });
        await page.goto("/user");
        await page.getByRole("link", { name: "Edit" }).click();

        await openOptions(page);
        await page.getByPlaceholder("Add paste title").fill("After");
        await page.locator("textarea").fill("changed");
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Re-Paste !" }).click();
        await expect(page.getByText("Paste created!")).toBeVisible();

        await page.goto(path);
        await expect(page.getByRole("heading", { name: "After by" })).toBeVisible();
        await expect(page.locator("textarea")).toHaveValue("changed");
        await expect(page.locator("svg[data-icon=eye-slash]")).toBeVisible();
    });

    test("can be edited also when the account loads slowly", async ({ page }) => {
        await login(page);
        const path = await createPaste(page, { title: "Slow" });
        await page.route("**/api/user", async (route) => {
            await new Promise(resolve => setTimeout(resolve, 1500));
            await route.continue();
        });
        await page.goto(`${path}?edit=1`);

        await expect(page.getByRole("button", { name: "Re-Paste !" })).toBeVisible();
    });

    test("can be removed", async ({ page }) => {
        await login(page);
        const path = await createPaste(page, { title: "To remove" });
        await page.goto("/user");

        await page.getByRole("button", { name: "Remove" }).click();
        await page.getByRole("button", { name: "No" }).click();
        await expect(page.getByRole("heading", { name: "To remove" })).toBeVisible();

        await page.getByRole("button", { name: "Remove" }).click();
        await page.getByRole("button", { name: "Yes" }).click();
        await expect(page.getByText("You can create some pastes here")).toBeVisible();
        await page.goto(path);
        await expect(page.getByRole("heading", { name: "No paste here" })).toBeVisible();
    });

    test("keep the popup open until they are removed", async ({ page }) => {
        await login(page);
        await createPaste(page, { title: "Slow to remove" });
        await page.goto("/user");
        const paste = page.getByRole("heading", { name: "Slow to remove" });
        const popup = page.getByRole("heading", { name: "Delete paste?" });
        let respond = () => {};
        let fail = true;
        await page.route("**/api/paste/*", async (route) => {
            await new Promise<void>(resolve => respond = resolve);
            await (fail ? route.fulfill({ status: 500 }) : route.continue());
        });
        const confirmRemoval = async () => {
            await page.getByRole("button", { name: "Remove" }).click();
            const request = page.waitForRequest("**/api/paste/*");
            await page.getByRole("button", { name: "Yes" }).click();
            await request;
            await expect(page.getByRole("button", { name: "Yes" })).toBeDisabled();
            await expect(page.getByRole("button", { name: "No" })).toBeDisabled();
            await expect(popup).toBeVisible();
            respond();
            await expect(popup).toBeHidden();
        };

        await confirmRemoval();
        await expect(page.getByText("Failed to delete the paste")).toBeVisible();
        await expect(paste).toBeVisible();

        fail = false;
        await confirmRemoval();
        await expect(paste).toBeHidden();
    });

    test("show a loader until they load", async ({ page }) => {
        await login(page);
        let loadPastes = () => {};
        const loading = new Promise<void>(resolve => loadPastes = resolve);
        await page.route("**/api/user/pastes", async (route) => {
            await loading;
            await route.continue();
        });
        await page.goto("/user");

        await expect(page.getByText("Loading pastes...")).toBeVisible();
        await expect(page.getByText("You can create some pastes here")).toBeHidden();
        loadPastes();
        await expect(page.getByText("You can create some pastes here")).toBeVisible();
        await expect(page.getByText("Loading pastes...")).toBeHidden();
    });

    test("load more while scrolling", async ({ page }) => {
        const username = await login(page);
        await createPastesWithApi(page, Array.from({ length: 25 }, (_, i) => `Paste number ${i}`));
        await page.goto("/user");
        await expect(page).toHaveTitle(`Quickpaste | ${username}`);
        const pastes = page.getByRole("heading", { name: /^Paste number/ });

        await expect(pastes).toHaveCount(20);
        await pastes.last().scrollIntoViewIfNeeded();
        await page.mouse.move(800, 500);
        await page.mouse.wheel(0, 5000);
        await expect(pastes).toHaveCount(25);
        await expect(pastes.last()).toContainText("Paste number 0");
    });
});

test.describe("settings", () => {
    test("generates an API key that works", async ({ page, playwright, baseURL }) => {
        const username = await login(page);
        await page.goto("/user/settings");
        await page.getByText("Generate Api Key").click();
        await page.getByRole("button", { name: "Generate key" }).click();
        const key = await page.locator("input[readonly]").inputValue();

        const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `ApiKey ${key}` } });
        expect(await (await api.get("/api/user")).json()).toMatchObject({ username });
    });

    test("deletes the account with all pastes", async ({ page, browser }) => {
        await login(page);
        const path = await createPaste(page, { title: "Will be gone" });
        await page.goto("/user/settings");
        await page.getByText("Delete Account").click();
        await page.getByRole("button", { name: "Delete account" }).click();
        await page.getByRole("button", { name: "Yes" }).click();

        await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
        const visitor = await (await browser.newContext()).newPage();
        await visitor.goto(path);
        await expect(visitor.getByRole("heading", { name: "No paste here" })).toBeVisible();
    });
});
