/* Builds geo.json for "The Land Is Mine" from Natural Earth (land, lakes, rivers, clipped and simplified
   by mapshaper into land.json, lakes.json, rivers.json) and the hand-drawn tables below.

   Every coordinate below is [longitude, latitude]. Borders are approximate, drawn after the standard Bible
   atlases (Aharoni; Carta; Rasmussen) from memory, not traced: they say who held what, not where a line ran.

   usage: node build-geo.js > ../site/geo.json */
"use strict";
const fs = require("fs");
const pc = require("polygon-clipping");
const polylabel = (m => m.default || m)(require("polylabel"));

/* ---------- 1. projection: equirectangular at 33°N, 20 units to the degree of latitude ---------- */
const K = 20, C = Math.cos(33 * Math.PI / 180), LON0 = 20, LAT0 = 44;
const P = ([lon, lat]) => [(lon - LON0) * K * C, (LAT0 - lat) * K];
const r2 = v => Math.round(v * 100) / 100;
const W = r2((56 - LON0) * K * C), H = r2((LAT0 - 18) * K);   // the core sheet; land runs west to 12°W and north to 47°N for the wider views

function ringPath(ring) {
  let s = "", px = null, py = null;
  ring.forEach((pt, i) => {
    const [x, y] = P(pt).map(r2);
    if (x === px && y === py) return;
    s += (i ? "L" : "M") + x + " " + y; px = x; py = y;
  });
  return s + "Z";
}
const mpPath = mp => mp.map(poly => poly.map(ringPath).join("")).join("");
const lineD = line => line.map((pt, i) => { const [x, y] = P(pt).map(r2); return (i ? "L" : "M") + x + " " + y; }).join("");

/* a smooth curve through the points (Catmull-Rom as cubic Béziers), and the heading at its end */
function curve(pts) {
  const q = pts.map(P);
  let d = "M" + q[0].map(r2).join(" ");
  for (let i = 0; i < q.length - 1; i++) {
    const p0 = q[i - 1] || q[i], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += "C" + [c1, c2, p2].map(p => p.map(r2).join(" ")).join(" ");
  }
  const a = q[q.length - 2], b = q[q.length - 1];
  return { d, end: [r2(b[0]), r2(b[1]), r2(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI)] };
}

/* ---------- 2. base geography ---------- */
const gj = f => JSON.parse(fs.readFileSync(__dirname + "/" + f, "utf8"));
const asMP = g => g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
let LAND = [];
gj("land.json").features.forEach(f => { LAND = LAND.concat(asMP(f.geometry)); });
const box0 = (w, s, e, n) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]];
/* everything else the wide views can show, coarser: the western Mediterranean for Jonah's Tarshish, and the edges */
let OUTER = [];
gj("landwest.json").features.forEach(f => { OUTER = OUTER.concat(asMP(f.geometry)); });
OUTER = pc.difference(pc.union(OUTER), box0(20, 18, 56, 47));   // (coarse land: 20°W–70°E, 0–62°N)
LAND = pc.union(LAND, OUTER);

let lakes = [];
gj("lakes.json").features.forEach(f => { lakes = lakes.concat(asMP(f.geometry)); });
lakes.push([[[35.36, 31.33], [35.47, 31.33], [35.47, 31.2], [35.36, 31.2], [35.36, 31.33]]]);          // the Dead Sea's southern basin, full in antiquity
lakes.push([[[35.6, 33.05], [35.63, 33.05], [35.635, 33.09], [35.615, 33.115], [35.598, 33.09], [35.6, 33.05]]]); // Lake Huleh, drained in the 1950s
lakes = pc.union(lakes);

const RIVER_NAME = { Dicle: "Tigris", Firat: "Euphrates", "Al Furat": "Euphrates", "Rosetta Branch": "Nile", "Damietta Branch": "Nile" };
const rivers = [];
gj("rivers.json").features.forEach(f => {
  const g = f.geometry; if (!g) return;
  const lines = g.type === "LineString" ? [g.coordinates] : g.coordinates;
  const name = RIVER_NAME[f.properties.name] || f.properties.name;
  const major = ["Tigris", "Euphrates", "Nile", "Jordan"].includes(name);
  lines.forEach(l => rivers.push([lineD(l), name, major ? 1 : 0]));
});
/* rivers Natural Earth leaves out at this scale, drawn by hand */
const HAND_RIVERS = {
  Orontes: [[36.37, 34.36], [36.57, 34.65], [36.75, 35.13], [36.4, 35.55], [36.32, 35.8], [36.27, 36.05], [36.2, 36.2], [36.0, 36.18], [35.93, 36.05]],
  Habor: [[40.05, 36.85], [40.4, 36.75], [40.75, 36.5], [40.7, 36.0], [40.6, 35.6], [40.45, 35.17]],
  Balikh: [[39.03, 36.88], [39.05, 36.4], [39.0, 35.95]],
  Litani: [[36.05, 33.85], [35.85, 33.6], [35.62, 33.42], [35.45, 33.33], [35.24, 33.34]],
  Yarmuk: [[36.2, 32.75], [35.98, 32.7], [35.75, 32.66], [35.58, 32.64]],
  Jabbok: [[35.93, 31.95], [36.08, 32.07], [36.03, 32.2], [35.85, 32.18], [35.6, 32.13]],
  Arnon: [[36.05, 31.43], [35.8, 31.45], [35.58, 31.47]],
  Zered: [[35.95, 30.95], [35.7, 31.03], [35.52, 31.07]],
  Kishon: [[35.32, 32.5], [35.12, 32.7], [35.03, 32.8]],
  "Great Zab": [[44.4, 37.15], [43.75, 36.55], [43.35, 36.0]],
  "Little Zab": [[45.2, 36.2], [44.3, 35.8], [43.5, 35.3]],
  Diyala: [[45.9, 34.7], [45.0, 34.0], [44.5, 33.25]],
  /* the upper Nile, "the rivers of Ethiopia" (Isa 18:1; Zeph 3:10) */
  "Nile ": [[33.98, 18.05], [33.97, 17.67], [33.62, 16.95], [33.05, 16.25], [32.53, 15.6]],
  Atbara: [[33.97, 17.67], [34.6, 16.9], [35.4, 16.0], [35.9, 14.9], [36.3, 14.1]],
  "Blue Nile": [[32.53, 15.6], [33.3, 14.6], [33.95, 13.6], [34.4, 12.2], [35.1, 11.2], [36.3, 10.5], [37.4, 10.9], [37.9, 11.4], [37.4, 11.65]],
  "White Nile": [[32.53, 15.6], [32.4, 14.0], [32.7, 12.5], [32.8, 11.0], [32.2, 9.9], [31.6, 9.45], [30.4, 9.3]]
};
Object.keys(HAND_RIVERS).forEach(n => rivers.push([lineD(HAND_RIVERS[n]), n, 0]));

/* ---------- 3. polities: [label, kind] ---------- */
const POLITIES = {
  ISR: ["Israel", "israel"], JUD: ["Judah", "judah"], DAM: ["Aram-Damascus", "aram"], HAM: ["Hamath", "aram"],
  ARP: ["Arpad", "aram"], UNQ: ["Unqi", "aram"], CAR: ["Carchemish", "aram"], NHS: ["Neo-Hittite states", "aram"],
  QUE: ["Que", "other"], TAB: ["Tabal", "other"], PHR: ["Phrygia", "other"], CYP: ["Cyprus", "other"],
  PHO: ["Tyre and Sidon", "phoen"], GEB: ["Byblos", "phoen"], ARV: ["Arvad", "phoen"],
  PHI: ["Philistia", "phil"], AMM: ["Ammon", "ammon"], MOA: ["Moab", "moab"], EDO: ["Edom", "edom"],
  ASY: ["Assyria", "assyria"], EGY: ["Egypt", "egypt"], KUS: ["Kush", "kush"], BAB: ["Babylonia", "babylon"],
  ELA: ["Elam", "elam"], URA: ["Urartu", "urartu"], MAN: ["Mannea", "other"], MED: ["Medes", "other"],
  /* Assyrian provinces */
  P_ARP: ["Arpad (province)", "asprov"], P_UNQ: ["Kullania (province)", "asprov"], P_HAT: ["Hatarikka (province)", "asprov"],
  P_DAM: ["Dimashqa (province)", "asprov"], P_MEG: ["Magiddu (province)", "asprov"], P_DOR: ["Du'ru (province)", "asprov"],
  P_GIL: ["Gal'aza (province)", "asprov"], P_SAM: ["Samerina (province)", "asprov"], P_HAM: ["Hamath (province)", "asprov"],
  /* claims laid over the base map */
  P_CAR: ["Carchemish (province)", "asprov"], P_NHS: ["Sam'al, Gurgum and Kummuh (provinces)", "asprov"], P_QUE: ["Que (province)", "asprov"],
  EGK: ["Egypt under Kush", "kush"],
  LYD: ["Lydia", "other"], MEDE: ["Medes", "medes"], EGS: ["Under Egyptian sway", "egsway"], P_YEH: ["Judah (province)", "babprov"],
  H_EDO: ["Edomite encroachment", "edom"],
  H_ISR: ["Israelite hegemony", "israel"],
  /* the Persian age */
  PERS: ["Persia", "persia"], MEDIA: ["Media", "persia"], BABS: ["Babylon (satrapy)", "persia"], SPARDA: ["Sparda (Sardis)", "persia"],
  EGYS: ["Egypt (satrapy)", "persia"], EASTS: ["Eastern satrapies", "persia"],
  ABR: ["Beyond the River", "persprov"], SAMR: ["Samaria (province)", "persprov"], ASHD: ["Ashdod (province)", "persprov"],
  DORP: ["Dor (province)", "persprov"], AMMP: ["Ammon (province)", "persprov"], YEH: ["Yehud (province)", "yehud"],
  GAZ: ["Gaza", "phil"], IDU: ["Idumea", "edom"], ARB: ["Arabs (Qedar)", "arab"], GRK: ["Greek cities", "other"], SAB: ["Saba", "other"]
};

