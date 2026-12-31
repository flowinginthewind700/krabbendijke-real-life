// GEVELFOTO'S: echte foto's op de muur. gevelfoto.json en de plaatjes komen uit src/prep_gevelfoto.py (uitleg voor de eigenaar: src/GEVELFOTO.md).
//  - Ver weg: alle fotogevels samen in een mesh per blok, met een klein overzichtsplaatje. Dichtbij: per foto een eigen mesh met het scherpe plaatje,
//    dat pas geladen wordt als je in de buurt komt en daarna weer wordt vrijgegeven.
//  - Ramen en deuren liggen echt terug in de muur, met dagkanten; het glas (rood kanaal van het masker) spiegelt en is 's avonds soms verlicht.
//  - mod_gevels.js vraagt per muurvlak self.GEVELFOTO of er een foto is en laat het dan weg (dus ook de verzonnen ramen en deuren).
//    Muren van de modules bijzonder en perceel worden hier zelf weggeknipt.
// Dit bestand staat in index.html VOOR mod_gevels.js. Zonder foto's doet het niets.
'use strict';
{
  const alleen = (location.hash.match(/mods=([\w,]+)/) || [])[1], DOET = !alleen || alleen.split(',').includes('gevelfoto');
  const DATA = DOET ? fetch('gevelfoto.json').then(r => r.ok ? r.json() : null).catch(() => null) : Promise.resolve(null);
  const MUUR = []; // [x, y, rx, ry] per muurvlak met foto
  let BEZIG = null;
  // is dit muurvlak (oorsprong en richting, kaartmeters) vervangen door een foto?
  const wand = (x, y, rx, ry) => { for (const m of MUUR) if (Math.abs(m[0] - x) < .25 && Math.abs(m[1] - y) < .25 && m[2] * rx + m[3] * ry > .995) return true; return false; };
  self.GEVELFOTO = DOET ? { async begin(K) { await (BEZIG = BEZIG || bouw(K).catch(e => { MUUR.length = 0; console.error('module gevelfoto', e); })); return MUUR.length ? wand : null; } } : null;

  async function bouw(K) {
    const D = await DATA; if (!D || !D.fotos || !D.fotos.length) return;
    const { THREE, scene, mobiel, TEX } = K, CX = K.CX, CY = K.CY, V2 = THREE.Vector2, versie = '?v=' + D.versie, klem = (v, a, b) => Math.min(b, Math.max(a, v));
    const beeld = async (naam, o) => { const r = await fetch(naam + '.jpg' + versie, { priority: 'low' }); if (!r.ok) throw new Error(naam + ' ' + r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', ...o }); };
    const plaat = (b, srgb, mips) => { const t = new THREE.Texture(b); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = mobiel ? 4 : 8; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t; };

    // ---------- kleur: de belichting (lucht_shaders.js) maakt kleuren verzadigder en contrastrijker dan een foto. Deze tabel rekent dat terug,
    // zodat de muur in de zon dezelfde kleur op het scherm krijgt als op de foto. Zelfde rekenwijze als mod_gevels.js.
    const TERUG = (() => {
      const B = (self.LUCHT && LUCHT.U.luBel.value) || { x: 1.02, y: 1.46, z: 1.07, w: 1.125 }, lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
      const agx = c => { let q = [.842479 * c[0] + .078434 * c[1] + .079224 * c[2], .042328 * c[0] + .878469 * c[1] + .079166 * c[2], .042376 * c[0] + .078434 * c[1] + .879143 * c[2]].map(v => { v = klem((Math.log2(Math.max(v * B.x, 1e-9)) + 12.47393) / 16.5, 0, 1); const a = v * v, b = a * a; return Math.pow(Math.max(15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232, 0) * B.w, B.y); }); const l = .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; q = q.map(v => Math.max(0, l + (v - l) * B.z)); return [1.196879 * q[0] - .098021 * q[1] - .09903 * q[2], -.052897 * q[0] + 1.151903 * q[1] - .098961 * q[2], -.052972 * q[0] - .098043 * q[1] + 1.151074 * q[2]].map(v => 255 * klem(v, .004, 1)); };
      const terug = c => { let k = c.slice(); for (let n = 0; n < 16; n++) { const o = agx(k.map(v => lin(v) * 1.35)); k = k.map((v, i) => klem(v * Math.pow(c[i] / o[i], .6), 3, 250)); } const m = (c[0] + c[1] + c[2]) / (k[0] + k[1] + k[2]), f = Math.pow(m, m < 1 ? .75 : .45); return k.map(v => klem(v * f, 0, 242)); };
      const n = 17, d = new Uint8Array(n * n * n * 4); let i = 0; for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const c = terug([r, g, b].map(v => Math.max(4, v * 255 / (n - 1)))); d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = 255; }
      const t = new THREE.Data3DTexture(d, n, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; })();
    const LEEG = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 134, 255]), 1, 1); t.needsUpdate = true; return t; })();
    const U = { gfTerug: { value: TERUG }, gfDag: { value: 1 }, gfRuis: { value: TEX.vuil || TEX.wolk } };

    // ---------- materiaal: foto als kleur, masker voor glas en relief
    function materiaal(foto, masker, ver) {
      const m = new THREE.MeshStandardMaterial({ map: foto, roughness: .92, metalness: 0 }); m.shadowSide = THREE.BackSide; const u = { gfMasker: { value: masker || LEEG }, gfMaat: { value: new V2(1, 1) } }; m.userData.gf = u;
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gfKant;varying vec4 vGf;varying vec3 vGw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGf=gfKant;vGw=(modelMatrix*vec4(position,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vGf;varying vec3 vGw;uniform sampler2D gfMasker,gfRuis;uniform highp sampler3D gfTerug;uniform float gfDag;float gfG;vec3 gfRuw;
vec3 gfKleur(vec3 c){c=pow(clamp(c,0.,1.),vec3(1./2.2));vec3 t=texture(gfTerug,c*(16./17.)+.5/17.).rgb;return pow(t,vec3(2.2));}`)
          .replace('#include <map_fragment>', `
vec4 gfT=texture2D(map,vMapUv),gfM=texture2D(gfMasker,vMapUv);gfRuw=gfT.rgb;gfG=vGf.z>.5?0.:smoothstep(.35,.65,gfM.r);
{ float van=length(vGw-cameraPosition),dicht=1.-smoothstep(2.,14.,van);vec3 r1=texture2D(gfRuis,vMapUv*vGf.w*1.7).rgb-.5; // van heel dichtbij wat korrel, anders is de foto wazig
  gfT.rgb*=1.+(r1.r*.5+r1.g*.3)*.55*dicht*(1.-gfG); }
diffuseColor.rgb=gfKleur(gfT.rgb)*vGf.x*(1.-gfG);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.93,.05,gfG);')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 op=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),la=normalize(cross(op,normal)+vec3(1e-5));vec2 px=1./vec2(textureSize(gfMasker,0));float a=1.-smoothstep(3.,16.,length(vGw-cameraPosition));
  float h0=texture2D(gfMasker,vMapUv).b,hx=texture2D(gfMasker,vMapUv+vec2(px.x,0.)).b,hy=texture2D(gfMasker,vMapUv-vec2(0.,px.y)).b; // relief van voegen en randen
  vec4 g=texture2D(gfRuis,vGw.xz*.11+vGw.y*.09);
  normal=normalize(normal+(1.-gfG)*a*1.6*(la*(h0-hx)+op*(h0-hy))+gfG*(la*(g.r-.5)*.02+op*(g.g-.5)*.02)); }`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(gfG>.01){ // achter het glas: wat de foto laat zien (gordijn, kamer), gedempt en zonder felle weerschijn; 's avonds bij een deel van de ramen licht
  float l=dot(gfRuw,vec3(.2126,.7152,.0722)),nacht=1.-gfDag;vec3 k=mix(gfRuw,vec3(l),.35)*min(1.,.5/max(l,.05))*.62;
  totalEmissiveRadiance+=gfG*(k*gfDag*.55+nacht*vGf.y*(vec3(1.25,.82,.46)*(.12+1.5*k)));}`)
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(vec3(.03),vec3(.15),gfG);');
      };
      m.customProgramCacheKey = () => 'gevelfoto2'; void ver; return m;
    }

    // ---------- vorm: muurvlak met gaten, verdiepte ramen en dagkanten. gfKant = [schaduw in de dagkant, verlicht 's avonds, geen glas, korrelmaat]
    const DORPEL = .035;
    function vorm(fotos, uvVan) {
      const p = [], no = [], uv = [], ka = [], ix = [], groep = [];
      for (const f of fotos) {
        const [bw, bh] = f.maat, korrel = bw / f.R, naarUv = uvVan(f), i0 = ix.length; let zaad = 0; for (const c of f.naam) zaad = (zaad * 31 + c.charCodeAt(0)) >>> 0;
        for (const v of f.vlakken) {
          const [ox, oy] = v.o, [rx, ry] = v.r, mx = ry, my = -rx, [t0, t1, tx, ty] = v.t, V0 = .002; // 2 mm voor de muur
          const pt = (s, z, d, n, u, w, k) => { p.push(ox + rx * s + mx * d - CX, v.zg + z, CY - (oy + ry * s + my * d)); no.push(...n); const q = naarUv((tx + (u - t0) * f.R) / bw, (ty + (t1 - w) * f.R) / bh); uv.push(q[0], q[1]); ka.push(...k); return p.length / 3 - 1; };
          const N = [mx, 0, -my], vlak = (a, b, c, d) => ix.push(a, b, c, a, c, d), RM = v.ramen, los = [1, 0, 1, korrel];
          const naar2 = l => { const r = []; for (let i = 0; i < l.length; i += 2) r.push(new V2(l[i], l[i + 1])); return r; }, buiten = naar2(v.omtrek[0]), gat = v.omtrek.slice(1).map(naar2);
          const boog = ([a, , c, e, , , r]) => { const l = [new V2(a, e - (r || 0))], n = r ? 8 : 1; for (let i = 1; i < n; i++) { const q = 2 * i / n - 1; l.push(new V2(a + (c - a) * i / n, e - r * q * q)); } l.push(new V2(c, e - (r || 0))); return l; }; // getoogde bovenkant, van links naar rechts
          const open = []; for (const q of RM) { const [a, b, c] = q, g = [new V2(a, b), ...boog(q), new V2(c, b)]; if (g.every(q => binnen(buiten, q))) { gat.push(g); open.push(true); } else open.push(false); }
          const al = [...buiten, ...gat.flat()], T = THREE.ShapeUtils.triangulateShape(buiten, gat), b0 = p.length / 3; for (const q of al) pt(q.x, q.y, V0, N, q.x, q.y, los);
          for (const [a, b, c] of T) { const A = al[a], B = al[b], C = al[c], kr = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); if (Math.abs(kr) < 1e-8) continue; kr > 0 ? ix.push(b0 + a, b0 + b, b0 + c) : ix.push(b0 + a, b0 + c, b0 + b); }
          RM.forEach((raam, i) => { const [a, b, c, e, diep, deur, pijl = 0] = raam, ez = e - pijl;
            if (!open[i]) return; zaad = (zaad * 1103515245 + 12345) >>> 0; const aan = (zaad >> 16) % 100 < 42 ? .6 + ((zaad >> 8) % 40) / 100 : 0, k = [1, aan, 0, korrel], d = V0 - diep;
            vlak(pt(a, b, d, N, a, b, k), pt(c, b, d, N, c, b, k), pt(c, e, d, N, c, e, k), pt(a, e, d, N, a, e, k));
            // dagkanten: het stuk muur vlak naast de opening loopt de hoek om
            const w0 = [.96, 0, 1, korrel], w1 = [.7, 0, 1, korrel], L = [rx, 0, -ry], R = [-rx, 0, ry], u = .01, g = Math.min(diep, .1);
            vlak(pt(a, b, V0, L, a - u, b, w0), pt(a, b, d, L, a - u - g, b, w1), pt(a, ez, d, L, a - u - g, ez, w1), pt(a, ez, V0, L, a - u, ez, w0));
            vlak(pt(c, b, d, R, c + u + g, b, w1), pt(c, b, V0, R, c + u, b, w0), pt(c, ez, V0, R, c + u, ez, w0), pt(c, ez, d, R, c + u + g, ez, w1));
            const B = boog(raam), w2 = [.55, 0, 1, korrel], w3 = [.8, 0, 1, korrel]; for (let j = 0; j + 1 < B.length; j++) { const A = B[j], C = B[j + 1], h = Math.hypot(C.x - A.x, C.y - A.y), n = [rx * (C.y - A.y) / h, -(C.x - A.x) / h, -ry * (C.y - A.y) / h]; vlak(pt(A.x, A.y, d, n, A.x, A.y + u + g, w2), pt(C.x, C.y, d, n, C.x, C.y + u + g, w2), pt(C.x, C.y, V0, n, C.x, C.y + u, w3), pt(A.x, A.y, V0, n, A.x, A.y + u, w3)); }
            const uit = deur ? 0 : DORPEL, hd = deur ? .02 : .055; // onderdorpel steekt iets uit
            vlak(pt(a, b, V0 + uit, [0, 1, 0], a, b - .012, w0), pt(c, b, V0 + uit, [0, 1, 0], c, b - .012, w0), pt(c, b, d, [0, 1, 0], c, b - .03, w0), pt(a, b, d, [0, 1, 0], a, b - .03, w0));
            if (uit) { const q = V0 + uit; vlak(pt(a, b - hd, q, N, a, b - hd, los), pt(c, b - hd, q, N, c, b - hd, los), pt(c, b, q, N, c, b, los), pt(a, b, q, N, a, b, los)); vlak(pt(a, b - hd, V0, R, a, b - hd, w1), pt(a, b - hd, q, R, a, b - hd, w0), pt(a, b, q, R, a, b, w0), pt(a, b, V0, R, a, b, w1)); vlak(pt(c, b - hd, q, L, c, b - hd, w0), pt(c, b - hd, V0, L, c, b - hd, w1), pt(c, b, V0, L, c, b, w1), pt(c, b, q, L, c, b, w0)); vlak(pt(a, b - hd, V0, [0, -1, 0], a, b - hd, w1), pt(c, b - hd, V0, [0, -1, 0], c, b - hd, w1), pt(c, b - hd, q, [0, -1, 0], c, b - hd, w1), pt(a, b - hd, q, [0, -1, 0], a, b - hd, w1)); }
          });
        }
        groep.push([i0, ix.length - i0]);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(no), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('gfKant', new THREE.BufferAttribute(new Float32Array(ka), 4)); g.setIndex(new THREE.BufferAttribute(p.length / 3 > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); g.computeBoundingSphere(); return [g, groep];
    }
    const binnen = (P, q) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > q.y) !== (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) r = !r; } return r; };
    const mesh = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; q.name = 'gevelfoto'; return q; };

    // ---------- ver: per blok van 256 m een mesh met het overzichtsplaatje
    const klein = plaat(await beeld('gevelfoto_klein'), true, false), [kb, kh] = D.klein, verM = materiaal(klein, null, true), G = new THREE.Group(); G.name = 'gevelfotos'; // (een groep: mod_perceel.js knipt losse meshes op zijn erven weg, maar de foto gaat voor)
    const uvKlein = f => { const [x, y, b, h] = f.kl; return (u, v) => [(x + klem(u, 0, 1) * b) / kb, (y + klem(v, 0, 1) * h) / kh]; }, BL = new Map(); let nr = 0;
    for (const f of D.fotos) {
      let x = 0, y = 0, n = 0; for (const v of f.vlakken) { const L = Math.max(...v.omtrek[0].filter((_, i) => i % 2 === 0)); x += v.o[0] + v.r[0] * L / 2; y += v.o[1] + v.r[1] * L / 2; n++; MUUR.push([v.o[0], v.o[1], v.r[0], v.r[1]]); }
      f.x = x / n; f.y = y / n; f.nr = nr++; f.staat = 0; const k = Math.floor(f.x / 256) + ',' + Math.floor(f.y / 256); if (!BL.has(k)) BL.set(k, []); BL.get(k).push(f);
    }
    for (const l of BL.values()) { const [g, groep] = vorm(l, uvKlein), q = mesh(g, verM); G.add(q); l.forEach((f, i) => { f.ver = q; f.deel = groep[i]; f.index = g.index.array.slice(groep[i][0], groep[i][0] + groep[i][1]); }); await K.adem(); }
    const verUit = (f, uit) => { const ix = f.ver.geometry.index; if (uit) ix.array.fill(0, f.deel[0], f.deel[0] + f.deel[1]); else ix.array.set(f.index, f.deel[0]); ix.needsUpdate = true; }; // driehoeken van deze foto uit of aan

    // ---------- dichtbij: scherpe plaatjes rond de speler
    const AAN = mobiel ? 70 : 130, UIT = AAN * 1.35, MEER = mobiel ? 14 : 60; let bezig = 0, tx = 1e9, ty = 1e9;
    async function scherp(f) {
      f.staat = 1; bezig++; let b, m; try { [b, m] = await Promise.all([beeld(f.tex + (mobiel ? '_t' : '')), beeld(f.tex + '_m')]); } catch (e) { console.warn('gevelfoto', e.message); f.staat = 3; bezig--; return; }
      bezig--; if (f.staat !== 1) { b.close(); m.close(); return; }
      const T = plaat(b, true, true), M = plaat(m, false, true); K.R && K.R.initTexture(T); await K.adem(); K.R && K.R.initTexture(M); await K.adem(); const [g] = vorm([f], () => (u, v) => [u, v]); if (f.staat !== 1) { T.dispose(); M.dispose(); return; }
      f.dicht = mesh(g, materiaal(T, M)); f.dicht.userData.t = [T, M]; f.dicht.visible = f.mag !== false; G.add(f.dicht); verUit(f, true); f.staat = 2;
    }
    function los(f) { if (f.staat === 2) { verUit(f, false); G.remove(f.dicht); for (const t of f.dicht.userData.t) { t.image.close?.(); t.dispose(); } f.dicht.geometry.dispose(); f.dicht.material.dispose(); f.dicht = null; } if (f.staat !== 3) f.staat = 0; }
    const kijk = (x, y) => { tx = x; ty = y; const l = D.fotos.map(f => [Math.hypot(f.x - x, f.y - y), f]).sort((a, b) => a[0] - b[0]); l.forEach(([d, f], i) => { if ((d > UIT || i >= MEER * 1.3) && (f.staat === 1 || f.staat === 2)) los(f); }); for (const [d, f] of l.slice(0, MEER)) if (d < AAN && !f.staat && bezig < 3) scherp(f); };
    if (K.starttaken && !/test/.test(location.hash)) {
      const afstand = f => Math.hypot(f.x - K.S.x, f.y - K.S.y);
      const rij = D.fotos.filter(f => afstand(f) < AAN)
        .sort((a,b) => afstand(a)-afstand(b)).slice(0,MEER);
      const haal = async () => { while (rij.length) await scherp(rij.shift()); };
      K.starttaken.push(haal(), haal(), haal());
    }
    scene.add(G); K.opFrame.push((dt, S) => { if (Math.hypot(S.x - tx, S.y - ty) > 5 || (bezig < 3 && D.fotos.some(f => !f.staat && Math.hypot(f.x - S.x, f.y - S.y) < AAN))) kijk(S.x, S.y); });
    K.opUur.push(n => { U.gfDag.value = 1 - n * .985; U.gfRuis.value = TEX.vuil || TEX.wolk; });
    if (/test/.test(location.hash)) { kijk(K.S ? K.S.x : 330, K.S ? K.S.y : 1150); }
    self.GEVELFOTO.fotos = D.fotos; self.GEVELFOTO.rust = () => !bezig; K.fotoGevels = D.fotos;
    self.GEVELFOTO.knip = () => knipAnderen(K, D.fotos, G);
  }

  // ---------- muren die de modules bijzonder en perceel zelf tekenen: driehoeken in een dunne laag rond het fotovlak eruit halen
  function knipAnderen(K, fotos, G) {
    const { THREE, scene } = K, CX = K.CX, CY = K.CY, L = []; let weg = 0;
    for (const f of fotos) for (const v of f.vlakken) { if (v.bron !== 'perceel' && !v.vlag) continue; const s = v.omtrek[0].filter((_, i) => i % 2 === 0), z = v.omtrek[0].filter((_, i) => i % 2); L.push({ v, s0: Math.min(...s) - .06, s1: Math.max(...s) + .06, z0: v.zg + Math.min(...z) - .3, z1: v.zg + Math.max(...z) + .03, d0: v.bron === 'perceel' ? -.4 : -.45, d1: v.bron === 'perceel' ? .34 : .3, x: v.o[0] + v.r[0] * Math.max(...s) / 2, y: v.o[1] + v.r[1] * Math.max(...s) / 2, R: Math.max(...s) + 12 }); }
    if (!L.length) return 0;
    const lijst = []; scene.traverse(q => { if (q.isMesh && !q.isInstancedMesh && q.geometry.attributes.position && !/^(grond|water|muurtje|dak|gevelfoto)/.test(q.name)) { let p = q; while (p && p !== G) p = p.parent; if (!p) lijst.push(q); } });
    for (const q of lijst) {
      const g = q.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); q.updateWorldMatrix(true, false); const c = g.boundingSphere.center.clone().applyMatrix4(q.matrixWorld), R = g.boundingSphere.radius, na = L.filter(l => Math.hypot(l.x - c.x - CX, l.y - CY + c.z) < R + l.R); if (!na.length || !g.index) continue;
      if (q.material === K.M.gevelmuur || q.material === K.M.ruit) continue; const P = g.attributes.position, I = g.index.array, t = new THREE.Vector3(), n = P.count, W = new Float32Array(n * 3); for (let i = 0; i < n; i++) { t.fromBufferAttribute(P, i).applyMatrix4(q.matrixWorld); W[i * 3] = t.x + CX; W[i * 3 + 1] = CY - t.z; W[i * 3 + 2] = t.y; }
      const uit = []; let hier = 0; for (let i = 0; i < I.length; i += 3) { let raak = false; for (const l of na) { const [ox, oy] = l.v.o, [rx, ry] = l.v.r; let ok = true; for (let k = 0; k < 3 && ok; k++) { const a = I[i + k] * 3, dx = W[a] - ox, dy = W[a + 1] - oy, s = dx * rx + dy * ry, d = dx * ry - dy * rx, z = W[a + 2]; ok = s > l.s0 && s < l.s1 && d > l.d0 && d < l.d1 && z > l.z0 && z < l.z1; } if (ok) { raak = true; break; } } if (raak) hier++; else uit.push(I[i], I[i + 1], I[i + 2]); }
      if (hier) { weg += hier; const N = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) N.setAttribute(k, a); N.setIndex(new THREE.BufferAttribute(new I.constructor(uit), 1)); N.boundingSphere = g.boundingSphere; if (g.groups.length === 1) N.addGroup(0, uit.length, g.groups[0].materialIndex); else if (g.groups.length) continue; q.geometry = N; }
    }
    return weg;
  }
  if (DOET) MODS.push({ naam: 'gevelfoto', data: [], async bouw(K) { await self.GEVELFOTO.begin(K); if (self.GEVELFOTO.knip) K.fotoGeknipt = self.GEVELFOTO.knip(); } }); // komt als laatste: dan staan bijzonder en perceel er al
}
