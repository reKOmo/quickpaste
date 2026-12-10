import { describe, expect, it } from "vitest";
import { encodeHeader } from "~/utils/encodeHeader";
// the API has to read exactly what the browser sends
import { decodeHeader } from "../../api/src/utils/DecodeHeader";

describe("encodeHeader", () => {
    it.each(["secret", "zażółć gęślą", "🔥", "50% off", "%20", " spaces ", "  "])("sends '%s' so that the API can read it", (password) => {
        const headers = new Headers({ "Paste-Authorization": encodeHeader(password) });

        expect(decodeHeader(headers.get("Paste-Authorization")!)).toBe(password);
    });
});