/* ---------- 4. the shapes, in lon/lat ---------- */
const poly = (...pts) => [[...pts, pts[0]]];
const box = (w, s, e, n) => poly([w, s], [e, s], [e, n], [w, n]);
const G = {
  ISR: poly([34.4, 32.08], [34.93, 31.93], [35.2, 31.9], [35.45, 31.82], [35.56, 31.76], [35.62, 31.86], [35.75, 31.97],
    [35.82, 32.15], [36.1, 32.28], [36.45, 32.45], [36.45, 32.9], [36.2, 33.15], [35.95, 33.4], [35.75, 33.35],
    [35.55, 33.28], [35.4, 33.1], [35.25, 32.95], [35.07, 32.85], [34.6, 32.92], [34.4, 32.5]),
  JUD: poly([34.93, 31.93], [35.2, 31.9], [35.45, 31.82], [35.56, 31.76], [35.5, 31.4], [35.42, 31.05], [35.25, 30.55],
    [35.1, 30.1], [34.99, 29.6], [34.9, 29.4], [34.6, 30.0], [34.4, 30.6], [34.38, 31.1], [34.55, 31.3], [34.7, 31.55],
    [34.86, 31.72], [34.9, 31.8]),
  PHI: poly([34.0, 32.08], [34.4, 32.08], [34.93, 31.93], [34.9, 31.8], [34.86, 31.72], [34.7, 31.55], [34.55, 31.3],
    [34.38, 31.1], [34.2, 31.2], [33.9, 31.3]),
  PHO: poly([34.6, 32.92], [35.07, 32.85], [35.25, 32.95], [35.4, 33.1], [35.55, 33.28], [35.75, 33.35], [35.7, 33.6],
    [35.85, 33.95], [35.8, 34.05], [35.62, 34.07], [35.0, 34.1], [34.5, 33.5]),
  GEB: poly([35.0, 34.1], [35.62, 34.07], [35.8, 34.05], [35.95, 34.3], [35.95, 34.45], [35.4, 34.45]),
  ARV: poly([35.4, 34.45], [35.95, 34.45], [36.1, 34.75], [36.05, 35.05], [35.5, 35.05]),
  DAM: poly([35.95, 33.4], [36.2, 33.15], [36.45, 32.9], [36.45, 32.45], [36.9, 32.5], [37.3, 33.0], [37.4, 33.6],
    [37.0, 34.1], [36.55, 34.4], [36.2, 34.4], [35.95, 34.3], [35.85, 33.95], [35.7, 33.6], [35.75, 33.35]),
  HAM: poly([36.1, 34.75], [35.95, 34.45], [35.95, 34.3], [36.2, 34.4], [36.55, 34.4], [37.0, 34.1], [37.6, 34.6],
    [37.6, 35.5], [37.2, 35.9], [36.6, 35.95], [36.3, 35.95], [36.0, 35.75], [35.4, 35.75], [35.5, 35.05], [36.05, 35.05]),
  UNQ: poly([35.4, 35.75], [36.0, 35.75], [36.3, 35.95], [36.6, 35.95], [36.75, 36.2], [36.65, 36.55], [36.4, 36.7],
    [36.15, 36.5], [35.6, 36.6]),
  ARP: poly([36.6, 35.95], [37.2, 35.9], [37.6, 35.5], [37.9, 35.9], [38.05, 36.3], [37.7, 36.65], [37.1, 36.75],
    [36.65, 36.55], [36.75, 36.2]),
  CAR: poly([37.7, 36.65], [38.05, 36.3], [38.1, 36.6], [38.1, 37.2], [37.6, 37.05], [37.1, 36.75]),
  NHS: poly([36.15, 36.5], [36.4, 36.7], [36.65, 36.55], [37.1, 36.75], [37.6, 37.05], [38.1, 37.2], [38.6, 37.6],
    [39.0, 38.2], [38.4, 38.6], [37.3, 38.1], [36.5, 37.4], [36.2, 37.0]),
  QUE: poly([33.0, 36.0], [33.8, 36.8], [35.0, 37.4], [36.5, 37.4], [36.2, 37.0], [36.15, 36.5], [35.6, 36.6], [34.5, 36.0]),
  TAB: poly([33.6, 37.6], [35.0, 37.4], [36.5, 37.4], [37.3, 38.1], [37.0, 39.0], [35.5, 39.3], [34.0, 38.9], [33.2, 38.2]),
  PHR: poly([29.5, 38.5], [33.2, 38.2], [34.0, 38.9], [35.5, 39.3], [34.5, 40.3], [32.5, 40.5], [30.0, 40.2], [29.3, 39.3]),
  CYP: box(32.0, 34.4, 34.8, 35.9),
  AMM: poly([35.78, 31.8], [35.85, 32.15], [36.05, 32.25], [36.3, 32.05], [36.25, 31.7], [35.95, 31.65]),
  MOA: poly([35.57, 31.76], [35.78, 31.8], [35.95, 31.65], [36.2, 31.3], [36.05, 30.98], [35.5, 31.05], [35.52, 31.4]),
  EDO: poly([35.42, 31.05], [36.05, 30.98], [36.25, 30.3], [35.95, 29.6], [35.02, 29.5], [35.12, 30.1], [35.27, 30.55]),
  ASY: poly([38.1, 36.3], [38.2, 37.15], [40.0, 37.6], [41.5, 37.6], [43.0, 37.5], [44.2, 37.3], [45.0, 37.0], [45.5, 36.3],
    [45.6, 35.2], [45.2, 34.5], [44.4, 34.0], [43.5, 34.0], [42.5, 34.3], [41.0, 34.5], [40.0, 34.9], [39.0, 35.5], [38.5, 35.9]),
  BAB: poly([43.5, 34.0], [44.4, 34.0], [45.2, 34.5], [45.9, 33.6], [46.8, 32.4], [47.8, 31.3], [48.5, 30.3], [47.8, 29.6],
    [46.5, 30.0], [45.0, 30.8], [44.0, 31.6], [43.2, 32.6], [42.8, 33.4]),
  ELA: poly([45.9, 33.6], [47.5, 34.3], [48.5, 33.8], [50.5, 32.0], [51.5, 30.5], [50.0, 29.5], [48.5, 30.3], [47.8, 31.3], [46.8, 32.4]),
  URA: poly([39.0, 38.2], [38.8, 39.6], [40.5, 40.8], [43.5, 41.3], [45.5, 41.0], [46.5, 39.5], [45.8, 38.3], [45.0, 37.6],
    [44.2, 37.3], [43.0, 37.5], [41.5, 37.6], [40.0, 37.6], [38.6, 37.6]),
  MAN: poly([45.0, 37.6], [45.8, 38.3], [47.0, 37.8], [47.2, 36.5], [46.3, 35.9], [45.5, 36.3], [45.0, 37.0]),
  MED: poly([46.3, 35.9], [47.2, 36.5], [49.5, 36.2], [50.0, 34.5], [48.5, 33.8], [47.5, 34.3], [45.9, 33.6], [45.2, 34.5], [45.6, 35.2]),
  EGY: poly([28.5, 31.8], [32.4, 31.8], [32.4, 30.6], [31.6, 29.9], [31.5, 29.0], [31.2, 28.0], [31.5, 27.1], [32.0, 26.5],
    [33.0, 26.1], [32.9, 25.6], [33.1, 24.1], [32.7, 24.1], [32.4, 25.6], [32.4, 26.1], [31.5, 26.6], [30.9, 27.2], [30.4, 28.1],
    [30.7, 29.0], [30.2, 29.2], [30.0, 29.6], [30.6, 30.2], [29.8, 30.8], [28.5, 30.9]),
  KUS: poly([32.7, 24.1], [33.1, 24.1], [33.8, 21.5], [34.3, 19.0], [34.9, 17.2], [34.6, 15.6], [33.6, 14.3], [32.3, 14.2], [31.6, 15.6], [30.6, 17.0], [30.0, 18.0], [30.5, 21.5], [31.5, 22.5])
};
/* the hill country Hoshea kept in 732, the coast of Dor, and the land east of the Jordan */
const JORDAN_E = poly([35.58, 31.7], [35.55, 32.0], [35.57, 32.3], [35.58, 32.64], [35.64, 32.72], [35.63, 32.9],
  [35.63, 33.1], [35.65, 33.3], [37, 33.3], [37, 31.7]);
const isrWest = pc.difference(G.ISR, JORDAN_E);
G.GIL = pc.intersection(G.ISR, JORDAN_E);
G.SAMHILL = pc.intersection(isrWest, poly([34.96, 31.85], [35.65, 31.75], [35.65, 32.47], [35.1, 32.47], [34.96, 32.35]));
G.SHARON = pc.difference(pc.intersection(isrWest, poly([34.4, 32.0], [34.96, 31.95], [34.96, 32.35], [35.05, 32.5], [35.0, 32.75], [34.4, 32.8])), G.SAMHILL);
G.GALILEE = pc.difference(isrWest, G.SAMHILL, G.SHARON);
G.HAM_N = pc.intersection(G.HAM, box(30, 35.3, 40, 37));
G.HAM_S = pc.intersection(G.HAM, box(30, 30, 40, 35.3));
G.EGY_N = pc.intersection(G.EGY, box(25, 27.3, 35, 33));
G.KUS_TH = pc.union(G.KUS, pc.intersection(G.EGY, box(25, 18, 35, 27.3)));
/* 701: the Shephelah towns Sennacherib took from Hezekiah and gave to the kings of Ashdod, Ekron and Gaza */
G.SHEPH = pc.intersection(G.JUD, poly([34.6, 31.95], [34.98, 31.9], [35.0, 31.74], [34.99, 31.57], [34.94, 31.43], [34.8, 31.37], [34.5, 31.3]));
G.JUD_R = pc.difference(G.JUD, G.SHEPH);
/* the seventh and sixth centuries */
G.LYD663 = poly([26.0, 37.0], [29.0, 37.0], [30.0, 38.5], [29.5, 40.3], [27.0, 40.4], [26.0, 38.5]);
G.LYD = poly([26.0, 37.0], [29.5, 36.6], [31.5, 37.2], [33.5, 38.0], [34.4, 39.0], [34.0, 40.5], [32.0, 41.3], [29.0, 41.2], [26.5, 40.5], [26.0, 38.5]);
/* Josiah's reach north, to Bethel and Jericho (2 Kgs 23:15-19) */
G.SAM_S = pc.intersection(G.SAMHILL, poly([34.8, 31.6], [35.7, 31.6], [35.7, 31.95], [35.5, 32.02], [35.38, 32.1], [35.25, 32.06], [35.12, 32.12], [34.8, 32.04]));
G.SAM_N = pc.difference(G.SAMHILL, G.SAM_S);
G.JUD612 = pc.union(G.JUD, G.SAM_S);
/* after 612: the Medes take the Assyrian hills east of a line between Ashur and Kalhu; Babylon the rest;
   an Assyrian remnant holds Harran until 610 */
