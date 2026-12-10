import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Production build of the web app, in a separate directory to not touch the committed .output
const [webDirectory, outDirectory] = process.argv.slice(2);
const require = createRequire(join(webDirectory, "package.json"));
const { loadNuxt, buildNuxt } = await import(pathToFileURL(require.resolve("@nuxt/kit")).href);

const nuxt = await loadNuxt({
    cwd: webDirectory,
    dev: false,
    overrides: {
        buildDir: join(outDirectory, "nuxt"),
        nitro: { output: { dir: join(outDirectory, "output") } }
    }
});
await buildNuxt(nuxt);
await nuxt.close();
process.exit();
