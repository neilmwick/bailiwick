/* Draws the island on the home page: one county for each work in the list, filled with that work's own map.
   The same list always gives the same island. Clicking a county opens the work; pointing at a county or a title lights both. */
(function () {
"use strict";
var works = Array.prototype.slice.call(document.querySelectorAll("#works a[data-ground]")), way = document.querySelector("#works a[data-way]"), box = document.getElementById("map-bailiwick"), n = works.length;
if (!n) return;

function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* A line from a to b, roughened by moving midpoints: amp is the first shift, as a share of the length. */
function rough(a, b, amp, depth, r) {
  if (!depth) return [b];
  var dx = b[0] - a[0], dy = b[1] - a[1], k = (r() - .5) * 2 * amp, m = [(a[0] + b[0]) / 2 - dy * k, (a[1] + b[1]) / 2 + dx * k];
  return rough(a, m, amp * .92, depth - 1, r).concat(rough(m, b, amp * .92, depth - 1, r));
}
function blob(cx, cy, rx, ry, seed, count, wobble, amp, depth) {
  var r = rng(seed), ph = [r() * 6.3, r() * 6.3, r() * 6.3], p = [], out = [], i;
  for (i = 0; i < count; i++) {
    var t = i / count * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), e = Math.pow(Math.pow(Math.abs(c), 2.7) + Math.pow(Math.abs(s), 2.7), -1 / 2.7);
    var k = e * (1 + wobble * (.35 * Math.sin(2 * t + ph[0]) + .5 * Math.sin(3 * t + ph[1]) + .75 * Math.sin(5 * t + ph[2]) + .5 * Math.sin(8 * t + ph[0] * 2)));
    p.push([cx + rx * k * c, cy + ry * k * s]);
  }
  for (i = 0; i < count; i++) out = out.concat(rough(p[i], p[(i + 1) % count], amp, depth, r));
  return out;
}
function inside(pt, poly) {
  for (var c = false, i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function d(pts, open) { return "M" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("L") + (open ? "" : "Z"); }
function near(p, sites) { var k = 0, best = Infinity; sites.forEach(function (s, i) { var q = (p[0] - s[0]) * (p[0] - s[0]) + (p[1] - s[1]) * (p[1] - s[1]); if (q < best) { best = q; k = i; } }); return k; }

/* The county of site i: a big square cut back along the halfway line to every other site. Each edge remembers its neighbour. */
function cell(i, sites, W, H) {
  var poly = [[-W, -H], [2 * W, -H], [2 * W, 2 * H], [-W, 2 * H]], tag = [-1, -1, -1, -1], s = sites[i];
  sites.forEach(function (o, j) {
    if (j === i) return;
    var nx = o[0] - s[0], ny = o[1] - s[1], c = (o[0] * o[0] + o[1] * o[1] - s[0] * s[0] - s[1] * s[1]) / 2, np = [], nt = [];
    poly.forEach(function (a, k) {
      var b = poly[(k + 1) % poly.length], da = a[0] * nx + a[1] * ny - c, db = b[0] * nx + b[1] * ny - c, t = da / (da - db), x = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (da <= 0) { np.push(a); nt.push(tag[k]); if (db > 0) { np.push(x); nt.push(j); } }
      else if (db <= 0) { np.push(x); nt.push(tag[k]); }
    });
    poly = np; tag = nt;
  });
  return { poly: poly, tag: tag };
}

function wrap(title, width) {
  var lines = [""]; title.split(/\s+/).forEach(function (w) { var l = lines.length - 1; if (lines[l] && (lines[l] + " " + w).length > width) lines.push(w); else lines[l] += (lines[l] ? " " : "") + w; });
  return lines;
}

function draw(phone) {
  var W = 1000, H = phone ? 830 : 900, coast = blob(W / 2, H / 2, W * .43, H * .42, 1689, 26, .1, .2, 5);
  var isles = [blob(W * .085, H * .87, 30, 19, 5, 7, .12, .2, 3), blob(W * .15, H * .945, 15, 11, 9, 6, .1, .2, 3), blob(W * .945, H * .1, 24, 30, 12, 7, .12, .2, 3)];
  var pts = [], x, y, i, k;
  for (y = 0; y < H; y += 12) for (x = 0; x < W; x += 12) if (inside([x, y], coast)) pts.push([x, y]);

  /* spread the sites until the counties are about the same size, then number them in reading order */
  var r = rng(41 + n), sites = works.map(function () { return pts[Math.floor(r() * pts.length)].slice(); });
  for (k = 0; k < 60; k++) {
    var sum = sites.map(function () { return [0, 0, 0]; });
    pts.forEach(function (p) { var s = sum[near(p, sites)]; s[0] += p[0]; s[1] += p[1]; s[2]++; });
    sites = sum.map(function (s, j) { return s[2] ? [s[0] / s[2], s[1] / s[2]] : sites[j]; });
  }
  var rows = Math.max(1, Math.round(Math.sqrt(n * H / W)));
  sites.sort(function (a, b) { return Math.floor(a[1] / H * rows) - Math.floor(b[1] / H * rows) || a[0] - b[0]; });

  var own = sites.map(function () { return []; }); pts.forEach(function (p) { own[near(p, sites)].push(p); });
  var edges = {}, land = d(coast), size = phone ? 58 : 47;
  var counties = sites.map(function (s, i) {
    var c = cell(i, sites, W, H), out = [];
    c.poly.forEach(function (a, k) {
      var b = c.poly[(k + 1) % c.poly.length], j = c.tag[k];
      if (j < 0) { out.push(b); return; }
      /* both neighbours must draw the same line, so it is always drawn from the same end */
      var flip = i > j, f = rough(flip ? b : a, flip ? a : b, .13, 6, rng(1000 * Math.min(i, j) + Math.max(i, j) + 7));
      edges[Math.min(i, j) + "-" + Math.max(i, j)] = d([flip ? b : a].concat(f), true);
      out = out.concat(flip ? f.slice(0, -1).reverse().concat([b]) : f);
    });
    var xs = own[i].map(function (p) { return p[0]; }), ys = own[i].map(function (p) { return p[1]; });
    return { path: d(out), x0: Math.min.apply(0, xs) - 40, x1: Math.max.apply(0, xs) + 40, y0: Math.min.apply(0, ys) - 40, y1: Math.max.apply(0, ys) + 40, at: s, own: own[i] };
  });

  var V = phone ? 920 : H; /* on a phone the sheet runs on below the island, to make room for the arrow */
  var h = '<svg viewBox="0 0 ' + W + " " + V + '"><defs><clipPath id="land"><path d="' + land + '"/></clipPath>';
  counties.forEach(function (c, i) { h += '<clipPath id="c' + i + '"><path d="' + c.path + '"/></clipPath>'; });
  h += "</defs>";
  /* lines in the water, fainter as they leave the shore */
  var all = [land].concat(isles.map(function (p) { return d(p); })).join("");
  [[92, .22], [68, .36], [48, .52], [31, .7], [17, .9]].forEach(function (w) {
    h += '<path d="' + all + '" fill="none" stroke-linejoin="round" style="stroke:var(--sea)" stroke-width="' + (w[0] + 3) + '"/><path d="' + all + '" fill="none" stroke-linejoin="round" style="stroke:color-mix(in srgb,var(--line) ' + w[1] * 100 + '%,var(--sea))" stroke-width="' + (w[0] + 3) + '"/><path d="' + all + '" fill="none" stroke-linejoin="round" style="stroke:var(--sea)" stroke-width="' + w[0] + '"/>';
  });
  h += '<path d="' + all + '" style="fill:var(--land)"/><g clip-path="url(#land)">';
  counties.forEach(function (c, i) {
    var a = works[i], f = (a.dataset.focus || "0 0 1 1").split(/\s+/).map(Number), w = c.x1 - c.x0, t = c.y1 - c.y0;
    h += '<a href="' + a.getAttribute("href") + '" tabindex="-1" data-i="' + i + '"><g clip-path="url(#c' + i + ')"><image data-f="' + f.join(" ") + '" data-b="' + [c.x0, c.y0, w, t].join(" ") + '" href="' + a.dataset.ground + '" preserveAspectRatio="none"/><path class="veil" d="' + c.path + '"/></g></a>';
  });
  Object.keys(edges).forEach(function (k) { h += '<path class="under" d="' + edges[k] + '"/><path class="edge" d="' + edges[k] + '"/>'; });
  h += '</g><path class="coast" d="' + all + '"/>';
  counties.forEach(function (c, i) {
    var title = works[i].querySelector("h2").textContent.trim(), s = size, lines, fits;
    /* shrink the lettering until every line sits inside its county */
    do {
      lines = wrap(title, 13); fits = lines.every(function (l, k) {
        var yy = c.at[1] + (k - (lines.length - 1) / 2) * s * 1.04, half = l.length * s * .235, row = c.own.filter(function (p) { return Math.abs(p[1] - yy) < 7; }).map(function (p) { return p[0]; });
        return row.length && Math.min.apply(0, row) < c.at[0] - half && Math.max.apply(0, row) > c.at[0] + half;
      });
    } while (!fits && (s -= 2) > size * .5);
    h += '<a href="' + works[i].getAttribute("href") + '" tabindex="-1" data-i="' + i + '"><text class="name" font-size="' + s + '">' + lines.map(function (l, k) {
      return '<tspan x="' + c.at[0].toFixed(1) + '" y="' + (c.at[1] + (k - (lines.length - 1) / 2) * s * 1.04 + s * .32).toFixed(1) + '">' + l.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</tspan>";
    }).join("") + "</text></a>";
  });
  if (way) {
    var fs = phone ? 50 : 40, y0 = V - 52, x0 = phone ? 590 : 690;
    h += '<a class="way" href="' + way.getAttribute("href") + '" tabindex="-1"><rect x="' + (x0 - 20) + '" y="' + (y0 - fs - 18) + '" width="' + (1020 - x0) + '" height="' + (fs + 66) + '" fill="transparent"/><path class="run" d="M' + (x0 - 62) + " " + (H * .93).toFixed(0) + "Q" + (x0 - 42) + " " + y0 + " " + x0 + " " + y0 + '"/><path class="shaft" d="M' + x0 + " " + y0 + "C" + (x0 + 90) + " " + (y0 + 5) + " " + (x0 + 180) + " " + (y0 - 5) + " 980 " + y0 + "M958 " + (y0 - 13) + "Q968 " + (y0 - 3) + " 982 " + y0 + "Q967 " + (y0 + 4) + " 959 " + (y0 + 14) + '"/><text font-size="' + fs + '" x="980" y="' + (y0 - 22) + '" text-anchor="end">' + way.querySelector("h2").textContent.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text></a>";
  }
  box.innerHTML = h + "</svg>";

  /* lay each picture so that the part to show covers its county */
  Array.prototype.forEach.call(box.querySelectorAll("image"), function (im) {
    var f = im.dataset.f.split(" ").map(Number), b = im.dataset.b.split(" ").map(Number), pic = new Image();
    pic.onload = function () {
      var iw = pic.naturalWidth, ih = pic.naturalHeight, k = Math.max(b[2] / ((f[2] - f[0]) * iw), b[3] / ((f[3] - f[1]) * ih), b[2] / iw, b[3] / ih);
      var X = b[0] + b[2] / 2 - (f[0] + f[2]) / 2 * iw * k, Y = b[1] + b[3] / 2 - (f[1] + f[3]) / 2 * ih * k;
      X = Math.min(b[0], Math.max(b[0] + b[2] - iw * k, X)); Y = Math.min(b[1], Math.max(b[1] + b[3] - ih * k, Y));
      im.setAttribute("x", X); im.setAttribute("y", Y); im.setAttribute("width", iw * k); im.setAttribute("height", ih * k);
    };
    pic.src = im.getAttribute("href");
  });
}

function light(i) {
  var svg = box.firstChild; if (!svg) return;
  svg.classList.toggle("hover", i >= 0);
  Array.prototype.forEach.call(svg.querySelectorAll("a[data-i]"), function (a) { a.classList.toggle("hot", +a.dataset.i === i); });
  works.forEach(function (a, k) { a.classList.toggle("hot", k === i); });
}
box.addEventListener("pointerover", function (e) { var a = e.target.closest("a[data-i]"); if (e.pointerType !== "touch") light(a ? +a.dataset.i : -1); });
box.addEventListener("pointerleave", function () { light(-1); });
works.forEach(function (a, i) {
  a.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") light(i); }); a.addEventListener("pointerleave", function () { light(-1); });
  a.addEventListener("focus", function () { if (a.matches(":focus-visible")) light(i); }); a.addEventListener("blur", function () { light(-1); });
});

if (way) ["pointerenter", "pointerleave"].forEach(function (k) { way.addEventListener(k, function () { var w = box.querySelector(".way"); if (w) w.classList.toggle("hot", k === "pointerenter"); }); });

var mq = matchMedia("(max-width:860px)");
draw(mq.matches); mq.addEventListener("change", function () { draw(mq.matches); });
})();