const MEDE_CUT = poly([40.0, 38.5], [42.3, 36.6], [43.3, 35.7], [44.0, 34.8], [45.4, 34.6], [47, 34], [47, 40], [40, 40]);
G.ASY_HAR = pc.intersection(G.ASY, poly([38.1, 36.3], [38.2, 37.15], [40.0, 37.6], [41.0, 37.4], [40.8, 36.4], [40.0, 36.0], [39.0, 36.0]));
G.ASY_E = pc.intersection(G.ASY, MEDE_CUT);
G.MEDE612 = pc.union(G.MED, G.MAN, G.ASY_E, poly([45.4, 36.4], [46.4, 35.85], [45.55, 35.1]));   // closing the old gap between Assyria, Mannea and the Medes
G.MEDE586 = pc.union(G.MEDE612, G.URA, G.TAB);
G.BAB612 = pc.union(G.BAB, pc.difference(G.ASY, G.ASY_E, G.ASY_HAR));
G.BAB605 = pc.union(G.BAB612, G.ASY_HAR, G.GALILEE, G.SHARON, G.GIL, G.DAM, G.ARP, G.UNQ, G.HAM, G.CAR, G.SAM_N);
G.NEGEV = pc.intersection(G.JUD, box(33, 29, 36, 31.33));
/* the Persian age, 539-400: Yehud, a small province from Bethel and Mizpah south to Beth-zur, Jericho to the Shephelah's edge */
G.YEHP = pc.intersection(pc.union(G.JUD, G.SAMHILL), poly([34.97, 31.95], [35.15, 31.99], [35.3, 31.97], [35.43, 31.9], [35.56, 31.78],
  [35.47, 31.62], [35.3, 31.565], [35.12, 31.575], [35.0, 31.68], [34.95, 31.8]));
G.SAMR = pc.difference(G.SAMHILL, G.YEHP);
const JREST = pc.difference(G.JUD, G.YEHP);
G.IDUM = pc.intersection(JREST, box(33, 30.85, 36, 31.66));
G.NEGS = pc.intersection(JREST, box(33, 28, 36, 30.85));
G.PHI_N = pc.intersection(G.PHI, box(33, 31.62, 36, 33));
G.PHI_S = pc.difference(G.PHI, G.PHI_N);
G.ASHDP = pc.union(G.PHI_N, pc.intersection(JREST, box(33, 31.66, 36, 32.3)));
G.ABRS = pc.union(G.GALILEE, G.GIL, G.DAM, G.HAM, G.ARP, G.UNQ, G.CAR);
G.ANAT = pc.difference(pc.union(G.LYD, G.PHR, G.TAB, G.QUE, G.NHS, poly([26.0, 37.0], [29.5, 36.5], [31.5, 36.7], [33.0, 36.0], [34.5, 36.1],
  [36.2, 36.6], [36.5, 37.4], [37.3, 38.1], [38.6, 37.6], [39.0, 38.2], [38.8, 39.6], [40.5, 40.8], [41.6, 41.6], [38.0, 41.4], [35.0, 42.2],
  [32.0, 42.0], [29.0, 41.3], [26.3, 40.5], [26.0, 38.5])), G.URA);
const IRAN = pc.difference(poly([48.5, 30.3], [50.2, 29.3], [51.5, 27.9], [54.5, 26.6], [57.3, 25.8], [61.5, 25.1], [66.5, 25.0], [70, 24.0],
  [70, 37], [66, 37.5], [61.5, 37], [57, 38], [54, 37.3], [51, 36.8], [49.5, 36.2], [47.2, 36.5], [46.3, 35.9], [45.6, 35.2], [45.2, 34.5],
  [45.9, 33.6], [46.8, 32.4], [47.8, 31.3]), G.BAB, G.ASY);
const MEDBOX = box(44, 34.3, 55.5, 41);
G.MEDIAS = pc.difference(pc.union(G.URA, G.MAN, G.MED, pc.intersection(IRAN, MEDBOX)), G.ASY, G.ANAT);
G.PERSS = pc.difference(pc.union(G.ELA, pc.intersection(IRAN, box(44, 20, 58.5, 41))), MEDBOX, G.BAB, G.MED);
G.EASTS = pc.difference(IRAN, box(44, 20, 58.5, 41));
G.BABS = pc.union(G.BAB, G.ASY);
G.ARB = pc.difference(poly([32.6, 31.1], [33.8, 31.15], [34.38, 31.1], [34.4, 30.6], [34.6, 30.0], [34.9, 29.4], [35.95, 29.6], [36.25, 30.3],
  [36.05, 30.98], [36.2, 31.3], [37.0, 31.7], [37.5, 32.3], [39.0, 32.6], [41.0, 32.0], [42.8, 31.0], [44.0, 30.4], [46.5, 29.5], [47.8, 29.3],
  [48.5, 28.0], [46.0, 26.5], [42.0, 26.0], [38.5, 25.5], [36.6, 27.6], [35.2, 28.5], [34.6, 28.1], [33.6, 28.2], [32.6, 29.9]),
  G.EDO, G.MOA, G.AMM, G.JUD, G.BAB, G.EGY, G.DAM, G.ISR, G.PHI);
G.GRK = pc.difference(poly([19.3, 39.6], [20.4, 38.3], [21.1, 36.6], [22.5, 36.3], [23.3, 36.4], [24.5, 37.2], [26.6, 37.3], [26.8, 39.5],
  [26.2, 40.3], [24.5, 40.9], [22.6, 40.6], [21.0, 40.8], [19.4, 40.9]), G.ANAT);
G.SAB = poly([42.6, 13.0], [44.5, 12.7], [46.5, 13.6], [47.5, 15.5], [46.5, 16.8], [44.5, 17.5], [43.2, 17.0], [42.7, 15.3]);

/* ---------- 5. dated snapshots: [year BC, [[shape, polity, fx, note, tags]...]] ----------
   fx: "t" tributary to Assyria (hatched in Assyria's colour over the holder's), "h" a claim laid over the base map.
   tags: the place tags in the poem that this feature answers to, besides its own polity. */
