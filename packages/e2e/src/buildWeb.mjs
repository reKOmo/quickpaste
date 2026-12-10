import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Production build of the web app, in a separate directory to not touch .output
const [webDirectory, outDirectory] = process.argv.slice(2);
const require = createRequire(join(webDirectory, "package.json"));
const { loadNuxt, buildNuxt } = await import(pathToFileURL(require.resolve("@nuxt/kit")).href);

const nuxt = await loadNuxt({
    cwd: webDirectory,
    dev: false,
    overrides: {
        buildDir: join(outDirectory, "nuxt"),
        nitro: { output: { dir: join(outDirectory, "output") } },
        // tells which element differs, normally only development builds do
        vite: { define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "true" } }
    }
});
await buildNuxt(nuxt);
await nuxt.close();
process.exit();
