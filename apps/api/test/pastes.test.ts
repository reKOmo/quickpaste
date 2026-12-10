import { beforeEach, describe, expect, it } from "vitest";
import { createPaste, createUser, database, pasteBody, request, s3, s3Key } from "./helpers";

let owner: number;
let stranger: number;

beforeEach(async () => {
    owner = await createUser("owner");
    stranger = await createUser("stranger");
});

describe("creating a paste", () => {
    it("stores it and returns its id", async () => {
        const res = await request("POST", "/api/paste/", { user: owner, body: pasteBody() });

        expect(res.status).toBe(200);
        expect(res.json).toEqual({ ok: true, result: { pasteId: expect.stringMatching(/^[A-Za-z0-9]{8}$/) } });

        const { pasteId } = res.json.result;
        const { rows } = await database.query("SELECT * FROM pastes;");
        expect(rows).toMatchObject([{ uuid: pasteId, owner_id: owner, title: "My paste", password: null, is_private: false }]);
        expect(JSON.parse(s3.objects.get(s3Key(pasteId))!)).toEqual(pasteBody());
    });

    it("doesn't store the password or content of a protected paste in plain text", async () => {
        const id = await createPaste(owner, { password: "hasło123" });

        const { rows } = await database.query("SELECT password FROM pastes;");
        expect(rows[0].password).toMatch(/^\$2b\$10\$/);
        // "Salted__" in base64
        expect(s3.objects.get(s3Key(id))).toMatch(/^U2FsdGVkX1/);
    });

    it("treats an empty password as no password", async () => {
        const id = await createPaste(owner, { password: "" });

        expect((await request("GET", `/api/paste/${id}`)).json.password).toBe(false);
    });

    it.each([
        ["no body", undefined, "\"title\" is required"],
        ["no title", pasteBody({ title: undefined }), "\"title\" is required"],
        ["an empty title", pasteBody({ title: "" }), "\"title\" is not allowed to be empty"],
        ["a too long title", pasteBody({ title: "x".repeat(51) }), "\"title\" length must be less than or equal to 50 characters long"],
        ["a title that isn't text", pasteBody({ title: 5 }), "\"title\" must be a string"],
        ["no fragments", pasteBody({ fragments: [] }), "\"fragments\" must contain at least 1 items"],
        ["an empty fragment", pasteBody({ fragments: [{ name: "a", syntax: "js", content: "" }] }), "\"fragments[0].content\" is not allowed to be empty"],
        ["an unknown field", pasteBody({ extra: 1 }), "\"extra\" is not allowed"]
    ])("rejects %s", async (_, body, message) => {
        const res = await request("POST", "/api/paste/", { user: owner, body });

        expect(res.status).toBe(400);
        expect(res.json).toEqual({ ok: false, result: message });
        expect(s3.objects.size).toBe(0);
    });

    it("rejects malformed JSON", async () => {
        expect((await request("POST", "/api/paste/", { user: owner, body: "{bad" })).status).toBe(400);
    });

    it("doesn't allow guests to create private pastes", async () => {
        const res = await request("POST", "/api/paste/", { body: pasteBody({ isPrivate: true }) });

        expect(res.status).toBe(400);
        expect(res.json.result).toBe("Private pastes are only for logged in users");
    });

    it("limits the number of fragments only for guests", async () => {
        const body = pasteBody({ fragments: Array(6).fill(pasteBody().fragments[0]) });

        expect((await request("POST", "/api/paste/", { body })).status).toBe(400);
        expect((await request("POST", "/api/paste/", { user: owner, body })).status).toBe(200);
    });

    it.each([["guests", () => 0, 3], ["users", () => owner, 30]])("limits daily pastes of %s", async (_, user, limit) => {
        const create = () => request("POST", "/api/paste/", { user: user(), body: pasteBody() });

        for (let i = 0; i < limit; i++) {
            expect((await create()).status).toBe(200);
        }
        expect((await create()).status).toBe(429);

        // limit is per day
        await database.query("UPDATE content_modification SET accessed = CURRENT_DATE - 1;");
        expect((await create()).status).toBe(200);
    });

    it("saves nothing in the database when the storage fails", async () => {
        s3.state.failing = true;
        for (let i = 0; i < 12; i++) {
            const res = await request("POST", "/api/paste/", { user: owner, body: pasteBody() });

            expect(res.status).toBe(500);
            expect(res.json).toEqual({ ok: false, result: "Internal server error" });
        }
        expect((await database.query("SELECT * FROM pastes;")).rowCount).toBe(0);
    });
});

