import type { IncomingHttpHeaders } from "node:http";
import { listen } from "./listen.ts";

export interface S3Request {
    method: string,
    path: string,
    headers: IncomingHttpHeaders
}

// Minimal in-memory S3, implements only what the api uses. Keys are "/bucket/name"
export async function startFakeS3() {
    const objects = new Map<string, string>();
    const requests: S3Request[] = [];
    const state = { failing: false };

    const { url, server } = await listen((req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf8");
            const { pathname, searchParams } = new URL(req.url!, "http://s3");
            requests.push({ method: req.method!, path: pathname, headers: req.headers });

            const reply = (status: number, xml = "") => {
                res.writeHead(status, { "Content-Type": "application/xml" }).end(xml);
            };

            if (state.failing) {
                reply(403, "<Error><Code>AccessDenied</Code><Message>Access Denied</Message></Error>");
            } else if (req.method === "POST" && searchParams.has("delete")) {
                const bucket = pathname.replace(/\/$/, "");
                const keys = [...body.matchAll(/<Key>(.*?)<\/Key>/g)].map(m => m[1]);
                // same limits as in the real S3
                if (keys.length === 0 || keys.length > 1000) {
                    return reply(400, "<Error><Code>MalformedXML</Code><Message>Invalid number of keys</Message></Error>");
                }
                keys.forEach(key => objects.delete(`${bucket}/${key}`));
                reply(200, `<DeleteResult>${keys.map(k => `<Deleted><Key>${k}</Key></Deleted>`).join("")}</DeleteResult>`);
            } else if (req.method === "PUT") {
                objects.set(pathname, body);
                res.setHeader("ETag", "\"etag\"");
                reply(200);
            } else if (req.method === "DELETE") {
                objects.delete(pathname);
                reply(204);
            } else if (req.method === "GET" && objects.has(pathname)) {
                res.writeHead(200, { "Content-Type": "application/octet-stream" }).end(objects.get(pathname));
            } else if (req.method === "GET") {
                reply(404, "<Error><Code>NoSuchKey</Code><Message>Not found</Message></Error>");
            } else {
                reply(501, "<Error><Code>NotImplemented</Code></Error>");
            }
        });
    });

    return {
        url,
        server,
        objects,
        requests,
        state,
        reset() {
            objects.clear();
            requests.length = 0;
            state.failing = false;
        }
    };
}