const BASE780 = {
  ISR: ["ISR", "", "Jeroboam II (c. 786–746) restored the border \u201cfrom the entering of Hamath unto the sea of the plain\u201d (2 Kgs 14:25)."],
  JUD: ["JUD", "", "Uzziah (Azariah), c. 783–742: Elath rebuilt (2 Kgs 14:22), Philistine walls broken (2 Chr 26:6)."],
  PHI: ["PHI", "", "Four city-states: Gaza, Ashdod, Ashkelon, Ekron. Gath, the fifth, had been ruined by Hazael."],
  PHO: ["PHO", "", "Tyre and Sidon, under one king; their trade ran from Cyprus to Tarshish."],
  GEB: ["GEB", "", ""], ARV: ["ARV", "", ""],
  DAM: ["DAM", "", "Broken by Adad-nirari III of Assyria (796), and then by Jeroboam."],
  HAM: ["HAM", "", "\u201cHamath the great\u201d (Amos 6:2)."], UNQ: ["UNQ", "", "Its capital, Kullania, is Amos's Calneh."],
  ARP: ["ARP", "", "Bit-Agusi, the strongest Aramaean state of the north."], CAR: ["CAR", "", ""], NHS: ["NHS", "", "Sam'al, Gurgum, Kummuh, Melid."],
  QUE: ["QUE", "", "Cilicia."], TAB: ["TAB", "", ""], PHR: ["PHR", "", ""], CYP: ["CYP", "", "Kittim: Kition, a Tyrian colony, and other city-kingdoms."],
  AMM: ["AMM", "", "Capital Rabbah."], MOA: ["MOA", "", "North of the Arnon since Mesha (c. 840)."], EDO: ["EDO", "", "Capital Bozrah."],
  ASY: ["ASY", "", "Weak kings, plague, and revolt (763–759): forty years of respite for the West."],
  BAB: ["BAB", "", ""], ELA: ["ELA", "", ""], URA: ["URA", "", "At its height under Argishti I and Sarduri II."],
  MAN: ["MAN", "", ""], MED: ["MED", "", "Tribes, not yet a kingdom."],
  EGY: ["EGY", "", "Divided among rival Libyan dynasties."], KUS: ["KUS", "", "Rising at Napata; it would take Egypt by 715."]
};
function snap(year, changes, overlays) {
  const m = Object.assign({}, BASE780, changes);
  const feats = Object.keys(m).filter(k => m[k]).map(k => { const v = m[k]; return [v[3] || k, v[0], v[1], v[2], v[4] || []]; });
  return [year, feats.concat(overlays || [])];
}
let C720, C701, C663, C630, C622, C612, C605;
/* the Persian age starts from a clean sheet */
function snapRaw(year, m, overlays) {
  const feats = Object.keys(m).filter(k => m[k]).map(k => { const v = m[k]; return [v[3] || k, v[0], v[1], v[2], v[4] || []]; });
  return [year, feats.concat(overlays || [])];
}
const P539 = {
  PERS: ["PERS", "", "Cyrus II (559\u2013530), who took Media (550), Lydia (547) and Babylon (539).", "PERSS", []],
  MEDIA: ["MEDIA", "", "Ecbatana, the Median capital, kept as a royal seat: the Achmetha of Ezra 6:2.", "MEDIAS", ["MED"]],
  BABS: ["BABS", "", "Babylon fell in October 539: after a battle at Opis, the Babylonian Chronicle says, Cyrus's army entered \u201cwithout a battle.\u201d", "BABS", ["BAB", "ASY"]],
  SPARDA: ["SPARDA", "", "Lydia, taken from Croesus in 547. Its capital, Sardis, was the Persians' Sparda, and probably Obadiah's Sepharad.", "ANAT", ["LYD"]],
  EASTS: ["EASTS", "", "Parthia, Bactria and the east; under Darius, to the Indus.", "EASTS", []],
  ABR: ["ABR", "", "Abar-Nahara, \u201cBeyond the River\u201d: all west of the Euphrates, at first governed together with Babylon.", "ABRS", ["DAM", "HAM", "ARP", "UNQ", "CAR", "ISR"]],
  SAMR: ["SAMR", "", "The province of Samaria, the old Assyrian Samerina.", "SAMR", ["ISR", "SAMARIA"]],
  YEH: ["YEH", "", "Yehud, a small province round Jerusalem, Bethel and Mizpah to Beth-zur. Sheshbazzar brought back the Temple vessels (Ezra 1:8\u201311).", "YEHP", ["JUD"]],
  ASHD: ["ASHD", "", "Ashdod, a Persian province (Neh 13:23\u201324).", "ASHDP", ["PHI"]],
  GAZ: ["GAZ", "", "Gaza, Herodotus' Kadytis; the coast south of it to Egypt was held by Arabs for the Persian king.", "PHI_S", ["PHI", "GAZA"]],
  DORP: ["DORP", "", "The coast of Sharon.", "SHARON", ["ISR"]],
  PHO: ["PHO", "p", "Tyre and Sidon kept their kings, and gave Persia its fleet."], GEB: ["GEB", "p", ""], ARV: ["ARV", "p", ""],
  AMM: ["AMMP", "", "Ammon, later the seat of Tobiah \u201cthe Ammonite\u201d (Neh 2:10).", "AMM", ["AMM"]],
  MOA: ["MOA", "", "Little is known of Moab under Persia."],
  EDO: ["EDO", "", "Edom, which Nabonidus of Babylon had campaigned against about 552."],
  IDU: ["IDU", "", "Edomites who moved into Judah's southern hills after 586: the later Idumea.", "IDUM", ["EDO"]],
  ARB: ["ARB", "", "The Arabs of Qedar, masters of the desert roads; Herodotus says they paid Persia \u201cgifts,\u201d not tribute.", "ARB", []],
  NEGS: ["ARB", "", "", "NEGS", []],
  EGY: ["EGY", "", "Amasis (570\u2013526), the last strong king of the 26th Dynasty.", "EGY", ["EGY"]],
  KUS: ["KUS", "", "", "KUS"], CYP: ["CYP", "", "Under Amasis of Egypt, Herodotus says."],
  GRK: ["GRK", "", "The free Greek cities. The Greeks of Asia were Cyrus's from 546. To the Hebrews, all were Javan.", "GRK", []],
  SAB: ["SAB", "", "Saba, the Sheba of the incense trade; its capital Marib.", "SAB", []]
};
const P520 = Object.assign({}, P539, {
  PERS: ["PERS", "", "Darius I (522\u2013486), after a year of revolts; his inscription at Behistun counts nineteen battles and nine kings taken.", "PERSS", []],
  BABS: ["BABS", "", "Babylon revolted twice in Darius' first years, each time under a man calling himself Nebuchadnezzar.", "BABS", ["BAB", "ASY"]],
  EGY: ["EGYS", "", "Conquered by Cambyses (525).", "EGY", ["EGY"]],
  ABR: ["ABR", "", "Its governor, Tattenai, looked into the rebuilding and wrote to Darius (Ezra 5:3\u20136).", "ABRS", ["DAM", "HAM", "ARP", "UNQ", "CAR", "ISR"]],
  YEH: ["YEH", "", "Zerubbabel governor, Joshua high priest; the Temple rebuilt 520\u2013515 (Ezra 6:15).", "YEHP", ["JUD"]],
  CYP: ["CYP", "p", "Tributary to Persia from Cambyses."],
  KUS: ["KUS", "", "Cambyses' march against it failed, Herodotus says.", "KUS"]
});
const P450 = Object.assign({}, P520, {
  PERS: ["PERS", "", "Artaxerxes I (465\u2013424), who sent Ezra and then, in 445, Nehemiah.", "PERSS", []],
  EGY: ["EGYS", "", "Inaros's revolt (c. 460\u2013454), with an Athenian fleet, put down.", "EGY", ["EGY"]],
  EDO: ["ARB", "", "Edom's old mountains, held now by Arabs: \u201cI laid his mountains and his heritage waste\u201d (Mal 1:3).", "EDO", ["EDO"]],
  YEH: ["YEH", "", "Under a Persian governor (Mal 1:8); Nehemiah would be one, from 445.", "YEHP", ["JUD"]],
  SAMR: ["SAMR", "", "Sanballat was its governor by 445 (Neh 2:10; the Elephantine papyri).", "SAMR", ["ISR", "SAMARIA"]],
  ARB: ["ARB", "", "Qedar: \u201cGeshem the Arabian\u201d (Neh 2:19), whose son Qainu is named king of Qedar on a silver bowl found in Egypt.", "ARB", []],
  PHO: ["PHO", "p", "Sidon was granted Dor and Joppa by the Persian king, says the coffin of its king Eshmunazar."],
  DORP: ["PHO", "p", "", "SHARON", ["ISR"]],
  GRK: ["GRK", "", "After Salamis and Plataea (480\u2013479) the Greeks of Asia went free, in Athens' league.", "GRK", []]
});
const P400 = Object.assign({}, P450, {
  PERS: ["PERS", "", "Artaxerxes II (404\u2013358); his brother Cyrus revolted, and died at Cunaxa (401).", "PERSS", []],
  EGY: ["EGY", "", "Free again from 404, under Amyrtaeus, for sixty years.", "EGY", ["EGY"]],
  GRK: ["GRK", "", "Sparta supreme after Athens fell (404); Greek mercenaries in every army, Xenophon's Ten Thousand among them.", "GRK", []]
});
const SNAPS = [
  snap(780, {}, [["DAM", "H_ISR", "h", "\u201cHe recovered Damascus, and Hamath\u201d (2 Kgs 14:28): sway, not rule.", []]]),
  snap(738, {
    ISR: ["ISR", "t", "Menahem (c. 746–737) paid \u201cPul\u201d a thousand talents of silver (2 Kgs 15:19)."],
    DAM: ["DAM", "t", "Rezin, tributary."], PHO: ["PHO", "t", "Hiram of Tyre, tributary."], GEB: ["GEB", "t", ""], ARV: ["ARV", "t", ""],
    CAR: ["CAR", "t", ""], NHS: ["NHS", "t", ""], QUE: ["QUE", "t", ""], TAB: ["TAB", "t", ""],
    ARP: ["P_ARP", "", "Annexed in 740 after a three-year siege.", "ARP", ["ARP"]],
    UNQ: ["P_UNQ", "", "Annexed in 738: Amos's Calneh.", "UNQ", ["UNQ", "CALNEH"]],
    HAM: ["HAM", "t", "Its northern districts annexed (738); the rest tributary.", "HAM_S"],
    HAM_N: ["P_HAT", "", "Annexed from Hamath in 738.", "HAM_N", ["HAM"]],
    ASY: ["ASY", "", "Tiglath-pileser III (745–727): conquest kept, as provinces."]
  }),
  snap(732, {
    ISR: ["ISR", "t", "Hoshea, set up by Tiglath-pileser, kept the hill country of Ephraim.", "SAMHILL"],
    GALILEE: ["P_MEG", "", "Galilee and the Jezreel, annexed 732; its people carried away (2 Kgs 15:29).", "GALILEE", ["ISR"]],
    SHARON: ["P_DOR", "", "The coastal plain, annexed 732.", "SHARON", ["ISR"]],
    GIL: ["P_GIL", "", "Gilead, carried captive (2 Kgs 15:29). Whether it was organised as a province is disputed.", "GIL", ["ISR", "GILEAD"]],
    JUD: ["JUD", "t", "Ahaz bought Assyria's help: \u201cI am thy servant and thy son\u201d (2 Kgs 16:7)."],
    PHI: ["PHI", "t", "Gaza's king fled to Egypt in 734, and came back a vassal."],
    AMM: ["AMM", "t", ""], MOA: ["MOA", "t", ""], EDO: ["EDO", "t", ""],
    DAM: ["P_DAM", "", "Taken in 732; Rezin killed, the people carried to Kir (2 Kgs 16:9), as Amos 1:5 had said.", "DAM", ["DAM"]],
    PHO: ["PHO", "t", ""], GEB: ["GEB", "t", ""], ARV: ["ARV", "t", ""], CAR: ["CAR", "t", ""], NHS: ["NHS", "t", ""], QUE: ["QUE", "t", ""], TAB: ["TAB", "t", ""],
    ARP: ["P_ARP", "", "", "ARP", ["ARP"]], UNQ: ["P_UNQ", "", "", "UNQ", ["UNQ", "CALNEH"]],
    HAM: ["HAM", "t", "", "HAM_S"], HAM_N: ["P_HAT", "", "", "HAM_N", ["HAM"]],
    ASY: ["ASY", "", "Tiglath-pileser III."]
  }),
  snap(720, C720 = {
    ISR: ["P_SAM", "", "Samaria fell in 722 after a three-year siege; Sargon II settled men there from Babylon, Cuthah and Hamath (2 Kgs 17:24).", "SAMHILL", ["ISR", "SAMARIA"]],
    GALILEE: ["P_MEG", "", "", "GALILEE", ["ISR"]], SHARON: ["P_DOR", "", "", "SHARON", ["ISR"]], GIL: ["P_GIL", "", "", "GIL", ["ISR", "GILEAD"]],
    JUD: ["JUD", "t", "Ahaz, then Hezekiah, tributary."], PHI: ["PHI", "t", "Gaza beaten at Raphia (720)."],
    AMM: ["AMM", "t", ""], MOA: ["MOA", "t", ""], EDO: ["EDO", "t", ""],
    DAM: ["P_DAM", "", "", "DAM", ["DAM"]], PHO: ["PHO", "t", ""], GEB: ["GEB", "t", ""], ARV: ["ARV", "t", ""],
    CAR: ["CAR", "t", ""], NHS: ["NHS", "t", ""], QUE: ["QUE", "t", ""], TAB: ["TAB", "t", ""],
    ARP: ["P_ARP", "", "", "ARP", ["ARP"]], UNQ: ["P_UNQ", "", "", "UNQ", ["UNQ", "CALNEH"]],
    HAM: ["P_HAM", "", "Annexed in 720 after its revolt.", "HAM_S", ["HAM", "HAMATH"]], HAM_N: ["P_HAT", "", "", "HAM_N", ["HAM"]],
    ASY: ["ASY", "", "Sargon II (722–705)."], BAB: ["BAB", "", "Merodach-baladan, independent of Assyria 721–710."],
    EGY: ["EGY", "", "The Delta and Middle Egypt under the Saite princes.", "EGY_N"],
    KUS: ["KUS", "", "Piye's Kushites held Thebes from about 728.", "KUS_TH", ["EGY"]]
  }),
  snap(701, C701 = Object.assign({}, C720, {
    JUD: ["JUD", "t", "Hezekiah rebelled (705); in 701 Sennacherib took “forty-six of his strong walled cities” and shut him up in Jerusalem “like a bird in a cage.” He kept his throne and paid (2 Kgs 18:13–16).", "JUD_R"],
    SHEPH: ["PHI", "t", "Judah's Shephelah towns, given by Sennacherib to the kings of Ashdod, Ekron and Gaza.", "SHEPH", ["SHEPHELAH", "JUD"]],
    PHI: ["PHI", "t", "Ashdod rebelled and was crushed (711); Ekron rebelled in 701 and handed its loyal king to Hezekiah."],
    PHO: ["PHO", "t", "Luli of Tyre fled to Cyprus (701); Sennacherib set Ittobaal over Sidon."],
    CAR: ["P_CAR", "", "Annexed by Sargon (717).", "CAR", ["CAR"]],
    NHS: ["P_NHS", "", "Annexed one by one, c. 713–708.", "NHS", ["NHS"]],
    QUE: ["P_QUE", "", "An Assyrian province under Sargon.", "QUE", ["QUE"]],
    TAB: ["TAB", "", "Annexed by Sargon (713), lost again after his death (705)."],
    CYP: ["CYP", "t", "Seven kings of Cyprus sent gifts to Sargon (c. 707); his stela stood at Kition."],
    ASY: ["ASY", "", "Sennacherib (705–681), who made Nineveh his capital."],
    BAB: ["BAB", "t", "Bel-ibni, Sennacherib's man on the throne (703–700), after Merodach-baladan fled."],
    URA: ["URA", "", "Broken by Sargon (714)."],
    EGY: ["EGK", "", "The Kushite 25th Dynasty held all Egypt; its army met Sennacherib at Eltekeh (701).", "EGY", ["EGY"]],
    KUS: ["KUS", "", "The homeland of the 25th Dynasty, the Bible's Cush (\u201cEthiopia\u201d in the King James): Nubia, from Aswan up the Nile past Napata to where the Blue and White Nile meet.", "KUS"]
  })),
  snap(663, C663 = Object.assign({}, C701, {
    SHEPH: null,
    JUD: ["JUD", "t", "Manasseh (c. 697\u2013642), the longest reign in Judah and the most loyal to Assyria; Esarhaddon lists him among his vassals.", "JUD"],
    PHI: ["PHI", "t", "Vassal city-states."],
    PHO: ["PHO", "t", "Esarhaddon razed Sidon (677) and made it a province; Tyre a vassal."],
    EGY: ["EGY", "t", "Taken by Esarhaddon (671) and Ashurbanipal; Thebes sacked in 663. Psamtik of Sais ruled as Assyria's vassal, and within a decade threw it off.", "EGY", ["EGY", "THEBES"]],
    KUS: ["KUS", "", "Tantamani fled back to Napata when Thebes fell.", "KUS"],
    BAB: ["BAB", "t", "Ashurbanipal's brother, Shamash-shum-ukin (668\u2013648), who rebelled in 652."],
    ELA: ["ELA", "", "Assyria's last great enemy; Ashurbanipal sacked Susa about 647."],
    ASY: ["ASY", "", "Ashurbanipal (668\u2013c. 631): the empire at its widest, from the Nile to Elam."],
    LYD: ["LYD", "", "Gyges, who sent to Ashurbanipal for help against the Cimmerians.", "LYD663"],
    PHR: ["PHR", "", "Overrun by the Cimmerians early in the century."],
    MED: ["MED", "", "Median chiefs, not yet one kingdom."],
    TAB: ["TAB", "", ""], CYP: ["CYP", "t", ""], URA: ["URA", "", ""]
  })),
  snap(630, C630 = Object.assign({}, C663, {
    EGY: ["EGY", "", "Psamtik I (664\u2013610), founder of the 26th Dynasty, free of Assyria by about 656.", "EGY", ["EGY"]],
    PHI: ["PHI", "", "Pressed by Egypt: Herodotus says Psamtik besieged Ashdod for twenty-nine years."],
    JUD: ["JUD", "t", "Josiah (640\u2013609), king at eight; Assyria's grip on the west loosening.", "JUD"],
    BAB: ["BAB", "t", "Kandalanu, Assyria's appointee (648\u2013627)."],
    ELA: ["ELA", "", "Wrecked by Ashurbanipal (c. 647)."],
    ASY: ["ASY", "", "Ashurbanipal's last years, and the quarrels over his throne."],
    MED: ["MED", "", "Cyaxares was uniting the Medes."]
  })),
  snap(622, C622 = Object.assign({}, C630, {
    JUD: ["JUD", "", "Josiah's reform (622) reached Bethel and \u201cthe cities of Samaria\u201d (2 Kgs 23:15\u201319).", "JUD612", ["JUD", "BETHEL"]],
    ISR: ["P_SAM", "", "What was left of the province of Samaria, with Assyria's hold failing.", "SAM_N", ["ISR", "SAMARIA"]],
    BAB: ["BAB", "", "Nabopolassar, independent king of Babylon from 626."],
    ASY: ["ASY", "", "Losing Babylonia (626) and the west."]
  })),
  snap(612, C612 = Object.assign({}, C622, {
    ASY: ["ASY", "", "After Nineveh fell, Ashur-uballit II held out at Harran (612\u2013610), with Egypt for ally.", "ASY_HAR", ["ASY", "HARRAN"]],
    MED: ["MEDE", "", "Cyaxares' Medes took Ashur (614) and, with Babylon, Nineveh (612); they kept the Assyrian hills.", "MEDE612", ["MED", "NINEVEH"]],
    MAN: null,
    BAB: ["BAB", "", "Nabopolassar (626\u2013605): Babylon held the Assyrian plain and the middle Euphrates.", "BAB612"],
    ISR: ["EGS", "", "Egypt, Assyria's ally from 616, held the old Assyrian provinces of the west until 605.", "SAM_N", ["ISR"]],
    GALILEE: ["EGS", "", "", "GALILEE", ["ISR"]], SHARON: ["EGS", "", "", "SHARON", ["ISR"]], GIL: ["EGS", "", "", "GIL", ["ISR", "GILEAD"]],
    DAM: ["EGS", "", "", "DAM", ["DAM"]], ARP: ["EGS", "", "", "ARP", ["ARP"]], UNQ: ["EGS", "", "", "UNQ", ["UNQ"]],
    HAM: ["EGS", "", "Riblah, by Hamath, was Necho's headquarters (2 Kgs 23:33).", "HAM_S", ["HAM"]], HAM_N: ["EGS", "", "", "HAM_N", ["HAM"]],
    CAR: ["EGS", "", "Carchemish, where Egypt's army stood in 605.", "CAR", ["CAR"]],
    NHS: null, QUE: ["QUE", "", "Hilakku (Cilicia), free again."], TAB: ["TAB", "", ""],
    JUD: ["JUD", "", "Josiah, independent; killed at Megiddo by Necho in 609 (2 Kgs 23:29).", "JUD612", ["JUD", "BETHEL"]],
    PHO: ["PHO", "", "Tyre and Sidon free again."], GEB: ["GEB", "", ""], ARV: ["ARV", "", ""],
    AMM: ["AMM", "", ""], MOA: ["MOA", "", ""], EDO: ["EDO", "", ""], CYP: ["CYP", "", ""],
    EGY: ["EGY", "", "Psamtik I, then Necho II (610\u2013595).", "EGY", ["EGY"]],
    URA: ["URA", "", "Urartu, near its end."], LYD: ["LYD", "", "Alyattes.", "LYD"]
  })),
  snap(605, C605 = Object.assign({}, C612, {
    ASY: null, ISR: null, GALILEE: null, SHARON: null, GIL: null, DAM: null, ARP: null, UNQ: null, HAM: null, HAM_N: null, CAR: null,
    BAB: ["BAB", "", "Nebuchadnezzar II (605\u2013562), master of the west after Carchemish. The Bible calls his people the Chaldeans: the dynasty from Nabopolassar to Nabonidus (626\u2013539) is the \u201cChaldean\u201d or Neo-Babylonian.", "BAB605", ["BAB", "DAM", "HAM", "CAR", "ISR", "ASY"]],
    JUD: ["JUD", "b", "Jehoiakim, Egypt's appointee, became Nebuchadnezzar's vassal (2 Kgs 24:1).", "JUD612"],
    PHI: ["PHI", "b", "Ashkelon held out, and was sacked in 604."],
    PHO: ["PHO", "b", ""], GEB: ["GEB", "b", ""], ARV: ["ARV", "b", ""], AMM: ["AMM", "b", ""], MOA: ["MOA", "b", ""], EDO: ["EDO", "b", ""],
    EGY: ["EGY", "", "Necho II, driven back behind Egypt's border (2 Kgs 24:7).", "EGY", ["EGY"]],
    MED: ["MEDE", "", "Cyaxares.", "MEDE612", ["MED"]]
  })),
  snap(586, Object.assign({}, C605, {
    JUD: ["P_YEH", "", "Jerusalem burned (587 or 586); Judah a Babylonian province under Gedaliah, governing from Mizpah (2 Kgs 25:22).", "JUD612", ["JUD", "JERUSALEM"]],
    PHO: ["PHO", "", "Tyre, in revolt, under a thirteen-year siege (586\u2013573)."],
    AMM: ["AMM", "b", "Baalis, who backed the murder of Gedaliah (Jer 40:14)."],
    EDO: ["EDO", "b", "Edom joined in the plunder of Jerusalem (Obad 11; Ps 137:7)."],
    EGY: ["EGY", "", "Apries (Hophra), whose army could not save Jerusalem (Jer 37:5\u20137).", "EGY", ["EGY"]],
    MED: ["MEDE", "", "From the Halys to Persia; Urartu swallowed.", "MEDE586", ["MED"]],
    URA: null, TAB: null,
    LYD: ["LYD", "", "Alyattes; the eclipse of 585 stopped a battle with the Medes, and the Halys became the border.", "LYD"]
  }), [["NEGEV", "H_EDO", "h", "Edomites moved into the Negev and the southern hills, the later Idumea; an Arad letter already fears \u201cEdom.\u201d", ["EDO"]]]),
  snapRaw(539, P539), snapRaw(520, P520), snapRaw(450, P450), snapRaw(400, P400)
];

