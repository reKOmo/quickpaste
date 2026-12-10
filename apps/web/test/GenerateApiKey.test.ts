import { mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GenerateApiKey from "~/components/GenerateApiKey.vue";
import { useNotificationStore } from "~/store/notification";

describe("GenerateApiKey", () => {
    beforeEach(() => useNotificationStore().$reset());
    afterEach(() => vi.unstubAllGlobals());

    it("shows the new key", async () => {
        vi.stubGlobal("fetch", async () => Response.json({ ok: true, result: "new-key" }));
        const page = await mountSuspended(GenerateApiKey);
        await page.get("button").trigger("click");
        await flushPromises();

        expect(page.get("input").element.value).toBe("new-key");
    });

    it("shows a message when it fails", async () => {
        vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
        const page = await mountSuspended(GenerateApiKey);
        await page.get("button").trigger("click");
        await flushPromises();

        expect(page.find("input").exists()).toBe(false);
        expect(useNotificationStore().getNotifications().map(n => n.title)).toEqual(["Failed to generate api key"]);
    });
});
