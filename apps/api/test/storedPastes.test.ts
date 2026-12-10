import { describe, expect, it } from "vitest";
import { decryptPaste, encryptPaste } from "../src/utils/PasteCrypto";
import { database, request, s3, s3Key } from "./helpers";

// Created with crypto-js 4.2.0 and bcrypt 5.1.1, pastes like this one exist in production.
// If these tests fail after an upgrade, users can't open their old pastes. Don't regenerate the values.
const PASSWORD = "old-secret";
const STORED_HASH = "$2b$10$EFZyUmJM1NEHpJNB.t0JsuL7maYacApw9D/ygp6X/tnWKyrN8LY9.";
const STORED_CONTENT = "U2FsdGVkX1/Jf6sayaSKYfVzBdMEXY+iM1Cz1wZN+JCncFtH9q/V6GMZhEbN3AZ2cXfGAj8HLOWI0KFWSw4rtt4jhyFJrQRnPQtTIOjGHOljkZySQrYHQchxPt3V2VX7TySJEDLbVGDUEDkCYcDazQ==";
const FRAGMENTS = [{ name: "main", syntax: "js", content: "zażółć 🔥" }];

describe("pastes stored by older versions", () => {
    it("can be decrypted", () => {
        expect(JSON.parse(decryptPaste(STORED_CONTENT, PASSWORD))).toEqual({ title: "legacy", fragments: FRAGMENTS });
    });

    it("can be opened through the api", async () => {
        await database.query("INSERT INTO pastes (uuid, owner_id, title, password) VALUES ('legacy01', 0, 'legacy', $1);", [STORED_HASH]);
        s3.objects.set(s3Key("legacy01"), STORED_CONTENT);

        const open = (password: string) => request("GET", "/api/paste/legacy01", { headers: { "Paste-Authorization": password } });

        expect((await open("wrong")).status).toBe(401);
        expect(await open(PASSWORD)).toMatchObject({ status: 200, json: { title: "legacy", fragments: FRAGMENTS } });
    });
});

describe("paste encryption", () => {
    it.each(["", "a", "exactly 16 bytes", "zażółć 🔥\n\0", "x".repeat(100_000)])("restores the text (%#)", (text) => {
        expect(decryptPaste(encryptPaste(text, "pass"), "pass")).toBe(text);
    });

    it("gives a different result every time", () => {
        expect(encryptPaste("text", "pass")).not.toBe(encryptPaste("text", "pass"));
    });

    it("rejects data in an unknown format", () => {
        expect(() => decryptPaste("bm90IGVuY3J5cHRlZA==", "pass")).toThrow("Unknown encrypted paste format");
    });
});
