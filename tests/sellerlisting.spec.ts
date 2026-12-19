import {expect, test, type Locator, type Page} from "@playwright/test";

const plumbing = {id: "p", name: "Oak Plumbing", category: "Plumbers", categories: ["Boilers", "Bathrooms"]};
const electric = {id: "e", name: "Bright Electric", category: "Electricians", categories: ["Lighting", "Bathrooms"]};

async function publish(page: Page, sellers: unknown[]) {
    await page.evaluate(rows => {
        window.dispatchEvent(new CustomEvent("reactedge:seller-results", {
            detail: {sellers: rows, center: {lat: 50.72, lng: -1.92}},
        }));
    }, sellers);
}

let widget: Locator;
let status: Locator;
let names: Locator;
let filters: Locator;
let reset: Locator;

function category(name: string) {
    return filters.getByRole("button", {name, exact: true});
}

async function loadListing(page: Page, theme?: string) {
    await page.route("**/default.json*", route => route.fulfill({
        json: {data: {title: "Local sellers", theme}},
    }), {times: 1});
    await page.goto("/");
    await expect(status).toBeVisible();
}

test.beforeEach(async ({page}) => {
    widget = page.locator("sellerlisting-widget").first();
    status = widget.getByRole("status");
    names = widget.getByRole("heading", {level: 3});
    filters = widget.getByRole("group");
    reset = filters.getByRole("button", {name: /^All (categories|trades)$/});
    await loadListing(page);
});

test("Display the listing title defined in the contract.", async () => {
    await expect(widget.getByRole("heading", {level: 2})).toHaveText("Local sellers");
});

test("Request existing seller search results when the widget loads.", async ({page}) => {
    await page.addInitScript(row => {
        window.addEventListener("reactedge:request-seller-results", () => {
            window.dispatchEvent(new CustomEvent("reactedge:seller-results", {detail: {sellers: [row]}}));
        });
    }, electric);
    await loadListing(page);
    await expect(names).toHaveText([electric.name]);
});

test("Invite visitors to perform a search when no results have been received.", async () => {
    await expect(status).toHaveText("Search to see matching traders.");
    await expect(names).toHaveCount(0);
});

test("Display seller search results received from the host website or another widget.", async ({page}) => {
    await publish(page, [electric, plumbing]);
    await expect(names).toHaveText([electric.name, plumbing.name]);
    await publish(page, [null]);
    await publish(page, [plumbing, plumbing]);
    await expect(names).toHaveText([electric.name, plumbing.name]);
    await publish(page, [plumbing]);
    await expect(names).toHaveText([plumbing.name]);
});

test("Indicate the number of sellers currently displayed.", async ({page}) => {
    await publish(page, [electric, plumbing]);
    await expect(status).toHaveText("2 sellers");
    await category(plumbing.category).click();
    await expect(status).toHaveText("1 seller");
    await reset.click();
    await expect(status).toHaveText("2 sellers");
});

test("Inform visitors when a search returns no matching sellers.", async ({page}) => {
    await publish(page, [electric]);
    await expect(names).toHaveCount(1);
    await publish(page, []);
    await expect(status).toHaveText("No sellers found.");
    await expect(names).toHaveCount(0);
    await expect(filters).toHaveCount(0);
});

test("Display each seller's name, primary category and additional specialities when provided.", async ({page}) => {
    await publish(page, [plumbing, {...electric, categories: [electric.category]}]);
    const cards = widget.locator(".sellerCard");
    await expect(cards.locator(".sellerCategory")).toHaveText([plumbing.category, electric.category]);
    await expect(cards.getByRole("heading")).toHaveText([plumbing.name, electric.name]);
    await expect(cards.first().getByRole("listitem")).toHaveText(plumbing.categories);
    await expect(cards.last().getByRole("list")).toHaveCount(0);
});

test("Display each seller's description and distance in kilometres when provided.", async ({page}) => {
    await publish(page, [
        {...plumbing, description: "Boiler servicing", distance: 0},
        {...electric, description: "Lighting installation", distance: 3.75},
    ]);
    const cards = widget.locator(".sellerCard");
    await expect(cards.first()).toContainText("Boiler servicing");
    await expect(cards.first()).toContainText("0.0 km away");
    await expect(cards.last()).toContainText("Lighting installation");
    await expect(cards.last()).toContainText("3.8 km away");
});

