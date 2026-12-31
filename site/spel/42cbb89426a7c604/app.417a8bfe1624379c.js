// BEDIENING: laden, besturing, kaart, zoeken, instellingen en de hoofdlus. Hoort bij index.html.
//
// Bouw kaart, voertuigen, dorpsmodules en het volledige eerste beeld onder het laadscherm.
// De renderlus en besturing starten pas als die stappen klaar zijn.
// ADRES: #plek=x,y,k,p,uur,drone begint op die plek | #fps toont een meter | #test,mods=tuin,daken laadt alleen die modules
'use strict';
addEventListener('contextmenu', e => { if (!e.target.closest || !e.target.closest('input, textarea')) e.preventDefault(); }, true); // geen rechtermuismenu in het spel
{
  const $ = i => document.getElementById(i), klem = (v, a, b) => Math.min(b, Math.max(a, v)), glad = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TEST = /test/.test(location.hash), merk = n => performance.mark(n), nu = () => performance.now(), slaap = ms => new Promise(r => setTimeout(r, ms));
  const TEMPO = 20 / 3.6; // een vaste snelheid (keuze van de eigenaar): fietsen, 20 km/u
  const KERN = ['gevels', 'daken'], VOLG = ['bijzonder', 'groen', 'tuin', 'straat', 'leven', 'polder']; // bouwvolgorde; onbekende modules komen achteraan
  const WAT = { gevels: 'Ramen en deuren', daken: 'Daken', bijzonder: 'Kerken en station', groen: 'Bomen en heggen', tuin: 'Tuinen en schuttingen', straat: 'Borden en lantaarns', leven: 'Auto’s en geluid', polder: 'Polder en spoor', verkeer: 'Verkeer op gang brengen', geluid: 'Dorpsgeluiden laden', erfdorp: 'Erven en bijgebouwen', winkels: 'Winkels en bedrijven', wegdetail: 'Wegmarkeringen', perceel: 'Huizen tot in detail', gevelfoto: 'Foto’s op gevels' };
  const MATEN = {"adres.json":106653,"basis.json":568264,"bijzonder.json":926494,"bijzonder_ids.json":1496,"daken.json":3527800,"daken3d.json":2035172,"erfdorp.json":5206074,"fotozon.json":64,"gebouwen3d.json":63481,"gevelfoto.json":2384,"gevels.json":5106079,"groen.json":285839,"groen_echt.json":945906,"grond.json":6384,"huis.json":7121917,"kronen.json":25490,"leven.json":407970,"panden.json":579411,"perceel.json":142317,"planten_polder.json":124304,"planten_straat.json":128065,"planten_tuin.json":2845033,"polder.json":651727,"polder_ring.json":313514,"spel_autos.json":7030,"spel_boxer.bin":307764,"spel_cavallo.bin":296400,"spel_cayman.bin":3234404,"spel_cayman_m.bin":1122464,"spel_db11.bin":3570106,"spel_db11_m.bin":1170354,"spel_gt3rs.bin":2435952,"spel_gt3rs_m.bin":1033672,"spel_gt4.bin":300532,"spel_kongei.bin":341348,"spel_lt600.bin":1833018,"spel_lt600_m.bin":983434,"spel_lynx.bin":336608,"spel_mcf1.bin":1308636,"spel_mcf1_m.bin":837382,"spel_mens.bin":336368,"spel_parkeer.bin":3635876,"spel_revuelto.bin":3720284,"spel_revuelto_m.bin":1492576,"spel_rs6.bin":3627934,"spel_rs6_m.bin":1187504,"spel_sf90.bin":3687754,"spel_sf90_m.bin":1187680,"spel_toro.bin":335820,"spel_urus.bin":3748340,"spel_urus_m.bin":1190812,"straat.json":1423833,"straat_weg.json":845448,"terrein.json":4254989,"tuin.json":624371,"winkels.json":2154410}; // bytes per bestand, ingevuld door src/maten.py (alleen voor de voortgangsbalk)

  // ---------- melding op het laadscherm
  let deel = 0;
  const meld = (t, p) => {
    const e = $('laadtekst');
    if (!e) return;
    if (e.textContent !== t) e.textContent = t;
    const stap = Math.max(deel, Math.min(100, Math.floor(p || 0)));
    if (stap === deel) return;
    deel = stap;
    const balk = $('balk');
    balk.firstElementChild.style.width = deel + '%';
    balk.setAttribute('aria-valuenow', deel);
    $('laadrest').textContent = deel + '%';
  };

  // ---------- instellingen (blijven bewaard op dit apparaat)
  const INST = Object.assign({ kwaliteit: 'auto', geluid: true, gevoelig: 1, omkeer: false, wiebel: true, stand: 0 }, (() => { try { return JSON.parse(localStorage.getItem('krabbendijke2') || '{}'); } catch { return {}; } })());
  const bewaar = () => { if (TEST) return; try { localStorage.setItem('krabbendijke2', JSON.stringify(INST)); } catch { } };

  // ---------- bestanden ophalen: alles tegelijk, de kern met voorrang
  let bytesIn = 0, bytesAlles = 1;
  // Alle gebruikers melden zich vóór de bouw aan. Eén download en één
  // ontleding per bestand, ook voor gedeelde gegevens zoals huis.json.
  // Zodra de laatste module haar exemplaar krijgt kan de laadlijst het
  // loslaten. Een module die de gegevens zelf bewaart behoudt ze gewoon.
  function laadlijst(kern, rest) {
    const bezig = new Map();
    function vraag(naam, voorrang) {
      const stond = bezig.get(naam);
      if (stond) { stond.aantal++; return; }
      const levering = lees(naam, voorrang).catch(e => { console.error('ontbreekt', naam, e); return null; });
      bezig.set(naam, { aantal: 1, levering });
    }
    for (const naam of kern) vraag(naam, true);
    for (const m of rest) for (const naam of m.data) vraag(naam, false);
    return naam => {
      const regel = bezig.get(naam);
      if (!regel) throw new Error('Bestand niet aangemeld: ' + naam);
      if (--regel.aantal === 0) bezig.delete(naam);
      return regel.levering;
    };
  }
  async function lees(naam, kern) {
    const r = await fetch(naam, { priority: kern ? 'high' : 'low' });
    if (!r.ok) throw new Error(naam + ' ' + r.status);
    if (/\.bin$/.test(naam)) return r.arrayBuffer();
    if (/\.(jpg|png|webp)$/.test(naam)) return r.blob();
    if (!kern || !r.body || typeof TransformStream !== 'function') return r.json();
    // Tel de voortgang mee terwijl de browser de ontvangen bytes verzamelt.
    // Zo zijn er geen eigen lijst met alle pakketjes, Blob en tekstkopie nodig.
    const stroom = r.body.pipeThrough(new TransformStream({ transform(deel, uit) {
      bytesIn += deel.byteLength;
      meld('Kaart van Krabbendijke laden', 2 + 21 * Math.min(1, bytesIn / bytesAlles));
      uit.enqueue(deel);
    } }));
    return new Response(stroom).json();
  }
  // ---------- tijdschijven: K.adem() kost niets zolang de schijf niet op is
  const KLAAR = Promise.resolve(), wachters = [], kanaal = new MessageChannel(); let schijfEind = 0, loopt = false, schijf = 9, tussendoor = null;
  const geefTijd = ms => { schijfEind = nu() + ms; for (const r of wachters.splice(0)) r(); };
  kanaal.port1.onmessage = () => geefTijd(loopt && !document.hidden ? schijf : 60);
  const adem = () => {
    if (nu() < schijfEind) return KLAAR;
    return new Promise(r => { wachters.push(r); if (wachters.length > 1) return; if (document.hidden) kanaal.port2.postMessage(0); else if (!loopt) setTimeout(() => { if (tussendoor) tussendoor(); geefTijd(60); }, 0); }); // tijdens het lopen geeft de lus de tijd
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && wachters.length) kanaal.port2.postMessage(0);
  });

  // Losse 2D-doeken (texturen) op de processor laten tekenen: op de videokaart hield een druk doek het beeld tot een halve seconde op.
  { const echt = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (soort, o) { return echt.call(this, soort, soort === '2d' && !this.isConnected ? { willReadFrequently: true, ...o } : o); }; }

  // ---------- botsen: zelfde afspraak als maakBots in wereld.js, maar elk vak van 6 m kent echt alle lijnen die er binnen 0,6 m langs lopen.
  // (Eerder werd een lijn om de 5 m bemonsterd; bij schuine muren vielen er vakhoeken tussenuit en kon je er dwars doorheen.)
  self.maakBots = a => {
    const Q = 6, M = .6, r = new Map(), K = (i, j) => (i + 4000) * 9001 + j + 4000;
    for (let i = 0; i < a.length; i += 4) {
      let x0 = a[i] / 100, y0 = a[i + 1] / 100, x1 = a[i + 2] / 100, y1 = a[i + 3] / 100; if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0]; const d = y1 - y0;
      for (let j = Math.floor((y0 - M) / Q), e = Math.floor((y1 + M) / Q); j <= e; j++) { // per rij vakken: over welke x loopt de lijn hier
        const t0 = d < 1e-6 ? 0 : klem((j * Q - M - y0) / d, 0, 1), t1 = d < 1e-6 ? 1 : klem(((j + 1) * Q + M - y0) / d, 0, 1), xa = x0 + (x1 - x0) * t0, xb = x0 + (x1 - x0) * t1;
        for (let k = Math.floor((Math.min(xa, xb) - M) / Q), f = Math.floor((Math.max(xa, xb) + M) / Q); k <= f; k++) { const q = K(k, j), v = r.get(q); v ? v.push(i) : r.set(q, [i]); }
      }
    }
    return (x, y, R) => {
      let raak = false; for (let n = 0; n < 4; n++) {
        const v = r.get(K(Math.floor(x / Q), Math.floor(y / Q))); if (!v) break; let best = R * R, bx = 0, by = 0, ja = false;
        for (const i of v) { const ax = a[i] / 100, ay = a[i + 1] / 100, ux = a[i + 2] / 100 - ax, uy = a[i + 3] / 100 - ay, px = x - ax, py = y - ay, t = Math.min(1, Math.max(0, (px * ux + py * uy) / (ux * ux + uy * uy || 1))), dx = px - ux * t, dy = py - uy * t, d = dx * dx + dy * dy; if (d < best) { best = d; bx = dx; by = dy; ja = true; } }
        if (!ja) break; raak = true; const d = Math.max(Math.sqrt(best), 1e-4); x += bx / d * (R - d + .001); y += by / d * (R - d + .001);
      }
      return [x, y, raak];
    };
  };

  async function begin(terug) {
    merk('begin'); if (!self.THREE) throw new Error('3D-bibliotheek niet geladen');
    const mobiel = matchMedia('(pointer:coarse)').matches, rustig = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const alleen = (location.hash.match(/mods=([\w,]+)/) || [])[1], doetMee = m => !alleen || alleen.split(',').includes(m.naam); // #test,mods=tuin,groen laadt alleen die modules
    const plekIn = m => { const i = VOLG.indexOf(m.naam); return KERN.includes(m.naam) ? -1 : i < 0 ? 99 : i; }, lijst = MODS.filter(doetMee).map((m, i) => [plekIn(m), i, m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]), kernM = lijst.filter(m => KERN.includes(m.naam)), restM = lijst.filter(m => !KERN.includes(m.naam));
    const kernB = ['panden.json', 'adres.json', 'terrein.json', 'gebouwen3d.json', 'basis.json', ...kernM.flatMap(m => m.data)]; bytesAlles = [...new Set(kernB)].reduce((n, f) => n + (MATEN[f] || 1e6), 0);
    const startvakken = self.MAAKSPEL_UIT !== 1 && (!TEST || /spel/.test(location.hash)) && typeof DORPSPLEIN !== 'undefined'
      ? DORPSPLEIN.plekken.slice(0, mobiel ? 2 : 9) : [];
    const haal = laadlijst(kernB, restM);
    const kaartB = {}, plaatje = (n, f, o) => fetch(f, { priority: 'low' }).then(r => r.ok ? r.blob() : Promise.reject(new Error(f + ' ' + r.status))).then(b => createImageBitmap(b, o)).then(b => { kaartB[n] = b; }).catch(e => console.warn('kaart', e.message));

    const doek = $('beeld'), R = new THREE.WebGLRenderer({ canvas: doek, antialias: true, powerPreference: 'high-performance' });
    if (!R.capabilities.isWebGL2) throw new Error('deze browser heeft geen WebGL2');
    // Laat de bediening op de pc intact, ook als het lichte renderpad nodig is.
    const zwakkeGPU = () => {
      const gl = R.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
      const naam = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      return /SwiftShader|llvmpipe|Microsoft Basic Render|Intel.*(?:UHD|HD Graphics|Iris)|Vega [368]|Radeon\s*\(?(?:TM)?\)?\s*Graphics|GeForce (?:GT [567]|MX)/i.test(naam) ||
        (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
    };
    const lichtePC = !mobiel && !TEST && (INST.kwaliteit === 'zuinig' ||
      (INST.kwaliteit === 'auto' && (zwakkeGPU() || INST.stand >= 6)));
    const compact = mobiel || lichtePC;
    const modellen = startvakken.length ? laadSpeelmodellen(startvakken, compact) : null;
    const scans = self.maakGrond && typeof laadGrondlagen === 'function' ? laadGrondlagen(compact) : null;
    const kaarten = Promise.all([
      plaatje('lijn', 'kaart.jpg', { resizeWidth: mobiel ? 1800 : 3600, resizeQuality: 'high' }),
      plaatje('foto', 'grond_kaart.jpg')
    ]);
    self.LUCHT_VOORAF?.(R, compact); // lucht.js mag zijn eigen shaders alvast laten vertalen terwijl de kaart binnenkomt
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.35;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .17, 3600); cam.rotation.order = 'YXZ'; scene.matrixAutoUpdate = false; /* de wereld zelf staat stil: anders rekent three elk beeld de plek van alle duizenden onderdelen opnieuw uit */ scene.fog = new THREE.Fog('#bcd0de', 120, 2300);
    try { await Promise.race([document.fonts.load('800 30px Overpass'), slaap(1500)]); } catch { }
    maakTexturen(); TEXWERK.start(); merk('texturen');
    // Eerst wat nodig is vóór de huizen. Later volgt het werk voor de
    // beplanting. Ook met één werker op de telefoon blijft die volgorde vast.
    for (const m of lijst) m.vooruit?.(self.WERKER, compact);
    const [geb, BASIS, TER, HUIZEN, AANVULLING] = await Promise.all([haal('panden.json'), haal('basis.json'), haal('terrein.json'), haal('gebouwen3d.json'), haal('adres.json')]); merk('kerndata'); if (!geb || !TER || !HUIZEN) throw new Error('kaartdata ontbreekt');
    const AD = maakAdresboek(geb, AANVULLING), { adressen, zoekAdres, norm } = AD;
    let bestemming = null;

    // ---------- speler (x, y in kaartmeters; h = hoogte van de grond; k = kijkrichting; p = omhoog/omlaag; drone = hoogte boven de grond)
    const START = (TEST && !/spel/.test(location.hash)) || typeof DORPSPLEIN === 'undefined' ? { x: 307.3, y: 1166.6, k: -2.05, p: .05 } : DORPSPLEIN.start, S = { ...START, drone: 0 };
    { const m = (location.hash.match(/plek=([-\d.,]+)/) || [])[1]; if (m) { const [x, y, k, p, u, d] = m.split(',').map(Number); if (isFinite(x) && isFinite(y)) terug = { x, y, k: k || 0, p: p || 0, u: isFinite(u) ? u : undefined, drone: d || 0 }; } }
    if (terug && isFinite(terug.x)) for (const n of ['x', 'y', 'k', 'p']) if (isFinite(terug[n])) S[n] = terug[n];

    // ---------- kern van de wereld
    const grond = async (K, stukken) => {
      merk('muren');
      K.adem = adem;
      await TEXWERK.wacht(TEXWERK.GROND); merk('grondtexturen');
      return self.maakGrond(K, stukken, scans);
    };
    await TEXWERK.wacht(HUIZEN.length > 1 ? ['steen', 'hout', 'plat', 'golf', 'damwand'] : ['steen']); merk('muurtexturen');
    for (const m of lijst) m.bijGrond?.(self.WERKER, compact);
    const W = await bouwWereld(TER, HUIZEN, scene, (t,p) => meld(t, 26 + Math.max(0, p-55)*.6), compact, self.maakGrond ? grond : null); merk('grond');
    W.startvakken = startvakken;
    W.starttaken = [kaarten];
    const nGrond = W.opFrame.length; W.panden = geb; W.S = S; W.R = R; W.adem = adem; W.werker = WERKER; W.spoelt = Promise.resolve(); W.laat = null; W.VROEG = mobiel ? 200 : 260; W.SP = [];
    for (const d of BASIS || []) if (d.naam === 'bots' || d.naam === 'hagen') W.bots(W.rij(d).a, d.naam === 'hagen'); else if (d.naam === 'rest') W.weg = d.weg.map(([n, q]) => { const p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i], q[i + 1]]); return { naam: n, p }; });
    W.weg = W.weg || [];

    // ---------- licht en lucht (lucht.js)
    const LICHT = maakLucht(W, R, scene, cam, compact, rustig), zomer = LICHT.zomer; let nacht = null; W.opUur.unshift((n, g) => { nacht = [n, g]; });
    function zetTijd(u, d) { LICHT.zetTijd(u, d); $('klok').textContent = String(Math.floor(u) % 24).padStart(2, '0') + ':' + String(Math.floor((u % 1) * 60)).padStart(2, '0'); $('uur').value = u; }
    zetTijd(terug && isFinite(terug.u) ? terug.u : TEST ? 10.5 : 19.8); /* gouden uur, 12,8 graden boven de horizon */ merk('licht');

    // ---------- modules bouwen en in beeld brengen
    const laden = { klaar: false, wat: '', tijd: {} }, gezien = new Set(), warmP = new WeakSet(); let nieuw = null; const echtBij = scene.add.bind(scene);
    const beeldig = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
    scene.add = (...objecten) => {
      echtBij(...objecten);
      if (nieuw) nieuw.push(...objecten);
      return scene;
    };
    const RT = new THREE.WebGLRenderTarget(4, 4), nep = o => ({ traverse: f => f(o), traverseVisible() { } });
    const KANT = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }; // zo kiest three de kant voor de schaduw
    const doelen = () => compact ? [null, RT] : [RT]; // op de computer tekent lucht.js naar een tussenbeeld (andere shader dan rechtstreeks), de spiegeling altijd
    // Laat ook de schaduwprogramma’s voorbereiden binnen het tijdsbudget van de lus.
    async function compileer(ms, wacht = true) {
      const een = async (o, m, doel, diep) => { const oud = R.getRenderTarget(), mist = scene.fog; if (diep) scene.fog = null; R.setRenderTarget(doel); try { R.compile(nep(m === o.material ? o : Object.create(o, { material: { value: m } })), cam, scene); } catch (e) { console.error('compileren', e); } R.setRenderTarget(oud); scene.fog = mist; await adem(); };
      for (const o of ms) for (const m of [].concat(o.material)) {
        if (!m) continue; const g = o.geometry.attributes, vorm = [o.isInstancedMesh, !!o.instanceColor, !!g.color && g.color.itemSize, !!g.uv1, !!g.tangent].join(), sl = m.uuid + vorm + o.receiveShadow; if (!gezien.has(sl)) { gezien.add(sl); for (const doel of doelen()) await een(o, m, doel); }
        if (!o.castShadow) continue; const eigen = o.customDepthMaterial, kijkt = m.alphaTest > 0, ds = [eigen ? eigen.uuid : '', vorm, m.side, m.shadowSide, kijkt && !!m.map && m.map.channel, kijkt && !!m.alphaMap].join(); if (gezien.has(ds)) continue; gezien.add(ds);
        const d = eigen || new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.side = m.shadowSide ?? KANT[m.side]; d.alphaTest = m.alphaTest; d.map = eigen || kijkt ? m.map || null : null; d.alphaMap = eigen || kijkt ? m.alphaMap || null : null; await een(o, d, RT, true);
      }
      if (!wacht) return;
      const t = nu(); while (nu() - t < 20000 && !R.info.programs.every(p => p.isReady())) await slaap(15);
      for (const p of R.info.programs.slice()) if (!warmP.has(p)) { warmP.add(p); try { p.getUniforms(); p.getAttributes(); } catch (e) { console.error('shader', e); } await adem(); } // eerste gebruik kost een heen en weer met de videokaart
    }
    // Alvast tijdens het bouwen: de scherpe fototegels rond de startplek ophalen en de shaders van grond en muren laten vertalen.
    if (!TEST && W.grondStand) { const f = W.opFrame.slice(0, nGrond); let t = 0; for (const o of scene.children) if (o.name === 'grond') { o.onBeforeRender(R, scene, cam); break; } tussendoor = () => { if (nu() - t < 60) return; t = nu(); for (const g of f) try { g(.31, S, cam); } catch (e) { console.warn('tegels vooraf', e); tussendoor = null; } }; tussendoor(); }
    let shaders = null; const alvast = l => { if (!TEST) { const ms = []; for (const o of l) o.traverse(q => { if (beeldig(q)) ms.push(q); }); const v = shaders; shaders = (async () => { await v; await compileer(ms, false); })(); } };
    async function bouwModule(m) {
      const eigen = nieuw = [], t0 = nu(), nf = W.opFrame.length, nuur = W.opUur.length;
      laden.wat = WAT[m.naam] || m.naam;
      try { await m.bouw(W, await Promise.all(m.data.map(haal))); }
      catch (e) { console.error('module ' + m.naam, e); }
      await W.spoelt;
      nieuw = null;
      if (m.naam === 'daken') self.FOTO?.daken(scene);
      await W.adem(); LICHT.nieuw?.(m.naam); for (const f of W.opUur.slice(nuur)) if (nacht) f(...nacht);
      alvast(eigen); const ms = []; for (const o of eigen) o.traverse(q => { if (beeldig(q)) ms.push(q); });
      if (W.opFrame.length === nf) for (const o of ms) if (o.parent === scene && o.matrixAutoUpdate) { o.updateMatrix(); o.matrixAutoUpdate = false; } // staat stil
      laden.tijd[m.naam] = Math.round(nu() - t0); merk('module ' + m.naam);
    }
    W.eerst = () => {};
    // W.laat blijft null. Ook de verre gevels, erven en dakranden horen bij de eerste opbouw.
    alvast(scene.children.slice());
    await TEXWERK.wacht();
    for (const [k, m] of kernM.entries()) {
      meld(WAT[m.naam] + ' plaatsen', 37 + 8*k);
      await bouwModule(m);
    }
    const duur = { bijzonder: 2, groen: 7, tuin: 4, straat: 2, leven: 2, polder: 2, verkeer: 2, winkels: 3 };
    const som = restM.reduce((n, m) => n + (duur[m.naam] || 1), 0);
    let gemaakt = 0;
    for (const m of restM) {
      meld(WAT[m.naam] || m.naam, 53 + 30 * gemaakt / som);
      await bouwModule(m);
      gemaakt += duur[m.naam] || 1;
    }
    self.WERKER?.rust?.();
    // Een materiaal dat zowel los als instanced getekend wordt, laat three bij elke wissel het shaderprogramma opnieuw opzoeken (ruim tien keer per beeld): elk soort gebruik krijgt een eigen exemplaar.
    { const wie = new Map(); scene.traverse(o => { const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || m.isShaderMaterial) return; let q = wie.get(m); if (!q) wie.set(m, q = [[], [], []]); q[o.isInstancedMesh ? o.instanceColor ? 2 : 1 : 0].push(o); });
      for (const [m, q] of wie) { const soorten = q.filter(l => l.length); if (soorten.length < 2 || m.emissiveMap || m.emissive?.getHex() || m.userData.U) continue; /* nachtlicht en eigen uniforms veranderen het origineel */
        for (const l of soorten.slice(1)) { const k = m.clone(); if (m.__luVoor) k.onBeforeCompile = m.__luVoor; if (m.__luSleutel) k.customProgramCacheKey = m.__luSleutel; if (m.__luKant !== undefined) k.shadowSide = m.__luKant; for (const o of l) o.material = k; } } }
    meld('Licht en materialen klaarzetten', 84);
    await shaders;
    const alleMeshes = [];
    scene.traverse(q => { if (beeldig(q)) alleMeshes.push(q); });
    await compileer(alleMeshes);
    alleMeshes.length = 0;
    merk('shaders kern');

    // ---------- invoer
    const toets = new Set(), stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, kijk = { id: null, x: 0, y: 0 }, vinger = new Map(), pad = { v: 0, z: 0, op: 0, oud: [] };
    let vx = 0, vy = 0, sprong = 0, vz = 0, stap = 0, tik = null, laatst = 0, kantel = 0, land = null, pDoel = null, hoogDoel = 0, opKnop = 0, knijp = 0;
    const LOOP = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyC']);
    addEventListener('keydown', e => {
      if (!laden.klaar) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.matches('input,select') || panelOpen()) { if (e.code === 'Escape' || (e.code === 'KeyH' && !$('uitleg').hidden)) sluit(); else if (e.code === 'KeyM' && !$('kaart').hidden) sluit(); return; }
      if (LOOP.has(e.code)) { if (e.code === 'Space' && e.target.matches('button')) e.target.blur(); if (e.code === 'Space' && !e.repeat) hop(); toets.add(e.code); e.preventDefault(); laatst = nu(); if (e.code !== 'Space') wegTip(); return; }
      if (e.repeat) return;
      if (e.code === 'KeyB' || e.code === 'KeyP' || (e.code === 'Escape' && S.foto)) {
        const mode = e.code === 'KeyB' ? 'laag' : e.code === 'KeyP' ? 'portret' : '';
        kiesFoto(mode === S.foto ? '' : mode); e.preventDefault(); return;
      }
      if (e.code === 'KeyH') { open('uitleg'); e.preventDefault(); return; } if (SPEL && SPEL.toets(e)) return; if (e.code === 'KeyF') { if (SPEL && SPEL.rijdt) zeg('Stap eerst uit (E)'); else drone(); e.preventDefault(); } else if (e.code === 'KeyM' || e.code === 'KeyK') open('kaart'); else if (e.code === 'KeyT') open('tijd'); else if (e.code === 'Slash' || e.code === 'KeyZ') { e.preventDefault(); open('zoek'); }
    });
    addEventListener('keyup', e => { toets.delete(e.code); }); addEventListener('blur', () => { toets.clear(); opKnop = 0; });
    const draai = (dx, dy, f) => { f *= INST.gevoelig * cam.fov / 66; S.k -= dx * f; S.p = klem(S.p - dy * f * (INST.omkeer ? -1 : 1), -1.5, 1.4); pDoel = null; laatst = nu(); };
    const vast = () => document.pointerLockElement === doek;
    doek.addEventListener('pointerdown', e => {
      doek.focus({ preventScroll: true }); laatst = nu(); tik = [e.clientX, e.clientY, nu()];
      if (e.pointerType === 'mouse') { if (vast()) { wijs(innerWidth / 2, innerHeight / 2); tik = null; return; } kijk.id = e.pointerId; kijk.x = e.clientX; kijk.y = e.clientY; return; }
      try { doek.setPointerCapture(e.pointerId); } catch { } vinger.set(e.pointerId, [e.clientX, e.clientY]);
      if (e.clientX < innerWidth * .48 && stick.id === null) { Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }); const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstElementChild.style.transform = ''; }
      else if (kijk.id === null) { kijk.id = e.pointerId; kijk.x = e.clientX; kijk.y = e.clientY; }
    });
    addEventListener('pointermove', e => {
      if (vast()) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) draai(e.movementX, e.movementY, .0022); return; } // losse uitschieters van de muis overslaan
      if (e.pointerId === stick.id) { let dx = e.clientX - stick.x0, dy = e.clientY - stick.y0; const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; if (l > m * 1.9) { stick.x0 = e.clientX - dx * 1.9; stick.y0 = e.clientY - dy * 1.9; } } stick.x = dx / m; stick.y = dy / m; $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; laatst = nu(); if (l > 12) wegTip(); }
      else if (e.pointerId === kijk.id) { draai(e.clientX - kijk.x, e.clientY - kijk.y, e.pointerType === 'mouse' ? .0032 : .0052); kijk.x = e.clientX; kijk.y = e.clientY; }
    });
    const los = e => {
      vinger.delete(e.pointerId); if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; } if (e.pointerId === kijk.id) kijk.id = null;
      if (tik && e.type === 'pointerup' && e.target === doek && nu() - tik[2] < 260 && Math.hypot(e.clientX - tik[0], e.clientY - tik[1]) < 9) { wijs(e.clientX, e.clientY); if (e.pointerType === 'mouse') { try { const p = doek.requestPointerLock({ unadjustedMovement: true }); p && p.catch && p.catch(() => { try { const q = doek.requestPointerLock(); q && q.catch && q.catch(() => { }); } catch { } }); } catch { } } } tik = null;
    };
    addEventListener('pointerup', los); addEventListener('pointercancel', los); document.addEventListener('pointerlockchange', () => { $('punt').hidden = !vast(); kijk.id = null;
      if (vast()) { wegTip(); zeg('Druk op Esc om je muis vrij te geven', 4800); }
      else if ($('melding').textContent.includes('muis vrij')) $('melding').hidden = true; });
    doek.addEventListener('wheel', e => { if (!S.vlieg && SPEL) SPEL.wiel(e.deltaY); if (S.vlieg) { hoogDoel = klem(hoogDoel * (e.deltaY < 0 ? .88 : 1.14), 6, 260); laatst = nu(); } }, { passive: true });
    const hop = () => { if (SPEL && SPEL.rijdt) return; if (!S.vlieg && !S.drone && sprong <= .001) { vz = 3.3; } };
    function gamepad(dt) { // eerste aangesloten gamepad: links lopen, rechts kijken, A springen, B van boven, Y kaart, schouderknoppen hoger/lager
      pad.v = pad.z = pad.op = pad.gas = pad.rem = pad.hand = 0; const g = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected && q.mapping === 'standard'); if (!g) return; const d = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, [a, b, c, e] = g.axes.map(d), in_ = i => !!g.buttons[i]?.pressed, net = i => in_(i) && !pad.oud[i];
      if (a || b || c || e || g.buttons.some(q => q.pressed)) { laatst = nu(); wegTip(); } pad.z = a; pad.v = -b; S.k -= c * Math.abs(c) * dt * 2.8 * INST.gevoelig; if (e) { S.p = klem(S.p - e * Math.abs(e) * dt * 1.9 * INST.gevoelig * (INST.omkeer ? -1 : 1), -1.5, 1.4); pDoel = null; } pad.op = (in_(5) || in_(0) ? 1 : 0) - (in_(4) || in_(6) ? 1 : 0);
      if (SPEL && SPEL.rijdt) { pad.gas = g.buttons[7]?.value || 0; pad.rem = g.buttons[6]?.value || 0; pad.hand = in_(0) ? 1 : 0; } if (SPEL && !panelOpen()) { if (net(3)) SPEL.toets({ code: 'KeyE', preventDefault() { } }); if (net(5)) SPEL.wisselCam(); }
      if (!panelOpen()) { if (net(0)) hop(); if (net(1) && !(SPEL && SPEL.rijdt)) drone(); } else if (net(1)) sluit(); if (net(8)) open('kaart'); pad.oud = g.buttons.map(q => q.pressed);
    }

    // ---------- aanwijzen van een gebouw
    const naam = r => { const s = {}; for (const [t, n] of adressen(r)) (s[t] = s[t] || []).push(n); return Object.entries(s).map(([t, n]) => t + ' ' + (n.length > 3 ? n[0] + ' t/m ' + n[n.length - 1] : n.join(', '))).join(' / '); };
    let kt = 0; const toonPand = (wie, adres) => { const k = $('kaartje'), ad = adressen(wie), hg = (wie[3] - wie[2]).toFixed(1).replace('.', ','); k.firstElementChild.textContent = ad.length ? (adres || naam(wie)) : { schuur: 'Schuur of garage', hal: 'Bedrijfspand of loods' }[wie[5]] || 'Pand zonder adresgegevens'; k.lastElementChild.textContent = `${wie[5] === 'kerk' ? 'kerk, ' : ''}bouwjaar ${wie[4]}, ${hg} m hoog`; k.hidden = false; clearTimeout(kt); kt = setTimeout(() => k.hidden = true, 4500); };
    function treft(dx, dy, dh, best, telt) { // eerste gebouw op een kijkstraal vanaf de speler, tot `best` meter
      let wie = null; for (const r of geb) { if (telt && !telt(r)) continue;
        const ox = r[0] - S.x, oy = r[1] - S.y; if (ox * ox + oy * oy > best * best + 40000) continue; const f = r[8]; if (S.drone > 3 && dh < 0) { const t = (r[3] - cam.position.y) / dh; if (t > 0 && t < best && binnen(f, S.x + dx * t, S.y + dy * t)) { best = t; wie = r; } } // van boven: op het dak
        for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length, ax = f[i] - S.x, ay = f[i + 1] - S.y, ux = f[j] - f[i], uy = f[j + 1] - f[i + 1], d = dx * uy - dy * ux; if (Math.abs(d) < 1e-9) continue; const t = (ax * uy - ay * ux) / d, s = (ax * dy - ay * dx) / d; if (t > 0 && t < best && s >= 0 && s <= 1) { const z = cam.position.y + dh * t; if (z > r[2] - .5 && z < r[3] + .2) { best = t; wie = r; } } }
      }
      return wie;
    }
    function wijs(px, py) {
      const v = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize(), wie = treft(v.x, -v.z, v.y, S.drone > 3 ? 600 : 180);
      if (!wie) { $('kaartje').hidden = true; return; } wegTip(); toonPand(wie);
    }
    let tipWeg = false; const wegTip = () => { if (tipWeg) return; tipWeg = true; setTimeout(() => $('tip').hidden = true, 1200); };
    $('tip').innerHTML = mobiel
      ? 'Sleep links om te bewegen en rechts om rond te kijken.<br>Korte uitleg vind je bij Instellingen.'
      : '<kbd>W A S D</kbd> bewegen &nbsp; Klik om rond te kijken &nbsp; <kbd>Esc</kbd> muis vrij<br><kbd>E</kbd> instappen &nbsp; <kbd>G</kbd> garage &nbsp; <kbd>F</kbd> drone &nbsp; <kbd>H</kbd> korte uitleg';
    let mt = 0; const zeg = (t, duur = 2600) => { const e = $('melding'); e.textContent = t; e.hidden = false; clearTimeout(mt); mt = setTimeout(() => e.hidden = true, duur); };

    // ---------- kaart: echte luchtfoto of getekend, met straatnamen en huisnummers
    const K0 = [-460, 520, 1340, 2000]; let foto = true; // randen x0, y0, x1, y1 van beide kaartbeelden, noord boven
    const mini = $('mini').firstElementChild.getContext('2d');
    const pijl = (g, r) => { g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .42); g.lineTo(-r * .72, r * .8); g.closePath(); g.fillStyle = '#f2801c'; g.strokeStyle = '#fff'; g.lineWidth = r * .22; g.stroke(); g.fill(); };
    const tekenMini = () => { const b = kaartB.lijn || kaartB.foto, s = 2.1 / (1 + S.drone / 60); mini.setTransform(1, 0, 0, 1, 0, 0); mini.fillStyle = '#cfe0c4'; mini.fillRect(0, 0, 224, 224); mini.translate(112, 112); mini.rotate(S.k); mini.scale(s, s); if (b) { const q = (K0[2] - K0[0]) / b.width; mini.drawImage(b, K0[0] - S.x, S.y - K0[3], b.width * q, b.height * q); } mini.setTransform(1, 0, 0, 1, 112, 112); pijl(mini, 17); toonPlek(); };
    // exacte plek onder de kaart: WGS84 (zoals in Google Maps) en RD met hoogte boven NAP. De kaart is RD min 66000/382000; omrekening volgens Schreutelkamp en Strang van Hees, met de afwijking in Krabbendijke eruit (gemeten aan adressen van het Kadaster, blijft binnen enkele cm)
    const wgs = (x, y) => { const p = (x + 66000 - 155000) * 1e-5, q = (y + 382000 - 463000) * 1e-5, som = l => l.reduce((n, [a, b, k]) => n + k * p ** a * q ** b, 0) / 3600;
      return [52.15517229 + som([[0, 1, 3235.65389], [2, 0, -32.58297], [0, 2, -.2475], [2, 1, -.84978], [0, 3, -.0655], [2, 2, -.01709], [1, 0, -.00738], [4, 0, .0053], [2, 3, -.00039], [4, 1, .00033], [1, 1, -.00012]]), 5.38720358 + som([[1, 0, 5260.52916], [1, 1, 105.94684], [1, 2, 2.45656], [3, 0, -.81885], [1, 3, .05594], [3, 1, -.05607], [0, 1, .01199], [3, 2, -.00256], [1, 4, .00128], [0, 2, .00022], [2, 0, -.00022], [5, 0, .00026]])]; };
    const komma = (n, d) => n.toFixed(d).replace('.', ','), toonPlek = () => { const [b, l] = wgs(S.x, S.y), a = b.toFixed(6) + ', ' + l.toFixed(6), c = 'RD ' + komma(S.x + 66000, 1) + ' / ' + komma(S.y + 382000, 1) + ', ' + komma((S.h || 0) + S.drone, 1) + ' m NAP'; if ($('cw').textContent !== a) $('cw').textContent = a; if ($('cr').textContent !== c) $('cr').textContent = c; };
    $('coord').onclick = async () => { $('coord').blur(); try { await navigator.clipboard.writeText($('cw').textContent); zeg('Coördinaten gekopieerd'); } catch { zeg($('cw').textContent); } };
    const KV = { x: 0, y: 0, z: 1, doel: null }, KC = $('kaart').querySelector('canvas'), kg = KC.getContext('2d');
    const NAMEN = []; { const per = new Map(); for (const w of W.weg) { if (w.naam === 'Fietspad') continue; let l = 0; for (let i = 1; i < w.p.length; i++) l += Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][1] - w.p[i - 1][1]); if (l < 25) continue; let t = l / 2, i = 1; for (; i < w.p.length; i++) { const d = Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][1] - w.p[i - 1][1]); if (t <= d) break; t -= d; } i = Math.min(i, w.p.length - 1); const [ax, ay] = w.p[i - 1], [bx, by] = w.p[i], d = Math.hypot(bx - ax, by - ay) || 1; let h = Math.atan2(-(by - ay), bx - ax); if (h > Math.PI / 2) h -= Math.PI; if (h < -Math.PI / 2) h += Math.PI; const q = { n: w.naam, x: ax + (bx - ax) * t / d, y: ay + (by - ay) * t / d, h, l }; per.has(w.naam) ? per.get(w.naam).push(q) : per.set(w.naam, [q]); } for (const l of per.values()) { l.sort((a, b) => b.l - a.l); const uit = []; for (const q of l) if (!uit.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 260)) uit.push(q); NAMEN.push(...uit); } NAMEN.sort((a, b) => b.l - a.l); }
    let FI = null; const TG = new Map(); let hertekend = 0; const later = () => { if (!hertekend) hertekend = requestAnimationFrame(() => { hertekend = 0; if (!$('kaart').hidden) tekenKaart(); }); };
    const tegels = (L, naam, w, h, X, Y, z, max) => { // tegels van de grond (50 of 12 cm per pixel) over de grove kaartfoto heen
      if (!L) return; const m = L.maat, i0 = Math.max(0, Math.floor((KV.x - w / 2 / z - L.x0) / m)), i1 = Math.min(L.nx - 1, Math.floor((KV.x + w / 2 / z - L.x0) / m)), j0 = Math.max(0, Math.floor((KV.y - h / 2 / z - L.y0) / m)), j1 = Math.min(L.ny - 1, Math.floor((KV.y + h / 2 / z - L.y0) / m)); if ((i1 - i0 + 1) * (j1 - j0 + 1) > max) return;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = naam + i + '_' + j; let t = TG.get(k); if (!t) { t = new Image(); t.decoding = 'async'; t.onload = later; t.onerror = () => { t.fout = true; }; t.src = k + '.jpg'; } else TG.delete(k); TG.set(k, t); if (t.complete && !t.fout && t.naturalWidth) { const x = Math.floor(X(L.x0 + i * m)), y = Math.floor(Y(L.y0 + (j + 1) * m)); kg.drawImage(t, x, y, Math.ceil(X(L.x0 + (i + 1) * m)) - x, Math.ceil(Y(L.y0 + j * m)) - y); } }
      while (TG.size > max + 6) TG.delete(TG.keys().next().value);
    };
    const PLEK = [['Plein', 307.3, 1166.6, 318, 1146, -2.05], ['Station', 770.5, 1393.9, 690, 1452, -2.1]];
    function tekenKaart() {
      const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, z = KV.z; if (KC.width !== Math.round(w * d) || KC.height !== Math.round(h * d)) { KC.width = Math.round(w * d); KC.height = Math.round(h * d); }
      KV.x = klem(KV.x, K0[0], K0[2]); KV.y = klem(KV.y, K0[1], K0[3]); const X = x => w / 2 + (x - KV.x) * z, Y = y => h / 2 - (y - KV.y) * z, b = foto ? kaartB.foto || kaartB.lijn : kaartB.lijn || kaartB.foto, isFoto = b === kaartB.foto && !!b;
      kg.setTransform(d, 0, 0, d, 0, 0); kg.fillStyle = isFoto ? '#5d6a55' : '#cfe0c4'; kg.fillRect(0, 0, w, h); kg.imageSmoothingQuality = 'high';
      if (b) { const q = (K0[2] - K0[0]) / b.width, hb = Math.min(b.height, Math.round((K0[3] - K0[1]) / q)); if (isFoto) kg.filter = 'brightness(1.18) saturate(1.12)'; kg.drawImage(b, 0, 0, b.width, hb, X(K0[0]), Y(K0[3]), b.width * q * z, hb * q * z); if (isFoto && FI && z * d > 1.2) { const n = mobiel ? 14 : 34; tegels(FI.midden, 'grondb_', w, h, X, Y, z, n); if (z * d > 3.4) tegels(FI.fijn, 'grond_', w, h, X, Y, z, n); } kg.filter = 'none'; }
      if (z > (isFoto ? .45 : 1.6)) { // gebouwen als scherpe vlakken: in de grondfoto zijn ze weggehaald (daar staan de 3D-huizen), op de getekende kaart alleen de omtrek
        const per = {}; for (const r of geb) { const px = X(r[0]), py = Y(r[1]), m = 90 * z; if (px < -m || py < -m || px > w + m || py > h + m) continue; const f = r[8], P = per[r[5]] || (per[r[5]] = new Path2D()); P.moveTo(X(f[0]), Y(f[1])); for (let i = 2; i < f.length; i += 2) P.lineTo(X(f[i]), Y(f[i + 1])); P.closePath(); }
        for (const s in per) { if (isFoto) { kg.fillStyle = { huis: '#a8715a', kerk: '#7d5a4e', hal: '#a7abad', schuur: '#94877d' }[s] || '#a8715a'; kg.fill(per[s]); } kg.strokeStyle = isFoto ? '#f4e9dfb0' : '#a5684f'; kg.lineWidth = isFoto ? Math.min(1.2, z * .5) : 1; kg.stroke(per[s]); }
      }
      const bezet = [], vrij = (x, y, r) => { if (bezet.some(o => Math.abs(o[0] - x) < o[2] + r && Math.abs(o[1] - y) < 15)) return false; bezet.push([x, y, r]); return true; }; kg.textAlign = 'center'; kg.textBaseline = 'middle'; kg.lineJoin = 'round';
      const tekst = (t, px, py, hk, maat, vet, k, rand) => { kg.save(); kg.translate(px, py); kg.rotate(hk); kg.font = `${vet} ${maat}px Overpass, sans-serif`; kg.lineWidth = maat * .28; kg.strokeStyle = rand; kg.strokeText(t, 0, 0); kg.fillStyle = k; kg.fillText(t, 0, 0); kg.restore(); };
      for (const [n, , , x, y] of PLEK) { const px = X(x), py = Y(y); vrij(px, py, 40); tekst(n, px, py, 0, 15, 800, '#ffe9a8', '#1a2530'); }
      if (isFoto) for (const q of NAMEN) { const px = X(q.x), py = Y(q.y), b2 = q.n.length * 6.6; if (px < -80 || py < -40 || px > w + 80 || py > h + 40 || q.l * z < b2 * .75) continue; const r = Math.max(8, Math.abs(Math.cos(q.h)) * b2 / 2); if (vrij(px, py, r)) tekst(q.n, px, py, q.h, 13, 600, '#fff', '#1a2530'); }
      if (z > 2.2) { kg.font = '600 11px Overpass, sans-serif'; for (const r of geb) { const ad = adressen(r); if (!ad.length) continue; const px = X(r[0]), py = Y(r[1]); if (px < 0 || py < 0 || px > w || py > h) continue; const t = ad.length > 1 ? ad[0][1] + '-' + ad[ad.length - 1][1] : '' + ad[0][1]; kg.lineWidth = 3; kg.strokeStyle = '#0b4ea2'; kg.strokeText(t, px, py); kg.fillStyle = '#fff'; kg.fillText(t, px, py); } }
      if (KV.doel) { const px = X(KV.doel[0]), py = Y(KV.doel[1]); kg.beginPath(); kg.arc(px, py - 16, 9, Math.PI * .82, Math.PI * .18); kg.lineTo(px, py); kg.closePath(); kg.fillStyle = '#d3222a'; kg.strokeStyle = '#fff'; kg.lineWidth = 2; kg.stroke(); kg.fill(); kg.beginPath(); kg.arc(px, py - 16, 3.4, 0, 7); kg.fillStyle = '#fff'; kg.fill(); }
      kg.save(); kg.translate(X(S.x), Y(S.y)); kg.rotate(-S.k); pijl(kg, 15); kg.restore();
      { const m = [20, 50, 100, 200, 500].find(q => q * z > 60) || 500; kg.fillStyle = '#fff'; kg.strokeStyle = '#10202e'; kg.lineWidth = 3; kg.strokeRect(16, h - 26, m * z, 4); kg.fillRect(16, h - 26, m * z, 4); tekst(m + ' m', 16 + m * z / 2, h - 38, 0, 13, 600, '#fff', '#10202e'); }
    }
    const zoom = (f, px = innerWidth / 2, py = innerHeight / 2) => { const o = KV.z, n = klem(o * f, .28, 6); KV.x += (px - innerWidth / 2) * (1 / o - 1 / n); KV.y -= (py - innerHeight / 2) * (1 / o - 1 / n); KV.z = n; later(); }, kp = new Map(); let bew = 0;
    KC.addEventListener('pointerdown', e => { kp.set(e.pointerId, [e.clientX, e.clientY]); if (kp.size === 1) bew = 0; try { KC.setPointerCapture(e.pointerId); } catch { } });
    KC.addEventListener('pointermove', e => { const p = kp.get(e.pointerId); if (!p) return; if (kp.size === 2) { const a = [...kp.entries()].find(q => q[0] !== e.pointerId)[1], o = Math.hypot(p[0] - a[0], p[1] - a[1]), n = Math.hypot(e.clientX - a[0], e.clientY - a[1]); bew = 99; kp.set(e.pointerId, [e.clientX, e.clientY]); zoom(n / Math.max(o, 1), (a[0] + e.clientX) / 2, (a[1] + e.clientY) / 2); return; } bew += Math.hypot(e.clientX - p[0], e.clientY - p[1]); KV.x -= (e.clientX - p[0]) / KV.z; KV.y += (e.clientY - p[1]) / KV.z; kp.set(e.pointerId, [e.clientX, e.clientY]); later(); });
    KC.addEventListener('pointerup', e => { if (kp.size === 1 && bew < 9) { const x = KV.x + (e.clientX - innerWidth / 2) / KV.z, y = KV.y - (e.clientY - innerHeight / 2) / KV.z; if (S.vlieg) { S.x = x; S.y = y; opnieuw(); } else spring(x, y); sluit(); } kp.delete(e.pointerId); }); KC.addEventListener('pointercancel', e => kp.delete(e.pointerId));
    KC.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : .85, e.clientX, e.clientY); }, { passive: false }); $('zi').onclick = () => zoom(1.4); $('zo').onclick = () => zoom(.7); $('kf').onclick = () => { foto = !foto; $('kf').textContent = foto ? 'Kaart' : 'Foto'; tekenKaart(); };

    // ---------- verplaatsen
    const binnen = (f, x, y) => { let c = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) if ((f[i + 1] > y) !== (f[j + 1] > y) && x < (f[j] - f[i]) * (y - f[i + 1]) / (f[j + 1] - f[i + 1]) + f[i]) c = !c; return c; };
    // panden in een rooster van 32 m: de camera achter poppetje en auto vraagt dit tientallen keren per beeld, en alle panden nalopen kostte 1 tot 2 ms per beeld
    let rooster = null, roosterN = -1; const inPand = (x, y) => {
      if (roosterN !== geb.length) { rooster = new Map(); roosterN = geb.length; for (const r of geb) { const f = r[8]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); } for (let i = Math.floor(a / 32); i <= Math.floor(c / 32); i++) for (let j = Math.floor(b / 32); j <= Math.floor(d / 32); j++) { const k = i * 4001 + j, l = rooster.get(k); if (l) l.push(r); else rooster.set(k, [r]); } } }
      const l = rooster.get(Math.floor(x / 32) * 4001 + Math.floor(y / 32)); if (l) for (const r of l) if (Math.abs(r[0] - x) < 90 && Math.abs(r[1] - y) < 90 && binnen(r[8], x, y)) return r; return null; };
    const veilig = (x, y) => { x = klem(x, -1900, 1900); y = klem(y, 60, 2100); const x0 = x, y0 = y; for (let i = 0; i < 400; i++) { const q = W.stoot(x, y, .45); if (!q[2] && W.hoogte(x, y) !== null && !inPand(x, y)) break; const a = i * 2.4, l = .5 + i * .09; x = x0 + Math.cos(a) * l; y = y0 + Math.sin(a) * l; } return [x, y]; };
    const opnieuw = () => { LICHT.opnieuw(); lodPlek = null; };
    function spring(x, y, k, isAdres = false) {
      bestemming = null;
      // Een gecontroleerd adrespunt kan vlak bij de buitenste dijk liggen.
      // Gebruik daar dezelfde grond- en botsproef als bij het lopen. Een
      // sprong vanaf de kaart behoudt zijn marge langs de buitenrand.
      const vrij = isAdres && W.hoogte(x, y) !== null && !inPand(x, y) && !W.stoot(x, y, .45)[2];
      [S.x, S.y] = vrij ? [x, y] : veilig(x, y); S.h = undefined; if (k !== undefined) { S.k = k; S.p = .05; } vx = vy = vz = sprong = 0; S.vlieg = false; S.drone = 0; land = null; pDoel = null; toonDrone(); if (SPEL) SPEL.sprong(); opnieuw(); }
    function drone(hoog) { // van boven kijken en weer landen
      if (SPEL?.rijdt) { zeg('Stap eerst uit (E)'); return; }
      if (!S.vlieg) { S.vlieg = true; hoogDoel = hoog || 42; land = null; if (S.p > -.35) pDoel = -.6; zeg(mobiel ? 'Van boven kijken: sleep links om te vliegen' : 'Van boven kijken: spatie omhoog, C omlaag, F om te landen'); } else { S.vlieg = false; land = veilig(S.x, S.y); pDoel = 0; }
      vx = vy = vz = sprong = kantel = 0; laatst = nu(); toonDrone(); wegTip();
    }
    const toonDrone = () => { $('bd').setAttribute('aria-pressed', !!S.vlieg); $('hoogte').hidden = !S.vlieg; };
    $('bd').onclick = () => { drone(); $('bd').blur(); }; for (const [i, v] of [['ho', 1], ['hl', -1]]) { const b = $(i); b.onpointerdown = e => { opKnop = v; try { b.setPointerCapture(e.pointerId); } catch { } }; b.onpointerup = b.onpointercancel = () => opKnop = 0; }

    // ---------- panelen
    const PAN = ['kaart', 'zoek', 'tijd', 'inst', 'info', 'garage', 'uitleg'], panelOpen = () => PAN.some(p => !$(p).hidden); let vorig = null;
    const sluit = () => { PAN.forEach(p => $(p).hidden = true); if (vorig) { vorig.focus({ preventScroll: true }); vorig = null; } };
    function open(p) { const was = !$(p).hidden; sluit(); if (was) return; vorig = doek; toets.clear(); wegTip(); try { document.exitPointerLock(); } catch { } $(p).hidden = false; $('kaartje').hidden = true; if (p === 'kaart') { if (!FI) { FI = {}; fetch('grond.json').then(r => r.json()).then(q => { FI = q; later(); }).catch(() => { }); } KV.x = S.x; KV.y = S.y; KV.z = Math.max(innerWidth, 500) / 620; tekenKaart(); } if (p === 'zoek') { $('q').focus(); $('q').select(); zoek(); } else $(p).querySelector('button').focus({ preventScroll: true }); }
    $('toonHulp').onclick = () => open('uitleg');
    $('klaarHulp').onclick = sluit;
    $('mini').onclick = () => open('kaart'); $('bz').onclick = () => open('zoek'); $('bt').onclick = () => open('tijd'); $('bs').onclick = () => open('inst'); $('bi').onclick = () => { fotoBron(); open('info'); }; document.querySelectorAll('.dicht,.dicht2').forEach(b => b.onclick = sluit);
    function fotoBron() { // maker en licentie van elke gevelfoto; verplicht bij CC BY en CC BY-SA
      const p = $('fotobron'), l = (W.fotoGevels || []).filter(f => f.bron); p.hidden = !l.length; p.textContent = l.length ? 'Foto’s op gevels (Wikimedia Commons), rechtgetrokken en bewerkt: ' : '';
      l.forEach((f, i) => { const [b, url] = f.bron.split(/,\s*(?=https?:)/), a = document.createElement(url ? 'a' : 'span'); a.textContent = f.naam; if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; } p.append(a, ': ' + b + (i < l.length - 1 ? '; ' : '. Bewerkte versies van CC BY-SA-foto’s vallen onder dezelfde licentie.')); }); }
    $('ne').textContent = geb.length.toLocaleString('nl-NL'); $('ng').textContent = AD.lijst.length.toLocaleString('nl-NL');
    $('uur').oninput = e => zetTijd(+e.target.value, zomer); document.querySelectorAll('#tijd [data-u]').forEach(b => b.onclick = () => { if (b.dataset.u === 'nu') { const d = new Date(); zetTijd(d.getHours() + d.getMinutes() / 60, d); } else zetTijd(+b.dataset.u, zomer); });

    // Fotostanden zijn tijdelijk. Een stap, sprong of wisseling van voertuig herstelt het vrije zicht.
    const fotoKnoppen = [...document.querySelectorAll('#fotostand [data-foto]')];
    S.foto = '';
    function kiesFoto(keuze) {
      if (keuze && (SPEL?.rijdt || S.vlieg || S.drone > 0)) {
        zeg('Ga eerst te voet verder om een fotostand te kiezen.');
        return;
      }
      S.foto = keuze;
      LICHT.portret(keuze === 'portret');
      for (const b of fotoKnoppen) b.setAttribute('aria-pressed', String(b.dataset.foto === keuze));
    }
    for (const b of fotoKnoppen) b.onclick = () => { sluit(); kiesFoto(b.dataset.foto); };
    // Alleen het wegdek verandert. Dezelfde camera en zonstand blijven bruikbaar.
    const regenKnoppen = [...document.querySelectorAll('#wegdek [data-nat]')];
    let sneeuwdek=null;
    function zetNat(aan, sneeuw=false) {
      if(sneeuw)aan=false;
      if(W.grondU?.sneeuw){
        W.grondU.sneeuw.value=sneeuw?1:0;
        if(W.gootMateriaal)W.gootMateriaal.visible=!sneeuw;
        if(sneeuw&&!sneeuwdek)sneeuwdek=maakSneeuw(W,scene,compact,rustig);
        if(!sneeuw&&sneeuwdek){sneeuwdek.weg();sneeuwdek=null;}
      }
      if (W.grondU?.nat) W.grondU.nat.value = aan ? 1 : 0;
      for (const b of regenKnoppen) b.setAttribute('aria-pressed', b.dataset.nat === (sneeuw ? '2' : aan ? '1' : '0'));
      LICHT.opnieuw();
    }
    for (const b of regenKnoppen) b.onclick = () => {
      INST.nat = b.dataset.nat === '1';
      INST.sneeuw = b.dataset.nat === '2';
      zetNat(INST.nat,INST.sneeuw); bewaar();
    };
    zetNat(INST.nat === true, INST.sneeuw === true);
    W.opFrame.push((dt,S)=>sneeuwdek?.stap(dt,S,SPEL?.auto,sprong>.02||vz>0));
    // ---------- instellingen, geluid en delen
    const toonInst = () => {
      const nieuw = !mobiel && ((INST.kwaliteit === 'zuinig' && !lichtePC) ||
        (lichtePC && ['normaal', 'mooi'].includes(INST.kwaliteit)));
      $('kwaliteitTip').textContent = nieuw
        ? 'De scherpte is aangepast. Vernieuw de pagina om ook de textures en schaduwen te wijzigen.'
        : lichtePC ? 'Lichte weergave voor deze pc. Kies Normaal of Mooi voor meer detail.'
        : 'Vanzelf past beeld en licht aan. Kies Zuinig voor een lichtere pc.';
      document.querySelectorAll('#inst [data-kw]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kw === INST.kwaliteit)); $('gv').value = INST.gevoelig; $('ok').checked = INST.omkeer; $('wb').checked = INST.wiebel; $('vaag').checked = INST.vaag !== false; $('vaag').parentElement.hidden=compact||rustig; $('gl').checked = INST.geluid; $('bg').setAttribute('aria-pressed', INST.geluid); $('bg').classList.toggle('uit', !INST.geluid); };
    document.querySelectorAll('#inst [data-kw]').forEach(b => b.onclick = () => { INST.kwaliteit = b.dataset.kw; bewaar(); toonInst(); kiesStand(); });
    $('vaag').onchange = e => { INST.vaag = e.target.checked; bewaar(); };
    $('gv').oninput = e => { INST.gevoelig = +e.target.value; bewaar(); }; $('ok').onchange = e => { INST.omkeer = e.target.checked; bewaar(); }; $('wb').onchange = e => { INST.wiebel = e.target.checked; bewaar(); };
    let geluidAan = false; const geluid = async aan => { if (!W.geluid) return; try { if (aan) geluidAan = !!await W.geluid.aan(); else { await W.geluid.uit(); geluidAan = false; } } catch (e) { console.warn('geluid', e); } }; // mag pas na een klik of toets beginnen
    const eersteTik = () => { if (INST.geluid && !geluidAan && W.geluid && navigator.userActivation?.isActive !== false) geluid(true); }; for (const s of ['pointerup', 'keydown']) addEventListener(s, eersteTik);
    const zetGeluid = v => { INST.geluid = v; bewaar(); toonInst(); geluid(v); }; $('gl').onchange = e => zetGeluid(e.target.checked); $('bg').onclick = () => { zetGeluid(!INST.geluid); $('bg').blur(); }; toonInst();
    const plekUrl = () => location.origin + location.pathname + '#plek=' + [S.x.toFixed(1), S.y.toFixed(1), (Math.atan2(Math.sin(S.k), Math.cos(S.k))).toFixed(2), S.p.toFixed(2), LICHT.uur.toFixed(1), Math.round(S.vlieg ? hoogDoel : 0)].join(',');
    const deelPlek = async () => { const url = plekUrl(); try { history.replaceState(null, '', url); } catch { } if (mobiel && navigator.share) { try { await navigator.share({ title: 'Krabbendijke op ware grootte', text: $('sn').textContent, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); zeg('Link naar deze plek gekopieerd'); } catch { zeg('De link staat in de adresbalk'); } };
    document.querySelectorAll('.deel').forEach(b => b.onclick = deelPlek);
    addEventListener('hashchange', () => { const m = (location.hash.match(/plek=([-\d.,]+)/) || [])[1]; if (!m) return; const [x, y, k, p, u, d] = m.split(',').map(Number); if (!isFinite(x) || !isFinite(y)) return; sluit(); spring(x, y, k || 0); S.p = p || 0; if (isFinite(u)) zetTijd(u, zomer); if (d > 5) { drone(d); pDoel = p; } });

    // ---------- zoeken
    function zoek() {
      const q = norm($('q').value), uit = $('uit'); uit.textContent = '';
      const regel = (a, b, f) => { const l = document.createElement('li'), k = document.createElement('button'), s = document.createElement('span'); k.append(a); s.textContent = b; k.append(s); k.onclick = () => { f(); sluit(); }; l.append(k); uit.append(l); };
      if (!q) { for (const [n, s, h] of [['Kerk aan de Johan Willem Frisostraat', 'Johan Willem Frisostraat', 1], ['Kerk aan de Dorpsstraat', 'Dorpsstraat', 5], ['Kerk aan het Kerkpad', 'Kerkpad', 1]]) { const r = geb.find(g => g[5] === 'kerk' && g[6].some(([a, b]) => a === s && b === h)); r && regel(n, 'kerk', () => naarGebouw(r)); } regel('Molen De Rozeboom', 'Westweg', () => { spring(-223, 1287, -.41); S.p = .2; }); regel('Station, perron', 'spoor', () => spring(770.5, 1393.9, -2.08)); regel('Plein met de waterbak', 'Dorpsstraat', () => spring(START.x, START.y, START.k)); regel('Hoogspanningsmasten in de polder', 'Karelpolderweg', () => spring(1120, 1545, .9)); return; }
      const { hits, woorden: w, nr } = AD.vind(q);
      const adresregel = ({r, s, n, adres, bedrijf}) => regel(adres, bedrijf || ('bouwjaar ' + r[4]), () => {
        naarGebouw(r, adres); bestemming = { r, s, n, x: S.x, y: S.y, k: S.k }; KV.doel = [r[0], r[1]]; toonPand(r, adres); plaats();
      });
      // Bij een letterlijke naam, bijvoorbeeld Nieukercke, gaat de ingang
      // voor de straat met bijna dezelfde naam. De straat blijft bereikbaar.
      const eerst = !nr && hits[0]?.bedrijf && norm(hits[0].bedrijf) === q;
      if (eerst) adresregel(hits[0]);
      if (!nr) for (const s of new Set(W.weg.map(v => v.naam))) if (s !== 'Fietspad' && w.every(p => norm(s).includes(p))) { const l = W.weg.filter(v => v.naam === s).sort((a, b) => b.p.length - a.p.length)[0].p, m = Math.max(1, l.length >> 1), A = l[m - 1], B = l[m]; regel(s, 'straat', () => spring((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, Math.atan2(-(B[0] - A[0]), B[1] - A[1]))); }
      for (const a of hits.slice(eerst ? 1 : 0,60)) adresregel(a);
      if (!uit.children.length) { const l = document.createElement('li'); l.textContent = 'Dit adres staat niet in de data. Controleer de spelling of zoek alleen op straat.'; l.style.padding = '12px 4px'; uit.append(l); }
    }
    // Neem een punt aan de overkant van een sloot alleen als de voeten
    // op vaste grond uitkomen. Deze controle geldt voor beide zoekroutes.
    const voet = {};
    const droog = (x, y) => W.grondpunt(x, y, voet) !== null && voet.soort !== 'water';
    const vasteBlik = new Set(AANVULLING.vast || []);
    // beste plek op straat om een gebouw te bekijken: ongeveer D meter ervandaan en met vrij zicht -> [score, x, y]
    const vanafStraat = (r, D) => {
      const oS = [S.x, S.y]; let best = [1e9]; for (const w of W.weg) for (let i = 1; i < w.p.length; i++) {
        const [ax, ay] = w.p[i - 1], [cx, cy] = w.p[i], l = Math.hypot(cx - ax, cy - ay); if (Math.hypot(ax - r[0], ay - r[1]) > l + D * 2.6) continue;
        for (let t = 0; t <= 1; t += 2 / Math.max(2, l)) {
          const px = ax + (cx - ax) * t, py = ay + (cy - ay) * t, d = Math.hypot(px - r[0], py - r[1]); if (d < D * .5 || d > D * 2.5) continue; let s = 3 + Math.abs(d - D) * 4.5 / D + (w.naam === 'Fietspad' ? 2 : 0) + (adressen(r).some(q => q[0] === w.naam) ? 0 : 1.5); if (s >= best[0] || W.stoot(px, py, .45)[2] || !droog(px, py)) continue;
          [S.x, S.y] = [px, py]; if (treft((r[0] - px) / d, (r[1] - py) / d, 0, d + 5) !== r) continue; let was = false; for (let q = .5; q < d * .7; q += .3) { const b = W.stoot(px + (r[0] - px) * q / d, py + (r[1] - py) * q / d, .16)[2]; if (b && !was) s += D > 20 ? 1 : 2.5; was = b; }
          if (s < best[0]) best = [s, px, py];
        }
      } [S.x, S.y] = oS; return best;
    };
    const kijkNaar = (r, q) => spring(q[1], q[2], Math.atan2(-(r[0] - q[1]), r[1] - q[2]));
    // Voor een gebouw gaan staan: 6 tot 13 m voor de voorgevel, met vrij zicht op de voordeur en de gevel ernaast. Schutting, heg, schuur en struik tellen mee als hindernis.
    // Is de voorkant ingebouwd, dan telt een andere vrije kant mee, en als laatste een plek op straat. Geeft [score, x, y, kijkpunt x, kijkpunt y].
    const plekVoor = (r, adres) => {
      const voorkant = AD.voor(r, adres), G = voorkant ? voorkant[4] : r[5] === 'hal' ? 22 : r[5] === 'kerk' || r[3] - r[2] > 14.5 ? 26 : r[5] === 'complex' ? 12 : 9.5, bij = geb.filter(q => Math.abs(q[0] - r[0]) < 75 && Math.abs(q[1] - r[1]) < 75), pand = (x, y) => { for (const q of bij) if (binnen(q[8], x, y)) return q; return null; }, groen = [], P = W.groen;
      // In smalle voortuinen kan het schuiven naar een volle stap van
      // 90 cm de camera tot in een haag verplaatsen. Gebruik daar eerst het
      // gecontroleerde standpunt en wijk bij een blokkade alsnog uit.
      if (voorkant && vasteBlik.has(adres)) {
        const [x,y,nx,ny] = voorkant, px = x + nx * G, py = y + ny * G;
        if (droog(px, py) && !pand(px, py) && !W.stoot(px, py, .45)[2]) return [0, px, py, x, y];
      }
      if (P && P.D) for (let p = 0; p < P.N * 14; p += 14) { const h = P.D[p + 4], x = P.D[p] + W.CX, y = W.CY - P.D[p + 2]; if (h > 1.15 && Math.abs(x - r[0]) < 45 && Math.abs(y - r[1]) < 45) { const m = P.MOD[P.D[p + 7]], kr = m.straal * P.D[p + 3], stam = m.n === 8 && !/conifeer|spar/.test(m.naam); groen.push([x, y, stam ? .4 : Math.max(.35, kr * .9), stam && h < 7 ? kr * .7 : 0]); } } // [x, y, dicht vanaf de grond, laaghangende kroon]
      // Houd de aanblik van het gekozen adres vrij van lantaarnpalen en borden.
      for (const [x,y] of W.lampen || []) if(Math.abs(x-r[0])<50 && Math.abs(y-r[1])<50) groen.push([x,y,.185,.343]);
      for (const [x,y,b] of W.bordposities || []) if(Math.abs(x-r[0])<50 && Math.abs(y-r[1])<50) groen.push([x,y,b*.5+.076,b*.62]);
      const haag = []; for (const H of (P && P.HEG) || []) if (H.h > 1.45 && Math.hypot(H.x - r[0], H.y - r[1]) < 45 + H.L / 2) for (let i = 1; i < H.rij.length; i++) { const a = H.rij[i - 1], c = H.rij[i], ux = c.x - a.x, uy = c.y - a.y; haag.push([a.x, a.y, ux, uy, ux * ux + uy * uy || 1, (H.b * .5) ** 2]); } // hagen waar je niet overheen kijkt
      const inHaag = (x, y) => { for (const [ax, ay, ux, uy, l, b] of haag) { const t = klem(((x - ax) * ux + (y - ay) * uy) / l, 0, 1); if ((ax + ux * t - x) ** 2 + (ay + uy * t - y) ** 2 < b) return true; } return false; };
      const zicht = (px, py, tx, ty, rand = false) => { const l = Math.hypot(px - tx, py - ty), ux = (px - tx) / l, uy = (py - ty) / l; let dicht = 0, was = 0; for (let d = .7; d < l; d += .3) { const qx = tx + ux * d, qy = ty + uy * d, gebouw = pand(qx, qy), b = rand && gebouw === r && d < 2.85 ? 0 : gebouw ? 14 : inHaag(qx, qy) ? 7 : W.stoot(qx, qy, .16)[2] ? d > l * .5 ? 3 : 2 : 0; if (b > was) dicht += b - was; was = b; }
        for (const [gx, gy, gr, kr] of groen) { const t = (gx - tx) * ux + (gy - ty) * uy, v = Math.abs((gx - tx) * uy - (gy - ty) * ux); if (t > .3 && t < l) dicht += v < gr ? t > l * .6 ? 3.5 : 2 : v < kr ? 1.2 : 0; } return Math.min(dicht, 20); };
      const voor = voorkant || r[7], kanten = voor.length ? [[...voor.slice(0, 4), 0]] : [], f = r[8], [dx, dy] = voor.length ? [voor[2], voor[3]] : [0, 0];
      if (voorkant && r[7].length && Math.hypot(r[7][0] - voor[0], r[7][1] - voor[1]) > 3) kanten.push([...r[7], 4.5]);
      for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length, l = Math.hypot(f[j] - f[i], f[j + 1] - f[i + 1]); if (l < 3.4) continue; const mx = (f[i] + f[j]) / 2, my = (f[i + 1] + f[j + 1]) / 2; let nx = (f[j + 1] - f[i + 1]) / l, ny = -(f[j] - f[i]) / l; if (binnen(f, mx + nx * .2, my + ny * .2)) { nx = -nx; ny = -ny; } const m = nx * dx + ny * dy; if (m > .95 && Math.abs((mx - voor[0]) * nx + (my - voor[1]) * ny) < 1.5 || pand(mx + nx, my + ny)) continue; kanten.push([mx, my, nx, ny, m > .95 ? 2 : m < -.5 ? 6.5 : 4]); }
      let best = [1e9]; for (const [x, y, nx, ny, straf] of kanten) for (let g = 4.5; g < G + 5; g += .9) for (let z = -7; z <= 7; z += 1.4) {
        let s = straf + (voorkant && straf ? Math.min(7, Math.hypot(x - voor[0], y - voor[1]) * .32) : 0) + Math.abs(g - G) * (g < G ? .8 : .5) + (g < 6 ? (6 - g) * 2 : 0) + Math.abs(z) * .4; if (s >= best[0]) continue;
        const px = x + nx * g - ny * z, py = y + ny * g + nx * z; if (pand(px, py) || W.stoot(px, py, .45)[2] || !droog(px, py)) continue;
        if (W.stoot(px, py, 1.1)[2]) s += 1; for (let q = 0; q < 8; q++) if (pand(px + Math.cos(q * .785) * 1.8, py + Math.sin(q * .785) * 1.8)) { s += 3; break; } for (const [gx, gy, gr, kr] of groen) { const d = Math.hypot(gx - px, gy - py); if (d < Math.max(gr, kr) + 1) { s += d < gr + .4 ? 9 : 3; break; } } // niet met je neus tegen een muur of in een struik
        if (s >= best[0]) continue; s += zicht(px, py, x, y) * .5; if (s >= best[0]) continue; for (const q of [-2.4, 2.4]) s += zicht(px, py, x - ny * q, y + nx * q, true) * .25; if (s < best[0]) best = [s, px, py, x, y];
      }
      return best;
    };
    const naarGebouw = (r, adres) => {
      const voor = AD.voor(r, adres);
      if (voor) {
        const b = plekVoor(r, adres);
        if (b.length > 4 && b[0] < 9) {
          spring(b[1], b[2], undefined, true);
          const dx = b[3] - S.x, dy = b[4] - S.y;
          S.k = Math.atan2(-dx, dy);
          // Het doel hangt boven het maaiveld van het pand. Een bezoeker
          // die op de dijk staat kijkt omlaag, aan de voet juist omhoog.
          const doel = b[3] === voor[0] && b[4] === voor[1] ? voor[5] : 2.4;
          const verschil = r[2] - (W.hoogte(S.x, S.y) ?? r[2]);
          S.p = Math.atan2(doel + verschil - 1.65, Math.max(Math.hypot(dx, dy), 4));
          return;
        }
      }
      if (r[5] === 'kerk' || r[3] - r[2] > 14.5) { const b = plekVoor(r); if (b[0] < 7) return kijkNaar(r, b); const q = vanafStraat(r, 40); if (q.length > 1) return kijkNaar(r, q); }
      const b = plekVoor(r); if (b[0] > 6) { const q = vanafStraat(r, 13); if (q[0] < b[0]) return kijkNaar(r, q); } if (b.length < 2) return spring(r[0], r[1]);
      const mx = b[3] + (r[0] - b[3]) * .3, my = b[4] + (r[1] - b[4]) * .3; spring(b[1], b[2], Math.atan2(-(mx - b[1]), my - b[2]));
    };
    $('q').oninput = zoek; $('q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('uit').querySelector('button'); b && b.click(); } };

    // ---------- waar ben ik
    function plaats() {
      let bd = 1e9, bn = ''; for (const w of W.weg) for (let i = 1; i < w.p.length; i++) { const [ax, ay] = w.p[i - 1], [bx, by] = w.p[i], ux = bx - ax, uy = by - ay, t = klem(((S.x - ax) * ux + (S.y - ay) * uy) / (ux * ux + uy * uy || 1), 0, 1), d = Math.hypot(S.x - ax - ux * t, S.y - ay - uy * t) + (w.naam === 'Fietspad' ? 3 : 0); if (d < bd) { bd = d; bn = w.naam; } }
      let n = bd < 34 || (bd < 110 && geb.some(r => adressen(r).length && Math.hypot(r[0] - S.x, r[1] - S.y) < 60)) ? bn : 'Polder'; for (const l of W.SP || []) for (let i = 1; i < l.length; i++) if (Math.hypot(l[i][0] - S.x, l[i][1] - S.y) < 14) n = S.x > 490 && S.x < 870 ? 'Station Krabbendijke' : 'Spoorlijn';
      let gd = 26, g = null; for (const d of [0, .22, -.22]) { const r = g ? null : treft(-Math.sin(S.k + d), Math.cos(S.k + d), 0, 26, r => adressen(r).length); if (r) g = r; } // het huis waar je naar kijkt, anders de dichtstbijzijnde voordeur
      if (!g) for (const r of geb) if (adressen(r).length) { const o = r[7].length ? r[7] : r, d = Math.hypot(o[0] - S.x, o[1] - S.y); if (d < gd) { gd = d; g = r; } }
      if (bestemming && (Math.hypot(S.x - bestemming.x, S.y - bestemming.y) > 2.5 || Math.cos(S.k - bestemming.k) < .84)) bestemming = null;
      if (bestemming) g = [bestemming.s, bestemming.n];
      else if (g) { const ad = adressen(g), l = ad.filter(q => q[0] === n), q = l.length ? l : ad.filter(q => q[0] === ad[0][0]), m = q.map(q => q[1]); g = [q[0][0], m.length > 3 ? m[0] + ' t/m ' + m[m.length - 1] : m.length > 1 ? m.slice(0, -1).join(', ') + ' en ' + m[m.length - 1] : m[0]]; }
      const a = $('sn'), b = $('sa'), t = S.drone > 3 ? Math.round(S.drone) + ' m boven de grond' : g ? (g[0] === n ? 'bij nummer ' + g[1] : 'bij ' + g[0] + ' ' + g[1]) : 'Krabbendijke'; if (a.textContent !== n) a.textContent = n; if (b.textContent !== t) b.textContent = t;
    }

    // ---------- kwaliteit: alleen resolutie, licht en schaduw. Tuinen, bomen en bestrating gaan nooit weg.
    const basis = Math.min(devicePixelRatio || 1, mobiel ? 1.6 : 2);
    const STAND = mobiel ? [[1,2],[.85,2],[.85,1],[.7,1],[.7,0],[.55,0]] :
      TEST ? [[1,2],[.85,2],[.85,1],[.72,1]] :
      [[1.35,2],[1.15,2],[1,2],[.85,2],[.85,1],[.72,1],[.65,1],[.55,1],[.45,1]];
    const pixels = [5200000,3600000,2500000,1900000,1450000,1050000,780000,550000,380000];
    const verhouding = () => {
      const factor = basis * STAND[stand][0];
      if (TEST || mobiel || INST.kwaliteit === 'mooi') return Math.max(factor, .5);
      return Math.min(factor, Math.sqrt(pixels[stand] / Math.max(1, innerWidth * innerHeight)));
    };
    let stand = 0, schaal = basis;
    const maat = () => { schaal = verhouding(); R.setPixelRatio(schaal); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.userData.basis = cam.aspect < 1 ? 78 : 66; cam.fov = cam.userData.basis; cam.updateProjectionMatrix(); LICHT.maat(innerWidth, innerHeight, schaal); if (!$('kaart').hidden) tekenKaart(); };
    let lichtN = 2; const zetStand = n => { stand = klem(n, 0, STAND.length - 1); const l = STAND[stand][1]; if (LICHT.kwaliteit && l !== lichtN) { lichtN = l; try { LICHT.kwaliteit(l); } catch (e) { console.error('LICHT.kwaliteit', e); } } maat(); };
    const kiesStand = () => {
      const automatisch = Math.max(lichtePC ? 6 : mobiel ? 0 : 2, Number(INST.stand) || 0);
      zetStand(TEST ? 0 : { mooi: 0, normaal: 2, zuinig: mobiel ? 4 : 6 }[INST.kwaliteit] ?? automatisch);
    }; addEventListener('resize', maat); kiesStand();
    const meet = [], TRAAG = compact ? 35 : 22, VLOT = compact ? 23 : 17.6; let slecht = 0, goed = 0, proef = 12, sinds = 0, omhoog = false; // proef = seconden goed voordat een hogere stand geprobeerd wordt
    function keur(dt) { // Bij ernstige vertraging direct terug, pas na stabiele beelden omhoog.
      if (TEST || INST.kwaliteit !== 'auto' || document.hidden || dt > .4) { meet.length = 0; return; } meet.push(dt * 1000); sinds += dt;
      const lengte = mobiel ? 50 : 24;
      if (meet.length < lengte) return;
      meet.sort((a, b) => a - b);
      const m = meet[lengte >> 1], p = meet[Math.floor(lengte * .84)];
      meet.length = 0;
      if (!mobiel && m > 48 && stand < STAND.length - 1) {
        zetStand(stand + (m > 72 ? 3 : 2)); INST.stand = stand; bewaar();
        goed = slecht = sinds = 0; omhoog = false; return;
      }
      if (m > TRAAG || p > TRAAG * 1.7) { goed = 0; if (++slecht >= 2 && stand < STAND.length - 1) { if (omhoog && sinds < 20) proef = Math.min(proef * 2.5, 600); omhoog = false; slecht = 0; sinds = 0; zetStand(stand + 1); INST.stand = stand; bewaar(); } }
      else { slecht = 0; goed = m < VLOT ? goed + lengte * m / 1000 : 0; if (goed > proef && stand > (lichtePC ? 3 : 0)) { goed = 0; sinds = 0; omhoog = true; zetStand(stand - 1); INST.stand = stand; bewaar(); } }
    }

    // ---------- poppetje en auto's (spel.js)
    let SPEL = null; if (self.MAAKSPEL_UIT !== 1 && (!TEST || /spel/.test(location.hash))) try { SPEL = MAAKSPEL({ modellen, W, R, scene, cam, S, toets, stick, pad, mobiel, rustig, INST, bewaar, LICHT, zeg, veilig, inPand, doek, TEST, wegTip, open, sluit, stil() { vx = vy = vz = sprong = 0; toets.delete('KeyW'); }, warm: g => { const l = []; g.traverse(o => { if (beeldig(o)) l.push(o); }); compileer(l); } }); } catch (e) { console.error('spel', e); }

    // ---------- bewegen
    let lodPlek = null, lodX = 1e9, lodY = 1e9; const zichtbaar = () => { const f = S.drone > 3 ? 1 + Math.min(mobiel ? .4 : 1.6, S.drone / 60) : 1, k = Math.round(S.x / 6) + ',' + Math.round(S.y / 6) + ',' + f.toFixed(1); if (k !== lodPlek) { const zacht = !mobiel && !TEST && laden.klaar && Math.hypot(S.x - lodX, S.y - lodY) < 60; lodPlek = k; lodX = S.x; lodY = S.y; W.lod(S.x, S.y, mobiel || TEST ? f : f * 1.6, zacht); } };
    function beweeg(dt) {
      LICHT.rijauto=null;
      if (SPEL && SPEL.rijdt) { if (S.foto) kiesFoto(''); SPEL.rijd(dt); return; }
      const T = c => toets.has(c) ? 1 : 0; let v = -stick.y + pad.v + T('KeyW') + T('ArrowUp') - T('KeyS') - T('ArrowDown'), z = stick.x + pad.z + T('KeyD') - T('KeyA'); const dr = T('ArrowLeft') - T('ArrowRight'); if (dr) { S.k += dr * dt * 1.7; laatst = nu(); }
      const l = Math.hypot(v, z); if (l > 1) { v /= l; z /= l; } if (l > .02) laatst = nu(); const vliegt = S.vlieg || S.drone > 0;
      if (S.foto && (l > .02 || vliegt || sprong > .001 || vz > 0)) kiesFoto('');
      const sn = vliegt ? 7 + .7 * S.drone : TEMPO, fx = -Math.sin(S.k), fy = Math.cos(S.k), stil = l < .02, e = 1 - Math.exp(-dt * (vliegt ? 3 : sprong > 0 ? 2 : stil ? 6 : 4)); // vlot op gang en vlot stil, in de lucht stuur je nauwelijks
      vx += ((fx * v + fy * z) * sn - vx) * e; vy += ((fy * v - fx * z) * sn - vy) * e; const w = Math.hypot(vx, vy);
      if (land) { const f = 1 - Math.exp(-dt * 4); S.x += (land[0] - S.x) * f; S.y += (land[1] - S.y) * f; vx = vy = 0; if (S.drone < .02) { [S.x, S.y] = land; land = null; } }
      else if (w > .02 && dt > 0) {
        if (vliegt) { S.x = klem(S.x + vx * dt, -1950, 1950); S.y = klem(S.y + vy * dt, 20, 2150); }
        else { // in stapjes van 10 cm langs muren schuiven; daarna alleen de snelheid houden die echt gelukt is
          const x0 = S.x, y0 = S.y, n = Math.ceil(w * dt / .1), straal = .34; let raak = false; for (let i = 0; i < n; i++) { const px = S.x + vx * dt / n, py = S.y + vy * dt / n;
            if (W.verkeer?.botsing?.lopend(px, py, vx, vy, straal)) { vx *= .34; vy *= .34; raak = true; break; }
            const q = W.stoot(px, py, straal, true); if (W.hoogte(q[0], q[1]) === null) { raak = true; break; } S.x = q[0]; S.y = q[1]; raak = raak || q[2]; }
          if (raak) { const f = 1 - Math.exp(-dt * 14); vx += ((S.x - x0) / dt - vx) * f; vy += ((S.y - y0) / dt - vy) * f; } stap += Math.hypot(S.x - x0, S.y - y0);
        }
      }
      // hoogte: grond volgen, springen, vliegen
      const gh = W.hoogte(S.x, S.y), grond = gh === null ? (S.h ?? 1) : gh; S.h = S.h === undefined ? grond : S.h + (grond - S.h) * (1 - Math.exp(-dt * (vliegt ? 3 : 14)));
      if (vz || sprong > 0) { vz -= 9.81 * dt; sprong += vz * dt; if (sprong <= 0) { sprong = 0; vz = 0; } }
      if (S.vlieg) { const op = T('Space') - T('KeyC') + pad.op + opKnop; if (op) { hoogDoel = klem(hoogDoel * Math.exp(op * dt * 1.1) + op * dt * 3, 6, 260); laatst = nu(); } const p = inPand(S.x, S.y), min = p ? p[3] - S.h + 2.5 : 0; S.drone += (Math.max(hoogDoel, min) - S.drone) * (1 - Math.exp(-dt * 2.6)); } else if (S.drone > 0) { S.drone -= Math.max(S.drone * 2.4, 1.2) * dt; if (S.drone < .02) S.drone = 0; }
      if (pDoel !== null) { S.p += (pDoel - S.p) * (1 - Math.exp(-dt * 2.6)); if (Math.abs(pDoel - S.p) < .01) pDoel = null; }
      // camera op ooghoogte; in een bocht en opzij hel je licht over
      const beeft = dt > 0 && !rustig && INST.wiebel && !vliegt && !sprong ? Math.min(1, w / 5) * .5 : 0, zijd = Math.sin(stap * 1.05) * .014 * beeft; kantel += ((INST.wiebel && !vliegt && !rustig ? klem(z * w * .006, -.035, .035) : 0) - kantel) * Math.min(1, dt * 5);
      cam.position.set(wx(S.x) + fy * zijd, S.h + (S.foto === 'laag' ? .52 : 1.66) + sprong + S.drone + Math.sin(stap * 2.1) * .02 * beeft, wz(S.y) + fx * zijd); cam.rotation.set(S.foto === 'laag' ? Math.min(1.54,S.p+.16) : S.p, S.k, -kantel);
      const dicht = S.drone > 4 ? Math.min(2, S.drone * .05) : .17, hoek = (S.foto === 'portret' ? 39 : cam.userData.basis) + (rustig || vliegt || !dt ? 0 : 4 * glad(2.4, 6, w)); if (Math.abs(cam.near - dicht) > .03 || Math.abs(cam.fov - hoek) > .05) { cam.near = dicht; cam.fov += (hoek - cam.fov) * (dt ? 1 - Math.exp(-dt * 6) : 1); cam.updateProjectionMatrix(); }
      if (SPEL) { SPEL.naLopen(dt, vx, vy, sprong); SPEL.vloei(dt); }
    }

    // ---------- fps-meter (#fps)
    const FM = /fps/.test(location.hash) ? $('fps') : null, fl = []; let ft = 0; if (FM) FM.hidden = false;
    const fpsMeter = dt => { if (!FM) return; fl.push(dt * 1000); if (fl.length > 120) fl.shift(); if ((ft -= dt) > 0) return; ft = .4; const s = [...fl].sort((a, b) => a - b), i = R.info; FM.textContent = `${Math.round(1000 * fl.length / fl.reduce((a, b) => a + b, 0))} fps  ergste ${s[s.length - 1].toFixed(0)} ms\n${(i.render.triangles / 1000).toFixed(0)}k driehoeken  ${i.render.calls} aanroepen\nstand ${stand} (${INST.kwaliteit})  x${schaal.toFixed(2)}  ${i.memory.textures} texturen\n${laden.klaar ? S.x.toFixed(1) + ', ' + S.y.toFixed(1) + '  k ' + S.k.toFixed(2) : 'laadt: ' + laden.wat}`; };

    // ---------- lus
    let oud = nu(), tl = 0, plaatsN = 0, bewaarT = 2; const stuk = new Set();
    function lus(t) {
      requestAnimationFrame(lus); const echt = Math.max(0, (t - oud) / 1000), dt = Math.min(.1, echt); oud = t; gamepad(dt);
      if ($('kaart').hidden) {
        beweeg(dt); zichtbaar(); W.overgang(dt); for (const f of W.opFrame) if (!stuk.has(f)) try { f(dt, S, cam); } catch (e) { stuk.add(f); console.error('opFrame', e); } // een kapotte module legt de wereld niet stil
        LICHT.teken(dt); keur(echt);
      }
      if ((tl -= dt) < 0) { tl = .12; tekenMini(); if (++plaatsN % 3 === 0) plaats(); }
      if ((bewaarT -= dt) < 0) { bewaarT = 2; try { sessionStorage.setItem('krabbendijke_noordweg', JSON.stringify({ x: S.x, y: S.y, k: S.k, p: S.p, u: LICHT.uur, drone: S.vlieg ? hoogDoel : 0 })); } catch { } }
      fpsMeter(echt);
      if (wachters.length) { schijf = t - laatst > 900 ? 10 : 4; kanaal.port2.postMessage(0); }
    }
    doek.addEventListener('webglcontextlost', e => { e.preventDefault(); zeg('Het beeld wordt hersteld'); }); doek.addEventListener('webglcontextrestored', () => { LICHT.hersteld?.(); opnieuw(); });

    if (SPEL) { meld('Speler en auto’s laden', 90); const n = scene.children.length; try { await SPEL.bouw(); } catch (e) { console.error('spel', e); SPEL = null; } if (!TEST) { alvast(scene.children.slice(n)); await shaders; await compileer([]); } merk('spel'); }
    spring(S.x, S.y); if (terug && terug.drone > 5) { S.vlieg = true; hoogDoel = S.drone = terug.drone; toonDrone(); }
    meld('Kaart en foto’s afronden', 92);
    await Promise.all(W.starttaken);
    W.starttaken.length = 0;
    tussendoor = null;
    beweeg(0); zichtbaar(); plaats(); tekenMini();
    if (!TEST) {
      // De eerste zichtbare omgeving scherp maken. Een ontbrekende fototegel
      // mag de speler niet vastzetten als de kaart met de basisfoto bruikbaar is.
      meld('Omgeving scherpstellen', 94);
      const beginFoto = nu(), grond = W.opFrame.slice(0, nGrond);
      do {
        for (const f of grond) f(.31, S, cam);
        const g = W.grondStand?.();
        if (!(g?.mist || g?.bezig || g?.klaar || self.FOTO?.stand().loopt)) break;
        if (nu() - beginFoto > 15000) { console.warn('Fotodetails ontbreken, gebruik basislaag'); break; }
        await slaap(12);
      } while (true);
    }
    merk('startomgeving');
    meld('Eerste beeld opbouwen', 97);
    await slaap(0);
    LICHT.opnieuw();
    LICHT.teken(0);
    merk('eerste beeld');
    self.claude?.hot?.snapshot?.(() => ({ x: S.x, y: S.y, k: S.k, p: S.p, u: LICHT.uur }));
    const WERELD = { SPEL, START, S, W, R, scene, cam, zetTijd, zetNat, spring, naarGebouw, plekVoor, zoekAdres, AD, geb, beweeg, plaats, inPand, tekenMini, LICHT, zichtbaar, laden, INST, drone, wijs, zetStand, get stand() { return stand; } };
    if (!TEST) {
      // Werk de eerste schaduwen, reflecties, vegetatie en het verkeer onder
      // het laadscherm bij. De speler zelf staat stil tot de onthulling.
      for (let i = 0; i < 4; i++) {
        for (const f of W.opFrame) {
          if (stuk.has(f)) continue;
          try { f(.016, S, cam); } catch (e) { stuk.add(f); console.error('opFrame', e); }
        }
        LICHT.teken(.016);
        if (i === 1) { meld('Laatste details', 99); await slaap(0); }
      }
    }
    laden.klaar = true; laden.wat = ''; merk('alles');
    meld('Klaar', 100);
    self.WERELD = WERELD;
    $('hud').hidden = false;
    $('laad').classList.add('weg');
    if (TEST) return;
    setTimeout(() => $('laad').remove(), 700);
    setTimeout(() => $('tip').hidden = true, 16000);
    loopt = true; laatst = oud = nu();
    requestAnimationFrame(lus); merk('lopen'); merk('begonnen');
  }

  let terug = self.claude?.hot?.data; if (!terug && !TEST) try { if (performance.getEntriesByType('navigation')[0]?.type === 'reload') { terug = JSON.parse(sessionStorage.getItem('krabbendijke_noordweg')); } } catch { } // vernieuwen = verder waar je was
  const start = d => begin(d || terug).catch(e => { console.error(e); meld('Laden lukt niet: ' + e.message + '. Vernieuw de pagina om het opnieuw te proberen.', 4); });
  self.claude?.hot?.ready ? self.claude.hot.ready(start) : start();
}
