// Zet de verwerkte kaartdata om in 3D. KERN: terrein, muren, daken, hoogte, botsen en gereedschap (K) voor de modules (mod_*.js).
// Kaart: x = oost, y = noord in meters (RD min 66000 / 382000), z = hoogte t.o.v. NAP. Wereld: X = x - CX, Y = z, Z = CY - y.
'use strict';
const CX = 400, CY = 1150, wx = x => x - CX, wz = y => CY - y;
const MODS = []; // elke module: { naam, data: ['bestand.json'], async bouw(K, data) }
const bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const LOD = []; // [mesh, kaart x, kaart y, straal, zichtafstand]
const zicht = (m, d, x, y) => { const s = m.isInstancedMesh ? (m.computeBoundingSphere(), m.boundingSphere) : (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); LOD.push([m, x ?? s.center.x + CX, y ?? CY - s.center.z, s.radius, d]); return m; }; // x,y = plek op de kaart, nodig als de mesh in een verplaatste groep zit
const OVER = new Set(), weg = (m, w) => m.traverse ? m.traverse(o => { o.luWeg = w; }) : 0; // objecten die nu verschijnen of verdwijnen
const zachtZet = (m, aan, wacht = 0) => { m.luWacht = wacht; if (m.luDoel === aan || (m.luDoel === undefined && m.visible === aan)) return; m.luDoel = aan; if (aan && !m.visible) { weg(m, 1); m.visible = true; } OVER.add(m); };
const adem = () => new Promise(r => setTimeout(r, 0));


