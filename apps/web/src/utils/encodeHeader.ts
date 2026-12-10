// Headers can't contain characters like "ł" and spaces around the value get removed, so text is
// percent-encoded and marked like in RFC 8187. The api decodes it
export function encodeHeader(value: string): string {
    return "UTF-8''" + encodeURIComponent(value);
}
