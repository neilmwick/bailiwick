// Draws the sheet. No dependencies: node build/build-map.js  ->  map.svg
// Units: 16 to the mile. x is miles east of the landing, n is miles north of it.
const fs = require('fs'), path = require('path');
const U = 16, TOP = 346, BOT = -12, HALF = 48;
const W = HALF * 2 * U, H = (TOP - BOT) * U;
const X = m => (m + HALF) * U, Y = n => (TOP - n) * U;
const f = v => (Math.round(v * 10) / 10).toString();

// ---- colour. Branchspell gives blue, yellow, red; Alppain gives ulfire, blue, jale (ch. 18).
const C = { ink:'#1a1024', paper:'#eef2ee', scarlet:'#e4281d', scarletD:'#9d0f14', blue:'#1238ff', yellow:'#f4c800',
  emerald:'#00915c', vermilion:'#f4502a', ulA:'#ff5a14', ulB:'#8b2bff', jaA:'#ff3da4', jaB:'#37c6f0',
  sea:'#0b5e52', seaD:'#063f3a', seaL:'#4fb79b', snow:'#8fe07e', rock:'#2a2036', wold:'#d6c3a0', woldD:'#8d7452',
  rose:'#f59aa8', roseD:'#c9466b', lake:'#0a4f45', glass:'#cfe9ea', trunk:'#7a0f1c' };

let s = 1920; const R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * R(), pick = a => a[Math.floor(R() * a.length)];
const h1 = i => { let t = Math.imul(i ^ 0x9E3779B9, 0x85EBCA6B); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE35); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
const n1 = (x, k = 0) => { const i = Math.floor(x), u = x - i, e = u * u * (3 - 2 * u); return (h1(i + k * 7919) * (1 - e) + h1(i + 1 + k * 7919) * e) * 2 - 1; };
const lerp = (pts, v) => { if (v <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (v - a) / (c - a); } return pts[pts.length - 1][1]; };

// ---- the envelope: how far anyone in the book sees to either side
const ENV = [[-11,2],[-7,15],[2,27],[20,32],[40,35],[60,31],[82,35],[104,37],[122,43],[140,45],[152,45],[175,41],[200,38],[214,40],[232,33],[248,24],[272,20],[290,32],[306,39],[314,29],[324,21],[330,27],[336,40],[346,42]];
const Wst = n => -lerp(ENV, n) + 2.6 * n1(n / 5, 1) + 1.2 * n1(n / 1.3, 2);
const Est = n => lerp(ENV, n) + 2.6 * n1(n / 5, 3) + 1.2 * n1(n / 1.3, 4);

// ---- paths
const poly = p => 'M' + p.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
const smooth = (p, closed) => { const n = p.length, g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; } return d + (closed ? 'Z' : ''); };
const mi = a => a.map(p => [X(p[0]), Y(p[1])]);
const dot = (x, y) => `M${f(x)} ${f(y)}h.1`;
const out = { ground: [], water: [], pict: [], over: [], letters: [] };
const G = (l, d, a) => out[l].push(`<path d="${d}" ${a}/>`);
const P = (y, svg) => out.pict.push([y, svg]);
const fill = c => `fill="${c}"`, line = (c, w) => `fill="none" stroke="${c}" stroke-width="${w}"`;

// a country: flat body between two latitudes, dissolving at both edges into engraved dashes
function country(n0, n1_, c, o = {}) {
  const w = o.w || Wst, e = o.e || Est, S = o.s || (x => n0 + .55 * n1(x / 2.2, n0 | 0) + .3 * n1(x / .8, n0 + 1 | 0)), N = o.n || (x => n1_ + .55 * n1(x / 2.2, n1_ | 0) + .3 * n1(x / .8, n1_ + 1 | 0)), L = [], T = [];
  for (let n = n0; n <= n1_; n += .5) { L.push([w(n) + 3, n]); T.push([e(n) - 3, n]); }
  const nor = [], sou = []; for (let x = w(n1_) + 3; x < e(n1_) - 3; x += .8) nor.push([x, N(x)]); for (let x = e(n0) - 3; x > w(n0) + 3; x -= .8) sou.push([x, S(x)]);
  G(o.layer || 'ground', poly(mi([...L, ...nor, ...T.reverse(), ...sou])), fill(c));
  if (o.fringe === 0) return; let d = '';
  for (let n = n0 + .1; n < n1_; n += .27) for (const [q, sg] of [[w(n) + 3.2, -1], [e(n) - 3.2, 1]]) { let x = q; const k = 1 + Math.floor(R() * 4); for (let i = 0; i < k; i++) { const l = rr(.5, 3.4) / (i * .8 + 1); d += `M${f(X(x))} ${f(Y(n))}h${f(l * U * sg)}`; x += sg * (l + rr(.3, .9)); } }
  G(o.layer || 'ground', d, line(c, 2.1) + ' stroke-linecap="round"');
}
const stipple = (n0, n1_, k, c, w, l = 'ground') => { let d = ''; for (let i = 0; i < k; i++) { const n = rr(n0, n1_), x = rr(Wst(n) + 2, Est(n) - 2); d += dot(X(x), Y(n)); } G(l, d, line(c, w) + ' stroke-linecap="round"'); };
// plan hachures: strokes falling away from a line, toward dir
const hach = (pts, len, dy, step = 5) => { let d = ''; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i], m = Math.hypot(c - a, e - b); for (let t = 0; t < m; t += step * rr(.6, 1.3)) { const x = a + (c - a) * t / m, y = b + (e - b) * t / m; d += `M${f(x)} ${f(y)}l${f(rr(-2, 2))} ${f(dy * len * rr(.45, 1.1))}`; } } return d; };

// ---- a peak seen from the south, lit from the west
function peak(x, y, w, h, o = {}) {
  const c = o.c || C.paper, sh = o.sh || C.ink, k = 5, L = [], Q = [], S = [], top = [x + rr(-.08, .08) * w, y - h];
  for (let i = 0; i <= k; i++) { const t = i / k; L.push([x - w / 2 + (top[0] - x + w / 2) * t + (i % k ? rr(-.05, .05) * w : 0), y - h * Math.pow(t, 1.15)]); Q.push([x + w / 2 + (top[0] - x - w / 2) * t + (i % k ? rr(-.05, .05) * w : 0), y - h * Math.pow(t, 1.15)]); }
  for (let i = 0; i <= 4; i++) { const t = i / 4; S.push([top[0] + rr(-.06, .1) * w * (i ? 1 : 0) + .04 * w * t, y - h * (1 - t)]); }
  let hd = ''; const m = Math.max(5, Math.round(h / 6)); for (let i = 1; i < m; i++) { const t = i / m, yy = y - h * Math.pow(t, 1.15); const xr = x + w / 2 + (top[0] - x - w / 2) * t, xl = top[0] + .04 * w * (1 - t); if (xr - xl > 3) hd += `M${f(xr - 1)} ${f(yy)}L${f(xl + (xr - xl) * rr(.02, .4))} ${f(yy + (xr - xl) * .34)}`; }
  return `<path d="${poly([...L, ...Q.slice().reverse()])}" fill="${c}"/><path d="${poly([...S, ...Q])}" fill="${sh}" opacity="${o.so || .16}"/><path d="${hd}" ${line(sh, o.hw || 1.1)}/>` + (o.extra ? o.extra(top, L, Q) : '') + `<path d="M${[...L, ...Q.slice().reverse()].map(q => f(q[0]) + ' ' + f(q[1])).join('L')}" ${line(o.ol || C.ink, o.lw || 1.8)} stroke-linejoin="round"/>`;
}
const defs = [];
const sym = (id, body) => defs.push(`<g id="${id}">${body}</g>`);
const use = (id, x, y, k = 1, fl = 1) => `<use href="#${id}" transform="translate(${f(x)} ${f(y)}) scale(${(k * fl).toFixed(2)} ${k.toFixed(2)})"/>`;
const stripes = (id, cols, w, a) => defs.push(`<pattern id="${id}" width="${w * cols.length}" height="${w * cols.length}" patternUnits="userSpaceOnUse" patternTransform="rotate(${a})">${cols.map((c, i) => `<rect x="${i * w}" width="${w + .2}" height="${w * cols.length}" fill="${c}"/>`).join('')}</pattern>`);
stripes('ulfire', [C.ulA, C.ulB], 2.2, 62); stripes('jale', [C.jaA, C.jaB], 2.2, -28); stripes('dolm', [C.ulB, '#2c6bff', C.ulA], 2, 20);

// =====================================================================  1. the scarlet desert
country(-10, 38.6, C.scarlet);
{ let d = '', l = ''; for (let n = -9; n < 38; n += .95) { let x = Wst(n) + rr(1, 5); while (x < Est(n) - 2) { const len = Math.min(rr(2, 9), Est(n) - 3 - x), p = []; for (let t = 0; t <= len; t += .8) p.push([x + t, n + .5 * n1((x + t) / 2.4, Math.floor(n * 3)) + .35 * Math.sin((x + t) * .7 + n)]); if (p.length > 2) (R() < .8 ? d += smooth(mi(p)) : l += smooth(mi(p))); x += len + rr(1, 6); } }
  G('ground', d, line(C.scarletD, 1.5) + ' stroke-linecap="round"'); G('ground', l, line('#ff8a5c', 1.6) + ' stroke-linecap="round"'); stipple(-8, 38, 1500, C.scarletD, 1.9); }
