import type { IncomingMessage, ServerResponse } from "node:http";

/*
    Both steps of the GitHub login that are done by the servers. The login code is also used as the token
    and username, so tests can log in as any user. The "authorize" page is handled by tests in the browser.
*/
export function fakeGithub(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url!, "http://github");
    const reply = (status: number, body: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    };

    if (req.method === "POST" && url.pathname === "/login/oauth/access_token") {
        const valid = url.searchParams.get("client_id") === "e2e-client" && url.searchParams.get("client_secret") === "e2e-secret";
        return reply(200, valid ? { access_token: url.searchParams.get("code") } : { error: "incorrect_client_credentials" });
    }

    const login = req.headers.authorization?.replace("token ", "");
    if (url.pathname === "/user" && login && login !== "invalid") {
        // stable number for every username
        const id = [...login].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 2_000_000_011, 7);
        return reply(200, { id, login });
    }

    reply(401, { message: "Bad credentials" });
}
