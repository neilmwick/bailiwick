/* Draws the archipelago: one island for each work in the list, filled with that work's own map.
   An island's shape comes from its title, so adding a work never changes the others, though it may move them over. */
(function () {
"use strict";
var works = Array.prototype.slice.call(document.querySelectorAll("#works a")), box = document.getElementById("map"), n = works.length; if (!n) return;
function rng(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function seed(s) { for (var h = 2166136261, i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function rough(a, b, amp, k, r) { if (!k) return [b]; var q = (r() - .5) * 2 * amp, m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * q, (a[1] + b[1]) / 2 + (b[0] - a[0]) * q]; return rough(a, m, amp * .92, k - 1, r).concat(rough(m, b, amp * .92, k - 1, r)); }
function blob(x, y, rx, ry, sd, c, wob, amp, k) {
  var r = rng(sd), h = [r() * 6.3, r() * 6.3, r() * 6.3], p = [], o = [], i, t, e;
  for (i = 0; i < c; i++) { t = i / c * 2 * Math.PI; e = Math.pow(Math.pow(Math.abs(Math.cos(t)), 2.5) + Math.pow(Math.abs(Math.sin(t)), 2.5), -.4) * (1 + wob * (.7 * Math.sin(2 * t + h[0]) + .8 * Math.sin(3 * t + h[1]) + .6 * Math.sin(5 * t + h[2]))); p.push([x + rx * e * Math.cos(t), y + ry * e * Math.sin(t)]); }
  for (i = 0; i < c; i++) o = o.concat(rough(p[i], p[(i + 1) % c], amp, k, r));
  return "M" + o.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L") + "Z";
}
var W = 1000, H = 900, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows, isles = works.map(function (a, i) {
  var t = a.querySelector("h2").textContent.trim(), s = seed(t), r = rng(s), row = Math.floor(i / cols), inrow = row === rows - 1 ? n - row * cols : cols;
  var x = (i % cols + .5) * cw + (cols - inrow) * cw / 2, y = (row + .5) * ch, rx = cw * .33, ry = Math.min(ch * .33, rx * .84), d = [blob(x, y, rx, ry, s, 20, .11, .2, 5)], k;
  for (k = 0; k < 5; k++) { var g = .35 + k * 1.26 + r() * .5, z = (.03 + r() * .045) * rx; d.push(blob(x + Math.cos(g) * rx * 1.44, y + Math.sin(g) * ry * 1.44, z * 1.3, z, s + k + 1, 7, .12, .2, 3)); }
  return { t: t, x: x, y: y, rx: rx, ry: ry, d: d.join(""), main: d[0] };
});
var all = isles.map(function (q) { return q.d; }).join(""), u = 1 / Math.sqrt(cols), h = '<svg viewBox="0 0 ' + W + " " + H + '"><defs>' + isles.map(function (q, i) { return '<clipPath id="i' + i + '"><path d="' + q.d + '"/></clipPath>'; }).join("") + "</defs>";
[[92, .22], [68, .36], [48, .52], [31, .7], [17, .9]].forEach(function (w) { [[w[0] * u + 3, "var(--sea)"], [w[0] * u + 3, "color-mix(in srgb,var(--line) " + w[1] * 100 + "%,var(--sea))"], [w[0] * u, "var(--sea)"]].forEach(function (s) { h += '<path d="' + all + '" fill="none" stroke-linejoin="round" style="stroke:' + s[1] + '" stroke-width="' + s[0] + '"/>'; }); });
isles.forEach(function (q, i) {
  var a = works[i], f = (a.dataset.focus || "0 0 1 1").split(/\s+/).map(Number), fs = Math.min(86, q.rx * .25), words = q.t.split(" "), mid = Math.ceil(words.length / 2), lines = q.t.length > 12 ? [words.slice(0, mid).join(" "), words.slice(mid).join(" ")] : [q.t];
  h += '<a href="' + a.getAttribute("href") + '" tabindex="-1" data-i="' + i + '"><path d="' + q.d + '" style="fill:var(--land)"/><g clip-path="url(#i' + i + ')"><image data-f="' + f.join(" ") + '" data-b="' + [q.x - q.rx * 1.35, q.y - q.ry * 1.35, q.rx * 2.7, q.ry * 2.7].join(" ") + '" href="' + a.dataset.ground + '" preserveAspectRatio="none"/></g><path class="coast" d="' + q.d + '"/><text class="name" font-size="' + fs.toFixed(1) + '">' + lines.map(function (l, k) { return '<tspan x="' + q.x.toFixed(1) + '" y="' + (q.y + (k - (lines.length - 1) / 2) * fs * 1.02 + fs * .32).toFixed(1) + '">' + l.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</tspan>"; }).join("") + "</text></a>";
});
box.innerHTML = h + "</svg>";
Array.prototype.forEach.call(box.querySelectorAll("image"), function (im) {
  var f = im.dataset.f.split(" ").map(Number), b = im.dataset.b.split(" ").map(Number), p = new Image();
  p.onload = function () { var w = p.naturalWidth, t = p.naturalHeight, k = Math.max(b[2] / ((f[2] - f[0]) * w), b[3] / ((f[3] - f[1]) * t)), x = b[0] + b[2] / 2 - (f[0] + f[2]) / 2 * w * k, y = b[1] + b[3] / 2 - (f[1] + f[3]) / 2 * t * k;
    im.setAttribute("x", Math.min(b[0], Math.max(b[0] + b[2] - w * k, x))); im.setAttribute("y", Math.min(b[1], Math.max(b[1] + b[3] - t * k, y))); im.setAttribute("width", w * k); im.setAttribute("height", t * k); };
  p.src = im.getAttribute("href");
});
function light(i) { Array.prototype.forEach.call(box.querySelectorAll("a"), function (a) { a.classList.toggle("hot", +a.dataset.i === i); }); works.forEach(function (a, k) { a.classList.toggle("hot", k === i); }); }
box.addEventListener("pointerover", function (e) { var a = e.target.closest("a"); if (e.pointerType !== "touch") light(a ? +a.dataset.i : -1); }); box.addEventListener("pointerleave", function () { light(-1); });
works.forEach(function (a, i) { a.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") light(i); }); a.addEventListener("pointerleave", function () { light(-1); }); });
})();
