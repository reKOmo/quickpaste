import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/*
    Compiles the app like `pnpm build` does and requests a path from it in a plain node process.
    The other tests run the TypeScript sources through vitest, so only this one notices type errors
    and packages that can't be loaded by the compiled CommonJS code.
*/
export async function requestFromCompiledApp(appDirectory: string, path: string): Promise<{ status: number, body: unknown }> {
    // inside node_modules, so it is git ignored and dependencies still resolve
    const outDir = join(appDirectory, "node_modules", ".cache", "test-build");
    await rm(outDir, { recursive: true, force: true });

    try {
        await run(process.execPath, [
            join(appDirectory, "node_modules", "typescript", "bin", "tsc"),
            "--outDir", outDir,
            "--composite", "false", "--incremental", "false", "--declaration", "false", "--declarationMap", "false"
        ], { cwd: appDirectory });
    } catch (err) {
        throw new Error(`Compilation failed:\n${(err as { stdout: string }).stdout}`, { cause: err });
    }

    const script = `
        const { app } = require(${JSON.stringify(join(outDir, "app.js"))});
        const server = app.listen(0, "127.0.0.1", async () => {
            const res = await fetch("http://127.0.0.1:" + server.address().port + ${JSON.stringify(path)});
            process.stdout.write(JSON.stringify({ status: res.status, body: await res.json() }), () => process.exit());
        });
    `;
    const { stdout } = await run(process.execPath, ["-e", script], { cwd: appDirectory });

    return JSON.parse(stdout);
}
