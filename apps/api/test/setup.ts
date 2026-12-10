import { beforeEach } from "vitest";
import { databaseEnv, resetDatabase } from "../../../packages/test-utils/src/database.ts";
import { s3 } from "./helpers";

// the app reads its config on import, so this has to be set before any test file loads it
Object.assign(process.env, databaseEnv, {
    AWS_ACCESS_KEY_ID: "test",
    AWS_SECRET_ACCESS_KEY: "test",
    AWS_BUCKET_NAME: "quickpaste",
    AWS_REGION: "eu-north-1",
    AWS_ENDPOINT: s3.url
});

beforeEach(async () => {
    await resetDatabase();
    s3.reset();
});
