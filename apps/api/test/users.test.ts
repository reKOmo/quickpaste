import { beforeEach, describe, expect, it } from "vitest";
import { createPaste, createUser, database, request, s3, s3Key } from "./helpers";

let user: number;

beforeEach(async () => {
    user = await createUser("tester");
});

describe("user info", () => {
    it("returns the logged in user", async () => {
        const res = await request("GET", "/api/user", { user });

        expect(res.status).toBe(200);
        expect(res.json).toEqual({ id: user, username: "tester", joined: expect.any(String) });
    });

    it("reads the api key from a cookie", async () => {
        const res = await request("GET", "/api/user", { user, apiKey: null, headers: { Cookie: "quickpaste_auth=key" } });
        expect(res.status).toBe(200);
    });

    it("rejects guests, unknown users and requests without a user", async () => {
        expect((await request("GET", "/api/user", { user: 0 })).status).toBe(403);
        expect((await request("GET", "/api/user", { user: 999 })).status).toBe(401);
        expect((await request("GET", "/api/user", { user: null })).status).toBe(400);
    });
});

describe("user pastes", () => {
    it("returns own pastes page by page, newest first", async () => {
        const other = await createUser("other");
        await createPaste(other);
        const ids: string[] = [];
        for (const changes of [{}, { isPrivate: true }, { password: "x" }]) {
            ids.unshift(await createPaste(user, changes));
        }

        const first = (await request("GET", "/api/user/pastes?amount=2", { user })).json.result;
        const second = (await request("GET", `/api/user/pastes?amount=2&pageId=${first.nextPage}`, { user })).json.result;

        expect([...first.pastes, ...second.pastes].map(p => p.uuid)).toEqual(ids);
        expect(first.pastes[0]).toEqual({
            title: "My paste",
            isPrivate: false,
            password: true,
            created: expect.any(String),
            owner: { id: user, username: "tester" },
            uuid: ids[0]
        });
    });

    it("returns an empty list without a next page", async () => {
        expect((await request("GET", "/api/user/pastes", { user })).json).toEqual({ ok: true, result: { pastes: [] } });
    });

    it.each(["amount=0", "amount=101", "amount=abc", "pageId=-1", "unknown=1", "amount=1&amount=2"])("rejects '%s'", async (query) => {
        expect((await request("GET", `/api/user/pastes?${query}`, { user })).status).toBe(400);
    });
});

describe("deleting the account", () => {
    it("removes the user and their pastes", async () => {
        const other = await createUser("other");
        await createPaste(user);
        const kept = await createPaste(other);
        const res = await request("DELETE", "/internalapi/user", { user });

        expect(res).toMatchObject({ status: 200, json: { ok: true, result: "Account deleted" } });
        expect((await database.query("SELECT uuid FROM pastes;")).rows).toEqual([{ uuid: kept }]);
        expect((await database.query("SELECT id FROM users WHERE id = $1;", [user])).rowCount).toBe(0);
    });

    it("removes the content from storage", async () => {
        const kept = await createPaste(await createUser("other"));
        await createPaste(user);
        await createPaste(user);
        await request("DELETE", "/internalapi/user", { user });

        expect([...s3.objects.keys()]).toEqual([s3Key(kept)]);
    });

    it("works for users without pastes", async () => {
        expect((await request("DELETE", "/internalapi/user", { user })).status).toBe(200);
    });

    it("works with only the X-User header, as sent by the web app", async () => {
        expect((await request("DELETE", "/internalapi/user", { user, apiKey: null })).status).toBe(200);
    });

    it("keeps the account when the storage fails", async () => {
        await createPaste(user);
        s3.state.failing = true;

        expect((await request("DELETE", "/internalapi/user", { user })).status).toBe(500);
        expect((await database.query("SELECT * FROM users WHERE id = $1;", [user])).rowCount).toBe(1);
        expect((await database.query("SELECT * FROM pastes;")).rowCount).toBe(1);
    });

    it("protects the guest account", async () => {
        expect((await request("DELETE", "/internalapi/user", { user: 0 })).status).toBe(403);
    });
});
