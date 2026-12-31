// GROND: de echte luchtfoto als ondergrond, van dichtbij gemengd met scherp materiaal (klinker, tegel, asfalt, gras ...).
// Lagen foto: grof (hele kaartblad, 2 m per pixel, altijd geladen), midden (500 m tegels, 50 cm), fijn (125 m tegels, 12 cm) en op de computer scherp (62,5 m, 6 cm).
// De foto is schoongemaakt door src/prep_grond.py: zes jaargangen samen, zonder auto's, slagschaduw en omgeklapte daken.
// Midden en fijn staan elk in een texture-array met een vast aantal plekken: zo is het videogeheugen begrensd en is er per blok maar 1 tekenaanroep.
// De kleur komt uit de foto, het patroon en relief uit de textuur van de klasse gedeeld door haar gemiddelde kleur.
// Wordt aangeroepen vanuit bouwWereld (wereld.js); is dus geen losse module en werkt ook als er maar een module geladen wordt.
'use strict';
const GRONDLAGEN = ['asfalt', 'klinker', 'betonsteen', 'tegel', 'beton', 'grind', 'gras', 'aarde', 'akker', 'schors', 'zand', 'kunststof', 'tegel_half', 'grasklinker']; // volgorde in de detail-array
// gefotografeerde lagen: naam -> breedte van het plaatje in meters
const FOTOLAAG = { asfalt: 2.5, klinker: 1.6, betonsteen: 1.6, tegel: 1.5, tegel_half: 1.8, grind: 1.5, gras: 2.8, aarde: 3, beton: 2.8, schors: 2 };
// klasse -> [detail-laag, kracht kleur, kracht relief, soort]; soort 0 = vast, 1 = zacht (gras of aarde naar de foto), 2 = erf (alles naar het masker), 3 = grasklinker
const GRONDKLASSE = {
  asfalt: ['asfalt', .75, .5, 0], klinker: ['klinker', .62, .9, 0], betonsteen: ['betonsteen', .62, .9, 0], tegel: ['tegel_half', .7, .9, 0], perron: ['tegel', .7, .8, 0], beton: ['beton', .7, .5, 0],
  grind: ['grind', .8, .9, 0], ballast: ['grind', .9, 1, 0], grasklinker: ['grasklinker', .8, .9, 0], gras: ['gras', .9, .9, 1], weide: ['gras', .9, .9, 1], oever: ['gras', .95, .9, 1], riet: ['gras', .95, .9, 1], fruit: ['gras', .9, .9, 1], sloot: ['gras', .95, .9, 1],
  heester: ['aarde', .85, .9, 1], bos: ['aarde', .85, .9, 1], aarde: ['aarde', .8, .8, 1], akker: ['aarde', .8, .9, 0], schors: ['schors', .85, .9, 0], zand: ['zand', .6, .5, 0], kunststof: ['kunststof', .6, .3, 0], erf: ['tegel', .7, .9, 2]
};

// Kleur van de bestrating: de zon van de foto (winter, laag) maakt in de tegels alles 6 tot 12% te rood en 5% te weinig blauw; gemeten in tien tegels tegen de foto van 2025. Rood asfalt en klinkers blijven rood.
const GRONDTINT = { asfalt: [.93, 1, 1.03], tegel: [.93, 1, 1.05], perron: [.93, 1, 1.05], beton: [.93, 1, 1.05], betonsteen: [.94, 1, 1.05], klinker: [.97, 1, 1.03], grind: [.96, 1, 1.03], erf: [.95, 1, 1.04] };
// Buiten de scherpe foto's ligt alleen de zomerfoto van 25 cm (groen-paarse waas): daar een vaste kleur per soort, het gemiddelde uit het dorp (lineair)
const GRONDVAST = { asfalt: [.145, .143, .139], tegel: [.153, .147, .137], perron: [.153, .147, .137], klinker: [.142, .121, .107], betonsteen: [.172, .160, .146], beton: [.2, .195, .185], grasklinker: [.13, .135, .10], grind: [.19, .175, .15] };
// Bestrating en asfalt van de grond, per beeldpunt berekend (draait in een werker, dus alles staat binnen de functie). Geeft { kleur, relief }: kleur = wortel van (lineaire kleur gedeeld
// door het gemiddelde), 127,5 = gemiddeld; relief = [helling x, helling y, hoogte, 255], hoogte 0 = onderin de voeg. Maten in millimeters: voeg 3 tot 4 mm, zoals in het echt.
// Verdeling van de stenen moet gelijk blijven aan gSteen in de shader: 'keper' = 10 x 20 cm in keperverband (16 x 16 vakken), 'tegel' = 30 x 30 (n x n, half = elke laag een halve tegel verschoven).
const GRONDSTEEN = {
  klinker: { soort: 'keper', maat: 1.6, voeg: 1.75, bol: 7, diepte: 5, vorm: [4, 16, 16, 0], kl: [[138, 111, 98], [128, 103, 92], [143, 119, 105], [119, 99, 93], [134, 115, 105], [146, 122, 107], [114, 98, 95], [140, 107, 93], [131, 111, 100]], vlek: .22, korrel: .17, scheef: .5 },
  betonsteen: { soort: 'keper', maat: 1.6, voeg: 1.6, bol: 4.5, diepte: 4.5, vorm: [4, 16, 16, 0], kl: [[143, 140, 135], [137, 134, 129], [148, 144, 138], [132, 129, 125], [142, 137, 130]], vlek: .12, korrel: .2, scheef: .3 },
  tegel_half: { soort: 'tegel', maat: 1.8, n: 6, half: 1, voeg: 1.7, bol: 3.5, diepte: 4.5, vorm: [1, 6, 6, .5], kl: [[150, 148, 142], [146, 144, 138], [156, 153, 146], [142, 140, 135], [152, 149, 141]], vlek: .11, korrel: .16, scheef: .6 },
  tegel: { soort: 'tegel', maat: 1.5, n: 5, half: 0, voeg: 1.7, bol: 3.5, diepte: 4.5, vorm: [1, 5, 5, 0], kl: [[150, 148, 142], [146, 144, 138], [156, 153, 146], [142, 140, 135], [152, 149, 141]], vlek: .11, korrel: .16, scheef: .6 },
  asfalt: { soort: 'asfalt', maat: 2, diepte: 1.6 }
};
function grondSteen(o, N) {
  const H = new Float32Array(N * N), C = new Float32Array(N * N * 3), mm = o.maat * 1000 / N, m = N - 1;
  const hash = (a, b, c) => { let h = Math.imul(a + 1013, 374761393) + Math.imul(b + 57, 668265263) + Math.imul(c + 7, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const ruis = (f, z) => { // naadloze zachte ruis met f golven over de tegel, als tabel van N x N
    const u = new Float32Array(N * N), g = new Float32Array(f * f); for (let i = 0; i < f * f; i++) g[i] = hash(i % f, i / f | 0, z);
    const ix = new Int32Array(N), iy = new Int32Array(N), t = new Float32Array(N); for (let x = 0; x < N; x++) { const p = x / N * f, i = p | 0, q = p - i; ix[x] = i; iy[x] = (i + 1) % f; t[x] = q * q * (3 - 2 * q); }
    for (let y = 0; y < N; y++) { const a = ix[y] * f, b = iy[y] * f, s = t[y]; for (let x = 0; x < N; x++) { const c = g[a + ix[x]], d = g[a + iy[x]], e = g[b + ix[x]], h = g[b + iy[x]]; u[y * N + x] = (c + (d - c) * t[x]) * (1 - s) + (e + (h - e) * t[x]) * s; } }
    return u; };
  const LT = Float32Array.from({ length: 4096 }, (_, i) => Math.pow(i / 4080, 2.2)), lin = v => LT[v > 0 ? v * 16 | 0 : 0], fijn = new Float32Array(N * N); for (let i = 0; i < N * N; i++) fijn[i] = hash(i & m, i / N | 0, 3);
  const mid = ruis(Math.min(256, N >> 1), 5), wolk = ruis(48, 9), groot = ruis(11, 13);
  if (o.soort === 'asfalt') {
    // bitumen met steenslag van 3 tot 8 mm, dicht op elkaar en vlak gereden: weinig verschil in helderheid
    for (let i = 0; i < N * N; i++) { const v = 80 + 12 * (mid[i] - .5) + 9 * (fijn[i] - .5); C[i * 3] = v; C[i * 3 + 1] = v; C[i * 3 + 2] = v * .985; H[i] = .25 + .2 * mid[i]; }
    const n = Math.round(o.maat * o.maat * 1e6 * .62 / 24); for (let k = 0; k < n; k++) { const cx = hash(k, 1, 21) * N, cy = hash(k, 2, 22) * N, w = hash(k, 3, 23), r = (1.5 + 2.5 * w * w) / mm, v = 88 + 42 * Math.pow(hash(k, 4, 24), 1.7), t = hash(k, 5, 25), z = .4 + .5 * hash(k, 6, 26), R = Math.max(.5, r), e = .7 + .3 * hash(k, 7, 27);
      const vol = Math.min(1, r / .5); // kleiner dan een beeldpunt: naar verhouding minder zichtbaar
      for (let y = Math.ceil(cy - R); y <= cy + R; y++) for (let x = Math.ceil(cx - R); x <= cx + R; x++) { const d = Math.hypot(x - cx, (y - cy) / e) / R; if (d > 1) continue; const i = (y & m) * N + (x & m); if (z < H[i]) continue; const q = vol * Math.min(1, (1 - d) * 2.2 + .35); H[i] += (z - H[i]) * q; C[i * 3] += (v * (t < .12 ? 1.05 : 1) - C[i * 3]) * q; C[i * 3 + 1] += (v - C[i * 3 + 1]) * q; C[i * 3 + 2] += (v * (t < .12 ? .93 : .985) - C[i * 3 + 2]) * q; } }
    for (let i = 0; i < N * N; i++) { const f = .96 + .05 * groot[i] + .03 * wolk[i]; C[i * 3] *= f; C[i * 3 + 1] *= f; C[i * 3 + 2] *= f; }
  } else {
    const keper = o.soort === 'keper', vak = keper ? N / 16 : N / o.n, B = keper ? 100 : 300, nk = keper ? 16 : o.n, M = o.maat * 1000, j = o.voeg, E = new Float64Array(nk * nk * 24); // E = eigenschappen per steen
    for (let c = 0; c < nk * nk; c++) { const h = k => hash(c % nk, c / nk | 0, 40 + k), k = o.kl[h(9) * o.kl.length | 0], w = (h(13) - .5) * .05; E.set([j * (.75 + .5 * h(1)), j * (.75 + .5 * h(2)), j * (.75 + .5 * h(3)), j * (.75 + .5 * h(4)), h(5) < (keper ? .1 : .14) ? 1 : 0, h(6) < .5 ? 0 : 1, h(7) < .5 ? 0 : 1, (keper ? 9 : 14) * (.6 + h(8)), k[0] * (1 + w), k[1], k[2] * (1 - w), h(10) * N | 0, h(11) * N | 0, .9 + .2 * h(12), h(14) - .5, h(15) - .5, .06 * h(16)], c * 24); }
    const rond = keper ? 4 : 3;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; let cx = Math.floor(x / vak), cy = Math.floor(y / vak), W = B, D = B, u, w;
      if (keper) { const q = (cx - cy + 16) & 3; if (q === 1) cx--; else if (q === 2) cy--; if (q < 2) W = 200; else D = 200; u = (x + .5) * mm - cx * B; w = (y + .5) * mm - cy * B; cx &= 15; cy &= 15; }
      else { const v = o.half && cy % 2 ? .5 : 0; cx = Math.floor(x / vak - v); u = (x + .5) * mm - (cx + v) * B; cx = (cx + nk) % nk; w = (y + .5) * mm - cy * B; }
      const e = (cy * nk + cx) * 24, a = Math.min(u - E[e], W - E[e + 1] - u), c = Math.min(w - E[e + 2], D - E[e + 3] - w), mi = mid[i], f = fijn[i]; let d = a < rond && c < rond ? rond - Math.sqrt((rond - a) * (rond - a) + (rond - c) * (rond - c)) : Math.min(a, c); d -= .7 * (mi - .3); // afstand tot de rand van de steen, een beetje rafelig
      if (E[e + 4]) { const p = u - W * E[e + 5], q = w - D * E[e + 6]; d = Math.min(d, (Math.sqrt(p * p + q * q) - E[e + 7]) * .5 + 1.2); } // afgestoten hoek
      const raak = Math.min(1, Math.max(0, d / mm + .5)); let t = Math.min(1, Math.max(0, d) / o.bol); t = t * (2 - t); // raak = hoeveel van dit beeldpunt steen is
      const wa = wolk[(((y + E[e + 11]) & m) * N) + ((x + E[e + 12]) & m)], put = f > .985 ? .74 : f < .02 ? 1.16 : 1, li = E[e + 13] * (.86 + .14 * t) * (1 + (wa - .5) * o.vlek * 2) * (1 + (f - .5 + mi - .5) * o.korrel) * put, v = 66 + 22 * f + 14 * mi, onder = .12 + .1 * f;
      C[i * 3] = v * 1.05 + (E[e + 8] * li - v * 1.05) * raak; C[i * 3 + 1] = v * .97 + (E[e + 9] * li - v * .97) * raak; C[i * 3 + 2] = v * .86 + (E[e + 10] * li - v * .86) * raak;
      H[i] = onder + (.3 + .5 * t + o.scheef * .12 * (E[e + 14] * (u / W - .5) + E[e + 15] * (w / D - .5)) + E[e + 16] + (f - .5) * .05 + (mi - .5) * .06 - onder) * raak;
    }
  }
  const som = [0, 0, 0]; for (let i = 0; i < N * N * 3; i++) som[i % 3] += C[i] = lin(C[i]); const g = som.map(v => N * N / v), kleur = new Uint8Array(N * N * 4), relief = new Uint8Array(N * N * 4), D = o.diepte / (2 * mm); let lo = 9, hi = -9; for (const h of H) { if (h < lo) lo = h; if (h > hi) hi = h; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, q = i * 4; for (let k = 0; k < 3; k++) kleur[q + k] = Math.min(255, 127.5 * Math.sqrt(C[i * 3 + k] * g[k]) + .5); kleur[q + 3] = relief[q + 3] = 255;
    const dx = (H[y * N + ((x - 1) & m)] - H[y * N + ((x + 1) & m)]) * D, dy = (H[((y + 1) & m) * N + x] - H[((y - 1) & m) * N + x]) * D, l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1); relief[q] = dx * l + 128; relief[q + 1] = dy * l + 128; relief[q + 2] = 255 * Math.min(1, (H[i] - lo) / (hi - lo) * 1.25); }
  return { kleur, relief };
}

