// Headers can't contain characters like "ł", so text is sent as UTF-8 bytes. The api decodes it
export function encodeHeader(value: string): string {
    return Array.from(new TextEncoder().encode(value), byte => String.fromCharCode(byte)).join("");
}
