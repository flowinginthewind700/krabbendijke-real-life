// GELUID: het geluidsbeeld van het dorp. Vogels in bomen, tuinen en op daken ('s nachts stil), wind (open polder of beschutte straat),
// de kerkklok van de Dorpsstraatkerk op het hele en halve uur in speltijd, voetstappen en banden per ondergrond, voorbijrijdend verkeer,
// de trein met de overwegbel. Alles zacht en onder het motorgeluid van spel.js; de motor, het piepen, de rijwind en de klappen zitten daar.
// Vogels en trein zijn CC0-opnamen, met het grondraster in geluid/ (src/prep_geluid.py); de rest wordt hier uitgerekend.
// Niets wordt geladen of afgespeeld voor de eerste klik of toets (app.js roept K.geluid.aan()/uit() aan, met de bestaande geluidsknop).
// Haken in spel.js: K.voetstap(snelheid) bij elke voetzet en K.hoorAuto(auto) elk beeld tijdens het rijden.
'use strict';
(() => {
  const KERKKLOK = [506, 952, 15]; // kaart x, y en hoogte boven maaiveld: toren van de kerk aan de Dorpsstraat
  const OVERWEG = [[438, 1624], [680, 1464]]; // overwegen in het dorp (zie mod_polder.js)
  const klem = (v, a, b) => v < a ? a : v > b ? b : v, glad = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, W_ = () => Math.random();

  const maakGeluid = (K, bomen) => {
    const mobiel = K.mobiel, $ = id => document.getElementById(id);
    let C = null, staat = false, nacht = 0, klaarData = null, D = null, meester = null, meet = null, galm = null; const BUF = {}, BUS = {};
    K.opUur.push(n => { nacht = n; });

    // ---------- waar staan bomen en huizen (vakken van 40 m)
    const VAK = 40, rooster = l => { const m = new Map(); for (const p of l) { const k = Math.floor(p[0] / VAK) + ',' + Math.floor(p[1] / VAK); (m.get(k) || m.set(k, []).get(k)).push(p); } return (x, y, r) => { const uit = [], r2 = r * r; for (let i = Math.floor((x - r) / VAK); i <= Math.floor((x + r) / VAK); i++) for (let j = Math.floor((y - r) / VAK); j <= Math.floor((y + r) / VAK); j++) for (const p of m.get(i + ',' + j) || []) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < r2) uit.push(p); return uit; }; };
    const bij = rooster(bomen), huisBij = rooster((K.panden || []).filter(p => p[5] === 'huis' || p[5] === 'schuur' || p[5] === 'kerk'));

    // ---------- ondergrond per vierkante meter (uit geluid.json); zolang die er niet is het grovere raster van mod_leven.js
    let grondRaster = null;
    const grond = (x, y) => { const G = grondRaster; if (!G) return K.ondergrond ? K.ondergrond(x, y) : 1; const c = Math.floor((x - G.x) / G.s), r = Math.floor((G.y - y) / G.s); return c < 0 || r < 0 || c >= G.w || r >= G.h ? (opWeg(x, y) ? 2 : 0) : G.d[r * G.w + c]; };
    // buiten het raster (de polderwegen verderop): asfalt langs de wegen uit de kaart, daarnaast gras
    let stukken = null;
    function opWeg(x, y) {
      if (!stukken) { stukken = new Map(); for (const w of K.weg || []) for (let i = 1; i < w.p.length; i++) { const [ax, ay] = w.p[i - 1], [bx, by] = w.p[i]; for (let u = Math.floor((Math.min(ax, bx) - 4) / 50); u <= Math.floor((Math.max(ax, bx) + 4) / 50); u++) for (let v = Math.floor((Math.min(ay, by) - 4) / 50); v <= Math.floor((Math.max(ay, by) + 4) / 50); v++) { const k = u + ',' + v; (stukken.get(k) || stukken.set(k, []).get(k)).push([ax, ay, bx - ax, by - ay]); } } }
      for (const [ax, ay, ux, uy] of stukken.get(Math.floor(x / 50) + ',' + Math.floor(y / 50)) || []) { const t = klem(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1), 0, 1); if ((ax + ux * t - x) ** 2 + (ay + uy * t - y) ** 2 < 10) return true; }
      return false;
    }

    // ---------- klanken uitrekenen
    const ruisRij = n => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = W_() * 2 - 1; return d; };
    function filter(x, soort, f, q = .8) { // gewoon tweepolig filter, nieuwe rij
      const w = 2 * Math.PI * Math.min(f, C.sampleRate * .45) / C.sampleRate, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
      const [b0, b1, b2] = soort === 'laag' ? [(1 - cs) / 2, 1 - cs, (1 - cs) / 2] : soort === 'hoog' ? [(1 + cs) / 2, -1 - cs, (1 + cs) / 2] : [al, 0, -al];
      const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * cs * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
      return y;
    }
    // tel een stukje op bij d vanaf tijd t: aanzet a, uitsterven tau (seconden), sterkte s
    const tik = (d, t, a, tau, s, soort, f, q) => { const sr = C.sampleRate, n = Math.ceil((a + tau * 5) * sr), r = filter(ruisRij(n), soort, f, q), i0 = Math.round(t * sr); let rms = 0; for (let i = 0; i < n; i++) rms += r[i] * r[i]; const g = s / (Math.sqrt(rms / n) * 3 + 1e-6); for (let i = 0; i < n && i0 + i < d.length; i++) { const u = i / sr; d[i0 + i] += r[i] * g * Math.min(1, u / a) * Math.exp(-Math.max(0, u - a) / tau); } };
    const korrels = (d, van, tot, n, s, f0, f1, vorm) => { for (let k = 0; k < n; k++) { const u = W_(); tik(d, van + u * (tot - van), .0004, .0012 + W_() * .003, s * (.25 + .75 * W_() ** 2) * (vorm ? Math.sin(Math.PI * (.08 + .84 * u)) : 1), 'band', f0 + W_() * (f1 - f0), 1.4); } };
    const buffer = (d, piek) => { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); const b = C.createBuffer(1, d.length, C.sampleRate), u = b.getChannelData(0); for (let i = 0; i < d.length; i++) u[i] = d[i] / (m || 1) * piek; return b; };

    // voetstap: hiel en daarna bal van de voet; per ondergrond (0 gras, 1 klinkers, 2 asfalt, 3 grind, 4 aarde, 5 tegels)
    const STAPSTERKTE = [.5, .85, .6, .9, .6, .8];
    function stapBuf(og) {
      const d = new Float32Array(C.sampleRate * .34 | 0), t2 = .065 + W_() * .03, j = .85 + W_() * .3;
      if (og === 1) { tik(d, 0, .001, .011, .7, 'band', 1650 * j, 1.3); tik(d, 0, .002, .022, 1, 'band', 210 * j, 1.4); tik(d, t2, .008, .022, .3, 'band', 2500 * j, .8); korrels(d, 0, .1, 5, .12, 2500, 5000); }
      else if (og === 5) { tik(d, 0, .0006, .007, .75, 'band', 2500 * j, 1.8); tik(d, 0, .001, .018, .9, 'band', 240 * j, 2); tik(d, t2, .004, .016, .3, 'band', 1900 * j, 1.2); }
      else if (og === 2) { tik(d, 0, .003, .02, .7, 'band', 900 * j, .7); tik(d, 0, .003, .025, .8, 'laag', 230, .8); tik(d, t2, .012, .025, .25, 'band', 1800 * j, .7); korrels(d, 0, .12, 7, .1, 3000, 6000); }
      else if (og === 3) { korrels(d, 0, .17, 55, .55, 1500, 6500, true); tik(d, 0, .004, .03, .5, 'laag', 260, .8); }
      else if (og === 4) { tik(d, 0, .004, .032, 1, 'laag', 340 * j, .8); tik(d, t2, .012, .03, .3, 'band', 1100 * j, .6); korrels(d, 0, .14, 12, .12, 1200, 3500, true); }
      else { tik(d, 0, .008, .03, .8, 'laag', 200 * j, .8); tik(d, .012, .035, .045, .32, 'band', 4300 * j, .5); korrels(d, .01, .16, 14, .07, 3500, 7500, true); }
      return buffer(d, STAPSTERKTE[og]);
    }
    const STAPPEN = {}; const stapVan = og => (STAPPEN[og] || (STAPPEN[og] = [0, 1, 2, 3, 4].map(() => stapBuf(og))))[W_() * 5 | 0];

    // banden: lus van 2 s, gemaakt bij 10 m/s (de afspeelsnelheid volgt de vaart)
    function bandBuf(og) {
      const sr = C.sampleRate, n = sr * 2, d = new Float32Array(n + sr * .1);
      const stoot = (f, q, tau) => { const r = filter(ruisRij(Math.ceil(tau * 5 * sr)), 'band', f, q); for (let i = 0; i < r.length; i++) r[i] *= Math.exp(-i / (tau * sr)); return r; };
      const zet = (t, v, s) => { const i0 = Math.max(0, Math.round(t * sr)); for (let i = 0; i < v.length && i0 + i < d.length; i++) d[i0 + i] += v[i] * s; };
      const vloer = (soort, f, q, s) => { const r = filter(ruisRij(d.length), soort, f, q); for (let i = 0; i < d.length; i++) d[i] += r[i] * s; };
      if (og === 1) { const v = [0, 1, 2, 3, 4].map(i => stoot(380 + i * 130, 1.6, .0035)); for (let k = 0; k < 200; k++) zet(k * .01 + (W_() - .5) * .0035, v[W_() * 5 | 0], .45 + W_() * .55); vloer('laag', 170, .7, .9); vloer('band', 1100, .6, .12); }
      else if (og === 5) { const v = [0, 1, 2].map(i => stoot(900 + i * 350, 1.8, .003)), dof = stoot(140, 2, .012); for (let k = 0; k < 66; k++) { const t = k * 2 / 66 + (W_() - .5) * .002; zet(t, v[W_() * 3 | 0], .5 + W_() * .4); zet(t, dof, 1.3); } vloer('laag', 200, .7, .4); vloer('band', 1300, .6, .1); }
      else if (og === 3) { const v = []; for (let i = 0; i < 12; i++) v.push(stoot(1200 + W_() * 3800, 1.8, .0018)); for (let k = 0; k < 1500; k++) zet(W_() * 2, v[W_() * 12 | 0], W_() ** 3); vloer('laag', 260, .7, .35); }
      else if (og === 2) { vloer('band', 950, .45, .5); vloer('laag', 240, .7, .5); vloer('hoog', 3000, .7, .05); }
      else if (og === 4) { vloer('laag', 280, .8, 1); const v = [0, 1, 2, 3].map(i => stoot(900 + i * 500, 1.5, .003)); for (let k = 0; k < 180; k++) zet(W_() * 2, v[W_() * 4 | 0], W_() ** 2 * .5); }
      else { vloer('laag', 230, .8, .8); vloer('band', 3200, .5, .16); const v = [0, 1, 2].map(i => stoot(2600 + i * 900, 1.2, .006)); for (let k = 0; k < 90; k++) zet(W_() * 2, v[W_() * 3 | 0], W_() * .35); }
      const over = d.length - n; for (let i = 0; i < over; i++) { const t = i / over; d[i] = d[i] * t + d[n + i] * (1 - t); } // naadloos rond
      let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; const g = .16 / Math.sqrt(e / n), b = C.createBuffer(1, n, sr), u = b.getChannelData(0); for (let i = 0; i < n; i++) u[i] = klem(d[i] * g, -1, 1); return b;
    }

    function rozeRuis(sec, kan = 2) {
      const sr = C.sampleRate, n = sr * sec | 0, over = sr * .5 | 0, b = C.createBuffer(kan, n, sr);
      for (let c = 0; c < kan; c++) { const d = new Float32Array(n + over); let a = 0, e = 0, f = 0; for (let i = 0; i < d.length; i++) { const w = W_() * 2 - 1; a = .99765 * a + w * .099046; e = .963 * e + w * .2965164; f = .57 * f + w * 1.0526913; d[i] = (a + e + f + w * .1848) * .11; } for (let i = 0; i < over; i++) { const t = i / over; d[i] = d[i] * Math.sqrt(t) + d[n + i] * Math.sqrt(1 - t); } b.getChannelData(c).set(d.subarray(0, n)); }
      return b;
    }

    // de kerkklok: een slag uit losse boventonen, elk als een paar dat heel licht zweeft (na elke boventoon even adem)
    async function klokBuf() {
      const sr = C.sampleRate, d = new Float32Array(sr * 6 | 0), F = 392;
      for (const [r, a, tau] of [[.5, .42, 2.6], [1, .55, 1.7], [1.19, .5, 1.3], [1.5, .22, .95], [2, .8, 1.05], [2.51, .26, .6], [2.66, .18, .55], [3.01, .24, .42], [4.02, .16, .26], [5.33, .1, .15], [6.7, .07, .09]])
        for (const s of (await adem(), [-1, 1])) { const f = F * r * (1 + s * (.0006 + W_() * .0009)), k = 2 * Math.cos(2 * Math.PI * f / sr), ph = W_() * 6.28; let y1 = Math.sin(ph - 2 * Math.PI * f / sr), y2 = Math.sin(ph - 4 * Math.PI * f / sr); const q = Math.exp(-1 / (tau * sr)); let e = a * .5; for (let i = 0; i < d.length; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; d[i] += y * e * Math.min(1, i / (sr * .004)); e *= q; } }
      tik(d, 0, .001, .012, .5, 'band', 1900, .9); const n = sr * .4 | 0; for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
      return buffer(d, .8);
    }
    // overwegbel: een heldere ting per halve seconde
    function belBuf() {
      const sr = C.sampleRate, d = new Float32Array(sr * .52 | 0);
      for (const [f, a, tau] of [[760, .6, .16], [1190, 1, .13], [1810, .5, .08], [2650, .3, .05]]) for (let i = 0; i < d.length; i++) d[i] += a * Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / (tau * sr)) * Math.min(1, i / (sr * .002));
      const n = sr * .02 | 0; for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return buffer(d, .7);
    }

    // ---------- opbouw van de mengtafel
    function maak() {
      C = new (self.AudioContext || self.webkitAudioContext)();
      meester = C.createGain(); meester.gain.value = 0; const k = C.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 4; k.attack.value = .006; k.release.value = .3; meester.connect(k); k.connect(C.destination);
      meet = C.createAnalyser(); meet.fftSize = 2048; k.connect(meet); self.__geluidMeet = meet;
      for (const n of ['natuur', 'dorp', 'rij', 'voet', 'band']) { BUS[n] = C.createGain(); BUS[n].connect(meester); }
      // staat het beeld stil (kaart open), dan blijven de doorlopende rijgeluiden niet hangen
      setInterval(() => { if (staat && performance.now() - beeldT > 500) { zet(BUS.rij.gain, 0); zet(BUS.band.gain, 0); } }, 400);
      galm = C.createConvolver(); { const n = C.sampleRate * 1.6 | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { let v = 0; const d = b.getChannelData(c); for (let i = 0; i < n; i++) { v += (W_() * 2 - 1 - v) * .45; d[i] = v * (1 - i / n) ** 3.4; } } galm.buffer = b; const g = C.createGain(); g.gain.value = .22; galm.connect(g); g.connect(meester); }
      BUF.roze = rozeRuis(9);
      // wind: ruisen om de oren, het holle waaien in open land en het blad in de bomen
      const laag = (filters, naar) => { const s = C.createBufferSource(); s.buffer = BUF.roze; s.loop = true; let q = s; const fl = []; for (const [t, f, Q] of filters) { const b = C.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = Q; q.connect(b); q = b; fl.push(b); } const g = C.createGain(); g.gain.value = 0; q.connect(g); g.connect(naar); s.start(0, W_() * 8); return { g: g.gain, fl }; };
      WIND.laag = laag([['lowpass', 430, .5], ['highpass', 70, .5]], BUS.natuur); WIND.open = laag([['bandpass', 640, 1.1]], BUS.natuur); WIND.blad = laag([['highpass', 2300, .5], ['lowpass', 6500, .5]], BUS.natuur);
      // de opnamen en het grondraster
      const haal = (u, hoe) => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r[hoe](); });
      klaarData = Promise.all([haal('geluid/geluid.json', 'json'), haal('geluid/vogels.mp3', 'arrayBuffer').then(b => C.decodeAudioData(b)), haal('geluid/trein.mp3', 'arrayBuffer').then(b => C.decodeAudioData(b))]).then(([j, v, t]) => {
        D = j; BUF.vogels = v; BUF.trein = t; const g = j.grond, b = Uint8Array.from(atob(g.d), c => c.charCodeAt(0)), uit = new Uint8Array(g.w * g.h); let i = 0; for (let q = 0; q < b.length; q++) { const n = (b[q] >> 3) + 1; uit.fill(b[q] & 7, i, i + n); i += n; } grondRaster = { x: g.x, y: g.y, s: g.s, w: g.w, h: g.h, d: uit };
      }).catch(e => console.warn('geluid', e));
      document.addEventListener('visibilitychange', () => { if (document.hidden) C.suspend(); else if (staat) C.resume(); });
      voorraad().catch(e => console.warn('geluid', e));
    }
    // de klanken die worden uitgerekend, een voor een na de eerste klik: dan hapert er niets, niet bij het starten en niet onder het rijden
    const adem = () => new Promise(r => setTimeout(r, 12));
    async function voorraad() {
      await adem(); BUF.bel = belBuf(); BUF.klok = await klokBuf();
      for (const og of [1, 2, 5, 0, 3, 4]) { await adem(); stapVan(og); await adem(); bandVan(og); }
    }
    const BANDEN = []; const bandVan = og => BANDEN[og] || (BANDEN[og] = bandBuf(og));

    // ---------- richting en afstand ten opzichte van de camera (wereld X, Y, Z)
    const oor = { x: 0, y: 0, z: 0, rx: 1, rz: 0, fx: 0, fz: -1 };
    const richt = (X, Y, Z) => { const dx = X - oor.x, dy = Y - oor.y, dz = Z - oor.z, h = Math.hypot(dx, dz), d = Math.hypot(h, dy), n = Math.max(h, 2.5); return { d, pan: klem((dx * oor.rx + dz * oor.rz) / n, -1, 1) * .85, voor: (dx * oor.fx + dz * oor.fz) / n }; };
    const zet = (p, v, t = .15) => p.setTargetAtTime(v, C.currentTime, t);
    // eenmalig geluid op een plek; geeft niets terug
    function speel(buf, { bus = 'natuur', t = 0, van = 0, duur, toon = 1, sterk = 1, pan = 0, laag = 20000, echo = 0 }) {
      if (!buf) return; // nog niet uitgerekend
      const s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(); s.buffer = buf; s.playbackRate.value = toon; g.gain.value = sterk; p.pan.value = pan;
      if (laag < 16000) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = laag; f.Q.value = .5; s.connect(f); f.connect(g); } else s.connect(g);
      g.connect(p); p.connect(BUS[bus]); if (echo) { const e = C.createGain(); e.gain.value = echo; p.connect(e); e.connect(galm); }
      s.start(C.currentTime + .01 + t, van, duur);
    }
    // doorlopend geluid op een plek
    function bron(buf, bus, toon = 1) { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), p = C.createStereoPanner(); s.buffer = buf; s.loop = true; s.playbackRate.value = toon; f.type = 'lowpass'; f.frequency.value = 9000; f.Q.value = .5; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(p); p.connect(BUS[bus]); s.start(0, W_() * buf.duration * .9); return { s, g: g.gain, pan: p.pan, f: f.frequency, v: s.playbackRate, stop() { g.gain.setTargetAtTime(0, C.currentTime, .1); s.stop(C.currentTime + .6); } }; }

    const WIND = {};

    // ---------- vogels: een paar vaste zangers om je heen, elk op een echte boom, tuin of dak
    const SOORT = { // sterkte, pauze binnen een reeks, aantal in een reeks, stilte daarna, hoe ver van je vandaan
      merel: { s: .66, tussen: [1.2, 3.5], reeks: [3, 8], rust: [10, 35], ver: [10, 55] }, mus: { s: .46, tussen: [.3, 3], reeks: [1, 4], rust: [4, 16], ver: [5, 30] },
      tortel: { s: .44, tussen: [.3, 1], reeks: [1, 3], rust: [18, 50], ver: [12, 55] }, houtduif: { s: .5, tussen: [.3, 1], reeks: [1, 2], rust: [22, 60], ver: [15, 60] },
      meeuw: { s: .4, tussen: [1, 4], reeks: [1, 3], rust: [14, 45], ver: [20, 90] } };
    const ZANGERS = (mobiel ? ['merel', 'mus', 'tortel', 'meeuw', 'mus'] : ['merel', 'mus', 'tortel', 'meeuw', 'mus', 'merel', 'houtduif']).map(soort => ({ soort, weg: true, t: 1 + W_() * 9, n: 0, vorig: -1 }));
    const tussen = ([a, b]) => a + W_() * (b - a), grondHoogte = (x, y) => K.hoogte(x, y) ?? 0;
    function zoekPlek(z, S) {
      const [a, b] = SOORT[z.soort].ver, goed = l => l.filter(p => Math.hypot(p[0] - S.x, p[1] - S.y) > a), een = l => l[W_() * l.length | 0];
      const boom = () => { const p = een(goed(bij(S.x, S.y, b)).filter(q => z.soort === 'mus' || q[3] > 3.5)); return p && [p[0], p[1], p[2] + p[3] * (z.soort === 'mus' ? .4 : .85)]; };
      const dak = () => { const p = een(goed(huisBij(S.x, S.y, b))); return p && [p[0] + (W_() - .5) * 4, p[1] + (W_() - .5) * 4, p[3]]; };
      const tuin = () => { const p = een(goed(huisBij(S.x, S.y, b))); if (!p) return null; const h = W_() * 6.28, x = p[0] + Math.cos(h) * 9, y = p[1] + Math.sin(h) * 9; return [x, y, grondHoogte(x, y) + 1 + W_()]; };
      let q = z.soort === 'mus' ? (W_() < .65 ? tuin() || boom() : boom() || tuin()) : z.soort === 'merel' ? (W_() < .65 ? boom() || dak() : dak() || boom()) : z.soort === 'meeuw' ? (W_() < .5 && dak()) : (W_() < .5 ? dak() || boom() : boom() || dak());
      if (!q && z.soort === 'meeuw') { const h = W_() * 6.28, r = a + W_() * (b - a), x = S.x + Math.cos(h) * r, y = S.y + Math.sin(h) * r; q = [x, y, grondHoogte(x, y) + 14 + W_() * 20]; } // in de lucht: ook boven de polder
      if (q) { [z.x, z.y, z.z] = q; z.weg = false; z.toon = .95 + W_() * .09; } return !!q;
    }
    function vogels(dt, S, uur) {
      // overdag, 's ochtends en tegen de avond het drukst; 's nachts niets
      const dag = glad(5, 6.2, uur) * (1 - glad(20.6, 21.7, uur)) * (1 - glad(.55, .9, nacht)), koor = 1 + .5 * glad(5, 6, uur) * (1 - glad(8, 10, uur)) + .3 * glad(17, 18.5, uur) * (1 - glad(20, 21, uur)) - .3 * glad(11, 12, uur) * (1 - glad(14, 15, uur));
      if (dag < .05 || !D) return;
      for (const z of ZANGERS) {
        if ((z.t -= dt) > 0) continue;
        const s = SOORT[z.soort];
        if (z.weg || Math.hypot(z.x - S.x, z.y - S.y) > s.ver[1] * 1.3) { if (!zoekPlek(z, S)) { z.t = 4 + W_() * 8; continue; } z.n = Math.round(tussen(s.reeks)); }
        if (z.n <= 0) { z.n = Math.round(tussen(s.reeks)); z.t = tussen(s.rust) / koor; if (W_() < .4) z.weg = true; continue; }
        const l = D.vogels[z.soort]; let i = W_() * l.length | 0; if (i === z.vorig) i = (i + 1) % l.length; z.vorig = i; const [van, duur] = l[i], r = richt(z.x - 400, z.z, 1150 - z.y);
        speel(BUF.vogels, { van, duur, toon: z.toon, sterk: s.s * dag / (1 + (r.d / 21) ** 1.4), pan: r.pan, laag: 14000 / (1 + r.d / 45) * (r.voor < 0 ? .75 : 1), echo: .1 });
        z.n--; z.t = duur / z.toon + tussen(s.tussen) / koor;
      }
    }

    // ---------- kerkklok: speltijd uit de klok van de pagina, daarna loopt hij in echt tempo door
    let klokTekst = null, klokU = 0, klokT0 = 0, klokHalf = 0, klokDirect = 0;
    function klok() {
      const tekst = $('klok')?.textContent || '', nu = performance.now();
      if (tekst !== klokTekst) { const [u, m] = tekst.split(':').map(Number); if (!isFinite(u + m)) return; const eerst = klokTekst === null; klokTekst = tekst; klokU = u + m / 60; klokT0 = nu; klokHalf = Math.floor(klokU * 2 + .001); klokDirect = !eerst && (m === 0 || m === 30) ? nu + 1500 : 0; }
      const half = Math.floor((klokU + (nu - klokT0) / 3.6e6) * 2 + .001);
      const hoorbaar = staat && !document.hidden;
      if (half !== klokHalf) { klokHalf = half; if (hoorbaar) luid(half); } else if (klokDirect && nu > klokDirect) { klokDirect = 0; if (hoorbaar) luid(half); }
    }
    function luid(half) { // hele uren: zoveel slagen als het uur; halve uren: een hogere slag
      const heel = half % 2 === 0, n = heel ? (half / 2) % 12 || 12 : 1, [x, y, h] = KERKKLOK, r = richt(x - 400, grondHoogte(x, y) + h, 1150 - y);
      for (let i = 0; i < n; i++) speel(BUF.klok, { bus: 'dorp', t: i * 2.3, toon: heel ? 1 : 1.335, sterk: klem(.5 / (1 + (r.d / 190) ** 1.3), .07, .42), pan: r.pan * .8, laag: klem(9000 / (1 + r.d / 130), 1100, 9000), echo: .5 });
    }

    // ---------- voetstappen
    let beeldT = 0, haak = 0, links = 1, stapT = 0, ox = null, oy = 0, rijdtTot = 0;
    function stap(x, y, sn) {
      if (!staat || !C || performance.now() < rijdtTot) return;
      const og = grond(x, y); links = -links;
      speel(stapVan(og), { bus: 'voet', toon: .93 + W_() * .14 + (sn > 3 ? .05 : 0), sterk: (sn > 3 ? .3 : .21) * (.85 + W_() * .3), pan: links * .09, echo: .04 });
    }

    // ---------- banden van de eigen auto
    let auto = null, banden = null;
    const BAND = [.6, .9, .4, 1, .65, .75], BANDTOON = [3500, 1800, 2400, 7000, 2200, 3200]; // per ondergrond: sterkte en tot welke toonhoogte
    function rijden(dt) {
      if (performance.now() >= rijdtTot || !auto) { if (banden && performance.now() > rijdtTot + 1500) { for (const b of Object.values(banden)) b.stop(); banden = null; } G.wegDeel = 1; return 0; }
      const A = auto, v = Math.hypot(A.v[0], A.v[2]), deel = [0, 0, 0, 0, 0, 0]; let spat = 0;
      for (const w of A.W) { if (w.los || w.kX === undefined) continue; const og = grond(w.kX + 400, 1150 - w.kZ); deel[og] += .25; if (og === 0 || og === 3 || og === 4) spat = Math.max(spat, glad(2, 10, w.vs || 0)); }
      banden = banden || {}; const toon = klem(v / 10, .35, 2.1), sterk = glad(.4, 9, v) * (.55 + .45 * glad(8, 40, v));
      for (let og = 0; og < 6; og++) { const g = deel[og] * BAND[og] * Math.max(sterk, deel[og] && og !== 1 && og !== 2 && og !== 5 ? spat * .9 : 0); if (!banden[og]) { if (g < .01) continue; banden[og] = bron(bandVan(og), 'band'); banden[og].f.value = BANDTOON[og]; } zet(banden[og].g, g * .75, .07); zet(banden[og].v, toon, .08); }
      G.wegDeel = grondRaster ? 1 - .6 * (deel[0] + deel[1] + deel[3] + deel[4] + deel[5]) : 1; // het asfaltruisen van spel.js past alleen op asfalt
      return v;
    }

    // ---------- ander verkeer: de rijdende auto's en fietsers van mod_verkeer.js (kaartmeters); zonder die module de auto's van mod_leven.js
    const STEM = []; let motorGolf = null, tikGolf = null;
    function verkeerLijst() {
      const l = [], bij_ = (e, X, Z, v, soort) => { const d = Math.hypot(X - oor.x, Z - oor.z); if (d < (soort === 'fiets' ? 22 : 70)) l.push({ d: STEM.some(s => s.e === e) ? d * .85 : d, e, X, Z, v, soort }); };
      if (K.verkeer?.rijders) for (const a of K.verkeer.rijders) { if (isFinite(a.x + a.y)) bij_(a, a.x - 400, 1150 - a.y, a.v, a.soort === 'fiets' ? 'fiets' : a.slot?.t === 'trekker' ? 'trekker' : 'auto'); }
      else for (const e of K.leven?.RIJ || []) if (!e.weg && isFinite(e.X + e.Z)) bij_(e, e.X, e.Z, e.v0 > 0 ? e.v0 : undefined, 'auto');
      return l;
    }
    function golf(sec, f) { const d = new Float32Array(C.sampleRate * sec | 0); f(d); const b = C.createBuffer(1, d.length, C.sampleRate); b.getChannelData(0).set(d); return b; }
    function verkeer(dt) {
      const l = verkeerLijst(); l.sort((a, b) => a.d - b.d); l.length = Math.min(l.length, mobiel ? 2 : 3);
      for (let i = STEM.length - 1; i >= 0; i--) if (!l.some(q => q.e === STEM[i].e)) { STEM[i].band.stop(); STEM[i].motor.stop(); STEM.splice(i, 1); }
      for (const q of l) {
        let s = STEM.find(z => z.e === q.e); const fiets = q.soort === 'fiets';
        if (!s) {
          // motorbrom, of voor de fiets het tikken van het freewheel
          if (!motorGolf) { motorGolf = golf(1, d => { for (let i = 0; i < d.length; i++) { const f = i / C.sampleRate * 2 * Math.PI * 62; d[i] = (Math.sin(f) * .6 + Math.sin(f * 2 + 1) * .9 + Math.sin(f * 3) * .35 + Math.sin(f * 4 + 2) * .2) * (.85 + .15 * Math.sin(f / 4)) * .3; } });
            tikGolf = golf(1, d => { for (let k = 0; k < 19; k++) tik(d, k / 19 + W_() * .004, .0003, .0016, .35 + W_() * .15, 'band', 3400 + W_() * 600, 3); }); }
          STEM.push(s = { e: q.e, band: bron(BUF.roze, 'rij'), motor: bron(fiets ? tikGolf : motorGolf, 'rij'), d: null, vr: 0, v: 0, X: q.X, Z: q.Z });
        }
        const r = richt(q.X, grondHoogte(q.X + 400, 1150 - q.Z) + .5, q.Z);
        if (dt > 0) { const gemeten = Math.hypot(q.X - s.X, q.Z - s.Z) / dt; s.v += (klem(q.v ?? gemeten, 0, 30) - s.v) * Math.min(1, dt * 4); s.X = q.X; s.Z = q.Z; if (s.d !== null) s.vr += (klem((r.d - s.d) / dt, -30, 30) - s.vr) * Math.min(1, dt * 5); s.d = r.d; }
        const doppler = 1 - s.vr / 340 * 1.3, afst = 1 / (1 + (r.d / (fiets ? 4 : 7)) ** 1.5), klinkers = grond(q.X + 400, 1150 - q.Z) === 1, trek = q.soort === 'trekker';
        zet(s.band.g, afst * glad(.5, 11, s.v) * (fiets ? .12 : klinkers ? .95 : .7), .09); zet(s.band.f, (fiets ? 2600 : klinkers ? 850 : 1700) / (1 + r.d / 40), .1); zet(s.band.v, doppler * (.8 + s.v * .03), .1); zet(s.band.pan, r.pan, .07);
        zet(s.motor.g, afst * (fiets ? .16 * glad(.5, 3, s.v) : (trek ? .4 : .17) + .015 * Math.min(s.v, 14)), .09); zet(s.motor.f, fiets ? 9000 : (trek ? 700 : 420) / (1 + r.d / 60), .1); zet(s.motor.v, fiets ? klem(s.v / 4.5, .4, 1.6) : doppler * ((trek ? .55 : .75) + s.v * .055), .12); zet(s.motor.pan, r.pan, .07);
      }
    }

    // ---------- trein en overwegbel
    let trein = null, treinD = null, treinVr = 0; const bellen = [null, null], bellenD = [1e9, 1e9], bellenT = [0, 0];
    function spoor(dt) {
      const T = K.trein, aan = T && T.visible && BUF.trein; let best = null, x0 = 0, z0 = 0;
      if (aan) for (const w of T.children) if (w.visible) { const r = richt(w.position.x, w.position.y + 1.5, w.position.z); if (!best || r.d < best.d) { best = r; x0 = w.position.x; z0 = w.position.z; } }
      if (best && best.d < 600) {
        if (!trein) trein = bron(BUF.trein, 'rij');
        if (dt > 0 && treinD !== null) treinVr += (klem((best.d - treinD) / dt, -40, 40) - treinVr) * Math.min(1, dt * 3); treinD = best.d;
        zet(trein.g, .75 / (1 + (best.d / 40) ** 1.7), .12); zet(trein.pan, best.pan * .85, .1); zet(trein.f, klem(11000 / (1 + best.d / 70), 700, 11000), .2); zet(trein.v, klem(1 - treinVr / 340, .9, 1.1), .2);
      } else if (trein) { trein.stop(); trein = null; treinD = null; }
      OVERWEG.forEach(([x, y], i) => {
        // nadert de trein deze overweg of staat hij erop, dan rinkelt de bel
        let d = 1e9; if (aan) for (const w of T.children) if (w.visible) d = Math.min(d, Math.hypot(w.position.x - (x - 400), w.position.z - (1150 - y)));
        if (d < bellenD[i] - .05 && d < 460 || d < 45) bellenT[i] = performance.now() + 600; bellenD[i] = d;
        const r = richt(x - 400, grondHoogte(x, y) + 2.5, 1150 - y), rinkel = performance.now() < bellenT[i] && r.d < 260;
        if (rinkel && BUF.bel && !bellen[i]) bellen[i] = bron(BUF.bel, 'rij'); else if (!rinkel && bellen[i]) { bellen[i].stop(); bellen[i] = null; }
        if (bellen[i]) { zet(bellen[i].g, .3 / (1 + (r.d / 28) ** 1.6), .05); zet(bellen[i].pan, r.pan, .08); zet(bellen[i].f, 9000 / (1 + r.d / 80), .2); }
      });
    }

    // ---------- wind: hard en hol in de open polder, zacht met bladgeritsel in een beschutte straat
    let openheid = .5, loof = 0, windT = 0;
    function wind(dt, S, v) {
      if ((windT -= dt) < 0) { windT = .4; const huizen = huisBij(S.x, S.y, 45).length, b = bij(S.x, S.y, 30).length; openheid = 1 - klem(huizen / 12 + b / 30, 0, 1); loof = klem(b / 14, 0, 1); }
      const t = performance.now() / 1000, vlaag = klem(.45 + .25 * Math.sin(t * .21) + .18 * Math.sin(t * .57 + 1.3) + .12 * Math.sin(t * 1.33 + 4), 0, 1), hoog = klem((S.drone || 0) / 60, 0, 1);
      zet(WIND.laag.g, (.045 + .28 * openheid + .45 * hoog) * (.45 + vlaag), .5); zet(WIND.laag.fl[0].frequency, 260 + 260 * vlaag + 160 * openheid, .5);
      zet(WIND.open.g, (openheid ** 2 * .22 + hoog * .12) * vlaag * vlaag, .6); zet(WIND.open.fl[0].frequency, 480 + 380 * vlaag, .7);
      zet(WIND.blad.g, (.008 + .085 * loof) * vlaag * vlaag * (1 - hoog), .6);
      // achter het stuur dekt de motor veel af
      zet(BUS.natuur.gain, 1 - .65 * glad(1, 22, v), .3);
    }

    const G = {
      wegDeel: 1,
      get staat() { return staat; },
      async aan(v = true) { if (!v) return G.uit(); if (!C) maak(); try { await C.resume(); } catch { } staat = C.state === 'running'; if (staat) zet(meester.gain, .9, .6); return staat; },
      async uit() { staat = false; if (C) { meester.gain.setTargetAtTime(0, C.currentTime, .1); setTimeout(() => { if (!staat) C.suspend(); }, 600); } return false; },
      voetstap(sn) { if (K.S?.vlieg || K.S?.drone > 0) return; haak = performance.now(); if (ox !== null) stap(ox, oy, sn); },
      hoorAuto(q) { auto = q.A; rijdtTot = performance.now() + 250; },
      beeld(dt, S, cam) {
        const vliegt = S.vlieg || S.drone > 0;
        if (vliegt) stapT = 0;
        const loop = vliegt || ox === null ? 0 : Math.hypot(S.x - ox, S.y - oy);
        ox = vliegt ? null : S.x; oy = S.y; klok();
        if (!staat || !C || document.hidden) return;
        beeldT = performance.now(); zet(BUS.rij.gain, 1); zet(BUS.band.gain, 1);
        const e = cam.matrixWorld.elements; oor.x = cam.position.x; oor.y = cam.position.y; oor.z = cam.position.z; oor.rx = e[0]; oor.rz = e[2]; const fl = Math.hypot(e[8], e[10]) || 1; oor.fx = -e[8] / fl; oor.fz = -e[10] / fl;
        const v = rijden(dt), t = performance.now();
        // voetstappen zonder poppetje in beeld (eigen ogen): op afgelegde afstand
        if (t > rijdtTot && t - haak > 700 && !vliegt && loop > 0 && loop < 2 && dt > 0) { const sn = loop / dt; stapT += loop; if (sn > .5 && stapT > klem(.55 + sn * .2, .7, 1.7)) { stapT = 0; stap(S.x, S.y, sn); } }
        const uur = klokU + (t - klokT0) / 3.6e6;
        wind(dt, S, v); vogels(dt, S, uur % 24); verkeer(dt); spoor(dt);
      },
      // voor tests: de klok laten slaan, de ondergrond opvragen, wachten tot de opnamen er zijn
      proef: { luid: h => luid(h), grond, klaar: () => klaarData, bus: () => BUS, stand: () => ({ openheid, loof, zangers: ZANGERS.filter(z => !z.weg).map(z => z.soort), stemmen: STEM.length, trein: !!trein, banden: banden && Object.keys(banden), uur: klokU }) },
    };
    return G;
  };

  MODS.push({ naam: 'geluid', data: ['groen_echt.json'], async bouw(K, [DE]) {
    const bomen = []; for (const r of DE || []) if (r[0] === 'boom') bomen.push([r[1], r[2], r[3], r[4]]);
    const G = maakGeluid(K, bomen), oud = K.geluid; K.geluid = G; if (oud?.staat) { oud.uit(); G.aan(); } // al geklikt tijdens het laden: het oude geluid van mod_leven overnemen
    K.voetstap = G.voetstap; K.hoorAuto = G.hoorAuto;
    K.opFrame.push((dt, S, cam) => G.beeld(dt, S, cam));
  } });
})();
