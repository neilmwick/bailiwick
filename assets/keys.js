/* Wolfe's Keys: the chain of islands off the corner of the home page, one for each item in the #keys list.
   An item with a data-ground picture is charted and filled with it. One without is left blank, with a broken coast, as surveyors drew
   a shore they had not run. An island's shape comes from its title.
   Below that, the crossing: #wolfe in the address shows the Keys, anything else shows Bailiwick. */
(function () {
"use strict";
var works = Array.prototype.slice.call(document.querySelectorAll("#keys a")), box = document.getElementById("map-wolfe"), n = works.length;
function rng(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function seed(s) { for (var h = 2166136261, i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function rough(a, b, amp, k, r) { if (!k) return [b]; var q = (r() - .5) * 2 * amp, m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * q, (a[1] + b[1]) / 2 + (b[0] - a[0]) * q]; return rough(a, m, amp * .92, k - 1, r).concat(rough(m, b, amp * .92, k - 1, r)); }
function blob(x, y, rx, ry, sd, c, wob, amp, k) {
  var r = rng(sd), h = [r() * 6.3, r() * 6.3, r() * 6.3], p = [], o = [], i, t, e;
  for (i = 0; i < c; i++) { t = i / c * 2 * Math.PI; e = Math.pow(Math.pow(Math.abs(Math.cos(t)), 2.5) + Math.pow(Math.abs(Math.sin(t)), 2.5), -.4) * (1 + wob * (.7 * Math.sin(2 * t + h[0]) + .8 * Math.sin(3 * t + h[1]) + .6 * Math.sin(5 * t + h[2]))); p.push([x + rx * e * Math.cos(t), y + ry * e * Math.sin(t)]); }
  for (i = 0; i < c; i++) o = o.concat(rough(p[i], p[(i + 1) % c], amp, k, r));
  return "M" + o.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L") + "Z";
}
function safe(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
function wrap(t, w) { var o = [""]; t.split(/\s+/).forEach(function (q) { var l = o.length - 1; if (o[l] && (o[l] + " " + q).length > w) o.push(q); else o[l] += (o[l] ? " " : "") + q; }); return o; }

function draw(phone) {
  var W = 1000, H = phone ? 920 : 900, up = phone ? 400 : 455, A = 296, B = phone ? 235 : 262, a0 = 206, a1 = -26, place = [], i;
  for (i = 0; i < n; i++) { var g = (n > 1 ? a0 + (a1 - a0) * i / (n - 1) : 90) * Math.PI / 180; place.push([W / 2 + A * Math.cos(g), up - B * Math.sin(g)]); }
  var gap = n > 1 ? Math.hypot(place[1][0] - place[0][0], place[1][1] - place[0][1]) : 700, rx = Math.min(300, gap * (phone ? .5 : .475)), ry = rx * .74;
  var isles = works.map(function (a, i) { var t = a.querySelector("h2").textContent.trim(); return { a: a, t: t, x: place[i][0], y: place[i][1], d: blob(place[i][0], place[i][1], rx, ry, seed(t), 18, .09, .2, 5) }; });
  /* small cays strung along the same curve */
  var r = rng(1931), cays = [], tries = 0;
  while (cays.length < 15 && tries++ < 900) {
    var g2 = (a0 + 22 + (a1 - a0 - 44) * r()) * Math.PI / 180, off = (r() - .5) * 250, z = 7 + r() * r() * 17, x = W / 2 + (A + off) * Math.cos(g2), y = up - (B + off) * Math.sin(g2);
    if (x < 40 || x > W - 40 || y < 30 || y > H - 190) continue;
    if (isles.some(function (q) { return Math.pow(Math.abs(x - q.x) / (rx * 1.2 + z * 1.5), 2.5) + Math.pow(Math.abs(y - q.y) / (ry * 1.2 + z * 1.5), 2.5) < 1; }) || cays.some(function (c) { return Math.hypot(c[0] - x, c[1] - y) < 46 + z; })) continue;
    cays.push([x, y, blob(x, y, z * 1.35, z, 50 + tries, 7, .14, .2, 3)]);
  }
  var small = cays.map(function (c) { return c[2]; }).join(""), all = isles.map(function (q) { return q.d; }).join("") + small;
  var h = '<svg viewBox="0 0 ' + W + " " + H + '"><defs>' + isles.map(function (q, i) { return '<clipPath id="k' + i + '"><path d="' + q.d + '"/></clipPath>'; }).join("") + "</defs>";
  [[74, .22], [54, .36], [38, .52], [24, .7], [13, .9]].forEach(function (w) { [[w[0] + 3, "var(--sea)"], [w[0] + 3, "color-mix(in srgb,var(--line) " + w[1] * 100 + "%,var(--sea))"], [w[0], "var(--sea)"]].forEach(function (s) { h += '<path d="' + all + '" fill="none" stroke-linejoin="round" style="stroke:' + s[1] + '" stroke-width="' + s[0] + '"/>'; }); });
  h += '<path d="' + small + '" style="fill:var(--land)"/><path class="coast thin" d="' + small + '"/>';
  isles.forEach(function (q, i) {
    var to = q.a.getAttribute("href"), pic = q.a.dataset.ground, fs = phone ? 50 : 43, lines = wrap(q.t, 11), lh = fs * 1.02, top = q.y - (lines.length - 1) * lh / 2 + fs * .32 - (pic ? 0 : fs * .34);
    h += (to ? '<a href="' + to + '" tabindex="-1"' : "<g") + ' data-i="' + i + '" class="isle' + (pic ? "" : " blank") + '"><path d="' + q.d + '" style="fill:var(--land)"/>';
    if (pic) h += '<g clip-path="url(#k' + i + ')"><image data-f="' + (q.a.dataset.focus || "0 0 1 1") + '" data-b="' + [q.x - rx * 1.3, q.y - ry * 1.3, rx * 2.6, ry * 2.6].join(" ") + '" href="' + pic + '" preserveAspectRatio="none"/></g>';
    h += '<path class="coast" d="' + q.d + '"/><text class="name" font-size="' + fs + '">' + lines.map(function (l, k) { return '<tspan x="' + q.x.toFixed(1) + '" y="' + (top + k * lh).toFixed(1) + '">' + safe(l) + "</tspan>"; }).join("") + "</text>";
    if (!pic) h += '<text class="soon" font-size="' + (phone ? 38 : 27) + '" x="' + q.x.toFixed(1) + '" y="' + (top + lines.length * lh - fs * .16).toFixed(1) + '">coming soon</text>';
    h += to ? "</a>" : "</g>";
  });
  /* the way back, in the other corner */
  var s = phone ? 50 : 40, yy = H - 52, p = place[0], x1 = phone ? 330 : 290;
  h += '<a class="way" href="#bailiwick" tabindex="-1"><rect x="0" y="' + (yy - s - 18) + '" width="' + (x1 + 20) + '" height="' + (s + 66) + '" fill="transparent"/><path class="run" d="M' + p[0].toFixed(0) + " " + (p[1] + ry * 1.12 + 10).toFixed(0) + "C" + (p[0] + 70) + " " + (yy - 40) + " " + (x1 + 70) + " " + yy + " " + x1 + " " + yy + '"/><path class="shaft" d="M' + x1 + " " + yy + "C" + x1 * .7 + " " + (yy - 5) + " " + x1 * .4 + " " + (yy + 5) + " 20 " + yy + "M42 " + (yy - 13) + "Q32 " + (yy - 3) + " 18 " + yy + "Q33 " + (yy + 4) + " 41 " + (yy + 14) + '"/><text font-size="' + s + '" x="20" y="' + (yy - 22) + '">To Bailiwick</text></a>';
  box.innerHTML = h + "</svg>";
  Array.prototype.forEach.call(box.querySelectorAll("image"), function (im) {
    var f = im.dataset.f.split(" ").map(Number), b = im.dataset.b.split(" ").map(Number), q = new Image();
    q.onload = function () { var w = q.naturalWidth, t = q.naturalHeight, k = Math.max(b[2] / ((f[2] - f[0]) * w), b[3] / ((f[3] - f[1]) * t)), x = b[0] + b[2] / 2 - (f[0] + f[2]) / 2 * w * k, y = b[1] + b[3] / 2 - (f[1] + f[3]) / 2 * t * k;
      im.setAttribute("x", Math.min(b[0], Math.max(b[0] + b[2] - w * k, x))); im.setAttribute("y", Math.min(b[1], Math.max(b[1] + b[3] - t * k, y))); im.setAttribute("width", w * k); im.setAttribute("height", t * k); };
    q.src = im.getAttribute("href");
  });
}
function light(i) { Array.prototype.forEach.call(box.querySelectorAll(".isle"), function (a) { a.classList.toggle("hot", +a.dataset.i === i); }); works.forEach(function (a, k) { a.classList.toggle("hot", k === i); }); }
box.addEventListener("pointerover", function (e) { var a = e.target.closest(".isle"); if (e.pointerType !== "touch") light(a ? +a.dataset.i : -1); });
box.addEventListener("pointerleave", function () { light(-1); });
works.forEach(function (a, i) { a.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") light(i); }); a.addEventListener("pointerleave", function () { light(-1); }); });
var mq = matchMedia("(max-width:860px)"); draw(mq.matches); mq.addEventListener("change", function () { draw(mq.matches); });

/* ---------- the crossing ---------- */
var sheet = document.getElementById("sheet"), panes = { bailiwick: document.getElementById("map-bailiwick"), wolfe: box }, titles = { bailiwick: document.title, wolfe: "Wolfe’s Keys" }, t;
function cross(first) {
  var at = location.hash === "#wolfe" ? "wolfe" : "bailiwick"; if (!first && sheet.dataset.at === at) return;
  sheet.dataset.at = at; document.title = titles[at];
  document.querySelectorAll("[data-in]").forEach(function (e) { e.hidden = e.dataset.in !== at; });
  Object.keys(panes).forEach(function (k) { panes[k].inert = k !== at; });
  if (first) return;
  sheet.classList.add("crossing"); clearTimeout(t); t = setTimeout(function () { sheet.classList.remove("crossing"); }, 1000);
  scrollTo(0, 0); document.querySelector('[data-in="' + at + '"] h1').focus({ preventScroll: true });
}
cross(true); requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add("ready"); }); });
addEventListener("hashchange", function () { cross(false); });
})();
