// MATERIALEN VAN EEN PERCEEL, uit gescande stenen, grond en bladeren (site/scan, gemaakt door src/perceel_scan.py; bronnen en licenties: BRONNEN.md).
//
//   PMAT.maak(K, naam, opties)  -> MeshStandardMaterial op echte wereldmaat. Dezelfde opties geven hetzelfde materiaal terug (dus meshes kunnen samen).
//   await PMAT.wacht()          -> alle tot nu toe gevraagde plaatjes zijn binnen (tot die tijd is het vlak effen in de goede kleur)
//   PMAT.maat(naam)             -> { cel:[lengte,breedte], steen, kleur, voeg, .. } in meters
//   PMAT.panHoogte(u, v, cel)   -> hoogte van de dakpan in meters boven het dakvlak (u langs de goot, v omhoog, meters); past precies op materiaal 'pan'
//   PMAT.bladVak(soort, nr)     -> [u0,v0,u1,v1] van een kaartje van 20 x 20 cm (steel midden onder) voor materiaal 'blad'; nr 0..3
//
// NAMEN (met andere namen die ook mogen: zie ANDERS)
//   baksteen      waalformaat 210x50, voeg 10 mm           verband: halfsteens (standaard) | wild | tegels
//   klinker       gebakken dikformaat 200x65               verband: keper | elleboog (standaard) | halfsteens | blok
//   klinker_waal  smalle oude klinker 200x50, zand in voeg      idem
//   betonsteen    betonstraatsteen 210x105                      idem
//   tegel         stoeptegel 30x30                         verband: halfsteens (standaard) | recht
//   asfalt, gras, aarde, grind, beton                      los materiaal zonder herhaling
//   pan           (verbeterde) Hollandse pan, dekkend 204 x 340 mm. vorm:true (standaard) = golf in de belichting, voor een plat dakvlak;
//                 vorm:false = de mesh heeft zelf de golf van PMAT.panHoogte
//   haag          dichte bladwand, soort: buxus | beuk | liguster | klimop (conifeer valt terug op buxus)
//   blad          losse takjes met uitgesneden rand, voor kaartjes op de haag; uv = PMAT.bladVak
//   rolluik       wit rolluik, lamellen van 39 mm          glas: ruit met spiegeling, gordijnen en donkere kamer          kozijn: geverfd hout of kunststof
//
// PLEK OP HET VLAK
//   muur, dak, rolluik, haag: uv van de mesh IN METERS (u naar rechts, v omhoog). Muur: v = hoogte boven maaiveld, dan klopt het opspattende vuil.
//   grond: vanzelf uit de kaart. hoek = graden linksom vanaf oost waarin de lagen lopen, oorsprong = [x,y] in kaartmeters (bv. hoek van de oprit).
//          Met vlak:'uv' neemt ook de grond de uv in meters, met vlak:'grond' neemt alles de kaart.
//   glas: uv in meters vanaf linksonder in de ruit; maat:[breedte,hoogte] als optie, of attribuut 'maat' (vec2) met maat:'attribuut'.
//
// OPTIES
//   kleur '#hex'     gemiddelde kleur van de steen; zonder kleur de echte kleur van de scan
//   voeg '#hex'      kleur van de voeg       gemeten:true = kleur is het gemiddelde van steen EN voeg samen (zo meet je het uit een luchtfoto); de steenkleur wordt teruggerekend
//                    Hexkleuren zijn die van een (lucht)foto bij zon, zoals in perceel.json: het vlak ziet er in de zon op het scherm weer precies zo uit.
//   foto:false       kleuren zijn die van het materiaal zelf (albedo), zoals elders in dit project. Ogen in de zon veel lichter: #8d8d83 wordt dan #ccccc4
//   plat             true = licht als liggend vlak (plat dak, golfplaat, dorpel), false = als muur; standaard vanzelf (grond en pan liggen)
//   vertexColors     kleur per vlak uit het attribuut color (lineair, dus via THREE.Color), maal kleur (die is dan wit); foto en gemeten werken ook dan
//   cel [l, b]       andere maat van steen of pan met voeg, in meters (dakpan: [breedte, lengte], bv. [.209, .349]); bij keper en elleboog dezelfde verhouding houden
//   mengsel          [{kleur, deel}] andere kleuren door elkaar, bv. bruine klinkers tussen de rode
//   variatie 0..1.5  verschil tussen en binnen de stenen (1 = zoals de scan)      verweerd 0..1 (pan, muur)      mos 0..1 (groen in de voegen)
//   strepen:'attribuut'  lekstrepen op een muur: attribuut 'vuil' (float 0..1) per punt zegt waar en hoe sterk
//   voet 0..1        opspattend vuil en groen onder aan een muur                  nat 0..1 (vochtige plekken)    ruw (vermenigvuldiger)    relief (sterkte)
//   fris 0..1.3      verzadiging (alleen met vertexColors); lager bij lichte kleuren die op het scherm te geel worden, bv. beton .55
//   glas: gordijn 0..1 (hoe ver dicht), gordijnkleur, vitrage 0..1, zaad (getal: andere kamer)
//         raam:'attribuut' = per ruit uit attribuut 'raam' (vec4: gordijn, vitrage, 0, zaad): alle ramen in een tekenaanroep
'use strict';
self.PMAT = (() => {
  const ANDERS = { muur: 'baksteen', steen: 'baksteen', bakstenen: 'baksteen', klinkers: 'klinker', straatklinker: 'klinker', betonklinker: 'betonsteen', bkk: 'betonsteen', stoeptegel: 'tegel', tegels: 'tegel', gazon: 'gras', border: 'aarde', grond: 'aarde', band: 'beton', goot: 'beton', dakpan: 'pan', pannen: 'pan', heg: 'haag', hagen: 'haag', bladeren: 'blad', ruit: 'glas', raam: 'glas', deur: 'kozijn', lak: 'kozijn', verf: 'kozijn', geverfd: 'kozijn' };
  const VERBAND = { baksteen: 'halfsteens', klinker: 'elleboog', klinker_waal: 'elleboog', betonsteen: 'elleboog', tegel: 'halfsteens', pan: 'recht' }, GROND = { klinker: 1, klinker_waal: 1, betonsteen: 1, tegel: 1, asfalt: 1, gras: 1, aarde: 1, grind: 1, beton: 1 };
  const NR = { halfsteens: 0, recht: 1, tegels: 1, stapel: 1, wild: 2, elleboog: 3, keper: 3, blok: 4 }, MID = .4;
  // fris = groen wat voller dan op de foto, net als de luchtfoto eromheen (luFoto in lucht_shaders.js); licht = wat de schaduw in voegen en korrels aan licht wegneemt, nagemeten; ruwheid (maal de scan) en sterkte van het relief: gekozen op het oog naast de scans
  // scheer, zon, schaduw (steen): een ruwe muur met voegen verliest bij schuin zonlicht minder licht dan een glad vlak, en in de schaduw maakte de ontwikkeling van het beeld (AgX) donkere steen te donker
  // terwijl witte verf er goed uitkwam. Nagemeten op de opnamen van 2025 en 2026, voorgevel in de zon, zijgevel in strijklicht en in de schaduw
  const AARD = { baksteen: { fris: .66, zon: .86, scheer: .5, schaduw: 1.82, licht: 1.14, ruw: 1.2, relief: 1.15, voet: .4, mos: .1 }, klinker: { licht: 1.03, ruw: 1.1, relief: 1, mos: .45, nat: .25 }, klinker_waal: { licht: 1.18, ruw: 1, relief: 1, mos: .5, nat: .25 }, betonsteen: { licht: 1.03, ruw: 1.1, relief: .9, mos: .4, nat: .3 }, tegel: { licht: 1.06, ruw: 1.15, relief: 1.1, mos: .6, nat: .3 }, asfalt: { licht: 1.13, ruw: 1.25, relief: 1.2, nat: .3 }, gras: { fris: 1.25, licht: 1.33, ruw: 2.6, relief: .8, nat: 0 }, aarde: { licht: 1.34, ruw: 1, relief: .75, nat: .4 }, grind: { licht: 1.26, ruw: 1.5, relief: .9, nat: .2 }, beton: { licht: 1.05, ruw: 1.4, relief: 1.2, nat: .3, mos: .2 }, pan: { fris: .62, licht: 1.28, ruw: 1.05, relief: 1, mos: .15 }, haag: { fris: 1.2, licht: 0.8, ruw: 1, relief: .9 }, blad: { fris: 1.2, licht: 0.8, ruw: 1, relief: .8 } };
  // gegevens uit scan.json; staan hier ook zodat maak() niet hoeft te wachten (perceel_scan.py controleert of ze gelijk zijn)
  const SCAN = /*SCAN*/{"baksteen":{"soort":"steen","vel":[4,12],"cel":[0.22,0.06],"steen":[0.21,0.05],"kleur":"#6c4f47","voeg":"#78736c","voegdeel":0.185,"bron":"red_brick_03"},"klinker":{"soort":"steen","vel":[4,12],"cel":[0.2055,0.0685],"steen":[0.202,0.065],"kleur":"#9c7764","voeg":"#6e5543","voegdeel":0.082,"bron":"PavingStones118"},"klinker_waal":{"soort":"steen","vel":[3,12],"cel":[0.208,0.052],"steen":[0.2035,0.0485],"kleur":"#665849","voeg":"#625841","voegdeel":0.14,"bron":"brick_floor"},"betonsteen":{"soort":"steen","vel":[4,8],"cel":[0.212,0.106],"steen":[0.208,0.102],"kleur":"#adadae","voeg":"#a0a0a0","voegdeel":0.076,"bron":"PavingStones037"},"tegel":{"soort":"steen","vel":[4,4],"cel":[0.303,0.303],"steen":[0.2995,0.2995],"kleur":"#83847f","voeg":"#6f7063","voegdeel":0.046,"bron":"PavingStones112"},"asfalt":{"soort":"los","maat":1.25,"kleur":"#7e7d75","bron":"Asphalt023S"},"gras":{"soort":"los","maat":1.4,"kleur":"#657135","bron":"Grass004"},"aarde":{"soort":"los","maat":1.5,"kleur":"#594029","bron":"farm_soil"},"beton":{"soort":"los","maat":1.4,"kleur":"#847b65","bron":"Concrete040"},"grind":{"soort":"los","maat":1.5,"kleur":"#838074","bron":"Gravel022"},"pan":{"soort":"pan","vel":[5,3],"cel":[0.204,0.34],"kleur":"#8a7865","bron":"roof_09","golf":[0.0104,0.0054,0.003,0.0016,0.0007,0.0002,0.0,0.0001,0.0006,0.0013,0.0024,0.0037,0.0053,0.0072,0.0095,0.0121,0.0151,0.0186,0.0225,0.0269,0.0319,0.0376,0.044,0.0508,0.0578,0.0639,0.0686,0.0716,0.0734,0.0742,0.0734,0.0698,0.0488]},"haag":{"soort":"haag","maat":0.4,"soorten":["buxus","beuk","liguster","klimop"],"kleuren":{"buxus":"#788b43","beuk":"#6d8c43","liguster":"#729946","klimop":"#658f15"},"bron":["LeafSet002","LeafSet024","LeafSet022","LeafSet029"]},"blad":{"soort":"blad","maat":0.2,"vel":[4,4],"soorten":["buxus","beuk","liguster","klimop"],"kleuren":{"buxus":"#788b43","beuk":"#6d8c43","liguster":"#729946","klimop":"#658f15"},"bron":["LeafSet002","LeafSet024","LeafSet022","LeafSet029"]}}/*EINDE*/;
  const GOLF = .62; // de scan overdrijft de golf; een echte pan is ca. 45 mm hoog
  let pad = 'scan/', T = null, mobiel = false, aniso = 8;
  const lopend = new Set(), SET = new Map(), MATS = new Map(), TEGEL = new Map();
  const wacht = async () => { while (lopend.size) await Promise.allSettled([...lopend]); };
  const bezig = p => { lopend.add(p); const klaar = () => lopend.delete(p); p.then(klaar, e => { klaar(); console.error('PMAT', e); }); return p; };

  // ---------- plaatjes: twee texturen per materiaal. A = kleur + masker (steen/blad), B = normaal x, normaal y, ruwheid, holte
  const haal = async (f, n = 0) => { try { const r = await fetch(pad + f); if (r.ok || r.status < 500) return r; throw new Error(r.status); } catch (e) { if (n > 4) throw e; await new Promise(k => setTimeout(k, 150 << n)); return haal(f, n + 1); } }; // de kleine python-server weigert soms een verzoek als alles tegelijk komt
  const pixels = async f => { const r = await haal(f); if (!r.ok) throw new Error(pad + f + ' ' + r.status); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); const d = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 0; return d; };
  function textuur(d, w, h, srgb, rand) { const t = new T.DataTexture(d, w, h, T.RGBAFormat); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = rand ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; }
  const effen = {}; const leeg = () => { if (!effen.a) { effen.a = textuur(new Uint8Array([170, 170, 170, 255]), 1, 1, true); effen.b = textuur(new Uint8Array([128, 128, 190, 255]), 1, 1); effen.v = textuur(new Uint8Array([128, 128, 0, 255]), 1, 1); } return effen; };
  function pak(k, n, o, vak, holte) { // drie plaatjes naar A en B, rijen omgedraaid zodat v omhoog loopt; vak = [x,y,b,h] uitsnede in delen
    const W = k.width, x0 = vak ? vak[0] * W | 0 : 0, y0 = vak ? vak[1] * W | 0 : 0, w = vak ? vak[2] * W | 0 : W, h = vak ? vak[3] * W | 0 : k.height, A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0, i = ((y0 + h - 1 - y) * W + x0) * 4, j = y * w * 4; x < w; x++, i += 4, j += 4) { A[j] = k.data[i]; A[j + 1] = k.data[i + 1]; A[j + 2] = k.data[i + 2]; A[j + 3] = n.data[i + 2]; B[j] = n.data[i]; B[j + 1] = n.data[i + 1]; B[j + 2] = o.data[i + 1]; B[j + 3] = holte ? o.data[i] * .55 + o.data[i + 2] * .45 : o.data[i]; }
    return { A, B, w, h }; }
  const RUW = new Map(), ruwe = bron => { let p = RUW.get(bron); if (!p) RUW.set(bron, p = bezig(Promise.all(['_k', '_n', '_orh'].map(e => pixels(bron + e + (mobiel ? '_m' : '') + '.webp'))))); return p; };
  function set(naam, soort) { // gedeelde uniforms van een materiaal; vullen zich zodra de plaatjes er zijn
    const sl = naam + (soort || ''); let s = SET.get(sl); if (s) return s; const e = leeg(); s = { a: { value: e.a }, b: { value: e.b }, vorm: { value: e.v }, mats: [], data: null }; SET.set(sl, s); const q = SCAN[naam], i = q && q.soorten ? Math.max(0, q.soorten.indexOf(soort)) : 0;
    s.klaar = bezig((async () => { const [k, n, o] = await ruwe(naam), p = pak(k, n, o, naam === 'haag' ? [i % 2 * .5, (i >> 1) * .5, .5, .5] : null, q.soort === 'los'); s.data = p; s.a.value = textuur(p.A, p.w, p.h, true, naam === 'blad'); s.b.value = textuur(p.B, p.w, p.h, false, naam === 'blad');
      if (naam === 'pan') { const v = await pixels('pan_vorm.png'), d = new Uint8Array(v.data.length), w = v.width; for (let y = 0; y < v.height; y++) d.set(v.data.subarray((v.height - 1 - y) * w * 4, (v.height - y) * w * 4), y * w * 4); s.vorm.value = textuur(d, w, v.height, false); }
      for (const m of s.mats) { if (m.alphaTest > 0) m.map = s.a.value; m.needsUpdate = true; } })());
    s.klaar.catch(() => { }); return s; }

  // ---------- verband: welke steen ligt op deze plek? zelfde sommen in de shader (ver) en hier (tegel voor veraf)
  const klem = (x, a, b) => Math.min(b, Math.max(a, x)), breuk = x => x - Math.floor(x), mod = (a, b) => a - b * Math.floor(a / b);
  const toeval = (x, y) => { let a = breuk(x * .1031), b = breuk(y * .1030), c = breuk(x * .0973); const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d; return [breuk((a + b) * c), breuk((a + c) * b), breuk((b + c) * a)]; };
  function steenJS(nr, x, y, L, W, n, uit) { // uit = [id x, id y, u, v, gedraaid]
    if (nr < 3) { const r = Math.floor(y / W), v = y / W - r, s = x / L + (nr === 0 ? .5 * mod(r, 2) : nr === 2 ? Math.floor(toeval(r, 5)[0] * 4) / 4 : 0), i = Math.floor(s); uit[0] = i; uit[1] = r; uit[2] = s - i; uit[3] = v; uit[4] = 0; return; }
    if (nr === 3) { const gx = Math.floor(x / W), gy = Math.floor(y / W), fx = x / W - gx, fy = y / W - gy, k = mod(gx - gy, 2 * n); if (k < n) { uit[0] = gx - k; uit[1] = gy; uit[2] = (k + fx) / n; uit[3] = fy; uit[4] = 0; } else { const m = 2 * n - 1 - k; uit[0] = gx + .5; uit[1] = gy - m + .5; uit[2] = (m + fy) / n; uit[3] = 1 - fx; uit[4] = 1; } return; }
    const bx = Math.floor(x / L), by = Math.floor(y / L), fx = x / L - bx, fy = y / L - by; if (mod(bx + by, 2) < 1) { const r = Math.floor(fy * n); uit[0] = bx * n; uit[1] = by * n + r; uit[2] = fx; uit[3] = fy * n - r; uit[4] = 0; } else { const r = Math.floor(fx * n); uit[0] = bx * n + r + .5; uit[1] = by * n + .5; uit[2] = fy; uit[3] = 1 - fx * n + r; uit[4] = 1; } }
  const PERIODE = (nr, L, W, n) => nr < 3 ? [4 * L, 2 * Math.max(2, Math.round(2 * L / W)) * W] : nr === 3 ? (k => [k * W, k * W])(2 * n * Math.max(1, Math.round(1.25 / (2 * n * W)))) : [6 * L, 6 * L];
  const SCHUIF = (nr, L, W, n) => nr === 0 ? [L, 0, L / 2, W] : nr === 1 ? [L, 0, 0, W] : nr === 2 ? [L, 0, 0, 0] : nr === 3 ? [W, W, 2 * n * W, 0] : [L, L, 2 * L, 0]; // verschuivingen waarbij het verband gelijk blijft
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, kr = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
  const NLIN = Float32Array.from({ length: 256 }, (_, i) => lin(i));
  function tegel(naam, nr, meng, bontK) { // het verband uitgelegd in een herhaalbare tegel, voor de verte (met mipmaps, dus rustig beeld)
    const sl = naam + nr + (meng ? JSON.stringify(meng) + bontK : ''); let t = TEGEL.get(sl); if (t) return t; const e = leeg(), q = SCAN[naam], [L, W] = q.cel, n = Math.max(1, Math.round(L / W)), [PX, PY] = PERIODE(nr, L, W, n), s = set(naam); t = { a: { value: e.a }, b: { value: e.b }, maat: [PX, PY], mats: [] }; TEGEL.set(sl, t);
    t.klaar = bezig((async () => { await s.klaar; const { A, B, w: SW, h: SH } = s.data, N = mobiel ? 512 : 1024, a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), [nx, ny] = q.vel, u = [0, 0, 0, 0, 0], plat = q.steen && q.steen[0] === q.steen[1]; let tik = performance.now();
      for (let y = 0; y < N; y++) { if (performance.now() - tik > 12) { await new Promise(r => setTimeout(r)); tik = performance.now(); }
        for (let x = 0; x < N; x++) { steenJS(nr, (x + .5) / N * PX, (y + .5) / N * PY, L, W, n, u); const ex = nr < 3 ? L : W, idx = nr < 3 ? mod(u[0], Math.round(PX / L)) : nr === 3 ? mod(u[0], Math.round(PX / W)) : mod(u[0], Math.round(PX / L) * n), idy = nr < 3 ? mod(u[1], Math.round(PY / W)) : nr === 3 ? mod(u[1], Math.round(PY / W)) : mod(u[1], Math.round(PY / L) * n), h = toeval(idx + 11, idy + 29);
          let c = Math.floor(h[0] * nx), r = Math.floor(h[1] * ny), U = u[2], V = u[3], fu = 1, fv = 1; if (naam !== 'pan') { if (h[2] < .5) { U = 1 - U; fu = -1; } if (breuk(h[2] * 7) < .5) { V = 1 - V; fv = -1; } }
          const i = (Math.min(SH - 1, (r + V) / ny * SH | 0) * SW + Math.min(SW - 1, (c + U) / nx * SW | 0)) * 4, j = (y * N + x) * 4; let f = null; if (meng) { const z = breuk(h[2] * 13.7); let som = 0; for (const m of meng) { som += m[3]; if (z < som) { f = m; break; } } }
          if (meng) { const ms = A[i + 3] / 255, kf = 1 - ms + ms * (f ? f[4] : bontK), R0 = NLIN[A[i]], G0 = NLIN[A[i + 1]], B0 = NLIN[A[i + 2]], gr = .3 * R0 + .6 * G0 + .1 * B0; for (let k = 0; k < 3; k++) a[j + k] = klem(kr((gr + (NLIN[A[i + k]] - gr) * kf) * (f ? 1 - ms + ms * f[k] : 1)), 0, 255); } else { a[j] = A[i]; a[j + 1] = A[i + 1]; a[j + 2] = A[i + 2]; } a[j + 3] = A[i + 3];
          const p = (B[i] - 128) * fu, o = (B[i + 1] - 128) * fv; b[j] = 128 + (u[4] ? -o : p); b[j + 1] = 128 + (u[4] ? p : o); b[j + 2] = B[i + 2]; b[j + 3] = B[i + 3]; } }
      t.a.value = textuur(a, N, N, true); t.b.value = textuur(b, N, N, false); for (const m of t.mats) m.needsUpdate = true; })()); t.klaar.catch(() => { }); return t; }

  let ruisT = null; const ruis = () => { if (ruisT) return ruisT; const N = 256, d = new Uint8Array(N * N * 4); let z = 7; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647; // vier lagen zachte ruis, tegelbaar
    for (let c = 0; c < 4; c++) { const v = new Float32Array(N * N); let amp = 1, tot = 0; for (let f = 4 << (c & 1); f <= 64; f *= 2, amp *= .55) { const r = Float32Array.from({ length: f * f }, rnd); tot += amp; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0; let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (p, q) => r[(q % f) * f + p % f]; v[y * N + x] += amp * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b); } } const s = Float32Array.from(v).sort(), lo = s[N * N * .01 | 0], hi = s[N * N * .99 | 0]; for (let i = 0; i < N * N; i++) d[i * 4 + c] = klem((v[i] - lo) / (hi - lo), 0, 1) * 255; }
    return ruisT = textuur(d, N, N, false); };

  // ---------- shader
  const KOP = `
varying vec2 vPm;varying vec3 vPw;
#ifdef PM_STREEP
varying float vPv;
#endif
uniform sampler2D pmA,pmB,pmTA,pmTB,pmRuis;uniform vec3 pmKleur,pmVoeg;uniform vec4 pmCel,pmTeg,pmSch,pmDoe,pmVuil;uniform vec3 pmMeng[6];uniform vec3 pmVoet;
uniform vec2 pmBont;float pmHol,pmRw,pmMask,pmKf;vec3 pmGrijs(vec3 a,float f){return mix(vec3(dot(a,vec3(.3,.6,.1))),a,f);}float pmBf(vec3 c){float h=max(c.r,max(c.g,c.b));h=clamp((h-min(c.r,min(c.g,c.b)))/max(h,.004)*pmBont.x,.35,1.);return h*h;}vec2 pmHel;vec3 pmOog;
vec3 pmToeval(vec2 c){vec3 p=fract(c.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
#ifdef PM_FOTO
vec3 pmVerf(vec3 k){float l=max(.001,dot(k,vec3(.2126,.7152,.0722)));return max((l+(k-l)*PM_VERFKLEUR)*(l+.074*(1.-exp(-l/.022)))/l,vec3(.0015));} // verf: geijkt met een kleurkaart op de voorgevel in de zon (scherm = opgegeven kleur)
vec3 pmFoto(vec3 k){k=max(k-vec3(.011,.014,.016)*min(k.g/.13,1.),vec3(.002));float l=max(.003,dot(k,vec3(.2126,.7152,.0722))),L=min(1.,l*1.05);return clamp((l+(k-l)*PM_FRIS*(1.+2.*L*L))*(PM_FOTO.x+PM_FOTO.y*L+PM_FOTO.z*L*L*L)*1.05,vec3(.004),vec3(.92));}
#endif
mat2 pmDraai(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// assen van het vlak in de ruimte, uit de verandering van p per beeldpunt (werkt voor elke mesh, zonder tangenten)
vec3 pmNormaal(vec3 pos,vec3 N,vec2 p,vec2 hel){vec3 a=dFdx(pos),b=dFdy(pos);vec2 c=dFdx(p),d=dFdy(p);vec3 e=cross(b,N),f=cross(N,a),X=e*c.x+f*d.x,Y=e*c.y+f*d.y;float m=max(dot(X,X),dot(Y,Y)),s=m<=0.?0.:inversesqrt(m);return normalize(N-(X*hel.x+Y*hel.y)*s);}
`;
  // waarden van een steen: A (kleur maal gemiddelde, masker), B; r = kwartslag
  const STEEN = nr => `
vec4 pmZet(vec4 b,float r,vec2 f){vec2 n=(b.xy*2.-1.004)*f;b.xy=r>.5?vec2(-n.y,n.x):n;return b;}
void pmVlak(vec2 p,vec2 dx,vec2 dy,out vec4 A,out vec4 B,out vec3 h,out float dicht){
  float L=pmCel.x,W=pmCel.y;vec2 id,q;float r=0.;
  ${nr < 3 ? `float rij=floor(p.y/W),s=p.x/L${nr === 0 ? '+.5*mod(rij,2.)' : nr === 2 ? '+floor(pmToeval(vec2(rij,5.)).x*4.)*.25' : ''};id=vec2(floor(s),rij);q=vec2(s-id.x,p.y/W-rij);`
    : nr === 3 ? `float n=floor(L/W+.5);vec2 g=floor(p/W),f=p/W-g;float k=mod(g.x-g.y,2.*n);if(k<n-.5){id=vec2(g.x-k,g.y);q=vec2((k+f.x)/n,f.y);}else{float m=2.*n-1.-k;id=vec2(g.x+.5,g.y-m+.5);q=vec2((m+f.y)/n,1.-f.x);r=1.;}`
      : `float n=floor(L/W+.5);vec2 b=floor(p/L),f=p/L-b;if(mod(b.x+b.y,2.)<.5){float k=floor(f.y*n);id=vec2(b.x*n,b.y*n+k);q=vec2(f.x,f.y*n-k);}else{float k=floor(f.x*n);id=vec2(b.x*n+k+.5,b.y*n+.5);q=vec2(f.y,1.-f.x*n+k);r=1.;}`}
  h=pmToeval(id+vec2(311.,173.));vec2 om=vec2(1.);
  #ifdef PM_SPIEGEL
    om=vec2(h.z<.5?-1.:1.,fract(h.z*7.)<.5?-1.:1.); // elke steen op vier manieren
  #endif
  q=mix(1.-q,q,step(0.,om));vec2 sc=om/(vec2(L,W)*pmCel.zw);
  vec2 gx=(r>.5?vec2(dx.y,-dx.x):dx)*sc,gy=(r>.5?vec2(dy.y,-dy.x):dy)*sc;
  float vo=max(length(dx),length(dy))/W;dicht=1.-smoothstep(.3,.62,vo); // voetafdruk van een beeldpunt in steenbreedtes
  A=B=vec4(0.);
  if(dicht>0.){vec2 uv=(floor(h.xy*pmCel.zw)+clamp(q,.002,.998))/pmCel.zw;A=textureGrad(pmA,uv,gx,gy);B=pmZet(textureGrad(pmB,uv,gx,gy),r,om);
    #ifdef PM_GELIJK
      A.rgb*=.985+.03*fract(h.z*31.7);float kf=pmKf;
    #else
      A.rgb*=.94+.12*fract(h.z*31.7);float kf=pmKf;
    #endif

    #ifdef PM_MENG
      {float z=fract(h.z*13.7),s=0.;vec3 k=vec3(1.);for(int i=0;i<3;i++){float d=pmMeng[i*2+1].x;if(z>=s&&z<s+d){k=pmMeng[i*2];kf=pmMeng[i*2+1].y;}s+=d;}A.rgb=pmGrijs(A.rgb,mix(1.,kf,A.a))*mix(vec3(1.),k,A.a);kf=1.;}
    #endif
    A.rgb=pmGrijs(A.rgb,mix(1.,kf,A.a));
  }
  if(dicht<1.){ // veraf: het verband uit de tegel, per plek over een passende stap verschoven zodat je geen herhaling ziet
    float t=texture2D(pmRuis,p*.043).r*6.,i=floor(t),w=smoothstep(.3,.7,t-i);vec2 a=floor(fract(vec2(i*.618,i*.7549)+.13)*13.),b=floor(fract(vec2(i*.618+.618,i*.7549+.7549)+.13)*13.),tx=dx/pmTeg.xy,ty=dy/pmTeg.xy;
    vec2 ua=(p+a.x*pmSch.xy+a.y*pmSch.zw)/pmTeg.xy,ub=(p+b.x*pmSch.xy+b.y*pmSch.zw)/pmTeg.xy;
    vec4 A2=mix(textureGrad(pmTA,ua,tx,ty),textureGrad(pmTA,ub,tx,ty),w),B2=mix(textureGrad(pmTB,ua,tx,ty),textureGrad(pmTB,ub,tx,ty),w);B2.xy=B2.xy*2.-1.004;
    #ifndef PM_MENG
      A2.rgb=pmGrijs(A2.rgb,mix(1.,pmKf,A2.a));
    #endif
    A=mix(A2,A,dicht);B=mix(B2,B,dicht);}
}`;
  // los materiaal: zeshoekig stochastisch tegelen (Heitz en Neyret, Mikkelsen), hoogste korrel wint
  const LOS = tel => `
void pmVlak(vec2 p,vec2 dx,vec2 dy,out vec4 A,out vec4 B,out vec3 h,out float dicht){
  dicht=1.;vec2 st=p/pmCel.x,s=mat2(1.,0.,-.57735027,1.15470054)*(st*2.3);vec2 b=floor(s);vec3 t=vec3(fract(s),0.);t.z=1.-t.x-t.y;
  vec2 v1,v2,v3;vec3 w;if(t.z>0.){w=vec3(t.z,t.y,t.x);v1=b;v2=b+vec2(0.,1.);v3=b+vec2(1.,0.);}else{w=vec3(-t.z,1.-t.y,1.-t.x);v1=b+vec2(1.);v2=b+vec2(1.,0.);v3=b+vec2(0.,1.);}
  vec2 gx=dx/pmCel.x,gy=dy/pmCel.x;h=pmToeval(v1+57.);w=pow(w,vec3(3.));w/=w.x+w.y+w.z;A=B=vec4(0.);float som=0.;
  for(int i=0;i<3;i++){float g=i==0?w.x:i==1?w.y:w.z;if(g<${tel === 2 ? '.2' : '.02'})continue;vec3 r=pmToeval((i==0?v1:i==1?v2:v3)+91.);float ho=(r.z-.5)*PM_HOEK;mat2 m=pmDraai(ho);vec2 uv=m*st+r.xy;
    vec4 a=textureGrad(pmA,uv,m*gx,m*gy),q=textureGrad(pmB,uv,m*gx,m*gy);q.xy=(q.xy*2.-1.004)*m;float k=g*(.08+pow(q.a,3.));A+=a*k;B+=q*k;som+=k;}
  A/=som;B/=som;A.rgb=pmGrijs(A.rgb,pmKf);
}`;
  function shader(m, F) { // F = eigenschappen die de shader bepalen
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, m.userData.pm);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${F.def}varying vec2 vPm;varying vec3 vPw;uniform vec4 pmPlek;uniform vec2 pmDr;\n#ifdef PM_STREEP\nattribute float vuil;varying float vPv;\n#endif\n`).replace('#include <begin_vertex>', `#include <begin_vertex>
        {vec4 w=vec4(position,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        #ifdef PM_STREEP
          vPv=vuil;
        #endif
        w=modelMatrix*w;vPw=w.xyz;${F.kaart ? 'vec2 k=vec2(w.x,-w.z)-pmPlek.xy;vPm=vec2(k.x*pmDr.x+k.y*pmDr.y,k.y*pmDr.x-k.x*pmDr.y);vec3 n=normalize(mat3(modelMatrix)*normal);if(abs(n.y)<.5){n=normalize(vec3(n.x,0.,n.z));vPm=vec2(dot(k,vec2(-n.z,-n.x)),w.y);}' : 'vPm=vec2(uv.x*pmDr.x+uv.y*pmDr.y,uv.y*pmDr.x-uv.x*pmDr.y);'}}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + F.def + KOP + (F.steen !== undefined ? STEEN(F.steen) : LOS(mobiel ? 2 : 3)) + (F.vorm ? '\nuniform sampler2D pmGolf;' : ''))
        .replace('#include <map_fragment>', `
        {vec2 p=vPm,dx=dFdx(p),dy=dFdy(p);vec4 A,B;vec3 h;float di;pmKf=pmBont.y;
          #ifdef USE_COLOR
            pmKf=pmBf(vColor.rgb);
          #endif
          pmVlak(p,dx,dy,A,B,h,di);
          vec4 R1=texture2D(pmRuis,p*.061),R2=texture2D(pmRuis,p*.43+.37);float groot=R1.r-.5,klein=R2.g-.5;
          pmMask=A.a;pmHol=B.a;pmRw=B.z*pmDoe.x;pmHel=B.xy/max(.3,sqrt(max(.05,1.-dot(B.xy,B.xy))))*pmDoe.y;
          vec3 kl=pmKleur,vg=pmVoeg;
          #ifdef USE_COLOR
            kl*=vColor.rgb;
            #ifdef PM_FOTO
              kl=pmFoto(kl);
            #endif
            #ifdef PM_GEMETEN
              vg=min(pmVoeg,kl*1.7);kl=max((kl-vg*pmVoet.z)/(1.-pmVoet.z),vec3(.004)); // donkere muur: ook een donkerder voeg
            #endif
          #endif
          vec3 a=A.rgb*${(1 / MID).toFixed(3)};a=max(vec3(.03),1.+(a-1.)*mix(1.,pmDoe.z,pmMask));
          diffuseColor.rgb=a*mix(vg,kl,pmMask);
          diffuseColor.rgb*=1.+pmDoe.w*(.55*groot+.35*klein);diffuseColor.rgb*=1.+vec3(1.,.15,-1.)*pmDoe.w*.2*(R1.b-.5+.5*(R2.b-.5)); // grote vlekken
          #ifdef PM_MOS
            {float g=smoothstep(.35,.75,R1.g*.6+R2.r*.5)*pmVuil.x;float v=1.-smoothstep(.15,.95,pmMask);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.042,.046,.018)*(.6+.9*R2.b)*(.5+.5*a.g),clamp(v*g*1.6+g*g*.1*smoothstep(.55,.8,R2.g),0.,.92));pmRw=mix(pmRw,1.,v*g);}
          #endif
          #ifdef PM_NAT
            {float n=smoothstep(.55,.9,R1.a*.75+R2.r*.3)*pmVuil.y;diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.62,.65),n);pmRw*=1.-.3*n;}
          #endif
          #ifdef PM_VOET
            {float o=p.y-pmVoet.y+.22*klein+.18*groot,t=(1.-smoothstep(-.02,.26,o))*pmVoet.x;diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.735,.69),t);t=(1.-smoothstep(.02,.95,p.y-pmVoet.y+1.1*klein))*smoothstep(.45,.75,R1.b*.7+R2.b*.35)*pmVoet.x;diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.83,.7),t*.9);
             t=smoothstep(.52,.85,texture2D(pmRuis,vec2(p.x*.9,p.y*.035)).r)*smoothstep(.4,.7,R1.r)*pmVuil.z;diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.74,.71),t);}
          #endif
          #ifdef PM_STREEP
            {float a=smoothstep(.46,.82,texture2D(pmRuis,vec2(p.x*1.9,p.y*.05+.31)).r),b=smoothstep(.4,.85,texture2D(pmRuis,vec2(p.x*.71+.2,p.y*.03)).b),s=clamp(vPv*(.25+.85*a+.35*b)*(.75+.5*R2.g),0.,1.);diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.555,.525),s); // lekstrepen
             float w=smoothstep(.02,.16,p.y+.1*klein)*(1.-smoothstep(.2,.46,p.y+.2*klein+.12*groot))*smoothstep(.42,.72,R1.b*.55+R2.a*.55);diffuseColor.rgb=mix(diffuseColor.rgb,min(vec3(.4,.385,.36),diffuseColor.rgb*2.2+.02),w*.3);} // witte uitslag onder aan de muur
          #endif
          #ifdef PM_VORM
            {vec3 g=textureGrad(pmGolf,p/pmCel.xy,dx/pmCel.xy,dy/pmCel.xy).xyz;vec2 n=g.xy*2.-1.004;pmHel+=n/max(.25,sqrt(max(.04,1.-dot(n,n))))*vec2(${GOLF.toFixed(2)});}
          #endif
          #ifdef PM_BLAD
            diffuseColor.a=clamp((pmMask-.45)/max(fwidth(pmMask),.02)+.5,0.,1.);
          #endif
        }`).replace('#include <color_fragment>', '')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(pmRw,.06,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=pmNormaal(-vViewPosition,normal,vPm,-pmHel*faceDirection);')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=mix(.35,1.,pmHol);reflectedLight.indirectSpecular*=pmHol*mix(.5,1.,pmMask);reflectedLight.directDiffuse*=mix(.72,1.,pmHol);reflectedLight.directSpecular*=pmHol;
          #ifdef PM_MUURLICHT
            reflectedLight.indirectDiffuse*=PM_MUURLICHT.z;
            #if NUM_DIR_LIGHTS>0
              {float nl=clamp(dot(nonPerturbedNormal,directLight.direction),.02,1.);reflectedLight.directDiffuse*=PM_MUURLICHT.x*pow(max(1.,.7/nl),PM_MUURLICHT.y);}
            #endif
          #endif
          #if defined(PM_LICHTDOOR)&&NUM_DIR_LIGHTS>0
            reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.34,.4,.1)*max(0.,.35-dot(geometryNormal,directLight.direction)*.65)*pmHol*.45; // licht dat door het blad heen schijnt
          #endif`);
    };
    const sl = 'pm3_' + F.sleutel; m.customProgramCacheKey = () => sl;
  }

  // ---------- rolluik, glas en kozijn: gerekend, geen plaatje
  const EIGEN = {
    rolluik: { def: '', kop: 'varying vec2 vPm;varying vec3 vPw;uniform sampler2D pmRuis;uniform vec3 pmKleur;uniform vec4 pmDoe;float pmH;float rlBol(float y){float f=min(fract(y)/.92,1.);return .185*sin(f*3.14159);}float rlGleuf(float y){return floor(y)*.08+max(0.,fract(y)-.92);}', kleur: `
      {float l=.039,y=vPm.y/l,fw=clamp(length(vec2(dFdx(vPm.y),dFdy(vPm.y)))*2.1/l,.04,4.),a_=y-fw*.5,b_=y+fw*.5;vec4 R=texture2D(pmRuis,vPm*vec2(.35,.6)),Q=texture2D(pmRuis,vPm*vec2(2.1,.23));
       pmH=(rlBol(b_)-rlBol(a_))/fw;float gleuf=(rlGleuf(b_)-rlGleuf(a_))/fw; // helling van de bolle lamel en donkerte van de gleuf, precies gemiddeld over de hoogte van twee beeldpunten (smaller geeft golven zodra een lamel nog maar twee punten hoog is): ver weg vanzelf een egaal vlak, dus geen golven
       vec3 kl=pmKleur;
       #ifdef USE_COLOR
         kl*=vColor.rgb;
         #ifdef PM_FOTO
           kl=pmFoto(kl);
         #endif
       #endif
       diffuseColor.rgb=kl*(1.-.62*gleuf)*(1.+.05*(R.r-.5))*mix(vec3(1.),vec3(.86,.85,.79),smoothstep(.45,.9,Q.r*.6+R.g*.4)*pmDoe.z);}`, ruw: 'float roughnessFactor=pmDoe.x+.15*(texture2D(pmRuis,vPm*3.).r-.5);', hel: 'vec2(0.,-pmH)' },
    kozijn: { def: '', kop: 'varying vec2 vPm;varying vec3 vPw;uniform sampler2D pmRuis;uniform vec3 pmKleur;uniform vec4 pmDoe;vec2 pmH;', kleur: `
      {vec4 R=texture2D(pmRuis,vPw.xz*1.3+vPw.y*vec2(1.1,.7)),Q=texture2D(pmRuis,vec2(dot(vPw.xz,vec2(5.,5.)),vPw.y*.8));pmH=(vec2(Q.r,R.b)-.5)*.02;vec3 kl=pmKleur;
       #ifdef USE_COLOR
         kl*=vColor.rgb;
         #ifdef PM_FOTO
           kl=pmFoto(pmVerf(kl));
         #endif
       #endif
       diffuseColor.rgb=kl*(1.+.045*(R.r-.5)+.03*(Q.g-.5))*mix(vec3(1.),vec3(.8,.79,.72),smoothstep(.55,.95,R.g*.7+Q.r*.3)*pmDoe.z);}`, ruw: 'float roughnessFactor=pmDoe.x+.12*(texture2D(pmRuis,vPw.xz*2.+vPw.y).g-.5);', hel: 'pmH' },
    glas: { def: '', kop: `varying vec2 vPm;varying vec3 vPw;varying vec2 vMaat;uniform sampler2D pmRuis;uniform vec3 pmKleur;uniform vec4 pmGord;uniform vec3 pmGk;float pmBinnen;
      vec3 pmToeval(vec2 c){vec3 p=fract(c.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}`, kleur: `
      {vec2 m=vMaat,p=vPm;vec3 T3=normalize(dFdx(vPw)*dFdy(p.y)-dFdy(vPw)*dFdx(p.y))*sign(dFdx(p.x)*dFdy(p.y)-dFdy(p.x)*dFdx(p.y)),B3=vec3(0.,1.,0.),V=normalize(vPw-cameraPosition);vec3 N3=normalize(cross(T3,B3));vec3 d=vec3(dot(V,T3),V.y,max(.08,-dot(V,N3))); // kijkrichting: naar rechts, omhoog, naar binnen
       vec3 z=pmToeval(floor(vec2(pmGord.w*17.+3.,pmGord.w*5.+9.))),kamer;
       {vec3 lo=vec3(-1.3-z.x*1.2,-.95,0.),hi=vec3(m.x+1.+z.y*1.4,m.y+.35,3.4+z.z*1.6),o=vec3(p,0.),t=(mix(lo,hi,step(0.,d))-o)/d;float s=min(t.x,min(t.y,t.z));vec3 q=o+d*s;float diep=clamp(q.z/hi.z,0.,1.),valt=mix(.16,.035,diep); // kamer als doos: vloer, plafond, wanden; licht valt van het raam naar achteren weg
        vec3 wand=mix(vec3(.62,.58,.5),vec3(.5,.52,.52),z.x);kamer=s==t.y?(d.y>0.?vec3(.7)*.75:mix(vec3(.3,.2,.12),vec3(.35,.33,.3),z.y)):wand;
        if(s==t.z){vec2 w=(q.xy-lo.xy)/(hi.xy-lo.xy);kamer*=mix(1.,.35,smoothstep(.03,.0,abs(w.x-.3-.4*z.z)-.09)*step(w.y,.72));kamer=mix(kamer,vec3(.22,.13,.08),step(abs(w.x-.75+.3*z.x),.13)*step(w.y,.36));} // deur en kast tegen de achterwand
        kamer*=valt;}
       vec2 c=p+d.xy/d.z*.09;float zij=min(c.x,m.x-c.x),gor=pmGord.x>0.?smoothstep(.008,-.008,zij-(m.x*.5*pmGord.x+.02*sin(c.y*3.+z.x*6.)*(1.-pmGord.x))):0.;
       float vo=c.x*(48.+10.*z.y)+sin(c.x*9.+z.z*7.)*2.4+c.y*.35,plooi=.5+.5*sin(vo);vec3 gk=pmGk*(.42+.58*plooi*plooi+.1*sin(vo*2.3)); // overgordijn met plooien
       float vp=c.x*92.+sin(c.x*17.)*2.6+sin(c.x*5.3+z.y*6.)*3.;vec3 vk=vec3(.8,.8,.77)*(.84+.1*sin(vp)+.06*sin(vp*.41+1.));float va=pmGord.y*(.88+.08*sin(vp)+.05*sin(vp*.41)); // vitrage: dun en wit
       vec3 k=mix(kamer,vk*.55,va*step(0.,c.y));k=mix(k,gk*.6,gor);
       float zijd=min(min(p.x,m.x-p.x),min(p.y,m.y-p.y)*1.3);k*=mix(.45,1.,smoothstep(0.,.09,zijd));k*=mix(.7,1.,smoothstep(0.,.3,m.y-p.y)); // schaduw van het kozijn
       diffuseColor.rgb=k*pmKleur;pmBinnen=1.;}`, ruw: 'float roughnessFactor=.07+.05*smoothstep(.55,.95,texture2D(pmRuis,vPm*.7).g);', hel: 'vec2(sin(vPm.x*3.1+vPm.y*1.3+pmGord.w*3.)+.5*sin(vPm.y*4.3+pmGord.w),sin(vPm.y*2.7-vPm.x*1.9+pmGord.w*5.))*.0032', na: 'material.specularColor=vec3(.085);material.specularF90=1.;' } };
  function eigenShader(m, naam, F) { let e = EIGEN[naam]; if (F.raam) { const r = s => s.replace(/pmGord/g, 'vRaam'); e = { ...e, kop: e.kop + 'varying vec4 vRaam;', kleur: r(e.kleur), hel: r(e.hel) }; } m.onBeforeCompile = s => { Object.assign(s.uniforms, m.userData.pm);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vPm;varying vec3 vPw;${naam === 'glas' ? (F.attr ? 'attribute vec2 maat;' : 'uniform vec2 pmMaat;') + 'varying vec2 vMaat;' + (F.raam ? 'attribute vec4 raam;varying vec4 vRaam;' : '') : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec4 w=vec4(position,1.);
      #ifdef USE_INSTANCING
        w=instanceMatrix*w;
      #endif
      vPw=(modelMatrix*w).xyz;vPm=uv;${naam === 'glas' ? `vMaat=${F.attr ? 'maat' : 'pmMaat'};${F.raam ? 'vRaam=raam;' : ''}` : ''}}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + e.kop + '\n' + (F.foto ? `#define PM_FRIS 1.08\n#define PM_VERFKLEUR .72\n#define PM_FOTO vec3(${KROMME.muur})\n` : '') + KOP.slice(KOP.indexOf('#ifdef PM_FOTO'), KOP.indexOf('mat2 pmDraai')) + KOP.slice(KOP.indexOf('// assen'))).replace('#include <map_fragment>', e.kleur).replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', e.ruw).replace('#include <normal_fragment_maps>', `normal=pmNormaal(-vViewPosition,normal,vPm,-(${e.hel})*faceDirection);`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + (e.na || '')); };
    const sl = 'pm3_' + naam + (F.attr ? 'a' : '') + (F.raam ? 'r' : '') + (F.vc ? 'v' : '') + (F.foto ? 'f' : ''); m.customProgramCacheKey = () => sl; }

  // ---------- maken
  // kleur op een foto -> kleur van het materiaal zelf, zo dat het vlak in de zon op het scherm er weer uitziet als op de foto. Nagemeten in het licht van
  // lucht.js (13.12 uur, python src/perceel_scan_proef.py kleur): KROMME = kleur gedeeld door schermwaarde als k0 + k1 L + k2 L^3, voor liggende vlakken en voor muren
  const KROMME = { plat: [.26, .2, .33], muur: [.38, .35, .32] }, foto = (c, plat, licht = 1, scan, fris = 1) => { const n = scan ? 0 : klem(c.g / .13, 0, 1), k = [c.r - .011 * n, c.g - .014 * n, c.b - .016 * n].map(x => Math.max(.002, x)), l = Math.max(.003, k[0] * .2126 + k[1] * .7152 + k[2] * .0722), L = Math.min(1, l * 1.05), q = KROMME[plat ? 'plat' : 'muur'], g = (q[0] + q[1] * L + q[2] * L ** 3) * 1.05 * licht, s = (scan ? .92 : 1.08 * fris) * (1 + 2 * L * L); k.forEach((x, i) => { k[i] = klem((l + (x - l) * s) * g, .004, .92); }); return c.setRGB(k[0], k[1], k[2], T.LinearSRGBColorSpace); };
  const kl = (h, std) => { const c = new T.Color(h || std); return c; }, v2 = (a, b) => ({ value: new T.Vector2(a, b) }), v4 = (...a) => ({ value: new T.Vector4(...a) });
  function maak(K, naam, o = {}) { o = { foto: true, ...o };
    if (!T) { T = K.THREE || self.THREE; mobiel = !!K.mobiel; const R = K.R; aniso = Math.min(mobiel ? 4 : 16, R && R.capabilities ? R.capabilities.getMaxAnisotropy() : 8); }
    naam = ANDERS[naam] || naam; if (!SCAN[naam] && !EIGEN[naam]) { console.warn('PMAT: onbekend materiaal', naam); naam = 'beton'; }
    const sl = naam + JSON.stringify(o, (k, v) => v && v.isColor ? v.getHexString() : v); let m = MATS.get(sl); if (m) return m; const vc = !!(o.vertexColors || o.color === 'vertex'), basis = { vertexColors: vc, side: o.dubbel ? T.DoubleSide : o.side ?? T.FrontSide, name: naam };
    if (o.polygonOffset) Object.assign(basis, { polygonOffset: true, polygonOffsetFactor: o.polygonOffset === true ? -1 : o.polygonOffset, polygonOffsetUnits: -1 });
    if (EIGEN[naam]) { m = new T.MeshStandardMaterial({ ...basis, roughness: .5, metalness: 0 }); const wit = kl(o.kleur, naam === 'glas' || vc ? '#ffffff' : naam === 'rolluik' ? '#e4e4e0' : '#e9e8e3'); if (o.foto && naam !== 'glas' && !vc) foto(wit, false);
      m.userData.pm = { pmRuis: { value: ruis() }, pmKleur: { value: wit }, pmDoe: v4(o.ruw ?? (naam === 'rolluik' ? .42 : .34), 1, o.verweerd ?? o.vuil ?? .35, 0) };
      if (naam === 'glas') { const z = o.zaad ?? 0; Object.assign(m.userData.pm, { pmMaat: v2(...(Array.isArray(o.maat) ? o.maat : [1.2, 1.2])), pmGord: v4(o.gordijn ?? .22, o.vitrage ?? 0, 0, z), pmGk: { value: kl(o.gordijnkleur, '#cfc8b8') } }); }
      eigenShader(m, naam, { attr: o.maat === 'attribuut', raam: naam === 'glas' && o.raam === 'attribuut', vc, foto: vc && o.foto }); MATS.set(sl, m); return m; }
    const q = SCAN[naam], a = AARD[naam], soort = q.soorten ? (q.soorten.includes(o.soort) ? o.soort : 'buxus') : '', s = set(naam, naam === 'haag' ? soort : ''), steen = q.soort === 'steen' || q.soort === 'pan';
    let nr = steen ? NR[o.verband] ?? NR[VERBAND[naam]] : undefined; if (naam === 'pan') nr = 1; const [L, W] = steen ? o.cel || q.cel : [q.maat, q.maat], n = steen ? Math.max(1, Math.round(L / W)) : 1; if (steen && n < 2 && nr > 2) nr = 0;
    const kaart = o.vlak ? o.vlak === 'grond' : !!GROND[naam], plat = o.plat ?? (kaart || naam === 'pan'); // kleuren: gemeten:true rekent de voeg eruit, zodat het hele vlak gemiddeld de gemeten kleur krijgt
    const voeg = kl(o.voeg, q.voeg || '#777777'), kleur = kl(vc && !o.kleur ? '#ffffff' : o.kleur, q.kleuren ? q.kleuren[soort] : q.kleur); if (o.foto) { foto(voeg, plat, a.licht, !o.voeg); if (!vc) foto(kleur, plat, a.licht, !o.kleur, a.fris); } if (o.gemeten && !vc && q.voegdeel && o.kleur) { const d = q.voegdeel; for (const c of ['r', 'g', 'b']) kleur[c] = klem((kleur[c] - voeg[c] * d) / (1 - d), .004, 1); }
    const bontheid = c => { const h = Math.max(c.r, c.g, c.b); return (h - Math.min(c.r, c.g, c.b)) / Math.max(h, .004); }, bont0 = Math.max(.05, bontheid(kl(q.kleuren ? q.kleuren[soort] : q.kleur))), bontK = vc ? 1 : +(klem(bontheid(kleur) / bont0, .35, 1) ** 2).toFixed(2);
    const meng = steen && o.mengsel && o.mengsel.length ? o.mengsel.slice(0, 3).map(x => { const c = kl(x.kleur); if (o.foto) foto(c, plat, a.licht); return [klem(c.r / Math.max(kleur.r, .004), 0, 2.4), klem(c.g / Math.max(kleur.g, .004), 0, 2.4), klem(c.b / Math.max(kleur.b, .004), 0, 2.4), x.deel ?? .2, klem(bontheid(c) / bont0, .35, 1) ** 2].map(v => +v.toFixed(3)); }) : null, t = steen ? tegel(naam, nr, meng, bontK) : null;
    const hoek = ((o.hoek || 0) + (o.verband === 'keper' ? 45 : 0)) * Math.PI / 180, or = o.oorsprong || [0, 0], ver = o.verweerd, mos = o.mos ?? (ver !== undefined && naam === 'pan' ? ver * .5 : a.mos || 0), nat = o.nat ?? a.nat ?? 0, voet = o.voet === true ? .6 : o.voet || (o.voet === undefined ? a.voet || 0 : 0), vorm = naam === 'pan' && o.vorm !== false, tegelP = t ? [t.maat[0] * L / q.cel[0], t.maat[1] * W / q.cel[1]] : [1, 1];
    m = new T.MeshStandardMaterial({ ...basis, roughness: 1, metalness: 0 }); if (naam === 'blad') { m.alphaTest = .5; m.side = T.DoubleSide; m.map = s.a.value; } // geen alphaToCoverage: de alfa van het beeld is bij de nabewerking het deel omgevingslicht
    m.userData.pm = { pmA: s.a, pmB: s.b, pmTA: t ? t.a : s.a, pmTB: t ? t.b : s.b, pmGolf: s.vorm, pmRuis: { value: ruis() }, pmKleur: { value: kleur }, pmVoeg: { value: voeg }, pmCel: v4(L, W, ...(steen ? q.vel : [1, 1])), pmTeg: v4(...tegelP, 0, 0), pmSch: v4(...(steen ? SCHUIF(nr, L, W, n) : [0, 0, 0, 0])),
      pmDoe: v4((o.ruw ?? 1) * a.ruw, (o.relief ?? 1) * a.relief, (o.variatie ?? (ver !== undefined ? .45 + .7 * ver : naam === 'pan' ? .8 : naam === 'gras' ? .85 : naam === 'aarde' ? .7 : 1)), o.vlek ?? (steen ? .12 : .2)), pmVuil: v4(mos, nat, o.streep ?? (ver ?? .3), 0), pmVoet: { value: new T.Vector3(voet, o.voetHoogte || 0, q.voegdeel || 0) }, pmDr: v2(Math.cos(hoek), Math.sin(hoek)), pmPlek: v4(or[0] - (K.CX ?? 400) * (o.oorsprong ? 1 : 0), or[1] - (K.CY ?? 1150) * (o.oorsprong ? 1 : 0), 0, 0),
      pmBont: v2(1 / bont0, bontK), pmMeng: { value: [0, 1, 2].flatMap(i => { const x = meng && meng[i]; return x ? [new T.Vector3(x[0], x[1], x[2]), new T.Vector3(x[3], x[4], 0)] : [new T.Vector3(1, 1, 1), new T.Vector3()]; }) } };
    const def = [o.strepen === 'attribuut' && 'PM_STREEP', naam === 'pan' && 'PM_GELIJK', naam !== 'pan' && steen && 'PM_SPIEGEL', meng && 'PM_MENG', mos > 0 && 'PM_MOS', nat > 0 && 'PM_NAT', voet > 0 && 'PM_VOET', vorm && 'PM_VORM', vc && o.gemeten && q.voegdeel && 'PM_GEMETEN', naam === 'blad' && 'PM_BLAD', (naam === 'blad' || naam === 'haag') && 'PM_LICHTDOOR'].filter(Boolean), F = { steen: nr, kaart, uv: !kaart, vorm, def: def.map(d => `#define ${d}\n`).join('') + (vc && o.foto ? `#define PM_VERFKLEUR .72\n#define PM_FRIS ${(1.08 * (o.fris ?? a.fris ?? 1)).toFixed(3)}\n#define PM_FOTO vec3(${KROMME[plat ? 'plat' : 'muur'].map(x => (x * (a.licht || 1)).toFixed(4))})\n` : '') + (a.schaduw && !plat ? `#define PM_MUURLICHT vec3(${[a.zon, a.scheer, a.schaduw].map(x => x.toFixed(3))})\n` : '') + `#define PM_HOEK ${naam === 'haag' ? '1.1' : '6.2831853'}\n` };
    if (naam === 'blad') bladShader(m, F, def); else { F.sleutel = [nr, kaart, vc, naam === 'haag', mobiel, vc && o.foto ? 'foto' + plat + a.licht + (o.fris ?? a.fris) : '', a.schaduw && !plat ? 'muur' + a.zon + a.scheer + a.schaduw : '', ...def].join(); shader(m, F); }
    s.mats.push(m); if (t) t.mats.push(m); MATS.set(sl, m); return m; }
  function bladShader(m, F, def) { F.sleutel = 'blad' + m.vertexColors + mobiel; const L = LOS; F.blad = true; shader(m, F); const oud = m.__luVoor || m.onBeforeCompile; m.onBeforeCompile = s => { oud(s); const a = s.fragmentShader.indexOf('void pmVlak('), b = s.fragmentShader.indexOf('\n}', a) + 2; // kaartje: gewoon de uv, geen herhaling
    s.fragmentShader = s.fragmentShader.slice(0, a) + 'void pmVlak(vec2 p,vec2 dx,vec2 dy,out vec4 A,out vec4 B,out vec3 h,out float dicht){dicht=1.;h=vec3(.5);A=texture2D(pmA,p);B=texture2D(pmB,p);B.xy=B.xy*2.-1.004;}' + s.fragmentShader.slice(b); }; const sl = 'pm3_' + F.sleutel; m.customProgramCacheKey = () => sl; }

  const maat = n => SCAN[ANDERS[n] || n], golf = s => { const g = SCAN.pan.golf, x = klem(breuk(s), 0, .99999) * (g.length - 1), i = x | 0; return (g[i] + (g[i + 1] - g[i]) * (x - i)) * GOLF; };
  return { maak, wacht, maat, bladVak: (soort, nr = 0) => { const r = Math.max(0, SCAN.blad.soorten.indexOf(soort)), k = nr & 3; return [k / 4, 1 - (r + 1) / 4, (k + 1) / 4, 1 - r / 4]; }, panHoogte: (u, v, cel) => { const [L, W] = cel || SCAN.pan.cel; return golf(u / L) + .022 * (1 - breuk(v / W)); }, namen: () => [...Object.keys(SCAN), ...Object.keys(EIGEN)], anders: ANDERS, get pad() { return pad; }, set pad(v) { pad = v; } };
})();
