import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/*
    OpenSSL "Salted__" format: base64("Salted__" + salt + AES-256-CBC ciphertext).
    Pastes already in storage were written in this format by crypto-js, don't change it without migrating them.
*/
const MAGIC = Buffer.from("Salted__");
const SALT_LENGTH = 8;
const KEY_LENGTH = 32;
const IV_LENGTH = 16;

// OpenSSL EVP_BytesToKey, MD5 with a single iteration
function deriveKeyAndIv(password: string, salt: Buffer): { key: Buffer, iv: Buffer } {
    const passwordBytes = Buffer.from(password, "utf8");
    let block = Buffer.alloc(0);
    let derived = Buffer.alloc(0);

    while (derived.length < KEY_LENGTH + IV_LENGTH) {
        block = createHash("md5").update(block).update(passwordBytes).update(salt).digest();
        derived = Buffer.concat([derived, block]);
    }

    return {
        key: derived.subarray(0, KEY_LENGTH),
        iv: derived.subarray(KEY_LENGTH, KEY_LENGTH + IV_LENGTH)
    };
}

export function encryptPaste(text: string, password: string): string {
    const salt = randomBytes(SALT_LENGTH);
    const { key, iv } = deriveKeyAndIv(password, salt);
    const cipher = createCipheriv("aes-256-cbc", key, iv);

    return Buffer.concat([MAGIC, salt, cipher.update(text, "utf8"), cipher.final()]).toString("base64");
}

export function decryptPaste(encrypted: string, password: string): string {
    const data = Buffer.from(encrypted, "base64");
    const headerLength = MAGIC.length + SALT_LENGTH;

    if (!data.subarray(0, MAGIC.length).equals(MAGIC)) {
        throw new Error("Unknown encrypted paste format");
    }

    const { key, iv } = deriveKeyAndIv(password, data.subarray(MAGIC.length, headerLength));
    const decipher = createDecipheriv("aes-256-cbc", key, iv);

    return Buffer.concat([decipher.update(data.subarray(headerLength)), decipher.final()]).toString("utf8");
}