test("Allow visitors to visit a seller's website when a website address is provided.", async ({page, context}) => {
    const website = "https://seller.example.test/";
    await context.route(website, route => route.fulfill({body: "Seller website"}));
    await publish(page, [{...plumbing, website}, {...electric, website: "javascript:alert(1)"}, {
        id: "c", name: "Kit", category: "Painting",
    }]);
    const link = widget.getByRole("link");
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAccessibleName("Visit Oak Plumbing");
    await expect(link).toHaveAttribute("href", website);
    const popup = page.waitForEvent("popup");
    await link.click();
    await expect(await popup).toHaveURL(website);
});

const artists = [
    {id: "a", name: "Ada", category: "Painting", categories: ["Oil"]},
    {id: "b", name: "Kit", category: "Painting", categories: ["Oil", "Watercolour"]},
    {id: "c", name: "Theo", category: "Ceramics", categories: ["Painting"]},
];

test("Generate category filters from the primary categories of the received sellers.", async ({page}) => {
    await publish(page, artists);
    await expect(filters.getByRole("button")).toHaveCount(3);
    await expect(reset).toHaveAttribute("aria-pressed", "true");
    await expect(category("Painting")).toBeVisible();
    await expect(category("Ceramics")).toBeVisible();
});

test("Display the associated specialities for each category filter when available.", async ({page}) => {
    await publish(page, artists);
    await expect(category("Painting")).toHaveAccessibleDescription("Oil · Watercolour");
    await expect(category("Painting").getByText("Oil · Watercolour")).toBeVisible();
    await expect(category("Ceramics")).toHaveAccessibleDescription("Painting");
    await publish(page, [{id: "d", name: "Iris", category: "Drawing"}]);
    await expect(category("Drawing")).toBeVisible();
    await expect(filters.getByText("Oil · Watercolour")).toHaveCount(0);
});

test("Allow visitors to filter sellers by their primary category.", async ({page}) => {
    await publish(page, artists);
    await category("Painting").press("Space");
    await expect(category("Painting")).toHaveAttribute("aria-pressed", "true");
    await expect(reset).toHaveAttribute("aria-pressed", "false");
    await expect(names).toHaveText(["Ada", "Kit"]);
    await category("Ceramics").click();
    await expect(names).toHaveText(["Theo"]);
});

test("Allow visitors to clear the selected category and display all received sellers.", async ({page}) => {
    await publish(page, [electric, plumbing]);
    await category(plumbing.category).click();
    await expect(names).toHaveText([plumbing.name]);
    await reset.click();
    await expect(reset).toHaveAttribute("aria-pressed", "true");
    await expect(names).toHaveText([electric.name, plumbing.name]);
});

test("Reset the selected category when new search results are received.", async ({page}) => {
    await publish(page, [electric, plumbing]);
    await category(electric.category).click();
    await expect(names).toHaveText([electric.name]);
    await publish(page, [plumbing, electric]);
    await expect(reset).toHaveAttribute("aria-pressed", "true");
    await expect(names).toHaveText([plumbing.name, electric.name]);
});

async function checkPosition(position: "above" | "beside") {
    const group = await filters.boundingBox();
    const grid = await widget.locator(".sellerGrid").boundingBox();
    if (!group || !grid) throw new Error("Missing filters or results");
    if (position === "above") {
        expect(group.y + group.height).toBeLessThanOrEqual(grid.y);
    } else {
        expect(group.x + group.width).toBeLessThanOrEqual(grid.x);
        expect(group.y).toBeLessThan(grid.y + grid.height);
        expect(grid.y).toBeLessThan(group.y + group.height);
    }
}

async function checkLayout(page: Page, theme?: string) {
    await page.setViewportSize({width: 1280, height: 800});
    await loadListing(page, theme);
    await publish(page, [electric, plumbing]);
    await expect(names).toHaveCount(2);
    await checkPosition(theme === "vertical" ? "beside" : "above");
    await expect(category(electric.category)).toHaveAccessibleDescription("Bathrooms · Lighting");
    await category(electric.category).press("Space");
    await expect(names).toHaveText([electric.name]);
    await page.setViewportSize({width: 320, height: 640});
    await checkPosition("above");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await reset.click();
    await expect(names).toHaveCount(2);
    await publish(page, [plumbing, {...electric, categories: ["Electrical fault finding"]}]);
    await expect(category(electric.category)).toHaveAccessibleDescription("Electrical fault finding");
    await category(electric.category).click();
    await expect(status).toHaveText("1 seller");
}

