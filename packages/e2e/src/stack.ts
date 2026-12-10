import { execFile, spawn, type ChildProcess } from "node:child_process";
import { openSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { compileApp } from "../../test-utils/src/compiledApp.ts";
import { startFakeS3 } from "../../test-utils/src/fakeS3.ts";
import { listen } from "../../test-utils/src/listen.ts";
import { getFreePort, startPostgres } from "../../test-utils/src/postgres.ts";
import { PORT, URL } from "./config.ts";
import { fakeGithub } from "./fakeGithub.ts";
import { createGateway } from "./gateway.ts";

// Builds and starts the whole application, the way it runs in production. Started by Playwright
const root = join(import.meta.dirname, "../../..");
const logs = join(import.meta.dirname, "../node_modules/.cache/logs");
const webOutput = join(root, "apps/web/node_modules/.cache/e2e-build");
const processes: ChildProcess[] = [];

function start(name: string, args: string[], env: Record<string, string>) {
    const log = openSync(join(logs, `${name}.log`), "w");
    const child = spawn(process.execPath, ["--import", join(import.meta.dirname, "redirectGithub.mjs"), ...args], {
        env: { PATH: process.env.PATH, FAKE_GITHUB_URL: github.url, ...env },
        stdio: ["ignore", log, log]
    });
    child.on("exit", (code) => {
        if (code) console.error(`${name} stopped with code ${code}, see ${logs}/${name}.log`);
    });
    processes.push(child);
}

await mkdir(logs, { recursive: true });
const [apiBuild, authBuild] = await Promise.all([
    compileApp(join(root, "apps/api"), "e2e-build"),
    compileApp(join(root, "apps/auth"), "e2e-build"),
    promisify(execFile)(process.execPath, [join(import.meta.dirname, "buildWeb.mjs"), join(root, "apps/web"), webOutput], {
        cwd: join(root, "apps/web"),
        env: { ...process.env, NODE_ENV: "production", NUXT_TELEMETRY_DISABLED: "1" },
        maxBuffer: Infinity
    })
]);

const postgres = await startPostgres();
const s3 = await startFakeS3();
const github = await listen(fakeGithub);
const ports = { api: await getFreePort(), auth: await getFreePort(), web: await getFreePort() };

const database = {
    PG_HOST: "127.0.0.1",
    PG_PORT: String(postgres.port),
    PG_DB_NAME: "quickpaste",
    POSTGRES_USER: "test",
    POSTGRES_PASSWORD: "test"
};
// index.js always uses port 3000
const listenOn = (build: string, port: number) => ["-e", `require(${JSON.stringify(join(build, "app.js"))}).app.listen(${port}, "127.0.0.1")`];

start("api", listenOn(apiBuild, ports.api), {
    ...database,
    AWS_ACCESS_KEY_ID: "test",
    AWS_SECRET_ACCESS_KEY: "test",
    AWS_BUCKET_NAME: "quickpaste",
    AWS_REGION: "eu-north-1",
    AWS_ENDPOINT: s3.url
});
start("auth", listenOn(authBuild, ports.auth), { ...database, JWT_SECRET_KEY: "e2e-secret" });
// same variables as in docker-compose.production.yaml
start("web", [join(webOutput, "output/server/index.mjs")], {
    NITRO_HOST: "127.0.0.1",
    NITRO_PORT: String(ports.web),
    NUXT_INTERNAL_GATEWAY_ADDRESS: URL,
    NUXT_INTERNAL_API_ADDRESS: `http://127.0.0.1:${ports.api}`,
    NUXT_AUTH_SERVICE_ADDRESS: `http://127.0.0.1:${ports.auth}`,
    NUXT_WEB_ADDRESS: URL,
    NUXT_PUBLIC_WEB_ADDRESS: URL,
    NUXT_GITHUB_CLIENT_ID: "e2e-client",
    NUXT_PUBLIC_GITHUB_CLIENT_ID: "e2e-client",
    NUXT_GITHUB_CLIENT_SECRET: "e2e-secret",
    NODE_ENV: "production"
});

const gateway = createGateway(ports).listen(PORT, "localhost");

async function stop() {
    gateway.close();
    processes.forEach(child => child.kill());
    await postgres.stop();
    process.exit();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
