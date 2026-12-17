import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { checkNpmPackage } from "../../../packages/widget-build/shared-resources/widget-preset/testNpmPackage.mjs";
import { Widget, WidgetComponent } from "../dist/npm/index.js";
import { WidgetComponent as Preview } from "../dist/npm/ssr.js";

const id = checkNpmPackage({ css: true });
assert.equal(typeof Widget, "function");
assert.equal(typeof WidgetComponent, "function");

const props = { contract: { data: { title: "Browse tutors" } } };
const html = renderToStaticMarkup(createElement(Preview, props));
assert.match(html, /Browse tutors/);
assert.ok(html.includes(`reactedge-${id}`));
