// Loaded into the app processes with --import, sends their requests for GitHub to the fake one
const realFetch = globalThis.fetch;

globalThis.fetch = (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    return realFetch(url.replace(/^https:\/\/(api\.)?github\.com/, process.env.FAKE_GITHUB_URL), init);
};
