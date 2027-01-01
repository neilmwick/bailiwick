"""Builds ../geo.json, the ground under the chart.

    python3 geo.py <basemap_data folder> <natural-earth geojson folder>

The first is mpl_toolkits/basemap_data out of the basemap-data and basemap-data-hires wheels on PyPI
(the GSHHS coastline at every grade, and a picture of ETOPO1). The second holds ne_50m_land,
ne_10m_rivers_lake_centerlines, ne_10m_lakes and ne_10m_bathymetry_{K_200,I_2000,G_4000} from nvkelso/natural-earth-vector.

Rings are lists of whole numbers, in ten-thousandths of a degree: the first point, then steps from point to point.
"""
import sys, json, numpy as np
from shapely.geometry import Polygon, box, shape, LineString
from shapely.ops import unary_union
from shapely import make_valid
B, N = sys.argv[1], sys.argv[2]
Q = 1e4

def rings(g, tol, hole=0):
    g = g.simplify(tol) if tol else g
    for p in (getattr(g, 'geoms', None) or [g]):
        if p.geom_type == 'Polygon' and not p.is_empty:
            yield p.exterior.coords
            for h in p.interiors:
                if Polygon(h).area > hole: yield h.coords
        elif p.geom_type in ('MultiPolygon', 'GeometryCollection'): yield from rings(p, 0, hole)
        elif p.geom_type == 'LineString': yield p.coords
        elif p.geom_type == 'MultiLineString':
            for l in p.geoms: yield l.coords
def enc(cs):
    out, px, py = [], 0, 0
    for c in cs:
        x, y = round(c[0] * Q), round(c[1] * Q)
        if out and x == px and y == py: continue
        out += [x - px, y - py]; px, py = x, y
    return out
# the book's ground, not ours: Gatun Lake and the Canal are filled in, and only lakes that were there are drawn
CANAL = Polygon([(-80.15, 8.93), (-80.15, 9.24), (-79.935, 9.28), (-79.7, 9.33), (-79.55, 9.15), (-79.56, 9.0), (-79.6, 8.985), (-79.66, 8.99), (-79.8, 8.93)])
OLD = [(-85.4, 11.6, 1.2), (-86.35, 12.35, .5), (-69.4, -15.9, 1.6), (-67.1, -18.8, .8), (-67.7, 10.2, .4), (-103, 20.2, .8), (-89.2, 15.55, .5), (-88, 14.85, .3), (-71.6, 18.5, .4), (-72, 18.55, .4), (-80.85, 26.95, .5), (-89.85, 17, .4), (-62.6, -30.7, 1.2), (-83.7, 12.5, .5), (-76.9, 8, .5), (-71.9, 11.2, .6), (-71.2, 10.95, .5)]
def old(g): c = g.centroid; return c.y < -38 or any(abs(c.x - x) < d and abs(c.y - y) < d for x, y, d in OLD)
def ne(name): return [(f['properties'], shape(f['geometry'])) for f in json.load(open(f'{N}/{name}.geojson'))['features']]

meta = {}
def gshhs(grade, bb, area, kind=1):
    """Polygons of one kind (1 land, 2 lake) that touch the box, cut to it."""
    key = grade
    if key not in meta: meta[key] = [l.split() for l in open(f'{B}/gshhsmeta_{grade}.dat')]
    f = open(f'{B}/gshhs_{grade}.dat', 'rb'); b = box(*bb); out = []
    for m in meta[key]:
        if int(m[0]) != kind or float(m[1]) < area: continue
        if float(m[3]) > bb[3] or float(m[4]) < bb[1]: continue
        f.seek(int(m[5])); a = np.frombuffer(f.read(int(m[6])), '<f4').reshape(-1, 2).astype(float)
        for dx in (0, -360):
            x0, x1 = a[:, 0].min() + dx, a[:, 0].max() + dx
            if x1 < bb[0] or x0 > bb[2]: continue
            if x1 - x0 > 200: continue
            p = Polygon(a + [dx, 0])
            if not p.is_valid: p = make_valid(p)
            q = p.intersection(b)
            if not q.is_empty: out.append(q)
    return out

W = (-172, -63, 42, 69)
out = {'q': Q}
land = unary_union([g for _, g in ne('ne_50m_land')]).intersection(box(*W))
out['far'] = [enc(r) for r in rings(land, .045) if len(r) > 3]
M = (-101, -57, -56, 32.5)
# the large natural lakes, for the ground north of the middle sheet
big = [make_valid(g) for p, g in ne('ne_10m_lakes') if p['scalerank'] <= 1 and p['featurecla'] == 'Lake']
out['farlake'] = [enc(r) for g in big for r in rings(g.intersection(box(*W)), .02, .02) if len(r) > 3 and Polygon(r).area > .03]
mid = gshhs('h', M, .8); mid = [unary_union([g, CANAL]) if g.intersects(CANAL) and g.area > 1 else g for g in mid]
out['mid'] = {'box': M, 'land': [enc(r) for g in mid for r in rings(g, .008) if len(r) > 3],
              'lake': [enc(r) for g in gshhs('h', M, 60, 2) if old(g) for r in rings(g, .008)]}
