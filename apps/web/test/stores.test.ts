import { registerEndpoint } from "@nuxt/test-utils/runtime";
import { beforeEach, describe, expect, it } from "vitest";
import { NotificationTypes, useNotificationStore } from "~/store/notification";
import { useUserStore } from "~/store/user";

describe("user store", () => {
    beforeEach(() => useUserStore().unset());

    it("is empty for guests", () => {
        const store = useUserStore();

        expect(store.user()).toBeUndefined();
        expect(store.username()).toBe("");
        expect(store.id()).toBe(-1);
    });

    it("loads the account and forgets it", async () => {
        registerEndpoint("/api/user", () => ({ id: 7, username: "someone", joined: "2026-01-01T12:00:00.000Z" }));
        const store = useUserStore();
        await store.getUser();
        expect(store.username()).toBe("someone");
        expect(store.id()).toBe(7);

        store.unset();
        expect(store.user()).toBeUndefined();
    });
});

describe("notification store", () => {
    beforeEach(() => useNotificationStore().$reset());

    it("keeps questions apart from notifications", () => {
        const store = useNotificationStore();
        store.addNotification({ type: NotificationTypes.NOTIFICATION, title: "Saved" });
        store.addNotification({ type: NotificationTypes.CONFIRM, title: "Sure?" });

        expect(store.getNotifications().map(n => n.title)).toEqual(["Saved"]);
        expect(store.getAlerts().map(n => n.title)).toEqual(["Sure?"]);
    });

    it("returns the answer to the one who asked", async () => {
        const store = useNotificationStore();
        const answer = store.addNotification({ type: NotificationTypes.CONFIRM, title: "Sure?" });
        store.getAlerts()[0]!.done(true);

        expect(await answer).toBe(true);
    });
});