sym('bush', `<path d="M0 0V-6M0 -3L-4 -8M0 -3L4 -8" ${line(C.ink, 1.3)}/><path d="M-6-9a4 4 0 0 1 6-3 4 4 0 0 1 6 3 3.4 3.4 0 0 1-6 2 3.4 3.4 0 0 1-6-2Z" fill="#8a2fa8"/>`);
sym('ptree', `<path d="M0 0C1-5-2-8 0-14M0-7L5-12" ${line(C.ink, 1.7)}/><path d="M-7-14C-9-20-2-26 2-21 8-24 11-16 6-13 3-9-4-9-7-14Z" fill="#8a2fa8" stroke="${C.ink}" stroke-width="1"/>`);
for (let i = 0; i < 120; i++) { const n = rr(-6, 34), x = rr(Wst(n) + 4, Est(n) - 4); if (Math.abs(x) < 1.4) continue; P(Y(n), use('bush', X(x), Y(n), rr(.6, 1.1))); }
// the oasis: tree-clad heights round Shaping's Well
P(Y(.4), `<path d="M${X(1)} ${Y(-.6)}C${X(1.6)} ${Y(2.4)} ${X(6)} ${Y(2.6)} ${X(6.8)} ${Y(-.6)}C${X(5)} ${Y(-1.3)} ${X(2.4)} ${Y(-1.3)} ${X(1)} ${Y(-.6)}Z" fill="#3d1830" stroke="${C.ink}" stroke-width="1.6"/><ellipse cx="${X(3.9)}" cy="${Y(.3)}" rx="17" ry="8" fill="${C.scarlet}"/><ellipse cx="${X(3.9)}" cy="${Y(.2)}" rx="6" ry="3" fill="${C.lake}" stroke="${C.ink}"/>` + [[1.5,-.3],[2.1,.6],[2.8,1.2],[3.8,1.5],[4.9,1.2],[5.8,.6],[6.4,-.3],[2.2,-.9],[5.6,-.9],[3.2,-1],[4.6,-1]].map(p => use('ptree', X(p[0]), Y(p[1]), rr(.7, .95), pick([1, -1]))).join('') + `<path d="M${X(4.1)} ${Y(.4)}v-26m0 10l8-10m-8 4l-8-9" ${line(C.ink, 2)}/><path d="M${X(4.1)} ${Y(.4) - 42}l6 9 8 2-7 7-14 0-6-7 8-3Z" fill="${C.glass}" stroke="${C.ink}" stroke-width="1"/>`);
// the brook that ends as a fountain and never comes down
{ const p = []; for (let n = 21.5; n <= 37.6; n += 1.1) p.push([4.4 + 1.2 * n1(n / 3, 9) - Math.max(0, n - 32) * .5, n]); G('water', smooth(mi(p)), line(C.ink, 5.4)); G('water', smooth(mi(p)), line('#9fe3d2', 3)); const x = X(p[0][0]), y = Y(21.5);
  P(y + 2, `<path d="M${x - 5} ${y}C${x - 3} ${y - 30} ${x - 4} ${y - 60} ${x - 16} ${y - 84}M${x + 5} ${y}C${x + 3} ${y - 30} ${x + 4} ${y - 60} ${x + 17} ${y - 82}M${x} ${y}V${y - 92}" ${line(C.paper, 3.4)} stroke-linecap="round"/><path d="${Array.from({ length: 34 }, () => dot(x + rr(-30, 30), y - rr(84, 118))).join('')}" ${line(C.paper, 3)} stroke-linecap="round"/><ellipse cx="${x}" cy="${y}" rx="9" ry="4" fill="#9fe3d2" stroke="${C.ink}"/>`); }
