import {expect, test, type Page} from "@playwright/test";

const plumbing = {id: "p", name: "Oak Plumbing", category: "Plumbers", categories: ["Boilers", "Bathrooms"]};
const electric = {id: "e", name: "Bright Electric", category: "Electricians", categories: ["Lighting", "Bathrooms"]};

async function publish(page: Page, sellers: unknown[]) {
    await page.evaluate(rows => {
        window.dispatchEvent(new CustomEvent("reactedge:seller-results", {
            detail: {sellers: rows, center: {lat: 50.72, lng: -1.92}},
        }));
    }, sellers);
}

test("The seller listing distinguishes waiting, empty, single and cleared results", async ({page}) => {
    await page.goto("/");
    const status = page.getByRole("status");
    await expect(status).toHaveText("Search to see matching traders.");
    await publish(page, []);
    await expect(status).toHaveText("No sellers found.");
    await publish(page, [{...plumbing, distance: 0, website: "https://example.com/"}]);
    await expect(status).toHaveText("1 seller");
    await expect(page.getByText("0.0 km away")).toBeVisible();
    await expect(page.getByRole("link")).toHaveAttribute("href", "https://example.com/");
    await publish(page, []);
    await expect(page.getByRole("heading", {level: 3})).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
});

test("Seller cards show the main trade above the name and only additional specialities as chips", async ({page}) => {
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [plumbing, {...electric, categories: [electric.category]}]);
    const cards = page.locator(".sellerCard");
    await expect(cards.locator("header p")).toHaveText([plumbing.category, electric.category]);
    await expect(cards.locator("header p + h3")).toHaveText([plumbing.name, electric.name]);
    await expect(cards.first().getByRole("listitem")).toHaveText(plumbing.categories);
    await expect(cards.last().getByRole("list")).toHaveCount(0);
});

test("The seller listing filters by primary category and resets when new results arrive", async ({page}) => {
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [electric, plumbing]);
    const names = page.getByRole("heading", {level: 3});
    await expect(page.getByRole("heading", {name: "Browse by trade"})).toBeVisible();
    const group = page.getByRole("group", {name: "Browse by trade"});
    const trade = (name: string) => group.getByRole("button", {name, exact: true});
    await expect(group.locator("button svg")).toHaveCount(3);
    await expect(trade("All trades")).toHaveAttribute("aria-pressed", "true");
    await expect(names).toHaveText([electric.name, plumbing.name]);
    await trade("Plumbers").press("Space");
    await expect(trade("Plumbers")).toHaveAttribute("aria-pressed", "true");
    await expect(trade("All trades")).toHaveAttribute("aria-pressed", "false");
    await expect(names).toHaveText([plumbing.name]);
    await trade("Electricians").click();
    await expect(names).toHaveText([electric.name]);
    await trade("All trades").click();
    await expect(names).toHaveCount(2);
    await trade("Electricians").click();
    await publish(page, [plumbing]);
    await expect(trade("All trades")).toHaveAttribute("aria-pressed", "true");
    await expect(names).toHaveText([plumbing.name]);
});

test("The seller listing requests cached results after subscribing and ignores invalid updates", async ({page}) => {
    await page.addInitScript(row => {
        window.addEventListener("reactedge:request-seller-results", () => {
            window.dispatchEvent(new CustomEvent("reactedge:seller-results", {detail: {sellers: [row]}}));
        });
    }, {...electric, website: "javascript:alert(1)"});
    await page.goto("/");
    await expect(page.getByText(electric.name)).toBeVisible();
    await expect(page.getByRole("link")).toHaveCount(0);
    await publish(page, [null]);
    await publish(page, [plumbing, plumbing]);
    await expect(page.getByRole("heading", {level: 3})).toHaveText([electric.name]);
});

test("Seller trade filters wrap on small screens without horizontal scrolling", async ({page}) => {
    await page.setViewportSize({width: 320, height: 640});
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [plumbing, {...electric, categories: ["Electrical fault finding"]}]);
    const button = page.getByRole("button", {name: "Electricians"});
    await expect(button.locator("small")).toHaveText("Electrical fault finding");
    await expect(button).toBeVisible();
    expect(await button.evaluate(el => el.clientHeight)).toBeGreaterThanOrEqual(96);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await button.click();
    await expect(page.getByRole("status")).toHaveText("1 seller");
});

test("The seller listing requests saved bookmarks on load and sends the selected seller ID to the host", async ({page}) => {
    await page.addInitScript(() => {
        const ids = new Set(["p"]);
        function publishBookmarks() {
            window.dispatchEvent(new CustomEvent("reactedge:bookmarks", {
                detail: {sellerIds: [...ids]},
            }));
        }
        window.addEventListener("reactedge:request-bookmarks", publishBookmarks);
        window.addEventListener("reactedge:bookmark-seller", event => {
            const {sellerId} = (event as CustomEvent).detail;
            if (!ids.delete(sellerId)) ids.add(sellerId);
            publishBookmarks();
        });
    });
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [electric, plumbing]);
    const save = page.getByRole("button", {name: "Save Oak Plumbing"});
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", {name: "Plumbers", exact: true}).click();
    await save.press("Space");
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("status")).toHaveText("1 seller");
    await save.click();
    await expect(save).toHaveText("Saved");
    await publish(page, [electric]);
    await expect(page.getByRole("button", {name: "Save Bright Electric"})).toHaveAttribute("aria-pressed", "false");
    await publish(page, [plumbing]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
});

