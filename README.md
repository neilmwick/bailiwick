# Bailiwick

Artifacts and such like by Neil Wick and A. Clanker. A static site: no build step, no trackers, no outside requests.

| Folder | Work |
| --- | --- |
| `tormance/` | *A Romance in Tormance*: an atlas of David Lindsay's *A Voyage to Arcturus* (1920): the planet, the route, the names |
| `the-land-is-mine/` | The Twelve Minor Prophets in quatrains, beside a map that changes with the poem |
| `the-other-wise-man/` | The travels of Artaban, from Henry van Dyke's *The Story of the Other Wise Man* (1895) |

## Read it locally

    python3 -m http.server

Then open <http://localhost:8000>. *The Land Is Mine* and *A Romance in Tormance* load their maps from separate files, so opening `index.html` straight from disk won't work.

## Add a work

1. Put it in its own folder, with an `index.html` and relative links.
2. Save a 16:9 picture of it in `assets/`.
3. Copy one of the `<a class="work">` blocks in the root `index.html` and change the link, picture, title and sentence.

## Publish

On GitHub: Settings › Pages › Deploy from a branch › `main`, `/ (root)`. Enter the domain under Custom domain on the same page.

## Redraw the Tormance map

    node tormance/build/build-map.js

writes `tormance/map.svg`. The road is in `tormance/build/route.json`, in miles east and north of Maskull's landing. The three `strip-*.webp` overviews are renderings of the same sheet and need re-shooting if it changes.

## Sources

Map geography from Natural Earth (public domain). Scripture from the King James Version. *A Voyage to Arcturus* from Project Gutenberg, no. 1329. Fonts: Goudy Bookletter 1911, Sorts Mill Goudy and Federant; licenses in `assets/`.