// Haal de scans op terwijl de kaart wordt uitgepakt. Alleen een ontbrekende
// laag heeft een procedurele vervanger nodig. Dezelfde bitmaps gaan direct
// naar de twee texture-arrays, zonder een tweede upload naar de videokaart.
function laadGrondlagen(zuinig) {
  if (!self.FOTO || FOTO.uit) return Promise.resolve({});
  return Promise.all(Object.entries(FOTOLAAG).map(async ([naam, maat]) => {
    const v = 'grond_' + naam + (zuinig ? '_m' : '');
    const [k, n] = await Promise.allSettled([FOTO.beeld(v + '_k.webp'), FOTO.beeld(v + '_n.jpg')]);
    if (k.status === 'fulfilled' && n.status === 'fulfilled')
      return [naam, { l: GRONDLAGEN.indexOf(naam), naam, maat, k: k.value, n: n.value }];
    k.value?.close(); n.value?.close();
    console.warn('Geen grondscan, gebruik getekende laag', naam);
    return [naam, null];
  })).then(Object.fromEntries);
}
async function maakGrond(K, STUK, vooraf) {
  // STUK: [{ k: klasse, b: blok, P: Float32Array wereldpunten, I: index, h: Uint8Array legrichting of null, d: Uint16Array afstand (2 mm) tot de snijlijn in een bocht of null }]
  const { THREE, scene, TEX, mobiel } = K, TEST = /test/.test(location.hash), NK = Object.keys(GRONDKLASSE);
  const IDX = await (await fetch('grond.json')).json();
  const plaatje = async (naam, o) => { const r = await fetch(naam); if (!r.ok) throw new Error(naam + ' ' + r.status); return createImageBitmap(await r.blob(), o); };

  // ---------- grove laag: textuur en leesbare kopie voor K.fotoKleur
  const g = IDX.grof, gb = await plaatje(g.bestand), KW = gb.width >> (mobiel ? 1 : 0), KH = gb.height >> (mobiel ? 1 : 0);
  const kd = document.createElement('canvas'); kd.width = KW; kd.height = KH; const kg = kd.getContext('2d', { willReadFrequently: true }); kg.drawImage(gb, 0, 0, KW, KH); const kp = kg.getImageData(0, 0, KW, KH).data; kd.width = kd.height = 0;
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }
  K.fotoKleur = (x, y) => { const i = Math.min(KW - 1, Math.max(0, (x - g.x0) / (g.x1 - g.x0) * KW | 0)), j = Math.min(KH - 1, Math.max(0, (g.y1 - y) / (g.y1 - g.y0) * KH | 0)), q = (j * KW + i) * 4; return [lin[kp[q]], lin[kp[q + 1]], lin[kp[q + 2]]]; };
  const GROF = new THREE.Texture(gb); GROF.flipY = false; GROF.colorSpace = THREE.SRGBColorSpace; GROF.anisotropy = 8; GROF.needsUpdate = true;

  // ---------- detail: kleur gedeeld door gemiddelde (wortel, 0.5 = gemiddeld) en relief, per laag
  const zuinig = mobiel, DM = zuinig ? 512 : 1024;
  const pixels = t => { // rgba van een textuur, verkleind naar DM x DM
    const b = t.image, W = b.width, H = b.height, d = b.data || b.getContext('2d').getImageData(0, 0, W, H).data; if (W === DM && H === DM) return d;
    const u = new Uint8ClampedArray(DM * DM * 4), n = Math.max(1, W / DM | 0), m = Math.max(1, H / DM | 0), f = W / DM, g = H / DM;
    for (let y = 0, q = 0; y < DM; y++) for (let x = 0; x < DM; x++, q += 4) { let r = 0, a = 0, c = 0, e = 0; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = (((y * g | 0) + j) * W + (x * f | 0) + i) * 4; r += d[o]; a += d[o + 1]; c += d[o + 2]; e += d[o + 3]; } const k = n * m; u[q] = r / k; u[q + 1] = a / k; u[q + 2] = c / k; u[q + 3] = e / k; }
    return u; };
  // stenen, tegels en asfalt tekenen we zelf, met voegen op ware grootte (de textuur van texturen.js heeft bredere voegen en grover asfalt)
  const scans = await (vooraf || laadGrondlagen(zuinig));
  const cFoto = document.createElement('canvas'); cFoto.width = cFoto.height = DM;
  const fotoContext = cFoto.getContext('2d', { willReadFrequently: true });
  const schrijf = (doel, bitmap, offset) => {
    fotoContext.drawImage(bitmap, 0, 0, DM, DM); bitmap.close();
    doel.set(fotoContext.getImageData(0, 0, DM, DM).data, offset);
  };
  const STEEN = {}; { const w = self.WERKER || (async (f, ...a) => f(...a)); await Promise.all(Object.entries(GRONDSTEEN).map(async ([n, o]) => { if (scans[n]) return; let r; try { r = await w(grondSteen, o, DM); } catch (e) { r = grondSteen(o, DM); } STEEN[n] = r; })); }
  const NL = GRONDLAGEN.length, DK = new Uint8Array(DM * DM * 4 * NL), DN = new Uint8Array(DM * DM * 4 * NL), wortel = new Float32Array(256), VORM = GRONDLAGEN.map(() => new THREE.Vector4(0, 1, 1, 0)); for (let i = 0; i < 256; i++) wortel[i] = Math.sqrt(lin[i]);
  for (const [l, naam] of GRONDLAGEN.entries()) {
    const o = l * DM * DM * 4, n = DM * DM;
    if (scans[naam]) {
      const vorm = GRONDSTEEN[naam]?.vorm || TEX[naam]?.userData?.vorm;
      if (vorm) VORM[l].set(...vorm);
      schrijf(DK, scans[naam].k, o); schrijf(DN, scans[naam].n, o);
      await K.adem(); continue;
    }
    if (STEEN[naam]) { DK.set(STEEN[naam].kleur, o); DN.set(STEEN[naam].relief, o); if (GRONDSTEEN[naam].vorm) VORM[l].set(...GRONDSTEEN[naam].vorm); STEEN[naam] = null; continue; }
    const c = TEX[naam] && pixels(TEX[naam]); if (!c) { DK.fill(128, o, o + n * 4); DN.fill(128, o, o + n * 4); continue; }
    const vo = TEX[naam].userData && TEX[naam].userData.vorm; if (vo) VORM[l].set(...vo);
    let r = 0, gr = 0, b = 0; for (let i = 0; i < c.length; i += 4) { r += lin[c[i]]; gr += lin[c[i + 1]]; b += lin[c[i + 2]]; } const f = [127.5 / Math.sqrt(r / n), 127.5 / Math.sqrt(gr / n), 127.5 / Math.sqrt(b / n)]; // gedeeld door het gemiddelde: de foto bepaalt de kleur
    for (let i = 0, q = o; i < c.length; i += 4, q += 4) { DK[q] = Math.min(255, wortel[c[i]] * f[0]); DK[q + 1] = Math.min(255, wortel[c[i + 1]] * f[1]); DK[q + 2] = Math.min(255, wortel[c[i + 2]] * f[2]); DK[q + 3] = 255; }
    const m = TEX[naam + 'N'] && pixels(TEX[naam + 'N']); for (let i = 0, q = o; i < n; i++, q += 4) { DN[q] = m ? m[i * 4] : 128; DN[q + 1] = m ? m[i * 4 + 1] : 128; DN[q + 2] = m ? Math.max(0, m[i * 4 + 3] * 2 - 255) : 255; DN[q + 3] = 255; } // blauw = hoogte (0 = voeg, 255 = bovenkant)
    await K.adem();
  }
  const arr = d => { const t = new THREE.DataArrayTexture(d, DM, DM, NL); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = mobiel ? 4 : 8; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const DETAIL = arr(DK), RELIEF = arr(DN);
  self.FOTO?.zetToneel(scene); // foto's in de daken (materialen.js)

  // ---------- fototegels rond de speler, elk in een eigen plek van een texture-array
  const WB = 32, WH = 64, WIJS = new Uint8Array(WB * WH * 4), WT = new THREE.DataTexture(WIJS, WB, WH); let wijsY = 0; WT.needsUpdate = true; // per laag een vak onder elkaar
  const WF = new Uint8Array(IDX.fijn.nx * IDX.fijn.ny * 4), WFT = new THREE.DataTexture(WF, IDX.fijn.nx, IDX.fijn.ny); WFT.needsUpdate = true; // zelfde wijzers van alleen de fijne laag, voor mod_groen.js
  class Laag {
    constructor(d, plekken, straal, srgb, px, bestand, tegels) {
      Object.assign(this, d, { plekken, straal, srgb, px, bestand }); this.t = new Map(); this.vrij = [...Array(plekken).keys()]; this.tex = new THREE.DataArrayTexture(null, px, px, plekken); this.gl = null; this.tegels = tegels || null;
      this.w = d.nx ? WIJS : null; this.y0w = d.nx ? wijsY : 0; if (d.nx && bestand !== 'grondm_') wijsY += d.ny;
    }
    maak(R) { // videogeheugen in een keer vastleggen
      const gl = R.getContext(), p = R.properties.get(this.tex); this.gl = gl.createTexture(); p.__webglTexture = this.gl; p.__webglInit = true; R.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.gl);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(this.px) + 1, this.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, this.px, this.px, this.plekken);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
      const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(mobiel ? 6 : 12, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      this.t.clear(); this.vrij = [...Array(this.plekken).keys()]; WIJS.fill(0); WT.needsUpdate = true; WF.fill(0); WFT.needsUpdate = true;
    }
    zet(R, plek, beeld) { const gl = R.getContext(); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.gl); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); beeld.data ? gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, plek, this.px, this.px, 1, gl.RGBA, gl.UNSIGNED_BYTE, beeld.data) : gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, plek, this.px, this.px, 1, gl.RGBA, gl.UNSIGNED_BYTE, beeld); }
    zetMips(R, plek, l) { const gl = R.getContext(); l.forEach((b, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i + 1, 0, 0, plek, b.width, b.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, b.data || b)); } // de verkleinde versies, buiten beeld gemaakt
    mip(R) { const gl = R.getContext(); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.gl); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    gewenst(x, y) { const l = []; for (let i = Math.max(0, Math.floor((x - this.straal - this.x0) / this.maat)); i < this.nx && this.x0 + i * this.maat < x + this.straal; i++) for (let j = Math.max(0, Math.floor((y - this.straal - this.y0) / this.maat)); j < this.ny && this.y0 + j * this.maat < y + this.straal; j++) { if (this.tegels && !this.tegels.has(i + '_' + j)) continue; const a = this.x0 + i * this.maat, b = this.y0 + j * this.maat, d = Math.hypot(Math.max(a - x, 0, x - a - this.maat), Math.max(b - y, 0, y - b - this.maat)) + .002 * Math.hypot(a + this.maat / 2 - x, b + this.maat / 2 - y); if (d < this.straal) l.push([d, i, j]); } return l.sort((a, b) => a[0] - b[0]).slice(0, this.plekken); }
    vak(t) { return ((this.y0w + t.j) * WB + t.i) * 4; }
    wis(k) { const t = this.t.get(k); if (!t) return; if (t.plek >= 0) this.vrij.push(t.plek); this.t.delete(k); const q = this.vak(t); WIJS[q] = WIJS[q + 1] = 0; WT.needsUpdate = true; if (this.bestand === 'grond_') { WF[(t.j * this.nx + t.i) * 4 + 1] = 0; WFT.needsUpdate = true; } }
  }
  const F = IDX.fijn, Mi = IDX.midden, Sc = !zuinig && IDX.scherp || null, tegelset = d => d && d.tegels ? new Set(d.tegels.map(t => t.join('_'))) : null, FT = tegelset(F);
  const fijn = new Laag(F, zuinig ? 9 : 48, zuinig ? 120 : 360, true, F.px, 'grond_', FT), midden = new Laag(Mi, zuinig ? 6 : 14, zuinig ? 520 : 1000, true, Mi.px, 'grondb_'), maskerL = new Laag(F, fijn.plekken, 0, false, F.mpx, 'grondm_');
  const scherp = Sc ? new Laag(Sc, 64, 190, true, Sc.px, 'grondx_', tegelset(Sc)) : null, LAGEN = scherp ? [midden, fijn, scherp] : [midden, fijn]; // scherp: 6 cm per pixel, tot 160 m en alleen op de computer

  // ---------- materiaal: zelfde soort als de rest (volgt materialen.js), kleur en normaal uit onze eigen shader
  const soort = K.M.asfalt.constructor, U = { grof: { value: GROF }, grofR: { value: new THREE.Vector4(g.x0, g.y0, 1 / (g.x1 - g.x0), 1 / (g.y1 - g.y0)) }, detail: { value: DETAIL }, relief: { value: RELIEF }, ruisG: { value: TEX.wolk }, wijsT: { value: WT }, vormL: { value: VORM }, ver: { value: new THREE.Vector2(zuinig ? 14 : 34, zuinig ? 44 : 105) },
    fijnT: { value: fijn.tex }, fijnW: { value: WFT }, fijnY: { value: fijn.y0w }, midY: { value: midden.y0w }, fijnN: { value: new THREE.Vector2(F.nx, F.ny) }, midN: { value: new THREE.Vector2(Mi.nx, Mi.ny) }, ...(scherp ? { schT: { value: scherp.tex }, schY: { value: scherp.y0w }, schN: { value: new THREE.Vector2(Sc.nx, Sc.ny) }, schR: { value: new THREE.Vector4(Sc.x0, Sc.y0, Sc.maat, Sc.rand / Sc.px) } } : {}), fijnR: { value: new THREE.Vector4(F.x0, F.y0, F.maat, F.rand / F.px) }, midT: { value: midden.tex }, midR: { value: new THREE.Vector4(Mi.x0, Mi.y0, Mi.maat, Mi.rand / Mi.px) }, maskT: { value: maskerL.tex },
    gKop: { value: Array.from({length:6},()=>new THREE.Vector4(0,0,0,0)) },
    sneeuw: { value: 0 }, nat: { value: 0 }, sterkte: { value: 1 }, // helderheid van de foto als materiaalkleur
    kl: { value: NK.map(k => new THREE.Vector4(GRONDLAGEN.indexOf(GRONDKLASSE[k][0]), GRONDKLASSE[k][1], GRONDKLASSE[k][2], GRONDKLASSE[k][3])) }, maatL: { value: GRONDLAGEN.map(n => 1 / (GRONDSTEEN[n] ? GRONDSTEEN[n].maat : K.MAAT[n] || 3)) }, vastK: { value: NK.map(k => new THREE.Vector3(...(GRONDVAST[k] || [-1, 0, 0]))) }, tintK: { value: NK.map(k => new THREE.Vector3(...(GRONDTINT[k] || [1, 1, 1]))) } };
  cFoto.width = cFoto.height = 1;
  for (const q of Object.values(scans)) if (q) {
    U.maatL.value[q.l] = 1 / q.maat;
    for (const v of U.kl.value) if (v.x === q.l && (q.naam === 'asfalt' || q.naam === 'grind')) v.y = 1;
  }
  K.grondFoto = Promise.resolve(Object.keys(FOTOLAAG).every(naam => !!scans[naam]));
  K.grondU = U; K.grondEcht = true; // foto's zijn geijkte materiaalkleur, ook wat K.fotoKleur en de graspollen eruit lezen
  const opties = { color: 0xffffff }; if (soort.name === 'MeshStandardMaterial' || soort.name === 'MeshPhysicalMaterial') Object.assign(opties, { roughness: .94, metalness: 0 });
  const mat = new soort(opties);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 soort;attribute float snede;attribute float laagte;varying float vKom;flat varying vec2 vS;varying highp vec3 vWg;varying highp float vSn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWg=position;vS=soort;vSn=snede;vKom=laagte;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