/* ---------- 6. sites: [name, lon, lat, tier, kind] ---------- tier 1 shows at every scale; 2 at the north;
   3 close in; any site the poem names shows at every scale while its section is current. */
const SITES = {
  SAMARIA: ["Samaria", 35.19, 32.28, 1], JERUSALEM: ["Jerusalem", 35.235, 31.778, 1], DAMASCUS: ["Damascus", 36.3, 33.51, 1],
  KALHU: ["Kalhu", 43.33, 36.1, 1], NINEVEH: ["Nineveh", 43.15, 36.36, 2], ASHUR: ["Ashur", 43.26, 35.46, 1], BABYLON: ["Babylon", 44.42, 32.54, 1],
  MEMPHIS: ["Memphis", 31.25, 29.85, 1], THEBES: ["Thebes", 32.65, 25.7, 1], TYRE: ["Tyre", 35.19, 33.27, 1], SIDON: ["Sidon", 35.37, 33.56, 2],
  GAZA: ["Gaza", 34.46, 31.51, 1], HAMATH: ["Hamath", 36.75, 35.13, 1], CARCHEMISH: ["Carchemish", 38.02, 36.83, 2],
  SUSA: ["Susa", 48.26, 32.19, 1], TUSHPA: ["Tushpa", 43.33, 38.5, 1], ARPAD: ["Arpad", 37.1, 36.47, 2], ALEPPO: ["Aleppo", 37.16, 36.2, 3],
  TILBARSIP: ["Til Barsip", 38.13, 36.67, 3], HARRAN: ["Harran", 39.03, 36.86, 2], GOZAN: ["Gozan", 40.04, 36.83, 2],
  HALAH: ["Halah", 43.3, 36.62, 3], ARRAPHA: ["Arrapha", 44.39, 35.47, 2], CUTHAH: ["Cuthah", 44.62, 32.75, 3],
  BETHEL: ["Bethel", 35.24, 31.93, 2], TEKOA: ["Tekoa", 35.21, 31.63, 3], GILGAL: ["Gilgal", 35.48, 31.85, 3],
  BEERSHEBA: ["Beersheba", 34.84, 31.24, 2], DAN: ["Dan", 35.65, 33.25, 2], GATH: ["Gath", 34.85, 31.7, 3],
  ASHDOD: ["Ashdod", 34.66, 31.75, 3], ASHKELON: ["Ashkelon", 34.55, 31.66, 3], EKRON: ["Ekron", 34.85, 31.78, 3],
  RABBAH: ["Rabbah", 35.93, 31.95, 2], BOZRAH: ["Bozrah", 35.61, 30.73, 2], KIRHARESETH: ["Kir-hareseth", 35.7, 31.18, 2],
  DIBON: ["Dibon", 35.78, 31.5, 3], MEGIDDO: ["Megiddo", 35.18, 32.58, 2], HAZOR: ["Hazor", 35.57, 33.02, 2],
  JOPPA: ["Joppa", 34.75, 32.05, 3], ELATH: ["Elath", 34.95, 29.55, 2], BYBLOS: ["Byblos", 35.65, 34.12, 2], ARVAD: ["Arvad", 35.86, 34.86, 2],
  CALNEH: ["Calneh", 36.38, 36.25, 2], LODEBAR: ["Lo-debar", 35.62, 32.62, 3], KARNAIM: ["Karnaim", 36.04, 32.83, 3],
  RAMOTH: ["Ramoth-gilead", 36.0, 32.55, 3], CARMEL: ["Mount Carmel", 35.05, 32.73, 3, "mt"], GATHHEPHER: ["Gath-hepher", 35.32, 32.74, 3],
  LEBOHAMATH: ["Lebo-hamath", 36.35, 34.2, 3], GEZER: ["Gezer", 34.92, 31.86, 3], DOR: ["Dor", 34.92, 32.62, 3],
  BETHLEHEM: ["Bethlehem", 35.2, 31.705, 3], SHECHEM: ["Shechem", 35.28, 32.21, 3], JERICHO: ["Jericho", 35.44, 31.87, 3],
  LACHISH: ["Lachish", 34.85, 31.565, 3], TANIS: ["Tanis", 31.88, 30.98, 2], SAIS: ["Sais", 30.77, 30.96, 3],
  /* tier 4: shown only when a section names it */
  TARSHISH: ["Tarshish (Tartessos?)", -6.95, 37.26, 4], JEZREEL: ["Jezreel", 35.33, 32.56, 3], TIRZAH: ["Tirzah", 35.37, 32.29, 3],
  GIBEAH: ["Gibeah", 35.23, 31.82, 3], RAMAH: ["Ramah", 35.23, 31.85, 3], ACHOR: ["Valley of Achor", 35.4, 31.73, 3],
  MORESHETH: ["Moresheth-gath", 34.9, 31.62, 3], MARESHAH: ["Mareshah", 34.9, 31.595, 3], ADULLAM: ["Adullam", 34.965, 31.655, 3],
  SHITTIM: ["Shittim", 35.67, 31.84, 3], KITION: ["Kition", 33.63, 34.92, 4],
  RIBLAH: ["Riblah", 36.55, 34.45, 3], MIZPAH: ["Mizpah", 35.21, 31.885, 3], TAHPANHES: ["Tahpanhes", 32.1, 30.87, 3],
  AZEKAH: ["Azekah", 34.94, 31.7, 3], HEBRON: ["Hebron", 35.1, 31.53, 3], ARAD: ["Arad", 35.13, 31.28, 3],
  SELA: ["Sela", 35.58, 30.8, 4], TEMAN: ["Teman", 35.55, 30.35, 4], PARAN: ["Mount Paran", 34.7, 30.3, 4],
  ZAREPHATH: ["Zarephath", 35.3, 33.47, 3], MEROE: ["Mero\u00eb", 33.75, 16.94, 4], SYENE: ["Syene", 32.9, 24.09, 4], ELTEKEH: ["Eltekeh", 34.78, 31.85, 4], NAPATA: ["Napata", 31.83, 18.53, 4], ECBATANA: ["Ecbatana", 48.52, 34.8, 2],
  BEHISTUN: ["Behistun", 47.44, 34.39, 4], OPIS: ["Opis", 44.45, 33.4, 4], HADRACH: ["Hadrach", 36.8, 35.9, 4],
  MARIB: ["Marib", 45.33, 15.42, 4], HOREB: ["Horeb", 33.97, 28.54, 4, "mt"], ROME: ["Rome", 12.48, 41.9, 4], CYRENE: ["Cyrene", 21.86, 32.82, 4]
};