// =====================================================================  2. Poolingdred, and the Lusion Plain
country(39.4, 83.6, '#d9ece4');
country(38.2, 40.8, '#b8a7b8');
{ const p = []; for (let x = Wst(38.6) + 2; x < Est(38.6) - 2; x += .9) p.push([X(x), Y(39 + .35 * n1(x / 2, 5))]); G('ground', hach(p, 20, 1, 3.6), line(C.ink, 1.3)); G('ground', smooth(p), line(C.ink, 2.4)); }
G('water', smooth(mi([[-4.5,37.6],[-2,38.6],[1,38.7],[4,38.4],[5,37.5],[2.5,36.7],[-1,36.6],[-3.6,36.8]]), 1), `fill="${C.lake}" stroke="${C.ink}" stroke-width="2"`);
{ let d = ''; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283; d += `M${f(X(.2) + Math.cos(a) * 74)} ${f(Y(37.6) + Math.sin(a) * 14 + 2)}l${f(rr(-2, 2))} ${f(-rr(5, 11))}`; } G('water', d, line('#5e8f2c', 1.6)); }
for (let x = -33; x < 34; x += rr(2.6, 4.4)) { if (Math.abs(x) < 4.2) continue; const y = Y(39.8 + rr(-.2, .8)); P(y, peak(X(x), y, rr(50, 78), rr(34, 62), { c: '#e9dfe8', sh: '#4a2c56' })); }
sym('crystal', `<path d="M0 0L.5-15" ${line('#7f9fa6', 2)}/><path d="M0-30L5-20 11-17 5-13 0-9-6-12-11-18-4-20Z" fill="${C.glass}" stroke="#3b5c68" stroke-width="1.1" stroke-linejoin="round"/><path d="M0-30V-9M-11-18L5-13M11-17L-6-12" ${line('#7fb4c4', .8)}/>`);
sym('crystal2', `<path d="M0 0L-1-20" ${line('#7f9fa6', 2)}/><path d="M-1-38L3-26 8-28 5-19 9-12-1-15-9-11-6-20-9-28-4-26Z" fill="#e6f5f3" stroke="#3b5c68" stroke-width="1.1" stroke-linejoin="round"/><path d="M-1-38V-15M-9-28L5-19" ${line('#7fb4c4', .8)}/>`);
P(Y(39.6) + 1, `<path d="M${X(-4)} ${Y(39.6)}C${X(-3)} ${Y(41)} ${X(-3.2)} ${Y(43)} ${X(-2.5)} ${Y(45.6)}C${X(-1.4)} ${Y(44.7)} ${X(1.6)} ${Y(44.7)} ${X(2.7)} ${Y(45.7)}C${X(3.2)} ${Y(43)} ${X(3.4)} ${Y(41)} ${X(4.3)} ${Y(39.6)}Z" fill="#f3ebf1" stroke="${C.ink}" stroke-width="2.4" stroke-linejoin="round"/><path d="${hach(mi([[1.4,44.4],[2.9,42],[4,39.9]]), 26, 1, 3)}" ${line('#4a2c56', 1.2)}/><path d="M${X(-2.5)} ${Y(45.6)}C${X(-1.4)} ${Y(44.7)} ${X(1.6)} ${Y(44.7)} ${X(2.7)} ${Y(45.7)}C${X(1.5)} ${Y(46.4)} ${X(-1.4)} ${Y(46.4)} ${X(-2.5)} ${Y(45.6)}Z" fill="${C.lake}" stroke="${C.ink}" stroke-width="1.8"/>` + [[-2.2,44.3],[-1.2,44],[.2,43.8],[1.2,44.1],[2.1,44.4],[-2.6,43],[2.5,43]].map(p => use('crystal', X(p[0]), Y(p[1]), .62)).join(''));
// river: down from the Marest's foot, seen flowing north to south
const river = [[-36,82.4],[-29,81.4],[-22,82.2],[-14,81],[-6,81.8],[1.6,81.2],[3.2,80.2],[3.3,76],[3.2,71],[4.2,64],[8.5,57],[15,51.5],[23,49],[31,46.6],[37,46]];
G('water', smooth(mi(river)), line(C.ink, 15) + ' stroke-linejoin="round"'); G('water', smooth(mi(river)), line('#2f7f8f', 11.5) + ' stroke-linejoin="round"');
const near = (x, n, pts, r) => pts.some((p, i) => { if (!i) return 0; const [a, b] = pts[i - 1], [c, e] = p, L2 = (c - a) ** 2 + (e - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (n - b) * (e - b)) / L2)); return Math.hypot(x - a - t * (c - a), n - b - t * (e - b)) < r; });
const avenue = [[0,41],[.8,48],[3,71.5]];
{ const p = mi(avenue); G('ground', `M${f(p[0][0])} ${f(p[0][1])}L${f(p[2][0])} ${f(p[2][1])}`, line('#fbfffd', 17)); }
for (let n = 42; n < 80; n += 1.35) for (let x = Wst(n) + 3 + rr(0, 1.5); x < Est(n) - 3; x += rr(1.5, 2.6)) { const nn = n + rr(-.5, .5); if (near(x, nn + .4, [[0,40],[3,72]], .95) || near(x, nn + .6, river, 1.1) || (Math.abs(x) < 4.6 && nn < 47)) continue; if (n < 45 && R() < .4) continue; P(Y(nn), use(R() < .5 ? 'crystal' : 'crystal2', X(x), Y(nn), rr(.75, 1.15), pick([1, -1]))); }
// =====================================================================  3. the Ifdawn Marest
country(82.6, 113, '#2b1c49');
{ const sites = []; for (let n = 81.1; n < 118; n += 2.9) for (let x = -44; x < 45; x += 3.9) sites.push([x + rr(-1.5, 1.5) + ((n / 2.9 | 0) % 2) * 1.9, n + rr(-1.05, 1.05)]);
  const gaud = [C.vermilion, C.emerald, C.yellow, 'url(#ulfire)', C.ink, C.vermilion, C.yellow, 'url(#ulfire)'];
  for (const c of sites) { const edgeOK = c[0] > Wst(c[1]) + 1.5 && c[0] < Est(c[1]) - 1.5; if (!edgeOK || c[1] > 113.2 || c[1] < 85.3) continue; if (Math.hypot(c[0] - 6, (c[1] - 103.5) * 1) < 5.4) continue; if (Math.hypot(c[0] - 6, (c[1] - 109.3) * 1.3) < 4) continue;
    if (R() < .07) continue;                                  // a tract that has subsided
    let cell = [[c[0] - 8, c[1] - 8], [c[0] + 8, c[1] - 8], [c[0] + 8, c[1] + 8], [c[0] - 8, c[1] + 8]];
    for (const q of sites) { if (q === c || Math.hypot(q[0] - c[0], q[1] - c[1]) > 9) continue; const mx = (c[0] + q[0]) / 2, my = (c[1] + q[1]) / 2, dx = q[0] - c[0], dy = q[1] - c[1], sd = p => (p[0] - mx) * dx + (p[1] - my) * dy, r = []; for (let i = 0; i < cell.length; i++) { const a = cell[i], b = cell[(i + 1) % cell.length], u = sd(a), v = sd(b); if (u <= 0) r.push(a); if (u * v < 0) r.push([a[0] + (b[0] - a[0]) * u / (u - v), a[1] + (b[1] - a[1]) * u / (u - v)]); } cell = r; }
    const k = rr(.7, .84), top = []; cell.forEach((a, i) => { const b = cell[(i + 1) % cell.length]; for (let t = 0; t < 1; t += .5) { const x = a[0] + (b[0] - a[0]) * t, n = a[1] + (b[1] - a[1]) * t; top.push([X(c[0] + (x - c[0]) * k + rr(-.16, .16)), Y(c[1] + (n - c[1]) * k + rr(-.12, .12)) - 6]); } });
    const dep = rr(17, 34), cols = [pick(gaud), pick(gaud), pick(gaud)], area = top.reduce((v, a, i) => { const b = top[(i + 1) % top.length]; return v + a[0] * b[1] - b[0] * a[1]; }, 0) > 0; let g = '';
    top.forEach((a, i) => { const b = top[(i + 1) % top.length]; if ((area ? a[0] - b[0] : b[0] - a[0]) <= 0) return; for (let j = 0; j < 3; j++) g += `<path d="${poly([[a[0], a[1] + dep * j / 3], [b[0], b[1] + dep * j / 3], [b[0], b[1] + dep * (j + 1) / 3 + .5], [a[0], a[1] + dep * (j + 1) / 3 + .5]])}" fill="${cols[j]}"/>`; g += `<path d="M${f(a[0])} ${f(a[1])}v${f(dep)}l${f(b[0] - a[0])} ${f(b[1] - a[1])}v${f(-dep)}M${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}v${f(dep * rr(.5, .9))}" ${line(C.ink, 1.1)}/>`; });
    let tang = ''; for (let i = 0; i < 9; i++) { const a = pick(top), t = rr(.05, .85), x = X(c[0]) + (a[0] - X(c[0])) * t, y = Y(c[1]) - 6 + (a[1] - Y(c[1]) + 6) * t; tang += `M${f(x - 3)} ${f(y)}q1.5-5 3 0q1.5-6 4 0`; }
    P(Y(c[1]) + 22, g + `<path d="${poly(top)}" fill="${pick(['#1f8f55', '#6db02e', '#0f7a63', '#a9c22a', '#2f9f78'])}" stroke="${C.ink}" stroke-width="1.7" stroke-linejoin="round"/><path d="${tang}" ${line('#0b3a2a', 1.2)}/>`); }
}
// castellated southern wall
{ let g = ''; const cols = [C.vermilion, C.emerald, C.yellow, 'url(#ulfire)', C.ink]; for (let x = Wst(83.5) + 3; x < Est(83.5) - 3;) { const w = rr(.7, 2), h = rr(20, 52), xx = X(x), y = Y(82.7); let c = pick(cols); g += `<path d="M${f(xx)} ${f(y)}V${f(y - h)}l${f(w * 4)} ${f(-rr(2, 9))}l${f(w * 5)} ${f(rr(0, 8))}l${f(w * 7)} ${f(rr(-6, 6))}V${f(y)}Z" fill="${c}" stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round"/><path d="M${f(xx + 3)} ${f(y - h * .55)}h${f(w * 12)}M${f(xx + 5)} ${f(y - h * .3)}h${f(w * 10)}" ${line(c === C.ink ? '#6d5b86' : C.ink, 1)}/>`; x += w; } P(Y(82.7), g); }
// Crimtyphon's peninsula and its one tree
P(Y(91.2) + 40, `<path d="M${X(9)} ${Y(92.6)}c10-14 44-14 54-2 8 10-4 24-26 25-18 1-34-4-32-14l-22 2v-8Z" transform="translate(0 0)" fill="${C.ink}"/><path d="M${X(9)} ${Y(93.2)}c10-14 44-14 54-2 8 10-4 24-26 25-18 1-34-4-32-14l-22 2v-8Z" fill="#8fd04a" stroke="${C.ink}" stroke-width="2"/><path d="M${X(9) + 28} ${Y(93)}v-26" ${line(C.ink, 3)}/><path d="M${X(9) + 4} ${Y(93) - 24}c-6-14 10-26 24-24 16-4 32 10 25 24-14 8-36 8-49 0Z" fill="#2fc7a0" stroke="${C.ink}" stroke-width="1.8"/>`);
// Disscourn, black, gold and crimson, and the burning lake behind it
{ const x = X(6), y = Y(100.4); P(Y(107.6), `<path d="${smooth([[x - 46, y - 128], [x - 20, y - 146], [x + 18, y - 143], [x + 48, y - 126], [x + 24, y - 114], [x - 22, y - 114]], 1)}" fill="${C.ink}"/><path d="${smooth([[x - 37, y - 128], [x - 16, y - 140], [x + 15, y - 138], [x + 38, y - 126], [x + 18, y - 119], [x - 18, y - 119]], 1)}" fill="#3ddc3a"/><path d="M${x - 24} ${y - 130}q8-8 15 0t15-2 14 3M${x - 16} ${y - 123}q8-5 14 0t16 0" ${line('#d6ff8a', 2)}/><path d="M${x - 22} ${y - 146}q-6-12 2-20M${x} ${y - 148}q-7-13 1-24M${x + 20} ${y - 144}q-6-11 2-18" ${line('#3ddc3a', 1.6)}/>`);
  P(Y(99) + 20, (() => { const L = x - 82, Rr = x + 82, t = y - 118; let b = `<path d="${poly([[L, y], [x, t], [Rr, y], [x + 8, y + 16]])}" fill="${C.ink}"/>`; const band = (a, c, col) => `<path d="${poly([[L + (x - L) * a, y + (t - y) * a], [x + 8 * (1 - a), y + 16 + (t - y - 16) * a], [Rr + (x - Rr) * a, y + (t - y) * a], [Rr + (x - Rr) * c, y + (t - y) * c], [x + 8 * (1 - c), y + 16 + (t - y - 16) * c], [L + (x - L) * c, y + (t - y) * c]])}" fill="${col}"/>`; b += band(.12, .22, '#d8a400') + band(.3, .43, '#c20d34') + band(.52, .58, '#d8a400') + band(.66, .74, '#c20d34') + band(.86, 1, C.snow); b += `<path d="${poly([[x + 8, y + 16], [x, t], [Rr, y]])}" fill="${C.ink}" opacity=".45"/><path d="M${x + 8} ${y + 16}L${x} ${t}M${x - 40} ${y + 7}L${x - 8} ${t + 20}M${x + 46} ${y + 7}L${x + 8} ${t + 26}M${x - 60} ${y + 3}l18-32M${x + 24} ${y + 12}l-9-60" ${line(C.ink, 2)}/><path d="M${x - 22} ${y - 58}v44M${x + 26} ${y - 44}v36" ${line('#9ff0c0', 1.8)}/><path d="${poly([[L, y], [x, t], [Rr, y], [x + 8, y + 16]])}" ${line(C.ink, 2.4)} stroke-linejoin="round"/><path d="M${x - 30} ${y + 6}q0-9 5-9t5 11Z" fill="#000" stroke="${C.paper}" stroke-width=".9"/>`; return b; })()); }
