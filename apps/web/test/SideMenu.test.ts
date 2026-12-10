import { mountSuspended } from "@nuxt/test-utils/runtime";
import { describe, expect, it } from "vitest";
import SideMenu from "~/components/SideMenu.vue";

const LABEL = "Logged in users only";

describe("SideMenu", () => {
    it("disables the private option for guests and explains why", async () => {
        const menu = await mountSuspended(SideMenu);

        expect(menu.get("input[type=checkbox]").attributes()).toHaveProperty("disabled");
        expect(menu.text()).toContain(LABEL);
    });

    it("enables the private option after logging in", async () => {
        const menu = await mountSuspended(SideMenu);
        await menu.setProps({ loggedIn: true });

        expect(menu.get("input[type=checkbox]").attributes()).not.toHaveProperty("disabled");
        expect(menu.text()).not.toContain(LABEL);
    });

    it("opens and closes the options", async () => {
        const menu = await mountSuspended(SideMenu);
        const options = menu.get("input[type=checkbox]").element.closest(".bg-blue")!;

        expect(options.classList).toContain("hidden");
        await menu.get("a").trigger("click");
        expect(options.classList).not.toContain("hidden");
        await menu.get("a").trigger("click");
        expect(options.classList).toContain("hidden");
    });

    it("submits what was entered", async () => {
        const menu = await mountSuspended(SideMenu, { props: { loggedIn: true } });
        await menu.get("input[placeholder='Add paste title']").setValue("Title");
        await menu.get("input[type=checkbox]").setValue(true);
        await menu.get("input[type=password]").setValue("secret");
        await menu.get("button").trigger("click");

        expect(menu.emitted("submit")).toEqual([[{ title: "Title", isPrivate: true, password: "secret" }]]);
    });

    it("starts with the options of an edited paste", async () => {
        const menu = await mountSuspended(SideMenu, {
            props: { loggedIn: true, submitText: "Re-Paste !", options: { title: "Old", isPrivate: true, password: "secret" } }
        });
        expect(menu.get("button").text()).toBe("Re-Paste !");
        await menu.get("button").trigger("click");

        expect(menu.emitted("submit")).toEqual([[{ title: "Old", isPrivate: true, password: "secret" }]]);
    });
});
