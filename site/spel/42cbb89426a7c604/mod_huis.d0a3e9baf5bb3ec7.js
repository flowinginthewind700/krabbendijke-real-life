// HUIZEN DIE EEN VOOR EEN ZIJN AFGELEZEN (data/huis/<index>.json, gemaakt door src/huis_prep.py -> huis.json). Ontwikkelversie: src/huis_mod.js; in de site heet dit bestand mod_huis.js. Uitleg: src/HUIS.md.
// Dit bestand moet NA mod_gevels.js, mod_daken.js, mod_daken_op.js en mod_tuin.js geladen worden en VOOR app.js. Het haakt in op de modules 'gevels', 'daken' en 'tuin':
//   gevels: gebouwen die in huis.json staan worden door mod_gevels.js niet meer getekend maar hier, met precies de afgelezen openingen, kleuren en vaste dingen. Alle andere gebouwen blijven zoals ze zijn.
//   daken:  dingen op het dak van die gebouwen (dakkapellen, schoorstenen, panelen, dakramen ..) komen uit de lezing in plaats van uit daken.json.
//   tuin:   aanbouwen en kappen die een lezer als deel van een huis heeft beschreven vervallen daar en staan hier, met hun gelezen gevels.
// Ontbreekt huis.json of klopt het niet, dan verandert er niets.
// Lagen: ver = het hele dorp, per blok van 256 m; midden = kozijnen, neggen, dingen tot 100 (telefoon) of 280 m, per vak van 80 m; dichtbij = baksteen, kozijnprofielen, rolluiken en beslag van het proefhuis tot 42 of 75 m, per vak van 40 m.
// Midden en dichtbij worden in stukjes gebouwd terwijl je loopt of fietst (hooguit een paar milliseconden per beeld) en weer opgeruimd als je weg bent.
'use strict';
(() => {
  const BEST = 'huis.json', bin = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, uitpak = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const mod = n => (typeof MODS === 'undefined' ? [] : MODS).find(m => m.naam === n), lees_ = d => { if (!Array.isArray(d) || !d[0] || d[0].versie !== 1) return null; if (d[0].uit) return d[0].uit; const H = {}; for (const q of d) if (q.naam) H[q.naam] = q; try { H.PAL6 = new Uint8Array(bin(H.kleur.d)); H.GEB = new Int32Array(bin(H.geb.d)); H.ST = new Int16Array(bin(H.stroom.d)); } catch (e) { console.error('module huis: huis.json is niet te lezen', e); return null; } for (const n of ['kleur', 'geb', 'stroom']) H[n].d = null; return d[0].uit = H; };

  // ============ haak 1: gevels
  const G = mod('gevels');
  if (G) { const nr = G.data.length, bouw = G.bouw; G.data = [...G.data, BEST];
    G.bouw = async function (K, d) { const H = lees_(d[nr]); if (!H || !H.GEB.length) return bouw.call(this, K, d);
      try { zonder(d[0], H); } catch (e) { console.error('module huis: gevels.json anders dan verwacht, huizen worden niet ingebouwd', e); return bouw.call(this, K, d); }
      // mod_gevels.js vraagt GEVELFOTO.begin(K) nadat zijn materialen klaar zijn en voordat het dorp getekend wordt: het goede moment, en dan hoort alles hier ook bij module gevels (perceel knipt daarop)
      const foto = self.GEVELFOTO; let gedaan = false; self.GEVELFOTO = { ...(foto || {}), begin: async k => { self.GEVELFOTO = foto; const f = foto && foto.begin ? await foto.begin(k) : null; gedaan = true; try { await huizen(K, H, f); } catch (e) { console.error('module huis', e); } return f; } };
      try { await bouw.call(this, K, d); } finally { if (!gedaan) self.GEVELFOTO = foto; } if (!gedaan && K.M.gevelmuur) await huizen(K, H, null); }; }
  function zonder(D0, H) { // de gelezen gebouwen uit de tabel van mod_gevels.js halen: zelfde plek (midden van de omtrek, in cm)
    const t = D0.find(q => q.naam === 'geb'), a = new Int32Array(bin(t.d)), b = t.b, weg = new Set(); for (let i = 0; i < H.GEB.length; i += H.geb.b) weg.add(H.GEB[i] + ',' + H.GEB[i + 1]); let n = 0; for (let i = 0; i < a.length; i += b) { if (weg.has(a[i] + ',' + a[i + 1])) continue; if (n !== i) a.copyWithin(n, i, i + b); n += b; } t.d = uitpak(a.subarray(0, n)); if (H.afdakweg) rijenWeg(D0.find(q => q.naam === 'afdak'), H.afdakweg, 0); }
  function rijenWeg(t, w, kx) { // rijen uit een tabel halen, alleen als hun plek (kolom kx en kx + 1) nog klopt
    if (!t) return 0; const a = new Int32Array(bin(t.d)), l = new Int32Array(bin(w.d)), b = t.b, weg = new Set(); let mis = 0, n = 0; for (let i = 0; i < l.length; i += 3) { const p = l[i] * b; if (a[p + kx] === l[i + 1] && a[p + kx + 1] === l[i + 2]) weg.add(p); else mis++; } for (let i = 0; i < a.length; i += b) { if (weg.has(i)) continue; if (n !== i) a.copyWithin(n, i, i + b); n += b; } t.d = uitpak(a.subarray(0, n)); if (mis) console.warn('module huis: ' + mis + ' rijen van ' + t.naam + ' niet teruggevonden; draai src/huis_prep.py opnieuw'); return mis; }

  // ============ haak 3: tuin (aanbouwen, kappen en serres die nu als gelezen deel van een huis getekend worden)
  const TU = mod('tuin');
  if (TU) { const nr = TU.data.length, bouw = TU.bouw; TU.data = [...TU.data, BEST]; TU.bouw = async function (K, d) { const H = lees_(d[nr]); if (H && H.tuinweg && Array.isArray(d[0])) try { rijenWeg(d[0].find(q => q && q.naam === 'bouw'), H.tuinweg, 1); } catch (e) { console.error('module huis: tuin.json anders dan verwacht', e); } return bouw.call(this, K, d); }; }

  // ============ haak 2: daken
  const DK = mod('daken');
  if (DK) { const nr = DK.data.length, bouw = DK.bouw; DK.data = [...DK.data, BEST];
    DK.bouw = async function (K, d) { const H = lees_(d[nr]); if (H && H.dakweg) { try { dakTabellen(d, H); } catch (e) { console.error('module huis: daken anders dan verwacht', e); } THREE_ = K.THREE; const op = self.dakOp; if (op) self.dakOp = async (k, D, g) => { self.dakOp = op; await op(k, D, g); try { await dakExtra(k, H, g); } catch (e) { console.error('module huis, daken', e); } }; } return bouw.call(this, K, d); }; }
  function dakTabellen(d, H) { // rijen weg, rijen erbij, kleuren van goten en boeidelen; elke wijziging controleert de plek, dus een nieuwere daken.json kan niet stuk
    const i32 = q => new Int32Array(bin(q.d)), D0 = d.find(q => Array.isArray(q) && q.some(r => r && r.naam === 'lijn')), D3 = d.find(q => Array.isArray(q) && q[0] && q[0].blokken); if (!D0) return; const T = {}; for (const q of D0) if (q.d) T[q.naam] = q; let mis = 0;
    const namen = H.dakweg.namen; { const a = i32(H.dakweg), per = {}; for (let i = 0; i < a.length; i += 4) (per[namen[a[i]]] ||= []).push(a.subarray(i, i + 4)); for (const n of namen) { const t = T[n]; if (!t) continue; const r = i32(t), b = t.b, uit = new Set(); for (const [, rij, x, y] of per[n] || []) if (r[rij * b] === x && r[rij * b + 1] === y) uit.add(rij); else mis++; const bij = H['dak_' + n] ? i32(H['dak_' + n]) : new Int32Array(0), o = new Int32Array(r.length - uit.size * b + bij.length); let k = 0; for (let i = 0; i < r.length / b; i++) if (!uit.has(i)) { o.set(r.subarray(i * b, i * b + b), k); k += b; } o.set(bij, k); t.d = uitpak(o); } }
    if (H.dakrand && T.lijn) { const a = i32(H.dakrand), r = i32(T.lijn), b = T.lijn.b; for (let i = 0; i < a.length; i += 6) { const p = a[i] * b; if (r[p + 1] === a[i + 1] && r[p + 2] === a[i + 2]) { r[p + 9] = a[i + 3]; r[p + 10] = a[i + 4]; r[p + 11] = a[i + 5]; } else mis++; } T.lijn.d = uitpak(r); }
    // Na herkleuring, voor bijplaatsen, zodat de indices geldig blijven.
    if (H.gootweg && T.lijn) {
      const t=T.lijn, r=i32(t), a=i32(H.gootweg), b=t.b, uit=new Set();
      for(let j=0;j<a.length;j+=8){
        const p=a[j]*b;
        if(a.subarray(j+1,j+8).every((v,k)=>r[p+k]===v))uit.add(p);else mis++;
      }
      const o=new Int32Array(r.length-uit.size*b);
      let k=0;
      for(let j=0;j<r.length;j+=b)if(!uit.has(j)){o.set(r.subarray(j,j+b),k);k+=b;}
      t.d=uitpak(o);
    }
    if (H.dakgoot && T.lijn) { const a = i32(H.dakgoot), r = i32(T.lijn), o = new Int32Array(r.length + a.length); o.set(r); o.set(a, r.length); T.lijn.d = uitpak(o); }
    if(H.tentvlak && D3 && mod('winkels')){
      // Alleen exacte kopieën van een opgemeten kap overslaan. De index in
      // het fotoblad en de afmetingen moeten allebei nog overeenkomen.
      const a=i32(H.tentvlak),bladen=new Map();
      for(let j=0;j<a.length;j+=6){
        const blad=a[j],n=a[j+1],q=D3[blad+1]?.[0];
        if(!q){mis++;continue;}
        if(!bladen.has(blad))bladen.set(blad,i32(q));
        const v=bladen.get(blad),p=n*q.b;
        if(v[p]!==a[j+2]||v[p+1]!==a[j+3]||v[p+10]!==a[j+4]||v[p+11]!==a[j+5]){mis++;continue;}
        (q.vervangen ||= new Set()).add(p);
      }
    }
    if(H.dakvoet && D3){
      // Originele en nieuwe waarden horen per blok bij elkaar. Als het
      // meetbestand intussen veranderd is, blijft dat blok geheel intact.
      const a=i32(H.dakvoet), groepen=new Map();
      for(let j=0;j<a.length;j+=5){
        const b=a[j];if(!groepen.has(b))groepen.set(b,[]);
        groepen.get(b).push(j);
      }
      for(const [b,rijen] of groepen){
        const lt=D3[b+1], data=new Map();
        if(!lt){mis++;continue;}
        let goed=true;
        for(const j of rijen){
          const k=a[j+1];
          if((k!==1&&k!==2)||!lt[k]){goed=false;break;}
          if(!data.has(k))data.set(k,new Uint16Array(bin(lt[k].d)));
          if(data.get(k)[a[j+2]]!==a[j+3]){goed=false;break;}
        }
        if(!goed){mis++;continue;}
        for(const j of rijen)data.get(a[j+1])[a[j+2]]=a[j+4];
        for(const [k,q] of data)lt[k].d=uitpak(q);
      }
    }
    if (H.dakvlak && D3) { const a = i32(H.dakvlak), per = new Map(); for (let i = 0; i < a.length; i += 8) { if (!per.has(a[i])) per.set(a[i], []); per.get(a[i]).push(a.subarray(i, i + 8)); } for (const [n, l] of per) { const q = D3[n + 1] && D3[n + 1][0]; if (!q) continue; const r = i32(q), b = q.b; for (const [, v, U0, V1, laag, R, G_, B] of l) { const p = v * b; if (r[p + 10] !== U0 || r[p + 11] !== V1) { mis++; continue; } if (laag >= 0) r[p + 17] = laag;
        // De kleur is al gemeten vanaf de straat. Sla uitsluitend op
        // dit vlak de atlas met de door boomkronen bedekte dakfoto over.
        if (R >= 0) (q.straatkleur ||= new Set()).add(p); if (R >= 0) { r[p + 18] = R; r[p + 19] = G_; r[p + 20] = B; } } q.d = uitpak(r); } }
    if (mis) console.warn('module huis: ' + mis + ' dakregels niet teruggevonden; draai src/huis_prep.py opnieuw'); }

  // ============ geometrie, zelfde opzet als mod_gevels.js
  const W1 = [255, 255, 255], GRIJS = [150, 146, 138], ALU = [176, 180, 181], ZINK = [143, 149, 153], DONKER = [44, 46, 48], WITK = [236, 234, 227], maalK = (a, f) => [Math.min(255, a[0] * f), Math.min(255, a[1] * f), Math.min(255, a[2] * f)], LUT = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
  let THREE = null, THREE_ = null, CX_ = 400, CY_ = 1150;
  class Vorm { // voor K.M.gevelmuur en K.M.ruit
    constructor(glas, n = 1024) { this.glas = glas; this.n = 0; this.m = 0; this.c = n; this.p = new Float32Array(n * 3); this.no = new Int8Array(n * 4); this.u = new Float32Array(n * 2); this.k = new Uint8Array(n * 4); this.v = new Uint8Array(n * 4); this.e = new Uint8Array(n * 4); if (glas) this.w = new Float32Array(n * 2); this.i = new Uint32Array(n * 2); }
    ruim(n, m) { if (this.n + n > this.c) { const c = this.c = Math.max(this.c * 2, this.n + n), g = (a, f) => { const b = new a.constructor(c * f); b.set(a); return b; }; this.p = g(this.p, 3); this.no = g(this.no, 4); this.u = g(this.u, 2); this.k = g(this.k, 4); this.v = g(this.v, 4); this.e = g(this.e, 4); if (this.glas) this.w = g(this.w, 2); } if (this.m + m > this.i.length) { const b = new Uint32Array(Math.max(this.i.length * 2, this.m + m)); b.set(this.i); this.i = b; } }
    pt(x, y, z, nx, ny, nz, u, v, k, so, vk, nu, voet, ao) { const n = this.n++, a = n * 3, b = n * 4; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.no[b] = nx * 127; this.no[b + 1] = ny * 127; this.no[b + 2] = nz * 127; this.u[n * 2] = u; this.u[n * 2 + 1] = v; this.k[b] = k[0]; this.k[b + 1] = k[1]; this.k[b + 2] = k[2]; this.k[b + 3] = so; this.v[b] = vk[0]; this.v[b + 1] = vk[1]; this.v[b + 2] = vk[2]; this.v[b + 3] = nu * 255; this.e[b] = Math.max(0, Math.min(255, voet * 20)); this.e[b + 1] = ao * 255; return n; }
    vier(a) { this.i[this.m++] = a; this.i[this.m++] = a + 1; this.i[this.m++] = a + 2; this.i[this.m++] = a; this.i[this.m++] = a + 2; this.i[this.m++] = a + 3; }
    geo() { const g = new THREE.BufferGeometry(), n = this.n, z = (naam, a, f, no) => g.setAttribute(naam, new THREE.BufferAttribute(a.slice(0, n * f), f, no)); z('position', this.p, 3); z('normal', this.no, 4, true); z('uvm', this.u, 2); z('kl', this.k, 4, true); z('vg', this.v, 4, true); z('ex', this.e, 4, true); if (this.glas) z('maat', this.w, 2); g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.i.slice(0, this.m) : new Uint16Array(this.i.subarray(0, this.m)), 1)); g.computeBoundingSphere(); return g; }
  }
  class Net { // voor de materialen van het proefhuis (perceel_mat.js): uv in meters, kleur per punt; steen = ook voegkleur en lekstrepen
    constructor(steen, n = 2048) { this.steen = steen; this.n = 0; this.m = 0; this.c = n; this.p = new Float32Array(n * 3); this.no = new Int8Array(n * 4); this.u = new Float32Array(n * 2); this.k = new Uint16Array(n * 4); if (steen) { this.v = new Uint16Array(n * 4); this.s = new Uint8Array(n * 4); } this.i = new Uint32Array(n * 2); this.vuil = 0; }
    ruim(n, m) { if (this.n + n > this.c) { const c = this.c = Math.max(this.c * 2, this.n + n), g = (a, f) => { const b = new a.constructor(c * f); b.set(a); return b; }; this.p = g(this.p, 3); this.no = g(this.no, 4); this.u = g(this.u, 2); this.k = g(this.k, 4); if (this.steen) { this.v = g(this.v, 4); this.s = g(this.s, 4); } } if (this.m + m > this.i.length) { const b = new Uint32Array(Math.max(this.i.length * 2, this.m + m)); b.set(this.i); this.i = b; } }
    pt(x, y, z, nx, ny, nz, u, v, k, so, vk, nu, voet, ao) { const n = this.n++, a = n * 3, b = n * 4, f = 65535 * ao; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.no[b] = nx * 127; this.no[b + 1] = ny * 127; this.no[b + 2] = nz * 127; this.u[n * 2] = u; this.u[n * 2 + 1] = v; this.k[b] = LUT[k[0] | 0] * f; this.k[b + 1] = LUT[k[1] | 0] * f; this.k[b + 2] = LUT[k[2] | 0] * f; if (this.steen) { this.v[b] = LUT[vk[0] | 0] * f; this.v[b + 1] = LUT[vk[1] | 0] * f; this.v[b + 2] = LUT[vk[2] | 0] * f; this.s[b] = this.vuil * 255; } return n; }
    vier(a) { Vorm.prototype.vier.call(this, a); }
    geo() { const g = new THREE.BufferGeometry(), n = this.n, z = (naam, a, f, no, w = f) => g.setAttribute(naam, new THREE.BufferAttribute(a.slice(0, n * f), f, no)); z('position', this.p, 3); z('normal', this.no, 4, true); z('uv', this.u, 2); const drie = (naam, a) => { const o = new Uint16Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = a[i * 4]; o[i * 3 + 1] = a[i * 4 + 1]; o[i * 3 + 2] = a[i * 4 + 2]; } g.setAttribute(naam, new THREE.BufferAttribute(o, 3, true)); }; drie('color', this.k); if (this.steen) { drie('voegk', this.v); z('vuil', this.s, 4, true); } g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.i.slice(0, this.m) : new Uint16Array(this.i.subarray(0, this.m)), 1)); g.computeBoundingSphere(); return g; }
  }
  class Vlak { // muurvlak: punten als (s, z, d), s naar rechts, z omhoog, d naar buiten
    zet(ox, oy, rx, ry, zg) { this.ox = ox - CX_; this.oz = CY_ - oy; this.rx = rx; this.rz = -ry; this.mx = ry; this.mz = rx; this.zg = zg; this.us = ox * rx + oy * ry; this.v0 = zg; return this; }
    P(s, z, d) { return [this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d]; }
    plat(V, s0, z0, s1, z1, d, k, so = 0, vk = GRIJS, nu = .1, ao = 1, uv) { V.ruim(4, 6); const a = V.n, u0 = uv ? uv[0] : this.us + s0, v0 = uv ? uv[1] : this.v0 + z0, u1 = uv ? uv[2] : this.us + s1, v1 = uv ? uv[3] : this.v0 + z1, q = (s, z, u, v) => V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, this.mx, 0, this.mz, u, v, k, so, vk, nu, z, ao); q(s0, z0, u0, v0); q(s1, z0, u1, v0); q(s1, z1, u1, v1); q(s0, z1, u0, v1); V.vier(a); }
    // vierhoek met een eigen schaduwwaarde per hoek: q = [s, z, ao] linksonder, rechtsonder, rechtsboven, linksboven
    verloop(V, q, d, k, so = 0, vk = GRIJS, nu = .1, v0 = this.v0) { V.ruim(4, 6); const a = V.n; for (const [s, z, ao] of q) V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, this.mx, 0, this.mz, this.us + s, v0 + z, k, so, vk, nu, z, ao); V.vier(a); }
    zij(V, s, z0, z1, d0, d1, kant, k, so = 0, vk = GRIJS, nu = .1, ao0 = 1, ao1 = 1) { V.ruim(4, 6); const a = V.n, nx = this.rx * kant, nz = this.rz * kant, q = (z, d, ao) => V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, nx, 0, nz, this.us + s + d * kant, this.v0 + z, k, so, vk, nu, z, ao); if (kant > 0) { q(z0, d1, ao1); q(z0, d0, ao0); q(z1, d0, ao0); q(z1, d1, ao1); } else { q(z0, d0, ao0); q(z0, d1, ao1); q(z1, d1, ao1); q(z1, d0, ao0); } V.vier(a); }
    lig(V, s0, s1, z0, z1, d0, d1, kant, k, so = 0, vk = GRIJS, nu = .1, ao0 = 1, ao1 = 1) { V.ruim(4, 6); const a = V.n, dh = z1 - z0, dd = d1 - d0, l = Math.hypot(dh, dd) || 1, ny = kant * Math.abs(dd) / l, h = -kant * dh / l * Math.sign(dd || 1), nx = this.mx * h, nz = this.mz * h, q = (s, z, d, ao) => V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, nx, ny, nz, this.us + s, d, k, so, vk, nu, 3, ao); if ((d1 > d0) === (kant > 0)) { q(s0, z1, d1, ao1); q(s1, z1, d1, ao1); q(s1, z0, d0, ao0); q(s0, z0, d0, ao0); } else { q(s0, z0, d0, ao0); q(s1, z0, d0, ao0); q(s1, z1, d1, ao1); q(s0, z1, d1, ao1); } V.vier(a); }
    blok(V, s0, z0, s1, z1, d0, d1, k, so = 0, vk, nu, onder = true) { this.plat(V, s0, z0, s1, z1, d1, k, so, vk, nu); this.zij(V, s0, z0, z1, d0, d1, -1, k, so, vk, nu); this.zij(V, s1, z0, z1, d0, d1, 1, k, so, vk, nu); this.lig(V, s0, s1, z1, z1, d0, d1, 1, k, so, vk, nu); if (onder) this.lig(V, s0, s1, z0, z0, d0, d1, -1, maalK(k, .8), so, vk, nu); }
    gaten(V, s0, z0, s1, z1, d, g, k, so, vk, nu, ao) { if (!g.length) return this.plat(V, s0, z0, s1, z1, d, k, so, vk, nu, ao); const zs = [...new Set([z0, z1, ...g.flatMap(r => [r[1], r[3]])].filter(z => z >= z0 && z <= z1))].sort((a, b) => a - b); for (let i = 0; i < zs.length - 1; i++) { const a = zs[i], b = zs[i + 1]; if (b - a < .002) continue; const m = (a + b) / 2, r = g.filter(q => q[1] < m && q[3] > m).sort((p, q) => p[0] - q[0]); let s = s0; for (const q of r) { if (q[0] - s > .002) this.plat(V, s, a, q[0], b, d, k, so, vk, nu, ao); s = Math.max(s, q[2]); } if (s1 - s > .002) this.plat(V, s, a, s1, b, d, k, so, vk, nu, ao); } }
    ruit(V, s0, z0, s1, z1, d, k, delen, gord, vens, aan, vloer, zaad, u0 = 0, v0 = 0, W = s1 - s0, H = z1 - z0) { V.ruim(4, 6); const a = V.n, q = (s, z, u, v) => { const n = V.pt(this.ox + this.rx * s + this.mx * d, this.zg + z, this.oz + this.rz * s + this.mz * d, this.mx, 0, this.mz, u, v, k, delen, [gord, vens, aan], 0, 0, 0); V.e[n * 4] = Math.min(255, vloer * 50); V.e[n * 4 + 1] = zaad & 255; V.e[n * 4 + 2] = zaad >> 8 & 255; V.w[n * 2] = W; V.w[n * 2 + 1] = H; }; q(s0, z0, u0, v0); q(s1, z0, u0 + s1 - s0, v0); q(s1, z1, u0 + s1 - s0, v0 + z1 - z0); q(s0, z1, u0, v0 + z1 - z0); V.vier(a); }
    buis(V, s, z0, z1, d, r, k, n = 6, so = 18) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2; if (Math.sin(m) < -.6) continue; V.ruim(4, 6); const q0 = V.n, q = (h, z) => { const c = Math.cos(h), e = Math.sin(h), D_ = d + e * r; V.pt(this.ox + this.rx * (s + c * r) + this.mx * D_, this.zg + z, this.oz + this.rz * (s + c * r) + this.mz * D_, this.rx * c + this.mx * e, 0, this.rz * c + this.mz * e, h * r, z, k, so, GRIJS, .1, z, 1); }; q(b, z0); q(a, z0); q(a, z1); q(b, z1); V.vier(q0); } }
    // willekeurig vierkantje, punten [s, z, d] tegen de klok in van de goede kant gezien
    stuk(V, a, b, c, e, k, so = 0, vk = GRIJS, nu = .1, ao = 1) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], p = c[0] - a[0], q = c[1] - a[1], r = c[2] - a[2]; let ns = y * r - z * q, nz = z * p - x * r, nd = x * q - y * p; const l = Math.hypot(ns, nz, nd) || 1; ns /= l; nz /= l; nd /= l; const nx = this.rx * ns + this.mx * nd, nzz = this.rz * ns + this.mz * nd, vert = Math.abs(nz) > .7; V.ruim(4, 6); const n = V.n; for (const t of [a, b, c, e]) V.pt(this.ox + this.rx * t[0] + this.mx * t[2], this.zg + t[1], this.oz + this.rz * t[0] + this.mz * t[2], nx, nz, nzz, this.us + t[0] + (Math.abs(ns) > .7 ? t[2] : 0), vert ? t[2] : this.v0 + t[1], k, so, vk, nu, vert ? 3 : t[1], ao); V.vier(n); }
    // De ruit blijft rechthoekig achter de deur. Een uitgespaard blad met
    // een afgeschuinde glaslat bepaalt de contour, ook op de verre gevel.
    deurlicht(V, q, d, k, dichtbij) {
      const [x0,z0,x1,z1]=q.r, x=.5*(x0+x1), z=.5*(z0+z1);
      const n=q.ex===5?8:dichtbij?32:16, b=(x1-x0)*.5, h=(z1-z0)*.5;
      const punt=i=>{
        const a=i*Math.PI*2/n, c=Math.cos(a), s=Math.sin(a);
        const uit=1/Math.max(Math.abs(c),Math.abs(s));
        const inw=q.ex===5?1/(Math.abs(c)+Math.abs(s)):1;
        const p=(af,w)=>[x+(b-af)*c*inw,z+(h-af)*s*inw,d+w];
        return [[x+b*c*uit,z+h*s*uit,d],p(.003,0),p(.014,.012),p(.022,.012),p(.022,-.04)];
      };
      const blank=maalK(k,1.14);
      let a=punt(0);
      for(let i=1;i<=n;i++){
        const c=punt(i);
        this.stuk(V,a[0],c[0],c[1],a[1],k);
        if(dichtbij){
          this.stuk(V,a[1],c[1],c[2],a[2],blank);
          this.stuk(V,a[2],c[2],c[3],a[3],blank);
          this.stuk(V,a[3],c[3],c[4],a[4],k);
        }
        a=c;
      }
    }
    // lijst in verstek: buitenrand r op diepte d0, binnenrand i op diepte d1
    lijst(V, r, i, d0, d1, k, so) { const A = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], B = [[i[0], i[1]], [i[2], i[1]], [i[2], i[3]], [i[0], i[3]]]; for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; this.stuk(V, [...A[n], d0], [...A[m], d0], [...B[m], d1], [...B[n], d1], k, so); } }
    // staaf van a naar b (punten [s, z, d]) met vierkante doorsnede
    staaf(V, a, b, r, k, so = 18) { const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...D) || 1, t = D.map(v => v / l), h = Math.abs(t[1]) > .8 ? [1, 0, 0] : [0, 1, 0]; let u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const m = Math.hypot(...u) || 1; u = u.map(v => v / m * r); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], q = (p, i, j) => [p[0] + u[0] * i + w[0] * j, p[1] + u[1] * i + w[1] * j, p[2] + u[2] * i + w[2] * j]; for (const [i, j, x, y] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) this.stuk(V, q(a, i, j), q(a, x, y), q(b, x, y), q(b, i, j), k, so); }
  }
  const inset = (r, a, b = a) => [r[0] + a, r[1] + b, r[2] - a, r[3] - a], SOORT = { raam: 0, deur: 1, garage: 2, pui: 3, kelder: 4 }, KAST = .18;
  const LOS = 'regenpijp airco luifel zonnescherm markies schotel bord letters bank lamp leiding kastje balkon brievenbus trap klimplant ventilatie vlaggenmast latei band camera rek spiegel hek overig luik huisnummer bel stap erker aanbouw overkapping serre carport luifel_deel portiek kas dakterras boogluifel franshek'.split(' '), DEEL0 = new Set(['erker', 'aanbouw', 'serre', 'kas']);

  // ============ de huizen
  async function huizen(K, H, foto) {
    THREE = K.THREE; CX_ = K.CX; CY_ = K.CY; const { scene, mobiel, adem } = K, muurM = K.M.gevelmuur, ruitM = K.M.ruit, F = new Vlak(), GEB = H.GEB, GB = H.geb.b, ST = H.ST, nk = H.PAL6.length / 6, RAUW = [], PAL = []; for (let i = 0; i < nk; i++) { const q = H.PAL6, j = i * 6; RAUW.push([q[j], q[j + 1], q[j + 2]]); PAL.push([q[j + 3], q[j + 4], q[j + 5]]); }
    // stroom lezen: per gebouw de muren met stukken, openingen en dingen; f krijgt een muur
    function lees(g, f) {
      const r = g * GB, cx = GEB[r] / 100, cy = GEB[r + 1] / 100, zg = GEB[r + 2] / 1000, e = GEB[r + 3] / 1000, nw = GEB[r + 5]; let p = GEB[r + 4];
      for (let w = 0; w < nw; w++) {
        let rx = ST[p + 2] / 32000, ry = ST[p + 3] / 32000; const l = Math.hypot(rx, ry), ox = cx + ST[p] * e, oy = cy + ST[p + 1] * e; rx /= l; ry /= l; const ns = ST[p + 5], no = ST[p + 6], nx = ST[p + 7], stuk = [], O = [], X = []; p += 8;
        for (let s = 0; s < ns; s++) { const h = ST[p], S = { so: h & 63, nu: (h >> 6) / 50, k: PAL[ST[p + 1]], vk: PAL[ST[p + 2]], ru: RAUW[ST[p + 3]], rv: RAUW[ST[p + 2]], r: [] }, nr = ST[p + 4]; p += 5; for (let q = 0; q < nr; q++) { const n = ST[p++]; if (n < 0) S.r.push(n); else { const a = []; for (let i = 0; i < n * 2; i++) a.push(ST[p + i] * e); S.r.push(a); p += n * 2; } } stuk.push(S); }
        for (let q = 0; q < no; q++) { const b = ST[p + 4], kast = (b >> 8) | (ST[p + 12] & 0x7f80), o = { s0: ST[p] * e, z0: ST[p + 1] * e, s1: (ST[p] + ST[p + 2]) * e, z1: (ST[p + 1] + ST[p + 3]) * e, so: b & 15, vlag: b >> 4 & 3, rol: b >> 6 & 1 ? { dicht: (ST[p + 12] & 127) / 100, k: ST[p + 13], kast: b >> 7 & 1, verf: kast ? H.kleur.kasten[kast - 1] : ST[p+13] } : null, kz: ST[p + 5], d: ST[p + 6] / 1000, dorpel: ST[p + 7], gord: ST[p + 8], vens: ST[p + 9], zaad: ST[p + 10], aan: ST[p + 11], P: [] }, n = ST[p + 14]; p += 15;
          for (let i = 0; i < n; i++, p += 9) { const t = ST[p] & 15; o.P.push({ t, ex: ST[p] >> 4, r: [o.s0 + ST[p + 1] * e, o.z0 + ST[p + 2] * e, o.s0 + ST[p + 3] * e, o.z0 + ST[p + 4] * e], k: ST[p + 5], v: t < 2 ? ST[p + 6] / 1000 : 0, pat: t < 2 ? 0 : ST[p + 6], on: ST[p + 7] * e, ro: ST[p + 8] ? [ST[p + 8] >> 4, ST[p + 8] & 15] : null }); } O.push(o); }
        for (let q = 0; q < nx; q++, p += 9) X.push({ so: LOS[ST[p] - 1], s: ST[p + 1] * e, z: ST[p + 2] * e, b: ST[p + 3] * e, h: ST[p + 4] * e, d: ST[p + 5] * e, k: ST[p + 6], a: ST[p + 7], c: ST[p + 8] });
        F.zet(ox, oy, rx, ry, zg); if (foto && foto(ox, oy, rx, ry)) continue; f({ stuk, O, X, nr: GEB[r + 6], per: GEB[r + 7] }); // muur met een echte foto: mod_gevelfoto.js tekent hem
      }
    }
    const ringen = (S, O) => S.r.map(q => { if (typeof q === 'number') { const o = O[-q - 1]; return [o.s0, o.z0, o.s1, o.z0, o.s1, o.z1, o.s0, o.z1]; } return q; }), V2 = THREE.Vector2;
    const recht = a => { if (a.length !== 8) return null; const x0 = Math.min(a[0], a[2], a[4], a[6]), x1 = Math.max(a[0], a[2], a[4], a[6]), y0 = Math.min(a[1], a[3], a[5], a[7]), y1 = Math.max(a[1], a[3], a[5], a[7]); for (let i = 0; i < 8; i += 2) if ((a[i] - x0 > .001 && x1 - a[i] > .001) || (a[i + 1] - y0 > .001 && y1 - a[i + 1] > .001)) return null; return [x0, y0, x1, y1]; };
    function veelhoek(V, S, O, d, k, vk, zb, us, v0) { // muurvlak met gaten
      const R = ringen(S, O), a = R[0], q = R.length === 1 && recht(a), staand = S.so === 3; if (q) { F.plat(V, q[0], q[1], q[2], q[3], d, k, S.so, vk, S.nu, 1, [us + q[0], staand ? q[1] - zb : v0 + q[1], us + q[2], staand ? q[3] - zb : v0 + q[3]]); return; }
      const C = R.map(q => { const v = []; for (let i = 0; i < q.length; i += 2) v.push(new V2(q[i], q[i + 1])); return v; }), T3 = THREE.ShapeUtils.triangulateShape(C[0], C.slice(1)), al = C.flat(); V.ruim(al.length, T3.length * 3); const n0 = V.n;
      for (const q of al) V.pt(F.ox + F.rx * q.x + F.mx * d, F.zg + q.y, F.oz + F.rz * q.x + F.mz * d, F.mx, 0, F.mz, us + q.x, staand ? q.y - zb : v0 + q.y, k, S.so, vk, S.nu, q.y, 1);
      for (const [i, j, m] of T3) { const p = al[i], q = al[j], r = al[m], kr = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); if (Math.abs(kr) < 1e-7) continue; V.i[V.m++] = n0 + i; V.i[V.m++] = n0 + (kr > 0 ? j : m); V.i[V.m++] = n0 + (kr > 0 ? m : j); } }
    const basis = stuk => { for (let i = stuk.length - 1; i >= 0; i--) if (stuk[i].so > 0 && stuk[i].so < 6) return stuk[i]; return stuk[stuk.length - 1] || { k: W1, so: 0, vk: GRIJS, nu: .1, ru: W1, rv: GRIJS }; };

    // telefoon: ruiten die netjes naast elkaar over de volle hoogte staan worden ver weg een vlak, met de spijlen in de shader op hun gemeten plek (codes: zie vakken() in mod_gevels.js); 0 = past niet, dan elke ruit apart
    function spijl(o, L) { const W = o.s1 - o.s0, R = L.map(q => q[1]).sort((a, b) => a[0] - b[0]), n = R.length; if (L.some(([p]) => p.t > 1 || p.k !== L[0][0].k) || R.some(r => r[1] > o.z0 + .1 || r[3] < o.z1 - .1) || R[0][0] > o.s0 + .1 || R[n - 1][2] < o.s1 - .1) return 0;
      const S = []; for (let i = 1; i < n; i++) { const a = R[i - 1][2], b = R[i][0]; if (b - a > .16 || b - a < -.02) return 0; S.push(((a + b) / 2 - o.s0) / W * 100); } if (n === 2) return 100 + Math.round(S[0]); if (S.every((q, i) => Math.abs(q - (i + 1) * 100 / n) < 2)) return n; return n === 3 && Math.abs(S[0] + S[1] - 100) < 3 && S[0] < 50 ? 200 + Math.round((S[0] + 100 - S[1]) / 2) : 0; }
    // ---------- ver: vlak in de opening
    function open0(VM, VG, o) {
      const { s0, z0, s1, z1 } = o, d = -o.d - .045, vl = Math.max(0, Math.min(5, z0 > 2 ? .85 : z0 > .3 ? z0 : 0)), kz = PAL[o.kz], W = s1 - s0, H_ = z1 - z0; let top = z1;
      if (o.rol) { const k = PAL[o.rol.k], kh = o.rol.kast ? KAST : 0, zb = z0 + (z1 - kh - z0) * (1 - o.rol.dicht); if (kh) F.plat(VM, s0, z1 - kh, s1, z1, .012, PAL[o.rol.verf]); if (o.rol.dicht > .02) F.plat(VM, s0, zb, s1, z1 - kh, .012, k, 16); if (o.rol.dicht > .97) return; top = zb; } void top;
      const deur = o.P.some(p => p.t === 4), L = [], nr = (a, b) => Math.abs(a - b) < .1; for (const p of o.P) { if (p.t === 5 || p.t === 6) continue; let r = p.r; if (!deur && p.t < 2) r = [nr(r[0], s0) ? s0 : r[0], nr(r[1], z0) ? z0 : r[1], nr(r[2], s1) ? s1 : r[2], nr(r[3], z1) ? z1 : r[3]]; L.push([p, r]); }
      const sp = mobiel && !deur && L.length > 1 ? spijl(o, L) : 0; if (sp) { F.ruit(VG, s0, z0, s1, z1, d, PAL[L[0][0].k], sp, o.gord, o.vens, o.aan, vl, o.zaad); return; }
      F.gaten(VM, s0, z0, s1, z1, d, L.map(q => q[1]), kz);
      for (const [p, r] of L) { const k = PAL[p.k];
        if (p.t < 2) { if (deur) F.ruit(VG, ...r, d, kz, 0, o.gord >= 15 ? o.gord : o.zaad & 1 ? 3 : 0, 0, o.aan, 1, o.zaad); else F.ruit(VG, ...r, d, k, 1, o.gord, o.vens, o.aan, vl, o.zaad, r[0] - s0, r[1] - z0, W, H_); }
        else if (p.t === 2 || p.t === 3) F.plat(VM, ...r, d, k, p.t === 3 ? 16 : p.pat); else if (p.t === 7) { if(p.ex!==10)F.plat(VM, ...r, d, k, p.pat, maalK(k, .6), .2); } // 10 is een geopende werkplaats
        else { const g = o.P.filter(q => q.t === 5 && q.r[0] > r[0] - .01 && q.r[2] < r[2] + .01); F.gaten(VM, ...r, d, g.map(q => q.r), k, p.pat, GRIJS, .1); for(const q of g)if(q.ex===4||q.ex===5)F.deurlicht(VM,q,d+.002,k,false); for (const q of g) F.ruit(VG, ...q.r, d, k, 0, o.gord === 16 ? 16 : o.zaad & 2 ? 15 : 0, 0, o.aan, 1, o.zaad >> 1); } }
      if (o.P[0] && o.P[0].t === 7) for (const q of o.P) if (q.t === 5) F.ruit(VG, ...q.r, d + .008, PAL[q.k], 0, 0, 0, o.aan, 1, o.zaad); }
    // grote delen zonder eigen muur (erker, aanbouw, serre, kas): ook ver weg te zien
    function deel0(VM, VG, x) { const s0 = x.s - x.b / 2, s1 = x.s + x.b / 2, k = PAL[x.k], h = x.h, d = x.d, glas = x.so !== 'aanbouw', dak = maalK(k, .55);
      if (!glas) { F.plat(VM, s0, 0, s1, h, d, k, 7); F.zij(VM, s0, 0, h, 0, d, -1, k, 7); F.zij(VM, s1, 0, h, 0, d, 1, k, 7); F.blok(VM, s0 - .04, h - .18, s1 + .04, h, 0, d + .05, k); return; }
      const zb = x.so === 'erker' ? .55 : .25, n = Math.max(1, Math.round((s1 - s0) / .9)), m = Math.max(1, Math.round(d / .9)), zt = h - .22; F.plat(VM, s0, 0, s1, zb, d, k); F.zij(VM, s0, 0, zb, 0, d, -1, k); F.zij(VM, s1, 0, zb, 0, d, 1, k);
      F.ruit(VG, s0, zb, s1, zt, d, k, n, x.so === 'erker' ? 1 : 0, 0, 0, zb, 77); const Z = new Vlak(); for (const kant of [-1, 1]) { const s = kant < 0 ? s0 : s1, p = F.P(s, 0, kant < 0 ? 0 : d), rx = kant < 0 ? F.mx : -F.mx, rz = kant < 0 ? F.mz : -F.mz; Z.ox = p[0]; Z.oz = p[2]; Z.rx = rx; Z.rz = rz; Z.mx = F.rx * kant; Z.mz = F.rz * kant; Z.zg = F.zg; Z.us = 0; Z.v0 = 0; Z.ruit(VG, 0, zb, d, zt, 0, k, m, 0, 0, 0, zb, 78); }
      F.blok(VM, s0 - .05, zt, s1 + .05, h, 0, d + .05, k); F.lig(VM, s0 - .05, s1 + .05, h + .004, h + .004, 0, d + .05, 1, dak, 8); }
    function laag0(VM, VG, g) { lees(g, ({ stuk, O, X }) => { for (const S of stuk) { let zb = 0; if (S.so === 3) { zb = 9e9; const a = ringen(S, O)[0]; for (let i = 1; i < a.length; i += 2) zb = Math.min(zb, a[i]); zb -= .006; } veelhoek(VM, S, O, 0, S.k, S.vk, zb, F.us, F.v0); } for (const o of O) open0(VM, VG, o); for (const x of X) if (DEEL0.has(x.so)) deel0(VM, VG, x); }); }

    // ---------- schaduw en verwering, zelfde opzet als in mod_gevels.js
    const erin = (R, x, y) => { let c = false; for (const a of R) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) if ((a[i + 1] > y) !== (a[j + 1] > y) && x < (a[j] - a[i]) * (y - a[i + 1]) / (a[j + 1] - a[i + 1]) + a[i]) c = !c; return c; };
    const stukBij = (WR, x, y) => { for (let i = WR.length - 1; i >= 0; i--) if (erin(WR[i], x, y)) return i; return -1; };
    // donkere strook onder dakrand, goot of windveer. steen = true: op de baksteen van dichtbij (Net), anders op het muurmateriaal
    function dakschaduw(V, w, steen) {
      const { stuk, O } = w, WR = stuk.map(S => ringen(S, O));
      for (let i = 0; i < stuk.length; i++) {
        const S = stuk[i], a = WR[i][0]; if (S.so === 3 || (steen && S.so > 2) || S.so === 0) continue;
        for (let j = 0; j < a.length; j += 2) {
          let x0 = a[j], y0 = a[j + 1], x1 = a[(j + 2) % a.length], y1 = a[(j + 3) % a.length]; if (x1 < x0) { [x0, y0, x1, y1] = [x1, y1, x0, y0]; }
          const sch = (y1 - y0) / (x1 - x0 || 1e-6); if (x1 - x0 < .4 || (y0 + y1) / 2 < 1.9 || Math.abs(sch) > 1.8 || !erin(WR[i], (x0 + x1) / 2, (y0 + y1) / 2 - .06)) continue;
          const h = Math.abs(sch) < .08 ? .24 : .36, hard = Math.abs(sch) < .08 ? .68 : .55, X = [x0, x1]; for (const o of O) for (const x of [o.s0 - .004, o.s1 + .004]) if (x > x0 && x < x1) X.push(x); X.sort((p, q) => p - q);
          for (let n = 0; n + 1 < X.length; n++) {
            const l = X[n], r = X[n + 1], yl = y0 + (l - x0) * sch, yr = y0 + (r - x0) * sch, c = (l + r) / 2, yc = (yl + yr) / 2; if (r - l < .02 || stukBij(WR, c, yc + .07) >= 0 || O.some(o => o.s0 < c && o.s1 > c && o.z0 < yc + .1 && o.z1 > yc - .01)) continue;
            let hh = h; for (const o of O) if (o.s0 < r && o.s1 > l && o.z0 < Math.max(yl, yr)) hh = Math.min(hh, Math.min(yl, yr) - o.z1 - .012); if (hh < .05) continue;
            F.verloop(V, [[l, yl - hh, 1], [r, yr - hh, 1], [r, yr, hard], [l, yl, hard]], steen ? .018 : .012, steen ? S.ru : S.k, S.so, steen ? S.rv : S.vk, S.nu, steen ? 0 : F.v0);
          }
        }
      }
    }
    // lekstrepen onder de dorpels op gepleisterde en geschilderde muren (baksteen doet steen2 hieronder)
    function lek(V, w) {
      let WR = null; const { stuk, O } = w;
      for (const o of O) {
        if (!o.dorpel || o.z0 < .45 || o.so === 1 || o.so === 2) continue; WR ||= stuk.map(S => ringen(S, O));
        const top = o.z0 - (o.dorpel === 4 ? .035 : o.dorpel === 1 ? .07 : .085), m = (o.s0 + o.s1) / 2; let onder = Math.max(.02, top - .6);
        for (const p of O) if (p !== o && p.s0 < o.s1 + .06 && p.s1 > o.s0 - .06 && p.z0 < top && p.z1 > onder) onder = p.z1 + .02;
        const i = stukBij(WR, m, top - .03); if (i < 0 || top - onder < .1) continue; const S = stuk[i]; if (S.so < 4 || stukBij(WR, m, onder + .01) !== i) continue;
        let l = o.s0 - .05, r = o.s1 + .05; if (stukBij(WR, l + .005, top - .05) !== i) l = o.s0; if (stukBij(WR, r - .005, top - .05) !== i) r = o.s1;
        const X = [l, l + .07, l + .17, r - .17, r - .07, r], A = [1, .6, .82, .82, .6, 1];
        for (let n = 0; n < 5; n++) F.verloop(V, [[X[n], onder, 1], [X[n + 1], onder, 1], [X[n + 1], top, A[n + 1]], [X[n], top, A[n]]], .006, S.k, S.so | 64, S.vk, S.nu, F.v0); // zacht uitlopend naar opzij
      }
    }

    // ---------- midden: negge, kozijn, vleugels, dorpel, rolluikkast, dingen
    const roeden = (V, i, [nx, nz], d0, d1, k, b) => { const w = i[2] - i[0], h = i[3] - i[1]; for (let q = 1; q < nx; q++) { const x = i[0] + w * q / nx; d0 === null ? F.plat(V, x - b / 2, i[1], x + b / 2, i[3], d1, k) : F.blok(V, x - b / 2, i[1], x + b / 2, i[3], d0, d1, k, 0, GRIJS, .1, false); } for (let q = 1; q < nz; q++) { const y = i[1] + h * q / nz; d0 === null ? F.plat(V, i[0], y - b / 2, i[2], y + b / 2, d1 - .001, k) : F.blok(V, i[0], y - b / 2, i[2], y + b / 2, d0, d1 - .001, k, 0, GRIJS, .1); } };
    const zakt = o => o.dorpel === 4 || (o.rol && o.rol.dicht > .9 && o.dorpel !== 3) ? .035 : o.dorpel === 1 ? .07 : .085; // hoe ver de dorpel onder de opening steekt
    const binnen = p => { const v = p.v || .012; return [p.r[0] + v, p.r[1] + (p.on || v), p.r[2] - v, p.r[3] - v]; };
    function open1(V, o, ba) {
      const { s0, z0, s1, z1 } = o, d = -o.d, kz = PAL[o.kz], bs = ba.so > 4 ? ba.so : 8; if (!(o.vlag & 1)) F.zij(V, s0, z0, z1, d - .06, 0, 1, ba.k, ba.so, ba.vk, ba.nu, .62, .92); if (!(o.vlag & 2)) F.zij(V, s1, z0, z1, d - .06, 0, -1, ba.k, ba.so, ba.vk, ba.nu, .62, .92); F.lig(V, s0, s1, z1, z1, d - .06, 0, -1, ba.k, bs, ba.vk, ba.nu, .4, .7); if (o.d > .15) F.lig(V, s0, s1, z0, z0, d - .04, 0, 1, z0 < .3 ? [150, 146, 138] : kz, z0 < .3 ? 8 : 0, GRIJS, .1, .7, 1);
      const H_ = o.P.filter(p => p.t !== 5 && p.t !== 6); F.gaten(V, s0, z0, s1, z1, d, H_.map(p => p.r), kz);
      for (const p of H_) { const k = PAL[p.k], r = p.r; if (p.t === 1) { const i = binnen(p); F.gaten(V, ...r, d - .012, [i], k); if (p.ro) roeden(V, i, p.ro, null, d - .018, k, .024); } else if (p.t === 0) { if (p.ro) roeden(V, r, p.ro, null, d - .018, k, .024); } else if (p.t === 2) F.plat(V, ...r, d - .02, k, p.pat, GRIJS, .1, .95); else if (p.t === 4) { const g = o.P.filter(q => q.t === 5 && q.r[0] > r[0] - .01 && q.r[2] < r[2] + .01); F.gaten(V, ...r, d - .02, g.map(q => q.r), k, p.pat, GRIJS, .1); for (const q of g) if (q.ro) roeden(V, q.r, q.ro, null, d - .024, k, .018); } }
      if (ba.so > 2 && o.dorpel && z0 > .3) { const t = z0 - zakt(o); F.verloop(V, [[s0 - .02, t - .1, 1], [s1 + .02, t - .1, 1], [s1 + .03, t, .48], [s0 - .03, t, .48]], .0075, ba.k, ba.so, ba.vk, ba.nu, F.v0); } // slagschaduw van de dorpel op stuc en verf
      const y = z0, p = o.rol && o.rol.dicht > .9 && o.dorpel !== 3 ? 4 : o.dorpel; if (p === 1) F.blok(V, s0 - .05, y - .07, s1 + .05, y + .004, d - .02, .045, [112, 116, 119], 8); else if (p === 2) { F.lig(V, s0 - .03, s1 + .03, y + .012, y - .035, d - .01, .05, 1, [98, 62, 50], 0, GRIJS, .1, .8, 1); F.plat(V, s0 - .03, y - .085, s1 + .03, y - .035, .05, [98, 62, 50], 15, [40, 26, 22], .1, .9, [F.us + s0, 0, F.us + s1, .05]); } else if (p === 3) F.blok(V, s0 - .06, y - .085, s1 + .06, y + .004, d - .02, .05, [186, 182, 172], 8); else if (p === 4) { F.lig(V, s0 - .02, s1 + .02, y + .012, y - .012, d - .02, .045, 1, ALU, 0, GRIJS, .1, .85, 1); F.plat(V, s0 - .02, y - .035, s1 + .02, y - .012, .045, ALU); }
      if (!o.rol) { const b = .06; F.verloop(V, [[s0, z1 - .075, 1], [s1, z1 - .075, 1], [s1, z1, .5], [s0, z1, .5]], d + .0015, kz); F.verloop(V, [[s0, z0, .84], [s0 + b, z0, 1], [s0 + b, z1 - .075, 1], [s0, z1 - .075, .84]], d + .0012, kz); }
      if (o.rol) { const k = PAL[o.rol.verf], kh = o.rol.kast ? KAST : 0; if (kh) F.blok(V, s0 - .035, z1 - kh + .005, s1 + .035, z1 - .006, 0, .14, PAL[o.rol.verf]); F.blok(V, s0 - .015, z0, s0 + .03, z1 - kh, 0, .032, k); F.blok(V, s1 - .03, z0, s1 + .015, z1 - kh, 0, .032, k); } }
    const grond = (s, d) => { const m = F.P(s, 0, d), g = K.hoogte(m[0] + CX_, CY_ - m[2]); return g === null || g === undefined ? 0 : g - F.zg; };
    // een ding aan de muur; V = K.M.gevelmuur (midden) of een Net (dichtbij, fijn = true: alleen de details erbij)
    function ding1(V, x, vz) {
      const { s, z, b, h, d } = x, k = PAL[x.k], a = s - b / 2, e = s + b / 2;
      switch (x.so) {
        case 'regenpijp': F.buis(V, s, Math.max(z, -.1), z + h, .075, Math.max(.035, Math.min(.06, b / 2)), k, 7); if (z < .3) F.blok(V, s - .03, -.1, s + .03, .12, .03, .16, maalK(k, .9)); break;
        case 'airco': F.blok(V, a, z, e, z + h, .08, Math.max(.3, d), k, 0); for (const u of [a + .1, e - .14]) F.blok(V, u, z - .06, u + .04, z, 0, Math.max(.3, d), ALU, 18); break;
        case 'luifel': case 'luifel_deel': { const zt = x.so === 'luifel' ? z + h : h, dik = x.so === 'luifel' ? Math.max(.07, h) : (x.c ? x.c * .01 : .2), dd = Math.max(.12, d); F.blok(V, a, zt - dik, e, zt, 0, dd, k); F.lig(V, a, e, zt + .004, zt + .004, 0, dd - .03, 1, [92, 92, 90], 8); break; }
        case 'zonnescherm': { const zt = x.a ? z + h : z + h, uit = d; F.blok(V, a, zt - .13, e, zt, 0, .14, WITK); if (x.a) { const val = Math.min(.55, Math.max(.18, h - .22)), z0 = zt - .06, z1 = z0 - val, l2 = maalK(k, .55); F.lig(V, a + .04, e - .04, z0, z1, .1, uit, 1, k, 15, l2); F.lig(V, a + .04, e - .04, z0 - .006, z1 - .006, .1, uit, -1, maalK(k, .8)); F.plat(V, a + .04, z1 - .18, e - .04, z1, uit, k, 15, l2); F.plat(V, e - .04, z1 - .18, a + .04, z1, uit - .004, maalK(k, .8)); F.blok(V, a + .03, z1 - .03, e - .03, z1 + .012, uit - .03, uit + .012, WITK); for (const u of [a + .3, e - .3]) { F.staaf(V, [u, z0 - .06, .08], [u + (u < s ? .35 : -.35), (z0 + z1) / 2 - .1, uit * .5], .018, ALU); F.staaf(V, [u + (u < s ? .35 : -.35), (z0 + z1) / 2 - .1, uit * .5], [u, z1 - .02, uit - .02], .018, ALU); } } break; }
        case 'markies': { const n = 5, l2 = maalK(k, .6), dd = Math.max(.3, d); let p = [z + h, .04]; for (let i = 1; i <= n; i++) { const w = i / n * 1.35, q = [z + h - Math.sin(w) * h * .95 * (1 - Math.cos(w) * .25), .04 + (1 - Math.cos(w)) * dd * 1.25]; F.lig(V, a, e, p[0], q[0], p[1], q[1], 1, k, 15, l2); p = q; } F.plat(V, a, p[0] - .15, e, p[0], p[1], k, 15, l2); break; }
        case 'schotel': schotel(V, s, z + h / 2, Math.max(.28, Math.min(.5, b / 2)), k); F.blok(V, s - .02, z + h / 2 - .1, s + .02, z + h / 2 - .06, 0, .32, ALU, 18); break;
        case 'bord': F.blok(V, a, z, e, z + h, 0, Math.max(.04, Math.min(.2, d)), k); break;
        case 'letters': break; // Echte opschriften worden vanuit winkels.json in het juiste vlak gezet.
        case 'bank': { const g = grond(s, .35), t = g + .45, rug = Math.max(.7, h); F.blok(V, a, t - .05, e, t, .12, d, k); F.blok(V, a, t + .1, e, g + rug, .06, .11, k); for (const u of [a + .06, e - .12]) { F.blok(V, u, g, u + .06, t - .05, .12, .18, k); F.blok(V, u, g, u + .06, t - .05, d - .08, d - .02, k); F.blok(V, u, t - .05, u + .06, g + rug, .04, .07, k); } break; }
        case 'lamp': F.blok(V, s - .05, z + .02, s + .05, z + .14, 0, .03, k, 18); F.blok(V, s - Math.min(.12, Math.max(.06, b / 2)), z, s + Math.min(.12, Math.max(.06, b / 2)), z + Math.max(.12, Math.min(.3, h)), .03, .03 + Math.max(.09, Math.min(.2, d)), k); break;
        case 'leiding': if (b > h) F.blok(V, a, z, e, z + Math.max(.04, h), 0, .05, k); else F.blok(V, s - .03, z, s + .03, z + h, 0, .05, k); break;
        case 'kastje': case 'overig': case 'ventilatie': case 'spiegel': case 'rek': if (x.so === 'ventilatie') F.plat(V, a, z, e, z + h, .02, k, 16); F.blok(V, a, z, e, z + Math.max(.06, h), 0, Math.max(.02, x.so === 'ventilatie' ? .018 : d), k); break;
        case 'boogluifel': {
          const vel = maalK(k, 1.17);
          const dak = (q, r, o, kant) => {
            const dx=q[0]-r[0], dz=q[1]-r[1], f=kant/Math.hypot(dx,dz);
            V.ruim(4,6);
            const j=V.n, punt=(p,u)=>V.pt(...F.P(p[0],p[1]+o,u),
              F.rx*dz*f,-dx*f,F.rz*dz*f,p[0],u,k,18,GRIJS,.1,p[1],1);
            if(kant>0){punt(q,d);punt(r,d);punt(r,0);punt(q,0);}
            else{punt(r,d);punt(q,d);punt(q,0);punt(r,0);}
            V.vier(j);
          };
          let q=[a,z];
          for(let j=1;j<=16;j++){
            const t=j/8-1, r=[s+t*b*.5,z+h*(1-t*t)];
            dak(q,r,.038,1);dak(q,r,0,-1);
            F.verloop(V,[[q[0],q[1],.86],[r[0],r[1],.86],[r[0],r[1]+.045,1],[q[0],q[1]+.045,1]],d,vel,18);
            q=r;
          }
          for(const u of [a,e])F.blok(V,u-.018,z-.024,u+.018,z+.038,0,d+.014,k,18);
          break;
        }
        case 'franshek': {
          for(const y of [z,z+h]){
            F.blok(V,a,y-.019,e,y+.019,d-.018,d+.018,k,18);
            for(const u of [a,e])F.blok(V,u-.019,y-.019,u+.019,y+.019,0,d,k,18);
          }
          for(const u of [a,s,e])F.buis(V,u,z,z+h,d,.016,k,6);
          for(const u of [a,s]){
            const rw=b*.247,rh=h*.5;
            for(let j=0;j<20;j++){
              const p=j*Math.PI/10, q=(j+1)*Math.PI/10;
              const punt=(t,r)=>[u+rw+(rw+r)*Math.cos(t),z+rh+(rh+r)*Math.sin(t),1];
              F.verloop(V,[punt(p,.012),punt(q,.012),punt(q,-.012),punt(p,-.012)],d+.003,k,18);
              F.verloop(V,[punt(p,-.012),punt(q,-.012),punt(q,.012),punt(p,.012)],d-.003,k,18);
            }
          }
          break;
        }
        case 'balkon': {
          const zt = z + h;
          F.blok(V, a, z - .16, e, z, 0, d, [176, 172, 163], 8);
          if (x.c) {
            F.blok(V, a - .014, z - .15, e + .014, z + .008, d - .025, d + .012, k, 18);
            F.lig(V, a, e, z + .003, z + .003, 0, d - .025, 1, [140, 132, 124], 8, GRIJS, .1, .62, 1);
          }
          if (h < .15 || x.a === 2) {
            F.blok(V, a, z, e, zt, d - .09, d, k, 8);
            for (const u of [a, e - .08]) F.blok(V, u, z, u + .08, zt, 0, d - .09, k, 8);
            break;
          }
          if (x.a === 1) {
            // Doorzicht tussen de stijlen. De glasrand vangt licht zonder extra transparante tekenlaag.
            F.blok(V, a, zt - .04, e, zt, d - .05, d, k, 18);
            F.blok(V, a, z, e, z + .085, d - .05, d, k, 18);
            const n = Math.max(1, Math.ceil(b / 1.12));
            for (let i = 1; i < n; i++) {
              const u = a + b * i / n;
              F.blok(V, u - .013, z + .08, u + .013, zt - .04, d - .04, d - .016, [131, 153, 154], 18);
            }
          } else hekje(V, a, e, z, zt, d, k);
          for (const u of [a, e - .036]) {
            F.blok(V, u, zt - .04, u + .036, zt, 0, d, k, 18);
            F.blok(V, u, z, u + .036, zt - .04, d - .041, d, k, 18);
            F.blok(V, u, z + .05, u + .036, z + .08, 0, d - .04, k, 18);
            const n = Math.max(1, Math.round(d / (x.a === 1 ? 1 : .12)));
            for (let i = 1; i < n; i++) F.blok(V, u + .011, z + .08, u + .025, zt - .04, d * i / n, d * i / n + .014, k, 18, GRIJS, .1, false);
          }
          break;
        }
        case 'brievenbus': F.blok(V, a, z, e, z + h, 0, Math.max(.08, d), k); break;
        case 'trap': { const n = Math.max(1, Math.round(h / .18)); for (let i = 0; i < n; i++) F.blok(V, a, -.1, e, h * (n - i) / n, d * i / n, d * (i + 1) / n, k, 8, [150, 144, 134], .3, false); break; }
        case 'klimplant': F.blok(V, a, z, e, z + h, 0, Math.max(.06, d * .5), maalK(k, .62), 17, GRIJS, .1); break;
        case 'vlaggenmast': if (z < .5) F.buis(V, s, 0, h, Math.max(.1, d), .035, k, 6); else F.staaf(V, [s, z, .02], [s, z + h * .8, Math.max(.4, d)], .018, k); break;
        case 'latei': F.blok(V, a, z, e, z + h, 0, .012, k, 8, GRIJS, .1); break;
        case 'band': F.blok(V, a, z, e, z + h, 0, Math.max(.015, Math.min(.06, d)), k, 0); break;
        case 'camera': F.blok(V, s - .04, z, s + .04, z + .08, 0, .14, k); break;
        case 'hek': { const g = grond(s, d); hekje(V, a, e, g + .06, g + h, d, k); break; }
        case 'luik': { const lw = b / 2 + .02; for (const m of [0, 1]) { const u0 = m ? e + .02 : a - lw - .02; F.blok(V, u0, z + .01, u0 + lw, z + h - .01, .015, .05, k, x.a ? 0 : 7); } break; }
        case 'stap': { const g = grond(s, .3), top = z - .015; if (top - g > .03 && top - g < .9) { F.blok(V, a, g - .1, e, top, 0, d, k, 8, [150, 144, 134], .3, false); if (top - g > .24) F.blok(V, a, g - .1, e, top - (top - g) * .5, d, d + .3, k, 8, [150, 144, 134], .3, false); } break; }
        case 'overkapping': case 'carport': { const dik = .14; if (x.a) { F.lig(V, a, e, h, h - .08, 0, d, 1, [196, 206, 208], 0); F.lig(V, a, e, h - .012, h - .092, 0, d, -1, [186, 196, 198], 0); const n = Math.max(2, Math.round(b / .8)); for (let i = 0; i <= n; i++) { const u = a + (b - .05) * i / n; F.staaf(V, [u + .025, h + .01, .02], [u + .025, h - .07, d], .025, k); } } else { F.lig(V, a, e, h, h - .06, 0, d, 1, [112, 112, 110], 8); F.lig(V, a, e, h - .05, h - .11, 0, d, -1, maalK(k, .9), 6); } F.blok(V, a - .02, h - dik - .08, e + .02, h - .02, d - .05, d + .04, k); F.blok(V, a, h - dik, a + .05, h, 0, d, k); F.blok(V, e - .05, h - dik, e, h, 0, d, k);
          if (d > 1) { const n = Math.max(1, Math.ceil(b / 3.6)); for (let i = 0; i <= n; i++) { const u = a + .06 + (b - .12) * i / n, g = grond(u, d - .08) - .05; F.blok(V, u - .05, g, u + .05, h - .16, d - .13, d - .03, k, 0, GRIJS, .1, false); F.plat(V, u + .05, g, u - .05, h - .16, d - .13, k); } } break; }
        case 'portiek': { const w = .09, t = h; F.blok(V, a, -.05, a + w, t, 0, .05, k); F.blok(V, e - w, -.05, e, t, 0, .05, k); F.blok(V, a, t - .14, e, t, 0, .055, k); break; }
      } void vz; }
    const hekje = (V, a, e, z0, z1, d, k) => { F.blok(V, a, z1 - .04, e, z1, d - .035, d, k, 18); F.blok(V, a, z0 + .05, e, z0 + .08, d - .03, d - .005, k, 18); const n = Math.max(1, Math.round((e - a) / .12)); for (let i = 0; i <= n; i++) { const u = a + (e - a - .014) * i / n; F.blok(V, u, z0 + .08, u + .014, z1 - .04, d - .024, d - .01, k, 18, GRIJS, .1, false); } };
    const schotel = (V, s, z, r, k) => { const c = F.P(s, z, .42), N = (q => { const l = Math.hypot(...q); return q.map(v => v / l); })([.34, .5, .8]), X = (q => { const l = Math.hypot(...q); return q.map(v => v / l); })([N[2], 0, -N[0]]), Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]], m = 12; V.ruim(m + 1, m * 3); const a = V.n; V.pt(c[0] - N[0] * .07, c[1] - N[1] * .07, c[2] - N[2] * .07, N[0], N[1], N[2], 0, 0, k, 0, GRIJS, .1, 3, .85); for (let i = 0; i < m; i++) { const h = i / m * 6.2832, x = Math.cos(h) * r, y = Math.sin(h) * r; V.pt(c[0] + X[0] * x + Y[0] * y, c[1] + X[1] * x + Y[1] * y, c[2] + X[2] * x + Y[2] * y, N[0], N[1], N[2], x, y, k, 0, GRIJS, .1, 3, 1); V.i[V.m++] = a; V.i[V.m++] = a + 1 + i; V.i[V.m++] = a + 1 + (i + 1) % m; } };

    // ---------- dichtbij: kwaliteit van het proefhuis
    const doos = (V, r, d0, d1, k) => { const q = maalK(k, .97); F.zij(V, r[0], r[1], r[3], d0, d1, 1, q); F.zij(V, r[2], r[1], r[3], d0, d1, -1, q); F.lig(V, r[0], r[2], r[3], r[3], d0, d1, -1, q); F.lig(V, r[0], r[2], r[1], r[1], d0, d1, 1, q); };
    const rand = (V, r, d0, d1, k) => { F.zij(V, r[0], r[1], r[3], d0, d1, -1, k); F.zij(V, r[2], r[1], r[3], d0, d1, 1, k); F.lig(V, r[0], r[2], r[3], r[3], d0, d1, 1, k); F.lig(V, r[0], r[2], r[1], r[1], d0, d1, -1, k); };
    const uit_ = (r, a) => [r[0] - a, r[1] - a, r[2] + a, r[3] + a];
    const kruk = (N, x, y, d, naar, k) => { F.blok(N, x - .018, y - .11, x + .018, y + .1, d, d + .008, k); F.blok(N, x - .009, y + .025, x + .009, y + .043, d + .008, d + .05, k); F.blok(N, naar > 0 ? x - .115 : x - .009, y + .024, naar > 0 ? x + .009 : x + .115, y + .044, d + .042, d + .058, k); F.blok(N, x - .006, y - .075, x + .006, y - .045, d + .008, d + .012, [60, 62, 64]); };
    function open2(N, S, RL, o, ba) {
      const { s0, z0, s1, z1 } = o, d = -o.d, kz = RAUW[o.kz], dk = maalK(kz, .4);
      if (S && ba.so < 3 && ba.so > 0) { F.v0 = 0; if (!(o.vlag & 1)) F.zij(S, s0 + .003, z0, z1, d - .04, .004, 1, ba.ru, 1, ba.rv, 0, .72, 1); if (!(o.vlag & 2)) F.zij(S, s1 - .003, z0, z1, d - .04, .004, -1, ba.ru, 1, ba.rv, 0, .72, 1); }
      if (!(o.rol && o.rol.dicht > .97)) {
        const H_ = o.P.filter(p => p.t !== 5 && p.t !== 6); F.gaten(N, s0, z0, s1, z1, d + .005, H_.map(p => p.r), kz); let bus = false;
        for (const p of H_) { const r = p.r, k = RAUW[p.k];
          if (p.t === 0) { const i = inset(r, .014); F.lijst(N, r, i, d + .005, d - .008, kz); doos(N, i, d - .044, d - .008, kz); if (p.ro) roeden(N, i, p.ro, d - .044, d - .012, kz, .024); if (p.ex === 4) lood(N, i, d - .04, o.zaad); }
          else if (p.t === 1) { const A = uit_(r, .008), I = binnen(p), J = uit_(I, .007), f = d + .023; F.lijst(N, uit_(A, .004), A, d + .0055, d + .0055, dk); rand(N, A, d + .005, f, k); F.lijst(N, A, J, f, f, k); F.lijst(N, J, I, f, f - .011, k); doos(N, I, d - .044, f - .011, k); if (p.ro) roeden(N, I, p.ro, d - .044, f - .014, k, .024); if (p.ex === 4) lood(N, I, d - .04, o.zaad);
            if (p.on && p.ex < 3 && p.ex) kruk(N, p.ex === 1 ? A[2] - .05 : A[0] + .05, r[1] + 1.02, f, p.ex === 1 ? 1 : -1, ALU); else if (p.ex === 3) { F.blok(N, A[0] + .025, r[1] + .85, A[0] + .045, r[1] + 1.2, f + .018, f + .034, ALU); for (const y of [.87, 1.17]) F.blok(N, A[0] + .028, r[1] + y, A[0] + .042, r[1] + y + .015, f, f + .02, ALU); } else if (!p.on) for (const y of [r[1] + .12, r[3] - .18]) F.blok(N, A[0] - .012, y, A[0] + .004, y + .07, d + .005, f + .006, maalK(k, .93)); }
          else if (p.t === 2) { if (p.pat) F.plat(N, ...r, d - .008, k); else { const i = inset(r, .012); F.lijst(N, r, i, d + .005, d - .006, kz); F.plat(N, ...i, d - .006, k); } }
          else if (p.t === 3) { const n = Math.max(2, Math.round((r[3] - r[1]) / .035)); for (let i = 0; i < n; i++) { const y = r[1] + (r[3] - r[1]) * i / n; F.lig(N, r[0], r[2], y + (r[3] - r[1]) / n * 1.05, y, d - .03, d - .002, 1, k); } }
          else if (p.t === 4) { const g = o.P.filter(q => (q.t === 5 || q.t === 6) && q.r[0] > r[0] - .01 && q.r[2] < r[2] + .01), f = d - .004; F.lijst(N, uit_(r, .006), r, f + .0005, f + .0005, dk); doos(N, r, f - .02, d + .005, maalK(kz, .8)); F.gaten(N, ...r, f, g.map(q => q.r), k);
            if (p.pat === 7) for (let x = r[0] + .1; x < r[2] - .04; x += .1) if (!g.some(q => x > q.r[0] - .01 && x < q.r[2] + .01)) F.plat(N, x - .003, r[1] + .01, x + .003, r[3] - .01, f + .0006, maalK(k, .55));
            for (const q of g) { const u = q.r; if(q.t===5&&(q.ex===4||q.ex===5))F.deurlicht(N,q,f,k,true); else if (q.t === 5) { const A = uit_(u, .022), i = inset(u, .01); F.lijst(N, A, u, f + .001, f + .012, k); F.lijst(N, u, i, f + .012, f - .006, k); doos(N, i, d - .044, f - .006, k); if (q.ro) roeden(N, i, q.ro, d - .044, f - .008, k, .02); } else { const a = inset(u, .022), b = inset(u, .05); F.lijst(N, u, a, f, f - .013, maalK(k, .94)); if (b[2] - b[0] > .03 && b[3] - b[1] > .03) { F.lijst(N, a, b, f - .013, f - .003, k); F.plat(N, ...b, f - .003, k); } else F.plat(N, ...a, f - .013, k); } }
            const kant = p.ex === 2 ? -1 : 1, x = kant > 0 ? r[2] - .06 : r[0] + .06, me = o.zaad % 3 === 0 ? [186, 156, 88] : [206, 208, 208]; if (p.ex === 3) { F.blok(N, r[2] - .075, r[1] + .55, r[2] - .05, r[1] + 1.6, f + .035, f + .06, me); for (const y of [.65, 1.48]) F.blok(N, r[2] - .07, r[1] + y, r[2] - .055, r[1] + y + .02, f, f + .04, me); } else kruk(N, x, r[1] + 1.03, f, kant, me);
            if (o.so === 1 && !bus) { bus = true; const bx = (r[0] + r[2]) / 2, vrij = y => !g.some(q => q.t === 5 && q.r[1] < y + .09 && q.r[3] > y - .03 && q.r[0] < bx + .16 && q.r[2] > bx - .16), y = [.98, .8, .3, .15].map(v => r[1] + v).find(vrij); if (y) { F.blok(N, bx - .15, y, bx + .15, y + .06, f, f + .008, me); F.plat(N, bx - .125, y + .013, bx + .125, y + .046, f + .0085, maalK(me, .72)); } F.blok(N, r[0], r[1] + .008, r[2], r[1] + .05, f, f + .016, maalK(k, .92)); }
            for (const y of [.25, 1.05, r[3] - r[1] - .28]) F.blok(N, kant > 0 ? r[0] - .012 : r[2] - .004, r[1] + y, kant > 0 ? r[0] + .004 : r[2] + .012, r[1] + y + .08, d + .005, d + .014, maalK(kz, .9)); }
          else if (p.t === 7 && p.ex!==10) { F.lijst(N, uit_(r, .006), r, d + .0055, d + .0055, dk); doos(N, r, d - .05, d + .005, maalK(kz, .85)); const m = (r[0] + r[2]) / 2; if(p.ex>=6)poortbeslag(N,p,k,d); else if (p.pat !== 16) { F.blok(N, m - .06, r[1] + .95, m + .06, r[1] + .985, d - .045, d - .015, ALU); F.blok(N, m - .02, r[1] + .92, m + .02, r[1] + 1.02, d - .048, d - .04, maalK(ALU, .8)); } F.blok(N, r[0], r[1], r[2], r[1] + .03, d - .05, d - .035, [60, 60, 60]); } }
        if (o.so === 1 || (o.so === 3 && z0 < .3)) F.blok(N, s0, z0 - .03, s1, z0 + .018, d - .03, Math.min(.03, d + .06), [150, 148, 142]); }
      if (!o.rol) F.verloop(N, [[s0, z1 - .075, 1], [s1, z1 - .075, 1], [s1, z1, .5], [s0, z1, .5]], d + .0065, kz); // schaduw van de neg op het kozijn
      if (!o.rol) F.lijst(N, [s0, z0, s1, z1], inset([s0, z0, s1, z1], .008), d + .0068, d + .0068, maalK(kz, .45)); // kitvoeg en schaduwnaad tussen metselwerk en kozijn
      if (S && ba.so > 0 && ba.so < 3 && o.dorpel && z0 > .3) { const t = z0 - zakt(o); F.v0 = 0; F.verloop(S, [[s0 - .02, t - .1, 1], [s1 + .02, t - .1, 1], [s1 + .03, t, .42], [s0 - .03, t, .42]], .018, ba.ru, 1, ba.rv, 0, 0); } // slagschaduw van de dorpel op de baksteen
      if (o.rol) { const k = RAUW[o.rol.verf], kh = o.rol.kast ? KAST : 0, zk = z1 - kh, zb = z0 + (zk - z0) * (1 - o.rol.dicht), a = s0 - .045, b = s1 + .045; // kast met ronde neus, geleiders met een gleuf, lamellen en onderlat
        if (kh) { const Q = [[z1 + .004, 0], [z1 + .006, .085], [z1 - .012, .128], [z1 - .05, .156], [z1 - .1, .165], [zk + .004, .165], [zk, .15], [zk, 0]]; for (let i = 0; i + 1 < Q.length; i++) F.stuk(N, [a, Q[i + 1][0], Q[i + 1][1]], [b, Q[i + 1][0], Q[i + 1][1]], [b, Q[i][0], Q[i][1]], [a, Q[i][0], Q[i][1]], i === 6 ? maalK(k, .7) : k); for (let i = 1; i + 1 < Q.length; i++) { F.stuk(N, [a, Q[0][0], Q[0][1]], [a, Q[i + 1][0], Q[i + 1][1]], [a, Q[i][0], Q[i][1]], [a, Q[i][0], Q[i][1]], k); F.stuk(N, [b, Q[0][0], Q[0][1]], [b, Q[i][0], Q[i][1]], [b, Q[i + 1][0], Q[i + 1][1]], [b, Q[i + 1][0], Q[i + 1][1]], k); } }
        for (const u of [s0 - .02, s1 - .035]) { F.blok(N, u, z0 - .005, u + .055, zk, 0, .046, k, 0, GRIJS, .1, false); F.plat(N, u + (u < s0 ? .049 : 0), z0, u + (u < s0 ? .055 : .006), zk, .0465, maalK(k, .6)); }
        if (o.rol.dicht > .02) { const k=RAUW[o.rol.k]; F.plat(RL, s0 + .03, zb, s1 - .03, zk, .024, k, 0, GRIJS, 0, 1, [0, zb - zk, s1 - s0 - .06, 0]); F.blok(N, s0 + .034, zb, s1 - .034, zb + .055, .016, .036, maalK(k, .96)); if (zb > z0 + .03) F.lig(N, s0 + .034, s1 - .034, zb, zb, d, .036, -1, maalK(k, .5)); } } }
    const GLOED = [[196, 120, 50], [70, 110, 90], [150, 60, 50], [200, 180, 110], [80, 100, 140]];
    // Bijzondere garagedeuren aan de hand van de adresbeelden.
    function poortbeslag(N,p,k,d){
      const r=p.r,[l,z,v,b]=r,m=(l+v)/2,gr=maalK(k,.4),h=b-z;
      const houder=(x,y)=>F.blok(N,x-.066,y-.023,x+.066,y+.023,d-.043,d-.028,[51,52,54]);
      if(p.ex===6){
        F.plat(N,m-.007,z,m+.007,b,d-.042,gr);
        for(const y of [z+h*.171,b-h*.171])for(const kant of [-1,1]){
          const x=kant<0?l+.012:v-.012;
          const e=x+kant*(l-v)*.32;
          F.blok(N,Math.min(x,e),y-.016,Math.max(x,e),y+.016,d-.043,d-.037,maalK(ALU,.77));
        }
        F.blok(N,m+.018,z+.879,m+.055,z+1.084,d-.042,d-.013,ALU);
        houder(m+.095,z+1.017);
      }else if(p.ex===7){
        const kol=v-l>2.54?4:3;
        for(let i=0;i<kol;i++)for(let j=0;j<4;j++){
          const a=[l+.07+(v-l-.07)*i/kol,z+.055+(h-.055)*j/4,l+(v-l-.07)*(i+1)/kol,z+(h-.055)*(j+1)/4];
          const binnen=inset(a,.032);
          F.lijst(N,uit_(a,.022),a,d-.044,d-.024,k);
          F.lijst(N,a,binnen,d-.024,d-.044,maalK(k,.92));
        }
        houder(m,z+.99);
      }else if(p.ex===9){
        F.plat(N,m-.004,z,m+.004,z+.461*h,d-.041,gr);
        houder(v-.37,z+.099);
      }else houder(v-.278,z+.19);
    }
    function lood(V, i, d, z) { const w = i[2] - i[0], h = i[3] - i[1], k = [58, 58, 56]; F.plat(V, i[0] + w * .37, i[1] + h * .3, i[0] + w * .63, i[1] + h * .7, d - .002, GLOED[z % 5]); for (const q of [.22, .37, .63, .78]) F.plat(V, i[0] + w * q - .004, i[1], i[0] + w * q + .004, i[3], d, k); for (const q of [.3, .7]) F.plat(V, i[0], i[1] + h * q - .004, i[2], i[1] + h * q + .004, d - .0005, k); }
    function steen2(S, w) { // baksteen van het proefhuis over het verre muurvlak heen, met lekstrepen onder de dorpels
      F.v0 = 0; const d = .004; for (const q of w.stuk) { if (q.so < 1 || q.so > 3) continue; S.vuil = 0; if (q.so < 3) { veelhoek(S, q, w.O, d, q.ru, q.rv, 0, F.us, 0); continue; } const r = recht(ringen(q, w.O)[0]); if (!r) { q.so = 1; veelhoek(S, q, w.O, d, q.ru, q.rv, 0, F.us, 0); q.so = 3; continue; }
        const n = Math.max(1, Math.round((r[2] - r[0]) / .06)), st = (r[2] - r[0]) / n; for (let i = 0; i < n; i++) { const j = (i * 2 + (Math.abs(Math.round(F.us * 10)) % 40) * 2) * .06, a = r[0] + st * i; S.ruim(4, 6); const m = S.n; for (const [s, z, u, v] of [[a, r[1], .003, j], [a + st, r[1], .003, j + .06], [a + st, r[3], .003 + r[3] - r[1], j + .06], [a, r[3], .003 + r[3] - r[1], j]]) S.pt(F.ox + F.rx * s + F.mx * d, F.zg + z, F.oz + F.rz * s + F.mz * d, F.mx, 0, F.mz, u, v, q.ru, 1, q.rv, 0, 0, 1); S.vier(m); } }
      const b = basis(w.stuk); if (b.so === 1 || b.so === 2) for (const o of w.O) { if (o.z0 < .5 || o.so === 1 || o.so === 2) continue; const zt = o.z0 - .075, zo = Math.max(.02, zt - 1.05), x0 = o.s0 + .02, x1 = o.s1 - .02; if (zt - zo < .2 || w.O.some(p => p !== o && p.s0 < x1 && p.s1 > x0 && p.z1 > zo && p.z0 < zt)) continue; let ok = false; for (const q of w.stuk) if (q === b) { const a = ringen(q, w.O)[0]; let l = 9e9, r = -9e9, t = -9e9, m = 9e9; for (let i = 0; i < a.length; i += 2) { l = Math.min(l, a[i]); r = Math.max(r, a[i]); t = Math.max(t, a[i + 1]); m = Math.min(m, a[i + 1]); } if (l < x0 && r > x1 && t > zt && m < zo + .01) ok = true; } if (!ok || w.stuk.some(q => q !== b && q.so !== 3)) continue;
        const X = [x0, x0 + .07, x1 - .07, x1], A = [.25, .7, .7, .25]; for (let i = 0; i < 3; i++) { S.ruim(4, 6); const m = S.n; for (const [s, z, v] of [[X[i], zo, 0], [X[i + 1], zo, 0], [X[i + 1], zt, A[i + 1]], [X[i], zt, A[i]]]) { S.vuil = v; S.pt(F.ox + F.rx * s + F.mx * .0065, F.zg + z, F.oz + F.rz * s + F.mz * .0065, F.mx, 0, F.mz, F.us + s, z, b.ru, 1, b.rv, 0, 0, 1); } S.vier(m); } S.vuil = 0; } }
    function ding2(N, x, C) { const { s, z, b, h, d } = x, k = RAUW[x.k], a = s - b / 2, e = s + b / 2;
      switch (x.so) {
        case 'regenpijp': { const r = Math.max(.035, Math.min(.06, b / 2)); F.buis(N, s, Math.max(z, -.1), z + h, .075, r + .002, k, 12); for (let y = Math.max(z, 0) + .55; y < z + h - .25; y += 1.75) { F.buis(N, s, y, y + .04, .075, r + .007, maalK(k, .82), 12); F.blok(N, s - r - .035, y + .006, s + r + .035, y + .034, .06, .072, maalK(k, .78)); F.blok(N, s - .012, y + .005, s + .012, y + .035, 0, .04, maalK(k, .7)); } for (let y = 2.0; y < z + h - .3; y += 2) F.buis(N, s, y, y + .07, .075, r + .006, k, 12); break; }
        case 'airco': { const f = Math.max(.3, d), r = Math.min(h * .4, b * .3), cx = a + b * .4, cz = z + h / 2, n = 20; for (let i = 0; i < n; i++) { const p = i / n * 6.2832, q = (i + 1) / n * 6.2832, P = (w, t, dd) => [cx + Math.cos(w) * t, cz + Math.sin(w) * t, dd]; F.stuk(N, P(p, r + .025, f + .002), P(q, r + .025, f + .002), P(q, r, f + .012), P(p, r, f + .012), maalK(k, .95)); F.stuk(N, P(p, 0, f + .003), P(p, r, f + .003), P(q, r, f + .003), P(q, r, f + .003), [62, 64, 66]); } for (const t of [.25, .5, .75, .97]) for (let i = 0; i < n; i++) { const p = i / n * 6.2832, q = (i + 1) / n * 6.2832, P = (w, t) => [cx + Math.cos(w) * t, cz + Math.sin(w) * t, f + .013]; F.stuk(N, P(p, r * t), P(p, r * t + .006), P(q, r * t + .006), P(q, r * t), k); } for (const g of [0, 1, 2, 3]) { const p = g * .7854; F.staaf(N, [cx - Math.cos(p) * r, cz - Math.sin(p) * r, f + .012], [cx + Math.cos(p) * r, cz + Math.sin(p) * r, f + .012], .004, k); } F.lijst(N, [a, z, e, z + h], inset([a, z, e, z + h], .012), f + .001, f + .004, k); F.plat(N, e - .16, z + .06, e - .03, z + h - .06, f + .003, maalK(k, .9)); for (const y of [.2, .5, .8]) F.plat(N, e - .15, z + h * y, e - .04, z + h * y + .008, f + .004, maalK(k, .6)); break; }
        case 'lamp': { const w = Math.min(.12, Math.max(.06, b / 2)), hh = Math.max(.12, Math.min(.3, h)); F.blok(N, s - w * .75, z + .02, s + w * .75, z + hh - .03, .035, .032 + Math.max(.09, Math.min(.2, d)), [232, 226, 204]); F.blok(N, s - w - .008, z + hh - .02, s + w + .008, z + hh + .008, .02, .045 + Math.max(.09, Math.min(.2, d)), k); break; }
        case 'huisnummer': {
          const stijl = x.c & 7, letter = x.c >> 3;
          const tekst = String(x.a) + (letter > 0 && letter <= 26 ? String.fromCharCode(64 + letter) : '');
          cijfer(C, s, z, h, .012, tekst, stijl === 1 ? 1 : 0, stijl === 1 || stijl === 3 ? [40, 40, 42] : W1);
          if (stijl !== 1) {
            const r = Math.max(x.b / 2, tekst.length * h * .32 + .023);
            F.blok(N, s - r, z - .026, s + r, z + h + .026, 0, .01, stijl === 3 ? [238, 236, 228] : stijl === 2 ? [72, 76, 80] : [22, 62, 128]);
          }
          break;
        }
        case 'bel': F.blok(N, s - .03, z, s + .03, z + .1, 0, .018, [228, 226, 218]); F.blok(N, s - .011, z + .055, s + .011, z + .078, .018, .024, [90, 92, 94]); break;
        case 'bank': { const g = grond(s, .35), t = g + .45, n = 4; for (let i = 0; i < n; i++) { const y = .13 + (d - .15) * i / n; F.blok(N, a - .003, t - .02, e + .003, t + .005, y, y + (d - .15) / n - .012, k); } break; }
        case 'luik': { const lw = b / 2 + .02; for (const m of [0, 1]) { const u0 = m ? e + .02 : a - lw - .02, r = [u0, z + .01, u0 + lw, z + h - .01]; F.lijst(N, r, inset(r, .012), .052, .058, k); F.lijst(N, inset(r, .012), inset(r, .07), .058, .058, k); F.lijst(N, inset(r, .07), inset(r, .085), .058, .05, maalK(k, .8)); for (const y of [.2, h - .25]) F.blok(N, m ? r[0] - .01 : r[2] - .12, z + y, m ? r[0] + .12 : r[2] + .01, z + y + .03, .056, .066, DONKER); } break; }
        case 'ventilatie': { const n = Math.max(2, Math.round(h / .025)); for (let i = 0; i < n; i++) F.lig(N, a + .01, e - .01, z + h * (i + 1) / n, z + h * i / n, .018, .034, 1, k); break; }
        case 'schotel': F.staaf(N, [s, z + h / 2 - .1, .35], [s + .05, z + h / 2 - .02, .8], .008, ALU); F.blok(N, s + .02, z + h / 2 - .05, s + .08, z + h / 2 + .01, .78, .86, [90, 92, 94]); break;
        case 'brievenbus': F.plat(N, a + .03, z + h - .1, e - .03, z + h - .06, Math.max(.08, d) + .002, maalK(k, .5)); break;
        case 'klimplant': { const n = Math.min(260, Math.round(b * h * 60)); let q = 7 + Math.round(s * 100); const R = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const x0 = a + R() * b, y0 = z + R() * h, t = .05 + R() * .05, u = R() * 6.28, dd = Math.max(.06, d * .5) + R() * .05, c = Math.cos(u) * t, f = Math.sin(u) * t; F.stuk(N, [x0 - c, y0 - f, dd], [x0 + f * .7, y0 - c * .7, dd + .02], [x0 + c, y0 + f, dd + .01], [x0 - f * .7, y0 + c * .7, dd + .02], maalK(k, .7 + R() * .6)); } break; }
      } }
    // huisnummers
    const tekens = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const CC = { n: 0, p: [], no: [], u: [], k: [], i: [] }, cijfer = (C, s, z, h, d, tekst, stijl, k) => { let x = s - (tekst.length - 1) * h * .3; for (const t of tekst) { const n = tekens.indexOf(t); if (n >= 0) { const q = CC.n; for (const [u, y, a, b] of [[x - h * .4, z, 0, 0], [x + h * .4, z, 1, 0], [x + h * .4, z + h, 1, 1], [x - h * .4, z + h, 0, 1]]) { CC.p.push(...F.P(u, y, d + .003)); CC.no.push(F.mx, 0, F.mz); CC.u.push((n % 18 + .04 + a * .92) / 18, 1 - (stijl * 2 + Math.floor(n / 18) + 1 - b) / 4); CC.k.push(LUT[k[0]], LUT[k[1]], LUT[k[2]]); CC.n++; } CC.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } x += h * .6; } };
    let cijferM = null; const cijferMat = () => { if (cijferM) return cijferM; const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; ['800 88px Overpass,Arial', '700 92px Arial Narrow,Arial'].forEach((f, r) => { g.font = f + ',sans-serif'; g.save(); g.translate(0, r * 128); g.scale(.66, .66);
        for (let i = 0; i < tekens.length; i++) g.fillText(tekens[i], (i % 18 + .5) * c.width / 18 / .66, (32 + 64 * Math.floor(i / 18)) / .66 + 5, 65);
        g.restore(); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return cijferM = new THREE.MeshLambertMaterial({ map: t, alphaTest: .45, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); };

    // ============ ver: per blok van 256 m, dichtbij eerst
    const mesh = (g, m, schaduw, naam) => { const q = new THREE.Mesh(g, m); q.castShadow = schaduw; q.receiveShadow = true; q.matrixAutoUpdate = false; q.name = naam; scene.add(q); return q; }, zet = (M, k, v) => { let l = M.get(k); if (!l) M.set(k, l = []); l.push(v); }, BL = new Map(), C1 = new Map(), C2 = new Map(), VAK1 = 80, VAK2 = 40, N_ = GEB.length / GB, sx = K.S ? K.S.x : 330, sy = K.S ? K.S.y : 1150, bij = self.GEVELS_BIJ;
    for (let g = 0; g < N_; g++) { const x = GEB[g * GB] / 100, y = GEB[g * GB + 1] / 100; if (bij && !bij.some(b => Math.hypot(b[0] - x, b[1] - y) < b[2])) continue; zet(BL, Math.floor(x / 256) + ',' + Math.floor(y / 256), g); zet(C1, Math.floor(x / VAK1) + ',' + Math.floor(y / VAK1), g); zet(C2, Math.floor(x / VAK2) + ',' + Math.floor(y / VAK2), g); }
    if (mobiel) for (const [k, l] of [...BL]) if (l.length < 20) { const [i, j] = k.split(',').map(Number); BL.delete(k); for (const g of l) zet(BL, 'g' + Math.floor(i / 3) + ',' + Math.floor(j / 3), g); } // telefoon: losse boerderijen en randblokjes per 768 m bij elkaar, dat scheelt aanroepen
    const afst = l => l.reduce((d, g) => Math.min(d, Math.hypot(GEB[g * GB] / 100 - sx, GEB[g * GB + 1] / 100 - sy)), 9e9);
    const blokken = async L => { for (const [l] of L) { const VM = new Vorm(false, 8192), VG = new Vorm(true, 2048); let n = 0; for (const g of l) { laag0(VM, VG, g); if (++n % 10 === 0) await adem(); } if (VM.n) mesh(VM.geo(), muurM, true, 'huis_ver'); if (VG.n) mesh(VG.geo(), ruitM, true, 'huis_glas'); await adem(); } };
    { const L = [...BL.values()].map(l => [l, afst(l)]).sort((a, b) => a[1] - b[1]), v = K.laat ? K.VROEG : 1e9; await blokken(L.filter(q => q[1] <= v)); const ver = L.filter(q => q[1] > v); if (ver.length) K.laat.push(['gevels', () => blokken(ver)]); } // de verte na het eerste beeld

    // ============ midden en dichtbij rond de wandelaar
    let MAT = null; const matten = () => { // materialen van het proefhuis; staat perceel_mat.js nog niet klaar, dan haalt dit bestand het zelf op
      const P = self.PMAT; if (!P) return null; const st = P.maak(K, 'baksteen', { vertexColors: true, gemeten: true, strepen: 'attribuut', huis: 1, polygonOffset: true }), oud = st.__luVoor || st.onBeforeCompile, sl = (st.__luSleutel ? st.__luSleutel.call(st) : st.customProgramCacheKey()) + '_voegk'; st.polygonOffset = true; st.polygonOffsetFactor = -1; st.polygonOffsetUnits = -2; // lucht_shaders.js geeft bij opvragen een omwikkelde functie: de onderliggende pakken, anders roepen ze elkaar aan. Voegkleur per muur in plaats van per materiaal
      st.onBeforeCompile = function (s, r) { oud.call(this, s, r); const a = 'uniform vec3 pmKleur,pmVoeg;', b = '{vec2 p=vPm,dx=dFdx(p),dy=dFdy(p);vec4 A,B;', c = s.vertexShader.includes('#include <begin_vertex>'); if (!s.fragmentShader.includes(a) || !s.fragmentShader.includes(b) || !c || !s.fragmentShader.includes('vec3 pmFoto(')) return; s.fragmentShader = s.fragmentShader.replace(a, 'uniform vec3 pmKleur;varying vec3 vVoegk;vec3 pmVoeg;').replace(b, b + 'pmVoeg=pmFoto(vVoegk);'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 voegk;varying vec3 vVoegk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVoegk=voegk;'); }; st.customProgramCacheKey = () => sl;
      return { st, kz: P.maak(K, 'kozijn', { vertexColors: true, verweerd: .3 }), rl: P.maak(K, 'rolluik', { vertexColors: true }) }; };
    if (!self.PMAT) { const s = document.createElement('script'); s.src = 'perceel_mat.js'; await new Promise(k => { s.onload = s.onerror = k; document.head.append(s); }); }
    try { MAT = matten(); } catch (e) { console.error('module huis: materialen van dichtbij', e); }
    const R1 = mobiel ? 100 : 280, R2 = MAT ? mobiel ? 42 : 75 : 0, klaar = new Map();
    function* bouw(sl) {
      const [laag, k] = [sl[0], sl.slice(2)], m = []; let n = 0;
      if (laag === '1') { const V = new Vorm(false, 8192); for (const g of C1.get(k) || []) { lees(g, w => { const ba = basis(w.stuk); for (const o of w.O) open1(V, o, ba); for (const x of w.X) ding1(V, x); dakschaduw(V, w, false); lek(V, w); }); if (++n % 2 === 0) yield; } if (V.n) m.push(mesh(V.geo(), muurM, true, 'huis_midden')); }
      else { const S = new Net(true, 4096), N = new Net(false, 8192), RL = new Net(false, 256); CC.n = 0; CC.p = []; CC.no = []; CC.u = []; CC.k = []; CC.i = [];
        for (const g of C2.get(k) || []) { const W = []; lees(g, w => W.push([w, { ...F }])); for (const [w, f] of W) { Object.assign(F, f); const ba = basis(w.stuk); steen2(S, w); S.vuil = 0; dakschaduw(S, w, true); for (const o of w.O) { open2(N, S, RL, o, ba); F.v0 = 0; } for (const x of w.X) ding2(N, x, CC); if (++n % 6 === 0) yield; } yield; }
        const drie = [[S, MAT.st, 'huis_steen'], [N, MAT.kz, 'huis_kozijn'], [RL, MAT.rl, 'huis_rolluik']]; for (const [V, mt, naam] of drie) if (V.n) { m.push(mesh(V.geo(), mt, false, naam)); yield; }
        if (CC.n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CC.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(CC.no), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(CC.u), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CC.k), 3)); g.setIndex(CC.i); m.push(mesh(g, cijferMat(), false, 'huis_nummer')); } }
      klaar.set(sl, m); }
    const ruimOp = k => { for (const m of klaar.get(k)) { scene.remove(m); m.geometry.dispose(); } klaar.delete(k); }, VK = { 1: [VAK1, R1, C1], 2: [VAK2, R2, C2] };
    const wens = (x, y) => { const L = []; for (const laag of ['1', '2']) { const [v, R, C] = VK[laag]; if (!R) continue; for (let i = Math.floor((x - R) / v); i <= Math.floor((x + R) / v); i++) for (let j = Math.floor((y - R) / v); j <= Math.floor((y + R) / v); j++) { const c = i + ',' + j; if (!C.has(c)) continue; const d = Math.hypot(Math.max(i * v - x, 0, x - (i + 1) * v), Math.max(j * v - y, 0, y - (j + 1) * v)); if (d < R) L.push([laag + ':' + c, d - (laag === '1' ? 25 : 0)]); } } return L.sort((a, b) => a[1] - b[1]); };
    const tel = { stappen: 0, traag: 0, ergste: 0, waar: '' }; let lx = 1e9, ly = 1e9, bezig = null, bezigK = '', wacht = [];
    const plan = (x, y) => { const sprong = Math.hypot(x - lx, y - ly) > 60; lx = x; ly = y; const w = wens(x, y), wil = new Set(w.map(q => q[0])); wacht = w.filter(q => !klaar.has(q[0]) && q[0] !== bezigK).map(q => q[0]); for (const k of [...klaar.keys()]) if (!wil.has(k)) { const [v, R] = VK[k[0]], [i, j] = k.slice(2).split(',').map(Number), d = Math.hypot((i + .5) * v - x, (j + .5) * v - y); if (d > R + v * 1.3) ruimOp(k); } return sprong; };
    const werk = ms => { const t = performance.now(); while (performance.now() - t < ms) { if (!bezig) { const k = wacht.shift(); if (!k) return true; if (klaar.has(k)) continue; bezig = bouw(k); bezigK = k; } const t1 = performance.now(), k = bezigK; if (bezig.next().done) { bezig = null; bezigK = ''; } const d = performance.now() - t1; tel.stappen++; if (d > 6) tel.traag++; if (d > tel.ergste) { tel.ergste = d; tel.waar = k; } } return !bezig && !wacht.length; };
    let beginWerk = null;
    K.opFrame.push((dt, S) => {
      if (Math.hypot(S.x - lx, S.y - ly) > 5 && plan(S.x, S.y)) {
        beginWerk = null;
        const nu = performance.now();
        while (performance.now() - nu < (bij ? 6e4 : 350) && !werk(40));
        return;
      }
      if (!wacht.length && !bezig) { beginWerk = null; return; }
      if (mobiel || bij) { werk(mobiel ? 2 : 4); return; }
      // Verdeel de opbouw van details. Bij een achterstand van drie meter
      // krijgt de wachtrij weer het volledige budget, ook bij lage fps.
      if (!beginWerk) beginWerk = { x: S.x, y: S.y };
      const achter = Math.hypot(S.x - beginWerk.x, S.y - beginWerk.y);
      if (werk(Math.min(4, Math.max(1.1, achter * 1.4)))) beginWerk = null;
    });
    K.HUIZEN = { aantal: N_, index: Array.from({ length: N_ }, (_, g) => GEB[g * GB + 6]), klaar, stand: () => ({ vakken: klaar.size, wacht: wacht.length + (bezig ? 1 : 0), ...tel }), nul: () => Object.assign(tel, { stappen: 0, traag: 0, ergste: 0, waar: '' }) };
    plan(sx, sy); for (let n = 0; n < 400 && !werk(8); n++) await adem();
  }
  // ---------- op het dak: kasten, luiken, airco's (dakding), stukken met een ander soort dak en daken die voorbij de muur doorlopen (dakveel)
  async function dakExtra(K, H, { blok, maal, Bouw, LGn }) {
    const i32 = q => new Int32Array(bin(q.d)), GL = LGn('glad'), cm = v => v / 100;
    if (H.dakveel) { const a = i32(H.dakveel), LN = H.dakveel.lagen.map(n => Math.max(0, LGn(n))), maat = LN.map(Bouw.herhalingen); // hoeveel herhalingen per meter dit materiaal heeft
      for (let p = 0; p < a.length;) { const n = a[p], l = a[p + 1], k = [a[p + 2], a[p + 3], a[p + 4]], h = a[p + 5] / 1000, P = []; p += 6; for (let i = 0; i < n; i++, p += 3) P.push([cm(a[p]), cm(a[p + 1]), cm(a[p + 2])]);
        let N = [0, 0, 0]; for (let i = 0; i < n; i++) { const q = P[i], r = P[(i + 1) % n]; N[0] += (q[1] - r[1]) * (q[2] + r[2]); N[1] += (q[2] - r[2]) * (q[0] + r[0]); N[2] += (q[0] - r[0]) * (q[1] + r[1]); } const m = Math.hypot(...N) || 1; N = N.map(v => v / m); const R = [Math.cos(h), Math.sin(h), 0], O = [N[1] * R[2] - N[2] * R[1], N[2] * R[0] - N[0] * R[2], N[0] * R[1] - N[1] * R[0]], dot = (q, v) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2], b = blok(P[0][0], P[0][1]), i0 = b.nr; // steile zijkantjes hebben geen goot: dan is R niet in het vlak, maar daar ligt alleen glad materiaal op
        const V = P.map(q => new THREE_.Vector2(dot(q, R), dot(q, O))), T = THREE_.ShapeUtils.triangulateShape(V, []); P.forEach((q, i) => b.punt(q[0], q[1], q[2], N, R, V[i].x * maat[l][0], V[i].y * maat[l][1], -1, -1, k, LN[l]));
        for (const t of T) { const [q, r, s] = t.map(i => P[i]), e = [r[0] - q[0], r[1] - q[1], r[2] - q[2]], f = [s[0] - q[0], s[1] - q[1], s[2] - q[2]], w = (e[1] * f[2] - e[2] * f[1]) * N[0] + (e[2] * f[0] - e[0] * f[2]) * N[1] + (e[0] * f[1] - e[1] * f[0]) * N[2]; b.drie(i0 + t[0], i0 + t[w > 0 ? 1 : 2], i0 + t[w > 0 ? 2 : 1]); } } await K.adem(); }
    if (H.dakding) { const a = i32(H.dakding); for (let p = 0; p < a.length; p += 12) { const x = cm(a[p]), y = cm(a[p + 1]), z = cm(a[p + 2]), h = a[p + 3] / 1000, hel = a[p + 4] / 1000, w = cm(a[p + 5]) / 2, l = cm(a[p + 6]) / 2, H_ = cm(a[p + 7]), so = a[p + 8], k = [a[p + 9], a[p + 10], a[p + 11]], c = Math.cos(h), s = Math.sin(h), th = Math.tan(hel), B = blok(x, y), P = (u, v, t) => [x + c * u - s * v, y + s * u + c * v, z + t]; // rechtop staand blok, voet in het dak
      const kist = (B, u0, v0, u1, v1, t0, t1, k) => { const q = maal(k, .82); B.vier(P(u0, v0, t0 + v0 * th), P(u1, v0, t0 + v0 * th), P(u1, v0, t1), P(u0, v0, t1), k, GL); B.vier(P(u1, v0, t0 + v0 * th), P(u1, v1, t0 + v1 * th), P(u1, v1, t1), P(u1, v0, t1), q, GL); B.vier(P(u1, v1, t0 + v1 * th), P(u0, v1, t0 + v1 * th), P(u0, v1, t1), P(u1, v1, t1), k, GL); B.vier(P(u0, v1, t0 + v1 * th), P(u0, v0, t0 + v0 * th), P(u0, v0, t1), P(u0, v1, t1), q, GL); B.vier(P(u0, v0, t1), P(u1, v0, t1), P(u1, v1, t1), P(u0, v1, t1), k, GL); };
      if (so === 1) { const e = .1, g = (u, v, t) => P(u, v * Math.cos(hel) - t * Math.sin(hel), v * Math.sin(hel) + t * Math.cos(hel)), q = maal(k, .82); B.vier(g(-w, -l, e), g(w, -l, e), g(w, l, e), g(-w, l, e), k, GL); B.vier(g(-w, -l, 0), g(w, -l, 0), g(w, -l, e), g(-w, -l, e), q, GL); B.vier(g(w, -l, 0), g(w, l, 0), g(w, l, e), g(w, -l, e), q, GL); B.vier(g(w, l, 0), g(-w, l, 0), g(-w, l, e), g(w, l, e), q, GL); B.vier(g(-w, l, 0), g(-w, -l, 0), g(-w, -l, e), g(-w, l, e), q, GL); continue; } // luik: plat op het dak
      if (so === 2) {
        // De buitenunit rust op twee rubberbalken. De steunpunten volgen
        // het afschot, het huis blijft rechtop. Alleen de nabije bouwgroep
        // bevat de gebogen schoepen, ringen en lamellen.
        const F = blok(x, y, 100, 1), staal = [135,142,146], voet = [56,60,61];
        const hoog = Math.max(.21,H_ + l * th), onder = Math.min(hoog*.26,.086 + Math.abs(l * th));
        const ver = Math.min(.097,Math.min(w,l)*.25);
        for (const q of [-w*.661,w*.661]) {
          kist(B,q-ver,-l-.023,q+ver,l+.023,-.067,onder+.016,voet);
        }
        kist(B,-w,-l,w,l,onder,hoog,k);
        kist(F,-w-.009,-l-.013,w+.009,l+.013,hoog-.033,hoog+.005,maal(k,.921));
        const r = Math.min(.647*w,(hoog-onder)*.406), U = -.174*w, t = (hoog+onder)*.5;
        const vlak = (a,b,c,d,diep,kleur) => F.vier(P(a,diep,b),P(c,diep,b),P(c,diep,d),P(a,diep,d),kleur,GL);
        const cirkel = (i,f,d) => P(U+r*f*Math.cos(i),-l-d,t+r*f*Math.sin(i));
        const n = 20;
        for (let j = 0;j<n;j++){
          const a=j*6.283185/n, b=(j+1)*6.283185/n;
          const rand = (f,g,u,v,kleur) => F.vier(cirkel(a,f,u),cirkel(a,g,v),cirkel(b,g,v),cirkel(b,f,u),kleur,GL);
          rand(0,1,.005,.005,[47,50,51]);
          rand(.91,1,.014,.006,staal);
          rand(.863,.894,.018,.018,[165,169,170]);
          rand(0,.177,.024,.021,[111,116,118]);
        }
        for(let j=0;j<5;j++){
          const a=j*1.256637;
          F.vier(cirkel(a,.161,.011),cirkel(a+.452,.824,.011),cirkel(a+.912,.741,.012),cirkel(a+.604,.216,.013),[83,89,92],GL);
        }
        for(let j=-5;j<=5;j++){
          const an=j*.158, dx=Math.sqrt(.792-an*an)*r, h=t+an*r;
          vlak(U-dx,h-.004,U+dx,h+.004,-l-.026,staal);
        }
        vlak(w*.584,onder+.018,w*.604,hoog-.039,-l-.006,staal);
        vlak(w*.665,hoog-(hoog-onder)*.272,w*.895,hoog-(hoog-onder)*.193,-l-.005,maal(k,.63));
        for(let j=1;j<10;j++){
          const y=onder+(hoog-onder)*(.057+.087*j);
          F.vier(P(.862*w,l+.006,y),P(-.862*w,l+.006,y),P(-.862*w,l+.013,y+.021),P(.862*w,l+.013,y+.021),staal,GL);
        }
        continue;
      }
      kist(B, -w, -l, w, l, -.05, Math.max(.12, H_ + l * th), k); if (so === 0 && H_ > .3) kist(B, -w - .03, -l - .03, w + .03, l + .03, H_ + l * th - .03, H_ + l * th + .015, maal(k, .9));
      if (so === 3) { const t = H_ + l * th, T = P(0, 0, t + Math.min(w, l) * 1.6), e = [P(-w, -l, t), P(w, -l, t), P(w, l, t), P(-w, l, t)]; for (let i = 0; i < 4; i++) B.vier(e[i], e[(i + 1) % 4], T, T, maal([90, 92, 94], i & 1 ? .85 : 1), GL); } } } }
})();