flat varying vec2 vS;varying highp vec3 vWg;varying highp float vSn;uniform vec3 vastK[${NK.length}],tintK[${NK.length}];
uniform sampler2D grof,wijsT,ruisG;uniform highp sampler2DArray fijnT,midT,maskT,detail,relief${scherp ? ',schT' : ''};uniform vec4 grofR,fijnR,midR;uniform vec2 fijnN,midN,ver;uniform float fijnY,midY;uniform vec4 kl[${NK.length}];uniform float maatL[${NL}];uniform vec4 vormL[${NL}];uniform float sterkte;
${scherp ? 'uniform vec4 schR;uniform vec2 schN;uniform float schY;' : ''}
vec2 gNorm;float gRuw;vec2 gWater;uniform float nat,sneeuw;varying float vKom;uniform vec4 gKop[6];
#define RU(m) textureGrad(ruisG,p*(m),dx*(m),dy*(m)).r
// laag van een tegelset opzoeken: xy = plek in de tegel, z = plek in de array, w = zichtbaarheid (inladen)
vec4 gTegel(float y0,vec2 n,vec4 r,vec2 p){vec2 q=(p-r.xy)/r.z,t=floor(q);if(t.x<0.||t.y<0.||t.x>=n.x||t.y>=n.y)return vec4(0.);vec4 i=texelFetch(wijsT,ivec2(t)+ivec2(0,int(y0+.5)),0);q-=t;q.y=1.-q.y;return vec4(q*(1.-2.*r.w)+r.w,floor(i.r*255.+.5),i.g);}
vec3 gToeval(vec2 c){vec3 p=fract(c.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
// Onregelmatige dijkstenen, met een smalle voeg en afgeronde rand.
// Alleen op de open verharding van het buitentalud, buiten de parkeerplaatsen.
vec4 schansSteen(vec2 p,float korrel,float voet){
  vec2 pos=mat2(.831,-.556,.556,.831)*p*2.83;
  vec2 basis=floor(pos),q=fract(pos),rand=vec2(0.),naast=vec2(0.);
  float a=9.,b=9.,tint=.5;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 h=vec2(float(i),float(j));
    vec3 n=gToeval(h+basis);
    vec2 r=h+.148+.704*n.xy-q;
    float e=dot(r,r);
    if(e<a){b=a;naast=rand;a=e;rand=r;tint=n.z;}
    else if(e<b){b=e;naast=r;}
  }
  float naad=sqrt(b)-sqrt(a)+(korrel-.5)*.043;
  vec2 richting=normalize(naast-rand+1e-5);
  float dek=1.-smoothstep(.049,.311,voet);
  float f=(.69+.66*tint)*(.56+.44*smoothstep(-.02,.108,naad))*(.811+.381*korrel);
  vec2 helling=richting*.32*(1.-smoothstep(.0,.159,naad));
  return vec4(mix(1.,f,dek),helling*dek,tint);
}
// elke steen wordt een willekeurige andere steen uit de textuur: xy = verschuiving, z = toeval van deze steen (vorm: 1 = tegels, 4 = keper; zie texturen.js)
vec3 gSteen(vec2 u,vec4 v){vec2 c=floor(u*v.yz);vec3 t;
  if(v.x<1.5){c.x=floor(u.x*v.y-v.w*mod(c.y,2.));t=gToeval(c);float j=floor(t.y*v.z);return vec3((floor(t.x*v.y)+v.w*mod(j,2.))/v.y,j/v.z,t.z);}
  float m=mod(c.x-c.y,4.);if(m>.5&&m<1.5)c.x-=1.;else if(m>1.5&&m<2.5)c.y-=1.;
  t=gToeval(c);float j=floor(t.y*16.);return vec3((j+4.*floor(t.x*4.))/16.,j/16.,t.z);}`)
      .replace('#include <map_fragment>', `
{ vec2 p=vec2(vWg.x+${CX.toFixed(1)},${CY.toFixed(1)}-vWg.z),dx=dFdx(p),dy=dFdy(p);float af=length(vViewPosition),sx=dFdx(vSn),sy=dFdy(vSn);highp vec3 gx=dFdx(vWg),gy=dFdy(vWg);
  int KN=int(vS.x+.5);bool wand=KN>63;if(wand)KN-=64;vec4 k=kl[KN];
  // ---- foto
  vec4 f=gTegel(fijnY,fijnN,fijnR,p);vec3 kleur=vec3(0.);vec3 msk=vec3(-1.);vec2 fl=vec2(1.,-1.);
  if(f.w<.999){ vec4 m=gTegel(midY,midN,midR,p);vec3 c=vec3(0.);
    if(m.w<.999){vec2 q=(p-grofR.xy)*grofR.zw;c=textureGrad(grof,vec2(q.x,1.-q.y),dx*grofR.zw*fl,dy*grofR.zw*fl).rgb;}
    if(m.w>0.){float e=(1.-2.*midR.w)/midR.z;c=mix(c,textureGrad(midT,m.xyz,dx*e*fl,dy*e*fl).rgb,m.w);} kleur=c; }
  if(f.w>0.){float e=(1.-2.*fijnR.w)/fijnR.z;kleur=mix(kleur,textureGrad(fijnT,f.xyz,dx*e*fl,dy*e*fl).rgb,f.w);}
  ${scherp ? 'if(af<165.){vec4 m=gTegel(schY,schN,schR,p);m.w*=1.-smoothstep(120.,160.,af);if(m.w>0.){float e=(1.-2.*schR.w)/schR.z;kleur=mix(kleur,textureGrad(schT,m.xyz,dx*e*fl,dy*e*fl).rgb,m.w);}}' : ''}
  if(wand){ // steile kant (steiler dan 50 graden): een foto van boven geeft daar strepen. Neem de kleur over een meter uitgesmeerd en trek die naar gras
    vec4 m=gTegel(midY,midN,midR,p);float e=(1.-2.*midR.w)/midR.z,w=max(1.2,max(length(dx),length(dy)));vec2 q=(p-grofR.xy)*grofR.zw;
    kleur=textureGrad(grof,vec2(q.x,1.-q.y),vec2(2.*grofR.z,0.),vec2(0.,2.*grofR.w)).rgb;if(m.w>0.)kleur=mix(kleur,textureGrad(midT,m.xyz,vec2(w*e,0.),vec2(0.,w*e)).rgb,m.w);
    kleur=mix(kleur,clamp(dot(kleur,vec3(.3,.6,.1)),.03,.13)*vec3(.82,1.13,.42),.6); }
  { vec3 t=tintK[KN];if(k.w>1.5)t=mix(t,vec3(1.),smoothstep(.0,.05,(2.*kleur.g-kleur.r-kleur.b)/(kleur.r+kleur.g+kleur.b+.01)));float l=dot(kleur,vec3(.3,.6,.1));kleur*=t;kleur*=l/max(dot(kleur,vec3(.3,.6,.1)),1e-4); }
  { float bu=max(max(smoothstep(1183.,1197.,p.x),1.-smoothstep(401.,415.,p.y)),max(1.-smoothstep(-372.,-360.,p.x),smoothstep(1985.,1997.,p.y)));if(bu>0.){ // buiten de scherpe foto's (oostelijk van x 1185, zuidelijk van y 413)
    if(k.w<.5){if(vastK[KN].x>0.){ // bestrating: vaste kleur per soort, alleen de grove helderheid komt uit de foto
      vec2 q=(p-grofR.xy)*grofR.zw;vec3 c=textureGrad(grof,vec2(q.x,1.-q.y),vec2(9.*grofR.z,0.),vec2(0.,9.*grofR.w)).rgb;float l=dot(vastK[KN],vec3(.3,.6,.1));kleur=mix(kleur,vastK[KN]*clamp(dot(c,vec3(.3,.6,.1))/l,.85,1.12),bu*.94);}}
    else {float gr=(2.*kleur.g-kleur.r-kleur.b)/(kleur.r+kleur.g+kleur.b+.01),l=dot(kleur,vec3(.3,.6,.1));bool er=k.w>1.5; // erf en berm: de paarse en oranje zweem van de zomerfoto naar grijs, in de berm naar gras
      kleur=mix(kleur,er?min(l,.24)*vec3(1.03,1.,.91):min(l,.16)*vec3(.86,1.14,.46),bu*(er?.85:.6)*(1.-smoothstep(er?.0:.04,er?.05:.13,gr)));} } }
  // De buitendijk bij het Praathuis, bepaald langs de richting van de deur.
  // Het voetpad en de band bovenaan behouden hun eigen klinkerverband.
  bool kust=!wand && p.x>1140. && p.x<1575. && p.y>1540. && p.y<1910.;
  float steen=0.;
  if(kust){
    vec2 s=mat2(.571395,.820675,.820675,-.571395)*(p-vec2(1356.375,1745.888));
    float kern=1.-smoothstep(68.,88.,abs(s.x));
    float nat=1.-smoothstep(.86,2.38,vWg.y);
    float ouder=RU(.17),slib=RU(.035);
    if(k.x>9.5 && k.x<10.5){
      // Droog schelpenzand en een donkere rand waar het tij komt.
      float breed=1.-smoothstep(1.16,1.81,vWg.y+.27*(ouder-.5));
      vec3 zand=mix(vec3(.44,.398,.311),vec3(.195,.161,.099),breed);
      kleur=mix(kleur,zand*(.68+.46*ouder+.17*slib),.79);
    }else if(k.x>1.5 && k.x<2.5){
      float buiten=max(1.-smoothstep(-10.,-7.5,s.y),smoothstep(30.,33.,s.x));
      steen=buiten*kern;
      float aanslag=smoothstep(.45,.739,ouder*.78+slib*.22+.18*nat);
      vec3 basis=mix(vec3(.143,.137,.125),vec3(.086,.098,.053),aanslag);
      kleur=mix(kleur,basis*(.73+.26*ouder+.26*slib)*(1.-nat*.44),steen*.93);
    }
    if(k.x>12.5)kleur=mix(kleur,vec3(.155,.153,.116)*(.65+.58*ouder+.125*slib),kern*.57);
  }
  // Houd witte markeringen en rood asfalt intact.
  if(!wand && k.x<.5 && k.w<.5){
    float grijs=1.-smoothstep(.035,.12,abs(kleur.r-kleur.g)+abs(kleur.g-kleur.b));
    kleur*=1.-.19*grijs*(1.-smoothstep(.24,.48,kleur.g));
  }
  gNorm=vec2(0.);gRuw=0.;gWater=vec2(0.);
  if(nat>.0 && !wand && k.w<.5 && (k.x<4.5||k.x==12.)){
    float film=nat*(1.-smoothstep(58.,145.,af));
    float tegel=step(2.5,k.x);
    vec3 vlakN=normalize(cross(gx,gy));
    float helling=length(vlakN.xz);
    // Regen op steen of asfalt. De voegen behouden hun eigen kleur.
    float p1=RU(.038),p2=RU(.118),p3=RU(.397),p4=RU(1.48);
    float kom=.54*p1+.31*p2+.12*p3+.03*p4+vKom*.103;
    float plas=smoothstep(.549,.596,kom)*(1.-smoothstep(.016,.09,helling));
    plas*=1.-.52*tegel;
    film*=mix(.72,1.,smoothstep(.27,.64,p1*.45+p2*.55))*(1.-.42*tegel);
    gWater=vec2(film,plas);
    kleur*=1.-film*(mix(.53,.37,step(.5,k.x))+.23*plas);
  }
  // ---- detail van dichtbij
  float zicht=1.-smoothstep(ver.x,ver.y,af);
  if(zicht>0.){
    float laag=k.x,kr=k.y,rl=k.z,h=vS.y,n1=RU(.11),n2=RU(.93),n3=RU(.017),stil=0.;
    if(wand){ // gras langs de wand, onderaan aarde: coordinaten langs de wand en de hoogte
      vec3 n=abs(cross(gx,gy));if(n.x>n.z){p=vWg.zy;dx=vec2(gx.z,gx.y);dy=vec2(gy.z,gy.y);}else{p=vWg.xy;dx=gx.xy;dy=gy.xy;}
      laag=vWg.y-vS.y<.05+.22*n1?7.:6.;h=0.;kr=.85;rl=.45; }
    else if(k.w<.5){if(f.w>.5){float e=(1.-2.*fijnR.w)/fijnR.z;vec3 m=textureGrad(maskT,f.xyz,vec2(max(.7*e,abs(dx.x)*e),0.),vec2(0.,max(.7*e,abs(dy.y)*e))).rgb;stil=smoothstep(.10,.42,m.r+.6*m.g);}} // stil = langs begroeiing, waar bijna niemand loopt of rijdt
    else { // gras, aarde of bestrating naar masker en foto
      if(f.w>.5){float e=(1.-2.*fijnR.w)/fijnR.z;msk=textureGrad(maskT,f.xyz,dx*e*fl,dy*e*fl).rgb;} else {float g=(kleur.g*2.-kleur.r-kleur.b)/(kleur.r+kleur.g+kleur.b+.02);msk=vec3(smoothstep(.0,.16,g),smoothstep(.02,.2,(kleur.r-kleur.b)/(kleur.r+kleur.b+.01))*.7,.5);}
      msk.rg+=(n2+n1*.5-.75)*.22;
      bool zacht=msk.r+msk.g>.5||k.w<1.5;if(zacht&&msk.r>=msk.g){laag=6.;h=0.;kr=.8;rl=.6;}
      else if(zacht){laag=k.w>1.5&&dot(kleur,vec3(.33))>.12&&msk.r<.25?5.:7.;h=0.;kr=.85;rl=.9;} // lichte losse grond op een erf = grind; in berm en talud gewoon aarde
      else {laag=msk.b>.55?1.:3.;stil=smoothstep(.15,.5,msk.r+msk.g);}
    }
    if(kust && laag>12.5){
      // De openingen in de grasbetonstenen zijn deels opgevuld.
      float bedekking=smoothstep(.083,.78,n1*.52+n2*.18+n3*.3);
      kr*=mix(.67,.14,bedekking);
      rl*=mix(.71,.22,bedekking);
    }
    if(steen>.0){kr*=1.-steen*.89;rl*=1.-steen*.86;}
    int L=int(laag+.5);float s=maatL[L];float ch=cos(h),sh=sin(h);mat2 dr=mat2(ch,-sh,sh,ch);vec2 u=dr*p*s*fl,ux=dr*dx*s*fl,uy=dr*dy*s*fl;
    vec3 d;vec3 r;vec4 vo=vormL[L];
    if(vo.x>.5&&vSn<.105&&vSn>=0.&&L!=13){ // streklaag: een rij stenen dwars op de weg waar het verband in een bocht van richting wisselt
      vec2 q=dr*p,qx=dr*dx,qy=dr*dy;bool lx=abs(abs(sx)-abs(qx.x))+abs(abs(sy)-abs(qy.x))<abs(abs(sx)-abs(qx.y))+abs(abs(sy)-abs(qy.y)); // lx: de lijn staat dwars op q.x
      vec2 a=lx?vec2(q.y,vSn):vec2(q.x,vSn),ax=vec2(lx?qx.y:qx.x,sx),ay=vec2(lx?qy.y:qy.x,sy);float id=floor(a.x/.21);vec3 t=gToeval(vec2(id,7.+floor(h*40.)));float j=floor(t.y*16.);vec2 m=vec2(10./.21/16.*.2,1./.105/16.);
      laag=L==1?1.:2.;vec3 c=vec3((vec2(j+4.*floor(t.x*4.),j)+vec2(fract(a.x/.21)*2.,a.y/.105))/16.,laag);d=textureGrad(detail,c,ax*m,ay*m).rgb*(.965+.07*t.z);r=textureGrad(relief,c,ax*m,ay*m).rgb;d=4.*d*d;d=mix(vec3(1.),d,kr)*(.94+.12*n1);
    } else
    if(vo.x>.5){ // stenen: elke steen een willekeurige andere, van ver weg hele tegels verschoven over passende voegen
      vec2 c=floor(u);vec2 z=L==3||L==12?vec2(0.):floor(fract(sin(vec2(dot(c,vec2(12.9898,78.233)),dot(c,vec2(39.346,11.135))))*43758.5453)*4.)*.25;
      float w=smoothstep(.28,.6,max(length(ux*vo.yz),length(uy*vo.yz)));d=vec3(0.);r=vec3(0.);
      if(w<1.){
        vec3 st=gSteen(u,vo);
        vec2 cel=u*vo.yz, oorsprong=floor(cel), breedte=vec2(1.);
        if(vo.x<1.5){
          float sprong=vo.w*mod(oorsprong.y,2.);
          oorsprong.x=floor(cel.x-sprong)+sprong;
        }else{
          float m=mod(oorsprong.x-oorsprong.y,4.);
          if(m<1.5){breedte.x=2.;if(m>.5)oorsprong.x-=1.;}
          else {breedte.y=2.;if(m<2.5)oorsprong.y-=1.;}
        }
        // Spiegel rond het midden van de hele steen, inclusief het tweede
        // halve vak bij een keper. Draai de helling van het reliëf mee.
        vec2 teken=step(vec2(.5),fract(vec2(7.43,17.19)*st.z))*2.-1.;
        vec2 plaats=(cel-oorsprong)/breedte;
        vec2 q=u+st.xy+((teken-1.)*(plaats-.5)*breedte)/vo.yz;
        d=textureGrad(detail,vec3(q,laag),ux*teken,uy*teken).rgb;
        r=textureGrad(relief,vec3(q,laag),ux*teken,uy*teken).rgb;
        r.xy=.5+teken*(r.xy-.5);
        d*=mix(vec3(.903,.915,.936),vec3(1.09,1.065,1.032),st.z);
        // Breuklijnen beperken tot een enkele verweerde steen en uitfilteren op afstand.
        if(st.z<.035 && af<9.){
          float lijn=plaats.x-.45+(plaats.y-.5)*.49+.08*sin(plaats.y*12.+st.z*36.)+.035*sin(plaats.y*27.);
          float scheur=(1.-smoothstep(.003,.022,abs(lijn)))*(1.-smoothstep(2.,8.,af));
          d*=1.-.41*scheur;r.xy+=vec2(.13,.05)*sign(lijn)*scheur;
        }
      }
      if(w>0.){d=mix(d,textureGrad(detail,vec3(u+z,laag),ux,uy).rgb,w);r=mix(r,textureGrad(relief,vec3(u+z,laag),ux,uy).rgb,w);}
      d=4.*d*d;d=mix(vec3(dot(d,vec3(.3,.6,.1))),d,.6);d=mix(vec3(1.),d,kr);
      float vg=1.-smoothstep(.25,.6,r.b),mo=smoothstep(.42,.66,n1*.55+n3*.45)*vg*stil;d*=mix(vec3(1.),vec3(.62,.72,.4),mo*(L==3||L==12?.45:.75)); // mos in de voegen, alleen langs gras en beplanting
      // Fijne voegschaduw en slijtplekken alleen waar de afzonderlijke stenen leesbaar zijn.
      float gebruik=(1.-stil)*smoothstep(.35,.76,n2*.62+n3*.38);
      d*=((.94+.12*n1)*(1.-.24*vg*(1.-w)))*(1.+.07*gebruik*(1.-vg));
      d=mix(d,vec3(dot(d,vec3(.30,.59,.11))),gebruik*.16);
      // Sporen van vocht en algen lopen door van de ene steen naar de volgende.
      float vlek=n1*.54+n2*.18+n3*.28;
      float regenrand=1.-smoothstep(.27,.53,vlek);
      float mos=smoothstep(.555,.74,.29*n1+.43*n2+.28*n3+.09*stil);
      float zoom=smoothstep(.0,.56,vg)*mos*(1.-w)*(.66+.26*stil);
      d*=mix(vec3(1.),vec3(.74,.82,.52),zoom);
      d*=(.82+.36*smoothstep(.32,.68,vlek))*(1.-.15*regenrand);
      r.xy=.5+(r.xy-.5)*(1.+.26*(1.-w));
      r.b=mix(r.b,.23,zoom);
    } else { // natuurlijk: twee verschoven lagen, gemengd met ruis
      float q=RU((s>.4?.034:.021))*9.,i=floor(q),w=smoothstep(.2,.8,fract(q));vec2 a=sin(vec2(3.,7.)*i)*.5,b=sin(vec2(3.,7.)*(i+1.))*.5;float zc=L==0?1.05:1.4;ux*=zc;uy*=zc; // iets zachter: fijne sprietjes en korrels flikkeren anders bij het lopen (asfalt houdt zijn korrel)
     
      d=mix(textureGrad(detail,vec3(u+a,laag),ux,uy).rgb,textureGrad(detail,vec3(u+b,laag),ux,uy).rgb,w);d=.5+(d-.5)*inversesqrt(w*w+(1.-w)*(1.-w)); // mengen zonder dat de korrel vervaagt
      r=textureGrad(relief,vec3(u+(w<.5?a:b),laag),ux,uy).rgb;d=4.*d*d;
      if(L==6){ // gras: pollen en kale plekjes op een grotere schaal, en tint van fris naar dor
        vec2 g=mat2(.8,-.6,.6,.8)*u*.21;vec3 e=textureGrad(detail,vec3(g,laag),ux*.21,uy*.21).rgb;e=4.*e*e;d*=mix(vec3(1.),e,.45);
        d*=mix(vec3(1.10,1.02,.88),vec3(.90,.98,1.06),smoothstep(.25,.75,n1*.5+n3*.5));d*=.86+.28*n2; }
      if(L==0){d*=mix(1.,.93,smoothstep(.60,.63,n3*.7+n1*.3))*(1.+.10*(1.-smoothstep(.004,.012,abs(n3*.7+n1*.3-.615))));  // asfalt: hier en daar een iets donkerder vak met een lichte naad
        // vlekken van een paar decimeter (afgereden, gerepareerd, olie) en dunne gegoten naden van teer
        float vl=RU(.19),vf=RU(.61);d*=.90+.20*smoothstep(.2,.8,vl*.6+vf*.4);
        float tr=abs(RU(.047)-.5+.035*(n2-.5));d*=1.-.19*(1.-smoothstep(.0012,.0045+.8*max(length(dx),length(dy))*.047,tr))*smoothstep(.55,.68,n3*.5+n1*.5);}
      d=mix(vec3(1.),d,kr);
    }
    kleur*=mix(vec3(1.),d,zicht);gNorm=(r.xy*2.-1.)*rl*zicht*(1.+.22*zicht*step(.5,vo.x));gNorm=vec2(ch*gNorm.x-sh*gNorm.y,sh*gNorm.x+ch*gNorm.y);gRuw=(1.-r.b)*zicht;
    if(steen>.0){
      float px=max(length(dx),length(dy));
      vec4 v=schansSteen(p,RU(.91),px);
      kleur*=mix(1.,v.x,steen*zicht);
      gNorm+=mat2(.831,.556,-.556,.831)*v.yz*steen*zicht;
    }
  }
  if(sneeuw>.5 && !wand){
    float vlok=RU(.82), wind=RU(.038);
    float laagje=.86+.099*vlok+.14*wind+.048*RU(.22);
    kleur=mix(kleur,vec3(.69,.754,.816)*laagje,.955);
    gNorm=gNorm*.068+vec2(vlok-.5,RU(1.13)-.5)*.145;
    gRuw=.38;gWater=vec2(0.);
  }
  diffuseColor.rgb*=sterkte*kleur; } // de plaatjes ZIJN al de materiaalkleur (geen waas, geen schaduw): lucht_shaders.js mag hier geen luFoto op loslaten`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 w=normalize(inverseTransformDirection(normal,viewMatrix)+(1.-gWater.y*gWater.x*.96)*(vS.x>63.5?vec3(gNorm.x*.6,gNorm.y*.6+.55,gNorm.x*.6):vec3(gNorm.x,0.,-gNorm.y)*.8));normal=normalize((viewMatrix*vec4(w,0.)).xyz); }`);
    // De lichtkaart geeft aan waar lamplicht valt. Een langwerpige
    // reflectielob volgt de kijkrichting op de straat, niet de schermassen.
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>', `
#ifdef LU_LICHT
  if(gWater.x>.002){
    vec3 oog=normalize(cameraPosition-luWp);
    float plas=gWater.y,film=gWater.x;
    vec3 n=normalize(mix(luWn,vec3(0.,1.,0.),mix(.60,.996,plas)));
    vec3 r=reflect(-oog,n);
    r.y=max(.008,r.y);
    float vlak=1.-clamp(dot(oog,n),.0,1.);
    float fr=.047+.81*pow(vlak,4.);
    float ruw=mix(.37+.05*gRuw,.056,plas);
    vec3 om=luSpiegel(normalize(r),ruw);
    float sterkteSpiegel=film*(.52+.48*plas)*fr;
    outgoingLight=mix(outgoingLight,om,sterkteSpiegel);
    float glans=max(0.,dot(normalize(r),luZonR));
    vec3 bronK=luZonK;
    #if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
      bronK=directLight.color;
    #endif
    outgoingLight+=film*bronK*(.023*pow(glans,70.)+mix(.21,1.9,plas)*pow(glans,mix(380.,2850.,plas)));
    if(luLampK.r>0.){
      vec4 l=texture2D(luLamp,(luWp.xz+vec2(800.,850.))/1600.);
      vec2 asZ=normalize(oog.xz+vec2(.0001));
      vec2 zijde=vec2(-asZ.y,asZ.x);
      float br=mix(.138,.057,plas);
      if(l.w>.00002){
        float openLicht=smoothstep(.00002,.0015,l.w);
        for(int i=0;i<6;i++){
          vec4 lamp=gKop[i];
          if(lamp.w<=0.)break;
          vec3 a=lamp.xyz-luWp;
          float langs=-dot(a.xz,asZ);
          if(langs<.0 || langs>34.)continue;
          float dwars=dot(a.xz,zijde)-dot(n.xz,zijde)*a.y*2.;
          float v=dwars/(mix(.31,.094,plas)+.031*langs);
          float u=(a.y/max(length(a),.2)-oog.y)/mix(.445,.165,plas);
          float kern=exp(-v*v-u*u);
          float strook=smoothstep(.0,1.8,langs)*(1.-smoothstep(20.,34.,langs));
          outgoingLight+=luLampK*film*(.029+.092*plas)*lamp.w*openLicht*
                         strook*kern/(1.+.013*langs*langs);
        }
      }
      for(int i=0;i<3;i++){
        if(i>=luAantal)break;
        vec4 bron=luAuto[2*i],richting=luAuto[2*i+1];
        vec3 d=bron.xyz-luWp;
        float langs=-dot(d.xz,richting.xz);
        if(langs<.2||langs>17.) continue;
        vec2 dwars=vec2(-richting.z,richting.x);
        for(int kant=-1;kant<=1;kant+=2){
          vec3 a=d+vec3(dwars.x,0.,dwars.y)*(richting.w*float(kant));
          float streep=dot(normalize(a).xz+oog.xz,zijde)/br;
          float kegel=1.-smoothstep(.15,.55,abs(dot(a.xz,dwars))/max(langs,.2));
          float zicht=smoothstep(.08,.75,-dot(normalize(a).xz,asZ));
          outgoingLight+=vec3(1.,.945,.84)*luLampK.r*bron.w*film*zicht*kegel*exp(-streep*streep)
             *(.026+.062*plas)*(1.-smoothstep(8.,17.,langs))/(1.+.18*langs*langs);
        }
      }
    }
  }
#endif
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'grond7' + soort.name + (scherp ? 'x' : ''); K.M.grond = mat;

  // ---------- meetkunde: alle klassen van een blok in een mesh
  const per = new Map(); for (const s of STUK) { const k = GRONDKLASSE[s.k] ? s.b : null; if (!k) continue; per.has(k) ? per.get(k).push(s) : per.set(k, [s]); }
  const meshes = [];
  for (const l of per.values()) for (const s of l) { // wanden losmaken: steiler dan 50 graden
    const p = s.P, J = s.I, W = []; let vlakN = 0; for (let t = 0; t < J.length; t += 3) { const a = J[t] * 3, b = J[t + 1] * 3, d = J[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[d] - p[a], wy = p[d + 1] - p[a + 1], wz = p[d + 2] - p[a + 2], y = uz * wx - ux * wz, L = Math.hypot(uy * wz - uz * wy, y, ux * wy - uy * wx); if (L > 1e-7 && Math.abs(y) < .643 * L && Math.max(p[a + 1], p[b + 1], p[d + 1]) - Math.min(p[a + 1], p[b + 1], p[d + 1]) > .06) W.push(t); else vlakN++; }
    s.wand = 0; if (!W.length) continue; const nieuw = new Map(), n0 = p.length / 3, I = new Uint32Array(J.length), bron = []; let q = 0; const isW = new Uint8Array(J.length / 3); for (const t of W) isW[t / 3] = 1;
    for (let t = 0; t < J.length; t += 3) if (!isW[t / 3]) { I[q++] = J[t]; I[q++] = J[t + 1]; I[q++] = J[t + 2]; }
    for (const t of W) for (let i = 0; i < 3; i++) { let v = nieuw.get(J[t + i]); if (v === undefined) { nieuw.set(J[t + i], v = n0 + bron.length); bron.push(J[t + i]); } I[q++] = v; }
    const P = new Float32Array(p.length + bron.length * 3); P.set(p); bron.forEach((b, i) => { for (let k = 0; k < 3; k++) P[(n0 + i) * 3 + k] = p[b * 3 + k]; }); const voet = new Float32Array(bron.length).fill(99); for (let t = vlakN * 3; t < I.length; t += 3) { const y = Math.min(P[I[t] * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]); for (let i = 0; i < 3; i++) voet[I[t + i] - n0] = Math.min(voet[I[t + i] - n0], y); }
    Object.assign(s, { P, I, wand: bron.length, voet, h: s.h && (h => { const u = new Uint8Array(P.length / 3); u.set(h); return u; })(s.h), d: s.d && (h => { const u = new Uint16Array(P.length / 3).fill(32767); u.set(h); return u; })(s.d) });
  }
  for (const l of per.values()) {
    let n = 0, m = 0; for (const s of l) { n += s.P.length / 3; m += s.I.length; } const P = new Float32Array(n * 3), N = new Int8Array(n * 4), S = new Float32Array(n * 2), D = new Float32Array(n), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let v = 0, q = 0;
    for (const s of l) { const c = NK.indexOf(s.k), nn = s.P.length / 3, A = new Float32Array(s.P.length), p = s.P, J = s.I; P.set(p, v * 3); for (let i = 0; i < J.length; i++) I[q++] = J[i] + v;
      for (let t = 0; t < J.length; t += 3) { const a = J[t] * 3, b = J[t + 1] * 3, d = J[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[d] - p[a], wy = p[d + 1] - p[a + 1], wz = p[d + 2] - p[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const o of [a, b, d]) { A[o] += x; A[o + 1] += y; A[o + 2] += z; } }
      for (let i = 0; i < nn; i++) { const o = i * 3, w = i - (nn - s.wand), f = 127 / (Math.hypot(A[o], A[o + 1], A[o + 2]) || 1) * (A[o + 1] < 0 && w < 0 ? -1 : 1), e = (v + i) * 4; N[e] = A[o] * f; N[e + 1] = A[o + 1] * f; N[e + 2] = A[o + 2] * f; S[(v + i) * 2] = w < 0 ? c : c + 64; S[(v + i) * 2 + 1] = w >= 0 ? s.voet[w] : s.h ? s.h[i] / 255 * Math.PI / 2 : 0; D[v + i] = s.d ? s.d[i] * .002 : 65.534; } v += nn; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('soort', new THREE.BufferAttribute(S, 2)); G.setAttribute('snede', new THREE.BufferAttribute(D, 1)); G.setIndex(new THREE.BufferAttribute(I, 1));
    // Per hoekpunt de gemiddelde helling naar zijn buren. Lager dan de
    // omgeving is positief. Een doorgaand talud blijft vrijwel neutraal.
    const kom=new Float32Array(n), gewichten=new Uint16Array(n);
    const rand=(a,b)=>{
      const x=a*3,y=b*3;
      const dx=P[y]-P[x],dz=P[y+2]-P[x+2];
      const lengte=Math.sqrt(dx*dx+dz*dz);
      if(lengte<.12||lengte>12)return;
      const delta=Math.max(-.075,Math.min(.075,(P[y+1]-P[x+1])/lengte));
      kom[a]+=delta; kom[b]-=delta; gewichten[a]++; gewichten[b]++;
    };
    for(let i=0;i<I.length;i+=3){
      const a=I[i],b=I[i+1],c=I[i+2];
      if(S[2*a]>=6)continue; // eerste zes grondklassen zijn verharde oppervlakken
      rand(a,b);rand(b,c);rand(c,a);
    }
    for(let i=0;i<n;i++)kom[i]=Math.max(-1,Math.min(1,kom[i]*45/(gewichten[i]||1)));
    G.setAttribute('laagte',new THREE.BufferAttribute(kom,1));
    const e = new THREE.Mesh(G, mat); e.receiveShadow = true; e.matrixAutoUpdate = false; e.name = 'grond'; scene.add(e); meshes.push(e); await K.adem();
  }

  // ---------- inladen en vrijgeven
  let R = null, tik = 0, bezig = 0;
  const MAXT = TEST ? 16 : mobiel ? 2 : 8, klaar = [], vuil = new Set();
  const sluit = beelden => {
    for (const b of beelden) {
      b.close?.();
      if (b.mips) for (const m of b.mips) m.close?.();
    }
  };
  const start = r => {
    if (R) return;
    R = r;
    for (const l of [maskerL, ...LAGEN]) l.maak(R);
    R.domElement.addEventListener('webglcontextrestored', () => {
      for (const q of klaar) sluit(q[3]);
      klaar.length = 0; vuil.clear(); tik = 0;
      for (const l of [maskerL, ...LAGEN]) l.maak(R);
    });
  };
  for (const m of meshes) m.onBeforeRender = r => { if (!R) start(r); };
  // De werker maakt dezelfde verkleinde lagen als voorheen. Ook het uitlezen
  // van de JPEG gebeurt hier, zodat de renderlus alleen RGBA hoeft te sturen.
  const werk = async e => {
    const { id, namen, o } = e.data;
    const uit = await Promise.allSettled(namen.map(async u => {
      const r = await fetch(u);
      if (!r.ok) throw new Error('tegel');
      const b = await createImageBitmap(await r.blob(), o), mips = [];
      let v = b, behoud = false;
      try {
        for (let n = b.width >> 1; n >= 1; n >>= 1)
          mips.push(v = await createImageBitmap(v, { resizeWidth: n, resizeHeight: n, resizeQuality: 'medium', ...o }));
        if (self.lezer !== null) {
          try {
            const c = self.lezer ||= new OffscreenCanvas(1024, 1024).getContext('2d', { alpha: false, willReadFrequently: true });
            if (c && b.width <= c.canvas.width && b.height <= c.canvas.height && !c.isContextLost?.()) {
              const pixels = a => {
                const { width, height } = a;
                c.drawImage(a, 0, 0);
                return { width, height, data: new Uint8Array(c.getImageData(0, 0, width, height).data.buffer) };
              };
              const rgba = { b: pixels(b), mips: mips.map(pixels) };
              if (!c.isContextLost?.()) return rgba;
            }
          } catch { self.lezer = null; }
        }
        // Zonder uitleescanvas blijven de ImageBitmaps bruikbaar.
        behoud = true;
        return { b, mips };
      } finally {
        if (!behoud) { b.close(); for (const m of mips) m.close(); }
      }
    }));
    const goed = uit.filter(q => q.status === 'fulfilled').map(q => q.value);
    const lagen = goed.flatMap(q => [q.b, ...q.mips]);
    if (goed.length === namen.length) {
      try { postMessage({ id, uit: goed }, lagen.map(q => q.data?.buffer || q)); return; } catch {}
    }
    for (const m of lagen) m.close?.();
    postMessage({ id });
  };
  let WERKER = null, nr = 0;
  const wacht = new Map();
  if (!mobiel && !TEST) {
    const url = URL.createObjectURL(new Blob(['onmessage = ' + werk], { type: 'text/javascript' }));
    try { WERKER = new Worker(url); } catch {} finally { URL.revokeObjectURL(url); }
  }
  if (WERKER) {
    WERKER.onmessage = e => {
      const q = wacht.get(e.data.id);
      wacht.delete(e.data.id);
      if (!e.data.uit) { q?.[1](new Error('tegel')); return; }
      const b = e.data.uit.map(x => Object.assign(x.b, { mips: x.mips }));
      if (q) q[0](b); else sluit(b);
    };
    WERKER.onerror = WERKER.onmessageerror = () => {
      WERKER?.terminate(); WERKER = null;
      for (const q of wacht.values()) q[1](new Error('tegelwerker'));
      wacht.clear();
    };
  }
  const inWerker = (namen, o) => new Promise((ja, nee) => {
    const id = ++nr;
    wacht.set(id, [ja, nee]);
    try { WERKER.postMessage({ id, namen: namen.map(n => new URL(n, document.baseURI).href), o }); }
    catch (e) { wacht.delete(id); nee(e); }
  });
  const zonderWerker = async (namen, o) => {
    const uit = await Promise.allSettled(namen.map(n => plaatje(n, o)));
    const b = uit.filter(q => q.status === 'fulfilled').map(q => q.value);
    if (b.length !== namen.length) { sluit(b); throw new Error('tegel'); }
    return b;
  };
  const laad = async (L, k, t) => {
    bezig++;
    try {
      const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, namen = [L.bestand + k + '.jpg'];
      if (L === fijn) namen.push('grondm_' + k + '.jpg');
      const b = await (WERKER ? inWerker(namen, o) : zonderWerker(namen, o));
      if (L.t.get(k) === t) klaar.push([L, k, t, b]); else sluit(b);
    } catch (e) {
      if (L.t.get(k) === t) { t.fout = 60; t.laadt = false; }
    } finally { bezig--; }
  };
  const plaats = ([L, k, t, b]) => {
    try {
      if (L.t.get(k) !== t) return;
      if (!L.vrij.length) for (const [q, z] of L.t) if (!z.wil && z.plek >= 0) { L.wis(q); break; }
      const p = L.vrij.pop();
      if (p === undefined) { L.t.delete(k); return; }
      t.plek = p;
      [L, maskerL].forEach((q, i) => {
        if (!b[i]) return;
        q.zet(R, p, b[i]);
        if (b[i].mips) q.zetMips(R, p, b[i].mips); else vuil.add(q);
      });
      if (b[0].mips) t.aan = true;
      t.wacht = true;
    } catch (e) {
      if (L.t.get(k) === t) L.wis(k);
      throw e;
    } finally { sluit(b); }
  };
  const ververs = S => { for (const L of LAGEN) { const w = L.gewenst(S.x, S.y); for (const t of L.t.values()) t.wil = false; for (const [, i, j] of w) { const k = i + '_' + j; let t = L.t.get(k); if (!t) L.t.set(k, t = { i, j, plek: -1, licht: 0 }); t.wil = true; } for (const [k, t] of L.t) if (!t.wil && t.plek < 0) L.t.delete(k); } };
  const stuur = S => { for (const L of LAGEN) for (const [, i, j] of L.gewenst(S.x, S.y)) { if (bezig >= MAXT || (!mobiel && !TEST && bezig + klaar.length >= 2 * MAXT)) return; const k = i + '_' + j, t = L.t.get(k); if (!t || t.plek >= 0 || t.laadt) continue; if (t.fout > 0) { t.fout--; continue; } t.laadt = true; laad(L, k, t); } };
  K.opFrame.push((dt, S) => {
    if (!R) return;
    if ((tik -= dt) < 0 || TEST) { tik = mobiel ? .3 : .12; ververs(S); stuur(S); }
    // De werker levert alle niveaus tegelijk. Laat voltooide tegels meteen inkleuren, ook als er nog meer wachten.
    if (klaar.length) { do plaats(klaar.shift()); while (TEST && klaar.length); if (!TEST && !WERKER) return; } // hooguit een tegel per beeld naar de videokaart (testbeelden: alles)
    if (vuil.size) { for (const L of vuil) { L.mip(R); for (const t of L.t.values()) if (t.wacht) { t.wacht = false; t.aan = true; } } vuil.clear(); }
    for (const L of LAGEN) for (const t of L.t.values()) { const q = L.vak(t); if (!t.aan) continue; if (WIJS[q + 1] < 255) { if (t.licht < 255) t.licht = Math.min(255, t.licht + dt * 420); WIJS[q] = t.plek; WIJS[q + 1] = t.licht; WT.needsUpdate = true; if (L === fijn) { const f = (t.j * L.nx + t.i) * 4; WF[f] = t.plek; WF[f + 1] = t.licht; WFT.needsUpdate = true; } } }
  });
  K.grondStand = () => ({ mist: LAGEN.reduce((n, L) => n + [...L.t.values()].filter(t => t.wil && (!t.aan || t.licht < 255)).length, 0), bezig, klaar: klaar.length, fijn: [...fijn.t.values()].filter(t => t.aan).length, midden: [...midden.t.values()].filter(t => t.aan).length });
}

// Een sneeuwdek op het bestaande terrein met extra driehoeken waar zojuist
// gelopen of gereden is. Wereldvaste vakken van 1 meter, één tekenaanroep.
function maakSneeuw(W,scene,compact,rustig) {
  const N=compact?28:44, per=(N+1)**2, max=compact?34:72, mt={value:0};
  const geo=new THREE.BufferGeometry(), vakken=new Map(), vrij=[];
  const xyz=new THREE.BufferAttribute(new Float32Array(max*per*3),3).setUsage(THREE.DynamicDrawUsage);
  const stempel=new THREE.BufferAttribute(new Float32Array(max*per*3),3).setUsage(THREE.DynamicDrawUsage);
  const boven=new THREE.BufferAttribute(new Float32Array(max*per*3),3);
  const ind=new (max*per>65535?Uint32Array:Uint16Array)(max*N*N*6);
  for(let i=0;i<max*per;i++)boven.setY(i,1);
  for(let k=0,o=0;k<max;k++){
    vrij.push(max-1-k);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const a=k*per+j*(N+1)+i,b=a+N+1;
      ind[o++]=a;ind[o++]=a+1;ind[o++]=b;ind[o++]=a+1;ind[o++]=b+1;ind[o++]=b;
    }
  }
  geo.setIndex(new THREE.BufferAttribute(ind,1));geo.setAttribute('position',xyz);
  geo.setAttribute('normal',boven);geo.setAttribute('druk',stempel);geo.setDrawRange(0,0);
  const mat=new W.M.grond.constructor({color:0xffffff,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{
    s.uniforms.sneeuwT=mt;
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      uniform float sneeuwT;attribute vec3 druk;varying vec2 vSpoor;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      float rest=1.-smoothstep(8.,48.,sneeuwT-druk.y);
      vSpoor=vec2(druk.x,druk.z)*rest;
      transformed.y+=max(.0,.046*min(1.,vSpoor.y*2.)-.037*vSpoor.x);`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 vSpoor;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      if(vSpoor.y<.20)discard;
      float diep=max(0.,vSpoor.x);
      diffuseColor.rgb=vec3(.667,.725,.785)*mix(vec3(1.),vec3(.44,.62,.80),diep);
      diffuseColor.rgb*=1.-.19*smoothstep(.04,.44,diep)+.38*max(.0,-vSpoor.x);`)
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      vec3 vlak=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));
      normal=normalize(mix(normal,vlak,.83*smoothstep(.0,.13,abs(vSpoor.x))));`)
      .replace('#include <dithering_fragment>',`#include <dithering_fragment>
      gl_FragColor.a=smoothstep(.20,.99,vSpoor.y)*(.24+.76*smoothstep(.0,.21,abs(vSpoor.x)));`);
  };
  mat.customProgramCacheKey=()=>'sneeuwsporen1';
  const laag=new THREE.Mesh(geo,mat);laag.name='sneeuwsporen';laag.receiveShadow=true;
  laag.frustumCulled=false;laag.renderOrder=-2;scene.add(laag);
  let gebruikt=0,vorige=null,links=1,rest=0,banden=[],auto=null,hoog=0;
  const glad=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function vak(x,y) {
    hoog=mt.value;
    const sleutel=x+','+y;
    let v=vakken.get(sleutel);
    if(v){v.t=mt.value;vakken.delete(sleutel);vakken.set(sleutel,v);return v;}
    if(!vrij.length){
      const oud=vakken.keys().next().value;
      vrij.push(vakken.get(oud).nr);vakken.delete(oud);
    }
    const nr=vrij.pop(),start=nr*per;
    v={nr,start,t:mt.value,nieuw:true};vakken.set(sleutel,v);
    gebruikt=Math.max(gebruikt,nr+1);geo.setDrawRange(0,gebruikt*N*N*6);
    // De ondergrond gebruikt hetzelfde hoogtemodel als de banden. Een grof
    // rooster volstaat voor het profiel van de weg, de afdruk zelf is fijn.
    const z=new Float32Array(25);
    for(let j=0;j<5;j++)for(let i=0;i<5;i++)z[j*5+i]=W.hoogte(x+i*.25,y+j*.25)??-50;
    stempel.array.fill(0,start*3,(start+per)*3);
    for(let j=0,o=start;j<=N;j++)for(let i=0;i<=N;i++,o++){
      const u=i/N,t=j/N,a=Math.min(3,Math.floor(4*u)),b=Math.min(3,Math.floor(4*t));
      const l=b*5+a,f=u*4-a,g=t*4-b;
      const h=(z[l]*(1-f)+z[l+1]*f)*(1-g)+(z[l+5]*(1-f)+z[l+6]*f)*g;
      xyz.setXYZ(o,W.wx(x+u),h,W.wz(y+t));
    }
    return v;
  }
  const vuil=new Set();
  // Positief is samengedrukte sneeuw, negatief de opgeschoven rand.
  function druk(x,y,dx,dy,breed,band,fase) {
    const marge=band?breed+.18:.35;
    for(let b=Math.floor(y-marge);b<=Math.floor(y+marge);b++)
      for(let a=Math.floor(x-marge);a<=Math.floor(x+marge);a++){
        const v=vak(a,b);vuil.add(v);
        const j0=Math.max(0,Math.ceil((y-b-marge)*N)),j1=Math.min(N,Math.floor((y-b+marge)*N));
        const i0=Math.max(0,Math.ceil((x-a-marge)*N)),i1=Math.min(N,Math.floor((x-a+marge)*N));
        for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
          const o=v.start+j*(N+1)+i;
          const px=a+i/N-x,py=b+j/N-y;
          const l=dx*px+dy*py,r=dy*px-dx*py;
          let m,profiel;
          if(band){
            m=Math.hypot(Math.max(0,Math.abs(l)-.062),Math.max(0,Math.abs(r)-breed+.022))-.022;
            profiel=.72+.13*Math.cos(r*122)+.09*Math.sin((l+fase+Math.abs(r)*.62)*87);
          }else{
            // Ronde neus, smallere taille en een afzonderlijke hak.
            const teen=Math.hypot(r,l>.082?l-.082:Math.min(0,l-.012))-.062;
            const hiel=Math.hypot(r,Math.max(0,Math.abs(l+.087)-.013))-.047;
            m=Math.min(teen,hiel,Math.max(Math.abs(r)-.036,Math.abs(l)-.068));
            profiel=.86+.13*Math.cos(l*157+Math.abs(r)*65);
          }
          if(m>.15)continue;
          const vol=1-glad((m-.03)/.12),kuil=(1-glad((m+.023)/.036))*profiel;
          const richel=.28*(1-glad(Math.abs(m-.021)/.031));
          const waarde=kuil-richel,was=stempel.getX(o)*(1-glad((mt.value-stempel.getY(o)-8)/40));
          const nieuw=was>.02||waarde>.02?Math.max(was,waarde):Math.min(was,waarde);
          if(vol>stempel.getZ(o)||Math.abs(nieuw-was)>.001||mt.value-stempel.getY(o)>8)
            stempel.setXYZ(o,nieuw,mt.value,Math.max(vol,stempel.getZ(o)));
        }
      }
  }
  function voet(x,y,springt) {
    if(!vorige||springt||Math.hypot(x-vorige.x,y-vorige.y)>1.8){
      vorige=springt?null:{x,y};rest=0;return;
    }
    const ax=x-vorige.x,ay=y-vorige.y,d=Math.hypot(ax,ay);
    if(d<.003)return;
    const dx=ax/d,dy=ay/d;
    for(let l=.635-rest;l<=d;l+=.635){
      links*=-1;
      druk(vorige.x+dx*l+dy*links*.102,vorige.y+dy*l-dx*links*.102,dx,dy,.066,false,0);
    }
    rest=(rest+d)%.635;vorige.x=x;vorige.y=y;
  }
  function wiel(i,x,y,b,los) {
    const p=banden[i],d=p?Math.hypot(x-p.x,y-p.y):0;
    if(los||!p||d>6){banden[i]=los?null:{x,y,fase:0};return;}
    if(d<.065)return;
    const dx=(x-p.x)/d,dy=(y-p.y)/d;
    for(let j=1,n=Math.ceil(d/.104);j<=n;j++){
      const l=d*j/n;
      druk(p.x+dx*l,p.y+dy*l,dx,dy,b*.49,true,p.fase+l);
    }
    p.x=x;p.y=y;p.fase+=d;
  }
  // Vlokken op vaste wereldposities met een zachte overgang aan de grens.
  const vlokG=new THREE.BufferGeometry(), zaden=new Float32Array((compact?600:1800)*3);
  for(let i=0;i<zaden.length;i++)zaden[i]=Math.sin(i*31.49)*914;
  vlokG.setAttribute('position',new THREE.BufferAttribute(zaden,3));
  const vlokM=new THREE.ShaderMaterial({depthWrite:false,transparent:true,
    uniforms:{tijd:mt,licht:LUCHT.U.luZonK},vertexShader:`
    varying float dek;uniform float tijd;
    void main(){
      vec3 p=position+vec3(.39*tijd+.18*sin(tijd+position.y),-tijd*(.61+.28*fract(position.x)),.12*tijd);
      vec3 r=mod(p-cameraPosition+9.,18.)-9.;
      float d=length(r);
      dek=smoothstep(.35,1.55,d)*(1.-smoothstep(5.,9.,d));
      gl_Position=projectionMatrix*viewMatrix*vec4(r+cameraPosition,1.);
      gl_PointSize=clamp(11./max(d,.1),1.25,4.);
    }`,fragmentShader:`varying float dek;uniform vec3 licht;
    void main(){
      float a=dek*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5)));
      gl_FragColor=vec4(vec3(.48,.58,.7)+min(licht,vec3(2.))*.14,a*.77);
    }`});
  const vlokken=new THREE.Points(vlokG,vlokM);vlokken.frustumCulled=false;vlokken.name='sneeuwvlokken';
  if(!rustig)scene.add(vlokken);
  function stap(dt,S,q,springt) {
    mt.value+=dt;
    if(q!==auto){auto=q;banden=[];vorige=null;}
    if(S.vlieg||S.drone>0||S.foto){vorige=null;banden=[];}
    else if(q){
      q.A.W.forEach((w,i)=>wiel(i,w.kX+W.CX,W.CY-w.kZ,q.G.wielen[i<2?0:1].b,w.los||w.hg==null));
    }else voet(S.x,S.y,springt);
    for(const v of vuil){
      if(v.nieuw){xyz.addUpdateRange(v.start*3,per*3);xyz.needsUpdate=true;v.nieuw=false;}
      stempel.addUpdateRange(v.start*3,per*3);stempel.needsUpdate=true;
    }
    vuil.clear();
    laag.visible=gebruikt>0 && mt.value-hoog<49;
  }
  function weg(){
    for(const o of [laag,vlokken]){o.removeFromParent();o.material.dispose();o.geometry.dispose();}
  }
  return {stap,weg};
}