async function bouwWereld(TER, GEB, scene, meld, mobiel, grond = self.maakGrond) {
  // GEB = gebouwen3d.json (muren); daken3d.json gaat via K.vlakkenGebouw(lijst) in mod_daken.js
  const kleuren = l => l.map(h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }), PAL = kleuren(GEB[0].kleuren); GEB = GEB.slice(1);
  const { M, L, TINT, NAAR, MAAT } = maakMaterialen(mobiel), kernK = { adem, zacht: zachtZet }; // kernK = het gereedschap K voor de modules
  // ---------- vlakken uitpakken
  const pak = d => { const q = new Uint16Array(bytes(d.p).buffer), P = new Float32Array(d.n * 3), h = d.hs || .002; for (let i = 0; i < d.n; i++) { P[i * 3] = wx(d.x + q[i * 3] * d.s); P[i * 3 + 1] = q[i * 3 + 2] * h - 6; P[i * 3 + 2] = wz(d.y + q[i * 3 + 1] * d.s); } const ib = bytes(d.i), I = d.n > 65535 ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer); return [P, I]; };
  const geo = (P, I, U, C, N, V) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (V) g.setAttribute('voet', new THREE.BufferAttribute(V, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); N ? g.setAttribute('normal', new THREE.BufferAttribute(N, 3)) : g.computeVertexNormals(); return g; };
  let t0 = performance.now(), n0 = 0;
  // terrein.json: per klasse en blok; grond gaat naar mod_grond.js (luchtfoto + detail), water en muurtjes zijn gewone meshes
  const STUK = [], vast = q => { q.updateMatrix(); q.matrixAutoUpdate = false; return q; }, WATER = new Map(); // water per blok van 500 m samen: los waren het ruim twintig tekenaanroepen per beeld
  for (const d of TER) {
    const [P, I] = pak(d), m = NAAR[d.m] || d.m, s = MAAT[m] || 3;
    if (d.m === 'water' || d.m === 'muurtje') {
      const U = new Float32Array(d.n * 2), C = new Float32Array(d.n * 3).fill(1); for (let i = 0; i < d.n; i++) { U[i * 2] = (P[i * 3] + CX) / s; U[i * 2 + 1] = (CY - P[i * 3 + 2]) / s; }
      if (d.m === 'muurtje') for (let i = 0; i < d.n; i++) { U[i * 2] = (P[i * 3] + P[i * 3 + 2]) / 1.76; U[i * 2 + 1] = P[i * 3 + 1] / 1.75; }
      if (d.m === 'water') { const k = Math.floor(d.x / 500) + ',' + Math.floor(d.y / 500); if (!WATER.has(k)) WATER.set(k, []); WATER.get(k).push([P, I, U]); }
      else { const q = vast(new THREE.Mesh(geo(P, I, U, C), M.muurtje)); q.receiveShadow = q.castShadow = true; q.name = d.m; scene.add(q); continue; }
    }
    STUK.push({ k: d.m, b: Math.floor((d.x + 110) / 250) + ',' + Math.floor((d.y + 110) / 250) + ',' + (d.s > .011), P, I, h: d.h ? bytes(d.h) : null, d: d.d ? new Uint16Array(bytes(d.d).buffer) : null, o: d.o });
    if (performance.now() - t0 > 60) { meld('Straten, tuinen en sloten neerleggen', 55 + 6 * (n0 / TER.length)); await adem(); t0 = performance.now(); } n0++;
  }
  for (const l of WATER.values()) { const nv = l.reduce((n, p) => n + p[0].length / 3, 0), P = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(l.reduce((n, p) => n + p[1].length, 0)); let v = 0, i = 0;
    for (const [p, ix, u] of l) { P.set(p, v * 3); U.set(u, v * 2); for (const j of ix) I[i++] = j + v; v += p.length / 3; }
    const q = vast(new THREE.Mesh(geo(P, I, U, new Float32Array(nv * 3).fill(1)), M.water)); q.receiveShadow = true; q.name = 'water'; scene.add(q); }
  const vlakkenGebouw = async (GEB, PAL, tekst, van) => { n0 = 0; const uit = [];
  for (const d of GEB) {
    const [P, I] = pak(d), S = d.k ? bytes(d.k) : null, F = d.g ? bytes(d.g) : null, U = new Float32Array(d.n * 2), C = new Float32Array(d.n * 3), N = new Float32Array(d.n * 3), V = new Float32Array(d.n), dak = 'pan plat golf paneel'.includes(d.m), nummers = { muur: [1.76, 1.75], pan: [2.4, 2.38], golf: [1.2, 1.2], damwand: [1.2, 1.2], plank: [1.7, 1.7], plat: [4, 4], glad: [2, 2], paneel: [1.05, 1.7] }[d.m];
    const F_ = new Uint16Array(bytes(d.f).buffer), bij = new Uint32Array(d.n); { let v = 0; F_.forEach((n, g) => { for (let i = 0; i < n; i++) bij[v++] = g; }); } const NN = new Float32Array(F_.length * 3); // één zuivere normaal per vlak
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], g = bij[I[t]] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; NN[g] += uy * vz - uz * vy; NN[g + 1] += uz * vx - ux * vz; NN[g + 2] += ux * vy - uy * vx; }
    for (let g = 0; g < NN.length; g += 3) { const l = Math.hypot(NN[g], NN[g + 1], NN[g + 2]) || 1; NN[g] /= l; NN[g + 1] /= l; NN[g + 2] /= l; if (!dak && Math.abs(NN[g + 1]) < .1) { NN[g + 1] = 0; const m = Math.hypot(NN[g], NN[g + 2]); NN[g] /= m; NN[g + 2] /= m; } }
    for (let i = 0; i < d.n; i++) { const g = bij[i] * 3; N[i * 3] = NN[g]; N[i * 3 + 1] = NN[g + 1]; N[i * 3 + 2] = NN[g + 2]; }
    for (let i = 0; i < d.n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], h = Math.hypot(nx, nz); let u, v;
      if (h < .12) { u = x; v = -z; } else { const rx = nz / h, rz = -nx / h; u = x * rx + z * rz; v = dak ? y / Math.max(h, .1) : y; }
      U[i * 2] = u / nummers[0]; U[i * 2 + 1] = v / nummers[1]; const k = PAL[S ? S[i] : 0]; C[i * 3] = k[0]; C[i * 3 + 1] = k[1]; C[i * 3 + 2] = k[2]; V[i] = F ? F[i] / 20 : 9;
    }
    const q = vast(new THREE.Mesh(geo(P, I, U, C, N, V), M[d.m])); q.castShadow = d.m !== 'paneel'; q.receiveShadow = true; scene.add(q); uit.push(q);
    if (n0++ % 4 === 0) { meld(tekst, van + 6 * (n0 / GEB.length)); await kernK.adem(); }
  }
  return uit; };
  await vlakkenGebouw(GEB, PAL, 'Huizen optrekken', 67);

  // ---------- bakken voor losse vormen
  class Bak { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.v = []; this.k = 0; }
    vier(a, b, c, d, N, uv, k, voet = 9, boven = voet) { const i = this.k; for (const [q, u, v] of [[a, uv[0], uv[1]], [b, uv[2], uv[1]], [c, uv[2], uv[3]], [d, uv[0], uv[3]]]) { this.p.push(q[0], q[1], q[2]); this.n.push(N[0], N[1], N[2]); this.u.push(u, v); this.c.push(k[0], k[1], k[2]); } this.v.push(voet, voet, boven, boven); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); this.k += 4; }
    mesh(m) { return new THREE.Mesh(geo(new Float32Array(this.p), this.k > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), new Float32Array(this.u), new Float32Array(this.c), new Float32Array(this.n), new Float32Array(this.v)), m); } }
  // Tuinen, winkels en losse gevelonderdelen leveren alleen vierhoeken aan.
  // Bewaar tot het samenvoegen per vlak vier punten en maar één
  // normaal, kleur en UV-rechthoek. De gewone Bak blijft
  // beschikbaar voor modules die hoekpunten achteraf nog aanpassen.
  class Vlakkenbak {
    constructor() { this.k = 0; this.delen = []; this.vol = 0; this.ruimte = 0; }
    vier(a, b, c, d, N, uv, k, voet = 9, boven = voet) {
      if (this.vol === this.ruimte) {
        this.ruimte = Math.min(2048, this.ruimte ? this.ruimte * 2 : 32);
        this.blad = new Float32Array(this.ruimte * 24);
        this.delen.push(this.blad); this.vol = 0;
      }
      const q = this.blad, i = this.vol++ * 24;
      q[i] = a[0]; q[i+1] = a[1]; q[i+2] = a[2];
      q[i+3] = b[0]; q[i+4] = b[1]; q[i+5] = b[2];
      q[i+6] = c[0]; q[i+7] = c[1]; q[i+8] = c[2];
      q[i+9] = d[0]; q[i+10] = d[1]; q[i+11] = d[2];
      q[i+12] = N[0]; q[i+13] = N[1]; q[i+14] = N[2];
      q[i+15] = uv[0]; q[i+16] = uv[1]; q[i+17] = uv[2]; q[i+18] = uv[3];
      q[i+19] = k[0]; q[i+20] = k[1]; q[i+21] = k[2]; q[i+22] = voet; q[i+23] = boven;
      this.k += 4;
    }
    // Enkele gebogen muurtjes hebben per hoekpunt een eigen positie op de steenkaart.
    uvLaatste(uv) { (this.apart ??= []).push([this.k*2-8, uv]); }
    mesh(m) {
      const n = this.k, P = new Float32Array(n*3), N = new Float32Array(n*3), U = new Float32Array(n*2);
      const C = new Float32Array(n*3), V = new Float32Array(n), I = n > 65535 ? new Uint32Array(n*3/2) : new Uint16Array(n*3/2);
      let i = 0;
      for (const q of this.delen) {
        const einde = q === this.blad ? this.vol * 24 : q.length;
        for (let j = 0; j < einde; j += 24, i += 4) {
          const u = i*2, k = i*3/2;
          for (let t = 0; t < 4; t++) {
            const w = (i+t)*3, z = j+t*3;
            P[w] = q[z]; P[w+1] = q[z+1]; P[w+2] = q[z+2];
            N[w] = q[j+12]; N[w+1] = q[j+13]; N[w+2] = q[j+14];
            C[w] = q[j+19]; C[w+1] = q[j+20]; C[w+2] = q[j+21];
            V[i+t] = q[j+(t<2 ? 22 : 23)];
          }
          U[u] = U[u+6] = q[j+15]; U[u+1] = U[u+3] = q[j+16];
          U[u+2] = U[u+4] = q[j+17]; U[u+5] = U[u+7] = q[j+18];
          I[k] = I[k+3] = i; I[k+1] = i+1; I[k+2] = I[k+4] = i+2; I[k+5] = i+3;
        }
      }
      if (this.apart) { for (const [offset, uv] of this.apart) U.set(uv,offset); this.apart = null; }
      this.blad = null; this.delen.length = 0; this.k = this.vol = this.ruimte = 0;
      return new THREE.Mesh(geo(P,I,U,C,N,V),m);
    }
  }
  let blok = new Map(); const bak = (x, y, m, fijn = 0, vlakken = false) => { const q = !mobiel && m === 'tuinA' ? (fijn === 1 ? 122 : 300) : fijn === 1 ? 95 : 230, k = Math.floor(x / q) + ',' + Math.floor(y / q) + ',' + m + fijn + (vlakken ? 'v' : ''); let b = blok.get(k); if (!b) { blok.set(k, b = vlakken ? new Vlakkenbak() : new Bak()); b.m = m; b.d = [9e9, mobiel ? 95 : 140, mobiel ? 330 : 520][fijn]; } return b; }, WIT = [1, 1, 1];
  const P3 = (x, y, z) => [wx(x), z, wz(y)], N3 = (x, y, z) => [x, z, -y], maal = (k, f) => [k[0] * f, k[1] * f, k[2] * f];

  const BM = { glad: 'glad', hout: 'hout', heg: 'heg', steen: 'muur', beton: 'beton', metaal: 'metaal' }, BS = { glad: 1, hout: 1.7, heg: 1.25, steen: 1.75, beton: 1.6, metaal: 1 };
  const balk = (B, a, b, w, h, k, s, onder) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, rx = dx / l, ry = dy / l, mx = -ry * w / 2, my = rx * w / 2, u = (a[0] * rx + a[1] * ry) / s, L_ = l / s, H = h / s, p = (q, m, o) => P3(q[0] + mx * m, q[1] + my * m, q[2] - o);
    B.vier(p(a, -1, h), p(b, -1, h), p(b, -1, 0), p(a, -1, 0), N3(ry, -rx, 0), [u, 0, u + L_, H], k); B.vier(p(b, 1, h), p(a, 1, h), p(a, 1, 0), p(b, 1, 0), N3(-ry, rx, 0), [u, 0, u + L_, H], k); B.vier(p(a, -1, 0), p(b, -1, 0), p(b, 1, 0), p(a, 1, 0), [0, 1, 0], [u, 0, u + L_, w / s], k);
    B.vier(p(a, 1, h), p(a, -1, h), p(a, -1, 0), p(a, 1, 0), N3(-rx, -ry, 0), [0, 0, w / s, H], k); B.vier(p(b, -1, h), p(b, 1, h), p(b, 1, 0), p(b, -1, 0), N3(rx, ry, 0), [0, 0, w / s, H], k); if (onder) B.vier(p(a, 1, h), p(b, 1, h), p(b, -1, h), p(a, -1, h), [0, -1, 0], [0, 0, 1, 1], k);
  };
  const doos = (B, x, y, z0, z1, hoek, w, d, k, s = 1) => { const c = Math.cos(hoek) * d / 2, q = Math.sin(hoek) * d / 2; balk(B, [x - c, y - q, z1], [x + c, y + q, z1], w, z1 - z0, k, s, true); };
  const staaf = (B, a, b, w, k) => { const A = new THREE.Vector3(...P3(...a)), C = new THREE.Vector3(...P3(...b)), d = C.clone().sub(A).normalize(), u = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), r = d.clone().cross(u).normalize().multiplyScalar(w / 2), t = r.clone().cross(d).normalize().multiplyScalar(w / 2), q = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => r.clone().multiplyScalar(i).addScaledVector(t, j)); for (let i = 0; i < 4; i++) { const e = q[i], f = q[(i + 1) % 4], n = e.clone().add(f).normalize(); B.vier(A.clone().add(f).toArray(), A.clone().add(e).toArray(), C.clone().add(e).toArray(), C.clone().add(f).toArray(), n.toArray(), [0, 0, 1, 1], k); } };
  // ---------- hoogte van de grond
  // Het talud in het water (o, zie src/grond_oever.py) telt niet mee: de gemeten hoogte blijft de gemeten hoogte.
  // Alle driehoeken in een vast rooster van 9 m (aantallen, dan vullen): weinig geheugen en geen rommel tijdens het lopen.
  // Pandcoördinaten op het kaartblad lopen van -2000 tot +2000. In
  // wereldcoördinaten is dat -2400 tot +1600. Behoud de bestaande
  // celgrenzen door alleen hele kolommen van 9 m toe te voegen.
  const HQ = 9, HX = -2416, HZ = -1300, HB = 450, HD = 290, hN = new Uint32Array(HB * HD + 1); const HS = STUK.filter(s => !s.o); let hT = 0, hP = 0; for (const { P, I } of HS) { hT += I.length; hP += P.length; }
  // Eén byte per driehoek naast de bestaande hoogte-index. Zo is
  // het materiaal ook op smalle paadjes en dijkranden eenduidig.
  const TP=new Float32Array(hP),TI=new Uint32Array(hT);
  const hKlasse=new Uint8Array(hT/3),hNamen=[...new Set(HS.map(s=>s.k))];
  if(hNamen.length>255)throw new Error('Meer dan 255 grondsoorten');
  {
    let v=0,q=0;
    for(const {P,I,k} of HS){
      TP.set(P,v*3);
      hKlasse.fill(hNamen.indexOf(k),q/3,(q+I.length)/3);
      for(let i=0;i<I.length;i++)TI[q++]=I[i]+v;
      v+=P.length/3;
    }
  }
  const cellen = f => { for (let t = 0; t < hT; t += 3) { const a = TI[t] * 3, b = TI[t + 1] * 3, c = TI[t + 2] * 3; if (Math.abs((TP[b] - TP[a]) * (TP[c + 2] - TP[a + 2]) - (TP[c] - TP[a]) * (TP[b + 2] - TP[a + 2])) < 1e-4) continue; const i0 = Math.max(0, Math.floor((Math.min(TP[a], TP[b], TP[c]) - HX) / HQ)), i1 = Math.min(HB - 1, Math.floor((Math.max(TP[a], TP[b], TP[c]) - HX) / HQ)), j0 = Math.max(0, Math.floor((Math.min(TP[a + 2], TP[b + 2], TP[c + 2]) - HZ) / HQ)), j1 = Math.min(HD - 1, Math.floor((Math.max(TP[a + 2], TP[b + 2], TP[c + 2]) - HZ) / HQ)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(i * HD + j, t); } };
  cellen(k => { hN[k + 1]++; }); for (let i = 0; i < HB * HD; i++) hN[i + 1] += hN[i]; await adem(); const hL = new Uint32Array(hN[HB * HD]), hV = hN.slice(); cellen((k, t) => { hL[hV[k]++] = t; }); await adem();
  const grondpunt = (x,y,monster) => {
    if(monster)monster.soort=null;
    const X = x - CX, Z = CY - y, i = Math.floor((X - HX) / HQ), j = Math.floor((Z - HZ) / HQ); if (!(i >= 0 && j >= 0 && i < HB && j < HD)) return null; let h = -99; const k = i * HD + j;
    for (let q = hN[k], e = hN[k + 1]; q < e; q++) { const t = hL[q], a = TI[t] * 3, b = TI[t + 1] * 3, c = TI[t + 2] * 3, ux = TP[b] - TP[a], uz = TP[b + 2] - TP[a + 2], vx = TP[c] - TP[a], vz = TP[c + 2] - TP[a + 2], px = X - TP[a], pz = Z - TP[a + 2], d = ux * vz - uz * vx, s = (px * vz - pz * vx) / d, r = (ux * pz - uz * px) / d; if (s >= -.001 && r >= -.001 && s + r <= 1.001) { const w = TP[a + 1] + s * (TP[b + 1] - TP[a + 1]) + r * (TP[c + 1] - TP[a + 1]); if(w>h){h=w;if(monster)monster.soort=hNamen[hKlasse[(t/3)|0]];} } }
    return h > -50 ? h : null;
  };
  const hoogte=(x,y)=>grondpunt(x,y,null);

  // rijen getallen uit json: { naam, b: breedte, d: base64 Int32 }
  const rij = d => ({ b: d.b, a: new Int32Array(bytes(d.d).buffer) });
  // vlakken uit json in hetzelfde formaat als terrein.json, voor bestrating en gras in de tuinen
  const legVlak = (d, afstand = 9e9, mat) => { const [P, I] = pak(d), m = NAAR[d.m] || d.m, s = MAAT[m] || 3, U = new Float32Array(d.n * 2), C = new Float32Array(d.n * 3), k = new THREE.Color(TINT[d.m] || '#ffffff'); for (let i = 0; i < d.n; i++) { U[i * 2] = (P[i * 3] + CX) / s; U[i * 2 + 1] = (CY - P[i * 3 + 2]) / s; C[i * 3] = k.r; C[i * 3 + 1] = k.g; C[i * 3 + 2] = k.b; } const q = vast(new THREE.Mesh(geo(P, I, U, C), mat || M[m])); q.receiveShadow = true; scene.add(q); if (afstand < 9e8) zicht(q, afstand); return q; };
  // alles wat met bak(...) is gevuld als meshes in de scene zetten; aanroepen aan het eind van elke module
  // In een keer, of in tijdschijven als app.js K.spoelt op een belofte heeft gezet (K.spoelt is dan klaar als alles staat).
  const spoelBak = () => { const l = [...blok.values()].filter(b => b.k); blok = new Map(); const zet = b => { const q = vast(b.mesh(M[b.m])); q.castShadow = !['glas', 'etalageruit', 'licht', 'nummer'].includes(b.m); q.receiveShadow = true; scene.add(q); if (b.d < 9e8) zicht(q, b.d); }; if (!kernK.spoelt) { l.forEach(zet); return; } return kernK.spoelt = kernK.spoelt.then(async () => { for (const b of l) { zet(b); await kernK.adem(); } }); };
  const rasters = [];
  Object.assign(kernK, { THREE, scene, M, L, TEX, PAL, WIT, MAAT, kleuren, mobiel, meld, adem, zicht, Bak, bak, balk, doos, staaf, BM, BS, P3, N3, maal, rij, legVlak, vlakkenGebouw, spoelBak, hoogte, grondpunt, wx, wz, CX, CY, opUur: [], opFrame: [],
    bots: (a, groen = false) => { const f = maakBots(a, groen); f.groen = groen; rasters.push(f); } }); // a = Int32Array [x0,y0,x1,y1,...] in cm
  // VOORUIT KIJKEN: bij snelheid schuift het middelpunt van "wat is dichtbij" mee in de rijrichting (gras, bladhuid, tuintegels, schuttingplanken,
  // boompjes in de polder), zodat alles ruim voor je al staat. K.rijZicht = verschuiving in wereldmeters (x, z) en de snelheid v in m/s. Staat vooraan in opFrame.
  // K.voor is de modulehaak van mod_perceel. Volg de speler, niet de zwaai van de volgcamera.
  {
    const voor = kernK.rijZicht = { x: 0, z: 0, v: 0 };
    let px, pz, vx = 0, vz = 0;
    kernK.opFrame.push((dt, S) => {
      const x = wx(S.x), z = wz(S.y), dx = x - px, dz = z - pz;
      px = x; pz = z;
      if (!(dt > 0) || !Number.isFinite(dx + dz) || S.drone > 3 || dx*dx + dz*dz > (1 + dt*135)**2) {
        vx = vz = 0;
      } else {
        const a = 1 - Math.exp(-dt * 5);
        vx += (dx / dt - vx) * a; vz += (dz / dt - vz) * a;
      }
      const v = Math.hypot(vx, vz), afstand = Math.min(mobiel ? 9 : 22, Math.max(0, v - 5.6) * .95);
      voor.x = vx * afstand / (v || 1); voor.z = vz * afstand / (v || 1); voor.v = v;
    });
  }
  if (grond) { meld('Luchtfoto op de grond leggen', 62); await grond(kernK, STUK); }
  return Object.assign(kernK, { stoot(x, y, R, doorGroen = false) { let r = false; for (let i = 0; i < 2; i++) for (const f of rasters) { if (doorGroen && f.groen) continue; const q = f(x, y, R); x = q[0]; y = q[1]; r = r || q[2]; } const park = kernK.leven?.parkeren;
    if (doorGroen !== 2 && park?.los.length) {
      const q = park.stoot(x, y, R);
      if (q[2]) return q;
    }
    return [x, y, r]; }, lod(x, y, f = 1, zacht = false) { for (const [m, a, b, r, d] of LOD) { const was = m.luDoel ?? m.visible, aan = Math.hypot(a - x, b - y) - r < d * f * (zacht && was ? 1.05 : 1);
      if (!zacht || !m.traverse) { m.visible = aan; m.luDoel = aan; if (OVER.delete(m) || m.luWeg) weg(m, 0); continue; }
      if (aan === was) continue; m.luDoel = aan; if (aan && !m.visible) { weg(m, 1); m.visible = true; } OVER.add(m); } },
    overgang(dt) { for (const m of OVER) { if (m.luWacht > 0) { m.luWacht -= dt; continue; } const w = Math.max(0, Math.min(1, (m.luWeg || 0) + (m.luDoel ? -dt : dt) / .5)); weg(m, w); if (m.luDoel ? w <= 0 : w >= 1) { OVER.delete(m); if (!m.luDoel) m.visible = false; } } } }); // zacht verschijnen en verdwijnen in een halve seconde
}