describe("reading a paste", () => {
    it("returns it to anyone", async () => {
        const id = await createPaste(owner);
        const res = await request("GET", `/api/paste/${id}`, { user: stranger });

        expect(res.status).toBe(200);
        expect(res.json).toEqual({
            ...pasteBody(),
            isPrivate: false,
            password: false,
            created: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
            owner: { id: owner, username: "owner" }
        });
    });

    it("returns private pastes only to the owner", async () => {
        const id = await createPaste(owner, { isPrivate: true });

        expect((await request("GET", `/api/paste/${id}`, { user: owner })).status).toBe(200);
        expect((await request("GET", `/api/paste/${id}`, { user: stranger })).status).toBe(403);
        expect((await request("GET", `/api/paste/${id}`)).status).toBe(403);
    });

    it("requires the password for protected pastes", async () => {
        const id = await createPaste(owner, { password: "secret" });
        const read = (headers = {}) => request("GET", `/api/paste/${id}`, { user: owner, headers });

        expect(await read()).toMatchObject({ status: 401, json: { result: "No password provided" } });
        expect(await read({ "Paste-Authorization": "wrong" })).toMatchObject({ status: 401, json: { result: "Incorrect password" } });
        expect(await read({ "Paste-Authorization": "secret" })).toMatchObject({ status: 200, json: { ...pasteBody(), password: true } });
    });

    it("marks it as visited", async () => {
        const id = await createPaste(owner);
        await database.query("UPDATE pastes SET last_visited = NOW() - interval '1 week';");
        await request("GET", `/api/paste/${id}`);

        const { rows } = await database.query("SELECT last_visited > NOW() - interval '1 minute' AS recent FROM pastes;");
        expect(rows[0].recent).toBe(true);
    });

    it.each(["aaaaaaaa", "short", "waytoolongid"])("returns 404 for unknown id '%s'", async (id) => {
        expect(await request("GET", `/api/paste/${id}`)).toMatchObject({ status: 404, json: { ok: false, result: "Resource not found" } });
    });

    it("returns 500 when the content is missing from storage", async () => {
        const id = await createPaste(owner);
        s3.objects.clear();

        expect((await request("GET", `/api/paste/${id}`)).status).toBe(500);
    });
});

describe("editing a paste", () => {
    it("replaces title, content and visibility", async () => {
        const id = await createPaste(owner);
        const changed = pasteBody({ title: "Changed", fragments: [{ name: "b", syntax: "text", content: "new" }] });
        const res = await request("PUT", `/api/paste/${id}`, { user: owner, body: { ...changed, isPrivate: true } });

        expect(res.status).toBe(200);
        expect(res.json).toEqual({ ok: true, result: { pasteId: id, message: "Updated paste" } });
        expect((await request("GET", `/api/paste/${id}`, { user: owner })).json).toMatchObject({ ...changed, isPrivate: true });
    });

    it("can add a password", async () => {
        const id = await createPaste(owner);
        await request("PUT", `/api/paste/${id}`, { user: owner, body: pasteBody({ password: "new" }) });

        expect((await request("GET", `/api/paste/${id}`)).status).toBe(401);
        expect((await request("GET", `/api/paste/${id}`, { headers: { "Paste-Authorization": "new" } })).status).toBe(200);
    });

    it("requires the current password", async () => {
        const id = await createPaste(owner, { password: "secret" });
        const edit = (headers = {}) => request("PUT", `/api/paste/${id}`, { user: owner, headers, body: pasteBody() });

        expect((await edit()).status).toBe(401);
        expect((await edit({ "Paste-Authorization": "secret" })).status).toBe(200);
    });

    // every edit has to give its database connection back, there are 10
    it("keeps working after many edits", async () => {
        const id = await createPaste(owner);
        for (let i = 0; i < 12; i++) {
            expect((await request("PUT", `/api/paste/${id}`, { user: owner, body: pasteBody() })).status).toBe(200);
        }
    });

    it("is allowed only for the owner", async () => {
        const id = await createPaste(owner);
        const guestPaste = await createPaste(0);

        expect((await request("PUT", `/api/paste/${id}`, { user: stranger, body: pasteBody() })).status).toBe(403);
        expect((await request("PUT", `/api/paste/${guestPaste}`, { user: 0, body: pasteBody() })).status).toBe(403);
    });
});

describe("paste passwords with special characters", () => {
    const open = (id: string, header: string) => request("GET", `/api/paste/${id}`, { headers: { "Paste-Authorization": header } });
    const utf8 = (text: string) => Buffer.from(text, "utf8").toString("latin1");

    it.each(["zażółć", "пароль", "🔥", "é", "100%"])("accepts '%s' sent as UTF-8", async (password) => {
        const id = await createPaste(owner, { password });

        expect((await open(id, utf8(password))).status).toBe(200);
        expect((await open(id, utf8(password + "x"))).status).toBe(401);
    });

    it.each([" spaces ", "zażółć", "100%"])("accepts '%s' sent percent-encoded", async (password) => {
        const id = await createPaste(owner, { password });

        expect((await open(id, "UTF-8''" + encodeURIComponent(password))).status).toBe(200);
        expect((await open(id, "UTF-8''" + encodeURIComponent(password + "x"))).status).toBe(401);
        expect((await open(id, "UTF-8''%")).status).toBe(401);
    });

    it("still accepts latin1", async () => {
        expect((await open(await createPaste(owner, { password: "café" }), "café")).status).toBe(200);
    });
});

describe("deleting a paste", () => {
    it("removes it from the database and storage", async () => {
        const id = await createPaste(owner);
        const other = await createPaste(owner);
        const res = await request("DELETE", `/api/paste/${id}`, { user: owner });

        expect(res).toMatchObject({ status: 200, json: { ok: true, result: "Paste deleted" } });
        expect((await request("GET", `/api/paste/${id}`)).status).toBe(404);
        expect([...s3.objects.keys()]).toEqual([s3Key(other)]);
    });

    it("is allowed only for the owner", async () => {
        const id = await createPaste(owner);
        const guestPaste = await createPaste(0);

        expect((await request("DELETE", `/api/paste/${id}`, { user: stranger })).status).toBe(403);
        expect((await request("DELETE", `/api/paste/${guestPaste}`, { user: 0 })).status).toBe(403);
        expect(s3.objects.size).toBe(2);
    });
});