test("Display category filters above the results when the layout is default or unspecified in the contract.", async ({page}) => {
    await test.step("Unspecified layout", () => checkLayout(page));
    await test.step("Explicit default layout", () => checkLayout(page, "default"));
});

test("Display category filters beside the results when the vertical layout is configured, moving them above the results when space is insufficient.", async ({page}) => {
    await checkLayout(page, "vertical");
});

async function snapshot(page: Page, sellerIds: unknown[]) {
    await page.evaluate(ids => {
        window.dispatchEvent(new CustomEvent("reactedge:bookmarks", {detail: {sellerIds: ids}}));
    }, sellerIds);
}

function savePlumbing() {
    return widget.getByRole("button", {name: "Save Oak Plumbing"});
}

test("Request existing seller bookmarks from the host website when the widget loads.", async ({page}) => {
    await page.addInitScript(id => {
        window.addEventListener("reactedge:request-bookmarks", () => {
            window.dispatchEvent(new CustomEvent("reactedge:bookmarks", {detail: {sellerIds: [id]}}));
        });
    }, plumbing.id);
    await loadListing(page);
    await publish(page, [electric, plumbing]);
    await expect(savePlumbing()).toHaveAttribute("aria-pressed", "true");
    await expect(widget.getByRole("button", {name: "Save Bright Electric"})).toHaveAttribute("aria-pressed", "false");
});

test("Display bookmark controls only when the host website supplies bookmark information.", async ({page}) => {
    await publish(page, [{...plumbing, name: "Oak Plumbing and Heating Services", category: "Heating engineers"}]);
    await expect(names).toHaveCount(1);
    const button = widget.getByRole("button", {name: /Save Oak Plumbing/});
    await expect(button).toHaveCount(0);
    await snapshot(page, [null]);
    await expect(button).toHaveCount(0);
    await snapshot(page, []);
    await expect(button).toBeVisible();
    await snapshot(page, [plumbing.id]);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    for (const width of [320, 1024]) {
        await page.setViewportSize({width, height: 720});
        await button.click({trial: true});
        const name = await names.boundingBox();
        const save = await button.boundingBox();
        if (!save || !name) throw new Error("Missing seller card content");
        const separate = save.y + save.height <= name.y || name.y + name.height <= save.y
            || save.x + save.width <= name.x || name.x + name.width <= save.x;
        expect(separate).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
});

test("Allow visitors to request that a seller be added to or removed from their bookmarks.", async ({page}) => {
    const requests: string[] = [];
    await page.exposeFunction("recordSeller", (id: string) => requests.push(id));
    await page.evaluate(() => {
        const host = window as typeof window & {recordSeller: (id: string) => Promise<number>};
        window.addEventListener("reactedge:bookmark-seller", event => {
            void host.recordSeller((event as CustomEvent).detail.sellerId);
        });
    });
    await publish(page, [electric, plumbing]);
    await snapshot(page, []);
    await category(plumbing.category).click();
    const save = savePlumbing();
    await save.click();
    await expect.poll(() => requests).toEqual([plumbing.id]);
    await snapshot(page, [plumbing.id]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await save.press("Space");
    await expect.poll(() => requests).toEqual([plumbing.id, plumbing.id]);
    await expect(status).toHaveText("1 seller");
});

test("Update the displayed bookmark status when the host website confirms the change.", async ({page}) => {
    await publish(page, [plumbing]);
    await snapshot(page, []);
    const save = savePlumbing();
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await snapshot(page, [plumbing.id]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await expect(save).toHaveText("Saved");
    await publish(page, [electric]);
    await expect(widget.getByRole("button", {name: "Save Bright Electric"})).toHaveAttribute("aria-pressed", "false");
    await publish(page, [plumbing]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await save.click();
    await snapshot(page, [null]);
    await snapshot(page, [" "]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await snapshot(page, []);
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await expect(save).toHaveText("Save");
});
