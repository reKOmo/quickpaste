import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { requestFromCompiledApp } from "../../../packages/test-utils/src/compiledApp.ts";
import { request } from "./helpers";

describe("routing", () => {
    it.each([["GET", "/"], ["GET", "/some/unknown/path?a=1"], ["GET", "/user/login"]])("returns 404 for %s %s", async (method, path) => {
        expect(await request(method, path)).toMatchObject({ status: 404, json: { ok: false, result: "Invalid path" } });
    });
});

describe("compiled app", () => {
    it("compiles and starts in plain node", async () => {
        const res = await requestFromCompiledApp(join(import.meta.dirname, ".."), "/unknown");
        expect(res).toEqual({ status: 404, body: { ok: false, result: "Invalid path" } });
    }, 60_000);
});
