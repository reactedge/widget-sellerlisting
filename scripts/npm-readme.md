# @reactedge/sellerlisting

Install with `pnpm add -E @reactedge/sellerlisting` in a React 19 Next.js app using
the ReactEdge adapter. The app supplies React and React DOM. The adapter
calls the named `Widget` export. Keep the store manifest and runtime settings
outside the package.

The package also exports `WidgetComponent` and `./styles.css`. Provide a store manifest with a `data.title` contract field and mount Seller Finder alongside the listing. Results arrive via `reactedge:seller-results`.

For an existing store with a direct index.js entry, run this ESM preparation
step from the frontend before Next.js starts. Use a staging store first.

```js
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
const resolve = createRequire(import.meta.url).resolve;
const store = process.env.STORE_NAME;
if (!store || !/^[a-zA-Z0-9_-]+$/.test(store)) throw new Error("Set STORE_NAME");
const dir = `../reactedge/${store}/release/source/sellerlisting`;
await mkdir(dir, { recursive: true });
await copyFile(resolve("@reactedge/sellerlisting"), dir + "/index.js");
await copyFile(resolve("@reactedge/sellerlisting/styles.css"), dir + "/widget-sellerlisting.css");
```

From `widgets/sellerlisting` in the platform checkout, run `npm run test:package`
and `npm pack ./dist/npm` to build a local tarball.

## Typed imports

Use the named `Widget` export from `@reactedge/sellerlisting` for mounting and `WidgetComponent` from `@reactedge/sellerlisting/ssr` for the preview. Both entries include TypeScript declarations. Build from the platform checkout with the shared npm package preset.
