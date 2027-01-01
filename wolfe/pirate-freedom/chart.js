/* The chart. geo.json is the ground; voyage.js is the voyage. Everything is drawn on one canvas in Mercator,
   so a line drawn straight is a line of constant bearing. */
(function () {
"use strict";
var $ = function (s) { return document.querySelector(s); }, cv = $("#chart"), cx = cv.getContext("2d"), box = $("#sea"), R = Math.PI / 180;
var still = matchMedia("(prefers-reduced-motion:reduce)").matches, dark = matchMedia("(prefers-color-scheme:dark)");
var my = function (lat) { return Math.log(Math.tan(Math.PI / 4 + lat * R / 2)) / R; }, lat_ = function (y) { return (2 * Math.atan(Math.exp(y * R)) - Math.PI / 2) / R; };

/* ---------- inks ---------- */
var INK = {
 light: { deep: ["#f4f7ec", "#dfece1", "#cde2da", "#bcd7d2"], land: "#efc650", wash: "#c98f22", shore: "#5d8f5a", coast: "#33230f", hill: "#f8dd8a", hillink: "#6b4a1e", shade: "#bd8529", river: "#3f7f8f",
  route: "#b5122e", ig: "#14653f", past: "#6d2b35", case: "#fbf8ea", ink: "#1d2a22", red: "#a80f29", halo: "#fbf7e2", water: "#2c6570", rh: ["#1d2a22", "#2f7d4f", "#b5122e"], rha: .17, frame: "#1d2a22", mark: "#fffdf2" },
 dark: { deep: ["#25504f", "#1b4043", "#14343a", "#0f2a31"], land: "#b8913a", wash: "#8b6420", shore: "#3f7350", coast: "#0d1210", hill: "#cba650", hillink: "#3d2a10", shade: "#8a6220", river: "#1f4d59",
  route: "#ff5a62", ig: "#7fe0a8", past: "#d99a8c", case: "#10201f", ink: "#f3ecd2", red: "#ffb3a8", halo: "#14211d", water: "#a9d3cf", rh: ["#f3ecd2", "#6fc08e", "#ff8a8a"], rha: .13, frame: "#f3ecd2", mark: "#14211d" }
};
var C = INK[dark.matches ? "dark" : "light"];

/* ---------- ships: outlines in a box 100 by 80, bow to the right ---------- */
function sq(x, t, b, w) { var l = x - w / 2, r = x + w / 2, m = (t + b) / 2; return "M" + l + " " + t + "H" + r + "Q" + (r + 6) + " " + m + " " + r + " " + b + "Q" + x + " " + (b - 3) + " " + l + " " + b + "Q" + (l + 6) + " " + m + " " + l + " " + t + "Z"; }
function mast(x, t, b) { return "M" + (x - .9) + " " + t + "H" + (x + .9) + "V" + b + "H" + (x - .9) + "Z"; }
var HULL = "M8 55L12 53L14 58H74L90 53L99 50L91 57L84 70Q82 73 78 73H22Q16 73 14 68Z", SLOOP = "M16 60L20 62H72L96 54L82 64L76 72H26Q20 71 16 60Z";
var RIG = {
 brig: { h: HULL, s: [sq(34, 12, 25, 17), sq(34, 27, 48, 24), sq(62, 14, 26, 16), sq(62, 28, 49, 23)], m: [mast(34, 8, 58), mast(62, 10, 58)] },
 brigantine: { h: HULL, s: ["M33 14L16 22L10 50H33Z", sq(62, 12, 25, 17), sq(62, 27, 49, 24), "M66 16L95 50L74 48Z"], m: [mast(34, 8, 58), mast(62, 8, 58)] },
 ship: { h: HULL, s: [sq(22, 22, 32, 12), "M29 34L13 44L9 52H24Z", sq(44, 8, 22, 18), sq(44, 24, 49, 25), sq(70, 12, 25, 16), sq(70, 27, 49, 21)], m: [mast(22, 18, 58), mast(44, 4, 58), mast(70, 9, 58)] },
 jury: { h: HULL, s: [sq(22, 22, 32, 12), "M44 34L28 31L30 50H44Z", sq(70, 12, 25, 16), sq(70, 27, 49, 21)], m: [mast(22, 18, 58), mast(45, 36, 58), mast(70, 9, 58)] },
 schooner: { h: HULL, s: ["M31 14L16 21L8 51H31Z", "M59 12L43 19L37 51H59Z", "M63 13L95 50L71 48Z"], m: [mast(32, 8, 58), mast(60, 7, 58)] },
 sloop: { h: SLOOP, s: ["M47 10L26 20L8 55H47Z", "M51 11L93 53L60 55Z"], m: [mast(49, 5, 62)] },
 boat: { h: "M18 60Q50 66 86 58Q80 72 70 73H34Q22 72 18 60Z", s: ["M48 16L74 54L44 56Z"], m: [mast(46, 14, 62)] },
 piragua: { h: "M4 58Q50 66 97 56Q92 68 82 69H18Q8 68 4 58Z", s: [], m: ["M28 40L31 39L25 74L22 74Z", "M48 40L51 39L45 75L42 75Z", "M68 40L71 39L65 74L62 74Z", "M30 46a5 5 0 1 0 .1 0ZM26 52h9v9h-9Z", "M50 46a5 5 0 1 0 .1 0ZM46 52h9v10h-9Z", "M70 46a5 5 0 1 0 .1 0ZM66 52h9v9h-9Z"] },
 plane: { c: "#fffdf3", h: "M6 40L1 22H9L20 35H78Q94 36 98 43Q94 49 80 49H24Q12 48 6 40Z", s: ["M56 44L34 68H43L70 45Z"], m: [] },
 foot: null
};
function ship(kind, x, y, s, flip, heel) {
  var r = RIG[kind]; if (!r) { cx.beginPath(); cx.arc(x, y, 5.5, 0, 7); cx.fillStyle = C.route; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = C.case; cx.stroke(); return; }
  cx.save(); cx.translate(x, y); cx.rotate(heel || 0); cx.scale(flip ? -s / 100 : s / 100, s / 100); cx.translate(-50, -66); cx.lineJoin = "round";
  var all = [r.h].concat(r.s, r.m), k;
  cx.strokeStyle = C.case; cx.lineWidth = 13; for (k = 0; k < all.length; k++) cx.stroke(new Path2D(all[k]));
  cx.fillStyle = dark.matches ? "#f7efd6" : "#fffdf3"; cx.strokeStyle = dark.matches ? "#101815" : "#1d2a22"; cx.lineWidth = 2.4;
  r.m.forEach(function (d) { var p = new Path2D(d); cx.save(); cx.fillStyle = "#4a2d16"; cx.fill(p); cx.restore(); });
  r.s.forEach(function (d) { var p = new Path2D(d); cx.fill(p); cx.stroke(p); });
  cx.fillStyle = r.c || "#5a2f17"; var h = new Path2D(r.h); cx.fill(h); cx.stroke(h); cx.restore();
}

/* ---------- the ground ---------- */
var G = null, V = { x: -72, y: my(5), k: 8 }, W = 0, H = 0, D = 1;
function path(list, closed) {
  var p = new Path2D(), i, j, a, x, y;
  for (i = 0; i < list.length; i++) { a = list[i]; x = a[0]; y = a[1]; p.moveTo(x / 1e4, my(y / 1e4)); for (j = 2; j < a.length; j += 2) { x += a[j]; y += a[j + 1]; p.lineTo(x / 1e4, my(y / 1e4)); } if (closed) p.closePath(); }
  return p;
}
function load(g) {
  G = { far: path(g.far, 1), farlake: path(g.farlake, 1), mid: path(g.mid.land, 1), midlake: path(g.mid.lake, 1), midbox: g.mid.box, deep: g.deep.map(function (d) { return path(d, 1); }), deepnear: g.deepnear.map(function (d) { return path(d, 1); }), deepbox: g.deepbox, hill: g.hill };
  G.near = g.near.map(function (n) { return { box: n.box, land: path(n.land, 1), lake: path(n.lake, 1) }; });
  G.river = [path(g.river.filter(function (r) { return r[0] <= 3; }).map(function (r) { return r[1]; })), path(g.river.filter(function (r) { return r[0] > 3; }).map(function (r) { return r[1]; }))];
}
var X = function (lon) { return (lon - V.x) * V.k + W / 2; }, Y = function (lat) { return H / 2 - (my(lat) - V.y) * V.k; };
function geo() { cx.setTransform(D * V.k, 0, 0, -D * V.k, D * (W / 2 - V.x * V.k), D * (H / 2 + V.y * V.k)); }
function px() { cx.setTransform(D, 0, 0, D, 0, 0); }
function seen() { return [V.x - W / 2 / V.k, lat_(V.y - H / 2 / V.k), V.x + W / 2 / V.k, lat_(V.y + H / 2 / V.k)]; }
function meets(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }
/* boxes are drawn a little inside their cut edges, so that the cut is never inked */
function clipbox(b) { var i = 17 / V.k; cx.beginPath(); cx.rect(b[0] + i, my(b[1]) + i, b[2] - b[0] - 2 * i, my(b[3]) - my(b[1]) - 2 * i); cx.clip(); }
function clipout(bs) { var i = 18.5 / V.k; cx.beginPath(); cx.rect(-400, -400, 800, 800); bs.forEach(function (b) { cx.rect(b[2] - i, my(b[1]) + i, b[0] - b[2] + 2 * i, my(b[3]) - my(b[1]) - 2 * i); }); cx.clip("evenodd"); }

function land(p, lake, quick) {
  cx.lineJoin = "round"; var u = 1 / V.k;
  if (!quick) { cx.strokeStyle = C.shore; cx.globalAlpha = .2; cx.lineWidth = 15 * u; cx.stroke(p); cx.globalAlpha = .34; cx.lineWidth = 7 * u; cx.stroke(p); cx.globalAlpha = 1; }
  cx.fillStyle = C.land; cx.fill(p);
  if (!quick) { cx.save(); cx.clip(p); cx.strokeStyle = C.wash; cx.globalAlpha = .2; cx.lineWidth = 20 * u; cx.stroke(p); cx.globalAlpha = .3; cx.lineWidth = 9 * u; cx.stroke(p); cx.restore(); cx.globalAlpha = 1; }
  cx.strokeStyle = C.coast; cx.lineWidth = 1.25 * u; cx.stroke(p);
  if (lake) { cx.fillStyle = C.deep[0]; cx.fill(lake); cx.lineWidth = u; cx.stroke(lake); }
}
/* a net of rhumb lines from two centers, sixteen winds each */
var ROSE = [[-46, 27], [-108, -24]];
function rhumbs() {
  cx.globalAlpha = C.rha; cx.lineWidth = 1;
  ROSE.forEach(function (c) {
    var x = X(c[0]), y = Y(c[1]), far = 60000, i, a;
    for (i = 0; i < 32; i++) { a = i * Math.PI / 16; cx.strokeStyle = C.rh[i % 4 === 0 ? 0 : i % 2 === 0 ? 1 : 2]; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far); cx.stroke(); }
  });
  cx.globalAlpha = 1;
}
function rose(c) {
  var x = X(c[0]), y = Y(c[1]), r = Math.max(26, Math.min(120, V.k * 4.6)), i, a, q;
  if (x < -r || y < -r || x > W + r || y > H + r) return;
  cx.save(); cx.translate(x, y); cx.rotate(spin); cx.lineWidth = 1; cx.strokeStyle = C.ink;
  cx.beginPath(); cx.arc(0, 0, r * .62, 0, 7); cx.fillStyle = C.deep[0]; cx.fill(); cx.stroke();
  for (q = 2; q >= 0; q--) for (i = 0; i < 16; i++) {
    if ((q === 0 && i % 4) || (q === 1 && i % 4 !== 2) || (q === 2 && i % 2 === 0)) continue;
    a = i * Math.PI / 8 - Math.PI / 2; var L = r * [1, .8, .6][q], b = r * .15 * [1, .92, .8][q], da = Math.PI / (q === 0 ? 4 : q === 1 ? 4 : 8);
    [[-1, [C.ink, "#2f7d4f", C.route][q]], [1, C.halo]].forEach(function (h) { cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(a) * L, Math.sin(a) * L); cx.lineTo(Math.cos(a + h[0] * da) * b * 1.5, Math.sin(a + h[0] * da) * b * 1.5); cx.closePath(); cx.fillStyle = h[1]; cx.fill(); cx.stroke(); });
  }
  cx.fillStyle = C.route; cx.beginPath(); cx.moveTo(0, -r * 1.3); cx.quadraticCurveTo(r * .2, -r * 1.14, r * .05, -r * 1.02); cx.lineTo(-r * .05, -r * 1.02); cx.quadraticCurveTo(-r * .2, -r * 1.14, 0, -r * 1.3); cx.fill();
  cx.restore();
}
function hills(quick) {
  var band = V.k < 14 ? 0 : V.k < 62 ? 1 : 2, h = G.hill[band], s = seen(), i, x, y, z;
  if (band === 2 && !(s[0] > -98 && s[2] < -60 && s[1] > 6.5 && s[3] < 21.5)) { h = G.hill[1]; }
  var S = Math.max(.62, Math.min(1.5, V.k * [1.5, .55, .17][band] / 21)); if (V.k > 400) S *= 1.2;
  cx.lineJoin = "round"; cx.lineWidth = .9; var list = [];
  for (i = 0; i < h.length; i += 3) { x = h[i] / 100; y = h[i + 1] / 100; if (x > s[0] && x < s[2] && y > s[1] - .3 && y < s[3]) list.push([X(x), Y(y), h[i + 2] * 2.2 + 5]); }
  if (band) for (i = 0, h = G.hill[0]; i < h.length; i += 3) { x = h[i] / 100; y = h[i + 1] / 100; if (!(x > G.midbox[0] && x < G.midbox[2] && y > G.midbox[1] && y < G.midbox[3]) && x > s[0] && x < s[2] && y > s[1] - .3 && y < s[3]) list.push([X(x), Y(y), h[i + 2] * 2.2 + 5]); }
  list.sort(function (a, b) { return a[1] - b[1]; });
  for (i = 0; i < list.length; i++) {
    x = list[i][0]; y = list[i][1]; z = list[i][2] * S;
    cx.beginPath(); cx.moveTo(x - z * 1.05, y); cx.quadraticCurveTo(x - z * .45, y - z * .25, x - z * .2, y - z * 1.05); cx.quadraticCurveTo(x, y - z * 1.3, x + z * .22, y - z); cx.quadraticCurveTo(x + z * .5, y - z * .3, x + z * 1.05, y);
    cx.fillStyle = C.hill; cx.fill();
    if (!quick) { cx.save(); cx.clip(); cx.beginPath(); cx.moveTo(x + z * .05, y - z * 1.25); cx.quadraticCurveTo(x + z * .1, y - z * .5, x + z * .35, y); cx.lineTo(x + z * 1.1, y); cx.lineTo(x + z * .2, y - z * 1.2); cx.fillStyle = C.shade; cx.fill(); cx.restore(); }
    cx.beginPath(); cx.moveTo(x - z * 1.05, y); cx.quadraticCurveTo(x - z * .45, y - z * .25, x - z * .2, y - z * 1.05); cx.quadraticCurveTo(x, y - z * 1.3, x + z * .22, y - z); cx.quadraticCurveTo(x + z * .5, y - z * .3, x + z * 1.05, y);
    cx.strokeStyle = C.hillink; cx.stroke();
  }
}