// =====================================================================  4. Shaping's Causeway, the valley, the upland plain
country(111, 131, '#ded7ae', { w: () => -6, e: n => Est(n) - 2, fringe: 0 });
country(111, 134, '#f0d648', { w: () => -28, e: n => .4 + 1.5 * n1(n / 1.7, 14) + 1.2, fringe: 0 });
country(111, 134, '#3a2d6b', { e: () => -22, w: Wst });
{ // contours of a valley eight to ten thousand feet deep: shadow west, sun and dew east
  let e = '', w = '', g = ''; for (let k = 1; k < 13; k++) { const p = [], q = [], x0 = 1.1 + k * 1.55; for (let n = 111.5; n <= 133; n += .7) { p.push([-25 + x0 + (.5 + k * .07) * n1(n / 2.6 + k * .4, 15), n]); if (-25 - x0 * .8 > Wst(n) + 2.4) q.push([-25 - x0 * .8 + .6 * n1(n / 2.4 + k * .5, 16), n]); } e += smooth(mi(p)); if (q.length > 3) w += smooth(mi(q)); }
  G('ground', e, line('#9c6a10', 1.5)); G('ground', w, line('#120a2c', 1.7)); for (let i = 0; i < 260; i++) g += dot(X(rr(-22, -4)), Y(rr(113, 132))); G('ground', g, line('#fffbe0', 3) + ' stroke-linecap="round"'); }
{ let g = '', a = [], hl = '', hr = ''; for (let n = 111.4; n <= 131.4; n += .6) a.push([X(-25 + .35 * n1(n / 1.6, 12)), Y(n)]); for (const [x, y] of a) for (let j = 0; j < 3; j++) { const yy = y + rr(-5, 5); hl += `M${f(x - 2)} ${f(yy)}l${f(-rr(18, 60))} ${f(rr(3, 12))}`; hr += `M${f(x + 2)} ${f(yy)}l${f(rr(18, 60))} ${f(rr(3, 12))}`; }
  G('ground', hl, line('#130a2c', 1.7)); G('ground', hr, line('#8a5a12', 1.5)); G('ground', smooth(a), line(C.ink, 7)); G('ground', smooth(a), line(C.paper, 3)); }
{ let d = ''; for (let i = 0; i < 620; i++) { const n = rr(112, 121.5), x = rr(-2, Est(n) - 4); d += R() < .3 ? `M${f(X(x))} ${f(Y(n))}q2-4 5 0` : dot(X(x), Y(n)); } G('ground', d, line('#8c7d3c', 1.6) + ' stroke-linecap="round"'); }
for (const [x, n, k] of [[14.5,115.4,1],[17,117.2,1.2],[20,116,.9],[12.6,117.6,.8],[21.6,118,1],[19,118.8,.7]]) { const a = X(x), b = Y(n); P(b, `<path d="M${a} ${b}c-6-${20 * k} 8-${34 * k}-4-${56 * k}h13c4 ${20 * k}-5 ${34 * k}-9 ${56 * k}Z" fill="#46e36a" stroke="${C.ink}" stroke-width="1.6"/><path d="M${a + 1} ${b - 8}l4-${12 * k}-5-3 5-${14 * k}-4-4 3-${12 * k}" ${line('#fbffd8', 2)}/>`); }
const trifork = (x, y) => `<path d="M${x} ${y}v-24M${x} ${y - 13}l-9-12M${x} ${y - 13}l9-12" ${line(C.ink, 2.6)} stroke-linecap="round"/>`;
P(Y(111.6), trifork(X(10.6), Y(111.6)));
// =====================================================================  5. Sant
{ const S = x => 123.4 + .5 * n1(x / 3, 21) + .25 * n1(x, 22), N = x => 130.6 + .45 * n1(x / 3, 23) + .2 * n1(x, 24), w = -2, e = 41, a = [], b = []; for (let x = w; x <= e; x += .6) { a.push([X(x), Y(S(x))]); b.push([X(x), Y(N(x))]); }
  { const wc = []; for (let n = 123.2; n <= 131; n += .5) wc.push([X(w - .1 + .5 * n1(n / 1.4, 25)), Y(n)]); let q = ''; for (let i = 0; i < 90; i++) { const c = pick(wc); q += `M${f(c[0] + 8)} ${f(c[1] + rr(-6, 6))}l${f(-rr(16, 44))} ${f(rr(8, 26))}`; } G('ground', poly([[X(-1), Y(123)], ...wc.map(c => [c[0] - 26 + rr(-5, 5), c[1] + 18]), [X(-1), Y(131)]]), fill(C.ink)); G('ground', q, line(C.ink, 1.8)); }
  const drop = a.map(p => [p[0] + rr(-1, 1), p[1] + 50 + rr(-5, 5)]); G('ground', poly([...a, ...drop.reverse()]), fill(C.ink)); let hg = ''; for (let i = 0; i < 230; i++) { const q = pick(a); hg += `M${f(q[0] + rr(-4, 4))} ${f(q[1] + rr(3, 12))}v${f(rr(8, 36))}`; } G('ground', hg, line('#6b5f7c', 1.1));
  G('ground', poly([...a, ...b.slice().reverse()]), `fill="#fbfaf4" stroke="${C.ink}" stroke-width="2.4" stroke-linejoin="round"`);
  { let q = '', k = ''; for (let n = 123.6; n < 130.6; n += .3) q += `M${f(X(41) - rr(4, 30))} ${f(Y(n))}h${f(rr(20, 90))}`; for (let y = 4; y < 48; y += 4) k += `M${f(X(41) - rr(0, 20))} ${f(Y(123.4) + y)}h${f(rr(20, 80))}`; G('ground', `M${X(40.6)} ${Y(123)}V${Y(131)}`, line(C.paper, 8)); G('ground', q, line(C.ink, 1.3)); G('ground', k, line(C.ink, 2.4)); }
  let r = ''; for (let i = 0; i < 60; i++) { const x = rr(0, 38), n = rr(124.8, 129.8), p = []; for (let t = 0; t < rr(1.5, 4); t += .7) p.push([x + t, n + .12 * Math.sin(t * 3)]); if (p.length > 1) r += smooth(mi(p)); } G('ground', r, line('#e79a86', 1.3));
  for (let i = 0; i < 58; i++) { const x = rr(-1, 40), n = rr(124.5, 129.6), a0 = X(x), b0 = Y(n), k = rr(3, 10); if (Math.hypot(x - 23, n - 127) < 2.6) continue; P(b0, `<path d="M${f(a0 - k)} ${f(b0)}L${f(a0 - k * .5)} ${f(b0 - k * 1.3)}L${f(a0 + k * .2)} ${f(b0 - k * 1.7)}L${f(a0 + k * .9)} ${f(b0 - k * .5)}L${f(a0 + k * 1.1)} ${f(b0)}Z" fill="${C.ink}"/>`); }
  let z = `M${X(23.5)} ${Y(123.4) + 48}`; for (let i = 0; i < 6; i++) z += `l${i % 2 ? -11 : 11} -8`; G('over', z, line(C.paper, 2)); G('over', `M${X(26)} ${Y(130.7)}l-8-6 14-5-12-6 10-5`, line(C.paper, 2));
  P(Y(128.4), trifork(X(23.6), Y(128.4)) + `<path d="M${X(22.4)} ${Y(128.3)}h26" ${line('#7aa7ad', 4)} stroke-linecap="round"/>`); }
// mountains of Panawe's homeland, closing the valley on the north
for (let x = -40; x < -3; x += rr(2, 3.2)) { const y = Y(131.4 + rr(-.3, .6)); P(y, peak(X(x), y, rr(46, 70), rr(48, 86), { c: '#c9bfd8', sh: '#2a1a4a' })); }
// =====================================================================  6. the Wombflash Forest
country(130.4, 151.4, '#12091b', { s: x => x > -3 ? 130.8 : 132.4, n: () => 151.4 });
{ // night at the root of Sant, colour toward the shore
  const tr = (id, a, b, c) => { let A = '', B = ''; for (let i = 0; i < 9; i++) { const y = -44 - i * 2.6, w = 11 * Math.sin((i + .8) / 9.4 * 3.1) + 2, d = `M${f(-w + rr(-1.5, 1.5))} ${f(y)}L${f(w + rr(-1.5, 1.5))} ${f(y - 1.5)}`; i % 2 ? A += d : B += d; } sym(id, `<path d="M-3 0L-1.6-48H1.8L3.4 0Z" fill="${c}"/><path d="M-7-36L0-30 8-39" ${line(c, 1.6)}/><path d="${A}" ${line(a, 2.8)} stroke-linecap="round"/><path d="${B}" ${line(b, 2.8)} stroke-linecap="round"/>`); };
  tr('w0', '#3a1f55', '#2c1840', '#1f0a18'); tr('w1', '#8a3420', '#4a2090', '#3a0a14'); tr('w2', '#d04a14', '#6d22d0', '#5e0c18'); tr('w3', C.ulA, C.ulB, '#8a0f20'); tr('w4', '#ff7a30', '#a050ff', '#a51226');
  for (let n = 131.6; n < 151.2; n += 1.02) for (let x = Wst(n) + 2.5 + rr(0, 1); x < Est(n) - 2.5; x += rr(1, 1.7)) { const nn = n + rr(-.35, .35); if (x > -3 && nn < 131.6) continue; if (x < -3 && nn < 133) continue; if (Math.hypot(x + 13, (nn - 144) * 1.2) < 1.5) continue; const t = (nn - 131) / 20.4 * 4.6 + rr(-.6, .6); P(Y(nn), use('w' + Math.max(0, Math.min(4, Math.floor(t))), X(x), Y(nn), rr(.62, .84))); }
  P(Y(144.2), `<ellipse cx="${X(-13)}" cy="${Y(144)}" rx="17" ry="8" fill="#3c2c14" stroke="#c7a24a" stroke-width="1.6"/><path d="M${X(-13)} ${Y(144) + 2}v-16m-7 16l7-12 7 12m-14-20l7 8 7-8" ${line('#ffd76a', 2)}/>`); }