/* ---------- 7. routes: drawn only in a section that names them ---------- */
const JER = [35.235, 31.778];
const ROUTES = {
  FLIGHT: ["Jonah's fare to Tarshish, never sailed out (Jonah 1:3)", [[34.75, 32.05], [33.0, 33.3], [29.0, 34.0], [24.0, 34.6], [19.0, 36.0], [14.0, 36.9], [9.0, 37.6], [3.0, 36.8], [-2.5, 36.3], [-5.6, 36.0], [-6.9, 37.0]]],
  VOYAGE: ["Jonah's voyage, ended by the storm (Jonah 1:4–15)", [[34.75, 32.05], [34.45, 32.15], [34.1, 32.3]]],
  TONINEVEH: ["Jonah goes to Nineveh (Jonah 3:3)", [[34.78, 32.1], [35.5, 32.75], [36.3, 33.51], [36.75, 35.13], [37.16, 36.2], [38.13, 36.67], [39.03, 36.86], [40.04, 36.83], [41.7, 36.7], [43.15, 36.36]]],
  SYROEPH: ["Rezin and Pekah march on Jerusalem, 735–734 (2 Kgs 16:5)", [[36.3, 33.51], [35.9, 33.0], [35.5, 32.6], [35.19, 32.28], [35.22, 32.0], [35.235, 31.81]]],
  CALF: ["The calf of Beth-aven carried to Assyria (Hos 10:5–6)", [[35.24, 31.93], [35.19, 32.28], [35.57, 33.02], [36.3, 33.51], [36.75, 35.13], [37.16, 36.2], [38.13, 36.67], [39.03, 36.86], [40.04, 36.83], [41.7, 36.7], [43.33, 36.1]]],
  SENN701: ["Sennacherib's march, 701", [[43.15, 36.36], [41.5, 36.6], [38.13, 36.67], [37.1, 36.47], [36.75, 35.13], [36.03, 34.79], [35.55, 33.9], [35.37, 33.56], [35.19, 33.27], [35.07, 32.92], [34.9, 32.4], [34.75, 32.05], [34.82, 31.86], [34.85, 31.78], [34.85, 31.565]]],
  LACHJER: ["The Rabshakeh sent from Lachish to Jerusalem (2 Kgs 18:17)", [[34.85, 31.565], [35.0, 31.66], [35.15, 31.74], [35.23, 31.775]]],
  N_EGY: ["“Many nations shall come” to the mountain of the Lord (Mic 4:2)", [[31.25, 29.85], [32.3, 30.9], [33.8, 31.1], [34.6, 31.4], JER]],
  N_ASY: ["“Many nations shall come” to the mountain of the Lord (Mic 4:2)", [[43.15, 36.36], [40.04, 36.83], [38.13, 36.67], [36.75, 35.13], [36.3, 33.51], [35.6, 32.4], JER]],
  N_BAB: ["“Many nations shall come” to the mountain of the Lord (Mic 4:2)", [[44.42, 32.54], [41.5, 33.8], [38.5, 33.3], [36.6, 32.3], [35.6, 31.9], JER]],
  N_TYR: ["“Many nations shall come” to the mountain of the Lord (Mic 4:2)", [[35.19, 33.27], [35.2, 32.7], [35.21, 32.2], JER]],
  N_EDO: ["“Many nations shall come” to the mountain of the Lord (Mic 4:2)", [[35.61, 30.73], [35.65, 31.2], [35.5, 31.55], JER]],
  N_ARB: ["“Many nations shall come” to the mountain of the Lord (Mic 4:2)", [[38.5, 29.5], [36.8, 30.4], [35.8, 31.4], JER]],
  ASHURB: ["Ashurbanipal's army goes up the Nile and sacks Thebes, 663", [[43.15, 36.36], [40.0, 36.8], [38.13, 36.67], [36.75, 35.13], [36.3, 33.51], [35.5, 32.4], [34.46, 31.51], [32.5, 31.0], [31.25, 29.85], [31.0, 28.0], [31.6, 26.6], [32.65, 25.7]]],
  MEDES612: ["The Medes: Ashur (614), then Nineveh (612)", [[48.52, 34.8], [46.5, 35.3], [44.6, 35.6], [43.26, 35.46], [43.2, 35.95], [43.15, 36.36]]],
  BAB612: ["Nabopolassar's Babylonians march on Nineveh, 612", [[44.42, 32.54], [44.2, 33.6], [43.7, 34.6], [43.45, 35.5], [43.2, 36.3]]],
  NECHO609: ["Necho II marches to help Assyria at Harran; Josiah killed at Megiddo, 609", [[31.25, 29.85], [32.5, 31.0], [34.46, 31.51], [34.9, 32.4], [35.18, 32.58], [35.9, 33.4], [36.55, 34.45], [37.16, 36.2], [38.02, 36.83], [39.03, 36.86]]],
  CARCH605: ["Nebuchadnezzar beats Necho at Carchemish and chases him south past Hamath, 605", [[44.42, 32.54], [42.5, 34.2], [40.6, 35.0], [39.0, 35.95], [38.02, 36.8], [37.4, 36.0], [36.75, 35.13]]],
  EXILE597: ["Jehoiachin and ten thousand carried to Babylon, 597 (2 Kgs 24:14)", [[35.235, 31.778], [35.6, 32.6], [36.3, 33.51], [36.55, 34.45], [37.16, 36.2], [38.02, 36.83], [39.5, 35.8], [40.5, 35.1], [42.0, 34.3], [43.6, 33.3], [44.42, 32.54]]],
  ZEDFLIGHT: ["Zedekiah's flight, by night, toward the Jordan (2 Kgs 25:4\u20135)", [[35.235, 31.778], [35.33, 31.8], [35.42, 31.84]]],
  TEMANR: ["\u201cGod came from Teman\u201d (Hab 3:3)", [[35.55, 30.35], [35.45, 30.9], [35.32, 31.4], [35.24, 31.74]]],
  PARANR: ["\u201cThe Holy One from mount Paran\u201d (Hab 3:3)", [[34.7, 30.3], [34.85, 30.9], [35.05, 31.4], [35.22, 31.74]]],
  CROSSING: ["Shittim to Gilgal: the crossing into the land (Josh 3–4; Mic 6:5)", [[35.67, 31.84], [35.58, 31.835], [35.49, 31.848]]],
  TB: ["Amos goes north to Bethel", [[35.21, 31.63], [35.2, 31.705], [35.235, 31.778], [35.23, 31.85], [35.24, 31.93]]],
  DG: ["Damascus threshes Gilead (Amos 1:3)", [[36.3, 33.51], [36.12, 33.12], [35.98, 32.72], [35.82, 32.36]]],
  GE: ["Gaza sells captives to Edom (Amos 1:6)", [[34.46, 31.51], [34.84, 31.24], [35.12, 30.88], [35.4, 30.76], [35.61, 30.73]]],
  TE: ["Tyre delivers captives to Edom (Amos 1:9)", [[35.19, 33.27], [35.55, 32.85], [35.8, 32.35], [35.9, 31.75], [35.78, 31.2], [35.64, 30.8]]],
  AG: ["Ammon in Gilead (Amos 1:13)", [[35.93, 31.95], [35.9, 32.15], [35.8, 32.32]]],
  ME: ["Moab burns the bones of Edom's king (Amos 2:1)", [[35.7, 31.18], [35.68, 30.98], [35.63, 30.78]]],
  EXILE: ["Into exile \u201cbeyond Damascus\u201d", [[35.19, 32.28], [35.57, 33.02], [36.3, 33.51], [36.75, 35.13], [37.16, 36.2], [38.13, 36.67], [39.03, 36.86], [40.04, 36.83], [41.7, 36.7], [43.3, 36.62], [45.3, 35.9], [47.0, 35.2]]],
  SETTLE: ["Settlers brought to Samaria from Babylon, Cuthah and Hamath (2 Kgs 17:24)", [[44.5, 32.6], [43.3, 33.6], [42.0, 34.4], [40.5, 35.1], [39.0, 35.9], [38.1, 36.45], [37.16, 36.2], [36.75, 35.13], [36.3, 33.6], [35.7, 32.8], [35.25, 32.33]]],
  TP734: ["Tiglath-pileser's march to Gaza, 734", [[43.33, 36.1], [41.5, 36.6], [38.13, 36.67], [37.1, 36.47], [36.75, 35.13], [36.03, 34.79], [35.55, 33.9], [35.19, 33.27], [34.95, 32.6], [34.7, 31.9], [34.46, 31.51]]],
  TP732: ["Tiglath-pileser takes Damascus, Galilee and Gilead, 733–732", [[36.75, 35.13], [36.5, 34.3], [36.3, 33.55], [35.9, 33.15], [35.5, 32.9], [35.85, 32.4]]],
  TIRHAKAH: ["The Kushite army comes down the Nile to meet Sennacherib at Eltekeh, 701 (2 Kgs 19:9)", [[31.83, 18.53], [30.5, 19.2], [31.4, 21.8], [32.9, 24.09], [32.65, 25.7], [31.0, 28.0], [31.25, 29.85], [32.3, 30.9], [34.0, 31.25], [34.78, 31.85]]],
  SUPPLIANTS: ["\u201cFrom beyond the rivers of Ethiopia my suppliants \u2026 shall bring mine offering\u201d (Zeph 3:10)", [[34.6, 11.4], [33.4, 14.3], [32.53, 15.6], [33.97, 17.67], [33.3, 19.5], [31.83, 18.53], [30.5, 19.2], [31.4, 21.8], [32.9, 24.09], [32.65, 25.7], [31.0, 28.0], [31.25, 29.85], [32.3, 30.9], [34.2, 31.3], [35.235, 31.778]]],
  /* the Persian age */
  CYRUS539: ["Cyrus beats the Babylonians at Opis and enters Babylon, 539", [[48.52, 34.8], [47.4, 34.4], [46.0, 34.0], [44.9, 33.7], [44.45, 33.4], [44.42, 32.54]]],
  RETURN538: ["The first return, from Babylon to Jerusalem (Ezra 1\u20132)", [[44.42, 32.54], [43.6, 33.3], [42.0, 34.3], [40.5, 35.1], [39.5, 35.8], [38.02, 36.83], [37.16, 36.2], [36.55, 34.45], [36.3, 33.51], [35.6, 32.6], [35.235, 31.778]]],
  EPHAH: ["Wickedness carried off in the ephah to Shinar (Zech 5:9\u201311)", [[35.235, 31.778], [37.5, 32.7], [40.5, 33.3], [43.0, 33.1], [44.42, 32.54]]],
  HADRACHR: ["The burden on Hadrach, Hamath, Damascus, Tyre and Philistia (Zech 9:1\u20137): on one reading, Alexander's road, 333\u2013332", [[36.8, 35.9], [36.75, 35.13], [36.55, 34.45], [36.3, 33.51], [35.75, 33.45], [35.37, 33.56], [35.19, 33.27], [34.95, 32.6], [34.7, 32.0], [34.66, 31.75], [34.55, 31.66], [34.46, 31.51]]],
  LIVE_E: ["Living waters, half toward the former sea (Zech 14:8)", [[35.235, 31.778], [35.32, 31.752], [35.42, 31.735], [35.51, 31.73]]],
  LIVE_W: ["Living waters, half toward the hinder sea (Zech 14:8)", [[35.235, 31.778], [35.1, 31.795], [34.95, 31.82], [34.79, 31.85], [34.65, 31.88]]],
  FOUNT: ["\u201cA fountain shall come forth of the house of the LORD, and shall water the valley of Shittim\u201d (Joel 3:18)", [[35.235, 31.778], [35.33, 31.79], [35.45, 31.815], [35.56, 31.835], [35.67, 31.84]]],
  NORTHARMY: ["\u201cThe northern army\u201d driven \u201cinto a land barren and desolate\u201d (Joel 2:20)", [[35.6, 33.2], [35.4, 32.7], [35.27, 32.1], [35.15, 31.4], [35.0, 30.7]]],
  SOLDGR: ["Judah's children sold \u201cunto the Grecians\u201d (Joel 3:6)", [[35.19, 33.27], [33.8, 34.0], [31.0, 35.0], [28.5, 36.0], [26.8, 37.4], [26.3, 38.25]]],
  SABA: ["\u201cThey shall sell them to the Sabeans, to a people far off\u201d (Joel 3:8)", [[35.235, 31.778], [35.4, 30.6], [35.6, 29.6], [36.6, 28.4], [37.9, 26.6], [39.6, 24.5], [40.4, 21.4], [42.2, 18.3], [44.2, 16.2], [45.33, 15.42]]],
  P_PAR: ["\u201cParthians\u201d (Acts 2:9)", [[58.0, 36.3], [52.0, 35.6], [48.52, 34.8], [45.5, 34.0], [42.0, 34.2], [38.5, 34.5], [36.4, 33.2], JER]],
  P_MED: ["\u201cMedes\u201d (Acts 2:9)", [[48.52, 34.8], [46.0, 34.6], [43.0, 35.0], [39.5, 35.6], [37.0, 34.4], [35.8, 32.7], JER]],
  P_ELA: ["\u201cElamites\u201d (Acts 2:9)", [[48.26, 32.19], [46.0, 32.2], [43.0, 32.6], [39.5, 33.0], [36.8, 32.6], JER]],
  P_MES: ["\u201cDwellers in Mesopotamia\u201d (Acts 2:9)", [[44.42, 32.54], [41.5, 33.8], [38.5, 33.3], [36.6, 32.3], JER]],
  P_CAP: ["\u201cCappadocia\u201d (Acts 2:9)", [[35.0, 38.7], [35.9, 37.4], [36.6, 36.1], [36.5, 34.5], [35.8, 33.0], JER]],
  P_PON: ["\u201cPontus\u201d (Acts 2:9)", [[36.3, 40.8], [37.2, 39.0], [37.4, 37.3], [37.0, 35.6], [36.5, 34.0], [35.8, 32.6], JER]],
  P_ASI: ["\u201cAsia\u201d (Acts 2:9)", [[27.3, 38.4], [29.5, 36.9], [32.5, 36.0], [34.4, 34.4], [34.75, 32.6], JER]],
  P_PHR: ["\u201cPhrygia\u201d (Acts 2:10)", [[30.6, 39.1], [32.6, 37.9], [34.8, 37.1], [36.1, 36.0], [36.2, 34.3], [35.6, 32.8], JER]],
  P_PAM: ["\u201cPamphylia\u201d (Acts 2:10)", [[30.8, 36.9], [32.4, 35.7], [33.9, 34.0], [34.6, 32.4], JER]],
  P_EGY: ["\u201cEgypt\u201d (Acts 2:10)", [[31.25, 29.85], [32.3, 30.9], [33.8, 31.1], [34.6, 31.4], JER]],
  P_LIB: ["\u201cThe parts of Libya about Cyrene\u201d (Acts 2:10)", [[21.86, 32.82], [25.0, 32.2], [29.0, 31.3], [32.5, 31.1], [34.4, 31.45], JER]],
  P_ROM: ["\u201cStrangers of Rome\u201d (Acts 2:10)", [[12.48, 41.9], [15.5, 40.0], [19.0, 37.4], [24.0, 35.4], [29.5, 34.0], [33.5, 32.6], [34.75, 32.05], JER]],
  P_CRE: ["\u201cCretes\u201d (Acts 2:11)", [[24.9, 35.25], [28.5, 34.4], [32.0, 33.1], [34.6, 32.15], JER]],
  P_ARB: ["\u201cArabians\u201d (Acts 2:11)", [[38.5, 29.0], [36.8, 30.2], [35.8, 31.3], JER]]
};