/* ---------- the courses ---------- */
var E = [], LEG = [];
PARTS.forEach(function (p, pi) { p[1].forEach(function (e) { e.part = pi; e.coda = !!p[2]; e.n = E.length; E.push(e); e.runs = e.legs.map(function (l) { var o = smooth(l); o.ship = l.ship || e.ship; o.coda = e.coda; o.e = e; LEG.push(o); return o; }); }); });
function smooth(l) {
  var p = l.p.map(function (q) { return [q[0], my(q[1])]; }), out = [], i, t, n = p.length;
  for (i = 0; i < n - 1; i++) {
    var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (t = 0; t < 1; t += .08) { var t2 = t * t, t3 = t2 * t, T = .42;
      out.push([0, 1].map(function (k) { var m1 = (c[k] - a[k]) * T, m2 = (d[k] - b[k]) * T; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m2; })); }
  }
  out.push(p[n - 1]); var s = [0]; for (i = 1; i < out.length; i++) s.push(s[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { q: out, s: s, len: s[s.length - 1], f: l.f, land: l.land };
}
function along(l, d) {
  for (var i = 1; i < l.s.length - 1 && l.s[i] < d; i++);
  var a = l.q[i - 1], b = l.q[i], t = Math.max(0, Math.min(1, (d - l.s[i - 1]) / ((l.s[i] - l.s[i - 1]) || 1)));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, b[0] - a[0], b[1] - a[1], i];
}
function sx(q) { return (q[0] - V.x) * V.k + W / 2; } function sy(q) { return H / 2 - (q[1] - V.y) * V.k; }
function draw1(l, upto, now) {
  var w = now ? 3.4 : 1.9, e = along(l, upto), i;
  cx.beginPath(); cx.moveTo(sx(l.q[0]), sy(l.q[0])); for (i = 1; i < e[4]; i++) cx.lineTo(sx(l.q[i]), sy(l.q[i])); cx.lineTo(sx(e), sy(e));
  cx.lineJoin = cx.lineCap = "round"; cx.setLineDash([]); cx.strokeStyle = C.case; cx.globalAlpha = now ? .85 : .5; cx.lineWidth = w + 3.4; cx.stroke(); cx.globalAlpha = now ? 1 : .8;
  cx.strokeStyle = l.coda ? C.ig : now ? C.route : C.past; cx.lineWidth = l.f ? w : w + .7; if (!l.f) cx.setLineDash([.1, now ? 7.6 : 5.6]); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1;
  if (now || all) { /* barbs to show the way */
    var L = l.len * V.k, n = Math.max(1, Math.min(4, Math.floor(L / 190)));
    for (i = 0; i < n; i++) { var d = l.len * (i + .5) / n; if (d > upto || L < 46) continue; var a = along(l, d), th = Math.atan2(-a[3], a[2]), x = sx(a), y = sy(a), z = now ? 7.5 : 5.5;
      cx.save(); cx.translate(x, y); cx.rotate(th); cx.beginPath(); cx.moveTo(z, 0); cx.lineTo(-z * .8, -z * .78); cx.lineTo(-z * .35, 0); cx.lineTo(-z * .8, z * .78); cx.closePath(); cx.lineWidth = 3; cx.strokeStyle = C.case; cx.stroke(); cx.fillStyle = l.coda ? C.ig : now ? C.route : C.past; cx.fill(); cx.restore(); }
  }
}

/* ---------- names ---------- */
var KEYS = Object.keys(PLACES), spots = [], taken = [], lettering = true;
var USED = {}; E.forEach(function (e) { (USED[e.at] = USED[e.at] || []).push(e.n); (e.b + (e.r || "")).replace(/\{(\w+)/g, function (m, k) { (USED[k] = USED[k] || []).indexOf(e.n) < 0 && USED[k].push(e.n); }); });
function free(b) { if (b[0] < 50 || b[1] < 18 || b[2] > W - 20 || b[3] > H - 20) return false; for (var i = 0; i < taken.length; i++) if (b[0] < taken[i][2] && b[2] > taken[i][0] && b[1] < taken[i][3] && b[3] > taken[i][1]) return false; return true; }
function text(s, x, y, fill) { cx.strokeStyle = C.halo; cx.lineWidth = 4; cx.lineJoin = "round"; cx.strokeText(s, x, y); cx.fillStyle = fill; cx.fillText(s, x, y); }
function names(cur) {
  var s = seen(), pool = []; spots = []; taken = [];
  document.querySelectorAll("#sea .over").forEach(function (o) { taken.push([o.offsetLeft - 4, o.offsetTop - 4, o.offsetLeft + o.offsetWidth + 4, o.offsetTop + o.offsetHeight + 4]); });
  if (cur && cur.runs.length) { var l = cur.runs[cur.runs.length - 1], q = l.q[l.q.length - 1], z = RIG[SHIPS[l.ship][2]] ? (W < 560 ? 20 : 25) : 7; taken.push([sx(q) - z, sy(q) - z * 1.35, sx(q) + z, sy(q) + 8]); }
  var live = {}; if (cur) { live[cur.at] = 2; (cur.b + (cur.r || "")).replace(/\{(\w+)/g, function (m, k) { live[k] = live[k] || 1; }); }
  if (pick) live[pick] = 3;
  KEYS.forEach(function (k) { var p = PLACES[k]; if (!p[2] || p[0] < s[0] || p[0] > s[2] || p[1] < s[1] || p[1] > s[3]) return;
    if (V.k < p[8] && !live[k]) return; if (!p[5] && !live[k] && !all && !(USED[k] && cur && Math.min.apply(0, USED[k]) <= cur.n)) return;
    pool.push([k, p, (live[k] || 0) * 10 - p[7] - (/^[wc]\d/.test(k) ? .5 : 0)]); });
  pool.sort(function (a, b) { return b[2] - a[2]; });
  pool.forEach(function (o) { if (/^[wc]\d/.test(o[0]) || o[1][4] === "w") return; var x = X(o[1][0]), y = Y(o[1][1]); taken.push([x - 5, y - 5, x + 5, y + 5]); });
  pool.forEach(function (o) {
    var k = o[0], p = o[1], x = X(p[0]), y = Y(p[1]), area = /^[wc]\d/.test(k), hot = live[k], big = hot > 1;
    if (area) {
      var co = k[0] === "c", f = co ? Math.min(p[7] < 3 ? 30 : 19, 15 + V.k * (p[7] < 2 ? .22 : .1)) : Math.min(23, 14 + V.k * .07); if (hot) f += 1;
      cx.font = (co ? "" : "italic ") + f.toFixed(1) + "px Fell,Georgia,serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.letterSpacing = co ? (f * .09).toFixed(1) + "px" : "0px";
      var rows = p[2].length > 15 && !co ? split(p[2]) : [p[2]], w = Math.max.apply(0, rows.map(function (r) { return cx.measureText(r).width; })), h = rows.length * f * 1.02, off = 0, b;
      for (off = 0; off < 5; off++) { var dy = [0, -1.1, 1.1, -2.1, 2.1][off] * f; b = [x - w / 2 - 3, y + dy - h / 2, x + w / 2 + 3, y + dy + h / 2]; if (free(b)) { taken.push(b); rows.forEach(function (r, i) { text(r, x, y + dy + (i - (rows.length - 1) / 2) * f * 1.02, hot ? C.red : co ? C.ink : C.water); }); if (hot) spots.push([k, b]); break; } }
      cx.letterSpacing = "0px"; return;
    }
    var v = p[4] === "v", f2 = big ? 19 : hot ? 17.5 : p[7] < 2 ? 17 : p[7] < 4 ? 15.5 : 14.5, water = p[4] === "w"; cx.font = (v && p[5] ? "" : "italic ") + f2 + "px Fell,Georgia,serif"; cx.textBaseline = "middle"; cx.letterSpacing = "0px";
    var w2 = cx.measureText(p[2]).width, g = 9, sides = { e: [x + g, y, "left"], w: [x - g, y, "right"], n: [x, y - f2 * .95, "center"], s: [x, y + f2 * .98, "center"], ne: [x + 6, y - f2 * .8, "left"], se: [x + 6, y + f2 * .85, "left"], nw: [x - 6, y - f2 * .8, "right"], sw: [x - 6, y + f2 * .85, "right"], nn: [x, y - 60, "center"], ss: [x, y + 32, "center"] };
    var order = [p[9]].concat(["e", "w", "n", "s", "ne", "se", "nw", "sw"].concat(hot ? ["ss", "nn"] : [])), done = false;
    for (var i = 0; i < order.length && !done; i++) { var q = sides[order[i]]; if (!q) continue; var x0 = q[2] === "left" ? q[0] : q[2] === "right" ? q[0] - w2 : q[0] - w2 / 2, bb = [x0 - 2, q[1] - f2 * .5, x0 + w2 + 2, q[1] + f2 * .5];
      if (free(bb)) { taken.push(bb); cx.textAlign = q[2]; text(p[2], q[0], q[1], water ? C.water : v ? C.red : C.ink); spots.push([k, [Math.min(bb[0], x - 9), Math.min(bb[1], y - 9), Math.max(bb[2], x + 9), Math.max(bb[3], y + 9)]]); done = true; } }
    if (!done && !hot && p[7] > 2) return; if (water) return;
    if (!done) spots.push([k, [x - 9, y - 9, x + 9, y + 9]]);
    cx.beginPath(); cx.arc(x, y, big ? 5.2 : 4, 0, 7); cx.lineWidth = 1.9; cx.fillStyle = p[5] ? (v ? C.red : C.ink) : C.mark; cx.fill(); cx.strokeStyle = p[5] ? C.mark : v ? C.red : C.ink; cx.stroke();
    if (k === pick) { cx.beginPath(); cx.arc(x, y, 11, 0, 7); cx.strokeStyle = C.route; cx.lineWidth = 2.2; cx.stroke(); }
  });
}
function split(s) { var w = s.split(" "), best = 1, d = 99; for (var i = 1; i < w.length; i++) { var q = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length); if (q < d) { d = q; best = i; } } return [w.slice(0, best).join(" "), w.slice(best).join(" ")]; }

/* ---------- the border: degrees on all four sides ---------- */
function deg(v, lat) { var a = Math.abs(v), d = Math.floor(a + 1e-6), m = Math.round((a - d) * 60); return d + "°" + (m ? (m < 10 ? "0" : "") + m + "′" : "") + (a < 1e-6 ? "" : lat ? (v < 0 ? "S" : "N") : (v < 0 ? "W" : "E")); }
function border() {
  var s = seen(), b = 7, steps = [20, 10, 5, 2, 1, .5, 1 / 6, 1 / 12, 1 / 30], i, v, a, z, odd;
  cx.fillStyle = C.mark; cx.fillRect(0, 0, W, b); cx.fillRect(0, H - b, W, b); cx.fillRect(0, 0, b, H); cx.fillRect(W - b, 0, b, H);
  var st = steps.filter(function (q) { return q * V.k > 74; }).pop() || 20; cx.fillStyle = C.frame; cx.font = "12.5px Fell,Georgia,serif"; cx.textBaseline = "middle"; cx.letterSpacing = "0px";
  for (v = Math.floor(s[0] / st); v * st < s[2]; v++) { odd = ((v % 2) + 2) % 2; a = Math.max(b, X(v * st)); z = Math.min(W - b, X((v + 1) * st)); if (odd) { cx.fillRect(a, 1.5, z - a, b - 3); cx.fillRect(a, H - b + 1.5, z - a, b - 3); } }
  for (v = Math.floor(s[1] / st); v * st < s[3]; v++) { odd = ((v % 2) + 2) % 2; a = Math.max(b, Y((v + 1) * st)); z = Math.min(H - b, Y(v * st)); if (odd && z > a) { cx.fillRect(1.5, a, b - 3, z - a); cx.fillRect(W - b + 1.5, a, b - 3, z - a); } }
  if (lettering) {
    for (v = Math.ceil(s[0] / st); v * st < s[2]; v++) { a = X(v * st); if (a > 44 && a < W - 44) { cx.textAlign = "center"; text(deg(v * st), a, b + 9, C.ink); } }
    for (v = Math.ceil(s[1] / st); v * st < s[3]; v++) { a = Y(v * st); if (a > 30 && a < H - 30) { cx.textAlign = "left"; text(deg(v * st, 1), b + 4, a, C.ink); } }
  }
  cx.strokeStyle = C.frame; cx.lineWidth = 1; cx.strokeRect(.5, .5, W - 1, H - 1); cx.strokeRect(b - .5, b - .5, W - 2 * b + 1, H - 2 * b + 1);
}
function scale() {
  var nm = 60 * Math.cos(lat_(V.y) * R), per = V.k / nm, n = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].filter(function (q) { return q * per < 130; })[0] || 1;
  $("#bar i").style.width = (n * per).toFixed(0) + "px"; $("#bar b").textContent = n + (n > 1 ? " sea miles" : " sea mile");
}

/* ---------- a frame ---------- */
var opened = false, cur = null, prog = 1, all = false, pick = null, moving = false, asked = 0, courses = true;
function paint() {
  asked = 0; if (!G || !W) return;
  var s = seen(), quick = moving, useMid = V.k > 12 && s[2] < G.midbox[2] + 8 && meets(s, G.midbox), b = G.midbox;
  px(); cx.fillStyle = C.deep[0]; cx.fillRect(0, 0, W, H);
  geo(); if (V.k < 300) { var dn = V.k > 14 && meets(s, G.deepbox); if (dn) { cx.save(); clipbox(G.deepbox); G.deepnear.forEach(function (d, i) { cx.fillStyle = C.deep[i + 1]; cx.fill(d); }); cx.restore(); cx.save(); clipout([G.deepbox]); } G.deep.forEach(function (d, i) { cx.fillStyle = C.deep[i + 1]; cx.fill(d); }); if (dn) cx.restore(); }
  px(); rhumbs(); geo();
  if (useMid && V.k > 12) {
    if (!(s[0] >= b[0] && s[2] <= b[2] && s[1] >= b[1] && s[3] <= b[3])) { cx.save(); clipout([b]); land(G.far, G.farlake, quick); cx.restore(); }
    var near = V.k > 70 ? G.near.filter(function (n) { return meets(s, n.box); }) : [];
    var inside = near.filter(function (n) { return s[0] >= n.box[0] && s[2] <= n.box[2] && s[1] >= n.box[1] && s[3] <= n.box[3]; });
    if (inside.length) { near = [inside.sort(function (p, q) { return (p.box[2] - p.box[0]) - (q.box[2] - q.box[0]); })[0]]; land(near[0].land, near[0].lake, quick); }
    else {
      cx.save(); clipout(near.map(function (n) { return n.box; })); cx.save(); clipbox(b); land(G.mid, G.midlake, quick); cx.restore(); cx.restore();
      near.forEach(function (n) { cx.save(); clipbox(n.box); land(n.land, n.lake, quick); cx.restore(); });
    }
  } else land(G.far, G.farlake, quick);
  cx.strokeStyle = C.river; cx.lineWidth = 1.5 / V.k; cx.stroke(G.river[0]); if (V.k > 22) { cx.lineWidth = 1 / V.k; cx.stroke(G.river[1]); }
  px(); hills(quick); ROSE.forEach(rose);
  if (back !== null) {
    var main = LEG.filter(function (l) { return !l.coda; }), sum = main.reduce(function (a, l) { return a + Math.sqrt(l.len); }, 0), rest = back * sum, tip = null;
    main.forEach(function (l) { var q = Math.sqrt(l.len); if (rest > 0) { var d = l.len * Math.min(1, rest / q); draw1(l, d, rest < q); tip = [l, d]; } rest -= q; });
    if (tip) { var ta = along(tip[0], tip[1]); ship(SHIPS[tip[0].ship][2], sx(ta), sy(ta) + 3, W < 560 ? 40 : 50, ta[2] > 0, 0); }
  } else if (courses) {
    var n = cur ? cur.n : all ? 999 : -1;
    LEG.forEach(function (l) { if (l.coda && !opened) return; if (l.e !== cur && (all || l.e.n < n)) draw1(l, l.len, false); });
    if (cur) { var tot = cur.runs.reduce(function (a, l) { return a + Math.sqrt(l.len); }, 0), left = prog * tot, at = null;
      cur.runs.forEach(function (l) { var q = Math.sqrt(l.len); if (left > 0) { var d = l.len * Math.min(1, left / q); draw1(l, d, true); at = [l, d]; } left -= q; });
      if (lettering) names(cur);
      if (at) { var a = along(at[0], at[1]), kind = SHIPS[at[0].ship][2], far = at[0]; var dir = far.q[far.q.length - 1][0] - a[0]; if (Math.abs(a[2]) > 1e-9) dir = a[2]; ship(kind, sx(a), sy(a) + 3, W < 560 ? 40 : 50, dir < 0, still || prog >= 1 ? 0 : Math.sin(prog * 34) * .05); }
    } else if (lettering) names(null);
  } else if (lettering) names(null);
  border(); if (lettering) scale();
}
function ask() { if (!asked) asked = requestAnimationFrame(paint); }

/* ---------- moving about ---------- */
function fit(b) { var x0 = b[0], x1 = b[2], y0 = my(b[1]), y1 = my(b[3]), pad = Math.min(W, H) * .055 + 12, low = W < 700 ? 62 : 34, k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad - low) / (y1 - y0)); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - low / 2 / k, k: k }; } /* low: room for the row of plates */
function least() { return Math.max(W / 190, H / (my(68.5) - my(-62.5))); }
function hold() { V.k = Math.max(least(), Math.min(9000, V.k)); var hw = W / 2 / V.k, hh = H / 2 / V.k, t = my(68.5), m = my(-62.5); V.x = Math.max(-171 + hw, Math.min(41 - hw, V.x)); V.y = Math.max(m + Math.min(hh, (t - m) / 2), Math.min(t - Math.min(hh, (t - m) / 2), V.y)); }
var run = 0;
function fly(to, then) {
  var id = ++run, a = { x: V.x, y: V.y, k: V.k }, dist = Math.hypot(to.x - a.x, to.y - a.y), mid = Math.min(a.k, to.k, Math.max(least(), W * .62 / (dist || 1e-6))), t0 = performance.now();
  var hop = Math.log(a.k / mid) + Math.log(to.k / mid), T = still ? 0 : Math.min(2300, 520 + hop * 300 + dist * Math.min(a.k, to.k) * .25);
  if (T < 10 || document.hidden) { V = { x: to.x, y: to.y, k: to.k }; moving = false; hold(); ask(); then && then(); return; }
  moving = true;
  (function step(t) {
    if (id !== run) return; var u = Math.max(0, Math.min(1, (t - t0) / T)), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    var lk = Math.log(a.k) * (1 - e) * (1 - e) + Math.log(to.k) * e * e + 2 * e * (1 - e) * (2 * Math.log(mid) - (Math.log(a.k) + Math.log(to.k)) / 2);
    V.k = Math.exp(Math.min(Math.max(Math.log(a.k), Math.log(to.k)), lk)); V.x = a.x + (to.x - a.x) * e; V.y = a.y + (to.y - a.y) * e; hold();
    if (u < 1) { paint(); requestAnimationFrame(step); } else { V = { x: to.x, y: to.y, k: to.k }; moving = false; hold(); paint(); then && then(); }
  })(t0);
}
function sail() {
  var id = run, e = cur, tot = e.runs.reduce(function (a, l) { return a + Math.sqrt(l.len * V.k); }, 0), T = still || !e.runs.length ? 0 : Math.min(5200, 900 + tot * 85), t0 = performance.now();
  if (T < 10 || document.hidden) { prog = 1; ask(); return; }
  (function step(t) { if (id !== run || cur !== e) { prog = 1; ask(); return; } prog = Math.max(.001, Math.min(1, (t - t0) / T)); paint(); if (prog < 1) requestAnimationFrame(step); })(t0);
}
function go(n) {
  var e = E[n]; if (!e || cur === e && !all) return; cur = e; all = false; pick = null; prog = e.runs.length ? .001 : 1; shut();
  document.querySelectorAll(".en").forEach(function (d) { d.classList.toggle("cur", +d.dataset.n === n); });
  document.querySelectorAll("#plates button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  fly(fit(e.view), sail);
}

/* ---------- round again: the centuries run down and every course comes undone, last leg first ---------- */
function coda(on) { opened = on; $("#coda").hidden = !on; $(".other").setAttribute("aria-expanded", on ? "true" : "false"); }
var back = null, spin = 0, yr = $("#year");
function undo() {
  shut(); var from = wide.matches ? rd.scrollTop : scrollY, first = document.getElementById(E[0].id);
  function done() { back = null; spin = 0; held = 0; moving = false; yr.hidden = true; coda(false); cur = null; all = false; first.scrollIntoView({ behavior: "instant", block: "start" }); here = -1; watch(); first.querySelector(".hd").focus({ preventScroll: true }); }
  if (still || document.hidden) return done();
  first.scrollIntoView({ behavior: "instant", block: "start" }); var to = wide.matches ? rd.scrollTop : scrollY;
  function roll(y) { if (wide.matches) rd.scrollTop = y; else scrollTo(0, y); }
  held = Infinity; roll(from); document.querySelectorAll(".en.cur").forEach(function (d) { d.classList.remove("cur"); }); document.querySelectorAll("#plates button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  cur = null; all = false; back = 1; yr.textContent = "20––"; yr.hidden = false;
  fly(fit(PLATES[0][1]), function () {
    var id = run, t0 = performance.now(), T = 5600; moving = true;
    (function step(t) {
      if (id !== run) return done();
      var u = Math.max(0, Math.min(1, (t - t0) / T)), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      back = 1 - e; spin = -e * Math.PI * 6; yr.textContent = (20 - Math.min(4, Math.floor(e * 5))) + "––"; roll(from + (to - from) * e); paint();
      if (u < 1) requestAnimationFrame(step); else done();
    })(t0);
  });
}

/* ---------- the log ---------- */
function esc(s) { return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;"); }
function linked(s) { return s.replace(/\{(\w+)(?:\|([^}]*))?\}/g, function (m, k, w) { return '<button type="button" class="pl" data-p="' + k + '">' + (w || PLACES[k][2]) + "</button>"; }); }
function miles(l) { var t = 0, a, b, i; for (i = 1; i < l.q.length; i++) { a = l.q[i - 1]; b = l.q[i]; var la = lat_(a[1]), lb = lat_(b[1]), dx = (b[0] - a[0]) * Math.cos((la + lb) / 2 * R), dy = lb - la; t += Math.hypot(dx, dy) * 60; } return t; }
function round(n) { var u = n < 30 ? 1 : n < 200 ? 5 : n < 1500 ? 10 : 100; return (Math.round(n / u) * u).toLocaleString("en-US"); }
/* the way back to the first entry: an astrolabe ring with a ship going round it, and the century rolling from 20 to 16 */
/* the other door: the coda, in which Ignacio tells on himself */
function gate() {
  return '<button type="button" class="other" aria-expanded="false" aria-controls="coda"><svg viewBox="0 0 90 84" aria-hidden="true"><path d="M4 80V34H24V24Q24 4 45 4Q66 4 66 24V34H86V80H62V50Q62 33 45 33Q28 33 28 50V80Z"/><path d="M45 12V22M40 16H50"/><path class="way" d="M45 78Q40 68 46 60Q50 54 46 48"/></svg><span><b>Or stay with Brother Ignacio</b>A coda, from the man at the gate.</span></button>';
}
function loop(id) {
  var t = "", i; for (i = 0; i < 72; i++) t += '<path d="M0 -' + (i % 6 ? 64 : 61) + "V-68" + '" transform="rotate(' + i * 5 + ')"/>';
  return '<button type="button" class="again"><svg viewBox="-90 -98 180 180" aria-hidden="true"><defs><clipPath id="yr' + id + '"><rect x="-46" y="-19" width="92" height="38"/></clipPath></defs><circle r="68"/><circle r="58" class="thin"/><g class="tk">' + t + '</g>' +
    '<g clip-path="url(#yr' + id + ')"><g class="roll">' + [20, 19, 18, 17, 16].map(function (c, k) { return '<text x="1" y="' + (13 + k * 52) + '" text-anchor="end">' + c + "</text>"; }).join("") + '</g><text x="3" y="13">––</text></g>' +
    '<g class="orbit"><g transform="translate(0 -69) scale(-.48 .48) translate(-50 -70)">' + RIG.brig.s.concat(RIG.brig.h).map(function (d) { return '<path class="sh" d="' + d + '"/>'; }).join("") + "</g></g></svg>" +
    "<span><b>Begin the time loop again</b>Out of the gate, and into the wrong century.</span></button>";
}
function rigsvg(k) { var r = RIG[k]; return r ? '<svg viewBox="0 0 104 78" aria-hidden="true"><g class="ms">' + r.m.map(function (d) { return '<path d="' + d + '"/>'; }).join("") + '</g><g class="sl">' + r.s.map(function (d) { return '<path d="' + d + '"/>'; }).join("") + '</g><path class="hl" d="' + r.h + '"/></svg>' : ""; }
(function () {
  var h = "", last = "";
  PARTS.forEach(function (p) {
    h += '<section' + (p[2] ? ' id="coda" hidden' : "") + '><h2>' + p[0] + "</h2>";
    p[1].forEach(function (e) {
      var kinds = [], sea = 0, lnd = 0; e.runs.forEach(function (l) { if (kinds.indexOf(l.ship) < 0) kinds.push(l.ship); if (e.off) return; if (l.land) lnd += miles(l) * 1.151; else if (l.ship !== "plane") sea += miles(l); });
      var news = (kinds.length ? kinds : [e.ship]).filter(function (k) { if (!SHIPS[k][1] || last.indexOf("|" + k + "|") >= 0) return false; last += "|" + k + "|"; return true; });
      h += '<article class="en" id="' + e.id + '" data-n="' + e.n + '"><h3><button type="button" class="hd">' + e.t + '</button></h3><p class="mt">Chapter' + (/[–,]/.test(e.ch) ? "s " : " ") + e.ch + (sea ? ". About " + round(sea) + " sea miles" : "") + (lnd ? (sea ? ", and " : ". About ") + round(lnd) + " miles by land" : "") + "</p>";
      news.forEach(function (k) { h += '<p class="rig">' + rigsvg(SHIPS[k][2]) + "<span><i>" + SHIPS[k][0] + "</i>, " + SHIPS[k][1] + "</span></p>"; });
      h += "<p>" + linked(e.b) + "</p>" + (e.r ? '<p class="rk">' + linked(e.r) + "</p>" : "") + (e.again ? loop(e.id) : "") + (e.id === "return" ? gate() : "") + "</article>";
    });
    h += "</section>";
  });
  $("#log").innerHTML = h;
  $("#notes").innerHTML = NOTES.map(function (n) { return '<article class="nt"><h3><button type="button" class="hd" data-p="' + n[1].join(" ") + '">' + n[0] + "</button></h3><p>" + n[2] + "</p></article>"; }).join("");
  var L = KEYS.filter(function (k) { return PLACES[k][2] && PLACES[k][3]; }).sort(function (a, b) { return PLACES[a][2].replace(/^The /, "").localeCompare(PLACES[b][2].replace(/^The /, "")); });
  $("#gaz").innerHTML = L.map(function (k) { var p = PLACES[k]; return '<li><button type="button" class="pl" data-p="' + k + '">' + p[2] + "</button>: " + p[3] + ".</li>"; }).join("").replace(/([.”])\.</g, "$1<");
})();

/* ---------- the slip that opens on a place ---------- */
var slip = $("#slip");
function shut() { slip.hidden = true; if (pick) { pick = null; ask(); } }
function open(k, move) {
  var p = PLACES[k], u = (USED[k] || []).filter(function (n) { return opened || !E[n].coda; }).sort(function (a, b) { return a - b; }); run++; moving = false; prog = 1; pick = /^[wc]\d/.test(k) ? null : k;
  slip.innerHTML = '<button type="button" class="x" aria-label="Close">×</button><h3>' + p[2] + "</h3>" + (p[3] ? "<p>" + p[3].replace(/\.$/, "") + ".</p>" : "") + (p[6] ? '<p class="mt">' + (p[6].match(/[–,]/) ? "Chapters " : "Chapter ") + p[6] + (p[5] ? "" : ". The mark is a guess") + "</p>" : "") +
    (u.length ? '<p class="go">' + u.slice(0, 9).map(function (n) { return '<button type="button" data-n="' + n + '">' + E[n].t + "</button>"; }).join("") + "</p>" : "");
  slip.hidden = false;
  if (move) { var k2 = Math.max(V.k, Math.min(Math.max(p[8] * 1.9, 9), 1400)), s = seen(), inx = (s[2] - s[0]) * .12, iny = (my(s[3]) - my(s[1])) * .12, here = p[0] > s[0] + inx && p[0] < s[2] - inx && my(p[1]) > my(s[1]) + iny && my(p[1]) < my(s[3]) - iny; if (here && V.k >= p[8]) ask(); else fly({ x: p[0], y: my(p[1]), k: k2 }); } else ask();
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest("button"); if (!b) return;
  if (b.classList.contains("x")) shut();
  else if (b.classList.contains("again")) undo();
  else if (b.classList.contains("other")) { coda(true); document.getElementById("gate").scrollIntoView({ behavior: "instant", block: "start" }); here = -1; watch(); document.querySelector("#gate .hd").focus({ preventScroll: true }); }
  else if (b.closest("#slip")) { var d = document.getElementById(E[+b.dataset.n].id); jump(d); }
  else if (b.classList.contains("pl")) open(b.dataset.p, true);
  else if (b.classList.contains("hd") && b.closest(".en")) { cur = null; go(+b.closest(".en").dataset.n); }
  else if (b.classList.contains("hd")) { var ks = b.dataset.p.split(" "), xs = ks.map(function (k) { return PLACES[k][0]; }), ys = ks.map(function (k) { return PLACES[k][1]; }); document.querySelectorAll("#plates button").forEach(function (q) { q.setAttribute("aria-pressed", "false"); }); if (ks.length < 2) return open(ks[0], true); shut(); run++; prog = 1; var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), pd = Math.max(.12, (x1 - x0) * .25, (y1 - y0) * .25); fly(fit([x0 - pd, y0 - pd, x1 + pd, y1 + pd])); }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });

