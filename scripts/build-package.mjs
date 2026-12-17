import { createHash } from "node:crypto";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
import pkg from "../package.json" with { type: "json" };

// Reuse the adapter's ESM preset without cleaning the active store release.
const out = "dist/npm";
await build({
  configFile: "vite.npm.config.ts",
  publicDir: false,
  build: { outDir: out, emptyOutDir: true },
});

const manifest = JSON.parse(await readFile(out + "/widget-sellerlisting.manifest.json", "utf8"));
const js = await readFile(out + "/index.js");
const css = await readFile(out + "/widget-sellerlisting.css");
if (
  manifest.widget !== "sellerlisting" || manifest.version !== pkg.version ||
  manifest.filename !== "index.js" || manifest.cssFilename !== "widget-sellerlisting.css" ||
  manifest.hash !== "sha256-" + createHash("sha256").update(js).digest("base64") ||
  !js.length || !css.length
) {
  throw new Error("Seller Listing package assets do not match the release manifest");
}

const metadata = {
  name: "@reactedge/sellerlisting",
  version: pkg.version,
  description: "ReactEdge Seller Listing for the Next.js adapter",
  repository: { type: "git", url: "git+https://github.com/reactedge/widget-sellerlisting.git" },
  type: "module",
  files: ["index.js", "widget-sellerlisting.css"],
  exports: { ".": "./index.js", "./styles.css": "./widget-sellerlisting.css" },
  publishConfig: { access: "public" },
  peerDependencies: pkg.peerDependencies,
};

await copyFile("scripts/npm-readme.md", out + "/README.md");
await writeFile(out + "/package.json", JSON.stringify(metadata, null, 2) + "\n");
