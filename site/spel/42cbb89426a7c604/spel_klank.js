// MOTORKLANK: live gemaakt, zonder opgenomen lussen (die herhaalden hoorbaar en er zat spraak in: "orb orb orb"). Gebruikt door spel.js.
// Een trillingsbron draait op de krukas: een arbeidsslag van twee omwentelingen (toeren / 120 Hz) met per cilinder een uitlaatstoot. De twee uitlaatbanken
// klinken niet even hard en niet precies op tijd; bij de V8 met kruiskrukas (RS6, Urus) vallen ze ongelijk om en om, dat geeft het geborrel.
// Daarbij: onrust in toon en sterkte uit ruis, uitlaatgeruis op het ritme van de stoten, en de vaste klankkleur uit de opname (spel_motor_klank_*.wav, prep_spel_motorgeluid.py).
'use strict';
const SPEL_KLANK = (() => {
  // banken: welke uitlaat elke ontsteking krijgt (op volgorde). zwak = sterkte van de tweede bank, val = hoe snel hogere tonen zwakker worden, ruis = uitlaatgeruis
  const MOTOR = {
    v8a: { banken: [1, 0, 1, 0, 0, 1, 0, 1], zwak: .5, laat: .09, val: 1.25, knik: 1.6, ruis: .5, band: 850, lijf: .55, knal: 1 },   // Audi 4.0 V8, volgorde 1-5-4-8-6-3-7-2
    v8: { banken: [1, 0, 1, 0, 1, 0, 1, 0], zwak: .82, laat: .03, val: .95, knik: 2.4, ruis: .5, band: 1300, lijf: .35, knal: .8 },   // vlakke krukas: scherp en gelijkmatig
    b6: { banken: [1, 0, 1, 0, 1, 0], zwak: .72, laat: .04, val: .95, knik: 2.4, ruis: .65, band: 1500, lijf: .35, knal: .7 },
    v12: { banken: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], zwak: .88, laat: .015, val: 1.05, knik: 2.2, ruis: .38, band: 1600, lijf: .3, knal: 0 }   // v12 heeft een eigen opname voor gas los
  };
  const AUTO = { rs6: ['v8a', 1], urus: ['v8a', .9], sf90: ['v8', 1.08], lt600: ['v8', 1], gt3rs: ['b6', 1.05], cayman: ['b6', .9], revuelto: ['v12', 1.05], mcf1: ['v12', .95], db11: ['v12', .82] };
  const soort = id => (AUTO[id] || ['v8a'])[0];
  const RUIS = new WeakMap(); // per geluidskaart twee lange stukken witte ruis; de lengtes passen niet op elkaar, dus samen komt er niets hoorbaar terug
  const ruis = C => { let r = RUIS.get(C); if (!r) RUIS.set(C, r = [11.3, 7.9].map(sec => { const n = Math.round(C.sampleRate * sec), b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; })); return r; };
  function golf(C, M) { // de Fourierreeks van een arbeidsslag
    const cil = M.banken.length, H = 384, re = new Float32Array(H), im = new Float32Array(H); let z = 41; const los = () => (z = z * 16807 % 2147483647) / 2147483647 - .5;
    const stoot = M.banken.map((b, i) => [(b ? 1 : M.zwak) * (1 + .12 * los()), (i + (b ? 0 : M.laat) + .03 * los()) / cil]);
    for (let h = 1; h < H; h++) { const p = Math.pow(1 + (h / cil / M.knik) ** 2, -M.val / 2); for (const [g, f] of stoot) { re[h] += g * p * Math.cos(2 * Math.PI * h * f); im[h] += g * p * Math.sin(2 * Math.PI * h * f); } }
    return C.createPeriodicWave(re, im);
  }
  function maak(C, naar, id, kleur) {
    const [naam, toon] = AUTO[id] || AUTO.rs6, M = MOTOR[naam], [r1, r2] = ruis(C), bronnen = [], t0 = C.currentTime;
    const gain = v => { const g = C.createGain(); g.gain.value = v; return g; }, filter = (type, f, Q) => { const x = C.createBiquadFilter(); x.type = type; x.frequency.value = f; if (Q !== undefined) x.Q.value = Q; return x; };
    const keten = (...k) => { for (let i = 1; i < k.length; i++) k[i - 1].connect(k[i]); return k[k.length - 1]; };
    const speel = (b, van = 0) => { const s = C.createBufferSource(); s.buffer = b; s.loop = true; s.start(t0, van); bronnen.push(s); return s; };
    const toer = C.createConstantSource(); toer.offset.value = 950 / 120; toer.start(t0); bronnen.push(toer);
    const osc = C.createOscillator(); osc.setPeriodicWave(golf(C, M)); osc.frequency.value = 0; toer.connect(osc.frequency); osc.start(t0); bronnen.push(osc);
    const onrust = gain(1300), schok = gain(6), amp = gain(1); keten(speel(r2), filter('lowpass', 10, .5), onrust, osc.detune); keten(speel(r2, 3.7), filter('lowpass', 30, .5), schok, amp.gain);
    // harder aanstoten geeft meer boventonen; de kromme is scheef, dat gromt
    const drijf = gain(.9), vorm = C.createWaveShaper(), k = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; k[i] = Math.tanh(2 * (x + .18)) - Math.tanh(.36); } vorm.curve = k; vorm.oversample = '2x';
    const bus = gain(1), galm = C.createConvolver(); galm.normalize = false; if (kleur) galm.buffer = kleur; const hoog = filter('lowpass', 1500, .7), uit = gain(0);
    keten(osc, amp, drijf, vorm, bus); if (kleur) keten(bus, galm, hoog); else keten(bus, hoog); keten(hoog, filter('highpass', 35, .7), uit, naar);
    const lijf = gain(M.lijf); keten(amp, filter('lowpass', 170 * toon, .8), lijf, uit);
    const sis = gain(0), stootdiep = gain(0), band = filter('bandpass', M.band * toon, .6); keten(speel(r1), band, sis, bus); keten(vorm, stootdiep, sis.gain);
    // De RS6 heeft twee onregelmatig vurende banken. Gebruik dezelfde krukas
    // voor het lage uitlaatgeluid en de inlaat. Een tweede vrijlopende toon zou zweven.
    const audi = id === 'rs6';
    let inlaat, druk, uitademen, inlaatBand, dreun, gasOud = 0, bovenToon;
    if (audi) {
      // Referentie uit de S6-bron (260-263 s): de 1e, 2e en 3e orde dragen
      // meer dan de 8e bij hoge belasting. Er worden geen geluidsfragmenten herhaald.
      const ordes = [0,.82,.59,1,.29,.45,.16,.13,.36,.25,.07,.07,.12,.17,.22,.11,.14,.23,.05,.06,.05];
      const kr = new Float32Array(64), ki = new Float32Array(64);
      for (let h=1; h<64; h++) {
        const a = ordes[h] ?? (.09 * Math.pow(20/h,1.8)), f = h*h*.795;
        kr[h] = a*Math.cos(f); ki[h] = a*Math.sin(f);
      }
      osc.setPeriodicWave(C.createPeriodicWave(kr,ki));
      bovenToon=filter('peaking',385,1.2); bovenToon.gain.value=-5;
      const laag = filter('lowshelf', 215); laag.gain.value = 3.5;
      const demper = filter('peaking', 685, .72); demper.gain.value = -4.8;
      const mond = filter('highshelf', 1750); mond.gain.value = -3;
      hoog.disconnect(); keten(hoog, laag, bovenToon, demper, mond, filter('highpass', 30, .7), uit);
      // Verschil tussen de banken. Grondtoon en halve ontstekingsfrequentie
      // blijven hoorbaar als de hogere harmonischen onder belasting toenemen.
      const re = new Float32Array(17), im = new Float32Array(17);
      M.banken.forEach((bank,i) => {
        for (let h=1;h<re.length;h++) {
          const hoek = 2*Math.PI*h*i/8, a = (bank ? 1 : -.85) / (1 + (h/5)**2);
          re[h] += a*Math.cos(hoek); im[h] += a*Math.sin(hoek);
        }
      });
      const puls = C.createOscillator(); puls.setPeriodicWave(C.createPeriodicWave(re,im));
      puls.frequency.value=0; toer.connect(puls.frequency); onrust.connect(puls.detune);
      dreun=gain(.12); keten(puls,filter('highpass',48,.7),filter('lowpass',385,.75),dreun,uit);
      puls.start(t0); bronnen.push(puls);
      inlaat = gain(0); inlaatBand = filter('bandpass',380,.73);
      keten(speel(r1,2.1), inlaatBand, inlaat, uit);
      druk=gain(0); uitademen=gain(0);
      keten(speel(r2,1.3),filter('bandpass',2600,.85),druk,uit);
      keten(speel(r1,5.1),filter('bandpass',1350,.72),uitademen,uit);
    }
    let las = 0, knetter = 0, volgend = 0;
    const zet = (p, v, t, s = .03) => p.setTargetAtTime(v, t, s);
    function knal(t, sterk) { const s = C.createBufferSource(), g = gain(0), f = filter('bandpass', (220 + 500 * Math.random()) * toon, 1.1), d = .025 + .045 * Math.random(); s.buffer = r1; keten(s, f, g, hoog); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(sterk, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + d); s.start(t, Math.random() * 10); s.stop(t + d + .02); }
    return {
      soort: naam,
      // toeren = krukas, r = deel van het rode gebied (0..1), trek = hoeveel gas er op de motor staat (0..1)
      zet(toeren, r, trek, t = C.currentTime) {
        const n = Math.max(600, toeren), los = 1 - trek;
        zet(toer.offset, n / 120, t); if (!audi) zet(onrust.gain, 700 + 900 * los * (1 - r), t, .1); zet(schok.gain, 3 + 6 * los, t, .1);
        if (!audi) { zet(drijf.gain, .55 + 1.1 * trek + .25 * r, t); zet(hoog.frequency, 650 + n * .3 + trek * (900 + n * .45), t); }
        if (!audi) zet(sis.gain, M.ruis * (.1 + .16 * trek), t); zet(stootdiep.gain, M.ruis * (.5 + .5 * trek + .3 * r), t);
        zet(uit.gain, (.26 + .14 * r + trek * (.08 + .04 * r)) * (audi ? .58 : naam === 'v12' ? 1.55 : 1.7), t); // ook met het gas los goed te horen
        if (audi) {
          const last = Math.min(1, Math.max(0,trek)), turbodruk = Math.max(0,r-.25)*last;
          zet(bovenToon.frequency,n/15,t); zet(bovenToon.gain,-1-5*r,t);
          zet(dreun.gain,.08+.14*last+.06*r,t,.045);
          zet(drijf.gain,.45+.59*last+.14*r,t);
          zet(onrust.gain,1250+900*los,t,.09);
          zet(inlaatBand.frequency,245+.125*n,t,.04);
          zet(inlaat.gain,.012+last*(.17+.36*r),t,.055);
          zet(druk.gain,.15*turbodruk,t,.14);
          // Lucht bij snel gas loslaten, één uitademing, zonder herhalende samples.
          if (gasOud > .52 && last < .34 && r>.44) {
            zet(uitademen.gain,.19*r,t,.008);
            zet(uitademen.gain,0,t+.025,.095);
            gasOud=0;
          } else if (last > .52) gasOud=last;
          zet(hoog.frequency,530+n*.19+last*(670+n*.36),t);
          zet(sis.gain, .09+.15*last,t);
        }
        if (trek > .6) las = t; else if (M.knal && trek < .3 && las && t - las < .5 && n > 3200) { knetter = t + .5 + 1.1 * r; volgend = t + .08; las = 0; }
        if (t < knetter && trek < .3 && n > 2500 && t >= volgend) { knal(t + .005, M.knal * (.25 + .5 * Math.random()) * r); volgend = t + .05 + .25 * Math.random() ** 2; } // losse knallen, nooit in de maat
      },
      stop() { for (const s of bronnen) { try { s.stop(); } catch { } } uit.disconnect(); }
    };
  }
  return { maak, soort };
})();
