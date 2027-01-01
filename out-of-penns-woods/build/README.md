# How the map was made

Working scripts, kept as a record. They read downloads that are not in this repo, so they show the method and will not run as they stand.

1. `urls.py`, `dem.py`: heights from NOAA's global DEM mosaic, fetched as twelve images whose three color bands hold metres, and joined into three grids (wide, Pennsylvania, southeast).
2. `bake.py`: the shaded relief.
3. `burn.py`, `hydro.py`: rivers traced by filling the grid and following the water downhill. Dams and narrow gorges block a river at this grain, so the surveyed channels of the USGS National Hydrography Dataset are cut into the ground first. `banks.py` takes the banks of the lower Delaware and Susquehanna from the same survey.
4. `cty.py`, `cty2.py`, then mapshaper: counties from the Newberry atlas, as a TopoJSON.
5. `geor.py`, `warp.py`, `warp_se.py`: the 1775 map, stretched over 58 matched places.
6. `streams.txt`, `named.py`: the stream names, each with its mouth and the size of its basin. `build.py` pairs each name with a traced line and checks it along its length against the survey.
7. `build.py`, `places.py`: roads, purchases, towns and names, written with everything else to `geo.json`.

To change the words, edit `text.txt`. The notes at its head explain the marks.
