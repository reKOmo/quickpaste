import jwt from "jsonwebtoken";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticate, database, githubUser, login, mockFetch, request } from "./helpers";

const networkError = () => {
    throw new TypeError("fetch failed");
};
const status = (code: number) => () => new Response("{}", { status: code });

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("login with GitHub", () => {
    it("creates an account on first login", async () => {
        const fetchMock = mockFetch(githubUser(1234, "octocat"));
        const res = await login("github-token");

        expect(res.status).toBe(200);
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith("https://api.github.com/user", { headers: { Authorization: "token github-token" } });

        const { rows } = await database.query("SELECT id, ext_id, username FROM users WHERE id != 0;");
        expect(rows).toEqual([{ id: 1, ext_id: "github/1234", username: "octocat" }]);
        expect(await authenticate(res.text)).toBe("1");
    });

    it("returns a key valid for 7 days", async () => {
        mockFetch(githubUser(1));
        const { iat, exp } = jwt.decode((await login()).text) as jwt.JwtPayload;

        expect(exp! - iat!).toBe(7 * 24 * 60 * 60);
    });

    it("uses the same account on next logins", async () => {
        mockFetch(githubUser(1), githubUser(2), githubUser(1));
        const users = [];
        for (let i = 0; i < 3; i++) users.push(await authenticate((await login()).text));

        expect(users).toEqual(["1", "2", "1"]);
    });

    // every new account has to give its database connection back, there are 10
    it("keeps working after many new accounts", async () => {
        for (let i = 1; i <= 12; i++) {
            mockFetch(githubUser(i));
            expect((await login()).status).toBe(200);
        }
    });

    it.each([
        ["no body", undefined],
        ["no token", { type: "github" }],
        ["an unknown type", { type: "gitlab", token: "a" }],
        ["an unknown field", { type: "github", token: "a", extra: 1 }]
    ])("rejects %s", async (_, body) => {
        const fetchMock = mockFetch(githubUser(1));

        expect(await request("POST", "/user/login", { body })).toMatchObject({ status: 403, json: { ok: false, result: "Incorrect data format" } });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("fails without revealing the token when GitHub rejects it", async () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => { });
        mockFetch(status(401));
        const res = await login("very-secret-token");

        expect(res.status).toBe(500);
        expect(res.text).not.toContain("very-secret-token");
        expect(log).toHaveBeenCalled();
        expect(log.mock.calls.flat().map(String).join()).not.toContain("very-secret-token");
        expect((await database.query("SELECT * FROM users WHERE id != 0;")).rowCount).toBe(0);
    });
});

describe("retrying requests to GitHub", () => {
    it.each([
        ["server errors", status(502)],
        ["rate limiting", status(429)],
        ["network errors", networkError]
    ])("retries %s", async (_, failure) => {
        const fetchMock = mockFetch(failure, failure, failure, githubUser(1));

        expect((await login()).status).toBe(200);
        expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it.each([["server errors", status(500)], ["network errors", networkError]])("gives up after 3 retries on %s", async (_, failure) => {
        const fetchMock = mockFetch(failure);

        expect((await login()).status).toBe(500);
        expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it("doesn't retry when the token is rejected", async () => {
        const fetchMock = mockFetch(status(401));
        await login();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
});
