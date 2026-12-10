import type { TestProject } from "vitest/node";
import { startPostgres } from "./postgres.ts";

declare module "vitest" {
    export interface ProvidedContext {
        pgPort: number
    }
}

// Runs once per test run
export default async function setup(project: TestProject) {
    const postgres = await startPostgres();
    project.provide("pgPort", postgres.port);

    return postgres.stop;
}
