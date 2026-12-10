import { beforeEach } from "vitest";
import { databaseEnv, resetDatabase } from "../../../packages/test-utils/src/database.ts";

// the app reads its config on import, so this has to be set before any test file loads it
Object.assign(process.env, databaseEnv, {
    JWT_SECRET_KEY: "test-secret"
});

beforeEach(resetDatabase);
