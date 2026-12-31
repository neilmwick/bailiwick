# Bailiwick

Artifacts and such like by Neil Wick and A. Clanker. A static site: no build step, no trackers, no outside requests.

| Folder | Work |
| --- | --- |
| `out-of-penns-woods/` | The settling of Pennsylvania, 1638–1878: counties, roads and record sources on a relief map |
| `the-land-is-mine/` | The Twelve Minor Prophets in quatrains, beside a map that changes with the poem |
| `the-other-wise-man/` | The travels of Artaban, from Henry van Dyke's *The Story of the Other Wise Man* (1895) |

## Read it locally

    python3 -m http.server

Then open <http://localhost:8000>. *Out of Penn’s Woods* and *The Land Is Mine* load their text and maps from separate files, so opening `index.html` straight from disk won't work.

## The home page

The island is drawn by `assets/island.js` from the list of works in the root `index.html`. Each work gets a county of about the same size, filled with its own map. The same list always draws the same island.

## Add a work

1. Put it in its own folder, with an `index.html` and relative links.
2. Give it the way back. After its own `<style>`, add `<link rel="stylesheet" href="../assets/bar.css">`, and as the first thing in its `<body>`, `<a class="bar" href="../">Back to Bailiwick</a>`. The strip takes the work's colors from `--paper` and `--ink`, or from `--bar-ground` and `--bar-ink` if it sets them.
3. Save a picture of its map without lettering, about 1300 pixels wide, as `assets/<folder>-ground.webp`.
4. Copy one of the `<li>` items in the root `index.html` and change the link, the picture, the title and the sentence. `data-focus` picks the part of the picture that fills the county.

## Publish

On GitHub: Settings › Pages › Deploy from a branch › `main`, `/ (root)`. Enter the domain under Custom domain on the same page.

## Sources

Map geography from Natural Earth (public domain). For *Out of Penn’s Woods*: county boundaries from the Newberry Library's *Atlas of Historical County Boundaries* (CC0), heights from NOAA, streams from the USGS National Hydrography Dataset (public domain), and the 1775 map of Pennsylvania from the Library of Congress, Geography and Map Division. Scripture from the King James Version. Fonts: Goudy Bookletter 1911 and Sorts Mill Goudy; licenses in `assets/`.