/* ---------- 8. visions: never on any map but the prophet's ---------- */
const VISIONS = {
  DAVID: ["The booth of David raised again, with \u201cthe remnant of Edom\u201d (Amos 9:11\u201312)", pc.union(G.ISR, G.JUD, G.EDO)],
  OBAD: ["Obadiah's restored borders: Esau's mount, the Philistine plain, Ephraim, Gilead, north to Zarephath (Obad 19\u201320)",
    pc.union(G.JUD, G.EDO, G.PHI, G.ISR, pc.intersection(G.PHO, box(34, 32, 36, 33.5)))],
  GILEAD: ["\u201cLet them feed in Bashan and Gilead, as in the days of old\u201d (Mic 7:14)", G.GIL],
  LANDMINE: ["\u201cThe land is mine\u201d (Lev 25:23): \u201cmy land\u201d (Joel 1:6; 3:2), Dan to Beersheba", pc.union(G.ISR, G.JUD)]
};

/* ---------- 9. frames the map moves between: [west, south, east, north] ---------- */
const FRAMES = { judah: [34.45, 31.25, 35.75, 32.35], levant: [33.8, 29.3, 37.3, 34.1], north: [33.4, 29.4, 39.6, 37.0],
  east: [29.0, 24.5, 49.5, 39.5], med: [-9.5, 29.5, 44.5, 45.5], empire: [23.0, 21.0, 60.0, 43.0], nile: [24.0, 8.5, 42.0, 33.0], world: [8.0, 12.0, 60.0, 46.5] };

