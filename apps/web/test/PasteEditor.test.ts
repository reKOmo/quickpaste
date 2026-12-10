import { mountSuspended } from "@nuxt/test-utils/runtime";
import { describe, expect, it } from "vitest";
import PasteEditor from "~/components/PasteEditor.vue";
import SnippetEditor from "~/components/SnippetEditor.vue";

type Editor = Awaited<ReturnType<typeof mountSuspended>>;

const button = (editor: Editor, text: string) => editor.findAll("button").find(b => b.text().startsWith(text));
const snippets = (editor: Editor) => editor.findAllComponents(SnippetEditor);

const createPaste = () => ({
    title: "Paste",
    isPrivate: false,
    password: "",
    created: "2026-01-01T12:00:00.000Z",
    owner: { id: 1, username: "someone" },
    fragments: [
        { name: "a.js", syntax: "javascript", content: "const a = 1;" },
        { name: "b.txt", syntax: "text", content: "b" }
    ]
});

describe("PasteEditor", () => {
    it("lets guests add up to 5 snippets", async () => {
        const editor = await mountSuspended(PasteEditor);
        expect(snippets(editor)).toHaveLength(1);
        for (let i = 0; i < 4; i++) await button(editor, "Add snippet")!.trigger("click");

        expect(snippets(editor)).toHaveLength(5);
        expect(button(editor, "Add snippet")).toBeUndefined();
    });

    it("lets logged in users add more", async () => {
        const editor = await mountSuspended(PasteEditor, { props: { loggedIn: true } });
        for (let i = 0; i < 6; i++) await button(editor, "Add snippet")!.trigger("click");

        expect(snippets(editor)).toHaveLength(7);
    });

    it("removes the last snippet, but never the only one", async () => {
        const editor = await mountSuspended(PasteEditor);
        expect(button(editor, "Remove last")).toBeUndefined();
        await button(editor, "Add snippet")!.trigger("click");
        await button(editor, "Remove last")!.trigger("click");

        expect(snippets(editor)).toHaveLength(1);
        expect(button(editor, "Remove last")).toBeUndefined();
    });

    it("submits the options together with all snippets", async () => {
        const editor = await mountSuspended(PasteEditor, { props: { submitText: "Paste !" } });
        await button(editor, "Add snippet")!.trigger("click");
        await editor.get("input[placeholder='Add paste title']").setValue("Title");
        for (const [i, snippet] of snippets(editor).entries()) {
            await snippet.get("input").setValue(`file ${i}`);
            await snippet.get("select").setValue("javascript");
            await snippet.get("textarea").setValue(`content ${i}`);
        }
        await button(editor, "Paste !")!.trigger("click");

        expect(editor.emitted("submit")).toEqual([[{
            title: "Title",
            isPrivate: false,
            password: "",
            fragments: [
                { name: "file 0", syntax: "javascript", content: "content 0" },
                { name: "file 1", syntax: "javascript", content: "content 1" }
            ]
        }]]);
    });

    it("shows a paste of someone else read-only", async () => {
        const editor = await mountSuspended(PasteEditor, { props: { editable: false, paste: createPaste() } });

        expect(editor.get("h1").text()).toBe("Paste by someone");
        expect(editor.findAll("textarea").map(t => t.element.value)).toEqual(["const a = 1;", "b"]);
        for (const textarea of editor.findAll("textarea")) expect(textarea.element.readOnly).toBe(true);
        expect(editor.findAll("button")).toHaveLength(0);
    });

    it("doesn't insert tabs into a read-only paste", async () => {
        const editor = await mountSuspended(PasteEditor, { props: { editable: false, paste: createPaste() } });
        const textarea = editor.get("textarea");
        await textarea.trigger("keydown", { key: "Tab" });

        expect(textarea.element.value).toBe("const a = 1;");
    });

    it("adds and removes snippets when editing a paste", async () => {
        const paste = createPaste();
        const editor = await mountSuspended(PasteEditor, { props: { loggedIn: true, paste } });
        await button(editor, "Add snippet")!.trigger("click");
        expect(snippets(editor)).toHaveLength(3);
        await button(editor, "Remove last")!.trigger("click");
        await button(editor, "Remove last")!.trigger("click");

        expect(snippets(editor)).toHaveLength(1);
        // the paste belongs to the page
        expect(paste).toEqual(createPaste());
    });

    it("keeps the snippets when editing a paste", async () => {
        const paste = createPaste();
        const editor = await mountSuspended(PasteEditor, { props: { loggedIn: true, paste, submitText: "Re-Paste !" } });
        await button(editor, "Re-Paste !")!.trigger("click");

        expect(editor.emitted("submit")![0]).toEqual([expect.objectContaining({ title: "Paste", fragments: createPaste().fragments })]);
    });
});
