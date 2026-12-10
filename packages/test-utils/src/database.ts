import pg from "pg";
import { inject } from "vitest";

export const databaseEnv = {
    PG_HOST: "127.0.0.1",
    PG_PORT: String(inject("pgPort")),
    PG_DB_NAME: "quickpaste",
    POSTGRES_USER: "test",
    POSTGRES_PASSWORD: "test"
};

// Connection used by the tests only, independent from the one in the tested app
export const database = new pg.Pool({
    host: databaseEnv.PG_HOST,
    port: Number(databaseEnv.PG_PORT),
    database: databaseEnv.PG_DB_NAME,
    user: databaseEnv.POSTGRES_USER,
    password: databaseEnv.POSTGRES_PASSWORD,
    max: 2
});

export async function resetDatabase() {
    await database.query("TRUNCATE users, pastes, content_modification RESTART IDENTITY CASCADE;");
    await database.query("INSERT INTO users (id, username) VALUES (0, 'Guest');");
}
