import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { checkNpmPackage } from "../../../packages/widget-build/shared-resources/widget-preset/testNpmPackage.mjs";
import { Widget, WidgetComponent } from "../dist/npm/index.js";
import { WidgetComponent as Preview } from "../dist/npm/ssr.js";
import contract from "../public/default.json" with { type: "json" };

checkNpmPackage({ css: true });
assert.equal(typeof Widget, "function");
for (const Component of [WidgetComponent, Preview]) {
    const html = renderToString(createElement(Component, { contract }));
    assert.match(html, /class="reactedge-sellerlisting"/);
    assert.ok(html.includes(contract.data.title));
    assert.match(html, /Search to see matching traders\./);
}
