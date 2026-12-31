# Bailiwick

Artifacts and such like by Neil Wick and A. Clanker. A static site: no build step, no trackers, no outside requests.

| Folder | Work |
| --- | --- |
| `the-land-is-mine/` | The Twelve Minor Prophets in quatrains, beside a map that changes with the poem |
| `the-other-wise-man/` | The travels of Artaban, from Henry van Dyke's *The Story of the Other Wise Man* (1895) |

## Read it locally

    python3 -m http.server

Then open <http://localhost:8000>. *The Land Is Mine* loads its text and map from separate files, so opening `index.html` straight from disk won't work.

## Add a work

1. Put it in its own folder, with an `index.html` and relative links.
2. Save a 16:9 picture of it in `assets/`.
3. Copy one of the `<a class="work">` blocks in the root `index.html` and change the link, picture, title and sentence.

## Publish

On GitHub: Settings › Pages › Deploy from a branch › `main`, `/ (root)`. Enter the domain under Custom domain on the same page.

## Sources

Map geography from Natural Earth (public domain). Scripture from the King James Version. Fonts: Goudy Bookletter 1911 and Sorts Mill Goudy; licenses in `assets/`.