// =====================================================================  7. the Sinking Sea and Swaylone's Island
country(151, 214.4, C.sea);
G('ground', poly(mi([[-42,152.2],[42,152.2],[42.5,150.6],[-42.5,150.6]])), fill('#e6d59a'));
{ let d = '', q = ''; for (let n = 152.6; n < 213.6; n += .82) { let x = Wst(n) + rr(2, 5); while (x < Est(n) - 3) { const l = rr(1.4, 6), p = []; for (let t = 0; t <= l; t += .7) p.push([x + t, n + .22 * Math.sin((x + t) * 2.2 + n * 5)]); if (p.length > 2 && Math.hypot(x + l / 2 - 20, n - 171) > 4) (R() < .72 ? d += smooth(mi(p)) : q += smooth(mi(p))); x += l + rr(.8, 5); } } G('water', d, line(C.seaL, 1.3) + ' stroke-linecap="round"'); G('water', q, line('#b9f0d8', 1.2) + ' stroke-linecap="round"');
  let sc = ''; for (let x = -41; x < 41; x += .8) sc += `M${f(X(x))} ${f(Y(152.2))}q6-9 12.8 0`; G('water', sc, line(C.paper, 2)); sc = ''; for (let x = -38; x < 38; x += .8) sc += `M${f(X(x))} ${f(Y(214))}q6 8 12.8 0`; G('water', sc, line(C.paper, 1.8)); }
const cur = [[[36,157],[29,155],[23.6,155.2],[21.8,158],[20.6,164],[19.4,168.4],[13,169],[5,166],[-8,166],[-24,170],[-39,169]], [[34,176],[27,175.6],[20,177],[13,184],[4,196],[-3,207],[-7,211.6],[-16,212.6],[-36,211.4]]];
for (const c of cur) { G('water', smooth(mi(c)), line(C.seaD, 24) + ' stroke-linecap="round"'); for (const o of [-6, 0, 6]) G('water', smooth(mi(c).map(p => [p[0] + o * .7, p[1] + o])), line('#2f8f7c', 1.4) + ' stroke-dasharray="26 9"'); }
sym('spout', `<ellipse rx="26" ry="8" fill="none" stroke="#9fe6cc" stroke-width="1.1"/><ellipse rx="17" ry="5" fill="none" stroke="#9fe6cc" stroke-width="1.2"/><path d="M-9 1C-3-3-4-18 0-30 3-18 4-4 10 1 4 4-4 4-9 1Z" fill="#7fe0bd" stroke="${C.ink}" stroke-width="1.3"/><path d="M1-26C3-14 3-5 7 0H1Z" fill="${C.ink}" opacity=".35"/>`);
for (let i = 0; i < 210; i++) { const n = rr(154.5, 211.5), x = rr(Wst(n) + 3, Est(n) - 3); if (cur.some(c => near(x, n, c, 1.9)) || Math.hypot(x - 20, n - 171) < 4.6 || near(x, n, [[20,173],[12,185]], 1.4)) continue; P(Y(n), use('spout', X(x), Y(n), rr(.5, 1.05))); }
{ // the island: 3-4 miles long; Irontick, half a mile across, in its ring of hills
  const isl = [[18,171],[18.4,171.9],[19.4,172.6],[20.4,172.7],[21.5,172.4],[22,171.5],[21.7,170.4],[20.8,169.7],[19.6,169.5],[18.5,170]]; const cx = X(20), cy = Y(171.2);
  P(Y(169.4), `<path d="${smooth(mi(isl).map(p => [cx + (p[0] - cx) * 1.14, cy + (p[1] - cy) * 1.16]), 1)}" fill="#e6d59a" stroke="${C.paper}" stroke-width="1.6"/><path d="${smooth(mi(isl), 1)}" fill="#6a4426" stroke="${C.ink}" stroke-width="1.6"/>` + [[18.8,171.8],[19.5,172.1],[20.4,172.2],[21.2,171.9],[18.7,170.9],[21.5,171.1],[19,170.3],[20.9,170.4],[19.9,170.1]].map(p => `<path d="M${f(X(p[0]) - 7)} ${f(Y(p[1]) + 3)}q7-13 14 0Z" fill="#8a5c34" stroke="${C.ink}" stroke-width=".9"/>`).join('') + `<ellipse cx="${X(20.1)}" cy="${Y(171.2)}" rx="7" ry="4.4" fill="#0b0d1c" stroke="${C.paper}" stroke-width="1"/><path d="M${X(20.1) - 4} ${Y(171.2) - .6}q4-2.6 7 0" ${line('#b8c8ff', .9)}/><path d="${[[18.6,171.4],[19.4,171.2],[21,170.9],[20.6,171.8],[19.3,170.6],[21.3,171.6],[20,169.9]].map(p => `M${f(X(p[0]))} ${f(Y(p[1]))}l2.6 1.4m-.4-1.6l-1.8 1.8`).join('')}" ${line('#fff', .8)}/>`); }
P(Y(181), `<path d="M${X(16.4)} ${Y(181)}c-8 6-10 12-5 18m7-18c0 8 2 12 1 20m3-20c8 5 9 11 5 18" ${line('#0c342d', 2)}/><path d="M${X(16.4)} ${Y(181)}V${Y(181) - 34}m0 14l-14-12m14 6l14-13m-14 20l-17-2m17-4l17 1" ${line(C.ink, 3.2)}/><path d="M${X(16.4) - 20} ${Y(181) - 20}l8-4-1 7Zm36-3l8-2-3 7Zm-34-12l7-3v7Zm28-1l7-2-2 7Z" fill="#a3c94a" stroke="${C.ink}"/><circle cx="${X(16.4)}" cy="${Y(181) - 39}" r="7" fill="#7f9c3a" stroke="${C.ink}" stroke-width="1.8"/><path d="${dot(X(16.4) - 3, Y(181) - 40)}${dot(X(16.4) + 1, Y(181) - 41)}${dot(X(16.4) + 4, Y(181) - 39)}" ${line(C.paper, 2.2)} stroke-linecap="round"/>`);
// =====================================================================  8. Matterplay
country(214, 246, C.wold);
G('ground', poly(mi([[-37,214.2],[37,214.2],[37,215.4],[-37,215.4]])), fill('#eadca9'));
{ let d = ''; for (let n = 216; n < 246; n += .8) { let x = Wst(n) + rr(2, 5); while (x < Est(n) - 3) { const w = rr(1.6, 4.2); d += `M${f(X(x))} ${f(Y(n))}q${f(w * 8)} ${f(-rr(6, 15))} ${f(w * 16)} 0`; if (R() < .45) d += `m${f(-w * 5)} -3l4 5m2-7l4 6`; x += w + rr(.4, 2.6); } } G('ground', d, line(C.woldD, 1.2)); 
  let sm = ''; for (let x = -36; x < 36; x += rr(1.2, 2.2)) sm += `M${f(X(x))} ${f(Y(215.4))}v-${f(rr(4, 9))}h${f(rr(12, 26))}`; G('ground', sm, line(C.woldD, 1.4)); }
