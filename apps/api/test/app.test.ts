import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { requestFromCompiledApp } from "../../../packages/test-utils/src/compiledApp.ts";
import { createPaste, createUser, database, request, s3, s3Key } from "./helpers";

describe("routing", () => {
    it("reports status", async () => {
        expect(await request("GET", "/api/status", { user: null })).toMatchObject({ status: 200, json: { timestamp: expect.any(Number) } });
    });

    it.each([["GET", "/"], ["GET", "/some/unknown/path?a=1"], ["PATCH", "/api/paste/aaaaaaaa"], ["GET", "/internalapi/unknown"]])("returns 404 for %s %s", async (method, path) => {
        expect(await request(method, path)).toMatchObject({ status: 404, json: { ok: false, result: "Invalid path" } });
    });

    it("allows requests from other origins", async () => {
        expect((await request("GET", "/api/status")).headers.get("access-control-allow-origin")).toBe("*");
    });
});

describe("clearing old pastes", () => {
    it("removes guest pastes after a month and user pastes after half a year", async () => {
        const user = await createUser("tester");
        const age = async (id: string, interval: string) => {
            await database.query("UPDATE pastes SET last_visited = NOW() - $2::interval WHERE uuid = $1;", [id, interval]);
            return id;
        };
        const kept = [await age(await createPaste(0), "20 days"), await age(await createPaste(user), "2 months")];
        const removed = [await age(await createPaste(0), "2 months"), await age(await createPaste(user), "7 months")];

        const res = await request("GET", "/internalapi/pastes/clear-old", { user: null });

        expect(res.status).toBe(200);
        expect(res.text).toBe(`Removed (2): ${JSON.stringify(removed)}`);
        expect([...s3.objects.keys()].sort()).toEqual(kept.map(s3Key).sort());
        expect((await database.query("SELECT * FROM pastes;")).rowCount).toBe(2);
    });
});

describe("clearing many or no pastes", () => {
    const clear = () => request("GET", "/internalapi/pastes/clear-old", { user: null });

    it("does nothing when there are no old pastes", async () => {
        await createPaste();

        expect(await clear()).toMatchObject({ status: 200, text: "Removed (0): []" });
        expect(s3.objects.size).toBe(1);
    });

    it("splits more than 1000 pastes into multiple requests", async () => {
        await database.query(`
            INSERT INTO pastes (uuid, owner_id, title, last_visited)
            SELECT LPAD(n::text, 8, '0'), 0, 'old', NOW() - interval '1 year' FROM generate_series(1, 2500) n;
        `);
        for (let i = 1; i <= 2500; i++) s3.objects.set(s3Key(String(i).padStart(8, "0")), "old");

        expect((await clear()).status).toBe(200);
        expect(s3.objects.size).toBe(0);
        expect(s3.requests.filter(r => r.method === "POST")).toHaveLength(3);
        expect((await database.query("SELECT * FROM pastes;")).rowCount).toBe(0);
    });
});

describe("storage requests", () => {
    it("are signed and don't use checksums, which some S3-compatible providers reject", async () => {
        const id = await createPaste();
        const upload = s3.requests.find(r => r.method === "PUT")!;

        expect(upload.path).toBe(s3Key(id));
        expect(upload.headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=test\/\d+\/eu-north-1\/s3/);
        expect(upload.headers["content-encoding"]).toBeUndefined();
        expect(Object.keys(upload.headers).filter(h => h.includes("checksum") || h === "x-amz-trailer")).toEqual([]);
    });
});

describe("compiled app", () => {
    it("compiles and starts in plain node", async () => {
        const res = await requestFromCompiledApp(join(import.meta.dirname, ".."), "/api/status");
        expect(res.status).toBe(200);
    }, 60_000);
});
