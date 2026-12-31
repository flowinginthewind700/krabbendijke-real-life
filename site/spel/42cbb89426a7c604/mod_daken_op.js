// DAKEN, OPBOUW: alles wat op een dak staat, op de gemeten plek (luchtopnamen 2024-2026 van 5 cm, hoogte uit laserpunten AHN5).
// Wordt door mod_daken.js aangeroepen als self.dakOp(K, D, gereedschap). Data in daken.json (gemaakt door src/daken_op.py):
//   raam   [x,y,z, hoek, helling, breedte, lengte, soort (0 dakraam, 1 lichtkoepel, 2 lichtstraat, 3 doorzichtige golfplaat), r,g,b kozijn]
//   zon    [x,y,z, hoek, helling, breedte, lengte, kolommen, rijen, liggend, zwart, opstand, kantel]
//   schoor [x,y,zvoet,ztop, hoek, breedte, diepte, soort (0 steen, 1 gepleisterd, 2 zink, 3 kap met punt), r,g,b, potten, dakhoogte aan de lage kant, aan de hoge kant, r,g,b van de steen]
//   pijp   [x,y,z, hoogte, dikte, soort (0 doorvoer, 1 rookgas met kap, 2 schotel), r,g,b, hoek]
//   kapel  [x,y,z (midden voorkant op het dakvlak), hoek, helling, breedte, voorhoogte, diepte, soort (0 plat, 1 punt), wang rgb, boei rgb, dak rgb, ruiten, daklaag]
// Elk ding heeft een grove vorm (tot 260 m op de telefoon, 700 m op de computer) en details die alleen dichtbij getekend worden (45 en 150 m).
// Alle maten in cm, hoeken in duizendsten van een radiaal; hoek = richting van de goot (u), omhoog langs het dak = een kwartslag linksom.
'use strict';
self.dakOp = async (K, D, { blok, maal, Bouw, LGn }) => {
  const { adem } = K, L = Object.fromEntries('glad paneel zwartpaneel steen bitumen ovh poly ruitglas matglas beton'.split(' ').map(n => [n, LGn(n)])), cm = v => v / 100, mr = v => v / 1000;
  const elk = async (naam, f) => { const d = D[naam]; if (!d) return; const { a, b } = d; for (let i = 0, n = 0; i < a.length; i += b) { f(a.subarray(i, i + b)); if (++n % 120 === 0) await adem(); } };
  // assenstelsel op een dakvlak: a langs de goot, b langs de helling omhoog, c loodrecht op het dak
  const as_ = (x, y, z, hoek, hel) => { const rx = Math.cos(hoek), ry = Math.sin(hoek), ox = -ry, oy = rx, ch = Math.cos(hel), sh = Math.sin(hel); return (a, b, c) => [x + rx * a + ox * (b * ch - c * sh), y + ry * a + oy * (b * ch - c * sh), z + b * sh + c * ch]; };
  // blok op dat assenstelsel: zijkanten en bovenkant; boven = null laat de bovenkant weg
  const kist = (B, P, a0, b0, a1, b1, c0, c1, k, laag = L.glad, boven = k, lb = laag) => {
    const z = maal(k, .82);
    B.vier(P(a0, b0, c0), P(a1, b0, c0), P(a1, b0, c1), P(a0, b0, c1), k, laag); B.vier(P(a1, b0, c0), P(a1, b1, c0), P(a1, b1, c1), P(a1, b0, c1), z, laag); B.vier(P(a1, b1, c0), P(a0, b1, c0), P(a0, b1, c1), P(a1, b1, c1), k, laag); B.vier(P(a0, b1, c0), P(a0, b0, c0), P(a0, b0, c1), P(a0, b1, c1), z, laag);
    if (boven) B.vier(P(a0, b0, c1), P(a1, b0, c1), P(a1, b1, c1), P(a0, b1, c1), boven, lb); };
  const vlak = (B, P, a0, b0, a1, b1, c, k, laag = L.glad) => B.vier(P(a0, b0, c), P(a1, b0, c), P(a1, b1, c), P(a0, b1, c), k, laag);
  // ring (lijst) met buitenmaat en binnenmaat
  const ring = (B, P, a0, b0, a1, b1, d, c, k) => { vlak(B, P, a0, b0, a1, b0 + d, c, k); vlak(B, P, a0, b1 - d, a1, b1, c, k); vlak(B, P, a0, b0 + d, a0 + d, b1 - d, c, k); vlak(B, P, a1 - d, b0 + d, a1, b1 - d, c, k); };
  const buis = (B, x, y, z0, z1, r, k, n = 7, dop = true, r1 = r) => { const q = [], w = []; for (let i = 0; i <= n; i++) { const h = i / n * Math.PI * 2, c = Math.cos(h), s = Math.sin(h); q.push([x + c * r, y + s * r, z0]); w.push([x + c * r1, y + s * r1, z1]); } for (let i = 0; i < n; i++) { B.vier(q[i], q[i + 1], w[i + 1], w[i], maal(k, .8 + .25 * Math.cos((i + .5) / n * 6.283 - 3.6)), L.glad); if (dop && i % 2 === 0 && i + 2 <= n) B.vier([x, y, z1], w[i], w[i + 1], w[i + 2] || w[0], k, L.glad); } };
  const LOOD = [168, 170, 172].map(v => v * .92), WIT = [240, 239, 235], GLAS = [62, 70, 77], ALU = [150, 152, 154];

  // ---------- dakramen, lichtkoepels, lichtstraten
  await elk('raam', q => {
    const x = cm(q[0]), y = cm(q[1]), z = cm(q[2]), w = cm(q[5]) / 2, h = cm(q[6]) / 2, s = q[7], k = [q[8], q[9], q[10]], B = blok(x, y, 100, s === 0 ? 1 : 0), P = as_(x, y, z, mr(q[3]), mr(q[4]));
    if (s === 0) { const V = blok(x, y); vlak(V, P, -w, -h, w, h, .05, k); vlak(V, P, -w + .065, -h + .065, w - .065, h - .065, .062, GLAS, L.ruitglas); // // tuimelvenster: gootstuk van lood, verhoogd kozijn, glas verdiept
      ring(B, P, -w - .09, -h - .1, w + .09, h + .08, .13, .045, maal(k, .75)); vlak(B, P, -w - .09, -h - .24, w + .09, -h - .1, .05, LOOD);
      kist(B, P, -w, -h, w, h, .0, .105, k, L.glad, null); ring(B, P, -w, -h, w, h, .065, .105, k); vlak(B, P, -w + .065, -h + .065, w - .065, h - .065, .088, GLAS, L.ruitglas);
      B.vier(P(-w + .065, h - .065, .088), P(w - .065, h - .065, .088), P(w - .065, h - .1, .104), P(-w + .065, h - .1, .104), maal(k, .6), L.glad);
    } else if (s === 3) { vlak(B, P, -w, -h, w, h, .03, k, L.poly); // doorzichtige golfplaat tussen de andere platen
    } else if (s === 1) { // lichtkoepel op een opstand
      kist(B, P, -w, -h, w, h, 0, .24, WIT, L.glad, null); ring(B, P, -w - .03, -h - .03, w + .03, h + .03, .09, .25, WIT); const i = Math.min(w, h) * .42, t = .25 + Math.min(.26, Math.min(w, h) * .4), g = [214, 222, 226], a = w - .06, b = h - .06;
      B.vier(P(-a, -b, .25), P(a, -b, .25), P(a - i, -b + i, t), P(-a + i, -b + i, t), g, L.matglas); B.vier(P(a, -b, .25), P(a, b, .25), P(a - i, b - i, t), P(a - i, -b + i, t), g, L.matglas); B.vier(P(a, b, .25), P(-a, b, .25), P(-a + i, b - i, t), P(a - i, b - i, t), g, L.matglas); B.vier(P(-a, b, .25), P(-a, -b, .25), P(-a + i, -b + i, t), P(-a + i, b - i, t), g, L.matglas); vlak(B, P, -a + i, -b + i, a - i, b - i, t, g, L.matglas);
    } else { // lichtstraat: gebogen, in vakken met profielen
      const lang = w >= h, l = lang ? w : h, d = lang ? h : w, V = lang ? P : (a, b, c) => P(-b, a, c), n = 6; kist(B, V, -l, -d, l, d, 0, .2, WIT, L.glad, null); const p = j => { const a = Math.PI * j / n; return [-d * Math.cos(a), .2 + d * .55 * Math.sin(a)]; }, m = Math.max(1, Math.round(l * 2 / 1.1)), g = [218, 224, 226];
      for (let j = 0; j < n; j++) { const [b0, c0] = p(j), [b1, c1] = p(j + 1); B.vier(V(-l, b0, c0), V(l, b0, c0), V(l, b1, c1), V(-l, b1, c1), g, L.matglas); for (let i = 0; i <= m; i++) { const a = -l + (l * 2 - .06) * i / m; B.vier(V(a, b0, c0 + .015), V(a + .06, b0, c0 + .015), V(a + .06, b1, c1 + .015), V(a, b1, c1 + .015), ALU, L.glad); } }
      for (const e of [-1, 1]) for (let j = 0; j < n; j++) { const [b0, c0] = p(j), [b1, c1] = p(j + 1); B.vier(V(e * l, 0, .2), V(e * l, b0, c0), V(e * l, b1, c1), V(e * l, b1, c1), g, L.matglas); }
    }
  });
  // Een veld bestaat uit afzonderlijke rijen rekken. De hoek hoort bij
  // één rij, ook als het dossier het hele veld in één rechthoek beschrijft.
  // Een negatieve opstelhoek staat voor gekoppelde oost-westparen.
  await elk('zon', q => {
    const x=cm(q[0]), y=cm(q[1]), z=cm(q[2]), W=cm(q[5])/2, H=cm(q[6])/2;
    const nk=q[7], nr=q[8], lig=q[9], zw=q[10], op=cm(q[11]), kt=mr(q[12]);
    const B=blok(x,y), P0=as_(x,y,z,mr(q[3]),mr(q[4])), ck=Math.cos(kt), sk=Math.abs(Math.sin(kt));
    const laag=zw?L.zwartpaneel:L.paneel, k=zw?[28,30,34]:[27,34,52], rand=zw?[40,41,43]:[170,172,174], d=.035;
    // Sommige oudere rijen zijn al opgemeten als losse stroken. Behoud
    // zowel die stroken als de bestaande vlakken op een schuin dak.
    const paar=kt<0 && !q[4] && nk>=2 && !(nk%2);
    const aantal=paar?nk:kt>0 && !q[4] && H>1.09 && nr>1?nr:1;
    const eenheid=v=>{const l=Math.hypot(...v)||1;return v.map(t=>t/l)};
    for(let j=0;j<aantal;j++){
      const w=paar?W/nk:W, h=paar?H:H/aantal;
      const dx=paar?-W+w*(2*j+1):0, dy=paar?0:-H+h*(2*j+1);
      const teken=j%2===0?1:-1;
      const P=paar?
        (a,b,c)=>P0(dx+a*ck-c*sk*teken,b,op+(w+a*teken)*sk+c*ck):
        kt?(a,b,c)=>P0(a,dy+b*ck-c*sk,op+(b+h)*sk+c*ck):
        (a,b,c)=>P0(a,b,op+c);
      const a=P(-w,-h,d), b=P(w,-h,d), c=P(w,h,d), e=P(-w,h,d);
      const N=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], M=[e[0]-a[0],e[1]-a[1],e[2]-a[2]];
      const nn=eenheid([N[1]*M[2]-N[2]*M[1],N[2]*M[0]-N[0]*M[2],N[0]*M[1]-N[1]*M[0]]);
      const R=eenheid(lig?M:N), i=B.nr, kol=paar?1:nk, rij=paar?nr:nr/aantal;
      const uv=lig?[[0,0],[0,kol],[rij,kol],[rij,0]]:[[0,0],[kol,0],[kol,rij],[0,rij]];
      [a,b,c,e].forEach((p,t)=>B.punt(p[0],p[1],p[2],nn,R,uv[t][0],uv[t][1],-1,-1,k,laag));
      B.zes(i,i+1,i+2,i,i+2,i+3);
      kist(B,P,-w,-h,w,h,0,d,rand,L.glad,null);
      if(paar){
        // Tussen twee gelijke hellingen ligt de lage nokkap.
        if(teken===1){
          const top=op+2*w*sk, r=w*(1-ck)+.008;
          kist(B,P0,dx+w-r,-h,dx+w+r,h,top-.026,top+.011,[78,81,84]);
        }
        for(const s of [-1,1]){
          const voet=P0(dx+w*teken*ck,s*h,.02);
          B.vier(P(-w,s*h,0),P(w,s*h,0),voet,voet,[86,89,92],L.glad);
        }
      }else if(kt){
        const rug=dy+h*ck;
        B.vier(P(w,h,0),P(-w,h,0),P0(-w,rug,.02),P0(w,rug,.02),[120,122,124],L.glad);
        for(const s of [-1,1]){
          const voet=P0(s*w,rug,.02);
          B.vier(P(s*w,-h,0),P(s*w,h,0),voet,voet,[110,112,114],L.glad);
        }
      }
    }
  });
  // ---------- schoorstenen
  await elk('schoor', q => {
    const x = cm(q[0]), y = cm(q[1]), z0 = cm(q[2]), z1 = cm(q[3]), w = cm(q[5]) / 2, d = cm(q[6]) / 2, s = q[7], k = [q[8], q[9], q[10]], n = q[11], zl = cm(q[12]), zu = cm(q[13]), B = blok(x, y), F = blok(x, y, 100, 1), P = as_(x, y, 0, mr(q[4]), 0), H = z1 - z0;
    const pot = (a, b, z, r, h, kl) => { const p = P(a, b, 0); buis(F, p[0], p[1], z, z + h, r, kl, 7, true, r * .86); };
    // loodslabben: laag aan voor- en achterkant, in treden met de helling mee opzij
    const slab = (w, d, top) => { const e = .012, W = w + e, G = d + e, h = .13, a = Math.min(zl + h, top), c = Math.min(zu + h, top), Q = (x, y, z) => P(x, y, z), n = 3;
      F.vier(Q(-W, -G, zl - .1), Q(W, -G, zl - .1), Q(W, -G, a), Q(-W, -G, a), LOOD, L.glad); F.vier(Q(W, G, zu - .1), Q(-W, G, zu - .1), Q(-W, G, c), Q(W, G, c), LOOD, L.glad);
      for (let i = 0; i < n; i++) { const y0 = -G + 2 * G * i / n, y1 = -G + 2 * G * (i + 1) / n, za = zl + (zu - zl) * i / n, zb = zl + (zu - zl) * (i + 1) / n, t = Math.min(Math.max(za, zb) + .09, top); for (const s of [-1, 1]) F.vier(Q(s * W, s > 0 ? y0 : y1, (s > 0 ? za : zb) - .1), Q(s * W, s > 0 ? y1 : y0, (s > 0 ? zb : za) - .1), Q(s * W, s > 0 ? y1 : y0, t), Q(s * W, s > 0 ? y0 : y1, t), LOOD, L.glad); } };
    if(q[0]===-4548 && q[1]===132762 && s===3){
      // Dorpsstraat 146. Vier open beugels onder de zinken piramide.
      // Gebruik de gemeten voet, breedte en top van de bestaande schoorsteen.
      const e=z1-.676,kop=z1-.317,ijzer=[53,54,55],zink=[87,95,95];
      kist(B,P,-w*.86,-d*.86,w*.86,d*.86,z0,e,k,L.glad,null);
      slab(w*.86,d*.86,e);
      kist(B,P,-w*.91,-d*.91,w*.91,d*.91,e,e+.062,zink);
      for(const u of [-1,1])for(const v of [-1,1]){
        const a=w*.676*u,b=d*.676*v;
        kist(B,P,a-.021,b-.021,a+.021,b+.021,e+.044,kop,ijzer);
        const p=P(a,b,0);
        buis(F,p[0],p[1],e+.104,e+.185,.043,ijzer,7,true,.028);
      }
      kist(B,P,-w,-d,w,d,kop-.03,kop+.02,ijzer);
      const T=P(0,0,z1-.097),h=[P(-w,-d,kop+.019),P(w,-d,kop+.019),P(w,d,kop+.019),P(-w,d,kop+.019)];
      for(let i=0;i<4;i++)B.vier(h[i],h[(i+1)%4],T,T,maal(zink,[1,.92,1,.92][i]),L.glad);
      buis(B,x,y,z1-.121,z1,.039,ijzer,8,true,.011);
      return;
    }
    if (s === 3) { // gemetselde voet met een puntkap van zink of lood
      const st = [q[14], q[15], q[16]], e = Math.max(z1 - .34, Math.max(zl, zu) + .12); kist(B, P, -w * .9, -d * .9, w * .9, d * .9, z0, e, st, L.steen, null); slab(w * .9, d * .9, e); kist(B, P, -w, -d, w, d, e, e + .05, maal(k, 1.06), L.glad, null); const T = P(0, 0, Math.max(z1, e + .2)), h = [P(-w, -d, e + .05), P(w, -d, e + .05), P(w, d, e + .05), P(-w, d, e + .05)]; for (let i = 0; i < 4; i++) B.vier(h[i], h[(i + 1) % 4], T, T, maal(k, [1, .94, 1, .94][i]), L.glad); return; }
    const plaat = z1 - (n ? .22 : .02), kl = s === 0 ? L.steen : L.glad; kist(B, P, -w, -d, w, d, z0, plaat - .07, k, kl, null);
    // loodstrook waar het dak tegen de schoorsteen loopt
    if (s < 2) slab(w, d, plaat - .2);
    if (s === 0) kist(F, P, -w - .025, -d - .025, w + .025, d + .025, plaat - .2, plaat - .07, maal(k, .95), L.steen, null); // uitkragende laag
    kist(B, P, -w - .06, -d - .06, w + .06, d + .06, plaat - .07, plaat, s === 2 ? k : [188, 186, 180], L.beton, s === 2 ? k : [196, 194, 188], L.beton); if (s < 2) vlakOnder(F, P, w + .06, d + .06, plaat - .07);
    const lang = w >= d, l = lang ? w : d; for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (i / (n - 1) - .5) * 2 * (l - .16), kp = s === 0 && i % 2 === 0 ? [178, 128, 102] : [150, 150, 148]; pot(lang ? t : 0, lang ? 0 : t, plaat, .1, .22 + .05 * (i % 2), kp); }
  });
  function vlakOnder(B, P, w, d, z) { B.vier(P(-w, d, z), P(w, d, z), P(w, -d, z), P(-w, -d, z), [110, 108, 104], L.glad); }
  // ---------- pijpen, rookgasafvoer, schotels
  await elk('pijp', q => {
    const x = cm(q[0]), y = cm(q[1]), z = cm(q[2]), h = cm(q[3]), r = cm(q[4]) / 2, s = q[5], k = [q[6], q[7], q[8]], B = blok(x, y, 100, 1);
    if (s === 2) { const a = mr(q[9]), c = Math.cos(a), e = Math.sin(a); buis(B, x, y, z - .1, z + h, .025, [120, 122, 124], 5); const m = [x + c * .12, y + e * .12, z + h + .1], P = as_(...m, a + Math.PI / 2, -1.05), n = 10; for (let i = 0; i < n; i++) { const f = i / n * 6.283, g = (i + 1) / n * 6.283; B.vier(P(0, 0, -.06), P(Math.cos(f) * r, Math.sin(f) * r, 0), P(Math.cos(g) * r, Math.sin(g) * r, 0), P(Math.cos(g) * r, Math.sin(g) * r, 0), k, L.glad); } return; }
    buis(B, x, y, z - .15, z + h - .05, r, k, 7, false); buis(B, x, y, z + h - .09, z + h, r * 1.45, maal(k, .92), 7, true, r * 1.2); if (s === 1) buis(B, x, y, z - .12, z + .12, r * 1.9, LOOD, 7, true, r * 1.05); });
  // ---------- dakkapellen die in de landelijke 3D-gebouwen ontbreken
  await elk('kapel', q => {
    const x = cm(q[0]), y = cm(q[1]), z = cm(q[2]), hoek = mr(q[3]), hel = mr(q[4]), w = cm(q[5]) / 2, H = cm(q[6]), dp = cm(q[7]), s = q[8], wang = [q[9], q[10], q[11]], boei = [q[12], q[13], q[14]], dak = [q[15], q[16], q[17]], n = q[18], ld = q[19], B = blok(x, y), F = blok(x, y, 100, 1), P = as_(x, y, z, hoek, 0), th = Math.tan(hel); // b = naar achteren (horizontaal), c = omhoog
    const rb = .17, f = .06, voet = .1; // boeiboord, uitstek opzij, borstwering
    // wangen: van de dakhelling tot onder het dakje
    for (const e of [-1, 1]) { const a = e * w, l = Math.min(dp, H / th), top = H - rb, m = Math.min(l, top / th), Q = [P(a, 0, -.05), P(a, m, m * th), P(a, m, top), P(a, 0, top)]; if (e > 0) B.vier(Q[0], Q[1], Q[2], Q[3], wang, L.glad); else B.vier(Q[0], Q[3], Q[2], Q[1], wang, L.glad); } // begin bij Q[0]: Q[1] en Q[2] vallen op een steil dak samen
    // voorkant: kozijn met ruiten
    const y0 = -.0, k0 = voet, k1 = H - rb - .03, W = w - .1; B.vier(P(-w, y0, -.06), P(w, y0, -.06), P(w, y0, k0), P(-w, y0, k0), wang, L.glad); B.vier(P(-w, y0, k1), P(w, y0, k1), P(w, y0, H - rb), P(-w, y0, H - rb), wang, L.glad); for (const e of [-1, 1]) B.vier(P(e < 0 ? -w : W, y0, k0), P(e < 0 ? -W : w, y0, k0), P(e < 0 ? -W : w, y0, k1), P(e < 0 ? -w : W, y0, k1), wang, L.glad);
    B.vier(P(-w, y0 - .05, k0 - .03), P(w, y0 - .05, k0 - .03), P(w, y0, k0 + .01), P(-w, y0, k0 + .01), LOOD, L.glad);
    const g = 2 * W / n; for (let i = 0; i < n; i++) { const a0 = -W + g * i, a1 = a0 + g, r = .06, di = .05, V = (a, b, c) => P(a, b, c); // kozijnhout om elke ruit
      for (const [p, u, v, t] of [[a0, k0, a1, k0 + r], [a0, k1 - r, a1, k1], [a0, k0 + r, a0 + r, k1 - r], [a1 - r, k0 + r, a1, k1 - r]]) F.vier(V(p, y0 + .012, u), V(v, y0 + .012, u), V(v, y0 + .012, t), V(p, y0 + .012, t), WIT, L.glad);
      B.vier(V(a0, y0 + di + .012, k0), V(a1, y0 + di + .012, k0), V(a1, y0 + di + .012, k1), V(a0, y0 + di + .012, k1), WIT, L.glad); B.vier(V(a0 + r, y0 + di, k0 + r), V(a1 - r, y0 + di, k0 + r), V(a1 - r, y0 + di, k1 - r), V(a0 + r, y0 + di, k1 - r), GLAS, L.ruitglas);
      F.vier(V(a0 + r, y0 + .012, k0 + r), V(a1 - r, y0 + .012, k0 + r), V(a1 - r, y0 + di, k0 + r), V(a0 + r, y0 + di, k0 + r), maal(WIT, .8), L.glad); F.vier(V(a1 - r, y0 + di, k1 - r), V(a1 - r, y0 + .012, k1 - r), V(a0 + r, y0 + .012, k1 - r), V(a0 + r, y0 + di, k1 - r), maal(WIT, .5), L.glad);
      // achter het glas, per ruit verschillend en vast: rolgordijn, overgordijnen opzij, vitrage of een donkere kamer. Met de glaslaag, dan spiegelt de ruit er gewoon overheen
      const h = Math.abs(i * 7 + q[0] + q[1] * 3) % 8, ga = a0 + r, gb = a1 - r, gk = [[208, 200, 184], [178, 170, 160], [150, 122, 100], [218, 214, 206]][Math.abs(q[0] + q[1]) % 4];
      const doek = (p, v, lo, hi, kl) => F.vier(V(p, y0 + di - .004, lo), V(v, y0 + di - .004, lo), V(v, y0 + di - .004, hi), V(p, y0 + di - .004, hi), kl, L.ruitglas);
      if (h === 0 || h === 5) doek(ga, gb, k1 - r - (h ? .5 : .28), k1 - r, [198, 192, 180]);
      else if (h < 4) for (const e of h === 3 ? [-1] : [-1, 1]) { const br = (gb - ga) * (h === 2 ? .16 : .24), van = e < 0 ? ga : gb - br; for (let j = 0; j < 3; j++) doek(van + br * j / 3, van + br * (j + 1) / 3, k0 + r, k1 - r, maal(gk, [1, .74, .9][j])); }
      else if (h === 4) { const br = (gb - ga) / 8; for (let j = 0; j < 8; j++) doek(ga + br * j, ga + br * (j + 1), k0 + r, k0 + r + (k1 - k0 - 2 * r) * .62, maal([176, 176, 172], j % 2 ? .84 : 1)); } }
    if (s === 0) { const l = Math.min(dp + .05, H / th + .02), u = .12; // plat dakje met boeiboord rondom
      const zij = (a0, b0, a1, b1) => B.vier(P(a0, b0, H - rb), P(a1, b1, H - rb), P(a1, b1, H + .03), P(a0, b0, H + .03), boei, L.glad), A = w + f; zij(-A, -u, A, -u); zij(A, -u, A, l); zij(-A, l, -A, -u);
      B.vier(P(-A, -u, H + .03), P(A, -u, H + .03), P(A, l, H + .03), P(-A, l, H + .03), dak, L.bitumen); B.vier(P(A, -u, H - rb), P(-A, -u, H - rb), P(-A, y0, H - rb), P(A, y0, H - rb), maal(boei, .7), L.glad);
      for (const e of [-1, 1]) B.vier(P(e * A, l * (e > 0 ? 1 : 0) - (e < 0 ? u : 0), H - rb), P(e * A, l * (e < 0 ? 1 : 0) - (e > 0 ? u : 0), H - rb), P(e * w, l * (e < 0 ? 1 : 0) - (e > 0 ? u : 0), H - rb), P(e * w, l * (e > 0 ? 1 : 0) - (e < 0 ? u : 0), H - rb), maal(boei, .7), L.glad);
    } else { const t = Math.min(w * .9, 1.3), u = .15, A = w + .1, l0 = H / th, l1 = (H + t) / th, o = H - rb + .04, nok = H + t; // puntdakje met pannen
      B.vier(P(-w, y0, H - rb), P(w, y0, H - rb), P(0, y0, nok - .06), P(0, y0, nok - .06), wang, L.glad);
      B.vier(P(-A, l0, o), P(-A, -u, o), P(0, -u, nok), P(0, l1, nok), dak, ld); B.vier(P(A, -u, o), P(A, l0, o), P(0, l1, nok), P(0, -u, nok), dak, ld);
      for (const e of [-1, 1]) B.vier(P(e < 0 ? -A : 0, -u, e < 0 ? o - .14 : nok - .14), P(e < 0 ? 0 : A, -u, e < 0 ? nok - .14 : o - .14), P(e < 0 ? 0 : A, -u, e < 0 ? nok + .03 : o + .03), P(e < 0 ? -A : 0, -u, e < 0 ? o + .03 : nok + .03), boei, L.glad); }
  });
};
