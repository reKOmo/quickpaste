import { vi } from "vitest";
import { database } from "../../../packages/test-utils/src/database.ts";
import { listen } from "../../../packages/test-utils/src/listen.ts";

export { database };

const realFetch = globalThis.fetch;
let url: string | undefined;

export async function request(method: string, path: string, { headers = {}, body }: { headers?: Record<string, string>, body?: unknown } = {}) {
    if (!url) {
        const { app } = await import("../src/app");
        url = (await listen(app)).url;
    }

    const res = await realFetch(url + path, {
        method,
        headers: {
            ...(body !== undefined && { "Content-Type": "application/json" }),
            ...headers
        },
        body: typeof body === "string" || body === undefined ? body as string : JSON.stringify(body),
        signal: AbortSignal.timeout(3000)
    });
    const text = await res.text();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let json: any;
    try {
        json = JSON.parse(text);
    } catch {
        json = undefined;
    }

    return { status: res.status, headers: res.headers, text, json };
}

// Replaces fetch used by the app, so nothing is sent to GitHub. Restore with vi.unstubAllGlobals()
export function mockFetch(...answers: (() => Response)[]) {
    const mock = vi.fn<typeof fetch>(async () => {
        const answer = answers.length > 1 ? answers.shift()! : answers[0];
        return answer();
    });
    vi.stubGlobal("fetch", mock);
    return mock;
}

export const githubUser = (id: number, login = "octocat") => () => Response.json({ id, login });

export const login = (token = "github-token") => request("POST", "/user/login", { body: { type: "github", token } });

// Asks the same question as the gateway does for every request. Returns the user id or undefined when not allowed
export async function authenticate(key: string): Promise<string | undefined> {
    const res = await request("GET", "/keys/auth", { headers: { Authorization: `ApiKey ${key}` } });
    return res.status === 200 ? res.headers.get("authorization")! : undefined;
}
