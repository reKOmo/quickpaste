const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// Node reads header bytes as latin1, so text sent as UTF-8 has to be decoded. Clients that really sent latin1 still work
export function decodeHeader(value: string): string {
    try {
        return utf8.decode(Buffer.from(value, "latin1"));
    } catch {
        return value;
    }
}