/* ---------- 10. names on the ground: [text, lon, lat, min px/unit, max px/unit, px, class, rotate] ---------- */
const REGIONS = [
  ["The Great Sea", 33.0, 33.0, 3, 99, 13, "sea"], ["The Great Sea", 28.0, 34.2, 0, 3, 13, "sea"],
  ["Gilead", 35.9, 32.32, 4.5, 99, 11, "land"], ["Bashan", 36.2, 32.95, 4.5, 99, 11, "land"], ["Galilee", 35.3, 32.88, 5, 99, 10.5, "land"],
  ["Negev", 34.8, 30.7, 4.5, 99, 11, "land"], ["Arabah", 35.18, 30.3, 5, 99, 10, "land"], ["Sinai", 33.6, 29.8, 2.5, 99, 11, "land"],
  ["Arabian Desert", 38.4, 31.2, 1.4, 99, 12, "land"], ["Syrian Desert", 38.9, 34.3, 1.4, 99, 12, "land"],
  ["Salt Sea", 35.47, 31.47, 5.5, 99, 9.5, "sea", -80], ["Euphrates", 40.6, 35.15, 1.2, 99, 11, "river", -28],
  ["Tigris", 44.35, 34.35, 1.2, 99, 11, "river", 52], ["Nile", 30.75, 28.2, 1.2, 99, 11, "river", -75],
  ["Blue Nile", 34.55, 12.9, 1.2, 99, 10, "river", -62], ["White Nile", 32.0, 12.6, 1.2, 99, 10, "river", 82], ["Atbara", 35.3, 15.75, 1.2, 99, 10, "river", -48],
  ["Jordan", 35.5, 32.2, 6, 99, 9.5, "river", -84], ["Orontes", 36.48, 35.45, 2.8, 99, 10, "river", -60],
  ["The Gulf", 50.0, 28.0, 0, 99, 12, "sea"], ["Red Sea", 36.6, 23.6, 0, 99, 12, "sea", -60], ["Black Sea", 34.5, 42.7, 0, 99, 12, "sea"],
  ["Caspian Sea", 51.0, 41.0, 0, 99, 12, "sea"]
];

/* ---------- assemble ---------- */
const landClip = {}; // by shape key, clipped to land
const shapes = [], shapeIx = {};
function addShape(mp) {
  const d = mpPath(mp);
  if (shapeIx[d] != null) return shapeIx[d];
  let best = null, area = 0;
  mp.forEach(poly => {
    const q = poly.map(r => r.map(P));
    const a = Math.abs(q[0].reduce((s, p, i) => { const n = q[0][(i + 1) % q[0].length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0) / 2);
    if (a > area) { area = a; best = q; }
  });
  const pl = best ? polylabel(best, 0.2) : [0, 0];
  shapes.push([d, r2(pl[0]), r2(pl[1]), r2(pl.distance || 0), r2(area)]);
  return (shapeIx[d] = shapes.length - 1);
}
function clipped(key) {
  if (!landClip[key]) {
    const g = G[key]; if (!g) throw new Error("no shape " + key);
    landClip[key] = pc.intersection(g, LAND);
  }
  return landClip[key];
}
const snaps = SNAPS.map(([year, feats]) => {
  const out = [];
  feats.forEach(f => {
    const [key, pol, fx, note, tags] = f;
    if (!POLITIES[pol]) throw new Error("no polity " + pol);
    const mp = clipped(key);
    if (!mp.length) return;
    out.push([addShape(mp), pol, fx || "", note || "", tags || []]);
  });
  return [-year * 100 + 1, out];
});

const out = {
  w: W, h: H, proj: { K, C, LON0, LAT0 },
  land: mpPath(LAND), lakes: mpPath(lakes), rivers,
  polities: POLITIES, shapes, snaps,
  sites: Object.fromEntries(Object.entries(SITES).map(([k, s]) => { const [x, y] = P([s[1], s[2]]).map(r2); return [k, [s[0], x, y, s[3], s[4] || ""]]; })),
  routes: Object.fromEntries(Object.entries(ROUTES).map(([k, r]) => [k, Object.assign({ label: r[0] }, curve(r[1]))])),
  visions: Object.fromEntries(Object.entries(VISIONS).map(([k, v]) => { const mp = pc.intersection(v[1], LAND); return [k, { label: v[0], d: mpPath(mp), shape: addShape(mp) }]; })),
  frames: Object.fromEntries(Object.entries(FRAMES).map(([k, [w, s, e, n]]) => { const a = P([w, n]), b = P([e, s]); return [k, [a[0], a[1], b[0] - a[0], b[1] - a[1]].map(r2)]; })),
  regions: REGIONS.map(r => { const [x, y] = P([r[1], r[2]]).map(r2); return [r[0], x, y, r[3], r[4], r[5], r[6], r[7] || 0]; })
};
process.stdout.write(JSON.stringify(out));
