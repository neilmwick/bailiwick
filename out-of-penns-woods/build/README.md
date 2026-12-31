# How the map was made

Working scripts, kept as a record. They read downloads that are not in this repo, so they show the method and will not run as they stand.

1. `urls.py`, `dem.py`: heights from NOAA's global DEM mosaic, fetched as twelve images whose three color bands hold metres, and joined into three grids (wide, Pennsylvania, southeast).
2. `bake.py`: the shaded relief.
3. `hydro.py`: rivers traced by filling the grid and following the water downhill.
4. `cty.py`, `cty2.py`, then mapshaper: counties from the Newberry atlas, as a TopoJSON.
5. `geor.py`, `warp.py`, `warp_se.py`: the 1775 map, stretched over 58 matched places.
6. `build.py`, `places.py`: roads, purchases, towns and names, written with everything else to `geo.json`.

To change the words, edit `text.txt`. The notes at its head explain the marks.
