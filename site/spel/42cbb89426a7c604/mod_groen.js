// Begroeiing: bomen, heggen, struiken, bloemen, klimop, riet, gras om je heen. Alles wordt bij het starten in code gemaakt.
// Opbouw van dit bestand:  1 bladtekeningen (één atlas)   2 vormen (bomen met takken, struiken, planten)   3 materiaal (wind, tegenlicht)
//                          4 verre bomen (plaatjes van het eigen model)   5 poelen (alleen wat dichtbij en in beeld is)   6 heggen   7 gras   8 module
'use strict';
{
  // Deel 1 staat in een functie zonder iets van buiten: dezelfde tekst draait hier (voor de hulpjes) en in een aparte draad (voor het zware tekenwerk), zodat de speler geen hapering merkt.
  const DEEL1 = () => {
  const TAU = Math.PI * 2, klem = (v, a, b) => v < a ? a : v > b ? b : v, meng = (a, b, t) => a + (b - a) * t;
  const maakR = z => () => { z |= 0; z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hek = (x, y, n = 0) => { let h = Math.imul(Math.round(x * 50) | 0, 374761393) + Math.imul(Math.round(y * 50) | 0, 668265263) + n * 974711 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }; // vast toeval per plek
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // =====================================================================================================================
  // 1. Bladtekeningen: één atlas van 2048 x 3584 met takjes, bloemen, gras en schors
  // =====================================================================================================================
  const AT = 2048, AH = 3584, V = 256, VAK = { // [kolom, rij, breed, hoog] in vakken van 256
    linde: [0, 0, 2, 2], kastanje: [2, 0, 2, 2], berk: [4, 0, 2, 2], wilg: [6, 0, 2, 2], populier: [0, 2, 2, 2], conifeer: [2, 2, 2, 2], spar: [4, 2, 2, 2], bloesem: [6, 2, 2, 2], fruit: [0, 4, 2, 2],
    liguster: [2, 4, 1, 1], beuk: [3, 4, 1, 1], laurier: [4, 4, 1, 1], klimop: [5, 4, 1, 1], buxus: [6, 4, 1, 1], roos: [7, 4, 1, 1], hortbloem: [2, 5, 1, 1], hortblad: [3, 5, 1, 1], lavendel: [4, 5, 1, 1], siergras: [5, 5, 1, 1], riet: [6, 5, 1, 2], vasteA: [7, 5, 1, 1], vasteB: [7, 6, 1, 1],
    vasteC: [0, 6, 1, 1], bodem: [1, 6, 1, 1], gras: [2, 6, 1, 1], lang: [3, 6, 1, 1], klaver: [4, 6, 1, 1], paardenbloem: [5, 6, 1, 1], madelief: [0, 7, 1, 1], onkruid: [1, 7, 1, 1], schors: [2, 7, 2, 1], berkschors: [4, 7, 2, 1], palm: [6, 7, 1, 1], pot: [7, 7, 1, 1],
    esdoorn: [0, 8, 2, 2], dicht: [2, 8, 2, 2], gazon: [4, 8, 2, 1], fijn: [6, 8, 2, 2], kaars: [4, 9, 1, 1], pluis: [5, 9, 1, 1], grof: [0, 10, 2, 2], taxus: [2, 10, 2, 2], bloeitak: [4, 10, 2, 2], hazel: [6, 10, 2, 2], es: [0, 12, 2, 2], eik: [2, 12, 2, 2], kaal: [4, 12, 2, 2], uitloop: [6, 12, 2, 2] };
  const uvVak = n => { const [k, r, b, h] = VAK[n]; return [(k * V + 4) / AT, ((r + h) * V - 4) / AH, ((k + b) * V - 4) / AT, (r * V + 4) / AH]; }; // links, onder, rechts, boven; 4 beeldpunten rand houden

  const lobben = (l, diep, g, b) => { // handvormig blad met lobben: l = [[hoek, lengte], ...] rechterhelft van onder naar boven
    const p = [[0, 0]]; for (let i = 0; i < l.length; i++) { const [a, r] = l[i]; p.push([Math.sin(a) * r * b, -.36 - Math.cos(a) * r * .64]); if (i < l.length - 1) { const [c, q] = l[i + 1], m = (a + c) / 2, s = Math.min(r, q) * diep; p.push([Math.sin(m) * s * b, -.36 - Math.cos(m) * s * .64]); } }
    g.moveTo(0, 0); for (const q of p) g.lineTo(q[0], q[1]); for (const q of p.reverse()) g.lineTo(-q[0], q[1]); };
  const VORM = { // blad van (0,0) naar (0,-1), halve breedte b
    eik: (g, b) => lobben([[2.7, .42], [2.2, .68], [1.92, .52], [1.5, .9], [1.16, .66], [.82, .98], [.52, .72], [0, 1]], .9, g, b),
    ovaal: (g, b) => { g.moveTo(0, 0); g.bezierCurveTo(b * 1.2, -.15, b * 1.1, -.72, 0, -1); g.bezierCurveTo(-b * 1.1, -.72, -b * 1.2, -.15, 0, 0); },
    hart: (g, b) => { g.moveTo(0, -.08); g.bezierCurveTo(b * .5, .07, b * 1.3, -.05, b * 1.05, -.42); g.bezierCurveTo(b * .85, -.72, b * .22, -.84, 0, -1); g.bezierCurveTo(-b * .22, -.84, -b * .85, -.72, -b * 1.05, -.42); g.bezierCurveTo(-b * 1.3, -.05, -b * .5, .07, 0, -.08); },
    ruit: (g, b) => { g.moveTo(0, 0); g.quadraticCurveTo(b * 1.15, -.12, b, -.36); g.quadraticCurveTo(b * .5, -.72, 0, -1); g.quadraticCurveTo(-b * .5, -.72, -b, -.36); g.quadraticCurveTo(-b * 1.15, -.12, 0, 0); },
    lancet: (g, b) => { g.moveTo(0, 0); g.quadraticCurveTo(b * 1.8, -.35, 0, -1); g.quadraticCurveTo(-b * 1.8, -.35, 0, 0); },
    omei: (g, b) => { g.moveTo(0, 0); g.bezierCurveTo(b * .3, -.35, b * 1.5, -.86, 0, -1); g.bezierCurveTo(-b * 1.5, -.86, -b * .3, -.35, 0, 0); },
    plataan: (g, b) => lobben([[2.35, .62], [1.35, 1.05], [.72, .82], [0, 1]], .62, g, b), klimop: (g, b) => lobben([[2.3, .7], [1.2, .95], [0, 1]], .66, g, b) };

  function maakAtlas(R) {
    const doek = document.createElement('canvas'); doek.width = AT; doek.height = AH; const g = doek.getContext('2d', { willReadFrequently: true });
    const kl = (c, f, w = .1) => { const s = f * (1 + (R() - .5) * w), q = (R() - .5) * w; return `rgb(${klem(c[0] * (s + q * .9), 0, 255) | 0},${klem(c[1] * (s + q * .35), 0, 255) | 0},${klem(c[2] * (s - q * .6), 0, 255) | 0})`; };
    // De stand van elk blad in de scheut. Twee kanalen op halve resolutie zijn genoeg
    // voor de richting van de bladhelften. Gebruik geen camera-afhankelijke ruis.
    const draai = maakR(29671), vlak = document.createElement('canvas');
    vlak.width = AT / 2; vlak.height = AH / 2;
    const G = vlak.getContext('2d',{willReadFrequently:true});
    G.fillStyle='#808080';G.fillRect(0,0,vlak.width,vlak.height);G.scale(.5,.5);
    const ronding = (x,y,a,l,b,vorm) => {
      if(l<6)return;
      const c=Math.cos(a),s=Math.sin(a),z=(draai()-.5)*1.12,h=(draai()-.56)*1.12,knik=.25+.18*draai();
      const kleur=(t,k) => {
        const du=t*c-k*s,dv=t*s+k*c;
        return 'rgb('+Math.round(128+du*96)+','+Math.round(128+dv*96)+',128)';
      };
      G.save(); G.translate(x,y);G.rotate(a);G.scale(l,l);
      G.beginPath();VORM[vorm](G,b);
      const v=G.createLinearGradient(-b,-.18,b,-.63);
      v.addColorStop(0,kleur(z-knik,h+.26));v.addColorStop(.46,kleur(z-knik*.68,h-.13));
      v.addColorStop(.55,kleur(z+knik,h+.05));v.addColorStop(1,kleur(z+knik*.6,h-.38));
      G.fillStyle=v;G.fill();G.restore();
    };
    const blad = (x, y, a, l, b, vorm, c, f) => { // één blad, met nerf en een donkere helft
      if (c[1] > c[0]) { const z = R(); c = z < .006 ? [128, 116, 66] : z < .018 ? [100, 80, 56] : z > .88 ? [c[0] * 1.16, c[1] * 1.1, c[2] * .9] : z > .68 ? [c[0] * .82, c[1] * .9, c[2] * 1.08] : c; } // niet elk blad is even oud: een enkel geel of bruin blad, jong licht en oud blauwgroen
      ronding(x,y,a,l,b,vorm);
      g.save(); g.translate(x, y); g.rotate(a); g.scale(l, l); g.beginPath(); VORM[vorm](g, b); g.fillStyle = kl(c, f); g.fill();
      if (l > 9) { g.save(); g.clip(); g.fillStyle = 'rgba(8,22,4,.16)'; g.fillRect(R() < .5 ? 0 : -2, -2, 2, 3); if (l > 30) { g.strokeStyle = 'rgba(215,232,150,.17)'; g.lineWidth = .016; g.beginPath(); for (let i = 1; i < 6; i++) { const q = -i * .15; for (const s of [-1, 1]) { g.moveTo(0, q); g.lineTo(s * b * 1.1, q - .24); } } g.stroke(); } g.restore(); g.strokeStyle = 'rgba(220,235,165,.38)'; g.lineWidth = Math.max(.022, .8 / l); g.beginPath(); g.moveTo(0, .04); g.lineTo(0, -.92); g.stroke(); } g.restore(); };
    const lijn = (p, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.stroke(); };
    const vak = (n, f) => { const [k, r, b, h] = VAK[n]; g.save(); g.beginPath(); g.rect(k * V, r * V, b * V, h * V); g.clip(); g.translate(k * V, r * V); G.save();G.translate(k*V,r*V);G.beginPath();G.rect(0,0,b*V,h*V);G.clip();const uit = f(b * V, h * V); G.restore();g.restore(); return uit; };
    // takje: hoofdas met zijtakjes en bladeren; donker achteraan, licht vooraan
    const takje = (n, { zij = 6, lz = .36, hz = .9, bl = 10, l = .11, b = .4, vorm = 'ovaal', c, hout = '#5b4a35', hang = 0, spreid = .9, steel = .25, top = .1, hand = 0, dik = 5 }) => vak(n, (w, h) => {
      const L = [], as = [], x0 = w / 2, y0 = h - 3, yT = h * top + h * lz * .35, m = w * .018 + 3;
      const tak = (x, y, a, len, aantal, z) => { const kx = (R() - .5) * .5, p = [[x, y]]; let q = a; const st = 8; for (let i = 0; i < st; i++) { q += kx / st + (hang ? Math.sign(Math.sin(q) || 1) * hang / st : 0); x += Math.sin(q) * len / st; y -= Math.cos(q) * len / st; p.push([x, y, q]); }
        as.push([p, z]); for (let i = 0; i < aantal; i++) { const t = (i + .6) / aantal, k = p[Math.min(st, Math.max(1, Math.round((.12 + .88 * t) * st)))], s = i % 2 ? 1 : -1; L.push([k[0], k[1], k[2] + (i === aantal - 1 ? 0 : s * (spreid + (R() - .5) * .7)), l * w * (.72 + R() * .5) * (1 - .25 * t), z + R() * .5]); } };
      tak(x0, y0, (R() - .5) * .12, y0 - yT, 5, .5); for (let i = 0; i < zij; i++) { const t = (i + .3 + R() * .4) / zij, s = i % 2 ? 1 : -1; tak(x0 + (R() - .5) * 4, y0 - (y0 - yT) * (.1 + .85 * t), s * (hz + (R() - .5) * .3) * (1 - .35 * t), w * lz * (1.05 - .5 * Math.abs(t - .35)), bl, R()); }
      for (const [p] of as) { g.strokeStyle = hout; g.lineCap = 'round'; for (let i = 1; i < p.length; i++) { g.lineWidth = dik * w / 512 * (1.15 - i / p.length); g.beginPath(); g.moveTo(p[i - 1][0], p[i - 1][1]); g.lineTo(p[i][0], p[i][1]); g.stroke(); } }
      L.sort((p, q) => p[4] - q[4]); const N = L.length;
      L.forEach(([x, y, a, ll, z], i) => { const f = (.5 + .62 * i / N) * (.78 + .44 * R()); const px = x + Math.sin(a) * ll * steel, py = y - Math.cos(a) * ll * steel; if (hand) { for (let j = 0; j < hand; j++) { const h2 = a + (j - (hand - 1) / 2) * .62, l2 = ll * (1 - .13 * Math.abs(j - (hand - 1) / 2)); const tx = px + Math.sin(h2) * l2, ty = py - Math.cos(h2) * l2; if (tx < m || tx > w - m || ty < m || ty > h - 2) continue; blad(px, py, h2, l2, b, vorm, c, f * (.92 + R() * .16)); } return; } const tx = px + Math.sin(a) * ll, ty = py - Math.cos(a) * ll; if (tx < m || tx > w - m || ty < m || ty > h - 2 || px < m || px > w - m) return; g.strokeStyle = hout; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); blad(px, py, a, ll, b, vorm, c, f); }); return L; });

    takje('linde', { zij: 11, bl: 12, l: .082, b: .43, vorm: 'hart', c: [86, 112, 48], hang: .35 });
    takje('kastanje', { zij: 7, bl: 5, l: .15, b: .18, vorm: 'omei', c: [84, 112, 45], hand: 5, steel: .3, lz: .3 });
    takje('berk', { zij: 10, bl: 14, l: .058, b: .36, vorm: 'ruit', c: [112, 136, 62], hang: .9, dik: 3, hout: '#4a3a30', lz: .42 });
    takje('wilg', { zij: 11, bl: 15, l: .11, b: .085, vorm: 'lancet', c: [100, 124, 62], spreid: .55, dik: 3, hout: '#7a7440', hz: .6, lz: .42 });
    takje('populier', { zij: 10, bl: 12, l: .078, b: .45, vorm: 'ruit', c: [94, 119, 57], hang: .15, hz: .7 });
    takje('fruit', { zij: 10, bl: 12, l: .082, b: .3, vorm: 'ovaal', c: [88, 115, 49], hz: .8 });
    // Dichte waaiers met verschillende lengtes, een losse eindknop en schubben.
    vak('conifeer',(w,h)=>{
      const r=maakR(880),twijg=(x,y,a,l,orde,f)=>{
        const n=orde===2?10:orde?7:5,bocht=(r()-.5)*.8,st=l/n;
        for(let i=0;i<n;i++){
          const t=i/n; a+=bocht/n+(r()-.5)*.11;
          const u=Math.sin(a),v=-Math.cos(a),X=x+u*st,Y=y+v*st;
          const c=orde===2&&t<.62?[94,82,52]:[69+15*t,101+20*t,53+7*t],I=f*(.73+.32*t);
          g.strokeStyle=kl(c,I,.18);g.lineWidth=(orde===2?5:orde?3.6:2.1)*(1-.6*t);g.lineCap='round';
          g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
          if(orde&&i>0&&i<n-1){
            for(const s of [-1,1]){
              const q=s===1?.7:.34,b=(orde===2?.51:.43)*l*(1-t*.9)*(.69+.4*r());
              twijg(meng(x,X,q),meng(y,Y,q),a+s*(.49+.46*r()),b,orde-1,f*(.77+.34*r()));
            }
          }else if(!orde||i>0){
            const L=4.2+6*r();
            for(const s of [-1,1]){
              const ang=a+s*(.26+.37*r()),k=f*(.76+.18*t+.27*r());
              blad(x+v*s*.6,y-u*s*.6,ang,L,.205,'lancet',c,k);
            }
          }
          x=X;y=Y;
        }
        blad(x,y,a,10,.21,'omei',[111,139,71],f);
      };
      for(const i of [0,4,1,3,2]){
        const s=(i-2)*.5;
        twijg(w*.5+s*2,h-4,s*(.63+.2*r()),h*(.84-.35*Math.abs(s))*(.91+.14*r()),2,i===2?1.12:.64+.27*r());
      }
    });
    // spar: tak met naalden en hangende zijtakjes
    vak('spar', (w, h) => { const c = [66, 90, 48], tak = (x, y, a, l, n, d) => { let q = a; for (let i = 0; i < n; i++) { const X = x + Math.sin(q) * l / n, Y = y - Math.cos(q) * l / n; g.strokeStyle = '#5a4632'; g.lineWidth = d ? 3.4 : 2; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); const f = .6 + .55 * i / n + .1 * R(); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const t = j / 3, a2 = q + s * (.75 + R() * .35), nl = w * .03 * (1 - .4 * i / n); g.strokeStyle = kl(c, f, .16); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + (X - x) * t, y + (Y - y) * t); g.lineTo(x + (X - x) * t + Math.sin(a2) * nl, y + (Y - y) * t - Math.cos(a2) * nl); g.stroke(); } if (d && i > 1 && i < n - 1) { const s = i % 2 ? 1 : -1; tak(X, Y, q + s * .8, l * .42 * (1.1 - i / n), 11, 0); } x = X; y = Y; q += (R() - .5) * .06; } };
      g.lineCap = 'round'; tak(w / 2, h - 4, 0, h * .93, 22, 1); for (const s of [-1, 1]) { tak(w / 2, h * .93, s * .55, h * .62, 16, 1); tak(w / 2, h * .8, s * .95, h * .46, 13, 1); } });
    const bloem = (x, y, r, n, f, hart) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + f * 9; g.fillStyle = `rgb(${255 * f | 0},${250 * f | 0},${250 * f | 0})`; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .52, y + Math.sin(a) * r * .52, r * .56, r * .42, a, 0, TAU); g.fill(); } if (hart) { g.fillStyle = hart; g.beginPath(); g.arc(x, y, r * .24, 0, TAU); g.fill(); } };
    takje('bloesem', { zij: 8, bl: 5, l: .1, b: .26, vorm: 'ovaal', c: [128, 138, 66], hout: '#4a3228', hz: .8 });
    vak('bloesem', (w, h) => { for (let i = 0; i < 150; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .4, x = w * (.5 + Math.cos(a) * r), y = h * (.46 + Math.sin(a) * r); bloem(x, y, w * (.022 + R() * .012), 5, .72 + .28 * i / 150, i % 3 ? null : '#b07a62'); } });
    takje('liguster', { zij: 8, bl: 9, l: .15, b: .27, vorm: 'ovaal', c: [88, 119, 44], hz: .75, lz: .4, dik: 6 });
    takje('beuk', { zij: 7, bl: 7, l: .2, b: .36, vorm: 'ovaal', c: [95, 123, 48], hz: .85, lz: .38, dik: 6 });
    takje('laurier', { zij: 5, bl: 4, l: .36, b: .21, vorm: 'ovaal', c: [72, 108, 40], hz: .7, lz: .34, dik: 8, hout: '#6b7a3a' });
    takje('klimop', { zij: 7, bl: 6, l: .2, b: .58, vorm: 'klimop', c: [60, 89, 39], hz: 1, lz: .38, dik: 5 });
    takje('buxus', { zij: 10, bl: 11, l: .085, b: .34, vorm: 'ovaal', c: [78, 107, 41], hz: .8, lz: .4, dik: 5 });
    takje('roos', { zij: 7, bl: 6, l: .17, b: .36, vorm: 'ovaal', c: [68, 96, 42], hz: .8, lz: .4, dik: 5, hout: '#55652f' });
    vak('roos', (w, h) => { for (let i = 0; i < 5; i++) { const x = w * (.18 + .64 * R()), y = h * (.12 + .5 * R()), r = w * (.04 + .026 * R()); for (let k = 0; k < 9; k++) { const t = 1 - k / 9, a = R() * TAU, f = .62 + .4 * (1 - t) * R() + .28 * t; g.fillStyle = `rgb(${250 * f | 0},${244 * f | 0},${246 * f | 0})`; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .3 * t, y + Math.sin(a) * r * .3 * t, r * t + 1, r * t * .82 + 1, a, 0, TAU); g.fill(); } } });
    vak('hortbloem', (w, h) => { for (let i = 0; i < 210; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .43 * (1 - .35 * i / 210), f = .55 + .42 * i / 210; bloem(w * (.5 + Math.cos(a) * r), h * (.5 + Math.sin(a) * r * .86), w * .045, 4, f, null); } });
    takje('hortblad', { zij: 4, bl: 3, l: .4, b: .36, vorm: 'ovaal', c: [90, 120, 50], hz: .8, lz: .3, dik: 6, hout: '#6b7a3a', steel: .1 });
    vak('lavendel', (w, h) => { for (let i = 0; i < 34; i++) { const x0 = w * (.5 + (R() - .5) * .3), a = (R() - .5) * .8, l = h * (.62 + R() * .33), x1 = x0 + Math.sin(a) * l, y1 = h - Math.cos(a) * l; if (x1 < 8 || x1 > w - 8) continue; lijn([x0, h, x0 + (x1 - x0) * .35, h - l * .5, x1, y1], 1.6, kl([124, 140, 98], .9)); if (i % 3) for (let k = 0; k < 13; k++) { const t = 1 - k * .021, f = .55 + R() * .4; g.fillStyle = `rgb(${225 * f | 0},${215 * f | 0},${240 * f | 0})`; g.beginPath(); g.ellipse(meng(x0, x1, t) + (R() - .5) * 5 - (x1 - x0) * .02, meng(h, y1, t), 3.6, 3, 0, 0, TAU); g.fill(); } } for (let i = 0; i < 60; i++) { const x0 = w * (.5 + (R() - .5) * .42), a = (R() - .5) * 1.1, l = h * (.2 + R() * .25); lijn([x0, h, x0 + Math.sin(a) * l * .4, h - l * .6, x0 + Math.sin(a) * l, h - l], 3, kl([132, 148, 112], .6 + .5 * i / 60)); } });
    const sprieten = (n, aantal, c, { b = 4, l0 = .5, l1 = 1, waaier = .5, breed = .9, pluim = null, dor = .1 } = {}) => vak(n, (w, h) => { for (let i = 0; i < aantal; i++) { const x0 = w * (.5 + (R() - .5) * breed), a = (R() - .5) * 2 * waaier + (x0 / w - .5) * waaier, l = h * (l0 + (l1 - l0) * R()) * .97, x1 = klem(x0 + Math.sin(a) * l, 5, w - 5), y1 = h - Math.cos(a) * l * .98, k = R() < dor ? [168, 158, 98] : c, f = .5 + .6 * i / aantal, mx = x0 + (x1 - x0) * .3, my = h - (h - y1) * .6, B = b * (.7 + .6 * R());
      const gr = g.createLinearGradient(0, h, 0, y1); gr.addColorStop(0, kl(k, f * .62)); gr.addColorStop(1, kl(k, f * 1.12)); g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - B / 2, h); g.quadraticCurveTo(mx - B / 2, my, x1, y1); g.quadraticCurveTo(mx + B / 2, my, x0 + B / 2, h); g.fill(); if (pluim && R() < pluim.kans) { for (let q = 0; q < 46; q++) { const t = 1 - q / 46 * pluim.l, xx = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * x1, yy = (1 - t) * (1 - t) * h + 2 * t * (1 - t) * my + t * t * y1, s = Math.sin(Math.min(1, q / 26 + .12) * Math.PI * .9) * pluim.b, a2 = (R() - .5) * 2.4; g.strokeStyle = kl(pluim.c, .7 + R() * .45); g.lineWidth = 1.5; g.beginPath(); g.moveTo(xx, yy); g.lineTo(klem(xx + Math.sin(a2) * s, 3, w - 3), Math.max(3, yy - Math.abs(Math.cos(a2)) * s * .8)); g.stroke(); } } } });
    sprieten('gras', 46, [112, 140, 62], { b: 6.5, l0: .4, l1: 1, waaier: .32, breed: .94 });
    sprieten('lang', 40, [120, 142, 72], { b: 5, l0: .5, l1: 1, waaier: .4, breed: .6, dor: .22, pluim: { kans: .22, l: .22, b: 6, c: [176, 166, 118] } });
    sprieten('siergras', 60, [142, 152, 92], { b: 3, l0: .55, l1: 1, waaier: .62, breed: .22, dor: .3, pluim: { kans: .2, l: .24, b: 11, c: [205, 188, 150] } });
    sprieten('riet', 24, [138, 148, 84], { b: 6, l0: .6, l1: 1, waaier: .1, breed: .8, dor: .35, pluim: { kans: .5, l: .14, b: 20, c: [148, 122, 98] } });
    vak('riet', (w, h) => { for (let i = 0; i < 46; i++) { const x = w * (.1 + .8 * R()), y = h * (.25 + .7 * R()), s = R() < .5 ? 1 : -1, l = w * (.25 + .25 * R()), x1 = klem(x + s * l * .8, 5, w - 5); g.fillStyle = kl(R() < .25 ? [176, 160, 104] : [130, 148, 78], .7 + .4 * R()); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * l * .4, y - l * .75, x1, y - l * .5); g.quadraticCurveTo(x + s * l * .4, y - l * .62, x, y + 8); g.fill(); } });
    // vaste planten: A ooievaarsbek (bol met bloemetjes), B varen/daglelie, C hoge bloeiers
    vak('vasteA', (w, h) => { for (let i = 0; i < 90; i++) { const x0 = w * .5, a = (R() - .5) * 2.3, l = h * (.3 + .58 * R()), x = x0 + Math.sin(a) * l * .82, y = h - Math.cos(a) * l * .9 - 6; if (x < 20 || x > w - 20 || y < 16) continue; if (i < 22) lijn([x0, h, x0 + (x - x0) * .3, h - l * .6, x, y], 1.8, kl([96, 122, 58], .7)); blad(x, y, a + (R() - .5), w * .13, .62, 'plataan', [98, 132, 60], .55 + .5 * i / 90); } for (let i = 0; i < 26; i++) { const a = (R() - .5) * 2, l = h * (.55 + .34 * R()); bloem(klem(w * .5 + Math.sin(a) * l * .8, 14, w - 14), Math.max(14, h - Math.cos(a) * l), w * .034, 5, .75 + .25 * R(), null); } });
    vak('vasteB', (w, h) => { for (let i = 0; i < 26; i++) { const a = (i / 25 - .5) * 2.1 + (R() - .5) * .2, l = h * (.66 + .28 * R()), x0 = w * .5, X = x0 + Math.sin(a) * l * .66, Y = h - Math.cos(a * .7) * l * .92, f = .55 + .5 * R(), mx = x0 + Math.sin(a) * l * .16, my = h - l * .62; const n = 26; for (let k = 2; k < n; k++) { const t = k / n, x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * X, y = (1 - t) * (1 - t) * h + 2 * t * (1 - t) * my + t * t * Y, dx = 2 * (1 - t) * (mx - x0) + 2 * t * (X - mx), dy = 2 * (1 - t) * (my - h) + 2 * t * (Y - my), q = Math.atan2(dx, -dy), s = w * .085 * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** .6 * (1.15 - t); for (const z of [-1, 1]) { const ex = x + Math.sin(q + z * 1.15) * s, ey = y - Math.cos(q + z * 1.15) * s; if (ex < 4 || ex > w - 4 || ey < 4) continue; g.strokeStyle = kl([104, 138, 62], f, .14); g.lineWidth = 3.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); } } } });
    vak('vasteC', (w, h) => { for (let i = 0; i < 60; i++) { const x0 = w * (.5 + (R() - .5) * .4), a = (R() - .5) * 1.4, l = h * (.22 + .36 * R()); blad(x0, h - 2 - R() * h * .1, a, l, .12, 'lancet', [100, 130, 66], .5 + .5 * i / 60); } for (let i = 0; i < 15; i++) { const x0 = w * (.5 + (R() - .5) * .4), a = (R() - .5) * .62, l = h * (.62 + .33 * R()), X = klem(x0 + Math.sin(a) * l, 16, w - 16), Y = h - Math.cos(a) * l; lijn([x0, h, x0 + (X - x0) * .3, h - l * .5, X, Y + 5], 2, kl([104, 126, 66], .85)); for (let k = 0; k < 24; k++) { const t = 1 - k / 24 * .3; bloem(meng(x0, X, t) + (R() - .5) * 9, Math.max(7, meng(h, Y, t)), 3.8, 4, .62 + .36 * R(), null); } for (let k = 0; k < 5; k++) { const t = .2 + .5 * R(); blad(meng(x0, X, t), meng(h, Y, t), (R() < .5 ? -1 : 1) * (.7 + R() * .4), w * .13, .13, 'lancet', [100, 130, 66], .6 + .4 * R()); } } });
    vak('bodem', (w, h) => { for (let i = 0; i < 210; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .43; blad(w * (.5 + Math.cos(a) * r), h * (.5 + Math.sin(a) * r), R() * TAU, w * .075, .42, 'ovaal', [96, 128, 60], .45 + .65 * i / 210); } });
    vak('klaver', (w, h) => { for (let i = 0; i < 46; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .4, x = w * (.5 + Math.cos(a) * r), y = h * (.5 + Math.sin(a) * r), q = R() * TAU; for (let k = 0; k < 3; k++) blad(x, y, q + k * TAU / 3, w * .05, .56, 'omei', [96, 132, 66], .6 + .5 * i / 46); } });
    vak('paardenbloem', (w, h) => { for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + R() * .3, l = w * (.3 + .14 * R()); g.save(); g.translate(w / 2, h / 2); g.rotate(a); g.fillStyle = kl([98, 128, 56], .6 + .5 * R()); g.beginPath(); g.moveTo(0, 0); for (let k = 1; k <= 6; k++) { const t = k / 6; g.lineTo(w * .036 * (.4 + t), -l * (t - .1)); g.lineTo(w * .014, -l * (t - .03)); } g.lineTo(0, -l); for (let k = 6; k >= 1; k--) { const t = k / 6; g.lineTo(-w * .014, -l * (t - .03)); g.lineTo(-w * .036 * (.4 + t), -l * (t - .1)); } g.fill(); g.restore(); } for (const [x, y] of [[.42, .4], [.62, .58]]) for (let k = 0; k < 70; k++) { const a = R() * TAU, r = w * .06 * (1 - k / 90); g.strokeStyle = `rgb(${226 + R() * 26 | 0},${176 + R() * 30 | 0},${18 + R() * 20 | 0})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(w * x, h * y); g.lineTo(w * x + Math.cos(a) * r, h * y + Math.sin(a) * r); g.stroke(); } });
    vak('madelief', (w, h) => { const m = w / 2; for (const [n, l, f] of [[17, .47, .9], [19, .43, 1]]) for (let i = 0; i < n; i++) { const a = (i + .3 * R()) / n * TAU + l * 9, r = w * l * (.9 + .1 * R()), q = f * (.93 + .07 * R()); g.save(); g.translate(m, m); g.rotate(a); g.fillStyle = `rgb(${250 * q | 0},${249 * q | 0},${248 * q | 0})`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * .03, -r * .4, w * .052, -r * .9, 0, -r); g.bezierCurveTo(-w * .052, -r * .9, -w * .03, -r * .4, 0, 0); g.fill(); g.restore(); } for (let i = 0; i < 90; i++) { const a = R() * TAU, r = Math.sqrt(i / 90) * w * .125, f = 1.05 - .35 * i / 90 + .1 * R(); g.fillStyle = `rgb(${klem(222 * f, 0, 255) | 0},${168 * f | 0},${20 * f | 0})`; g.beginPath(); g.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, w * .018, 0, TAU); g.fill(); } }); // een bloempje; de groepjes ontstaan in deel 8 bij het gras
    vak('onkruid', (w, h) => { for (let i = 0; i < 42; i++) { const x0 = w * (.5 + (R() - .5) * .3), a = (R() - .5) * 2.4, l = h * (.25 + .62 * R()) * (1 - .3 * Math.abs(a)), X = klem(x0 + Math.sin(a) * l, 10, w - 10), Y = Math.max(8, h - Math.cos(a) * l); lijn([x0, h, x0 + (X - x0) * .25, h - l * .55, X, Y], 1.8, kl([108, 128, 64], .8)); for (let k = 0; k < 5; k++) { const t = .35 + .65 * k / 5; blad(meng(x0, X, t), meng(h, Y, t), a + (k % 2 ? 1 : -1) * .9, w * .085, .3, 'ovaal', [106, 132, 62], .6 + .5 * R()); } } });
    // schors: ligt op zijn kant in het vak (lengte van de stam = horizontaal)
    vak('schors', (w, h) => { g.fillStyle = '#6c665a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h; g.fillStyle = R() < .5 ? `rgba(52,45,36,${.12 + R() * .2})` : `rgba(138,130,112,${.1 + R() * .18})`; for (const d of [-h, 0, h]) { g.beginPath(); g.ellipse(x, y + d, 8 + R() * 26, 3 + R() * 9, 0, 0, TAU); g.fill(); } } // schollen
      for (let i = 0; i < 620; i++) { const y = R() * h, x = R() * w, l = 9 + R() * R() * 58, q = (R() - .5) * 8, dik = 1 + R() * 3.2; for (const d of [-h, 0, h]) { lijn([x, y + d, x + l * .5, y + d + q, x + l, y + d + (R() - .5) * 6], dik, `rgba(34,28,21,${.2 + R() * .32})`); lijn([x + 2, y + d - dik, x + l * .5, y + d + q - dik, x + l - 2, y + d - dik], 1.2, `rgba(150,142,122,${.07 + R() * .15})`); } } // groeven
      for (let i = 0; i < 700; i++) { g.fillStyle = R() < .5 ? `rgba(150,158,132,${.08 + R() * .22})` : `rgba(36,30,24,${.1 + R() * .25})`; g.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 4); } // korstmos en putjes
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${86 + R() * 24 | 0},${104 + R() * 22 | 0},62,${.05 + R() * .09})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 55, 8 + R() * 24, 0, 0, TAU); g.fill(); } });
    vak('berkschors', (w, h) => { g.fillStyle = '#d2cfc5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < .5 ? '250,248,242' : '176,164,150'},${.1 + R() * .2})`; g.fillRect(R() * w, R() * h, 3 + R() * 10, 20 + R() * 90); } for (let i = 0; i < 130; i++) { const y = R() * h, l = 6 + R() * R() * 90; g.fillStyle = `rgba(52,44,40,${.45 + R() * .45})`; for (const d of [-h, 0, h]) g.fillRect((i * 97.3) % w, y + d, 1.4 + R() * 2.4, l); } for (let i = 0; i < 700; i++) { g.fillStyle = R() < .5 ? `rgba(96,86,74,${.1 + R() * .25})` : `rgba(128,134,104,${.08 + R() * .2})`; g.fillRect(R() * w, R() * h, 2 + R() * 9, 2 + R() * 7); } for (let i = 0; i < 6; i++) { const x = R() * w, y = R() * h; for (const d of [-h, 0, h]) for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(48,42,38,${.3 + R() * .35})`; g.fillRect(x + (R() - .5) * 9, y + d + (R() - .5) * (10 + R() * 16), 2 + R() * 4, 3 + R() * 7); } } });
    vak('palm', (w, h) => { lijn([w / 2, h, w / 2 + 6, h * .5, w / 2, 14], 6, '#8a9a52'); for (let i = 0; i < 44; i++) { const t = i / 44, y = h - t * (h - 16), s = i % 2 ? 1 : -1, l = w * .46 * Math.sin(Math.min(1, t * 1.02 + .12) * Math.PI) ** .7; blad(w / 2 + 3, y, s * (1.05 - .5 * t), l, .05, 'lancet', [92, 128, 58], .65 + .45 * R()); } });
    vak('pot', (w, h) => { const q = [['#a8653f', 0, 0], ['#a7a49c', 1, 0], ['#4a4c4d', 0, 1], ['#4a3828', 1, 1]]; for (const [c, x, y] of q) { g.fillStyle = c; g.fillRect(x * w / 2, y * h / 2, w / 2, h / 2); for (let i = 0; i < 300; i++) { g.fillStyle = R() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.07)'; g.fillRect(x * w / 2 + R() * (w / 2 - 8), y * h / 2 + R() * (h / 2 - 8), 2 + R() * 8, 2 + R() * 6); } } });
    // ---- soorten voor struiken en straatbomen
    takje('esdoorn', { zij: 9, bl: 7, l: .125, b: .66, vorm: 'plataan', c: [104, 132, 50], hz: .85, lz: .36, dik: 4, steel: .3 });
    takje('fijn', { zij: 13, bl: 17, l: .05, b: .3, vorm: 'ovaal', c: [92, 121, 48], hz: .75, lz: .42, dik: 3, spreid: 1 });
    takje('grof', { zij: 9, bl: 9, l: .1, b: .36, vorm: 'ovaal', c: [84, 114, 46], hz: .85, lz: .38, dik: 4 });
    takje('hazel', { zij: 9, bl: 8, l: .115, b: .5, vorm: 'hart', c: [98, 126, 52], hz: .85, lz: .38, dik: 4 });
    takje('eik', { zij: 12, bl: 10, l: .086, b: .54, vorm: 'eik', c: [82, 106, 46], hz: .8, lz: .4, dik: 4, steel: .16 });
    // es: samengestelde bladeren (een steeltje met vier paar smalle blaadjes en een eindblad), met veel lucht ertussen
    vak('es', (w, h) => { const c = [100, 122, 66], samen = (x, y, a, len, f) => { const X = x + Math.sin(a) * len, Y = y - Math.cos(a) * len; lijn([x, y, (x + X) / 2, (y + Y) / 2, X, Y], 2.4, '#66743f'); for (let k = 1; k <= 4; k++) { const t = k / 4.5; for (const s of [-1, 1]) blad(x + (X - x) * t, y + (Y - y) * t, a + s * (.95 + R() * .35), len * .4, .25, 'omei', c, f * (.86 + R() * .28)); } blad(X, Y, a, len * .4, .25, 'omei', c, f); };
      for (const [q, x, y, a, len, n] of [[0, .5, .99, -.04, .6, 6], [1, .5, .78, -.8, .28, 3], [2, .5, .68, .85, .28, 3]]) { const x0 = w * x, y0 = h * y, x1 = x0 + Math.sin(a) * h * len, y1 = y0 - Math.cos(a) * h * len; lijn([x0, y0, (x0 + x1) / 2 + 9, (y0 + y1) / 2, x1, y1], q ? 4 : 6, '#6d6a50'); for (let i = 0; i < n; i++) { const t = (i + .7) / n, s = i % 2 ? 1 : -1; samen(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, a + s * (.75 + R() * .5), w * (.17 + .05 * R()), .55 + .5 * t + .1 * R()); } samen(x1, y1, a, w * .18, 1.1); } });
    // kale plek: korrelige aarde met dood gras en een rafelige rand
    vak('kaal', (w, h) => { for (let i = 0; i < 3000; i++) { const a = R() * TAU, r = Math.pow(R(), .7) * .45 * (.78 + .22 * Math.sin(a * 5 + 1) * Math.sin(a * 3)), q = R(); g.fillStyle = kl(q < .12 ? [156, 138, 82] : q < .2 ? [92, 96, 48] : [124, 96, 50], .7 + R() * .55, .16); g.beginPath(); g.ellipse(w * (.5 + Math.cos(a) * r), h * (.5 + Math.sin(a) * r), 2 + R() * 7, 1.5 + R() * 4, R() * 3, 0, TAU); g.fill(); } });
    // taxus: platte twijgen met twee rijen naalden. Was met 2 beeldpunten dunne naalden maar 6% van het vak: de kaarten waren leeg en je zag alleen de gladde kern met spikkels
    vak('taxus', (w, h) => { const c = [55, 79, 33], twijg = (x, y, a, len, f, kx) => { const n = Math.round(len / (w * .0135)), N = []; let q = a; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const X = x + Math.sin(q) * len / n, Y = y - Math.cos(q) * len / n; g.strokeStyle = i < n * .55 ? '#453d28' : '#566e34'; g.lineWidth = 3.8 - 2.2 * i / n; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); N.push([X, Y, q, i / n]); x = X; y = Y; q += kx / n; }
      for (const [X, Y, r, d] of N) for (const s of [-1, 1]) { const nl = w * .084 * (d > .75 ? 1 - (d - .75) * 1.7 : .82 + .24 * d) * (.85 + .3 * R()), a2 = r + s * (1.2 - .6 * d) + (R() - .5) * .24, tx = X + Math.sin(a2) * nl, ty = Y - Math.cos(a2) * nl; if (tx < 7 || tx > w - 7 || ty < 7 || ty > h - 3) continue; blad(X, Y, a2, nl, .1, 'lancet', c, f * (.82 + .4 * d) * (.88 + .24 * R())); } };
      const M = 11, L = []; for (let i = 0; i < M; i++) { const d = (i + .5) / M, s = i % 2 ? 1 : -1; L.push([w / 2, h * (.95 - .72 * d), s * (.98 - .3 * d) + (R() - .5) * .22, w * (.5 - .2 * d) * (.88 + .24 * R()), R(), -s * .35]); } L.sort((p, q) => p[4] - q[4]); L.forEach((q, i) => twijg(q[0], q[1], q[2], q[3], .56 + .5 * i / M, q[5])); twijg(w / 2, h - 3, (R() - .5) * .08, h * .9, 1.12, (R() - .5) * .2); });
    { const L = takje('bloeitak', { zij: 11, bl: 12, l: .06, b: .32, vorm: 'ovaal', c: [94, 122, 52], hz: .7, lz: .42, dik: 3 }); vak('bloeitak', () => { for (const q of L) if (R() < .42) { const n = 7 + R() * 6 | 0; for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 13; bloem(q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, 5.4, 5, .74 + .26 * i / n, null); } } }); }
    // bloemkaars van de paardenkastanje: bloeit in mei
    vak('kaars', (w, h) => { lijn([w / 2, h, w / 2, h * .5, w / 2, h * .06], 5, '#8d9a58'); for (let i = 0; i < 150; i++) { const t = i / 150, y = h * (.95 - .88 * t), b = w * .3 * Math.sin(Math.min(1, t * .95 + .12) * Math.PI) ** .7 + 6, x = w / 2 + (R() - .5) * 2 * b; bloem(x, y, 13 - 5 * t, 5, .72 + .28 * R(), R() < .5 ? '#d9a860' : R() < .5 ? '#c9737a' : null); } });
    vak('pluis', (w, h) => { for (let i = 0; i < 260; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .42, x = w * (.5 + Math.cos(a) * r), y = h * (.5 + Math.sin(a) * r); bloem(x, y, 9, 5, .66 + .34 * i / 260, null); } });
    // kort gazon: strook van een halve meter met fijne sprieten
    vak('gazon', (w, h) => { const n = 330; for (let i = 0; i < n; i++) { const f = i / n, x0 = R() * w, l = h * (.42 + .55 * R() * (.6 + .4 * f)), x1 = klem(x0 + (R() - .5) * 74, 3, w - 3), B = 5 + 5 * R(), k = R() < .09 ? [172, 164, 108] : [112, 138, 62], y1 = h - l, gr = g.createLinearGradient(0, h, 0, y1); gr.addColorStop(0, kl(k, .55 + .25 * f)); gr.addColorStop(1, kl(k, .8 + .35 * f)); g.fillStyle = gr; const mx = x0 + (x1 - x0) * .25, my = h - l * .6; g.beginPath(); g.moveTo(x0 - B / 2, h); g.quadraticCurveTo(mx - B / 2, my, x1, y1); g.quadraticCurveTo(mx + B / 2, my, x0 + B / 2, h); g.fill(); } });
    // donker binnenste van struiken: dichte bladmassa, geen gaten
    vak('dicht', (w, h) => { g.fillStyle = '#1a2410'; g.fillRect(0, 0, w, h); const n = 1500; for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = w * (.05 + .03 * R()), f = .28 + .5 * i / n; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -l && x + dx < w + l && y + dy > -l && y + dy < h + l) blad(x + dx, y + dy, a, l, .34, 'ovaal', [88, 117, 47], f); } });
    // Doorlopende schors. Bouw onregelmatige schubben rondom de stam.
    // Het basiskleurvlak bevat het handgetekende mos en de fijne streepjes.
    // De groeven en kleurschakeringen sluiten aan over de twee naden.
    {
      const [i,j,b,h]=VAK.schors,x0=V*i,y0=V*j,w=b*V,t=h*V;
      const beeld=g.getImageData(x0,y0,w,t),d=beeld.data;
      const bron=maakR(645119), n=new Float32Array(65536);
      for(let m=0;m<n.length;m++)n[m]=bron();
      const wr=(x,p)=>x-p*Math.floor(x/p);
      const glij=x=>x*x*(3-2*x);
      const korrel=(x,y,nx,ny,z)=>{
        const u=x*nx,v=y*ny,k=Math.floor(u),l=Math.floor(v),a=glij(u-k),b=glij(v-l);
        const l0=wr(l,ny)*nx+z,l1=wr(l+1,ny)*nx+z,s=wr(k,nx),r=wr(k+1,nx);
        return meng(meng(n[l0+s],n[l0+r],a),meng(n[l1+s],n[l1+r],a),b)-.5;
      };
      for(let y=0;y<t;y++)for(let x=0;x<w;x++){
        const s=(x-3.5)/(w-8),q=(y-3.5)/(t-8),m=4*(y*w+x);
        const v=korrel(s,q,14,9,1800),u=korrel(s,q,7,5,1930),a=korrel(s,q,32,31,2051);
        const X=s+.033*korrel(s,q,6,14,221)+.011*a,Y=q+v*.032+u*.068+.009*a;
        // Langwerpige platen breken open langs de vezel. Afstand tot de
        // naastgelegen plaat bepaalt de donkere kier en zijn lichtere lip.
        const U=X*9,VV=Y*23,A=Math.floor(U),B=Math.floor(VV);
        let k=5,k2=5,id=0,z=0;
        for(let l=B-1;l<=B+1;l++)for(let j=A-1;j<=A+1;j++){
          const r=(wr(l,23)*9+wr(j,9))*3;
          const dx=U-j-.085-.83*n[677+r],dy=VV-l-.025-.95*n[678+r];
          const d2=dy*dy+.61*dx*dx;
          if(d2<k){k2=k;k=d2;id=r;z=dy}else if(d2<k2)k2=d2;
        }
        const mb=korrel(X,Y,23,67,4003),fijn=korrel(s,q,129,117,7023);
        const g1=klem((Math.sqrt(k2)-Math.sqrt(k)+mb*.088+fijn*.047)*6.8,0,1);
        const groef=(1-glij(g1))*(.784+.87*n[679+id]),lip=glij(g1)*(1-g1)*3.1*12;
        const vezel=korrel(X,Y,17,118,26280),schil=korrel(X,Y,21,28,29210);
        const mos=klem((korrel(s,q,8,7,1750)+.56*schil+.36*fijn+.25*mb-.25)*3.7,0,1);
        const naad=glij(klem(Math.min(x-4,w-4-x,y-4,t-4-y)*.058,0,1));
        const l=95+20*u+17*v+9*a+(n[679+id]-.5)*35-29*groef+lip-8*z+21*mb+21*vezel+32*fijn+24*schil+(d[m+1]-87)*.254*naad;
        d[m]=l+7.7+mos*13;d[m+1]=l+.55+mos*27;d[m+2]=l-9+mos*11+8*a;
      }
      g.putImageData(beeld,x0,y0);
    }
    // Koperkleurig uitlopend blad in het laatste vrije atlasvak.
    takje('uitloop',{zij:8,lz:.38,hz:.85,bl:8,l:.152,b:.37,vorm:'ovaal',c:[142,94,47],hout:'#734430',steel:.15,dik:4});
    const albedo=g.getImageData(0,0,AT,AH).data, W=AT/2, H=AH/2;
    const r=G.getImageData(0,0,W,H).data, nerf=new Uint8Array(W*H*2);
    for(let i=0;i<nerf.length;i+=2){nerf[i]=r[i*2];nerf[i+1]=r[i*2+1];}
    // Schors en berkenschors krijgen reliëf in de lengterichting van de stam.
    for(let y=7*V/2+1;y<8*V/2-1;y++)for(let x=V;x<3*V;x++){
      const i=(y*W+x)*2,o=(y*AT+x)*8+1;
      nerf[i]=klem(128+(albedo[o-8]-albedo[o+8])*.88,51,205);
      nerf[i+1]=klem(128+(albedo[o-AT*8]-albedo[o+AT*8])*1.34,48,208);
    }
    vlak.width=vlak.height=0;
    return [albedo,doek,nerf];
  }

  // Kleinere versies waarbij het blad niet wegdunt: per vak wordt alfa zo geschaald dat even veel oppervlak dicht blijft.
  function maakMips(d0, trappen) {
    const uit = [{ data: new Uint8Array(d0.buffer), width: AT, height: AH }], dek = {}, gem = {};
    for (const n in VAK) { const [k, r, b, h] = VAK[n], x0 = k * V, y0 = r * V, x1 = x0 + b * V, y1 = y0 + h * V; let s = 0, q = 0, R_ = 0, G = 0, B = 0; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * AT + x) * 4; s++; if (d0[i + 3] > 127) { q++; R_ += d0[i] * d0[i]; G += d0[i + 1] * d0[i + 1]; B += d0[i + 2] * d0[i + 2]; } } dek[n] = q / s; gem[n] = [R_, G, B].map(v => Math.sqrt(v / (q || 1))); // gemiddelde kleur (kwadratisch, dus lineair licht)
      const [mr, mg, mb] = gem[n]; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * AT + x) * 4; if (d0[i + 3] < 24) { d0[i] = mr; d0[i + 1] = mg; d0[i + 2] = mb; } } }
    for (let t = 1; t < trappen; t++) { const a = uit[t - 1], w = a.width >> 1, hh = a.height >> 1, A = a.data, D = new Uint8Array(w * hh * 4), W = a.width * 4;
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = (y * 2 * a.width + x * 2) * 4, o = (y * w + x) * 4, a0 = A[i + 3], a1 = A[i + 7], a2 = A[i + W + 3], a3 = A[i + W + 7], s = a0 + a1 + a2 + a3; if (s < 1) { D[o] = A[i]; D[o + 1] = A[i + 1]; D[o + 2] = A[i + 2]; continue; } for (let c = 0; c < 3; c++) { const p = A[i + c], q = A[i + 4 + c], r = A[i + W + c], z = A[i + W + 4 + c]; D[o + c] = Math.sqrt((p * p * a0 + q * q * a1 + r * r * a2 + z * z * a3) / s) + .5; } D[o + 3] = (s + 2) >> 2; }
      uit.push({ data: D, width: w, height: hh }); }
    for (let t = 1; t < trappen; t++) { const { data: D, width: w } = uit[t], v = V >> t; for (const n in VAK) { const [k, r, b, h] = VAK[n], H = new Uint32Array(256); for (let y = r * v; y < (r + h) * v; y++) for (let x = k * v; x < (k + b) * v; x++) H[D[(y * w + x) * 4 + 3]]++; const doel = dek[n] * b * h * v * v; let c = 0, g = 255; while (g > 8 && c + H[g] < doel) c += H[g--]; const f = 127.5 / g; if (f > 1.02) for (let y = r * v; y < (r + h) * v; y++) for (let x = k * v; x < (k + b) * v; x++) { const o = (y * w + x) * 4 + 3; D[o] = Math.min(255, D[o] * f); } } }
    return { uit, gem };
  }

  // Doorlopende bladwand van heggen: vier lagen, 0,8 m breed, gestempeld met dezelfde takjes als de losse blaadjes erop. Achteraan donker, vooraan licht.
  const HEGSOORT = ['liguster', 'beuk', 'conifeer', 'laurier']; // blad op ware grootte: liguster 3 cm, beuk 4 cm, laurier 9 cm
  function maakHegwand(R, atlas, HT) {
    const uit = new Uint8Array(HT * HT * 4 * HEGSOORT.length), doek = document.createElement('canvas'); doek.width = doek.height = HT; const g = doek.getContext('2d', { willReadFrequently: true });
    const S = { liguster: [640, .2, 2.4, '20,30,11'], beuk: [620, .2, 2.4, '24,34,12'], conifeer: [1150, .19, 1.5, '12,20,9'], laurier: [420, .26, 1.6, '18,30,10'] };
    HEGSOORT.forEach((n, laag) => { const [k, r, b, h] = VAK[n], [N, m, draai, donker] = S[n], T = 9; g.globalAlpha = 1; g.fillStyle = `rgb(${donker})`; g.fillRect(0, 0, HT, HT);
      for (let t = 0; t < T; t++) { for (let i = 0; i < N / T; i++) { const x = R() * HT, y = R() * HT, a = (R() - .5) * draai, q = m / .8 * HT * (.7 + .5 * R()), s = R() < .5 ? -1 : 1; for (const dx of [-HT, 0, HT]) for (const dy of [-HT, 0, HT]) { if (x + dx < -q || x + dx > HT + q || y + dy < -q || y + dy > HT + q) continue; g.setTransform(Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a), Math.cos(a), x + dx, y + dy); g.drawImage(atlas, k * V, r * V, b * V, h * V, -q / 2, -q * .55, q, q); } }
        g.setTransform(1, 0, 0, 1, 0, 0); if (t < T - 1) { g.fillStyle = `rgba(${donker},.19)`; g.fillRect(0, 0, HT, HT); } }
      uit.set(g.getImageData(0, 0, HT, HT).data, laag * HT * HT * 4); });
    return uit;
  }
  return { TAU, klem, meng, maakR, hek, nrm, kruis, uvVak, HEGSOORT, maakAtlas, maakMips, maakHegwand };
  };
  const { TAU, klem, meng, maakR, hek, nrm, kruis, uvVak, HEGSOORT } = DEEL1();
  const TEKENWERK = new Function('HT', 'trappen', 'const D = (' + DEEL1 + ')(), [beeld, atlas, nerf] = D.maakAtlas(D.maakR(11)), mips = D.maakMips(beeld, trappen); return { mips, nerf, wand: D.maakHegwand(D.maakR(12), atlas, HT) };');

  // =====================================================================================================================
  // 2. Vormen. Alles heeft hoogte 1; de plek in het dorp bepaalt de echte maat.
  // eig = [open lucht 0-1, blad (1) of hout (0), meebuigen met de wind, trillen]
  // =====================================================================================================================
  const MIDMAAT = .3;
  class Vorm {
    constructor() { this.p = []; this.n = []; this.u = []; this.e = []; this.m = []; this.i = []; this.k = 0; } // m = verplaatsing als het model naar de middenafstand overgaat
    punt(p, n, u, v, e, m) { m ? this.m.push(m[0], m[1], m[2], 0) : this.m.push(0, 0, 0, 0); this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.e.push(e[0], e[1], e[2], e[3]); return this.k++; }
    // bladkaart: o = voet, U = lengte, R = halve breedte; nf(p) = normaal, ef(p, t) = eig; mee = groei (of -1 = verdwijn) op weg naar de middenafstand
    kaart(o, U, R, uv, nf, ef, bol = 0, mee = 0) {
      const N = bol ? nrm(kruis(R, U)) : null, rijen = bol ? 2 : 1, i0 = this.k; for (let r = 0; r <= rijen; r++) { const t = r / rijen, h = bol && r === 1 ? bol : 0; for (const s of [-1, 1]) { const p = [o[0] + U[0] * t + R[0] * s + (N ? N[0] * h : 0), o[1] + U[1] * t + R[1] * s + (N ? N[1] * h : 0), o[2] + U[2] * t + R[2] * s + (N ? N[2] * h : 0)]; this.punt(p, nf(p), s < 0 ? uv[0] : uv[2], uv[1] + (uv[3] - uv[1]) * t, ef(p, t), mee ? [(p[0] - o[0] - U[0] / 2) * mee, (p[1] - o[1] - U[1] / 2) * mee, (p[2] - o[2] - U[2] / 2) * mee] : null); } }
      for (let r = 0; r < rijen; r++) { const a = i0 + r * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    // De voet van een scheut blijft op de tak. De lengte-as buigt en de twee
    // bladhelften staan niet parallel. In de tweede trap vallen de vouwen glad.
    twijg(o,U,R,uv,nf,ef,buig,vouw,mee) {
      const i=this.k,N=(buig||vouw)?nrm(kruis(R,U)):null;
      const rijen=buig?2:1,kol=vouw?2:1;
      for(let j=0;j<=rijen;j++){
        const t=j/rijen;
        for(let l=0;l<=kol;l++){
          const s=l*2/kol-1,d=(j===1&&rijen===2?buig:0)+(l===1&&kol===2?vouw*(.65+.35*t):0);
          const p=[o[0]+U[0]*t+R[0]*s+(N?N[0]*d:0),
            o[1]+U[1]*t+R[1]*s+(N?N[1]*d:0),
            o[2]+U[2]*t+R[2]*s+(N?N[2]*d:0)];
          const m=mee?[0,1,2].map(k=>(U[k]*t+R[k]*s)*mee-(N?N[k]*d:0)):null;
          this.punt(p,nf(p),meng(uv[0],uv[2],l/kol),meng(uv[1],uv[3],t),ef(p,t),m);
          if(j&&l){ const q=this.k-1;this.i.push(q-kol-2,q-kol-1,q,q-kol-2,q,q-1); }
        }
      }
    }
    // buis langs punten p[i] met straal r[i]
    buis(p, r, zijden, uv, ef, per = .1, weg = 0) {
      // Een spiegeling midden tussen twee ringen rekte de schors soms uit
      // over een halve meter. Leg de naad op een ring en deel de posities,
      // maar geef die ring twee aparte UV-coördinaten.
      let vak=null;
      if(per===.13 && zijden>=5 && !weg && uv[0]<.4){
        vak=new Float32Array(p.length);
        const mm=new Float32Array(p.length);
        for(let j=1;j<p.length;j++){
          const a=p[j-1],b=p[j];mm[j]=mm[j-1]+Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
        }
        let begin=0;
        const maat=klem(r[0]*9+.043,.098,.199);
        for(let j=1;j<p.length;j++){
          const l=mm[j]-mm[begin],laatste=j===p.length-1;
          if(laatste||l+(mm[j+1]-mm[j])*.5>=maat){
            const breed=laatste?Math.max(maat,l):Math.max(l,1e-6);
            for(let u=begin+1;u<=j;u++)vak[u]=(mm[u]-mm[begin])/breed;
            begin=j;
          }
        }
      }
      let A = [1, 0, 0]; let lengte = 0; for (let j = 0; j < p.length; j++) { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], T = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (j) lengte += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1], p[j][2] - p[j - 1][2]); let B = kruis(T, A); if (Math.hypot(...B) < .05) B = kruis(T, [0, 0, 1]); B = nrm(B); A = nrm(kruis(B, T)); const w = lengte / per % 2, lu = w > 1 ? 2 - w : w;
        for (let s = 0; s <= zijden; s++) { const h = s / zijden * TAU, c = Math.cos(h), z = Math.sin(h), n = [A[0] * c + B[0] * z, A[1] * c + B[1] * z, A[2] * c + B[2] * z]; this.punt([p[j][0] + n[0] * r[j], p[j][1] + n[1] * r[j], p[j][2] + n[2] * r[j]], n, uv[0] + (uv[2] - uv[0]) * (vak ? vak[j] : .02 + .96 * lu), uv[1] + (uv[3] - uv[1]) * s / zijden, ef(p[j]), weg ? [-n[0] * r[j], -n[1] * r[j], -n[2] * r[j]] : null); }
        if (j) for (let s = 0; s < zijden; s++) {
          const q=this.k-2*(zijden+1)+s;
          this.i.push(q,q+1,q+zijden+2,q,q+zijden+2,q+zijden+1);
        }
        if(vak && vak[j]>.9999 && j+1<p.length){
          const q0=this.k-zijden-1;
          for(let s=0;s<=zijden;s++){
            const q=q0+s;
            this.punt(this.p.slice(q*3,q*3+3),this.n.slice(q*3,q*3+3),uv[0],this.u[2*q+1],this.e.slice(q*4,q*4+4),null);
          }
        }
      }
    }
    doos(x0, y0, z0, x1, y1, z1, uv, e) { const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]; for (const [a, b, d, f, n] of [[3, 2, 6, 7, [0, 0, 1]], [1, 0, 4, 5, [0, 0, -1]], [2, 1, 5, 6, [1, 0, 0]], [0, 3, 7, 4, [-1, 0, 0]], [7, 6, 5, 4, [0, 1, 0]]]) { const k = [this.punt(c[a], n, uv[0], uv[1], e), this.punt(c[b], n, uv[2], uv[1], e), this.punt(c[d], n, uv[2], uv[3], e), this.punt(c[f], n, uv[0], uv[3], e)]; this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); } }
    geo(THREE) { const i8 = a => { const q = new Int8Array(a.length); for (let i = 0; i < q.length; i++) q[i] = klem(a[i], -1, 1) * 127; return q; }, u8 = a => { const q = new Uint8Array(a.length); for (let i = 0; i < q.length; i++) q[i] = klem(a[i], 0, 1) * 255; return q; };
      const N3 = new Int8Array(this.k * 4), n = i8(this.n); for (let i = 0; i < this.k; i++) { N3[i * 4] = n[i * 3]; N3[i * 4 + 1] = n[i * 3 + 1]; N3[i * 4 + 2] = n[i * 3 + 2]; }
      let r = 0;
      for (let i = 0; i < this.p.length; i += 3) r = Math.max(r, Math.hypot(this.p[i], this.p[i+2]));
      const buffers = {
        positie: new Float32Array(this.p), normaal: N3, uv: new Float32Array(this.u),
        eig: u8(this.e), mid: this.m.some(v => v) ? i8(this.m.map(v => v / MIDMAAT)) : null,
        index: this.k > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), straal: r
      };
      return THREE ? leesVorm(THREE, buffers) : buffers;
    }
  }

  // De werker levert alleen overdraagbare buffers. De hoofddraad gebruikt
  // dezelfde code voor het inlezen van vooraf en ter plekke gemaakte vormen.
  function leesVorm(THREE, v) {
    const g = new THREE.BufferGeometry(), nb = new THREE.InterleavedBuffer(v.normaal, 4);
    g.setAttribute('position', new THREE.BufferAttribute(v.positie, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true));
    g.setAttribute('uv', new THREE.BufferAttribute(v.uv, 2));
    g.setAttribute('eig', new THREE.BufferAttribute(v.eig, 4, true));
    if (v.mid) g.setAttribute('mid', new THREE.BufferAttribute(v.mid, 4, true));
    g.setIndex(new THREE.BufferAttribute(v.index, 1));
    g.straal = v.straal; g.driehoeken = v.index.length / 3;
    return g;
  }
  const lees = (l, t) => { const q = klem(t, 0, 1) * (l.length - 1), i = Math.min(l.length - 2, q | 0); return l[i] + (l[i + 1] - l[i]) * (q - i); };

  // Boomsoorten. stam = kale stam, straal = kroonstraal, vorm = breedte van onder naar boven, spil = hoe ver de hoofdtak doorloopt, dik = straal van de stamvoet, kaart = grootte van een bladtros
  const SOORT = {
    // Dezelfde loofboom kan duidelijk anders gesnoeid zijn. Deze vormen
    // delen blad en schors met de overige bomen en groeien vanaf de stam.
    stek:       { blad:'es',       stam:.484,straal:.174,vorm:[.35,.76,.98,.89,1,.65,.25],spil:.94,dik:.009,punten:318,kaart:.068,n:390,bult:.235,omhoog:.43 },
    jong:       { blad:'es',       stam:.292,straal:.207,vorm:[.35,.76,.98,.89,1,.65,.25],spil:.87,dik:.014,punten:414,kaart:.073,n:771,bult:.287,omhoog:.56 },
    laagbreed:  { blad:'esdoorn',  stam:.307,straal:.378,vorm:[.48,.88,1,.94,.85,.58,.21],spil:.54,dik:.019,punten:865,kaart:.075,n:1773,bult:.18,omhoog:.19 },
    laan:       { blad:'linde',    stam:.369,straal:.223,vorm:[.41,.84,.93,1,.84,.6,.25],spil:.73,dik:.015,punten:542,kaart:.068,n:1164,bult:.202,omhoog:.33 },
    laanbreed:  { blad:'esdoorn',  stam:.393,straal:.361,vorm:[.49,.89,.97,1,.93,.68,.32],spil:.69,dik:.019,punten:807,kaart:.074,n:1543,bult:.187,omhoog:.21 },
    hoog:       { blad:'es',       stam:.511,straal:.212,vorm:[.36,.71,1,.93,.85,.66,.28],spil:.85,dik:.016,punten:482,kaart:.091,n:746,bult:.23,omhoog:.4 },
    hoogbreed:  { blad:'linde',    stam:.529,straal:.361,vorm:[.47,.86,1,.95,.87,.55,.27],spil:.78,dik:.02,punten:690,kaart:.076,n:1405,bult:.186,omhoog:.22 },
    linde: { blad: 'linde', stam: .25, straal: .27, vorm: [.55, .9, 1, .96, .84, .62, .24], spil: .75, dik: .017, punten: 950, kaart: .072, n: 1800, bult: .08, omhoog: .25 },
    esdoorn: { blad: 'esdoorn', stam: .24, straal: .33, vorm: [.5, .86, 1, 1, .92, .74, .34], spil: .6, dik: .019, punten: 1050, kaart: .064, n: 2000, bult: .1, omhoog: .3 },
    bolboom: { blad:'laurier', bol:true, stam:.579, straal:.345, vorm:[.35,.76,.944,1,.944,.76,.35], spil:.769, dik:.048, punten:0, kaart:.092, n:1200, dicht:1.26, bult:.025, omhoog:.2 },
    es: { blad: 'es', stam: .28, straal: .33, vorm: [.35, .66, .88, 1, .96, .76, .34], spil: .5, dik: .018, punten: 480, kaart: .12, n: 700, bult: .3, omhoog: .55 },
    rodebeuk: { blad: 'grof', stam: .15, straal: .4, vorm: [.66, .92, 1, 1, .92, .74, .36], spil: .55, dik: .028, punten: 1200, kaart: .072, n: 2200, bult: .07, omhoog: .15 },
    zuileik: { blad: 'eik', stam: .12, straal: .14, vorm: [.62, .88, 1, .98, .9, .7, .26], spil: .94, dik: .018, punten: 650, kaart: .062, n: 1300, bult: .1, omhoog: 1.1 },
    kastanje: { blad: 'kastanje', stam: .2, straal: .4, vorm: [.55, .92, 1, 1, .94, .76, .36], spil: .38, dik: .026, punten: 1250, kaart: .07, n: 2300, bult: .1, omhoog: .12 },
    plataan: { blad: 'esdoorn', stam: .26, straal: .36, vorm: [.45, .82, 1, 1, .92, .74, .34], spil: .55, dik: .021, punten: 1150, kaart: .064, n: 2200, bult: .12, omhoog: .2 },
    berk: { blad: 'berk', schors: 'berkschors', stam: .2, straal: .2, vorm: [.3, .68, .94, 1, .84, .56, .12], spil: .93, dik: .012, punten: 500, kaart: .076, n: 1050, bult: .24, omhoog: .3, hang: 1.35 },
    populier: { blad: 'populier', stam: .2, straal: .17, vorm: [.55, .9, 1, .98, .88, .66, .2], spil: .93, dik: .014, punten: 700, kaart: .054, n: 1500, bult: .1, omhoog: .8 },
    sierboom: { blad: 'fruit', stam: .3, straal: .31, vorm: [.6, .95, 1, .96, .82, .58, .2], spil: .55, dik: .015, punten: 600, kaart: .092, n: 1150, bult: .11, omhoog: .25 },
    fruitboom: { blad: 'fruit', stam: .2, straal: .3, vorm: [.6, .95, 1, .9, .74, .5, .2], spil: .85, dik: .015, punten: 300, kaart: .125, n: 560, bult: .18, omhoog: .15 },
    bloesem: { blad: 'bloesem', stam: .27, straal: .37, vorm: [.35, .7, .92, 1, .96, .76, .34], spil: .3, dik: .019, punten: 620, kaart: .1, n: 1150, bult: .13, omhoog: .35 },
    leifruit: { blad:'linde',stam:.637,straal:.38,plat:.103,vorm:[.84,.93,1,.96,.96,.84,.71],spil:.967,dik:.0059,punten:230,kaart:.068,n:107,bult:.082,omhoog:0,tak:4,geleid:true,palen:true },
    jonge_lei: { blad:'linde',stam:.637,straal:.38,plat:.117,vorm:[.84,.93,1,.96,.96,.84,.71],spil:.967,dik:.0069,punten:230,kaart:.073,n:132,bult:.082,omhoog:0,tak:4,geleid:true },
    leilinde: { blad: 'linde', stam: .647, straal: .38, plat: .158, vorm: [.94, 1, 1, 1, 1, 1, .95], spil: .96, dik: .017, punten: 420, kaart: .113, n: 541, bult: .04, omhoog: 0, tak: 4 },
    wilg: { blad: 'wilg', knot: .42, stam: .42, straal: .3, vorm: [.3, .62, .85, .98, 1, .88, .55], spil: 0, dik: .044, punten: 420, kaart: .13, n: 900, bult: .12, omhoog: .9 } };

  function maakBoom(THREE, naam, zaad, mobiel) {
    const s = SOORT[naam], R = maakR(zaad), P = [], ou = [], kr = s.plat || 1, f1 = R() * TAU, f2 = R() * TAU, y0 = s.stam * .93, breedte = (y, a) => lees(s.vorm, (y - y0) / (1 - y0)) * s.straal * (1 + s.bult * (Math.sin(3 * a + f1 + y * 7) * .6 + Math.sin(5 * a + f2 - y * 13) * .4));
    const knoop = (x, y, z, o) => { P.push([x, y, z]); ou.push(o); return P.length - 1; }, ST = .042, hx = (R() - .5) * .05, hz = (R() - .5) * .05; knoop(0, -.02, 0, -1);
    const top = Math.max(s.stam, s.spil), nS = Math.round(top / ST); for (let i = 1; i <= nS; i++) { const y = i / nS * top, b = Math.sin(y * 5 + f1) * .008 * (y / top); knoop(hx * y + b + (R() - .5) * .004, y, (hz * y + (R() - .5) * .004) * (s.plat ? .2 : 1), P.length - 1); }
    // punten waar de kroon naartoe groeit
    const L = [];
    // De leilinde heeft per lat twee horizontale gesteltakken. Jonge
    // zijscheuten zitten langs de hele tak, ook pal naast de stam. Bij
    // vrije groei kwamen de bladtrossen alleen op de uiteinden terecht.
    if (s.tak) {
      for (let laag = 0; laag < s.tak; laag++) {
        const y = y0 + .04 + (1 - y0 - .07) * laag / (s.tak - 1);
        for (const kant of [-1, 1]) {
          let ouder = Math.round(nS * y / top);
          const stappen = 10, bereik = s.straal * (.885 + .068 * R());
          const fase = R() * TAU;
          for (let i=1; i<=stappen; i++) {
            const x = kant * bereik * i / stappen, h = y + .009*Math.sin(fase+i*.71) - .01;
            const z = -.003 + .006*Math.cos(fase+i*.52);
            ouder = knoop(x, h, z, ouder);
            const zij = ((laag+i)&1) ? 1 : -1;
            for (const teken of (s.geleid ? [zij] : [zij, -zij])) {
              if(s.geleid && R()<.22)continue;
              const dz = teken * (.022+.038*R()), dx = kant * (R()-.35) * .063;
              const dy = teken===zij ? (laag===s.tak-1 ? .022 : .061) * (.5+R()) : .018 - .071*R();
              const k=knoop(x+dx*.38,h+dy*.49,z+dz*.54,ouder);
              knoop(x+dx,h+dy,z+dz,k);
            }
          }
        }
      }
    }
    if(s.bol){
      // Gesnoeide kroon. Een vaste reeks knopposities op de buitenkant en
      // daaronder twee generaties zijtakken. Draai de ringen een kleine
      // slag ten opzichte van elkaar. Zo staan ook van onderaf bladeren
      // voor de zware gesteltakken, zonder gesloten binnenbol.
      const lagen=11,n=17,hoofdtak=[];
      for(let j=0;j<3;j++){
        const aantal=[7,9,6][j],voet=Math.min(nS,Math.round(nS*(.758+.11*j)));
        const ring=[];
        for(let l=0;l<aantal;l++){
          const a=f1+j*.74+(l+.31*R())*TAU/aantal,r=.086+.044*R();
          const y=P[voet][1]+.026+.037*R();
          ring.push(knoop(P[voet][0]+r*Math.cos(a),y,P[voet][2]+r*Math.sin(a),voet));
        }
        hoofdtak.push(ring);
      }
      for(let j=0;j<lagen;j++){
        const v=(j+.5)/lagen, y=meng(y0+.007,.956,v),b=Math.sqrt(4*v*(1-v));
        const count=Math.max(2,Math.round(n*b));
        for(let l=0;l<count;l++){
          const a=f1+j*2.399963+(l+.29*R())*TAU/count;
          const c=Math.cos(a),e=Math.sin(a);
          const z=klem(y+(.5-R())*.041,y0,.956),r=s.straal*b*(.792+.094*R());
          const nr=Math.min(2,Math.floor(v*3)),ring=hoofdtak[nr],x=r*c,h=r*e;
          const eerste=ring[Math.round(((a-f1-nr*.74)/TAU+2)*ring.length)%ring.length];
          const basis=knoop(.76*x,z*.72+P[eerste][1]*.28,.76*h,eerste);
          const topje=knoop(x,z,h,basis);
          for(const k of [-1,1]){
            const dwars=k*(.028+.014*R()), op=.054*(R()-.46), f=.884+.154*R();
            knoop(x*f-dwars*e,z+op,h*f+dwars*c,topje);
          }
        }
      }
    }
    const tussen = (s.straal * .072) ** 2; for (let q = 0; !s.tak && L.length < s.punten && q < 9000; q++) { const y = y0 + (1 - y0) * R(), a = R() * TAU, b = breedte(y, a); if (R() * s.straal * 1.15 > b) continue; const e = b * Math.pow(R(), .42), X = Math.cos(a) * e, Z = Math.sin(a) * e * kr; if (q < 6500 && L.some(w => (w[0] - X) ** 2 + (w[1] - y) ** 2 + (w[2] - Z) ** 2 < tussen)) continue; L.push([X, y, Z]); }
    const wie = new Int32Array(L.length).fill(-1), ver = new Float32Array(L.length).fill(9), start = s.knot ? nS : Math.max(1, Math.floor(s.stam / ST) - 1); let van = start; const dood = ST * 1.55;
    for (let n = 0; !s.tak && n < 90 && P.length < 3400; n++) { for (let k = van; k < P.length; k++) { const p = P[k]; for (let i = 0; i < L.length; i++) { if (ver[i] < 0) continue; const d = Math.hypot(L[i][0] - p[0], L[i][1] - p[1], L[i][2] - p[2]); if (d < ver[i]) { ver[i] = d; wie[i] = k; } } } van = P.length; const trek = new Map(); for (let i = 0; i < L.length; i++) { if (ver[i] < 0) continue; if (ver[i] < dood) { ver[i] = -1; continue; } const p = P[wie[i]], d = ver[i], q = trek.get(wie[i]) || [0, 0, 0]; q[0] += (L[i][0] - p[0]) / d; q[1] += (L[i][1] - p[1]) / d; q[2] += (L[i][2] - p[2]) / d; trek.set(wie[i], q); } if (!trek.size) break;
      for (const [k, q] of trek) { const p = P[k], o = ou[k] >= 0 ? P[ou[k]] : p, v = nrm(q), h = nrm([p[0] - o[0], p[1] - o[1], p[2] - o[2]]), d = nrm([v[0] + h[0] * .45 + (R() - .5) * .3, v[1] + h[1] * .45 + s.omhoog * .5 + (R() - .5) * .3, (v[2] + h[2] * .45 + (R() - .5) * .3) * (s.plat ? .35 : 1)]); knoop(p[0] + d[0] * ST, p[1] + d[1] * ST, p[2] + d[2] * ST, k); } }
    const N = P.length, r = new Float64Array(N), kind = Array.from({ length: N }, () => []), eind = new Int32Array(N); for (let i = 1; i < N; i++) kind[ou[i]].push(i);
    const e = 2.35, tip = .0011; for (let i = N - 1; i >= 0; i--) { let q = 0; for (const k of kind[i]) { q += r[k] ** e; eind[i] = Math.max(eind[i], eind[k] + 1); } r[i] = kind[i].length ? Math.max(tip, q ** (1 / e)) : tip; }
    const f = (s.dik * .8 - tip) / (r[1] - tip); for (let i = 0; i < N; i++) { r[i] = tip + (r[i] - tip) * Math.min(1.6, f); if (i <= nS) { const y = P[i][1]; r[i] = Math.max(r[i], s.dik * (1 - .5 * y / top) * .72) * (1 + .5 * Math.exp(-Math.max(0, y) / .022)); if (s.knot) r[i] = s.dik * (1.12 - .25 * y / top + .5 * Math.exp(-(((y - top) / .05) ** 2))); } }
    const uvR = s.bol?uvVak('uitloop'):null,uvS = uvVak(s.schors || 'schors'), uvB = uvVak(s.blad), midden = [0, meng(y0, 1, .45), 0], hy = (1 - y0) / 2, zw = p => klem((p[1] - s.stam * .7) / (1 - s.stam * .7), 0, 1) ** 1.4 * .7 + klem(Math.hypot(p[0], p[2]) / s.straal, 0, 1) * .3 * (p[1] > s.stam * .8 ? 1 : 0);
    const lucht = p => { const b = Math.max(.03, s.straal * lees(s.vorm, (p[1] - y0) / (1 - y0))), h = s.tak ? Math.max(Math.abs(p[0])*.65,Math.abs(p[2]/kr)) / b : Math.hypot(p[0], p[2] / kr) / b, v = klem((p[1] - y0) / (1 - y0), 0, 1), d = Math.max(h, v > .5 ? (v - .5) * 2 : 0); return klem(.22 + .6 * klem((d - .25) / .7, 0, 1) + .24 * v, 0, 1); };
    // takken: ketens langs de dikste zijtak
    const ketens = []; { const stapel = [[0, -1]]; while (stapel.length) { let [k, o] = stapel.pop(); const q = o >= 0 ? [o] : []; while (k !== undefined) { q.push(k); const l = kind[k].slice().sort((a, b) => r[b] - r[a]); for (let j = 1; j < l.length; j++) stapel.push([l[j], k]); k = l[0]; } ketens.push(q); } ketens.sort((a, b) => r[b[Math.min(1, b.length - 1)]] - r[a[Math.min(1, a.length - 1)]]); }
    // bladtrossen: groepen rond een zijtak, zodat de kroon wolken met licht en donker krijgt
    const groep = new Int32Array(N), grens = Math.max(tip * 2.6, s.dik * .16); for (let i = 0; i < N; i++) groep[i] = i && r[i] < grens ? (r[ou[i]] < grens ? groep[ou[i]] : i) : i; const GM = new Map(); for (let i = nS; i < N; i++) { const q = GM.get(groep[i]) || [0, 0, 0, 0]; q[0] += P[i][0]; q[1] += P[i][1]; q[2] += P[i][2]; q[3]++; GM.set(groep[i], q); }
    const kan = []; for (let i = nS; i < N; i++) if (eind[i] <= (s.bol?2:3) && P[i][1] > y0 - .03) kan.push(i); for (let i = kan.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[kan[i], kan[j]] = [kan[j], kan[i]]; }
    // De twijgen van een berk buigen door na het hoogste punt van de tak.
    // Verdeel het bestaande blad over de lengte van die dunne uitlopers.
    // Een locatie per takuiteinde houdt beide detailniveaus gelijk.
    const hangers = s.blad==='berk' ? new Map() : null;
    if(hangers){
      const willekeur=maakR(zaad+475);
      for(const k of kan){
        const p=P[k],b=Math.hypot(p[0],p[2]),rand=klem((b/s.straal-.23)*1.45,0,1);
        if(k<=nS||b<.012||p[1]<.235||willekeur()>.32+.63*rand)continue;
        const l=Math.min(p[1]-.169,(.043+.095*willekeur())*(.62+rand*.48));
        const bocht=(.006+willekeur()*.018)/b,sling=(willekeur()-.5)*.11;
        const a=p[0]*bocht+p[2]*sling,c=p[2]*bocht-p[0]*sling;
        hangers.set(k,{l,a,c});
      }
    }
    const uit = []; for (const trap of [0, 1]) { const B = new Vorm(), RR = maakR(zaad + 77), fijn = trap === 0, max = fijn ? (mobiel ? 760 : 2400) : (mobiel ? 90 : 170); let tel = 0;
      for (const q of ketens) { const dik = r[q[Math.min(1, q.length - 1)]], dun = dik < s.dik * .2, zij = fijn ? (dik > .008 ? (mobiel ? 7 : 9) : dik > .0032 ? 5 : 3) : dik > .008 ? 5 : 3; if (tel > max || (!fijn && dun)) break; const pp = [], rr = [], stap = zij === 3 ? 3 : fijn ? 1 : 3; for (let j = 0; j < q.length; j++) if (j % stap === 0 || j === q.length - 1 || j === 1 && q[0] === 0) { pp.push(P[q[j]]); rr.push(j === 0 && q[0] ? Math.min(r[q[0]], dik * 1.25) : j === q.length - 1 ? r[q[j]] * .5 : r[q[j]]); } if (pp.length < 2) continue; B.buis(pp, rr, zij, uvS, p => [p[1] < s.stam ? 1 : meng(.35, .8, lucht(p)), 0, zw(p), 0], .13, fijn && dun); tel += (pp.length - 1) * zij * 2; }
      // Gestutte stamvoet en openingen tussen de wortelaanzetten.
      if(fijn && !mobiel && s.dik>.011) {
        const wortel=maakR(zaad+22);
        for(let j=0;j<6;j++){
          const a=j*TAU/6+wortel()*.62,c=Math.cos(a),z=Math.sin(a),d=s.dik;
          const p=P[1],kl=.74+.16*wortel(),leng=d*(1.9+1.5*wortel());
          B.buis([[p[0]+c*d*.21,.074+wortel()*.03,p[2]+z*d*.21],[p[0]*.5+c*d*.62,.031,p[2]*.5+z*d*.62],
            [c*d*1.14,.005,z*d*1.14],[leng*c,-.009,leng*z]], [d*.18,d*.39,d*.41,d*.18],5,uvS,q=>[kl+klem(q[1]*3.,-.1,.18),0,0,0],.1,1);
        }
      }
      // Dunne twijgen blijven met de grote gesteltakken verbonden, ook waar het
      // driehoekenbudget voor een ronde tak is bereikt.
      if(fijn && !mobiel){
        for(let j=nS;j<N;j++) {
          const i=ou[j];if(i<1||r[j]>s.dik*.17||eind[j]>5)continue;
          const p=P[i],q=P[j],U=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],a=j*2.399963;
          const R=nrm(kruis(U,[Math.cos(a),.3,Math.sin(a)])),b=Math.min(.0011,r[j]*.56);
          B.kaart(p,U,R.map(k=>k*b),uvS,()=>R,t=>[.5+.2*lucht(t),0,zw(t),0],0,-1);
        }
      }
      if(naam==='stek'){
        // De boomband en de paaltjes delen de stamgeometrie en de schaduw.
        for(const z of [-1,1]) {
          const x=z*.069;
          B.buis([[x,-.017,0],[x,.268,0]],[.008,.008],fijn?7:4,uvS,()=>[1.23,0,0,0],.17);
          B.buis([[x,.23,0],[x,.251,0]],[.0087,.0087],fijn?7:4,uvS,()=>[.26,0,0,0],.17);
          B.buis([[-.07,.241,z*.007],[0,.241,z*.009],[.07,.241,z*.007]],[.005,.005,.005],4,uvS,()=>[.26,0,0,0],.19);
        }
      }
      if(s.palen){
        // Lage dubbele steun met zwarte band, de latten zelf zitten aan de stam.
        for(const x of [-.071,.071]){
          B.buis([[x,-.027,0],[x,.337,0]],[.009,.008],fijn?7:4,uvS,()=>[1.23,0,0,0],.17);
        }
        B.buis([[-.08,.315,0],[.08,.315,0]],[.011,.011],4,uvS,()=>[1.25,0,0,0],.17);
        B.buis([[-.071,.297,.009],[0,.298,.012],[.071,.297,.009]],[.006,.006,.006],4,uvS,()=>[.26,0,0,0],.18);
        for(const x of [-.227,.211])B.buis([[x,y0,.015],[x,.99,.015]],[.002,.002],3,uvS,()=>[1.,0,0,0],.28);
      }
      if(s.geleid&&!s.palen){
        // Een dun frame met lichte staaldraad achter de jonge scheuten.
        // De twee zijkanten komen bij naast elkaar staande bomen samen.
        const b=s.straal, a=.038, t=.988;
        for(const z of [-b,b]){
          B.buis([[z,-.035,a],[z,t,a]],[.006,.0054],fijn?6:4,uvS,()=>[.21,0,0,0],.18);
        }
        B.buis([[-b,t,a],[b,t,a]],[.0051,.0051],fijn?5:3,uvS,()=>[.24,0,0,0],.18);
        for(let j=0;j<s.tak;j++){
          const y=y0+.04+(1-y0-.07)*j/(s.tak-1);
          B.buis([[-b,y,a],[b,y,a]],[.0016,.0016],3,uvS,()=>[.95,0,0,0],.25);
        }
      }
      if (s.tak && (!s.geleid || s.palen)) for (let q = 0; q < s.tak; q++) { const y = y0 + .04 + (1 - y0 - .07) * q / (s.tak - 1); B.buis([[-s.straal * .97, y, .012], [s.straal * .97, y, .012]], [.0035, .0035], 3, uvS, () => [.7, 0, .3, 0], .3); } // latten van het leiraam
      const n0 = Math.round(s.n * (mobiel ? .69 : 2.45 * (s.dicht || 1))), n1 = Math.round(s.n * (mobiel ? .23 : 1.11 * (s.dicht || 1))), n = fijn ? n0 : n1, m0 = s.kaart * (mobiel ? 1.065 : .727), groei = Math.sqrt(n0 / n1) * .9, mf = fijn ? 1 : groei;
      for (let i = 0; i < n; i++) { const k = kan[i % kan.length], o = ou[k] >= 0 ? P[ou[k]] : P[k], p = P[k], h = nrm([p[0] - o[0], p[1] - o[1], p[2] - o[2]]), ui = nrm([p[0] - midden[0], (p[1] - midden[1]) * .7, p[2] - midden[2]]), m = m0 * (.72 + RR() * .55), sp = i < kan.length ? .08 : .26, M = m * mf;
        const U = nrm([h[0] * .6 + ui[0] * .5 + (RR() - .5) * 1.7, h[1] * .5 + ui[1] * .4 + (RR() - .5) * 1.5 - (s.hang || 0), (h[2] * .6 + ui[2] * .5 + (RR() - .5) * 1.7) * (s.plat ? .35 : 1)]), v = nrm([(RR() - .5) * 2, (RR() - .5) * 2, (RR() - .5) * 2]), B1 = nrm(kruis(U, nrm([v[0] + ui[0] * .7, v[1] + ui[1] * .7 + .3, v[2] + ui[2] * .7])));
        const r0=RR()*.52, j1=(RR()-.5)*sp, j2=(RR()-.5)*sp;
        const oo=[0,1,2].map(j=>meng(p[j],o[j],r0)+m*(j1*B1[j]+j2*U[j])*.19);
        const buig=fijn&&!mobiel&&i%7===1?m*(j2>.0?.063:-.073):0;
        const vouw=fijn&&!mobiel&&i%7===0?m*(j1>.0?.086:-.088):0;
        const jong=s.bol && p[1]>.714 && (i%3===1 || k%9===1 && i%4===0) && (p[1]+.092*Math.sin(p[0]*29+f1)*Math.cos(p[2]*24+f2)>.932 || k%13===1);
        const blad=jong?uvR:uvB, vak=i%2?[blad[2],blad[1],blad[0],blad[3]]:blad;
        const gm = GM.get(groep[k]), gc = gm ? [gm[0] / gm[3], gm[1] / gm[3] - .02, gm[2] / gm[3]] : midden, tint = .85 + RR() * .15;
        let breedte=M*.5, lengte=M;
        if(s.bol){
          // Eindloten waaieren uit, ook waar het exacte snoeipunt
          // net achter de buitenrand ligt. Koper vooral op nieuwe groei.
          const tak=nrm([ui[0]*.78+U[0]*.69,ui[1]*.59+U[1]*.83+(jong?.53:.04),ui[2]*.78+U[2]*.69]);
          const dwars=nrm(kruis(tak,v));
          for(let j=0;j<3;j++){U[j]=tak[j];B1[j]=dwars[j]}
          lengte*=jong?1.052:1;
        }
        const slinger=hangers&&hangers.get(k);
        if(slinger){
          const {l,a,c}=slinger;
          const serie=Math.floor(i/kan.length);
          const t=serie===0?.025:serie===1?.49:serie===2?.84:(r0*1.77);
          const u=t*(1.79-.81*t);
          oo[0]=p[0]+u*a;oo[1]=p[1]-l*t;oo[2]=p[2]+u*c;
          const houding=nrm([a*(1.79-1.62*t)+U[0]*.036,-l*.56-.018,c*(1.79-1.62*t)+U[2]*.036]);
          const dwars=nrm(kruis(houding,v));
          for(let j=0;j<3;j++){U[j]=houding[j];B1[j]=dwars[j]}
          breedte=M*.328;lengte=M*1.28;
          if(fijn&&!mobiel&&serie===0&&l>.065){
            const r=nrm([c,0,-a]).map(x=>x*.00049);
            const q=[p[0]+.68*a,p[1]-.48*l,p[2]+.68*c];
            B.kaart(p,q.map((x,j)=>x-p[j]),r,uvS,()=>ui,w=>[.46,0,zw(w),0],0,-1);
            B.kaart(q,[a*.32,-l*.52,c*.32],r,uvS,()=>ui,w=>[.46,0,zw(w),0],0,-1);
          }
        }
        B.twijg(oo, [U[0]*lengte,U[1]*lengte,U[2]*lengte], [B1[0]*breedte,B1[1]*breedte,B1[2]*breedte], vak, w => { const a = nrm([w[0] - midden[0], (w[1] - midden[1]) * s.straal / hy, (w[2] - midden[2]) / kr]), b = nrm([w[0] - gc[0], w[1] - gc[1], w[2] - gc[2]]); return nrm([a[0] * .62 + b[0] * .55, a[1] * .62 + b[1] * .55 + .12, a[2] * .62 + b[2] * .55]); }, (w, t) => { const b = w[1] - gc[1]; return [klem(lucht(w) * tint * klem(.86 + b * 2.4, .6, 1.12), 0, 1), 1, zw(w), .35 + .65 * t]; }, buig, vouw, fijn ? (i < n1 ? groei - 1 : -1) : 0); }
      if (s.bloem) { const uvK = uvVak('kaars'), nb = Math.round(s.bloem * (mobiel ? .45 : 1) * (fijn ? 1 : .5)); let g = 0; for (let q = 0; q < nb * 6 && g < nb; q++) { const k = kan[(q * 7) % kan.length], p = P[k], o = lucht(p); if (o < .62) continue; g++; const u = nrm([p[0], 0, p[2]]), hb = .0205 * (.7 + .6 * RR()) * (fijn ? 1 : 1.25), U = [u[0] * hb * .3, hb, u[2] * hb * .3], q0 = [p[0] + u[0] * .012, p[1] + .004, p[2] + u[2] * .012], a = RR() * TAU, nf = () => nrm([u[0] * .7, .8, u[2] * .7]), ef = (w, t) => [klem(.55 + .45 * t, 0, 1), 1, zw(w), .3]; for (const b of fijn ? [a, a + 1.57] : [a]) B.kaart(q0, U, [Math.cos(b) * hb * .42, 0, Math.sin(b) * hb * .42], uvK, nf, ef, 0, 0); } } // bloemkaarsen
      uit.push(B.geo(THREE)); }
    return uit;
  }

  // Gesloten vorm met een huid van takjes: conifeer, buxusbol, struik. prof = breedte van onder naar boven
  function maakSchil(THREE, o, zaad, mobiel) {
    const R0 = maakR(zaad), f1 = R0() * TAU, f2 = R0() * TAU, br = (t, a) => lees(o.prof, t) * o.straal * (1 + (o.bult || 0) * (Math.sin(3 * a + f1 + t * 6) * .5 + Math.sin(4 * a + f2 - t * 9) * .4 + Math.sin(9 * a + f1 * 5 + t * 14) * .28)), uit = [];
    for (const trap of [0, 1]) { const B = new Vorm(), R = maakR(zaad + 5), n0 = Math.round(o.n * (mobiel ? .5 : 1.3)), n1 = Math.round(o.n * (mobiel ? .2 : .5)), n = trap ? n1 : n0, mt = o.kaart * (mobiel ? 1.3 : .92), groei = Math.sqrt(n0 / n1) * .92, mf = trap ? groei : 1, v0 = o.voet || 0, uvS = uvVak('schors'), uvD = uvVak('dicht');
      if (o.kern !== 0) { const KT = [0, .17, .36, .56, .75, .9, 1], ring = 6, zij = trap ? 5 : 8, i0 = B.k, kf = o.kern || .7; for (let j = 0; j <= ring; j++) { const t = KT[j]; /* ringen dichter bij de top: een ronde kruin, geen piramide */ for (let i = 0; i <= zij; i++) { const a = i / zij * TAU, b = br(Math.max(.03, t * .95), a) * kf * (j === ring ? .05 : 1); B.punt([Math.cos(a) * b, v0 + (1 - v0) * (.02 + t * .88), Math.sin(a) * b], [Math.cos(a), t * t * 1.6 - .3, Math.sin(a)], meng(uvD[0], uvD[2], i % 2 ? .97 : .03), meng(uvD[1], uvD[3], j % 2 ? .97 : .03), [.2 + .3 * t, .94, t * .5, 0]); if (j && i) { const q = i0 + (j - 1) * (zij + 1) + i - 1; B.i.push(q, q + 1, q + zij + 2, q, q + zij + 2, q + zij + 1); } } } }
      if (o.stelen) for (let i = 0; i < (trap ? 2 : o.stelen); i++) { const a = R() * TAU, b = br(.4, a) * .6, x = Math.cos(a) * o.straal * .12, z = Math.sin(a) * o.straal * .12; B.buis([[x, -.02, z], [x * 2 + Math.cos(a) * b * .4, v0 + .25, z * 2 + Math.sin(a) * b * .4], [Math.cos(a) * b, .75, Math.sin(a) * b]], [.014, .01, .003], trap ? 3 : 4, uvS, p => [.5, 0, p[1] * .4, 0], .3); }
      const bl = (Array.isArray(o.blad) ? o.blad : [o.blad]).map(uvVak);
      for (let i = 0; i < n; i++) { let t, a, b; do { t = R(); a = R() * TAU; b = br(t, a); } while (R() * o.straal * 1.1 > b + .05 * o.straal); if (i % 4 === 0 && o.top) t = Math.sqrt(t); const di = (o.diep ? 1 - o.diep * R() : 1) * (o.scheut && i % 9 === 0 ? 1 + o.scheut * R() : 1), y = v0 + (1 - v0) * t * .97, p = [Math.cos(a) * b * di, y, Math.sin(a) * b * di], dt = (br(Math.min(1, t + .08), a) - br(Math.max(0, t - .08), a)) / (.16 * (1 - v0)), nn = nrm([Math.cos(a), klem(-dt, -1.2, 2.5) + (t > .93 ? 1.5 : 0), Math.sin(a)]), m = mt * (.7 + R() * .6), op = o.op === undefined ? .5 : o.op, sp = o.spreid || .9;
        const U = nrm([nn[0] * (1 - op) + (R() - .5) * sp, nn[1] * (1 - op) + op + (R() - .5) * sp * .7, nn[2] * (1 - op) + (R() - .5) * sp]), B1 = nrm(kruis(U, nrm([nn[0] + (R() - .5) * 1.1, nn[1] + (R() - .5) * 1.1, nn[2] + (R() - .5) * 1.1]))), M = m * mf, q0 = m * -.1 - M / 2, oo = [p[0] + U[0] * q0, p[1] + U[1] * q0, p[2] + U[2] * q0]; if (oo[1] < 0) oo[1] *= .2;
        const k = R(); B.kaart(oo, [U[0] * M, U[1] * M, U[2] * M], [B1[0] * M * .5, B1[1] * M * .5, B1[2] * M * .5], bl[i % bl.length], w => { const q = nrm([w[0] + (k - .5) * .1, (w[1] - .45) * o.straal * 1.5, w[2] + (k - .5) * .1]); return nrm([q[0] * .5 + nn[0] * .6, q[1] * .5 + nn[1] * .6 + .1, q[2] * .5 + nn[2] * .6]); }, (w, q) => [klem((.32 + .5 * t + (o.vlak ? .08 : .28) * q + (o.vlak ? .14 : 0)) * (o.vlak ? .92 + .1 * k : .8 + .3 * k) * di * di, 0, 1), 1, klem(w[1], 0, 1) ** 1.5 * (o.zwaai || .5), (o.tril || .6) * q], trap || mobiel || !o.bol ? 0 : m * .1, trap ? 0 : i < n1 ? groei - 1 : -1); }
      for (let i = 0; i < (o.bloemen || 0) * (trap ? .5 : 1); i++) { const a = R() * TAU, t = .3 + .72 * Math.sqrt(R()), b = br(Math.min(.98, t), a) * 1.02, y = v0 + (1 - v0) * t * .98, nn = nrm([Math.cos(a), t * 1.3, Math.sin(a)]), m = o.bm * (.75 + R() * .5) * (trap ? 1.35 : 1), uv = uvVak(o.bloem), T1 = nrm(kruis(nn, [0, 1, .01])), T2 = kruis(T1, nn), p = [Math.cos(a) * b, y, Math.sin(a) * b]; for (const kant of trap ? [0] : [0, 1]) { const U = kant ? [nn[0] * m * .8 + T2[0] * m * .3, nn[1] * m * .8 + T2[1] * m * .3, nn[2] * m * .8 + T2[2] * m * .3] : [T2[0] * m, T2[1] * m, T2[2] * m], q = kant ? .3 : .5; B.kaart([p[0] - U[0] * q, p[1] - U[1] * q, p[2] - U[2] * q], U, [T1[0] * m * .5, T1[1] * m * .5, T1[2] * m * .5], uv, w => nrm([w[0] - p[0] + nn[0] * m * .6, w[1] - p[1] + nn[1] * m * .6, w[2] - p[2] + nn[2] * m * .6]), () => [.95, 1, t * .4, .3], 0, trap ? 0 : kant || i >= o.bloemen * .5 ? -1 : .35); } }
      uit.push(B.geo(THREE)); }
    return uit;
  }

  // Spar: kransen van takken die iets hangen
  function maakSpar(THREE, zaad, mobiel) {
    const uit = []; for (const trap of [0, 1]) { const R = maakR(zaad), B = new Vorm(), uv = uvVak('spar'), uvS = uvVak('schors'), kr = mobiel ? 18 : 26, groei = 1.42; B.buis([[0, -.02, 0], [.004, .3, 0], [0, .7, .003], [0, .985, 0]], [.017, .012, .006, .001], trap ? 4 : 7, uvS, p => [p[1] < .1 ? .8 : .3, 0, p[1] ** 2 * .5, 0], .13);
      for (let j = 0; j < kr; j++) { const t = (j + R() * .4) / kr, y = .07 + .92 * t, len = .225 * (1 - t) ** .86 * (.76 + R() * .44) + .01, m = t > .85 ? 4 : 7, a0 = R() * TAU, blijft = j % 2 === 0; for (let i = 0; i < m; i++) { const a = a0 + i / m * TAU + (R() - .5) * .35, l = len * (.82 + R() * .34), zak = meng(-.42, .55, t ** 1.4) + (R() - .5) * .16, U = nrm([Math.cos(a), zak, Math.sin(a)]), S = nrm(kruis(U, [0, 1, 0])), Z = [S[0] + (R() - .5) * .2, S[1] + (R() - .5) * .5, S[2] + (R() - .5) * .2], b = l * .46, w0 = t * .6 + .1; if (trap && !blijft) continue; const g = trap ? groei : 1, nf = w => nrm([w[0] * 3.2 + U[0] * .3, .55 + (w[1] - y) * 2, w[2] * 3.2 + U[2] * .3]), ef = (w, q) => [klem(.18 + .78 * q, 0, 1) * (.8 + .2 * t), 1, w0 * w0, q * .3], o = (1 - g) / 2;
          B.kaart([U[0] * l * o, y + U[1] * l * o, U[2] * l * o], [U[0] * l * g, U[1] * l * g, U[2] * l * g], [Z[0] * b * g, Z[1] * b * g, Z[2] * b * g], uv, nf, ef, 0, trap ? 0 : blijft ? groei - 1 : -1); if (!trap) { const D = [U[0] * l * .8, U[1] * l * .8 - l * .2, U[2] * l * .8]; B.kaart([U[0] * .02, y - .004, U[2] * .02], D, [Z[0] * b * .45, -b * .62, Z[2] * b * .45], uv, nf, ef, 0, -1); } } }
      uit.push(B.geo(THREE)); } return uit;
  }

  // Pol van kaarten uit één voet: gras, riet, lavendel, vaste planten, varens
  function maakPol(o, zaad, B = new Vorm(), y0 = 0) { // B en y0: bovenop een bak of pot
    const R = maakR(zaad), uvs = (Array.isArray(o.blad) ? o.blad : [o.blad]).map(uvVak); for (let i = 0; i < o.n; i++) { const a = i / o.n * Math.PI * (o.rond || 1) + R() * .5, r = Math.sqrt(R()) * o.voet, c = [Math.cos(a), 0, Math.sin(a)], b = R() * TAU, h = ((o.laag || .75) + (1 - (o.laag || .75)) * R()) * (1 - y0), kl = (o.leun || .15) * (.4 + R()), p = [Math.cos(b) * r, y0 - .01, Math.sin(b) * r], ui = [Math.cos(b), 0, Math.sin(b)], s = R() < .5 ? -1 : 1, br = o.breed * (.8 + .4 * R()) * .5; B.kaart(p, [ui[0] * kl, h, ui[2] * kl], [c[0] * br * s, 0, c[2] * br * s], uvs[i % uvs.length], w => o.gras ? nrm([w[0] * .5, 1, w[2] * .5]) : nrm([w[0] * 1.4 + ui[0] * .2, .75, w[2] * 1.4 + ui[2] * .2]), (w, t) => [o.gras ? .6 + .4 * t : .3 + .7 * t, o.gras ? .3 : 1, t * t * (o.zwaai || 1), t * (o.tril === undefined ? .5 : o.tril)], o.buig ? .06 : 0); } return B;
  }


  // =====================================================================================================================
  // 3. Materiaal. Eén bladmateriaal voor alles: wind en overgangen in de vertexshader, tegenlicht en omgevingsdonker in het licht
  // =====================================================================================================================
  const maakU = (THREE, mobiel) => ({ gOog: { value: new THREE.Vector3() }, gWind: { value: new THREE.Vector4(0, .6, .8, .6) }, // tijd, kracht, richting x en z
    gVoor: { value: new THREE.Vector2() }, gL0: { value: mobiel ? new THREE.Vector3(2.1, 6, 21) : new THREE.Vector3(4.2, 13, 60) }, gL1: { value: mobiel ? new THREE.Vector3(6, 22, 62) : new THREE.Vector3(10, 42, 150) }, gF: { value: 1 } }); // [maal hoogte, minstens, hoogstens] voor dichtbij en middenafstand
  // VERZ: bladgroen in het echt is veel grijzer dan je denkt (gemeten op de vrije foto's van het dorp, src/groen_kleur.py): verzadiging 0,4 tot 0,6
  // Verzadiging bij daglicht. Behoud het verschil tussen koele binnenlagen, warme uitschieters en bloemen.
  const VERZ = 'gGl=smoothstep(.03,.24,diffuseColor.g);',
        DOF = `{vec3 c=diffuseColor.rgb;
          float lm=dot(c,vec3(.27,.65,.08)),gr=smoothstep(.09,.34,(c.g-max(.91*c.r,c.b))/max(c.g,.003));
          vec3 k=mix(vec3(lm),c,.731)*mix(vec3(.95,.91,.98),vec3(.86,.886,.89),gr);
          k*=mix(vec3(.85,.89,1.10),vec3(1.055,1.015,.935),vEig.x);
          diffuseColor.rgb=mix(c,k,vEig.y);}`;
  // Blad van heel dichtbij tot heel ver uit hetzelfde vak: niet zo klein lezen dat de buurvakken (witte bloemen) erin mengen
  // De leesplek blijft een halve pixel van die trap binnen het eigen vak (8 x 12 vakken); zo mag er tot 22 pixels per beeldpunt gemiddeld worden en schittert blad op afstand niet
  // Kaarten smaller dan een beeldpunt: waarden binnen de driehoek nemen (centroid), anders leest een dun kaartje in een vak ernaast
  const binnen = (THREE, s) => { for (const [k, d] of [['vertexShader', 'uv_pars_vertex'], ['fragmentShader', 'uv_pars_fragment']]) s[k] = s[k].replace(`#include <${d}>`, THREE.ShaderChunk[d].replace('varying vec2 vMapUv', 'centroid varying vec2 vMapUv')).replace('varying vec4 vEig;', 'centroid varying vec4 vEig;'); };
  const VAKTEX = `{vec2 da=dFdx(vMapUv),db=dFdy(vMapUv),mt=vec2(textureSize(map,0));float vp=max(max(length(da*mt),length(db*mt)),.001),kl=min(1.,22./vp),hs=min(.5*vp*kl/mt.x*8.,.25);vec2 vk=vMapUv*vec2(8.,14.),vc=floor(vk);vk=(vc+clamp(vk-vc,hs,1.-hs))/vec2(8.,14.);vec4 sampledDiffuseColor=textureGrad(map,vk,da*kl,db*kl);diffuseColor*=sampledDiffuseColor;}`;
  // De hemelkaart van module licht telt de planten zelf al mee als hindernis; samen met het donker in het blad werd dat dubbel. Half terugnemen, alleen als die kaart er is.
  const licht = THREE => LICHT.replace('/*zicht*/', THREE.ShaderChunk.shadowmap_pars_fragment.includes('float luZicht(') ? '{float z=.16+.84*luZicht(luW(),inverseTransformDirection(geometryNormal,viewMatrix));licht*=mix(1.,inversesqrt(max(z,.1)),vEig.y);}' : '');
  const LICHT = `
    void RE_Direct_Blad( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
      float nl = dot( geometryNormal, directLight.direction ), b = vEig.y, ao = vEig.x; vec3 k = BRDF_Lambert( material.diffuseColor );
      float d = mix( saturate( nl ), saturate( nl * .74 + .26 ), b );
      // De bladkleur en de donkere nerven bepalen hoeveel licht door het
      // blad valt. Takken, schors en strooisel vormen een gesloten oppervlak.
      float dun=b;
      #ifdef VELDGRAS
        dun=vVeld>7.5?.0:(vVeld>6.5?step(.86,b):mix(.58,1.,b)*smoothstep(.06,.68,ao));
      #endif
      float tegen=saturate(dot(geometryViewDir,-directLight.direction));
      float rand=smoothstep(.04,.92,tegen)*(.42+.58*tegen*tegen);
      float openBlad=smoothstep(.012,.14,max(material.diffuseColor.g,material.diffuseColor.r*.55));
      float door=dun*rand*mix(.24,1.,openBlad)*mix(.19,1.,smoothstep(.12,.95,ao));
      door*=1.-.75*smoothstep(.28,.92,nl);
      vec3 doorschijn=vec3(1.34,1.10,.64)*door*(.84+1.53*tegen*tegen);
      reflectedLight.directDiffuse+=directLight.color*k*(d*mix(.26,1.04,ao)+doorschijn);
      // Lambert leest uitsluitend directDiffuse. Houd het spiegellicht klein en breed.
      vec3 h = normalize( directLight.direction + geometryViewDir );
      float spiegel = pow(saturate(dot(geometryNormal,h)),23.);
      reflectedLight.directDiffuse += directLight.color * b * gGl * ao * (.0011 + .014*spiegel) * saturate(nl*2.);
    }
    void RE_Indirect_Blad( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
      vec3 licht = irradiance; /*zicht*/
      reflectedLight.indirectDiffuse += licht * BRDF_Lambert( material.diffuseColor ) * mix( .34, 1.12, vEig.x );
    }
    #undef RE_Direct
    #undef RE_IndirectDiffuse
    #define RE_Direct RE_Direct_Blad
    #define RE_IndirectDiffuse RE_Indirect_Blad
  `;
  const RUIS = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))';
  // Alfa stuurt de dekking (halfdoorzichtige randen). Module licht bewaart in alfa van zijn tussenbeeld het aandeel hemellicht voor de hoekschaduw: daar een vaste waarde neerzetten,
  // anders houdt blad de waarde van het raam erachter en zie je dat raam als rechthoek in de boom. Rechtstreeks op het scherm alfa juist met rust laten, anders schijnt de pagina erdoor.
  const basisMat = (THREE, o) => { const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: .5, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendAlpha: .34, ...o });
    m.onBeforeRender = R => { const t = R.getRenderTarget() !== null; m.blendSrcAlpha = t ? THREE.ConstantAlphaFactor : THREE.ZeroFactor; m.blendDstAlpha = t ? THREE.ZeroFactor : THREE.OneFactor; }; return m; };
  // Gras en kruid: elke pol leest in de vertexshader de kleur van de luchtfoto (en het grasmasker) op zijn eigen plek, dus hij kleurt vanzelf mee met de grond.
  // instanceColor = variatie gedeeld door de gemiddelde bladkleur, iBloem = [hoeveel fotokleur, alleen op gras (1), veldbloem/strooisel, zichtafstand]
  function maakGrasMat(THREE, U, map, GU, CX, CY, gGem) {
    const m = basisMat(THREE, { map }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.uniforms.gGem = { value: gGem }; if (GU) for (const k of ['grof', 'grofR', 'fijnT', 'fijnW', 'fijnR', 'maskT']) s.uniforms[k] = GU[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 eig;attribute vec4 iBloem;varying vec4 vEig;varying vec3 vGr;varying float vHo,vVeld;uniform vec3 gOog;uniform vec4 gWind;
        ${GU ? 'uniform sampler2D grof,fijnW;uniform highp sampler2DArray fijnT,maskT;uniform vec4 grofR,fijnR;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
        {vec3 iP=instanceMatrix[3].xyz;float gd=distance(iP,gOog),kr=1.-smoothstep(iBloem.w*.6,iBloem.w,gd);vEig=eig;vHo=position.y;vVeld=iBloem.z;vGr=vec3(.11,.155,.05);
        ${GU ? `vec2 p=vec2(iP.x+${CX.toFixed(1)},${CY.toFixed(1)}-iP.z),q=(p-grofR.xy)*grofR.zw;
        if(all(greaterThanEqual(q,vec2(0.))) && all(lessThanEqual(q,vec2(1.))))
          vGr=textureLod(grof,vec2(q.x,1.-q.y),0.).rgb;
        q=(p-fijnR.xy)/fijnR.z;ivec2 t=ivec2(floor(q)),n=textureSize(fijnW,0);if(t.x>=0&&t.y>=0&&t.x<n.x&&t.y<n.y){vec4 w=texelFetch(fijnW,t,0);if(w.g>.5){q=fract(q);q.y=1.-q.y;vec3 u=vec3(q*(1.-2.*fijnR.w)+fijnR.w,floor(w.r*255.+.5));vGr=textureLod(fijnT,u,1.5).rgb;if(iBloem.y>.5){vec3 mk=textureLod(maskT,u,0.).rgb;kr*=smoothstep(.29,.56,mk.r)*step(mk.g,mk.r+.13);}}}` : ''}
        vGr=mix(vec3(.11,.16,.05),max(vGr,vec3(.008,.012,.004)),iBloem.x)*mix(1.03,iBloem.x>.96?.96:.98,smoothstep(3.,11.,gd));{float dr=sin(iP.x*.83+sin(iP.z*.61)*2.)*sin(iP.z*.97+iP.x*.37+sin(iP.x*.29)*2.);vGr=mix(vGr,vec3(.098,.145,.05),step(.8,iBloem.x)*mix(.44,.18,iBloem.y))*vec3(.87,.94,.94);vGr=mix(vGr,vGr*vec3(1.42,1.14,.8),smoothstep(.3,.85,dr)*.65*step(.5,iBloem.x));}transformed*=kr;
        vec3 wr=vec3(gWind.z,0.,gWind.w),s2=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)),wl=(vec4(wr,0.)*instanceMatrix).xyz/s2;float fa=dot(iP.xz,gWind.zw)*.11-gWind.x*.8;transformed+=wl*eig.z*(sqrt(s2.y)*.06+.004)*gWind.y*(.45+.4*sin(fa)+.3*sin(fa*3.7+iP.x*2.));}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEig;varying vec3 vGr;varying float vHo,vVeld;\n#define VELDGRAS\nuniform vec3 gGem;float gGl;').replace('#include <map_fragment>', VAKTEX).replace('#include <color_fragment>', `
        gGl=.19*(1.-smoothstep(1.5,7.,length(vViewPosition)));{float bm=smoothstep(.55,.85,diffuseColor.b/max(diffuseColor.g,.002))+step(8.,diffuseColor.r/max(diffuseColor.b,.002)*step(diffuseColor.g,diffuseColor.r*.95));diffuseColor.rgb=mix(diffuseColor.rgb*vColor*vGr*mix(.72,1.12,clamp(vEig.x,0.,1.)),diffuseColor.rgb,min(bm,1.));if(bm<.5){float lm=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(lm),diffuseColor.rgb,.82)*vec3(.99,.96,1.04);}if(vEig.w>.95&&vEig.y<.5)diffuseColor=vec4(gGem*vColor*vGr*mix(.44,1.21,vEig.x)*mix(vec3(.76,.80,.7),vec3(1.17,1.11,.94),smoothstep(.04,.91,vHo)),1.);}
        if(vVeld>6.5){
          vec3 k=vColor;
          if(vVeld<7.5){
            if(vEig.y<.64)k=vColor.g<.04?vec3(.039,.012,.008):vec3(.84,.376,.012);
            else if(vEig.y<.86)k=vec3(.085,.184,.023);
          }else if(vEig.y<.9)k=vEig.y>.65?vec3(.187,.158,.131):vec3(.107,.058,.032);
          diffuseColor=vec4(k*vEig.x,1.);
        }`).replace('#include <alphatest_fragment>', `
        diffuseColor.a=(diffuseColor.a-.5)/max(fwidth(diffuseColor.a),.0001)+.5;if(vEig.y<.5){if(vEig.w>.95)diffuseColor.a=1.;else{vec3 vl=cross(dFdx(vViewPosition),dFdy(vViewPosition)),vq=normalize(vViewPosition);diffuseColor.a*=smoothstep(.16,.42,abs(dot(normalize(vl),vq)))*(1.-smoothstep(.2,.4,abs((vq*mat3(viewMatrix)).y)));}} // van boven alleen sprieten, van opzij ook de volle pollen
        if(diffuseColor.a<.35)discard;`).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + licht(THREE)).replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,saturate(diffuseColor.a));'); binnen(THREE, s); };
    m.customProgramCacheKey = () => 'groengras11' + !!GU; return m;
  }
  // trap 0 = dichtbij, 1 = middenafstand, 2 = één model tot aan het verre plaatje, 3 = krimpt weg bij iBloem.w (gras, heghuid)
  // Leid de hoek en de vouw van het blad af in de lokale richting van zijn twijg.
  // Een vervagende bijdrage met de afstand voorkomt onrust op dunne takjes.
  const bladNormaal = `
      vec3 normal=normalize(vNormal);
      vec3 pu=-dFdx(vViewPosition),pv=-dFdy(vViewPosition);
      vec2 tu=dFdx(vMapUv),tv=dFdy(vMapUv);
      float knik=1.-smoothstep(6.,24.,length(vViewPosition));
      if(knik>.001) {
        float kant=sign(tu.x*tv.y-tu.y*tv.x);
        vec3 T=pu*tv.y-pv*tu.y, B=pv*tu.x-pu*tv.x;
        T*=inversesqrt(max(dot(T,T),1.e-20)); B*=inversesqrt(max(dot(B,B),1.e-20));
        vec2 reli=(textureGrad(gNerf,vMapUv,tu,tv).rg-.50196)*2.;
        normal=normalize(normal+kant*knik*(T*reli.x+B*reli.y)*mix(.57,.93,vEig.y));
        gGl*=1.+knik*.25*reli.y;
      }
      vec3 nonPerturbedNormal=normal;`;
  function maakBladMat(THREE, U, map, trap) {
    const nerf=trap===0||trap===3;
    const m = basisMat(THREE, { map }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 eig;attribute vec4 iBloem;${trap === 0 ? 'attribute vec4 mid;' : ''}varying vec4 vEig;varying vec3 vBl;varying vec2 vV;varying float vVl,vOud;uniform vec2 gVoor;uniform vec3 gOog,gL0,gL1;uniform vec4 gWind;uniform float gF;`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vEig=eig;vBl=iBloem.rgb;{vec3 wq=(instanceMatrix*vec4(position,1.)).xyz;vVl=sin(wq.x*2.1+sin(wq.z*2.7)*1.6)*sin(wq.y*2.6+wq.x*.9+sin(wq.z*1.3)*2.);vOud=sin(wq.x*1.3+wq.y*1.7+sin(wq.z*3.1)*1.5)*sin(wq.z*1.9-wq.y*.8+sin(wq.x*2.3));}
        {vec3 iP=instanceMatrix[3].xyz,s2=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));float iH=sqrt(s2.y),gd=distance(iP,gOog);
        ${trap===3?'':'gd=min(gd,length(iP-gOog-vec3(gVoor.x,0.,gVoor.y)));'}
        float g0=clamp(iH*gL0.x,gL0.y,gL0.z),g1=clamp(iH*gL1.x,gL1.y,gL1.z)*gF,f1=1.-smoothstep(g1*.88,g1,gd);
        ${[`vV=vec2(1.,0.);transformed+=mid.xyz*${MIDMAAT}*smoothstep(g0*.72,g0*.97,gd);if(gd>=g0)transformed=vec3(0.);`, 'vV=vec2(f1,0.);if(gd<g0)transformed=vec3(0.);', 'vV=vec2(f1,0.);', 'vV=vec2(1.,0.);transformed*=1.-smoothstep(iBloem.w*.62,iBloem.w,gd);'][trap]}
        vec3 wr=vec3(gWind.z,0.,gWind.w),wl=(vec4(wr,0.)*instanceMatrix).xyz/s2;float fa=dot(iP.xz,gWind.zw)*.11-gWind.x*.8,st=gWind.y*(.45+.4*sin(fa)+.22*sin(fa*2.7+iP.x*.3)),fz=position.x*37.+position.y*53.+position.z*41.+iP.x*.7;
        transformed+=wl*eig.z*(iH*.028+.02)*st;transformed+=vec3(sin(gWind.x*(3.1+fract(fz)*2.)+fz),sin(gWind.x*(2.7+fract(fz*1.7)*2.)+fz*1.3),sin(gWind.x*3.7+fz*.7))*(eig.w*gWind.y*.014/iH*(1.-.9*smoothstep(7.,26.,gd)));}`); // trillen van losse blaadjes: op afstand zou dat alleen flikkeren
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEig;varying vec3 vBl;varying vec2 vV;varying float vVl,vOud;float gGl;uniform sampler2D gNerf;').replace('#include <map_fragment>', VAKTEX).replace('#include <color_fragment>', `
        ${VERZ}{float bm=smoothstep(.66,.9,diffuseColor.b/max(diffuseColor.g,.002));diffuseColor.rgb*=mix(vec3(1.),mix(vColor,vBl,bm),vEig.y);diffuseColor.rgb*=1.+vVl*vEig.y*(1.-bm)*vec3(.24,.17,.06);diffuseColor.rgb*=mix(vec3(1.),vec3(1.22,.9,.84),smoothstep(.45,.9,vOud)*vEig.y*(1.-bm));}${DOF}`).replace('#include <alphatest_fragment>', `
        ${trap === 1 || trap === 2 ? '' : 'vec3 vl=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));float dz=length(vViewPosition);if(vEig.y>.93)diffuseColor.a*=mix(smoothstep(.045,.28,abs(dot(vl,vViewPosition))/dz),1.,smoothstep(2.,5.,dz))*smoothstep(.15,.55,dz);' /* vlak voor je is een kaart van opzij alleen nog een veeg */}
        diffuseColor.a=(diffuseColor.a-.5)/max(fwidth(diffuseColor.a),.0001)+.5;float rn=${RUIS};if(diffuseColor.a<.35||rn>=vV.x||rn<vV.y)discard;`).replace('#include <normal_fragment_begin>', nerf?bladNormaal:'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + licht(THREE)).replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,saturate(diffuseColor.a));'); binnen(THREE, s); };
    m.customProgramCacheKey = () => 'groenblad4' + trap; return m;
  }

  // =====================================================================================================================
  // 4. Verre begroeiing: elk model wordt bij de start vanuit 4 of 8 richtingen gefotografeerd (kleur, en normaal + blad) en daarna als één vlak getekend
  // =====================================================================================================================
  const PK = 16, PW = 128; // vakken per rij, pixels per vak
  // Een boom die als verre opname wordt getekend werpt óók een schaduw. Gebruik dezelfde
  // acht aanzichten en hun echte bladsilhouet. Kies de kant van de zon, onafhankelijk
  // van de kijkrichting van de speler. Houd bij hoge zon rekening met de kroondiepte.
  // De kaart voor de verte bevat het silhouet van het echte model. Op
  // grove rasters lopen losse twijgen anders samen tot een te dichte vlek.
  // Alfagrens per soort voor de middelste en de verste zonkaart, in procent.
  // Gekozen uit astra_bladdichtheid, met wat marge voor dunne takken.
  const bladGrens=Object.freeze({
    stek:5855,jong:4763,laagbreed:5455,laan:3844,laanbreed:3949,
    hoog:3167,hoogbreed:3036,linde:3444,es:5875,rodebeuk:5170,zuileik:4860,
    esdoorn:4852,bolboom:815,kastanje:5158,plataan:5656,berk:5473,
    populier:3456,sierboom:5569,fruitboom:6173,bloesem:5763,leilinde:4744,jonge_lei:3742,leifruit:4132,
    wilg:4154,spar:3041,conifeer:5149,struik:7359,struik_hoog:7166,
    struik_bloei:6961,hortensia:5342
  });
  function verDiepte(T, U) {
    return new T.ShaderMaterial({
      uniforms: U, side: T.DoubleSide, blending: T.NoBlending,
      vertexShader: `
        attribute vec3 iBeeld;
        attribute vec4 iBloem;
        uniform vec3 gOog, gL1;
        uniform float pR, gF;
        uniform vec2 gVoor;
        varying vec2 uvBoom;
        varying float dekken;
        void main(){
          vec3 voet=instanceMatrix[3].xyz;
          float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);
          float af=min(distance(voet,gOog),distance(voet,gOog+vec3(gVoor.x,0.,gVoor.y)));
          float kaart=1./projectionMatrix[0][0];
          // De vrije component bevat beide alfagrenzen. Geen extra
          // attribuut of bladtextuur en geen berekening per pixel.
          float val=floor(iBloem.w+.5),basis=floor(val*.01+.0001);
          dekken=val>0.?mix(basis,val-100.*basis,smoothstep(88.,255.,kaart))*.01:.445;
          float grens=min(64.,clamp(sy*gL1.x,gL1.y,gL1.z)*gF*.97);
          if((kaart<160. && af<grens) || af>kaart*2.35+max(8.,sy*6.) || sy<kaart*.0018) {
            uvBoom=vec2(0.);gl_Position=vec4(2.,2.,2.,1.);return;
          }
          vec3 licht=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
          vec3 na=normalize(vec3(licht.x+1e-5,0.,licht.z)),rechts=vec3(na.z,0.,-na.x);
          vec3 op=cross(licht,rechts);
          float h=atan(dot(na,instanceMatrix[0].xyz),dot(na,instanceMatrix[2].xyz))*iBeeld.z/6.2831853;
          float vak=iBeeld.x+mod(floor(h+.5)+iBeeld.z,iBeeld.z);
          uvBoom=(vec2(mod(vak,${PK}.),floor(vak/${PK}.+.001))+.004+uv*.992)/vec2(${PK}.,pR);
          float r=sx*iBeeld.y,t=position.y*1.06-.02;
          // Het uiterste blad van een struik vult maar een gedeelte van
          // de omtrek. Centreer op de kroon, niet op het hele stamvolume.
          float boom=smoothstep(3.41,4.,sy);
          float midden=mix(.48,.608,boom);
          float hoog=sy*length(licht.xz),diep=2.*r*abs(licht.y)*mix(.80,1.,boom);
          float boog=length(vec2(hoog,diep))-hoog;
          vec3 w=voet+vec3(0.,t*sy,0.)+rechts*position.x*r+op*((t-midden)*boog);
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        }`,
      fragmentShader: `
        uniform sampler2D pK;
        varying vec2 uvBoom;
        varying float dekken;
        void main(){
          if(texture2D(pK,uvBoom).a<dekken) discard;
          gl_FragColor=vec4(1.);
        }`
    });
  }
  async function maakVer(THREE, U, R, map, modellen, adem) { // R = renderer; modellen = [{ geo, basis (eerste vak), n (aantal richtingen), straal }]
    const vakken = modellen.reduce((n, m) => Math.max(n, m.basis + m.n), 0), rijen = Math.ceil(vakken / PK), W = PK * PW, H = rijen * PW, doel = (w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4, depthBuffer: true }); t.texture.anisotropy = 2; return t; }, dk = doel(W, H), dn = doel(W / 2, H / 2);
    const mat = soort => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } }, blending: THREE.NoBlending, vertexShader: 'attribute vec4 eig;varying vec2 vU;varying vec4 vE;varying vec3 vN;void main(){vU=uv;vE=eig;vN=mat3(modelViewMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D map;varying vec2 vU;varying vec4 vE;varying vec3 vN;void main(){vec4 t=texture2D(map,vU);if(t.a<.45)discard;' + (soort ? 'gl_FragColor=vec4(normalize(vN)*.5+.5,vE.y);}' : 'gl_FragColor=vec4(sqrt(t.rgb*mix(.42,1.,vE.x)),1.);}') });
    const sc = new THREE.Scene(), q = new THREE.Mesh(modellen[0].geo, mat(0)), ms = [q.material, mat(1)], cam = new THREE.OrthographicCamera(-1, 1, 1, 0, .1, 20); q.frustumCulled = false; sc.add(q); sc.matrixWorldAutoUpdate = true;
    // Een model per keer, met de renderer steeds netjes terug: de speler loopt al rond terwijl dit gebeurt. Verkleiningen pas bij het laatste model.
    const eigenStand = f => { const oud = R.getRenderTarget(), kl = new THREE.Color(), al = R.getClearAlpha(), tm = R.toneMapping, au = R.autoClear, sa = R.shadowMap.needsUpdate; R.getClearColor(kl); R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.shadowMap.needsUpdate = false; f(); R.setClearColor(kl, al); R.toneMapping = tm; R.autoClear = au; R.shadowMap.needsUpdate = sa; R.setRenderTarget(oud); };
    const teken = async () => { for (const [k, d] of [dk, dn].entries()) for (const [nr, m] of modellen.entries()) { eigenStand(() => { q.material = ms[k]; R.setRenderTarget(d); if (!nr) { d.scissorTest = false; R.setRenderTarget(d); R.setClearColor(0, 0); R.clear(); } const w = PW / (k ? 2 : 1); q.geometry = m.geo; cam.left = -m.straal; cam.right = m.straal; cam.top = 1.04; cam.bottom = -.02; cam.updateProjectionMatrix(); for (let i = 0; i < m.n; i++) { d.texture.generateMipmaps = nr === modellen.length - 1 && i === m.n - 1; const a = i / m.n * TAU, v = m.basis + i, x = v % PK, y = v / PK | 0; cam.position.set(Math.sin(a) * 5, .0, Math.cos(a) * 5); cam.rotation.set(0, a, 0); cam.updateMatrixWorld(); d.viewport.set(x * w, y * w, w, w); d.scissor.set(x * w, y * w, w, w); d.scissorTest = true; R.setRenderTarget(d); R.render(sc, cam); } d.scissorTest = false; }); await adem(); } };
    await teken(); R.domElement.addEventListener('webglcontextrestored', () => setTimeout(teken, 50)); // telefoon had het geheugen even afgepakt: opnieuw fotograferen
    const V2 = { ...U, pK: { value: dk.texture }, pN: { value: dn.texture }, pR: { value: rijen } };
    const m = basisMat(THREE, { side: THREE.DoubleSide }); m.defines = { ...(m.defines || {}) }; m.onBeforeCompile = s => { Object.assign(s.uniforms, V2);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 iBloem;attribute vec3 iBeeld;varying vec3 vBl;varying vec2 vV;varying vec4 vUv2;varying vec3 vMx,vRe,vNa;uniform vec2 gVoor;uniform vec3 gOog,gL1;uniform vec4 gWind;uniform float gF,pR;vec3 wP;
        vec2 inVak(float v,vec2 q){return (vec2(mod(v,${PK}.),floor(v/${PK}.+.001))+vec2(.02)+q*.96)/vec2(${PK}.,pR);}`).replace('#include <begin_vertex>', `#include <begin_vertex>
        {vec3 iP=instanceMatrix[3].xyz;float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);vec3 na=gOog-iP;float gd=length(na);na.y=0.;na=normalize(na+vec3(1e-4,0.,0.));vec3 re=vec3(na.z,0.,-na.x);
        gd=min(gd,length(iP-gOog-vec3(gVoor.x,0.,gVoor.y)));float g1=clamp(sy*gL1.x,gL1.y,gL1.z)*gF,mx=max(sy*500.,300.);vV=vec2(1.-smoothstep(mx*.8,mx,gd),1.-smoothstep(g1*.88,g1,gd));
        float h=atan(dot(na,instanceMatrix[0].xyz),dot(na,instanceMatrix[2].xyz)*sx/max(length(instanceMatrix[2].xyz),1e-4))/6.2831853*iBeeld.z;h=mod(h+iBeeld.z,iBeeld.z);float i0=floor(h),i1=mod(i0+1.,iBeeld.z);vec2 q=vec2(position.x*.5+.5,position.y);
        vUv2=vec4(inVak(iBeeld.x+i0,q),inVak(iBeeld.x+i1,q));vMx=vec3(smoothstep(.3,.7,h-i0),0.,0.);vBl=iBloem.rgb;vRe=re;vNa=na;float a0=i0/iBeeld.z*6.2831853,a1=i1/iBeeld.z*6.2831853;
        float fa=dot(iP.xz,gWind.zw)*.11-gWind.x*.8;wP=iP+re*position.x*sx*iBeeld.y+vec3(0.,(position.y*1.06-.02)*sy,0.)+vec3(gWind.z,0.,gWind.w)*(position.y*position.y*sy*.018*gWind.y*(.45+.4*sin(fa)));
        if(gd>mx||gd<g1*.86)wP=vec3(0.,-9999.,0.);}`).replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(wP,1.);gl_Position=projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(wP,1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBl;varying vec2 vV;varying vec4 vUv2;varying vec3 vMx,vRe,vNa;uniform sampler2D pK,pN;vec4 vEig;vec4 gN;float gGl;').replace('#include <map_fragment>', `
        vec4 kk=mix(texture2D(pK,vUv2.xy),texture2D(pK,vUv2.zw),vMx.x);gN=mix(texture2D(pN,vUv2.xy),texture2D(pN,vUv2.zw),vMx.x);vec2 dd=max(abs(dFdx(vUv2.xy)),abs(dFdy(vUv2.xy)))*${W}.;kk.rgb/=max(kk.a,.02);diffuseColor=vec4(kk.rgb*kk.rgb,kk.a*(1.+.35*max(0.,log2(max(dd.x,dd.y)))));vEig=vec4(.93,clamp(gN.a/max(kk.a,.1),0.,1.),0.,0.);`).replace('#include <color_fragment>', `
        gGl=.5;{float bm=smoothstep(.66,.9,diffuseColor.b/max(diffuseColor.g,.002));diffuseColor.rgb*=mix(vec3(1.),mix(vColor,vBl,bm),vEig.y);}${DOF}`).replace('#include <alphatest_fragment>', `
        diffuseColor.a=(diffuseColor.a-.45)/max(fwidth(diffuseColor.a),.0001)+.5;float rn=${RUIS};if(diffuseColor.a<.35||rn>=vV.x||rn<vV.y)discard;`).replace('#include <normal_fragment_begin>', 'vec3 n0=gN.xyz/max(kk.a,.06)*2.-1.;vec3 normal=normalize((viewMatrix*vec4(vRe*n0.x+vec3(0.,n0.y,0.)+vNa*(n0.z+.05),0.)).xyz);vec3 nonPerturbedNormal=normal;').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + licht(THREE)).replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,saturate(diffuseColor.a));'); };
    m.customProgramCacheKey = () => 'groenver'; m.diepteGroen = verDiepte(THREE, V2); return m;
  }

  // =====================================================================================================================
  // 5. Poelen: per model één InstancedMesh met alleen wat nu dichtbij staat. Wat in beeld is staat vooraan in de lijst;
  //    de rest wordt alleen in de schaduwkaart getekend, zodat bomen achter je ook schaduw geven.
  // =====================================================================================================================
  class Poel {
    constructor(THREE, scene, geo, mat, n, schaduw, selectie = null) { Object.assign(this, { THREE, scene, geo, mat, schaduw, selectie }); this.groei(n); }
    groei(n) { const T = this.THREE, g = this.geo.clone(); g.boundingSphere = null; if (this.m) { this.scene.remove(this.m); this.m.dispose(); this.m.geometry.dispose(); } this.cap = n; const m = this.m = new T.InstancedMesh(g, this.mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage); this.bl = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('iBloem', this.bl); m.frustumCulled = false; m.count = 0; m.castShadow = !!this.schaduw; m.receiveShadow = true; m.visible = false; m.userData = { z: 0, a: 0 }; m.onBeforeShadow = (r,o,c,s) => { m.count = this.aantalInLicht(s); }; m.onAfterShadow = () => { m.count = m.userData.z; }; m.userData.groen = 1; this.scene.add(m);
      if(this.selectie) {
        m.userData.spiegelKroon = true;
        let n;
        m.onBeforeRender=(r,scene,camera)=>{
          n=m.count;
          if(n && n===m.userData.z && camera.isPerspectiveCamera && camera.parent?.type!=='CubeCamera')
            m.count=this.aantalInBeeld(n);
        };
        m.onAfterRender=()=>{ m.count=n; };
      }
    }
    // Voor de volgende meters staan voor beide detailniveaus al exemplaren
    // klaar. Laat aan het uiteinde van de zichtbare lijst alleen die weg
    // die de bladshader nu al laat krimpen tot nul of volledig verwerpt.
    // Bij elke tekening opnieuw bepalen, ook tussen twee bufferupdates.
    aantalInBeeld(n) {
      const {U,trap}=this.selectie, P=U.gOog.value, V=U.gVoor.value;
      const A=U.gL0.value,B=U.gL1.value,F=U.gF.value,M=this.m.instanceMatrix.array;
      const marge=.035;
      for(let j=n-1;j>=0;--j) {
        const k=j*16,h=M[k+5],x=M[k+12]-P.x,y=M[k+13]-P.y,z=M[k+14]-P.z;
        const d2=y*y+Math.min(x*x+z*z,(x-V.x)**2+(z-V.y)**2);
        if(trap!==2){
          const grens=klem(h*A.x,A.y,A.z);
          if(trap===0 ? d2>(grens+marge)**2 : d2<(grens-marge)**2)continue;
        }
        if(trap!==0 && d2>(klem(h*B.x,B.y,B.z)*F+marge)**2)continue;
        return j+1;
      }
      return 0;
    }
    // Alle exemplaren in één buffer, op afstand gesorteerd. Sla het einde over
    // zodra geen kroon daarvan meer een punt op deze schaduwkaart kan raken.
    aantalInLicht(camera) {
      const m=this.m,n=m.userData.a;if(!n||!camera?.isOrthographicCamera)return n;
      if(!this.geo.boundingSphere)this.geo.computeBoundingSphere();
      const S=this.geo.boundingSphere,C=S.center,E=camera.matrixWorldInverse.elements,M=m.instanceMatrix.array;
      const b=camera.right,h=camera.top,rand=.22;
      // Op de verste kaart staat al een zonaanzicht van dezelfde kroon.
      // Gebruik dat uitsluitend als het werkelijk beschikbaar is. Kleine
      // struiken horen bij losse kaartblokken. Die houden hun eigen model,
      // net als alle planten op de twee kaarten rondom de auto.
      const atlas=this.selectie?.atlas?.m;
      const oog=b===290 && camera.userData?.verreZon && atlas?.visible &&
        atlas.castShadow && (atlas.layers.mask&1) && atlas.count===atlas.instanceMatrix.count &&
        this.selectie.U.gF.value===1 ? this.selectie.U.gOog.value : null;
      for(let j=n-1;j>=0;j--){
        const k=j*16;
        // De algemene atlas bevat alleen planten hoger dan 2,4 m.
        // Ook binnen de afstandsgrens uit verDiepte blijven (2,35 x 290).
        if(oog && M[k+5]>2.41 && (M[k+12]-oog.x)**2+(M[k+13]-oog.y)**2+
           (M[k+14]-oog.z)**2 < 670*670)continue;
        const x=M[k+12]+M[k]*C.x+M[k+8]*C.z;
        const y=M[k+13]+M[k+5]*C.y;
        const z=M[k+14]+M[k+2]*C.x+M[k+10]*C.z;
        const r=S.radius*Math.sqrt(Math.max(M[k]*M[k]+M[k+2]*M[k+2],M[k+5]*M[k+5],M[k+8]*M[k+8]+M[k+10]*M[k+10]))+rand;
        if(Math.abs(x*E[0]+y*E[4]+z*E[8]+E[12])<=b+r && Math.abs(x*E[1]+y*E[5]+z*E[9]+E[13])<=h+r)return j+1;
      }
      return 0;
    }
    // lijst = plantnummers op volgorde (eerst in beeld), z = aantal in beeld, D = plantgegevens
    vul(lijst, z, D, ver) {
      const n = lijst.length;
      // Statische kleuren en matrices blijven op de videokaart zolang de inhoud gelijk is.
      if(this.volgorde && this.volgorde.length===n && this.vorigeVer===ver){
        let gelijk=true;
        for(let i=0;i<n;i++)if(this.volgorde[i]!==lijst[i]){gelijk=false;break;}
        if(gelijk){this.m.count=this.m.userData.z=z;return;}
      }
      this.volgorde=lijst;this.vorigeVer=ver;
      if (n > this.cap) this.groei(Math.ceil(n * 1.5)); const m = this.m, M = m.instanceMatrix.array, C = m.instanceColor.array, B = this.bl.array; for (let i = 0; i < n; i++) { zetMatrix(M, i * 16, D, lijst[i] * PS); const o = lijst[i] * PS; C[i * 3] = D[o + 8]; C[i * 3 + 1] = D[o + 9]; C[i * 3 + 2] = D[o + 10]; B[i * 4] = D[o + 11]; B[i * 4 + 1] = D[o + 12]; B[i * 4 + 2] = D[o + 13]; B[i * 4 + 3] = ver; } this.klaar(n, z); }
    klaar(n, z) { const m = this.m; for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [this.bl, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } m.count = z; m.userData.z = z; m.userData.a = n; m.visible = n > 0; }
  }
  const PS = 14; // per plant: X, Y, Z, breedte, hoogte, cos, sin, model, blad rgb, bloem rgb
  const zetMatrix = (M, o, D, p) => { const b = D[p + 3], c = D[p + 5], s = D[p + 6]; M[o] = c * b; M[o + 1] = 0; M[o + 2] = -s * b; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = D[p + 4]; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = s * b; M[o + 9] = 0; M[o + 10] = c * b; M[o + 11] = 0; M[o + 12] = D[p]; M[o + 13] = D[p + 1]; M[o + 14] = D[p + 2]; M[o + 15] = 1; };

  // =====================================================================================================================
  // 6. Heggen: gesnoeide wand (altijd zichtbaar, per kaartblok samengevoegd) met daarop takjes op de huid zolang je in de buurt bent
  // =====================================================================================================================
  function maakHegMat(THREE, U, wand, wandF) {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.wand = { value: wand }; s.uniforms.wandF = { value: wandF };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 kleur;attribute vec3 wuv;varying vec4 vK;varying vec3 vW,vB,vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kleur;vW=wuv;vP=position;vB=vec3(position.xz*1.25,normal.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK;varying vec3 vW,vB,vP;uniform mediump sampler2DArray wand;uniform vec3 wandF[4];vec4 vEig;float gGl;\nfloat hr(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\nfloat vr(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hr(i),hr(i+vec3(1,0,0)),f.x),mix(hr(i+vec3(0,1,0)),hr(i+vec3(1,1,0)),f.x),f.y),mix(mix(hr(i+vec3(0,0,1)),hr(i+vec3(1,0,1)),f.x),mix(hr(i+vec3(0,1,1)),hr(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <map_fragment>', `
        float w2=texture(wand,vec3(vW.xy*.171+.37,floor(vW.z+.5))).g*wandF[int(vW.z+.5)].g;vec2 wu=vW.xy,wdx=dFdx(vW.xy),wdy=dFdy(vW.xy),bdx=dFdx(vB.xy),bdy=dFdy(vB.xy);if(vB.z>.72+(w2-.13)*1.5){wu=vB.xy;wdx=bdx;wdy=bdy;} // bovenkant: patroon recht van boven op de kaart, anders trekt het na elke bocht scheef uit tot vegen
        if(sin(vW.x*1.9+sin(vW.y*2.3+vW.x*.7)*1.4)+(w2-.13)*5.>0.){vec2 ws=vec2(-.87,.87);wu=wu*ws+vec2(.41,.13);wdx*=ws;wdy*=ws;} // twee uitsneden door elkaar, zodat het patroon niet zichtbaar terugkomt
        vec3 ww=textureGrad(wand,vec3(wu,floor(vW.z+.5)),wdx,wdy).rgb*wandF[int(vW.z+.5)];diffuseColor.rgb=ww;${VERZ}diffuseColor.rgb*=vK.rgb*2.*(.8+w2);vEig=vec4(vK.a,1.,0.,0.);
        {float k1=vr(vP*2.3),k3=vr(vP*4.1+5.),dv=1.-smoothstep(25.,60.,length(vViewPosition)),gat=smoothstep(.53,.79,vr(vP*vec3(7.5,9.,7.5)+11.)*.75+vr(vP*3.)*.25)*(1.-.55*step(.72,vB.z))*dv,diep=smoothstep(.62,.84,vr(vP*vec3(2.7,3.6,2.7)+57.))*(1.-.6*step(.72,vB.z)); // toefen licht en donker, gaten waar je in de haag kijkt
        diffuseColor.rgb*=(.66+.68*k1)*mix(vec3(1.),vec3(1.2,1.05,.82),smoothstep(.62,.86,k3))*(1.-.34*diep)*(.72+.56*vr(vP*vec3(1.05,1.5,1.05)+71.)); // en groter: niet elk stuk haag is even vol
        float tk=smoothstep(.11,.03,abs(fract((vP.x+vP.z*.83)*6.+sin(vP.y*11.+vP.x*4.)*.55+sin(vP.y*23.)*.2)-.5))*gat*(1.-.6*smoothstep(.5,.95,vK.a)); // onderin kaler: daar zie je het hout
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.66*gat),vec3(.075,.052,.034),tk*.8);vEig.x*=1.-.45*gat-.3*diep;}${DOF}
        {float lm=dot(diffuseColor.rgb,vec3(.3,.6,.1)),dor=smoothstep(.66,.8,vr(vP*1.5+23.)*.68+vr(vP*6.5)*.32)*(abs(vW.z-2.)<.5?.85:.55); // verdroogd blad in vlekken, bij coniferen het meest
        diffuseColor.rgb=mix(diffuseColor.rgb,lm*vec3(1.7,.98,.6),dor);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.2,1.16,.94),step(.72,vB.z)*smoothstep(.42,.72,vr(vP*2.8+41.))); // jonge scheuten bovenop
        float voet=smoothstep(.52,.24,vK.a),stam=step(.64,hr(vec3(floor((vP.x+vP.z*.83)*13.+sin(vP.y*9.+vP.x*3.)*.5),3.,1.)));
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.55*voet),vec3(.052,.04,.03),voet*stam*.75);}`).replace('#include <normal_fragment_begin>', `vec3 normal=normalize(vNormal);{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);vec2 ux=wdx,uy=wdy;float ff=1.-smoothstep(5.,30.,length(vViewPosition));if(ff>0.){float la=floor(vW.z+.5),e=max(length(ux)+length(uy),1./340.),wf=wandF[int(vW.z+.5)].g,h0=sqrt(ww.g),hu=sqrt(textureGrad(wand,vec3(wu.x+e,wu.y,la),ux,uy).g*wf)-h0,hv=sqrt(textureGrad(wand,vec3(wu.x,wu.y+e,la),ux,uy).g*wf)-h0;vec3 T=r1*ux.x+r2*uy.x,B=r1*ux.y+r2*uy.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20))*.055/(e*.8);normal=normalize(normal-(T*hu+B*hv)*m*ff);}}vec3 nonPerturbedNormal=normal;`).replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + licht(THREE)); };
    m.customProgramCacheKey = () => 'groenheg5'; return m;
  }
  // ongelijke groei: hoeveel de kruin (-1..1) op een plek hoger of lager is; dezelfde functie voor de wand en de takjes erop
  const hegGolf = (x, y) => Math.sin(x * 4.3 + Math.sin(y * 3.1) * 1.7) * .34 + Math.sin(y * 5.7 + x * 1.9 + Math.sin(x * 2.3)) * .26 + (hek(x, y, 21) - .5) * .8;
  const hegBol = (x, y) => Math.sin(x * 2.1 + Math.sin(y * 1.4) * 2.2) * Math.sin(y * 1.8 + x * .7 + Math.sin(x * .9)); // trage bollingen en deuken (-1..1)
  const hegTop = (x, y, h, wild = .5) => (hegGolf(x, y) * Math.min(.12, h * .11) + Math.sin(x * 1.15 + Math.sin(y * .9) * 2.) * Math.sin(y * 1.3 + x * .4) * Math.min(.12, h * .09) + hegBol(x * .8 + 3, y * .8) * Math.min(.11, h * .08)) * (.55 + wild);
  const HP = .5; // maat van een stuk heghuid
  const zacht = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return meng(meng(hek(i, j, n), hek(i + 1, j, n), u), meng(hek(i, j + 1, n), hek(i + 1, j + 1, n), u), v); };
  const hegVol = (x, y, z) => zacht((x + y * .83) * 1.7, z * 2.4 + (x - y) * .6, 41); // hoe vol de haag op een plek is: dun = dieper en donkerder
  function maakHuid(THREE, soort, zaad, mobiel) { // 0,5 x 0,5 m huid, z = naar buiten
    const R = maakR(zaad), B = new Vorm(), uv = uvVak(soort), o = { liguster: [.17, mobiel ? 15 : 36], beuk: [.17, mobiel ? 15 : 36], conifeer: [mobiel ? .15 : .125, mobiel ? 20 : 66], laurier: [.24, mobiel ? 11 : 26]}[soort], naald = soort === 'conifeer';
    for (let i = 0; i < o[1]; i++) { const x = ((i * .618) % 1 - .5) * HP, y = ((i + .5) / o[1]) * HP * 1.04 - .02, m = o[0] * (.75 + R() * .5), U = nrm([(R() - .5) * 1.7, naald ? .8 : .2 + R() * .7, naald ? .2 + R() * .4 : .25 + R() * .6]), B1 = nrm(kruis(U, nrm([(R() - .5) * 1.1, (R() - .5) * .8 + .3, 1]))), k = R(), z = -.05 - .03 * R();
      B.kaart([x - U[0] * m * .45, y - U[1] * m * .45, z], [U[0] * m, U[1] * m, U[2] * m], [B1[0] * m * .5, B1[1] * m * .5, B1[2] * m * .5], uv, w => nrm([(w[0] - x) * 2.4, .28 + (w[1] - y) * 2, 1]), (w, t) => [klem(.5 + .3 * t + .14 * k, 0, 1), 1, .25 * t, .2 + .4 * t], 0); }
    return B.geo(THREE);
  }

  // =====================================================================================================================
  // 7. Gras en klein kruid om je heen
  // =====================================================================================================================
  const GRASSOORT = ['gras', 'lang', 'klaver', 'paardenbloem', 'madelief', 'onkruid', 'kaal', 'veldbloem', 'strooisel'];
  const plat = (naam, breed, n, zaad, hoog) => { const R = maakR(zaad), B = new Vorm(), uv = uvVak(naam); for (let i = 0; i < n; i++) { const a = R() * TAU, r = i ? .5 * R() * breed : 0, h = hoog * (.6 + .6 * R()), q = R() * TAU, m = breed * (.8 + .4 * R()), U = [Math.cos(q) * m, (R() - .5) * .12 * m, Math.sin(q) * m], S = [-Math.sin(q) * m * .5, (R() - .5) * .08 * m, Math.cos(q) * m * .5]; B.kaart([Math.cos(a) * r - U[0] / 2, h - U[1] / 2, Math.sin(a) * r - U[2] / 2], U, S, uv, () => [0, 1, 0], () => [.85, 1, .1, .15]); } return B; }; // liggend rozet, van bovenaf getekend
  const sprieten = (B, n, zaad, { voet = .2, b = .007, leun = .03 } = {}) => { const R = maakR(zaad); for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * voet, x = Math.cos(a) * r, z = Math.sin(a) * r, q = R() * TAU, w = b * (.7 + .6 * R()), h = .55 + .55 * R(), l = leun * (.3 + 1.2 * R()), k = q + 1.2 + R(), n3 = [Math.cos(k) * .35, .9, Math.sin(k) * .35], v = .3 + .55 * R(), C = Math.cos(q) * w / 2, S = Math.sin(q) * w / 2; // losse spriet: een driehoek, klopt van alle kanten; licht per spriet gelijk, want smaller dan een pixel rekent de kaart buiten de driehoek door
    B.i.push(B.punt([x - C, 0, z - S], n3, 0, 0, [v, .3, 0, 1]), B.punt([x + C, 0, z + S], n3, 0, 0, [v, .3, 0, 1]), B.punt([x + Math.cos(k) * l, h, z + Math.sin(k) * l], n3, 0, 0, [v, .3, 1, 1])); } return B; };
  // De onderste helft staat steil, de top buigt mee met de groeirichting.
  // Pollen overlappen ruim. De voet krijgt minder licht dan de tip.
  function halmen(T,lang,mobiel) {
    const B=new Vorm(),R=maakR(lang?763:366);
    const n=mobiel?11:lang?24:29,voet=lang?.213:.225;
    for(let i=0;i<n;i++){
      const a=i*2.39996323+.53*R(),r=voet*Math.sqrt((i+.35)/n);
      const x=Math.cos(a)*r,z=Math.sin(a)*r,b=a+1.9*R(),k=b+1.25+.66*R();
      const w=(lang?.0056:.0045)*(.62+.73*R()),ux=Math.cos(b)*w,uz=Math.sin(b)*w;
      const h=.63+.59*R(),l=(lang?.104:.047)*(.44+.92*R()),dx=l*Math.cos(k),dz=l*Math.sin(k);
      const c=.76+.23*R(),knik=.40+.24*R();
      const nv=[Math.cos(k)*.48,.8,Math.sin(k)*.48];
      const top=[Math.cos(k)*-.28,.94,Math.sin(k)*-.28];
      const m=B.k,punt=(t,s,d,o,licht,k)=>B.punt([x+dx*d+ux*s,h*t,z+dz*d+uz*s],o,0,0,[c*licht,.32,k,1]);
      punt(-.13,-1,0,nv,.30,0);punt(-.13,1,0,nv,.30,0);
      punt(knik,-.69,.23,nv,.78,.28);punt(knik,.69,.23,nv,.78,.28);
      punt(1,0,1,top,1.14,1);
      B.i.push(m,m+1,m+2,m+2,m+1,m+3,m+2,m+3,m+4);
    }
    return B.geo(T);
  }
  // Klein spul blijft in dezelfde vakken, wind en lichtberekening als de pollen.
  // Twee gedeelde vormen, dus geen losse tekenopdracht per plantje of steentje.
  function veldbloem(THREE,mobiel){
    const B=new Vorm(), n=[0,1,0];
    const v=(x,y,z,licht,type,wind)=>B.punt([x,y,z],n,0,0,[licht,type,wind,1]);
    // Smalle scheve stengel met lancetbladen. Hoogte en horizontale maat
    // worden per exemplaar onafhankelijk geschaald.
    for(let i=0;i<2;i++){
      const dx=i?.037:0,dz=i?0:.037;
      const a=v(-dx,0,-dz,.45,.72,0),b=v(dx,0,dz,.45,.72,0),
            c=v(.42+dx,1,.15+dz,1,.72,1),d=v(.42-dx,1,.15-dz,1,.72,1);
      B.i.push(a,b,c,c,d,a);
      const h=.29+i*.26,t=i?1:-1;
      B.i.push(v(h*.42,h,h*.15,.58,.72,h),v(h*.42+.54*t,h+.07,.14*t,.88,.72,h+.07),
               v(h*.42+1.24*t,h+.16,-.33*t,.79,.72,h+.16));
    }
    const blaadjes=mobiel?6:8;
    const kern=v(.42,1,.15,.41,1,1);
    for(let j=0;j<blaadjes;j++){
      const r=j*TAU/blaadjes;
      const rand=(hoek,len,licht)=>v(.42+len*Math.cos(hoek),
        1+.021*len+.032*Math.cos(hoek)*len+.006*Math.sin(hoek*5.),.15+len*Math.sin(hoek),licht,1,1);
      const t=.92+.085*Math.cos(13.13*j);
      const a=rand(r-.47,t*.66,.67),b=rand(r-.315,t*.96,.91),
            c=rand(r+.02,t,.95),d=rand(r+.29,t*.91,.87),e=rand(r+.49,t*.65,.75);
      B.i.push(kern,a,b,kern,b,c,kern,c,d,kern,d,e);
    }
    const top=v(.42,1.028,.15,1,.56,1);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      v(.42+.30*Math.cos(a),1.009+.009*Math.cos(a),.15+.30*Math.sin(a),.79,.56,1);
      B.i.push(top,top+1+i,top+1+(i+1)%6);
    }
    return B.geo(THREE);
  }
  function strooisel(THREE){
    const B=new Vorm();
    const p=(x,y,z,l,t)=>B.punt([x,y,z],[0,1,0],0,0,[l,t,0,1]);
    // Gekruld blad, kiezel en een korte tak op een asymmetrisch grondvlak.
    const top=p(0,.019,.02,.99,.99);
    for(const [x,y,z] of [[-.67,.03,-.12],[-.21,.12,.19],[.24,.046,.16],[.58,.11,-.07],[.13,.027,-.2],[-.28,.071,-.19]]){
      const a=p(x,y,z,z<0?.65:.88,.99);
      B.i.push(top,a,a===6?1:a+1);
    }
    const keitop=p(.6,.21,.56,1,.76);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      p(.65+.29*Math.cos(a),-.02,.55+.23*Math.sin(a),.4+.12*Math.sin(a),.76);
      B.i.push(keitop,keitop+1+i,keitop+1+(i+1)%6);
    }
    const k=p(-.35,.04,.05,.6,.54);
    p(-.29,.055,.05,.91,.54);p(-.75,.084,1.04,.8,.54);p(-.78,.054,1.06,.63,.54);
    B.i.push(k,k+1,k+2,k,k+2,k+3);
    return B.geo(THREE);
  }
  function grasVormen(THREE, mobiel) { // maten in meters (schaal 1); gras heeft hoogte 1
    const pb = plat('paardenbloem', .26, 1, 3, .03), geo = [sprieten(maakPol({ gras: 1, blad: 'gazon', n: mobiel ? 2 : 3, voet: .165, breed: .328, leun: .054, rond: 2, laag: .7, zwaai: .5, tril: 0 }, 21), mobiel ? 7 : 12, 61, { voet: .2, b: mobiel ? .013 : .0075, leun: .032 }).geo(THREE), sprieten(maakPol({ gras: 1, blad: ['lang', 'gras'], n: mobiel ? 3 : 5, voet: .2, breed: .34, leun: .14, rond: 2, laag: .65, zwaai: 1.2, tril: .3 }, 22), mobiel ? 6 : 11, 62, { voet: .2, b: mobiel ? .014 : .009, leun: .1 }).geo(THREE), plat('klaver', .34, 2, 23, .05).geo(THREE), pb.geo(THREE), plat('madelief', 1, 1, 25, 1).geo(THREE), maakPol({ blad: ['onkruid', 'lang'], n: 3, voet: .08, breed: .9, leun: .4, rond: 2 }, 26).geo(THREE), (() => { const B = new Vorm(); B.kaart([-.5, .008, 0], [1, 0, 0], [0, 0, .5], uvVak('kaal'), () => [0, 1, 0], () => [.8, 1, 0, 0]); return B.geo(THREE); })(),veldbloem(THREE,mobiel),strooisel(THREE)]; return geo; }
  // groen_gras.png (src/groen_gras.py): R = wat er groeit (0 niets, 1 gazon, 2 ruig, 3 kale grond, 4 rand van bestrating, 6 gras onder bomen), G en B = afstand tot rijbaan en stoep
  async function leesGras(adem) { try { const b = await createImageBitmap(await (await fetch('groen_gras.png')).blob(), { colorSpaceConversion: 'none' }), n = 3200, d = [0, 1, 2].map(() => new Uint8Array(n * n)), c = document.createElement('canvas'), h = 200; c.width = n; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < n; y += h) { g.drawImage(b, 0, y, n, h, 0, 0, n, h); const q = g.getImageData(0, 0, n, h).data; for (let i = 0, o = y * n; i < n * h; i++, o++) { d[0][o] = q[i * 4] === 20 ? 5 : q[i*4]===90?6:(q[i * 4] + 20) / 60; d[1][o] = q[i * 4 + 1]; d[2][o] = q[i * 4 + 2]; } await adem(); } b.close(); c.width = c.height = 0;
    const af = k => (x, y) => { const u = (x + 400) * 2 - .5, w = (2000 - y) * 2 - .5, i = Math.floor(u), j = Math.floor(w); if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return 1.5; const D = d[k], o = j * n + i; return (meng(meng(D[o], D[o + 1], u - i), meng(D[o + n], D[o + n + 1], u - i), w - j) - 128) / 40; }; // meters, negatief = erop
    return { wat: (x, y) => { const i = Math.floor((x + 400) * 2), j = Math.floor((2000 - y) * 2); return i < 0 || j < 0 || i >= n || j >= n ? 0 : d[0][j * n + i]; }, water: (x, y) => { const i = Math.floor((x + 400) * 2), j = Math.floor((2000 - y) * 2); return i >= 0 && j >= 0 && i < n && j < n && d[0][j * n + i] === 5; }, weg: af(1), stoep: af(2) }; } catch (e) { console.warn('groen_gras.png', e); return null; } }

  // =====================================================================================================================
  // 7b. Opruimen: niets door muren, op de rijbaan, in een auto of voor een voordeur. Kleine verschuivingen mogen, anders vervalt de plant.
  // =====================================================================================================================
  function maakRuimte(K, ras, autos) {
    const Q = 12, P = new Map(), T = new Map(), A = new Map(), H = new Map(), G = new Map(), sl = (i, j) => i * 5003 + j, bij = (M, x, y, w) => { const k = sl(Math.floor(x / Q), Math.floor(y / Q)); let l = M.get(k); if (!l) M.set(k, l = []); l.push(w); };
    for (const r of K.panden || []) { const f = r[8]; if (!f || !f.length) continue; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); c = Math.max(c, f[i]); b = Math.min(b, f[i + 1]); d = Math.max(d, f[i + 1]); } for (let i = Math.floor((a - 1) / Q); i <= Math.floor((c + 1) / Q); i++) for (let j = Math.floor((b - 1) / Q); j <= Math.floor((d + 1) / Q); j++) { const k = sl(i, j); let l = P.get(k); if (!l) P.set(k, l = []); l.push(f); }
      const t = r[7]; if (t && t.length === 4) bij(T, t[0] + t[2], t[1] + t[3], t); }
    for (const a of autos) bij(A, a[0], a[1], a);
    // afstand tot het dichtstbijzijnde pand (negatief = binnen) en de richting naar buiten
    const muur = (x, y) => { let best = 9, nx = 0, ny = 0, px = 0, py = 0; const l = P.get(sl(Math.floor(x / Q), Math.floor(y / Q))); if (l) for (const f of l) { let c = false, d = 81, qx = 0, qy = 0; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const ax = f[j], ay = f[j + 1], ux = f[i] - ax, uy = f[i + 1] - ay; if ((f[i + 1] > y) !== (ay > y) && x < ux * (y - ay) / uy + ax) c = !c; const t = klem(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1), 0, 1), ex = ax + ux * t - x, ey = ay + uy * t - y, e = ex * ex + ey * ey; if (e < d) { d = e; qx = ex; qy = ey; } } d = Math.sqrt(d); const w = c ? -d : d; if (w < best) { best = w; const m = d || 1; nx = (c ? qx : -qx) / m; ny = (c ? qy : -qy) / m; px = x + qx; py = y + qy; } } return [best, nx, ny, px, py]; };
    const rond = (M, x, y, f) => { const i0 = Math.floor(x / Q), j0 = Math.floor(y / Q); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const l = M.get(sl(i, j)); if (l) for (const w of l) if (f(w)) return w; } return null; };
    // staat het in het water? dan naar de dichtstbijzijnde oever binnen m meter, anders null
    const oever = (x, y, m) => { if (!ras || !ras.water || !ras.water(x, y)) return [x, y]; for (let r = .5; r <= m; r += .5) for (let k = 0; k < 12; k++) { const a = k * TAU / 12, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!ras.water(X, Y)) return [X + Math.cos(a) * .25, Y + Math.sin(a) * .25]; } return null; };
    const helling = (f, x, y) => { const a = f(x + .3, y) - f(x - .3, y), b = f(x, y + .3) - f(x, y - .3), l = Math.hypot(a, b); return l < .02 ? null : [a / l, b / l]; };
    const TD = new Map();
    return { muur, deuren: T, rond, oever, ding(x, y, r, heg) { bij(TD, x, y, [x, y, r, heg]); }, opDing: (x, y, e, heg) => rond(TD, x, y, w => (!heg || w[3]) && (w[0] - x) ** 2 + (w[1] - y) ** 2 < (w[2] + e) ** 2),
      heg(x, y, b, h) { bij(H, x, y, [x, y, b, h]); }, groot(x, y, r) { bij(G, x, y, [x, y, r]); },
      inStruik: (x, y) => rond(G, x, y, w => (w[0] - x) ** 2 + (w[1] - y) ** 2 < (w[2] * .62) ** 2),
      inHeg: (x, y, h) => rond(H, x, y, w => h < w[3] + .7 && (w[0] - x) ** 2 + (w[1] - y) ** 2 < (w[2] * .5 + .15) ** 2),
      // geeft een goede plek [x, y, straal] of null. r = straal, stam = alleen de stam hoeft vrij te staan
      plek(x, y, r, h, stam) { const vrij = stam ? .3 : Math.min(.5, r * .55), o = oever(x, y, stam ? 3 : 1.6); if (!o) return null; [x, y] = o; const x0 = x, y0 = y;
        for (let k = 0; k < 2; k++) {
          let [d, nx, ny, px, py] = muur(x, y); if (d < -1.4) return null; if (d < vrij) { x = px + nx * vrij; y = py + ny * vrij; if (muur(x, y)[0] < vrij * .5) return null; }
          if (ras) { const nodig = stam ? .25 : h < .5 ? Math.min(.3, .1 + r * .5) : Math.min(.95, r * .85), w = ras.weg(x, y); if (!stam && w < -.45) return null; if (w < nodig) { const g = w > -1.35 && helling(ras.weg, x, y); if (g) { x += g[0] * (nodig - w); y += g[1] * (nodig - w); } if (!g || ras.weg(x, y) < nodig - .3) { if (!(stam && h > 6)) return null; } }
            if (!stam && h > .5) { const s = ras.stoep(x, y); if (s < r * .6) { const g = s > -.9 && helling(ras.stoep, x, y); if (g) { const m = Math.min(.8, r * .6 - s); x += g[0] * m; y += g[1] * m; } else if (s < -.9 && h < 2.2) return null; } } } }
        if (h > .32) { const t = rond(T, x, y, t => { const f = (x - t[0]) * t[2] + (y - t[1]) * t[3], q = Math.abs((y - t[1]) * t[2] - (x - t[0]) * t[3]); return f > -.4 && f < 2.3 && q < .6 + (stam ? .25 : r * .75); }); if (t) { const q = (y - t[1]) * t[2] - (x - t[0]) * t[3], m = .62 + (stam ? .25 : r * .75), s = (q < 0 ? -1 : 1) * m - q; if (Math.abs(s) > .8) return null; x -= t[3] * s; y += t[2] * s; if (muur(x, y)[0] < .1) return null; } }
        // laatste controle na al het schuiven: een struik die nog op de rijbaan of in het water staat vervalt, een boom schuift door tot de stam vrij staat
        if (ras) { if (!stam) { if (ras.weg(x, y) < -.08 || ras.water && ras.water(x, y)) return null; } else { for (let k = 0; k < 8 && ras.weg(x, y) < .15; k++) { const g = helling(ras.weg, x, y); if (!g) break; x += g[0] * .3; y += g[1] * .3; } const w = oever(x, y, 4); if (w) [x, y] = w; if (muur(x, y)[0] < .1) return null; } }
        if (Math.hypot(x - x0, y - y0) > (stam ? 4 : 2)) return null;
        if (rond(A, x, y, a => { const c = Math.cos(a[2]), q = Math.sin(a[2]), dx = x - a[0], dy = y - a[1], e = stam ? .1 : Math.min(.35, r * .4); return Math.abs(dx * c + dy * q) < a[3] / 2 + e && Math.abs(dy * c - dx * q) < a[4] / 2 + e; }) && !(stam && h > 5)) return null;
        return [x, y]; } };
  }

  // =====================================================================================================================
  // 8. Module
  // =====================================================================================================================
  // model per plantnaam: [[maker, ...], richtingen voor het verre plaatje (0 = geen)]
  const MODELLEN = (THREE, mobiel) => { const boom = (n, k) => Array.from({ length: k }, (_, i) => [() => maakBoom(THREE, n, 101 + i * 37 + n.length * 7, mobiel), 8, SOORT[n].blad, n]), schil = (o, k, z, r = 4) => Array.from({ length: k }, (_, i) => [() => maakSchil(THREE, { ...o, ...(o.wissel ? o.wissel(i) : {}) }, z + i * 31, mobiel), r, Array.isArray(o.blad) ? o.blad[0] : o.blad]), pol = (o, k, z, r = 4) => Array.from({ length: k }, (_, i) => [() => [maakPol(o, z + i * 17).geo(THREE)], r, Array.isArray(o.blad) ? o.blad[0] : o.blad]);
    return { stek: boom('stek',2), jong: boom('jong',1), laagbreed: boom('laagbreed',1), laan: boom('laan',1), laanbreed: boom('laanbreed',1), hoog: boom('hoog',1), hoogbreed: boom('hoogbreed',1), linde: boom('linde', 3), es: boom('es', mobiel ? 1 : 2), rodebeuk: boom('rodebeuk', mobiel ? 1 : 2), zuileik: boom('zuileik', mobiel ? 1 : 2), esdoorn: boom('esdoorn', 2), bolboom: boom('bolboom', 2), kastanje: boom('kastanje', 2), plataan: boom('plataan', 2), berk: boom('berk', 2), populier: boom('populier', 2), sierboom: boom('sierboom', 3), fruitboom: boom('fruitboom', 2), bloesem: boom('bloesem', 2), leilinde: boom('leilinde', 2), jonge_lei: boom('jonge_lei',1), leifruit: boom('leifruit',1), wilg: boom('wilg', 2),
      spar: [0, 1].map(i => [() => maakSpar(THREE, 41 + i * 9, mobiel), 8, 'spar']), conifeer: schil({ blad: 'conifeer', straal: .2, prof: [.72, .95, 1, .93, .82, .56, .1], bult: .26, n: 1600, kaart: .062, op: .6, spreid: .9, kern: .9, scheut: .08, vlak: 1, zwaai: .6, tril: .2, top: 1 }, 2, 60, 8),
      struik: schil({ blad: 'grof', straal: .54, prof: [.5, .85, 1, .98, .84, .6, .2], bult: .2, n: 330, kaart: .23, op: .45, spreid: 1.1, stelen: 5, kern: .6, diep: .25, top: 1, scheut: .25, wissel: i => [{}, { blad: 'fijn', n: 380, straal: .48 }, { blad: 'hazel', n: 300, straal: .58, prof: [.4, .72, .95, 1, .95, .75, .3] }, { blad: 'laurier', kaart: .2, n: 330 }][i] }, 4, 70),
      struik_hoog: schil({ blad: 'grof', straal: .46, prof: [.55, .84, 1, .99, .88, .66, .24], bult: .24, n: 800, kaart: .125, op: .45, spreid: 1.15, stelen: 6, kern: .6, diep: .22, top: 1, scheut: .3, wissel: i => [{}, { blad: 'fijn', n: 860, straal: .42, scheut: .45 }, { blad: 'hazel', n: 780, straal: .5, prof: [.42, .72, .95, 1, .96, .78, .34], bult: .3 }, { blad: 'laurier', n: 820, kaart: .115, straal: .47 }, { blad: 'esdoorn', n: 700, straal: .46, kaart: .13 }, { blad: 'taxus', n: 1300, kaart: .1, straal: .4, scheut: .06, kern: .68, vlak: 1, spreid: 1.2, prof: [.7, .92, 1, .97, .84, .6, .2] }][i] }, 6, 170),
      struik_bloei: schil({ blad: ['fijn', 'bloeitak', 'bloeitak'], straal: .52, prof: [.45, .8, 1, 1, .9, .68, .28], bult: .22, n: 560, kaart: .16, op: .5, spreid: 1.1, stelen: 5, kern: .6, diep: .2, top: 1, scheut: .35, wissel: i => [{}, { blad: 'laurier', bloemen: 80, bloem: 'pluis', bm: .11, n: 520, kaart: .15 }, { blad: 'hazel', bloemen: 60, bloem: 'kaars', bm: .15, n: 560, straal: .48 }][i] }, 3, 80),
      hortensia: schil({ blad: 'hortblad', straal: .62, prof: [.75, .95, 1, .95, .8, .6, .3], bult: .12, n: 170, kaart: .3, op: .45, stelen: 4, kern: .64, bloemen: 9, bloem: 'hortbloem', bm: .22, top: 1 }, 1, 90), rozenstruik: schil({ blad: 'roos', straal: .5, prof: [.45, .75, .95, 1, .9, .7, .35], bult: .22, n: 190, kaart: .27, op: .55, stelen: 6, kern: .5, diep: .3, top: 1, scheut: .3 }, 1, 91), buxus: schil({ blad: 'buxus', straal: .5, prof: [.42, .8, .97, 1, .97, .8, .42, .05], n: 620, kaart: .12, op: .25, spreid: .7, kern: .93, vlak: 1, zwaai: .1, tril: .15 }, 1, 92),
      lavendel: pol({ blad: 'lavendel', n: 13, voet: .32, breed: .95, leun: .42, rond: 2, buig: 1, zwaai: 1.4 }, 1, 93), siergras: pol({ blad: 'siergras', n: 12, voet: .1, breed: 1.05, leun: .26, rond: 2, buig: 1, zwaai: 2.2 }, 1, 94), riet: pol({ blad: 'riet', n: 13, voet: .24, breed: .34, leun: .12, rond: 2, laag: .7, zwaai: 1.8 }, 1, 95),
      vasteA: pol({ blad: 'vasteA', n: 9, voet: .34, breed: 1.05, leun: .2, rond: 2, buig: 1 }, 1, 96), vasteB: pol({ blad: 'vasteB', n: 9, voet: .1, breed: 1.2, leun: .4, rond: 2, buig: 1 }, 1, 97), vasteC: pol({ blad: 'vasteC', n: 9, voet: .26, breed: .85, leun: .14, rond: 2, zwaai: 1.3 }, 1, 98), graspol: pol({ blad: 'lang', n: 10, voet: .3, breed: .9, leun: .3, rond: 2, buig: 1, zwaai: 1.6 }, 1, 99, 0), onkruid: pol({ blad: ['onkruid', 'onkruid', 'lang'], n: 6, voet: .16, breed: 1, leun: .3, rond: 2 }, 1, 100, 0),
      bodembedekker: [[() => { const R = maakR(7), B = new Vorm(), uv = uvVak('bodem'); for (let i = 0; i < 15; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 1.9, h = .35 + .5 * (1 - r / 2.2) * R(), q = R() * TAU, m = .85 + .5 * R(), U = [Math.cos(q) * m, (R() - .35) * .55, Math.sin(q) * m], S = [-Math.sin(q) * m * .5, (R() - .5) * .3, Math.cos(q) * m * .5]; B.kaart([Math.cos(a) * r - U[0] / 2, h - U[1] / 2, Math.sin(a) * r - U[2] / 2], U, S, uv, w => nrm([w[0] * .25, 1, w[2] * .25]), () => [.62 + .38 * R(), 1, .1, .3]); } return [B.geo(THREE)]; }, 4, 'bodem']],
      klimplant: [[() => [0, 1].map(trap => { const R = maakR(17), B = new Vorm(), uv = uvVak('klimop'), n = trap ? 34 : mobiel ? 90 : 150; for (let i = 0; i < n; i++) { const y = R(), b = .42 * (.62 + .38 * Math.sin(y * 7 + 1)) * (1 - .45 * y * y), x = (R() * 2 - 1) * b, m = (trap ? .3 : .17) * (.7 + .6 * R()), a = (R() - .5) * 2.6 + x * 1.5, U = nrm([Math.sin(a), Math.cos(a), .12 + R() * .3]), S = nrm(kruis(U, nrm([(R() - .5) * .7, (R() - .5) * .7, 1]))); B.kaart([x - U[0] * m * .5, Math.max(0, y * .95 - U[1] * m * .5), .015 + .035 * R()], [U[0] * m, U[1] * m, U[2] * m * .5], [S[0] * m * .5, S[1] * m * .5, S[2] * m * .25], uv, w => nrm([(w[0] - x) * 2, .3 + (w[1] - y) * 2, 1]), (w, t) => [.45 + .5 * R(), 1, .05, .5 * t]); } return B.geo(THREE); }), 0, 'klimop']],
      plantenbak: [[() => { const B = new Vorm(), [a, b, c, d] = uvVak('pot'), m = (a + c) / 2, h = (b + d) / 2, e = .012; B.doos(-.85, 0, -.36, .85, .62, .36, [m + e, h + e, c - e, d - e], [.95, 0, 0, 0]); B.doos(-.79, .6, -.3, .79, .625, .3, [m + e, b - e, c - e, h - e], [.6, 0, 0, 0]); for (let i = 0; i < 5; i++) { const P = maakPol({ blad: ['vasteA', 'vasteC', 'bodem'], n: 5, voet: .1, breed: .5, leun: .12, rond: 2, laag: .5 }, 300 + i, new Vorm(), .6); const x = -.64 + i * .32; for (let k = 0; k < P.p.length; k += 3) P.p[k] += x; const k0 = B.k; B.p.push(...P.p); B.n.push(...P.n); B.u.push(...P.u); B.e.push(...P.e); for (const q of P.i) B.i.push(q + k0); B.k += P.k; } return [B.geo(THREE)]; }, 4, 'vasteA']],
      palm_pot: [[() => { const B = new Vorm(), [a, b, c, d] = uvVak('pot'), m = (a + c) / 2, h = (b + d) / 2, e = .012, R = maakR(5); B.buis([[0, 0, 0], [0, .02, 0], [0, .24, 0], [0, .26, 0], [0, .24, 0]], [.1, .11, .15, .155, .13], 12, [a + e, h + e, m - e, d - e], () => [.95, 0, 0, 0], .3); B.buis([[0, .2, 0], [.01, .34, 0], [0, .46, .01]], [.022, .024, .018], 6, uvVak('schors'), p => [.7, 0, p[1] * .3, 0]); const uv = uvVak('palm'); for (let i = 0; i < 20; i++) { const q = i * 2.4, el = .95 - i * .075, l = .44 * (.85 + .3 * R()), U = nrm([Math.cos(q) * Math.cos(el), Math.sin(el), Math.sin(q) * Math.cos(el)]), S = nrm(kruis(U, [0, 1, 0])); const p0 = [0, .46, 0], p1 = [U[0] * l * .55, .46 + U[1] * l * .55, U[2] * l * .55], U2 = nrm([U[0], U[1] - .7, U[2]]); const um = (uv[1] + uv[3]) / 2; B.kaart(p0, [p1[0], p1[1] - .46, p1[2]], [S[0] * l * .3, S[1] * l * .3, S[2] * l * .3], [uv[0], uv[1], uv[2], um], w => nrm([w[0], .8, w[2]]), (w, t) => [.6 + .4 * t, 1, .6, t * .4]); B.kaart(p1, [U2[0] * l * .5, U2[1] * l * .5, U2[2] * l * .5], [S[0] * l * .3, S[1] * l * .3, S[2] * l * .3], [uv[0], um, uv[2], uv[3]], w => nrm([w[0], .8, w[2]]), () => [1, 1, .8, .5]); } return [B.geo(THREE)]; }, 4, 'palm']] }; };

  const HOOG = { boom_groot: 13, boom_straat: 9, boom_klein: 5.5, boom_bloesem: 5, spar: 9, knotwilg: 5, populier: 18, leiboom: 4, conifeer: 3.5, struik: 1.4, struik_bloei: 1.5, hortensia: 1.1, rozenstruik: 1, buxus: .6, lavendel: .5, siergras: 1.2, vaste_plant: .6, bodembedekker: .22, klimplant: 2.4, palm_pot: 1.5, plantenbak: .75, riet: 2, onkruid: .22, graspol: .4 };
  const BLOEI = { hortensia: ['#8ea6e6', '#e59dbc', '#f4efe6', '#b98fd6', '#d2608f', '#cfe0c8'], rozenstruik: ['#b8354a', '#dca8b4', '#e6e0d4', '#cfae6a', '#bd6250'], struik_bloei: ['#f4f1ea', '#b9a0d6', '#f4f1ea', '#dd93b4', '#f6eef0', '#c25f86', '#efe29a'], lavendel: ['#8a80b8', '#9a92bf', '#a5a893'], vaste_plant: ['#7276d2', '#d983b4', '#f2eff0', '#8450bc', '#e0b03a', '#d2567e'], plantenbak: ['#d94a62', '#f0eef0', '#8a5bc8', '#ef9a4a'], bloesem: ['#f7dde6', '#f1bccf', '#fbf5f3'], kastanje: ['#fbf4e2', '#fdf8ea', '#f8f0d8'] };

  if (typeof MODS === 'undefined') {
    // De soorten, volgorde en zaden zijn hier dezelfde als in het spel.
    self.GROENVORMEN = mobiel => {
      const lijst = MODELLEN(null, mobiel), uit = {};
      for (const n in lijst) uit[n] = lijst[n].map(([maak, richt, blad]) => [maak(), richt, blad]);
      return uit;
    };
  }
  let vormTaak = null;
  // De atlas hangt alleen van de resolutie af. Terwijl de ondergrond en
  // de huizen worden gebouwd, tekent een vrije werker alvast het groen.
  let atlasTaak = null;
  const tekenAtlas = (werker, maat) => werker(TEKENWERK, maat, 8).catch(e => {
    console.warn('groen: tekenen in de hoofdlus', e);
    return null;
  });
  const bijGrond = (werker, mobiel) => {
    if (!werker || !self.Worker || !self.OffscreenCanvas) return;
    const maat = mobiel ? 512 : 1024;
    atlasTaak = { maat, klaar: tekenAtlas(werker, maat) };
    if (werker.uit) {
      vormTaak = { maat, klaar: werker.uit('mod_groen.js', 'GROENVORMEN', mobiel).catch(e => {
        console.warn('groen: modellen in de hoofdlus', e);
        return null;
      }) };
    }
  };
  if (typeof MODS !== 'undefined') MODS.push({ naam: 'groen', bijGrond, data: ['groen_echt.json', 'planten_tuin.json', 'planten_straat.json', 'planten_polder.json', 'leven.json', 'tuin.json', 'straat.json', 'kronen.json'], async bouw(K, [DE, DT, DS, DP, DL, TU, ST, KR]) {
    const { THREE, scene, mobiel, adem, hoogte, wx, wz } = K, U = maakU(THREE, mobiel); if (K.wind) U.gWind = K.wind; else K.wind = U.gWind; // gedeelde wind: vec4(tijd, kracht, richting x, richting z)
    let t0 = performance.now(); const pauze = async () => { if (performance.now() - t0 > 5) { await adem(); t0 = performance.now(); } };
    // ---------- texturen
    const HT = mobiel ? 512 : 1024;
    const werk = atlasTaak?.maat === HT ? atlasTaak.klaar : K.werker ? tekenAtlas(K.werker, HT) : null;
    atlasTaak = null;
    const teken = await werk || TEKENWERK(HT, 8);
    const { mips, wand: wandD } = teken; await adem(); if (mobiel) mips.uit.shift(); const map = new THREE.DataTexture(mips.uit[0].data, mips.uit[0].width, mips.uit[0].height, THREE.RGBAFormat); map.mipmaps = mips.uit; map.colorSpace = THREE.SRGBColorSpace; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = mobiel ? 2 : 4; map.needsUpdate = true;
    const nerf=new THREE.DataTexture(teken.nerf,1024,1792,THREE.RGFormat);
    nerf.generateMipmaps=true;nerf.minFilter=THREE.LinearMipmapLinearFilter;nerf.magFilter=THREE.LinearFilter;
    nerf.needsUpdate=true;U.gNerf={value:nerf};
    const wandF = HEGSOORT.map((n, l) => { let r = 0, g = 0, b = 0; for (let i = l * HT * HT * 4, e = i + HT * HT * 4; i < e; i += 52) { r += wandD[i] ** 2; g += wandD[i + 1] ** 2; b += wandD[i + 2] ** 2; } const k = Math.ceil(HT * HT / 13), q = mips.gem[n]; return new THREE.Vector3(q[0] ** 2 / (r / k), q[1] ** 2 / (g / k), q[2] ** 2 / (b / k)).multiplyScalar(.8); }); await adem();
    const wand = new THREE.DataArrayTexture(wandD, HT, HT, HEGSOORT.length); wand.format = THREE.RGBAFormat; wand.colorSpace = THREE.SRGBColorSpace; wand.wrapS = wand.wrapT = THREE.RepeatWrapping; wand.minFilter = THREE.LinearMipmapLinearFilter; wand.magFilter = THREE.LinearFilter; wand.generateMipmaps = true; wand.anisotropy = mobiel ? 2 : 4; wand.needsUpdate = true; await adem(); t0 = performance.now();
    // ---------- modellen
    const voorafGemaakt = vormTaak?.maat === HT && await vormTaak.klaar;
    vormTaak = null;
    const lijst = voorafGemaakt || MODELLEN(THREE, mobiel), MOD = [], NR = {};
    let vakN = 0;
    for (const n in lijst) {
      NR[n] = [];
      for (const [bron, richt, blad] of lijst[n]) {
        const geos = voorafGemaakt ? bron.map(v => leesVorm(THREE, v)) : bron(), g = geos[0];
        NR[n].push(MOD.length);
        MOD.push({ naam: n, schaduwgrens: bladGrens[n] || 4445, geos, straal: g.straal, basis: vakN, n: richt, blad, geo: g });
        vakN += richt;
        await pauze();
      }
    }
    const Uv = { ...U, gOog: { value: new THREE.Vector3() } }, voor = K.rijZicht || { x: 0, z: 0, v: 0 }; // gras en bladhuid rekenen vanaf een punt dat bij snelheid voor je uit ligt
    const mat = [0, 1, 2].map(t => maakBladMat(THREE, U, map, t)); mat[3] = maakBladMat(THREE, Uv, map, 3);
    const Uk = { ...U, gL1: { value: mobiel ? new THREE.Vector3(6, 130, 130) : new THREE.Vector3(10, 220, 220) } }, matKlim = [0, 1].map(t => maakBladMat(THREE, Uk, map, t)); // klimop is plat tegen een muur: geen draaiend plaatje, wel het grove model tot ver
    // ---------- planten verzamelen
    const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, lum = c => c[0] * .3 + c[1] * .6 + c[2] * .1, gem = {}; for (const n in mips.gem) gem[n] = mips.gem[n].map(v => (v / 255) ** 2);
    // tint = gemeten kleur t.o.v. de middelste kleur van alle gemeten planten: de luchtfoto is door nevel te grijsblauw, maar de verschillen kloppen
    const MED = lin('#506451'), LM = lum(MED), tint = (blad, hex, a, b) => { let r = [1, 1, 1]; if (hex) { const m = lin(hex), lm = lum(m) || .01, h = klem(lm / LM, .4, 2.3) ** .42; const rood = klem((m[0] / m[1] - .95) * 6, 0, 1); r = m.map((v, i) => klem((v / lm) / (MED[i] / LM), .6, 1.75) ** (.5 + .6 * rood) * h); } const f = .72 + a * .46, w = (b - .5) * .36, q = (b * 7.3 + a * 3.1) % 1, k = q < .14 ? [1.24, 1.07, .74] : q < .25 ? [.86, .95, 1.14] : q < .33 ? [1.16, .9, .8] : q < .45 ? [.72, .76, .78] : q < .51 ? [1.14, 1.13, 1.22] : [1, 1, 1]; return [r[0] * f * (1 + w) * k[0], r[1] * f * k[1], r[2] * f * (1 - w * 1.4) * k[2]]; }; // k: per plant ook olijfgeel, blauwgroen of bruinig
    let N = 0, D = new Float32Array(4096 * PS); const plant = (x, y, z, br, h, hoek, m, bk, bl) => { if (N * PS + PS > D.length) { const q = new Float32Array(D.length * 2); q.set(D); D = q; } D.set([wx(x), z, wz(y), br, h, Math.cos(hoek), Math.sin(hoek), m, bk[0], bk[1], bk[2], bl[0], bl[1], bl[2]], N++ * PS); };
    const WITTE = [1, 1, 1], bloeiK = {}; for (const n in BLOEI) bloeiK[n] = BLOEI[n].map(h => lin(h).map(v => v * .72)); const stammen = [], tuindak = [];
    const kies = (n, k) => { const l = NR[n]; return l[(k * l.length) | 0]; };
    // blad van nazomer: linde en zuileik donker, es en wilg grijzig, berk geler, kastanje al bruinig
    const SOORTGROEN = { bolboom:[.694,.76,.9], linde: [.86, .92, .88], es: [1.08, 1.08, 1.16], berk: [1.16, 1.12, .84], zuileik: [.82, .86, .82], plataan: [1.14, 1.06, .84], kastanje: [1.14, .93, .74], populier: [.9, .97, .98], wilg: [1.04, 1.07, 1.24], fruitboom: [1.06, 1.02, .9] };
    // welke boomsoort? in één straat staan meestal dezelfde bomen, dus het toeval hangt aan het kaartblok
    // BEKEND: afgelezen van vrije foto's (Wikimedia Commons / RCE, data/fotos): [x0, y0, x1, y1, laagste hoogte, soort]
    const BEKEND = [[284, 1108, 336, 1178, 9, 'kastanje'], [300, 1130, 330, 1150, 4, 'esdoorn'], [494, 976, 538, 1002, 7, 'berk']];
    // Alleen modellen en geometrie worden gedeeld. Voor elke meetplek
    // controleren we de positie, hoogte en kroonstraal opnieuw.
    const kroonIndex=new Map((KR||[]).map(r=>[r[0]*1000000+r[1],r]));
    const kronen={metingen:kroonIndex.size,gekozen:0,perModel:{},foto:0};
    // De uiteinden van de bladtrossen komen boven of onder de theoretische
    // takhoogte uit. Meet daarom de geometrie die deze pc/telefoon werkelijk
    // opbouwt. Histogrammen zijn goedkoper dan alle hoekpunten sorteren.
    const profiel=md=>{
      if(md.kroon)return md.kroon;
      const g=md.geo, p=g.getAttribute('position'), e=g.getAttribute('eig');
      const Y=new Uint32Array(512), R=new Uint32Array(512);
      let n=0;
      for(let j=0;j<p.count;j+=2){
        if(e.getY(j)<.52)continue;
        const x=p.getX(j),z=p.getZ(j);
        Y[Math.max(0,Math.min(511,Math.round(p.getY(j)*480)))]++;
        R[Math.min(511,Math.round(Math.sqrt(x*x+z*z)*480))]++;n++;
      }
      const grens=(a,k)=>{let b=0;for(let i=0;i<a.length;i++){b+=a[i];if(b>=k*n)return i/480}return .33};
      return md.kroon={onder:grens(Y,.045),straal:grens(R,.95)};
    };
    const kroonNamen=['jong','laagbreed','laan','laanbreed','hoog','hoogbreed'];
    const meetKroon=(soort,x,y,h,r,oud,f)=>{
      if(!(soort==='boom_groot'||soort==='boom_straat'||soort==='boom_klein')||h<3.73||!r)return null;
      const X=Math.round(x*100),Y=Math.round(y*100),a=kroonIndex.get(X*1000000+Y);
      if(X===44649&&Y===126674&&Math.abs(h-8.34)<.05){
        kronen.foto++;
        return {naam:'jong',b:h*.843};
      }
      if(!a||Math.abs(a[2]-h*100)>1.5||Math.abs(a[3]-r*100)>1.5)return null;
      if(BEKEND.some(q=>x>q[0]&&x<q[2]&&y>q[1]&&y<q[3]&&h>q[4]))return null;
      let beste=null,verlies=Infinity;
      const toets=naam=>{
        const m=profiel(MOD[kies(naam,f)]),b=klem(r/m.straal,.72*h,1.45*h);
        const verschil=Math.abs(m.onder-a[4]*.01)+.72*Math.abs(b*m.straal-r)/h+.041*Math.abs(1-b/h)+(naam===oud?-.024:0);
        if(verschil<verlies){beste={naam,b};verlies=verschil}
      };
      toets(oud);
      for(const naam of kroonNamen)toets(naam);
      kronen.gekozen++;kronen.perModel[beste.naam]=(kronen.perModel[beste.naam]||0)+1;
      return beste;
    };
    const boomsoort = (s, x, y, h, st) => { for (const q of BEKEND) if (x > q[0] && x < q[2] && y > q[1] && y < q[3] && h > q[4]) return q[5]; const b = hek(Math.floor(x / 80), Math.floor(y / 80), 3), e = hek(x, y, 4), v = b * .75 + e * .25, sl = st ? st / h : .3; switch (s) {
      case 'boom_groot': return sl < .22 ? (e < .55 ? 'populier' : 'zuileik') : e > .92 ? 'rodebeuk' : v < .2 ? 'kastanje' : v < .36 ? 'plataan' : v < .52 ? 'esdoorn' : v < .74 ? 'linde' : 'es';
      case 'boom_straat': return sl < .2 ? (e < .45 ? 'berk' : e < .8 ? 'zuileik' : 'populier') : e > .96 ? 'rodebeuk' : v < .27 ? 'linde' : v < .47 ? 'esdoorn' : v < .56 ? 'plataan' : v < .68 ? 'es' : v < .8 ? 'berk' : v < .87 ? 'zuileik' : 'sierboom';
      case 'boom_steun':return 'stek'; case 'boom_rodebeuk':return 'rodebeuk'; case 'boom_berk':return 'berk';
      case 'boom_klein': return h < 3.2 ? (e < .5 ? 'bolboom' : 'fruitboom') : sl < .2 ? (e < .65 ? 'berk' : 'zuileik') : sl > .27 && e < .2 ? 'bolboom' : e < .52 ? 'sierboom' : e < .66 ? 'esdoorn' : e < .76 ? 'berk' : e < .9 ? 'fruitboom' : 'bloesem';
      case 'boom_bloesem': return 'bloesem'; case 'spar': return 'spar'; case 'knotwilg': return 'wilg'; case 'populier': return 'populier'; case 'leiboom': return 'leilinde'; case 'conifeer': return 'conifeer'; } return SOORT[s] ? s : null; };
    const ras = K.grasProef ? { wat: K.grasProef, weg: () => 1.5, stoep: () => 1.5 } : await leesGras(adem), autos = [];
    { const d = (DL || []).find(d => d.naam === 'auto'); if (d) { const { b, a } = K.rij(d); for (let i = 0; i < a.length; i += b) autos.push([a[i] / 100, a[i + 1] / 100, a[i + 3] / 1000, a[i + 7] / 100, a[i + 8] / 100]); } }
    const ruim = maakRuimte(K, ras, autos), weg = { muur: 0, dubbel: 0, perken: 0, ding: 0 };
    // toestellen en tuinspullen: een struik of heg die daar gemeten is, is het toestel zelf (de laser ziet het verschil niet). [maat in m, ook heggen openknippen]
    { const lees = (l, namen, W) => { const d = (l || []).find(d => d.naam === 'ding'); if (!d || !namen) return; const { b, a } = K.rij(d); for (let i = 0; i < a.length; i += b) { const w = W(namen[a[i]], a, i); if (w) ruim.ding(a[i + 1] / 100, a[i + 2] / 100, w[0], w[1]); } };
      const GROOT = new Set(['trampoline', 'trampoline4', 'glijbaan', 'schommel', 'houtstapel', 'zwembad', 'boot', 'tuinset', 'lounge', 'picknick', 'rondetafel']), KLEIN = new Set(['kliko', 'droogmolen', 'droogmolenwas', 'regenton', 'brievenbus']);
      lees(TU, TU && TU[0] && TU[0].soorten, (n, a, i) => GROOT.has(n) ? [Math.max(a[i + 5], a[i + 6], 80) / 200, 1] : KLEIN.has(n) ? [.4, 0] : null);
      const SPEEL = /^(glij|wip|draai|iglo|rek1|tafeltennis|duikel|schommel|klim|hangladder|tbar|speelhuis|doel|ondergronds|infobord|dugout)/; lees(ST, ((ST || []).find(d => d.naam === 'rest') || {}).ding, n => SPEEL.test(n || '') ? [.9, 1] : null); 
      for (const l of ((ST || []).find(d => d.naam === 'rest') || {}).lijn || []) if (l[0] === 'scherm') for (let i = 0, p = l[2]; i + 5 < p.length; i += 3) for (let j = 0, n = Math.ceil(Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1]) / .4); j <= n; j++) ruim.heg(meng(p[i], p[i + 3], j / n), meng(p[i + 1], p[i + 4], j / n), .7, 1.3); } // geen struiken door het geluidsscherm
    // muren en schuttingen uit de tuindata: een struik schuift hooguit 35 cm opzij en wordt hooguit een vijfde smaller, zodat er geen takken door de planken steken
    const HK = new Map(); { const d = (TU || []).find(d => d.naam === 'hek'); if (d) { const { b, a } = K.rij(d); for (let i = 0; i < a.length; i += b) { if (a[i] === 10 || a[i] === 11 || a[i + 7] < 40) continue; const w = [a[i + 1] / 100, a[i + 2] / 100, a[i + 4] / 100, a[i + 5] / 100], n = Math.max(1, Math.ceil(Math.hypot(w[2] - w[0], w[3] - w[1]))), al = new Set(); for (let j = 0; j <= n; j++) for (const dx of [-1.6, 1.6]) for (const dy of [-1.6, 1.6]) al.add(Math.floor((meng(w[0], w[2], j / n) + dx) / 4) * 5003 + Math.floor((meng(w[1], w[3], j / n) + dy) / 4)); for (const k of al) { const l = HK.get(k); l ? l.push(w) : HK.set(k, [w]); } } } }
    const naarHek = (x, y) => { let best = 4, bx = 0, by = 0; for (const [x0, y0, x1, y1] of HK.get(Math.floor(x / 4) * 5003 + Math.floor(y / 4)) || []) { const ux = x1 - x0, uy = y1 - y0, t = klem(((x - x0) * ux + (y - y0) * uy) / (ux * ux + uy * uy || 1), 0, 1), dx = x - x0 - ux * t, dy = y - y0 - uy * t, d = Math.hypot(dx, dy); if (d < best) { best = d; bx = dx / (d || 1); by = dy / (d || 1); } } return [best, bx, by]; };
    const eigen = (x, y) => K.eigen && K.eigen(x, y); // nagemeten perceel: module perceel tekent daar zelf
    // Neem de richting van de rij zelf. Op hoeken of bij erkers hoeft
    // de dichtstbijzijnde gevel niet evenwijdig aan het leiraam te lopen.
    const leiRij = (DE||[]).filter(r=>r[0]==='boom' && (r[6]==='leiboom'||r[6]==='jonge_lei'||r[6]==='leifruit'));
    const leirichting = (x,y,h,r) => {
      let kort=Infinity, dx=0, dy=0;
      for(const q of leiRij){
        const a=q[1]-x,b=q[2]-y,d=Math.hypot(a,b);
        if(d<.58 || d>Math.min(5.6,(q[5]||1.3)+(r||1.3)+1.15) || Math.abs(q[4]-h)>Math.max(.92,h*.26))continue;
        if(d<kort){kort=d;dx=a;dy=b;}
      }
      if(!Number.isFinite(kort))return langsMuur(x,y);
      let vx=dx,vy=dy;
      for(const q of leiRij){
        const a=q[1]-x,b=q[2]-y,d=Math.hypot(a,b);
        if(d<.58 || d>kort*1.53 || Math.abs(q[4]-h)>Math.max(.92,h*.26))continue;
        if(a*dx+b*dy<-.95*kort*d){vx-=a;vy-=b;break;}
      }
      return Math.atan2(vy,vx);
    };
    const zet = (s, x, y, z, h, st, hoekg, t, hex) => { if (eigen(x, y)) return; // s = soort uit de plantenlijst, h = hoogte, st = gemeten straal (of 0)
      const e = hek(x, y, 1), f = hek(x, y, 2); if (!(h > 0)) h = (HOOG[s] || 1) * (.85 + .3 * e); if (s.startsWith('boom') && h < 1.6) h = HOOG[s] * (.7 + .5 * e); // 1 = nog zonder echte hoogte
      let hoek = hoekg === undefined || hoekg === null ? e * TAU : hoekg * Math.PI / 180, n = boomsoort(s, x, y, h, st), bl = WITTE; const stam = !!n && n !== 'conifeer' && n !== 'spar';
      const eigenSoort=n, kroon=stam?meetKroon(s,x,y,h,st,n,f):null;if(kroon)n=kroon.naam;
      if (!n) { if (s === 'vaste_plant') n = ['vasteA', 'vasteC', 'vasteB', 'vasteA'][(f * 4) | 0]; else if (s === 'struik') n = h < 1.15 ? 'struik' : 'struik_hoog'; else n = NR[s] ? s : 'struik'; }
      const m = kies(n, f), md = MOD[m]; let br = kroon ? kroon.b : st ? klem(st / (md.straal * .86), h * (stam ? .72 : .6), h * (stam ? 1.45 : 1.7)) : h * (.9 + .22 * f); if (n === 'klimplant') br = klem(h, 1.2, 3); if (n === 'plantenbak') br = h * 1.1;
      const gr = z === null || z === undefined ? null : hoogte(x, y), pot = !stam && gr !== null && z > gr + .18; // staat in een pot of bak van module tuin: precies daar laten
      if (!stam && !pot && h > .45 && s !== 'klimplant' && s !== 'plantenbak') { const R = md.straal * br * .93, [d, ux, uy] = naarHek(x, y); if (d < R && d > .02) { const m = Math.min(.35, R - d), q = naarHek(x + ux * m, y + uy * m)[0]; let e = d; if (q > d + .02) { x += ux * m; y += uy * m; z = null; e = q; } if (e < R) br *= Math.max(.8, e / R); weg.hek = (weg.hek || 0) + 1; } }
      if (s !== 'klimplant' && s !== 'plantenbak' && !pot) { const r = st || md.straal * br; if (!stam && ruim.opDing(x, y, Math.min(.35, r * .4))) { weg.ding++; return; } const q = ruim.plek(x, y, r, h, stam); if (!q) { weg.muur++; return; } if (!stam && ruim.inHeg(q[0], q[1], h) || h < .8 && ruim.inStruik(q[0], q[1])) { weg.dubbel++; return; } if (Math.hypot(q[0] - x, q[1] - y) > .05) { [x, y] = q; z = null; } if (!stam && h > .8) ruim.groot(x, y, r); }
      const zg = z === null || z === undefined ? hoogte(x, y) : z; z = zg === null ? 0 : zg;
      if (n==='stek') hoek=Math.atan2(.973234,.229815);
      if (stam) { if ((n==='leilinde'||n==='jonge_lei'||n==='leifruit') && (hoekg === undefined || hoekg === null)) hoek = leirichting(x,y,h,st); if((n==='leilinde'||n==='jonge_lei'||n==='leifruit') && st)br=klem(st/.38,.59*h,1.56*h); stammen.push(x, y, Math.max(.12, h * SOORT_DIK(eigenSoort))); }
      if (s === 'klimplant') hoek += Math.PI / 2;
      const kb = bloeiK[n] || bloeiK[s]; if (kb) bl = kb[((t !== undefined && t !== null ? t * .999 : hek(x, y, 6)) * kb.length) | 0]; let tk = tint(md.blad, hex, hek(x, y, 7), t === undefined || t === null ? hek(x, y, 8) : t); if (SOORTGROEN[eigenSoort]) tk = tk.map((v, i) => v * SOORTGROEN[eigenSoort][i]); if (eigenSoort === 'rodebeuk') { const q = .8 + .4 * hek(x, y, 7); tk = [1.08 * q, .25 * q, 1.1 * q]; } plant(x, y, z - .02, br, h, hoek, m, tk, bl); };
    // brede struiken zijn in het echt groepen: een paar struiken naast elkaar in plaats van een platgedrukte
    const struik = (x, y, z, h, st, kl) => { const e = hek(x, y, 5), s = h < 2.6 && e > .9 ? 'struik_bloei' : 'struik'; if (st < h * .72 || st < .5) { if (st < h * .3 && h > 1.7 && e < .45) return zet('conifeer', x, y, z, h, st, null, null, kl); return zet(s, x, y, z, h, st, null, null, kl); }
      const n = Math.min(6, Math.round(1.5 + st / Math.max(.6, h * .6))), a0 = e * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, q = st * (n > 4 && i === 0 ? 0 : .5) * (.85 + .3 * hek(x + i, y, 7)); zet(i && hek(x, y + i, 8) < .12 ? 'struik_bloei' : s, x + Math.cos(a) * q, y + Math.sin(a) * q, null, h * (.74 + .28 * hek(x, y + i, 9)), st * .56, null, null, kl); } };
    const SOORT_DIK = n => (SOORT[n] ? SOORT[n].dik : .015) * 1.1, langsMuur = (x, y) => { let b = 900, h = 0; for (const p of K.panden || []) { if (Math.abs(p[0] - x) > 40 || Math.abs(p[1] - y) > 40) continue; const f = p[8]; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length, ux = f[j] - f[i], uy = f[j + 1] - f[i + 1], l = ux * ux + uy * uy; if (l < 4) continue; const q = klem(((x - f[i]) * ux + (y - f[i + 1]) * uy) / l, 0, 1), d = (x - f[i] - ux * q) ** 2 + (y - f[i + 1] - uy * q) ** 2; if (d < b) { b = d; h = Math.atan2(uy, ux); } } } return h; };
    const heggen = [], perken = [];
    // gemeten 'heg' die laag is en veel breder dan hoog (rond de 200 stuks): dat is een beplant perk. Omtrek, hoogte en kleur blijven gemeten; de soorten zijn gekozen
    const PERK = [['struik', 'hortensia'], ['struik', 'lavendel', 'rozenstruik'], ['struik', 'struik_bloei'], ['struik', 'vaste_plant', 'siergras'], ['struik', 'buxus'], ['struik', 'rozenstruik'], ['struik', 'vaste_plant']];
    const vulPerk = ([, p, b, h], kl) => { const S = h > .95 ? [['struik', 'hortensia'], ['struik', 'struik_bloei'], ['struik', 'rozenstruik'], ['struik']][(hek(p[0], p[1], 3) * 4) | 0] : PERK[(hek(p[0], p[1], 3) * PERK.length) | 0], st = klem(h * .85, .34, 1), hb = b / 2 - .12; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
      for (let y = y0 - hb, k = 0; y <= y1 + hb; y += st * .87, k++) for (let x = x0 - hb + (k & 1) * st * .5; x <= x1 + hb; x += st) { const X = x + (hek(x, y, 1) - .5) * st * .45, Y = y + (hek(x, y, 2) - .5) * st * .45; let d = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const ux = p[i + 2] - p[i], uy = p[i + 3] - p[i + 1], t = klem(((X - p[i]) * ux + (Y - p[i + 1]) * uy) / (ux * ux + uy * uy || 1), 0, 1); d = Math.min(d, Math.hypot(X - p[i] - ux * t, Y - p[i + 1] - uy * t)); } if (d > hb) continue;
        const groep = hek(Math.floor(X / 1.6), Math.floor(Y / 1.6), 4) * .7 + hek(x, y, 5) * .3, n = groep < .5 ? S[0] : S[1 + (((groep - .5) * 2 * (S.length - 1)) | 0)] || S[0], q = (d > hb - st * .6 ? .72 : .95) + .25 * hek(x, y, 6); zet(n, X, Y, null, h * q, n === 'struik' ? st * .62 * q : 0, null, null, n === 'struik' ? kl : null); } };
    // Langer dan vijf keer zijn breedte is een geschoren haag, geen perk; tenzij hij lager is dan 40 cm, alle kanten op kronkelt of volgens het grasmasker midden op een gazon ligt (55 stuks nagekeken op de luchtfoto)
    // LEEG: volgens de luchtfoto's van 2025 en 2026 staat er niets (gemaaid gras of kale oever; de laser is ouder). STROOK: wel begroeiing, maar een border of ruige strook en geen haag
    const LEEG = [[743, 523], [96, 1552], [-340, 1573], [110, 1460], [321, 960], [664, 1071], [155, 1438]], STROOK = [[875, 1489], [825, 666], [505, 995], [1155, 1208]];
    const bij = (L, p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return L.some(q => Math.hypot(q[0] - (x0 + x1) / 2, q[1] - (y0 + y1) / 2) < 1.6); };
    // De lage haag van de kazerne is één geknipt vlak. Verdeel het volgens
    // de buitencontour op de luchtfoto in aansluitende banen, zodat ook de
    // voorzijde van het vak het haagprofiel heeft. De strook langs de
    // kleedkamers is op de recentere opnamen een open plantbed.
    if (DE) {
      const groen = [];
      for (const r of DE) {
        const p = r[1];
        // De bocht naar Rosierlaan 35 heeft langs de voortuin een
        // kniehoog deel. De hoge erfafscheiding ernaast blijft staan.
        if (r[0]==='heg' && r[2]===.92 && r[3]===2.09 &&
            p[0]===-275.45 && p[1]===1794.94 && p[8]===-271.54 &&
            p[9]===1786.52 && p[14]===-264.7 && p[15]===1780.12) {
          groen.push([r[0],p.slice(0,10),...r.slice(2)],
            [r[0],p.slice(8),r[2],.64,...r.slice(4)]);
          continue;
        }
        if (r[0] === 'heg' && r[3] === 2.75 && p[0] > 140.4 && p[0] < 141.8 && p[1] > 1398 && p[1] < 1401) continue;
        if (r[0] === 'vlakgroen' && p[0] === -371.12 && p[1] === 1501.12) {
          for (const [q, b] of [
            [[-370.34,1499.71,-371.88,1493.47],2.96],
            [[-367.63,1499.14,-369.54,1491.65],2.89],
            [[-364.98,1498.55,-366.94,1490.73],2.84]
          ]) groen.push(['heg', q, b, 1.02, '#637a36', 'geknipt']);
        } else if (r[0] === 'heg' && p[0] > 306.7 && p[0] < 310.5 && p[1] > 1460.9 && p[1] < 1469.5 &&
                   ((r[2] === 2.89 && r[3] === .84) || (r[2] === 1.02 && r[3] === .5))) {
          // De erflaag knipt deze metingen al bij het laden op. Ook een
          // middenstuk zonder oorspronkelijk uiteinde valt nog in dit vak.
          weg.leeg = (weg.leeg || 0) + 1;
        } else if (r[0] === 'struik' && r[1] >= 305.22 && r[1] <= 308.17 && r[2] >= 1456.76 && r[2] <= 1460.1) {
          zet('bodembedekker', r[1], r[2], null, .185, .241, null, null, r[6]);
        } else groen.push(r);
      }
      DE = groen;
    }
    // Verlengde Noordweg 12. De drie gemeten kronen horen bij de
    // stammen in de drie afzonderlijke bakken. Geen tweede laag heesters.
    if(DE){
      DE=DE.filter(r=>!(r[0]==='vlakgroen' && r[1][0]===477.12 && r[1][1]===1786.88 && r[2]===2.61));
      DE=DE.map(r=>r[0]==='boom' && r[1]===475.14 && r[2]===1779.08
        ?['boom',r[1],r[2],r[3],3.382,1.221,'bolboom','#65813e']:r);
      DE.push(['boom',476.28,1783.79,.30,3.257,1.20,'fruitboom','#87916a'],
              ['boom',476.72,1785.88,.29,3.097,1.16,'fruitboom','#7f916b']);
    }
    if(DT) DT=DT.filter(r=>!(r[0]==='struik' && (r[1]===476.28&&r[2]===1783.79 || r[1]===476.72&&r[2]===1785.88)));
    // Oosterscheldestraat 12. De schaduwen vanuit de twee geknotte
    // kruinen vallen over het gazon. Laat de stammen vrij van struiken.
    if(DE){
      DE=DE.filter(r=>!(r[0]==='struik'&&r[1]===76.76&&r[2]===1488.11));
      DE.push(['boom',76.8,1488.12,.51,3.702,.894,'bolboom','#576e34'],
              ['boom',81.02,1486.77,.51,3.797,.926,'bolboom','#526c36']);
    }
    if(DT)DT=DT.filter(r=>!(r[0]==='struik'&&r[1]===81.2&&r[2]===1486.6));
    // Ter Doest 10. De lage blokken raken elkaar aan de achterzijde,
    // een wig van het pad loopt aan de voorzijde tussen de twee helften.
    if(DE){
      const xy=(s,d)=>[900.032-.8941*s+.44798*d,1026.546+.44798*s+.8941*d];
      for(const [a,b,d,k] of [[-.17,5.786,1.306,'#62702e'],[-.17,2.188,2.594,'#506124'],[2.62,5.754,2.594,'#687836']])
        DE.push(['heg',[...xy(a,d),...xy(b,d)],1.433,.93,k,'geknipt']);
    }
    // De smalle grasstrook aan de Nieukerckestraat loopt hier parallel
    // met de gemeten gevel van nr. 3. De nieuwe aanplant staat deels
    // onder de hoogte waarop het puntenbestand een kruin herkent.
    if(DE) {
      const x=-151.743,y=1431.84,u=.2298151064,v=.9732343073;
      const xy=(s,d)=>[x+s*u+d*v,y+s*v-d*u];
      for(const boom of DE){
        if(boom[0]!=='boom'||boom[1]<-153||boom[1]>-101||boom[2]<1428||boom[2]>1584)continue;
        const a=boom[1]-x,b=boom[2]-y,s=a*u+b*v,d=a*v-b*u;
        if(s>5&&s<142&&Math.abs(d-11.68)<.39&&boom[4]<5){
          boom[6]='boom_steun';
          boom[4]=Math.min(4.64,boom[4]+.54);
          boom[5]=.81+.075*hek(boom[1],boom[2],13);
        }
        if(Math.hypot(s-73.3,d-4.63)<.42)boom[6]='boom_rodebeuk';
        if(Math.hypot(s-104.8,d-4.85)<.42)boom[6]='boom_berk';
      }
      DE.push(['boom',...xy(30.22,11.67),null,4.53,.85,'boom_steun','#699348'],
              ['boom',...xy(40.52,11.67),null,4.31,.78,'boom_steun','#668847']);
      for(const [a,b,d,h] of [[2.03,27.7,8.54,.71],[53.8,77.8,8.57,.54],[97.4,112.3,8.58,.72],[135.3,146.3,8.55,.65]]){
        DE.push(['heg',[...xy(a,d),...xy(b,d)],1.86,h,'#587333','geknipt']);
      }
    }
    const isHaag = ([, p, b, h], lang) => { if (lang < b * 5 || h < .4 || bij(STROOK, p)) return false; let draai = 0, gras = 0, n = 0, v = null; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], m = Math.max(2, Math.hypot(dx, dy) / .4 | 0), a = Math.atan2(dy, dx); if (v !== null) draai += Math.abs(Math.atan2(Math.sin(a - v), Math.cos(a - v))); v = a; for (let j = 0; j <= m; j++) { n++; const w = ras ? ras.wat(p[i] + dx * j / m, p[i + 1] + dy * j / m) : 0; if (w === 1 || w === 2) gras++; } } return draai < lang * .3 && gras < n * .6; };
    for (const r of DE || []) if (r[0] === 'heg') { let lang = 0; for (let i = 0; i < r[1].length - 2; i += 2) lang += Math.hypot(r[1][i + 2] - r[1][i], r[1][i + 3] - r[1][i + 1]); if (lang > 5 && bij(LEEG, r[1])) { weg.leeg = (weg.leeg || 0) + 1; continue; } if (r[5] !== 'geknipt' && (r[3] < .95 && r[2] > .95 && r[2] > r[3] * 1.45 && !isHaag(r, lang) || r[3] < 1.6 && r[2] > 1.3 && r[2] > r[3] * 1.25 && lang < r[2] * 3.2)) { perken.push(r); continue; } heggen.push(r); const p = r[1]; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(l / .5)); for (let j = 0; j <= n; j++) ruim.heg(meng(p[i], p[i + 2], j / n), meng(p[i + 1], p[i + 3], j / n), r[2], r[3]); } }
    // Op het sportpark ziet de laser een lichtmast als een heel smalle hoge boom (17 stuks, op de luchtfoto's van 2022 tot 2026 nagekeken). Geen boom dus: doorgeven aan straat in K.masten.
    const masten = [], isMast = r => r[4] > 14 && r[5] < .8 && r[1] > 104 && r[1] < 304 && r[2] > 1432 && r[2] < 1692;
    for (const r of DE || []) { if (r[0] === 'boom' && isMast(r)) masten.push(r); else if (r[0] === 'boom') zet(r[6] || 'boom_straat', r[1], r[2], r[3], r[4], r[5], null, null, r[7]); else if (r[0] === 'struik') struik(r[1], r[2], r[3], r[4], r[5], r[6]); else if (r[0] === 'vlakgroen') vulVlak(r[1], r[2], r[3]); await pauze(); }
    // De voortuin van Rondsel 20 ligt buiten de uitgewerkte erfvlakken.
    // Plaats de drie leibomen tussen de vier palen en een strook lavendel
    // aan weerszijden van het pad. De poort en het pad zelf blijven vrij.
    {
      const x=-232.597,y=1925.845,u=.223062,v=.974804;
      const xy=(s,d)=>[x+s*u+d*v,y+s*v-d*u];
      for(const s of [.78,2.81,4.84])zet('jonge_lei',...xy(s,3.713),null,2.93,1.015,77.11,null,'#719345');
      for(const a of [5.813,7.99])for(let i=0;i<9;i++){
        const s=a+.076*Math.cos(i*3.23);
        zet('lavendel',...xy(s,1.22+i*.484),null,.446+.112*Math.sin(i+3),.302,null,null,'#7c873f');
      }
      for(const [a,d] of [[.658,2.21],[2.09,2.29],[3.484,2.5],[4.981,2.15],[1.468,4.58],[3.294,4.53],[4.924,4.33]]){
        zet('hortensia',...xy(a,d),null,.708,.604,null,null,'#658635');
      }
    }
    // Jonge groengele heester tussen de deur en het raam op de adresfoto.
    zet('struik', 285.17, 1419.65, null, 2.386, .876, null, null, '#99a044');
    zetMasten();
    // lage randjes en hekwerk vol klimop uit de tuindata (soort 10 en 11) zijn ook gewoon heg: zelfde blad, zelfde kleur, zelfde huid
    { const d = (TU || []).find(d => d.naam === 'hek'); if (d) { const { b, a } = K.rij(d), PK = TU[0].kleuren; K.tuinHeg = true; for (let i = 0; i < a.length; i += b) if (a[i] === 10 || a[i] === 11) { const x0 = a[i + 1] / 100, y0 = a[i + 2] / 100, x1 = a[i + 4] / 100, y1 = a[i + 5] / 100, h = a[i + 7] / 100; const l = Math.hypot(x1 - x0, y1 - y0); if (l < .5) continue; for (let j = 0, n = Math.ceil(l / .4); j <= n; j++) ruim.heg(meng(x0, x1, j / n), meng(y0, y1, j / n), .5, h); heggen.push(['heg', [x0, y0, x1, y1], a[i] === 10 ? Math.min(.5, .18 + h * .5) : .36, h, PK[a[i + 8]]]); } } }
    weg.perken = perken.length; for (const r of perken) { vulPerk(r, r[4]); await pauze(); }
    // De drie hoge punten in de tuindata staan op de witte palen van
    // de loopgang op de Willem Kosterlaan. De lage hagen staan in erf 41.
    if (DT) DT = DT.filter(r => !(r[0] === 'struik' && r[4] > 2.5 &&
      (r[1] === 144.15 && r[2] === 1397.03 || r[1] === 146.47 && r[2] === 1400.16 || r[1] === 148.07 && r[2] === 1403.51)));
    for (const l of [DT, DS, DP]) for (const [s, x, y, z, h, hoek, t] of l || []) {
      // De zes toppen op de gemeten kap bij OK De Vliete komen uit
      // het hoogtebeeld van de pompstroken. De berm aan de A58 blijft intact.
      if (l === DP && s === 'boom_klein' && (
          x === -758.8 && y === 318.8 && h === 5.8 ||
          h === 5.7 && (x === -753.2 && y === 307.2 || x === -762.8 && y === 314.2 ||
                        x === -760.8 && y === 296.2 || x === -758.2 && y === 301.2 ||
                        x === -766.8 && y === 307.2))) continue;
      // Vier gemeten toppen op de stalen luifel van Zuidweg 39. Op de
      // zijaanzichten én op de bovenaanzichten is hier uitsluitend dak.
      if (l === DP && s === 'boom_klein' && (
          x === 184.8 && y === 124.8 && h === 6.1 ||
          x === 195.2 && y === 122.8 && h === 6 ||
          x === 206.2 && y === 119.8 && h === 5.9 ||
          x === 202.2 && y === 120.8 && h === 5.9)) continue;
      // Deze ene top ligt midden op de metalen kap bij Oude Rijksweg 2A.
      if (l === DP && s === 'boom_klein' && h === 5.6 &&
          x === -1693.8 && y === 1844.8) continue;
      // De drie even hoge toppen bij de A58 zijn delen van de luifel.
      // Laat de overige bomen en hun botsingsvlakken ongemoeid.
      if (l === DP && s === 'boom_klein' && h === 6.4 &&
          ((x === -1385.8 && y === 629.2) || (x === -1389.2 && y === 631.8) ||
           (x === -1378.8 && y === 631.2))) continue;
      zet(s, x, y, z, h, 0, hoek, t, null);
      if (N % 200 === 0) await pauze();
    }
    // Straat heeft er zelf al 13 staan (lampS). Wat daar nog ontbreekt staat hier, tot straat het overneemt: twee masten langs de tennisbaan, een tussen de dug-outs, en de witte paal met de witte bol aan de Kerkpolder.
    function zetMasten() { const SOORTEN = ((ST || []).find(d => d.naam === 'rest') || {}).ding, d = (ST || []).find(d => d.naam === 'ding'), er = []; if (SOORTEN && d) { const { b, a } = K.rij(d); for (let i = 0; i < a.length; i += b) if (/^(lampS|bolmast)/.test(SOORTEN[a[i]])) er.push([a[i + 1] / 100, a[i + 2] / 100]); }
      const KIJKT = [[113, 1577.2, 166], [108.2, 1559, 166], [181.6, 1637.9, -14]], P = [], Q = [], C = []; let geo; const deel = (g, kl, M, x, y, z, rz = 0) => { const c = new THREE.Color(kl), q = g.toNonIndexed(); q.applyMatrix4(new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z).premultiply(M)); P.push(...q.attributes.position.array); Q.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(c.r, c.g, c.b); };
      K.masten = masten.map(([, x, y, z, h]) => { const bol = Math.hypot(x - 294.9, y - 1440.9) < 2, k = KIJKT.find(q => Math.hypot(q[0] - x, q[1] - y) < 2), m = { x, y, z, h, soort: bol ? 'bolmast' : 'lampS', richting: k ? k[2] : null, staatEr: er.some(q => Math.hypot(q[0] - x, q[1] - y) < 3) }; if (m.staatEr) return m;
        const g0 = hoogte(x, y), M = new THREE.Matrix4().makeRotationY((m.richting || 0) * Math.PI / 180).setPosition(wx(x), (g0 === null ? z : g0) - .03, wz(y)), cil = (r1, r0, y0, y1, kl, n = 9) => deel(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1), kl, M, 0, (y0 + y1) / 2, 0), blok = (bx, by, bz, kl, px, py, pz, rz) => deel(new THREE.BoxGeometry(bx, by, bz), kl, M, px, py, pz, rz);
        if (bol) { blok(1.25, 2.05, .8, '#dcdcd8', 0, 1.02, 0); cil(.1, .15, 2, h - 1.2, '#e2e3e1'); deel(new THREE.SphereGeometry(.68, mobiel ? 12 : 20, mobiel ? 8 : 14), '#e8e9e8', M, 0, h - .68, 0); stammen.push(x, y, .95); }
        else { const t = h - .35; cil(.08, .17, 0, t, '#8b9092'); blok(.1, .1, 1.6, '#8b9092', 0, t - .1, 0); for (const s of [-.55, .55]) { blok(.3, .42, .5, '#6d7376', .16, t + .12, s, -.5); blok(.02, .36, .44, '#eef0f0', .31, t + .04, s, -.5); } stammen.push(x, y, .28); } return m; });
      if (!P.length) return; geo = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', Q], ['color', C]]) geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), 3)); const q = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); q.name = 'groen_masten'; q.castShadow = q.receiveShadow = true; scene.add(q); K.zicht(q, mobiel ? 460 : 800, 175, 1555); }
    function vulVlak(ring, h, kl) { const p = Array.isArray(ring[0]) ? (Array.isArray(ring[0][0]) ? ring[0] : ring).flat() : ring; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } const laag = h < .45, st = laag ? .55 : klem(h * .62, .6, 2.2), so = hek(x0, y0, 9); for (let y = y0 + st * .3; y < y1; y += st * .87) for (let x = x0 + st * .3 + (Math.round((y - y0) / (st * .87)) % 2) * st * .5; x < x1; x += st) { const X = x + (hek(x, y, 1) - .5) * st * .5, Y = y + (hek(x, y, 2) - .5) * st * .5; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > Y) !== (p[j + 1] > Y) && X < (p[j] - p[i]) * (Y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; if (!c) continue; const q = .75 + .45 * hek(x, y, 3); if (laag) zet('bodembedekker', X, Y, null, klem(h, .15, .4) * q, 0, null, null, kl); else zet(hek(x, y, 4) < (so < .3 ? .35 : .08) ? 'struik_bloei' : 'struik', X, Y, null, h * q, st * .78 * (.85 + .3 * q), null, null, kl); } }
    D = D.slice(0, N * PS);
    // ---------- heggen bouwen
    const HEG = [], blokken = new Map(); { const uit = []; for (const r of heggen) { const [, p, b0, h0, kl] = r, b = klem(b0, .35, 4), l = []; let run = []; { let nat = 0, m = 0; for (let i = 0; i < p.length - 2; i += 2) for (let j = 0; j < 4; j++) { m++; if (ras && ras.water && ras.water(meng(p[i], p[i + 2], j / 3), meng(p[i + 1], p[i + 3], j / 3))) nat++; } if (nat > m * .4) { weg.water = (weg.water || 0) + 1; continue; } } /* spiegeling of overhangend wilgenblad, geen heg */  for (let i = 0; i < p.length - 2; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.round(L / .5)); for (let j = i ? 1 : 0; j <= n; j++) { let x = meng(p[i], p[i + 2], j / n), y = meng(p[i + 1], p[i + 3], j / n), goed = !eigen(x, y) && !ruim.opDing(x, y, b * .3, 1); const dr = ruim.oever(x, y, 1.1); if (dr) [x, y] = dr; else goed = false; const [d, nx, ny] = ruim.muur(x, y), nd = Math.min(b * .45, .6);
          if (d < -.5) goed = false; else if (d < nd) { x += nx * Math.min(.7, nd - d); y += ny * Math.min(.7, nd - d); }
          if (goed && ras) { const w = Math.min(ras.weg(x, y), ras.stoep(x, y) + .12), f = ras.weg(x, y) < ras.stoep(x, y) + .12 ? ras.weg : ras.stoep, no = Math.min(b * .45, .7); if (w < no) { const a = f(x + .3, y) - f(x - .3, y), c = f(x, y + .3) - f(x, y - .3), q = Math.hypot(a, c); if (q > .02) { const m = Math.min(.8, no - w); x += a / q * m; y += c / q * m; } if (ras.weg(x, y) < -.1) goed = false; } }
          if (goed && ruim.rond(ruim.deuren, x, y, t => { const f = (x - t[0]) * t[2] + (y - t[1]) * t[3], q = Math.abs((y - t[1]) * t[2] - (x - t[0]) * t[3]); return f > -.4 && f < 1.9 && q < .75; })) goed = false;
          if (goed) run.push([x, y]); else { if (run.length) l.push(run); run = []; } } } if (run.length) l.push(run);
        for (const q of l) { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L < 1.8 && l.length > 1 && L < h0 * 1.2 + .4 || L < .6 && l.length > 1 || q.length < 2) { weg.muur++; continue; } // gladgetrokken lijn: rechte stukken blijven recht
          const g = q.map((v, i) => i && i < q.length - 1 ? [(q[i - 1][0] + v[0] * 2 + q[i + 1][0]) / 4, (q[i - 1][1] + v[1] * 2 + q[i + 1][1]) / 4] : v); uit.push([0, g.flat(), b0, h0, kl]); } await pauze(); } heggen.length = 0; heggen.push(...uit); }
    const naaldTint = (so, t) => { if (so !== 2) return t; const g = Math.min(t[1], 1.05) * .8; return [Math.min(t[0], t[1] * .9) / t[1] * g, g, klem(t[2] / t[1], .95, 1.25) * g]; }; // conifeer: donker en koel groen, de meting stuurt alleen nog bij
    for (const [, p, b0, h0, kl] of heggen) { const P = []; for (let i = 0; i < p.length; i += 2) { const q = [p[i], p[i + 1]]; if (!P.length || Math.hypot(q[0] - P[P.length - 1][0], q[1] - P[P.length - 1][1]) > .15) P.push(q); } if (P.length < 2) continue;
      const b = klem(b0, .26, 4), h = klem(h0, .22, 5), g = lin(kl || '#506451'), e = hek(P[0][0], P[0][1], 3), rood = g[0] > g[1] * .86, so = rood ? 1 : h > 2.2 ? (e < .5 ? 2 : e < .72 ? 1 : e < .88 ? 3 : 0) : h < .9 ? (e < .8 ? 0 : 1) : e < .4 ? 1 : e < .62 ? 0 : e < .78 ? 2 : e < .92 ? 3 : 0; const oud = hek(P[0][0], P[0][1], 9), br = oud < (so === 1 ? .45 : .16) ? (so === 1 ? [1.55, .88, .85] : [1.25, .94, .8]) : [1, 1, 1]; const sq = hek(P[0][0], P[0][1], 11), sk = sq < .18 ? [.92, .97, 1.14] : sq < .38 ? [.74, .78, .78] : sq < .54 ? [1.18, 1.03, .76] : sq < .63 ? [1.14, 1.12, 1.16] : [1, 1, 1]; // elke haag een eigen groen: grijsgroen, donker, olijf of licht
      HEG.push({ P, b, h, so, wild: h < .6 ? .2 : .25 + .75 * hek(P[0][0], P[0][1], 13), tint: naaldTint(so, tint(HEGSOORT[so], kl, e, hek(P[0][0], P[0][1], 4)).map((v, i) => v * br[i] * sk[i])) }); }
    const hegMat = maakHegMat(THREE, U, wand, wandF), PROF = mobiel ? [[0, .4, .3], [.16, .46, .6], [.6, .49, .85], [.95, .46, .97], [1, .3, 1]] : [[0, .37, .24], [.1, .45, .48], [.36, .49, .72], [.68, .485, .9], [.89, .475, .95], [.975, .42, .98], [1, .25, 1]]; // [hoogte, halve breedte, open lucht]
    for (const H of HEG) { const { P, b, h, so, tint: tk } = H; // langs de hartlijn om de ~0,7 m een doorsnede
      const pt = []; let L = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), n = Math.max(1, Math.round(l / (mobiel ? 1 : .45))); for (let j = i ? 1 : 0; j <= n; j++) pt.push([meng(P[i][0], P[i + 1][0], j / n), meng(P[i][1], P[i + 1][1], j / n), L + l * j / n]); L += l; } H.L = L;
      let rij = pt.map((q, i) => { const a = pt[Math.max(0, i - 1)], c = pt[Math.min(pt.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; let z = hoogte(q[0], q[1]); if (z === null) z = 0; return { x: q[0], y: q[1], s: q[2], tx: dx / l, ty: dy / l, z }; }); { let w = rij[0]; const mx = mobiel ? 2.6 : .55; rij = rij.filter((v, i) => { const q = !i || i === rij.length - 1 || v.s - w.s > mx || v.tx * w.tx + v.ty * w.ty < .994 || Math.abs(v.z - w.z) > .07; if (q) w = v; return q; }); } // rechte stukken: minder doorsneden
      for (let i = 1; i < rij.length - 1; i++) { const v = rij[i]; v.h = h * (1 + (hek(v.x, v.y, 5) - .5) * .05); } H.rij = rij;
      { let l = 0, r = 0, w = null; for (const v of rij) { const px = v.ty * b * .48, py = v.tx * b * .48; if (w) { l += Math.hypot(v.x + px - w[0], v.y - py - w[1]); r += Math.hypot(v.x - px - w[2], v.y + py - w[3]); } w = [v.x + px, v.y - py, v.x - px, v.y + py]; v.um = (l + r) / 2; v.uv = (r - l) / .96 / b; } } // bladpatroon volgt de echte lengte van elke zijkant, dus geen uitgerekt blad in bochten
      H.x = (rij[0].x + rij[rij.length - 1].x) / 2; H.y = (rij[0].y + rij[rij.length - 1].y) / 2;
      const key = Math.floor(H.x / 150) + ',' + Math.floor(H.y / 150); let B = blokken.get(key); if (!B) blokken.set(key, B = { p: [], n: [], k: [], w: [], i: [], c: 0 }); const m = PROF.length, vol = [...PROF.map(q => [-1, ...q]), ...PROF.slice().reverse().map(q => [1, ...q])], punt = (v, q, inz, kop = 0) => { const [s, hy, hb, ao] = q, hh = v.h || h, br = b * hb * inz * s * (1 + (hek(v.x + hy, v.y, 6 + s) - .5) * .1) + (hy ? s * (hegGolf(v.x + hy * 3.1 + s, v.y - hy * 2.3) * Math.min(.05, b * .08) + hegBol(v.x + hy * 1.3 + s * .6, v.y) * Math.min(.11, b * .14)) : 0), X = v.x - v.ty * br, Y = v.y + v.tx * br, op = hy > .97, dh = hy > .6 ? hegTop(X, Y, hh, H.wild) * Math.min(1, (hy - .6) / .35) : 0, rf = (hek(X * 1.7, Y + hy, 24) - .5) * .7; const n = kop ? nrm([v.tx * kop - v.ty * s * .35, op ? .8 : .12, -v.ty * kop - v.tx * s * .35]) : nrm([-v.ty * s * (op ? .35 : 1), op ? 1 : hy > .9 ? .6 : hy < .1 ? -.15 : .12, -(v.tx * s) * (op ? .35 : 1)]); B.p.push(wx(X), v.z + hh * hy + dh - (hy ? .02 : .05), wz(Y)); { const m2 = nrm([n[0] + rf, n[1] + (op ? 0 : rf * .5), n[2] - rf * .8]); B.n.push(m2[0] * 127, m2[1] * 127, m2[2] * 127, 0); } const vl = (.92 + .16 * hek(v.x, v.y + hy, 8)) * (1 + .17 * Math.sin(v.s * 1.9 + H.x) * Math.sin(v.s * .73 + H.y)), wm = .13 * Math.sin(v.s * 1.1 + H.y * 3.) * Math.sin(v.s * .47 + H.x); B.k.push(...[tk[0] * (1 + wm), tk[1], tk[2] * (1 - wm)].map(c => klem(c * vl * .5, 0, 1) * 255), klem(ao * .95, 0, 1) * 255); const v0 = hy < .97 ? hh * hy : hh + b * (.5 - hb), vv = s > 0 ? 2 * hh + b - v0 : v0; kop ? B.w.push((v.s + br * kop) / .8 + .31, hh * hy / .8, so) : B.w.push((v.um + v.uv * b * .48 * s) / .8, vv / .8, so); return B.c++; };
      rij.forEach((v, i) => { const e = i === 0 || i === rij.length - 1, i0 = B.c; for (const q of vol) punt(v, q, e ? .96 : 1); if (i) for (let j = 0; j < vol.length - 1; j++) { const a = i0 - vol.length + j, c = i0 + j; B.i.push(a, c, c + 1, a, c + 1, a + 1); } if (e) { const r = i ? 1 : -1, k0 = B.c; for (const q of vol) punt(v, q, .96, r); for (let j = 0; j < m - 1; j++) { const a = k0 + j, c = k0 + vol.length - 1 - j; B.i.push(a, a + 1, c - 1, a, c - 1, c); } } }); await pauze(); }
    for (const B of blokken.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.p), 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(B.n), 4), 3, 0, true)); g.setAttribute('kleur', new THREE.BufferAttribute(new Uint8Array(B.k), 4, true)); g.setAttribute('wuv', new THREE.BufferAttribute(new Float32Array(B.w), 3)); g.setIndex(new THREE.BufferAttribute(B.c > 65535 ? new Uint32Array(B.i) : new Uint16Array(B.i), 1)); const q = new THREE.Mesh(g, hegMat); q.castShadow = q.receiveShadow = true; q.userData.groen = 1; scene.add(q); K.zicht(q, mobiel ? 420 : 900); }
    // ---------- donker waar haag, struik en kroon de grond raken (vermenigvuldigt alleen de kleur; alfa van het tussenbeeld blijft voor module licht)
    { const vlek = new Map(), vak2 = (x, y) => { const k = Math.floor(x / 90) * 4001 + Math.floor(y / 90); let B = vlek.get(k); if (!B) vlek.set(k, B = { p: [], k: [], i: [], c: 0 }); return B; }, vp = (B, x, y, z, a) => { B.p.push(wx(x), z, wz(y)); B.k.push(0, 0, 0, a * 255); return B.c++; };
      for (const H of HEG) { if (H.h < .4) continue; const B = vak2(H.x, H.y), b = H.b; let i0 = -1; for (const v of H.rij) { const q = [[-b * .5 - .34, 0], [-b * .36, .48], [b * .36, .48], [b * .5 + .34, 0]], k0 = B.c; for (const [o, a] of q) vp(B, v.x - v.ty * o, v.y + v.tx * o, v.z + .028, a * 1.15); if (i0 >= 0) for (let j = 0; j < 3; j++) B.i.push(i0 + j, k0 + j, k0 + j + 1, i0 + j, k0 + j + 1, i0 + j + 1); i0 = k0; } }
      for (let i = 0; i < N; i++) { const p = i * PS, md = MOD[D[p + 7]], boom = !!SOORT[md.naam]; if (!boom && (mobiel || D[p + 4] < .55 || md.naam === 'klimplant' || md.naam === 'plantenbak' || md.naam === 'palm_pot')) continue; const x = D[p] + K.CX, y = K.CY - D[p + 2], gz = hoogte(x, y); if (gz === null || D[p + 1] > gz + .18) continue;
        const r = Math.min(boom ? 3.6 : 1.5, D[p + 3] * md.straal * (boom ? .9 : 1.15)), a = boom ? .37 : .48, B = vak2(x, y), m = vp(B, x, y, gz + .034, a), n = boom ? 10 : 7; for (let j = 0; j < n; j++) vp(B, x + Math.cos(j / n * TAU) * r, y + Math.sin(j / n * TAU) * r, gz + .034, 0); for (let j = 0; j < n; j++) B.i.push(m, m + 1 + (j + 1) % n, m + 1 + j); }
      const vm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      for (const B of vlek.values()) { if (!B.c) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(B.k), 4, true)); g.setIndex(new THREE.BufferAttribute(B.c > 65535 ? new Uint32Array(B.i) : new Uint16Array(B.i), 1)); const q = new THREE.Mesh(g, vm); q.userData.groen = 1; scene.add(q); K.zicht(q, mobiel ? 60 : 130); await pauze(); } }
    const huid = HEGSOORT.map((s, i) => new Poel(THREE, scene, maakHuid(THREE, s, 50 + i, mobiel), mat[3], 600, false));
    const HR = mobiel ? 10 : 26, HR2 = mobiel ? 30 : 75; // huid overal / alleen langs de bovenrand
    const huidVan = H => { if (H.st) return H.st; const st = [], { rij, h, b, L } = H, n = Math.max(1, Math.round(L / HP)); let k = 0; for (let i = 0; i < n; i++) { const s = (i + .5) / n * L; while (k < rij.length - 2 && rij[k + 1].s < s) k++; const a = rij[k], c = rij[k + 1], t = klem((s - a.s) / (c.s - a.s || 1), 0, 1), x = meng(a.x, c.x, t), y = meng(a.y, c.y, t), z = meng(a.z, c.z, t), hh = meng(a.h || h, c.h || h, t);
        const nr = Math.max(1, Math.round((hh - .05) / HP)); for (const kant of [-1, 1]) { const nx = -a.ty * kant, ny = a.tx * kant; for (let r = 0; r < nr; r++) { const zz = z + .04 + (hh - .04) * r / nr + (hek(y, x + r, 26) - .5) * .09, q = b * .5 + .012 + (hek(x + nx, y + zz, 22) - .4) * .12 + hegBol(x + (r + .5) / nr * 1.3 + kant * .6, y) * Math.min(.11, b * .14) + (hegVol(x, y, zz) - .55) * Math.min(.13, b * .2); st.push(x + nx * q, y + ny * q, zz + (r === nr - 1 ? hegTop(x + nx * b * .4, y + ny * b * .4, hh, H.wild) * .7 : 0), nx, ny, 0, r === nr - 1 ? 1 : 0, L / n / HP, (hh - .02) / nr / HP); } const nb = Math.max(1, Math.round(b / 2 / HP)); for (let r = 0; r < nb; r++) { const X = x + nx * b * .48 * (1 - r / nb), Y = y + ny * b * .48 * (1 - r / nb), los = hek(X, Y, 23) < (r ? .1 : .3); st.push(X, Y, z + hh - .015 + hegTop(X, Y, hh, H.wild) + (los ? .04 + .07 * hek(Y, X, 25) : 0), nx, ny, 1, r === 0 ? 1 : 0, L / n / HP * (los ? 1.25 : 1.08), b * .5 / nb / HP * (los ? 1.25 : 1.08)); } }
        for (let j = 0; j < 3; j++) if (hek(x + j * 3.1, y, 31) < H.wild * (h > .6 ? .8 : .3)) { const u = (hek(x, y + j, 32) - .5) * b * .85, q = hek(y, x + j, 33), v = (hek(y + j, x, 34) - .5) * .4, X = x - a.ty * u + a.tx * v, Y = y + a.tx * u + a.ty * v, ri = hek(x + j, y + j, 35) * TAU; st.push(X, Y, z + hh + hegTop(X, Y, hh, H.wild) - .08 - .06 * q, Math.cos(ri), Math.sin(ri), 2, 1, .3 + .32 * q, .32 + .66 * q * q); } } // uitschieters: losse scheuten die boven de snoeilijn uitsteken
      for (const [v, s] of [[rij[0], -1], [rij[rij.length - 1], 1]]) { const nx = v.tx * s, ny = v.ty * s, nr = Math.max(1, Math.round(h / HP)), nb = Math.max(1, Math.round(b / HP)); for (let q = 0; q < nb; q++) for (let r = 0; r < nr; r++) { const o = ((q + .5) / nb - .5) * b * .9; st.push(v.x - ny * o, v.y + nx * o, v.z + .04 + (h - .04) * r / nr, nx, ny, 0, r === nr - 1 ? 1 : 0, b / nb / HP, h / nr / HP); } } return H.st = new Float32Array(st); };
    const hegVak = new Map(); for (const H of HEG) { const g = new Set(); for (const v of H.rij) g.add(Math.floor(v.x / 30) * 4001 + Math.floor(v.y / 30)); for (const k of g) { if (!hegVak.has(k)) hegVak.set(k, []); hegVak.get(k).push(H); } }
    // Alleen stammen stoppen de speler. Het verkeer houdt wel rekening met hagen.
    { const b = []; for (let i = 0; i < stammen.length; i += 3) { const x = stammen[i] * 100 | 0, y = stammen[i + 1] * 100 | 0, r = stammen[i + 2] * 70 | 0; b.push(x - r, y - r, x + r, y + r, x - r, y + r, x + r, y - r); } if (b.length) K.bots(new Int32Array(b)); b.length = 0;
      for (const H of HEG) if (H.h > .5) for (let i = 1; i < H.rij.length; i++) { const a = H.rij[i - 1], c = H.rij[i], q = H.b * .3; for (const s of [-q, q]) b.push((a.x - a.ty * s) * 100 | 0, (a.y + a.tx * s) * 100 | 0, (c.x - c.ty * s) * 100 | 0, (c.y + c.tx * s) * 100 | 0); } if (b.length) K.bots(new Int32Array(b), true); }
    // ---------- poelen en kaartvakken
    const verreBomen={m:null};
    const poel = MOD.map(m => m.geos.map((g,i) => {
      const klim=m.naam==='klimplant', trap=m.geos.length===1?2:i;
      return new Poel(THREE,scene,g,klim?matKlim[i]:mat[trap],24,true,
        {U:klim?Uk:U,trap,atlas:m.n?verreBomen:null});
    })), VK = 32, vak = new Map(), klim = []; for (let i = 0; i < N; i++) { if (MOD[D[i * PS + 7]].naam === 'klimplant') { klim.push(i); continue; } const k = Math.floor(D[i * PS] / VK) * 4001 + Math.floor(D[i * PS + 2] / VK); if (!vak.has(k)) vak.set(k, []); vak.get(k).push(i); }
    let ver = null, verBezig = false; const bouwVer = async R => { if (verBezig) return; verBezig = true; // eenmalig
      const beelden = MOD.filter(m => m.n), vm = await maakVer(THREE, U, R, map, beelden, adem), vlak = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), grp = new Map(), klaar = []; for (let i = 0; i < N; i++) { const p = i * PS, m = MOD[D[p + 7]]; if (!m.n) continue; const k = D[p + 4] > 2.4 ? 'boom' : Math.floor(D[p] / 260) + ',' + Math.floor(D[p + 2] / 260); if (!grp.has(k)) grp.set(k, []); grp.get(k).push(i); }
      for (const [k, l] of grp) { const g = vlak.clone(), n = l.length, m = new THREE.InstancedMesh(g, vm, n), B = new Float32Array(n * 3), F = new Float32Array(n * 4); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); l.forEach((i, j) => { const p = i * PS, md = MOD[D[p + 7]]; zetMatrix(m.instanceMatrix.array, j * 16, D, p); m.instanceColor.array.set(D.subarray(p + 8, p + 11), j * 3); F.set(D.subarray(p + 11, p + 14), j * 4); F[j*4+3]=md.schaduwgrens; B.set([md.basis, md.straal, md.n], j * 3); }); g.setAttribute('iBeeld', new THREE.InstancedBufferAttribute(B, 3)); g.setAttribute('iBloem', new THREE.InstancedBufferAttribute(F, 4)); m.receiveShadow = m.castShadow = true; m.customDepthMaterial = vm.diepteGroen; m.userData.groen = 1; m.frustumCulled = k !== 'boom'; scene.add(m); if (k !== 'boom') K.zicht(m, 330); else verreBomen.m=m; klaar.push(m); await pauze(); } ver = klaar; K.schaduwVersie = (K.schaduwVersie || 0) + 1; };
    if (K.R) await bouwVer(K.R);
    // ---------- gras om je heen: vakken van 2 x 2 m, een keer uitgerekend en bewaard zolang je in de buurt bent
    const GU = K.grondU && ['grof', 'grofR', 'fijnT', 'fijnW', 'fijnR', 'maskT'].every(k => K.grondU[k]) ? K.grondU : null, grasMat = maakGrasMat(THREE, Uv, map, GU, K.CX, K.CY, new THREE.Vector3(...gem.gazon)), wat = ras && (K.erfWat ? (x, y) => { const e = K.erfWat(x, y); return e ? e === 2 ? 1 : 0 : ras.wat(x, y); } : ras.wat);
    const GR = mobiel ? 12 : 23, GV = 2, DICHT = mobiel ? 7 : 10, grasPoel = grasVormen(THREE, mobiel).map((g, i) => new Poel(THREE, scene, g, grasMat, i < 2 ? 2000 : 200, false)), grasVak = new Map(),
      GRV = mobiel ? 32 : 64, grasVer = [[.022, .06], [.022, .12]].map(([b, leun], i) => new Poel(THREE, scene, sprieten(new Vorm(), mobiel ? 5 : 7, 63 + i, { voet: .25, b, leun }).geo(THREE), grasMat, 400, false)) /* lang gras verderop: een goedkope pol van een paar brede sprieten */, glad = (x, y, s) => { const i = Math.floor(x / s), j = Math.floor(y / s), u = x / s - i, v = y / s - j; return meng(meng(hek(i, j, 31), hek(i + 1, j, 31), u), meng(hek(i, j + 1, 31), hek(i + 1, j + 1, 31), u), v); };
    // Lange, gebogen sprieten uitsluitend in de eerste meters. De lichte
    // uitvoering daarachter loopt eronder door zodat de kleur niet verspringt.
    const voetBereik=mobiel?5.3:9.6, voetMat=maakGrasMat(THREE,U,map,GU,K.CX,K.CY,new THREE.Vector3(...gem.gazon));
    const grasVoet=[false,true].map(lang=>new Poel(THREE,scene,halmen(THREE,lang,mobiel),voetMat,lang?300:900,false));
    const GMIX = [1, .92, .82, .45, .5, .35, 0], GEMG = ['gazon', 'lang', 'klaver', 'paardenbloem', 'madelief', 'onkruid', 'kaal'].map(n => gem[n].map(v => 1 / v)); // hoeveel van de fotokleur per soort
    GEMG[6] = GEMG[6].map((v, i) => v * [.1, .083, .052][i] / [.11, .16, .05][i]); // kale plek: aardkleur in plaats van de graskleur
    // Een leeg vak deelt zijn resultaat. Anders ontstaan tientallen lege arrays per stuk weg.
    const leegVak = GRASSOORT.map(() => [0]);
    // De kaart met gemeten gazons en wegafstanden stopt buiten het dorp.
    // Vraag in de polder het materiaal en de hoogte van hetzelfde driehoekje
    // op. Dit voorkomt sprieten op een pad en zwevend gras op een steil talud.
    const natuurlijk = {gras:2,weide:2,fruit:2,oever:2,riet:2,sloot:2};
    const bodemPunt={soort:null};
    const maakGrasVak = (i,j,dun=1) => {
      const x0=i*GV,y0=j*GV;
      const buiten=!!K.grondpunt && !K.grasProef &&
        (x0>=1200 || x0< -400 || y0>=2000 || y0<400);
      const uit=GRASSOORT.map(()=>[]);
      const h=buiten?null:[hoogte(x0,y0),hoogte(x0+GV,y0),hoogte(x0,y0+GV),hoogte(x0+GV,y0+GV)];
      const precies=buiten || h.includes(null);
      for(let q=0;q<DICHT*DICHT;q++){
        const a=q%DICHT,b=q/DICHT|0,X=i*DICHT+a,Y=j*DICHT+b;
        const x=x0+(a+hek(X,Y,11))/DICHT*GV,y=y0+(b+hek(X,Y,12))/DICHT*GV;
        if(dun>1 && hek(x,y,51)*dun>1)continue;
        let z,soortVak;
        if(buiten){
          z=K.grondpunt(x,y,bodemPunt);
          if(z===null)continue;
          const erf=K.erfWat && K.erfWat(x,y);
          soortVak=erf?(erf===2?1:0):(natuurlijk[bodemPunt.soort]||0);
        }else soortVak=wat(x,y);
        const onderBoom=soortVak===6,w=onderBoom?1:soortVak;
        if(!w || w===5 || dun>1 && w!==2)continue;
        const k=hek(x,y,13),kz=hek(x,y,14);
        if(!buiten){
          const u=(x-x0)/GV,v=(y-y0)/GV;
          z=precies?hoogte(x,y):meng(meng(h[0],h[1],u),meng(h[2],h[3],u),v);
          if(z===null)continue;
        }
        // witte bloemetjes: elk groepje een eigen aantal, ligging en maat (madeliefjes, en minder vaak de bloem van klaver); hele gazons hebben er geen
        const bloei = (x, y, z, max, kans) => { if (hek(x, y, 19) > kans) return; const nb = 1 + (hek(x, y, 15) ** 1.7 * max | 0); for (let e = 0; e < nb; e++) { const h1 = hek(x + e, y, 16), h2 = hek(x, y + e, 17), h3 = hek(x + e, y + e, 18), rr = nb > 1 ? .03 + .17 * Math.sqrt(h1) : 0, c = Math.cos(h2 * TAU), d = Math.sin(h2 * TAU), m = .02 + .011 * h3, hb = .026 + .03 * h1; uit[4].push(c * m, 0, -d * m, 0, 0, hb, 0, 0, d * m, 0, c * m, 0, wx(x + Math.cos(h3 * 40) * rr), z, wz(y + Math.sin(h3 * 40) * rr), 1, 1, 1, 1, GMIX[4], 1, GR); } };
        let s = -1, hg = 1, br = 1; const vlek = glad(x, y, 3.1);
        const eigenGras=w===1&&K.erfWat&&K.erfWat(x,y)===2;
        const kaal = w === 1 && !eigenGras ? glad(x + 31, y + 7, 1.2) + .4 * (glad(x, y + 90, 11) - .5) : 0;
        if (kaal > .80) { if (k < .03) { s = 6; hg = 1; br = .4 + .65 * kz; } else if (k > .45) { s = 0; hg = .015 + .02 * kz; br = .6; } }
        else if (w === 1) { s = 0; hg = .036 + .027 * k + .039 * glad(x, y, 1.7) * glad(x + 5, y, .6) + .068 * klem((glad(x + 17, y + 5, .75) - .74) * 6, 0, 1) * glad(x, y + 33, 4.5); br = .85 + .4 * kz; if (kz < .012 + .1 * klem(vlek - .55, 0, 1)) { s = 2; hg = 1; br = .55 + .75 * k; bloei(x, y, z, 5, .3); } else if (k < .004) { s = 3; hg = br = .7 + .5 * kz; } else if (k > .955 && glad(x + 90, y, 4.3) > .6 && glad(x, y + 57, 34) > .5) bloei(x, y, z, 7, .75); }
        else if (w === 2) { if (k < .45) { s = 0; hg = .07 + .06 * kz; br = 1.1; } else { s = 1; hg = .10 + .255 * vlek * (.39 + kz); br = .8 + .5 * k; } if (kz < .008) { s = 3; hg = br = 1 + .3 * k; } else if (kz > .985) { s = 5; hg = br = .2 + .2 * k; } }
        else if (w === 3) { if (k < .05) { s = 5; hg = br = .1 + .14 * kz; } else if (k < .12) { s = 1; hg = .08 + .1 * kz; } }
        else if (w === 4) { if (k < .016) { s = 5; hg = br = .04 + .1 * kz; } else if (k < .04) { s = 0; hg = .02 + .025 * kz; br = .3; } }
        if(dun===1){
          // Elke kleur heeft eigen kernen van enkele meters. Open plekken
          // blijven open en gemaaide gazons krijgen alleen lage bloemetjes.
          const wild=w===2, gazon=w===1&&!onderBoom&&!eigenGras&&kaal<.67;
          const zaad=hek(X,Y,91);
          if((wild||gazon)&&zaad<(wild?.35:.052)){
            const dicht=glad(x+5,y-8,1.85)*.65+glad(x-9,y,5.3)*.35;
            const pluk=klem((dicht-(wild?.35:.58))*3.65,0,1);
            if(zaad<pluk*(wild?.35:.052)){
              const kleur=glad(x+11,y-22,2.4)+.24*(kz-.5);
              const rgb=wild?(kleur<.36?[.097,.14,.56]:kleur<.61?[.58,.015,.008]:
                    kleur<.73?[.72,.425,.025]:[.69,.651,.533]):kleur<.45?[.93,.62,.045]:[.89,.85,.77];
              const h=wild?.136+.188*vlek+.187*k+.063*pluk:.066+.068*k;
              const r=(wild?.022:.011)*(.71+.69*kz),a=hek(X,Y,92)*TAU,c=r*Math.cos(a),d=r*Math.sin(a);
              uit[7].push(c,0,-d,0,0,h,0,0,d,0,c,0,wx(x),z,wz(y),1,...rgb,0,1,GR);
            }
          }
          if((onderBoom||w===3||w===4||kaal>.8) && zaad<(onderBoom?.21:w===3?.094:.026)*vlek){
            const r=.043+.081*kz, a=k*TAU,c=r*Math.cos(a),d=r*Math.sin(a);
            const t=hek(X,Y,87);
            uit[8].push(c,0,-d,0,0,r,0,0,d,0,c,0,wx(x),z+.003,wz(y),1,.17+.18*t,.071+.09*t,.019+.04*t,0,0,GR*.73);
          }
        }
        if (s < 0 || dun > 1 && s > 1) continue; const hk = k * 71, bw = dun > 1 ? br * 1.7 : br, c = Math.cos(hk) * bw, d = Math.sin(hk) * bw, g = GEMG[s], tot = dun > 1 ? GRV * (.56 + .44 * hek(x, y, 52)) : w === 2 && s < 2 ? GRV : GR /* tot = waar deze pol weg is: lang gras loopt geleidelijk uit */, vr = (.81 + .37 * kz) * (.86 + .28 * vlek), stro = s < 2 ? klem((glad(x + 50, y + 20, 2.3) - .6) * 4, 0, 1) * (.4 + .6 * k) : 0; uit[s].push(c, 0, -d, 0, 0, hg, 0, 0, d, 0, c, 0, wx(x), z + (eigenGras?(mobiel?.012:.006):-.001), wz(y), 1, g[0] * vr * (.94 + .12 * k) * (1 + .5 * stro), g[1] * vr * (1 + .16 * stro), g[2] * vr * (1 - .15 * stro), GMIX[s], w < 3 && s < 5 && !eigenGras && !onderBoom ? 1 : 0, tot); }
      if (!uit.some(l => l.length)) return leegVak;
      return uit.map((l,soort) => { if (!l.length) return leegVak[0]; const n = l.length / 22, M = new Float32Array(n * 16), C = new Float32Array(n * 3), E = new Float32Array(n * 4); for (let k = 0; k < n; k++) { for (let q = 0; q < 16; q++) M[k * 16 + q] = l[k * 22 + q]; for (let q = 0; q < 3; q++) C[k * 3 + q] = l[k * 22 + 16 + q]; E[k * 4] = l[k * 22 + 19]; E[k * 4 + 1] = l[k * 22 + 20]; E[k * 4 + 2] = soort>=7?soort:0; E[k * 4 + 3] = l[k * 22 + 21]; } return [n, M, C, E]; }); };
    // (kx, ky) = de camera (wat in beeld is), (mx, my) = het middelpunt van de kring, bij snelheid vooruit geschoven
    // Van binnen naar buiten. Na een grote draai gaat het werk de volgende beelden door,
    // ook als je dan stilstaat.
    const ringen = [], straal = Math.ceil(GRV / GV) + 1;
    for (let x = -straal; x <= straal; x++) for (let y = -straal; y <= straal; y++) {
      if (x*x + y*y <= straal*straal) ringen.push([x, y, x*x + y*y]);
    }
    ringen.sort((a,b) => a[2] - b[2]);
    let grasRest = false;
    const versGras = (kx, ky, mx, my, zie, uitZicht) => { const n = GRASSOORT.map(() => 0), nv = [0, 0],nh=[0,0]; grasRest = false;
      const bij = (Q, t, s, [m, M, C, E]) => { if (!m) return; if (t[s] + m > Q.cap) { const a = Q.m.instanceMatrix.array, b = Q.m.instanceColor.array, c = Q.bl.array; Q.groei(Math.ceil((t[s] + m) * 1.6)); Q.m.instanceMatrix.array.set(a); Q.m.instanceColor.array.set(b); Q.bl.array.set(c); } Q.m.instanceMatrix.array.set(M, t[s] * 16); Q.m.instanceColor.array.set(C, t[s] * 3); Q.bl.array.set(E, t[s] * 4); t[s] += m; };
      if (wat && !uitZicht) {
        const i0 = Math.floor(mx / GV), j0 = Math.floor(my / GV);
        const einde = performance.now() + (inEens ? 10000 : mobiel ? 1.2 : 1.8);
        let gemaakt = 0;
        for (const [di, dj] of ringen) {
          const i = i0 + di, j = j0 + dj, X = (i + .5) * GV, Y = (j + .5) * GV;
          const d2 = (X - mx)**2 + (Y - my)**2;
          if (d2 > GRV*GRV || !zie(X - kx, ky - Y, 1.5)) continue;
          const dun = d2 <= (GR + 1.4)**2 ? 1 : mobiel || d2 > 1600 ? 4 : 2;
          const k = (i * 4001 + j) * 8 + dun;
          let v = grasVak.get(k);
          if (!v) {
            if (grasRest || (gemaakt >= 4 && performance.now() > einde)) { grasRest = true; continue; }
            v = maakGrasVak(i,j,dun); grasVak.set(k,v); gemaakt++;
          }
          if (v === leegVak) continue;
          if (dun === 1) {
            for (let s = 0; s < v.length; s++) if (v[s][0]) bij(grasPoel[s], n, s, v[s]);
            if((X-kx)**2+(Y-ky)**2<(voetBereik+1.6)**2) for(let s=0;s<2;s++)if(v[s][0]){
              const q=grasVoet[s],k=nh[s];bij(q,nh,s,v[s]);
              for(let j=k;j<nh[s];j++)q.bl.array[j*4+3]=voetBereik;
            }
          }
          else { bij(grasVer[0], nv, 0, v[0]); bij(grasVer[1], nv, 1, v[1]); }
        }
        // Gooi uitsluitend verre vakken weg.
        if (grasVak.size > (mobiel ? 2500 : 7800)) for (const k of grasVak.keys()) {
          const pos = Math.floor(k / 8), i = Math.round(pos / 4001), j = pos - i * 4001;
          if ((i-i0)**2 + (j-j0)**2 > (straal+3)**2) grasVak.delete(k);
        }
      }
      grasVoet.forEach((q,i)=>{if(nh[i]||q.m.visible)q.klaar(nh[i],nh[i]);});
      grasPoel.forEach((Q, s) => { if (n[s] || Q.m.visible) Q.klaar(n[s], n[s]); }); grasVer.forEach((Q, s) => { if (nv[s] || Q.m.visible) Q.klaar(nv[s], nv[s]); }); };
    // ---------- wat staat er dichtbij en in beeld?
    const l0 = U.gL0.value, l1 = U.gL1.value, lk = Uk.gL1.value, ri = new THREE.Vector3(), vorig = [1e9, 0, 0, 0, 0, 0, 0]; let bezig = 0;
    const ververs = (cam, deel = 0) => { const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; cam.getWorldDirection(ri); const vl = Math.hypot(ri.x, ri.z), fx = ri.x / (vl || 1), fz = ri.z / (vl || 1), rond = vl < .62, F = U.gF.value, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect / Math.max(.55, vl)) + .2, sn = Math.sin(half), cs = Math.cos(half), zie = (dx, dz, r) => { if (rond) return true; const v = dx * fx + dz * fz, z = Math.abs(dx * fz - dz * fx); return z * cs - v * sn < r && v > -r; };
      if (deel < 2) { const sp = 2 + Math.min(12, voor.v * .15) /* bij snelheid: ruimte voor wat je tot de volgende keer rijdt, anders valt een boom even weg */, max = Math.min(l1.z * F + sp + Math.hypot(voor.x,voor.z), U.voet || 1e9), kan = []; for (let i = Math.floor((cx - max) / VK); i <= Math.floor((cx + max) / VK); i++) for (let j = Math.floor((cz - max) / VK); j <= Math.floor((cz + max) / VK); j++) { const v = vak.get(i * 4001 + j); if (v) for (const n of v) { const p = n * PS, dx = D[p] - cx, dy = D[p + 1] - cy, dz = D[p + 2] - cz, d = Math.sqrt(dy*dy + Math.min(dx*dx+dz*dz, (dx-voor.x)**2+(dz-voor.z)**2)), h = D[p + 4], g1 = klem(h * l1.x, l1.y, l1.z) * F; if (d > g1 + sp) continue; const g0 = klem(h * l0.x, l0.y, l0.z), zi = zie(dx, dz, D[p + 3] * .6 + 1); if (!zi && d > 70 || dx * dx + dz * dz > max * max) continue; kan.push([d, n, zi, d < g0 + sp, d > g0 - sp]); } }
        for (const n of klim) { const p = n * PS, dx = D[p] - cx, dy = D[p + 1] - cy, dz = D[p + 2] - cz, d = Math.sqrt(dy*dy + Math.min(dx*dx+dz*dz, (dx-voor.x)**2+(dz-voor.z)**2)), h = D[p + 4]; if (d > klem(h * lk.x, lk.y, lk.z) * F + sp) continue; const g0 = klem(h * l0.x, l0.y, l0.z), zi = zie(dx, dz, D[p + 3] * .6 + 1); if (!zi && d > 70) continue; kan.push([d, n, zi, d < g0 + sp, d > g0 - sp]); }
      kan.sort((a, b) => a[0] - b[0]); const L = MOD.map(m => m.geos.map(() => [[], []])); for (const [, n, zi, dicht, midden] of kan) { const l = L[D[n * PS + 7]]; if (l.length === 1) l[0][zi ? 0 : 1].push(n); else { if (dicht) l[0][zi ? 0 : 1].push(n); if (midden) l[1][zi ? 0 : 1].push(n); } } L.forEach((l, i) => l.forEach(([a, b], j) => { if (a.length + b.length || poel[i][j].m.visible) poel[i][j].vul(a.concat(b), a.length, D, 0); })); }
      // heghuid
      const kx = cx + K.CX, ky = K.CY - cz, mx = Uv.gOog.value.x + K.CX, my = K.CY - Uv.gOog.value.z; if (deel === 0 || deel === 2) { const R2 = HR2, S = [0, 0, 0, 0, 0], gezien = new Set(); if (HEG.length) { for (let i = Math.floor((mx - R2) / 30); i <= Math.floor((mx + R2) / 30); i++) for (let j = Math.floor((my - R2) / 30); j <= Math.floor((my + R2) / 30); j++) for (const H of hegVak.get(i * 4001 + j) || []) { if (gezien.has(H)) continue; gezien.add(H); const st = huidVan(H), Q = huid[H.so]; for (let k = 0; k < st.length; k += 9) { const dx = st[k] - kx, dy = st[k + 1] - ky, d = Math.hypot(st[k] - mx, st[k + 1] - my, st[k + 2] - cy); if (d > (st[k + 6] ? R2 : HR) || !zie(dx, -dy, 1)) continue; const nx = st[k + 3], ny = st[k + 4]; if (st[k + 5] === 1 ? st[k + 2] > cy + .1 : !st[k + 5] && -(dx * nx + dy * ny) < -.25) continue; let n = S[H.so]++; if (n >= Q.cap) { const M = Q.m.instanceMatrix.array, C = Q.m.instanceColor.array, B = Q.bl.array; Q.groei(Q.cap * 2); Q.m.instanceMatrix.array.set(M); Q.m.instanceColor.array.set(C); Q.bl.array.set(B); }
          const M = Q.m.instanceMatrix.array, o = n * 16, b = st[k + 7] * (1.04), hh = st[k + 8] * 1.04, spie = hek(st[k], st[k + 1], k % 7) < .5 ? -1 : 1, di = 1; if (st[k + 5] === 1) { M[o] = ny * b * spie; M[o + 1] = 0; M[o + 2] = nx * b * spie; M[o + 4] = -nx * hh; M[o + 5] = 0; M[o + 6] = ny * hh; M[o + 8] = 0; M[o + 9] = di; M[o + 10] = 0; } else { M[o] = -ny * b * spie; M[o + 1] = 0; M[o + 2] = -nx * b * spie; M[o + 4] = 0; M[o + 5] = hh; M[o + 6] = 0; M[o + 8] = nx * di; M[o + 9] = 0; M[o + 10] = -ny * di; } M[o + 3] = M[o + 7] = M[o + 11] = 0; M[o + 12] = st[k] - K.CX; M[o + 13] = st[k + 2]; M[o + 14] = K.CY - st[k + 1]; M[o + 15] = 1;
          const f = (.93 + .14 * hek(st[k + 1], st[k], 3)) * (st[k + 5] === 2 ? 1.15 : .62 + .72 * hegVol(st[k], st[k + 1], st[k + 2])), dor = klem((zacht(st[k] * .9 + st[k + 2] * .7, st[k + 1] * .9 - st[k + 2] * 1.3, 43) - .66) * 5, 0, 1) * (H.so === 2 ? .9 : .6); Q.m.instanceColor.array.set([H.tint[0] * f * (1 + .75 * dor), H.tint[1] * f * (1 - .04 * dor), H.tint[2] * f * (1 - .4 * dor)], n * 3); Q.bl.array.set([1, 1, 1, st[k + 6] ? R2 : HR], n * 4); } } huid.forEach((q, i) => { if (S[i] || q.m.visible) q.klaar(S[i], S[i]); }); } } if (deel === 0 || deel === 3) versGras(kx, ky, mx, my, zie, cy - (hoogte(kx, ky) || 0) > 9); };
    let beurt = 0; const inEens = /test/.test(location.hash); // lopend en rijdend over drie beelden verdeeld (bomen, heggen, gras): in een keer was het een hapering
    K.opFrame.push((dt, S, cam) => { U.gWind.value.x += dt; if (!verBezig) { const w = self.WERELD; if (w && w.R) bouwVer(w.R); } U.gOog.value.copy(cam.position); U.gVoor.value.set(voor.x,voor.z); const gv = Math.min(1, .44 * GR / (Math.hypot(voor.x,voor.z) || 1));
      Uv.gOog.value.set(cam.position.x + gv*voor.x, cam.position.y, cam.position.z + gv*voor.z); const grond = hoogte(cam.position.x + K.CX, K.CY - cam.position.z); { const hg = cam.position.y - (grond || 0); cam.getWorldDirection(ri); const neer = klem((-ri.y - .35) / .35, 0, 1), t = Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect), voet = hg * (1 + t * 1.2); U.gF.value = hg < 14 ? 1 : Math.max(1, meng(1.6, Math.max(1.6, voet / l1.y * 1.1), neer)); U.voet = ri.y < -.9 ? hg * t * 1.25 + 8 : 1e9; } // hoog in de lucht: echte modellen in plaats van platte plaatjes
      if (beurt) { ververs(cam, beurt); beurt = beurt < 3 ? beurt + 1 : 0; return; }
      cam.getWorldDirection(ri); const yaw = Math.atan2(ri.x, ri.z); let dy = Math.abs(yaw - vorig[3]); dy = Math.min(dy, TAU - dy); if (Math.hypot(cam.position.x - vorig[0], cam.position.y - vorig[1], cam.position.z - vorig[2]) < 1 && dy < .1 && Math.abs(ri.y - vorig[4]) < .12 && Math.hypot(voor.x - vorig[5], voor.z - vorig[6]) < 1.5) { if (grasRest) ververs(cam, 3); return; } vorig[5] = voor.x; vorig[6] = voor.z; const sprong = Math.hypot(cam.position.x - vorig[0], cam.position.z - vorig[2]) > 6; vorig[0] = cam.position.x; vorig[1] = cam.position.y; vorig[2] = cam.position.z; vorig[3] = yaw; vorig[4] = ri.y; if (sprong || inEens) ververs(cam); else { ververs(cam, 1); beurt = 2; } void bezig; });
    K.groen = { kronen, grasStand: () => ({ vakken: grasVak.size, bezig: grasRest, pollen: grasPoel.concat(grasVer,grasVoet).reduce((n,q) => n + q.m.count,0) }), weg, autos: autos.length, MOD, D, N, HEG, mips, map, lijst: DE, ververs }; K.groen.alle = () => scene.children.filter(m => m.userData.groen); // voor de proefopstelling
  } });
}
