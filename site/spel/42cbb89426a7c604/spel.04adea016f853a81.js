// SPEL 3/4: rondlopen met een poppetje en rijden in sportauto's. Modellen: spel_model.js, rijgedrag: spel_auto.js, haken: app.js (maakt SPEL aan, roept rijd() of naLopen() per beeld).
// Toetsen: E in- en uitstappen, V camera, G garage, spatie handrem, C achterom kijken, R rechtop zetten. Kaart (x oost, y noord) en wereld: X = x - 400, Z = 1150 - y.
'use strict';
// Parkeerterrein aan de Noordweg, tegenover De Krab. De twee rijen
// volgen de hoek van het parkeervlak. Elke neus wijst naar de vrije rijloper.
const DORPSPLEIN = (() => {
  const hoek = Math.atan2(3.98, 24.73), c = Math.cos(hoek), s = Math.sin(hoek);
  const vak = (id, rechts, n) => {
    const [x,y] = rechts ? [359.98,1157.11] : [349.76,1162.75];
    const d = (rechts ? 9.3 : 1.55) + n * 2.96, uit = rechts ? -1 : 1;
    return [id, x+s*d+uit*c*.52, y+c*d-uit*s*.52, -hoek-uit*Math.PI/2];
  };
  return {
    start: { x: 358.04, y: 1180.9, k: Math.PI-hoek, p: -.06 },
    plekken: [vak('revuelto',false,4), vak('gt3rs',true,3), vak('sf90',false,3),
      vak('mcf1',true,2), vak('lt600',false,2), vak('cayman',true,1),
      vak('rs6',false,1), vak('db11',true,0), vak('urus',false,0)]
  };
})();
// Bouw de volledige modellen parallel aan de kaart, vóór het eerste beeld.
function laadSpeelmodellen(PLEK, compact) {
  const beloofd = {};
  const haal = fetch('spel_autos.json').then(r => r.json()), mensP = SPEL_MODEL.mens('', { mobiel: compact }); haal.catch(() => { }); mensP.catch(() => { });
  const model = async id => beloofd[id] || (beloofd[id] = (async () => SPEL_MODEL.auto((await haal).find(g => g.id === id), '', { mobiel: compact }))());
  for (const [id] of PLEK) model(id).catch(() => { });

  // Slechts de stilstaande auto's krijgen het gecombineerde model. Op de
  // telefoon staan er twee en laden we geen extra bestand. De drempels zijn
  // in beeldpunten zodat inzoomen en rijden naar de auto hetzelfde werken.
  const parkP = compact ? Promise.resolve(null) : SPEL_MODEL.lees('spel_parkeer.bin')
    .then(b=>SPEL_MODEL.pakUit(b).delen)
    .catch(e=>{console.warn('Garage toont de volledige modellen',e.message);return null;});
  return { haal, mensP, model, parkP };
}
const MAAKSPEL = H => {
  const { W, R, scene, cam, S, toets, stick, pad, mobiel, rustig, INST, bewaar, LICHT, zeg, veilig, inPand, doek, TEST } = H, $ = id => document.getElementById(id), nu = () => performance.now();
  const klem = (v, a, b) => Math.min(b, Math.max(a, v)), glad = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, hv = a => Math.atan2(Math.sin(a), Math.cos(a)), GLIJ = (s, dt) => 1 - Math.exp(-dt * s), v3 = () => new THREE.Vector3(), LAAG = 1;
  let klaar = false, M = null, autos = [], IK = null, toestand = 'voet', wt = 0, GEG = []; // toestand: voet | in | auto | uit
  const spelhash = /spel/.test(location.hash); if (INST.derde === undefined) INST.derde = true; if (INST.afstand === undefined) INST.afstand = 3.4; if (INST.autocam === undefined) INST.autocam = 0;
  const derde = () => klaar && INST.derde && (!TEST || spelhash);

  // ---------- laden: alles tegelijk, achter het laadscherm. Op de telefoon eerst twee auto's, de rest zodra je hem in de garage kiest
  const PLEK = W.startvakken;
  const laag = g => g.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite) { o.layers.set(LAAG); if (mobiel) o.castShadow = false; } });
  const { haal, mensP, model, parkP } = H.modellen || laadSpeelmodellen(PLEK, W.mobiel);
  let parkD=null;
  function autoDetail() {
    if (!parkD) return;
    const z=cam.projectionMatrix.elements[5],h=Math.max(R.domElement.height,innerHeight);
    for(const q of autos){
      const p=q.park;
      if(!p)continue;
      const maat=Math.max(p.ver?20:25, q.G.L*(h*.5)*z/(p.ver?153:125));
      const ver=q!==zelf && !q.licht && cam.position.distanceToSquared(q.m.groep.position)>maat*maat;
      if(ver===p.ver)continue;
      p.ver=ver;p.wissels++;
      p.klein.visible=ver;p.vol.visible=!ver;
    }
  }
  // Bij stap 2 behandelt de rijmotor de beweegbare voertuigen zelf, vóór de vaste wereld.
  const OM = {
    begin: (A, dt) => W.verkeer?.botsing?.begin(A,dt),
    contact: (A, dt) => W.verkeer?.botsing?.perBand(A,dt),
    hoogte: (X, Z) => W.hoogte(X + 400, 1150 - Z), grond: (X, Z) => GRIP[W.ondergrond ? W.ondergrond(X + 400, 1150 - Z) : 1] || GRIP[1], stoot: (X, Z, r) => { const q = W.stoot(X + 400, 1150 - Z, r, W.verkeer?.botsing ? 2 : true); return [q[0] - 400, 1150 - q[1], q[2]]; } };
  const GRIP = [[.62, .06], [.97, .014], [1, .012], [.7, .05], [.58, .08]]; // gras, steen, asfalt, grind, aarde: [grip, rolweerstand]
  // Elke spelerauto blijft op de nabije kaart. Een rijdend model op de trager
  // ververste kaarten zou een los spoor van oude silhouetten in de straat achterlaten.
  // Lijf en hoofd van de bestuurder komen pas bij het instappen in de
  // groep van de auto. Koppel ze eenmalig. Ook bij wisselen van voertuig
  // beslist de actuele ouder, zodat de voetganger zijn schaduw behoudt.
  function schaduwSpeler(q, groep = q.m.groep) {
    groep.traverse(o => {
      if (!o.isMesh || !o.castShadow) return;
      let bewaard;
      o.onBeforeShadow = (renderer, object, oog, licht, geo) => {
        if (licht.userData.verreZon && (q ? zelf === q : zelf && groep.parent === zelf.m.lijf)) {
          bewaard = geo.drawRange.count;
          geo.drawRange.count = 0;
        }
      };
      o.onAfterShadow = (renderer, object, oog, licht, geo) => {
        if (bewaard !== undefined) { geo.drawRange.count = bewaard; bewaard = undefined; }
      };
    });
  }
  async function voegToe(id, x, y, k, kleur) { const m = await model(id), A = RIJMODEL(m.G, OM), q = { id, m, A, naam: m.G.naam, G: m.G, licht: false, camlus: 0 }; if (kleur) m.kleur(kleur); q.park = SPEL_MODEL.parkeerGereed(parkD?.[id], m); laag(m.groep); if (!mobiel) schaduwSpeler(q); scene.add(m.groep); autos.push(q); zetNeer(q, x, y, k); if (mobiel) q.vlek = vlek(m.G.L + .5, m.G.B + .5); return q; }
  const vrijeTest = q => { const A = q.A; A.zet(A.P[0], A.P[2], Math.atan2(-A.f[2], A.f[0])); };
  function zetNeer(q, x, y, k) { q.A.zet(x - 400, 1150 - y, k + Math.PI / 2); toonAuto(q, 0); }

  // ---------- auto's zijn ook een hindernis (voor het poppetje en voor elkaar)
  let zelf = null; const kaal = W.stoot; W.stoot = (x, y, r, doorGroen) => { const s = kaal(x, y, r, doorGroen); if (!autos.length) return s; let X = s[0] - 400, Z = 1150 - s[1], raak = s[2];
    for (const q of autos) { if (q === zelf || q.weg) continue; const { P, f, r: re } = q.A, dx = X - P[0], dz = Z - P[2]; if (dx * dx + dz * dz > 12) continue; const D = q.G.doos, mx = (D[0][0] + D[1][0]) / 2 - q.A.cx, a = dx * f[0] + dz * f[2] - mx, b = dx * re[0] + dz * re[2], hx = q.G.L / 2 - .1, hz = q.G.B / 2 - .06, ca = klem(a, -hx, hx), cb = klem(b, -hz, hz); let ex = a - ca, ez = b - cb, d = Math.hypot(ex, ez); if (d >= r) continue;
      if (d < 1e-4) { if (hz - Math.abs(b) < hx - Math.abs(a)) { ez = Math.sign(b) || 1; ex = 0; d = Math.abs(b) - hz; } else { ex = Math.sign(a) || 1; ez = 0; d = Math.abs(a) - hx; } } else { ex /= d; ez /= d; } const u = r - d; X += (f[0] * ex + re[0] * ez) * u; Z += (f[2] * ex + re[2] * ez) * u; raak = true; }
    return raak ? [X + 400, 1150 - Z, true] : s; };

  // ---------- auto tekenen
  const mt = new THREE.Matrix4(), va = v3(), vb = v3(), vc = v3(), vd = v3(), qa = new THREE.Quaternion();
  function toonAuto(q, dt) {
    const { A, m } = q, g = m.groep, h = A.zh; g.position.set(A.P[0] - A.f[0] * A.cx - A.u[0] * h, A.P[1] - A.f[1] * A.cx - A.u[1] * h, A.P[2] - A.f[2] * A.cx - A.u[2] * h); g.quaternion.set(...A.q);
    const e = dt ? GLIJ(9, dt) : 1; m.lijf.rotation.z += (klem(A.ax, -14, 12) * .0022 - m.lijf.rotation.z) * e; m.lijf.rotation.x += (klem(-A.ay, -14, 14) * .0032 - m.lijf.rotation.x) * e; // overhellen en duiken, iets sterker dan echt, dat voelt sneller
    m.stuur(A.stuur); A.W.forEach((w, i) => { const s = m.wielen[i]; s.spil.position.y = s.R + klem(w.d, -.08, .07); s.draai.rotation.z = -w.draai; }); m.lampen(q.licht, (A.rem > .1 || A.hand > .3) && zelf === q, A.bak < 0); if (q.vlek) { q.vlek.position.set(g.position.x, g.position.y + .03, g.position.z); q.vlek.quaternion.copy(g.quaternion); }
  }
  function vlek(l, b) { // telefoon: zachte schaduwvlek in plaats van een schaduw die elk beeld opnieuw getekend moet worden
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 32); r.addColorStop(0, '#000000c0'); r.addColorStop(.6, '#00000080'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    if (l > 2) for (const x of [15,49]) for (const y of [12,52]) {
      const druk = g.createRadialGradient(x,y,0,x,y,10);
      druk.addColorStop(0,'#000000b8'); druk.addColorStop(1,'#0000');
      g.fillStyle=druk; g.fillRect(x-10,y-10,20,20);
    }
    const p = new THREE.PlaneGeometry(l, b); p.rotateX(-Math.PI / 2); const o = new THREE.Mesh(p, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.layers.set(LAAG); o.renderOrder = 1; scene.add(o); return o; }

  // ---------- camera achter iets aan: niet door gevels, niet onder de grond
  const vrij = (px, py, pz, dx, dy, dz, max) => { let vorig = 0; for (let d = .3; d <= max + .29; d += .3) { const t = Math.min(d, max), X = px + dx * t, Y = py + dy * t, Z = pz + dz * t; for (const s of [0, .45, -.45]) { const r = inPand(X + dz * s + 400, 1150 - Z + dx * s); if (r && Y < r[3] + .15) return Math.max(.25, vorig - .3); } vorig = t; } return max; };
  const boven = p => { const h = W.hoogte(p.x + 400, 1150 - p.z); if (h !== null && p.y < h + .28) p.y = h + .28; };

  // ---------- poppetje te voet
  const P = { k: 0, fase: 0, tempo: 0, rust: 0, rustF: 0, afst: 3.4, lucht: 0, hel: 0, oogY: 0, inMens: 0 };
  function voetHouding(dt, v, sprong) {
    P.tempo += (v - P.tempo) * GLIJ(9, dt); const s = P.tempo, C = M.clips, l = []; let stapL; P.lucht += ((sprong > .06 ? 1 : 0) - P.lucht) * GLIJ(14, dt);
    if (s < .25) { P.rust += dt; l.push(['staan', nu() / 1000 / C.staan.duur, 1]); stapL = 1.4; } else P.rust = 0;
    if (s >= .25) { const g = glad(0, 1, s / 1.4), a = [['staan', 0, 1 - g], ['lopen', P.fase, g * (1 - glad(1.7, 2.9, s))], ['draf', P.fase, glad(1.7, 2.9, s) * (1 - glad(3.6, 5.2, s))], ['rennen', P.fase, glad(3.6, 5.2, s)]]; for (const q of a) if (q[2] > .01) l.push(q); let t = 0, n = 0; for (const [k, , w] of a.slice(1)) { t += C[k].v * C[k].duur * w; n += w; } stapL = t / Math.max(n, .01); }
    if (P.rust > 9 && s < .25) { P.rustF += dt / C.rondkijken.duur; const g = glad(0, .12, P.rustF) * (1 - glad(.88, 1, P.rustF)); l[0][2] = 1 - g; l.push(['rondkijken', Math.min(P.rustF, .999), g]); if (P.rustF >= 1) { P.rustF = 0; P.rust = 0; } }
    P.fase += s * dt / stapL; if (P.fase > 1) P.fase -= 1; { const half = P.fase * 2 | 0; if (half !== P.voetH) { P.voetH = half; if (s > .5 && P.lucht < .4) W.voetstap?.(s); } } /* voetzet: mod_geluid.js */ if (P.lucht > .02) { for (const q of l) q[2] *= 1 - P.lucht; l.push(['rennen', .32, P.lucht]); } M.houding(l);
  }
  // na elke stap van app.js te voet: poppetje neerzetten en de camera erachter
  function naLopen(dt, vx, vy, sprong) {
    if (!klaar) return;
    // De camera vliegt zelfstandig. Laat de loopcyclus pas op de grond weer toe.
    if (S.vlieg || S.drone > 0 || S.foto) {
      M.groep.visible = false;
      if (mensVlek) mensVlek.visible = false;
      P.tempo = P.fase = P.voetH = P.lucht = P.hel = P.oogY = 0;
      P.afst = .3;
      if (bijAuto) dichtbij();
      return;
    }
    const ziet = derde(), sp = Math.hypot(vx, vy);
    M.groep.visible = ziet; if (mensVlek) mensVlek.visible = ziet;
    if (sp > .35) { const d = hv(Math.atan2(-vx, vy) - P.k), s = GLIJ(11, dt); P.k += d * s; P.hel += (klem(-d * sp * .05, -.16, .16) - P.hel) * GLIJ(7, dt); } else P.hel += -P.hel * GLIJ(7, dt);
    M.groep.position.set(S.x - 400, S.h + sprong, 1150 - S.y); M.groep.rotation.set(0, P.k + Math.PI / 2, 0); M.wortel.rotation.x = P.hel; if (mensVlek) mensVlek.position.set(S.x - 400, S.h + .03, 1150 - S.y); if (M.groep.visible) voetHouding(dt || .016, sp, sprong);
    if (!ziet) { P.afst = .3; dichtbij(); return; }
    const p = klem(S.p - .1, -1.35, .9), cp = Math.cos(p), dx = Math.sin(S.k) * cp, dy = -Math.sin(p), dz = Math.cos(S.k) * cp, sch = .42 * glad(.8, 3, P.afst), rx = Math.cos(S.k), rz = -Math.sin(S.k), py = S.h + 1.52 + sprong * .7; P.oogY = dt && Math.abs(py - P.oogY) < 1.5 ? P.oogY + (py - P.oogY) * GLIJ(16, dt) : py;
    const X = S.x - 400 + rx * sch, Z = 1150 - S.y + rz * sch, wil = INST.afstand, kan = Math.min(wil, vrij(X, P.oogY, Z, dx, dy, dz, wil)); P.afst += (kan - P.afst) * (kan < P.afst ? GLIJ(24, dt || 1) : GLIJ(4, dt || 1)); if (!dt) P.afst = kan;
    cam.position.set(X + dx * P.afst, P.oogY + dy * P.afst + .12, Z + dz * P.afst); boven(cam.position); cam.rotation.x = p; M.groep.visible = P.afst > .75; dichtbij();
  }
  let mensVlek = null;

  // ---------- instappen en uitstappen
  let bijAuto = null; const deur = (q, kant = -1, uit = .5) => { const { P: p, f, r } = q.A, a = (q.G.rijder[0] || 0) + .1 - q.A.cx, b = kant * (q.G.B / 2 + uit); return [p[0] + f[0] * a + r[0] * b + 400, 1150 - (p[2] + f[2] * a + r[2] * b)]; };
  function dichtbij() { let b = null, bd = 1.9; if (!S.vlieg && !S.drone) for (const q of autos) { if (q.weg) continue; const { P: p, f, r } = q.A, dx = S.x - 400 - p[0], dz = 1150 - S.y - p[2], d = Math.hypot(Math.max(0, Math.abs(dx * f[0] + dz * f[2]) - q.G.L / 2), Math.max(0, Math.abs(dx * r[0] + dz * r[2]) - q.G.B / 2)); if (d < bd) { bd = d; b = q; } } if (b !== bijAuto) { bijAuto = b; const k = $('instap'); k.hidden = !b; if (b) { $('instapnaam').textContent = b.naam; } } }
  const B = { k: 0, p: -.12, mk: 0, mp: 0, laatst: 0, sk: 0, sp: 0, afst: 6, van: null, vq: null, t: 1, fov: 0, schud: 0 };
  const vanaf = () => { B.van = cam.position.clone(); B.vq = cam.quaternion.clone(); B.t = 0; };
  function stapIn(q = bijAuto) { if (!q || toestand !== 'voet' || !klaar || S.vlieg || S.drone) return; zelf = q; toestand = 'in'; wt = 0; P.van = [S.x, S.y]; const l = deur(q, -1), r = deur(q, 1); P.kant = Math.hypot(l[0] - S.x, l[1] - S.y) < Math.hypot(r[0] - S.x, r[1] - S.y) + 1.5 ? -1 : 1; P.naar = deur(q, P.kant, .42); P.duur = klem(Math.hypot(P.naar[0] - S.x, P.naar[1] - S.y) / 4.2, .15, 1.1); vanaf(); B.t = 1; $('instap').hidden = true; bijAuto = null; H.wegTip(); geluidAan(); }
  function zitten(q) { // poppetje op de bestuurdersstoel: achterover, handen aan het stuur, voeten op de pedalen
    const [x, y, oog] = q.G.rijder, z = Math.min(oog, q.G.doos[1][1] - .3) /* kruin onder het dak */, m = q.m; m.lijf.add(M.groep); M.groep.position.set(x + .19, z - .665, -y); M.groep.rotation.set(0, 0, .38); M.wortel.rotation.x = 0; M.wortel.position.set(0, 0, 0); M.groep.visible = true; if (mensVlek) mensVlek.visible = false; M.houding([['zitten', 0, 1]]); M.bot[0].position.set(0, 0, 0); q.hoofdhoogte = z; }
  const ST = { m: v3(), as: v3(), op: v3(), zij: v3(), d: v3(), k: v3() };
  function handen(q) { const st = q.m.stuurgroep; if (!st) return; M.houding([['zitten', 0, 1]]); M.bot[0].position.set(0, 0, 0); M.groep.updateWorldMatrix(true, true); const g = q.m.lijf; ST.as.copy(st.userData.as); ST.zij.set(0, 0, 1); ST.op.crossVectors(ST.zij, ST.as).normalize(); if (ST.op.y < 0) ST.op.negate(); const h = klem(-q.A.stuur * 3.2, -1.5, 1.5), r = q.m.stuurR || .165;
    for (const [L, k] of [['L', -1], ['R', 1]]) { const c = Math.cos(h) * k, s = -Math.sin(h) * k; ST.d.copy(st.position).addScaledVector(ST.zij, c * r).addScaledVector(ST.op, s * r + .02).addScaledVector(ST.as, 0); ST.d.x -= .07; g.localToWorld(ST.d); ST.k.set(-.3, -1, k * .8).transformDirection(g.matrixWorld); M.reik(L + ' UpperArm', L + ' Forearm', L + ' Hand', ST.d, ST.k);
      ST.d.set(M.groep.position.x + .84, M.groep.position.y - .06, M.groep.position.z + k * .1); g.localToWorld(ST.d); ST.k.set(.3, 1, k * .15).transformDirection(g.matrixWorld); M.reik(L + ' Thigh', L + ' Calf', L + ' Foot', ST.d, ST.k); } }
  function stapUit() { const q = zelf; if (toestand !== 'auto') return; if (Math.hypot(q.A.v[0], q.A.v[2]) > 3) { zeg('Eerst afremmen, dan kun je uitstappen'); return; }
    let plek = null; for (const k of [-1, 1]) { const d = deur(q, k, .55), s = kaal(d[0], d[1], .36); if (!s[2] && !inPand(d[0], d[1]) && W.hoogte(d[0], d[1]) !== null) { plek = d; P.kant = k; break; } } if (!plek) plek = veilig(...deur(q, -1, .7)); toestand = 'voet'; q.A.v = [0, 0, 0]; q.A.o = [0, 0, 0]; q.licht = false; scene.add(M.groep); M.groep.scale.set(1, 1, 1); M.wortel.rotation.set(0, 0, 0); M.net.hoofd.visible = true; [S.x, S.y] = plek; S.h = undefined; const k = Math.atan2(-q.A.f[0], -q.A.f[2]); P.k = k + P.kant * -Math.PI / 2; S.k = k; S.p = .02; P.tempo = 0; vanaf(); zelf = null; toonAuto(q, 0); geluidUit(); $('snel').hidden = true; $('pedalen').hidden = true; document.body.classList.remove('rijdt'); LICHT.snel = false; LICHT.vaart = 0; LICHT.opnieuw(); H.stil(); }

  // ---------- rijden: vervangt beweeg() van app.js
  function rijd(dt) {
    const T = c => toets.has(c) ? 1 : 0, q = zelf, A = q.A;
    if (toestand === 'in') { wt += dt; const t = klem(wt / P.duur, 0, 1), sx = P.van[0] + (P.naar[0] - P.van[0]) * t, sy = P.van[1] + (P.naar[1] - P.van[1]) * t, loopt = t < 1, k = Math.atan2(-(P.naar[0] - P.van[0]), P.naar[1] - P.van[1]), kd = Math.atan2(-A.f[0], -A.f[2]) + P.kant * Math.PI / 2; S.x = sx; S.y = sy; S.h = W.hoogte(sx, sy) ?? S.h; P.k += hv((loopt && P.duur > .3 ? k : kd) - P.k) * GLIJ(12, dt);
      M.groep.position.set(sx - 400, S.h, 1150 - sy); M.groep.rotation.set(0, P.k + Math.PI / 2, 0); if (loopt) voetHouding(dt, 4.2, 0); else M.houding([['deur', .18 + (wt - P.duur) * .3, 1]]); M.groep.visible = derde();
      if (wt > P.duur + .5) { toestand = 'auto'; zitten(q); B.k = Math.atan2(-A.f[0], -A.f[2]); B.mk = B.mp = 0; B.sk = S.k; B.sp = S.p; vanaf(); q.licht = donker(); $('snel').hidden = false; $('pedalen').hidden = !mobiel; document.body.classList.add('rijdt'); LICHT.snel = true; LICHT.opnieuw(); if (!INST.rijtip) { INST.rijtip = 1; bewaar(); } zeg(mobiel ? 'Links sturen, rechts gas en rem' : 'W gas, S rem, A en D sturen, spatie handrem, E uitstappen'); } return; }
    // bediening: toetsen, stuurknuppel links op de telefoon, gamepad
    const gas = Math.max(T('KeyW'), T('ArrowUp'), pad.gas || 0, knop.gas), rem = Math.max(T('KeyS'), T('ArrowDown'), pad.rem || 0, knop.rem), an = klem(stick.x * 1.15 + (pad.z || 0), -1, 1), st = klem(T('KeyD') + T('ArrowRight') - T('KeyA') - T('ArrowLeft') + Math.sign(an) * Math.abs(an) ** 1.4, -1, 1), hand = Math.max(T('Space'), pad.hand || 0, knop.hand);
    if (dt > 0) { A.stap(dt, A.knoppen(gas, rem, st, hand, false)); q.om = A.u[1] < .35 && Math.hypot(...A.v) < 2 ? (q.om || 0) + dt : 0; if (q.om > 1.2) recht(); }
    toonAuto(q, dt); W.hoorAuto?.(q) /* banden per ondergrond: mod_geluid.js */; S.x = A.P[0] + 400; S.y = 1150 - A.P[2]; S.h = A.P[1] - A.zh; S.drone = 0; S.vlieg = false; const v = Math.hypot(A.v[0], A.v[2]); LICHT.vaart = v; if (dt > 0) { sporen(q, dt); geluid(q, dt, gas); if (A.klap > 1.2) { if (!A.zachteKlap) klapGeluid(A.klap); B.schud = Math.min(1, B.schud + A.klap * .06); } } if (M.groep.visible) handen(q); camera(q, dt, v, T('KeyC')); hud(q);
  }
  const recht = () => { const q = zelf; if (!q) return; const [x, y] = veilig(S.x, S.y), k = Math.atan2(-q.A.f[0], -q.A.f[2]); zetNeer(q, x, y, k); };
  const donker = () => LICHT.uur < 6.6 || LICHT.uur > 20.6;
  const CAM = [['ver', 6.1, 1.5], ['dichtbij', 4.5, 1.12], ['motorkap'], ['stuur']];
  function camera(q, dt, v, achterom) {
    const A = q.A, c = CAM[INST.autocam % CAM.length], kop = Math.atan2(-A.f[0], -A.f[2]); // muis of rechterduim: rondkijken, na anderhalve tel weer achter de auto
    LICHT.rijauto = !rustig && INST.vaag !== false && c.length>1 && toestand==='auto' && B.t>=1 && v>6 ? q : null;
    const mk = hv(S.k - B.sk), mp = S.p - B.sp; if (Math.abs(mk) + Math.abs(mp) > 1e-5) { B.mk = hv(B.mk + mk); B.mp = klem(B.mp + mp, -1.1, .75); B.laatst = nu(); } if (nu() - B.laatst > 1500 && v > 1.5) { const e = GLIJ(2.6, dt); B.mk -= B.mk * e; B.mp -= B.mp * e; }
    B.schud *= Math.exp(-dt * 5); const tril = rustig ? 0 : (.0016 * glad(35, 90, v) + B.schud * .02), tx = (Math.random() - .5) * tril, ty = (Math.random() - .5) * tril; let fov = cam.userData.basis;
    if (c.length > 1) { const riW = v > 2.5 && A.snelheid > -1 ? Math.atan2(-A.v[0], -A.v[2]) : kop, wil = kop + hv(riW - kop) * .5 + (A.snelheid < -2.5 && A.bak < 0 ? 0 : 0); B.k += hv(wil - B.k) * GLIJ(5.2 + v * .05, dt); if (!dt) B.k = wil;
      const k = B.k + B.mk + (achterom ? Math.PI : 0), p = klem(-.115 + B.mp, -1.2, .5), cp = Math.cos(p); B.afst += (c[1] + v * .012 + klem(A.ax, -10, 10) * .055 - B.afst) * GLIJ(4, dt || 1); const px = A.P[0], py = A.P[1] - A.zh + c[2], pz = A.P[2], dx = Math.sin(k) * cp, dy = -Math.sin(p), dz = Math.cos(k) * cp, d = vrij(px, py, pz, dx, dy, dz, B.afst); if (d < B.afst - .05) B.vrij = B.vrij === undefined ? d : Math.min(B.vrij, d); B.vrij = B.vrij === undefined ? d : B.vrij + (d - B.vrij) * (d < B.vrij ? 1 : GLIJ(3.5, dt)); const l = Math.min(d, B.vrij);
      cam.position.set(px + dx * l, py + dy * l, pz + dz * l); boven(cam.position); cam.rotation.set(p + ty, k + tx, 0); fov += 17 * glad(12, 85, v); M.groep.visible = true; M.net.hoofd.visible = true; q.m.lijf.visible = true; S.k = k; }
    else { const kap = c[0] === 'motorkap', r = q.G.rijder; va.set(...(kap ? q.G.kap || [q.A.G.wielen[0].x - .45, q.G.doos[1][1] * .8 + .08, 0] : [r[0] + (q.G.oog || .05), r[2] + .02, -r[1]])); q.m.lijf.updateWorldMatrix(true, false); q.m.lijf.localToWorld(va); cam.position.copy(va); M.net.hoofd.visible = kap; M.groep.visible = !kap; qa.setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)); q.m.groep.getWorldQuaternion(cam.quaternion); cam.quaternion.multiply(qa); qa.setFromEuler(new THREE.Euler(klem((kap ? -.02 : -.05) + B.mp, -1, .7) + ty, B.mk + (achterom ? Math.PI : 0) + tx - A.stuur * .12 * glad(3, 12, v), 0, 'YXZ')); cam.quaternion.multiply(qa); fov += (kap ? 4 : 2) + 13 * glad(12, 85, v); S.k = kop + B.mk; }
    B.sk = S.k; B.sp = S.p; if (B.t < 1) { B.t = Math.min(1, B.t + dt / .75); const e = glad(0, 1, B.t); cam.position.lerpVectors(B.van, vb.copy(cam.position), e); qa.copy(cam.quaternion); cam.quaternion.copy(B.vq).slerp(qa, e); }
    const dicht = c[0] === 'stuur' ? .06 : .17; if (Math.abs(cam.fov - fov) > .03 || cam.near !== dicht) { cam.near = dicht; cam.fov += (fov - cam.fov) * (dt ? GLIJ(5, dt) : 1); cam.updateProjectionMatrix(); }
  }
  // na het uitstappen de camera zacht laten overvloeien
  const vloei = dt => { if (B.t >= 1 || toestand !== 'voet' || !B.van) return; B.t = Math.min(1, B.t + dt / .6); const e = glad(0, 1, B.t); vb.copy(cam.position); cam.position.lerpVectors(B.van, vb, e); qa.setFromEuler(cam.rotation); vd.set(0, 0, 0); cam.quaternion.copy(B.vq).slerp(qa, e); };

  // ---------- snelheidsmeter: blauw bord met witte cijfers, toerenboog eromheen
  let hv_ = '', hb_ = ''; const TB = mobiel ? null : $('toeren').getContext('2d'); let hudT = 0;
  function hud(q) { const A = q.A, k = String(Math.round(Math.abs(A.snelheid) * 3.6)), b = A.bak < 0 ? 'R' : Math.abs(A.snelheid) < .4 && A.gas < .05 ? 'N' : String(A.bak); if (k !== hv_) $('kmu').textContent = hv_ = k; if (b !== hb_) $('bak').textContent = hb_ = b; if (!TB || ++hudT % 2) return;
    const c = TB, w = 168, t = klem(A.toeren / A.G.toeren, 0, 1.02), a0 = Math.PI * .8, a1 = Math.PI * 2.2; c.clearRect(0, 0, w * 2, w * 2); c.lineCap = 'butt'; c.lineWidth = 17; c.strokeStyle = '#ffffff38'; c.beginPath(); c.arc(w, w, 148, a0, a1); c.stroke(); c.strokeStyle = '#ff5a3c80'; c.beginPath(); c.arc(w, w, 148, a0 + (a1 - a0) * .9, a1); c.stroke(); c.strokeStyle = t > .9 ? '#ff6a45' : '#fff'; c.beginPath(); c.arc(w, w, 148, a0, a0 + (a1 - a0) * Math.min(1, t)); c.stroke(); }

  // ---------- bandensporen en rook
  const NS = mobiel ? 260 : 900, spG = new THREE.BufferGeometry(), spP = new Float32Array(NS * 12), spC = new Float32Array(NS * 16), spI = new Uint16Array(NS * 6); for (let i = 0; i < NS; i++) spI.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6); spG.setAttribute('position', new THREE.BufferAttribute(spP, 3).setUsage(THREE.DynamicDrawUsage)); spG.setAttribute('color', new THREE.BufferAttribute(spC, 4).setUsage(THREE.DynamicDrawUsage)); spG.setIndex(new THREE.BufferAttribute(spI, 1));
  const spoor = new THREE.Mesh(spG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })); spoor.frustumCulled = false; spoor.renderOrder = 1; spoor.layers.set(LAAG); spoor.name = 'bandenspoor'; let spN = 0, spLeeg = true; spoor.visible = false;
  const rookT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 4 + i * 1.25, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = 26 - i * .4, f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, '#ffffff30'); f.addColorStop(1, '#ffffff00'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const ROOK = Array.from({ length: mobiel ? 14 : 40 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rookT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.layers.set(LAAG); s.renderOrder = 5; return s; }); let rookN = 0;
  function sporen(q, dt) {
    const A = q.A; let nieuw = false; A.W.forEach((w, i) => { const hard = w.grond[0] > .9, g = w.hg, sterk = g === null || w.los ? 0 : hard ? glad(1.15, 2.6, w.sig) * glad(1.5, 5, w.vs) : glad(3, 9, w.vs) * .3; if (sterk > .05) {
        const br = q.G.wielen[i < 2 ? 0 : 1].b * .42, rx = A.r[0] * br, rz = A.r[2] * br, y = g + .012, L = w.sp; if (L && Math.hypot(w.kX - L[0], w.kZ - L[1]) > .12) { const o = spN % NS * 12, c = spN % NS * 16; spP.set([L[0] - L[2], L[4], L[1] - L[3], L[0] + L[2], L[4], L[1] + L[3], w.kX - rx, y, w.kZ - rz, w.kX + rx, y, w.kZ + rz], o); const t = hard ? .02 : .1, k = [t, t * .85, t * .7]; spC.set([...k, L[5] * .62, ...k, L[5] * .62, ...k, sterk * .62, ...k, sterk * .62], c); spN++; nieuw = true; w.sp = [w.kX, w.kZ, rx, rz, y, sterk]; } else if (!L) w.sp = [w.kX, w.kZ, rx, rz, y, 0];
        w.rook = (w.rook || 0) + dt * sterk * (hard ? 26 : 7); if (w.rook > 1 && g !== null) { w.rook = 0; const s = ROOK[rookN++ % ROOK.length], l = klem(U_licht(), .06, 1); s.visible = true; s.position.set(w.kX, g + .2, w.kZ); s.userData = { t: 0, d: hard ? 1.5 : 1.1, a: sterk * (hard ? .5 : .55), v: [A.v[0] * .25 + (Math.random() - .5), .5 + Math.random() * .5, A.v[2] * .25 + (Math.random() - .5)] }; s.material.rotation = Math.random() * 6; s.material.color.setRGB(...(hard ? [.86 * l, .87 * l, .9 * l] : [.5 * l, .42 * l, .32 * l])); }
      } else w.sp = null; });
    if (nieuw) { spG.attributes.position.needsUpdate = spG.attributes.color.needsUpdate = true; if (spLeeg) { spLeeg = false; spoor.visible = true; } }
  }
  const U_licht = () => { const h = LICHT.uur; return .06 + .94 * glad(5.6, 8, h) * (1 - glad(19.8, 22, h)); };
  const rookStap = dt => { for (const s of ROOK) if (s.visible) { const u = s.userData; u.t += dt / u.d; if (u.t >= 1) { s.visible = false; continue; } const k = Math.exp(-dt * 1.6); u.v[0] *= k; u.v[2] *= k; s.position.x += u.v[0] * dt; s.position.y += u.v[1] * dt; s.position.z += u.v[2] * dt; const m = .5 + u.t * 2.6; s.scale.set(m, m, 1); s.material.opacity = u.a * glad(0, .12, u.t) * (1 - u.t) ** 1.4; } };

  // ---------- geluid: motor live gemaakt op toerental en belasting (spel_klank.js), banden, wind, weg, klappen
  let C = null, uit = null, G = {}, BUF = {}, laadt = null, beeldG = 0; const laadG = async (n, pad) => { if (!BUF[n]) BUF[n] = fetch(pad).then(r => r.arrayBuffer()).then(b => C.decodeAudioData(b)).catch(() => null); return BUF[n]; };
  const lus = (b, v = 0) => { if (!b) return null; const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.loop = true; g.gain.value = v; s.connect(g); s.start(); return { s, g }; };
  async function geluidAan() { // laadt = voor welke auto het geluid nu wordt gehaald (na een fout blijft hij staan: niet elk beeld opnieuw)
    const q = zelf; if (!INST.geluid || !q || laadt === q) return; laadt = q; try { if (!C) { C = new (self.AudioContext || self.webkitAudioContext)(); uit = C.createGain(); const k = C.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 6; uit.connect(k); k.connect(C.destination); self.__meet = C.createAnalyser(); k.connect(self.__meet); document.addEventListener('visibilitychange', () => document.hidden ? C.suspend() : C.resume()); } await C.resume(); uit.gain.setTargetAtTime(.0001, C.currentTime, .01);
      const soort = SPEL_KLANK.soort(q.id), [kleur, sk, we] = await Promise.all([laadG('klank_' + soort, `spel_motor_klank_${soort}.wav`), laadG('slip', 'spel_slip.wav'), laadG('weg', 'spel_weg.wav')]); for (const n of [q.G.startgeluid, q.G.losgeluid]) if (n) await laadG(n, n); for (let i = 1; i < 4; i++) laadG('klap' + i, `spel_klap${i}.wav`); laadG('bak', 'spel_bak.wav'); if (laadt === q && zelf !== q) laadt = null; if (zelf !== q) return; laadt = null; stopG(); if (!G.wit) { const n = C.sampleRate * 2, b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l; } G.wit = b; }
      G.motor = SPEL_KLANK.maak(C, uit, q.id, kleur);
      if (q.G.startgeluid) eenmaal(q.G.startgeluid, .7); /* de V12 slaat aan */ G.sl = lus(sk); G.sl && G.sl.g.connect(uit); G.we = lus(we); G.we && G.we.g.connect(uit); const wf = C.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 600; wf.Q.value = .4; wf.connect(uit); G.wi = lus(G.wit); G.wi.g.connect(wf); G.wf = wf; uit.gain.setTargetAtTime(.8, C.currentTime, .12); } catch (e) { console.warn('motorgeluid', e); setTimeout(() => { if (laadt === q) laadt = null; }, 5000); }
  }
  const stopG = () => { for (const k of ['sl', 'we', 'wi']) if (G[k]) { try { G[k].s.stop(); } catch { } G[k] = null; } G.motor?.stop(); G.motor = null; }, geluidUit = () => { if (C && uit) { uit.gain.setTargetAtTime(0, C.currentTime, .12); setTimeout(() => { if (!zelf) stopG(); }, 500); } };
  // staat het beeld stil onder het rijden (kaart open), dan blijven motor en piepende banden niet doorgaan
  setInterval(() => { if (uit && zelf && toestand === 'auto' && nu() - beeldG > 400) uit.gain.setTargetAtTime(0, C.currentTime, .08); }, 200);
  let bakV = 1, trekV = 0, gasWas = 0; function geluid(q, dt, gas) { beeldG = nu(); if (!INST.geluid || document.hidden) { uit?.gain.setTargetAtTime(0, C.currentTime, .05); return; }
    if (!G.wi) { geluidAan(); return; } /* geluidsknop pas onder het rijden aangezet, of de opnamen zijn er nog niet */ uit.gain.setTargetAtTime(.8, C.currentTime, .1); const A = q.A, t = C.currentTime, zet = (p, v, s = .03) => p.setTargetAtTime(v, t, s), r = A.toeren / A.G.toeren; trekV += ((A.wissel > 0 || A.begrensd ? .15 : A.gas) - trekV) * GLIJ(14, dt);
    G.motor?.zet(A.toeren, r, trekV, t); if (q.G.losgeluid) { if (gasWas > .6 && trekV < .35) { gasWas = 0; if (A.toeren > 3000) eenmaal(q.G.losgeluid, .35 + .45 * r, .9 + .3 * r); } else if (trekV > .6) gasWas = trekV; } let sl = 0; for (const w of A.W) if (w.grond[0] > .9) sl = Math.max(sl, glad(1.05, 2.4, w.sig) * glad(1.5, 7, w.vs)); const v = Math.hypot(A.v[0], A.v[2]);
    if (G.sl) { zet(G.sl.g.gain, sl * .5, .05); zet(G.sl.s.playbackRate, .85 + .25 * glad(5, 30, v), .1); } if (G.we) { zet(G.we.g.gain, .16 * glad(2, 40, v) * (W.geluid?.wegDeel ?? 1), .1); zet(G.we.s.playbackRate, .6 + v * .012, .1); } zet(G.wi.g.gain, .42 * glad(14, 80, v), .1); zet(G.wf.frequency, 350 + v * 11, .1); if (A.bak !== bakV) { bakV = A.bak; eenmaal('bak', .22); } }
  async function eenmaal(n, v, toon = 1) { if (!C || !BUF[n] || !INST.geluid) return; const b = await BUF[n]; if (!b) return; const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.playbackRate.value = toon; g.gain.value = v; s.connect(g); g.connect(uit); s.start(); }
  let klapT = 0; const klapGeluid = k => { if (nu() - klapT < 180) return; klapT = nu(); eenmaal('klap' + (1 + Math.floor(Math.random() * 3)), klem(k / 14, .12, 1), .9 + Math.random() * .2); if (mobiel && navigator.vibrate) try { navigator.vibrate(Math.min(120, k * 9)); } catch { } };

  // ---------- garage: auto en kleur kiezen, hier neerzetten
  let keuze = null; function garage() { const l = $('autolijst'); l.textContent = ''; if (!keuze) keuze = (zelf || bijAuto || autos[0]).id; for (const g of GEG) { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), pk = Math.round(Math.max(...g.koppel.filter(k => k[0] <= g.toeren).map(([r, t]) => r * t / 9549)) * 1.36); n.textContent = g.naam; s.textContent = `${pk} pk, ${Math.round(g.massa)} kg`; b.append(n, s); b.setAttribute('aria-pressed', g.id === keuze); b.onclick = () => { keuze = g.id; garage(); }; l.append(b); }
    const g = GEG.find(q => q.id === keuze), kl = $('autokleur'), er = autos.find(q => q.id === keuze); kl.textContent = '';
    for (const k of g.kleuren) {
      const b = document.createElement('button'); b.style.background = k;
      b.setAttribute('aria-label', 'Kleur ' + k); b.setAttribute('aria-pressed', (er ? er.m.lak : INST['lak_' + g.id] || g.kleuren[0]) === k); b.onclick = () => { INST['lak_' + g.id] = k; bewaar(); if (er) er.m.kleur(k); garage(); }; kl.append(b); } }
  const straatK = (x, y) => { let b = [1e9, 0]; for (const w of W.weg) if (w.naam !== 'Fietspad') for (let i = 1; i < w.p.length; i++) { const [ax, ay] = w.p[i - 1], [bx, by] = w.p[i], ux = bx - ax, uy = by - ay, t = klem(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1), 0, 1), d = Math.hypot(ax + ux * t - x, ay + uy * t - y); if (d < b[0]) b = [d, Math.atan2(-ux, uy), ax + ux * t, ay + uy * t]; } return b; };
  const past = (q, x, y, k, ruim = .62) => { const f = [-Math.sin(k), Math.cos(k)], r = [Math.cos(k), Math.sin(k)], m = zelf; zelf = q; let ok = !inPand(x, y); for (const a of [-1, -.5, 0, .5, 1]) for (const b of [-1, 0, 1]) { if (!ok) break; const px = x + f[0] * a * (q.G.L / 2 - .3) + r[0] * b * (q.G.B / 2 - .3), py = y + f[1] * a * (q.G.L / 2 - .3) + r[1] * b * (q.G.B / 2 - .3); if (W.stoot(px, py, ruim * .8)[2] || W.hoogte(px, py) === null) ok = false; } zelf = m; return ok; };
  const plekBij = (q, x, y, vooruit = 0) => { const [d, k, sx, sy] = straatK(x, y), basis = [x - Math.sin(S.k) * vooruit, y + Math.cos(S.k) * vooruit], best = [1e9], h0 = W.hoogte(x, y) ?? 0; const hoek = Math.cos(hv(k - S.k)) < 0 ? k + Math.PI : k; for (let r = 0; r < 26; r += 1.1) for (let i = 0; i < Math.max(1, r * 5 | 0); i++) { const a = i / Math.max(1, r * 5 | 0) * Math.PI * 2, px = basis[0] + Math.cos(a) * r, py = basis[1] + Math.sin(a) * r; if (vooruit && Math.hypot(px - x, py - y) < 2.4 || Math.abs((W.hoogte(px, py) ?? -9) - h0) > .7) continue; const s = r + Math.min(9, Math.max(0, straatK(px, py)[0] - 2.5) * 1.5); if (s < best[0] && past(q, px, py, hoek)) { best[0] = s; best[1] = px; best[2] = py; best[3] = hoek; } } return best.length > 1 ? best.slice(1) : null; };
  async function neerzetten() { H.sluit(); let q = autos.find(a => a.id === keuze); if (!q) { zeg('Auto wordt gehaald'); q = await voegToe(keuze, S.x, S.y, S.k, INST['lak_' + keuze]); q.weg = true; H.warm && H.warm(q.m.groep); }
    if (toestand === 'auto') { if (q === zelf) return; const o = zelf, k = Math.atan2(-o.A.f[0], -o.A.f[2]), p = [S.x, S.y]; o.weg = true; q.weg = false; zetNeer(q, p[0], p[1], k); zelf = q; LICHT.opnieuw(); const n = plekBij(o, p[0], p[1], -6); o.weg = false; if (n) zetNeer(o, ...n); o.licht = false; toonAuto(o, 0); zitten(q); q.licht = donker(); geluidAan(); return; }
    q.weg = true; const p = plekBij(q, S.x, S.y, 5); q.weg = false; if (!p) { zeg('Hier is geen plek voor een auto'); return; } zetNeer(q, ...p); zeg(`${q.naam} staat klaar` + (mobiel ? '' : ', loop erheen en druk op E')); }

  // ---------- telefoonknoppen
  const knop = { gas: 0, rem: 0, hand: 0 }; for (const [i, n] of [['kgas', 'gas'], ['krem', 'rem'], ['khand', 'hand']]) { const b = $(i); b.onpointerdown = e => { e.preventDefault(); knop[n] = 1; try { b.setPointerCapture(e.pointerId); } catch { } }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { knop[n] = 0; }; b.oncontextmenu = e => e.preventDefault(); } $('kuit').onclick = () => stapUit(); $('instap').onclick = () => { $('instap').blur(); stapIn(); }; $('neerzetten').onclick = () => neerzetten(); $('kcam').onclick = () => { wisselCam(); };
  const wisselCam = () => { if (zelf) { INST.autocam = (INST.autocam + 1) % CAM.length; B.vrij = undefined; zeg({ ver: 'Camera achter de auto', dichtbij: 'Camera dichtbij', motorkap: 'Camera op de motorkap', stuur: 'Achter het stuur' }[CAM[INST.autocam][0]]); } else { INST.derde = !INST.derde; zeg(INST.derde ? 'Je ziet jezelf van achteren' : 'Je kijkt door je eigen ogen'); } bewaar(); };
  function toetsIn(e) { if (!klaar) return false; const c = e.code; if (c === 'KeyE') zelf ? stapUit() : stapIn(); else if (c === 'KeyV') wisselCam(); else if (c === 'KeyG') { H.open('garage'); garage(); } else if (c === 'KeyR' && zelf) recht(); else if (c === 'KeyL' && zelf) zelf.licht = !zelf.licht; else return false; e.preventDefault(); return true; }
  const wiel = d => { if (zelf || !derde()) return; INST.afstand = klem(INST.afstand * (d < 0 ? .88 : 1.14), 1.6, 9); bewaar(); };

  async function bouw() {
    GEG = await haal; M = await mensP; parkD = await parkP; laag(M.groep); if (!mobiel) schaduwSpeler(null, M.groep); scene.add(M.groep); scene.add(spoor); for (const s of ROOK) scene.add(s); cam.layers.enable(LAAG); if (mobiel) mensVlek = vlek(.9, .7);
    for (const [id, x, y, k] of PLEK) { try { const q = await voegToe(id, x, y, k, INST['lak_' + id]); q.weg = true; if (!past(q, x, y, k, .3)) { console.info('startplek bezet: ' + id); const p = plekBij(q, x, y, 0); if (p) zetNeer(q, ...p); } q.weg = false; } catch (e) { console.error('auto ' + id, e); } }
    P.k = S.k; klaar = true; W.opFrame.push(dt => { rookStap(dt); autoDetail(); });
  }
  return { bouw, rijd, naLopen, vloei, toets: toetsIn, wiel, garage, stapIn, stapUit, wisselCam, get rijdt() { return !!zelf; }, get auto() { return zelf; }, get autos() { return autos; }, get mens() { return M; }, get toestand() { return toestand; }, get derde() { return derde(); }, plekBij, zetNeer, past, knop, B, P,
    sprong() { if (zelf && toestand === 'auto') { const q = zelf, p = plekBij(q, S.x, S.y, 0) || [S.x, S.y, S.k]; zetNeer(q, ...p); B.k = p[2]; B.vrij = undefined; B.t = 1; } else P.oogY = 0; } };
};
