'use strict';
// Carrosserieën: één raster per wagenhelft, van dorpel tot midden van het dak, met wielkasten, ruiten en naden op de rasterlijnen.
// Assen: x = vooruit, y = omhoog, z = rechts. Alles in meters. Zonder merk; de vormen zijn algemene typen.
const LEVEN_AUTO = (() => {
  const klem = (v, a, b) => Math.min(b, Math.max(a, v)), glad = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  // plek op de tekenplaat (uv: u0, v0 = onder, u1, v1 = boven)
  // Houd de onderrand van de achterlichten vrij van de acht plaatvarianten
  // (hun selectie in de vertexshader loopt tot en met v = 0,5005).
  const CEL = {
    velg: i => [.25 * i, .75, .25 * i + .25, 1],
    kop: i => [.25 * i + .003, .628, .25 * i + .247, .747],
    acht: i => [.25 * i + .003, .503, .25 * i + .247, .622],
    rooster: [.01, .26, .24, .49], rooster2: [.26, .26, .49, .49],
    gaas: [.01, .01, .24, .24], lamellen: [.26, .01, .49, .24],
    plaat: [.5012, .44365, .7488, .49885], wit: [.8, .3, .9, .4]
  };
  // y-rijen van de onderkant: voor / zij / achter = [hoogte (rij 0-3) of deel tussen rij 3 en de bovenrand, inspringing]
  const RIJ = { voor: [[.18, .15], [.225, .05], [.32, .012], [.42, 0], [.2, .0], [.36, .006], [.5, .016], [.66, .03], [.84, .06], [.95, .095], [1, .14]],
    zij: [[.18, .10], [.24, .042], [.33, .03], [.43, .026], [.2, .018], [.36, .008], [.5, .002], [.68, .0], [.8, .014], [.95, .026], [1, .05]],
    acht: [[.24, .22], [.28, .07], [.38, .015], [.5, 0], [.12, .008], [.132, .034], [.3, .038], [.55, .045], [.86, .06], [.96, .075], [1, .1]] };
  const TYPE = {
    klein: { L: 3.68, W: 1.66, H: 1.49, xv: 1.17, xa: -1.24, rw: .295, bw: .185, af: 0.52, nf: 2.7, ar: .42, nr: 3.1, yn: 0.86, xc: 1.12, yc: 1.05, kc: .3, yb1: 1.04, xrf: .3, yrf: 1.42, xrm: -.3, xrr: -1.52, yrr: 1.4, xd: -1.72, yd: 0, kd: .22, zeA: .55, zeB: .55, ramen: [[.52, -.32, .1, -.32], [-.4, -1.08, -.4, -1.02]], velg: 0, kop: 0, acht: 0, naad: [.68, -.36, -1.16] },
    midden: { L: 4.28, W: 1.79, H: 1.46, xv: 1.31, xa: -1.31, rw: .32, bw: .205, af: 0.62, nf: 2.8, ar: 0.46, nr: 3.2, yn: 0.84, xc: 1.1, yc: 1.03, kc: .34, yb1: 1.03, xrf: .22, yrf: 1.38, xrm: -.35, xrr: -1.66, yrr: 1.36, xd: -2.02, yd: 0, kd: .26, zeA: .57, zeB: .55, ramen: [[.48, -.42, .02, -.42], [-.5, -1.42, -.5, -1.26]], velg: 1, kop: 1, acht: 1, naad: [.62, -.46, -1.34] },
    stationwagen: { L: 4.66, W: 1.82, H: 1.48, xv: 1.42, xa: -1.32, rw: .325, bw: .21, af: 0.66, nf: 2.8, ar: .46, nr: 3.4, yn: 0.84, xc: 1.2, yc: 1.03, kc: .34, yb1: 1.04, xrf: .28, yrf: 1.39, xrm: -.4, xrr: -2.0, yrr: 1.4, xd: -2.21, yd: 0, kd: .2, zeA: .58, zeB: .56, ramen: [[.56, -.4, .08, -.4], [-.48, -1.3, -.48, -1.26], [-1.38, -1.98, -1.34, -1.8]], velg: 2, kop: 1, acht: 2, naad: [.7, -.44, -1.32], rails: 1 },
    suv: { L: 4.38, W: 1.83, H: 1.64, xv: 1.36, xa: -1.29, rw: .35, bw: .225, af: 0.56, nf: 3.0, ar: .46, nr: 3.4, yn: 1.0, xc: 1.1, yc: 1.17, kc: .3, yb1: 1.17, xrf: .26, yrf: 1.56, xrm: -.4, xrr: -1.8, yrr: 1.53, xd: -2.07, yd: 0, kd: .22, zeA: .58, zeB: .56, ramen: [[.52, -.4, .1, -.4], [-.48, -1.42, -.48, -1.3]], velg: 3, kop: 2, acht: 2, naad: [.66, -.44, -1.32], rand: 1, rails: 1, hef: .05 },
    bus: { L: 4.95, W: 1.92, H: 1.94, xv: 1.55, xa: -1.42, rw: .335, bw: .21, af: .6, nf: 2.7, ar: .22, nr: 4.2, yn: .98, xc: 1.62, yc: 1.2, kc: .3, yb1: 1.14, xrf: .92, yrf: 1.84, xrm: -.3, xrr: -2.36, yrr: 1.9, xd: -2.42, yd: 0, kd: .06, zeA: .7, zeB: .76, ramen: [[1.18, .36, .72, .36]], velg: 0, kop: 2, acht: 3, naad: [1.28, .3, -.95], blind: 1, bus: 1 },
    oud: { L: 4.42, W: 1.7, H: 1.41, xv: 1.3, xa: -1.32, rw: .305, bw: .185, af: .5, nf: 3.4, ar: .42, nr: 3.8, yn: 0.8, xc: 0.92, yc: 0.96, kc: .2, yb1: 0.98, xrf: .12, yrf: 1.36, xrm: -.4, xrr: -1.12, yrr: 1.36, xd: -1.66, yd: 0, kd: .18, zeA: .58, zeB: .56, ramen: [[.52, -.38, .02, -.38], [-.46, -1.2, -.46, -1.0]], velg: 0, kop: 3, acht: 3, naad: [.62, -.42, -1.22], dek: 1 },
    elektrisch: { L: 4.42, W: 1.84, H: 1.54, xv: 1.42, xa: -1.36, rw: .35, bw: .22, af: 0.66, nf: 2.6, ar: .55, nr: 2.9, yn: 0.86, xc: 1.4, yc: 1.06, kc: .4, yb1: 1.09, xrf: .42, yrf: 1.45, xrm: -.25, xrr: -1.6, yrr: 1.4, xd: -2.08, yd: 0, kd: .28, zeA: .57, zeB: .53, ramen: [[.66, -.4, .14, -.4], [-.48, -1.46, -.48, -1.24]], velg: 3, kop: 0, acht: 0, naad: [.8, -.44, -1.36], dicht: 1 } };
  const KL = { lak: [1, 1, 1], ruit: [.012, .015, .017], zwart: [.012, .012, .013], kunst: [.035, .036, .038], naad: [.01, .01, .01], band: [.016, .016, .017], chroom: [.55, .56, .58], stof: [.045, .045, .05], hemel: [.24, .235, .22], wit: [1, 1, 1] };
  // aS = [lak-aandeel, ruwheid, metaal, lamp]  (lamp: 0 geen, .5 voor, 1 achter)
  const SS = { lak: [1, .2, .12, 0], ruit: [0, .05, 0, 0], zwart: [0, .45, 0, 0], kunst: [0, .75, 0, 0], naad: [0, .9, 0, 0], band: [0, .92, 0, 0], chroom: [0, .22, .9, 0], stof: [0, .95, 0, 0], hemel: [0, .95, 0, 0], kop: [0, .12, 0, .5], acht: [0, .16, 0, 1], velg: [0, .263, .68, 0], rooster: [0, .5, 0, 0], plaat: [0, .4, 0, 0], wit: [0, .5, 0, 0] };

  class Net { // losse driehoeken; normalen met een vouwhoek
    constructor() { this.P = []; this.U = []; this.C = []; this.S = []; }
    drie(a, b, c, soort, ua, ub, uc) { const W = CEL.wit, m = [(W[0] + W[2]) / 2, (W[1] + W[3]) / 2], k = KL[soort] || KL.wit, s = SS[soort]; for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { this.P.push(p[0], p[1], p[2]); this.U.push(...(u || m)); this.C.push(k[0], k[1], k[2]); this.S.push(...s); } }
    vier(a, b, c, d, soort, uv) { const u = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : []; const g = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-5; if (!g(a, b) && !g(b, c) && !g(a, c)) this.drie(a, b, c, soort, u[0], u[1], u[2]); if (!g(a, c) && !g(c, d) && !g(a, d)) this.drie(a, c, d, soort, u[0], u[2], u[3]); }
    twee(a, b, c, d, soort, uv) { const m = p => [p[0], p[1], -p[2]]; this.vier(a, b, c, d, soort, uv); this.vier(m(b), m(a), m(d), m(c), soort, uv && [uv[2], uv[1], uv[0], uv[3]]); } // ook gespiegeld
    doos(x0, x1, y0, y1, z0, z1, soort, beide) { const f = (x, y, z) => [x, y, z], n = beide ? 'twee' : 'vier'; this[n](f(x0, y0, z1), f(x1, y0, z1), f(x1, y1, z1), f(x0, y1, z1), soort); this[n](f(x1, y0, z0), f(x0, y0, z0), f(x0, y1, z0), f(x1, y1, z0), soort); this[n](f(x1, y0, z1), f(x1, y0, z0), f(x1, y1, z0), f(x1, y1, z1), soort); this[n](f(x0, y0, z0), f(x0, y0, z1), f(x0, y1, z1), f(x0, y1, z0), soort); this[n](f(x0, y1, z1), f(x1, y1, z1), f(x1, y1, z0), f(x0, y1, z0), soort); this[n](f(x0, y0, z0), f(x1, y0, z0), f(x1, y0, z1), f(x0, y0, z1), soort); }
    bol(cx, cy, cz, rx, ry, rz, soort, n, m, beide, vorm) { const p = (i, j) => { const a = i / n * 2 * Math.PI, b = j / m * Math.PI, q = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], e = this.e || .72, k = v => Math.sign(v) * Math.abs(v) ** e; const r = [k(q[0]) * rx, k(q[1]) * ry, k(q[2]) * rz]; if (vorm) vorm(r); return [cx + r[0], cy + r[1], cz + r[2]]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) this[beide ? 'twee' : 'vier'](p(i, j + 1), p(i, j), p(i + 1, j), p(i + 1, j + 1), soort); }
    geo(THREE, vouw = 42) {
      const P = this.P, n = P.length / 3, F = new Float32Array(n * 3), A = new Float32Array(n / 3), groep = new Map(), cosv = Math.cos(vouw * Math.PI / 180), sl = i => Math.round(P[i * 3] * 5e3) + '_' + Math.round(P[i * 3 + 1] * 5e3) + '_' + Math.round(P[i * 3 + 2] * 5e3);
      for (let t = 0; t < n; t += 3) { const [a, b, c] = [t * 3, t * 3 + 3, t * 3 + 6], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; A[t / 3] = l; for (let i = t; i < t + 3; i++) { F[i * 3] = x / l; F[i * 3 + 1] = y / l; F[i * 3 + 2] = z / l; const k = sl(i); let g = groep.get(k); if (!g) groep.set(k, g = []); g.push(i); } }
      const N = new Float32Array(n * 3); for (const g of groep.values()) for (const i of g) { let x = 0, y = 0, z = 0; const fx = F[i * 3], fy = F[i * 3 + 1], fz = F[i * 3 + 2]; for (const j of g) { const d = fx * F[j * 3] + fy * F[j * 3 + 1] + fz * F[j * 3 + 2]; if (d > cosv) { const w = Math.min(A[(j / 3) | 0], .02); x += F[j * 3] * w; y += F[j * 3 + 1] * w; z += F[j * 3 + 2] * w; } } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
      const uit = new Map(), I = [], p = [], nn = [], u = [], c = [], s = []; for (let i = 0; i < n; i++) { const k = sl(i) + '|' + [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]].map(v => Math.round(v * 60)) + '|' + this.U[i * 2].toFixed(3) + this.U[i * 2 + 1].toFixed(3) + '|' + this.S[i * 4] + this.S[i * 4 + 1] + this.S[i * 4 + 3] + this.C[i * 3]; let j = uit.get(k); if (j === undefined) { uit.set(k, j = p.length / 3); p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nn.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); u.push(this.U[i * 2], this.U[i * 2 + 1]); c.push(this.C[i * 3], this.C[i * 3 + 1], this.C[i * 3 + 2]); for (let e = 0; e < 4; e++) s.push(Math.round(this.S[i * 4 + e] * 255)); } I.push(j); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.Uint8BufferAttribute(s, 4, true)); g.setIndex(I); return g; }
  }

  function bouw(naam, lod, zuinig) { // lod 0 = dichtbij (met echt glas en interieur), 1 = in de straat, 2 = ver weg
    const T = TYPE[naam], N = new Net(), G = new Net(), hL = T.L / 2, hW = T.W / 2, hef = T.hef || 0, Ra = T.rw + .055;
    const bar = x => hW * (1 - .05 * Math.abs(x / hL) ** 3.2);
    // omtrek van bovenaf gezien, van midden voor naar midden achter
    const O = []; { const xf = hL - T.af, xr = -hL + T.ar, n = 48; for (let i = 0; i <= n; i++) { const f = i / n * Math.PI / 2, x = xf + T.af * Math.cos(f) ** (2 / T.nf); O.push([x, bar(x) * Math.sin(f) ** (2 / T.nf)]); } for (let i = 1; i < 40; i++) { const x = mix(xf, xr, i / 40); O.push([x, bar(x)]); } for (let i = 0; i <= n; i++) { const f = (1 - i / n) * Math.PI / 2, x = xr - T.ar * Math.cos(f) ** (2 / T.nr); O.push([x, bar(x) * Math.sin(f) ** (2 / T.nr)]); } }
    const AS = [0]; for (let i = 1; i < O.length; i++) AS.push(AS[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])); const ST = AS[AS.length - 1];
    const op = s => { let a = 0, b = O.length - 1; while (b - a > 1) { const m = (a + b) >> 1; AS[m] <= s ? a = m : b = m; } const t = klem((s - AS[a]) / (AS[b] - AS[a] || 1), 0, 1); return [mix(O[a][0], O[b][0], t), mix(O[a][1], O[b][1], t)]; };
    const nor = s => { const a = op(Math.max(0, s - .03)), b = op(Math.min(ST, s + .03)); if (s < .03) return [1, 0]; if (s > ST - .03) return [-1, 0]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; };
    const sX = x => { for (let i = 1; i < O.length; i++) if (O[i][0] <= x) { const t = (O[i - 1][0] - x) / (O[i - 1][0] - O[i][0] || 1); return mix(AS[i - 1], AS[i], t); } return ST; }, sZv = z => { for (let i = 1; i < O.length; i++) if (O[i][1] >= z) return mix(AS[i - 1], AS[i], (z - O[i - 1][1]) / (O[i][1] - O[i - 1][1] || 1)); return 0; }, sZa = z => { for (let i = O.length - 2; i > 0; i--) if (O[i][1] >= z) return mix(AS[i + 1], AS[i], (z - O[i + 1][1]) / (O[i][1] - O[i + 1][1] || 1)); return ST; };
    // vlak boven de gordel: motorkap, gordellijn, achterdek
    const xA = T.xc - T.kc, xD = T.xd + T.kd, kapM = x => { const u = klem((hL - .1 - x) / (hL - .1 - T.xc), 0, 1); return T.yn + (T.yc - T.yn) * (1 - (1 - u) ** 1.55); }, kr = T.bus ? .05 : .055, yA = kapM(xA) - kr;
    const vlak = (x, z) => { const r = Math.min(1, Math.abs(z) / hW) ** 2.3; if (x >= xA) return kapM(x) - kr * r; const u = klem((xA - x) / (xA - xD), 0, 1), b = mix(yA, T.yb1 - .0, u); return b + (T.dek && x < xD ? .035 * (1 - r) - .03 * ((xD - x) / .5) ** 2 : kr * (1 - r) * (x < xD ? .5 : 1)); };
    const topIn = RIJ.zij[10][1];
    const zG = x => op(sX(x))[1] - topIn - .022;
    const rl = x => x > T.xrm ? T.H - (T.H - T.yrf) * ((x - T.xrm) / (T.xrf - T.xrm)) ** 2 : T.H - (T.H - T.yrr) * ((T.xrm - x) / (T.xrm - T.xrr)) ** 2;
    const krR = .1, krA = T.bus ? .03 : .1, ze = x => mix(T.zeA, T.zeB, klem((T.xrf - x) / (T.xrf - T.xrr), 0, 1)) + .018 * Math.sin(Math.PI * klem((T.xrf - x) / (T.xrf - T.xrr), 0, 1)), dakY = (x, z) => rl(klem(x, T.xrr, T.xrf)) - (T.bus ? .06 : .05) * (Math.abs(z) / ze(x)) ** 3;
    const top = [[xA, T.xrf - krR]]; for (const r of T.ramen) top.push([r[0], r[2]], [r[1], r[3]]); top.push([xD, T.xrr + krA]); const xT = x => { for (let i = 1; i < top.length; i++) if (x >= top[i][0]) return mix(top[i - 1][1], top[i][1], (top[i - 1][0] - x) / (top[i - 1][0] - top[i][0])); return top[top.length - 1][1]; };
    // kolommen: q 0-1 neus/voorruit, 1-2 zijkant, 2-3 achterkant
    const sA = sX(xA), sD = sX(xD), Q = [], kol = (s, q) => Q.push({ s, q: q ?? (s < sA ? s / sA : s <= sD ? 1 + (s - sA) / (sD - sA) : 2 + (s - sD) / (ST - sD)) }), kolX = x => kol(sX(x));
    const sR = sZv(T.dicht ? .3 : .44), k0 = sZv(T.oud ? .5 : hW * .56), k1 = sX(hL - T.af * (T.bus ? .75 : .62)), a1 = sX(-hL + T.ar * .55), a0 = sZa(T.bus ? hW * .82 : hW * .58), fijn = lod === 0, w2 = .006;
    kol(0, 0); kol(sR); kol(k0); kol(k1); if (lod < 2) { kol(mix(k0, k1, .5)); if (fijn) { kol(sR * .5); kol(mix(k0, k1, .25)); kol(mix(k0, k1, .75)); kol(mix(k0, k1, .9)); } }
    if (lod < 2) for (const xw of [T.xv, T.xa]) { const f = fijn ? (zuinig ? [0, 18, 42, 72, 108, 138, 162, 180] : [0, 14, 30, 48, 68, 90, 112, 132, 150, 166, 180]) : [0, 28, 62, 118, 152, 180]; kolX(xw + Ra + .012); for (const h of f) kolX(xw + Ra * Math.cos(h * Math.PI / 180)); kolX(xw - Ra - .012); }
    kol(sA, 1); kol(sD, 2); if (lod < 2) { kol(sA * .955, .955); kol(sX(xA - .05)); kol(sD + (ST - sD) * .1, 2.1); }
    for (const r of T.ramen) { kolX(r[0]); kolX(r[1]); if (fijn) { kolX(r[0] + .014); kolX(r[1] - .014); } } if (fijn) for (const x of T.naad) { kolX(x + w2 / 2); kolX(x - w2 / 2); }
    kol(a1); kol(a0); if (lod < 2) kol(mix(a1, a0, .5)); if (fijn) { kol(mix(a1, a0, .25)); kol(mix(a1, a0, .75)); kol(mix(a0, ST, .5)); } kol(ST, 3);
    Q.sort((a, b) => a.s - b.s); const K = Q.filter((k, i) => !i || k.s - Q[i - 1].s > .0025 || k.q === 1 || k.q === 2 || k.q === 3);
    // rijen
    const RL = fijn ? (zuinig ? [0, 1, 3, 4, 5, 6, 8, 9, 10] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) : lod ? (lod === 1 ? [0, 2, 3, 6, 8, 10] : [0, 4, 10]) : [], VS = fijn ? (zuinig ? [.02, .3, 1] : [.02, .12, .45, 1]) : [1], TG = fijn ? (zuinig ? [.035, .915, .94, 1] : [.035, .5, .915, .94, 1]) : lod === 1 ? [.04, .93, 1] : [1], VD = fijn ? (zuinig ? [.12, .5, 1] : [.07, .2, .55, 1]) : lod === 1 ? [.15, 1] : [1];
    const boog = x => { let y = -9; for (const xw of [T.xv, T.xa]) { const d = Math.abs(x - xw); if (d <= Ra + 1e-3) y = T.rw + Math.sqrt(Math.max(0, Ra * Ra - d * d)); } return y; };
    const A = K.map(k => {
      const [x, z] = op(k.s), [nx, nz] = nor(k.s), wv = glad(.12, .9, nx), wa = glad(.12, .9, -nx), wz = 1 - wv - wa, R3 = RIJ.voor[3][0] * wv + RIJ.zij[3][0] * wz + RIJ.acht[3][0] * wa + hef, inT = RIJ.voor[10][1] * wv + topIn * wz + (T.bus ? .05 : RIJ.acht[10][1]) * wa, yT = vlak(x - nx * inT, z - nz * inT), rij = [], tab = [];
      for (let r = 0; r <= 10; r++) { const m = j => RIJ.voor[r][j] * wv + RIJ.zij[r][j] * wz + RIJ.acht[r][j] * wa; tab.push([r < 4 ? m(0) + hef : mix(R3, yT, m(0)), m(1) * (T.bus && wa > .3 && r > 4 ? .5 : 1)]); }
      const bij = y => { for (let r = 1; r <= 10; r++) if (y <= tab[r][0]) return mix(tab[r - 1][1], tab[r][1], klem((y - tab[r - 1][0]) / (tab[r][0] - tab[r - 1][0]), 0, 1)); return tab[10][1]; };
      const yb = lod < 2 ? boog(x) : -9; for (const r of RL) { let [y, o] = tab[r]; if (y < yb) { y = yb; o = bij(y) - .004; } rij.push([x - nx * o, y, Math.max(0, z - nz * o)]); }
      // voet van de ruiten en dakrand
      let g, e, bx, by, bz; const q = k.q; if (q <= 1) { g = [T.xc - T.kc * q ** 2.2, 0, zG(xA) * q]; const ex = T.xrf - krR * q * q; e = [ex, 0, ze(T.xrf - krR) * q]; bx = .035 * (1 - q ** 4); by = .02 * (1 - q ** 4); bz = .02 * q ** 4; } else if (q <= 2) { const xx = q === 1 ? xA : q === 2 ? xD : x; g = [xx, 0, zG(xx)]; const ex = xT(xx); e = [ex, 0, ze(ex)]; bx = by = 0; bz = .026; } else { const p = 3 - q; g = [T.xd + T.kd * p ** 2.2, 0, zG(xD) * p]; const ex = T.xrr + krA * p * p; e = [ex, 0, ze(T.xrr + krA) * p]; bx = -.035 * (1 - p ** 4); by = .015 * (1 - p ** 4); bz = .02 * p ** 4; }
      g[1] = vlak(g[0], g[2]) + .004; e[1] = dakY(e[0], e[2]) - .012; const b = rij[rij.length - 1];
      const gat = q < 1 || q > 2 ? .007 / Math.max(.05, Math.hypot(g[0] - b[0], g[2] - b[2])) : .02; for (const v0 of VS) { const v = v0 === .02 ? gat : v0; const X = mix(b[0], g[0], v), Z = mix(b[2], g[2], v); rij.push([X, v === 1 ? g[1] : Math.max(vlak(X, Z), 0), Z]); }
      for (const t of TG) { const w = Math.sin(Math.PI * t); rij.push([mix(g[0], e[0], t) + bx * w, mix(g[1], e[1], t) + by * w, mix(g[2], e[2], t) + (q === 0 || q === 3 ? 0 : bz * w)]); }
      for (const v of VD) rij.push([e[0], dakY(e[0], e[2] * (1 - v)), e[2] * (1 - v)]);
      k.x = x; k.yb = yb; return rij;
    });
    const nL = RL.length, nS = VS.length, nG = TG.length, RIJN = A[0].length, uit = [];
    for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1], sm = (a.s + b.s) / 2, qm = (a.q + b.q) / 2, xm = (a.x + b.x) / 2, naad = fijn && b.s - a.s < .009 && T.naad.some(n => Math.abs(n - xm) < .004);
      for (let r = 0; r < RIJN - 1; r++) {
        const p = A[i][r], q = A[i][r + 1], p2 = A[i + 1][r], q2 = A[i + 1][r + 1]; let so = 'lak', uv = null, doel = N;
        if (r < nL - 1) { const r0 = RL[r], r1 = RL[r + 1], f = (c, a0_, a1_, y0, y1, om) => { let u0 = klem((a.s - a0_) / (a1_ - a0_), 0, 1), u1 = klem((b.s - a0_) / (a1_ - a0_), 0, 1); if (om) { u0 = 1 - u0; u1 = 1 - u1; } const v0 = klem((r0 - y0) / (y1 - y0), 0, 1), v1 = klem((r1 - y0) / (y1 - y0), 0, 1); return [mix(c[0], c[2], u0), mix(c[1], c[3], v0), mix(c[0], c[2], u1), mix(c[1], c[3], v1)]; };
          if (sm > k0 && sm < k1 && r0 >= 6 && r1 <= 8) { so = 'kop'; uv = f(CEL.kop(T.kop), k0, k1, 6, 8); }
          else if (sm > a1 && sm < a0 && r0 >= 6 && r1 <= (T.bus ? 10 : 8)) { so = 'acht'; uv = f(CEL.acht(T.acht), a1, a0, 6, T.bus ? 10 : 8); }
          else if (!T.dicht && sm < sR && r0 >= (T.dek || lod || zuinig ? 6 : 7) && r1 <= 8) { so = 'rooster'; uv = f(T.dek ? CEL.lamellen : T.bus || T.rand ? CEL.gaas : CEL.rooster, 0, sR, T.dek || lod || zuinig ? 6 : 7, 8); }
          else if (sm < k0 && r0 >= (zuinig ? 1 : 2) && r1 <= (lod ? 3 : 4) && !(lod > 1)) { so = 'rooster'; uv = f(CEL.rooster2, 0, k0, zuinig ? 1 : 2, 4); }
          else if (r0 === 0 && lod < 2) so = 'kunst'; else if (T.rand && r1 <= 3) so = 'kunst'; else if (T.bus && sm < k1 && r1 <= 4) so = 'kunst'; else if (sm > a0 && r1 <= 2) so = 'kunst'; else if (fijn && sm > a1 && r0 === 4 && r1 === 5) so = 'naad'; else if (naad && r0 > 0 && xm > T.xa - .1) so = 'naad'; if (lod === 2 && r0 === 0 && sm < k1) so = 'lak'; }
        else if (r < nL - 1 + nS) { if (fijn && VS[r - nL + 1] === .02 && (qm < 1 || qm > 2)) so = 'naad'; else if (naad) so = 'naad'; else if (fijn && qm < 1 && r === nL - 1 + nS - 1 && 0) so = 'zwart'; }
        else if (r < nL - 1 + nS + nG) { const t0 = r === nL - 1 + nS ? 0 : TG[r - nL - nS], t1 = TG[r - nL - nS + 1], rm = (t0 + t1) / 2; const voorR = qm < 1, achterR = qm > 2, inR = voorR ? qm < .955 : achterR ? qm > 2.1 : T.ramen.some(w => xm < w[0] && xm > w[1]);
          if (lod === 2) so = achterR && T.blind ? 'lak' : voorR || achterR || !T.blind || xm > T.ramen[0][1] ? 'ruit' : 'lak';
          else if (rm > .03 && rm < .93) { if (inR && !(achterR && T.blind)) { so = 'ruit'; if (fijn) { const rand = voorR || achterR ? 0 : T.ramen.some(w => Math.abs(xm - w[0]) < .008 || Math.abs(xm - w[1]) < .008); if (rand || rm > .915) so = 'zwart'; else doel = G; } } else if (!voorR && !achterR && T.ramen.length > 1 && xm < T.ramen[0][1] && xm > T.ramen[1][0]) so = 'zwart'; }
          else if (rm <= .03 && !T.blind) so = 'zwart'; else if (rm <= .03 && (voorR || inR)) so = 'zwart'; }
        doel.twee(p2, p, q, q2, so, uv && [uv[2], uv[1], uv[0], uv[3]]);
        if (fijn && r >= nL - 1 + nS && so !== 'ruit') { const c = [T.xrm, .9, 0], n = v => { const d = [v[0] - c[0], v[1] - c[1], v[2]], l = Math.hypot(...d) || 1; return [v[0] - d[0] / l * .035, v[1] - d[1] / l * .035, Math.max(0, v[2] - d[2] / l * .035)]; }; N.twee(n(p), n(p2), n(q2), n(q), r >= nL - 1 + nS + nG ? 'hemel' : 'stof'); }
      }
      // wielkast en bodem
      if (lod < 2 && a.yb > 0 && b.yb > 0 && Math.abs(a.x - b.x) > .002) { const p = A[i][0], q = A[i + 1][0], d = z => [[p[0], p[1], z], [q[0], q[1], z]], [p1, q1] = d(hW - .36); N.twee(p, q, q1, p1, 'naad'); if (T.rand && fijn) { const xw = Math.abs(xm - T.xv) < Math.abs(xm - T.xa) ? T.xv : T.xa, g = v => { const dx = v[0] - xw, dy = v[1] - T.rw, l = Math.hypot(dx, dy) || 1; return [v[0] + dx / l * .055, v[1] + dy / l * .055, v[2] + .006]; }, e = v => [v[0], v[1], v[2] + .012]; N.twee(e(q), e(p), g(p), g(q), 'kunst'); } }
    }
    { const y = .2 + hef, z = hW - .33; N.twee([-hL + .12, y, 0], [hL - .16, y, 0], [hL - .3, y, z], [-hL + .2, y, z], 'naad'); if (lod < 2) for (const xw of [T.xv, T.xa]) { const p = []; for (let i = 0; i <= 8; i++) { const f = i / 8 * Math.PI; p.push([xw + Ra * Math.cos(f), T.rw + Ra * Math.sin(f), hW - .36]); } for (let i = 1; i < 8; i++) N.twee(p[0], p[i], p[i + 1], p[0], 'naad'); } }
    // ---------- wielen
    { const n = fijn ? (zuinig ? 18 : 26) : lod === 1 ? 12 : 7, r = T.rw, w = T.bw / 2, zcV = bar(T.xv) - w - .034, zcA = bar(T.xa) - w - .034, prof = fijn ? [[.0, .35], [.12, .3], [.62, .5], [.665, .82], [.7, .93], [.86, 1], [.96, .9], [1, .62], [1, -1]] : lod === 1 ? [[0, .4], [.68, .7], [.94, .98], [1, .6], [1, -1]] : [[0, .9], [1, .9], [1, -1]], c = CEL.velg(T.velg), uc = [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2];
      for (const xw of [T.xv, T.xa]) for (let i = 0; i < n; i++) { const a0_ = i / n * 2 * Math.PI, a1_ = (i + 1) / n * 2 * Math.PI, pt = (a, j) => [xw + Math.cos(a) * prof[j][0] * r, T.rw + Math.sin(a) * prof[j][0] * r, (xw > 0 ? zcV : zcA) + prof[j][1] * w], ut = (a, j) => { const q = prof[j][0] / .69 * .118; return [uc[0] + Math.cos(a) * q, uc[1] + Math.sin(a) * q]; };
        for (let j = 0; j < prof.length - 1; j++) { const velg = prof[j + 1][0] <= .7, so = velg ? 'velg' : lod === 2 ? 'zwart' : 'band', P0 = pt(a0_, j), P1 = pt(a1_, j), P2 = pt(a1_, j + 1), P3 = pt(a0_, j + 1), m = v => [v[0], v[1], -v[2]];
          const u = velg ? [ut(a0_, j), ut(a1_, j), ut(a1_, j + 1), ut(a0_, j + 1)] : []; if (prof[j][0] > 0) { N.drie(P0, P2, P1, so, u[0], u[2], u[1]); N.drie(m(P0), m(P1), m(P2), so, u[0], u[1], u[2]); } N.drie(P0, P3, P2, so, u[0], u[3], u[2]); N.drie(m(P0), m(P2), m(P3), so, u[0], u[2], u[3]); } } }
    const merk = g => { const n = g.attributes.position.count, a = new Int16Array(n * 4), b = new Int16Array(n * 4), q = v => Math.round(klem(v / 4, -1, 1) * 32767), A_ = [T.naad[0], T.naad[1], T.naad[2], T.yb1].map(q), B_ = [hL, hW, T.xc, T.bus ? 3 : T.rand ? 2 : 1].map(q); for (let i = 0; i < n; i++) { a.set(A_, i * 4); b.set(B_, i * 4); } g.setAttribute('aN', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(b, 4, true));
      // Gebruik uitsluitend de al bestaande UV's van het lakwerk. De
      // achterklep staat bij elk type op een andere hoogte rond de plaat.
      if (lod < 2) {
        const { position, uv, aS } = g.attributes;
        const plaatY = (T.bus ? .8 : T.dek ? .66 : .74) + hef * .6;
        for (let j = 0; j < n; j++) if (aS.array[j * 4] === 255) {
          const x = position.array[j * 3], y = position.array[j * 3 + 1], z = position.array[j * 3 + 2];
          const v = x < -hL + .52 ? klem((y - plaatY) / .41, -1, 1) : 1;
          uv.setXY(j, .875 + .11 * klem(z / .74, -1, 1), .125 + .11 * v);
        } else if (aS.array[j * 4 + 1] === 235) { // Band, ruwheid .92
          const x = position.array[j * 3], y = position.array[j * 3 + 1];
          const dx = x - (x > 0 ? T.xv : T.xa);
          uv.setXY(j, .9375 + .057 * dx / T.rw, .3125 + .057 * (y - T.rw) / T.rw);
        }
      } else {
        // Op afstand heeft het koetswerk geen uitgesneden wielkasten.
        // Teken hun schaduw op de flank met dezelfde wielbasis en hoogte.
        const { position, uv, aS } = g.attributes;
        const as = .5 * (T.xv + T.xa), schaal = 112 / (T.xv - T.xa);
        for (let j = 0; j < n; j++) if (aS.array[j * 4] === 255) {
          const x = position.array[j * 3], y = position.array[j * 3 + 1];
          uv.setXY(j, .875 + schaal * (x - as) / 1024, .5 - Math.max(12, 83 - 14 * y / T.rw) / 1024);
        }
      }
      return g; };
    if (lod === 2) return { lak: merk(N.geo(THREE, 50)) };
    // ---------- kentekens, spiegels
    { const c = CEL.plaat, yv = .37 + hef, ya = (T.bus ? .8 : T.dek ? .66 : .74) + hef * .6, pv = (y, z, uit_) => { // punt op de neus/staart op hoogte y
        const kant = uit_ > 0 ? 0 : A.length - 1; let x = uit_ > 0 ? -9 : 9; const R = A[kant]; for (let r = 1; r < nL; r++) if (y >= R[r - 1][1] && y <= R[r][1]) x = mix(R[r - 1][0], R[r][0], (y - R[r - 1][1]) / (R[r][1] - R[r - 1][1])); return [x + uit_ * (z ? .004 : .014), y, z]; };
      for (const [y, d] of [[yv, 1], [ya, -1]]) { const xx = Math.max(Math.abs(pv(y - .055, 0, d)[0]), Math.abs(pv(y + .055, 0, d)[0])) * d + d * .004, p = (z, h) => [xx, y + h, z]; d > 0 ? N.vier(p(.26, -.055), p(-.26, -.055), p(-.26, .055), p(.26, .055), 'plaat', c) : N.vier(p(-.26, -.055), p(.26, -.055), p(.26, .055), p(-.26, .055), 'plaat', c); }
      const mx = xA - .17, mz = zG(xA) + .115, my = vlak(xA - .1, hW) + .1, g = T.bus ? 1.35 : 1; N.bol(mx, my + (T.bus ? .05 : 0), mz, .075, .068 * g, .095, 'lak', fijn ? 10 : 6, fijn ? 7 : 4, 1, r => { if (r[0] < 0) r[0] *= .35; r[0] -= Math.max(0, r[2]) * .35; }); N.twee([mx - .03, my - .05, mz - .02], [mx + .03, my - .05, mz - .02], [mx + .03, my - .08, zG(xA) + .0], [mx - .03, my - .08, zG(xA) + .0], 'zwart'); N.twee([mx - .032, my - .045 * g, mz + .07], [mx - .032, my - .045 * g, mz - .07], [mx - .032, my + .05 * g, mz - .07], [mx - .032, my + .05 * g, mz + .07], 'chroom'); }
    if (lod === 1) return { lak: merk(N.geo(THREE)) };
    // ---------- klein werk: grepen, wissers, antenne, dakrails, uitlaat, spatlappen
    { const yh = x => mix(vlak(x, hW), .43, .24), zs = (x, y) => { const i = K.findIndex(k => k.x <= x), R = A[i]; for (let r = 1; r < nL; r++) if (R[r][1] >= y) return mix(R[r - 1][2], R[r][2], (y - R[r - 1][1]) / (R[r][1] - R[r - 1][1] || 1)); return hW; };
      const gr = T.bus ? [T.naad[1] + .2] : [T.naad[1] + .17, T.naad[2] + .17]; for (const x of gr) { const y = yh(x), z = zs(x, y); N.doos(x - .1, x + .08, y - .013, y + .016, z + .006, z + .03, 'lak', 1); }
      for (const [z0, z1] of [[-.62, .02], [.0, .6]]) { const pt = z => { const q = Math.min(1, Math.abs(z) / zG(xA)), gx = T.xc - T.kc * q ** 2.2, gy = vlak(gx, z); return [gx - .035, gy + .032, z]; }, a = pt(z0), b = pt(z1); N.vier(a, b, [b[0] - .02, b[1] + .012, b[2]], [a[0] - .02, a[1] + .012, a[2]], 'naad'); }
      if (!T.bus && !T.dek) N.bol(T.xrr + .22, dakY(T.xrr + .22, 0) + .012, 0, .09, .045, .02, 'lak', 6, 4, 0); else N.doos(T.xrf - .1, T.xrf - .094, dakY(T.xrf - .1, 0), dakY(T.xrf - .1, 0) + .32, -.003, .003, 'zwart');
      if (T.rails) { const x0 = T.xrf - .22, x1 = T.xrr + .2, n = 6; for (let i = 0; i < n; i++) { const a = mix(x0, x1, i / n), b = mix(x0, x1, (i + 1) / n), p = (x, dy, dz) => [x, dakY(x, ze(x) - .05) + dy, ze(x) - .05 + dz]; N.twee(p(b, .035, .014), p(a, .035, .014), p(a, .06, .008), p(b, .06, .008), 'chroom'); N.twee(p(b, .06, .008), p(a, .06, .008), p(a, .06, -.014), p(b, .06, -.014), 'chroom'); } }
      if (!T.dicht) N.doos(-hL + .09, -hL + .3, .225 + hef, .262 + hef, .42, .475, 'zwart');
      if (T.bus) { const x0 = T.naad[1] - .02, x1 = T.naad[2] - 1.1, y = .98; void x0; N.twee([x1, y, zs(-1.2, y) + .004], [T.naad[1] - .1, y, zs(-.2, y) + .004], [T.naad[1] - .1, y + .03, zs(-.2, y) + .004], [x1, y + .03, zs(-1.2, y) + .004], 'kunst'); } }
    // ---------- interieur: bak, stoelen, dashboard, stuur
    { const z = zG(-.2) - .05, y0 = .34, y1 = vlak(-.2, hW) - .015, x0 = T.xc - T.kc - .02, x1 = T.bus ? T.ramen[0][1] - .12 : xD + .1; const v = (x, y, zz) => [x, y, zz];
      N.twee(v(x0, y0, z), v(x1, y0, z), v(x1, y1, z), v(x0, y1, z), 'stof'); N.twee(v(x0, y0, 0), v(x1, y0, 0), v(x1, y0, z), v(x0, y0, z), 'stof'); N.twee(v(x1, y0, z), v(x1, y0, 0), v(x1, T.bus ? T.H - .15 : y1, 0), v(x1, T.bus ? T.H - .15 : y1, T.bus ? z * .85 : z), 'stof');
      // De voorstoelen en het stuur volgen de handen van de zittende bestuurder.
      const xs = T.ramen[0][1] + .28;
      const dx = Math.min(xA - .012, xs + .675), dy = vlak(xA, .3) - .02; N.twee(v(dx, y0, 0), v(dx, y0, z), v(dx, dy, z), v(dx, dy, 0), 'stof'); N.twee(v(dx, dy, 0), v(dx, dy, z), v(T.xc - .05, dy - .02, z * .7), v(T.xc - .02, dy - .02, 0), 'stof');
      const stoel = (x, zc, b) => { const y = .52 + hef + (T.bus ? .11 : 0); N.doos(x - .02, x + .46, y - .12, y + .02, zc - b, zc + b, 'stof'); const h = y1 + (T.bus ? .22 : .12); N.vier(v(x + .06, y, zc + b), v(x + .06, y, zc - b), v(x - .13, h, zc - b * .8), v(x - .13, h, zc + b * .8), 'stof'); N.vier(v(x - .06, y, zc - b), v(x - .06, y, zc + b), v(x - .22, h, zc + b * .8), v(x - .22, h, zc - b * .8), 'stof'); N.vier(v(x - .13, h, zc + b * .8), v(x - .13, h, zc - b * .8), v(x - .22, h, zc - b * .8), v(x - .22, h, zc + b * .8), 'stof'); for (const q of [-1, 1]) q > 0 ? N.vier(v(x + .06, y, zc + b), v(x - .13, h, zc + b * .8), v(x - .22, h, zc + b * .8), v(x - .06, y, zc + b), 'stof') : N.vier(v(x - .06, y, zc - b), v(x - .22, h, zc - b * .8), v(x - .13, h, zc - b * .8), v(x + .06, y, zc - b), 'stof'); N.bol(x - .2, h + .1, zc, .05, .085, .13, 'stof', 7, 5); };
      for (const s of [-1, 1]) stoel(xs, s * .37, .24); if (!T.bus) for (const s of [-1, 0, 1]) stoel(xs - .88, s * .42, .21);
      const cx = dx - .16, cy = Math.min(dy - .01, 1.10, T.H * .5 + .19), n = 14; for (let i = 0; i < n; i++) { const p = (a, r) => [cx + Math.sin(a) * r * .42, cy + Math.sin(a) * r * .9, -.37 + Math.cos(a) * r], a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; N.vier(p(a, .19), p(b, .19), p(b, .165), p(a, .165), 'zwart'); N.vier(p(b, .19), p(a, .19), p(a, .165), p(b, .165), 'zwart'); } }
    return { lak: merk(N.geo(THREE)), glas: G.geo(THREE, 60) };
  }
  const kap = (naam, x) => { const T = TYPE[naam], u = klem((T.L / 2 - .1 - x) / (T.L / 2 - .1 - T.xc), 0, 1); return T.yn + (T.yc - T.yn) * (1 - (1 - u) ** 1.55); }; // hoogte van de motorkap in het midden
  return { TYPE, CEL, KL, SS, Net, bouw, kap, klem, glad, mix };
})();
// Tekenplaat (velgen, lampen, roosters, kentekens) en de twee materialen: lak en autoruit.
const LEVEN_MAT = (THREE, mobiel) => {
  // Eén gedeeld blad in de bestaande resolutie. Ook op de telefoon blijven
  // de vlakken ruim genoeg voor de verkleinde versies van de textuur.
  const S = mobiel ? 512 : 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'), pi2 = Math.PI * 2;
  g.scale(S / 1024, S / 1024);
  const vlak = (x, y, w, h, k, r = 0) => {
    g.fillStyle = k;
    if (!r) { g.fillRect(x, y, w, h); return; }
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  };
  const bol = (x, y, r, k) => {
    g.beginPath(); g.arc(x, y, r, 0, pi2); g.fillStyle = k; g.fill();
  };
  const lijn = (k, b, ...p) => {
    g.beginPath(); g.moveTo(p[0], p[1]);
    for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
    g.strokeStyle = k; g.lineWidth = b; g.stroke();
  };
  const tint = (l, k) => { k.forEach((v, i) => l.addColorStop(i / (k.length - 1), v)); return l; };
  const vert = (boven, onder, ...k) => tint(g.createLinearGradient(0, boven, 0, onder), k);
  const rond = (x, y, r, ...k) => tint(g.createRadialGradient(x, y, 0, x, y, r), k);
  const vak = (x, y, h, f) => {
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 256, h); g.clip(); f(); g.restore();
  };
  vlak(0, 0, 1024, 1024, '#fff');
  // Staal met ventilatiegaten, dubbele spaken, een fijnspaaks wiel en
  // donkere velgen met een gefreesd vlak. De schijf ligt achter de spaken.
  for (let i = 0; i < 4; i++) vak(256 * i, 0, 256, () => {
    vlak(0, 0, 256, 256, '#141618'); g.translate(128, 128);
    const rand = vert(-122, 122, '#edf0f3', '#777f85', '#c4cbd0', '#73777b');
    const metaal = vert(-96, 96, '#d7dde2', '#a8afb5', '#565e65', '#92989d');
    bol(0, 0, 122, '#25282b'); bol(0, 0, 119, rand); bol(0, 0, 109, '#15181b');
    bol(0, 0, 87, vert(-80, 80, '#282a2d', '#888888', '#474441'));
    bol(0, 0, 80, vert(-80, 80, '#53565a', '#797976', '#333436'));
    bol(0, 0, 50, '#24272a'); bol(0, 0, 41, '#37383a');
    // Draaiende remschijf met een ingetogen, concentrische slijtagerand.
    for (const r of [62, 70, 77]) {
      g.beginPath(); g.arc(0, 0, r, 0, pi2); g.lineWidth = 1;
      g.strokeStyle = '#24252655'; g.stroke();
    }
    const n = [10, 5, 10, 5][i];
    if (i === 0) bol(0, 0, 112, metaal);
    for (let j = 0; j < n; j++) {
      g.save(); g.rotate(pi2 * j / n);
      if (i === 0) {
        vlak(-13, -95, 26, 34, '#d7dce0', 11);
        vlak(-13, -98, 26, 34, '#2f3438', 11);
        vlak(-10, -95, 20, 28, '#15191b', 8);
      } else {
        const spaak = (u, a, b) => {
          g.beginPath(); g.moveTo(-a, -23); g.lineTo(u - b, -112); g.lineTo(u + b, -112); g.lineTo(a, -23);
          g.closePath(); g.strokeStyle = '#24292d'; g.lineWidth = 6; g.stroke();
          g.fillStyle = i === 3 ? '#444a51' : metaal; g.fill();
          lijn(i === 3 ? '#a7b3bd' : '#e0e5e9', i === 3 ? 8 : 3, -a + 2, -25, u - b + 2, -110);
          lijn('#3c4248', 3, a, -28, u + b, -112);
        };
        if (i === 1) { spaak(-21, 8, 6); spaak(21, 8, 6); }
        else if (i === 2) spaak(5, 9, 6);
        else spaak(10, 15, 23);
      }
      g.restore();
    }
    bol(0, 0, 34, '#41474c'); bol(0, 0, 32, metaal); bol(0, 0, 16, '#23262a');
    bol(0, 0, 13, vert(-14, 14, '#a4a8ae', '#353a41'));
    for (let j = 0; j < 5; j++) {
      const t = pi2 * j / 5, x = 24 * Math.sin(t), y = -24 * Math.cos(t);
      bol(x, y, 5, '#292b2d'); bol(x, y - 1, 2.7, '#c9cdd0');
    }
  });
  // Projector met lens en reflector. De laatste variant is een oudere
  // rechthoekige unit met twee kamers en geribbeld glas.
  for (let i = 0; i < 4; i++) vak(256 * i, 256, 128, () => {
    vlak(0, 0, 256, 128, '#161b21');
    vlak(7, 7, 242, 114, vert(8, 120, '#737d84', '#20272f', '#090d12', '#696f73'), 11);
    const lens = (x, y, r) => {
      bol(x, y, r, vert(y - r, y + r, '#090d11', '#e6eced', '#38434d', '#e1eaeb'));
      bol(x, y, r * .8, '#273442');
      bol(x, y, r * .65, rond(x, y, r * .66, '#fff', '#d2e6ef', '#486078', '#131e28'));
      bol(x - r * .21, y - r * .22, r * .19, '#f2fbff');
    };
    if (i === 3) {
      vlak(10, 11, 171, 106, vert(12, 118, '#252a2e', '#68737a', '#eef1ed', '#4b5154'), 8);
      for (const x of [51, 135]) {
        bol(x, 64, 39, vert(24, 104, '#414b54', '#f7f5de', '#858e96', '#ebf1f3'));
        bol(x, 64, 20, rond(x, 64, 21, '#ffffec', '#e6ddc9', '#737982'));
      }
      for (let j = 18; j < 180; j += 10) vlak(j, 12, 3, 104, '#0f1b273d');
      vlak(187, 10, 58, 108, vert(12, 116, '#84360c', '#ffc758', '#9c3d0c'), 7);
      for (let j = 195; j < 243; j += 9) vlak(j, 17, 3, 92, '#fff8bd52');
    } else {
      lens(68, 64, 35); lens(158, 64, 39);
      vlak(214, 39, 21, 54, vert(39, 93, '#843f11', '#ffb34e', '#92430b'), 6);
      g.lineJoin = 'round';
      const tr = i === 0 ? [19, 84, 40, 105, 179, 105, 205, 87] :
        i === 1 ? [18, 30, 65, 20, 216, 20, 235, 39, 235, 81] : [15, 26, 202, 26, 202, 100, 147, 100];
      lijn('#161d27', 23, ...tr); lijn('#b0c2d2', 16, ...tr); lijn('#f3faff', 10, ...tr);
    }
    vlak(12, 9, 230, 16, vert(9, 25, '#eaf8ff55', '#d7ecff00'), 6);
    lijn('#10171b', 6, 8, 120, 249, 120);
  });
  // Achterlichten met een donkere afdichting, rode lichtgeleider en kleinere
  // losse kamers voor knipperlicht en achteruitrijlicht.
  for (let i = 0; i < 4; i++) vak(256 * i, 384, 128, () => {
    vlak(0, 0, 256, 128, '#290c10');
    vlak(7, 7, 242, 114, vert(8, 120, '#a91b24', '#710b16', '#3c080f', '#8e121a'), 11);
    const kamer = (x, y, w, h, wit) => {
      vlak(x - 3, y - 3, w + 6, h + 6, '#38090b', 5);
      vlak(x, y, w, h, wit ? vert(y, y + h, '#6d7579', '#edede3', '#7b8283') :
        vert(y, y + h, '#a44111', '#ffbe50', '#a53510'), 4);
      for (let u = x + 5; u < x + w - 3; u += 9) vlak(u, y + 3, 2, h - 6, '#fffaeed0');
    };
    if (i === 3) {
      kamer(14, 14, 119, 39, false); kamer(141, 14, 101, 39, true);
      vlak(14, 64, 228, 47, vert(64, 111, '#8e090e', '#da241c', '#880713'), 4);
      for (let u = 18; u < 238; u += 7) vlak(u, 66, 3, 44, '#58051177');
    } else {
      if (i === 0) { kamer(61, 70, 70, 28, false); kamer(139, 70, 82, 28, true); }
      if (i === 1) { kamer(164, 23, 65, 35, false); kamer(164, 69, 65, 34, true); }
      if (i === 2) { kamer(83, 59, 71, 23, false); kamer(164, 59, 64, 23, true); }
      g.lineJoin = 'round';
      const tr = i === 0 ? [31, 106, 31, 37, 45, 24, 230, 24] :
        i === 1 ? [138, 24, 56, 24, 28, 47, 28, 85, 49, 104, 138, 104, 138, 82] : [234, 23, 34, 23, 34, 76, 63, 103, 226, 103];
      lijn('#43050e', 32, ...tr); lijn('#b80a14', 24, ...tr); lijn('#fa3528', 12, ...tr);
      if (i !== 2) for (let u = 57; u < (i === 1 ? 128 : 220); u += 18) vlak(u, 46, 12, 8, '#c42223', 3);
    }
    vlak(13, 9, 228, 6, '#fec1b33d', 3);
  });
  // De grille wordt per helft gespiegeld. Links ligt de middenlijn.
  for (let i = 0; i < 4; i++) vak(256 * (i % 2), i < 2 ? 512 : 768, 256, () => {
    vlak(0, 0, 256, 256, '#101417');
    if (i === 1 || i === 2) {
      for (let j = 0; j < 6; j++) for (let x = (j % 2) * 9 - 18; x < 264; x += 18) {
        const y = 44 * j + 12;
        lijn(i === 1 ? '#303538' : '#494f54', 4, x, y + 17, x + 7, y, x + 13, y, x + 19, y + 17);
        lijn('#23272a', 3, x, y + 17, x + 7, y + 34, x + 13, y + 34, x + 19, y + 17);
      }
    } else {
      const stap = i === 3 ? 49 : 68;
      for (let j = 32; j < 243; j += stap) {
        vlak(0, j, 254, 27, vert(j, j + 27, '#909da5', '#505961', '#171b20'));
        vlak(0, j + 2, 254, 4, '#aab4bc');
      }
    }
    if (i !== 1) {
      const band = i === 2 ? '#373e43' : '#9da6ac';
      lijn(band, 14, 0, 18, 245, 18, 245, 239, 0, 239);
      vlak(0, 58, 23, 144, '#121619', 5); vlak(0, 69, 18, 122, '#778189', 4);
      vlak(0, 80, 14, 99, '#242b31', 3);
    }
  });
  // De witte hoek naast de kentekens biedt plaats voor het profiel van
  // de banden, de verre wielkasten en de kleur van snel draaiende spaken.
  // Het vlak rond UV (.85,.35) blijft wit voor delen zonder tekening.
  vak(768, 512, 256, () => {
    vlak(0, 70, 256, 21, vert(70, 83, '#fff', '#9c9c9c', '#404040'));
    for (const x of [72, 184]) {
      bol(x, 69, 16, '#363638'); bol(x, 69, 11, '#999999');
    }
    for (const [i, midden] of [
      [139, 146, 150, 164, 112, 115, 128, 169, 170],
      [124, 140, 140, 137, 133, 127, 106, 102, 97],
      [161, 147, 143, 141, 136, 129, 109, 103, 98],
      [101, 102, 100, 99, 97, 94, 68, 66, 66]
    ].entries()) {
      // Lichtgemiddelde per straal in de vier velgen. Eén extra lezing
      // alleen voor draaiende spaken, ook met de kleinere telefoonkaart.
      const strook = g.createLinearGradient(6, 0, 117.6, 0);
      const grijs = [111, 119, 85, 140, 111, ...midden, 171, 162, 34, 22];
      [0,12,16,24,32,36,52,60,64,72,84,90,100,108,112,116,120,124].forEach((r, j) => {
        const c = grijs[j]; strook.addColorStop(r / 124, 'rgb(' + (c - 3) + ',' + c + ',' + (c + 4) + ')');
      });
      vlak(0, (i ? 150 + 27 * i : 125) - 12, 128, 24, strook);
    }
    g.translate(192, 192);
    for (const [r, w, k] of [[57, 6, '#999'], [54, 2, '#ddd'], [51, 1, '#aaa'],
      [46, 1, '#bbb'], [43, 2, '#ccc'], [41, 1, '#777']]) {
      g.beginPath(); g.arc(0, 0, r, 0, pi2); g.lineWidth = w; g.strokeStyle = k; g.stroke();
    }
  });
  // Verzonken plaat en greep, digitaal geperst in de lakkleur. Houd de
  // buitenrand wit zodat deze kaart de zijkant en motorkap ongemoeid laat.
  vak(768, 768, 256, () => {
    const rand = (links, rechts, boven, onder, k) => {
      g.beginPath(); g.moveTo(links, boven); g.lineTo(rechts, boven);
      g.lineTo(rechts + 10, onder - 9); g.lineTo(rechts + 6, onder);
      g.lineTo(links - 6, onder); g.lineTo(links - 10, onder - 9);
      g.closePath(); g.fillStyle = k; g.fill();
    };
    rand(69, 187, 95, 160, vert(95, 160, '#9a9a9a', '#dedede', '#e2e2e2', '#bfbfbf'));
    rand(72, 184, 99, 156, vert(99, 156, '#727272', '#bcbcbc', '#f0f0f0', '#fafafa'));
    vlak(103, 74, 50, 20, '#cecece', 6); vlak(105, 75, 46, 16, '#4b4b4b', 5);
    vlak(108, 78, 40, 9, vert(78, 87, '#a9a9a9', '#dfdfdf', '#aeaeae'), 3);
    for (const x of [37, 92, 164, 219]) { bol(x, 216, 2.8, '#969696'); bol(x, 216, 2, '#ebebeb'); }
  });
  // Fictieve combinaties met klinkers. De acht oude posities blijven gelijk.
  const platen = ['43-AOE-7', '9-IUE-42', '36-OA-UE', 'EU-53-IO', '72-UOA-3', '8-EIO-49', 'AO-EU-64', '29-IEA-8'];
  for (let i = 0; i < platen.length; i++) vak(512, 512 + 1024 * i * .0577, 1024 * .0575, () => {
    vlak(0, 0, 256, 59, '#1b2024'); vlak(5, 5, 246, 48, '#edb61b', 4);
    vlak(8, 6, 239, 2, '#fff090'); vlak(6, 6, 24, 46, '#123e89', 2);
    for (let j = 0; j < 12; j++) bol(18 + 7 * Math.cos(pi2 * j / 12), 19 + 7 * Math.sin(pi2 * j / 12), 1.25, '#ffd953');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 13px Arial,sans-serif';
    g.fillStyle = '#f1f3f7'; g.fillText('NL', 18, 40);
    g.font = '900 44px "Arial Narrow",Arial,sans-serif';
    g.fillStyle = '#ffe575'; g.fillText(platen[i], 139, 32, 209);
    g.fillStyle = '#171918'; g.fillText(platen[i], 139, 30, 209);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  const U = { lampV: { value: 0 }, lampA: { value: 0 } };
  const NAAD = `
#include <lu_gebruik>
// naden, grepen, tankklep en vouwlijnen in de lak: op elke afstand zichtbaar, zonder extra driehoeken
varying vec3 vPl,vNl,vOp;varying vec4 vNd,vMt;
float lvLijn(float d,float b,float px){return (1.-smoothstep(b,b+px*1.2,abs(d)))*clamp(b*1.6/px,.12,1.);}
float lvVak(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float lvNaad(){if(vMt.x<.5||vS.x<.5)return 0.;vec3 p=vPl;float px=max(length(fwidth(p)),1e-4),zij=smoothstep(.55,.7,abs(vNl.z)),op=smoothstep(.55,.75,vNl.y),bus=step(2.5,vMt.w),yb=vNd.w,b=.0035,n=0.,on=.285+.05*step(1.5,vMt.w),hoog=step(on,p.y)*(1.-smoothstep(yb,yb+.02,p.y)*(1.-bus));
float x0=p.x-vNd.x-(p.y-.7)*.05,x2=p.x-vNd.z-max(0.,.68-p.y)*.62*(1.-bus),x1=p.x-vNd.y;
n=max(n,zij*hoog*max(lvLijn(x0,b,px),max(lvLijn(x1,b,px),lvLijn(x2,b,px))));
n=max(n,zij*lvLijn(p.y-on,b,px)*step(vNd.z+.2,p.x)*step(p.x,vNd.x));
n=max(n,zij*lvLijn(p.y-.6,b*.8,px)*step(vMt.x-.62,abs(p.x))*.8);
n=max(n,op*step(vMt.z-.25,p.x)*max(lvLijn(abs(p.z)-vMt.y*.8,b,px)*step(p.x,vMt.x-.3),lvLijn(p.x-vMt.x+.3,b,px)*step(abs(p.z),vMt.y*.8)));
float ach=step(p.x,-vMt.x+.6)*smoothstep(.5,.7,-vNl.x);n=max(n,ach*max(lvLijn(abs(p.z)-vMt.y*.76,b,px)*step(.5,p.y),lvLijn(p.y-.5,b,px)*step(abs(p.z),vMt.y*.76)));
if(p.z>0.&&bus<.5)n=max(n,zij*lvLijn(lvVak(vec2(p.x+vMt.x*.7,p.y-yb*.82),vec2(.085,.075),.03),b*.7,px));
float yg=yb*.76+.09;for(int i=0;i<2;i++){float xg=(i==0?vNd.y:vNd.z)+.17;n=max(n,zij*.62*(1.-smoothstep(-.004,px,lvVak(vec2(p.x-xg,p.y-yg),vec2(.105,.022),.02))));}
return n;}
`;
  const haak = (m, ruit) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS;attribute vec4 iV;varying vec4 vS;varying vec4 vVuil;' + (ruit ? '' : 'attribute vec4 aN;attribute vec4 aM;varying vec3 vPl,vNl,vOp;varying vec4 vNd;varying vec4 vMt;'))
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nif(uv.x>.499&&uv.x<.751&&uv.y>.44&&uv.y<.5005)vMapUv.y-=.0577*iV.x;\n#endif')
        .replace('#include <color_vertex>', 'vColor=color;\n#ifdef USE_INSTANCING_COLOR\nvColor*=mix(vec3(1.),instanceColor,aS.x);\n#endif\nvS=aS;vVuil=vec4(position.y,iV.y*(.965+.01*iV.x),min(1.,iV.z),iV.w);' + (ruit ? '' : `\n// Vast per voertuig, onafhankelijk van de volgorde in de tekenlijst.
#ifdef USE_MAP
if(aM.x>.25 && uv.y>.5){
  float basis=floor(uv.x*4.), id=iV.x;
  #ifdef USE_INSTANCING_COLOR
    id+=floor(instanceColor.g*13.+.5)+floor(instanceColor.r*7.+.5);
  #endif
  if(uv.y>.75){
    float stijl=mod(basis+id,4.);
    if(aM.w>.62)stijl=step(2.5,mod(id,4.));
    if(aM.x>.54&&aM.y<.218)stijl=0.;
    vec2 d=uv-vec2(.125+basis*.25,.875);
    if(iV.z>=1.){
      float a=6.28318530718*fract(iV.z),s=sin(a),c=cos(a);
      d=mat2(c,s,-s,c)*d;
      vS.w=-(floor(iV.z)-1.)/15.;
    }
    vMapUv=vec2(.125+stijl*.25,.875)+d;
  }else if(basis<3.){
    float lamp=mod(basis+floor(id*.5),3.);
    vMapUv.x+=(lamp-basis)*.25;
  }
}
#endif\n` + 'vPl=position;vNl=normal;vNd=aN*4.;vMt=aM*4.;\n#ifdef USE_INSTANCING\nvOp=normalize(normalMatrix*(mat3(instanceMatrix)*vec3(0.,1.,0.)));\n#else\nvOp=normalize(normalMatrix*vec3(0.,1.,0.));\n#endif\n'));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vS;varying vec4 vVuil;uniform float lampV,lampA;' + (ruit ? '' : NAAD))
        .replace('#include <roughnessmap_fragment>', ruit?'float vuil=0.,slijt=0.,roughnessFactor=vS.y;':`float vuil=.0,slijt=.0;
float roughnessFactor=vS.y;
float nd=lvNaad();
float nabij=1.-smoothstep(7.,23.,length(vViewPosition));
float px=max(length(fwidth(vPl)),.0001);
float isLak=step(.49,vS.x),isBand=smoothstep(.90,.92,vS.y)*(1.-step(.94,vS.y));
float metaal=step(.22,vS.z);
float bumper=step(.68,vS.y)*(1.-step(.85,vS.y));
float buiten=max(max(isLak,isBand),max(metaal,bumper))*(1.-step(.2,vS.w));
if(buiten>.0){
  float basis=vVuil.y*(1.-smoothstep(.10,.64,vPl.y));
  // Het spatpatroon volgt de twee wielkasten, ook bij een bestelwagen.
  float asX=abs(abs(vPl.x)-.63*vMt.x);
  float wiel=max(isBand,1.-smoothstep(.29,.64,length(vec2(asX,vPl.y-.34))));
  float hoek=smoothstep(.79,.98,abs(vPl.x)/max(.2,vMt.x))*
             smoothstep(.71,.93,abs(vPl.z)/max(.2,vMt.y))*(1.-smoothstep(.42,.66,vPl.y));
  float rand=max(hoek,max(nd*(1.-nd)*4.,1.-smoothstep(.009,.051,abs(vPl.y-.32))));
  float randSterk=max(rand,.45*metaal);
  float gebruik=vVuil.y*mix(1.19,1.94,step(2.5,vMt.w));
  vec3 sp=luGebruik(vPl,vNl,gebruik*nabij,randSterk,wiel,px,gebruik);
  vuil=mix(.47*basis,sp.x+.08*basis,nabij)*(1.-.30*metaal);
  slijt=sp.z*max(isLak,metaal)*.58;
  vec3 modder=mix(vec3(.104,.068,.036),vec3(.247,.177,.104),smoothstep(.27,.75,vPl.y));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.248,.17),sp.y*.54);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.388,.385),slijt*.79);
  diffuseColor.rgb=mix(diffuseColor.rgb,modder,min(.85,vuil));
  roughnessFactor=mix(roughnessFactor,.88,min(.96,vuil+sp.y));
  roughnessFactor=mix(roughnessFactor,.31,slijt);
}
diffuseColor.rgb*=mix(.5,1.,smoothstep(.1,.42,vVuil.x))*(1.-.91*nd);
roughnessFactor=mix(roughnessFactor,.89,nd);`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=max(material.specularColor,vec3(vS.x*.114*(1.-vuil)));')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vS.z,.84,slijt)*(1.-clamp(vuil,0.,1.));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vVuil.z*diffuseColor.rgb*(vS.w>.75?vec3(4.,.43,.25)*(lampA+3.1*vVuil.w):vS.w>.25?vec3(7.5,7.8,8.)*lampV:vec3(0.));')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined(USE_ENVMAP)&&defined(RE_IndirectDiffuse)\niblIrradiance*=.35;\n#endif');
      if (!ruit) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
if(vS.w<0.){
  float stijl=floor(vMapUv.x*4.);
  vec2 hart=vec2(.125+stijl*.25,.875);
  float rij=stijl<.5?125.:150.+27.*stijl;
  vec2 strip=vec2(774.,512.-rij)/1024.;
  strip.x+=.9*length(vMapUv-hart);
  diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,strip).rgb,-vS.w);
}
#endif
`);
      if (!ruit) s.fragmentShader = s.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vMt.x>.5&&vS.x>.5){float zk=smoothstep(.45,.75,abs(vNl.z)),yk=vNd.w*.83-.02*vPl.x,t=vPl.y-yk,a=t>0.?.2*exp(-t*16.):-.2*exp(t*13.),g=vPl.y-.41;a+=.24*exp(-g*g*260.)-.12*exp(-(g-.09)*(g-.09)*300.);float kp=smoothstep(.6,.85,vNl.y)*step(vMt.z-.15,vPl.x);normal=normalize(normal+vOp*a*zk+vec3(1.,0.,0.)*0.);float vz=abs(vPl.z)-vMt.y*(.46+.1*(vPl.x-vMt.z));normal=normalize(normal-vOp*kp*.0+kp*.13*exp(-vz*vz*380.)*sign(vz)*normalize(cross(vOp,normal+vec3(1e-3))));}');
      if (ruit) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fr=.04+.96*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);diffuseColor.a=mix(.7,1.,max(fr,smoothstep('+(mobiel?'14.,21.':'26.,39.')+',length(vViewPosition))));\n#include <opaque_fragment>').replace('#include <premultiplied_alpha_fragment>', '');
    }; m.customProgramCacheKey = () => 'leven' + (ruit ? (mobiel ? 'glasK2' : 'glasG2') : 'wiel3'); return m; };
  const lak = haak(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .2, metalness: 0, envMapIntensity: 1 }));
  const ruit = haak(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .04, metalness: 0, envMapIntensity: 1.15, transparent: true, premultipliedAlpha: true, depthWrite: false }), true);
  return { tex, lak, ruit, U };
};
// Overige voertuigen, fietsen, dieren en mensen op afstand: allemaal zelf gevormd, zonder merk.
const LEVEN_VORM = (() => {
  const { Net, TYPE, CEL, KL, SS } = LEVEN_AUTO, pi = Math.PI;
  Object.assign(KL, { oranje:[.93,.28,.012], bandstreep:[.37,.38,.35], spaak:[.24,.25,.27], hout: [.2, .13, .08], zeil: [.09, .11, .13], alu: [.42, .43, .44], huid: [.42, .25, .17], jas: [1, 1, 1], broek: [.03, .04, .07], schoen: [.02, .02, .02], haar: [.05, .035, .025], vacht: [1, 1, 1], borst: [.55, .52, .48], oog: [.35, .32, .05], meeuw: [.78, .78, .76], rug: [.33, .36, .4], punt: [.02, .02, .025], snavel: [.6, .36, .05], kraai: [.014, .014, .018], rood: [.32, .02, .02] });
  Object.assign(SS, { oranje:[0,.29,0,0], bandstreep:[0,.55,0,0], spaak:[0,.34,.62,0], hout: [0, .8, 0, 0], zeil: [0, .55, 0, 0], alu: [0, .4, .5, 0], huid: [0, .7, 0, 0], jas: [1, .85, 0, 0], broek: [0, .9, 0, 0], schoen: [0, .7, 0, 0], haar: [0, .8, 0, 0], vacht: [1, .95, 0, 0], borst: [0, .95, 0, 0], oog: [0, .2, 0, 0], meeuw: [0, .9, 0, 0], rug: [0, .9, 0, 0], punt: [0, .9, 0, 0], snavel: [0, .6, 0, 0], kraai: [0, .55, 0, 0], rood: [0, .4, 0, 1] });
  // buis langs punten
  Net.prototype.buis = function (P, r, n, so) { // het dwarsvlak draait mee zonder te torderen
    const R = i => Array.isArray(r) ? r[i] : r, nrm = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, kr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let s = null;
    const ringen = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (!s) s = nrm(kr(d, Math.abs(d[1]) > .92 ? [1, 0, 0] : [0, 1, 0])); else { const k = s[0] * d[0] + s[1] * d[1] + s[2] * d[2]; s = nrm([s[0] - d[0] * k, s[1] - d[1] * k, s[2] - d[2] * k]); } const t = kr(s, d); return Array.from({ length: n }, (_, k) => { const h = k / n * 2 * pi, c = Math.cos(h) * R(i), q = Math.sin(h) * R(i); return [p[0] + s[0] * c + t[0] * q, p[1] + s[1] * c + t[1] * q, p[2] + s[2] * c + t[2] * q]; }); });
    for (let i = 1; i < P.length; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n; this.vier(ringen[i - 1][k], ringen[i - 1][m], ringen[i][m], ringen[i][k], so); } };
  Net.prototype.wiel = function (x, y, z, r, w, n, velg = 0) { const c = CEL.velg(velg), uc = [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]; for (let i = 0; i < n; i++) { const a = i / n * 2 * pi, b = (i + 1) / n * 2 * pi, p = (h, q, d) => [x + Math.cos(h) * r * q, y + Math.sin(h) * r * q, z + d]; for (const s of [1, -1]) { const u = h => [uc[0] + Math.cos(h) * .115, uc[1] + Math.sin(h) * .115], m = [x, y, z + s * w * .4]; s > 0 ? this.drie(m, p(a, .66, w * .45), p(b, .66, w * .45), 'velg', uc, u(a), u(b)) : this.drie(m, p(b, .66, -w * .45), p(a, .66, -w * .45), 'velg', uc, u(b), u(a)); const q = [p(a, .66, s * w * .45), p(b, .66, s * w * .45), p(b, .97, s * w * .5), p(a, .97, s * w * .5)]; s > 0 ? this.vier(q[3], q[2], q[1], q[0], 'band') : this.vier(q[0], q[1], q[2], q[3], 'band'); } this.vier(p(a, .97, w * .5), p(a, .97, -w * .5), p(b, .97, -w * .5), p(b, .97, w * .5), 'band'); } };
  // omtrek in x-y over de breedte getrokken, met afgeronde lange randen; vlak(i, z) geeft de soort
  Net.prototype.romp = function (pr, hw, rond, soort) { const n = pr.length, cx = pr.reduce((s, p) => s + p[0], 0) / n, cy = pr.reduce((s, p) => s + p[1], 0) / n, naar = (p, d) => { const l = Math.hypot(p[0] - cx, p[1] - cy) || 1; return [p[0] - (p[0] - cx) / l * d, p[1] - (p[1] - cy) / l * d]; }, Z = [[0, 0], [hw - rond, 0], [hw - rond * .3, rond * .3], [hw, rond]]; for (let i = 0; i < n; i++) { const a = pr[i], b = pr[(i + 1) % n]; for (let k = 0; k < Z.length - 1; k++) { const p = (q, z) => { const e = naar(q, z[1]); return [e[0], e[1], z[0]]; }; this.twee(p(a, Z[k]), p(b, Z[k]), p(b, Z[k + 1]), p(a, Z[k + 1]), soort(i, k)); } const q = Z[Z.length - 1], A = naar(a, q[1]), B = naar(b, q[1]); this.twee([A[0], A[1], hw], [B[0], B[1], hw], [cx, cy, hw], [cx, cy, hw], soort(i, 9)); } };
  const hoekrond = (x0, x1, y0, y1, r, k = 3) => { const P = [], c = (x, y, a, q) => { for (let i = 0; i <= k; i++) { const h = a + i / k * pi / 2; P.push([x + Math.cos(h) * q, y + Math.sin(h) * q]); } }; const [r0, r1, r2, r3] = Array.isArray(r) ? r : [r, r, r, r]; c(x1 - r0, y1 - r0, 0, r0); c(x0 + r1, y1 - r1, pi / 2, r1); c(x0 + r2, y0 + r2, pi, r2); c(x1 - r3, y0 + r3, 3 * pi / 2, r3); return P; }; // linksom, rechtsboven eerst

  const EXTRA = {
    caravan: { L: 6.2, W: 2.2, H: 2.58, maak(N) { const x0 = -3.1, x1 = 1.95; N.romp(hoekrond(x0, x1, .42, 2.52, [.75, .45, .12, .2], 5), 1.1, .07, () => 'lak'); const r = (a, b, c, d) => { N.twee([a, c, 1.106], [b, c, 1.106], [b, d, 1.106], [a, d, 1.106], 'zwart'); N.twee([a + .03, c + .03, 1.112], [b - .03, c + .03, 1.112], [b - .03, d - .03, 1.112], [a + .03, d - .03, 1.112], 'ruit'); }; r(-2.7, -1.75, 1.3, 1.85); r(-1.3, -.55, 1.3, 1.85); r(.75, 1.5, 1.3, 1.85); N.twee([x0 + .1, .95, 1.104], [x1 - .1, .95, 1.104], [x1 - .1, 1.05, 1.104], [x0 + .1, 1.05, 1.104], 'rug'); N.twee([-.25, .5, 1.104], [.45, .5, 1.104], [.45, 2.2, 1.104], [-.25, 2.2, 1.104], 'naad'); N.twee([-.235, .515, 1.108], [.435, .515, 1.108], [.435, 2.185, 1.108], [-.235, 2.185, 1.108], 'lak');
      N.twee([x1 + .012, 1.25, 0], [x1 + .012, 1.25, .85], [x1 - .1, 1.85, .85], [x1 - .1, 1.85, 0], 'ruit'); N.twee([x0 - .01, 1.35, .75], [x0 - .01, 1.35, 0], [x0 + .02, 1.95, 0], [x0 + .02, 1.95, .75], 'ruit'); N.twee([x0 - .012, .62, 1.0], [x0 - .012, .62, .7], [x0 - .012, .8, .7], [x0 - .012, .8, 1.0], 'rood'); for (const s of [-1, 1]) N.wiel(-.75, .32, s * .97, .32, .19, 16); N.twee([-1.15, .44, 1.115], [-.35, .44, 1.115], [-.45, .7, 1.115], [-1.05, .7, 1.115], 'zwart'); for (const s of [-1, 1]) N.buis([[1.9, .42, s * .6], [3.05, .44, .0]], .035, 5, 'alu'); N.buis([[2.75, .05, .0], [2.75, .95, .0]], .028, 5, 'alu'); N.doos(1.98, 2.5, .5, .98, -.55, .55, 'lak'); N.bol(3.06, .47, 0, .07, .05, .05, 'zwart', 6, 4); } },
    camper: { L: 6.6, W: 2.25, H: 2.85, maak(N) { N.romp(hoekrond(-3.3, 1.5, .5, 2.85, [.4, .15, .1, .1], 3), 1.12, .05, () => 'lak'); N.romp([[3.2, .5], [3.25, .95], [2.75, 1.22], [1.95, 2.15], [1.5, 2.3], [1.4, .4]].slice(0), 1.0, .1, i => i === 2 ? 'ruit' : 'lak'); N.romp(hoekrond(1.2, 2.35, 2.05, 2.85, [.35, .05, .05, .15], 3), 1.1, .08, () => 'lak'); for (const [a, b, c, d] of [[-2.8, -1.9, 1.5, 2.05], [-.6, .3, 1.5, 2.05]]) N.twee([a, c, 1.126], [b, c, 1.126], [b, d, 1.126], [a, d, 1.126], 'ruit'); N.twee([1.5, 1.28, 1.006], [2.45, 1.28, 1.006], [1.95, 1.95, 1.006], [1.5, 1.95, 1.006], 'ruit'); N.twee([-3.2, .8, 1.125], [1.4, .8, 1.125], [1.4, .95, 1.125], [-3.2, .95, 1.125], 'rug'); for (const x of [2.45, -1.75]) for (const s of [-1, 1]) N.wiel(x, .34, s * .92, .34, .21, 16); N.twee([3.24, .72, .95], [3.24, .72, .55], [3.27, .92, .55], [3.24, .92, .95], 'kop', CEL.kop(1)); N.twee([-3.31, .7, 1.0], [-3.31, .7, .75], [-3.31, 1.1, .75], [-3.31, 1.1, 1.0], 'rood'); N.doos(-3.25, 3.0, .32, .5, -.85, .85, 'zwart'); } },
    aanhanger: { L: 3.6, W: 1.6, H: .95, maak(N) { const x0 = -1.8, x1 = .7, z = .62; N.doos(x0, x1, .5, .56, -z, z, 'zwart'); for (const s of [-1, 1]) { N.doos(x0, x1, .56, .92, s > 0 ? z - .03 : -z, s > 0 ? z : -z + .03, 'alu'); N.wiel(-.6, .29, s * .73, .29, .15, 14); N.doos(-.95, -.25, .56, .6, s > 0 ? z : -z - .22, s > 0 ? z + .22 : -z, 'zwart'); N.buis([[.7, .5, s * .45], [1.78, .5, 0]], .03, 5, 'alu'); } N.doos(x0, x0 + .03, .56, .92, -z, z, 'alu'); N.doos(x1 - .03, x1, .56, .92, -z, z, 'alu'); N.doos(x0 + .03, x1 - .03, .6, .62, -z + .03, z - .03, 'hout'); N.buis([[1.5, .04, .0], [1.5, .75, .0]], .025, 5, 'alu'); for (const s of [-1, 1]) N.doos(x0 - .02, x0, .44, .53, s * .5 - .1, s * .5 + .1, 'rood'); } },
    kast: { L: 4.2, W: 1.8, H: 2.1, maak(N) { N.romp(hoekrond(-2.1, 1.1, .5, 2.1, [.12, .06, .04, .04], 2), .8, .04, () => 'lak'); for (const s of [-1, 1]) { N.wiel(-.6, .3, s * .84, .3, .16, 14); N.doos(-.98, -.22, .6, .64, s > 0 ? .8 : -1.0, s > 0 ? 1.0 : -.8, 'zwart'); N.buis([[1.1, .5, s * .5], [2.05, .5, 0]], .03, 5, 'alu'); } N.twee([-2.105, .6, .0], [-2.105, .6, -.012], [-2.105, 2.0, -.012], [-2.105, 2.0, 0], 'naad'); N.buis([[1.75, .04, 0], [1.75, .8, 0]], .025, 5, 'alu'); for (const s of [-1, 1]) N.doos(-2.12, -2.1, .55, .68, s * .65 - .1, s * .65 + .1, 'rood'); } },
    vrachtwagen: { L: 7.4, W: 2.4, H: 3.3, maak(N) { N.romp(hoekrond(-3.7, 1.75, .95, 3.3, .04, 1), 1.2, .03, () => 'lak'); N.romp([[3.6, .55], [3.68, 1.25], [3.35, 2.45], [3.0, 2.7], [2.0, 2.75], [1.85, .5]], 1.12, .1, i => i === 1 ? 'ruit' : 'lak'); N.twee([2.45, 1.45, 1.126], [3.4, 1.45, 1.126], [3.15, 2.25, 1.126], [2.45, 2.25, 1.126], 'ruit'); N.doos(-3.6, 3.4, .62, .95, -.45, .45, 'zwart'); N.doos(-.6, 1.0, .5, .95, .55, 1.1, 'kunst', 1); for (const x of [2.75, -2.2]) for (const s of [-1, 1]) N.wiel(x, .42, s * 1.0, .42, .26, 16); N.twee([3.63, .75, 1.0], [3.63, .75, .6], [3.67, 1.0, .6], [3.67, 1.0, 1.0], 'kop', CEL.kop(1)); N.twee([3.61, .56, .55], [3.61, .56, 0], [3.67, 1.05, 0], [3.67, 1.05, .55], 'kunst'); N.doos(-3.72, -3.68, .7, .9, .65, 1.1, 'rood', 1); for (const s of [-1, 1]) N.doos(3.2, 3.32, 1.6, 2.15, s * 1.3 - .07, s * 1.3 + .07, 'zwart'); } },
    oplegger: { L: 15.6, W: 2.5, H: 3.9, maak(N) { N.romp(hoekrond(-7.8, 5.6, 1.15, 3.9, .04, 1), 1.25, .03, () => 'wit'); N.romp([[7.65, .5], [7.72, 1.6], [7.5, 2.9], [7.1, 3.5], [5.9, 3.6], [5.75, .5]], 1.18, .1, i => i === 1 ? 'ruit' : 'lak'); N.twee([6.35, 1.75, 1.186], [7.45, 1.75, 1.186], [7.25, 2.65, 1.186], [6.35, 2.65, 1.186], 'ruit'); N.doos(-7.7, 7.3, .75, 1.15, -.5, .5, 'zwart'); for (const x of [6.85, 3.3, -3.9, -5.2, -6.5]) for (const s of [-1, 1]) N.wiel(x, .5, s * 1.03, .5, .3, 14); N.twee([7.68, .8, 1.05], [7.68, .8, .6], [7.7, 1.05, .6], [7.7, 1.05, 1.05], 'kop', CEL.kop(1)); N.doos(-7.82, -7.78, .85, 1.1, .6, 1.15, 'rood', 1); N.doos(-2.8, 2.4, .55, 1.1, 1.1, 1.14, 'alu', 1); } } };
  // NEP-BEGIN (komt uit src/nep_vorm.py, daar aanpassen): container, bak, boten, oplegger zonder trekker
  { const Z = (N, a, b, c, d, so) => { N.vier(a, b, c, d, so); N.vier(d, c, b, a, so); }; // vlak van twee kanten te zien
    const golf = (N, n, p) => { for (let i = 0; i < n; i++) for (const [a, d, b, e] of [[0, 0, .28, 0], [.28, 0, .45, 1], [.45, 1, .83, 1], [.83, 1, 1, 0]]) p((i + a) / n, d, (i + b) / n, e); };
    // romp in dwarsdoorsneden: [x, halve breedte boord, boordhoogte, halve breedte kim, kimhoogte, kielhoogte]
    const VAK = [[-2.8, .9, 1.2, .8, .74, .6], [-1.6, 1, 1.2, .87, .71, .54], [-.2, 1.02, 1.24, .85, .72, .54], [.9, .86, 1.32, .6, .82, .62], [1.55, .5, 1.4, .27, 1, .82], [1.95, .05, 1.46, .02, 1.26, 1.2]];
    const romp = (N, V, so) => { for (let i = 1; i < V.length; i++) { const a = V[i - 1], b = V[i]; for (const s of [-1, 1]) { Z(N, [a[0], a[5], 0], [b[0], b[5], 0], [b[0], b[4], s * b[3]], [a[0], a[4], s * a[3]], so); Z(N, [a[0], a[4], s * a[3]], [b[0], b[4], s * b[3]], [b[0], b[2], s * b[1]], [a[0], a[2], s * a[1]], so); } } const q = V[0]; for (const s of [-1, 1]) { Z(N, [q[0], q[5], 0], [q[0], q[4], s * q[3]], [q[0], q[2], s * q[1]], [q[0], q[2], 0], so); } };
    const trailer = N => { for (const s of [-1, 1]) { N.doos(-2.5, 1.0, .4, .5, s * .5 - .04, s * .5 + .04, 'alu'); N.buis([[1, .45, s * .5], [2.72, .45, 0]], .04, 5, 'alu'); N.wiel(-.8, .3, s * .93, .3, .17, 14); N.doos(-1.16, -.44, .62, .65, s > 0 ? .82 : -1.02, s > 0 ? 1.02 : -.82, 'kunst'); for (const x of [-2.3, .4]) N.buis([[x, .45, s * .5], [x, .76, s * .62]], .03, 4, 'alu'); N.doos(-2.6, -2.55, .42, .54, s * .75 - .12, s * .75 + .12, 'rood'); } N.doos(-.86, -.74, .27, .35, -.9, .9, 'alu'); N.doos(-2.58, -2.5, .42, .5, -.9, .9, 'alu'); N.buis([[2.35, .04, 0], [2.35, .8, 0]], .025, 5, 'alu'); N.buis([[1.95, .45, 0], [1.98, 1.2, 0]], .035, 4, 'alu'); N.bol(2.74, .46, 0, .07, .05, .05, 'zwart', 6, 4); };
    // open binnenkant: boordrand, vloer, bankjes en een dicht voordek
    const open = (N, V, kleur, vl) => { const n = V.length, vb = q => Math.min(q[1] * .74, q[3] * .9); for (let i = 1; i < n; i++) { const a = V[i - 1], b = V[i], dek = i > n - 3; for (const s of [-1, 1]) { const p = (q, f, y) => [q[0], y, s * q[1] * f]; if (dek) Z(N, [a[0], a[2] + .02, 0], p(a, 1, a[2]), p(b, 1, b[2]), [b[0], b[2] + .02, 0], kleur); else { Z(N, p(a, 1, a[2]), p(b, 1, b[2]), p(b, .86, b[2] + .01), p(a, .86, a[2] + .01), kleur); Z(N, p(a, .86, a[2] + .01), p(b, .86, b[2] + .01), [b[0], vl, s * vb(b)], [a[0], vl, s * vb(a)], 'meeuw'); Z(N, [a[0], vl, 0], [b[0], vl, 0], [b[0], vl, s * vb(b)], [a[0], vl, s * vb(a)], 'rug'); } } } const d = V[n - 3]; Z(N, [d[0], vl, -vb(d)], [d[0], vl, vb(d)], [d[0], d[2] + .01, d[1] * .92], [d[0], d[2] + .01, -d[1] * .92], 'meeuw'); };
    // gesloten bakken: aluminium hoekprofielen, plaatnaden, dubbele achterdeuren met rubber, scharnieren, stangen en sloten (achterkant op x = x0)
    const hoeken = (N, x0, x1, y0, y1, w, p) => { for (const s of [-1, 1]) { const a = s > 0 ? w - p : -w - .012, b = s > 0 ? w + .012 : -w + p; for (const y of [y0 - .012, y1 - p]) { N.doos(x0 - .012, x1 + .012, y, y + p + .012, a, b, 'alu'); } for (const x of [x0 - .012, x1 - p]) N.doos(x, x + p + .012, y0 + p, y1 - p, a, b, 'alu'); } for (const x of [x0 - .012, x1 - p]) for (const y of [y0 - .012, y1 - p]) N.doos(x, x + p + .012, y, y + p + .012, -w + p, w - p, 'alu'); };
    const naden = (N, x0, x1, y0, y1, w, s, n) => { for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; N.doos(x - .018, x + .018, y0, y1, s > 0 ? w : -w - .007, s > 0 ? w + .007 : -w, 'alu'); N.doos(x - .022, x - .018, y0, y1, s > 0 ? w : -w - .005, s > 0 ? w + .005 : -w, 'naad'); } };
    const deuren = (N, x0, y0, y1, w, n) => { const x = x0 - .012, h = y1 - y0; N.doos(x - .006, x, y0, y1, -w, w, 'lak'); const lijn = (a, b, c, d) => N.doos(x - .012, x - .004, a, b, c, d, 'naad'); lijn(y0, y1, -.008, .008); for (const s of [-1, 1]) { lijn(y0, y1, s * w - .008, s * w + .008); N.buis([[x - .035, y0 + .01, s * .2], [x - .035, y1 - .01, s * .2]], .015, 6, 'alu'); for (const y of [y0 + .03, y0 + h * .3, y0 + h * .66, y1 - .08]) N.doos(x - .052, x - .01, y, y + .05, s * .2 - .035, s * .2 + .035, 'alu'); const z = [s * .2, s * .52]; N.doos(x - .06, x - .045, y0 + h * .42, y0 + h * .42 + .035, Math.min(...z), Math.max(...z), 'alu'); N.doos(x - .05, x - .01, y0 + h * .42 - .03, y0 + h * .42 + .065, s * .5 - .03, s * .5 + .03, 'zwart'); for (let i = 0; i < n; i++) { const y = y0 + h * (.08 + .84 * i / (n - 1)); N.doos(x - .03, x - .004, y - .035, y + .035, s * (w - .1) - .11, s * (w - .1) + .11, 'alu'); } } lijn(y0 - .008, y0 + .008, -w, w); lijn(y1 - .008, y1 + .008, -w, w); };
    Object.assign(EXTRA, {
      container: { L: 6.06, W: 2.44, H: 2.6, maak(N) { const a = 3.03, w = 1.22, h = 2.6; for (const s of [-1, 1]) golf(N, 20, (u, d, v, e) => { const x = q => -a + .14 + (2 * a - .28) * q, z = q => s * (w - .015 - .04 * q); Z(N, [x(u), .16, z(d)], [x(v), .16, z(e)], [x(v), h - .1, z(e)], [x(u), h - .1, z(d)], 'jas'); }); golf(N, 8, (u, d, v, e) => { const z = q => -w + .14 + (2 * w - .28) * q, x = q => a - .015 - .04 * q; Z(N, [x(d), .16, z(u)], [x(e), .16, z(v)], [x(e), h - .1, z(v)], [x(d), h - .1, z(u)], 'jas'); });
        for (const x of [-a, a - .15]) for (const z of [-w, w - .15]) N.doos(x, x + .15, 0, h, z, z + .15, 'jas'); for (const [y0, y1] of [[.03, .17], [h - .11, h - .01]]) { for (const z of [-w, w - .06]) N.doos(-a + .1, a - .1, y0, y1, z, z + .06, 'jas'); for (const x of [-a, a - .06]) N.doos(x, x + .06, y0, y1, -w + .1, w - .1, 'jas'); } Z(N, [-a + .03, h - .04, -w + .03], [a - .03, h - .04, -w + .03], [a - .03, h - .04, w - .03], [-a + .03, h - .04, w - .03], 'jas'); for (let i = 1; i < 14; i++) { const x = -a + 2 * a * i / 14; N.doos(x - .07, x + .07, h - .045, h - .025, -w + .1, w - .1, 'jas'); }
        Z(N, [-a + .03, .16, -w + .1], [-a + .03, .16, w - .1], [-a + .03, h - .1, w - .1], [-a + .03, h - .1, -w + .1], 'jas'); N.doos(-a + .015, -a + .03, .16, h - .1, -.012, .012, 'naad'); for (const z of [-.85, -.32, .32, .85]) { N.buis([[-a, .1, z], [-a, h - .05, z]], .02, 5, 'alu'); N.doos(-a - .02, -a + .01, 1.05, 1.1, z - (z > 0 ? .3 : 0), z + (z > 0 ? 0 : .3), 'alu'); } } },
      bak: { L: 6, W: 2.5, H: 2, maak(N) { const a = 3, w = 1.25, h = 2, t = .07; for (const s of [-1, 1]) { N.doos(-a, a, .14, h - .02, s > 0 ? w - t - .06 : -w + .06, s > 0 ? w - .06 : -w + t + .06, 'jas'); N.doos(-a, a, h - .14, h, s > 0 ? w - .16 : -w, s > 0 ? w : -w + .16, 'jas'); N.doos(-a, a, .1, .24, s > 0 ? w - .1 : -w, s > 0 ? w : -w + .1, 'jas'); for (let i = 0; i <= 8; i++) { const x = -a + .05 + (2 * a - .16) * i / 8; N.doos(x, x + .07, .2, h - .1, s > 0 ? w - .08 : -w, s > 0 ? w : -w + .08, 'jas'); } N.doos(-a + .3, a - .3, 0, .14, s * .5 - .06, s * .5 + .06, 'zwart'); }
        for (const x of [-a, a - t]) { N.doos(x, x + t, .14, h - .02, -w + .06, w - .06, 'jas'); N.doos(x - .02, x + t + .02, h - .14, h, -w, w, 'jas'); } for (const z of [-.75, 0, .75]) for (const x of [-a - .04, a]) N.doos(x, x + .04, .2, h - .1, z - .04, z + .04, 'jas'); Z(N, [-a, .16, -w + .1], [a, .16, -w + .1], [a, .16, w - .1], [-a, .16, w - .1], 'zwart');
        const rf = (i, j, k) => { const s = Math.sin(i * 12.9898 + j * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); }, NX = 20, NZ = 8, p = (i, j) => { const ri = i > 0 && i < NX, rj = j > 0 && j < NZ; return [-a + t + (2 * a - 2 * t) * (i + (ri ? (rf(i, j, 1) - .5) * .9 : 0)) / NX, ri && rj ? 1.05 + .5 * rf(i, j, 2) + .16 * Math.sin(i * .7) : 1.0 + .2 * rf(i, j, 3), -w + .13 + (2 * w - .26) * (j + (rj ? (rf(i, j, 4) - .5) * .9 : 0)) / NZ]; };
        for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const q = rf(i, j, 5), so = q < .45 ? 'stof' : q < .7 ? 'kunst' : q < .9 ? 'hout' : 'alu', [A, B, C, D] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]; Z(N, A, B, C, C, so); Z(N, A, C, D, D, rf(i, j, 6) < .5 ? so : 'stof'); } } },
      boot: { L: 5.6, W: 2.05, H: 1.76, maak(N) { romp(N, VAK, 'meeuw'); trailer(N); const top = [1.46, 1.68, 1.76, 1.7, 1.58, 1.49]; for (let i = 1; i < VAK.length; i++) { const a = VAK[i - 1], b = VAK[i], A = top[i - 1], B = top[i]; for (const s of [-1, 1]) { const o = (q, y) => [q[0], y, s * (q[1] + .025)], m = (q, t) => [q[0], q[2] + (t - q[2]) * .78, s * q[1] * .55]; Z(N, o(a, a[2] - .16), o(b, b[2] - .16), o(b, b[2] + .02), o(a, a[2] + .02), 'jas'); Z(N, o(a, a[2] + .02), o(b, b[2] + .02), m(b, B), m(a, A), 'jas'); Z(N, m(a, A), m(b, B), [b[0], B, 0], [a[0], A, 0], 'jas'); } } const q = VAK[0]; for (const s of [-1, 1]) { const x = q[0] - .01; Z(N, [x, q[2] - .16, 0], [x, q[2] - .16, s * (q[1] + .025)], [x, q[2] + .02, s * (q[1] + .025)], [x, q[2] + .02, 0], 'jas'); Z(N, [x, q[2] + .02, 0], [x, q[2] + .02, s * (q[1] + .025)], [x, q[2] + (top[0] - q[2]) * .78, s * q[1] * .55], [x, top[0], 0], 'jas'); } for (const x of [-1.6, -.2, .9]) { const v = VAK.find(k => k[0] === x); for (const s of [-1, 1]) N.buis([[x + .3, v[2] - .1, s * (v[1] + .03)], [x + .3, .52, s * .56]], .008, 3, 'zwart'); } } },
      trailerboot: { L: 5.6, W: 2.05, H: 1.76, maak(N) { romp(N, VAK, 'jas'); trailer(N); open(N, VAK, 'jas', .84); for (const x of [-2.35, -1.1]) N.doos(x, x + .38, 1.02, 1.08, -.8, .8, 'hout'); N.doos(-.25, .2, .84, 1.34, .15, .72, 'meeuw'); Z(N, [.05, 1.34, .1], [.05, 1.34, .78], [-.12, 1.7, .74], [-.12, 1.7, .14], 'ruit'); N.doos(-3.02, -2.8, 1.05, 1.62, -.17, .17, 'zwart'); N.buis([[-2.92, 1.1, 0], [-2.98, .62, 0]], .06, 5, 'zwart'); } },
      sloep: { L: 7.6, W: 3, H: 1.5, maak(N) { const V = [[-3.75, 1.05, 1.2, .85, .35, .06], [-1.8, 1.42, 1.16, 1.12, .28, 0], [.2, 1.48, 1.2, 1.1, .3, 0], [2.2, 1.1, 1.3, .7, .45, .06], [3.2, .55, 1.42, .3, .7, .35], [3.78, .05, 1.5, .03, 1.05, .9]]; romp(N, V, 'jas'); open(N, V, 'jas', .42); for (const [x, b] of [[-3, .95], [-.9, 1.1], [1.1, .9]]) N.doos(x, x + .5, .86, .94, -b, b, 'hout'); } },
      trailer: { L: 13.6, W: 2.55, H: 4, maak(N) { N.doos(-6.8, 6.8, 1.15, 4, -1.255, 1.255, 'lak'); for (const s of [-1, 1]) { for (const y of [1.13, 3.93]) N.doos(-6.81, 6.81, y, y + .08, s > 0 ? 1.255 : -1.275, s > 0 ? 1.275 : -1.255, 'alu'); for (const x of [-6.81, 6.75]) N.doos(x, x + .06, 1.15, 4, s > 0 ? 1.255 : -1.275, s > 0 ? 1.275 : -1.255, 'alu'); } N.doos(-6.7, 6.6, .82, 1.15, -.5, .5, 'zwart'); for (const x of [-3.2, -4.5, -5.8]) for (const s of [-1, 1]) N.wiel(x, .5, s * 1.05, .5, .3, 14); for (const s of [-1, 1]) { N.doos(3.9, 4.05, .06, 1.15, s * .75 - .07, s * .75 + .07, 'alu'); N.doos(3.8, 4.15, 0, .06, s * .75 - .14, s * .75 + .14, 'alu'); N.doos(-2.3, 3.4, .55, .95, s > 0 ? 1.15 : -1.19, s > 0 ? 1.19 : -1.15, 'alu', 1); N.doos(-6.84, -6.78, .85, 1.08, s * .9 - .2, s * .9 + .2, 'rood'); naden(N, -6.8, 6.8, 1.24, 3.9, 1.255, s, 10); } deuren(N, -6.81, 1.2, 3.95, 1.2, 4); } },
      koffer: { L: 4.66, W: 1.92, H: 2.2, maak(N) { const x0 = -2.33, x1 = 1.12, y0 = .48, y1 = 2.2, w = .8; N.doos(x0, x1, y0, y1, -w, w, 'lak'); hoeken(N, x0, x1, y0, y1, w, .045); for (const s of [-1, 1]) { naden(N, x0, x1, y0 + .06, y1 - .06, w, s, 3); N.doos(x0 + .1, x1, .37, .48, s * .55 - .04, s * .55 + .04, 'zwart'); N.buis([[1, .43, s * .55], [2.2, .43, 0]], .035, 5, 'alu');
        for (const x of [-.24, -.94]) N.wiel(x, .29, s * .87, .29, .16, 14); const a = s > 0 ? w : -.96, b = s > 0 ? .96 : -w; N.doos(-1.24, .06, .61, .65, a, b, 'kunst'); Z(N, [.06, .65, a], [.06, .65, b], [.22, .4, b], [.22, .4, a], 'kunst'); Z(N, [-1.24, .65, a], [-1.24, .65, b], [-1.4, .4, b], [-1.4, .4, a], 'kunst'); N.doos(x0 - .045, x0 - .025, .375, .455, s * .62 - .12, s * .62 + .12, 'rood'); N.doos(.75, .83, y0 + .02, y0 + .05, s > 0 ? w : -w - .02, s > 0 ? w + .02 : -w, 'rood'); }
        for (const x of [-.24, -.94]) N.doos(x - .04, x + .04, .25, .33, -.8, .8, 'zwart'); N.doos(x0 - .03, x0 + .06, .35, .47, -w, w, 'zwart'); N.doos(x0 - .045, x0 - .03, .36, .46, -.26, .26, 'meeuw'); deuren(N, x0, y0 + .05, y1 - .05, w - .05, 3); N.doos(x1, x1 + .014, y0 + .04, y0 + .42, -w + .06, w - .06, 'alu'); for (let i = 1; i < 6; i++) { const x = x0 + (x1 - x0) * i / 6; N.doos(x - .02, x + .02, y1, y1 + .012, -w + .05, w - .05, 'lak'); }
        N.doos(2.08, 2.33, .4, .48, -.05, .05, 'zwart'); N.buis([[1.7, .14, .13], [1.7, .95, .13]], .028, 6, 'alu'); N.wiel(1.7, .1, .13, .1, .05, 10); N.doos(1.7, 1.88, .93, .955, .115, .145, 'zwart'); } },
      wagen: { L: 9.4, W: 2.55, H: 3.8, maak(N) { const x0 = -4.7, x1 = 2.6, y0 = 1.1, y1 = 3.8, w = 1.25; N.doos(x0, x1, y0, y1, -w, w, 'lak'); hoeken(N, x0, x1, y0, y1, w, .07); for (const s of [-1, 1]) { naden(N, x0, x1, y0 + .1, y1 - .1, w, s, 6); N.doos(x0 + .1, x1 - .1, .85, 1.1, s * .5 - .06, s * .5 + .06, 'zwart'); N.buis([[1.7, .72, s * .5], [4.55, .62, 0]], .05, 6, 'zwart'); for (const x of [-3.3, 1.3]) { N.wiel(x, .48, s * 1.06, .48, .3, 16); N.doos(x - .56, x + .56, 1, 1.04, s > 0 ? .9 : -1.24, s > 0 ? 1.24 : -.9, 'kunst'); for (const d of [-1, 1]) Z(N, [x + d * .56, 1.04, s * .9], [x + d * .56, 1.04, s * 1.24], [x + d * .62, .6, s * 1.24], [x + d * .62, .6, s * .9], 'kunst'); }
        for (const y of [.5, .78]) N.doos(-2.5, .5, y, y + .1, s > 0 ? 1.19 : -1.23, s > 0 ? 1.23 : -1.19, 'alu'); for (const x of [-2.2, .2]) N.doos(x - .03, x + .03, .5, 1.1, s > 0 ? 1.15 : -1.19, s > 0 ? 1.19 : -1.15, 'zwart'); N.doos(x0 - .05, x0 - .02, .66, .8, s * .92 - .2, s * .92 + .2, 'rood'); } for (const x of [-3.3, 1.3]) N.doos(x - .07, x + .07, .4, .54, -1, 1, 'zwart'); N.doos(.75, 1.85, .72, .85, -.55, .55, 'zwart'); N.doos(x0 - .02, x0 + .1, .62, .84, -1.2, 1.2, 'zwart'); N.doos(x0 - .035, x0 - .02, .67, .79, -.28, .28, 'meeuw'); deuren(N, x0, y0 + .06, y1 - .06, w - .06, 4); N.doos(4.4, 4.7, .57, .67, -.06, .06, 'zwart'); } } }); }
  // NEP-EIND
  const extra = (naam, THREE) => { const N = new Net(); EXTRA[naam].maak(N); return N.geo(THREE, 38); };

  // ---------- fiets: lengte 1,85 m, midden op 0, staat op y = 0, rijdt naar +x
  const fietsNet = (N, fijn, wieldraai = 0) => { const v = [.56, .345, 0], a = [-.56, .345, 0], t = [-.06, .29, 0], z0 = [-.2, .84, 0], bal = [.36, .86, 0], kz = [.4, .72, 0], s = fijn ? 5 : 4, R = .345;
    const markeer = nr => { if (N.beweeg) N.beweeg.push([N.P.length / 3, nr]); };
    for (const w of [v, a]) {
      markeer(w===v ? 1 : 2);
      const n = fijn ? 44 : 22, m = fijn ? 6 : 4;
      for (let i=0;i<n;i++) for(let k=0;k<m;k++){
        const p=(j,l)=>{
          const h=j/n*2*pi, q=l/m*2*pi, r=R-.019+Math.cos(q)*.019;
          return [w[0]+Math.cos(h)*r,w[1]+Math.sin(h)*r,Math.sin(q)*.019];
        };
        N.vier(p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1),'band');
      }
      const cirkel=(r,z)=>Array.from({length:n+1},(_,i)=>[w[0]+r*Math.cos(i/n*2*pi),w[1]+r*Math.sin(i/n*2*pi),z]);
      N.buis(cirkel(.306,0),.0105,fijn?6:4,'alu');
      if(fijn)for(const z of [-.018,.018])N.buis(cirkel(.321,z),.0024,3,'bandstreep');
      const ns = fijn ? 32 : 18;
      for(let i=0;i<ns;i++){
        const h=i/ns*2*pi+wieldraai, e=h+(i%2?.28:-.28), kant=(i&2)?.026:-.026;
        const x=w[0]+Math.cos(e)*.023, y=w[1]+Math.sin(e)*.023;
        const u=w[0]+Math.cos(h)*.304, v=w[1]+Math.sin(h)*.304;
        const dx=-.00135*Math.sin(h),dy=.00135*Math.cos(h);
        N.vier([x-dx,y-dy,kant],[u-dx,v-dy,0],[u+dx,v+dy,0],[x+dx,y+dy,kant],'spaak');
        N.vier([x+dx,y+dy,kant],[u+dx,v+dy,0],[u-dx,v-dy,0],[x-dx,y-dy,kant],'spaak');
      }
      N.buis([[w[0],w[1],-.049],[w[0],w[1],.049]],w===v?.022:.032,s,'alu');
      N.buis([[w[0],w[1]+.284,0],[w[0],w[1]+.301,0]],.004,4,'zwart');
      if(N.beweeg)N.doos(w[0]+.18,w[0]+.254,w[1]-.008,w[1]+.008,-.007,.007,'oranje');
    }
    markeer(0);
    N.buis([t, z0], .016, s, 'jas'); N.buis([kz, [.0, .46, 0], t], .017, s, 'jas'); N.buis([[.415, .66, 0], [-.13, .6, 0]], .014, s, 'jas'); for (const q of [-.05, .05]) { N.buis([[t[0], t[1], q * .7], [a[0], a[1], q]], .009, 4, 'jas'); N.buis([[z0[0] + .02, z0[1] - .06, q * .3], [a[0], a[1], q]], .008, 4, 'jas'); N.buis([[.43, .62, q * .5], [.5, .42, q], [v[0], v[1], q]], .01, 4, 'jas'); } N.buis([[.43, .62, 0], [.36, .98, 0], [.33, 1.02, 0]], .013, s, 'alu');
    N.buis([[.12, 1.03, -.29], [.27, 1.04, -.25], [.34, 1.03, -.08], [.34, 1.03, .08], [.27, 1.04, .25], [.12, 1.03, .29]], .011, 4, 'alu'); for (const q of [-1, 1]) N.buis([[.02, 1.02, q * .29], [.14, 1.03, q * .285]], .016, 5, 'zwart'); N.buis([z0, [-.215, .93, 0]], .012, 4, 'alu'); N.bol(-.24, .96, 0, .13, .035, .085, 'zwart', fijn ? 8 : 5, 4, 0, r => { if (r[0] > 0) r[2] *= .55; });
    for (const [w, h0, h1] of [[v, .9, 2.5], [a, .15, 2.9]]) { const n = fijn ? 7 : 4; for (let i = 0; i < n; i++) { const p = (k, z) => { const h = h0 + (h1 - h0) * k / n; return [w[0] + Math.cos(h) * (R + .025), w[1] + Math.sin(h) * (R + .025), z]; }; N.vier(p(i, .028), p(i, -.028), p(i + 1, -.028), p(i + 1, .028), 'jas'); N.vier(p(i, -.028), p(i, .028), p(i + 1, .028), p(i + 1, -.028), 'zwart'); } }
    // Kettingkast, bladafscherming, dragers, bel en verlichting.
    N.doos(-.92,-.32,.715,.73,-.055,.055,'zwart');
    for(const z of [-.06,.06]){
      N.buis([[-.88,.72,z],[a[0],a[1],z],[-.44,.72,z]],.006,3,'zwart');
      N.buis([[-.42,.72,z],[-.29,.715,z*.6],[-.21,.86,z*.2]],.005,3,'alu');
    }
    N.buis([[-.56,.347,.051],[-.06,.30,.051]],[.05,.094],fijn?12:6,'kunst');
    N.buis([[-.06,.30,.038],[-.06,.30,.068]],.09,fijn?18:8,'zwart');
    N.buis([[-.06,.30,-.077],[-.06,.30,.077]],.026,s,'alu');
    N.buis([[.395,.805,0],[.461,.805,0]],.009,4,'alu');
    N.bol(.461,.802,0,.048,.038,.038,'zwart',8,5,0);
    N.bol(.496,.802,0,.019,.031,.031,'kop',6,4,0);
    N.doos(-.944,-.912,.674,.718,-.04,.04,'rood');
    if(fijn){
      N.bol(.197,1.061,-.27,.026,.018,.026,'alu',8,4,0);
      for(const q of [-1,1]){
        N.buis([[.16,1.026,q*.277],[.145,.998,q*.297],[.082,.989,q*.31]],.007,4,'zwart');
        N.buis([[.16,1.024,q*.277],[.314,.962,q*.218],[.475,.93,q*.097],[.528,.773,q*.038],[.445,.641,q*.032]],.0033,3,'zwart');
      }
    }
    markeer(3);
    for(const q of [-1,1]){
      const x=-.06-.16*q;
      N.buis([[-.06,.30,q*.078],[x,.30,q*.087]],[.015,.010],s,'alu');
      N.buis([[x,.30,q*.087],[x,.30,q*.168]],.008,4,'alu');
    }
    for(const q of [-1,1]){
      markeer(q<0?4:5);
      const x=-.06-.16*q,z=.127*q;
      N.doos(x-.047,x+.047,.282,.312,z-.037,z+.037,'zwart');
      N.doos(x-.049,x-.047,.289,.305,z-.028,z+.028,'oranje');
      N.doos(x+.047,x+.049,.289,.305,z-.028,z+.028,'oranje');
    }
    return N;
  };
  const fiets=(T,fijn,rijdt=false)=>{
    const n=new Net();
    if(rijdt)n.beweeg=[];
    const g=fietsNet(n,fijn).geo(T,60);
    if(rijdt){
      const ids=new Uint8Array(g.attributes.position.count);
      for(let j=0;j<n.beweeg.length;j++){
        const [i,deel]=n.beweeg[j],e=n.beweeg[j+1]?.[0]??g.index.count;
        for(let l=i;l<e;l++)ids[g.index.array[l]]=deel;
      }
      g.setAttribute('fiDeel',new T.BufferAttribute(ids,1));
    }
    return g;
  };
  const bakfiets = THREE => { const N = new Net(), pr = [[.35, .3], [1.15, .3], [1.3, .85], [.25, .85]]; fietsNet(N, true); for (let i = 0; i < 4; i++) { const a = pr[i], b = pr[(i + 1) % 4]; if (i === 2) continue; N.twee([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], .3], [a[0], a[1], .3], 'hout'); N.twee([b[0], b[1], 0], [a[0], a[1], 0], [a[0], a[1], .3], [b[0], b[1], .3], 'hout'); } N.twee([.35, .3, .3], [1.15, .3, .3], [1.3, .85, .3], [.25, .85, .3], 'hout'); N.twee([1.15, .3, .29], [.35, .3, .29], [.25, .85, .29], [1.3, .85, .29], 'hout'); for (const s of [-1, 1]) N.wiel(1.42, .25, 0, .25, .05, 14); return N.geo(THREE, 40); };
  // fietser: fase 0..1 van de trapomwenteling
  const rond = () => { const N = new Net(); N.e = 1; return N; };
  const fietser = (THREE, fase, hoed) => { const N = rond(); fietsNet(N, false, 0); const heup = [-.2, .98, 0], borst = [.02, 1.42, 0], hoofd = [.1, 1.68, 0]; N.buis([[-.24, .93, 0], [-.21, 1.03, 0], [-.12, 1.2, 0], [-.01, 1.38, 0], [.03, 1.47, 0], [.05, 1.52, 0]], [.13, .165, .155, .175, .12, .05], 10, 'jas'); N.bol(-.24, .97, 0, .15, .12, .17, 'broek', 8, 5); N.buis([[.04, 1.48, 0], [.09, 1.6, 0]], .05, 6, 'huid'); N.bol(hoofd[0], hoofd[1], 0, .1, .125, .082, 'huid', 9, 7); N.bol(hoofd[0] - .02, hoofd[1] + .035, 0, .112, .11, .092, hoed ? 'jas' : 'haar', 9, 6);
    for (const s of [-1, 1]) { N.buis([[.0, 1.42, s * .16], [.1, 1.2, s * .23], [.2, 1.08, s * .26]], [.06, .048, .036], 7, 'jas'); N.bol(.2, 1.05, s * .265, .045, .04, .035, 'huid', 6, 4); const h = fase * 2 * pi + (s > 0 ? 0 : pi), voet = [-.06 + Math.cos(h) * .165, .33 - Math.sin(h) * .165, s * .12], hp = [heup[0] + .03, heup[1] - .04, s * .085], L1 = .44, L2 = .46, dx = voet[0] - hp[0], dy = voet[1] + .06 - hp[1], D = Math.min(Math.hypot(dx, dy), .895), k = Math.acos(Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))), r = Math.atan2(dy, dx) + k, knie = [hp[0] + Math.cos(r) * L1, hp[1] + Math.sin(r) * L1, s * .11]; N.buis([hp, [(hp[0] + knie[0]) / 2, (hp[1] + knie[1]) / 2, s * .1], knie, [(voet[0] + knie[0]) / 2 - .01, (voet[1] + .05 + knie[1]) / 2, s * .115], [voet[0] - .03, voet[1] + .07, voet[2]]], [.092, .08, .06, .056, .042], 7, 'broek'); N.bol(voet[0] + .03, voet[1] + .025, voet[2], .13, .04, .045, 'schoen', 7, 4); } return N.geo(THREE, 70); };
  // zittende kat (romp) en losse kop
  const kat = THREE => { const N = rond(); N.buis([[-.1, .03, 0], [-.09, .1, 0], [-.05, .18, 0], [.0, .25, 0], [.03, .3, 0]], [.075, .09, .078, .06, .045], 10, 'vacht'); N.bol(-.05, .06, .055, .085, .06, .035, 'vacht', 8, 5, 1); for (const s of [-1, 1]) { N.buis([[.035, .22, s * .03], [.06, .1, s * .032], [.06, .015, s * .032]], [.03, .02, .017], 6, 'vacht'); N.bol(.075, .014, s * .032, .028, .015, .018, 'borst', 6, 4); } N.bol(.028, .2, 0, .038, .06, .036, 'borst', 7, 5); N.buis([[-.15, .03, .02], [-.13, .022, .1], [-.03, .02, .135], [.07, .02, .12], [.11, .025, .08]], [.02, .019, .018, .016, .008], 6, 'vacht'); return N.geo(THREE, 70); };
  const katKop = THREE => { const N = rond(); N.bol(0, 0, 0, .055, .048, .052, 'vacht', 10, 7); N.bol(.045, -.014, 0, .022, .017, .023, 'borst', 7, 5); for (const s of [-1, 1]) { N.drie([-.012, .035, s * .012], [.012, .04, s * .046], [-.004, .088, s * .036], 'vacht'); N.drie([.012, .04, s * .046], [-.012, .035, s * .012], [-.004, .088, s * .036], 'vacht'); N.bol(.047, .009, s * .021, .009, .009, .008, 'oog', 6, 4); } N.bol(.066, -.008, 0, .005, .005, .006, 'schoen', 5, 3); return N.geo(THREE, 70); };
  // vogel: kop naar +x, vleugels langs z (de shader laat ze slaan)
  const vogel = (THREE, m, zit) => { const N = rond(), l = m ? 'meeuw' : 'kraai', r = m ? 'rug' : 'kraai', p = m ? 'punt' : 'kraai'; N.buis([[-.2, .0, 0], [-.1, .0, 0], [.02, .0, 0], [.13, .015, 0], [.18, .03, 0]], [.015, .045, .06, .04, .025], 7, l); N.bol(.19, .035, 0, .042, .036, .032, l, 7, 5); N.buis([[.22, .032, 0], [.275, .022, 0]], [.012, .003], 4, m ? 'snavel' : 'kraai'); N.vier([-.17, .005, .03], [-.17, .005, -.03], [-.31, .0, -.065], [-.31, .0, .065], l); N.vier([-.17, .004, -.03], [-.17, .004, .03], [-.31, -.001, .065], [-.31, -.001, -.065], l);
    if (zit) { for (const s of [-1, 1]) { N.bol(-.05, .012, s * .045, .17, .042, .02, r, 8, 4); N.buis([[.0, -.05, s * .02], [.005, -.115, s * .02]], .005, 3, m ? 'snavel' : 'kraai'); } return N.geo(THREE, 60).translate(0, .115, 0); }
    const w = m ? [[.1, -.07, .05], [.13, -.05, .3], [.04, -.06, .62]] : [[.09, -.08, .045], [.1, -.07, .24], [.03, -.07, .44]]; for (let i = 0; i < 2; i++) { const a = w[i], b = w[i + 1]; for (const s of [1, -1]) { const q = [[a[0], .02, s * a[2]], [a[1], .02, s * a[2]], [b[1], .02, s * b[2]], [b[0], .02, s * b[2]]], so = i ? r : r; s > 0 ? (N.vier(q[0], q[1], q[2], q[3], so), N.vier(q[3], q[2], q[1], q[0], l)) : (N.vier(q[3], q[2], q[1], q[0], so), N.vier(q[0], q[1], q[2], q[3], l)); } } for (const s of [1, -1]) { const b = w[2], q = [[b[0], .02, s * b[2]], [b[1], .02, s * b[2]], [b[1] - .01, .02, s * (b[2] + .1)]]; N.drie(q[0], q[1], q[2], p); N.drie(q[0], q[2], q[1], p); } return N.geo(THREE, 30); };
  return { EXTRA, extra, fiets, bakfiets, fietser, kat, katKop, vogel };
})();
// Geluid, helemaal zelf opgewekt (WebAudio). Begint pas na een aanraking: K.geluid.aan() vanuit een klik.
function levenGeluid(K, D, { RIJ, zwerm, uT }) {
  let C = null, uit = null, staat = false, volg = [], nacht = 0, stapT = 0, ox = null, oy = 0, links = 1, uur0 = -1; const G = {}, kl = (v, a, b) => Math.min(b, Math.max(a, v)), W = () => Math.random();
  K.opUur.push(n => { nacht = n; });
  // ondergrond op een raster van 2 m: 0 gras, 1 steen, 2 asfalt, 3 grind, 4 aarde
  const OG = (() => { const o = D.rest.ondergrond; if (!o) return () => 1; const b = Uint8Array.from(atob(o.d), c => c.charCodeAt(0)), g = new Uint8Array(o.w * o.h); let i = 0; for (let k = 0; k < b.length; k++) { const n = (b[k] >> 3) + 1; g.fill(b[k] & 7, i, i + n); i += n; } return (x, y) => { const c = Math.floor((x - o.x) / o.s), r = Math.floor((o.y - y) / o.s); return c < 0 || r < 0 || c >= o.w || r >= o.h ? 0 : g[r * o.w + c]; }; })();
  K.ondergrond = OG; // ook voor de grip van de speelauto's (spel.js)
  const ruis = (s, roze) => { const b = C.createBuffer(1, C.sampleRate * s, C.sampleRate), d = b.getChannelData(0); let a = 0, e = 0, f = 0; for (let i = 0; i < d.length; i++) { const w = W() * 2 - 1; if (roze) { a = .997 * a + .03 * w; e = .97 * e + .06 * w; f = .7 * f + .12 * w; d[i] = a + e + f; } else d[i] = w; } if (roze) { const n = C.sampleRate * .3 | 0; for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * t + d[d.length - n + i] * (1 - t); } } return b; };
  const lus = (buf, filters, naar) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; if (buf === G.roze) s.loopEnd = buf.duration - .3; let k = s; for (const [t, f, q] of filters) { const b = C.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q || .7; k.connect(b); k = b; b.f0 = f; (s.fl = s.fl || []).push(b); } const g = C.createGain(); g.gain.value = 0; k.connect(g); const p = C.createStereoPanner(); g.connect(p); p.connect(naar || uit); s.start(0, W() * buf.duration * .8); return { g: g.gain, pan: p.pan, fl: s.fl }; };
  const maak = () => { C = new (self.AudioContext || self.webkitAudioContext)(); uit = C.createGain(); uit.gain.value = 0; const k = C.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; uit.connect(k); k.connect(C.destination); G.roze = ruis(6, true); G.wit = ruis(1.5); G.galm = C.createConvolver(); { const n = C.sampleRate * 1.1 | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (W() * 2 - 1) * (1 - i / n) ** 3.2; } G.galm.buffer = b; const w = C.createGain(); w.gain.value = .16; G.galm.connect(w); w.connect(uit); }
    G.wind = lus(G.roze, [['lowpass', 380], ['highpass', 60]]); G.blad = lus(G.roze, [['bandpass', 2600, .5]]); G.weg = lus(G.roze, [['lowpass', 520, .4], ['highpass', 90]]); G.weg2 = lus(G.roze, [['bandpass', 900, .6]]); G.trein = lus(G.roze, [['bandpass', 420, .4]]); G.trein2 = lus(G.wit, [['bandpass', 2300, .8]]); G.auto = lus(G.roze, [['bandpass', 700, .4]]); G.motor = lus(G.roze, [['lowpass', 130, 2]]); };
  const knoop = (g0, pan, galm = 1) => { const g = C.createGain(); g.gain.value = 0; const p = C.createStereoPanner(); p.pan.value = kl(pan, -1, 1); g.connect(p); p.connect(uit); if (galm) p.connect(G.galm); g.top = g0; return g; };
  const toon = (g, t, d, f, v, vorm = 'sine', a = .012) => { const o = C.createOscillator(), e = C.createGain(); o.type = vorm; f.forEach(([s, h], i) => i ? o.frequency.exponentialRampToValueAtTime(h, t + s * d) : o.frequency.setValueAtTime(h, t)); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * g.top, t + Math.min(a, d * .4)); e.gain.setValueAtTime(v * g.top, t + d * .6); e.gain.linearRampToValueAtTime(0, t + d); o.connect(e); e.connect(g); g.gain.value = 1; o.start(t); o.stop(t + d + .02); return o; };
  const vogels = {
    mus: (t, p, v) => { const g = knoop(v * .16, p), n = 2 + W() * 6 | 0; for (let i = 0; i < n; i++) { const h = 3300 + W() * 900; toon(g, t, .055 + W() * .03, [[0, h * 1.25], [.35, h * .92], [1, h * 1.12]], .9, 'triangle', .006); t += .14 + W() * .22; } return t; },
    merel: (t, p, v) => { const g = knoop(v * .2, p), n = 3 + W() * 3 | 0; for (let i = 0; i < n; i++) { const h = 1600 + W() * 1100, d = .13 + W() * .2; toon(g, t, d, [[0, h], [.5, h * (1 + (W() - .4) * .35)], [1, h * (.85 + W() * .35)]], 1, 'sine', .03); t += d + .03 + W() * .07; } for (let i = 0; i < 5; i++) { toon(g, t, .035, [[0, 4200 + W() * 1800], [1, 5200 + W() * 1500]], .22, 'sine', .004); t += .045; } return t; },
    tjif: (t, p, v) => { const g = knoop(v * .12, p), n = 5 + W() * 6 | 0; for (let i = 0; i < n; i++) { const h = i % 2 ? 4100 : 4900; toon(g, t, .085, [[0, h * 1.18], [.3, h], [1, h * .93]], 1, 'sine', .006); t += .23 + W() * .03; } return t; },
    mees: (t, p, v) => { const g = knoop(v * .13, p), n = 4 + W() * 4 | 0; for (let i = 0; i < n; i++) { toon(g, t, .1, [[0, 5100], [1, 5000]], .9); toon(g, t + .13, .12, [[0, 3700], [1, 3650]], 1); t += .32; } return t; },
    tortel: (t, p, v) => { const g = knoop(v * .2, p); for (let i = 0; i < 3 + (W() * 2 | 0); i++) { for (const [s, d, a] of [[0, .22, .6], [.3, .48, 1], [.98, .2, .55]]) { toon(g, t + s, d, [[0, 470], [.25, 560], [1, 515]], a, 'sine', .05); toon(g, t + s, d, [[0, 940], [.25, 1120], [1, 1030]], a * .1, 'sine', .05); } t += 1.75; } return t; },
    meeuw: (t, p, v) => { const g = knoop(v * .1, p), n = 2 + W() * 5 | 0; for (let i = 0; i < n; i++) { const h = 880 + W() * 160, d = .3 + W() * .22; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 1.1; const e = C.createGain(); e.top = g.top; f.connect(g); e.connect(f); toon(e, t, d, [[0, h * .8], [.18, h * 1.35], [.5, h * 1.15], [1, h * .78]], 1.6, 'sawtooth', .03); g.gain.value = 1; t += d + .06 + W() * .12; } return t; },
    kraai: (t, p, v) => { const g = knoop(v * .16, p), n = 2 + W() * 2 | 0; for (let i = 0; i < n; i++) { const s = C.createBufferSource(), f = C.createBiquadFilter(), e = C.createGain(), m = C.createOscillator(), mg = C.createGain(); s.buffer = G.wit; f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 2.2; m.type = 'sawtooth'; m.frequency.value = 78; mg.gain.value = .55 * g.top; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g.top, t + .04); e.gain.setValueAtTime(g.top, t + .2); e.gain.linearRampToValueAtTime(0, t + .32); m.connect(mg); mg.connect(e.gain); s.connect(f); f.connect(e); e.connect(g); g.gain.value = 1; s.start(t, W()); s.stop(t + .33); m.start(t); m.stop(t + .33); t += .5 + W() * .2; } return t; },
    hond: (t, p, v) => { const g = knoop(v * .12, p); for (let i = 0; i < 2 + (W() * 3 | 0); i++) { toon(g, t, .13, [[0, 420], [.2, 620], [1, 330]], 1, 'sawtooth', .01); t += .32 + W() * .3; } return t; } };
  const klok = (t, slagen) => { const g = knoop(.17 * G.kk[0], G.kk[1]); for (let i = 0; i < slagen; i++) for (const [r, v, d] of [[.5, .5, 5], [1, .8, 3.4], [1.19, .45, 2.6], [1.5, .3, 2], [2, .55, 1.7], [2.51, .22, 1.1], [3.01, .16, .8]]) { const o = C.createOscillator(), e = C.createGain(); o.frequency.value = 392 * r; e.gain.setValueAtTime(0, t + i * 2.4); e.gain.linearRampToValueAtTime(v * g.top, t + i * 2.4 + .006); e.gain.exponentialRampToValueAtTime(1e-4, t + i * 2.4 + d); o.connect(e); e.connect(g); g.gain.value = 1; o.start(t + i * 2.4); o.stop(t + i * 2.4 + d + .05); } };
  // voetstap: korte ruisstoot, kleur en lengte naar ondergrond
  const STAP = [[700, .5, .13, .1, .02], [1500, .8, .05, .16, .004], [1050, .7, .06, .13, .005], [3000, .35, .15, .2, .01], [480, .6, .1, .12, .012]];
  const stap = (og, v) => { const t = C.currentTime + .005, [f, q, d, a, op] = STAP[og] || STAP[1], g = knoop(1, links * .12, 0); links = -links; const st = (t, a, d, f, q) => { const s = C.createBufferSource(), b = C.createBiquadFilter(), e = C.createGain(); s.buffer = G.wit; b.type = 'bandpass'; b.frequency.value = f * (.85 + W() * .3); b.Q.value = q; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * v, t + op); e.gain.exponentialRampToValueAtTime(1e-4, t + d); s.connect(b); b.connect(e); e.connect(g); s.start(t, W()); s.stop(t + d + .02); }; g.gain.value = 1; st(t, a, d, f, q); st(t + .07 + W() * .03, a * .55, d * .9, f * 1.25, q); if (og === 1 || og === 2) toon(g, t, .05, [[0, 150], [1, 70]], .07 * v); if (og === 3) for (let i = 0; i < 4; i++) st(t + W() * .11, a * .4, .03, 4200, 1); };
  const ruimte = (S, x, y) => { const dx = x - S.x, dy = y - S.y, d = Math.hypot(dx, dy); return [d, d < 1 ? 0 : (dx * Math.cos(S.k) + dy * Math.sin(S.k)) / d]; };
  const A58 = [[-2240, 1375], [-1480, 750], [-606, 195], [38, -55], [900, -330]], opA58 = S => { let b = [1e9, 0, 0]; for (let i = 1; i < A58.length; i++) { const [ax, ay] = A58[i - 1], ux = A58[i][0] - ax, uy = A58[i][1] - ay, t = kl(((S.x - ax) * ux + (S.y - ay) * uy) / (ux * ux + uy * uy), 0, 1), x = ax + ux * t, y = ay + uy * t, d = Math.hypot(x - S.x, y - S.y); if (d < b[0]) b = [d, x, y]; } return b; };
  // trein: de groep van mod_polder.js (K.trein), of anders de zichtbare groep die langs het spoor schuift
  let tr = null, trz = 0; const trein = () => { if (K.trein) return K.trein; if (!tr && (trz = trz - 1) < 0) { trz = 240; tr = K.scene.children.find(o => o.isGroup && o.userData && o.userData.u !== undefined && o.children.length >= 3) || null; } return tr; };
  let volgende = [1, 3, 6, 9]; const zet = (p, v, t = .25) => p.setTargetAtTime(v, C.currentTime, t);
  return { get staat() { return staat; },
    async aan(v = true) { if (!v) return this.uit(); if (!C) maak(); try { await C.resume(); } catch { } staat = C.state === 'running'; volg = Object.keys(vogels); if (staat) zet(uit.gain, .55, .8); return staat; },
    async uit() { staat = false; if (C) { zet(uit.gain, 0, .15); setTimeout(() => { if (!staat) C.suspend(); }, 700); } return false; },
    beeld(dt, S, cam) { const v = ox === null ? 0 : Math.hypot(S.x - ox, S.y - oy); ox = S.x; oy = S.y; if (!staat || !C) return; const t = uT.value, vlaag = .5 + .28 * Math.sin(t * .23) + .22 * Math.sin(t * .61 + 1.3), hoog = kl(((S.drone || 0) + (S.h || 0)) / 60, 0, 1);
      zet(G.wind.g, .22 + .28 * vlaag + hoog * .4); zet(G.wind.fl[0].frequency, 260 + 330 * vlaag); zet(G.blad.g, .02 + .045 * vlaag * vlaag); const [d5, x5, y5] = opA58(S), [, p5] = ruimte(S, x5, y5), g5 = 1 / (1 + (d5 / 420) ** 1.35) * (1 - .35 * nacht); zet(G.weg.g, g5 * 1.1); zet(G.weg2.g, g5 * g5 * .5); G.weg.pan.value = G.weg2.pan.value = p5 * .7;
      if (v > 0 && v < 3) { stapT += v; const sn = v / Math.max(dt, .004), maat = sn > 2.4 ? 1.25 : .74; if (stapT > maat && sn < 4.6 && !S.drone) { stapT = 0; stap(OG(S.x, S.y), sn > 2.4 ? 1.5 : 1); } }
      let m = 0, mp = 0; for (const e of RIJ) { if (e.weg) continue; const [d, p] = ruimte(S, e.X + 400, 1150 - e.Z), g = 1 / (1 + (d / 7) ** 1.7) * (.25 + e.v0 / 11); if (g > m) { m = g; mp = p; } } zet(G.auto.g, m * 1.5, .12); zet(G.motor.g, m * 2.2, .12); zet(G.auto.pan, mp * .8, .1); zet(G.motor.pan, mp * .8, .1);
      const T = trein(); let tg = 0; if (T && T.visible) { let b = [1e9, 0]; for (const w of T.children) if (w.visible) { const r = ruimte(S, w.position.x + 400, 1150 - w.position.z); if (r[0] < b[0]) b = r; } tg = b[0] < 1e8 ? 1 / (1 + (b[0] / 45) ** 1.6) : 0; zet(G.trein.pan, b[1] * .8, .15); zet(G.trein2.pan, b[1] * .8, .15); } zet(G.trein.g, tg * (1.7 + .5 * Math.sin(t * 34) * Math.sin(t * 3.1)), .06); zet(G.trein2.g, tg * tg * .1, .15);
      // vogels: overdag drukker, elk met eigen richting en afstand
      if (hoog < .8) for (let i = 0; i < volgende.length; i++) if ((volgende[i] -= dt) < 0) { const dag = nacht < .45, r = W(); if (!dag) { volgende[i] = 14 + W() * 40; if (r < .3) vogels.hond(C.currentTime + .02, W() * 2 - 1, .25 + W() * .3); continue; } const naam = i === 0 ? 'mus' : i === 1 ? (r < .55 ? 'merel' : r < .8 ? 'mees' : 'tjif') : i === 2 ? (r < .6 ? 'meeuw' : 'kraai') : (r < .75 ? 'tortel' : 'tjif'); let p = W() * 1.7 - .85, a = .25 + W() * .75; if (naam === 'meeuw' || naam === 'kraai') { const z = zwerm[naam === 'meeuw' ? 'm' : 'k'], q = ruimte(S, z[0] + 400, 1150 - z[1]); p = q[1] * .8; a = 1 / (1 + q[0] / 90); } vogels[naam](C.currentTime + .02, p, a); volgende[i] = [3 + W() * 9, 5 + W() * 13, 9 + W() * 22, 11 + W() * 26][i]; }
      const nu = new Date(), u = nu.getHours(); if (nu.getMinutes() === 0 && uur0 !== u && nu.getSeconds() < 20) { uur0 = u; const [kx, ky] = D.rest.klok || [330, 1150], [d, p] = ruimte(S, kx, ky); G.kk = [kl(1.4 / (1 + d / 220), .12, 1), p * .7]; klok(C.currentTime + .1, u % 12 || 12); } void cam; } };
}
// Module leven: voertuigen, fietsen, dieren, vlaggen, was en geluid.
MODS.push({ naam: 'leven', data: ['leven.json'], async bouw(K, [D0]) {
  const { THREE, scene, M, mobiel, adem, bak, doos, staaf, rij, spoelBak, hoogte } = K, { klem, glad, mix } = LEVEN_AUTO, D = {}; for (const d of D0) if (d.naam) D[d.naam] = d.d ? rij(d) : d;
  const mat = LEVEN_MAT(THREE, mobiel), MW = new THREE.Matrix4(), QW = new THREE.Quaternion(), EW = new THREE.Euler(0, 0, 0, 'YZX'), VP = new THREE.Vector3(), VS = new THREE.Vector3(), KW = new THREE.Color(); M.lak = mat.lak; M.autoruit = mat.ruit;
  // spiegeling: van lucht.js; zolang die er nog niet hangt nemen we die van het vensterglas over
  const spiegel = () => { const e = [M.glas, M.water, M.licht].map(m => m && m.envMap).find(Boolean); for (const m of [M.lak, M.autoruit]) if (!m.envMap && e && !scene.environment) { m.envMap = e; m.needsUpdate = true; } return M.lak.envMap || scene.environment; };
  // ---------- voorraad: een mesh met plaats voor n stuks, elk beeld gevuld met wat er in zicht is
  const voorraad = (geo, m, n, schaduw = false) => { geo.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); const q = new THREE.InstancedMesh(geo, m, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage); q.count = 0; q.visible = false; q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = schaduw; q.receiveShadow = true; q.userData.max = n; scene.add(q); return q; };
  const leeg = q => { q.count = 0; }, bij = (q, e) => { const i = q.count; if (i >= q.userData.max) return false; q.instanceMatrix.array.set(e.m, i * 16); q.instanceColor.array.set(e.k, i * 3); q.geometry.attributes.iV.array.set(e.v, i * 4); q.count = i + 1; return true; };
  const klaar = q => { q.visible = q.count > 0; if (!q.count) return; for (const [a, b] of [[q.instanceMatrix, 16], [q.instanceColor, 3], [q.geometry.attributes.iV, 4]]) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, q.count * b); a.needsUpdate = true; } };
  const stand = (e, X, Y, Z, h, p, r, s) => { EW.set(r, h, p); QW.setFromEuler(EW); MW.compose(VP.set(X, Y, Z), QW, VS.set(s[0], s[1], s[2])); MW.toArray(e.m, 0); };

  // ---------- voertuigen uit de luchtfoto
  const TN = D.rest.typen, maatVan = n => LEVEN_AUTO.TYPE[n] || LEVEN_VORM.EXTRA[n], AU = [], { a, b } = D.auto;
  for (let i = 0; i < a.length; i += b) { const t = TN[a[i + 6]], N = maatVan(t), s = [a[i + 7] / 100 / N.L, a[i + 9] / 100 / N.H, a[i + 8] / 100 / N.W], kl = a[i + 10], e = { t, L: a[i + 7] / 100, W: a[i + 8] / 100, H: a[i + 9] / 100, x: a[i] / 100, y: a[i + 1] / 100, X: wx(a[i] / 100), Y: a[i + 2] / 100, Z: wz(a[i + 1] / 100), h: a[i + 3] / 1000, p: a[i + 4] / 1000, r: a[i + 5] / 1000, s, m: new Float32Array(16), k: new Float32Array(3), v: new Float32Array([(i / b * 5) % 8, a[i + 11] / 100, 0, 0]) }; KW.setHex(kl).toArray(e.k); stand(e, e.X, e.Y, e.Z, e.h, e.p, e.r, s); AU.push(e); }
  // Reserveer alleen de vakken van de speelauto's. Behoud de indices
  // voor inzittenden en katten en laat aangrenzende objecten ongemoeid.
  for (const e of AU) if (K.startvakken?.some(([,x,y,k]) => {
    const dx=e.x-x, dy=e.y-y;
    return Math.abs(dx*Math.cos(k)+dy*Math.sin(k)) < (e.W+2.55)/2 &&
      Math.abs(-dx*Math.sin(k)+dy*Math.cos(k)) < (e.L+4.9)/2;
  })) {
    e.weg = true;
    const lijn = D.bots?.a, c = Math.cos(e.h), s = Math.sin(e.h);
    const hoek = i => {
      const x=lijn[i]/100-e.x, y=lijn[i+1]/100-e.y;
      return Math.abs(Math.abs(c*x+s*y)-e.L*.485)<.085 && Math.abs(Math.abs(c*y-s*x)-e.W*.47)<.085;
    };
    if (lijn) for (let i=0;i<lijn.length;i+=4) if (hoek(i) && hoek(i+2)) lijn.fill(900000000,i,i+4);
  }
  const RIJ = [];
  // rijdend verkeer: mod_verkeer.js stuurt het; hier alleen de plaatsen (uit tot ze nodig zijn), zodat ze net zo getekend worden als de geparkeerde
  const VK = typeof VERKEER !== 'undefined';
  if (VK) for (const [i, q] of VERKEER.slots(mobiel).entries()) { const N = maatVan(q.t), e = { t: q.t, rijdt: 1, weg: true, L: N.L, W: N.W, H: N.H, X: 0, Y: -50, Z: 0, h: 0, p: 0, r: 0, s: [1, 1, 1], m: new Float32Array(16), k: new Float32Array(3), v: new Float32Array([i % 8, .15, 1, 0]), v0: 0 }; KW.set(q.kl).toArray(e.k); RIJ.push(e); AU.push(e); }

  const GR = mobiel ? { n: 24, nm: 5, m: 85, mm: 40, f: 380, ff: 220 } : { n: 42, nm: 16, m: 170, mm: 150, f: 950, ff: 600 }, VR = {}, gewoon = Object.keys(LEVEN_AUTO.TYPE);
  for (const t of gewoon) { const n = AU.filter(e => e.t === t).length; if (!n) continue; const g0 = LEVEN_AUTO.bouw(t, 0, mobiel); await adem(); const g1 = LEVEN_AUTO.bouw(t, 1), g2 = LEVEN_AUTO.bouw(t, 2); VR[t] = [[voorraad(g0.lak, mat.lak, Math.min(n, GR.nm)), voorraad(g0.glas, mat.ruit, Math.min(n, GR.nm))], [voorraad(g1.lak, mat.lak, Math.min(n, GR.mm))], [voorraad(g2.lak, mat.lak, Math.min(n, GR.ff))]]; VR[t][0][1].renderOrder = 2; await adem(); }
  for (const t of Object.keys(LEVEN_VORM.EXTRA)) { const n = AU.filter(e => e.t === t).length; if (n) { const q = [voorraad(LEVEN_VORM.extra(t, THREE), mat.lak, n)]; VR[t] = [q, q, q]; await adem(); } }
  const alle = [...new Set(Object.values(VR).flat(2))];
  // schaduw: eenvoudige, iets kleinere vorm die alleen in de schaduwkaart telt; zachte vlek eronder houdt de auto aan de grond
  const onz = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), SCH = {}; { const maak = (t, y) => { const g = LEVEN_AUTO.bouw(t, 2).lak; g.scale(.965, .97, .95); g.translate(0, y, 0); g.deleteAttribute('uv'); g.deleteAttribute('color'); g.deleteAttribute('aS'); const q = voorraad(g, onz, mobiel ? 60 : 160, true); q.receiveShadow = false; return q; }; SCH.laag = maak('midden', 0); SCH.hoog = maak('bus', 0); }
  const vlekTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), I = g.createImageData(128, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const u = Math.abs(x + .5 - 64) / 64, v = Math.abs(y + .5 - 32) / 32, w = Math.max(0, 1 - Math.max(0, (u - .72) / .28)) * Math.max(0, 1 - Math.max(0, (v - .52) / .48)), i = (y * 128 + x) * 4; I.data[i] = I.data[i + 1] = I.data[i + 2] = 0; // Contact bij de vier banden, los van de brede schaduw onder het chassis.
    const voet = Math.exp(-(((u-.54)/.15)**2+((v-.615)/.17)**2));
    I.data[i + 3] = 255 * Math.min(1, .88*w*w*(3-2*w)+.54*voet); } g.putImageData(I, 0, 0); return new THREE.CanvasTexture(c); })();
  const vlekG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), vlekM = new THREE.MeshBasicMaterial({ map: vlekTex, transparent: true, depthWrite: false, opacity: .78, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), VLEK = voorraad(vlekG, vlekM, (mobiel ? 90 : 260) + RIJ.length * 2); VLEK.receiveShadow = false; VLEK.renderOrder = 1; const ve = { m: new Float32Array(16), k: [1, 1, 1], v: [0, 0, 0, 0] };
  const zonL = () => scene.children.find(o => o.isDirectionalLight && o.castShadow) || scene.children.find(o => o.isDirectionalLight), zr = new THREE.Vector3(0, 1, 0);

  // ---------- fietsen
  const FI = []; if (D.fiets) for (let i = 0, { a, b } = D.fiets; i < a.length; i += b) { const e = { X: wx(a[i] / 100), Y: a[i + 2] / 100, Z: wz(a[i + 1] / 100), t: a[i + 5], m: new Float32Array(16), k: new Float32Array(3), v: new Float32Array(4) }, s = a[i + 6] / 100; KW.setHex(a[i + 7]).toArray(e.k); stand(e, e.X, e.Y, e.Z, a[i + 3] / 1000, 0, a[i + 4] / 1000, [s, s, s]); FI.push(e); }
  let FV = null; if (FI.length) { const kaart = fietsKaart(), n = mobiel ? 12 : 60; FV = { dicht: voorraad(LEVEN_VORM.fiets(THREE, !mobiel), mat.lak, n), ver: voorraad(kaart.g, kaart.m, Math.min(FI.length, 260)), bakf: voorraad(LEVEN_VORM.bakfiets(THREE), mat.lak, 4) }; if (!mobiel) FV.dicht.castShadow = true; }
  function fietsKaart() { // verderop: getekend zijaanzicht plus een smal stuur
    const c = document.createElement('canvas'), S = 2; c.width = 256 * S; c.height = 160 * S; const g = c.getContext('2d'), P = (x, y) => [(x + 1) * 128 * S, (1.18 - y) * 128 * S * 1.0], lijn = (p, w, k) => { g.strokeStyle = k; g.lineWidth = w * 128 * S; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...P(...q)) : g.moveTo(...P(...q))); g.stroke(); }, cirkel = (x, y, r, w, k, a0 = 0, a1 = 7) => { g.strokeStyle = k; g.lineWidth = w * 128 * S; g.beginPath(); g.arc(...P(x, y), r * 128 * S, a0, a1); g.stroke(); };
    for (const x of [.56, -.56]) { g.globalAlpha = .5; for (let i = 0; i < 9; i++) { const h = i / 9 * Math.PI; lijn([[x - Math.cos(h) * .32, .345 - Math.sin(h) * .32], [x + Math.cos(h) * .32, .345 + Math.sin(h) * .32]], .008, '#8a8d8f'); } g.globalAlpha = 1; cirkel(x, .345, .326, .045, '#1a1a1a'); cirkel(x, .345, .295, .015, '#8d9093'); cirkel(x, .345, .37, .024, '#fff', -Math.PI * .92, x > 0 ? -Math.PI * .28 : -Math.PI * .05); }
    lijn([[-.06, .29], [-.2, .84]], .04, '#fff'); lijn([[.4, .72], [0, .46], [-.06, .29]], .042, '#fff'); lijn([[.415, .66], [-.13, .6]], .034, '#fff'); lijn([[-.06, .29], [-.56, .345], [-.18, .78]], .026, '#fff'); lijn([[.36, .98], [.43, .62], [.56, .345]], .032, '#fff'); lijn([[.36, .98], [.33, 1.02], [.12, 1.03]], .032, '#26282a'); lijn([[-.36, .97], [-.12, .96]], .06, '#17181a'); lijn([[-.2, .84], [-.215, .93]], .026, '#999'); lijn([[-.92, .725], [-.32, .725]], .03, '#17181a'); lijn([[-.88, .72], [-.56, .345]], .016, '#17181a'); lijn([[-.56, .345], [.0, .29]], .11, '#1a1b1c'); lijn([[.49, .79], [.49, .8]], .07, '#222'); lijn([[-.94, .68], [-.94, .69]], .05, '#8c1512');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const N = { p: [], n: [], u: [], i: [] }, vier = (q, uv, no) => { const k = N.p.length / 3; q.forEach((p, i) => { N.p.push(...p); N.u.push(...uv[i]); N.n.push(...no); }); N.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }; vier([[-1, -.07, 0], [1, -.07, 0], [1, 1.18, 0], [-1, 1.18, 0]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, .7, .7]); const z = [.6, .985 / 1.25 + .055], w = .012; vier([[.33, .99, -.29], [.33, .99, .29], [.33, 1.05, .29], [.33, 1.05, -.29]], [[.5 + .06, .868], [.5 + .1, .868], [.5 + .1, .886], [.5 + .06, .886]], [.7, .7, 0]); void z; void w;
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(N.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N.n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(N.u, 2)); G.setIndex(N.i); return { g: G, m: new THREE.MeshLambertMaterial({ map: t, alphaTest: .3, side: THREE.DoubleSide }) }; }

  // ---------- beeldkeuze per beeld
  const kd = new THREE.Vector3(), dicht = [], vorige = { versie: -1, x: 1e9, z: 1e9, x2: 1e9, z2: 1e9 }; let teller = 0;
  const inZicht = (e, cx, cz, dx, dz, cosH, wijd) => {
    const X = e.X - cx, Z = e.Z - cz, r2 = X*X + Z*Z, as = X*dx + Z*dz;
    // Snelle afwijzing met marge. Voor de rand, afstandskeuze en sortering
    // blijft de oorspronkelijke berekening exact behouden.
    if (!wijd && r2 > 49.00001 && as + 4.000001 < cosH * Math.sqrt(r2)) return false;
    const d = e.d2 = Math.hypot(X, Z);
    return d < 7 || wijd || as / d > cosH - 4 / d;
  };
  // Alleen bij een andere camera of parkeerbezetting de vaste voertuigen opnieuw indelen.
  const geparkeerd = AU.filter(e => !e.rijdt), vastLOD = [[], [], []], mid = [], ver = [];
  AU.forEach((e, i) => { e.i = i; });
  let parkeerVersie = 0, schaduwVersie = -1, vasteVlekken = 0;
  const deelIn = (e, hoog, n, m, v) => {
    const d = e.d2 + hoog;
    if (d < GR.n) n.push(e);
    else if (d < GR.m) m.push(e);
    else if (d < GR.f || (hoog && d < 900)) v.push(e);
  };
  // De indeling blijft gelijk. Bewaar per plek de laatst getekende auto.
  // Een bewegende auto of plaatswijziging na een botsing werkt altijd bij.
  const indeling = [dicht, mid, ver];
  for (const q of alle) q.userData.autos = new Int32Array(q.userData.max);
  // Houd de stand in de tekenmodule. Ook een onzichtbare wagen rolt door.
  // Het wiel volgt de werkelijk afgelegde weg, ook in een bocht of achteruit.
  const rollen = RIJ.map(e => {
    const t = LEVEN_AUTO.TYPE[e.t];
    return t ? { rond: 1 / (Math.PI * 2 * t.rw), fase: 0, waarde: 1, spoor: 0, hier: false } : null;
  });
  const rolWielen = () => {
    for (let i = 0; i < RIJ.length; i++) {
      const r = rollen[i], e = RIJ[i];
      if (!r) continue;
      if (e.weg) { r.hier = false; continue; }
      const m = e.m, x = m[12], y = m[13], z = m[14];
      let draai = 0;
      if (r.hier) {
        const a = x - r.x, b = y - r.y, c = z - r.z;
        if (a*a + b*b + c*c < 25) draai = (m[0]*a + m[1]*b + m[2]*c) * r.rond;
      }
      r.x = x; r.y = y; r.z = z; r.hier = true;
      r.fase = (r.fase + draai + 4) % 1;
      // In het bestaande kanaal voor de verlichting. Eén betekent rijden.
      // Het decimale deel is de draaihoek en de extra hele stappen verzachten
      // de snelste spaken, zodat ze niet achteruit lijken te draaien.
      // Laat de vervaging rustig afnemen bij wisselende beeldtijden.
      r.spoor = draai ? Math.max(Math.abs(draai), .84 * r.spoor) : 0;
      const vaag = Math.round(klem((r.spoor - .012) * 14, 0, 1) * 15);
      r.waarde = (1 + vaag) + Math.min(.99999, r.fase);
    }
  };

  const zetAuto = (q, e) => {
    const u = q.userData, i = q.count;
    if (i >= u.max) return false;
    const id = e.rijdt || e.los ? 0 : e.i + 1;
    if (id && u.autos[i] === id) { q.count++; return true; }
    u.autos[i] = id;
    if (i < u.eerste) u.eerste = i;
    u.einde = i + 1;
    const ok = bij(q, e);
    if (e.rijdt && e.v[2] === 1) {
      const r = rollen[e.i - geparkeerd.length];
      if (r) q.geometry.attributes.iV.array[i * 4 + 2] = r.waarde;
    }
    return ok;
  };
  // Laat eventuele nog niet verstuurde wijzigingen staan als een beeld is
  // overgeslagen. Eén aaneengesloten reeks per attribuut, ook bij een sprong.
  const stuurDeel = (a, begin, einde) => {
    const vorig = a.updateRanges[0];
    if (vorig) {
      const stop = Math.max(vorig.start + vorig.count, einde);
      vorig.start = Math.min(vorig.start, begin);
      vorig.count = stop - vorig.start;
    } else a.addUpdateRange(begin, einde - begin);
    a.needsUpdate = true;
  };
  const uploadAutos = (q, i, j) => {
    q.visible = q.count > 0;
    if (i >= j) return;
    stuurDeel(q.instanceMatrix, 16*i, 16*j);
    stuurDeel(q.instanceColor, 3*i, 3*j);
    stuurDeel(q.geometry.attributes.iV, 4*i, 4*j);
  };
  const tekenAutos = () => {
    rolWielen();
    const herteken = vorige.versie !== parkeerVersie;
    vorige.versie = parkeerVersie;
    for (const q of alle) {
      const u = q.userData;
      if (herteken) u.autos.fill(0);
      u.eerste = u.max; u.einde = q.count = 0;
    }
    for (let l = 0; l < 3; l++) for (const e of indeling[l]) {
      const v = VR[e.t];
      if (v) for (const q of v[l]) zetAuto(q, e) || (l < 2 && zetAuto(v[2][0], e));
    }
    for (const q of alle) uploadAutos(q, q.userData.eerste, q.userData.einde);
  };
  const kies = (S, cam) => {
    cam.getWorldDirection(kd); const cx = cam.position.x, cz = cam.position.z, dl = Math.hypot(kd.x, kd.z), wijd = Math.abs(kd.y) > .75, dx = kd.x / (dl || 1), dz = kd.z / (dl || 1), hh = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), cosH = Math.cos(Math.min(1.5, hh + .06 + Math.abs(Math.asin(klem(kd.y, -1, 1))) * .8)), hoog = Math.max(0, cam.position.y - 12);
    const sleutel = [cx, cz, dx, dz, cosH, wijd, hoog, parkeerVersie].join('/');
    if (sleutel !== vorige.camera) {
      vorige.camera = sleutel;
      for (const groep of vastLOD) groep.length = 0;
      for (const e of geparkeerd) if (!e.weg && inZicht(e, cx, cz, dx, dz, cosH, wijd))
        deelIn(e, hoog, vastLOD[0], vastLOD[1], vastLOD[2]);
    }
    dicht.length = mid.length = ver.length = 0;
    dicht.push(...vastLOD[0]); mid.push(...vastLOD[1]); ver.push(...vastLOD[2]);
    for (const e of RIJ) if (!e.weg && inZicht(e, cx, cz, dx, dz, cosH, wijd)) deelIn(e, hoog, dicht, mid, ver);
    const nd = (p, q) => p.d2 - q.d2; dicht.sort(nd); while (dicht.length > GR.nm) mid.unshift(dicht.pop()); if (mid.length > GR.mm) { mid.sort(nd); ver.push(...mid.splice(GR.mm)); }
    tekenAutos();
    // Bewaar het vaste deel van de schaduwbuffer. Alleen bewegende vlekken komen erachter.
    const ververs = schaduwVersie !== parkeerVersie || (cx-vorige.x)**2 + (cz-vorige.z)**2 > 4;
    const bereik = mobiel ? 80 : 150;
    if (ververs) {
      vorige.x = cx; vorige.z = cz; schaduwVersie = parkeerVersie;
      const buurt = geparkeerd.filter(e => !e.weg && (e.d3 = (e.X-cx)**2 + (e.Z-cz)**2) < bereik**2);
      buurt.sort((a,b) => a.d3-b.d3);
      leeg(VLEK); leeg(SCH.laag); leeg(SCH.hoog);
      for (const e of buurt) {
        stand(ve,e.X,e.Y+.012,e.Z,e.h,e.p,e.r,[e.L*1.16,1,e.W*1.42]); bij(VLEK,ve);
        if (e.d3 >= (mobiel ? 3600 : 10000)) continue;
        const h = e.H > 1.75, N = maatVan(h ? 'bus' : 'midden');
        stand(ve,e.X,e.Y,e.Z,e.h,e.p,e.r,[e.L/N.L,e.H/N.H,e.W/N.W]); bij(h ? SCH.hoog : SCH.laag,ve);
      }
      vasteVlekken = VLEK.count; klaar(SCH.laag); klaar(SCH.hoog);
    }
    VLEK.count = vasteVlekken;
    for (const e of RIJ) if (!e.weg && (e.X-cx)**2 + (e.Z-cz)**2 < bereik**2) {
      const rs = zr.y > .12 ? klem(e.H*.5/zr.y,0,2.6) : 0;
      stand(ve,e.X-zr.x*rs,e.Y+.012,e.Z-zr.z*rs,e.h,e.p,e.r,[e.L*1.16+rs*.2,1,e.W*1.42+rs*.5]); bij(VLEK,ve);
      stand(ve,e.X,e.Y+.012,e.Z,e.h,e.p,e.r,[e.L*1.16,1,e.W*1.42]); bij(VLEK,ve);
    }
    uploadAutos(VLEK, ververs ? 0 : vasteVlekken, VLEK.count);
    if (FV && (teller++ % 4 === 0 || Math.hypot(cx - vorige.x2, cz - vorige.z2) > 1)) { vorige.x2 = cx; vorige.z2 = cz; Object.values(FV).forEach(leeg); const l = []; for (const e of FI) if (Math.abs(e.X - cx) < 170 && Math.abs(e.Z - cz) < 170 && inZicht(e, cx, cz, dx, dz, cosH, wijd)) { const d = e.d2 + hoog; if (e.t === 2) { d < 90 && bij(FV.bakf, e); } else if (d < (mobiel ? 7 : 16)) l.push(e); else if (d < (mobiel ? 75 : 160)) bij(FV.ver, e); } l.sort(nd); for (const e of l) bij(FV.dicht, e) || bij(FV.ver, e); Object.values(FV).forEach(klaar); }
  };

  const FS = []; // rijden, fietsen en lopen: mod_verkeer.js

  // ---------- meeuwen en kraaien
  const uT = { value: 0 }, vogelM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide }); vogelM.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iV;uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fl=sin(uT*iV.x+iV.y)*iV.z+iV.w,ar=max(0.,abs(position.z)-.05),br=max(0.,abs(position.z)-.3);transformed.y+=ar*fl-br*(cos(uT*iV.x+iV.y)*iV.z*.8+iV.w*1.1);transformed.z*=1.-.18*abs(fl);'); }; vogelM.customProgramCacheKey = () => 'levenvogel';
  const VO = []; { const nm = mobiel ? 6 : 11, nk = mobiel ? 3 : 5, qm = voorraad(LEVEN_VORM.vogel(THREE, 1), vogelM, nm + 12), qk = voorraad(LEVEN_VORM.vogel(THREE, 0), vogelM, nk + 16); for (const [q, n, m] of [[qm, nm, 1], [qk, nk, 0]]) for (let i = 0; i < n; i++) VO.push({ q, m: new Float32Array(16), k: [1, 1, 1], v: [m ? 7.5 : 10.5, i * 2.1, .5, .1], meeuw: m, fase: i * 1.7, R: (m ? 16 : 26) + (i * 37 % 23), y: (m ? 17 : 11) + (i * 53 % (m ? 19 : 9)), w: (m ? .42 : .3) * (i % 3 ? 1 : -1), i }); }
  // Houd de vogels bij de torenspits of de molen, ook als je er met de drone omheen vliegt.
  // Zelfde twee tekenaanroepen en vleugelanimatie als de vrije zwermen.
  const torens = [[505,960,26],[246,1234,20],[355,1070,24],[-210,1320,31.28]]
    .map(([x,y,h], j) => ({ x: wx(x), z: wz(y), h, vogels: Array.from({length: mobiel ? 4 : 7}, (_,i) => {
      const meeuw = (i+j)%3 === 1, s = meeuw ? 1.28 : 1.02, fase = .55*i + j*1.83 + Math.sin(i*9)*.39;
      return { m: new Float32Array(16), k: [1,1,1], v: [meeuw ? 7.4 : 10, fase*5, .15, .12],
        q: VO[meeuw ? 0 : VO.length-1].q, schaal: [s,s,s], fase,
        r: 12 + (i*7+j)%10, hoogte: (i*3+j)%8-2, w: (j%2 ? 1 : -1)*(.325+.045*Math.cos(i*11)) };
    }) }));
  function rondToren(t, px, pz) {
    for (const c of torens) {
      if ((c.x-px)**2+(c.z-pz)**2 > 210*210) continue;
      for (const o of c.vogels) {
        const a=t*o.w+o.fase, k=Math.sign(o.w), zweef=Math.sin(.96*t+o.fase*3);
        o.v[2]=.04+.48*klem(1.7*zweef,0,1);
        stand(o, c.x+Math.cos(a)*o.r, c.h+o.hoogte+1.4*Math.sin(a*2.1), c.z+Math.sin(a)*o.r,
          Math.atan2(-Math.cos(a)*k,-Math.sin(a)*k), .035, -k*(.28+.09*zweef), o.schaal);
        bij(o.q,o);
      }
    }
  }
  const zwerm = { m: [40, -60], k: [-70, 50] }, vlieg = (dt, S) => { const t = uT.value, px = wx(S.x), pz = wz(S.y), g = S.h || 1; for (const [s, r] of [['m', 60], ['k', 80]]) { const c = zwerm[s], dx = px + Math.cos(t * .021 + (s === 'm' ? 0 : 2)) * r - c[0], dz = pz + Math.sin(t * .017 + (s === 'm' ? 1 : 3)) * r - c[1], l = Math.hypot(dx, dz); if (l > 400) { c[0] += dx; c[1] += dz; } else { c[0] += dx * Math.min(1, dt * .06); c[1] += dz * Math.min(1, dt * .06); } } leeg(VO[0].q); leeg(VO[VO.length - 1].q); for (const o of VO) { const c = o.meeuw ? zwerm.m : zwerm.k, h = t * o.w + o.fase, r = o.R * (1 + .35 * Math.sin(t * .11 + o.fase * 3)), X = c[0] + Math.cos(h) * r + Math.sin(o.i * 9) * 18, Z = c[1] + Math.sin(h) * r + Math.cos(o.i * 7) * 18, zweef = o.meeuw && Math.sin(t * .37 + o.fase * 2) > -.1, k = Math.sign(o.w), hd = Math.atan2(-(Math.cos(h) * k), -Math.sin(h) * k); o.zw = o.zw === undefined ? (zweef ? 0 : 1) : o.zw + klem((zweef ? 0 : 1) - o.zw, -dt * 2, dt * 2); o.v[2] = .04 + .55 * o.zw; o.v[3] = .16; stand(o, X, g + o.y + Math.sin(t * .5 + o.fase) * 1.5, Z, hd, .05, k * -.38, o.meeuw ? [1.25, 1.25, 1.25] : [1.05, 1.05, 1.05]); bij(o.q, o); } rondToren(t,px,pz); klaar(VO[0].q); klaar(VO[VO.length - 1].q); };
  // zittende vogels op nokken (hoogte uit het hoogtemodel)
  const vast = (geo, m, l, afstand, schaduw) => { if (!l.length) return null; const q = voorraad(geo, m, l.length, schaduw); for (const e of l) bij(q, e); q.count = l.length; klaar(q); q.computeBoundingSphere(); q.frustumCulled = true; q.userData.lijst = l; q.userData.ver = afstand; q.visible = false; return q; };
  const VASTE = [], ZIT = D.rest.zit || []; for (const s of [0, 1]) for (let i = 0; i < ZIT.length; i += 40) { const l = ZIT.slice(i, i + 40).filter(z => z[4] === s).map(z => { const e = { m: new Float32Array(16), k: [1, 1, 1], v: [0, 0, 0, 0] }; stand(e, wx(z[0]), z[2], wz(z[1]), z[3], 0, 0, s ? [1.2, 1.2, 1.2] : [.8, .8, .8]); return e; }); const q = vast(LEVEN_VORM.vogel(THREE, s, true), vogelM, l, mobiel ? 70 : 130); q && VASTE.push([q, l.reduce((p, e) => p + e.m[12], 0) / l.length, l.reduce((p, e) => p + e.m[14], 0) / l.length]); }
  // ---------- katten: zitten stil, de kop draait mee met wie voorbijkomt
  const KL_ = (D.rest.kat || []).slice(); for (const [i, kl] of D.rest.katauto || []) { const e = AU[i], T = maatVan(e.t), lx = T.xc + .32, ly = LEVEN_AUTO.kap(e.t, lx) - .004, c = Math.cos(e.h), s = Math.sin(e.h); KL_.push([e.x + c * lx * e.s[0], e.y + s * lx * e.s[0], e.Y + ly * e.s[1] + Math.sin(e.p) * lx, e.h + 1.1, kl, e]); }
  const KA = KL_.map(([x, y, z, h, kl, op]) => { const e = { op, X: wx(x), Y: z, Z: wz(y), h, kop: h, m: new Float32Array(16), k: KW.set(kl).toArray(), v: [0, 0, 0, 0] }; stand(e, e.X, e.Y, e.Z, h, 0, 0, [1, 1, 1]); return e; }), KV = KA.length ? [voorraad(LEVEN_VORM.kat(THREE), mat.lak, KA.length, true), voorraad(LEVEN_VORM.katKop(THREE), mat.lak, KA.length, true)] : null, kp = { m: new Float32Array(16), v: [0, 0, 0, 0] };
  const katten = (dt, S) => { if (!KV) return; KV.forEach(leeg); const px = wx(S.x), pz = wz(S.y); for (const e of KA) { if (e.op?.weg) continue; const d = Math.hypot(e.X - px, e.Z - pz); if (d > 45) continue; const naar = Math.atan2(-(pz - e.Z), px - e.X), w = ((naar - e.h + 9.42478) % 6.28318) - 3.14159, doel = d < 14 && Math.abs(w) < 1.7 ? klem(w, -1.35, 1.35) : Math.sin(uT.value * .23 + e.X) * .7; e.dr = (e.dr || 0) + (doel - (e.dr || 0)) * Math.min(1, dt * 3.5); bij(KV[0], e); const c = Math.cos(e.h), q = Math.sin(e.h); kp.k = e.k; stand(kp, e.X + c * .05, e.Y + .335, e.Z - q * .05, e.h + e.dr, d < 14 ? .12 : 0, 0, [1, 1, 1]); bij(KV[1], kp); } KV.forEach(klaar); };

  // ---------- vlaggen en wasgoed
  const doekM = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); doekM.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iV;uniform float uT;')
      .replace('#include <beginnormal_vertex>', 'float px=position.x,py=1.-position.y,fa=uT*iV.x+iV.y;vec3 objectNormal;float dz;if(iV.w<.5){dz=sin(px*7.5-fa)*.1*px+sin(px*15.-fa*1.7+py*2.)*.025*px;objectNormal=normalize(vec3(-(cos(px*7.5-fa)*.75*px+cos(px*15.-fa*1.7+py*2.)*.35*px),.12,1.));}else{float gu=.55+.45*sin(uT*.41+iV.y);dz=py*py*(.1+.16*sin(fa+px*1.6)*gu)+sin(px*9.+iV.y)*.02*py;objectNormal=normalize(vec3(-cos(px*9.+iV.y)*.2*py,.25*sin(fa+px*1.6)*gu*py,1.));}')
      .replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.z+=dz*iV.z;if(iV.w<.5){transformed.y-=px*px*.16+sin(px*5.-fa)*.03*px;transformed.x*=.94;}'); 
    // Tegenlicht door een enkele laag stof. Houd de naden donkerder.
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>', `
#if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
    vec3 blik=normalize(vViewPosition);
    float inkijk=smoothstep(.08,.98,dot(blik,-directLight.direction));
    float baan=.5+.5*cos(luWp.y*24.+luWp.x*6.+luWp.z*5.);
    float zoom=smoothstep(.0,.32,abs(dot(normal,blik)));
    outgoingLight+=directLight.color*diffuseColor.rgb*inkijk*zoom*(.091+.046*baan)*vec3(1.,.84,.61);
