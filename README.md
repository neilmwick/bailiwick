# Bailiwick

Artifacts and such like by Neil Wick and A. Clanker. A static site: no build step, no trackers, no outside requests.

| Folder | Work |
| --- | --- |
| `wolfe/` | *Wolfe's Keys*: maps for the books of Gene Wolfe, one folder to a book. So far `pirate-freedom/` (2007) |
| `tormance/` | *A Romance on Tormance*: an atlas of David Lindsay's *A Voyage to Arcturus* (1920), with the route and the names |
| `out-of-penns-woods/` | The settling of Pennsylvania, 1638–1878: counties, roads and record sources on a relief map |
| `the-land-is-mine/` | The Twelve Minor Prophets in quatrains, beside a map that changes with the poem |
| `the-other-wise-man/` | The travels of Artaban, from Henry van Dyke's *The Story of the Other Wise Man* (1895) |

## Read it locally

    python3 -m http.server

Then open <http://localhost:8000>. *Pirate Freedom*, *A Romance on Tormance*, *Out of Penn’s Woods* and *The Land Is Mine* load their text and maps from separate files, so opening `index.html` straight from disk won't work.

## The home page

The island is drawn by `assets/island.js` from the list of works in the root `index.html`. Each work gets a county of about the same size, filled with its own map. The same list always draws the same island.

## Add a work

1. Put it in its own folder, with an `index.html` and relative links.
2. Give it the way back. After its own `<style>`, add `<link rel="stylesheet" href="../assets/bar.css">`, and as the first thing in its `<body>`, `<a class="bar" href="../">Back to Bailiwick</a>`. The strip takes the work's colors from `--paper` and `--ink`, or from `--bar-ground` and `--bar-ink` if it sets them.
3. Save a picture of its map without lettering, about 1300 pixels wide, as `assets/<folder>-ground.webp`.
4. Copy one of the `<li>` items in the root `index.html` and change the link, the picture, the title and the sentence. `data-focus` picks the part of the picture that fills the county.

## Change a script

Raise the number after `?v=` wherever a page loads it. Browsers keep old copies of scripts for a while, and a new page running an old script breaks.

## Publish

On GitHub: Settings › Pages › Deploy from a branch › `main`, `/ (root)`. Enter the domain under Custom domain on the same page.

## Redraw the Tormance map

    node tormance/build/build-map.js

writes `tormance/map.svg`, the survey, and `node tormance/build/build-panorama.js` writes `tormance/panorama.svg`, the picture at the head of the page. The road is in `tormance/build/route.json`, in miles east and north of Maskull's landing. The three `strip-*.webp` overviews and `assets/tormance-ground.webp` are renderings of the same sheet and need making again if it changes.

## Wolfe's Keys

The arrow in the corner of the home page slides the chart over to a second one, a chain of islands for the books of Gene Wolfe. It is the same page, at `#wolfe`. `assets/keys.js` draws the chain from the `#keys` list in the root `index.html` and works the crossing.

To chart a book that is marked "Coming soon":

1. Give it a folder inside `wolfe/`, with an `index.html`. Its way back is `<a class="bar" href="../../#wolfe">Back to Wolfe’s Keys</a>`, and shared files are at `../../assets/`.
2. Save its picture as `assets/<book>-ground.webp`, as for any work.
3. In the list, give its `<a>` an `href`, `data-ground` and `data-focus`, and take out the "Coming soon" line. The island fills in.

In *Pirate Freedom*, `voyage.js` holds the places, the courses and the words; `chart.js` draws them. `build/geo.py` makes `geo.json`, the ground, and says at its head what it needs.

## Sources

Map geography from Natural Earth (public domain). For *Out of Penn’s Woods*: county boundaries from the Newberry Library's *Atlas of Historical County Boundaries* (CC0), heights from NOAA, streams from the USGS National Hydrography Dataset (public domain), and the 1775 map of Pennsylvania from the Library of Congress, Geography and Map Division. Scripture from the King James Version. *A Voyage to Arcturus* from Project Gutenberg, no. 1329. For *Pirate Freedom*: coastlines from GSHHS (Wessel and Smith, LGPL), hills placed from NOAA's ETOPO1, and short quotations from the novel, copyright 2007 by Gene Wolfe. Fonts: Goudy Bookletter 1911, Sorts Mill Goudy, Federant and IM Fell English; licenses in `assets/`.
