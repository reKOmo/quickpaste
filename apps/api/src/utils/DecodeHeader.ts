const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const ENCODED_PREFIX = /^UTF-8''/i;

// Accepts percent-encoded text marked with UTF-8'' (RFC 8187), used by the web app, and plain text.
// Node reads header bytes as latin1, so plain text sent as UTF-8 has to be decoded. Clients that really sent latin1 still work
export function decodeHeader(value: string): string {
    try {
        if (ENCODED_PREFIX.test(value)) return decodeURIComponent(value.replace(ENCODED_PREFIX, ""));
        return utf8.decode(Buffer.from(value, "latin1"));
    } catch {
        return value;
    }
}