NEAR = {  # name: box, tolerance, smallest island in square km
 'havana': ((-83.1, 22.75, -81.3, 23.5), .0006, .004), 'veracruz': ((-96.5, 18.85, -95.8, 19.5), .0005, .004),
 'hispaniola': ((-75.2, 17.7, -68.1, 20.35), .0016, .02), 'jamaica': ((-78.7, 17.5, -75.9, 18.75), .0009, .01),
 'virgins': ((-65.2, 18.15, -64.1, 18.85), .0004, .004), 'darien': ((-80.9, 7.2, -76.6, 9.9), .0012, .008),
 'portobelo': ((-79.85, 9.45, -79.5, 9.68), .0002, .001),
 'maracaibo': ((-72.6, 8.9, -70.2, 12.4), .0009, .01), 'pearls': ((-84.2, 11.7, -82.6, 13.1), .0005, .002),
 'galapagos': ((-92.3, -1.7, -88.9, 1.9), .0012, .02), 'strait': ((-76.2, -56.2, -64, -51.3), .005, .6),
 'lima': ((-77.9, -12.7, -76.6, -11.6), .0006, .004), 'coruna': ((-9.6, 42.9, -7.7, 43.9), .001, .01)}
out['near'] = []
for k, (bb, tol, a) in NEAR.items():
    N_ = gshhs('f', bb, a)
    if k == 'darien': N_ = [unary_union(N_ + [CANAL])]
    L = [enc(r) for g in N_ for r in rings(g, tol) if len(r) > 3]
    out['near'].append({'id': k, 'box': bb, 'land': L, 'lake': [enc(r) for g in gshhs('f', bb, 3, 2) if old(g) for r in rings(g, tol)]})
    print(k, len(L), sum(map(len, L)) // 2)
# depths: each polygon is the sea floor deeper than its name
out['deep'] = []
out['deepbox'] = CB = (-99, 5.5, -58.5, 28.5); out['deepnear'] = []
for n in ('K_200', 'I_2000', 'G_4000'):
    g = unary_union([make_valid(g) for _, g in ne('ne_10m_bathymetry_' + n)])
    out['deep'].append([enc(r) for r in rings(g.intersection(box(*W)), .05, .1) if len(r) > 5 and Polygon(r).area > .1])
    out['deepnear'].append([enc(r) for r in rings(g.intersection(box(*CB)), .012, .002) if len(r) > 5 and Polygon(r).area > .002])
riv = []
for p, g in ne('ne_10m_rivers_lake_centerlines'):
    far = p['name'] in ('Mississippi', 'Missouri', 'Ohio', 'St. Lawrence', 'Saint Lawrence', 'Allegheny', 'Rio Grande')
    if not far and g.intersects(LineString([(-120, 33), (-70, 33)])): continue  # a river cut off by the edge of the sheet is worse than none
    c = g if far else g.intersection(box(-118, -56, -34, 33))
    if c.is_empty or (p['scalerank'] > 6 and not far) or c.intersects(CANAL): continue
    for r in rings(c, .02): riv.append([1 if far else p['scalerank'], enc(r)])
out['river'] = riv
# hills: where the ETOPO1 picture is brown and rough. [lon, lat, size 1-3] at three spacings
from PIL import Image
from scipy.ndimage import uniform_filter
im = np.asarray(Image.open(f'{B}/etopo1.jpg').convert('RGB')).astype(float); H, WW = im.shape[:2]
r, gr, b = im[..., 0], im[..., 1], im[..., 2]; lum = im.mean(2)
rough = np.sqrt(np.maximum(0, uniform_filter(lum ** 2, 7) - uniform_filter(lum, 7) ** 2))
up = uniform_filter((r - gr) * (r > b + 15), 5); rough[:] = rough * (up > -2)
rng = np.random.default_rng(1672); out['hill'] = []
from shapely.prepared import prep
wet = unary_union([g for g in gshhs('h', M, 60, 2) if old(g)]).buffer(.04)
pl = prep(unary_union(mid).buffer(-.035).difference(wet)) ; pfar = prep(land.buffer(-.25).difference(unary_union(big).buffer(.35)))
for step, bb, ins, lim in ((1.5, (-168, -56, 41, 68), pfar, 13.5), (.55, M, pl, 9), (.17, (-98, 6.5, -60, 21.5), pl, 5.5)):
    pts = []
    for j, lat in enumerate(np.arange(bb[3], bb[1], -step * .62)):
        for lon in np.arange(bb[0] + (j % 2) * step / 2, bb[2], step):
            x, y = lon + rng.uniform(-.24, .24) * step, lat + rng.uniform(-.14, .14) * step
            i, k = int((90 - y) / 180 * H), int((x + 180) / 360 * WW)
            v, u = rough[i, k], up[i, k]
            if step == .55 and y > 28.6 and x > -99.8: continue  # the Gulf plain, which is flat
            if v > lim and ins.contains(Polygon([(x - .01, y), (x, y + .01), (x + .01, y)]).centroid):
                s = v + u * .25
                pts += [round(x * 100), round(y * 100), 3 if s > 30 else 2 if s > 20 else 1]
    out['hill'].append(pts); print('hills', step, len(pts) // 3)

json.dump(out, open('../geo.json', 'w'), separators=(',', ':'))
print({k: len(json.dumps(v, separators=(',', ':'))) for k, v in out.items()})
