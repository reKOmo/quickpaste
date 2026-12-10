import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import type { TestProject } from "vitest/node";

declare module "vitest" {
    export interface ProvidedContext {
        pgPort: number
    }
}

const INIT_SQL = new URL("../../../apps/db/init.sql", import.meta.url);

function getFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address() as AddressInfo;
            server.close(() => resolve(port));
        });
    });
}

// Starts a throwaway Postgres with the real schema, once per test run
export default async function setup(project: TestProject) {
    const directory = await mkdtemp(join(tmpdir(), "quickpaste-test-"));
    const port = await getFreePort();
    const postgres = new EmbeddedPostgres({
        databaseDir: join(directory, "data"),
        user: "test",
        password: "test",
        port,
        persistent: false,
        onLog: () => { },
        onError: () => { }
    });

    await postgres.initialise();
    await postgres.start();
    await postgres.createDatabase("quickpaste");

    // everything before "\c" are psql commands creating the database
    const schema = (await readFile(INIT_SQL, "utf8")).split("\\c quickpaste;")[1];
    const client = postgres.getPgClient("quickpaste", "127.0.0.1");
    await client.connect();
    await client.query(schema);
    await client.end();

    project.provide("pgPort", port);

    return async () => {
        await postgres.stop();
        await rm(directory, { recursive: true, force: true });
    };
}
