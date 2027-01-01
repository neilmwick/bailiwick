"use strict";
/* Out of Penn's Woods: a relief map on a canvas, kept in step with text.txt.
   Everything on the map comes from geo.json, in Web Mercator metres; build/ says how it was made. */
(function () {
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function inline(s) { return esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>"); }
function slug(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
var reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
var OX = -8650000, OY = 4900000;            // local origin, so the canvas works with small numbers
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var STATES = { PA: "Pennsylvania", DE: "Delaware", MD: "Maryland", VA: "Virginia", WV: "West Virginia", NC: "North Carolina", NJ: "New Jersey", NY: "New York",
  OH: "Ohio", KY: "Kentucky", CT: "Connecticut", TN: "Tennessee", IN: "Indiana", IL: "Illinois", "IN Terr.": "Indiana Territory", "IL Terr.": "Illinois Territory",
  "NW Terr.": "Northwest Territory", "SW Terr.": "Southwest Territory" };
/* the counties of 1773, each with the tint its descendants keep */
var TINT = { Philadelphia: "#7a5aa6", Bucks: "#c08a2c", Chester: "#2b5c9e", Lancaster: "#b0402f", York: "#d4752f", Cumberland: "#2f8a80", Berks: "#75913a",
  Northampton: "#a5638f", Bedford: "#4b57a0", Northumberland: "#3f8f5c", Westmoreland: "#b84a66", rest: "#8d7a4e" };
var SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif', SERIF = 'Georgia,"Liberation Serif","Times New Roman",serif';
var C = { sea: "#cfd9d3", coast: "#8fa39b", river: "#5d8296", ink: "#2c2418", halo: "rgba(251,247,236,.86)", accent: "#8a3324", county: "rgba(72,46,28,.8)", other: "rgba(72,46,28,.34)", seaway: "#2f5d78" };

var GEO, CTY = [], PLACES = [], ROUTES = {}, SECS = [], cur = -1, free = false;
var YEAR = 1638, NOW = 16381231;            // NOW is the date the county lines are drawn for, YYYYMMDD
/* basin (Mercator km²), the scale from which a stream of that size is named, size of its lettering */
var NAMED = [[17000, 0.25, 15], [5000, 0.55, 14], [1700, 0.95, 13.5], [700, 1.6, 13], [380, 2.3, 12.5], [190, 3.2, 12], [0, 4.6, 12]], hot = null;
var LAYER = { counties: true, purchases: false, lines: false, scull: false }, scullAlpha = 0.88;
var tags = {}, picked = null, suppressSpy = 0;

/* ---------- reading geo.json ---------- */
function local(ring) { return ring.map(function (p) { return [p[0] - OX, p[1] - OY]; }); }
function pathOf(rings, open) {
  var p = new Path2D();
  rings.forEach(function (r) { r.forEach(function (q, i) { if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); }); if (!open) p.closePath(); });
  return p;
}
function decode(g) {
  var q = g.q, arcs = g.arcs.map(function (a) {
    var x = 0, y = 0, o = [];
    for (var i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x * q[0] + q[2] - OX, y * q[1] + q[3] - OY]); }
    return o;
  });
  function ring(ids) {
    var o = [];
    ids.forEach(function (i) { var a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse(); o = o.concat(o.length ? a.slice(1) : a); });
    return o;
  }
  CTY = g.cty.map(function (c, k) {
    return { i: k, name: c[0].replace("W. Augusta Dist.", "West Augusta District"), st: c[1], from: c[2], to: c[3], area: c[4], note: c[5], arcs: c[6], x: c[7] - OX, y: c[8] - OY, r: c[9], fam: c[10], claim: null };
  });
  CTY.forEach(function (c) {
    Object.defineProperty(c, "rings", { get: function () { var r = []; c.arcs.forEach(function (p) { p.forEach(function (x) { r.push(ring(x)); }); }); Object.defineProperty(c, "rings", { value: r }); return r; }, configurable: true });
    Object.defineProperty(c, "path", { get: function () { var p = pathOf(c.rings); Object.defineProperty(c, "path", { value: p }); return p; }, configurable: true });
    Object.defineProperty(c, "box", { get: function () { var b = boxOf(c.rings); Object.defineProperty(c, "box", { value: b }); return b; }, configurable: true });
  });
  g.claims.forEach(function (k) { var c = CTY[k[0]]; c.claim = k[1].map(local); c.claimPath = pathOf(c.claim); });
  g.waterPath = pathOf(g.water.map(local));
  g.statePath = pathOf(g.state.map(local));
  Object.keys(g.lines).forEach(function (k) { g.lines[k] = pathOf([local(g.lines[k])], true); });
  g.purchases = g.purchases.map(function (p) { var r = p[2].map(local); return { name: p[0], year: p[1], rings: r, path: pathOf(r), x: p[3] - OX, y: p[4] - OY, note: p[5] }; });
  /* rivers, sorted by the size of their basins into classes that appear one by one as the map comes closer */
  g.classes = [[30000, 0, 2.6], [9000, 0.2, 1.9], [2600, 0.45, 1.35], [900, 0.8, 1.0], [320, 1.35, 0.8], [120, 2.1, 0.7], [0, 3.2, 0.6]];   // basin km², nearest scale, width
  Object.keys(g.rivers).forEach(function (lv) {
    var ps = g.classes.map(function () { return new Path2D(); });
    g.rivers[lv].forEach(function (r) {
      var k = 0; while (r[0] < g.classes[k][0]) k++;
      var x = r[1] - OX, y = r[2] - OY; ps[k].moveTo(x, y);
      for (var i = 3; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; ps[k].lineTo(x, y); }
    });
    g.rivers[lv] = ps;
  });
  /* the named streams: each a line from its head to its mouth, with the size of its basin */
  g.streams = g.streams.map(function (r) {
    var x = r[2] - OX, y = r[3] - OY, d = [[x, y]], len = [0];
    for (var i = 4; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; d.push([x, y]); len.push(len[len.length - 1] + Math.hypot(r[i], r[i + 1])); }
    var k = 0; while (r[1] < NAMED[k][0]) k++;
    return { t: r[0], a: r[1], from: NAMED[k][1], fs: NAMED[k][2], d: d, len: len, total: len[len.length - 1], box: boxOf([d]), path: pathOf([d], true) };
  }).sort(function (a, b) { return b.a - a.a; });
  g.widePath = pathOf(g.wide.map(local));
  Object.keys(g.routes).forEach(function (id) {
    var r = g.routes[id], d = local(r.d), len = [0];
    for (var i = 1; i < d.length; i++) len.push(len[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    ROUTES[id] = { id: id, label: r.label, note: r.lab, kind: r.kind, d: d, len: len, total: len[len.length - 1] };
  });
  PLACES = g.places.map(function (p) { return { name: p[0], id: slug(p[0]), x: p[1] - OX, y: p[2] - OY, tier: p[3], from: p[4], to: p[5], also: p[6], note: p[7] }; });
  g.names = g.names.map(function (n) { return { t: n[0], x: n[1] - OX, y: n[2] - OY, a: -n[3] * Math.PI / 180, fs: n[4], lo: n[5], hi: n[6], k: n[7], from: n[8] }; });
}
function boxOf(rings) {
  var b = [1e9, 1e9, -1e9, -1e9];
  rings.forEach(function (r) { r.forEach(function (p) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }); });
  return b;
}
function inside(rings, x, y) {
  var c = false;
  for (var k = 0; k < rings.length; k++) for (var r = rings[k], i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
function holds(c, x, y) { var b = c.box; return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inside(c.rings, x, y); }
function live(c, n) { return c.from <= n && n <= c.to; }
function unset(c) { return c.name === "No county" || (c.st === "PA" && c.name === "Pennsylvania") || /\bNca\b|Non-?county/i.test(c.name); }
function isClaim(c) { return !!c.claim; }
function title(c) {
  if (c.st === "PA" && c.name === "Pennsylvania") return "Pennsylvania, before its counties had bounds";
  if (unset(c)) return "Not yet in any county";
  return c.name + (/District|Triangle|Territory|\(/.test(c.name) ? "" : " County");
}
function when(n) { var y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100, d = n % 100; return d + " " + MONTHS[m - 1] + " " + y; }
function yr(n) { return Math.floor(n / 10000); }

/* ---------- reading text.txt ---------- */
function parse(src) {
  var part = "", sec = null, para = [], first = true, kind = "p";
  function flush() {
    if (para.length && sec) sec.html.push(kind === "rec" ? '<p class="rec"><b>Records.</b> ' + inline(para.join(" ")) + "</p>" : '<p' + (kind === "src" ? ' class="src">Source: ' : ">") + inline(para.join(" ")) + "</p>");
    para = []; kind = "p";
  }
  function close() { flush(); if (sec) SECS.push(sec); sec = null; }
  src.replace(/<!--[\s\S]*?-->/g, "").split("\n").forEach(function (l) {
    l = l.trim();
    if (/^# /.test(l)) { close(); if (first) { first = false; $("title").textContent = l.slice(2); document.title = l.slice(2); } else part = l.slice(2); return; }
    if (/^## /.test(l)) { close(); sec = { title: l.slice(3), part: part, html: [], tags: [], frame: "pa" }; return; }
    if (/^@/.test(l) && sec) {
      var f = l.slice(1).split("·").map(function (x) { return x.trim(); }), d = f[0].split("-");
      sec.year = +d[0]; sec.date = d[0] * 10000 + (d[1] ? +d[1] * 100 + (+d[2] || 28) : 1231);
      sec.tags = f[1].split(",").map(function (x) { return x.trim(); }).filter(Boolean); sec.shown = f[2]; sec.frame = GEO.frames[f[3]] ? f[3] : "pa"; return;
    }
    if (!l) { flush(); return; }
    if (/^\^ /.test(l)) { flush(); kind = "rec"; l = l.slice(2); }
    if (/^~ /.test(l)) { flush(); kind = "src"; l = l.slice(2); }
    para.push(l);
  });
  close();
  var html = [], last = null;
  SECS.forEach(function (s, i) {
    if (s.part !== last) { html.push('<h2 class="part">' + esc(s.part) + "</h2>"); last = s.part; }
    s.id = slug(s.title);
    if (s.tags.indexOf("profile") >= 0) s.html.splice(1, 0, '<figure class="prof"><svg id="prof" role="img" aria-label="Height of the ground from Philadelphia to Pittsburgh"></svg><figcaption>The ground from Philadelphia to Pittsburgh by Lancaster, Carlisle and Bedford, in straight lines from town to town. Heights in feet, much exaggerated.</figcaption></figure>');
    html.push('<section class="sec" id="' + s.id + '" data-i="' + i + '"><h3><button class="hd"><span class="tt">' + esc(s.title) + '</span>' + (s.shown ? '<span class="yr">' + esc(s.shown) + "</span>" : "") + '</button></h3><div class="body">' + s.html.join("") + "</div></section>");
  });
  html.push('<div class="fin">' + $("notes").innerHTML + "</div>");
  $("text").innerHTML = html.join("");
  SECS.forEach(function (s, i) { s.el = $("text").querySelector('[data-i="' + i + '"]'); });
}
function drawProfile() {
  var el = $("prof"); if (!el) return;
  var W = el.clientWidth, H = 190, P = GEO.profile, L = 50, R = 6, T = 14, B = 62, max = 3000, end = P.pts[P.pts.length - 1][0];
  var X = function (m) { return L + (W - L - R) * m / end; }, Y = function (f) { return H - B - (H - B - T) * f / max; }, h = [];
  [0, 1000, 2000, 3000].forEach(function (f) { h.push('<path d="M' + L + " " + Y(f) + "H" + (W - R) + '" stroke="var(--rule)" stroke-width="1"/><text x="' + (L - 5) + '" y="' + (Y(f) + 4) + '" text-anchor="end">' + (f ? f.toLocaleString("en-US") : "0") + "</text>"); });
  h.push('<path d="M' + X(0) + " " + Y(0) + P.pts.map(function (p) { return "L" + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join("") + "L" + X(end) + " " + Y(0) + 'Z" fill="light-dark(#c9a67c,#8a6d4c)" stroke="light-dark(#7a5636,#d9b98c)" stroke-width="1.2" stroke-linejoin="round"/>');
  P.towns.forEach(function (t) { var x = X(t[1]); h.push('<path d="M' + x + " " + Y(0) + 'v5" stroke="var(--mid)"/><text transform="translate(' + (x + 3) + " " + (H - B + 15) + ') rotate(-38)" text-anchor="end">' + esc(t[0]) + "</text>"); });
  el.setAttribute("viewBox", "0 0 " + W + " " + H);
  el.innerHTML = '<g font-family="system-ui,sans-serif" font-size="11" fill="var(--mid)">' + h.join("") + "</g>";
}

/* ---------- the view ---------- */
var canvas = $("map"), ctx = canvas.getContext("2d"), VW = 0, VH = 0, DPR = 1, V = { x: 0, y: 0, s: 0.001 }, flight = null, dirty = false;
function fit(b, pad) {
  pad = pad == null ? 0 : pad;
  var foot = VW < 520 ? 40 : 46, s = Math.min((VW - 2 * pad) / (b[2] - b[0]), (VH - foot - 2 * pad) / (b[3] - b[1]));   // clear of the buttons
  return clamp({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 - foot / 2 / s, s: s });
}
function frameBox(name) { var f = GEO.frames[name]; return [f[0] - OX, f[1] - OY, f[2] - OX, f[3] - OY]; }
function clamp(v) {
  var w = GEO.ext.wide, x0 = w[0] - OX, y0 = w[1] - OY, min = Math.max(VW / w[2], VH / w[3]);
  v.s = Math.max(min, Math.min(0.022, v.s));
  var hw = VW / 2 / v.s, hh = VH / 2 / v.s;
  v.x = Math.max(x0 + hw, Math.min(x0 + w[2] - hw, v.x)); v.y = Math.max(y0 + hh, Math.min(y0 + w[3] - hh, v.y));
  return v;
}
function X(x) { return (x - V.x) * V.s + VW / 2; }
function Y(y) { return VH / 2 - (y - V.y) * V.s; }
function unX(px) { return (px - VW / 2) / V.s + V.x; }
function unY(py) { return (VH / 2 - py) / V.s + V.y; }
/* one clock: whatever asks for a redraw, the map is drawn once a frame */
function redraw() { if (!dirty) { dirty = true; requestAnimationFrame(frame); } }
function frame(now) { dirty = false; if (flight) advance(now); draw(); if (flight) redraw(); }
function fly(to, ms) {
  flight = null;
  if (reduced || ms === 0) V = to; else flight = { a: { x: V.x, y: V.y, s: V.s }, to: to, t0: performance.now(), ms: ms || 1100 };
  redraw();
}
function advance(now) {
  var a = flight.a, to = flight.to, t = Math.max(0, Math.min(1, (now - flight.t0) / flight.ms)), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  var s = Math.exp(Math.log(a.s) + (Math.log(to.s) - Math.log(a.s)) * e);
  /* move in step with the zoom, so the target stays in view */
  var k = Math.abs(to.s - a.s) / a.s < 0.02 ? e : (1 / a.s - 1 / s) / (1 / a.s - 1 / to.s);
  V = clamp({ x: a.x + (to.x - a.x) * k, y: a.y + (to.y - a.y) * k, s: s }); if (t >= 1) flight = null;
}
/* Changing a canvas's size wipes it, so the map is drawn again at once: left to the next frame, the blank would show. */
function resize() {
  var r = $("mapcard").getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (!w || !h || (w === canvas.width && h === canvas.height && VW)) return;
  var c = VW ? { x: V.x, y: V.y } : null, fw = VW;
  VW = r.width; VH = r.height; DPR = d; canvas.width = w; canvas.height = h;
  if (c) V = clamp({ x: c.x, y: c.y, s: V.s * (fw ? VW / fw : 1) });
  if (cur >= 0) draw();
}

/* ---------- pictures ---------- */
var IMG = {};
function load(name, src) {
  if (IMG[name]) return;
  var im = new Image(); IMG[name] = { im: im, ok: false };
  im.onload = function () { IMG[name].ok = true; redraw(); }; im.src = src;
}
function picture(name, ext, alpha) {
  var p = IMG[name]; if (!p || !p.ok || alpha <= 0) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(p.im, X(ext[0] - OX), Y(ext[1] - OY + ext[3]), ext[2] * V.s, ext[3] * V.s);
  ctx.globalAlpha = 1;
}
var SCULL = [-8989049, 4796433, 704652, 361551], SCULLSE = [-8573827, 4807984, 274959, 154336];

/* ---------- drawing ---------- */
var HATCH = {};
function hatch(color, w) {
  var k = color + w; if (HATCH[k]) return HATCH[k];
  var n = 8 * DPR, c = document.createElement("canvas"); c.width = c.height = n; var x = c.getContext("2d");
  x.strokeStyle = color; x.lineWidth = w * DPR; x.beginPath();
  [-1, 0, 1].forEach(function (i) { x.moveTo(i * n - 1, n + 1); x.lineTo(i * n + n + 1, -1); }); x.stroke();
  return HATCH[k] = ctx.createPattern(c, "repeat");
}
function world() { ctx.setTransform(V.s * DPR, 0, 0, -V.s * DPR, (VW / 2 - V.x * V.s) * DPR, (VH / 2 + V.y * V.s) * DPR); }
function screen() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
function fillPattern(path, pat) { ctx.save(); world(); ctx.clip(path, "evenodd"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = pat; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); }
function tintOf(c) { return TINT[GEO.fam[c.fam]] || TINT.rest; }
function seen(b) { return X(b[2]) > 0 && X(b[0]) < VW && Y(b[1]) > 0 && Y(b[3]) < VH; }
var drawn = [], t0Route = 0;

function draw() {
  if (!GEO || !VW) return;
  var km = V.s * 1000, over = LAYER.scull && IMG.scull && IMG.scull.ok;      // km: screen pixels to a (Mercator) kilometre
  screen(); ctx.fillStyle = C.sea; ctx.fillRect(0, 0, VW, VH);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  picture("wide", GEO.ext.wide, 1); picture("pa", GEO.ext.pa, (km - 0.42) / 0.3); picture("se", GEO.ext.se, (km - 1.9) / 0.8);
  if (km > 1.4) load("se", "img/relief-se.webp");
  drawn = CTY.filter(function (c) { return live(c, NOW) && seen(c.box); });

  /* county tints lie on the relief, under the water */
  world();
  if (LAYER.counties && !over && !LAYER.purchases) drawn.forEach(function (c) {
    if (c.st === "PA" && c.fam >= 0 && !unset(c)) { ctx.globalAlpha = 0.33; ctx.fillStyle = tintOf(c); ctx.fill(c.path, "evenodd"); }
  });
  ctx.globalAlpha = 1;
  if (LAYER.purchases) GEO.purchases.forEach(function (p, i) {
    if (p.year > YEAR && !(YEAR >= 1784 && p.year <= 1792)) return;
    ctx.globalAlpha = 0.42; ctx.fillStyle = ["#d9a441", "#a9b56a", "#7fa3a0", "#c4566a", "#9a86c4", "#5f8fc4", "#6fb3a8", "#8fb35a", "#cf8f62"][i % 9]; ctx.fill(p.path, "evenodd"); ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(90,50,20,.75)"; ctx.lineWidth = 1.3 / V.s; ctx.stroke(p.path);
  });
  /* water */
  rivers(km);
  world(); ctx.lineJoin = "round";
  if (km > 1.1) { ctx.strokeStyle = C.river; ctx.lineWidth = 1.8 / V.s; ctx.stroke(GEO.widePath); }      // the lower Susquehanna and Delaware at their true breadth
  ctx.strokeStyle = C.coast; ctx.lineWidth = 1.6 / V.s; ctx.stroke(GEO.waterPath);
  ctx.fillStyle = C.sea; if (km > 1.1) ctx.fill(GEO.widePath, "evenodd"); ctx.fill(GEO.waterPath, "evenodd");
  screen();
  if (over) { ctx.globalCompositeOperation = "source-over"; picture("scull", SCULL, scullAlpha); if (km > 2.2) { load("scullse", "img/scull-1775-southeast.webp"); picture("scullse", SCULLSE, scullAlpha); } }
  world(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  /* county lines */
  if (LAYER.counties) {
    ctx.strokeStyle = C.other; ctx.lineWidth = 0.8 / V.s;
    if (km > 0.5) drawn.forEach(function (c) { if (c.st !== "PA" && !isClaim(c) && !unset(c)) ctx.stroke(c.path); });
    ctx.strokeStyle = over ? "rgba(138,51,36,.85)" : C.county; ctx.lineWidth = (over ? 1.6 : 1.15) / V.s;
    drawn.forEach(function (c) { if (c.st === "PA" && !unset(c)) ctx.stroke(c.path); });
  }
  if (tags.claims || picked) drawn.forEach(function (c) {
    if (!isClaim(c) || !(tags.claims || picked === c)) return;
    var col = c.st === "CT" ? "rgba(30,70,140,.75)" : "rgba(150,30,40,.72)"; fillPattern(c.claimPath, hatch(col, 1.6)); world();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8 / V.s; ctx.stroke(c.claimPath);
  });
  world(); ctx.strokeStyle = "rgba(44,36,24,.85)"; ctx.lineWidth = 1.7 / V.s; ctx.stroke(GEO.statePath);
  if (LAYER.lines) {
    ctx.setLineDash([7 / V.s, 5 / V.s]); ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 1.8 / V.s;
    Object.keys(GEO.lines).forEach(function (k) { ctx.stroke(GEO.lines[k]); }); ctx.setLineDash([]);
  }
  drawn.forEach(function (c) {
    if (c === picked || (tags["c:" + c.name] && c.st === "PA")) { ctx.strokeStyle = C.accent; ctx.lineWidth = 3 / V.s; ctx.stroke(isClaim(c) ? c.claimPath : c.path); }
  });
  if (hot) { ctx.strokeStyle = "rgba(255,252,240,.85)"; ctx.lineWidth = 6 / V.s; ctx.stroke(hot.path); ctx.strokeStyle = C.seaway; ctx.lineWidth = 3 / V.s; ctx.stroke(hot.path); }
  /* routes */
  var grow = reduced ? 1 : Math.min(1, (performance.now() - t0Route) / 1500), any = false;
  Object.keys(ROUTES).forEach(function (id) { if (tags[id]) { any = true; route(ROUTES[id], 1 - Math.pow(1 - grow, 2)); } });
  screen(); labels(km, over); scaleBar();
  if (any && grow < 1) redraw();
}
function rivers(km) {
  var lv = km > 2.6 ? "se" : km > 0.75 ? "pa" : "wide", chain = lv === "se" ? ["wide", "pa", "se"] : lv === "pa" ? ["wide", "pa"] : ["wide"];
  chain.forEach(function (l, n) {
    ctx.save(); world();
    /* each closer tracing takes over from the coarser one inside its own sheet */
    var next = chain[n + 1], clip = new Path2D(), big = GEO.ext.wide;
    function rect(e, m) { clip.rect(e[0] - OX + m, e[1] - OY + m, e[2] - 2 * m, e[3] - 2 * m); }
    rect(l === "wide" ? big : GEO.ext[l], l === "wide" ? 0 : 9000); if (next) rect(GEO.ext[next], 9000);
    ctx.clip(clip, "evenodd"); ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = C.river;
    GEO.classes.forEach(function (c, k) {
      if (km < c[1]) return;
      ctx.lineWidth = c[2] * Math.max(0.75, Math.min(2.1, Math.pow(km, 0.42))) / V.s; ctx.stroke(GEO.rivers[l][k]);
    });
    ctx.restore();
  });
}
function route(r, t) {
  var lim = r.total * t, d = r.d, p = new Path2D(), end = d[0], back = d[0];
  p.moveTo(d[0][0], d[0][1]);
  for (var i = 1; i < d.length; i++) {
    if (r.len[i] <= lim) { p.lineTo(d[i][0], d[i][1]); back = d[i - 1]; end = d[i]; continue; }
    var f = (lim - r.len[i - 1]) / (r.len[i] - r.len[i - 1]); back = d[i - 1]; end = [back[0] + (d[i][0] - back[0]) * f, back[1] + (d[i][1] - back[1]) * f]; p.lineTo(end[0], end[1]); break;
  }
  world(); var sea = r.kind === "sea";
  ctx.strokeStyle = "rgba(255,252,240,.85)"; ctx.lineWidth = 6 / V.s; ctx.stroke(p);
  if (sea) ctx.setLineDash([8 / V.s, 6 / V.s]);
  ctx.strokeStyle = sea ? C.seaway : C.accent; ctx.lineWidth = 3 / V.s; ctx.stroke(p); ctx.setLineDash([]);
  /* the head points along the last stretch, not the last tiny bend */
  var j = i; while (j > 1 && Math.hypot(end[0] - back[0], end[1] - back[1]) * V.s < 12) { j--; back = d[j - 1]; }
  screen(); ctx.save(); ctx.translate(X(end[0]), Y(end[1])); ctx.rotate(Math.atan2(-(end[1] - back[1]), end[0] - back[0]));
  ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-9, -6.5); ctx.lineTo(-6, 0); ctx.lineTo(-9, 6.5); ctx.closePath();
  ctx.fillStyle = sea ? C.seaway : C.accent; ctx.strokeStyle = "rgba(255,252,240,.9)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fill(); ctx.restore();
}

/* ---------- names ---------- */
var WID = {};
function width(t, font) { var k = font + t; if (WID[k] == null) { ctx.font = font; WID[k] = ctx.measureText(t).width; } return WID[k]; }
var hits = [];
function labels(km, over) {
  var boxes = [], small = VW < 520; hits = [];
  /* keep names out from under the buttons */
  boxes.push([VW - 54, 0, VW, 172]); boxes.push([0, VH - (small ? 44 : 50), small ? VW : 400, VH]); boxes.push(narrow() ? [0, 0, 118, 34] : [VW - 130, VH - 34, VW, VH]);
  function free_(b) { for (var i = 0; i < boxes.length; i++) { var o = boxes[i]; if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false; } return true; }
  function in_(b) { return b[0] >= 3 && b[1] >= 3 && b[2] <= VW - 3 && b[3] <= VH - 3; }
  function text(t, x, y, font, fill, halo) { ctx.font = font; ctx.lineJoin = "round"; ctx.strokeStyle = halo || C.halo; ctx.lineWidth = 3.2; ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y); }
  ctx.textBaseline = "middle"; ctx.textAlign = "left";

  var pl = PLACES.filter(function (p) {
    if (!(p.from <= YEAR && YEAR <= p.to) && !p.on) return false;
    if (!p.on && over && inScull(p)) return false;                       // the old map names its own towns
    var on = p.on || p.tier === 1 || (p.tier === 2 && km > 0.62) || (p.tier === 3 && km > 1.75);
    return on && X(p.x) > -5 && X(p.x) < VW + 5 && Y(p.y) > -5 && Y(p.y) < VH + 5;
  }).sort(function (a, b) { return (a.on ? 0 : a.tier) - (b.on ? 0 : b.tier); });
  pl.forEach(function (p) { var x = X(p.x), y = Y(p.y); boxes.push([x - 4, y - 4, x + 4, y + 4]); });
  function place(p) {
    var fs = p.on ? 13.5 : p.tier === 1 ? 13 : 12, font = (p.on || p.tier === 1 ? "600 " : "500 ") + fs + "px " + SANS, w = width(p.name, font), x = X(p.x), y = Y(p.y), h = fs * 0.62;
    var spots = [[8, -h, 8 + w, h], [-8 - w, -h, -8, h], [-w / 2, -h * 2 - 7, w / 2, -7], [-w / 2, 7, w / 2, h * 2 + 7], [6, -h * 2 - 3, 6 + w, -3], [6, 3, 6 + w, h * 2 + 3], [-6 - w, -h * 2 - 3, -6, -3], [-6 - w, 3, -6, h * 2 + 3]], got = null;
    for (var i = 0; i < spots.length && !got; i++) { var b = [x + spots[i][0], y + spots[i][1], x + spots[i][2], y + spots[i][3]]; if (in_(b) && free_(b)) got = b; }
    if (!got && !p.on) return false;
    ctx.beginPath(); ctx.arc(x, y, p.on ? 4.2 : p.tier === 1 ? 3.2 : 2.6, 0, 7); ctx.fillStyle = p.on ? C.accent : C.ink; ctx.strokeStyle = "rgba(255,252,240,.95)"; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fill();
    hits.push([x, y, p]);
    if (got) { boxes.push(got); text(p.name, got[0], (got[1] + got[3]) / 2, font, p.on ? C.accent : C.ink); }
    return true;
  }
  pl.filter(function (p) { return p.on; }).forEach(place);
  /* the counties, each on its largest piece */
  if (LAYER.counties && !over && !LAYER.purchases) drawn.filter(function (c) { return !unset(c) && (c.st === "PA" || (km > 1.1 && !isClaim(c)) || (isClaim(c) && tags.claims)); }).sort(function (a, b) { return (b.st === "PA") - (a.st === "PA") || b.r - a.r; }).forEach(function (c) {
    var r = c.r * V.s, pa = c.st === "PA", fs = Math.max(11, Math.min(pa ? 17 : 13, r * 0.3)), font = "italic " + (pa ? "" : "") + fs.toFixed(1) + "px " + SERIF, name = c.name, w = width(name, font);
    if (isClaim(c)) { name += c.st === "CT" ? ", Conn." : ", Va."; font = "italic 15px " + SERIF; w = width(name, font); fs = 15; }
    if (w > r * 2.5 || r < 9) return;
    var x = X(c.x), y = Y(c.y), b = null; if (isClaim(c)) { var cb = boxOf(c.claim); x = X((cb[0] + cb[2]) / 2); y = Y((cb[1] + cb[3]) / 2); }
    [0, -1, 1, -2, 2].some(function (k) { var yy = y + k * fs * 1.05, t = [x - w / 2 - 2, yy - fs * 0.55, x + w / 2 + 2, yy + fs * 0.55]; if (Math.abs(k) * fs > r * 0.8) return false; if (free_(t) && in_(t)) { b = t; y = yy; return true; } return false; });
    if (!b) return; boxes.push(b);
    text(name, x - w / 2, y, font, isClaim(c) ? (c.st === "CT" ? "#17407f" : "#8a1420") : pa ? "#3a2415" : "rgba(58,36,21,.72)");
  });
  if (LAYER.purchases) GEO.purchases.forEach(function (p) {
    if (p.year > YEAR && !(YEAR >= 1784 && p.year <= 1792)) return;
    var font = "600 14px " + SANS, w = width(p.name, font), x = X(p.x), y = Y(p.y);
    [0, -1, 1, -2, 2].some(function (k) { var b = [x - w / 2, y + k * 16 - 8, x + w / 2, y + k * 16 + 8]; if (in_(b) && free_(b)) { boxes.push(b); text(p.name, b[0], y + k * 16, font, "#5c2a12"); return true; } return false; });
  });
  if (LAYER.lines && km > 0.6) [["Coastal Plain", -75.03, 39.80, 40], ["Piedmont", -75.86, 40.06, 22], ["Great Valley", -76.55, 40.36, 16], ["Ridge and Valley", -77.35, 40.60, 38], ["Allegheny Plateau", -78.95, 41.15, 0]].forEach(function (l) {
    turned(l[0], merc(l[1], l[2]), -l[3] * Math.PI / 180, "italic 600 " + (small ? 15 : 19) + "px " + SERIF, "#4a2f17", true);
  });
  pl.filter(function (p) { return !p.on && p.tier === 1; }).forEach(place);
  Object.keys(ROUTES).forEach(function (id) {                            // each road carries its own name, along its middle
    if (!tags[id]) return;
    var r = ROUTES[id], font = "italic 600 13px " + SERIF, w = width(r.label, font);
    [0.5, 0.35, 0.65, 0.25, 0.78].some(function (f) {
      var a = along(r, r.total * f - w / 2 / V.s), b = along(r, r.total * f + w / 2 / V.s), m = along(r, r.total * f); if (r.total * V.s < w * 1.15) return true;
      var an = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (an > Math.PI / 2) an -= Math.PI; if (an < -Math.PI / 2) an += Math.PI;
      return turned(r.label, m, an, font, r.kind === "sea" ? C.seaway : "#6d2417", false, -13);
    });
  });
  if (hot) stream(hot, true);
  if (!over) GEO.streams.forEach(function (r) { if (r.a > 5000) stream(r); });
  if (!over) GEO.names.forEach(function (n) {
    if (km < n.lo || km > n.hi || (n.from && n.from > YEAR) || (LAYER.lines && n.k === "v")) return;
    var st = n.k === "s", font = (n.k === "r" || n.k === "w" ? "italic " : "") + (n.k === "v" ? "italic " : "") + n.fs * (n.k === "r" || n.k === "m" ? 1.12 : 1) + "px " + SERIF;
    turned(n.t, [n.x, n.y], n.a, font, n.k === "r" || n.k === "w" ? "#3f6679" : st ? "rgba(58,36,21,.62)" : "#5a3d22", false, n.k === "r" ? -7 : 0);
  });
  pl.filter(function (p) { return !p.on && p.tier > 1; }).forEach(place);
  if (!over) GEO.streams.forEach(function (r) { if (r.a <= 5000) stream(r); });

  /* a stream is named along its own water, wherever the line runs straightest, and again farther on if it is long */
  function stream(r, force) {
    if ((r === hot) !== !!force || (!force && km < r.from) || !seen(r.box)) return;
    var fs = r.fs * (VW < 520 ? 0.9 : 1) * (force ? 1.1 : Math.min(1.15, 1 + Math.max(0, km / r.from - 1) * 0.02)), font = "italic " + (force ? "600 " : "") + fs.toFixed(1) + "px " + SERIF, put = [];
    spots(r, font, fs).some(function (q) {
      var x = X(q[0]), y = Y(q[1]); if (x < 0 || y < 0 || x > VW || y > VH) return false;
      if (put.some(function (o) { return Math.hypot(o[0] - x, o[1] - y) < 560; })) return false;
      if (turned(r.t, q, q[2], font, C.seaway, false, q[3])) put.push([x, y]);
      return put.length > 2;
    });
  }

  function turned(t, at, an, font, fill, force, lift) {
    var w = width(t, font), h = +font.match(/([\d.]+)px/)[1], x = X(at[0]) - Math.sin(an) * (lift || 0), y = Y(at[1]) + Math.cos(an) * (lift || 0), bs = [], n = Math.max(1, Math.round(w / h));
    for (var i = 0; i < n; i++) { var q = (i + 0.5) / n * w - w / 2, bx = x + Math.cos(an) * q, by = y + Math.sin(an) * q; bs.push([bx - h * 0.5, by - h * 0.5, bx + h * 0.5, by + h * 0.5]); }
    if (!bs.every(in_) || (!force && !bs.every(free_))) return false;
    bs.forEach(function (b) { boxes.push(b); });
    ctx.save(); ctx.translate(x, y); ctx.rotate(an); text(t, -w / 2, 0, font, fill); ctx.restore(); return true;
  }
}
/* places along a stream where its name would sit well at this scale, best first: [x, y, angle, lift] */
var SPOT = { s: 0, by: {} };
function spots(r, font, fs) {
  if (SPOT.s !== V.s) SPOT = { s: V.s, by: {} };
  var key = r.t + r.a + font; if (SPOT.by[key]) return SPOT.by[key];
  var w = width(r.t, font), run = Math.min(r.total, w * 1.12 / V.s), step = Math.max(26 / V.s, r.total / 160), out = [];
  if (r.total * V.s > w * 0.7) for (var m = run / 2; m <= r.total - run / 2 + 1; m += step) {
    var a = along(r, m - run / 2), b = along(r, m + run / 2); if (b[0] < a[0]) { var c = a; a = b; b = c; }
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (L * V.s < w * (r.a > 17000 ? 0.66 : 0.74)) continue;
    var ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, up = 0, dn = 0;
    for (var i = 1; i < 8; i++) { var p = along(r, m - run / 2 + run * i / 8), h = (-(p[0] - a[0]) * uy + (p[1] - a[1]) * ux) * V.s; up = Math.max(up, h); dn = Math.min(dn, h); }
    [1, -1].forEach(function (side) {                                      // above the water or below it
      var off = (side > 0 ? up : -dn) + fs * 0.62 + 2; if (off > fs * (r.a > 17000 ? 2.3 : 1.7)) return;
      out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(uy, ux), -off * side, up - dn + off * 0.6 + Math.abs(uy) * 7 + Math.abs(m / r.total - 0.6) * 4]);
    });
  }
  return SPOT.by[key] = out.sort(function (p, q) { return p[4] - q[4]; });
}
/* the named stream under the pointer, if the map is close enough to have drawn it */
function streamAt(p, reach) {
  var km = V.s * 1000, x = unX(p[0]), y = unY(p[1]), m = reach / V.s, best = [m, null];
  if (!(LAYER.scull && scullAlpha > 0.5)) GEO.streams.forEach(function (r) {
    if (km < r.from * 0.75 || x < r.box[0] - m || x > r.box[2] + m || y < r.box[1] - m || y > r.box[3] + m) return;
    for (var i = 1; i < r.d.length; i++) {
      var a = r.d[i - 1], b = r.d[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (d < best[0]) best = [d, r];
    }
  });
  return best[1];
}
function along(r, m) {
  m = Math.max(0, Math.min(r.total, m)); var i = 1; while (i < r.len.length - 1 && r.len[i] < m) i++;
  var f = (m - r.len[i - 1]) / Math.max(1, r.len[i] - r.len[i - 1]), a = r.d[i - 1], b = r.d[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
function merc(lon, lat) { return [lon * Math.PI / 180 * 6378137 - OX, 6378137 * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) - OY]; }
function inScull(p) { return p.x > SCULL[0] - OX + 50000 && p.x < SCULL[0] - OX + SCULL[2] - 8000 && p.y > SCULL[1] - OY && p.y < SCULL[1] - OY + SCULL[3] - 60000; }
function scaleBar() {
  var lat = 2 * Math.atan(Math.exp((V.y + OY) / 6378137)) - Math.PI / 2, mile = 1609.34 / Math.cos(lat) * V.s, n = [200, 100, 50, 20, 10, 5, 2, 1].find(function (m) { return m * mile <= 110; }) || 1, el = $("scale"), h = n + (n === 1 ? " mile" : " miles");
  if (el.dataset.h !== h || Math.abs(el.dataset.w - n * mile) > 0.5) { el.dataset.h = h; el.dataset.w = n * mile; el.innerHTML = h + '<i style="width:' + (n * mile).toFixed(0) + 'px;margin-inline:auto"></i>'; }
}

/* ---------- the key ---------- */
function legend() {
  var h = [], fams = {};
  if (LAYER.scull) h.push("<span>William Scull’s survey, printed London 1775, fitted to the modern ground</span>");
  if (LAYER.counties && !LAYER.scull && !LAYER.purchases) {
    CTY.forEach(function (c) { if (c.st === "PA" && live(c, NOW) && c.fam >= 0 && !unset(c)) fams[c.fam] = 1; });
    var k = Object.keys(fams);
    if (NOW > 17731231) { h.push("<span>Tint: the county of 1773 it was cut from</span>"); k.forEach(function (f) { var n = GEO.fam[f]; h.push('<span><i class="sw" style="background:' + (TINT[n] || TINT.rest) + '99"></i>' + esc(TINT[n] ? n : n === "No county" ? "None: " + "the purchases of 1784–1792" : n) + "</span>"); }); }
  }
  var road = false, sea = false; Object.keys(tags).forEach(function (t) { if (ROUTES[t]) { if (ROUTES[t].kind === "sea") sea = true; else road = true; } });
  if (road) h.push('<span><i class="ln"></i>Route of settlement or war</span>'); if (sea) h.push('<span><i class="ln sea"></i>Passage by sea</span>');
  if (LAYER.lines) h.push('<span><i class="ln edge"></i>Edge of a province of the land</span>');
  if (LAYER.purchases) h.push("<span>Purchases from the Indians, with the year of the deed</span>");
  if (tags.claims) h.push("<span>Hatched: ground another state governed</span>");
  $("legend").innerHTML = h.join("");
}

/* ---------- year, section, layers ---------- */
function setLayer(k, on) {
  LAYER[k] = on; $("l-" + k).setAttribute("aria-pressed", String(on));
  if (k === "scull") { $("fadebox").hidden = !on; if (on) load("scull", "img/scull-1775.webp"); }
}
function setYear(y, date) { YEAR = y; NOW = date || y * 10000 + 1231; $("slider").value = y; $("slider").setAttribute("aria-valuetext", String(y)); }
function count(n) { var s = {}; CTY.forEach(function (c) { if (c.st === "PA" && live(c, n) && !unset(c) && c.name !== "Erie Triangle") s[c.name] = 1; }); return Object.keys(s).length; }
function freeYear(y) {
  if (!free) { free = true; tags = {}; PLACES.forEach(function (p) { p.on = false; }); }
  setYear(y); $("nowyr").textContent = y;
  var n = count(NOW), born = {}; CTY.forEach(function (c) { if (c.st === "PA" && yr(c.from) === y && /created/.test(c.note) && !unset(c)) born[c.name] = 1; });
  born = Object.keys(born); var words = born.length > 4 ? born.length + " new" : "new: " + born.join(", ");
  $("nowtt").textContent = y < 1682 ? "Before the province" : y < 1685 ? "Three counties, their bounds not yet drawn" : n + " counties" + (born.length ? "; " + words : "");
  if (picked && !live(picked, NOW)) picked = null;
  legend(); redraw();
}
var mark = 0;
function setActive(i, o) {
  o = o || {}; i = Math.max(0, Math.min(SECS.length - 1, i)); var s = SECS[i];
  if (i !== cur || free) {
    if (cur >= 0) SECS[cur].el.classList.remove("cur");
    cur = i; free = false; picked = null; hot = null; s.el.classList.add("cur"); tags = {}; s.tags.forEach(function (t) { tags[t] = 1; });
    /* a few names are both a road and a place, or need a second handle */
    var alias = { "germantown-place": "germantown", "pequea-place": "pequea", "schoharie-place": "schoharie", "redstone-route": "redstone" };
    var here = {}; s.tags.forEach(function (t) { if (t === "redstone-route") return; if (alias[t]) here[alias[t]] = 1; else if (!ROUTES[t] || t === "redstone") here[t] = 1; });
    if (tags.redstone && !tags["redstone-route"]) delete tags.redstone;
    PLACES.forEach(function (p) { p.on = !!here[p.id] && p.from <= s.year && s.year <= p.to; });
    setYear(s.year, s.date);
    $("nowyr").textContent = s.year < 1638 ? "" : s.year;
    $("nowtt").textContent = s.title;
    ["purchases", "lines", "scull"].forEach(function (k) { setLayer(k, !!tags[k]); }); setLayer("counties", !tags.lines);
    t0Route = performance.now(); closePop(); legend(); fly(fit(frameBox(s.frame)), o.now ? 0 : 1100); redraw();
    clearTimeout(mark); mark = setTimeout(function () { try { history.replaceState(null, "", "#" + s.id); } catch (e) {} }, 350);      // once the reader has settled
  }
  if (o.scroll) scrollTo_(s);
}
function narrow() { return matchMedia("(max-width:860px)").matches; }
function box() { return narrow() ? null : $("read"); }
function scrollTo_(s) {
  suppressSpy = Date.now() + 800; var b = box();
  if (!b) { s.el.scrollIntoView({ block: "start" }); return; }
  var top = s.el.offsetTop - 40; b.scrollTo({ top: top, behavior: reduced || Math.abs(b.scrollTop - top) > 1500 ? "auto" : "smooth" });
}
function spy() {
  if (Date.now() < suppressSpy || playing) return;
  var b = box(), line = b ? b.getBoundingClientRect().top + 110 : $("side").getBoundingClientRect().bottom + 40, k = 0;
  SECS.forEach(function (s, i) { if (s.el.getBoundingClientRect().top <= line) k = i; });
  /* a little slack at the boundary, so a small move back and forth does not send the map back and forth */
  if (Math.abs(k - cur) === 1 && Math.abs(SECS[Math.max(k, cur)].el.getBoundingClientRect().top - line) < 20) return;
  if (k !== cur) setActive(k);
}

/* ---------- running the years ---------- */
var playing = 0;
function stop() { if (!playing) return; clearInterval(playing); playing = 0; $("play").textContent = "Play"; $("play").setAttribute("aria-pressed", "false"); }
$("play").addEventListener("click", function () {
  if (playing) { stop(); return; }
  var y = YEAR >= 1878 ? 1680 : Math.max(1680, YEAR); closePop(); fly(fit(frameBox("pa")));
  ["purchases", "lines", "scull"].forEach(function (k) { setLayer(k, false); }); setLayer("counties", true); freeYear(y);
  $("play").textContent = "Stop"; $("play").setAttribute("aria-pressed", "true");
  playing = setInterval(function () { if (YEAR >= 1878) { stop(); return; } freeYear(YEAR + 1); }, 170);
});

/* ---------- asking the map ---------- */
function chain(x, y) {
  var all = CTY.filter(function (c) { return holds(c, x, y); }), pa = [], also = [];
  function put(list, c) { var l = list[list.length - 1]; if (l && l.c.name === c.name && l.c.st === c.st) { l.to = c.to; } else list.push({ c: c, from: c.from, to: c.to }); }
  all.sort(function (a, b) { return a.from - b.from; }).forEach(function (c) { put(isClaim(c) ? also : pa, c); });
  return { main: pa, also: also };
}
function row(e, label) {
  var on = e.from <= NOW && NOW <= e.to, open = e.to >= (e.c.st === "PA" ? 18801231 : 18501231), a = Math.max(yr(e.from), 1638);
  return "<li" + (on ? ' class="cur"' : "") + '><button data-y="' + a + '" data-d="' + e.from + '"><span class="yr">' + a + "–" + (open ? "" : yr(e.to)) + "</span><span>" + esc(label || title(e.c)) + (e.c.st !== "PA" ? "<small>" + esc(STATES[e.c.st] || e.c.st) + "</small>" : "") + "</span></button></li>";
}
function openPop(html, px, py) {
  var p = $("pop"); p.innerHTML = '<button class="x" aria-label="Close">×</button>' + html; p.hidden = false; p.scrollTop = 0;
  var w = p.offsetWidth, h = p.offsetHeight; if (px == null) { px = VW; py = 0; }
  var left = px + 16 + w < VW - 8 ? px + 16 : px - 16 - w; if (left < 8) left = Math.max(8, (VW - w) / 2);
  p.style.left = left + "px"; p.style.top = Math.max(8, Math.min(py - 30, VH - h - 8)) + "px";
}
function closePop() { $("pop").hidden = true; if (picked) { picked = null; redraw(); } }
function askPoint(x, y, px, py, place) {
  stop(); var k = chain(x, y), now = k.main.filter(function (e) { return e.from <= NOW && NOW <= e.to; }).pop(), h = "";
  var c = CTY.filter(function (c) { return live(c, NOW) && !isClaim(c) && holds(c, x, y); }).pop();
  if (!k.main.length) { closePop(); return; }
  picked = c && !unset(c) ? c : null;
  h += "<h4>" + esc(place ? place.name : now ? title(now.c) : "Outside the county lines") + "</h4>";
  h += '<p class="what">' + (place ? (now ? esc(title(now.c)) + ", " : "") : now && now.c.st !== "PA" ? esc(STATES[now.c.st] || now.c.st) + ", " : "") + YEAR + (place && place.also ? "<br>" + esc(place.also) : !place && picked && picked.area ? "<br>" + picked.area.toLocaleString("en-US") + " square miles then" : "") + "</p>";
  if (place && place.note) h += "<p>" + esc(place.note) + "</p>";
  var pur = !place && GEO.purchases.filter(function (p) { return inside(p.rings, x, y); })[0];
  h += "<h5>Counties here, in order</h5><ol>" + k.main.map(function (e) { return row(e); }).join("") + "</ol>";
  if (k.also.length) h += "<h5>Also governed as</h5><ol>" + k.also.map(function (e) { return row(e); }).join("") + "</ol>";
  if (pur) h += "<h5>Bought</h5><p>" + esc(pur.note) + "</p>";
  if (picked) h += '<p style="margin-top:10px"><button class="ctl" data-c="' + picked.i + '">All about ' + esc(title(picked)) + "</button></p>";
  openPop(h, px, py); redraw();
}
function versions(c) { return CTY.filter(function (d) { return d.name === c.name && (d.st === c.st || (d.st + c.st).match(/^(VA|WV|KY){1,2}$/)) && !unset(d); }).sort(function (a, b) { return a.from - b.from; }); }
function askCounty(c, go) {
  stop(); var v = versions(c).filter(function (d) { return d.st === c.st; }), at = v.filter(function (d) { return live(d, NOW); })[0] || v[0];
  if (!live(at, NOW)) freeYear(yr(at.from) + (live(at, yr(at.from) * 10000 + 1231) ? 0 : 1));
  at = v.filter(function (d) { return live(d, NOW); })[0] || at; picked = at;
  if (go) { var b = at.claim ? boxOf(at.claim) : at.box, m = Math.max(b[2] - b[0], b[3] - b[1]) * 0.35; fly(fit([b[0] - m, b[1] - m, b[2] + m, b[3] + m])); }
  var name = c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), from = new RegExp("created (?:by [^.]*? )?from [^.;\\[]*\\b" + name + "\\b"), kids = {}, end = v[v.length - 1].to;
  CTY.forEach(function (d) { if (d.name !== c.name && from.test(d.note) && (d.st === c.st || c.st === "VA") && !kids[d.name + d.st]) kids[d.name + d.st] = d; });
  kids = Object.keys(kids).map(function (k) { return kids[k]; }).sort(function (a, b) { return a.from - b.from; });
  var h = "<h4>" + esc(title(c)) + '</h4><p class="what">' + esc(STATES[c.st] || c.st) + "<br>" + (at.area ? at.area.toLocaleString("en-US") + " square miles in " + YEAR : "") + (end < 18500101 ? "<br>Extinct after " + when(end) : "") + "</p>";
  h += "<h5>Its bounds, change by change</h5><ol>" + v.map(function (d) { return "<li" + (d === at ? ' class="cur"' : "") + '><button data-y="' + Math.max(1638, yr(d.from)) + '" data-d="' + d.from + '"><span class="yr">' + yr(d.from) + "</span><span>" + esc(d.note) + "<small>" + when(d.from) + "</small></span></button></li>"; }).join("") + "</ol>";
  if (kids.length) h += "<h5>Later counties cut from it</h5><ol>" + kids.map(function (d) { return '<li><button data-c="' + d.i + '"><span class="yr">' + yr(d.from) + "</span><span>" + esc(title(d)) + (d.st !== c.st ? "<small>" + esc(STATES[d.st]) + "</small>" : "") + "</span></button></li>"; }).join("") + "</ol>";
  openPop(h); redraw();
}
$("pop").addEventListener("click", function (e) {
  if (e.target.closest(".x")) { closePop(); return; }
  var b = e.target.closest("[data-c]"); if (b) { askCounty(CTY[+b.dataset.c], true); return; }
  b = e.target.closest("[data-y]"); if (!b) return;
  var keep = picked, y = +b.dataset.y, d = +b.dataset.d;
  freeYear(y); if (NOW < d || !CTY.some(function (c) { return live(c, NOW); })) freeYear(y + 1);
  if (d > 16380000) NOW = Math.max(d, NOW > d + 9999 ? d : d);          // stand on the day itself, not the end of its year
  picked = keep ? versions(keep).filter(function (c) { return live(c, NOW); })[0] || null : null;
  Array.prototype.forEach.call($("pop").querySelectorAll("li"), function (l) { l.classList.toggle("cur", l.contains(b)); }); redraw();
});

/* ---------- hands on the map ---------- */
var ptr = {}, moved = 0, pinch = null;
function pos(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function zoomAt(px, py, k) { flight = null; var x = unX(px), y = unY(py), s = V.s; V = clamp({ x: V.x, y: V.y, s: s * k }); V = clamp({ x: x - (px - VW / 2) / V.s, y: y + (py - VH / 2) / V.s, s: V.s }); redraw(); }
canvas.addEventListener("pointerdown", function (e) { canvas.setPointerCapture(e.pointerId); ptr[e.pointerId] = pos(e); moved = Object.keys(ptr).length > 1 ? 99 : 0; pinch = null; flight = null; $("tip").classList.remove("on"); });
canvas.addEventListener("pointermove", function (e) {
  var p = pos(e), ids = Object.keys(ptr);
  if (!ptr[e.pointerId]) { if (e.pointerType === "mouse") hover(p); return; }
  var o = ptr[e.pointerId]; ptr[e.pointerId] = p;
  if (ids.length === 1) {
    moved += Math.hypot(p[0] - o[0], p[1] - o[1]); if (moved < 5) return;
    canvas.classList.add("drag"); V = clamp({ x: V.x - (p[0] - o[0]) / V.s, y: V.y + (p[1] - o[1]) / V.s, s: V.s }); redraw();
  } else if (ids.length === 2) {
    var a = ptr[ids[0]], b = ptr[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (pinch) { V = clamp({ x: V.x - (m[0] - pinch.m[0]) / V.s, y: V.y + (m[1] - pinch.m[1]) / V.s, s: V.s }); zoomAt(m[0], m[1], d / pinch.d); }
    pinch = { d: d, m: m };
  }
});
function up(e) {
  var was = ptr[e.pointerId]; delete ptr[e.pointerId]; pinch = null; canvas.classList.remove("drag");
  if (!was || e.type === "pointercancel" || moved >= 5 || Object.keys(ptr).length) return;
  var p = pos(e), reach = e.pointerType === "mouse" ? 9 : 18, best = null;
  hits.forEach(function (h) { var d = Math.hypot(h[0] - p[0], h[1] - p[1]); if (d < reach && (!best || d < best[0])) best = [d, h[2]]; });
  if (hot) { hot = null; redraw(); }
  if (best) askPoint(best[1].x, best[1].y, p[0], p[1], best[1]); else askPoint(unX(p[0]), unY(p[1]), p[0], p[1]);
}
canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
canvas.addEventListener("wheel", function (e) { e.preventDefault(); var p = pos(e); zoomAt(p[0], p[1], Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0022))); }, { passive: false });
canvas.addEventListener("dblclick", function (e) { var p = pos(e); closePop(); zoomAt(p[0], p[1], 1.8); });
canvas.addEventListener("pointerleave", function () { $("tip").classList.remove("on"); });
canvas.addEventListener("keydown", function (e) {
  var k = { "+": 1.4, "=": 1.4, "-": 1 / 1.4 }[e.key]; if (k) { zoomAt(VW / 2, VH / 2, k); e.preventDefault(); }
  if (e.key === "Enter") askPoint(V.x, V.y, VW / 2, VH / 2);
});
function hover(p) {
  var x = unX(p[0]), y = unY(p[1]), t = $("tip"), h = "", near = hits.filter(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 9; })[0], best = [9, null];
  Object.keys(ROUTES).forEach(function (id) { if (tags[id]) ROUTES[id].d.forEach(function (q) { var d = Math.hypot(X(q[0]) - p[0], Y(q[1]) - p[1]); if (d < best[0]) best = [d, ROUTES[id]]; }); });
  var c = drawn.filter(function (c) { return !isClaim(c) && holds(c, x, y); }).pop(), cl = drawn.filter(function (c) { return isClaim(c) && holds(c, x, y); })[0];
  var st = near || best[1] ? null : streamAt(p, 6);
  if (st) h = esc(st.t) + (c ? "<i>" + esc(title(c)) + ", " + YEAR + "</i>" : "");
  else if (near) h = esc(near[2].name) + (near[2].also ? "<i>" + esc(near[2].also) + "</i>" : ""); else if (best[1]) h = esc(best[1].label) + (best[1].note ? "<i>" + esc(best[1].note) + "</i>" : "");
  else if (c) h = esc(title(c)) + "<i>" + (c.st !== "PA" ? esc(STATES[c.st]) + ", " : "") + YEAR + "</i>";
  if (cl) h += "<i>Also " + esc(title(cl)) + ", " + esc(STATES[cl.st]) + "</i>";
  if (!h) { t.classList.remove("on"); return; }
  t.innerHTML = h; t.style.left = Math.min(p[0] + 14, VW - t.offsetWidth - 6) + "px"; t.style.top = Math.min(p[1] + 14, VH - t.offsetHeight - 6) + "px"; t.classList.add("on");
}

/* ---------- finding a county or a town ---------- */
var INDEX = [], sel = 0, found = [];
function buildIndex() {
  var by = {}; CTY.forEach(function (c) { if (unset(c)) return; var k = c.name + "|" + c.st; if (!by[k]) by[k] = { t: c.name + (/District|Triangle/.test(c.name) ? "" : " County"), s: STATES[c.st] || c.st, c: c, pa: c.st === "PA" ? 0 : 1, from: c.from }; });
  INDEX = Object.keys(by).map(function (k) { return by[k]; }).concat(PLACES.map(function (p) { return { t: p.name, s: p.also || "town", p: p, pa: 0.5 }; }))
    .concat(GEO.streams.map(function (r) { return { t: r.t, r: r, pa: 0.7 }; }));
}
/* where a stream ends, by the modern county or state */
function mouth(r) {
  var e = r.d[r.d.length - 1], c = CTY.filter(function (c) { return c.to > 19000000 && !isClaim(c) && !unset(c) && holds(c, e[0], e[1]); })[0];
  return c ? "ends in " + title(c) + (c.st === "PA" ? "" : ", " + STATES[c.st]) : "stream";
}
function suggest() {
  var q = $("q").value.trim().toLowerCase().replace(/['’]/g, ""), ul = $("sug"); sel = 0; found = [];
  if (q) found = INDEX.map(function (e) { var n = e.t.toLowerCase().replace(/['’]/g, ""), a = (e.p && e.p.also || "").toLowerCase(), k = n.indexOf(q) === 0 ? 0 : (" " + n).indexOf(" " + q) >= 0 ? 1 : a.indexOf(q) >= 0 ? 2 : -1; return [k, e]; })
    .filter(function (r) { return r[0] >= 0; }).sort(function (a, b) { return a[0] - b[0] || a[1].pa - b[1].pa || (a[1].t < b[1].t ? -1 : 1); }).slice(0, 9).map(function (r) { return r[1]; });
  ul.innerHTML = found.length ? found.map(function (e, i) { return '<li role="option" data-i="' + i + '" aria-selected="' + (i === 0) + '">' + esc(e.t) + "<i>" + esc(e.r ? mouth(e.r) : e.c && e.pa === 0 ? "Pa., from " + yr(e.from) : e.c ? e.s : e.s) + "</i></li>"; }).join("") : q ? "<li>No county, town or stream by that name</li>" : "";
  ul.hidden = !q; $("q").setAttribute("aria-expanded", String(!!q));
}
function choose(i) {
  var e = found[i]; if (!e) return; $("sug").hidden = true; $("q").value = ""; $("q").blur(); $("q").setAttribute("aria-expanded", "false");
  hot = null; if (e.c) { askCounty(e.c, true); return; }
  if (e.r) { stop(); closePop(); hot = e.r; var v = fit(e.r.box, 60); v.s = Math.min(v.s, 0.012); fly(clamp(v)); return; }
  var p = e.p; if (YEAR < p.from || YEAR > p.to) freeYear(YEAR < p.from ? Math.max(1638, p.from) : p.to);
  p.on = true; fly(clamp({ x: p.x, y: p.y, s: Math.max(V.s, 0.0026) })); setTimeout(function () { askPoint(p.x, p.y, X(p.x), Y(p.y), p); }, reduced ? 30 : 1150);
}
$("q").addEventListener("input", suggest); $("q").addEventListener("focus", suggest);
$("q").addEventListener("blur", function () { setTimeout(function () { $("sug").hidden = true; }, 180); });
$("q").addEventListener("keydown", function (e) {
  if (e.key === "Enter") { choose(sel); e.preventDefault(); } if (e.key === "Escape") { $("q").value = ""; $("sug").hidden = true; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { sel = Math.max(0, Math.min(found.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); Array.prototype.forEach.call($("sug").children, function (l, i) { l.setAttribute("aria-selected", String(i === sel)); if (i === sel) l.scrollIntoView({ block: "nearest" }); }); e.preventDefault(); }
});
$("sug").addEventListener("pointerdown", function (e) { var l = e.target.closest("[data-i]"); if (l) { e.preventDefault(); choose(+l.dataset.i); } });

/* ---------- controls ---------- */
$("slider").addEventListener("input", function (e) { stop(); freeYear(+e.target.value); });
$("prev").addEventListener("click", function () { stop(); setActive(cur - 1, { scroll: true }); });
$("next").addEventListener("click", function () { stop(); setActive(cur + 1, { scroll: true }); });
$("zin").addEventListener("click", function () { zoomAt(VW / 2, VH / 2, 1.6); });
$("zout").addEventListener("click", function () { zoomAt(VW / 2, VH / 2, 1 / 1.6); });
$("home").addEventListener("click", function () { fly(fit(frameBox(free ? "pa" : SECS[cur].frame))); });
$("full").addEventListener("click", function () {
  var on = $("split").classList.toggle("full"); $("full").setAttribute("aria-pressed", String(on)); closePop(); resize();
  if (!on) { drawProfile(); scrollTo_(SECS[cur]); } flight = null; V = fit(frameBox(free ? "pa" : SECS[cur].frame)); redraw();
});
["counties", "purchases", "lines", "scull"].forEach(function (k) { $("l-" + k).addEventListener("click", function () { setLayer(k, !LAYER[k]); legend(); redraw(); }); });
$("fade").addEventListener("input", function (e) { scullAlpha = e.target.value / 100; redraw(); });
$("text").addEventListener("click", function (e) { var h = e.target.closest(".hd"); if (h) { stop(); setActive(+h.closest(".sec").dataset.i, { scroll: true }); } });
window.addEventListener("keydown", function (e) {
  if (e.key === "Escape") { closePop(); stop(); } if (/INPUT/.test(e.target.tagName) || !SECS.length || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "ArrowRight") { stop(); setActive(cur + 1, { scroll: true }); } if (e.key === "ArrowLeft") { stop(); setActive(cur - 1, { scroll: true }); }
});
var tick = false; function onScroll() { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; spy(); }); } }
$("read").addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("scroll", onScroll, { passive: true });

Promise.all([fetch("geo.json").then(function (r) { if (!r.ok) throw new Error("geo.json " + r.status); return r.json(); }), fetch("text.txt").then(function (r) { if (!r.ok) throw new Error("text.txt " + r.status); return r.text(); })]).then(function (res) {
  GEO = res[0]; decode(GEO); parse(res[1]); buildIndex(); resize();
  load("wide", "img/relief-wide.webp"); load("pa", "img/relief-pa.webp");
  $("ticks").innerHTML = [1650, 1700, 1750, 1800, 1850].map(function (y) { return '<span style="left:' + (y - 1638) / 240 * 100 + '%">' + y + "</span>"; }).join("");
  drawProfile(); var want = location.hash.slice(1), k = 0; SECS.forEach(function (s, i) { if (s.id === want) k = i; });
  setActive(k, { now: true, scroll: k > 0 });
  var pr = $("prof"); if (pr) new ResizeObserver(drawProfile).observe(pr);
  new ResizeObserver(resize).observe($("mapcard"));
}).catch(function (err) { $("text").innerHTML = '<p style="color:var(--accent)">The text or the map could not be loaded (' + esc(err.message || err) + ").</p>"; });
})();