// Botsen: een cirkel langs echte muren, hekken, auto's en slootkanten schuiven
function maakBots(a) {
  const Q = 7, r = new Map(), K = (i, j) => i * 5003 + j;
  for (let i = 0; i < a.length; i += 4) { const x0 = a[i] / 100, y0 = a[i + 1] / 100, x1 = a[i + 2] / 100, y1 = a[i + 3] / 100, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)), k = new Set(); for (let t = 0; t <= n; t++) { const x = x0 + (x1 - x0) * t / n, y = y0 + (y1 - y0) * t / n; for (const e of [-.6, .6]) for (const f of [-.6, .6]) k.add(K(Math.floor((x + e) / Q), Math.floor((y + f) / Q))); } for (const q of k) { let v = r.get(q); if (!v) r.set(q, v = []); v.push(i); } }
  return (x, y, R) => { let raak = false; for (let n = 0; n < 4; n++) { let best = R, bx = 0, by = 0; const v = r.get(K(Math.floor(x / Q), Math.floor(y / Q))); if (v) for (const i of v) { const ax = a[i] / 100, ay = a[i + 1] / 100, ux = a[i + 2] / 100 - ax, uy = a[i + 3] / 100 - ay, t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))), dx = x - ax - ux * t, dy = y - ay - uy * t, d = Math.hypot(dx, dy); if (d < best) { best = d; bx = dx; by = dy; } } if (best >= R) break; raak = true; const d = Math.max(best, 1e-4); x += bx / d * (R - best + .001); y += by / d * (R - best + .001); } return [x, y, raak]; };
}
