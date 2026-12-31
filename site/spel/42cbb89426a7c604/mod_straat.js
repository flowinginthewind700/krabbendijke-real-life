// Straat: alles wat in de openbare ruimte opstaat of verdiept ligt. Data uit prep_straat.py (straat.json).
//  band  = trottoirbanden met voegen per meter;  plat = goten (kleur uit de foto), wegmarkering, putten, kolken en blad: dunne plaatjes net boven de foto;
//  ding  = lantaarns, banken, bakken, paaltjes, speeltoestellen (vormen hieronder);  bord = echte verkeersborden (NDW, RVV-code);  naam = straatnaamborden
// Tekenaanroepen: per kaartblok een mesh voor banden, plaatjes, dingen, borden en lampkoppen.
'use strict';
MODS.push({ naam: 'straat', data: ['straat.json', 'straat_weg.json'], async bouw(K, [D0, DW]) {
  const { THREE, scene, WIT, mobiel, adem, zicht, rij, kleuren } = K, R = D0.find(d => d.naam === 'rest'), NAMEN = D0.find(d => d.naam === 'namen').lijst, D = {}; for (const d of D0) if (d.d) D[d.naam] = rij(d);
  const kl = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, keer = (k, f) => [k[0] * f, k[1] * f, k[2] * f], PAL = kleuren(D0[0].kleuren), PI = Math.PI;
  let zaad = 7; const rnd = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  const doek = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const textuur = (c, her) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = mobiel ? 4 : 8; if (her) t.wrapS = THREE.RepeatWrapping; return t; };

  // ---------- aanvulling uit prep_straat_weg.py: centrum zonder banden, lantaarnmodellen, extra paaltjes en nietjes
  const WG = DW[0], binnen = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xa = p[i] / 100, ya = p[i + 1] / 100, xb = p[j] / 100, yb = p[j + 1] / 100; if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) r = !r; } return r; };
  // streep in de strook die mod_wegdetail opnieuw tekent (evenwijdig aan de weg, binnen 3,8 m van het midden)
  const vervangen = (x, y, dx, dy) => { const l = Math.hypot(dx, dy) || 1; for (const [a, b, c, d] of WG.vervang) { const ux = (c - a) / 100, uy = (d - b) / 100, L = Math.hypot(ux, uy) || 1, px = x - a / 100, py = y - b / 100, t = (px * ux + py * uy) / L; if (t > -.2 && t < L + .2 && Math.abs(px * uy - py * ux) / L < 3.8 && Math.abs(dx * ux + dy * uy) / l / L > .95) return true; } return false; };

  // ---------- textuur voor alles wat plat ligt: bovenaan stroken die in de lengte doorlopen, daaronder losse plaatjes
  const TS = 1024, STR = { goot: [0, 176, 2], verf: [184, 280, 2], steen: [288, 344, 2], band: [352, 480, 2], rand: [488, 520, 2] }; // [v0, v1, meters per herhaling]
  const PL = { put: [0, 528, 176, 704], putv: [180, 528, 356, 704], kolk: [360, 528, 470, 704], klein: [474, 528, 562, 616], blad: [566, 528, 798, 704], blad2: [802, 528, 1024, 704], school: [0, 712, 512, 840], dertig: [516, 712, 644, 912], rol: [648, 712, 808, 872], pijl: [812, 712, 912, 912], P: [916, 712, 1016, 840], put2: [0, 846, 176, 1022], vuil: [180, 846, 436, 1022], steentjes: [440, 916, 700, 1022] };
  const bladKl = ['#7a5a2e', '#8d6b35', '#5d4426', '#a07b3c', '#6e6a35', '#4b3a24', '#94702f'];
  const blad = (g, x, y, n, sx, sy, a = 1) => { for (let i = 0; i < n; i++) { const r = Math.pow(rnd(), .7), t = rnd() * 6.3; g.save(); g.translate(x + Math.cos(t) * r * sx, y + Math.sin(t) * r * sy); g.rotate(rnd() * 6.3); g.globalAlpha = a * (.55 + rnd() * .45); g.fillStyle = bladKl[(rnd() * 7) | 0]; g.beginPath(); g.ellipse(0, 0, 3 + rnd() * 4.5, 1.4 + rnd() * 2.2, 0, 0, 7); g.fill(); g.restore(); } g.globalAlpha = 1; };
  const vlakDoek = doek(TS, TS, (g, W) => {
    const strook = (n, f) => { const [a, b] = STR[n]; g.save(); g.beginPath(); g.rect(0, a, W, b - a); g.clip(); g.translate(0, a); f(b - a); g.restore(); };
    // goot: twee streklagen klinkers langs de band, daarna vuil dat uitdooft op de rijbaan. y = 0 ligt tegen de band. 2 m lang, 34 cm breed
    strook('goot', h => { const m = h / .34, sb = W / 10; g.fillStyle = 'rgba(58,54,48,1)'; g.fillRect(0, 0, W, .215 * m); for (let r = 0; r < 2; r++) for (let i = -1; i < 11; i++) { const v = 128 + rnd() * 52, x = (i + (r ? .5 : 0)) * sb; if (i === 10 && r) continue; zaad = 991 + r * 77 + ((i + 10) % 10) * 13; const w = 128 + rnd() * 52; void v; g.fillStyle = `rgb(${w},${w * .975 | 0},${w * .945 | 0})`; g.fillRect(x + 1.5, (.008 + r * .104) * m, sb - 3, .094 * m); for (let k = 0; k < 26; k++) { g.fillStyle = rnd() < .6 ? 'rgba(40,36,30,.14)' : 'rgba(255,255,255,.12)'; g.fillRect(x + rnd() * sb, (.008 + r * .104 + rnd() * .09) * m, 2 + rnd() * 7, 1 + rnd() * 3); } }
      const z = g.createLinearGradient(0, 0, 0, h); z.addColorStop(0, 'rgba(34,30,24,.62)'); z.addColorStop(.12, 'rgba(40,36,30,.28)'); z.addColorStop(.6, 'rgba(48,44,37,.20)'); z.addColorStop(.75, 'rgba(48,44,37,.16)'); z.addColorStop(1, 'rgba(48,44,37,0)'); g.fillStyle = z; g.fillRect(0, 0, W, h);
      zaad = 5; for (let i = 0; i < 420; i++) { const y = Math.pow(rnd(), 2.2) * h; g.fillStyle = `rgba(${60 + rnd() * 60 | 0},${52 + rnd() * 50 | 0},${38 + rnd() * 34 | 0},${.5 * (1 - y / h)})`; g.fillRect(rnd() * W, y, 1 + rnd() * 5, 1 + rnd() * 3); } blad(g, W * .3, 8, 26, W * .2, 14); blad(g, W * .78, 6, 16, W * .12, 11); });
    // wegenverf: wit, afgesleten op de korrels
    strook('verf', h => { g.fillStyle = '#e4e3dc'; g.fillRect(0, 0, W, h); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { g.globalAlpha = .12 + rnd() * .5; g.fillRect(rnd() * W, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); } for (let i = 0; i < 46; i++) { const x = rnd() * W, y = rnd() * h, r = 8 + rnd() * 40; g.globalAlpha = .16; for (let k = 0; k < 40; k++) g.fillRect(x + (rnd() - .5) * r * 2, y + (rnd() - .5) * r, 2 + rnd() * 5, 1 + rnd() * 3); } g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .1; g.fillStyle = '#4c4a44'; for (let i = 0; i < 900; i++) g.fillRect(rnd() * W, rnd() * h, 2 + rnd() * 9, 1 + rnd() * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; });
    // witte klinkers (parkeervakken in bestrating)
    strook('steen', h => { g.fillStyle = 'rgba(70,66,60,.9)'; g.fillRect(0, 0, W, h); for (let i = 0; i < 10; i++) { const w = 196 + rnd() * 32; g.fillStyle = `rgb(${w},${w * .985 | 0},${w * .95 | 0})`; g.fillRect(i * W / 10 + 2, 2, W / 10 - 4, h - 4); } for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(60,56,48,${.05 + rnd() * .2})`; g.fillRect(rnd() * W, rnd() * h, 2 + rnd() * 6, 1 + rnd() * 3); } });
    // trottoirband van beton, voeg om de meter; onderste helft = voorkant met vuil, bovenste helft = bovenkant
    strook('band', h => { g.fillStyle = '#c9c5bb'; g.fillRect(0, 0, W, h); for (let i = 0; i < 9000; i++) { const v = 90 + rnd() * 140; g.fillStyle = `rgba(${v | 0},${v * .98 | 0},${v * .93 | 0},.22)`; g.fillRect(rnd() * W, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * h, r = 12 + rnd() * 34, z = g.createRadialGradient(x, y, 0, x, y, r); z.addColorStop(0, rnd() < .5 ? 'rgba(84,80,62,.25)' : 'rgba(60,56,50,.2)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      const z = g.createLinearGradient(0, h * .5, 0, h); z.addColorStop(0, 'rgba(50,46,38,0)'); z.addColorStop(.55, 'rgba(50,46,38,.25)'); z.addColorStop(1, 'rgba(38,35,28,.75)'); g.fillStyle = z; g.fillRect(0, h * .5, W, h * .5); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, h * .47, W, 5); for (const x of [0, W / 2]) { g.fillStyle = 'rgba(40,36,30,.85)'; g.fillRect(x - 3, 0, 6, h); g.fillRect(W - 3, 0, 3, h); g.fillStyle = 'rgba(70,84,44,.35)'; g.fillRect(x + 2, 0, 5, h * .5); } });
    strook('rand', h => { for (let i = 0; i < 700; i++) { const y = Math.pow(rnd(), 1.6) * h; g.fillStyle = `rgba(${70 + rnd() * 40 | 0},${78 + rnd() * 44 | 0},${36 + rnd() * 24 | 0},${.8 * (1 - y / h)})`; g.fillRect(rnd() * W, y, 2 + rnd() * 5, 1 + rnd() * 3); } });
    const in_ = (n, f) => { const [a, b, c, d] = PL[n]; g.save(); g.beginPath(); g.rect(a, b, c - a, d - b); g.clip(); g.translate(a, b); f(c - a, d - b); g.restore(); };
    const ijzer = (g, x, y, w, h) => { const z = g.createLinearGradient(x, y, x + w, y + h); z.addColorStop(0, '#5b5752'); z.addColorStop(.5, '#6d6863'); z.addColorStop(1, '#4f4a45'); return z; };
    const rond = (n, patroon) => in_(n, w => { const c = w / 2; g.fillStyle = '#8f8b82'; g.beginPath(); g.arc(c, c, c - 1, 0, 7); g.fill(); g.fillStyle = '#2b2825'; g.beginPath(); g.arc(c, c, c - 12, 0, 7); g.fill(); g.fillStyle = ijzer(g, 0, 0, w, w); g.beginPath(); g.arc(c, c, c - 16, 0, 7); g.fill(); g.save(); g.clip(); patroon(c, w); g.restore(); g.strokeStyle = 'rgba(20,18,16,.8)'; g.lineWidth = 2.5; g.beginPath(); g.arc(c, c, c - 26, 0, 7); g.stroke(); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '120,84,52' : '30,28,26'},.18)`; g.fillRect(rnd() * w, rnd() * w, 3 + rnd() * 5, 2 + rnd() * 3); } });
    rond('put', (c, w) => { for (let y = 18; y < w - 14; y += 12) for (let x = 18 + (y / 12 % 2) * 7; x < w - 14; x += 14) { g.fillStyle = 'rgba(150,146,138,.55)'; g.fillRect(x, y, 8, 5); g.fillStyle = 'rgba(16,14,12,.5)'; g.fillRect(x, y + 5, 8, 2.5); } g.fillStyle = '#1c1a18'; g.beginPath(); g.arc(c, w * .24, 5, 0, 7); g.arc(c, w * .76, 5, 0, 7); g.fill(); });
    rond('put2', c => { g.strokeStyle = 'rgba(155,150,142,.6)'; g.lineWidth = 5; for (let r = 14; r < c; r += 13) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); } g.fillStyle = 'rgba(20,18,16,.75)'; for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; g.beginPath(); g.arc(c + Math.cos(a) * 46, c + Math.sin(a) * 46, 5, 0, 7); g.fill(); } });
    in_('putv', w => { g.fillStyle = '#7f7b73'; g.fillRect(0, 0, w, w); g.fillStyle = '#272421'; g.fillRect(9, 9, w - 18, w - 18); g.fillStyle = ijzer(g, 0, 0, w, w); g.fillRect(13, 13, w - 26, w - 26); for (let y = 22; y < w - 22; y += 13) for (let x = 22; x < w - 22; x += 13) { g.save(); g.translate(x + 4, y + 4); g.rotate(((x + y) / 13 | 0) % 2 ? .8 : -.8); g.fillStyle = 'rgba(158,153,145,.6)'; g.fillRect(-5, -1.6, 10, 3.2); g.restore(); } g.fillStyle = '#171513'; g.fillRect(w / 2 - 10, 20, 20, 7); g.fillRect(w / 2 - 10, w - 27, 20, 7); });
    in_('kolk', (w, h) => { g.fillStyle = '#8a867d'; g.fillRect(0, 0, w, h); g.fillStyle = ijzer(g, 0, 0, w, h); g.fillRect(7, 7, w - 14, h - 14); g.fillStyle = '#0f0e0d'; for (let i = 0; i < 7; i++) { const y = 20 + i * (h - 34) / 7; g.beginPath(); g.roundRect(17, y, w - 34, 12, 5); g.fill(); } blad(g, w * .5, h * .5, 12, w * .5, h * .5); });
    in_('klein', w => { g.fillStyle = '#8b877e'; g.fillRect(4, 4, w - 8, w - 8); g.fillStyle = '#4c4844'; g.beginPath(); g.ellipse(w / 2, w / 2, w * .4, w * .33, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(160,155,146,.6)'; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, w / 2, w * .3, w * .23, 0, 0, 7); g.moveTo(w * .3, w * .5); g.lineTo(w * .7, w * .5); g.stroke(); });
    in_('blad', (w, h) => blad(g, w / 2, h / 2, 170, w * .48, h * .46)); in_('blad2', (w, h) => blad(g, w / 2, h / 2, 70, w * .48, h * .46));
    in_('vuil', (w, h) => { for (let i = 0; i < 900; i++) { const r = rnd(), t = rnd() * 6.3; g.fillStyle = `rgba(52,46,36,${.16 * (1 - r)})`; g.fillRect(w / 2 + Math.cos(t) * r * w * .48, h / 2 + Math.sin(t) * r * h * .48, 4 + rnd() * 16, 3 + rnd() * 8); } });
    const slijt = (w, h, n) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.globalAlpha = .15 + rnd() * .45; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
    const tekst = (t, x, y, px, sx = 1, sy = 1) => { g.save(); g.translate(x, y); g.scale(sx, sy); g.font = `700 ${px}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); }; g.fillStyle = '#e4e3dc';
    in_('school', (w, h) => { g.fillStyle = '#e4e3dc'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9); tekst('SCHOOLZONE', w / 2, h / 2 + 3, 74, 1, 1.12); slijt(w, h, 5200); });
    in_('dertig', (w, h) => { g.fillStyle = '#e4e3dc'; tekst('30', w / 2, h / 2 + 6, 104, 1, 1.9); slijt(w, h, 2600); });
    in_('P', (w, h) => { g.fillStyle = '#e4e3dc'; tekst('P', w / 2, h / 2 + 4, 104, 1.1, 1.2); slijt(w, h, 1800); });
    in_('pijl', (w, h) => { g.fillStyle = '#e4e3dc'; g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 14, 74); g.lineTo(w / 2 + 9, 74); g.lineTo(w / 2 + 9, h - 4); g.lineTo(w / 2 - 9, h - 4); g.lineTo(w / 2 - 9, 74); g.lineTo(14, 74); g.fill(); slijt(w, h, 1800); });
    in_('rol', (w, h) => { g.fillStyle = '#2f5d94'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#e4e3dc'; g.lineWidth = 9; rolstoel(g, w / 2, h / 2, w * .36); slijt(w, h, 5200); });
    in_('steentjes', (w, h) => { for (let i = 0; i < 90; i++) { const v = 110 + rnd() * 80; g.fillStyle = `rgba(${v},${v * .96 | 0},${v * .88 | 0},.9)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } });
  });
  function rolstoel(g, x, y, r) { g.save(); g.translate(x, y); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(-r * .18, -r * .95, r * .17, 0, 7); g.fill(); g.beginPath(); g.moveTo(-r * .18, -r * .62); g.lineTo(-r * .08, r * .12); g.lineTo(r * .48, r * .12); g.lineTo(r * .7, r * .78); g.moveTo(-r * .14, -r * .24); g.lineTo(r * .36, -r * .24); g.stroke(); g.beginPath(); g.arc(-r * .12, r * .42, r * .52, -2.3, 1.1, true); g.stroke(); g.restore(); }
  const vlakTex = textuur(vlakDoek, true); await adem();

  // ---------- verkeersborden: standaard RVV, zelf getekend. Rooster van 8 x 8 vakken; plaatsnaamborden 2 vakken breed
  const VK = mobiel ? 128 : 192, BA = {}; let nv = 0;
  const vakken = [...new Set(R.bord.flatMap(p => p[4].flatMap(b => b[3] ? [b[0], 'O:' + b[3]] : [b[0]])))];
  const breed = c => /^H/.test(c); vakken.sort((a, b) => breed(b) - breed(a));
  const bordDoek = doek(VK * 8, VK * 8, (g, W) => {
    const BL = '#1c4f9c', RO = '#c01a1f', W_ = '#f4f4f0', ZW = '#141414', V = 100;
    const rondje = (r, k) => { g.fillStyle = k; g.beginPath(); g.arc(50, 50, r, 0, 7); g.fill(); }, vierk = (k, r = 6) => { g.fillStyle = W_; g.beginPath(); g.roundRect(2, 2, 96, 96, r); g.fill(); g.fillStyle = k; g.beginPath(); g.roundRect(4.5, 4.5, 91, 91, r - 1); g.fill(); };
    const drie = (op, d) => { g.save(); if (op) { g.translate(0, 100); g.scale(1, -1); } g.fillStyle = RO; g.lineJoin = 'round'; g.strokeStyle = RO; g.lineWidth = 6; g.beginPath(); g.moveTo(5, 11); g.lineTo(95, 11); g.lineTo(50, 89); g.closePath(); g.fill(); g.stroke(); g.fillStyle = W_; g.strokeStyle = W_; g.lineWidth = 3; g.beginPath(); g.moveTo(19, 19); g.lineTo(81, 19); g.lineTo(50, 72.5); g.closePath(); g.fill(); g.stroke(); g.restore(); if (d) { g.fillStyle = g.strokeStyle = ZW; d(); } };
    const T = (t, x, y, p, k, max) => { g.fillStyle = k; g.font = `700 ${p}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
    const fiets = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 3.6; g.lineCap = 'round'; g.beginPath(); g.arc(-15, 7, 11, 0, 7); g.moveTo(26, 7); g.arc(15, 7, 11, 0, 7); g.moveTo(-15, 7); g.lineTo(-7, -10); g.lineTo(9, -10); g.lineTo(-1, 7); g.lineTo(-15, 7); g.moveTo(-1, 7); g.lineTo(-9, -15); g.moveTo(-13, -15); g.lineTo(-4, -15); g.moveTo(15, 7); g.lineTo(8, -16); g.lineTo(14, -17); g.stroke(); g.restore(); };
    const brom = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(-15, 8, 8, 0, 7); g.moveTo(24, 8); g.arc(16, 8, 8, 0, 7); g.moveTo(16, 8); g.lineTo(10, -14); g.lineTo(17, -14); g.stroke(); g.beginPath(); g.moveTo(-20, -5); g.lineTo(-4, -5); g.lineTo(0, 4); g.lineTo(12, 4); g.lineTo(12, 9); g.lineTo(-14, 9); g.closePath(); g.fill(); g.restore(); };
    const mens = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.arc(1, -27, 5.5, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, -16); g.lineTo(-1, 4); g.stroke(); g.lineWidth = 4.6; g.beginPath(); g.moveTo(-1, 4); g.lineTo(9, 25); g.moveTo(-1, 4); g.lineTo(-9, 25); g.moveTo(0, -14); g.lineTo(11, -2); g.moveTo(0, -14); g.lineTo(-10, -1); g.stroke(); g.restore(); };
    const pijl = (x, y, hoek, s) => { g.save(); g.translate(x, y); g.rotate(hoek); g.scale(s, s); g.beginPath(); g.moveTo(0, -34); g.lineTo(19, -10); g.lineTo(7, -10); g.lineTo(7, 32); g.lineTo(-7, 32); g.lineTo(-7, -10); g.lineTo(-19, -10); g.closePath(); g.fill(); g.restore(); };
    const snel = (n, x = 50, y = 50, s = 1) => { g.save(); g.translate(x - 50 * s, y - 50 * s); g.scale(s, s); rondje(48, RO); rondje(36, W_); T(n, 50, 53, 45, ZW); g.restore(); }, eind = (n, x = 50, y = 50, s = 1) => { g.save(); g.translate(x - 50 * s, y - 50 * s); g.scale(s, s); rondje(48, '#8a8a88'); rondje(45.5, W_); T(n, 50, 53, 45, '#8a8a88'); g.strokeStyle = '#555'; g.lineWidth = 3; for (const o of [-9, -3, 3, 9]) { g.beginPath(); g.moveTo(22 + o, 78 + o); g.lineTo(78 + o, 22 + o); g.stroke(); } g.restore(); };
    const parkVerbod = (x = 50, y = 50, s = 1) => { g.save(); g.translate(x - 50 * s, y - 50 * s); g.scale(s, s); rondje(48, RO); rondje(38, BL); g.strokeStyle = RO; g.lineWidth = 9; g.beginPath(); g.moveTo(23, 23); g.lineTo(77, 77); g.stroke(); g.restore(); };
    const zone = f => { g.fillStyle = '#55585a'; g.fillRect(12, 0, 76, 100); g.fillStyle = W_; g.fillRect(13.2, 1.2, 73.6, 97.6); f(); };
    const TEK = {
      A1: n => snel(n), A1Z: n => zone(() => { snel(n, 50, 38, .68); T('ZONE', 50, 86, 17, ZW); }), A2: n => eind(n), A2Z: n => zone(() => { eind(n || '30', 50, 38, .68); T('ZONE', 50, 86, 17, '#8a8a88'); }),
      B1: () => { g.save(); g.translate(50, 50); g.rotate(PI / 4); for (const [r, k] of [[34, '#222'], [33, W_], [24, '#f2b90f']]) { g.fillStyle = k; g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, 5); g.fill(); } g.restore(); },
      B4: () => drie(1, () => { g.lineWidth = 9; g.beginPath(); g.moveTo(50, 80); g.lineTo(50, 42); g.stroke(); g.beginPath(); g.moveTo(50, 32); g.lineTo(60, 47); g.lineTo(40, 47); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(34, 64); g.lineTo(50, 64); g.stroke(); }), B5: () => drie(1, () => { g.lineWidth = 9; g.beginPath(); g.moveTo(50, 80); g.lineTo(50, 42); g.stroke(); g.beginPath(); g.moveTo(50, 32); g.lineTo(60, 47); g.lineTo(40, 47); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(50, 64); g.lineTo(66, 64); g.stroke(); }), B6: () => drie(0),
      C1: () => { rondje(48, RO); rondje(38, W_); }, C2: () => { rondje(48, RO); g.fillStyle = W_; g.fillRect(16, 41, 68, 18); }, C3: () => { vierk(BL); g.fillStyle = W_; pijl(50, 50, 0, 1.15); }, C7: () => { rondje(48, RO); rondje(38, W_); g.fillStyle = ZW; g.fillRect(24, 36, 33, 24); g.fillRect(60, 43, 15, 17); g.beginPath(); g.arc(34, 63, 5.5, 0, 7); g.arc(66, 63, 5.5, 0, 7); g.fill(); },
      D2RO: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = W_; pijl(50, 50, PI * .75, 1.05); }, D2LO: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = W_; pijl(50, 50, -PI * .75, 1.05); }, D4: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = W_; pijl(50, 50, 0, 1.05); }, D5: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = W_; pijl(50, 50, -PI / 2, 1.05); },
      E1: () => parkVerbod(), E1Z: () => zone(() => { parkVerbod(50, 38, .68); T('ZONE', 50, 86, 17, ZW); }), E4: () => { vierk(BL); T('P', 50, 54, 80, W_); }, E6: () => { vierk(BL); T('P', 27, 28, 38, W_); g.fillStyle = g.strokeStyle = W_; g.lineWidth = 6; rolstoel(g, 58, 60, 27); }, E8c: () => { vierk(BL); T('P', 28, 30, 42, W_); g.fillStyle = g.strokeStyle = W_; g.fillRect(42, 62, 38, 12); g.fillRect(50, 53, 22, 10); g.beginPath(); g.arc(50, 76, 5, 0, 7); g.arc(72, 76, 5, 0, 7); g.fill(); g.lineWidth = 3.5; g.beginPath(); g.moveTo(42, 68); g.bezierCurveTo(22, 70, 26, 92, 40, 90); g.stroke(); },
      G7: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = g.strokeStyle = W_; mens(50, 52, 1.12); }, G11: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = g.strokeStyle = W_; fiets(50, 53, 1.25); }, G12a: () => { rondje(48, W_); rondje(46, BL); g.fillStyle = g.strokeStyle = W_; fiets(50, 34, .92); brom(50, 68, 1); },
      J4: () => drie(1, () => { g.lineWidth = 7; g.beginPath(); g.moveTo(46, 82); g.bezierCurveTo(46, 66, 60, 66, 57, 54); g.bezierCurveTo(55, 46, 46, 48, 47, 38); g.stroke(); }), J8: () => drie(1, () => { g.lineWidth = 8; g.beginPath(); g.moveTo(36, 48); g.lineTo(64, 76); g.moveTo(64, 48); g.lineTo(36, 76); g.stroke(); }),
      J13: () => { for (const [a, w, k] of [[1, 15, '#111'], [1, 13.6, W_], [0, 0, 0]]) if (a) for (const s of [1, -1]) { g.save(); g.translate(50, 50); g.scale(1, s); g.rotate(.52); g.fillStyle = k; g.fillRect(-49, -w / 2, 98, w); if (k === W_) { g.fillStyle = RO; g.fillRect(-49, -w / 2, 17, w); g.fillRect(32, -w / 2, 17, w); } g.restore(); } },
      J21: () => drie(1, () => { mens(42, 64, .62); mens(59, 68, .5); }), J24: () => drie(1, () => fiets(50, 66, .72)), J37: () => drie(1, () => { g.beginPath(); g.moveTo(45, 38); g.lineTo(55, 38); g.lineTo(52.5, 66); g.lineTo(47.5, 66); g.fill(); g.beginPath(); g.arc(50, 76, 4.6, 0, 7); g.fill(); }), J38: () => drie(1, () => { g.beginPath(); g.moveTo(24, 78); g.quadraticCurveTo(36, 78, 41, 66); g.quadraticCurveTo(50, 50, 59, 66); g.quadraticCurveTo(64, 78, 76, 78); g.fill(); }),
      L8: () => { vierk(BL); g.fillStyle = W_; g.fillRect(43, 32, 14, 56); g.fillStyle = W_; g.fillRect(21, 12, 58, 21); g.fillStyle = RO; g.fillRect(23, 14, 54, 17); } };
    g.fillStyle = '#9a9d9f'; g.fillRect(0, 0, W, W);
    for (const c of vakken) { const b = breed(c) ? 2 : 1; if (b === 2 && nv % 8 === 7) nv++; const kx = nv % 8, ky = nv / 8 | 0; nv += b; BA[c] = [kx / 8, 1 - (ky + 1) / 8, (kx + b) / 8, 1 - ky / 8]; g.save(); g.translate(kx * VK, ky * VK); g.scale(VK / V, VK / V); g.beginPath(); g.rect(0, 0, 100 * b, 100); g.clip(); g.clearRect(0, 0, 100 * b, 100);
      const [q, p] = c.split('|');
      if (breed(c)) { g.fillStyle = W_; g.beginPath(); g.roundRect(3, 14, 194, 72, 6); g.fill(); g.fillStyle = BL; g.beginPath(); g.roundRect(6, 17, 188, 66, 5); g.fill(); T('Krabbendijke', 100, 42, 28, W_, 176); T('Reimerswaal', 100, 67, 15, W_); if (q === 'H2') { g.strokeStyle = RO; g.lineWidth = 9; g.beginPath(); g.moveTo(10, 80); g.lineTo(190, 20); g.stroke(); } }
      else if (c.startsWith('O:')) { const w = c.slice(2).split(' '), r = ['']; for (const t of w) (r[r.length - 1] + ' ' + t).length > 15 && r[r.length - 1] ? r.push(t) : r[r.length - 1] = (r[r.length - 1] + ' ' + t).trim(); const h = Math.min(60, 12 + r.length * 15); g.fillStyle = '#333'; g.fillRect(1, 1, 98, h); g.fillStyle = W_; g.fillRect(2.4, 2.4, 95.2, h - 2.8); r.slice(0, 4).forEach((t, i) => T(t, 50, 2 + (i + .5) * (h - 4) / Math.min(4, r.length) + 1, 13.5, ZW, 90)); }
      else if (TEK[q]) TEK[q](p); g.restore(); }
  });
  const bordTex = textuur(bordDoek); await adem();

  // ---------- straatnaamborden: wit op blauw
  const NB = {}, namen = [...new Set(NAMEN.map(o => o[0]))].sort(), NK = 4, NR = Math.max(1, Math.ceil(namen.length / NK));
  const naamTex = textuur(doek(1024, Math.min(2048, NR * 56), (g, W, H) => { const h = H / NR, w = W / NK; namen.forEach((n, i) => { const x = (i % NK) * w, y = (i / NK | 0) * h; NB[n] = [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H]; g.fillStyle = '#eceff0'; g.fillRect(x, y, w, h); g.fillStyle = '#17458f'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = '#f5f6f4'; g.textAlign = 'center'; g.textBaseline = 'middle'; const d = n.length > 17 ? n.split(' ') : [n], half = Math.ceil(d.length / 2), r = d.length > 1 ? [d.slice(0, d.length > 2 ? d.length - 1 : 1).join(' '), d.slice(d.length > 2 ? d.length - 1 : 1).join(' ')] : [n]; void half; const px = r.length > 1 ? h * .36 : h * .5; g.font = `600 ${px}px Arial, Helvetica, sans-serif`; r.forEach((t, k) => g.fillText(t, x + w / 2, y + h * (r.length > 1 ? .3 + k * .4 : .53), w - 16)); }); }));

  // ---------- vormen: cilinders en blokken met vertexkleuren. x = vooruit, y = omhoog, z = rechts
  class Vorm { constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
    cil(a, b, r0, r1, seg, k, dop = true) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), u = d.clone().divideScalar(l), h = Math.abs(u.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(u, h).normalize(), t = new THREE.Vector3().crossVectors(u, s), o = this.p.length / 3; for (let i = 0; i <= seg; i++) { const w = i / seg * 2 * PI, q = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); for (const [r, f] of [[r0, 0], [r1, 1]]) { this.p.push(A.x + q.x * r + d.x * f, A.y + q.y * r + d.y * f, A.z + q.z * r + d.z * f); this.n.push(q.x, q.y, q.z); this.c.push(...k); } if (i < seg) { const j = o + i * 2; this.i.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } }
      if (dop && r1 > .004) { const m = this.p.length / 3; this.p.push(b[0], b[1], b[2]); this.n.push(u.x, u.y, u.z); this.c.push(...k); for (let i = 0; i <= seg; i++) { const w = i / seg * 2 * PI, q = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); this.p.push(b[0] + q.x * r1, b[1] + q.y * r1, b[2] + q.z * r1); this.n.push(u.x, u.y, u.z); this.c.push(...k); if (i < seg) this.i.push(m, m + 1 + i, m + 2 + i); } } return this; }
    // Zes ingekorte vlakken. Hergebruik hun 24 hoekpunten voor de twaalf
    // afschuiningen en de acht hoekjes, met doorlopende normalen langs de rand.
    rond(x,y,z,h,k,T,r) {
      const hoek=[], basis=this.p.length/3, hout=k[0]>k[1]*1.3 && k[1]>k[2]*1.25;
      const ids=Array.from({length:8},()=>[]);
      for(let bits=0;bits<8;bits++){
        const tek=[0,1,2].map(a=>bits&(1<<a) ? 1 : -1);
        const kras=hout && (basis*3+bits*7)%17<2 ? 1.52:1;
        for(let as=0;as<3;as++){
          const d=tek.map((s,i)=>s*(h[i]-(i===as ? 0 : r*kras))),n=[0,0,0];
          n[as]=tek[as];const p=T(...d);
          ids[bits][as]=basis+hoek.length;hoek.push(d);
          if(hout){
            const lang=h.indexOf(Math.max(...h)),id=this.p.length/3;
            this.nerf??=[];
            this.nerf[id]=[d[lang],d[(lang+1)%3]+d[(lang+2)%3]*.71,basis+1];
          }
          this.p.push(x+p[0],y+p[1],z+p[2]);this.n.push(...T(...n));
          const f=hout ? (kras>1?.8:1+Math.sin(bits*13+basis)*.05) : 1;
          this.c.push(k[0]*f,k[1]*f,k[2]*f);
        }
      }
      const vlak=(a,b,c,d)=>{
        const p=hoek[a-basis], q=hoek[b-basis], t=hoek[c-basis];
        let kant=0;
        for(let i=0;i<3;i++){const u=(i+1)%3,v=(i+2)%3;kant+=p[i]*((q[u]-p[u])*(t[v]-p[v])-(q[v]-p[v])*(t[u]-p[u]));}
        if(kant>0){this.i.push(a,b,c);if(d!==undefined)this.i.push(a,c,d);}
        else {this.i.push(a,c,b);if(d!==undefined)this.i.push(a,d,c);}
      };
      for(let as=0;as<3;as++){
        const u=(as+1)%3,v=(as+2)%3;
        for(const a of [0,1<<as])vlak(ids[a][as],ids[a|1<<u][as],ids[a|1<<u|1<<v][as],ids[a|1<<v][as]);
        for(let a=0;a<8;a++)if(!(a&(1<<as))){
          const b=a|1<<as;
          vlak(ids[a][u],ids[b][u],ids[b][v],ids[a][v]);
        }
      }
      for(const q of ids)vlak(...q);
      return this;
    }
    blok(x, y, z, lx, ly, lz, k, draai = 0, kantel = 0, top = 1) { const c = Math.cos(draai), s = Math.sin(draai), e = Math.cos(kantel), f = Math.sin(kantel), T = (a, b, d) => { const X = a * e - b * f, Y = a * f + b * e; return [X * c + d * s, Y, -X * s + d * c]; }, h = [lx / 2, ly / 2, lz / 2];
      const dun=Math.min(lx,ly,lz),lang=Math.max(lx,ly,lz);
      if(top===1 && dun>=.026 && lang>=.23 && lang<4 && (!mobiel||lang>.5))
        return this.rond(x,y,z,h,k,T,Math.min(.018,dun*.17,lang*.024));
      for (const [as, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { if (as === 1 && sg < 0 && y - ly / 2 < .02) continue; const u = (as + 1) % 3, v = (as + 2) % 3, o = this.p.length / 3, N = [0, 0, 0]; N[as] = sg; const n = T(...N); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[as] = sg * h[as]; q[u] = a * h[u]; q[v] = b * h[v]; if (q[1] > 0) { q[0] *= top; q[2] *= top; } const w = T(...q); this.p.push(w[0] + x, w[1] + y, w[2] + z); this.n.push(...n); this.c.push(...k); } sg > 0 ? this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) : this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); } return this; }
    pijp(pt, r, seg, k) { for (let i = 0; i + 1 < pt.length; i++) this.cil(pt[i], pt[i + 1], r, r, seg, k, i + 2 === pt.length); return this; }
    bol(x, y, z, r, k, n = 8, half = false, sy = 1) { const o = this.p.length / 3, m = Math.max(3, n / 2 | 0); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI, b = (half ? j / m * .5 : j / m) * PI, q = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; this.p.push(x + q[0] * r, y + q[1] * r * sy, z + q[2] * r); this.n.push(...q); this.c.push(...k); if (j < m && i < n) { const e = o + j * (n + 1) + i; this.i.push(e, e + 1, e + n + 1, e + 1, e + n + 2, e + n + 1); } } return this; } }
  // verzamelen per kaartblok: geplaatste vormen worden een mesh
  // Groepeer vaste straatdelen per materiaal en afstand. Houd borden en
  // transparante markering apart. De afstanden in VER blijven ongewijzigd.
  const straatVak = {ding:176, kop:400, mast:400, band:220, plat:210, bord:216, naam:182};
  const groepen = new Map(), groep = (soort, x, y, maat) => { if (!mobiel) maat = straatVak[soort] || maat; const k = soort + Math.floor(x / maat) + ',' + Math.floor(y / maat); let g = groepen.get(k); if (!g) groepen.set(k, g = { soort, p: [], n: [], c: [], u: [], i: [] }); return g; };
  const zet = (g, v, x, y, z, h = 0, s = 1, f = 1) => { const X = K.wx(x), Z = K.wz(y), c = Math.cos(h) * s, q = Math.sin(h) * s, o = g.p.length / 3, P = v.p, N = v.n; for (let i = 0; i < P.length; i += 3) { g.p.push(X + P[i] * c + P[i + 2] * q, z + P[i + 1] * s, Z - P[i] * q + P[i + 2] * c); const a = N[i] * c + N[i + 2] * q, b = -N[i] * q + N[i + 2] * c, d = N[i + 1] * s; g.n.push(a / s, d / s, b / s); if(g.soort==='mast')(g.hoog??=[]).push(P[i+1]*s);
      if(g.soort==='ding'&&v.nerf?.[i/3]){g.nerf??=[];g.nerf[g.p.length/3-1]=v.nerf[i/3];} const w = P[i + 1] < .12 ? .72 * f : f; g.c.push(v.c[i] * w, v.c[i + 1] * w, v.c[i + 2] * w); } for (const i of v.i) g.i.push(o + i); };
  // vierhoek met textuur: a b c d in kaartmeters [x,y,z]
  const vier = (g, a, b, c, d, n, uv, k) => { const o = g.p.length / 3; for (const [q, u, v] of [[a, uv[0], uv[1]], [b, uv[2], uv[1]], [c, uv[2], uv[3]], [d, uv[0], uv[3]]]) { g.p.push(K.wx(q[0]), q[2], K.wz(q[1])); g.n.push(n[0], n[2], -n[1]); g.u.push(u, v); g.c.push(k[0], k[1], k[2]); } g.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };

  const STAAL = kl('#8b9092'), GRIJS = kl('#6d7376'), ZWART = kl('#1d2124'), ANTR = kl('#2b3136'), GROEN = kl('#2f4a38'), HOUT = kl('#8d7355'), HOUT2 = kl('#6f5a42'), BETON = kl('#a9a59b'), ROOD = kl('#a8231f'), BLAUW = kl('#2a5a9e'), GEEL = kl('#d8a21e'), WITK = kl('#dcdcd6'), LGROEN = kl('#5f8f3a'), ORANJE = kl('#cf6a1c'), RVS = kl('#a7adb0'), ROEST = kl('#6a4d3f'), AARDE = kl('#4a3d2f'), RUBBER = kl('#3a3b3c'), LAMP = kl('#c4c8c8');
  const MODEL = { // [vaste vorm, lampkop (gloeit 's nachts), hoogte van de lamp, kegel]
    // Dorpsstraat: stalen mast in twee dikten met zwanenhals en lange platte kop (naar foto uit 2012)
    lampD(h) { const v = new Vorm(), k = new Vorm(), t = h - 1.1; v.cil([0, 0, 0], [0, 1.5, 0], .085, .085, 9, GRIJS).cil([0, 1.5, 0], [0, 1.56, 0], .085, .062, 9, GRIJS).cil([0, 1.56, 0], [0, t, 0], .062, .04, 8, STAAL).blok(.078, .75, 0, .012, .34, .09, keer(GRIJS, .8)).pijp([[0, t, 0], [.03, t + .45, 0], [.16, t + .8, 0], [.42, t + 1, 0], [.95, t + 1.07, 0]], .028, 6, STAAL); v.blok(1.27, t + 1.13, 0, .72, .09, .2, LAMP, 0, .09, .72); k.blok(1.3, t + 1.075, 0, .5, .02, .14, WIT, 0, .09); return [v, k]; },
    // woonstraat: conische mast met korte uithouder en LED-kop
    lampW(h, mast = STAAL, kop = LAMP) { const v = new Vorm(), k = new Vorm(), t = h - 1.3; v.cil([0, 0, 0], [0, 1.3, 0], .072, .068, 8, mast).cil([0, 1.3, 0], [0, t, 0], .055, .036, 8, mast).blok(.07, .7, 0, .012, .3, .075, keer(mast, .8)).pijp([[0, t, 0], [.04, t + .6, 0], [.19, t + 1.05, 0], [.47, t + 1.3, 0], [.86, t + 1.36, 0]], .027, 6, mast); v.blok(1.1, t + 1.38, 0, .52, .085, .24, kop, 0, .06, .72); k.blok(1.13, t + 1.33, 0, .34, .016, .17, WIT, 0, .06); return [v, k]; },
    lampWz(h) { return MODEL.lampW(h, kl('#262b2e'), kl('#4a5054')); },
    lampC(h) { const v = new Vorm(), k = new Vorm(), D = kl('#24282b'), t = h - .62; v.cil([0, 0, 0], [0, 1.05, 0], .074, .07, 10, D).cil([0, 1.05, 0], [0, 1.12, 0], .085, .05, 10, D).cil([0, 1.12, 0], [0, t, 0], .048, .04, 8, D).cil([0, t, 0], [0, t + .07, 0], .06, .13, 10, D); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, c = Math.cos(a), s = Math.sin(a); v.cil([c * .124, t + .06, s * .124], [c * .15, h - .03, s * .15], .009, .009, 4, D, false); } v.cil([0, h - .06, 0], [0, h, 0], .16, .38, 18, D).cil([0, h, 0], [0, h + .035, 0], .38, .36, 18, D).cil([0, h + .035, 0], [0, h + .1, 0], .09, .03, 8, D); k.cil([0, t + .065, 0], [0, h - .05, 0], .112, .14, 10, kl('#c3cbcc'), false); return [v, k]; },
    paalz() { const v = new Vorm(), D = kl('#2a2e31'); v.cil([0, 0, 0], [0, .86, 0], .062, .055, 10, D, false).bol(0, .86, 0, .055, D, 10, true, .9).cil([0, .74, 0], [0, .78, 0], .064, .064, 10, keer(D, 1.6), false); return [v]; },
    bakz() { const v = new Vorm(), D = kl('#212426'); v.blok(0, .48, 0, .42, .96, .42, D).blok(0, .99, 0, .45, .07, .45, RVS).blok(0, 1.035, 0, .34, .02, .34, ZWART).blok(.213, .78, 0, .012, .17, .3, ZWART).blok(.214, .48, -.17, .006, .9, .035, RVS).blok(.214, .48, .17, .006, .9, .035, RVS); return [v]; },
    // parkeerplaats Vlierbessestraat: rechte mast met twee koppen
    lamp2(h) { const v = new Vorm(), k = new Vorm(); v.cil([0, 0, 0], [0, h, 0], .075, .042, 8, STAAL).cil([-.62, h + .03, 0], [.62, h + .03, 0], .024, .024, 6, STAAL); for (const s of [-1, 1]) { v.blok(s * .86, h + .08, 0, .56, .055, .2, LAMP, 0, s * .06, .85); k.blok(s * .9, h + .036, 0, .34, .014, .15, WIT, 0, s * .06); } return [v, k]; },
    // nieuwbouw: mast met kegelkap op de top
    lampK(h) { const v = new Vorm(), k = new Vorm(); v.cil([0, 0, 0], [0, h - .42, 0], .058, .038, 8, GRIJS).cil([0, h - .06, 0], [0, h + .04, 0], .29, .1, 14, GRIJS).cil([0, h - .1, 0], [0, h - .06, 0], .27, .29, 14, keer(GRIJS, .8)); k.cil([0, h - .42, 0], [0, h - .1, 0], .075, .17, 12, WIT); return [v, k]; },
    // plein: zwarte paal met lantaarn (naar foto van het plein)
    lampP(h) { const v = new Vorm(), k = new Vorm(); v.cil([0, 0, 0], [0, .9, 0], .1, .085, 10, ZWART).cil([0, .9, 0], [0, .98, 0], .11, .07, 10, ZWART).cil([0, .98, 0], [0, h - .6, 0], .052, .04, 8, ZWART).cil([0, h - .6, 0], [0, h - .52, 0], .09, .15, 8, ZWART).cil([0, h - .06, 0], [0, h + .14, 0], .3, .06, 8, ZWART).cil([0, h + .14, 0], [0, h + .26, 0], .03, .01, 6, ZWART); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; v.cil([Math.cos(a) * .15, h - .52, Math.sin(a) * .15], [Math.cos(a) * .24, h - .06, Math.sin(a) * .24], .012, .012, 4, ZWART, false); } k.cil([0, h - .52, 0], [0, h - .06, 0], .13, .215, 8, WIT, false); return [v, k]; },
    // doorgaande weg en grote pleinen
    lampR(h) { const v = new Vorm(), k = new Vorm(); v.cil([0, 0, 0], [0, h, 0], .1, .045, 9, STAAL).blok(.092, .8, 0, .014, .4, .1, keer(STAAL, .8)).pijp([[0, h - .05, 0], [.5, h + .12, 0], [1.3, h + .22, 0]], .03, 6, STAAL).blok(1.62, h + .26, 0, .7, .07, .28, LAMP, 0, .09, .85); k.blok(1.68, h + .207, 0, .45, .014, .2, WIT, 0, .09); return [v, k]; },
    // lichtmast sportveld
    lampS(h) { const v = new Vorm(), k = new Vorm(); v.cil([0, 0, 0], [0, h, 0], .17, .08, 9, STAAL).blok(0, h - .1, 0, .1, .1, 1.6, STAAL); for (const z of [-.55, .55]) { v.blok(.16, h + .12, z, .3, .42, .5, GRIJS, 0, -.5); k.blok(.31, h + .04, z, .02, .36, .44, WIT, 0, -.5); } return [v, k]; },
    buis(h) { const v = new Vorm(); v.cil([0, 0, 0], [0, h, 0], .026, .026, 7, STAAL); return [v]; },
    bank() { const v = new Vorm(); for (const z of [-.68, .68]) v.blok(-.02, .2, z, .4, .4, .07, ANTR).blok(-.24, .62, z, .05, .5, .06, ANTR, 0, .2); for (let i = 0; i < 4; i++) v.blok(.15 - i * .115, .43, 0, .1, .035, 1.8, keer(HOUT, .9 + i * .06)); for (let i = 0; i < 3; i++) v.blok(-.225 - i * .028, .56 + i * .125, 0, .032, .1, 1.8, keer(HOUT, .95 + i * .05), 0, .2); return [v]; },
    bankbeton() { const v = new Vorm(); v.blok(0, .22, 0, .5, .44, 2.2, BETON); return [v]; },
    picknick() { const v = new Vorm(); for (let i = 0; i < 5; i++) v.blok(-.28 + i * .14, .74, 0, .125, .04, 1.8, keer(HOUT, .85 + (i % 3) * .08)); for (const x of [-.72, .72]) for (const d of [-.07, .07]) v.blok(x + d, .44, 0, .12, .04, 1.8, HOUT); for (const z of [-.6, .6]) { v.blok(0, .4, z, 1.6, .08, .05, HOUT2); for (const s of [-1, 1]) v.blok(s * .36, .37, z + .03, .09, .8, .05, HOUT2, 0, s * .42); } return [v]; },
    bak() { const v = new Vorm(); v.cil([-.24, 0, 0], [-.24, 1.12, 0], .03, .03, 6, STAAL).blok(0, .74, 0, .36, .66, .42, GROEN, 0, 0, 1.06).blok(0, 1.09, 0, .4, .04, .46, keer(GROEN, .7)).blok(.19, .95, 0, .02, .13, .3, ZWART); return [v]; },
    bakrond() { const v = new Vorm(); v.cil([0, .06, 0], [0, .86, 0], .25, .25, 14, ROEST).cil([0, .86, 0], [0, .9, 0], .27, .27, 14, ANTR).cil([0, .9, 0], [0, .905, 0], .15, .15, 12, ZWART); return [v]; },
    nietje() { const v = new Vorm(); v.pijp([[0, 0, -.35], [0, .72, -.35], [0, .8, -.27], [0, .8, .27], [0, .72, .35], [0, 0, .35]], .024, 6, RVS); return [v]; },
    klem() { const v = new Vorm(); v.blok(0, .03, 0, .06, .05, 2.4, STAAL); for (let i = 0; i < 6; i++) { const z = -1 + i * .4; for (const d of [-.05, .05]) v.pijp([[-.2, .04, z + d], [0, .42, z + d], [.24, .04, z + d]], .009, 4, STAAL); } return [v]; },
    // paaltjes: kunststof met rode banden (foto Dorpsstraat), hardhout, betonnen poer (foto plein)
    paal() { const v = new Vorm(), R_ = kl('#b5342a'), Z = kl('#2a2725'); v.blok(0, .45, 0, .15, .9, .15, Z).blok(0, .93, 0, .15, .06, .15, Z, 0, 0, .7).blok(0, .74, 0, .154, .03, .154, R_).blok(0, .84, 0, .154, .03, .154, R_); return [v]; },
    paalhout() { const v = new Vorm(); v.blok(0, .4, 0, .14, .8, .14, HOUT2).blok(0, .815, 0, .14, .03, .14, HOUT2, 0, 0, .75); return [v]; },
    poer() { const v = new Vorm(); v.cil([0, 0, 0], [0, .42, 0], .13, .12, 10, BETON, false).bol(0, .42, 0, .12, BETON, 10, true, .8); return [v]; },
    paalrw() { const v = new Vorm(); v.cil([0, 0, 0], [0, .95, 0], .05, .05, 8, WITK); for (const y of [.35, .6, .85]) v.cil([0, y, 0], [0, y + .11, 0], .053, .053, 8, ROOD, false); return [v]; },
    kast() { const v = new Vorm(), G = kl('#7d857c'); v.blok(0, .05, 0, .36, .1, .92, BETON).blok(0, .62, 0, .34, 1.06, .9, G).blok(0, 1.17, 0, .4, .05, .96, keer(G, .88)).blok(.172, .62, 0, .006, 1, .012, keer(G, .55)).blok(.175, .66, .08, .016, .1, .03, ZWART); return [v]; },
    trafo() { const v = new Vorm(), G = kl('#6f7a6d'); v.blok(0, .85, 0, 1.6, 1.7, 2.4, G).blok(0, 1.76, 0, 1.75, .12, 2.55, keer(G, .85)); for (const z of [-.6, .6]) v.blok(.805, .85, z, .01, 1.4, 1.1, keer(G, .92)); return [v]; },
    glasbak() { const v = new Vorm(); v.blok(0, .75, 0, 1.15, 1.5, 1.35, GROEN, 0, 0, .92).blok(0, 1.54, 0, .9, .1, 1.1, keer(GROEN, .75)); for (const [z, k] of [[-.32, WITK], [.32, LGROEN]]) { v.cil([.5, 1.15, z], [.6, 1.13, z], .13, .13, 12, ZWART); v.blok(.555, .8, z, .02, .2, .36, k); } return [v]; },
    ondergronds() { const v = new Vorm(); v.blok(0, .02, 0, 1.9, .04, 1.9, RVS).blok(0, .62, 0, .62, 1.16, .7, ANTR, 0, 0, .94).blok(.3, .98, 0, .05, .34, .46, RVS, 0, .18); return [v]; },
    brievenbus() { const v = new Vorm(), O = kl('#c8501c'); v.blok(0, .3, 0, .12, .6, .3, ANTR).blok(0, 1, 0, .44, .86, .6, O).cil([0, 1.4, -.3], [0, 1.4, .3], .22, .22, 10, O).blok(.225, 1.24, 0, .012, .05, .44, ZWART).blok(.225, .95, 0, .008, .22, .16, WITK); return [v]; },
    kliko() { const v = new Vorm(), G = kl('#3b3f41'); v.blok(0, .5, 0, .48, .92, .46, G, 0, 0, 1.18).blok(.02, 1, 0, .62, .07, .56, keer(G, .8), 0, .06); for (const z of [-.24, .24]) v.cil([-.26, .1, z - .03], [-.26, .1, z + .03], .1, .1, 10, ZWART); return [v]; },
    // bakken op het plein: roestbruin staal met planten (foto)
    plantenbak() { const v = new Vorm(), C = kl('#4b362c'); v.blok(0, .385, 0, 1.4, .69, .7, C); for (let i = 0; i < 9; i++) v.blok(-.6 + rnd() * 1.2, .2 + rnd() * .4, (i % 2 ? 1 : -1) * .351, .06 + rnd() * .22, .08 + rnd() * .3, .002, keer(C, .82 + rnd() * .42)); for (const z of [-.33, .33]) v.blok(0, .735, z, 1.42, .03, .05, keer(C, .75)); for (const x of [-.685, .685]) v.blok(x, .735, 0, .05, .03, .62, keer(C, .75)); v.blok(0, .72, 0, 1.33, .012, .62, AARDE); for (const x of [-.52, .52]) v.blok(x, .022, 0, .12, .045, .6, ZWART); return [v]; },
    plantenbakm() { const [v] = MODEL.plantenbak(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) v.blok(s * .712, .16 + i * .11, 0, .014, .11, .13, i % 2 ? kl('#e4e4de') : kl('#b4231d')); return [v]; },
    abri() { const v = new Vorm(), G = kl('#8fa3a8'); for (const z of [-1.75, 0, 1.75]) for (const x of [-.65, .65]) if (x < 0 || z) v.blok(x, 1.2, z, .07, 2.4, .07, ANTR); v.blok(.05, 2.43, 0, 1.75, .1, 4, ANTR).blok(-.68, 1.25, 0, .012, 1.9, 3.4, G).blok(0, 1.25, -1.76, 1.2, 1.9, .012, G).blok(-.42, .46, 0, .36, .05, 2.4, HOUT); return [v]; },
    fietsdak() { const v = new Vorm(), G = kl('#9fb0b4'); for (const z of [-2.2, 0, 2.2]) for (const x of [-.9, .9]) v.blok(x, 1.1, z, .07, 2.2, .07, ANTR); for (let i = 0; i < 6; i++) { const a = -1 + i * .4, b = a + .4, f = t => 2.2 + .28 * (1 - t * t); v.blok((a + b) / 2, (f(a) + f(b)) / 2, 0, .41, .02, 4.7, G, 0, Math.atan2(f(b) - f(a), .4)); } for (const z of [-2.3, 2.3]) v.blok(0, 2.2, z, 2, .06, .06, ANTR); return [v]; },
    // groot informatiebord op poten bij het plein (gemeten slagschaduw: 5,5 m hoog)
    infobord() { const v = new Vorm(), Z = kl('#15181b'); v.cil([0, 0, 0], [0, 3.6, 0], .15, .15, 12, ANTR).blok(0, .02, 0, .6, .04, .6, STAAL).blok(0, 4.55, 0, .26, 1.95, 3.5, WITK); for (const s of [-1, 1]) v.blok(s * .136, 4.55, 0, .02, 1.72, 3.28, Z); return [v]; },
    // bushalte bij het station: smalle paal met haltebord en kastje met dienstregeling (naar foto uit 2025, zonder tekst)
    haltepaal() { const v = new Vorm(); v.cil([0, 0, 0], [0, 2.95, 0], .035, .035, 8, STAAL).blok(.045, 2.62, 0, .03, .62, .5, WITK).blok(.064, 2.83, 0, .01, .18, .48, BLAUW).blok(.064, 2.38, 0, .01, .1, .48, keer(BLAUW, .75)).blok(.06, 1.75, 0, .05, .55, .34, STAAL).blok(.088, 1.75, 0, .008, .46, .27, WITK); for (let i = 0; i < 4; i++) v.blok(.066, 2.68 - i * .065, -.02, .008, .022, .34, GRIJS); return [v]; },
    // verkeerszuil op een middeneiland: gele paal met blauw bord
    zuil() { const v = new Vorm(); v.cil([0, 0, 0], [0, .95, 0], .1, .1, 12, GEEL).cil([0, .95, 0], [0, 1.02, 0], .1, .06, 12, keer(GEEL, .85)).cil([-.02, 1.28, 0], [.02, 1.28, 0], .2, .2, 18, WITK).cil([-.026, 1.28, 0], [.026, 1.28, 0], .175, .175, 18, BLAUW).cil([0, 1, 0], [0, 1.15, 0], .03, .03, 6, STAAL); return [v]; },
    paneel() { const v = new Vorm(), G = kl('#5f9a3c'); for (const z of [-.42, .42]) v.blok(0, 1, z, .08, 2, .08, HOUT2); v.blok(0, 1.3, 0, .05, 1.2, .8, WITK); for (const s of [-1, 1]) v.blok(s * .03, 1.78, 0, .01, .22, .78, G).blok(s * .03, 1.25, 0, .01, .7, .7, kl('#c9d3b4')); return [v]; },
    iglo(p, kleur = '#4b5652', dop = '#d9dbd6') { const v = new Vorm(), G = kl(kleur); v.cil([0, .04, 0], [0, .85, 0], .74, .8, 16, G).bol(0, .85, 0, .8, G, 16, true, .95).cil([0, 1.56, 0], [0, 1.68, 0], .2, .16, 10, kl(dop)); for (const s of [-1, 1]) v.cil([s * .68, 1.12, 0], [s * .83, 1.12, 0], .13, .13, 12, ZWART).blok(s * .795, .6, 0, .02, .34, .5, WITK); return [v]; },
    igloblauw(p) { return MODEL.iglo(p, '#33598c', '#3f6ea8'); },
    // speeltoestellen
    glijbaan() { const v = new Vorm(); for (const x of [-.55, .55]) for (const z of [-.5, .5]) v.cil([x, 0, z], [x, 2.35, z], .05, .05, 8, HOUT2); v.blok(0, 1.3, 0, 1.15, .06, 1.05, HOUT).blok(0, 1.75, -.5, 1.05, .7, .04, LGROEN).blok(0, 1.75, .5, 1.05, .7, .04, LGROEN); for (const s of [-1, 1]) v.blok(0, 2.5, s * .33, 1.35, .05, .8, ROOD, PI / 2, 0).p; for (let i = 0; i < 5; i++) v.cil([-.62 - .1 * (4 - i), .24 + i * .24, -.28], [-.62 - .1 * (4 - i), .24 + i * .24, .28], .02, .02, 6, RVS); for (const z of [-.28, .28]) v.cil([-1.1, 0, z], [-.58, 1.3, z], .025, .025, 6, RVS); const pt = [[.58, 1.28], [1.2, .95], [2.2, .38], [2.75, .28]]; for (let i = 0; i < 3; i++) { const [a, b] = pt[i], [c, d] = pt[i + 1], l = Math.hypot(c - a, d - b), h = Math.atan2(d - b, c - a); v.blok((a + c) / 2, (b + d) / 2, 0, l + .02, .02, .5, RVS, 0, h); for (const z of [-.26, .26]) v.blok((a + c) / 2, (b + d) / 2 + .09, z, l + .02, .18, .025, GEEL, 0, h); } return [v]; },
    // een rek, laag en smal
    rek1() { const v = new Vorm(); for (const z of [-.8, .8]) v.cil([0, 0, z], [0, 1.4, z], .045, .045, 8, STAAL); v.cil([0, 1.33, -.8], [0, 1.33, .8], .022, .022, 6, RVS); return [v]; },
    schommel2() { const v = new Vorm(); for (const z of [-2.5, 0, 2.5]) for (const x of [-.95, .95]) v.cil([x, 0, z], [0, 2.4, z], .045, .045, 8, WITK); v.cil([0, 2.4, -2.55], [0, 2.4, 2.55], .045, .045, 8, WITK); for (const z of [-1.7, -.8, .8, 1.7]) { for (const d of [-.2, .2]) v.cil([0, .5, z + d], [0, 2.38, z + d], .008, .008, 4, STAAL, false); v.blok(0, .48, z, .2, .04, .46, ZWART); } return [v]; },
    schommelkort() { const v = new Vorm(); for (const z of [-.95, .95]) v.cil([0, 0, z], [0, 2.1, z], .05, .05, 8, HOUT2); v.cil([0, 2.08, -1], [0, 2.08, 1], .045, .045, 8, HOUT2); for (const z of [-.45, .45]) { for (const d of [-.16, .16]) v.cil([0, .45, z + d], [0, 2.06, z + d], .008, .008, 4, STAAL, false); v.blok(0, .44, z, .22, .12, .36, WITK); } return [v]; },
    schommelnest() { const v = new Vorm(), n = 14; for (const z of [-1.55, 1.55]) for (const x of [-.95, .95]) v.cil([x, 0, z], [0, 2.55, z], .05, .05, 8, STAAL); v.cil([0, 2.55, -1.6], [0, 2.55, 1.6], .05, .05, 8, STAAL); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; v.cil([Math.cos(a) * .55, .55, Math.sin(a) * .55], [Math.cos(b) * .55, .55, Math.sin(b) * .55], .045, .045, 6, ZWART, false); if (i % 2) v.cil([Math.cos(a) * .55, .55, Math.sin(a) * .55], [-Math.cos(a) * .55, .52, -Math.sin(a) * .55], .008, .008, 4, keer(STAAL, .8), false); } for (const x of [-.4, .4]) for (const z of [-.4, .4]) v.cil([x, .56, z], [0, 2.5, z * 1.6], .009, .009, 4, STAAL, false); return [v]; },
    // kleine glijbaan: toren met leuning, trap achter en baan van 2,2 m naar voren
    glijklein() { const v = new Vorm(); for (const x of [-.4, .4]) for (const z of [-.38, .38]) v.cil([x, 0, z], [x, 2, z], .045, .045, 8, HOUT2); v.blok(0, 1.15, 0, .85, .05, .8, HOUT); for (const z of [-.38, .38]) v.blok(0, 1.62, z, .8, .5, .03, BLAUW); v.blok(0, 2.02, 0, .95, .05, .9, keer(BLAUW, .8)); for (let i = 0; i < 4; i++) v.cil([-.5 - .1 * (3 - i), .24 + i * .25, -.25], [-.5 - .1 * (3 - i), .24 + i * .25, .25], .02, .02, 6, RVS); for (const z of [-.25, .25]) v.cil([-.88, 0, z], [-.42, 1.18, z], .024, .024, 6, RVS); const pt = [[.42, 1.14], [.9, .86], [1.75, .34], [2.2, .26]]; for (let i = 0; i < 3; i++) { const [a, b] = pt[i], [c, d] = pt[i + 1], l = Math.hypot(c - a, d - b), h = Math.atan2(d - b, c - a); v.blok((a + c) / 2, (b + d) / 2, 0, l + .02, .02, .46, RVS, 0, h); for (const z of [-.24, .24]) v.blok((a + c) / 2, (b + d) / 2 + .08, z, l + .02, .16, .022, RVS, 0, h); } return [v]; },
    // klimtoestel van witte buizen: drie torentjes, bruggen en een glijbaan (voor = de glijbaan)
    klimrek() { const v = new Vorm(), T = (x, z, h) => { for (const a of [-.42, .42]) for (const b of [-.42, .42]) v.cil([x + a, 0, z + b], [x + a, h, z + b], .04, .04, 7, WITK); for (const y of [h, h - .75]) for (const s of [-.42, .42]) v.cil([x - .42, y, z + s], [x + .42, y, z + s], .03, .03, 6, WITK).cil([x + s, y, z - .42], [x + s, y, z + .42], .03, .03, 6, WITK); }; T(1.05, 1.3, 2.3); T(-1.35, 1.3, 2.1); T(-1.35, -1.3, 2.1); T(1.05, -1.3, 1.9); v.blok(1.05, 1.15, 1.3, .84, .05, .84, HOUT); for (const y of [1.35, 2.05]) v.cil([.6, y, 1.3], [-.9, y, 1.3], .03, .03, 6, WITK).cil([1.05, y - .2, .85], [1.05, y - .2, -.85], .03, .03, 6, WITK); for (let i = 1; i < 6; i++) v.cil([.6 - i * .25, 1.35, 1.3], [.6 - i * .25, 2.05, 1.3], .015, .015, 5, STAAL, false); const pt = [[1.5, 1.14], [2, .86], [2.9, .34], [3.5, .26]]; for (let i = 0; i < 3; i++) { const [a, b] = pt[i], [c, d] = pt[i + 1], l = Math.hypot(c - a, d - b), h = Math.atan2(d - b, c - a); v.blok((a + c) / 2, (b + d) / 2, 1.3, l + .02, .02, .46, RVS, 0, h); for (const z of [1.06, 1.54]) v.blok((a + c) / 2, (b + d) / 2 + .08, z, l + .02, .16, .022, BLAUW, 0, h); } return [v]; },
    hangladder() { const v = new Vorm(); for (const z of [-1.4, 1.4]) for (const x of [-.38, .38]) v.cil([x, 0, z], [x, 2.05, z], .04, .04, 8, WITK); for (const x of [-.38, .38]) v.cil([x, 2.05, -1.45], [x, 2.05, 1.45], .04, .04, 8, WITK); for (let i = 0; i < 9; i++) v.cil([-.38, 2.05, -1.2 + i * .3], [.38, 2.05, -1.2 + i * .3], .022, .022, 6, WITK, false); return [v]; },
    klimkegel() { const v = new Vorm(), h = 2.3, r = 1.15; v.cil([0, 0, 0], [0, h, 0], .06, .05, 8, STAAL); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI, b = (i + 1) / 8 * 2 * PI; v.cil([Math.cos(a) * r, .05, Math.sin(a) * r], [Math.cos(a) * .12, h, Math.sin(a) * .12], .014, .014, 4, GROEN, false); for (const f of [.18, .36, .54, .72, .88]) { const q = r + (.12 - r) * f, y = .05 + (h - .05) * f; v.cil([Math.cos(a) * q, y, Math.sin(a) * q], [Math.cos(b) * q, y, Math.sin(b) * q], .012, .012, 4, GROEN, false); } } return [v]; },
    // paal met dwarsbalk en hangende grepen
    tbar() { const v = new Vorm(); v.cil([0, 0, 0], [0, 2.4, 0], .06, .05, 8, BLAUW).cil([0, 2.38, -.9], [0, 2.38, .9], .035, .035, 8, BLAUW); for (const z of [-.75, .75]) v.cil([0, 1.6, z], [0, 2.38, z], .008, .008, 4, STAAL, false).cil([-.16, 1.6, z], [.16, 1.6, z], .016, .016, 6, ZWART); return [v]; },
    klimring() { const v = new Vorm(), n = 18; for (const [y, r] of [[.42, 1.1], [.95, 1.02]]) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; v.cil([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], .04, .04, 6, LGROEN, false); } for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; v.cil([Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12], [Math.cos(a) * 1.02, .95, Math.sin(a) * 1.02], .035, .035, 6, STAAL); } return [v]; },
    // hoge klimtoren (3,5 m) met twee nettorens, gele glijpaalkap en een kabel naar beneden
    klimtoren() { const v = new Vorm(), N = (x, z, h) => { for (const a of [-.5, .5]) for (const b of [-.5, .5]) v.cil([x + a, 0, z + b], [x + a, h, z + b], .05, .05, 8, STAAL); for (let y = .55; y < h - .2; y += .4) for (const s of [-.5, .5]) v.cil([x - .5, y, z + s], [x + .5, y, z + s], .014, .014, 5, ZWART, false).cil([x + s, y, z - .5], [x + s, y, z + .5], .014, .014, 5, ZWART, false); for (let i = -1; i < 2; i++) for (const s of [-.5, .5]) v.cil([x + i * .25, .5, z + s], [x + i * .25, h - .3, z + s], .012, .012, 4, ZWART, false).cil([x + s, .5, z + i * .25], [x + s, h - .3, z + i * .25], .012, .012, 4, ZWART, false); v.blok(x, h - .25, z, 1.02, .05, 1.02, GRIJS); }; N(-1.3, -.2, 3.5); N(1.1, 0, 2.9); v.cil([-1.6, 1.2, .95], [-1.6, 1.3, .95], .62, .5, 14, GEEL).cil([-1.6, 0, .95], [-1.6, 3.4, .95], .035, .035, 8, RVS); v.cil([-.8, 2.9, -.1], [.6, 2.6, 0], .02, .02, 5, ZWART, false).cil([-.8, 2, -.1], [.6, 1.9, 0], .02, .02, 5, ZWART, false); v.cil([1.6, 2.85, 0], [4.7, .1, .15], .022, .022, 5, ZWART, false).cil([4.6, 0, .15], [4.6, .5, .15], .06, .06, 8, STAAL); v.cil([-1.8, 3.2, -.2], [-4, .1, -.4], .022, .022, 5, ZWART, false); v.cil([-2.1, 0, 2.7], [-1.7, 1.9, .5], .03, .03, 6, STAAL).cil([-1.6, 0, 2.8], [-1.2, 1.9, .5], .03, .03, 6, STAAL); for (let i = 1; i < 6; i++) { const f = i / 6; v.cil([-2.1 + .4 * f, 1.9 * f, 2.7 - 2.2 * f], [-1.6 + .4 * f, 1.9 * f, 2.8 - 2.3 * f], .018, .018, 5, STAAL, false); } return [v]; },
    schommel() { const v = new Vorm(); for (const z of [-1.7, 1.7]) for (const x of [-.85, .85]) v.cil([x, 0, z], [0, 2.3, z], .05, .05, 8, BLAUW); v.cil([0, 2.3, -1.8], [0, 2.3, 1.8], .045, .045, 8, BLAUW); for (const z of [-.75, .75]) { for (const d of [-.2, .2]) v.cil([0, .5, z + d], [0, 2.28, z + d], .008, .008, 4, STAAL, false); v.blok(0, .48, z, .2, .04, .46, ZWART); } return [v]; },
    wipkip() { const v = new Vorm(); v.cil([0, .05, 0], [0, .42, 0], .075, .075, 10, STAAL).blok(0, .55, 0, .8, .28, .06, GEEL).blok(.36, .78, 0, .26, .3, .06, GEEL).blok(-.38, .74, 0, .2, .26, .06, ROOD, 0, .5).blok(-.04, .7, 0, .32, .04, .28, ROOD).cil([.26, .84, -.16], [.26, .84, .16], .015, .015, 6, ZWART); return [v]; },
    wip() { const v = new Vorm(); v.blok(0, .3, 0, .18, .6, .3, BLAUW).blok(0, .62, 0, 3, .08, .16, HOUT, 0, .14); for (const s of [-1, 1]) v.blok(s * 1.3, .66 + s * .18, 0, .34, .04, .3, ROOD, 0, .14).cil([s * 1.02, .84 + s * .14, -.16], [s * 1.02, .84 + s * .14, .16], .016, .016, 6, ZWART); return [v]; },
    klimboog() { const v = new Vorm(), n = 9; for (const z of [-.5, .5]) { const pt = []; for (let i = 0; i <= n; i++) { const a = PI * i / n; pt.push([-Math.cos(a) * 1.6, Math.sin(a) * 1.7, z]); } v.pijp(pt, .035, 6, ORANJE); } for (let i = 1; i < n; i++) { const a = PI * i / n; v.cil([-Math.cos(a) * 1.6, Math.sin(a) * 1.7, -.5], [-Math.cos(a) * 1.6, Math.sin(a) * 1.7, .5], .02, .02, 6, LGROEN); } return [v]; },
    klimnet() { const v = new Vorm(), h = 3.2, r = 2.1, T = [0, h, 0]; v.cil([0, 0, 0], [0, h + .15, 0], .07, .06, 8, STAAL); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, b = (i + 1) / 6 * 2 * PI; v.cil([Math.cos(a) * r, .1, Math.sin(a) * r], T, .014, .014, 4, ROOD, false); for (const f of [.2, .42, .64, .84]) { const q = r * (1 - f), y = .1 + (h - .1) * f; v.cil([Math.cos(a) * q, y, Math.sin(a) * q], [Math.cos(b) * q, y, Math.sin(b) * q], .011, .011, 4, ROOD, false); } } return [v]; },
    duikelrek() { const v = new Vorm(), h = [1.1, 1.45, 1.8]; for (let i = 0; i < 4; i++) v.cil([0, 0, -1.8 + i * 1.2], [0, i < 3 ? h[i] + .06 : 1.86, -1.8 + i * 1.2], .045, .045, 8, BLAUW); for (let i = 0; i < 3; i++) v.cil([0, h[i], -1.8 + i * 1.2], [0, h[i], -.6 + i * 1.2], .02, .02, 6, RVS); return [v]; },
    draaischijf() { const v = new Vorm(); v.cil([0, .06, 0], [0, .22, 0], .85, .9, 20, BLAUW).cil([0, .2, 0], [0, .85, 0], .04, .04, 8, RVS).cil([0, .82, 0], [0, .87, 0], .22, .22, 14, RVS); return [v]; },
    doel() { const v = new Vorm(); for (const z of [-1.5, 1.5]) v.cil([0, 0, z], [0, 2, z], .045, .045, 8, WITK).cil([0, 2, z], [-.9, 0, z], .02, .02, 5, WITK); v.cil([0, 2, -1.5], [0, 2, 1.5], .045, .045, 8, WITK); return [v]; },
    doelgroot() { const v = new Vorm(); for (const z of [-3.66, 3.66]) v.cil([0, 0, z], [0, 2.44, z], .06, .06, 8, WITK).cil([0, 2.44, z], [-.8, 2.44, z], .025, .025, 5, WITK).cil([-.8, 2.44, z], [-2, 0, z], .025, .025, 5, WITK); v.cil([0, 2.44, -3.66], [0, 2.44, 3.66], .06, .06, 8, WITK).cil([-2, .05, -3.66], [-2, .05, 3.66], .025, .025, 5, WITK); return [v]; },
    dugout() { const v = new Vorm(), G = kl('#b9c6cb'); v.blok(-.5, 1, 0, .03, 2, 3, G).blok(-.1, 1, -1.5, .9, 2, .03, G).blok(-.1, 1, 1.5, .9, 2, .03, G).blok(-.05, 2.02, 0, 1.1, .04, 3.1, G).blok(-.2, .45, 0, .35, .05, 2.8, ZWART); return [v]; },
    basket() { const v = new Vorm(); v.cil([0, 0, 0], [0, 3, 0], .06, .05, 8, STAAL).cil([0, 2.9, 0], [.75, 3.15, 0], .035, .035, 6, STAAL).blok(.8, 3.35, 0, .04, 1.05, 1.6, WITK).cil([.84, 3.05, 0], [.9, 3.05, 0], .02, .02, 5, ORANJE); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, b = (i + 1) / 10 * 2 * PI; v.cil([1.1 + Math.cos(a) * .22, 3.05, Math.sin(a) * .22], [1.1 + Math.cos(b) * .22, 3.05, Math.sin(b) * .22], .01, .01, 4, ORANJE, false); } return [v]; },
    tafeltennisb() { const v = new Vorm(), B = kl('#4a86b8'); v.blok(0, .73, 0, 1.52, .07, 2.74, B).blok(0, .768, 0, .015, .006, 2.7, WITK).blok(0, .83, 0, 1.6, .15, .03, WITK); for (const z of [-.75, .75]) v.blok(0, .35, z, .9, .7, .1, BETON); return [v]; },
    doelm() { const v = new Vorm(); for (const z of [-2.5, 2.5]) v.cil([0, 0, z], [0, 2, z], .05, .05, 8, WITK).cil([0, 2, z], [-.6, 2, z], .022, .022, 5, WITK).cil([-.6, 2, z], [-1.4, 0, z], .022, .022, 5, WITK).cil([0, .04, z], [-1.4, .04, z], .03, .03, 5, WITK); v.cil([0, 2, -2.5], [0, 2, 2.5], .05, .05, 8, WITK).cil([-1.4, .04, -2.5], [-1.4, .04, 2.5], .03, .03, 5, WITK).cil([-.6, 2, -2.5], [-.6, 2, 2.5], .018, .018, 5, WITK); return [v]; },
    tafeltennis() { const v = new Vorm(); v.blok(0, .72, 0, 1.52, .08, 2.74, kl('#5e7d74')).blok(0, .83, 0, 1.6, .15, .03, STAAL); for (const z of [-.8, .8]) v.blok(0, .35, z, 1, .7, .12, BETON); return [v]; },
    speelhuis() { const v = new Vorm(); for (const x of [-.7, .7]) for (const z of [-.7, .7]) v.cil([x, 0, z], [x, 1.7, z], .05, .05, 7, HOUT2); v.blok(0, .9, -.7, 1.4, .8, .04, HOUT).blok(-.7, .9, 0, .04, .8, 1.4, HOUT); for (const s of [-1, 1]) v.blok(s * .45, 2, 0, 1.15, .05, 1.8, ROOD, 0, -s * .7); return [v]; },
    // spoor en grens
    hecto() { const v = new Vorm(); v.blok(0, .45, 0, .04, .9, .09, WITK).blok(0, .8, 0, .05, .26, .2, kl('#1f6b3a')); return [v]; },
    verklikker() { const v = new Vorm(); v.cil([0, 0, 0], [0, 1.5, 0], .05, .05, 8, GEEL).cil([0, 1.5, 0], [0, 1.62, 0], .09, .02, 8, GEEL); return [v]; },
    wegwijzer() { const v = new Vorm(); for (const z of [-.8, .8]) v.cil([0, 0, z], [0, 3.1, z], .045, .045, 8, STAAL); v.blok(0, 2.5, 0, .04, 1.1, 2.3, BLAUW).blok(.024, 2.5, 0, .006, 1.02, 2.22, keer(BLAUW, .93)); for (const [y, l] of [[2.8, 1.5], [2.52, 1.2], [2.24, 1.35]]) v.blok(.03, y, (l - 1.9) / 2, .006, .11, l, WITK); return [v]; },
    brandkraan() { const v = new Vorm(); v.cil([0, 0, 0], [0, .75, 0], .06, .06, 8, ROOD).bol(0, .75, 0, .07, ROOD, 8, true); return [v]; },
    laadpaal() { const v = new Vorm(); v.blok(0, .7, 0, .2, 1.4, .3, WITK).blok(.105, 1.1, 0, .01, .25, .2, ZWART).pijp([[.1, .8, .16], [.16, .45, .2], [.1, .35, .22]], .014, 5, ZWART); return [v]; },
    zwerfkei() { const v = new Vorm(); v.bol(0, .12, 0, .34, kl('#8a857b'), 7, false, .7); return [v]; } };
  // Dunne contactschaduw op het maaiveld, ook als de telefoon geen GTAO draait.
  // Eén reeks driehoeken voor het hele dorp. De lichtvlek volgt de stand van het meubel.
  const voetP=[], voetUV=[], voetK=[], voetI=[];
  function voet(soort,x,y,z,h) {
    const c=Math.cos(h), s=Math.sin(h);
    function druk(u,v,b,l,sterkte) {
      const o=voetP.length/3;
      for(const [a,d] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
        const X=x+(u+a*b)*c+(v+d*l)*s, Y=y+(u+a*b)*s-(v+d*l)*c;
        const grond=K.hoogte(X,Y) ?? z;
        voetP.push(K.wx(X),Math.max(z-.055,Math.min(z+.055,grond))+.014,K.wz(Y));
        voetUV.push((a+1)*.5,(d+1)*.5);
        voetK.push(0,0,0,sterkte);
      }
      voetI.push(o,o+1,o+2,o,o+2,o+3);
    }
    if(soort==='bank'){
      druk(-.05,0,.60,1.30,.24);
      for(const v of [-.68,.68])druk(-.02,v,.365,.19,.47);
    }else if(soort==='picknick'){
      druk(0,0,1.26,1.31,.24);
      for(const v of [-.57,.63])for(const u of [-.52,.52])druk(u,v,.205,.135,.44);
    }else if(soort==='bankbeton')druk(0,0,.54,1.54,.56);
    else if(soort.startsWith('plantenbak'))druk(0,0,1.08,.64,.59);
    else if(soort==='bak'||soort==='bakz')druk(-.07,0,.46,.39,.28);
    else if(soort==='kast')druk(0,0,.49,.68,.39);
    else if(soort.startsWith('lamp')||soort==='paal')druk(0,0,.235,.235,.37);
  }
  function plaatsSchaduw(){
    if(!voetI.length)return;
    const g=new THREE.BufferGeometry(), rgba=new Uint8Array(64*64*4);
    for(let i=0;i<4096;i++){
      const a=((i%64)-31.5)/32, b=((i>>6)-31.5)/32;
      const t=Math.max(0,1-Math.pow(a**4+b**4,.25));
      rgba[i*4+3]=Math.round(255*t*t*(3-2*t));
    }
    const tex=new THREE.DataTexture(rgba,64,64);
    tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
    g.setAttribute('position',new THREE.Float32BufferAttribute(voetP,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(voetUV,2));
    g.setAttribute('color',new THREE.Float32BufferAttribute(voetK,4));g.setIndex(voetI);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,vertexColors:true,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    m.name='straat_contact';m.renderOrder=1;scene.add(m);
  }
  const vormen = new Map(), geef = (n, h) => { const k = n + '|' + h; let v = vormen.get(k); if (!v) vormen.set(k, v = MODEL[n](h)); return v; };

  // ---------- trottoirbanden
  { const { a, b } = D.band, [v0, v1, m] = STR.band, vt = 1 - v0 / TS, vm = 1 - (v0 + v1) / 2 / TS, vo = 1 - v1 / TS; let u = 0, px = 0, py = 0, tel = 0; const br = .12;
    for (let i = 0; i < a.length; i += b) { const x0 = a[i] / 100, y0 = a[i + 1] / 100, z0 = a[i + 2] / 100, x1 = a[i + 3] / 100, y1 = a[i + 4] / 100, z1 = a[i + 5] / 100, h0 = a[i + 6] / 1000, h1 = a[i + 7] / 1000, s = a[i + 8], k9 = PAL[a[i + 9]], gr = (k9[0] * .3 + k9[1] * .6 + k9[2] * .1) * .9, k = [gr, gr * 1.005, gr * 1.01];
      if (binnen(WG.zone, (x0 + x1) / 2, (y0 + y1) / 2)) continue;
      if (px !== a[i] || py !== a[i + 1]) u = 0; px = a[i + 3]; py = a[i + 4]; const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * s, ny = dx / l * s, U = [u / m, (u + l) / m]; u += l; // n wijst naar de rijbaan
      const g = groep('band', x0, y0, 150), on = .05, A = [x0, y0], B = [x1, y1], q = (p, o, z) => [p[0] + nx * o, p[1] + ny * o, z], voor = [nx, ny, .12], W = (p, z, h, o, t) => q(p, o, z + (t ? h : -on));
      const F = (p0, p1, uv, n, om) => { const P = om ? [p0[1], p0[0], p1[0], p1[1]] : [p0[0], p0[1], p1[1], p1[0]]; vier(g, P[0], P[1], P[2], P[3], n, om ? [uv[2], uv[1], uv[0], uv[3]] : uv, k); };
      // De bovenrand van een opstaande trottoirband vangt strijklicht.
      const r=mobiel?0:Math.min(.009,.17*Math.min(h0,h1),.18*br);
      const rand=Math.max(0,r), laag=[W(A,z0,h0-rand,-.012,1),W(B,z1,h1-rand,-.012,1)];
      const hoog=[W(A,z0,h0,-.012-rand,1),W(B,z1,h1,-.012-rand,1)];
      F([W(A,z0,h0,0,0),W(B,z1,h1,0,0)],laag,[U[0],vo,U[1],vm],voor,s>0);
      if(rand>0) F(laag,hoog,[U[0],vm,U[1],vm+(vt-vm)*.06],[nx*.707,ny*.707,.707],s>0);
      F(hoog,[W(A,z0,h0,-br,1),W(B,z1,h1,-br,1)],[U[0],vm,U[1],vt],[0,0,1],s>0);
      if (h0 > .03 || h1 > .03) F([W(A, z0, h0, -br, 1), W(B, z1, h1, -br, 1)], [W(A, z0, h0, -br, 0), W(B, z1, h1, -br, 0)], [U[0], vm, U[1], vm + .02], [-nx, -ny, .1], s > 0);
      // goot: strook van 34 cm klinkers en vuil op de rijbaan, in de kleur die de foto daar heeft
      if (h0 >= .05 && h1 >= .05) { const [g0, g1, gm] = STR.goot, e = .012, bg = .34, w = k => [k[0] + nx * .004, k[1] + ny * .004], o = k => [k[0] + nx * bg, k[1] + ny * bg], p0 = w(A), p1 = w(B), q0 = o(A), q1 = o(B), G = groep('plat', x0, y0, 150), uv = [(u - l) / gm, 1 - g0 / TS, u / gm, 1 - g1 / TS], c = PAL[a[i + 10]]; if (s > 0) vier(G, [...p0, z0 + e], [...p1, z1 + e], [...q1, z1 + e], [...q0, z0 + e], [0, 0, 1], uv, c); else vier(G, [...q0, z0 + e], [...q1, z1 + e], [...p1, z1 + e], [...p0, z0 + e], [0, 0, 1], [uv[0], uv[3], uv[2], uv[1]], c); }
      if (++tel % 200 === 0) await adem(); } }

  // ---------- plaatjes op de grond
  { const { a, b } = D.plat, SO = R.plat; let tel = 0;
    for (let i = 0; i < a.length; i += b) { const x0 = a[i] / 100, y0 = a[i + 1] / 100, z0 = a[i + 2] / 100 + .018, x1 = a[i + 3] / 100, y1 = a[i + 4] / 100, z1 = a[i + 5] / 100 + .018, w = a[i + 6] / 200, so = SO[a[i + 7]], k = PAL[a[i + 8]], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, g = groep('plat', x0, y0, 150), N = [0, 0, 1];
      if ((so === 'verf' || so === 'steen') && vervangen((x0 + x1) / 2, (y0 + y1) / 2, dx, dy)) continue;
      if (STR[so]) { const [v0, v1, m] = STR[so], h = so === 'goot' || so === 'rand', p = 3, u0 = h ? (x0 * dx / l + y0 * dy / l) / m : (i % 97) / 97, uv = [u0, 1 - (v1 - (h ? 0 : p + (so === 'verf' ? 20 : 0))) / TS, u0 + l / m, 1 - (v0 + (h ? 0 : p)) / TS];
        // goot: lijn ligt op de band, strook naar links van de richting (rijbaankant)
        if (h) vier(g, [x0, y0, z0], [x1, y1, z1], [x1 + nx * w * 2, y1 + ny * w * 2, z1], [x0 + nx * w * 2, y0 + ny * w * 2, z0], N, [uv[0], uv[3], uv[2], uv[1]], k); else vier(g, [x0 - nx * w, y0 - ny * w, z0], [x1 - nx * w, y1 - ny * w, z1], [x1 + nx * w, y1 + ny * w, z1], [x0 + nx * w, y0 + ny * w, z0], N, uv, k); }
      else if (so === 'haai') { const v = 1 - 232 / TS, t = .3 / 2; vier(g, [x0 - nx * w, y0 - ny * w, z0], [x0 + nx * w, y0 + ny * w, z0], [x1, y1, z1], [x1, y1, z1], N, [i % 7 / 7, v - .03, i % 7 / 7 + t, v + .03], k); const q = g.i; q.length -= 6; const o = g.p.length / 3 - 4; q.push(o, o + 2, o + 1); }
      else { const [p, q, r, s] = PL[so]; vier(g, [x0 - nx * w, y0 - ny * w, z0], [x1 - nx * w, y1 - ny * w, z1], [x1 + nx * w, y1 + ny * w, z1], [x0 + nx * w, y0 + ny * w, z0], N, [p / TS, 1 - s / TS, r / TS, 1 - q / TS], k); }
      if (++tel % 300 === 0) await adem(); } }

  // ---------- losse verfvormen met hun echte omtrek: letters, pijlen, blokken, drempelkammen. [x, y, z, kleur, omtrek, gat...] in cm, verschil met het eerste punt
  { const [v0, v1, m] = STR.verf, V2 = THREE.Vector2; let tel = 0;
    for (const [x, y, z, kl, ...c] of R.vlek || []) { const g = groep('plat', x / 100, y / 100, 150), H = [], P = c.map(q => { const o = []; for (let i = 0; i < q.length; i += 3) { o.push(new V2(q[i] / 100, q[i + 1] / 100)); H.push(q[i + 2] / 100); } return o; }), t = THREE.ShapeUtils.triangulateShape(P[0], P.slice(1)), o = g.p.length / 3, X = x / 100, Y = y / 100, k = PAL[kl];
      { let ax = 0, ay = 0, lang = 0, rx = 1, ry = 0; for (const q of P[0]) { ax += q.x; ay += q.y; } ax /= P[0].length; ay /= P[0].length; for (const q of P[0]) { const d = Math.hypot(q.x - ax, q.y - ay); if (d > lang) { lang = d; rx = q.x - ax; ry = q.y - ay; } } const L = lang || 1, breed = Math.max(...P[0].map(q => Math.abs((q.x - ax) * ry - (q.y - ay) * rx) / L)); if (lang > .4 && breed < .22 && vervangen(X + ax, Y + ay, rx, ry)) continue; // alleen smalle strepen: verdrijvingsvlakken blijven
        if (WG.wegvlek.some(([wx_, wy_, r]) => Math.hypot(X + ax - wx_, Y + ay - wy_) < r)) continue; }
      P.flat().forEach((q, i) => { g.p.push(K.wx(X + q.x), z / 100 + H[i] + .019, K.wz(Y + q.y)); g.n.push(0, 1, 0); g.u.push((X + q.x) / m, 1 - (v0 + 6 + (((Y + q.y) * 40 % 84) + 84) % 84) / TS); g.c.push(...k); });
      const Q = P.flat(); for (const [a, b, d] of t) (Q[b].x - Q[a].x) * (Q[d].y - Q[a].y) - (Q[b].y - Q[a].y) * (Q[d].x - Q[a].x) > 0 ? g.i.push(o + a, o + b, o + d) : g.i.push(o + a, o + d, o + b); if (++tel % 40 === 0) await adem(); } }

  // ---------- dingen en lantaarns
  const lampen = [];
  { const { a, b } = D.ding, SO = R.ding; let tel = 0;
    for (let i = 0; i < a.length; i += b) { const n = SO[a[i]], x = a[i + 1] / 100, y = a[i + 2] / 100, z = a[i + 3] / 100, h = a[i + 4] / 10 * PI / 180, lamp = n.startsWith('lamp');
      let mo = n, p = a[i + 5] / 100; if (n === 'lampP' || n === 'lampW' && binnen(WG.lampzone, x, y)) { mo = 'lampC'; p = 4.6; } else if (n === 'lampW' && ((x===155.61 && y===1218.32) || WG.zwart.some(q => binnen(q, x, y)))) mo = 'lampWz'; else if (n === 'plantenbak' && WG.merk.some(([mx, my]) => Math.hypot(mx - x, my - y) < .3)) mo = 'plantenbakm'; else if (n === 'bak' && binnen(WG.zone, x, y)) mo = 'bakz';
      voet(mo,x,y,z,h);
      const [v, k] = geef(mo, p); zet(groep(lamp ? 'mast' : 'ding', x, y, lamp ? 240 : 120), v, x, y, z - .02, h, 1, .93 + ((a[i + 1] * 7 + a[i + 2]) % 15) / 100); if (k) { zet(groep('kop', x, y, 240), k, x, y, z, h); lampen.push([x, y, z, h, p, n]); } if (++tel % 60 === 0) await adem(); } }
  for (const [n, x, y, h] of WG.ding) { const [v] = geef(n.replace('_w', ''), 0); zet(groep('ding', x, y, 120), v, x, y, (K.hoogte(x, y) ?? 0) - .01, h * PI / 180); }
  // lijnen met palen: hekken om de waterbak, leuningen, geluidsscherm. [soort, hoogte, [x,y,z,...]]
  for (const [so, h, p] of R.lijn || []) { const v = new Vorm(), x0 = p[0], y0 = p[1], z0 = p[2]; for (let i = 0; i + 5 < p.length; i += 3) { const A = [p[i] - x0, p[i + 2] - z0, -(p[i + 1] - y0)], B = [p[i + 3] - x0, p[i + 5] - z0, -(p[i + 4] - y0)], l = Math.hypot(B[0] - A[0], B[2] - A[2]), hk = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), M = (t, y) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + y, A[2] + (B[2] - A[2]) * t], wand = (y, dy, w, k) => { const m = M(.5, y); v.blok(m[0], m[1], m[2], l, dy, w, k, hk); };
      if (so === 'bakhek') { wand(.14, .28, .1, ANTR); wand(h, .05, .11, kl('#5a4a3c')); wand(h - .12, .04, .04, ANTR); wand(.42, .035, .035, ANTR); const n = Math.max(1, Math.round(l / 1.35)); for (let j = 0; j <= n; j++) { const q = M(j / n, 0); v.blok(q[0], q[1] + h / 2, q[2], .05, h, .09, ANTR, hk); } const m = Math.round(l / .14); for (let j = 1; j < m; j++) { const q = M(j / m, 0); v.cil([q[0], q[1] + .42, q[2]], [q[0], q[1] + h - .12, q[2]], .004, .004, 3, STAAL, false); } }
      else if (so === 'zitrand') { const m = M(.5, h / 2 - .05); v.blok(m[0], m[1], m[2], l + .1, h + .1, .5, kl('#77756f'), hk); }
      else if (so === 'zitmuur') { const m = M(.5, h / 2 - .05); v.blok(m[0], m[1], m[2], l + .06, h + .1, .48, kl('#d6d3ca'), hk); }
      else if (so.startsWith('huis')) { const [, b, k] = so.split(':'), G = kl(k), m = M(.5, 0), w = +b, x = (a, y, c, la, ha, da, kk) => v.blok(m[0] + Math.cos(hk) * a + Math.sin(hk) * c, m[1] + y, m[2] - Math.sin(hk) * a + Math.cos(hk) * c, la, ha, da, kk, hk); x(0, .06, 0, l + .1, .22, w + .1, BETON); x(0, h / 2, 0, l, h, w, G); x(0, h + .05, 0, l + .14, .1, w + .14, keer(G, .8)); for (const s of [-1, 1]) for (const t of [-.24, .24]) { x(l * t, h * .5, s * (w / 2 + .006), l * .42, h * .84, .02, keer(G, .9)); x(l * t, h * .8, s * (w / 2 + .02), l * .28, .22, .012, keer(G, .6)); } }
      else if (so === 'witrail') { wand(h, .05, .05, WITK); const n = Math.max(1, Math.round(l / 2.5)); for (let j = 0; j < n; j++) { const q = M((j + .5) / n, 0); v.cil(q, [q[0], q[1] + h, q[2]], .025, .025, 6, WITK, false); } }
      else if (so === 'borden') { wand(h / 2 + .06, h - .1, .03, WITK); const n = Math.max(1, Math.round(l / 2.5)); for (let j = 0; j <= n; j++) { const q = M(j / n, 0); v.blok(q[0], q[1] + h / 2, q[2], .05, h, .08, STAAL, hk); } }
      else if (so === 'net' || so === 'kooi') { const d = so === 'net' ? 4 : 2.2, n = Math.max(1, Math.round(l / d)); for (let j = 0; j <= n; j++) { const q = M(j / n, 0); v.cil(q, [q[0], q[1] + h, q[2]], h > 4 ? .05 : .035, h > 4 ? .045 : .035, 6, STAAL); } wand(h - .02, .02, .02, STAAL); const r = so === 'net' ? (h > 4 ? 9 : 4) : 12, y0 = so === 'net' && h < 4 ? 1.3 : .1; for (let j = 0; j < r; j++) wand(y0 + (h - y0) * j / r, .012, .012, so === 'net' ? ANTR : STAAL); if (so === 'kooi') { const m = Math.round(l / .5); for (let j = 1; j < m; j++) { const q = M(j / m, 0); v.cil([q[0], q[1] + .1, q[2]], [q[0], q[1] + h, q[2]], .006, .006, 3, STAAL, false); } } }
      else if (so === 'scherm') { // laag geluidsscherm langs het spoor (foto's Station_2024/2025 op Commons): betonplint, donkergroene metalen panelen met ribbels, donkere stalen palen
        const G = kl('#2c3733'), top = h + .22; wand(-.05, .7, .13, BETON); wand((.3 + top) / 2, top - .3, .09, G); for (let j = 0, m = mobiel ? 2 : 5; j < m; j++) wand(.42 + (top - .55) * j / (m - 1), .05, .125, keer(G, 1.18)); wand(top, .04, .13, keer(G, .8));
        const n = Math.max(1, Math.round(l / 4)); for (let j = 0; j <= n; j++) { const q = M(j / n, 0); v.blok(q[0], q[1] + top / 2 - .1, q[2], .16, top + .26, .17, ANTR, hk); } }
      else if (so === 'muur') wand(h / 2, h, .25, kl('#8c8378'));
      else { wand(h, .05, .05, STAAL); wand(h * .52, .03, .03, STAAL); const n = Math.max(1, Math.round(l / 2)); for (let j = 0; j <= n; j++) { const q = M(j / n, 0); v.cil(q, [q[0], q[1] + h, q[2]], .025, .025, 6, STAAL); } } }
    zet(groep('ding', x0, y0, 120), v, x0, y0, z0); await adem(); }

  // ---------- verkeersborden aan hun paal, met grijze achterkant
  const plaat = (g, x, y, z, h, w, hh, uv, achter) => { const nx = Math.cos(h), ny = Math.sin(h), rx = -ny * w / 2, ry = nx * w / 2, o = .035; // n = kijkrichting van het bord
    vier(g, [x - rx + nx * o, y - ry + ny * o, z], [x + rx + nx * o, y + ry + ny * o, z], [x + rx + nx * o, y + ry + ny * o, z + hh], [x - rx + nx * o, y - ry + ny * o, z + hh], [nx, ny, 0], uv, WIT); if (achter) vier(g, [x + rx + nx * (o - .006), y + ry + ny * (o - .006), z], [x - rx + nx * (o - .006), y - ry + ny * (o - .006), z], [x - rx + nx * (o - .006), y - ry + ny * (o - .006), z + hh], [x + rx + nx * (o - .006), y + ry + ny * (o - .006), z + hh], [-nx, -ny, 0], uv, [.32, .33, .34]); };
  K.bordposities = R.bord.map(([x,y,z,top,bl]) => [x,y,Math.max(.4,...bl.map(([c,,,o,w=.6])=>breed(c)?1.5:w))]);
  for (const [x, y, z, top, bl] of R.bord) { if (top) zet(groep('ding', x, y, 120), geef('buis', top)[0], x, y, z - .02); /* top 0: aan de lantaarnpaal */ for (const [c, h, y0, on, w = .6] of bl) { const g = groep('bord', x, y, 120), H = h * PI / 180, b = breed(c) ? 1.5 : w, e = top ? 0 : .06, X = x + Math.cos(H) * e, Y = y + Math.sin(H) * e; plaat(g, X, Y, z + y0, H, b, breed(c) ? .75 : w, BA[c], 1); if (on) plaat(g, X, Y, z + y0 - w * .8 + .02, H, w * .8, w * .8, BA['O:' + on], 1); } }
  for (const [n, x, y, z, h, y0, paal] of NAMEN) { if (paal) zet(groep('ding', x, y, 120), geef('buis', y0 + .28)[0], x, y, z - .02); const g = groep('naam', x, y, 240), H = h * PI / 180; for (const s of [0, PI]) plaat(g, x, y, z + y0, H + s, 1.05, .23, NB[n], 0); }

  // ---------- alles in de scene
  const mk = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), licht = { emissive: '#ffc083', emissiveIntensity: 0 };
  // Verzinkte masten gebruiken de bestaande omgevingskaart. Gebruik
  // de hoogte vanaf de voet van iedere mast voor spatwater en aanslag.
  const mast=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.59,roughness:.34});
  mast.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float slHoog; varying vec3 slP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nslP=vec3(position.x,slHoog,position.z);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n#include <lu_gebruik>\nvarying vec3 slP;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float px=max(.0001,length(fwidth(slP)));
        float detail=1.-smoothstep(8.,30.,length(vViewPosition));
        if(detail>.001){
          vec3 plek=luGebruik(slP,vec3(0.,0.,1.),.96*detail,.84,.0,px,.96);
          float vuil=plek.x*(1.-smoothstep(.0,.56,slP.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.113,.084,.047),vuil);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.52,.52),plek.z*.48);
          roughnessFactor=mix(.34,.81,vuil);
          metalnessFactor=mix(.59,.17,vuil);
        }`);
  };
  mast.customProgramCacheKey=()=>'straatstaal1';
  const MAT = { band: mk({ map: vlakTex }), plat: mk({ map: vlakTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), ding: mk({}), mast, kop: mk(licht), bord: mk({ map: bordTex, alphaTest: .5, side: THREE.FrontSide }), naam: mk({ map: naamTex }) };
  const VER = mobiel ? { band: 170, plat: 210, ding: 190, mast: 460, kop: 460, bord: 150, naam: 120 } : { band: 300, plat: 340, ding: 340, mast: 800, kop: 800, bord: 260, naam: 200 };
  plaatsSchaduw();
  // Ook de losse gootstroken, de belijning en de bovenkant van de stoeprand
  // vangen sneeuw. Een deel van het straatbeeld blijft door de sneeuw zichtbaar.
  if(K.grondU?.sneeuw) for(const naam of ['plat','band']){
    const m=MAT[naam];
    m.customProgramCacheKey=()=>'winter-'+naam;
    m.onBeforeCompile=s=>{
      s.uniforms.sneeuw=K.grondU.sneeuw;
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float sneeuw;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.658,.722,.788),sneeuw*${naam==='plat'?'.91':'.72'});`);
    };
  }
  // Dunne houtnerf en verbleking in het hout van zitplanken.
  MAT.ding.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 houtLokaal;varying vec3 houtP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nhoutP=houtLokaal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 houtP;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(houtP.z>.5){
          float ax=houtP.x,seed=mod(houtP.z*.21,51.);
          float nerf=houtP.y*470.+seed+sin(ax*5.+seed)*2.1+sin(ax*10.+seed)*.39;
          float groef=sin(nerf+1.55*sin(nerf*.33))*.65+sin(nerf*2.7)*.35;
          float k=1.-smoothstep(2.,9.,gl_FragCoord.w>.0?1./gl_FragCoord.w:10.);
          diffuseColor.rgb*=.96+k*(groef*.16+.055*sin(nerf*.23));
        }`);
  };
  MAT.ding.customProgramCacheKey=()=>'straatHout1';
  for (const g of groepen.values()) { const q = new THREE.BufferGeometry(), F = a => new THREE.BufferAttribute(new Float32Array(a), 3); q.setAttribute('position', F(g.p)); q.setAttribute('normal', F(g.n)); q.setAttribute('color', F(g.c)); if(g.soort==='ding'){
      const nerf=new Float32Array(g.p.length);
      g.nerf?.forEach((a,i)=>nerf.set(a,i*3));
      q.setAttribute('houtLokaal',new THREE.BufferAttribute(nerf,3));
    }
    if (g.u.length) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.u), 2)); q.setIndex(g.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(g.i), 1) : new THREE.BufferAttribute(new Uint16Array(g.i), 1));
    if(g.hoog)q.setAttribute('slHoog',new THREE.BufferAttribute(new Float32Array(g.hoog),1));
    const m = new THREE.Mesh(q, MAT[g.soort]); m.name = 'straat_' + g.soort; m.receiveShadow = g.soort !== 'kop'; m.castShadow = g.soort === 'ding' || g.soort === 'mast'; if (g.soort === 'plat') m.renderOrder = 1; scene.add(m); zicht(m, VER[g.soort]); await adem(); }
  groepen.clear();

  // ---------- nacht: gloeiende koppen. Het licht op straat rekent lucht.js uit met deze plekken: [x, y, z, richting, hoogte, soort]
  K.lampen = lampen; K.opUur.push(n => { MAT.kop.emissiveIntensity = n * 2.6; }); // n = 0 dag, 1 nacht
  if (R.bots && R.bots.length) K.bots(new Int32Array(R.bots));
} });
