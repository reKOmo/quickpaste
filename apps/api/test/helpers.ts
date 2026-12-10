import { database } from "../../../packages/test-utils/src/database.ts";
import { startFakeS3 } from "../../../packages/test-utils/src/fakeS3.ts";
import { listen } from "../../../packages/test-utils/src/listen.ts";

export { database };
export const s3 = await startFakeS3();

let url: string | undefined;

interface RequestOptions {
    // value of the X-User header, normally set by the gateway
    user?: number | null,
    apiKey?: string | null,
    headers?: Record<string, string>,
    body?: unknown
}

export async function request(method: string, path: string, { user = 0, apiKey = "key", headers = {}, body }: RequestOptions = {}) {
    if (!url) {
        const { app } = await import("../src/app");
        url = (await listen(app)).url;
    }

    const res = await fetch(url + path, {
        method,
        headers: {
            ...(user !== null && { "X-User": String(user) }),
            ...(apiKey !== null && { "Authorization": `ApiKey ${apiKey}` }),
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

export async function createUser(username: string): Promise<number> {
    const res = await database.query("INSERT INTO users (username) VALUES ($1) RETURNING id;", [username]);
    return res.rows[0].id;
}

export function pasteBody(changes: Record<string, unknown> = {}) {
    return {
        title: "My paste",
        fragments: [{ name: "main", syntax: "js", content: "const a = 'zażółć 🔥';\n" }],
        ...changes
    };
}

export async function createPaste(user = 0, changes: Record<string, unknown> = {}): Promise<string> {
    // separate api key for every paste, to not run into the daily limit
    const res = await request("POST", "/api/paste/", { user, apiKey: crypto.randomUUID(), body: pasteBody(changes) });
    if (res.status !== 200) throw new Error(`Could not create a paste: ${res.status} ${res.text}`);
    return res.json.result.pasteId;
}

export const s3Key = (pasteId: string) => `/quickpaste/${pasteId}`;
