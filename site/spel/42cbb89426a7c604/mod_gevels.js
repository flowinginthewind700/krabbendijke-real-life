// Gevels: muren, ramen, deuren en alles wat eraan hangt. Leest gevels.json (gemaakt door src/prep_gevels.py).
// Drie lagen: 0 = hele dorp (muurvlakken met gaten, glas), 1 = kozijnen, neggen, dorpels, luifels tot ca. 260 m, 2 = profielen, beslag, nummers, lampen tot ca. 60 m.
// Laag 1 en 2 worden per vak gebouwd als je in de buurt komt en weer opgeruimd als je weg bent.
'use strict';
MODS.push({ naam: 'gevels', data: ['gevels.json', 'bijzonder.json'], async bouw(K, [D0, BZ]) {
  const { THREE, scene, TEX, mobiel, zicht } = K, CX_ = K.CX, CY_ = K.CY, bin = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const D = {}; for (const d of D0) if (d.naam) D[d.naam] = d;
  // De belichting in lucht_shaders.js maakt (vooral donkere) kleuren verzadigder. De kleuren hier zijn van foto's gemeten, dus rekenen we dat terug.
  const licht_ = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const agx_ = c => { let q = [.842479 * c[0] + .078434 * c[1] + .079224 * c[2], .042328 * c[0] + .878469 * c[1] + .079166 * c[2], .042376 * c[0] + .078434 * c[1] + .879143 * c[2]].map(v => { v = Math.min(1, Math.max(0, (Math.log2(Math.max(v * 1.02, 1e-9)) + 12.47393) / 16.5)); const a = v * v, b = a * a; return Math.pow(Math.max(15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232, 0) * 1.125, 1.46); }); const l = .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; q = q.map(v => Math.max(0, l + (v - l) * 1.07)); return [1.196879 * q[0] - .098021 * q[1] - .09903 * q[2], -.052897 * q[0] + 1.151903 * q[1] - .098961 * q[2], -.052972 * q[0] - .098043 * q[1] + 1.151074 * q[2]].map(v => 255 * Math.min(1, Math.max(.004, v))); };
  const terug = c => { let k = c.slice(); for (let n = 0; n < 16; n++) { const o = agx_(k.map(v => licht_(v) * 1.35)); k = k.map((v, i) => Math.min(250, Math.max(5, v * Math.pow(c[i] / o[i], .6)))); } const m = (c[0] + c[1] + c[2]) / (k[0] + k[1] + k[2]), f = Math.pow(m, m < 1 ? .75 : .45); return k.map(v => Math.round(Math.min(240, v * f))); };
  const PAL = D0[0].kleuren.map(h => terug([parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)])), GEB = new Int32Array(bin(D.geb.d)), GB = D.geb.b, ST = new Int16Array(bin(D.stroom.d)), AFD = new Int32Array(bin(D.afdak.d)), AB = D.afdak.b; D0.length = 1;
  const mengK = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], maalK = (a, f) => [Math.min(255, a[0] * f), Math.min(255, a[1] * f), Math.min(255, a[2] * f)], hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const MAT_ = { glad: 0, half: 1, kruis: 2, staand: 3, verf: 4, stuc: 5, rabat: 6, schroot: 7, beton: 8, plank: 9, potdeksel: 10, damwand: 11, paneel: 12, betonplaat: 13, garageh: 14, garagev: 15, rolluik: 16, mat: 17, metaal: 18 };
  const T = { vast: 0, zij: 1, drie: 2, boven: 3, schuif: 4, glasl: 5, stolp: 6, klein: 7, delen: 8, tuindeur: 9, schuifpui: 10, achterpui: 11, winkel: 13, trap: 14, deur: 20, schuurdeur: 21, garage: 22, garagedubbel: 23, rol: 24, stal: 25 };

  // ============ geometrie verzamelen in getypeerde rijen
  class Vorm {
    constructor(glas, n = 1024) { this.glas = glas; this.n = 0; this.m = 0; this.c = n; this.p = new Float32Array(n * 3); this.no = new Int8Array(n * 4); this.u = new Float32Array(n * 2); this.k = new Uint8Array(n * 4); this.v = new Uint8Array(n * 4); this.e = new Uint8Array(n * 4); if (glas) this.w = new Float32Array(n * 2); this.i = new Uint32Array(n * 2); }
    ruim(n, m) { if (this.n + n > this.c) { const c = this.c = Math.max(this.c * 2, this.n + n), g = (a, f) => { const b = new a.constructor(c * f); b.set(a); return b; }; this.p = g(this.p, 3); this.no = g(this.no, 4); this.u = g(this.u, 2); this.k = g(this.k, 4); this.v = g(this.v, 4); this.e = g(this.e, 4); if (this.glas) this.w = g(this.w, 2); } if (this.m + m > this.i.length) { const b = new Uint32Array(Math.max(this.i.length * 2, this.m + m)); b.set(this.i); this.i = b; } }
    // k = [r,g,b], so = soort, v = [r,g,b] van de voeg, nu = nuance 0..1, voet in m, ao 0..1
    pt(x, y, z, nx, ny, nz, u, v, k, so, vk, nu, voet, ao) { const n = this.n++, a = n * 3, b = n * 4; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.no[b] = nx * 127; this.no[b + 1] = ny * 127; this.no[b + 2] = nz * 127; this.u[n * 2] = u; this.u[n * 2 + 1] = v; this.k[b] = k[0]; this.k[b + 1] = k[1]; this.k[b + 2] = k[2]; this.k[b + 3] = so; this.v[b] = vk[0]; this.v[b + 1] = vk[1]; this.v[b + 2] = vk[2]; this.v[b + 3] = nu * 255; this.e[b] = Math.max(0, Math.min(255, voet * 20)); this.e[b + 1] = ao * 255; return n; }
    vier(a) { this.i[this.m++] = a; this.i[this.m++] = a + 1; this.i[this.m++] = a + 2; this.i[this.m++] = a; this.i[this.m++] = a + 2; this.i[this.m++] = a + 3; }
    geo() { const g = new THREE.BufferGeometry(), n = this.n, s = (a, f) => a.slice(0, n * f), z = (naam, a, f, no) => g.setAttribute(naam, new THREE.BufferAttribute(s(a, f), f, no)); z('position', this.p, 3); z('normal', this.no, 4, true); z('uvm', this.u, 2); z('kl', this.k, 4, true); z('vg', this.v, 4, true); z('ex', this.e, 4, true); if (this.glas) z('maat', this.w, 2); g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.i.slice(0, this.m) : new Uint16Array(this.i.subarray(0, this.m)), 1)); g.computeBoundingSphere(); return g; }
  }
  const W1 = [255, 255, 255], GRIJS = [150, 146, 138];
  // muurvlak: oorsprong, richting, normaal; punten als (s, z, d) met d = naar buiten
  class Vlak {
    zet(ox, oy, rx, ry, zg) { this.ox = ox - CX_; this.oz = CY_ - oy; this.rx = rx; this.rz = -ry; this.mx = ry; this.mz = rx; this.zg = zg; this.us = ox * rx + oy * ry; return this; }
    P(s, z, d) { return [this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d]; }
    // vierhoek met een eigen schaduwwaarde per hoek: q = [s, z, ao] linksonder, rechtsonder, rechtsboven, linksboven
    verloop(V, q, d, k, so = 0, vk = GRIJS, nu = .1, v0 = this.zg) { V.ruim(4, 6); const a = V.n; for (const [s, z, ao] of q) V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, this.mx, 0, this.mz, this.us + s, v0 + z, k, so, vk, nu, z, ao); V.vier(a); }
    // rechthoek evenwijdig aan de muur
    plat(V, s0, z0, s1, z1, d, k, so = 0, vk = GRIJS, nu = .1, ao = 1, uv) { V.ruim(4, 6); const a = V.n, u0 = uv ? uv[0] : this.us + s0, v0 = uv ? uv[1] : this.zg + z0, u1 = uv ? uv[2] : this.us + s1, v1 = uv ? uv[3] : this.zg + z1, q = (s, z, u, v) => V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, this.mx, 0, this.mz, u, v, k, so, vk, nu, z, ao); q(s0, z0, u0, v0); q(s1, z0, u1, v0); q(s1, z1, u1, v1); q(s0, z1, u0, v1); V.vier(a); }
    // zijvlakje loodrecht op de muur op s, van diepte d0 (binnen) naar d1 (buiten); kant = +1 kijkt naar rechts
    zij(V, s, z0, z1, d0, d1, kant, k, so = 0, vk = GRIJS, nu = .1, ao0 = 1, ao1 = 1) { V.ruim(4, 6); const a = V.n, nx = this.rx * kant, nz = this.rz * kant, q = (z, d, ao) => V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, nx, 0, nz, this.us + s + d * kant, this.zg + z, k, so, vk, nu, z, ao); if (kant > 0) { q(z0, d1, ao1); q(z0, d0, ao0); q(z1, d0, ao0); q(z1, d1, ao1); } else { q(z0, d0, ao0); q(z0, d1, ao1); q(z1, d1, ao1); q(z1, d0, ao0); } V.vier(a); }
    // liggend vlak op hoogte z0 (bij d0) .. z1 (bij d1); kant +1 = boven
    lig(V, s0, s1, z0, z1, d0, d1, kant, k, so = 0, vk = GRIJS, nu = .1, ao0 = 1, ao1 = 1) { V.ruim(4, 6); const a = V.n, dh = z1 - z0, dd = d1 - d0, l = Math.hypot(dh, dd) || 1, ny = kant * Math.abs(dd) / l, h = -kant * dh / l * Math.sign(dd || 1), nx = this.mx * h, nz = this.mz * h, q = (s, z, d, ao) => V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, nx, ny, nz, this.us + s, d, k, so, vk, nu, 3, ao); if ((d1 > d0) === (kant > 0)) { q(s0, z1, d1, ao1); q(s1, z1, d1, ao1); q(s1, z0, d0, ao0); q(s0, z0, d0, ao0); } else { q(s0, z0, d0, ao0); q(s1, z0, d0, ao0); q(s1, z1, d1, ao1); q(s0, z1, d1, ao1); } V.vier(a); }
    // blokje tegen de muur
    blok(V, s0, z0, s1, z1, d0, d1, k, so = 0, vk, nu, onder = true) { const z = maalK(k, .8); this.plat(V, s0, z0, s1, z1, d1, k, so, vk, nu); this.zij(V, s0, z0, z1, d0, d1, -1, k, so, vk, nu); this.zij(V, s1, z0, z1, d0, d1, 1, k, so, vk, nu); this.lig(V, s0, s1, z1, z1, d0, d1, 1, k, so, vk, nu); if (onder) this.lig(V, s0, s1, z0, z0, d0, d1, -1, z, so, vk, nu); }
    // rechthoek min gaten (allemaal rechthoeken), in stroken
    gaten(V, s0, z0, s1, z1, d, g, k, so, vk, nu, ao) { if (!g.length) return this.plat(V, s0, z0, s1, z1, d, k, so, vk, nu, ao); const zs = [...new Set([z0, z1, ...g.flatMap(r => [r[1], r[3]])].filter(z => z >= z0 && z <= z1))].sort((a, b) => a - b); for (let i = 0; i < zs.length - 1; i++) { const a = zs[i], b = zs[i + 1]; if (b - a < .002) continue; const m = (a + b) / 2, r = g.filter(q => q[1] < m && q[3] > m).sort((p, q) => p[0] - q[0]); let s = s0; for (const q of r) { if (q[0] - s > .002) this.plat(V, s, a, q[0], b, d, k, so, vk, nu, ao); s = Math.max(s, q[2]); } if (s1 - s > .002) this.plat(V, s, a, s1, b, d, k, so, vk, nu, ao); } }
    ruit(V, s0, z0, s1, z1, d, k, delen, gord, vens, aan, vloer, zaad, u0 = 0, v0 = 0, W = s1 - s0, H = z1 - z0) { V.ruim(4, 6); const a = V.n, q = (s, z, u, v) => { const n = V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, this.mx, 0, this.mz, u, v, k, delen, [gord, vens, aan], 0, 0, 0); V.e[n * 4] = Math.min(255, vloer * 50); V.e[n * 4 + 1] = zaad & 255; V.e[n * 4 + 2] = zaad >> 8 & 255; V.w[n * 2] = W; V.w[n * 2 + 1] = H; }; q(s0, z0, u0, v0); q(s1, z0, u0 + s1 - s0, v0); q(s1, z1, u0 + s1 - s0, v0 + z1 - z0); q(s0, z1, u0, v0 + z1 - z0); V.vier(a); }
    buis(V, s, z0, z1, d, r, k, n = 6) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2; if (Math.sin(m) < -.6) continue; V.ruim(4, 6); const q0 = V.n, q = (h, z) => { const c = Math.cos(h), e = Math.sin(h), D_ = d + e * r; V.pt(this.ox + this.rx * (s + c * r) + this.mx * D_, this.zg + z, this.oz + this.rz * (s + c * r) + this.mz * D_, this.rx * c + this.mx * e, 0, this.rz * c + this.mz * e, h, z, k, 18, GRIJS, .1, z, 1); }; q(b, z0); q(a, z0); q(a, z1); q(b, z1); V.vier(q0); } }
  }

  // ============ interieur-atlas: 8 kamers (achterwand), 16 soorten raambekleding, 8 vensterbanken
  const doek = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  let zd = 77123; const rn = () => (zd = zd * 16807 % 2147483647) / 2147483647, kies = (...a) => a[rn() * a.length | 0], css = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  const atlas = doek(1024, 1344, g => {
    const vak = (x, y, w, h, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, R = (k, x, y, w, h) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    const plant = (x, y, r, n = 26, kl = [70, 100, 48]) => { for (let i = 0; i < n; i++) { const v = .55 + rn() * .75; g.fillStyle = css(kl[0] * v, kl[1] * v, kl[2] * v); g.beginPath(); g.ellipse(x + (rn() - .5) * 2 * r, y - rn() * r * 1.9, r * .34, r * .13, rn() * 3.1, 0, 7); g.fill(); } };
    // kamers, 256 x 160 = 4,0 x 2,5 m
    const wand = ['#cfc8ba', '#d9d4c9', '#b9b3a4', '#c9b9a0', '#e0dcd2', '#a9afa8', '#d5cdc0', '#c4c0b8'], vloer = 146;
    for (let i = 0; i < 8; i++) vak((i % 4) * 256, (i >> 2) * 160, 256, 160, (w, h) => {
      R(wand[i], 0, 0, w, h); R('rgba(255,255,255,.35)', 0, 0, w, 6); R('#efece4', 0, h - 9, w, 9);
      const raam = (x, y, a, b) => { R('#f4f3ee', x - 4, y - 4, a + 8, b + 8); const q = g.createLinearGradient(0, y, 0, y + b); q.addColorStop(0, '#ffffff'); q.addColorStop(.55, '#eef4f2'); q.addColorStop(.6, '#a9bc8c'); q.addColorStop(1, '#8fa574'); g.fillStyle = q; g.fillRect(x, y, a, b); R('#f4f3ee', x + a / 2 - 2, y, 4, b); };
      const kast = (x, a, b, k) => { R(k, x, vloer - b, a, b + 14); g.strokeStyle = 'rgba(0,0,0,.3)'; for (let q = 1; q < 4; q++) g.strokeRect(x, vloer - b * q / 4, a, .5); }, lijst = (x, y, a, b) => { R(kies('#3a332b', '#d8d0be', '#7a5a3a'), x, y, a, b); R(kies('#8aa0a8', '#b98a5a', '#6f8a6a', '#c8b48a', '#7a6a80'), x + 3, y + 3, a - 6, b - 6); }, lamp = (x, y, r) => { R('#444', x - .5, 0, 1.5, y); const q = g.createRadialGradient(x, y + r * .5, 1, x, y + r * .5, r * 2.6); q.addColorStop(0, 'rgba(255,236,190,.95)'); q.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = q; g.fillRect(x - 3 * r, y - 2 * r, 6 * r, 6 * r); g.fillStyle = '#e9ddc2'; g.beginPath(); g.moveTo(x - r * .5, y); g.lineTo(x + r * .5, y); g.lineTo(x + r, y + r); g.lineTo(x - r, y + r); g.fill(); }, bank = (x, a, k) => { R(k, x, vloer - 40, a, 54); R('rgba(0,0,0,.22)', x, vloer - 18, a, 4); R(k, x - 8, vloer - 26, 12, 40); R(k, x + a - 4, vloer - 26, 12, 40); for (let q = 0; q < 3; q++) R(kies('#c9b48a', '#8a4a3a', '#5a7a80', '#d9d4c6'), x + 8 + q * a * .3, vloer - 36, 16, 15); };
      if (i === 0) { raam(150, 26, 84, 106); bank(18, 96, '#6d6a64'); lijst(38, 40, 44, 32); lamp(126, 34, 13); }
      if (i === 1) { bank(120, 104, '#8a7458'); lijst(140, 34, 30, 40); lijst(178, 40, 26, 26); kast(14, 54, 104, '#6b4c33'); lamp(100, 30, 14); }
      if (i === 2) { raam(20, 20, 60, 118); kast(120, 110, 34, '#4a3a2c'); R('#15181b', 132, 66, 82, 46); lijst(96, 40, 18, 26); }
      if (i === 3) { kast(10, 90, 118, '#7a5a3c'); for (let q = 0; q < 40; q++) R(kies('#a33', '#36507a', '#c9b06a', '#3a5a40', '#ddd', '#222'), 14 + (q % 20) * 4.2, 34 + (q / 20 | 0) * 30, 3.4, 22); raam(150, 40, 80, 70); lamp(120, 26, 12); }
      if (i === 4) { R('#f2f1ec', 0, 70, w, 90); R('#77706a', 0, 96, w, 5); for (let q = 0; q < 6; q++) { g.strokeStyle = 'rgba(0,0,0,.18)'; g.strokeRect(q * 43 + 2, 102, 40, 44); } R('#f2f1ec', 0, 14, 120, 40); R('#bfc3c4', 150, 20, 40, 34); raam(196, 30, 46, 50); R('#c9583a', 30, 82, 10, 14); plant(60, 95, 8, 14); }
      if (i === 5) { R('#6f7f8a', 40, 80, 130, 24); R('#d9dde0', 30, 100, 150, 46); R('#efece4', 40, 92, 40, 14); R('#efece4', 96, 92, 40, 14); lijst(76, 34, 50, 32); lamp(210, 70, 9); kast(196, 50, 46, '#8a6f52'); }
      if (i === 6) { raam(92, 18, 130, 122); R('#5a4a3c', 20, 96, 70, 6); R('#5a4a3c', 26, 100, 5, 40); R('#5a4a3c', 78, 100, 5, 40); R('#3a332b', 14, 84, 6, 60); lamp(56, 38, 15); }
      if (i === 7) { R('#8d8478', 0, 0, w, h); for (let q = 0; q < 5; q++) R(kies('#5a5248', '#3e4448', '#7a6a4e', '#8a8f8a'), q * 52, 60 + rn() * 50, 44, 100); R('#c9c4b8', 200, 10, 30, 60); }
      const s = g.createLinearGradient(0, h - 30, 0, h); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = s; g.fillRect(0, h - 30, w, 30);
    });
    // raambekleding 128 x 160, met doorzichtigheid. Doek (1, 2, 3, 11, 12), lamellen (7), folie (14) en matglas (15) tekent de shader zelf, op ware maat (doek() hieronder)
    const stof = (x, a, y, b, k, al = 1) => { for (let q = 0; q < a; q += 2) { const v = .82 + .2 * Math.sin((x + q) * .62) + rn() * .05; g.fillStyle = css(k[0] * v, k[1] * v, k[2] * v, al); g.fillRect(x + q, y, 2, b); } };
    const leeg = () => { }, GOR = [leeg, leeg, leeg, leeg, () => { stof(0, 128, 78, 82, [244, 243, 238], .86); R('#c9b27a', 0, 77, 128, 2); },
      () => { for (let y = 0; y < 160; y += 4) { R('#e9e7df', 0, y, 128, 2.6); R('rgba(120,118,110,.55)', 0, y + 2.6, 128, .7); } }, () => { for (let y = 0; y < 84; y += 4) { R('#e9e7df', 0, y, 128, 2.6); R('rgba(120,118,110,.55)', 0, y + 2.6, 128, .7); } R('#dddbd2', 0, 84, 128, 5); }, leeg,
      () => { R('#e6dfcf', 0, 0, 128, 52); R('rgba(0,0,0,.12)', 0, 48, 128, 4); }, () => { R('#c9c0ae', 0, 0, 128, 104); R('rgba(0,0,0,.14)', 0, 100, 128, 4); }, () => { for (let y = 58; y < 160; y += 3.2) { R('#f0eee8', 0, y, 128, 2.2); R('rgba(140,136,126,.5)', 0, y + 2.2, 128, 1); } R('#e2e0d8', 0, 55, 128, 4); }, leeg,
      leeg, () => { for (let k = 0; k < 4; k++) { R('#efede6', k * 32, 0, 32, 96); for (let y = 4; y < 92; y += 4) R('rgba(110,106,98,.45)', k * 32 + 4, y, 24, 1.2); } }, leeg, leeg];
    GOR.forEach((f, i) => vak((i % 8) * 128, 320 + (i >> 3) * 160, 128, 160, f));
    // vensterbank 512 x 80 = 2,56 x 0,4 m; de onderrand is de plank
    const pot = (x, a, b, k) => { R(k, x - a / 2, 80 - b, a, b); R('rgba(255,255,255,.25)', x - a / 2 + 1, 80 - b, a * .2, b); R('rgba(0,0,0,.25)', x + a * .28, 80 - b, a * .22, b); }, orchidee = (x, k) => { pot(x, 20, 20, '#eceae4'); g.strokeStyle = '#5a6a3a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, 62); g.quadraticCurveTo(x + 2, 24, x + 16, 12); g.stroke(); for (let q = 0; q < 6; q++) { g.fillStyle = k; g.beginPath(); g.ellipse(x + 4 + q * 3, 30 - q * 3.6 + rn() * 4, 4.6, 3.8, rn() * 3, 0, 7); g.fill(); } plant(x, 62, 9, 8, [60, 88, 44]); }, schemer = (x, k) => { pot(x, 9, 34, '#8a7a66'); g.fillStyle = k; g.beginPath(); g.moveTo(x - 12, 22); g.lineTo(x + 12, 22); g.lineTo(x + 19, 50); g.lineTo(x - 19, 50); g.fill(); }, vaas = (x, a, b, k) => { g.fillStyle = k; g.beginPath(); g.ellipse(x, 80 - b * .42, a / 2, b * .42, 0, 0, 7); g.fill(); R(k, x - a * .17, 80 - b, a * .34, b * .3); R('rgba(255,255,255,.3)', x - a * .28, 80 - b * .6, a * .12, b * .34); }, lantaarn = (x) => { R('#33302c', x - 9, 40, 18, 40); R('#d9c89a', x - 6, 46, 12, 30); R('#f4efe0', x - 3, 60, 6, 16); };
    const VEN = [() => { }, () => { orchidee(90, '#f3e9f0'); orchidee(256, '#c76aa0'); orchidee(420, '#f3e9f0'); }, () => { pot(70, 26, 24, '#b5633f'); plant(70, 58, 18, 40); schemer(256, '#e9dcc0'); pot(440, 26, 24, '#b5633f'); plant(440, 58, 18, 40); }, () => { vaas(80, 30, 44, '#e9e6de'); vaas(118, 20, 30, '#8d9a98'); lantaarn(260); vaas(430, 30, 44, '#e9e6de'); }, () => { schemer(60, '#e6dfd0'); schemer(452, '#e6dfd0'); pot(256, 60, 18, '#5a5652'); plant(238, 64, 14, 30); plant(262, 64, 14, 30); plant(280, 64, 12, 24); }, () => { for (let q = 0; q < 6; q++) { pot(50 + q * 82, 22, 18 + q % 2 * 6, kies('#eceae4', '#b5633f', '#6f8a8a', '#3c3a38')); plant(50 + q * 82, 62, 12 + rn() * 8, 26, kies([70, 100, 48], [90, 116, 60], [58, 84, 52])); } }, () => { lantaarn(100); pot(200, 20, 20, '#eceae4'); plant(200, 62, 12, 24); }, () => { pot(256, 36, 30, '#3c3a38'); plant(256, 50, 26, 70, [64, 92, 46]); vaas(400, 24, 38, '#b9a98a'); }, () => { g.fillStyle = '#d9c9a4'; for (const x of [110, 400]) { g.beginPath(); g.ellipse(x, 64, 12, 16, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, 42, 9, 0, 7); g.fill(); } schemer(256, '#cfc6b2'); }];
    VEN.slice(1).forEach((f, i) => vak((i % 2) * 512, 640 + (i >> 1) * 80, 512, 80, f)); // bank n staat op vak n-1
    // Acht transparante groepen op halve kamerdiepte. Geen losse meshes
    // of extra textuur per woning, alleen een uitbreiding van de glasatlas.
    const zaad=zd;
    for(let i=0;i<8;i++)vak(i%4*256,1024+(i>>2)*160,256,160,()=>{
      const rond=(kleur,x,y,b,h,r=2)=>{
        g.fillStyle=kleur;g.beginPath();g.roundRect(x,y,b,h,r);g.fill();
      };
      const bol=(kleur,x,y,r)=>{g.fillStyle=kleur;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
      const hout=['#93674c','#bf9164','#75513c','#ab7f56'][i%4];
      const stof=['#527379','#b1794f','#69785b','#93654f'][i%4];
      if(i%2===0){
        const x=i===2?58:86;
        for(const a of [x+6,x+92])R('#403527',a,132,5,21);
        rond('#433931',x,107,105,34,6);
        for(let l=0;l<3;l++){
          rond(stof,x+1+l*34,99,34,34,5);
          rond('#ffffff20',x+4+l*34,100,26,2,1);
        }
        for(const a of [x+7,x+74]){
          g.save();g.translate(a,110);g.rotate(a===x+7?.14:-.1);
          rond(kies('#ac6341','#b0a88c','#d6af6b','#8b8d84'),0,0,22,18,3);g.restore();
        }
        rond(stof,x,126,105,10);rond('#28231e88',x,135,105,4);
        for(const a of [x-4,x+97])rond(stof,a,118,11,22,4);
      }else{
        const x=89+5*i;
        for(const a of [x-41,x+34])R('#47382d',a,111,5,43);
        for(const a of [x-54,x+23]){
          for(const j of [0,20])R('#49362c',a+j,125,3,28);
          rond(hout,a-2,99,27,9);R(hout,a,104,3,24);R(hout,a+20,104,3,24);R(hout,a,125,24,4);
        }
        R(hout,x-49,106,100,6);R('#dbc4a8',x-48,106,98,1);
        plant(x,94,8,16);rond('#bab4a3',x-6,92,12,14,4);
        for(const a of [x-26,x+20]){R('#efe3cb',a,100,6,6);R('#8d775c',a,100,6,1);}
      }
      const p=i%3===0?213:37;
      for(let j=0;j<6;j++){
        const a=p+rn()*21-10,y=60+rn()*39;
        g.strokeStyle='#59613d';g.lineWidth=1.5;g.beginPath();g.moveTo(p,126);g.lineTo(a,y);g.stroke();
        plant(a,y,12,10,[69,97,51]);
      }
      rond(i%2?'#84533c':'#bfa98c',p-12,119,24,29,4);
      R('#32281e66',p+4,119,7,28);
      const x=[74,121,168,97,180,151,66,117][i];
      const y=i%2?48:32;
      R('#4d4438',x,0,1.3,y);
      const halo=g.createRadialGradient(x,y+8,1,x,y+8,42);
      halo.addColorStop(0,'#ffecbbdb');halo.addColorStop(1,'#ffdb8d00');R(halo,x-42,y-34,84,84);
      bol('#fffada',x,y+9,4);
      if(i%3===1)bol('#fff9dc',x,y+4,9);
      else {
        g.fillStyle=i%3?'#5c4d39':'#eec182';g.beginPath();g.arc(x,y+8,13,Math.PI,2*Math.PI);g.fill();
        R('#ffefbb',x-13,y+8,26,2);
      }
    });
    zd=zaad;
  });
  const naar = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, AT = naar(atlas);
  const cijfers = naar(doek(512, 256, g => { const L_ = ['800 88px Overpass,Arial', '400 88px Georgia,serif', '700 92px Arial Narrow,Arial', '300 88px Overpass,Arial']; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; L_.forEach((f, r) => { g.font = f + ',sans-serif'; g.save(); g.translate(0, r * 64); g.scale(.58, .66); for (let i = 0; i < 10; i++) g.fillText(i, (i + .5) * 51.2 / .58, 32 / .66 + 5); g.restore(); }); }));

  // ============ materialen
  const U = { ruis: { value: TEX.vuil || TEX.wolk }, atlas: { value: AT }, dag: { value: 1 }, lucht: { value: new THREE.Color('#bcd0de') } };
  const VKOP = 'attribute vec2 uvm;attribute vec4 kl,vg,ex;varying vec2 vU;varying vec4 vKl,vVg,vEx;varying vec3 vWp;', VZET = '\nvU=uvm;vKl=kl;vVg=vg;vEx=ex;vWp=(modelMatrix*vec4(position,1.)).xyz;';
  const FMUUR = `varying vec2 vU;varying vec4 vKl,vVg,vEx;varying vec3 vWp;uniform sampler2D ruis;vec2 gvN;
    float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    // voeg op elk veelvoud van p, halve breedte w, f = pixelmaat: gemiddelde dekking, dus geen gekriebel in de verte
    float lijn(float x,float p,float w,float f){float d=abs(fract(x/p+.5)-.5)*p;return mix(1.-smoothstep(w-f*.6,w+f*.6+1e-4,d),2.*w/p,smoothstep(.35,1.,f/p));}
    vec3 gevelkleur(){
      int so=int(vKl.a*255.+.5);bool lek=so>63;if(lek)so-=64; // soort + 64 = schaduwstrook onder een dorpel, met lekstrepen
      vec3 c=pow(vKl.rgb,vec3(2.2)),vk=pow(vVg.rgb,vec3(2.2));vec2 P=vU,fw=max(fwidth(P),vec2(1e-5));float nu=vVg.a,f=max(fw.x,fw.y),dicht=1.-smoothstep(.004,.02,f);gvN=vec2(0.);
      vec2 houtX=dFdx(P),houtY=dFdy(P);
      vec4 g1=texture2D(ruis,P*.13+vWp.xz*.004),g2=texture2D(ruis,P*.9),g3=texture2D(ruis,P*5.3);float groot=g1.r-.5,mid=g2.r-.5,fijn=(g3.r-.5)*dicht;
      if(so>=1&&so<=4){ // metselwerk, waalformaat 210 x 50 met voeg
        vec2 Q=so==3?P.yx:P,fq=so==3?fw.yx:fw;float bh=.0625,ry=Q.y/bh,rij=floor(ry),fy=ry-rij,lb=.22,sch=so==3?0.:fract(rij*.5);
        if(so==2){float kop=step(.25,fract(rij*.5));lb=mix(.22,.11,kop);sch=mix(fract(floor(rij*.5)*.5),.5,kop);}
        float rx=Q.x/lb+sch,kol=floor(rx),fx=rx-kol,id=hs(vec2(kol+3.*lb*100.,rij+17.));vec2 d=vec2(min(fx,1.-fx)*lb,min(fy,1.-fy)*bh);
        vec2 m=smoothstep(vec2(.0052)-fq*.5,vec2(.0066)+fq*.5,d+(g3.g-.5)*.0025*dicht);float ver=smoothstep(.3,1.,fq.y/bh),ver2=smoothstep(.35,1.1,fq.x/lb),st=mix(m.y,.84,ver)*mix(m.x,.96,max(ver,ver2)),v=(id-.5)*(1.-max(ver,ver2)*.85),id2=fract(id*57.31),id3=fract(id*131.7);
        if(so==4){c*=mix(.8,1.,st)*(1.+v*.06+fijn*.1);}
        else{vec3 b=c*(1.+v*nu*1.05);b*=mix(vec3(1.),vec3(1.13,.97,.83),(id2-.5)*nu*1.5*(1.-ver));b*=1.-.26*step(id3,.11*nu)*(1.-max(smoothstep(.12,.5,fq.y/bh),ver2));b*=1.+fijn*.55+(g3.b-.5)*.2*dicht;
          vk*=(.86+.5*g2.a*.6)*(1.+fijn*.5);c=mix(vk*.92,b*1.05,st);}
        vec2 e=(1.-smoothstep(vec2(.004),vec2(.0125),d))*dicht;gvN=vec2(fx<.5?-1.:1.,fy<.5?-1.:1.)*e*(so==4?.45:.8)+vec2(g3.a-.5,g3.b-.5)*.35*dicht;if(so==3)gvN=gvN.yx;
      }else if(so==6){float x=P.y/.17,r=floor(x),y=x-r,l=lijn(P.y,.17,.006,fw.y);c*=(1.+(hs(vec2(r,3.))-.5)*.05+mid*.04)*(1.-l*.62);gvN.y=(.12-.5*(1.-smoothstep(0.,.1,y)))*(1.-smoothstep(.02,.08,fw.y));}
      else if(so==7||so==20){
        // Smalle schroten en brede verticale delen. Lange vezels bewegen om
        // kwasten heen. Zelfs op afstand blijven de voegen voorspelbaar smal.
        float p=so==7?.1:.158,q=P.x/p,i=floor(q),y=fract(q),r=hs(vec2(i,7.));
        float a=1.-smoothstep(.19,.89,fw.x/p),l=lijn(P.x,p,.0041,fw.x);
        float vl=so==7?.38:1.,nerf=0.,rib=0.;
        if(a>.005){
          float z=P.y*.55+r*8.,tak=hs(vec2(i,floor(z)));
          vec2 kn=vec2(y-.24-.52*fract(tak*7.),(fract(z)-.47)*8.);
          float om=dot(kn,kn),knoop=(1.-smoothstep(.0,.053,om))*step(.69,tak);
          float rond=kn.x*exp(-om*8.)*step(.69,tak);
          float lijnx=q+.1*mid+.32*rond+.01*sin(P.y*6.8+14.*r);
          vec2 schaal=vec2(.25/p,.093);
          vec3 n=textureGrad(ruis,vec2(lijnx*.25,P.y*.093+r*3.),houtX*schaal,houtY*schaal).rgb;
          float d=1.-smoothstep(.002,.012,fw.x);
          float v=(n.r-.5)*.57+(n.g-.5)*.22*d;
          float golf=sin((lijnx+v*.49)*87.)*d;
          nerf=(v+.052*golf-.465*knoop)*vl;
          float rand=1.-smoothstep(.003,.011+fw.x,min(y,1.-y)*p);
          rib=(y<.5?-1.:1.)*.39*rand+.084*golf*vl;
        }
        c*=mix(1.,1.+(r-.5)*(.103+.192*vl)+nerf,a)*(1.+mid*.067)*(1.-l*.72);
        c*=mix(vec3(1.),vec3(1.05,1.,.945),a*vl*(hs(vec2(i,5.))-.5));
        gvN.x=a*rib;
      }
      else if(so==9||so==10){bool st=so==9;float a=st?P.x:P.y,p=st?.145:.19,fa=st?fw.x:fw.y,r=floor(a/p),y=fract(a/p),h=hs(vec2(r,9.));vec2 w=st?vec2(P.x*13.,P.y*.7+h*9.):vec2(P.x*.7+h*9.,P.y*13.);vec4 n=texture2D(ruis,w*.6);c*=1.+(h-.5)*.5*nu*1.6+(n.r-.5)*.5*dicht+groot*.25;c=mix(c,vec3(dot(c,vec3(.33)))*1.15,nu*.5*g1.a);c*=1.-lijn(a,p,st?.004:.007,fa)*.72;if(!st){c*=mix(.72,1.06,smoothstep(0.,.35,1.-y)*.0+1.-smoothstep(.72,1.,y)*.55);gvN.y=.22*dicht;}else gvN.x=(n.g-.5)*.5*dicht;}
      else if(so==11){float y=fract(P.x/.25),a=smoothstep(.40,.46,y)-smoothstep(.90,.96,y),k=1.-smoothstep(.06,.2,fw.x);c*=mix(.93,mix(1.,.8,a),k)*(1.+mid*.05);gvN.x=k*.9*((smoothstep(.38,.40,y)-smoothstep(.46,.48,y))-(smoothstep(.88,.90,y)-smoothstep(.96,.98,y)));}
      else if(so==12){c*=(1.+groot*.05)*(1.-lijn(P.x,.98,.004,fw.x)*.6);}
      else if(so==13){float l=max(lijn(P.y,.37,.007,fw.y),lijn(P.x+.05,1.93,.006,fw.x)),q=1.-smoothstep(.05,.056+fw.x,abs(fract(P.x/1.93+.5)-.5)*1.93);c*=(1.+(g3.r-.5)*.5*dicht*(1.-q)+groot*.35+mid*.18)*(1.-l*.55)*(1.+q*.12);gvN=vec2(g3.a-.5,g3.b-.5)*.6*dicht*(1.-q);}
      else if(so==14){float a=lijn(P.y,.52,.005,fw.y),b=lijn(P.y+.09,.13,.004,fw.y);c*=(1.-a*.65)*(1.-b*.28)*(1.+mid*.03);}
      else if(so==15){float a=lijn(P.x,.1,.0045,fw.x);c*=(1.-a*.5)*(1.+mid*.04);}
      else if(so==16){float y=fract(P.y/.075),k=1.-smoothstep(.02,.06,fw.y);c*=mix(.86,.72+.4*sin(y*3.1416),k)*(1.+mid*.04);gvN.y=(.5-y)*-.9*k;}
      else if(so==19){
        // Liggend gezet staalprofiel met een steek van 129 mm.
        float y=fract(P.y/.129),k=1.-smoothstep(.028,.097,fw.y);
        float vlak=smoothstep(.02,.23,y)-smoothstep(.68,.852,y);
        float flank=smoothstep(.04,.087,y)-smoothstep(.16,.244,y);
        float rug=smoothstep(.64,.723,y)-smoothstep(.8,.88,y);
        c*=mix(.866,.607+.46*vlak+.51*rug-.19*flank,k)*(1.+mid*.06);
        gvN.y=k*(rug-flank)*.945;
      }
      else if(so==17){c*=.6+1.1*g3.r*g3.g+.35*dicht*(hs(floor(P*160.))-.5);}
      else if(so==5||so==8){c*=1.+groot*(so==8?.3:.1)+mid*.09+fijn*.28;gvN=vec2(g3.a-.5,g3.b-.5)*.5*dicht;}
      else c*=1.+mid*.04;
      // verwering: grote vlekken, regenstrepen, opgespat vuil en groene aanslag onderaan
      if(so>0&&so<17){float voet=vEx.x*12.75,sp=texture2D(ruis,vec2(P.x*.27,P.y*.04)).g;c*=1.+groot*.2;c*=1.-.13*smoothstep(.54,.86,sp)*smoothstep(-.1,.2,groot);
        float t=1.-smoothstep(-.05,.42,voet+.45*mid);c*=mix(vec3(1.),vec3(.72,.68,.62),t*.7);t=(1.-smoothstep(.1,1.3,voet+1.4*mid))*smoothstep(.5,.75,g1.a*.6+g2.a*.4);c*=mix(vec3(1.),vec3(.76,.85,.63),t*.6);c*=mix(.72,1.,smoothstep(0.,.08,voet));}
      if(lek){float a=1.-vEx.y,s1=texture2D(ruis,vec2(P.x*.83,P.y*.07)).g,s2=texture2D(ruis,vec2(P.x*3.9,P.y*.23)).r;return c*(1.-clamp(a*(.5+1.3*smoothstep(.46,.8,s1)+.8*(s2-.5)),0.,.45))*mix(vec3(1.),vec3(.97,1.,.94),smoothstep(.1,.4,a));}
      return c*vEx.y;}`;
  const muurM = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); muurM.shadowSide = THREE.BackSide;
  muurM.onBeforeCompile = s => { Object.assign(s.uniforms, { ruis: U.ruis }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VKOP).replace('#include <begin_vertex>', '#include <begin_vertex>' + VZET);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FMUUR).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=gevelkleur();').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 op=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);if(abs(dot(op,normal))<.7){vec3 la=normalize(cross(op,normal));normal=normalize(normal+la*gvN.x+op*gvN.y);}}`); };
  muurM.customProgramCacheKey = () => 'gevelmuur2';
  // glas: donkere kamer met diepte, gordijn en vensterbank als losse lagen; de spiegeling van lucht en overburen komt uit de echte omgeving (luSpiegel in lucht_shaders.js)
  const FRUIT = `varying vec2 vU,vMt;varying vec4 vKl,vVg,vEx;varying vec3 vWp;uniform sampler2D ruis,atlas;uniform float dag;uniform vec3 lucht;float gvG,gvMat;vec3 gvN2;
    float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    // schaduw van de neg en het kozijn op het glas: bovenin het sterkst, langs de zijkanten een smalle rand
    float negS(vec2 u,vec2 m){float b=m.y-u.y,z=min(u.x,m.x-u.x);return (1.-.3*(1.-smoothstep(.02,.26,b)))*(1.-.42*(1.-smoothstep(.088,.112,b)))*(1.-.28*(1.-smoothstep(.075,.1,z)));} // kozijn zit aan de rand: de scherpe slagschaduw ligt net onder en naast het hout
    vec4 plaat(vec2 uv,vec4 vk,vec2 px){uv=clamp(uv,.012,.988);vec2 p=(vk.xy+uv*vk.zw);return textureGrad(atlas,vec2(p.x,1.-p.y*(1024./1344.)),vec2(px.x*vk.z,0.),vec2(0.,px.y*vk.w*(1024./1344.)));}
    // geplooid doek en verticale lamellen op ware maat: x in meters vanaf de linkerkant van de ruit, B = breedte, f = pixelmaat, s = kijkhelling opzij
    vec4 doek(float g,float x,float B,float f,float s,float h1,float h2){
      if(g==7.){ // lamellen van 89 mm, om de 80 mm; de stand verschilt per huis, dus het doorkijken hangt af van waar je staat
        float w=.089,sp=.08,th=(h2<.5?-1.:1.)*(h1<.55?mix(.12,.45,h1/.55):mix(.5,1.05,(h1-.55)/.45)),c=cos(th)-s*sin(th),ks=th<0.?-1.:1.,ri=c<0.?-ks:ks,vol=min(w*abs(c)/sp,1.),ft=f/sp,t=fract((x+ks*w*.5*c)/sp*ri),n=smoothstep(0.,max(ft,1e-3),t),ver=smoothstep(.2,.5,ft);
        float al=vol>.999?1.:n*(1.-smoothstep(vol-ft,vol+1e-3,t)),u=clamp(t/max(vol,.05),0.,1.),sch=mix(1.05,.74,u*u)*mix(.93,1.,smoothstep(0.,.12,u));sch=mix(vol>.999?.74:sch,sch,n);
        return vec4(vec3(.906,.894,.855)*mix(sch,.95,ver)*mix(1.,.9,abs(sin(th))),mix(al,vol,ver));}
      float a=x*62.+h1*40.,v=sin(a+1.5*sin(x*8.7+h2*30.)+.9*sin(x*23.+h1*9.))*.8+.2*sin(x*171.+2.*sin(x*31.)),ver=1.-smoothstep(.02,.05,f);v*=ver*(.7+.3*sin(x*5.3+h2*17.)); // plooien van ongeveer 10 cm, onregelmatig, en vervaagd zodra ze kleiner worden dan een beeldpunt
      if(g==3.)return vec4(vec3(.941,.937,.918)*(.845+.14*v),.82+.08*v); // vitrage
      if(g==11.)return vec4(vec3(.706,.671,.62)*(.845+.2*v),1.); // dicht gordijn
      float bk=(g==2.?.1875:g==1.?.156:.125)*B,zij=1.-smoothstep(bk-f,bk+f,min(x,B-x)+.012*v);vec3 k=g==1.?vec3(.925,.91,.87):g==2.?vec3(.62,.584,.541):vec3(.808,.769,.698); // opzij geschoven, de zoom golft mee
      return g==12.?mix(vec4(vec3(.894,.878,.831)*(.845+.12*v),.55+.05*v),vec4(k*(.845+.2*v),1.),zij):vec4(k*(.845+.2*v),zij);}
    vec3 kamer(vec3 N){
      vec3 V=normalize(vWp-cameraPosition),op=vec3(0.,1.,0.),la=normalize(cross(op,N));vec3 r=vec3(dot(V,la),V.y,max(.06,-dot(V,N)));vec2 uv=vU,mt=vMt,fw=max(fwidth(vU),vec2(1e-4));
      float z0=vEx.x*5.1,h1=floor(vEx.y*255.+.5)/255.,h2=floor(vEx.z*255.+.5)/255.,aan=vVg.b*255.,go=floor(vVg.r*255.+.5),ve=floor(vVg.g*255.+.5),nacht=1.-dag,lit=aan*nacht;
      // kamer: vloer op -z0, plafond 2,55 hoger (of net boven de ruit), 4 m breed, 3 tot 6 m diep
      float br=max(4.,mt.x+.6),pl=max(2.55,z0+mt.y+.1),dp=3.+3.2*h2,xl=-(br-mt.x)*h1;vec3 o=vec3(uv.x-xl,uv.y+z0,0.);float tx=r.x>0.?(br-o.x)/r.x:-o.x/min(r.x,-1e-4),ty=r.y>0.?(pl-o.y)/max(r.y,1e-4):-o.y/min(r.y,-1e-4),tz=dp/r.z,t=min(tz,min(tx,ty));vec3 q=o+r*t;
      float k=floor(fract(h1*7.+h2*3.+.0004)*7.);vec4 vk=vec4(mod(k,4.)*.25,floor(k/4.)*.15625,.25,.15625);vec3 w=vec3(.55,.52,.47)*(.75+.5*h1),c;
      if(t==tz){vec3 a=plaat(vec2(h2>.5?q.x/br:1.-q.x/br,1.-q.y/pl),vk,vec2(fw.x/br,fw.y/pl)*(1.+t*.3)).rgb;c=a*a;c*=mix(.5,1.25,step(.8,dot(a,vec3(.34)))*(1.-lit));}
      else if(t==ty)c=r.y>0.?vec3(.62):mix(vec3(.2,.13,.08),vec3(.3,.28,.25),step(.5,h1))*(.8+.4*step(.5,fract(q.x*2.7)));else c=w*(.8+.2*smoothstep(0.,.3,min(q.y,pl-q.y)));
      float val=exp(-q.z*.42);c*=dag*mix(.011,.095,val)+lit*vec3(1.35,.92,.52)*(.55+.45*smoothstep(4.,0.,length(q-vec3(br*.5,1.9,dp*.5))));
      // Code 16 markeert helder glas in een etalage of bedrijfspand.
      // In de boekhandel ligt de eerste kast achter het glas. Schuif het
      // snijpunt mee met de kijkrichting zodat de ruggen achter de stijlen verdwijnen.
      if(go==17.){
        vec2 p=uv+r.xy/r.z*.56;
        float rek=floor(p.x/1.26), x=fract(p.x/1.26),y=(p.y-.14)/.322;
        float py=fract(y), rij=floor(y);
        float px=x*29.,nr=floor(px), k=hs(vec2(rij*71.+nr,rek));
        vec3 hout=vec3(.18,.087,.038),papier=mix(vec3(.045,.088,.124),vec3(.45,.116,.044),k);
        papier=mix(papier,vec3(.82,.74,.57),step(.745,fract(k*16.)));
        papier*=.69+.31*step(.097,fract(px));
        papier+=vec3(.28,.26,.23)*step(.45,py)*step(py,.54);
        float zicht=1.-smoothstep(.011,.09,fw.x);
        vec3 rekK=mix(vec3(.16,.104,.082),papier*step(py,.58+.35*fract(k*7.)),zicht);
        if(x<.035||py<.086)rekK=hout;
        if(p.y>.135&&p.y<2.07&&p.x>.09&&p.x<6.65&&(p.x<2.34||p.x>4.30))c=mix(c,rekK*(dag*.37+nacht*.09),.86);
        if(p.y>2.42&&p.y<2.45&&p.x>.45&&p.x<6.50)c+=vec3(.39,.31,.22);
      }
      // Deur en etalage gebruiken twee verschillende dieptes. De schappen
      // en toonbank volgen de kijkrichting achter de kozijnen. Het interieur
      // is een invulling naar winkeltype, zonder tekst op de producten.
      if(go>=17.5&&go<21.5){
        bool eet=go==18.,vlees=go==19.,brood=go==20.,supermarkt=go==21.;
        float fijn=1.-smoothstep(.012,.068,max(fw.x,fw.y));
        float brand=dag*.26+nacht*.15;
        vec3 basis=supermarkt?vec3(.37,.375,.33):vec3(.38,.256,.17);
        c=basis*(.09+.18*step(.23,q.y)*step(q.y,2.4));
        if(t==ty&&r.y<0.)c*=.75+.28*step(.52,fract(q.x*.68));
        else if(t==ty){
          // Lampenrijen tegen een licht plafond.
          vec2 strook=abs(fract(q.xz*vec2(.52,.63))-.5);
          c=vec3(.24,.205,.168)*(.7+.3*step(.028,min(strook.x,strook.y)));
          c+=vec3(.67,.575,.38)*step(strook.x,.296)*step(strook.y,.04);
        }else{
          float s=t==tx?q.z:q.x;
          c*=.77+.23*step(.045,fract(.8*s));
          float st=s*(supermarkt?7.4:5.2),v=(q.y-.468)*2.97;
          float b=hs(floor(vec2(st,v)));
          if(!eet&&v>=0.&&v<(vlees?2.:brood?4.:5.)&&fract(s*.287+.19)>.186&&abs(q.x-br*.5)>.54){
            vec3 tint=mix(vec3(.39,.27,.15),vec3(.12,.19,.09),b);
            if(brood)tint=mix(vec3(.42,.2,.04),vec3(.76,.44,.17),b);
            if(vlees)tint=mix(vec3(.37,.087,.058),vec3(.68,.48,.37),b);
            if(supermarkt)tint=mix(tint,vec3(.67,.635,.496),step(.74,b));
            float vol=step(fract(st),.92)*step(fract(v),.36+.56*fract(17.2*b));
            vec3 rij=mix(vec3(.025,.022,.021),tint*.45,vol);
            rij*=1.-.56*smoothstep(.67,.99,fract(st));
            if(fract(v)<.124)rij=supermarkt?vec3(.38,.327,.15):vec3(.143,.086,.07);
            c=mix(c,rij,.36+.64*fijn);
          }
        }
        // De voorste toonbank staat vrij van de achterwand.
        vec2 p=uv+vec2(0.,z0)+r.xy/r.z*(supermarkt?1.86:eet?1.23:.97);
        bool inloop=mt.y>2.&&abs(p.x-mt.x*.5)<(supermarkt?1.072:.604);
        if(!inloop&&p.x>-.38&&p.x<mt.x+.38&&p.y>0.){
          if(eet){
            float tafel=fract(p.x*.74+.128);
            if(p.y<.71&&abs(tafel-.51)<.053)c=vec3(.032,.024,.021);
            if(p.y>=.705&&p.y<.786&&tafel<.883)c=vec3(.33,.193,.094);
            if(p.y>.81&&p.y<1.005&&abs(tafel-.39)<.044)c=vec3(.181,.284,.133);
            float lamp=length(vec2((tafel-.38)*1.32,p.y-2.117));
            if(tafel>.369&&tafel<.391&&p.y>2.17)c=vec3(.037,.028,.021);
            if(lamp<.127&&p.y>2.072)c=p.y<2.1?vec3(1.,.51,.18):vec3(.16,.092,.04);
          }else if(supermarkt){
            vec2 sp=vec2(p.x*6.2,(p.y-.175)/.367);
            if(sp.y>0.&&sp.y<4.&&p.x<mt.x*.584){
              float idx=hs(floor(sp)),vol=step(fract(sp.y),.57+.26*fract(idx*18.));
              vec3 krat=mix(vec3(.13,.22,.11),vec3(.54,.193,.049),idx);
              krat=mix(krat,vec3(.59,.53,.42),step(.754,idx));
              vec3 kleur=mix(vec3(.033),krat*.64,vol);
              kleur*=.62+.38*sin(3.141593*fract(sp.x));
              if(fract(sp.y)<.127)kleur=vec3(.42,.394,.35);
              c=mix(vec3(.193,.14,.08),kleur,fijn);
            }
          }else{
            float hoog=vlees?1.045:.981;
            if(p.y<.623)c=vec3(.128,.093,.069);
            else if(p.y<hoog){
              vec2 v=vec2(p.x*(vlees?3.14:4.81),(p.y-.623)/(hoog-.623)*2.);
              v.x+=floor(v.y)*.323;
              float k=hs(floor(v));
              vec3 soep=mix(vec3(.42,.184,.076),vec3(.89,.572,.248),k);
              if(vlees)soep=mix(vec3(.482,.159,.088),vec3(.885,.53,.41),k);
              float u=length((fract(v)-.5)*vec2(.95,1.32))*mix(.82,1.32,fract(k*38.));
              vec3 bak=mix(soep,vec3(.17,.154,.118),smoothstep(.335,.474,u));
              c=mix(vec3(.185,.132,.068),bak*(.26+.26*fract(k*18.)),fijn);
              if(fract(v.y)<.085)c=vec3(.36,.329,.28);
            }else if(p.y<hoog+.045)c=vec3(.54,.501,.45);
            else if(p.y<hoog+.286)c=mix(c,vec3(.23,.26,.26),.37);
          }
        }
        return max(c,vec3(.005))*brand*vec3(1.,.927,.823);
      }
      // Ingang met een tweede pui, drempel en plafondlicht. Het perspectief
      // loopt achter het glas door. Een donkere ingang toont geen boekenkast.
      if(go==22.){
        vec2 p=uv+r.xy/r.z*1.534;
        float lam=fract((q.x+.12)*.935),rand=abs(fract(p.x*.769)-.5);
        vec3 hal=vec3(.132,.126,.112);
        if(t==ty&&r.y<0.){
          vec2 steen=abs(fract(q.xz*1.63)-.5);
          hal=mix(vec3(.157,.141,.129),vec3(.087,.077,.068),smoothstep(.449,.499,max(steen.x,steen.y)));
          if(q.z<.845)hal=vec3(.045,.037,.032);
        }else if(t==ty&&r.y>0.){
          hal=vec3(.27,.247,.202);
          if(abs(lam-.5)<.2&&abs(fract(q.z*.514)-.5)<.064)hal=vec3(1.05,.969,.801);
        }else if(t==tx){
          hal=mix(vec3(.062,.04,.031),vec3(.245,.211,.167),smoothstep(.75,.79,q.y));
          if(abs(q.y-1.42)<.272&&abs(fract(q.z*.618)-.5)<.18)hal=vec3(.106,.098,.081);
        }else{
          hal=mix(vec3(.072,.057,.046),vec3(.187,.164,.132),step(.08,lam));
          if(q.y<.81)hal*=.37;
        }
        if(p.y+z0>.025&&p.y+z0<2.386){
          hal=mix(hal,vec3(.036,.054,.062),.22);
          if(rand>.478||p.y+z0>2.317||abs(p.y+z0-1.17)<.019)hal=vec3(.061,.053,.041);
        }
        return max(hal,vec3(.009))*(.415*dag+.167*nacht);
      }
      // Onderaan opgetrokken, fijn gestreept rolgordijn in een etalage.
      if(go==23.){
        vec2 p=uv+r.xy/r.z*.19;
        float zoom=.253+.323*h1;
        if(p.y<zoom)return c*.575;
        float ribbel=(.975+.025*sin(251.*p.y)*(1.-smoothstep(.004,.016,fw.y)));
        vec3 stof=mix(vec3(.6,.59,.543),vec3(.368,.39,.39),h2*.62);
        if(p.y<zoom+.029)stof*=.733;
        return stof*ribbel*(.45*dag+.084*nacht);
      }
      // Geperste glazen bouwstenen. De schijnbare dikte en de plek
      // van de reflectie veranderen met de kijkrichting op de gevel.
      if(go==29.||go==30.){
        vec2 maat=max(vec2(1.),floor(mt/.195+.5));
        vec2 blok=uv/mt*maat;
        vec2 cel=floor(blok),v=fract(blok)-.5;
        float celrand=max(abs(v.x),abs(v.y));
        float pixel=max(fw.x,fw.y)/.195;
        float filteren=1.-smoothstep(.067,.41,pixel);
        float zoom=(1.-smoothstep(.419,.492,celrand))*filteren+.88*(1.-filteren);
        float boog=exp(-116.*(celrand-.359)*(celrand-.359))*filteren;
        vec2 schuif=clamp(r.xy/r.z,vec2(-1.),vec2(1.));
        vec2 naad=v+schuif*.218;
        float breking=cos(15.7*length(naad))*filteren;
        float wolk=texture2D(ruis,(cel+v*.49)*.13).r;
        vec3 glas=vec3(.255,.285,.265)*(.67+wolk*.32+.068*breking+.29*boog*(.28+v.y));
        float X=go==29.?cel.x:maat.x-cel.x-1.;
        float Y=cel.y;
        bool donker=(abs(Y-18.)<.1&&(X==5.||X==8.))||(Y==14.&&X==3.)||(Y==10.&&(X==5.||X==8.));
        if(donker)glas*=vec3(.194,.19,.276);
        if(X==11.&&(Y==14.||Y==5.))glas*=vec3(.573,.183,.126);
        vec3 voeg=vec3(.322,.319,.29);
        return mix(voeg,glas,zoom)*(.41*dag+.143*nacht)+c*(.13+.14*boog)+vec3(.58,.407,.22)*nacht*zoom*(donker?.01:.215);
      }
      // Korte vitrage op een roede. Het bovenlicht blijft vrij.
      if(go==28.){
        vec2 p=uv+r.xy/r.z*.095;
        float g=6.283185*p.x/.061;
        float rand=.57+.014*cos(g);
        if(p.y>rand+.027)return c*.48;
        if(p.y>rand)return (p.y>rand+.019?vec3(.149,.148,.149):c*.54)*dag;
        float rimpel=.815+(.152*cos(g)+.029*cos(2.*g))*(1.-smoothstep(.007,.041,fw.x));
        return vec3(.742,.726,.65)*rimpel*(.556*dag+.26*nacht)+c*.14;
      }
      // Een zonnescreen ligt vlak achter het glas. Schuif het doek ten
      // opzichte van de stijlen mee met de kijkrichting. De fijne weving
      // verdwijnt voor de draadjes kleiner worden dan één beeldpunt.
      if(go>=23.5&&go<=26.5){
        vec2 p=uv+r.xy/r.z*.047;
        bool blauw=go==24., lamel=go==26.;
        vec3 stof=blauw?vec3(.107,.289,.491):lamel?vec3(.484,.49,.429):vec3(.056,.067,.067);
        float draad=sin(506.*p.y)*.026*(1.-smoothstep(.002,.012,fw.y));
        float zoom=(p.y<.03||mt.y-p.y<.042)?.56:1.;
        float s=fract(p.x/.094),licht=.92+.08*s;
        float fijn=1.-smoothstep(.017,.077,fw.x);
        if(lamel){
          licht=mix(.855,(.68+.283*s)*smoothstep(.012,.115,s),fijn);
          if(p.y<.024)return c*.611;
        }
        float lood=clamp(.646+.28*uv.y/mt.y,.585,.969);
        return (stof*(licht+draad)*zoom*lood*(.55*dag+.078*nacht)+c*(lamel?.169:.053));
      }
      // Door het buitenscreen van de gymzaal is onderaan diffuus licht
      // van de tegenoverliggende lichtstrook te zien.
      if(go==27.){
        vec2 p=uv+r.xy/r.z*.29;
        float zijde=abs(p.x-mt.x*.5);
        float lek=(1.-smoothstep(.811,.852,zijde)) *
          (2.-smoothstep(.1,.127,abs(p.y-.191))-smoothstep(.172,.201,abs(p.y-.581)));
        return vec3(.045,.054,.068)*(.51*dag+.055*nacht)*(1.+lek*1.35)+c*.031;
      }
      if(go>15.5)return c*(go==17.?1.14:1.55);
      // Behoud de etalages, werk alleen de bestaande woonkamers uit.
      float variant=floor(8.*fract(h2*13.7+h1*8.13));
      vec3 lamp=mix(vec3(1.48,.78,.34),vec3(.99,1.,1.02),smoothstep(.15,.94,h2));
      if(go<13.5){
        float z=dp*(.39+.22*h1);
        vec2 st=(o.xy+r.xy*z/r.z)/vec2(br,pl);
        // Lichtval, koele hoeken en een plint op de zijwanden.
        if(t!=ty) c*=.64+.36*smoothstep(.01,.45,min(q.y,pl-q.y));
        if(t==tx) c*=mix(1.,.51,step(q.y,.107));
        vec2 licht=vec2(.31+.36*h2,.76);
        float gloed=exp(-6.*dot(q.xy/vec2(br,pl)-licht,q.xy/vec2(br,pl)-licht));
        c*=mix(vec3(1.),lamp/vec3(1.35,.92,.52)*(.74+.57*gloed),lit);
        if(t*r.z>z && all(greaterThan(st,vec2(.0))) && all(lessThan(st,vec2(1.)))){
          if(h1>.54)st.x=1.-st.x;
          vec4 tex=plaat(vec2(st.x,1.-st.y),vec4(mod(variant,4.)*.25,1.+floor(variant/4.)*.15625,.25,.15625),fw/vec2(br,pl)*(1.+z*.32));
          vec3 meubel=tex.rgb*(vec3(.13*dag)+lit*lamp*(.50+.32*st.y));
          meubel+=lit*lamp*tex.rgb*1.55*smoothstep(.68,.77,st.y);
          c=mix(c,meubel,tex.a);
        }
      }
      // vensterbank en gordijn
      if(go<.5&&mt.x>.55&&mt.y>.6){float q=fract(h1*13.7+h2*5.3);go=q<.19?1.:q<.3?2.:q<.47?3.:q<.55?12.:q<.61?6.:q<.67?8.:0.;} // de meeste kale ramen toch gordijnen, vitrage of een rolgordijn, per huis vast
      if(ve<.5&&mt.x>.7&&mt.y>.6&&z0<1.6&&go!=14.&&go!=15.){float q=fract(h1*29.3+h2*11.7);if(q<.5)ve=1.+floor(q*15.999);} // planten en potten op de vensterbank beneden
      if(go>0.){float g=go;vec2 p=uv+r.xy/r.z*.14;bool pl_=g<3.5||g==7.||g==11.||g==12.;vec4 a=pl_?doek(g,p.x,mt.x,fw.x,r.x/r.z,h1,h2):g>14.5?vec4(.84,.87,.87,.93*gvMat):g>13.5?vec4(.886,.91,.91,.88*gvMat):plaat(vec2(p.x/mt.x,1.-p.y/mt.y),vec4(mod(g,8.)*.125,.3125+floor(g/8.)*.15625,.125,.15625),fw/mt);
        if(g>13.5){vec4 n=texture2D(ruis,uv*vec2(.55,.4)+vec2(h1,h2)*3.);a.rgb*=(.72+.5*n.g)*(.86+.22*smoothstep(0.,mt.y*.5,uv.y));}
        vec3 s=a.rgb*a.rgb,d=pl_||g>13.5?pow(a.rgb,vec3(g==7.?3.:4.4)):s;c=mix(c,s*dag*(g>13.5?.17:.4)+d*(lit*lamp*.39+.012*nacht),a.a);} // 's avonds schijnt het licht door de stof: donkerder en voller van kleur
      if(ve>0.){float v=ve-1.;vec2 p=uv+r.xy/r.z*.07;p.x+=(2.56-min(mt.x,2.56))*.5+(mt.x<1.7?(h1>.5?.62:-.62):0.);if(p.y>.03&&p.y<.42&&p.x>0.){vec4 a=plaat(vec2(fract(p.x/2.56),1.-(p.y-.03)/.4),vec4(mod(v,2.)*.5,.625+floor(v/2.)*.078125,.5,.078125),fw/vec2(2.56,.4));c=mix(c,a.rgb*a.rgb*(dag*.42+lit*lamp*.4+.01*nacht),a.a*(1.-gvMat));}} // achter matglas is de vensterbank niet te zien
      return c;}`;
  const ruitM = new THREE.MeshStandardMaterial({ color: '#000000', roughness: .05, metalness: 0, envMapIntensity: 1 });
  ruitM.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 maat;varying vec2 vMt;' + VKOP).replace('#include <begin_vertex>', '#include <begin_vertex>' + VZET + 'vMt=maat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRUIT).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 rnd=min(vU,vMt-vU),fwG=fwidth(vU);// spijlen: del = aantal gelijke vakken, 100 + plek van een spijl in procenten, of 200 + plek van twee spijlen even ver van de kant
      float del=floor(vKl.a*255.+.5),ruitNr=0.,stijl_=9.;if(del>199.5){float a=(del-200.)*.01*vMt.x,b=vMt.x-a;ruitNr=step(a,vU.x)+step(b,vU.x);stijl_=min(abs(vU.x-a),abs(vU.x-b));}else if(del>99.5){float a=(del-100.)*.01*vMt.x;ruitNr=step(a,vU.x);stijl_=abs(vU.x-a);}else if(del>1.5){float vakB=vMt.x/del;ruitNr=floor(vU.x/vakB);stijl_=abs(fract(vU.x/vakB+.5)-.5)*vakB;}
      gvG=smoothstep(.055-fwG.x*.5,.055+fwG.x*.5,min(rnd.x,min(rnd.y,stijl_+.035)));if(del<.5)gvG=1.;
      float gor_=floor(vVg.r*255.+.5);gvMat=(gor_==29.||gor_==30.)?gvG*.93:gor_==15.?gvG:gor_==14.?gvG*(1.-smoothstep(-.004,.004+fwG.y,vU.y-vMt.y*.475)):0.; // 15 = matglas, 14 = matte folie op de onderste helft
      diffuseColor.rgb=pow(vKl.rgb,vec3(2.2))*(1.-gvG);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=gor_==27.&&gvG>.01?.37:mix(mix(.6,${mobiel ? '.06' : '.085'},gvG),.42,gvMat);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {float id=hs(vec2(ruitNr,floor(vEx.y*255.+.5))+floor(vEx.z*255.+.5)*.3);vec4 g=texture2D(ruis,vWp.xz*.11+vWp.y*.09);vec3 op=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),la=normalize(cross(op,normal));vec2 bol=clamp(vU/max(vMt,vec2(.1)),0.,1.)-.5; // dubbel glas staat iets bol of hol: de spiegeling vervormt en loopt van de overkant naar de lucht
        normal=normalize(normal+gvG*(la*((id-.5)*.03+bol.x*(fract(id*3.7)-.5)*.11+(g.r-.5)*.012)+op*((fract(id*7.3)-.5)*.045+bol.y*(.05+.11*fract(id*5.1))+(g.g-.5)*.012)));
        if(gor_==29.||gor_==30.){
          vec2 schaal=max(vec2(1.),floor(vMt/.195+.5));
          vec2 punt=vU/vMt*schaal;
          vec2 hol=fract(punt)-.5;
          vec2 ribbel=texture2D(ruis,punt*.26).rg-.5;
          float stil=1.-smoothstep(.013,.072,max(fwG.x,fwG.y));
          vec2 duw=stil*(hol*(.3-.67*length(hol))+ribbel*.18);
          normal=normalize(normal+la*duw.x+op*duw.y);
        }
        if(gvMat>.01){vec4 k=texture2D(ruis,vU*3.1),q=texture2D(ruis,vU*9.7+.37);normal=normalize(normal+gvMat*(la*(k.a+q.b-1.)+op*(k.b+q.a-1.))*.08);}
        gvN2=normalize(normal+(la*(id-.5)*.004+op*(id>.5?.0018:-.0018))*gvG);} // fijne structuur van matglas, in meters`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(gvG>.01)totalEmissiveRadiance+=kamer(normalize(inverseTransformDirection(vNormal,viewMatrix)))*gvG*negS(vU,vMt);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(mix(gor_==27.?.032:gor_>15.5?.163:.27,gor_>=29.?.042:.07,gvMat)),gvG);')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( RE_IndirectSpecular )
      if(gvG>.01)radiance=mix(radiance,luSpiegel(inverseTransformDirection(reflect(-geometryViewDir,gvN2),viewMatrix),material.roughness)*(.25+.75*luZi),.8)*(.7+.65*fract(hs(vec2(floor(vEx.y*255.+.5),floor(vEx.z*255.+.5)))*7.+ruitNr*.37))*mix(1.,negS(vU,vMt),.7); // elke ruit spiegelt net anders // dubbel glas: de tweede ruit staat nooit precies gelijk en spiegelt een fractie ernaast
      #endif`); };
  ruitM.customProgramCacheKey = () => 'gevelruit7';
  const cijferM = new THREE.MeshLambertMaterial({ map: cijfers, alphaTest: .45, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  K.M.gevelmuur = muurM; K.M.ruit = ruitM; // lucht.js mag hier envMap op zetten; anders nemen we die van K.M.glas over
  K.opUur.push(n => { U.dag.value = 1 - n * .985; U.ruis.value = TEX.vuil || TEX.wolk; const e = K.M.glas && K.M.glas.envMap; if (e && ruitM.envMap !== e) { ruitM.envMap = e; ruitM.needsUpdate = true; } if (ruitM.envMap && ruitM.envMap.isRenderTargetTexture) ruitM.envMap.needsPMREMUpdate = true; if (scene.fog) U.lucht.value.copy(scene.fog.color); });
  // ============ openingen: o = { s0,z0,s1,z1, t,sub, kz,dl, d, dorpel, gord,vens,zaad,bits,p1,p2,aan }
  const KB = .06, F = new Vlak(), WITK = [236, 234, 227], DONKER = [44, 46, 48], ALU = [176, 180, 181], ZINK = [143, 149, 153];
  // indeling in ruiten: { r:[s0,z0,s1,z1], v: breedte vleugelprofiel (0 = vast glas), ro:[nx,nz], lood, pn: kleur van dicht paneel, onder: hogere onderregel }
  function deel(o) {
    const { s0, z0, s1, z1, t, sub, dl } = o, w = s1 - s0, h = z1 - z0, k = Math.min(KB, w * .09), m = k * .8, a = s0 + k, b = s1 - k, c = z0 + k * (o.t === T.tuindeur || o.t === T.schuifpui || o.t === T.achterpui ? .6 : 1), d = z1 - k, P = [], pane = (x0, y0, x1, y1, v = 0, e) => P.push({ r: [x0, y0, x1, y1], v, ro: null, ...e });
    const rij = (n, x0, x1, y0, y1, f) => { const q = (x1 - x0 - m * (n - 1)) / n; for (let i = 0; i < n; i++) f(i, x0 + i * (q + m), y0, x0 + i * (q + m) + q, y1); };
    switch (t) {
      case T.zij: if (w < 1.05) pane(a, c, b, d, .05); else { const q = Math.min(.8, w * .34), x = sub ? b - q : a + q; if (sub) { pane(a, c, x - m, d); pane(x, c, b, d, .05); } else { pane(a, c, x, d, .05); pane(x + m, c, b, d); } } break;
      case T.drie: { const q = Math.min(.72, w * .25); pane(a, c, a + q, d, .05); pane(a + q + m, c, b - q - m, d); pane(b - q, c, b, d, .05); break; }
      case T.boven: { const y = d - Math.min(.42, h * .25), q = w * .4; pane(a, c, b, y - m); if (w < 1.3) pane(a, y, b, d, .045); else if (sub) { pane(a, y, b - q - m, d); pane(b - q, y, b, d, .045); } else { pane(a, y, a + q, d, .045); pane(a + q + m, y, b, d); } break; }
      case T.schuif: { const y = c + (d - c) * .54, R = [[[1, 1], [1, 1]], [[2, 1], [1, 1]], [[3, 2], [3, 2]], [[2, 2], [2, 2]], [[2, 1], [2, 2]]][sub] || [[2, 1], [1, 1]]; pane(a, y, b, d, .05, { ro: R[0] }); pane(a, c, b, y + .01, .055, { ro: R[1], diep: .022 }); break; }
      case T.glasl: { const n = Math.max(1, sub), y = d - Math.min(.45, h * .27), L_ = (o.zaad & 3) < 2; rij(n, a, b, c, y - m, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1, n > 1 && (i === 0 || i === n - 1) ? .05 : 0)); rij(n, a, b, y, d, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1, .035, L_ ? { lood: 1 } : { ro: [2, h > 1.7 ? 2 : 1] })); break; }
      case T.stolp: { const y = h > 1.5 ? d - .36 : d; rij(2, a, b, c, h > 1.5 ? y - m : d, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1, .055)); if (h > 1.5) pane(a, y, b, d, .04); break; }
      case T.klein: pane(a, c, b, d, .045); break;
      case T.delen: rij(Math.max(1, sub), a, b, c, d, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1, (sub > 2 ? i % 2 === 0 : i === (o.zaad & 1)) ? .05 : 0)); break;
      case T.tuindeur: { let x0 = a, x1 = b; if (w > 2.35) { const q = (w - 1.75) / 2; pane(a, c, a + q - m, d); pane(b - q + m, c, b, d); x0 = a + q; x1 = b - q; } if (w < 1.25) pane(x0, c, x1, d, .09, { onder: .2, deur: 1 }); else rij(2, x0, x1, c, d, (i, u0, y0, u1, y1) => pane(u0, y0, u1, y1, .09, { onder: .2, deur: i ? -1 : 1 })); break; }
      case T.schuifpui: rij(Math.max(2, sub), a, b, c, d, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1, .07, i ? { greep: 1 } : { diep: .02 })); break;
      case T.achterpui: { const L_ = o.zaad & 1, q = Math.min(.95, w * .5), dx = L_ ? [a, a + q] : [b - q, b], rx = L_ ? [a + q + m, b] : [a, b - q - m], y = c + (o.zaad & 2 ? .72 : .32); pane(dx[0], c, dx[1], d, .1, { onder: o.zaad & 4 ? .8 : .22, deur: L_ ? -1 : 1 }); if (rx[1] - rx[0] > .3) { const n = rx[1] - rx[0] > 1.6 ? 2 : 1; pane(rx[0], c, rx[1], y - m, 0, { pn: o.zaad & 8 ? dl : maalK(dl, .97) }); rij(n, rx[0], rx[1], y, d, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1, i ? .05 : 0)); } break; }
      case T.winkel: { const L_ = sub, q = 1.0, dx = L_ ? [a, a + q] : [b - q, b], rx = L_ ? [a + q + m, b] : [a, b - q - m], y = d - .42; pane(a, y, b, d, 0, { pn: maalK(o.kz, .92) }); if (w > 2.6) { pane(dx[0], c, dx[1], y - m, .08, { onder: .16, deur: L_ ? -1 : 1 }); pane(rx[0], c, rx[1], c + .42, 0, { pn: maalK(o.kz, .75) }); rij(rx[1] - rx[0] > 2.8 ? 2 : 1, rx[0], rx[1], c + .42 + m, y - m, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1)); } else pane(a, c, b, y - m); break; }
      case T.trap: rij(Math.max(1, sub), a, b, c, d, (i, x0, y0, x1, y1) => pane(x0, y0, x1, y1)); break;
      default: pane(a, c, b, d);
    }
    return P;
  }
  // deurblad: g = ruitjes, p = panelen, in delen van breedte en hoogte
  const BLAD = [{ g: [[.15, .56, .46, .9], [.54, .56, .85, .9]], p: [[.15, .1, .46, .48], [.54, .1, .85, .48]] }, { g: [[.28, .52, .72, .88]], p: [[.14, .08, .86, .42]] }, { g: [[.16, .5, .33, .9], [.415, .5, .585, .9], [.67, .5, .84, .9]], p: [[.14, .09, .47, .42], [.53, .09, .86, .42]] }, { g: [[.32, .6, .68, .86]], p: [[.12, .08, .88, .5]], pl: 1 }, { g: [[.14, .36, .86, .92]], p: [[.14, .08, .86, .3]] }, { g: [[.62, .12, .84, .9]], p: [] }, { g: [[.34, .62, .66, .82]], p: [], pl: 1 }, { g: [[.13, .12, .87, .93]], p: [] }, { g: [[.18, .78, .82, .86], [.18, .6, .82, .68], [.18, .42, .82, .5]], p: [] }, { g: [[.16, .14, .27, .9]], p: [], stang: 1 }, { g: [[.4, .76, .6, .86], [.4, .58, .6, .68], [.4, .4, .6, .5], [.4, .22, .6, .32]], p: [], stang: 1 }, { g: [[.16, .56, .47, .72], [.53, .56, .84, .72], [.16, .75, .47, .91], [.53, .75, .84, .91]], p: [[.12, .06, .88, .46]], pl: 1 }, { g: [[.17, .6, .45, .9], [.55, .6, .83, .9]], p: [[.15, .08, .85, .22], [.15, .27, .45, .52], [.55, .27, .85, .52]] }, { g: [[.3, .66, .7, .8]], p: [], pl: 1 }, { g: [[.14, .46, .86, .93]], p: [[.14, .07, .86, .4]] }, { g: [], p: [[.14, .08, .86, .36], [.14, .42, .86, .92]] }];
  function deurvak(o) { // blad, zijlicht en bovenlicht van een voordeur
    const w = o.s1 - o.s0, zl = o.p1 / 100, bl = o.p2 / 100, k = .055, y = o.z1 - k - (bl > .1 ? bl : 0), x0 = o.s0 + k + (zl < 0 ? -zl : 0), x1 = o.s1 - k - (zl > 0 ? zl : 0), R = []; void w;
    if (zl) R.push(zl > 0 ? [x1 + .05, o.z0 + .06, o.s1 - k, o.z1 - k] : [o.s0 + k, o.z0 + .06, x0 - .05, o.z1 - k]); if (bl > .1) R.push([x0, y + .05, x1, o.z1 - k]); return { b: [x0, o.z0 + .02, x1, y], R };
  }
  const inBlad = (b, r) => [b[0] + (b[2] - b[0]) * r[0], b[1] + (b[3] - b[1]) * r[1], b[0] + (b[2] - b[0]) * r[2], b[1] + (b[3] - b[1]) * r[3]];
  const isGlas = t => t < 20;
  // spijlen die de ruit zelf laat zien (ver weg is er geen kozijn): zelfde plek als in deel(). 1..n = gelijke vakken, 100 + p = spijl op p procent, 200 + p = twee spijlen op p procent van de kant
  function vakken(o) {
    const w = o.s1 - o.s0, k = Math.min(KB, w * .09), m = k * .8, pr = x => Math.round(x / w * 100), een = (q, rechts) => 100 + (rechts ? pr(w - k - q - m / 2) : pr(k + q + m / 2));
    switch (o.t) {
      case T.zij: return w < 1.05 ? 1 : een(Math.min(.8, w * .34), !!o.sub);
      case T.drie: return 200 + pr(k + Math.min(.72, w * .25) + m / 2);
      case T.achterpui: return een(Math.min(.95, w * .5), !(o.zaad & 1));
      case T.tuindeur: return w < 1.25 ? 1 : 2;
      case T.schuifpui: return Math.max(2, o.sub);
      case T.stolp: return 2;
      case T.delen: case T.glasl: return Math.max(1, o.sub);
      default: return 1;
    }
  }
  // ---------- laag 0: vlak in de opening
  function opening0(VM, VG, o) {
    const d = -o.d, vl = Math.max(0, Math.min(5, o.z0 > 2 ? .85 : o.z0 > .3 ? o.z0 : 0));
    if (isGlas(o.t)) { const n = vakken(o); F.ruit(VG, o.s0, o.z0, o.s1, o.z1, d - .045, o.kz, n, o.gord, o.vens, o.aan, vl, o.zaad); return; }
    if (o.t === T.deur) { const { b, R } = deurvak(o); F.plat(VM, o.s0, o.z0, o.s1, o.z1, d - .1, o.kz, 0, GRIJS, .1, .8); F.plat(VM, b[0], b[1], b[2], b[3], d - .06, o.dl); for (const r of R) F.ruit(VG, r[0], r[1], r[2], r[3], d - .045, o.kz, 0, o.gord === 15 ? 15 : o.zaad & 1 ? 3 : 0, 0, o.aan, r[1] - o.z0, o.zaad); for (const g of BLAD[o.sub % 16].g) { const r = inBlad(b, g); F.ruit(VG, r[0], r[1], r[2], r[3], d - .035, o.dl, 0, o.zaad & 2 ? 15 : 0, 0, o.aan, r[1] - o.z0, o.zaad >> 1); } return; }
    if (o.t === T.schuurdeur) { F.plat(VM, o.s0, o.z0, o.s1, o.z1, d - .06, o.dl, o.sub === 1 ? 7 : 0); if (o.sub === 0 || o.sub === 2) { const b = [o.s0 + .05, o.z0, o.s1 - .05, o.z1 - .05], r = inBlad(b, o.sub ? [.14, .46, .86, .92] : [.14, .12, .86, .93]); F.ruit(VG, r[0], r[1], r[2], r[3], d - .03, o.dl, 0, o.zaad % 5 === 0 ? 3 : 0, 0, o.aan, r[1] - o.z0, o.zaad); } return; }
    F.plat(VM, o.s0, o.z0, o.s1, o.z1, d - .05, o.dl, o.t === T.rol ? 16 : o.t === T.garage ? (o.sub === 1 ? 14 : 15) : o.t === T.garagedubbel ? 7 : 0, maalK(o.dl, .6), .2);
  }
  // ---------- laag 1: negge, kozijn, vleugels, roeden, dorpel
  function opening1(V, o, ba) {
    const { s0, z0, s1, z1 } = o, d = -o.d, rand = o.t === T.rol || o.t === T.garage;
    F.zij(V, s0, z0, z1, d - .06, 0, 1, ba.k, ba.so, ba.vk, ba.nu, .62, .92); F.zij(V, s1, z0, z1, d - .06, 0, -1, ba.k, ba.so, ba.vk, ba.nu, .62, .92); F.lig(V, s0, s1, z1, z1, d - .06, 0, -1, ba.k, ba.so > 4 ? ba.so : 8, ba.vk, ba.nu, .4, .7);
    if (isGlas(o.t)) {
      const P = deel(o); F.gaten(V, s0, z0, s1, z1, d, P.map(p => p.r), o.kz);
      for (const p of P) { const [a, b, c, e] = p.r, q = d - .012 - (p.diep || 0); if (p.pn) { F.plat(V, a, b, c, e, d - .02, p.pn, 0, GRIJS, .1, .94); continue; } const kl = p.v ? o.dl : o.kz, v = p.v || .012, on = p.onder || v, i = [a + v, b + on, c - v, e - v]; F.gaten(V, a, b, c, e, q, [i], kl); p.i = i; if (p.ro) roeden(V, i, p.ro, q - .006, kl, .024); if (p.lood) lood(V, i, q - .012, o.zaad); }
      o.P = P;
    } else if (o.t === T.deur) {
      const { b, R } = deurvak(o), B = BLAD[o.sub % 16], g = B.g.map(r => inBlad(b, r)); F.gaten(V, s0, z0, s1, z1, d, [b, ...R], o.kz); F.gaten(V, b[0], b[1], b[2], b[3], d - .02, g, o.dl, B.pl ? 7 : 0, GRIJS, .1); if (o.sub === 2) for (const r of g) roeden(V, r, [1, 2], d - .024, o.dl, .018); o.B = [b, R, g, B];
    } else if (o.t === T.schuurdeur) { const k = .055, b = [s0 + k, z0, s1 - k, z1 - k], r = o.sub === 0 ? [.14, .12, .86, .93] : o.sub === 2 ? [.14, .46, .86, .92] : null, g = r ? [inBlad(b, r)] : []; F.gaten(V, s0, z0, s1, z1, d, [b], o.kz); F.gaten(V, b[0], b[1], b[2], b[3], d - .015, g, o.dl, o.sub === 1 || o.sub === 3 ? 7 : 0, GRIJS, .1); if (o.sub === 4) for (const y of [.25, 1.05, 1.75]) F.blok(V, b[0] + .02, z0 + y, b[2] - .02, z0 + y + .1, d - .015, d + .01, o.dl); o.B = [b, [], g, { p: [], stang: 0 }]; }
    else { const k = rand ? .05 : .06; F.gaten(V, s0, z0, s1, z1, d, [[s0 + k, z0, s1 - k, z1 - k]], o.t === T.rol ? ZINK : o.kz); if (o.t === T.garagedubbel) F.plat(V, (s0 + s1) / 2 - .02, z0, (s0 + s1) / 2 + .02, z1 - k, d - .04, maalK(o.dl, .5)); }
    // dorpel
    const y = z0, p = o.dorpel; if (p === 1) F.blok(V, s0 - .05, y - .07, s1 + .05, y + .004, d - .02, .045, [112, 116, 119], 8); else if (p === 2) { F.lig(V, s0 - .03, s1 + .03, y + .012, y - .035, d - .01, .05, 1, [98, 62, 50], 0, GRIJS, .1, .8, 1); F.plat(V, s0 - .03, y - .085, s1 + .03, y - .035, .05, [98, 62, 50], 15, [40, 26, 22], .1, .9, [F.us + s0, 0, F.us + s1, .05]); } else if (p === 3) F.blok(V, s0 - .06, y - .085, s1 + .06, y + .004, d - .02, .05, [186, 182, 172], 8); else if (p === 4) { F.lig(V, s0 - .02, s1 + .02, y + .012, y - .012, d - .02, .045, 1, o.t < 20 && o.zaad % 3 ? ALU : o.kz, 0, GRIJS, .1, .85, 1); F.plat(V, s0 - .02, y - .035, s1 + .02, y - .012, .045, ALU); }
    if (o.bits & 1) { F.blok(V, s0 - .02, z1 - .02, s1 + .02, z1 + .17, .0, .15, o.zaad & 1 ? WITK : ALU); F.blok(V, s0 - .01, z0, s0 + .045, z1, 0, .035, ALU); F.blok(V, s1 - .045, z0, s1 + .01, z1, 0, .035, ALU); if (o.p2) F.plat(V, s0 + .02, z1 - (z1 - z0) * o.p2 / 100, s1 - .02, z1, .015, [208, 206, 198], 16); }
    if (o.t === T.winkel) F.blok(V, s0 - .05, z0 - .03, s1 + .05, z0 + .01, d, .02, [120, 122, 122], 8);
  }
  const roeden = (V, i, [nx, nz], d, k, b) => { const w = i[2] - i[0], h = i[3] - i[1]; for (let q = 1; q < nx; q++) F.plat(V, i[0] + w * q / nx - b / 2, i[1], i[0] + w * q / nx + b / 2, i[3], d, k); for (let q = 1; q < nz; q++) F.plat(V, i[0], i[1] + h * q / nz - b / 2, i[2], i[1] + h * q / nz + b / 2, d - .001, k); };
  const GLOED = [[196, 120, 50], [70, 110, 90], [150, 60, 50], [200, 180, 110], [80, 100, 140]];
  function lood(V, i, d, z) { const w = i[2] - i[0], h = i[3] - i[1], k = [58, 58, 56]; F.plat(V, i[0] + w * .5 - w * .13, i[1] + h * .3, i[0] + w * .5 + w * .13, i[1] + h * .7, d - .002, GLOED[z % 5]); for (const q of [.22, .37, .63, .78]) F.plat(V, i[0] + w * q - .004, i[1], i[0] + w * q + .004, i[3], d, k); for (const q of [.3, .7]) F.plat(V, i[0], i[1] + h * q - .004, i[2], i[1] + h * q + .004, d - .0005, k); }
  // ---------- laag 2: diepte in de profielen en beslag
  const doosje = (V, r, d0, d1, k) => { const q = maalK(k, .96); F.zij(V, r[0], r[1], r[3], d0, d1, 1, q, 0, GRIJS, .1, .7, .95); F.zij(V, r[2], r[1], r[3], d0, d1, -1, q, 0, GRIJS, .1, .7, .95); F.lig(V, r[0], r[2], r[3], r[3], d0, d1, -1, q, 0, GRIJS, .1, .5, .8); F.lig(V, r[0], r[2], r[1] + .004, r[1], d0, d1, 1, q, 0, GRIJS, .1, .85, 1); };
  const naad = (V, r, d, k, b = .006) => { const q = maalK(k, .45); F.plat(V, r[0], r[1], r[0] + b, r[3], d, q); F.plat(V, r[2] - b, r[1], r[2], r[3], d, q); F.plat(V, r[0], r[3] - b, r[2], r[3], d, q); F.plat(V, r[0], r[1], r[2], r[1] + b, d, q); };
  function opening2(V, o) {
    const d = -o.d;
    if (!(o.bits & 1) && o.t !== T.rol) naad(V, [o.s0, o.z0, o.s1, o.z1], d + .002, o.kz, .008); // kitvoeg en schaduwnaad tussen metselwerk en kozijn
    if (o.P) for (const p of o.P) { if (p.pn) { naad(V, p.r, d - .011, p.pn, .008); continue; } const kl = p.v ? o.dl : o.kz; doosje(V, p.i, d - .044, d - .012 - (p.diep || 0), kl); if (p.v) { naad(V, p.r, d - .004 - (p.diep || 0), kl); if (p.deur) { const x = p.deur > 0 ? p.r[2] - .05 : p.r[0] + .05, y = p.r[1] + 1.02; F.blok(V, x - .018, y - .1, x + .018, y + .1, d - .01, d + .002, ALU, 18); F.blok(V, p.deur > 0 ? x - .12 : x, y + .02, p.deur > 0 ? x : x + .12, y + .04, d + .03, d + .048, ALU, 18); } else if (p.greep) F.blok(V, p.r[0] + .025, p.r[1] + .9, p.r[0] + .045, p.r[1] + 1.2, d - .01, d + .03, ALU, 18); } }
    if (o.B) {
      const [b, R, g, B] = o.B; for (const r of R) doosje(V, r, d - .045, d, o.kz); for (const r of g) { doosje(V, r, d - .035, d - .02, o.dl); naad(V, [r[0] - .018, r[1] - .018, r[2] + .018, r[3] + .018], d - .011, maalK(o.dl, 1.5), .006); } naad(V, b, d - .012, o.dl);
      for (const q of B.p) { const r = inBlad(b, q); naad(V, r, d - .011, o.dl, .012); naad(V, [r[0] + .03, r[1] + .03, r[2] - .03, r[3] - .03], d - .010, maalK(o.dl, 1.9), .007); }
      const L_ = o.zaad & 1, x = L_ ? b[2] - .06 : b[0] + .06, y = b[1] + 1.03, me = o.zaad % 3 === 0 ? [176, 146, 78] : ALU; if (B.stang) F.blok(V, x - .015, b[1] + .55, x + .015, b[1] + 1.6, d + .025, d + .05, ALU, 18); else { F.blok(V, x - .02, y - .11, x + .02, y + .1, d - .02, d - .006, me, 18); F.blok(V, L_ ? x - .11 : x, y + .03, L_ ? x : x + .11, y + .05, d + .02, d + .036, me, 18); }
      if (o.t === T.deur) { const bx = (b[0] + b[2]) / 2, by = b[1] + (g.some(r => r[1] < b[1] + 1.05 && r[3] > b[1] + .85 && r[0] < bx + .1 && r[2] > bx - .1) ? .2 : .95); F.blok(V, bx - .14, by, bx + .14, by + .055, d - .02, d - .01, me, 18); F.plat(V, bx - .12, by + .012, bx + .12, by + .043, d - .008, maalK(me, .75), 18); F.blok(V, b[0], b[1] + .01, b[2], b[1] + .05, d - .02, d, maalK(o.dl, .9)); }
    }
    if (o.t === T.garage) { const m = (o.s0 + o.s1) / 2; F.blok(V, m - .06, o.z0 + .95, m + .06, o.z0 + 1, d - .05, d - .01, ALU, 18); naad(V, [o.s0 + .05, o.z0, o.s1 - .05, o.z1 - .05], d - .038, o.dl, .012); }
    if (o.t === T.garagedubbel) { const m = (o.s0 + o.s1) / 2; for (const y of [.35, 1.7]) for (const q of [-1, 1]) F.blok(V, q < 0 ? o.s0 + .07 : m + .35, o.z0 + y, q < 0 ? m - .35 : o.s1 - .07, o.z0 + y + .05, d - .05, d - .035, DONKER, 18); F.blok(V, m + .05, o.z0 + 1, m + .09, o.z0 + 1.15, d - .05, d - .01, ALU, 18); }
    if (o.bits & 2 && o.P) { const p = o.P[0].r; F.blok(V, p[0], p[3] - .06, p[2], p[3], d - .02, d + .012, ALU, 15, maalK(ALU, .5)); }
  }
  // ============ verwering en schaduwlijnen (vaste keuzes per pand)
  const ringen = (S, O, e) => S.r.map(q => { if (typeof q === 'number') { const o = O[-q - 1]; return [o.s0, o.z0, o.s1, o.z0, o.s1, o.z1, o.s0, o.z1]; } const a = []; for (let i = 0; i < q[1] * 2; i++) a.push(ST[q[0] + i] * e); return a; });
  const erin = (R, x, y) => { let c = false; for (const a of R) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) if ((a[i + 1] > y) !== (a[j + 1] > y) && x < (a[j] - a[i]) * (y - a[i + 1]) / (a[j + 1] - a[i + 1]) + a[i]) c = !c; return c; };
  const stukBij = (stuk, WR, x, y) => { for (let i = stuk.length - 1; i >= 0; i--) if (erin(WR[i], x, y)) return i; return -1; };
  const onderkant = (S, R) => { if (S.so !== 3) return F.zg; let m = 9e9; for (let i = 1; i < R[0].length; i += 2) m = Math.min(m, R[0][i]); return -(m - .006); };
  // donkere strook onder dakrand, goot of windveer: langs elke bovenkant van de muur waar niets boven zit
  function dakschaduw(V, stuk, O, no, WR) {
    for (let i = 0; i < stuk.length; i++) {
      const S = stuk[i], a = WR[i][0], v0 = onderkant(S, WR[i]);
      for (let j = 0; j < a.length; j += 2) {
        let x0 = a[j], y0 = a[j + 1], x1 = a[(j + 2) % a.length], y1 = a[(j + 3) % a.length]; if (x1 < x0) { [x0, y0, x1, y1] = [x1, y1, x0, y0]; }
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, sch = (y1 - y0) / (x1 - x0 || 1e-6);
        if (x1 - x0 < .4 || my < 1.9 || Math.abs(sch) > 1.8 || !erin(WR[i], mx, my - .06)) continue;
        const h = Math.abs(sch) < .08 ? .24 : .36, hard = Math.abs(sch) < .08 ? .68 : .55, X = [x0, x1]; for (let q = 0; q < no; q++) for (const x of [O[q].s0 - .004, O[q].s1 + .004]) if (x > x0 && x < x1) X.push(x); X.sort((p, q) => p - q);
        for (let n = 0; n + 1 < X.length; n++) {
          const l = X[n], r = X[n + 1], yl = y0 + (l - x0) * sch, yr = y0 + (r - x0) * sch, c = (l + r) / 2, yc = (yl + yr) / 2; if (r - l < .02 || stukBij(stuk, WR, c, yc + .07) >= 0 || O.slice(0, no).some(o => o.s0 < c && o.s1 > c && o.z0 < yc + .1 && o.z1 > yc - .01)) continue; // alleen waar echt niets boven zit
          let hh = h; for (let q = 0; q < no; q++) { const o = O[q]; if (o.s0 < r && o.s1 > l && o.z0 < Math.max(yl, yr)) hh = Math.min(hh, Math.min(yl, yr) - o.z1 - .012); } if (hh < .05) continue;
          F.verloop(V, [[l, yl - hh, 1], [r, yr - hh, 1], [r, yr, hard], [l, yl, hard]], .012, S.k, S.so, S.vk, S.nu, v0);
        }
      }
    }
  }
  // rollaag of betonlatei boven de ramen van gemetselde panden: per pand een vaste keuze (niet in de brondata, wel op bijna elke gevel te zien)
  function latei(V, stuk, O, no, X, WR, ba, kans) {
    if (kans > .66 || (ba.so !== 1 && ba.so !== 2) || X.some(x => x[0] === 14)) return; const rol = kans < .46, hh = rol ? .21 : .105;
    for (let q = 0; q < no; q++) {
      const o = O[q]; if (o.bits & 1 || o.z1 - o.z0 < .6 || o.s1 - o.s0 < .4 || !(isGlas(o.t) || o.t === T.deur)) continue; const s0 = o.s0 - (rol ? .055 : .1), s1 = o.s1 + (rol ? .055 : .1), z0 = o.z1 + .002, z1 = z0 + hh;
      let vrij = true; for (let p = 0; p < no; p++) { const b = O[p]; if (p !== q && b.s0 < s1 && b.s1 > s0 && b.z1 > z0 + .01 && b.z0 < z1 + .02) vrij = false; }
      if (!vrij) continue; const i = stukBij(stuk, WR, (s0 + s1) / 2, z1 + .03); if (i < 0 || stuk[i].so !== ba.so || stukBij(stuk, WR, s0 + .01, z1 + .02) !== i || stukBij(stuk, WR, s1 - .01, z1 + .02) !== i || stukBij(stuk, WR, (s0 + s1) / 2, z0 + .05) !== i) continue; // ligt er al een latei in de gegevens (eigen muurstuk), dan niets erbij
      if (rol) F.plat(V, s0, z0, s1, z1, .008, maalK(stuk[i].k, .84), 3, stuk[i].vk, stuk[i].nu, .96, [F.us + s0, .006, F.us + s1, .006 + hh]); else F.blok(V, s0, z0, s1, z1, 0, .02, [180, 176, 166], 8, GRIJS, .1);
    }
  }
  // dichtbij: schaduw van de neg op het kozijn, en onder de dorpel een schaduwrand met lekstrepen (het sterkst aan de uiteinden)
  function sporen(V, o, stuk, O, no, WR) {
    const { s0, z0, s1, z1 } = o, d = -o.d, w = s1 - s0;
    if ((isGlas(o.t) || o.t === T.deur || o.t === T.schuurdeur) && !(o.bits & 1)) { const k = Math.min(KB, w * .09); F.verloop(V, [[s0, z1 - .075, 1], [s1, z1 - .075, 1], [s1, z1, .5], [s0, z1, .5]], d + .0015, o.kz); F.verloop(V, [[s0, z0, .84], [s0 + k, z0, 1], [s0 + k, z1 - .075, 1], [s0, z1 - .075, .84]], d + .0012, o.kz); }
    if (!o.dorpel || z0 < .25 || o.t === T.rol || o.t === T.garage) return;
    const top = z0 - (o.dorpel === 4 ? .035 : o.dorpel === 1 ? .07 : .085), m = (s0 + s1) / 2; let onder = Math.max(.02, top - .6);
    for (let q = 0; q < no; q++) { const b = O[q]; if (b !== o && b.s0 < s1 + .06 && b.s1 > s0 - .06 && b.z0 < top && b.z1 > onder) onder = b.z1 + .02; }
    const i = stukBij(stuk, WR, m, top - .03); if (i < 0 || top - onder < .1) return; const S = stuk[i]; if (stukBij(stuk, WR, m, onder + .01) !== i) onder = top - .12; if (stukBij(stuk, WR, m, onder + .01) !== i) return;
    let l = s0 - .05, r = s1 + .05; if (stukBij(stuk, WR, l + .005, top - .05) !== i) l = s0; if (stukBij(stuk, WR, r - .005, top - .05) !== i) r = s1;
    const Xs = [l, l + .07, l + .17, r - .17, r - .07, r], A = [1, .6, .82, .82, .6, 1], v0 = onderkant(S, WR[i]);
    for (let n = 0; n < 5; n++) F.verloop(V, [[Xs[n], onder, 1], [Xs[n + 1], onder, 1], [Xs[n + 1], top, A[n + 1]], [Xs[n], top, A[n]]], .006, S.k, S.so | 64, S.vk, S.nu, v0); // zacht uitlopend naar opzij
    F.verloop(V, [[s0 - .02, top - .1, 1], [s1 + .02, top - .1, 1], [s1 + .03, top, .42], [s0 - .03, top, .42]], .0075, S.k, S.so, S.vk, S.nu, v0); // slagschaduw van de dorpel
  }
  // ============ losse dingen aan de muur: [soort, s, z, a, b, c, d, e] ; e = maat per eenheid van a, b
  const cijfer = (C, s, z, h, d, tekst, stijl, k) => { let x = s - (tekst.length - 1) * h * .3; for (const t of tekst) { const n = +t; C.push([x - h * .4, z, x + h * .4, z + h, d, n, stijl, k]); x += h * .6; } };
  function ding1(V, x, e, c) {
    const [so, , , a, b, q, r] = x, s = x[1] * e, z = x[2] * e; let k;
    switch (so) {
      case 1: k = PAL[b]; F.buis(V, s, z - .15, z + a * e, .075, .04, k, 7); F.blok(V, s - .07, z + a * e - .16, s + .07, z + a * e, 0, .16, k, 18); break;
      case 4: { const w = a * e, d = b * e, l = s + w; k = PAL[r]; if (q === 0) { F.blok(V, s, z, l, z + .1, 0, d, k, 8); F.lig(V, s - .01, l + .01, z + .1, z + .1, 0, d + .02, 1, ZINK); } else if (q === 1 || q === 2) { F.blok(V, s, z, l, z + .16, 0, d, k); F.lig(V, s - .02, l + .02, z + .165, z + .165, 0, d + .02, 1, [90, 90, 88], 8); F.blok(V, s - .015, z + .13, l + .015, z + .17, 0, d + .015, q === 1 ? ZINK : maalK(k, .9)); if (q === 1) for (const u of [s + .12, l - .12]) schoor(V, u, z, d * .75, .42, k); }
        else if (q === 3) { const pk = [150, 88, 66]; F.lig(V, s - .06, l + .06, z + .52, z + .06, 0, d, 1, pk, 14, maalK(pk, .4)); F.plat(V, s - .06, z, l + .06, z + .09, d - .02, k); F.lig(V, s, l, z + .01, z + .01, 0, d - .02, -1, k); for (const u of [[s - .06, -1], [l + .06, 1]]) driehoekje(V, u[0], z, z + .52, d, u[1], k); for (const u of [s + .1, l - .1]) schoor(V, u, z, d * .7, .4, k); }
        else if (q === 6) F.blok(V, s, z, l, z + .24, 0, d, k); else { F.blok(V, s, z, l, z + .09, 0, d, k); F.lig(V, s, l, z + .1, z + .1, 0, d, 1, [96, 98, 98]); if (q === 5) for (const u of [s + .06, l - .06]) F.buis(V, u, -.1, z, d - .1, .035, k, 6); } break; }
      case 5: { const w = a * e, uit = b / 100; k = PAL[q]; F.blok(V, s, z - .1, s + w, z + .02, 0, .13, uit ? WITK : maalK(k, .9)); if (uit) { F.lig(V, s + .04, s + w - .04, z - .05, z - .05 - uit * .62, .08, .08 + uit, 1, k, 15, maalK(k, .5)); F.lig(V, s + .04, s + w - .04, z - .056, z - .056 - uit * .62, .08, .08 + uit, -1, maalK(k, .8)); F.plat(V, s + .04, z - .05 - uit * .62 - .16, s + w - .04, z - .05 - uit * .62, .08 + uit, k, 15, maalK(k, .5)); for (const u of [s + .1, s + w - .1]) schuin(V, u, z - .3, .06, z - .07 - uit * .62, .06 + uit, ALU); } break; }
      case 6: { const w = a * e, h = b * e, lw = w / 2 + .02; k = PAL[q]; for (const m of [0, 1]) { const u0 = m ? s + w + .02 : s - lw - .02, u1 = u0 + lw; F.blok(V, u0, z + .01, u1, z + h - .01, .02, .055, k, r === 1 ? 7 : 0); if (r === 3) { const m_ = (u0 + u1) / 2; for (const u of [u0, u1]) punten(V, [[u, z + .03], [u, z + h - .03], [m_, z + h / 2]], .057, [226, 222, 212]); } const p = r === 2 ? [[.12, .06, .88, .6], [.12, .66, .88, .94]] : r === 0 ? [[.12, .05, .88, .47], [.12, .53, .88, .95]] : []; for (const t of p) { const i = inBlad([u0, z, u1, z + h], t); F.plat(V, i[0], i[1], i[2], i[3], .058, maalK(k, 1.25), r === 2 ? 14 : 0, maalK(k, .4)); } } break; }
      case 12: { const w = a * e; k = PAL[b]; const n = Math.max(2, Math.round(w / .72)); F.blok(V, s, z - (q === 1 ? .3 : .12), s + w, z - .02, 0, .035, k); if (q !== 2) for (let i = 0; i <= n; i++) { const u = Math.min(s + w - .1, s + .02 + i * (w - .1) / n); F.blok(V, u, z - .1, u + .085, z, 0, .2, k); F.blok(V, u, z - .17, u + .085, z - .1, 0, .12, k); } F.blok(V, s, z - .02, s + w, z + .0, 0, .27, k); break; }
      case 17: { const w = a * e; k = PAL[b]; if (q === 7) { F.blok(V, s, z + 1.0, s + w, z + 1.04, .05, .09, k, 18); F.blok(V, s, z + .1, s + w, z + .13, .05, .08, k, 18); const n = Math.round(w / .12); for (let i = 0; i <= n; i++) F.blok(V, s + i * (w - .014) / n, z + .13, s + i * (w - .014) / n + .014, z + 1, .06, .075, k, 18, GRIJS, .1, false); } break; }
      case 21: { // opstap en deurmat op de echte grond
        const w = a * e, d = b * e, m = F.P(s, 0, .32 + d * .3), g = K.hoogte(m[0] + CX_, CY_ - m[2]); if (g === null) break; const zt = z - .015, h = zt + F.zg - g; if (h > .03 && h < .8) { const kl = [[176, 172, 162], [120, 122, 122], [150, 96, 78], [186, 182, 172]][q % 4], so_ = q % 4 === 2 ? 1 : 8; F.blok(V, s - w / 2, g - F.zg - .1, s + w / 2, zt, 0, d, kl, so_, [150, 144, 134], .3, false); if (h > .24) F.blok(V, s - w / 2, g - F.zg - .1, s + w / 2, zt - h * .5, d, d + .3, kl, so_, [150, 144, 134], .3, false); } if (r < 5) F.lig(V, s - .32, s + .32, Math.max(zt, g - F.zg) + .014, Math.max(zt, g - F.zg) + .014, h > .03 && d < .5 ? .02 : .06, h > .03 && d < .5 ? Math.min(d - .02, .42) : .5, 1, [[84, 66, 44], [52, 52, 50], [96, 74, 48], [60, 64, 62], [110, 88, 58]][r], 17); break; }
      case 7: { const h = q => q; void h; F.blok(V, s - .03, z - .25, s + .03, z, 0, .03, ALU, 18); F.blok(V, s - .02, z - .05, s + .02, z - .01, .03, .3, ALU, 18); schotel(V, s, z, .38, a * Math.PI / 180); break; }
      case 8: F.blok(V, s - .42, z, s + .42, z + .58, .08, .4, [222, 221, 214], 0); F.plat(V, s - .34, z + .06, s + .16, z + .52, .405, [70, 72, 72], 16); F.blok(V, s - .35, z - .05, s - .3, z, 0, .4, ALU, 18); F.blok(V, s + .3, z - .05, s + .35, z, 0, .4, ALU, 18); break;
    } void c;
  }
  // driehoek in het muurvlak op diepte d (zandloper op luiken)
  const punten = (V, P, d, k) => { V.ruim(3, 3); const a = V.n; for (const [s, z] of P) { const p = F.P(s, z, d); V.pt(p[0], p[1], p[2], F.mx, 0, F.mz, s, z, k, 0, GRIJS, .1, z, 1); } const l = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]); V.i[V.m++] = a; V.i[V.m++] = a + (l > 0 ? 1 : 2); V.i[V.m++] = a + (l > 0 ? 2 : 1); };
  const driehoekje = (V, s, z0, z1, d, kant, k) => { V.ruim(3, 3); const a = V.n, q = (z, t) => { const p = F.P(s, z, t); V.pt(p[0], p[1], p[2], F.rx * kant, 0, F.rz * kant, t, z, k, 0, GRIJS, .1, 3, 1); }; if (kant > 0) { q(z0 + .06, d); q(z0 + .06, 0); q(z1, 0); } else { q(z0 + .06, 0); q(z0 + .06, d); q(z1, 0); } V.i[V.m++] = a; V.i[V.m++] = a + 1; V.i[V.m++] = a + 2; };
  // schuine lat van (s, z0, d0) naar (s, z1, d1)
  const schuin = (V, s, z0, d0, z1, d1, k, b = .02) => { const l = Math.hypot(z1 - z0, d1 - d0) || 1, nz = -(d1 - d0) / l * b, nd = (z1 - z0) / l * b; for (const kant of [-1, 1]) { V.ruim(4, 6); const a = V.n, q = (z, d) => { const p = F.P(s + kant * b, z, d); V.pt(p[0], p[1], p[2], F.rx * kant, 0, F.rz * kant, 0, 0, k, 18, GRIJS, .1, 3, 1); }; q(z0 - nz, d0 - nd); q(z0 + nz, d0 + nd); q(z1 + nz, d1 + nd); q(z1 - nz, d1 - nd); V.vier(a); } F.lig(V, s - b, s + b, z0 + nz, z1 + nz, d0 + nd, d1 + nd, -1, k, 18); F.lig(V, s - b, s + b, z0 - nz, z1 - nz, d0 - nd, d1 - nd, 1, k, 18); };
  const schoor = (V, s, z, d, h, k) => { F.blok(V, s - .03, z - h, s + .03, z, 0, .05, k); schuin(V, s, z - h + .04, .04, z - .02, d, k, .025); };
  const schotel = (V, s, z, r, az) => { const c = F.P(s, z, .42), dir = [Math.cos(2.62) * -.87, .5, 0]; /* zuidzuidoost, 30 graden omhoog */ const u = [.34, .5, .8], n = Math.hypot(...u), N = u.map(v => v / n), A = [N[2], 0, -N[0]], la = Math.hypot(...A), X = A.map(v => v / la), Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]]; void az; void dir; const m = 12, k = [214, 212, 204]; V.ruim(m + 1, m * 3); const a = V.n; V.pt(c[0] - N[0] * .07, c[1] - N[1] * .07, c[2] - N[2] * .07, N[0], N[1], N[2], 0, 0, k, 0, GRIJS, .1, 3, .85); for (let i = 0; i < m; i++) { const h = i / m * 6.2832, x = Math.cos(h) * r, y = Math.sin(h) * r; V.pt(c[0] + X[0] * x + Y[0] * y, c[1] + X[1] * x + Y[1] * y, c[2] + X[2] * x + Y[2] * y, N[0] * .9 - X[0] * Math.cos(h) * .4, N[1] * .9, N[2] * .9, 0, 0, k, 0, GRIJS, .1, 3, 1); V.i[V.m++] = a; V.i[V.m++] = a + 1 + i; V.i[V.m++] = a + 1 + (i + 1) % m; } };
  function ding2(V, x, e, C) {
    const [so, , , a, b] = x, s = x[1] * e, z = x[2] * e;
    switch (so) {
      case 1: for (let y = .5; y < a * e - .3; y += 1.8) F.blok(V, s - .05, z + y, s + .05, z + y + .025, 0, .125, maalK(PAL[b], .85), 18); break;
      case 2: { const uit = .1, m = a; if (m === 0) { F.blok(V, s - .05, z - .02, s + .05, z + .1, 0, .03, DONKER, 18); F.blok(V, s - .08, z - .2, s + .08, z + .02, uit - .03, uit + .13, [226, 222, 200], 0); F.blok(V, s - .1, z + .02, s + .1, z + .06, uit - .05, uit + .15, DONKER, 18); } else if (m === 1) { F.buis(V, s, z - .14, z + .1, .07, .05, [70, 72, 74], 8); F.lig(V, s - .05, s + .05, z + .1, z + .1, .02, .12, 1, [70, 72, 74]); } else if (m === 2) { F.blok(V, s - .11, z - .06, s + .11, z + .06, 0, .09, [232, 230, 220], 0); F.blok(V, s - .12, z + .05, s + .12, z + .075, 0, .1, [60, 62, 62]); } else if (m === 3) { F.buis(V, s, z - .16, z + .02, .1, .075, [230, 226, 208], 8); F.blok(V, s - .09, z + .02, s + .09, z + .05, 0, .19, ALU, 18); } else F.blok(V, s - .06, z - .13, s + .06, z + .1, 0, .08, m === 4 ? DONKER : ALU, 18); break; }
      case 3: { const t = String(a), n = t.length, st = b; if (st === 9) { cijfer(C, s, z - .1, .085, .0, t, 0, W1); break; } if (st === 0) { const w = .1 + n * .05; F.blok(V, s - w, z - .09, s + w, z + .11, 0, .012, [16, 62, 132]); naad(V, [s - w + .012, z - .078, s + w - .012, z + .098], .0135, [255, 255, 255].map(v => v * 2), .005); cijfer(C, s, z - .055, .13, .015, t, 0, W1); } else if (st === 1) cijfer(C, s, z - .08, .19, .008, t, 1, [40, 40, 42]); else if (st === 2) { F.blok(V, s - .13, z - .08, s + .13, z + .1, 0, .015, [96, 100, 104], 8); cijfer(C, s, z - .05, .13, .018, t, 3, [235, 235, 232]); } else if (st === 3) cijfer(C, s, z - .1, .22, .008, t, 2, [214, 216, 216]); else { F.blok(V, s - .11, z - .07, s + .11, z + .09, 0, .012, [240, 238, 230]); cijfer(C, s, z - .045, .12, .015, t, 0, [30, 32, 34]); } break; }
      case 16: F.blok(V, s - .03, z, s + .03, z + .1, 0, .02, a ? DONKER : [228, 226, 218], 0); F.blok(V, s - .012, z + .055, s + .012, z + .08, .02, .026, [90, 92, 94], 18); break;
      case 9: F.blok(V, s - .015, z - .6, s + .015, z, 0, .03, [184, 120, 76], 18); F.blok(V, s - .02, z, s + .02, z + .06, 0, .1, [186, 156, 82], 18); break;
      case 10: F.blok(V, s - .11, z - .035, s + .11, z + .035, 0, .008, [120, 118, 112], 16); break;
      case 11: { const k = [48, 46, 44]; F.blok(V, s - .022, z - .32, s + .022, z + .32, 0, .03, k, 18); if (a) for (const q of a === 1 ? [-.3, .3] : [0]) F.blok(V, s - .14, z + q - .02, s + .14, z + q + .02, 0, .028, k, 18); break; }
      case 19: schuin(V, s, z, .02, z + .22, .3, ALU, .018); F.blok(V, s - .04, z - .06, s + .04, z + .08, 0, .03, ALU, 18); break;
    }
  }
  // ============ de stroom lezen: per gebouw muurvlakken met stukken, openingen en dingen
  const foto = await self.GEVELFOTO?.begin(K); // (x, y, rx, ry) => is er een gevelfoto voor dit muurvlak?
  const OP = [], openingen = n => { while (OP.length < n) OP.push({}); return OP; };
  function lees(g, laag, f) {
    const r = g * GB, cx = GEB[r] / 100, cy = GEB[r + 1] / 100, zg = GEB[r + 2] / 1000, e = GEB[r + 3] / 1000, nw = GEB[r + 5]; let p = GEB[r + 4];
    for (let w = 0; w < nw; w++) {
      let rx = ST[p + 2] / 32000, ry = ST[p + 3] / 32000; const l = Math.hypot(rx, ry); rx /= l; ry /= l; F.zet(cx + ST[p] * e, cy + ST[p + 1] * e, rx, ry, zg); const ns = ST[p + 4], no = ST[p + 5], ne = ST[p + 6]; p += 7; const stuk = [];
      for (let s = 0; s < ns; s++) { const h = ST[p], S = { so: h & 63, nu: (h >> 6) / 50, k: PAL[ST[p + 1]], vk: PAL[ST[p + 2]], r: [] }, nr = ST[p + 3]; p += 4; for (let q = 0; q < nr; q++) { const n = ST[p++]; if (n < 0) S.r.push(n); else { S.r.push([p, n]); p += 2 * n; } } stuk.push(S); }
      const O = openingen(no); for (let q = 0; q < no; q++, p += 17) { const o = O[q]; o.s0 = ST[p] * e; o.z0 = ST[p + 1] * e; o.s1 = o.s0 + ST[p + 2] * e; o.z1 = o.z0 + ST[p + 3] * e; o.t = ST[p + 4]; o.sub = ST[p + 5]; o.kz = PAL[ST[p + 6]]; o.dl = PAL[ST[p + 7]]; o.d = ST[p + 8] / 1000; o.dorpel = ST[p + 9]; o.gord = ST[p + 10]; o.vens = ST[p + 11]; o.zaad = ST[p + 12]; o.bits = ST[p + 13]; o.p1 = ST[p + 14]; o.p2 = ST[p + 15]; o.aan = ST[p + 16]; o.P = o.B = null; }
      const X = []; for (let q = 0; q < ne; q++) { const h = ST[p++], n = h >> 6, x = [h & 63, 0, 0, 0, 0, 0, 0, 0]; for (let i = 1; i <= n; i++) x[i] = ST[p++]; X.push(x); }
      if (!foto || !foto(F.ox + CX_, CY_ - F.oz, F.rx, -F.rz)) f(stuk, O, no, X, e); // muur met een echte foto: mod_gevelfoto.js tekent hem
    }
  }
  const V2 = THREE.Vector2;
  function laag0(VM, VG, g) {
    lees(g, 0, (stuk, O, no, X, e) => {
      for (const S of stuk) {
        const R = S.r.map(q => { if (typeof q === 'number') { const o = O[-q - 1]; return [o.s0, o.z0, o.s1, o.z0, o.s1, o.z1, o.s0, o.z1]; } const a = []; for (let i = 0; i < q[1] * 2; i++) a.push(ST[q[0] + i] * e); return a; }), a = R[0]; let zb = 0; if (S.so === 3) { zb = 9e9; for (let i = 1; i < a.length; i += 2) zb = Math.min(zb, a[i]); zb -= .006; }
        if (R.length === 1 && a.length === 8) { const x0 = Math.min(a[0], a[2], a[4], a[6]), x1 = Math.max(a[0], a[2], a[4], a[6]), y0 = Math.min(a[1], a[3], a[5], a[7]), y1 = Math.max(a[1], a[3], a[5], a[7]); let ok = true; for (let i = 0; i < 8; i += 2) if ((a[i] - x0 > .001 && x1 - a[i] > .001) || (a[i + 1] - y0 > .001 && y1 - a[i + 1] > .001)) ok = false; if (ok) { F.plat(VM, x0, y0, x1, y1, 0, S.k, S.so, S.vk, S.nu, 1, S.so === 3 ? [F.us + x0, y0 - zb, F.us + x1, y1 - zb] : null); continue; } }
        const C = R.map(q => { const v = []; for (let i = 0; i < q.length; i += 2) v.push(new V2(q[i], q[i + 1])); return v; }), T3 = THREE.ShapeUtils.triangulateShape(C[0], C.slice(1)), al = C.flat(); VM.ruim(al.length, T3.length * 3); const n0 = VM.n;
        for (const q of al) VM.pt(F.ox + F.rx * q.x, F.zg + q.y, F.oz + F.rz * q.x, F.mx, 0, F.mz, F.us + q.x, S.so === 3 ? q.y - zb : F.zg + q.y, S.k, S.so, S.vk, S.nu, q.y, 1);
        for (const [i, j, k] of T3) { const p = al[i], q = al[j], r = al[k], kr = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); if (Math.abs(kr) < 1e-7) continue; VM.i[VM.m++] = n0 + i; VM.i[VM.m++] = n0 + (kr > 0 ? j : k); VM.i[VM.m++] = n0 + (kr > 0 ? k : j); }
      }
      const ba = basis(stuk);
      for (let q = 0; q < no; q++) opening0(VM, VG, O[q]);
      for (const x of X) if (x[0] === 14) boog(VM, x, e, ba);
    });
  }
  const basis = stuk => { let b = stuk[stuk.length - 1]; for (const s of stuk) if (s.so > 0 && s.so < 6) b = s; return b || { k: W1, so: 0, vk: GRIJS, nu: .1 }; };
  // segmentboog: stenen op hun kant langs de boog, daaronder een gevulde strook
  function boog(V, x, e, ba) {
    const s = x[1] * e, z = x[2] * e, w = x[3] * e, ri = x[4] * e, d = x[5] * e, k = PAL[x[6]], kz = PAL[x[7]], h = w / 2, R = (h * h + ri * ri) / (2 * ri), cz = z + ri - R, a = Math.asin(Math.min(1, h / R)), n = 8, sm = s + h, lk = k[0] + k[1] + k[2] > 540, bvk = lk ? maalK(k, .8) : ba.vk, bnu = lk ? .07 : ba.nu;
    for (let i = 0; i < n; i++) { const t0 = -a + 2 * a * i / n, t1 = -a + 2 * a * (i + 1) / n; V.ruim(4, 6); let q0 = V.n; const q = (t, r, u, v, kk, so, y) => V.pt(F.ox + F.rx * (sm + r * Math.sin(t)), F.zg + (y === undefined ? cz + r * Math.cos(t) : y), F.oz + F.rz * (sm + r * Math.sin(t)), F.mx, 0, F.mz, u, v, kk, so, bvk, bnu, 3, 1), so = !lk && (ba.so === 4 || ba.so === 5) ? 4 : 3; q(t0, R, t0 * R, .006, k, so); q(t1, R, t1 * R, .006, k, so); q(t1, R + d, t1 * R, .006 + d, k, so); q(t0, R + d, t0 * R, .006 + d, k, so); V.vier(q0); V.ruim(4, 6); q0 = V.n; q(t0, R, 0, 0, kz, 0, z); q(t1, R, 0, 0, kz, 0, z); q(t1, R, 0, 0, kz, 0); q(t0, R, 0, 0, kz, 0); V.vier(q0); }
  }
  // afdaken en serredaken uit de BGT
  function afdak(V, i) {
    const r = i * AB, h = AFD[r + 4] / 10 * Math.PI / 180, vx = Math.cos(h), vy = Math.sin(h), br = AFD[r + 5] / 100, di = AFD[r + 6] / 100, so = AFD[r + 7], k = PAL[AFD[r + 8]], hel = AFD[r + 9] / 1000, zg = AFD[r + 2] / 100, hh = AFD[r + 3] / 100, rx = -vy, ry = vx; F.zet(AFD[r] / 100 - rx * br / 2, AFD[r + 1] / 100 - ry * br / 2, rx, ry, zg);
    const z0 = hh - hel * di / 2, z1 = hh + hel * di / 2, dik = so === 3 ? .1 : .16;
    if (so === 3) { F.blok(V, 0, Math.min(z0, 2.75) - dik, br, Math.min(z0, 2.75), 0, di, k); return; }
    const vl = so === 4 ? null : PAL[AFD[r + 10]]; // dakkleur gemeten in de luchtfoto; 0 golfplaat, 1 bitumen, 2 glas, 5 pannen
    if (vl) { F.lig(V, -.02, br + .02, z0, z1, 0, di + .05, 1, vl, so === 0 || so === 5 ? 11 : so === 1 ? 8 : 0); F.lig(V, 0, br, z0 - .03, z1 - .03, 0, di, -1, so === 1 || so === 5 ? [206, 200, 188] : maalK(vl, .85), so === 1 || so === 5 ? 6 : 0); }
    else for (let s = .3; s < br - .1; s += .55) F.blok(V, s, z1 - .06, s + .06, z1 + .06, .05, di + .2, k, 9, GRIJS, .2);
    F.blok(V, -.02, z1 - dik, br + .02, z1 + .02, di - .02, di + .04, k); if (so !== 4) { for (const s of [0, br - .05]) { V.ruim(4, 6); schuin(V, s + .025, z0 - dik * .5, 0, z1 - dik * .5, di, k, .05); } } else F.blok(V, 0, z0 - .12, br, z0, 0, .06, k);
    if (di > 1.4) { const n = Math.max(1, Math.ceil(br / 3.4)); for (let q = 0; q <= n; q++) { const s = .06 + (br - .12) * q / n, m = F.P(s, 0, di - .08), g = K.hoogte(m[0] + CX_, CY_ - m[2]); if (g !== null) { const y = g - F.zg - .05, b = so === 4 || so === 1 || so === 5 ? .055 : .04; F.blok(V, s - b, y, s + b, z1 - dik, di - .08 - b, di - .08 + b, k, 0, GRIJS, .1, false); F.zij; F.plat(V, s + b, y, s - b, z1 - dik, di - .08 - b, k); } } }
    if (so === 2) for (let q = 1; q < Math.round(br / .9); q++) { const s = br * q / Math.round(br / .9); schuin(V, s, z0 + .02, 0, z1 + .02, di, k, .025); }
  }
  // ============ laag 0 bouwen, per blok van 256 m, dichtbij eerst
  const maak = (V, m, schaduw) => { const q = new THREE.Mesh(V.geo(), m); q.castShadow = schaduw; q.receiveShadow = true; q.matrixAutoUpdate = false; scene.add(q); return q; };
  const BL = new Map(), VAKM = 80, CEL = new Map(), zet = (M_, k, v) => { let l = M_.get(k); if (!l) M_.set(k, l = []); l.push(v); }, sx = K.S ? K.S.x : 330, sy = K.S ? K.S.y : 1150, bij = self.GEVELS_BIJ;
  // panden die module 'bijzonder' helemaal zelf tekent (vlag 1 en omtrek in bijzonder.json) slaan we over; staat die module uit, dan tekenen we ze gewoon
  const alleen = (location.hash.match(/mods=([\w,]+)/) || [])[1], BZP = (alleen && !alleen.split(',').includes('bijzonder')) || !BZ || !BZ[0] || !BZ[0].panden ? [] : BZ[0].panden.map(p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.r.length; i += 2) { a = Math.min(a, p.r[i]); c = Math.max(c, p.r[i]); b = Math.min(b, p.r[i + 1]); d = Math.max(d, p.r[i + 1]); } return [(a + c) / 200, (b + d) / 200]; });
  const vanBz = g => GEB[g * GB + 8] === 1 && BZP.some(p => Math.hypot(p[0] - GEB[g * GB] / 100, p[1] - GEB[g * GB + 1] / 100) < 1.5);
  for (let g = 0; g < GEB.length / GB; g++) { const x = GEB[g * GB] / 100, y = GEB[g * GB + 1] / 100; if ((bij && !bij.some(b => Math.hypot(b[0] - x, b[1] - y) < b[2])) || vanBz(g)) continue; const ver = x < -500 || x > 1400 || y < 350 || y > 2100, q = ver ? 1000 : 256; zet(BL, (ver ? 'v' : '') + Math.floor(x / q) + ',' + Math.floor(y / q), g); zet(CEL, Math.floor(x / VAKM) + ',' + Math.floor(y / VAKM), g); }
  const AC = new Map(); for (let i = 0; i < AFD.length / AB; i++) zet(AC, Math.floor(AFD[i * AB] / 100 / VAKM) + ',' + Math.floor(AFD[i * AB + 1] / 100 / VAKM), i);
  const afst = l => { let d = 9e9; for (const g of l) d = Math.min(d, Math.hypot(GEB[g * GB] / 100 - sx, GEB[g * GB + 1] / 100 - sy)); return d; };
  const blokken = async L_ => { for (const [, l] of L_) {
    const VM = new Vorm(false, 16384), VG = new Vorm(true, 4096); let n = 0; for (const g of l) { laag0(VM, VG, g); if (++n % 12 === 0) await K.adem(); }
    if (VM.n) maak(VM, muurM, true); if (VG.n) maak(VG, ruitM, true); await K.adem();
  } };
  { const L_ = [...BL].map(b => [b[0], b[1], afst(b[1])]).sort((a, b) => a[2] - b[2]), v = K.laat ? K.VROEG : 1e9; await blokken(L_.filter(q => q[2] <= v)); const ver = L_.filter(q => q[2] > v); if (ver.length) K.laat.push(['gevels', () => blokken(ver)]); } // de verte na het eerste beeld
  // ============ laag 1 en 2 rond de wandelaar
  const R1 = mobiel ? 165 : 280, R2 = mobiel ? 55 : 80, klaar = new Map(), rij_ = [];
  function* bouwCel(sl) {
    const [laag, k] = [sl[0], sl.slice(2)], l = CEL.get(k) || [], V = new Vorm(false, laag === '1' ? 8192 : 16384), C = []; let n = 0;
    for (const g of l) {
      const pk = Math.sin(GEB[g * GB] * 12.9898 + GEB[g * GB + 1] * 78.233) * 43758.5453, pandkans = pk - Math.floor(pk);
      lees(g, 1, (stuk, O, no, X, e) => {
        const ba = basis(stuk);
        const WR = stuk.map(S => ringen(S, O, e));
        if (laag === '1') { for (let q = 0; q < no; q++) opening1(V, O[q], ba); for (const x of X) ding1(V, x, e); dakschaduw(V, stuk, O, no, WR); latei(V, stuk, O, no, X, WR, ba, pandkans); }
        else { const c0 = C.length; for (let q = 0; q < no; q++) { const o = O[q]; nul.n = nul.m = 0; opening1(nul, o, ba); opening2(V, o); sporen(V, o, stuk, O, no, WR); } for (const x of X) ding2(V, x, e, C); if (C.length > c0) cijfers2(V, C.splice(c0)); }
      }); if (++n % 3 === 0) yield;
    }
    if (laag === '1' && AC.has(k)) for (const i of AC.get(k)) { afdak(V, i); if (++n % 6 === 0) yield; }
    const m = []; if (V.n) m.push(maak(V, muurM, laag === '1')); if (CC.n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CC.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(CC.no), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(CC.u), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CC.k), 3)); g.setIndex(CC.i); const q = new THREE.Mesh(g, cijferM); q.matrixAutoUpdate = false; scene.add(q); m.push(q); CC.n = 0; CC.p = []; CC.no = []; CC.u = []; CC.k = []; CC.i = []; }
    klaar.set(sl, m);
  }
  const nul = new Vorm(false, 4096), CC = { n: 0, p: [], no: [], u: [], k: [], i: [] };
  function cijfers2(V, L_) { for (const [a, b, c, e, d, n, st, k] of L_) { const q = CC.n; for (const [s, z, u, v] of [[a, b, 0, 0], [c, b, 1, 0], [c, e, 1, 1], [a, e, 0, 1]]) { CC.p.push(...F.P(s, z, d + .003)); CC.no.push(F.mx, 0, F.mz); CC.u.push((n + .06 + u * .88) / 10, 1 - (st + 1 - v) / 4); CC.k.push(...k.map(t => Math.pow(t / 255, 2.2))); CC.n++; } CC.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } }
  const opruim = k => { for (const m of klaar.get(k)) { scene.remove(m); m.geometry.dispose(); } klaar.delete(k); };
  const wens = (x, y) => { const L_ = []; for (const [laag, R] of [['1', R1], ['2', R2]]) for (let i = Math.floor((x - R) / VAKM); i <= Math.floor((x + R) / VAKM); i++) for (let j = Math.floor((y - R) / VAKM); j <= Math.floor((y + R) / VAKM); j++) { const c = i + ',' + j; if (!CEL.has(c) && !(laag === '1' && AC.has(c))) continue; const dx = Math.max(i * VAKM - x, 0, x - (i + 1) * VAKM), dy = Math.max(j * VAKM - y, 0, y - (j + 1) * VAKM), d = Math.hypot(dx, dy); if (d < R) L_.push([laag + ':' + c, d - (laag === '1' ? 25 : 0)]); } return L_.sort((a, b) => a[1] - b[1]); };
  let lx = 1e9, ly = 1e9, bezig = null, wacht = [];
  const plan = (x, y) => { const sprong = Math.hypot(x - lx, y - ly) > 60; lx = x; ly = y; const w = wens(x, y), wil = new Set(w.map(q => q[0])); wacht = w.filter(q => !klaar.has(q[0])).map(q => q[0]); for (const k of [...klaar.keys()]) if (!wil.has(k)) { const [i, j] = k.slice(2).split(',').map(Number), d = Math.hypot((i + .5) * VAKM - x, (j + .5) * VAKM - y); if (d > (k[0] === '1' ? R1 : R2) + VAKM * 1.4) opruim(k); } return sprong; };
  const werk = ms => { const t = performance.now(); while (performance.now() - t < ms) { if (!bezig) { const k = wacht.shift(); if (!k) return true; if (klaar.has(k)) continue; bezig = bouwCel(k); } if (bezig.next().done) bezig = null; } return !bezig && !wacht.length; };
  K.opFrame.push((dt, S) => { if (Math.hypot(S.x - lx, S.y - ly) > 6) { if (plan(S.x, S.y)) { const nu = performance.now(); while (performance.now() - nu < (bij ? 6e4 : 350) && !werk(40)); return; } } if (wacht.length || bezig) werk(mobiel ? 3 : 5); });
  plan(sx, sy); for (let n = 0; n < 400 && !werk(8); n++) await K.adem();
} });
