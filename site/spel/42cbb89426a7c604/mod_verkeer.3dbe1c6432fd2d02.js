'use strict';
// Leven op straat: rijdende auto's (ook een bestelbus en af en toe een trekker), fietsers en wandelaars.
// Ze rijden rechts over de gemeten rijbaan (mod_verkeer_net.js), lopen op de stoep, remmen voor elkaar en voor de speler,
// en komen en gaan alleen waar je het niet ziet. De auto's tekent mod_leven.js (zelfde vormen als de geparkeerde);
// mensen en fietsen tekenen we hier. Alles verzonnen: geen namen, geen echte kentekens.
const VERKEER = (() => {
  // de voorraad voertuigen; mod_leven.js maakt er bij het bouwen plaats voor (ze staan uit tot ze nodig zijn)
  const KLEUR = ['#8d9194', '#15171a', '#e2e2de', '#b4b7ba', '#22406a', '#19273f', '#8a1d1b', '#3b4a3d', '#5e6266', '#c9cbcc'];
  const slots = mobiel => (mobiel ? ['klein', 'midden', 'bus', 'klein', 'stationwagen', 'suv', 'midden', 'trekker']
    : ['klein', 'midden', 'stationwagen', 'suv', 'bus', 'klein', 'midden', 'elektrisch', 'klein', 'stationwagen', 'oud', 'midden', 'suv', 'bus', 'trekker'])
    .map((t, i) => ({ t, kl: t === 'trekker' ? '#2f6a2b' : t === 'bus' && i % 2 === 0 ? '#e4e4e0' : KLEUR[(i * 7 + 3) % KLEUR.length] }));
  return { slots, KLEUR };
})();

