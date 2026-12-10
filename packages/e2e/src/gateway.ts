import http, { type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from "node:http";

interface Services {
    api: number,
    auth: number,
    web: number
}

// Does the same as apps/gateway/nginx.conf, without rate limiting and TLS
export function createGateway(services: Services) {
    const forward = (req: IncomingMessage, res: ServerResponse, port: number, headers: IncomingHttpHeaders) => {
        const proxied = http.request({ host: "127.0.0.1", port, path: req.url, method: req.method, headers }, (answer) => {
            res.writeHead(answer.statusCode!, answer.headers);
            answer.pipe(res);
        });
        proxied.on("error", (err) => {
            if (!res.headersSent) res.writeHead(502);
            res.end(err.message);
        });
        req.pipe(proxied);
    };

    return http.createServer(async (req, res) => {
        const headers = { ...req.headers };
        delete headers["x-user"];

        if (!req.url!.startsWith("/api/")) return forward(req, res, services.web, headers);

        const auth = await fetch(`http://127.0.0.1:${services.auth}/keys/auth`, {
            headers: {
                ...(headers.authorization && { authorization: headers.authorization }),
                ...(headers.cookie && { cookie: headers.cookie })
            }
        });
        if (!auth.ok) {
            res.writeHead(auth.status, { "Content-Type": "application/json" });
            return res.end(JSON.stringify({ ok: false, result: "Invalid Authorization credientials" }));
        }

        forward(req, res, services.api, { ...headers, "x-user": auth.headers.get("authorization")! });
    });
}