const prim = [C.blue, C.yellow, C.scarlet, C.ulB, C.jaA, C.ulA, '#22b36b'];
const mainV = [[-1,215.9],[-1.2,217.4],[.6,219.4],[-1.4,222],[.2,224.6],[-1,227],[.4,229],[0,231]];
{ const vs = [-33, -25.5, -17.5, -9.5, 8, 16, 24, 32].map((x, i) => { const l = rr(9, 14), p = []; for (let t = 0; t <= l; t += 2) p.push([x + 1.7 * n1(t / 2.4 + i * 3, 31) + t * .05, 215.6 + t]); return p; }); vs.push(mainV);
  for (const v of vs) { G('water', `M${f(X(v[0][0]))} ${f(Y(v[0][1]))}V${f(Y(214))}`, line('#a8f2ff', v === mainV ? 9 : 5)); const m = v === mainV, p = mi(v), wd = m ? 40 : 21; G('water', smooth(p), line('#5b4226', wd + 7) + ' stroke-linecap="round"'); G('water', smooth(p), line('#2f9a4b', wd) + ' stroke-linecap="round"'); G('water', smooth(p), line('#a8f2ff', m ? 7 : 4) + ' stroke-linecap="round"');
    const by = {}; const cnt = m ? 520 : 95; for (let i = 0; i < cnt; i++) { const t = Math.pow(R(), m ? 1.35 : 1.2) * (p.length - 1.001), j = Math.floor(t), u = t - j, x = p[j][0] + (p[j + 1][0] - p[j][0]) * u + (R() < .5 ? -1 : 1) * rr(m ? 5 : 3, wd / 2 + 3), y = p[j][1] + (p[j + 1][1] - p[j][1]) * u, c = pick(prim), k = Math.floor(rr(1, 4)); (by[c + '|' + k] ||= []).push(dot(x, y)); } for (const q in by) { const [c, k] = q.split('|'); G('water', by[q].join(''), line(c, 1.8 + k * 1.05) + ' stroke-linecap="round"'); } }
  // the crustacean, the size of a pony
  P(Y(216.6), `<g transform="translate(${X(2.6)} ${Y(216.2)})"><path d="M-15 4l-6 8m12-6l-3 9m10-9l0 10m8-10l4 9m2-12l8 7" ${line(C.ink, 1.8)}/><path d="M-17 2C-14-12 12-13 17-1 14 8-12 9-17 2Z" fill="${C.jaA}" stroke="${C.ink}" stroke-width="1.7"/><path d="M-8-7l2 12M0-9v15M8-8l-1 13" ${line(C.ink, 1.1)}/><path d="M17-3c8-1 9-9 3-11M16 2c9 2 13-3 11-9" ${line(C.ink, 1.8)}/></g>`); }
// =====================================================================  9. Threal: the sheet is torn to show it
{ const bl = []; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, k = 1 + .13 * n1(i / 2.3, 41) + .07 * n1(i * 1.7, 42) + (i > 57 ? .02 : 0); bl.push([X(3) + Math.cos(a) * 190 * k, Y(237.6) + Math.sin(a) * 88 * k]); }
  const cx = X(3), cy = Y(237.6); let g = `<path d="${poly(bl.map(p => [cx + (p[0] - cx) * 1.06 + rr(-3, 3), cy + (p[1] - cy) * 1.1 + rr(-3, 3)]))}" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.6"/><path d="${poly(bl)}" fill="#0c0b0f"/><path d="${poly(bl.map((p, i) => [cx + (p[0] - cx) * (.9 + .05 * n1(i, 43)), cy + 4 + (p[1] - cy) * (.8 + .07 * n1(i, 44))]))}" fill="#a9a9ae"/>`;
  let u = ''; for (let i = 0; i < 40; i++) { const x = cx + rr(-140, 120), y = cy + rr(8, 60); u += `M${f(x)} ${f(y)}q12-5 26 0`; } g += `<path d="${u}" ${line('#6c6b73', 1.1)}/>`;
  g += `<path d="M${cx - 158} ${cy - 20}L${cx - 60} ${cy - 27}L${cx + 40} ${cy - 22}L${cx + 156} ${cy - 30}V${cy - 14}L${cx + 40} ${cy - 7}L${cx - 60} ${cy - 11}L${cx - 160} ${cy - 5}Z" fill="#050506"/><path d="${smooth([[cx - 120, cy + 58], [cx - 70, cy + 40], [cx - 58, cy + 18], [cx - 20, cy + 4], [cx + 4, cy - 8], [cx + 6, cy - 27], [cx + 14, cy - 44]])}" ${line('#fff', 3)}/>`;
  for (const [a, b, h] of [[-104, 34, 78], [-34, 46, 92], [74, 38, 84], [122, 22, 60], [30, 58, 104]]) g += `<path d="M${cx + a - 9} ${cy + b}C${cx + a - 3} ${cy + b - h * .3} ${cx + a - 8} ${cy + b - h * .7} ${cx + a - 12} ${cy + b - h}h${26}C${cx + a + 6} ${cy + b - h * .6} ${cx + a + 4} ${cy + b - h * .3} ${cx + a + 10} ${cy + b}Z" fill="#dcdce0" stroke="#050506" stroke-width="1.6"/><path d="M${cx + a + 1} ${cy + b - 4}V${cy + b - h * .8}M${cx + a + 5} ${cy + b - h * .3}V${cy + b - h * .9}" ${line('#55545c', 1.2)}/>`;
  for (const [a, b] of [[-76, 30], [-52, 40], [-88, 48], [-10, 26], [50, 28], [98, 52]]) g += `<path d="M${cx + a} ${cy + b}v-20m0 0l-9-9m9 9l9-9m-9 9l-2-13m2 33l-8 7m8-7l8 6m-8-6v9M${cx + a - 9} ${cy + b - 29}l-5 1m23-1l5 2" ${line('#0a0a0c', 1.9)} stroke-linecap="round"/>`;
  for (const a of [-14, 2, 18]) g += `<path d="M${cx + 66 + a - 5} ${cy - 28}l1-24q4-3 8 0l1 24Zm1-26a4 4.6 0 1 1 8 0a4 4.6 0 1 1-8 0" transform="translate(0 0)" fill="#f4f4f6" stroke="#050506" stroke-width="1.5"/>`;
  P(Y(231.4), g); }
for (let i = 0; i < 54; i++) { const n = rr(244.2, 249), x = rr(-17, 19), y = Y(n), a = X(x), h = rr(14, 48); if (Math.hypot(x - 5, (n - 243.4)) < 1.4) continue; P(y, `<path d="M${f(a - 8)} ${f(y)}l${f(rr(1, 4))}-${f(h * .5)} ${f(rr(-5, 2))}-${f(h * .3)} ${f(rr(5, 10))}-${f(h * .25)} ${f(rr(4, 9))} ${f(h * .2)}-${f(rr(1, 4))} ${f(h * .35)}L${f(a + 9)} ${f(y)}Z" fill="${C.ink}" stroke="${C.paper}" stroke-width=".8"/>`); }
// ===================================================================== 10. the great rising plain, under the lich mist
country(245.6, 288, '#cdd9c9');
{ let d = '', m = ''; for (let i = 0; i < 420; i++) { const n = rr(250, 287), x = rr(Wst(n) + 3, Est(n) - 4); d += R() < .5 ? dot(X(x), Y(n)) : `M${f(X(x))} ${f(Y(n))}q8-5 17 0`; } G('ground', d, line('#7f9184', 1.3) + ' stroke-linecap="round"');
  for (let n = 255; n < 290; n += 1.5) { const k = (n - 252) / 38; for (let j = 0; j < 2 + k * 4; j++) { const x = rr(Wst(n), Est(n) - 6), l = rr(3, 10), p = []; for (let t = 0; t <= l; t += 1) p.push([x + t, n + .55 * n1((x + t) / 1.6, 50 + j)]); m += smooth(mi(p)) + `c14-3 16-20 4-21-9 0-10 11-2 12`; } } G('over', m, line('#2f8f5e', 2) + ' opacity=".6" stroke-linecap="round"'); }