#endif
#include <opaque_fragment>`);
  }; doekM.customProgramCacheKey = () => 'levendoek2';
  { const l = [], B = (x, y) => bak(x, y, 'metaal', 2), grijs = [.5, .51, .52]; for (const [x, y, h, w, hg, kl] of D.rest.vlag || []) { const z = hoogte(x, y); if (z === null) continue; staaf(B(x, y), [x, y, z - .1], [x, y, z + h], .075, [.75, .75, .74]); doos(B(x, y), x, y, z + h, z + h + .07, 0, .1, .1, [.55, .45, .2]); /* Het verticale doek van de Klimroos zit in mod_winkels. */ if(x===443.3 && y===1267.6)continue; const e = { m: new Float32Array(16), k: KW.set(kl).toArray(), v: [5.2 + (x % 1), x * 3.1, 1, 0] }; stand(e, wx(x), z + h - hg - .15, wz(y), D.rest.wind, 0, 0, [w, hg, w]); l.push(e); }
    for (const w of D.rest.was || []) { const [x, y, z, h, n] = w, c = Math.cos(h), s = Math.sin(h), L = n * .62 + .5, a = [x - c * L / 2, y - s * L / 2], b = [x + c * L / 2, y + s * L / 2]; for (const p of [a, b]) staaf(B(x, y), [...p, z - .05], [...p, z + 1.95], .05, grijs); staaf(B(x, y), [...a, z + 1.86], [...b, z + 1.86], .008, [.6, .62, .6]); for (let i = 0; i < n; i++) { const r = (Math.sin(x * 13 + i * 7.7) + 1) / 2, br = .36 + r * .26, ho = [.62, .95, .42, 1.15, .55][(i + ((x * 10) | 0)) % 5], u = -L / 2 + .3 + i * .62, e = { m: new Float32Array(16), k: KW.set(['#e8e6e0', '#c9d3dc', '#39506e', '#b45a52', '#dcd2b8', '#5d6b5c', '#f0eeea', '#8a8f98'][(i * 3 + ((y * 10) | 0)) % 8]).toArray(), v: [1.7 + r * .7, i * .9 + x, 1 / .5, 1] }; stand(e, wx(x + c * u), z + 1.87 - ho, wz(y + s * u), h, 0, 0, [br, ho, .5]); l.push(e); } }
    for (let i = 0; i < l.length; i += 60) { const g = new THREE.PlaneGeometry(1, 1, mobiel ? 10 : 16, 5).translate(.5, .5, 0), deel = l.slice(i, i + 60), q = vast(g, doekM, deel, mobiel ? 110 : 260); q && VASTE.push([q, deel.reduce((p, e) => p + e.m[12], 0) / deel.length, deel.reduce((p, e) => p + e.m[14], 0) / deel.length]); } }
  // steigertje
  for (const [x, y, z, h, l, hg] of D.rest.steiger || []) { const c = Math.cos(h), s = Math.sin(h), B = bak(x, y, 'metaal', 2), H = bak(x, y, 'hout', 2), k = [.5, .52, .54], P = (u, v) => [x + c * u - s * v, y + s * u + c * v]; for (const u of [-l / 2, l / 2]) for (const v of [-.38, .38]) staaf(B, [...P(u, v), z], [...P(u, v), z + hg + 1], .05, k); for (let q = 2; q <= hg; q += 2) { for (const v of [-.25, 0, .25]) K.balk(H, [...P(-l / 2 - .1, v), z + q], [...P(l / 2 + .1, v), z + q], .23, .04, [.62, .5, .34], 1.7, true); for (const v of [-.38, .38]) for (const e of [.5, 1]) staaf(B, [...P(-l / 2, v), z + q + e], [...P(l / 2, v), z + q + e], .042, k); } for (const v of [-.38, .38]) staaf(B, [...P(-l / 2, v), z + .15], [...P(l / 2, v), z + hg], .04, k); for (const u of [-l / 2, l / 2]) for (let q = .4; q < hg + 1; q += .4) staaf(B, [...P(u, -.38), z + q], [...P(u, .38), z + q], .034, k); }
  // fietsrekken: beugels op een ligger
  for (const [x0, y0, x1, y1, n] of D.rest.rek || []) { const k = [.45, .47, .48], z = hoogte((x0 + x1) / 2, (y0 + y1) / 2); if (z === null) continue; const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l; for (const v of [-.3, .3]) staaf(bak(x0, y0, 'metaal', 1), [x0 + nx * v, y0 + ny * v, z + .03], [x1 + nx * v, y1 + ny * v, z + .03], .04, k); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, B = bak(x0, y0, 'metaal', 1); for (const o of [-.035, .035]) { const q = [x + (x1 - x0) / l * o, y + (y1 - y0) / l * o]; staaf(B, [q[0] - nx * .28, q[1] - ny * .28, z + .03], [q[0] - nx * .2, q[1] - ny * .2, z + .42], .014, k); staaf(B, [q[0] - nx * .2, q[1] - ny * .2, z + .42], [q[0] + nx * .12, q[1] + ny * .12, z + .42], .014, k); staaf(B, [q[0] + nx * .12, q[1] + ny * .12, z + .42], [q[0] + nx * .28, q[1] + ny * .28, z + .03], .014, k); } } }
  if (D.bots) K.bots(D.bots.a);
  const parkeren = typeof VERKEER_PARK === 'undefined' ? null :
    VERKEER_PARK.bouw(geparkeerd, D.bots?.a, e => {
      e.X = wx(e.x); e.Z = wz(e.y); stand(e, e.X, e.Y, e.Z, e.h, e.p, e.r, e.s);
    }, () => { parkeerVersie++; });
  // sprong naar een adres of plek op de kaart: geparkeerde auto's pal tussen de camera en de voordeur zijn dan even weg (ook hun botslijnen) en staan er weer zodra je 45 m verder bent
  const RUIM = [], sprongPlek = { x: 1e9, y: 1e9 };
  const zetTerug = e => { parkeerVersie++; e.weg = false; for (const [i, v] of e.bt) D.bots.a.set(v, i); };
  const ruimte = S => {
    const ver = Math.hypot(S.x - sprongPlek.x, S.y - sprongPlek.y) > 6; sprongPlek.x = S.x; sprongPlek.y = S.y;
    for (let i = RUIM.length - 1; i >= 0; i--) { const e = RUIM[i]; if (ver || Math.hypot(e.x - S.x, e.y - S.y) > 45) { zetTerug(e); RUIM.splice(i, 1); } }
    if (!ver || S.vlieg || S.drone) return; const fx = -Math.sin(S.k || 0), fy = Math.cos(S.k || 0), B = D.bots && D.bots.a;
    for (const e of AU) { if (e.rijdt || e.weg || e.los) continue; const dx = e.x - S.x, dy = e.y - S.y; if (dx * dx + dy * dy > 144) continue; const c = Math.cos(e.h), q = Math.sin(e.h); let mee = false;
      for (let u = -1; u <= 1 && !mee; u += .5) for (const v of [-1, 1]) { const px = dx + c * u * e.L / 2 - q * v * e.W / 2, py = dy + q * u * e.L / 2 + c * v * e.W / 2, lang = px * fx + py * fy, dwars = Math.abs(px * fy - py * fx); if (lang > -1.2 && lang < 9.5 && dwars < .8 + Math.max(0, lang) * .62) { mee = true; break; } }
      if (!mee) continue; parkeerVersie++; e.weg = true; e.bt = []; RUIM.push(e);
      if (B) for (let i = 0; i < B.length; i += 4) { const mx = (B[i] + B[i + 2]) / 200 - e.x, my = (B[i + 1] + B[i + 3]) / 200 - e.y; if (mx * mx + my * my > 40) continue; if (Math.abs(mx * c + my * q) < e.L / 2 + .15 && Math.abs(my * c - mx * q) < e.W / 2 + .15) { e.bt.push([i, B.slice(i, i + 4)]); B.fill(9e8, i, i + 4); } } }
  };

  const lampen = n => { mat.U.lampV.value = .22 + n * 1.1; mat.U.lampA.value = .12 + n * .9; vlekM.opacity = .78 - .26 * n; }; lampen(0); K.opUur.push(lampen);
  const GEL = levenGeluid(K, D, { RIJ, zwerm, uT }); K.geluid = GEL;
  let sp = false, tz = 0; K.opFrame.push((dt, S, cam) => { uT.value += dt; if (!sp) sp = !!spiegel(); if ((tz -= dt) < 0) { tz = 2; const z = zonL(); if (z) zr.copy(z.position).sub(z.target.position).normalize(); } ruimte(S); vlieg(dt, S); katten(dt, S); const px = cam.position.x, pz = cam.position.z; for (const [q] of VASTE) { const c = q.boundingSphere; q.visible = Math.hypot(c.center.x - px, c.center.z - pz) - c.radius < q.userData.ver; } GEL.beeld(dt, S, cam); });
  // Vul de wagenbuffers pas na het plaatsen van de inzittenden. Bewaar
  // de geregistreerde functie inclusief de perceelcontrole van leven.
  K.opFrame.push((_, S, cam) => kies(S, cam));
  const wagens = K.opFrame[K.opFrame.length - 1];
  const naVerkeer = () => {
    const i = K.opFrame.indexOf(wagens);
    if (i < 0 || i === K.opFrame.length - 1) return;
    K.opFrame.splice(i, 1);
    K.opFrame.splice(K.opFrame.length, 0, wagens);
  };
  K.leven = { AU, RIJ, FS, VO, KA, FI, mat, RUIM, parkeren, naVerkeer }; // voor tests
  spoelBak();
} });
