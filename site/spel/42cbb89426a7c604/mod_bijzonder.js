// Bijzondere gebouwen: kerken, station, molen, scholen, winkels rond het plein, hallen.
// prep_bijzonder.py levert per gevel een omtrek met openingen (bijzonder.json); hier worden muren met echte uitsparingen,
// kozijnen, roeden, glas, deuren, lateien en dorpels daarvan gemaakt. Maten in de json zijn centimeters.
'use strict';
MODS.push({ naam: 'bijzonder', data: ['bijzonder.json'], async bouw(K, [D]) {
  const { THREE, scene, L, TEX, mobiel, zicht, adem } = K, KOP = D[0], KL = K.kleuren(KOP.kleuren), ST = KOP.stijlen, W = K.WIT, S_ = mobiel ? 512 : 1024;
  const R0 = z => () => (z = (z * 16807) % 2147483647) / 2147483647;
  const doek = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
  const naar = (c, srgb = true, herhaal = true) => { const t = new THREE.CanvasTexture(c); if (herhaal) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const relief = (c, kracht) => { // hoogtekaart -> normal map
    const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, o = new ImageData(w, h), q = o.data;
    for (let y = 0; y < h; y++) { const yb = ((y + h - 1) % h) * w, yo = ((y + 1) % h) * w, r = y * w; for (let x = 0; x < w; x++) { const xl = (x + w - 1) % w, xr = (x + 1) % w, dx = (d[(r + xl) * 4] - d[(r + xr) * 4]) / 255 * kracht, dy = (d[(yo + x) * 4] - d[(yb + x) * 4]) / 255 * kracht, l = Math.sqrt(dx * dx + dy * dy + 1), i = (r + x) * 4; q[i] = (dx / l * .5 + .5) * 255; q[i + 1] = (dy / l * .5 + .5) * 255; q[i + 2] = (1 / l * .5 + .5) * 255; q[i + 3] = 255; } }
    return naar(doek(w, h, g => g.putImageData(o, 0, 0)), false);
  };
  const spik = (g, w, h, n, r, a, s) => { for (let i = 0; i < n; i++) { const v = r() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a * r()})`; g.fillRect(r() * w, r() * h, s * (.5 + r()), s * (.5 + r())); } };

  // ---------- materialen. Metselwerk: 8 stenen x 28 lagen = 1,76 x 1,75 m, elke steensoort met eigen kleuren op hetzelfde relief
  const MAT = {}, SCH = { pan: [2.4, 2.38], plat: [4, 4], damwand: [1.2, 1.2], hout: [1.7, 1.7], beton: [2.2, 2.2], lei: [1.2, 1.2], pleister: [3, 3], grind: [1.6, 1.6], blok: [1.44, 1.3], sandwich: [6, 3], keral: [1.2, 1.2] };
  const lagen = f => { const r = R0(977), bw = S_ / 8, bh = S_ / 28; for (let y = 0; y < 28; y++) for (let k = 0; k < 8; k++) { const x = ((k + (y % 2 ? .5 : 0)) * bw) % S_, v = S_ / 1024 * 3.2, a = [r(), r(), r(), r()]; for (const e of x + bw > S_ ? [0, -S_] : [0]) f(x + e + v + a[0] * v * .4, y * bh + v * .95 + a[1] * v * .35, bw - 2 * v, bh - 1.9 * v, a, k + y * 8); } };
  TEX.bz_steenN = relief(doek(S_, S_, g => { g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, S_, S_); const r = R0(5); lagen((x, y, w, h, a) => { const v = 165 + a[2] * 60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h); }); spik(g, S_, S_, 9000, r, .3, S_ / 340); }), S_ / 460);
  const steen = (naam, kl, voeg, sp = .12) => { const r = R0(naam.length * 131 + 7); TEX['bz_' + naam] = naar(doek(S_, S_, g => { g.fillStyle = voeg; g.fillRect(0, 0, S_, S_); spik(g, S_, S_, 5000, r, .12, S_ / 300);
      lagen((x, y, w, h, a, i) => { g.fillStyle = kl[(a[3] * kl.length) | 0]; g.fillRect(x, y, w, h); const v = a[2]; g.fillStyle = v < .5 ? `rgba(0,0,0,${(.5 - v) * .34})` : `rgba(255,255,255,${(v - .5) * .2})`; g.fillRect(x, y, w, h); void i; }); spik(g, S_, S_, 16000, r, sp, S_ / 260); })); TEX['bz_' + naam + 'N'] = TEX.bz_steenN; SCH[naam] = [1.76, 1.75]; return L('bz_' + naam, {}, { voet: true, vlek: .1, schaal: .06 }); };
  const mk = (naam, w, h, kracht, f) => { const hc = doek(w, h, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); }), kc = doek(w, h, g => f(g, hc.getContext('2d'), R0(w + h + naam.length * 17))); TEX['bz_' + naam] = naar(kc); TEX['bz_' + naam + 'N'] = relief(hc, kracht); };
  const MAAK = {
    bruin: () => steen('bruin', ['#7a5a52', '#6b4d48', '#86645a', '#5f4642', '#8b6c62', '#745650', '#7f5b50'], '#a1978d'),
    donker: () => steen('donker', ['#6a4b40', '#5b4038', '#755347', '#513a34', '#7d5a4b', '#65483e'], '#8c8379'),
    rood: () => steen('rood', ['#8c4032', '#9a4836', '#7c372c', '#a3513d', '#853b2f', '#93453a'], '#93867b'),
    roodbruin: () => steen('roodbruin', ['#7d5143', '#885a4a', '#71483b', '#936555', '#7a4d40', '#694337', '#81574a'], '#9a8f85'),
    geel: () => steen('geel', ['#b39a76', '#a48a67', '#c0a784', '#987f5e', '#b8a07d', '#ac916c'], '#8e8474'),
    beige: () => steen('beige', ['#b3a58d', '#a99b83', '#bcae97', '#9f927c', '#b6a993', '#aea189'], '#968c7d', .1), // grijsbeige winkels aan het plein
    school: () => steen('school', ['#84614f', '#7a5849', '#8f6b58', '#72503f', '#8a6654', '#7e5c4b'], '#9b9084', .1),
    paars: () => steen('paars', ['#7d5f52', '#8a6a5a', '#6d5147', '#937262', '#765a50', '#64493f'], '#978d82'),
    licht: () => steen('licht', ['#cfccc4', '#c3c0b8', '#d8d5cd', '#bbb8b0', '#cac6bd'], '#a7a49d', .08),
    zalm: () => steen('zalm', ['#b98a70', '#c4977c', '#ad7d65', '#cba189', '#b58369', '#a77661'], '#a79c90'),
    grijs: () => steen('grijs', ['#6e6b69', '#7a7673', '#625f5e', '#827e7a', '#585655', '#716c68'], '#8f8b86'),
    wit: () => steen('wit', ['#ebe9e2', '#e8e6df', '#edebe5', '#e6e4dc'], '#dddbd2', .04), // witgeverfde steen
    pleister: () => { mk('pleister', 512, 512, 1.1, (g, q, r) => { g.fillStyle = '#efeee9'; g.fillRect(0, 0, 512, 512); spik(g, 512, 512, 5000, r, .035, 3); spik(q, 512, 512, 12000, r, .3, 2.4); }); return L('bz_pleister', {}, { voet: true, vlek: .05, schaal: .05 }); },
    blok: () => { mk('blok', 512, 512, 1.6, (g, q, r) => { g.fillStyle = '#eeece6'; g.fillRect(0, 0, 512, 512); spik(g, 512, 512, 4000, r, .035, 3); spik(q, 512, 512, 9000, r, .2, 2.4); for (const c of [g, q]) { c.fillStyle = c === g ? 'rgba(90,86,78,.4)' : '#303030'; for (let y = 0; y < 4; y++) { c.fillRect(0, y * 128, 512, 4); for (let x = 0; x < 2; x++) c.fillRect((x * 256 + (y % 2 ? 128 : 0)) % 512, y * 128, 4, 128); } } }); return L('bz_blok', {}, { voet: true, vlek: .06, schaal: .05 }); },
    grind: () => { mk('grind', 512, 512, 2.6, (g, q, r) => { g.fillStyle = '#b5ab98'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 11000; i++) { const v = .72 + r() * .5, x = r() * 512, y = r() * 512, s = 1.5 + r() * 3.5; g.fillStyle = `rgb(${188 * v | 0},${176 * v | 0},${154 * v | 0})`; g.fillRect(x, y, s, s); const e = 90 + r() * 160 | 0; q.fillStyle = `rgb(${e},${e},${e})`; q.fillRect(x, y, s, s); } }); return L('bz_grind', {}, { voet: true, vlek: .12, schaal: .05 }); },
    lei: () => { mk('lei', 512, 512, 2.4, (g, q, r) => { const n = 6, m = 10, w = 512 / n, h = 512 / m; for (let y = 0; y < m; y++) for (let x = -1; x < n; x++) { const v = 88 + r() * 44, X = (x + (y % 2 ? .5 : 0)) * w; g.fillStyle = `rgb(${v | 0},${v * 1.03 | 0},${v * 1.08 | 0})`; g.fillRect(X, y * h, w, h); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(X, y * h, 2, h); g.fillRect(X, y * h + h - 4, w, 4); const e = q.createLinearGradient(0, y * h, 0, y * h + h); e.addColorStop(0, '#555'); e.addColorStop(.92, '#ccc'); e.addColorStop(1, '#222'); q.fillStyle = e; q.fillRect(X, y * h, w - 2, h); if (r() < .16) { g.fillStyle = 'rgba(120,128,84,.35)'; g.fillRect(X, y * h, w, h); } } spik(g, 512, 512, 5000, r, .12, 3); }); return L('bz_lei', { side: THREE.DoubleSide }, { vlek: .16 }); },
    sandwich: () => { mk('sandwich', 256, 256, 2, (g, q, r) => { g.fillStyle = '#efefee'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 24; k++) { g.fillStyle = 'rgba(0,0,0,.04)'; g.fillRect(0, k * 256 / 24, 256, 2); } for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, k * 256 / 3, 256, 3); q.fillStyle = '#202020'; q.fillRect(0, k * 256 / 3, 256, 4); } g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, 2, 256); void r; }); return L('bz_sandwich', {}, { voet: true, vlek: .07 }); },
    glad: () => K.M.glad, hout: () => K.M.plank || K.M.hout, beton: () => K.M.beton, damwand: () => K.M.damwand, pan: () => K.M.pan, plat: () => K.M.plat, metaal: () => K.M.metaal,
    gewelf: () => new THREE.MeshStandardMaterial({ color: '#b9c6c8', vertexColors: true, transparent: true, opacity: .42, roughness: .25, metalness: .1, side: THREE.DoubleSide, depthWrite: false }), // doorzichtige golfplaat van de fietsenstalling
    glas: () => glasMat(false), glasL: () => glasMat(true), blad: () => { const m = new THREE.MeshLambertMaterial({ map: ATL[0], vertexColors: true, side: THREE.DoubleSide }); return m; },
    open: () => new THREE.MeshLambertMaterial({ map: ATL[0], vertexColors: true, alphaTest: .5, side: THREE.DoubleSide }), tekst: () => new THREE.MeshLambertMaterial({ map: TKST, vertexColors: true, alphaTest: .35 }), nummer: () => K.M.nummer };
  const mat = n => MAT[n] || (MAT[n] = MAAK[n]());

  // ---------- platen: 8 x 4 vakken met ruiten (0-15) en deurbladen, luiken, galm (16-31). g = kleur, e = verlicht, s = spiegeling
  const C = mobiel ? 192 : 256, KX = 8, KY = 4; let ATL = null, TKST = null;
  const maakPlaten = () => {
    const [cg, ce, cs] = [0, 0, 0].map(() => { const c = document.createElement('canvas'); c.width = KX * C; c.height = KY * C; return c; }), [g, e, s] = [cg, ce, cs].map(c => c.getContext('2d')); for (const q of [e, s]) { q.fillStyle = '#000'; q.fillRect(0, 0, KX * C, KY * C); }
    let r = R0(31); const vak = (i, f) => { for (const q of [g, e, s]) { q.save(); q.beginPath(); q.rect((i % KX) * C, (i / KX | 0) * C, C, C); q.clip(); q.translate((i % KX) * C, (i / KX | 0) * C); q.scale(C / 100, C / 100); } r = R0(31 + i * 7); f(); for (const q of [g, e, s]) q.restore(); };
    const v = (k, x, y, w, h, q = g) => { q.fillStyle = k; q.fillRect(x, y, w, h); }, donker = (a = '#4a5358', b = '#1c2225') => { const l = g.createLinearGradient(0, 0, 0, 100); l.addColorStop(0, a); l.addColorStop(.6, b); l.addColorStop(1, '#14181a'); v(l, 0, 0, 100, 100); const m = e.createLinearGradient(0, 0, 0, 100); m.addColorStop(0, '#ffd79a'); m.addColorStop(1, '#a86a30'); v(m, 0, 0, 100, 100, e); v('#fff', 0, 0, 100, 100, s); };
    const kamer = () => { v('rgba(150,132,108,.16)', 8, 46, 34, 54); v('rgba(190,176,150,.12)', 55, 30, 26, 30); v('rgba(226,200,150,.2)', 46, 14, 9, 7); }, gord = (x, w, k = [214, 210, 200]) => { for (let i = 0; i < w; i += 2.4) { const f = .84 + Math.sin(i * 1.7) * .12; v(`rgb(${k.map(c => c * f | 0)})`, x + i, 0, 2.6, 100); } v('rgba(255,210,150,.8)', x, 0, w, 100, e); v('rgba(0,0,0,.6)', x, 0, w, 100, s); };
    const plant = (x, h = 18) => { v('#8f5a42', x - 4, 91, 8, 9); for (let i = 0; i < 26; i++) { g.fillStyle = `rgb(${50 + r() * 50 | 0},${84 + r() * 60 | 0},${40 + r() * 20 | 0})`; g.beginPath(); g.ellipse(x + (r() - .5) * 13, 90 - r() * h, 2.6, 1.5, r() * 3, 0, 7); g.fill(); } };
    vak(0, () => { donker(); kamer(); });
    vak(1, () => { donker(); kamer(); for (let i = 0; i < 100; i += 2.2) { const f = 196 + Math.sin(i * 1.3) * 22 | 0; v(`rgba(${f},${f},${f - 6},.86)`, i, 34, 2.4, 66); } v('rgba(255,214,160,.75)', 0, 34, 100, 66, e); v('rgba(0,0,0,.55)', 0, 34, 100, 66, s); });
    vak(2, () => { donker(); kamer(); gord(0, 21); gord(79, 21); plant(50); });
    vak(3, () => { donker('#59636a', '#2b3236'); for (let i = 0; i < 100; i += 5) { const f = 186 + r() * 46 | 0; v(`rgba(${f},${f - 2},${f - 10},.9)`, i + .4, 0, 3.6, 96); } v('rgba(0,0,0,.5)', 0, 0, 100, 100, s); });
    vak(4, () => { donker('#5b6064', '#2f3335'); for (let k = 0; k < 3; k++) { v('rgba(255,248,230,.75)', 14 + k * 28, 8 + k, 16, 2.2); } for (let y = 0; y < 3; y++) { v('rgba(205,198,184,.5)', 4, 44 + y * 17, 92, 1.6); for (let x = 5; x < 95; x += 4 + r() * 5) { const h = 6 + r() * 7; g.fillStyle = `hsla(${r() * 360 | 0},${20 + r() * 30 | 0}%,${36 + r() * 30 | 0}%,.72)`; g.fillRect(x, 44 + y * 17 - h, 3.6, h); } } });
    vak(5, () => { donker('#66717a', '#343b40'); for (let k = 0; k < 4; k++) v('rgba(255,250,235,.7)', 8 + k * 23, 9 + (k % 2) * 4, 15, 2); v('rgba(222,216,200,.35)', 6, 52, 30, 20); for (let k = 0; k < 7; k++) { g.fillStyle = `hsla(${r() * 360 | 0},45%,55%,.6)`; g.fillRect(44 + (k % 4) * 11, 46 + (k / 4 | 0) * 13, 9, 9); } v('rgba(120,96,70,.55)', 0, 82, 100, 18); });
    vak(6, () => { const kl = ['#8f8f68', '#7d8262', '#a39c74', '#6e7a66', '#98906a', '#84886e']; v('#33352c', 0, 0, 100, 100); for (let y = 0; y < 14; y++) for (let x = 0; x < 2; x++) { g.fillStyle = kl[r() * 6 | 0]; g.globalAlpha = .8; g.fillRect(x * 50 + 2, y * 7.15 + .4, 46, 6.4); } g.globalAlpha = 1; for (let y = 0; y < 7; y++) { g.beginPath(); g.moveTo(50, y * 14.3 + 1); g.lineTo(82, y * 14.3 + 7.1); g.lineTo(50, y * 14.3 + 13.2); g.lineTo(18, y * 14.3 + 7.1); g.closePath(); g.fillStyle = y % 2 ? '#8d6a54' : '#5c7480'; g.globalAlpha = .75; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#26271f'; g.lineWidth = .8; g.stroke(); } v('#303030', 0, 0, 100, 100, s); v('#c08a48', 0, 0, 100, 100, e); });
    vak(7, () => { v('#22282a', 0, 0, 100, 100); for (let y = 0; y < 12; y++) for (let x = 0; x < 4; x++) { const f = 88 + r() * 44 | 0; g.fillStyle = `rgb(${f},${f + 6},${f + 2})`; g.fillRect(x * 25 + 1.4, y * 8.33 + .6, 22.4, 7.2); } v('#484848', 0, 0, 100, 100, s); v('#b98544', 0, 0, 100, 100, e); });
    vak(8, () => { donker(); kamer(); v('#d9d3c4', 0, 0, 100, 42); for (let k = 0; k < 9; k++) v('rgba(0,0,0,.1)', 0, k * 4.7, 100, .7); v('#ffd9a4', 0, 0, 100, 42, e); v('#333', 0, 0, 100, 42, s); });
    vak(9, () => { donker(); kamer(); plant(22, 26); plant(52, 16); plant(80, 30); });
    vak(10, () => { donker('#5d666c', '#2a3033'); v('rgba(210,204,190,.3)', 0, 62, 100, 3); for (let k = 0; k < 9; k++) v('rgba(200,196,186,.26)', k * 11, 100 - k * 6, 11, 2.4); });
    vak(11, () => { donker('#b9c2c4', '#94a0a2'); v('rgba(220,228,228,.5)', 0, 0, 100, 100); v('rgba(0,0,0,.45)', 0, 0, 100, 100, s); });
    vak(12, () => { donker('#444c51', '#20262a'); for (let x = 0; x < 100; x += 25) for (let y = 0; y < 100; y += 20) if (r() < .5) v('rgba(170,186,196,.1)', x, y, 25, 20); }); // grote glaswand
    vak(13, () => { donker('#50595d', '#24292c'); gord(0, 100, [205, 200, 186]); });
    vak(14, () => { donker('#3a3f41', '#1b1f20'); for (let k = 0; k < 5; k++) { v('rgba(228,206,160,.32)', 6 + k * 18, 54 + (k % 2) * 8, 15, 46); v('rgba(150,60,50,.4)', 8 + k * 18, 44 + (k % 2) * 8, 10, 9); } v('rgba(255,236,196,.6)', 10, 10, 80, 2); });
    vak(15, () => { donker('#8a9499', '#5e686c'); });
    // vanaf hier grijs/wit: de kleur komt uit de gevel. Geen spiegeling
    vak(16, () => { v('#fff', 0, 0, 100, 100); for (const x of [0, 50.6]) { for (let k = 0; k < 5; k++) { v('rgba(0,0,0,.3)', x + 3, 3 + k * 19.4, 43.4, .9); v('rgba(0,0,0,.42)', x + 3, 20 + k * 19.4, 43.4, .8); v('rgba(255,255,255,.4)', x + 3, 4 + k * 19.4, 43.4, .6); } } v('rgba(0,0,0,.75)', 49.4, 0, 1.2, 100); v('rgba(0,0,0,.25)', 0, 92, 100, 8); });
    vak(17, () => { for (let k = 0; k < 12; k++) { const f = 226 + r() * 26 | 0; v(`rgb(${f},${f},${f})`, k * 8.34, 0, 8.4, 100); v('rgba(0,0,0,.6)', k * 8.34, 0, .7, 100); } v('rgba(0,0,0,.85)', 49.3, 0, 1.4, 100); for (const y of [20, 74]) { v('#1f1f20', 3, y, 38, 2.6); v('#1f1f20', 59, y, 38, 2.6); } });
    vak(18, () => { v('#fff', 0, 0, 100, 100); for (const [x, y, w, h] of [[14, 7, 72, 38], [14, 52, 32, 40], [54, 52, 32, 40]]) { v('rgba(0,0,0,.38)', x, y, w, h); v('#fff', x + 1.6, y + 1.6, w - 2.6, h - 2.6); v('rgba(0,0,0,.09)', x + 5, y + 4, w - 10, h - 8); } });
    vak(19, () => { for (let k = 0; k < 5; k++) { v(k % 2 ? '#f4f4f4' : '#fbfbfb', 0, k * 20, 100, 20); v('rgba(0,0,0,.4)', 0, k * 20 + 19.2, 100, .8); for (let j = 1; j < 6; j++) v('rgba(0,0,0,.06)', 0, k * 20 + j * 3.2, 100, .5); } for (let k = 0; k < 4; k++) { v('#22282b', 7 + k * 22.5, 44, 18, 11); v('#fff', 7 + k * 22.5, 44, 18, 11, s); v('#c98b46', 7 + k * 22.5, 44, 18, 11, e); } });
    vak(20, () => { for (let k = 0; k < 26; k++) { const l = g.createLinearGradient(0, k * 3.85, 0, k * 3.85 + 3.85); l.addColorStop(0, '#fff'); l.addColorStop(1, '#a9a9a9'); v(l, 0, k * 3.85, 100, 3.9); } });
    vak(21, () => { v('#fff', 0, 0, 100, 100); v('rgba(0,0,0,.35)', 9, 5, 82, 90); for (let k = 0; k < 22; k++) { const l = g.createLinearGradient(0, 5 + k * 4.1, 0, 9.1 + k * 4.1); l.addColorStop(0, '#e6e6e6'); l.addColorStop(.7, '#cfcfcf'); l.addColorStop(1, '#3c3c3c'); v(l, 10, 5 + k * 4.1, 80, 4.1); } v('#fff', 9, 47, 82, 5); });
    vak(22, () => { v('#111416', 0, 0, 100, 100); for (let k = 0; k < 9; k++) { const l = g.createLinearGradient(0, k * 11.1, 0, k * 11.1 + 7.5); l.addColorStop(0, '#fff'); l.addColorStop(1, '#8f8f8f'); v(l, 0, k * 11.1, 100, 7.4); } });
    vak(23, () => { v('#fff', 0, 0, 100, 100); v('rgba(0,0,0,.28)', 6, 3, 88, 94); v('#f6f6f6', 7.5, 4.2, 85, 91.5); v('#9a9a9a', 80, 50, 8, 2); }); // vlak metalen deurblad
    vak(24, () => { const l = g.createLinearGradient(0, 0, 0, 100); l.addColorStop(0, '#46525a'); l.addColorStop(1, '#1f2528'); v('#fff', 0, 0, 100, 100); v(l, 10, 5, 80, 78); v('#fff', 10, 5, 80, 78, s); v('#d79c55', 10, 5, 80, 78, e); v('#fff', 10, 50, 80, 5); v('#000', 10, 50, 80, 5, s); v('#c4c4c0', 82, 44, 5, 16); });
    vak(25, () => { v('#fff', 0, 0, 100, 100); for (let k = 0; k < 10; k++) v('rgba(0,0,0,.3)', k * 10, 0, .9, 100); v('rgba(0,0,0,.35)', 0, 12, 100, 1.4); v('rgba(0,0,0,.35)', 0, 84, 100, 1.4); }); // verticale delen
    vak(26, () => { v('#f3eee0', 0, 0, 100, 100); for (let k = 0; k < 6; k++) { v('#2c2d31', k * 16.7, 0, 8.3, 100); } }); // streep zonwering
    vak(27, () => { v('#f7f7f4', 0, 0, 100, 100); g.strokeStyle = '#26272a'; g.lineWidth = 5; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34); g.lineTo(50 + Math.cos(a) * 43, 50 + Math.sin(a) * 43); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(50, 50); g.lineTo(38, 30); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(50, 50); g.lineTo(73, 27); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(50, 50, 47, 0, 7); g.stroke(); });
    vak(28, () => { v('#b43a32', 0, 0, 100, 100); g.fillStyle = '#efeadb'; g.beginPath(); g.moveTo(0, 0); g.lineTo(100, 0); g.lineTo(50, 50); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, 100); g.lineTo(100, 100); g.lineTo(50, 50); g.closePath(); g.fill(); }); // zandloperluik
    vak(29, () => { g.clearRect(0, 0, 100, 100); for (let k = 0; k < 11; k++) { v('#fff', k * 9.8, 0, 1.6, 100); } for (let k = 0; k < 4; k++) v('#fff', 0, k * 32.5, 100, 2.6); }); // wiekhek / hekwerk (doorzichtig)
    vak(30, () => { v('#fff', 0, 0, 100, 100); v('rgba(0,0,0,.28)', 0, 0, 1, 100); v('rgba(0,0,0,.28)', 99, 0, 1, 100); v('rgba(0,0,0,.05)', 1, 92, 98, 8); });
    vak(31, () => { v('#1b2230', 0, 0, 100, 100); });
    ATL = [naar(cg, true, false), naar(ce, true, false), naar(cs, false, false)];
    const T = KOP.teksten || [], n = Math.max(1, T.length); TKST = naar(doek(512, 64 * n, q => { q.clearRect(0, 0, 512, 64 * n); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; T.forEach((t, i) => { q.font = `700 50px ${t[1] ? 'Georgia,serif' : 'Arial,sans-serif'}`; const b = q.measureText(t[0]).width, f = Math.min(1, 496 / b); q.save(); q.translate(256, i * 64 + 34); q.scale(496 / b, 1); void f; q.fillText(t[0], 0, 0); q.restore(); }); }), true, false);
  };
  const glasMat = aan => { const m = K.M.glas.clone(); m.map = ATL[0]; if ('specularMap' in m) m.specularMap = ATL[2]; if ('normalMap' in m) m.normalMap = null; m.vertexColors = true; if ('reflectivity' in m && m.isMeshLambertMaterial) m.reflectivity = .17; if (aan) { m.emissiveMap = ATL[1]; m.emissive = new THREE.Color('#fff'); m.emissiveIntensity = 0; K.opUur.push(n => { m.emissiveIntensity = n * 1.1; }); } const zet = () => { if (K.M.glas.envMap !== m.envMap) { m.envMap = K.M.glas.envMap; m.needsUpdate = true; } }; K.opUur.push(zet); return m; };
  const uvc = i => { const x = i % KX, y = (i / KX) | 0, m = .004; return [(x + m) / KX, 1 - (y + 1 - m) / KY, (x + 1 - m) / KX, 1 - (y + m) / KY]; };
  maakPlaten(); await adem();
  for (const n of KOP.mats) { mat(n); await adem(); }

  // ---------- verzamelbakken per kaartblok, materiaal en zichtafstand (0 = altijd, 1 = klein detail, 2 = middel)
  const VER = [9e9, mobiel ? 100 : 170, mobiel ? 300 : 520], bakken = new Map();
  const bk = (x, y, m, f = 0) => { const q = f === 1 ? 80 : 180, k = m + f + '|' + Math.floor(x / q) + ',' + Math.floor(y / q); let b = bakken.get(k); if (!b) bakken.set(k, b = { m, f, p: [], n: [], u: [], c: [], v: [], i: [], k: 0 }); return b; };
  const pt = (b, p, N, u, v, k, voet) => { b.p.push(p[0], p[1], p[2]); b.n.push(N[0], N[1], N[2]); b.u.push(u, v); b.c.push(k[0], k[1], k[2]); b.v.push(voet); return b.k++; };
  const vier = (b, P, N, U, k, voet = 9) => { const i = b.k; for (let j = 0; j < 4; j++) pt(b, P[j], N, U[j * 2], U[j * 2 + 1], k, voet); b.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const U4 = q => [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]], UL = [0, 0, 1, 0, 1, 1, 0, 1], maal = (k, f) => [k[0] * f, k[1] * f, k[2] * f];

  // ---------- vorm van een opening: 0 recht, 1 rondboog, 2 spitsboog, 3 segmentboog, 4 rond venster. Linksonder beginnen, tegen de klok in
  const NB = mobiel ? 6 : 9;
  const omtrek = (vorm, w, h, r = 0) => { const a = w / 2, P = [[-a, 0], [a, 0]]; if (vorm === 0) return [...P, [a, h], [-a, h]];
    if (vorm === 1) { const z = h - a; for (let i = 0; i <= 2 * NB; i++) { const t = Math.PI * i / (2 * NB); P.push([a * Math.cos(t), z + a * Math.sin(t)]); } return P; }
    if (vorm === 2) { const q = Math.max(1.02, r || 1.1), Rr = w * q, d = Rr - a, top = Math.sqrt(Rr * Rr - d * d), z = h - top, e = Math.atan2(top, d); for (let i = 0; i <= NB; i++) { const t = e * i / NB; P.push([-d + Rr * Math.cos(t), z + Rr * Math.sin(t)]); } for (let i = NB - 1; i >= 0; i--) { const t = e * i / NB; P.push([d - Rr * Math.cos(t), z + Rr * Math.sin(t)]); } return P; }
    if (vorm === 3) { const s = r || w * .13, Rr = (a * a + s * s) / (2 * s), e = Math.asin(a / Rr), z = h - Rr; for (let i = 0; i <= NB; i++) { const t = e - 2 * e * i / NB; P.push([Rr * Math.sin(t), z + Rr * Math.cos(t)]); } return P; }
    const Q = []; for (let i = 0; i < 3 * NB; i++) { const t = 2 * Math.PI * i / (3 * NB) - Math.PI / 2; Q.push([a * Math.cos(t), h / 2 + h / 2 * Math.sin(t)]); } return Q; };
  const hoogteBij = (O, u) => { let t = -9; for (let i = 0; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length]; if ((a[0] - u) * (b[0] - u) <= 0 && Math.abs(a[0] - b[0]) > 1e-6) t = Math.max(t, a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])); } return t; };
  const breedteBij = (O, z) => { let l = 9e9, r = -9e9; for (let i = 0; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length]; if ((a[1] - z) * (b[1] - z) <= 0 && Math.abs(a[1] - b[1]) > 1e-6) { const x = a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]); l = Math.min(l, x); r = Math.max(r, x); } } return [l, r]; };

  // F = gevel: P(s, z, uit) wereldpunt, N normaal, T richting naar rechts
  const opening = (F, o, i) => {
    const [s0, z0, w, h, vorm, si, cel, aan, br] = o, st = ST[si], s = s0 / 100, zb = z0 / 100, B = w / 100, H = h / 100, O = omtrek(vorm, B, H, (br || 0) / 100), n = O.length, d = st.d, kb = st.b, { P, N, T, x, y, mt, k } = F;
    const V = (q, e) => P(s + q[0], zb + q[1], e), nr = (dx, dz) => [T[0] * dx, dz, T[2] * dx], voet = zb - F.zg;
    // dagkant
    const rm = st.rm || mt, rk = st.rk !== undefined ? KL[st.rk] : k, rb = bk(x, y, rm, 2), sc = SCH[rm] || [1, 1];
    if (d > .015) for (let j = 0; j < n; j++) { const a = O[j], b = O[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue; const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; vier(rb, [V(a, 0), V(b, 0), V(b, -d), V(a, -d)], nr(nx, nz), Math.abs(nx) > .7 ? [0, (zb + a[1]) / sc[1], 0, (zb + b[1]) / sc[1], d / sc[0], (zb + b[1]) / sc[1], d / sc[0], (zb + a[1]) / sc[1]] : [(s + a[0]) / sc[0], 0, (s + b[0]) / sc[0], 0, (s + b[0]) / sc[0], d / sc[1], (s + a[0]) / sc[0], d / sc[1]], maal(rk, .92), voet); }
    // kozijn
    const kz = KL[st.k], I = omtrek(vorm, B - 2 * kb, H - 2 * kb, vorm === 3 ? (br || B * 13) / 100 * .92 : (br || 0) / 100).map(q => [q[0], q[1] + kb]), kt = st.t || .05, fb = bk(x, y, 'glad', 2);
    if (kb > .005) for (let j = 0; j < n; j++) { const a = O[j], b = O[(j + 1) % n], c = I[(j + 1) % n], e = I[j]; vier(fb, [V(a, -d), V(b, -d), V(c, -d), V(e, -d)], N, UL, kz); const l = Math.hypot(c[0] - e[0], c[1] - e[1]); if (l > .02 && (vorm === 0 || !mobiel)) vier(fb, [V(e, -d), V(c, -d), V(c, -d - kt), V(e, -d - kt)], nr(-(c[1] - e[1]) / l, (c[0] - e[0]) / l), UL, maal(kz, .8)); }
    // vulling: glas, of een blad dat de hele opening vult
    const gd = -d - kt, bl = st.bl, waaier = (b, cl, kl, q, e) => { const u = uvc(cl), x0 = Math.min(...q.map(p => p[0])), x1 = Math.max(...q.map(p => p[0])), y0 = Math.min(...q.map(p => p[1])), y1 = Math.max(...q.map(p => p[1])), v0 = b.k; for (const p of q) pt(b, V(p, e), N, u[0] + (u[2] - u[0]) * (p[0] - x0) / (x1 - x0), u[1] + (u[3] - u[1]) * (p[1] - y0) / (y1 - y0), kl, 9); for (let j = 1; j < q.length - 1; j++) b.i.push(v0, v0 + j, v0 + j + 1); };
    const iw = B - 2 * kb, ih = H - 2 * kb; let zd = 0;
    if (bl && bl.vol) waaier(bk(x, y, 'blad'), bl.c, KL[bl.k], I, gd);
    else {
      const nv = st.vak || 1; if (vorm === 0 && nv > 1) for (let q = 0; q < nv; q++) { const a = -iw / 2 + iw * q / nv, b = a + iw / nv, cl = st.g[(i + q * 3) % st.g.length]; waaier(bk(x, y, aan && (q + i) % 2 ? 'glasL' : 'glas'), cl, W, [[a, kb], [b, kb], [b, kb + ih], [a, kb + ih]], gd); }
      else waaier(bk(x, y, aan ? 'glasL' : 'glas'), cel >= 0 ? cel : st.g[i % st.g.length], W, I, gd);
      if (bl) { const nb = bl.n || 1, x0 = bl.x0 === undefined ? -iw / 2 : bl.x0 * iw - iw / 2, x1 = bl.x1 === undefined ? iw / 2 : bl.x1 * iw - iw / 2, z1 = bl.h > 1 ? Math.min(bl.h - kb, ih) : ih * bl.h; zd = z1 / ih; const bb = bk(x, y, 'blad'), e = -d - .012; for (let q = 0; q < nb; q++) { const a = x0 + (x1 - x0) * q / nb, b = x0 + (x1 - x0) * (q + 1) / nb, uv = uvc(bl.c); vier(bb, [V([a + .006, 0], e), V([b - .006, 0], e), V([b - .006, kb + z1], e), V([a + .006, kb + z1], e)], N, q % 2 ? [uv[2], uv[1], uv[0], uv[1], uv[0], uv[3], uv[2], uv[3]] : U4(uv), KL[bl.k]); const kx = q % 2 ? a + .07 : b - .09, hb = bk(x, y, 'metaal', 1); vier(hb, [V([kx - .015, .93], e + .02), V([kx + .015, .93], e + .02), V([kx + .015, 1.12], e + .02), V([kx - .015, 1.12], e + .02)], N, UL, KL[KOP.klink]); }
        vier(fb, [V([x0, kb + z1], -d + .004), V([x1, kb + z1], -d + .004), V([x1, kb + z1 + .06], -d + .004), V([x0, kb + z1 + .06], -d + .004)], N, UL, kz); }
    }
    // roeden: ['v', plek 0..1, z0, z1, breedte] of ['h', plek, x0, x1, breedte]
    if (st.r) { const bb = bk(x, y, 'glad', 2), b1 = bk(x, y, 'glad', 1), e = -d - .012, kr = st.rk2 !== undefined ? KL[st.rk2] : kz; for (const [t, p, a0, a1, wb] of st.r) { const q = (wb || st.rb || .03) / 2; let A, Bq, C_, D_;
      if (t === 'v') { const u = -iw / 2 + iw * p, tp = hoogteBij(I, u), za = kb + ih * Math.max(a0 || 0, 0), zz = Math.min(kb + ih * (a1 === undefined ? 1 : a1), tp); if (zz - za < .03) continue; A = [u - q, za]; Bq = [u + q, za]; C_ = [u + q, zz]; D_ = [u - q, zz]; }
      else { const z = kb + ih * p, [l, r] = breedteBij(I, z), xa = Math.max(l, -iw / 2 + iw * (a0 || 0)), xb = Math.min(r, -iw / 2 + iw * (a1 === undefined ? 1 : a1)); if (xb - xa < .03) continue; A = [xa, z - q]; Bq = [xb, z - q]; C_ = [xb, z + q]; D_ = [xa, z + q]; }
      vier(bb, [V(A, e), V(Bq, e), V(C_, e), V(D_, e)], N, UL, kr); const dk = maal(kr, .72); if (t === 'v') { vier(b1, [V(A, gd), V(A, e), V(D_, e), V(D_, gd)], nr(-1, 0), UL, dk); vier(b1, [V(Bq, e), V(Bq, gd), V(C_, gd), V(C_, e)], nr(1, 0), UL, dk); } else { vier(b1, [V(D_, e), V(C_, e), V(C_, gd), V(D_, gd)], [0, 1, 0], UL, dk); vier(b1, [V(A, gd), V(Bq, gd), V(Bq, e), V(A, e)], [0, -1, 0], UL, maal(kr, .55)); } } }
    // dorpel
    if (st.dp) { const [dk, dh, du] = st.dp, a = -B / 2 - .05, b = B / 2 + .05, bb = bk(x, y, 'glad', 2), c = KL[dk]; vier(bb, [V([a, -dh], du), V([b, -dh], du), V([b, 0], du), V([a, 0], du)], N, UL, c); vier(bb, [V([a, 0], du), V([b, 0], du), V([b, .012], -d), V([a, .012], -d)], [0, 1, 0], UL, c); vier(bb, [V([a, -dh], 0), V([a, -dh], du), V([a, 0], du), V([a, 0], 0)], nr(-1, 0), UL, maal(c, .8)); vier(bb, [V([b, -dh], du), V([b, -dh], 0), V([b, 0], 0), V([b, 0], du)], nr(1, 0), UL, maal(c, .8)); vier(bb, [V([a, -dh], 0), V([b, -dh], 0), V([b, -dh], du), V([a, -dh], du)], [0, -1, 0], UL, maal(c, .5)); }
    // latei: rollaag langs de bovenkant (of rondom, bij rond venster); stenen staan dwars op de rand
    if (st.l) { const [lh, lk, lm, ls] = st.l, m = lm || mt, kl = lk >= 0 ? KL[lk] : maal(k, .84), bb = bk(x, y, m, 2), q = SCH[m] || [1, 1], e = ls || .006; let van = vorm === 0 ? 2 : vorm === 4 ? 0 : 2, tot = vorm === 0 ? 3 : vorm === 4 ? n : n - 1, L_ = 0; const buiten = O.map((p, j) => { if (j < 2 && vorm !== 4) return p; const a = O[(j + n - 1) % n], b = O[(j + 1) % n]; if (vorm === 0) return [p[0] + Math.sign(p[0]) * .1, p[1] + lh]; const e1 = j === 2 ? [b[0] - p[0], b[1] - p[1]] : j === n - 1 ? [p[0] - a[0], p[1] - a[1]] : [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...e1) || 1; return [p[0] + e1[1] / l * lh, p[1] - e1[0] / l * lh]; }), binnen = vorm === 0 ? O.map((p, j) => j < 2 ? p : [p[0] + Math.sign(p[0]) * .1, p[1]]) : O;
      for (let j = van; j < tot; j++) { const a = binnen[j], b = binnen[(j + 1) % n], c = buiten[(j + 1) % n], f = buiten[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue; vier(bb, [V(b, e), V(a, e), V(f, e), V(c, e)], N, [.01, (L_ + l) / q[1], .01, L_ / q[1], lh / q[0] + .01, L_ / q[1], lh / q[0] + .01, (L_ + l) / q[1]], kl); if (e > .02) vier(bb, [V(f, e), V(c, e), V(c, 0), V(f, 0)].reverse(), [0, 1, 0], UL, kl); L_ += l; } }
    // omlijsting: gladde band rondom
    if (st.o) { const [ob, ok, oe, om] = st.o, G = omtrek(vorm, B + 2 * ob, H + (st.dp ? ob : 2 * ob), vorm === 3 ? (br || B * 13) / 100 * 1.12 : (br || 0) / 100).map(q => [q[0], q[1] - (st.dp ? 0 : ob)]), bb = bk(x, y, om || 'glad', 2), q = SCH[om] || [1, 1]; for (let j = st.dp ? 1 : 0; j < n; j++) { const a = O[j], b = O[(j + 1) % n], c = G[(j + 1) % n], f = G[j]; vier(bb, [V(b, oe), V(a, oe), V(f, oe), V(c, oe)], N, [b[0] / q[0], b[1] / q[1], a[0] / q[0], a[1] / q[1], f[0] / q[0], f[1] / q[1], c[0] / q[0], c[1] / q[1]], KL[ok]); vier(bb, [V(f, 0), V(c, 0), V(c, oe), V(f, oe)], [0, 1, 0], UL, maal(KL[ok], .85)); } }
    // luiken naast het venster
    if (st.lu) { const [lc, lk, lw] = st.lu, bb = bk(x, y, 'blad', 2), uv = uvc(lc); for (const a of [-B / 2 - lw - .02, B / 2 + .02]) vier(bb, [V([a, 0], .05), V([a + lw, 0], .05), V([a + lw, H], .05), V([a, H], .05)], N, U4(uv), KL[lk]); }
    // markies of zonneluifel
    if (st.mk) { const [mc, mk_, uitst, val] = st.mk, a = -B / 2 - .15, b = B / 2 + .15, bb = bk(x, y, 'blad', 2), uv = uvc(mc), t = H + .12; vier(bb, [V([a, t - val], uitst), V([b, t - val], uitst), V([b, t], .03), V([a, t], .03)], [N[0] * .5, .8, N[2] * .5], U4(uv), KL[mk_]); vier(bb, [V([a, t - val - .2], uitst), V([b, t - val - .2], uitst), V([b, t - val], uitst), V([a, t - val], uitst)], N, U4(uv), maal(KL[mk_], .9)); for (const [q, sg] of [[a, -1], [b, 1]]) vier(bb, [V([q, t - val - .2], uitst), V([q, t - val - .2], .03), V([q, t], .03), V([q, t - val], uitst)], nr(sg, 0), U4(uv), maal(KL[mk_], .75)); }
    return zd;
  };

  // ---------- andermans muren binnen mijn omtrekken weghalen (zolang bouwer gevels ze nog tekent)
  const binnenRing = (r, x, y) => { let b = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) b = !b; return b; };
  // goot, beugels en lood van het gemeten dak steken net buiten die ring uit: smalle driehoekjes tot 20 cm erbuiten gaan ook weg, anders blijft de voorrand van de goot los in de lucht hangen
  const bijRing = (r, x, y) => { let d = 9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ux = r[i] - r[j], uy = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * ux + (y - r[j + 1]) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, Math.hypot(r[j] + ux * t - x, r[j + 1] + uy * t - y)); } return d; };
  const smal = (P, a, b, e) => { const u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[e + k] - P[a + k]), o = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]), l = Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])); return o < .22 * l; };
  const knip = async () => { const PP = KOP.panden.map(p => { const r = p.r.map(v => v / 100), xs = r.filter((_, i) => !(i & 1)), ys = r.filter((_, i) => i & 1); return { r, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z1: p.z / 100 }; }), PD = KOP.panden.flatMap(p => p.d || []).map(q => { const r = q.map(v => v / 100), xs = r.filter((_, i) => !(i & 1)), ys = r.filter((_, i) => i & 1); return { r, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z1: 99 }; }), Wm = new Set(['muur', 'damwand', 'plank', 'glad', 'glas', 'licht', 'metaal'].map(n => K.M[n])); let weg = 0;
    for (const m of [...scene.children]) { const dk = m.name === 'dak'; if (!m.isMesh || m.isInstancedMesh || !m.geometry.index || !(dk || Wm.has(m.material))) continue; /* dk: het gemeten dak wijkt waar ik zelf een dak met overstek maak (ringen d) */ const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center, cx = c.x + K.CX, cy = K.CY - c.z, rr = g.boundingSphere.radius, Q = (dk ? PD : PP).filter(p => cx + rr > p.x0 && cx - rr < p.x1 && cy + rr > p.y0 && cy - rr < p.y1); if (!Q.length) continue;
      const P = g.attributes.position.array, I = g.index.array, U = [], los = [], KG = new Set(), sl = q => Math.round(P[q] * 100) + ',' + Math.round(P[q + 1] * 100) + ',' + Math.round(P[q + 2] * 100); let raak = 0; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, e = I[t + 2] * 3, x = (P[a] + P[b] + P[e]) / 3 + K.CX, y = K.CY - (P[a + 2] + P[b + 2] + P[e + 2]) / 3, z = (P[a + 1] + P[b + 1] + P[e + 1]) / 3; let bin = false; for (const p of Q) if (x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1 && z < p.z1 && binnenRing(p.r, x, y)) { bin = true; break; } if (dk && !bin && smal(P, a, b, e) && Q.some(p => x > p.x0 - .2 && x < p.x1 + .2 && y > p.y0 - .2 && y < p.y1 + .2 && bijRing(p.r, x, y) < .2)) { raak++; continue; } if (dk) { const klein = Math.max(P[a], P[b], P[e]) - Math.min(P[a], P[b], P[e]) < 1.6 && Math.max(P[a + 2], P[b + 2], P[e + 2]) - Math.min(P[a + 2], P[b + 2], P[e + 2]) < 1.6; if (klein && bin) KG.add(sl(a)).add(sl(b)).add(sl(e)); else if (klein && Q.some(p => x > p.x0 - 1.2 && x < p.x1 + 1.2 && y > p.y0 - 1.2 && y < p.y1 + 1.2)) { los.push(t); continue; } } if (bin) { raak++; continue; } U.push(I[t], I[t + 1], I[t + 2]); }
      // een schoorsteen op de rand niet doormidden knippen: kleine stukken die met twee punten vastzitten aan iets dat weg is gaan mee weg
      for (let r = 0, meer = true; meer && r < 6; r++) { meer = false; for (let i = los.length - 1; i >= 0; i--) { const s = [0, 1, 2].map(k => sl(I[los[i] + k] * 3)); if (s.filter(k => KG.has(k)).length < 2) continue; for (const k of s) KG.add(k); los.splice(i, 1); raak++; meer = true; } } for (const t of los) U.push(I[t], I[t + 1], I[t + 2]);
      if (raak) { g.setIndex(new THREE.BufferAttribute(new I.constructor(U), 1)); weg += raak; } await adem(); }
    return weg; };
  K.bzWeg = await knip();

  // ---------- gevels
  let nr_ = 0; for (const f of D) { if (!f.c) continue; const rx = f.r[0] / 1e4, ry = f.r[1] / 1e4, mx = ry, my = -rx, ox = f.o[0] / 100, oy = f.o[1] / 100, zg = f.z / 100, mt = f.m, k = KL[f.k], q = SCH[mt] || [2, 2];
    const P = (s, z, d) => K.P3(ox + rx * s + mx * d, oy + ry * s + my * d, zg + z), N = K.N3(mx, my, 0), T = K.N3(rx, ry, 0), F = { P, N, T, x: ox, y: oy, zg: 0, mt, k };
    const ring = f.c.map(c => { const o = []; for (let i = 0; i < c.length; i += 2) o.push(new THREE.Vector2(c[i] / 100, c[i + 1] / 100)); return o; }), G = f.g || [], gat = ring.slice(1);
    for (const o of G) { const H = omtrek(o[4], o[2] / 100, o[3] / 100, (o[8] || 0) / 100); gat.push(H.map(p => new THREE.Vector2(p[0] + o[0] / 100, p[1] + o[1] / 100)).reverse()); }
    if (THREE.ShapeUtils.isClockWise(ring[0])) ring[0].reverse();
    const tri = THREE.ShapeUtils.triangulateShape(ring[0], gat), al = ring[0].concat(...gat), b = bk(ox, oy, mt), v0 = b.k, su = ox * rx + oy * ry; for (const p of al) pt(b, P(p.x, p.y, 0), N, (su + p.x) / q[0], (p.y + zg) / q[1], k, Math.max(0, p.y)); for (const t of tri) b.i.push(v0 + t[0], v0 + t[1], v0 + t[2]);
    G.forEach((o, i) => opening(F, o, i + nr_ * 5)); if (++nr_ % 6 === 0) await adem(); }

  // ---------- losse vlakken en dozen
  const DD = {}; for (const d of D) if (d.naam) DD[d.naam] = K.rij(d);
  const nrm = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  // Houd de wieken en askop bij elkaar, ook als het blad en het metaal
  // voor verschillende materialen getekend worden. Alle maten zijn van het model.
  function laatMolenDraaien(K, groep, w) {
    const { THREE } = K;
    const as = new THREE.Vector3(...K.N3(...w.asrichting)).normalize();
    const hart = new THREE.Vector3(...K.P3(...w.hart));
    groep.position.copy(hart);
    groep.matrixAutoUpdate = false;
    groep.name = 'bz_rozeboom';
    for (const m of groep.children) {
      m.geometry.translate(-hart.x, -hart.y, -hart.z);
      m.matrixAutoUpdate = false;
      // De verafkaart blijft te lang staan om een bewegend hekwerk te volgen.
      // De vaste romp valt op alle kaarten en de wieken alleen op de nabije.
      let aantal;
      m.onBeforeShadow = (r, o, oog, licht, g) => {
        if (licht.userData.verreZon) {
          aantal = g.drawRange.count;
          g.drawRange.count = 0;
        }
      };
      m.onAfterShadow = (r, o, oog, licht, g) => {
        if (aantal !== undefined) { g.drawRange.count = aantal; aantal = undefined; }
      };
    }
    groep.updateMatrix();
    groep.updateMatrixWorld(true);
    // Een rustige demonstratie overdag. Geen aandrijving bij windstilte.
    let open = false, v = 0, hoek = 0;
    K.opUur.push((nacht, zon) => { open = zon > 6 && nacht < .1; });
    K.opFrame.push(dt => {
      const wind = K.wind?.value?.y ?? .6;
      const doel = open ? .818 * Math.min(1, Math.max(0, wind)) : 0;
      if ((!doel && !v) || !(dt > 0)) return;
      // Los de aanloop exact op, zodat dezelfde tijd op 30 en 120 Hz
      // dezelfde stand oplevert. Na het pauzeren nooit een sprong.
      const t = Math.min(dt, .12), tau = doel > v ? 2.4 : 1.35;
      const dv = (doel - v) * -Math.expm1(-t / tau);
      hoek = (hoek + doel * t - dv * tau) % (2 * Math.PI);
      v += dv;
      if (!doel && v < .00005) v = 0;
      groep.quaternion.setFromAxisAngle(as, hoek);
      groep.updateMatrix();
      groep.updateMatrixWorld(true);
    });
  }
  const w = KOP.wieken;
  const wieken = w && Number.isInteger(w.eerste) && w.eerste >= 0 &&
    Number.isInteger(w.aantal) && w.aantal > 0 && DD.vlak &&
    (w.eerste + w.aantal) * DD.vlak.b <= DD.vlak.a.length &&
    [w.hart, w.asrichting].every(a => a?.length === 3 && a.every(Number.isFinite)) &&
    Math.abs(Math.hypot(...w.asrichting) - 1) < .001 ? new THREE.Group() : null;
  const wiekbak = m => {
    const naam = 'wieken|' + m;
    let b = bakken.get(naam);
    if (!b) bakken.set(naam, b = { m, f: 0, wiek: true, p: [], n: [], u: [], c: [], v: [], i: [], k: 0 });
    return b;
  };
  const plat4 = (mi, ki, f, Q, draait = false) => { const n = KOP.mats[mi], q = SCH[n] || [1, 1], b = draait ? wiekbak(n) : bk(Q[0][0] + K.CX, K.CY - Q[0][2], n, f); let N = nrm(Q[0], Q[1], Q[2]); if (N[0] * N[0] + N[1] * N[1] + N[2] * N[2] < .5) N = nrm(Q[0], Q[2], Q[3]); const h = Math.hypot(N[0], N[2]), U = []; for (const p of Q) { if (h < .12) U.push(p[0] / q[0], -p[2] / q[1]); else { const tx = N[2] / h, tz = -N[0] / h; U.push((p[0] * tx + p[2] * tz) / q[0], p[1] / Math.max(h, .1) / q[1]); } } vier(b, Q, N, U, KL[ki], 9); };
  if (DD.vlak) { const { a, b } = DD.vlak; for (let i = 0; i < a.length; i += b) { const Q = []; for (let j = 0; j < 4; j++) Q.push(K.P3(a[i + 3 + j * 3] / 100, a[i + 4 + j * 3] / 100, a[i + 5 + j * 3] / 100)); plat4(a[i], a[i + 1], a[i + 2], Q, wieken && i >= w.eerste * b && i < (w.eerste + w.aantal) * b); if (i % (b * 200) === 0) await adem(); } }
  if (DD.doos) { const { a, b } = DD.doos; for (let i = 0; i < a.length; i += b) { const [mi, ki, f, x, y, z0, z1, h, w, d] = a.slice(i, i + b), t = h / 1000, c = Math.cos(t), s = Math.sin(t), H = (u, v, z) => K.P3((x + c * u * d / 2 - s * v * w / 2) / 100, (y + s * u * d / 2 + c * v * w / 2) / 100, z / 100); // hoek = richting van de diepte
      const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let j = 0; j < 4; j++) { const p = E[j], q = E[(j + 1) % 4]; plat4(mi, ki, f, [H(...p, z0), H(...q, z0), H(...q, z1), H(...p, z1)]); } plat4(mi, ki, f, E.map(p => H(...p, z1))); plat4(mi, ki, f, [...E].reverse().map(p => H(...p, z0))); if (i % (b * 100) === 0) await adem(); } }
  if (DD.plaat) { const { a, b } = DD.plaat; for (let i = 0; i < a.length; i += b) { const Q = []; for (let j = 0; j < 4; j++) Q.push(K.P3(a[i + 4 + j * 3] / 100, a[i + 5 + j * 3] / 100, a[i + 6 + j * 3] / 100)); const soort = ['blad', 'open', 'glas', 'glasL', 'tekst', 'nummer'][a[i]], cl = a[i + 1], nT = (KOP.teksten || []).length || 1, uv = soort === 'tekst' ? [0, 1 - (cl + 1) / nT, 1, 1 - cl / nT] : soort === 'nummer' ? TEX.uvNummer(cl) : uvc(cl), n = a[i + 16] / 100; let U = U4(uv); if (n > 0 && n !== 1) { const e = uv[0] + (uv[2] - uv[0]) * n; U = [uv[0], uv[1], e, uv[1], e, uv[3], uv[0], uv[3]]; }
      vier(bk(Q[0][0] + K.CX, K.CY - Q[0][2], soort, a[i + 3]), Q, nrm(Q[0], Q[1], Q[2]), U, soort === 'nummer' ? W : KL[a[i + 2]]); } }
  if (DD.bots && DD.bots.a.length) K.bots(DD.bots.a);

  // ---------- alles in de scene
  for (const b of bakken.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.u), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.c), 3)); g.setAttribute('voet', new THREE.BufferAttribute(new Float32Array(b.v), 1)); g.setIndex(new THREE.BufferAttribute(b.k > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), 1));
    const m = new THREE.Mesh(g, mat(b.m)); m.name = 'bz_' + b.m + b.f; m.castShadow = b.f === 0 && !['glas', 'glasL', 'gewelf', 'tekst', 'nummer'].includes(b.m); m.receiveShadow = true;
    if (b.wiek) wieken.add(m); else scene.add(m);
    if (b.f) zicht(m, VER[b.f]);
    await adem();
  }
  if (wieken) {
    laatMolenDraaien(K, wieken, w);
    scene.add(wieken);
  }
} });