MODS.push({ naam: 'verkeer', data: [], async bouw(K) {
  if (!K.leven || typeof VERKEER_NET === 'undefined') return;
  const { THREE, scene, mobiel, hoogte, adem } = K, vast0 = K.stoot, RUIM = K.leven.RUIM || []; // vast0 = alleen wat stilstaat (muren, heggen, geparkeerde auto's)
  // mod_leven.js haalt na een sprong geparkeerde auto's voor je neus even weg; het verkeer rekent ze wel mee, anders rijdt het er later dwars doorheen
  const vast = (x, y, r) => { const q = vast0(x, y, r); if (!q[2]) for (const e of RUIM) { const dx = x - e.x, dy = y - e.y, c = Math.cos(e.h), s = Math.sin(e.h); if (Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - e.L / 2), Math.max(0, Math.abs(dx * s - dy * c) - e.W / 2)) < r) return [q[0], q[1], true]; } return q; };
  const klem = (v, a, b) => Math.min(b, Math.max(a, v)), kies = l => l[(Math.random() * l.length) | 0], hoek = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- het wegennet: elk stuk om de anderhalve meter bemonsterd
  const KN = VERKEER_NET.kn, BUUR = KN.map(() => []);
  const E = VERKEER_NET.e.map(([a, b, v, druk, auto, p, br, sr, sl, er, el], i) => {
    const R = []; for (let k = 0; k < p.length; k += 2) R.push([p[k] / 10, p[k + 1] / 10]);
    const S = [0]; for (let k = 1; k < R.length; k++) S.push(S[k - 1] + Math.hypot(R[k][0] - R[k - 1][0], R[k][1] - R[k - 1][1]));
    const L = S[S.length - 1], n = Math.max(2, Math.ceil(L / 1.5) + 1), x = new Float64Array(n), y = new Float64Array(n), B = new Float32Array(n), st = [new Float32Array(n), new Float32Array(n)];
    for (let k = 0, j = 0; k < n; k++) { const s = L * k / (n - 1); while (j < R.length - 2 && S[j + 1] < s) j++; const t = klem((s - S[j]) / (S[j + 1] - S[j] || 1), 0, 1), m = q => (q[j] + (q[j + 1] - q[j]) * t) / 10; x[k] = R[j][0] + (R[j + 1][0] - R[j][0]) * t; y[k] = R[j][1] + (R[j + 1][1] - R[j][1]) * t; B[k] = m(br); st[0][k] = m(sr); st[1][k] = m(sl); }
    const tx = new Float32Array(n), ty = new Float32Array(n); for (let k = 0; k < n; k++) { const u = Math.max(0, k - 1), w = Math.min(n - 1, k + 1), dx = x[w] - x[u], dy = y[w] - y[u], l = Math.hypot(dx, dy) || 1; tx[k] = dx / l; ty[k] = dy / l; }
    return { i, a, b, v, druk, auto, x, y, tx, ty, B, st, echt: [er, el], L, n, pr: {}, slot: null };
  });
  for (const e of E) { BUUR[e.a].push([e, 1]); BUUR[e.b].push([e, -1]); }
  const BREED = BUUR.map(l => l.reduce((m, [e, d]) => Math.max(m, e.B[d > 0 ? Math.min(e.n - 1, 4) : Math.max(0, e.n - 5)]), 3));

  // Waar twee rechterstroken vlak bij elkaar eindigen, kan de verbindingsboog
  // terugwijzen. Zoek op die armen één keer een plek met ruimte om te draaien.
  // Een echte haarspeld zonder uitloop blijft op de bestaande rijlijn.
  const boogRand = (e, d, r) => {
    const n = Math.ceil((Math.min(r, .4 * e.L) - .01) * (e.n - 1) / e.L);
    const j = d > 0 ? n : e.n - 1 - n, u = e.tx[j] * d, v = e.ty[j] * d;
    const o = Math.max(.7, e.B[j] * .5 - .95); // buitenste rijlijn van een fiets
    return { x: e.x[j], y: e.y[j], u, v, dx: v * o, dy: -u * o };
  };
  const boogRuimte = (a, b) => {
    const x = b.x - a.x + b.dx + a.dx, y = b.y - a.y + b.dy + a.dy;
    return { d2: x * x + y * y, vrij: Math.min(-x * a.u - y * a.v, x * b.u + y * b.v) };
  };
  for (let k = 0; k < BUUR.length; k++) {
    const r = Math.max(4.2, BREED[k] * .5 + 1.6);
    const takken = BUUR[k].filter(([e]) => e.auto && e.L > 2)
      .map(([e, d]) => [e, d, boogRand(e, d, r)]);
    for (const [e, d, a] of takken) for (const [f, z, b] of takken) {
      if (e === f) continue;
      const q = boogRuimte(a, b);
      if (q.d2 >= 16 || q.vrij >= 0) continue;
      for (let u = r + 1.5; u <= r + 9; u += 1.5) {
        const v = boogRuimte(boogRand(e, d, u), boogRand(f, z, u));
        if (v.d2 < 25 || v.vrij < 1.5) continue;
        e.inloop ||= {}; f.uitloop ||= {};
        e.inloop[-d] = Math.max(e.inloop[-d] || 0, u);
        f.uitloop[z] = Math.max(f.uitloop[z] || 0, u);
        break;
      }
    }
  }

  // ---------- waar in de breedte je langs een stuk kunt: om geparkeerde auto's, paaltjes en heggen heen
  const SOORT = { auto: { r: 1.0, van: -2.4, tot: .6, stap: .3 }, fiets: { r: .34, van: -1.8, tot: .3, stap: .25 }, loper: { r: .27, van: -1.2, tot: 1.2, stap: .3 } };
  // Bewaar de vaste auto's eenmalig per vak. Als de auto in de weg staat,
  // tellen bij het plannen ook de voor- en achterkant mee.
  const parkeervak = new Map(), vakBij = (x, y) => Math.floor(x / 12) + 2048 * Math.floor(y / 12);
  for (const a of K.leven.AU || []) if (!a.rijdt && !a.los) {
    const z = a.L * .5 + 6, b = { x:a.x, y:a.y, c:Math.cos(a.h), s:Math.sin(a.h), l:a.L * .5, w:a.W * .5 };
    const x0 = Math.floor((a.x - z) / 12), x1 = Math.floor((a.x + z) / 12);
    for (let y = Math.floor((a.y - z) / 12); y <= Math.floor((a.y + z) / 12); y++)
      for (let x = x0; x <= x1; x++) {
        const k = x + 2048 * y; let v = parkeervak.get(k); if (!v) parkeervak.set(k, v = []); v.push(b);
      }
  }
  const opStraat = e => {
    if (e.parkeren !== undefined) return e.parkeren;
    let nodig = false;
    for (let k = 3; k < e.n - 3; k++) {
      const groep = parkeervak.get(vakBij(e.x[k], e.y[k])); if (!groep) continue;
      for (const b of groep) {
        const dx = b.x - e.x[k], dy = b.y - e.y[k];
        if (Math.abs(dx * b.c + dy * b.s) >= b.l + .3 || Math.abs(dx * b.s - dy * b.c) >= b.w + 1.65) continue;
        // Minder dan 2,22 m naast de geparkeerde auto. Houd in dit geval
        // het bestaande profiel om verder uitwijken naar de stoep te vermijden.
        const u = Math.abs(dx * e.tx[k] + dy * e.ty[k]);
        const v = Math.abs(dx * e.ty[k] - dy * e.tx[k]);
        if (u < .85 && e.B[k] * .5 + v - b.w < 2.22) return e.parkeren = false;
        nodig = true;
      }
    }
    return e.parkeren = nodig;
  };
  const parkeerruimte = (x, y, rx, ry, basis, O, kosten, fiets = false) => {
    const voor = fiets ? 1.6 : 3.5, opzij = fiets ? 0.7 : 1.38;
    kosten.fill(0);
    const groep = parkeervak.get(vakBij(x, y)); if (!groep) return;
    for (const b of groep) {
      const dx = b.x - x, dy = b.y - y, c = Math.abs(b.c * ry - b.s * rx), s = Math.abs(b.c * rx + b.s * ry);
      const u = Math.abs(dy * rx - dx * ry) - b.l * c - b.w * s;
      if (u > voor) continue;
      const zij = dx * rx + dy * ry - basis, afstand = b.w * c + b.l * s + opzij;
      for (let j = 0; j < O.length; j++)
        kosten[j] = Math.max(kosten[j], Math.min(voor - u, afstand - Math.abs(zij - O[j])));
    }
  };
  // Een fiets past tussen de gemeten botslijnen van een geparkeerde auto.
  // Controleer ook het vlak ertussen. Alleen bij dreigend contact en op een
  // al toegankelijke route zoeken we een tweede, bredere baan.
  const fietsvlak = (e, d, off) => {
    for (let i = 0; i < e.n; i++) {
      const k = d > 0 ? i : e.n - 1 - i, x = e.x[k] + e.ty[k] * d * off[i], y = e.y[k] - e.tx[k] * d * off[i];
      const groep = parkeervak.get(vakBij(x, y));
      if (groep) for (const b of groep) {
        const dx = x - b.x, dy = y - b.y;
        if (Math.abs(dx * b.c + dy * b.s) < b.l + 1.1 && Math.abs(dx * b.s - dy * b.c) < b.w + 0.45) return true;
      }
    }
    return false;
  };
  const profiel = (e, d, soort, kant = 0, eerste = null) => {
    const fiets = eerste !== null;
    const sleutel = soort + d + ':' + kant; if (e.pr[sleutel]) return e.pr[sleutel];
    const krap = soort === 'auto' && opStraat(e);
    const P = SOORT[soort], n = e.n, O = [];
    if (fiets) for (let j = 3; j > 0; j--) O.push(P.van - j * P.stap);
    for (let o = P.van - (krap ? .3 : 0); o <= P.tot + 1e-6; o += P.stap) O.push(o); const m = O.length, C = new Float32Array(n * m), T = new Int16Array(n * m), vrij = new Uint8Array(n * m), basis = new Float32Array(n);
    const kosten = krap || fiets ? new Float32Array(m) : null;
    for (let i = 0; i < n; i++) {
      const k = d > 0 ? i : n - 1 - i, rx = e.ty[k] * d, ry = -e.tx[k] * d; // rechts in de rijrichting
      basis[i] = soort === 'auto' ? klem(e.B[k] / 4, 1.05, 1.75) : soort === 'fiets' ? klem(e.B[k] / 2 - .95, .7, fiets ? 2.6 : Infinity) : kant * d * e.st[kant > 0 ? 0 : 1][k];
      // De uitwaaierende breedte van de kruising is geen fietsstrook.
      // Houd de rijlijn bij de boog binnen 2,6 m, met een geleidelijke inloop.
      if (soort === 'fiets' && basis[i] > 2.6 && (e.inloop || e.uitloop)) {
        const s = i * e.L / (n - 1);
        const u = Math.min(s - (e.uitloop?.[d] || -Infinity), e.L - s - (e.inloop?.[d] || -Infinity));
        basis[i] = Math.min(basis[i], 2.6 + Math.max(0, u) / 6);
      }
      let grens = 0;
      if (krap) {
        const strook = Math.min(e.B[k], e.B[Math.max(0, k - 1)], e.B[Math.min(n - 1, k + 1)]);
        grens = Math.max(.15, strook * .5 - 1.45);
        parkeerruimte(e.x[k], e.y[k], rx, ry, basis[i], O, kosten);
      } else if (fiets) {
        grens = Math.max(.25, e.B[k] * .5 - 0.5);
        parkeerruimte(e.x[k], e.y[k], rx, ry, basis[i], O, kosten, true);
      }
      // De laatste kolommen van de tweede poging zijn al op obstakels
      // en hoogte getest, behalve waar de kruising breder is dan de straat.
      const extra = fiets && basis[i] === eerste.basis[i] ? m - eerste.m : m;
      for (let j = 0; j < m; j++) {
        const o = basis[i] + O[j], px = e.x[k] + rx * o, py = e.y[k] + ry * o;
        const raak = j >= extra ? !eerste.vrij[i * eerste.m + j - extra]
          : (krap && j === 0 && o + e.B[k] * .5 < 1.12) || vast(px, py, P.r)[2] || hoogte(px, py) === null;
        vrij[i * m + j] = raak ? 0 : 1;
        const eigen = (raak ? 400 : 0) + Math.abs(O[j]) * (soort === 'loper' ? .5 : .8) + (krap
          ? Math.max(0, .85 - o) * .78 + 5.2 * Math.max(0, Math.abs(o) - grens) + 9 * kosten[j]
          : fiets ? 9 * kosten[j] + 8 * Math.max(0, Math.abs(o) - grens) + Math.max(0, .35 - o)
          : soort === 'auto' ? Math.max(0, .9 - o) * 1.2 : 0); let beste = 0, van = j;
        if (i) { beste = 1e9; for (let q = Math.max(0, j - 2); q <= Math.min(m - 1, j + 2); q++) { const c = C[(i - 1) * m + q] + (q - j) * (q - j) * .7; if (c < beste) { beste = c; van = q; } } }
        C[i * m + j] = eigen + beste; T[i * m + j] = van; }
    }
    let j = 0; for (let q = 1; q < m; q++) if (C[(n - 1) * m + q] < C[(n - 1) * m + j]) j = q; const off = new Float32Array(n); let dicht = 0; const rand = Math.min(e.L * .3, soort === 'loper' ? 2.5 : 5);
    for (let i = n - 1; i >= 0; i--) { off[i] = basis[i] + O[j]; const s = e.L * i / (n - 1); if (!vrij[i * m + j] && s > rand && s < e.L - rand) dicht++; j = T[i * m + j]; }
    for (let t = 0; t < 2; t++) for (let i = 1; i < n - 1; i++) off[i] = off[i - 1] * .25 + off[i] * .5 + off[i + 1] * .25;
    for (let i = 0; i < n; i++) { const k = d > 0 ? i : n - 1 - i, raak = o => vast(e.x[k] + e.ty[k] * d * o, e.y[k] - e.tx[k] * d * o, P.r * .85)[2]; if (!raak(off[i])) continue; zoek: for (let z = .15; z < 1.1; z += .15) for (const o of [off[i] + z, off[i] - z]) if (!raak(o)) { off[i] = o; break zoek; } }
    if (fiets) return { off, dicht: dicht > 0 };
    if (soort === 'fiets' && !dicht && fietsvlak(e, d, off)) {
      const vrijer = profiel(e, d, soort, kant, { vrij, basis, m });
      if (!vrijer.dicht) return e.pr[sleutel] = vrijer;
    }
    return e.pr[sleutel] = { off, dicht: dicht > (soort === 'loper' ? 1 : 0) };
  };
  // smal stuk: twee auto's kunnen er niet langs elkaar, dus om de beurt
  const smal = e => { if (e.smal === undefined) { const a = profiel(e, 1, 'auto').off, b = profiel(e, -1, 'auto').off; let n = 0; for (let k = 3; k < e.n - 3; k++) if (a[k] + b[e.n - 1 - k] < 2.2) n++; e.smal = n > 0; } return e.smal; };

  // ---------- het spoor dat iemand volgt: punten met afgelegde weg en de hoogste snelheid voor de bochten
  const nieuwSpoor = () => ({ x: [], y: [], s: [], vm: [], kr: [], eind: null, dood: false });
  const punt = (T, x, y) => { const n = T.x.length; if (n && Math.hypot(x - T.x[n - 1], y - T.y[n - 1]) < .12) return; T.s.push(n ? T.s[n - 1] + Math.hypot(x - T.x[n - 1], y - T.y[n - 1]) : 0); T.x.push(x); T.y.push(y); T.vm.push(99); };
  const op = (T, s, uit) => { let a = 0, b = T.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T.s[m] <= s ? a = m : b = m; } const l = T.s[b] - T.s[a] || 1, t = klem((s - T.s[a]) / l, 0, 1), dx = (T.x[b] - T.x[a]) / l, dy = (T.y[b] - T.y[a]) / l; uit[0] = T.x[a] + (T.x[b] - T.x[a]) * t; uit[1] = T.y[a] + (T.y[b] - T.y[a]) * t; uit[2] = dx; uit[3] = dy; return uit; };
  const eindS = T => T.s.length ? T.s[T.s.length - 1] : 0;
  // bochten: hoe scherper, hoe langzamer
  const bochten = (T, van) => { const q = [0, 0, 0, 0], r = [0, 0, 0, 0]; for (let i = Math.max(1, van - 6); i < T.x.length; i++) { const s = T.s[i]; if (s < T.s[0] + 2 || s > eindS(T) - 2) continue; op(T, s - 2.5, q); op(T, s + 2.5, r); const k = Math.abs(Math.atan2(q[2] * r[3] - q[3] * r[2], q[2] * r[2] + q[3] * r[3])) / 5; if (k > .015) T.vm[i] = Math.max(2.4, Math.sqrt(2.2 / k)); } };
  // Het midden van de boog wordt pas tussen twee straatprofielen gemaakt.
  // Houd de aan- en uitrijrichting en de reserveringen intact. Alleen bij
  // een echte blokkade is er een kleine verplaatsing midden op de boog.
  const ruimteBocht = (x0, y0, x1, y1, hx, hy, tx, ty, D, h, soort) => {
    if (D < 8) return 0;
    const px = (x0 + x1) * .5 + (hx - tx) * (.375 * h), py = (y0 + y1) * .5 + (hy - ty) * (.375 * h);
    const groep = parkeervak.get(vakBij(px, py)); if (!groep) return 0;
    const r = soort === 'auto' ? 1 : .34;
    for (const b of groep) {
      const dx = px - b.x, dy = py - b.y;
      const l = Math.max(0, Math.abs(dx * b.c + dy * b.s) - b.l);
      const w = Math.max(0, Math.abs(dx * b.s - dy * b.c) - b.w);
      if (l * l + w * w >= r * r * .81) continue;
      const kant = dx * (y0 - y1) + dy * (x1 - x0);
      if (Math.abs(kant) < .75 * D) return 0;
      const duw = Math.sign(kant) * Math.min(.11, 1.2 / D);
      for (let i = 1; i < 6; i++) {
        const t = i / 6, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, g = t * t * t;
        const z = duw * 16 * t * t * u * u;
        const x = a * x0 + b * (x0 + hx * h) + c * (x1 - tx * h) + g * x1 + z * (y0 - y1);
        const y = a * y0 + b * (y0 + hy * h) + c * (y1 - ty * h) + g * y1 + z * (x1 - x0);
        if (vast(x, y, r)[2] || hoogte(x, y) === null) return 0;
      }
      return duw;
    }
    return 0;
  };
  // een stuk weg achter het spoor hangen, met een vloeiende boog over de knoop
  const hang = (T, e, d, soort, kant) => {
    const pr = profiel(e, d, soort, kant), node = d > 0 ? e.a : e.b, node2 = d > 0 ? e.b : e.a, knip = (k, r) => Math.min(e.L * .4, soort === 'loper' ? BREED[k] / 2 + 1.4 : r || Math.max(4.2, BREED[k] / 2 + 1.6));
    const r0 = knip(node, e.uitloop?.[d]), r1 = knip(node2, e.inloop?.[d]), pts = [];
    for (let i = 0; i < e.n; i++) { const s = e.L * i / (e.n - 1); if (s < r0 - .01 || s > e.L - r1 + .01) continue; const k = d > 0 ? i : e.n - 1 - i; pts.push([e.x[k] + e.ty[k] * d * pr.off[i], e.y[k] - e.tx[k] * d * pr.off[i]]); }
    if (pts.length < 2) { pts.length = 0; /* anders komt er een punt achter het vorige te liggen en maakt de weg een lus */ for (const i of [Math.floor((e.n - 1) * .45), Math.ceil((e.n - 1) * .55)]) { const k = d > 0 ? i : e.n - 1 - i; pts.push([e.x[k] + e.ty[k] * d * pr.off[i], e.y[k] - e.tx[k] * d * pr.off[i]]); } }
    const van = T.x.length; let kr = null;
    if (soort === 'loper') (T.delen || (T.delen = [])).push({ s0: eindS(T), e, d, kant });
    if (van > 1) { const q = op(T, eindS(T), [0, 0, 0, 0]), [x0, y0] = q, [x1, y1] = pts[0], l = Math.hypot(pts[1][0] - x1, pts[1][1] - y1) || 1, t1x = (pts[1][0] - x1) / l, t1y = (pts[1][1] - y1) / l, D = Math.hypot(x1 - x0, y1 - y0), h = D * .42;
      kr = { node, s0: eindS(T) - .5, s1: 0, e, d, van: T.laatst, los: false };
      if (soort !== 'loper') {
        const duw = ruimteBocht(x0, y0, x1, y1, q[2], q[3], t1x, t1y, D, h, soort), m = Math.max(3, Math.ceil(D / .8));
        for (let i = 1; i < m; i++) {
          const t = i / m, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, g = t * t * t;
          const z = duw * 16 * t * t * u * u;
          punt(T, a * x0 + b * (x0 + q[2] * h) + c * (x1 - t1x * h) + g * x1 + z * (y0 - y1),
                  a * y0 + b * (y0 + q[3] * h) + c * (y1 - t1y * h) + g * y1 + z * (x1 - x0));
        }
      }
    }
    // lopers en fietsers zijn smal: tussen twee bemonsterde punten in kan nog net een paaltje of muurhoek staan; wat daar raakt wordt eruit geduwd
    for (const [x, y] of pts) { const n = T.x.length - 1; if (soort === 'auto' || n < 0) { punt(T, x, y); continue; } const ax = T.x[n], ay = T.y[n], dx = x - ax, dy = y - ay, l = Math.hypot(dx, dy), R = soort === 'loper' ? .2 : .26;
      for (const t of l > .6 && l < 2.5 ? [.33, .67, 1] : [1]) { const px = ax + dx * t, py = ay + dy * t, q = vast(px, py, R); if (q[2] && Math.hypot(q[0] - px, q[1] - py) < .6) punt(T, q[0], q[1]); else if (t === 1) punt(T, x, y); } }
    if (kr) { kr.s1 = kr.s0 + .5; for (let i = van; i < T.x.length; i++) if (Math.hypot(T.x[i] - pts[0][0], T.y[i] - pts[0][1]) < .2) { kr.s1 = T.s[i] + .5; break; } T.kr.push(kr); }
    T.eind = [node2, e, d]; T.laatst = e.i + ':' + d;
    if (soort !== 'loper') bochten(T, van);
  };
  // de volgende weg op een knoop: liever rechtdoor en liever de drukke straat
  const volgende = (T, soort) => {
    const [node, e0, d0] = T.eind, k0 = d0 > 0 ? e0.n - 1 : 0, hx = e0.tx[k0] * d0, hy = e0.ty[k0] * d0, l = [];
    for (const [e, d] of BUUR[node]) { if (e === e0 || (soort !== 'loper' && !e.auto) || e.L < 2) continue; const k = d > 0 ? Math.min(3, e.n - 1) : Math.max(0, e.n - 4), c = hx * e.tx[k] * d + hy * e.ty[k] * d; l.push([e, d, e.druk * (c + 1.25)]); }
    while (l.length) { let w = Math.random() * l.reduce((s, q) => s + q[2], 0), i = 0; while (i < l.length - 1 && (w -= l[i][2]) > 0) i++; const [e, d] = l.splice(i, 1)[0]; if (!profiel(e, d, soort).dicht) return [e, d]; }
    return null;
  };
  // wandelaar: welke weg en welke stoep, zonder door iets heen te lopen
  const volgendeLoop = T => {
    const [node, e0, d0] = T.eind, q = op(T, eindS(T), [0, 0, 0, 0]), l = [];
    for (const [e, d] of BUUR[node]) { if (e === e0 || e.L < 2) continue; for (const kant of [1, -1]) { const i = Math.ceil(Math.min(e.L * .4, BREED[node] / 2 + 1.4) / (e.L / (e.n - 1))), k = d > 0 ? Math.min(i, e.n - 1) : Math.max(0, e.n - 1 - i), o = kant * e.st[kant > 0 ? 0 : 1][k], x = e.x[k] + e.ty[k] * o, y = e.y[k] - e.tx[k] * o, D = Math.hypot(x - q[0], y - q[1]); l.push([e, d, kant, e.druk * (e.echt[kant > 0 ? 0 : 1] ? 1.6 : .7) / (1 + D * D / 40), x, y, D]); } }
    while (l.length) { let w = Math.random() * l.reduce((s, c) => s + c[3], 0), i = 0; while (i < l.length - 1 && (w -= l[i][3]) > 0) i++; const [e, d, kant, , x, y, D] = l.splice(i, 1)[0]; let vrij = D < 30 && !profiel(e, d, 'loper', kant).dicht; for (let t = .5; vrij && t < D; t += .5) if (vast(q[0] + (x - q[0]) * t / D, q[1] + (y - q[1]) * t / D, .2)[2]) vrij = false; if (vrij) return [e, d, kant]; }
    return null;
  };

  // ---------- gebouwen op een raster van 2 m: daarachter mag iets verschijnen of verdwijnen
  const GX = -900, GY = 200, GB = 1200, GH = 1050, DICHT = new Uint8Array(GB * GH);
  for (const g of K.panden || []) { const p = g[8]; if (!p || p.length < 6 || g[3] - g[2] < 2.4) continue; let y0 = 1e9, y1 = -1e9; for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
    for (let r = Math.ceil((y0 - GY) / 2 - .5); (r + .5) * 2 + GY < y1; r++) { const y = (r + .5) * 2 + GY, X = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y)) X.push(p[i] + (y - p[i + 1]) / (p[j + 1] - p[i + 1]) * (p[j] - p[i])); X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let c = Math.ceil((X[i] - GX) / 2 - .5); (c + .5) * 2 + GX < X[i + 1]; c++) if (c >= 0 && c < GB && r >= 0 && r < GH) DICHT[r * GB + c] = 1; } }
  const achter = (ax, ay, bx, by) => { const D = Math.hypot(bx - ax, by - ay); let n = 0; for (let t = 3; t < D - 1.5; t += 1.4) { const c = Math.floor((ax + (bx - ax) * t / D - GX) / 2), r = Math.floor((ay + (by - ay) * t / D - GY) / 2); if (DICHT[r * GB + c] && ++n > 1) return true; } return false; }; // twee keer raak: een hoekje van een huis is niet genoeg
  const oog = { x: 0, y: 0, dx: 0, dy: 1, hoek: .7, hoog: false };
  const zichtbaar = (x, y, r = 2.5) => {
    const X = x - oog.x, Y = y - oog.y, d = Math.hypot(X, Y); if (d > 330) return false; if (oog.hoog) return d < 320; if (d < 9) return true;
    if ((X * oog.dx + Y * oog.dy) / d < Math.cos(Math.min(3.1, oog.hoek + .22 + r / d))) return false;
    const nx = -Y / d * r, ny = X / d * r; return !(achter(oog.x, oog.y, x, y) && achter(oog.x, oog.y, x + nx, y + ny) && achter(oog.x, oog.y, x - nx, y - ny));
  };

  // ---------- wie er zijn
  const RIJ = K.leven.RIJ, rijders = [], lopers = [], vrijeSlots = RIJ.slice(), MW = new THREE.Matrix4(), MT = new THREE.Matrix4(), QW = new THREE.Quaternion(), EW = new THREE.Euler(0, 0, 0, 'YZX'), VP = new THREE.Vector3(), VS = new THREE.Vector3(), KW = new THREE.Color();
  const stand = (arr, i, X, Y, Z, h, p, s, rol=0) => { EW.set(rol, h, p); QW.setFromEuler(EW); MW.compose(VP.set(X, Y, Z), QW, VS.set(s, s, s)); MW.toArray(arr, i * 16); };
  const lin = h => KW.set(h).toArray();
  const JAS = ['#2f3e55', '#75302a', '#3f4a39', '#b9a88b', '#1d2023', '#56687e', '#9a4430', '#cfccc4', '#33516f', '#80766a', '#20443f', '#c08a2c'].map(lin), BROEK = ['#23324a', '#27282a', '#4a4238', '#5d5c58', '#1a2335', '#6e6149'].map(lin), HUID = ['#d8ae93', '#c29478', '#e3bfa5', '#86604a', '#cda28a', '#dcb59a'].map(lin), HAAR = ['#2a1c12', '#684628', '#a98a55', '#111111', '#8f8e8a', '#4a2c17', '#c9c6bd'].map(lin);
  const uiterlijk = () => ({ c: [kies(JAS), kies(BROEK), kies(HUID), kies(HAAR)], maat: .95 + Math.random() * .1,
    model: Math.floor(Math.random()*10), kleur: Math.random() < .4 ? 0 : 1 + Math.floor(Math.random()*9), offset: Math.random() });
  let nr = 0, tijd = 0, nacht = 0; K.opUur.push(n => { nacht = n; });

  // lijven: alles wat in de weg kan staan, als rondjes [x, y, straal]
  const lijfAuto = a => { const c = Math.cos(a.h), s = Math.sin(a.h), r = a.W / 2, f = Math.max(0, a.L / 2 - r); a.lijf.length = 0; for (const u of a.L > 3 ? [-f, -f / 3, f / 3, f] : [-f, f]) a.lijf.push([a.x + c * u, a.y + s * u, r]); };
  const SPELER = { soort: 'speler', lijf: [], v: 0, h: 0, x: 0, y: 0, id: -1 }, SPEELAUTOS = [];
  const speler = (S, dt) => {
    const W = self.WERELD, sp = W && W.SPEL, rijdt = sp && sp.rijdt; SPELER.lijf.length = 0;
    SPELER.vx = dt ? (S.x - SPELER.x) / dt : 0;
    SPELER.vy = dt ? (S.y - SPELER.y) / dt : 0;
    if (!rijdt && !S.vlieg && (S.drone || 0) < 2) { SPELER.v = dt ? Math.min(8, Math.hypot(S.x - SPELER.x, S.y - SPELER.y) / dt) : 0; SPELER.lijf.push([S.x, S.y, .36]); } SPELER.x = S.x; SPELER.y = S.y;
    let n = 0; if (sp) for (const q of sp.autos) { if (q.weg) continue; const P = q.A.P, f = q.A.f;
      // De rijmotor gebruikt het zwaartepunt voor P. Plaats de omtrek net als
      // bij aanrijdingen op het midden van de carrosserie.
      const h = Math.atan2(-f[2], f[0]), c = Math.cos(h), s = Math.sin(h);
      const midden = (q.G.doos[0][0] + q.G.doos[1][0]) * .5 - q.A.cx;
      const x = P[0] + 400 + c * midden, y = 1150 - P[2] + s * midden; if (Math.abs(x - S.x) > 190 || Math.abs(y - S.y) > 190) continue; const o = SPEELAUTOS[n] || (SPEELAUTOS[n] = { soort: 'speelauto', lijf: [], v: 0, id: -2 - n, x: 0, y: 0 }); n++;
      const volg = dt && o.wagen === q && Math.hypot(x - o.x, y - o.y) < dt * 75;
      o.vx = volg ? (x - o.x) / dt : 0; o.vy = volg ? (y - o.y) / dt : 0;
      o.wagen = q; o.v = Math.hypot(o.vx, o.vy); o.stil = volg && o.v < .25 ? (o.stil || 0) + dt : 0; o.x = x; o.y = y; o.h = h; o.L = q.G.L; o.W = q.G.B; o.lijf.length = 0; const r = o.W / 2, l = Math.max(0, o.L / 2 - r); for (const u of [-l, -l / 3, l / 3, l]) o.lijf.push([x + c * u, y + s * u, r]); }
    SPEELAUTOS.length = n;
  };
  let alle = []; // alle lijven van dit beeld
  const verzamel = () => { alle = [...rijders, ...lopers, ...SPEELAUTOS, SPELER]; };

  // eerste hindernis op het spoor vooruit; geeft [afstand van de neus tot de hindernis, wie, langzaam-voor-voetgangers]
  const q4 = [0, 0, 0, 0], SCHUIN = a => a.soort === 'auto' ? .35 : .5; // zoveel meter opzij per meter vooruit
  const vooruit = (a, zijd, ver, naar = zijd) => {
    let traag = false; const half = a.W / 2, neus = a.L / 2, dicht = alle.filter(b => b !== a && b.lijf.length && Math.abs(b.x - a.x) < ver + 12 && Math.abs(b.y - a.y) < ver + 12);
    if (!dicht.length) return [1e9, null, false];
    for (let u = neus * .6; u <= neus + ver; u += .7) { op(a.T, a.s + u, q4); const w = SCHUIN(a) * Math.max(0, u - neus), z = zijd + klem(naar - zijd, -w, w), x = q4[0] + q4[3] * z, y = q4[1] - q4[2] * z;
      for (const b of dicht) for (const c of b.lijf) { const dx = c[0] - x, dy = c[1] - y, d2 = dx * dx + dy * dy, mens = b.soort === 'loper' || b.soort === 'speler', m = half + c[2] + (mens ? .28 : .12); if (mens && d2 < (m + .9) * (m + .9) && u < neus + 12) traag = true;
        if (d2 < m * m) { if (u < neus + .1 && (c[0] - a.x) * Math.cos(a.h) + (c[1] - a.y) * Math.sin(a.h) < half) continue;
          // Snij de rijlijn met de cirkel. Ook bij kruipsnelheid verandert de
          // vrije afstand dan geleidelijk in plaats van telkens met 70 cm.
          const langs = dx * q4[2] + dy * q4[3], dwars = dx * q4[3] - dy * q4[2];
          const rand = langs - Math.sqrt(Math.max(0, m * m - dwars * dwars));
          return [Math.max(0, u - neus + Math.max(-.7, rand)), b, traag];
        }
      }
    }
    return [1e9, null, traag];
  };

  // Wie nu nog naast de rijlijn is, kan bij het passeren al vóór
  // de bumper staan. Vergelijk wanneer beiden op dat stuk weg aankomen.
  const kruisTempo = (a, ver) => {
    if (a.v < .6 || a.uitDoel || Math.abs(a.uit) > .3) return 99;
    const c = Math.cos(a.h), s = Math.sin(a.h);
    let tempo = 99;
    for (const o of alle) {
      if (o === a || !o.lijf.length || o.v < .5) continue;
      const dx = o.x - a.x, dy = o.y - a.y;
      if (Math.abs(dx) > ver + 12 || Math.abs(dy) > ver + 12) continue;
      const langs = dx * c + dy * s;
      if (langs < 0 || langs > ver + 6) continue;
      const speler = o.soort === 'speelauto' || o.soort === 'speler';
      const dwars = dy * c - dx * s, sin = Math.sin(o.h - a.h);
      const zij = speler ? o.vy * c - o.vx * s : sin * o.v;
      if (dwars * zij >= 0 || Math.abs(zij) < .35) continue;
      const cos = Math.cos(o.h - a.h);
      const mee = speler ? o.vx * c + o.vy * s : cos * o.v, sluit = a.v - mee;
      if (sluit < .5) continue;
      const l = o.L ? (o.L * Math.abs(cos) + o.W * Math.abs(sin)) * .5 : .36;
      const r = o.W ? (o.W * Math.abs(cos) + o.L * Math.abs(sin)) * .5 : .36;
      const u = langs - l - a.L * .5, w = Math.abs(dwars) - r - a.W * .5;
      if (u <= 0 || w < -.1) continue;
      const inDeWeg = w / Math.abs(zij);
      if (inDeWeg > 2 || inDeWeg > (langs + l + a.L * .5) / sluit) continue;
      if ((Math.abs(dwars) + r + a.W * .5) / Math.abs(zij) + .25 < u / sluit) continue;
      op(a.T, a.s + u + a.L * .5, q4);
      if (Math.abs((q4[1] - a.y) * c - (q4[0] - a.x) * s) > .7) continue;
      const v = Math.max(0, mee);
      tempo = Math.min(tempo, Math.sqrt(v * v + 4.8 * Math.max(0, u - 1.2)));
    }
    return tempo;
  };

  // Alleen buiten een kruising langs een stilstaande of trage voorligger. Controleer
  // ook de terugweg naar rechts en de ruimte voor de achteruitbeweging.
  const ruimteLinks = (a, b, z, terug = 0, onderweg = false) => {
    if (z >= 0 || a.uitDoel || Math.abs(a.uit) > .1) return false;
    const c = Math.cos(a.h), s = Math.sin(a.h), T = a.T;
    const langs = (b.x - a.x) * c + (b.y - a.y) * s;
    const opzij = (b.y - a.y) * c - (b.x - a.x) * s;
    const straal = (b.W || .72) * .5 + (b.L || 0) * .5 * Math.abs(Math.sin(b.h - a.h));
    if (-z - opzij < a.W * .5 + straal + .42) return false;
    const begin = a.s - terug - a.L * .5 - .8;
    const duur = b.soort === 'fiets' ? 4.5 / Math.max(1.5, 4.5 - b.v) : 1;
    const eind = a.s + duur * (langs + (b.L || .72) * .5 + a.L + 2 - z / SCHUIN(a));
    const k = T.kr.find(p => p.s1 >= begin);
    if (begin < T.s[0] || eind > eindS(T) || (k && k.s0 < eind + 1)) return false;
    const e = k ? E[parseInt(k.van, 10)] : T.eind[1];
    if (!e || !e.auto || smal(e)) return false;
    const tijd = terug / 1.1 + (eind - begin) / 4 + 3;
    for (const o of alle) {
      if (o === a || o === b || !o.lijf.length) continue;
      const dx = o.x - a.x, dy = o.y - a.y, u = dx * c + dy * s;
      if (Math.abs(dy * c - dx * s) > 7 || u < begin - a.s - 4) continue;
      if (u < eind - a.s + 4 || (Math.cos(o.h - a.h) < -.35 && u < eind - a.s + tijd * o.v)) return false;
    }
    const r = a.W * .5 + 0.4;
    if (onderweg) {
      op(T, a.s - a.L * .5 - .3, q4);
      return !vast(q4[0], q4[1], r)[2];
    }
    let j = 0;
    for (let t = begin; t <= eind; t += 1) {
      op(T, t, q4);
      // Voeg alleen weer in op een recht stuk. Anders kan een voorwiel
      // in de berm komen terwijl de achteras nog naar rechts draait.
      const recht = terug ? .999 : t > a.s + langs ? .998 : .985;
      if (q4[2] * c + q4[3] * s < recht) return false;
      const x = q4[0] + q4[3] * z, y = q4[1] - q4[2] * z;
      let d2 = Infinity, m = j;
      const ver = t === begin ? e.n : Math.min(e.n, j + 4);
      for (let i = Math.max(0, j - 3); i < ver; i++) {
        const d = (e.x[i] - x) ** 2 + (e.y[i] - y) ** 2;
        if (d < d2) { m = i; d2 = d; }
      }
      j = m;
      const zij = (x - e.x[j]) * e.ty[j] - (y - e.y[j]) * e.tx[j];
      if (e.B[j] < 6 || Math.abs(zij) + r > e.B[j] * .5) return false;
      if (vast(x, y, r)[2] || vast((x + q4[0]) * .5, (y + q4[1]) * .5, r)[2]) return false;
      if (t < a.s && vast(q4[0], q4[1], r)[2]) return false;
      const groep = parkeervak.get(vakBij(x, y));
      if (groep) for (const o of groep) {
        const dx = o.x - (x + q4[0]) * .5, dy = o.y - (y + q4[1]) * .5;
        const cos = Math.abs(q4[2] * o.c + q4[3] * o.s), sin = Math.abs(q4[2] * o.s - q4[3] * o.c);
        if (Math.abs(dx * q4[2] + dy * q4[3]) < o.l * cos + o.w * sin + 1
          && Math.abs(dx * q4[3] - dy * q4[2]) < o.w * cos + o.l * sin + r - z * .5 + .35) return false;
      }
    }
    return true;
  };

  // ---------- rijden (auto's en fietsers)
  const KOP = new Map(); // knoop -> { wie: Set, van }
  const geefKnoop = (a, k) => { const h = KOP.get(k.node); if (h) { h.wie.delete(a.id); if (!h.wie.size) KOP.delete(k.node); } };
  const geefStuk = (a, r) => { if (r.e.slot) { r.e.slot.wie.delete(a.id); if (!r.e.slot.wie.size) r.e.slot = null; } };
  const laatLos = a => { for (const k of a.houdt) geefKnoop(a, k); for (const r of a.res) geefStuk(a, r); a.houdt.length = a.res.length = 0; };
  // smalle stukken: wie erin rijdt legt meteen alle smalle stukken erachter mee vast, anders staan twee auto's neus aan neus op elkaar te wachten
  const vrijVoor = (e, d, id) => !e.slot || e.slot.d === d || e.slot.wie.has(id);
  const keten = (a, k) => { const T = a.T, l = []; for (let i = T.kr.indexOf(k); i >= 0 && l.length < 8; i++) { if (i >= T.kr.length) { const v = !T.dood && volgende(T, 'auto'); if (!v) break; hang(T, v[0], v[1], 'auto'); if (i >= T.kr.length) break; } if (!smal(T.kr[i].e)) break; l.push(T.kr[i]); } return l; };
  const legVast = (a, e, d, tot) => { if (!e.slot) e.slot = { d, wie: new Set() }; e.slot.wie.add(a.id); const r = a.res.find(r => r.e === e); if (r) r.tot = Math.max(r.tot, tot); else a.res.push({ e, tot }); };
  const mag = (a, k) => { // mag deze bestuurder de kruising op?
    const h = KOP.get(k.node), druk = BUUR[k.node].length > 2;
    if (druk && h && !h.wie.has(a.id) && h.van !== k.van) return false;
    const l = a.soort === 'auto' ? keten(a, k) : [];
    if (l.some(q => !vrijVoor(q.e, q.d, a.id))) return false;
    if (druk) { if (h) h.wie.add(a.id); else KOP.set(k.node, { wie: new Set([a.id]), van: k.van }); }
    for (const q of l) legVast(a, q.e, q.d, q.s1 + Math.max(1, q.e.L - 8));
    a.houdt.push(k); return true;
  };
  // lang vastgelopen op een kruising: forceren, maar een smal stuk alleen als wie erop staat zelf ook op een kruising wacht (anders komt hij je tegemoet)
  const forceer = (a, k) => { KOP.delete(k.node); for (const q of keten(a, k)) if (q.e.slot && [...q.e.slot.wie].every(id => { const o = rijders.find(o => o.id === id); return !o || (o.wachtKr && o.stil > 5); })) q.e.slot = null; };
  const rijd = (a, dt) => {
    const T = a.T; let n = 0; while (!T.dood && eindS(T) - a.s < 55 && n++ < 4) { const v = volgende(T, a.soort); if (v) hang(T, v[0], v[1], a.soort); else T.dood = true; }
    if (a.terug > 0) {
      if (a.terugVoor && (a.terugVoor.v >= .5 || !a.terugVoor.lijf.length || !alle.includes(a.terugVoor)
        || !ruimteLinks(a, a.terugVoor, a.terugZij, a.terug, true))) {
        a.terug = 0; a.terugVoor = null;
      } else {
        const ds = Math.min(a.terug, dt * 1.1);
        a.terug -= ds; a.s -= ds; a.v = 0;
        if (!a.terug && a.terugVoor) { a.denk = 0; a.terugVoor = null; }
        zetRijder(a, dt); return;
      }
    }
    if (a.s - T.s[0] > 40) { let i = 0; while (T.s[i] < a.s - 20) i++; i = Math.max(0, i - 1); for (const k of ['x', 'y', 's', 'vm']) T[k].splice(0, i); T.kr = T.kr.filter(k => k.s1 > a.s - 20); }
    const [, e] = T.eind; let doel = Math.min(a.top, a.soort === 'auto' ? e.v * a.pit : a.top);
    // bochten en het eind van de weg
    for (let i = 0; i < T.s.length; i++) { const u = T.s[i] - a.s; if (u < -1) continue; if (u > 30) break; if (T.vm[i] < doel) doel = Math.min(doel, Math.sqrt(T.vm[i] * T.vm[i] + 3 * Math.max(0, u - a.L / 2))); }
    let stop = 1e9; if (T.dood) stop = eindS(T) - a.s - a.L / 2 - 1;
    // kruisingen
    let wachtKr = false; for (const k of T.kr) { if (k.los || k.s1 < a.s - a.L / 2) continue; const u = k.s0 - a.s - a.L / 2; if (u > a.v * a.v / 4 + 6) break; if (a.houdt.includes(k)) continue; if (u < -1.5) { k.los = true; continue; } if (!mag(a, k)) { if (a.stil > 14) forceer(a, k); stop = Math.min(stop, Math.max(0, u)); wachtKr = true; break; } }
    // de kruising is weer vrij als je eraf bent, een smal stuk pas als je erdoor bent
    for (let i = a.houdt.length - 1; i >= 0; i--) if (a.s - a.L / 2 > a.houdt[i].s1 + 1) { geefKnoop(a, a.houdt[i]); a.houdt.splice(i, 1); }
    for (let i = a.res.length - 1; i >= 0; i--) if (a.s - a.L / 2 > a.res[i].tot) { geefStuk(a, a.res[i]); a.res.splice(i, 1); }
    // wie staat er in de weg
    const ver = Math.min(34, a.v * a.v / 4 + (a.terugN ? 10 : 7)), [g, b, traag] = vooruit(a, a.uit, ver, a.uitDoel); if (traag) doel = Math.min(doel, 4);
    doel = Math.min(doel, kruisTempo(a, ver));
    a.blok = b;
    if (b) {
      const auto = a.soort === 'auto', mens = b.soort === 'speler' || b.soort === 'loper';
      const mee = b.soort === 'speelauto'
        ? Math.max(0, b.vx * Math.cos(a.h) + b.vy * Math.sin(a.h))
        : b.soort === 'speler' ? 0 : Math.max(0, Math.cos((b.h ?? a.h) - a.h)) * (b.v || 0);
      if (mens) {
        const m = b.soort === 'speler' && b.v < .5 ? (auto ? 3.4 : 1.8) : (auto ? 1.3 : .7);
        doel = Math.min(doel, g < m ? 0 : Math.sqrt(3.6 * (g - m)) + mee * .9);
      } else {
        const wachten = b.soort === 'speelauto' || b.soort === 'fiets' && b.stil > 6;
        const m = (auto ? 1.3 : .7) + (wachten ? (auto ? 2.1 : 1.1) * Math.max(0, 1 - b.v / 1.5) : 0);
        // Houd ook bij gelijke snelheid tijd tussen de bumpers. Tel niet de
        // hele remweg van de voorligger boven op de beschikbare afstand.
        const rem = 2.4, tijd = rem * 0.65;
        const volg = Math.sqrt(Math.max(0, tijd * tijd + mee * mee + 2 * rem * (g - m))) - tijd;
        doel = Math.min(doel, Math.max(0, volg));
      }
    }
    if (stop < 1e9) doel = Math.min(doel, stop < .4 ? 0 : Math.sqrt(3.6 * stop));
    // om een stilstaande speler of een langzame fietser heen, als er links plaats is en niets aankomt
    if (a.v > 2 && !b) a.terugN = 0;
    if (a.uitDoel && a.v > .2) for (let u = a.L / 2; u < a.L / 2 + 4; u += .9) { op(T, a.s + u, q4); const w = SCHUIN(a) * Math.max(0, u - a.L / 2), z = a.uit + klem(a.uitDoel - a.uit, -w, w); if (vast(q4[0] + q4[3] * z, q4[1] - q4[2] * z, a.W / 2 - .12)[2]) { a.uitDoel = 0; a.om = null; a.denk = 1.5; break; } } // onder het uitwijken blijven kijken: niet in een geparkeerde auto
    const tegen = b && b.blok === a && (b.soort === 'auto' || b.soort === 'fiets'); // neus aan neus
    {
      const stilVoor = b && b.soort === 'speelauto' && b.stil > 2.0 && a.soort === 'auto' && a.v <= 5.0 && g > 6.5;
      const hinder = b && g < 9 && (stilVoor || a.soort === 'auto' && b.soort === 'fiets' && b.v < 3 || (b.soort === 'speelauto' || b.soort === 'speler' || (b.soort === 'fiets' && b.stil > 6) || (a.soort === 'fiets' && b.soort === 'auto' && b.stil > 5) || b.soort === 'loper' || (tegen && (a.id > b.id || (a.soort === 'fiets' && b.soort === 'auto')))) && b.v < .5 && a.stil > 3); // ook neus aan neus: de fietser wijkt, anders wie het laatst kwam
      if (a.uitDoel && a.stil > 4 && a.uitT > 8) a.uitDoel = 0; // zo lukt het niet: opnieuw kijken
      if (hinder && !a.uitDoel && (a.denk -= dt) < 0) { a.denk = .7;
        const spelerVoor = b.soort === 'speelauto' || b.soort === 'speler';
        const opties = spelerVoor ? (a.soort === 'auto' ? [-1.7, -2.3, -2.6, -2.9] : [-1.1, -1.7, -2, -2.3])
          : (a.soort === 'auto' ? [.7, -1.1, 1.2, -1.7, -2.3, -2.9] : [.7, -1.1, 1.2, -1.7, 1.8, -2.3]);
        for (const z of opties) {
          if (!tegen && !ruimteLinks(a, b, z)) continue;
          let vrij = true; for (let u = a.L / 2; vrij && u < g + a.L + 10; u += a.soort === 'auto' ? 1.2 : .5) { op(T, a.s + u, q4); if (vast(q4[0] + q4[3] * z, q4[1] - q4[2] * z, a.W / 2)[2]) vrij = false; }
          if (vrij && z < 0) vrij = !alle.some(o => o !== a && o !== b && (o.soort === 'auto' || o.soort === 'speelauto') && o.v > .8 && Math.cos(o.h - a.h) < -.5 && Math.hypot(o.x - a.x, o.y - a.y) < 38);
          if (vrij && vooruit(a, a.soort === 'fiets' && a.stil > 3 ? z : a.uit, g + 7, z)[0] > g + (a.soort === 'fiets' ? 1.5 : 3.5)) { a.uitDoel = z; a.uitT = 0; a.om = b; break; } }
        // geen ruimte om te draaien (te dicht erop, of tegenover een ander): een paar meter achteruit, als daar niemand is
        if (!a.uitDoel && a.soort === 'auto' && a.stil > 5 && g < 5 && !a.terugN && spelerVoor) {
          const lang = 7.6 - g;
          for (const z of opties) if (ruimteLinks(a, b, z, lang)) {
            a.terug = lang; a.terugN = 1; a.terugVoor = b; a.terugZij = z; break;
          }
        }
        if (!a.uitDoel && a.soort === 'auto' && a.stil > 5 && g < 5 && (a.terugN || 0) < 2 && tegen) { const lang = 6 - g; let vrij = a.s - lang - a.L / 2 > T.s[0]; for (let u = a.L / 2 + .3; vrij && u < a.L / 2 + lang + 1.2; u += .6) { op(T, a.s - u, q4); const x = q4[0] + q4[3] * a.uit, y = q4[1] - q4[2] * a.uit; if (alle.some(o => o !== a && o.lijf.some(c => Math.hypot(c[0] - x, c[1] - y) < a.W / 2 + c[2] + .2))) vrij = false; } if (vrij) { a.terug = lang; a.terugN = (a.terugN || 0) + 1; } } }
      if (a.uitDoel) { a.uitT += dt; // weer terug als wie in de weg stond ruim achter je is
        const o = a.om, weg = !o || !o.lijf.length || !alle.includes(o);
        const langs = weg ? 0 : (o.x - a.x) * Math.cos(a.h) + (o.y - a.y) * Math.sin(a.h);
        const lengte = (a.L + (o?.L || .8)) * .5;
        const voorbij = weg || langs < -lengte - .8 || Math.hypot(o.x - a.x, o.y - a.y) > 30;
        // Wanneer de speler weer optrekt, laat hem dan voor en voeg achter
        // hem in zodra daar ruimte is. Blijf niet op de andere weghelft.
        const voor = !weg && o.soort === 'speelauto' && langs > -lengte && o.v > .5
          && o.vx * Math.cos(a.h) + o.vy * Math.sin(a.h) > .5;
        if ((voorbij && a.uitT > 1.5) || (voor && langs > lengte + Math.max(2, a.v * .65))) {
          a.uitDoel = 0; a.om = null;
        } else if (voor) doel = Math.min(doel, Math.max(.4, Math.min(3, o.v - .7)));
        // De stilstaande fietser zet zijn fiets eerst naast de rijlijn. Zo
        // trekt hij niet telkens op zodra een paar centimeter vrijkomt.
        else if (!voorbij && a.soort === 'fiets' && a.v === 0 && a.stil > 2
          && Math.abs(a.uit - a.uitDoel) > .05) doel = 0;
        else if (Math.abs(a.uit - a.uitDoel) > .4) doel = Math.min(doel, 3);
        else if (!voorbij) doel = Math.min(doel, 4.5);
      }
    }
    a.v += klem(doel - a.v, -7 * dt, (a.soort === 'auto' ? 1.9 : 1.1) * dt); if (a.v < .05 && doel < .05) a.v = 0;
    let ds = a.v * dt; const vrij = Math.min(b ? g - .35 : 1e9, stop); if (ds > vrij) { ds = Math.max(0, vrij); a.v = Math.min(a.v, ds / Math.max(dt, .001)); }
    a.s += ds; a.weg_ += ds;
    if (ds > 1e-4) { const w = SCHUIN(a) * ds, du = klem(a.uitDoel - a.uit, -w, w); a.uit += du; a.helling += (du / ds - a.helling) * Math.min(1, ds * 1.5); } // alleen al rijdend van baan
    else if (a.soort === 'fiets' && a.stil > 2) a.uit += klem(a.uitDoel - a.uit, -dt * .5, dt * .5); // stilstaand: met de fiets aan de hand opzij
    a.stil = a.v < .15 ? a.stil + dt : 0; a.wachtKr = wachtKr;
    zetRijder(a, dt);
  };
  // Een band steunt op zijn omtrek. Als hij precies boven een diepe
  // naad komt, zoek dan het raakpunt vóór en achter de wielas.
  const bandPeil=(x,y,c,s,z)=>{
    const u=hoogte(x-c*.56,y-s*.56),w=hoogte(x+c*.56,y+s*.56);
    if(u===null||w===null)return z;
    let laag=z;
    const grens=Math.min(u,w)-.26;
    // De band kan de rand al raken vóór de as de kier passeert.
    for(let i=1;i<=4&&laag>grens;i++){
      const d=i*.066;
      laag=Math.min(laag,hoogte(x-c*d,y-s*d)??z,hoogte(x+c*d,y+s*d)??z);
    }
    if(laag>grens)return z;
    let hoog=z;
    for(let i=1;i<=16;i++){
      const d=i*.02,r=.326-Math.sqrt(.326*.326-d*d);
      const h=hoogte(x+c*d,y+s*d),g=hoogte(x-c*d,y-s*d);
      if(h!==null)hoog=Math.max(hoog,h-r);
      if(g!==null)hoog=Math.max(hoog,g-r);
    }
    return hoog;
  };
  const fietsHoogte=(a,dt,x0,y0,x1,y1,half)=>{
    let z0=hoogte(x0,y0),z1=hoogte(x1,y1);
    if(z0===null||z1===null)return;
    const l=2*half;
    // Bij hervatten wordt de definitieve positie in geleidelijk bepaald.
    if(a.hervat&&!a.hervat.rand&&Math.abs(z1-z0)>.55){
      a.hervat.rand=true;return;
    }
    if(Math.abs(z1-z0)>.258||a.weg_<a.naadTot||a.hervat?.rand){
      const c=(x1-x0)/l,s=(y1-y0)/l;
      const p=bandPeil(x0,y0,c,s,z0),q=bandPeil(x1,y1,c,s,z1);
      // Houd de achterband ook boven de naad als het voorwiel al
      // op het vlakke deel is aangekomen.
      if(q>z1+.004)a.naadTot=a.weg_+1.65;
      z0=p;z1=q;
      // Tijdens de eerste omwenteling na het opstappen kan de
      // achterband een bredere kier treffen. Laat de as daar geleidelijk
      // zakken. Opwaarts blijft het raakpunt direct leidend.
      if(a.hervat?.rand&&dt&&Number.isFinite(a.Y)&&Number.isFinite(a.p)){
        const d=(.48+.65*a.v)*dt,h=Math.tan(a.p)*half;
        z0=Math.max(z0,a.Y-h-d);z1=Math.max(z1,a.Y+h-d);
      }
    }
    a.Y=(z0+z1)/2;a.p=Math.atan2(z1-z0,l);
  };
  const zetRijder = (a, dt) => {
    const half = Math.max(.6, a.L * .31), u1 = a.uit + a.helling * half, u0 = a.uit - a.helling * half; op(a.T, a.s + half, q4); const x1 = q4[0] + q4[3] * u1, y1 = q4[1] - q4[2] * u1; op(a.T, a.s - half, q4); const x0 = q4[0] + q4[3] * u0, y0 = q4[1] - q4[2] * u0;
    a.x = (x0 + x1) / 2; a.y = (y0 + y1) / 2; const h = Math.atan2(y1 - y0, x1 - x0); a.h = dt ? a.h + hoek(h - a.h) * Math.min(1, dt * 14) : h;
    if (a.soort === 'fiets') {
      if (!a.hervat?.rand) fietsHoogte(a,dt,x0,y0,x1,y1,half);
    } else {
      const h1 = hoogte(x1, y1), h0 = hoogte(x0, y0); if (h1 !== null && h0 !== null) { a.Y = (h0 + h1) / 2; a.p = Math.atan2(h1 - h0, 2 * half); }
    }
    lijfAuto(a);
  };

  // ---------- lopen
  const keerOm = a => { // rechtsomkeert: hetzelfde stuk stoep terug
    let deel = a.T.delen[0]; for (const q of a.T.delen) if (q.s0 <= a.s + .5) deel = q;
    const T = nieuwSpoor(); hang(T, deel.e, -deel.d, 'loper', deel.kant); let beste = 1e9, s = 0, zij = 0;
    for (let i = 1; i < T.x.length; i++) { const ax = T.x[i - 1], ay = T.y[i - 1], bx = T.x[i] - ax, by = T.y[i] - ay, l = Math.hypot(bx, by) || 1, t = klem(((a.x - ax) * bx + (a.y - ay) * by) / (l * l), 0, 1), D = Math.hypot(ax + bx * t - a.x, ay + by * t - a.y); if (D < beste) { beste = D; s = T.s[i - 1] + l * t; zij = ((a.x - ax) * by - (a.y - ay) * bx) / l; } }
    if (beste > 2.5) return false; a.T = T; a.s = s; a.kant = deel.kant; a.uit = a.wijk = klem(zij, -1.7, 1.7); a.wijkT = .5; a.stil = 0; a.spijt = (a.spijt || 0) + 1; return true;
  };
  // Een brede oversteek kan langer duren dan de gebruikelijke twee seconden.
  // Kijk ook waar de rijdende speler dan is, inclusief achteruitrijden.
  const tijdOmOverTeSteken = (a, k) => {
    const tijd = (k.s1 - a.s) / a.top;
    op(a.T, k.s1, q4);
    const vx = (q4[0] - a.x) / tijd, vy = (q4[1] - a.y) / tijd;
    for (const o of SPEELAUTOS) {
      if (o.v < .5) continue;
      const dx = a.x - o.x, dy = a.y - o.y, u = vx - o.vx, v = vy - o.vy;
      const t = klem(-(dx * u + dy * v) / (u * u + v * v || 1), 0, tijd);
      const x = dx + u * t, y = dy + v * t, c = Math.cos(o.h), s = Math.sin(o.h);
      if (Math.abs(x * c + y * s) < o.L * .5 + .6 && Math.abs(y * c - x * s) < o.W * .5 + .65) return false;
    }
    return true;
  };
  const loop = (a, dt) => {
    let T = a.T;
    if (eindS(T) - a.s < 6) { const v = volgendeLoop(T); if (v) { hang(T, v[0], v[1], 'loper', v[2]); a.kant = v[2]; a.keer = 0; } else if (!a.keer) { const [, e, d] = T.eind; a.keer = 1; hang(T, e, -d, 'loper', a.kant); } }
    if (a.s - T.s[0] > 20) { let i = 0; while (T.s[i] < a.s - 8) i++; i = Math.max(0, i - 1); for (const k of ['x', 'y', 's', 'vm']) T[k].splice(0, i); T.kr = T.kr.filter(k => k.s1 > a.s - 8); }
    let doel = a.top;
    // oversteken: eerst kijken
    const k = T.kr.find(k => k.s1 > a.s); if (k && k.s0 - a.s < .8 && k.s0 - a.s > -.2 && k.s1 - k.s0 > 3.5) { op(T, (k.s0 + k.s1) / 2, q4); const mx = q4[0], my = q4[1]; if (!tijdOmOverTeSteken(a, k) || alle.some(o => (o.soort === 'auto' || o.soort === 'speelauto' || o.soort === 'fiets') && o.v > 1 && Math.hypot(o.x - mx, o.y - my) < 6 + o.v * 2 && Math.cos(o.h) * (mx - o.x) + Math.sin(o.h) * (my - o.y) > 0)) doel = 0; }
    // iemand of iets voor je: eromheen (bij voorkeur rechts), anders even wachten
    let voor = null, vu = 9, vw = 0, vr = 0; const ch = Math.cos(a.h), sh = Math.sin(a.h); if (doel) for (const o of alle) { if (o === a || Math.abs(o.x - a.x) > 6 || Math.abs(o.y - a.y) > 6) continue; for (const c of o.lijf) { const dx = c[0] - a.x, dy = c[1] - a.y, u = dx * ch + dy * sh, w = dx * sh - dy * ch; if (u > 0 && u < vu && u < 1.3 + c[2] && Math.abs(w) < c[2] + .28) { voor = o; vu = u; vw = w; vr = c[2]; } } }
    if (voor) {
      const rechts = a.uit + vw + vr + .42, links = a.uit + vw - vr - .42, keus = Math.abs(rechts) <= Math.abs(links) + .15 ? [rechts, links] : [links, rechts];
      const kan = z => { if (Math.abs(z) > 1.7) return false; for (let s = .3; s < vu + 1.1; s += .35) { const o = klem(z - a.uit, -s * .7, s * .7); if (vast(a.x + ch * s + sh * o, a.y + sh * s - ch * o, .24)[2]) return false; } return true; };
      if ((a.denk -= dt) < 0) { a.denk = .6; const z = keus.find(kan); if (z !== undefined) { a.wijk = z; a.wijkT = 2.4; a.kanNiet = false; } else a.kanNiet = true; }
      doel = a.kanNiet || vu < vr + .5 ? 0 : doel * .7;
    }
    if (a.wijk && (a.wijkT -= dt) < 0 && !voor) a.wijk = 0;
    a.uit += klem(a.wijk - a.uit, -dt * .7, dt * .7);
    a.v += klem(doel - a.v, -4 * dt, 1.5 * dt); if (a.v < .06 && !doel) a.v = 0;
    a.s = Math.min(a.s + a.v * dt, eindS(T)); a.weg_ += a.v * dt; a.stil = a.v < .1 ? a.stil + dt : 0;
    if ((a.stil > 6 && voor && !(voor.soort === 'loper' && voor.id > a.id)) || (a.stil > 3 && eindS(T) - a.s < .3)) keerOm(a); // ook aan het eind van de stoep blijft niemand staan
    zetLoper(a, dt);
  };
  const zetLoper = (a, dt) => {
    op(a.T, a.s + .5, q4); const x1 = q4[0], y1 = q4[1]; op(a.T, a.s - .4, q4); const x0 = q4[0], y0 = q4[1], h = Math.atan2(y1 - y0, x1 - x0);
    a.h = dt ? a.h + hoek(h - a.h) * Math.min(1, dt * 6) : h; op(a.T, a.s, q4); a.x = q4[0] + Math.sin(a.h) * a.uit; a.y = q4[1] - Math.cos(a.h) * a.uit;
    const g = hoogte(a.x, a.y); if (g !== null) a.Y = a.Y === undefined || !dt ? g : a.Y + (g - a.Y) * Math.min(1, dt * 12);
    a.lijf.length = 0; a.lijf.push([a.x, a.y, .25]);
  };

  // ---------- erbij en eraf
  const maak = (soort, e, d, kant) => {
    const T = nieuwSpoor(); if (profiel(e, d, soort, kant).dicht) return null; hang(T, e, d, soort, kant); const L = eindS(T); if (L < 1) return null;
    const a = { soort, T, s: 0, v: 0, uit: 0, uitDoel: 0, uitT: 0, denk: 0, stil: 0, helling: 0, terug: 0, res: [], weg_: Math.random() * 40, id: ++nr, lijf: [], houdt: [], h: 0, p: 0, x: 0, y: 0, Y: undefined, kant, wijk: 0 };
    return a;
  };
  const afstandOog = a => Math.hypot(a.x - oog.x, a.y - oog.y);
  const haalWeg = (lijst, i) => { const a = lijst[i]; botsing.vergeet(a); laatLos(a); if (a.slot) { a.slot.weg = true; vrijeSlots.push(a.slot); } lijst.splice(i, 1); };
  // stukken in de buurt, gewogen naar lengte en drukte
  let buurt = { x: 1e9, y: 0, l: [], druk: 1 };
  const inBuurt = (x, y) => { if (Math.hypot(x - buurt.x, y - buurt.y) < 25) return buurt; const l = []; let som = 0, lang = 0; for (const e of E) { let m = 1e9, nabij = 0; for (let k = 0; k < e.n; k += 4) { const d = Math.hypot(e.x[k] - x, e.y[k] - y); if (d < m) m = d; if (d < 90) nabij += 6; } if (nabij && e.auto) { som += e.druk * nabij; lang += nabij; } if (m < 190) l.push([e, m]); } return buurt = { x, y, l, druk: lang ? som / lang : .6 }; };
  const probeer = (soort, S, ver, vers) => {
    const kand = inBuurt(S.x, S.y).l.filter(([e, m]) => m < ver && (soort === 'loper' || e.auto)); if (!kand.length) return false;
    let w = 0; for (const q of kand) w += q[0].druk * Math.min(q[0].L, 120); w *= Math.random(); let i = 0; while (i < kand.length - 1 && (w -= kand[i][0].druk * Math.min(kand[i][0].L, 120)) > 0) i++;
    const e = kand[i][0], k = (Math.random() * e.n) | 0, x = e.x[k], y = e.y[k], D = Math.hypot(x - S.x, y - S.y);
    if (D > ver || D < (vers ? 14 : 28) || (!vers && zichtbaar(x, y, 4))) return false;
    // meestal onze kant op, anders komt er nooit iemand langs
    let d = (S.x - x) * e.tx[k] + (S.y - y) * e.ty[k] > 0 ? 1 : -1; if (Math.random() < .3) d = -d;
    const kant = soort === 'loper' ? (e.echt[0] !== e.echt[1] && Math.random() < .85 ? (e.echt[0] ? 1 : -1) : Math.random() < .5 ? 1 : -1) : 0;
    const a = maak(soort, e, d, kant); if (!a) return false;
    const sEdge = d > 0 ? e.L * k / (e.n - 1) : e.L * (1 - k / (e.n - 1)); a.s = klem(sEdge - Math.min(e.L * .4, 4.5), 0, eindS(a.T));
    if (soort === 'auto') {
      // een vrij voertuig uit de voorraad; de trekker maar af en toe
      const trek = Math.random() < .09 && !rijders.some(r => r.slot && r.slot.t === 'trekker'), l = vrijeSlots.filter(s => trek ? s.t === 'trekker' : s.t !== 'trekker'); if (!l.length) return false;
      const sl = kies(l); a.slot = sl; sl.v[3] = 0; a.L = sl.L; a.W = sl.W; a.top = sl.t === 'trekker' ? 6 : 16; a.pit = .86 + Math.random() * .2; if (sl.t !== 'trekker') { KW.set(kies(VERKEER.KLEUR)).toArray(sl.k); if (sl.t === 'bus' && Math.random() < .5) KW.set('#e4e4e0').toArray(sl.k); }
      a.mens = uiterlijk(); a.bij = Math.random() < .22 ? uiterlijk() : null;
    } else if (soort === 'fiets') { a.L = 1.8; a.W = .62; a.top = 3.8 + Math.random() * 2; a.pit = 1; a.mens = uiterlijk(); a.frame = lin(kies(['#15181a', '#1d2d25', '#232a45', '#5b1f1d', '#6f7577', '#a8a49a', '#15181a'])); }
    else { a.top = 1.05 + Math.random() * .5; a.mens = uiterlijk(); }
    soort === 'loper' ? zetLoper(a, 0) : zetRijder(a, 0);
    if (Math.hypot(a.x - S.x, a.y - S.y) < (vers ? 10 : 22) || (!vers && zichtbaar(a.x, a.y, (a.L || 1) / 2 + 1))) return false;
    for (const b of alle) if (b !== a) for (const c of b.lijf) if (Math.hypot(c[0] - a.x, c[1] - a.y) < c[2] + (a.L || .8) / 2 + 1.2) return false;
    if (soort !== 'loper') for (const o of rijders) if (Math.hypot(o.x - a.x, o.y - a.y) < 9) return false;
    let smalle = [];
    if (soort === 'auto' && smal(e)) { if (!vrijVoor(e, d, a.id)) return false; const v = volgende(a.T, 'auto'); if (v) hang(a.T, v[0], v[1], 'auto'); smalle = a.T.kr.length ? keten(a, a.T.kr[0]) : []; if (smalle.some(q => !vrijVoor(q.e, q.d, a.id))) return false; }
    a.v = soort === 'loper' ? a.top : Math.min(a.top, 6);
    if (soort === 'auto' && smal(e)) { legVast(a, e, d, a.T.s[0] + Math.max(1, e.L - 8)); for (const q of smalle) legVast(a, q.e, q.d, q.s1 + Math.max(1, q.e.L - 8)); }
    if (soort === 'auto') { const sl = a.slot; vrijeSlots.splice(vrijeSlots.indexOf(sl), 1); sl.weg = false; rijders.push(a); } else if (soort === 'fiets') rijders.push(a); else lopers.push(a);
    // Vermijd identieke gezichten vlak naast elkaar.
    const bezet = new Set(alle.filter(b => b !== a && b.mens && (a.x-b.x)**2+(a.y-b.y)**2 < 32*32).map(b => b.mens.model));
    for (let i=0; i<10 && bezet.has(a.mens.model); i++) a.mens.model=(a.mens.model+3)%10;
    if (a.bij?.model === a.mens.model) a.bij.model=(a.mens.model+5)%10;
    alle.push(a); return true;
  };

  // ---------- tekenen van mensen en fietsen
  const bewoners = typeof DORPSBEWONERS === 'undefined' ? null :
    await DORPSBEWONERS.bouw(K).catch(e => { console.warn('Bewoners gebruiken het eenvoudige model', e); return null; });
  const mat = VERKEER_MENS.materialen(THREE);
  const troep = (g, m, n, schaduw, eigen) => { if (eigen) for (const [naam, z] of eigen) g.setAttribute(naam, new THREE.InstancedBufferAttribute(new Float32Array(n * z), z).setUsage(THREE.DynamicDrawUsage)); const q = new THREE.InstancedMesh(g, m, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.count = 0; q.visible = false; q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = schaduw; q.receiveShadow = true; scene.add(q); return q; };
  const EIGEN = [['iA', 4], ['iJas', 3], ['iBroek', 3], ['iHuid', 3], ['iHaar', 3]];
  const dichtbij = troep(VERKEER_MENS.geo(THREE, true), mat.kleur, mobiel ? 10 : 30, !mobiel, EIGEN); dichtbij.customDepthMaterial = mat.diep; dichtbij.name = 'mensen';
  await adem();
  const verweg = troep(VERKEER_MENS.geo(THREE, false), mat.kleur, mobiel ? 20 : 45, false, EIGEN); verweg.name = 'mensen ver';
  // Eén instanced mesh per groep, ook met draaiende wielen en pedalen. Dezelfde
  // functie vervormt de dieptekaart. De trapas legt 4,60 m af per omwenteling.
  function fietsMateriaal(diep){
    const m=diep?new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}):
      new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.1});
    m.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        attribute float fiDeel;
        attribute vec4 iV;
        attribute vec4 aS;
        varying vec4 fiS;
        varying float fiL;
        mat2 fiRot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
        void fiPlaats(inout vec3 p,inout vec3 n){
          fiS=aS;fiL=iV.z;
          if(fiDeel<.5)return;
          if(fiDeel<2.5) {
            vec2 naaf=vec2(fiDeel<1.5?.56:-.56,.345);
            mat2 r=fiRot(-iV.x/.345);
            p.xy=naaf+r*(p.xy-naaf);n.xy=r*n.xy;
          } else {
            float a=iV.y;
            vec2 asP=vec2(-.06,.30);
            if(fiDeel<3.5) {
              mat2 r=fiRot(-a);
              p.xy=asP+r*(p.xy-asP); n.xy=r*n.xy;
            } else {
              float f=a+(fiDeel>4.5?3.14159265:0.);
              mat2 r=fiRot(-.14-.21*sin(f));
              vec2 v=vec2(fiDeel<4.5?.16:-.16,0.);
              p.xy=asP+fiRot(-a)*v+r*(p.xy-asP-v);
              n.xy=r*n.xy;
            }
          }
        }`);
      const positie='vec3 fiP=position,fiN=normal;fiPlaats(fiP,fiN);';
      if(diep)s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',positie+'vec3 transformed=fiP;');
      else{
        s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',positie+'vec3 objectNormal=fiN;')
          .replace('#include <begin_vertex>','vec3 transformed=fiP;')
          .replace('#include <color_vertex>','vColor=color*mix(vec3(1.),instanceColor,aS.x);');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 fiS;varying float fiL;')
          .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(fiS.y,.31,fiS.x);')
          .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(fiS.z,.34,fiS.x);')
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
           totalEmissiveRadiance+=fiL*(fiS.w>.75?vec3(1.6,.035,.012):fiS.w>.28?vec3(2.4,2.1,1.8):vec3(0.));`);
      }
    };
    m.customProgramCacheKey=()=>diep?'fiets_diep2':'fiets_kleur2';
    return m;
  }
  function wielStand(a,i){
    const d=a.weg_,f=a.val;
    const uitrollend=f?Math.min(3.2,f.ritV*.46)*(1-Math.exp(-f.duur*2.7)):0;
    fietsG.attributes.iV.setXYZW(i,(d+uitrollend)%(Math.PI*.69),
      ((f?.ritWeg??d)/4.6%1)*Math.PI*2,nacht,0);
  }
  const fietsG = LEVEN_VORM.fiets(THREE, !mobiel, true); fietsG.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array((mobiel ? 6 : 10) * 4), 4));
  const fietsen = troep(fietsG, fietsMateriaal(false), mobiel ? 6 : 10, true); fietsen.customDepthMaterial=fietsMateriaal(true); fietsen.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((mobiel ? 6 : 10) * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage); fietsen.name = 'fietsen';
  // zachte vlek onder de voeten en wielen
  const vlekC = document.createElement('canvas'); vlekC.width = vlekC.height = 64; { const g = vlekC.getContext('2d'), v = g.createRadialGradient(32, 32, 2, 32, 32, 31); v.addColorStop(0, 'rgba(0,0,0,.55)'); v.addColorStop(.55, 'rgba(0,0,0,.28)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); }
  const vlekken = troep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(vlekC), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), mobiel ? 30 : 70, false); vlekken.receiveShadow = false; vlekken.renderOrder = 1;
  const zet = (q, m, iA) => { const i = q.count; if (i >= q.instanceMatrix.count) return false; q.instanceMatrix.array.set(MW.elements, i * 16); const A = q.geometry.attributes; A.iA.array.set(iA, i * 4); A.iJas.array.set(m.c[0], i * 3); A.iBroek.array.set(m.c[1], i * 3); A.iHuid.array.set(m.c[2], i * 3); A.iHaar.array.set(m.c[3], i * 3); q.count++; return true; };
  const vlek = (x, y, z, h, l, b) => { const i = vlekken.count; if (i >= vlekken.instanceMatrix.count) return; EW.set(0, h, 0); QW.setFromEuler(EW); MW.compose(VP.set(x - 400, z + .015, 1150 - y), QW, VS.set(l, 1, b)); MW.toArray(vlekken.instanceMatrix.array, i * 16); vlekken.count++; };
  const inBeeld = (x, y) => { const X = x - oog.x, Y = y - oog.y, d = Math.hypot(X, Y); return d < 8 || oog.hoog || (X * oog.dx + Y * oog.dy) / d > Math.cos(Math.min(3.1, oog.hoek + .25)) - 3 / d ? d : -1; };
  const IA = [0, 0, 0, 0], NABIJ = mobiel ? 16 : 38, VER = mobiel ? 100 : 180;
  const persoon = (a, m, d, x, y, z, h, p, fase, zwaai, houding) => { IA[3] = .24 * Math.sin(tijd*1.15+m.maat*140) * Math.sin(tijd*.53+m.maat*70); IA[0] = fase; IA[1] = zwaai; IA[2] = houding; EW.set(0, h, p); QW.setFromEuler(EW); MW.compose(VP.set(x - 400, z, 1150 - y), QW, VS.setScalar(a.soort === 'fiets' ? 1 : m.maat));
    if (bewoners?.plaats(a, m, d, MW, tijd, IA[3])) return;
    if (d < NABIJ && zet(dichtbij, m, IA)) return; zet(verweg, m, IA); };
  // bestuurder: op de stoel in de auto (dezelfde maten als het interieur in mod_leven.js)
  // De korte en de lange zithouding hebben verschillende ooghoogtes.
  // Reserveer boven elk kapsel ruimte tot de binnenkant van het dak.
  const kruin = [.795, .782, .796, .813, .800, .892, .953, .916, .881, .901];
  const zitmaten = {};
  for (const [type, t] of Object.entries(LEVEN_AUTO.TYPE)) {
    const basis = .53 + (t.hef || 0) + (t.bus ? .11 : 0), vrij = t.H - .108;
    zitmaten[type] = kruin.map((h, i) => {
      const schaal = Math.min(.94, (vrij - basis + .035) / h);
      const laag = i < 5, y = Math.min(basis + (laag ? .143 : .072), vrij - h * schaal);
      return [t.ramen[0][1] + .38, y, -.37, schaal, laag ? .02 : .08, laag ? -.084 : .012];
    });
  }
  const cabine = [-.82, 1.34, 0, .94, 0, 0];
  const zitplek = (t, m) => t === 'trekker' ? cabine : zitmaten[t][m?.model ?? 0];
  const inzittende = (a, m, plek, d) => {
    const bijrijder = m === a.bij, s = plek[3];
    EW.set(a.inslag?.rol || 0, a.h, a.p); QW.setFromEuler(EW);
    MW.compose(VP.set(a.x - 400, a.Y, 1150 - a.y), QW, VS.set(1, 1, 1));
    MT.makeTranslation(plek[0], plek[1], bijrijder ? -plek[2] : plek[2]); MW.multiply(MT);
    MT.makeScale(s, s, s); MW.multiply(MT);
    IA[3] = 0; IA[0] = 0; IA[1] = 0; IA[2] = 2;
    if (bewoners?.plaats(a, m, d, MW, tijd, 0, bijrijder)) return;
    // De eenvoudige figuur heeft een andere romp. Houd de ogen bij de wissel op gelijke hoogte.
    MT.makeTranslation(plek[4], plek[5], 0); MW.multiply(MT);
    zet(d < NABIJ ? dichtbij : verweg, m, IA);
  };
  // Drie nabije lichtbundels, gedeeld door alle materialen. Geen extra tekenronde.
  const lichtAutos = [];
  function dimlicht() {
    if (typeof LUCHT === 'undefined' || !LUCHT.U.luAuto) return;
    const bundels = LUCHT.U.luAuto.value;
    lichtAutos.length = 0;
    if (nacht > 0) for (const a of rijders) if (a.slot && a.Y !== undefined) {
      a.lampAf = (a.x-oog.x)**2 + (a.y-oog.y)**2;
      if (a.lampAf < 85**2) lichtAutos.push(a);
    }
    lichtAutos.sort((a,b) => a.lampAf-b.lampAf);
    const aantal = Math.min(lichtAutos.length, mobiel ? 1 : 3);
    LUCHT.U.luAantal.value = aantal;
    for (let i=0;i<aantal;i++) {
      const a = lichtAutos[i], x = Math.cos(a.h), z = -Math.sin(a.h), neus = a.L*.49;
      bundels[2*i].set(a.x-400+x*neus,a.Y+.67+neus*Math.sin(a.p),1150-a.y+z*neus,1-a.lampAf/7225);
      bundels[2*i+1].set(x,Math.sin(a.p),z,a.W*.34);
    }
  }
  // Na een aanrijding blijven we bij dezelfde verkeersdeelnemer en hetzelfde spoor.
  // Zoek de dichtstbijzijnde positie, met de werkelijke uitwijking naast het spoor.
  function terugOpWeg(a) {
    const T=a.T;
    if(!T || T.x.length<2)return false;
    let beste=Infinity,s=0,uit=0,h=0;
    for(let i=1;i<T.x.length;i++) {
      const dx=T.x[i]-T.x[i-1],dy=T.y[i]-T.y[i-1],l=Math.hypot(dx,dy);
      if(l<1e-5)continue;
      const x=a.x-T.x[i-1],y=a.y-T.y[i-1];
      const u=klem((x*dx+y*dy)/(l*l),0,1);
      const d=(x-u*dx)**2+(y-u*dy)**2;
      if(d<beste) {
        beste=d;s=T.s[i-1]+u*(T.s[i]-T.s[i-1]);
        uit=(x*dy-y*dx)/l;h=Math.atan2(dy,dx);
      }
    }
    const auto=a.soort==='auto';
    if(auto&&(beste>5.3**2||Math.abs(hoek(a.h-h))>1.17)){
      // Geen draai op de plek of sprong door een muur bij een zware klap.
      a.stil=25;return false;
    }
    if(!Number.isFinite(beste))return false;
    a.uit=uit;a.s=s;a.wijk=0;a.wijkT=0;a.uitDoel=0;a.helling=0;
    a.stil=0;a.v=0;a.wachtKr=false;a.terug=0;a.om=null;
    a.hervat={x:a.x,y:a.y,h:a.h,f:0};
    return true;
  }
  function geleidelijk(a,dt){
    const u=a.hervat;
    if(!u)return;
    const d=Math.hypot(a.x-u.x,a.y-u.y);
    const f=Math.min(1,dt*Math.max(1.05,a.v+.35)/Math.max(.0001,d));
    a.x=u.x+=(a.x-u.x)*f;
    a.y=u.y+=(a.y-u.y)*f;
    a.h=u.h+=klem(hoek(a.h-u.h),-dt*1.65,dt*1.65);
    const g=hoogte(a.x,a.y);
    if(a.soort==='fiets'&&(u.rand||g!==null&&Math.abs(g-a.Y)>.26)){
      u.rand=true;
      const c=Math.cos(a.h)*.6,s=Math.sin(a.h)*.6;
      fietsHoogte(a,dt,a.x-c,a.y-s,a.x+c,a.y+s,.6);
    }else if(g!==null)a.Y=g;
    if(a.soort==='loper'){a.lijf.length=0; a.lijf.push([a.x,a.y,.25]);}
    else lijfAuto(a);
    if(f>=1&&(u.f+=dt)>1.3)a.hervat=null;
  }
  function opstaan(a,dt) {
    if(!a.val.stap(dt))return;
    if(terugOpWeg(a))a.val=null;
    else a.stil=25;
  }
  const val = VERKEER_VAL.bouw(K,bewoners,vast0);
  const botsing = VERKEER_BOTS.bouw(K,{rijders,lopers,laatLos,vast0,lijfAuto,
    omvallen:val.start,terugOpWeg});

  function naVal(a,d) {
    const v=a.val,frame=v.frame;
    if(frame&&fietsen.count<fietsen.instanceMatrix.count) {
      const i=fietsen.count++;
      frame.mat.toArray(fietsen.instanceMatrix.array,i*16);
      fietsen.instanceColor.array.set(a.frame,i*3);
      wielStand(a,i);
      const x=frame.mat.elements[12]+400,y=1150-frame.mat.elements[14];
      vlek(x,y,hoogte(x,y)??a.Y,Math.atan2(-frame.mat.elements[2],frame.mat.elements[0]),2,1.08);
    }
    if(!bewoners?.plaats(a,a.mens,d,v.mat,tijd,0)) {
      MW.copy(v.mat);IA[0]=IA[1]=IA[3]=0;IA[2]=3;zet(dichtbij,a.mens,IA);
    }
    if(d<80) {
      const p=v.lijf?.p;
      if(v.los&&p) {
        const h=Math.atan2(p[0].z-p[5].z,p[5].x-p[0].x);
        vlek(a.x,a.y,a.Y,h,1.96,.79);
      } else vlek(a.x,a.y,a.Y,a.h,.78,.62);
    }
  }
  const nabijVolgorde = [], verkeerLijsten = [lopers, rijders], opAfstand = (a,b) => a.afstand - b.afstand;
  const teken = () => {
    dimlicht(); bewoners?.begin();
    dichtbij.count = verweg.count = fietsen.count = vlekken.count = 0;
    nabijVolgorde.length = 0;
    for (const lijst of verkeerLijsten) for (const a of lijst) {
      const d = a.val ? Math.hypot(a.x-oog.x,a.y-oog.y) : inBeeld(a.x, a.y);
      if (d >= 0 && d < VER) { a.afstand = d; nabijVolgorde.push(a); }
    }
    nabijVolgorde.sort(opAfstand);
    for (const a of nabijVolgorde) {
      const d = a.afstand;
      if (a.Y === undefined) continue;
      if (a.val) { naVal(a,d); continue; }
      if (a.soort === 'loper') { persoon(a, a.mens, d, a.x, a.y, a.Y, a.h, 0, (a.weg_ / (1.42 * a.mens.maat)) % 1, Math.min(1, a.v / 1.3), a.v < .2 ? 3 : 0); if (d < 70) vlek(a.x, a.y, a.Y, a.h, .75, .62); }
      else if (a.soort === 'fiets') { if (fietsen.count < fietsen.instanceMatrix.count) { const i = fietsen.count++; stand(fietsen.instanceMatrix.array, i, a.x - 400, a.Y, 1150 - a.y, a.h, a.p, 1); fietsen.instanceColor.array.set(a.frame, i * 3); wielStand(a,i); persoon(a, a.mens, d, a.x, a.y, a.Y, a.h, a.p, (a.weg_ / 4.6) % 1, 1, 1); if (d < 90) vlek(a.x, a.y, a.Y, a.h, 2.0, .6); } }
      else if (d < (mobiel ? 28 : 55)) { inzittende(a, a.mens, zitplek(a.slot.t, a.mens), d); if (a.bij && a.slot.t !== 'trekker') inzittende(a, a.bij, zitplek(a.slot.t, a.bij), d); }
    }
    bewoners?.klaar();
    for (const q of [dichtbij, verweg, fietsen, vlekken]) { q.visible = q.count > 0; if (!q.count) continue; q.instanceMatrix.clearUpdateRanges?.(); q.instanceMatrix.addUpdateRange?.(0, q.count * 16); q.instanceMatrix.needsUpdate = true; }
    for (const q of [dichtbij, verweg]) if (q.count) for (const [n, z] of EIGEN) { const A = q.geometry.attributes[n]; A.clearUpdateRanges?.(); A.addUpdateRange?.(0, q.count * z); A.needsUpdate = true; }
    if (fietsen.count) { fietsen.instanceColor.needsUpdate = true; fietsG.attributes.iV.needsUpdate = true; }
    // de voertuigen: hun matrix staat klaar voor mod_leven.js
    for (const a of rijders) if (a.slot) { const e = a.slot; e.X = a.x - 400; e.Y = a.Y ?? e.Y; e.Z = 1150 - a.y; e.h = a.h; e.p = a.p; e.v0 = a.v; stand(e.m, 0, e.X, e.Y, e.Z, a.h, a.p, 1, a.inslag?.rol||0); }
  };

  // ---------- hoe druk
  const DOEL = mobiel ? { auto: 4, fiets: 3, loper: 8 } : { auto: 7, fiets: 6, loper: 18 }, VERTE = { auto: 180, fiets: 140, loper: 110 };
  let kd = new THREE.Vector3(), vorig = null, klokje = 0;
  const stap = (dt, S, cam) => {
    dt = Math.min(dt, .1); tijd += dt;
    cam.getWorldDirection(kd); const l = Math.hypot(kd.x, kd.z) || 1; oog.x = cam.position.x + 400; oog.y = 1150 - cam.position.z; oog.dx = kd.x / l; oog.dy = -kd.z / l; oog.hoog = cam.position.y - (S.h || 0) > 9; oog.hoek = Math.abs(kd.y) > .75 ? 3.1 : Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + Math.abs(kd.y) * .5;
    const sprong = !vorig || Math.hypot(S.x - vorig[0], S.y - vorig[1]) > 30; vorig = [S.x, S.y];
    speler(S, sprong ? 0 : dt);
    if (sprong) { botsing.wis(); for (const lijst of [rijders, lopers]) for (let i = lijst.length - 1; i >= 0; i--) haalWeg(lijst, i); KOP.clear(); for (const e of E) e.slot = null; klokje = 0; }
    botsing.na(dt,S);
    verzamel();
    for (const a of rijders) {
      if (a.val) { opstaan(a,dt); continue; }
      if (a.inslag) { a.slot.v[3]=1; continue; }
      const voor = a.v;
      rijd(a, dt); geleidelijk(a,dt);
      if (a.slot) {
        if (voor-a.v > dt*1.1 || a.v < .12) a.remTot = tijd+.24;
        a.slot.v[3] = tijd < a.remTot ? 1 : 0;
      }
    }
    for (const a of lopers) { if (a.val) opstaan(a,dt); else { loop(a, dt); geleidelijk(a,dt); } }
    // weg wat ver weg of vastgelopen is, en alleen als je het niet ziet
    for (const lijst of [rijders, lopers]) for (let i = lijst.length - 1; i >= 0; i--) { const a = lijst[i], d = Math.hypot(a.x - S.x, a.y - S.y), ver = VERTE[a.soort];
      const weg = d > ver + 25 || a.stil > (a.wachtKr ? 40 : 18) || a.spijt > 4 || (a.T.dood && a.v < .2) || (a.soort === 'loper' && eindS(a.T) - a.s < .2);
      if (weg && (d > 330 || !zichtbaar(a.x, a.y, (a.L || 1) / 2 + 1))) haalWeg(lijst, i); }
    if ((klokje -= dt) < 0) { klokje = .25;
      const druk = klem(inBuurt(S.x, S.y).druk, .45, 3), f = (druk > 1 ? 1 + (druk - 1) * .4 : .35 + .65 * druk), dag = 1 - .65 * klem(nacht, 0, 1);
      for (const soort of ['auto', 'fiets', 'loper']) { const wil = Math.max(1, Math.round(DOEL[soort] * f * (soort === 'auto' ? 1 - .4 * klem(nacht, 0, 1) : dag))), lijst = soort === 'loper' ? lopers : rijders; let heb = 0; for (const a of lijst) if (a.soort === soort) heb++;
        for (let t = 0; heb < wil && t < (sprong ? wil * 30 : 5); t++) if (probeer(soort, S, VERTE[soort], sprong)) { heb++; if (!sprong) break; } } }
    teken();
  };
  // wie de speler (of zijn auto) raakt, duwt hem opzij; muren gaan altijd voor, dus je komt nooit vast te zitten
  K.stoot = (x, y, R, doorGroen) => {
    const s = vast0(x, y, R, doorGroen); if (doorGroen === 2) return s; let X = s[0], Y = s[1], duw = false;
    for (const lijst of [rijders, lopers]) for (const a of lijst) { if (a.val || Math.abs(a.x - X) > 6 || Math.abs(a.y - Y) > 6) continue;
      if (a.soort === 'loper') { const dx = X - a.x, dy = Y - a.y, d = Math.hypot(dx, dy), m = R + .22; if (d < m && d > 1e-4) { X = a.x + dx / d * m; Y = a.y + dy / d * m; duw = true; } continue; }
      const c = Math.cos(a.h), q = Math.sin(a.h), dx = X - a.x, dy = Y - a.y, u = dx * c + dy * q, w = dx * q - dy * c, hl = a.L / 2 - .1, hw = a.W / 2 - .06, cu = klem(u, -hl, hl), cw = klem(w, -hw, hw), eu = u - cu, ew = w - cw, d = Math.hypot(eu, ew); if (d >= R) continue; duw = true; let nu, nw;
      if (d > 1e-4) { nu = cu + eu / d * R; nw = cw + ew / d * R; } else if (hl - Math.abs(u) < hw - Math.abs(w)) { nu = Math.sign(u || 1) * (hl + R); nw = w; } else { nu = u; nw = Math.sign(w || 1) * (hw + R); }
      X = a.x + c * nu + q * nw; Y = a.y + q * nu - c * nw; }
    if (!duw) return s; const n = vast0(X, Y, R, doorGroen); return [n[0], n[1], true];
  };
  K.verkeer = { rijders, lopers, stap, teken, bewoners, botsing, E, BUUR, KOP, profiel, vast, vooruit, op, alle: () => alle };
  K.opFrame.push(stap);
  K.leven.naVerkeer?.();
} });