/* ---------- plates ---------- */
var PLATES = [["Whole voyage", [-112, -57, 2, 47]], ["Spanish Main", [-98, 7, -59.5, 27]], ["Hispaniola", [-77.4, 17, -68, 20.9]], ["Darien", [-80.6, 7.4, -77, 10]], ["Maracaibo", [-72.6, 9, -70.3, 12.3]], ["South Sea", [-94, -56.5, -62, 12]], ["New Spain", [-101, 7, -78.5, 23.5]]];
$("#plates").innerHTML = PLATES.map(function (p, i) { return '<button type="button" data-i="' + i + '" aria-pressed="false">' + p[0] + "</button>"; }).join("");
function plate(i) { shut(); all = true; cur = null; prog = 1; document.querySelectorAll(".en.cur").forEach(function (d) { d.classList.remove("cur"); }); document.querySelectorAll("#plates button").forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); }); fly(fit(PLATES[i][1])); }
$("#plates").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) plate(+b.dataset.i); });

/* ---------- hand on the chart ---------- */
var P = {}, pinch = 0, drag = null, moved = 0;
function at(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function zoom(f, x, y) { var lx = V.x + (x - W / 2) / V.k, ly = V.y - (y - H / 2) / V.k, k = Math.max(least(), Math.min(9000, V.k * f)); V.x = lx - (x - W / 2) / k; V.y = ly + (y - H / 2) / k; V.k = k; hold(); ask(); }
function settle() { moving = true; clearTimeout(settle.t); settle.t = setTimeout(function () { moving = false; ask(); }, 130); }
function take() { run++; if (prog < 1) prog = 1; }
cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); P[e.pointerId] = at(e); take(); moved = 0; var k = Object.keys(P); pinch = k.length > 1 ? Math.hypot(P[k[0]][0] - P[k[1]][0], P[k[0]][1] - P[k[1]][1]) : 0; });
cv.addEventListener("pointermove", function (e) {
  var q = at(e), o = P[e.pointerId], k = Object.keys(P);
  if (!o) { cv.style.cursor = hit(q) ? "pointer" : ""; return; }
  P[e.pointerId] = q; moved += Math.hypot(q[0] - o[0], q[1] - o[1]); settle();
  if (k.length > 1) { var a = P[k[0]], b = P[k[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); V.x -= (q[0] - o[0]) / 2 / V.k; V.y += (q[1] - o[1]) / 2 / V.k; if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
  else { V.x -= (q[0] - o[0]) / V.k; V.y += (q[1] - o[1]) / V.k; hold(); ask(); }
});
function up(e) { var o = P[e.pointerId]; delete P[e.pointerId]; pinch = 0; if (o && moved < 6 && e.type === "pointerup") { var h = hit(o); if (h) open(h); else shut(); } }
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
cv.addEventListener("wheel", function (e) { e.preventDefault(); take(); settle(); var q = at(e); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : e.ctrlKey ? .01 : .0016)), q[0], q[1]); }, { passive: false });
function hit(q) { for (var i = 0; i < spots.length; i++) { var b = spots[i][1]; if (q[0] > b[0] && q[0] < b[2] && q[1] > b[1] && q[1] < b[3]) return spots[i][0]; } return null; }
$("#in").onclick = function () { take(); fly({ x: V.x, y: V.y, k: Math.min(9000, V.k * 1.8) }); }; $("#out").onclick = function () { take(); fly({ x: V.x, y: V.y, k: Math.max(least(), V.k / 1.8) }); };
cv.addEventListener("keydown", function (e) { var m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (m) { take(); V.x += m[0] * 70 / V.k; V.y += m[1] * 70 / V.k; hold(); ask(); e.preventDefault(); } else if (e.key === "+" || e.key === "=") $("#in").click(); else if (e.key === "-") $("#out").click(); });

