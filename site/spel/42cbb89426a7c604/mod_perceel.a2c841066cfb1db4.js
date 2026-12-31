// PERCEEL: erven die helemaal uit perceel.json komen (huis, dak, tuin, bestrating). Formaat en afspraken: src/PERCEEL.md.
//  1. self.PERCEEL_HUIS(K, p, mat) en self.PERCEEL_ERF(K, p, mat) (perceel_huis.js, perceel_erf.js) maken de meshes; hier worden ze per materiaal samengevoegd.
//  2. Wat andere modules op zo'n erf tekenen verdwijnt: samengevoegde meshes worden precies op de grens doorgesneden, instanties op schaal nul gezet,
//     ook als ze pas later of rond de speler ontstaan. Het terrein (kern) blijft liggen.
//  3. Botsen: de botslijnen van de anderen worden op de grens afgeknipt, gebouwmuren blijven, hagen en schuttingen uit de data komen erbij.
// Dit bestand staat in index.html VOOR de andere modules: het luistert mee met MODS.push. De percelen worden gebouwd vlak voor de eerste module,
// zodat er nooit een oud huis te zien is dat later wordt vervangen. Gaat een tekenaar fout, dan blijft het oude staan.
'use strict';
{
  const ALLEEN = (location.hash.match(/mods=([\w,]+)/) || [])[1], DOET = !ALLEEN || ALLEEN.split(',').includes('perceel');
  // Laden met herkansing: een hapering in het netwerk mag niet betekenen dat een heel erf ontbreekt. Bestaat een bestand niet (404), dan heeft opnieuw vragen geen zin.
  const even = ms => new Promise(r => setTimeout(r, ms)), POGINGEN = 3;
  const haalData = async () => { for (let n = 1; ; n++) { let r = null; try { r = await fetch('perceel.json'); if (r.ok) return await r.json(); } catch (e) { if (n >= POGINGEN) throw new Error('perceel.json laadt niet na ' + n + ' pogingen: ' + e.message); r = null; } if (r && (r.status < 500 || n >= POGINGEN)) throw new Error('perceel.json ' + r.status); await even(400 * n); } };
  const DATA = DOET ? haalData() : Promise.resolve(null); DATA.catch(() => { });
  const LIJSTEN = ['muren', 'daken', 'grond', 'hagen', 'planten', 'scheiding', 'dingen'], ERF = LIJSTEN.slice(2);
  const SOORT = { gevels: 'huis', bijzonder: 'huis', daken: 'dak' }, HOOG = 30, HOOGI = 10; // alles boven deze hoogte (draden, vogels) is niet van het erf

  // De tekenaars en hun materialen worden hier opgehaald zodra bekend is dat er iets te tekenen valt, tegelijk met de rest van de wereld.
  // Staat er een in index.html, dan wordt die gebruikt. Ontbreekt een tekenaar, dan blijft het oude huis of de oude tuin staan.
  // Lukt het na drie pogingen nog niet, dan komt er een duidelijke fout: 'module perceel: perceel_erf.js laadt niet ...'.
  const haal = async (naam, f, wat) => {
    for (let n = 1; n <= POGINGEN && !self[naam]; n++) {
      if (n > 1) { console.warn('perceel:', f, 'laadt niet, poging', n); await even(400 * (n - 1)); if (self[naam]) return; }
      const ok = await new Promise(r => { const e = document.createElement('script'); e.src = f; e.onload = () => r(true); e.onerror = () => { e.remove(); r(false); }; document.head.append(e); });
      if (ok && !self[naam]) { console.error('module perceel: ' + f + ' is geladen maar geeft geen ' + naam + ' (fout in dat bestand?); ' + wat); return; } }
    if (!self[naam]) console.error('module perceel: ' + f + ' laadt niet na ' + POGINGEN + ' pogingen; ' + wat); };
  let bladeren = null;
  function vooruit(werker, mobiel) {
    if (!DOET || !werker?.uit || !self.Worker || !self.OffscreenCanvas) return;
    bladeren = DATA.then(d => {
      const erven = (d?.percelen || d || []).filter(p => ERF.some(l => p[l]?.length));
      if (!erven.length) return null;
      const soorten = new Set();
      for (const p of erven) {
        for (const h of p.hagen || []) if ((h.dichtheid ?? 1) >= .8) soorten.add(h.soort || 'buxus');
        if (p.planten?.length) { soorten.add('buxus'); soorten.add('struik'); }
      }
      return werker.uit('perceel_erf.js', 'ERFBLAD', mobiel, [...soorten]);
    }).catch(e => { console.warn('perceel: blad in de hoofdlus', e); return null; });
  }
  const TEKENAARS = DATA.then(async D => { if (!D) return; if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true })); const P = D.percelen || D, h = P.some(p => p.muren?.length || p.daken?.length), e = P.some(p => ERF.some(l => p[l]?.length));
    if (h || e) await haal('PMAT', 'perceel_mat.js', 'de nagemeten huizen en tuinen worden niet getekend, daar blijft het oude staan'); await Promise.all([h && haal('PERCEEL_HUIS', 'perceel_huis.js', 'de nagemeten huizen worden niet getekend, daar blijft het oude huis staan'), e && haal('PERCEEL_ERF', 'perceel_erf.js', 'de nagemeten tuinen worden niet getekend, daar blijft de oude tuin staan')]); }).catch(() => { });

  // ============ vlakken: waar tekent een perceel zelf? soort = 'huis' (muren), 'dak', 'erf' (de rest) of 'laag'
  // (stoep en straat waar het perceel zelf de bestrating legt: daar gaat alleen weg wat plat op de grond ligt, een lantaarn blijft staan)
  // of 'groen' (daar gaat alleen weg wat de groenmodule tekent: in de nieuwste opnamen staat daar niets meer), of 'lamp' (alleen lantaarns van de straatmodule)
  // of 'naad' (10 cm over de gedeelde muur met een huis van de andere modules: daar gaan alleen dakdriehoeken weg die er helemaal in liggen, zoals een afdekstrook)
  // Elk vlak is opgedeeld in driehoeken (tegen de klok in), vindbaar via een rooster van 8 m.
  const CEL = 8, STUK = [], ROOSTER = new Map(), rk = (i, j) => i * 8009 + j; let stempel = 0;
  const doos = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
  function zone(THREE, p, soort, vlakken) {
    for (const ringen of vlakken) {
      const V = ringen.map(r => r.map(q => new THREE.Vector2(q[0], q[1]))); if (THREE.ShapeUtils.isClockWise(V[0])) V[0].reverse(); for (const g of V.slice(1)) if (!THREE.ShapeUtils.isClockWise(g)) g.reverse();
      const al = V.flat(); for (const t of THREE.ShapeUtils.triangulateShape(V[0], V.slice(1))) {
        let [a, b, c] = t.map(i => al[i]); const d = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(d) < 1e-6) continue; if (d < 0) [b, c] = [c, b];
        const s = { p, soort, v: [a.x, a.y, b.x, b.y, c.x, c.y], x0: Math.min(a.x, b.x, c.x), x1: Math.max(a.x, b.x, c.x), y0: Math.min(a.y, b.y, c.y), y1: Math.max(a.y, b.y, c.y), z0: p.maaiveld - 3, z1: p.maaiveld + HOOG, n: 0 }; STUK.push(s);
        doos.x0 = Math.min(doos.x0, s.x0); doos.x1 = Math.max(doos.x1, s.x1); doos.y0 = Math.min(doos.y0, s.y0); doos.y1 = Math.max(doos.y1, s.y1);
        for (let i = Math.floor(s.x0 / CEL); i <= Math.floor(s.x1 / CEL); i++) for (let j = Math.floor(s.y0 / CEL); j <= Math.floor(s.y1 / CEL); j++) { const k = rk(i, j); let l = ROOSTER.get(k); if (!l) ROOSTER.set(k, l = []); l.push(s); }
      }
    }
  }
  const in3 = (v, x, y) => { for (let i = 0; i < 6; i += 2) { const j = (i + 2) % 6; if ((v[j] - v[i]) * (y - v[i + 1]) - (v[j + 1] - v[i + 1]) * (x - v[i]) < 0) return false; } return true; };
  const eigen = (x, y, soort = 'erf') => { if (x < doos.x0 || x > doos.x1 || y < doos.y0 || y > doos.y1) return null; const l = ROOSTER.get(rk(Math.floor(x / CEL), Math.floor(y / CEL))); if (l) for (const s of l) if (s.soort === soort && in3(s.v, x, y)) return s.p; return null; };
  const rond = (x0, y0, x1, y1, soort, uit, ook) => { // stukken die dit vak raken
    if (x1 < doos.x0 || x0 > doos.x1 || y1 < doos.y0 || y0 > doos.y1) return uit; stempel++; x0 = Math.max(x0, doos.x0); y0 = Math.max(y0, doos.y0); x1 = Math.min(x1, doos.x1); y1 = Math.min(y1, doos.y1);
    for (let i = Math.floor(x0 / CEL); i <= Math.floor(x1 / CEL); i++) for (let j = Math.floor(y0 / CEL); j <= Math.floor(y1 / CEL); j++) { const l = ROOSTER.get(rk(i, j)); if (l) for (const s of l) if (s.n !== stempel && (s.soort === soort || s.soort === ook) && s.x1 > x0 && s.x0 < x1 && s.y1 > y0 && s.y0 < y1) { s.n = stempel; uit.push(s); } }
    return uit; };

  // ============ snijden. Een punt van een veelhoek is [x, y, z, w0, w1, w2]; w = gewichten van de drie hoeken van de oorspronkelijke driehoek
  function helft(P, ax, ay, bx, by, kant) { // het deel links (kant 1) of rechts (-1) van de lijn a -> b
    const uit = [], n = P.length, ux = (bx - ax) * kant, uy = (by - ay) * kant; let d0 = ux * (P[0][1] - ay) - uy * (P[0][0] - ax); const d00 = d0;
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], d1 = i === n - 1 ? d00 : ux * (q[1] - ay) - uy * (q[0] - ax); if (d0 >= 0) uit.push(p); if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) { const t = d0 / (d0 - d1), r = new Array(6); for (let k = 0; k < 6; k++) r[k] = p[k] + (q[k] - p[k]) * t; uit.push(r); } d0 = d1; }
    return uit; }
  const opp = P => { let x = 0, y = 0, z = 0; for (let i = 2; i < P.length; i++) { const a = P[0], b = P[i - 1], c = P[i], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; x += uy * vz - uz * vy; y += uz * vx - ux * vz; z += ux * vy - uy * vx; } return Math.hypot(x, y, z) / 2; };
  const KLEIN = 1e-6;
  function eraf(F, v) { // veelhoek F zonder driehoek v: null = raakt niet, anders de stukken erbuiten
    let bin = F; for (let i = 0; i < 6 && bin.length > 2; i += 2) bin = helft(bin, v[i], v[i + 1], v[(i + 2) % 6], v[(i + 3) % 6], 1); if (bin.length < 3 || opp(bin) < KLEIN) return null;
    const uit = []; let rest = F; for (let i = 0; i < 6 && rest.length > 2; i += 2) { const j = (i + 2) % 6, b = helft(rest, v[i], v[i + 1], v[j], v[j + 1], -1); if (b.length > 2 && opp(b) > KLEIN) uit.push(b); rest = helft(rest, v[i], v[i + 1], v[j], v[j + 1], 1); } return uit; }

  function knip(THREE, q, soort, CX, CY) { // gewone mesh: driehoeken in de zone weg, op de rand precies doorsnijden
    const g = q.geometry, pos = g && g.attributes.position; if (!pos || !pos.count || g.isInstancedBufferGeometry || pos.usage === THREE.DynamicDrawUsage) return 0;
    if (q.matrixAutoUpdate) q.updateMatrix(); q.updateWorldMatrix(true, false); const E = q.matrixWorld.elements, recht = E[0] === 1 && E[5] === 1 && E[10] === 1 && !E[1] && !E[2] && !E[4] && !E[6] && !E[8] && !E[9] && !E[12] && !E[13] && !E[14];
    if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4(q.matrixWorld), R = g.boundingSphere.radius * q.matrixWorld.getMaxScaleOnAxis(), ook = { erf: 'laag', dak: 'naad' }[soort], nabij = rond(c.x + CX - R, CY - c.z - R, c.x + CX + R, CY - c.z + R, soort, [], ook); if (!nabij.length) return 0;
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const s of nabij) { bx0 = Math.min(bx0, s.x0); by0 = Math.min(by0, s.y0); bx1 = Math.max(bx1, s.x1); by1 = Math.max(by1, s.y1); }
    const n = pos.count, P = new Float32Array(n * 3); { const v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); if (!recht) v.applyMatrix4(q.matrixWorld); P[i * 3] = v.x + CX; P[i * 3 + 1] = CY - v.z; P[i * 3 + 2] = v.y; } } // kaartpunten
    const I = g.index ? g.index.array : null, nt = Math.floor((I ? g.index.count : n) / 3), groepen = g.groups.length ? g.groups : [{ start: 0, count: nt * 3, materialIndex: 0 }], uit = [], nieuwG = [], bij = [], hoek = []; let weg = 0, nv = n;
    const punt = (r, t) => { for (let k = 0; k < 3; k++) if (r[3 + k] > .999999) return t[k]; bij.push(t[0], t[1], t[2], r[3], r[4], r[5]); return nv++; };
    for (const G of groepen) { const s0 = uit.length; for (let t = G.start / 3 | 0, e = Math.min(nt, (G.start + G.count) / 3 | 0); t < e; t++) {
      const ia = I ? I[t * 3] : t * 3, ib = I ? I[t * 3 + 1] : t * 3 + 1, ic = I ? I[t * 3 + 2] : t * 3 + 2, a = ia * 3, b = ib * 3, d = ic * 3, x0 = Math.min(P[a], P[b], P[d]), x1 = Math.max(P[a], P[b], P[d]), y0 = Math.min(P[a + 1], P[b + 1], P[d + 1]), y1 = Math.max(P[a + 1], P[b + 1], P[d + 1]), zm = (P[a + 2] + P[b + 2] + P[d + 2]) / 3;
      if (x1 < bx0 || x0 > bx1 || y1 < by0 || y0 > by1) { uit.push(ia, ib, ic); continue; }
      let F = [[[P[a], P[a + 1], P[a + 2], 1, 0, 0], [P[b], P[b + 1], P[b + 2], 0, 1, 0], [P[d], P[d + 1], P[d + 2], 0, 0, 1]]], raak = false;
      const dichtbij = nabij.length > 40 ? rond(x0, y0, x1, y1, soort, [], ook) : nabij; let naad = false;
      for (const s of dichtbij) { if (s.soort === 'naad') { naad = true; continue; } if (s.x1 < x0 || s.x0 > x1 || s.y1 < y0 || s.y0 > y1 || zm < s.z0 || zm > s.z1) continue; if (s.soort === 'laag' && Math.max(P[a + 2], P[b + 2], P[d + 2]) > s.p.hoogte((x0 + x1) / 2, (y0 + y1) / 2) + .22) continue; const N = []; for (const f of F) { const r = eraf(f, s.v); if (r) { raak = true; N.push(...r); } else N.push(f); } F = N; if (!F.length) break; }
      if (naad && F.length) { let N = F; for (const s of dichtbij) if (s.soort === 'naad' && zm > s.z0 && zm < s.z1 && N.length) N = N.flatMap(f => eraf(f, s.v) || [f]); if (!N.length) { F = N; raak = true; } } // ligt alles wat over is in de naad, dan is het een los strookje: helemaal weg
      if (!raak) { uit.push(ia, ib, ic); continue; } weg++; hoek[0] = ia; hoek[1] = ib; hoek[2] = ic; for (const f of F) { const k = f.map(r => punt(r, hoek)); for (let i = 2; i < k.length; i++) uit.push(k[0], k[i - 1], k[i]); }
    } if (g.groups.length) nieuwG.push([s0, uit.length - s0, G.materialIndex]); }
    if (!weg) return 0;
    // nieuwe geometrie: oude punten plus de snijpunten, elk onderliggend getal evenredig verdeeld
    const N = new THREE.BufferGeometry(), m = bij.length / 6, gedaan = new Map();
    const langer = (arr, stap) => { if (!m) return arr; const r = new arr.constructor((n + m) * stap), heel = !(arr instanceof Float32Array || arr instanceof Float64Array); r.set(arr.subarray(0, Math.min(arr.length, n * stap))); for (let i = 0; i < m; i++) { const o = i * 6; for (let k = 0; k < stap; k++) { const w = arr[bij[o] * stap + k] * bij[o + 3] + arr[bij[o + 1] * stap + k] * bij[o + 4] + arr[bij[o + 2] * stap + k] * bij[o + 5]; r[(n + i) * stap + k] = heel ? Math.round(w) : w; } } return r; };
    for (const [naam, at] of Object.entries(g.attributes)) if (at.isInterleavedBufferAttribute) { let d = gedaan.get(at.data); if (!d) gedaan.set(at.data, d = new THREE.InterleavedBuffer(langer(at.data.array, at.data.stride), at.data.stride)); N.setAttribute(naam, new THREE.InterleavedBufferAttribute(d, at.itemSize, at.offset, at.normalized)); } else { const x = new THREE.BufferAttribute(langer(at.array, at.itemSize), at.itemSize, at.normalized); if (at.gpuType) x.gpuType = at.gpuType; N.setAttribute(naam, x); }
    N.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(uit) : new Uint16Array(uit), 1)); for (const x of nieuwG) N.addGroup(...x); N.boundingSphere = g.boundingSphere; if (g.boundingBox) N.boundingBox = g.boundingBox; N.userData = g.userData; N.name = g.name; q.geometry = N; return weg;
  }

  const versie = new WeakMap();
  function leeg(q, soort, CX, CY, groen) { // instanties in de zone op schaal nul; alleen als de module de matrices net heeft bijgewerkt
    const A = q.instanceMatrix; if (!A || versie.get(q) === A.version) return 0; const n = Math.min(A.count, Math.max(q.count, q.userData.a || 0)), M = A.array; let weg = 0;
    for (let i = 0, o = 0; i < n; i++, o += 16) { const x = M[o + 12] + CX, y = CY - M[o + 14]; if (x < doos.x0 || x > doos.x1 || y < doos.y0 || y > doos.y1) continue; if (!M[o] && !M[o + 1] && !M[o + 2] && !M[o + 5]) continue; const p = eigen(x, y, soort) || (soort === 'erf' && Math.abs(M[o + 5]) < .35 && eigen(x, y, 'laag')) || (groen && eigen(x, y, 'groen')); if (!p || M[o + 13] > p.maaiveld + HOOGI || M[o + 13] < p.maaiveld - 3) continue; for (let k = 0; k < 11; k++) M[o + k] = 0; weg++; }
    if (weg) A.needsUpdate = true; versie.set(q, A.version); return weg; }

  // ============ dingen buiten het erf die perceel_erf.js niet kent (`buiten: true`): lantaarn en prieel op hun gemeten plek
  const LAMPR = 2.2, LAMPEN = []; // binnen deze straal van een gemeten lantaarn verdwijnt die van de straatmodule (de dichtstbijzijnde andere staat ruim 20 m verder)
  function buitenDingen(K, p) {
    const l = p.dingen.filter(d => d.buiten && (d.soort === 'prieel' || (d.soort === 'lichtmast' && d.kap))); if (!l.length || !self.PMAT) return []; const T = K.THREE, uit = [], kl = (h, f = 1) => { const c = new T.Color(h || '#8a8c8c'); return [c.r * f, c.g * f, c.b * f]; };
    const pos = [], nor = [], uv = [], col = [], ix = [], vlak = (P, k) => { // veelhoek van buiten gezien tegen de klok in, kaartpunten
      const a = P[0], b = P[1], c = P[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = Math.hypot(...n) || 1, s = pos.length / 3; for (const q of P) { pos.push(...K.P3(...q)); nor.push(n[0] / m, n[2] / m, -n[1] / m); uv.push(q[0] + q[1], q[2]); col.push(...k); } for (let i = 2; i < P.length; i++) ix.push(s, s + i - 1, s + i); };
    const kist = (A, a0, a1, b0, b1, z0, z1, k, onder = true) => { const q = (a, b, z) => [...A(a, b), z]; vlak([q(a0, b0, z1), q(a1, b0, z1), q(a1, b1, z1), q(a0, b1, z1)], k); if (onder) vlak([q(a0, b1, z0), q(a1, b1, z0), q(a1, b0, z0), q(a0, b0, z0)], k); vlak([q(a0, b0, z0), q(a1, b0, z0), q(a1, b0, z1), q(a0, b0, z1)], k); vlak([q(a1, b0, z0), q(a1, b1, z0), q(a1, b1, z1), q(a1, b0, z1)], k); vlak([q(a1, b1, z0), q(a0, b1, z0), q(a0, b1, z1), q(a1, b1, z1)], k); vlak([q(a0, b1, z0), q(a0, b0, z0), q(a0, b0, z1), q(a0, b1, z1)], k); };
    const as = (x, y, h) => { const c = Math.cos(h), s = Math.sin(h); return (a, b) => [x + a * c - b * s, y + a * s + b * c]; };
    for (const d of l) { const z = K.hoogte(d.x, d.y) ?? p.maaiveld;
      if (d.soort === 'lichtmast') { const q = d.kap, h = Math.atan2(q.y - d.y, q.x - d.x), k = kl(d.kleur), n = 8, top = q.z - .02, r0 = .068, r1 = .038, A = as(q.x, q.y, h), c = kl(q.kleur); const s0 = pos.length / 3; // mast: rond, taps, met zachte normalen
        for (const [r, zz] of [[r0, z - .1], [r1, top]]) for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pos.push(...K.P3(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, zz)); nor.push(Math.cos(a), 0, -Math.sin(a)); uv.push(i / n * .4, zz); col.push(...k); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(s0 + i, s0 + j, s0 + n + j, s0 + i, s0 + n + j, s0 + n + i); }
        const l2 = q.l / 2, b2 = q.b / 2, af = Math.hypot(q.x - d.x, q.y - d.y); kist(as(d.x, d.y, h), -.045, Math.max(.05, af - l2 + .04), -.042, .042, q.z - .045, q.z + .02, c); kist(A, -l2, l2, -b2, b2, q.z - .03, q.z + .012, c); kist(A, -l2 + .05, l2 - .04, -b2 + .03, b2 - .03, q.z + .012, q.z + .034, c, false);
        const B = as(q.x, q.y, h), g = new T.PlaneGeometry(q.l * .62, q.b * .72), licht = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })); g.rotateX(Math.PI / 2); licht.rotation.y = h; licht.position.set(...K.P3(...B(.04, 0), q.z - .034)); licht.name = 'perceel_lampglas'; licht.userData.los = true; licht.visible = false; K.opUur.push(u => { licht.visible = u > .02; licht.material.color.setRGB(1, .8, .52).multiplyScalar(.3 + 3.2 * u); }); uit.push(licht);
        LAMPEN.push({ x: d.x, y: d.y, z, h, kx: q.x, ky: q.y, kz: q.z }); }
      else { const A = as(d.x, d.y, (d.hoek || 0) * Math.PI / 180), a = d.l / 2, b = d.b / 2, zg = z + d.goot, zt = z + d.h, dk = d.kleur, H = [[-a, -b], [a, -b], [a, b], [-a, b]], N = 9, nok = [...A(0, 0), zt];
        for (let i = 0; i < 4; i++) { const p0 = H[i], p1 = H[(i + 1) % 4], pt = (q, f) => [...A(q[0] * (1 - f), q[1] * (1 - f)), zg + (zt - zg) * f]; for (let j = 0; j < N; j++) { const f0 = j / N, f1 = (j + 1) / N, k = kl(dk, .97 + .06 * ((i * 5 + j * 3) % 4) / 3); if (j === N - 1) vlak([pt(p0, f0), pt(p1, f0), nok], k); else vlak([pt(p0, f0), pt(p1, f0), pt(p1, f1), pt(p0, f1)], k); } } // rijen shingles, net iets verschillend van tint
        vlak([3, 2, 1, 0].map(i => [...A(...H[i]), zg - .03]), kl(d.paal, .7)); for (let i = 0; i < 4; i++) { const [p0, p1] = [H[i], H[(i + 1) % 4]], g = d.goten && i % 2 === 1; vlak([[...A(...p0), zg - .13], [...A(...p1), zg - .13], [...A(...p1), zg], [...A(...p0), zg]], kl(dk, .62)); if (g) { const s = Math.sign(p0[0]); kist(A, Math.min(s * a, s * (a + .1)), Math.max(s * a, s * (a + .1)), -b, b, zg - .1, zg + .005, kl(d.goten)); } } // boeideel, en goten aan de twee zijkanten
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kist(A, s * (a - .3) - .06, s * (a - .3) + .06, t * (b - .3) - .06, t * (b - .3) + .06, z - .05, zg - .03, kl(d.paal), false); for (const t of [-1, 1]) kist(A, -a + .12, a - .12, t * (b - .3) - .04, t * (b - .3) + .04, zg - .22, zg - .04, kl(d.paal, .9)); } }
    const g = new T.BufferGeometry(); for (const [n, v, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(v, s)); g.setIndex(ix); const m = new T.Mesh(g, self.PMAT.maak(K, 'kozijn', { vertexColors: true, verweerd: .35 })); m.castShadow = m.receiveShadow = true; m.name = 'buiten'; uit.push(m); return uit; }
  // de gemeten lantaarns ook in de lijst voor het lantaarnlicht (mod_straat.js, na het bouwen); die lijst rekent zelf 0,9 m uithouder erbij
  function lampenGoed(K) { if (!LAMPEN.length || !K.lampen) return; for (const q of LAMPEN) { let b = null, a = 2.5; for (const l of K.lampen) { const d = Math.hypot(l[0] - q.x, l[1] - q.y); if (d < a) { a = d; b = l; } } const n = [q.kx - Math.cos(q.h) * .9, q.ky - Math.sin(q.h) * .9, q.z, q.h, q.kz - q.z, b ? b[5] : 0]; if (b) for (let i = 0; i < n.length; i++) b[i] = n[i]; else K.lampen.push(n); } LAMPEN.length = 0; }

  // ============ meeluisteren met de andere modules
  let NU = null, KK = null, vang = null, aan = false, eigenB = null, botsKnip = () => { }; const VAN = new WeakMap(), INST = new Map(), teller = {};
  const telop = (naam, n) => { if (n) teller[naam] = (teller[naam] || 0) + n; };
  function bekijk(o, naam) { // net aan de scene toegevoegd
    if (!naam || !(o.isMesh)) return; VAN.set(o, naam); if (!aan) return; const soort = SOORT[naam] || 'erf';
    if (o.isInstancedMesh) { let l = INST.get(naam); if (!l) INST.set(naam, l = new Set()); l.add(o); telop(naam, leeg(o, soort, KK.CX, KK.CY, naam === 'groen')); } else { telop(naam, knip(KK.THREE, o, soort, KK.CX, KK.CY)); if (naam === 'groen') telop('groen', knip(KK.THREE, o, 'groen', KK.CX, KK.CY)); if (/^straat_(mast|kop)$/.test(o.name)) telop('lantaarn', knip(KK.THREE, o, 'lamp', KK.CX, KK.CY)); } }
  function veeg(naam) { const l = INST.get(naam); if (!l || !aan) return; for (const q of l) { if (!q.parent) { l.delete(q); continue; } telop(naam, leeg(q, SOORT[naam] || 'erf', KK.CX, KK.CY, naam === 'groen')); } }
  function luister(K) { // eenmalig: scene.add en opFrame volgen
    KK = K; K.voor = n => { NU = n; }; K.na = n => veeg(n); // de verte komt na het eerste beeld, maar hoort bij dezelfde module
    const echt = K.scene.add; K.scene.add = function (...o) { if (vang) { vang.push(...o); return K.scene; } const r = echt.apply(K.scene, o); for (const q of o) try { bekijk(q, NU); } catch (e) { console.error('module perceel, knippen', e); } return r; };
    const duw = K.opFrame.push; K.opFrame.push = function (...f) { const naam = NU; if (!naam) return duw.apply(this, f); return duw.apply(this, f.map(g => (...a) => { const v = NU, w = vang; NU = naam; vang = null; try { g(...a); } finally { NU = v; vang = w; } veeg(naam); })); }; }
  if (DOET) {
    MODS.push = function (...l) { for (const m of l) if (m.naam !== 'perceel') { const bouw = m.bouw; m.bouw = async (K, d) => { await begin(K); NU = m.naam; await bouw.call(m, K, d); await K.spoelt; veeg(m.naam); if (m.naam === 'straat') lampenGoed(K); }; } return Array.prototype.push.apply(this, l); };
    // botslijnen: wereld.js leest de lijst (cm) bij elke stap, dus lijnen mogen later nog weg
    // (app.js zet zijn eigen maakBots neer, dus pas meeluisteren als alle scripts er zijn; de eerste lijnen komen veel later)
    const LIJN = [], volgB = () => { const echt = self.maakBots; if (echt.perceel) return; self.maakBots = (a, groen) => { if (a !== eigenB) klaarB ? knipBots(a, false, groen) : LIJN.push([a, groen]); return echt(a); }; self.maakBots.perceel = true; }; let klaarB = false; addEventListener('DOMContentLoaded', volgB, { once: true });
    botsKnip = () => { klaarB = true; volgB(); LIJN.splice(0).forEach(([a, groen], i) => knipBots(a, i === 0, groen)); };
  }

  // ============ botsen
  const naarLijn = (x, y, a, b, c, d) => { const ux = c - a, uy = d - b, t = Math.min(1, Math.max(0, ((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy || 1))); return Math.hypot(x - a - ux * t, y - b - uy * t); };
  let randen = null; const extra = [], hagen = [];
  const opGevel = (x, y) => { if (!randen) { randen = []; for (const r of KK.panden || []) { const f = r[8]; if (KK.vervangen?.some(d => { let x = 0, y = 0; for (let i = 0; i < f.length; i += 2) { x += f[i]; y += f[i + 1]; } return Math.hypot(x * 2 / f.length - d.x, y * 2 / f.length - d.y) < 1.5; })) continue; if (r[0] < doos.x0 - 60 || r[0] > doos.x1 + 60 || r[1] < doos.y0 - 60 || r[1] > doos.y1 + 60) continue; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; randen.push([f[i], f[i + 1], f[j], f[j + 1]]); } } } for (const r of randen) if (naarLijn(x, y, ...r) < .08) return true; return false; };
  function knipBots(a, kern, groen) { // gebouwmuren uit de kern blijven, de rest wordt op de grens afgeknipt
    for (let i = 0; i < a.length; i += 4) {
      const x0 = a[i] / 100, y0 = a[i + 1] / 100, x1 = a[i + 2] / 100, y1 = a[i + 3] / 100, nabij = rond(Math.min(x0, x1), Math.min(y0, y1) - .01, Math.max(x0, x1), Math.max(y0, y1) + .01, 'erf', []); if (!nabij.length) continue;
      if (kern && opGevel(x0, y0) && opGevel(x1, y1) && opGevel((x0 + x1) / 2, (y0 + y1) / 2)) continue; let D = [[0, 1]];
      for (const { v } of nabij) { let t0 = 0, t1 = 1; for (let k = 0; k < 6 && t0 < t1; k += 2) { const j = (k + 2) % 6, ux = v[j] - v[k], uy = v[j + 1] - v[k + 1], d0 = ux * (y0 - v[k + 1]) - uy * (x0 - v[k]), d1 = ux * (y1 - v[k + 1]) - uy * (x1 - v[k]); if (d0 < 0 && d1 < 0) t1 = 0; else if (d0 < 0) t0 = Math.max(t0, d0 / (d0 - d1)); else if (d1 < 0) t1 = Math.min(t1, d0 / (d0 - d1)); } if (t0 < t1) D = D.flatMap(([p, q]) => [[p, Math.min(q, t0)], [Math.max(p, t1), q]]).filter(([p, q]) => q > p + 1e-9); }
      if (D.length === 1 && D[0][0] === 0 && D[0][1] === 1) continue; telop('botslijnen', 1); const L = Math.hypot(x1 - x0, y1 - y0), S = D.filter(([p, q]) => (q - p) * L > .05).map(([p, q]) => [x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q].map(z => Math.round(z * 100)));
      if (S.length) { a.set(S[0], i); for (const s of S.slice(1)) (groen ? hagen : extra).push(...s); } else a.fill(100000000, i, i + 4); } // 1000 km ver weg
  }
  function botsData(p, huis, erf) {
    const hard = []; let l = hard; const bij = (a, b, c, d) => l.push(a, b, c, d); if (huis) for (const m of p.muren) { const x = (m.a[0] + m.b[0]) / 2, y = (m.a[1] + m.b[1]) / 2; if (!opGevel(x, y)) bij(...m.a, ...m.b); if (p.plaats === 'echt' && m.echt) bij(...m.echt.a, ...m.echt.b); } // staat de muur op zijn gemeten plek, dan loop je daar tegenaan
    if (erf) {
      const strook = (L, b, dicht) => { const P = dicht ? [...L, L[0]] : L; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], d = Math.hypot(bx - ax, by - ay); if (d < .02) continue; const nx = -(by - ay) / d * b / 2, ny = (bx - ax) / d * b / 2; for (const s of b > .1 ? [-1, 1] : [0]) bij(ax + nx * s, ay + ny * s, bx + nx * s, by + ny * s); if (b > .1) for (const [x, y] of [P[i - 1], P[i]]) bij(x - nx, y - ny, x + nx, y + ny); } };
      l = []; for (const h of p.hagen) if ((h.h ?? 1) > .3) strook(h.lijn, Math.max(.1, (h.b || .5) * .7), h.gesloten);
      for (const t of p.planten) if (!t.buiten && t.soort === 'conifeer') { const r = .16; bij(t.x - r, t.y - r, t.x + r, t.y + r); bij(t.x - r, t.y + r, t.x + r, t.y - r); }
      for (const v of l) hagen.push(Math.round(v * 100));
      l = hard; for (const s of p.scheiding) if ((s.h ?? 1) > .3) strook(s.lijn, .06, false);
      for (const t of p.planten) if (!t.buiten && /boom|spar|populier|wilg/.test(t.soort || '')) { const r = .16; bij(t.x - r, t.y - r, t.x + r, t.y + r); bij(t.x - r, t.y + r, t.x + r, t.y - r); }
      for (const d of p.dingen) if (!d.buiten && (d.h || 0) > .35 && Math.min(d.l || 0, d.b || 0) > .15) { const h = (d.hoek || 0) * Math.PI / 180, c = Math.cos(h) / 2, s = Math.sin(h) / 2, H = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [d.x + c * d.l * u - s * d.b * v, d.y + s * d.l * u + c * d.b * v]); H.forEach((q, i) => { if (!d.open?.includes(['achter', 'links', 'voor', 'rechts'][i])) bij(...q, ...H[(i + 1) % 4]); }); } }
    for (let i = 0; i < l.length; i++) extra.push(Math.round(l[i] * 100)); }

  // ============ samenvoegen per materiaal
  const STANDAARD = { color: 1, voet: 9 }, KERNM = new Set(); // KERNM = materialen uit materialen.js
  async function samen(K, dingen) {
    const { THREE } = K, G = new Map(), los = [];
    for (const d of dingen.flat(9)) { if (!d) continue; if (!d.isObject3D) { console.error('module perceel: geen mesh', d); continue; } d.updateMatrixWorld(true);
      const bekijkt = []; d.traverse(o => bekijkt.push(o)); if (bekijkt.some(o => o.isLight || o.isSkinnedMesh) || d.userData.los) { los.push(d); continue; }
      for (const o of bekijkt) { if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) continue; const g = o.geometry;
        if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.los || !g.attributes.position || g.isInstancedBufferGeometry || o.customDepthMaterial) { if (o !== d) { o.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.matrix.copy(o.matrixWorld); } los.push(o); continue; }
        if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), f = o.userData.fijn || 0, q = f === 1 ? 95 : 230, k = [o.material.uuid, +o.castShadow, +o.receiveShadow, o.renderOrder, f, (g.attributes.color || { itemSize: 3 }).itemSize, Math.floor(c.x / q), Math.floor(c.z / q)].join(); let l = G.get(k); if (!l) G.set(k, l = []); l.push(o); } }
    const uit = []; for (const l of G.values()) {
      const namen = new Map(); let nv = 0, ni = 0; for (const o of l) { const g = o.geometry; for (const [n, a] of Object.entries(g.attributes)) if (!namen.has(n)) namen.set(n, a.itemSize); if (!g.attributes.normal) namen.set('normal', 3); if (o.material.vertexColors && !namen.has('color')) namen.set('color', 3); if (KERNM.has(o.material)) namen.set('voet', 1); nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const A = new Map([...namen].map(([n, s]) => [n, new Float32Array(nv * s).fill(STANDAARD[n] || 0)])), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0; const t = new THREE.Vector3(), nm = new THREE.Matrix3();
      for (const o of l) { const g = o.geometry; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, om = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld);
        for (const [naam, s] of namen) { const a = g.attributes[naam]; if (!a) continue; const D = A.get(naam); if (naam === 'position') for (let k = 0; k < n; k++) { t.fromBufferAttribute(a, k).applyMatrix4(o.matrixWorld); D[(v + k) * 3] = t.x; D[(v + k) * 3 + 1] = t.y; D[(v + k) * 3 + 2] = t.z; } else if (naam === 'normal') for (let k = 0; k < n; k++) { t.fromBufferAttribute(a, k).applyNormalMatrix(nm); D[(v + k) * 3] = t.x; D[(v + k) * 3 + 1] = t.y; D[(v + k) * 3 + 2] = t.z; } else { const f = ['getX', 'getY', 'getZ', 'getW'], e = Math.min(s, a.itemSize); for (let c = 0; c < e; c++) for (let k = 0; k < n; k++) D[(v + k) * s + c] = a[f[c]](k); } }
        const J = g.index, m = J ? J.count : n; for (let k = 0; k < m; k += 3) { const a = J ? J.getX(k) : k, b = J ? J.getX(k + 1) : k + 1, c = J ? J.getX(k + 2) : k + 2; I[i++] = v + a; I[i++] = v + (om ? c : b); I[i++] = v + (om ? b : c); } v += n; await K.adem(); }
      const g = new THREE.BufferGeometry(); for (const [n, s] of namen) g.setAttribute(n, new THREE.BufferAttribute(A.get(n), s)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const o = l[0], q = new THREE.Mesh(g, o.material); q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.renderOrder = o.renderOrder; q.name = 'perceel_' + (o.name || o.material.name || o.material.type); q.matrixAutoUpdate = false; q.userData.fijn = o.userData.fijn || 0; q.userData.perceel = o.userData.perceel; uit.push(q); }
    return uit.concat(los); }

  // De verre uitvoeringen van percelen bij elkaar (zelfde materiaal, zelfde blok van 120 m) worden een mesh: honderd erven op afstand kosten dan nauwelijks meer aanroepen dan een.
  // De tekenaars zetten zelf `visible` op hun verre meshes; die blijven bestaan als schakelaar, maar staan niet meer in de scene. Verandert er een, dan wordt alleen de lijst met driehoeken opnieuw gemaakt.
  const BLOK = 120, SAMENVER = [];
  function verBlokken(K, dingen) {
    const T = K.THREE, G = new Map(), niets = T.Object3D.prototype.onBeforeRender;
    for (const d of dingen.flat(9)) { if (!d?.isObject3D || !d.userData.los) continue; d.updateMatrixWorld(true); const huis = d.name === 'perceel_huis'; d.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.customDepthMaterial || o.onBeforeRender !== niets || !(huis ? o.visible : /_ver$/.test(o.name))) return; const g = o.geometry; if (!g.index || g.groups.length || Object.values(g.attributes).some(a => a.isInterleavedBufferAttribute)) return; if (!g.boundingSphere) g.computeBoundingSphere();
      const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), k = [o.material.uuid, +o.castShadow, +o.receiveShadow, o.renderOrder, Object.entries(g.attributes).map(([n, a]) => n + a.itemSize + a.array.constructor.name + +a.normalized).sort(), Math.floor(c.x / BLOK), Math.floor(c.z / BLOK)].join(); let l = G.get(k); if (!l) G.set(k, l = []); l.push([o, d.userData.perceel]); }); }
    const uit = []; for (const l of G.values()) { if (l.length < 2 || new Set(l.map(q => q[1])).size < 2) continue; // een los erf: laten zoals het is
      const eerste = l[0][0], g = new T.BufferGeometry(), nv = l.reduce((s, [o]) => s + o.geometry.attributes.position.count, 0), I = [], v = new T.Vector3(), nm = new T.Matrix3();
      for (const [naam, a] of Object.entries(eerste.geometry.attributes)) { const A = new a.array.constructor(nv * a.itemSize); let p = 0; for (const [o] of l) { const b = o.geometry.attributes[naam]; A.set(b.array.subarray(0, b.count * b.itemSize), p); if (naam === 'position' || naam === 'normal') { nm.getNormalMatrix(o.matrixWorld); for (let i = 0; i < b.count; i++) { v.fromBufferAttribute(b, i); naam === 'position' ? v.applyMatrix4(o.matrixWorld) : v.applyNormalMatrix(nm); v.toArray(A, p + i * 3); } } p += b.count * b.itemSize; } g.setAttribute(naam, new T.BufferAttribute(A, a.itemSize, a.normalized)); }
      let p = 0; for (const [o] of l) { const J = o.geometry.index, r = new (nv > 65535 ? Uint32Array : Uint16Array)(J.count); for (let i = 0; i < J.count; i++) r[i] = J.getX(i) + p; I.push(r); p += o.geometry.attributes.position.count; }
      g.setIndex(new T.BufferAttribute(new I[0].constructor(I.reduce((s, r) => s + r.length, 0)), 1).setUsage(T.DynamicDrawUsage)); g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new T.Mesh(g, eerste.material); m.name = 'perceel_samen_' + eerste.name.replace(/^perceel_/, ''); m.castShadow = eerste.castShadow; m.receiveShadow = eerste.receiveShadow; m.renderOrder = eerste.renderOrder; m.matrixAutoUpdate = false; m.userData.los = true; m.userData.bronnen = l; for (const [o] of l) if (o.parent) o.parent.remove(o); else o.userData.opgegaan = true;
      SAMENVER.push({ m, l, I, stand: '' }); uit.push(m); }
    const stel = () => { for (const s of SAMENVER) { let k = ''; for (const [o] of s.l) k += o.visible ? 1 : 0; if (k === s.stand) continue; s.stand = k; const A = s.m.geometry.index; let n = 0; s.I.forEach((r, i) => { if (k[i] === '1') { A.array.set(r, n); n += r.length; } }); A.needsUpdate = true; s.m.geometry.setDrawRange(0, n); s.m.visible = n > 0; } };
    if (uit.length) { stel(); K.opFrame.push(stel); } return uit; }

  // K.spoelBak zet zijn meshes ook in de lijst met zichtafstanden; die gaan straks samen, dus de afstand als vlag bewaren
  const afstanden = v => { const s = new Set(v); for (let i = LOD.length - 1; i >= 0; i--) if (s.has(LOD[i][0])) { LOD[i][0].userData.fijn = LOD[i][4] < 200 ? 1 : 2; LOD.splice(i, 1); } };

  // ============ bouwen: vlak voor de eerste module, een keer
  let BEZIG = null; const begin = K => BEZIG = BEZIG || bouw(K).catch(e => { vang = null; console.error('module perceel', e); });
  async function bouw(K) {
    K.eigen = (x, y, s) => eigen(x, y, SOORT[s] || s || 'erf'); luister(K); const D = await DATA, PC = Array.isArray(D) ? D : D.percelen, MT = new Map();
    const pak = (naam, maker) => { let m = MT.get(naam); if (m) return m; m = maker ? maker() : K.M[naam]; if (!m) throw new Error('onbekend materiaal ' + String(naam)); if (!maker) KERNM.add(m); MT.set(naam, m); return m; }, mat = new Proxy(function () { }, { apply: (_, __, a) => pak(...a), get: (_, naam) => pak(naam) });
    await TEKENAARS;
    if (bladeren) {
      const taak = bladeren; bladeren = null;
      if (self.PERCEEL_ERF?.blad) self.PERCEEL_ERF.blad(K, await taak);
    }
    const alles = [], heel = [], straks = []; // straks = tekenen na het eerste beeld; de uitsnede en de botslijnen staan er dan al
    const later = K.laat && K.S && PC.every(p => p.poly.every(([x, y]) => Math.hypot(x - K.S.x, y - K.S.y) > K.VROEG));
    for (const [nr, p] of PC.entries()) { for (const l of LIJSTEN) p[l] = p[l] || []; p.nr = nr; p.hoogte = (x, y) => K.hoogte(x, y) ?? p.maaiveld;
      const teken = async (f, wat) => { if (!f || !wat) return false; const v = vang = []; try { const r = await f(K, p, mat); if (K.spoelt) { K.spoelBak(); await K.spoelt; } else K.spoelBak(); afstanden(v); for (const o of [r, v].flat(9)) if (o?.isObject3D) o.userData.perceel = nr; alles.push(r, v); return true; } catch (e) { console.error('module perceel ' + p.adres, e); return false; } finally { vang = null; } };
      const kan = (f, wat) => { if (!f || !wat) return false; straks.push(() => teken(f, wat)); return true; }, doe = later ? kan : teken;
      const huis = await doe(self.PERCEEL_HUIS, p.muren.length || p.daken.length), erf = await doe(self.PERCEEL_ERF, ERF.some(l => p[l].length)), Z = p.zone || {}, vlak = s => Z[s] || [[p.poly]];
      if (huis && p.muren.length) zone(K.THREE, p, 'huis', vlak('huis')); if (huis && p.daken.length) { zone(K.THREE, p, 'dak', vlak('huis')); zone(K.THREE, p, 'naad', Z.naad || []); } if (erf) { zone(K.THREE, p, 'erf', vlak('erf')); zone(K.THREE, p, 'laag', Z.laag || []); zone(K.THREE, p, 'groen', Z.groen || []); for (const s of ['huis', 'dak']) zone(K.THREE, p, s, Z.bag || []); zone(K.THREE, p, 'lamp', p.dingen.filter(d => d.buiten && d.soort === 'lichtmast' && d.kap).map(d => [Array.from({ length: 10 }, (_, i) => [d.x + Math.cos(i * .62832) * LAMPR, d.y + Math.sin(i * .62832) * LAMPR])])); { const bd = () => alles.push(buitenDingen(K, p).map(o => (o.userData.perceel = nr, o))); if (later) straks.push(bd); else bd(); } } heel.push([p, huis, erf]); if (erf) (K.vervangen = K.vervangen || []).push(...p.dingen.filter(d => d.bag != null)); await K.adem(); }
    aan = STUK.length > 0; const zetNeer = async () => { for (const f of straks) await f(); const ver = verBlokken(K, alles); await K.adem(); for (const q of [...await samen(K, alles.flat(9).filter(o => !o?.userData?.opgegaan)), ...ver]) { K.scene.add(q); VAN.delete(q); const f = q.userData.fijn; if (f) K.zicht(q, f === 1 ? (K.mobiel ? 95 : 140) : (K.mobiel ? 330 : 520)); } }; if (later) K.laat.push([null, zetNeer]); else await zetNeer();
    if (aan) for (const q of K.scene.children.slice()) { const n = VAN.get(q); if (n) bekijk(q, n); else if (q.name === 'muurtje') telop('muurtje', knip(K.THREE, q, 'erf', K.CX, K.CY)); }
    botsKnip(); for (const [p, huis, erf] of heel) botsData(p, huis, erf); if (extra.length) K.bots(eigenB = new Int32Array(extra.splice(0))); if (hagen.length) K.bots(eigenB = new Int32Array(hagen.splice(0)), true);
    K.percelen = PC; K.perceelMaat = maat; K.perceelVan = o => VAN.get(o) || ''; K.perceelTeller = teller; K.eigenZone = STUK; } // perceelVan = welke module tekende deze mesh; teller = hoeveel driehoeken en instanties per module zijn weggehaald (voor tests)

  // ============ maat: wat kost een perceel nu om te tekenen? (tests: src/perceel_shot.py controle)
  // Per perceel: driehoeken en tekenaanroepen van alles wat zichtbaar staat, zonder te kijken of het achter je ligt, dus het hoogste wat het kan kosten.
  function maat() {
    const uit = KK.percelen.map(p => ({ index: p.index, adres: p.adres, driehoeken: 0, aanroepen: 0, delen: {} }));
    KK.scene.traverse(o => { if (!o.isMesh || !/^perceel_/.test(o.name)) return; for (let q = o; q; q = q.parent) if (!q.visible) return; const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); if (!n) return; if (o.userData.bronnen) { const l = o.userData.bronnen.filter(([q]) => q.visible); for (const [q, i] of l) if (uit[i]) { uit[i].driehoeken += q.geometry.index.count / 3; uit[i].aanroepen += 1 / l.length; uit[i].delen[o.name] = (uit[i].delen[o.name] || 0) + q.geometry.index.count / 3; } return; } let i; for (let q = o; i == null && q; q = q.parent) i = q.userData.perceel; const u = uit[i]; if (!u) return; u.driehoeken += Math.round(n); u.aanroepen++; u.delen[o.name] = (u.delen[o.name] || 0) + Math.round(n); });
    for (const u of uit) u.aanroepen = Math.round(u.aanroepen * 10) / 10; return uit; }

  MODS.push({ naam: 'perceel', vooruit, data: ['perceel.json'], bouw: async K => { await begin(K); await self.PMAT?.wacht?.(); } }); // als laatste module: dan zijn ook de plaatjes binnen
}
