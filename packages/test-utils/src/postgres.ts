import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const INIT_SQL = new URL("../../../apps/db/init.sql", import.meta.url);

export function getFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address() as AddressInfo;
            server.close(() => resolve(port));
        });
    });
}

// Starts a throwaway Postgres with the real schema
export async function startPostgres(): Promise<{ port: number, stop: () => Promise<void> }> {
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

    return {
        port,
        async stop() {
            await postgres.stop();
            await rm(directory, { recursive: true, force: true });
        }
    };
}
