# Seller Listing

A standard ReactEdge widget that displays the latest search results and filters them locally. It needs no map, service, API key or Seller Finder instance. Set the heading with `data.title` in `public/default.json`.

## Themes

Omit `data.theme` or set it to `"default"` for icon buttons above the cards.
Set `data.theme` to `"vertical"` for numbered category buttons to the left of the cards.
In containers narrower than 44rem the vertical list moves above the results.

Both layouts filter by the primary `category` only. Each button lists distinct subcategories under its label.

## Try the widget

Run `npm run dev --workspace widget-sellerlisting` from the platform root. Open the Vite URL and wait for “Search to see matching traders.” Paste this setup into the browser console.

```js
const traders = [
  {
    id: "p1", name: "Oak Plumbing", category: "Plumbers",
    categories: ["Boilers", "Bathrooms"], distance: 2.4,
    description: "Boiler servicing and bathroom installations.",
    website: "https://example.com/plumbing"
  },
  {
    id: "e1", name: "Bright Electric", category: "Electricians",
    categories: ["Lighting", "Bathrooms"], distance: 3.1,
    description: "Lighting and bathroom wiring."
  },
  {
    id: "e2", name: "Harbour Solar", category: "Electricians",
    categories: ["Solar panels"], distance: null
  }
];

function showSellers(sellers) {
  window.dispatchEvent(new CustomEvent("reactedge:seller-results", {
    detail: { sellers }
  }));
}
```

Run each example separately on the same page.

| Scenario | Console command | Expected result |
| --- | --- | --- |
| No results | `showSellers([])` | “No sellers found.” Previous cards and filters disappear. |
| One result | `showSellers([traders[0]])` | Oak Plumbing, its specialities, distance and website. |
| Several results | `showSellers(traders)` | All three sellers in the supplied order. |
| Browse by trade | `showSellers(traders)` | Bathrooms appears under both trades. Choose **Plumbers** for Oak Plumbing. Choose **Electricians** for Bright Electric and Harbour Solar. Choose **All trades** to restore all three. |

Each valid event replaces the list and resets the selection. Filtering never triggers a search.

## Connect a search publisher

Seller Finder currently keeps results internally. It does not publish this event yet. A host or future search publisher can pass the whole successful Seller Finder result as `detail`. The listing ignores `center`, coordinates and other unused fields.

```js
let latestResult;

function publishResult(result) {
  if (!result) return;
  latestResult = result;
  window.dispatchEvent(new CustomEvent("reactedge:seller-results", {
    detail: result
  }));
}

function replayResult() {
  publishResult(latestResult);
}

window.addEventListener("reactedge:request-seller-results", replayResult);
// After a successful search, call publishResult(result).
// On publisher teardown, call the following.
// window.removeEventListener("reactedge:request-seller-results", replayResult);
```

Following Intent Discovery’s event pattern, each listing subscribes on `window` before requesting a replay on mount. Events reach every listing in that window. Without a publisher handling the request, earlier events are lost. Server rendering shows the waiting state.

Each seller requires a unique string `id`, a `name` and a primary `category`. Optional `categories` adds more speciality names. Matching uses the exact trimmed label. Optional fields include `description`, an HTTP(S) `website` and a nonnegative `distance` in kilometres, as returned by Seller Finder. Missing or null distances are hidden. Invalid links are omitted. Malformed results and duplicate IDs leave the last valid listing intact.

## Connect bookmarks

The host owns storage and the Saved view. Each listing listens on `window` before requesting the current set on mount. Publish an initial snapshot as well if the host starts after the widget.

| Window CustomEvent | Sender | detail |
| --- | --- | --- |
| `reactedge:request-bookmarks` | Widget | None |
| `reactedge:bookmarks` | Host | `{ sellerIds: ["p1", "e2"] }` |
| `reactedge:bookmark-seller` | Widget | `{ sellerId: "p1" }` |

Send all saved IDs, including sellers outside the current results. An empty array enables Save on every card. Without a valid snapshot the controls stay hidden. The widget ignores invalid snapshots and waits for the host to confirm changes. Bookmark updates preserve the current speciality filter.

Try this in-memory host with the examples above.

```js
const saved = new Set();
function publishBookmarks() {
  window.dispatchEvent(new CustomEvent("reactedge:bookmarks", {
    detail: { sellerIds: [...saved] }
  }));
}
function toggleBookmark({detail: {sellerId}}) {
  if (!saved.delete(sellerId)) saved.add(sellerId);
  publishBookmarks();
}
window.addEventListener("reactedge:request-bookmarks", publishBookmarks);
window.addEventListener("reactedge:bookmark-seller", toggleBookmark);
publishBookmarks();
// On teardown, remove both listeners.
```

## Verify

Run `mise run widget-test -- sellerlisting` from the platform root with Playwright Chromium installed. The tests use the shared local launcher and exercise the browser event binding without a search service.
