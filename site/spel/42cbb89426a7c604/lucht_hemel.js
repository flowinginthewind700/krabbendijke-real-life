// LICHT 1/4: de berekende lucht. Zonlicht dat door de dampkring valt (Rayleigh, nevel, ozon en meervoudige verstrooiing),
// uitgerekend in gewoon JavaScript zodra de tijd verandert. Uitkomst: twee kleine tabellen voor de hemelkleur, de kleur van het zonlicht,
// het licht uit de hele hemel als negen getallen per kleur (sferische harmonischen) en de kleur van de verre nevel.
'use strict';
const LUCHT_HEMEL = (() => {
  const RG = 6360, RT = 6430, H0 = .012; // straal van de aarde en van de rand van de dampkring, en ooghoogte, in km
  const bR = [5.802e-3, 13.558e-3, 33.1e-3], HR = 8, bM = .052, HM = 1.25, GEEL = [1, .985, .955], ALB = .9, bO = [1.8e-3, 1.55e-3, .085e-3], G = .74; // nevel: heldere lentedag aan de Oosterschelde, zicht rond 40 km
  const NH = 24, NM = 96, T = new Float32Array(NH * NM * 3), SH = 12, SM = 24, MS = new Float32Array(SH * SM * 3); let klaar = false;
  const dicht = (h, uit) => { uit[0] = Math.exp(-h / HR); uit[1] = Math.exp(-h / HM); uit[2] = Math.max(0, 1 - Math.abs(h - 25) / 15); }, q = new Float32Array(3);
  const naarRand = (r, m) => -r * m + Math.sqrt(Math.max(0, r * r * (m * m - 1) + RT * RT)), raaktGrond = (r, m) => m < 0 && r * r * (m * m - 1) + RG * RG > 0;
  // doorlating van hoogte h in richting m (cosinus met het zenit) naar de zon; m-as fijner rond de horizon
  const mNaar = i => { const t = i / (NM - 1) * 2 - 1; return Math.sign(t) * t * t; }, vanM = m => (Math.sign(m) * Math.sqrt(Math.abs(m)) + 1) / 2 * (NM - 1);
  function door(h, m, uit) { const y = Math.min(NH - 1.001, Math.max(0, Math.sqrt(h / (RT - RG)) * (NH - 1))), x = Math.min(NM - 1.001, Math.max(0, vanM(m))), i = x | 0, j = y | 0, a = x - i, b = y - j, o = (j * NM + i) * 3; for (let c = 0; c < 3; c++) uit[c] = (T[o + c] * (1 - a) + T[o + 3 + c] * a) * (1 - b) + (T[o + NM * 3 + c] * (1 - a) + T[o + NM * 3 + 3 + c] * a) * b; return uit; }
  function maakT() {
    for (let j = 0; j < NH; j++) for (let i = 0; i < NM; i++) { const h = (j / (NH - 1)) ** 2 * (RT - RG), r = RG + h, m = mNaar(i), o = (j * NM + i) * 3; if (raaktGrond(r, m)) continue; const L = naarRand(r, m), n = 40; let a = 0, b = 0, c = 0; for (let k = 0; k < n; k++) { const t = ((k + .5) / n) ** 2 * L, dt = L * (2 * (k + .5) / n) / n, hh = Math.sqrt(r * r + t * t + 2 * r * t * m) - RG; dicht(Math.max(hh, 0), q); a += q[0] * dt; b += q[1] * dt; c += q[2] * dt; } for (let k = 0; k < 3; k++) T[o + k] = Math.exp(-(bR[k] * a + bM * b + bO[k] * c)); }
  }
  // een straal door de lucht: uit[0..2] = Rayleigh + meervoudig licht, uit[3..5] = nevel zonder fasefunctie
  const tz = new Float32Array(3), ms = new Float32Array(3);
  function straal(h, dx, dy, zx, zy, dz, n, uit, meer) { // richting (dx, dy, dz) met y omhoog; zon (zx, zy, 0)
    const r = RG + h, gr = raaktGrond(r, dy); let L = naarRand(r, dy); if (gr) L = -r * dy - Math.sqrt(r * r * (dy * dy - 1) + RG * RG); L = Math.min(L, 500);
    const mu = dx * zx + dy * zy, fr = 3 / (16 * Math.PI) * (1 + mu * mu); let a0 = 1, a1 = 1, a2 = 1; uit.fill(0, 0, 9);
    for (let k = 0; k < n; k++) { const u0 = (k / n) ** 2 * L, u1 = ((k + 1) / n) ** 2 * L, t = (u0 + u1) / 2, dt = u1 - u0, px = dx * t, py = r + dy * t, pz = dz * t, l = Math.sqrt(px * px + py * py + pz * pz), hh = Math.max(0, l - RG), mz = (px * zx + py * zy) / l; dicht(hh, q); door(hh, mz, tz); if (meer) uitMS(hh, mz, ms);
      for (let c = 0; c < 3; c++) { const sR = bR[c] * q[0], sM = bM * ALB * GEEL[c] * q[1], ex = sR + bM * q[1] + bO[c] * q[2], tr = Math.exp(-ex * dt), a = c === 0 ? a0 : c === 1 ? a1 : a2, w = a * (1 - tr) / Math.max(ex, 1e-9); uit[c] += w * (sR * tz[c] * (meer ? fr : 1 / (4 * Math.PI)) + (meer ? (sR + sM) * ms[c] : sM * tz[c] / (4 * Math.PI))); uit[3 + c] += w * sM * tz[c]; uit[6 + c] += w * (sR + sM); if (c === 0) a0 *= tr; else if (c === 1) a1 *= tr; else a2 *= tr; } }
    if (gr && !meer) { door(0, zy, tz); for (let c = 0; c < 3; c++) uit[c] += (c === 0 ? a0 : c === 1 ? a1 : a2) * tz[c] * Math.max(0, zy) * .22 / Math.PI; }
    uit[9] = a0; uit[10] = a1; uit[11] = a2;
  }
  // meervoudige verstrooiing als isotroop licht per hoogte en zonstand (Hillaire 2020)
  function maakMS() { const u = new Float32Array(12); for (let j = 0; j < SH; j++) for (let i = 0; i < SM; i++) { const h = (j / (SH - 1)) ** 2 * 50 + .01, zy = i / (SM - 1) * 1.3 - .3, zx = Math.sqrt(Math.max(0, 1 - zy * zy)), L = [0, 0, 0], F = [0, 0, 0], N = 24; for (let k = 0; k < N; k++) { const y = 1 - (k + .5) / N * 2, s = Math.sqrt(1 - y * y), a = k * 2.39996; straal(h, Math.cos(a) * s, y, zx, zy, Math.sin(a) * s, 10, u, false); for (let c = 0; c < 3; c++) { L[c] += u[c] / N; F[c] += u[6 + c] / N; } } const o = (j * SM + i) * 3; for (let c = 0; c < 3; c++) MS[o + c] = L[c] / Math.max(.05, 1 - F[c]); } }
  function uitMS(h, m, uit) { const y = Math.min(SH - 1.001, Math.sqrt(Math.max(0, h) / 50) * (SH - 1)), x = Math.min(SM - 1.001, Math.max(0, (m + .3) / 1.3 * (SM - 1))), i = x | 0, j = y | 0, a = x - i, b = y - j, o = (j * SM + i) * 3; for (let c = 0; c < 3; c++) uit[c] = (MS[o + c] * (1 - a) + MS[o + 3 + c] * a) * (1 - b) + (MS[o + SM * 3 + c] * (1 - a) + MS[o + SM * 3 + 3 + c] * a) * b; }
  const fase = mu => 3 / (8 * Math.PI) * (1 - G * G) * (1 + mu * mu) / ((2 + G * G) * Math.pow(1 + G * G - 2 * G * mu, 1.5)); // nevel strooit vooral vooruit

  // ---------- tabel van de hemel: breed = hoek met de zon (0..pi), hoog = hoogte boven de horizon (wortel, fijner onderin)
  function reken(zonhoogte, NA = 32, NE = 48, stappen = 22) {
    if (!klaar) { maakT(); maakMS(); klaar = true; }
    const A = new Float32Array(NA * NE * 4), B = new Float32Array(NA * NE * 4), u = new Float32Array(12), zy = Math.sin(zonhoogte), zx = Math.cos(zonhoogte);
    for (let j = 0; j < NE; j++) { const el = ((j / (NE - 1)) ** 2) * Math.PI / 2 + .0008, sy = Math.sin(el), sc = Math.cos(el); for (let i = 0; i < NA; i++) { const a = i / (NA - 1) * Math.PI; straal(H0, sc * Math.cos(a), sy, zx, zy, sc * Math.sin(a), stappen, u, true); const o = (j * NA + i) * 4; for (let c = 0; c < 3; c++) { A[o + c] = u[c]; B[o + c] = u[3 + c]; } } }
    const zon = [0, 0, 0]; if (zonhoogte > -.02) { const t = door(H0, Math.max(zy, -.002), new Float32Array(3)), f = Math.min(1, (zonhoogte + .02) / .03); for (let c = 0; c < 3; c++) zon[c] = t[c] * f; }
    return { NA, NE, A, B, zon, zy, zx };
  }
  // hemelkleur uit de tabel in een richting: el = hoogte, a = hoek met de zon langs de horizon
  function kleur(t, el, a, uit) { const x = Math.min(t.NA - 1.001, a / Math.PI * (t.NA - 1)), y = Math.min(t.NE - 1.001, Math.sqrt(Math.max(0, el) / (Math.PI / 2)) * (t.NE - 1)), i = x | 0, j = y | 0, p = x - i, r = y - j, o = (j * t.NA + i) * 4, w = t.NA * 4, f = fase(Math.cos(el) * Math.cos(a) * t.zx + Math.sin(el) * t.zy); for (let c = 0; c < 3; c++) { const g = K => (K[o + c] * (1 - p) + K[o + 4 + c] * p) * (1 - r) + (K[o + w + c] * (1 - p) + K[o + w + 4 + c] * p) * r; uit[c] = g(t.A) + g(t.B) * f; } return uit; }
  return { reken, kleur, fase, G };
})();
