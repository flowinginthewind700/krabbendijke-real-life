// SPEL 2/4: rijmodel. Losse rekenkunde zonder three.js, zodat src/spel_rijtest.js het in node kan narijden (0-100, remweg, bochten, driften).
// Wereld: X = oost, Y = omhoog, Z = zuid (meters). Auto: x = vooruit, y = omhoog, z = rechts. Vier wielen met vering, band met slipkromme en wrijvingscirkel,
// motor met echte koppelkromme en versnellingsbak, ABS, tractiehulp, sper en handrem. G = gegevens uit spel_autos.json.
// omgeving: { hoogte(X, Z) -> Y of null, grond(X, Z) -> [grip, rolweerstand], stoot(X, Z, R) -> [X, Z, raak] }
'use strict';
const RIJMODEL = (G, omgeving) => {
  const klem = (v, a, b) => v < a ? a : v > b ? b : v, glad = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, g = 9.81, TAU = Math.PI * 2;
  const [vw, aw] = G.wielen, m = G.massa, wb = vw.x - aw.x, cx = aw.x + G.voor * wb, zh = Math.max(.36, G.zwaarte), LB = G.L, BB = G.B, H = 1.1;
  const Iy = m * (LB * LB + BB * BB) / 12 * .92, Ix = m * (BB * BB + H * H) / 12 * 1.15, Iz = m * (LB * LB + H * H) / 12;
  const MU = (G.grip || 1.32), PS = .095, PA = .125, C = 1.45, BC = Math.tan(Math.PI / 2 / C), ARM = .55; // PS, PA: slip met de meeste grip (langs, dwars); ARM: hoe hoog het zwaartepunt voor rollen en duiken telt
  const W = [0, 1, 2, 3].map(i => { const v = i < 2, w = v ? vw : aw, kant = i % 2 ? 1 : -1, F0 = m * g * (v ? G.voor : 1 - G.voor) / 2, mi = F0 / g, f = v ? 2.15 : 2.3, k = (TAU * f) ** 2 * mi; return { v, kant, x: w.x - cx, z: kant * w.z, R: w.R, F0, k, c: 2 * .62 * Math.sqrt(k * mi), mu: MU * (v ? 1 : 1.1), om: 0, d: 0, draai: 0, Fz: F0, slip: 0, sig: 0, vs: 0, los: false, grond: [1, .013], hoek: 0, kX: 0, kY: 0, kZ: 0 }; });
  const drijft = G.aandrijving === '4WD' ? [.35, .65] : G.aandrijving === 'FWD' ? [1, 0] : [0, 1], KT = G.koppel, top = Math.max(...KT.map(k => k[1])), BAK = G.bakken, EIND = G.eind;
  const koppel = r => { if (r <= KT[0][0]) return KT[0][1]; for (let i = 1; i < KT.length; i++) if (r <= KT[i][0]) { const [a, p] = KT[i - 1], [b, q] = KT[i]; return p + (q - p) * (r - a) / (b - a); } return KT[KT.length - 1][1] * .6; };
  const A = { G, W, cx, zh, P: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], o: [0, 0, 0], f: [1, 0, 0], u: [0, 1, 0], r: [0, 0, 1], stuur: 0, s: 0, gas: 0, rem: 0, hand: 0, bak: 1, toeren: G.stationair, wissel: 0, sinds: 1, snelheid: 0, zij: 0, klap: 0, klapP: null, lucht: 0, hulp: true, begrensd: 0, ax: 0, ay: 0, slaapt: false };
  const assen = () => { const [x, y, z, w] = A.q; A.f = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)]; A.u = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)]; A.r = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; };
  const naarW = (a, b, c) => [A.f[0] * a + A.u[0] * b + A.r[0] * c, A.f[1] * a + A.u[1] * b + A.r[1] * c, A.f[2] * a + A.u[2] * b + A.r[2] * c];
  const kromme = s => Math.sin(C * Math.atan(BC * s));
  // hoogte onder een band: gemiddelde over het raakvlak, dan voelt een los hoogtepunt niet als een stoeprand
  const onder = (X, Z, w) => { let n = 0, h = 0; const [fx, , fz] = A.f; for (const d of [-.16, 0, .16]) { const q = omgeving.hoogte(X + fx * d, Z + fz * d); if (q !== null && q === q) { h += q; n++; } } return n ? h / n : null; };

  A.zet = (X, Z, hoek) => { // hoek = draaiing om de hoogteas (three: rotation.y)
    A.q = [0, Math.sin(hoek / 2), 0, Math.cos(hoek / 2)]; A.v = [0, 0, 0]; A.o = [0, 0, 0]; assen(); const h = W.map(w => { const p = naarW(w.x, 0, w.z); return omgeving.hoogte(X + p[0], Z + p[2]) ?? omgeving.hoogte(X, Z) ?? 0; });
    const st = Math.atan2((h[0] + h[1] - h[2] - h[3]) / 2, wb), ro = Math.atan2((h[1] + h[3] - h[0] - h[2]) / 2, vw.z + aw.z), mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    A.q = mul(mul(A.q, [0, 0, Math.sin(st / 2), Math.cos(st / 2)]), [-Math.sin(ro / 2), 0, 0, Math.cos(ro / 2)]); assen(); A.P = [X, h.reduce((a, b) => a + b) / 4 + zh, Z]; for (const w of W) { w.om = 0; w.d = 0; w.slip = w.sig = 0; } A.bak = 1; A.gas = A.rem = A.s = A.stuur = 0; A.toeren = G.stationair; A.slaapt = false; };

  function deel(h, IN) {
    assen(); const { f, u, r, P, v, o } = A, vf = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], vr = v[0] * r[0] + v[1] * r[1] + v[2] * r[2], sp = Math.hypot(v[0], v[2]), yaw = -(o[0] * u[0] + o[1] * u[1] + o[2] * u[2]); // yaw > 0 = naar rechts
    A.snelheid = vf; A.zij = sp > 2 ? Math.atan2(vr, Math.abs(vf)) : 0;
    // ---- sturen: de voorwielen zoeken zelf de rijrichting (tegensturen) en de speler vraagt daar bovenop een sliphoek. Langzaam: gewoon de stuuruitslag
    { const doel = IN.stuur, tempo = (Math.abs(doel) < Math.abs(A.s) || doel * A.s < 0 ? 8 : 4.6 - 1.8 * glad(20, 60, sp)); A.s += klem(doel - A.s, -tempo * h, tempo * h); let n = IN.vast ? doel : A.s; if (A.hulp && n * A.zij < 0) n *= 1 - .85 * glad(.05, .2, Math.abs(A.zij)) * (1 - Math.max(A.hand, .75 * glad(.7, 1, A.gas))); // glijdt hij al naar buiten, dan niet nog verder insturen
      const bf = Math.atan2(vr + yaw * W[0].x, Math.max(Math.abs(vf), 1)), snel = glad(3, 10, vf), hoog = klem(bf, -.62, .62) * .96 + n * PA * (1.2 - .42 * glad(18, 55, sp)), laag = n * .6; const d = klem(laag + (hoog - laag) * snel, -.66, .66); A.stuur += klem(d - A.stuur, -7 * h, 7 * h); }
    // ---- pedalen
    A.gas += klem(IN.gas - A.gas, -9 * h, 6 * h); A.rem += klem(IN.rem - A.rem, -14 * h, 18 * h); A.hand += klem(IN.hand - A.hand, -12 * h, 12 * h);
    // ---- motor en bak
    const wi = (W[0].om + W[1].om) / 2, wa = (W[2].om + W[3].om) / 2, wd = wi * drijft[0] + wa * drijft[1], uitslag = A.bak < 0 ? -(BAK[0] * 1.05) * EIND : A.bak ? BAK[A.bak - 1] * EIND : 0, rw = Math.abs(wd * uitslag) * 60 / TAU; A.sinds += h;
    const slipt = drijft[1] ? Math.max(W[2].slip, W[3].slip) : Math.max(W[0].slip, W[1].slip);
    if (A.wissel > 0) A.wissel -= h; else if (A.bak > 0 && !IN.bak) {
      const rij = Math.abs(vf) / (drijft[1] ? aw.R : vw.R) * 60 / TAU, op = G.toeren * (.5 + .47 * glad(.15, .85, A.gas)), neer = G.toeren * (.26 + .08 * (1 - glad(0, .15, A.gas)) + .4 * glad(.3, 1, A.gas) + .2 * glad(.2, .8, A.rem));
      if (A.bak < BAK.length && rw > op && rij * uitslag > op * .8 && A.sinds > .25) { A.bak++; A.wissel = .085; A.sinds = 0; }
      else if (A.bak > 1 && rij * uitslag < neer && rij * BAK[A.bak - 2] * EIND < G.toeren * .9 && A.sinds > .3) { A.bak--; A.wissel = .07; A.sinds = 0; }
    }
    const kop = A.wissel > 0 ? 0 : 1, aan = G.stationair + (Math.min(G.toeren * .55, 4200) - G.stationair) * A.gas * (1 - glad(2, 9, Math.abs(vf))); // koppeling slipt bij het wegrijden
    const doelR = Math.max(rw, aan, G.stationair); A.toeren += (Math.min(doelR, G.toeren * 1.01) - A.toeren) * (1 - Math.exp(-h * (A.wissel > 0 ? 18 : 40))); A.begrensd = rw > G.toeren ? 1 : 0;
    let T = 0; if (kop && uitslag) { const trek = A.begrensd ? 0 : koppel(A.toeren) * A.gas, rm = top * (.16 + .42 * (A.toeren / G.toeren)) * (1 - glad(0, .35, A.gas)) * glad(1, 6, Math.abs(vf)) /* motorrem bij het loslaten van het gas */; T = (trek * Math.sign(uitslag) - rm * Math.sign(wd * uitslag) * Math.sign(uitslag) * (rw > G.stationair ? 1 : 0)) * Math.abs(uitslag) * .9; }
    // ---- krachten
    const F = [0, -m * g, 0], M = [0, 0, 0], druk = (Fx, Fy, Fz, a) => { F[0] += Fx; F[1] += Fy; F[2] += Fz; M[0] += a[1] * Fz - a[2] * Fy; M[1] += a[2] * Fx - a[0] * Fz; M[2] += a[0] * Fy - a[1] * Fx; };
    const rho = .5 * 1.22, sv = Math.hypot(...v), cw = rho * G.cx * G.opp * sv; F[0] -= cw * v[0]; F[1] -= cw * v[1]; F[2] -= cw * v[2]; const neerK = rho * (G.neer || 1.1) * vf * vf; // luchtdruk op de assen
    let op = 0; for (const w of W) { const a = naarW(w.x, -zh, w.z); w.a = a; const X = P[0] + a[0], Y = P[1] + a[1], Z = P[2] + a[2], gh = onder(X, Z, w); w.kX = X; w.kZ = Z; w.hg = gh; const dn = gh === null ? -.2 : gh - Y, dv = (dn - w.d) / h; w.dv = w.dv === undefined || A.nieuw ? 0 : w.dv + (klem(dv, -3, 3) - w.dv) * .35; w.d = dn; }
    A.nieuw = false;
    for (let i = 0; i < 4; i++) {
      const w = W[i], ander = W[i ^ 1], v_ = w.v; let Fz = w.F0 + w.k * w.d + w.c * w.dv + w.k * .45 * klem(w.d - ander.d, -.1, .1); if (w.d > .075) Fz += w.k * 7 * (w.d - .075); if (w.d < -w.F0 / w.k * 1.25) Fz = 0; Fz = klem(Fz, 0, w.F0 * 5); w.Fz = Fz; w.los = Fz <= 0; if (Fz > 0) op++;
      druk(u[0] * Fz * .15, Fz, u[2] * Fz * .15, w.a);
      const Fn = Fz + (Fz > 0 ? neerK * (v_ ? .42 : .58) / 2 : 0); const gr = w.grond = omgeving.grond(w.kX, w.kZ), mu = w.mu * gr[0] * (1 - .07 * klem(Fn / w.F0 - 1, -.8, 2));
      // richting van het wiel, plat op de weg
      const dl = v_ ? A.stuur : 0, c = Math.cos(dl), s = Math.sin(dl); let tx = f[0] * c + r[0] * s, tz = f[2] * c + r[2] * s; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const sx = -tz, sz = tx; w.hoek = dl;
      const px = v[0] + o[1] * w.a[2] - o[2] * w.a[1], pz = v[2] + o[0] * w.a[1] - o[1] * w.a[0], vx = px * tx + pz * tz, vy = px * sx + pz * sz, ref = Math.max(Math.abs(vx), 2.6), al = vy / ref / PA;
      // aandrijving, sper, remmen
      const dr = drijft[v_ ? 0 : 1]; let Td = T * dr / 2; if (dr) Td += klem((ander.om - w.om) * 60, -1, 1) * Math.min(Math.abs(ander.om - w.om) * 45, Math.abs(T * dr) * .22 + 120);
      const rg = 1 + 1.15 * A.rem; // extra greep in de lengterichting tijdens het remmen: de auto staat veel sneller stil dan een echte, zo wil de eigenaar het
      const over = rg * mu * Fn * w.R * Math.sqrt(Math.max(.06, 1 - Math.min(al * al, .94))); // wat de band langs nog kan geven
      if (A.hulp && dr && Td * Math.sign(uitslag) > 0) { const los = 1.12 + .75 * glad(.12, .4, Math.abs(A.zij)) * glad(.5, 1, A.gas), mx = over * los * klem(1.25 - Math.max(0, w.slip - PS) * 2.2, .35, 1.25); Td = klem(Td, -mx, mx); }
      let Tr = A.rem * rg * m * g * 1.32 * w.R * (v_ ? .64 : .36) / 2; if (A.hulp && Math.abs(vx) > 2) Tr = Math.min(Tr, over * .985); if (!v_) Tr += A.hand * m * g * .62 * w.R; Tr += gr[1] * Fn * w.R;
      const J = 1.3 + (dr && kop ? .1 * uitslag * uitslag * dr / 2 * .5 : 0), sl0 = (w.om * w.R - vx) / ref, sg0 = Math.max(1e-3, Math.hypot(sl0 / PS, al)), K = rg * mu * Fn * kromme(sg0) / sg0 / PS / ref; // kracht per m/s slip
      let om = (w.om + h / J * (Td + K * vx * w.R)) / (1 + h / J * K * w.R * w.R); const rd = h * Tr / (J + h * K * w.R * w.R); om = Math.abs(om) <= rd ? 0 : om - Math.sign(om) * rd; w.om = om; w.draai = (w.draai + om * h) % TAU;
      const sl = (om * w.R - vx) / ref, sg = Math.max(1e-3, Math.hypot(sl / PS, al)), Fk = mu * Fn * kromme(sg) / sg, Fl = rg * Fk * sl / PS, Fd = -Fk * al; w.slip = Math.abs(vx) < 1 && Math.abs(om * w.R) < 1 ? 0 : sl * Math.sign(uitslag || 1); w.sig = Fz > 0 ? sg : 0; w.vs = Fz > 0 ? Math.hypot(om * w.R - vx, vy) : 0;
      const arm = [w.a[0], w.a[1] * ARM, w.a[2]]; druk(tx * Fl + sx * Fd, 0, tz * Fl + sz * Fd, arm);
    }
    // uitrollen remt bij elke auto even goed merkbaar, ook waar de versnellingsbak zelf weinig motorrem geeft
    if (op > 2) { const k = m * g * .16 * (1 - glad(0, .2, A.gas)) * (1 - A.rem) * (1 - A.hand) * glad(2, 9, Math.abs(vf)) * Math.sign(vf); F[0] -= f[0] * k; F[2] -= f[2] * k; }
    // dwars staan is draaien, niet rechtdoor glijden: de rijrichting draait met de neus mee, de vaart blijft gelijk
    if (op > 2 && A.bak > 0 && vf > 0) { const hv = Math.hypot(v[0], v[2]); if (hv > 4) { const d = Math.atan2(v[0] * f[2] - v[2] * f[0], v[0] * f[0] + v[2] * f[2]), k = 2.1 * h * d * glad(.07, .25, Math.abs(d)) * (1 - glad(1.4, 2, Math.abs(d))) * (1 - .5 * A.hand) * glad(4, 9, hv), c = Math.cos(k), sn = Math.sin(k), x = v[0]; v[0] = x * c - v[2] * sn; v[2] = x * sn + v[2] * c; } }
    A.lucht = op ? 0 : A.lucht + h;
    // hulp tegen rondtollen (vol gas en al dwars = de speler wil driften, dan niet): remt het draaien af als de auto verder dwars staat dan de speler vraagt (niet met de handrem aan)
    if (op > 1 && A.hulp) { const b = Math.abs(A.zij), k = glad(.04, .4, b) * (1 - .9 * A.hand) * (1.4 + 3 * (1 - glad(.6, 1, A.gas))) * glad(4, 10, sp) * (1 - .92 * glad(.12, .3, b) * (1 - glad(.75, 1.1, b)) * glad(.8, 1, A.gas)); const n = o[1] * k * Iy; if (Math.sign(-yaw) !== Math.sign(A.zij) || b > .5) M[1] -= n; M[1] -= o[1] * Iy * (.2 + .5 * glad(20, 50, sp)); }
    // drifthulp: vol gas terwijl hij dwars staat houdt de hoek vast. Insturen = meer hoek, tegensturen = minder, gas los = weer recht. De motor houdt de vaart erin
    if (op > 2 && A.hulp && A.bak > 0) { const b = Math.abs(A.zij), w = glad(.16, .34, b) * (1 - glad(1.2, 1.5, b)) * glad(.55, .9, A.gas) * glad(4, 8, sp) * (1 - A.hand); A.drift = w; if (w > 0) { const D = -Math.sign(A.zij), doel = .5 + .26 * A.s * D, wens = D * (MU * g * .62 / Math.max(sp, 7) + (doel - b) * 3.4); M[1] -= Iy * (wens - yaw) * 5 * w; const k = w * m * Math.min(g * .8 * glad(0, .7, b), A.pk * 736 * .55 / m / Math.max(sp, 6)) * (1 - glad(26, 40, sp)); F[0] += v[0] / sp * k; F[2] += v[2] / sp * k; } }
    M[0] -= o[0] * Ix * .8; M[2] -= o[2] * Iz * .8;
    // ---- snelheden en plaats
    const ax = F[0] / m, az = F[2] / m; A.ax += ((ax * f[0] + az * f[2]) - A.ax) * h * 14; A.ay += ((ax * r[0] + az * r[2]) - A.ay) * h * 14;
    v[0] += ax * h; v[1] += F[1] / m * h; v[2] += az * h;
    const ml = [M[0] * f[0] + M[1] * f[1] + M[2] * f[2], M[0] * u[0] + M[1] * u[1] + M[2] * u[2], M[0] * r[0] + M[1] * r[1] + M[2] * r[2]], dl = [ml[0] / Ix * h, ml[1] / Iy * h, ml[2] / Iz * h], dw = naarW(...dl); o[0] += dw[0]; o[1] += dw[1]; o[2] += dw[2];
    const om = Math.hypot(...o); if (om > 7) for (let i = 0; i < 3; i++) o[i] *= 7 / om;
    if (sp < .35 && Math.abs(A.gas) < .05 && op > 2) { const k = Math.exp(-h * 14); v[0] *= k; v[2] *= k; o[1] *= k; } // stilstaan is ook echt stilstaan
    P[0] += v[0] * h; P[1] += v[1] * h; P[2] += v[2] * h; const [qx, qy, qz, qw] = A.q, k = h / 2; A.q = [qx + k * (o[0] * qw + o[1] * qz - o[2] * qy), qy + k * (o[1] * qw + o[2] * qx - o[0] * qz), qz + k * (o[2] * qw + o[0] * qy - o[1] * qx), qw - k * (o[0] * qx + o[1] * qy + o[2] * qz)]; const l = Math.hypot(...A.q); for (let i = 0; i < 4; i++) A.q[i] /= l;
    // nooit door de grond zakken
    const gh = omgeving.hoogte(P[0], P[2]); if (gh !== null && P[1] < gh + zh * .45) { P[1] = gh + zh * .45; if (v[1] < 0) v[1] = 0; }
    if (gh !== null && omgeving.contact) omgeving.contact(A,h);
    botsen(gh === null);
  }

  const RC = .5, lx = LB / 2 - RC + .03, lz = BB / 2 - RC + .02, mid = (G.doos[0][0] + G.doos[1][0]) / 2 - cx, CIR = [-1, -.36, .36, 1].flatMap(a => [-1, 1].map(b => [mid + a * lx, b * lz]));
  function botsen(buiten) { // muren, schuttingen, stammen, andere auto's: acht cirkels rond de auto, stoot op de plek waar hij raakt
    if (buiten) { A.P[0] -= A.v[0] * .02; A.P[2] -= A.v[2] * .02; A.v[0] *= -.3; A.v[2] *= -.3; A.klap = Math.max(A.klap, 1); return; }
    for (const [a, b] of CIR) {
      const w = naarW(a, 0, b), X = A.P[0] + w[0], Z = A.P[2] + w[2], q = omgeving.stoot(X, Z, RC); if (!q[2]) continue; let nx = q[0] - X, nz = q[1] - Z; const l = Math.hypot(nx, nz); if (l < 1e-5) continue; nx /= l; nz /= l;
      const d = Math.min(l, .3); A.P[0] += nx * d; A.P[2] += nz * d; const rx = w[0] - nx * RC, rz = w[2] - nz * RC, px = A.v[0] + A.o[1] * rz, pz = A.v[2] - A.o[1] * rx, vn = px * nx + pz * nz; if (vn >= 0) continue;
      const rn = rz * nx - rx * nz, J = -(1 + (vn < -3 ? .22 : 0)) * vn / (1 / m + rn * rn / Iy), tx = -nz, tz = nx, vt = px * tx + pz * tz, rt = rz * tx - rx * tz, Jt = klem(-vt / (1 / m + rt * rt / Iy), -J * .28, J * .28), Jx = nx * J + tx * Jt, Jz = nz * J + tz * Jt;
      A.v[0] += Jx / m; A.v[2] += Jz / m; A.o[1] += (rz * Jx - rx * Jz) / Iy; if (-vn > A.klap) { A.zachteKlap = false; A.klap = -vn; A.klapP = [X - nx * RC, A.P[1], Z - nz * RC, nx, nz]; }
    }
  }
  A.stap = (dt, IN) => { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; A.klap = 0; A.zachteKlap = false; omgeving.begin?.(A,dt); for (let i = 0; i < n; i++) deel(h, IN); assen(); return A; };
  // knoppen naar pedalen: remmen wordt achteruitrijden als je stilstaat, en andersom
  A.knoppen = (gas, rem, stuur, hand, vast) => { const s = A.snelheid; if (A.bak < 0) { if (gas > .05 && s > -1.2) { A.bak = 1; A.wissel = .05; A.sinds = 0; } } else if (rem > .05 && gas < .05 && s < .8) { A.bak = -1; A.wissel = .05; A.sinds = 0; } return A.bak < 0 ? { gas: rem, rem: gas, stuur, hand, vast } : { gas, rem, stuur, hand, vast }; };
  A.pk = Math.round(Math.max(...KT.filter(k => k[0] <= G.toeren).map(([a, b]) => a * b / 9549)) * 1.36); A.nieuw = true; assen(); return A;
};
if (typeof module !== 'undefined') module.exports = RIJMODEL;
