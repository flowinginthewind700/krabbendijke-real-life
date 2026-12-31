// Alle materialen worden hier getekend, met een reliëfkaart (normal map) erbij. De pagina laadt geen textuurbestanden.
'use strict';
const TEX = {};
function maakTexturen() { // na het laden van het lettertype aanroepen
  let zaad = 4413;
  const R = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  const meng = (a, b) => { let h = Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return (((h ^ h >>> 16) >>> 0) % 2147483645) + 1; };
  const doek = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
  const grijs = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`, rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
  const naar = (c, herhaal = true, srgb = true) => { const t = new THREE.CanvasTexture(c); if (herhaal) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const spikkel = (g, w, h, n, lo, hi, a, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = grijs(lo + R() * (hi - lo), a); g.fillRect(R() * w, R() * h, s, s); } };
  const relief = (c, kracht) => { // hoogtekaart -> normal map
    const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, o = new ImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * kracht, dy = (H(x, y + 1) - H(x, y - 1)) * kracht, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; o.data[i] = (dx / l * .5 + .5) * 255; o.data[i + 1] = (dy / l * .5 + .5) * 255; o.data[i + 2] = (1 / l * .5 + .5) * 255; o.data[i + 3] = 255; }
    return naar(doek(w, h, g => g.putImageData(o, 0, 0)), true, false);
  };
  const paar = (naam, w, h, kracht, f) => { let hc; const kc = doek(w, h, g => { hc = doek(w, h, q => { q.fillStyle = '#808080'; q.fillRect(0, 0, w, h); f(g, q, w, h); }); }); TEX[naam] = naar(kc); TEX[naam + 'N'] = relief(hc, kracht); };

  TEX.hulp = { doek, paar, naar, relief, spikkel, R, meng }; // gereedschap voor eigen texturen in de modules

  {

  // ===================================================================================
  // TEXTUURMOTOR. Elke soort wordt per pixel berekend: kleur (CR, CG, CB, 0-255) en hoogte (H, 0-1).
  // Uit de hoogte volgt het relief in meters. Alle maten staan in 1024-sten van de tegel, ook als het doek kleiner is
  // (telefoon). TEX.naam = kleur, TEX.naamN = relief met in alfa de hoogte (128 = diepste voeg, 255 = bovenkant).
  // userData van beide: gem = gemiddelde kleur (lineair rgb), rooster = [ax, ay, bx, by] verschuivingen (deel van de tegel)
  // waarbij de voegen op elkaar blijven passen; daarmee haalt materialen.js de herhaling eruit (TEX.hulp.GLSL).
  // vorm = [1 stenen | 2 staande delen | 3 liggende delen | 4 keperverband, aantal breed, aantal hoog, verspringing per laag]: materialen.js
  // geeft daarmee elke steen op elke plek in het dorp een willekeurige andere steen uit de tegel.
  // Soorten worden pas getekend als iemand ze voor het eerst opvraagt.
  // ===================================================================================
  const TELEFOON = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
  let S = 0, s = 1, m = 0, H, CR, CG, CB, vat = null, vatWeg = 0;
  const klem = (v, a, b) => v < a ? a : v > b ? b : v, trap = (a, b, v) => { v = (v - a) / (b - a); return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v); };
  // ---- naadloze ruis, 512 x 512 (periode 512)
  const RW = new Float32Array(262144), RF = new Float32Array(262144); // wit, en fijne korrel
  for (let i = 0; i < 262144; i++) RW[i] = R();
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const a = (y << 9), b = ((y + 1) & 511) << 9, c = ((y + 511) & 511) << 9, r = (x + 1) & 511, l = (x + 511) & 511; RF[a + x] = klem((RW[a + x] * 2 + RW[a + r] + RW[a + l] + RW[b + x] + RW[c + x] - 3) * .42 + .5, 0, 1); }
  const wolken = (...lagen) => { // [cellen, sterkte] per laag
    const u = new Float32Array(262144); let som = 0; for (const [f, a] of lagen) som += a;
    for (const [f, a] of lagen) {
      const r = new Float32Array(f * f), A = a / som, rijA = new Float32Array(512), rijB = new Float32Array(512); for (let i = 0; i < r.length; i++) r[i] = R();
      const vulRij = (doel, j) => { j = (j % f) * f; for (let x = 0; x < 512; x++) { const p = x / 512 * f, i = p | 0; let t = p - i; t = t * t * (3 - 2 * t); doel[x] = r[j + i] * (1 - t) + r[j + (i + 1) % f] * t; } };
      let oud = -1; for (let y = 0; y < 512; y++) { const p = y / 512 * f, j = p | 0; let t = p - j; t = t * t * (3 - 2 * t); if (j !== oud) { vulRij(rijA, j); vulRij(rijB, j + 1); oud = j; } for (let x = 0; x < 512; x++) u[(y << 9) + x] += A * (rijA[x] * (1 - t) + rijB[x] * t); }
    }
    let lo = 1, hi = 0; for (let i = 0; i < u.length; i += 7) { if (u[i] < lo) lo = u[i]; if (u[i] > hi) hi = u[i]; } for (let i = 0; i < u.length; i++) u[i] = klem((u[i] - lo) / (hi - lo), 0, 1); return u;
  };
  const RA = wolken([6, 1], [12, .7], [24, .45], [48, .3]), RB = wolken([28, 1], [56, .7], [112, .5]); // grof en midden
  const q = (F, x, y) => F[((y & 511) << 9) | (x & 511)], rek = (F, x, y, n) => { const j = Math.floor(y / n), t = y / n - j, g = t * t * (3 - 2 * t); return q(F, x, j) * (1 - g) + q(F, x, j + 1) * g; }; // rek = uitgerekt langs y
  // ---- doek klaarzetten en afmaken
  const vul = f => { // f(X, Y, i) zet kleur en hoogte van elke pixel
    for (let j = 0, i = 0; j < S; j++) for (let k = 0; k < S; k++, i++) f((k * s) | 0, (j * s) | 0, i); };
  const zet = (i, r, g, b, h) => { CR[i] = r; CG[i] = g; CB[i] = b; H[i] = h; };
  const maal = (i, f) => { CR[i] *= f; CG[i] *= f; CB[i] *= f; }, naarKleur = (i, r, g, b, t) => { CR[i] += (r - CR[i]) * t; CG[i] += (g - CG[i]) * t; CB[i] += (b - CB[i]) * t; };
  // afgerond blok met rafelige rand; f(i, d = afstand tot de rand, u, v = plek in het blok, X, Y)
  const blokje = (x0, y0, W, Hh, rond, ruw, f) => {
    const a = Math.floor(x0 / s), b = Math.ceil((x0 + W) / s), c = Math.floor(y0 / s), e = Math.ceil((y0 + Hh) / s);
    for (let j = c; j <= e; j++) { const Y = (j + .5) * s, ry = Math.min(Y - y0, y0 + Hh - Y); if (ry <= 0) continue; const o = (j & m) * S; for (let k = a; k <= b; k++) { const X = (k + .5) * s, rx = Math.min(X - x0, x0 + W - X); if (rx <= 0) continue;
      let d = rx < rond && ry < rond ? rond - Math.hypot(rond - rx, rond - ry) : Math.min(rx, ry); d -= ruw * q(RB, X | 0, Y | 0); if (d > 0) f(o + (k & m), d, X - x0, Y - y0, X | 0, Y | 0); } }
  };
  // losse korrel, blad of snipper die op de rest ligt (dieptetoets op H). vorm 0 = bol, 1 = plat rechthoekig, 2 = blad met nerf, 3 = hoekige steen
  const stempel = (cx, cy, rx, ry, hoek, z, bol, r, g, b, vorm = 0, scheef = 0) => {
    const c = Math.cos(hoek), n = Math.sin(hoek), Rm = (vorm === 1 || vorm === 3 ? 1.3 : 1) * Math.max(rx, ry), a0 = Math.ceil((cx - Rm) / s), a1 = Math.floor((cx + Rm) / s), b0 = Math.ceil((cy - Rm) / s), b1 = Math.floor((cy + Rm) / s), h1 = vorm === 3 ? .35 + R() * .4 : 0, h2 = vorm === 3 ? R() * .6 - .3 : 0;
    for (let j = b0; j <= b1; j++) { const o = (j & m) * S, dy = j * s - cy; for (let k = a0; k <= a1; k++) {
      const dx = k * s - cx, u = (dx * c + dy * n) / rx, v = (dy * c - dx * n) / ry; let d, h, l;
      if (vorm === 1) { d = Math.max(Math.abs(u), Math.abs(v)); if (d >= 1) continue; h = z + scheef * u; l = d > .8 ? .82 : .94 + .1 * Math.sin(v * 9 + u); }
      else if (vorm === 3) { d = Math.max(Math.abs(u), Math.abs(v), Math.abs(u * .75 + v * .72), Math.abs(u * .72 - v * .8)); if (d >= 1) continue; const t = Math.min(1 - d, .3 + .25 * u * h1, .34 + .3 * v * h2) / .34; h = z + bol * t; l = .62 + .4 * t + .12 * (u * h2 - v * h1); }
      else { d = u * u + v * v; if (d >= 1) continue; const t = Math.sqrt(1 - d); h = z + bol * t + scheef * (u + v) * .5; l = vorm === 2 ? (Math.abs(v) < .13 ? 1.14 : .8 + .24 * t + scheef * v * 1.4) : .62 + .42 * t; }
      const i = o + (k & m); if (h > H[i]) { H[i] = h; CR[i] = r * l; CG[i] = g * l; CB[i] = b * l; }
    } }
  };
  // grasspriet: van donkere voet naar lichte punt
  const spriet = (x, y, hoek, lang, krom, breed, z0, z1, r, g, b) => {
    const n = Math.max(2, Math.ceil(lang / s)), st = lang / n; for (let k = 0; k <= n; k++) { const t = k / n, l = .52 + .55 * t, z = z0 + (z1 - z0) * t, dik = Math.max(1, Math.round(breed * (1 - t * .7) / s)); x += Math.cos(hoek) * st; y += Math.sin(hoek) * st; hoek += krom / n;
      for (let e = 0; e < dik; e++) { const i = ((Math.round(y / s) & m) * S) + ((Math.round(x / s) + e) & m); if (z > H[i]) { H[i] = z; const w = l * (e ? .86 : 1); CR[i] = r * w; CG[i] = g * w; CB[i] = b * w; } } }
  };
  // holtes donkerder, uitstekende delen iets lichter (straal in 1024-sten)
  const holte = (kracht, straal, licht = .25) => {
    const N = S * S, a = new Float32Array(N), b = new Float32Array(N), r = Math.max(1, Math.round(straal / s)), n = 1 / (2 * r + 1);
    for (let j = 0; j < S; j++) { const o = j * S; let t = 0; for (let k = -r; k <= r; k++) t += H[o + (k & m)]; for (let k = 0; k < S; k++) { a[o + k] = t * n; t += H[o + ((k + r + 1) & m)] - H[o + ((k - r) & m)]; } }
    const kol = new Float32Array(S); for (let j = -r; j <= r; j++) { const o = (j & m) * S; for (let k = 0; k < S; k++) kol[k] += a[o + k]; }
    for (let j = 0; j < S; j++) { const o = j * S, p = ((j + r + 1) & m) * S, l = ((j - r) & m) * S; for (let k = 0; k < S; k++) { b[o + k] = kol[k] * n; kol[k] += a[p + k] - a[l + k]; } }
    for (let i = 0; i < N; i++) { const d = b[i] - H[i]; maal(i, d > 0 ? Math.max(.3, 1 - kracht * d) : 1 - kracht * licht * d); }
  };
  // maat = tegel in meters, diepte = hoogteverschil in meters bij H 0..1, gem = gewenst gemiddelde (sRGB)
  const soort = (naam, { px = 1024, tel = 512, maat = 1, diepte = .01, gem = null, rooster = null, vorm = null }, f) => {
    const maak = () => {
      const oudZaad = zaad; zaad = 7; for (let i = 0; i < naam.length; i++) zaad = meng(zaad & 65535, naam.charCodeAt(i) + i * 131);
      S = TELEFOON ? Math.min(tel, px) : px; s = 1024 / S; m = S - 1; const N = S * S;
      if (!vat || vat[0].length < N) vat = [0, 0, 0, 0].map(() => new Float32Array(N)); [H, CR, CG, CB] = vat; H.fill(0, 0, N); clearTimeout(vatWeg); vatWeg = setTimeout(() => { vat = H = CR = CG = CB = null; }, 6000);
      f(); zaad = oudZaad;
      let r = 0, g = 0, b = 0; if (gem) { for (let i = 0; i < N; i++) { r += CR[i]; g += CG[i]; b += CB[i]; } r = gem[0] * N / r; g = gem[1] * N / g; b = gem[2] * N / b; } else r = g = b = 1;
      const k = new ImageData(S, S), d = k.data, n = new ImageData(S, S), e = n.data, D = diepte / (2 * maat / S); let lr = 0, lg = 0, lb = 0, t = 0;
      for (let y = 0, i = 0; y < S; y++) { const op = ((y - 1) & m) * S, neer = ((y + 1) & m) * S, hier = y * S; for (let x = 0; x < S; x++, i++) {
        const o = i * 4; d[o] = CR[i] * r; d[o + 1] = CG[i] * g; d[o + 2] = CB[i] * b; d[o + 3] = 255;
        const dx = (H[hier + ((x - 1) & m)] - H[hier + ((x + 1) & m)]) * D, dy = (H[neer + x] - H[op + x]) * D, l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1); e[o] = dx * l + 128; e[o + 1] = dy * l + 128; e[o + 2] = l + 128; e[o + 3] = 128 + 127 * klem(H[i], 0, 1);
        if (i % 23 === 0) { lr += Math.pow(d[o] / 255, 2.2); lg += Math.pow(d[o + 1] / 255, 2.2); lb += Math.pow(d[o + 2] / 255, 2.2); t++; } } }
      const T = naar(doek(S, S, c => c.putImageData(k, 0, 0))), Tn = naar(doek(S, S, c => c.putImageData(n, 0, 0)), true, false); T.userData = Tn.userData = { gem: [lr / t, lg / t, lb / t], rooster: rooster || [.381, .157, .213, .419], vorm, maat, diepte };
      for (const [x, y] of [[naam, T], [naam + 'N', Tn]]) Object.defineProperty(TEX, x, { value: y, writable: true, configurable: true, enumerable: true });
    };
    for (const x of ['', 'N']) Object.defineProperty(TEX, naam + x, { configurable: true, enumerable: true, get() { maak(); return TEX[naam + x]; }, set(v) { Object.defineProperty(TEX, naam + x, { value: v, writable: true, configurable: true, enumerable: true }); } });
  };
  const zelfde = (naam, van) => { for (const x of ['', 'N']) Object.defineProperty(TEX, naam + x, { configurable: true, enumerable: true, get() { return TEX[van + x]; }, set(v) { Object.defineProperty(TEX, naam + x, { value: v, writable: true, configurable: true, enumerable: true }); } }); };

  // ---------- METSELWERK. Waalformaat 210 x 50 mm, 8 stenen x 28 lagen = 1,76 x 1,75 m. Licht neutraal: kleur komt uit vertexkleuren.
  const mortel = (l, kl) => vul((X, Y, i) => { const f = q(RF, X, Y), a = q(RA, X >> 1, Y >> 1), b = q(RB, X, Y), v = l * (.86 + .1 * a + .1 * b + .16 * (f - .5)); zet(i, v, v * kl[0], v * kl[1], .2 + .1 * f + .14 * b); });
  const baksteen = (x, y, W, Hh, o = {}) => { // een handvormsteen
    const { rond = 3.5, ruw = 2.6, plooi = 1, oud = 0 } = o, t = R(), warm = (R() - .5) * .1, a = (R() * 512) | 0, b = (R() * 512) | 0, e = (R() * 512) | 0, basis = .74 + R() * .16, tx = (R() - .5) * .16, ty = (R() - .5) * .14, brand = R() < .26 ? .12 + R() * .26 : 0;
    const v = (t < .07 ? 176 : t < .18 ? 190 : t > .93 ? 232 : 204 + R() * 24) * (1 - oud * .06), kalk = R() < .16 ? .3 : .08;
    blokje(x, y, W, Hh, rond, ruw, (i, d, u, w, X, Y) => {
      const r = d < 5 ? d / 5 : 1, bol = r * (2 - r), n = q(RB, (X >> 1) + a, Y * 2 + b), f = q(RF, X + a, Y + e), g = q(RA, X + e, Y + a);
      const plooien = n < .36 ? (.36 - n) * 1.6 * plooi : 0;                                    // kreukels van de handvorm
      const mangaan = q(RB, X * 2 + e, Y * 2 + b) > .8 && f > .42 ? .56 : 1;
      let l = v * (.84 + .16 * bol) * (.9 + .2 * g) * (.93 + .14 * f) * (1 - plooien * .5) * mangaan * (1 - brand * trap(.35, .8, g));
      const wit = kalk * trap(.56, .86, q(RA, (X >> 1) + 90, (Y >> 1) + 40)); l += (236 - l) * wit;
      zet(i, l * (1 + warm * (1 - wit)), l, l * (1 - warm * .8), .3 + bol * (basis - .3 + tx * (u / W - .5) + ty * (w / Hh - .5) + (f - .5) * .09 + (g - .5) * .16 - plooien * .32));
    });
  };
  // schaduw onder de bovenliggende steen, vallend op de mortel
  const voegSchaduw = (grens, dik, sterk) => { const o = Math.max(1, Math.round(dik / s)); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; if (H[i] < grens) { if (H[((y - o) & m) * S + x] > grens + .08) maal(i, sterk); else if (H[((y + o) & m) * S + x] > grens + .08) maal(i, 1.06); } } };
  soort('steen', { tel: 1024, maat: 1.76, diepte: .011, gem: [214, 207, 199], vorm: [1, 8, 28, .5], rooster: [1 / 8, 0, 1 / 16, 1 / 28] }, () => {
    mortel(196, [.98, .94]); const bw = 128, bh = 1024 / 28;
    for (let r = 0; r < 28; r++) for (let k = 0; k < 8; k++) { zaad = meng(r + 3, k); R(); baksteen(k * bw + (r % 2) * bw / 2 + 3 + R() * 1.8, r * bh + 3 + R() * 1.6, bw - 6.4 - R() * 2, bh - 6.4 - R() * 1.6); }
    voegSchaduw(.52, 3.5, .74);
  });
  // wildverband: strekken en koppen door elkaar, voegen nooit recht boven elkaar
  soort('steen_wild', { tel: 512, maat: 1.76, diepte: .012, gem: [212, 205, 197], rooster: [1 / 2, 0, 0, 1 / 2] }, () => {
    mortel(188, [.975, .93]); const u = 32, bh = 1024 / 28, lagen = []; let vorig = new Set(), eerste = null; // u = klezoor; het verband herhaalt zich per halve tegel, de stenen niet
    for (let r = 0; r < 14; r++) { let beste = null, kost = 99; for (let p = 0; p < 60 && kost > 0; p++) { const st = (R() * 4) | 0, rij = []; let x = st, n = 0; while (x < 16 + st) { const over = 16 + st - x, l = over === 2 ? 2 : over === 6 ? (R() < .5 ? 4 : 2) : over === 4 ? (n > 1 ? 2 : 4) : (n < 3 && R() < .62) || !rij.length ? 4 : 2; n = l === 4 ? n + 1 : 0; rij.push([x, l]); x += l; } const b = new Set(rij.map(e => e[0] % 16)); let c = 0; for (const e of b) c += vorig.has(e) + (r === 13 && eerste.has(e)); if (c < kost) { kost = c; beste = [rij, b]; } }
      vorig = beste[1]; if (!r) eerste = vorig; lagen.push(beste[0]); }
    for (let r = 0; r < 28; r++) for (const kw of [0, 16]) for (const [x, l] of lagen[r % 14]) baksteen((x + kw) * u + 3 + R() * 2, r * bh + 3 + R() * 1.8, l * u - 6.6 - R() * 2.2, bh - 6.6 - R() * 1.8, { plooi: 1.5, ruw: 3.4 });
    voegSchaduw(.52, 3.5, .74);
  });
  // oud, vol gevoegd en vaak geschilderd of gekeimd metselwerk: weinig contrast, scheve lagen, zachte randen
  soort('steen_oud', { tel: 512, maat: 1.76, diepte: .008, gem: [218, 214, 206], vorm: [1, 8, 28, .5], rooster: [1 / 8, 0, 1 / 16, 1 / 28] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), b = q(RB, X, Y), a = q(RA, X, Y), v = 204 + 14 * a + 12 * (f - .5); zet(i, v, v * .985, v * .955, .36 + .12 * f + .16 * b); }); const bw = 128, bh = 1024 / 28;
    for (let r = 0; r < 28; r++) for (let k = 0; k < 8; k++) { zaad = meng(r + 31, k + 9); R(); const x = k * bw + (r % 2) * bw / 2 + 2 + R() * 5, y = r * bh + 2 + R() * 3.4, W = bw - 5 - R() * 8, Hh = bh - 5 - R() * 4, v = 212 + R() * 16, basis = .66 + R() * .2, a = (R() * 512) | 0, tx = (R() - .5) * .2, ty = (R() - .5) * .22;
      blokje(x, y, W, Hh, 7, 5, (i, d, u, w, X, Y) => { const t = Math.min(1, d / 9), bol = t * (2 - t), g = q(RA, X + a, Y), f = q(RF, X, Y), n = q(RB, X + a, Y + a), l = v * (.93 + .07 * bol) * (.95 + .1 * g) * (.97 + .06 * f); zet(i, l, l * .985, l * .955, H[i] * (1 - bol) + bol * (basis + tx * (u / W - .5) + ty * (w / Hh - .5) + (n - .5) * .24 + (f - .5) * .1)); }); }
    vul((X, Y, i) => { const p = q(RA, X + 200, Y + 77) * .6 + q(RB, X, Y) * .4, bladder = trap(.7, .74, p); if (bladder) { maal(i, 1 - .075 * bladder); H[i] -= .12 * bladder; } else if (p > .67) maal(i, 1.03); const druip = q(RA, X, Y >> 4); maal(i, 1 - .06 * trap(.55, .9, druip)); });
    voegSchaduw(.5, 4, .9);
  });
  // stucwerk: schuurkorrel, spaanslagen, haarscheurtjes en druipstrepen
  const barst = (x, y, hoek, lang, breed, f, zwabber = .5) => { for (let l = 0; l < lang; l += s * .7) { hoek += (R() - .5) * zwabber * Math.sqrt(s); x += Math.cos(hoek) * s * .7; y += Math.sin(hoek) * s * .7; for (let e = 0; e < Math.max(1, breed / s); e++) f(((Math.round(y / s) & m) * S) + ((Math.round(x / s) + e) & m), l / lang); } };
  soort('stuc', { tel: 512, maat: 3, diepte: .006, gem: [226, 223, 216] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), w = q(RW, X + 9, Y + 4), a = q(RA, X, Y), b = q(RB, X >> 1, Y >> 2), v = 222 + 10 * a + 9 * (b - .5) + 16 * (f - .5) - (w > .985 ? 22 : 0); zet(i, v, v * .99, v * .965, .45 + .3 * f + .28 * b + .2 * a - (w > .985 ? .3 : 0)); });
    vul((X, Y, i) => { const d = q(RA, X * 2, Y >> 3) * .7 + q(RB, X, Y >> 4) * .3; maal(i, 1 - .035 * trap(.52, .85, d)); });
    for (let k = 0; k < 5; k++) barst(R() * 1024, R() * 1024, R() * 6.3, 90 + R() * 160, 1, i => { maal(i, .8); H[i] -= .25; });
  });

  // ---------- DAKEN. Holle pan 30 x 34 cm, 8 x 7. Onderrand van elke pan ligt op de pan eronder.
  soort('pan', { tel: 512, maat: 2.4, diepte: .075, gem: [184, 178, 172], vorm: [1, 8, 7, 0], rooster: [1 / 8, 0, 0, 1 / 7] }, () => {
    const pw = 128, ph = 1024 / 7, prof = new Float32Array(129); for (let k = 0; k <= 128; k++) { const t = k / 128; prof[k] = t < .27 ? .5 + .5 * Math.sin(t / .27 * Math.PI) : .5 - .42 * Math.sin((t - .27) / .73 * Math.PI) ; }
    for (let r = 0; r < 7; r++) for (let k = 0; k < 8; k++) { zaad = meng(r + 60, k); R(); const v = 172 + R() * 44, warm = (R() - .5) * .07, a = (R() * 512) | 0, b = (R() * 512) | 0, mosk = R() < .45 ? .5 + R() * .5 : .15, dz = R() * .05, scheef = (R() - .5) * 5, dy = R() * 5;
      const y0 = r * ph, a0 = Math.floor(k * pw / s), a1 = Math.ceil((k + 1) * pw / s), b0 = Math.floor(y0 / s), b1 = Math.ceil((y0 + ph) / s);
      for (let j = b0; j < b1; j++) for (let e = a0; e < a1; e++) { const X = e * s, Y = j * s, u = X - k * pw, w = Y - y0, i = (j & m) * S + (e & m), p = prof[klem(Math.round(u), 0, 128)], rand = ph - 5 - dy - scheef * (u / pw - .5) - 5 * p, over = w > rand; // voorbij de onderrand zie je de volgende pan, in de schaduw
        const f = q(RF, X + a, Y + b), g = q(RA, X + a, Y + b), n = q(RB, X + b, Y + a), t = w / ph, zij = u < 5 ? .55 + .09 * u : u > 122 ? 1 - (u - 122) * .05 : 1;
        let l = v * (.9 + .2 * g) * (.93 + .14 * f) * zij * (.86 + .2 * p), h = .12 + p * .58 + t * .2 + dz + (f - .5) * .012 + (n - .5) * .02, w1 = warm;
        if (over) { l *= .36; h -= .34; } else { const top = trap(26, 0, w); l *= 1 - .34 * top; if (w > rand - 7) l *= .82 + (rand - w) * .02 + .1; }
        const mos = over ? 0 : mosk * trap(.66, .86, n * .55 + (1 - p) * .28 + t * .22), korst = q(RB, X * 2 + 77, Y * 2 + 31) > .87 ? .5 : 0; zet(i, l * (1 + w1), l, l * (1 - w1), h);
        if (mos > .02) { naarKleur(i, 112 + 40 * f, 114 + 40 * f, 96 + 20 * f, mos * .6); H[i] += mos * .03 * f; } if (korst && !over) naarKleur(i, 205, 205, 192, korst * f);
      } }
  });
  // vlakke pan: 8 x 7, vlak met smalle opstaande zijsluiting, strakke schaduwlijn
  soort('pan_vlak', { tel: 512, maat: 2.4, diepte: .03, gem: [186, 183, 180], vorm: [1, 8, 7, 0], rooster: [1 / 8, 0, 0, 1 / 7] }, () => {
    const pw = 128, ph = 1024 / 7; vul((X, Y, i) => zet(i, 62, 62, 64, 0));
    for (let r = -1; r < 7; r++) for (let k = 0; k < 8; k++) { zaad = meng((r + 7) % 7 + 90, k); R(); const v = 178 + R() * 26, a = (R() * 512) | 0, b = (R() * 512) | 0, dz = R() * .08, mosk = R() * .6;
      blokje(k * pw + .6, r * ph + 5, pw - 1.2, ph - 1.5, 3, 1, (i, d, u, w, X, Y) => { const f = q(RF, X + a, Y + b), g = q(RA, X + a, Y + b), n = q(RB, X, Y + a), t = w / ph, e = Math.min(1, d / 4), sl = u > pw - 13 ? (u < pw - 10 ? .72 : 1.05) : 1, l = v * (.92 + .16 * g) * (.94 + .12 * f) * (.76 + .24 * e) * (w < 10 ? .55 + .042 * w : 1) * sl; zet(i, l, l * .995, l * .985, .2 + .5 * t + .12 * e + dz + (f - .5) * .05 + (sl < 1 ? -.16 : sl > 1 ? .06 : 0)); const mos = mosk * trap(.68, .85, n * .6 + (1 - Math.min(1, d / 22)) * .3); if (mos > .02) naarKleur(i, 126, 130, 100, mos * .5); }); }
  });
  // leien 25 x 20 cm in halfsteensverband, licht neutraal (kleur via vertexkleur, bv. #5b626a)
  soort('leien', { tel: 512, maat: 2, diepte: .012, gem: [186, 187, 190], vorm: [1, 8, 10, .5], rooster: [1 / 8, 0, 1 / 16, 1 / 10] }, () => {
    const pw = 128, ph = 102.4; vul((X, Y, i) => zet(i, 36, 37, 40, 0));
    for (let r = 0; r < 10; r++) for (let k = 0; k < 8; k++) { zaad = meng(r + 120, k); R(); const v = 168 + R() * 40, koel = (R() - .4) * .05, a = (R() * 512) | 0, b = (R() * 512) | 0, tx = (R() - .5) * .3, ty = R() * .2, dy = R() * 4;
      blokje(k * pw + (r % 2) * 64 + .5 + R(), r * ph + 2, pw - 1.2 - R() * 1.2, ph + 2 - dy, 4, 2, (i, d, u, w, X, Y) => { const f = q(RF, X, Y), g = q(RB, (X >> 1) + a, (Y >> 1) + b), t = Math.min(1, d / 4), l = v * (.94 + .12 * trap(.3, .7, g)) * (.95 + .1 * f) * (.84 + .16 * t) * (w < 9 ? .5 + .055 * w : 1); zet(i, l * (1 - koel), l, l * (1 + koel), .15 + .4 * w / ph + t * .2 + tx * (u / pw - .5) + ty + Math.round(g * 4) * .03); }); }
  });

  // ---------- HOUT. 12 verticale delen op 1,7 m; vergrijsd, met noesten, spijkers en kieren
  const nerf = (X, Y, a, b, langs) => { const x = langs ? Y : X, y = langs ? X : Y, zw = q(RA, (x >> 1) + a, (y >> 2) + b) * 26; return rek(RB, (x * 3 + zw * 2 + a) | 0, y + b * 16, 16) * .6 + rek(RF, (x * 2 + zw) | 0, y + a * 32, 64) * .4; };
  const noest = (nx, ny, X, Y, r) => { const dx = X - nx, dy = (Y - ny) * .55, d = Math.hypot(dx, dy) / r; return d < 1 ? 1 : d < 2.4 ? (2.4 - d) / 1.4 * .5 * (.5 + .5 * Math.sin(d * 14)) : 0; };
  soort('hout', { tel: 512, maat: 1.7, diepte: .012, gem: [172, 161, 146], vorm: [2, 12, 2, 0], rooster: [1 / 12, 0, 0, .37] }, () => {
    const pw = 1024 / 12; vul((X, Y, i) => zet(i, 26, 22, 18, 0));
    for (let k = 0; k < 12; k++) { zaad = meng(k + 5, 200); R(); const v = 150 + R() * 46, grijsig = R(), a = (R() * 512) | 0, b = (R() * 512) | 0, noesten = Array.from({ length: 2 + R() * 3 | 0 }, () => [k * pw + 14 + R() * (pw - 28), R() * 1024, 5 + R() * 5]), spl = R() < .3 ? R() * 1024 : -1, tx = (R() - .5) * .3;
      const x0 = Math.ceil((k * pw + 1.6 + R() * 1.5) / s), x1 = Math.floor(((k + 1) * pw - 1.6 - R() * 1.5) / s);
      for (let j = 0; j < S; j++) for (let e = x0; e <= x1; e++) { const X = e * s, Y = j * s, i = j * S + (e & m), n = nerf(X | 0, Y | 0, a, b), f = q(RF, X | 0, Y | 0), g = q(RA, a + (X >> 1), (Y >> 1) + b), d = Math.min(X - x0 * s, x1 * s - X), rand = Math.min(1, .55 + d * .11); let kn = 0; for (const q_ of noesten) kn = Math.max(kn, noest(q_[0], q_[1], X, Y, q_[2]), noest(q_[0], q_[1] + 1024, X, Y, q_[2]), noest(q_[0], q_[1] - 1024, X, Y, q_[2]));
        const l = v * (.72 + .5 * n) * (.88 + .24 * g) * (.95 + .1 * f) * rand * (1 - .5 * kn), gr = klem(grijsig * .8 + (g - .5) * .7, 0, 1); zet(i, l * (1.06 - .06 * gr), l * (.96 + .03 * gr), l * (.82 + .15 * gr), .62 + tx * (d / pw - .25) + (n - .5) * .5 * (1 - kn) - (d < 3 ? .2 : 0)); if (spl >= 0 && Math.abs(X - (k + .5) * pw - (n - .5) * 5) < 1.2 && ((Y - spl + 1024) % 1024) < 230) { maal(i, .4); H[i] -= .35; } }
      for (const y of [150, 662]) for (const x of [.25, .75]) stempel((k + x) * pw, y + R() * 5, 2.6, 2.6, 0, .74, .1, 66, 58, 52), blokje((k + x) * pw - 2, y + 4, 4, 34 + R() * 40, 2, 0, i => maal(i, .8)); }
  });
  // rabat: liggende delen van 15 cm die over elkaar vallen; licht neutraal, voor geverfd hout
  soort('rabat', { tel: 512, maat: 1.5, diepte: .02, gem: [214, 210, 203], vorm: [3, 3, 10, 0], rooster: [.37, 0, 0, 1 / 10] }, () => {
    const ph = 102.4; for (let k = 0; k < 10; k++) { zaad = meng(k + 5, 230); R(); const v = 206 + R() * 18, a = (R() * 512) | 0, b = (R() * 512) | 0, naad = R() < .3 ? R() * 1024 : -99, noesten = Array.from({ length: 2 }, () => [R() * 1024, (k + .2 + R() * .6) * ph, 4 + R() * 4]);
      for (let j = Math.ceil(k * ph / s); j < (k + 1) * ph / s; j++) for (let e = 0; e < S; e++) { const X = e * s, Y = j * s, i = j * S + e, w = Y - k * ph, n = nerf(X | 0, Y | 0, a, b, true), f = q(RF, X | 0, Y | 0), g = q(RA, (X >> 1) + a, (Y >> 1) + b); let kn = 0; for (const [nx, ny, r] of noesten) kn = Math.max(kn, noest(ny, nx, Y, X, r));
        const boven = w < 5 ? .34 + .02 * w : w < 16 ? .62 + (w - 5) * .034 : 1, l = v * (.9 + .16 * n) * (.94 + .12 * g) * (.98 + .04 * f) * boven * (w > ph - 4 ? 1.06 : 1) * (1 - .1 * kn); zet(i, l, l * .985, l * .955, (w < 5 ? .1 : .3 + .5 * w / ph) + (n - .5) * .09); if (Math.abs(X - naad) < 1.3) { maal(i, .45); H[i] -= .2; } }
      for (let e = 0; e < 3; e++) stempel(170 + e * 341 + R() * 8, (k + .82) * ph, 2.4, 2.4, 0, .74, .05, 168, 160, 150); }
  });
  // vlonder: 10 delen van 14,5 cm met groeven, schroeven op de balken en vuil in de kieren (eigen kleur, gebruik met wit)
  soort('vlonder', { tel: 512, maat: 1.45, diepte: .012, gem: [139, 125, 108], vorm: [2, 10, 2, 0], rooster: [1 / 10, 0, 0, .37] }, () => {
    const pw = 102.4; vul((X, Y, i) => { const f = q(RF, X, Y); zet(i, 34 + 14 * f, 30 + 12 * f, 24 + 8 * f, .02); });
    for (let k = 0; k < 10; k++) { zaad = meng(k + 5, 260); R(); const v = 128 + R() * 34, gr = R(), a = (R() * 512) | 0, b = (R() * 512) | 0, kop = R() < .4 ? R() * 1024 : -9999, tx = (R() - .5) * .1;
      const x0 = Math.ceil((k * pw + 2.5) / s), x1 = Math.floor(((k + 1) * pw - 2.5) / s);
      for (let j = 0; j < S; j++) for (let e = x0; e <= x1; e++) { const X = e * s, Y = j * s, i = j * S + (e & m), u = (X - k * pw) / pw, n = nerf(X | 0, Y | 0, a, b), f = q(RF, X | 0, Y | 0), g = q(RA, a + (X >> 1), (Y >> 1) + b), gl = u > .08 && u < .92 ? .5 + .5 * Math.cos((u - .08) / .84 * 7 * 2 * Math.PI) : 1, d = Math.min(X - x0 * s, x1 * s - X);
        const l = v * (.78 + .4 * n) * (.86 + .28 * g) * (.62 + .38 * gl) * (.94 + .12 * f) * Math.min(1, .6 + d * .1); zet(i, l * (1.08 - .06 * gr), l * (.97 + .02 * gr), l * (.8 + .16 * gr), .5 + .3 * gl + tx + (n - .5) * .22); if (g > .72) naarKleur(i, 104, 110, 78, (g - .72) * 1.4 * (1.2 - gl)); if (Math.abs(Y - kop) < 1.8) { zet(i, 36, 31, 25, .05); } }
      for (const y of [128, 640]) for (const x of [.2, .8]) stempel((k + x) * pw, y + R() * 4, 3.2, 3.2, 0, .8, .06, 150, 150, 148); }
  });

  // ---------- METAAL
  const damprofiel = u => u < .5 ? 1 : u < .6 ? 1 - (u - .5) * 10 : u < .9 ? 0 : (u - .9) * 10; // 4 golven van 30 cm op 1,2 m
  soort('damwand', { px: 512, tel: 256, maat: 1.2, diepte: .035, gem: [206, 206, 205], rooster: [1 / 4, 0, 0, .43] }, () => vul((X, Y, i) => {
    const u = (X & 255) / 256, p = damprofiel(u), f = q(RF, X, Y), a = q(RA, X >> 1, Y >> 1), str = q(RB, X * 2, Y >> 5), rib = p === 0 && Math.abs(u - .75) < .02 ? .12 : 0; let l = 176 + 46 * p; if (u > .5 && u < .53) l *= 1.06; if (u >= .58 && u < .63) l *= .8; if (u > .87 && u < .93) l *= .9;
    l *= .95 + .08 * a + .02 * f; l *= 1 - .07 * trap(.6, .95, str); const sch = Math.hypot(((X + 96) & 255) - 160, (Y & 511) - 256); if (sch < 6) l *= sch < 4 ? .72 : .85; zet(i, l, l, l * .995, .1 + .75 * p + rib + .03 * a + (sch < 5 ? .1 : 0)); }));
  // golfplaat: 7 golven op 1,2 m, vezelcement met korstmos
  soort('golf', { px: 512, tel: 256, maat: 1.2, diepte: .05, gem: [198, 197, 192], rooster: [1 / 7, 0, 0, .43] }, () => vul((X, Y, i) => {
    const p = .5 + .5 * Math.cos(X / 1024 * 7 * 2 * Math.PI), f = q(RF, X, Y), a = q(RA, X, Y), b = q(RB, X, Y), g = q(RB, X * 2, Y >> 3), l = (150 + 66 * p) * (.88 + .2 * a) * (.93 + .14 * f) * (1 - .1 * trap(.5, .9, g)); zet(i, l, l, l * .985, .1 + .8 * p + (f - .5) * .04); const mos = trap(.7, .85, b * .7 + (1 - p) * .3); if (mos) naarKleur(i, 132, 138, 106, mos * .55); if (b > .84 && f > .4) naarKleur(i, 214, 212, 190, .5); }));
  // zink: staande naad om de 60 cm, wolkige verwering (eigen kleur)
  soort('zink', { px: 512, tel: 512, maat: 2.4, diepte: .03, gem: [150, 156, 160], rooster: [1 / 4, 0, 0, .43] }, () => vul((X, Y, i) => {
    const u = X & 255, n = u < 7 ? 1 : 0, a = q(RA, X >> 1, Y >> 1), g = q(RB, X, Y >> 4), f = q(RF, X, Y), b = q(RA, X + 100, Y), bult = q(RA, X >> 2, Y >> 2); let l = 142 + 26 * a + 10 * (b - .5) + 4 * (f - .5); l *= 1 - .1 * trap(.5, .85, g); if (n) l *= 1.12; else if (u < 13) l *= .66; else if (u > 251) l *= .9; zet(i, l * .985, l * 1.005, l * 1.02, .2 + .7 * n + .06 * bult); if (b > .8) naarKleur(i, 196, 200, 200, (b - .8) * 2); }));

  // ===================================================================================
  // GROND. Wordt als detail over de luchtfoto gelegd (gedeeld door userData.gem): gelijkmatig gemiddelde, geen grote vlekken.
  // ===================================================================================
  // voeg met zand, vuil en mos; mos en vuil verdeeld in kleine plekjes
  const voegzand = (kl, mosKans, hoog = .16) => vul((X, Y, i) => {
    const f = q(RF, X, Y), w = q(RW, X, Y), b = q(RB, X, Y), a = q(RA, X, Y), n = b * .55 + a * .45, l = .62 + .34 * f + .22 * (w - .5) + .22 * (b - .5); zet(i, kl[0] * l * 1.2, kl[1] * l * 1.2, kl[2] * l * 1.2, hoog + .12 * f + .1 * b);
    const mos = trap(mosKans, mosKans + .09, n); if (mos) { const g = .6 + .6 * f; naarKleur(i, 84 * g, 90 * g, 56 * g, mos * .8); H[i] += mos * .16; } });
  const keperstenen = f => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = (((x - y) % 4) + 4) % 4; if (c === 0) f(x, y, 2, 1); if (c === 3) f(x, y, 1, 2); } };
  // straatsteen: bolle kop, versleten rand, eigen hoogte en helling
  const straatsteen = (x, y, W, Hh, kl, o) => {
    const { rond, ruw, bolrand, korrel, vuil, scheef = .2 } = o, a = (R() * 512) | 0, b = (R() * 512) | 0, basis = .74 + R() * .2, tx = (R() - .5) * scheef, ty = (R() - .5) * scheef, licht = .91 + R() * .18, tint = (R() - .5) * .06, tweede = R() < .35 ? .16 + R() * .2 : .05, hk = R() < .16 ? [R() < .5 ? 0 : W, R() < .5 ? 0 : Hh, 7 + R() * 9] : null;
    blokje(x, y, W, Hh, rond, ruw, (i, d, u, w, X, Y) => {
      let r = Math.min(1, d / bolrand); r = r * (2 - r); const f = q(RF, X + a, Y + b), g = q(RA, X + b, Y + a), n = q(RB, X + a, Y + a), wt = q(RW, X + b, Y + b);
      if (hk) { const e = Math.hypot(u - hk[0], w - hk[1]); if (e < hk[2] + 5 * n) r *= .45; }  // afgebroken hoek
      const h = basis + tx * (u / W - .5) + ty * (w / Hh - .5) + (n - .5) * .1 + (f - .5) * korrel;
      let l = licht * (.74 + .28 * r) * (.88 + .24 * g) * (1 + (f - .5) * .34) * (1 + (n - .5) * .22); const put = wt > .972 ? .66 : wt < .02 ? 1.22 : 1; l *= put;
      const gl = tweede * trap(.42, .75, g); const kr = kl[0] * (1 + tint), kg = kl[1], kb = kl[2] * (1 - tint);
      if (r < .16 && H[i] > .42) return; // mos groeit over de rand
      zet(i, (kr + (118 - kr) * gl) * l, (kg + (108 - kg) * gl) * l, (kb + (104 - kb) * gl) * l, .22 + r * (h - .22) - (put < 1 ? .06 : 0));
      const stof = vuil * (1 - r) + vuil * .35 * trap(.5, .8, q(RB, X, Y)); if (stof > .02) naarKleur(i, 112, 104, 90, stof);
    });
  };
  // gebakken klinkers, keperverband 10 x 20 cm, tegel 1,6 m
  soort('klinker', { tel: 1024, maat: 1.6, diepte: .012, gem: [126, 108, 98], vorm: [4, 16, 16, 0], rooster: [1 / 16, -1 / 16, 4 / 16, 0] }, () => {
    voegzand([102, 93, 81], .64, .14); const kl = [[138, 111, 98], [128, 103, 92], [143, 119, 105], [119, 99, 93], [134, 115, 105], [146, 122, 107], [114, 98, 95], [140, 107, 93], [131, 111, 100]];
    keperstenen((x, y, a, b) => { zaad = meng(x, y + 50); R(); const p = 2.2 + R() * 1.8, r = 2.2 + R() * 1.8; straatsteen(x * 64 + p, y * 64 + r, a * 64 - p - 2.2 - R() * 1.6, b * 64 - r - 2.2 - R() * 1.6, kl[(R() * kl.length) | 0], { rond: 8, ruw: 3, bolrand: 11, korrel: .07, vuil: .4, scheef: .2 }); });
    voegSchaduw(.4, 3, .84);
  });
  // betonstraatstenen: strakker, vellingkant, grijs met steenslag
  soort('betonsteen', { tel: 512, maat: 1.6, diepte: .010, gem: [138, 134, 128], vorm: [4, 16, 16, 0], rooster: [1 / 16, -1 / 16, 4 / 16, 0] }, () => {
    voegzand([112, 105, 92], .62, .14); const kl = [[143, 140, 135], [138, 135, 130], [147, 143, 137], [134, 131, 127], [142, 137, 130]];
    keperstenen((x, y, a, b) => { zaad = meng(x + 40, y + 50); R(); const p = 2.6 + R() * 1.4, r = 2.6 + R() * 1.4; straatsteen(x * 64 + p, y * 64 + r, a * 64 - p - 2.6 - R() * 1.4, b * 64 - r - 2.6 - R() * 1.4, kl[(R() * kl.length) | 0], { rond: 5, ruw: 2, bolrand: 7, korrel: .08, vuil: .3, scheef: .12 }); });
    voegSchaduw(.4, 3, .84);
  });
  // stoeptegels 30 x 30: verzakking, barstjes, afgestoten hoeken, groene voegen
  const tegelvlak = (x, y, W, Hh, kl, o = {}) => {
    const { glad: gl = 0, scheef = .2 } = o, a = (R() * 512) | 0, b = (R() * 512) | 0, basis = .68 + R() * .24, tx = (R() - .5) * scheef, ty = (R() - .5) * scheef, licht = .93 + R() * .13, vlekX = R() * W, vlekY = R() * Hh, vlekR = 18 + R() * 40, hk = R() < .22 ? [R() < .5 ? 0 : W, R() < .5 ? 0 : Hh, 8 + R() * 14] : null;
    blokje(x, y, W, Hh, 4, 2.4, (i, d, u, w, X, Y) => {
      let r = Math.min(1, d / 6); r = r * (2 - r); const f = q(RF, X + a, Y + b), n = q(RB, X + b, Y + a), g = q(RA, X + a, Y + a), wt = q(RW, X + b, Y + a); if (hk && Math.hypot(u - hk[0], w - hk[1]) < hk[2] + 7 * n) r *= .4; if (r < .14 && H[i] > .44) return;
      const steentje = wt > .93 && !gl ? 1.2 : wt < .05 ? .76 : 1; let l = licht * (.8 + .2 * r) * (1 + (f - .5) * .26) * (.92 + .16 * g) * (1 + (n - .5) * .14) * steentje; const vl = Math.hypot(u - vlekX, w - vlekY) + 18 * n; if (vl < vlekR) l *= .955;
      const rand = 1 - Math.min(1, d / 26); l *= 1 - .09 * rand; zet(i, kl[0] * l, kl[1] * l, kl[2] * l, .24 + r * (basis - .24 + tx * (u / W - .5) + ty * (w / Hh - .5) + (f - .5) * .07 + (n - .5) * .07 - (steentje < 1 ? .06 : 0)));
      const al = (.1 + .3 * rand) * trap(.52, .8, q(RB, X, Y) * .6 + q(RA, X, Y) * .4); if (al > .01) naarKleur(i, 104, 108, 82, al);
    });
  };
  const tegelsoort = (naam, maat, n, half) => soort(naam, { tel: 512, maat, diepte: .010, gem: [152, 149, 142], vorm: [1, n, n, half ? .5 : 0], rooster: half ? [1 / n, 0, .5 / n, 1 / n] : [1 / n, 0, 0, 1 / n] }, () => {
    const c = 1024 / n; voegzand([110, 106, 92], .5, .16);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) { zaad = meng(r + 9, k + n); R(); const v = 146 + R() * 16, p = 2 + R() * 2.4, o = 2 + R() * 2.4; tegelvlak((k + (half && r % 2 ? .5 : 0)) * c + p, r * c + o, c - p - 1.6 - R() * 2, c - o - 1.6 - R() * 2, [v * 1.01, v * .995, v * (.94 + R() * .025)]); }
    for (let k = 0; k < 2; k++) { const x = (((R() * n) | 0) + .25 + R() * .5) * c, y = ((R() * n) | 0) * c; barst(x, y, 1.57 + (R() - .5) * .8, c * 1.05, 1, i => { if (H[i] > .45) { maal(i, .72); H[i] -= .22; } }, .22); } // haarscheur dwars door een tegel
    voegSchaduw(.4, 3, .86);
  });
  tegelsoort('tegel', 1.5, 5, false); tegelsoort('tegel_half', 1.8, 6, true); // blokverband en halfsteensverband
  // grasklinker: betonraster met openingen waar gras en aarde in zit
  soort('grasklinker', { tel: 512, maat: 1.6, diepte: .03, gem: [128, 128, 106], vorm: [1, 4, 4, 0], rooster: [1 / 4, 0, 0, 1 / 4] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), b = q(RB, X, Y), l = .6 + .5 * f + .3 * b; zet(i, 92 * l, 80 * l, 60 * l, .1 + .2 * f + .1 * b); });
    for (let k = 0; k < 9000; k++) { const v = .75 + R() * .6; spriet(R() * 1024, R() * 1024, R() * 6.3, 14 + R() * 16, R() * 2 - 1, 2.4, .1, .3 + R() * .32, 112 * v, 128 * v, 66 * v); }
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { zaad = meng(r + 70, k); R(); const v = 148 + R() * 14, a = (R() * 512) | 0, basis = .72 + R() * .14, x0 = k * 256 + 3, y0 = r * 256 + 3;
      blokje(x0, y0, 250, 250, 7, 4, (i, d, u, w, X, Y) => { let bin = 99; for (let p = 0; p < 2; p++) for (let o = 0; o < 2; o++) { const dx = Math.abs(u - 62 - p * 126) - 34, dy = Math.abs(w - 62 - o * 126) - 34; bin = Math.min(bin, Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - 8 + 5 * (q(RB, X, Y) - .5)); } if (bin < 0) return; const e = Math.min(d, bin); let t = Math.min(1, e / 8); t = t * (2 - t); if (t < .5 && H[i] > .42) return; const f = q(RF, X + a, Y), g = q(RA, X, Y + a), l = v * (.7 + .3 * t) * (.9 + .2 * g) * (1 + (f - .5) * .26); zet(i, l, l * .985, l * .94, .3 + t * (basis - .3) + (f - .5) * .06); const mos = trap(.55, .8, q(RB, X, Y)) * (1 - t * .7); if (mos) naarKleur(i, 98, 106, 66, mos * .7); }); }
  });
  // flagstones: onregelmatige natuursteen met brede voegen
  soort('flagstone', { tel: 512, maat: 2.4, diepte: .022, gem: [144, 137, 126], rooster: [0, 0, 0, 0] }, () => {
    voegzand([122, 112, 94], .56, .1); const n = 6, P = []; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) P.push([(k + .5 + (R() - .5) * .72 + (r % 2) * .4) * 1024 / n, (r + .5 + (R() - .5) * .72) * 1024 / n, 126 + R() * 44, (R() - .5) * .14, R(), R() - .5, R() - .5]);
    vul((X, Y, i) => { const wx_ = X + 26 * (q(RA, X, Y) - .5) + 9 * (q(RB, X, Y) - .5), wy = Y + 26 * (q(RA, X + 99, Y + 50) - .5) + 9 * (q(RB, X + 99, Y) - .5); let a = 1e9, b = 1e9, w = null, ax = 0, ay = 0, bx = 0, by = 0; const jr = Math.floor(wy / 1024 * n), jk = Math.floor(wx_ / 1024 * n - (((jr % 2) + 2) % 2) * .4); for (let z = 0; z < 15; z++) { const p = P[((jr - 1 + (z / 5 | 0) + n) % n) * n + ((jk - 2 + z % 5 + n) % n)]; let dx = wx_ - p[0], dy = wy - p[1]; dx -= Math.round(dx / 1024) * 1024; dy -= Math.round(dy / 1024) * 1024; const d = dx * dx + dy * dy; if (d < a) { b = a; bx = ax; by = ay; a = d; w = p; ax = dx; ay = dy; } else if (d < b) { b = d; bx = dx; by = dy; } }
      const d = (b - a) / (2 * Math.hypot(ax - bx, ay - by)) - 5; if (d <= 0) return; let t = Math.min(1, d / 9); t = t * (2 - t); if (t < .2 && H[i] > .36) return; const f = q(RF, X, Y), g = q(RA, (X >> 1) + w[2], Y), l = w[2] * (.72 + .28 * t) * (.86 + .28 * g) * (1 + (f - .5) * .2); zet(i, l * (1 + w[3]), l * .97, l * (.9 - w[3]), .2 + t * (.4 + w[4] * .2 + w[5] * ax / 500 + w[6] * ay / 500 + Math.round(g * 5) * .035 + (f - .5) * .04)); });
    voegSchaduw(.32, 4, .84);
  });
  // asfalt: steenslag in bitumen, afgereden koppen, enkele haarscheur
  soort('asfalt', { tel: 512, maat: 3, diepte: .006, gem: [116, 115, 113] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), w = q(RW, X, Y), b = q(RB, X, Y), l = 82 + 26 * (f - .5) + 14 * (b - .5) + 10 * (w - .5); zet(i, l, l, l * .985, .2 + .3 * f + .1 * b); });
    for (let k = 0; k < 46000; k++) { const v = 88 + R() * R() * 92, r = 1.1 + R() * 2, t = R(); stempel(R() * 1024, R() * 1024, r, r * (.6 + R() * .4), R() * 3, .32 + R() * .3, .2, v * (t < .12 ? 1.08 : 1), v, v * (t < .12 ? .9 : .985)); }
    vul((X, Y, i) => { const a = q(RA, X, Y), b = q(RB, X >> 1, Y >> 1); maal(i, .94 + .06 * a + .06 * b); }); for (let k = 0; k < 2; k++) barst(R() * 1024, R() * 1024, R() * 6.3, 120 + R() * 140, 1, i => { maal(i, .72); H[i] -= .25; }, .25);
  });
  // grind: ronde kiezels 6-20 mm die op elkaar liggen
  const kiezels = (n, r0, r1, kl, vorm, bol) => { for (let k = 0; k < n; k++) { const c = kl[(R() * kl.length) | 0], v = .78 + R() * .42, r = r0 + R() * R() * (r1 - r0); stempel(R() * 1024, R() * 1024, r, r * (.62 + R() * .36), R() * 3.2, .06 + .5 * k / n + R() * .1, bol * r / r1, c[0] * v, c[1] * v, c[2] * v, vorm, (R() - .5) * .12); } };
  soort('grind', { tel: 512, maat: 1.8, diepte: .02, gem: [166, 160, 148] }, () => { vul((X, Y, i) => { const f = q(RF, X, Y); zet(i, 66 + 40 * f, 60 + 38 * f, 50 + 34 * f, .04 * f); }); kiezels(TELEFOON ? 17000 : 25000, 3.6, 10, [[186, 180, 168], [164, 156, 144], [202, 198, 188], [150, 138, 122], [176, 160, 136], [138, 136, 134], [192, 178, 156]], 0, .3); holte(1.1, 7); });
  // ballast in het spoor: hoekige brokken 30-60 mm, roestbruin bestoven
  soort('ballast', { tel: 512, maat: 1.8, diepte: .06, gem: [138, 128, 118] }, () => { vul((X, Y, i) => { const f = q(RF, X, Y); zet(i, 46 + 20 * f, 40 + 18 * f, 34 + 16 * f, .03 * f); }); kiezels(900, 5, 11, [[128, 118, 108], [112, 102, 92]], 3, .2); kiezels(3600, 12, 23, [[148, 140, 130], [130, 122, 114], [162, 154, 144], [140, 122, 104], [118, 114, 112], [152, 132, 112]], 3, .4); vul((X, Y, i) => { const f = q(RF, X, Y), b = q(RB, X, Y); maal(i, .9 + .2 * f); if (b > .6) naarKleur(i, 132, 104, 78, (b - .6) * .9); }); holte(1.2, 16); });
  // gras: sprieten door elkaar, klaver, dorre sprieten, mos; tegel 4,2 m
  const grasmat = (n, lang, kl, klaver, dor, breed = 2) => {
    vul((X, Y, i) => { const f = q(RF, X, Y), b = q(RB, X, Y), l = .55 + .5 * f + .3 * b; zet(i, 74 * l, 78 * l, 42 * l, .04 + .1 * f + .08 * b); });
    for (let k = 0; k < n; k++) { const x = R() * 1024, y = R() * 1024, g = q(RA, x | 0, y | 0), b = q(RB, (x | 0) + 300, y | 0), t = b < dor ? 1 : 0, c = t && R() < .5 ? [168, 156, 104] : kl[(R() * kl.length) | 0], v = (.76 + R() * .46) * (.9 + .2 * g), z = R(); spriet(x, y, R() * 6.283, lang * (.5 + R() * .8), (R() - .5) * 1.3, breed, .05 + z * .3, .25 + z * .6, c[0] * v, c[1] * v, c[2] * v); }
    for (let k = 0; k < klaver; k++) { const x = R() * 1024, y = R() * 1024; if (q(RB, (x >> 1) + 60, (y >> 1) + 200) < .56) continue; const a = R() * 6.3, r = 1.7 + R() * 1.3, v = .8 + R() * .35, z = .5 + R() * .35; for (let e = 0; e < 3; e++) stempel(x + Math.cos(a + e * 2.1) * r, y + Math.sin(a + e * 2.1) * r, r, r * .9, a + e * 2.1, z, .08, 96 * v, 116 * v, 64 * v); }
  };
  soort('gras', { tel: 1024, maat: 4.2, diepte: .05, gem: [100, 112, 64] }, () => { grasmat(TELEFOON ? 56000 : 76000, 16, [[110, 126, 62], [98, 118, 56], [126, 136, 74], [88, 110, 54], [134, 140, 84]], 3600, .24); holte(.7, 6); });
  soort('kunstgras', { px: 512, tel: 512, maat: 2, diepte: .02, gem: [84, 118, 58] }, () => { vul((X, Y, i) => { const f = q(RF, X, Y); zet(i, 44 + 20 * f, 66 + 26 * f, 32 + 12 * f, .05 * f); }); for (let k = 0; k < 26000; k++) { const v = .86 + R() * .3, d = R() < .1; spriet(R() * 1024, R() * 1024, -1.4 + (R() - .5) * 1.5, 14 + R() * 12, (R() - .5), 2.4, .1, .4 + R() * .5, (d ? 146 : 84) * v, (d ? 136 : 124) * v, (d ? 82 : 58) * v); } });
  // aarde: kluitjes, steentjes, wortels en blaadjes
  soort('aarde', { tel: 512, maat: 3, diepte: .05, gem: [116, 101, 83] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), b = q(RB, X, Y), a = q(RA, X, Y), l = .66 + .3 * b + .2 * a + .26 * (f - .5); zet(i, 122 * l, 104 * l, 84 * l, .1 + .28 * b + .16 * a + .1 * f); });
    for (let k = 0; k < 9000; k++) { const r = 1.6 + R() * R() * 9, x = R() * 1024, y = R() * 1024, v = .74 + R() * .46; stempel(x, y, r, r * (.65 + R() * .35), R() * 3, q(RB, x | 0, y | 0) * .28 + q(RA, x | 0, y | 0) * .16 + .08, .05 + r * .018, 120 * v, 103 * v, 83 * v, R() < .4 ? 3 : 0, .04); }
    for (let k = 0; k < 420; k++) { const v = .8 + R() * .5, t = R(); stempel(R() * 1024, R() * 1024, 2 + R() * 3, 1 + R() * 2, R() * 3, .62, .06, (t < .5 ? 176 : 142) * v, (t < .5 ? 168 : 112) * v, (t < .5 ? 152 : 76) * v, t < .5 ? 0 : 2); } holte(.8, 8);
  });
  // akker: ruggen om de 50 cm met kluiten; tegel 8 m
  soort('akker', { px: 512, tel: 512, maat: 8, diepte: .22, gem: [118, 102, 85] }, () => {
    vul((X, Y, i) => { const b = q(RB, X >> 1, Y >> 1), a = q(RA, X, Y), f = q(RF, X, Y), p = .5 - .5 * Math.cos((X + 14 * (a - .5)) / 64 * 2 * Math.PI), l = .72 + .26 * p + .2 * (b - .5) + .24 * (f - .5); zet(i, 122 * l, 105 * l, 86 * l, .08 + .5 * p + .2 * b + .1 * f); });
    for (let k = 0; k < 9000; k++) { const x = R() * 1024, y = R() * 1024, p = .5 - .5 * Math.cos(x / 64 * 2 * Math.PI), r = 1.5 + R() * R() * 6, v = .7 + R() * .5; stempel(x, y, r, r * .8, R() * 3, .1 + .5 * p + .08 * R(), .05 + r * .02, 124 * v, 106 * v, 87 * v, R() < .5 ? 3 : 0); } holte(.5, 8);
  });
  // houtsnippers
  soort('schors', { tel: 512, maat: 1.4, diepte: .045, gem: [112, 84, 62] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y); zet(i, 40 + 22 * f, 29 + 16 * f, 20 + 12 * f, .04 * f); }); const kl = [[126, 98, 74], [106, 80, 62], [146, 118, 92], [92, 72, 60], [138, 114, 94], [122, 107, 94]];
    for (let k = 0; k < 5200; k++) { const c = kl[(R() * kl.length) | 0], v = .7 + R() * .5, r = 8 + R() * 22; stempel(R() * 1024, R() * 1024, r, 3 + R() * 7, R() * 6.3, .06 + .62 * k / 5200 + R() * .06, .1, c[0] * v, c[1] * v, c[2] * v, R() < .7 ? 1 : 2, (R() - .5) * .24); } holte(1.1, 10);
  });
  soort('zand', { px: 512, tel: 512, maat: 2.4, diepte: .03, gem: [192, 174, 138] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), w = q(RW, X, Y), a = q(RA, X, Y), b = q(RB, X >> 1, Y >> 1), g = q(RB, X >> 2, (Y >> 1) + ((a * 40) | 0)), l = .9 + .1 * a + .1 * (b - .5) + .14 * (f - .5) + .1 * (w - .5); zet(i, 194 * l, 175 * l, 139 * l, .2 + .3 * b + .25 * g + .08 * f); if (w > .994) naarKleur(i, 120, 104, 84, .7); if (w < .003) naarKleur(i, 236, 230, 216, .8); });
    for (let k = 0; k < 150; k++) { const v = .8 + R() * .4; stempel(R() * 1024, R() * 1024, 2 + R() * 4, 1.5 + R() * 3, R() * 3, .62, .12, 186 * v, 176 * v, 160 * v); } });
  // beton: gietbeton met luchtbelletjes, fijne steenslag en aanslag (stoepbanden, perronranden, putranden)
  soort('beton', { tel: 512, maat: 3, diepte: .006, gem: [200, 197, 190] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), w = q(RW, X, Y), a = q(RA, X, Y), b = q(RB, X, Y), g = q(RA, X >> 1, Y >> 1), l = 196 * (.9 + .1 * a + .1 * g) * (1 + (b - .5) * .12) * (1 + (f - .5) * .14), k = w > .988 ? .7 : w < .03 ? .88 : w > .95 ? 1.07 : 1; zet(i, l * k, l * k * .985, l * k * .95, .55 + .2 * (f - .5) + .2 * (b - .5) + (k < .8 ? -.35 : 0)); const al = trap(.66, .86, b * .6 + a * .4); if (al) naarKleur(i, 150, 150, 126, al * .3); });
    for (let k = 0; k < 700; k++) stempel(R() * 1024, R() * 1024, 1.5 + R() * 3, 1.5 + R() * 2.5, R() * 3, .56, .06, 172 + R() * 40, 168 + R() * 40, 158 + R() * 40, 3); for (let k = 0; k < 2; k++) barst(R() * 1024, R() * 1024, R() * 6.3, 90 + R() * 120, 1, i => { maal(i, .74); H[i] -= .25; });
  });
  // plat dak: bitumen met leislag, banen van 1 m, reparaties en opgedroogde plassen; tegel 4 m
  soort('plat', { tel: 512, maat: 4, diepte: .012, gem: [108, 107, 105], rooster: [1 / 4, 0, 0, .43] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y), w = q(RW, X, Y), a = q(RA, X, Y), b = q(RB, X >> 1, Y >> 1), u = X & 255, l = 104 * (.88 + .22 * a) * (1 + (f - .5) * .34) * (1 + (w - .5) * .3); let n = 1, h = .3; if (u < 3) { n = .5; h = .1; } else if (u < 26) { n = .93; h = .55; } zet(i, l * n, l * n, l * n * .985, h + .1 * f + .16 * b); const plas = Math.abs(a - .6); if (plas < .02) naarKleur(i, 158, 154, 144, (.02 - plas) * 14); if (b > .74) naarKleur(i, 96, 104, 72, (b - .74) * 1.3); });
    for (let k = 0; k < 9; k++) { const y = R() * 1024, x = (k % 4) * 256 + 26; blokje(x, y, 230, 7, 2, 2, i => { maal(i, .62); H[i] += .1; }); }
  });
  soort('kunststof', { px: 256, tel: 256, maat: 2, diepte: .006, gem: [82, 126, 101] }, () => vul((X, Y, i) => { const w = q(RW, X >> 2, Y >> 2), f = q(RW, (X >> 2) + 99, (Y >> 2) + 40), l = .84 + .32 * f; w < .12 ? zet(i, 150 * l, 170 * l, 150 * l, .5 + .3 * f) : w > .9 ? zet(i, 52 * l, 84 * l, 70 * l, .3 + .3 * f) : zet(i, 80 * l, 126 * l, 100 * l, .4 + .3 * f); }));
  // heg: laagjes blad over elkaar, diep donker ertussen, enkele jonge en bruine blaadjes
  soort('heg', { tel: 512, maat: 1.4, diepte: .06, gem: [78, 94, 50] }, () => {
    vul((X, Y, i) => { const f = q(RF, X, Y); zet(i, 14 + 12 * f, 18 + 14 * f, 9 + 7 * f, 0); }); for (let k = 0; k < 90; k++) { const v = .7 + R() * .5; spriet(R() * 1024, R() * 1024, R() * 6.3, 60 + R() * 130, R() - .5, 4, .02, .14, 92 * v, 76 * v, 58 * v); }
    const n = TELEFOON ? 6500 : 8500; for (let k = 0; k < n; k++) { const z = k / n, t = R(), v = (.42 + .66 * z) * (.8 + R() * .4), x = R() * 1024, y = R() * 1024; if (z > .5 && q(RA, x | 0, y | 0) < .34 && R() < .7) continue; const c = t < .03 ? [150, 118, 70] : t < .22 ? [134, 150, 74] : t < .6 ? [98, 118, 56] : [82, 106, 54], r = 9 + R() * 6; stempel(x, y, r, r * (.5 + R() * .14), R() * 6.3, .05 + .72 * z, .07, c[0] * v, c[1] * v, c[2] * v, 2, (R() - .5) * .22); } holte(.8, 16, .4);
  });

  { // golfjes op het water: veel kleine golven rond de windrichting (naadloos)
    const n = TELEFOON ? 256 : 512, h = new Float32Array(n * n); for (let k = 0; k < 46; k++) { const a = .5 + (R() - .5) * 1.9, f = 3 + R() * R() * 34, fx = Math.round(Math.cos(a) * f), fy = Math.round(Math.sin(a) * f), p = R() * 6.28, A = 1 / (2 + Math.hypot(fx, fy)); const rs = new Float32Array(n), rc = new Float32Array(n); for (let x = 0; x < n; x++) { const t = fx * x / n * 6.28318 + p; rs[x] = Math.sin(t); rc[x] = Math.cos(t); } for (let y = 0; y < n; y++) { const t = fy * y / n * 6.28318, c = Math.cos(t) * A, d = Math.sin(t) * A, o = y * n; for (let x = 0; x < n; x++) h[o + x] += rs[x] * c + rc[x] * d; } }
    TEX.waterN = relief(doek(n, n, c => { const k = new ImageData(n, n); for (let i = 0; i < n * n; i++) { const v = klem(128 + h[i] * 62, 0, 255); k.data[i * 4] = k.data[i * 4 + 1] = k.data[i * 4 + 2] = v; k.data[i * 4 + 3] = 255; } c.putImageData(k, 0, 0); }), 6);
  }
  { // TEX.vuil: vier soorten ruis in een plaatje. r = wolken, g = strepen omlaag, b = fijn gevlekt, a = midden
    const n = 256, d = new Uint8Array(n * n * 4), T = f => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f(x, y, (y * n + x) * 4); };
    T((x, y, o) => { d[o] = 255 * q(RA, x * 2, y * 2); d[o + 1] = 255 * (.5 * rek(RA, x * 4, y * 2, 64) + .5 * rek(RB, x * 2, y * 2, 32)); d[o + 2] = 255 * q(RB, x * 2 + 1, y * 2); d[o + 3] = 255 * (.6 * q(RA, x * 4, y * 4) + .4 * q(RB, x * 2, y * 2 + 31)); });
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; TEX.vuil = t;
  }
  }
  TEX.dwars = naar(doek(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 2; k++) { g.fillStyle = '#a5a199'; g.fillRect(12, k * 64 + 17, w - 24, 27); g.fillStyle = 'rgba(60,40,30,.5)'; for (const m of [.235, .765]) g.fillRect(m * w - 16, k * 64 + 17, 32, 27); } }), true);
  // Bladerdek met doorzichtige rand
  TEX.blad = naar(doek(512, 512, g => { for (let i = 0; i < 2100; i++) { const a = R() * 6.28, r = Math.pow(R(), .62) * 226, v = (.42 + R() * .6) * (.7 + i / 2100 * .55); g.save(); g.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); g.rotate(R() * 6.3); g.fillStyle = rgb(Math.min(255, 188 * v), Math.min(255, 198 * v), 138 * v); g.beginPath(); g.ellipse(0, 0, 11, 6, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); g.restore(); } }), false);
  TEX.plas = naar(doek(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,150,1)'); q.addColorStop(.35, 'rgba(255,196,120,.5)'); q.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), false);
  { // naadloze ruis voor wolken en verkleuring
    const n = 256, d = new Uint8Array(n * n * 4), rs = []; for (const f of [4, 8, 16, 32, 64]) { const a = new Float32Array(f * f); for (let i = 0; i < a.length; i++) a[i] = R(); rs.push([f, a]); } const s = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, amp = .5; for (const [f, a] of rs) { const u = x / n * f, w = y / n * f, i = u | 0, j = w | 0, p = s(u - i), q = s(w - j), A = (k, l) => a[(l % f) * f + (k % f)]; v += amp * ((A(i, j) * (1 - p) + A(i + 1, j) * p) * (1 - q) + (A(i, j + 1) * (1 - p) + A(i + 1, j + 1) * p) * q); amp *= .5; } const o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = Math.min(255, v * 262); d[o + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; TEX.wolk = t;
  }

  // Kozijnen, deuren, winkelruiten: 6 x 4 vakken. g = kleur, e = verlicht, s = spiegeling (wit = glas)
  const K = 6, L = 4, C = 340, dk = () => { const c = document.createElement('canvas'); c.width = K * C; c.height = L * C; return c; }, dag = dk(), nacht = dk(), glas = dk(), [g, e, s] = [dag, nacht, glas].map(c => c.getContext('2d'));
  for (const q of [e, s]) { q.fillStyle = '#000'; q.fillRect(0, 0, K * C, L * C); }
  const sch = C / 256;
  const vak = (i, f) => { const x = (i % K) * C, y = ((i / K) | 0) * C; for (const q of [g, e, s]) { q.save(); q.beginPath(); q.rect(x, y, C, C); q.clip(); q.translate(x, y); q.scale(sch, sch); } f(); for (const q of [g, e, s]) q.restore(); };
  const vul = (k, x = 0, y = 0, w = 256, h = 256) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
  const ruit = (x, y, w, h, gordijn = 0, plant = 0) => {
    const q = g.createLinearGradient(x, y, x, y + h); q.addColorStop(0, '#3c444a'); q.addColorStop(.5, '#23292d'); q.addColorStop(1, '#171b1e'); g.fillStyle = q; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,108,92,.22)'; g.fillRect(x + w * .1, y + h * .55, w * .35, h * .45); g.fillStyle = 'rgba(210,190,150,.14)'; g.beginPath(); g.arc(x + w * .62, y + h * .3, Math.min(w, h) * .1, 0, 7); g.fill();
    const z = e.createLinearGradient(x, y, x, y + h); z.addColorStop(0, '#f3c98a'); z.addColorStop(1, '#a8672c'); e.fillStyle = z; e.fillRect(x, y, w, h); s.fillStyle = '#fff'; s.fillRect(x, y, w, h);
    if (gordijn) for (const m of [0, 1]) { const gw = w * gordijn, gx = m ? x + w - gw : x; for (let k = 0; k < gw; k += 5) { const v = 190 + Math.sin(k * 1.1) * 28; g.fillStyle = rgb(v, v * .97, v * .9); g.fillRect(gx + k, y, 5, h); } s.fillStyle = 'rgba(0,0,0,.35)'; s.fillRect(gx, y, gw, h); e.fillStyle = 'rgba(110,60,20,.45)'; e.fillRect(gx, y, gw, h); }
    if (plant) for (let k = 0; k < 3; k++) { const px = x + w * (.25 + k * .25); g.fillStyle = '#d9d5cb'; g.fillRect(px - 6, y + h - 15, 12, 15); for (let j = 0; j < 16; j++) { g.fillStyle = rgb(50 + R() * 40, 80 + R() * 50, 40); g.beginPath(); g.ellipse(px + R() * 20 - 10, y + h - 18 - R() * 20, 5, 2.500, R() * 3, 0, 7); g.fill(); } }
    for (const [a, b, c, d, o] of [[x, y, w, 5, .5], [x, y, 4, h, .35], [x + w - 2, y, 2, h, .25]]) { g.fillStyle = `rgba(0,0,0,${o})`; g.fillRect(a, b, c, d); }
  };
  const profiel = (x, y, w, h, kl, b) => { vul(kl, x, y, w, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, w, 2); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + b - 2, y + b - 2, w - 2 * b + 4, 2); g.fillRect(x + b - 2, y + b - 2, 2, h - 2 * b + 4); };
  const lijst = (kl, b) => { vul(kl); return (x0, x1, y0, y1, go, pl) => { const x = x0 * 256, y = y0 * 256, w = (x1 - x0) * 256, h = (y1 - y0) * 256; profiel(x, y, w, h, kl, b); ruit(x + b, y + b, w - 2 * b, h - 2 * b, go, pl); }; };
  const wit = '#ebe9e2', antr = '#3a3f43';
  vak(0, () => { const r = lijst(wit, 9); r(0, .7, 0, 1, .1, 1); r(.67, 1, .27, 1, .16); r(.67, 1, 0, .3); });
  vak(1, () => { const r = lijst(wit, 11); r(0, .52, 0, 1, .17); r(.48, 1, .3, 1, .17); r(.48, 1, 0, .34); });
  vak(2, () => lijst(wit, 19)(0, 1, 0, 1, .2)); vak(3, () => { const r = lijst(wit, 17); r(0, .54, 0, .36); r(.46, 1, 0, .36); r(0, 1, .31, 1, .18, 1); }); vak(4, () => lijst(wit, 28)(0, 1, 0, 1));
  vak(5, () => lijst(antr, 17)(0, 1, 0, 1, .15)); vak(6, () => { const r = lijst(antr, 8); r(0, .36, 0, 1, .13); r(.34, 1, 0, 1, 0, 1); });
  const deur = (kl, f) => { vul(wit); profiel(16, 56, 224, 200, kl, 14); ruit(18, 10, 220, 36); f(); g.fillStyle = '#c9c6bd'; g.fillRect(206, 156, 14, 5); g.fillRect(208, 150, 4, 18); vul('#55534e', 0, 251, 256, 5); };
  vak(7, () => deur('#33503f', () => { ruit(80, 80, 96, 74); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; g.strokeRect(62, 176, 132, 58); })); vak(8, () => deur('#36506f', () => { ruit(60, 80, 136, 30); g.fillStyle = 'rgba(0,0,0,.24)'; for (let k = 0; k < 4; k++) g.fillRect(50, 130 + k * 27, 150, 3); })); vak(9, () => deur('#6f4a36', () => { for (let k = 1; k < 6; k++) { g.fillStyle = 'rgba(30,14,6,.45)'; g.fillRect(16 + k * 37, 58, 3, 196); } ruit(106, 84, 44, 44); }));
  vak(10, () => { vul(antr); profiel(12, 10, 232, 246, '#5a6064', 6); ruit(172, 28, 36, 206); g.fillStyle = '#cfcfcb'; g.fillRect(146, 84, 6, 92); });
  vak(11, () => { vul('#d9d6cd'); for (let k = 0; k < 8; k++) { vul(k % 2 ? '#c9c6bd' : '#cfccc3', 8, 8 + k * 31, 240, 30); vul('rgba(0,0,0,.35)', 8, 37 + k * 31, 240, 2); } });
  vak(12, () => { vul('#454b4e'); vul('#d8d4c8', 5, 5, 246, 40); ruit(8, 54, 158, 190, 0, 0); ruit(174, 54, 76, 198); g.fillStyle = 'rgba(235,215,180,.2)'; for (let k = 0; k < 6; k++) g.fillRect(18 + k * 24, 180 - (k % 3) * 20, 17, 64 + (k % 3) * 20); });
  const boog = q => { q.beginPath(); q.moveTo(24, 252); q.lineTo(24, 78); q.quadraticCurveTo(38, 24, 128, 4); q.quadraticCurveTo(218, 24, 232, 78); q.lineTo(232, 252); q.closePath(); };
  vak(13, () => { vul('#b9a88f'); boog(g); g.fillStyle = '#252d33'; g.fill(); g.save(); boog(g); g.clip(); const kl = ['#5d7480', '#7c8674', '#8a7660', '#6b6e80', '#55656c', '#93897a']; for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.globalAlpha = .55; g.fillStyle = kl[(R() * 6) | 0]; g.fillRect(24 + x * 26, y * 16, 24.500, 14.500); } g.restore(); g.fillStyle = '#b9a88f'; g.fillRect(123, 6, 10, 246); boog(e); e.fillStyle = '#b57f3a'; e.fill(); e.fillStyle = '#000'; e.fillRect(123, 0, 10, 256); boog(s); s.fillStyle = '#666'; s.fill(); });
  vak(14, () => { vul('#b9a88f'); vul('#54382a', 16, 14, 224, 242); g.fillStyle = 'rgba(15,6,0,.55)'; for (let k = 1; k < 8; k++) g.fillRect(16 + k * 28, 14, 3, 242); g.fillRect(125, 14, 6, 242); g.fillStyle = '#26262a'; for (const y of [56, 200]) { g.fillRect(16, y, 88, 7); g.fillRect(152, y, 88, 7); } });
  vak(15, () => { const r = lijst(wit, 10); r(0, .5, 0, 1, .16); r(.5, 1, 0, 1, .16); g.fillStyle = '#999'; g.fillRect(118, 130, 4, 24); g.fillRect(134, 130, 4, 24); });
  vak(16, () => { for (let k = 0; k < 14; k++) { vul(k % 2 ? '#8b9194' : '#959b9e', 0, k * 18.300, 256, 17); vul('rgba(0,0,0,.3)', 0, k * 18.300 + 17, 256, 1.500); } ruit(40, 74, 60, 26); ruit(156, 74, 60, 26); });
  vak(17, () => { vul('#1a2230'); }); vak(18, () => { const r = lijst(antr, 11); r(0, .5, 0, 1, .08); r(.5, 1, 0, 1); });
  vak(19, () => { vul('#ecebe5'); g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fillStyle = '#20303c'; g.fill(); g.strokeStyle = '#e6d8a4'; g.lineWidth = 7; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); g.stroke(); } g.lineWidth = 9; g.beginPath(); g.moveTo(128, 50); g.lineTo(128, 128); g.lineTo(78, 100); g.stroke(); });
  vak(20, () => { vul('#d8d4c9'); vul('#5b5f55', 16, 12, 224, 244); for (let k = 1; k < 7; k++) vul('rgba(0,0,0,.35)', 16 + k * 32, 12, 3, 244); vul('#bbb', 208, 140, 14, 6); }); vak(21, () => { vul('#3a3c39'); for (let k = 0; k < 8; k++) vul('rgba(0,0,0,.4)', k * 32, 0, 3, 256); });
  vak(22, () => { const r = lijst('#6e7579', 9); for (let k = 0; k < 3; k++) r(k / 3, (k + 1) / 3, 0, 1); }); vak(23, () => lijst('#4a4e50', 18)(0, 1, 0, 1));
  TEX.kozijn = naar(dag, false); TEX.kozijnLicht = naar(nacht, false); TEX.kozijnGlas = naar(glas, false, false);
  TEX.uvKozijn = i => { const x = i % K, y = (i / K) | 0, m = 1 / 1024; return [x / K + m, 1 - (y + 1) / L + m, (x + 1) / K - m, 1 - y / L - m]; };
  paar('paneel', 256, 256, .8, (q, h, w) => { q.fillStyle = '#9aa1a6'; q.fillRect(0, 0, w, w); q.fillStyle = '#141b29'; q.fillRect(4, 4, w - 8, w - 8); q.strokeStyle = 'rgba(130,150,180,.3)'; for (let k = 1; k < 6; k++) { q.beginPath(); q.moveTo(4 + k * 41.500, 4); q.lineTo(4 + k * 41.500, w - 4); q.stroke(); } for (let k = 1; k < 10; k++) { q.beginPath(); q.moveTo(4, 4 + k * 25); q.lineTo(w - 4, 4 + k * 25); q.stroke(); } });

  TEX.nummer = naar(doek(1024, 1024, q => { q.fillStyle = '#0b4ea2'; q.fillRect(0, 0, 1024, 1024); q.fillStyle = '#fff'; q.strokeStyle = '#fff'; q.lineWidth = 2; q.textAlign = 'center'; q.textBaseline = 'middle'; for (let i = 0; i < 256; i++) { const x = (i % 16) * 64, y = ((i / 16) | 0) * 64; q.strokeRect(x + 4, y + 4, 56, 56); q.font = `800 ${i > 99 ? 28 : 36}px Overpass,Arial,sans-serif`; q.fillText(i, x + 32, y + 35); } }), false);
  TEX.uvNummer = i => { const x = i % 16, y = (i / 16) | 0; return [x / 16, 1 - (y + 1) / 16, (x + 1) / 16, 1 - y / 16]; };
  TEX.maakBorden = namen => {
    const kol = 4, rijen = Math.ceil(namen.length / kol), W = 512, H = 100, c = doek(kol * W, rijen * H, q => { q.fillStyle = '#0b4ea2'; q.fillRect(0, 0, kol * W, rijen * H); q.textAlign = 'center'; q.textBaseline = 'middle'; namen.forEach((n, i) => { const x = (i % kol) * W, y = ((i / kol) | 0) * H; q.strokeStyle = '#fff'; q.lineWidth = 4; q.strokeRect(x + 6, y + 6, W - 12, H - 12); q.fillStyle = '#fff'; let f = 58; do { q.font = `600 ${f}px Overpass,Arial,sans-serif`; f -= 2; } while (q.measureText(n).width > W - 48); q.fillText(n, x + W / 2, y + H / 2 + 4); }); });
    return { map: naar(c, false), uv: n => { const i = namen.indexOf(n), x = i % kol, y = (i / kol) | 0; return [x / kol, 1 - (y + 1) / rijen, (x + 1) / kol, 1 - y / rijen]; } };
  };
  TEX.trein = naar(doek(1024, 128, (q, w, h) => { q.fillStyle = '#e9b91c'; q.fillRect(0, 0, w, h); q.fillStyle = '#24407e'; q.fillRect(0, 92, w, 36); q.fillStyle = '#1b2227'; q.fillRect(16, 26, w - 32, 38); q.fillStyle = '#e9b91c'; for (let k = 0; k < 14; k++) q.fillRect(16 + k * 72, 26, 5, 38); q.fillStyle = '#b8900f'; for (const x of [250, 740]) q.fillRect(x, 18, 3, 80), q.fillRect(x + 44, 18, 3, 80); }), false);
}