/* ---------- reading drives the chart ---------- */
var rd = $("#read"), wide = matchMedia("(min-width:861px)"), held = 0, here = -1;
function line() { if (wide.matches) { var r = rd.getBoundingClientRect(); return r.top + r.height * .34; } return box.getBoundingClientRect().bottom + 70; }
function watch() {
  if (performance.now() < held || !G) return; var y = line(), n = -1;
  document.querySelectorAll(".en").forEach(function (d) { if (d.offsetParent && d.getBoundingClientRect().top <= y) n = +d.dataset.n; });
  var nt = $("#end").getBoundingClientRect().top; if (nt < y) n = E.length; if (n === here) return; here = n;
  if (n < 0 || n >= E.length) { if (!all) plate(0); } else go(n);
}
function jump(d) { d.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); }
(wide.matches ? rd : window).addEventListener("scroll", watch, { passive: true }); wide.addEventListener("change", function () { location.reload(); });
function size() { D = Math.min(2.5, devicePixelRatio || 1); var w = box.clientWidth, h = box.clientHeight; if (w === W && h === H) return; var was = W; W = w; H = h; cv.width = W * D; cv.height = H * D; if (was) { if (cur) V = fit(cur.view); else if (all) V = fit(PLATES[0][1]); hold(); } ask(); }
new ResizeObserver(size).observe(box); size();
dark.addEventListener("change", function () { C = INK[dark.matches ? "dark" : "light"]; ask(); });

Promise.all([fetch("geo.json?v=2").then(function (r) { if (!r.ok) throw 0; return r.json(); }), document.fonts.load("16px Fell"), document.fonts.load("italic 16px Fell")]).then(function (v) {
  load(v[0]); V = fit(PLATES[0][1]); hold(); all = true; $("#plates button").setAttribute("aria-pressed", "true"); paint(); box.classList.add("ready");
  var h = location.hash.slice(1), d = h && document.getElementById(h); if (d && d.classList.contains("en")) { if (E[+d.dataset.n].coda) coda(true); d.scrollIntoView(); } watch();
}).catch(function () { $("#fail").hidden = false; });
document.fonts.ready.then(ask);
/* for the home page's picture: the chart with no lettering and no courses */
window.chart = { bare: function (b) { lettering = false; courses = false; V = fit(b); cur = null; moving = false; paint(); }, state: function () { return { k: V.k, cur: cur && cur.id, prog: prog, moving: moving }; }, show: function (n) { go(n); } };
})();