P(Y(267), `<g transform="translate(${X(7.6)} ${Y(268)})"><path d="M-30-4L-20 9H22L34-9 24-5H-20Z" fill="#c78b4a" stroke="${C.ink}" stroke-width="2" stroke-linejoin="round"/><path d="M-20-5v-20" ${line(C.ink, 2)}/><circle cx="-20" cy="-27" r="5" fill="#6fd0ff" stroke="${C.ink}" stroke-width="1.3"/><path d="M-32-32l-5-4M-20-37v-7M-9-32l5-5M-18 14q-8 9-2 18M-4 14q-8 9-2 18M10 14q-8 9-2 18" ${line('#1238ff', 1.8)}/><path d="M-6-5c0-14 8-14 8 0M8-5c0-12 7-12 7 0" fill="${C.ink}"/></g>`);
// ===================================================================== 11. Lichstorm
country(287, 313.6, '#6d6a86');
{ const pin = (id, w, h, lean, cw, ch, o = {}) => { const t = -h, nx = lean * .35; const body = `M${-w / 2} 0L${-w * .24} ${t * .42}L${nx - 5} ${t * .82}L${nx + 5} ${t * .82}L${w * .2} ${t * .45}L${w / 2} 0Z`; const cap = [[nx - 4, t * .8], [nx - cw * .42 + lean * .3, t * .87], [nx - cw * .3 + lean * .6, t - ch * .35], [nx + lean, t - ch * .6], [nx + cw * .52 + lean, t - ch * .15], [nx + cw * .34 + lean * .8, t * .9], [nx + 5, t * .8]]; const sn = [cap[1], cap[2], cap[3], cap[4], [cap[4][0] - cw * .2, cap[4][1] + ch * .12], [cap[3][0], cap[3][1] + ch * .3], [cap[2][0] + cw * .14, cap[2][1] + ch * .24]];
    let hh = ''; for (let i = 1; i < 9; i++) { const y = -h * .8 * i / 9, x = w * .5 * (1 - i / 11); hh += `M${f(x)} ${f(y)}l${f(-x * .8)} ${f(x * .5)}`; }
    sym(id, `<path d="${body}" fill="${o.c || C.rock}" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/><path d="M${-w / 2} 0L${-w * .24} ${t * .42}L${nx - 5} ${t * .82}L${-w * .05} ${t * .4}L${-w * .12} ${t * .2}Z" fill="${o.s || C.snow}"/><path d="${hh}" ${line('#7d7398', 1.1)}/><path d="${poly(cap)}" fill="${o.c || C.rock}" stroke="${C.ink}" stroke-width="1.7" stroke-linejoin="round"/>` + (o.nosnow ? '' : `<path d="${poly(sn)}" fill="${o.s || C.snow}" stroke="${C.ink}" stroke-width="1"/>`)); };
  pin('p0', 58, 96, 14, 54, 34); pin('p1', 46, 118, -16, 62, 30); pin('p2', 66, 82, 20, 60, 40); pin('p3', 50, 104, 8, 72, 26); pin('p4', 42, 126, 22, 50, 44); pin('p5', 70, 90, -20, 66, 34);
  pin('spire', 40, 150, 26, 34, 58, { nosnow: 1, c: '#0b0710' }); pin('adage', 178, 250, -30, 150, 70, { s: '#b4f59a' }); pin('sar', 118, 150, 34, 124, 52);
  const Rg = x => 311 + .3 * n1(x / 2, 61); // the ridge line
  for (let n = 288; n < 311; n += 1.75) for (let x = Wst(n) + 4 + rr(0, 2); x < Est(n) - 3; x += rr(2.6, 5)) { const nn = n + rr(-.7, .7); if (x > 3 && x < 21 && nn > 303.8) continue; if (x > -16 && x < 4 && nn > 303.4) continue; if (near(x, nn, [[6.4,283],[8,296],[10,306]], 1.7) && nn < 304) continue; const foot = nn < 291.4; P(Y(nn), foot ? peak(X(x), Y(nn), rr(50, 80), rr(22, 40), { c: '#a7b49a', sh: C.rock }) : use('p' + Math.floor(R() * 6), X(x), Y(nn), rr(.55, .95) * (nn > 300 ? 1.12 : 1))); }
  // ridge body with plan hachures falling both ways
  const a = [], b = []; for (let x = -17; x <= 15; x += .5) { const w = .75 + .35 * Math.exp(-((x - 1) ** 2) / 9); a.push([X(x), Y(Rg(x) + w)]); b.push([X(x), Y(Rg(x) - w)]); }
  const sou = b.map(p => [p[0], p[1]]);
  P(Y(305.6), `<path d="${hach(a, 34, -1, 2.6)}" ${line(C.ink, 1.5)}/><path d="${poly([...a, ...b.slice().reverse()])}" fill="${C.snow}" stroke="${C.ink}" stroke-width="2.2"/><path d="${poly([...a.slice(16, 42), ...b.slice(16, 42).reverse()])}" fill="#8f8a4a"/><path d="${a.slice(16, 42).map((p, i) => `M${f(p[0])} ${f(p[1] + 5 + (i * 7 % 17))}q3-5 6 0`).join('')}" ${line('#3e3a14', 1.2)}/><path d="${hach(sou, 40, 1, 3)}" ${line(C.ink, 1.5)}/>`);
  P(Y(309.4), use('adage', X(-10.5), Y(309.4), 1)); P(Y(306.4) - 30, use('sar', X(15.2), Y(308.4), 1));
  P(Y(306), `<path d="M${X(14)} ${Y(311.2)}C${X(18.6)} ${Y(310.6)} ${X(18.4)} ${Y(307)} ${X(13.6)} ${Y(306.8)}L${X(7.4)} ${Y(306.4)}l-4 14L${X(13.8)} ${Y(305.4)}C${X(20.4)} ${Y(305.6)} ${X(20.8)} ${Y(312)} ${X(14)} ${Y(312.2)}Z" fill="${C.snow}" stroke="${C.ink}" stroke-width="2" stroke-linejoin="round"/><path d="${hach(mi([[7.4,305.7],[11,305.6],[14,305.5],[17.6,306.6]]), 34, 1, 2.8)}" ${line(C.ink, 1.6)}/><path d="M${X(9.2)} ${Y(306) + 3}q0-8 5-8t5 8Z" fill="${C.ink}" stroke="${C.paper}" stroke-width=".8"/>`);
  let st = ''; for (let i = 0; i < 15; i++) st += `M${f(X(-5.4) + i * 2.5 + rr(-.4, .4))} ${f(Y(311.9) + i * 1.5)}l${f(rr(-2, 2))} -11`; out.over.push(`<path d="${st}" ${line(C.ink, 3.4)}/><path d="${st}" ${line('#fff', 1.8)}/>`);
  P(Y(305.4), use('spire', X(-1.4), Y(305.6), .86)); }
// ===================================================================== 12. Barey
country(313, 328.4, '#f9d9d6', { n: x => 328 - .9 * Math.abs(x) / 20 + .4 * n1(x / 2, 71) - (Math.abs(x - .8) < 2 ? 1.8 : 0) });
sym('rt', `<path d="M0 0V-9" ${line('#7e2340', 1.6)}/><path d="M-7-8C-9-15-3-20 0-20 5-21 9-13 6-8 2-5-4-5-7-8Z" fill="${C.rose}" stroke="#7e2340" stroke-width="1"/><path d="M-3-10q3-5 5-1" ${line(C.roseD, 1)}/>`);
sym('rt2', `<path d="M0 0V-10" ${line('#7e2340', 1.6)}/><path d="M-6-9C-7-18 0-25 1-25 6-18 7-12 5-8 2-6-3-6-6-9Z" fill="#fbb8b4" stroke="#7e2340" stroke-width="1"/>`);
{ // the slip, terraces, lakes, then the four-thousand-foot slide of rose forest
  const slip = [[-.9,312.2],[1.6,312.2],[2.6,315.2],[-1.6,315.2]]; let st = ''; for (let i = 1; i < 8; i++) { const n = 312.2 + i * .4, w = .95 + i * .13; st += `M${f(X(.3 - w))} ${f(Y(n))}q${f(w * 16)} ${f(rr(-7, 2))} ${f(w * 32)} 0`; } G('over', poly(mi(slip)), `fill="#a08a5a" stroke="${C.ink}" stroke-width="1.6"`); G('over', st, line(C.ink, 1.6));
  for (const n of [316.4, 318, 319.6]) { const p = []; for (let x = Wst(n) + 4; x < Est(n) - 4; x += .7) p.push([X(x), Y(n + .25 * n1(x / 1.7, Math.round(n)))]); G('ground', hach(p, 11, -1, 3.2), line('#7e2340', 1.2)); G('ground', smooth(p), line('#7e2340', 1.6)); }
  const lakes = []; const lk = (x, n, w, h) => lakes.push([x, n, w, h]) && G('water', smooth(mi([[x, n + h], [x + w, n + h * .5], [x + w * .8, n - h * .6], [x, n - h], [x - w * .8, n - h * .4], [x - w, n + h * .6]]), 1), `fill="${C.lake}" stroke="${C.ink}" stroke-width="1.5"`);
  for (const [x, n, w, h] of [[2.4,315.7,.5,.9],[-4.4,315.4,.6,.6],[-8,317.2,.8,.6],[5.6,317.2,.7,.6],[2.2,317.3,.5,.7],[-3,318.8,.8,.6],[9,315.6,.8,.6],[-13,316,.9,.5],[12.4,318.8,1,.5],[-10.6,319.2,.8,.5],[4,319,.6,.5]]) lk(x, n, w, h);
  for (const [x, n, w, h] of [[-5.4,324.6,1.7,1.7],[-10.6,325,2,1.3],[6.6,324.8,1.9,1.8],[11.6,324.4,1.8,1.4],[-14.6,323.8,1.2,1],[15.4,323.4,1,.8]]) lk(x, n, w, h);
  G('water', smooth(mi([[.2,322.9],[-.5,324],[-1.1,325.6],[-2.6,327.2],[-3.6,328.8],[5.2,328.8],[4,327.2],[2.6,325.6],[1.7,324],[1.2,322.9]]), 1), `fill="${C.lake}"`);
  for (let i = 0; i < 330; i++) { const n = rr(314.6, 327), x = rr(Wst(n) + 4, Est(n) - 4), steep = n > 320.1 && n < 322.6; if (!steep && R() < .42) continue; if (near(x, n + .3, [[.4,312],[.8,316],[1.2,322.6]], .75) || (n > 322.4 && Math.abs(x - .8) < 1.2 + (n - 322.4) * .75)) continue; if (Math.hypot(x + 10, (n - 316) * 1) < 3.4 || lakes.some(l => Math.abs(x - l[0]) < l[2] + .3 && n > l[1] - l[3] - .2 && n < l[1] + l[3])) continue; P(Y(n), use(R() < .5 ? 'rt' : 'rt2', X(x), Y(n), rr(.62, .95))); } 
  for (let n = 320.2; n < 322.7; n += .5) for (let x = -15; x < 15; x += rr(.8, 1.2)) if (Math.abs(x - 1.2) > .6 && !lakes.some(l => Math.abs(x - l[0]) < l[2] + .3 && n > l[1] - l[3] - .2 && n < l[1] + l[3])) P(Y(n), use('rt2', X(x), Y(n), .85)); }