test("Seller bookmarks wait for host confirmation and ignore malformed updates", async ({page}) => {
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [plumbing]);
    const save = page.getByRole("button", {name: "Save Oak Plumbing"});
    await expect(save).toHaveCount(0);
    const snapshot = (sellerIds: unknown[]) => page.evaluate(ids => {
        window.dispatchEvent(new CustomEvent("reactedge:bookmarks", {detail: {sellerIds: ids}}));
    }, sellerIds);
    await snapshot([]);
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await snapshot(["p"]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await snapshot([null]);
    await snapshot([" "]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await snapshot([]);
    await expect(save).toHaveAttribute("aria-pressed", "false");
});

test("Seller bookmarks stay at the top right above long seller names", async ({page}) => {
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [{...plumbing, name: "Oak Plumbing and Heating Services", category: "Heating engineers"}]);
    await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent("reactedge:bookmarks", {detail: {sellerIds: ["p"]}}));
    });
    const button = page.getByRole("button", {name: /Save Oak Plumbing/});
    await expect(button).toHaveCSS("position", "absolute");
    for (const width of [320, 1024]) {
        await page.setViewportSize({width, height: 720});
        const card = await page.locator(".sellerCard").boundingBox();
        const name = await page.getByRole("heading", {level: 3}).boundingBox();
        const save = await button.boundingBox();
        if (!card || !save || !name) throw new Error("Missing seller card content");
        expect(save.y - card.y).toBeCloseTo(13, 0);
        expect(card.x + card.width - save.x - save.width).toBeCloseTo(13, 0);
        expect(save.y + save.height).toBeLessThanOrEqual(name.y);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
});

test("Vertical seller filters sit beside cards and stack above them in narrow containers", async ({page}) => {
    await page.route("**/default.json*", route => route.fulfill({
        json: {data: {title: "Browse specialities", theme: "vertical"}},
    }));
    await page.goto("/");
    await expect(page.getByRole("status")).toBeVisible();
    await publish(page, [electric, plumbing]);
    const group = page.getByRole("group");
    const grid = page.locator(".sellerGrid");
    const reset = group.getByRole("button", {name: "All categories", exact: true});
    await expect(reset).toHaveAttribute("aria-pressed", "true");
    await expect(reset.locator("span").first()).toHaveText("01");
    await expect(group.locator("svg")).toHaveCount(0);
    const filters = await group.boundingBox();
    const results = await grid.boundingBox();
    expect(filters && results && filters.x + filters.width < results.x).toBe(true);
    await expect(group.getByRole("button")).toHaveCount(3);
    const electricians = group.getByRole("button", {name: "Electricians", exact: true});
    await expect(electricians).toHaveAccessibleDescription("Bathrooms · Lighting");
    await electricians.press("Space");
    await expect(grid.getByRole("heading")).toHaveText(electric.name);
    await page.setViewportSize({width: 320, height: 640});
    const mobile = await group.boundingBox();
    const cards = await grid.boundingBox();
    expect(mobile && cards && mobile.y + mobile.height <= cards.y).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await reset.click();
    await expect(grid.getByRole("heading")).toHaveCount(2);
});

for (const theme of ["default", "vertical"]) {
    test(`The ${theme} seller filters combine speciality details and match only the primary category`, async ({page}) => {
        await page.route("**/default.json*", route => route.fulfill({
            json: {data: {title: "Artists", theme}},
        }));
        await page.goto("/");
        await expect(page.getByRole("status")).toBeVisible();
        await publish(page, [
            {id: "a", name: "Ada", category: "Painting", categories: ["Oil"]},
            {id: "b", name: "Kit", category: "Painting", categories: ["Oil", "Watercolour"]},
            {id: "c", name: "Theo", category: "Ceramics", categories: ["Painting"]},
        ]);
        const filters = page.getByRole("group");
        await expect(filters.getByRole("button")).toHaveCount(3);
        const painting = filters.getByRole("button", {name: "Painting", exact: true});
        await expect(painting).toHaveAccessibleDescription("Oil · Watercolour");
        await painting.locator("small").click();
        await expect(page.getByRole("heading", {level: 3})).toHaveText(["Ada", "Kit"]);
        await publish(page, [{id: "d", name: "Iris", category: "Drawing"}]);
        await expect(filters.locator("small")).toHaveCount(0);
        await expect(filters.getByRole("button", {name: theme === "vertical" ? "All categories" : "All trades"})).toHaveAttribute("aria-pressed", "true");
    });
}
