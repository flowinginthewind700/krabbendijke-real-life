// ERVEN VAN HET HELE DORP: grond met scherpe randen, hagen, struiken, boompjes, schuttingen en losse dingen uit een bestand (erfdorp.json, gemaakt door src/erf_dorp_pak.py).
// Bron: src/erf_dorp_dev.js, in de site: mod_erfdorp.js (zetten met python src/erf_dorp_inbouw.py). De opzet komt van perceel_erf.js (proefhuis Westweg 4), hier voor alle erven tegelijk.
// Dit ene bestand draait op drie plekken:
//   pagina   maakt de materialen, zet klaargemaakte meshes neer (hooguit een per beeld) en haalt bij tuin en groen weg wat hier getekend wordt (WISSEN)
//   draad 1  'verf': plaatjes. Scans in een stapel (texture array), verbanden voor veraf, eigen bladplaatjes op ware grootte
//   draad 2  'bouw': alle vormen. Grond wordt precies op de driehoeken van het terrein gesneden, dus nergens komt er iets doorheen
// Drie lagen, zodat er nooit iets wegvalt:
//   ver      per blok van 168 m een mesh grond en een mesh met alles wat staat (haagkern, struik, boompje, schutting); altijd aanwezig
//   nabij    per tegel van 24 m binnen DB meter: ruwe haaghuid, takjes op ware grootte, planten, fijne schuttingen; krimpt weg voordat de tegel verdwijnt
//   kring    vlak om de speler: grassprieten, onkruid, dorre blaadjes, echte grindkorrels en kluitjes, en extra takjes op de haag
// Alle grond is een materiaal en alles wat staat ook: twee tekenaanroepen per blok, twee per tegel, drie voor de kring.
'use strict';
(() => {
  // ============ 1. gereedschap (pagina en draden)
  const TAU = Math.PI * 2, klem = (v, a, b) => v < a ? a : v > b ? b : v, meng = (a, b, t) => a + (b - a) * t, glad = (a, b, x) => { x = klem((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const maakR = z => () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hek = (i, j, n = 0) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(n, 974711) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const ruis = (x, y, z = 0) => { // 0..1, vloeiend
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const X0 = Math.imul(i, 374761393), X1 = X0 + 374761393 | 0, Y0 = Math.imul(j, 668265263), Y1 = Y0 + 668265263 | 0, Z0 = Math.imul(k + 7, 974711), Z1 = Z0 + 974711 | 0, h = v => { v = Math.imul(v ^ v >>> 13, 1274126177); return ((v ^ v >>> 16) >>> 0) / 4294967296; };
    const p = h(X0 + Y0 + Z0 | 0), q = h(X1 + Y0 + Z0 | 0), r = h(X0 + Y1 + Z0 | 0), s = h(X1 + Y1 + Z0 | 0), u = p + (q - p) * a, w = r + (s - r) * a, m = u + (w - u) * b; if (c === 0) return m; const p2 = h(X0 + Y0 + Z1 | 0), q2 = h(X1 + Y0 + Z1 | 0), r2 = h(X0 + Y1 + Z1 | 0), s2 = h(X1 + Y1 + Z1 | 0), u2 = p2 + (q2 - p2) * a, w2 = r2 + (s2 - r2) * a; return m + (u2 + (w2 - u2) * b - m) * c; };
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const CX = 400, CY = 1150, TEGEL = 24, MIDDEN = .4; // MIDDEN = gemiddelde helderheid van elk plaatje; de kleur van het vlak zit in de punten

  // Stapel van grondsoorten. scan = map site/scan; cel = m per steen of m per plaatje; vel = stenen in het plaatje; kleur, voeg en voegdeel uit scan.json;
  // licht, fris, ruw, relief, bont, mos, nat, vlek: zelfde ijking als perceel_mat.js en perceel_erf.js
  const LG = [
    { n: 'gras', cel: [.72, .72], kleur: '#657135', licht: 1.36, fris: 1.1, ruw: 2.6, relief: 1.15, bont: 1.4, mos: 0, nat: 0, vlek: .34 },
    { n: 'aarde', cel: [1.5, 1.5], kleur: '#594029', licht: 1.34, ruw: 1, relief: .75, bont: .7, mos: 0, nat: .4, vlek: .2 },
    { n: 'grind', cel: [1.1, 1.1], kleur: '#838074', licht: 1.26, ruw: 1.5, relief: .9, bont: 1, mos: 0, nat: .2, vlek: .2 },
    { n: 'asfalt', cel: [1.25, 1.25], kleur: '#7e7d75', licht: 1.13, ruw: 1.25, relief: 1.2, bont: 1.1, mos: 0, nat: .3, vlek: .2 },
    { n: 'beton', cel: [1.4, 1.4], kleur: '#847b65', licht: 1.05, ruw: 1.4, relief: 1.2, bont: 1, mos: .2, nat: .3, vlek: .2 },
    { n: 'tegel', cel: [.303, .303], vel: [4, 4], kleur: '#83847f', voeg: '#6f7063', vd: .046, licht: 1.06, ruw: 1.15, relief: 1.1, bont: .32, mos: .04, nat: .3, vlek: .12 },
    { n: 'betonsteen', cel: [.212, .106], vel: [4, 8], kleur: '#adadae', voeg: '#a0a0a0', vd: .076, licht: 1.03, ruw: 1.1, relief: .9, bont: .4, mos: .1, nat: .3, vlek: .12 },
    { n: 'klinker', cel: [.2055, .0685], vel: [4, 12], kleur: '#9c7764', voeg: '#6e5543', vd: .082, licht: 1.03, ruw: 1.1, relief: 1, bont: .4, mos: .1, nat: .25, vlek: .12 },
    { n: 'klinker_waal', cel: [.208, .052], vel: [3, 12], kleur: '#665849', voeg: '#625841', vd: .14, licht: 1.18, ruw: 1, relief: 1, bont: .4, mos: .1, nat: .25, vlek: .12 }];
  const LI = Object.fromEntries(LG.map((l, i) => [l.n, i])), VERF_ = [[5, 0], [5, 1], [6, 0], [6, 1], [6, 3], [6, 4], [7, 0], [7, 1], [7, 3], [7, 4], [8, 0], [8, 1], [8, 3], [8, 4]]; // [laag, verband] die voor veraf als tegel zijn uitgelegd. verband: 0 halfsteens, 1 recht, 3 elleboog en keper, 4 blok
  const LAAG = { asfalt: .012, goot: .012, beton: .02, klinker: .022, betonsteen: .022, tegel: .022, grind: .026, gras: .016, aarde: .014, band: .022 }; // hoogte boven het terrein
  // Stapel van alles wat staat; maat = m per plaatje
  const WL = ['buxus', 'liguster', 'beuk', 'conifeer', 'klimop', 'struik', 'hout', 'beton', 'verf', 'steen'], WM = [.4, .5, .5, .4, .55, .4, 1.7, 1.4, 1, .88], WI = Object.fromEntries(WL.map((l, i) => [l, i]));
  const PERIODE = (nr, L, W, n) => nr < 3 ? [4 * L, 2 * Math.max(2, Math.round(2 * L / W)) * W] : nr === 3 ? (k => [k * W, k * W])(2 * n * Math.max(1, Math.round(1.25 / (2 * n * W)))) : [6 * L, 6 * L];

  // kleur van een foto -> kleur van het materiaal zelf, zo dat het vlak in de zon er weer uitziet als op de foto (formules en ijking: perceel_mat.js en perceel_erf.js)
  const KROMME = { plat: [.26, .2, .33], muur: [.38, .35, .32] }, foto = (c, plat, licht = 1, scan, fris = 1) => { const n = scan ? 0 : klem(c[1] / .13, 0, 1), k = [c[0] - .011 * n, c[1] - .014 * n, c[2] - .016 * n].map(x => Math.max(.002, x)), l = Math.max(.003, k[0] * .2126 + k[1] * .7152 + k[2] * .0722), L = Math.min(1, l * 1.05), q = KROMME[plat ? 'plat' : 'muur'], g = (q[0] + q[1] * L + q[2] * L ** 3) * 1.05 * licht, s = (scan ? .92 : 1.08 * fris) * (1 + (plat ? .25 : 2) * L * L); return k.map(x => klem((l + (x - l) * s) * g, .004, .92)); };
  const hexLin = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16)));
  const IJK = { gras: [1.155, 1.14, 1.28], haag: [.941, .917, .914], conifeer: [.881, .89, .932], klinker: [1.075, 1.09, 1.165], betonsteen: [1.055, 1.07, 1.075], tegel: [1.06, 1.06, 1.07], grind: [1.125, 1.15, 1.17], aarde: [1.115, 1.14, 1.19], band: [.97, .98, 1.06] };
  const tint = (hex, soort) => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), q0 = IJK[soort] || [1, 1, 1], sv = 1 - Math.min(...v) / Math.max(1, ...v), q = soort === 'klinker' ? q0.map((w, i) => meng(IJK.betonsteen[i], w, glad(.12, .32, sv))) : q0, blad = soort === 'haag' || soort === 'conifeer', bruin = blad ? glad(1.02, 1.14, v[0] / v[1]) : 0, l = .3 * v[0] + .6 * v[1] + .1 * v[2]; return '#' + v.map((w, i) => { const g = blad && i !== 1 ? Math.min(w, v[1] * [.97, 0, .8][i]) : w; return klem(Math.round(meng(g * q[i], meng(w, l, .4) * [.99, 1, 1.04][i], bruin)), 0, 255).toString(16).padStart(2, '0'); }).join(''); }; // levend blad is nooit roder of blauwer dan groen
  const bontheid = c => { const h = Math.max(...c); return (h - Math.min(...c)) / Math.max(h, .004); };
  for (const l of LG) { l.bont0 = Math.max(.05, bontheid(hexLin(l.kleur))); l.voegK = l.voeg ? foto(hexLin(l.voeg), true, l.licht, true) : [.1, .1, .1]; }

  // vier lagen zachte ruis, herhaalbaar; de shader en de draad 'bouw' lezen dezelfde, zodat sprieten de kleur hebben van het gras eronder
  const RN = 256; let ruisD = null; const ruisPlaat = () => { if (ruisD) return ruisD; const N = RN, d = new Uint8Array(N * N * 4), rnd = maakR(7);
    for (let c = 0; c < 4; c++) { const v = new Float32Array(N * N); let amp = 1; for (let f = 4 << (c & 1); f <= 64; f *= 2, amp *= .55) { const r = Float32Array.from({ length: f * f }, rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0; let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (p, q) => r[(q % f) * f + p % f]; v[y * N + x] += amp * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b); } } const s = Float32Array.from(v).sort(), lo = s[N * N * .01 | 0], hi = s[N * N * .99 | 0]; for (let i = 0; i < N * N; i++) d[i * 4 + c] = klem((v[i] - lo) / (hi - lo), 0, 1) * 255; }
    return ruisD = d; };
  const lees = (c, u, v) => { const D = ruisPlaat(); u = (u - Math.floor(u)) * RN - .5; v = (v - Math.floor(v)) * RN - .5; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (p, q) => D[((q & 255) * RN + (p & 255)) * 4 + c]; return meng(meng(g(i, j), g(i + 1, j), a), meng(g(i, j + 1), g(i + 1, j + 1), a), b) / 255; };
  // gazon: zachte plekken in kleur (stro tot fris) en hoogte, met klaver en mos. X, Y = kaart min [CX, CY]. Zelfde sommen als GRASVELD in de shader.
  const grasveld = (X, Y) => { const u = X * .061, v = Y * .061, p = X * .43 + .37, q = Y * .43 + .37, g1 = lees(1, u, v), b1 = lees(2, u, v), r2 = lees(0, p, q), b2 = lees(2, p, q), a1 = lees(3, u, v); return { stro: glad(.3, .72, g1 * .6 + b2 * .4), hoog: glad(.25, .75, a1 * .6 + r2 * .4), klaver: glad(.62, .78, a1 * .55 + b2 * .45), mos: glad(.62, .8, b1 * .6 + r2 * .4) }; };
  // border: waar staat het vol en waar zie je aarde? Zelfde som in de shader (BED), zodat de planten van dichtbij op de groene plekken van veraf staan. bedGrens = onder welke waarde ligt dit deel van de oppervlakte?
  const bed = (X, Y) => { const p = X * .43 + .37, q = Y * .43 + .37; return lees(0, p, q) * .5 + lees(2, p, q) * .3 + lees(1, X * .061, Y * .061) * .2; }; let bedQ = null;
  const bedGrens = be => { if (!bedQ) { bedQ = []; for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) bedQ.push(bed(i * .73, j * .73)); bedQ.sort((a, b) => a - b); } return be <= .02 ? 0 : be >= .98 ? 1 : bedQ[be * 4095 | 0]; };
  const STRO = [[.86, 1.17], [.94, 1.08], [.8, 1.1]]; // [fris, stro] als vermenigvuldiging van de gemeten kleur, per kleurkanaal

  // ============ 3. eigen bladplaatjes op ware grootte, een keer getekend: kleur en daarnaast richting (rood, groen) en diepte (blauw) van elk blaadje
  // Elk vak staat in KAART met de echte breedte van het kaartje in meters; een kaartje wordt nooit uitgerekt, dus een buxusblad is overal 15 mm en een ligusterblad 4 cm.
  const PB = 2048, PH = 1024, VAK = {
    buxus: [0, 0, 256, 256, 4], liguster: [0, 256, 256, 256, 4], conifeer: [0, 512, 256, 256, 4], struik: [0, 768, 256, 256, 2], klimop: [512, 768, 256, 256, 2],
    gazon: [1024, 0, 256, 128, 4], pol: [1024, 128, 256, 256], polB: [1280, 128, 256, 256], kruid: [1536, 128, 256, 256], breed: [1792, 128, 256, 256],
    rond: [1024, 384, 256, 256], boom: [1280, 384, 256, 256, 2], twijg: [1792, 384, 256, 256], mos: [1024, 640, 256, 256], klaver: [1280, 640, 256, 256], dorA: [1536, 640, 128, 128], dorB: [1664, 640, 128, 128], beuk: [1792, 640, 256, 256] }; // laatste getal = aantal varianten naast elkaar
  const KAART = { buxus: .075, liguster: .12, conifeer: .11, struik: .11, klimop: .14, boom: .2, beuk: .13 }; // breedte van het kaartje in m
  const WAND = { buxus: .4, liguster: .5, conifeer: .4, klimop: .55, struik: .4, beuk: .5 }; // m per herhaling van de dichte bladwand
  // vorm van een half blad, steel in (0,0), punt in (0,-1); breedte 1 = halve bladbreedte
  const VORM = {
    ei: (g, s, l, b) => { g.bezierCurveTo(s * b * .55, -l * .1, s * b * 1.12, -l * .45, s * b * .86, -l * .78); g.bezierCurveTo(s * b * .66, -l * .97, s * b * .2, -l, 0, -l * .97); },
    lans: (g, s, l, b) => { g.bezierCurveTo(s * b * .8, -l * .12, s * b * 1.15, -l * .48, s * b * .62, -l * .78); g.bezierCurveTo(s * b * .38, -l * .92, s * b * .08, -l * .98, 0, -l); },
    rond: (g, s, l, b) => { g.bezierCurveTo(s * b * 1.05, l * .04, s * b * 1.3, -l * .5, s * b * .72, -l * .74); g.bezierCurveTo(s * b * .42, -l * .88, s * b * .1, -l * .94, 0, -l); },
    lob: (g, s, l, b) => { g.lineTo(s * b * .5, l * .07); g.quadraticCurveTo(s * b * .85, 0, s * b, -l * .2); g.quadraticCurveTo(s * b * .8, -l * .36, s * b * .52, -l * .42); g.quadraticCurveTo(s * b * .72, -l * .58, s * b * .74, -l * .7); g.quadraticCurveTo(s * b * .46, -l * .7, s * b * .32, -l * .72); g.quadraticCurveTo(s * b * .12, -l * .84, 0, -l); } };
  class Tekening { // twee doeken tegelijk: k = kleur, d = richting en diepte
    constructor(w, h, s) { const m = () => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; g.lineJoin = 'round'; if (s !== 1) g.scale(s, s); return g; }; this.k = m(); this.d = m(); this.dp = 1; }
    beide(f) { for (const g of [this.k, this.d]) { g.save(); f(g); } } terug() { this.k.restore(); this.d.restore(); }
    richt(nx, ny, dp = this.dp) { return `rgb(${klem(128 + nx * 127, 0, 255) | 0},${klem(128 + ny * 127, 0, 255) | 0},${klem(dp * 255, 0, 255) | 0})`; }
    blad(x, y, a, l, b, vorm, kl, o = {}) { // kl = [r,g,b] 0..255; o.kx, o.ky = scheefstand van het hele blad; o.nerf = zijnerven
      const { k, d } = this, V = VORM[vorm], c = Math.cos(a), s = Math.sin(a), kx = o.kx || 0, ky = o.ky || 0, vouw = o.vouw ?? .34, rgb = f => `rgb(${klem(kl[0] * f, 0, 255) | 0},${klem(kl[1] * f, 0, 255) | 0},${klem(kl[2] * f, 0, 255) | 0})`, pad = (g, z) => { g.beginPath(); g.moveTo(0, 0); V(g, z, l, b); g.closePath(); };
      for (const g of [k, d]) { g.save(); g.translate(x, y); g.rotate(a); }
      k.strokeStyle = 'rgba(6,10,3,.42)'; k.lineWidth = klem(l * .045, 1, 2.6); pad(k, 1); k.stroke(); pad(k, -1); k.stroke();
      for (const z of [-1, 1]) { pad(k, z); k.fillStyle = rgb(1 + z * (.07 + .05 * kx)); k.fill(); k.strokeStyle = k.fillStyle; k.lineWidth = 1; k.stroke(); pad(d, z); const n = z * vouw + kx; d.fillStyle = this.richt(c * n - s * -ky, -(s * n + c * -ky)); d.fill(); d.strokeStyle = d.fillStyle; d.lineWidth = 1.5; d.stroke(); }
      const v = k.createLinearGradient(0, 0, 0, -l); v.addColorStop(0, 'rgba(8,14,4,.42)'); v.addColorStop(.45, 'rgba(8,14,4,0)'); v.addColorStop(1, 'rgba(255,255,210,.1)'); k.fillStyle = v; for (const z of [-1, 1]) { pad(k, z); k.fill(); }
      if (o.nerf) { k.strokeStyle = rgb(1.3); k.globalAlpha = .4; k.lineWidth = Math.max(.7, l * .012); for (let i = 1; i < 5; i++) for (const z of [-1, 1]) { k.beginPath(); k.moveTo(0, -l * i * .17); k.lineTo(z * b * .72, -l * (i * .17 + .15)); k.stroke(); } k.globalAlpha = 1; }
      k.strokeStyle = rgb(1.38); k.lineWidth = klem(l * .026, .8, 2.4); k.beginPath(); k.moveTo(0, 0); k.lineTo(0, -l * .9); k.stroke(); k.restore(); d.restore(); }
    lijn(x, y, X, Y, w, kl) { const { k, d } = this; k.strokeStyle = `rgb(${kl.map(v => v | 0)})`; k.lineWidth = w; k.beginPath(); k.moveTo(x, y); k.lineTo(X, Y); k.stroke(); d.strokeStyle = this.richt(0, 0); d.lineWidth = w; d.beginPath(); d.moveTo(x, y); d.lineTo(X, Y); d.stroke(); }
    schub(x, y, a, l, w, f, kl) { const { k, d } = this, c = Math.cos(a), s = Math.sin(a); for (const g of [k, d]) { g.save(); g.translate(x, y); g.rotate(a); } k.fillStyle = `rgb(${kl.map(v => klem(v * f, 0, 255) | 0)})`; k.beginPath(); k.ellipse(0, -l / 2, w / 2, l * .62, 0, 0, TAU); k.fill(); d.fillStyle = this.richt(c * .3, -s * .3); d.beginPath(); d.ellipse(w * .12, -l / 2, w / 2, l * .62, 0, 0, TAU); d.fill(); d.fillStyle = this.richt(-c * .3, s * .3); d.beginPath(); d.ellipse(-w * .2, -l / 2, w * .3, l * .6, 0, 0, TAU); d.fill(); k.restore(); d.restore(); } }
  const soortKleur = (R, soort, t, licht = 1) => { // t 0 = oud en diep, 1 = jong blad; alleen onderlinge verschillen tellen, het gemiddelde wordt later gelijkgezet
    const f = licht * (1 + (R() - .5) * .3), m = (a, b) => a.map((v, i) => meng(v, b[i], t) * f), z = R();
    if (soort === 'liguster') return z < .05 ? [168 * f, 158 * f, 84 * f] : m([72, 96, 50], [122, 142, 72]); if (soort === 'conifeer') return m([66, 92, 52], [116, 134, 72]); if (soort === 'klimop') return z < .3 ? [132 * f, 112 * f, 84 * f] : m([76, 92, 62], [120, 128, 86]);
    if (soort === 'struik') return z < .05 ? [150 * f, 132 * f, 78 * f] : m([84, 102, 62], [128, 140, 86]); if (soort === 'boom') return m([84, 108, 52], [128, 148, 74]); if (soort === 'beuk') return m([86, 104, 50], [132, 146, 76]); return z < .04 ? [160 * f, 150 * f, 84 * f] : m([70, 92, 50], [120, 140, 70]); };
  const VEER = { buxus: ['ei', 16, 4.1], liguster: ['lans', 41, 9.5], struik: ['lans', 32, 8.5], klimop: ['lob', 48, 24], boom: ['rond', 68, 25], beuk: ['rond', 60, 19] }; // vorm, lengte en halve breedte van een blad in mm
  // een toefje blad zoals je het van buiten op een geschoren haag ziet: bladparen rond een takpunt. mm = beeldpunten per mm
  function toef(D, R, soort, x, y, mm, licht = 1) {
    if (soort === 'conifeer') return waaier(D, R, x, y, R() * TAU, (42 + 34 * R()) * mm, mm, licht); const [vorm, l, b] = VEER[soort], n = soort === 'buxus' ? 3 + (R() * 3 | 0) : 2 + (R() * 2 | 0), a0 = R() * TAU, sx = (R() - .5) * .5, sy = (R() - .5) * .5;
    for (let p = 0; p < n; p++) { const t = p / Math.max(1, n - 1), L = l * mm * meng(1.05, .5, t) * (.8 + .4 * R()), a = a0 + p * Math.PI / 2 + (R() - .5) * .5; for (const z of [0, 1]) { const q = a + z * Math.PI + (R() - .5) * .4, kort = meng(1, .6, R() * R()); D.blad(x + Math.sin(q) * mm, y - Math.cos(q) * mm, q, L * kort, b * mm * meng(1, .6, t) * (.85 + .3 * R()), vorm, soortKleur(R, soort, .2 + .6 * t, licht), { kx: sx + (R() - .5) * .3, ky: sy + .25, nerf: l > 25 }); } } }
  // platte waaier van een conifeer: een takje met om en om zijtakjes, bekleed met schubjes van 2 mm
  function waaier(D, R, x, y, a, lang, mm, licht = 1, diep = 2) {
    const st = 2.2 * mm, n = Math.max(3, Math.round(lang / st)), buig = (R() - .5) * .7 / n, k0 = soortKleur(R, 'conifeer', .3), k1 = soortKleur(R, 'conifeer', 1); let z = R() < .5 ? 1 : -1; const P = []; let q = a, X = x, Y = y;
    for (let i = 0; i < n; i++) { P.push([X, Y, q, i / n]); X += Math.sin(q) * st; Y -= Math.cos(q) * st; q += buig; }
    if (diep) for (let i = 1; i < n - 1; i += diep > 1 ? 2 : 3) { const [u, v, w, t] = P[i]; z = -z; waaier(D, R, u, v, w + z * (.62 + .2 * R()), lang * (diep > 1 ? .46 : .36) * Math.sin(Math.PI * Math.min(1, .25 + t * .8)) * (.75 + .4 * R()), mm, licht * (.92 + .16 * R()), diep - 1); }
    for (const [u, v, w, t] of P) D.schub(u, v, w, st * 1.3, (2.7 - .8 * t) * mm, licht * (.85 + .3 * R()), k0.map((c, i) => meng(c, k1[i], t * t))); }
  // een losse tak als kaartje: steel midden onder, blad naar alle kanten, achteraan donker en vooraan licht
  function takje_(D, R, soort, w, h) {
    const mm = w / KAART[soort] / 1000, X0 = w / 2, Y0 = h - 2; if (soort === 'conifeer') { for (let i = 0; i < 6; i++) { const s = (i * .618 % 1 - .5) * 2; waaier(D, R, X0 + s * w * .05, Y0, s * .75 + (R() - .5) * .2, h * (.86 - .2 * Math.abs(s)) * (.75 + .2 * R()), mm, .62 + .5 * i / 5); } return; }
    const [vorm, l, b] = VEER[soort], n = soort === 'boom' ? 3 : 5, st = l * (soort === 'buxus' ? .42 : .5) * mm, hout = [92, 80, 58];
    for (let i = 0; i < n; i++) { const s = ((i * .618 + .2) % 1 - .5) * 2, dp = .55 + .5 * (i + .5) / n; let a = s * .8, x = X0 + s * w * .03, y = Y0; const lang = (h * .97 - l * mm * .55) * (1 - .34 * Math.abs(s)) * (.78 + .22 * R()), m = Math.max(2, Math.round(lang / st)); D.dp = dp;
      const P = []; for (let j = 0; j <= m; j++) { P.push([x, y, a]); const nx = x + Math.sin(a) * st, ny = y - Math.cos(a) * st; if (j < m) D.lijn(x, y, nx, ny, Math.max(1.2, mm * (1.6 - 1.1 * j / m)), hout); x = nx; y = ny; a += (R() - .5) * .3; }
      P.forEach(([u, v, q], j) => { const t = j / m, top = j === m; for (const z of [-1, 1]) { if (R() < .08) continue; const zij = j % 2 === 0, L = l * mm * (.75 + .35 * R()) * (top ? .7 : 1) * (zij ? 1 : .72), hk = q + z * (top ? .35 + .3 * R() : zij ? .8 + .55 * R() : .25 + 1.9 * R()); D.blad(u, v, hk, L, b * mm * (.85 + .3 * R()), vorm, soortKleur(R, soort, t, dp * (.8 + .35 * R())), { kx: (R() - .5) * .7, ky: (R() - .5) * .7, nerf: l > 25 }); }
        if (R() < .6) D.blad(u, v, q + (R() - .5) * 2.6, l * mm * (.5 + .4 * R()), b * mm, vorm, soortKleur(R, soort, t, dp * 1.08), { kx: (R() - .5) * .5, ky: .3, nerf: l > 25 }); }); } D.dp = 1; }
  const SRGB = v => klem(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055), 0, 255), LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i));
  // doeken -> texturen. Elk vak krijgt gemiddeld helderheid MIDDEN per kleur, zodat de kleur van het exemplaar precies de kleur van het blad is; doorzichtige punten ook, anders komen er donkere randjes in de verkleinde plaatjes
  function naarTextuur(D, w, h, vakken, dicht, ruw) {
    const a = D.k.getImageData(0, 0, w, h).data, b = D.d.getImageData(0, 0, w, h).data, A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4);
    for (const [x, y, bw, bh] of vakken) { const som = [0, 0, 0]; let n = 0; for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) { const o = (j * w + i) * 4; if (dicht || a[o + 3] > 128) { som[0] += LIN[a[o]]; som[1] += LIN[a[o + 1]]; som[2] += LIN[a[o + 2]]; n++; } }
      const L = som.map(s => { const f = MIDDEN / Math.max(.002, s / Math.max(1, n)); return Uint8Array.from({ length: 256 }, (_, v) => SRGB(LIN[v] * f)); }), M = SRGB(MIDDEN);
      for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) { const o = (j * w + i) * 4, u = ((h - 1 - j) * w + i) * 4, z = dicht || a[o + 3] > 40; for (let k = 0; k < 3; k++) A[u + k] = z ? L[k][a[o + k]] : M; A[u + 3] = dicht ? 255 : a[o + 3]; B[u] = z ? b[o] : 128; B[u + 1] = z ? b[o + 1] : 128; B[u + 2] = ruw * 255; B[u + 3] = z ? b[o + 2] : 200; } }
    return { a: A, b: B, w, h }; }
  // dichte bladwand, naadloos herhaalbaar: lagen toefjes, elke laag dieper is donkerder
  const WANDEN = new Map();
  function bladwand(K, soort) {
    let w = WANDEN.get(soort); if (w) return w; const N = K.N, mm = N / WAND[soort] / 1000, D = new Tekening(N, N, 1), R = maakR(soort.length * 131 + 7); D.k.fillStyle = 'rgb(66,78,42)'; D.k.fillRect(0, 0, N, N); D.d.fillStyle = 'rgb(128,128,74)'; D.d.fillRect(0, 0, N, N);
    const ST = [], nr = 40, g = (soort === 'conifeer' ? 80 : VEER[soort][1] * 1.15) * mm, S = Math.ceil(g * 2 + 6); for (let i = 0; i < nr; i++) { const q = new Tekening(S, S, 1); toef(q, R, soort, soort === 'conifeer' ? S * .5 : S / 2, soort === 'conifeer' ? S * .5 : S / 2, mm, .85 + .3 * R()); ST.push(q); }
    const per = soort === 'conifeer' ? 900 : (VEER[soort][1] * VEER[soort][2] * 2 * 2.6), opp = (N / mm) ** 2, lagen = 6, n = Math.round(opp / per * (soort === 'klimop' ? 1.7 : 1.3));
    for (let j = 0; j < lagen; j++) { for (const [g, k] of [[D.k, 'rgba(22,28,12,.17)'], [D.d, 'rgba(128,128,20,.15)']]) { g.fillStyle = k; g.fillRect(0, 0, N, N); } for (let i = 0; i < n; i++) { const q = ST[R() * nr | 0], x = Math.floor(R() * N - S / 2), y = Math.floor(R() * N - S / 2); for (const u of [0, N, -N]) for (const v of [0, N, -N]) if (x + u < N && x + u + S > 0 && y + v < N && y + v + S > 0) { D.k.drawImage(q.k.canvas, x + u, y + v); D.d.drawImage(q.d.canvas, x + u, y + v); } } }
    w = naarTextuur(D, N, N, [[0, 0, N, N]], true, .62); WANDEN.set(soort, w); return w; }
  let PLAAT = null;
  function plaat(K) {
    if (PLAAT) return PLAAT; const s = K.mobiel ? .5 : 1, D = new Tekening(PB * s, PH * s, s), R = maakR(77), { k: g, d } = D; d.fillStyle = 'rgb(128,128,200)';
    const kl = (r, h, b, w) => { const f = 1 + (R() - .5) * w; return [r * f, h * f, b * f]; }, st = c => `rgb(${c.map(v => klem(v, 0, 255) | 0)})`;
    const in_ = (n, f) => { const [x, y, w, h, m = 1] = VAK[n]; for (let i = 0; i < m; i++) { D.beide(q => { q.beginPath(); q.rect(x + i * w + 1, y + 1, w - 2, h - 2); q.clip(); q.translate(x + i * w, y); }); f(w, h, i); D.terug(); } };
    const spriet = (x, y, dx, h, b, k, n = 0) => { const kx = x + dx * .25, tx = x + dx, pad = q => { q.beginPath(); q.moveTo(x - b / 2, y); q.quadraticCurveTo(kx - b * .42, y - h * .6, tx, y - h); q.quadraticCurveTo(kx + b * .5, y - h * .55, x + b / 2, y); q.fill(); }; const v = g.createLinearGradient(0, y, 0, y - h); v.addColorStop(0, st(k.map(c => c * .5))); v.addColorStop(.5, st(k)); v.addColorStop(1, st(k.map(c => c * 1.22))); g.fillStyle = v; pad(g); d.fillStyle = D.richt(n, .1); pad(d); };
    for (const n of ['buxus', 'liguster', 'conifeer', 'struik', 'klimop', 'boom', 'beuk']) in_(n, (w, h) => takje_(D, R, n, w, h));
    // gazon: kaartje van 10 x 5 cm met sprieten van 2 tot 3 mm breed
    in_('gazon', (w, h, i) => { for (let j = 0; j < 46; j++) { const t = j / 46, hh = h * (.4 + .55 * R()) * meng(1, .8, t); spriet(w * (.05 + .9 * (j * .618 % 1)), h, (R() - .5) * 74, hh, 5 + R() * 3, R() < .1 + .05 * i ? kl(178, 164, 104, .3) : kl(92 + 40 * t, 118 + 40 * t, 52 + 10 * t, .35), (R() - .5) * .9); } });
    in_('pol', (w, h) => { for (let i = 0; i < 74; i++) { const t = i / 74, a = (R() - .5); spriet(w / 2 + a * w * .22, h, a * w * .95 * (.5 + .5 * R()), h * (.45 + .52 * R()), 6 + R() * 4, R() < .2 ? kl(168, 152, 104, .2) : kl(88 + 46 * t, 112 + 40 * t, 60 + 12 * t, .3), a); } });
    in_('polB', (w, h) => { for (let i = 0; i < 34; i++) { const t = i / 34, a = (R() - .5); spriet(w / 2 + a * w * .12, h, a * w * 1.05 * (.6 + .4 * R()), h * (.35 + .6 * R()), 6 + R() * 6, kl(96 + 46 * t, 126 + 40 * t, 58, .3), a); } });
    in_('kruid', (w, h) => { for (let i = 0; i < 26; i++) { const t = i / 26, a = (R() - .5) * 2.7 * (1 - .3 * t); D.blad(w / 2 + (R() - .5) * 16, h - 4, a, h * (.36 + .4 * R()), 13 + R() * 8, 'lans', kl(82 + 40 * t, 112 + 36 * t, 58, .25), { kx: (R() - .5) * .5, nerf: 1 }); } });
    in_('breed', (w, h) => { for (let i = 0; i < 20; i++) { const t = i / 20, a = (i % 2 ? 1 : -1) * (1.25 * (1 - t) + .1 * R()); D.blad(w / 2 + (R() - .5) * 10, h - 3, a, h * (.55 + .36 * R()), 22 + R() * 8, 'ei', kl(96 + 46 * t, 116 + 36 * t, 70, .22), { kx: (R() - .5) * .4, nerf: 1 }); } });
    in_('rond', (w, h) => { for (let i = 0; i < 30; i++) { const t = i / 30, x = w * (.16 + .68 * R()), y = h * (.92 - .7 * t + (R() - .5) * .12), r = 40 + R() * 22; D.lijn(w / 2, h, x, y, 2, [96, 74, 52]); D.blad(x, y, (x - w / 2) / w * 2.4 + (R() - .5) * .8, r, r * .42, 'rond', kl(112 + 40 * t, 104 + 36 * t, 92 + 32 * t, .3), { kx: (R() - .5) * .6, ky: (R() - .5) * .5, nerf: 1 }); } });
    for (const n of ['dorA', 'dorB']) in_(n, (w, h) => D.blad(w / 2, h * .93, (R() - .5) * .2, h * .86, w * (n === 'dorA' ? .24 : .32), n === 'dorA' ? 'lans' : 'rond', kl(168, 128, 84, .15), { nerf: 1 }));
    in_('twijg', (w, h) => { const tak = (x, y, a, l, n, b) => { const X = x + Math.sin(a) * l, Y = y - Math.cos(a) * l; D.lijn(x, y, X, Y, b, kl(124, 112, 94, .3)); if (n) for (let i = 0; i < 4; i++) { const t = .35 + .6 * R(); tak(meng(x, X, t), meng(y, Y, t), a + (R() - .5) * 1.5, l * .5, n - 1, b * .6); } }; for (let i = 0; i < 9; i++) tak(w / 2, h, (i / 8 - .5) * 1.7, h * (.55 + .3 * R()), 2, 3.4); });
    in_('mos', (w, h) => { for (let i = 0; i < 1500; i++) { const a = R() * TAU, r = Math.sqrt(R()) * w * .44 * (.8 + .1 * Math.sin(a * 3 + 1) + .1 * Math.sin(a * 7)), t = i / 1500; g.fillStyle = st(kl(92 + 40 * t, 108 + 40 * t, 56, .4)); d.fillStyle = D.richt((R() - .5) * .8, (R() - .5) * .8); for (const q of [g, d]) { q.beginPath(); q.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 2 + 3 * ((i * .618) % 1), 0, TAU); q.fill(); } } });
    in_('klaver', (w, h) => { for (let i = 0; i < 26; i++) { const a = R() * TAU, r = Math.sqrt(R()) * w * .36, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, a0 = R() * TAU, m = 15 + R() * 8, c = kl(92, 122, 66, .3); for (let j = 0; j < 3; j++) D.blad(x, y, a0 + j * TAU / 3, m, m * .52, 'ei', c, { kx: (R() - .5) * .3 }); } });
    const w = PB * s, h = PH * s, V = []; for (const [x, y, b, q, m = 1] of Object.values(VAK)) for (let i = 0; i < m; i++) V.push([(x + i * b) * s, y * s, b * s, q * s]); const t = naarTextuur(D, w, h, V, false, .6);
    return PLAAT = t; }
  const vakUV = (n, i = 0) => { const [x0, y, w, h, m = 1] = VAK[n], e = 1.5, x = x0 + (i % m) * w; return [(x + e) / PB, 1 - (y + h - .5) / PH, (x + w - e) / PB, 1 - (y + e) / PH]; };
  // Kaartjes: een vierkantje van 1 x 1 met de steel in de oorsprong, y omhoog. Per exemplaar: matrix, kleur en vak in het blad.

  // ============ 3. draad 'verf': alle plaatjes, in stapels
  const even = ms => new Promise(r => setTimeout(r, ms));
  const haalBestand = async (f, soort, n = 0) => { try { const r = await fetch(f); if (r.ok) return await r[soort](); if (r.status < 500) throw new Error('404'); throw new Error(r.status); } catch (e) { if (n > 4 || e.message === '404') throw new Error('erven: ' + f + ' laadt niet (' + e.message + ')'); await even(150 << n); return haalBestand(f, soort, n + 1); } };
  // welke steen ligt op deze plek? (zelfde sommen als in de shader) uit = [id x, id y, u, v, gedraaid]
  const breuk = x => x - Math.floor(x), mod = (a, b) => a - b * Math.floor(a / b), toeval = (x, y) => { let a = breuk(x * .1031), b = breuk(y * .1030), c = breuk(x * .0973); const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d; return [breuk((a + b) * c), breuk((a + c) * b), breuk((b + c) * a)]; };
  function steenJS(nr, x, y, L, W, n, uit) {
    if (nr < 3) { const r = Math.floor(y / W), v = y / W - r, s = x / L + (nr === 0 ? .5 * mod(r, 2) : 0), i = Math.floor(s); uit[0] = i; uit[1] = r; uit[2] = s - i; uit[3] = v; uit[4] = 0; return; }
    if (nr === 3) { const gx = Math.floor(x / W), gy = Math.floor(y / W), fx = x / W - gx, fy = y / W - gy, k = mod(gx - gy, 2 * n); if (k < n) { uit[0] = gx - k; uit[1] = gy; uit[2] = (k + fx) / n; uit[3] = fy; uit[4] = 0; } else { const m = 2 * n - 1 - k; uit[0] = gx + .5; uit[1] = gy - m + .5; uit[2] = (m + fy) / n; uit[3] = 1 - fx; uit[4] = 1; } return; }
    const bx = Math.floor(x / L), by = Math.floor(y / L), fx = x / L - bx, fy = y / L - by; if (mod(bx + by, 2) < 1) { const r = Math.floor(fy * n); uit[0] = bx * n; uit[1] = by * n + r; uit[2] = fx; uit[3] = fy * n - r; uit[4] = 0; } else { const r = Math.floor(fx * n); uit[0] = bx * n + r + .5; uit[1] = by * n + .5; uit[2] = fy; uit[3] = 1 - fx * n + r; uit[4] = 1; } }
  function legTegel(A, B, S, vel, cel, nr, N, a, b, o) { // het verband uitgelegd in een herhaalbaar plaatje; A, B = plaatjes van S x S punten met losse stenen, uitvoer vanaf plek o
    const [L, W] = cel, n = Math.max(1, Math.round(L / W)), [PX, PY] = PERIODE(nr, L, W, n), [nx, ny] = vel, u = [0, 0, 0, 0, 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { steenJS(nr, (x + .5) / N * PX, (y + .5) / N * PY, L, W, n, u); const E = nr < 3 ? [Math.round(PX / L), Math.round(PY / W)] : nr === 3 ? [Math.round(PX / W), Math.round(PY / W)] : [Math.round(PX / L) * n, Math.round(PY / L) * n], h = toeval(mod(u[0], E[0]) + 11, mod(u[1], E[1]) + 29);
      let U = u[2], V = u[3], fu = 1, fv = 1; if (h[2] < .5) { U = 1 - U; fu = -1; } if (breuk(h[2] * 7) < .5) { V = 1 - V; fv = -1; } const i = (Math.min(S - 1, (Math.floor(h[1] * ny) + V) / ny * S | 0) * S + Math.min(S - 1, (Math.floor(h[0] * nx) + U) / nx * S | 0)) * 4, j = o + (y * N + x) * 4; a[j] = A[i]; a[j + 1] = A[i + 1]; a[j + 2] = A[i + 2]; a[j + 3] = A[i + 3]; const p = (B[i] - 128) * fu, q = (B[i + 1] - 128) * fv; b[j] = 128 + (u[4] ? -q : p); b[j + 1] = 128 + (u[4] ? p : q); b[j + 2] = B[i + 2]; b[j + 3] = B[i + 3]; } }
  async function verf({ mobiel, pad }) {
    const N = mobiel ? 512 : 1024, NT = mobiel ? 256 : 512, ex = mobiel ? '_m' : '', stuur = (naam, a, b, w, h, d) => postMessage({ t: 'plaat', naam, a, b, w, h, d }, b ? [a.buffer, b.buffer] : [a.buffer]); { const r = ruisPlaat().slice(); stuur('ruis', r, null, RN, RN, 1); }
    const pixels = async f => { const b = await createImageBitmap(await haalBestand(pad + 'scan/' + f, 'blob'), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, N, N); b.close(); return g.getImageData(0, 0, N, N).data; };
    const scan = async (naam, los) => { const [k, n, o] = await Promise.all(['_k', '_n', '_orh'].map(e => pixels(naam + e + ex + '.webp'))), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0, i = (N - 1 - y) * N * 4, j = y * N * 4; x < N; x++, i += 4, j += 4) { A[j] = k[i]; A[j + 1] = k[i + 1]; A[j + 2] = k[i + 2]; A[j + 3] = n[i + 2]; B[j] = n[i]; B[j + 1] = n[i + 1]; B[j + 2] = o[i + 1]; B[j + 3] = los ? o[i] * .55 + o[i + 2] * .45 : o[i]; } return [A, B]; };
    const GA = new Uint8Array(N * N * 4 * LG.length), GB = new Uint8Array(GA.length), Q = N * N * 4, S = []; for (let i = 0; i < LG.length; i++) { const [A, B] = await scan(LG[i].n, !LG[i].vel); GA.set(A, i * Q); GB.set(B, i * Q); if (LG[i].vel) S[i] = [A, B]; if (LG[i].n === 'beton') S.beton = [A, B]; }
    stuur('grond', GA, GB, N, N, LG.length);
    { const p = plaat({ mobiel }); stuur('blad', p.a, p.b, p.w, p.h, 1); }
    { const TQ = NT * NT * 4, a = new Uint8Array(TQ * VERF_.length), b = new Uint8Array(a.length); VERF_.forEach(([l, nr], i) => legTegel(S[l][0], S[l][1], N, LG[l].vel, LG[l].cel, nr, NT, a, b, i * TQ)); stuur('verband', a, b, NT, NT, VERF_.length); }
    const WA = new Uint8Array(Q * WL.length), WB = new Uint8Array(WA.length); for (let i = 0; i < WL.length; i++) { const n = WL[i], o = i * Q; if (WAND[n]) { const w = bladwand({ N }, n); WA.set(w.a, o); WB.set(w.b, o); WANDEN.delete(n); }
      else if (n === 'beton') { WA.set(S.beton[0], o); WB.set(S.beton[1], o); } else if (n === 'steen') { const [A, B] = await scan('baksteen', false), a = new Uint8Array(Q), b = new Uint8Array(Q); legTegel(A, B, N, [4, 12], [.22, .06], 0, N, a, b, 0); WA.set(a, o); WB.set(b, o); }
      else { const H = new Float32Array(N * N), hout = n === 'hout', TP = Array.from({ length: 12 }, (_, k) => [hek(k, 3), hek(k, 5), hek(k, 9)]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * 12, v = y / N, k = u | 0, f = u - k; let h; if (hout) { const t = TP[k], bocht = (ruis(k * 9 + .5, v * 3, 1) - .5) * .5, w = ruis((f + bocht) * (9 + 9 * t[0]) + k * 31, v * 1.5 + t[1] * 40, 2), fijn = ruis(f * 60 + k * 77, v * 9, 3); h = .5 + (w - .5) * .55 + (fijn - .5) * .35; const kn = Math.hypot((f - .2 - .6 * t[1]) * 1.6, (v - t[2]) * 12); if (kn < .3) h -= (.3 - kn) * 1.6; } else h = .5 + (ruis(x / N * 40, y / N * 40, 4) - .5) * .12; H[y * N + x] = h; }
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = o + i * 4, h = H[i], k = x / N * 12 | 0, l = hout ? .4 * (.62 + .76 * h) * (.88 + .24 * TP[k][2]) : .4 * (.96 + .08 * h), g = hout ? [1.06, 1, .9] : [1, 1, 1], s = v => SRGB(v); WA[j] = s(l * g[0]); WA[j + 1] = s(l * g[1]); WA[j + 2] = s(l * g[2]); WA[j + 3] = 255; const dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], f = hout ? 160 : 30; WB[j] = klem(128 - dx * f, 0, 255); WB[j + 1] = klem(128 - dy * f, 0, 255); WB[j + 2] = hout ? 200 : 120; WB[j + 3] = hout ? 170 + 85 * h : 255; } } }
    stuur('wand', WA, WB, N, N, WL.length); postMessage({ t: 'klaar' }); close(); }

  // ============ 4. draad 'bouw': gegevens en terrein
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const oppRing = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
  const inRing = (r, x, y) => { let u = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) u = !u; return u; };
  const inVlak = (g, x, y) => { if (x < g.x0 || x > g.x1 || y < g.y0 || y > g.y1 || !inRing(g.V[0], x, y)) return false; for (let i = 1; i < g.V.length; i++) if (inRing(g.V[i], x, y)) return false; return true; };
  let MOB = false, DB = 42, DUN = 1; // DB = hoe ver de losse blaadjes reiken

  // terrein: alle driehoeken uit terrein.json rond het dorp, op de kaart, in een rooster van 9 m (zelfde afspraak als wereld.js: de hoogste driehoek telt)
  const TR = { x0: -430, y0: 370, n: 204, m: 184, q: 9, P: null, S: null, L: null };
  function maakTerrein(TER, masker) {
    // De vaste grens bij x=1406 liet de vloeren voor de loodsen en de
    // zuidelijke erven weg. Zelfde rasterfase, ook met grotere meetgrenzen.
    if(masker && Number.isFinite(masker.x0) && Number.isFinite(masker.y0)){
      const q=TR.q, x1=Math.max(TR.x0+TR.n*q,masker.x0+masker.nx*masker.s);
      const y1=Math.max(TR.y0+TR.m*q,masker.y0+masker.ny*masker.s);
      TR.x0-=q*Math.max(0,Math.ceil((TR.x0-masker.x0)/q));
      TR.y0-=q*Math.max(0,Math.ceil((TR.y0-masker.y0)/q));
      TR.n=Math.ceil((x1-TR.x0)/q);TR.m=Math.ceil((y1-TR.y0)/q);
    }
    const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }, uit = []; const X1 = TR.x0 + TR.n * TR.q, Y1 = TR.y0 + TR.m * TR.q;
    for (const d of TER) { if (d.m === 'muurtje' || d.x > X1 || d.y > Y1) continue; const q = new Uint16Array(b64(d.p)), h = d.hs || .002, I = d.n > 65535 ? new Uint32Array(b64(d.i)) : new Uint16Array(b64(d.i));
      for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = d.x + q[a] * d.s, ay = d.y + q[a + 1] * d.s, bx = d.x + q[b] * d.s, by = d.y + q[b + 1] * d.s, cx = d.x + q[c] * d.s, cy = d.y + q[c + 1] * d.s; if (Math.max(ax, bx, cx) < TR.x0 || Math.min(ax, bx, cx) > X1 || Math.max(ay, by, cy) < TR.y0 || Math.min(ay, by, cy) > Y1) continue; const o = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(o) < 1e-4) continue; const az = q[a + 2] * h - 6, bz = q[b + 2] * h - 6, cz = q[c + 2] * h - 6; if (o > 0) uit.push(ax, ay, az, bx, by, bz, cx, cy, cz); else uit.push(ax, ay, az, cx, cy, cz, bx, by, bz); } }
    const P = TR.P = new Float64Array(uit), N = P.length / 9, S = TR.S = new Uint32Array(TR.n * TR.m + 1), doe = f => { for (let t = 0; t < N; t++) { const o = t * 9, i0 = Math.max(0, Math.floor((Math.min(P[o], P[o + 3], P[o + 6]) - TR.x0) / TR.q)), i1 = Math.min(TR.n - 1, Math.floor((Math.max(P[o], P[o + 3], P[o + 6]) - TR.x0) / TR.q)), j0 = Math.max(0, Math.floor((Math.min(P[o + 1], P[o + 4], P[o + 7]) - TR.y0) / TR.q)), j1 = Math.min(TR.m - 1, Math.floor((Math.max(P[o + 1], P[o + 4], P[o + 7]) - TR.y0) / TR.q)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(i * TR.m + j, t); } };
    doe(k => { S[k + 1]++; }); for (let i = 0; i < TR.n * TR.m; i++) S[i + 1] += S[i]; const L = TR.L = new Uint32Array(S[TR.n * TR.m]), v = S.slice(); doe((k, t) => { L[v[k]++] = t; }); TR.st = new Uint32Array(N); TR.nr = 0; const D = TR.D = new Float32Array(N * 4); for (let t = 0, o = 0; t < N; t++, o += 9) { D[t * 4] = Math.min(P[o], P[o + 3], P[o + 6]); D[t * 4 + 1] = Math.min(P[o + 1], P[o + 4], P[o + 7]); D[t * 4 + 2] = Math.max(P[o], P[o + 3], P[o + 6]); D[t * 4 + 3] = Math.max(P[o + 1], P[o + 4], P[o + 7]); } }
  // Bij de gevelrand kan de grondmeting een paar cm ophouden. Laat een
  // hekpaal of een hoek van een tuin dan op de dichtstbijzijnde terreinkant
  // rusten. Alleen binnen 25 cm en uitsluitend als de driehoekproef niets vond.
  function hoogteRand(x,y){
    const t=TR,p=t.P,r=.25;
    let beste=r*r,h=-99;
    const i0=Math.max(0,Math.floor((x-t.x0-r)/t.q)),i1=Math.min(t.n-1,Math.floor((x-t.x0+r)/t.q));
    const j0=Math.max(0,Math.floor((y-t.y0-r)/t.q)),j1=Math.min(t.m-1,Math.floor((y-t.y0+r)/t.q));
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
      const k=i*t.m+j;
      for(let q=t.S[k];q<t.S[k+1];q++){
        const id=t.L[q],d=id*4,D=t.D;
        if(D[d]-r>x||D[d+1]-r>y||D[d+2]+r<x||D[d+3]+r<y)continue;
        for(let l=0;l<3;l++){
          const a=id*9+3*l,b=id*9+3*((l+1)%3),u=p[b]-p[a],v=p[b+1]-p[a+1];
          const dx=x-p[a],dy=y-p[a+1],f=Math.min(1,Math.max(0,(dx*u+dy*v)/(u*u+v*v||1)));
          const af=(dx-u*f)**2+(dy-v*f)**2;
          if(af>beste)continue;
          const z=p[a+2]+f*(p[b+2]-p[a+2]);
          if(af<beste||z>h){h=z;beste=af}
        }
      }
    }
    return h > -50 ? h : 0;
  }
  const hoogte = (x, y) => { const i = Math.floor((x - TR.x0) / TR.q), j = Math.floor((y - TR.y0) / TR.q); if (i < 0 || j < 0 || i >= TR.n || j >= TR.m) return 0; let h = -99; const k = i * TR.m + j, P = TR.P; for (let q = TR.S[k], e = TR.S[k + 1]; q < e; q++) { const o = TR.L[q] * 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], px = x - P[o], py = y - P[o + 1], d = ux * vy - uy * vx, s = (px * vy - py * vx) / d, r = (ux * py - uy * px) / d; if (s >= -.001 && r >= -.001 && s + r <= 1.001) { const w = P[o + 2] + s * (P[o + 5] - P[o + 2]) + r * (P[o + 8] - P[o + 2]); if (w > h) h = w; } } return h > -50 ? h : hoogteRand(x,y); };

  // gegevens: van cm in blokken naar meters op de kaart
  const G = [], H = [], PL = [], SC = [], DI = [], GR = new Map(), GC = 6, gk = (i, j) => i * 4096 + j; // GR = welke grondvlakken raken dit vak van 6 m?
  function pakUit(D) {
    const kl = i => '#' + D.kl[i], VB = { halfsteens: 0, recht: 1, wild: 0, elleboog: 3, keper: 3, blok: 4 }, doos = g => { g.x0 = g.y0 = 1e9; g.x1 = g.y1 = -1e9; for (const [x, y] of g.V[0]) { g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.y0 = Math.min(g.y0, y); g.y1 = Math.max(g.y1, y); } return g; };
    for (const [bi, bj, g, h, p, s, d] of D.blokken) { const ox = D.x0 + bi * D.blok, oy = D.y0 + bj * D.blok, ring = a => { const r = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; r.push([ox + x / 100, oy + y / 100]); } return r; };
      for (const [so, k, bz, x, ...r] of g) { const n = D.grond[so], o = doos({ s: n, kh: kl(k), bz, V: r.map(ring) }); if (Array.isArray(x)) { if (x.length > 2) { const l = x[0] / 1000, b = x[1] / 1000; o.naam = n === 'tegel' || l / b < 1.35 ? 'tegel' : l / b < 2.6 ? 'betonsteen' : b < .058 ? 'klinker_waal' : 'klinker'; const v = D.verband[x[2]]; o.nr = o.naam === 'tegel' && v === 'blok' ? 1 : VB[v] ?? 0; o.cel = [l, b].map(q => q + (o.naam === 'tegel' ? .003 : .002)); if (o.nr > 2 && Math.round(o.cel[0] / o.cel[1]) < 2) o.nr = 0; o.hoek = (x[3] / 10 + (v === 'keper' ? 45 : 0)) * Math.PI / 180; o.nul = [ox + x[4] / 100, oy + x[5] / 100]; } else if (n === 'grind') o.km = x; else { o.el = x[0] / 1000; o.hoogte = x[1] / 100; } } else o.x = x;
        o.lift = LAAG[n] + (o.hoogte || 0); o.nr_ = G.length; G.push(o); if (n !== 'band' && n !== 'goot') for (let i = Math.floor(o.x0 / GC); i <= Math.floor(o.x1 / GC); i++) for (let j = Math.floor(o.y0 / GC); j <= Math.floor(o.y1 / GC); j++) { const q = gk(i + 99, j); let l = GR.get(q); if (!l) GR.set(q, l = []); l.push(o); } }
      for (const [so, k, bz, b, hh, st, ge, di, l] of h) H.push({ soort: D.haag[so], kh: kl(k), bz, b: b / 100, h: hh / 100, strak: st / 100, gesloten: !!ge, dichtheid: di / 100, lijn: ring(l) });
      for (const [so, k, bz, x, y, r, hh, wg] of p) PL.push({ soort: D.plant[so], kh: kl(k), bz, x: ox + x / 100, y: oy + y / 100, r: r / 100, h: hh / 100, wg });
      for (const [so, k, bz, hh, l, pa] of s) { const q = { soort: D.scheiding[so], kh: kl(k), bz, h: hh / 100, lijn: ring(l) }; if (pa) { q.palen = []; for (let i = 0; i < pa.length; i += 2) q.palen.push([ox + pa[i] / 100, oy + pa[i + 1] / 100]); } SC.push(q); }
      for (const q of d) DI.push(q); } }
  const rondom = (x, y) => GR.get(gk(Math.floor(x / GC) + 99, Math.floor(y / GC))) || [], welk = (x, y) => { let b = null; for (const g of rondom(x, y)) if ((!b || g.lift > b.lift) && inVlak(g, x, y)) b = g; return b; };
  const ZG = (x, y, g) => hoogte(x, y) + (g ? g.lift : 0), ZT = (x, y) => { const g = welk(x, y); return hoogte(x, y) + (g ? g.lift - .004 : .006); }; // ZT: voet van planten, hagen en schuttingen, op wat er echt ligt

  // ============ 5. grond
  class GrondNet { constructor() { this.P = []; this.N = []; this.U = []; this.S = []; this.M = []; this.C = []; this.I = []; this.n = 0; }
    punt(x, y, z, n, u, v, s, k) { this.P.push(x - CX, z, CY - y); this.N.push(n[0] * 127, n[2] * 127, -n[1] * 127, 0); this.U.push(u, v); this.S.push(s.laag, s.nr, s.vb || 0, s.bf); this.M.push(s.L, s.W); this.C.push(k[0] * 65535, k[1] * 65535, k[2] * 65535, s.voeg * 65535); return this.n++; } }
  const kleurVan = new Map();
  function grondKleur(g) { // [kleur van het materiaal, helderheid van de voeg t.o.v. de steen]
    const naam = g.s === 'band' || g.s === 'goot' ? 'tegel' : g.naam || (LI[g.s] === undefined ? 'beton' : g.s), sl = g.s + naam + g.kh; let c = kleurVan.get(sl); if (c) return c; const l = LG[LI[naam]]; let k = foto(hexLin(tint(g.kh, g.s)), true, l.licht, false, l.fris || 1), voeg = 1;
    if (l.vd) { let vk = l.voegK; if (naam === 'tegel') { vk = foto(hexLin('#' + [1, 3, 5].map(i => Math.min(224, Math.round(parseInt(g.kh.slice(i, i + 2), 16) * .84)).toString(16).padStart(2, '0')).join('')), true, l.licht, false, 1); voeg = klem(vk[1] / k[1], 0, 1); } k = k.map((v, i) => Math.max(.004, (v - vk[i] * l.vd) / (1 - l.vd))); }
    const bf = klem(bontheid(hexLin(g.kh)) / l.bont0, .35, 1) ** 2 * 255; kleurVan.set(sl, c = { naam, k, voeg, bf }); return c; }
  const verfNr = (laag, nr) => Math.max(0, VERF_.findIndex(q => q[0] === laag && q[1] === nr));
  const MUUR = new Map(), zetMuren = M => { for (let i = 0; i < M.length; i += 4) { const q = [M[i], M[i + 1], M[i + 2], M[i + 3]]; for (let a = Math.floor(Math.min(q[0], q[2]) / 8); a <= Math.floor(Math.max(q[0], q[2]) / 8); a++) for (let b = Math.floor(Math.min(q[1], q[3]) / 8); b <= Math.floor(Math.max(q[1], q[3]) / 8); b++) { const k = gk(a + 99, b); let l = MUUR.get(k); if (!l) MUUR.set(k, l = []); l.push(q); } } };
  const T2 = (x, y) => new THREE.Vector2(x, y);
  // veelhoek precies op de driehoeken van het terrein gesneden: elk stuk ligt even hoog boven de grond en er zijn niet meer driehoeken dan nodig
  let VLAK = .002; // m; op de telefoon ruimer
  function legVlak(B, g) {
    const { naam, k, voeg, bf } = grondKleur(g), steen = LG[LI[naam]].vel, s = { laag: LI[naam], nr: g.s === 'aarde' ? Math.round(bedGrens((g.x || 0) / 100) * 255) : g.nr || 0, vb: verfNr(LI[naam], g.nr || 0), bf, L: 0, W: 0, voeg: steen ? voeg : 1 }, cel = steen ? g.cel : LG[LI[naam]].cel.map(v => v * (g.km ? klem((g.km[0] + g.km[1]) / 36, .8, 2.4) : 1)); // de foto toont korrels van 8 tot 28 mm: grover grind is dezelfde foto op ware grootte
    s.L = cel[0] * 1e4; s.W = cel[1] * 1e4; const ca = steen ? Math.cos(g.hoek) : 1, sa = steen ? Math.sin(g.hoek) : 0, ox = steen ? g.nul[0] : CX, oy = steen ? g.nul[1] : CY;
    const V = g.V.map((r, i) => ((oppRing(r) > 0) === (i === 0) ? r : r.slice().reverse()).map(q => T2(q[0], q[1]))), al = V.flat(), P = TR.P, punten = new Map(), som = [];
    const punt = (x, y, z, n) => { const sl = Math.round((x - g.x0) * 500) * 400009 + Math.round((y - g.y0) * 500); const oud = punten.get(sl); if (oud !== undefined && Math.abs(B.P[oud * 3 + 1] - z) < .004) { const m = som[oud - som.basis]; m[0] += n[0]; m[1] += n[1]; m[2] += n[2]; return oud; } const dx = x - ox, dy = y - oy, i = B.punt(x, y, z, n, dx * ca + dy * sa, dy * ca - dx * sa, s, k); if (oud === undefined) punten.set(sl, i); if (som.basis === undefined) som.basis = i; som.push([...n]); return i; };
    let D; try { D = THREE.ShapeUtils.triangulateShape(V[0], V.slice(1)); } catch (e) { return; }
    for (const t of D) { let a = al[t[0]], b = al[t[1]], c = al[t[2]]; const o = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(o) < 1e-5) continue; if (o < 0) [b, c] = [c, b]; const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y), st = ++TR.nr, DD = TR.D, ax_ = a.x, ay_ = a.y, bx_ = b.x, by_ = b.y, cx_ = c.x, cy_ = c.y, E0 = bx_ - ax_, E1 = by_ - ay_, E2 = cx_ - bx_, E3 = cy_ - by_, E4 = ax_ - cx_, E5 = ay_ - cy_, STUK = [], ho = [NaN, NaN, NaN];
      for (let i = Math.max(0, Math.floor((x0 - TR.x0) / TR.q)); i <= Math.min(TR.n - 1, Math.floor((x1 - TR.x0) / TR.q)); i++) for (let j = Math.max(0, Math.floor((y0 - TR.y0) / TR.q)); j <= Math.min(TR.m - 1, Math.floor((y1 - TR.y0) / TR.q)); j++) { const c0 = i * TR.m + j; for (let q = TR.S[c0], e = TR.S[c0 + 1]; q < e; q++) { const tt = TR.L[q]; if (TR.st[tt] === st) continue; TR.st[tt] = st; const D4 = tt * 4; if (DD[D4 + 2] <= x0 || DD[D4] >= x1 || DD[D4 + 3] <= y0 || DD[D4 + 1] >= y1) continue; const w = tt * 9, p0 = P[w], p1 = P[w + 1], p3 = P[w + 3], p4 = P[w + 4], p6 = P[w + 6], p7 = P[w + 7];
        if (E0 * (p1 - ay_) - E1 * (p0 - ax_) <= 0 && E0 * (p4 - ay_) - E1 * (p3 - ax_) <= 0 && E0 * (p7 - ay_) - E1 * (p6 - ax_) <= 0 || E2 * (p1 - by_) - E3 * (p0 - bx_) <= 0 && E2 * (p4 - by_) - E3 * (p3 - bx_) <= 0 && E2 * (p7 - by_) - E3 * (p6 - bx_) <= 0 || E4 * (p1 - cy_) - E5 * (p0 - cx_) <= 0 && E4 * (p4 - cy_) - E5 * (p3 - cx_) <= 0 && E4 * (p7 - cy_) - E5 * (p6 - cx_) <= 0) continue; // helemaal buiten een van de drie zijden
        let F = [a.x, a.y, b.x, b.y, c.x, c.y]; for (let r = 0; r < 9 && F.length; r += 3) { const e1 = (r + 3) % 9, ax = P[w + r], ay = P[w + r + 1], ux = P[w + e1] - ax, uy = P[w + e1 + 1] - ay, U = []; const n = F.length; let px = F[n - 2], py = F[n - 1], d0 = ux * (py - ay) - uy * (px - ax); for (let m = 0; m < n; m += 2) { const qx = F[m], qy = F[m + 1], d1 = ux * (qy - ay) - uy * (qx - ax); if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) { const f = d0 / (d0 - d1); U.push(px + (qx - px) * f, py + (qy - py) * f); } if (d1 >= 0) U.push(qx, qy); px = qx; py = qy; d0 = d1; } F = U; }
        if (F.length < 6) continue; let op = 0; for (let m = 2; m + 3 < F.length; m += 2) op += (F[m] - F[0]) * (F[m + 3] - F[1]) - (F[m + 1] - F[1]) * (F[m + 2] - F[0]); if (op < 2e-5) continue;
        const ux = P[w + 3] - P[w], uy = P[w + 4] - P[w + 1], uz = P[w + 5] - P[w + 2], vx = P[w + 6] - P[w], vy = P[w + 7] - P[w + 1], vz = P[w + 8] - P[w + 2], nz = ux * vy - uy * vx, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, N = nrm([nx, ny, nz]).map(v => v * op), Z = []; for (let m = 0; m < F.length; m += 2) { const z = P[w + 2] - (nx * (F[m] - P[w]) + ny * (F[m + 1] - P[w + 1])) / nz; Z.push(z); [a, b, c].forEach((h, i) => { if (Math.abs(F[m] - h.x) + Math.abs(F[m + 1] - h.y) < 1e-6) ho[i] = z; }); } STUK.push([F, Z, N]); } }
      // ligt het terrein onder deze driehoek vlak (op VLAK m na), dan is een driehoek genoeg; anders elk stukje van het terrein apart
      if (STUK.length > 1 && ho.every(z => z === z)) { const O = E0 * -E5 + E1 * E4, zx = ((ho[1] - ho[0]) * -E5 + (ho[2] - ho[0]) * -E1) / O, zy = ((ho[2] - ho[0]) * E0 + (ho[1] - ho[0]) * E4) / O; if (STUK.every(([F, Z]) => Z.every((z, i) => Math.abs(ho[0] + (F[i * 2] - ax_) * zx + (F[i * 2 + 1] - ay_) * zy - z) < VLAK))) { const N = nrm([-zx, -zy, 1]).map(v => v * Math.abs(o)); B.I.push(punt(ax_, ay_, ho[0] + g.lift, N), punt(bx_, by_, ho[1] + g.lift, N), punt(cx_, cy_, ho[2] + g.lift, N)); continue; } }
      for (const [F, Z, N] of STUK) { const J = Z.map((z, i) => punt(F[i * 2], F[i * 2 + 1], z + g.lift, N)); for (let m = 1; m + 1 < J.length; m++) if (J[0] !== J[m] && J[m] !== J[m + 1] && J[0] !== J[m + 1]) B.I.push(J[0], J[m], J[m + 1]); } }
    som.forEach((n, i) => { const m = nrm(n), o = (som.basis + i) * 4; B.N[o] = m[0] * 127; B.N[o + 1] = m[2] * 127; B.N[o + 2] = -m[1] * 127; }); }
  // band als strook: een veelhoek met even veel punten aan beide lange kanten -> [[links, rechts], ..]
  function bandStrook(poly) { const N = poly.length; if (N % 2) return null; let best = 1e9, bs = 0; for (let s = 0; s < N; s++) { let d = 0; for (let i = 0; i < N / 2; i++) { const a = poly[(s + i) % N], b = poly[(s - 1 - i + 2 * N) % N]; d = Math.max(d, Math.hypot(a[0] - b[0], a[1] - b[1])); } if (d < best) { best = d; bs = s; } } const u = []; for (let i = 0; i < N / 2; i++) u.push([poly[(bs + i) % N], poly[(bs - 1 - i + 2 * N) % N]]); return u; }
  function legBand(B, g) { const S = bandStrook(g.V[0]); if (!S || S.length < 2) { g.cel = [1, .3]; g.hoek = 0; g.nul = g.V[0][0]; g.nr = 1; return legVlak(B, g); } const { k, voeg, bf } = grondKleur(g), s = { laag: LI.tegel, nr: 1, vb: verfNr(LI.tegel, 1), bf, L: 1e4, W: 3e3, voeg }, kz = k.map(v => v * .8), el = g.el || 1; let s0 = 0;
    for (let i = 0; i + 1 < S.length; i++) { const [a, b] = S[i], [c, d] = S[i + 1], L = Math.hypot(c[0] - a[0] + d[0] - b[0], c[1] - a[1] + d[1] - b[1]) / 2; if (L < .01) continue; const n = Math.max(1, Math.ceil(L / 2.5)), dw = nrm([b[0] - a[0], b[1] - a[1], 0]), om = (c[0] - a[0]) * dw[1] - (c[1] - a[1]) * dw[0] < 0, rij = t => { const p = (f, h) => { const x = meng(meng(a[0], c[0], t), meng(b[0], d[0], t), f), y = meng(meng(a[1], c[1], t), meng(b[1], d[1], t), f); return [x, y, h]; }, l = p(0), r = p(1), z = hoogte((l[0] + r[0]) / 2, (l[1] + r[1]) / 2) + g.lift; return [l, r, z, (s0 + L * t) / el]; }; let v = rij(0);
      for (let j = 0; j < n; j++) { const w = rij((j + 1) / n), vier = (p, q, r, t, N, v0, v1, kk) => { const J = [[p, v[3], v0], [q, w[3], v0], [r, w[3], v1], [t, v[3], v1]].map(([e, u, x]) => B.punt(e[0], e[1], e[2], N, u, x, s, kk)); if (om) B.I.push(J[0], J[2], J[1], J[0], J[3], J[2]); else B.I.push(J[0], J[1], J[2], J[0], J[2], J[3]); }, op = (q, z, h) => [q[0], q[1], z + h], dik = g.s === 'goot' ? .03 : .07;
        vier(op(v[0], v[2], 0), op(w[0], w[2], 0), op(w[1], w[2], 0), op(v[1], v[2], 0), [0, 0, 1], .03, .27, k); vier(op(v[0], v[2], -dik), op(w[0], w[2], -dik), op(w[0], w[2], 0), op(v[0], v[2], 0), nrm([-dw[0], -dw[1], .35]), .03, .05, kz); vier(op(v[1], v[2], 0), op(w[1], w[2], 0), op(w[1], w[2], -dik), op(v[1], v[2], -dik), nrm([dw[0], dw[1], .35]), .25, .27, kz); v = w; } s0 += L; } }

  // ============ 6. alles wat staat: een net voor bladwanden, hout, beton en verf; en kaartjes voor losse takjes en planten
  class Net { constructor() { this.P = []; this.N = []; this.U = []; this.S = []; this.C = []; this.I = []; this.n = 0; this.laag = 0; this.uit = 0; this.dicht = 0; } // uit = cm dat het punt in de verte naar buiten schuift; dicht = 1: donkerder zodra er takjes voor hangen
    punt(x, y, z, n, u, v, c) { this.P.push(x - CX, z, CY - y); this.N.push(n[0] * 127, n[2] * 127, -n[1] * 127, 0); this.U.push(u, v); this.S.push(this.laag, klem(Math.round(this.uit * 100), 0, 255), this.dicht, 0); this.C.push(c[0] * 65535, c[1] * 65535, c[2] * 65535, 65535); return this.n++; }
    drie(a, b, c) { this.I.push(a, b, c); }
    vier(a, b, c, d, n, uv, k, kwart) { const i = this.punt(...a, n, uv[0], uv[1], k); this.punt(...b, n, uv[kwart ? 0 : 2], uv[kwart ? 3 : 1], k); this.punt(...c, n, uv[2], uv[3], k); this.punt(...d, n, uv[kwart ? 2 : 0], uv[kwart ? 1 : 3], k); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); } }
  // VK = lijst van alle vakjes van de bladplaat; de shader krijgt dezelfde lijst
  const VK = [], VKI = {}; for (const [n, v] of Object.entries(VAK)) { VKI[n] = VK.length; for (let i = 0; i < (v[4] || 1); i++) VK.push(vakUV(n, i)); }
  const vak = (n, r) => VKI[n] + (r * (VAK[n][4] || 1) | 0);
  class Kaarten { constructor(cap = 256) { this.n = 0; this.cap = cap; this.P = new Float32Array(cap * 3); this.D = new Int8Array(cap * 8); this.M = new Uint16Array(cap * 2); this.C = new Uint16Array(cap * 4); this.V = new Uint8Array(cap * 4); } // plek, steel en dwarsrichting, maat (0,1 mm), kleur (/4), [vak, soort, toeval]
    groei() { this.cap *= 2; for (const [k, T, m] of [['P', Float32Array, 3], ['D', Int8Array, 8], ['M', Uint16Array, 2], ['C', Uint16Array, 4], ['V', Uint8Array, 4]]) { const a = new T(this.cap * m); a.set(this[k]); this[k] = a; } }
    zet(x, y, z, op, dw, b, h, c, vk, soort, r = 0, kans = 0) { if (this.n === this.cap) this.groei(); const n = this.n++, { P, D, M, C, V } = this, d = n * 8, q = n * 4; P[n * 3] = x - CX; P[n * 3 + 1] = z; P[n * 3 + 2] = CY - y; D[d] = op[0] * 127; D[d + 1] = op[2] * 127; D[d + 2] = -op[1] * 127; D[d + 4] = dw[0] * 127; D[d + 5] = dw[2] * 127; D[d + 6] = -dw[1] * 127; M[n * 2] = b * 1e4; M[n * 2 + 1] = h * 1e4; for (let k = 0; k < 3; k++) C[q + k] = klem(c[k] * 16384, 0, 65535); V[q] = vk; V[q + 1] = soort; V[q + 2] = r * 255; V[q + 3] = kans * 255; }
    neem(z, i) { const n = this.n++; for (let k = 0; k < 3; k++) this.P[n * 3 + k] = z.P[i * 3 + k]; for (let k = 0; k < 8; k++) this.D[n * 8 + k] = z.D[i * 8 + k]; for (let k = 0; k < 2; k++) this.M[n * 2 + k] = z.M[i * 2 + k]; for (let k = 0; k < 4; k++) { this.C[n * 4 + k] = z.C[i * 4 + k]; this.V[n * 4 + k] = z.V[i * 4 + k]; } }
    door(R) { // door elkaar schudden en in het vierde byte zetten hoe ver naar achter: verderop tekent de pagina alleen het eerste deel
      const n = this.n, uit = new Kaarten(Math.max(1, n)), I = Uint32Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = R() * (i + 1) | 0, t = I[i]; I[i] = I[j]; I[j] = t; } for (let i = 0; i < n; i++) { uit.neem(this, I[i]); uit.V[i * 4 + 3] = i / n * 255; } return uit; }
    pak() { const n = this.n; return { n, P: this.P.slice(0, n * 3), D: this.D.slice(0, n * 8), M: this.M.slice(0, n * 2), C: this.C.slice(0, n * 4), V: this.V.slice(0, n * 4) }; } }
  // dwarsrichting voor een takje dat uit een huid met normaal n steekt: op = tussen n en een raaklijn onder hoek a, voorkant van het kaartje naar buiten
  const KNIK = Math.PI * .22;
  function schuinOp(n, a, scheef) { const h = Math.abs(n[2]) > .9 ? [1, 0, 0] : [0, 0, 1], t1 = nrm(kruis(h, n)), t2 = kruis(n, t1), c = Math.cos(a), s = Math.sin(a), cs = Math.cos(scheef), ss = Math.sin(scheef), op = [0, 1, 2].map(i => n[i] * cs + (t1[i] * c + t2[i] * s) * ss), dw = nrm(kruis(op, n)); return [op, dw]; }
  const wandKleur = new Map(), bladWand = (hx, l = .84, fr = .82) => { const sl = hx + l; let c = wandKleur.get(sl); if (!c) wandKleur.set(sl, c = foto(hexLin(hx), false, l, false, fr)); return c; }, BLAD = 1.035, bladKaart = hx => bladWand(hx).map(v => v / MIDDEN * BLAD), verfKleur = (hx, f = 1) => foto(hexLin(hx), false, 1).map(v => v * f), BEDGROEN = ['#667a42', '#74803f', '#5c7046'];

  // elk stuk groen een eigen tint (grijsgroen, donker, olijf of licht) en doffer; bruin blad (rode beuk) blijft. Binnen een haag: voller en ijler, met verdroogde plekken
  const eigenGroen = (c, zaad) => { if (!(c[1] > c[0])) return c; const l = .3 * c[0] + .6 * c[1] + .1 * c[2], q = hek(zaad, zaad >>> 9, 61), k = q < .2 ? [.9, .97, 1.18] : q < .4 ? [.78, .8, .82] : q < .57 ? [1.18, 1.04, .8] : q < .68 ? [1.12, 1.12, 1.18] : [1, 1, 1]; return c.map((v, i) => meng(l, v, .93) * k[i]); };
  const hegIn = (x, y, z) => ruis(x * 1.1, y * 1.1, z * 1.5 + 3); // waar de haag bol staat (1) of terugwijkt (0): de vorm en het donker lezen dit allebei
  const hegVlek = (c, x, y, z) => { const vol = (.62 + .76 * hegIn(x, y, z)) * (1 - .42 * glad(.64, .8, ruis(x * 4.3, y * 4.3, z * 5 + 21))), d = glad(.66, .82, ruis(x * 2.3, y * 2.3, z * 3 + 11) * .65 + ruis(x * 7, y * 7, z * 8) * .35) * .55; return [c[0] * vol * (1 + .38 * d), c[1] * vol * (1 - .08 * d), c[2] * vol * (1 - .22 * d)]; }; // hol en ijl = donker, hier en daar verdroogd blad

  // ============ 7. hagen
  const TAK = { buxus: { dicht: 62, bij: 380 }, liguster: { dicht: 42, bij: 165 }, beuk: { dicht: 40, bij: 130 }, klimop: { dicht: 40, bij: 110 }, conifeer: { dicht: 48, bij: 200 }, struik: { dicht: 44, bij: 170 } }; // takjes per m2 haaghuid
  function lijnGlad(L, dicht, stap) { // punten met normaal en lengte; hoeken blijven staan, lange stukken worden verdeeld
    const P = []; for (const q of L) if (!P.length || Math.hypot(q[0] - P[P.length - 1][0], q[1] - P[P.length - 1][1]) > .04) P.push(q); if (dicht && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < .04) P.pop(); const n = P.length, U = []; let s = 0; if (n < 2) return null;
    const ri = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const pt = i => { const q = P[i], v = dicht ? P[(i - 1 + n) % n] : P[i - 1], w = dicht ? P[(i + 1) % n] : P[i + 1], a = v ? ri(v, q) : ri(q, w), b = w ? ri(q, w) : a, m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m) || 1, t = [m[0] / l, m[1] / l], c = Math.max(.6, t[0] * a[0] + t[1] * a[1]); return { x: q[0], y: q[1], t, n: [t[1] / c, -t[0] / c] }; };
    const e = dicht ? n : n - 1; for (let i = 0; i < e; i++) { const a = pt(i), b = pt((i + 1) % n), l = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(1, Math.round(l / stap)); for (let j = 0; j < m; j++) { const f = j / m, r = ri([a.x, a.y], [b.x, b.y]), g = Math.min(f, 1 - f) * l, h = 1 - glad(0, .12, g), A = f < .5 ? a : b, nn = [meng(r[1], A.n[0], j === 0 ? 1 : h), meng(-r[0], A.n[1], j === 0 ? 1 : h)]; U.push({ x: meng(a.x, b.x, f), y: meng(a.y, b.y, f), n: nn, t: r, s: s + f * l }); } s += l; }
    const z = pt(dicht ? 0 : n - 1); U.push({ ...z, s }); return { U, L: s, dicht }; }
  function doorsnee(h, grof) { // van links onder over de top naar rechts onder: [o (-1..1), z, normaal opzij, normaal omhoog, booglengte]
    const b = h.b, H = h.h, r = Math.min(.056 + .077 * H, b * .395, H * .37), n = grof || H < .42 ? 1 : Math.max(2, Math.ceil((H - r) / .42)), P = [], smal = meng(.84,.966,klem(h.strak,0,1)); for (let i = 0; i <= n; i++) { const f = i / n; P.push([-(1 - f * (1 - smal)), (H - r) * f, -1, .05]); } if (!grof) P.push([-(smal - .6 * r / b), H - r * .3, -.707, .707]); P.push([-(smal - 2 * r / b), H, -.2, .98]); const k = grof || b < .45 ? 0 : Math.round(b / .35); for (let i = 1; i < k; i++) P.push([meng(-(smal - 2 * r / b), smal - 2 * r / b, i / k), H + .008, 0, 1]); const m = P.length; for (let i = m - 1 - (k > 1 ? k - 1 : 0); i >= 0; i--) P.push([-P[i][0], P[i][1], -P[i][2], P[i][3]]); let v = 0; P.forEach((q, i) => { if (i) v += Math.hypot((q[0] - P[i - 1][0]) * b / 2, q[1] - P[i - 1][1]); q[4] = v; }); return P; }
  function haagVorm(h) { // alles wat vaststaat over een haag, een keer uitgerekend
    if (h.v) return h.v; const los = 1 - klem(h.strak, 0, 1), ijl = klem(h.dichtheid, 0, 1), open = ijl < .8, A = open ? .1 : Math.min(.066 + los * .13, h.b * .225), soort = TAK[h.soort] ? h.soort : 'buxus', hx = tint(h.kh, soort === 'conifeer' ? 'conifeer' : 'haag'), zaad = Math.round(h.lijn[0][0] * 90) ^ Math.round(h.lijn[0][1] * 70);
    const V = h.v = { open, ijl, A, soort, laag: WI[soort], zaad, k: eigenGroen(bladWand(hx), zaad), kl: eigenGroen(bladKaart(hx), zaad), wild: .25 + .75 * Math.max(los, hek(zaad, zaad >>> 7, 62)), S: KAART[soort], T: TAK[soort], P: doorsnee(h, false), fijn: lijnGlad(h.lijn, h.gesloten, h.h > 1.2 ? .45 : .34) }; if (!V.fijn) return V; V.om = V.P[V.P.length - 1][4];
    const bult = (x, y, z) => (ruis(x * 2.1, y * 2.1, z * 2.6) - .5) * 1.3 * A + (ruis(x * 7, y * 7, z * 7 + 40) - .5) * A * .9;
    // plek op de huid: c = punt op de lijn, q = punt van de doorsnede, in_ = naar binnen, inz = smaller en lager bij de kopse kant (m)
    V.huid = (c, q, in_, inz = 0) => { const o = Math.sign(q[0]) * Math.max(0, Math.abs(q[0]) * h.b / 2 - inz * Math.min(1, Math.abs(q[0]) * 2)), nl = Math.hypot(...c.n) || 1; let x = c.x + c.n[0] * -o, y = c.y + c.n[1] * -o; const N = nrm([-c.n[0] / nl * q[2], -c.n[1] / nl * q[2], q[3]]), z0 = ZT(x, y) + .005, z = q[1] * (1 - inz / h.h), d = bult(x, y, z0 + z) * glad(0, .12, z + .03) - in_, golf = (hegIn(x, y, z0 + z) - .5) * Math.min(.2, h.b * .28) * glad(0, .2, z), kruin = ((ruis(x * 1.3, y * 1.3, 17) - .5) * 1.5 + (ruis(x * 4.6, y * 4.6, 3) - .5) * .7) * Math.min(.11, h.h * .1) * glad(h.h * .6, h.h, z) + (ruis(x * .65, y * .65, 29) - .5) * Math.min(.2, h.h * .15) * (.5 + los) * glad(h.h * .5, h.h, z); return [x + N[0] * (d + golf), y + N[1] * (d + golf), z0 + z + N[2] * d + kruin, N]; }; // kruin: een haag groeit nooit overal even hard
    V.licht = (x, y, z, v) => meng(.36, 1.04, Math.sqrt(klem(v / Math.min(.56, h.h), 0, 1))) * (.9 + .2 * ruis(x * 1.7, y * 1.7, z * 2)) * (.94 + .12 * ruis(x * .5, y * .5, 31));
    V.gat = (x, y, z) => open && ruis(x * 1.9, y * 1.9, z * 1.9 + 5) * .65 + ruis(x * 5, y * 5, z * 5) * .35 > .18 + ijl * .62 - .22 * glad(.55, 1, z / h.h);
    V.bij = (s) => { const U = V.fijn.U; s = klem(s, 0, V.fijn.L); let lo = 0, hi = U.length - 2; while (lo < hi) { const m = lo + hi + 1 >> 1; if (U[m].s <= s) lo = m; else hi = m - 1; } const a = U[lo], b = U[lo + 1], f = klem((s - a.s) / (b.s - a.s || 1), 0, 1); return { x: meng(a.x, b.x, f), y: meng(a.y, b.y, f), n: [meng(a.n[0], b.n[0], f), meng(a.n[1], b.n[1], f)], t: a.t, s }; };
    return V; }
  function haagWand(B, h, grof, i0 = 0, i1 = -1) { // dichte wand; kopse kant met een straal afgerond, de textuur loopt met de booglengte mee en wordt nergens uitgerekt
    const V = haagVorm(h); if (!V.fijn || V.open) return; const P = grof ? doorsnee(h, true) : V.P, lijn = grof ? lijnGlad(h.lijn, h.gesloten, 4) : V.fijn, in_ = grof ? Math.min(.045, h.b * .12) + V.A * .33 : Math.min(.019,h.b*.054), donker = grof ? .91 : .934, rij = [], UU = lijn.U, e1 = i1 < 0 ? UU.length - 1 : i1, U = UU.slice(i0, e1 + 1), kopA = !lijn.dicht && i0 === 0, kopB = !lijn.dicht && e1 === UU.length - 1, r = Math.min(.05, h.b * .22); B.laag = V.laag; B.uit = grof ? in_ : 0; B.dicht = grof ? 0 : 1;
    const zet = (c, inz, ds, u) => { const C = ds ? { ...c, x: c.x + c.t[0] * ds, y: c.y + c.t[1] * ds } : c; rij.push(P.map(q => { const [x, y, z, N0] = V.huid(C, q, in_, inz), sch = inz / r * .7, N = sch ? nrm([N0[0] * (1 - sch) - c.t[0] * Math.sign(ds || 1) * sch, N0[1] * (1 - sch) - c.t[1] * Math.sign(ds || 1) * sch, N0[2] * (1 - sch) + .05]) : N0, l = donker * V.licht(x, y, z, q[1]); return B.punt(x, y, z, N, u, q[4], hegVlek(V.k, x, y, z).map(w => w * l)); })); };
    { const a = U[0], b = U[U.length - 1]; if (kopA) { if (!grof) { zet(a, r, .001, -r * .57); zet(a, r * .29, r * .29, 0); zet(a, 0, r, r); } else zet(a, 0, .001, 0); } U.forEach((c, i) => { if (kopA && c.s <= r * 1.2 || kopB && c.s >= lijn.L - r * 1.2 || kopA && !i || kopB && i === U.length - 1) return; zet(c, 0, 0, c.s); }); if (kopB) { if (!grof) { zet(b, 0, -r, lijn.L - r); zet(b, r * .29, -r * .29, lijn.L); zet(b, r, -.001, lijn.L + r * .57); } else zet(b, 0, -.001, lijn.L); } }
    for (let i = 0; i + 1 < rij.length; i++) for (let j = 0; j + 1 < P.length; j++) { const a = rij[i][j], b = rij[i + 1][j], c = rij[i + 1][j + 1], d = rij[i][j + 1]; B.drie(a, b, c); B.drie(a, c, d); }
    for (const [q, om, c, doen] of [[rij[0], true, U[0], kopA], [rij[rij.length - 1], false, U[U.length - 1], kopB]]) { if (!doen) continue; const n = om ? [-c.t[0], -c.t[1], .05] : [c.t[0], c.t[1], .05], J = q.map((i, j) => B.punt(B.P[i * 3] + CX, CY - B.P[i * 3 + 2], B.P[i * 3 + 1], n, P[j][0] * h.b / 2 + (om ? 0 : 7), P[j][1], [B.C[i * 4] / 65535, B.C[i * 4 + 1] / 65535, B.C[i * 4 + 2] / 65535])); for (let j = 0, e = J.length - 1; j < e - 1 - j; j++) { const a = J[j], b = J[j + 1], c2 = J[e - 1 - j], d = J[e - j]; if (om) { B.drie(a, b, c2); B.drie(a, c2, d); } else { B.drie(a, c2, b); B.drie(a, d, c2); } } } }
  function haagTakjes(Z, h, dicht, f, soort, s0, s1, R) { // losse takjes op het stuk s0..s1 van de haag
    const V = haagVorm(h); if (!V.fijn) return; const { P, om, open, kl, S } = V, L = s1 - s0, eind = V.fijn.L;
    const takje = ([x, y, zz, N], hz) => { if (hz < .02 || open && V.gat(x, y, hz)) return; const a = R() < .6 ? Math.PI / 2 + (R() - .5) * 2 : R() * TAU, [op, dw] = schuinOp(N, a, meng(.62, 1.15, R())), s = S * f * (.79 + .49 * R()), l = V.licht(x, y, zz, hz) * (.78 + .4 * R()), geel = 1 + (R() - .5) * .12, d = open ? .12 : .435, bruin = open && R() < .4, kv = hegVlek(kl, x, y, zz), c = bruin ? [kl[0] * l * 1.02, kl[1] * l * .88, kl[2] * l * .7] : [kv[0] * l * geel, kv[1] * l, kv[2] * l / geel]; Z.zet(x - op[0] * s * d, y - op[1] * s * d, zz - op[2] * s * d, op, dw, s, s, c, open && R() < .3 ? VKI.twijg : vak(V.soort, R()), soort, R()); };
    for (let i = 0, n = kansrond(L * om * (open ? dicht * 1.6 : dicht), R); i < n; i++) { const s = meng(s0, s1, klem(R(), .002, .998)), v = R() * om; let m = 1; while (m < P.length - 1 && P[m][4] < v) m++; const p0 = P[m - 1], p1 = P[m], g = klem((v - p0[4]) / (p1[4] - p0[4] || 1), 0, 1), q = [0, 1, 2, 3].map(e => meng(p0[e], p1[e], g)); takje(V.huid(V.bij(s), q, 0), q[1]); }
    // langs de bovenranden extra takjes, anders zie je tegen de lucht een kale rand
    if (open) return; const ro = Math.max(...P.map(q => q[1] > h.h - .09 ? Math.abs(q[0]) : 0)); for (const zij of [-1, 1]) for (let i = 0, n = kansrond(L * Math.sqrt(dicht) * 1.91, R); i < n; i++) takje(V.huid(V.bij(meng(s0, s1, R())), [zij * (ro - .02 / h.b), h.h - .02, zij * .6, .8], 0), h.h);
    for (let i = 0, n = kansrond(L * V.wild * (h.h > .6 ? 8 : 3.5), R); i < n; i++) { const [x, y, zz] = V.huid(V.bij(meng(s0, s1, R())), [(R() - .5) * 1.5, h.h, 0, 1], 0); takje([x, y, zz + R() * R() * .13 * V.wild, nrm([(R() - .5) * .5, (R() - .5) * .5, 1])], h.h); } // jonge scheuten die boven de rest uit steken
    if (!h.gesloten) for (const [aan, c, r] of [[s0 <= 0, V.fijn.U[0], -1], [s1 >= eind, V.fijn.U[V.fijn.U.length - 1], 1]]) { if (!aan) continue; for (let i = 0, n = kansrond(h.b * Math.sqrt(dicht) * 1.7, R); i < n; i++) { const o = (R() - .5) * h.b * .92, x = c.x + c.n[0] * o, y = c.y + c.n[1] * o; takje([x, y, ZT(x, y) + h.h - .015, nrm([c.t[0] * r, c.t[1] * r, 1.2])], h.h); } for (let i = 0, n = kansrond(h.b * h.h * dicht * 1.15, R); i < n; i++) { const o = (R() - .5) * h.b * .94, hz = R() * h.h * .97, x = c.x + c.n[0] * o, y = c.y + c.n[1] * o; takje([x, y, ZT(x, y) + hz, [c.t[0] * r, c.t[1] * r, .05]], hz); } } }
  const kansrond = (v, R) => Math.floor(v) + (R() < v - Math.floor(v) ? 1 : 0);

  // ============ 8. planten: bollen, struiken, kussens, pollen, bladplanten, coniferen en kleine bomen
  function bolnet(B, x, y, z0, rx, rz, k, n, A, licht, bodem = -1, m = Math.max(2, Math.round(n * .55)), vorm = null) { // bobbelige bol, onderkant afgesneden op `bodem` (-1 = hele bol). vorm(t) = straal per hoogte (kegel)
    const ring = (j, plat) => { const t = j / m, c = meng(1, bodem, t), s = vorm ? vorm(t) : Math.sqrt(Math.max(0, 1 - c * c)), r = [], nz = vorm ? .35 : c; for (let i = 0; i <= n; i++) { const a = i % n / n * TAU, N = [Math.cos(a) * s, Math.sin(a) * s, c], d = 1 + (ruis(x * 9 + N[0] * 2.4, y * 9 + N[1] * 2.4, N[2] * 2.4) - .5) * A, l = licht * meng(.5, 1, glad(-1, .5, c)), e = nrm([Math.cos(a) * (vorm ? 1 : s), Math.sin(a) * (vorm ? 1 : s), nz]); let px = N[0] * rx * d, py = N[1] * rx * d; const pz = z0 + c * rz * (vorm ? 1 : d); if (B.stop) { const f = B.stop(x + px * 1.12, y + py * 1.12, pz); if (f < 1) { px *= f * 1.04; py *= f * 1.04; } } r.push(B.punt(x + px, y + py, pz, e, plat ? N[0] * rx * d : i / n * TAU * rx, plat ? N[1] * rx * d : t * 3.14 * rz, k.map(v => v * l))); } return r; };
    // bovenop ligt het blad plat (kaart van boven), opzij rondom: anders loopt het bij de pool uit in strepen
    let boven = null; for (let j = 0; j < m; j++) { const c = meng(1, bodem, (j + .5) / m), plat = !vorm && c / rz > .8 * Math.sqrt(Math.max(0, 1 - c * c)) / rx, P = boven && boven.plat === plat ? boven : ring(j, plat), Q = ring(j + 1, plat); Q.plat = plat; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], c = Q[i + 1], d = Q[i]; if (j || vorm && vorm(0) > .01) B.drie(a, d, b); B.drie(b, d, c); } boven = Q; } }
  function buis(B, A, C, r0, r1, n, k, u0 = 0, ub = .066, vs = 1 / 1.7) { // ronde staaf tussen twee kaartpunten; hout: smalle strook van een plank
    const d = nrm([C[0] - A[0], C[1] - A[1], C[2] - A[2]]), h = Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], a = nrm(kruis(h, d)), b = kruis(d, a), L = Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), I = []; for (const [P, r, v] of [[A, r0, 0], [C, r1, L]]) for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), N = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; I.push(B.punt(P[0] + N[0] * r, P[1] + N[1] * r, P[2] + N[2] * r, N, u0 + .008 + i / n * ub, v * vs + u0, k)); }
    for (let i = 0; i < n; i++) { const q = i, w = i + 1, e = i + n + 1, f = i + n + 2; B.drie(I[q], I[w], I[f]); B.drie(I[q], I[f], I[e]); } }
  const spits = t => .05 + .95 * Math.min(1, Math.pow(t, .6)) * (t > .88 ? 1 - (t - .88) * 1.8 : 1); // kleine conifeer: ronde top, breedste punt vlak boven de grond
  // STRUIK: een huid van bobbels (groepjes takken) die tot op de grond doorloopt. De dichte kern en de takjes lezen dezelfde huid, dus elk takje zit met zijn steel in de struik en niets zweeft.
  // Vijf bouwen, gekozen op de gemeten verhouding hoogte en breedte en op toeval per plek (gekozen, niet gemeten); elke struik heeft eigen bobbels.
  const BOUW_ = { rond: [.84, .38, .3, 10], bol: [.7, .46, .18, 13], breed: [.95, .3, .36, 12], op: [.6, .6, .34, 9], los: [.8, .46, .5, 9], kegel: [.9, .3, .26, 17], snoei: [.62, .45, .1, 15] }; // straal op de grond, hoogte van het breedste punt, diepte van de bobbels, aantal
  function struikVorm(t, v) { const R = maakR(v.zaad ^ 20973), sl = t.h / (2 * t.r), q = R(), naam = v.s === 'conifeer' ? 'kegel' : v.s === 'buxus' ? 'snoei' : sl > 1.25 ? (q < .6 ? 'op' : 'los') : sl < .55 ? (q < .75 ? 'breed' : 'los') : q < .34 ? 'rond' : q < .54 ? 'bol' : q < .8 ? 'los' : 'op', [voet, mid, A, n] = BOUW_[naam], L = [], w = R(), zm = t.h * mid, zt = t.h - zm, a0 = R() * TAU;
    for (let i = 0; i < n; i++) { const c = meng(-.4, .93, (i + R() * .9) / n), a = a0 + i * 2.4 + R() * 1.3, s = Math.sqrt(1 - c * c); L.push([Math.cos(a) * s, Math.sin(a) * s, c, A * (.5 + R()), 5 + 7 * R()]); } const kegel = v.kegel = naam === 'kegel';
    v.bouw = naam; v.kaart = t.wg ? (w < .4 ? 'klimop' : w < .8 ? 'liguster' : 'struik') : w < .36 ? 'struik' : w < .62 ? 'liguster' : w < .86 ? 'beuk' : 'klimop'; const snoei = v.snoei = naam === 'snoei', fijn = snoei ? .45 : 1; if (kegel) v.kaart = 'conifeer'; if (snoei) v.kaart = 'buxus'; v.laag = v.kaart;
    const o1 = TAU * t.r * zm * (1 + voet) / 2, o2 = Math.PI * t.r * (zt + t.r); v.opp = o1 + o2; v.onder = o1 / v.opp; v.rek = c => kegel ? spits(1 - c) : Math.sqrt(zt * zt * (1 - c * c) + t.r * t.r * c * c) / Math.max(zt, t.r); if (kegel) { v.opp = TAU * t.r * .72 * Math.hypot(t.h, t.r); v.onder = 0; }
    v.diep = (ca, sa, c) => { const e = c < 0 ? c * .5 : c, s = Math.sqrt(Math.max(0, 1 - e * e)); let m = 0; for (const l of L) m = Math.max(m, l[3] * Math.exp(l[4] * (ca * s * l[0] + sa * s * l[1] + e * l[2] - 1))); return 1.02 - A * .8 + m + .2 * fijn * (ruis(ca * s * 3.4 + t.x, sa * s * 3.4 + t.y, e * 3.4) - .5) + .07 * (ruis(ca * s * 9, sa * s * 9, e * 9 + t.x) - .5); }; // hoe ver de huid hier van het hart ligt, 1 = de gemeten straal
    v.punt = (a, c, in_) => { const ca = Math.cos(a), sa = Math.sin(a), d = v.diep(ca, sa, c); if (kegel) { const u = (1 - c) / 2, h = Math.max(0, spits(u) * d * t.r - in_); return [ca * h, sa * h, t.h * (1 - u) * (u < .12 ? 1 : .995) - .02, d]; } const g = c < 0 ? meng(1, voet, (-c) ** 1.5) : Math.sqrt(Math.max(0, 1 - c * c)), h = Math.max(0, g * d * t.r - in_ * (c < 0 ? 1 : g)); return [ca * h, sa * h, c < 0 ? zm * (1 + c) - .02 : zm + c * (zt * meng(1, d, .6) - in_), d]; };
    v.licht = (z, d) => meng(.7, 1.07, glad(0, .66, z / t.h)) * meng(.76, 1.1, glad(1 - A * .9, 1 + A * .25, d)); }
  function struikKern(B, t, n, m, in_) { const v = t.v, k1 = Math.max(2, Math.round(m * .62)), C = []; for (let j = 0; j <= m; j++) C.push(v.kegel ? 1 - 2 * (j / m) ** 1.25 : j <= k1 ? Math.cos(j / k1 * Math.PI / 2) : -(j - k1) / (m - k1)); const G_ = C.map(c => { const r = []; for (let i = 0; i < n; i++) { const p = v.punt(i / n * TAU, c, in_); if (B.stop) { const f = B.stop(t.x + p[0] * 1.08, t.y + p[1] * 1.08, v.z + p[2]); if (f < 1) { p[0] *= f; p[1] *= f; } } r.push(p); } return r; });
    const N = (j, i) => { if (!j) return [0, 0, 1]; const a = G_[j][(i + 1) % n], b = G_[j][(i + n - 1) % n], c = G_[j - 1][i], d = G_[Math.min(m, j + 1)][i], q = nrm(kruis([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]])); return q[0] === q[0] ? q : [0, 0, 1]; }, V = [0]; for (let j = 1; j <= m; j++) V.push(V[j - 1] + Math.hypot(G_[j][0][0] - G_[j - 1][0][0], G_[j][0][2] - G_[j - 1][0][2]));
    const rij = (j, plat) => Array.from({ length: n + 1 }, (_, q) => { const i = q % n, p = G_[j][i], l = v.licht(p[2], p[3]); return B.punt(t.x + p[0], t.y + p[1], v.z + p[2], N(j, i), plat ? p[0] : q / n * TAU * t.r, plat ? p[1] : V[j], v.k.map(w => w * l)); }); let boven = null; // bovenop ligt het blad plat, opzij rondom: zo loopt het patroon bij de top niet uit in strepen
    for (let j = 0; j < m; j++) { const plat = !v.kegel && C[j] + (C[j + 1] ?? 0) > 1.3, P = boven && boven.plat === plat ? boven : rij(j, plat), Q = rij(j + 1, plat); Q.plat = plat; for (let i = 0; i < n; i++) { if (j) B.drie(P[i], Q[i], P[i + 1]); B.drie(P[i + 1], Q[i], Q[i + 1]); } boven = Q; } }
  function plantVorm(t) { // maten en kleuren van een plant, een keer uitgerekend
    if (t.v) return t.v; const z = ZT(t.x, t.y), hx = tint(t.kh, 'haag'), zd = Math.round(t.x * 100) * 31 ^ Math.round(t.y * 100), v = t.v = { z, zaad: zd, k: eigenGroen(bladWand(hx), zd), kl: eigenGroen(bladKaart(hx), zd) }; let s = t.soort; if (s === 'bol') s = 'buxus'; v.s = s;
    if (s === 'buxus' || s === 'struik') struikVorm(t, v);
    else if (s === 'kussen') { v.laag = v.kaart = hek(t.x * 13, t.y * 13, 5) < .5 || t.r < .2 ? 'buxus' : 'struik'; v.opp = Math.PI * t.r * t.r + TAU * t.r * t.h * .7; } else if (s === 'conifeer') struikVorm(t, v);
    return v; }
  function muurStop(t, x, y, z) { // welk deel van de weg van het hart van de plant naar dit punt ligt voor de muur (1 = helemaal)
    if (z - t.v.z > 2.4) return 1; let M = t.mu; if (M === null) return 1; if (!M) { M = t.mu = []; const r = t.r * 1.35 + .1, gez = new Set(); for (let i = Math.floor((t.x - r) / 8); i <= Math.floor((t.x + r) / 8); i++) for (let j = Math.floor((t.y - r) / 8); j <= Math.floor((t.y + r) / 8); j++) for (const q of MUUR.get(gk(i + 99, j)) || []) { if (gez.has(q)) continue; gez.add(q); const ux = q[2] - q[0], uy = q[3] - q[1], f = klem(((t.x - q[0]) * ux + (t.y - q[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1); if (Math.hypot(t.x - q[0] - ux * f, t.y - q[1] - uy * f) < r) M.push(q); } }
    let b = 1; const dx = x - t.x, dy = y - t.y; for (const q of M) { const ux = q[2] - q[0], uy = q[3] - q[1], n = dx * uy - dy * ux; if (Math.abs(n) < 1e-9) continue; const f = ((q[0] - t.x) * uy - (q[1] - t.y) * ux) / n, g = ((q[0] - t.x) * dy - (q[1] - t.y) * dx) / n; if (f > 0 && f < b && g >= -.01 && g <= 1.01) b = f; } return b; }
  function plantVer(B, t) { B.stop = (x, y, z) => muurStop(t, x, y, z); try { plantVer_(B, t); } finally { B.stop = null; } }
  function plantVer_(B, t) { // altijd aanwezig; schuift in de verte naar buiten tot de volle maat, dichtbij zitten daar de blaadjes
    const v = plantVorm(t), g = t.r > .55 || t.h > 1.1; B.dicht = 0; B.uit = 0;
    if (v.punt) { B.laag = WI[v.laag]; const gg = t.r > .85 || t.h > 1.8, in_ = Math.min(.12, t.r * .14); B.uit = in_; struikKern(B, t, gg ? (MOB ? 9 : 10) : g ? (MOB ? 7 : 8) : 6, gg ? (MOB ? 5 : 6) : g ? 5 : 4, in_); }
    else if (v.s === 'kussen') { B.laag = WI[v.laag]; B.uit = t.r * .12; bolnet(B, t.x, t.y, v.z, t.r * .84, t.h * .84, v.k, 6, .4, .75, -.05, 2); }
    else { const r = Math.max(.08, t.r * .7); B.laag = WI.struik; B.uit = r * .2; bolnet(B, t.x, t.y, v.z, r * .6, Math.min(t.h * .5, .3), v.k, 4, .2, .7, 0, 1); } B.uit = 0; }
  function plantNabij(B, Z, t) { B.stop = (x, y, z) => muurStop(t, x, y, z); try { plantNabij_(B, Z, t); } finally { B.stop = null; } }
  function plantNabij_(B, Z, t) { const v = plantVorm(t), R = maakR(v.zaad), { kl } = v; B.uit = 0; B.dicht = 1;
    if (v.punt) { const g = t.r > .6 || t.h > 1.2; B.laag = WI[v.laag]; struikKern(B, t, g ? (MOB ? 14 : 24) : MOB ? 10 : 16, g ? (MOB ? 9 : 14) : MOB ? 6 : 9, .02); }
    plantTakjes(Z, t, 1, 0, R); }
  const DICHT = { buxus: [150, 380], struik: [132, 190], kussen: [150, 260], conifeer: [120, 170] }, MEEST = 5200; // takjes per m2 huid [blijvend, extra vlakbij]; op de telefoon maal DUN. Geen maximum per plant: alleen bij een reuzenstruik worden de takjes groter in plaats van minder dicht
  function plantTakjes(Z, t, f, soort, R) { // soort 0 = blijvend (tot DB m), 2 = alleen vlakbij
    const v = plantVorm(t), { kl } = v, D = DICHT[v.s]; if (!D) { if (soort) return; // pollen en siergras, bladplanten: rozet van kaartjes
      const pol = v.s === 'pol', n = Math.round(klem(t.r * (pol ? 95 : 70), 6, 26) * (MOB ? .7 : 1)); for (let i = 0; i < n; i++) { const vk = pol ? (R() < .6 ? 'pol' : 'polB') : v.s === 'blad' ? 'rond' : R() < .2 ? 'breed' : 'kruid', a = R() * TAU, d = Math.sqrt(R()) * t.r * .6, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d, sch = .2 + .8 * d / t.r, op = nrm([Math.cos(a) * sch, Math.sin(a) * sch, 1]), ya = R() * TAU, dw = nrm(kruis(op, [Math.cos(ya), Math.sin(ya), .1])), h = Math.min(t.h * 1.1, .38) * (.65 + .5 * R()), l = .72 + .5 * R(); Z.zet(x, y, ZT(x, y) - .01, op, dw, h * 1.05, h, [kl[0] * l, kl[1] * l, kl[2] * l], vak(vk, 0), 1, R()); } return; }
    const vol = v.opp * D[soort ? 1 : 0] * f * (soort ? 1 : DUN), ruimer = Math.max(1, vol / (MOB ? MEEST * .4 : MEEST)), n = kansrond(Math.max(vol / ruimer, 6), R), groter = Math.sqrt(ruimer) * (MOB && !soort ? 1.18 : 1);
    for (let i = 0; i < n; i++) { let c = R() * 2 - 1, x, y, z, nn, s0, l, sch = .6 + .9 * R(), vk, st = .4; const a = R() * TAU, s = Math.sqrt(1 - c * c), N = [Math.cos(a) * s, Math.sin(a) * s, c];
      if (v.punt) { if (v.kegel) { let u; do u = R(); while (R() > spits(u)); c = 1 - 2 * u; } else if (R() < v.onder) c = -Math.pow(R(), 1.1) * .97; else { do c = R(); while (R() > v.rek(c)); } const lang = R() < (v.snoei ? .048 : .192), in_ = lang ? -.02 - .07 * R() : meng(-.03, .05, R()), p = v.punt(a, c, in_), e = .09, p1 = v.punt(a + e, c, in_), p0 = v.punt(a - e, c, in_), q1 = v.punt(a, Math.min(.999, c + e), in_), q0 = v.punt(a, Math.max(-1, c - e), in_); nn = kruis([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]); if (Math.hypot(...nn) < 1e-7) nn = [0, 0, 1]; nn = nrm(nn); nn = nrm([nn[0], nn[1], nn[2] + (v.kegel ? .5 : .22)]);
        x = t.x + p[0]; y = t.y + p[1]; z = v.z + p[2]; vk = v.kaart; s0 = Math.min(.145, KAART[vk]) * (.75 + .55 * R()); l = v.licht(p[2], p[3]) * (.8 + .4 * R()) * (lang ? 1.1 : 1); st = lang ? .515 : .43; sch = lang ? .4 + .5 * R() : .7 + 1.1 * R(); }
      else if (v.s === 'kussen') { const w = Math.abs(c), d = .82 + .22 * R() + .3 * (ruis(N[0] * 2.4 + t.x * 3, N[1] * 2.4 + t.y * 3, w * 2) - .5); x = t.x + N[0] * t.r * d; y = t.y + N[1] * t.r * d; z = v.z + w * t.h * d; nn = nrm([N[0], N[1], w + .3]); vk = v.kaart; s0 = KAART[vk] * (vk === 'struik' ? .72 : 1) * (.75 + .5 * R()); l = meng(.6, 1.08, glad(0, .8, w)) * (.72 + .5 * R()); }
      s0 *= groter;
      if (t.mu !== null) { const f = muurStop(t, x, y, z); if (t.mu && !t.mu.length) t.mu = null; if (f < 1) { if (f < .45 || R() > f + .2) continue; const m = Math.max(0, f - .04 / Math.max(.05, Math.hypot(x - t.x, y - t.y))); x = t.x + (x - t.x) * m; y = t.y + (y - t.y) * m; } }
      const [op, dw] = schuinOp(nn, R() < .5 ? Math.PI / 2 + (R() - .5) * 1.6 : R() * TAU, KNIK * sch), g = 1 + (R() - .5) * .16; Z.zet(x - op[0] * s0 * st, y - op[1] * s0 * st, z - op[2] * s0 * st, op, dw, s0, s0, [kl[0] * l * g, kl[1] * l, kl[2] * l / g], vak(vk, R()), soort, R()); } }
  function bodemgroei(Z, g, x0, y0, x1, y1) { // lage begroeiing in een border op de plekken die `bed` aanwijst; vak x0..x1, y0..y1. Hoeveel er begroeid is komt uit de infrarode zomerfoto, welke plantjes het zijn is gekozen
    if (g.s !== 'aarde' || (g.x || 0) < 6) return; const grens = bedGrens(g.x / 100), R = maakR(Math.round(x0 * 7) * 911 ^ Math.round(y0 * 7) ^ g.nr_), a0 = Math.max(x0, g.x0), a1 = Math.min(x1, g.x1), b0 = Math.max(y0, g.y0), b1 = Math.min(y1, g.y1), gr = MOB ? 1.35 : 1, n = kansrond((a1 - a0) * (b1 - b0) * (MOB ? 13 : 27), R);
    for (let i = 0; i < n; i++) { const x = meng(a0, a1, R()), y = meng(b0, b1, R()), q = bed(x - CX, y - CY); if (q > grens || !inVlak(g, x, y)) continue; const hart = glad(0, .1, grens - q), so = hek(Math.floor(x / 1.5), Math.floor(y / 1.5), 11) * .82 + R() * .18, z = ZT(x, y), kl = bladKaart(BEDGROEN[(so * 2.99 + R() * .5) % 3 | 0]), a = R() * TAU;
      const blad = (vk, b, h, hel, dx, z0, l) => { const w = a + dx * 2.1 + (R() - .5), op = nrm([Math.cos(w) * hel, Math.sin(w) * hel, 1]), ya = R() * TAU, dw = nrm(kruis(op, [Math.cos(ya), Math.sin(ya), .1])), o = .05 * R(); Z.zet(x + Math.cos(w) * o, y + Math.sin(w) * o, z + z0, op, dw, b * gr, h * gr, kl.map(v => v * l), vak(vk, R()), 1, R()); };
      const mat = (vk, m, hoog) => { for (let j = 0; j < m; j++) { const dx = (R() - .5) * .16, dy = (R() - .5) * .16, z1 = hoog * (.2 + .8 * R()) * (.45 + .55 * hart), [op, dw] = schuinOp(nrm([dx * 5, dy * 5, 1]), R() * TAU, .7 + .75 * R()), s = Math.min(.125, KAART[vk]) * gr * (.8 + .4 * R()), l = .62 + .5 * (z1 / hoog) * (.7 + .5 * R()); Z.zet(x + dx - op[0] * s * .35, y + dy - op[1] * s * .35, z + z1 - op[2] * s * .35, op, dw, s, s, kl.map(v => v * l), vak(vk, R()), 0, R()); } };
      if (so < .26) mat('klimop', 4, .1); else if (so < .52) mat(so < .4 ? 'struik' : 'liguster', 5, .24); else if (so < .66) mat('beuk', 4, .2); else if (so < .84) mat('buxus', 6, .18); else { const h = (.12 + .16 * hart) * (.7 + .6 * R()); for (let j = 0; j < 3; j++) blad(R() < .6 ? 'pol' : 'polB', h, h, .1 + .35 * R(), j, -.01, .75 + .45 * R()); } } }

  // ============ 9. schuttingen, hekken en losse dingen. ver = grove versie
  const stelsel = (x, y, hoek, z) => { const h = hoek * Math.PI / 180, c = Math.cos(h), s = Math.sin(h); return { p: (a, b, h) => [x + a * c - b * s, y + a * s + b * c, z + h], n: v => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]] }; };
  function kist(B, laag, A, a0, a1, b0, b1, z0, z1, k, o = {}) { // o.top = [a0,a1,b0,b1] andere bovenkant (taps); o.z = functie(a,b) hoogte bovenkant
    B.laag = WI[laag]; B.dicht = B.uit = 0; const [c0, c1, d0, d1] = o.top || [a0, a1, b0, b1], h = o.z || (() => z1), P = A.p, on = [P(a0, b0, z0), P(a1, b0, z0), P(a1, b1, z0), P(a0, b1, z0)], bo = [P(c0, d0, h(c0, d0)), P(c1, d0, h(c1, d0)), P(c1, d1, h(c1, d1)), P(c0, d1, h(c0, d1))], uv = o.uv || ((w, hh) => [0, 0, w, hh]), H = z1 - z0;
    const vl = (a, b, c, d, n, w, hh, f = 1) => B.vier(a, b, c, d, A.n(n), uv(w, hh), f === 1 ? k : k.map(v => v * f), o.kwart); vl(on[0], on[1], bo[1], bo[0], nrm([0, -H, d0 - b0]), a1 - a0, H); vl(on[1], on[2], bo[2], bo[1], nrm([H, 0, a1 - c1]), b1 - b0, H); vl(on[2], on[3], bo[3], bo[2], nrm([0, H, b1 - d1]), a1 - a0, H); vl(on[3], on[0], bo[0], bo[3], nrm([-H, 0, c0 - a0]), b1 - b0, H);
    if (!o.open) vl(bo[0], bo[1], bo[2], bo[3], [0, 0, 1], a1 - a0, b1 - b0); if (o.onder) vl(on[3], on[2], on[1], on[0], [0, 0, -1], a1 - a0, b1 - b0, .6); }
  const verUv = L => (q, e) => [0, 0, Math.max(1, Math.round(L / .146)) / 12, e / 1.7];
  function scheiding(B, s, ver) {
    const R = maakR(Math.round(s.lijn[0][0] * 100)); B.dicht = B.uit = 0; for (let i = 0; i + 1 < s.lijn.length; i++) { const a = s.lijn[i], b = s.lijn[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; const hoek = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, pt = f => [meng(a[0], b[0], f), meng(a[1], b[1], f)], u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], op = q => ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]) / L, A = stelsel(a[0], a[1], hoek, 0);
      const regel = m => Array.from({ length: Math.max(1, Math.round(L / m)) + 1 }, (_, j, n = Math.max(1, Math.round(L / m))) => pt(j / n)), palen = m => { const P = (s.palen || []).filter(q => { const f = op(q); return f > -.05 && f < 1.05; }); return P.length > 1 ? P.sort((p, q) => op(p) - op(q)) : regel(m); };
      if (s.soort === 'hek' || s.soort === 'spijlen' || s.soort === 'gaas') { const k = verfKleur(s.kh), P = palen(s.soort === 'hek' ? 2.4 : 2.1), r = .021; B.laag = WI.verf; for (const q of P) { const z = ZT(...q); buis(B, [...q, z - .05], [...q, z + s.h - .01], r, r, ver ? 3 : 7, k); if (!ver) bolnet(B, q[0], q[1], z + s.h - .01, r * 1.25, r * .9, k, 6, 0, 1.3); } for (let j = 0; j + 1 < P.length; j++) for (const hh of s.soort === 'hek' ? [s.h - .05] : [s.h - .05, .12]) { const z = q => ZT(...q) + hh; buis(B, [...P[j], z(P[j])], [...P[j + 1], z(P[j + 1])], .015, .015, ver ? 3 : 6, k); }
        if (s.soort !== 'hek') { const m = ver ? .24 : .115; for (let d = m / 2; d < L; d += m) { const q = pt(d / L), z = ZT(...q); buis(B, [...q, z + .1], [...q, z + s.h - .05], ver ? .012 : .008, ver ? .012 : .008, ver ? 3 : 4, k); } } continue; }
      if (s.soort === 'betonschutting') { const k = verfKleur(s.kh, 1), bt = verfKleur('#a09c92'), P = palen(1.9).map(q => op(q) * L); if (P[0] > .3) P.unshift(0); if (P[P.length - 1] < L - .3) P.push(L);
        P.forEach((d, j) => { if (j === P.length - 1 && i < s.lijn.length - 2) return; const z = ZT(...pt(d / L)); kist(B, 'beton', A, d - .05, d + .05, -.055, .055, z - .1, z + s.h + .03, bt, { open: !ver }); if (!ver) kist(B, 'beton', A, d - .05, d + .05, -.055, .055, z + s.h + .03, z + s.h + .06, bt, { top: [d - .02, d + .02, -.02, .02] }); });
        for (let j = 0; j + 1 < P.length; j++) { const d0 = P[j] + .045, d1 = P[j + 1] - .045, z = ZT(...pt((d0 + d1) / 2 / L)); if (d1 - d0 < .2) continue; kist(B, 'beton', A, d0, d1, -.02, .02, z - .08, z + .26, bt.map(v => v * .93)); const m = ver ? 1 : Math.max(1, Math.round((s.h - .3) / .142)), ph = (s.h - .3) / m; for (let q = 0; q < m; q++) { const f = .8 + .4 * R(), z0 = z + .27 + q * ph, ud = R() * 12 | 0, vd = R(), st = (q % 2) * .006; kist(B, 'hout', A, d0, d1, -.014 - st, .012 + st, z0, z0 + ph + .01, k.map(v => v * f), { kwart: 1, uv: ver ? (w, hh) => [0, 0, hh / .142 / 12, w / 1.7] : (w, hh) => [(ud + .06) / 12, vd, (ud + .94) / 12, vd + w / 1.7] }); } } continue; }
      if (s.soort === 'schutting' || s.soort === 'latten') { const k = verfKleur(s.kh, 1), lat = s.soort === 'latten', br = lat ? .13 : .146, m = ver && !lat ? 1 : Math.max(1, Math.round(L / br)), w = L / m, np = ver ? -1 : Math.max(1, Math.round(L / 1.85)); for (let j = 0; j < m; j++) { const c = (j + .5) * w, z = ZT(...pt(c / L)), f = .78 + .44 * R(), ud = R() * 12 | 0, vd = R(), hh = s.h - .03 + (R() - .5) * .008, sp = lat ? w * .24 : .002; kist(B, 'hout', A, c - w / 2 + sp, c + w / 2 - sp, -.01 + (j % 2 && !lat) * .017, .01 + (j % 2 && !lat) * .017, z + .04, z + hh, k.map(v => v * f), { uv: ver ? verUv(L) : (q, e) => q > .05 ? [(ud + .05) / 12, vd, (ud + .95) / 12, vd + e / 1.7] : [(ud + .1) / 12, vd, (ud + .2) / 12, vd + e / 1.7] }); }
        for (let j = 0; j <= np; j++) { const c = klem(L * j / np, .035, L - .035), z = ZT(...pt(c / L)); kist(B, 'hout', A, c - .034, c + .034, -.085, -.017, z - .1, z + s.h + .03, k.map(v => v * .85), { uv: (q, e) => [.01, 0, .05, e / 1.7] }); } { const z0 = ZT(...a), z1 = ZT(...b), zz = q => meng(z0, z1, klem(q / L, 0, 1)) + s.h; kist(B, 'hout', A, 0, L, -.03, .04, Math.min(z0, z1) + s.h - .02, s.h, k.map(v => v * .9), { z: q => zz(q) + .012, uv: (q, e) => [.09, 0, .15, q / 1.7] }); } continue; }
      { const z = Math.min(ZT(...a), ZT(...b)), k = verfKleur(s.kh), st = /^#[89a-f]/.test(s.kh) && s.h > 1.2 ? 'verf' : 'steen'; kist(B, st, A, 0, L, -.055, .055, z - .1, z + s.h - .05, k); kist(B, 'beton', A, -.01, L + .01, -.075, .075, z + s.h - .05, z + s.h, verfKleur('#a5a196')); } } }
  // Afmetingen, oriëntatie en tint komen uit de erfmeting. Kleine onderdelen
  // zijn vormdetails. Alles belandt in hetzelfde net en deelt de bestaande atlas.
  function erfstuk(B, d, A, k, l, b, h, z, ver) {
    const kleur = verfKleur, tint = (v, f) => v.map(q => Math.min(1, q * f));
    const vlak = (x0, x1, y0, y1, z0, z1, kl, onder = false) =>
      kist(B, 'verf', A, x0, x1, y0, y1, z + z0, z + z1, kl, { onder });
    const pos = (x, y, a) => A.p(x, y, z + a);
    function staaf(a, c, r, kl, n = ver ? 4 : 7, eind = r) {
      B.laag = WI.verf; B.dicht = B.uit = 0;
      buis(B, pos(...a), pos(...c), r, eind, n, kl);
    }
    const metaal = kleur('#404446'), band = kleur('#262725');
    const kraag = (r, t, u, v, kl, n) => {
      // Afwisselend recht, taps of horizontaal. Ook de binnenste rand van een pot krijgt licht.
      B.laag = WI.verf; B.uit = B.dicht = 0;
      const leng = Math.hypot(u - r, v - t);
      if (leng < 1e-5) return;
      let a, c;
      for (let j = 0; j <= n; j++) {
        const f = j / n, co = Math.cos(f * TAU), si = Math.sin(f * TAU);
        const nor = A.n([co * (v - t) / leng, si * (v - t) / leng, (r - u) / leng]);
        const p = B.punt(...pos(r * co, r * si, t), nor, f, 0, kl);
        const q = B.punt(...pos(u * co, u * si, v), nor, f, leng, kl);
        if (j) { if (r > .0001) B.drie(a, p, q); if (u > .0001) B.drie(a, q, c); }
        a = p; c = q;
      }
    };
    if (d.soort === 'parkeerstreep') {
      // De verf volgt de helling van het terrein en ligt net boven het steenoppervlak.
      const n = Math.max(1, Math.ceil(l * 2 / (ver ? 1.6 : .55)));
      B.laag = WI.verf; B.dicht = B.uit = 0;
      const punt = (i, y) => {
        const [u, v] = pos(l * (2 * i / n - 1), y, 0);
        return [u, v, ZT(u, v) + .018];
      };
      for (let j = 0; j < n; j++) B.vier(punt(j, -b), punt(j + 1, -b), punt(j + 1, b), punt(j, b), [0, 0, 1], [0, 0, 1, .1], k);
      return true;
    }
    if (d.soort === 'paaltje') {
      const r = Math.min(l, b);
      staaf([0, 0, -.02], [0, 0, h], r, k, ver ? 5 : 10);
      kraag(r, h, 0, h + .01, tint(k, 1.12), ver ? 5 : 10);
      return true;
    }
    if (d.soort === 'pot') {
      const r = Math.min(l, b), n = ver ? 7 : 16, rand = Math.min(.035, h * .12, r * .17);
      kraag(r * .74, -.025, r, h - rand, k, n);
      if (!ver) {
        kraag(r, h - rand, r * 1.035, h, tint(k, 1.08), n);
        kraag(r * 1.035, h, r - rand, h, tint(k, 1.12), n);
        kraag(r - rand, h, r - rand, h - rand, tint(k, .69), n);
      }
      kraag(ver ? r : r - rand, h - rand, 0, h - rand, kleur('#392e27'), n);
      return true;
    }
    if (d.soort === 'plantenbak') {
      const rand = Math.min(.045, h * .25, l * .4, b * .4);
      kist(B, 'verf', A, -l * .9, l * .9, -b * .9, b * .9, z - .02, z + h - rand, k,
        { top: [-l, l, -b, b], open: !ver });
      vlak(-l + rand, l - rand, -b + rand, b - rand, h - rand, h - rand * .6, kleur('#392d22'));
      if (!ver) for (const q of [-1, 1]) {
        vlak(-l, l, b * q - (q > 0 ? rand : 0), b * q + (q < 0 ? rand : 0), h - rand, h, k);
        vlak(l * q - (q > 0 ? rand : 0), l * q + (q < 0 ? rand : 0), -b + rand, b - rand, h - rand, h, k);
      }
      return true;
    }
    if (d.soort === 'tafel' || d.soort === 'stoel') {
      const stoel = d.soort === 'stoel', zit = stoel ? h * .53 : h, dik = Math.min(.047, zit * .2);
      const p = Math.min(.034, .16 * l, .16 * b), sok = tint(k, .65);
      const x = l - p * 1.45, y = b - p * 1.45, n = ver ? 1 : stoel ? 3 : 6;
      for (let j = 0; j < n; j++) {
        const a = -b + 2 * b * j / n;
        vlak(-l, l, a, a + 2 * b / n - (ver ? 0 : .005), zit - dik, zit, tint(k, .95 + .025 * (j % 4)), true);
      }
      for (const i of [-x, x]) for (const j of [-y, y]) {
        vlak(i - p, i + p, j - p, j + p, -.025, stoel && j > 0 ? h : zit - dik, sok);
      }
      if (!ver && !stoel) for (const j of [-y, y]) vlak(-x, x, j - p / 2, j + p / 2, zit - dik * 2.45, zit - dik, sok);
      if (stoel) for (let j = 0; j < (ver ? 1 : 3); j++) {
        const t = h * (.67 + .11 * j);
        vlak(-l, l, y - p * 1.3, y - p * .55, t, t + (ver ? .33 : .092) * h, k, true);
      }
      return true;
    }
    if (d.soort === 'loungeset') {
      const a = Math.min(l * .19, .145), f = Math.min(b * .4, .14);
      vlak(-l, l, -b, b, h * .08, h * .39, tint(k, .6), true);
      vlak(-l, l, b - f, b, h * .39, h, tint(k, .63));
      for (const x of [-l, l - a]) vlak(x, x + a, -b, b - f, h * .39, h * .71, tint(k, .74));
      const n = ver ? 1 : Math.max(1, Math.min(5, Math.round(l * 2 / .67)));
      for (let j = 0; j < n; j++) {
        const w = 2 * (l - a) / n, x = -l + a + w * j;
        vlak(x, x + w - .012, -b, b - f, h * .39, h * .55, tint(k, 1.21));
        vlak(x, x + w - .012, b - f * 2, b - f, h * .55, h * .97, tint(k, 1.25));
      }
      return true;
    }
    if (d.soort === 'fiets') {
      const r = Math.min(l * .385, h * .33), x = l - r, licht = kleur('#9b9e9a');
      const wiel = (u, t) => [u + r * Math.cos(t), 0, r + r * Math.sin(t)];
      for (const q of [-x, x]) {
        const n = ver ? 9 : 18;
        for (let i = 0; i < n; i++) {
          const a = wiel(q, i / n * TAU);
          staaf(a, wiel(q, (i + 1) / n * TAU), .023, band, 4);
          if (!ver && i % 2 === 0) staaf([q, 0, r], a, .004, licht, 3);
        }
      }
      const as = [-l * .08, 0, h * .29], stuur = [l * .48, 0, h * .87], zadel = [-l * .2, 0, h * .79];
      for (const p of [[-x, 0, r], stuur, zadel]) staaf(as, p, .024, k);
      staaf([-x, 0, r], zadel, .018, k); staaf([x, 0, r], stuur, .021, k);
      staaf(stuur, [l * .43, 0, h], .015, licht);
      staaf([l * .43, -.23, h], [l * .43, .23, h], .016, band);
      vlak(-l * .33, -l * .08, -.076, .076, h * .78, h * .83, band, true);
      if (!ver) staaf(as, [-l * .25, .16, 0], .01, metaal);
      return true;
    }
    if (d.soort === 'houtstapel') {
      const n = ver ? 1 : Math.max(2, Math.min(11, Math.round(h / .135)));
      const m = ver ? 1 : Math.max(2, Math.min(15, Math.round(l / .089)));
      const r = Math.min(l / m, h / (n * 2));
      if (ver) vlak(-l, l, -b, b, 0, h, k);
      else {
        vlak(-l * .96, l * .96, -b * .88, b * .88, .01, h * .96, tint(k, .48));
        for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
          const a = (2 * i + 1 - m) * l / m, t = (j + .5) * h / n;
          const u = b * (.975 + .025 * Math.sin(i * 35 + j * 7));
          staaf([a, -u, t], [a, u, t], r, tint(k, .67), 6);
          for (const s of [-1, 1]) staaf([a, u * s, t], [a, (u + .003) * s, t], r, tint(k, 1.14 + .24 * Math.sin(i + j * 3)), 6, 0);
        }
      }
      return true;
    }
    if(d.soort==='pallet'){
      // Opslag op een bedrijfsterrein. Houd de naden tussen de latten
      // en de donkere vorkopeningen zichtbaar vanaf de openbare weg.
      const lagen=Math.max(1,Math.round(h/.148)),hoog=h/lagen;
      const nerf=kleur('#896444'),lat=kleur('#b78e61');
      if(ver){
        vlak(-l,l,-b,b,.004,h,nerf);
        vlak(-l,l,-b,b,h-.042,h+.004,lat);
      }else for(let j=0;j<lagen;j++){
        const z=hoog*j,o=(j%3-1)*.016;
        const tintlat=tint(lat,.83+.14*Math.sin(j+1));
        for(const y of [-b+.061,0,b-.061]){
          vlak(-l+o,l+o,y-.059,y+.059,z,z+.016,tintlat);
          for(const x of [-l+.064,0,l-.064])
            vlak(x-.061+o,x+.061+o,y-.054,y+.054,z+.016,z+hoog-.036,nerf);
        }
        for(const x of [-l+.064,0,l-.064])
          vlak(x-.061+o,x+.061+o,-b,b,z+hoog-.037,z+hoog-.019,nerf);
        for(let i=0;i<5;i++){
          const y=(i-2)*.416*b;
          vlak(-l+o,l+o,y-.152*b,y+.152*b,z+hoog-.02,z+hoog,tintlat);
        }
      }
      return true;
    }
    if(d.soort==='aanhanger' && d.baktype){
      // Laadbakken op een verzinkt onderstel. De dissel wijst lokaal naar -X.
      const alu=kleur('#b9bec0'),staal=kleur('#757e82'),hout=tint(k,.68);
      const tandem=l>1.515,assen=tandem?[-.236,.464]:[.121],r=.258,vloer=.546;
      const rand=Math.min(.932,h),zij=d.baktype===3;
      vlak(-l,l,-b,b,vloer-.094,vloer,staal,true);
      vlak(-l+.038,l-.038,-b+.035,b-.035,vloer,vloer+.022,hout);
      for(const s of [-1,1]){
        const v=b*s;
        vlak(-l,l,v-.019,v+.019,vloer,rand,k,true);
        vlak(-l,l,v-.023,v+.023,rand-.028,rand+.008,alu);
        vlak(s*l-.021,s*l+.021,-b,b,vloer,rand,k);
        // Metalen schoren en een lage neussteun.
        staaf([-l+.23,v*.84,vloer-.093],[-l-.935,0,.386],.043,staal,4);
        for(const a of assen){
          const u=v+s*.15;
          staaf([a,v*.945,r],[a,u,r],r,band,ver?8:15);
          staaf([a,u,r],[a,u+.022*s,r],r*.589,alu,ver?7:12,r*.516);
          if(!ver){
            staaf([a,u+.022*s,r],[a,u+.031*s,r],.068,staal,9,.046);
            for(let j=0;j<5;j++){
              const x=a+.098*Math.cos(j*TAU/5),z=r+.098*Math.sin(j*TAU/5);
              staaf([x,u+.02*s,z],[x,u+.023*s,z],.021,metaal,5,.005);
            }
          }
        }
        const kap=tandem?.656:.318,y=v+s*.078;
        vlak(.114-kap,.114+kap,y-.114,y+.114,.532,.579,alu,true);
        for(const x of [-l+.02,l-.02])
          vlak(x-.022,x+.022,v-.021,v+.021,vloer-.079,zij?h:rand+.011,alu);
        vlak(l+.021,l+.042,v*.74-.099,v*.74+.099,.456,.534,kleur('#a1362b'));
        if(!ver){
          for(let j=0;j<3;j++){
            const t=vloer+.078+j*.082;
            if(t<rand-.052)vlak(-l+.029,l-.029,v-.021,v+.021,t,t+.009,staal);
          }
          for(const x of [-l+.171,l-.174])vlak(x-.038,x+.038,v-.026,v+.026,.558,.606,kleur('#d88d26'));
        }
        if(d.baktype===2||zij){
          const stop=zij?l:-l+.015;
          staaf([-l,v,rand],[-l,v,h],.023,alu,4);
          if(zij){
            staaf([-l,v,h],[stop,v,h],.024,alu,4);
            for(let j=1;j<=3;j++)staaf([-l,v,rand+(h-rand)*j*.25],[l,v,rand+(h-rand)*j*.25],.012,staal,4);
            if(!ver)for(let x=-l+.22;x<l-.09;x+=.225)staaf([x,v,rand],[x,v,h],.008,staal,3);
          }
          const x=s===-1?-l:l;
          if(zij||s===-1)for(let j=1;j<=4;j++){
            const t=rand+(h-rand)*j*.25;
            staaf([x,-b,t],[x,b,t],j===4?.025:.014,alu,4);
          }
        }
      }
      staaf([-l-.838,0,.047],[-l-.838,0,.459],.025,metaal);
      staaf([-l-.823,0,.395],[-l-1.071,0,.397],.049,alu);
      return true;
    }
    if(d.soort==='aanhanger'){
      // Gesloten werkplaatsaanhanger. De opgegeven lengte is die van de bak.
      const alu=kleur('#afb4b6'),legrijs=kleur('#d4d7da'),ijk=kleur('#797f83');
      const r=Math.min(.292,.22*h,.25*l),z0=1.44*r, a=l*.13;
      vlak(-l,l,-b,b,z0,h,k,true);
      vlak(-l-.01,l+.01,-b-.01,b+.01,z0-.073,z0+.033,ijk);
      vlak(-l-.012,l+.012,-b-.012,b+.012,h-.041,h+.015,alu);
      for(const s of [-1,1]){
        const v=s*b,yy=v+.137*s;
        staaf([a,v*.971,r],[a,yy,r],r,band,ver?7:14);
        staaf([a,yy,r],[a,v+.141*s,r],r,band,ver?7:14,r*.59);
        staaf([a,v+.141*s,r],[a,v+.154*s,r],r*.59,alu,ver?7:14,.004);
        staaf([-l+.28,v*.82,z0-.071],[-l-.909,0,z0-.071],.038,ijk,4);
        const y=v+s*.092;
        vlak(a-r-.066,a+r+.066,y-.104,y+.104,r*2+.026,r*2+.065,alu,true);
        if(!ver){
          for(let k=0;k<5;k++){
            const t=k*Math.PI*.4;
            const x=a+Math.sin(t)*r*.392,q=r+Math.cos(t)*r*.392;
            staaf([x,v+s*.149,q],[x,v+s*.153,q],.019,metaal,5,.001);
          }
          for(const x of [-l,l])vlak(x-.029,x+.029,v-.017,v+.017,z0,h,alu);
          for(const x of [-.8*l,.8*l])vlak(x-.044,x+.044,v-.022,v+.022,z0-.01,z0+.022,kleur('#d08a28'));
          const x=l+.028;
          vlak(l,x,v*.871-.029,v*.871+.029,z0+.077,h-.126,alu);
          for(const q of [.55,.7,.88])vlak(x-.025,x+.016,v*.903-.076,v*.903+.076,h*q,h*q+.048,ijk);
          vlak(l,x+.015,v*.659-.107,v*.659+.107,z0-.064,z0+.063,kleur('#943835'));
        }
      }
      staaf([-l-.946,0,.034],[-l-.946,0,z0-.046],.02,metaal);
      staaf([-l-.81,0,z0-.082],[-l-1.071,0,z0-.082],.044,alu);
      if(!ver){
        vlak(l,l+.018,-.012,.012,z0+.015,h-.06,metaal);
        vlak(l,l+.032,-.122,.013,z0+.614,z0+.645,metaal);
        for(const y of [-.45,0,.45])vlak(-l+.041,l-.041,y-.017,y+.017,h+.015,h+.03,legrijs);
      }
      return true;
    }
    if (d.soort === 'kist' || d.soort === 'container') {
      const dk = tint(k, .69), rand = Math.min(.055, h * .15);
      vlak(-l, l, -b, b, -.01, h - rand, k);
      vlak(-l - .015, l + .015, -b - .015, b + .015, h - rand, h, tint(k, .93));
      if (!ver) {
        const t = Math.min(l * .15, .12);
        for (const s of [-1, 1]) {
          if (d.soort === 'container') {
            const n = Math.min(18, Math.max(3, Math.round(l * 9)));
            for (let i = 0; i <= n; i++) {
              const x = l * (i / n * 2 - 1) * .93;
              vlak(x - .012, x + .012, b * s - .014, b * s + .014, h * .09, h - rand, tint(k, .84));
            }
          } else for (const x of [-l * .81, l * .81]) vlak(x - .018, x + .018, s * b - .01, s * b + .01, .01, h - rand, dk);
          vlak(-t, t, s * b - .027, s * b + .027, h * .67, h * .74, metaal, true);
        }
      }
      return true;
    }
    if (d.soort === 'glijbaan') {
      const hout = kleur('#978069'), kap = kleur('#96694e'), top = h * .53, start = -.40 * l;
      for (const y of [-b * .88, b * .88]) {
        for (const x of [-l * .94, start]) vlak(x - .044, x + .044, y - .044, y + .044, -.03, h * .93, hout);
        for (const q of [.72, .84]) staaf([-l * .97, y, h * q], [start, y, h * q], .034, hout);
      }
      for (let i = 1; i < (ver ? 4 : 6); i++) {
        const a = i * top / (ver ? 4 : 6);
        vlak(-l, -l + .12, -b * .84, b * .84, a - .05, a, hout, true);
      }
      vlak(-l, start, -b, b, top - .095, top, hout, true);
      // Dakje boven het platform. De schuine glijgoot loopt onderaan horizontaal uit.
      const strook = (p, q, y, kleur_, dik) => {
        const n = nrm([p[1] - q[1], 0, q[0] - p[0]]);
        const hoek = (t, a, b) => pos(t[0], a, t[1] + b);
        const vlakje = (a, c, e, f, nn) => B.vier(a, c, e, f, A.n(nn), [0, 0, 1, 1], kleur_);
        vlakje(hoek(p, -y, 0), hoek(q, -y, 0), hoek(q, y, 0), hoek(p, y, 0), n);
        vlakje(hoek(q, -y, -dik), hoek(p, -y, -dik), hoek(p, y, -dik), hoek(q, y, -dik), n.map(t => -t));
        for (const s of [-1, 1]) {
          const a = s > 0 ? q : p, c = s > 0 ? p : q;
          vlakje(hoek(a, y * s, -dik), hoek(c, y * s, -dik), hoek(c, y * s, 0), hoek(a, y * s, 0), [0, s, 0]);
        }
      };
      strook([-l * 1.05, h * .91], [-l * .69, h], b * 1.13, kap, .06);
      strook([-l * .69, h], [start + .12, h * .91], b * 1.13, kap, .06);
      const baan = [[start, top], [-.232 * l, top * .98], [.56 * l, top * .23], [.76 * l, top * .114], [l, top * .095]];
      for (let j = 1; j < baan.length; j++) {
        const p = baan[j - 1], q = baan[j];
        strook(p, q, b * .57, tint(k, 1.21), .042);
        for (const s of [-b * .59, b * .59]) staaf([p[0], s, p[1] + .043], [q[0], s, q[1] + .043], .07, k);
      }
      for (const s of [-1, 1]) staaf([l * .8, b * .48 * s, -.025], [l * .8, b * .48 * s, top * .105], .047, metaal);
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    // h is de maat tot aan de springmat. l en b zijn hier halve diameters.
    if (d.soort === 'trampoline') {
      const r = Math.min(l, b), n = ver ? 16 : 32, v = r - Math.min(.28, .17 * r);
      const mat = kleur('#202226'), staal = kleur('#8d9090'), zwart = kleur('#25292c');
      const rondom = (i, maat, hoog) => [maat * Math.cos(i * TAU / n), maat * Math.sin(i * TAU / n), hoog];
      kraag(0, h - .044, r, h - .063, mat, n);
      kraag(v, h, 0, h - .016, mat, n);
      kraag(r, h - .089, r + .02, h - .021, tint(k, .69), n);
      kraag(r + .02, h - .021, r - .039, h + .028, k, n);
      kraag(r - .039, h + .028, v, h + .019, tint(k, 1.18), n);
      kraag(v, h + .019, v, h, tint(k, .71), n);
      // Vier verzinkte beugels, met per beugel twee staanders voor het vangnet.
      for (let i = 0; i < n; i += n / 8) {
        const a = i + n / 16, voet = j => rondom(j, r + .03, .014);
        staaf(voet(a), rondom(a, r - .034, h - .044), .023, staal, 5);
        if (i % (n / 4) === 0) staaf(voet(a), voet(a + n / 8), .021, staal, 5);
        const top = rondom(a, r - .078, h + 1.74);
        staaf(rondom(a, r, h - .064), top, .026, zwart, 5);
        if (!ver) staaf(top, rondom(a, r - .078, h + 1.801), .032, k, 6);
      }
      // Alleen de bies en enkele koorden. Voorkomt moiré in de verte.
      for (let i = 0; i < n; i++) {
        const bies = j => rondom(j, r - .078, h + 1.74 - .045 * Math.cos(TAU * j * 8 / n) - .045);
        staaf(bies(i), bies(i + 1), .013, zwart, 4);
        if (!ver && i % 4 !== 2) staaf(rondom(i, r - .02, h + .014), bies(i), .0045, zwart, 3);
      }
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    // l is hier de halve breedte, b de halve lengte. Dissel aan de -Y-zijde.
    if (d.soort === 'caravan') {
      const bodem = .417, neus = t => -b + (t - bodem) * .175;
      const alu = kleur('#acafb0'), lijst = kleur('#575e66'), rubber = kleur('#30333a');
      const ruit = kleur('#bac1ce'), glas = kleur('#515862'), luik = kleur('#7b8490');
      const schuin = (x, X, t, T, a, c, kl) =>
        kist(B, 'verf', A, x, X, neus(t) - c, neus(t) - a, z + t, z + T, kl,
             { top: [x, X, neus(T) - c, neus(T) - a], onder: true });
      vlak(-l + .06, l - .06, -b + .035, b - .038, .325, bodem, metaal, true);
      kist(B, 'verf', A, -l, l, -b, b, z + bodem, z + h - .074, k,
           { top: [-l, l, neus(h - .074), b], onder: true });
      kist(B, 'verf', A, -l, l, neus(h - .074), b, z + h - .074, z + h, tint(k, 1.07),
           { top: [-l + .033, l - .033, neus(h) + .115, b - .08] });
      schuin(-l * .862, l * .862, h - 1.036, h - .34, .002, .033, rubber);
      schuin(-l * .836, l * .836, h - 1.012, h - .374, .031, .052, ruit);
      schuin(-l * .884, l * .884, h - .334, h - .31, .004, .064, alu);
      schuin(-l * .912, l * .912, .526, h - 1.097, .001, .037, lijst);
      schuin(-l * .91, l * .91, h - 1.087, h - 1.054, .001, .046, alu);
      for (const s of [-1, 1]) {
        const a = s * .451 * l, w = .439 * l;
        schuin(a - w, a + w, .54, h - 1.117, .036, .049, luik);
        if (!ver) {
          schuin(a - w + .058, a + w - .058, .659, h - 1.194, .048, .057, lijst);
          for (let j = 0; j < 9; j++) {
            const t = .69 + (h - 1.94) * j / 9;
            schuin(a - w + .06, a + w - .06, t, t + .017, .056, .064, luik);
          }
          schuin(a - .074, a + .074, h - 1.031, h - .991, .048, .079, metaal);
          schuin(s * l * .923 - .036, s * l * .923 + .036, h - .251, h - .206, 0, .031, alu);
          // Twee kleine dakluiken.
          vlak(s * .422 - .246, s * .422 + .246, -.416, -.011, h, h + .037, alu);
          vlak(s * .422 - .228, s * .422 + .228, -.395, -.032, h + .037, h + .068, k);
        }
        const zij = (y, Y, t, T, dik, kl) =>
          vlak(l * s - dik, l * s + dik, y, Y, t, T, kl);
        zij(-b + .393, b - .022, .831, .931, .008, luik);
        zij(-b + .393, b - .022, .937, .952, .008, rubber);
        zij(-.498, .797, h - 1.055, h - .378, .019, lijst);
        zij(-.471, .77, h - 1.031, h - .408, .028, glas);
        if (s > 0) {
          zij(.962, 1.632, bodem, h - .249, .012, lijst);
          zij(.984, 1.609, bodem + .024, h - .272, .023, k);
          zij(1.055, 1.512, h - 1.01, h - .398, .033, glas);
          zij(1.028, 1.135, 1.247, 1.292, .044, metaal);
        }
        vlak(s * .81 - .094, s * .81 + .094, b, b + .022, .521, .592, kleur('#952f2a'));
        // Smalle banden onder de carrosserie, met een conische velgrand.
        const x = l * s, n = ver ? 7 : 13;
        staaf([x * .821, .079, .303], [x, .079, .303], .303, band, n);
        staaf([x, .079, .303], [x + .027 * s, .079, .303], .303, band, n, .188);
        staaf([x + .027 * s, .079, .303], [x + .049 * s, .079, .303], .188, alu, n, .026);
        staaf([x * .711, -b + .233, .358], [0, -b - 1.151, .316], .054, alu, 4);
        staaf([x * .808, b - .36, .34], [x * .808, b - .238, -.016], .026, metaal, 4);
      }
      staaf([0, -b - 1.028, .315], [0, -b - 1.367, .315], .066, alu, 7, .049);
      staaf([0, -b - .873, .551], [0, -b - .873, .095], .028, metaal, 6);
      staaf([-.051, -b - .873, .085], [.051, -b - .873, .085], .085, rubber, 8);
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    if (d.soort === 'tuinmast') {
      const r = Math.min(l, b), n = ver ? 5 : 10, kop = kleur('#9b9e97');
      staaf([0, 0, -.046], [0, 0, h], r, k, n, .022);
      kraag(.023, h - .021, .055, h + .018, kop, n);
      kraag(.055, h + .018, 0, h + .073, kop, n);
      if (!ver) staaf([-.036, 0, 1.312], [-.038, 0, h - .014], .005, metaal, 3);
      if (d.baktype === 2) return true;
      // Een loshangend stukje gevouwen doek. Op de foto is geen tekst te lezen.
      const punten = [[-.021,0,h-.065],[-.186,.042,h-.452],[-.103,-.012,h-.536],
                      [-.219,.013,h-.864],[-.049,.022,h-.766],[-.047,.015,h-.437]];
      const plooi = (a, c, e, kleur_) => {
        const p = pos(...punten[a]), q = pos(...punten[c]), u = pos(...punten[e]);
        const norm = nrm(kruis(q.map((v,i)=>v-p[i]),u.map((v,i)=>v-p[i])));
        for (const s of [1,-1]) {
          const v = norm.map(t=>t*s);
          const ia = B.punt(...p,v,0,0,kleur_), ib = B.punt(...q,v,0,1,kleur_), ic = B.punt(...u,v,1,1,kleur_);
          B.drie(ia,s>0?ib:ic,s>0?ic:ib);
        }
      };
      plooi(0, 1, 5, kleur('#bcbeb3'));
      plooi(1, 2, 5, kleur('#a5a798'));
      plooi(2, 4, 5, kleur('#506387'));
      plooi(2, 3, 4, kleur('#af643e'));
      return true;
    }
    if (d.soort === 'hekpaal') {
      vlak(-l,l,-b,b,-.023,h-.109,k);
      const wit = kleur('#dcdedc'), x = l+.029, y = b+.029;
      vlak(-x,x,-y,y,h-.108,h-.058,wit);
      kist(B,'verf',A,-x,x,-y,y,z+h-.059,z+h,wit,{top:[-.015,.015,-.015,.015]});
      return true;
    }
    if (d.soort === 'vogelnet') {
      // Dunne blauwe dwarsdraden hangen tussen de steunpunten boven het zachte fruit.
      const m = Math.max(1, Math.round(l / 1.31)), p = i => -l + 2*l*i/m;
      for (let i=0; i<=m; i++) {
        for (const s of [-1,1]) {
          staaf([p(i),s*b,-.046],[p(i),s*b,h+.044],.026,metaal,5);
          if (i) staaf([p(i-1),s*b,h],[p(i),s*b,h],.023,k,4);
        }
        staaf([p(i),-b,h],[p(i),b,h],.021,k,4);
      }
      if (!ver) {
        const draden = Math.max(3, Math.round(2*b/.211));
        for (let i=1; i<draden; i++) {
          const y = -b+2*b*i/draden;
          for (let j=1; j<=m; j++) {
            const mid = [(p(j-1)+p(j))*.5,y,h-.151];
            staaf([p(j-1),y,h],mid,.01,k,3);
            staaf(mid,[p(j),y,h],.01,k,3);
          }
        }
        for (let j=0; j<m; j++) for (let i=1; i<8; i++) {
          const x = p(j)+(p(j+1)-p(j))*i/8, a = h-.151*Math.min(i/4,2-i/4);
          staaf([x,-b,a],[x,b,a],.011,k,3);
        }
      }
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    if (d.soort === 'tuinlamp') {
      const bol = d.baktype === 1, n = ver ? 7 : 12, voet = bol ? h - .336 : h - .621;
      const glas = kleur(bol ? '#e2e0d6' : '#c9c4ad');
      staaf([0,0,-.041], [0,0,voet+.012], .043, k, n, .03);
      if (!ver) {
        kraag(.079, -.033, .079, .123, k, n);
        kraag(.079, .123, .04, .282, k, n);
      }
      kraag(.031, voet-.132, .089, voet, k, n);
      if (bol) {
        const m = ver ? 4 : 7, r = .167;
        for (let j=0; j<m; j++) {
          const a = Math.PI*j/m, c = Math.PI*(j+1)/m;
          kraag(r*Math.sin(a), h-r*(1+Math.cos(a)), r*Math.sin(c), h-r*(1+Math.cos(c)), glas, n);
        }
      } else {
        kraag(.089, voet, .113, voet+.052, k, 6);
        kraag(.101, voet+.052, .158, h-.241, glas, 6);
        for (let i=0; i<6; i++) {
          const x = Math.cos(i*TAU/6), y = Math.sin(i*TAU/6);
          staaf([x*.102,y*.102,voet+.046], [x*.159,y*.159,h-.232], .012, k, 4);
        }
        kraag(.158, h-.241, .198, h-.219, k, 6);
        kraag(.198, h-.219, .054, h-.086, k, 6);
        kraag(.054, h-.086, 0, h, k, 6);
      }
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    if (d.soort === 'tuinparasol') {
      // Vierkant doek met acht baleinen, licht doorgezakt tussen de spaken.
      const voet = kleur('#8b887c'), mast = kleur('#666259'), stof = tint(k,.66);
      vlak(-.319,.319,-.319,.319,-.016,.082,voet);
      staaf([0,0,.065],[0,0,h+.033],.035,mast,ver?5:9);
      const ring = [[l,0],[l,b],[0,b],[-l,b],[-l,0],[-l,-b],[0,-b],[l,-b]];
      const driehoek = (p,q,u) => {
        const no = nrm(kruis(q.map((v,i)=>v-p[i]),u.map((v,i)=>v-p[i])));
        for (const s of [1,-1]) {
          const n = no.map(v=>s*v), kl = s>0?k:stof;
          const a = B.punt(...p,n,0,0,kl), c = B.punt(...q,n,1,0,kl), e = B.punt(...u,n,0,1,kl);
          B.drie(a,s>0?c:e,s>0?e:c);
        }
      };
      for (let j=0; j<8; j++) {
        const [x,y] = ring[j], [u,v] = ring[(j+1)%8];
        const punt = i => [ring[i%8][0],ring[i%8][1],h-(i%2?.691:.647)];
        const p = pos(...punt(j)), q = pos(...punt(j+1)), top = pos(0,0,h);
        if (!ver) {
          const m = pos(.46*(x+u),.46*(y+v),h-.736);
          driehoek(top,p,m); driehoek(top,m,q);
          staaf([0,0,h-.696],[x*.45,y*.45,h-.336],.012,voet,4);
          staaf([0,0,h-.019],punt(j),.014,voet,4);
        } else driehoek(top,p,q);
      }
      return true;
    }
    if (d.soort === 'fruittrekker') {
      // De smalle rode trekker naast de oprit. De neus wijst naar +X.
      const wit = kleur('#e8e4d7'), raam = kleur('#486164'), rubber = kleur('#272a2a');
      const staal = kleur('#555857'), velg = kleur('#aaa698'), donker = tint(k,.56);
      const wiel = (x,r,u,w,s) => {
        // Een dwarsdoorsnede van de band, de afgeronde schouder,
        // verzonken velg en naaf. Een gewone buis zou radiale normalen
        // aan de vlakke zijwand geven, met een glimmende ster als gevolg.
        const n = ver ? 12 : r>.55 ? 24 : 20, stap = ver ? 0 : r>.55 ? 15 : 12;
        const [px,py] = pos(x,s*u,0), basis = ZT(px,py)-z+r*.954;
        const rond = (a,v,d) => [x+d*Math.cos(a), s*(u+v), basis+d*Math.sin(a)];
        const profiel = ver ? [
          [-w,.001,staal],[-w,.83,band],[-w*.78,.962,rubber],[w*.77,.962,rubber],
          [w,.841,rubber],[w+.018,.519,band],[w+.01,.149,velg],[w+.042,.001,staal]
        ] : [
          [-w-.036,.002,staal],[-w-.028,.463,staal],[-w-.031,.531,velg],
          [-w-.038,.819,band],[-w,.924,rubber],[-w*.827,.965,rubber],
          [w*.827,.965,rubber],[w,.931,rubber],[w+.037,.841,rubber],
          [w+.048,.692,band],[w+.035,.552,rubber],[w+.013,.516,band],
          [w+.037,.512,velg],[w+.042,.483,velg],[w-.006,.44,velg],
          [w-.013,.406,velg],[w+.019,.271,velg],[w+.021,.148,velg],
          [w+.053,.142,staal],[w+.061,.123,staal],[w+.061,.001,staal]
        ];
        B.laag = WI.verf; B.dicht = 2; B.uit = 0;
        for (let j=1; j<profiel.length; j++) {
          const [a,p] = profiel[j-1], [c,q,kl] = profiel[j], dy = c-a, dr = (q-p)*r;
          const len = Math.hypot(dy,dr);
          let i0,i1;
          for (let i=0; i<=n; i++) {
            const t = TAU*i/n, no = A.n([Math.cos(t)*dy/len,-s*dr/len,Math.sin(t)*dy/len]);
            const i2 = B.punt(...pos(...rond(t,a,p*r)),no,i/n,0,kl);
            const i3 = B.punt(...pos(...rond(t,c,q*r)),no,i/n,len,kl);
            if (i) {
              B.drie(i0,s>0?i1:i3,s>0?i3:i1);
              B.drie(i0,s>0?i3:i2,s>0?i2:i3);
            }
            i0=i2; i1=i3;
          }
        }
        const as = (a,c,v,kl,n,u=v) => buis(B,pos(...a),pos(...c),v,u,n,kl);
        as([x,0,basis],[x,s*u,basis],r*.186,metaal,7);
        if (!ver) {
          for (let j=0;j<stap;j++) {
            const a = j*TAU/stap;
            for (const v of [-1,1]) {
              const b_ = a + (v<0?.069:0);
              as(rond(b_,0,r*.962),rond(b_+.183,v*w*.951,r*.956),r*.049,rubber,4);
            }
          }
          for (let j=0;j<6;j++) {
            const a = TAU*j/6;
            as(rond(a,w+.014,r*.243),rond(a,w+.044,r*.243),.016,metaal,5,.008);
          }
        }
        B.dicht = 0;
      };
      vlak(-1.361,1.441,-.343,.343,.412,.814,metaal,true);
      vlak(-1.379,.143,-.521,.521,.811,1.238,donker);
      vlak(.12,1.568,-.369,.369,.824,1.352,k);
      vlak(1.562,1.604,-.309,.309,.911,1.287,rubber);
      vlak(1.432,1.729,-.449,.449,.499,.695,staal,true);
      vlak(-1.39,-1.309,-.518,.518,1.197,2.13,k);
      kist(B,'verf',A,-1.35,.124,-.56,.56,z+1.197,z+2.185,raam,
           {top:[-1.34,-.103,-.535,.535]});
      vlak(-1.457,-.016,-.639,.639,2.183,2.316,wit,true);
      vlak(-1.404,-.064,-.583,.583,2.315,2.357,k);
      for (const s of [-1,1]) {
        wiel(-.881,.676,.718,.176,s);
        wiel(1.036,.414,.691,.111,s);
        vlak(-1.583,-.121,s*.727-.219,s*.727+.219,1.386,1.451,staal,true);
        vlak(-1.549,-1.483,s*.763-.076,s*.763+.076,1.286,1.384,k);
        staaf([.143,.568*s,1.179],[-.086,.558*s,2.205],.045,k,5);
        staaf([-.368,.564*s,1.217],[-.477,.555*s,2.207],.037,k,5);
        staaf([-1.354,.569*s,1.191],[-1.353,.562*s,2.197],.041,k,5);
        vlak(-1.402,.196,s*.561-.024,s*.561+.024,1.127,1.232,k);
        vlak(.232,1.514,s*.373-.009,s*.373+.009,1.172,1.226,wit);
        vlak(1.575,1.618,s*.219-.064,s*.219+.064,1.089,1.202,wit);
        if (ver) continue;
        vlak(.707,.934,s*.373-.016,s*.373+.016,.993,1.304,wit);
        for (let j=0;j<4;j++) vlak(.742,.903,s*.378-.018,s*.378+.018,1.016+.077*j,1.051+.077*j,staal);
        vlak(-1.375,-1.182,s*.641-.008,s*.641+.008,2.226,2.278,metaal);
        vlak(-.332,-.113,s*.641-.008,s*.641+.008,2.226,2.278,metaal);
        vlak(-.279,.152,s*.657-.131,s*.657+.131,.407,.462,staal);
        vlak(-.221,.201,s*.613-.121,s*.613+.121,.696,.762,staal);
        staaf([-.134,s*.533,2.121],[.219,s*.793,2.057],.014,staal,4);
        vlak(.194,.241,s*.79-.058,s*.79+.058,1.868,2.097,rubber);
      }
      if (!ver) for (let j=0;j<6;j++) vlak(1.603,1.613,-.277,.277,.919+.062*j,.939+.062*j,staal);
      staaf([.374,.283,1.327],[.374,.283,2.081],.038,metaal,7);
      staaf([-.106,-.578,2.232],[-.106,-.661,2.48],.026,metaal,6);
      staaf([-.106,-.661,2.476],[-.106,-.661,2.592],.082,kleur('#df872c'),8,.069);
      staaf([-.106,-.661,2.592],[-.106,-.661,2.62],.069,kleur('#eba456'),8,.003);
      return true;
    }
    if (d.soort === 'weidelint') {
      // De linten hangen een beetje door tussen de isolatoren. De palen
      // volgen afzonderlijk de hoogte van het weiland tot aan de dijk.
      const m = Math.max(1,Math.round(l*2/3.215)), wit = kleur('#dfded0');
      const lint = (a,v,u,w,r) => {
        for (const q of [-1,1]) {
          const n = A.n([0,-q,0]);
          const p0 = B.punt(...pos(a,.045,v-r),n,0,0,wit);
          const p1 = B.punt(...pos(u,.045,w-r),n,1,0,wit);
          const p2 = B.punt(...pos(u,.045,w+r),n,1,1,wit);
          const p3 = B.punt(...pos(a,.045,v+r),n,0,1,wit);
          B.drie(p0,q>0?p1:p2,q>0?p2:p1);
          B.drie(p0,q>0?p2:p3,q>0?p3:p2);
        }
      };
      let a,w;
      B.laag = WI.verf; B.dicht = B.uit = 0;
      for (let i=0; i<=m; i++) {
        const x = l*(i*2/m-1), [u,v] = pos(x,0,0), t = ZT(u,v)-z;
        const f = Math.sin(u*11+v*7);
        if (i || !d.open) {
          staaf([x,0,t-.11], [x,0,t+h+f*.024], .045, tint(k,1+.12*f), ver?4:7,.038);
          if (!ver) staaf([x,0,t+h+f*.024-.02], [x,0,t+h+f*.024+.012], .039, tint(k,1.36),7,.005);
        }
        for (let j=0; j<d.baktype; j++) {
          const p = h*(.91-.309*j);
          if (!ver && (i || !d.open)) staaf([x,0,t+p], [x,.057,t+p],.022,band,5);
          if (i) {
            if (ver) lint(a,w+p,x,t+p,.018);
            else {
              const c = (x+a)*.5, v = (w+t)*.5+p-.036;
              lint(a,w+p,c,v,.015);
              lint(c,v,x,t+p,.015);
            }
          }
        }
        a = x; w = t;
      }
      return true;
    }
    if (d.soort === 'weidepalen') {
      // Losse reservepalen met de punten bijeen in de grasrand.
      for (let j=0; j<7; j++) {
        const v = (j-3)*.074, x = -.431+v*.78, y = Math.cos(7*j)*.132;
        const c = .374+v*.985, w = h+.093*Math.cos(j*2.941);
        const kl = tint(k,.76+.12*(j%4));
        staaf([x,y,-.066],[c,y,w],.048,kl,ver?4:7,.042);
        if (!ver) {
          staaf([c,y,w],[c+.032,y,w+.044],.042,tint(kl,1.52),7,.013);
          staaf([x*.19+c*.81,y,w*.81],[x*.19+c*.81,y+.068,w*.81],.024,band,5);
        }
      }
      return true;
    }
    if (d.soort === 'weidepaard') {
      // Drie stilstaande dieren achter de paddock. Omtrek, lengte en
      // kleur zijn afgeleid van de foto. Hoogte is de schofthoogte.
      const graast = d.baktype === 1, bruin = d.baktype === 2;
      const maan = kleur(bruin ? '#523322' : '#2b2422'), hoef = kleur('#443933');
      const neus = kleur(bruin ? '#644833' : '#423331'), oog = kleur('#1d1716');
      const f = h/1.49, N = ver ? 5 : 10;
      const grond = (x,y) => {
        const [u,v] = pos(f*x,f*y,0);
        return (ZT(u,v)-z)/f;
      };
      // Per doorsnede het middelpunt (x,z), de breedtestraal, de
      // richting van de tweede straal (dx,dz), en zo nodig de tint.
      const vorm = (kl,ring,n=N,y=0) => {
        B.laag = WI.verf; B.dicht = 2; B.uit = 0;
        const P = ring.map(([x,t,r,u,v,,dy=0]) => Array.from({length:n},(_,j)=>{
          const a = TAU*j/n, s = Math.sin(a);
          return [x+u*s, y+dy+Math.cos(a)*r, t+v*s];
        }));
        const min = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
        const delen = P.map((row,i) => row.map(([x,v,t],j) => {
          const langs = min(P[Math.min(P.length-1,i+1)][j],P[Math.max(0,i-1)][j]);
          const dwars = min(row[(j+1)%n],row[(j+n-1)%n]);
          const norm = nrm(kruis(dwars,langs));
          const kleur = tint(kl,(ring[i][5] || 1)*(.946+.076*norm[2]));
          return B.punt(...pos(f*x,f*v,f*t),A.n(norm),i/n,j/n,kleur);
        }));
        for (let i=1; i<delen.length; i++) {
          const a = delen[i-1], c = delen[i];
          for (let j=0; j<n; j++) {
            const m = (j+1)%n;
            B.drie(a[j],a[m],c[j]);
            B.drie(a[m],c[m],c[j]);
          }
        }
        const a = delen[0], c = delen[delen.length-1];
        for (let i=1; i+1<n; i++) {
          B.drie(a[0],a[i+1],a[i]); B.drie(c[0],c[i],c[i+1]);
        }
      };
      vorm(k,[
        [-.985,1.193,.071,0,.131],[-.901,1.186,.226,0,.254],
        [-.705,1.186,.312,0,.311],[-.503,1.165,.306,0,.306],
        [-.254,1.104,.318,0,.328],[.003,1.105,.331,0,.351],
        [.222,1.149,.298,0,.341],[.39,1.132,.235,0,.271],[.471,1.116,.085,0,.127]
      ],ver?6:14);
      for (const q of [-1,1]) {
        const y = q*.164, a = q*(graast?.142:.056), r = .279+a;
        const u = grond(r+.034,y), s = q*(bruin?.033:.076), x = -.767+s, c = grond(x+.028,y);
        // De voorknie ligt boven het pijpbeen. Het spronggewricht aan
        // het achterbeen steekt juist naar achteren uit.
        vorm(k,[
          [.252,1.203,.132,.179,-.071],[.251,.929,.114,.139,-.043],
          [.247+a*.28,.756,.081,.082,.022],
          [.264+a*.66,.53,.056,.065,.022,.78],
          [.266+a*.81,.416,.036,.035,.01,.58],
          [r-.018,.192+u,.051,.056,0,.5],[r+.017,.082+u,.045,.042,.034,.5]
        ],ver?4:8,y);
        vorm(k,[
          [-.727,1.264,.14,.196,.016],[-.715,1.033,.143,.194,.062],
          [-.647+s*.38,.841,.107,.116,.048],
          [x-.03,.557,.057,.073,-.006,.79],
          [x-.018,.426,.042,.039,.004,.58],
          [x-.006,.188+c,.053,.054,.014,.5],[x+.035,.08+c,.044,.043,.027,.49]
        ],ver?4:8,y);
        for (const [a,t] of [[r+.038,u],[x+.052,c]]) {
          vorm(hoef,[[a-.014,.113+t,.051,.056,0],[a+.006,.036+t,.069,.083,0],
            [a+.006,t-.009,.073,.086,0]],ver?4:8,y);
        }
      }
      // De staart valt iets opzij. Het linker dier graast, de twee
      // andere hebben hun hoofd geheven en kijken langs de afrastering.
      vorm(maan,[[-.875,1.383,.059,.044,0],[-1.011,1.286,.052,.059,-.023],
        [-1.063,.946,.066,.059,.004,1.04,.024],
        [-1.133,.51,.077,.082,-.046,1.12,.059],
        [-1.19,.221,.039,.041,-.028,1.29,.109]],ver?4:8);
      const kop = (x,t,hoek) => {
        const c = Math.cos(hoek), s = Math.sin(hoek);
        const punt = (a,b,v) => [x+a*c-v*s,b,t+a*s+v*c];
        const projecteer = rij => rij.map(([a,v,r,u,w,donker]) => {
          const [i,,j] = punt(a,0,v);
          return [i,j,r,u*c-w*s,u*s+w*c,donker];
        });
        vorm(k,projecteer([[-.054,.108,.073,.071,.047],[-.025,.023,.121,.133,.066],
          [.019,-.108,.129,.15,.091],[.126,-.239,.091,.111,.066],
          [.198,-.348,.078,.093,.052,.82],[.232,-.408,.077,.077,.043,.72]]));
        vorm(neus,projecteer([[.213,-.36,.083,.093,.052],[.258,-.418,.093,.082,.051],
          [.289,-.473,.067,.057,.034]]),ver?5:9);
        for (const q of [-1,1]) {
          const uit = (a,b,v) => punt(a,q*b,v).map(p=>p*f);
          staaf(uit(-.082,.054,.074),uit(-.074,.112,.228),.042*f,k,ver?4:7,.005*f);
          if (!ver) {
            staaf(uit(.05,.101,-.053),uit(.055,.122,-.048),.023*f,oog,8,.014*f);
            staaf(uit(.055,.122,-.048),uit(.058,.125,-.047),.014*f,oog,8,.003*f);
            staaf(uit(.293,.063,-.39),uit(.297,.086,-.388),.021*f,oog,7,.009*f);
          }
        }
      };
      if (graast) {
        const v = grond(1.052,0);
        vorm(k,[[.228,1.133,.21,.097,.285],[.461,1.145,.187,.178,.211],
          [.657,.989,.137,.164,.119],[.782,.759+v*.45,.109,.123,.082],
          [.894,.561+v,.084,.085,.064]]);
        vorm(maan,[[.202,1.466,.044,.019,.032],[.572,1.314,.056,.057,.044],
          [.783,1.06,.046,.048,.035],[.907,.823+v*.45,.044,.037,.021],
          [.972,.665+v,.027,.028,.024]],ver?4:8);
        kop(.913,.563+v,-.31);
      } else {
        vorm(k,[[.183,1.179,.215,-.251,.116],[.31,1.35,.174,-.239,.116],
          [.438,1.549,.146,-.182,.092],[.603,1.719,.105,-.121,.091],
          [.751,1.793,.081,-.07,.075]]);
        vorm(maan,[[.092,1.415,.037,-.039,.021],[.231,1.631,.044,-.046,.029],
          [.439,1.803,.049,-.045,.04],[.61,1.856,.046,-.024,.045],
          [.744,1.877,.035,-.019,.024]],ver?4:8);
        kop(.783,1.788,bruin?.055:.189);
      }
      B.dicht = 0;
      return true;
    }
    if (d.soort === 'kuipplant') {
      // De pot en het blad delen een voetpunt, ook op een hellend erf.
      const r = Math.min(l,b), p = d.zit, n = ver ? 7 : 13, rand = Math.min(.022,r*.09);
      const blad = kleur(d.deksel || '#63703f'), bloem = d.baktype > 1;
      const tak = kleur('#615337'), pet = kleur(d.baktype === 3 ? '#a22c33' : '#ece5d9');
      kraag(r*.715,-.028,r,p-rand,k,n);
      kraag(r,p-rand,r,p,tint(k,1.19),n);
      kraag(r,p,0,p,kleur('#3b3229'),n);
      const zaad = d.x*2.347+d.y*6.034;
      const m = ver ? 2 : bloem ? 7 : 8;
      const bol = (x,y,z,rx,rz,k) => bolnet(B,...pos(x,y,z),rx,rz,k,ver?4:5,.22,1,-1,ver?2:3);
      for (let i=0; i<m; i++) {
        const a = i*2.4+zaad, c = Math.cos(a), s = Math.sin(a);
        const w = i/(m-1), q = Math.sqrt(w), H = h-p, x = c*r*q, y = s*r*q;
        const t = p+H*(.863-w*(.332+.074*c));
        if (!ver || !bloem) staaf([x*.31,y*.31,p-.026],[x,y,t],.014,tak,4,.008);
        const fk = tint(blad,.98-.18*w+.109*s);
        bol(x,y,t,r*(ver?.89:.651),H*(ver?.213:.157),fk);
        if (ver) {
          if (bloem && !i) bol(x,y,t+H*.161,r*.59,r*.436,pet);
          continue;
        }
        // Spitse, iets terughangende bladeren aan beide kanten van de tak.
        for (let j=0; j<4; j++) {
          const u = Math.cos(a+j*2.431), v = Math.sin(a+j*2.431);
          const z0 = t+.101*H-j*.052*H;
          const i0 = [x*.901,y*.901,z0], i1 = [x+u*r*.569,y+v*r*.569,z0+.087*H];
          const i2 = [x+u*r*.943,y+v*r*.943,z0+.01*H];
          const links = [i1[0]-v*.139*r,i1[1]+u*.139*r,i1[2]];
          const rechts = [i1[0]+v*.139*r,i1[1]-u*.139*r,i1[2]];
          for (const zijde of [-1,1]) {
            const n = A.n([0,0,zijde]);
            const kleur = tint(fk,zijde>0?1.26:.79);
            const punt = p => B.punt(...pos(...p),n,0,0,kleur);
            const a = punt(i0), b = punt(links), c = punt(i2), d = punt(rechts);
            B.drie(a,zijde>0?d:b,c); B.drie(a,c,zijde>0?b:d);
          }
        }
        if (bloem && i%3!==2) bol(x+c*r*.28,y+s*r*.28,t+H*.112,r*.243,r*.212,pet);
      }
      return true;
    }
    if (d.soort === 'siercirkel') {
      // Gemetselde rozet vóór de dubbele voordeur. In de verte volstaan
      // de doorgaande ringen. Dichtbij zijn ook de stootvoegen zichtbaar.
      const r = Math.min(l,b), n = ver?6:17, kleurVoeg = tint(k,.48);
      B.laag = WI.verf; B.dicht = B.uit = 0;
      const bovenzijde = (j,m,a,r,k,lift) => {
        const t = j*TAU/m+a, x = Math.cos(t)*r, y = Math.sin(t)*r;
        const [u,v] = pos(x,y,0);
        return B.punt(u,v,ZT(u,v)+lift,[0,0,1],x,y,k);
      };
      for (let i=0; i<n; i++) {
        const u = i*r/n, v = (i+1)*r/n, m = ver?23:Math.max(7,Math.round((u+v)*Math.PI/.182));
        const pad = (i%2)*2.5/m, dik = ver?.008:.005;
        const boog = (a,b,voeg) => {
          for (let j=0; j<m; j++) {
            const kl = voeg?kleurVoeg:tint(k,(i>n-3?1.113:1)+.091*Math.cos(i*13.47+j*6.726));
            const kop = !ver && !voeg ? dik/v : 0;
            const punt = (t,r,k) => bovenzijde(t,m,pad+k,r,kl,voeg?.016:.024);
            const a0=punt(j,a,kop), b0=punt(j,b,kop), a1=punt(j+1,a,-kop), b1=punt(j+1,b,-kop);
            B.drie(a0,b0,b1);
            if (a>.0001) B.drie(a0,b1,a1);
          }
        };
        boog(u,v,true);
        boog(i?u+dik:0,v-dik,false);
      }
      return true;
    }
    if (d.soort === 'straatkolk') {
      const binnen = kleur('#25211d');
      vlak(-l,l,-b,b,.004,.026,k);
      vlak(-l+.022,l-.022,-b+.022,b-.022,.022,.028,binnen);
      for (let j=-2; j<=2; j++) vlak(j*l*.311-.013,j*l*.311+.013,-b+.015,b-.015,.028,.034,k);
      return true;
    }
    if (d.soort === 'beeldbank') {
      // De betonnen zitbank met in het midden het kleine tuinbeeld.
      const licht = kleur('#bdb7ad'), donker = kleur('#777269');
      const bol = (x,y,z,rx,rz,k) => {
        B.laag = WI.verf; B.dicht = B.uit = 0;
        bolnet(B,...pos(x,y,z),rx,rz,k,ver?5:9,0,1.05,-1,ver?3:5);
      };
      for (const q of [-1,1]) {
        const x = l*.67*q;
        vlak(x-.097,x+.097,-.152,.152,.014,.078,k);
        vlak(x-.073,x+.073,-.097,.097,.078,.327,k);
        vlak(x-.095,x+.095,-.134,.134,.31,.369,k);
      }
      vlak(-l,l,-.172,.163,.369,.411,k,true);
      vlak(-l-.017,l+.017,-.186,.178,.411,.435,tint(k,1.141),true);
      bol(0,-.076,.579,.117,.164,licht);
      bol(0,-.157,.796,.092,.116,licht);
      if (!ver) {
        bol(0,-.143,.869,.092,.062,tint(licht,.846));
        bol(0,-.244,.793,.02,.026,licht);
        staaf([-.024,-.244,.758],[.025,-.244,.758],.004,donker,4);
      }
      for (const q of [-1,1]) {
        const x = q*.061, knie = [x,-.237,.468], voet = [x,-.232,.244];
        staaf([x,.008,.465],knie,.049,licht,ver?5:8,.058);
        staaf(knie,voet,.053,licht,ver?5:8,.034);
        bol(...knie,.056,.055,licht);
        bol(...voet,.042,.04,licht);
        staaf(voet,[x,-.302,.237],.044,licht,6,.035);
        if (!ver) bol(x,-.302,.237,.035,.035,licht);
        const arm = [q*.113,-.093,.677], elleboog = [q*.114,-.216,.561];
        staaf(arm,elleboog,.042,licht,6,.033);
        if (!ver) { bol(...elleboog,.034,.034,licht); bol(...arm,.042,.049,licht); }
        staaf(elleboog,[q*.067,-.204,.725],.032,licht,6,.023);
        bol(q*.063,-.207,.741,.028,.046,licht);
        if (!ver) {
          bol(q*.034,-.242,.803,.007,.006,donker);
          bol(q*.09,-.153,.802,.018,.026,licht);
        }
        // Twee potjes met rode bloemen op de zitting.
        const s = q*.281;
        staaf([s,.018,.427],[s,.018,.542],.062,donker,ver?5:9,.084);
        bol(s,.018,.558,.087,.068,kleur('#4c6330'));
        for (let i=0; i<(ver?1:4); i++)
          bol(s+Math.sin(i*2.39)*.055,.019+Math.cos(i*2.39)*.047,.611+i*.004,.038,.03,kleur('#933030'));
      }
      if (!ver) {
        bol(.418,-.287,.127,.065,.09,licht);
        bol(.37,-.29,.214,.051,.056,licht);
        staaf([.373,-.304,.244],[.397,-.303,.314],.016,licht,5,.008);
        staaf([.366,-.277,.245],[.376,-.275,.319],.015,licht,5,.008);
      }
      return true;
    }
    // In erfstuk() direct vóór de nestschommel. De uiteinden van de zes
    // gebogen velden liggen op de hartlijnen van de gemetselde penanten.
    if (d.soort === 'tuinboogmuur') {
      const dak = tint(k,1.08), dd = b+.012, kop = .105;
      if (d.baktype === 2) {
        kist(B,'steen',A,-l,l,-b,b,z-.084,z+h-kop,k,{open:true});
        kist(B,'steen',A,-l-.016,l+.016,-dd,dd,z+h-kop,z+h,dak,{kwart:true});
        return true;
      }
      const laag = h-.334, r=.257, profiel = [];
      const snede = (x,g) => {
        const [u,v] = pos(x,0,0), a=ZT(u,v)-z;
        const p=profiel[profiel.length-1], t=a+g;
        profiel.push({x,a,t,m:p ? p.m+Math.hypot(x-p.x,t-p.t) : 0});
      };
      const hart = [-3.393,-1.398,.713,3.319,5.51,7.53,9.81].map(s => (s-3.2085)*l/6.7655);
      snede(-l,h);
      const n = ver ? 2 : 5;
      for(let j=1;j<hart.length;j++) {
        const a=hart[j-1]+.137, c=hart[j]-.137;
        snede(a,h);
        for(let i=0;i<=n;i++) {
          const w=i*Math.PI/(2*n);
          snede(a+.011+r*(1-Math.cos(w)),laag+r*(1-Math.sin(w)));
        }
        for(let i=n;i>=0;i--) {
          const w=i*Math.PI/(2*n);
          snede(c-.011-r*(1-Math.cos(w)),laag+r*(1-Math.sin(w)));
        }
        snede(c,h);
      }
      snede(l,h);
      B.laag=WI.steen; B.dicht=B.uit=0;
      function vlak4(a,c,e,f,n,kl) {
        const punt = p => B.punt(...pos(p[0],p[1],p[2]),A.n(n),p[3],p[4],kl);
        const i=punt(a), j=punt(c), q=punt(e), r=punt(f);
        B.drie(i,j,q); B.drie(i,q,r);
      }
      for(let j=1;j<profiel.length;j++) {
        const a=profiel[j-1], c=profiel[j];
        const normaal=nrm([a.t-c.t,0,c.x-a.x]);
        for(const y of [-1,1]) {
          const [p,q]=y===-1?[a,c]:[c,a], n=[0,y,0];
          const voet=u=>[u.x,y*b,u.a-.09,u.x+l,-.09];
          const borst=u=>[u.x,y*b,u.t-kop,u.x+l,u.t-kop-u.a];
          const rand=(u,e)=>[u.x,y*dd,u.t-kop+e,e,u.m*1.153];
          vlak4(voet(p),voet(q),borst(q),borst(p),n,k);
          vlak4(rand(p,0),rand(q,0),rand(q,kop),rand(p,kop),n,dak);
        }
        const kopvlak=(p,q)=>[p.x,q,p.t,q+dd,p.m*1.153];
        vlak4(kopvlak(a,-dd),kopvlak(c,-dd),kopvlak(c,dd),kopvlak(a,dd),normaal,dak);
      }
      for(const s of [-1,1]) {
        const p=s===-1?profiel[0]:profiel[profiel.length-1], n=[s,0,0];
        const zijkant=(y,t)=>[p.x,s*y,p.a+t,y+b,t];
        vlak4(zijkant(-b,-.09),zijkant(b,-.09),zijkant(b,h-kop),zijkant(-b,h-kop),n,k);
        vlak4(zijkant(-dd,h-kop),zijkant(dd,h-kop),zijkant(dd,h),zijkant(-dd,h),n,dak);
      }
      return true;
    }
    if (d.soort === 'stammetpot') {
      // Afgezaagde stam met twee zichtbare knoesten onder de zwarte schaal.
      const pot=kleur('#404043'), rand=kleur('#777675'), n=ver?7:13, r=Math.min(l,b), top=h-.233;
      B.laag=WI.hout; B.dicht=B.uit=0;
      const kant=(i,t) => {
        const a=i*TAU/n, b=1+.09*Math.sin(5*a-.7)+.042*Math.cos(3*a);
        const u=Math.cos(a), v=Math.sin(a), R=r*b*(1.106-.225*t+.042*Math.sin(4*a+5*t));
        return B.punt(...pos(u*R+.023*t,v*R-.013*t,-.058+(top+.058)*t),
                     A.n(nrm([u,v,.04])),r*a,t*top,tint(k, .862+.226*Math.cos(a*4-.32)));
      };
      let old;
      for(const t of (ver?[0,1]:[0,.21,.78,1])) {
        const rij=Array.from({length:n+1},(_,i)=>kant(i,t));
        if(old)for(let i=0;i<n;i++) {
          B.drie(old[i],old[i+1],rij[i+1]); B.drie(old[i],rij[i+1],rij[i]);
        }
        old=rij;
      }
      const dop=B.punt(...pos(.023,-.013,top),A.n([0,0,1]),0,0,tint(k,1.31));
      for(let i=0;i<n;i++)B.drie(dop,old[i],old[i+1]);
      if(!ver) {
        staaf([-.12,-.06,.661],[-.227,-.128,.792],.095,tint(k,.68),7,.067);
        staaf([.122,-.031,.454],[.248,-.094,.619],.086,tint(k,.88),6,.059);
        staaf([-.223,-.126,.788],[-.229,-.131,.795],.069,tint(k,1.47),7);
      }
      kraag(r*.776,top-.009,r*1.015,h-.091,pot,n);
      kraag(r*1.015,h-.091,r*.994,h-.062,rand,n);
      kraag(r*.994,h-.062,r*.914,h-.069,rand,n);
      kraag(r*.914,h-.069,0,h-.071,kleur('#5f5242'),n);
      if(!ver)for(let i=0;i<13;i++) {
        const a=i*2.39996, R=.033+i*.008, x=R*Math.cos(a), y=R*Math.sin(a);
        staaf([x,y,h-.074],[1.41*x,1.41*y,h+.064*Math.sin(5*a)],.011,kleur('#7c8243'),4,.026);
      }
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    if (d.soort === 'fruitnet') {
      // Drie rijen. De palen staan in de rijen, vrij van het sloottalud.
      // Het net tussen de steunpunten zakt door, ook in de verte. Smalle
      // gevlochten stroken geven echt doorzicht zonder transparantiemateriaal.
      const steunen = 5, hout=kleur('#8a704d'), dop=kleur('#eeeae0'), stik=tint(k,.82);
      const q = b-.384, r = h-.437, laag=.389;
      const X = i => l*(2*i/steunen-1), Y = j => [-b,-q,0,q,b][j];
      const Voet = Array.from({length:steunen+1},(_,i) =>
        Array.from({length:5},(_,j) => {
          const [u,v] = pos(X(i),Y(j),0); return ZT(u,v)-z;
        }));
      const H = (i,j) => Voet[i][j]+(j===0||j===4?r:h);
      function lint(a,c,p,kl) {
        const n=nrm(kruis(c.map((x,j)=>x-a[j]),p));
        const snij=(u,s)=>u.map((x,i)=>x+p[i]*s);
        B.laag=WI.verf; B.dicht=2; B.uit=0;
        const P=[snij(a,-1),snij(c,-1),snij(c,1),snij(a,1)];
        for(const s of [1,-1]) {
          const nor=A.n(n.map(v=>s*v));
          const f=P.map((p,j)=>B.punt(...pos(...p),nor,j===1||j===2?1:0,j>1?1:0,kl));
          if(s<0) f.reverse();
          B.drie(f[0],f[1],f[2]); B.drie(f[0],f[2],f[3]);
        }
        B.dicht=0;
      }
      const tussen=(a,c,f)=>a.map((v,j)=>meng(v,c[j],f));
      for(let i=0;i<=steunen;i++) {
        for(let j=1;j<=3;j++) {
          const x=X(i), y=Y(j), t=H(i,j);
          staaf([x,y,Voet[i][j]-.112],[x,y,t],.049,hout,ver?4:6,.041);
          vlak(x-.095,x+.094,y-.071,y+.071,t-.04,t+.024,dop,true);
        }
        for(const j of [0,4]) {
          const x=X(i), y=Y(j), t=H(i,j);
          staaf([x,y,Voet[i][j]-.072],[x,y,t+.034],.028,hout,4);
          if(!ver)vlak(x-.078,x+.081,y-.069,y+.066,t-.017,t+.032,dop);
        }
        if(!i)continue;
        // De uiteinden zakken minder dan het midden van het net.
        const rand=(j,s,t) => [X(i-1+s),Y(j),
            meng(Voet[i-1][j],Voet[i][j],s)+t-.157*4*s*(1-s)];
        for(let j=0;j<5;j++) {
          const top = j===0||j===4?r:h;
          for(const s of [0,.5])lint(rand(j,s,top),rand(j,s+.5,top),[0,0,.026],dop);
          if(j===0||j===4) {
            for(const s of [0,.5])lint(rand(j,s,laag),rand(j,s+.5,laag),[0,0,.018],k);
            const m=ver?6:20;
            for(let a=1;a<m;a++) {
              const t=meng(laag,top,a/m);
              for(const s of [0,.5])lint(rand(j,s,t),rand(j,s+.5,t),[0,0,ver?.025:.009],k);
            }
            if(!ver)for(let a=1;a<22;a++) {
              const s=a/22;
              lint(rand(j,s,laag),rand(j,s,top),[.008,0,0],stik);
            }
          }
        }
        for(let j=0;j<4;j++) {
          const p=j===0?r:h, P=j===3?r:h;
          const m=ver?2:6;
          for(let a=0;a<m;a++) {
            const f=a/m;
            lint(rand(j,f,p),rand(j+1,f,P),[a?(ver?.056:.026):.039,0,0],a?k:dop);
          }
          if(!ver)for(let a=1;a<(j===1||j===2?9:2);a++) {
            const f=a/(j===1||j===2?9:2);
            const rooster=s=>tussen(rand(j,s,p),rand(j+1,s,P),f);
            for(const s of [0,.5])lint(rooster(s),rooster(s+.5),[0,.021,0],k);
          }
          if(i===steunen)lint(rand(j,1,p),rand(j+1,1,P),[.039,0,0],dop);
          if(i===1||i===steunen) {
            const s=i===1?0:1, m=ver?5:12;
            for(let a=0;a<m;a++)lint(rand(j,s,meng(laag,p,a/m)),
              rand(j+1,s,meng(laag,P,a/m)),[0,0,ver?.033:.014],k);
          }
        }
      }
      return true;
    }
    if (d.soort === 'tuinpoortje') {
      // Spijlen en afzonderlijke ronde scharnier- en sluitpalen.
      const beslag=tint(k,.54), voet=x=>{
        const [u,v]=pos(x,0,0); return ZT(u,v)-z;
      };
      const bodem=Math.max(voet(-l),voet(l))+.067, links=-l+.101, rechts=l-.101;
      for(const x of [-l+.038,l-.038]) {
        staaf([x,0,voet(x)-.098],[x,0,bodem+h-.072],.045,k,ver?6:10);
        staaf([x,0,bodem+h-.077],[x,0,bodem+h-.041],.056,beslag,ver?6:10,.039);
      }
      for(const t of [bodem,bodem+h-.155])vlak(links,rechts,-.023,.023,t,t+.044,k,true);
      for(let i=0;i<=7;i++) {
        const x=meng(links+.017,rechts-.017,i/7);
        if(!i||i===7)vlak(x-.018,x+.018,-.022,.022,bodem,bodem+h-.111,k);
        else staaf([x,0,bodem+.033],[x,0,bodem+h-.154],.011,k,ver?4:6);
      }
      vlak(rechts-.063,rechts+.026,-.036,.022,bodem+.683,bodem+.821,beslag);
      vlak(rechts-.111,rechts-.026,-.072,-.033,bodem+.769,bodem+.794,k);
      for(const t of [.18,h-.334])vlak(-l+.039,links+.027,-.03,.026,bodem+t,bodem+t+.053,beslag);
      return true;
    }
    // In erfstuk() direct vóór nestschommel. Zeskantige bovenrand en
    // een lage ronde kop op de groene brievenbus van Oude Rijksweg 4.
    if (d.soort === 'straatbus') {
      const n=ver?6:10, r=Math.min(l,b), rand=tint(k,1.28), mat=tint(k,.54);
      const goud=kleur('#b6a36a');
      vlak(-l,l,-b,b,-.023,.095,mat);
      vlak(-l+.022,l-.022,-b+.021,b-.021,.093,h-.321,k);
      vlak(-l+.008,l-.008,-b+.009,b-.009,h-.331,h-.274,rand);
      vlak(-l+.017,l-.017,-b+.021,b-.021,h-.271,h-.197,k);
      vlak(-l-.021,l+.021,-b-.023,b+.023,h-.197,h-.169,mat,true);
      if(!ver) {
        vlak(-l+.044,l-.044,-b+.009,-b+.019,.175,h-.369,mat);
        vlak(-l+.063,l-.063,-b+.002,-b+.01,.195,h-.392,k);
        vlak(-l+.05,l-.05,-b-.012,-b+.015,h-.436,h-.419,goud);
        vlak(-l+.051,l-.051,-b+.008,-b+.022,h-.468,h-.436,band);
        staaf([.062,-b+.025,h-.531],[.062,-b-.016,h-.531],.017,goud,7);
      }
      kraag(r*1.093,h-.171,r*.962,h-.105,k,n);
      kraag(r*.962,h-.105,.044,h-.068,k,n);
      kraag(.044,h-.068,.047,h-.046,rand,n);
      kraag(.047,h-.046,0,h,k,n);
      return true;
    }
    if (d.soort === 'bermkast') {
      const rand=tint(k,1.21), rood=kleur('#b8322c');
      vlak(-l,l,-b,b,-.054,h-.087,k);
      vlak(-l-.018,l+.018,-b-.012,b+.011,h-.09,h-.057,rand);
      kraag(.043,h-.058,.043,h-.013,rood,6);
      kraag(.043,h-.013,0,h,rood,6);
      if(!ver) {
        vlak(-l+.029,l-.031,-b-.013,-b,.064,h-.152,tint(k,.89));
        vlak(l-.082,l-.064,-b-.021,-b-.007,h-.28,h-.218,metaal);
      }
      return true;
    }
    if (d.soort === 'poortvleugel') {
      // Draaispil op het linker uiteinde van het plaatselijke X-vlak.
      // Beide bladen staan in de lengte van het zijpad open.
      const bol=d.baktype===1, voet=x=>{const [u,v]=pos(x,0,0);return ZT(u,v)-z;};
      const links=-l+.101, rechts=l-.03, as=-l+.052;
      const a=voet(as), onder=Math.max(a,voet(rechts))+.079;
      const boven=t=>a+h-(bol ? .438*(1-t*t*(3-2*t)):0);
      const x=t=>meng(links,rechts,t), palen=Math.round(2*l/.143);
      const kop=boven(0)-.035;
      vlak(as-.046,as+.046,-.047,.047,a-.042,kop,k);
      vlak(as-.055,as+.055,-.057,.057,kop,kop+.032,tint(k,1.12));
      staaf([as,0,kop+.031],[as,0,kop+.124],.059,k,ver?5:8,.011);
      vlak(links,rechts,-.024,.024,onder,onder+.046,k,true);
      if(!bol) {
        vlak(links+.007,rechts-.005,-.013,.013,onder+.033,onder+.376,tint(k,.82));
        vlak(links,rechts,-.024,.024,onder+.366,onder+.398,k);
      }
      for(let j=0;j<=palen;j++) {
        const f=j/palen, u=x(f), top=boven(f);
        const dik=(j===0||j===palen) ? .021 : .011;
        staaf([u,0,onder+(bol ? .02:.38)],[u,0,top-.026],dik,k,ver?4:6);
        if(!ver) {
          staaf([u,0,top-.061],[u,0,top-.027],.014,k,5,.029);
          staaf([u,0,top-.027],[u,0,top+.035],.029,k,5,.004);
        }
      }
      const m=bol?(ver?4:9):1;
      for(let i=1;i<=m;i++)for(const dz of [.12,.238]) {
        staaf([x((i-1)/m),0,boven((i-1)/m)-dz],
              [x(i/m),0,boven(i/m)-dz],.014,k,ver?4:6);
      }
      for(const t of [onder+.191,kop-.314])vlak(as,links+.042,-.028,.026,t,t+.044,k);
      return true;
    }
    if (d.soort === 'hangrek') {
      // De ophanging gaat aan één korte tak de boom in. Geen paaltjes
      // onder de zitting of extra stam naast de ingemeten fruitboom.
      const koord=kleur('#555849'), hout=kleur('#56432e');
      const zit=d.zit||.533;
      staaf([.765,.023,h-.352],[.327,0,h-.111],.062,hout,ver?5:7,.046);
      staaf([.327,0,h-.111],[-l-.086,.014,h],.046,hout,ver?5:7,.023);
      vlak(-l,l,-b,b,zit,zit+.037,k,true);
      for(const s of [-1,1]) {
        const x=s*(l-.018);
        for(const y of [-b+.016,b-.016]) {
          staaf([x,y,zit+.016],[x,y,zit+.293],.013,k,5);
          staaf([x,y,zit+.283],[x,0,h-.098*(x+l)],.006,koord,4);
        }
        for(const t of [.151,.276]) {
          vlak(x-.013,x+.013,-b,b,zit+t,zit+t+.023,k);
          const y=s*(b-.016);
          vlak(-l,l,y-.012,y+.012,zit+t,zit+t+.023,k);
        }
      }
      return true;
    }
    // In erfstuk(), direct vóór het blok voor de nestschommel.
    if (d.soort === 'zitblok') {
      // Doorlopende lichte plank met twee donkergrijze stenen zijkanten.
      const voet = kleur('#393b40');
      for (const x of [-l+.094,l-.094]) {
        vlak(x-.094,x+.094,-b,b,-.039,h-.012,voet);
        if (!ver) vlak(x-.092,x+.092,-b-.011,b+.012,h-.188,h-.176,tint(voet,.67));
      }
      vlak(-l+.179,l-.179,-b+.032,b-.036,h-.119,h,k,true);
      if (!ver) vlak(-l+.19,l-.19,b-.127,b-.062,.07,h-.11,voet);
      return true;
    }
    if (d.soort === 'erfwerktuig') {
      // Twee aparte werktuigen tegen de groene zijwand. De lichtere
      // draaiende delen van de wielen liggen terug in het rubber.
      const quad = d.baktype === 1, velg = kleur('#36363b'), naaf = kleur('#1e2125');
      const rubber = kleur('#262628'), staal = kleur('#8b9088');
      const wiel = (x,r,u,w,s) => {
        const [px,py] = pos(x,s*u,0), basis = ZT(px,py)-z+r*.976;
        const rond = (a,v,d) => [x+d*Math.cos(a),s*(u+v),basis+d*Math.sin(a)];
        const n = ver ? 8 : quad ? 16 : 12;
        const profiel = ver ? [
          [-w,.001,naaf],[-w,.894,rubber],[w,.97,rubber],[w,.471,band],[w+.006,.001,naaf]
        ] : [
          [-w,.001,naaf],[-w,.814,rubber],[-w*.78,.963,rubber],
          [w*.78,.963,rubber],[w,.891,rubber],[w+.009,.733,band],
          [w,.544,rubber],[w-.023,.514,naaf],[w-.014,.461,velg],
          [w-.027,.419,velg],[w-.035,.213,naaf],[w+.003,.148,velg],
          [w+.012,.001,naaf]
        ];
        B.laag = WI.verf; B.dicht = 2; B.uit = 0;
        for (let j=1; j<profiel.length; j++) {
          const [a,p] = profiel[j-1], [c,q,kl] = profiel[j], dy = c-a, dr = (q-p)*r;
          const len = Math.hypot(dy,dr);
          let i0,i1;
          for (let i=0; i<=n; i++) {
            const t = TAU*i/n, no = A.n([Math.cos(t)*dy/len,-s*dr/len,Math.sin(t)*dy/len]);
            const i2 = B.punt(...pos(...rond(t,a,p*r)),no,i/n,0,kl);
            const i3 = B.punt(...pos(...rond(t,c,q*r)),no,i/n,len,kl);
            if (i) {
              B.drie(i0,s>0?i1:i3,s>0?i3:i1);
              B.drie(i0,s>0?i3:i2,s>0?i2:i3);
            }
            i0=i2; i1=i3;
          }
        }
        B.dicht = 0;
        staaf([x,0,basis],[x,s*u,basis],r*.186,metaal,5);
        if (!ver && quad) for (let j=0;j<12;j++) {
          const a = TAU*j/12;
          staaf(rond(a,-w*.786,r*.951),rond(a+.132,w*.728,r*.951),.013,rubber,4);
        }
      };
      if (quad) {
        vlak(-.842,.838,-.256,.256,.231,.475,naaf,true);
        vlak(-.429,.374,-.318,.318,.411,.663,k);
        vlak(-.186,.423,-.238,.238,.648,.75,naaf);
        kist(B,'verf',A,-.571,-.116,-.319,.319,z+.62,z+.862,k,
             {top:[-.422,-.257,-.238,.238]});
        for (const s of [-1,1]) {
          wiel(-.624,.311,.427,.126,s);
          wiel(.612,.329,.423,.153,s);
          const x = .592*s;
          kist(B,'verf',A,x-.387,x+.387,-.564,.564,z+.664,z+.74,k,
               {top:[x-.255,x+.255,-.55,.55],onder:true});
          staaf([x,.009,.685],[x,.009,.342],.071,naaf,6);
          staaf([-.372,0,.802],[-.302,s*.282,.98],.02,metaal,5);
          staaf([-.302,s*.272,.98],[-.248,s*.429,.984],.026,band,5);
          if (!ver) {
            vlak(-.989,-.957,s*.384-.099,s*.384+.099,.627,.689,kleur('#d6d3ac'));
            vlak(.948,.966,s*.388-.078,s*.388+.078,.626,.679,kleur('#932e24'));
            staaf([-.523,s*.323,.737],[-.328,s*.247,.863],.022,staal,4);
            staaf([-.473,s*.441,.679],[-.306,s*.448,.297],.021,naaf,4);
            staaf([.442,s*.437,.659],[.294,s*.451,.293],.024,naaf,4);
          }
        }
        vlak(-.306,.296,-.506,.506,.273,.314,band,true);
        vlak(-.888,-.48,-.348,.348,.473,.662,k,true);
        vlak(-.963,-.885,-.27,.27,.496,.649,naaf,true);
        vlak(.475,.916,-.407,.407,.739,.94,k,true);
        vlak(.456,.931,-.419,.419,.924,.974,tint(k,1.28));
        staaf([-.886,0,.434],[-1.28,0,h],.016,metaal,5);
        if (!ver) {
          staaf([-1.28,0,h-.006],[-1.323,0,h+.016],.018,band,5);
          staaf([-.126,-.325,.421],[-.126,-.347,.421],.047,staal,8);
          vlak(.518,.852,-.422,-.413,.864,.903,kleur('#892d29'));
        }
      } else {
        for (const s of [-1,1]) wiel(.436,.209,.391,.089,s);
        vlak(-.686,.611,-.277,.277,.207,.308,metaal,true);
        const [px,py] = pos(-.557,0,0);
        const poot = ZT(px,py)-z;
        vlak(-.604,-.505,-.041,.041,poot-.023,.231,metaal,true);
        vlak(-.618,-.489,-.189,.189,poot-.023,poot+.039,band);
        vlak(-.693,.011,-.275,.275,.304,.604,k,true);
        vlak(-.744,-.15,-.327,.327,.564,1.043,staal,true);
        vlak(-.768,-.134,-.348,.348,1.023,1.068,metaal);
        vlak(-.035,.575,-.326,.326,.398,.76,naaf,true);
        vlak(.142,.523,-.284,.284,.748,.817,metaal);
        const boog = [[-.55,-.326,1.033],[-.127,-.336,1.047],
                      [.049,-.343,.981],[.15,-.343,.829],[.169,-.343,.547]];
        for (let i=1;i<boog.length;i++) staaf(boog[i-1],boog[i],.056,k,ver?4:8);
        if (!ver) {
          staaf([-.48,-.305,.371],[-.157,-.305,.371],.049,band,6);
          for (const s of [-1,1]) {
            staaf([.094,s*.346,.293],[.424,s*.36,.671],.025,metaal,5);
            staaf([.425,s*.359,.656],[.722,s*.367,.617],.031,metaal,4);
          }
        }
      }
      return true;
    }
    // In erfstuk() direct vóór de nestschommel. De twee velden volgen de
    // opgemeten hartlijn. De plaats van het staanderhart blijft ongewijzigd.
    if (d.soort === 'basketpaal') {
      const staal = kleur('#677076'), rood = kleur('#ba4626'), wit = kleur('#e7e5df');
      const p = .467, x = p+.034, y = .794, i = h-.158, u = h+.911;
      const r = .229, m = x+.315;
      staaf([0,0,-.082],[0,0,h+.387],l,k,ver?6:9);
      vlak(-.126,.126,-.13,.13,-.071,.041,staal);
      vlak(-.056,p-.038,-.049,.049,h+.196,h+.291,staal,true);
      for (const j of [-1,1]) {
        staaf([0,0,h-.151],[p-.05,j*.394,h+.031],.031,staal,5);
        if (!ver) {
          staaf([0,0,h+.251],[p-.046,j*.364,h+.593],.023,staal,5);
          vlak(p-.067,p-.028,j*.38-.027,j*.38+.027,h-.032,h+.671,k);
        }
      }
      vlak(p-.034,x,-y,y,i,u,wit,true);
      for (const j of [-1,1]) {
        const f = j < 0 ? i+.014 : u-.014;
        vlak(p-.036,x+.002,-y,y,f-.015,f+.015,metaal);
        vlak(p-.036,x+.002,j*(y-.016)-.015,j*(y-.016)+.015,i+.029,u-.029,metaal);
        const t = j < 0 ? h+.042 : h+.464;
        vlak(x,x+.005,-.289,.289,t-.019,t+.019,rood);
        vlak(x,x+.005,j*.269-.019,j*.269+.019,h+.061,h+.445,rood);
      }
      vlak(x,m-r+.023,-.067,.067,h-.046,h+.002,rood,true);
      if (!ver) vlak(x-.01,x+.018,-.077,.077,h-.126,h+.017,rood);
      const n = ver ? 10 : 24;
      const punt = (j,v=0) => {
        const a = TAU*j/n, R = (1-v)*r+v*.146;
        return [m+Math.cos(a)*R, Math.sin(a)*R, h-v*.401];
      };
      for (let j=0; j<n; j++) {
        staaf(punt(j),punt(j+1),.012,rood,ver?4:6);
        if (!ver && j%2===0) {
          for (const a of [-1,1]) {
            staaf(punt(j),punt(j+a*2,.5),.0042,wit,3);
            staaf(punt(j+a*2,.5),punt(j+a*4,1),.0037,wit,3);
          }
          staaf(punt(j,1),punt(j+2,1),.004,wit,3);
        }
      }
      return true;
    }
    if (d.soort === 'tafeltennis') {
      const wit = kleur('#efeee5'), beton = kleur('#a9a7a1'), net = kleur('#384156');
      vlak(-l,l,-b,b,h-.085,h-.032,beton,true);
      vlak(-l,l,-b,b,h-.032,h,k);
      for (const j of [-1,1]) {
        const x = j*.53*l, a = j*(l-.014), c = j*(b-.014);
        kist(B,'verf',A,x-.104,x+.104,-b*.643,b*.643,z-.065,z+h-.084,beton,
             {top:[x-.087,x+.087,-b*.47,b*.47]});
        vlak(a-.012,a+.012,-b,b,h,h+.003,wit);
        vlak(-l+.026,l-.026,c-.012,c+.012,h,h+.003,wit);
        vlak(-.021,.021,c-.031,c+.031,h-.003,h+.16,metaal);
        if (!ver) vlak(x-.162,x+.162,-b*.701,b*.701,-.061,.059,tint(beton,.816));
      }
      vlak(-l+.026,l-.026,-.006,.006,h,h+.002,wit);
      vlak(-.01,.01,-b,b,h+.145,h+.159,wit);
      if (ver) vlak(-.006,.006,-b,b,h+.01,h+.145,net);
      else {
        for (let j=0; j<5; j++) staaf([0,-b,h+.011+.029*j],[0,b,h+.011+.029*j],.0048,net,3);
        for (let j=1; j<37; j++) {
          const y = b*(j/18.5-1);
          staaf([0,y,h+.011],[0,y,h+.147],.0047,net,3);
        }
      }
      return true;
    }
    if (d.soort === 'zanddoek') {
      // De lage banden liggen al op het plein. Het zeil volgt hun iets
      // scheve hoeken en ligt aan de binnenkant lager door het eigen gewicht.
      const zwart = kleur('#29374c'), rand = tint(k,.772), wit = kleur('#aab7bf');
      const n = ver ? 5 : 14, m = ver ? 4 : 10;
      const ijk = [[-.976,-.989,.25],[.904,-1,.2],[-.876,.895,.25],[.844,.908,.16]];
      // Gebruik dezelfde vier grondhoogten voor alle zoom- en roosterranden.
      for (const q of ijk) {
        const [u,v] = pos(l*q[0],b*q[1],0);
        q[2] += ZT(u,v)-z;
      }
      function stof(u,v) {
        const f = [(1-u)*(1-v),u*(1-v),(1-u)*v,u*v];
        const [x,y,t] = [0,1,2].map(j=>ijk.reduce((q,p,i)=>q+p[j]*f[i],0));
        const spanning = 16*u*v*(1-u)*(1-v);
        const rimpel = .009*Math.sin(TAU*(u*11+v*1.5))+.005*Math.cos(TAU*(v*7+u*3));
        return [l*x,b*y,t+h*.71-.121*spanning+rimpel];
      }
      const rooster = [];
      B.laag = WI.verf; B.dicht = 2; B.uit = 0;
      for (let j=0; j<=m; j++) for (let i=0; i<=n; i++) {
        const u = i/n, v = j/m;
        const p = stof(u,v), links = stof(u-.01,v), rechts = stof(u+.01,v);
        const boven = stof(u,v+.01), onder = stof(u,v-.01);
        const nor = nrm(kruis(rechts.map((x,t)=>x-links[t]),boven.map((x,t)=>x-onder[t])));
        const c = tint(k,.972+.044*Math.cos((i+2*j)*2.117));
        rooster.push(B.punt(...pos(...p),A.n(nor),u,v,c));
        if (i && j) {
          const a = rooster.length-1, r = rooster[a-n-2], q = rooster[a];
          B.drie(r,rooster[a-n-1],q); B.drie(r,q,rooster[a-1]);
        }
      }
      B.dicht = 0;
      // Afhangende zoom, aan de onderzijde tot de grond voor de open
      // uiteinden van de twee bestaande betonnen banden.
      for (let j=0; j<4; j++) {
        const neem = i => j===0 ? stof(i,0) : j===1 ? stof(1,i) : j===2 ? stof(1-i,1) : stof(0,1-i);
        const N = j%2 ? m : n;
        let p = neem(0);
        for (let i=1; i<=N; i++) {
          const q = neem(i/N), norm = A.n(nrm([q[1]-p[1],p[0]-q[0],0]));
          const punt = (v,t,k) => B.punt(...pos(v[0],v[1],v[2]-t),norm,0,0,k);
          const a = punt(p,.327,zwart), b = punt(q,.327,zwart);
          const r = punt(p,0,rand), s = punt(q,0,rand);
          B.drie(a,b,s); B.drie(a,s,r);
          if (!ver) {
            staaf(p,q,.017,rand,4);
            if (i%2===1) staaf([q[0],q[1],q[2]-.067],q,.016,wit,5);
          }
          p=q;
        }
      }
      return true;
    }
    if (d.soort === 'zwerfkei') {
      // Grove breukvlakken, deels in de bodem verzonken.
      const n = ver ? 7 : 12, zaad = d.y*1.298+d.x*.917;
      const lagen = ver ? [[.69,-.21],[1,.46],[.56,.91]] :
        [[.752,-.22],[.941,.16],[1,.43],[.823,.759],[.566,.939],[.263,.985]];
      const ring = (r,t,i) => {
        const a = (i+.51*t)*TAU/n+zaad, f = 1+.067*Math.sin(5*a+2.7*t);
        return [r*l*(Math.cos(a)*f+.078*t),r*b*(Math.sin(a)*f-.023*t),
                h*(t+Math.sin(2*a+t*3.1)*.067*(1-.55*t))];
      };
      B.laag = WI.verf; B.uit = 0; B.dicht = 2;
      function facet(a,c,e) {
        const f = nrm(kruis(c.map((x,i)=>x-a[i]),e.map((x,i)=>x-a[i])));
        const grond = (a[2]+c[2]+e[2])/(3*h);
        const v = tint(k,.751+grond*.29+.069*Math.sin(a[0]*12.86+c[1]*9+zaad));
        const p = q => B.punt(...pos(...q),A.n(f),0,0,v);
        B.drie(p(a),p(c),p(e));
      }
      for (let i=0;i<n;i++) {
        let p = ring(...lagen[0],i), q = ring(...lagen[0],i+1);
        for (let j=1; j<lagen.length; j++) {
          const a = ring(...lagen[j],i), c = ring(...lagen[j],i+1);
          facet(p,q,c); facet(p,c,a);
          p = a; q = c;
        }
        facet(p,q,[0,0,h]);
      }
      B.dicht = 0;
      return true;
    }
    if (d.soort === 'stapstam') {
      const n = ver ? 7 : 12, r = Math.min(l,b), f = .013;
      const hout = kleur('#bc9f78'), licht = kleur('#caae85');
      kraag(r,-.054,r*.972,h-f,k,n);
      kraag(r*.972,h-f,r*.914,h,hout,n);
      if (ver) kraag(r*.914,h,0,h,hout,n);
      else {
        for (let i=0; i<5; i++) kraag(r*.914*(5-i)/5,h,r*.914*(4-i)/5,h,i%2?licht:hout,n);
        for (let i=0; i<5; i++) {
          const a = i*TAU/5 + Math.cos(d.y);
          const p = (t,w) => [t*r*Math.cos(a),t*r*Math.sin(a),w];
          staaf(p(.995,.021),p(.961,(.682+.152*Math.sin(3*i))*h),.0042,tint(k,.717),3,.002);
          if (i%2===0) staaf(p(.914,h),p(.677-.066*i,h+.001),.0023,tint(k,.68),3,.0009);
        }
      }
      return true;
    }
    if (d.soort === 'waterbak') {
      const grijs = kleur('#8a9295'), staal = kleur('#626867'), hout = kleur('#a38a64');
      const p = h*.271, u = h-.079, x = l-.037, y = b-.037;
      for (const j of [-1,1]) {
        const a = j*(l-.114), c = j*(b-.102);
        for (const s of [-1,1]) {
          const v = s*(b-.109);
          vlak(a-.099,a+.099,v-.086,v+.086,-.073,p-.143,staal);
        }
        vlak(-l,l,c-.096,c+.096,p-.159,p-.078,hout);
        vlak(a-.056,a+.056,-b,b,p-.079,p-.036,hout,true);
      }
      vlak(-l,l,-b,b,p-.036,p+.048,metaal,true);
      kist(B,'verf',A,-x+.047,x-.047,-y+.045,y-.045,z+p+.048,z+p+.132,tint(k,.907),
           {top:[-x,x,-y,y]});
      vlak(-x,x,-y,y,p+.132,u-.075,k);
      kist(B,'verf',A,-x,x,-y,y,z+u-.075,z+u,tint(k,.95),
           {top:[-x+.069,x-.069,-y+.069,y-.069]});
      kraag(.104,u,.103,u+.047,metaal,ver?6:11);
      kraag(.118,u+.044,.118,h,kleur('#87392d'),ver?6:11);
      kraag(.118,h,0,h,kleur('#ae4331'),ver?6:11);
      const n = ver ? 3 : 7, m = ver ? 2 : 5;
      for (const j of [-1,1]) {
        for (let i=0; i<=n; i++) {
          const c = (y+.009)*(1-2*i/n), a = (x+.009)*(1-2*i/n);
          const v = j*(y+.009), w = j*(x+.009);
          staaf([w,c,p],[w,c,u-.021],.009,grijs,4);
          if (i>0 && i<n) staaf([a,v,p],[a,v,u-.021],.009,grijs,4);
        }
        for (let i=1; i<=m; i++) {
          const t = p+.051+(u-p-.072)*i/m;
          const v = j*(y+.018), w = j*(x+.018);
          staaf([-x-.019,v,t],[x+.019,v,t],.012,staal,4);
          staaf([w,-y-.019,t],[w,y+.019,t],.012,staal,4);
        }
      }
      if (!ver) {
        vlak(-.086,.086,-b-.019,-b+.047,p-.041,p+.136,band);
        staaf([0,-b,p+.071],[0,-b-.081,p+.071],.04,staal,7);
        vlak(-.052,.052,-b-.054,-b-.036,p+.097,p+.141,kleur('#c73922'));
        for (let j=0; j<5; j++) {
          const a = x*(j-2)/2.68;
          vlak(a-.061,a+.061,-b,b,p-.071,p-.036,hout,true);
        }
      }
      return true;
    }
    if (d.soort === 'schoolgaas') {
      // Dubbelstaafmatten tussen de groene staanders. Langs de straat
      // volgen ze het verloop van het maaiveld tussen elk paar staanders.
      const n = d.baktype || Math.ceil(2*l/2.54), draad = tint(k,.721);
      const m = Math.max(2,Math.round(2*l/(n*(ver?.138:.053))));
      const horizontaal = Math.max(3,Math.round((h-.127)/(ver?.419:.189)));
      const r = ver ? .0045 : .0034;
      function strip(X,Y,u,v) {
        const a = X.map((x,j)=>x-[u,0,v][j]), c = X.map((x,j)=>x+[u,0,v][j]);
        const e = Y.map((x,j)=>x-[u,0,v][j]), f = Y.map((x,j)=>x+[u,0,v][j]);
        for (const kant of [-1,1]) {
          const punt = p => B.punt(...pos(...p),A.n([0,kant,0]),0,0,draad);
          const A0 = punt(a), A1 = punt(c), B0 = punt(e), B1 = punt(f);
          const links = (kant<0)===(u!==0);
          B.drie(A0,links?A1:B0,B1); B.drie(A0,B1,links?B0:A1);
        }
      }
      let P, T;
      for (let i=0; i<=n; i++) {
        const x = l*(2*i/n-1), a = pos(x,0,0), t = ZT(a[0],a[1])-z;
        vlak(x-b,x+b,-b,b,t-.077,t+h,k);
        if (!ver) vlak(x-b-.004,x+b+.004,-b-.004,b+.004,t+h-.023,t+h+.006,metaal);
        if (i) {
          for (let j=0; j<=horizontaal; j++) {
            const z0 = .064+(h-.144)*j/horizontaal;
            strip([P,-b,T+z0],[x,-b,t+z0],0,r*1.41);
          }
          for (let j=1; j<m; j++) {
            const u = P+(x-P)*j/m, z0 = T+(t-T)*j/m;
            strip([u,-b+.004,z0+.063],[u,-b+.004,z0+h-.032],r,0);
          }
        }
        P=x; T=t;
      }
      return true;
    }

    // In erfstuk() direct vóór de nestschommel.
    if (d.soort === 'wielrekken') {
      // De lage en hoge wielgoten wisselen elkaar af. Het hekwerk laat
      // het zicht door de ringen en naar de ramen van de school vrij.
      const n = d.baktype || 6;
      for (const y of [-b+.023,b-.023]) vlak(-l,l,y-.022,y+.022,-.032,.053,k);
      for (const x of [-l+.022,l-.022]) vlak(x-.022,x+.022,-b,b,.023,.057,k);
      for (let i=0; i<n; i++) {
        const x = l*(2*(i+.5)/n-1), hoog = i%2, t = hoog?h:h*.628;
        const boog = (a,v) => [x+a,(v<0?-.63:.59)*b,t-.048];
        if (ver) {
          staaf([x,-b+.02,.047],[x,.211*b,t],.015,k,4);
          staaf([x,.211*b,t],[x,b-.02,.047],.015,k,4);
          continue;
        }
        for (const s of [-1,1]) {
          const a = boog(s*.034,-1), c = boog(s*.034,1);
          staaf([x+s*.053,-b+.027,.045],a,.0085,k,5);
          staaf([x+s*.053,b-.027,.045],c,.0085,k,5);
          staaf(a,[x+s*.034,.04*b,t],.0085,k,5);
          staaf(c,[x+s*.034,.04*b,t],.0085,k,5);
        }
        staaf(boog(-.034,1),boog(.034,1),.0085,k,5);
        if (hoog) staaf([x-.043,-b*.802,.171],[x+.043,-b*.802,.171],.008,k,4);
      }
      return true;
    }
    if (d.soort === 'schraaprooster') {
      const staal = kleur('#6d706c'), bodem = tint(k,.73);
      vlak(-l,l,-b,b,-.064,h-.009,bodem);
      for (const s of [-1,1]) {
        const x = s*(l-.008), y = s*(b-.008);
        vlak(x-.008,x+.008,-b,b,h-.014,h,staal);
        vlak(-l+.016,l-.016,y-.008,y+.008,h-.014,h,staal);
      }
      if (!ver) {
        const n = Math.round(l*2/.052);
        for (let i=1; i<n; i++) {
          const x = l*(2*i/n-1);
          vlak(x-.007,x+.007,-b+.017,b-.017,h-.011,h,k);
        }
      }
      return true;
    }
    if (d.soort === 'zijschot') {
      const n = d.baktype || 3, wit = kleur('#c4c6bf'), lijn = kleur('#abaea8');
      const voet = x=>{ const [a,c]=pos(x,0,0); return ZT(a,c)-z; };
      let p = -l, t = voet(p);
      for (let j=0; j<=n; j++) {
        const x = l*(j*2/n-1), bodem = voet(x);
        vlak(x-b,x+b,-b,b,bodem-.067,bodem+h,wit);
        if(j) {
          const u = Math.max(t,bodem), a = p+b, c = x-b;
          vlak(a,c,-.013,.013,Math.min(t,bodem)+.029,u+h-.068,k);
          vlak(a,c,-.021,.021,u+h-.069,u+h-.021,wit);
          if (!ver) for (let i=1; i<=9; i++) {
            const q = a+(c-a)*i/10;
            vlak(q-.004,q+.004,-.016,.016,u+.033,u+h-.072,lijn);
          }
        }
        t = bodem; p = x;
      }
      return true;
    }
    if (d.soort === 'steeghek') {
      // Zwart gemoffeld spijlenhek met een hoge rechthoekige hoekstijl.
      const led = tint(k,1.26), voet = x=>{const [u,v]=pos(x,0,0);return ZT(u,v)-z;};
      const links = -l+.043, rechts = l-.043;
      const a=voet(links), c=voet(rechts), onder=Math.max(a,c)+.078, boven=(a+c)*.5+h;
      for (const x of [links,rechts]) {
        if (x===links && d.baktype===2) continue;
        vlak(x-.04,x+.04,-b,b,voet(x)-.047,boven,k);
        vlak(x-.043,x+.043,-b-.003,b+.003,boven,boven+.012,led);
        vlak(x-.075,x+.075,-b-.047,b+.047,voet(x)-.038,voet(x)+.024,k);
      }
      const n = Math.ceil((rechts-links)/.137);
      for (const t of [onder,boven-.075]) vlak(links,rechts,-.021,.021,t,t+.042,k,true);
      for (let j=1; j<n; j++) {
        const x = links+(rechts-links)*j/n;
        staaf([x,0,onder+.036],[x,0,boven-.068],.013,k,ver?4:6);
      }
      if (d.baktype===1) {
        vlak(links+.036,links+.077,-.026,.026,onder,boven-.032,k);
        vlak(links+.079,links+.138,-.036,.025,1.047,1.245,led);
        vlak(links+.109,links+.219,-.078,-.031,1.188,1.207,metaal);
        for (const t of [onder+.109,boven-.226])
          staaf([rechts-.039,-.042,t],[rechts-.039,-.042,t+.133],.027,led,6);
      }
      return true;
    }
    if (d.soort === 'bordeslicht') {
      // Aan elk uiteinde van de bestaande trap een korte gemetselde pijler
      // met een uitgewassen betonnen deksteen en een zeskantige lantaarn.
      const voet = h-.744, metsel = voet-.211, dek = kleur('#a49574');
      const steen = kleur('#684f44'), voeg = kleur('#928476');
      vlak(-l+.021,l-.021,-b+.021,b-.021,-.082,metsel,steen);
      if (!ver) {
        const n = Math.round(metsel/.079);
        for (let j=1; j<=n; j++) {
          const u = j*metsel/n;
          vlak(-l+.018,l-.018,-b+.018,b-.018,u-.008,u,voeg);
          for (const s of [-1,1]) {
            const x = s*(l-.02), y = s*(b-.02), c=j%2 ? .111 : -.021;
            vlak(c-.004,c+.004,y-.003,y+.003,u-metsel/n,u-.008,voeg);
            vlak(x-.003,x+.003,-c-.004,-c+.004,u-metsel/n,u-.008,voeg);
          }
        }
      }
      vlak(-l,l,-b,b,metsel,voet-.016,dek);
      kist(B,'verf',A,-l,l,-b,b,z+voet-.016,z+voet,tint(dek,1.08),
           {top:[-l+.017,l-.017,-b+.017,b-.017]});
      // Zelfde metalen kap en sponningen als de lantaarns bij de buitentuinen.
      return erfstuk(B,{soort:'tuinlamp'},A,k,l,b,h-voet,z+voet,ver);
    }
    if (d.soort === 'bordesperk') {
      const bodem = kleur('#574638'), rand = kleur('#756456'), zand = kleur('#8e7d54');
      const voet = (x,y)=>{const [u,v]=pos(x,y,0);return ZT(u,v)-z;};
      const n = Math.max(2,Math.ceil(2*l/1.49));
      for (let i=0; i<n; i++) {
        const x = l*(2*i/n-1), u = l*(2*(i+1)/n-1);
        const t = voet((x+u)*.5,0);
        vlak(x,u,-b,b,t-.115,t+h-.039,bodem);
        vlak(x,u,-b-.014,-b+.093,t-.065,t+h,rand);
        if (!ver) {
          const m = Math.max(3,Math.round((u-x)/.111));
          for (let j=0; j<m; j++) {
            const p = x+(u-x)*j/m;
            vlak(p+.004,p+(u-x)/m-.004,-b-.024,-b+.114,t+h-.092,t+h+.008,
                 tint(rand,.712+.171*Math.cos(p*21)));
          }
        }
      }
      const m = d.baktype || 7;
      const tak = kleur('#4d4432'), groen = kleur('#6d8243');
      for (let j=0; j<m; j++) {
        const x = l*(2*(j+.5)/m-1), y = Math.sin(2.83*j+.65)*b*.39;
        const t = voet(x,y)+h-.041, r = (j%3===0?.391:j%3===1?.286:.234);
        const kl = j%3===2 ? tint(groen,.773) : tint(k,.853+.172*Math.sin(j));
        staaf([x,y,t-.124],[x,y,t+r],.031,tak,4,.019);
        const bol = (x,y,z,s,c) => bolnet(B,...pos(x,y,z),s,s*1.12,c,ver?5:7,.21,1,-1,ver?3:4);
        bol(x,y,t+r*.813,r,kl);
        if (!ver) {
          bol(x-.084,y+.117,t+r*1.28,r*.66,tint(kl,1.11));
          bol(x+.114,y-.114,t+r*.793,r*.763,tint(kl,.944));
          const u = x-.225, v = -b+.247;
          if (j%2===1) bol(u,v,t+.087,.116,zand);
          else bol(u,v,t+.066,.131,tint(groen,1.046));
        }
      }
      return true;
    }
    // Zes afzonderlijke wielhouders op de lage tegels bij CF Techniek.
    if (d.soort === 'wielhouder') {
      const blank = tint(k,1.22), koel = tint(k,.86);
      const n = ver ? 4 : 7;
      const bocht = [[-b+.022,.026],[-b+.022,h*.509],[-b+.045,h*.705],
                     [.008,h*.957],[b-.039,h],[b-.024,h-.024],
                     [-.002,h*.861],[-b+.098,h*.647],[-b+.081,.039]];
      vlak(-l,l,-b,-b+.101,-.024,.029,koel);
      for (const kant of [-1,1]) {
        const x=kant*(l-.028);
        const rij=ver?[bocht[0],bocht[2],bocht[4],bocht[7],bocht[8]]:bocht;
        for(let j=1;j<rij.length;j++) {
          const [a,v]=rij[j-1], [c,w]=rij[j];
          staaf([x,a,v],[x,c,w],ver?.014:.011,j<5?k:koel,n);
        }
      }
      staaf([-l+.027,b-.039,h],[l-.027,b-.039,h],.013,blank,n);
      if(!ver) {
        staaf([0,-b+.053,.023],[0,-b+.053,.039],.017,blank,6);
        staaf([-l+.026,-b+.081,.038],[l-.026,-b+.081,.038],.013,koel,6);
      }
      return true;
    }
    if (d.soort === 'parkeerstop') {
      // Afgeschuinde parkeerband met bevestigingsbouten. De uiteinden
      // volgen het straatwerk, ook als het vak niet helemaal vlak is.
      const voet=x=>{const [u,v]=pos(x,0,0);return ZT(u,v)-z;};
      const links=voet(-l),rechts=voet(l);
      const top=x=>z+h+meng(links,rechts,.5+x/(l*2));
      kist(B,'verf',A,-l,l,-b,b,z+Math.min(links,rechts)-.037,z+h,k,
           {top:[-l+.019,l-.019,-b+.014,b-.014],z:top});
      if(!ver)for(const x of [-l+.24,l-.24]) {
        const t=top(x)-z;
        staaf([x,0,t-.039],[x,0,t+.005],.028,tint(k,.594),9);
        staaf([x,0,t+.003],[x,0,t+.011],.018,tint(k,1.117),6);
      }
      return true;
    }
    if (d.soort === 'afloopscherm') {
      // De laatste plank van het hoge scherm staat al in de tuinlaag.
      // Aan de straatzijde loopt de bovenregel schuin af naar de lage delen.
      const voet=x=>{const [u,v]=pos(x,0,0);return ZT(u,v)-z;};
      const laag=d.zit || .847, knik=-l+1.512;
      const boven=x=>voet(x)+meng(h,laag,Math.min(1,(x+l)/(knik+l)));
      const n=Math.ceil((l-knik)/1.826);
      const palen=Array.from({length:n+1},(_,j)=>meng(knik,l-.042,j/n));
      for(const x of palen){
        const t=boven(x);
        kist(B,'hout',A,x-.041,x+.041,-b,b,z+voet(x)-.096,z+t+.019,tint(k,.833));
        vlak(x-.044,x+.044,-b-.003,b+.003,t+.012,t+.031,tint(k,1.079));
      }
      let x=-l,t=voet(x);
      for(const X of palen) {
        const T=voet(X),m=ver?1:Math.round((X-x)/.139);
        const p=boven(x), q=boven(X), H=a=>meng(p,q,(a-x)/(X-x));
        for(let j=0;j<m;j++) {
          const a=meng(x,X,j/m), c=meng(x,X,(j+1)/m);
          const laagste=meng(t,T,(j+.5)/m),kleur=tint(k,.948+.131*Math.sin(j*2.88+x*3));
          kist(B,'hout',A,a+.001,c-.001,-.017,.017,z+laagste-.029,z+H(a)-.014,kleur,
               {z:v=>z+H(v)-.015});
        }
        if (x===-l) {
          staaf([x,0,p-.021],[X,0,q-.021],.048,tint(k,1.147),6);
        } else {
          kist(B,'hout',A,x,X,-.043,.043,z+Math.min(p,q)-.051,z+Math.max(p,q),tint(k,1.16),
               {z:v=>z+H(v)});
        }
        if (!ver) for(const j of [1,-1]) {
          const y=j*.031;
          staaf([x,y,t+.166],[X,y,T+.166],.021,tint(k,.842),4);
        }
        x=X; t=T;
      }
      return true;
    }
    if (d.soort === 'perkroede') {
      // Eén doorlopende buis. De staanders zakken in de aarde aan de
      // rand van het plantvak en raken de lamp en de boom niet.
      const m=d.baktype||4;
      const p=x=>{const [u,v]=pos(x,0,0);return ZT(u,v)-z;};
      let vorig;
      for(let j=0;j<=m;j++) {
        const x=(l-.019)*(2*j/m-1),t=p(x);
        const q=[x,0,t+h];
        if(vorig)staaf(vorig,q,.025,k,ver?5:7);
        staaf([x,0,t-.064],q,.024,k,ver?5:7);
        if(!ver)staaf([x,0,t+h-.062],[x,0,t+h+.014],.032,tint(k,.91),8);
        vorig=q;
      }
      return true;
    }
    if (d.soort === 'zwerfafvalbak') {
      // Twee inwerpopeningen onder de licht afgeschuinde kop en een
      // witte figuur met prullenmand op het groene deurtje.
      const zwart=kleur('#171c1b'),grijs=kleur('#77837d'),wit=kleur('#e3e5dc');
      const u=h-.289,v=h-.116;
      vlak(-l,l,-b,b,-.057,u,k);
      vlak(-l+.018,l-.018,-b-.008,-b+.008,.108,u-.016,tint(k,.936));
      vlak(-l+.009,l-.009,-b+.018,b-.014,u,v,zwart);
      for(const x of [-l+.018,0,l-.018])vlak(x-.018,x+.018,-b,b,u,v,tint(k,1.26));
      vlak(-l,l,-b,b,u-.015,u+.016,tint(k,1.26));
      kist(B,'verf',A,-l,l,-b,b,z+v,z+h,tint(k,1.26),{top:[-l+.041,l-.041,-b+.014,b-.014]});
      vlak(-l+.033,l-.033,-b+.028,b-.028,h-.006,h+.008,grijs);
      if(!ver) {
        const c=-l+.136,y=-b-.014,t=u-.071;
        const lijn=(p,q,r=.008)=>staaf([c+p[0],y,t+p[1]],[c+q[0],y,t+q[1]],r,wit,5);
        staaf([c+.036,y-.006,t-.012],[c+.036,y+.005,t-.012],.021,wit,10);
        vlak(c+.021,c+.05,y-.005,y+.004,t-.029,t-.005,wit);
        lijn([.036,-.042],[.054,-.138],.019);
        lijn([.047,-.136],[.016,-.195],.011);
        lijn([.053,-.129],[.075,-.195],.011);
        lijn([.031,-.052],[-.046,-.074],.009);
        lijn([-.08,-.115],[-.008,-.115],.006);
        lijn([-.073,-.115],[-.063,-.194],.005);
        lijn([-.014,-.115],[-.025,-.194],.005);
        lijn([-.063,-.194],[-.024,-.194],.005);
        lijn([-.051,-.091],[-.043,-.102],.006);
      }
      return true;
    }
    // Nieulandestraat. Alleen de vorm verandert met de afstand.
    if (d.soort === 'bistrotafel') {
      // De poten van het klaponderstel kruisen paarsgewijs onder het blad.
      const r=Math.min(l,b), ijzer=kleur('#312d2a'), n=ver?10:28;
      kraag(0,h-.032,r,h-.032,tint(k,.41),n);
      kraag(r,h-.032,r,h,ijzer,n);
      kraag(r,h,0,h,ver?k:tint(k,1.02),n);
      if(!ver) {
        // V-naden met afgeronde uiteinden, precies tot de ronde rand.
        B.laag=WI.verf;
        const koorde=x=>Math.sqrt(Math.max(0,r*r-x*x))-.009;
        for(let i=1;i<12;i++){
          const x=r*(2*i/12-1), a=x-.0031, c=x+.0031;
          const p=koorde(a), q=koorde(c), z0=h+.0033;
          B.vier(pos(a,-p,z0),pos(c,-q,z0),pos(c,q,z0),pos(a,p,z0),
                  [0,0,1],[0,0,.006,p+q],tint(ijzer,1.8));
        }
        kraag(r,h+.0021,r-.008,h+.0021,ijzer,n);
      }
      for(const kant of [-1,1]) {
        const y=kant*.457*r;
        for(const richting of [-1,1]){
          const v=y+richting*.012;
          const p=[-.646*r*richting,v,ver?-.013:.02], q=[.649*r*richting,v,h-.028];
          if(ver)staaf(p,q,.017,ijzer,4);
          else{
            const a=[-.642*r*richting,v,.071], c=[-.576*r*richting,v,.128];
            const e=[.571*r*richting,v,h-.12], f=[.636*r*richting,v,h-.076];
            for(const [u,w] of [[p,a],[a,c],[c,e],[e,f],[f,q]])staaf(u,w,.014,ijzer,5);
            staaf([p[0],v,-.012],p,.019,band,6);
          }
        }
        if(!ver){
          const x=kant*.64*r;
          staaf([x,-.471*r,.057],[x,.471*r,.057],.011,ijzer,5);
          staaf([x,-.471*r,h-.034],[x,.471*r,h-.034],.014,ijzer,5);
          staaf([0,y-.031,h*.493],[0,y+.031,h*.493],.021,metaal,6);
        }
      }
      return true;
    }
    if (d.soort === 'deurmat') {
      // Het raster ligt op het tegelvlak, ook bij een klein afschot.
      const punt=(x,y,dz)=>{
        const [u,v]=pos(x,y,0);
        return [u,v,ZT(u,v)+dz];
      };
      B.laag=WI.verf;
      B.dicht=B.uit=0;
      const lap=(x,X,y,Y,t,kl)=>B.vier(punt(x,y,t),punt(X,y,t),punt(X,Y,t),punt(x,Y,t),
              [0,0,1],[0,0,X-x,Y-y],kl);
      const kanten=[[-l,-b],[l,-b],[l,b],[-l,b]];
      for(let i=0;i<4;i++){
        const [u,v]=kanten[i], [U,V]=kanten[(i+1)%4];
        B.vier(punt(u,v,-.009),punt(U,V,-.009),punt(U,V,h),punt(u,v,h),
               A.n([[0,-1,0],[1,0,0],[0,1,0],[-1,0,0]][i]),
               [0,0,Math.abs(U-u)+Math.abs(V-v),h],tint(k,.58));
      }
      if(ver||!d.baktype)lap(-l,l,-b,b,h,k);
      if(!ver&&!d.baktype){
        for(let j=0;j<13;j++){
          const y=(j-6)*(b-.029)/6;
          lap(.021-l,l-.021,y-.006,y+.006,h+.0021,tint(k,1.41));
        }
      } else if(!ver){
        // Opengewerkte rozetten in het rubber, met de tegel eronder zichtbaar.
        const m=7, n=5, x=l-.019, y=b-.019;
        lap(-l,l,-b,-y,h,k);lap(-l,l,y,b,h,k);
        lap(-l,-x,-y,y,h,k);lap(x,l,-y,y,h,k);
        for(let i=0;i<m;i++)for(let j=0;j<n;j++){
          const a=x/m,c=y/n, u=a*(i*2+1-m),v=c*(j*2+1-n);
          const rij=[[a,0],[0,c],[-a,0],[0,-c]];
          for(let t=0;t<4;t++){
            const [dx,dy]=rij[t],[ex,ey]=rij[(t+1)%4];
            const p=(s,w)=>punt(u+s,v+w,h);
            B.vier(p(dx,dy),p(dx+ex,dy+ey),p(ex,ey),p((dx+ex)*.23,(dy+ey)*.23),
                   [0,0,1],[0,0,a,c],k);
          }
        }
      }
      return true;
    }
    if (d.soort === 'aardewerk') {
      const n=ver?7:13, r=Math.min(l,b);
      kraag(.621*r,-.025,.917*r,h-.058,k,n);
      kraag(.917*r,h-.058,r,h-.052,tint(k,.89),n);
      kraag(r,h-.052,r,h,tint(k,1.13),n);
      kraag(r,h,r-.018,h,tint(k,1.36),n);
      kraag(r-.018,h,.716*r,h-.072,tint(k,.57),n);
      kraag(.716*r,h-.072,0,h-.072,kleur('#503c31'),n);
      return true;
    }
    if (d.soort === 'boomsteuntje') {
      for(const x of [-l+.032,l-.032]){
        kist(B,'hout',A,x-.027,x+.027,-.03,.03,z-.049,z+h,k);
        if(!ver)vlak(x-.029,x+.029,-.032,.032,h-.117,h-.089,band);
      }
      vlak(-l,l,.008,.031,h-.118,h-.096,band);
      return true;
    }
    if (d.soort === 'gevelpot' || d.soort === 'stamroos' ||
        d.soort === 'bloemrek' || d.soort === 'bloemtoef') {
      const groen=kleur('#527036'), tak=kleur('#62513b'), aarde=kleur('#3b3127');
      const zaad=d.x*4.313+d.y*5.16;
      const bol=(x,y,t,r,q,kl,n=5)=>{
        B.laag=WI.verf; B.dicht=B.uit=0;
        // Eén punt per pool. Een klein bloempje heeft zo acht driehoeken.
        const m=ver?4:n, dubbel=m>4;
        const top=B.punt(...pos(x,y,t+q),[0,0,1],.5,.5,tint(kl,1.08));
        const voet=B.punt(...pos(x,y,t-q),[0,0,-1],.5,.5,tint(kl,.52));
        const band=(s)=>{
          const rij=[];
          for(let j=0;j<m;j++){
            const a=j*TAU/m+zaad+x*2.7+t, u=Math.cos(a),v=Math.sin(a);
            const R=r*(1+.092*Math.cos(a*2.96+y*6.831));
            const z0=q*(s+.088*Math.sin(a*4.86));
            const w=Math.sqrt(1-s*s), N=A.n([u*w,v*w,s]);
            rij.push(B.punt(...pos(x+u*R,y+v*R,t+z0),N,u*R,v*R,tint(kl,.867+.317*s)));
          }
          return rij;
        };
        const hoog=band(dubbel?.362:0), laag=dubbel?band(-.391):hoog;
        for(let j=0;j<m;j++){
          const i=(j+1)%m;
          B.drie(top,hoog[j],hoog[i]); B.drie(voet,laag[i],laag[j]);
          if(dubbel){B.drie(laag[j],laag[i],hoog[j]);B.drie(hoog[j],laag[i],hoog[i]);}
        }
      };
      // Twee gebogen bladhelften rond een lichte middennerf.
      const blaadje=(x,y,t,a,r,kl)=>{
        const u=Math.cos(a)*r,v=Math.sin(a)*r;
        const p=pos(x,y,t), q=pos(x+u,y+v,t+.119*r);
        const mid=pos(x+.503*u,y+.503*v,t+.269*r);
        const blad=(s)=>pos(x+.505*u-s*.246*v,y+.505*v+s*.246*u,t+.147*r);
        const n=s=>A.n([-.436*s*v/r,.436*s*u/r,.9]);
        const norm=s=>{const [a,b,c]=n(s),f=Math.hypot(a,b,c);return [a/f,b/f,c/f];};
        for(const s of [-1,1]){
          const punt=P=>B.punt(...P,norm(s),0,0,tint(kl,s<0?.85:1.16));
          const i=punt(p),j=punt(mid),k=punt(blad(s)),l=punt(q);
          if(s>0){B.drie(i,j,k);B.drie(k,j,l);}
          else {B.drie(i,k,j);B.drie(k,l,j);}
        }
      };
      const tros=(x,y,t,r,kl,i,blad=groen)=>{
        const a=i*2.399+zaad, c=Math.cos(a),s=Math.sin(a);
        bol(x,y,t,r,r*.747,tint(blad,.981+s*.238));
        if(!ver) {
          for(let j=0;j<5;j++)blaadje(x,y,t,a+j*2.399,r*(1.15+.377*Math.cos(j)),blad);
          for(let j=0;j<3;j++){
            const u=Math.cos(a+2.109*j),v=Math.sin(a+2.109*j);
            bol(x+u*.631*r,y+v*.63*r,t+(.53+.136*v)*r,.317*r,.335*r,tint(kl,1+.205*u),4);
          }
        } else bol(x+.23*c*r,y+.23*s*r,t+.469*r,.572*r,.416*r,kl);
      };
      if(d.soort==='gevelpot'){
        const p=d.zit, r=Math.min(l,b), vierkant=!!d.baktype;
        if(vierkant){
          // De zwarte bakken zijn boven breder dan aan de voet.
          kist(B,'verf',A,-l*.647,l*.647,-b*.648,b*.648,z-.008,z+p,k,
               {top:[-l,l,-b,b],open:true});
          vlak(-l+.012,l-.012,-b+.012,b-.012,p-.063,p-.028,aarde);
          for(const s of [-1,1]){
            const x=s*(l-.009),y=s*(b-.009);
            vlak(-l,l,y-.009,y+.009,p-.031,p+.003,tint(k,1.14));
            vlak(x-.009,x+.009,-b+.018,b-.018,p-.031,p+.003,tint(k,1.16));
          }
        }else{
          // Gegolfde zinken wand van de lage geraniumbakken.
          const n=ver?8:40;
          B.laag=WI.verf; B.dicht=B.uit=0;
          let a,b;
          for(let j=0;j<=n;j++){
            const f=TAU*j/n, c=Math.cos(f),s=Math.sin(f);
            const q=r-(j%2&&!ver?.019:0), kl=tint(k,j%2&&!ver?.63:1.19);
            const N=A.n([c,s,0]);
            const u=B.punt(...pos(c*q*.962,s*q*.962,-.019),N,j/n,0,kl);
            const v=B.punt(...pos(c*q,s*q,p),N,j/n,p,kl);
            if(j){B.drie(a,u,v);B.drie(a,v,b);}
            a=u;b=v;
          }
          kraag(r,p,0,p,aarde,ver?8:20);
        }
        const aant=ver?2:(vierkant?6:8);
        for(let i=0;i<aant;i++){
          const a=i*2.399+zaad,c=Math.cos(a),s=Math.sin(a),w=Math.sqrt(i/(aant-1));
          const x=r*c*w*(ver?.481:.853), y=r*s*w*(ver?.481:.853);
          const R=r*(ver?(vierkant?.536:.657):vierkant?.383:.469);
          const t=(vierkant?p+.031+.019*s:p+.126+.022*c-.053*w)-(ver?.042:0);
          if(!ver&&!vierkant)staaf([x*.538,y*.538,p-.02],[x,y,t],.011,groen,4,.006);
          const kl=vierkant?kleur(i%2?'#9c462e':'#c48648'):kleur(i%2?'#c41841':'#de224a');
          tros(x,y,t,R,kl,i,vierkant?kleur('#6b6b32'):groen);
        }
      } else if(d.soort==='stamroos'){
        // De stam en de steun lopen door tot in het hart van de kroon.
        const Y=.616*h;
        staaf([-.03,0,-.045],[.017,.02,Y+.116],.031,tak,ver?4:7,.021);
        staaf([.066,.015,-.029],[.067,.01,Y+.12],.019,tint(tak,1.22));
        if(!ver)vlak(-.028,.086,-.014,.038,Y-.123,Y-.103,band);
        const aantal=ver?3:12;
        for(let i=0;i<aantal;i++){
          const a=i*2.399+zaad, f=i/(aantal-1),r=Math.sqrt(f)*l;
          const x=Math.cos(a)*.798*r,y=Math.sin(a)*.798*r;
          const t=h-l*(.297+f*.745+.12*Math.cos(i));
          const R=l*(ver?.492:.269+.039*Math.sin(a));
          if(!ver)staaf([.017,.02,Y-.031],[x,y,t],.015,tak,4,.006);
          tros(x,y,t,R,kleur(i%3?'#ece7d8':'#d7cea7'),i,k);
        }
      } else if(d.soort==='bloemrek'){
        const laag=d.baktype===1, diepte=laag?.127:.214, t=laag?.157:h-.195;
        const hout=(a,c,q,v,u,w,kl)=>kist(B,'hout',A,a,c,q,v,z+u,z+w,kl,{onder:true});
        if(!laag)for(const kant of [-1,1]){
          const x=kant*(l-.078);
          hout(x-.078,x+.078,-b,b,-.023,t+.077,tint(k,.881));
        }
        const X=l-(laag?0:.156);
        for(const kant of [-1,1]){
          const y=kant*(b-.024);
          hout(-X,X,y-.024,y+.024,t-diepte,t,k);
          if(laag){
            const x=kant*(l-.023);
            hout(x-.023,x+.023,-b+.048,b-.048,-.018,t,tint(k,.921));
          }
        }
        hout(-X,X,-b+.048,b-.048,t-diepte,t-.022,aarde);
        const aantal=laag?(ver?1:3):(ver?5:12);
        for(let i=0;i<aantal;i++){
          const x=((2*i+1)/aantal-1)*X,y=.063*Math.cos(i*2.39);
          const R=laag?.066:ver?.193:.136;
          tros(x,y,t+R*.353,R,kleur(laag?'#cab47e':Math.abs(x)<.282?'#dcba37':'#eee7d7'),i);
        }
      } else {
        const lang=l>.144, n=ver?2:lang?12:6;
        if(!lang)bol(0,0,.082,l*.85,.084,groen);
        for(let i=0;i<n;i++){
          const a=i*2.399+zaad, u=Math.cos(a),v=Math.sin(a);
          const r=Math.sqrt(i/n)*l*.881;
          const t=h*(.798+.09*u-.117*r/l);
          const R=ver?.069:lang?.019:.031;
          if(!ver || lang)staaf([.537*r*u,.537*r*v,lang?.072:.044],
                       [r*u,r*v,t],ver?.011:.0042,tint(groen,1.12),3);
          bol(r*u,r*v,t,R,lang?.048:.024,tint(k,1+.19*v),4);
        }
      }
      return true;
    }
    // De lage sierbetonmuur van Nieulandestraat 43. De vier bogen in
    // ieder blok zijn hol. Ook van de tuinzijde blijft de doorkijk echt.
    if (d.soort === 'rozetmuur') {
      const aantal=d.baktype, binnen=l-.254, stap=2*binnen/aantal;
      const beton=kleur('#b5ada0'), mortel=kleur('#938778'), dek=kleur('#806e65');
      const grond=x=>{const [u,v]=pos(x,0,0);return ZT(u,v);};
      const links=grond(-l), helling=(grond(l)-links)/(2*l), voet=x=>links+(x+l)*helling;
      const plaat=(soort,x,X,r,z0,z1,kl)=>{
        // Ook de onderkant helt mee. Zo blijft de bovenrand aan beide
        // uiteinden even dik en lopen de gaten niet vol met beton.
        B.laag=WI[soort]; B.uit=B.dicht=0;
        const p=(u,v,t)=>A.p(u,v,voet(u)+t);
        const a=p(x,-r,z0),b=p(X,-r,z0),c=p(X,r,z0),d=p(x,r,z0);
        const e=p(x,-r,z1),f=p(X,-r,z1),g=p(X,r,z1),h=p(x,r,z1);
        const z=Math.hypot(helling,1), zij=[0,0,X-x,z1-z0], kop=[0,0,2*r,z1-z0], dek=[0,0,X-x,2*r];
        B.vier(a,b,f,e,A.n([0,-1,0]),zij,kl);
        B.vier(b,c,g,f,A.n([1,0,0]),kop,kl);
        B.vier(c,d,h,g,A.n([0,1,0]),zij,kl);
        B.vier(d,a,e,h,A.n([-1,0,0]),kop,kl);
        B.vier(e,f,g,h,A.n([-helling/z,0,1/z]),dek,kl);
        if(z0>0&&!ver)B.vier(d,c,b,a,A.n([helling/z,0,-1/z]),dek,tint(kl,.695));
      };
      // Twee opgemetselde pijlers met een donkere, iets overstekende deksteen.
      for(const s of [-1,1]){
        const x=s*(l-.127);
        plaat('steen',x-.126,x+.126,b-.006,-.076,h-.057,k);
        plaat('beton',x-.131,x+.131,b,h-.059,h,dek);
      }
      const basis=.126, top=.424;
      plaat('steen',-binnen,binnen,.086,-.073,basis,k);
      plaat('beton',-binnen,binnen,.083,top,top+.054,dek);
      const R=.056, rand=.019;
      // De boven- en onderrand sluiten over de volle lengte aan.
      plaat('beton',-binnen,binnen,R,basis,basis+rand,beton);
      plaat('beton',-binnen,binnen,R,top-rand,top,beton);
      for(let j=0;j<=aantal;j++){
        const x=-binnen+j*stap;
        const u=Math.max(-binnen,x-rand),v=Math.min(binnen,x+rand);
        plaat('beton',u,v,R,basis+rand,top-rand,beton);
        if(!ver&&j>0&&j<aantal)plaat('beton',x-.003,x+.003,R+.002,basis,top,mortel);
      }
      B.laag=WI.beton; B.uit=B.dicht=0;
      // Geef de twee vlakken en de gekromde dagkanten dezelfde positie
      // en tegengestelde normaal. De helling volgt per blok de stoeplijn.
      const m=ver?1:4, rx=stap/2-rand+.004, rz=(top-basis)*.5-rand+.004;
      for(let j=0;j<aantal;j++){
        const x=-binnen+(j+.5)*stap, z0=voet(x), kleurblok=tint(beton,.932+.061*Math.cos(j*2.15));
        const M=(voet(x+rx)-voet(x-rx))/(2*rx);
        for(const sx of [-1,1])for(const sz of [-1,1]){
          const rij=a=>{
            const hoek=a*Math.PI*.5/m, c=Math.cos(hoek),s=Math.sin(hoek);
            const p=(r,y)=>{
              const u=sx*rx*(1-r*c),v=sz*rz*(1-r*s);
              return A.p(x+u,y,z0+u*M+(basis+top)/2+v);
            };
            return [p(.729,.005-R),p(1,.005-R),p(.729,R-.005),p(1,R-.005)];
          };
          let q=rij(0);
          for(let i=1;i<=m;i++){
            const t=rij(i),om=sx!==sz;
            const zij=(a,b,c,d,n,kl)=>{
              const uv=[0,0,.053,.108];
              if(om)B.vier(a,d,c,b,A.n(n),uv,kl);
              else B.vier(a,b,c,d,A.n(n),uv,kl);
            };
            zij(q[0],q[1],t[1],t[0],[0,-1,0],kleurblok);
            zij(q[2],t[2],t[3],q[3],[0,1,0],kleurblok);
            if(!ver){
              const hoek=(i-.5)*Math.PI*.5/m;
              const a=sx*Math.cos(hoek), c=sz*Math.sin(hoek);
              zij(q[0],t[0],t[2],q[2],[a,0,c],tint(kleurblok,.866));
              zij(q[1],q[3],t[3],t[1],[-a,0,-c],tint(kleurblok,.919));
            }
            q=t;
          }
        }
      }
      return true;
    }
    // Terrassen van de Willem Kosterlaan. Stoelruggen hellen iets naar
    // achteren, terwijl de voorpoten en armleuningen haaks blijven.
    if (d.soort === 'vlechtstoel') {
      const type=d.baktype||0, wit=type===2, staal=type===3, open=wit||staal;
      const frame=wit?kleur('#e7e4dc'):staal?kleur('#2a2928'):tint(k,.713);
      const H=h*(open?.48:.455), p=wit?.023:.015, x=l-p*1.25, y=b-.063;
      const on=(x,X,y,Y,v,V,kl,top)=>{
        kist(B,'verf',A,x,X,y,Y,z+v,z+V,kl,{top,onder:!ver});
      };
      if(open){
        for(const s of [-1,1]){
          const u=s*x;
          for(const j of [-1,1]){
            const a=j*(y+.027),c=j*(y-.016);
            if(wit)on(u-p,u+p,a-p,a+p,-.017,H,frame,[u-p,u+p,c-p,c+p]);
            else staaf([u,a,-.016],[u,c,H+.022],p,frame,ver?4:6);
          }
          if(!ver){
            staaf([u,-y+.019,H],[u,-y+.037,H+.186],p,frame,6);
            staaf([u,-y+.037,H+.186],[u,.543*y,H+.221],p*1.21,frame,6);
            staaf([u,.543*y,H+.221],[u,.777*y,H+.223],p*1.15,frame,6);
          }
        }
        const n=wit&&!ver?8:1;
        for(let i=0;i<n;i++){
          const a=-x+(2*x/n)*i, c=a+2*x/n-(n>1?.009:0);
          vlak(a,c,-y,y,H-.032,H,k,true);
          const t=h-.026*Math.pow((i+.5)*2/n-1,2);
          on(a,c,y-.081,y-.054,H-.038,t,k,[a,c,b-.029,b-.002]);
        }
        if(!ver){
          staaf([-x,b-.014,h-.014],[x,b-.014,h-.014],p,frame,6);
          for(const u of [-x,x])
            staaf([u,y-.069,H-.031],[u,b-.014,h-.015],p,frame,6);
        }
      }else{
        const r=l-.056, achter=b-.133;
        if(!ver)for(const u of [-x,x])for(const a of [-y,y])
          vlak(u-.018,u+.018,a-.018,a+.018,-.015,.15,frame);
        on(-l+.006,l-.006,-b+.032,b-.042,ver?-.016:.092,H-.067,tint(k,.873),
           [-l,l,-b,b-.011]);
        on(-r,r,-b+.008,achter,H-.071,H+.013,tint(k,1.37),
           [.013-r,r-.013,.025-b,achter-.009]);
        // Rug en armleuningen van gevlochten draad om een licht frame.
        on(-l,l,achter,b-.011,H-.068,h,k,[-l+.021,l-.021,b-.097,b]);
        for(const s of [-1,1]){
          const u=s*(l-.038);
          on(u-.037,u+.037,-b+.022,b-.027,H-.084,.665*h,k,
             [u-.042,u+.042,-b+.054,b-.044]);
          if(!ver){
            vlak(u-.042,u+.042,-b+.054,b-.044,.665*h,.685*h,tint(k,1.15));
            // Smalle horizontale rijen op beide zijkanten.
            B.laag=WI.verf;
            for(let j=0;j<12;j++){
              const t=j/12, a=.151+t*(.648*h-.15), q=s*(l+.003);
              const p0=pos(q,-s*(b-.065),a),p1=pos(q,s*(b-.065),a);
              B.vier(p0,p1,pos(q,s*(b-.065),a+.011),pos(q,-s*(b-.065),a+.011),
                     A.n([s,0,0]),[0,0,2*b,.011],tint(k,.749));
            }
          }
        }
        if(!ver){
          for(let j=0;j<11;j++){
            const t=(j+.75)/12, y=achter-.006+.036*t, a=H-.068+t*(h-H+.068);
            B.vier(pos(-r,y,a),pos(r,y,a),pos(r,y,a+.014),pos(-r,y,a+.014),
                   A.n([0,-1,0]),[0,0,2*r,.014],tint(k,j%2?.861:1.168));
          }
        }
      }
      return true;
    }
    if (d.soort === 'tegelstapel') {
      if(ver)vlak(-l,l,-b,b,-.023,h,k);
      else for(let j=0;j<7;j++){
        const x=.014*Math.sin(j*2.35), y=.015*Math.cos(j*2.94), t=(j+1)*h/7;
        kist(B,'beton',A,x-l,x+l,y-b,y+b,z+t-h/7-.001,z+t-.006,tint(k,.939+.054*Math.sin(j)));
        kist(B,'beton',A,x-l,x+l,y-b,y+b,z+t-.006,z+t,tint(k,.757),
          {top:[x-l+.004,x+l-.004,y-b+.004,y+b-.004]});
      }
      return true;
    }
    if (d.soort === 'klapblad') {
      vlak(-l,l,-b,b,h-.037,h,k,true);
      for(const s of [-1,1]){
        staaf([-.661*l,s*b*.731,-.012],[.671*l,s*b*.726,h-.031],.019,k);
        staaf([.661*l,s*b*.577,-.012],[-.671*l,s*b*.571,h-.031],.019,k);
        if(!ver){
          staaf([s*l*.649,-b*.722,.02],[s*l*.649,b*.722,.02],.017,k);
          staaf([.005,s*b*.512,.35],[.005,s*b*.796,.35],.026,metaal);
        }
      }
      return true;
    }
    if (d.soort === 'voederhuisje') {
      const voet=h-.352, hout=(x,X,y,Y,a,c,kl)=>{
        kist(B,'hout',A,x,X,y,Y,z+a,z+c,kl,{onder:!ver});
      };
      hout(-.04,.04,-.04,.04,-.027,voet,k);
      hout(-l+.024,l-.024,-b+.022,b-.022,voet,voet+.042,k);
      for(const s of [-1,1]){
        const x=l*.625*s;
        for(const y of [-b*.666,b*.666])
          hout(x-.018,x+.018,y-.018,y+.018,voet+.042,h-.072,tint(k,1.19));
        const u=Math.min(0,s*l),v=Math.max(0,s*l);
        const schuinte=.129/l, q=Math.hypot(schuinte,1), A0=h-Math.abs(u)*schuinte,A1=h-Math.abs(v)*schuinte;
        const a=pos(u,-b,A0),c=pos(v,-b,A1),e=pos(v,b,A1),f=pos(u,b,A0);
        const g=pos(u,-b,A0-.031),i=pos(v,-b,A1-.031),j=pos(v,b,A1-.031),m=pos(u,b,A0-.031);
        B.laag=WI.hout;
        const dek=tint(k,.591), uv=[0,0,l,b*2], rand=[0,0,l,.031];
        B.vier(a,c,e,f,A.n([s*schuinte/q,0,1/q]),uv,dek);
        B.vier(m,j,i,g,A.n([-s*schuinte/q,0,-1/q]),uv,tint(dek,.582));
        B.vier(g,i,c,a,A.n([0,-1,0]),rand,k);
        B.vier(j,m,f,e,A.n([0,1,0]),rand,k);
        if(s<0)B.vier(m,g,a,f,A.n([-1,0,0]),rand,k);
        else B.vier(i,j,e,c,A.n([1,0,0]),rand,k);
        if(!ver)for(const y of [-b*.71,b*.71])
          staaf([0,y,h-.024],[s*l,y,h-.142],.022,tint(k,1.126),5);
      }
      if(!ver)for(const s of [-1,1]){
        const y=s*(b-.036);
        hout(.021-l,l-.021,y-.014,y+.014,voet+.041,voet+.069,tint(k,1.116));
      }
      return true;
    }
    if (d.soort === 'gieter') {
      const r=b*.941,n=ver?6:11;
      kraag(r,-.01,r,.189,k,n);
      kraag(r,.189,r*.568,.212,tint(k,1.14),n);
      kraag(r*.568,.212,0,.212,tint(k,.293),n);
      staaf([-.061,0,.055],[-l+.008,0,.196],.023,k,n,.013);
      staaf([-l+.017,0,.192],[-l-.014,0,.208],.019,metaal,n,.028);
      const lus=[[.046,0,.049],[.135,0,.074],[.144,0,.146],[.115,0,.229],
                 [.063,0,h-.006],[-.016,0,h-.003],[-.067,0,.19]];
      for(let j=1;j<lus.length;j++)staaf(lus[j-1],lus[j],.012,k,ver?4:6);
      return true;
    }
    if (d.soort === 'vuurtorenpot') {
      const bies=kleur('#473f39'),wit=kleur('#e7dec9'),n=ver?6:10;
      kraag(.621*l,-.012,l,.164,k,n);
      kraag(l,.164,l,.198,tint(k,1.215),n);
      kraag(l,.198,0,.198,kleur('#4a3e32'),n);
      for(let i=0;i<4;i++){
        const a=.198+.074*i;
        kraag(.096-i*.009,a,.087-i*.009,a+.074,i%2?wit:bies,n);
      }
      kraag(.082,.494,.082,.515,bies,n);
      kraag(.057,.515,.057,h-.04,kleur('#c6bc90'),n);
      kraag(.078,h-.04,0,h,bies,n);
      if(!ver)for(const s of [-1,1]){
        staaf([s*.042,-.042,.514],[s*.042,-.042,h-.038],.006,bies,4);
        staaf([s*.116,.065,.178],[s*.137,.047,.353],.008,kleur('#728442'),4,.004);
      }
      return true;
    }
    if (d.soort === 'rozenpoort' || d.soort === 'bloemtafel') {
      const bol=(x,y,t,r,q,kl,n=5)=>{
        B.laag=WI.verf;B.dicht=B.uit=0;
        bolnet(B,...pos(x,y,t),r,q,kl,ver?4:n,.184,1,-.988,ver||n===4?2:3);
      };
      if(d.soort==='bloemtafel'){
        const r=Math.min(l,b), z0=.696, n=ver?7:15;
        for(const s of [-1,1])for(const v of [-1,1]){
          const x=s*.194,y=v*.191;
          staaf([x,y,-.021],[x*.847,y*.847,z0-.014],.014,k,ver?4:6);
        }
        kraag(0,z0-.031,r,z0-.031,tint(k,.792),n);
        kraag(r,z0-.031,r,z0,k,n);
        kraag(r,z0,0,z0,tint(k,1.21),n);
        kraag(.107,z0,.17,z0+.116,tint(k,.849),n);
        kraag(.17,z0+.116,0,z0+.116,kleur('#425d2c'),n);
        const m=ver?3:12;
        for(let i=0;i<m;i++){
          const a=i*2.399, w=Math.sqrt(i/(m-1)), x=.19*Math.cos(a)*w,y=.19*Math.sin(a)*w;
          const t=h-.076-.143*w*w;
          bol(x,y,t,ver?.132:.077,.096,kleur('#674084'));
          if(!ver)for(let j=0;j<3;j++){
            const u=Math.cos(a+j*2.19),v=Math.sin(a+j*2.19);
            bol(x+u*.061,y+v*.061,t+.063,.027,.028,kleur('#c8a9d8'),4);
          }
        }
        return true;
      }
      // Een dubbele boog van rondstaal, met twee lange houten bakken als voet.
      const r=l-.161, voet=.384, n=ver?6:14, diepte=b-.125;
      const frame=kleur('#323435'), tak=kleur('#576634'), blad=kleur('#4c7036');
      for(const s of [-1,1]){
        const u=r*s;
        vlak(u-.147,u+.147,-b+.004,b-.004,-.027,voet,tint(k,.618));
        vlak(u-.133,u+.133,-b+.022,b-.022,voet,voet+.011,kleur('#493a2a'));
        if(!ver){
          for(let j=0;j<4;j++){
            const z0=j*voet/4;
            kist(B,'hout',A,u-.151,u+.151,-b,b,z+z0,z+z0+voet/4-.008,
                 tint(k,1.011+.069*Math.sin(j)),{open:true});
          }
          for(const x of [u-.152,u+.152])for(const y of [b-.009,-b+.009])
            vlak(x-.009,x+.009,y-.024,y+.024,-.013,voet+.014,kleur('#868a82'));
        }
        for(const y of [-diepte,diepte])
          staaf([u,y,voet-.016],[u,y,h-r+.008],.014,frame,ver?4:6);
        if(!ver){
          for(let j=0;j<6;j++){
            const a=voet+.109+j*.162;
            staaf([u,-diepte,a],[u,diepte,a],.008,frame,4);
            for(const y of [-diepte,diepte])staaf([u,y,a],[u,0,a+.16],.005,frame,4);
          }
        }
        const m=ver?3:8;
        for(let i=0;i<m;i++){
          const f=i/(m-1), y=.192*Math.sin(i*2.399+s), t=voet+.113+.687*f, x=u+.045*Math.sin(i);
          const R=ver?.175:.112;
          bol(x,y,t,R,R*1.253,tint(blad,.985+.181*Math.sin(i*2.219+s)));
          if(!ver){
            staaf([u,y*.57,voet-.036],[x,y,t],.011,tak,4,.004);
            for(let j=0;j<3;j++){
              const v=i*1.83+j*2.399, c=Math.cos(v),q=Math.sin(v);
              const X=x+c*.102,Y=y+q*.087,T=t+.026*j;
              staaf([x,y,t-.035],[X,Y,T],.005,blad,3,.002);
              bol(X,Y,T,.036,.027,tint(blad,1.334),4);
            }
          }
          if(s>0&&i%3!==1 || s<0&&i===0){
            const kl=kleur(s>0?'#bd2334':'#c33469');
            bol(x-.037,y-.121,t+.034,ver?.076:.052,.048,kl);
            if(!ver){
              bol(x+.027,y-.112,t,.038,.036,tint(kl,1.218),4);
              bol(x-.046,y-.137,t+.057,.029,.026,tint(kl,1.294),4);
            }
          }
        }
      }
      const punt=(j,y)=>[Math.cos(j*Math.PI/n)*r,y,h-r+Math.sin(j*Math.PI/n)*r];
      for(let j=1;j<=n;j++){
        for(const y of [-diepte,diepte])staaf(punt(j-1,y),punt(j,y),.014,frame,ver?4:6);
        if(!ver||j%2===0)staaf(punt(j,-diepte),punt(j,diepte),.009,frame,4);
      }
      return true;
    }
    if (d.soort === 'nestschommel') {
      const r = Math.min(l * .54, b * .85), n = ver ? 9 : 18, zit = h * .23;
      for (const s of [-1, 1]) {
        for (const y of [-b, b]) staaf([l * .95 * s, y, -.04], [l * .95 * s, 0, h], .05, k);
        for (const y of [-1, 1]) staaf([r * .73 * s, r * .68 * y, zit], [l * .66 * s, 0, h], .013, metaal);
      }
      staaf([-l, 0, h], [l, 0, h], .056, k);
      const rond = i => [r * Math.cos(i * TAU / n), r * Math.sin(i * TAU / n), zit];
      for (let i = 0; i < n; i++) {
        staaf(rond(i), rond(i + 1), .044, k, 5);
        if (!ver) staaf(rond(i), [0, 0, zit - .115], .014, band, 3);
      }
      return true;
    }
    return false;
  }
  function ding(B, d, ver) { const A = stelsel(d.x, d.y, d.hoek || 0, 0), z = ZT(d.x, d.y), k = verfKleur(d.kleur || '#6d6f70'), l = (d.l || .6) / 2, b = (d.b || .6) / 2, r = d.rugRichting || 1, R = maakR(9), h = d.h || .5;
    if (d.soort !== 'bank' && d.soort !== 'kliko' && d.soort !== 'overkapping' && d.soort !== 'doos' && erfstuk(B, d, A, k, l, b, h, z, ver)) return;
    if (d.soort === 'bank') { const m = verfKleur('#3a3b3d'), zit = d.zit || .43, dp = Math.min(d.b || .6, .62) / 2, lat = (a0, a1, b0, b1, z0, z1, f) => { const ud = R() * 12 | 0, vd = R(); kist(B, 'hout', A, a0, a1, Math.min(b0 * r, b1 * r), Math.max(b0 * r, b1 * r), z + z0, z + z1, k.map(v => v * f), { onder: 1, uv: (w, hh) => [(ud + .1) / 12, vd, (ud + .9) / 12, vd + Math.max(w, .1) / 1.7] }); };
      for (const s of [-1, 1]) { const a = s * (l - .09), po = (b0, b1, z0, z1) => kist(B, 'verf', A, a - .022, a + .022, Math.min(b0 * r, b1 * r), Math.max(b0 * r, b1 * r), z + z0, z + z1, m, { onder: 1 }); po(-dp + .03, -dp + .075, -.02, zit + .2); po(dp - .13, dp - .085, -.02, h - .02); if (!ver) { po(-dp + .03, dp - .1, zit - .07, zit - .03); po(-dp, dp - .1, zit + .2, zit + .235); } } const n = ver ? 1 : 5, q = (dp * 2 - .16) / n; for (let i = 0; i < n; i++) { const b0 = -dp + .02 + i * q; lat(-l, l, b0, b0 + q - .012, zit - .03, zit - .004, .85 + .3 * R()); } const m2 = ver ? 1 : 3; for (let i = 0; i < m2; i++) { const h0 = zit + .1 + i * (h - zit - .11) / m2; lat(-l, l, dp - .125 + i * .02, dp - .098 + i * .02, h0, h0 + (h - zit - .11) / m2 - .015, .85 + .3 * R()); } return; }
    if (d.soort === 'kliko') { const kd = verfKleur(d.deksel || d.kleur || '#3a3d3f'), zw = verfKleur('#232425'); kist(B, 'verf', A, -l * .62, l * .72, -b * .72, b * .72, z + .06, z + h - .13, k, { top: [-l * .8, l * .93, -b * .93, b * .93], onder: 1 }); if (!ver) kist(B, 'verf', A, -l * .86, l * .98, -b * .99, b * .99, z + h - .14, z + h - .085, k.map(v => v * 1.1)); kist(B, 'verf', A, -l * .88, l * 1.02, -b, b, z + h - (ver ? .13 : .082), z + h - .02, kd, { top: [-l * .8, l * .86, -b * .88, b * .88], z: a => z + h - .035 + .035 * klem((-a) / l, -1, 1) }); if (ver) return; for (const s of [-1, 0, 1]) kist(B, 'verf', A, l * .7, l * .75, s * b * .42 - .018, s * b * .42 + .018, z + .16, z + h - .2, k.map(v => v * 1.15), { top: [l * .87, l * .93, s * b * .5 - .018, s * b * .5 + .018] }); buis(B, A.p(-l, -b * .78, z + h - .075), A.p(-l, b * .78, z + h - .075), .014, .014, 6, k); for (const s of [-1, 1]) { const p = A.p(-l * .72, s * b * .8, z + .1), q = A.p(-l * .72, s * b * .95, z + .1); buis(B, p, q, .1, .1, 12, zw); } return; }
    if (d.soort === 'overkapping') { const hv = d.h_voor || h, ha = d.h_achter || h, zt = (a, q) => z + meng(hv, ha, klem(q / (b * 2) + .5, 0, 1)), wit = verfKleur(d.boeideel || '#e6e4de'), hout = verfKleur('#9a8a76'), dicht = ['achter', 'links', 'voor', 'rechts'].filter(q => !(d.open || []).includes(q)); kist(B, 'verf', A, -l, l, -b, b, z + Math.min(hv, ha) - .2, z + hv, wit, { z: zt, onder: 1 }); kist(B, 'beton', A, -l + .04, l - .04, -b + .04, b - .04, z + Math.min(hv, ha) - .1, z + hv, verfKleur(d.kleur || '#55585a', .8), { z: (a, q) => zt(a, q) + .006 }); for (const [a, q] of [[-l + .1, -b + .1], [l - .1, -b + .1], [l - .1, b - .1], [-l + .1, b - .1]].slice(0, d.palen || 4)) kist(B, 'hout', A, a - .05, a + .05, q - .05, q + .05, z - .05, zt(a, q) - .19, hout, { open: 1, uv: (w, hh) => [.004, 0, .058, hh / 1.7] });
      for (const w of dicht) { const lang = (w === 'achter' || w === 'voor' ? l : b) * 2 - .2, m = ver ? 1 : Math.max(1, Math.round(lang / .145)); for (let j = 0; j < m; j++) { const c = -lang / 2 + (j + .5) * lang / m, hh = lang / m / 2 - .002, f = .85 + .3 * R(), ud = R() * 12 | 0, vd = R(), uv = ver ? verUv(lang) : (q, e) => [(ud + .06) / 12, vd, (ud + .94) / 12, vd + e / 1.7], kk = hout.map(v => v * f), zij = w === 'achter' ? b - .1 : w === 'voor' ? -b + .1 : w === 'links' ? -l + .1 : l - .1; if (w === 'achter' || w === 'voor') kist(B, 'hout', A, c - hh, c + hh, zij - .01, zij + .01, z + .04, zt(0, zij) - .19, kk, { uv }); else kist(B, 'hout', A, zij - .01, zij + .01, c - hh, c + hh, z + .04, zt(0, c) - .19, kk, { uv }); } } return; }
    kist(B, 'verf', A, -l, l, -b, b, z - .03, z + h - .04, k); kist(B, 'verf', A, -l - .015, l + .015, -b - .02, b + .02, z + h - .04, z + h, k.map(v => v * .94)); }

  // vlekkenkaart van een tegel: rood = lichter/donkerder (255 = gewoon), groen = vuil en mos. Donker onder hagen, langs schuttingen en muren en onder dingen; vuil hoopt op langs de randen van bestrating.
  let VD = null; function vlekken(X0, Y0) {
    if (typeof OffscreenCanvas === 'undefined') return null; const S = MOB ? 6 : 10, N = TEGEL * S, X1 = X0 + TEGEL, Y1 = Y0 + TEGEL; if (!VD) VD = [0, 1].map(() => new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true })); const [L, V] = VD; for (const [g, k] of [[L, '#fff'], [V, '#000']]) { g.globalAlpha = 1; g.fillStyle = k; g.fillRect(0, 0, N, N); g.lineJoin = g.lineCap = 'round'; }
    const pad = (g, r, dicht) => { r.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - X0) * S, (Y1 - y) * S)); if (dicht) g.closePath(); }, streek = (g, r, dicht, breed, kleur, alfa, n = 5) => { g.strokeStyle = kleur; g.globalAlpha = 1 - (1 - alfa) ** (1 / n); for (let i = 1; i <= n; i++) { g.lineWidth = Math.max(1, breed * S * i / n); g.beginPath(); pad(g, r, dicht); g.stroke(); } g.globalAlpha = 1; }, raakt = (g, m) => g.x1 > X0 - m && g.x0 < X1 + m && g.y1 > Y0 - m && g.y0 < Y1 + m;
    const ZG_ = new Set(), W = new Set(); for (let i = Math.floor((X0 - .5) / GC); i <= Math.floor((X1 + .5) / GC); i++) for (let j = Math.floor((Y0 - .5) / GC); j <= Math.floor((Y1 + .5) / GC); j++) for (const g of GR.get(gk(i + 99, j)) || []) ZG_.add(g); for (let i = Math.floor((X0 - .5) / 8); i <= Math.floor((X1 + .5) / 8); i++) for (let j = Math.floor((Y0 - .5) / 8); j <= Math.floor((Y1 + .5) / 8); j++) for (const q of MUUR.get(gk(i + 99, j)) || []) W.add(q);
    const hard = /klinker|betonsteen|tegel|asfalt/; for (const g of ZG_) { if (!raakt(g, .5)) continue; if (hard.test(g.s)) { V.save(); L.save(); for (const c of [V, L]) { c.beginPath(); for (const r of g.V) pad(c, r, true); c.clip('evenodd'); } g.V.forEach((r, ri) => { const om = (oppRing(r) > 0) === (ri === 0) ? 1 : -1; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (Math.max(a[0], b[0]) < X0 - .5 || Math.min(a[0], b[0]) > X1 + .5 || Math.max(a[1], b[1]) < Y0 - .5 || Math.min(a[1], b[1]) > Y1 + .5) continue; const o = welk((a[0] + b[0]) / 2 + (b[1] - a[1]) / l * om * .05, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * om * .05); if (o && o !== g && hard.test(o.s)) continue; streek(V, [a, b], false, g.s === 'asfalt' ? .5 : .24, '#fff', .45); streek(L, [a, b], false, .3, '#777', .2); } }); V.restore(); L.restore(); }
      else if (g.s === 'gras' || g.s === 'grind') g.V.forEach((r, ri) => { const om = (oppRing(r) > 0) === (ri === 0) ? 1 : -1; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (Math.max(a[0], b[0]) < X0 - .3 || Math.min(a[0], b[0]) > X1 + .3 || Math.max(a[1], b[1]) < Y0 - .3 || Math.min(a[1], b[1]) > Y1 + .3) continue; const o = welk((a[0] + b[0]) / 2 + (b[1] - a[1]) / l * om * .05, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * om * .05); if (!o || o.s !== g.s) g.s === 'gras' ? streek(L, [a, b], false, .14, '#5a4c38', .4, 3) : streek(L, [a, b], false, .16, '#6a6a6a', .3, 3); } }); }
    for (const h of H) if (raakt(h, .4)) { streek(L, h.lijn, h.gesloten, h.b + .4, '#44443e', .66); streek(V, h.lijn, h.gesloten, h.b + .5, '#fff', .35); }
    for (const s of SC) if (s.h > .8 && s.lijn.some(q => q[0] > X0 - 9 && q[0] < X1 + 9 && q[1] > Y0 - 9 && q[1] < Y1 + 9)) { streek(L, s.lijn, false, .5, '#555', .4); streek(V, s.lijn, false, .7, '#fff', .5); }
    for (const q of W) { const l = [[q[0], q[1]], [q[2], q[3]]]; streek(L, l, false, .5, '#4c4c4c', .42); streek(V, l, false, .55, '#fff', .42); }
    for (const t of PL) if (t.x > X0 - 2 && t.x < X1 + 2 && t.y > Y0 - 2 && t.y < Y1 + 2 && t.soort !== 'bodem') { const r = t.r * .95; L.fillStyle = '#3c3c36'; for (let i = 1; i <= 4; i++) { L.globalAlpha = .19; L.beginPath(); L.arc((t.x - X0) * S, (Y1 - t.y) * S, r * S * (.55 + .16 * i), 0, TAU); L.fill(); } L.globalAlpha = 1; }
    for (const d of DI) if (d.l && d.x > X0 - 4 && d.x < X1 + 4 && d.y > Y0 - 4 && d.y < Y1 + 4 && d.soort !== 'overkapping' && d.soort !== 'parkeerstreep') { const h = (d.hoek || 0) * Math.PI / 180, c = Math.cos(h), s = Math.sin(h);
      if (d.soort === 'weidelint' || d.soort === 'siercirkel') continue;
      if (d.soort === 'weidepaard' || d.soort === 'fruittrekker') {
        L.save();
        L.translate((d.x-X0)*S,(Y1-d.y)*S);
        L.rotate(-h);
        const plek = (x,y,r,b,donker) => {
          L.save();
          L.translate(x*S,-y*S);
          L.scale(r*S,b*S);
          const g = L.createRadialGradient(0,0,0,0,0,1);
          g.addColorStop(0,'rgba(15,15,15,1)');
          g.addColorStop(.42,'rgba(24,24,24,.67)');
          g.addColorStop(1,'rgba(30,30,30,0)');
          L.globalAlpha = donker;
          L.fillStyle = g;
          L.fillRect(-1,-1,2,2);
          L.restore();
        };
        if (d.soort === 'fruittrekker') {
          plek(-.22,0,1.925,1.159,.49);
          for (const q of [-1,1]) {
            plek(-.881,.718*q,.584,.328,.934);
            plek(1.036,.691*q,.417,.248,.917);
          }
        } else {
          const f = d.h/1.49;
          plek(-.159*f,0,1.429*f,.667*f,.365);
          for (const q of [-1,1]) {
            const x = .317+q*(d.baktype===1?.142:.056);
            const u = -.715+q*(d.baktype===2?.033:.076);
            for (const a of [x,u]) plek(a*f,.164*q*f,.238*f,.178*f,.886);
          }
          if (d.baktype===1) plek(1.046*f,0,.302*f,.232*f,.68);
        }
        L.restore();
        continue;
      }
      L.fillStyle = '#333'; for (const m of [.12, .07, .02]) { L.globalAlpha = .28; L.beginPath(); pad(L, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = a * (d.l / 2 + m), w = b * (d.b / 2 + m); return [d.x + q * c - w * s, d.y + q * s + w * c]; }), true); L.fill(); } L.globalAlpha = 1; }
    const a = L.getImageData(0, 0, N, N).data, b = V.getImageData(0, 0, N, N).data, uit = new Uint8Array(N * N * 2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = ((N - 1 - y) * N + x) * 4, q = (y * N + x) * 2; uit[q] = a[o]; uit[q + 1] = b[o]; } return uit; }

  // ============ 10. de kring om de speler: alle plekken staan vast (per vakje van 2 m een keer uitgerekend en bewaard), de afstand bepaalt welke meedoen
  const CEL = 2, VAKKEN = new Map(), groenK = foto(hexLin('#6f7558'), true, 1.33, false, 1.25).map(v => v * .75), tinten = (al, l) => al.map(v => v / MIDDEN * l);
  const strengel = (r, plat) => { const c = Math.cos(r), e = Math.sin(r); if (plat > 2) { const k = plat > 8.5 ? 0 : plat - 8; return [[-e, c, 0], [c * (1 - k), e, k]]; } const m = 1 / Math.hypot(1, plat); return [[-e * plat * m, c * plat * m, m], [c, e, 0]]; }; // steel en dwarsrichting op de kaart: sprietje dat plat*45 graden overhelt, of een blad dat ligt (>2)
  function maakVakje(ci, cj) { // -> { z: kaartjes, kans: per kaartje, k: korrels [x,y,z,r,g,b,maat,..], kk: kans }
    const x0 = ci * CEL, y0 = cj * CEL, x1 = x0 + CEL, y1 = y0 + CEL, R = maakR(ci * 7919 ^ cj * 104729), Z = new Kaarten(512), kans = [], KO = [], kk = [], L = [...new Set([...rondom(x0 + .01, y0 + .01), ...rondom(x1 - .01, y0 + .01), ...rondom(x0 + .01, y1 - .01), ...rondom(x1 - .01, y1 - .01)])].filter(g => g.x1 > x0 && g.x0 < x1 && g.y1 > y0 && g.y0 < y1); if (!L.length) return null;
    const hz = [hoogte(x0, y0), hoogte(x1, y0), hoogte(x0, y1), hoogte(x1, y1)], zf = (x, y) => { const u = (x - x0) / CEL, v = (y - y0) / CEL; return meng(meng(hz[0], hz[1], u), meng(hz[2], hz[3], u), v); }, vlakz = Math.abs(zf(x0 + 1, y0 + 1) - hoogte(x0 + 1, y0 + 1)) < .008, zg = vlakz ? zf : hoogte;
    const HG = H.filter(h => h.x1 > x0 && h.x0 < x1 && h.y1 > y0 && h.y0 < y1), onderHaag = (x, y) => { let d = 9; for (const h of HG) for (let i = 0; i + 1 < h.lijn.length + (h.gesloten ? 1 : 0); i++) { const a = h.lijn[i], b = h.lijn[(i + 1) % h.lijn.length], ux = b[0] - a[0], uy = b[1] - a[1], t = klem(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t) - h.b / 2); } return d; };
    const bij = (x, y, z, r, b, h, plat, n, c, ka, half) => { const [op, dw] = strengel(r, plat); Z.zet(x, y, z, op, dw, b, h, c, vak(n, R()), plat > 2 ? 4 : 3, half ? R() : 1, ka); kans.push(ka); }, korrel = (x, y, z, k, m, plat, ka) => { KO.push(x, y, z, k[0], k[1], k[2], m, m * (.62 + .38 * R()), m * plat * (.6 + .4 * R()), R() * TAU, (R() - .5) * .9); kk.push(ka); };
    const rand = (g, stap, f) => { for (let ri = 0; ri < g.V.length; ri++) { const r = g.V[ri], om = (oppRing(r) > 0) === (ri === 0) ? 1 : -1; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) continue; let t0 = 0, t1 = l; for (const [p, d, lo, hi] of [[a[0], (b[0] - a[0]) / l, x0, x1], [a[1], (b[1] - a[1]) / l, y0, y1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p >= hi) t1 = -1; continue; } const q = (lo - p) / d, w = (hi - p) / d; t0 = Math.max(t0, Math.min(q, w)); t1 = Math.min(t1, Math.max(q, w)); } if (t1 <= t0) continue; const nx = -(b[1] - a[1]) / l * om, ny = (b[0] - a[0]) / l * om; for (let s = t0 + R() * stap; s < t1; s += stap * (.5 + R())) f(a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, nx, ny); } } };
    for (const g of L) { const { k } = grondKleur(g), strooi = (n, f) => { const a0 = Math.max(x0, g.x0), a1 = Math.min(x1, g.x1), b0 = Math.max(y0, g.y0), b1 = Math.min(y1, g.y1); for (let i = 0, m = kansrond((a1 - a0) * (b1 - b0) * n, R); i < m; i++) { const x = meng(a0, a1, R()), y = meng(b0, b1, R()); if (inVlak(g, x, y)) f(x, y); } };
      if (g.s === 'gras') { const kort = g.x ? 1 : 1.7, al = k.map(v => v * .9), kleur = (v, l) => tinten(al.map((q, i) => q * meng(STRO[i][0], STRO[i][1], v.stro) * meng(1, [.9, .97, .72][i], v.mos)), l);
        // de sprieten midden op het gazon groeien uit mod_groen.js (K.erfWat zegt waar); hier alleen de ruige kanten die de maaier laat staan
        for (const [stap, q] of [[.035, 1], [.06, 1.6]]) rand(g, stap, (x, y, nx, ny) => { const d = R() * .07 - .03, X = x + nx * d, Y = y + ny * d, v = grasveld(X - CX, Y - CY), hv = HG.length && onderHaag(X, Y) < .1 ? .74 : 1; bij(X, Y, zg(X, Y) + g.lift - .012, Math.atan2(-nx, ny) + (R() - .5) * 1.7, .07 + .05 * R(), kort * (.038 + .035 * R() * q) * (hv < 1 ? 1.3 : 1), .35 + .9 * R(), R() < .75 ? 'gazon' : 'pol', kleur(v, (.72 + .4 * R()) * hv), R() * .6); });
        if (HG.length) strooi(90, (X, Y) => { if (Math.abs(onderHaag(X, Y)) > .06) return; bij(X, Y, zg(X, Y) + g.lift - .01, R() * TAU, .06 + .05 * R(), kort * (.045 + .05 * R()), .1 + .8 * R(), R() < .7 ? 'gazon' : 'pol', kleur(grasveld(X - CX, Y - CY), .55 + .35 * R()), R() * .5); }); } // voet van de haag: daar komt de maaier niet
      else if (g.vast !== 0 && /klinker|betonsteen|tegel/.test(g.s)) { rand(g, .2, (x, y, nx, ny) => { const n = ruis(x * 1.1, y * 1.1, 3); if (R() > glad(.45, .85, n) * .8) return; const X = x + nx * (.005 + .02 * R()), Y = y + ny * (.005 + .02 * R()), h = .025 + .06 * R() * n; bij(X, Y, zg(X, Y) + g.lift - .006, R() * TAU, h * 1.2, h, .3 * R(), R() < .62 ? 'polB' : 'kruid', tinten(groenK, .75 + .5 * R()), R() * .6); });
        const c = Math.cos(g.hoek), s = Math.sin(g.hoek), [ox, oy] = g.nul, b = g.cel[1]; strooi(.8, (X, Y) => { const u = (X - ox) * c + (Y - oy) * s, v = Math.round(((Y - oy) * c - (X - ox) * s) / b) * b, x = ox + u * c - v * s, y = oy + u * s + v * c; if (g.nr > 1 || !inVlak(g, x, y) || ruis(x * .8, y * .8, 9) < .58) return; const m = R() < .6, h = m ? .03 + .04 * R() : .018 + .03 * R(); bij(x, y, zg(x, y) + g.lift + (m ? .003 : -.004), m ? g.hoek : R() * TAU, m ? h * (1 + 2 * R()) : h, m ? .012 : h, m ? 9 : .3 * R(), m ? 'mos' : 'polB', tinten(groenK, .7 + .4 * R()), R() * .6); }); }
      else if (g.s === 'aarde') { const grens = bedGrens((g.x || 0) / 100); strooi(MOB ? 14 : 30, (X, Y) => { const q = bed(X - CX, Y - CY) - grens, w = R(); if (q > .02 + .12 * R() || w > .7 && q > 0) return; const h = w < .3 ? .05 + .08 * R() : .035 + .05 * R(); bij(X, Y, zg(X, Y) + g.lift + (w < .3 ? .006 : -.008), R() * TAU, w < .3 ? h : h * 1.1, h, w < .3 ? 9 : .55 * R(), w < .3 ? 'mos' : w < .75 ? 'polB' : 'klaver', tinten(groenK, .65 + .5 * R()), R() * .7); });
        strooi(MOB ? 90 : 260, (X, Y) => { const m = .008 + .026 * R() ** 3, l = .55 + .75 * R(); korrel(X, Y, zg(X, Y) + g.lift - m * .1, k.map(v => v * l), m, .75, R()); }); } // kluitjes
      else if (g.s === 'grind') { const km = g.km || [9, 22], kd = 15.5 / Math.max(6, (km[0] + km[1]) / 2); strooi((MOB ? 420 : 1150) * Math.min(1.3, kd * kd), (X, Y) => { const m = (km[0] + (km[1] - km[0]) * R() ** 1.6) / 1000 + (R() < .03 ? .01 : 0), l = .62 + .8 * R() ** 1.3, w = (R() - .5) * .22; korrel(X, Y, zg(X, Y) + g.lift - m * .08, [k[0] * l * (1 + w), k[1] * l, k[2] * l * (1 - w)], m, .72, R()); });
        rand(g, MOB ? .05 : .025, (x, y, nx, ny) => { const d = -.02 - .16 * R() * R() * R(), X = x + nx * d, Y = y + ny * d, o = welk(X, Y); if (!o || o.s === 'gras') return; const m = .008 + .01 * R(), l = .7 + .6 * R(); korrel(X, Y, zg(X, Y) + o.lift + m * .2, k.map(v => v * l), m, .72, R()); }); } // een paar steentjes liggen net over de rand
      // dorre blaadjes waaien naar randen en onder de hagen
      if (g.s !== 'asfalt') rand(g, g.s === 'aarde' ? .3 : .55, (x, y, nx, ny) => { const n = ruis(x * .7, y * .7, 21); if (R() > glad(.35, .8, n)) return; const d = .02 + .22 * R() * R(), X = x + nx * d, Y = y + ny * d, h = .028 + .03 * R(), l = .5 + .5 * R(); if (!inVlak(g, X, Y)) return; bij(X, Y, zg(X, Y) + g.lift + .006 + (g.s === 'gras' ? .02 : 0), R() * TAU, h * .8, h, 8 + .35 * R(), R() < .5 ? 'dorA' : 'dorB', [.62 * l / MIDDEN * .4, .42 * l / MIDDEN * .4, .24 * l / MIDDEN * .4], R() * .8); }); }
    return { z: Z, kans: Float32Array.from(kans), k: Float32Array.from(KO), kk: Float32Array.from(kk) }; }

  // ============ 11. draad 'bouw': wat wanneer
  function bouw() {
    const spel = { x: 330, y: 1150, z: 2, n: 0, sx: 0, sy: 0, db: 0 }; let gereed = false, vraag = null, bezig = false; const BL = new Map(), TG = new Map(), NU = new Set(); let RR = 13, RK = 6, NS = 6800, NT = 3600, NK = 4500, KA = 3;
    const f32 = a => Float32Array.from(a), idx = (I, n) => n > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), stuur = (m, l) => { const t = []; const loop = o => { for (const v of Object.values(o)) if (ArrayBuffer.isView(v)) { if (v.byteLength) t.push(v.buffer); } else if (v && typeof v === 'object' && !Array.isArray(v)) loop(v); }; loop(m); postMessage(m, t); };
    const bol = P => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2]; };
    const pakG = B => { if (!B.I.length) return null; const P = f32(B.P); return { P, N: Int8Array.from(B.N), U: f32(B.U), S: Uint8Array.from(B.S), M: Uint16Array.from(B.M), C: Uint16Array.from(B.C, v => klem(v, 0, 65535)), I: idx(B.I, B.n), bol: bol(P) }; }, pakW = B => { if (!B.I.length) return null; const P = f32(B.P); return { P, N: Int8Array.from(B.N), U: f32(B.U), S: Uint8Array.from(B.S), C: Uint16Array.from(B.C, v => klem(v, 0, 65535)), I: idx(B.I, B.n), bol: bol(P) }; };
    const sl = (x, y, m) => Math.floor((x + 1000) / m) * 4096 + Math.floor((y + 1000) / m), lijst = (M, k, maak) => { let l = M.get(k); if (!l) M.set(k, l = maak()); return l; };
    function verdeel() {
      const blok = (x, y) => lijst(BL, sl(x, y, 168), () => ({ g: [], h: [], p: [], w: new Map(), mx: x, my: y })), tegel = (x, y) => lijst(TG, sl(x, y, TEGEL), () => ({ h: [], p: [], w: [], g: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 })), rek = (t, x0, y0, x1, y1) => { t.x0 = Math.min(t.x0, x0); t.y0 = Math.min(t.y0, y0); t.x1 = Math.max(t.x1, x1); t.y1 = Math.max(t.y1, y1); };
      for (const g of G) { const x = (g.x0 + g.x1) / 2, y = (g.y0 + g.y1) / 2; blok(x, y).g.push(g); if (g.s === 'aarde' && g.x >= 6) for (let i = Math.floor(g.x0 / TEGEL); i <= Math.floor(g.x1 / TEGEL); i++) for (let j = Math.floor(g.y0 / TEGEL); j <= Math.floor(g.y1 / TEGEL); j++) { const a = i * TEGEL, b = j * TEGEL, t = tegel(a + 1, b + 1); t.g.push([g, a, b]); rek(t, Math.max(a, g.x0), Math.max(b, g.y0), Math.min(a + TEGEL, g.x1), Math.min(b + TEGEL, g.y1)); } }
      H.forEach((h, nr) => { h.nr = nr; h.x0 = h.y0 = 1e9; h.x1 = h.y1 = -1e9; for (const [x, y] of h.lijn) { h.x0 = Math.min(h.x0, x - h.b); h.x1 = Math.max(h.x1, x + h.b); h.y0 = Math.min(h.y0, y - h.b); h.y1 = Math.max(h.y1, y + h.b); } blok((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2).h.push(h); const L = lijnGlad(h.lijn, h.gesloten, h.h > 1.2 ? .45 : .34); if (!L) return; const U = L.U; let a = 0; for (let i = 1; i < U.length; i++) if (U[i].s - U[a].s > 7 || i === U.length - 1) { const m = U[(a + i) >> 1], t = tegel(m.x, m.y); t.h.push([h, a, i, U[a].s, U[i].s]); for (let k = a; k <= i; k++) rek(t, U[k].x, U[k].y, U[k].x, U[k].y); a = i; } });
      for (const p of PL) { blok(p.x, p.y).p.push(p); const t = tegel(p.x, p.y); t.p.push(p); rek(t, p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r); }
      const wissel = (x, y, f, a) => { const k = sl(x, y, TEGEL), t = tegel(x, y); t.w.push(f); rek(t, ...a); lijst(blok(x, y).w, k, () => []).push(f); };
      for (const s of SC) { const xs = s.lijn.map(q => q[0]), ys = s.lijn.map(q => q[1]), a = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; wissel((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, (B, v) => scheiding(B, s, v), a); }
      for (const d of DI) {
        const r = Math.hypot(d.l || .6, d.b || .6) * .5 + .16;
        wissel(d.x, d.y, (B, v) => ding(B, d, v), [d.x - r, d.y - r, d.x + r, d.y + r]);
      } }
    function botsen() { // Schuttingen en tuinobjecten zijn hard. De haag zelf en sierconiferen zijn doorrijdbaar.
      let l = []; const bij = (a, b, c, d) => l.push(Math.round(a * 100), Math.round(b * 100), Math.round(c * 100), Math.round(d * 100)), strook = (L, b, dicht) => { const P = dicht ? [...L, L[0]] : L; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], d = Math.hypot(bx - ax, by - ay); if (d < .02) continue; const nx = -(by - ay) / d * b / 2, ny = (bx - ax) / d * b / 2; for (const s of b > .1 ? [-1, 1] : [0]) bij(ax + nx * s, ay + ny * s, bx + nx * s, by + ny * s); if (b > .1) for (const [x, y] of [P[i - 1], P[i]]) bij(x - nx, y - ny, x + nx, y + ny); } };
      for (const h of H) if (h.h > .3) strook(h.lijn, Math.max(.1, h.b * .7), h.gesloten); for (const t of PL) if (t.soort === 'conifeer' && t.h > 1) { const r = .16; bij(t.x - r, t.y - r, t.x + r, t.y + r); bij(t.x - r, t.y + r, t.x + r, t.y - r); }
      const hagen = Int32Array.from(l); l = [];
      for (const s of SC) if (s.h > .3) strook(s.lijn, .06, false);
      for (const d of DI) if ((d.h || 0) > .35 && Math.min(d.l || 0, d.b || 0) > .15) { const h = (d.hoek || 0) * Math.PI / 180, c = Math.cos(h) / 2, s = Math.sin(h) / 2, E = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [d.x + c * d.l * u - s * d.b * v, d.y + s * d.l * u + c * d.b * v]); E.forEach((q, i) => { if (!d.open?.includes(['achter', 'links', 'voor', 'rechts'][i])) bij(...q, ...E[(i + 1) % 4]); }); }
      return { d: Int32Array.from(l), hagen }; }
    const pr = (f, wat) => { try { f(); } catch (e) { postMessage({ t: 'let', e: wat + ' ' + String(e.stack || e).slice(0, 220) }); } }; // een kapot onderdeel mag de rest niet tegenhouden
    // STROKEN: de driehoeken van een blok liggen op volgorde van stroken van 24 m, een keer naar x (I) en een keer naar z (J). De pagina tekent per beeld alleen het aaneengesloten stuk dat in beeld is, met evenveel aanroepen.
    function stroken(d) { if (!d) return d; const { P, I } = d, n = I.length / 3; for (const [as, naam] of [[0, 'sx'], [2, 'sz']]) { let a = 1e9, b = -1e9; const m = new Float32Array(n); for (let i = 0; i < n; i++) { const v = m[i] = (P[I[i * 3] * 3 + as] + P[I[i * 3 + 1] * 3 + as] + P[I[i * 3 + 2] * 3 + as]) / 3; if (v < a) a = v; if (v > b) b = v; } const N = Math.max(1, Math.round((b - a) / TEGEL)), w = (b - a) / N || 1, T = new Uint32Array(N + 1), van = i => Math.min(N - 1, (m[i] - a) / w | 0); for (let i = 0; i < n; i++) T[van(i) + 1]++; for (let i = 0; i < N; i++) T[i + 1] += T[i]; const uit = new I.constructor(I.length), S = new Float32Array(N * 4), q = T.slice(); for (let i = 0; i < N; i++) S.set([T[i] * 3, T[i + 1] * 3, 1e9, -1e9], i * 4);
        for (let i = 0; i < n; i++) { const k = van(i), o = q[k]++ * 3; for (let j = 0; j < 3; j++) { const p = I[i * 3 + j], c = P[p * 3 + as]; uit[o + j] = p; if (c < S[k * 4 + 2]) S[k * 4 + 2] = c; if (c > S[k * 4 + 3]) S[k * 4 + 3] = c; } } d[naam] = S; if (as) d.J = uit; else d.I2 = uit; } d.I = d.I2; delete d.I2; return d; }
    function bouwBlok(k, b) { const g = new GrondNet(), w = new Net(); for (const q of b.g) pr(() => q.s === 'band' || q.s === 'goot' ? legBand(g, q) : legVlak(g, q), q.s); for (const h of b.h) pr(() => haagWand(w, h, true), 'haag'); for (const p of b.p) pr(() => plantVer(w, p), 'plant'); const vast = w.I.length, st = []; for (const [t, L] of b.w) { const a = w.I.length; for (const f of L) pr(() => f(w, true), 'schutting'); st.push(t, a, w.I.length - a); } const W_ = pakW(w); stuur({ t: 'blok', k, g: stroken(pakG(g)), w: st.length ? W_ : stroken(W_), vast, st }); b.g = b.h = b.p = null; }
    function bouwTegel(k, t) { const w = new Net(), z = new Kaarten(1024); for (const [h, i0, i1, s0, s1] of t.h) pr(() => { haagWand(w, h, false, i0, i1); const V = haagVorm(h); haagTakjes(z, h, (V.open ? 95 : V.T.dicht) * DUN, 1, 0, s0, s1, maakR(V.zaad + i0)); if (V.open) klimtakken(w, h, s0, s1); }, 'haag'); for (const p of t.p) pr(() => plantNabij(w, z, p), 'plant'); for (const [g, a, b] of t.g) pr(() => bodemgroei(z, g, a, b, a + TEGEL, b + TEGEL), 'border'); for (const f of t.w) pr(() => f(w, false), 'schutting'); const vx = Math.floor(k / 4096) * TEGEL - 1000, vy = k % 4096 * TEGEL - 1000; stuur({ t: 'nabij', k, vx, vy, vl: vlekken(vx, vy), w: pakW(w), z: z.door(maakR(7)).pak(), doos: [t.x0, t.y0, t.x1, t.y1] }); }
    function klimtakken(B, h, s0, s1) { const V = haagVorm(h), R = maakR(V.zaad + s0 * 9), k = verfKleur('#6b5f50'); B.laag = WI.hout; B.dicht = B.uit = 0; for (let i = 0, n = Math.round((s1 - s0) * 7); i < n; i++) { let s = meng(s0, s1, (i + R()) / n), c = V.bij(s), x = c.x, y = c.y, z = ZT(x, y) - .02; const hh = h.h * (.5 + .5 * R()); for (let j = 0; j < 5; j++) { s = klem(s + (R() - .5) * .3, s0, s1); c = V.bij(s); const X = c.x + (R() - .5) * .05, Y = c.y + (R() - .5) * .05, Z = z + hh / 5; buis(B, [x, y, z], [X, Y, Z], .008 - .001 * j, .007 - .001 * j, 3, k, i % 12 / 12); x = X; y = Y; z = Z; } } }
    // kring: kies uit alle vaste plekken; hoe dichterbij hoe meer, samen nooit meer dan het maximum
    const SPEL = 1, TAKJES = new Map(), oogst = (L, N, RRR, D0, macht) => { const T = new Float32Array(41), stap = RRR / 40; for (const [, , d] of L) T[Math.min(40, Math.max(0, d - SPEL) / stap | 0)]++; const g = d => 1 / (1 + (d / D0) ** macht); let lo = 0, hi = 60; for (let k = 0; k < 14; k++) { const f = (lo + hi) / 2; let s = 0; for (let i = 0; i < 41; i++) s += T[i] * Math.min(1, f * g((i + .5) * stap)); if (s > N * .97) hi = f; else lo = f; } const r = d => lo * g(Math.max(0, d - SPEL)); r.lo = lo; return r; };
    function kring(x, y, z) {
      const i0 = Math.floor((x - RR) / CEL), i1 = Math.floor((x + RR) / CEL), j0 = Math.floor((y - RR) / CEL), j1 = Math.floor((y + RR) / CEL), L = [], KL = [], uit = new Kaarten(NS + NT + 64), X = x - CX, Yz = CY - y;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { if (Math.hypot(Math.max(i * CEL - x, 0, x - (i + 1) * CEL), Math.max(j * CEL - y, 0, y - (j + 1) * CEL)) > RR) continue; const k = gk(i + 999, j); let v = VAKKEN.get(k); if (v === undefined) VAKKEN.set(k, v = maakVakje(i, j)); if (!v) continue; const P = v.z.P; for (let q = 0; q < v.z.n; q++) { const d = Math.hypot(P[q * 3] - X, P[q * 3 + 2] - Yz); if (d < RR) L.push([v, q, d]); } const K = v.k; for (let q = 0; q < v.kk.length; q++) { const d = Math.hypot(K[q * 11] - x, K[q * 11 + 1] - y); if (d < RK) KL.push([v, q, d]); } }
      if (VAKKEN.size > 420) for (const k of VAKKEN.keys()) { VAKKEN.delete(k); if (VAKKEN.size < 260) break; }
      let l0, l1; { const f = oogst(L, NS, RR, MOB ? 1.6 : 2.6, 2.4); l0 = f.lo; for (const [v, q, d] of L) if (uit.n < NS && v.kans[q] < f(d)) uit.neem(v.z, q); }
      // extra takjes op hagen en planten binnen handbereik; achterkanten doen niet mee
      const TR_ = 4.7, TL = [], voeg = (k, maak) => { let v = TAKJES.get(k); if (!v) { v = new Kaarten(256); maak(v); v.kans = Float32Array.from({ length: v.n }, maakR(k.length * 31 + v.n)); for (let q = 0; q < v.n; q++) v.V[q * 4 + 3] = v.kans[q] * 255; TAKJES.set(k, v); } const { P, D } = v; for (let q = 0; q < v.n; q++) { const dx = X - P[q * 3], dy = z - P[q * 3 + 1], dz = Yz - P[q * 3 + 2], d = Math.hypot(dx, dz); if (d > TR_) continue; const o = q * 8, nx = D[o + 5] * D[o + 2] - D[o + 6] * D[o + 1], ny = D[o + 6] * D[o] - D[o + 4] * D[o + 2], nz = D[o + 4] * D[o + 1] - D[o + 5] * D[o]; if (dx * (D[o] * 127 + nx) + dy * (D[o + 1] * 127 + ny) + dz * (D[o + 2] * 127 + nz) < 0) continue; TL.push([v, q, d]); } };
      for (const t of TG.values()) { if (x < t.x0 - TR_ || x > t.x1 + TR_ || y < t.y0 - TR_ || y > t.y1 + TR_) continue; for (const [h, , , s0, s1] of t.h) { if (x < h.x0 - TR_ || x > h.x1 + TR_ || y < h.y0 - TR_ || y > h.y1 + TR_) continue; const V = haagVorm(h), dun = MOB ? .45 : 1; for (let s = s0; s < s1 - .01; s += 1) { const e = Math.min(s1, s + 1), c = V.bij((s + e) / 2); if (Math.hypot(c.x - x, c.y - y) > TR_ + .5 + h.b / 2) continue; voeg(h.nr + 'h' + s.toFixed(2), v => haagTakjes(v, h, (V.open ? 60 : V.T.bij) * dun, V.open ? .85 : .9, 2, s, e, maakR(V.zaad ^ s * 977 + 5))); } } for (const p of t.p) if (DICHT[p.soort === 'bol' ? 'buxus' : p.soort] && Math.hypot(p.x - x, p.y - y) < TR_ + p.r) voeg('p' + p.x + ',' + p.y, v => plantTakjes(v, p, MOB ? .45 : 1, 2, maakR(plantVorm(p).zaad + 1))); }
      if (TAKJES.size > 500) for (const k of TAKJES.keys()) { TAKJES.delete(k); if (TAKJES.size < 300) break; }
      { const f = oogst(TL, NT, TR_, 1.9, 3), n0 = uit.n; l1 = f.lo; for (const [v, q, d] of TL) if (uit.n - n0 < NT && v.kans[q] < f(d)) uit.neem(v, q); }
      const fk = oogst(KL, NK, RK, MOB ? 1.1 : 1.7, 2.6), KP = new Float32Array(NK * 3), KC = new Uint16Array(NK * 4), KM = new Uint16Array(NK * 4); let n = 0; for (const [v, q, d] of KL) { if (n >= NK || v.kk[q] >= fk(d)) continue; const K = v.k, o = q * 11; KP[n * 3] = K[o] - CX; KP[n * 3 + 1] = K[o + 2]; KP[n * 3 + 2] = CY - K[o + 1]; for (let c = 0; c < 3; c++) { KC[n * 4 + c] = klem(K[o + 3 + c], 0, 1) * 65535; KM[n * 4 + c] = K[o + 6 + c] * 1e5; } KC[n * 4 + 3] = K[o + 9] / TAU * 65535; KM[n * 4 + 3] = v.kk[q] * 65535; n++; }
      stuur({ t: 'kring', nr: spel.n, lo: [l0, l1, fk.lo], z: uit.pak(), k: { n, P: KP.slice(0, n * 3), C: KC.slice(0, n * 4), M: KM.slice(0, n * 4) } }); }
    // afstand tot een tegel; bij snelheid (sx, sy = hoever het middelpunt vooruit ligt) tot de hele strook die je de komende tel gaat rijden, zo staat alles er ruim van tevoren
    const ver = t => { const n = Math.ceil(Math.hypot(spel.sx, spel.sy) * 3.5 / 12); let d = 1e9; for (let i = 0; i <= n; i++) { const f = n ? i / n * 3.5 : 0, x = spel.x + spel.sx * f, y = spel.y + spel.sy * f; d = Math.min(d, Math.hypot(Math.max(t.x0 - x, 0, x - t.x1), Math.max(t.y0 - y, 0, y - t.y1))); } return d; };
    async function lus() { if (bezig || !gereed) return; bezig = true; try { for (;;) {
        if (vraag) { const v = vraag; vraag = null; Object.assign(spel, v); for (const k of NU) if (ver(TG.get(k)) > (spel.db || DB) + 5) { NU.delete(k); postMessage({ t: 'weg', k }); } if (v.kring) kring(v.x, v.y, v.z); }
        else { let best = null, d0 = 1e9, q0 = 1e9; const R = (spel.db || DB) + 3; for (const [k, t] of TG) if (!NU.has(k)) { const d = ver(t); if (d >= R) continue; const q = d + .2 * Math.hypot((t.x0 + t.x1) / 2 - spel.x, (t.y0 + t.y1) / 2 - spel.y); if (q < q0) { q0 = q; d0 = d; best = [k, t]; } } let blok = null; if (!best || d0 > 12) { let e = 1e9; for (const [k, b] of BL) if (b.g) { const d = Math.hypot(b.mx - spel.x, b.my - spel.y); if (d < e) { e = d; blok = [k, b]; } } if (best && blok && e > 150) blok = null; }
          if (blok) bouwBlok(...blok); else if (best) { NU.add(best[0]); bouwTegel(...best); } else { postMessage({ t: 'stil', n: spel.n }); break; } }
        await even(0); } } catch (e) { postMessage({ t: 'fout', e: String(e.stack || e).slice(0, 600) }); } bezig = false; if (vraag) lus(); }
    onmessage = async e => { const m = e.data; if (m.t === 'plek') { vraag = m; lus(); return; } if (m.t === 'muren') { zetMuren(m.d); return; } if (m.t !== 'bouw') return;
      try { MOB = m.mobiel; VLAK = MOB ? .009 : .002; if (!MOB) LAAG.gras = .008; DB = m.DB; DUN = m.DUN; ({ RR, RK, NS, NT, NK } = m); importScripts(m.pad + 'three.min.js'); const t0 = performance.now(), [D, TER] = await Promise.all([haalBestand(m.pad + 'erfdorp.json', 'json'), haalBestand(m.pad + 'terrein.json', 'json')]);
        { const q = D.masker, b = atob(q.d), M = new Uint8Array(q.nx * q.ny); let o = 0; for (let i = 0; i < b.length;) { let c = b.charCodeAt(i++), v = c & 15, n = c >> 4 & 7, s = 3; while (c & 128) { c = b.charCodeAt(i++); n += (c & 127) * 2 ** s; s += 7; } if (v) M.fill(v, o, o + n); o += n; } const f = []; for (const b of D.blokken) for (const [so, x, y, h] of b[7] || []) f.push([D.bloem[so], D.x0 + b[0] * D.blok + x / 100, D.y0 + b[1] * D.blok + y / 100, null, h / 100, null, null]);
          stuur({ t: 'masker', s: q.s, nx: q.nx, ny: q.ny, x0: q.x0 ?? D.x0, y0: q.y0 ?? D.y0, d: M, bloemen: f, bomen: (D.bomen || []).map(([so, x, y, h, r, k]) => ['boom', x / 100, y / 100, null, h / 100, r / 100, D.boom[so], '#' + D.kl[k]]), oudboom: D.oudboom || [], wishek: D.wishek || [] }); }
        pakUit(D); maakTerrein(TER,D.masker); verdeel(); stuur({ t: 'bots', ...botsen() }); postMessage({ t: 'begin', ms: Math.round(performance.now() - t0), blokken: BL.size, tegels: TG.size, driehoeken: TR.P.length / 9 }); gereed = true; lus(); } catch (x) { postMessage({ t: 'fout', e: String(x.stack || x).slice(0, 600) }); } };
  }
  if (typeof document === 'undefined') { self.onmessage = e => { if (e.data.t === 'verf') verf(e.data).catch(x => postMessage({ t: 'fout', e: String(x.stack || x).slice(0, 600) })); else { bouw(); self.onmessage(e); } }; return; }

  // ============ 12. pagina: materialen
  const ALLEEN = (location.hash.match(/mods=([\w,]+)/) || [])[1], DOET = !ALLEEN || ALLEEN.split(',').includes('erfdorp'), MOBIEL = matchMedia('(pointer:coarse)').matches, MIJN = document.currentScript.src, PAD = new URL('.', MIJN).href;
  // RR, RK, RT = bereik van sprieten, korrels en extra takjes; NS, NK, NT = hooguit zoveel; DB = bereik van de losse blaadjes; DUN = deel van de takjes
  const INST = MOBIEL ? { DB: 24, DUN: .36, RR: 8, RK: 3, NS: 2200, NT: 900, NK: 800, zichtG: 170, zichtW: 300 } : { DB: 42, DUN: 1, RR: 13, RK: 5, NS: 15000, NT: 3600, NK: 3200, zichtG: 300, zichtW: 700 };
  if (!DOET) return;
  const vast = v => { v = +v; return Number.isInteger(v) ? v + '.' : v.toFixed(4); }, v3 = a => `vec3(${a.map(vast)})`;
  const GEDEELD = `
uniform sampler2D eR;float eHol,eMask,eRw;vec2 eHel;
vec3 eGrijs(vec3 a,float f){return mix(vec3(dot(a,vec3(.3,.6,.1))),a,f);}
vec3 eToeval(vec2 c){vec3 p=fract(c.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
mat2 eDraai(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// assen van het vlak in de ruimte, uit de verandering van p per beeldpunt (werkt voor elke mesh, zonder tangenten)
vec3 eNormaal(vec3 pos,vec3 N,vec2 dx,vec2 dy,vec2 hel){vec3 a=dFdx(pos),b=dFdy(pos),e=cross(b,N),f=cross(N,a),X=e*dx.x+f*dy.x,Y=e*dx.y+f*dy.y;float m=max(dot(X,X),dot(Y,Y)),s=m<=0.?0.:inversesqrt(m);return normalize(N-(X*hel.x+Y*hel.y)*s);}
// los materiaal: zeshoekig stochastisch tegelen (Heitz en Neyret, Mikkelsen), hoogste korrel wint
void eLos(highp sampler2DArray TA,highp sampler2DArray TB,float laag,float maat,float hoek,vec2 p,vec2 dx,vec2 dy,out vec4 A,out vec4 B){
  vec2 st=p/maat,s=mat2(1.,0.,-.57735027,1.15470054)*(st*2.3),b=floor(s);vec3 t=vec3(fract(s),0.);t.z=1.-t.x-t.y;vec2 v1,v2,v3;vec3 w;
  if(t.z>0.){w=vec3(t.z,t.y,t.x);v1=b;v2=b+vec2(0.,1.);v3=b+vec2(1.,0.);}else{w=vec3(-t.z,1.-t.y,1.-t.x);v1=b+vec2(1.);v2=b+vec2(1.,0.);v3=b+vec2(0.,1.);}
  vec2 gx=dx/maat,gy=dy/maat;w=pow(w,vec3(3.));w/=w.x+w.y+w.z;A=B=vec4(0.);float som=0.,grens=max(length(gx),length(gy))>.02?.34:${MOBIEL ? '.2' : '.04'};
  for(int i=0;i<3;i++){float g=i==0?w.x:i==1?w.y:w.z;if(g<grens)continue;vec3 r=eToeval((i==0?v1:i==1?v2:v3)+91.);mat2 m=eDraai((r.z-.5)*hoek);vec3 uv=vec3(m*st+r.xy,laag);
    vec4 a=textureGrad(TA,uv,m*gx,m*gy),q=textureGrad(TB,uv,m*gx,m*gy);q.xy=(q.xy*2.-1.004)*m;float k=g*(.08+pow(q.a,3.));A+=a*k;B+=q*k;som+=k;}
  A/=max(som,1e-4);B/=max(som,1e-4);}
`;
  const DIF = 'vec3 totalDiffuse = reflectedLight.directDiffuse';
  function materialen(THREE, U) {
    // ---------- grond
    const g = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); g.name = 'erf_grond';
    g.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aP,aM;attribute vec4 aS,aK;uniform vec4 eLA[${LG.length}],eLB[${LG.length}],eLC[${LG.length}];uniform vec2 eTG[${VERF_.length}];varying vec2 vP;varying vec3 vW;flat varying vec4 vS,vA,vB,vM;flat varying vec3 vK,vV;`).replace('#include <begin_vertex>', `#include <begin_vertex>
{int l=int(aS.x+.5);vP=aP;vW=position;vS=aS;vec2 m=aM*1e-4;vM=vec4(m,aS.x>4.5?eTG[int(aS.z+.5)]*vec2(m.x,aS.y>2.5&&aS.y<3.5?m.y:aS.y>3.5?m.x:m.y):vec2(1.));vA=eLA[l];vB=eLB[l];vK=aK.rgb;vV=aK.a<.999?aK.rgb*aK.a:eLC[l].rgb;}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vP;varying vec3 vW;flat varying vec4 vS,vA,vB,vM;flat varying vec3 vK,vV;uniform highp sampler2DArray eA,eB,eVA,eVB;uniform sampler2D eVlek;uniform vec4 eVk;uniform float eDB;vec2 eDx,eDy;${GEDEELD}
void eSteen(vec2 p,vec2 dx,vec2 dy,out vec4 A,out vec4 B){
  float L=vM.x,W=vM.y,nr=vS.y,r=0.,n=floor(L/W+.5);vec2 id,q;vec4 sch;
  if(nr<2.5){float rij=floor(p.y/W),s=p.x/L+(nr<.5?.5*mod(rij,2.):0.);id=vec2(floor(s),rij);q=vec2(s-id.x,p.y/W-rij);sch=vec4(L,0.,nr<.5?L*.5:0.,W);}
  else if(nr<3.5){vec2 g=floor(p/W),f=p/W-g;float k=mod(g.x-g.y,2.*n);if(k<n-.5){id=vec2(g.x-k,g.y);q=vec2((k+f.x)/n,f.y);}else{float m=2.*n-1.-k;id=vec2(g.x+.5,g.y-m+.5);q=vec2((m+f.y)/n,1.-f.x);r=1.;}sch=vec4(W,W,2.*n*W,0.);}
  else{vec2 b=floor(p/L),f=p/L-b;if(mod(b.x+b.y,2.)<.5){float k=floor(f.y*n);id=vec2(b.x*n,b.y*n+k);q=vec2(f.x,f.y*n-k);}else{float k=floor(f.x*n);id=vec2(b.x*n+k+.5,b.y*n+.5);q=vec2(f.y,1.-f.x*n+k);r=1.;}sch=vec4(L,L,2.*L,0.);}
  vec3 h=eToeval(id+vec2(311.,173.));vec2 om=vec2(h.z<.5?-1.:1.,fract(h.z*7.)<.5?-1.:1.);q=mix(1.-q,q,step(0.,om));vec2 vel=vB.zw,sc=om/(vec2(L,W)*vel); // elke steen op vier manieren
  float dicht=1.-smoothstep(.3,.62,max(length(dx),length(dy))/W);A=B=vec4(0.); // voetafdruk van een beeldpunt in steenbreedtes
  if(dicht>0.){vec2 gx=(r>.5?vec2(dx.y,-dx.x):dx)*sc,gy=(r>.5?vec2(dy.y,-dy.x):dy)*sc;vec3 uv=vec3((floor(h.xy*vel)+clamp(q,.002,.998))/vel,vS.x);A=textureGrad(eA,uv,gx,gy);B=textureGrad(eB,uv,gx,gy);vec2 e=(B.xy*2.-1.004)*om;B.xy=r>.5?vec2(-e.y,e.x):e;A.rgb*=.95+.1*fract(h.z*31.7);}
  if(dicht<1.){ // veraf: het verband uit de tegel, per plek over een passende stap verschoven zodat je geen herhaling ziet
    float t=texture2D(eR,p*.043).r*6.,i=floor(t),w=smoothstep(.3,.7,t-i);vec2 T=vM.zw,a=floor(fract(vec2(i*.618,i*.7549)+.13)*13.),b=floor(fract(vec2(i*.618+.618,i*.7549+.7549)+.13)*13.),tx=dx/T,ty=dy/T;
    vec3 ua=vec3((p+a.x*sch.xy+a.y*sch.zw)/T,vS.z),ub=vec3((p+b.x*sch.xy+b.y*sch.zw)/T,vS.z);
    vec4 A2=mix(textureGrad(eVA,ua,tx,ty),textureGrad(eVA,ub,tx,ty),w),B2=mix(textureGrad(eVB,ua,tx,ty),textureGrad(eVB,ub,tx,ty),w);B2.xy=B2.xy*2.-1.004;A=mix(A2,A,dicht);B=mix(B2,B,dicht);}
  A.rgb=eGrijs(A.rgb,mix(1.,vS.w/255.,A.a));}
`).replace('#include <map_fragment>', `
{vec2 p=vP,w=vec2(vW.x,-vW.z);eDx=dFdx(p);eDy=dFdy(p);vec4 A,B;float af=distance(vW,cameraPosition);bool steen=vS.x>4.5;
  if(steen)eSteen(p,eDx,eDy,A,B);else{eLos(eA,eB,vS.x,vM.x,3.1,p,eDx,eDy,A,B);A.rgb=eGrijs(A.rgb,vS.w/255.);}
  vec4 R1=texture2D(eR,w*.061),R2=texture2D(eR,w*.43+.37);float groot=R1.r-.5,klein=R2.g-.5;
  eMask=A.a;eHol=B.a;eRw=B.z*vA.x;eHel=B.xy/max(.3,sqrt(max(.05,1.-dot(B.xy,B.xy))))*vA.y;
  vec3 a=A.rgb*${(1 / MIDDEN).toFixed(3)};a=max(vec3(.03),1.+(a-1.)*mix(1.,vA.z,eMask));vec3 k=a*mix(vV,vK,eMask);
  k*=1.+vA.w*(.55*groot+.35*klein);k*=1.+vec3(1.,.15,-1.)*vA.w*.2*(R1.b-.5+.5*(R2.b-.5)); // grote vlekken
  if(vB.x>0.){float g=smoothstep(.35,.75,R1.g*.6+R2.r*.5)*vB.x,v=1.-smoothstep(.15,.95,eMask);k=mix(k,vec3(.042,.046,.018)*(.6+.9*R2.b)*(.5+.5*a.g),clamp(v*g*1.6+g*g*.1*smoothstep(.55,.8,R2.g),0.,.92));eRw=mix(eRw,1.,v*g);}
  if(vB.y>0.){float n=smoothstep(.55,.9,R1.a*.75+R2.r*.3)*vB.y;k*=mix(vec3(1.),vec3(.62,.62,.65),n);eRw*=1.-.3*n;}
  if(vS.x<.5){float st=smoothstep(.3,.72,R1.g*.6+R2.b*.4),mo=smoothstep(.62,.8,R1.b*.6+R2.r*.4);k*=mix(${v3(STRO.map(q => q[0]))},${v3(STRO.map(q => q[1]))},st)*mix(vec3(1.),vec3(.9,.97,.72),mo)*mix(.84,1.,smoothstep(2.5,11.,af))*vec3(.95,1.018,.917);} // gazon van fris naar stro, zelfde plekken als de sprieten
  if(vS.x>${LI.aarde}.-.5&&vS.x<${LI.aarde}.+.5){vec4 R3=texture2D(eR,w*1.9+.11);float q=R2.r*.5+R2.b*.3+R1.g*.2,g=smoothstep(.05,-.05,q+(R3.r-.5)*.14-vS.y/255.)*mix(.5,.94,smoothstep(eDB*.4,eDB*.95,af));k=mix(k,mix(vec3(.082,.108,.032),vec3(.13,.155,.05),R3.g*.6+R1.b*.4)*(.72+.5*a.g*R3.b),g);eRw=mix(eRw,1.,g);} // BED: zelfde plekken als bed() in de draad bouw
  {float vz=1.-smoothstep(eVk.z,eVk.w,af);if(vz>0.){vec4 v=texture2D(eVlek,(w+vec2(${(CX + 1000).toFixed(1)},${(CY + 1000).toFixed(1)}))*eVk.x);vec4 r=texture2D(eR,w.yx*.31),q=texture2D(eR,w*1.7);k*=mix(1.,mix(.34,1.,v.r),vz); // schaduwrand onder hagen, schuttingen en langs muren
    if(steen||vS.x>2.5&&vS.x<3.5){float g=v.g*vz,d=clamp(g*1.5-.55+.9*(r.g*.6+q.r*.4),0.,1.)*g*(1.4-eMask);d=clamp(d+smoothstep(.62,.9,r.r*.55+q.b*.45)*(1.-eMask)*.3,0.,.6);k=mix(k,mix(vec3(.10,.088,.068),vec3(.062,.066,.034),smoothstep(.45,.8,r.b))*(.6+.8*q.g),d);eRw=mix(eRw,1.,d);}}}
  diffuseColor.rgb=k;}`).replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(eRw,.06,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=eNormaal(-vViewPosition,normal,eDx,eDy,-eHel*faceDirection);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(vS.x<2.5||vS.x>3.5&&vS.x<4.5){material.specularColor*=.3;material.specularF90=.2;}')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.35,1.,eHol);reflectedLight.indirectSpecular*=eHol*mix(.5,1.,eMask);reflectedLight.directDiffuse*=mix(.72,1.,eHol);reflectedLight.directSpecular*=eHol;'); };
    g.customProgramCacheKey = () => 'erfdorp_grond';
    // ---------- wanden: haag, hout, beton, verf, steen
    const w = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); w.name = 'erf_wand';
    w.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aP;attribute vec4 aS,aK;varying vec2 vP;varying vec3 vW;flat varying vec4 vS;varying vec3 vK;uniform float eDB;uniform vec3 eOog;`).replace('#include <begin_vertex>', `#include <begin_vertex>
{float d=distance(position,eOog);transformed+=normal*(aS.y*.01*smoothstep(eDB*.55,eDB*.95,d));vP=aP;vW=transformed;vS=aS;vK=aK.rgb*(aS.z>.5?mix(.8,1.,smoothstep(eDB*.3,eDB*.95,d)):1.);}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vP;varying vec3 vW;flat varying vec4 vS;varying vec3 vK;uniform highp sampler2DArray eWA,eWB;uniform vec4 eWM[${WL.length}];vec2 eDx,eDy;${GEDEELD}`).replace('#include <map_fragment>', `
{vec2 p=vP;eDx=dFdx(p);eDy=dFdy(p);vec4 A,B,M=eWM[int(vS.x+.5)];bool blad=vS.x<5.5;
  if(blad)eLos(eWA,eWB,vS.x,M.x,1.1,p,eDx,eDy,A,B);else{vec3 uv=vec3(p/M.xy,vS.x);A=textureGrad(eWA,uv,eDx/M.xy,eDy/M.xy);B=textureGrad(eWB,uv,eDx/M.xy,eDy/M.xy);B.xy=B.xy*2.-1.004;}
  eMask=1.;eHol=B.a;eRw=B.z*M.z;eHel=B.xy/max(.3,sqrt(max(.05,1.-dot(B.xy,B.xy))))*M.w;vec2 q=vec2(vW.x+vW.z*.7,vW.y+vW.z*.31);vec4 R1=texture2D(eR,q*.11);
  vec3 a=A.rgb*${(1 / MIDDEN).toFixed(3)};if(blad){a=max(vec3(.04),1.+(a-1.)*1.04);a*=mix(vec3(.82,.94,1.05),vec3(1.12,1.04,.88),R1.b);}diffuseColor.rgb=a*vK*(1.+.2*(R1.r-.5));}`).replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(eRw,.06,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=eNormaal(-vViewPosition,normal,eDx,eDy,-eHel*faceDirection);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(vS.x<5.5){material.specularColor*=.3;material.specularF90=.2;}')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=mix(vS.x<5.5?.62:.35,1.,eHol)*(vS.x<5.5?1.85:1.);reflectedLight.indirectSpecular*=eHol;reflectedLight.directDiffuse*=mix(.72,1.,eHol);reflectedLight.directSpecular*=eHol;
#ifdef LU_LICHT
  if(vS.x<5.5)reflectedLight.indirectDiffuse*=inversesqrt(max(.16+.84*luZi,.1)); // de hemelkaart telt hagen en struiken zelf al mee als hindernis; met het donker in het blad erbij was dat dubbel (zelfde correctie als mod_groen.js)
#endif
#if NUM_DIR_LIGHTS>0
  if(vS.x<5.5)reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.34,.4,.1)*max(0.,.35-dot(geometryNormal,directLight.direction)*.65)*eHol*.45; // licht dat door het blad heen schijnt
#endif`);
      s.vertexShader = s.vertexShader.replace('aS.z>.5?mix', 'aS.z>.5&&aS.z<1.5?mix');
      s.fragmentShader = s.fragmentShader
        .replace('float roughnessFactor=clamp(eRw,.06,1.);',
            'float roughnessFactor=vS.z>1.5?.96:clamp(eRw,.06,1.);')
        .replace('if(vS.x<5.5){material.specularColor*=.3;',
            'if(vS.z>1.5){material.specularColor*=.135;material.specularF90=.083;}else if(vS.x<5.5){material.specularColor*=.3;');
    };
    w.customProgramCacheKey = () => 'erfdorp_wand';
    // ---------- kaartjes: takjes, pollen, sprieten, dorre blaadjes. Soort 0 blijvend, 1 pol of rozet, 2 extra takje dichtbij, 3 spriet, 4 plat op de grond
    const z = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, metalness: 0, alphaTest: .5 }); z.name = 'erf_blad';
    z.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 iP;attribute vec4 iO,iD,iK,iV;attribute vec2 iM;uniform vec4 eVak[${VK.length}];uniform vec4 eKr;uniform vec3 eLo;uniform float eDB,eTijd;uniform vec3 eOog;varying vec2 vU;varying vec3 vTan,vKl;flat varying float vOp;`).replace('#include <beginnormal_vertex>', `
vec3 eo=normalize(iO.xyz),ed=normalize(iD.xyz),en=cross(ed,eo);float eOp=step(2.5,iV.y);vec3 objectNormal=normalize(eo*${Math.cos(KNIK).toFixed(4)}+en*${Math.sin(KNIK).toFixed(4)});objectNormal=normalize(mix(objectNormal,vec3(0.,1.,0.)+objectNormal*.2,eOp));vOp=eOp;`)
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvTan=normalMatrix*ed;').replace('#include <begin_vertex>', `
vec4 ev=eVak[int(iV.x+.5)];vU=mix(ev.xy,ev.zw,uv);vKl=iK.rgb*4.;float eaf=distance(iP,cameraPosition),ek;{float d=distance(iP,eOog)*pow(min(1.,1.6/projectionMatrix[1][1]),1.5);
  if(iV.y<1.5){float f=1.15-${MOBIEL ? '.98' : '.9'}*smoothstep(eDB*${MOBIEL ? '.12' : '.09'},eDB*${MOBIEL ? '1.' : '.85'},d);ek=(1.-smoothstep(eDB*.6,eDB,d))*smoothstep(0.,.12,f-iV.w/255.);}else{float f=iV.y<2.5?eLo.y/(1.+pow(eaf/1.9,3.)):eLo.x/(1.+pow(eaf/eKr.z,2.4));ek=smoothstep(0.,1.,(f-iV.w/255.)/(.06+.25*f))*(iV.y<2.5?1.-smoothstep(3.1,4.6,eaf):1.-smoothstep(eKr.x*.62,eKr.x,eaf));}} // krimpen in plaats van verdwijnen
ek*=smoothstep(.115,.36,eaf);vec3 transformed=iP+(ed*(position.x*iM.x)+eo*(position.y*iM.y))*(1e-4*ek);if(iV.y<3.5)transformed.x+=uv.y*uv.y*iM.y*mix(1.85e-6,3e-6,eOp)*ek*(sin(eTijd*1.7+iP.x*.9+iP.z*.7)+.5*sin(eTijd*3.9+iP.x*4.));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
// RE_Direct_Blad
varying vec2 vU;varying vec3 vTan,vKl;flat varying float vOp;uniform sampler2D eBA,eBB;float eHol;`).replace('#include <map_fragment>', '{vec4 t=texture2D(eBA,vU);diffuseColor=vec4(t.rgb*vKl,clamp((t.a-.42)/max(fwidth(t.a),.02)+.5,0.,1.));}').replace('#include <color_fragment>', '')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;{vec4 q=texture2D(eBB,vU);vec2 d=(q.xy*2.-1.004)*mix(.95,.4,vOp);vec3 t=normalize(vTan-normal*dot(vTan,normal));normal=normalize(normal+t*d.x+cross(normal,t)*d.y);eHol=q.a;}')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.5,.3,vOp);material.specularF90=mix(.35,.2,vOp);')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=mix(.52,1.,eHol)*mix(1.71,1.,vOp);
#ifdef LU_LICHT
  reflectedLight.indirectDiffuse*=mix(inversesqrt(max(.16+.84*luZi,.1)),1.,vOp);
#endif
#if NUM_DIR_LIGHTS>0
  reflectedLight.directDiffuse+=(1.-vOp)*directLight.color*diffuseColor.rgb*vec3(.41,.452,.131)*max(0.,.36-dot(geometryNormal,directLight.direction)*.66)*eHol*.57;
#endif`); };
    z.customProgramCacheKey = () => 'erfdorp_blad';
    // ---------- korrels: elk steentje en kluitje een eigen veelvlakje
    const k = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0 }); k.name = 'erf_korrel';
    k.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iP;attribute vec4 iK,iM;uniform vec4 eKr;uniform vec3 eLo;varying vec3 vKl;varying float vHo;').replace('#include <beginnormal_vertex>', `
float ea=iK.a*6.2831853,ec=cos(ea),es=sin(ea);vec3 em=iM.xzy*1e-5,objectNormal=normalize(normal/em);objectNormal.xz=mat2(ec,es,-es,ec)*objectNormal.xz;`).replace('#include <begin_vertex>', `
float eaf=distance(iP,cameraPosition),ef=eLo.z/(1.+pow(eaf/eKr.w,2.6)),ek=smoothstep(0.,1.,(ef-iM.w/65535.)/(.06+.25*ef))*(1.-smoothstep(eKr.y*.6,eKr.y,eaf));vec3 transformed=position*em*(.5*ek);transformed.xz=mat2(ec,es,-es,ec)*transformed.xz;transformed+=iP;transformed.y-=(1.-ek)*em.y*.5;vKl=iK.rgb;vHo=position.y;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKl;varying float vHo;').replace('#include <map_fragment>', 'diffuseColor.rgb=vKl*(.88+.16*vHo);').replace('#include <color_fragment>', '')
        .replace('#include <aomap_fragment>', 'float eh=mix(.4,1.,smoothstep(-.7,.6,vHo));reflectedLight.indirectDiffuse*=eh;reflectedLight.directDiffuse*=mix(.7,1.,eh);reflectedLight.directSpecular*=.5;reflectedLight.indirectSpecular*=.5*eh;'); };
    k.customProgramCacheKey = () => 'erfdorp_korrel';
    return { g, w, z, k }; }

  // ============ 13. pagina: neerzetten
  let K = null, MAT = null, GROEP = null, D3 = null, klaarPlaat = 0, stilNr = -1, plekNr = 0, laatst = null, GEREED = false; const RIJ = [], BLOKKEN = new Map(), NABIJ = new Map(), teller = { blokken: 0, nabij: 0, kring: 0, fouten: [] };
  let masker, maskerJa; const MASKER = new Promise(r => { maskerJa = r; }); setTimeout(() => maskerJa(null), 45000); // komt het masker niet, dan blijft de oude tuinlaag heel
  const U = { eR: { value: null }, eA: { value: null }, eB: { value: null }, eVA: { value: null }, eVB: { value: null }, eWA: { value: null }, eWB: { value: null }, eBA: { value: null }, eBB: { value: null }, eVlek: { value: null }, eVk: { value: null }, eLA: { value: null }, eLB: { value: null }, eLC: { value: null }, eTG: { value: null }, eWM: { value: null }, eVak: { value: null }, eDB: { value: INST.DB }, eOog: { value: null }, eTijd: { value: 0 }, eKr: { value: null }, eLo: { value: null } };
  const tex = (d, w, h, lagen, srgb, vast_) => { const T = K.THREE, t = lagen > 1 ? new T.DataArrayTexture(d, w, h, lagen) : new T.DataTexture(d, w, h, T.RGBAFormat); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = vast_ ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = MOBIEL ? 4 : 8; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; }; return t; };
  const attr = (a, n, norm, inst) => inst ? new K.THREE.InstancedBufferAttribute(a, n, !!norm) : new K.THREE.BufferAttribute(a, n, !!norm);
  const zetIn = o => { o.matrixAutoUpdate = false; o.receiveShadow = true; o.userData.erfdorp = 1; K.THREE.Object3D.prototype.add.call(GROEP, o); return o; }, weg = o => { GROEP.remove(o); o.geometry.dispose(); };
  const bol = (g, b) => { g.boundingSphere = new K.THREE.Sphere(new K.THREE.Vector3(b[0], b[1], b[2]), b[3] + .3); };
  function net(d, mat, naam) { const T = K.THREE, g = new T.BufferGeometry(); g.setAttribute('position', attr(d.P, 3)); g.setAttribute('normal', attr(d.N, 4, true)); g.setAttribute('aP', attr(d.U, 2)); g.setAttribute('aS', attr(d.S, 4)); if (d.M) g.setAttribute('aM', attr(d.M, 2)); g.setAttribute('aK', attr(d.C, 4, true)); g.setIndex(new T.BufferAttribute(d.I, 1)); bol(g, d.bol); const m = new T.Mesh(g, mat); m.name = 'erfdorp_' + naam; return zetIn(m); }
  function kaartjes(d, cap, naam) { // cap = vaste ruimte (kring) of 0
    const T = K.THREE, g = new T.InstancedBufferGeometry(), N = cap || d.n, ruim = (a, m) => { if (!cap) return a; const r = new a.constructor(cap * m); r.set(a); return r; }; g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new T.InstancedInterleavedBuffer(ruim(d.D, 8), 8);
    g.setAttribute('iP', attr(ruim(d.P, 3), 3, 0, 1)); g.setAttribute('iO', new T.InterleavedBufferAttribute(o, 4, 0, true)); g.setAttribute('iD', new T.InterleavedBufferAttribute(o, 4, 4, true)); g.setAttribute('iM', attr(ruim(d.M, 2), 2, 0, 1)); g.setAttribute('iK', attr(ruim(d.C, 4), 4, 1, 1)); g.setAttribute('iV', attr(ruim(d.V, 4), 4, 0, 1)); g.instanceCount = d.n; const m = new T.Mesh(g, MAT.z); m.name = 'erfdorp_' + naam;
    if (cap) { m.frustumCulled = false; for (const n of ['iP', 'iM', 'iK', 'iV']) g.attributes[n].setUsage(T.DynamicDrawUsage); o.setUsage(T.DynamicDrawUsage); } else { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const P = d.P; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } bol(g, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2]); }
    return zetIn(m); }
  const vulBij = (a, d, m) => { a.array.set(d); a.clearUpdateRanges(); a.addUpdateRange(0, d.length); a.needsUpdate = true; };
  // HOKKEN: elk blok hangt in een eigen groep die uitgaat als de doos eromheen buiten beeld valt of (telefoon) verder weg is dan er nu ruimte voor is. Een doos past veel krapper dan de bol waar three.js mee rekent: minder aanroepen
  const HOKKEN = []; function inHok(m, P, plat) { const T = K.THREE, b = new T.Box3(), g = new T.Group(); for (let i = 0; i < P.length; i += 3) b.expandByPoint(TV.set(P[i], P[i + 1], P[i + 2])); b.expandByScalar(.4); g.matrixAutoUpdate = false; g.name = 'erfdorp_hok'; GROEP.remove(m); T.Object3D.prototype.add.call(g, m); T.Object3D.prototype.add.call(GROEP, g); const h = { g, m, b, plat }; HOKKEN.push(h); return h; }
  function strook(h, d) { // zie STROKEN in de draad: kiest per beeld de richting die het minste tekent; de schaduw krijgt zijn eigen stuk
    if (!d.J) return; const T = K.THREE, g = h.m.geometry, ix = [g.index, new T.BufferAttribute(d.J, 1)], S = [d.sx, d.sz], TB = new T.Box3(), heel = [0, 0, d.J.length]; h.beeld = heel;
    const kies = f => { let best = null; for (let r = 0; r < 2; r++) { const s = S[r]; let a = -1, e = 0; for (let i = 0; i < s.length; i += 4) { TB.copy(h.b); if (r) { TB.min.z = s[i + 2]; TB.max.z = s[i + 3]; } else { TB.min.x = s[i + 2]; TB.max.x = s[i + 3]; } if (s[i + 1] > s[i] && f(TB)) { if (a < 0) a = s[i]; e = s[i + 1]; } } const n = a < 0 ? 0 : e - a; if (!best || n < best[2]) best = [r, Math.max(0, a), n]; } return best; };
    const zet = r => { g.index = ix[r[0]]; g.setDrawRange(r[1], r[2]); }; h.kies = kies; h.m.onBeforeRender = (R, S, cam) => zet(cam === HCAM ? h.beeld : heel); h.m.onBeforeShadow = (R, o, cam, sc) => { const p = HCAM.position, m = Math.min(SCHAD, (sc.right || 300) * 1.42 + 8); zet(kies(b => buiten(b, p.x, p.y, p.z) < m)); }; } // elke schaduwkaart krijgt alleen de stroken die erin vallen
  let TV = null, FR = null, FM = null, HCAM = null, SCHAD = 1e9; const NIETS = [0, 0, 0]; const buiten = (b, x, y, z) => Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z), Math.max(0, y - b.max.y));
  function wissel(B) {
    if (!B.w || !B.st.length) return;
    const g = B.w.geometry, I = g.index.array;
    // In het eerste deel van dezelfde indexlijst blijven alle hagen en
    // struiken staan. Dan de zichtbare grove dingen, gevolgd door de
    // grove dingen die al door hun nabije model zijn vervangen.
    let kop = B.vast, staart = I.length;
    for (let i=0; i<B.st.length; i+=3) {
      const van = B.st[i+1]-B.vast, n = B.st[i+2];
      if (NABIJ.get(B.st[i])?.aan) {
        staart -= n;
        I.set(B.I0.subarray(van,van+n),staart);
      } else {
        I.set(B.I0.subarray(van,van+n),kop);
        kop += n;
      }
    }
    if (I.length > B.vast) {
      g.index.clearUpdateRanges();
      g.index.addUpdateRange(B.vast,I.length-B.vast);
      g.index.needsUpdate = true;
    }
    if (B.getoond === undefined) {
      // De zon ziet altijd het lichte, complete model. Voor de normale
      // camera wordt alleen het voorste stuk getekend. Geen extra net,
      // buffer of tekenaanroep nodig, ook niet achter de camera.
      B.w.onBeforeShadow = () => g.setDrawRange(0,I.length);
      B.w.onAfterShadow = B.w.onBeforeRender = () => g.setDrawRange(0,B.getoond);
    }
    B.getoond = kop;
    g.setDrawRange(0,kop);
  }
  const DOE = {
    plaat(m) { const N = { grond: ['eA', 'eB'], verband: ['eVA', 'eVB'], wand: ['eWA', 'eWB'], blad: ['eBA', 'eBB'], ruis: ['eR'] }[m.naam]; const i = m.deel || 0, n = N[i]; U[n].value = tex(i ? m.b : m.a, m.w, m.h, m.d, !i && m.naam !== 'ruis', m.naam === 'blad'); K.R?.initTexture?.(U[n].value); if (!i && N[1]) RIJ.unshift({ ...m, deel: 1 }); else if (++klaarPlaat === 5) GROEP.visible = true; return 1e9; }, // een doek per beeld
    blok(m) { const B = { vast: m.vast, st: m.st, g: null, w: null }; if (m.g) { B.g = net(m.g, MAT.g, 'grond'); K.zicht(B.g, INST.zichtG); strook(inHok(B.g, m.g.P, true), m.g); } if (m.w) { B.I0 = m.w.I.slice(m.vast); B.w = net(m.w, MAT.w, 'ver'); B.w.castShadow = true; K.zicht(B.w, INST.zichtW); strook(inHok(B.w, m.w.P, false), m.w); } for (let i = 0; i < m.st.length; i += 3) BLOKKEN.set(m.st[i], B); teller.blokken++; if (m.st.some((k, i) => i % 3 === 0 && NABIJ.has(k))) wissel(B); return (m.g ? m.g.P.byteLength * 3 : 0) + (m.w ? m.w.P.byteLength * 3 : 0); },
    nabij(m) { DOE.weg(m); const l = []; { const d = m.doos; l.b = new K.THREE.Box3(new K.THREE.Vector3(d[0] - CX - .6, -4, CY - d[3] - .6), new K.THREE.Vector3(d[2] - CX + .6, 14, CY - d[1] + .6)); } if (m.w) l.push(l.w = net(m.w, MAT.w, 'nabij')); if (m.z.n) { const q = kaartjes(m.z, 0, 'takjes'); l.push(q); l.z = [q, m.z.n]; } l.vlek = m.vl && [m.vx, m.vy]; l.k = m.k; if (m.vl) zetVlek(m.vl, m.vx, m.vy); NABIJ.set(m.k, l); teller.nabij = NABIJ.size; const B = BLOKKEN.get(m.k); if (B) wissel(B); return (m.w ? m.w.P.byteLength * 3 : 0) + m.z.n * 36; },
    weg(m) { const l = NABIJ.get(m.k); if (!l) return 0; l.forEach(weg); if (l.vlek) zetVlek(VL.leeg, ...l.vlek); NABIJ.delete(m.k); const B = BLOKKEN.get(m.k); if (B) wissel(B); return 1e4; },
    kring(m) { const T = K.THREE; if (!KR.z) KR.z = kaartjes(m.z, INST.NS + INST.NT + 64, 'kring'); else { const A = KR.z.geometry.attributes; vulBij(A.iP, m.z.P); vulBij(A.iO.data, m.z.D); vulBij(A.iM, m.z.M); vulBij(A.iK, m.z.C); vulBij(A.iV, m.z.V); } KR.z.geometry.instanceCount = m.z.n; KR.z.visible = m.z.n > 0;
      if (!KR.k) { const o = MOBIEL ? new T.OctahedronGeometry(1, 0) : new T.IcosahedronGeometry(1, 0), P = o.attributes.position, uniek = new Map(), V = [], I = []; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], sl = v.map(q => q.toFixed(3)).join(); if (!uniek.has(sl)) { uniek.set(sl, V.length / 3); V.push(...v); } I.push(uniek.get(sl)); } const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(V, 3)); g.setIndex(I); for (const [n, C, q, e] of [['iP', Float32Array, 3, 0], ['iK', Uint16Array, 4, 1], ['iM', Uint16Array, 4, 0]]) { const a = attr(new C(INST.NK * q), q, e, 1); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); } KR.k = new T.Mesh(g, MAT.k); KR.k.name = 'erfdorp_korrels'; KR.k.frustumCulled = false; zetIn(KR.k); }
      { const A = KR.k.geometry.attributes; vulBij(A.iP, m.k.P); vulBij(A.iK, m.k.C); vulBij(A.iM, m.k.M); KR.k.geometry.instanceCount = m.k.n; KR.k.visible = m.k.n > 0; } if (KR.eerst) U.eLo.value.set(...m.lo); KR.lo = m.lo; KR.eerst = false; teller.kring = m.z.n; teller.korrels = m.k.n; return m.z.n * 36 + m.k.n * 28; },
    bots(m) { if (m.d.length) K.bots(m.d); if (m.hagen.length) K.bots(m.hagen, true); return 0; }, begin(m) { K.schaduwVersie = (K.schaduwVersie || 0) + 1; teller.begin = m; return 0; }, stil(m) { stilNr = m.n; return 0; } };
  // vlekkenkaart: een vierkant van VN x VN tegels dat zich herhaalt; elke tegel heeft zijn vaste plek, dus de kaart schuift vanzelf mee
  const VN = MOBIEL ? 4 : 5, VS = (MOBIEL ? 6 : 10) * TEGEL, VL = { klaar: false, t: null, leeg: null };
  function maakVlek() { const T = K.THREE, n = VN * VS, d = new Uint8Array(n * n * 2); for (let i = 0; i < d.length; i += 2) d[i] = 255; VL.leeg = d.slice(0, VS * VS * 2); const t = VL.t = new T.DataTexture(d, n, n, T.RGFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; K.R.initTexture(t); U.eVlek.value = t; U.eVk.value.set(1 / (VN * TEGEL), 0, INST.DB * .6, INST.DB * .95); VL.klaar = true; }
  function zetVlek(d, x, y) { if (!d || !VL.klaar) return; const T = K.THREE, s = new T.DataTexture(d, VS, VS, T.RGFormat), m = v => ((Math.round((v + 1000) / TEGEL) % VN) + VN) % VN * VS; K.R.copyTextureToTexture(new T.Vector2(m(x), m(y)), s, VL.t); s.dispose(); }
  const KR = { z: null, k: null, lo: [0, 0, 0], eerst: true };
  const luister = d => e => { const m = e.data; if (m.t === 'masker') { masker = m; maskerJa(m); return; } if (m.t === 'fout') { teller.fouten.push(m.e); console.error('module erfdorp', m.e); maskerJa(null); return; } if (m.t === 'klaar') return; if (m.t === 'let') { if (teller.fouten.push(m.e) < 6) console.warn('erfdorp', m.e); return; } RIJ.push(m); };
  const draad = m => { const w = new Worker(MIJN); w.onmessage = luister(w); w.onerror = e => { console.error('module erfdorp, draad', e.message, e.lineno); maskerJa(null); }; w.postMessage(m); return w; };
  draad({ t: 'verf', mobiel: MOBIEL, pad: PAD }); const BOUW = draad({ t: 'bouw', mobiel: MOBIEL, pad: PAD, ...INST });

  let begonnen = false; function start(k) { if (begonnen) return; begonnen = true; K = k; const T = K.THREE, v4 = (a, b, c, d) => new T.Vector4(a, b, c, d); U.eOog.value = new T.Vector3();
    U.eLA.value = LG.map(l => v4(l.ruw, l.relief, l.bont, l.vlek)); U.eLB.value = LG.map(l => v4(l.mos, l.nat, ...(l.vel || [1, 1]))); U.eLC.value = LG.map(l => v4(...l.voegK, 1)); U.eTG.value = VERF_.map(([l, nr]) => { const [L, W] = LG[l].cel, n = Math.max(1, Math.round(L / W)), [a, b] = PERIODE(nr, L, W, n); return new T.Vector2(nr === 3 ? a / W : a / L, nr === 4 ? b / L : b / W); }); U.eWM.value = WL.map((n, i) => n === 'hout' ? v4(1, 1, 1.05, .9) : n === 'steen' ? v4(.88, .84, 1.1, 1) : v4(WM[i], WM[i], i < 6 ? 1.2 : n === 'verf' ? .8 : 1.3, i < 6 ? 1 : .9)); U.eVak.value = VK.map(q => v4(...q)); U.eKr.value = v4(INST.RR, INST.RK, MOBIEL ? 1.6 : 2.6, MOBIEL ? 1.1 : 1.7); U.eLo.value = new T.Vector3(); 
    { const t = new T.DataTexture(new Uint8Array([255, 0, 0, 0]), 1, 1, T.RGBAFormat); t.needsUpdate = true; U.eVlek.value = t; U.eVk.value = v4(1, 1, 0, .001); }
    MAT = materialen(T, U); GROEP = new T.Group(); GROEP.name = 'erfdorp'; GROEP.matrixAutoUpdate = false; GROEP.visible = false; T.Object3D.prototype.add.call(K.scene, GROEP);
    { const l = []; for (const p of K.panden || []) { const f = p[8]; if (f) for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; l.push(f[i], f[i + 1], f[j], f[j + 1]); } } const d = Float32Array.from(l); BOUW.postMessage({ t: 'muren', d }, [d.buffer]); }
    { const n = 3, g = new T.InstancedBufferGeometry(), nul = (naam, C, q, e, inst) => g.setAttribute(naam, attr(new C(n * q), q, e, inst)); nul('position', Float32Array, 3); nul('normal', Int8Array, 4, 1); nul('uv', Float32Array, 2); nul('aP', Float32Array, 2); nul('aM', Uint16Array, 2); nul('aS', Uint8Array, 4); nul('aK', Uint16Array, 4, 1); nul('iP', Float32Array, 3, 0, 1); nul('iO', Int8Array, 4, 1, 1); nul('iD', Int8Array, 4, 1, 1); nul('iM', Uint16Array, 4, 0, 1); nul('iK', Uint16Array, 4, 1, 1); nul('iV', Uint8Array, 4, 0, 1); g.setIndex([0, 1, 2]); g.instanceCount = 1;
      const warm = Object.values(MAT).map(m => { const q = new T.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.name = 'erfdorp_warm'; T.Object3D.prototype.add.call(K.scene, q); return q; }); let k = 0; const f = () => { if (++k < 90) return; const i = K.opFrame.indexOf(f); if (i >= 0) warm.forEach(q => { q.visible = false; }); }; K.opFrame.push(f); }
    K.erfDorp = { teller, stil: () => klaarPlaat === 5 && !RIJ.length && stilNr >= plekNr && plekNr > 0, groep: GROEP, U, masker: () => masker }; K.erfWat = (x, y) => { if (!masker) return 0; const i = Math.floor((x - masker.x0) / masker.s), j = Math.floor((y - masker.y0) / masker.s); return i < 0 || j < 0 || i >= masker.nx || j >= masker.ny ? 0 : masker.d[j * masker.nx + i] & 3; }; // 0 = niet van mij, 2 = gazon, 1 en 3 = verharding, grind of border
    TV = new T.Vector3(); FR = new T.Frustum(); FM = new T.Matrix4();
    // telefoon: nadert het hele beeld de grens (1,2 miljoen driehoeken, 450 aanroepen), dan wijkt eerst wat ver weg ligt en dan de losse blaadjes, vloeiend terug; de band is breder dan wat dat scheelt, dus het pendelt niet
    const LT = []; let krap = 0, DBnu = INST.DB, zG = INST.zichtG, zW = INST.zichtW, zS = MOBIEL ? 128 : 220;
    const regel = dt => { const i = K.R.info.render, t = i.triangles, c = i.calls; if (c < 40) return; if (t > 1.15e6 || c > 428) krap = Math.min(1, krap + dt * 1.6); else if (t < 1.08e6 && c < 404) krap = Math.max(0, krap - dt * .12); teller.krap = krap; const v1 = klem(krap * 2, 0, 1), v2 = klem(krap * 1.6 - .6, 0, 1); zG = meng(INST.zichtG, 96, v1); zW = meng(INST.zichtW, 170, v1); zS = meng(128, 104, v1); DBnu = INST.DB * (1 - .55 * v2); U.eDB.value = DBnu; const v = U.eVk.value; if (v.w > 1) { v.z = DBnu * .6; v.w = DBnu * .95; } };
    const deelVan = d => { const a = MOBIEL ? .12 : .09, t = klem((d / U.eDB.value - a) / ((MOBIEL ? 1 : .85) - a), 0, 1); return klem(1.16 - (MOBIEL ? .98 : .9) * t * t * (3 - 2 * t), 0, 1); };
    K.opFrame.push((dt, S, cam) => { U.eTijd.value += Math.min(.1, dt || 0); if (MOBIEL) regel(Math.min(.1, dt || 0)); if (!VL.klaar) maakVlek(); let ruim = teller.blokken < 40 ? 6e6 : MOBIEL ? 5e5 : 1.6e6; while (RIJ.length && ruim > 0) { const m = RIJ.shift(), t = performance.now(); ruim -= DOE[m.t](m); const d = performance.now() - t; if (d > (teller.zwaarst || 0)) { teller.zwaarst = d; teller.zwaarstWat = m.t; } if (d > 25 && (teller.traag ||= []).length < 9) teller.traag.push(m.t + (m.n || '') + ' ' + Math.round(d)); teller.laatst = m.t; teller.stap = (teller.stap || 0) + 1; }
      const lo = U.eLo.value; lo.x += (KR.lo[0] - lo.x) * Math.min(1, dt * 6); lo.y += (KR.lo[1] - lo.y) * Math.min(1, dt * 6); lo.z += (KR.lo[2] - lo.z) * Math.min(1, dt * 6);
      HCAM = cam; const q = cam.position, x = q.x + CX, y = CY - q.z, F = Math.min(1, 1.6 / cam.projectionMatrix.elements[5]) ** 1.5; cam.updateMatrixWorld(); FR.setFromProjectionMatrix(FM.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix));
      const hf = MOBIEL ? 1 + Math.min(.4, Math.max(0, q.y - 8) / 60) : 1; SCHAD = zS * hf; for (const h of HOKKEN) { const af = buiten(h.b, q.x, q.y, q.z) / hf; if (h.plat) { h.g.visible = af < zG && FR.intersectsBox(h.b); if (h.g.visible && h.kies) { h.beeld = h.kies(b => buiten(b, q.x, q.y, q.z) / hf < zG && FR.intersectsBox(b)); h.g.visible = h.beeld[2] > 0; } } else { const s = af < zS, z = af < zW && FR.intersectsBox(h.b); h.g.visible = z || s; if (h.kies) h.beeld = z ? h.kies(b => buiten(b, q.x, q.y, q.z) / hf < zW && FR.intersectsBox(b)) : NIETS; if (h.m.castShadow !== s) h.m.castShadow = s; } } // wat staat blijft aan als het achter je ligt: het werpt schaduw
      // bij snelheid reikt het fijne werk verder vooruit (K.rijZicht, wereld.js)
      const voor = K.rijZicht || { x: 0, z: 0, v: 0 }, mx = q.x + voor.x, mz = q.z + voor.z, DBr = DBnu + (MOBIEL ? 0 : .7 * Math.hypot(voor.x, voor.z)); U.eOog.value.set(mx, q.y, mz); U.eDB.value = DBr;
      LT.length = 0; for (const l of NABIJ.values()) { l.ab = buiten(l.b, mx, Math.max(0, q.y - 8) + l.b.max.y, mz) * F; l.af = FR.intersectsBox(l.b) ? l.ab : 1e9; LT.push(l); } LT.sort((a, b) => a.af - b.af); let nw = krap > .6 ? 2 : 99, nz = krap > .6 ? 4 : 99; // in een vol beeld op de telefoon alleen de dichtstbijzijnde tegels; de kern van wat verder staat zit in de laag 'ver', dus er valt niets weg
      for (const l of LT) { const zien = l.af < DBr; let aan = l.ab < DBr; if (l.w) { l.w.visible = zien && nw-- > 0; if (zien && !l.w.visible) aan = false; } if (aan !== l.aan) { l.aan = aan; const B = BLOKKEN.get(l.k); if (B) wissel(B); } /* de grove schutting gaat pas weg als de fijne te zien is */ if (l.z) { const [m, n] = l.z; m.geometry.instanceCount = Math.ceil(n * deelVan(l.af)); m.visible = zien && m.geometry.instanceCount > 12 && nz-- > 0; } } // zelfde som als in de shader
      if (!laatst || Math.hypot(x - laatst[0], y - laatst[1]) > .7 || Math.abs(q.y - laatst[2]) > .7 || laatst[3] && voor.v < 20) { const h = K.hoogte(x, y), snel = voor.v > 22; laatst = [x, y, q.y, snel]; /* boven 80 km/u geen sprietjeskring: die draad heeft dan de tegels vooruit te doen */ BOUW.postMessage({ t: 'plek', x, y, z: q.y, sx: voor.x, sy: -voor.z, db: DBr, n: ++plekNr, kring: !snel && q.y - (h ?? 0) < 7 }); } }); }

  // ============ 14. WISSEN: wat hier getekend wordt, verdwijnt uit de oude lagen. Masker: laagste twee bits 0 niet van mij, 1 mijn grond, 2 mijn gazon, 3 border waar de oude planten mogen blijven; dan 4 hagen en planten, 8 scheiding
  const bit = (x, y) => { const i = Math.floor((x - masker.x0) / masker.s), j = Math.floor((y - masker.y0) / masker.s); return i < 0 || j < 0 || i >= masker.nx || j >= masker.ny ? 0 : masker.d[j * masker.nx + i]; }, heeft = (x, y, b, r = 0) => { if (bit(x, y) & b) return true; if (r) for (let k = 0; k < 8; k++) if (bit(x + Math.cos(k * .785) * r, y + Math.sin(k * .785) * r) & b) return true; return false; };
  function wisHeg(r) { // haag op stukken knippen: alleen wat buiten mijn erven ligt blijft
    const p = r[1], P = []; for (let i = 0; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(L / .5)); for (let k = 0; k < n; k++) P.push([p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n, k === 0]); } P.push([p[p.length - 2], p[p.length - 1], true]); const M = P.map(q => heeft(q[0], q[1], 4, .6)); if (!M.includes(true)) return [r]; if (!M.includes(false)) return [];
    const uit = []; let run = []; const klaar = () => { let L = 0; for (let i = 1; i < run.length; i++) L += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]); if (L > 1.2) { const c = r.slice(); c[1] = run.filter((q, i) => q[2] || !i || i === run.length - 1).flatMap(q => [q[0], q[1]]); uit.push(c); } run = []; }; P.forEach((q, i) => { if (M[i]) klaar(); else run.push(q); }); klaar(); return uit; }
  const VEEL = {}, telWeg = (n, a, b) => { VEEL[n] = (VEEL[n] || 0) + a - b; teller.gewist = VEEL; };
  const WIS = {
    groen(D) { const uit = D.slice(), sl = (x, y) => Math.round(x * 20) + ',' + Math.round(y * 20), oud = new Set(); for (let i = 0; i < masker.oudboom.length; i += 2) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) oud.add(Math.round(masker.oudboom[i] / 5) + a + ',' + (Math.round(masker.oudboom[i + 1] / 5) + b)); if (D[0]) { const l = []; for (const r of D[0]) { if (r[0] === 'heg') l.push(...wisHeg(r)); else if (r[0] === 'struik') { if (!heeft(r[1], r[2], 4)) l.push(r); } else if (r[0] === 'boom') { if (!oud.has(sl(r[1], r[2]))) l.push(r); else teller.oudeBomenWeg = (teller.oudeBomenWeg || 0) + 1; } else if (r[0] === 'vlakgroen') { const p = r[1]; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } if (!heeft(x * 2 / p.length, y * 2 / p.length, 4)) l.push(r); } else l.push(r); } telWeg('groen', D[0].length, l.length); for (const b of masker.bomen) l.push(b); teller.bomen = masker.bomen.length; uit[0] = l; }
      if (D[1]) { const HARD = /^(buxus|struik|conifeer|struik_bloei|bodembedekker)$/; uit[1] = D[1].filter(r => {
      if (r[0] === 'palm_pot' && r[1] === 861.55 && r[2] === 737.05) return false;
      const b = bit(r[1], r[2]); if ((!(b & 3) || (b & 3) === 3) && !(b & 4 && HARD.test(r[0]))) return true; const h = r[3] === null || r[3] === undefined ? null : K.hoogte?.(r[1], r[2]); return h !== null && h !== undefined && r[3] > h + .18; }); /* wat in een pot of bak van module tuin staat blijft */ telWeg('planten', D[1].length, uit[1].length); for (const b of masker.bloemen) uit[1].push(b); teller.bloemen = masker.bloemen.length; } uit[5] = tuinHek(D[5]); return uit; },
    tuin(D) { const uit = D.slice(); uit[0] = tuinHek(D[0], true); return uit; } };
  const vanB64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Int32Array(a.buffer); }, naarB64 = I => { const a = new Uint8Array(I.buffer, I.byteOffset, I.byteLength); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
  function tuinHek(T, ook) { // hekrijen: 8 = bandje, 10 en 11 = buxusrand en klimop, de rest is een schutting of hek
    if (!T) return T;
    const weg=[], eerste=new Map();
    for(const rij of masker.wishek||[]){
      const x=rij[1];
      if(!eerste.has(x))eerste.set(x,[]);
      eerste.get(x).push(rij);
    }
    return T.map(d => {
      if (d.naam === 'ding') {
        const a = vanB64(d.d), n = d.b;
        for (let i=0; i<a.length; i+=n) {
          if (a[i] !== 13 || a[i+1] !== 86155 || a[i+2] !== 73705) continue;
          const rest = new Int32Array(a.length - n);
          rest.set(a.subarray(0,i));
          rest.set(a.subarray(i+n),i);
          return {...d, d:naarB64(rest)};
        }
        return d;
      }

      if(d.naam!=='hek')return d;
      const A=vanB64(d.d),n=d.b,uit=[];
      for(let i=0;i<A.length;i+=n){
        const t=A[i],x0=A[i+1]/100,y0=A[i+2]/100,x1=A[i+4]/100,y1=A[i+5]/100;
        const x=(x0+x1)/2,y=(y0+y1)/2,b=t===8?3:t===10||t===11?4:8;
        const lijst=eerste.get(A[i+1]);
        const vervalt=lijst?.some(r=>r[0]===t&&r[2]===A[i+2]&&r[3]===A[i+4]&&r[4]===A[i+5]);
        if(vervalt || heeft(x,y,b,b===3 ? .3 : .5))weg.push([x0,y0,x1,y1]);
        else for(let k=0;k<n;k++)uit.push(A[i+k]);
      }
      if(ook)telWeg('hekken',A.length/n,uit.length/n);
      return {...d,d:naarB64(Int32Array.from(uit))};
    }).map(d => { if (d.naam !== 'bots' || !weg.length) return d;
      const V = new Map(), k = (x, y) => Math.floor(x / 4) * 5000 + Math.floor(y / 4); for (const q of weg) { const L = Math.hypot(q[2] - q[0], q[3] - q[1]), n = Math.ceil(L / 2); for (let i = 0; i <= n; i++) { const s = k(q[0] + (q[2] - q[0]) * i / Math.max(1, n), q[1] + (q[3] - q[1]) * i / Math.max(1, n)); let l = V.get(s); if (!l) V.set(s, l = []); if (l[l.length - 1] !== q) l.push(q); } } const op = (x, y, q) => { const ux = q[2] - q[0], uy = q[3] - q[1], t = klem(((x - q[0]) * ux + (y - q[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1); return Math.hypot(x - q[0] - ux * t, y - q[1] - uy * t) < .16; };
      const A = vanB64(d.d), uit = []; for (let i = 0; i < A.length; i += 4) { const a = A[i] / 100, b = A[i + 1] / 100, c = A[i + 2] / 100, e = A[i + 3] / 100, l = V.get(k((a + c) / 2, (b + e) / 2)); if (l && l.some(q => op(a, b, q) && op(c, e, q))) continue; uit.push(A[i], A[i + 1], A[i + 2], A[i + 3]); } return { ...d, d: naarB64(Int32Array.from(uit)) }; }); }

  { const duw = MODS.push; MODS.push = function (...l) { for (const m of l) { if (m.naam === 'erfdorp') continue; const bouw = m.bouw; m.bouw = async function (k, d) { start(k); if (WIS[m.naam]) { await MASKER; if (masker) try { d = WIS[m.naam](d); } catch (e) { console.error('module erfdorp, wissen', e); } } return bouw.call(m, k, d); }; } return duw.apply(this, l); };
    for (const m of MODS) if (WIS[m.naam]) console.error('module erfdorp moet voor ' + m.naam + ' geladen worden'); }
  MODS.push({ naam: 'erfdorp', data: [], bouw: async k => { start(k); } });
})();
