import jwt from "jsonwebtoken";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticate, githubUser, login, mockFetch, request } from "./helpers";

const generate = (key?: string) => request("GET", "/keys/generate", { headers: key ? { Authorization: `ApiKey ${key}` } : {} });

async function loginKey(id = 1) {
    mockFetch(githubUser(id));
    return (await login()).text;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("guest keys", () => {
    it("are given to anyone and authenticate as the guest user", async () => {
        const res = await generate();

        expect(res).toMatchObject({ status: 200, json: { ok: true, result: expect.any(String) } });
        expect(await authenticate(res.json.result)).toBe("0");
    });

    it("are unique", async () => {
        expect((await generate()).json.result).not.toBe((await generate()).json.result);
    });

    it("can't be exchanged for a permanent key", async () => {
        expect((await generate((await generate()).json.result)).status).toBe(401);
    });
});

describe("permanent keys", () => {
    it("authenticate as the user who generated them", async () => {
        const temporary = await loginKey();
        const res = await generate(temporary);

        expect(res.status).toBe(200);
        expect(await authenticate(res.json.result)).toBe(await authenticate(temporary));
    });

    it("stop working after generating a new one", async () => {
        const temporary = await loginKey();
        const first = (await generate(temporary)).json.result;
        const second = (await generate(temporary)).json.result;

        expect(await authenticate(first)).toBeUndefined();
        expect(await authenticate(second)).toBe("1");
    });

    it("can't be used to generate another key", async () => {
        const permanent = (await generate(await loginKey())).json.result;

        expect((await generate(permanent)).status).toBe(401);
    });
});

describe("authentication", () => {
    it("reads the key from a cookie", async () => {
        const key = (await generate()).json.result;
        const res = await request("GET", "/keys/auth", { headers: { Cookie: `quickpaste_auth=${key}` } });

        expect(res.status).toBe(200);
        expect(res.headers.get("authorization")).toBe("0");
    });

    it("returns 401 without a key or with a different authorization type", async () => {
        const key = (await generate()).json.result;

        expect((await request("GET", "/keys/auth")).status).toBe(401);
        expect((await request("GET", "/keys/auth", { headers: { Authorization: `Bearer ${key}` } })).status).toBe(401);
    });

    // keys people already use were signed this way
    it("accepts HS256 keys signed with the configured secret", async () => {
        expect(await authenticate(jwt.sign({ type: "guest" }, "test-secret", { algorithm: "HS256" }))).toBe("0");
    });

    it.each([
        ["malformed", "not-a-key"],
        ["signed with another secret", jwt.sign({ type: "tmp", u_id: 1 }, "another-secret")],
        ["not signed", jwt.sign({ type: "tmp", u_id: 1 }, "", { algorithm: "none" })],
        ["expired", jwt.sign({ type: "tmp", u_id: 1 }, "test-secret", { expiresIn: -10 })],
        ["of an unknown type", jwt.sign({ type: "admin", u_id: 1 }, "test-secret")],
        ["permanent, of a user without one", jwt.sign({ type: "perma", u_id: 0 }, "test-secret", { jwtid: "0" })]
    ])("returns 403 for a key that is %s", async (_, key) => {
        expect((await request("GET", "/keys/auth", { headers: { Authorization: `ApiKey ${key}` } })).status).toBe(403);
    });
});