// ===================================================================== 13. Surtur's Ocean, Alppain, and the wall
country(327.4, 340, '#dff3f4', { s: x => 327.8 - .9 * Math.abs(x) / 20 });
{ const dawn = (n0, n1_, cols, dens) => { const by = cols.map(() => ''); let k = 0; for (let n = n0; n < n1_; n += .13, k++) { let x = Wst(n) + rr(-3, 6); while (x < Est(n) + 2) { const l = rr(3, 15); if (R() < dens(n)) by[k % cols.length] += `M${f(X(x))} ${f(Y(n))}h${f(l * 16)}`; x += l + rr(.3, 2.4); } } by.forEach((d, i) => G('ground', d, line(cols[i], 2) + ' stroke-linecap="round"')); };
  dawn(330.6, 332.6, [C.jaA, C.jaB], n => .25 + (n - 330.6) * .3); dawn(332.6, 334, [C.ulB, '#2c6bff', C.ulA], () => .93); dawn(334, 340, [C.ulA, C.ulB], () => .97);
  let d = ''; for (let n = 328.6; n < 333; n += .5) { let x = Wst(n) + 3; while (x < Est(n) - 4) { const l = rr(2, 7); d += `M${f(X(x))} ${f(Y(n))}h${f(l * 16)}`; x += l + rr(1, 5); } } G('water', d, line('#5fb7c6', 1.1));
  const ax = X(12.5), ay = Y(333.4), r = 62; let ry = ''; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, q = i % 4 === 2 ? 40 : 22; ry += `M${f(ax + Math.cos(a) * (r + 7))} ${f(ay + Math.sin(a) * (r + 7))}L${f(ax + Math.cos(a) * (r + q))} ${f(ay + Math.sin(a) * (r + q))}`; } out.pict.push([-1, `<path d="${ry}" ${line(C.blue, 3)} stroke-linecap="round"/><circle cx="${ax}" cy="${ay}" r="${r}" fill="${C.blue}" stroke="${C.ink}" stroke-width="2.4"/><circle cx="${ax}" cy="${ay}" r="${r * .7}" fill="none" stroke="#5a78ff" stroke-width="2"/><circle cx="${ax}" cy="${ay}" r="${r * .42}" fill="none" stroke="#8fa6ff" stroke-width="2"/>`]); }
P(Y(327.9), `<path d="M${X(1.6)} ${Y(329.2)}l15-8 16 7-15 9Z" fill="#8a6a44" stroke="${C.ink}" stroke-width="1.6"/>`);
G('ground', `M-6000-4000H${W + 6000}V${Y(337.7)}H-6000Z`, fill('#07050a'));
{ let d = ''; for (let i = 0; i < 240; i++) { const x = rr(0, W), y = rr(4, Y(338)); d += `M${f(x)} ${f(y)}v${f(rr(8, 40))}`; } G('ground', d, line('#1d1824', 1.4)); const x = X(.6), y = Y(338.2); let g = ''; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; g += `M${f(x + Math.cos(a) * 18)} ${f(y - 14 + Math.sin(a) * 24)}L${f(x + Math.cos(a) * rr(30, 60))} ${f(y - 14 + Math.sin(a) * rr(34, 62))}`; } G('over', g, line('#b9ffd0', 1.6) + ' stroke-linecap="round"'); G('over', `M${x - 10} ${y}V${y - 34}H${x + 10}V${y}Z`, `fill="#fbfff4"`); }

out.over.push(`<g transform="translate(${X(13)} ${Y(80)}) scale(1.35)"><path d="M58 10C44 26 24-2 4 8S-30 26-44 6C-52-6-46-20-34-22" ${line(C.ink, 17)} stroke-linecap="round"/><path d="M58 10C44 26 24-2 4 8S-30 26-44 6C-52-6-46-20-34-22" ${line(C.jaA, 12)} stroke-linecap="round"/><path d="M50 14C38 20 22 2 4 10S-28 24-40 8" ${line(C.yellow, 2.4)} stroke-dasharray="2 6" stroke-linecap="round"/><path d="M-50 2l-9-3m8-5l-9-5m11-3l-7-7m12 1l-3-9" ${line(C.ink, 4)} stroke-linecap="round"/><path d="M-38-30l22 2-16 7 9 5-16 1Z" fill="${C.jaA}" stroke="${C.ink}" stroke-width="2"/><path d="M-16-28l13-3" ${line(C.ink, 2.2)}/><circle cx="-30" cy="-25" r="2.2" fill="${C.paper}" stroke="${C.ink}"/><path d="M-6 2l10-20 12 18ZM56 8l18-14-2 24Z" fill="${C.ulA}" stroke="${C.ink}" stroke-width="2" stroke-linejoin="round"/></g>`);

// ---- compass: the two suns for poles
{ const x = X(-25), y = Y(15.5); out.over.push(`<g transform="translate(${x + 40} ${y})"><path d="M0-58L10-8 0 0-10-8Z" fill="${C.ink}"/><path d="M0 58L10 8 0 0-10 8Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.6"/><path d="M-40 0H-12M12 0H40" ${line(C.ink, 2.4)}/><circle cy="-76" r="16" fill="${C.blue}" stroke="${C.ink}" stroke-width="2"/><circle cy="76" r="22" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/></g>`); }

// ---- country names, lettered on the sheet
const let_ = (id, pts, t, sz, o = {}) => { const ext = (a, b) => [a[0] + (a[0] - b[0]) * .6, a[1] + (a[1] - b[1]) * .6]; pts = [ext(pts[0], pts[1]), ...pts, ext(pts[pts.length - 1], pts[pts.length - 2])]; defs.push(`<path id="t-${id}" d="${smooth(mi(pts))}"/>`); out.letters.push(`<text class="cn" font-size="${sz}" letter-spacing="${o.ls || 6}" fill="${o.c || C.ink}" stroke="${o.h || C.paper}" stroke-width="${sz * .17}"><textPath href="#t-${id}" startOffset="50%" text-anchor="middle">${t}</textPath></text>`); };
let_('desert', [[-24,25.4],[-8,29],[8,29],[24,25.4]], 'The Scarlet Desert', 92, { ls: 8 });
let_('lusion', [[-28,58],[-10,54.6],[8,55.6],[30,60]], 'The Lusion Plain', 98, { ls: 8 });
let_('ifdawn', [[-30,95],[-20,92.6],[-10,92.4],[-1,94.6]], 'Ifdawn Marest', 96, { ls: 2 });
let_('sant', [[28,125.4],[34,126],[40,125.4]], 'Sant', 84, { ls: 6 });
let_('womb', [[-32,138],[-10,141.4],[12,141],[38,137]], 'Wombflash Forest', 104, { ls: 6 });
let_('sink', [[-32,194],[-16,199],[2,194],[20,197],[32,201]], 'The Sinking Sea', 108, { ls: 10 });
let_('matter', [[-33,221.4],[-14,224],[10,223.6],[34,220.4]], 'Matterplay', 104, { ls: 10 });
let_('threal', [[-14,247.6],[-2,251.4],[10,251.2],[22,247.4]], 'Threal', 96, { ls: 16 });
let_('lich', [[-33,296],[-12,299.6],[10,299.6],[35,295.4]], 'Lichstorm', 112, { ls: 12 });
let_('barey', [[18,318.6],[24,319.6],[30,319.6],[36,318.6]], 'Barey', 84, { ls: 16 });
let_('ocean', [[-34,329],[-26,330],[-14,330],[-6,329]], 'Surtur’s Ocean', 66, { ls: 6 });
let_('muspel', [[-26,341],[-10,341.4],[8,341.4],[26,341]], 'Muspel', 78, { ls: 40, c: '#eafff0', h: '#07050a' });

// ---- the route, by stage
const route = JSON.parse(fs.readFileSync(path.join(__dirname, 'route.json')));
const rt = route.map(r => `<path class="rc" d="${smooth(mi(r.p))}"/>`).join('') + route.map(r => `<path class="rt" d="${smooth(mi(r.p))}"/>`).join('');

out.pict.sort((a, b) => a[0] - b[0]);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><style>.cn{font-family:Federant,Georgia,serif;paint-order:stroke;stroke-linejoin:round}.rc,.rt{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}.rc{stroke:${C.paper};stroke-width:9}.rt{stroke:${C.blue};stroke-width:4.6;stroke-dasharray:.1 9 .1 9 12 9 .1 17}</style><defs>${defs.join('')}</defs><g>${out.ground.join('')}</g><g>${out.water.join('')}</g><g>${out.pict.map(p => p[1]).join('')}</g><g>${out.over.join('')}</g><g>${rt}</g><g>${out.letters.join('')}</g></svg>`;
fs.writeFileSync(path.join(__dirname, '..', 'map.svg'), svg);
console.log((svg.length / 1024 | 0) + ' KB', (svg.match(/<(path|use|ellipse|circle)/g) || []).length + ' marks');
