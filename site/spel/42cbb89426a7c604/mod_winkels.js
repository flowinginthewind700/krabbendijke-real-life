// WINKELS EN STRAATSPULLEN rond het plein en de Dorpsstraat: winkelnamen, borden, luifels, vlaggen, plantenbakken,
// reclameborden, de muziektent en wat er verder los op de stoep staat. Alles staat als gegevens in data/winkels/*.json
// (plek, maat, richting, bron); src/winkels_prep.py maakt daar winkels.json van. Afgelezen van de straatfoto's van
// Mapillary en de luchtfoto's; de foto's zelf worden nergens als plaatje gebruikt.
// Vaste vormen gaan in de gedeelde bakken (K.bak), alle opschriften samen in een doek: een materiaal, een paar meshes.
'use strict';
MODS.push({ naam: 'winkels', data: ['winkels.json'], async bouw(K, [D]) {
  if (!D || !D.items) return;
  const { THREE, scene } = K, IT = D.items;
  const KL = new Map(), kl = h => { let k = KL.get(h); if (!k) KL.set(h, k = K.kleuren([h])[0]); return k; };
  const grond = (x, y) => { const h = K.hoogte(x, y); return h === null || h === undefined ? 1.2 : h; };
  const BOTS = [], bots = pts => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; BOTS.push(a[0] * 100 | 0, a[1] * 100 | 0, b[0] * 100 | 0, b[1] * 100 | 0); } };
  let zaad = 1; const toeval = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;

  // ---------- een plaatselijk stelsel: a = naar rechts (gezien van voren), z = omhoog boven de grond, o = naar voren
  const stelsel = (ox, oy, rx, ry, nx, ny, g) => {
    const F = { x: ox, y: oy, r: [rx, ry], n: [nx, ny], g };
    F.kaart = (a, o) => [ox + rx * a + nx * o, oy + ry * a + ny * o];
    F.P = (a, z, o) => K.P3(ox + rx * a + nx * o, oy + ry * a + ny * o, g + z);
    F.N = (a, z, o) => { const l = Math.hypot(a, z, o) || 1; return K.N3((rx * a + nx * o) / l, (ry * a + ny * o) / l, z / l); };
    return F;
  };
  const stelselVan = d => {
    if (d.gevel) {
      const [[ax, ay], [bx, by]] = d.gevel, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, s = typeof d.s === 'number' ? d.s : 0, x = ax + ux * s, y = ay + uy * s;
      const r=(d.schuin||0)*Math.PI/180,u=ux*Math.cos(r)-uy*Math.sin(r),v=ux*Math.sin(r)+uy*Math.cos(r),o=d.afstand||0;
      return stelsel(x + uy*o, y - ux*o, u, v, v, -u, d.maaiveld ?? grond(x + uy * .5, y - ux * .5));
    }
    const k = (d.k || 0) * Math.PI / 180, nx = Math.sin(k), ny = Math.cos(k);
    return stelsel(d.x, d.y, -ny, nx, nx, ny, grond(d.x, d.y));
  };

  // ---------- vaste vormen
  const bak = (F, m, ver) => K.bak(F.x, F.y, m, ver ? 2 : 1, true);
  const vlak = (B, F, p, N, k, s = 1) => { const q = p.map(v => F.P(v[0], v[1], v[2])), w = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]) / s, h = Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]) / s; B.vier(q[0], q[1], q[2], q[3], F.N(N[0], N[1], N[2]), [0, 0, w, h], k); };
  const kist = (B, F, a0, a1, z0, z1, o0, o1, k, s = 1) => {
    vlak(B, F, [[a0, z0, o1], [a1, z0, o1], [a1, z1, o1], [a0, z1, o1]], [0, 0, 1], k, s); vlak(B, F, [[a1, z0, o0], [a0, z0, o0], [a0, z1, o0], [a1, z1, o0]], [0, 0, -1], k, s);
    vlak(B, F, [[a1, z0, o1], [a1, z0, o0], [a1, z1, o0], [a1, z1, o1]], [1, 0, 0], k, s); vlak(B, F, [[a0, z0, o0], [a0, z0, o1], [a0, z1, o1], [a0, z1, o0]], [-1, 0, 0], k, s);
    vlak(B, F, [[a0, z1, o1], [a1, z1, o1], [a1, z1, o0], [a0, z1, o0]], [0, 1, 0], k, s); if (z0 > .02) vlak(B, F, [[a0, z0, o0], [a1, z0, o0], [a1, z0, o1], [a0, z0, o1]], [0, -1, 0], k, s);
  };
  // veelhoekige zuil of kegel om (a, o): straal r0 onder, r1 boven; deksel = bovenkant dicht, bodem = onderkant dicht
  const zuil = (B, F, a, o, z0, z1, r0, r1, n, k, { fase = 0, deksel = false, bodem = false, s = 1 } = {}) => {
    const p = (i, r, z) => { const h = fase + i * 2 * Math.PI / n; return [a + Math.cos(h) * r, z, o - Math.sin(h) * r]; };
    for (let i = 0; i < n; i++) {
      const h = fase + (i + .5) * 2 * Math.PI / n, helling = (r0 - r1) / Math.max(.01, z1 - z0);
      vlak(B, F, [p(i, r0, z0), p(i + 1, r0, z0), p(i + 1, r1, z1), p(i, r1, z1)], [Math.cos(h), helling, -Math.sin(h)], k, s);
      if (deksel) vlak(B, F, [p(i, r1, z1), p(i + 1, r1, z1), [a, z1, o], [a, z1, o]], [0, 1, 0], k, s);
      if (bodem) vlak(B, F, [p(i + 1, r0, z0), p(i, r0, z0), [a, z0, o], [a, z0, o]], [0, -1, 0], k, s);
    }
  };
  const bol = (B, F, a, z, o, r, k, n = 7, plat = 1) => { const L = 4; for (let j = 0; j < L; j++) { const h0 = -Math.PI / 2 + j * Math.PI / L, h1 = h0 + Math.PI / L; zuil(B, F, a, o, z + Math.sin(h0) * r * plat, z + Math.sin(h1) * r * plat, Math.cos(h0) * r, Math.cos(h1) * r, n, k, { fase: j * .4 }); } };
  const stang = (F, m, p, q, d, k, ver) => K.staaf(bak(F, m, ver), [...F.kaart(p[0], p[2]), F.g + p[1]], [...F.kaart(q[0], q[2]), F.g + q[1]], d, k);

  // ---------- alle opschriften op een doek

  // Houd de afmetingen van bestaande letters bij nieuwe zaken zo lang mogelijk
  // intact. Vrije vakken boven en naast hoge borden blijven bruikbaar. De
  // tekeningen blijven onderling acht texels uit elkaar.
  const vakken = new Map();
  const vraag = (w,h,teken) => ({breed:w,hoog:h,teken});
  const indeel = () => {
    const vak=[...vakken.values()].sort((a,b)=>b.hoog-a.hoog||b.breed-a.breed);
    const grens=K.mobiel?2048:4096;
    let schaal=K.mobiel?.78:1;
    // Vrije rechthoeken kunnen deels over elkaar liggen. Een geplaatst bord
    // snijdt alle overlappende rechthoeken bij. Houd alleen maximale vakken.
    const pas=(breedte,hoogte)=>{
      const vrij=[{l:0,t:0,r:breedte,b:hoogte}];
      let onder=0;
      const voeg=(l,t,r,b)=>{
        if(r-l<24||b-t<24)return;
        for(let i=vrij.length-1;i>=0;i--){
          const q=vrij[i];
          if(l>=q.l&&t>=q.t&&r<=q.r&&b<=q.b)return;
          if(l<=q.l&&t<=q.t&&r>=q.r&&b>=q.b)vrij.splice(i,1);
        }
        vrij.push({l,t,r,b});
      };
      const snij=[];
      for(const v of vak){
        const w=v.w+8,h=v.h+8;
        let x=breedte,y=hoogte;
        for(const q of vrij){
          if(q.r-q.l<w||q.b-q.t<h)continue;
          if(q.t<y||q.t===y&&q.l<x){x=q.l;y=q.t}
        }
        if(y===hoogte)return null;
        const r=x+w,b=y+h;
        for(let i=vrij.length-1;i>=0;i--){
          const q=vrij[i];
          if(q.r<=x||q.b<=y||q.l>=r||q.t>=b)continue;
          snij.push(q);vrij.splice(i,1);
        }
        for(const q of snij){
          if(q.l<x)voeg(q.l,q.t,x,q.b);
          if(q.t<y)voeg(q.l,q.t,q.r,y);
          if(q.r>r)voeg(r,q.t,q.r,q.b);
          if(q.b>b)voeg(q.l,b,q.r,q.b);
        }
        snij.length=0;
        v.x=x+4;v.y=y+4;onder=Math.max(onder,b);
      }
      return {w:breedte,h:Math.max(128,Math.ceil(onder/64)*64),schaal};
    };
    for(let i=0;i<36;i++){
      let nodig=0,breed=2048;
      for(const v of vak){
        const s=Math.min(schaal,(grens-8)/v.breed,(grens-8)/v.hoog);
        v.w=Math.max(16,Math.round(v.breed*s));v.h=Math.max(16,Math.round(v.hoog*s));
        nodig+=(v.w+8)*(v.h+8);breed=Math.max(breed,v.w+8);
      }
      let beste=null;
      for(let b=256*Math.ceil(breed/256);b<=grens;b+=256){
        const h=beste?Math.min(grens,64*Math.floor((beste.w*beste.h-1)/(64*b))):grens;
        if(b*h<nodig)continue;
        const r=pas(b,h);
        if(r){beste=r;if(nodig/(r.w*r.h)>.955)break}
      }
      if(beste)return pas(beste.w,beste.h);
      schaal=Math.min(schaal*.975,schaal*grens*Math.sqrt(.933/nodig));
    }
    throw new Error('Te veel uithangborden voor het winkeldoek');
  };

  const LETTER = { vetcursief: 'italic 900 {}px "Arial Black",Arial,sans-serif', zwaar: '900 {}px "Arial Black",Arial,sans-serif', smal: '700 {}px "Arial Narrow","Roboto Condensed",Arial,sans-serif', serif: '700 {}px Georgia,serif', rond: '700 {}px "Trebuchet MS",Verdana,sans-serif', sier: 'italic 700 {}px "Segoe Script","Brush Script MT",cursive' };
  const omtrek = (g, vorm, w, h) => {
    g.beginPath();
    if (vorm === 'rond') g.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 1, 0, 0, 7);
    else if (vorm === 'afgerond') { const r = h * .45; g.moveTo(1, 1); g.lineTo(w - r, 1); g.arcTo(w - 1, 1, w - 1, r, r); g.arcTo(w - 1, h - 1, w - r, h - 1, r); g.lineTo(1, h - 1); g.closePath(); }
    else if (vorm === 'sierlijst') {
      const t=h*.47;
      g.moveTo(t,0);g.lineTo(w-t,0);
      g.bezierCurveTo(w-t,h*.29,w,h*.18,w,h*.5);g.bezierCurveTo(w,h*.82,w-t,h*.71,w-t,h);
      g.lineTo(t,h);g.bezierCurveTo(t,h*.71,0,h*.82,0,h*.5);g.bezierCurveTo(0,h*.18,t,h*.29,t,0);g.closePath();
    }
    else g.rect(0, 0, w, h);
  };
  const schrijf = (g, t, font, px, mx, my, breed, kleur, lijn) => {
    g.font = (LETTER[font] || LETTER.zwaar).replace('{}', Math.round(px)); g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(t).width, f = Math.min(1, breed / Math.max(1, m));
    g.save(); g.translate(mx, my); g.scale(f, 1); if (lijn) { g.lineJoin = 'round'; g.lineWidth = px * .2; g.strokeStyle = lijn; g.strokeText(t, 0, 0); } g.fillStyle = kleur; g.fillText(t, 0, 0); g.restore();
  };
  // De opschriften worden eenmalig uit tekst en lijnen opgebouwd. Het
  // stelsel van elk embleem is onafhankelijk van resolutie en schermafstand.
  const tekenMerk = (g, merk, w, h, d) => {
    const vlakje = (breedte, hoogte) => g.scale(w/breedte,h/hoogte);
    const vlak = (kleur,x,y,b,a) => {g.fillStyle=kleur;g.fillRect(x,y,b,a)};
    const pad = (s,k,l=0) => {
      const p=new Path2D(s);if(l){g.strokeStyle=k;g.lineWidth=l;g.stroke(p)}else{g.fillStyle=k;g.fill(p)}
    };
    const rond = (x,y,rx,ry,k,l=0,r=0) => {
      g.beginPath();g.ellipse(x,y,rx,ry,r,0,Math.PI*2);
      if(l){g.strokeStyle=k;g.lineWidth=l;g.stroke()}else{g.fillStyle=k;g.fill()}
    };
    // Uitlijnen op de zichtbare letters, ook op een telefoon zonder Windows-lettertypen.
    const tekst = (t,x,y,b,a,k,f='700 92px Arial,sans-serif',lijn=0) => {
      g.save();g.font=f;g.textAlign='left';g.textBaseline='alphabetic';
      const m=g.measureText(t), H=(m.actualBoundingBoxAscent||67)+(m.actualBoundingBoxDescent||0);
      g.translate(x,y);g.scale(b/Math.max(1,m.width),a/H);
      if(lijn){g.strokeStyle=k;g.lineWidth=lijn;g.strokeText(t,0,m.actualBoundingBoxAscent||67)}
      g.fillStyle=k;g.fillText(t,0,m.actualBoundingBoxAscent||67);g.restore();
    };
    const tand = (x,y,f,links='#147aba',rechts='#ed714b') => {
      g.save();g.translate(x,y);g.scale(f,f);
      pad('M41 6 C32 13 29 23 32 31 C21 43 27 64 39 76 Q32 98 23 99 C14 99 -3 44 2 19 Q5 -6 41 6',links);
      pad('M38 6 C47 13 50 23 47 31 C58 43 52 64 40 76 Q47 98 56 99 C65 99 82 44 77 19 Q74 -6 38 6',rechts);
      g.restore();
    };
    const praktijk=(x,y,f) => {
      g.save();g.translate(x,y);g.scale(f,f);tand(0,0,1.05);
      tekst('tandartspraktijk',100,15,279,35,'#1579b5','bold 92px Georgia,serif',1.8);
      tekst('krabbendijke',100,57,211,34,'#e57452','92px Georgia,serif',1);g.restore();
    };
    const fietsem= (x,y,r,k) => {
      rond(x,y,r,r,k,r*.128);
      vlak(k,x-r*.35,y-r*.46,r*.095,r*.29);vlak(k,x-r*.35,y-r*.25,.73*r,.08*r);
      pad('M'+(x-r*.41)+' '+(y-.035*r)+'h'+(.82*r)+'l'+(-.41*r)+' '+(.75*r)+'Z',k);
    };
    const normaal='92px Arial,sans-serif',serif='92px Georgia,serif';
    g.lineJoin='round';g.lineCap='round';
    const smal='900 96px Impact,Arial Narrow,Arial,sans-serif', dik='900 92px Segoe UI Black,Arial Black,Arial,sans-serif';
    const krab=(x,y,b,k='#424455',rand='#e7e8ee')=>{
      g.save();g.translate(x,y);g.scale(b/220,b/220);
      const vorm=p=>{pad(p,rand,3.8);pad(p,k)};
      for(let j=0;j<2;j++){
        g.save();if(j){g.translate(220,0);g.scale(-1,1)}
        vorm('M56 87 Q8 87 9 58 Q20 73 66 75 Z');
        vorm('M58 93 Q21 98 32 112 Q39 100 77 99 Z');
        vorm('M66 98 Q34 109 43 116 Q50 107 83 105 Z');
        vorm('M59 85 Q22 86 23 104 Q27 94 70 95 Z');
        vorm('M56 77 Q5 74 19 47 Q25 61 67 65 Z');
        vorm('M47 64 Q5 50 30 27 Q34 47 58 47 Z');
        vorm('M36 58 Q30 47 43 26 L58 34 Q50 44 52 63 Z');
        vorm('M43 31 Q55 -2 88 9 L68 18 L90 20 Q86 33 67 38 Q51 38 43 31');
        rond(98,37,8,7.8,rand);rond(98,37,6.1,6.2,k);g.restore();
      }
      vorm('M49 81 Q43 54 74 42 L91 40 Q96 49 103 41 L116 41 Q123 49 129 40 L148 43 Q176 56 171 81 C145 101 117 107 110 107 C103 107 75 101 49 81');
      pad('M76 53 Q56 59 59 78 L72 86','#c3c6d1',2.4);g.restore();
    };
    const broodje=(x,y,r,groen=false)=>{
      g.save();g.translate(x,y);g.scale(r/100,r/100);g.rotate(-.083);
      rond(1,63,102,17,'rgba(9,7,5,.44)');
      rond(0,40,89,29,'#ba6e3f');rond(0,31,86,17,'#fac081');
      for(const [z,k] of [[20,'#602f23'],[11,'#823827'],[4,'#f9b152'],[-6,'#891c15'],[-12,'#f6dcc0']]){
        rond(0,z,91,12,k);
        for(let i=0;i<8;i++)rond(-78+i*21+Math.sin(i+z)*4,z+4+Math.cos(i+z)*3,15,7,k);
      }
      for(let i=0;i<9;i++)rond(-85+21*i,-20+Math.cos(i*3)*4,16,10,i%2?'#75924d':'#899b42');
      pad('M-93 -27 Q-100 -79 0 -81 Q96 -79 94 -26 C64 -15 -63 -14 -93 -27',groen?'#d7a260':'#c77d42');
      rond(0,-54,78,22,'#eca663');
      for(let i=0;i<26;i++)rond(Math.cos(i*6.83)*(.5+Math.sin(i)**2)*50,-49+16*Math.sin(i*1.76),4,1.9,'#ffe4a8',0,i*.7);g.restore();
    };
    const kop=(x,y,r)=>{
      g.save();g.translate(x,y);g.scale(r/100,r/100);
      rond(0,34,88,27,'#b3a896');rond(-6,29,79,22,'#f6f4ee');rond(54,-6,25,24,'#ece8df',9);
      pad('M-58 -24 Q-52 38 -13 38 L19 38 Q53 35 58 -24 Z','#d9d3c4');
      rond(0,-23,59,23,'#fffaf1');rond(0,-24,52,16,'#6c3725');rond(2,-24,45,13,'#462215');g.restore();
    };
    const pleinwit='#fffaf1';
    switch(merk){
      case 'habanier':case 'habus':case 'ttrend':case 'trendwand':{
        const groen='#74b744',gras='#82c647',pruim='#58417d',blauw='#346594',wit='#fbfcfb';
        const ha=(x,y,b,h)=>{
          g.save();g.translate(x,y);g.scale(b/260,h/116);
          // Twee brede initialen met een groene groeipunt rechtsboven.
          pad('M1 109 L17 7 H58 L52 46 H106 L113 7 H154 L139 109 H97 L103 70 H48 L42 109 Z',pruim);
          pad('M132 108 L195 7 H228 L258 108 H216 L203 54 L174 108Z',pruim);
          pad('M182 41 Q195 15 230 6 Q246 4 257 1 Q248 36 208 38 Q195 38 183 49 Q206 23 233 16 Q204 19 182 41',groen);
          g.restore();
        };
        if(merk==='ttrend'||merk==='trendwand'){
          if(merk==='ttrend'){vlakje(93,415);g.translate(0,415);g.rotate(-Math.PI/2)}
          else vlakje(415,93);
          vlak(blauw,0,0,415,93);
          tekst('terras',11,30,158,35,wit,'800 92px Arial,sans-serif');
          for(let i=0;i<5;i++)for(let j=0;j<5;j++)rond(183+7.61*i,31+7.61*j,1.52,1.52,'#add5eb');
          tekst('&',185,32,28,30,wit,'bold 92px Georgia,serif');
          tekst('trends',227,28,175,37,wit,'800 92px Arial,sans-serif');
        }else if(merk==='habanier'){
          vlakje(98,410);vlak(wit,0,0,98,410);
          g.save();g.translate(98,0);g.rotate(Math.PI/2);
          ha(52,5,131,55);
          tekst('HA',21,69,34,13,pruim,'900 92px Arial,sans-serif');
          tekst('Hoveniers',65,69,136,14,groen);
          vlak(groen,21,89,181,1.5);
          g.restore();
          pad('M21 302 Q30 284 92 306 L81 351 Q53 338 32 352 Z',pruim);
          pad('M-3 399 Q6 362 74 343 Q75 302 101 276 Q109 389 46 393 L30 412 L13 413 Q52 360 89 335 Q43 356 11 405 Z',groen);
        }else{
          vlakje(330,161);vlak('#edf0ee',0,0,330,161);
          pad('M0 91 Q42 90 84 128 Q129 152 183 134 Q147 106 151 89 Q180 21 93 0 Q168 47 131 90 Q96 132 0 76 Z',pruim);
          pad('M-5 138 Q68 97 149 127 Q147 68 90 2 Q157 28 174 88 Q185 125 181 160 H124 Q79 121 -5 151Z',gras);
          pad('M283 155 Q255 120 275 67 Q281 45 291 39 Q273 89 302 101 Q315 104 334 97 L334 147 Q306 154 283 155',groen);
          ha(191,34,54,23);
          tekst('HA Hoveniers',182,61,73,6.6,pruim);
          vlak(groen,183,71,72,1.2);
        }
        break;
      }
      case 'vlieteah':{
        // Blauwe hoek boven de fietsen, van beide zijden afleesbaar.
        // De losse handgeschreven letters houden hun vorm op mobiel.
        vlakje(226,294);
        const wit='#f4f7f3';
        vlak('#189ad0',0,0,226,294);
        g.lineCap='round';g.lineJoin='round';
        pad('M76 102 Q76 36 181 28 Q192 59 170 100 L90 102',wit,4.2);
        pad('M124 58 C117 48 101 58 99 71 C97 86 110 86 121 72 M126 55 L120 83 M145 42 L137 82 M140 67 C154 49 164 51 160 67 L156 82',wit,6.1);
        pad('M72 120 C62 145 38 192 61 184 Q76 178 82 166 M42 146 Q63 137 93 136',wit,7.3);
        pad('M105 142 C84 134 68 200 94 189 C105 184 118 155 108 145 C107 163 119 165 130 153',wit,7.8);
        pad('M157 144 C136 132 115 196 139 185 Q150 178 160 153 C152 178 147 222 130 233 C120 241 116 238 116 235 Q134 225 169 178',wit,7.5);
        pad('M192 135 C171 126 152 188 176 182 C189 179 201 147 195 140 Q195 154 207 149',wit,7.9);
        break;
      }
      case 'vlietewand':case 'vlieteposter':{
        // De drie koffiebekers verwijzen naar de wisselende affiches
        // aan de snelwegkant. Er zijn geen prijzen overgenomen.
        const klein=d.beeld==='vlieteposter',b=klein?142:316;
        vlakje(b,200);
        vlak('#f2f0e9',0,0,b,200);vlak('#277eac',7,7,b-14,186);
        const kop=(x,y,s,k)=>{
          g.save();g.translate(x,y);g.scale(s,s);
          rond(4,5,39,39,'#18567d');rond(0,0,39,39,'#f4f1e7');
          pad('M17 0 Q46 -5 40 14 Q35 27 17 20',k,5);
          rond(-2,1,29,29,k);rond(-2,1,24,24,'#764328');
          rond(-5,0,17,19,'#c08351');
          pad('M-3 15 Q-23 0 -12 -9 Q-5 -14 -3 -5 Q6 -16 10 -6 Q16 0 -3 15','#f4e4cb');
          g.restore();
        };
        if(klein){
          kop(69,89,1.31,'#dee3df');
          rond(102,156,15,12,'#b06127');rond(105,153,13,9,'#db9247');
          vlak('#f6f3eb',24,170,86,3);
        }else{
          vlak('#205d8a',7,137,302,56);
          kop(76,78,.863,'#d7e5ef');kop(162,122,1.17,'#e1cdc2');kop(252,74,.918,'#efca72');
          for(const [x,y,t] of [[43,135,-.6],[111,42,.5],[171,53,-.2],[205,161,.3],[260,152,-.89]]){
            rond(x,y,6,9,'#5d3527',0,t);rond(x-1,y,1,7,'#b77946',0,t);
          }
          vlak('#ededdd',18,21,92,3.8);vlak('#ededdd',18,30,61,2.4);
        }
        break;
      }
      case 'klaxo':{
        // De gele gevelplaat uit beide opnamen van Kerkpolder 8.
        // Alleen de leesbare merknaam, de kip en de productpictogrammen.
        vlakje(300,152);
        const inkt='#40291e',groen='#65733c',rood='#bb3422';
        vlak('#ead14b',0,0,300,152);
        pad('M1 34 L34 1 M1 49 L49 1 M1 70 L70 1 M1 76 L76 1 M1 81 L81 1',
            '#bda844',1.2);
        rond(12,11,6,6,groen);
        pad('M11 16 Q8 10 14 7 Q15 12 11 16','#dce096');
        pad('M160 53 L194 24 L227 52 M182 35 L184 44 M208 36 L206 44',groen,1.8);
        rond(194,34,2.7,3.8,groen);
        tekst('KLAXO',80,58,151,35,inkt,'92px Georgia,Times New Roman,serif');
        vlak('#a15031',85,99,142,1.8);
        // Wit verenkleed en rode kam van de haan.
        pad('M0 152 V123 Q4 99 30 88 Q40 85 47 93 Q54 104 44 117 Q43 132 58 152','#e1e1dc');
        pad('M4 140 Q11 111 34 99 Q20 114 23 139 L17 131 L13 146','#aaa9a1');
        pad('M27 86 Q22 75 30 82 L31 73 Q39 77 40 85 Q46 69 49 87 Q59 77 56 93 Q65 90 60 102 Q58 106 48 102 Q43 95 33 97 Q26 99 27 86',rood);
        pad('M40 89 Q54 86 55 102 L50 110 Q51 122 42 125 Q35 119 40 105 Q33 96 40 89','#a84d2d');
        pad('M54 98 L69 103 L54 107','#d38b30');
        rond(46,97,3.3,3.3,'#f1bb60');rond(47,97,1.8,1.8,inkt);
        rond(40,109,4.6,6.1,'#e1cdc2');
        vlak('#efe8c7',261,0,39,152);
        for(let i=0;i<4;i++){
          const y=8+35*i,k=['#5f4845','#7f898f','#d3a138','#ecedea'][i];
          vlak(k,266,y,28,29);
          rond(280,y+14,9,10,'#eee8df');
          rond(280,y+14,7,7,k);
          vlak('#594c40',274,y+13,12,2.6);
        }
        for(const x of [3,297])for(const y of [3,149])rond(x,y,1.5,1.5,'#827b65');
        break;
      }
      case 'geld':
        vlakje(100,100);
        for (const x of [37,63])rond(x,29,4.7,6.1,'#20201e');
        pad('M22 44 Q50 74 78 44','#211f1a',7.4);
        tekst('geldmaat',17,68,66,13,'#232221','800 90px Arial,sans-serif',1.8);
        break;
      case 'pinglas':
        vlakje(118,129);
        vlak('#ffd024',0,0,118,129);
        tekst('geldmaat',21,7,76,13,'#29271f','800 90px Arial,sans-serif',1.7);
        vlak('#d6a313',12,26,94,83);
        vlak('#ffd954',13,27,93,81);
        vlak('#504e44',15,29,89,79);
        vlak('#2e3031',16,30,87,76);
        vlak('#55575b',21,33,56,46);
        vlak('#191c20',22,34,54,44);
        vlak('#456580',25,37,48,38);
        vlak('#dda719',25,37,48,5);
        vlak('#324253',26,44,46,30);
        for(let i=0;i<4;i++){vlak('#9db0b1',27,51+i*6,7,2.4);vlak('#9db0b1',64,51+i*6,7,2.4)}
        for(const y of [42,56]){vlak('#aaa9a1',81,y,18,6);vlak('#1d2325',82,y+1,16,3)}
        vlak('#859972',83,58,14,1.3);
        vlak('#595657',25,84,47,10);vlak('#191e21',26,85,45,6);
        for(let i=0;i<4;i++)for(let j=0;j<4;j++)vlak(i===3?['#aa3b33','#ddae32','#a6a396','#578950'][j]:'#b4b1a9',79+i*5.2,75+j*4,4.4,3);
        break;
      case 'stationhalte':
      case 'noordstraat': {
        vlakje(156,216);const k='#22356a';
        vlak('#e9e9e6',2,2,152,212);vlak(k,4,4,148,48);
        g.fillStyle='#eee';g.beginPath();g.roundRect(44,11,68,34,5);g.fill();
        vlak('#232636',53,17,50,18);vlak('#232636',52,32,53,4);
        for(let i=0;i<6;i++)vlak('#e8ecf1',55+i*8,19,6,9);
        for(let x of [62,94]){rond(x,36,4,4,'#232636');rond(x,36,1.5,1.5,'#ccc')}
        for(let y of [54,78,157]){vlak('#8c8e90',3,y,150,1.6);vlak('#c6c6c6',3,y+1.6,150,1.6)}
        for(let x of [42,79,116])vlak('#c8c8c7',x,81,1,76);
        if(merk==='stationhalte'){
          tekst('Station',54,61,48,11,'#212432');
          for(let i=0;i<3;i++){vlak('#71757d',10+i*37,86,24,3);for(let j=0;j<4;j++)vlak('#aaadaf',10+i*37,95+j*6,17,1.3)}
          tekst('ZONE',121,97,23,6,'#30343b');tekst('7757',119,111,27,9,'#30343b');
        }else tekst('Noordstraat',48,62,60,8,'#202635','600 90px Arial,sans-serif');
        tekst('door',12,173,46,15,'#648ab5','300 90px Arial,sans-serif');
        tekst('Zeeland',58,173,87,15,'#5781ad','700 90px Arial,sans-serif');
        tekst('connexxion',91,194,41,5,'#7896af','500 90px Arial,sans-serif');break;
      }
      case 'looff': {
        // De vier vlakken van de raamsticker, met getekend servies en pannen.
        vlakje(272,168);
        const licht='#dddede', inkt='#2b2829', grijs='#848183';
        const staal=(x,y,b,h,stops)=>{
          const a=g.createLinearGradient(x,y,x+b,y+h);
          stops.forEach((s,j)=>a.addColorStop(j/(stops.length-1),s));return a;
        };
        vlak(staal(0,0,54,110,['#87817f','#c6c2bf','#dddde0']),0,0,132,81);
        g.save();g.translate(6,23);g.rotate(-.16);
        g.shadowColor='#353336';g.shadowBlur=6;g.shadowOffsetY=3;vlak('#e6e5e9',0,0,114,52);
        g.shadowBlur=0;g.shadowOffsetY=0;g.shadowColor='transparent';
        pad('M0 0 H114 V22 Q68 31 0 20Z','#504b49');
        tekst('Cadeaubon',12,6,91,13,'#f2ede9','italic 800 90px Georgia,serif');
        tekst('de Looff',33,32,49,10,inkt,'800 92px Georgia,serif');g.restore();
        vlak(staal(178,26,75,47,['#615b5b','#9c9794','#443f3d']),140,0,132,81);
        for(let j=0;j<4;j++){
          const x=213+j*16;
          rond(x,17,7,19,'#cccac8',1.4);vlak('#c2bdbc',x-.75,35,1.5,17);rond(x,52,7,1.5,'#ddd',1);
        }
        for(let i=0;i<6;i++){
          rond(184,67-4*i,43,12,inkt);rond(184,65-4*i,43,12,licht);
          rond(184,64-4*i,36,9,grijs,1.2);
        }
        for(let x of [162,195]){
          rond(x+13,32,8,7,'#eae6e1',3);
          pad('M'+(x-16)+' 20q2 28 16 28t16-28Z',staal(x-16,0,32,0,[grijs,'#efecea','#afaba9']));
          rond(x,20,16,4,'#f2f1e9');rond(x,20,13,3,'#aea8a5');
        }
        g.save();g.beginPath();g.rect(0,86,132,82);g.clip();
        vlak(staal(7,84,49,32,['#87868a','#cdcbd0','#ecebed']),0,86,132,82);
        g.translate(66,133);g.rotate(-.45);
        const metaal=staal(-48,-14,98,8,[inkt,'#635f61','#151315','#48464a','#252426']);
        pad('M-46 -18L-42 33Q-19 47 39 38L46 -18Z',metaal);rond(0,-18,46,19,inkt);
        rond(0,-19,44,16,'#a8a6ac',2);
        for(let i=0;i<4;i++)rond(0,-17+i*3,40,14,i===3?'#8f8e93':'#4a4647',1.1);
        rond(-7,-22,35,9,staal(-28,-26,59,12,['#514c4c',licht,'#333133']));
        rond(-50,2,10,17,'#474345',4);rond(49,2,10,16,'#474345',4);g.restore();
        g.save();g.beginPath();g.rect(140,86,132,82);g.clip();
        vlak(staal(0,85,20,72,['#f2f1ef','#aaa5a5','#686566']),140,86,132,82);
        rond(198,107,48,18,licht,8,-.25);rond(248,132,96,23,inkt,0,-.196);
        rond(248,128,96,23,'#ede9ea',2,-.196);
        rond(250,133,81,18,staal(193,129,111,12,['#313034','#1a181b','#363336']),0,-.2);
        pad('M139 151L165 146 M153 165L275 159','#393637',6);g.restore();
        vlak('#eeeef1',132,0,7,168);vlak('#d8d6d3',0,81,272,4);
        break;
      }
      case 'mat':
        vlakje(300,54);
        for(let i=0;i<13;i++)vlak('rgba(203,210,207,.68)',.35,1+i*4,299.3,1.53);
        break;
      case 'crystal': {
        vlakje(300,54);const k='#eef2ea';
        g.strokeStyle=k;g.lineWidth=1.35;g.strokeRect(1,1,298,52);
        tekst('CHIN. IND. RESTAURANT',73,6,160,12,k,'700 90px Arial,sans-serif');
        tekst('CRYSTAL PALACE',44,25,218,21,k,dik,1.21);
        pad('M30 20L35 15H47L52 20L41 31Z M30 20H52 M35 15L41 31L47 15 M37 20L41 15L45 20',k,.68);
        // Getekende karakters blijven ook zichtbaar zonder Aziatische lettertypen.
        g.save();g.translate(8,6);
        for(let [x,y,b,h] of [[5,0,10,8],[1,11,8,9],[12,11,8,9]]){
          g.strokeStyle=k;g.lineWidth=1.61;g.strokeRect(x,y,b,h);vlak(k,x,y+h*.54,b,1.31);
        }
        g.translate(0,22);
        pad('M10 0L12 3M1 8V3H20V8M5 6H16V10H5ZM10 10L8 13M4 13H17V19H4Z',k,1.9);g.restore();
        g.save();g.translate(270,6);
        pad('M0 0L4 3M0 6L4 9M0 19L4 12M6 1H22M7 6H21V19H7ZM12 1V9L8 13M16 1V11H21M7 15H21',k,1.74);
        g.translate(0,22);
        pad('M4 0V20M0 5H8M1 15L4 6L8 12M9 2H21V5H9ZM9 8H21V11H9ZM15 0V11L11 16L21 20M8 13H22M19 11Q18 19 8 20',k,1.66);
        g.restore();break;
      }
      case 'rondgroen':{
        vlakje(100,100);
        for(let x of [38,46.6])rond(50,50,x,x,'#e4e6d6',2);
        // Het ronde groene uithangbord staat haaks op de hoek van het plein.
        rond(50,50,33,33,'#f3efe0');vlak('#214d37',0,40,100,21);
        pad('M50 14L53 24H64L55 30L58 40L50 34L41 40L45 30L36 24H47Z','#b63d2b');
        tekst('Heineken',6,42,88,16,'#f2efe9','900 92px Georgia,serif');
        pad('M31 68Q50 81 69 68','#276144',3);break;
      }
      case 'crystalglas': {
        vlakje(174,24);vlak('rgba(192,190,172,.31)',0,0,174,24);
        for(let x=0;x<174;x+=29) {
          g.save();g.translate(x,5);
          pad('M0 0H27V13H6V5H21V8H12 M1 0V17H29','rgba(182,160,95,.65)',1.34);g.restore();
        }
        break;
      }
      case 'flowershop':{
        vlakje(355,54);
        const roze='#bc5378',groen='#215d50';
        pad('M1 43Q16 34 29 38T53 40Q62 39 49 32Q39 25 61 11Q43 21 38 14M91 39C117 26 122 39 111 42Q106 47 128 46Q139 48 137 42C131 34 145 38 155 41C172 49 162 25 163 16Q165 10 174 7Q132 13 143 22Q146 25 151 21M152 29L178 22',roze,3.8);
        pad('M71 47Q73 29 94 13Q101 38 72 43M74 43Q53 35 56 24L66 25L71 15L78 22L83 11L87 18M72 29L72 22M61 29Q69 33 71 41',roze,2.1);
        pad('M56 48Q71 51 84 41Q84 47 99 50L83 51L75 48L64 53Z',groen);
        tekst('lowershop',172,5,178,42,groen,'italic 500 92px Segoe Script,Georgia,serif',2);
        break;
      }
      case 'calvijn':
      case 'calvijnplein':{
        const groot=merk==='calvijnplein';
        if(groot){
          vlakje(276,374);vlak('#dce7e6',0,0,276,374);
          pad('M0 215Q149 179 276 236V374H0Z','#68949b');
          pad('M0 304L276 232V374H0Z','#41767d');
          g.save();g.translate(18,45);g.scale(1.075,1.075);
        }else vlakje(225,136);
        g.save();g.translate(1,8);g.scale(.93,1);
        pad('M108 12 A60 60 0 1 0 104 110L92 85A36 36 0 1 1 93 34Z',groot?'#b4cece':'#eee8df');
        pad('M72 2A57 57 0 1 0 95 102L86 90A41 41 0 1 1 73 18Z','#834e68');
        rond(63.6,58.8,14.01,14.01,'#8f5a78');g.restore();
        g.save();g.translate(111,38);g.rotate(-.255);
        const k=groot?'#48243e':'#f3eeec';
        tekst('Calvijn',0,0,94,22,k,'800 91px Arial,sans-serif',1.67);
        tekst('College',0,25.6,105,24,k,'800 91px Arial,sans-serif',1.67);g.restore();
        if(groot){g.restore();tekst('Appelstraat',30,279,215,32,'#f1f0eb');}
        break;
      }
      case 'calvijndeur':{
        vlakje(545,44);
        pad('M0 0H43L38 19L0 33ZM545 44H502L518 9L545 28Z','#9a506b');
        pad('M0 33L38 19L32 44H0ZM545 0H511L518 9L545 28Z','#d4a681');
        tekst('Calvijn College',172,11,201,23,'#4e2f42','600 92px Arial,sans-serif');
        break;
      }
      case 'klimroosvlag':{
        vlakje(95,308);vlak('#f9faf9',0,0,95,308);
        g.save();g.translate(4,98);g.rotate(-Math.PI/2);
        tekst('DE',12,24,17,12,'#666870');
        tekst('KLIMROOS',2,3,88,17,'#646774');g.restore();
        pad('M0 115Q32 61 95 118V144H0Z','#e88b81');
        pad('M0 118Q55 141 95 106V178H0Z','#a7bb72');
        pad('M0 169L95 123V308H0Z','#f3c866');
        break;
      }
      case 'julianaschool':{
        vlakje(497,53);
        tekst('Julianaschool',1,5,494,46,'#783624','900 92px Arial,sans-serif',1.8);
        tekst('Julianaschool',0,2,494,46,'#f1693b','900 92px Arial,sans-serif',1.8);
        break;
      }
      case 'meiboom':{
        vlakje(330,36);tekst('de Meiboom',1.7,3.8,327,30,'rgba(22,18,17,.4)','900 92px Verdana,Arial,sans-serif',2.4);
        tekst('de Meiboom',.4,1.3,327,30,'#17171b','900 92px Verdana,Arial,sans-serif',2.4);
        break;
      }
      case 'klas':{
        vlakje(290,110);
        if(d.vorm==='lente'){
          for(let j=0;j<12;j++){
            const x=19+j*23,y=37+Math.sin(j*.68)*21+j*.92;
            rond(x,y,j===11?13:10.1,j===11?14:11,j===11?'#bb5358':j%2?'#eaead9':'#b0c794');
          }
          for(let a of [-1,1]){pad(`M${272+a*4} 57l${a*3} -10`,'#734539',1.2);rond(272+a*6,47,2,2,'#ac7655')}
        }else for(let j=0;j<18;j++){
          g.save();g.translate(20+j*13.9,22+Math.sin(j*.24)*34+(j%3)*26);g.rotate(-1.3+.19*j);
          pad('M0 2Q-22 -15 -10 3Q-7 12 0 5Q13 11 13 -4Q10 -7 0 2Z',j%3?'#d1d6d2':'#88a4a9');g.restore();
        }
        break;
      }
      case 'geerts':
      case 'schoen':
      case 'voeten':{
        const lig=merk==='geerts',donker=merk!=='schoen',goud='#efcc6b',bruin='#282026',k=donker?goud:bruin;
        if(lig)vlakje(445,40);
        else{vlakje(51,328);g.translate(51,0);g.rotate(Math.PI/2)}
        const l=lig?6:272,t=lig?2:6;
        g.save();g.translate(l,t);g.scale(1.11,1.036);
        pad('M31 9A14 14 0 1 0 10 29M32 17Q30 34 15 31L16 22Q17 14 12 13M16 24Q5 16 13 15Q19 13 21 6M16 25Q18 20 24 19H31',k,3.21);
        pad('M21 5Q27 -4 33 2Q32 8 21 5Z',k);g.restore();
        if(lig){
          tekst('GEERTS SCHOENEN',55,6,371,28,k,normaal,2.2);
        }else if(donker){
          tekst('PODOTHERAPIE',22,15,223,20,k,'bold 90px Arial,sans-serif');
        }else{
          tekst('SCHOEN-',31,7,171,15,k,'bold 90px Arial,sans-serif');
          tekst('REPARATIE',31,27,201,15,k,'bold 90px Arial,sans-serif');
        }
        break;
      }
      case 'hubo':
      case 'hubobord':{
        const kap=merk==='hubo',geel='#fac62e',inkt='#191a1d';
        const logo=(x,y,b,k)=>{
          g.save();g.translate(x,y);g.scale(b/152,b/152);
          pad('M4 78C28 36 42 -3 50 3C54 9 10 101 12 104C18 116 38 60 50 48L78 11C82 5 88 8 86 13Q40 77 42 116M9 85Q22 65 67 52',k,7.61);
          pad('M65 48Q40 104 79 48Q58 97 91 56Q116 26 112 18Q102 15 86 61C77 95 112 55 107 48C102 42 92 61 118 48C104 58 112 80 125 64C137 48 129 36 123 46Q117 55 142 44',k,7.28);
          pad('M54 91Q98 67 146 84Q104 80 52 105Z',k);
          g.restore();
        };
        if(kap){vlakje(340,142);logo(88,4,162,inkt)}
        else{
          vlakje(300,100);
          // Gestileerde gereedschappen in de twee zijvakken. Geen portret of fotoplaat.
          vlak('#d6d4ce',1,1,98,98);vlak('#d8d6d3',201,1,98,98);
          for(let x of [3,211,239,272])pad('M'+x+' 0l44 100','#b3b0ae',3);
          for(let y of [62,73,84]){vlak('#8c8783',2,y,97,8);vlak('#686361',2,y+7,97,2)}
          pad('M22 30H77V54H52L59 71H36L28 50H22ZM14 56H8V24H14Z',inkt);
          vlak('#b2a288',29,35,34,8);vlak('#5b5248',74,34,8,15);
          rond(249,56,35,32,'#696968');rond(249,56,31,29,geel);
          pad('M232 35Q261 29 269 52L262 66L234 73L220 58Z','#e7a623');
          rond(246,53,13,13,'#504e48');rond(246,53,9,9,'#92918b');
          vlak(inkt,99,0,102,100);logo(118,7,66,geel);
          tekst('Openingstijden',116,67,68,9,geel,'bold 90px Arial,sans-serif');
          for(let j=0;j<4;j++){vlak('#d7d2c7',119,81+j*4,15+j*2,.995);vlak('#d7d2c7',156,81+j*4,22-j,.995)}
          for(let x of [0,99,198,298])vlak('#323031',x,0,3,100);
        }
        break;
      }
      case 'hubohelpt':{
        vlakje(252,36);
        tekst('#Hubo',4,6,135,23,'#2f2922',normaal);
        tekst('helpt',140,6,107,28,'#242025','bold 92px Arial,sans-serif');break;
      }
      case 'verf':{
        vlakje(100,164);const kleuren=['#9d7167','#e7b78f','#e3c697','#e1d8b8','#9bb9a6','#a8b8cd','#5c808c'];
        vlak('#eeebe3',1,2,98,160);
        vlak('#2e3640',2,2,96,39);
        tekst('FLEXA',17,12,66,17,'#f8f6ec',dik);
        for(let i=0;i<7;i++)for(let j=0;j<5;j++){
          vlak(kleuren[i],5+13*i,47+22*j,12,21);vlak('rgba(255,255,255,'+(.136*j)+')',5+13*i,47+22*j,12,21);
        }break;
      }
      case 'reimerswaal':{
        vlakje(598,44);
        const k='#263f85',groen='#58a48a';
        rond(21.3,21.6,17.2,17.2,groen);
        pad('M3 20Q11 16 21 21T40 23L40 28Q30 30 20 26T3 25Z','#f4f6ef');
        vlak('#f4f6ef',20,4,1.52,36);
        tekst('Reimerswaal',42,11,153,19,k,'italic 700 92px Georgia,serif');
        for(const x of [201,397])vlak('#bab7b0',x,.1,1.8,43);
        tekst('verzekeringen & hypotheken',224,10,354,20,k,'600 92px Georgia,serif');
        break;
      }
      case 'regio':
      case 'regiolicht':{
        vlakje(100,186);
        const k='#ce4133';
        vlak(k,0,0,100,186);vlak('#f9f4f0',0,4,100,93);
        tekst('Regio',5,9,88,37,k,normaal,2);
        tekst('Bank',6,49,78,32,k,normaal,2);
        break;
      }
      case 'regioboven':{
        vlakje(170,52);
        vlak('#f5ece1',0,0,170,52);
        vlak('#c14031',142,0,28,52);
        tekst('RegioBank',7,8,129,33,'#b73328',normaal,2.1);
        break;
      }
      case 'regiodeur':{
        vlakje(115,100);rond(57,49,47,47,'#293657');
        for(let i=0;i<11;i++){const a=i*.45-.69;rond(58+31*Math.cos(a),62-31*Math.sin(a),1.53,1.53,'#e5e4d9')}
        rond(58,62,20,19,'#eee9df');
        tekst('25',43,50,31,20,'#293657','italic 92px Georgia,serif');break;
      }
      case 'zuidweg':
      case 'zuidvlag':{
        const haaks=merk==='zuidvlag';
        if(haaks){vlakje(71,193);g.translate(0,193);g.rotate(-Math.PI/2)}else vlakje(193,71);
        const geel='#e2b346',blauw='#253564';
        rond(113,38,77,32,blauw);
        rond(102,32,70,26,'#1f2c51');
        // Het handschrift op de ruiten, met de lange neerhaal van de Z en de g.
        pad('M6 22Q13 4 25 6L53 8Q53 11 43 15L14 38Q7 46 3 42C-1 35 27 31 44 43L68 55Q75 58 74 52',geel,5.3);
        tekst('uidweg',39,7,128,42,geel,'italic 700 90px Georgia,serif',2);
        tekst('kinderkleding',63,47,107,16,'#f8f6e5',normaal,1.25);
        break;
      }
      case 'casamia':{
        vlakje(206,65);
        const k='#f1ebe2',font='88px Georgia,serif';
        g.save();g.translate(102,109);const regel='PIZZERIA GRILLROOM';
        for(let i=0;i<regel.length;i++){
          if(regel[i]===' ')continue;
          g.save();g.rotate((i-(regel.length-1)*.5)*.064);
          tekst(regel[i],-2.6,-106,5.2,7,k,font);g.restore();
        }
        g.restore();rond(101,24,8,8,k,1.05);
        pad('M31 34Q57 19 93 23L93 29Q54 28 31 34Z','#4e9668');
        pad('M175 34Q151 19 111 23L111 29Q151 28 175 34Z','#b65846');
        tekst('CASA MIA II',23,41,160,20,k,font);break;
      }
      case 'piensbloem':case 'piensblad':{
        // Twee patronen van de etalage. De uitgesneden banen delen
        // hetzelfde kleine vak in het bestaande doek voor de borden.
        const zomer=merk==='piensbloem';
        vlakje(172,154);
        vlak(zomer?'#c75431':'#e3dfd1',0,0,172,154);
        const palette=zomer?['#ec9c5e','#f2d594','#a23731','#fab368','#da7738']:
          ['#c5b7a4','#97b4ab','#bbb59a','#a3bab7','#b8a595'];
        const groen=zomer?'#727240':'#85a79d';
        const punten=zomer?9:6;
        for(let j=0;j<punten;j++)for(let i=0;i<punten;i++){
          const a=7*i+11*j,x=(i+.52)*172/punten+Math.sin(a*7.31)*5.5;
          const y=(j+.37)*154/punten+Math.cos(a*4.77)*5;
          const hoek=a*1.776+.73,r=2.37+1.23*Math.sin(a*1.71);
          rond(x+5.33*Math.cos(hoek),y+5.33*Math.sin(hoek),2.28,5.6,groen,0,hoek-.773);
          if(!zomer){
            rond(x-2.36,y-2.51,2.24,5.84,palette[a%5],0,hoek);
            continue;
          }
          for(let n=0;n<5;n++){
            const t=n*1.256637+hoek;
            rond(x+r*Math.cos(t),y+r*Math.sin(t),r*.881,r*.583,palette[a%5],0,t);
          }
          rond(x,y,1.416,1.354,'#f9d99d');
        }
        break;
      }
      case 'piens':
      case 'piensmidden':{
        vlakje(216,54);
        if(merk==='piensmidden'){
          for(let [rij,x,y] of [['PIENS',40,8],['MODE',99,31]]){
            for(let i=0;i<rij.length;i++)tekst(rij[i],x+17*i,y,12,15,'#2f2929',dik,1.71);
          }
        }else for(let [rij,x] of [['PIENS',14],['MODE',158]]){
          tekst(rij[0],x,27,8,17,'#e1e3e1',smal,1.4);
          for(let i=1;i<rij.length;i++)tekst(rij[i],x+5+6.6*i,35,4.78,9,'#e1e3e1',smal);
        }
        break;
      }
      // Zeefdrukken op sectionaaldeuren en glas aan het plein van nr. 19.
      // Eigen paden en tekst in het bestaande bordendoek, ook voor kleine schermen.
      // Opschriften aan de Oostpolderweg. Auto's en contouren zijn paden in het
      // gemeenschappelijke bordendoek. Geen beeld- of contactgegevens uit de bron.
      case 'kjf':{
        vlakje(456,294);
        const licht='#bcc2cb',oranje='#d87c39',grijs='#888f9a';
        const verloop=g.createLinearGradient(0,0,0,294);
        for(const [v,k] of [[0,'#a35224'],[.224,'#242b3a'],[.5,'#111722'],[.807,'#222733'],[1,'#a84c19']])verloop.addColorStop(v,k);
        vlak(verloop,0,0,456,294);
        tekst('Autobedrijf',66,36,227,35,licht);
        tekst('KJF',303,37,77,31,oranje);
        pad('M76 182Q95 124 196 119C145 124 125 149 108 148Q86 151 76 182M76 183Q79 195 151 195Q105 201 78 193Z',licht);
        pad('M101 152Q148 166 171 136L193 123Q179 171 101 152M91 166L138 178L112 177Z',licht);
        pad('M123 191Q168 187 179 158C193 119 229 111 247 148C213 129 209 160 194 182Q185 201 156 194Q181 191 179 177Q172 169 143 187Z',licht);
        pad('M205 144C235 137 239 186 216 194Q210 196 191 192C229 195 222 149 205 144M246 140Q309 130 330 129Q281 144 272 161L235 175Z',licht);
        pad('M199 97Q265 88 298 116L364 116Q327 121 304 165Q291 184 226 184Q298 184 298 155L322 127L240 130L251 117Q268 125 281 116Q262 91 199 97M213 121L217 107Q240 99 255 110Q229 103 222 124Z',licht);
        pad('M310 101L366 99L350 111L327 112M341 132Q383 108 380 147Q375 183 342 181Q372 171 369 146Q363 124 341 132M320 168Q323 146 341 138L330 175L343 178L304 178Z',grijs);
        tekst('Inkoop en verkoop, reparatie en onderhoud',55,233,346,15,licht,'600 92px Arial,sans-serif');
        break;
      }
      case 'autohans':{
        vlakje(432,226);
        const grijs='#dedfd8',gr='#9caea6',aqua='#61d2be',d='#545d59';
        vlak(d,0,0,432,226);
        tekst('VERKOOP    •    IMPORT    •    INKOOP',44,21,339,15,grijs,'bold 90px Arial,sans-serif');
        pad('M98 54A75 75 0 0 0 41 181L57 163Q30 99 98 80Z',gr);
        pad('M92 93L71 96L55 120L43 124L49 154L55 155L55 166L71 166L71 156L101 156L101 93Z',aqua);
        pad('M98 98L74 101L66 119L100 120Z M97 143L69 143L71 149H97Z M53 128L70 131L75 136L55 135Z',d);
        pad('M103 54H126V118H154V54H178V205H153V140H126V205H103Z',grijs);
        pad('M183 78A72 72 0 0 1 184 182L183 151Q200 128 183 104Z',gr);
        tekst('AUTO',245,75,165,52,aqua,'900 90px Arial,sans-serif',4.2);
        tekst('HANS',220,136,172,49,grijs,'900 90px Arial,sans-serif',4.2);
        break;
      }
      case 'vanbeek':{
        vlakje(500,176);
        const donker='#383134',geel='#e8be58',roet='#27262a',licht='#ede2cc';
        vlak('#b5b4aa',0,0,500,176);
        pad('M0 8L304 3L285 44H0Z M309 13H500V44H297Z M284 48H500V79H265Z M333 83H500V114H315Z',geel);
        pad('M396 126L494 114L500 171L407 176Z',roet);
        tekst('P. van Beek',23,13,246,27,donker,'italic 90px Georgia,serif');
        tekst('Autobedrijf',326,18,119,23,donker,'italic bold 90px Georgia,serif');
        tekst('Doe-het-zelf garage',295,52,189,22,donker,'italic 90px Georgia,serif');
        tekst('Poetsbedrijf',344,86,125,23,donker,'italic bold 90px Georgia,serif');
        g.save();g.translate(41,54);
        for(let i=0;i<2;i++){
          const lak=i?'#b9b8ae':'#707f90';
          rond(92,64,87,6,donker);
          pad('M3 52L10 34L42 25L74 7Q94 1 152 6L177 24L183 51L169 56H8Z',lak);
          pad('M8 37L43 25L74 6Q111 1 152 6L166 17L85 20L40 32Z M48 24H80L122 16L109 32L46 37Z','#526475');
          pad('M33 36L64 32L59 38L34 40Z M4 39L23 38L21 43H4Z',licht);
          pad('M15 44L45 42L47 50L12 52Z M129 37L183 29L178 31L138 38Z',roet);
          for(const x of [68,158]){rond(x,50,13,15,roet);rond(x,50,7,9,'#929493')}
          g.translate(129,45);g.scale(1.05,1);
        }
        g.restore();break;
      }
      case 'stolk':{
        vlakje(383,202);
        const inkt='#2a2a27';
        for(const [x,h] of [[145,47],[155,39],[165,34],[175,47],[185,66],[195,59],[205,49],[215,40],[225,36],[235,45]]){
          vlak(inkt,x,98-h,7.36,h);vlak('#bab7ac',x+1,101-h,1.4,h-6);
          pad('M'+x+' 98l3.68 6 3.68 -6Z',inkt);
        }
        tekst('Stolk Orgels',48,119,288,53,inkt,'600 88px Arial,sans-serif');
        break;
      }
      case 'kwastwerk':{
        vlakje(390,124);const grijs='#404552',blauw='#253765';
        pad('M283 9l42 19 -7 13 -42 -20Z M303 35l-5 11 8 6 -4 9',grijs,2.4);
        tekst('HOUTMAN',49,56,294,39,blauw,'bold 90px Arial,sans-serif');
        break;
      }
      case 'hartlijn':{
        vlakje(252,77);
        const grijs='#454a48';
        pad('M0 35H13L18 10L22 59L26 30L31 48L35 25L38 64L43 32H68L73 41L77 29L81 35L141 35L150 26L153 45L157 39L161 63L166 15L172 38L181 35L186 42L190 28L193 34H209Q208 15 225 28Q239 11 248 30Q247 40 225 55L209 35',grijs,2.7);break;
      }
      case 'sportauto':
      case 'sportembleem':{
        const los=merk==='sportembleem';
        vlakje(los?94:354,94);
        const k=los?'#329ac1':'#d7dce0';
        if(!los){
          pad('M184 65L237 44Q271 27 329 31L341 49L331 64H276L234 73L213 77Z','#465564');
          pad('M233 50Q288 16 337 37L273 42L243 51Z M210 59L236 56L226 62H206Z M295 54L323 48L318 53L298 57Z','#d4e4ea');
          rond(255,67,13,11,'#181e24');rond(319,56,10,11,'#181e24');
        }
        pad('M18 10H51L43 32Q39 39 20 39L20 30H30L33 19H15Z M55 10H77Q89 15 76 25L65 26L75 41H62L52 21H66L67 18H52Z',k);
        pad('M14 48Q26 42 39 49Q55 40 74 47C71 82 49 90 44 87C22 83 21 68 14 48Z',k);
        break;
      }
      case 'goudglas':{
        vlakje(304,85);const blauw='#378abc',goud='#b7a05f';
        for(const [x,y,k] of [[19,13,blauw],[31,13,goud],[19,25,goud],[31,25,blauw]])vlak(k,x,y,10,10);
        pad('M206 70L258 17L292 54Q301 74 284 74H217Z M83 57H213L199 70H83Z',blauw);
        pad('M259 9H296V45Z',goud);break;
      }
      case 'deleeuw':{
        vlakje(438,250);
        const wijn='#882042',m='#702541',licht='#fbf6ef',inkt='#191a23';
        pad('M30 166L438 182V250H67Z',wijn);
        pad('M0 62Q64 110 112 250H0Z',inkt);
        pad('M0 58Q67 96 114 250M1 47Q55 77 91 119','#b6acad',2);
        for(let i=0;i<36;i++){
          const t=i/36,x=t*134-20*t*t,y=59+91*t+100*t*t;
          g.save();g.translate(x,y);g.rotate(-.8+.51*(1-t));vlak('#d1c9c4',-6,-1.7,11,3.55);g.restore();
        }
        // Heraldische leeuw in de brede bovenhelft en de schuine rits links.
        pad('M194 83Q191 76 208 64L209 56C194 59 184 50 190 36Q199 24 193 18Q182 28 186 14C204 4 200 25 194 36C185 51 203 54 206 45L202 38L209 40L207 33L213 34Q208 23 217 22L211 16L220 17Q223 12 231 17L242 14L239 21L247 24L243 31L232 30L244 37L239 40L233 36L230 42L242 45L248 37L255 39L251 43L258 47L247 51L253 58L247 61L235 53L228 52L226 62L238 57L246 63L239 75L245 80L231 80L234 67L220 71L219 64L206 75L211 81Z',m,1.8);
        tekst('De Leeuw',157,86,254,45,m,'500 90px Arial,sans-serif',1.8);
        tekst('B E D R I J F S K L E D I N G',158,142,250,17,'#646061','90px Arial,sans-serif');
        tekst('Sterk in uitstraling',238,203,177,19,licht,'90px Arial,sans-serif');
        break;
      }
      case 'smid':{
        vlakje(325,190);const blauw='#154e8f';
        tekst('SMID',84,12,157,39,blauw);
        tekst('SCHILDERS & ADVIESBUREAU',18,61,291,15,blauw,'600 88px Arial,sans-serif');
        pad('M17 141L74 129L64 122L85 114L191 95L145 114L299 112L141 130L190 167L81 136L70 133Z',blauw);
        break;
      }
      case 'versteeg':{
        vlakje(448,186);const k='#214986';
        for(const y of [0,155]){
          const x=y===0?39:170;
          for(let i=0;i<8;i++){
            const l=x+i*8.15;
            pad('M'+l+' '+y+'h'+(i===7?29:3.86)+'l20 30h-'+(i===7?29:3.86)+'Z',k);
          }
        }
        pad('M102 95H164V35H145Z M170 35H185L221 95H170Z M102 100H164V159H143Z M171 100L201 159H171Z',k);
        vlak(k,36,95,374,2);
        tekst('FA',33,102,81,48,k,'900 90px Arial,sans-serif',2.45);
        tekst('ERSTEEG',183,102,235,49,k,'900 90px Arial,sans-serif',2.6);
        break;
      }
      case 'geenparkeren':{
        vlakje(96,96);
        rond(48,48,48,48,'#eee9df');
        rond(48,48,39,39,'#c63024',11);
        tekst('P',35,27,29,39,'#243146');
        pad('M20 20L76 76','#c63024',7);break;
      }
      case 'sinke':{
        vlakje(166,490);
        const blauw='#194c93',zwart='#252b36';
        vlak(zwart,1,1,164,58);
        tekst('Oostpolderweg',13,9,140,12,'#eff0ea','550 90px Arial,sans-serif');
        tekst('20',53,26,60,28,'#eff0ea');
        g.save();g.translate(151,477);g.rotate(-Math.PI/2);
        tekst('Sinke',0,-43,169,44,blauw,'900 92px Arial,sans-serif',2);
        tekst('Elektro',188,-43,210,44,zwart,'900 92px Arial,sans-serif',2);
        pad('M169 -107C113 -141 128 -40 181 -71Q157 -73 153 -96Q151 -112 169 -107 M240 -76C287 -53 283 -139 222 -114C249 -118 265 -73 240 -76',blauw);
        rond(186,-103,5,4,blauw);rond(221,-82,5,4,blauw);
        g.restore();break;
      }
      case 'fancit':{
        vlakje(370,396);
        const paars='#573a74',licht='#edeae6',f='bold 92px Georgia,serif';
        pad('M161 395Q324 317 263 196Q247 164 247 147L208 107L248 132L240 114L253 130L251 107L258 130L264 112L263 133Q281 131 319 156Q280 144 274 158Q255 194 370 308V396Z',licht);
        rond(100,50,31.8,31.8,paars);
        pad('M83 81Q113 68 96 47L95 40L87 33L96 37L94 31L99 37L99 29L102 36L105 32L104 37Q116 40 122 45Q108 41 106 46Q101 52 118 72L116 84L83 84Z','#e7e5df');
        tekst('Fancit',140,28,157,42,paars,f,1.35);
        tekst('®',302,23,11,11,paars,f);
        for(const [t,x,y,b] of [['ICT IS ALS ADEMEN.',69,141,238],['JE WILT ER NIET OVER',52,169,268],['NADENKEN.',115,197,143]]){
          tekst(t,x,y,b,18.3,paars,'92px Georgia,serif',1.25);
        }
        tekst('fancit.nl',155,346,75,13.4,paars,'92px Georgia,serif',.9);
        break;
      }
      case 'fancitsticker':{
        vlakje(98,69);vlak('#eeebe3',0,0,98,69);
        vlak('#533575',0,13,51,56);vlak('#dc753d',51,13,47,56);vlak('#ed8f42',51,0,47,10);
        rond(8,6,4.6,4.6,'#533575');tekst('Fancit',15,3,28,7,'#533575','bold 92px Georgia,serif');
        for(let i=0;i<5;i++)for(let j of [9,56]){
          vlak('#ded6d3',j,21+i*6,2,2);
          vlak('#f3eaec',j+4,21+i*6,16+(i*7+j)%14,1.42);
        }
        break;
      }
      case 'gebrbril':{
        vlakje(350,82);
        const k='#337779',f='bold italic 92px Georgia,serif';
        tekst('Gebr. Bril',93,9,164,29,k,f);
        tekst('Lood-, zink- en koperwerken',28,44,297,18,k,f);
        break;
      }
      case 'brilspandoek':{
        vlakje(265,118);
        const k='#354657',f='bold italic 92px Georgia,serif';
        vlak('#b5ad92',0,0,265,118);
        for(let i=0;i<5;i++){
          const x=i*56;
          const glans=g.createLinearGradient(x-4,0,x+50,0);
          glans.addColorStop(0,'#5d594d');glans.addColorStop(.52,i%2?'#b8b4ad':'#c7ac85');
          glans.addColorStop(.82,'#e1ddc2');glans.addColorStop(1,'#716142');
          vlak(glans,x,0,54,118);
          for(let j=0;j<4;j++)vlak('#65544255',x,18+26*j,54,2);
        }
        vlak('#e6e1d7',0,0,265,10);vlak('#f8f6f0',43,29,181,86);
        tekst('Gebr. Bril',86,34,72,13,k,f);
        tekst('Lood-, zink- en koperwerken',55,50,122,9,k,f);
        tekst('Dakbedekking',84,62,54,7,k,f);
        pad('M150 76L188 41Q193 35 205 39C218 43 219 59 208 58Q201 57 202 47','#9e4338',2.45);
        pad('M45 77H178V49H196V82M178 50L191 62V82','#254781',2.2);
        tekst('www.gebrbril.nl',79,89,109,14,k,f);
        for(let j=0;j<7;j++)for(let y of [5,114])rond(4+j*42.7,y,1.5,1.5,'#4e4b45');
        break;
      }
      case 'zwprevent':{
        vlakje(374,399);
        const k='#191b1d';
        pad('M0 204L260 318V399H0Z','#232427');
        pad('M150 31L156 31L154 40L150 45ZM170 31H180L164 67H155ZM171 67H180L178 57ZM186 31H194L208 67H200ZM202 31H210L224 67H216ZM219 31H226L223 44Z',k);
        tekst('Zuid West Prevent',87,78,204,21,k,'italic bold 90px Arial,sans-serif');
        tekst('P E S T   C O N T R O L   S O L U T I O N S',116,103,145,5.9,k);
        // Getekende muis van de geprinte deur.
        const vacht=g.createRadialGradient(204,200,7,231,184,107);
        vacht.addColorStop(0,'#846656');vacht.addColorStop(.31,'#695247');
        vacht.addColorStop(.74,'#473831');vacht.addColorStop(1,'#231d19');
        pad('M222 240Q225 202 205 183Q183 161 187 152L174 129L180 118Q210 125 218 146Q221 161 237 175Q250 192 254 259Q269 311 243 326L213 303L194 237Z',vacht);
        pad('M210 186Q212 216 185 231L168 233L162 240L183 239Q222 224 227 202ZM233 180Q247 206 244 249L258 258L252 261L236 256L228 212Z','#906854');
        rond(210,144,10.2,12.7,'#705348',0,.35);rond(210,145,7,9,'#b67e74',0,.39);
        rond(195,137,3.8,4.1,'#201e1c');rond(196,135,1.3,1.3,'#efe7dc');rond(176,122,4.3,3.6,'#ac7570');
        for(let l=0;l<5;l++)pad('M185 '+(128+l)+'L'+(152-l*4)+' '+(117+l*7),'#644f46',.57);
        break;
      }
      case 'racingbikes':{
        vlakje(372,83);
        const k='#222fa2';
        tekst('RACING',8,3,179,35,k,'italic bold 92px Arial,sans-serif');
        tekst('BIKES',206,3,151,35,k,'italic bold 92px Arial,sans-serif');
        pad('M103 50L113 48L124 53L121 72L119 55L114 54L115 80L110 77L111 54L105 54L105 76L101 71Z',k);
        tekst('otoren',128,51,101,20,k,'italic 900 90px Arial,sans-serif',1.8);
        break;
      }
      case 'outletmotor':{
        vlakje(402,74);
        vlak('#343737',0,0,402,74);
        for(let i=0;i<32;i++)pad('M'+(-80+i*16)+' 67l48 -61h7l-47 61Z','#454a47');
        tekst('MOTOR',10,17,145,37,'#f4d94c','italic bold 92px Arial,sans-serif');
        pad('M157 39h14l-2 5h-13Z','#f4d94c');
        tekst('OUTLET',177,17,157,37,'#f4d94c','italic bold 92px Arial,sans-serif');
        tekst('.eu',334,26,54,28,'#f4d94c','italic bold 92px Arial,sans-serif');
        for(let i=0;i<12;i++)for(let y of [3,71])rond(4+35.7*i,y,1.75,1.75,'#adaba4');
        break;
      }
      case 'racingetalage':{
        vlakje(177,134);
        const k='#eed188';
        tekst('Uw adres voor',5,9,71,10,'#f2eee4','italic 90px Georgia,serif');
        let y=28;
        for(const t of ['Reparatie','Onderhoud','Banden','SCM alarmen','Kleding','Accessoires','Diagnose','Ombouw','Tuning','Schade']){
          rond(9,y+2,1.36,1.21,'#eee9df');
          tekst(t,14,y,29+t.length*2.15,4.7,'#f2f1e8');y+=7.25;
        }
        tekst('Alle Merken!!!',4,113,74,10,'#e6e1d4','bold italic 92px Georgia,serif');
        tekst('20',117,77,32,28,k,'bold italic 90px Georgia,serif');
        tekst('since 2000',113,116,44,6,k,'bold italic 90px Georgia,serif');
        for(const s of [-1,1])for(let i=0;i<10;i++){
          const a=.21+i*.259;
          const x=133+s*30*Math.sin(a),z=114-22*(1-Math.cos(a));
          rond(x,z,1.47,5.2,k,0,-s*a+.36);rond(x-4*s*Math.sin(a),z-3*Math.cos(a),1.31,4.55,k,0,-s*a-.38);
        }
        break;
      }
      case 'bouwman':{
        // Praktijkplaat in de verhouding van het gevelbeeld uit Krabbendijke.
        vlakje(300,204);const k='#535754';
        vlak('#6da9c9',0,193,300,11);
        rond(150,64,52,52,'#d7d8d6');rond(150,64,52,52,k,1.4);
        rond(150,39,6.38,7.09,k);
        pad('M147 46L141 52L145 68L143 83H157L155 68L159 52L153 46Z',k);
        pad('M145 51L108 38M145 53L101 53M155 51L192 38M155 53L199 53M147 80L143 110M152 80L156 110M147 77L127 101M153 77L173 101',k,3.8);
        tekst('Osteopathiepraktijk',20,123,260,26,'#303836','500 94px Georgia,serif');
        tekst('Bouwman',79,155,142,24,'#303836','500 94px Georgia,serif');
        break;
      }
      case 'praktijkvignet':
        vlakje(64,64);rond(32,16,6,6,'#efede5');
        pad('M10 19L32 46L54 19M32 46V54','#eeeae4',6);break;
      case 'elorah':{
        vlakje(296,106);
        tekst('Elorah',11,30,187,52,'#006576','700 92px "Trebuchet MS",Arial,sans-serif');
        g.lineCap='round';
        for(const [x,y,X,Y,k] of [[214,17,232,34,'#5e2760'],[247,51,261,13,'#ed795e'],[247,51,277,43,'#e3b331'],[247,51,273,77,'#54b89f'],[247,51,230,92,'#006675']])
          pad('M'+x+' '+y+'L'+X+' '+Y,k,13);
        rond(247,51,7.1,7.1,'#192e33');
        break;
      }
      case 'vehoverf':{
        vlakje(300,150);
        const oker='#eed16d';
        tekst('VEHO',14,42,145,39,oker,'900 92px Arial,sans-serif',1.8);
        tekst('VERF',159,42,127,39,oker,'400 92px Arial,sans-serif');
        tekst('E E N  B E G R I P  S I N D S  1 9 7 2',15,95,269,14,oker);
        break;
      }
      case 'stalenkaart':{
        vlakje(180,88);
        const staal=['#c58069','#b9ac8b','#e2c623','#6c855c','#369592','#437389','#bd6066','#875673'];
        tekst('VEHO',10,7,41,10,'#38373b');
        tekst('VERF',52,7,36,10,'#38373b','400 92px Arial,sans-serif');
        staal.forEach((v,i)=>{
          vlak(v,9+i*20.55,26,17.1,37);vlak('#5b5c5a',9+i*20.55,67,16,2);
        });
        break;
      }
      case 'vehovlag':{
        vlakje(77,407);
        pad('M1 406 L3 207 Q4 100 19 54 Q34 7 76 1 L75 385 Q48 377 1 406','#f2f2ef');
        g.save();g.translate(22,333);g.rotate(-Math.PI/2);
        tekst('VEHO',45,1,79,21,'#b53848','900 92px Arial,sans-serif');
        tekst('VERF',125,1,63,21,'#b53848','400 92px Arial,sans-serif');
        tekst('Verven. Eenvoudig beter.',6,28,220,10,'#514f55');
        g.restore();pad('M2 395 L75 376 L75 385 Q47 378 1 406','#e5b828');
        break;
      }
      case 'pagee':
      case 'pageeklein':{
        const klein=merk==='pageeklein',bl=klein?'#ffffff':'#193d7d',zw=klein?bl:'#171c29';
        vlakje(550,98);
        if(!klein){
          pad('M17 81 L36 26 H69 L65 37 H94 L98 26 C139 26 135 51 98 51 H56 L45 81 Z',bl);
          pad('M69 34 L76 19 H97 L91 34 Z M51 81 L62 54 H86 L84 59 C128 56 120 81 93 81 Z',zw);
          pad('M77 72 L79 66 H95 Q94 72 87 72 Z','#eeeef0');
        }
        tekst('PAGEE',klein?53:149,29,klein?201:187,37,bl,'900 90px "Arial Black",Arial,sans-serif',3.3);
        tekst('BANDEN',klein?273:342,29,klein?219:193,37,zw,'400 92px "Century Gothic",Arial,sans-serif');
        break;
      }
      case 'jdkmetaal':{
        vlakje(422,100);
        const goud='#edbd59',wit='#ececeb';
        vlak(goud,0,92,422,8);
        pad('M37 53 V24 H50 L62 35 L74 24 H87 V53 H75 V38 L62 50 L49 38 V53 Z',goud);
        pad('M55 22 L62 15 L69 22 L62 29 Z',wit);
        tekst('JdK',25,55,72,23,wit,'900 92px Arial,sans-serif',1.8);
        tekst('METAALBEWERKING',131,39,198,23,wit);
        pad('M331 50 L339 43 L347 50 L339 57 Z',goud);
        tekst('JDK',351,39,47,23,wit);
        break;
      }
      case 'husq':{
        vlakje(386,108);
        const bl='#233d76';
        pad('M31 19 L36 30 Q55 24 74 30 L79 19 M55 27 V14 M35 29 C25 32 22 68 39 73 Q55 78 71 73 C89 69 84 32 75 29',bl,6);
        tekst('H',40,36,31,29,bl);
        tekst('Husqvarna',91,31,277,49,bl,'700 92px "Trebuchet MS",Arial,sans-serif');
        tekst('READY WHEN YOU ARE',191,82,172,10,bl);
        break;
      }
      case 'stiga':{
        vlakje(382,108);
        const k='#f7f5f0';
        pad('M15 81 V60 Q35 60 49 43 Q67 22 90 22 V42 Q78 42 65 58 Q42 83 15 81',k);
        tekst('TIG',95,23,180,59,k,'900 92px "Arial Black",Arial,sans-serif',3.9);
        pad('M287 81 V22 H311 L363 81 H333 L325 71 H306 V81 Z',k);
        pad('M306 56 V43 L317 56 Z','#27272c');
        rond(354,23,5,5,k,1.7);
        break;
      }
      case 'cstuin':{
        vlakje(376,206);
        const inkt='#1d2829';
        pad('M58 14 Q55 48 19 52 H107 M58 50 L57 111 Q56 152 103 157 V102 H88 M94 83 C72 67 63 121 88 122',inkt,6);
        tekst('CS',131,28,119,72,inkt,'700 90px Georgia,serif');
        tekst('Tuinmachines',132,119,223,27,inkt);
        break;
      }
      case 'jmk':{
        vlakje(283,102);
        rond(141,40,126,31,'#28634a');
        rond(143,43,98,24,'#eeeeea');
        pad('M64 72 L101 36 L123 59 L147 35 L170 45 L199 15','#303739',3);
        tekst('J M K',57,27,163,34,'#984539','900 92px Georgia,serif',1.8);
        tekst('HANDELSONDERNEMING',49,76,184,12,'#292a30');
        break;
      }
      case 'jbsinfra':{
        vlakje(440,177);
        pad('M0 0 H286 L216 75 Q173 124 59 125 H0 Z','#ebecee');
        pad('M65 83 Q116 109 173 35 Q191 6 205 23 C245 104 118 188 65 83','#9c2935');
        tekst('JBS',117,56,95,58,'#efeeeb','700 92px "Arial Narrow",Arial,sans-serif');
        tekst('infra bv',220,82,143,36,'#eeeef1','400 92px "Arial Narrow",Arial,sans-serif');
        tekst('JBS-INFRA.NL',112,148,74,9,'#ededec');
        break;
      }
      case 'paulkoster':{
        vlakje(218,104);
        const b='#172a51',w='#f0eee9';
        for(const x of [81,137]){
          rond(x,79,22,22,b);rond(x,79,13,13,w);rond(x,79,9,9,b);
        }
        vlak('#f2f1e9',0,0,218,78);vlak('#2384a8',5,4,208,20);vlak('#2384a8',5,53,208,20);
        tekst('A A N H A N G W A G E N S',17,7,183,14,b);
        tekst('PAUL KOSTER',14,28,190,22,b,'900 92px "Arial Black",Arial,sans-serif',1.4);
        tekst('K R A B B E N D I J K E',28,57,162,13,b);
        break;
      }
      case 'eenkruis':{
        vlakje(215,60);
        vlak('#292939',15,24,33,12);vlak('#292939',25,13,12,33);
        vlak('#a6a7ad',64,21,121,7);vlak('#797b84',65,35,78,4);break;
      }
      case 'graafarm':{
        vlakje(225,100);
        const b='#74282c';
        pad('M28 52 L38 26 L49 53 M65 44 L138 43 L156 18 L168 33 L190 35 L172 58',b,7);
        vlak('#677379',67,53,67,6);vlak('#a4a6ad',43,78,144,6);break;
      }
      case 'grondvak':{
        vlakje(174,100);
        rond(47,58,14,14,'#383835');rond(112,60,10,10,'#383835');
        pad('M30 29 H71 L85 49 L108 51 L121 41 H126 L126 63 H119 V55 L88 57 L65 50 L52 41 H31 Z','#bda84d');
        vlak('#626964',127,25,32,5);vlak('#858b89',127,40,25,4);
        vlak('#737779',21,79,84,5);
        break;
      }
      case 'zeeuwseVlag':{
        // Golven, kroon en klein wapenschild op het doek van de boerderij.
        const blauw='#1d489d',licht='#f5f6ef',goud='#eab845',oker='#9f6114',rood='#b1271e';
        vlakje(300,200);
        g.fillStyle=blauw;g.fillRect(0,0,300,200);
        const golf=(y,h,a,b,dy,k)=>{
          g.fillStyle=k;g.beginPath();
          const z=x=>y+Math.sin((x-a)*Math.PI*6/(b-a))*dy;
          for(let x=a;x<=b;x+=1)g.lineTo(x,z(x));
          for(let x=b;x>=a;x-=1)g.lineTo(x,z(x)+h);
          g.closePath();g.fill();
        };
        for(let i=1;i<7;i+=2)golf(200*i/7,200/7,0,300,4.7,licht);
        const schild='M110 67 H190 V122 Q190 147 150 157 Q110 147 110 122Z';
        pad(schild,oker);
        g.save();g.clip(new Path2D(schild));g.fillStyle=goud;g.fillRect(111,68,78,94);
        pad('M125 71 L133 75 L141 72 L148 76 L147 85 L144 91 L150 95 L166 100 L173 110 L171 124 L145 121 L137 102 L123 102 L119 98 L119 90 L123 94 L136 94 L134 89 L127 88 L127 84 L123 84 L123 80 L129 78Z',rood);
        pad('M136 104 L130 110 L121 107 L115 109 L122 114 L134 116 L143 110 L151 114 L146 125 L162 123 L160 105Z',rood);
        pad('M169 114 C188 104 163 98 180 89 Q187 83 180 75 Q164 76 170 91 Q179 75 178 85 C162 94 181 110 165 108Z',rood);
        g.fillStyle=blauw;g.fillRect(110,119,80,40);
        for(let j=0;j<3;j++)golf(118+j*12,6,109,191,2.4,licht);
        g.restore();g.lineWidth=2;g.strokeStyle=oker;g.stroke(new Path2D(schild));
        pad('M108 64 L94 35 L112 49 L117 29 L131 44 L150 21 L169 44 L183 29 L188 49 L206 35 L192 64Z',goud);
        pad('M109 56 H191 L188 65 H112Z',oker);
        for(let i=0;i<5;i++){
          g.fillStyle=i%2?'#197578':rood;g.beginPath();g.arc(119+15.5*i,60.5,2.6,0,7);g.fill();
        }
        for(const [x,y] of [[94,35],[117,29],[150,21],[183,29],[206,35]]){
          g.fillStyle='#ffdb74';g.beginPath();g.arc(x,y,5,0,7);g.fill();
          g.strokeStyle=oker;g.lineWidth=1.5;g.stroke();
        }
        break;
      }
      case 'okstation':case 'okcafe':case 'okweg':case 'koffie':{
        const rood='#ce0d38',zwart='#262629',ivoor='#fff8e4';
        const merk=(x,y,b,k)=>{
          g.save();g.translate(x,y);g.scale(b/183,b/183);
          g.beginPath();
          const ring=(x,y,r,s,om)=>{g.moveTo(x+r,y);g.ellipse(x,y,r,s,0,0,2*Math.PI,om);};
          g.save();g.transform(1,0,-.268,1,11,0);
          ring(42,40,42,39,false);ring(42,40,17,26,true);
          g.fillStyle=k;g.fill('evenodd');g.restore();
          pad('M100 4 H136 L129 11 L123 36 L155 10 L152 4 H183 L146 36 L177 76 Q150 83 143 73 L120 42 L112 70 L116 77 H78 L84 72 L101 11 Z',k);
          g.restore();
        };
        if(d.beeld==='okstation'){vlakje(189,84);merk(3,2,183,rood);break;}
        if(d.beeld==='okcafe'){
          vlakje(264,65);merk(4,4,125,rood);
          tekst('Café',136,8,121,46,'#ece8e1','italic 700 84px Georgia,serif');
          break;
        }
        if(d.beeld==='okweg'){
          vlakje(392,97);
          merk(9,17,146,rood);
          tekst('DE VOETPOMP',174,33,202,31,zwart);
          break;
        }
        // Eén getekende koffiebeker, schoteltje en vers broodje op
        // dezelfde plek als de poster op de opname uit 2023.
        vlakje(573,337);
        vlak('#29262a',0,0,573,337);
        const licht=g.createLinearGradient(0,0,484,335);
        licht.addColorStop(0,'#614234');licht.addColorStop(.58,'#443128');licht.addColorStop(1,'#221d1c');
        vlak(licht,8,8,557,321);
        for(let i=0;i<45;i++){
          const x=26+(i*137)%503,y=24+(i*53)%285;
          if(x<245&&y<261)continue;
          g.save();g.translate(x,y);g.rotate(i*.728);g.beginPath();g.ellipse(0,0,6,3,0,0,Math.PI*2);g.fillStyle='#774733';g.fill();
          vlak('#4e3023',-5,-.4,10,1.1);g.restore();
        }
        const ei=(x,y,a,b,k)=>{g.fillStyle=k;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill();};
        ei(382,252,131,31,'#30231e');ei(382,239,125,32,'#ccbdb1');ei(382,235,122,28,'#faeada');
        ei(437,151,51,48,'#ede7d7');ei(442,148,34,32,'#573b31');
        pad('M267 102 H445 C442 193 404 227 378 228 H328 C293 210 267 182 267 102',ivoor);
        ei(356,102,91,29,'#e5ded2');ei(356,102,84,24,'#93502b');ei(355,102,77,21,'#c18246');
        pad('M312 101 C310 92 340 90 356 103 C380 87 416 93 396 103 Q382 114 356 119 Q331 116 312 101',ivoor);
        merk(316,146,78,rood);
        for(let i=0;i<8;i++){
          g.save();g.translate(363+i*21,244+.39*(i-3.5)**2*6);g.rotate((i-3.5)*.24);
          ei(0,0,21,32-Math.abs(i-3.5)*4,'#a55b26');ei(1,-4,17,25-Math.abs(i-3.5)*3,'#d7893c');ei(2,-11,11,7,'#efb664');g.restore();
        }
        tekst('Verse',35,57,169,46,ivoor,'italic 700 90px Georgia,serif');
        tekst('koffie',33,112,187,59,ivoor,'italic 700 90px Georgia,serif');
        tekst('voor onderweg',34,193,196,26,ivoor);
        vlak(rood,34,264,188,42);merk(42,270,69,'#ffffff');
        tekst('Café',120,269,87,30,ivoor,'italic 700 80px Georgia,serif');
        break;
      }
      case 'okpomp':{
        vlakje(224,74);
        vlak('#262b32',0,0,224,74);
        for(const [j,l,k] of [[0,'Euro 95','#208450'],[1,'98','#26549a'],[2,'Diesel','#232426']]){
          vlak(k,4+j*73,6,68,31);
          tekst(l,9+j*73,15,58,14,'#eeeeea');
        }
        vlak('#b2bab3',18,45,91,20);
        for(let j=0;j<9;j++)vlak('#596066',134+j%3*13,43+Math.floor(j/3)*8,10,6);
        vlak('#161a1c',185,45,28,21);
        break;
      }
      case 'american597':{
        vlakje(190,126);
        const c='#201f22',oker='#d1a153';
        pad('M1 0 L47 9 L95 2 L141 9 L189 0 V33 H1 Z',c);
        tekst('AMERICAN',2,38,185,24,c,'900 96px Arial,sans-serif');
        tekst('HOIST & DERRICK CO.',13,67,164,9,c);
        vlak(c,2,82,186,44);vlak(oker,36,88,118,29);
        tekst('597',43,88,104,27,c,'900 96px Arial,sans-serif');
        break;
      }
      case 'merlo':{
        vlakje(253,40);
        for(let i=0;i<4;i++)rond(32,5.5+9.62*i,31.42,3.98,'#191e1c');
        vlak('#191e1c',3,2,53,6.14);vlak('#191e1c',3,32,53,6.2);
        tekst('MERLO',69,3.05,181.85,34.41,'#151c1b','900 94px Arial,sans-serif',1.8);
        break;
      }
      case 'atlas1504':case 'atlasarm':{
        vlakje(215,merk==='atlasarm'?37:74);
        const k='#191d1b';
        tekst('ATLAS',39,4,162,28,k,'900 90px Arial,sans-serif',3);
        pad('M1 22 H33 L27 30 H2 Z',k);
        vlak(k,38,34,168,2.4);
        if(merk==='atlas1504'){
          tekst('1504',114,42,84,21,k,'900 80px Arial,sans-serif',2);
          vlak(k,42,47,63,7);
        }
        break;
      }
      case 'doosan':{
        vlakje(219,45);
        pad('M0 0 H219 L205 45 H12 Z','#343539');
        tekst('DOOSAN',23,6,171,31,'#ebe5d8','italic 900 94px Arial,sans-serif');
        break;
      }
      case 'westkraan':{
        vlakje(230,40);
        tekst('W E S T',1,5,121,25,'#222327','900 94px Arial,sans-serif');
        for(let i=0;i<5;i++)vlak('#202125',137+i*20,13,14,9);
        break;
      }
      case 'toyota':{
        vlakje(204,45);
        tekst('TOYOTA',6,5,192,34,'#dfe2e2','800 92px Arial,sans-serif');
        break;
      }
      case 'murre':{
        vlakje(470,104);
        const bl='#133476',k='#2896d3';
        vlak(bl,0,0,104,104);
        pad('M0 64 C34 43 57 39 104 48 V61 C63 48 32 49 0 64',k);
        pad('M83 47 L104 38 V44 Z',k);
        tekst('Murre',124,30,118,35,bl,'700 92px Arial,sans-serif',.5);
        tekst('Technologies',244,31,215,43,bl,'400 92px Arial,sans-serif');
        break;
      }
      case 'welkom20':{
        vlakje(69,514);
        tekst('20',9,22,51,39,'#18243b');
        g.save();g.translate(14,439);g.rotate(-Math.PI/2);
        tekst('W E L C O M E',0,0,329,39,'#18243b');
        for(let i=0;i<4;i++)pad('M'+(-17-i*10)+' 2 l-22 36','#132644',5);
        g.restore();break;
      }
      case 'ingang20':{
        vlakje(200,40);
        tekst('Entrance',4,4,191,35,'#e1e1dc','700 92px "Trebuchet MS",Arial,sans-serif');
        break;
      }
      case 'izabella':{
        vlakje(300,200);
        pad('M18 45L61 16V35H281V55H61V73Z','#20233e');
        tekst('Kringloop',27,87,247,43,'#873550','bold 92px "Trebuchet MS",Arial,sans-serif');
        tekst('IzaBella',29,136,242,42,'#88354d','900 92px Georgia,serif');
        break;
      }
      case 'onderdepannen':{
        // Smeedwerk als een ononderbroken handschrift, met een lange streep.
        vlakje(306,58);
        g.lineCap='round';g.lineJoin='round';
        const k='#f3efeb',b=3.36;
        pad('M21 13C8 3 -2 48 15 48C31 48 34 8 21 9Q13 11 15 24Q22 38 32 29L30 44Q46 15 42 39Q42 47 50 36M61 30C46 24 43 53 56 41C64 32 69 3 65 10C62 14 49 67 78 34C79 25 65 32 68 42Q72 50 87 30L86 44L92 31Q92 37 100 32',k,b);
        pad('M126 30C109 24 110 56 123 40C129 32 135 3 131 10C127 16 117 67 144 34C144 24 131 32 134 42Q138 50 154 33',k,b);
        pad('M169 44L176 10C152 32 207 -5 196 21C192 32 170 34 171 28M206 31C193 25 189 52 201 42L208 30C204 52 215 42 219 30L217 44C231 18 227 36 228 41Q232 48 239 30L237 44C251 18 247 36 248 41Q253 48 264 34C263 24 250 32 255 42Q260 49 273 30L271 44C286 18 281 36 282 41Q287 48 300 33M11 53Q156 47 299 52',k,b);
        break;
      }
      case 'elo':{
        vlakje(180,73);const k='#9c878f';
        g.save();g.translate(0,1.6);
        pad('M54 12C65 -6 15 3 21 22Q22 28 37 28C-25 43 2 80 46 49M43 40C97 -2 70 -10 53 24C30 62 52 65 67 41C82 12 95 18 86 39C77 65 60 60 65 41Q68 29 74 28Q76 40 95 31M103 24Q74 76 108 46L127 23C101 23 142 47 110 52Q121 60 143 37C174 9 127 21 136 43C138 54 151 58 174 38',k,4.6);
        for(let x of [102,111])rond(x,14,2.911,3.911,'#c7818c');
        pad('M15 68C66 31 130 87 159 56L179 43C145 94 77 41 15 68Z','#cf8c9d');
        g.restore();break;
      }
      case 'welkom':
        vlakje(32,217);g.translate(5,211);g.rotate(-Math.PI/2);
        tekst('WELKOM',1,1,205,23,'#b3a5ab','400 90px Georgia,serif');break;
      case 'looijenvierkant':case 'looijenbreed':{
        // Dezelfde magentakleurige letters op de smalle gevelstrook
        // en de haakse kast. Een dunne okeren golf loopt onder de o's.
        const haaks=merk==='looijenvierkant',k='#713952';
        vlakje(haaks?300:840,haaks?300:94);
        if(haaks){
          vlak('#ede9de',0,0,300,300);
          vlak('#e5d4cb',6,6,288,288);
          const f='500 86px Segoe UI,Arial,sans-serif',m='#5b5050';
          tekst('DROGISTERIJ',77,158,126,14.7,m,f,1.3);
          tekst('PARFUMERIE',77,191,126,14.7,m,f,1.3);
          tekst('(PAS)FOTOSERVICE',77,224,184,15.8,m,f,1.3);
        }else vlak('#e7d2ca',0,0,840,94);
        g.save();
        if(haaks){g.translate(77,59);g.scale(.903,.97);}
        else{g.translate(305,6);g.scale(1.16,1.062);}
        vlak(k,0,0,8.5,58.4);
        for(const x of [31.3,70.5])rond(x,41.9,14.9,15.1,k,7.7);
        vlak(k,94.9,24.5,8.15,33.85);
        vlak(k,111.6,24.5,8.15,51.25);
        for(const x of [99,115.65])rond(x,15.5,4.69,4.63,k);
        pad('M159 51 Q149 62 136 54 Q125 47 131 34 Q137 21 151 28 Q159 32 159 42 L130 42',k,7.25);
        vlak(k,167.3,24.6,8.1,33.9);
        pad('M171.5 39 Q177 23 190 28 Q197 30 197 42 V58.4',k,7.9);
        pad('M-54 70 C6 53 73 79 108 62 Q71 83 11 67 Q-12 64 -54 70Z','#bd905f');
        g.restore();break;
      }
      case 'widmer':{
        // Eigen schematische productillustratie in het lila affichevak.
        // Alleen de merknaam en de productgroep uit de adresfoto.
        vlakje(160,252);
        vlak('#ae8b9b',0,0,160,252);
        pad('M0 0 H160 V138 Q109 182 0 209Z','#977990');
        pad('M26 0 H160 V66 Q105 58 51 130 Q28 155 0 158 V67 Z','#ad92a7');
        pad('M0 103 Q54 55 95 35 Q139 17 160 19 L160 0 L0 0Z','#7e6687');
        for(let i=0;i<5;i++){
          g.save();g.translate(i*4.6,0);
          pad('M-27 188 Q19 77 161 17','rgba(245,230,236,.31)',1.17);
          g.restore();
        }
        const wit='#f4e8eb',font='400 84px Georgia,serif';
        tekst('Louis',12,13,57,15.7,wit,font);
        tekst('Widmer',12,31,76,15.8,wit,font);
        rond(47,54,4.6,4.6,wit,.92);
        rond(52,54,4.6,4.6,wit,.92);
        rond(90,169,57,8.4,'#805f77');
        pad('M43 122 Q42 113 91 113 Q135 113 137 122 L134 159 Q134 167 91 167 Q46 167 46 159Z','#e7e1e2');
        pad('M43 122 L50 124 Q86 132 137 122 L136 127 Q90 137 44 126Z','#bcb7bd');
        vlak('#f4eeee',43,104,94,15);
        rond(90,103,47,5.6,'#fffaf7');
        rond(90,119,47,5.3,'#eeeaeb');
        tekst('Louis',81,135,17,5.1,'#716674',font);
        tekst('Widmer',80,141,21,5.5,'#716674',font);
        pad('M0 192 Q43 174 103 186 Q132 192 160 171 V252 H0Z','#ac8094');
        tekst('huidverzorging',13,209,130,17,wit,'400 86px Segoe UI,Arial,sans-serif');
        break;
      }
      case 'looijenbloem':{
        vlakje(126,280);vlak('#d8bca7',0,0,126,280);
        for(let j=0;j<15;j++)for(let i=0;i<7;i++){
          const x=8+i*19+5*Math.sin(i+3*j),y=8+j*19+4*Math.cos(3*i+j);
          const k=['#c77054','#b74337','#af7972','#da9058'][(i*3+j)%4];
          rond(x-4,y+2,1.6,5.7,'#8a8060',0,-.7);
          for(let n=0;n<5;n++){
            const t=n*1.257+Math.sin(j);
            rond(x+3.1*Math.cos(t),y+3.1*Math.sin(t),3.12,2.1,k,0,t);
          }
          rond(x,y,1.96,2.05,'#e3bd83');
        }
        break;
      }
      case 'looijen':{
        const haaks=h/w>.5;
        vlakje(300,haaks?270:38);
        const k='#62344c';
        tekst('looijen',haaks?60:96,haaks?54:4,haaks?175:109,haaks?43:26,k,'500 90px Segoe UI,Arial,sans-serif',1.8);
        if(haaks){
          vlak(k,60,112,175,2);
          for(let j=0;j<3;j++)vlak('#996d7b',61,133+j*22,108+j*21,4.4);
        }else vlak('#bd8d9f',85,33,124,1.51);
        break;
      }
      case 'tas':{
        vlakje(100,160);
        vlak('#e4d7d2',0,0,100,160);
        pad('M0 26L91 0L100 112L13 147Z','#b69a98');
        pad('M0 88Q42 55 100 93V160H0Z','#735065');
        pad('M20 74Q16 46 50 42Q82 42 79 74','#3c2730',4);
        pad('M15 66Q50 71 85 66L94 122Q46 128 8 122Z','#5a393a');
        pad('M15 66Q50 71 85 66L83 88L53 98L17 84Z','#895651');
        vlak('#e8c591',45,90,12,10);
        tekst('looijen',14,12,72,17,'#513649','500 87px Segoe UI,Arial,sans-serif',1.3);
        tekst('looijen',22,136,56,14,'#f3e5e3','500 86px Segoe UI,Arial,sans-serif');break;
      }
      case 'ontmoeting':
        vlakje(330,45);
        tekst('kringloop',14,12,91,19,'#545553','600 90px Arial,sans-serif',.86);
        tekst('ontmoeting',124,9,192,24,'#353733','800 90px Arial,sans-serif',1.74);break;
      case 'ontmoetkop':{
        vlakje(100,100);
        vlak('#faf9ee',0,45,100,12);
        tekst('ontmoeting',6,47,88,9,'#556126');
        pad('M34 14Q68 7 80 37L74 34M32 78Q59 91 81 63L79 69','#ecf2d2',2);
        break;
      }
      case 'blaadjes':
        vlakje(181,21);
        for(let i=0;i<8;i++){
          const x=22*i;vlak(i%2?'#eeeee8':'#dedfd8',x+2,1.2,17,18);vlak('#9bac5a',x+4,3.8,11,1.88);
          for(let j=0;j<3;j++)vlak('#959594',x+4,8+j*2.99,11.771,1.09);
        }break;
      case 'vvwelkom':{
        // Golvende driekleur links, zwarte en blauwe regels op een gebroken wit bord.
        vlakje(355,99);
        vlak('#f3f2ef',0,0,355,99);
        pad('M0 0H82Q69 24 48 36Q30 46 0 94Z','#a92944');
        pad('M0 0H73L52 22Q20 9 0 7Z','#da4d64');
        pad('M0 14L37 49L28 59L0 40Z','#85233e');
        pad('M0 91Q26 57 51 35Q82 42 140 86L126 95H0Z','#eae9e7');
        pad('M82 99Q96 70 116 62L134 39L186 83L166 99Z','#17396f');
        pad('M91 82Q121 63 154 99H133Z','#2568aa');
        pad('M129 46L182 84Q157 91 113 62Z','#235598');
        tekst('Welkom bij',193,10,106,17,'#202334','bold 92px Arial');
        tekst('v.v. Krabbendijke',161,38,172,20,'#2f6698','bold 92px Georgia,serif');
        tekst('sinds 1938',203,75,87,13,'#21232c');
        for(const x of [3,352])for(const y of [3,96])rond(x,y,1.3,1.3,'#77726c');
        break;
      }
      case 'cfpijl':{
        vlakje(100,50);
        pad('M18 45V10H50V5L62 15L50 25V20H29V35H80V45Z','#122040');break;
      }
      case 'cftechniek':{
        vlakje(414,88);
        const licht='#f1eeee';
        const grond=g.createLinearGradient(0,0,375,67);
        grond.addColorStop(0,'#1c2a43');grond.addColorStop(.45,'#2a3851');grond.addColorStop(1,'#0d213c');
        vlak(grond,0,0,414,88);
        for(let i=0;i<5;i++)pad('M0 '+(6+16*i)+'L414 '+(2+i*11)+'V'+(9+i*11)+'L0 '+(10+16*i),'#8796b91a');
        g.save();g.transform(1,0,-.65,1,79,6);
        pad('M0 73V7Q0 0 9 0H111V59L104 73Z','#c42631');
        pad('M45 9H15Q9 9 9 16V56Q9 64 17 64H94L95 54H20V19H45Z',licht);
        pad('M52 48H63V34H85V25H63V18H100V8H52Z',licht);
        // Strakke hoekige lettervormen, ook bij lage resolutie zonder Arial Black.
        g.translate(119,31);g.scale(1.183,1);
        const glyph={
          t:'M4 0H14V8H21V16H14V31H21V39H4V16H0V8H4Z',
          e:'M0 8H23V27H10V31H23V39H0ZM10 15V20H14V15Z',
          c:'M0 8H23V16H10V31H23V39H0Z',
          h:'M0 0H10V8H23V39H14V16H10V39H0Z',
          n:'M0 8H23V39H14V16H10V39H0Z',
          i:'M0 8H10V39H0ZM0 0H10V5H0Z',
          k:'M0 0H10V19L16 8H27L18 22L27 39H16L10 26V39H0Z'
        };
        for(const c of 'techniek'){pad(glyph[c],licht);g.translate(c==='i'?13:26,0)}
        g.restore();break;
      }
      case 'spoor':{
        vlakje(300,104);
        const wit='#f4f4ef';
        // Dubbele pijl op beide zijden van het haakse bord.
        pad('M59 52L92 21H145L173 46H219L193 21H211L243 52L210 83H158L130 58H84L110 83H92ZM84 46H136L164 71H205L218 58H167L139 33H98Z',wit);
        break;
      }
      case 'brandfront':{
        vlakje(350,70);vlak('#cf242d',0,0,350,70);
        for(const dir of [-1,1]){
          g.save();g.translate(dir===1?350:0,0);g.scale(-dir,1);
          for(let j=0;j<5;j++){
            const x=j*27-24;pad('M'+x+' 33h27l35 34h-27Z',j%2?'#254584':'#f1f0e2');
          }
          g.restore();
        }
        tekst('BRANDWEER',121,11,108,17,'#f4f4ed');break;
      }
      case 'luchtbode':{
        vlakje(300,65);vlak('#43312c',0,0,300,65);
        const k='#d8c6a9';
        tekst('P.V.',7,7,30,11,k,smal);
        tekst('LUCHTBODE',68,16,163,36,k,smal,.6);
        for(let i=0;i<2;i++){
          g.save();if(i){g.translate(300,0);g.scale(-1,1)}
          pad('M9 49Q19 40 24 30Q29 19 39 22L46 8L47 20L52 7L53 22L58 14Q60 33 49 40Q41 44 31 43L20 54ZM49 31Q52 21 59 23L64 27L58 28L53 36Z',k);
          pad('M24 39Q32 37 44 28M30 40Q43 38 51 24','#70614a',1.9);
          g.restore();
        }
        break;
      }
      case 'praktijkkast':{
        vlakje(120,126);vlak('#e5e8e3',0,0,120,126);vlak('#243036',10,0,100,100);
        pad('M40 23Q44 8 59 23Q74 8 79 23Q82 35 59 54Q36 35 40 23','#4ab070');
        pad('M65 19L50 35L58 34L56 48L69 29H61Z','#fff');
        tekst('AED',32,62,56,17,'#e7ede5');
        for(let i=0;i<9;i++)vlak(i===1?'#52a85b':'#9da6a6',25+i*8,108,5,4);
        break;
      }
      case 'nefitjp':{
        vlakje(137,150);vlak('#e4e6e1',0,0,137,150);
        const k='#272832',f='900 96px Impact,Arial Narrow,Arial,sans-serif';
        tekst('NEFIT',18,59,65,21,k,f,1.8);
        tekst('J.POLDERMAN',10,106,119,21,k,f,1.8);
        // Verbleekte rode vlam rechts op de lichtbak.
        pad('M106 65Q117 48 107 34Q125 53 119 69Q126 64 125 58Q130 78 114 87Q98 82 100 69Q109 78 106 65','#bb8079');
        break;
      }
      case 'mkmodels':{
        vlakje(460,72);const k='#2a2a3a',inkt='#66646b';
        vlak('#f3f1e9',0,0,460,72);
        tekst('MK MODELS',31,20,280,32,k,'bold 92px Georgia,serif',.8);
        // Metalen miniatuur in driekwart aanzicht. De contour is ontleend
        // aan het kleine, verkleurde vignet naast het woordmerk.
        g.lineJoin='round';
        pad('M336 43L343 31L366 26L381 9H409L424 22L432 26L438 42L434 49L364 59L338 51Z','#d4d0c8');
        pad('M336 43L343 31L366 26L381 9H409L424 22L432 26L438 42L434 49L364 59L338 51ZM366 26L393 29L424 22M393 29L403 11M393 29L365 36L347 32M338 41L360 47L435 34M360 47L365 36M403 27L403 46M361 48L361 59',inkt,1.7);
        pad('M358 26L380 12H398L389 25Z','#82868b');
        for(const [x,y] of [[345,52],[375,54],[425,47]]){rond(x,y,7.3,9.3,k);rond(x,y,4.4,6.1,'#c6c5bd')}
        break;
      }
      case 'mkplaat':{
        const nr=d.op==='27',w=nr?52:318,h=nr?274:54,k='#282936';
        vlakje(w,h);vlak('#293830',0,0,w,h);
        pad('M10 1H'+(w-10)+'L'+(w-1)+' 10V'+(h-10)+'L'+(w-10)+' '+(h-1)+'H10L1 '+(h-10)+'V10Z','#eeede8');
        if(nr){rond(26,136,18.5,16.3,k,1.2);tekst('27',13,126,26,19,k,'bold 92px Georgia,serif')}
        else {const b=d.op==='AUTO'?132:263;tekst(d.op,159-b/2,14,b,25,k,'bold 92px Georgia,serif',1.8)}
        break;
      }
      case 'vlam':{
        vlakje(115,147);
        const licht=g.createLinearGradient(36,9,92,118);
        licht.addColorStop(0,'#ecd394');licht.addColorStop(.63,'#e5be6c');licht.addColorStop(1,'#ffdea3');
        const vlakken=['M55 32 Q36 35 13 43 Q10 67 22 89 L35 82 Q27 66 28 52 Q37 48 48 45Z',
          'M71 34 Q90 37 105 45 Q105 73 91 97 L78 89 Q90 67 89 53 Q81 49 75 49Z',
          'M31 97 Q40 116 58 124 Q76 116 84 104 L73 95 Q67 102 58 107 Q48 102 42 89Z',
          'M64 5 C47 26 49 43 57 60 Q67 83 63 89 C58 77 48 66 48 54 C34 68 43 88 58 98 C83 79 84 63 75 49 C75 67 70 70 69 70 C72 48 53 24 64 5Z'];
        g.lineJoin='round';for(const p of vlakken)pad(p,'#1c1e28',6.8);
        for(const p of vlakken)pad(p,licht);break;
      }
      case 'krab':
        vlakje(234,194);krab(9,0,216);
        tekst('de Krab',1,126,232,60,'#3c4051',smal,6);
        tekst('de Krab',1,123,232,60,'#efeff6',smal,6);
        tekst('de Krab',1,123,232,60,'#4e5262',smal);break;
      case 'deurkrab':
        vlakje(128,80);pad('M2 32 L64 3 126 32 Z',pleinwit,3);pad('M2 32 H126 V77 H2 Z','#323848');
        tekst('BRASSERIE',8,44,112,21,pleinwit,'700 92px Georgia,serif');break;
      case 'burger':
        vlakje(260,110);vlak('#464349',5,4,250,102);
        tekst('BEST BURGERS IN TOWN',21,10,208,15,pleinwit,'italic 900 85px Impact,Arial,sans-serif');
        broodje(63,71,44);broodje(123,76,45);krab(178,34,66,'#232534');
        tekst('de Krab',175,70,70,18,'#eeebdf',smal);break;
      case 'krabkoffie':
        vlakje(440,98);vlak('#d4caba',0,0,440,98);vlak('#282724',4,4,432,90);
        for(let i=0;i<22;i++)vlak('rgba(222,212,190,.05)',5+19*i,6,9,83);
        kop(53,62,54);broodje(384,53,43,true);
        tekst('Kom gezellig binnen voor',104,12,227,29,pleinwit,smal);
        tekst('Koffie • Lunch • Borrel • Diner',90,50,253,29,'#f1ae62',smal);break;
      case 'velzen': {
        vlakje(495,72);
        const b='#172e72',r='#d92e47';
        vlak(b,1,1,69,70);rond(35.5,30.5,28,28,pleinwit);rond(35.5,30.5,25,25,r);
        tekst('K',17,12,37,37,'#ffffff',dik);pad('M25 10 L20 0 L31 5 L35 0 L41 5 L49 0 L46 10Z',b);
        tekst('KEURSLAGER',7,60,58,8,pleinwit,dik);
        tekst('VAN VELZEN',74,12,239,35,b,'bold 94px Times New Roman,serif');
        tekst('keurslager',324,13,157,37,b,'italic bold 94px Georgia,serif');
        vlak(b,73,53,421,14);tekst('verstand van lekker eten',306,54,170,11,pleinwit,'bold 92px Georgia,serif');break;
      }
      case 'bakkerij':
        vlakje(760,46);
        tekst("- BAKKERIJ   'T ZAND  KRABBENDIJKE -",6,4,749,36,'#21191a','bold 92px Arial Narrow,Arial,sans-serif');break;
      case 'brood':case 'belegd':
        vlakje(455,35);tekst(merk==='brood'?'- BROOD EN BANKET -':'- VERS BELEGDE BROODJES -',6,3,443,28,pleinwit,normaal);break;
      case 'broodbord':
        vlakje(100,185);vlak('#777b4c',5,5,90,175);tekst('BROODJES',9,11,82,12,pleinwit,smal);
        broodje(47,64,43);broodje(51,125,41,true);tekst("BAKKERIJ 'T ZAND",9,161,82,8,pleinwit,smal);break;
      case 'slingerland': {
        vlakje(364,90);
        const naam='JUMBO', v=[0,50,111,190,251,317];
        for(let i=0;i<5;i++){
          const a=v[i]+23,b=v[i+1]-v[i]-3;
          for(let j=14;j>=0;j--)tekst(naam[i],a-j*.58,4+j,b,45,j>4?'#976017':j?'#302114':'#fffdf9',dik,1.55);
        }
        tekst('Slingerland',118,61,126,23,'#28201d','italic 900 86px Segoe UI Black,Arial,sans-serif');break;
      }
      case 'aanbod0':case 'aanbod1':case 'aanbod2':
        vlakje(104,162);vlak('#ede5d7',0,0,104,162);vlak('#ffbd24',0,0,104,40);
        tekst('JUMBO',11,9,82,19,'#fff7dd',dik,6);tekst('JUMBO',12,7,82,19,'#30241d',dik);
        if(merk==='aanbod1'){for(let i=0;i<14;i++)rond(18+17*(i%5),56+26*Math.floor(i/5),11,14,i%3?'#cb5933':'#699451')}else broodje(51,85,46,merk==='aanbod0');
        vlak('#da493c',7,134,91,20);
        tekst('AANBIEDING',11,139,82,10,'#fff9e6',smal);break;
      case 'boekhandel':
        vlakje(567,47);tekst('Boekhandel Van Velzen',3,6,561,39,'#ebeae9','700 92px Arial,sans-serif');break;
      case 'neels': {
        vlakje(185,176);
        const blad='#244031',limoen='#c2d34d',geel='#c0cf41';
        const s='M10 56 C24 44 53 24 92 23 Q102 10 126 2 L126 21 C175 22 186 34 177 60 Q156 128 90 170 C66 184 45 150 29 111 Q-2 111 11 76 Z';
        pad(s,'#48513c',2);pad(s,'#f0edec');
        pad('M17 60 Q54 28 106 31 C146 25 182 34 171 61 Q151 120 91 161 C73 174 60 162 48 137 Q32 117 17 60',limoen);
        for(const [a,b,r] of [[115,23,.46],[100,39,-.54],[86,42,-.9]])rond(a,b,4,13,blad,0,r);
        for(const [x,y,r] of [[82,34,2.4],[76,43,2.5],[70,39,1.8]])rond(x,y,r,r,blad);
        const f='italic bold 92px Georgia,serif';
        tekst('Neels',8,60,137,42,blad,f,21);tekst('Neels',8,60,137,42,geel,f,2.7);
        tekst('tuin & dier',58,110,56,10,blad,'italic 700 92px Arial');
        tekst('doe-het-zelf',52,124,67,10,blad,'italic 700 92px Arial');break;
      }
      case 'kerk': {
        vlakje(176,100);tekst('GEREFORMEERDE',11,10,154,13,'#f1ede2',serif,2);
        tekst('GEMEENTE',63,32,101,12,'#f1ede2',serif,2);
        pad('M12 84 L13 66 27 59 31 63 36 56 40 56 43 41 45 56 51 59 58 51 72 62 72 85Z','#dad4c9');
        for(const x of [18,31,43,55,66])vlak('#31363a',x,68,2,11);
        tekst('KRABBENDIJKE',84,62,81,10,'#eee7dd',serif);break;
      }
      case 'klok': {
        vlakje(168,168);
        rond(84,84,83,83,'#504441');rond(84,84,78,78,'#b08e54');rond(84,84,74,74,'#171c1e');
        rond(84,84,53,53,'#bf985c',1);rond(84,84,70,70,'#bd9350',1.8);
        for(let j=0;j<60;j++){
          g.save();g.translate(84,84);g.rotate(j*Math.PI/30);
          vlak(j%5?'#b79960':'#f6d684',j%5?-.85:-3.8,-68,j%5?1.7:7.6,j%5?4.6:17.2);g.restore();
        }
        rond(84,84,4.2,4.2,'#e8c473');break;
      }
      case 'bovenlicht': {
        vlakje(208,100);const k='#17161a';
        for(const m of [1,-1]){
          g.save();g.translate(104,49);g.scale(m,1);
          pad('M4 35 C10 23 14 6 13 -15 C9 -42 49 -46 53 -23 C59 4 25 4 29 -15 Q34 -31 42 -17 M46 -43 C77 -64 99 -23 80 -5 C65 9 44 -8 60 -20 Q72 -28 71 -16 M29 -7 C64 17 33 55 18 27 C8 7 31 -2 31 14 M77 -6 C125 2 94 61 68 39 C46 24 62 3 81 15 Q89 22 77 25',k,3.8);
          g.restore()
        }
        pad('M82 23 L107 17 126 23 V55 Q126 72 104 83 Q82 72 82 55Z','#433b2b');
        for(const z of [38,46,54,62])pad('M85 '+z+' q5 -2 10 0 t10 0 t10 0 t10 0','#d3c8ab',2.4);break;
      }
      case 'ruitjes': {
        vlakje(50,128);
        for(const m of [1,-1])for(let i=-6;i<=9;i++)pad('M'+(i*15)+' 0l'+(m*66)+' 128','rgba(172,162,136,.91)',.89);
        break;
      }
      case 'tandarts':
        vlakje(383,106);g.save();g.translate(1,2);g.globalAlpha=.68;
        // Licht reliëf met een terugliggende rand als bij losse doosletters.
        g.filter='brightness(35%)';praktijk(0,0,1);g.restore();praktijk(0,0,1);break;
      case 'tandbord':
        vlakje(152,106);praktijk(8,4,.34);
        rond(47,113,37,24,'#3485bf');rond(102,112,38,26,'#d46c7c');
        break;
      case 'tanddeur':
        vlakje(73,106);g.save();g.globalAlpha=.44;tand(-5,-1,1.05,'#dde7eb','#e3edf2');g.restore();
        pad('M15 61 V51 Q15 41 26 41 H47 M43 37 L47 41 L43 45','#f4f6f7',1.1);
        tekst('Ingang',14,68,31,9,'#fafafa',normaal);tekst('tandartspraktijk',14,79,56,8,'#fafafa',normaal);break;
      case 'orchideezij':{
        // De sierlijst langs de oprit draagt hetzelfde bloemmerk,
        // hier over het midden van de korte drager.
        vlakje(148,76);g.translate(-48,7);
        tekenMerk(g,'orchidee',579,61,d);
        break;
      }
      case 'paleislicht':{
        vlakje(215,101);
        vlak('#182625',0,0,215,101);
        vlak('#f3f5e8',7,7,201,87);
        vlak('#134935',12,12,191,77);
        vlak('#eff5e6',15,15,185,71);
        tekst('AFHALEN',23,24,169,53,'#185038','700 95px Arial Narrow,Arial,sans-serif',1.8);
        break;
      }
      case 'paleisdeur':{
        vlakje(180,353);
        // Fijne hoekversiering en de gouden glasletters onder de lichtbak.
        const goud='#ba9c52';
        for(const y of [0,1])for(const x of [0,1]){
          g.save();g.translate(x*180,y*353);g.scale(x?-1:1,y?-1:1);
          pad('M1 34V2H89 M0 64V15H22V37H9V7H35V23H19V12H59',goud,2);
          g.restore();
        }
        tekst('AFHALEN',35,77,111,21,goud,'400 86px Arial,sans-serif');
        pad('M43 149L90 122L137 149L90 181Z M52 149H128 M75 132L90 181L105 132 M66 138L90 149L114 138',goud,1.47);
        vlak('#f3ecdc',61,204,82,47);vlak('#385063',0,178,38,34);
        for(let i=0;i<3;i++)vlak('#a99e8b',72+i*3,216+i*8,59-6*i,2);
        break;
      }
      case 'zuidjaartal':{
        vlakje(215,51);
        tekst('Sinds 2002',10,7,195,34,'#5d4031','italic 86px "Monotype Corsiva","Segoe Script",Georgia,serif');
        break;
      }
      case 'hubodrieluik':{
        // De middelste naam met de openingstijden gebruikt dezelfde
        // vectortekening als het bestaande drieveldige spandoek.
        g.save();
        tekenMerk(g,'hubobord',w,h,d);
        g.restore();
        vlakje(300,100);
        const licht='#e9e9e6',zwart='#262733',koel='#686974',grijs='#adafb6';
        vlak('#d3d4d7',2,1,96,98);
        vlak(licht,201,1,97,98);
        // Linker vak. Schuine magazijnrekken achter de toonbank.
        for(const y of [6,25,48,68])pad('M3 '+y+'L98 '+(y+19),grijs,2);
        for(const x of [38,49,66,74])pad('M'+x+' 1l17 72',koel,2.4);
        pad('M3 73L23 43L47 37L78 62L96 64L97 73L80 75L53 64L43 78L2 84Z',zwart);
        pad('M23 45L33 59L40 52L46 78L29 78Z',koel);
        rond(34,34,11,14,zwart);
        pad('M26 30L43 28L42 36L39 42L33 42L30 37Z',grijs);
        pad('M3 83L98 72V82L3 96Z',licht);
        pad('M51 71L61 70L66 74L59 79L50 77Z','#efb735');
        pad('M3 97L98 84V90L34 99H3Z',koel);
        // Rechter vak. Grote gele werkhandschoen in de voorgrond.
        pad('M282 31L298 40V99H249L226 71L237 37L254 29Z',koel);
        pad('M268 42L289 47L298 71V99H277L270 61Z',zwart);
        pad('M261 1H288L297 13L293 29L283 35L275 33L265 18Z',zwart);
        pad('M274 9L292 12L289 24L279 23L275 19Z',grijs);
        pad('M248 22L256 2H265L262 42L277 74L253 85L234 66Z',grijs);
        pad('M237 33L258 31L268 46L262 68L256 86L241 77L234 65L231 48Z','#f4bd21');
        pad('M235 38L258 44L261 47L239 44ZM236 51L263 55L258 58L241 55ZM242 62L257 66L255 70Z','#b07b19');
        break;
      }
      case 'huboverf':{
        vlakje(71,118);
        vlak('#252529',0,0,71,118);
        vlak('#a28656',3,4,65,84);
        rond(53,26,17,20,'#534233');
        pad('M3 42L47 23L68 62L46 86L3 79Z','#63554a');
        pad('M4 28L25 20L47 89L19 91Z','#d4a84e');
        vlak('#e3c06e',12,91,47,10);
        break;
      }
      case 'hubostaal':{
        vlakje(192,61);
        vlak('#f0efea',0,0,192,61);
        pad('M7 39L25 16L44 39L34 37L25 27L14 39Z','#783c31');
        vlak('#8d8480',56,24,88,4);
        vlak('#b5aaa5',56,34,65,3);
        for(let i=0;i<5;i++)vlak(['#b27968','#905340','#725249','#617177','#9eadae'][i],153+6*i,17,5,21);
        break;
      }
      case 'klimroosinzameling':{
        // Schematische schoolplaat met de route van de zak naar de
        // sortering en bomen. De kleine letters zijn niet te ontcijferen.
        vlakje(117,209);
        const gras='#719448',licht='#e7e5cd',paars='#853775';
        vlak('#eaeaeb',0,0,117,209);
        pad('M1 14Q23 19 63 13L116 14V114L1 126Z','#c7d5ba');
        pad('M25 42C103 7 125 46 56 57C0 76 101 68 75 110','#91a487',11);
        for(let i=0;i<5;i++){
          const x=6+i*22;
          vlak('#727675',x,6,i%2?14:19,3);
        }
        const trui=(x,y,k)=>{
          g.save();g.translate(x,y);
          pad('M0 5L4 0L7 2L10 0L14 5L12 8L10 7V14H4V7L2 8Z',k);
          g.restore();
        };
        for(const [x,y,k] of [[4,15,'#cb9444'],[61,73,'#dc9d45'],[81,72,'#b84428'],[37,67,paars],[104,47,gras]])trui(x,y,k);
        vlak(paars,27,17,25,24);vlak('#5a2358',29,19,21,6);
        rond(37,34,4,5,licht);
        pad('M0 104L110 93L117 103L8 119Z','#d4c376');
        for(let i=0;i<4;i++){
          const x=2+i*29;
          vlak('#faf8f2',x,117,26,27);
          for(let j=0;j<5;j++)vlak('#878980',x+3,122+j*4,17+2*((j+i)%3),1.2);
        }
        vlak('#aed4ea',0,146,117,63);
        pad('M0 163L50 154L98 161L117 149V209H0Z',gras);
        pad('M22 209L47 182L83 174L115 171L60 188L53 208Z','#b7be73');
        for(const x of [9,56,94]){
          vlak('#7c5937',x,161,4,23);
          rond(x+2,158,13,12,'#557538');
          rond(x+6,153,8,7,'#8eac50');
        }
        break;
      }
      case 'velzenkroon':{
        vlakje(82,104);
        const blauw='#203674',rood='#d33844';
        vlak(blauw,0,0,82,104);
        rond(41,36,35,34,'#f8f6e8');
        rond(41,36,31,30,rood);
        tekst('K',17,12,49,46,'#fffdf7','bold 92px Georgia,serif');
        pad('M21 5L24 0L32 8L41 0L50 8L58 0L61 5L58 13H24Z',blauw);
        tekst('KEURSLAGER',5,79,71,13,'#fff8ed',smal);
        break;
      }
      case 'velzengrill':{
        vlakje(220,220);
        // De barbecue in het smalle gangpad, met grijs hout, donkere
        // deksel, ribstuk en warm oranje aan de binnenkant van de kap.
        const plank=g.createLinearGradient(0,0,215,22);
        for(const [x,k] of [[0,'#614f54'],[.237,'#a59493'],[.571,'#9b9097'],[1,'#65575f']])plank.addColorStop(x,k);
        vlak(plank,0,0,220,220);
        for(let i=0;i<36;i++){
          const x=(i*89)%216;
          vlak(i%2?'#7d747656':'#dcd5d42f',x,0,1.2+i%4,220);
        }
        const kap=g.createLinearGradient(161,23,129,134);
        kap.addColorStop(0,'#7c2415');kap.addColorStop(.441,'#c44c27');kap.addColorStop(1,'#fdd19e');
        pad('M114 0C92 28 142 122 220 157V0Z','#201b26');
        pad('M133 1C94 5 148 113 220 148V56C192 18 153 3 133 1Z',kap);
        pad('M180 4L206 27','#a799ae',6);
        rond(113,191,111,40,'#191722');
        rond(112,178,108,33,'#59423d');
        rond(112,175,102,29,'#7a463a');
        g.save();
        g.beginPath();g.ellipse(112,175,102,29,0,0,Math.PI*2);g.clip();
        for(let x=-90;x<230;x+=9){
          pad('M'+x+' 135l83 80','#c2b9ae',1.3);
          pad('M'+x+' 213l95 -80','#373037',1.66);
        }
        g.restore();
        pad('M19 198Q52 217 157 211','#aba9aa',3);
        pad('M129 205L171 207','#e4d8c8',5);
        for(let j=0;j<5;j++){
          const x=75+j*12;
          const p='M'+x+' '+(123+j*3)+'q8 -35 29 -41';
          pad(p,'#452f30',10);pad(p,'#ddc7ba',7);pad(p,'#fff4df',2);
        }
        const braad=g.createLinearGradient(86,102,70,169);
        braad.addColorStop(0,'#f4c299');braad.addColorStop(.25,'#ca7354');braad.addColorStop(.7,'#8a412d');braad.addColorStop(1,'#4e2622');
        pad('M26 148L61 109L106 115L133 142L115 178L74 177L42 164Z',braad);
        for(let i=0;i<7;i++)pad('M'+(28+i*8)+' '+(146+3*i)+'l31 -32','#5f2d27',1.4);
        for(let i=0;i<4;i++){
          const x=117+i*23,y=160+8*Math.sin(i*1.52);
          rond(x,y,20-i,21-i,'#592925');
          rond(x,y-2,16-i,17-i,'#db8762');
          rond(x-4,y-4,9,10,'#b6553f');
          pad('M'+(x-12)+' '+(y+3)+'l9 -12l9 1','#f5ae81',3);
        }
        break;
      }
      case 'elovlinder':case 'elovaandel':{
        const doek=merk==='elovaandel';
        const vleugel=(x,y,r,k,t)=>{
          g.save();g.translate(x,y);g.scale(r,r);g.rotate(t);
          for(const s of [-1,1]){
            g.save();g.scale(s,1);
            pad('M1 4C1 -17 14 -35 29 -33Q37 -15 12 1C40 -5 26 31 16 24Q4 17 1 4Z',k,3.8);
            for(const q of [-1,1]){
              const a=q===1?10:17,b=q===1?13:-16;
              rond(a,b,3.1,q===1?7.2:11,k,2.1,q===1?-.691:.742);
            }
            pad('M2 -9Q6 -26 15 -31',k,1.9);g.restore();
          }
          rond(0,0,2.8,14,k);g.restore();
        };
        if(!doek){
          vlakje(172,137);
          vleugel(78,74,1.934,'#c8d941',-.288);
          vleugel(122,81,1.224,'#e1ac55',.324);
          break;
        }
        vlakje(89,344);
        const kleur=['#a14336','#b05c3c','#e3b03f','#dc7445','#953844','#ce5447','#d68129','#924336'];
        for(let i=0;i<8;i++){
          vlak(kleur[i],0,i*43,89,44);
          for(let j=0;j<5;j++)rond(14+13*j,43*i+21,13,24,kleur[(3*j+i+2)%8]+'80',0,j*1.234);
        }
        for(const [x,y,t] of [[26,56,.176],[51,133,-.457],[22,166,-.25],[53,277,.639]]){
          vleugel(x,y,.556,'#51282d',t);
        }
        vleugel(47,223,1.07,'#ccda44',-.23);
        break;
      }
      case 'eloblad':case 'elostip':{
        const blad=merk==='eloblad';
        vlakje(188,178);
        vlak(blad?'#d5e0bb':'#edece1',0,0,188,178);
        for(let j=0;j<(blad?6:14);j++)for(let i=0;i<(blad?8:15);i++){
          const a=j*7+i*19,x=(i+.46)*(blad?23.5:12.52)+4*Math.cos(3.3*a);
          const y=(j+.45)*(blad?29.67:12.714)+5*Math.sin(2.46*a);
          const t=a*1.618;
          if(blad){
            rond(x,y,5.2,17,'#447042',0,t);
            rond(x+5,y+4,3.6,13,'#85a965',0,t+.65);
            rond(x-4,y-8,3.2,10,'#255939',0,t-.624);
          }else{
            rond(x,y,4.73,2.988,'#21342f',0,t);
            rond(x-3,y+3,1.76,3.66,'#405549',0,t+.78);
          }
        }
        break;
      }
      case 'regiohuizen':{
        // De gegevens op de woningkaarten blijven onleesbaar. Per rij
        // wisselen de vorm van het dak, het groen en de kleur van de gevel.
        vlakje(309,173);
        vlak('#e2e4df',0,0,309,173);
        for(let i=0;i<3;i++){
          const x=5+i*101;
          vlak('#edece7',x,6,96,157);
          vlak('#a0b7c8',x+2,9,92,77);
          vlak('#6a8454',x+2,73,92,24);
          vlak(['#a57354','#d4c8ad','#a96f58'][i],x+13,42,72,41);
          vlak('#8f6248',x+67,17,9,29);
          if(i===1)pad('M'+(x+6)+' 48l19 -26h50l16 26Z','#5d4c40');
          else pad('M'+(x+8)+' 46l38 -33l45 33Z',i?'#613d34':'#5f6267');
          for(let j=0;j<3;j++){
            vlak('#eee9dd',x+17+j*24,51,14,24);
            vlak('#334253',x+19+j*24,53,10,19);
          }
          rond(x+14,69,11,15,'#526940');
          vlak('#384458',x+3,115,91,36);
          for(let j=0;j<3;j++)vlak('#c6d1d1',x+7,120+j*9,70-j*8-i*4,3);
        }
        break;
      }
      case 'regiorond':{
        vlakje(96,96);
        rond(48,48,47,47,'#dcd7ad');
        rond(48,42,41,38,'#a2c6d4');
        for(const x of [19,36,53]){
          vlak('#dcd3ac',x,25,16,19);
          pad('M'+(x-1)+' 28l9 -12l10 12Z','#863b31');
        }
        for(let j=0;j<3;j++)vlak('#a94432',11+3*j,42+j*8,75-j*6,7);
        vlak('#d6ac44',25,73,49,6);
        break;
      }
      case 'eloslinger':{
        vlakje(355,102);
        pad('M1 42Q106 4 216 55C255 78 278 97 310 89Q353 77 342 10Q370 83 318 96C253 125 202 11 1 42Z','#807986');
        break;
      }
      case 'drijfwerk':
      case 'drijfvaan':{
        // De losse letters zijn één doorlopend beeldmerk, met een smalle
        // lichte rand rondom de antraciet-, zilver- en blauwtinten.
        const vlag=merk==='drijfvaan';
        if(vlag){
          vlakje(300,174);vlak('#e4e6ed',0,0,300,174);
          g.translate(13,59);g.scale(.79,.84);
        }else vlakje(339,60);
        const dik='#313e4e',blauw='#42649a',grijs='#a2afbf';
        const tekstdeel=[
          [dik,'M4 9H20Q46 9 46 32Q46 55 20 55H4Z M16 20V44H21Q33 44 33 32Q33 20 21 20Z'],
          [dik,'M45 21H56V26Q60 19 68 20V32Q57 30 57 40V55H45Z'],
          [dik,'M69 21H81V55H69Z M69 12A6 6 0 1 1 81 12A6 6 0 1 1 69 12Z'],
          [dik,'M81 21H94L100 40L107 21H119L106 55H94Z'],
          [dik,'M150 41H127Q129 50 141 44L148 49Q143 56 133 56C108 56 109 20 133 20Q152 20 150 41ZM127 34H139Q137 23 128 31Z'],
          [grijs,'M162 26Q157 21 157 16Q157 6 170 6Q178 6 184 12L177 20Q169 12 168 17Q168 20 180 33Q182 29 182 24H193Q193 32 188 40L202 54H185L180 49Q173 56 165 56C146 56 145 34 162 26ZM169 34Q157 42 167 46Q171 46 174 42Z'],
          [blauw,'M189 8H218V19H201V26H216V37H201V55H189Z'],
          [blauw,'M219 5H231V55H219Z'],
          [blauw,'M232 38C232 14 270 14 270 38C270 62 232 62 232 38ZM243 38C243 48 258 48 258 38C258 27 243 27 243 38Z'],
          [blauw,'M266 21H278L284 40L290 21H300L306 40L312 21H324L312 55H301L295 38L289 55H278Z']
        ];
        g.lineJoin='round';
        for(const [,s] of tekstdeel)pad(s,'#e1e2e3',4.7);
        for(const [k,s] of tekstdeel){
          g.fillStyle=k;g.fill(new Path2D(s),'evenodd');
        }
        rond(329,11,7.8,7.8,'#e9ebee');rond(329,11,6.1,6.1,blauw,1.3);
        tekst('R',326.45,7.45,5.6,7.1,blauw);
        break;
      }
      case 'weele':{
        vlakje(482,86);
        g.lineCap='round';g.lineJoin='round';
        const k='#2257a0',r='#d03625';
        // Contour van de kleine auto links en de steeksleutel rechts.
        pad('M4 63C7 43 23 24 48 24C54 24 60 26 63 39C77 39 85 48 87 61M31 61H57',r,5.9);
        for(const x of [18,69])rond(x,65,6,6,r,5.9);
        pad('M427 73L451 47C448 35 454 26 467 26Q459 36 465 41Q471 46 477 35Q479 51 462 54L436 80Q431 83 428 79Z',r,4.7);
        g.save();g.transform(1,0,-.071,1,6,0);
        const f='900 92px "Arial Black",Arial,sans-serif';
        tekst('Autobedrijf',161,3,179,34,k,f,1.7);
        tekst('van',98,47,105,36,k,f,3.4);
        tekst('Weele',223,35,181,48,k,f,3.4);
        g.restore();break;
      }
      case 'aixamweele':{
        vlakje(112,132);
        pad('M1 130V54A55 53 0 0 1 111 54V130Z','#101a36');
        const staal=g.createLinearGradient(9,53,102,40);
        for(const [a,k] of [[0,'#6a7c93'],[.224,'#e6e5d6'],[.404,'#eeeada'],[.71,'#9299ac'],[1,'#f3eddf']])staal.addColorStop(a,k);
        rond(56,53,42,42,'#9c393b',4.5);
        rond(56,53,40,40,staal,5.8);
        pad('M22 76L47 20H66L90 76H72L67 65H44L40 76ZM49 51H63L56 32Z',staal);
        tekst('AIXAM',10,105,92,17,'#e3e1d7','900 92px "Arial Black",Arial,sans-serif',3);
        break;
      }
      case 'weelepictogram':{
        vlakje(79,61);
        vlak('#426086',5,0,21,21);rond(15.5,10,8,8,'#e1e2d4');
        vlak('#bd5634',10,9,12,2.5);
        vlak('#c4c8c8',0,23,29,17);vlak('#42685d',41,20,37,20);vlak('#55a35d',53,25,26,18);
        vlak('#17563d',3,45,17,16);
        pad('M11 59Q2 51 7 48Q10 46 11 49Q15 45 17 49Q18 53 11 59','#e7eae3');
        pad('M12 47L8 53H11L9 58L14 51H12Z','#1d694d');break;
      }
      case 'weeleschild':{
        vlakje(100,40);
        // De kleine bovenregel is niet leesbaar op de opname.
        for(const x of [1,97])vlak('#ddd6ca',x,1,2,38);
        for(const y of [1,37])vlak('#ddd6ca',1,y,97,2);
        for(const x of [14,22,29,36,45,51,60,67,76,82])vlak('#d1c6b7',x,7,5,8);
        tekst('EIGEN RISICO',12,20,76,11,'#ebdfce');
        break;
      }
      case 'weelewas':{
        vlakje(315,38);
        tekst('WASPLAATS',1,2,313,34,'#31598b','900 92px Arial,sans-serif',2.4);
        break;
      }
      case 'weelehoogte':{
        vlakje(420,22);
        pad('M5 11L16 3V19ZM415 11L404 3V19Z','#a13229');
        tekst('MAX. DOORRIJHOOGTE 2.05mtr',28,4,363,14,'#323a45');
        break;
      }
      case 'weststrate':{
        // De zes kleine merken staan in twee kolommen links van het
        // blauwe schild. De witte onderstrook volgt het gebogen schild.
        vlakje(677,204);
        const wit='#f4f3ee',k='#172f6c',rood='#a9332c',blauw='#1a3e83';
        const vet='900 92px "Arial Black",Arial,sans-serif';
        vlak(wit,0,0,677,204);
        pad('M0 158L677 119V204H0Z',blauw);
        pad('M266 62Q266 31 305 28Q447 11 627 28Q665 31 665 60L665 145Q665 176 628 180Q467 193 301 179Q266 176 266 148Z',k);
        pad('M271 62Q271 36 306 33Q458 16 626 33Q659 36 659 60L659 145Q659 171 627 175Q467 188 302 174Q271 171 271 148Z',wit);
        pad('M279 62Q279 44 311 41Q459 24 623 41Q651 44 651 62V137Q465 120 279 143Z',blauw);
        g.save();g.transform(1,-.037,0,1,1,10);
        tekst('GEBR.',304,61,103,27,wit,vet,1.3);
        tekst('WESTSTRATE',304,92,302,31,wit,vet,1.3);
        g.restore();
        tekst('SINCE 1929',477,144,141,18,k,'500 92px Arial,sans-serif');
        // Merken op de gefotografeerde gevelplaat.
        pad('M22 44Q61 23 104 44Q65 67 22 44Z',k,2.4);
        tekst('DELVANO',23,37,80,15,k,vet);
        tekst('TOYOTA',137,27,73,14,rood,vet);
        vlak('#73767a',136,46,99,1.5);
        tekst('MATERIAL HANDLING',136,54,99,9,'#383d43');
        tekst('dewulf',14,84,69,18,rood,vet);
        vlak(rood,86,84,17,17);
        pad('M103 89Q81 95 103 101',wit,2);
        pad('M153 87L190 70L227 87L190 105Z','#37353b');
        pad('M156 87L190 72L224 87L190 103Z','#c83429');
        tekst('KUHN',167,81,46,12,wit,vet);
        tekst('Kubota',18,122,87,16,'#188395',vet,1);
        pad('M133 120H162L160 135L136 137Z','#232731');
        tekst('T',141,123,14,10,'#dddfe3',vet);
        tekst('GIANT',168,121,65,15,'#272933',vet,1);
        vlak('#bb392b',183,118,4,20);break;
      }
      case 'nhlandbouw':
      case 'nhgeel':
      case 'westlang':{
        const geel='#eeba31',k='#142d67',wit='#f1eddd',vet='900 92px "Arial Black",Arial,sans-serif';
        const land=(x,y,b,h)=>{
          g.save();g.translate(x,y);g.scale(b/300,h/78);
          pad('M4 13Q4 4 22 4H282Q296 4 296 13V61Q296 74 280 74H21Q4 74 4 61Z',geel);
          pad('M4 13Q4 4 22 4H282Q296 4 296 13V61Q296 74 280 74H21Q4 74 4 61Z',k,3);
          pad('M4 50Q150 40 296 50V64Q296 74 276 74H21Q4 74 4 62Z',k);
          pad('M33 44L33 32Q28 23 16 19Q12 38 33 44ZM37 44V32Q42 22 54 19Q58 39 37 44ZM35 29Q23 19 35 9Q47 19 35 29ZM29 23Q23 20 18 17Q21 12 29 11ZM41 23V11Q49 12 52 17Z',k);
          tekst('NEW HOLLAND',66,14,215,22,k,vet,1.5);
          tekst('AGRICULTURE',70,54,161,13,wit,'600 92px Arial,sans-serif');
          g.restore();
        };
        if(merk==='nhlandbouw'){
          vlakje(112,334);
          vlak(geel,0,0,112,334);
          g.save();g.translate(17,310);g.rotate(-Math.PI*.5);land(0,0,288,79);g.restore();
        }else if(merk==='nhgeel'){
          vlakje(164,178);vlak(geel,0,0,164,178);
          land(12,21,140,38);
          tekst('GEBR. WESTSTRATE',16,72,133,10,k,vet);
          // De kleine regels zijn op de opname gedeeltelijk afgedekt.
          for(const [j,l] of [98,81,112,94,58].entries())vlak('#997735',22,103+9*j,l,2.5);
        }else{
          vlakje(1020,102);
          vlak('#ede6cf',0,0,1020,102);
          land(9,8,309,86);vlak(k,331,11,2,81);
          tekst('GEBR. WESTSTRATE',362,22,635,57,k,vet,1.6);
        }
        break;
      }
      case 'westt7':{
        vlakje(90,83);g.lineCap='round';g.lineJoin='round';
        for(const y of [6,17])pad('M47 '+(y+8)+'l8 -9l8 9','#efefeb',2.1);
        for(const y of [60,70])pad('M47 '+y+'l8 9l8 -9','#efefeb',2.1);
        pad('M31 31H58L56 35H46L35 53H29L40 35H28ZM62 31H85L82 36L59 53H51L77 35H60Z','#f4f1ed');
        tekst('NEW HOLLAND',0,36,26,2.6,'#edeeed');
        break;
      }
      case 'kruingroente':{
        vlakje(183,201);
        const donkergroen='#123d32',inkt='#293035';
        vlak('#e9e6d9',0,0,183,201);
        pad('M0 0H183V34L91 48L0 34Z',donkergroen);
        tekst('VAN KRUININGEN',6,7,171,21,'#dfc480','bold 92px Arial Narrow,Arial,sans-serif',1.8);
        tekst('verkoop van:',31,57,121,18,inkt,'bold 92px Trebuchet MS,Arial,sans-serif');
        const f='italic 92px Georgia,serif';
        tekst('aardappelen',20,84,143,19,inkt,f);
        tekst('groente & fruit',7,111,169,21,inkt,f);
        for(const [x,y,a,b,k,r] of [[17,171,22,18,'#8e7351',.58],[41,158,24,17,'#809348',-.6],
          [107,161,39,14,'#dc914a',-.48],[157,159,29,17,'#758945',-.33],[144,182,32,24,'#b3b785',.12],
          [74,181,29,18,'#baa06d',-.55],[33,184,19,13,'#c9b181',.42],[15,193,15,12,'#b2925d',-.35],
          [59,195,17,13,'#d7c08a',0],[90,194,16,12,'#b78d59',-.22],[113,186,15,11,'#baa579',.4],
          [145,188,28,21,'#d3d3b0',.18],[164,179,12,10,'#e1e2bb',0]])rond(x,y,a,b,k,0,r);
        for(const x of [4,179])for(const y of [42,138])rond(x,y,1.8,1.8,'#918b78');
        break;
      }
      case 'kruinzeeuws':{
        vlakje(150,100);
        vlak('#283c8a',0,0,150,100);
        for(const y of [15,43,71]){
          pad('M0 '+y+'q18 -8 37 0t38 0t38 0t37 0v14q-18 -8 -37 0t-38 0t-38 0t-37 0Z','#e7e5dd');
        }
        // Klein provincieschild op de geplooide stroken.
        pad('M54 31L49 16L61 21L66 13L75 20L83 12L89 21L101 16L96 31Z','#daa855');
        pad('M52 31H98V54Q98 73 75 84Q52 73 52 54Z','#edb249');
        pad('M52 53Q63 49 75 53T98 53Q99 72 75 84Q51 72 52 53Z','#283b83');
        pad('M56 59Q63 55 75 59T94 59M61 69Q67 65 75 69T89 69','#e7e5dd',4);
        pad('M63 37L74 34L75 41L81 42L88 49Q98 33 83 36Q88 28 92 34Q98 45 89 54L81 52L78 47L71 53L64 50L60 43L68 47L72 42L64 41Z','#a33429');
        break;
      }
      case 'kruinkrijt':{
        vlakje(102,231);
        const wit='#efdfb9',inkt='#342b24';
        const rand=(s,k)=>{pad(s,inkt,3);pad(s,k)};
        rand('M13 90L19 32L27 29L31 16Q48 -8 66 8Q78 13 74 28Q93 46 95 92L91 163Q84 194 74 203L80 221H56L48 210L42 221H18L24 204Q5 166 7 117Z','#e8a161');
        rand('M23 45Q14 20 33 20Q51 -13 67 19Q86 21 75 46H67Q59 34 49 34Q38 33 34 48Z',wit);
        for(const x of [43,58])rond(x,46,2,4,inkt);
        pad('M42 54Q48 62 61 54Q49 74 42 54Z',inkt);
        rond(51,131,40,67,'#242527');rond(51,131,41,68,'#f8cb8e',3.3);
        g.save();g.transform(1,-.13,0,1,0,7);
        tekst('AARDAPPELS',17,99,68,13,'#e6e3d6','600 92px Arial Narrow,Arial,sans-serif');
        tekst('groente & fruit',20,130,62,11,'#e6e3d6','italic 92px Georgia,serif');
        g.restore();break;
      }
      case 'kruinman':{
        // De losse plank is rondom de verkoper en zijn mand uitgezaagd.
        // Teken het silhouet ook aan de kant van de winkel.
        vlakje(158,253);
        const lijn='#332724',wit='#e9e5d4',jas='#2d2b37',rood='#b53528',vel='#eac9a5';
        const rand=(s,k,w=2.2)=>{pad(s,lijn,w*1.72);pad(s,k)};
        const ovaal=(x,y,b,h,k,r=0)=>{rond(x,y,b,h,lijn,3.8,r);rond(x,y,b,h,k,0,r)};
        const loof=(x,y,r,k)=>{
          g.save();g.translate(x,y);g.rotate(r);
          rand('M0 0Q-16 -12 -8 -26Q-1 -33 5 -19Q14 -21 10 -12Z',k,1.6);
          pad('M0 0L-3 -21',lijn,1.2);g.restore();
        };
        // Donkere jas, witte manchetten en klompen.
        rand('M54 85L85 85Q104 87 111 119L117 156L101 196L109 223L86 236L69 218L49 228L32 215L45 176Q34 155 45 124L29 98L27 64L43 62L52 90Z',jas);
        rand('M50 206Q42 212 36 208Q13 191 10 212Q10 229 35 232L62 234L66 217Z','#d4a535');
        rand('M89 220L68 217Q62 200 47 206Q36 221 52 231Q73 247 113 244L121 226Z','#edbd46');
        rand('M60 86L84 84L78 111L67 105Z',wit);
        rand('M59 86L72 92L81 86L81 98L72 95L62 99Z',rood);
        // Houten kist met appels op één hand.
        rand('M34 65L21 64Q12 60 14 54L38 53L48 63L45 71L37 70Z',wit);
        for(const [x,y,k] of [[16,23,'#8c2c31'],[29,16,'#333055'],[42,16,'#3f364c'],[53,21,'#53643e'],[23,29,rood],[38,27,'#ca5233'],[51,29,rood],[61,32,'#83472d']])ovaal(x,y,8,7,k);
        rand('M5 30L67 34L64 57L4 51Z','#ac713b');
        pad('M5 39L65 45M11 31L10 51M55 34L54 56M29 32L28 53',lijn,1.3);
        // Pet, gezicht en verwonderde blik.
        rand('M68 43Q71 28 92 31Q110 33 114 54Q127 44 131 57Q133 71 116 71Q102 89 84 87Q64 85 61 64Q45 67 47 54Q51 43 68 43Z',vel);
        rand('M52 33Q66 17 89 22Q110 20 117 45L110 52L100 40L68 35Q54 41 45 34Z',jas);
        pad('M52 33Q70 31 90 38','#67636b',2);
        for(const x of [73,82]){ovaal(x,43,4,6,wit);rond(x-1,45,1.7,2.7,lijn)}
        pad('M65 59Q82 68 95 59Q89 78 79 72Q74 69 65 59Z',lijn);
        pad('M81 69Q86 64 91 67L86 72Z','#b7483c');
        pad('M117 62Q122 56 125 61M59 50Q64 40 73 52Q74 61 61 62',lijn,1.8);
        // Bloemkool en mand met prei, maïs en tomaten.
        for(let i=0;i<6;i++)loof(77,135,i*1.05,'#64933f');
        for(const [x,y]of [[64,122],[75,114],[88,122],[81,133],[68,135],[76,125]])rond(x,y,10.8,10.8,wit);
        ovaal(56,136,9,7,'#e1dbcb');ovaal(94,138,9,8,'#ebe2d3');
        for(const a of [-.26,.12,.43,.72])loof(132,166,a,'#7f9945');
        for(const a of [-.67,-.31,.04,.32])loof(133,247,a,'#67903b');
        for(let i=0;i<2;i++)ovaal(79,156+i*7,23,5,'#e1bf49',.39);
        ovaal(101,167,10,9,rood);ovaal(118,166,10,10,'#d24529');
        rand('M77 170Q110 177 145 171Q148 215 123 220Q80 222 77 170Z','#dbad59');
        pad('M82 187Q111 194 141 188M88 202Q113 209 135 201M92 176L104 214M113 176L114 217M134 174L123 215',lijn,1.3);
        pad('M94 174Q98 123 123 139Q134 145 135 174','#c4914c',5);
        break;
      }
      case 'bonneesperance':{
        vlakje(300,42);
        tekst('La Bonne Espérance',11,8,278,27,'#f1efe6','400 96px Georgia,Times New Roman,serif');
        break;
      }
      case 'rijksapk':{
        vlakje(110,122);
        const wit='#e4e6df',blauw='#344564';
        pad('M1 121V47A54 46 0 0 1 109 47V121Z',blauw);
        rond(55,50,45,43,wit,4);
        pad('M17 51H93L89 42L77 39L70 24H40L33 39L21 42ZM40 38L45 28H65L70 38Z',wit);
        for(const x of [32,78])rond(x,53,5,5,wit,3);
        tekst('APK',27,62,56,16,wit,'900 92px Arial Black,Arial,sans-serif',2);
        tekst('ERKEND',10,99,90,16,wit);
        break;
      }
      case 'rijksmolendijk':{
        vlakje(520,106);
        const groen='#384e2b',grijs='#3e4543';
        const verloop=g.createLinearGradient(0,0,520,0);
        verloop.addColorStop(0,'#e4e5e1');verloop.addColorStop(.57,'#e4e5e0');
        verloop.addColorStop(.818,'#839758');verloop.addColorStop(1,'#365032');
        vlak(verloop,0,0,520,106);
        for(let i=0;i<22;i++){
          const x=371+i*7,y=16+(i*37)%57;
          pad('M'+x+' 111q-5 -39 17 '+(y-111)+'q-4 36 -11 '+(111-y)+'Z',i%2?'#627d49':'#7a9a54');
        }
        // Paarse krokussen op het rechter uiteinde van de lichtbak.
        for(const [x,y,a,l] of [[414,70,-.34,.953],[484,58,.38,.933],[452,69,-.19,1.172],[432,94,-.49,.906],[471,101,.27,.917]]){
          g.save();g.translate(x,y);g.rotate(a);g.scale(l,l);
          pad('M-3 1L0 49L4 42L3 -5Z','#9cad77');
          for(let j=0;j<5;j++){
            g.save();g.rotate((j-2)*.284);
            pad('M0 1C-11 -7 -22 -42 -4 -49Q8 -56 11 -39Q15 -16 0 1Z',
                ['#75679f','#a596c8','#7562aa','#baaddc','#9385c0'][j]);
            pad('M-1 -5Q-8 -31 -5 -44M1 -5Q3 -18 4 -39','#65518b',1.3);
            g.restore();
          }
          g.restore();
        }
        pad('M15 66Q6 21 62 12Q66 63 21 68L45 33Z',groen);
        pad('M19 72Q55 57 77 63L71 73Q48 68 19 75Z','#777e62');
        tekst('Molendijk',79,12,249,48,groen,'bold 92px Georgia,serif');
        tekst('hovenier & bestrating',81,71,247,20,grijs,'600 92px Arial,sans-serif');
        break;
      }
      case 'velzendruk':
      case 'velzenplaat':{
        const klein=merk==='velzenplaat';
        if(klein){
          vlakje(215,145);
          tekst('DRUKKERIJ',15,24,185,23,'#d2d9d8','bold 92px Georgia,serif');
          tekst('VAN VELZEN',19,64,177,24,'#d8dcdd','bold 92px Georgia,serif');
          tekst('B.V.',84,102,45,17,'#d8dcdd','bold 92px Georgia,serif');
          for(const x of [6,209])for(const y of [6,139])rond(x,y,1.9,1.9,'#929d98');
        }else{
          vlakje(224,225);
          rond(112,113,109,109,'#1c255d');
          rond(111.5,110,81.4,81.4,'#eeeae1',1.8);
          pad('M64 91Q78 96 87 111L99 142Q127 89 179 56L190 58Q125 118 106 174L93 172Q80 125 64 91Z','#ecce55');
        }
        break;
      }
      case 'orchidee': {
        vlakje(579,61);
        const k='#27202b',t='#867a82';
        vlak('#b5b4b8',314,0,.7,61);
        for(const [a,b,x,y,r] of [[11,7,83,31,.08],[7,15,90,18,-.34],[9,9,102,22,.55],[8,14,90,43,.38],[10,8,105,38,-.4]])rond(x,y,a,b,t,1.08,r);
        pad('M88 27 Q110 36 99 49 Q95 42 88 27 M97 29 Q116 0 111 19 Q110 31 97 29',k);
        rond(102,32,8.2,9.5,k);rond(102,32,3.8,7.6,'#e3e3ea');
        tekst('BRUIDSHUIS',111,14,47,7,k,serif,1.6);
        tekst('RCHIDEE',111,24,61,15,k,serif,3.7);
        pad('M115 33 Q126 59 170 39 Q126 62 114 37Z',k);
        break;
      }
      case 'vermare': {
        vlakje(650,65);const k='#f7f6f4',v='#f9cc49';fietsem(28,32,20,v);
        tekst('BIKE',57,15,141,32,k,'bold 92px Arial,sans-serif');
        tekst('Totaal',209,15,180,32,k,'92px "Trebuchet MS",Arial,sans-serif',1.2);
        vlak(v,410,16,2,31);tekst('VERMARE',434,15,208,32,k,normaal);break;
      }
      case 'fietsraam':
        vlakje(100,100);g.globalAlpha=.6;fietsem(50,50,45,'#f1f0eb');break;
      case 'totaal': {
        vlakje(150,129);
        const gr=g.createLinearGradient(36,68,112,44);
        gr.addColorStop(0,'#ffb10c');gr.addColorStop(.24,'#f25037');gr.addColorStop(.67,'#176adf');gr.addColorStop(1,'#52bfe9');
        pad('M47 64 C63 62 78 30 100 32 C128 34 121 63 98 64 C74 66 58 45 37 47',gr,11);
        pad('M34 46 C59 36 80 75 110 64 M50 74 Q61 77 78 67','#ec3c35',8);
        tekst('TotalEnergies',18,91,114,17,'#e14339','bold 92px Arial,sans-serif');break;
      }
      case 'dhl': {
        vlakje(200,88);
        const k='#cc2130';tekst('DHL',44,25,109,38,k,'italic 900 92px Arial,sans-serif');
        for(let j=0;j<3;j++){vlak(k,6,40+8*j,34,4);vlak(k,159,40+8*j,35,4)}
        vlak('#ffcb13',28,44,142,2);break;
      }
      default:throw new Error('Onbekend beeldmerk '+merk)
    }
  };
  const tekenBord = d => (g, w, h) => {
    if (d.grond) { omtrek(g, d.vorm, w, h); g.fillStyle = d.grond; g.fill(); }
    g.save(); omtrek(g, d.vorm, w, h); g.clip();
    if(d.beeld){g.save();tekenMerk(g,d.beeld,w,h,d);g.restore()}
    for (const r of d.regels || []) {
      const y = (r.y ?? .5) * h;
      if (r.band) { g.fillStyle = r.band; g.fillRect(0, y - r.h * h / 2, w, r.h * h); }
      if (r.blok) { g.fillStyle = r.blok; g.fillRect(((r.x ?? .5) - r.b / 2) * w, y - r.h * h / 2, r.b * w, r.h * h); }
      if (r.t) schrijf(g, r.t, r.font, r.h * h, (r.x ?? .5) * w, y + (r.band ? 0 : r.h * h * .04), (r.b ?? .92) * w, r.kleur || '#111111', r.omlijn);
    }
    g.restore();
    if (d.rand) { const l = Math.max(2, Math.min(w, h) * .055); g.lineWidth = l; g.strokeStyle = d.rand; if (d.vorm === 'rond') { g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - l, h / 2 - l, 0, 0, 7); g.stroke(); } else g.strokeRect(l / 2, l / 2, w - l, h - l); }
  };
  const vakBord = d => { const p = d.ppm || 170, sleutel = JSON.stringify([d.b, d.h, d.grond, d.rand, d.vorm, d.regels, d.beeld, p]); let v = vakken.get(sleutel); if (!v) vakken.set(sleutel, v = vraag(d.b * p, d.h * p, tekenBord(d))); return v; };
  const vakRond = d => { const sleutel = 'rond' + d.d + d.grond + d.rand + d.band; let v = vakken.get(sleutel); if (!v) vakken.set(sleutel, v = vraag(d.d * 170, d.d * 170, (g, w, h) => { tekenBord({ grond: d.grond, rand: d.rand, vorm: 'rond' })(g, w, h); if (d.band) { g.fillStyle = d.band; g.fillRect(w * .1, h * .42, w * .8, h * .16); } })); return v; };
  const vakVlag = d => { const sleutel = 'vlag' + d.tekst + d.grond + d.b + d.v; let v = vakken.get(sleutel); if (!v) vakken.set(sleutel, v = vraag(d.b * 120, d.v * 120, (g, w, h) => { g.fillStyle = d.grond; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); schrijf(g, d.tekst, 'zwaar', w * .74, 0, w * .03, h * .9, d.kleur, 'rgba(90,70,0,.45)'); g.restore(); })); return v; };
  const vakStrand = () => { let v = vakken.get('strand'); if (!v) vakken.set('strand', v = vraag(110, 360, (g, w, h) => { g.beginPath(); g.moveTo(w * .08, h * .02); g.bezierCurveTo(w * .95, h * .01, w * 1.05, h * .3, w * .72, h * .55); g.lineTo(w * .08, h * .98); g.closePath(); const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#7fb6d8'); q.addColorStop(.55, '#e8f2f7'); q.addColorStop(1, '#8fc0dc'); g.fillStyle = q; g.fill(); g.save(); g.clip(); g.fillStyle = '#c99a5b'; g.beginPath(); g.moveTo(w * .22, h * .42); g.lineTo(w * .72, h * .42); g.lineTo(w * .42, h * .68); g.fill(); for (const [a, b, r, c] of [[.34, .36, .2, '#f4e7d0'], [.62, .34, .2, '#e79bb0'], [.48, .25, .22, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.arc(a * w, b * h, r * w, 0, 7); g.fill(); } g.restore(); })); return v; };

  // vlakken met opschrift: per vak van 80 m bij elkaar (vlaggen apart, die zie je van ver)
  const SCHRIFT = new Map(), schrift = (F, ver) => { const k = (ver ? 'v' : 'n') + Math.floor(F.x / 80) + ',' + Math.floor(F.y / 80); let s = SCHRIFT.get(k); if (!s) SCHRIFT.set(k, s = { p: [], n: [], u: [], i: [], ver }); return s; };
  const prent = (F, p, N, v, deel, ver) => { const S = schrift(F, ver), i = S.p.length / 3, n = F.N(N[0], N[1], N[2]), [u0, u1] = deel || [0, 1]; p.forEach((q, j) => { S.p.push(...F.P(q[0], q[1], q[2])); S.n.push(...n); S.u.push([u0, u1, u1, u0][j], j < 2 ? 1 : 0, v); }); S.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };

  // Klein smeedwerk rond de openbare gebouwen. De staven gaan in dezelfde
  // geometrie als de overige objecten in de straat.
  const ijzer=kl('#24262b'), koper=kl('#98754a');
  const boog=(F,x,z,o,rx,rz,r,k,a=0,b=Math.PI*2,n=14,ver=false,zij=false)=>{
    let p;
    for(let i=0;i<=n;i++){
      const u=a+(b-a)*i/n, c=Math.cos(u)*rx,q=[x+(zij?0:c),z+Math.sin(u)*rz,o+(zij?c:0)];
      if(i)stang(F,'metaal',p,q,r,k,ver);
      p=q;
    }
  };
  const lantaarn=(F,x,z,o,s=1)=>{
    const M=bak(F,'metaal'),h=z+.36*s;
    zuil(M,F,x,o,z,h,.085*s,.204*s,4,kl('#dfd4b8'),{fase:Math.PI/4,bodem:true});
    zuil(M,F,x,o,z-.073*s,z,.06*s,.122*s,4,ijzer,{fase:Math.PI/4});
    zuil(M,F,x,o,h,h+.144*s,.238*s,.031*s,4,ijzer,{fase:Math.PI/4});
    bol(M,F,x,h+.19*s,o,.042*s,ijzer);
    for(const i of [-1,1])for(const j of [-1,1])stang(F,'metaal',[x+i*.064*s,z,o+j*.064*s],[x+i*.145*s,h,o+j*.145*s],.021*s,ijzer);
    for(const y of [z-.025*s,h+.1*s])stang(F,'metaal',[x,y,.015],[x,y,o],.035*s,ijzer);
    boog(F,x,z-.14*s,o*.54,o*.4,.116*s,.024*s,ijzer,-3.15,1.3,11,false,true)
  };
  const klokkenspel=(F)=>{
    // De wijzers volgen dezelfde klok als het licht (ook na een tijdsprong).
    const p=new THREE.Vector3(...F.P(0,11.32,.124)), n=new THREE.Vector3(...F.N(0,0,1));
    const hand=(l,b,o)=>{
      const geo=new THREE.BoxGeometry(b,l,.013);geo.translate(0,l*.4,o);
      const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0xf9dd92}));
      m.name='winkels_wijzer';m.position.copy(p);m.matrixAutoUpdate=false;
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);const q=m.quaternion.clone();
      m.updateMatrix();scene.add(m);K.zicht(m,K.mobiel?76:141,F.x,F.y);
      return h=>{m.quaternion.copy(q);m.rotateZ(-h*Math.PI*2);m.updateMatrix()}
    };
    const min=hand(.612,.032,0),u=hand(.428,.05,.024),klok=document.getElementById('klok');
    let t=-1,gezien;
    const zet=(dt=0)=>{if((t-=dt)>0)return;t=.35;
      const tekst=klok?.textContent;if(gezien===tekst)return;
      const [a,b]=(tekst||'12:00').split(':').map(Number);if(!Number.isFinite(a+b))return;
      gezien=tekst;min(b/60);u((a+b/60)/12)
    };zet();K.opFrame.push(zet)
  };
  // ---------- de dingen
  // Het plein. Alle maten zijn afstanden op de voordeurgevel ten opzichte van
  // het maaiveld van het pand. Gedeelde materialen en één opschriftenatlas.
  const bloesem=(F,a,z,o,s,rood=true)=>{
    const B=bak(F,'glad'),pot=kl('#4c433b'),blad=kl('#486139'),licht=kl('#7c913f');
    zuil(B,F,a,o,z,z+.31*s,.135*s,.211*s,10,pot,{deksel:true});
    zuil(B,F,a,o,z+.28*s,z+.31*s,.226*s,.222*s,10,kl('#2e2f2c'));
    for(let i=0;i<7;i++){
      const x=a+.144*s*Math.sin(2.42*i), y=o+.143*s*Math.cos(2.42*i), t=z+s*(i===0?.479:.347+.036*(i%3));
      bol(B,F,i?x:a,t,i?y:o,.125*s,i%3?blad:licht,5,.9);
      if(rood)for(let j=0;j<2;j++)bol(B,F,x+.067*s*j,t+.062*s+.024*s*j,y+.067*s,.054*s,kl(['#b62a40','#db3443','#e9a1a1','#c01e41'][(i+j)%4]),5,.83);
    }
  };
  const bistro=(F,x,o,bank=false)=>{
    const M=bak(F,'glad'),k=kl('#4e4c47'),stoel=kl('#26252a'),r=bank?.344:.36;
    kist(M,F,x-r,x+r,.726,.763,o-r,o+r,k);
    if(bank){
      zuil(M,F,x,o,.027,.742,.047,.046,8,ijzer);
      zuil(M,F,x,o,.018,.052,.29,.269,8,ijzer,{deksel:true});
    }else{
      for(const i of [-1,1])for(const j of [-1,1])stang(F,'metaal',[x+i*.32,0,o+j*.32],[x+i*.31,.73,o+j*.31],.035,ijzer);
    }
    const a=bank?[1]:[-1,1];
    for(const i of a){
      const y=o+(bank?i*.6:0),p=x+(bank?0:i*.604);
      kist(M,F,p-.204,p+.204,.42,.465,y-.193,y+.193,stoel);
      for(const h of [-1,1]){
        for(const j of [-1,1])stang(F,'metaal',[p+.221*h,.004,y+.215*j],[p+.16*h,.442,y+.166*j],.021,ijzer);
        const t=bank?p+.185*h:p+.158*i,s=bank?y+.158:y+.173*h;
        stang(F,'metaal',[t,.415,s],[t+(bank?0:.094*i),.899,s+(bank?.082:0)],.022,ijzer);
      }
      for(let j=0;j<4;j++){
        const z=.573+.078*j,dx=bank?0:(.20+.014*j)*i,dy=bank?.20+.014*j:0;
        kist(M,F,p+dx-(bank?.193:.014),p+dx+(bank?.193:.014),z,z+.066,y+dy-(bank?.014:.18),y+dy+(bank?.014:.18),stoel);
      }
    }
  };
  // Een echte nis achter de gevel. Vaste delen delen de bestaande lokale
  // geometriebakken, ruiten hebben dezelfde omgevingsspiegeling als de rest.
  // Ver weg blijven alleen de dichte binnenwand, dagkanten en het kozijn staan.
  const nis=(F,d)=>{
    const M=bak(F,'glad',true),G=bak(F,'etalageruit',true),N=bak(F,'glad');
    const k=kl(d.k||'#e3e1d7'),b=d.b,z=d.z,h=z+d.h,a=d.d||1.575,v=kl(d.achter||'#56453b');
    const vloer=kl(d.vloer||'#989187'),lijst=kl('#383536');
    const wand=(p,n,k)=>vlak(M,F,p,n,k);
    wand([[0,z,-a],[b,z,-a],[b,h,-a],[0,h,-a]],[0,0,1],v);
    wand([[0,z,0],[0,z,-a],[0,h,-a],[0,h,0]],[1,0,0],v);
    wand([[b,z,-a],[b,z,0],[b,h,0],[b,h,-a]],[-1,0,0],v);
    wand([[0,z,.02],[b,z,.02],[b,z,-a],[0,z,-a]],[0,1,0],vloer);
    wand([[0,h,-a],[b,h,-a],[b,h,0],[0,h,0]],[0,-1,0],kl('#a69985'));
    for(const x of [0,...(d.stijlen||[]),b])kist(M,F,x-.034,x+.034,z-.019,h+.019,-.098,.072,k);
    for(const y of [z,...(d.regels||[]),h])kist(M,F,-.026,b+.026,y-.032,y+.032,-.082,.071,k);
    kist(M,F,-.049,b+.049,z-.068,z-.016,-.097,.132,lijst);
    vlak(G,F,[[.022,z+.023,.025],[b-.022,z+.023,.025],[b-.022,h-.02,.025],[.022,h-.02,.025]],[0,0,1],kl('#778589'));
    const n=Math.max(1,Math.floor(b/.91));
    for(let i=0;i<n;i++){
      const x=b*(i+.5)/n;
      zuil(N,F,x,-.53,h-.052,h-.008,.092,.063,7,kl('#e3d6ba'),{bodem:true});
    }
    return {M,G,N,b,z,h,a};
  };
  // Ringen met een uitgesproken taille, korte of lange rok en zachte plooien.
  const pop=(F,x,z,o,s,k,l,p,lang=true)=>{
    const B=bak(F,'glad'),steun=kl('#b4a590'),linnen=kl('#e8dac0');
    const plaats=(a,y,d)=>[x+a*s,z+y*s,o+d*s];
    const ring=(y,a,b,i,n)=>{
      const t=2*Math.PI*i/n;
      const r=1+(y<.93?.079:0)*Math.sin(7*t+.769*y);
      return plaats(a*Math.cos(t)*r,y,-b*Math.sin(t)*r);
    };
    zuil(B,F,x,o,z,z+.034*s,.207*s,.207*s,10,steun,{deksel:true});
    zuil(B,F,x,o,z+.034*s,z+1.106*s,.022*s,.022*s,6,steun);
    const stof=kl(k),band=kl(l);
    const y=lang?.152:.645,r=lang?.352:.243;
    const vorm=[[y,r,.209,band],[y+.033,r,.207,stof],[.836,.202,.149,stof],[.943,.158,.124,band],[.971,.158,.123,stof],[1.135,.19,.149,stof],[1.258,.213,.126,stof],[1.312,.077,.089,linnen],[1.433,.061,.071,steun]];
    const n=14;
    for(let j=1;j<vorm.length;j++){
      const [v,w,h,c]=vorm[j-1],[u,m,q]=vorm[j];
      for(let i=0;i<n;i++){
        const hoek=2*Math.PI*(i+.5)/n;
        const tint=(i%2?.87:1.04)*(Math.sin(hoek)>.12?.84:1);
        const kleur=c===stof&&p&&i%4===1&&j<7?band:c;
        vlak(B,F,[ring(v,w,h,i,n),ring(v,w,h,i+1,n),ring(u,m,q,i+1,n),ring(u,m,q,i,n)],
          [Math.cos(hoek),(w-m)/(u-v),-Math.sin(hoek)],kleur.map(v=>v*tint));
      }
    }
    zuil(B,F,x,o,z+1.437*s,z+1.46*s,.082*s,.069*s,9,steun,{deksel:true});
    for(const kant of [-1,1]){
      stang(F,'glad',plaats(kant*.159,1.235,0),plaats(kant*.245,1.083,-.01),.132*s,stof);
      stang(F,'glad',plaats(kant*.243,1.09,-.01),plaats(kant*.253,1.058,-.01),.136*s,band);
    }
    for(let i=-5;i<5;i++){
      const t=i*.161,u=t+.161;
      stang(F,'metaal',plaats(.153*Math.sin(t),1.248-.134*Math.cos(t*2),.15),plaats(.153*Math.sin(u),1.248-.134*Math.cos(u*2),.15),.009*s,steun);
    }
  };
  const kledingrek=(F,x,X,z,o,boven,kleuren)=>{
    const B=bak(F,'glad'),k=kl('#343338'),blank=kl('#b99971');
    for(const a of [x,X]){
      stang(F,'metaal',[a,z,o],[a,boven,o],.025,k);stang(F,'metaal',[a,z+.06,o-.253],[a,z+.06,o+.253],.038,k);
    }
    stang(F,'metaal',[x-.048,boven,o],[X+.048,boven,o],.028,k);
    const n=Math.max(1,Math.floor((X-x)/.11));
    for(let i=0;i<n;i++){
      const v=x+(i+.5)*(X-x)/n,r=(.135+.021*(i%3)),t=boven-.15,y=Math.max(z+.06,t-.684-.122*(i%3));
      const c=kl(kleuren[(i+Math.floor(i/3))%kleuren.length]);
      for(const f of [-1,1])stang(F,'glad',[v,boven-.044,o],[v+.016*f,t-.016,o+f*r],.017,blank);
      kist(B,F,v-.046,v+.042,y,t,o-r,o+r,c);
      kist(B,F,v-.038,v+.036,t-.3,t-.011,o+r-.01,o+r+.05,c.map(x=>x*.81));
    }
  };
  const lampion=(F,x,h,o)=>{
    const B=bak(F,'glad'),k=kl('#992822'),goud=kl('#d5a43a'),t=h-.436;
    stang(F,'metaal',[x,h,o],[x,t+.19,o],.012,kl('#503530'));
    const rr=[.076,.125,.181,.217,.227,.221,.184,.128,.081];
    for(let i=1;i<rr.length;i++){
      const z=t-.184+i*.046;
      zuil(B,F,x,o,z-.046,z,rr[i-1],rr[i],12,kl(i%2?'#b73229':'#c53c2b'));
      zuil(B,F,x,o,z-.007,z+.002,rr[i]+.003,rr[i]+.003,12,k);
    }
    for(const y of [t+.176,t-.206])zuil(B,F,x,o,y,y+.03,.084,.085,10,goud,{deksel:true,bodem:true});
    zuil(B,F,x,o,t-.341,t-.207,.037,.018,8,goud,{bodem:true});
    for(let a of [-1,0,1]){
      const hoek=a*.749,px=x+Math.sin(hoek)*.227,po=o+Math.cos(hoek)*.227;
      bol(B,F,px,t,po,.039,goud,5,.94);
    }
  };
  // Massieve letters met smalle afschuining. Per opschrift één keer naar de
  // bestaande materiaalbakken. Afmetingen en dikte zijn in meters.
  // Hoekige, rode gevelletters. Getekend naar de verhoudingen op
  // het front aan de Nieukerckestraat, met uitstekende stokken en voeten.
  const gotisch={
    N:[86,[[0,14],[14,27],[20,25],[20,54],[10,56],[17,68],[20,68],[20,78],[7,65],[1,72],[27,96],[40,100],[54,95],[71,79],[78,64],[78,20],[84,20],[86,15],[73,1],[58,8],[58,60],[55,71],[41,84],[34,85],[34,17],[24,4],[12,7],[5,4]]],
    i:[30,[[0,59],[14,73],[27,64],[23,58],[23,19],[29,15],[16,1],[6,9],[6,55]]],
    e:[43,[[5,12],[5,56],[26,73],[43,51],[21,29],[21,20],[32,14],[39,20],[42,16],[24,0]],[[20,39],[30,50],[20,60]]],
    u:[53,[[0,61],[13,73],[24,65],[21,60],[21,18],[31,22],[31,58],[27,63],[38,73],[49,65],[46,58],[46,21],[53,15],[41,2],[31,14],[17,2],[5,10],[5,55]]],
    k:[51,[[1,93],[14,100],[22,92],[20,86],[20,60],[37,74],[50,56],[35,43],[46,20],[51,17],[39,2],[23,34],[20,30],[20,18],[23,14],[12,2],[1,10],[5,17],[5,87]],[[22,43],[33,54],[27,58],[22,53]]],
    r:[44,[[0,60],[13,73],[22,65],[22,58],[33,74],[44,64],[37,51],[29,57],[22,48],[22,19],[30,15],[17,1],[4,10],[7,14],[7,54]]],
    c:[42,[[5,11],[5,57],[25,73],[41,62],[34,48],[21,59],[21,22],[31,14],[38,20],[41,16],[25,1]]]
  };
  const reliëf=(F,tekst,x,z,o,b,h,d,k,schaduw,schrift=null)=>{
    const letter={
      a:[65,[[2,59],[11,69],[23,74],[42,74],[55,69],[63,59],[63,0],[44,0],[43,8],[33,2],[22,0],[11,2],[3,9],[0,20],[2,31],[8,39],[19,43],[39,46],[42,49],[42,54],[36,58],[27,58],[22,56],[20,51],[1,51]],
         [[41,33],[27,31],[21,27],[21,20],[26,16],[33,16],[40,21]]],
      l:[22,[[0,0],[22,0],[22,100],[0,100]]],
      n:[66,[[1,0],[1,73],[21,73],[21,64],[29,71],[38,74],[47,74],[57,70],[63,62],[65,51],[65,0],[44,0],[44,45],[42,52],[37,55],[30,55],[24,51],[22,44],[22,0]]],
      s:[61,[[0,23],[19,23],[22,17],[29,15],[36,16],[39,19],[38,24],[31,27],[14,31],[5,36],[1,44],[1,56],[5,64],[13,70],[25,74],[37,74],[49,71],[57,64],[60,53],[41,53],[38,57],[30,59],[24,58],[21,55],[22,51],[28,48],[48,43],[57,37],[61,29],[61,19],[57,10],[48,3],[37,0],[22,0],[11,3],[4,10]]],
      B:[68,[[0,0],[44,0],[58,4],[66,14],[67,33],[64,43],[54,50],[62,56],[65,67],[65,82],[57,95],[42,100],[0,100]],
        [[23,18],[23,41],[37,41],[44,36],[44,24],[38,18]],[[23,60],[23,82],[36,82],[42,78],[42,66],[37,60]]],
      R:[70,[[0,0],[23,0],[23,37],[32,37],[47,0],[70,0],[52,42],[61,49],[65,64],[65,81],[58,93],[44,100],[0,100]],
        [[23,56],[23,82],[36,82],[42,76],[42,62],[37,56]]],
      A:[79,[[0,0],[23,0],[27,19],[51,19],[56,0],[79,0],[52,100],[27,100]],[[31,38],[39,74],[47,38]]],
      N:[69,[[0,0],[21,0],[21,55],[47,0],[69,0],[69,100],[48,100],[48,47],[23,100],[0,100]]],
      D:[69,[[0,0],[38,0],[52,3],[63,14],[68,30],[68,70],[63,86],[53,96],[40,100],[0,100]],
        [[23,19],[23,81],[36,81],[43,76],[45,65],[45,34],[43,24],[35,19]]],
      W:[102,[[0,100],[20,0],[43,0],[51,54],[60,0],[82,0],[102,100],[79,100],[70,39],[62,100],[42,100],[32,39],[23,100]]],
      E:[61,[[0,0],[61,0],[61,20],[23,20],[23,41],[55,41],[55,60],[23,60],[23,80],[60,80],[60,100],[0,100]]]
    };
    const maten=Array.from(tekst,c=>(schrift||letter)[c]),sx=b/(maten.reduce((a,m)=>a+7+m[0],0)-7),sy=h/100;
    const vormen=[],M=bak(F,'glad',true);
    let links=x;
    for(const [w,om,...gaten] of maten){
      const punten=a=>a.map(([r,t])=>new THREE.Vector2(links+r*sx,z+t*sy));
      const vorm=new THREE.Shape(punten(om));
      for(const gat of gaten)vorm.holes.push(new THREE.Path(punten(gat)));
      if(schrift===gotisch && om===gotisch.i[1]){
        vormen.push(new THREE.Shape(punten([[7,88],[17,100],[28,90],[18,79]])));
      }
      vormen.push(vorm);links+=(w+7)*sx;
    }
    const geo=new THREE.ExtrudeGeometry(vormen,{depth:d,bevelThickness:.004,bevelSize:.004,bevelSegments:1,steps:1});
    const p=geo.attributes.position.array,n=geo.attributes.normal.array;
    for(let i=0;i<p.length;i+=9){
      const a=j=>[p[i+j],p[i+j+1],o+p[i+j+2]];
      vlak(M,F,[a(0),a(3),a(6),a(6)],[n[i],n[i+1],n[i+2]],n[i+2]<.25?schaduw:k);
    }
    geo.dispose();
  };
  // Voertuigen op het bedrijventerrein gebruiken de bestaande vakken voor
  // glas, plaatwerk en opschriften. Alle maten zijn in meters. x is vooruit,
  // o is de rechterzijde van het voertuig, z is boven de vloer.
  function machine(F,schaal=1) {
    if(schaal!==1){
      const f=F;
      F={...f,P:(x,z,o)=>f.P(x*schaal,z*schaal,o*schaal),kaart:(x,o)=>f.kaart(x*schaal,o*schaal)};
    }
    const M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'metaal'),G=bak(F,'etalageruit',true);
    const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.05);
    const rand=(x,z,X,Z,o,u,k,B=M)=>vlak(B,F,[[x,z,u],[x,z,o],[X,Z,o],[X,Z,u]],[Z-z,x-X,0],k);
    const zicht=(p,u,k,B=M,buiten=1)=>{
      const v=buiten>0?p:p.slice().reverse();
      for(let j=1;j<v.length-1;j+=2){
        const q=[v[0],v[j],v[j+1],v[j+2]||v[j+1]];
        vlak(B,F,q.map(([x,z])=>[x,z,u]),[0,0,buiten],k);
      }
    };
    // Convexe doorsnede in aanzicht, tegen de klok in. De schuine randen
    // krijgen hun eigen normaal, ook op het contragewicht en de graafbak.
    const vorm=(p,o,u,k,B=M)=>{
      zicht(p,u,k,B);zicht(p,o,k,B,-1);
      for(let j=0;j<p.length;j++)rand(...p[j],...p[(j+1)%p.length],o,u,k,B);
    };
    const staaf=(x,z,X,Z,o,u,h,k,B=M)=>{
      const l=Math.hypot(X-x,Z-z)||1,dx=(z-Z)*h*.5/l,dz=(X-x)*h*.5/l;
      vorm([[x-dx,z-dz],[X-dx,Z-dz],[X+dx,Z+dz],[x+dx,z+dz]],o,u,k,B);
    };
    const dwars={P:(a,z,o)=>F.P(a,-o,z),N:(a,z,o)=>F.N(a,-o,z)};
    const wiel=(x,z,o,u,r,k,B=M,n=10)=>zuil(B,dwars,x,-z,o,u,r,r,n,k,{deksel:true,bodem:true});
    const buis=(x,z,X,Z,o,breed,k,B=D)=>staaf(x,z,X,Z,o-breed*.5,o+breed*.5,breed,k,B);
    const omtrek=(x,X,o,u)=>bots([F.kaart(x,o),F.kaart(X,o),F.kaart(X,u),F.kaart(x,u)]);
    const tekstvlak=(beeld,x,z,X,Z,u,r,h,k,ver=false)=>{
      const w=vakBord({beeld,b:h,h:k,ppm:255}),q=[x,z,u],t=[X,Z,u];
      if(r<0)prent(F,[t,q,[x,z+k,u],[X,Z+k,u]],[0,0,-1],w,null,ver);
      else prent(F,[q,t,[X,Z+k,u],[x,z+k,u]],[0,0,1],w,null,ver);
    };
    const staal=kl('#3a4143'),rub=kl('#202226'),donker=kl('#151819'),chroom=kl('#bdc6c5'),vuil=kl('#645e51'),
          ruit=kl('#536870'),lamp=kl('#fff4d1'),oranje=kl('#d88228');
    return {F,M,D,A,G,blok,vorm,zicht,staaf,wiel,buis,omtrek,tekstvlak,staal,rub,donker,chroom,vuil,ruit,lamp,oranje};
  }

  function onderstel(m,oud=false){
    const {F,M,D,blok,vorm,wiel,omtrek,staal,rub,donker,vuil}=m;
    // Alleen de buitenzijde van de looprollen is zichtbaar. De binnenhelft
    // ligt opgesloten in de rupskast en hoeft geen volledige cilinder te zijn.
    const schijf=(x,z,o,r,k,kant,n=8)=>{
      const p=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*Math.PI*2/n),z+r*Math.sin(i*Math.PI*2/n)]);
      m.zicht(p,o,k,D,kant);
    };
    const staalband=oud?kl('#544836'):rub;
    blok(-1.32,1.32,.292,.707,-1.035,1.035,donker);
    zuil(M,F,0,0,.654,1.022,.855,.843,12,staal,{deksel:true});
    for(const kant of [-1,1]){
      const u=kant*1.107,o=u-.304,l=u+.304;
      vorm([[-1.85,.004],[1.85,.004],[2.104,.191],[2.166,.484],[2.035,.752],[1.8,.877],[-1.8,.877],[-2.035,.752],[-2.166,.484],[-2.104,.191]],o,l,staalband);
      const y=u+kant*.313;
      blok(-1.693,1.693,.157,.698,y-.012,y+.012,donker,D);
      for(let i=-2;i<=2;i++)schijf(i*.596,.331,y+kant*.014,.207,staal,kant);
      for(const x of [-1.708,1.708]){
        schijf(x,.429,y+kant*.017,.351,staal,kant,12);
        schijf(x,.429,y+kant*.029,.227,oud?vuil:rub,kant,10);
        schijf(x,.429,y+kant*.047,.131,vuil,kant);
      }
      blok(-1.331,1.331,.439,.593,y-.022,y+.022,staal,D);
      // Eén loopvlak per kam, in plaats van zes afzonderlijke zijkanten.
      for(let j=0;j<=16;j++){
        const x=-1.751+j*.215;
        vlak(D,F,[[x,.902,l+.043],[x+.094,.902,l+.043],[x+.094,.902,o-.043],[x,.902,o-.043]],[0,1,0],j%4===0?vuil:staal);
        for(const z of [.041,.755])vlak(D,F,[[x,z,y],[x+.112,z,y],[x+.122,z+.074,y],[x+.012,z+.074,y]],[0,0,kant],j%4===0?staal:vuil);
      }
    }
    omtrek(-2.127,2.127,-1.405,1.405);
  }

  function graafarm(m,d,k){
    const {F,M,D,A,blok,vorm,staaf,wiel,buis,omtrek,tekstvlak,staal,rub,donker,chroom,vuil,lamp}=m;
    // De stick draait rond het penpunt aan de giek. Zo blijft de bak bij
    // alle uitvoeringen aan de arm zitten, ook op de kleine machine.
    const u=.214,h=d.hef||0,klein=d.mini;
    const px=klein?5.716:5.366+h*.266,pz=klein?5.401:3.58+h,
          bx=klein?5.297:5.231+h*.692,bz=klein?2.576:.923;
    for(const kant of [-1,1]){
      const o=u+kant*.367;
      const a=.873,z=1.311,X=2.781,Z=pz-.062;
      buis(a,z,X,Z,o,.13,chroom);
      buis(a,z,a+(X-a)*.546,z+(Z-z)*.546,o,.209,k,M);
      wiel(X,Z,o-.059,o+.059,.165,staal,D,8);
    }
    const e=klein?4.627:pz-.182;
    vorm([[.371,1.114],[.925,1.16],[3.073,e-.438],[2.569,e+.35],[.483,1.791]],u-.27,u+.27,k);
    vorm([[2.473,e-.305],[px+.152,pz-.242],[px+.227,pz+.118],[px-.045,pz+.342],[2.66,e+.377],[2.423,e+.271]],u-.244,u+.244,k);
    vorm([[px-.133,pz+.478],[bx-.194,bz+.105],[bx-.142,bz-.104],[bx+.153,bz-.047],[px+.284,pz-.074],[px+.335,pz+.547]],u-.182,u+.181,k);
    staaf(2.781,e+.465,px+.197,pz+.461,u-.076,u+.076,.117,chroom,A);
    staaf(2.781,e+.465,3.985,e+.465+(pz-e)*.47,u-.094,u+.094,.201,k);
    const scharnier=(x,z,r,breed)=>{
      wiel(x,z,u-breed,u+breed,r,staal,D,8);
      wiel(x,z,u-breed-.018,u+breed+.018,r*.64,chroom,A,8);
    };
    scharnier(px,pz,.154,.305);scharnier(bx,bz,.134,.279);scharnier(2.716,e,.133,.398);
    buis(px+.509,pz-.159,bx+.428,bz+.513,u,.115,chroom,M);
    buis(px+.509,pz-.159,(px+bx)*.5+.484,(pz+bz)*.5+.126,u,.184,k,M);
    for(const r of [-1,1]){
      const o=u+r*.253;
      staaf(bx-.375,bz-.029,bx+.432,bz+.516,o-.035,o+.035,.124,vuil,D);
      staaf(bx+.018,bz+.605,bx+.44,bz+.51,o-.036,o+.036,.132,k,D);
      for(const q of [-1,1]){
        const v=o+q*.029;
        buis(.46,1.722,2.52,e+.384,v,.043,donker);
        buis(2.52,e+.384,px-.226,pz+.368,v,.044,r===1&&q===1?staal:donker);
        buis(px-.228,pz+.368,px+.445,pz+.495,v,.041,rub);
        buis(px+.447,pz+.49,px+.55,pz-.215,v,.043,rub);
      }
      if(d.doosan||klein)tekstvlak(klein?'westkraan':'doosan',3.331,e-.109,4.732,e-.112+(pz-e)*.602,u+r*.255,r,1.401,.261);
    }
    // Gebogen binnenbak met uitgespaarde mond, zijwangen en slijtanden.
    graafbak(m,bx,bz,u,klein?kl('#26292a'):kl('#675442'));
    if(!klein)omtrek(bx-1.08,bx+.294,u-.595,u+.595);
  }

  function graafbak(m,x,z,o,k){
    const {D,staaf,blok,vorm,wiel,staal,vuil}=m;
    const p=[[x-1.083,z-.813],[x-.521,z-.904],[x+.017,z-.826],[x+.295,z-.585],
             [x+.352,z-.251],[x+.234,z-.067],[x-.143,z-.064]];
    for(let i=0;i<6;i++)staaf(...p[i],...p[i+1],o-.562,o+.562,.061,k);
    for(const v of [-1,1]){
      const y=o+v*.572;
      vorm(p,y-.025,y+.025,k);
      blok(x-.162,x+.194,z-.216,z+.093,o+v*.281-.042,o+v*.281+.042,staal,D);
    }
    for(let j=-2;j<=2;j++){
      const b=o+.239*j;
      staaf(x-1.217,z-.786,x-.945,z-.859,b-.051,b+.051,.091,vuil,D);
    }
    wiel(x,z,o-.319,o+.319,.088,staal,D,8);
  }

  function mobieleBasis(m) {
    const {F,M,D,blok,wiel,staaf,omtrek,staal,donker,rub,vuil}=m;
    const antraciet=kl('#343536'),neus=kl('#676565');
    blok(-1.672,1.812,.246,.79,-.643,.643,donker);
    blok(-1.777,1.878,.642,.861,-.901,.901,staal);
    zuil(M,F,0,0,.819,1.014,.812,.827,14,antraciet,{deksel:true});
    for(const a of [-1,1]){
      const x=1.369*a;
      wiel(x,.559,-.845,.841,.148,neus);
      for(const r of [-1,1]){
        const v=o=>r*o,band=(o,u,b,k,B=M,n=14)=>wiel(x,.546,Math.min(v(o),v(u)),Math.max(v(o),v(u)),b,k,B,n);
        // Dubbele wielen op beide assen. Het tussenprofiel blijft in de
        // verte een geheel. Dichtbij wordt de groef tussen de banden zichtbaar.
        band(.679,1.309,.539,rub,M,16);
        band(1.307,1.344,.491,antraciet,D,16);
        band(1.338,1.354,.337,donker,M);
        band(1.354,1.389,.268,staal,M);
        band(1.388,1.407,.166,donker,D,10);
        band(1.405,1.431,.114,antraciet,D,9);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          wiel(x+.203*Math.cos(a),.546+.203*Math.sin(a),Math.min(v(1.385),v(1.404)),
               Math.max(v(1.385),v(1.404)),.018,neus,D,5);
        }
        for(let j=0;j<20;j++){
          const t=j*Math.PI/10,rand=(a,o)=>[x+.549*Math.cos(a),.546+.549*Math.sin(a),v(o)];
          for(const [o,u] of [[.675,.965],[1.007,1.313]]){
            vlak(D,F,[rand(t-.069,o),rand(t+.079,o),rand(t+.193,u),rand(t+.045,u)],
                [Math.cos(t),Math.sin(t),0],j%4?kl('#414143'):kl('#494745'));
          }
        }
        const b=Math.min(v(.655),v(1.401)),c=Math.max(v(.655),v(1.401));
        staaf(x-.398,1.159,x+.373,1.159,b,c,.056,neus,D);
        staaf(x+.351*a,1.158,x+.65*a,.898,b,c,.065,neus,D);
        staaf(x-.376*a,1.15,x-.64*a,.901,b,c,.061,neus,D);
      }
    }
    for(const kant of [-1,1]){
      const o=kant*.973;blok(-.651,.655,.472,.973,o-.168,o+.168,staal);
      for(const z of [.325,.575])blok(-.503,.494,z,z+.048,o-.217,o+.213,neus,D);
    }
    blok(-1.985,-1.783,.348,.712,-1.185,1.185,staal);
    omtrek(-1.985,1.936,-1.361,1.361);
  }
  function mobieleArm(m,k){
    const {F,M,D,blok,vorm,staaf,wiel,buis,omtrek,tekstvlak,staal,rub,donker,chroom,vuil}=m;
    const u=.226,px=4.335,pz=3.999,bx=2.534,bz=.925;
    vorm([[.219,1.107],[.843,1.117],[1.81,3.396],[1.37,3.89],[.866,3.622],[.476,2.654]],u-.285,u+.28,k);
    vorm([[1.277,3.645],[1.78,3.429],[px+.03,pz-.26],[px+.202,pz+.183],[1.746,4.041],[1.259,3.979]],u-.251,u+.26,k);
    vorm([[px-.364,pz+.178],[bx-.138,bz+.092],[bx+.153,bz-.047],[px+.273,pz+.056],[px+.147,pz+.398]],u-.208,u+.206,k);
    for(const r of [-1,1]){
      const v=u+.333*r;
      buis(.903,1.895,1.873,3.736,v,.138,chroom,D);
      buis(.903,1.895,1.457,2.957,v,.222,k,M);
      for(const t of [-1,1]){
        const o=v+t*.032;
        buis(.289,1.956,1.035,3.993,o,.039,rub,D);
        buis(1.035,3.993,1.592,4.169,o,.042,rub,D);
        buis(1.592,4.169,3.952,4.044,o,.048,donker,D);
        buis(3.952,4.044,4.483,4.095,o,.046,donker,D);
        buis(4.483,4.095,4.514,3.669,o,.043,rub,D);
        buis(4.514,3.669,3.461,1.934,o,.041,rub,D);
      }
      staaf(2.256,.981,2.823,1.291,v-.043,v+.039,.094,staal,D);
      buis(2.817,1.292,3.946,3.141,v,.114,staal,D);
      buis(3.321,2.144,3.94,3.147,v,.164,k,D);
      tekstvlak('atlasarm',1.976,3.594,3.726,3.756,u+r*.271,r,1.75,.254);
    }
    staaf(1.735,4.142,4.286,4.311,.123,.338,.138,chroom);
    staaf(1.735,4.142,2.989,4.224,.112,.351,.212,staal);
    for(const [x,z,r] of [[1.663,3.784,.163],[4.29,4.017,.167],[bx,bz,.112],[2.868,1.319,.093]]){
      wiel(x,z,u-.398,u+.398,r,vuil,D,9);
      wiel(x,z,u-.416,u+.416,r*.654,staal,D,8);
    }
    // De lepel ligt vlak voor de vooras, met de tanden naar voren.
    const punt=[[2.141,.061],[3.166,.021],[3.026,.627],[2.579,.859],[2.222,.641]];
    for(let i=0;i<punt.length;i++)staaf(...punt[i],...punt[(i+1)%punt.length],u-.725,u+.725,.058,vuil);
    for(const v of [-1,1]){
      const y=u+v*.723;
      vorm(punt,y-.034,y+.031,kl('#75664d'));
      staaf(2.411,.699,bx,.924,u+v*.277-.064,u+v*.277+.064,.134,staal,D);
    }
    staaf(2.267,.034,3.257,.048,u-.763,u+.763,.043,staal,M);
    omtrek(2.118,3.238,u-.738,u+.738);
  }
  function sorteergrijper(m,k){
    const {F,M,D,blok,wiel,staaf,omtrek,staal,chroom,rub}=m;
    // Open sorteergrijper op de grond. Tussen de tanden blijft de
    // ondergrond zichtbaar. Elk blad draait om dezelfde dwarsas.
    blok(-.413,.42,.626,.774,-.317,.321,staal);
    zuil(M,F,0,0,.731,.933,.281,.286,10,k,{deksel:true});
    blok(-.616,.5,.909,1.017,-.424,.439,staal);
    for(const o of [-.371,.358]){
      blok(-.507,.377,.994,1.192,o-.036,o+.04,staal,D);
      for(const x of [-.367,.235])wiel(x,1.147,o-.069,o+.071,.076,chroom,D,7);
    }
    for(const a of [-1,1]){
      const v=x=>x*a;
      wiel(v(.254),.655,-.897,.896,.133,staal);
      for(let j=0;j<9;j++){
        const o=(j-4)*.203;
        staaf(v(.177),.726,v(.593),.517,o-.04,o+.04,.139,k);
        staaf(v(.56),.542,v(.884),.232,o-.041,o+.041,.116,k);
        staaf(v(.852),.267,v(.894),.041,o-.042,o+.042,.064,k);
      }
      blok(v(.604)-.064,v(.604)+.064,.435,.514,-.858,.859,k,D);
      staaf(v(.235),.658,v(.549),.435,-.133,.127,.106,rub,D);
    }
    omtrek(-.907,.907,-.884,.884);
  }
  function hydraulisch(m,d,k){
    const {F,M,D,A,G,blok,vorm,zicht,staaf,wiel,buis,omtrek,tekstvlak,staal,rub,donker,chroom,vuil,ruit,lamp,oranje}=m;
    const mini=d.mini,kap=d.mobiel?kl('#545b61'):d.wit?kl('#e3dfd6'):rub;
    if(d.mobiel)mobieleBasis(m);else onderstel(m);
    // Motorhuis met afgeschuinde neus, donkere uitlaat en zware kont.
    const achter=mini?-1.956:-2.498;
    blok(achter+.145,1.58,.992,1.315,-1.343,1.343,k);
    vorm([[achter,1.247],[achter+.18,1.088],[-.615,1.088],[-.615,1.965],[achter+.201,1.965],[achter,1.805]],-1.263,1.265,k);
    blok(achter+.355,-.756,1.966,2.145,-.661,.875,staal);
    blok(-.873,1.329,1.268,1.877,.658,1.315,k);
    blok(achter-.014,achter+.042,1.51,1.827,-1.152,1.152,rub);
    for(const kant of [-1,1]){
      const y=1.289*kant;
      if(d.mobiel){
        blok(achter+.225,-.706,1.336,1.874,y-.014,y+.014,k);
        tekstvlak('atlas1504',achter+.262,1.417,-.737,1.417,y+kant*.019,kant,1.493,.398,true);
        blok(achter+.166,-.621,1.145,1.257,1.29*kant-.028,1.29*kant+.028,staal,D);
      }else{
        blok(achter+.225,-.728,1.393,1.839,y-.014,y+.014,staal);
        for(let j=0;j<6;j++)blok(achter+.26,-.772,1.426+j*.068,1.452+j*.068,y-.027,y+.027,donker,D);
      }
      const v=.987*kant;
      blok(achter-.032,achter+.004,1.219,1.335,v-.134,v+.134,kl('#9c261d'),D);
      for(let j=0;j<4;j++)blok(-.337+.479*j,-.248+.479*j,1.16,1.214,y-.076,y+.076,donker,D);
    }
    zuil(D,F,achter+.646,.911,1.867,2.391,.074,.067,7,rub,{deksel:true});
    // Volle cabine met apart glas en een gebogen voorstijl.
    const vloer=mini?1.291:1.482,dak=mini?3.878:3.32;
    blok(-.597,1.518,1.221,vloer+.04,-1.369,-.248,rub);
    const p=[[-.529,vloer],[1.483,vloer],[1.391,dak-.673],[1.166,dak-.21],[.885,dak-.073],[-.347,dak-.064],[-.532,dak-.312]];
    vorm(p,-1.337,-.303,ruit,G);
    // Schaduwzijde van het cabineschot en het zonnedak.
    blok(-.577,-.518,vloer+.02,dak-.193,-1.306,-.417,staal);
    blok(1.386,1.487,vloer+.045,vloer+.49,-1.319,-.361,staal);
    blok(.837,1.177,dak-.197,dak-.085,-1.368,-.315,donker);
    for(const zijde of [-1.352,-.29]){
      for(let j=0;j<p.length;j++)buis(...p[j],...p[(j+1)%p.length],zijde,.087,kap,M);
      buis(.28,vloer,.347,dak-.041,zijde,.063,rub,M);
      buis(-.516,vloer+.523,1.435,vloer+.523,zijde,.044,rub);
      blok(-.478,.188,vloer+.034,vloer+.499,zijde-.031,zijde+.031,staal,D);
      blok(-.34,-.152,vloer+.471,vloer+.502,zijde-.037,zijde+.037,chroom,D);
    }
    blok(-.418,1.119,dak-.09,dak+.044,-1.392,-.258,kap);
    blok(-.387,.396,vloer+.121,vloer+.37,-1.141,-.545,staal);
    blok(-.226,.338,vloer+.353,vloer+.48,-1.117,-.592,donker);
    staaf(-.174,vloer+.448,-.253,vloer+1.123,-1.126,-.613,.134,donker);
    buis(.561,vloer+.137,.705,vloer+.742,-1.094,.036,rub);
    for(const y of [-1.209,-.462]){
      blok(.971,1.201,dak-.17,dak-.012,y-.113,y+.113,rub,D);
      blok(1.198,1.219,dak-.151,dak-.039,y-.087,y+.087,lamp,D);
    }
    zuil(D,F,-.159,-1.185,dak+.02,dak+.104,.112,.112,8,rub);
    zuil(D,F,-.159,-1.185,dak+.104,dak+.245,.084,.069,8,oranje,{deksel:true});
    omtrek(achter,1.548,-1.283,1.283);
    if(d.mobiel)mobieleArm(m,k);else graafarm(m,d,k);
  }

  function vakwerkkraan(m,k){
    const {F,M,D,A,G,blok,vorm,staaf,wiel,buis,omtrek,tekstvlak,staal,rub,donker,chroom,vuil,ruit,lamp}=m;
    onderstel(m,true);
    blok(-2.446,1.732,.937,1.299,-1.496,1.496,k);
    blok(-2.498,-.476,1.258,2.978,-1.394,1.402,k);
    blok(-2.641,-2.324,1.026,1.781,-1.423,1.419,vuil);
    blok(-1.846,-.917,2.959,3.044,-1.188,.993,staal);
    for(const o of [-1.424,1.424]){
      blok(-2.236,-1.462,1.692,2.525,o-.025,o+.025,staal);
      for(let j=0;j<7;j++)blok(-2.203,-1.497,1.757+j*.106,1.817+j*.106,o-.039,o+.039,vuil,D);
    }
    const p=[[-.893,1.299],[1.235,1.299],[1.235,2.595],[.807,3.239],[-.808,3.239]];
    vorm(p,.527,1.493,k);
    blok(-.848,.86,3.22,3.303,.474,1.547,k);
    const venster=[[-.237,2.36],[.81,2.36],[.968,2.475],[.968,2.652],[.664,3.089],[-.242,3.089],[-.342,2.979],[-.342,2.471]];
    m.zicht(venster,1.505,kl('#333d45'));
    m.zicht([[-.276,2.486],[.867,2.486],[.547,2.967],[-.276,2.967]],1.512,kl('#475156'),D);
    buis(.013,2.364,-.272,2.869,1.513,.048,staal);
    m.zicht(venster,1.524,ruit,G);
    for(let i=0;i<venster.length;i++)buis(...venster[i],...venster[(i+1)%venster.length],1.53,.042,donker);
    staaf(1.252,2.55,.833,3.181,.612,1.417,.031,kl('#39434a'));
    staaf(1.272,2.562,.853,3.197,.61,1.427,.029,ruit,G);
    for(const o of [.591,1.464])buis(1.274,2.553,.844,3.215,o,.041,donker);
    blok(.75,.926,2.197,2.232,1.494,1.54,staal,D);
    tekstvlak('american597',-.168,1.355,.711,1.355,1.509,1,.879,.584);
    wiel(.813,3.172,1.337,1.538,.108,donker,D);
    // De machine staat op transport. De vakwerkgiek rust schuin naar
    // boven, met twee lierkabels van de achterbok naar het kopwiel.
    const voet=[1.428,1.15],kop=[10.201,7.666];
    const knoop=(j,r)=>[voet[0]+(kop[0]-voet[0])*j/10-.311*r,voet[1]+(kop[1]-voet[1])*j/10+.422*r];
    for(const v of [-1,1]){
      const o=-.414+v*.45;
      for(const r of [-1,1])buis(...knoop(0,r),...knoop(10,r),o,.104,staal,M);
      for(let j=0;j<10;j++){
        const w=j%2?1:-1;
        buis(...knoop(j,w),...knoop(j+1,-w),o,.062,staal,M);
        if(v>0)for(const r of [-1,1]){
          const [x,z]=knoop(j,r);
          blok(x-.034,x+.034,z-.034,z+.034,-.892,.06,staal,D);
        }
      }
      buis(-1.676,2.962,-.438,4.984,o,.157,k,M);
      buis(.169,1.115,-.438,4.984,o,.14,k,M);
      buis(-.438,4.984,...knoop(10,1),o,.031,donker,M);
      buis(-1.311,2.955,-.438,4.984,o+.106,.023,donker);
      buis(1.325,1.312,2.731,3.104,o+.068,.12,chroom,A);
      buis(1.325,1.312,2.077,2.276,o+.068,.184,k,M);
    }
    wiel(-.438,4.977,-.867,.067,.185,staal);
    wiel(...kop,-.91,.094,.418,staal);
    wiel(...kop,-.934,.116,.294,rub,D);
    wiel(...kop,-.954,.134,.119,chroom,A,8);
    for(const o of [-.61,-.218])buis(kop[0]+.239,kop[1],kop[0]+.239,2.156,o,.027,rub,M);
    wiel(kop[0]+.239,2.175,-.624,-.2,.263,k);
    buis(kop[0]+.239,2.067,kop[0]+.239,1.716,-.422,.089,staal,M);
    buis(kop[0]+.236,1.765,kop[0]+.065,1.847,-.422,.098,staal,D);
    omtrek(-2.625,1.744,-1.413,1.413);
  }

  // x (plaats), o (afstand achter de pui), richtingshoek en schaal.
  // De heftrucks staan binnen en maken geen extra botswand voor de pui.
  function heftruck(w,x,o,hoek,s,z,kleur){
    const c=Math.cos(hoek),v=Math.sin(hoek);
    const as=(u,v)=>[u*w.r[0]-v*w.n[0],u*w.r[1]-v*w.n[1]];
    const {F,M,D,A,blok,vorm,wiel,buis,staal,rub,donker,chroom,lamp,oranje}=machine(
      stelsel(...w.kaart(x,o),...as(c,v),...as(v,-c),w.g+z),s);
    const k=kl(kleur||'#cb4b26');
    blok(-.888,.906,.17,.578,-.482,.482,staal);
    vorm([[-1.188,.388],[-1.063,.236],[-.35,.216],[.095,.731],[-.111,1.043],[-1.187,.99]],-.499,.499,k);
    blok(-1.203,-.687,.899,1.065,-.467,.467,rub);
    blok(-1.204,-1.185,.514,.608,-.217,.217,rub,D);
    blok(-1.212,-1.199,.554,.611,-.124,.124,staal,D);
    prent(F,[[-1.21,.917,-.344],[-1.21,.917,.344],[-1.21,1.045,.344],[-1.21,1.045,-.344]],[-1,0,0],
          vakBord({beeld:'toyota',b:.688,h:.128,ppm:321}));
    for(const kant of [-1,1]){
      const y=kant*.446;
      for(const q of [-.745,.695]){
        const r=q<0?.231:.305;
        wiel(q,r,y-.103,y+.103,r,donker,M);
        wiel(q,r,y-.119,y+.119,r*.571,staal,D);
        wiel(q,r,y-.132,y+.132,r*.33,chroom,A,8);
      }
      blok(-1.214,-1.182,.823,.921,y-.05,y+.05,kl('#a2221c'),D);
      buis(-.579,.794,-.527,2.053,y,.082,rub,M);
      buis(.676,.464,.486,2.046,y,.084,rub,M);
      buis(-.538,2.054,.565,2.054,y,.099,rub,M);
      blok(.447,.572,1.913,2.024,y-.075,y+.075,staal,D);
      blok(.569,.586,1.941,2.01,y-.061,y+.061,lamp,D);
      const u=kant*.31;
      blok(.86,.99,.126,2.159,u-.071,u+.071,staal);
      blok(.976,1.056,.158,2.142,u-.043,u+.043,donker,D);
      blok(1.131,1.221,.092,.725,u-.057,u+.057,rub,D);
      blok(1.132,2.26,.084,.144,u-.058,u+.058,rub);
      buis(.921,.35,.921,1.93,u-.092*kant,.045,chroom,A);
    }
    blok(-.599,.559,2.022,2.095,-.491,.491,staal);
    for(let i=0;i<5;i++)blok(-.528+i*.234,-.473+i*.234,2.093,2.116,-.474,.474,rub,D);
    for(const h of [.172,.543,2.056])blok(.943,1.135,h,h+.105,-.431,.431,rub);
    blok(-.366,.134,.881,1.025,-.262,.262,donker);
    buis(-.298,.981,-.366,1.387,0,.094,rub);
    blok(-.447,-.347,1.139,1.488,-.23,.23,rub);
    buis(.621,.575,.381,1.274,-.172,.057,staal);
    blok(.27,.527,1.222,1.282,-.286,-.05,donker,D);
    zuil(D,F,-.381,.366,2.109,2.216,.066,.059,8,oranje,{deksel:true});
  }

  function bedrijfsbus(m){
    const {F,M,D,A,G,blok,vorm,zicht,wiel,staaf,omtrek,tekstvlak,staal,rub,donker,chroom,lamp}=m;
    const wit=kl('#e3e7e6'),rood=kl('#9e3734'),plaat=kl('#f1c05b'),glas=kl('#526064');
    // De vorm sluit naar boven toe. Schuin geplaatste voorruit en neus bestaan
    // uit echte vlakken, zodat ook het zijaanzicht van de bus klopt.
    blok(-2.086,1.982,.211,.548,-.812,.812,rub);
    const omtrekBus=[[-2.106,.478],[2.124,.478],[2.124,.764],[2.027,.968],[1.468,1.134],[.806,1.763],[.543,1.867],[-1.773,1.867],[-2.038,1.779],[-2.133,1.012]];
    // Afgeschuinde dakranden, iets smallere neus en ronde achterhoeken.
    // Laat de zijkant vlak op de plek van de getekende stickers.
    const schil=(x,z,o)=>[
      x+(Math.max(-2.034-x,0)-Math.max(x-1.955,0))*Math.max(0,Math.abs(o)-.776)*6,
      z-Math.max(0,Math.abs(o)-.741)*Math.max(0,z-1.46)*1.138,
      o];
    const breed=[-.856,-.799,-.713,.713,.799,.856];
    for(let i=0;i<omtrekBus.length;i++){
      const [x,z]=omtrekBus[i],[X,Z]=omtrekBus[(i+1)%omtrekBus.length];
      for(let j=1;j<breed.length;j++){
        const a=breed[j-1],b=breed[j],p=schil(x,z,a),q=schil(x,z,b);
        const t=schil(X,Z,a),u=schil(X,Z,b);
        const c=q.map((v,k)=>v-p[k]),d=t.map((v,k)=>v-p[k]);
        const n=[1,2,0].map((k,l)=>c[k]*d[(k+1)%3]-c[(k+1)%3]*d[k]);
        vlak(M,F,[q,p,t,u],n.map(v=>-v),wit);
      }
    }
    for(const kant of [-1,1]){
      const schuin=omtrekBus.map(s=>schil(...s,kant*.856).slice(0,2));
      zicht(schuin,kant*.856,wit,M,kant);
      blok(-1.725,.491,1.854,1.89,kant*.679-.022,kant*.679+.022,kl('#bfc8c9'),D);
    }
    blok(1.997,2.184,.294,.649,-.828,.828,staal);
    blok(-2.157,-2.066,.328,.522,-.86,.86,rub);
    blok(2.111,2.145,.627,.857,-.511,.511,donker);
    blok(2.137,2.151,.758,.783,-.535,.535,chroom,D);
    for(const z of [.378,.444,.509])blok(2.184,2.194,z,z+.034,-.474,.477,donker,D);
    blok(2.194,2.202,.42,.52,-.254,.254,plaat,D);
    const voor=[1.461,1.156],boven=[.838,1.735];
    vlak(G,F,[[...voor,.79],[...voor,-.79],[...boven,-.755],[...boven,.755]],[.93,1,0],glas);
    for(const r of [-1,1]){
      const z=r*.849;
      const rand=(x,X,y,Y,p,v,k,B=D)=>blok(x,X,y,Y,r<0?-v:p,r<0?-p:v,k,B);
      const zij=(p,l,k,B=D)=>zicht(p,l*r,k,B,r);
      rand(1.999,2.142,.725,.91,.554,.813,lamp,M);
      rand(2.003,2.128,.801,.892,.815,.863,kl('#d99139'));
      rand(-2.148,-2.047,.632,1.366,.712,.882,rood,M);
      rand(-2.156,-2.128,.88,.956,.718,.863,lamp);
      rand(1.075,1.227,1.09,1.159,.848,1.035,rub);
      rand(1.095,1.22,1.094,1.289,.954,1.109,staal);
      rand(.017,.044,.445,1.791,.853,.868,staal);
      rand(-1.238,-1.215,.48,1.742,.854,.868,staal);
      rand(.143,.301,.974,1.024,.852,.889,donker);
      rand(-1.113,-.951,.974,1.024,.854,.89,donker);
      rand(-.964,.994,.303,.451,.82,.872,staal);
      rand(-2.089,1.977,.572,.643,.855,.889,rub);
      const p=[[.073,1.116],[1.457,1.116],[1.409,1.232],[.83,1.74],[.073,1.74]];
      zij(p,.863,rub,M);
      zij([[.172,1.173],[1.366,1.173],[.786,1.667],[.172,1.667]],.869,glas,G);
      // Het brede groene motief loopt onder het schuifportier door.
      tekstvlak('habus',-2.025,.494,-.023,.494,z+r*.013,r,1.81,1.153,true);
      zij([[1.622,.589],[1.845,.604],[1.579,.99],[1.454,.983]],.872,kl('#80bb40'),D);
      for(const x of [-1.363,1.391]){
        const v=o=>[x+Math.cos(o)*.381,.345+Math.sin(o)*.381];
          zij(Array.from({length:11},(_,i)=>v(i*Math.PI/10)),.891,rub,M);
        wiel(x,.329,z-.108,z+.108,.329,rub,M,16);
        const cirkel=(a,b,k,B=D,n=14)=>zij(Array.from({length:n},(_,j)=>[x+Math.cos(6.2831853*j/n)*a,.329+Math.sin(6.2831853*j/n)*a]),b,k,B);
        cirkel(.214,.967,staal,M);cirkel(.184,.972,chroom);cirkel(.17,.974,staal);
        for(let l=0;l<10;l++){
          const hoek=l*Math.PI/5;
          const sp=(s,h)=>[x+s*Math.cos(h+hoek),.329+s*Math.sin(h+hoek)];
          zij([sp(.045,-.331),sp(.183,-.108),sp(.183,.108),sp(.045,.331)],.977,chroom);
        }
        cirkel(.072,.979,chroom,D,9);cirkel(.047,.982,staal,D,8);
      }
    }
    blok(-2.139,-2.132,.602,1.65,-.014,.014,staal,D);
    blok(-2.16,-2.097,.681,.796,.111,.619,plaat,D);
    blok(-2.122,-2.039,1.67,1.739,-.166,.158,rood,D);
    const logo=vakBord({beeld:'habus',b:1.81,h:1.153,ppm:255});
    prent(F,[[-2.143,.586,-.713],[-2.143,.586,.713],[-2.143,1.624,.713],[-2.143,1.624,-.713]],[-1,0,0],logo,null,true);
    blok(-2.153,-2.14,.596,1.592,-.011,.011,staal,D);
    for(const t of [-1,1]){
      const x=-2.15,o1=t*.677,o2=t*.065;
      const a=Math.min(o1,o2),b=Math.max(o1,o2);
      blok(x,-2.126,1.554,1.577,a,b,chroom,D);
      blok(x,-2.13,.909,.926,a,b,chroom,D);
      if(t<0)blok(-2.164,-2.132,.871,.908,-.278,-.067,rub,D);
    }
    omtrek(-2.127,2.137,-.881,.881);
  }

  // Klein brons en gietijzer. De doorsneden volgen het profiel uit de
  // vooraanzichten. De randen van de vleugel draaien uit het vlak.
  function ornament(m){
    const {F,M,D,blok,buis,donker,rub,staal,chroom}=m;
    const bol=(x,z,o,rx,rz,ro,k,B=M,n=9,v=5)=>{
      const p=(j,i)=>{
        const h=j*Math.PI/v-Math.PI/2,a=2*Math.PI*i/n;
        return [x+rx*Math.cos(h)*Math.cos(a),z+rz*Math.sin(h),o+ro*Math.cos(h)*Math.sin(a)];
      };
      for(let j=0;j<v;j++)for(let i=0;i<n;i++){
        const s=(j+.5)*Math.PI/v-Math.PI/2,a=2*Math.PI*(i+.5)/n;
        vlak(B,F,[p(j,i),p(j+1,i),p(j+1,i+1),p(j,i+1)],
          [Math.cos(s)*Math.cos(a)/rx,Math.sin(s)/rz,Math.cos(s)*Math.sin(a)/ro],k);
      }
    };
    const boog=(a,b,h,k,ver=false)=>stang(F,'glad',a,b,h,k,ver);
    const rond=(z,h,x,y,k,n=12,B=M)=>zuil(B,F,0,0,z,h,x,y,n,k,{deksel:true,bodem:true});
    return {bol,boog,rond};
  }
  function arend(m){
    const {F,M,D,blok,omtrek,staal}=m,{bol,boog,rond}=ornament(m);
    const brons=kl('#39352e'),donker=kl('#282828'),goud=kl('#927e57'),leisteen=kl('#514f4c');
    // De sokkel staat op het gazon, iets achter de haag.
    blok(-.597,.597,-.09,.216,-.533,.533,leisteen);
    rond(.165,.976,.544,.461,kl('#5e5b55'),8);
    blok(-.535,.537,.929,1.067,-.494,.494,leisteen);
    bol(.012,1.137,-.044,.546,.218,.476,kl('#464647'),M,9,4);
    bol(-.123,1.317,-.013,.351,.198,.407,kl('#504f4d'),M,8,4);
    bol(.139,1.398,-.052,.239,.169,.301,kl('#3e4144'),M,6,3);
    const kleuren=['#242424','#34302d','#312f2d','#26282a','#3b3830'].map(k=>kl(k));
    for(const s of [-1,1]){
      // Een veer heeft een bolle schacht, smallere top en scherpe vlag.
      const veer=(x,z,o,X,Z,O,w,k,B,slag)=>{
        const l=Math.hypot(X-x,Z-z),a=(Z-z)/l*w,b=(x-X)/l*w;
        const p=(t,r,v)=>[s*(x+(X-x)*t+a*r),z+(Z-z)*t+b*r,o+(O-o)*t+v+(.096+.067*t)*Math.sin(t*3.1)];
        const p0=p(0,0,0),p1=p(.43,1,0),p2=p(.83,.56,0),p3=p(1,0,.009);
        const p4=p(.821,-.49,0),p5=p(.415,-.82,-.005),rib=p(.51,.033,.031);
        const N=[s*(.12+slag),-.238+slag,1],L=[-s*(.31-slag),.196+slag,1];
        const voor=(q,n)=>vlak(B,F,s>0?q:[q[0],q[3],q[2],q[1]],n,k);
        voor([p0,p1,p2,rib],N);voor([p2,p3,p4,rib],[slag,.33,1]);voor([p4,p5,p0,rib],L);
        const rug=[p0,p5,p4,p3,p2,p1];
        for(let i=1;i<5;i+=2){
          const q=[rug[0],rug[i],rug[i+1],rug[i+2]];
          vlak(B,F,s>0?q:q.reverse(),[-s*.16,.2,-1],k);
        }
      };
      for(let j=0;j<4;j++)veer(.026,1.849,-.198,.08+j*.078,1.391+j*.018,-.567,.127,kleuren[j],M,-.118);
      bol(s*.164,1.645,.015,.136,.174,.144,brons);
      boog([s*.176,1.621,.042],[s*.188,1.462,.221],.077,goud,true);
      for(let j=-1;j<2;j++){
        const a=[s*.176+j*.067,1.463,.32+.029*Math.cos(j*2.7)];
        boog([s*.188,1.465,.221],a,.041,goud);
        boog(a,[a[0]+s*.012,1.403,a[2]+.019],.023,donker);
      }
      // De binnenzijde van de vleugel vormt een doorlopende waaier.
      const rand=[[.084,1.793],[.339,1.733],[.76,1.896],[1.007,2.053],[1.316,2.593],[1.016,2.678],[.628,2.319],[.21,2.128]];
      for(let j=0;j<rand.length;j++){
        const q=[[s*.698,2.179,.092],[s*rand[j][0],rand[j][1],-.039],
                 [s*rand[(j+1)%rand.length][0],rand[(j+1)%rand.length][1],-.039],[s*.698,2.179,.092]];
        vlak(M,F,s>0?q:q.reverse(),[s*.26,.087,1],brons);
      }
      const top=[[1.267,3.291],[1.509,3.439],[1.727,3.359],[1.808,3.186],[1.827,3.022],[1.821,2.851],
                 [1.759,2.703],[1.698,2.581],[1.625,2.473],[1.539,2.36],[1.449,2.251]];
      for(let j=0;j<top.length;j++){
        const [x,z]=top[j];
        veer(.707+.21*Math.sin(j*.196),2.351-.043*j,.019,x,z,-.237+.015*j,.149,kleuren[(j+(s>0?1:0))%5],M,.175-Math.sin(j*.927)*.09);
      }
      for(let j=0;j<15;j++){
        const u=j/14;
        veer(.098+.829*u,2.062+.331*u,.036,.261+1.178*u,1.701+.14*u+.372*u*u,.041+.011*u,.115,kleuren[j%5],M,.09-.15*u);
      }
      for(let j=0;j<13;j++){
        const u=j/12;
        veer(.141+.911*u,2.151+.34*u+.219*u*u,.089,.37+.982*u,1.951+.459*u,.158,.099,kleuren[(j+2)%5],D,-.07);
      }
    }
    bol(0,1.964,.009,.246,.406,.286,brons,M,12,6);
    bol(-.021,2.193,.114,.179,.182,.199,kl('#645e51'),M,10,5);
    bol(-.037,2.258,.209,.149,.143,.171,kl('#827967'),M,10,5);
    for(const s of [-1,1]){
      bol(s*.075-.046,2.281,.331,.033,.029,.031,donker,D,6,4);
      boog([s*.037-.029,2.311,.36],[s*.107-.042,2.319,.277],.029,goud);
    }
    bol(-.052,2.231,.367,.066,.049,.118,goud,M,7,4);
    boog([-.061,2.227,.474],[-.086,2.155,.459],.043,brons,true);
    omtrek(-.568,.568,-.491,.491);
  }

  function sierzuil(m){
    const {F,M,D,blok,omtrek}=m,{bol,boog,rond}=ornament(m);
    const giet=kl('#292729'),brons=kl('#433931'),goud=kl('#ce9856'),rand=kl('#ae7e45');
    const voet=(b,z,h,k)=>blok(-b,b,z,h,-b,b,k);
    voet(.273,-.149,.206,giet);
    voet(.227,.154,1.533,giet);
    voet(.257,.296,.351,brons);
    voet(.235,.737,.791,rand);
    voet(.252,1.299,1.353,rand);
    voet(.277,1.367,1.485,giet);
    // De lauwerkrans aan de voorzijde en de dubbele krul op de vaas.
    for(const s of [-1,1]){
      const q=t=>[s*.128*Math.sin(t),1.01-.137*Math.cos(t),.237];
      for(let j=0;j<12;j++){
        const a=.224+j*.232,u=q(a);
        boog(u,q(a+.237),.014,goud);
        boog(u,[u[0]+s*(.041*Math.cos(a)-.02*Math.sin(a)),u[1]+.045*Math.sin(a)+.019*Math.cos(a),.25],.019,goud);
      }
    }
    const randen=[[1.501,.229],[1.545,.247],[1.619,.167],[1.727,.102],[1.76,.154],[1.818,.146],
                  [1.874,.214],[1.935,.264],[2.006,.279],[2.055,.282],[2.079,.242],[2.178,.237],
                  [2.227,.248],[2.39,.327],[2.429,.349],[2.461,.349]];
    for(let i=1;i<randen.length;i++)rond(randen[i-1][0],randen[i][0],randen[i-1][1],randen[i][1],i%4?giet:brons,16);
    for(let i=0;i<24;i++){
      const a=i/24*Math.PI*2;
      const p=(r,z)=>[Math.cos(a)*r,z,Math.sin(a)*r];
      boog(p(.134,1.737),p(.234,1.562),.019,brons);
      boog(p(.174,1.827),p(.273,1.952),.016,brons);
    }
    for(const s of [-1,1]){
      const hand=(x,z,o)=>[s*x,z,o];
      let p=hand(.028,2.127,.245);
      for(let j=0;j<=16;j++){
        const a=j*.413,r=.09-.0035*j,x=.119-Math.cos(a)*r;
        const q=hand(x,2.232+Math.sin(a)*r,Math.sqrt(Math.max(.001,.074-x*x)));
        boog(p,q,.021,goud);
        p=q;
      }
      p=hand(.222,2.274,0);
      for(let j=0;j<=12;j++){
        const a=j/12*Math.PI,q=hand(.231+Math.sin(a)*.118,2.112+Math.cos(a)*.168,.021);
        boog(p,q,.026,rand,true);p=q;
      }
    }
    const tinten=['#8c3965','#752955','#be5576','#875077','#d9d3be'].map(c=>kl(c));
    for(let i=0;i<13;i++){
      const a=i*2.4,r=i<8?.24:.138,z=2.451+.051*Math.sin(a*4.876)+i*.009;
      const x=r*Math.cos(a),o=r*Math.sin(a);
      bol(x,z,o,.133,.083,.086,kl(i%3?'#456039':'#626c3c'),D,5,3);
      bol(x,z+.063,o,.044,.032,.039,tinten[i%5],D,5,3);
      boog([0,2.415,0],[x,z+.096+(i%3)*.035,o],.025,kl('#536f38'));
    }
    omtrek(-.253,.253,-.253,.253);
  }

  // De overspanning heeft geen voorste kolommen. De kisten en
  // afzetbakken staan los van de luifel, op het eigen plaatselijke peil.
  function opslagdak(m,l){
    const {F,M,D,A,blok,staaf,donker,chroom}=m;
    const k=kl('#5d6973'),r=kl('#3e484f'),dak=kl('#727f84');
    blok(-.034,l+.066,5.074,5.173,-.053,5.158,dak);
    blok(-.033,l+.076,4.983,5.269,5.061,5.218,k);
    blok(-.053,l+.087,5.251,5.29,5.051,5.236,r);
    blok(-.027,l+.063,4.955,5.002,4.992,5.225,r,D);
    for(let i=0;i<=6;i++){
      const x=.119+i*(l-.195)/6;
      blok(x-.047,x+.047,4.867,5.134,.003,5.098,k);
      blok(x-.102,x+.102,4.846,4.89,.009,5.091,r,D);
      blok(x-.096,x+.096,5.046,5.089,.005,5.088,k,D);
      stang(F,'metaal',[x,4.332,.042],[x,4.927,1.533],.104,r,true);
      if(i===6 || i===0){
        blok(x-.1,x+.131,4.969,5.262,.013,5.076,k);
        blok(x-.122,x+.155,5.228,5.292,.028,5.088,r,D);
      }
    }
    for(let j=0;j<4;j++)blok(.058,l-.053,4.997,5.097,.739+j*1.12,.813+j*1.12,r,D);
    for(let x=2.21;x<l;x+=4.591){
      blok(x-.721,x+.721,4.928,5.053,3.952,4.237,r,D);
      blok(x-.657,x+.657,4.896,4.945,3.981,4.216,kl('#e3dfd1'),D);
    }
    for(let x=.136;x<l;x+=.322)blok(x,x+.039,5.166,5.203,.05,5.15,kl('#899499'),D);
    stang(F,'metaal',[l-.282,4.596,.084],[l-.122,4.986,.499],.123,chroom,true);
  }
  function fruitkisten(m) {
    const {F,M,D,A,blok,omtrek,staal,donker}=m;
    const grijs=['#b8b2a1','#938c7f','#92928a','#aca597','#b4aba2','#9a9287'].map(k=>kl(k));
    // De inwaartse handgrepen en ventilatiesleuven zijn vlak. Dat bespaart
    // een los 3D-profiel voor elke lat van de tachtig fruitkisten.
    const klep=(x,y,z,w,h,k,B=D)=>vlak(B,F,[[x,z,y],[x+w,z,y],[x+w,z+h,y],[x,z+h,y]],[0,0,1],k);
    const stapel=(x,y,n,j)=>{
      const pel=grond(...F.kaart(x,y))-F.g,voeg=kl('#615f58'),br=1.177;
      const stap=.707;
      for(let i=0;i<n;i++){
        const s=x-.58+.034*Math.sin(i*9.172+j),d=y+.031*Math.cos(j+6.78*i),z=pel+i*stap,k=grijs[(7*i+j)%6];
        blok(s,s+br,z,z+stap-.006,d-1,d,k);
        klep(s-.001,d+.002,z+.006,br,.071,voeg,M);
        for(const v of [.105,.699])klep(s+v,d+.005,z+.033,.341,.074,donker);
        klep(s+.029,d+.006,z+.538,.145,.096,donker);
        klep(s+br-.174,d+.006,z+.538,.145,.096,donker);
        for(const v of [.207,.329,.451])klep(s+.08,d+.005,z+v,br-.16,.015,voeg);
        klep(s-.015,d+.01,z+stap-.027,br+.029,.025,k,D);
        vlak(D,F,[[s+br+.003,z+.009,d],[s+br+.003,z+.009,d-.99],
                  [s+br+.003,z+.069,d-.99],[s+br+.003,z+.069,d]],[1,0,0],voeg);
      }
    };
    for(const [x,y,a,j] of [[11.22,1.635,[5,6,5,4,6],1],[10.78,2.857,[5,4,3,2],3],
          [18.946,1.661,[3,4],7],[18.513,2.872,[2,1],6],[22.934,1.733,[5,6,6],4],
          [23.314,2.989,[4,5,3],13],[22.698,4.235,[1,3,4],3]]){
      a.forEach((n,i)=>stapel(x+1.262*i,y,n,j+i));
      omtrek(x-.601,x+1.262*(a.length-1)+.602,y-1.024,y+.014);
    }
    // Licht gekantelde stapel gebruikte houten pallets.
    for(let j=0;j<6;j++){
      const x=15.705+.051*Math.sin(j),z=.136*j;
      blok(x-.6,x+.61,z,z+.104,2.707,3.639,kl('#605244'));
      blok(x-.62,x+.623,z+.102,z+.132,2.69,3.657,kl('#b79c72'));
      for(let i=0;i<3;i++)blok(x-.58+.509*i,x-.484+.509*i,z,z+.101,3.625,3.651,kl('#9e855f'),D);
    }
    omtrek(15.05,16.365,2.69,3.647);
    const k=kl('#35676e'),p=kl('#5f4034'),s=16.867,y=6.839,z=grond(...F.kaart(s,y))-F.g;
    blok(s-1.541,s+1.541,z+.142,z+.977,y-1.04,y+1.039,k);
    blok(s-1.605,s+1.605,z+.936,z+1.034,y-1.075,y+1.079,staal);
    for(let i=0;i<4;i++)blok(s-1.397+i*.909,s-1.319+i*.909,z+.12,z+.987,y+1.012,y+1.103,k,D);
    for(let i=0;i<19;i++){
      const t=i*.917;
      stang(F,'metaal',[s+1.38*Math.cos(t),z+1,y+.86*Math.sin(t)],
        [s+1.186*Math.sin(i*4.97),z+1.246+.34*Math.cos(4.127*i),y+.69*Math.cos(i*1.63)],.067,i%3?p:staal);
    }
    for(let x of [-1.132,1.132])blok(s+x-.086,s+x+.086,z-.041,z+.155,y-.997,y+.997,staal);
    omtrek(s-1.597,s+1.597,y-1.087,y+1.087);
  }
  function afzetbak(m,zeil){
    const {F,M,D,A,blok,omtrek,staal,donker,chroom,wiel,staaf,vorm}=m;
    const k=kl(zeil?'#b4593b':'#a35d42'),k2=kl(zeil?'#c76948':'#b47051'),s=kl('#733f31');
    const grijs=kl('#adaca4'),licht=kl('#cfcdc4');
    const h=zeil?2.387:1.885;
    blok(-3.421,3.396,.184,.307,-1.207,1.207,s);
    for(const r of [-1,1]){
      const o=1.177*r;
      blok(-3.386,3.383,.289,h,o-.029,o+.029,k);
      blok(-3.417,3.426,h-.094,h+.019,o-.064,o+.064,k2);
      blok(-3.389,3.41,.229,.373,o-.051,o+.051,s,D);
      blok(-3.434,3.431,.034,.195,r*.54-.071,r*.54+.071,staal);
      for(let i=0;i<8;i++){
        const x=-3.328+i*.951;
        blok(x-.047,x+.049,.308,h-.066,o-.081,o+.081,k2,D);
        if(zeil){
          const u=o+.095*r;
          stang(F,'metaal',[x,h+.019,u],[x-.155,.711,u],.017,donker);
          stang(F,'metaal',[x-.155,.711,u],[x-.312,h+.027,u],.017,donker);
        }
      }
      const x=3.354*r;
      blok(x-.042,x+.042,.264,h,-1.21,1.21,k);
      blok(x-.066,x+.067,h-.082,h+.038,-1.24,1.24,k2);
      wiel(3.233,.13,r*.907-.106,r*.907+.106,.134,staal,D,8);
      if(zeil){
        blok(-3.439,3.427,h-.133,h+.039,o-.111,o+.111,grijs);
        for(let i=0;i<7;i++){
          const a=-3.422+i*.977,b=a+.978;
          const top=t=>h+.261+.039*Math.sin(t*2.613);
          vlak(M,F,[[a,h+.038,r*1.263],[b,h+.038,r*1.263],[b,top(b),0],[a,top(a),0]],[0,1,r*.185],i%3?licht:grijs);
        }
        vlak(M,F,[[x+r*.078,h-.084,-1.271],[x+r*.078,h+.023,-1.271],
             [x+r*.078,h+.28,0],[x+r*.078,h-.084,0]],[r,0,0],grijs);
        vlak(M,F,[[x+r*.078,h-.084,0],[x+r*.078,h+.28,0],
             [x+r*.078,h+.023,1.271],[x+r*.078,h-.084,1.271]],[r,0,0],grijs);
      }
    }
    if(!zeil){
      blok(-3.308,3.318,.291,1.35,-1.134,1.133,kl('#6b6559'));
      for(let i=0;i<12;i++){
        const x=-2.83+i*.473,o=.48*Math.sin(i*9.67);
        staaf(x-.253,1.183,x+.308,1.498+.353*Math.sin(i*3.505),o-.441,o+.413,.453,i%3===2?grijs:staal,D);
      }
    }
    omtrek(-3.419,3.417,-1.239,1.239);
  }
  function verreiker(m) {
    const {F,M,D,A,G,blok,vorm,staaf,wiel,buis,omtrek,tekstvlak,staal,donker,rub,chroom,ruit,oranje,lamp}=m;
    const groen=kl('#71a936'),schaduw=kl('#507f27'),zoom=kl('#9bc656'),afdek=kl('#303734');
    // Wielbasis 2,66 m, twee stalen assen. De achterste contragewichten
    // versmallen boven de banden. De cabine staat links naast de arm.
    blok(-2.111,2.127,.445,.69,-.712,.704,staal);
    vorm([[-2.418,.579],[1.999,.579],[2.116,1.016],[-2.068,1.413],[-2.422,1.137]],-.75,.765,groen);
    vorm([[-2.521,.633],[-1.669,.633],[-1.861,1.348],[-2.447,1.443],[-2.546,1.268]],-.962,.965,groen);
    blok(-2.567,-2.433,.754,1.023,-.954,.954,schaduw,D);
    for(const x of [-1.352,1.31]){
      wiel(x,.563,-1,1,.169,donker,M);
      for(const r of [-1,1]){
        const v=o=>r*o,band=(o,u,b,k,B=M,n=14)=>wiel(x,.561,Math.min(v(o),v(u)),Math.max(v(o),v(u)),b,k,B,n);
        band(.669,1.113,.555,rub,M,16);
        band(1.111,1.139,.495,donker,D,16);
        band(1.111,1.144,.346,afdek);
        band(1.141,1.176,.287,chroom,M,14);
        band(1.174,1.183,.215,staal,D,12);
        band(1.179,1.211,.139,kl('#9fa69f'),D,10);
        for(let i=0;i<8;i++){
          const a=i*.7853981634;
          wiel(x+.169*Math.cos(a),.561+.169*Math.sin(a),Math.min(v(1.179),v(1.202)),
               Math.max(v(1.179),v(1.202)),.024,chroom,D,5);
        }
        // Diagonaal getrokken profiel over de loopvlakken van de vier banden.
        for(let i=0;i<16;i++){
          const p=i*Math.PI/8,rand=(a,o)=>[x+.563*Math.cos(a),.561+.563*Math.sin(a),v(o)];
          vlak(D,F,[rand(p-.062,.676),rand(p+.033,.676),rand(p+.165,1.12),rand(p+.071,1.12)],
              [Math.cos(p),Math.sin(p),0],kl('#343738'));
        }
        const u=Math.min(v(.654),v(1.177)),o=Math.max(v(.654),v(1.177));
        staaf(x-.428,1.204,x+.435,1.204,u,o,.075,afdek);
        for(const e of [-1,1])staaf(x+.385*e,1.212,x+.657*e,.907,u,o,.072,afdek);
      }
    }
    const p=[[-1.128,1.21],[1.232,1.134],[1.414,1.533],[.808,1.699],[-1.087,1.708]];
    vorm(p,.263,.969,groen);blok(-.916,.837,1.326,1.671,.97,1.001,schaduw,D);
    for(let i=0;i<23;i++){
      const x=-.839+.067*i;staaf(x,1.389,x+.087,1.613,.997,1.017,.024,afdek,D);
    }
    // Achteruitkijkspiegels, doorzichtige cabine, stoel en instaptreden.
    const voet=[[-.999,1.072],[.826,1.072],[.966,1.484],[.506,2.452],[-.834,2.452],[-1.052,1.801]];
    vorm(voet,-1.067,-.105,ruit,G);
    for(let j=0;j<voet.length;j++){
      const a=voet[j],b=voet[(j+1)%voet.length];
      for(const v of [-1.091,-.098])buis(...a,...b,v,.076,afdek,M);
      if(j!==1)blok(a[0]-.036,a[0]+.036,a[1]-.042,a[1]+.042,-1.102,-.087,afdek,D);
    }
    vorm([[-1.05,.919],[.949,.919],[.947,1.269],[-1.051,1.249]],-1.12,-.121,groen);
    blok(-.917,.586,2.446,2.556,-1.179,-.05,groen);
    blok(-.723,.39,2.55,2.58,-1.058,-.12,schaduw,D);
    blok(-.749,-.102,1.221,1.37,-.828,-.321,donker,D);
    staaf(-.681,1.224,-.781,1.928,-.836,-.297,.143,afdek,D);
    buis(.357,1.235,.243,1.672,-.553,.077,staal);
    staaf(.041,1.653,.424,1.814,-.728,-.398,.052,rub,D);
    buis(.518,2.423,.921,2.28,-1.147,.044,afdek);
    blok(.859,.988,2.086,2.368,-1.24,-1.128,afdek,D);
    for(let j=0;j<2;j++)blok(-.494,.327,.371+j*.289,.443+j*.289,-1.165,-.656,staal);
    zuil(M,F,-.463,-.509,2.546,2.645,.119,.099,9,donker,{deksel:true});
    zuil(D,F,-.463,-.509,2.635,2.79,.084,.073,9,oranje,{deksel:true});
    for(const r of [-1,1]){
      const o=r*.823;
      blok(1.846,1.972,1.18,1.321,o-.164,o+.164,afdek);
      blok(1.966,1.987,1.201,1.311,o-.124,o+.121,lamp,D);
      blok(-2.544,-2.512,1.149,1.278,o-.093,o+.093,kl('#c7422c'),D);
      vorm([[-2.011,1.253],[.24,.751],[.719,1.152],[-1.617,1.913],[-1.962,1.867]],
            o-.082,o+.082,groen);
      wiel(-1.743,1.709,o-.098,o+.098,.102,schaduw,D);
      wiel(-1.743,1.709,o-.106,o+.106,.062,staal,D);
      tekstvlak('merlo',-1.506,1.541,-.457,1.277,r*.914,r,1.078,.168,true);
    }
    // De telescopische arm en cilinder lopen tussen de cabine en de motor.
    const o=.317;
    staaf(-1.733,1.718,2.412,2.896,o-.218,o+.218,.456,groen);
    staaf(-1.461,1.969,2.384,3.051,o+.213,o+.238,.033,zoom,D);
    staaf(-1.436,1.593,2.383,2.682,o+.213,o+.232,.036,schaduw,D);
    staaf(2.319,2.87,2.881,3.029,o-.183,o+.183,.319,staal);
    staaf(-.93,1.023,.243,1.963,.103,.313,.207,schaduw);
    staaf(.214,1.938,.634,2.28,.132,.284,.142,chroom);
    wiel(2.81,3.008,-.354,.626,.134,afdek);
    staaf(2.849,3.112,2.912,2.327,-.527,.581,.146,staal);
    for(const y of [-.429,.46]){
      staaf(2.937,2.316,3.042,3.091,y-.066,y+.066,.105,afdek);
      staaf(2.891,2.341,4.019,2.437,y-.067,y+.067,.052,afdek);
    }
    omtrek(-2.515,2.069,-1.126,1.139);
  }
  const vlaggenOpErf=[];
  const DING = {
    zonnedoek(d){
      const F=stelselVan(d),M=bak(F,'glad',true),P=bak(F,'metaal'),k=kl('#ce663e'),r=kl('#c3b9a5');
      const p=(x,t)=>[x,d.z-d.h*t,.108+(d.o-.108)*Math.pow(t,1.44)];
      for(let j=0;j<12;j++){
        const a=j/12,b=a+1/12;
        vlak(M,F,[p(0,a),p(0,b),p(d.b,b),p(d.b,a)],[0,.801*Math.pow(b,.44),.903],k.map(x=>x*(1+.029*Math.sin(5.3*j))));
      }
      for(let x of [.056,d.b-.056]){
        stang(F,'metaal',p(x,.99),[x,d.z-1.446,.122],.023,r);
        kist(P,F,x-.026,x+.026,d.z-1.549,d.z,.041,.117,r);
      }
      kist(M,F,-.063,d.b+.054,d.z-d.h-.013,d.z-d.h+.042,d.o-.058,d.o+.036,r);
    },
    hoekkap(d){
      const F=stelselVan(d),B=bak(F,'glad',true);
      kist(B,F,-.026,1.221,2.839,3.151,-.295,.961,kl('#e9e7de'));
      kist(B,F,-.027,1.242,3.152,3.201,-.287,.979,kl('#786d68'));
      kist(B,F,-.025,1.255,2.638,2.726,-.296,1.002,kl('#9c9b95'));
      kist(B,F,-.03,1.226,2.811,2.84,-.271,.968,kl('#403932'));
      kist(B,F,-.073,.289,.076,2.471,-.225,.028,kl('#584333'));
      kist(B,F,.19,.319,.08,2.472,-.374,.017,kl('#614b37'));
    },
    bloemrand(d){
      const F=stelselVan(d),P=bak(F,'metaal'),c=kl('#746d6a');
      for(const z of [2.614,2.686,2.762])kist(P,F,0,d.b,z,z+.012,d.o+.064,d.o+.078,c);
      const n=Math.ceil(d.b/3.253);
      for(let j=1;j<n;j++){
        const x=d.b*j/n;
        kist(P,F,x-.006,x+.007,2.859,3.138,d.o-.013,d.o+.012,c);
      }
    },
    winkelhek(d){
      const F=stelselVan(d),M=bak(F,'glad',true),B=bak(F,'glad'),k=kl('#412925'),r=kl('#886f56');
      for(let x of [.018,d.b/2,d.b-.018])kist(M,F,x-.028,x+.028,d.z,d.z+d.h,.019,.092,k);
      for(let i=0;i<2;i++){
        const x=d.b*i/2;
        kist(M,F,x,x+d.b/2,d.z,d.z+.312,.007,.08,k);
        for(let j=1;j<5;j++)kist(B,F,x+d.b*j/10-.014,x+d.b*j/10+.014,d.z+.281,d.z+d.h,.024,.056,k);
        for(let j=0;j<17;j++)kist(B,F,x,x+d.b/2,d.z+.301+j*.122,d.z+.343+j*.122,.043,.074,k);
      }
      kist(B,F,.729,.897,.879,.924,.073,.135,r);
    },
    blindeBoog(d){
      const F=stelselVan(d),M=bak(F,'glad',true),V=bak(F,'muur',true),r=d.b/2,z=d.z,o=.082;
      const sch=kl('#593827'),steen=kl('#815340'),lijst=kl('#9c664d'),rand=kl('#624234');
      const rond=(a,r,t)=>[Math.cos(a)*r,z+Math.sin(a)*r,t];
      const krans=(u,v,t,k,n)=>{
        for(let i=0;i<n;i++){
          const a=Math.PI*i/n,b=Math.PI*(i+1)/n;
          vlak(M,F,[rond(a,u,t),rond(a,v,t),rond(b,v,t),rond(b,u,t)],[0,0,1],i%2?k:k.map(x=>x*.933));
        }
      };
      // Plaats de voegen van de boog loodrecht op de ronding.
      krans(r-.112,r,.016,sch,33);
      krans(r,r+.136,o,rand,64);
      const n=Math.round(Math.PI*r/.077);
      for(let j=0;j<n;j++){
        const a=Math.PI*(j+.048)/n,b=Math.PI*(j+.96)/n;
        const tint=(j%3?steen:lijst).map(k=>k*(1+.147*Math.sin(1.321*j)));
        vlak(M,F,[rond(a,r,o+.004),rond(a,r+.136,o+.004),rond(b,r+.136,o+.004),rond(b,r,o+.004)],[0,0,1],tint);
        vlak(M,F,[rond(a,r,.013),rond(a,r,o),rond(b,r,o),rond(b,r,.013)],[-Math.cos(a),-Math.sin(a),0],sch);
      }
      for(let s of [-1,1]){
        kist(M,F,s*r-.041,s*r+.041,d.onder,z,.003,o,steen);
        kist(M,F,Math.min(s*r,s*(r-.112)),Math.max(s*r,s*(r-.112)),d.onder,z,.005,.016,sch);
      }
      if(d.klein){
        const l=r*.54,k=kl('#bf8e76');
        vlak(V,F,[[-l,d.onder,.031],[l,d.onder,.031],[l,z,.031],[-l,z,.031]],[0,0,1],k,1.76);
        for(let i=0;i<20;i++){
          const a=Math.PI*i/20,b=Math.PI*(i+1)/20;
          const p=rond(a,l,.031),q=rond(b,l,.031);
          vlak(V,F,[[p[0],z,.031],p,q,[q[0],z,.031]],[0,0,1],k,1.76);
        }
        krans(l,l+.137,.043,lijst,26);
      }
    },
    oog(d){
      const F=stelselVan(d),M=bak(F,'glad',true),r=d.b*.5,c=kl('#332b27');
      const punt=(a,v)=>[Math.cos(a)*r*v,d.z+Math.sin(a)*r*v,.058];
      for(let i=0;i<24;i++){
        const a=Math.PI*i/12,b=Math.PI*(i+1)/12;
        vlak(M,F,[punt(a,.02),punt(a,1),punt(b,1),punt(b,.02)],[0,0,1],kl('#403d3a'));
        vlak(M,F,[punt(a,1),punt(a,1.28),punt(b,1.28),punt(b,1)],[0,0,1],i%2?c:kl('#805646'));
      }
      boog(F,0,d.z,.071,r,r,.045,c,0,2*Math.PI,24,true);
      for(let x of [-.118,-.048,.026,.097,.168,.224]){
        const v=Math.sqrt(r*r-x*x);
        kist(M,F,x-.02,x+.02,d.z-v,d.z+v,.06,.092,kl('#79746a'));
      }
    },
    spandoek(d){
      const F=stelselVan(d),M=bak(F,'metaal'),z=d.z,h=z+d.h,b=d.b/2,k=kl('#38363b');
      for(const x of [-b-.095,b+.095])stang(F,'metaal',[x,z-.102,.369],[x,h+.118,.369],.054,k,true);
      for(const t of [z-.094,h+.086]){
        stang(F,'metaal',[-b-.13,t,.368],[b+.13,t,.368],.05,k,true);
        for(let x=-b;x<b;x+=.284)kist(M,F,x-.006,x+.006,t-.106,t+.111,.369,.392,kl('#79766c'));
        for(let x of [-b,.1,b])stang(F,'metaal',[x,t,-.03],[x,t,.385],.062,k,true);
      }
    },
    // Het dossier toont op de opname van 2026 twee afzonderlijke witte
    // blokken op een draagframe. De functie daarvan is niet vastgesteld.
    dakframe(d){
      const F=stelselVan(d),M=bak(F,'metaal',true),B=bak(F,'glad',true),A=bak(F,'metaal');
      const staal=kl('#797976'),wit=kl('#b4b1a6'),sch=kl('#726f67'),z=d.z;
      for(let x of [-1.104,-.075,.075,1.104])for(let o of [-.305,.31]){
        kist(M,F,x-.034,x+.034,z-.025,z+.19,o-.039,o+.039,staal);
      }
      for(let o of [-.305,.31])kist(M,F,-1.198,1.198,z+.152,z+.213,o-.039,o+.039,staal);
      for(let x of [-.603,.603]){
        kist(B,F,x-.488,x+.488,z+.213,z+.782,-.332,.332,wit);
        kist(A,F,x-.498,x+.498,z+.765,z+.801,-.35,.351,staal);
        kist(A,F,x-.461,x+.462,z+.238,z+.254,.328,.338,sch);
        kist(A,F,x+.24,x+.257,z+.264,z+.737,.33,.34,staal);
      }
    },
    bouwpui(d){
      const F=stelselVan(d),G=bak(F,'glad',true),B=bak(F,'glad'),P=bak(F,'metaal');
      const k=kl('#29292f'),goud=kl('#f5b922'),staal=kl('#aaa69a'),licht=kl('#ccc9bd');
      // Boven het tweede bouwdeel verloopt de diepte van twee naar één meter.
      const a=14.475,b=19.401,f=1.08,t=3.302,z=2.592;
      const p=y=>[[a,y,-1.207],[a,y,f],[b,y,f],[b,y,-.066]];
      vlak(G,F,p(t),[0,1,0],kl('#696862'));vlak(G,F,p(z).reverse(),[0,-1,0],kl('#979389'));
      kist(G,F,a,b,z,t,1.029,f,goud);kist(G,F,b-.069,b,z,t,-.072,f,goud);
      kist(G,F,6.986,7.387,-.062,4.987,-.088,1.684,k);
      for(let x of [2.096,6.976]){
        kist(G,F,x-.087,x+.079,-.04,2.664,.117,.459,k);
        stang(F,'metaal',[x,4.413,1.548],[x,4.827,1.911],.047,k);
        kist(B,F,x-.153,x+.129,4.779,4.858,1.766,2.021,k);
        kist(B,F,x-.116,x+.097,4.768,4.789,1.811,1.977,licht);
      }
      for(let x of [7.73,11.86,14.581]){
        kist(G,F,x-.062,x+.062,-.035,2.623,.735,.858,staal);
        kist(P,F,x-.074,x+.074,-.036,.18,.718,.877,k);
      }
      for(let x of [3.48,5.6])kist(B,F,x-.029,x+.03,.649,1.331,.086,.164,k);
      for(let x of [2.96,4.017,5.084,6.132])kist(B,F,x-.395,x+.395,1.089,1.157,.055,.087,goud);
      for(let j=0;j<7;j++){
        let x=8.416+j*.097;
        kist(B,F,x-.041,x+.041,.055,1.076+.038*j,.309,1.026,kl(['#67473c','#9e8873','#ae965f','#938879','#9b9e91','#786350','#554442'][j]));
      }
      for(let j=0;j<4;j++){
        const z=1.11+j*.133;
        kist(B,F,8.272+j*.095,9.608-j*.095,z,z+.066,.442+j*.14,1.212+j*.051,kl('#a9a197'));
      }
    },
    steeghek(d){
      const F=stelselVan(d),M=bak(F,'glad',true),H=bak(F,'glad'),B=bak(F,'metaal');
      const x=d.b,paal=kl('#aea48e'),plank=['#bc8658','#b7784d','#c38e67','#a97555','#b78256'].map(k=>kl(k));
      const hoogte=o=>(K.hoogte(...F.kaart(x,o))??F.g)-F.g;
      const p=[.059,1.435,2.973,4.409,5.755,6.925],t=[1.776,1.715,1.256,.932,.84,.651];
      for(let j=0;j<p.length;j++){
        const a=p[j],z=hoogte(a);
        kist(M,F,x-.045,x+.045,z-.037,z+t[j]+.096,a-.05,a+.05,paal);
        if(!j)continue;
        const b=p[j-1],n=Math.round((a-b-.09)/.146),l=(a-b-.09)/n;
        for(let i=0;i<n;i++){
          const o=b+.048+l*i,r=hoogte(o),h=t[j-1]+(t[j]-t[j-1])*(i+.5)/n;
          kist(M,F,x-.014,x+.014,r+.054,r+h,o+.003,o+l-.002,plank[(i+j*3)%5]);
        }
        for(const y of [.163,.837])stang(F,'glad',[x+.024,hoogte(b)+t[j-1]*y,b],[x+.024,z+t[j]*y,a],.031,plank[3]);
        stang(F,'glad',[x,hoogte(b)+t[j-1],b],[x,z+t[j],a],.027,plank[4]);
      }
      bots([F.kaart(x-.042,p[0]),F.kaart(x-.042,p[5]),F.kaart(x+.042,p[5]),F.kaart(x+.042,p[0])]);
      // Blauwe ton, klein deksel en twee donkere verstevigingsringen.
      const k=kl('#253d71'),r=kl('#232732');
      zuil(H,F,.282,.716,.018,.935,.207,.226,14,k,{deksel:true});
      for(let h of [.178,.754,.916])zuil(B,F,.282,.716,h,h+.038,.231,.23,14,r,{deksel:h>.9});
    },
    rolscherm(d){
      const F=stelselVan(d),M=bak(F,'glad',true),B=bak(F,'glad'),k=kl(d.k),w=d.b,h=d.z;
      kist(M,F,-.075,w+.075,h-.035,h+.118,-.012,.186,k);
      for(let x of [-.025,w+.025])kist(M,F,x-.024,x+.024,h-1.515,h,.064,.115,k);
      const n=Math.max(1,Math.round(d.hoog/.047)),l=d.hoog/n;
      for(let i=0;i<n;i++){
        const a=h-i*l;
        vlak(B,F,[[0,a-l,.126],[w,a-l,.126],[w,a,.117],[0,a,.117]],[0,.16,.981],kl(i%3?'#dfdcd6':'#dbd8d1'));
        vlak(B,F,[[0,a-l,.112],[w,a-l,.112],[w,a-l,.126],[0,a-l,.126]],[0,-1,0],kl('#a3a09e'));
      }
      kist(B,F,0,w,h-d.hoog-.024,h-d.hoog,.085,.139,kl('#b3b0a7'));
    },
    zonbak(d){
      const F=stelselVan(d),M=bak(F,'glad',true),k=kl('#e4d8c0'),r=kl('#c2b9a2'),b=d.b,o=d.uit,z=d.z;
      const p=[[0,0],[b,0],[b,.259],[b-.361,.648],[.358,.648],[0,.259]];
      const punt=(i,v=o)=>[p[i][0],z+p[i][1],v];
      // Zeshoekig scherm en twee vlakke, schuin oplopende hoeken.
      for(let j=0;j<p.length;j++){
        const v=(j+1)%p.length,dx=p[v][0]-p[j][0],dy=p[v][1]-p[j][1],l=Math.sqrt(dx*dx+dy*dy);
        vlak(M,F,[punt(j,.038),punt(v,.038),punt(v),punt(j)],[dy/l,-dx/l,0],j===0?r:k);
      }
      const voor=(B,k,s,v)=>{
        const x=i=>[p[i][0]*(1-s*2/b)+s,z+p[i][1]*(1-s*2/.648)+s,v];
        vlak(B,F,[x(0),x(1),x(2),x(5)],[0,0,1],k);vlak(B,F,[x(5),x(2),x(3),x(4)],[0,0,1],k);
      };
      voor(M,k,0,o);if(d.j%2)voor(M,kl('#28262b'),.038,o+.004);
      for(let i=0;i<6;i++)stang(F,'glad',punt(i),punt((i+1)%6),.0156,r);
      for(let x of [.163,b-.163])stang(F,'metaal',[x,z+.316,-.035],[x,z+.019,o-.092],.019,r);
    },
    bloempot(d){
      const F=stelselVan(d),B=bak(F,'glad'),k=kl('#383631'),b=d.b*.51;
      zuil(B,F,0,0,.026,.562,b*.7,b,4,k,{fase:Math.PI*.25,deksel:true});
      zuil(B,F,0,0,.541,.603,b*1.04,b*1.06,4,kl('#47443c'),{fase:Math.PI*.25,deksel:true});
      const H=bak(F,'heg'),g=kl('#5d7437');
      for(let i=0;i<12;i++){
        let a=i*2.376,h=.76-.04*(i%4),x=Math.sin(a)*.143,v=Math.cos(a)*.143;
        stang(F,'glad',[0,.588,0],[x,h,v],.008,g);
        bol(H,F,x,h-.035,v,.113,kl(i%3?'#618138':'#354c29'),6,.64);
        if(i%3===0)bol(B,F,x,h+.031,v,.052,kl(i%2?'#e1ae67':'#cd7043'),6);
      }
    },
    magazijn(d){
      const f=stelselVan(d);
      if(d.type==='luifel')opslagdak(machine(f),d.l);
      if(d.type==='kist')fruitkisten(machine(f));
      if(d.type==='verreiker'||d.type==='bak'){
        const F=stelsel(f.x,f.y,...f.r,...f.n,grond(f.x,f.y));
        if(d.type==='verreiker')verreiker(machine(F));
        else afzetbak(machine(F),d.zeil);
      }
    },
    ornament(d){
      const f=stelselVan(d),F=stelsel(f.x,f.y,...f.r,...f.n,grond(f.x,f.y));
      const m=machine(F);
      if(d.type==='arend')arend(m);
      else if(d.type==='vaas')sierzuil(m);
    },
    steektop(d){
      const F=stelselVan(d),m=machine(F),{M,D,blok,staaf,vorm}=m;
      const wit=kl('#e4dfd4'),room=kl('#dcd6c8'),g=kl('#837b6f'),hout=kl('#433a34'),
            steen=kl('#baaa8c'),pan=kl('#765c50'),W=bak(F,'muur',true);
      // Voorgevel van de entree onder de gemeten doorgaande kap.
      const c=1.547,h=4.389,l=6.028;
      kist(W,F,-c,c,.005,h,-.064,.214,steen,1.64);
      vlak(W,F,[[-c,h,.214],[c,h,.214],[0,l,.214],[0,l,.214]],[0,0,1],steen,1.64);
      for(const s of [-1,1]){
        const v=x=>s*x;
        vlak(M,F,[[v(c),h,.212],[v(c),h,-.261],[0,l,-1.786],[0,l,.211]],[s,1,0],pan);
        vlak(M,F,[[v(c),h+.085,.25],[v(c),h+.085,-.282],[0,l+.085,-1.796],[0,l+.085,.252]],[s,1,0],pan);
        staaf(v(c+.028),h-.042,0,l,.187,.342,.146,wit,M);
        staaf(v(c+.07),h+.032,0,l+.092,.165,.337,.056,pan,M);
        const x=s*.502;
        blok(x-.396,x+.396,3.257,4.846,.196,.254,g,M);
        blok(x-.355,x+.355,3.297,4.806,.241,.287,room);
        for(let i=0;i<26;i++)blok(x-.34,x+.34,3.314+i*.056,3.324+i*.056,.284,.297,kl('#c7c7bd'),D);
        blok(x-.411,x+.411,4.706,4.894,.167,.416,wit);
        blok(x-.389,x+.389,3.232,3.292,.194,.371,g,M);
      }
      // De entree en zijlichten blijven binnen de uitspringende metselrand.
      blok(-1.102,1.103,.031,2.372,.19,.272,wit);
      blok(-.454,.454,.037,2.325,.236,.291,kl('#222630'));
      blok(-.398,.38,.213,.76,.283,.311,kl('#33363c'),D);
      blok(-.398,.38,.819,2.203,.282,.312,kl('#34373b'),D);
      blok(-.267,.257,2.121,2.197,.298,.316,hout,D);
      blok(-.391,-.351,.931,1.121,.311,.38,g,D);
      for(const x of [-.773,.773]){
        blok(x-.232,x+.232,.113,2.313,.239,.28,kl('#525559'));
        blok(x-.236,x+.236,.112,2.316,.28,.284,kl('#55585a'),bak(F,'etalageruit',true));
      }
    },
    hoveniers(d){
      const f=stelselVan(d);
      const boven=d.type==='vat' && d.stapel===1;
      const F=stelsel(f.x,f.y,...f.r,...f.n,grond(f.x,f.y)+(boven ? 1.124 : 0));
      const m=machine(F),{M,D,A,blok,omtrek,chroom,donker,rub,staal,buis}=m;
      const wit=kl('#e4e6e3'),groen=kl('#253933'),ijzer=kl('#6b7474');
      if(d.type==='bus'){bedrijfsbus(m);return}
      if(d.type==='mast'){
        const ha=d.beeld==='habanier',w=ha?.816:.787,h=ha?3.491:3.287;
        const papier=vakBord({beeld:d.beeld,b:w,h,ppm:124});
        zuil(M,F,0,0,-.116,5.84,.043,.027,9,wit,{deksel:true});
        zuil(D,F,0,0,5.838,5.911,.091,.079,10,staal,{deksel:true});
        zuil(A,F,0,0,.03,.472,.082,.062,9,ijzer,{deksel:true});
        stang(F,'metaal',[0,5.792,.002],[w,5.772,.024],.028,chroom,true);
        const punt=(a,j,o)=>[.036+(w-.036)*a*(1-(ha?.084:.376)*j*j),
          5.764-h*j+.084*a*j*Math.sin(6.11*a)-(ha?.067:-.197)*j*a,
          .019+o+a*(.194+j*.069)*Math.sin(7.107*a+j*2.7+.66*d.s)];
        for(let i=0;i<10;i++){
          const a=i/10,b=(i+1)/10,L=punt(a,1,0),R=punt(b,1,0);
          const x=R[0]-L[0],z=L[2]-R[2];
          prent(F,[punt(a,1,.003),punt(b,1,.003),punt(b,0,.003),punt(a,0,.003)],
            [z,.007,x],papier,[a,b],true);
          prent(F,[punt(b,1,-.003),punt(a,1,-.003),punt(a,0,-.003),punt(b,0,-.003)],
            [-z,.007,-x],papier,[1-b,1-a],true);
        }
        omtrek(-.067,.067,-.067,.067);
        return;
      }
      if(d.type==='poort'){
        // De scharnieren van het openstaande paar wijzen naar de loods.
        const b=d.b/2,n=Math.round(d.b/.139);
        for(const z of [.118,1.626])blok(-b,b,z,z+.071,-.032,.032,groen);
        for(const x of [-b,b])blok(x-.04,x+.04,.091,1.715,-.046,.046,groen);
        for(let i=1;i<n;i++){
          const x=-b+i*d.b/n;
          blok(x-.016,x+.016,.183,1.728,-.016,.016,groen,i%2?D:M);
        }
        buis(-b+.029,.166,b-.029,1.661,.014,.028,groen,M);
        if(d.staand){
          blok(-b-.141,-b-.036,-.16,1.756,-.057,.057,groen);
          blok(-b-.153,-b-.022,1.743,1.812,-.063,.063,staal,D);
        }
        for(const z of [.303,1.389])blok(b-.066,b+.033,z,z+.093,-.061,.061,donker,D);
        omtrek(-b,b,-.044,.044);
        return;
      }
      if(d.type==='monster'){
        const b=2.574;
        blok(-b,b,-.079,2.38,-.351,.072,wit);
        for(const [j,k]of ['#8d847b','#555756','#2d2b2e','#b48965'].entries()){
          const x=-b+.362+j*1.164;
          blok(x,x+.708,-.015,2.045,.065,.103,kl(k));
          if(j===3)for(let l=0;l<=10;l++){
            blok(x+.066*l,x+.066*l+.017,.035,2.038,.091,.128,kl('#805d41'),D);
          }
        }
        blok(b,b+1.273,.226,2.23,-.202,.013,rub);
        const v=vakBord({beeld:'trendwand',b:1.28,h:.289,ppm:172});
        prent(F,[[b,1.949,.03],[b+1.28,1.949,.03],[b+1.28,2.238,.03],[b,2.238,.03]],[0,0,1],v,null,true);
        for(let j=0;j<4;j++)blok(b+.045,b+1.243,.265+j*.411,.622+j*.411,-.053,.068,kl(['#b9b1a3','#959292','#727778','#636469'][j]),D);
        omtrek(-b,b+1.279,-.334,.063);
        return;
      }
      if(d.type==='vat'){
        // IBC op pallet met lichte tank, ijzeren mand, vuldop en uitloop.
        const tank=kl('#bac9bf');
        blok(-.602,.602,.015,.142,-.492,.492,staal);
        blok(-.566,.566,.15,1.074,-.457,.457,tank);
        zuil(D,F,0,0,1.051,1.139,.126,.126,10,groen,{deksel:true});
        for(const kant of [-1,1]){
          const x=kant*.581,o=kant*.474;
          for(let j=-4;j<=4;j++)blok(.141*j-.011,.141*j+.011,.129,1.119,o-.012,o+.012,ijzer,D);
          for(let j=-2;j<=2;j++)blok(x-.011,x+.011,.129,1.119,.153*j-.012,.153*j+.012,ijzer,D);
          for(const z of [.27,.495,.719,.922,1.088]){
            blok(-.596,.595,z,z+.02,o-.022,o+.022,ijzer,D);
            blok(x-.019,x+.019,z,z+.02,-.489,.489,ijzer,D);
          }
        }
        blok(.016,.333,.501,.882,.488,.509,wit,D);
        blok(.165,.291,.184,.307,.456,.543,staal,D);
        if(!boven)omtrek(-.589,.592,-.497,.497);
      }
    },
    leirank(d){
      // De twee hoofdranken volgen de liggers op de rode zijmuur.
      // Een klein blad draait naar de zon en buigt aan de tip omlaag.
      const F=stelselVan(d),D=bak(F,'glad'),A=bak(F,'glad',true);
      let zaad=4139;
      const r=()=>((zaad=(Math.imul(1664525,zaad)+1013904223)>>>0)/4294967296);
      const tak=kl('#65503d'),jong=kl('#747842');
      const tinten=['#2b4827','#415b2d','#537034','#718337','#557138','#365125','#677a32'].map(c=>kl(c));
      const blad=(x,z,o,a,l,k,ver)=>{
        const cs=Math.cos(a),sn=Math.sin(a),w=l*(.21+.125*r()),t=l*(.1+.44*r());
        const H=[x,z,o],T=[x+cs*l,z+sn*l-l*.13,o+t],X=x+cs*l*.44,Z=z+sn*l*.52,O=o+t*.42;
        const L=[X-sn*w,Z+cs*w,O-.21*w],R=[X+sn*w,Z-cs*w,O+.11*w];
        const N=[-.24*cs-.19*sn,.29-.18*sn,.88];
        if(ver)vlak(A,F,[H,R,T,L],N,k);
        else{
          const B=[R[0]-.21*l*cs,R[1]-.21*l*sn,R[2]-.16*t],C=[L[0]+.149*l*cs,L[1]+.149*l*sn,L[2]+.2*t];
          vlak(D,F,[H,B,R,T],N,k);
          vlak(D,F,[H,T,C,L],N,k);
        }
      };
      const tros=(x,z,o,sch)=>{
        for(let i=0;i<25;i++){
          const a=i*2.3999+r()*.6,af=sch*r(),g=o+(.042+r()*.081);
          const f=x+Math.sin(a)*af*.119,h=z+Math.cos(a)*af*.135;
          const k=tinten[(r()*tinten.length)|0];
          blad(f,h,g,a-.79,sch*(.106+.105*r()),k,i<5);
        }
      };
      const hout=(p,q,maat)=>stang(F,'glad',p,q,maat,tak,maat>.029);
      hout([2.564,-.05,.369],[2.538,.453,.285],.071);
      hout([2.538,.453,.285],[2.411,.867,.24],.056);
      const paden=[
        [[2.411,.867],[2.219,1.176],[2.133,1.928],[1.73,2.447],[1.093,2.349],[.782,1.972],[.573,1.442],[.68,.928]],
        [[2.537,.467],[2.712,1.035],[3.183,1.43],[3.704,2.056],[4.186,2.405],[4.797,2.485],[5.231,2.279],[5.364,1.822]],
        [[2.123,1.693],[1.781,1.586],[1.693,1.171],[1.121,.938]],
        [[2.232,1.139],[2.614,1.508],[2.725,2.101],[2.385,2.549],[1.954,2.671]],
        [[3.217,1.516],[3.766,1.342],[4.302,1.514],[4.777,1.838],[4.952,2.246]],
        [[2.803,1.235],[3.259,1.911],[3.443,2.333],[3.648,2.684],[4.163,2.592]],
        [[3.168,1.368],[3.692,1.133],[4.261,1.146],[4.663,1.391]]
      ];
      for(const lijn of paden){
        let vorig=null;
        for(let i=0;i<lijn.length;i++){
          const [x,z]=lijn[i],p=[x,z,.21+r()*.065];
          if(vorig){
            hout(vorig,p,.039-i*.003);
            const t=[(vorig[0]+x)*.5+(r()-.5)*.24,(vorig[1]+z)*.5+.044+r()*.159,.286+r()*.041];
            stang(F,'glad',p,t,.013,jong);
            if(z>1.3||r()<.32)tros(...t,z>1.8?1.19:.851);
            if(z>1.04||r()<.45)tros(...p,z>2?1.096:.789);
          }
          vorig=p;
        }
      }
    },
    loodsdak(d){
      // De witte kap sluit aan op het gemeten smalle dak links.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),b=d.b;
      const staal=kl('#a3aaad'),wit=kl('#d3d8d6'),plaat=kl('#bdc6c6'),licht=kl('#7e9294');
      const top=o=>5.198-.0687*o,l=7.231;
      for(const [a,c,k] of [[-.094,3.54,plaat],[3.54,4.417,licht],[4.417,9.133,plaat],[9.133,10.177,licht],[10.177,b+.051,plaat]]){
        vlak(M,F,[[a,top(l),l],[c,top(l),l],[c,top(0),0],[a,top(0),0]],[0,.998,.069],k);
        vlak(M,F,[[a,top(0)-.034,0],[c,top(0)-.034,0],[c,top(l)-.034,l],[a,top(l)-.034,l]],[0,-.998,-.069],k);
      }
      for(let x=.092;x<b;x+=.252)stang(F,'glad',[x,5.206,0],[x,top(l)+.009,l],.025,wit);
      for(const x of [.06,4.427,9.127,b-.133]){
        stang(F,'metaal',[x,5.078,0],[x,top(l)-.12,l],.138,staal,true);
        kist(M,F,x-.067,x+.067,-.073,top(l)-.104,l-.21,l-.083,staal);
        kist(D,F,x-.137,x+.137,-.036,.256,l-.28,l-.019,kl('#737a78'));
        stang(F,'metaal',[x,top(l)-.996,l-.152],[x,top(l-.95)-.146,l-.939],.071,staal);
        bots([F.kaart(x-.115,l-.252),F.kaart(x+.115,l-.252),F.kaart(x+.115,l-.036),F.kaart(x-.115,l-.036)]);
      }
      kist(M,F,-.082,b+.141,top(l)-.192,top(l)+.071,l-.106,l+.106,wit);
      stang(F,'metaal',[b+.02,5.172,0],[b+.02,top(l)-.031,l],.155,wit,true);
    },
    schoolluifel(d){
      // Vrijdragende luifel met getrapte, overlappende pannenrijen.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),w=d.b;
      const dak=kl('#42444c'),goot=kl('#272a2f'),licht=kl('#e3e1d8'),r=kl('#737780');
      const l=-.062,z=(x)=>5.190-.404*x;
      for(let j=0;j<9;j++){
        const a=j*.307,b=a+.315,h=z(b);
        vlak(M,F,[[l,h,b],[w,h,b],[w,z(a)-.024,a],[l,z(a)-.024,a]],[0,.948,.319],j%3===0?kl('#4e515c'):dak);
        kist(D,F,l,w,h-.043,h,b-.017,b,goot);
      }
      for(let j=.24;j<w-.11;j+=.313)stang(F,'glad',[j,5.18,0],[j,4.067,2.766],.009,goot);
      kist(M,F,l,w,3.792,3.968,-.041,2.753,licht);
      for(let x of [l,w-.047]){
        for(let j=0;j<9;j++){const a=j*.307;kist(D,F,x,x+.055,3.942,z(a)-.017,a,a+.312,r)}
      }
      kist(M,F,l,w,3.944,4.066,2.702,2.818,goot);
      for(let x of [.161,w-.148])zuil(D,F,x,.079,-.04,3.876,.043,.043,7,r);
    },
    rondperk(d){
      const F=stelselVan(d),M=bak(F,'glad'),staal=kl('#614034'),licht=kl('#8c6652');
      const z=grond(F.x,F.y)-F.g;
      const p=(a,t,h)=>[Math.cos(a)*1.48*t,z+h,Math.sin(a)*.892*t];
      for(let j=0;j<36;j++){
        const a=2*Math.PI*j/36,b=2*Math.PI*(j+1)/36,n=(a+b)*.5;
        vlak(M,F,[p(a,1,.141),p(b,1,.141),p(b,1,-.082),p(a,1,-.082)],[Math.cos(n)/1.48,0,Math.sin(n)/.892],staal);
        vlak(M,F,[p(b,.978,.141),p(a,.978,.141),p(a,.978,-.037),p(b,.978,-.037)],[-Math.cos(n)/1.48,0,-Math.sin(n)/.892],staal);
        vlak(M,F,[p(a,.978,.141),p(b,.978,.141),p(b,1,.141),p(a,1,.141)],[0,1,0],licht);
      }
    },
    tuinschaal(d){
      const F=stelselVan(d),M=bak(F,'glad'),gr=kl('#444043'),zw=kl('#2e2c2d');
      const z=grond(F.x,F.y)-F.g;
      for(const [a,b,r,k] of [[-.08,.075,.292,zw],[.075,.127,.258,gr],[.127,.562,.224,zw],[.563,.604,.246,gr],[.604,.689,.269,zw]])
        kist(M,F,-r,r,z+a,z+b,-r,r,k);
      for(const [a,b,r,R] of [[.682,.744,.173,.173],[.745,.939,.103,.119],[.933,1.005,.177,.177],
          [1.,1.141,.129,.288],[1.14,1.413,.288,.386],[1.406,1.441,.401,.406]]){
        zuil(M,F,0,0,z+a,z+b,r,R,14,gr,{deksel:true});
      }
      for(let i=0;i<14;i++){
        const a=i*2.4,x=.23*Math.cos(a),r=.23*Math.sin(a);
        bol(M,F,x,z+1.462+(i%3)*.039,r,.093,kl(i%2?'#7b573b':'#9a6548'),6);
      }
    },
    rondkap(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'winkelglas',true);
      const b=d.b/2,z=d.z,o=d.o,h=z+d.h,wit=kl('#e9e9e4'),rand=kl('#b1afad'),donker=kl('#242b32');
      const blok=(a,b,u,v,t,r,k,B=M)=>kist(B,F,a,b,u,v,t,r,k);
      blok(-b,b,z,h,o-1.833,o-.036,wit);
      blok(-b-.141,b+.141,h-.046,h+.094,o-2.27,o+.173,wit);
      blok(-b-.159,b+.159,h+.085,h+.14,o-2.28,o+.193,rand);
      blok(-b-.019,b+.019,z-.071,z+.076,o-.37,o+.118,rand);
      const p=(b-.135)*2/3;
      for(let j=0;j<3;j++){
        const a=-b+.135+j*p+.039,c=a+p-.078;
        if(j===1&&d.gesloten){
          blok(a,c,z+.122,h-.086,o-.043,o+.014,kl('#d5d4ce'));
          for(let u=z+.24;u<h-.081;u+=.13)blok(a,c,u,u+.012,o+.014,o+.025,rand,D);
          continue;
        }
        blok(a,c,z+.074,h-.083,o-.056,o+.019,donker);
        vlak(G,F,[[a+.036,z+.112,o+.024],[c-.036,z+.112,o+.024],[c-.036,h-.119,o+.024],[a+.036,h-.119,o+.024]],
          [0,0,1],kl('#425468'));
        if(j!==1)for(let l=1;l<3;l++){
          const u=z+(h-z)*l/3;
          blok(a,c,u-.009,u+.009,o+.026,o+.043,wit,D);
        }
        if(j!==1)blok((a+c)/2-.011,(a+c)/2+.011,z+.113,h-.106,o+.029,o+.045,wit,D);
      }
    },
    rondlijst(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),wit=kl('#eae8df'),grijs=kl('#827e74');
      for(let j=0;j<2;j++){
        const [x,z]=d.top[j],[y,h]=d.top[j+1],a=(h-z)/(y-x);
        const helling=(l,o,k)=>vlak(M,F,[[x,z-l,o],[y,h-l,o],[y,h+.03,o],[x,z+.03,o]],[0,0,1],k);
        helling(.318,.319,wit);
        helling(.015,.334,grijs);
        vlak(M,F,[[x,z-.318,-.042],[y,h-.318,-.042],[y,h-.318,.319],[x,z-.318,.319]],[a,-1,0],wit);
        vlak(M,F,[[x,z+.03,.319],[y,h+.03,.319],[y,h+.03,-.014],[x,z+.03,-.014]],[-a,1,0],grijs);
        const b=j?y:x;
        kist(M,F,b-.393,b+.448,5.754,5.943,-.01,.551,wit);
        kist(D,F,b-.424,b+.483,5.924,6.01,-.032,.587,grijs);
        kist(D,F,b-.243,b+.312,5.681,5.77,-.033,.392,wit);
      }
    },
    rondhout(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'winkelglas',true);
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.08);
      const zwart=kl('#242326'),zw=kl('#19191c'),rand=kl('#37363a'),donker=kl('#121215'),glas=kl('#606e78');
      // De houten bekleding en de vier grote rechthoekige ramen zitten in
      // het huisbestand. Aan beide kanten van de middenstijl loopt het glas
      // boven de verdiepingsvloer nog door tot onder de schuine kap.
      const dak=x=>x<4.52?4.93+4.65*x/4.52:9.58-(x-4.52)*5.01/5.08;
      for(const [a,b] of [[2.239,3.396],[3.538,4.582]]){
        blok(a,b,2.351,3.017,-.022,.032,zwart);
        blok(a,b,5.151,5.66,-.018,.032,zwart);
        for(const z of [2.361,2.936,5.182,5.603])blok(a,b,z,z+.034,.026,.057,rand,D);
        vlak(G,F,[[a,5.636,.03],[b,5.636,.03],[b,dak(b)-.381,.03],[a,dak(a)-.381,.03]],[0,0,1],glas);
      }
      for(const [a,b] of [[2.119,2.277],[3.351,3.578],[4.553,4.719]]){
        const h=dak((a+b)*.5)-.361;
        blok(a,b,-.035,h,-.052,.168,zw);
        blok(a+.012,b-.012,.001,h-.021,.163,.185,zwart,D);
      }
      // Gevouwen boeiboord met een donkere onderzijde, volgt de twee
      // verschillende dakhellingen inclusief de verspringing links.
      for(const [a,b] of [[-.356,4.52],[4.52,9.608]]){
        const l=dak(a)+.045,r=dak(b)+.045,m=(r-l)/(b-a),u=.483,p=.438;
        vlak(M,F,[[a,l-p,u],[b,r-p,u],[b,r,u],[a,l,u]],[0,0,1],zwart);
        vlak(M,F,[[a,l-p,-.04],[b,r-p,-.04],[b,r-p,u],[a,l-p,u]],[m,-1,0],zw);
        vlak(M,F,[[a,l,u],[b,r,u],[b,r,-.022],[a,l,-.022]],[-m,1,0],rand);
        vlak(D,F,[[a,l-.041,u+.009],[b,r-.041,u+.009],[b,r+.014,u+.009],[a,l+.014,u+.009]],[0,0,1],donker);
      }
      blok(-.357,.021,-.08,dak(-.356)+.038,.052,.482,zwart);
      blok(9.255,9.607,3.158,dak(9.608)+.038,-.012,.482,zwart);
      // Eén doorlopende rand vanaf de portiek tot over de garage. De
      // plaat verspringt daar in de diepte met de gemeten gevel mee.
      blok(4.717,14.666,2.844,3.227,-.086,1.387,zwart);
      blok(9.597,14.667,2.843,3.226,-3.756,-.085,zwart);
      blok(4.696,14.687,3.196,3.256,1.344,1.408,donker);
      blok(14.634,14.688,3.196,3.254,-3.756,1.385,donker);
      blok(4.717,5.084,-.057,2.859,1.024,1.388,zw);
      blok(4.718,5.083,2.701,2.851,-.036,1.126,zw);
      // Een van de als plant herkende meetpunten is de staande brievenbus.
      const bus=grond(...F.kaart(2.16,3.83))-F.g,staal=kl('#525056');
      blok(2.129,2.191,bus-.082,bus+1.014,3.794,3.862,staal,D);
      blok(1.979,2.341,bus+.797,bus+1.211,3.732,3.941,zwart,D);
      blok(1.963,2.355,bus+1.185,bus+1.222,3.722,3.981,zw,D);
      blok(2.014,2.306,bus+1.106,bus+1.166,3.944,3.967,donker,D);
      blok(2.018,2.301,bus+1.127,bus+1.168,3.966,3.982,staal,D);
      blok(2.259,2.287,bus+.868,bus+.895,3.941,3.955,kl('#a6a4a2'),D);
      // Cijfers los van de steen. Licht aan de zijkant werpt ook een
      // echte schaduw in plaats van een gedrukte achtergrond.
      const cijfers={
        2:[58,[[1,72],[3,83],[8,91],[18,98],[29,100],[40,99],[49,94],[55,85],[57,74],[55,63],[50,54],[10,12],[57,12],[57,0],[0,0],[0,12],[37,53],[42,61],[44,71],[41,80],[36,86],[27,88],[20,85],[15,80],[13,71]]],
        6:[60,[[58,76],[46,75],[41,84],[34,88],[25,88],[18,82],[13,70],[12,53],[22,62],[33,65],[44,63],[52,57],[58,46],[60,33],[58,19],[52,9],[42,2],[31,0],[20,2],[10,9],[4,21],[0,40],[1,65],[5,80],[12,92],[23,99],[34,100],[45,97],[54,90]],
          [[14,35],[16,23],[21,16],[31,12],[39,14],[45,20],[47,34],[45,44],[38,51],[30,53],[22,51],[16,45]]]
      };
      reliëf(F,'26',5.771,1.073,.024,.888,.697,.061,zw,donker,cijfers);
    },
    molster(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'metaal');
      const gr=kl('#818380'),ijzer=kl('#524d48'),antraciet=kl('#273039'),rand=kl('#c2c1bb');
      const x=d.a-.111,y=d.b+.111,m=(x+y)/2,w=d.w,n=d.nr;
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.08);
      // Voor de ingang een ondiepe luifel met twee gezette hoeksteunen.
      blok(x,y,2.243,2.286,-.083,.632,gr);
      blok(x-.024,y+.024,2.219,2.291,.602,.644,rand);
      for(const q of [x+.028,y-.028]){
        blok(q-.025,q+.025,2.25,2.585,.006,.052,gr,D);
        vlak(D,F,[[q-.025,2.263,.041],[q-.025,2.512,.041],[q-.025,2.267,.482],[q-.025,2.266,.581]],[-1,0,0],rand);
        vlak(D,F,[[q+.025,2.267,.482],[q+.025,2.512,.041],[q+.025,2.263,.041],[q+.025,2.266,.581]],[1,0,0],rand);
        blok(q-.025,q+.025,2.262,2.313,.041,.568,gr,D);
      }
      const kant=d.rechts?-1:1,sz=m+kant*.796;
      if(sz>.177&&sz<w-.177){
        blok(sz-.075,sz+.075,1.744,1.908,.016,.141,antraciet,D);
        blok(sz-.063,sz+.063,1.772,1.869,.142,.147,kl('#d8cca9'),D);
        if(n===6||n===8||n===10||n===20||n===21){
          const q=n===6?y+.284:sz;
          blok(q-.148,q+.148,.772,1.18,.002,.137,gr,D);
          blok(q-.121,q+.121,1.094,1.132,.135,.148,ijzer,D);
        }
      }
      // De loodslab ligt tussen de roodbruine en zandkleurige bouwlaag.
      blok(.003,w-.003,d.z-.052,d.z-.014,-.011,.052,ijzer);
      blok(.008,w-.008,.005,.051,-.017,.02,kl('#65534e'));
      const pijpen=d.rechts?[w-.124]:[.143];
      if([2,7,9,13,16,19,21].includes(n))pijpen.push(d.rechts?.089:w-.079);
      for(const q of pijpen){
        zuil(A,F,q,.071,.003,d.h,.04,.04,7,ijzer);
        for(let i=0;i<3;i++)zuil(D,F,q,.071,.232+2.142*i,.26+2.142*i,.049,.049,7,gr);
      }
    },
    molsterbrug(d){
      const F=stelselVan(d),M=bak(F,'glad',true),A=bak(F,'muur',true),D=bak(F,'glad');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.3);
      const gr=kl('#69675e'),staal=kl('#a3a099'),rood=kl('#89594a'),geel=kl('#b59672');
      const u=d.diep,z=d.vloer,w=d.b,verzonken=u>1;
      const voorkant=d.nr===6?.018:u;
      // Afzonderlijke garages onder één gemetselde borstwering.
      if(verzonken){
        blok(-.018,w+.018,2.369,2.49,-.02,voorkant+.041,kl('#bbada1'));
        blok(-.019,w+.019,2.49,z-.05,Math.max(-.196,voorkant-.195),voorkant,rood,A);
        blok(-.028,w+.028,z-.047,z+.008,voorkant-.249,voorkant+.047,gr);
        if(d.nr!==6){
          const l=d.nr%2===0?w-.149:.013;
          blok(l,l+.145,-.057,2.389,.019,voorkant-.02,geel,A);
          // Betonnen vloer onder de overbouw.
          blok(.038,w-.041,-.052,.009,-.028,voorkant+.011,kl('#837b72'),D);
        }else{
          blok(.02,w-.01,3.051,z-.06,-.101,.017,rood,A);
          blok(.524,w-.091,z-.074,4.729,-1.938,-1.857,kl('#343a42'),D);
        }
      } else {
        blok(-.021,w+.018,2.392,2.522,1.657,1.905,kl('#bbb3a8'));
        blok(-.008,w+.019,2.525,z-.044,1.635,1.821,rood,A);
        blok(-.022,w+.027,z-.044,z+.013,1.593,1.87,gr);
      }
      if([11,12,13,14,15,16,17,18,19,22,23].includes(d.nr)){
        const o=verzonken?voorkant-.08:1.757;
        blok(.04,w-.04,z+.121,z+.153,o-.018,o+.022,staal,D);
        for(const x of [.059,w-.059])blok(x-.014,x+.014,z,z+.146,o-.019,o+.019,staal,D);
      }
      if(d.nr===6||d.nr===7){
        const x=d.nr===6?w-.737:.687;
        blok(x-.354,x+.354,z+.035,z+.141,voorkant-.22,voorkant-.073,gr,D);
        for(let i=0;i<6;i++)bol(D,F,x-.269+i*.11,z+.164,voorkant-.127,.087,kl(i%2?'#b84563':'#577338'),5);
      }
    },
    // De achterwand, vloer, deurgeleiders en hefbruggen liggen echt achter het
    // geveloppervlak. Alleen zichtbare delen van een werkplaats, geen binnenlevel.
    graafmachine(d){
      const f=stelselVan(d),g=grond(f.x,f.y),k=kl(d.kleur||'#dbab51');
      const F=stelsel(f.x,f.y,...f.r,...f.n,g+(d.voet||.032));
      const m=machine(F,d.schaal||1);
      if(d.vorm==='597')vakwerkkraan(m,k);
      else if(d.vorm==='bak')graafbak(m,0,.92,0,k);
      else if(d.vorm==='knijper')sorteergrijper(m,k);
      else hydraulisch(m,d,k);
    },
    machineplein(d){
      const f=stelselVan(d),F=stelsel(f.x,f.y,...f.r,...f.n,grond(f.x,f.y));
      const {M,D,A,blok,omtrek}=machine(F);
      if(d.vorm==='berm'){
        const B=bak(F,'gras',true),beton=bak(F,'beton',true);
        // Het grastalud rond de minigraver heeft een horizontaal plateau.
        // Onregelmatige randen zakken tot onder het lokale maaiveld.
        const snede=(i,a,b,z)=>Array.from({length:25},(_,j)=>{
          const u=j*Math.PI/12,c=Math.cos(u),s=Math.sin(u);
          const x=a*Math.sign(c)*Math.pow(Math.abs(c),.602);
          const o=b*Math.sign(s)*Math.pow(Math.abs(s),.609);
          return [x,z+(i?Math.sin(7*u)*.022:grond(...F.kaart(x,o))-F.g),o];
        });
        const r=[snede(0,4.52,3.632,-.067),snede(1,3.96,3.19,.175),snede(2,2.396,1.773,.782),snede(3,2.125,1.41,.844)];
        const kleur=kl('#a2a795');
        for(let i=0;i<3;i++)for(let j=0;j<24;j++){
          const a=r[i][j],b=r[i][j+1],c=r[i+1][j+1],e=r[i+1][j];
          const n=[(a[0]+b[0])*.109,.909,(a[2]+b[2])*.179];
          vlak(B,F,[b,a,e,c],n,kleur,2.963);
          if(i===2)vlak(B,F,[c,e,[0,.852,0],[0,.852,0]],[0,1,0],kleur,3.4);
        }
        kist(beton,F,-1.658,1.658,.719,.949,-1.047,1.047,kl('#acaaa1'));
        omtrek(-1.653,1.653,-1.04,1.04);
        return;
      }
      const k=kl(d.gaas?'#807f78':'#22282f'),breed=d.l,h=d.h||1.354,n=Math.ceil(breed/2.39);
      const H=x=>grond(...F.kaart(x,0))-F.g;
      for(let j=0;j<=n;j++){
        const a=j*breed/n,b=(j+1)*breed/n,y=H(a);
        blok(a-.037,a+.037,y-.1,y+h+.031,-.037,.037,k,M);
        if(j===n)break;
        const Y=H(b),s=d.gaas?.028:.041;
        for(const z of [.124,h-.095])stang(F,'metaal',[a,y+z,0],[b,Y+z,0],s,k,true);
        if(d.gaas){
          for(let t=0;t<3;t++){
            const z=.236+t*.267;
            stang(F,'metaal',[a,y+z,0],[b,Y+z,0],.011,k);
          }
          // Het gaas staat met twee rijen diagonaal draadwerk tussen de palen.
          const per=18,dia=(b-a)/per;
          for(let l=0;l<per;l++){
            const x=a+l*dia,t=y+(Y-y)*l/per;
            for(const r of [-1,1]){
              const x1=Math.max(a,x-dia*2),x2=Math.min(b,x+dia*2);
              const z1=t+(r<0?h-.107:.145),z2=t+(r<0?.145:h-.107);
              vlak(A,F,[[x1-.006,z1,0],[x1+.006,z1,0],[x2+.006,z2,0],[x2-.006,z2,0]],[0,0,1],k);
            }
          }
        }else{
          const per=16;
          for(let l=1;l<per;l++){
            const x=a+(b-a)*l/per,t=y+(Y-y)*l/per;
            blok(x-.012,x+.012,t+.044,t+h,-.013,.013,k,D);
          }
        }
      }
      omtrek(0,breed,-.041,.041);
    },
    bedrijfshof(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'metaal');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.04);
      const met=kl('#394044'),donker=kl('#22232a'),al=kl('#a8acb1');
      if(d.vorm==='bloemen'){
        const b=d.b/2,hoog=.95;
        blok(-b,b,hoog-.176,hoog,.078,.31,donker);
        blok(-b-.015,b+.015,hoog-.045,hoog,.07,.32,met,D);
        for(const x of [-b*.69,b*.69])blok(x-.021,x+.021,hoog-.219,hoog-.109,-.013,.32,met,A);
        const B=bak(F,'heg'),klr=['#ecdec8','#d28377','#c8424a','#f7a963'];
        for(let i=0;i<11;i++){
          const x=(i-5)*b*.173,u=.172+.104*(i%2),z=hoog+.032+.043*Math.sin(i*2.83);
          bol(B,F,x,z,u,.097,kl(i%3?'#3f562d':'#586c33'),5,.72);
          bol(D,F,x+.017,z+.066,u+.041,.055,kl(klr[i%4]),5,.95);
          if(i%2===0)bol(D,F,x-.024,z-.027,u+.173,.041,kl(klr[(i+2)%4]),5,1.1);
        }
      }else if(d.vorm==='opslag'){
        // De scheidingswanden van de grondvakken zijn op de luchtfoto
        // zichtbaar. Hoogte en belading blijven benaderingen.
        const o=d.diepte,peil=grond(...F.kaart(0,o))-F.g,steen=kl('#a5a199'),klein=kl('#88877a');
        const muur=(x,X,u,U)=>{
          const n=Math.max(1,Math.round(Math.max(X-x,U-u)/1.53)),langs=X-x>U-u;
          for(let j=0;j<2;j++)for(let i=0;i<n;i++){
            const l=langs?x+(X-x)*i/n:x,r=langs?x+(X-x)*(i+1)/n:X;
            const y=langs?u:u+(U-u)*i/n,Y=langs?U:u+(U-u)*(i+1)/n,z=peil+j*.817;
            blok(l+.006,r-.006,z+(j ? .003 : -.224),z+.81,y+.005,Y-.005,(j+i)%3?steen:klein);
            if(j)for(const h of [.25,.75]){
              const s=l+(r-l)*h,v=y+(Y-y)*h;
              zuil(D,F,s,v,z+.808,z+.904,.153,.127,8,steen,{deksel:true});
            }
          }
        };
        muur(2.216,3.027,3.687,13.775);
        for(const y of [4.086,9.43,13.574])muur(-3.286,2.214,y-.376,y+.374);
        const schot=bak(F,'muurtje',true);
        for(const [y,k] of [[6.824,'#746555'],[11.324,'#9b8b72']]){
          for(let i=0;i<5;i++){
            const s=.876-i*.609,v=y+.285*Math.sin(i*2.39);
            bol(schot,F,s,peil+.289,v,1.31-.092*i,kl(k),7,.726);
          }
        }
        bots([F.kaart(-3.285,3.688),F.kaart(3.022,3.688),F.kaart(3.022,13.949),F.kaart(-3.285,13.949)]);
        for(let i=-2;i<=2;i++){
          const x=i*1.973;
          blok(x-.029,x+.029,peil-.144,peil+1.968,o-.028,o+.029,met);
        }
        for(const z of [.118,1.014,1.899])blok(-3.948,3.947,peil+z,peil+z+.029,o-.028,o+.026,met);
        for(let i=-35;i<=35;i++){
          const x=i*.112;
          blok(x-.005,x+.005,peil+.054,peil+1.921,o-.006,o+.009,met,D);
        }
        bots([F.kaart(-3.94,o-.02),F.kaart(3.94,o-.019),F.kaart(3.94,o+.018),F.kaart(-3.94,o+.024)]);
        const v=vakBord({beeld:'jbsinfra',grond:'#15191f',b:3.298,h:1.381,ppm:156});
        prent(F,[[-1.668,peil+.334,o+.042],[1.63,peil+.334,o+.042],[1.63,peil+1.715,o+.042],[-1.668,peil+1.715,o+.042]],[0,0,1],v,null,true);
      }else if(d.vorm==='verfvlag'){
        const o=d.diepte,b=.593,h=3.149,v=vakBord({beeld:'vehovlag',b,h,ppm:154});
        blok(-.219,.221,-.146,.089,o-.224,o+.219,donker);
        zuil(A,F,0,o,.06,.75,.029,.022,12,met,{deksel:true});
        const knopen=[[0,0],[.007,1.67],[.041,2.185],[.127,2.606],[.202,2.807],[.294,2.948],[.432,3.073],[.59,3.139]];
        for(let i=1;i<knopen.length;i++){
          const [x,z]=knopen[i-1],[X,Z]=knopen[i];
          stang(F,'metaal',[x,z+.481,o],[X,Z+.481,o],.025,met);
        }
        prent(F,[[0,.481,o+.006],[b,.481,o+.006],[b,.481+h,o+.006],[0,.481+h,o+.006]],[0,0,1],v);
        prent(F,[[b,.481,o-.006],[0,.481,o-.006],[0,.481+h,o-.006],[b,.481+h,o-.006]],[0,0,-1],v);
      }
    },
    werkruimte(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'muurtje',true);
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.08);
      const gr=kl('#5a6062'),al=kl('#9ca6a6'),rub=kl('#222629'),staal=kl('#353840'),wit=kl('#d9dacf'),
            rood=kl('#982f2a'),blauw=kl(d.kleur),lamp=kl('#ffffed'),schaduw=kl('#292c30');
      const b=d.b,h=d.h,z=d.opening,q=d.diep,r=d.spiegel?1:-1;
      // Basis blijft staan op de verre afstand en op de telefoon.
      blok(0,b,-.16,.025,-q,-.11,gr);
      blok(0,b,.005,h,-q-.05,-q,kl('#424549'),A);
      blok(0,b,h-.085,h,-q,-.16,schaduw);
      for(const x of [0,b]){
        const a=x===0?0:b-.075;
        blok(a,a+.075,0,h,-q,-.11,kl('#484d50'),A);
        blok(a-.019,a+.089,.02,h-.02,-.262,-.109,al);
        blok(a+.016,a+.056,.02,h-.083,-.301,-.222,staal,D);
        blok(a+.006,a+.067,.07,.45,-.11,-.084,rub,D);
      }
      for(let j=0;j<3;j++){
        const s=-.67-j*(q-1.6)/2;
        blok(.04,b-.04,h-.257,h-.069,s-.112,s+.031,kl('#202228'));
        for(const x of [.215*b,.785*b]){
          blok(x-.068,x+.074,h-.321,h-.266,s-.558,s+.286,al,D);
          blok(x-.056,x+.059,h-.338,h-.309,s-.547,s+.267,lamp);
        }
      }
      // Deur in opgetrokken stand, met een zwarte sluitrand en aparte lamellen.
      if(h-z>.082){
        blok(.044,b-.044,z,h-.024,-.216,-.139,blauw);
        blok(.043,b-.043,z-.025,z+.041,-.189,-.129,rub);
        for(let l=z+.072;l<h-.05;l+=.486){
          blok(.046,b-.046,l,l+.016,-.14,-.121,staal,D);
          blok(.047,b-.047,l+.016,l+.031,-.142,-.124,blauw,D);
        }
      }
      if(d.heftruck){
        heftruck(F,.834,-1.896,1.239,.876,.026);
        heftruck(F,2.02,-2.842,1.208,.859,.026,'#ba4626');
        heftruck(F,3.396,-3.734,1.54,.927,.026);
        for(let l=0;l<3;l++){
          const y=.126+l*.901;
          blok(.186,b-.166,y,y+.086,-q+.062,-q+.822,staal);
          for(let j=0;j<4;j++){
            const x=.385+.873*j;
            blok(x,x+.709,y+.087,y+.562,-q+.131,-q+.766,j%2===0?kl('#8d7256'):gr,D);
          }
        }
        for(const x of [.209,b-.216])blok(x-.077,x+.077,.04,2.938,-q+.657,-q+.786,rood);
        return;
      }
      // Lichtstrook langs de zijkant en een brug met twee draagarmen.
      const midden=b/2,plek=-q*.526;
      for(const s of [-1,1]){
        const x=midden+s*(b/2-.398);
        blok(x-.18,x+.18,.027,.115,plek-.256,plek+.256,staal);
        blok(x-.127,x+.127,.104,h-.438,plek-.13,plek+.13,d.hoog?gr:kl('#264576'));
        blok(x-.155,x+.148,.125,.47,plek-.161,plek+.158,schaduw,D);
        blok(x-.116,x+.116,h-.445,h-.365,plek-.152,plek+.159,al,D);
        for(const v of [-1,1]){
          const a=x-s*.651,u=plek+v*.78;
          stang(F,'metaal',[x,.206,plek],[a,.206,u],.102,kl('#c48a38'));
          zuil(D,F,a,u,.132,.284,.091,.092,8,rub,{deksel:true});
        }
      }
      // Achter de brug een gereedschapkast, werkbank en rek.
      const x=midden+r*(b/2-.644),e=midden-r*.54,k=d.hoog?kl('#45555a'):rood;
      blok(x-.411,x+.411,.104,.952,-q+.047,-q+.706,k);
      blok(x-.439,x+.439,.946,1.019,-q+.036,-q+.74,al);
      for(let i=0;i<5;i++){
        const f=.23+i*.15;
        blok(x-.364,x+.364,f,f+.029,-q+.702,-q+.732,staal,D);
        blok(x-.223,x+.223,f+.035,f+.068,-q+.703,-q+.738,al,D);
      }
      blok(e-.757,e+.757,.831,.922,-q+.043,-q+.656,kl('#806444'));
      for(const a of [-.694,.694])blok(e+a-.042,e+a+.042,.04,2.053,-q+.08,-q+.486,staal,D);
      blok(e-.717,e+.717,1.836,1.898,-q+.046,-q+.414,gr,D);
      for(let i=0;i<6;i++){
        const a=e-.634+i*.199;
        blok(a,a+.139,.925,.99+.064*((i+3)%4),-q+.19,-q+.424,[wit,blauw,staal,rood][i%4],D);
      }
      if(!d.hoog){
        const x=midden-r*(b/2-.496);
        for(let i=0;i<3;i++)zuil(D,F,x,-q+.991,.044+i*.204,.237+i*.204,.316,.319,14,rub,{deksel:true});
      }
    },
    bedrijfspaal(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad');
      const staal=kl('#b3b9c1'),wit=kl('#e4e6e9'),voet=kl('#282f39'),geel=kl('#e8b839');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,.94);
      blok(-.634,.634,-.203,.163,-.282,.255,staal);
      blok(-.562,.562,.15,.265,-.156,.128,voet);
      blok(-.551,.551,.257,3.519,-.139,.001,wit);
      for(const x of [-.566,.566]){
        blok(x-.019,x+.019,.128,3.546,-.151,.183,staal);
        blok(x-.022,x+.021,3.092,3.121,-.153,.184,voet,D);
      }
      blok(-.595,.595,3.519,3.554,-.177,.194,staal);
      const gevel=stelselVan({...d,s:0,schuin:0,afstand:0});
      for(const x of [3.011,8.739]){
        zuil(M,gevel,x,.561,-.027,.864,.079,.077,10,voet,{deksel:true});
        for(const z of [.154,.405,.656])zuil(D,gevel,x,.561,z,z+.104,.082,.079,10,geel);
      }
    },
    werkhof(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad');
      const gr=kl('#4b555e'),staal=kl('#777d7e'),donker=kl('#282f36'),rubber=kl('#222328'),licht=kl('#efe6c8');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.08);
      const h=d.h-1.024;
      // Horizontale ribben en overstek op de bestaande bovenzijde.
      blok(0,d.b,h,d.h,-.031,.15,donker);
      for(let j=0;j<6;j++){
        const z=h+j*1.024/6;
        blok(.002,d.b-.002,z+.024,z+.148,.144,.247,gr);
        blok(.002,d.b-.002,z+.135,z+.15,.23,.25,staal,D);
      }
      blok(.001,d.b-.001,d.h-.018,d.h+.01,-.058,.257,staal);
      for(let j=0;j<Math.ceil(d.b/4);j++){
        const a=Math.max(0,j*d.b/Math.ceil(d.b/4));
        blok(a,a+.032,h,d.h,.23,.264,gr,D);
      }
      const hp=['19A','19B','19C','19L'].includes(d.nr)?4.326:4.146;
      for(const [a,b] of d.poorten){
        blok(a-.073,b+.073,hp-.033,hp+.018,-.092,.106,staal);
        blok(a-.028,a+.034,.013,hp-.026,-.074,.039,staal);
        blok(b-.033,b+.028,.013,hp-.026,-.074,.039,staal);
        blok(a+.046,b-.046,.007,.084,-.198,-.141,rubber,D);
        blok(b-.383,b-.128,.195,.412,-.199,-.178,rubber,D);
        blok(b-.347,b-.161,.331,.358,-.179,-.173,staal,D);
        if(d.nr!=='19G'){
          for(const f of d.nr==='19K'?[.21,.827]:[.5]){
            const x=a+f*(b-a);
            blok(x-.068,x+.074,hp+.056,hp+.201,-.012,.158,gr,D);
            blok(x-.163,x+.161,hp+.108,hp+.239,.108,.27,staal,D);
            blok(x-.135,x+.133,hp+.129,hp+.208,.267,.277,licht,D);
          }
        }
      }
      for(const [a,b,rechts] of d.ramen){
        const x=rechts?b+.368:a-.366;
        blok(x-.127,x+.127,h-.587,h-.478,-.011,.169,staal,D);
        blok(x-.119,x+.119,h-.567,h-.502,.169,.177,licht,D);
        const y=rechts?a-.4:b+.4;
        blok(y-.07,y+.069,h-.797,h-.613,.004,.046,staal,D);
        bol(D,F,y,h-.746,.143,.093,kl('#cdcac4'),8);
        bol(D,F,y,h-.803,.19,.055,donker,7);
      }
      if(d.nr==='19H'){
        blok(4.959,5.133,3.376,3.65,.011,.115,kl('#ecebe1'),D);
        blok(4.966,5.124,3.331,3.376,.012,.109,kl('#ce5124'),D);
        blok(8.983,9.264,.919,1.316,-.015,.104,kl('#eeefe4'),D);
        for(const z of [1.028,1.198])bol(D,F,9.123,z,.116,.073,donker,8,.95);
      }
      // Twee stapels banden voor de werkplaats, net buiten de inrit.
      if(d.nr==='19B'){
        for(const [a,o,n] of [[6.666,.66,5],[7.378,.671,4],[7.047,1.281,4]]){
          for(let j=0;j<n;j++){
            const l=a+.023*Math.sin(j*4+a),z=j*.208,R=.308+.009*Math.sin(j+o);
            zuil(D,F,l,o,z,z+.034,R-.018,R,14,rubber);
            zuil(D,F,l,o,z+.034,z+.177,R,R,14,kl('#313234'));
            zuil(D,F,l,o,z+.177,z+.205,R,R-.039,14,rubber);
            if(j===n-1){
              zuil(D,F,l,o,z+.205,z+.206,R-.039,.171,14,rubber);
              zuil(D,F,l,o,z+.128,z+.129,.18,.18,14,kl('#17191c'),{deksel:true});
              for(let k=0;k<14;k++){
                const v=i=>[l+.171*Math.cos(i*Math.PI/7),z+.206,o-.171*Math.sin(i*Math.PI/7)];
                const p=v(k),q=v(k+1);
                vlak(D,F,[p,q,[q[0],z+.128,q[2]],[p[0],z+.128,p[2]]],[-Math.cos(k*Math.PI/7),0,Math.sin(k*Math.PI/7)],rubber);
              }
            }
          }
        }
      }
    },
    nieubalkon(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'etalageruit',true);
      const gr=kl('#7e807a'),wit=kl('#efebe1'),room=kl('#e4d7b6'),rood=kl('#924148'),roest=kl('#a2655c'),glas=kl('#95a1a1');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.14);
      const a=d.a,b=d.b,w=d.breedte;
      const L=d.links?0:b,R=d.links?a:w,z=2.867,u=.384;
      blok(L+.006,R-.006,5.348,d.h,-.083,.245,room);
      blok(a+.006,b-.006,5.342,d.h,-.081,.416,rood);
      blok(.005,w-.005,d.h,d.h+.039,-.085,.432,gr);
      for(const x of [(L+R)/2,(a+b)/2])blok(x-.006,x+.006,5.349,d.h-.006,.245,.417,kl('#6d6360'),D);
      // Balustrade op de verdiepingsvloer. De puien liggen in een nis.
      blok(a,b,z-.218,z-.013,-.774,u,wit);
      blok(a-.011,b+.012,z-.171,z,u-.013,u+.025,gr);
      blok(a,b,z-.029,z-.005,-.743,u-.019,kl('#8d8377'),D);
      const X=i=>a+.04+i*(b-a-.08)/3;
      for(let j=0;j<4;j++){
        const x=X(j);blok(x-.016,x+.016,z-.021,z+1.068,u-.078,u-.039,roest);
        if(j<3)vlak(G,F,[[x,z+.065,u-.055],[X(j+1),z+.065,u-.055],[X(j+1),z+.98,u-.055],[x,z+.98,u-.055]],[0,0,1],glas);
      }
      for(const h of [.052,.973])blok(a,b,z+h-.019,z+h+.023,u-.081,u-.027,roest);
      blok(a,b,z+1.049,z+1.087,u-.086,u-.022,wit);
      const x=d.links?a+.032:b-.032,hand=d.links?-1:1;
      vlak(G,F,[[x,z+.065,-.142],[x,z+.065,u-.054],[x,z+.988,u-.054],[x,z+.988,-.142]],[hand,0,0],glas);
      for(const h of [.052,.973,1.069])blok(x-.022,x+.021,z+h-.021,z+h+.021,-.164,u-.033,h>1?wit:roest);
      // Bloembakken en panelen waar de aangeleverde beelden ze tonen.
      if(d.planter){
        for(const kwart of d.planter){
          const x=a+(b-a)*kwart;
          blok(x-.327,x+.327,z+.849,z+1.013,u-.204,u+.103,kl('#63554c'),D);
          for(let j=0;j<6;j++){
            const l=x-.271+.107*j;
            bol(D,F,l,z+1.046,u-.049,.11,kl(j%2?'#536531':'#354d34'),5,.72);
            if(j%3!==0)bol(D,F,l,z+1.107,u-.061,.06,kl(j%2?'#b64561':'#cc8790'),5,.92);
          }
        }
      }
      if(d.scherm){
        const p=kl('#a89587');
        blok(a+.052,b-.049,z+.061,z+.958,u-.132,u-.112,p,D);
        for(let l=a+.071;l<b-.06;l+=.07)blok(l,l+.021,z+.074,z+.95,u-.112,u-.099,kl('#c2b5a8'),D);
      }
      if(d.bank){
        const p=kl('#494d50'),x=a+(b-a)*.53;
        blok(x-.627,x+.627,.381,.472,-.409,-.048,p,D);
        blok(x-.627,x+.627,.47,.85,-.468,-.414,p,D);
        for(const l of [x-.503,x+.503])for(const v of [-.358,-.094])blok(l-.025,l+.025,-.031,.382,v-.021,v+.024,p,D);
      }
      if(d.naamplaat){
        reliëf(F,'Nieukercke',4.263,2.526,.017,2.054,.387,.054,kl('#a24639'),kl('#6e2d27'),gotisch);
      }
    },
    nieuhal(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'winkelglas',true);
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.2);
      const rood=kl('#98464b'),wit=kl('#e8e5d9'),gr=kl('#747b7a'),zwart=kl('#293139');
      blok(-.027,d.b+.029,5.29,d.h,-.088,1.325,rood);
      blok(-.03,d.b+.032,d.h,d.h+.036,-.104,1.347,gr);
      blok(0,d.b,5.21,5.297,-.013,1.309,wit);
      for(let x=0;x<d.b;x+=1.75)blok(x-.006,x+.006,5.31,d.h,1.325,1.333,kl('#703036'),D);
      blok(0,d.b,4.474,5.232,-.029,.073,wit);
      for(let z=4.532;z<5.178;z+=.089)blok(0,d.b,z,z+.034,.074,.132,kl('#bab4a3'),D);
      for(const x of [3.219,5.595])blok(x-.132,x+.132,-.104,5.251,-.009,.193,zwart);
      blok(2.749,6.065,2.108,2.386,-.009,1.834,rood);
      blok(2.735,6.078,2.386,2.428,-.02,1.852,gr);
      blok(2.759,6.059,2.092,2.11,-.019,1.81,wit);
      // Donkere deur met smalle glasstrook en zijlichten.
      blok(3.932,4.883,.029,2.105,.014,.078,zwart);
      vlak(G,F,[[4.196,.663,.081],[4.368,.663,.081],[4.368,1.832,.081],[4.196,1.832,.081]],[0,0,1],kl('#293033'));
      for(const x of [3.911,4.909])blok(x-.035,x+.035,-.028,2.113,.024,.109,wit);
      blok(4.01,4.041,.883,1.221,.079,.153,gr,D);
      blok(3.11,3.319,1.471,1.693,.191,.208,wit,D);
      blok(5.496,5.674,1.457,1.711,.191,.209,gr,D);
      blok(3.288,5.561,-.081,.02,-.029,.349,gr);
    },
    erkerkap(d){
      // Kozijnen tegen het al aanwezige, geknikte dakvlak. Gemeten langs
      // het midden van de erker. Vaste delen delen de bestaande materialen.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'winkelglas',true),P=bak(F,'pan',true);
      const wit=kl('#ebece4'),w=kl('#dcded6'),licht=kl('#f1f0e9'),schaduw=kl('#abaeab'),glas=kl('#26313c');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.08),spiegel=d.links?1:-1;
      const klos=(a,b,...rest)=>spiegel>0?blok(a,b,...rest):blok(-b,-a,...rest);
      const L=-1.52,R=1.52;
      // Afdeklijst met zink, wit boeideel, overstek en consoles
      blok(L-.26,R+.26,5.291,5.347,-.97,.347,schaduw);
      blok(L-.237,R+.237,5.191,5.295,-.95,.329,wit);
      for(let j=0;j<6;j++){
        const s=L+.094+j*.573;
        blok(s-.034,s+.034,5.104,5.202,.021,.291,wit,D);
      }
      blok(L,R,3.588,5.194,-.148,.038,w);
      blok(L-.05,R+.05,3.554,3.635,-.45,.128,kl('#878788'));
      blok(L-.032,R+.032,3.654,3.701,-.137,.142,licht);
      for(const kant of [-1,1]){
        const x=kant*1.485;
        blok(x-.047,x+.047,3.623,5.198,-.96,.122,wit);
        for(let i=0;i<11;i++){
          const z=3.715+i*.137;
          blok(x-.052,x+.052,z,z+.012,-.95,.037,schaduw,D);
        }
      }
      // Onderste pannenrij en de vlakke loodslab onder het kozijn.
      vlak(P,F,[[L,2.911,.224],[R,2.911,.224],[R,3.567,.07],[L,3.567,.07]],[0,.228,.974],kl('#624e48'),1.19);
      blok(L,R,2.861,2.919,-.02,.244,kl('#656465'));
      for(let i=0;i<10;i++){
        const z=3.735+i*.136;
        klos(.108,.591,z,z+.014,.039,.045,schaduw,D);
      }
      for(const [a,b] of [[-1.42,.155],[.556,1.425]]){
        for(const x of [a,b])klos(x-.036,x+.036,3.699,5.176,.031,.113,licht);
        for(const z of [3.744,4.889])klos(a,b,z-.041,z+.041,.029,.114,wit);
        klos(a,b,4.936,5.154,.022,.224,wit);
        if(d.dicht){
          klos(a+.028,b-.028,3.762,3.866,.045,.089,glas,G);
          klos(a+.017,b-.017,3.855,4.979,.041,.129,kl('#dddeda'));
          klos(a+.011,b-.011,3.846,3.88,.113,.153,schaduw);
          for(let j=0;j<23;j++){
            const z=3.91+j*.046;
            klos(a+.03,b-.03,z,z+.006,.13,.134,kl('#bec1bc'),D);
          }
        }else{
          klos(a+.024,b-.024,3.778,4.863,.038,.071,glas,G);
          if(a<0)klos(-.679,-.586,3.741,4.923,.066,.136,wit);
          for(const s of a<0?[-1.056,-.216]:[.988])klos(s-.008,s+.008,3.766,4.875,.073,.08,wit,D);
          for(const z of [4.127,4.502])klos(a,b,z-.008,z+.008,.075,.082,wit,D);
        }
      }
    },
    weelentree(d){
      // De staanders van de loopgang op de assen van de drie witte
      // dwarsliggers. De kap zelf volgt het gemeten grondvlak.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),V=bak(F,'muurtje',true),G=bak(F,'etalageruit',true);
      const wit=kl('#edece6'),antraciet=kl('#424750'),goot=kl('#5c6166'),metaal=kl('#a5a9a8');
      const hart=13.346,links=10.893,rechts=15.799,begin=2.58,eind=11.46;
      const dak=x=>2.966-.151*Math.abs(x-hart),staanders=[11.283,15.389];
      const klos=(a,b,z,h,o,u,k,mat=M)=>kist(mat,F,a,b,z,h,o,u,k,1.31);
      // Aansluiting van het portaal, horizontale dagkant en witte borstwering.
      klos(10.799,15.882,2.218,2.597,-.019,2.644,wit);
      klos(7.467,18.831,2.427,3.588,.001,.278,wit,V);
      klos(7.412,18.853,3.587,3.643,.014,.317,metaal);
      for(const x of [10.991,15.668])klos(x-.129,x+.129,-.026,2.247,-.017,.327,wit,V);
      for(const x of staanders){
        klos(x-.064,x+.064,2.206,2.318,begin,eind,wit);
        for(const y of [3.445,7.435,11.233]){
          klos(x-.252,x+.252,-.112,2.335,y-.176,y+.176,wit,V);
          klos(x-.264,x+.264,2.168,2.312,y-.187,y+.187,wit);
          if(y>7)klos(x-.102,x+.11,1.442,1.513,y+.173,y+.194,kl('#3a3631'),D);
          bots([F.kaart(x-.25,y-.173),F.kaart(x+.25,y-.173),F.kaart(x+.25,y+.173),F.kaart(x-.25,y+.173)]);
        }
      }
      for(const [a,b] of [[links,hart],[hart,rechts]]){
        const z=dak(a),h=dak(b),nx=(z-h)/(b-a);
        const helling=(B,t,u,v,k)=>vlak(B,F,[[a,z+v,u],[b,h+v,u],[b,h+v,t],[a,z+v,t]],[nx,1,0],k);
        // Drie traveeën van gelaagd glas en de donkere glaslatten.
        helling(G,begin,eind,.004,kl('#9faeaf'));
        for(const y of [3.445,7.435,11.233]){
          const r=y+.214,l=y-.214;
          klos(a,b,2.213,2.302,l,r,wit);
          for(const [s,n] of [[r,1],[l,-1]]){
            const A=[a,2.302,s],B=[b,2.302,s],C=[b,h-.101,s],E=[a,z-.101,s];
            vlak(V,F,n>0?[A,B,C,E]:[B,A,E,C],[0,0,n],wit,1.29);
          }
          helling(M,l,r,-.101,wit);
        }
        for(const y of [begin,3.459,5.421,7.434,9.418,11.368]){
          helling(M,y-.056,y+.056,.081,antraciet);
          for(const s of [-1,1]){
            const u=y+s*.056;
            const A=[a,z-.101,u],B=[b,h-.101,u],C=[b,h+.081,u],E=[a,z+.081,u];
            vlak(M,F,s>0?[A,B,C,E]:[B,A,E,C],[0,0,s],antraciet);
          }
        }
      }
      klos(hart-.054,hart+.054,2.916,3.051,begin-.03,eind+.031,antraciet);
      for(const x of [links,rechts]){
        klos(x-.075,x+.075,2.432,2.608,begin-.055,eind+.046,goot);
        klos(x-.091,x+.091,2.574,2.627,begin-.075,eind+.07,antraciet);
      }
      // Plantenbakken en rieten stoelen, gezien vanaf het voetpad.
      for(const x of [7.239,17.716]){
        const y=x<9?4.636:4.128;
        klos(x-.62,x+.62,.056,.442,y-.281,y+.282,antraciet,D);
        klos(x-.632,x+.632,.412,.478,y-.292,y+.29,goot,D);
        klos(x-.601,x+.601,.473,.487,y-.254,y+.255,kl('#4e382b'),D);
        for(let i=0;i<11;i++){
          const a=x-.49+i*.098,u=y+.145*Math.sin(2.4*i),t=.624+.07*Math.sin(1.38*i);
          bol(D,F,a,t-.085,u,.145,kl(i%2?'#536120':'#477331'),6,.81);
          bol(D,F,a,t,u,.078,kl(['#cd3135','#ad1d2c','#d44d4f'][i%3]),6,.81);
        }
      }
      for(const x of [3.519,5.643,7.76,9.588,17.723,20.034]){
        const o=x<11?1.595:2.912,m=kl('#b7976a');
        zuil(D,F,x,o,.701,.758,.408,.411,14,kl('#8c836c'),{deksel:true});
        zuil(D,F,x,o,.051,.701,.044,.044,8,goot);
        zuil(D,F,x,o,.006,.058,.282,.271,10,goot,{deksel:true});
        for(let i of [-1,1]){
          const v=x+i*.662;
          zuil(D,F,v,o,.43,.469,.246,.246,10,m,{deksel:true});
          for(let a of [-1,1])for(let b of [-1,1])
            stang(F,'glad',[v+a*.193,.006,o+b*.192],[v+a*.154,.433,o+b*.154],.015,m);
          for(let j=0;j<7;j++){
            const l=j*Math.PI/7,r=l+Math.PI/7;
            const p=(a,h)=>[v+i*.232*Math.sin(a),h,o+.242*Math.cos(a)];
            const h=a=>.722+.194*Math.sin(a);
            stang(F,'glad',p(l,h(l)),p(r,h(r)),.017,m);
            if(j%2===0)stang(F,'glad',p(l,.461),p(l,h(l)),.014,m);
            if(j===6)stang(F,'glad',p(r,.461),p(r,h(r)),.014,m);
            if(j>0&&j<6)vlak(D,F,[p(l,.553),p(r,.553),p(r,h(r)-.028),p(l,h(l)-.028)],
              [i*Math.sin(l+.224),0,Math.cos(l+.224)],kl('#8d795c'));
          }
        }
      }
      for(let x of [17.71,20.05]){
        zuil(D,F,x,2.911,.688,2.683,.026,.026,8,metaal);
        zuil(D,F,x,2.911,1.366,2.631,.202,.055,12,kl('#294b83'));
        zuil(D,F,x,2.911,1.651,1.723,.173,.172,12,kl('#233b63'));
      }
    },
    weelbalkon(d){
      // Transparant hek op het bestaande balkonprofiel. Geen losse
      // materiaalinstanties per woning.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'etalageruit',true);
      const z=d.z,h=z+1.128,w=d.b,u=d.uit;
      const wit=kl('#e3ded2'),metaal=kl('#85888c'),glas=kl('#9fa9ae');
      kist(M,F,0,w,z-.32,z,-.052,u,wit);
      kist(M,F,0,w,z-.048,z+.015,u-.034,u+.012,kl('#c3c0ba'));
      kist(D,F,.039,w-.039,z+.008,z+.027,.02,u-.05,kl('#928b81'));
      for(let x of [.073,w-.073]){
        vlak(G,F,[[x,z+.109,.051],[x,z+.109,u-.066],[x,h,u-.066],[x,h,.051]],
          [x<w*.5?-1:1,0,0],glas);
        for(let y of [z+.11,h])stang(F,'metaal',[x,y,.021],[x,y,u-.054],.023,metaal,true);
        kist(M,F,x-.016,x+.016,z+.014,h+.009,.05,.077,metaal);
      }
      const n=Math.max(2,Math.round((w-.11)/1.31));
      const X=i=>.073+i*(w-.146)/n;
      for(let i=0;i<=n;i++){
        const x=X(i);
        kist(M,F,x-.019,x+.019,z-.037,h+.019,u-.084,u-.049,metaal);
        if(i<n)vlak(G,F,[[x,z+.105,u-.061],[X(i+1),z+.105,u-.061],[X(i+1),h,u-.061],[x,h,u-.061]],[0,0,1],glas);
        if(i===n||i%3!==0||d.leeg)continue;
        const v=x+.376;
        kist(D,F,v-.298,v+.298,h-.273,h-.093,u-.194,u+.096,kl('#766d61'));
        for(let j=0;j<5;j++){
          const a=v-.221+j*.114;
          bol(D,F,a,h-.067,u-.086,.125,kl(j%2?'#586e37':'#436533'),5,.72);
          bol(D,F,a,h+.012,u-.094,.081,kl(j%2?'#ac4765':'#e889a7'),5,.77);
        }
      }
      for(const y of [z+.109,h])kist(M,F,.048,w-.048,y-.019,y+.018,u-.088,u-.042,metaal);
      if(!d.leeg){
        const x=w-.604;
        zuil(D,F,x,.562,z+.026,z+.295,.109,.16,8,kl('#635750'),{deksel:true});
        bol(D,F,x,z+.474,.555,.267,kl('#50713c'),6,1.278);
      }
    },
    strepenkap(d){
      const F=stelselVan(d),M=bak(F,'glad',true),P=bak(F,'glad');
      const room=kl('#ebe6dc'),grijs=kl('#9b9d9a'),lijst=kl('#678581');
      const w=d.b,t=d.z,h=d.h,n=2*Math.round(w/.251)+1,q=.81;
      kist(M,F,-.069,w+.069,t-.012,t+.082,-.009,.12,lijst);
      const p=(j,r)=>[j*w/n,t-h*r,.109+r*q];
      for(let i=0;i<n;i++){
        const k=i%2?grijs:room;
        vlak(M,F,[p(i,1),p(i+1,1),p(i+1,0),p(i,0)],[0,q/h,1],k);
        vlak(M,F,[p(i,0),p(i+1,0),p(i+1,1),p(i,1)],[0,-q/h,-1],k);
        kist(P,F,i*w/n,(i+1)*w/n,t-h-.063,t-h,q+.086,q+.117,k);
      }
      for(let s of [0,w]){
        stang(F,'metaal',[s,t-h-.271,.087],[s,t-h,q+.107],.019,grijs);
        stang(F,'metaal',[s,t,.107],[s,t-h,q+.107],.015,room);
      }
    },
    balans(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad');
      const hout=kl('#a98b6f'),r=kl('#edeae3'),inkt=kl('#232737'),rood=kl('#b42938'),rand=kl('#b7b4ab');
      // De figuur boven de luifel draagt een gebogen profiel met drie
      // rode lussen. Geometrie in dezelfde bak als het kozijnwerk.
      reliëf(F,'Balans',4.805,1.902,.022,1.319,.276,.051,inkt,kl('#171926'));
      const x=5.366;
      bol(M,F,x,3.535,.114,.127,inkt,9,1.12);
      for(const s of [-1,1]){
        stang(F,'glad',[x+s*.096,3.376,.134],[x+s*.261,3.018,.159],.047,inkt,true);
        stang(F,'glad',[x+s*.015,2.947,.064],[x+s*.018,2.512,.086],.047,inkt,true);
      }
      const buig=u=>2.991-u*u*.159;
      for(let j=0;j<14;j++){
        const a=-.988+1.976*j/14,b=a+1.976/14;
        stang(F,'metaal',[x+a,buig(a),.164],[x+b,buig(b),.164],.029,rand,true);
      }
      for(const a of [-.365,0,.365]){
        const v=buig(a);
        for(let j=0;j<12;j++){
          const p=i=>{const t=i*Math.PI/6;return [x+a+.125*Math.cos(t)+.051*Math.sin(t),v+.134*Math.sin(t),.168+.093*Math.cos(t)]};
          stang(F,'glad',p(j),p(j+1),.033,rood,true);
        }
      }
      // Luifel met overstek en evenwijdige planken aan de onderzijde.
      kist(M,F,4.114,9.643,2.172,2.516,.002,1.224,r);
      kist(M,F,4.092,9.667,2.488,2.545,-.018,1.261,rand);
      for(const i of [4.966,8.169])zuil(D,F,i,.777,2.146,2.177,.095,.095,9,kl('#5d5652'),{bodem:true});
      kist(M,F,6.355,9.133,.008,.024,.026,1.414,kl('#272325'));
      kist(D,F,7.757,8.162,2.004,2.152,.044,.162,kl('#292625'));
      // Spalier langs de hoge gevel en langs de plant rechts.
      for(let j=0;j<=27;j++){
        const a=12.235+j*.198;
        kist(D,F,a-.017,a+.017,2.382,3.622,.117,.153,hout);
        if(j>=23&&j%2)kist(D,F,a-.017,a+.017,.18,2.383,.116,.153,hout);
      }
      for(let j=0;j<=6;j++){
        let y=2.41+j*.197;kist(D,F,12.213,17.598,y-.015,y+.015,.075,.117,hout);
      }
      for(let j=0;j<11;j++){
        let y=.249+j*.214;kist(D,F,16.765,17.608,y-.015,y+.015,.076,.114,hout);
      }
      kist(D,F,16.794,17.74,.01,.139,.032,.499,kl('#817b74'));
      kist(D,F,16.829,17.699,.129,.15,.062,.46,kl('#524138'));
      // Kast met bolle bovenkant, in het metselwerk rechts van de deur.
      const groen=kl('#1b7147'),a=13.071;
      kist(D,F,a-.248,a+.248,1.089,1.497,.004,.344,groen);
      for(let i=0;i<8;i++){
        let t=i*Math.PI/16,u=(i+1)*Math.PI/16;
        kist(D,F,a-.249,a+.249,1.496+.176*Math.sin(t),1.498+.176*Math.sin(u),.012,.154+.19*Math.cos(t),groen);
      }
      kist(D,F,a-.143,a+.133,1.026,1.091,.002,.212,groen);
      kist(D,F,a+.455,a+.782,1.377,1.447,.008,.051,kl('#747b74'));
    },
    clubtop(d){
      const F=stelselVan(d),M=bak(F,'glad',true),wit=kl('#e4e6df'),rand=kl('#1b2526'),groen=kl('#263636');
      // De zwarte paaltjes op het voorplein, vanaf 39C geprojecteerd
      // op de bestrating. Het pad ernaast blijft open.
      for(const [x,y,h,r] of [[313.47,1455.07,.91,.061],[314.50,1453.48,.96,.092],
          [314.61,1460.01,.92,.063],[315.45,1462.76,.88,.059],[315.95,1464.34,.87,.054]]){
        const T=stelsel(x,y,1,0,0,-1,grond(x,y)),Z=bak(T,'glad',true);
        zuil(Z,T,0,0,-.045,h,r,r,10,kl('#323031'),{deksel:true});
        zuil(Z,T,0,0,h-.081,h-.063,r+.003,r+.003,10,kl('#9c978c'));
        if(r>.08)zuil(Z,T,0,0,h-.212,h-.176,r+.003,r+.003,10,kl('#a0302a'));
        bots([T.kaart(-r,-r),T.kaart(r,-r),T.kaart(r,r),T.kaart(-r,r)]);
      }
      const w=d.b/2;
      for(const [a,b,z,h] of [[-.168,w,2.742,3.252],[w,d.b+.168,3.252,2.742]]){
        vlak(M,F,[[a,2.588,.044],[b,2.588,.044],[b,h,.044],[a,z,.044]],[0,0,1],groen);
        for(const [x,y,k] of [[-.146,-.107,rand],[-.107,.018,wit],[.018,.075,rand]])
          vlak(M,F,[[a,z+x,.232],[b,h+x,.232],[b,h+y,.232],[a,z+y,.232]],[0,0,1],k);
        vlak(M,F,[[a,z+.075,.232],[b,h+.075,.232],[b,h+.075,-.345],[a,z+.075,-.345]],[(z-h)/(b-a),1,0],rand);
        vlak(M,F,[[a,z-.146,-.033],[b,h-.146,-.033],[b,h-.146,.232],[a,z-.146,.232]],[(h-z)/(b-a),-1,0],groen);
      }
    },
    profielen(d){
      // Alle maten in het coördinatenstelsel van één opgemeten muur.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad');
      for(const [a,b,z,h,o,u,k] of d.stukken){
        kist(Math.max(b-a,h-z)>2.35?M:D,F,a,b,z,h,o,u,kl(k));
      }
    },
    schoolvlag(d){
      // Doek aan een bestaande mast, zonder extra mast of botsingsvlak.
      const a=d.draai*Math.PI/180,u=Math.cos(a),e=Math.sin(a),[x,y]=d.voet;
      const F=stelsel(x,y,u,e,e,-u,grond(x,y)),v=vakBord(d),E=Math.max(.07,d.uit||.07);
      const golf=t=>Math.sin(t*7.9)*.059*t,rand=t=>[E+t*d.b,d.z-.035*t,golf(t)];
      stang(F,'metaal',[0,d.z+d.h+.03,0],[d.b+E+.04,d.z+d.h,golf(1)],.014,kl('#eeeeed'),true);
      for(let j=0;j<8;j++){
        const a=j/8,b=(j+1)/8,A=rand(a),B=rand(b),C=[B[0],B[1]+d.h,B[2]],T=[A[0],A[1]+d.h,A[2]],n=[A[2]-B[2],0,B[0]-A[0]];
        prent(F,[A,B,C,T],n,v,[a,b],true);
        prent(F,[B,A,T,C],n.map(x=>-x),v,[1-b,1-a],true);
      }
    },
    etalage(d){
      const F=stelselVan(d),{N,b,z,h,a}=nis(F,d);
      const m=kl('#4b382e'),p=kl('#c4b397'),r=kl('#f1ead6'),ink=kl('#282829');
      const bont=['#504b64','#b34d4d','#8fa080','#eddfc7','#648086','#415768','#bf7c40','#a65a7c'];
      const zacht=['#453830','#b79980','#a69378','#726a5c','#daceb5','#667059','#705d4b'];
      if(d.type==='eten'){
        for(const x of d.lamp)lampion(F,x,h,-.434);
        for(let x of d.tafel){
          const y=z+.18;
          for(let e of [-.365,.365]){
            kist(N,F,x+e-.029,x+e+.029,z,y+.253,-1.017,-.492,m);
            kist(N,F,x+e-.033,x+e+.033,y+.159,y+.229,-.974,-.508,kl('#753e39'));
          }
          zuil(N,F,x,-.775,z,y-.018,.065,.044,8,m);
          zuil(N,F,x,-.775,y-.018,y+.022,.393,.394,16,p,{deksel:true});
          for(const e of [-.212,.212]){
            zuil(N,F,x+e,-.775,y+.022,y+.044,.082,.093,10,r,{deksel:true});
            zuil(N,F,x+e,-.953,y+.023,y+.101,.031,.04,7,r,{deksel:true});
          }
          zuil(N,F,x,-.705,y+.022,y+.201,.045,.028,8,kl('#a74532'));
          bol(N,F,x,y+.226,-.706,.065,kl('#bd8481'),5,.7);
        }
        kist(N,F,.012,b-.012,z,z+.185,-.103,-.026,kl('#918677'));
        for(let x of [.124,b-.138]){
          kist(N,F,x-.094,x+.094,z,h,-.258,-.156,kl('#cab895'));
          for(let i=0;i<4;i++)kist(N,F,x-.07+i*.042,x-.051+i*.042,z,h,-.16,-.134,p);
        }
      } else if(d.type==='mode'||d.type==='paspop'){
        const pal=d.type==='mode'?bont:zacht;
        kledingrek(F,.145,b-.145,z,-a+.36,h-.466,pal);
        kist(N,F,.044,b-.061,z,z+.119,-.961,-.12,kl('#c6bdb0'));
        for(const [x,k,l,i,j] of d.pop||[])pop(F,x,z+.126,-.521,.996+i*.044,k,l,i,j);
        const x=d.tafel;
        if(x){
          kist(N,F,x-.23,x+.24,z+.123,z+.611,-.629,-.317,kl('#d9d3c8'));
          for(let i=0;i<4;i++)kist(N,F,x-.176,x+.176,z+.611+i*.056,z+.662+i*.056,-.59,-.34,kl(pal[i+2]));
          zuil(N,F,x,-.5,z+.835,z+1.049,.057,.073,7,kl('#948568'));
          for(let i=-1;i<2;i++){
            stang(F,'glad',[x,z+1.045,-.5],[x+.123*i,z+1.312-.047*Math.abs(i),-.51],.012,kl('#657c45'));
            bol(N,F,x+.123*i,z+1.312-.047*Math.abs(i),-.51,.092,kl(i===1?'#e1dd67':'#e6b448'),6);
          }
        }
      } else if(d.type==='bloemen'){
        const achter=kl('#665d51'),groen=kl('#3a5b35');
        kist(N,F,.023,b-.023,z+.114,z+.184,-1.259,-.113,achter);
        const n=Math.max(2,Math.floor(b/.559));
        for(let i=0;i<n;i++){
          const x=b*(i+.48)/n,o=-.39-.234*(i%3),y=z+.191+.167*(i%2),r=.091+i%3*.021;
          const pot=kl(['#b59981','#c7c1af','#a49a85','#6a4f40'][i%4]);
          zuil(N,F,x,o,z+.179,y+.164,r*.736,r,9,pot,{deksel:true});
          zuil(N,F,x,o,y+.141,y+.18,r+.014,r+.012,9,pot);
          for(let j=0;j<6;j++){
            const a=j*2.39+i,l=.142+.205*(j%3),q=x+Math.sin(a)*.123,v=o+.145*Math.cos(a);
            stang(F,'glad',[x,y+.155,o],[q,y+.19+l,v],.009,groen);
            const c=kl(j%2?'#435b37':'#385335');
            bol(N,F,q,y+.146+l,v,.068,c,5,1.24);
            if((i+j)%3===0)bol(N,F,q,y+.251+l,v,.043,kl(i%2?'#e1ddc2':'#c48177'),5);
          }
        }
        if(d.gordijn){
          const onder=h-d.gordijn;
          kist(N,F,.036,b-.03,onder,h-.03,-.171,-.144,kl('#c1c3ba'));
          kist(N,F,.027,b-.023,onder-.019,onder+.016,-.182,-.104,kl('#9d9c96'));
        }
      } else if(d.type==='gereedschap'){
        const hout=kl('#9c7d52'),v=kl('#c2b9ae'),k=kl('#313039'),g=kl('#d6a53c');
        kist(N,F,.054,b-.069,z+.125,h-.148,-1.47,-1.424,k);
        for(let x=.137;x<b-.046;x+=1.163)kist(N,F,x,x+.055,z+.094,h-.288,-1.449,-.793,v);
        const pal=['#8b4843','#dbc37c','#4f6455','#b77236','#45718e','#b9ac8e','#cc6747'];
        for(let j=0;j<4;j++){
          const t=z+.134+.415*j;
          kist(N,F,.107,b-.104,t,t+.044,-1.425,-.772,hout);
          kist(N,F,.107,b-.104,t-.018,t+.057,-.778,-.761,g);
          for(let i=0;i<Math.floor((b-.246)/.25);i++){
            const x=.243+i*.25,y=t+.182+.048*((i+j)%4);
            kist(N,F,x-.108,x+.106,t+.044,y,-1.199,-.866,kl(pal[(i+2*j)%7]));
            kist(N,F,x-.083,x+.086,y-.065,y-.024,-.868,-.86,i%3?v:k);
          }
        }
        for(let i=0;i<4;i++){
          const x=.268+.133*i,a=1.156+i*.241;
          stang(F,'glad',[x,z,-.483],[x+.34,z+a,-.565],.034,hout);
          kist(N,F,x+.172,x+.517,z+a-.044,z+a+.077,-.63,-.52,i%2?g:k);
        }
      } else if(d.type==='advies'){
        const achter=kl('#b3aa96'),lat=kl('#564d42');
        for(let x=.063;x<b-.042;x+=.083){
          vlak(N,F,[[x-.026,z,-.434],[x+.026,z,-.388],[x+.026,h,-.388],[x-.026,h,-.434]],[-.66,0,.75],achter);
        }
        kist(N,F,.025,b-.025,z+.461,z+.693,-.005,.014,kl(d.folder?'#b8c2ba':'#ab4932'));
        if(d.folder){
          const x=b*.5;
          for(let l of [-1,1])stang(F,'metaal',[x+l*.27,z+.787,-.208],[x+l*.27,h,-.208],.005,lat);
          for(let i=0;i<3;i++){
            const t=z+.826+.361*i;
            kist(N,F,x-.269,x+.269,t,t+.334,-.233,-.193,kl('#dfdbce'));
            for(let j of [-1,1]){
              const u=x+.123*j;
              kist(N,F,u-.107,u+.107,t+.109,t+.301,-.195,-.183,kl(i===1?'#8a9cac':'#9eacb4'));
              kist(N,F,u-.107,u+.107,t+.109,t+.174,-.183,-.179,kl('#73835e'));
              kist(N,F,u-.062,u+.062,t+.143,t+.208,-.179,-.175,kl(j===1?'#ad7258':'#ddcebc'));
              kist(N,F,u-.083,u+.083,t+.209,t+.231,-.18,-.171,lat);
              for(let k=0;k<2;k++)kist(N,F,u-.101,u+.082,t+.047+k*.031,t+.06+k*.031,-.194,-.181,kl('#657683'));
            }
          }
        }else{
          for(let i=0;i<2;i++){
            const x=b*(.306+i*.402);
            kist(N,F,x-.13,x+.13,z+1.052,z+1.454,-.16,-.138,kl(i?'#eef0db':'#cc5142'));
            for(let j=0;j<4;j++)kist(N,F,x-.094,x+.074,z+1.13+j*.052,z+1.148+j*.052,-.138,-.123,kl(i?'#4a696e':'#f9eed1'));
          }
        }
      } else if(d.type==='junior'){
        kledingrek(F,.18,b-.18,z+.056,-1.177,h-.717,bont);
        const licht=d.kant?'#67a6b0':'#e0d1b3';
        kist(N,F,.03,b-.037,z,z+.104,-1.012,-.149,kl('#ad9b7c'));
        pop(F,b*.337,z+.114,-.426,.691,licht,'#ebefe3',1,false);
        pop(F,b*.759,z+.114,-.653,.844,d.kant?'#ad384c':'#d7c299','#3d5669',0,true);
        const x=d.kant?b-.252:.202;
        for(let i=0;i<3;i++){
          let t=z+.125+i*.23;
          kist(N,F,x-.128,x+.128,t,t+.228,-.367,-.106,kl(i%2?'#b19369':'#b7a283'));
          kist(N,F,x-.069,x+.069,t+.091,t+.132,-.109,-.103,kl('#e4dfc9'));
        }
      } else if(d.type==='pien'){
        kist(N,F,.041,b-.044,z+.013,z+.49,-1.031,-.061,kl('#1f1d21'));
        kist(N,F,.041,b-.044,z+.49,z+.531,-1.031,-.079,kl('#958370'));
        kledingrek(F,.142,b-.131,z+.252,-1.263,h-.184,d.j?zacht:bont);
        if(d.j!==0){
          pop(F,b*.625,z+.527,-.583,1.076,d.j===1?'#b75f43':'#877597','#d6ae88',1,true);
          pop(F,b*.17,z+.527,-.477,.943,d.j===1?'#dfbd8d':'#ced0ca','#b24b44',0,false);
        }else{
          stang(F,'metaal',[.106,h-.29,-.422],[b-.115,h-.29,-.422],.026,r);
          for(let i=0;i<5;i++){
            const l=.32+i*.317;
            for(let j of [-1,1])stang(F,'glad',[l,h-.291,-.411],[l+j*.129,h-.475,-.426],.014,p);
            kist(N,F,l-.137,l+.125,z+.71,h-.475,-.526,-.401,kl(['#2c6190','#486783','#947065','#d1bba4','#c98672'][i]));
          }
        }
      } else if(d.type==='pizza'){
        // De ruit is onderaan gezandstraald, het bovendeel blijft transparant.
        kist(N,F,.027,b-.025,z+.016,z+.924,-.012,.003,kl('#9b9990'));
        kist(N,F,.053,b-.056,z+1.023,z+1.089,-1.417,-1.173,m);
        const x=b*.54,c=kl('#d8b284');
        kist(N,F,x-.44,x+.44,z+.341,z+.398,-1.268,-.421,c);
        kist(N,F,x-.072,x+.072,z,z+.35,-.856,-.71,m);
        for(let u of [.199,b-.196])kist(N,F,u-.07,u+.07,z,z+.72,-1.126,-.583,kl('#854230'));
        stang(F,'metaal',[x,h,-.679],[x,h-.306,-.679],.009,ink);
        zuil(N,F,x,-.679,h-.46,h-.305,.188,.041,12,kl('#6b4531'));
        bol(N,F,x,h-.439,-.679,.081,kl('#f1d4ae'),8);
      } else if(d.type==='remise'){
        const Kz=kl('#273039'),grijs=kl('#5d6267'),staal=kl('#98a1a7'),geel=kl('#e3d792');
        const blok=(x,X,y,Y,o,O,k)=>kist(N,F,x,X,y,Y,o,O,k);
        // Aluminium geleiders langs de twee segmentdeuren.
        for(const x of [.03,b-.03]){
          blok(x-.068,x+.068,z,h,.008,.137,Kz);
          blok(x-.055,x+.055,z,h,-.229,-.018,grijs);
        }
        for(const y of d.regels){
          blok(.038,b-.038,y-.041,y+.038,-.012,.059,Kz);
          blok(.046,b-.046,y+.039,y+.055,-.01,.073,grijs);
        }
        blok(.04,b-.04,z,z+.185,-.135,.069,Kz);
        for(let j=0;j<4;j++){
          const o=-1.071-j*1.52;
          for(let x of [.102,b-.166])blok(x,x+.048,z,h-.271,o-.021,o+.021,grijs);
          blok(.035,b-.035,h-.141,h-.094,o,o+.096,kl('#aba797'));
        }
        if(!d.wagen){
          // De linker deur staat gedeeltelijk op de foto. Alleen rekken en
          // een werkbank invullen, de bezetting van deze plek is onbekend.
          for(const [x,X] of [[.125,.66],[b-.729,b-.138]]){
            for(let j=0;j<5;j++){
              const y=z+.154+j*.424;
              blok(x,X,y,y+.056,-5.7,-1.827,grijs);
              for(let i=0;i<5;i++){
                const o=-2.095-i*.719;
                blok(x+.026,X-.019,y+.059,y+.272+((i+j)%3)*.06,o-.44,o,[Kz,kl('#775949'),kl('#39475d')][(i+j)%3]);
              }
            }
          }
          blok(.975,b-.822,.869,.944,-4.825,-4.074,kl('#786551'));
          for(let x of [1.046,b-.958])blok(x,x+.06,z,.875,-4.267,-4.18,grijs);
        }else{
          // Op de eigen opname staat één wagen, met de neus voor de tweede
          // glasdeur. Alleen het zichtbare aanzicht krijgt specifieke details.
          const c=b*.5-.08,k=kl('#131820'),r=kl('#ba2320'),scherm=kl('#1b2c33'),licht=kl('#bfc3c5');
          const doos=(x,X,y,Y,o,O,k)=>blok(x+c,X+c,y,Y,o-.58,O-.58,k);
          const neus=(x,y,o)=>[c+x,y,o-.58];
          const plaat=(a,B,C,D,l)=>{
            const u=B.map((e,i)=>e-a[i]),v=D.map((e,i)=>e-a[i]);
            const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
            vlak(N,F,[a,B,C,D],n,l);
          };
          // Zijschotten van de opbouw, roldeuren en aluminium ladder.
          doos(-1.207,1.207,.887,2.788,-5.779,-3.308,r);
          doos(-1.165,1.165,2.792,2.875,-5.782,-3.324,staal);
          doos(-.864,.864,.356,1.164,-5.617,-1.739,k);
          doos(-1.136,1.136,.782,1.811,-3.252,-1.663,r);
          // De voorruit en de afgeronde hoeken van de cabine hellen naar achteren.
          const mantel=(y1,y2,o1,o2,b1,b2,l)=>{
            const rand=(y,o,w)=>[neus(-w,y,-3.254),neus(-w,y,o-.127),neus(-w+.043,y,o-.039),
              neus(-w+.148,y,o),neus(w-.148,y,o),neus(w-.043,y,o-.039),neus(w,y,o-.127),neus(w,y,-3.254)];
            const q=rand(y1,o1,b1),s=rand(y2,o2,b2);
            for(let j=0;j<7;j++)plaat(q[j],q[j+1],s[j+1],s[j],l);
          };
          mantel(.437,.635,-1.44,-1.375,1.152,1.223,kl('#55595a'));
          mantel(.635,1.193,-1.375,-1.371,1.223,1.213,r);
          mantel(1.195,1.702,-1.376,-1.433,1.214,1.213,r);
          mantel(1.7,1.846,-1.433,-1.472,1.204,1.196,k);
          mantel(1.846,2.574,-1.472,-1.616,1.196,1.12,scherm);
          mantel(2.574,2.671,-1.616,-1.643,1.12,1.134,k);
          mantel(2.67,2.728,-1.64,-1.661,1.137,1.111,r);
          mantel(2.729,2.771,-1.662,-1.769,1.111,1.041,r);
          doos(-1.023,1.023,2.722,2.776,-3.247,-1.764,r);
          // Onderste glaslijst, donkere reflectie aan de bovenzijde en twee ruitenwissers.
          plaat(neus(-1.056,1.883,-1.465),neus(1.056,1.883,-1.465),
            neus(.962,2.483,-1.585),neus(-.962,2.483,-1.585),kl('#30424d'));
          doos(-1.048,1.048,2.534,2.572,-1.637,-1.581,k);
          const v=vakBord({beeld:'brandfront',b:2.144,h:.467,ppm:202});
          prent(F,[neus(-1.066,1.206,-1.366),neus(1.066,1.206,-1.366),neus(1.066,1.667,-1.418),neus(-1.066,1.667,-1.418)],[0,.112,1],v);
          doos(-.716,.716,.604,1.17,-1.391,-1.338,k);
          for(let j=0;j<6;j++){
            const l=.595+.013*j,y=.676+j*.08;
            doos(-l,l,y,y+.028,-1.341,-1.305,j===5?staal:kl('#393e43'));
            doos(-l,l,y,y+.008,-1.307,-1.301,kl('#6d7376'));
          }
          doos(-.473,.473,.487,.606,-1.478,-1.337,k);
          doos(-.238,.238,.49,.59,-1.339,-1.329,kl('#c69e41'));
          doos(-.991,.991,.395,.438,-1.424,-1.355,kl('#242627'));
          // Ronde banden met naaf en schouder, geen zwevend blok onder de auto.
          const wiel=(x,o)=>{
            for(let j=0;j<16;j++){
              const pos=(n,d,r)=>neus(x+d,.501+r*Math.sin(n*Math.PI/8),o+r*Math.cos(n*Math.PI/8));
              const rand=[[-.163,.098],[-.163,.407],[-.123,.463],[.123,.463],[.163,.407],[.163,.098]];
              for(let i=1;i<rand.length;i++){
                const A=rand[i-1],D=rand[i];
                plaat(pos(j,...A),pos(j,...D),pos(j+1,...D),pos(j+1,...A),k);
              }
            }
          };
          for(const dir of [-1,1]){
            const x=dir*.94;
            doos(x-.209,x+.209,.648,.969,-1.418,-1.344,k);
            doos(x-.169,x+.169,.691,.934,-1.345,-1.326,grijs);
            for(const a of [-.082,.082]){
              doos(x+a-.072,x+a+.072,.762,.911,-1.339,-1.302,licht);
              doos(x+a-.07,x+a+.07,.898,.923,-1.313,-1.297,kl('#e4ece9'));
            }
            doos(x-.17,x+.17,.678,.737,-1.342,-1.317,kl('#bd612a'));
            doos(x-.163,x+.139,.514,.603,-1.469,-1.397,k);
            doos(x-.125,x+.118,.535,.581,-1.409,-1.389,staal);
            doos(x-.092,x+.092,1.061,1.129,-1.384,-1.353,kl('#224890'));
            doos(x-.226,x+.126,2.753,2.784,-2.085,-1.768,k);
            doos(x-.197,x+.107,2.787,2.874,-2.063,-1.79,kl('#265fa8'));
            doos(x-.174,x+.081,2.852,2.873,-1.838,-1.782,kl('#68b8d5'));
            const wielx=dir*.982;
            for(const o of [-2.471,-5.014])wiel(wielx,o);
            stang(F,'glad',neus(dir*1.034,2.55,-1.826),neus(dir*1.367,2.478,-1.568),.042,k);
            doos(dir*1.369-.094,dir*1.369+.094,1.951,2.457,-1.755,-1.552,k);
            doos(dir*1.37-.079,dir*1.37+.079,1.807,1.942,-1.743,-1.577,k);
            stang(F,'glad',neus(dir*1.096,1.832,-1.483),neus(dir*1.026,2.666,-1.642),.078,r);
            stang(F,'glad',neus(dir*.187,1.837,-1.417),neus(dir*.563,1.994,-1.474),.026,k);
            stang(F,'glad',neus(dir*.146,1.922,-1.433),neus(dir*.908,2.033,-1.467),.032,k);
            stang(F,'metaal',neus(dir*.487,3.015,-5.774),neus(dir*.487,3.015,-2.612),.064,staal);
            doos(dir*1.219-.012,dir*1.219+.012,1.065,2.687,-5.667,-3.59,staal);
          }
          for(let j=0;j<10;j++){const o=-2.775-j*.318;doos(-.462,.462,2.996,3.035,o-.035,o+.034,staal)}
        }
      } else if(d.type==='techniek'){
        // Achter de donkere pui blijven alleen algemene vormen zichtbaar.
        // Objecten ver genoeg achter de ruit om de reflectie te laten werken.
        const staal=kl('#33363c'),kleur=kl('#48433f');
        const blad=(x,l,y,o,k)=>kist(N,F,x,x+l,y,y+.048,o,o+.48,k);
        for(let i=0;i<5;i++){
          const y=z+.087+i*(d.j===1?.451:.394);
          blad(.077,b-.16,y,-a+.043,staal);
          const n=Math.floor(b/.372);
          for(let j=0;j<n;j++){
            if((d.j*3+j*i+j+i)%5<=1)continue;
            const x=.14+(b-.267)*j/n;
            kist(N,F,x,x+(b-.374)/n-.017,y+.051,y+.168+(d.j*i+j)%3*.07,-a+.082,-a+.349,(i+j)%3===1?kleur:ink);
          }
        }
        for(const x of [.083,b-.113])kist(N,F,x,x+.031,z,z+1.889,-a+.487,-a+.518,staal);
        if(d.j===1||d.j===2)blad(.153,b-.301,z+.485,-.659,kl('#715e4b'));
      } else if(d.type==='woonzorg'){
        const R=kl('#9b292f'),T=kl('#b3aea2'),stoel=kl('#61694d');
        kist(N,F,.027,b-.025,z+.087,z+.101,-.936,-.084,kl('#57423a'));
        for(const x of [b*.249,b*.5,b*.751])
          kist(N,F,x-.042,x+.042,z+.008,h-.013,-.356,-.274,R);
        for(const y of [z+.145,h-.079])kist(N,F,b*.246,b*.767,y-.037,y+.032,-.377,-.271,R);
        for(const y of [z+.131,h-.083])kist(N,F,.033,b-.033,y-.026,y+.033,-a+.016,-a+.111,T);
        kist(N,F,b*.47,b*.513,z+.938,z+1.006,-.246,-.194,kl('#bfbdb4'));
        kist(N,F,.452,b-.489,h-.041,h-.02,-1.315,-1.202,kl('#fceace'));
        kist(N,F,.139,b*.347,z,z+.412,-1.601,-.985,stoel);
        kist(N,F,.149,b*.338,z+.411,z+.761,-1.557,-1.427,stoel);
        kist(N,F,b-.825,b-.055,z,z+.818,-1.543,-.974,kl('#89593e'));
        kist(N,F,b-.922,b-.042,z+.82,z+.862,-1.584,-.897,T);
      } else if(d.type==='onderdelen'){
        // De oude winkel heeft twee lege planken onder de jaloezieën.
        const plank=kl('#deded2'),koord=kl('#74726a');
        for(const y of [.733,.964,1.214])kist(N,F,.033,b-.033,y-.026,y,-.661,-.112,plank);
        for(let x of [.139,b*.5,b-.139])kist(N,F,x-.006,x+.006,1.228,h-.021,-.178,-.162,koord);
        for(let j=0;j<39;j++){
          const y=1.242+j*.03325;
          // Smalle schuin gedraaide lamellen als afzonderlijke vlakken.
          vlak(N,F,[[.036,y,-.118],[b-.036,y,-.118],[b-.036,y+.029,-.155],[.036,y+.029,-.155]],[0,.787,.617],kl('#6b6d65'));
        }
      } else if(d.type==='heftruck'){
        for(let j=0;j<2;j++)heftruck(F,b*(.323+j*.403),-1.566-j*.184,1.61-j*.172,.888,z+.006);
        kist(N,F,.217,b-.215,h-.343,h-.296,-2.125,-2,kl('#edeae3'));
      } else if(d.type==='tweedehands'){
        kledingrek(F,.125,b-.138,z,-a+.365,h-.469,bont);
        const x=b*.475,hoog=z+.578;
        kist(N,F,x-.58,x+.58,hoog-.068,hoog,-.726,-.281,m);
        for(let j of [-.514,.514])kist(N,F,x+j-.024,x+j+.024,z,hoog,-.66,-.353,m);
        for(let i=0;i<6;i++){
          const x1=x-.48+.172*i,t=hoog+.156+.132*(i%3);
          if(i%2===0)zuil(N,F,x1,-.471,hoog,t,.062,.032,9,kl(bont[i]),{deksel:true});
          else for(let j=0;j<4;j++)zuil(N,F,x1,-.532,hoog+j*.034,hoog+j*.034+.021,.081,.099,9,j===3?r:p,{deksel:true});
        }
        for(const x1 of [.199,b-.207]){
          zuil(N,F,x1,-.335,z,z+.33,.112,.14,9,ink);
          bol(N,F,x1,z+.479,-.335,.232,kl('#426242'),6,1.317);
        }
      } else if(d.type==='looijen'){
        for(let x of [.314,b-.315]){
          kist(N,F,x-.25,x+.25,z+.027,h-.163,-1.256,-1.216,kl('#9c846c'));
          for(let j=0;j<5;j++){
            const t=z+.167+.389*j;kist(N,F,x-.253,x+.253,t,t+.044,-1.258,-.864,m);
            for(let s of [-1,1])kist(N,F,x+.11*s-.086,x+.11*s+.086,t+.044,t+.238,-1.013,-.931,kl(bont[(j+3+s)%8]));
          }
        }
        if(b>2.31)kledingrek(F,.884,b-.839,z,-1.253,h-.639,zacht);
        const x=b*.511;
        for(let j of [-1,1])stang(F,'metaal',[x+j*.16,z+.06,-.55],[x+j*.16,z+1.67,-.55],.024,ink);
        for(let j=0;j<4;j++){
          const t=z+.324+j*.371;
          stang(F,'metaal',[x-.482,t,-.55],[x+.482,t,-.55],.018,ink);
          for(let v of [-1,1]){
            const a=x+.222*v;
            kist(N,F,a-.158,a+.158,t-.232,t-.021,-.602,-.493,kl(zacht[(j+1+v*2+7)%7]));
            boog(F,a,t-.043,-.489,.083,.073,.012,ink,0,Math.PI,7);
            kist(N,F,a-.112,a+.112,t-.17,t-.16,-.51,-.482,p);
          }
        }
      }
    },

    klimroos(d){
      const F=stelselVan(d),M=bak(F,'glad'),k=kl('#41372a'),groen=['#56652f','#39492a','#445420','#596629','#748139'];
      stang(F,'metaal',[0,d.z,0],[.045,d.z+d.h,0],.025,k);
      for(let j=0;j<20;j++){
        const a=2.401*j,z=d.z+1.01+j*(d.h-.84)/20,x=.183*Math.cos(a)+.045,y=.18*Math.sin(a);
        stang(F,'glad',[.04,z-.224,0],[x,z,y],.012,k);
        bol(M,F,x,z,y,.195,kl(groen[j%5]),5,.873);
        for(let i=0;i<3;i++){
          const u=a+.55*i-.48,h=z-.022+Math.cos(1.923*i+j)*.139;
          const p=x+.15*Math.cos(u),q=y+.15*Math.sin(u);
          if(d.blad||(7*i+j)%4===1)bol(M,F,p,h,q,.108,kl(groen[(i+j)%5]),4,.83);
          else{
            bol(M,F,p,h,q,.083,kl(['#e4d681','#d9c668','#fff0ad'][(i+j)%3]),5,.84);
            bol(M,F,p+.072*Math.cos(u),h+.031,q+.072*Math.sin(u),.043,kl('#f1e4a6'),4);
          }
        }
      }
    },

    rillen(d){
      // De kier en de houtnerf zitten in het bestaande materiaal. Langs
      // het raam echte latten met een lichte en een donkere kopse kant.
      const F=stelselVan(d),M=bak(F,'glad'),w=d.rand;
      const n=Math.floor(w[w.length-1][0]/.145);
      for(let j=0;j<n;j++){
        const a=.126+j*.145,b=a+.016,x=w.findIndex(p=>p[0]>=a);
        if(x<1)continue;
        const [l,h]=w[x-1],[r,v]=w[x];
        const e=h+(v-h)*(a-l)/(r-l)-.043,z=d.voet;
        const p=kl(['#5e5c54','#6c6860','#757469','#635e58'][(j*j+Math.floor(j/3))%4]);
        vlak(M,F,[[a,z,.015],[b,z,.026],[b,e,.026],[a,e,.015]],[-.42,0,1],p);
        vlak(M,F,[[b,z,.026],[b+.008,z,.002],[b+.008,e,.002],[b,e,.026]],[1,0,.4],kl('#484744'));
      }
    },
    pijp(d){
      const F=stelselVan(d),M=bak(F,'metaal',true),k=kl('#22252a');
      const z=d.z,h=z+d.h;
      zuil(M,F,0,.124,z,h,.079,.079,10,k,{deksel:true});
      for(let y of [z+.11,z+1.6,h-.34,h-.059]){
        zuil(M,F,0,.124,y,y+.042,.089,.089,10,kl('#32353a'),{deksel:true});
        kist(M,F,-.034,.034,y,y+.041,-.027,.1,k);
      }
      kist(M,F,-.105,.179,z,z+.091,0,.216,k);
    },
    spijlen(d){
      const F=stelselVan(d),P=bak(F,'metaal'),k=kl('#282b2c'),h=d.h;
      const stuk=(a,o,l,r)=>{
        const n=Math.ceil(Math.hypot(l-a,r-o)/.112);
        for(let i=0;i<=n;i++){
          const x=a+(l-a)*i/n,y=o+(r-o)*i/n,w=i%18===0||i===n?.025:.012;
          kist(P,F,x-w,x+w,-.115,h,y-w,y+w,k);
        }
        for(const z of [.183,h-.112])stang(F,'metaal',[a,z,o],[l,z,r],.027,k);
      };
      stuk(0,0,d.l,0);stuk(0,-d.zijde,0,-.021);
    },

    pin(d){
      const F=stelselVan(d),M=bak(F,'metaal'),z=kl('#212427'),g=kl('#f1b800');
      kist(M,F,-.636,.636,.614,2.008,-.03,.073,z);
      kist(M,F,-.59,.59,.664,1.954,.05,.128,g);
      DING.bord({...d,b:1.18,h:1.29,z:.664,uit:.134,ppm:205,grond:'#ffcd04',beeld:'pinglas',distant:true});
      kist(M,F,-.497,.493,1.665,1.701,.12,.194,z);
      kist(M,F,-.483,.471,.851,.9,.13,.224,z);
      kist(M,F,-.461,.451,.897,.908,.2,.238,kl('#969a9a'));
      for(let x of [-.473,.451])kist(M,F,x-.015,x+.015,.9,1.683,.133,.189,z);
      kist(M,F,-.361,.116,1.101,1.129,.134,.167,kl('#4b5153'));
      kist(M,F,.225,.392,1.304,1.35,.133,.178,kl('#65775e'));
      for(let x of [-.794,.794])kist(M,F,x-.032,x+.032,.006,2.142,.008,.052,kl('#494e51'));
    },
    stationshalte(d){
      const F=stelselVan(d),M=bak(F,'metaal'),k=kl('#959b9e'),w=kl('#e4e6df');
      const [x,y]=F.kaart(0,0),voet=grond(x,y)-F.g;
      zuil(M,F,0,0,voet-.08,2.4,.032,.029,9,k);
      zuil(M,F,0,0,1.685,1.854,.059,.063,8,k);
      kist(M,F,-.253,.253,1.835,2.49,-.025,.053,k);
      DING.bord({...d,z:1.858,b:.473,h:.609,uit:.059,grond:'#e9e9e6',dik:.006,beeld:'stationhalte',ppm:465});
      // In de kast alleen de indeling van de papieren, geen verzonnen vertrektijden.
      const glas=bak(F,'glad');
      for(const [x0,x1] of [[-.168,-.094],[-.094,.146],[.146,.167]])
        kist(M,F,x0,x1,.847,1.397,-.111,.131,k);
      for(const z of [.85,1.405])kist(M,F,-.183,.187,z-.015,z+.015,-.129,.148,k);
      kist(glas,F,-.153,.144,.871,1.383,.131,.137,kl('#b4b744'));
      for(let j=0;j<3;j++){
        const z=1.209-j*.163;
        kist(glas,F,-.103,.126,z,z+.146,.137,.144,w);
        for(let l=0;l<4;l++)kist(glas,F,-.087,.093,z+.017+l*.034,z+.021+l*.034,.145,.151,kl('#8899a6'));
      }
      kist(glas,F,.167,.171,.873,1.383,-.088,.111,w);
    },
    kazerne(d){
      const F=stelselVan(d);
      // De entree ligt in de inspringende gevel. De losse wand staat er
      // haaks op, met de lengte van de donkere streep op de luchtfoto.
      const G=stelsel(F.x,F.y,F.n[0],F.n[1],-F.r[0],-F.r[1],F.g);
      const M=bak(G,'glad',true),m=bak(G,'metaal',true),B=bak(G,'metaal');
      const staal=kl('#4b515b'),rand=kl('#a9abae'),antraciet=kl('#272c36');
      const L=6.291,E=.195;
      kist(M,G,-.046,L,-.145,2.52,-E,.002,antraciet);
      for(let j=0;j<20;j++){
        const y=-.069+j*.129;
        const rib=(z,u,Z,U,k)=>vlak(M,G,[[0,z,u],[L,z,u],[L,Z,U],[0,Z,U]],[0,u-U,Z-z],k);
        rib(y,.003,y+.028,.034,kl('#2e333a'));rib(y+.028,.034,y+.084,.034,staal);
        rib(y+.084,.034,y+.105,.003,kl('#808692'));
      }
      kist(m,G,0,L,2.482,2.596,-.226,.075,rand);
      kist(m,G,L-.018,L+.019,-.084,2.62,-.23,.071,rand);
      kist(M,G,L-.113,L-.062,-.045,2.593,.034,.059,staal);
      kist(m,G,L+.093,L+.184,-.068,2.601,-.298,-.194,rand);
      kist(B,G,L+.019,L+.123,.129,.19,-.281,-.232,rand);
      kist(B,G,L+.019,L+.123,2.476,2.517,-.279,-.235,rand);
      const goud=kl('#d7b967');
      reliëf(G,'BRANDWEER',.842,1.598,.039,4.075,.473,.086,goud,kl('#836433'));
      bots([G.kaart(0,-E),G.kaart(L,-E),G.kaart(L,.034),G.kaart(0,.034)]);
    },
    remiseverlichting(d){
      const F=stelselVan(d),m=bak(F,'metaal'),B=bak(F,'glad'),rand=kl('#a2a4a8');
      for(const x of [.491,5.094,5.591,10.089]){
        zuil(m,F,x,.288,-.116,.859,.125,.11,10,rand,{deksel:true});
        zuil(B,F,x,.288,.802,.854,.114,.114,10,kl('#c2c2bf'),{deksel:true});
        bots([F.kaart(x-.109,.163),F.kaart(x+.109,.163),F.kaart(x+.109,.409),F.kaart(x-.109,.409)]);
      }
      const k=kl('#262833');
      for(const x of [2.83,7.752]){
        stang(F,'metaal',[x,4.37,.024],[x,4.781,.491],.031,k,true);
        kist(m,F,x-.158,x+.159,4.733,4.776,.371,.594,k);
        kist(B,F,x-.139,x+.141,4.721,4.733,.39,.584,kl('#f1eddf'));
      }
    },
    stationsgevel(d){
      const F=stelselVan(d),B=bak(F,'metaal'),M=bak(F,'glad'),k=kl('#292f30');
      // Ringen tussen de spijlen op de foto, onder het ronde balkon.
      for(let j=0;j<5;j++)boog(F,11.229+j*.385,.63,.327,.057,.068,.009,k,0,2*Math.PI,9);
      for(const a of [10.977,13.004])stang(F,'metaal',[a,.003,.316],[a,1.103,.316],.018,k);
      for(const a of [11.501,12.437]){
        kist(B,F,a-.079,a+.079,4.228,4.405,.593,.613,k);
        kist(B,F,a-.016,a+.016,4.282,4.332,.613,.621,kl('#adb4ae'));
      }
      // De smalle plantgaten in de stoep volgen de penanten en de regenpijp.
      const blad=[kl('#476631'),kl('#61833b'),kl('#678139')],bloem=[kl('#7f2840'),kl('#b12c58'),kl('#eb6986'),kl('#af2e4d')];
      const stok=(x,h,j,a=1)=>{
        const o=.232+.059*Math.cos(j*2.35),[X,Y]=F.kaart(x,o),z=grond(X,Y)-F.g-.038;
        const p=t=>[x+a*.105*Math.sin(t*2.63+j)*t,z+t*h,o+.03*t*t];
        zuil(B,F,x,o,z-.057,z+.063,.116,.148,7,kl('#534a36'),{deksel:true});
        let v=p(0);
        const n=Math.max(5,Math.round(h*7));
        for(let r=1;r<=n;r++){
          const t=r/n,q=p(t),e=2.432*r+j;
          stang(F,'glad',v,q,.009,blad[j%3]);v=q;
          const s=.185*(1-.76*t)*(.81+.19*Math.cos(e));
          bol(M,F,q[0]+s*Math.cos(e),q[1]-.02,q[2]+s*Math.sin(e),s,blad[(r+j)%3],5,.475);
          if(t>.612){
            const u=q[0]+.031*Math.cos(e);
            bol(M,F,u,q[1],q[2]+.025,.054,bloem[j%4],5,.893);
            bol(M,F,u,q[1]+.005,q[2]+.071,.019,kl('#dab96b'),4,.778);
          }
        }
      };
      for(const [j,[x,h]] of [[.479,.54],[.734,.662],[3.912,.644],[4.015,.791],[6.597,.25],[7.459,.727],[9.752,1.302],[10.113,1.645],[10.33,1.194],[14.103,1.549],[14.41,1.267],[14.67,1.356]].entries())stok(x,h,j);
    },
    kerkstalling(d){
      // De plaat helt af naar de buitenmuur. De 15 x 2,6 m blijven gelijk
      // aan de gemeten kap. De verhoogde rand dekt het afschot aan de kant.
      const F=stelselVan(d),M=bak(F,'muur',true),B=bak(F,'glad',true),Kp=bak(F,'metaal');
      const golf=kl('#a6a198'),grijs=kl('#777574'),goot=kl('#7e8681'),metaal=kl('#9c9b95');
      bots([F.kaart(0,.989),F.kaart(15,.989),F.kaart(15,1.19),F.kaart(0,1.19)]);
      // Geel bloeiende planten aan de lage buitenkant van de kap.
      const plant=bak(F,'glad'),groen=kl('#5d702d'),geel=kl('#ecd857');
      for(const x of [7.09,7.27,7.56,8.03,8.36,8.68,10.433,10.706,11.31,13.43]){
        const o=1.69+.22*Math.sin(x*11),z=grond(...F.kaart(x,o))-F.g-.013;
        for(let i=0;i<5;i++){
          const a=x*22+2.41*i,s=.53+.21*Math.sin(a),q=[x+.166*Math.cos(a),z+s,o+.152*Math.sin(a)];
          stang(F,'glad',[x,z,o],q,.011,groen);
          bol(plant,F,q[0],q[1]-.172,q[2],.091,groen,4,.417);
          for(const j of [0,1,2])bol(plant,F,q[0]+.042*Math.cos(a+j*2.08),q[1]-.028*j,q[2]+.042*Math.sin(a+j*2.08),.039,geel,3,.94);
        }
      }
      const hoogte=x=>2.145+.035*Math.cos(2*Math.PI*x*7);
      const laagte=x=>grond(...F.kaart(x,1.14))-F.g-.124;
      for(const [a,b,k] of [[0,7.269,'#966453'],[7.269,8.088,'#b2956a'],[8.088,15,'#935f4c']])
        kist(M,F,a,b,Math.min(laagte(a),laagte(b)),2.015,.989,1.19,kl(k),1.772);
      for(const x of [.102,3.124,6.057,9.014,11.954,14.894]){
        const v=grond(...F.kaart(x,-1.153))-F.g;
        kist(B,F,x-.044,x+.044,v-.052,2.369,-1.206,-1.106,grijs);
        kist(B,F,x-.042,x+.042,1.964,2.077,-1.261,1.187,grijs);
        stang(F,'metaal',[x,2.064,1.158],[x,2.317,-1.211],.048,grijs,true);
      }
      kist(B,F,0,15,2.263,2.367,-1.238,-1.118,grijs);
      kist(B,F,0,15,1.964,2.066,1.171,1.269,goot);
      kist(B,F,0,15,2.027,2.055,1.254,1.301,metaal);
      for(const x of [1.052,7.181,14.779]){
        const v=laagte(x);
        stang(F,'metaal',[x,v,1.253],[x,2.013,1.253],.044,goot);
        for(const z of [.63,1.748])zuil(Kp,F,x,1.253,z,z+.034,.049,.049,7,grijs);
      }
      const n=15*7*6,p=(x,o)=>[x,hoogte(x)+.106*(1.281-o),o];
      for(let j=0;j<n;j++){
        const a=15*j/n,b=15*(j+1)/n,na=(hoogte(a)-hoogte(b))/(b-a);
        vlak(B,F,[p(a,1.302),p(b,1.302),p(b,-1.292),p(a,-1.292)],[na,1,.106],golf);
        vlak(B,F,[p(a,-1.292),p(b,-1.292),p(b,1.302),p(a,1.302)],[-na,-1,-.106],grijs);
      }
    },
    halte(d){
      const F=stelselVan(d),M=bak(F,'metaal'),k=kl('#9ca3a7'),w=kl('#d5d9db');
      const x=-.348,z=1.592,h=.739;
      for(let a of [z+.07,z+h-.07]){
        kist(M,F,x,-.01,a-.014,a+.014,-.026,.018,k);
        zuil(M,F,0,0,a-.013,a+.019,.072,.072,8,k);
      }
      kist(M,F,x-.273,x+.273,z,z+h,-.034,.022,k);
      DING.bord({...d,s:d.s+x,z:z+.011,b:.528,h:h-.022,uit:.028,grond:'#dee0df',beeld:'noordstraat',ppm:400});
      const P=bak(F,'glad');
      for(const v of [-1,1]){
        kist(P,F,v*.222-.237,v*.222+.237,2.793,3.012,-.184,.184,kl('#3a353a'));
        kist(P,F,v*.222-.252,v*.222+.252,2.964,3.042,-.201,.201,kl('#29292d'));
        stang(F,'metaal',[0,2.66,0],[v*.37,2.8,0],.021,kl('#2f2c30'));
        for(let i=0;i<8;i++){
          const a=v*(.053+.059*i),t=3.012+.073*Math.sin(2.2*i),o=.157*Math.sin(i*1.911);
          bol(P,F,a,t,o,.139,kl(i%2?'#486339':'#56783c'),5,.72);
          for(let j=0;j<3;j++)
            bol(P,F,a+.066*Math.sin(5.3*i+j),t+.075+.04*Math.cos(3.2*i+j),o+.114*Math.cos(2.7*j),.051,kl(['#ce3260','#e5dddb','#f4e3ef','#963054','#c46ba0'][(3*i+j)%5]),4,.83);
        }
      }
    },
    boeiboord(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'metaal'),{uit:o,b,z,h}=d;
      kist(M,F,0,b,z,z+h,-.043,o,kl(d.k));
      kist(M,F,-.007,b+.01,z+h,z+h+.077,-.022,o+.019,kl('#c3c4c5'));
      kist(D,F,0,b,z,z+.016,o,o+.014,kl('#15171b'));
      const n=Math.max(1,Math.round(b/3.66));
      for(let i=1;i<n;i++)kist(D,F,b*i/n-.004,b*i/n+.004,z,z+h,o-.002,o+.009,kl('#181820'));
    },
    looffdeur(d){
      const F=stelselVan(d),M=bak(F,'glad',true),P=bak(F,'metaal');
      kist(M,F,-.82,.82,.018,2.063,-.11,.041,kl('#343238'));
      for(let i=0;i<16;i++){
        const a=-.816+.102*i;
        kist(P,F,a+.004,a+.099,.021,2.057,.04,.055,kl(i%3?'#3c3a3e':'#403e41'));
      }
      kist(P,F,-.008,.008,.005,2.056,.045,.066,kl('#242323'));
      kist(P,F,.061,.084,.962,1.168,.052,.093,kl('#a5a3a2'));
    },
    toplicht(d){
      const F=stelselVan(d),M=bak(F,'glad',true),G=bak(F,'winkelglas',true),P=bak(F,'metaal'),wit=kl('#e3e3de');
      for(const [a,b,c,hm,hp,folie] of d.vensters){
        const hoogte=x=>hm+(hp-hm)*(x-a)/(c-a),z=d.laatste?3.656:3.789;
        const glas=folie?M:G;
        for(const [l,r] of [[a,b],[b,c]]){
          const k=kl(folie?'#cfd7db':'#667b8c');
          vlak(glas,F,[[l,z,.047],[r,z,.047],[r,hoogte(r),.047],[l,hoogte(l),.047]],[0,0,1],k);
          if(folie)continue;
          vlak(G,F,[[l,z,.049],[r,z,.049],[r,4.963,.049],[l,4.963,.049]],[0,0,1],kl('#a5b1bb'));
        }
        // Lijst en negge volgen de kap in plaats van rechthoekige treden.
        for(const x of [a,b,c])kist(M,F,x-.041,x+.041,z-.024,hoogte(x)+.084,.005,.145,wit);
        kist(M,F,a-.05,c+.05,z-.035,z+.045,.005,.174,wit);
        const l=a-.061,r=c+.061,u=hoogte(l)-.024,v=hoogte(r)-.024;
        vlak(M,F,[[l,u,.145],[r,v,.145],[r,v+.148,.145],[l,u+.148,.145]],[0,0,1],wit);
        vlak(M,F,[[l,u,-.032],[r,v,-.032],[r,v,.145],[l,u,.145]],[0,-1,0],kl('#c2c0bd'));
        const onder=d.laatste?2.172:2.905;
        kist(M,F,a-.045,c+.045,onder,z-.035,.008,.072,kl('#424147'));
        const n=Math.max(2,Math.round((c-a)/.145));
        for(let i=0;i<n;i++){
          const x=a+(i+.5)*(c-a)/n;
          vlak(P,F,[[x-.01,onder,.082],[x+.012,onder,.096],[x+.012,z-.039,.096],[x-.01,z-.039,.082]],[-.3,0,1],kl('#22252a'));
        }
      }
    },

    eetband(d){
      const F=stelselVan(d),M=bak(F,'glad',true),k=kl('#8c8a83');
      const v=vakBord({beeld:'krabkoffie',b:4.08,h:.92,ppm:218});
      for(const [a,b,l,r] of [[6.44,.15,9.86,1.53],[9.86,1.53,12.76,.15]]){
        const p=[[a,2.77,b],[l,2.77,r],[l,3.669,r],[a,3.669,b]],N=[b-r,0,l-a];
        prent(F,p,N,v,null,true);
        vlak(M,F,p.slice().reverse(),[-N[0],0,-N[2]],k);
        for(const z of [2.77,3.67])stang(F,'metaal',[a,z,b],[l,z,r],.037,k,true);
        for(const s of [.012,.50,.988])stang(F,'metaal',[a+s*(l-a),2.71,b+s*(r-b)],[a+s*(l-a),3.7,b+s*(r-b)],.024,k,true);
      }
    },
    eethuis(d){
      const F=stelselVan(d),M=bak(F,'glad',true),B=bak(F,'hout',true),Z=bak(F,'glad');
      const rand=kl('#303039'),grijs=kl('#565358'),hout=['#9d8b7c','#998572','#ab9984','#9d8f81','#8f8073'].map(h=>kl(h));
      // De schijnkap is dicht. De planken lopen tot de nok aan één stuk door.
      const x0=7.818,x1=11.11,m=(x0+x1)/2,y=6.282,p=.443;
      const top=x=>y+1.505-1.505*Math.abs(x-m)/(m-x0);
      kist(B,F,x0,x1,3.013,y,-.035,p-.012,kl('#65594d'),1.47);
      for(let i=0;i<18;i++){
        const a=x0+(x1-x0)*i/18,b=x0+(x1-x0)*(i+1)/18-.006;
        vlak(B,F,[[a,3.065,p],[b,3.065,p],[b,top(b),p],[a,top(a),p]],[0,0,1],hout[(i*3+i%3)%5],1.61);
        vlak(B,F,[[b,3.065,p],[b+.005,3.065,p],[b+.005,top(b),p],[b,top(b),p]],[0,0,1],kl('#67574e'),1.61);
      }
      for(const s of [-1,1]){
        const a=m+s*1.806,r=m+s*1.54;
        // Beide dakvlakken sluiten aan tegen het bestaande pannendak.
        const voor=[[a,y-.015,.57],[m,y+1.589,.57],[m,y+1.461,.57],[a,y-.153,.57]];
        vlak(M,F,s===1?voor:voor.reverse(),[0,0,1],rand);
        const dak=[[a,y-.015,.57],[m,y+1.589,.57],[m,y+1.589,-2.61],[a,y-.015,-.55]];
        vlak(B,F,s===1?dak.reverse():dak,[s*.883,1,0],kl('#564943'),1.05);
        for(let j=0;j<12;j++){
          const x=a+(m-a)*j/12,v=j/12;
          stang(F,'glad',[x,y+.01+v*1.605,.56],[x,y+.01+v*1.605,-.55-v*2.06],.043,grijs,true);
        }
        stang(F,'glad',[a,y-.01,.567],[m,y+1.59,.567],.09,rand,true);
        stang(F,'glad',[m,y+1.563,.63],[r,y+.129,.63],.043,rand,true);
      }
      kist(M,F,.07,16.3,2.35,2.724,-.052,1.451,rand);
      kist(M,F,.026,16.347,2.656,2.71,1.448,1.49,grijs);
      kist(M,F,.03,16.32,2.329,2.376,1.426,1.477,ijzer);
      for(const x of [.33,2.48,5.51,8.856,11.86,13.68,15.991]){
        kist(M,F,x-.235,x+.235,2.136,2.778,1.379,1.53,kl('#363640'));
        kist(M,F,x-.263,x+.263,2.754,2.793,1.363,1.548,grijs);
      }
      for(const x of [1.32,3.22,5.01,6.41,7.99,9.6,10.62,12.42,14.79]){
        zuil(Z,F,x,1.114,2.304,2.35,.092,.096,9,kl('#e4d7b3'),{bodem:true});
      }
      for(const x of [9.958,10.071])stang(F,'metaal',[x,.912,.046],[x,1.234,.046],.025,kl('#b3b0a7'));
      kist(B,F,.94,6.455,.08,.473,.55,1.04,kl('#bd8659'));
      kist(B,F,.94,6.455,.473,.54,.526,1.08,kl('#dfab78'));
      kist(B,F,.94,6.455,.54,.93,.545,.63,kl('#cf9863'));
      for(let i=0;i<24;i++)kist(B,F,1+.226*i,1.008+.226*i,.142,.871,.628,.652,kl('#8f6748'));
      for(const x of [1.708,3.064,4.412,5.737])bistro(F,x,1.384,true);
      if(!d.houtenterras){
        for(const x of [12.87,14.92])bistro(F,x,1.315);
        bloesem(F,8.73,.014,1.31,1.22,false);bloesem(F,11.33,.012,1.33,1.41,false);
      }
      kist(Z,F,17.846,18.922,-.121,.537,1.018,1.414,kl('#3d4040'));
      for(let i=0;i<11;i++)stang(F,'metaal',[17.85+.104*i,-.041,1.46],[17.85+.104*i,.599,1.46],.014,grijs);
    },
    ijsje(d){
      const F=stelselVan(d),B=bak(F,'glad',true),x=0,o=d.o;
      const room=kl('#fff8e9'),horen=kl('#cf873d'),rand=kl('#f1b95e');
      zuil(B,F,x,o,-.12,.095,.269,.24,12,ijzer,{deksel:true});
      zuil(B,F,x,o,.085,.815,.102,.248,12,horen);
      for(let i=0;i<9;i++){
        const z=.194+i*.077,r=.129+.0155*i;
        zuil(B,F,x,o,z,z+.016,r,r+.003,12,rand);
      }
      zuil(B,F,x,o,.813,.888,.282,.289,12,rand,{deksel:true});
      const p=i=>{const t=i/64,f=2*Math.PI*3.78*t,r=.201*(1-t*t);return [r*Math.cos(f),.948+.742*t,o+r*Math.sin(f),.108*(1-.87*t*t)]};
      for(let i=0;i<64;i++){
        const a=p(i),b=p(i+1);
        for(let j=0;j<5;j++){
          const f=2*Math.PI*(j+.5)/5,sp=(a,t,j)=>[a[0]+a[3]*Math.cos(j)*Math.cos(t),a[1]+a[3]*Math.sin(j),a[2]+a[3]*Math.cos(j)*Math.sin(t)];
          const t=i*.371,u=(i+1)*.371,h=2*Math.PI*j/5,H=h+2*Math.PI/5;
          vlak(B,F,[sp(a,t,h),sp(a,t,H),sp(b,u,H),sp(b,u,h)],[Math.cos(f)*Math.cos(t),Math.sin(f),Math.cos(f)*Math.sin(t)],room);
        }
      }
      zuil(B,F,0,o,.861,1.714,.255,.006,12,room);
    },
    slager(d){
      const F=stelselVan(d),M=bak(F,'glad'),w=kl('#eee7dd'),zw=kl('#373843');
      for(const x of [2.78,4.23]){
        if(!d.hogebakken)bloesem(F,x,-.015,.637,1.411,true);
        stang(F,'metaal',[x,.136,.611],[x,.807,.604],.054,zw);
      }
      for(const x of [2.66,3.913])stang(F,'metaal',[x,.82,.039],[x,1.254,.039],.036,zw);
      for(const x of [.775,5.831]){
        kist(M,F,x-.048,x+.048,.035,2.978,-.031,.076,w);
        kist(M,F,x-.054,x+.054,.12,.43,.074,.091,zw);
      }
      kist(M,F,2.721,3.809,-.015,.022,.04,.497,zw);
    },
    bakpui(d){
      const F=stelselVan(d),B=bak(F,'glad'),M=bak(F,'glad',true),k=kl('#e4dac7');
      kist(M,F,.11,15.64,4.664,4.865,-.024,.144,k);
      for(let j=0;j<36;j++){
        const a=.11+j*.43;
        kist(M,F,a+.004,a+.066,4.58,4.793,.028,.205,k);
        for(let i=0;i<5;i++){
          const x=a+.43*i/5,X=x+.086,z=4.49-.045*Math.sin(i*Math.PI/5),Z=4.49-.045*Math.sin((i+1)*Math.PI/5);
          vlak(M,F,[[x,z,.053],[X,Z,.053],[X,Z+.132,.053],[x,z+.132,.053]],[0,0,1],kl('#a2624e'));
        }
      }
      for(const x of [11.013,13.553])bistro(F,x,1.039);
      kist(M,F,5.493,9.039,2.51,2.695,.03,.858,kl('#2e4482'));
      kist(B,F,5.799,8.761,0,.027,.02,.473,kl('#524f4d'));
      kist(B,F,7.144,7.391,2.341,2.406,.01,.126,ijzer);
      zuil(B,F,9.35,.336,.01,.764,.145,.164,10,kl('#703f2e'),{deksel:true});
      zuil(B,F,9.35,.336,.748,.78,.177,.176,10,ijzer,{deksel:true});
    },
    winkelkap(d){
      const F=stelselVan(d),M=bak(F,'glad',true),B=bak(F,'glad'),w=kl('#eeeae0'),b=d.b/2,o=d.o,z=d.z,h=d.h;
      // De onderliggende kap is deel van de gemeten dakvorm. De dagkanten
      // lopen terug tot op dat vlak en het glas valt binnen de lijst.
      kist(M,F,-b,b,z,z+h,o-.85,o-.012,kl('#d9d4c8'));
      kist(M,F,-b-.123,b+.123,z+h-.04,z+h+.143,o-2.396,o+.169,w);
      kist(M,F,-b-.141,b+.141,z+h+.135,z+h+.17,o-2.412,o+.191,kl('#b3b0aa'));
      kist(M,F,-b-.036,b+.036,z-.092,z+.059,o-.196,o+.12,w);
      for(const s of [-1,1]){
        kist(M,F,b*s-.065,b*s+.065,z,z+h,o-.65,o+.038,w);
        const x=s*b*.5;
        kist(M,F,x-.405,x+.405,z+.082,z+h-.187,o-.06,o+.023,kl('#33404e'));
        kist(B,F,x-.371,x+.357,z+.09,z+h-.263,o+.026,o+.044,kl('#37424d'));
        const glas=bak(F,'winkelglas');
        vlak(glas,F,[[x-.368,z+.109,o+.054],[x+.352,z+.109,o+.054],[x+.352,z+h-.266,o+.054],[x-.368,z+h-.266,o+.054]],[0,0,1],kl('#242931'));
        for(const t of [-1,1])kist(M,F,x+t*.403-.036,x+t*.403+.036,z+.053,z+h-.051,o-.03,o+.096,w);
        kist(M,F,x-.414,x+.414,z+h-.218,z+h-.04,o-.048,o+.099,w);
        kist(M,F,x-.431,x+.431,z+.064,z+.132,o-.033,o+.097,w);
      }
      kist(M,F,-.062,.062,z+.04,z+h-.082,o-.077,o+.095,w);
    },
    super(d){
      const F=stelselVan(d),B=bak(F,'glad',true),M=bak(F,'glad'),w=kl('#edeae4'),k=kl('#b4b2b0'),donker=kl('#373a37');
      // Bovenkant met lichtdoorlatende ruiten en smalle roeden.
      const a=-1.76,l=15.452,v=2.74;
      const raam=bak(F,'glad');
      for(let j=0;j<=18;j++){
        const s=a+j*(l-a)/18,b=s+(l-a)/18;
        stang(F,'glad',[s,3.016,.03],[s,2.58,v],.042,w,true);
        if(j===18)break;
        const boven=[[s,2.58,v],[b,2.58,v],[b,3.016,0],[s,3.016,0]];
        vlak(B,F,boven,[0,1,.16],j%4?kl('#c4c6bf'):kl('#bdbfba'));
        vlak(raam,F,boven.slice().reverse(),[0,-1,-.16],kl('#deddd5'));
      }
      kist(B,F,a-.04,l+.04,2.491,2.607,v-.043,v+.042,w);
      for(const s of [-1.456,5.449,9.723,15.42]){
        zuil(B,F,s,v-.114,-.142,2.556,.046,.048,8,w);
        stang(F,'glad',[s,2.51,v-.118],[s,2.94,.04],.082,w,true);
        zuil(M,F,s,v-.114,-.031,.19,.075,.075,8,k,{deksel:true});
      }
      for(const x of [.81,1.836,2.83,3.797,4.67]){
        stang(F,'metaal',[x,2.588,v-.031],[x,3.45,v-.22],.043,donker);
      }
      kist(B,F,.428,5.584,2.485,2.698,-.031,.039,kl('#49443c'));
      kist(B,F,15.338,21.03,2.378,2.904,-.016,.119,kl('#ffbd2b'));
      kist(M,F,.392,4.998,.011,.036,.012,1.28,kl('#35332e'));
      for(const x of [1.341,3.717]){
        kist(M,F,x-.052,x+.052,.09,2.42,-.01,.07,donker);
        kist(M,F,x-.068,x+.068,1.14,1.44,.074,.081,kl('#efbf32'));
      }
      // Bloemenrekken links en rechts van de schuifpui.
      for(const [x,p] of [[.162,1.28],[4.611,1.306],[5.817,1.202]]){
        for(const s of [-1,1])for(const t of [-1,1])stang(F,'metaal',[x+.546*s,.07,p+.255*t],[x+.546*s,1.773,p+.255*t],.024,k);
        for(let h=0;h<4;h++){
          const z=.14+h*.437;
          kist(M,F,x-.56,x+.56,z,z+.034,p-.26,p+.26,donker);
          for(let j=0;j<4;j++){
            const r=x-.414+j*.274;
            zuil(M,F,r,p,z+.034,z+.182,.071,.11,7,kl(h===1?'#864737':'#49453f'));
            bol(M,F,r,z+.235,p,.131,kl(['#385632','#546734','#4d593b'][(h+j)%3]),6,.96);
            if(h!==0)for(let y=0;y<3;y++)bol(M,F,r+.059*Math.cos(y*2),z+.331+.022*Math.sin(y),p+.058*Math.sin(y*2),.047,kl(['#fddca2','#d54d65','#e6d3bf','#c8864e'][(j+h)%4]),5,.96);
          }
        }
      }
    },
    karren(d){
      const F=stelselVan(d),B=bak(F,'metaal'),k=kl('#a3a6a4'),hand=kl('#e9b925');
      for(const s of [7.6,8.31,9.02])for(let i=0;i<4;i++){
        const o=.75+i*.347,x=s,N=(a,z,u)=>[x+a,z,o+u],r=(a,b,t=.018,h=k)=>stang(F,'metaal',a,b,t,h);
        r(N(-.273,1.02,.446),N(.273,1.02,.446),.047,hand);
        for(const a of [-1,1]){
          const p=.242*a;
          r(N(p,.13,-.41),N(p,.13,.348),.027);r(N(p,.13,.349),N(p,1.016,.441),.026);
          r(N(p,.156,.343),N(p*.86,.81,-.32),.025);
          for(let j=0;j<3;j++){
            const b=.465+j*.19;r(N(p*.8,b,-.334),N(p,b+.079,.387),.017);
            r(N(p*.79,.461,-.34),N(p*.8,.85,-.349));
          }
          for(const y of [-.32,.264])bol(B,F,x+p,.088,o+y,.067,ijzer,6);
        }
        for(let j=-3;j<=3;j++)r(N(j*.078,.529,.388),N(j*.078,.902,.431),.011);
        for(const z of [.53,.668,.801,.904])r(N(-.267,z,.427),N(.267,z,.427));
        r(N(-.208,.846,-.345),N(.208,.846,-.345));
      }
    },
    boekpui(d){
      const F=stelselVan(d),M=bak(F,'hout'),k=kl('#75523e'),donker=kl('#493225');
      for(const s of [-1,1])for(let i=0;i<5;i++){
        const a=s*(3.46+i*.122);
        kist(M,F,a-.057,a+.057,-.04,2.77+.124*i,.002,.058,k,1.3);
      }
      for(let j=0;j<6;j++){
        const y=2.681+.129*j,b=3.45+.127*j;
        kist(M,F,-b,b,y,y+.12,.003,.055,k,1.3);
        kist(M,F,-b,b,y-.009,y,.003,.032,donker);
      }
      kist(bak(F,'glad'),F,-3.85,4.2,3.456,3.53,.002,.108,ijzer);
      for(const x of [-.54,-.453])stang(F,'metaal',[x,.83,-.766],[x,1.35,-.766],.026,kl('#9c978e'));
    },
    buitentuin(d) {
      // De plantentafels staan al in het erf. Hier alleen de stalen poten,
      // de opstaande aluminium randen en het doek boven de rechterrij.
      const F=stelselVan(d),A=bak(F,'metaal'),wit=kl('#f1ece1'),buis=kl('#757671'),deken=bak(F,'glad');
      for(const a of [0,2.88]) {
        for(const t of [-1,1]){
          const x=a+.629*t;
          kist(A,F,x-.031,x+.031,.47,.63,-6.11,-2.16,buis);
          for(const o of [-2.26,-4.16,-5.98])stang(F,'metaal',[x,.0,o],[x,.56,o],.047,buis);
        }
      }
      for(let n=0;n<4;n++){
        const o=-1.67-2.27*n;
        for(const x of [-.76,.81]){
          stang(F,'metaal',[x,0,o],[x,2.61,o],.038,buis);
          stang(F,'metaal',[x-.24,0,o],[x+.24,0,o],.041,buis);
          stang(F,'metaal',[x,1.78,o],[x*.27,2.56,o],.026,buis);
        }
        stang(F,'metaal',[-.825,2.55,o],[.875,2.55,o],.046,buis);
        const point=(t,x)=>[x,2.588-.43*4*t*(1-t),o-2.27*t];
        for(let i=0;i<9;i++){
          const a=i/9,b=(i+1)/9,t=[point(a,-.88),point(a,.88),point(b,.88),point(b,-.88)];
          const k=(a+b-1)*1.72/2.27;
          vlak(deken,F,t,[0,1,k],wit);vlak(deken,F,t.slice().reverse(),[0,-1,-k],kl('#dbd9cd'));
        }
      }
      zuil(A,F,-3.66,.08,-.09,6.27,.048,.036,10,kl('#ebebdf'),{deksel:true});
      const g=vakBord({beeld:'neels',grond:'#eff1ed',b:.945,h:1.04,ppm:156});
      for(let i=0;i<10;i++){
        const p=(u,v)=>[-3.72-u*.85,4.28+v+.106*Math.sin(u*6)*u,.08+.14*Math.sin(u*8)];
        let a=i/10,b=(i+1)/10;
        prent(F,[p(b,.0),p(a,.0),p(a,1.79),p(b,1.79)],[0,0,1],g,[1-b,1-a],true);
        prent(F,[p(a,.0),p(b,.0),p(b,1.79),p(a,1.79)],[0,0,-1],g,[1-a,1-b],true);
      }
    },
    gevellicht(d) {
      const F=stelselVan(d),M=bak(F,'metaal');
      for(const s of [-1,1]){
        stang(F,'metaal',[s*.82,3.69,0],[s*.89,3.8,.61],.035,ijzer);
        kist(M,F,s*.89-.135,s*.89+.135,3.69,3.86,.51,.73,ijzer);
        kist(M,F,s*.89-.114,s*.89+.114,3.677,3.71,.53,.71,kl('#ede8dc'));
      }
      bol(M,F,.17,.62,.028,.048,ijzer);stang(F,'metaal',[.17,.62,.028],[.17,.68,.045],.03,ijzer);
    },
    schuifraam(d) {
      const F=stelselVan(d),B=bak(F,'glad'),k=kl(d.kleur),a=d.b/2, z=d.z+.083,h=d.z+d.h-.049;
      const v=vakBord({beeld:'ruitjes',b:.50,h:1.24,ppm:140});
      for(const s of [-1,1]){
        const x=s*a*.5,b=a*.5-.064;
        for(const y of [z,h])kist(B,F,x-b,x+b,y-.021,y+.021,-.039,.028,k);
        for(const y of [x-b,x+b])kist(B,F,y-.022,y+.022,z,h,-.039,.028,k);
        prent(F,[[x-b,z,.002],[x+b,z,.002],[x+b,h,.002],[x-b,h,.002]],[0,0,1],v);
      }
    },
    muurrooster(d){
      const F=stelselVan(d),M=bak(F,'metaal');
      boog(F,0,d.z,.033,.125,.125,.025,ijzer);
      for(let j=-4;j<=4;j++){
        const w=Math.sqrt(.0144-j*j*.000625);
        kist(M,F,-w,w,d.z+j*.025-.012,d.z+j*.025+.012,.004,.03,ijzer);
      }
    },
    bankje(d){
      const F=stelselVan(d), B=bak(F,'hout'), M=bak(F,'metaal'),hout=kl('#453633');
      for(const x of [-.79,.79]){
        for(const o of [.23,.64])zuil(M,F,x,o,-.07,.59,.035,.03,7,ijzer);
        stang(F,'metaal',[x,.04,.22],[x,.90,.17],.047,ijzer);
        for(const z of [.35,.58])stang(F,'metaal',[x,z,.2],[x,z,.686],.048,ijzer);
        boog(F,x,.48,.416,.14,.125,.021,ijzer,0,6.29,12,false,true)
      }
      for(let i=0;i<5;i++){
        const o=.22+i*.087;
        kist(B,F,-.866,.866,.361,.407,o,o+.075,hout,1.7);
        kist(B,F,-.852,.852,.47+i*.088,.548+i*.088,.139,.191,hout,1.7);
      }
      kist(M,F,-1.23,-.83,.77,1.28,0,.255,ijzer);
      kist(M,F,-1.173,-.882,1.142,1.195,.25,.27,kl('#090e10'));
      bots([F.kaart(-.87,.05),F.kaart(.87,.05),F.kaart(.87,.67),F.kaart(-.87,.67)]);
    },
    bordes(d){
      const F=stelselVan(d),M=bak(F,'metaal'),B=bak(F,'glad',true),wit=kl('#e4dfd6'),R=kl('#713140');
      for(let i=0;i<2;i++)kist(bak(F,'beton'),F,-1.07,1.07,-.09,.135*(i+1),-.045,.78-.28*i,kl(i?'#92908b':'#9e9c97'),1.8);
      for(const s of [-1,1]){
        const x=s*1.07;
        lantaarn(F,x,2.50,.54,1);
        kist(B,F,x-.218,x+.218,-.044,.41,.002,.146,kl('#878680'));
        stang(F,'metaal',[x,.05,.74],[x,.976,.25],.044,ijzer);
        boog(F,x,.916,.36,.19,.174,.035,ijzer,-.93,4.52,18,false,true);
        boog(F,x,.24,.68,.125,.116,.032,ijzer,-2.61,2.65,14,false,true);
        for(let i=0;i<5;i++)kist(B,F,s*.94-.098,s*.94+.098,3.93+i*.064,4.006+i*.064,-.02,.16+.163*i,wit);
        kist(B,F,.674*s-.05,.674*s+.05,4.63,7.06,-.035,.023,R);
      }
      for(const [z,h,w,v] of [[4.25,.075,1.38,1.02],[4.32,.12,1.4,1.05],[4.44,.05,1.45,1.09],[4.49,.14,1.41,1.055],[4.63,.045,1.434,1.084]]){
        kist(B,F,-w,w,z,z+h,-.007,v,wit);
      }
      const hek=(x,o,a,b,n)=>{
        const p=(u,z)=>[x+a*u,z,o+b*u];
        for(const h of [4.70,5.62,5.67])stang(F,'metaal',p(0,h),p(1,h),h===5.67?.045:.029,ijzer,true);
        for(let j=0;j<=n;j++){
          const u=j/n;
          stang(F,'metaal',p(u,4.70),p(u,5.63),j===0||j===n?.036:.021,ijzer,true);
          for(const [z,h] of [[4.87,.126],[5.49,.083]])boog(F,x+a*u,z,o+b*u,.049,h,.014,ijzer,0,2*Math.PI,9,false,!a);
          const k=p(u,5.66);if(j%2===0)bol(M,F,k[0],k[1]+.05,k[2],.036,ijzer,5);
        }
      };hek(-1.322,1.018,2.644,0,16);hek(-1.322,.027,0,.992,6);hek(1.322,.027,0,.992,6);
      for(const s of [-1,1])kist(B,F,s*.322-.044,s*.322+.044,4.64,7.081,-.037,.002,R);
      for(const z of [4.71,5.49,6.3,7.066])kist(B,F,-.69,.69,z-.04,z+.04,-.025,.009,R);
      // Een halfsteens boogje met rechte aanzetten boven de balkondeuren.
      const steek=(hoek,r,o)=>[Math.cos(hoek)*r,7.142+Math.sin(hoek)*r,o];
      for(let j=0;j<31;j++){
        const a=j*Math.PI/31+.0035,b=(j+1)*Math.PI/31-.0035;
        const k=kl(['#865240','#985f46','#995e4a','#925744','#824f41'][j%5]);
        vlak(B,F,[steek(a,.76,.023),steek(a,.862,.023),steek(b,.862,.023),steek(b,.76,.023)],[0,0,1],k);
        vlak(B,F,[steek(a,.76,-.006),steek(a,.76,.023),steek(b,.76,.023),steek(b,.76,-.006)],[-Math.cos(a),-Math.sin(a),0],kl('#643e35'));
      }
      kist(B,F,-.746,.746,7.08,7.16,-.008,.043,wit);
      kist(B,F,-.117,.117,7.267,7.32,-.008,.047,ijzer);
      // Schuine vlaggenhouder en de lange witte mast.
      stang(F,'metaal',[0,4.66,1.04],[0,8.35,4.41],.053,wit,true);
      bol(M,F,0,8.35,4.41,.054,koper);
      bol(M,F,.06,1.39,.113,.053,koper);
    },
    noordhof(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'muurtje',true),P=bak(F,'pan',true);
      const wit=kl('#ebe7dd'),zwart=kl('#282728'),rood=kl('#8d393e'),anker=kl('#4b4239'),rvs=kl('#a3a39c');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.38);
      const lat=(p,q,r,k,ver=false)=>stang(F,'glad',p,q,r,k,ver);
      const pal=['#995f4c','#864c3e','#966253','#845440','#b78670'].map(kl);
      const boogje=(a,b,z,dz)=>{
        const m=(a+b)/2,L=b-a;
        const p=(u,v,o)=>[m+(u-.5)*(L+v*.106),z+dz*(1-(2*u-1)**2)+v*.187,o];
        vlak(M,F,[p(0,0,.032),p(1,0,.032),p(1,1,.032),p(0,1,.032)],[0,0,1],kl('#c2b7a0'));
        const n=Math.floor(L/.071)|1;
        for(let i=0;i<n;i++){
          const a=(i+.072)/n,b=(i+.93)/n;
          vlak(M,F,[p(a,0,.053),p(b,0,.053),p(b,1,.053),p(a,1,.053)],[0,0,1],pal[(i*3)%5]);
          lat(p(i/n,0,.056),p((i+1)/n,0,.056),.033,zwart,true);
        }
      };
      const luik=(x,z,h,b=.46)=>{
        const a=x-b/2,c=x+b/2,m=z+(h-z)*.336;
        blok(a,c,z,h,-.007,.085,zwart);
        const t=z+.066,y=z+(h-z)*.642;
        const r=a+.044,s=c-.044;
        vlak(M,F,[[r,t,.088],[s,t,.088],[s,y,.088],[r,y,.088]],[0,0,1],wit);
        for(const v of [t,y])vlak(M,F,[[r,v,.092],[s,v,.092],[x,m,.092],[x,m,.092]],[0,0,1],rood);
        for(let j=0;j<6;j++){
          const v=y+.138+.052*j;
          blok(r,s,v,v+.031,.084,.116,j%2?rvs:wit,D);
        }
        for(const v of [z+.093,h-.134])blok(a-.03,c+.03,v,v+.03,.094,.125,zwart,D);
        for(const j of [-1,1])bol(D,F,x+.031*j,m,.099,.017,anker,5);
      };
      if(d.zij){
        for(const x of [.323,1.978,4.745,6.459,8.298])luik(x,1,2.658,.405);
        for(const x of [2.67,4.291,5.878])luik(x,3.892,5.46,.351);
        return;
      }
      for(const x of [.692,2.512,4.281,7.237,8.865])luik(x,.816,2.527,.499);
      for(const [a,b] of [[1.077,2.19],[2.857,3.916],[7.62,8.568]]){
        boogje(a,b,2.471,.079);
        blok(a-.024,b+.024,.795,.885,-.038,.12,kl('#b3aa97'));
        blok(a,b,2.419,2.485,-.014,.033,zwart);
        blok((a+b)*.5-.091,(a+b)*.5+.091,2.463,2.502,.044,.061,rood,D);
      }
      // Witte afwerking van de wangen boven de entree.
      for(const s of [-1,1]){
        const x=5.822+s*1.011;
        const p=[x,3.911,.071],q=[x,5.446,.056],r=[x-s*.29,6.372,-2.262];
        vlak(M,F,[p,q,r,r],[s,.063,-.033],wit);
        for(let i=0;i<9;i++){
          const z=4.023+i*.151;
          lat([x+s*.008,z,.044],[x-s*(z-3.98)*.146,z,-(z-3.98)*1.17],.016,kl('#b3b0a7'));
        }
      }
      // De garage heeft twee vleugels, schuine planken en smeedijzeren gehengen.
      const m=10.545;
      boogje(9.26,11.836,2.39,.102);
      blok(9.311,11.775,.019,2.367,-.014,.022,kl('#293133'));
      for(const j of [-1,1]){
        for(let i=1;i<23;i++){
          const y=i*.156-.002;
          const p=Math.max(0,y-2.332),q=Math.min(y,1.207);
          if(q>p)lat([m+j*p,.02+y-p,.026],[m+j*q,.02+y-q,.026],.012,kl('#505657'));
        }
        for(const h of [.881,2.132]){
          const x=m+j*1.16;
          lat([x,h,.035],[x-j*.504,h,.035],.058,rvs);
          bol(D,F,x-j*.531,h,.05,.043,rvs,5);
          blok(x-.047,x+.047,h-.089,h+.103,.019,.062,rvs,D);
        }
      }
      blok(m-.021,m+.021,.009,2.38,.014,.067,wit);
      // Kroonlijsten aan weerszijden van het korte pannendak.
      for(const [a,b,z] of [[.013,4.37,3.762],[7.115,12.49,3.817],[4.918,6.721,5.318]]){
        blok(a,b,z-.202,z-.032,-.012,.351,wit);
        blok(a-.042,b+.042,z-.038,z+.022,.232,.389,zwart);
        for(let x=a+.128;x<b;x+=.64)blok(x-.037,x+.037,z-.29,z-.102,.002,.212,kl('#d8caa7'),D);
      }
      const a=4.404,b=7.186;
      for(const x of [4.739,6.879]){
        blok(x-.127,x+.127,.068,2.679,1.017,1.301,kl('#a67760'),A);
        blok(x-.174,x+.174,.036,.241,.979,1.349,kl('#8a6957'),A);
        blok(x-.176,x+.176,.215,.282,.969,1.359,kl('#bca58b'));
        blok(x-.172,x+.172,2.475,2.611,.979,1.349,kl('#c8b59b'));
      }
      const z=2.738,h=3.979,o=1.589;
      vlak(P,F,[[a,z,o],[b,z,o],[b,h,-.061],[a,h,-.061]],[0,1,.768],kl('#4f555c'),1.34);
      vlak(M,F,[[a,h-.069,-.066],[b,h-.069,-.066],[b,z-.068,o],[a,z-.068,o]],[0,-1,-.768],kl('#c7bcaa'));
      for(const x of [a,b]){
        const u=x===a?1:-1;
        vlak(M,F,[[x,z-.063,o],[x,h-.064,-.074],[x,h+.044,-.074],[x,z+.06,o]],[-u,0,0],wit);
        lat([x,z+.029,o],[x,h+.021,-.077],.069,wit,true);
      }
      blok(a,b,2.53,z-.04,1.281,1.552,wit);
      blok(a-.049,b+.052,z-.064,z+.006,1.476,1.628,zwart);
      for(let x=a+.272;x<b;x+=.59)blok(x-.047,x+.047,2.536,z-.055,1.481,1.596,kl('#d1bd95'));
      lat([7.013,.028,1.34],[7.013,z-.039,1.34],.083,wit,true);
      lantaarn(F,4.973,2.087,.196,.543);
    },
    windveren(d) {
      // Twee topgevels aan de Oostweg. Het ondervlak volgt de helling
      // en het voorvlak steekt een stukje over het pleisterwerk.
      const F=stelselVan(d),M=bak(F,'glad',true),wit=kl(d.k||'#ebe9df');
      for(const lijn of d.lijnen){
        for(let j=1;j<lijn.length;j++){
          const [a,z]=lijn[j-1],[b,h]=lijn[j],r=b-a,v=h-z,l=Math.hypot(r,v);
          const x=(d.b||.32)*v/l,y=(d.b||.32)*r/l;
          const p=[a+x*.77,z-y*.77,.271],q=[b+x*.77,h-y*.77,.271],
            u=[b-x*.23,h+y*.23,.271],w=[a-x*.23,z+y*.23,.271];
          vlak(M,F,[p,q,u,w],[0,0,1],wit);
          vlak(M,F,[[p[0],p[1],-.042],[q[0],q[1],-.042],q,p],[v,-r,0],kl('#c2bfb2'));
          vlak(M,F,[w,u,[u[0],u[1],-.062],[w[0],w[1],-.062]],[-v,r,0],kl('#9c9b95'));
          const n=Math.max(0,Math.floor(l/1.35));
          for(let k=1;k<=n;k++){
            const t=k/(n+1),s=a+r*t+x*.72,e=z+v*t-y*.72;
            kist(M,F,s-.054,s+.054,e-.138,e+.026,-.008,.132,kl('#b6b09b'));
          }
        }
      }
    },
    praathuis(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'muurtje',true),G=bak(F,'etalageruit',true);
      const wit=kl('#e4e6d9'),steen=kl('#967565'),geel=kl('#dca441'),lood=kl('#776854'),hout=kl('#876449');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.56);
      const l=d.b;
      if(d.nr===0){
        // Windmuur boven de lage kap. Het afdekprofiel ligt over de hele breedte.
        blok(-.004,l+.005,2.839,3.702,-.33,.05,steen,A);
        blok(-.029,l+.033,3.687,3.763,-.357,.069,lood);
        // Binnen langs de muur, alleen zichtbaar door het glas.
        for(const z of [.419,.446])blok(.593,2.55,z,z+.034,-.88+(z-.419)*7,-.707+(z-.419)*7,hout);
        for(const x of [.672,2.409])blok(x,x+.068,.023,.418,-.863,-.441,kl('#42443e'));
        for(const z of [.743,.868])blok(.574,2.553,z,z+.101,-.438,-.383,hout);
        return;
      }
      if(d.nr===3){
        // Het tegelplateau en het pad zijn gemeten. Zowel op de opname
        // van 2025 als die van 2026 staan twee banken aan de landzijde.
        const ijzer=kl('#55595a'),zink=kl('#8a8b85'),plank=kl('#807059');
        const H=bak(F,'hout'),T=bak(F,'beton',true);
        const peil=(x,o)=>grond(...F.kaart(x,o))-F.g;
        const vast=(A,b,r)=>bots([A.kaart(-b,-r),A.kaart(b,-r),A.kaart(b,r),A.kaart(-b,r)]);
        const plek=(x,o,hoek)=>{
          const [a,b]=F.kaart(x,o),c=Math.cos(hoek),s=Math.sin(hoek);
          const u=c*F.r[0]+s*F.n[0],v=c*F.r[1]+s*F.n[1];
          return stelsel(a,b,u,v,v,-u,grond(a,b));
        };
        for(const [x,o] of [[9.134,20.527],[15.071,20.687]]){
          const A=plek(x,o,.029);
          for(const j of [-.694,.694]){
            kist(D,A,j-.052,j+.052,-.057,.418,-.144,.165,ijzer);
            kist(D,A,j-.062,j+.062,.032,.069,-.173,.189,zink);
            kist(D,A,j-.057,j+.057,.353,.408,-.242,.234,ijzer);
            kist(D,A,j-.033,j+.033,.41,.867,.223,.275,ijzer);
          }
          for(let n=0;n<5;n++){
            const t=-.246+.096*n;
            kist(H,A,-.889,.889,.397,.447,t,t+.083,n%2?plank:kl('#736550'));
          }
          for(let n=0;n<3;n++)kist(H,A,-.889,.889,.534+n*.121,.64+n*.121,.181,.227,n===2?kl('#8d7e69'):plank);
          vast(A,.88,.231);
        }
        // Korte palen aan de rand van de bestrating. Laat het toegangspad
        // vrij. De positie en tussenafstand volgen de twee luchtbeelden.
        const palen=[];
        for(const x of [-2.428,-.592,1.311,3.23]){
          palen.push([x,2.638+.033*x],[x,-4.244+.024*x]);
        }
        for(const z of [-2.58,-.84,.85])palen.push([-2.386,z]);
        for(const [x,o] of palen){
          const z=peil(x,o),h=z+.72+.041*Math.sin(x*15+o);
          zuil(H,F,x,o,z-.081,h,.083,.074,9,kl('#806f59'),{fase:x,s:.75});
          zuil(D,F,x,o,h,h+.025,.074,.061,9,kl('#aa9c81'),{fase:x,deksel:true});
          vast(plek(x,o,0),.058,.058);
        }
        // Prefab blokken staan om het verharde veld, met een onderbreking
        // bij het T-pad naar de banken en de brede inrit aan de weg.
        const blokken=[];
        for(const x of [-2.84,.603,3.935,7.416,10.06,14.06,17.29])blokken.push([x,24.944-.044*x,-.05]);
        for(const z of [23.84,20.5,17.16,13.71,10.45])blokken.push([18.069+(z-10)*.093,z,1.493]);
        for(let i=0;i<6;i++)blokken.push([20.03+2.32*i,9.52-.565*i,-.229]);
        for(const [x,o,h] of blokken){
          const A=plek(x,o,h+.049*Math.sin(x+o)),k=kl(Math.sin(x*4)>0?'#aaa89c':'#a3a097');
          kist(T,A,-.732,.732,-.127,.606,-.355,.355,k,1.024);
          kist(T,A,-.714,.714,.603,.639,-.34,.34,kl('#bbb9ad'));
          for(let j=0;j<4;j++)for(const r of [-.17,.17])
            zuil(D,A,-.534+j*.356,r,.637,.693,.104,.099,9,k,{deksel:true});
          vast(A,.71,.344);
        }
      }
      const a=d.voet,h=d.hoogte,deur=d.nr===3||d.nr===12;
      // Schuine kanten zitten achter het voorprofiel. Kort de bovenste
      // strook telkens een fractie in zodat nergens twee vlakken samenvallen.
      const boord=(o,p,z,Z,k)=>{
        const m=d.nr===3?0:-o*.338,n=d.nr===12?l:l+o*.338;
        const r=d.nr===3?0:-p*.338,s=d.nr===12?l:l+p*.338;
        vlak(M,F,[[r,z,p],[s,z,p],[s,Z,p],[r,Z,p]],[0,0,1],k);
        vlak(M,F,[[m,Z,o],[r,Z,p],[s,Z,p],[n,Z,o]],[0,1,0],k);
        vlak(M,F,[[r,z,p],[m,z,o],[n,z,o],[s,z,p]],[0,-1,0],k);
        for(const [x,X,u] of [[m,r,-1],[n,s,1]])
          vlak(M,F,[[x,z,o],[X,z,p],[X,Z,p],[x,Z,o]],[u,0,0],k);
      };
      boord(-.023,.161,2.681,h+.022,geel);
      boord(.024,.179,h-.012,h+.04,lood);
      boord(-.02,.163,2.625,2.679,kl('#947043'));
      if(!deur)boord(-.032,.114,a-.048,a+.061,wit);
      const glas=(x,X,z,Z,k)=>{
        const r=[[x,z,-.022],[X,z,-.022],[X,Z,-.022],[x,Z,-.022]];
        vlak(G,F,r,[0,0,1],kl(k));
      };
      for(const x of [0,l])blok(x-.04,x+.04,a-.021,2.702,-.079,.066,wit);
      blok(-.005,l+.005,2.128,2.193,-.061,.041,wit);
      blok(.017,l-.02,2.581,2.675,-.08,.056,wit);
      glas(.024,l-.023,2.174,2.626,'#435151');
      if(deur){
        const x=d.nr===3?.443:l-.443;
        blok(x-.034,x+.034,a,2.648,-.078,.043,wit);
        blok(0,l,.014,.072,-.084,.055,wit);
        blok(0,l,.576,.619,-.081,.039,wit);
        blok(.04,l-.036,.07,2.134,-.103,-.041,kl('#222c32'));
        blok(x+.063,x+.097,1.074,1.312,.022,.104,lood,D);
        blok(x+.066,x+.168,1.271,1.306,.068,.115,wit,D);
      }else{
        glas(.022,l-.026,a+.032,2.157,'#95b3b1');
        blok(.025,l-.025,a-.024,a+.036,-.207,.069,wit);
      }
    },
    gevelkap(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad');
      const wit=kl('#edebe6'),zink=kl('#898a8b');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k);
      if(d.model==='rondsel13'||d.model==='rondsel9'){
        // De kapel vormt één geheel over de woningscheiding. De gemeten
        // dakvlakken zelf blijven staan achter het boeideel en de wangen.
        const glas=bak(F,'etalageruit',true),k=kl('#22232b'),rand=kl('#31323a');
        const kozijn=(a,b,z,h,o,n,luik=false,licht=false,boven=0)=>{
          const s=.067,l=(b-a)/n;
          blok(a,b,z,h,o-.113,o-.079,kl(licht?'#97948d':'#434550'));
          if(luik){
            blok(a,b,z,h,o-.057,o-.017,kl('#33343c'));
            for(let u=z+.05;u<h-.022;u+=.065)blok(a,b,u,u+.012,o-.023,o-.013,k,D);
          }else{
            // Eén glasvlak, een verdiept kozijn en de horizontale kalf.
            vlak(glas,F,[[a,z,o-.026],[b,z,o-.026],[b,h,o-.026],[a,h,o-.026]],[0,0,1],kl('#838893'));
            for(let i=1;i<n;i++)blok(a+l*i-.03,a+l*i+.03,z,h,o-.071,o+.014,k);
            if(boven)blok(a,b,boven-.03,boven+.03,o-.072,o+.02,k);
          }
          for(const [x,X] of [[a,a+s],[b-s,b]])blok(x,X,z,h,o-.091,o+.024,k);
          for(const [v,V] of [[z,z+s],[h-s,h]])blok(a,b,v,V,o-.083,o+.027,k);
          blok(a-.024,b+.024,z-.024,z+.013,o-.073,o+.069,zink);
        };
        if(d.model==='rondsel13'){
          // Zwart plaatwerk tussen de daklijsten, twee paar kozijnen
          // en de brede witte middenstijl op de gedeelde kapel.
          const a=.328,b=4.236,H=8.272;
          blok(a,b,6.53,6.783,-.747,.267,rand);
          blok(a-.03,b+.033,H-.219,H,-1.873,.292,wit);
          blok(a-.076,b+.076,H-.014,H+.027,-1.91,.331,zink);
          for(const [x,X] of [[a,.559],[2.074,2.489],[4.005,b]])blok(x,X,6.675,H-.165,-1.361,.223,wit);
          kozijn(.544,2.083,6.777,H-.211,.21,2,false,true);
          kozijn(2.476,4.015,6.777,H-.211,.21,2);
          // Het pannenstrookje ligt voor beide metingen. De dakrand
          // sprong in de oude gegevens een halve gootbreedte terug.
          blok(.009,4.575,5.984,6.219,-.143,.513,wit);
          blok(.001,4.579,6.207,6.234,-.223,.544,zink);
          const R=bak(F,'glad',true);
          for(let j=0;j<20;j++){
            const l=.028+j*.226,r=l+.228;
            vlak(R,F,[[l,6.206,.512],[r,6.206,.512],[r,6.623,.161],[l,6.623,.161]],
                 [0,.83,1],kl(['#44454a','#3e4047','#4b4c52'][j%3]));
            stang(F,'glad',[l,6.221,.524],[l,6.631,.181],.037,kl('#555760'));
          }
          blok(2.218,2.284,3.824,6.071,-.046,.049,kl('#3d3e42'),D);
        }
        if(d.model==='rondsel9'){
          // Hier raakt de meting van de kap de voorrand van de erker
          // net boven de eerste verdieping. Bekleed alleen de geknikte
          // middenstrook. Links en rechts blijven echte raamopeningen.
          const baksteen=bak(F,'muur',true),kleur=kl('#866e5f');
          const muur=(x,X,z,h,a,b)=>kist(baksteen,F,x,X,z,h,a,b,kleur,1.75);
          const A=-1.047,B=7.799,L=3.752,H=5.579;
          muur(A,B,2.949,L,-1.558,.093);
          muur(A,B,H,6.503,-1.569,.093);
          let l=A;
          for(const x of [-.876,1.493,3.854,6.171]){
            muur(l,x,L,H,-1.548,.093);
            kozijn(x,x+.95,L,H,.155,1,false,false,4.99);
            l=x+.95;
          }
          muur(l,B,L,H,-1.548,.093);
          // In het midden twee fronten over de huizen heen. Het eerste
          // wordt onderbroken door vier ruiten, rechts een dicht rolluik.
          const a=-.883,b=7.563,c=3.38,T=8.812;
          blok(a,b,6.567,7.049,-1.804,-.731,k);
          blok(a,b,T-.294,T,-2.324,-.528,rand);
          blok(a-.073,b+.059,T-.039,T+.029,-2.341,-.468,kl('#555760'));
          for(const [x,X] of [[a,a+.236],[c-.193,c+.19],[b-.224,b]]){
            blok(x,X,6.977,T-.269,-2.356,-.704,rand);
          }
          kozijn(a+.231,c-.172,7.043,T-.264,-.72,4);
          kozijn(c+.179,b-.209,7.043,T-.264,-.72,1,true);
          for(const x of [-.169,2.726])blok(x-.472,x+.472,7.621,7.656,-.769,-.699,k,D);
          // Verbind de gemeten dakrand met de voorkant van de kapel.
          blok(A,B,6.436,6.601,-1.677,.268,k);
          blok(A-.11,B+.088,6.302,6.56,-1.751,.348,wit);
          for(const [x,X] of [[-4.794,A-.098],[B+.078,11.816]]){
            blok(x,X,6.294,6.55,-1.732,-1.084,wit);
            blok(x,X,6.55,6.585,-1.747,-1.068,zink);
          }
          blok(A-.128,B+.113,6.554,6.599,-1.755,.379,zink);
          blok(-.669,7.599,2.603,2.875,-1.534,.246,k);
          blok(-.744,7.666,2.862,3.093,-1.561,.323,rand);
          blok(-.753,7.675,3.084,3.118,-1.591,.359,kl('#46474a'));
          for(const x of [-.468,7.442])blok(x-.036,x+.036,-.018,2.871,-.031,.109,zink,D);
        }
        return;
      }
      if(d.model==='spoor8'){
        // De boog met driehoekige spijlen hangt op getrapte consoles.
        // De knikken van de windveren blijven op de gemeten dakranden.
        const hout=kl('#dfd5ba'),geel=kl('#c2b59b'),steen=kl('#83594b');
        const lat=(x,z,X,Z,b,o=.249)=>{
          const u=X-x,v=Z-z,r=b*.5/Math.hypot(u,v),h=r*u,k=r*v;
          const a=[x+k,z-h,o],p=[X+k,Z-h,o],q=[X-k,Z+h,o],s=[x-k,z+h,o];
          vlak(M,F,[a,p,q,s],[0,0,1],hout);
          vlak(D,F,[[x+k,z-h,o-.061],[X+k,Z-h,o-.061],p,a],[v,-u,0],geel);
          vlak(D,F,[s,q,[X-k,Z+h,o-.061],[x-k,z+h,o-.061]],[-v,u,0],geel);
        };
        const c=3.34;
        blok(c-1.09,c+1.09,5.977,6.071,.019,.27,hout);
        blok(c-.041,c+.041,5.765,7.408,.131,.224,hout);
        for(const v of [-1,1]){
          lat(c+v*.283,6.047,c,6.341,.069);
          lat(c+v*.061,6.303,c+v*.451,6.542,.061);
          lat(c+v*.599,6.037,c+v*.467,6.531,.067);
          lat(c+v*.467,6.531,c,6.701,.073);
          const x=c+v*1.012;
          for(let j=0;j<9;j++){
            const z=5.231+j*.082;
            blok(x-.109,x+.109,z,z+.071,-.042,.059+.019*j,steen);
          }
          blok(x-.109,x+.109,5.94,5.978,-.04,.249,geel);
        }
        blok(c-.191,c+.191,5.918,5.989,.221,.28,geel);
        return;
      }
      if(['spoor22','spoor46','spoor48','spoor10'].includes(d.model)){
        if(d.model==='spoor22'){
          // De korte, gemetselde segmentboog met twee kleuren tegeltjes.
          const g=kl('#3a3632'),oker=kl('#ccac67'),donker=kl('#4b4236');
          const c=4.15,half=.634,p=(x,r)=>[c+x,5.074+.128*(1-x*x/(half*half))+r,.073];
          blok(c-half,c+half,4.962,5.087,-.03,.026,g);
          for(let i=0;i<20;i++){
            const a=(i/10-1)*half,b=a+.099*half;
            vlak(M,F,[[c+a,4.969,.044],[c+b,4.969,.044],p(b,0),p(a,0)],[0,0,1],(i%4<2)?oker:donker);
            for(let j=0;j<2;j++){
              const z=4.971+j*.043;
              blok(c+a,c+b,z,z+.044,.071,.081,(i%4<2)===(j===0)?oker:donker,D);
            }
            vlak(D,F,[p(a,0),p(b,0),p(b,.182),p(a,.182)],[0,0,1],kl(['#916353','#7c4c46','#a16e51'][i%3]));
          }
          // Eén helft achter het lichte rolgordijn. De genummerde muur
          // heeft twee raamvakken en zwarte kozijnen.
          blok(4.202,4.704,3.639,4.904,-.146,-.097,kl('#d3cec1'));
        }
        const basis=bak(F,'heg',true),blad=bak(F,'glad');
        const groen=(d.model==='spoor10'?['#5d7826','#46602b','#688334','#6a8233','#4c6227','#7c8e36']:
            ['#435323','#354926','#596229','#677635','#344925','#455b27']).map(x=>kl(x));
        let zaad=22415;
        const r=()=>((zaad=zaad*16807%2147483647)/2147483647);
        // Klimop volgt de geknikte daklijn. Een grillig blijvend vlak
        // geeft op afstand de omtrek. Losse bladeren alleen van dichtbij.
        const twijg=(a,z,b,h,b0,b1,o,n)=>{
          const dx=b-a,dy=h-z,l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l;
          let links,rechts;
          for(let i=0;i<=n;i++){
            const t=i/n,w=(b0*(1-t)+b1*t)*(.82+r()*.33),x=a+t*dx,y=z+t*dy;
            const L=[x+nx*w,y+ny*w,o+.023*r()],R=[x-nx*w,y-ny*w,o+.023*r()];
            if(i)vlak(basis,F,[links,rechts,R,L],[0,.2,1],groen[(i+2)%3]);
            links=L;rechts=R;
            for(let j=0;j<(d.model==='spoor22'?7+30*w:4+17*w);j++){
              const u=(r()-.5)*.24,v=(r()-.5)*w*2.35;
              const X=x+nx*v+u*dx/l,Z=y+ny*v+u*dy/l,H=o+.034+r()*.118;
              const s=.044+r()*.046,al=r()*3.77-.37;
              const f=Math.cos(al)*s,g=Math.sin(al)*s;
              vlak(blad,F,[[X-f,Z-g,H],[X+.61*g,Z-.61*f,H+.033],
                           [X+f,Z+g,H-.019],[X-.61*g,Z+.61*f,H+.014]],
                          [f*.83/s,.16+g*.57/s,1],groen[(r()*groen.length)|0]);
            }
          }
        };
        if(d.model==='spoor48'){
          twijg(4.14,.11,4.36,3.519,.307,.211,.119,18);
          twijg(3.923,.36,4.009,3.491,.197,.159,.097,15);
          twijg(4.242,1.849,5.24,2.762,.162,.13,.116,9);
          twijg(4.298,1.756,4.594,3.461,.221,.112,.156,9);
          twijg(4.204,1.903,3.286,2.763,.137,.109,.13,9);
          twijg(2.697,1.47,2.821,3.688,.113,.046,.09,13);
          twijg(2.756,2.387,1.918,2.593,.062,.025,.113,7);
          twijg(2.787,2.559,5.897,2.698,.091,.022,.099,17);
          twijg(5.169,.491,5.061,2.766,.142,.06,.113,12);
          return;
        }
        if(d.model==='spoor46'){
          twijg(3.227,.14,3.291,2.604,.19,.104,.129,12);
          twijg(3.302,.44,3.594,2.401,.079,.095,.102,11);
          twijg(3.244,1.229,2.802,2.371,.139,.032,.123,7);
          return;
        }
        if(d.model==='spoor10'){
          // De baksteen springt links 27 cm terug, vlak achter de klimop.
          for(let j=0;j<11;j++){
            const x=2.731+j*.437,z=j<4?.243:.665+r()*.431;
            const o=j===0?.178:.398+r()*.052;
            twijg(x,z,x+r()*.1-.062,3.282+r()*.203,.271,.292,o,13);
          }
          twijg(3.04,3.222,6.984,3.335,.197,.153,.487,20);
          twijg(6.464,2.381,7.527,1.358,.126,.055,.473,6);
          return;
        }
        twijg(.167,.013,.73,4.585,.45,.622,.154,17);
        twijg(.671,4.265,1.281,5.026,.568,.399,.296,7);
        twijg(1.088,4.979,4.062,6.665,.474,.213,.308,19);
        twijg(4.142,6.67,6.743,5.139,.152,.219,.306,17);
        twijg(6.626,5.178,7.127,3.805,.221,.597,.189,9);
        twijg(7.145,3.985,8.107,.046,.73,1.005,.147,21);
        twijg(6.828,.051,6.329,3.614,.63,.162,.126,15);
        twijg(6.37,3.074,5.265,5.045,.109,.024,.094,12);
        twijg(6.407,3.101,5.915,5.056,.116,.032,.087,11);
        return;
      }
      if(d.model==='spoor24'){
        // Twee gelijkvormige kleine kapellen op het steile voorvlak.
        // De achterste uiteinden verdwijnen in het bestaande dakvlak.
        const gl=bak(F,'etalageruit',true),grijs=kl('#505157');
        for(const x of [2.242,5.181]){
          const a=x-.49,b=x+.49,z=5.125,h=6.185,o=-.348;
          blok(a,b,z,h,-1.192,o-.08,grijs);
          blok(a-.028,b+.028,z-.061,z+.072,-.617,o+.065,wit);
          for(const X of [a+.006,b-.006])blok(X-.066,X+.066,z,h,-1.185,o+.028,wit);
          blok(a,b,h-.146,h,-1.19,o+.046,wit);
          blok(a+.051,b-.051,z+.064,h-.127,o-.082,o-.044,kl('#6d727c'));
          vlak(gl,F,[[a+.063,z+.071,o-.011],[b-.063,z+.071,o-.011],
                     [b-.063,h-.135,o-.011],[a+.063,h-.135,o-.011]],[0,0,1],kl('#838487'));
          blok(x-.018,x+.018,z+.067,h-.121,o-.046,o+.013,wit,D);
          const L=[a-.077,h-.014,o+.067],R=[b+.077,h-.014,o+.067],T=[x,h+.434,o+.07];
          vlak(M,F,[L,R,T,T],[0,0,1],wit);
          const n=[T[0],T[1],-1.491];
          vlak(M,F,[L,T,n,[L[0],L[1],-1.491]],[-.75,1,0],grijs);
          vlak(M,F,[T,R,[R[0],R[1],-1.491],n],[.75,1,0],grijs);
          for(const Y of [L,R])stang(F,'glad',Y,T,.072,zink,true);
        }
        return;
      }
      if(d.model==='spoor26'){
        const hout=bak(F,'hout',true),zwart=kl('#22212c'),ijzer=kl('#191923');
        for(const x of [...d.ramen,d.voordeur]){
          const b=x===d.voordeur ? .58:.565,z=x===d.voordeur?2.827:2.797;
          for(let j=0;j<12;j++){
            const punt=(t,k)=>[x+b*(t*2-1),z+.108*(1-(t*2-1)**2)+k,.038];
            const a=j/12,u=(j+1)/12;
            vlak(M,F,[punt(a,0),punt(u,0),punt(u,.063),punt(a,.063)],[0,0,1],wit);
            vlak(D,F,[punt(a,.065),punt(u,.065),punt(u,.081),punt(a,.081)],[0,0,1],kl('#9c988f'));
          }
          if(x!==d.voordeur)blok(x-.61,x+.61,.765,.832,-.093,.124,zink,D);
        }
        // Op elk paar ramen zitten drie open luiken met licht gebogen kop.
        for(const [a,b] of [[d.ramen[0],d.ramen[1]],[d.ramen[2],d.ramen[3]]]){
          for(const [l,u,v] of [[a-1.218,a-.572,-1],[a+.589,b-.589,0],[b+.572,b+1.213,1]]){
            const t=.813;
            blok(l,u,t,2.781,.015,.077,zwart);
            for(let i=0;i<7;i++){
              const x=l+(u-l)*i/7,X=l+(u-l)*(i+1)/7;
              const h=p=>2.798+.114*(1-(v>0?1-p:v<0?p:2*p-1)**2);
              vlak(hout,F,[[x,t,.079],[X-.004,t,.079],[X-.004,h((i+1)/7),.079],[x,h(i/7),.079]],
                          [0,0,1],zwart);
            }
            for(const z of [.968,1.821,2.591]){
              blok(l-.007,u+.013,z,z+.027,.079,.098,ijzer,D);
              const x=v===-1?u:l;
              blok(x-.025,x+.021,z-.019,z+.049,.088,.112,ijzer,D);
            }
          }
        }
        return;
      }
      if(d.model==='doel4'){
        // De ronde kruissponning, twee ventilatieroosters en een
        // vierkante kast onder de rechter dakhelling.
        const x=5.166,z=4.865,r=.448,binnen=.372;
        const ring=kl('#bebeb7'),achter=kl('#9ca6ad');
        const p=(a,h,o)=>[x+Math.cos(a)*h,z+Math.sin(a)*h,o];
        for(let j=0;j<28;j++){
          const a=Math.PI*j/14,b=Math.PI*(j+1)/14;
          vlak(M,F,[p(a,binnen,.046),p(a,r,.046),p(b,r,.046),p(b,binnen,.046)],[0,0,1],ring);
          vlak(D,F,[p(a,binnen,.012),p(a,binnen,.046),p(b,binnen,.046),p(b,binnen,.012)],
               [-Math.cos(a),-Math.sin(a),.2],kl('#787c80'));
          vlak(M,F,[p(a,.006,.014),p(a,binnen,.014),p(b,binnen,.014),p(b,.006,.014)],[0,0,1],achter);
        }
        blok(x-.019,x+.019,z-binnen,z+binnen,.017,.041,ring);
        blok(x-binnen,x+binnen,z-.019,z+.019,.016,.043,ring);
        blok(9.063,9.481,2.788,3.192,-.027,.046,kl('#b7b6ac'));
        for(let i=0;i<8;i++){
          const z=2.86+i*.032;
          blok(9.138,9.402,z,z+.016,.045,.066,kl('#e4e3dc'),D);
        }
        blok(7.561,7.828,4.611,4.857,-.025,.051,kl('#a5a29c'));
        blok(7.617,7.776,4.657,4.813,.052,.061,kl('#414248'),D);
        return;
      }
      if(d.model==='doel11'){
        // Klein glas-in-loodmotief boven de donkere onderruit.
        const lood=kl('#7f7869');
        for(let j=0;j<4;j++){
          const x=1.676+j*.799;
          for(let k=0;k<4;k++){
            const l=x+k*.162,r=l+.162,t=1.753,b=1.981;
            for(const z of [1.764,1.951])blok(l,r,z,z+.009,-.083,-.066,lood,D);
            for(const h of [t,b]){
              const v=h===t?1.876:1.858;
              stang(F,'glad',[l,h,-.073],[l+.076,v,-.073],.007,lood);
              stang(F,'glad',[l+.076,v,-.073],[r,h,-.073],.007,lood);
            }
          }
        }
        return;
      }
      if(d.model==='doelkap'){
        // De losse dakmetingen blijven staan. De voorlijst verenigt
        // de kappen over de woningscheiding in één raamwerk.
        const vloer=d.z+.083,top=d.z+d.h-.189,l=-d.b/2,r=-l,rand=kl(d.k);
        const glas=bak(F,'etalageruit',true);
        blok(l-.057,r+.057,top,top+.183,-.174,.143,rand);
        blok(l-.072,r+.072,top+.175,top+.203,-.182,.174,zink);
        blok(l-.025,r+.025,vloer-.094,vloer+.03,-.138,.102,wit);
        blok(l,r,vloer,top,-.072,.043,kl('#55595a'));
        let vorige=l;
        for(const [a,b,k,luik,enkel] of d.ramen){
          const koz=kl(k),m=(a+b)*.5;
          if(a>vorige)blok(vorige,a,vloer,top,.048,.115,wit);
          vlak(glas,F,[[a,vloer,.069],[b,vloer,.069],[b,top,.069],[a,top,.069]],
               [0,0,1],kl(luik?'#9d9990':'#838892'));
          if(luik){
            for(let z=vloer+.11;z<top-.079;z+=.064)blok(a+.031,b-.031,z,z+.017,.071,.085,kl('#b1b1a9'),D);
          }
          for(const [x,X] of [[a,a+.066],...(enkel?[]:[[m-.04,m+.04]]),[b-.066,b]])
            blok(x,X,vloer,top,.067,.137,koz);
          for(const [z,Z] of [[vloer,vloer+.069],[top-.062,top]])
            blok(a,b,z,Z,.068,.142,koz);
          vorige=b;
        }
        if(vorige<r)blok(vorige,r,vloer,top,.048,.115,wit);
        return;
      }
      if(d.model==='friso32'){
        // De markies van de rechter beuk is uitgezet. De boog van het
        // doek, de zijwangen en de korte geschulpte rand zijn apart.
        const groen=kl('#285047'),doek=kl('#e4e0d1'),zwart=kl('#292a30');
        const l=2.906,r=5.047,z=2.174,u=.069,hoog=.996,diep=.978;
        const p=(x,a)=>[x,z+hoog*Math.cos(a),u+diep*Math.sin(a)];
        const boog=i=>Math.PI*i/16;
        blok(l-.037,r+.037,z+hoog,z+hoog+.067,-.032,.178,zwart);
        for(let i=0;i<8;i++){
          const a=boog(i),b=boog(i+1),t=(a+b)*.5;
          for(let j=0;j<21;j++){
            const x=l+(r-l)*j/21,X=l+(r-l)*(j+1)/21,k=j%2?doek:groen;
            const q=[p(x,b),p(X,b),p(X,a),p(x,a)];
            vlak(M,F,q,[0,Math.cos(t),Math.sin(t)],k);
            vlak(D,F,q.slice().reverse(),[0,-Math.cos(t),-Math.sin(t)],k);
            if(i===7){
              const e=u+diep,m=(x+X)/2;
              vlak(M,F,[[x,z-.071,e],[m,z-.097,e],[m,z,e],[x,z,e]],[0,0,1],k);
              vlak(M,F,[[m,z-.097,e],[X,z-.071,e],[X,z,e],[m,z,e]],[0,0,1],k);
            }
          }
          for(const [x,n] of [[l,-1],[r,1]]){
            const q=[p(x,a),p(x,b),[x,z+.028*Math.cos(b),u+.028*Math.sin(b)],
                     [x,z+.028*Math.cos(a),u+.028*Math.sin(a)]];
            vlak(M,F,n===1?q:q.slice().reverse(),[n,0,0],doek);
            if(i%2===0)stang(F,'glad',[x+n*.007,z,u],p(x+n*.007,a),.014,groen);
          }
        }
        // Kleine donkere voorste kapel uit het straatbeeld. Het
        // achterdak heeft een ander, afzonderlijk gemeten exemplaar.
        const glas=bak(F,'etalageruit',true);
        blok(2.124,4.437,4.739,5.867,-1.022,-.388,zwart);
        blok(2.031,4.531,5.813,5.989,-1.924,-.157,zwart);
        blok(2.015,4.547,5.974,6.014,-1.931,-.141,zink);
        for(const [x,X] of [[2.124,2.214],[4.342,4.437]]){
          blok(x,X,4.686,5.826,-1.876,-.246,zwart);
        }
        vlak(glas,F,[[2.209,4.783,-.277],[4.351,4.783,-.277],[4.351,5.801,-.277],
             [2.209,5.801,-.277]],[0,0,1],kl('#93969d'));
        for(const x of [2.188,3.239,4.287])blok(x,x+.079,4.718,5.83,-.349,-.203,zwart);
        blok(2.118,4.439,4.679,4.799,-.391,-.188,zwart);
        return;
      }
      if(d.model==='friso49'){
        // De donkere poort is breder dan de loopdeur uit de oude
        // lezing. Drie doorlopende panelen met elk één hoog venster.
        const k=kl('#25262e'),rand=kl('#383943'),glas=bak(F,'etalageruit',true);
        const a=9.736,b=12.781,h=2.868;
        blok(a-.019,b+.023,.011,h,-.073,-.005,k);
        for(let i=0;i<3;i++){
          const x=a+i*(b-a)/3,X=x+(b-a)/3;
          for(let j=0;j<12;j++){
            const y=.047+j*.229;
            blok(x+.013,X-.012,y,y+.222,-.006,.016,k,D);
          }
          blok(x+.116,X-.116,1.66,2.047,.017,.041,rand);
          vlak(glas,F,[[x+.157,1.707,.044],[X-.157,1.707,.044],[X-.157,2.011,.044],
               [x+.157,2.011,.044]],[0,0,1],kl('#64646d'));
        }
        blok(a+1.062,a+1.086,.929,1.159,.019,.067,zink);
        blok(a+1.078,a+1.218,1.109,1.138,.061,.099,zink);
        return;
      }
      if(d.model==='klaxovlag'){
        // De gele gevelvlag aan de schuine mast rechts van de poort.
        // Hetzelfde getekende merkvak wordt voor beide zijden gebruikt.
        const vlag=vakBord({beeld:'klaxo',b:.834,h:.442,ppm:168});
        const stok=kl('#d9d5c9');
        blok(-.057,.064,2.038,2.215,-.034,.092,zink);
        stang(F,'metaal',[0,2.107,.046],[-.173,3.737,.791],.023,stok,true);
        const punt=(t,z,o)=>[-.167+.64*t+.042*z,3.635-.409*z-.169*t,
                                .754-.187*z+.334*t+.051*Math.sin(t*7.9)+o];
        for(let i=0;i<6;i++){
          const a=i/6,b=(i+1)/6;
          prent(F,[punt(a,1,.004),punt(b,1,.004),punt(b,0,.004),punt(a,0,.004)],
                [-.53,-.42,1],vlag,[a,b],true);
          prent(F,[punt(b,1,-.004),punt(a,1,-.004),punt(a,0,-.004),punt(b,0,-.004)],
                [.53,.42,-1],vlag,[1-b,1-a],true);
        }
        return;
      }

      if(d.model==='kerkpolder9'){
        // De schacht is over de volle hoogte gemetseld zoals de kopgevel.
        const m=bak(F,'muur',true),kleur=kl('#99735a');
        kist(m,F,1.598,2.656,.035,7.764,-.326,.24,kleur,1.75);
        kist(m,F,1.597,2.652,5.733,7.764,-.689,-.143,kleur,1.75);
        return;
      }
      if(d.model==='morlokapel'){
        // De fotolijst volgt het kopvlak van de gemeten kap. De
        // beschieting naar achter loopt terug tot in de dakhelling.
        const glas=bak(F,'etalageruit',true),k=kl(d.k),om=kl(d.om),lijst=kl(d.lijst);
        const a=d.a,b=d.b,z=d.z,h=d.h,o=d.voorsprong,top=h-.158;
        blok(a,b,z,top,o-.144,o-.042,kl('#424142'));
        for(const x of [a,b-.084])blok(x,x+.084,z,h-.077,o-d.diep,o+.057,om);
        blok(a-.074,b+.074,top,h-.028,o-d.diep,o+.158,lijst);
        blok(a-.086,b+.086,h-.031,h,o-d.diep,o+.174,zink);
        blok(a-.046,b+.044,z-.041,z+.044,o-.241,o+.129,om);
        const s=(b-a-.157)/d.vakken;
        for(let j=0;j<d.vakken;j++){
          const x=a+.079+j*s,L=x+s;
          vlak(glas,F,[[x,z,o+.012],[L,z,o+.012],[L,top,o+.012],[x,top,o+.012]],[0,0,1],kl('#838993'));
          if(d.rol){
            const laag=z+(top-z)*(1-d.rol);
            blok(x+.037,L-.035,laag,top-.036,o+.014,o+.049,kl(d.luik));
            for(let u=laag+.047;u<top-.079;u+=.068)
              blok(x+.037,L-.035,u,u+.012,o+.048,o+.053,kl('#9c9b96'),D);
          }
          blok(x-.008,x+.046,z,top,o+.021,o+.097,k);
          blok(L-.047,L+.007,z,top,o+.02,o+.096,k);
          for(const y of [z+.021,top-.067])blok(x,L,y,y+.059,o+.018,o+.093,k);
        }
        return;
      }
      if(d.model==='morlo39'){
        const m=bak(F,'muur',true),steen=kl('#97725c');
        kist(m,F,3.257,3.938,3.164,7.157,-1.647,-.341,steen,1.75);
        blok(3.128,4.068,7.152,7.224,-1.764,-.217,kl('#35363b'));
        for(const z of [5.719,5.946,6.458,6.682]){
          const x=z<6.21?3.238:3.553;
          blok(x,x+.403,z,z+.066,-.356,-.274,kl('#795848'),D);
        }
        return;
      }
      if(d.model==='morlo55'){
        // De losse vlinders zijn boven de witte muur gevouwen.
        const brons=kl('#704733'),donker=kl('#4b3023');
        for(const [x,z,r,a] of [[3.351,2.132,.131,.28],[3.576,1.997,.11,-.31],
              [3.318,1.924,.068,.51],[3.472,1.852,.096,.31],[3.693,1.831,.077,-.16]]){
          const p=(u,v,o)=>[x+r*(Math.cos(a)*u-Math.sin(a)*v),
                            z+r*(Math.sin(a)*u+Math.cos(a)*v),.057+r*o];
          for(const j of [-1,1]){
            const q=[p(.034*j,.027,0),p(.984*j,.553,.442),p(.739*j,.954,.511),p(0,.307,0)];
            const v=[p(.021*j,-.352,0),p(.566*j,-.533,.23),p(.813*j,-.128,.33),q[0]];
            vlak(D,F,j<0?q.reverse():q,[-j*.45,.09,1],brons);
            vlak(D,F,j<0?v.reverse():v,[-j*.26,.17,1],donker);
          }
          stang(F,'metaal',p(0,-.483,0),p(0,.449,0),.009,donker);
        }
        return;
      }
      if(d.model==='kerse8'){
        // De uitvalarmen houden het gestreepte doek vlak. Het
        // afhangende randje heeft per baan een afgeronde onderkant.
        const blauw=kl('#426579'),doek=kl('#edebdf'),onder=kl('#bfc0b6');
        const a=.313,b=3.754,z=2.982,h=2.195,u=1.189,s=(b-a)/29;
        blok(a-.046,b+.057,z-.034,z+.119,-.042,.149,wit);
        blok(a-.027,b+.024,h-.038,h+.046,u-.088,u+.039,wit);
        for(let i=0;i<29;i++){
          const x=a+i*s,y=x+s,k=i%2?blauw:doek;
          vlak(M,F,[[x,h,u],[y,h,u],[y,z,.111],[x,z,.111]],[0,.82,.57],k);
          vlak(M,F,[[x,h-.168,u+.031],[y,h-.168,u+.031],[y,h,u+.031],[x,h,u+.031]],
               [0,0,1],k);
          vlak(D,F,[[x+.022,h-.201,u+.031],[y-.022,h-.201,u+.031],
                    [y,h-.168,u+.031],[x,h-.168,u+.031]],[0,0,1],k);
        }
        vlak(M,F,[[b,h-.012,u],[a,h-.012,u],[a,z-.012,.111],[b,z-.012,.111]],[0,-.82,-.57],onder);
        for(const x of [a+.047,b-.047]){
          stang(F,'metaal',[x,1.56,.082],[x,h-.014,u-.054],.024,zink,true);
          blok(x-.034,x+.034,1.464,1.678,.013,.126,zink);
        }
        return;
      }
      if(d.model==='kerse20f'){
        // Alleen van dichtbij is de verweerde verf van de kanteldeur zichtbaar.
        const blank=kl('#a9a699'),grijs=kl('#767d79');
        for(let j=0;j<26;j++){
          const x=.384+j*.081,o=-.071,h=2.033;
          const val=.113+.237*(1+Math.sin(j*3.13+j*.16))+.098*Math.cos(j*.81);
          vlak(D,F,[[x+.011,h-val,o],[x+.026,h-val+.061,o],
                    [x+.041,h,o],[x,h,o]],[0,0,1],j%4?blank:grijs);
          const z=.269+.688*(1+Math.cos(j*2.7));
          vlak(D,F,[[x+.041,z,o],[x+.051,z+.019,o],[x+.061,z+.11,o],[x+.046,z+.099,o]],
               [0,0,1],j%3?grijs:blank);
        }
        return;
      }
      if(d.model==='rosier3'){
        // De kapellen van de twee woningen zijn op verschillende
        // wijze ingemeten. Dezelfde kozijnindeling past in beide.
        const x=d.x,X=d.X,z=d.z,Z=d.Z,b=X-x,voor=.118,glas=bak(F,'etalageruit',true);
        const licht=kl('#e3e3da'),grijs=kl('#a3a6a6');
        blok(x,X,z,Z-.197,-.217,voor-.016,licht);
        blok(x-.11,X+.104,Z-.261,Z-.036,-1.521,.253,wit);
        blok(x-.121,X+.12,Z-.042,Z,-1.516,.268,zink);
        for(const y of [x,X-.089])blok(y,y+.089,z,Z-.041,-1.526,.124,licht);
        const onder=z+.19,top=Z-.284;
        for(const [a,q] of [[.055,.279],[.296,.521],[.689,.915]]){
          const l=x+b*a,r=x+b*q,m=(l+r)/2;
          blok(l-.031,r+.035,onder-.058,top+.035,.099,.149,grijs);
          vlak(glas,F,[[l,onder,.154],[r,onder,.154],[r,top,.154],[l,top,.154]],
               [0,0,1],kl('#838993'));
          for(const [h,H] of [[l,l+.057],[m-.014,m+.014],[r-.057,r]])
            blok(h,H,onder,top,.153,.201,wit);
          for(const y of [onder,top-.062])blok(l,r,y,y+.062,.154,.203,wit);
          const f=onder+(top-onder)*.537;
          blok(l,r,f-.016,f+.016,.154,.184,wit,D);
        }
        blok(x-.024,X+.018,z+.084,z+.172,.013,.224,wit);
        return;
      }
      if(d.model==='rosierboog'){
        // De boog boven het garageblad bestaat uit wigvormige stenen.
        // De lichte vulling volgt precies de onderzijde tot de bovendorpel.
        const {x,X,z,h}=d,b=(X-x)/2,m=x+b,r=(b*b+h*h)/(2*h),a=Math.asin(b/r);
        const steen=kl(d.k),lint=kl(d.voeg),blad=kl(d.blad),q=z+h-r;
        const punt=(u,R,v)=>[m+Math.sin(u)*R,q+Math.cos(u)*R,v];
        const stap=2*a/d.n;
        for(let i=0;i<d.n;i++){
          const l=-a+i*stap,L=l+stap,A=punt(l,r,.024),B=punt(L,r,.024);
          vlak(M,F,[[A[0],z-.057,.019],[B[0],z-.057,.019],B,A],[0,0,1],blad);
          vlak(M,F,[A,B,punt(L,r+.202,.024),punt(l,r+.202,.024)],[0,0,1],lint);
          {
            const u=l+.031*stap,v=L-.042*stap;
            vlak(M,F,[punt(u,r,.039),punt(v,r,.039),punt(v,r+.194,.039),punt(u,r+.194,.039)],
                 [0,0,1],steen);
          }
          vlak(D,F,[punt(l,r,.019),punt(L,r,.019),punt(L,r,.041),punt(l,r,.041)],
               [0,-1,0],lint);
        }
        return;
      }
      if(d.model==='rosier33'){
        // De ronde goot ligt om de bestaande vijf gemeten zijden
        // van de toren. De pannendakvlakken blijven ongewijzigd.
        const m=6.779,q=1.181,steen=kl('#b7a58b'),lijst=kl('#cab18a');
        const t=(a,r,z)=>[m+r*Math.sin(a),z,q+r*Math.cos(a)];
        const n=48,s=Math.PI*2/n;
        for(let i=0;i<n;i++){
          const a=i*s,b=(i+1)*s,u=(a+b)*.5,v=[Math.sin(u),0,Math.cos(u)];
          const vlakje=(r,z,R,Z,k,norm=v)=>vlak(M,F,[t(a,r,z),t(b,r,z),t(b,R,Z),t(a,R,Z)],norm,k);
          vlakje(1.961,5.857,2.426,5.857,lijst,[0,-1,0]);
          vlakje(2.426,5.857,2.459,5.929,lijst);
          vlakje(2.461,5.927,2.522,5.965,zink);
          vlakje(2.522,5.963,2.524,6.037,zink);
          vlakje(2.524,6.037,1.975,6.037,steen,[0,1,0]);
          const p=t(a+.013,2.268,5.699),P=t(b-.013,2.268,5.699);
          vlak(D,F,[p,P,t(b-.013,2.268,5.824),t(a+.013,2.268,5.824)],v,steen);
          vlak(D,F,[p,t(a+.013,2.033,5.701),t(b-.013,2.033,5.701),P],[0,-1,0],steen);
        }
        return;
      }
      if(d.model==='rosier35'){
        const blad=[kl('#435226'),kl('#394822'),kl('#293920')];
        const bloem=[kl('#8d2327'),kl('#bc3635'),kl('#a12721')];
        for(const m of d.midden){
          blok(m-.515,m+.515,3.512,3.666,.055,.288,kl('#2c3330'));
          blok(m-.533,m+.533,3.638,3.68,.041,.308,kl('#38433a'));
          for(let j=0;j<14;j++){
            const x=m-.485+j*.073,z=3.649+.046*Math.sin(2.55*j),o=.267+.041*Math.cos(j*2.7);
            vlak(D,F,[[x-.073,z-.071,o+.126],[x+.046,z-.032,o+.132],
                 [x+.097,z+.144,o-.04],[x-.025,z+.129,o-.027]],[0,.71,.71],blad[j%3]);
            if(j%3!==2)vlak(D,F,[[x-.037,z+.085,o+.051],[x+.034,z+.094,o+.051],
                 [x+.022,z+.169,o],[x-.049,z+.142,o]],[0,.52,.85],bloem[j%3]);
          }
        }
        return;
      }
      if(d.model==='rosiernok'){
        // De terracotta pironnen zijn kleine losse ornamenten op
        // de uiteinden van de gemeten nokken.
        const k=kl(d.k);
        for(const [x,y,z] of d.toppen){
          const p=(a,r,h)=>[x+r*Math.sin(a),z+h,y+r*Math.cos(a)];
          let r=.121,h=-.108;
          for(const [R,H] of [[.102,.062],[.046,.107],[.084,.161],[.049,.234],[.016,.299]]){
            for(let i=0;i<8;i++){
              const a=i*Math.PI/4,b=a+Math.PI/4,c=(a+b)*.5;
              vlak(D,F,[p(a,r,h),p(b,r,h),p(b,R,H),p(a,R,H)],
                   [Math.sin(c),(r-R)/(H-h),Math.cos(c)],k);
            }
            r=R;h=H;
          }
        }
        return;
      }
      if(d.model==='rosierkrul'){
        const k=kl('#5d4939');
        for(let i=0;i<4;i++){
          const x=.816+i*.154;
          const p=u=>[x-.061*Math.cos(u)+.015*Math.sin(u),1.49+.061*Math.sin(u),.043];
          for(let j=0;j<9;j++)stang(F,'metaal',p(j*.59),p((j+1)*.59),.014,k);
          stang(F,'metaal',p(5.31),[x+.136,1.483,.042],.013,k);
        }
        return;
      }
      if(d.model==='water15'){
        // De vellingdelen volgen de beide dakvlakken tot de nok.
        const vlakdeel=kl('#e4dfd4'),groef=kl('#aaa598');
        const x=3.281,z=5.121,h=7.806,a=1.843;
        for(const kant of [-1,1]){
          const p=(s,Z,o)=>[x+kant*s,Z,o];
          const helft=(q,k)=>vlak(M,F,kant>0?q:q.reverse(),[0,0,1],k);
          helft([p(0,z,.096),p(a,z,.096),p(0,h,.096),p(0,h,.096)],vlakdeel);
          for(let j=1;j<11;j++){
            const l=a*j/11,H=z+(h-z)*j/11;
            helft([p(l-.017,z,.107),p(l,z,.107),p(0,H,.107),p(0,H-.023,.107)],groef);
          }
          vlak(D,F,[p(a,z,-.022),p(a,z,.096),p(0,h,.096),p(0,h,-.022)],
               [kant*.81,.59,0],vlakdeel);
        }
        blok(x-a,x+a,z-.063,z+.028,-.047,.149,wit);
        return;
      }
      if(d.model==='waterdoek'){
        // Opgerolde gestreepte markiezen. De korte stroken stof met
        // contrasterende randen lopen door op de zijlatten.
        const a=d.a,b=d.b,z=d.z,o=.221,k=kl(d.k),s=(b-a)/d.n;
        blok(a-.046,b+.051,z+.024,z+.111,-.051,.193,kl(d.om));
        for(let i=0;i<d.n;i++){
          const x=a+i*s,K=i%2?k:wit;
          vlak(M,F,[[x,z-.023,o],[x+s,z-.023,o],[x+s,z+.039,.094],[x,z+.039,.094]],
               [0,.9,.42],K);
          vlak(M,F,[[x,z-.088,o],[x+s,z-.088,o],[x+s,z-.022,o],[x,z-.022,o]],[0,0,1],K);
          vlak(D,F,[[x,z-.086,o],[x+s*.5,z-.118,o+.009],[x+s,z-.086,o],
                    [x+s,z-.063,o]],[0,0,1],K);
        }
        for(const x of [a,b-.053]){
          blok(x-.008,x+.061,z-.616,z+.023,.023,.102,kl(d.om));
          for(let i=0;i<6;i++)blok(x,x+.05,z-.611+.102*i,z-.508+.102*i,.101,.161,i%2?k:wit,D);
        }
        return;
      }
      if(d.model==='water25'){
        const hout=kl('#776554'),donker=kl('#443b34'),dak=kl('#524942');
        const a=.016,b=2.984,z=2.449,h=3.16,u=4.149;
        const p=(x,y,k=0)=>[x,z+(h-z)*(x-a)/(b-a)+k,y];
        vlak(M,F,[p(a,u),p(b,u),p(b,-.093),p(a,-.093)],[-.232,.975,0],dak);
        vlak(M,F,[p(a,-.093,-.061),p(b,-.093,-.061),p(b,u,-.061),p(a,u,-.061)],
             [.232,-.975,0],donker);
        for(let i=0;i<4;i++){
          const v=u-i*1.347;
          vlak(M,F,[p(a,v,-.172),p(b,v,-.172),p(b,v),p(a,v)],[0,0,1],hout);
          vlak(M,F,[p(a,v-.106,-.172),p(b,v-.106,-.172),p(b,v,-.172),p(a,v,-.172)],
               [.232,-.975,0],hout);
        }
        for(const y of [.172,u-.142])blok(a+.034,a+.147,.012,z-.094,y-.047,y+.047,hout);
        blok(a,a+.12,z-.185,z+.056,-.051,u+.036,donker);
        blok(b-.12,b,h-.174,h+.06,-.051,u+.026,hout);
        return;
      }
      if(d.model==='kraaiergolf'){
        // De langsrand van de doorlopende golfplaat. Alleen de
        // laatste centimeters voor de gemeten dakrand zijn zichtbaar.
        const n=Math.round(d.l/.178)*6,h=d.z,k=kl('#918f81'),rand=kl('#5d5a50');
        const p=(j,o,z)=>[d.l*j/n,h+.022*Math.sin(j*Math.PI/3)-.11*o+z,o];
        for(let i=0;i<n;i++){
          vlak(D,F,[p(i,.152,0),p(i+1,.152,0),p(i+1,-.068,0),p(i,-.068,0)],
               [-.55*Math.cos((i+.5)*Math.PI/3),1,.11],k);
          vlak(D,F,[p(i,.152,-.019),p(i+1,.152,-.019),p(i+1,.152,0),p(i,.152,0)],
               [0,0,1],rand);
        }
        return;
      }
      if(d.model==='kraaierrek'){
        const hout=kl('#77543d'),r=d.x+d.b;
        for(const x of [d.x,r-.039])blok(x,x+.039,.343,2.184,.021,.081,hout);
        for(const z of [.338,2.146])blok(d.x,r,z,z+.043,.026,.092,hout);
        for(const j of [1,-1]){
          const punt=(u,z)=>[j>0?d.x+u:r-u,z,j>0?.066:.091];
          for(let s=.441-d.b;s<2.113;s+=.238){
            const a=Math.max(0,.375-s),b=Math.min(d.b,2.152-s);
            if(b-a>.043)stang(F,'glad',punt(a,s+a),punt(b,s+b),.021,hout);
          }
        }
        return;
      }
      if(d.model==='mees4'){
        // De boeiboorden blijven in de helling van beide dakvlakken.
        const rand=(a,b,z,h,o,u,k)=>{
          const p=(x,Y,V)=>[x,Y+(h-z)*(x-a)/(b-a),V];
          vlak(M,F,[p(a,z,o),p(b,z,o),p(b,z,u),p(a,z,u)],[0,1,0],k);
          vlak(M,F,[p(b,z-.164,o),p(a,z-.164,o),p(a,z-.164,u),p(b,z-.164,u)],[0,-1,0],kl('#595b60'));
          vlak(M,F,[p(a,z-.164,o),p(b,z-.164,o),p(b,z,o),p(a,z,o)],[0,0,1],k);
          for(const [x,n] of [[a,-1],[b,1]])
            vlak(D,F,[p(x,z-.164,o),p(x,z-.164,u),p(x,z,u),p(x,z,o)],[n,0,0],k);
        };
        rand(-.362,4.237,5.483,6.459,.521,-.045,kl('#55595f'));
        rand(4.237,5.802,6.459,6.356,.521,-.045,kl('#55595f'));
        rand(7.218,10.802,6.252,6.018,-2.613,-3.067,kl('#ad5048'));
        return;
      }
      if(d.model==='mees10'||d.model==='mees16'){
        const veranda=d.model==='mees16',donker=kl('#292a30'),glas=bak(F,'etalageruit',true);
        const a=veranda?-2.798:-.012,b=veranda?.536:2.808,o=veranda?.692:-.326;
        const z=veranda?3.381:3.325,h=veranda?4.99:4.945;
        const achter=veranda?-1.27:-2.224,diep=veranda?5.93:5.649;
        const hout=kl(veranda?'#dedbd0':'#d6d3c7');
        const p=(x,H,y)=>[x,H,y];
        vlak(M,F,[p(a-.039,h,o+.058),p(b+.039,h,o+.058),p(b+.039,diep,achter),
                  p(a-.039,diep,achter)],[0,.94,.33],kl('#54565b'));
        vlak(M,F,[p(a,z-.051,o-.089),p(a,h,o-.088),p(a,diep,achter),p(a,z-.051,achter)],[-1,0,0],hout);
        vlak(M,F,[p(b,z-.051,achter),p(b,diep,achter),p(b,h,o-.088),p(b,z-.051,o-.089)],[1,0,0],hout);
        blok(a,b,z-.03,h-.062,o-.121,o-.025,hout);
        for(let i=1;i<11;i++)blok(a,b,z+.13*i,z+.13*i+.012,o-.023,o-.013,kl('#aba99f'),D);
        blok(a-.074,b+.074,h-.103,h,o-.155,o+.119,veranda?kl('#505052'):kl('#3a3b3f'));
        blok(a-.026,b+.029,z-.029,z+.025,o-.113,o+.126,zink);
        const venster=(x,X,k,kruis,achterkleur)=>{
          const u=z+.072,v=h-.217;
          blok(x-.024,X+.023,u-.027,v+.027,o-.048,o+.014,k);
          blok(x+.034,X-.034,u+.031,v-.033,o+.01,o+.021,achterkleur);
          vlak(glas,F,[p(x+.042,u+.04,o+.038),p(X-.042,u+.04,o+.038),p(X-.042,v-.04,o+.038),
                       p(x+.042,v-.04,o+.038)],[0,0,1],kl('#9ca6b7'));
          for(const s of [x,X-.046])blok(s,s+.046,u,v,o+.016,o+.074,k);
          for(const H of [u,v-.046])blok(x,X,H,H+.046,o+.016,o+.074,k);
          if(kruis){
            const m=(x+X)/2,r=(u+v)/2;
            blok(m-.014,m+.014,u+.032,v-.032,o+.039,o+.068,k);
            blok(x+.04,X-.04,r-.014,r+.014,o+.039,o+.068,k);
          }
        };
        if(veranda){
          for(let j=0;j<3;j++){
            const l=-2.658+1.104*j;
            venster(l,l+.853,wit,true,kl('#a3a4a8'));
          }
          // Zwarte staanders en schoren onder de ingemeten lage goot.
          blok(-.027,7.044,2.638,2.784,1.094,1.236,donker);
          for(const x of [2.611,6.913]){
            blok(x-.055,x+.055,.017,2.74,1.091,1.209,donker);
            for(const s of x<3?[-1,1]:[-1])
              stang(F,'glad',[x,2.134,1.156],[x+s*.526,2.664,1.156],.046,donker);
            stang(F,'glad',[x,2.134,1.157],[x,2.664,.63],.046,donker);
          }
        }else{
          venster(.609,1.905,donker,false,kl('#53575c'));
          venster(1.946,2.589,donker,false,kl('#646665'));
        }
        return;
      }
      if(d.model==='westerruit'){
        const x=d.x;
        for(let i=0;i<4;i++){
          const z=.272+i*.476;
          for(const j of [1,-1]){
            const p=[x+j*.155,z+.238,.079];
            stang(F,'glad',[x,z,.079],p,.018,wit);
            stang(F,'glad',p,[x,z+.476,.079],.018,wit);
          }
          blok(x-.202,x+.203,z-.009,z+.009,.05,.083,wit);
        }
        return;
      }
      if(d.model==='westerhang'||d.model==='westerbak'){
        const h=d.model==='westerhang',x=d.x,z=d.z,o=h?.214:.117;
        const blad=bak(F,'heg'),grijs=kl('#52514d'),roze=kl(d.k||'#bf4268');
        if(h){
          zuil(M,F,x,o,z-.148,z,.086,.165,9,grijs,{deksel:true});
          stang(F,'glad',[x,z+.245,0],[x,z+.245,o],.014,grijs);
          for(let j=0;j<3;j++){
            const t=j*2.0944;
            stang(F,'glad',[x,z+.245,o],[x+.154*Math.cos(t),z,o+.154*Math.sin(t)],.006,grijs);
          }
        }else blok(x-.327,x+.327,z-.004,z+.132,.014,.203,grijs);
        for(let j=0;j<12;j++){
          const t=j*2.394,r=.034+.011*j,q=h?x+r*Math.cos(t):x-.262+.047*j;
          const v=o+(h?r:.053)*Math.sin(t),a=z+(h?.067-.011*(j%5):.166);
          bol(blad,F,q,a,v,.077,kl(j%2?'#4d6c35':'#5f743d'),4,.72);
          bol(M,F,q,a+.046,v+.038,.04,j%4?roze:kl('#f1b08a'),4,.82);
        }
        return;
      }
      if(d.model==='minuut9'){
        const staal=kl('#292a30'),glas=bak(F,'etalageruit',true);
        const a=3.241,b=5.164,h=7.779,z=2.787;
        const top=x=>h-(x-a)*1.087;
        const boven=(x,X,u,v,o)=>[[x,u,o],[X,u,o],[X,v-.102,o],[x,top(x)-.096,o]];
        vlak(M,F,boven(a,b,z,top(b),.029),[0,0,1],kl('#38383a'));
        for(let i=0;i<3;i++){
          const x=a+i*(b-a)/3,X=x+(b-a)/3;
          vlak(glas,F,boven(x+.025,X-.025,z,top(X),.052),[0,0,1],kl('#53606a'));
          blok(x-.019,x+.019,z,top(x)-.036,.051,.094,staal);
        }
        blok(b-.039,b+.016,z,top(b),.036,.095,staal);
        for(const y of [2.774,4.323,5.576])blok(a,b,y,y+.057,.058,.103,staal);
        stang(F,'glad',[a,h-.094,.093],[b,top(b)-.094,.093],.044,staal);
        return;
      }
      if(d.model==='minuut16'){
        const blauw=kl('#292d3a'),dun=kl('#464956'),hout=kl('#e3dace'),glas=bak(F,'etalageruit',true);
        // Eén deurblad dekt de naad die van de nok tot de vloer loopt.
        blok(1.025,2.014,.055,2.883,-.084,.055,hout);
        blok(1.08,1.947,.103,2.339,.051,.086,blauw);
        blok(1.073,1.952,2.419,2.804,.053,.069,kl('#454548'));
        vlak(glas,F,[[1.086,2.431,.079],[1.94,2.431,.079],[1.94,2.79,.079],[1.086,2.79,.079]],
             [0,0,1],kl('#878788'));
        blok(1.483,1.538,2.415,2.81,.069,.101,hout);
        const messing=kl('#a98c53');
        blok(1.34,1.68,1.181,1.225,.083,.113,messing);
        blok(1.146,1.18,1.012,1.197,.084,.137,messing);
        blok(1.121,1.29,1.089,1.128,.134,.172,messing);
        for(const Z of [.637,1.776]){
          const v=[[1.511,Z-.388,.103],[1.827,Z,.103],[1.511,Z+.39,.103],[1.197,Z,.103]];
          for(let j=0;j<4;j++)stang(F,'glad',v[j],v[(j+1)%4],.021,dun);
        }
        const x=1.521,z=4.538,r=.62,w=.546,h=5.387;
        const boog=(a,R,o)=>[x+R*Math.cos(a),h+R*Math.sin(a),o];
        blok(x-r,x+r,z,h,-.024,.045,hout);
        blok(x-w,x+w,z+.077,h,.037,.053,kl('#9c9b9c'));
        vlak(glas,F,[[x-w,z+.078,.061],[x+w,z+.078,.061],[x+w,h,.061],[x-w,h,.061]],[0,0,1],kl('#c2c2bf'));
        for(let n=0;n<18;n++){
          const a=Math.PI*n/18,b=Math.PI*(n+1)/18;
          vlak(M,F,[boog(a,w,.066),boog(a,r,.066),boog(b,r,.066),boog(b,w,.066)],[0,0,1],hout);
          vlak(M,F,[boog(a+.005,r,.042),boog(a+.005,r+.14,.042),
                    boog(b-.005,r+.14,.042),boog(b-.005,r,.042)],[0,0,1],kl('#9b7955'));
          for(const [B,o,c] of [[M,.048,'#9b9a9d'],[glas,.061,'#c2c2bf']])
            vlak(B,F,[[x,h,o],boog(a,w,o),boog(b,w,o),[x,h,o]],[0,0,1],kl(c));
        }
        blok(x-r-.074,x+r+.074,z-.069,z,-.038,.148,kl('#665345'));
        return;
      }
      if(d.model==='riet16'){
        const m=machine(stelselVan(d)),{M,D,G,blok,staaf,vorm,F,donker,rub,ruit}=m;
        const hout=kl('#41372e'),dorpel=kl('#675848'),lat=kl('#28272a');
        vorm([[4.513,3.86],[8.938,3.86],[8.46,5.079],[4.899,5.079]],.417,.947,hout);
        vorm([[4.413,3.898],[8.961,3.898],[8.479,4.931],[4.944,4.931]],.927,.969,donker);
        for(const [a,b,x] of [[4.577,5.231,5.057],[8.816,8.214,8.389]]){
          const q=[[a,3.993],[b,3.993],[b,4.872],[x,4.872]];
          vlak(G,F,q.map(([s,z])=>[s,z,.983]),[0,0,1],ruit);
          staaf(a,3.993,x,4.872,.969,1.062,.087,hout);
          staaf(b,3.984,b,4.937,.974,1.024,.071,lat,D);
          staaf(x,4.887,b,4.887,.972,1.021,.067,rub,D);
        }
        blok(5.243,8.213,3.921,4.963,.963,.999,lat);
        for(let i=0;i<24;i++){
          const z=3.963+i*.041;
          vlak(D,F,[[5.293,z,1.014],[8.161,z,1.014],[8.161,z+.034,1.002],[5.293,z+.034,1.002]],
              [0,.332,1],i%3?kl('#27282a'):kl('#25262a'));
        }
        blok(4.528,8.919,3.858,3.963,.469,1.092,dorpel);
        blok(4.642,8.773,3.944,3.983,.961,1.071,donker,D);
        blok(4.767,8.566,4.913,5.002,.754,1.012,hout,D);
        // Wit gestuct kanaal met twee donkere dekplaten op afstandhouders.
        const wit=kl('#ececea'),steen=kl('#535357');
        blok(-.238,.755,5.403,7.302,-2.085,-1.367,wit);
        blok(-.341,.889,9.712,9.785,-2.218,-1.245,steen);
        blok(-.204,.736,9.771,9.942,-2.082,-1.362,rub);
        blok(-.358,.912,9.923,10.031,-2.274,-1.17,steen);
        return;
      }
      if(d.model==='tremel32'){
        // De lage kap van de aanbouw eindigt bij de voordeur met
        // een klein puntgeveltje. Het sluit links aan op het dak.
        const L=-.104,R=2.754,s=1.16,z=2.849,h=3.973,u=.927;
        const hout=kl('#33363c'),pan=bak(F,'pan',true),grijs=kl('#404448');
        blok(L,R,2.526,z,-.038,u+.083,wit);
        blok(L-.047,R+.036,z-.032,z+.019,-.041,u+.103,zink);
        vlak(M,F,[[L,z,u],[R,z,u],[s,h,u],[s,h,u]],[0,0,1],hout);
        for(let i=1;i<6;i++){
          const a=i/6,y=z+(h-z)*a;
          blok(L+(s-L)*a,R+(s-R)*a,y-.025,y,-.021,u+.028,kl('#24262b'),D);
        }
        for(const [x,j] of [[L,-1],[R,1]]){
          const q=[[x,z,-.059],[x,z,u+.113],[s,h,u+.113],[s,h,-.059]];
          vlak(pan,F,j>0?q:q.slice().reverse(),[j*.71,.73,0],grijs,1.08);
          stang(F,'glad',q[1],q[2],.067,grijs);
          for(let k=1;k<7;k++){
            const t=k/7,a=x+(s-x)*t,b=z+(h-z)*t;
            stang(F,'glad',[a,b+.016,-.039],[a,b+.016,u+.129],.024,kl('#2e3035'));
          }
        }
        stang(F,'glad',[s,h+.019,-.032],[s,h+.019,u+.132],.081,grijs);
        return;
      }
      if(d.model==='delta21'){
        const staal=kl('#29292c');
        stang(F,'glad',[2.414,2.411,.076],[2.414,2.069,.072],.024,staal);
        const boog=i=>[2.454+.062*Math.cos(.28*i),1.916-.136*Math.sin(.28*i),.087];
        for(let i=0;i<16;i++)stang(F,'glad',boog(i),boog(i+1),.019,staal);
        return;
      }
      if(d.model==='delta26'){
        // De twee ranken boven de brievengleuf volgen het glasvlak.
        const staal=kl('#29292a'),o=-.067;
        const lijn=(x,z,X,Z)=>stang(F,'glad',[x,z,o],[X,Z,o],.013,staal);
        const c=4.46;
        for(const z of [.716,1.056,1.689,1.887])lijn(c-.259,z,c+.259,z);
        lijn(c,.715,c,1.889);
        for(const j of [-1,1]){
          const x=c+.176*j;
          lijn(x,.716,x,1.887);
          for(const [z,k] of [[.915,-1],[1.776,1]]){
            const p=t=>[x-j*(.068+.069*Math.cos(t)),z+k*.094*Math.sin(t)];
            for(let n=0;n<12;n++){
              const a=n*Math.PI/6;
              lijn(...p(a),...p(a+Math.PI/6));
            }
          }
        }
        return;
      }
      if(d.model==='rijksdubbel'){
        // De scheiding tussen de twee huisdossiers loopt dwars door
        // de kapel. Bouw het zichtbare front één keer op de lijn van 6.
        const glas=bak(F,'etalageruit',true),room=kl('#d8d1bf'),groef=kl('#827d72');
        const lood=kl('#777574'),zwart=kl('#2e3031'),lei=kl('#45474b');
        const x=3.291,X=6.869,z=4.182,h=5.726;
        blok(x,X,z,h-.105,-.194,.058,room);
        for(const [a,b] of [[x,x+.094],[X-.094,X]]){
          blok(a,b,z,h-.119,-1.617,.024,room);
          for(let j=0;j<7;j++){
            const H=z+j*.184;
            blok(a-.004,b+.004,H,H+.013,-1.607,.006,groef,D);
          }
        }
        blok(x-.047,X+.047,z-.067,z+.034,-.341,.143,lood);
        blok(x-.039,X+.031,h-.219,h-.08,-1.756,.158,room);
        blok(x-.093,X+.079,h-.095,h-.023,-1.801,.191,wit);
        blok(x-.101,X+.091,h-.035,h+.006,-1.815,.204,zink);
        for(const [a,b] of [[3.509,4.817],[5.23,6.574]]){
          const m=(a+b)*.5;
          for(const [l,r] of [[a,m-.041],[m+.041,b]]){
            blok(l-.033,r+.033,4.295,5.345,.052,.086,zwart);
            vlak(glas,F,[[l,4.313,.102],[r,4.313,.102],[r,5.313,.102],[l,5.313,.102]],[0,0,1],kl(l===a?'#8c979e':'#78848b'));
            for(const q of [l,r])blok(q-.03,q+.03,4.292,5.355,.087,.139,zwart);
            for(const H of [4.304,5.33])blok(l,r,H-.032,H+.032,.087,.136,zwart);
            if(l!==a)blok(l,r,4.787,4.814,.09,.13,lei,D);
          }
        }
        blok(4.861,5.184,z+.068,5.413,.054,.072,wit);
        for(const q of [4.904,5.133])blok(q,q+.012,z+.066,5.419,.071,.074,groef,D);
        // Getoogde rollagen. Per steen ligt de onderste voegbreedte
        // vast, zodat de voegen aan de bovenzijde uitwaaieren.
        const kleuren=['#723e31','#7e463a','#805042','#6d4136','#8c5445'].map(c=>kl(c));
        const boog=(a,b,y,stijging,hoog,n,kopie=0)=>{
          const w=(b-a)*.5,R=.5*(stijging+w*w/stijging);
          const A=Math.asin(w/R),m=a+w,top=y+stijging;
          const p=(u,r,o)=>[m+Math.sin(u)*r,top-R+Math.cos(u)*r,o];
          for(let i=0;i<n;i++){
            const v=A*(2*i/n-1),u=A*(2*(i+1)/n-1),s=v+.0047/R,t=u-.0047/R;
            vlak(D,F,[p(v,R,.019),p(u,R,.019),p(u,R+hoog,.019),p(v,R+hoog,.019)],[0,0,1],kl('#b19a82'));
            vlak(D,F,[p(s,R,.027),p(t,R,.027),p(t,R+hoog,.027),p(s,R+hoog,.027)],[0,0,1],kleuren[(i*3+kopie)%5]);
          }
        };
        for(const [a,b] of [[.833,2.035],[2.864,4.118],[7.109,8.342],[9.263,10.437]]){
          boog(a-.017,b+.017,2.904,.112,.312,19,Math.floor(a));
          for(let j=0;j<9;j++){
            const q=(b-a)/9,l=a+j*q+.005;
            vlak(D,F,[[l,2.865,.033],[l+q-.02,2.865,.033],[l+q+.078,2.977,.033],[l+.092,2.977,.033]],
              [0,0,1],j%2?kl('#b17e4f'):kl('#d2b579'));
          }
        }
        boog(5.044,6.198,2.848,.14,.342,17,1);
        for(const a of [5.146,5.676]){
          boog(a,a+.43,2.683,.079,.173,9,2);
          for(let j=0;j<4;j++){
            const l=a+j*.097;
            vlak(D,F,[[l,2.776,.042],[l+.063,2.823,.042],[l+.158,2.939,.042],[l+.088,2.906,.042]],[0,0,1],kl('#c2a887'));
          }
        }
        blok(5.102,6.156,2.163,2.264,-.034,.186,wit);
        for(const l of [5.113,6.042]){
          blok(l,l+.108,2.09,2.178,-.021,.151,room);
          blok(l+.018,l+.094,2.031,2.104,-.021,.082,wit);
        }
        // Twee smalle schoorstenen aan de uiteinden van de nok.
        const metsel=bak(F,'glad',true);
        for(const s of [.428,10.729]){
          blok(s-.183,s+.183,7.877,8.89,-4.918,-4.333,kl('#7b4938'),metsel);
          blok(s-.221,s+.221,8.857,8.928,-4.943,-4.303,lood);
          zuil(M,F,s,-4.643,8.927,9.081,.114,.114,9,zwart);
          zuil(M,F,s,-4.643,9.071,9.105,.171,.171,10,lei,{deksel:true});
        }
        return;
      }
      if(d.model==='pierman'){
        // De dakmeting geeft de vier buitenhoeken. Het venster loopt
        // aan de voorzijde door tot net onder de zinken mastgoot.
        const x=d.x,X=d.X,h=d.h,z=3.707,o=Math.max(.444,d.o+.036);
        const licht=kl('#e4e0d6'),antraciet=kl('#303a47'),glas=bak(F,'etalageruit',true);
        blok(x,X,z,h-.168,-.032,o,licht);
        blok(x,x+.107,4.432,h-.143,d.rug,.031,licht);
        blok(X-.107,X,4.432,h-.143,d.rug,.031,licht);
        blok(x-.068,X+.072,h-.245,h-.016,d.rug-.048,o+.261,wit);
        blok(x-.082,X+.089,h-.023,h+.024,d.rug-.052,o+.281,zink);
        blok(x-.031,X+.031,z-.05,z+.031,-.018,o+.105,kl('#ada79b'));
        const u=(X-x-.366)/3;
        const draai=d.nr===6?[.35,-.33,0]:d.nr===14?[.19,-.31,.154]:d.nr===12?[.32,0,0]:[0,0,0];
        for(let i=0;i<3;i++){
          const a=x+.153+i*u+(i===2?.077:.018),b=a+u-.069;
          const hoek=draai[i],scharnier=hoek>0?a:b;
          const l=z+.072,r=h-.348;
          const kleur=(d.nr===8||d.nr===12)?'#96999a':d.nr===10?'#4b647b':'#758593';
          const p=(s,v,q=0)=>[scharnier+(s-scharnier)*Math.cos(hoek),v,
                                 o+.078+(s-scharnier)*Math.sin(hoek)+q];
          blok(a-.009,b+.013,l-.01,r+.014,o-.007,o+.021,kl('#343b42'));
          vlak(glas,F,[p(a,l),p(b,l),p(b,r),p(a,r)],[-Math.sin(hoek),0,Math.cos(hoek)],kl(kleur));
          if(hoek){
            const punten=[p(a,l),p(b,l),p(b,r),p(a,r)];
            for(let j=0;j<4;j++)stang(F,'glad',punten[j],punten[(j+1)%4],.066,antraciet,true);
          }else{
            for(const q of [a,b])blok(q-.032,q+.034,l-.017,r+.021,o+.041,o+.115,antraciet);
            for(const q of [l,r])blok(a,b,q-.029,q+.033,o+.043,o+.119,antraciet);
          }
          if(d.nr===2&&i===0||d.nr===10&&i===2){
            const einde=d.nr===2?r-.075:(l+r)*.5;
            for(let y=l+.102;y<einde;y+=.075)
              blok(a+.043,b-.043,y,y+.026,o+.079,o+.092,kl('#babecc'),D);
          }
        }
        return;
      }
      if(d.model==='hangmand'){
        // De boog, ophanging en aarde blijven goed van elkaar te onderscheiden.
        const h=d.z,r=d.schaal||1,o=.34*r,ijzer=kl('#242326'),wilg=kl('#80543c'),rand=kl('#ae8056');
        const groen=['#386432','#537d37','#729943','#86ab52'].map(k=>kl(k));
        const bloem=[kl(d.bloem||'#df5084'),kl('#ffc1d3'),kl('#ca275a'),kl('#f57aa8')];
        blok(-.018*r,.018*r,h-.178*r,h+.018*r,-.033*r,.024*r,ijzer,D);
        const arm=(a,b,w)=>stang(F,'glad',a,b,r*w,ijzer);
        arm([0,h,0],[0,h,.363*r],.017);
        arm([0,h-.151*r,0],[0,h,.237*r],.014);
        arm([0,h,o],[0,h-.054*r,o],.011);
        const z=h-.443*r;
        for(let i=0;i<3;i++){
          const a=i*2.0944+.37;
          arm([0,h-.044*r,o],[.165*r*Math.sin(a),z,o+.165*r*Math.cos(a)],.006);
        }
        zuil(D,F,0,o,h-.57*r,z,.076*r,.17*r,10,wilg,{bodem:true,deksel:true});
        zuil(D,F,0,o,z-.018*r,z+.008*r,.175*r,.175*r,10,rand);
        bol(D,F,0,z+.022*r,o,.158*r,groen[0],7,.568);
        for(let i=0;i<17;i++){
          const a=i*2.4,c=Math.cos(a),s=Math.sin(a),t=(i+.5)/17,p=.214*r*Math.sqrt(t);
          const x=p*c,b=o+p*s,v=z+r*(.094-.15*t*t+.029*Math.cos(3*a));
          bol(D,F,x,v,b,(.083-.027*t)*r,groen[i%4],5,.76);
          const x1=x+r*.037*c,z1=v+(.046-.047*t*t)*r,o1=b+.037*r*s;
          bol(D,F,x1,z1,o1,.042*r,bloem[(i*3)%4],5,.948);
          bol(D,F,x1+.023*r*c,z1+.018*r,o1+.027*r*s,.018*r,bloem[i%2],4);
        }
        return;
      }
      if(d.model==='zwartetuimel'){
        const k=kl(d.k),a=d.a,b=d.b,z=d.z,h=d.Z,u=d.u,o=-.031;
        const glas=bak(F,'etalageruit',true);
        const p=[[a,z,u],[b,z,u],[b,h,o],[a,h,o]];
        vlak(glas,F,p,[0,(u-o)/(h-z),1],kl('#8391a0'));
        for(let i=0;i<4;i++)stang(F,'glad',p[i],p[(i+1)%4],.048,k,true);
        for(const x of [a,b])stang(F,'glad',[x,z-.023,-.067],[x,z+.076,u-.032],.015,zink);
        return;
      }
      if(d.model==='zwarteplooi'){
        // De bordeaux plooien liggen binnen het donkere draaiende deel.
        const punt=(i,y)=>[d.x+i*d.b/14,d.z+y,-.116+(i%2?.018:0)];
        for(let i=0;i<14;i++){
          const y=i%2?1:-1;
          vlak(D,F,[punt(i,0),punt(i+1,0),punt(i+1,.602),punt(i,.602)],
               [.33*y,0,1],kl(i%2?'#864653':'#995463'));
        }
        return;
      }
      if(d.model==='nieulandvent'){
        // De ronde ventilatie ligt in een vierkant licht paneeltje.
        blok(4.484,4.823,6.141,6.582,-.142,-.042,kl('#dad9d1'));
        const r=a=>[4.653+Math.cos(a)*.058,6.364+Math.sin(a)*.058,-.032];
        for(let i=0;i<6;i++)vlak(M,F,[r(i*.5236),r((i+1)*.5236),
          r((i+1)*-.5236),r(-i*.5236)],[0,0,1],kl('#181921'));
        return;
      }
      if(d.model==='nieulanderker'){
        const zij=d.zij,rood=kl('#753531'),leisteen=kl('#343845'),k=zij?rood:leisteen;
        const glas=bak(F,'etalageruit',true),lak=kl('#212129');
        const p=zij?[[4.435,-.032],[4.87,.651],[6.523,.651],[6.955,-.032]]
                   :[[1.391,-.031],[1.886,.822],[3.668,.822],[4.17,-.031]];
        const z=zij?.417:.421,h=zij?2.395:2.483;
        const kap=(hoog,kleur)=>{
          vlak(M,F,p.map(([x,u])=>[x,hoog,u]),[0,1,0],kleur);
        };
        kap(h+.214,zij?zink:kl('#767778'));
        kap(h,kl('#d8d6cc'));
        kap(z,kl('#c2bfb6'));
        // Horizontale banden en het vouwgordijn volgen de twee hoeken.
        for(let j=0;j<3;j++){
          const [a,u]=p[j],[b,v]=p[j+1],l=Math.hypot(b-a,v-u);
          const n=[(u-v)/l,0,(b-a)/l],pos=(t,y,r=0)=>[a+t*(b-a)+n[0]*r,y,u+t*(v-u)+n[2]*r];
          const rand=(y,r,radius,kleur)=>stang(F,'glad',pos(0,y,r),pos(1,y,r),radius,kleur,true);
          const strook=(o,y,r,kleur,bakje=M)=>vlak(bakje,F,
             [pos(0,o,r),pos(1,o,r),pos(1,y,r),pos(0,y,r)],n,kleur);
          strook(-.069,z,0,zij?kl('#dedbd1'):kl('#343640'));
          strook(z,h,-.027,kl('#262937'));
          strook(z,h,.006,kl(j===1?'#758690':'#5e717e'),glas);
          strook(h,h+.215,0,wit);
          rand(h+.209,0,.047,zink);
          rand(h-.018,0,.095,k);
          rand(z+.038,0,.093,k);
          rand(z-.041,.022,.097,zij?rood:lak);
          if(!zij)strook(.219,z-.072,.004,kl('#dbd9cd'));
          const laag=zij?.936:1.647;
          strook(laag,h-.044,.009,zij?kl('#c9c4b8'):kl('#bfc3ba'));
          for(let y=laag;y<h-.049;y+=.207)rand(y,.013,.017,kl('#a5a9a2'));
          if(!zij){
            // Geen tijdelijk beddengoed over de balustrade.
            const m=Math.ceil(l/.139);
            for(let s=1;s<m;s++)stang(F,'glad',pos(s/m,h+.294),pos(s/m,h+1.137),.018,lak,true);
            rand(h+.296,0,.035,lak);
            rand(h+1.136,0,.044,lak);
          }
        }
        for(const [x,u] of p){
          blok(x-.047,x+.047,z-.071,h+.008,u-.061,u+.057,k);
          if(!zij)blok(x-.021,x+.021,h+.202,h+1.161,u-.022,u+.023,lak);
        }
        return;
      }
      if(d.model==='plattebank'){
        // De stal bestaat uit een gesloten en een open helft. Op alle
        // drie de luchtjaren staat de lange kap haaks op de rijbak.
        const plank=kl('#624437'),hout=kl('#795544'),donker=kl('#45332d');
        const staal=kl('#646f7b'),nok=kl('#48525c'),a=3.116,b=7.131,o=-3.342;
        const vast=(x,X,u,v)=>bots([F.kaart(x,u),F.kaart(X,u),F.kaart(X,v),F.kaart(x,v)]);
        // De achterwand en de twee staanders zijn massief. Het front
        // tussen de stijlen blijft begaanbaar.
        blok(2.981,b+.058,-.12,2.628,o-.078,o+.054,donker);
        vast(2.981,b+.058,o-.078,o+.054);
        for(let i=0;i<20;i++){
          const x=a+.197*i;
          blok(x,x+.029,.013,2.576,o+.052,o+.086,plank,D);
        }
        for(const [x,s] of [[a,1],[b,-1]]){
          blok(x-.068,x+.068,-.102,2.685,.009,.145,hout);
          vast(x-.068,x+.068,.009,.145);
          stang(F,'glad',[x,1.922,.067],[x+s*.604,2.623,.067],.109,hout,true);
          stang(F,'glad',[x,1.937,.071],[x,2.672,-.543],.107,hout);
          stang(F,'glad',[x,2.707,.343],[x,2.665,o-.157],.142,plank,true);
        }
        blok(-.291,b+.181,2.567,2.789,.094,.253,plank);
        blok(2.961,b+.14,2.558,2.748,o-.231,o-.084,plank);
        for(let i=1;i<5;i++){
          const x=a+(b-a)*i/5;
          stang(F,'glad',[x,2.756,.394],[x,2.71,o-.214],.077,plank);
        }
        // Eén doorlopende staalplaat boven de bestaande gesloten stal.
        // Ook boven de open helft loopt het dak iets af naar achteren.
        const l=-.433,r=b+.367,u=.476,v=o-.292;
        const punt=(x,t,h=0)=>[x,2.803+(t-u)*.012+h,t];
        const blad=(x,X,j,J)=>{
          const p=[punt(x,J),punt(X,J),punt(X,j),punt(x,j)];
          vlak(M,F,p,[0,1,-.012],staal);
          vlak(M,F,p.slice().reverse(),[0,-1,.012],donker);
        };
        blad(l,r,v,u);
        // De boeiboorden sluiten het verschil met het vlakke BAG-dak.
        for(const x of [0,3.051])blok(x-.037,x+.038,2.447,2.755,-3.105,.038,plank);
        blok(-.034,3.091,2.45,2.748,-3.123,-3.023,plank);
        for(let i=0;i<=37;i++){
          const x=l+(r-l)*i/37;
          stang(F,'glad',punt(x,v),punt(x,u),.025,nok);
        }
        for(const x of [l,r])stang(F,'glad',punt(x,v,-.025),punt(x,u,-.025),.081,nok,true);
        for(const z of [u,v])stang(F,'glad',punt(l,z,-.022),punt(r,z,-.022),.081,nok,true);
        // De hoge waterbak staat links naast de gesloten stal. Ook
        // op de bovenaanzichten uit 2024, 2025 en 2026 is hij zichtbaar.
        blok(-1.551,-.493,.012,1.291,-1.616,-.564,plank);
        blok(-1.532,-.513,1.314,2.32,-1.603,-.588,kl('#d9d8ce'));
        vast(-1.551,-.493,-1.616,-.564);
        for(let i=0;i<=6;i++){
          const x=-1.524+i*.167,y=1.383+i*.15;
          blok(x-.012,x+.012,1.294,2.321,-.591,-.564,zink,D);
          blok(-1.551,-.493,y-.012,y+.012,-.594,-.571,zink,D);
        }
        return;
      }
      if(d.model==='meekrap4'){
        // De twee schuine daklijnen blijven achter het siermetselwerk.
        // Teken alleen het deel boven de helling, met een kleine overlap
        // aan beide kanten. Het venster is een echte opening in de muur.
        const baksteen=bak(F,'muur',true),k=kl('#915b48'),rand=kl('#62423c');
        const lijn=[[0,3.737],[.095,3.737]],nok=2.76,b=5.984;
        const boog=(x,z,r,h,binnen)=>{
          for(let j=1;j<=12;j++){
            const a=j*Math.PI/24;
            const t=binnen?Math.sin(a):1-Math.cos(a),q=binnen?1-Math.cos(a):Math.sin(a);
            lijn.push([x+r*t,z+h*q]);
          }
        };
        boog(.095,3.737,.983,1.116,false);
        lijn.push([1.078,5.319],[1.195,5.319]);
        boog(1.195,5.319,.716,.701,true);
        lijn.push([1.911,6.072],[2.075,6.072],[nok,6.754],[3.804,6.013],[3.942,6.013],[3.942,5.941]);
        // Aan de rechterzijde worden de kwarten in de andere richting
        // doorlopen. De twee voetpunten hebben een verschillende hoogte.
        for(let j=1;j<=12;j++){
          const a=(12-j)*Math.PI/24;
          lijn.push([4.818-.876*Math.sin(a),5.202+.739*(1-Math.cos(a))]);
        }
        lijn.push([4.958,5.202],[4.958,4.729]);
        for(let j=1;j<=14;j++){
          const a=(14-j)*Math.PI/28;
          lijn.push([5.878-.92*(1-Math.cos(a)),3.451+1.278*Math.sin(a)]);
        }
        lijn.push([b,3.451]);
        const kap=x=>x<=nok?3.74+x*(6.59-3.74)/nok:6.59-(x-nok)*(6.59-3.4)/(b-nok);
        const voor=.077,achter=-.229;
        for(let j=1;j<lijn.length;j++){
          const [x,z]=lijn[j-1],[X,Z]=lijn[j],h=kap(x)-.096,H=kap(X)-.096;
          const p=(u,v,o)=>F.P(u,v,o);
          if(X-x>.0001){
            baksteen.vier(p(x,h,voor),p(X,H,voor),p(X,Z,voor),p(x,z,voor),
                          F.N(0,0,1),[x/1.76,h/1.76,X/1.76,Z/1.76],k);
            // Houd de lintvoeg horizontaal langs een niet-rechthoekig vak.
            const n=baksteen.u?.length;
            if(n>=8){baksteen.u[n-5]=H/1.76;baksteen.u[n-1]=z/1.76;}
            else baksteen.uvLaatste?.([x,h,X,H,X,Z,x,z].map(v=>v/1.76));
            vlak(M,F,[[X,H,achter],[x,h,achter],[x,z,achter],[X,Z,achter]],[0,0,-1],k);
          }
          vlak(M,F,[[x,z,voor],[X,Z,voor],[X,Z,achter],[x,z,achter]],[z-Z,X-x,0],rand);
          stang(F,'glad',[x,z,voor],[X,Z,voor],.086,rand,true);
          stang(F,'glad',[x,z,achter],[X,Z,achter],.072,rand,true);
          if(X-x>.036&&Math.abs(z-Z)>.026){
            stang(F,'glad',[X,Z,achter],[X,Z,voor],.019,kl('#907668'));
          }
        }
        // Gemetselde driehoek en het smalle, afgeplatte topstuk.
        const top=kl('#826547'),dek=kl('#65503c');
        vlak(M,F,[[2.082,6.044,.091],[3.778,5.994,.091],[nok,6.705,.091],[nok,6.705,.091]],
             [0,0,1],top);
        for(let j=1;j<18;j++){
          const x=2.078+1.706*j/18,y=6.047-(x-2.078)*.03,
                z=x<nok?6.703-(nok-x)*.964:6.703-(x-nok)*.704;
          stang(F,'glad',[x,y,.097],[x,z,.097],.014,dek);
        }
        stang(F,'glad',[2.024,6.032,.105],[3.829,5.977,.105],.045,rand);
        zuil(M,F,nok,.027,6.643,6.811,.046,.048,5,dek,{deksel:true});
        zuil(M,F,nok,.027,6.787,7.049,.135,.059,4,top,{fase:Math.PI/4,bodem:true,deksel:true});
        for(const [x,X,z] of [[.056,.767,2.526],[1.997,2.646,2.526],[3.914,4.59,2.526],
                                  [5.565,b-.054,2.526],[1.095,2.004,4.576],[3.722,4.93,4.576]]){
          const n=Math.max(2,Math.round((X-x)/.071)),m=(X-x)/n;
          for(let j=0;j<n;j++){
            const t=x+j*m;
            vlak(M,F,[[t,z,.028],[t+m-.006,z,.028],[t+m-.006,z+.133,.028],[t,z+.133,.028]],
                 [0,0,1],kl(j%2?'#bfa270':'#705044'));
          }
        }
        const groen=bak(F,'heg'),pot=kl('#423732');
        for(const x of [2.302,4.249]){
          zuil(D,F,x,.158,1.408,1.576,.093,.173,10,pot,{deksel:true});
          zuil(D,F,x,.158,1.571,1.61,.189,.19,10,pot,{deksel:true});
          for(let j=0;j<7;j++){
            const a=2.4*j,u=x+Math.sin(a)*.128,o=.171+Math.cos(a)*.113,z=1.646+(j%3)*.035;
            bol(groen,F,u,z,o,.088,kl('#476034'),5,.677);
            bol(D,F,u,z+.049,o,.047,kl(j%2?'#ce4349':'#b32443'),5);
          }
        }
        return;
      }
      if(d.model==='hinkelinge2'){
        // De schoorstenen zelf, inclusief de potten, komen uit de
        // dakmeting. De kap steunt op vier ijzeren beugels.
        const ijzer=kl('#343238'),lood=kl('#73716b'),koper=kl('#937e5a');
        for(const [x,u,h,a,b,wijzer] of [[6.04,-3.464,8.10,.446,.551,true],
                                        [-.028,-3.37,8.24,.453,.746,false]]){
          const z=h+.097,t=z+.266;
          const p=[[x-a,z,u+b],[x+a,z,u+b],[x+a,z,u-b],[x-a,z,u-b]];
          for(let i=0;i<4;i++){
            const l=p[i],r=p[(i+1)%4],q=[x,t,u];
            vlak(M,F,[l,r,q,q],[(l[0]+r[0])*.5-x,.87,(l[2]+r[2])*.5-u],lood);
            stang(F,'glad',l,r,.042,ijzer,true);
            const c=x+(l[0]-x)*.769,y=u+(l[2]-u)*.796;
            stang(F,'glad',[c,h-.245,y],[c,z+.082,y],.037,ijzer,true);
          }
          zuil(M,F,x,u,t-.045,t+(wijzer?.604:.188),.022,.013,6,ijzer,{deksel:true});
          bol(D,F,x,t+.134,u,.079,koper,6);
          if(!wijzer)continue;
          const y=t+.49;
          blok(x-.534,x+.498,y-.012,y+.013,u-.01,u+.017,ijzer);
          for(let s of [-1,1]){
            const j=u+s*.012;
            const punt=[[x+.489,y-.054,j],[x+.657,y,j],[x+.489,y+.064,j],[x+.489,y+.064,j]];
            const vlag=[[x-.585,y-.147,j],[x-.435,y-.049,j],[x-.435,y+.069,j],[x-.585,y+.132,j]];
            for(const q of [punt,vlag])vlak(D,F,s<0?q.reverse():q,[0,0,s],ijzer);
          }
          stang(F,'glad',[x-.299,t+.262,u+.074],[x+.303,t+.262,u-.079],.022,ijzer);
          stang(F,'glad',[x-.074,t+.268,u-.289],[x+.081,t+.268,u+.304],.021,ijzer);
        }
        return;
      }
      if(d.model==='hinkelingekast'){
        const staal=kl('#30343c'),donker=kl('#1c2028'),a=.517,u=.784;
        blok(a,a+2.254,-.051,1.093,.037,u-.055,donker);
        blok(a-.026,a+2.279,1.085,1.143,.031,u+.013,staal);
        for(let i=0;i<3;i++){
          const x=a+.751*i;
          blok(x+.016,x+.735,.016,1.064,u-.079,u,staal);
          blok(x+.256,x+.499,.816,.872,u-.004,u+.036,donker);
          for(let y=.236;y<1;y+=.233)blok(x+.016,x+.736,y,y+.013,u,u+.012,donker,D);
        }
        return;
      }
      if(d.model==='top33b'){
        for(const [x,z] of [[-.12,4.9],[15.133,4.842]]){
          stang(F,'glad',[7.525,7.675,.075],[x,z,.075],.124,kl('#c2c6c6'),true);
          stang(F,'glad',[7.525,7.589,.046],[x,z-.085,.046],.048,kl('#5d6267'));
        }
        return;
      }
      if(d.model==='vliete'){
        // De losse pompluifel ligt tegenover muur 1. s loopt langs de
        // winkel, o vanaf de winkel naar het groen aan de andere kant.
        const staal=kl('#485058'),licht=kl('#f1f0eb'),galva=kl('#a3aaac'),
              rood=kl('#bd1d37'),rubber=kl('#27282a'),lamp=kl('#fff9dc'),
              beton=kl('#aaa69e'),geel=kl('#dca533'),metaal=bak(F,'metaal',true);
        const vast=(x,X,u,v)=>bots([F.kaart(x,u),F.kaart(X,u),F.kaart(X,v),F.kaart(x,v)]);
        const plaat=(vak,x,z,o,b,h,nX,nO,ver=true)=>{
          const a=nO*b*.5,t=-nX*b*.5;
          prent(F,[[x-a,z,o-t],[x+a,z,o+t],[x+a,z+h,o+t],[x-a,z+h,o-t]],
                [nX,0,nO],vak,null,ver);
        };
        // Bovenkant van de bestaande kap op 6,48 m NAP, met de lichte
        // rand en rode bies van de latere opname langs de A58.
        const L=-8.856,R=17.137,A=15.047,B=34.935,top=6.48-F.g,z=top-.616;
        blok(L,R,z,top,A,B,licht);
        blok(L-.015,R+.015,top-.134,top-.044,A-.022,B+.022,rood);
        blok(L-.026,R+.026,top-.051,top+.018,A-.034,B+.034,galva);
        blok(L+.128,R-.128,top+.017,top+.034,A+.119,B-.116,kl('#91817a'));
        blok(L+.066,R-.066,z-.085,z+.002,A+.068,B-.066,kl('#cecfcb'));
        const ok=vakBord({beeld:'okstation',b:1.027,h:.46,ppm:204});
        for(const [u,k] of [[A-.017,-1],[B+.018,1]]){
          plaat(ok,(L+R)/2,z+.025,u,1.027,.46,0,k);
        }
        for(let x=L+.67;x<R-.08;x+=1.098){
          blok(x-.012,x+.012,z-.096,z-.082,A+.116,B-.116,galva,D);
        }
        for(let u=A+2.254;u<B-.931;u+=5.119){
          for(let x=L+2.22;x<R-1.176;x+=5.346){
            blok(x-.542,x+.547,z-.127,z-.089,u-.143,u+.153,staal,D);
            blok(x-.491,x+.499,z-.14,z-.127,u-.106,u+.111,lamp,D);
          }
        }
        const scherm=vakBord({beeld:'okpomp',b:1.105,h:.367,ppm:157});
        const handvat=[kl('#288553'),kl('#2c538a'),kl('#22232a')];
        function eiland(x,o,vracht){
          const g=grond(...F.kaart(x,o))-F.g,begin=o-(vracht?3.461:2.245),eind=o+2.287;
          blok(x-.618,x+.618,g-.222,g+.105,begin,eind,beton);
          blok(x-.605,x+.605,g+.104,g+.148,begin+.017,eind-.016,galva,D);
          vast(x-.613,x+.613,begin,eind);
          // Twee witte staanders dragen het dak. De automaat staat
          // ertussen. Houd de vrije rijstroken aan beide kanten open.
          for(const j of [-1,1]){
            const u=o+1.173*j;
            blok(x-.158,x+.164,g+.133,z-.074,u-.156,u+.156,licht);
            blok(x-.177,x+.183,g+.121,g+.386,u-.174,u+.174,staal,D);
            blok(x-.176,x+.179,g+2.734,g+3.377,u-.174,u+.173,rood);
            if(j===1)blok(x-.154,x+.149,g+.807,g+1.442,u+.149,u+.304,rood,D);
          }
          blok(x-.186,x+.192,g+2.731,g+3.375,o-1.143,o+1.143,licht);
          for(const kant of [-1,1]){
            const u=kant===1?eind-.206:begin+.189;
            for(const q of [-1,1])zuil(metaal,F,x+q*.409,u,g+.114,g+.731,.048,.048,8,staal);
            stang(F,'metaal',[x-.404,g+.716,u],[x+.409,g+.716,u],.094,staal,true);
          }
          blok(x-.31,x+.31,g+.165,g+1.058,o-.697,o+.698,licht);
          blok(x-.329,x+.329,g+1.042,g+1.699,o-.728,o+.728,rubber);
          blok(x-.343,x+.344,g+1.685,g+1.769,o-.747,o+.736,rood);
          blok(x-.282,x+.282,g+2.377,g+2.498,o-.787,o+.787,galva,D);
          for(const u of [o-.697,o+.697])blok(x-.088,x+.088,g+1.744,g+2.418,u-.044,u+.044,staal,D);
          for(const kant of [-1,1]){
            plaat(ok,x+kant*.201,g+2.832,o,1.027,.46,kant,0);
            plaat(scherm,x+kant*.338,g+1.196,o,1.105,.367,kant,0,false);
            for(let j=0;j<(vracht?1:3);j++){
              const u=o+(vracht?.143:(j-1)*.437),p=x+kant*.391,t=x+kant*(.456+j*.022);
              blok(p-.057,p+.057,g+.491,g+.911,u-.088,u+.091,rubber,D);
              blok(p-.066,p+.066,g+.634,g+.892,u-.048,u+.048,
                   vracht?handvat[2]:handvat[j],D);
              const slang=[[p,g+.635,u],[t,g+.389,u-.124],[t,g+.479,u-.21],
                            [t,g+2.118,u-.158],[x+kant*.271,g+2.392,u]];
              for(let r=1;r<slang.length;r++)stang(F,'glad',slang[r-1],slang[r],.026,rubber);
            }
          }
          if(vracht){
            // Op de wegkant staat de lichte hulpkast naast de dieselpomp.
            blok(x-.448,x+.443,g+.143,g+2.314,o-3.04,o-1.521,licht);
            blok(x-.461,x+.456,g+.564,g+.637,o-3.052,o-1.506,kl('#2583aa'));
            blok(x-.473,x+.466,g+2.291,g+2.359,o-3.078,o-1.488,galva);
          }
        }
        for(const x of [-4.736,4.099,13.053]){
          eiland(x,19.498,false);
          eiland(x,29.476,x<0);
        }
        // Witte beschermpalen en de afvalbak op de hoek van de shop.
        for(const x of [3.351,18.181]){
          const g=grond(...F.kaart(x,.882))-F.g;
          zuil(M,F,x,.882,g-.103,g+.816,.08,.08,9,licht);
          zuil(M,F,x,.882,g+.789,g+1.023,.081,.078,9,geel,{deksel:true});
        }
        const g=grond(...F.kaart(19.176,.427))-F.g;
        zuil(M,F,19.176,.427,g-.025,g+.863,.187,.246,10,staal,{deksel:true});
        zuil(D,F,19.176,.427,g+.819,g+.908,.248,.251,10,rubber,{deksel:true});
        zuil(M,F,19.176,.427,g+.917,g+1.052,.265,.181,10,galva,{deksel:true});
        for(let x=3.861;x<18.32;x+=1.748){
          zuil(D,F,x,.517,2.717,2.759,.092,.093,8,staal,{bodem:true});
          zuil(D,F,x,.517,2.708,2.729,.065,.065,8,lamp,{bodem:true});
        }
        return;
      }
      if(d.model==='parallelkap'){
        // De randen van de glazen voorkant steken op de foto iets
        // voorbij de uitsparing in het gemeten dakvlak, vooral links.
        const groen=kl('#263331'),licht=kl('#e3dfd2'),zwart=kl('#20242c');
        const glas=bak(F,'etalageruit',true);
        blok(-.77,1.842,3.427,5.196,-.009,.076,groen);
        blok(-.771,.04,3.569,5.203,-.24,.043,groen);
        blok(-.763,-.693,4.355,5.19,-1.288,.057,groen);
        blok(-.761,-.706,4.98,5.19,-1.602,-1.201,groen);
        blok(1.649,1.843,3.536,5.203,-.263,.059,groen);
        for(let i=0;i<5;i++){
          const z=3.588+i*.322;
          blok(-.764,.024,z,z+.345,-.594-i*.319,-.029,groen);
        }
        blok(-.813,1.886,4.949,5.235,-.137,.191,groen);
        blok(-.84,1.905,5.226,5.264,-.184,.21,zink);
        blok(-.548,1.631,3.478,4.962,.045,.112,licht);
        const r=[-.504,.143,1.007,1.592];
        for(let i=0;i<3;i++){
          const a=r[i]+.037,b=r[i+1]-.041;
          blok(a-.024,b+.018,3.542,4.879,.097,.123,zwart);
          vlak(glas,F,[[a,3.558,.133],[b,3.558,.133],[b,4.848,.133],[a,4.848,.133]],
              [0,0,1],kl(['#7b8691','#616e7c','#6a757c'][i]));
          if(i!==1){
            for(const x of [a-.017,b+.012])blok(x-.023,x+.024,3.531,4.899,.113,.155,licht);
            for(const z of [3.542,4.87])blok(a,b,z-.022,z+.023,.113,.155,licht);
          }
        }
        return;
      }
      if(d.model==='parallelpot'){
        const hout=kl('#996d42'),bruin=kl('#583821'),zwart=kl('#22252a');
        blok(3.205,3.531,1.379,1.626,.019,.119,hout,D);
        blok(3.198,3.543,1.371,1.413,.011,.165,bruin,D);
        for(const x of [3.162,3.572])stang(F,'glad',[x,1.618,.107],[3.366,1.706,.107],.053,bruin);
        blok(3.322,3.418,1.498,1.564,.117,.127,kl('#493124'),D);
        blok(5.199,5.248,1.497,1.721,.007,.077,zwart,D);
        stang(F,'glad',[5.224,1.55,.041],[5.224,1.605,.21],.036,zwart);
        zuil(D,F,5.224,.216,1.603,1.733,.047,.068,5,kl('#b3aa8d'));
        zuil(D,F,5.224,.216,1.733,1.798,.089,.009,5,zwart);
        for(let i=0;i<7;i++){
          const x=1.263+i*.286,z=[.226,.218,.221,.214,.215,.194,.185][i];
          zuil(D,F,x,.238,.003,z,.074,.108,8,kl(i%3?'#8f5040':'#754535'));
          zuil(D,F,x,.238,z-.018,z+.019,.114,.113,8,kl('#996652'),{deksel:true});
          for(let j=0;j<4;j++){
            const a=j*1.571+i*.789,v=x+.084*Math.cos(a),q=.238+.077*Math.sin(a);
            stang(F,'glad',[x,z,.238],[v,z+.098+.05*Math.sin(i+j),q],.027,kl(j%2?'#697149':'#485133'));
          }
        }
        return;
      }
      if(d.model==='parallelacht'){
        const hout=kl('#e3e1d8'),rood=kl('#5d2330'),donker=kl('#393e47');
        const raam=bak(F,'etalageruit',true),glas=kl('#778688');
        // De schuin lopende aansluiting ligt achter de eigenlijke
        // ramen. De terugliggende zijwanden volgen de gemeten kap.
        blok(2.586,5.302,3.457,5.275,-.271,-.124,hout);
        blok(2.582,2.685,3.565,5.246,-1.521,-.152,donker);
        blok(5.196,5.315,3.563,5.262,-1.126,-.142,donker);
        blok(2.529,5.399,5.012,5.267,-.34,.036,hout);
        blok(2.496,5.422,5.245,5.303,-1.434,.064,zink);
        blok(2.581,5.328,3.411,3.475,-.246,-.059,donker);
        blok(2.623,5.245,3.483,5.043,-.124,-.112,kl('#4e565d'));
        blok(2.549,2.595,3.726,5.102,-.207,-.078,rood);
        const licht=kl('#aeb6b1');
        for(const [a,b,n] of [[2.761,3.295,4],[3.395,4.439,8],[4.537,5.107,4]]){
          const l=3.573,h=4.926;
          vlak(raam,F,[[a,l,-.058],[b,l,-.058],[b,h,-.058],[a,h,-.058]],
               [0,0,1],glas);
          for(const y of [l,h])blok(a-.035,b+.043,y-.032,y+.044,-.083,-.019,hout);
          for(const q of [a,b])blok(q-.037,q+.038,l,h,-.078,-.013,hout);
          // De dunne zijgordijnen vallen in plooien vóór de donkerdere
          // kamer. Het glas ligt vóór zowel de plooien als de bovenrand.
          const q=n===8?.28:.65;
          const val=(x,r)=>{
            for(let i=0;i<5;i++){
              const u=x+r*(b-a)*q*i/10,v=x+r*(b-a)*q*(i+1)/10;
              const p=i=>-.101+(i%2)*.012;
              const plooivlak=[[u,l,p(i)],[v,l,p(i+1)],[v,h,p(i+1)],[u,h,p(i)]];
              vlak(D,F,r>0?plooivlak:plooivlak.reverse(),
                [r*(i%2?.38:-.38),0,1],kl(i%2?'#8a9498':'#a2aca9'));
            }
          };
          val(a,1);val(b,-1);
          // Geschulpte onderrand van de vitrage onder de bovenlijst.
          const p=i=>[a+(b-a)*i/(2*n),4.512-(i%2)*.036,-.073];
          for(let i=0;i<2*n;i++){
            const A=p(i),B=p(i+1);
            vlak(D,F,[A,B,[B[0],h,-.073],[A[0],h,-.073]],[0,0,1],licht);
          }
        }
        // De bovenruit in het rode deurblad is licht getoogd.
        blok(1.636,2.287,1.191,1.982,-.151,-.061,kl('#393e44'));
        blok(1.639,2.296,1.127,1.165,-.155,-.026,hout);
        const boven=i=>[1.683+.557*i/12,1.832+.093*Math.sqrt(Math.max(0,1-(i/6-1)**2)),-.04];
        for(let i=0;i<12;i++){
          const a=boven(i),b=boven(i+1);
          vlak(raam,F,[[a[0],1.242,-.04],[b[0],1.242,-.04],b,a],[0,0,1],kl('#464745'));
        }
        for(const x of [1.821,1.966,2.111])blok(x-.006,x+.007,1.242,1.883,-.038,-.02,zink,D);
        for(const z of [1.399,1.554,1.713])blok(1.681,2.239,z,z+.012,-.038,-.019,zink,D);
        // Zwarte bank en vogel op smalle stenen sokkel.
        const ijzer=kl('#303038'),steen=kl('#969894');
        for(const x of [4.041,5.231]){
          blok(x-.034,x+.033,-.027,.763,.201,.253,ijzer,D);
          blok(x-.033,x+.032,-.029,.401,.573,.621,ijzer,D);
        }
        for(let j=0;j<3;j++){
          blok(3.964,5.294,.381,.427,.185+j*.157,.314+j*.157,ijzer,D);
          blok(3.971,5.302,.479+.131*j,.562+.131*j,.183,.222,ijzer,D);
        }
        for(const [z,Z,r,R] of [[.013,.064,.125,.11],[.066,.379,.079,.049],[.379,.434,.071,.104]])
          zuil(D,F,3.031,.277,z,Z,r,R,8,steen,{deksel:true});
        bol(D,F,3.031,.498,.277,.076,steen,8,1.32);
        stang(F,'glad',[3.027,.525,.281],[2.991,.691,.288],.036,steen);
        bol(D,F,2.982,.691,.287,.039,donker,6);
        return;
      }
      if(d.model==='parallelboog'){
        const lak=kl('#662e37'),bies=kl('#4e2730'),lijst=kl('#ebe9e6');
        // Op de deur lopen de horizontale naden door vanuit het witte
        // gedeelte. Het rood is in een boog over de lamellen geschilderd.
        blok(2.181,4.377,.042,2.167,-.074,-.028,lijst);
        const punt=j=>{
          const x=2.182+j*(4.376-2.182)/28;
          const h=.892+Math.sqrt(Math.max(0,1.336**2-(x-3.041)**2));
          return [x,Math.min(2.167,h),-.022];
        };
        for(let i=0;i<28;i++){
          const a=punt(i),b=punt(i+1);
          vlak(M,F,[[a[0],.043,-.022],[b[0],.043,-.022],b,a],[0,0,1],lak);
        }
        for(let i=1;i<16;i++){
          const z=.035+i*.134,v=Math.sqrt(1.336**2-Math.max(0,z-.892)**2);
          const x=Math.max(2.182,3.041-v),X=Math.min(4.376,3.041+v);
          blok(x,X,z,z+.012,-.025,-.017,bies,D);
          if(x>2.183)blok(2.182,x,z,z+.009,-.03,-.023,zink,D);
          if(X<4.375)blok(X,4.376,z,z+.009,-.03,-.023,zink,D);
        }
        blok(2.403,2.481,.612,.668,-.022,.032,kl('#2c2627'),D);
        // Brede witte windveren boven het kleine venster in het topvlak.
        for(const [x,X,y,Y] of [[-.092,2.8,2.766,5.092],[2.8,5.204,5.092,3.186]]){
          const a=[x,y-.317,.163],b=[X,Y-.317,.163],c=[X,Y,.163],e=[x,y,.163];
          vlak(M,F,[a,b,c,e],[0,0,1],lijst);
          vlak(M,F,[a,[x,y-.317,-.025],[X,Y-.317,-.025],b],[Y-y,x-X,0],wit);
          stang(F,'glad',e,c,.042,lijst,true);
        }
        return;
      }
      if(d.model==='parallelgoot'){
        const pan=kl('#77756a'),rib=kl('#8c897b'),hout=kl('#b3b0a7');
        const x=-.143,X=2.637;
        vlak(M,F,[[x,2.061,.618],[X,2.061,.618],[X,2.361,-.123],[x,2.361,-.123]],[0,1,.405],pan);
        for(let j=0;j<=16;j++){
          const s=x+j*(X-x)/16;
          stang(F,'glad',[s,2.062,.619],[s,2.371,-.123],.047,rib);
        }
        for(let i=0;i<4;i++)stang(F,'glad',[x,2.062+.082*i,.616-.202*i],
          [X,2.062+.082*i,.616-.202*i],.031,kl('#524f4a'));
        blok(x,X,1.985,2.061,.566,.624,hout);
        for(const s of [.105,2.135]){
          blok(s-.026,s+.027,1.521,2.274,.009,.061,hout,D);
          stang(F,'glad',[s,1.576,.03],[s,2.071,.493],.049,hout);
        }
        return;
      }
      if(d.model==='tentdak'){
        // De vier hoeken en de top komen uit de lokale hoogtemeting.
        // Bronvolgorde s, d, z. In het winkelstelsel is dat s, z, d.
        const om=([x,o,z])=>[x,z,o],top=om(d.top),rand=d.rand.map(om);
        const dak=kl(d.kleur),lijst=kl(d.lijst),rib=kl(d.rib);
        const tussen=(a,b,f)=>a.map((v,j)=>v+(b[j]-v)*f);
        const laag=(p,g)=>[p[0],p[1]-g,p[2]];
        const drie=(a,b,c,N,k)=>{
          // Drie vierhoeken per dakvlak, zodat ook de top eindigt in
          // een echt vlak en in de lichtberekening geen nulvector zit.
          const ab=tussen(a,b,.5),bc=tussen(b,c,.5),ca=tussen(c,a,.5);
          const m=tussen(ab,c,1/3);
          vlak(M,F,[a,ab,m,ca],N,k);
          vlak(M,F,[b,bc,m,ab],N,k);
          vlak(M,F,[c,ca,m,bc],N,k);
        };
        for(let i=0;i<4;i++){
          const a=rand[i],b=rand[(i+1)%4],A=laag(a,.157),B=laag(b,.157);
          const l=b[0]-a[0],u=b[2]-a[2],v=top[0]-a[0],w=top[2]-a[2];
          const h=top[1]-a[1],t=Math.hypot(l,u);
          const uit=[-u/t,0,l/t];
          const N=[-u*h,u*v-l*w,l*h];
          drie(a,b,top,N,dak);
          vlak(M,F,[A,B,b,a],uit,lijst);
          stang(F,'glad',laag(a,.004),laag(b,.004),.042,rib,true);
          stang(F,'glad',laag(a,-.008),laag(top,-.008),.052,rib,true);
          // De horizontale naden onderbreken de kleur heel subtiel
          // op korte afstand. Het overstek heeft aan de onderzijde
          // dezelfde houtkleur als de lijst.
          const n=Math.max(5,Math.round((u*v-l*w)/t/.307));
          for(let j=1;j<n;j++){
            const f=j/n,g=f+.005;
            vlak(D,F,[laag(tussen(a,top,f),-.004),laag(tussen(b,top,f),-.004),
                      laag(tussen(b,top,g),-.004),laag(tussen(a,top,g),-.004)],N,rib);
          }
        }
        vlak(M,F,rand.map(q=>laag(q,.157)).reverse(),[0,-1,0],lijst);
        return;
      }
      if(d.model==='oostpolderkoepel'){
        // De koepel valt op alle drie de meetplaten op. De top ligt een
        // halve meter boven het grijze platte dak. o is hier negatief.
        const x=6.136,o=-6.271,metaal=kl('#868785'),witglas=kl('#e3ebe9');
        zuil(M,F,x,o,6.201,6.32,1.024,1.037,20,metaal);
        let R=1.023,z=6.316;
        for(let i=1;i<=5;i++){
          const a=i*Math.PI/10,r=1.023*Math.cos(a),Z=6.316+.46*Math.sin(a);
          zuil(M,F,x,o,z,Z,R,r,20,witglas);
          R=r;z=Z;
        }
        // Drie ventilatiekanalen staan om de donkere middendoos.
        blok(6.281,7.359,6.191,6.526,-9.434,-8.554,kl('#424443'));
        blok(5.704,6.075,6.213,6.616,-8.993,-8.391,wit);
        blok(7.529,7.868,6.211,6.61,-8.948,-8.316,wit);
        blok(6.541,7.346,6.224,6.63,-9.754,-9.422,wit);
        for(const s of [8.699,9.734,10.294])
          zuil(D,F,s,-7.76,6.21,6.462,.113,.116,8,zink,{deksel:true});
        return;
      }
      if(d.model==='oostpolderglas'){
        // De schoorsteenkop wordt al opgebouwd uit het dakdossier.
        // De doorlopende kolom staat op dezelfde hartlijn en stopt
        // binnen de voet van dat bestaande model.
        const steen=bak(F,'muurtje',true),metsel=kl('#9a7863');
        blok(4.794,5.758,-.053,5.371,-.022,.214,metsel,steen);
        const glas=bak(F,'winkelglas',true),frame=kl('#e3e3da');
        const hoek=(x,o)=>[x,3.267-.146*o,o];
        for(let i=0;i<3;i++){
          const a=1.859+i*.873,b=a+.873;
          vlak(glas,F,[hoek(a,.614),hoek(b,.614),hoek(b,.021),hoek(a,.021)],
              [0,1,.146],kl('#98a3b0'));
        }
        for(const x of [1.859,2.732,3.605,4.478])
          stang(F,'glad',hoek(x,-.015),hoek(x,.657),.057,frame,true);
        for(const o of [.012,.309,.633])
          stang(F,'glad',hoek(1.823,o),hoek(4.526,o),.061,frame,true);
        return;
      }
      if(d.model==='vermare'){
        // De ramen staan in het meetstelsel van Oostweg 27 en 27A. De
        // neggen en het glas blijven ook buiten de detailafstand staan.
        const glas=bak(F,'etalageruit',true),room=kl('#d9cfb6'),aluminium=kl('#929493');
        const gum=kl('#242326'),ijzer=kl('#434341'),warm=kl('#e4dfcd');
        const ruit=(B,x,z,X,Z,o,k)=>vlak(B,F,[[x,z,o],[X,z,o],[X,Z,o],[x,Z,o]],[0,0,1],k);
        const nis=(maat,stijlen,diep,wand,midden=false)=>{
          const [x,z,X,Z]=maat, k=midden?wit:room;
          ruit(M,x,z,X,Z,-diep,wand);
          vlak(M,F,[[x,z,0],[x,z,-diep],[x,Z,-diep],[x,Z,0]],[1,0,0],wand);
          vlak(M,F,[[X,z,-diep],[X,z,0],[X,Z,0],[X,Z,-diep]],[-1,0,0],wand);
          vlak(M,F,[[x,z,.02],[X,z,.02],[X,z,-diep],[x,z,-diep]],[0,1,0],kl('#88827a'));
          vlak(M,F,[[x,Z,-diep],[X,Z,-diep],[X,Z,0],[x,Z,0]],[0,-1,0],kl('#a69985'));
          ruit(glas,x+.024,z+.024,X-.024,Z-.024,-.031,kl('#758587'));
          for(const s of [x,X,...stijlen])blok(s-.033,s+.033,z-.015,Z+.012,-.11,.033,k);
          for(const v of [z,Z])blok(x-.027,X+.027,v-.032,v+.032,-.085,.033,k);
          if(!midden){
            // Het onderste paneel bestaat uit horizontale geprofileerde delen.
            for(let u=.084;u<z-.06;u+=.108)blok(x,X,u,u+.012,.004,.015,kl('#ad9f89'),D);
            blok(x-.024,X+.023,z-.055,z-.008,-.02,.079,room);
          }
          // Terugliggende achterwand met de overgang naar de donkere winkel.
          ruit(D,x+.26,z+.062,X-.19,Z-.28,.012-diep,midden?kl('#302d2b'):kl(x<10?'#817469':'#998878'));
          blok(x+.16,X-.21,Z-.158,Z-.124,-diep+.216,-diep+.324,warm,D);
        };
        nis(d.nissen[0],[7.58,9.03,10.48],1.832,kl('#d8cebb'));
        // Op de straatfoto is het eerste vak van de showroom licht.
        // Het donkere deel met de witte ronde sticker begint rechts
        // van de bakfiets. Laat het glas continu doorlopen.
        ruit(D,6.124,.493,7.914,2.369,-1.784,kl('#f1e7d6'));
        ruit(D,7.911,.493,7.956,2.369,-1.782,kl('#baa994'));
        ruit(D,6.129,.493,7.914,.567,-1.779,kl('#9c9284'));
        nis(d.nissen[1],[13.34,13.76,14.95,17.22,18.41,18.78],2.614,kl('#524843'),true);
        nis(d.nissen[2],[20.80,21.88,22.94,23.93],1.876,kl('#877769'));
        // Smalle vaste zijlichten, doorlopende witte bovenregel en de
        // donkere aluminium schuifpui met grijze opnemer en ondergeleiding.
        blok(12.88,19.193,2.117,2.254,-.136,.056,wit);
        blok(13.71,18.45,2.238,2.302,-.134,.102,wit);
        blok(15.879,16.267,2.235,2.313,.089,.147,ijzer,D);
        for(const [x,X] of [[14.99,16.064],[16.066,17.179]]){
          for(const s of [x+.029,X-.029])blok(s-.032,s+.032,.045,2.112,-.084,.018,ijzer);
          for(const v of [.083,2.085])blok(x,X,v-.033,v+.033,-.079,.024,ijzer);
        }
        blok(14.928,17.238,.006,.035,-.076,.125,aluminium);
        blok(14.973,17.188,.026,.034,-1.593,-.143,kl('#363434'),D);
        // Fiets, bakfiets en kinderfiets. De velgbaan en band delen hun
        // randen. Het frame, de spaken en de rekjes staan op de korte LOD.
        const fiets=(x,z,o,hoek,s,lak,bakfiets=false)=>{
          const c=Math.cos(hoek),u=Math.sin(hoek);
          const p=(a,y,n=0)=>[x+s*(a*c-n*u),z+s*y,o+s*(a*u+n*c)];
          const buis=(a,b,d,k=lak)=>stang(F,'glad',p(...a),p(...b),s*d,k);
          const as= bakfiets? .796:.553,achter=bakfiets?-.747:-.553;
          const wiel=(a,r)=>{
            const q=(j,h,n)=>p(a+Math.cos(j*Math.PI/9)*h,r+Math.sin(j*Math.PI/9)*h,n);
            const N=[-u,0,c],witmetaal=kl('#c2bfb5');
            for(let j=0;j<18;j++){
              for(const [R,b,k,v] of [[r,r-.052,gum,.024],[r-.052,r-.07,witmetaal,.016]])
                vlak(D,F,[q(j,R,v),q(j+1,R,v),q(j+1,b,v),q(j,b,v)],N,k);
              const t=(j+.5)*Math.PI/9;
              vlak(D,F,[q(j,r,-.024),q(j+1,r,-.024),q(j+1,r,.024),q(j,r,.024)],
                [Math.cos(t)*c,Math.sin(t),Math.cos(t)*u],gum);
              if(j<9&&j%2===0)stang(F,'glad',q(j,r-.064,.007),q(j+9,r-.064,.007),.008*s,aluminium);
            }
            buis([a,r,-.067],[a,r,.067],.062,aluminium);
          };
          const r=bakfiets?.253:.341,v=bakfiets?-.339:-.133;
          wiel(achter,.341);wiel(as,r);
          const trap=[v,.315],zadel=[v-.124,.789],voor=[bakfiets?-.026:.402,.748];
          buis([achter,.341],trap,bakfiets?.055:.039);
          buis([achter,.341],zadel,bakfiets?.041:.028);
          buis(trap,zadel,bakfiets?.078:.059);
          buis(zadel,[v-.143,.889],.027,aluminium);
          buis([v-.259,.891],[v-.053,.876],bakfiets?.073:.056,gum);
          if(bakfiets){
            buis(trap,[as,r],.068);
            buis([-.184,.312],voor,.064);
            // De donkere schuine kinderbak, open aan de bovenzijde.
            const A=p(.032,.356,.226),B=p(.512,.328,.226),C=p(.656,.768,.284),E=p(-.064,.829,.284);
            vlak(D,F,[A,B,C,E],[-u,0,c],kl('#27292d'));
            vlak(D,F,[B,p(.512,.328,-.226),p(.656,.768,-.284),C],[c,-.41,u],ijzer);
            vlak(D,F,[p(-.064,.829,-.284),p(.656,.768,-.284),C,E],[0,1,0],gum);
            stang(F,'glad',E,C,.052,gum);
            // De bak staat schuin achter het glas. Ook de buitenste
            // dwarswand en de velg blijven vanaf de zijkant zichtbaar.
            vlak(D,F,[A,E,p(-.064,.829,-.284),p(.032,.356,-.226)],[-c,-.17,-u],kl('#393434'));
            buis([-.061,.798,.293],[.647,.737,.293],.017,kl('#b5aa95'));
            buis([-.064,.829,.284],[-.064,.829,-.284],.042,gum);
          }else{
            buis(trap,voor,.059);
            buis(zadel,voor,.041);
            buis(voor,[as,r],.032);
          }
          buis(voor,[voor[0]-.048,.971],bakfiets?.046:.032,bakfiets?lak:aluminium);
          buis([voor[0]-.048,.971],[voor[0]+.022,1.016],bakfiets?.046:.033,ijzer);
          buis([voor[0]-.03,1.027,-.261],[voor[0]+.024,1.013,0],.035,gum);
          buis([voor[0]-.03,1.027,.261],[voor[0]+.024,1.013,0],.035,gum);
          buis([achter+.105,.705],[achter-.237,.705],.031,ijzer);
          buis([achter-.177,.705],[achter,.341],.02,ijzer);
          buis([v,.315,.026],[v,.315,.103],.134,ijzer);
          buis([v,.315,.107],[v+.12,.229,.107],.024,aluminium);
          buis([v+.12,.229,.108],[v+.12,.229,.201],.034,gum);
        };
        fiets(7.051,.486,-.874,.604,1.012,kl('#22252a'),true);
        fiets(9.346,.484,-1.031,-.48,.913,kl('#897058'));
        fiets(14.031,.033,-1.098,.691,.877,kl('#a7ac9f'));
        fiets(18.053,.033,-1.289,-.622,.841,kl('#a54e37'));
        fiets(21.026,.523,-.876,.427,.933,kl('#873b32'));
        fiets(23.297,.525,-1.176,-.306,.719,kl('#729b95'));
        // Kleine raamsticker en het geprinte informatieblad bij de deuren.
        // Onleesbare prijzen en openingstijden worden niet ingevuld.
        const merk=vakBord({beeld:'vermare',b:1.518,h:.153,ppm:236});
        prent(F,[[6.411,.602,.002],[7.218,.602,.002],[7.218,.758,.002],[6.411,.758,.002]],[0,0,1],merk,[0,.626]);
        const blad=(x,z,b,h,o,k)=>{
          ruit(D,x-b/2,z,x+b/2,z+h,o,k);
          for(let j=0;j<4;j++)ruit(D,x-.364*b,z+h*(.735-.143*j),x+b*(j===3?.116:.37),
            z+h*(.736-.143*j+(j===0?.092:.027)),o+.003,kl('#55595a'));
        };
        blad(15.692,1.281,.218,.314,.001,warm);
        blad(16.361,1.247,.204,.282,.002,warm);
        blad(14.761,.817,.183,.263,.004,warm);
        blad(17.473,.852,.229,.373,.002,warm);
        blad(11.087,1.503,.284,.275,.001,warm);
        blok(10.906,11.238,1.829,1.982,-.017,.006,ijzer,D);
        for(const [x,z,b,h,k] of [[15.931,1.577,.117,.072,'#2d4d74'],[16.236,1.736,.171,.071,'#689492'],
            [16.228,1.589,.16,.07,'#af5142'],[16.232,1.403,.123,.149,'#efbc4a'],[13.511,1.507,.239,.116,'#a03d33']])
          ruit(D,x-b*.5,z,x+b*.5,z+h,.002,kl(k));
        const post=vakBord({beeld:'dhl',grond:'#ffcb13',b:.217,h:.094,ppm:437});
        prent(F,[[13.009,1.584,.002],[13.233,1.584,.002],[13.233,1.68,.002],[13.009,1.68,.002]],[0,0,1],post);
        // De oranje vlag links van het naambord.
        stang(F,'metaal',[11.934,3.876,.058],[11.897,4.504,.867],.022,aluminium);
        const vlag=kl('#bd542e');
        const banen=[
          [[11.883,4.429,.791],[11.91,4.216,.528]],
          [[11.918,4.101,.766],[12.105,3.973,.421]],
          [[12.031,3.813,.847],[12.232,3.718,.447]],
          [[12.123,3.591,.919],[12.367,3.484,.486]]];
        for(let i=1;i<banen.length;i++){
          const [a,b]=banen[i-1],[c,e]=banen[i];
          vlak(D,F,[c,e,b,a],[.773,.07,.45],vlag);
          vlak(D,F,[a,b,e,c],[-.773,-.07,-.45],vlag);
        }
        // Regenpijpen en luchtleiding met spiraalslang tussen deur en pompen.
        for(const x of [11.783,19.403]){
          zuil(M,F,x,.077,.014,2.369,.044,.044,8,wit);
          for(const h of [.319,2.157])zuil(D,F,x,.077,h,h+.037,.054,.054,8,aluminium);
        }
        blok(19.495,19.803,.936,1.642,.017,.24,aluminium,D);
        blok(19.513,19.788,.978,1.621,.233,.251,warm,D);
        for(let i=0;i<8;i++){
          const x=19.544+.03*i;
          blok(x,x+.009,1.032,1.498,.251,.257,aluminium,D);
        }
        let slang=[19.684,.946,.188];
        for(let i=1;i<=38;i++){
          const p=[19.684+.026*Math.sin(i*Math.PI/2),.942-.021*i,.19+.031*Math.cos(i*Math.PI/2)];
          stang(F,'glad',slang,p,.012,ijzer);slang=p;
        }
        // Drie afzonderlijke doorschijnende telvensters, gekleurde grepen
        // en bovenhouders op de bestaande pompzuilen onder de boogkap.
        for(let i=-1;i<=1;i++){
          const x=22.62+1.67*i;
          blok(x-.326,x+.326,1.609,1.876,2.551,2.658,ijzer,D);
          blad(x,1.639,.579,.212,2.664,kl('#c2a184'));
          for(let j=0;j<3;j++){
            const y=1.307+.067*j;
            blok(x+.144,x+.292,y,y+.009,2.895,2.898,warm,D);
          }
          ruit(D,x-.304,1.293,x-.068,1.477,2.898,kl('#9fa8a1'));
          for(let j=0;j<3;j++)ruit(D,x-.239,1.311+j*.059,x-.084,1.336+j*.059,2.904,ijzer);
          for(const s of [-1,1]){
            const a=x+s*.342;
            stang(F,'glad',[a,.91,2.89],[a+s*.034,1.131,2.822],.074,
              s>0?kl('#e2911e'):kl('#307845'));
          }
        }
        return;
      }
      if(d.model==='oost48a'){
        // De kap is bekleed met de normale pannenlaag van de huizen.
        // De boeiboorden, overstekken en dakramen volgen de helling 59,2°.
        const {staaf,G,A,ruit,donker,rub,staal}=machine(F);
        const licht=kl('#e3e1dc'),grijs=kl('#525559'),lei=kl('#34373b'),pijp=kl('#afada9');
        const c=3.6042,nok=9.746,goot=3.085,l=3.9652,r=(nok-goot)/l;
        for(const kant of [-1,1]){
          const x=c+kant*l;
          for(const [a,b] of [[.031,.252],[-12.38,-12.001]]){
            staaf(x,goot-.093,c,nok-.093,a,b,.246,licht);
            staaf(x+kant*.035,goot+.022,c,nok+.029,a-.032,b+.046,.11,lei);
          }
          blok(x-.373,x+.371,2.852,3.109,-12.378,.365,licht);
          blok(x-.399,x+.397,3.075,3.134,-12.39,.388,kl('#c2c1be'));
          blok(x-.354,x+.35,3.123,3.149,-12.366,.344,lei);
          blok(x-.36,x+.35,2.823,2.863,-12.377,.342,wit,D);
        }
        stang(F,'glad',[c,nok+.019,-12.393],[c,nok+.019,.309],.181,grijs,true);
        // Bocht van de lichte hemelwaterafvoer bij de inrit.
        const buis=[[7.148,-.071,.098],[7.147,2.583,.098],[7.201,2.661,.098],
                     [7.529,2.725,.098],[7.575,2.788,.098],[7.574,2.906,.098]];
        for(let i=1;i<buis.length;i++)stang(F,'metaal',buis[i-1],buis[i],.082,pijp,true);
        for(const h of [.381,2.303])blok(7.088,7.204,h,h+.044,.022,.153,staal,D);
        // Rollagen boven de vijf vensters en de dunne, grijze lekdorpels.
        for(const [x,X,z,Z] of [[.989,2.831,.668,2.523],[4.813,5.804,.666,2.515],
                                 [2.212,3.213,4.008,5.434],[3.966,4.967,4.008,5.434],[3.342,3.859,6.732,7.953]]){
          const n=Math.round((X-x+.13)/.063),s=(X-x+.13)/n;
          for(let j=0;j<n;j++){
            const t=x-.065+j*s;
            vlak(D,F,[[t,Z,.02],[t+s-.008,Z,.02],[t+s-.008,Z+.188,.02],[t,Z+.188,.02]],
                 [0,0,1],kl(['#844434','#8d503e','#7c4031','#92523c','#7d4538'][j%5]));
          }
          blok(x-.02,X+.02,z-.044,z+.006,-.066,.069,pijp,D);
        }
        // Twee dakvensters op het westelijke vlak. Ze liggen in het dak,
        // met een smalle lichtgrijze opstand en een donkere glasrand.
        for(const o of [-3.418,-6.323]){
          const x=c+1.155;
          const paneel=(b,t,f,k,B)=>{
            const a=x-b,l=x+b,z=x=>nok-(x-c)*r+f;
            vlak(B,F,[[a,z(a),o-t],[a,z(a),o+t],[l,z(l),o+t],[l,z(l),o-t]],[r,1,0],k);
          };
          paneel(.409,.542,.039,grijs,M);
          paneel(.364,.483,.064,licht,M);
          paneel(.333,.427,.094,kl('#68747a'),M);
          paneel(.329,.421,.107,ruit,G);
        }
        // Metalen pijp, kraag en dubbele regenkap naast de nok.
        const roest=kl('#bdc0bd'),x=4.439,o=-5.112;
        for(const [h,H,R,k] of [[7.725,9.214,.097,roest],[9.164,9.241,.15,grijs],
                                 [9.226,9.302,.069,donker],[9.3,9.357,.153,lei]])
          zuil(M,F,x,o,h,H,R,R,12,k,{deksel:true});
        // De lange dakkapel op het tegenoverliggende dakvlak.
        const a=-8.61,b=-4.404;
        blok(.069,1.414,3.696,5.376,a,b,lei);
        blok(-.057,1.442,5.28,5.459,a-.102,b+.117,licht);
        blok(-.072,1.436,5.443,5.511,a-.133,b+.157,grijs);
        blok(.009,.17,3.901,5.217,a+.104,b-.11,licht);
        for(let j=0;j<4;j++){
          const o=a+.177+j*.978;
          blok(-.007,.054,3.974,5.156,o,o+.896,donker);
          vlak(G,F,[[-.011,3.993,o],[-.011,3.993,o+.892],[-.011,5.125,o+.892],[-.011,5.125,o]],[-1,0,0],ruit);
        }
        blok(10.251,10.451,2.934,3.121,-14.921,-7.471,licht);
        blok(6.042,10.438,2.925,3.122,-14.932,-14.727,licht);
        blok(5.979,6.176,2.924,3.109,-14.911,-12.004,licht);
        return;
      }
      if(d.model==='bruidshuis'){
        const staal=kl('#162323'),grip=kl('#cbc8b9'),glas=bak(F,'etalageruit',true);
        const ivoor=kl('#fff9ec'),parel=kl('#ddd7ce');
        const baan=(B,a,b,z,h,o,k)=>vlak(B,F,[[a,z,o],[b,z,o],[b,h,o],[a,h,o]],[0,0,1],k);
        for(let j=0;j<3;j++){
          const [a,z,b,h]=d.nissen[j],deur=j===1,hoek=deur?2.36:1.689;
          const k=kl(deur?'#302927':'#66534c');
          baan(M,a,b,z,h,-hoek,k);
          vlak(M,F,[[a,z,0],[a,z,-hoek],[a,h,-hoek],[a,h,0]],[1,0,0],k);
          vlak(M,F,[[b,z,-hoek],[b,z,0],[b,h,0],[b,h,-hoek]],[-1,0,0],k);
          vlak(M,F,[[a,z,.03],[b,z,.03],[b,z,-hoek],[a,z,-hoek]],[0,1,0],kl(deur?'#716968':'#c4bcb0'));
          vlak(M,F,[[a,h,-hoek],[b,h,-hoek],[b,h,0],[a,h,0]],[0,-1,0],kl('#ac9d89'));
          // Donkere achtergrond van geplooide banen. De hele rechter
          // etalage loopt achter de brede middenstijl door.
          const n=Math.ceil((b-a)/.117);
          for(let i=0;i<n&&!deur;i++){
            const l=a+(b-a)*i/n,r=a+(b-a)*(i+1)/n;
            const o=-hoek+.113+.038*(i%2),u=-hoek+.113+.038*((i+1)%2);
            vlak(D,F,[[l,z,o],[r,z,u],[r,h,u],[l,h,o]],[(o-u)/(r-l),0,1],
              kl(i%2?'#73635d':'#605351'));
          }
          baan(glas,a+.023,b-.023,z+.024,h-.024,-.062,kl('#829192'));
          for(const s of [a,b])blok(s-.033,s+.038,z,h,-.153,.016,staal);
          for(const v of [z,h])blok(a-.03,b+.03,v-.041,v+.038,-.135,.018,staal);
          if(deur){
            for(const s of [3.535,4.039,4.549])
              blok(s-.034,s+.032,z,s===4.039?2.174:h,-.157,.041,staal);
            for(const v of [.165,.61,1.087,1.566,2.053,2.218])
              blok(3.535,4.549,v-.032,v+.032,-.139,.049,staal);
            blok(3.543,4.54,.029,.198,-.104,.038,staal);
            blok(4.466,4.51,.921,1.159,.042,.084,grip,D);
            blok(4.373,4.497,1.067,1.093,.079,.114,grip,D);
            for(const [s,u,v,h] of [[4.181,4.386,1.314,1.412],[4.225,4.369,1.173,1.286]]){
              baan(D,s,u,v,h,-.047,parel);
              baan(D,s+.014,u-.014,h-.033,h-.019,-.041,k);
            }
          }else{
            for(const s of [a+.207,b-.258]){
              const q=s+(s<a+.31?.076:-.076);
              stang(F,'glad',[s,h-.028,-.324],[q,h-.158,-.247],.082,grip);
              stang(F,'glad',[q,h-.158,-.247],[q,h-.178,-.227],.076,ivoor);
            }
          }
        }
        blok(7.107,7.218,.576,2.548,-.154,.017,staal);
        // Drie paspoppen volgens beide straatbeelden. Een glad lijfje
        // boven een geplooide rok, met sleep, sierband en houten nek.
        const jurk=(x,o,s,tint,trein,bandjes)=>{
          const stof=tint?[kl('#efe8d8'),kl('#fff4e0'),kl('#e1d6c1')]:
            [kl('#f7f6f1'),kl('#fffef6'),kl('#dddedd')];
          const ring=(y,a,b,i)=>{
            const w=i*Math.PI/10,zoom=y<.87;
            const plooi=zoom?(1+.105*Math.cos(10*w+y*.573)):1;
            return [x+s*(a*Math.cos(w)*plooi+trein*Math.max(0,.71-y)**2),
              .601+y*s,o-b*s*Math.sin(w)*plooi];
          };
          const vorm=[[.018,.419,.298],[.056,.415,.295],[.368,.302,.231],[.739,.196,.146],
                      [.888,.149,.124],[.923,.15,.126],[1.121,.189,.147],[1.224,.21,.122],
                      [1.32,.081,.078],[1.397,.062,.061]];
          for(let j=1;j<vorm.length;j++){
            const a=vorm[j-1],b=vorm[j];
            for(let i=0;i<20;i++){
              const w=Math.PI*(i+.5)/10;
              const kleur=j===9?kl('#bea589'):j===8?kl('#e2d3bb'):j===5||j===1?parel:
                stof[j<5?(i%2?1:2):0];
              vlak(D,F,[ring(...a,i),ring(...a,i+1),ring(...b,i+1),ring(...b,i)],
                [Math.cos(w),(a[1]-b[1])/(b[0]-a[0]),-Math.sin(w)],kleur);
            }
          }
          if(bandjes)for(const e of [-1,1])
            stang(F,'glad',[x+s*e*.168,.601+1.191*s,o+.091],[x+s*e*.095,.601+1.31*s,o+.041],.028,ivoor);
          zuil(D,F,x,o,.601+1.397*s,.601+1.413*s,.064,.048,9,kl('#9c8868'),{deksel:true});
          bol(D,F,x+.09,.601+.912*s,o+.114,.047,ivoor,6,.844);
        };
        jurk(1.901,-.732,1.083,false,-.426,true);
        jurk(6.735,-.864,1.096,true,.214,false);
        jurk(7.866,-.817,1.112,false,.508,true);
        return;
      }
      if(d.model==='bruidsboog'){
        const deur=kl('#242527'),rand=kl('#8d795f'),glas=bak(F,'etalageruit',true);
        // Eén blad over de gevelopdeling, onder een ondiepe segmentboog.
        blok(1.606,3.636,.04,2.144,-.132,-.029,deur);
        for(let j=1;j<10;j++)blok(1.608,3.633,j*.212,j*.212+.013,-.033,-.017,kl('#36383c'),D);
        blok(1.51,3.733,2.164,2.244,-.048,.081,rand);
        blok(1.73,3.399,2.246,2.313,-.049,.051,rand);
        const lijn=i=>2.824+.091*Math.sin(Math.PI*i/16);
        blok(1.728,3.423,2.23,2.975,-.174,-.113,kl('#353840'));
        vlak(glas,F,[[1.787,2.31,-.057],[3.364,2.31,-.057],[3.364,2.824,-.057],[1.787,2.824,-.057]],
             [0,0,1],kl('#76818a'));
        for(let i=0;i<16;i++){
          const x=1.741+1.669*i/16,X=x+1.669/16;
          const a=[x,lijn(i),.042],b=[X,lijn(i+1),.042];
          vlak(M,F,[a,b,[X,b[1]+.085,.042],[x,a[1]+.085,.042]],[0,0,1],rand);
          vlak(M,F,[[x,2.765,.011],[X,2.765,.011],b,a],[0,0,1],deur);
        }
        for(const x of [1.749,3.381])blok(x-.039,x+.034,2.246,2.839,-.095,.043,rand);
        blok(2.539,2.591,2.293,2.884,-.114,.013,deur);
        blok(1.761,3.385,2.536,2.58,-.114,.013,deur);
        return;
      }
      if(d.model==='bloemtafels'){
        // De verkooptafels staan op de plekken van de vier oude massieve
        // bakken. De twee lengterijen sluiten exact op de bestaande poten
        // en de buizen onder de losse zonneschermen aan.
        const staal=bak(F,'metaal'),al=kl('#bfc3bc'),donker=kl('#505657'),pot=kl('#5d4739');
        const blad=['#405520','#5f742e','#547732','#334b27','#77934c'].map(kl);
        const bloei=['#df6743','#fcdfbc','#a74343','#e27797','#f0b858','#98468a',
                    '#f5efdd','#824d97','#d83b61','#9a5c8e'].map(kl);
        // Een lage rozet en vijf afwisselend opstaande bladeren per pol.
        // Het kleuraccent is opgebouwd uit schuine bloembladen.
        const pol=(x,o,z,i,k,hoog=1)=>{
          const a=i*2.39996,r=.132+.032*Math.sin(i);
          for(let j=0;j<6;j++){
            const t=a+j*1.0472,c=Math.cos(t),u=Math.sin(t);
            const R=r*(1+.18*Math.cos(3*t));
            const h=(.088+.087*(j%2)+.052*Math.cos(i+j))*hoog;
            const punt=[x+R*c,z+h,o+R*u],basis=[x,z-.023,o];
            const l=[x+R*.47*c-.06*u,z+h*.724,o+R*.47*u+.06*c];
            const b=[x+R*.47*c+.06*u,z+h*.724,o+R*.47*u-.06*c];
            vlak(D,F,[basis,l,punt,b],[-h*c,R,-h*u],blad[(i+j)%5]);
          }
          if(k<0)return;
          for(let j=0;j<3;j++){
            const t=a+j*2.0944,x0=x+.083*Math.cos(t),y=z+.17*hoog+.032*Math.sin(t),o0=o+.083*Math.sin(t);
            const R=.061+.022*Math.sin(i*.47+j);
            const kleur=bloei[(k+((i+j)%7===0?1:0))%bloei.length];
            vlak(D,F,[[x0-R,y,o0],[x0,y+.021,o0+R],[x0+R,y,o0],[x0,y+.023,o0-R]],[0,1,0],kleur);
            vlak(D,F,[[x0-R*.81,y-.04,o0+.009],[x0+R*.73,y-.037,o0+.006],
              [x0+R*.68,y+.052,o0-.023],[x0-R*.63,y+.049,o0-.028]],[0,.31,1],kleur);
          }
        };
        let teller=0;
        const tafel=(x,b,o,O,rijen,oud=false,breed=4)=>{
          const a=x-b*.5,X=x+b*.5;
          blok(a,X,.526,.614,o,O,al,D);
          blok(a+.021,X-.021,.615,.667,o+.022,O-.022,kl('#3e352a'),D);
          blok(a,X,.481,.554,O-.022,O+.014,al,D);
          blok(a,X,.494,.56,o-.011,o+.022,al,D);
          for(const s of [a+.026,X-.026]){
            blok(s-.027,s+.026,.583,.677,o,O,al,staal);
            blok(s-.017,s+.018,.136,.181,o,O,donker,staal);
            for(const q of [o+.094,(o+O)*.5,O-.094]){
              if(!oud)stang(F,'metaal',[s,.018,q],[s,.541,q],.041,donker);
              blok(s-.032,s+.036,.007,.084,q-.037,q+.034,donker,D);
            }
          }
          const n=Math.max(2,Math.round((O-o)/.313));
          for(let j=0;j<n;j++){
            const k=rijen[Math.floor(j*rijen.length/n)];
            for(let u=0;u<breed;u++){
              const i=++teller;
              pol(a+(u+.5)*b/breed+.033*Math.sin(i),o+(j+.53)*(O-o)/n,.671,i,k,k<0?1.54:1);
            }
          }
          bots([F.kaart(a,o),F.kaart(X,o),F.kaart(X,O),F.kaart(a,O)]);
        };
        tafel(8.55,1.278,-6.11,-2.16,[8,6,6,5,7,-1],true);
        tafel(11.43,1.278,-6.11,-2.16,[2,4,0,3,-1],true);
        tafel(8.55,1.246,-10.387,-6.437,[0,3,6,4,2]);
        tafel(11.43,1.246,-10.194,-6.478,[2,0,1,8]);
        tafel(5.585,1.015,-3.102,-.575,[-1,-1,6,-1],false,3);
        // Kleine bloempotten staan afzonderlijk bij de poten aan het pad.
        for(const [x,o,k] of [[7.84,-1.882,3],[7.54,-4.55,6],[7.468,-6.773,2],[5.265,-.297,-1]]){
          zuil(D,F,x,o,.012,.157,.088,.123,7,pot,{deksel:true});
          zuil(D,F,x,o,.15,.179,.124,.131,7,donker,{deksel:true});
          pol(x,o,.183,++teller,k,1.342);
        }
        // Diagonale voeten van de staanders langs het open looppad.
        for(let i=0;i<4;i++){
          const o=-1.67-i*2.27;
          for(const v of [-1,1])stang(F,'metaal',[7.79,.236,o],[7.79+v*.214,.021,o],.024,donker);
        }
        // De dubbele buitenspot aan het uiteinde van de gele rand.
        stang(F,'metaal',[4.661,2.77,.232],[4.663,3.719,.232],.047,donker);
        for(const y of [3.41,3.669]){
          stang(F,'metaal',[4.667,y,.235],[5.073,y,.236],.023,donker);
          stang(F,'glad',[5.076,y,.237],[5.137,y-.153,.286],.108,donker);
        }
        return;
      }
      if(d.model==='neelsentree'){
        // Terugliggende deur in een blauw portaal met gele zijstijlen.
        const blauw=kl('#232e63'),geel=kl('#f1cf43'),glas=bak(F,'etalageruit',true);
        const grijs=kl('#878f84'),zwart=kl('#2e2f30');
        const x=1.316,X=4.419;
        blok(x,X,.011,2.344,-2.331,-2.215,kl('#41372d'));
        for(const q of [x,X])blok(q-.048,q+.044,.005,2.348,-2.243,.051,blauw);
        blok(x,X,2.074,2.353,-2.295,.113,blauw);
        blok(x,X,-.008,.034,-2.229,.042,grijs);
        for(const q of [1.476,2.214,3.511,4.223]){
          blok(q-.057,q+.042,.032,2.097,-.117,.085,blauw);
          blok(q-.045,q+.018,.103,2.068,.064,.097,geel);
        }
        blok(2.833,2.874,.031,2.071,-.156,-.051,zwart);
        vlak(glas,F,[[x,.043,-.092],[X,.043,-.092],[X,2.082,-.092],[x,2.082,-.092]],
          [0,0,1],kl('#667782'));
        // Smalle karren opzij van de entree en lage schappen binnen.
        for(const [a,b,o] of [[.243,1.259,.609],[4.216,5.174,.733],[1.451,4.251,-1.687]]){
          for(const s of [a,b])stang(F,'metaal',[s,.055,o],[s,1.87,o],.039,grijs);
          const n=Math.round((b-a)/.239);
          for(let j=0;j<4;j++){
            const z=.167+j*.433;
            blok(a,b,z,z+.034,o-.262,o+.068,grijs,D);
            for(let i=0;i<n;i++){
              const q=a+(i+.5)*(b-a)/n;
              zuil(D,F,q,o-.068,z+.035,z+.152,.077,.102,6,kl('#774e3b'),{deksel:true});
              const k=kl(['#657637','#647943','#a85153','#cd9356','#997394'][(j*6+i)%5]);
              zuil(D,F,q,o-.068,z+.134,z+.292,.114,.063,5,k,{deksel:true});
            }
          }
        }
        return;
      }
      if(d.model==='rijkskap'){
        // De rieten punt houdt zijn gemeten vorm. De dubbele witte
        // rand ligt in het zicht vlak achter de snijrand.
        const k=kl('#e4e6e5'),licht=kl('#f1f0eb');
        for(const [x,z,X,Z] of [[-1.242,4.07,1.803,7.646],[1.803,7.646,4.758,4.07]]){
          const a=[x,z-.398,.786],b=[X,Z-.398,.786];
          vlak(M,F,[a,b,[X,Z-.148,.786],[x,z-.148,.786]],[0,0,1],k);
          vlak(M,F,[a,[x,z-.398,-.078],[X,Z-.398,-.078],b],[Z-z,x-X,0],licht);
          stang(F,'glad',a,b,.054,licht,true);
        }
        // De witte muur heeft naast de ingang een terugspringende
        // dagkant onder de entreeplaat.
        blok(.318,.402,.051,2.289,.006,.064,wit);
        blok(3.256,3.328,.041,2.289,.006,.064,wit);
        return;
      }
      if(d.model==='landhuis11'){
        const crème=kl('#e3dace'),zwart=kl('#242630'),rand=kl('#303039'),ijzer=kl('#25272a');
        for(const x of [.574,2.984,8.023,10.444]){
          for(const j of [-1,1]){
            const a=j<0?x-.503:x+1.199;
            blok(a,a+.478,.75,3.019,.021,.077,zwart);
            for(const z of [.966,1.803,2.775]){
              blok(a+.024,a+.452,z,z+.034,.077,.098,ijzer,D);
              const u=j<0?a+.43:a+.03;
              blok(u-.02,u+.019,z-.024,z+.062,.088,.117,ijzer,D);
            }
            for(const s of [.046,.403])blok(a+s,a+s+.026,.791,2.964,.077,.09,rand,D);
          }
          blok(x-.047,x+1.23,.682,.751,-.022,.123,crème,D);
        }
        // Twee wit geschilderde pilasters met geprofileerde kroonlijst.
        for(const x of [5.574,6.883]){
          blok(x-.104,x+.103,.036,2.94,-.082,.159,crème);
          for(const [z,h,r,o] of [[.013,.217,.138,.189],[.217,.269,.121,.173],
              [2.774,2.873,.14,.191],[2.872,2.944,.167,.233]])blok(x-r,x+r,z,h,-.073,o,wit,D);
        }
        for(const [z,h,b,o] of [[2.902,2.99,.937,.227],[2.986,3.153,1.004,.306],[3.147,3.228,1.11,.398],[3.219,3.261,1.138,.417]]){
          blok(6.221-b,6.221+b,z,h,-.135,o,z>3.218?zink:crème);
        }
        blok(5.343,7.087,-.137,.072,-.186,.415,kl('#88807a'));
        for(const x of [5.158,7.221]){
          lantaarn(F,x,2.114,.324,.757);
          const pot=kl('#37363a'),blad=kl('#33542b');
          zuil(M,F,x,.413,.023,.386,.168,.247,10,pot,{deksel:true});
          zuil(D,F,x,.413,.357,.413,.26,.26,10,ijzer,{deksel:true});
          bol(D,F,x,.54,.408,.242,blad,7,.724);
          for(let j=0;j<13;j++){
            const v=j*2.39,r=.209*Math.sqrt(j/12);
            bol(D,F,x+Math.cos(v)*r,.692-.111*j/12,.412+Math.sin(v)*r,.053,
                j%3?kl('#ece3b8'):wit,4);
          }
        }
        // Witte wang en venster onder de smalle lijst. Laat het
        // gemeten dak erboven ongemoeid en volg de witte lage goot.
        for(const [a,b] of [[-.034,5.894],[8.712,13.053]]){
          blok(a,b,3.669,3.844,.231,.419,wit);
          blok(a-.009,b+.009,3.814,3.867,.179,.442,zink,D);
        }
        // Open metalen kap boven de rechterschoorsteen, niet massief.
        const kop=12.585,as=-4.308;
        for(const x of [kop-.364,kop+.364])for(const u of [as-.441,as+.441])
          blok(x-.024,x+.024,9.638,9.947,u-.023,u+.023,ijzer,D);
        blok(kop-.54,kop+.54,9.917,9.988,as-.616,as+.616,ijzer);
        const punten=[[-.551,.617],[.551,.617],[.551,-.617],[-.551,-.617]];
        for(let i=0;i<4;i++){
          const [a,u]=punten[i],[b,v]=punten[(i+1)%4],p=[kop,10.289,as];
          vlak(M,F,[[kop+a,9.988,as+u],[kop+b,9.988,as+v],p,p],[a+b,2.1,u+v],kl('#3a434c'));
        }
        // Zeeuwse vlag in het gazon, buiten de rijlijn. Het doek volgt de
        // windrichting van de overige vlaggen in de wereld.
        const x=-4.61,o=3.292,g=grond(...F.kaart(x,o))-F.g,top=g+8.811;
        zuil(M,F,x,o,g-.157,top,.061,.039,9,kl('#e8e7e2'),{deksel:true});
        bol(M,F,x,top+.041,o,.087,kl('#b4914a'),6);
        for(const h of [top-.173,top-1.719])stang(F,'glad',[x,h,o],[x+.098,h,o],.025,crème);
        vlaggenOpErf.push([F,x+.058,o,top-.178,vakBord({beeld:'zeeuwseVlag',b:2.29,h:1.524,ppm:135})]);
        return;
      }
      if(d.model==='werk11c'){
        const {staaf}=machine(F);
        const licht=kl('#eeebe3'),lijst=kl('#dcd8d0');
        const midden=5.901;
        staaf(-.157,3.809,midden,9.931,.011,.233,.21,lijst);
        staaf(midden,9.931,11.986,3.75,.011,.233,.21,lijst);
        blok(midden-.052,midden+.052,9.496,10.369,.155,.31,licht);
        bol(D,F,midden,10.423,.231,.086,licht,6);
        return;
      }
      if(d.model==='den15'||d.model==='schuurtje23'){
        const {staaf,wiel,zicht}=machine(F);
        const schuur=d.model==='schuurtje23',inkt=kl('#26292c');
        const dak=schuur?[[-.153,3.019],[2.759,4.478],[6.461,2.657]]:[[-.13,5.208],[3.32,7.311],[6.875,5.184]];
        for(let i=0;i<2;i++){
          const [a,z]=dak[i],[b,h]=dak[i+1];
          staaf(a,z,b,h,.038,.171,.194,wit);
          staaf(a,z+.105,b,h+.105,-.18,.187,.041,inkt);
        }
        if(schuur){
          // De smalle metalen pijl op de nok en de twee uiteinden.
          const x=2.759,h=5.006;
          blok(x-.019,x+.019,4.431,h+.135,-.137,-.098,inkt,D);
          staaf(x-.272,h,x+.257,h,-.14,-.095,.025,inkt,D);
          zicht([[x-.391,h],[x-.25,h-.085],[x-.25,h+.085]],-.088,inkt,D);
          zicht([[x+.197,h-.04],[x+.364,h+.016],[x+.39,h+.104],[x+.209,h+.051]],-.088,inkt,D);
          wiel(x,h,-.171,-.062,.056,inkt,D);
          wiel(x,3.985,.024,.069,.081,inkt,D);
          wiel(x,3.985,.069,.077,.038,zink,D);
        }
        return;
      }
      if(d.model==='ton23'||d.model==='tuin21'){
        const V=stelsel(F.x,F.y,...F.r,...F.n,grond(F.x,F.y));
        const {blok,staaf}=machine(V);
        const bus=(x,o,a,b,r,R,k,n=12,B=D)=>zuil(B,V,x,o,a,b,r,R,n,k,{deksel:true});
        if(d.model==='ton23'){
          const klaver=kl('#203f37'),groen=kl('#152f2b');
          blok(-.247,.247,-.137,.142,-.224,.226,kl('#837866'),D);
          bus(0,0,.142,1.057,.248,.251,klaver,16,M);
          for(const y of [.168,.452,.765,1.049])
            bus(0,0,y,y+.036,.272,.272,groen,16);
          bus(0,0,1.085,1.133,.268,.208,klaver);
          blok(-.028,.028,.218,.268,.218,.332,zink,D);
          return;
        }
        const kunststof=kl('#ebeae5'),schaduw=kl('#bfc3c3'),hout=kl('#9c6647'),groen=kl('#466537');
        // Lage stoel met de open rug. De spijlen waaieren uit naar de
        // gebogen lijst, de twee armleuningen lopen iets op naar achter.
        blok(-.292,.292,.386,.437,-.224,.221,kunststof);
        for(const i of [-1,1]){
          const x=i*.282;
          for(const o of [-.22,.19])staaf(i*.334,-.057,x,.438,o-.027,o+.041,.055,kunststof);
          staaf(x,.421,i*.333,.649,.142,.197,.038,kunststof,D);
          stang(V,'glad',[x,.777,-.174],[i*.332,.638,.184],.052,kunststof,true);
        }
        const rand=u=>[.331*u,.891-.086*u*u,-.29+.129*u*u];
        for(let i=-6;i<=6;i++){
          const u=i/6,r=rand(u);
          stang(V,'glad',[u*.224,.431,-.21+.068*u*u],r,.032,kunststof,true);
          if(i<6)stang(V,'glad',r,rand((i+1)/6),.046,kunststof,true);
        }
        for(const [x,o,v,r,k] of [[-.697,.137,0,.163,kl('#444440')],[-.403,.274,0,.134,hout],[.575,.163,0,.108,schaduw],[.907,.016,.385,.157,hout]]){
          if(v)bus(x,o,-.07,v,.145,.143,kl('#998c79'),9);
          bus(x,o,v-.016,v+r*1.72,.69*r,r,k);
          const z=v+r*1.61;
          bus(x,o,z,z+.034,r*1.093,r*1.093,k);
          bus(x,o,z+.034,z+.042,r*.926,r*.926,kl('#332f28'));
          for(let j=0;j<7;j++){
            const a=j*2.39,y=z+.112+(j%3)*.039,w=x+Math.sin(a)*r,b=o+Math.cos(a)*r;
            stang(V,'glad',[x,z+.034,o],[w,y,b],.043,groen,true);
            bus(w,b,y-.059,y,.059,.02,j%3===0?wit:groen,5);
          }
        }
        return;
      }
      if(d.model==='oostschuur'){
        // De schuur heeft een smalle witte bies onder de oranje pannen.
        // De schuine lijnen volgen het gemeten, asymmetrische dak.
        const staal=kl('#686768'),mat=kl('#e4e4df'),zwart=kl('#202127');
        for(const [a,b] of [[[.021,2.54,.088],[1.854,5.421,.088]],
                           [[1.854,5.421,.088],[3.432,2.835,.088]]]){
          stang(F,'glad',a,b,.037,mat,true);
        }
        // De platte scharnieren worden op het originele deurvlak gelegd,
        // over het reeds bestaande verticale profiel van de beide helften.
        blok(1.812,1.856,.046,2.222,-.091,-.061,mat,D);
        blok(.559,3.114,.002,.048,-.109,.04,staal,D);
        for(const z of [.181,2.077])for(const kant of [-1,1]){
          const s=kant<0?.619:3.051;
          const a=kant<0?s:s-.585;
          blok(a,a+.585,z-.022,z+.023,-.091,-.052,mat,D);
          blok(s-.017,s+.018,z-.047,z+.046,-.061,-.026,mat,D);
          for(const x of [s-kant*.086,s-kant*.526])
            blok(x-.008,x+.008,z-.008,z+.008,-.052,-.047,staal,D);
        }
        blok(1.861,1.916,.947,1.156,-.087,-.049,zwart,D);
        blok(1.878,1.998,1.072,1.094,-.054,-.014,staal,D);
        // De foto laat de beide teruggebogen witte pijpen en hun
        // donkere beugels zien. De bestaande bakgoten sluiten erop aan.
        for(const [s,v,z] of [[.157,-.119,2.432],[3.39,3.566,2.736]]){
          const p=[s,z-.199,.106],q=[v,z-.063,.088];
          zuil(M,F,s,.106,.014,z-.195,.036,.036,10,mat);
          stang(F,'glad',p,q,.077,mat,true);
          blok(v-.077,v+.077,z-.107,z+.014,-.062,.137,mat);
          for(const h of [.366,z-.421]){
            zuil(D,F,s,.106,h,h+.028,.042,.042,10,staal);
            blok(s-.014,s+.014,h+.005,h+.024,.003,.075,staal,D);
          }
        }
        return;
      }
      if(d.model==='woonpui55'){
        // De oude winkel heeft sinds de verbouwing een doorlopende
        // witte sierlijst. Het middelste vak springt voor de ramen uit.
        const poeder=kl('#e4e0d6'),lijst=kl('#edeae3'),plint=kl('#77736e');
        const staal=kl('#444145'),zwart=kl('#24262b'),kozijn=kl('#edebe6');
        const plaat=(x,z,X,Z,o,k)=>vlak(D,F,[[x,z,o],[X,z,o],[X,Z,o],[x,Z,o]],[0,0,1],k);
        // Drie opeenvolgende knikken in het holle profiel van de lijsten.
        // Ook de zijkanten zijn zichtbaar, vooral bij het blauwe portaal.
        const kroon=(x,X,z,o,t,top=true)=>{
          const banen=[[.018,0],[.039,.028],[.053,.078],[.09,.127],[o-.039,t-.042],[o,t-.021],[o,t]];
          for(let j=1;j<banen.length;j++){
            const [a,y]=banen[j-1],[b,h]=banen[j],k=j===6?zink:j===2?poeder:lijst;
            vlak(M,F,[[x,z+y,a],[X,z+y,a],[X,z+h,b],[x,z+h,b]],[0,a-b,h-y],k);
            for(const q of [x,X]){
              const v=[[q,z+y,.002],[q,z+y,a],[q,z+h,b],[q,z+h,.002]];
              vlak(D,F,q===x?v:v.reverse(),[q===x?-1:1,0,0],k);
            }
          }
          if(top)vlak(M,F,[[x,z+t,o],[X,z+t,o],[X,z+t,-.009],[x,z+t,-.009]],[0,1,0],zink);
          blok(x,X,z-.017,z+.012,-.011,.023,poeder);
        };
        kroon(.198,2.173,2.445,.267,.275);
        kroon(2.586,4.939,2.496,.269,.281);
        kroon(4.939,7.549,2.495,.398,.282);
        kroon(7.549,9.931,2.496,.269,.281);
        // Een dunne donkere zinken rand, direct boven de witte goot.
        blok(2.11,10.448,4.936,5.071,-.034,.374,lijst);
        blok(2.106,10.453,5.069,5.103,-.041,.392,staal);
        blok(2.114,10.45,4.958,4.979,.374,.39,poeder,D);
        blok(2.113,10.446,5.007,5.029,.374,.391,kozijn,D);
        for(let i=0;i<11;i++){
          const x=2.416+.762*i;
          blok(x-.068,x+.068,4.829,4.944,.004,.356,poeder,D);
          blok(x-.052,x+.052,4.796,4.831,.012,.27,lijst,D);
        }
        // Zinken afvoer draait de hoek om ter hoogte van de bovenramen.
        const pijp=[[2.124,4.943,.297],[2.124,4.772,.278],[2.116,4.645,.091],
                    [2.116,3.669,.091],[2.075,3.561,-.081],[2.071,3.167,-.783]];
        for(let j=1;j<pijp.length;j++)stang(F,'metaal',pijp[j-1],pijp[j],.084,zink);
        for(const y of [3.831,4.563])
          zuil(D,F,2.116,.091,y,y+.033,.05,.05,9,staal);

        // Draaiend houtwerk van het eerste raam. De achterliggende
        // donkere ruit in het geometrische kozijn blijft in de nis.
        const glas=bak(F,'etalageruit',true);
        const p=[[3.046,3.904,-.094],[3.691,3.904,.094],
                 [3.691,4.649,.094],[3.046,4.649,-.094]];
        vlak(glas,F,p,[-.28,0,.96],kl('#66727a'));
        for(let i=0;i<4;i++)stang(F,'glad',p[i],p[(i+1)%4],.066,kozijn);
        // Zijportaal en naamloze brievenbussen met ieder een eigen slot.
        for(const x of [.292,.517,1.497,2.076])
          blok(x-.019,x+.019,.061,2.436,-.006,.032,lijst,D);
        blok(.221,2.128,.01,.067,-.124,.043,plint);
        blok(.601,1.432,.142,.178,-.114,-.106,kl('#2e6ab8'),D);
        blok(1.621,2.029,.965,1.735,.019,.157,zwart);
        blok(1.61,2.041,1.723,1.747,.014,.17,staal,D);
        for(let i=0;i<6;i++){
          const z=.981+.122*i;
          plaat(1.629,z,2.021,z+.114,.159,kl('#171b21'));
          blok(1.64,2.015,z+.078,z+.103,.159,.173,kl('#202833'),D);
          plaat(1.641,z+.071,2.014,z+.08,.163,zwart);
          plaat(1.816,z+.032,1.836,z+.048,.163,zink);
          plaat(1.909,z+.028,1.993,z+.064,.162,kl('#414449'));
          plaat(1.914,z+.032,1.988,z+.059,.165,kl('#26292e'));
        }
        // Wandlampen, granieten voeten en in de gevel liggende pilasters.
        for(const [x,X] of [[4.943,5.286],[7.2,7.55]]){
          const c=(x+X)*.5;
          blok(x,X,.011,.289,-.051,.045,plint);
          blok(x+.012,X-.012,.289,2.476,-.014,.038,lijst);
          blok(x+.038,X-.038,.318,2.151,.037,.046,poeder,D);
          blok(x+.046,X-.046,.324,2.145,.046,.048,lijst,D);
          blok(c-.143,c+.144,2.297,2.407,.026,.134,zwart);
          blok(c-.121,c+.117,2.315,2.393,.132,.179,kl('#eeeae1'),D);
        }
        blok(5.266,7.221,2.166,2.485,-.014,.039,lijst);
        blok(5.266,7.22,.006,.052,-.15,.053,plint);
        blok(6.205,6.238,.057,2.152,-.082,.013,kl('#aca99f'),D);
        // De twee zwarte grepen staan aan de binnenste randen van de
        // beide witte deurvleugels, vóór de gordijnen en raamroeden.
        for(const kant of [-1,1]){
          const x=6.221+kant*.079,s=x+kant*.047;
          blok(x-.022,x+.022,1.047,1.432,-.087,-.048,staal,D);
          blok(s-.011,s+.011,1.127,1.354,-.012,.013,zwart,D);
          for(const y of [1.124,1.349]){
            blok(Math.min(x,s)-.009,Math.max(x,s)+.009,y-.009,y+.009,-.047,.012,zwart,D);
            blok(x-.009,x+.009,y-.009,y+.009,-.059,-.035,zwart,D);
          }
        }
        blok(6.282,6.324,.979,1.025,-.087,-.041,staal,D);
        // De opname toont rechts van de dubbele deur een lus zonder
        // belplaat. De korte kabel bij de blauwe deur zit links.
        for(const [x,z,o,r] of [[7.369,1.319,.053,.092],[.365,1.402,.042,.054]]){
          let a=[x-r*.41,z+1.65*r,o];
          for(let i=0;i<=11;i++){
            const v=Math.PI*(.451+.192*i);
            const b=[x+r*Math.cos(v),z+.657*r*Math.sin(v),o+.019+.02*Math.sin(v)];
            stang(F,'glad',a,b,.008,staal);
            a=b;
          }
        }
        return;
      }
      if(d.model==='vaan7'){
        // De schoorsteen zelf staat al in de dakmeting op 8,05 m boven de voet.
        const {staaf,wiel,zicht}=machine(F),ijzer=kl('#2e2e2e'),lood=kl('#5e5c57');
        for(const x of [-.247,.247])for(const o of [-.241,.241])
          blok(x-.019,x+.019,8.059,8.294,o-.019,o+.019,ijzer,D);
        blok(-.401,.401,8.278,8.319,-.408,.408,ijzer);
        for(let i=0;i<4;i++){
          const a=[[-.401,.408],[.401,.408],[.401,-.408],[-.401,-.408]],p=a[i],q=a[(i+1)%4];
          vlak(D,F,[[p[0],8.319,p[1]],[q[0],8.319,q[1]],[0,8.487,0],[0,8.487,0]],
                [p[0]+q[0],2,p[1]+q[1]],i%2?ijzer:lood);
        }
        blok(-.018,.018,8.422,8.928,-.018,.018,ijzer,D);
        staaf(-.314,8.771,.356,8.897,-.021,.021,.027,ijzer,D);
        zicht([[-.442,8.746],[-.292,8.706],[-.32,8.827]],.025,ijzer,D);
        zicht([[.212,8.835],[.385,8.841],[.425,8.965],[.225,8.949]],.025,ijzer,D);
        wiel(0,8.623,-.041,.041,.046,lood,D);
        return;
      }
      if(d.model==='ruit11'){
        const {staaf,vorm}=machine(F);
        const venster=(r,k,u)=>vorm([[0,1.708-r],[r,1.708],[0,1.708+r],[-r,1.708]],u-.019,u,k);
        venster(.399,kl('#b3b0a9'),.025);venster(.341,kl('#292929'),.043);
        venster(.276,kl('#313942'),.061);
        staaf(-.16,1.661,.024,1.844,.062,.066,.01,kl('#717175'),D);
        return;
      }
      if(d.model==='korbeel11'){
        const eik=kl('#483935');
        blok(-.117,2.669,2.706,2.851,-.061,1.394,kl('#dcd8ce'));
        blok(-.118,2.734,2.628,2.794,1.282,1.423,eik);
        for(const x of [-.02,1.812]){
          blok(x-.052,x+.052,1.847,2.745,-.047,.082,eik,D);
          stang(F,'glad',[x,1.915,.067],[x,2.673,1.197],.114,eik,true);
        }
        return;
      }
      if(d.model==='kast11b'){
        const {staaf,vorm,wiel}=machine(F),k=kl('#394b3b'),donker=kl('#272d29'),groen=kl('#8a926e');
        // Twee smalle roosters naast de dubbele deur, beide in de schaduw
        // van de overstek. Het kleine oranje plaatje geeft geen leesbare tekst.
        for(const [x,X] of [[.978,1.871],[2.312,3.073]]){
          blok(x,X,2.034,2.36,-.012,.029,donker);
          for(let a=0;a<6;a++)blok(x+.016,X-.016,2.051+a*.051,2.074+a*.051,.023,.052,zink,D);
        }
        blok(5.415,5.604,.099,2.39,-.159,-.026,k);
        for(const x of [4.702,5.597])blok(x,x+.729,.184,2.281,-.149,-.037,groen,D);
        for(const x of [5.477,5.551]){
          const a=x<5.5?x-.104:x+.104;
          for(const z of [.991,1.319])staaf(x,z,a,z,.029,.084,.031,donker,D);
          blok(a-.019,a+.018,.984,1.325,.038,.087,donker,D);
          for(const z of [.991,1.319])wiel(x,z,-.064,.052,.025,donker,D);
        }
        const oker=kl('#d3963c');
        blok(4.797,5.018,2.102,2.254,-.047,-.019,oker,D);
        blok(5.794,6.039,1.748,2.061,-.049,-.021,oker,D);
        for(const [x,z,X,Z] of [[5.814,1.81,5.916,2.02],[5.916,2.02,6.022,1.81],[6.022,1.81,5.814,1.81]]){
          staaf(x,z,X,Z,-.019,-.011,.013,donker,D);
        }
        vorm([[5.907,1.937],[5.942,1.961],[5.908,1.889],[5.933,1.893],[5.884,1.824],[5.9,1.877],[5.877,1.869]],-.011,-.006,donker,D);
        return;
      }
      if(d.model==='hekje11b'){
        const V=stelsel(F.x,F.y,...F.r,...F.n,grond(F.x,F.y)),{blok}=machine(V);
        const l=kl('#cecbbf');
        for(const x of [-1.483,1.483])zuil(D,V,x,0,-.179,1.017,.054,.054,8,zink,{deksel:true});
        for(const x of [-1.421,.032]){
          for(const z of [.089,.895])blok(x,x+1.384,z,z+.034,-.023,.022,l);
          for(let i=0;i<10;i++){
            const a=x+i*.151;
            blok(a,a+.025,.094,.915,-.014,.016,l,D);
          }
        }
        blok(-.091,.127,.781,.827,.022,.051,zink,D);
        return;
      }
      if(d.model==='aanbouw73'){
        const {staaf}=machine(F),koel=kl('#dcdcd7');
        // Haakse afwerking om de twee in het dossier gemeten overstekken.
        staaf(-.021,3.151,12.827,3.131,1.321,1.447,.101,wit);
        staaf(-.021,3.083,12.827,3.062,1.353,1.437,.039,koel,D);
        blok(-.084,.019,3.094,3.205,-.077,1.449,wit);
        // Gebruik het echte hoekpunt en de as loodrecht op de lange gevel.
        const dwars=stelsel(...F.kaart(12.81,1.384),...F.n,-F.r[0],-F.r[1],F.g);
        const m=machine(dwars);
        m.staaf(.002,3.13,6.753,3.028,-.096,.037,.103,wit);
        m.staaf(.004,3.061,6.753,2.961,-.029,.025,.038,koel,D);
        return;
      }
      if(d.model==='aanbouw73kop'){
        const {staaf}=machine(F);
        staaf(-1.082,3.025,4.274,3.015,-.038,.117,.102,wit);
        const V=stelsel(...F.kaart(4.212,.123),-F.n[0],-F.n[1],...F.r,F.g);
        const m=machine(V);
        m.staaf(0,3.016,11.925,3.182,-.049,.067,.102,wit);
        m.staaf(.004,2.961,11.894,3.122,-.031,.057,.032,zink,D);
        return;
      }
      if(d.model==='pijp73'){
        const [x,y,z,h,b]=d.plaats,V=stelsel(x,y,1,0,0,-1,z);
        zuil(D,V,0,0,-.061,.061,b*.848,b*.706,10,zink,{deksel:true});
        zuil(D,V,0,0,.043,h,b*.5,b*.5,12,kl(d.kleur),{deksel:true});
        zuil(D,V,0,0,h-.054,h+.004,b*.56,b*.58,12,zink,{deksel:true});
        zuil(D,V,0,0,h,h+.009,b*.427,b*.443,12,kl('#35373c'),{deksel:true});
        return;
      }
      if(d.model==='achter55'){
        const {staaf}=machine(F),licht=kl('#d4d7d4');
        staaf(-.057,3.165,20.671,3.301,-.065,.044,.069,licht);
        staaf(-.055,3.109,20.672,3.249,.027,.039,.037,zink,D);
        // Korte haakse leidingen op het platte dak. De gemeten buitenunits
        // worden inclusief roosters opgebouwd in de algemene huismodule.
        for(const [x,z,o] of [[4.255,3.12,-2.936],[15.356,3.2,-2.619]]){
          const a=[x-.411,z+.258,o+.07],b=[x-.632,z+.086,o+.129],c=[x-.599,z+.067,o+.684];
          stang(F,'glad',a,b,.092,licht);stang(F,'glad',b,c,.098,licht);
          zuil(D,F,c[0],c[2],z-.057,z+.096,.115,.091,10,zink,{deksel:true});
        }
        return;
      }
      if(d.model==='goot99'){
        const lood=kl('#757d80');
        for(const [x,o,z] of [[4.587,.283,2.069],[.197,-3.872,1.948]]){
          const v=o<0?-1:1,voet=o-v*.198;
          stang(F,'metaal',[x,z-.063,o],[x,z-.284,voet],.086,lood);
          zuil(D,F,x,voet,-.102,z-.273,.047,.047,8,lood,{deksel:true});
          zuil(D,F,x,o,z-.087,z+.031,.058,.079,10,zink);
          for(const j of [.368,z-.416])
            zuil(D,F,x,voet,j,j+.029,.064,.064,8,kl('#4b5152'));
        }
        return;
      }
      if(d.model==='looijenbak'){
        // De kast is aan de korte zijde tegen de muur gemonteerd.
        const h=d.z+d.h,o=d.uit+d.b,b=d.dik/2,v=vakBord(d);
        blok(-b+.005,b-.005,d.z,h,d.uit-.028,o,kl('#e4dfd6'));
        blok(-b-.004,b+.004,d.z+.014,h-.014,-.008,d.uit+.01,zink);
        for(const k of [-1,1]){
          const a=k>0?o:d.uit,c=k>0?d.uit:o;
          prent(F,[[k*b,d.z,a],[k*b,d.z,c],[k*b,h,c],[k*b,h,a]],[k,0,0],v,null,true);
        }
        return;
      }
      if(d.model==='looijenbogen'){
        // Voor iedere opening een eigen cirkelboog, met de voegen
        // gericht op het middelpunt van die boog.
        const voeg=kl('#a98f78'),cr=kl('#e8e1d3'),neus=kl('#614c40');
        const steen=['#977158','#8a654f','#967357','#805d4a','#a08165'].map(k=>kl(k));
        for(const [x,X,Z,z,h] of d.ramen){
          const c=(x+X)/2,w=(X-x)/2+.008,R=(w*w+h*h)/(2*h),A=Math.asin(w/R);
          const n=Math.max(9,2*Math.round(w/.063)+1);
          const punt=(a,r,o)=>[c+(R+r)*Math.sin(a),Z+.039+h-R+(R+r)*Math.cos(a),o];
          for(let j=0;j<n;j++){
            const a=A*(j*2/n-1),b=A*((j+1)*2/n-1),e=.0038/R;
            const p=punt(a,0,.026),q=punt(b,0,.026);
            vlak(M,F,[[p[0],Z-.003,.026],[q[0],Z-.003,.026],q,p],[0,0,1],cr);
            vlak(M,F,[p,q,punt(b,.113,.026),punt(a,.113,.026)],[0,0,1],voeg);
            vlak(D,F,[punt(a+e,.008,.032),punt(b-e,.008,.032),
              punt(b-e,.11,.032),punt(a+e,.11,.032)],[0,0,1],steen[(j*3+Math.floor(w*13))%5]);
            vlak(D,F,[punt(b,0,.036),punt(a,0,.036),punt(a,0,-.093),punt(b,0,-.093)],
              [-Math.sin(a),-Math.cos(a),0],neus);
          }
          if(z>2)continue;
          // Kleine geglazuurde tegels op de hellende waterslagen.
          const N=Math.round((X-x+.063)/.093),breed=(X-x+.063)/N;
          blok(x-.034,X+.033,z-.097,z-.058,-.1,.145,neus);
          for(let j=0;j<N;j++){
            const s=x-.029+j*breed,t=s+breed-.004,k=steen[(j+3)%5];
            vlak(D,F,[[s,z-.077,.149],[t,z-.077,.149],[t,z-.009,-.082],[s,z-.009,-.082]],[0,1,.294],k);
          }
        }
        return;
      }
      if(d.model==='looijenparfum'){
        // De glasnis en spots komen uit dezelfde bouwer als bij de
        // andere etalages. De twee witte zuilen staan voor een gebloemd
        // achterdoek, met een parfumflacon op de rechter zuil.
        const {b,z,h}=nis(F,d);
        const licht=kl('#eee9de'),brons=kl('#ad8650'),blad=kl('#668256');
        const vlakje=(x,X,u,v,o,k)=>vlak(D,F,[[x,u,o],[X,u,o],[X,v,o],[x,v,o]],[0,0,1],k);
        vlakje(.025,b-.025,z+.018,h-.036,-1.554,kl('#c2a996'));
        const bloemen=vakBord({beeld:'looijenbloem',b:.76,h:1.886,ppm:179});
        prent(F,[[.687,z+.037,-1.341],[1.447,z+.037,-1.341],
              [1.447,h-.042,-1.341],[.687,h-.042,-1.341]],[0,0,1],bloemen);
        for(const x of [.186,2.035]){
          blok(x-.161,x+.164,z+.026,1.359,-.811,-.477,licht,D);
          blok(x-.177,x+.181,1.358,1.392,-.827,-.461,wit,D);
          blok(x-.154,x+.157,z+.012,z+.046,-.81,-.478,kl('#908471'),D);
        }
        const fles=(x,o,b,k,z0,hoog)=>{
          const a=z0+.79*hoog;
          blok(x-b*.5,x+b*.5,z0,a,o-b*.359,o+b*.359,k,D);
          blok(x-b*.37,x+b*.37,z0+.053*hoog,a-.049*hoog,o+b*.355,o+b*.373,kl('#f1e4ce'),D);
          blok(x-b*.12,x+b*.12,a,a+.064*hoog,o-b*.148,o+b*.148,brons,D);
          zuil(D,F,x,o,a+.063*hoog,z0+hoog,b*.226,b*.209,8,brons,{deksel:true});
          vlakje(x-b*.28,x+b*.28,z0+.4*hoog,z0+.448*hoog,o+b*.383,k);
        };
        fles(2.011,-.68,.243,kl('#7ea6a1'),1.392,.441);
        fles(2.144,-.536,.112,kl('#c6867d'),1.392,.191);
        fles(.134,-.667,.144,kl('#b3b0a5'),1.392,.296);
        fles(.273,-.552,.117,kl('#b37151'),1.392,.182);
        // Geen nieuwe lichtbron. Het contrast van de bloemen en de
        // lichte sokkels is voldoende achter het reflecterende glas.
        for(const x of [.546,1.243]){
          zuil(D,F,x,-.746,z+.016,z+.199,.048,.077,8,kl('#9c937d'));
          for(let j=0;j<7;j++){
            const u=j*2.39,y=1.263+.093*Math.sin(u),v=x+.12*Math.cos(u),o=-.741+.074*Math.sin(u);
            stang(F,'glad',[x,z+.112,-.746],[v,y,o],.013,blad);
            vlak(D,F,[[x,z+.182,-.736],[v+.059,y-.151,o],[v,y,o],[v-.016,y-.247,o]],
                 [0,0,1],j%2?blad:kl('#869957'));
            if(j%2===0)bol(D,F,v,y,o,.045,kl('#e8ddcf'),4,.874);
          }
        }
        blok(.256,b-.146,z+.009,z+.06,-1.031,-.89,kl('#c8784d'),D);
        for(const [x,y] of [[.806,-.426],[1.397,-.373],[1.682,-.513]])
          zuil(D,F,x,y,z+.004,z+.045,.042,.04,6,brons,{deksel:true});
        return;
      }
      if(d.model==='looijenrek'){
        // De ruit volgt dezelfde ingemeten opening als voorheen. Het
        // verrijdbare rek staat buiten, links van de glazen winkeldeur.
        const {b,z,h}=nis(F,d);
        const x=.554,o=.624,g=grond(...F.kaart(x,o))-F.g;
        const ijzer=kl('#212126'),rubber=kl('#24242b'),staal=kl('#85817c'),goud=kl('#c2a265');
        const lijn=(a,b,d,k=ijzer)=>stang(F,'metaal',a,b,d,k);
        // Winkelplanken achter het glas. Het midden blijft vrij voor
        // de doorkijk tussen de tassen aan de twee horizontale beugels.
        for(let i=0;i<4;i++){
          const y=z+.377+i*.459;
          blok(.046,b-.034,y,y+.034,-1.543,-1.09,kl('#9d8772'),D);
          for(let j=0;j<4;j++){
            const t=.134+j*.344;
            const k=kl(['#b7b2a1','#9d796b','#b89a7f','#c8bcaa'][(j+i)%4]);
            blok(t,t+.177,y+.034,y+.172+(i+j)%3*.047,-1.394,-1.185,k,D);
          }
        }
        // Eén voet met vier zwenkwielen en een staander in het midden.
        for(const richting of [-1,1]){
          lijn([x-.356,g+.127,o-richting*.227],[x+.356,g+.127,o+richting*.227],.037);
          for(const j of [-1,1]){
            const a=x+j*.34,d=o+j*richting*.216;
            blok(a-.024,a+.024,g+.051,g+.132,d-.024,d+.024,staal,D);
            bol(D,F,a,g+.045,d,.047,rubber,5,.915);
            blok(a-.013,a+.013,g+.032,g+.058,d+.034,d+.049,staal,D);
          }
        }
        zuil(D,F,x,o,g+.119,g+1.904,.022,.021,7,ijzer,{deksel:true});
        for(const y of [g+.962,g+1.826]){
          for(const signe of [-1,1]){
            lijn([x-.409,y,o+signe*.136],[x+.409,y,o+signe*.136],.024);
            lijn([x+signe*.409,y,o-.137],[x+signe*.409,y,o+.137],.024);
          }
          lijn([x,y,o-.143],[x,y,o+.143],.036);
        }
        const tas=(u,v,Y,w,h,draai,hoek,kleur,flap,lint=false)=>{
          const c=Math.cos(draai),s=Math.sin(draai),C=Math.cos(hoek),S=Math.sin(hoek);
          const midden=Y-h*.5;
          const p=(a,y,n)=>{
            const r=a*C-y*S;
            return [x+u+r*c-n*s,midden+a*S+y*C,o+v+r*s+n*c];
          };
          const k=kl(kleur),f=kl(flap),z=-.48*h,t=.46*h,r=w*.511,b=w*.42,q=.053;
          const a=p(-r,z,q),e=p(r,z,q),j=p(b,t,q),l=p(-b,t,q);
          const A=p(-r,z,-q),E=p(r,z,-q),J=p(b,t,-q),L=p(-b,t,-q);
          vlak(D,F,[a,e,j,l],[-s,0,c],k);vlak(D,F,[E,A,L,J],[s,0,-c],f);
          vlak(D,F,[e,E,J,j],[c,.08,s],k);vlak(D,F,[A,a,l,L],[-c,.08,-s],f);
          vlak(D,F,[l,j,J,L],[0,1,0],f);vlak(D,F,[A,E,e,a],[0,-1,0],k);
          const band=lint?-.183*h:.085*h;
          vlak(D,F,[p(-r*.887,band,.058),p(r*.887,band,.058),
                    p(b,t-.012,.058),p(-b,t-.012,.058)],[-s,0,c],f);
          if(!lint)vlak(D,F,[p(-.025,.035*h,.06),p(.025,.035*h,.06),
                          p(.025,.139*h,.06),p(-.025,.139*h,.06)],[-s,0,c],goud);
          const stang=Y>g+1?g+1.838:g+.974;
          const links=p(-b*.761,t,.019),rechts=p(b*.761,t,.019);
          const haak=x+Math.min(.364,Math.max(-.364,u)),roede=o+Math.sign(v)*.136;
          const l0=[haak-.039,stang,roede],r0=[haak+.039,stang,roede];
          lijn(links,l0,.015,k);lijn(l0,r0,.015,k);lijn(r0,rechts,.015,k);
        };
        // Donkere leren schoudertassen achteraan. De zandkleurige tas
        // met lichte band en het ivoorkleurige tasje hangen vooraan.
        for(const U of [-1,1]){
          tas(.239*U,-.176,g+1.565,.339,.343,.561*U,.12*U,'#49362f','#876453');
          tas(.226*U,-.181,g+.661,.321,.313,.263*U,.13*U,'#594641','#926e54');
        }
        tas(-.34,.155,g+1.507,.26,.267,-.241,-.158,'#352f36','#433b3b');
        tas(-.111,.182,g+1.499,.233,.296,.182,.264,'#252328','#4f4747');
        tas(.148,.157,g+1.583,.269,.303,.026,-.289,'#916957','#a8836c');
        tas(.393,.128,g+1.431,.194,.287,.606,.088,'#7e5742','#ad8365');
        tas(.028,.289,g+1.296,.334,.207,-.232,.177,'#c9b8a0','#ddcfb9');
        tas(-.335,.207,g+.616,.317,.294,-.416,-.283,'#ac8154','#dfd1af',true);
        tas(-.091,.118,g+.658,.206,.253,.227,.294,'#a07062','#be978a');
        tas(.131,.218,g+.631,.328,.307,.022,-.097,'#252329','#322e34');
        tas(.414,.167,g+.602,.215,.274,.583,.163,'#af5d35','#bd714c');
        return;
      }
      if(d.model==='piensdeur'){
        const b=d.b,z=d.z,h=z+d.h,r=-d.diepte,stijl=1.147;
        const k=kl(d.k),zwart=kl('#211f22'),klink=kl('#272529'),steen=kl('#8c6651');
        const G=bak(F,'etalageruit',true);
        const recht=(B,a,x,y,t,o,k)=>vlak(B,F,[[a,y,o],[x,y,o],[x,t,o],[a,t,o]],[0,0,1],k);
        // De gemetselde hoeken lopen door tot de stijlen van de terugliggende pui.
        const kant=(x,o,u,v,y,k,s,B=D)=>{
          const p=[[x,v,o],[x,v,u],[x,y,u],[x,y,o]];
          vlak(B,F,s>0?p.reverse():p,[s,0,0],k);
        };
        for(const [x,s] of [[0,1],[b,-1]]){
          kant(x,r,.001,z,h,kl('#9e8774'),s,M);
          const laag=(h-z)/31;
          const kleuren=['#795447','#875e48','#714f43','#835e4a','#865a43'].map(kl);
          for(let j=0;j<31;j++){
            const t=z+j*laag;
            for(let i=0;i<4;i++){
              const a=-.218*i+(j%2?.109:0),q=Math.max(r,a-.211),u=Math.min(0,a);
              if(u-q>.01)kant(x+.005*s,q,u,t+.004,t+laag-.003,kleuren[(j*3+i*i)%5],s);
            }
          }
        }
        // Achter de ruit staat een donkere wand. De onderkant van de
        // geïsoleerde drempel komt uit op het vlak van de stoep.
        recht(M,0,b,z,h,r-1.157,kl('#49423a'));
        kant(.004,r-1.162,r,z,h,steen,1,M);
        kant(b-.004,r-1.162,r,z,h,steen,-1,M);
        vlak(M,F,[[0,z,.009],[b,z,.009],[b,z,r-1.16],[0,z,r-1.16]],[0,1,0],kl('#686568'));
        vlak(M,F,[[0,h,r-1.16],[b,h,r-1.16],[b,h,.01],[0,h,.01]],[0,-1,0],kl('#afa08b'));
        blok(.021,b-.019,z-.017,z+.035,r-.05,r+.089,kl('#9b9b99'));
        blok(.053,b-.046,z+.035,z+.042,r-.19,r+.055,kl('#28262b'),D);
        for(const x of [.027,stijl,b-.029])blok(x-.035,x+.035,z+.026,h,r-.057,r+.049,k);
        blok(.018,b-.014,h-.061,h+.004,r-.062,r+.051,k);
        for(const y of [.098,.309,.544])blok(.026,stijl,y-.03,y+.029,r-.049,r+.045,k);
        for(const [a,q] of [[.06,stijl-.033],[stijl+.035,b-.062]]){
          recht(G,a,q,z+.036,h-.06,r+.004,kl('#808887'));
          // De horizontale, onderbroken glasfolie is in de middelste
          // baan het breedst. Bovenaan liggen de smalle biezen apart.
          let y=.617;
          for(const stap of [.105,.092,.084,.079,.072,.054,.041,.035,.031,.023]){
            recht(D,a,q,y,y+stap,r+.012,kl('#918f89'));
            y+=stap+.011;
          }
        }
        recht(M,.045,stijl,.109,.523,r-.026,zwart);
        for(const y of [.243,1.841,2.079])blok(b-.096,b-.051,y,y+.074,r+.021,r+.087,klink,D);
        blok(stijl+.037,stijl+.201,.827,1.012,r+.018,r+.059,klink,D);
        blok(stijl+.066,stijl+.181,.972,.989,r+.057,r+.067,kl('#ba9c63'),D);
        stang(F,'metaal',[stijl+.062,.836,r+.08],[stijl+.062,1.012,r+.08],.023,klink);
        const x=stijl+.134,y=1.436,t=r+.021;
        for(let i=0;i<10;i++){
          const punt=j=>[x+.061*Math.cos(j*.62831853),y+.061*Math.sin(j*.62831853),t];
          vlak(D,F,[[x,y,t],punt(i),punt(i+1),[x,y,t]],[0,0,1],kl('#d35c37'));
        }
        recht(D,1.426,1.667,1.312,1.486,t,kl('#c78c42'));
        vlak(D,F,[[1.548,1.322,t+.004],[1.658,1.392,t+.004],[1.548,1.478,t+.004],
            [1.435,1.392,t+.004]],[0,0,1],kl('#e4dfd4'));
        recht(D,.906,1.102,1.328,1.579,t,kl('#ded9cb'));
        return;
      }
      if(d.model==='piensruit'){
        const {b,z,h}=nis(F,d),y=.577;
        // De ruit loopt onder het zwarte paneel door. Een houten blad
        // aan de bovenzijde draagt de paspoppen en de rieten manden.
        const groen=kl('#5d7350'),staal=kl('#514641'),zwart=kl('#211e22');
        const huid=kl('#e4dfd1'),hout=kl('#b79167'),bruin=kl('#8a6743');
        const plaat=(x,X,u,v,o,k,B=D)=>vlak(B,F,[[x,u,o],[X,u,o],[X,v,o],[x,v,o]],[0,0,1],k);
        plaat(.031,b-.031,.316,.538,-.013,zwart,M);
        plaat(.041,b-.041,z+.017,.306,-1.167,zwart,M);
        blok(.029,b-.028,.522,y,-1.218,-.054,kl(d.j===1?'#ab5c47':'#b8aa94'));
        for(const x of [.079,b-.079])blok(x-.021,x+.021,z,.529,-1.114,-1.06,staal,D);
        // Fijne plooien in het achterdoek geven het achterste vlak
        // voldoende reliëf om door het spiegelglas heen leesbaar te zijn.
        const n=Math.ceil(b/.156),k=kl(d.achter);
        for(let i=0;i<n;i++){
          const a=i*b/n,s=a+b/n;
          const o=-1.583+.081*(i%2),u=-1.583+.081*((i+1)%2);
          vlak(D,F,[[a,y,o],[s,y,u],[s,h,u],[a,h,o]],[(o-u)*n/b,0,1],k.map(t=>t*(i%2?.823:1)));
        }
        // Doorlopende banen van het bloemen- en bladdessin, in de
        // bestaande atlas. Alleen in de nabije detailgroep.
        const stof=(x,o,vorm,prentje,kleur,n=12)=>{
          const S=prentje?schrift(F,false):null;
          const v=prentje?vakBord({beeld:prentje,b:1,h:.895,ppm:172}):null;
          const p=(j,i)=>{
            const [z,w,d,a=0]=vorm[j],t=i*2*Math.PI/n+Math.PI*.5;
            const plooien=(z<.694?.079:.019)*Math.sin(5*t+.723*z)+1;
            return [x+a+w*Math.cos(t)*plooien,y+z,o-d*Math.sin(t)*plooien];
          };
          const Y=j=>1-(vorm[j][0]-vorm[0][0])/(vorm[vorm.length-1][0]-vorm[0][0]);
          for(let j=1;j<vorm.length;j++){
            const dz=vorm[j][0]-vorm[j-1][0],helling=(vorm[j-1][1]-vorm[j][1])/dz;
            for(let i=0;i<n;i++){
              const q=[p(j-1,i),p(j-1,i+1),p(j,i+1),p(j,i)],hoek=(i+.5)*2*Math.PI/n+Math.PI*.5;
              const norm=[Math.cos(hoek),helling,-Math.sin(hoek)];
              if(!S){vlak(D,F,q,norm,kleur);continue;}
              const t=S.p.length/3,richting=F.N(...norm);
              for(let r=0;r<4;r++){
                S.p.push(...F.P(...q[r]));S.n.push(...richting);
                S.u.push((r===0||r===3?i:i+1)/n,Y(r<2?j-1:j),v);
              }
              S.i.push(t,t+1,t+2,t,t+2,t+3);
            }
          }
        };
        // Twee verschillende snitten, met een smalle ceintuur en
        // een losvallende zoom. De onderste fotohoek toont de enkels.
        const poppen=(x,o,soort,draai)=>{
          const jurk=soort<2,broek=soort===2;
          const t=soort===0?-.018:soort===2?.014:.012;
          const textiel=kl(jurk?'#d65e3b':broek?'#2d4265':'#b78b7a');
          const lijn=(a,b,r,k)=>stang(F,'glad',a,b,r,k);
          const zolen=kl('#ae9072');
          zuil(D,F,x,o,y,y+.016,.184,.174,9,staal,{deksel:true});
          for(const s of [-1,1]){
            const a=x+s*.093,u=a+(s===1?.021:.002)*draai;
            blok(u-.028,u+.029,y+.017,y+.051,o-.03,o+.093,zolen,D);
            if(broek){
              stof(a,o,[[.073,.089,.088],[.316,.064,.073],[.54,.087,.085],
                  [.732,.089,.108,-s*.011]],'piensblad',null,8);
              lijn([u,y+.041,o],[u,y+.113,o],.057,huid);
            }else{
              lijn([u,y+.046,o],[a,y+.346,o-.016],.053,huid);
              lijn([a,y+.31,o-.016],[x+s*.083,y+.619,o],.079,huid);
            }
          }
          if(jurk){
            const zoom=soort?.178:.104;
            stof(x,o,[[zoom,.247,.189,draai*.024],[.483,.209,.162],
                [.693,.172,.127],[.847,.126,.097],[1.045+t,.172,.117],
                [1.124+t,.181,.094],[1.173+t,.068,.072]],'piensbloem',null,16);
            zuil(D,F,x,o,y+.804,y+.834,.152,.147,12,kl('#9c4532'));
          }else{
            stof(x,o,[[broek?.659:.491,.191,.157],[.824,.165,.126],
                [1.015+t,.179,.119],[1.106+t,.182,.097],
                [1.169+t,.068,.072]],null,textiel);
          }
          zuil(D,F,x,o,y+1.092+t,y+1.246+t,.051,.041,8,huid);
          bol(D,F,x+.007*draai,y+1.305+t,o+.012,.077,huid,8,1.27);
          for(const s of [-1,1]){
            const m=[x+s*.179,y+1.078+t,o],v=[x+s*.214,y+.952+t,o+.016];
            const elle=[x+s*.231,y+.824+t,o+.013],hand=[x+s*(.214+.049*draai*s),y+.663+t,o+.072];
            lijn(m,v,.104,textiel);
            lijn(v,elle,.061,huid);
            lijn(elle,hand,.049,huid);
            lijn(hand,[hand[0]+s*.012,hand[1]-.072,hand[2]+.021],.041,huid);
            lijn([x+s*.066,y+1.146+t,o+.051],[x,y+1.056+t,o+.119],.012,kl('#e4ceaa'));
          }
        };
        // Lage gevlochten mand, blad en enkele losse bloemetjes.
        const mand=(x,o,r,roze)=>{
          const a=y+.91*r;
          zuil(D,F,x,o,y,a,r*.739,r,9,bruin,{deksel:true});
          zuil(D,F,x,o,a-.032,a+.004,r+.009,r+.008,9,hout);
          const namen=[groen,kl('#7e9354'),kl('#506643'),kl('#91a366')];
          for(let j=0;j<18;j++){
            const t=j*2.39996,u=Math.cos(t),v=Math.sin(t),n=j%3;
            const punt=(afstand,hoog,breed)=>[x+r*(afstand*u-breed*v),a+r*hoog,o+r*(afstand*v+breed*u)];
            const p=punt(.18,.04,0),q=punt(.61,.49+n*.212,.313),
              s=punt(1.175-n*.178,.25+n*.589,0),b=punt(.64,.53+n*.191,-.284);
            vlak(D,F,[p,q,s,b],[u,.68,v],namen[j%4]);
            if(j%3!==2)continue;
            const k=kl(roze?(j%2?'#da7885':'#e9c2c2'):'#e9e2d5');
            const [X,Y,Z]=s,l=r*.235;
            vlak(D,F,[[X-l,Y,Z],[X,Y-l,Z],[X+l,Y,Z],[X,Y+.84*l,Z]],[0,.32,1],k);
            vlak(D,F,[[X-l,Y,Z],[X,Y+r*.07,Z+l],[X+l,Y,Z],[X,Y+r*.07,Z-l]],[0,1,0],k);
          }
        };
        // De kleding achterin staat schouder tegen schouder. Alleen
        // de voorkant, de kraag en de gevouwen mouw liggen in het zicht.
        const achterrek=(kleuren)=>{
          const n=Math.floor((b-.22)/.126),breed=(b-.22)/n,t=2.083;
          const rail=(a,v)=>stang(F,'metaal',a,v,.026,staal);
          for(const x of [.095,b-.095])rail([x,y,-1.259],[x,t,-1.259]);
          rail([.062,t,-1.259],[b-.062,t,-1.259]);
          for(let j=0;j<n;j++){
            const l=.112+j*breed,r=l+breed,c=(l+r)*.5;
            const k=kl(kleuren[(j+Math.floor(j/3))%kleuren.length]);
            const u=t-.126-.004*(j%3),v=t-.802-.094*(j%4);
            const o=-1.043+.031*Math.sin(j*3.713);
            plaat(c-.009,c+.009,u,t,-1.252,hout);
            vlak(D,F,[[l,v,o],[r,v,o-.014],[r,u-.074,o-.014],[l,u-.051,o]],[.16,0,1],k);
            vlak(D,F,[[l,u-.051,o],[r,u-.074,o-.014],[r-.009,u,-1.25],[l+.009,u,-1.25]],
              [.16,.834,.254],k.map(a=>a*1.092));
            vlak(D,F,[[l+.007,u-.372,o+.033],[r-.028,u-.354,o+.017],
                 [r-.004,u-.077,o-.012],[l+.002,u-.052,o+.001]],
                 [.16,.117,1],k.map(a=>a*.872));
          }
        };
        if(d.j===0){
          // De blauwe en witte hangers staan links van de etalagepop.
          achterrek(['#627887','#727772','#815f53','#866754','#996e61']);
          poppen(.877,-.756,3,-1);
          stang(F,'metaal',[.057,1.823,-.312],[.724,1.823,-.312],.022,staal);
          const kleuren=['#354b70','#73a3c4','#628daa','#294c74'];
          for(let j=0;j<4;j++){
            const x=.151+j*.119,o=-.357+j*.029;
            const k=kl(kleuren[j]);
            for(const s of [-1,1]){
              const q=[x+s*.104,1.691,o];
              stang(F,'glad',[x,1.811,o],q,.016,kl('#bdd4db'));
              stang(F,'glad',q,[x+s*.13,1.493,o-.019],.067,k);
            }
            stof(x,o,[[.207+j*.028,.128,.077],[.739,.103,.072],
                 [1.099,.123,.068],[1.144,.048,.045]],null,k,8);
          }
          mand(1.212,-.253,.106,false);
          mand(1.677,-.443,.253,false);
        }else if(d.j===1){
          // De linker japon is korter. Een smalle rode baan en twee
          // diepten laten de benen van de paspoppen afzonderlijk zien.
          poppen(.387,-.548,1,1);
          poppen(1.181,-.415,0,-1);
          mand(.769,-.812,.319,false);
          mand(1.712,-.567,.215,true);
          mand(1.679,-.213,.094,true);
        }else{
          // Alleen het linker deel van deze ruit is goed afleesbaar.
          // Het achterste kledingrek blijft bij de bestaande inrichting.
          achterrek(['#a69b90','#947768','#b44d44','#ac968d','#a9a694']);
          poppen(.869,-.497,2,1);
          mand(2.104,-.392,.185,false);
        }
        return;
      }
      if(d.model==='paleisafhaal'){
        const staal=kl('#66696b'),licht=kl('#c2c1bb'),bleek=kl('#e1e2de');
        const lijn=(p,q,b=.022,k=staal)=>stang(F,'metaal',p,q,b,k);
        // Geprofileerde onderlijst en witte dichte panelen onder de
        // rechter ruit. Daarboven blijft het glas met de lampionnen.
        blok(9.708,12.209,.057,.612,.005,.046,bleek);
        for(const y of [.055,.593])blok(9.72,12.218,y,y+.036,.013,.067,wit);
        for(const x of [9.754,12.148])blok(x-.027,x+.026,.079,.628,.016,.063,wit);
        for(const [a,b,rechts] of [[8.296,9.169,false],[12.217,13.139,true]]){
          const x=rechts?a+.071:b-.074;
          blok(a+.078,b-.072,.117,.628,.014,.052,bleek);
          blok(x-.024,x+.025,.952,1.139,.027,.077,licht,D);
          lijn([x,1.082,.069],[x,1.082,.132],.024);
          lijn([x,1.082,.13],[x+(rechts?.116:-.116),1.082,.13],.019,licht);
          blok(a-.011,b+.012,.004,.046,-.043,.093,staal);
        }
        // De smalle lichtbak wordt door twee driehoekige armen
        // boven de deur gehouden. De letters op de ruit blijven apart.
        for(const x of [12.502,12.847]){
          lijn([x,2.528,.014],[x,2.82,.313],.016,licht);
          lijn([x,2.814,.006],[x,2.814,.362],.019,licht);
          blok(x-.025,x+.025,2.482,2.844,.005,.027,licht,D);
        }
        // Breed fietsenrek van gegalvaniseerd profiel in het vak
        // links van de middendeur. De bovenrand heeft drie velden.
        const a=3.817,b=5.266,o=.492;
        const g=grond(...F.kaart((a+b)*.5,o))-F.g;
        const staaf=(x,y,d,X,Y,u,r=.021)=>lijn([x,g+y,d],[X,g+Y,u],r);
        for(const v of [o-.29,o+.34])staaf(a,.026,v,b,.026,v,.028);
        for(const t of [.944,1.194])staaf(a,t,o,b,t,o);
        for(const x of [a,b]){
          staaf(x,.026,o-.29,x,.026,o+.34,.029);
          staaf(x,.026,o-.29,x,.944,o);
          staaf(x,.026,o+.34,x,.944,o);
          staaf(x,.92,o,x,1.196,o);
        }
        for(let i=1;i<=2;i++)staaf(a+(b-a)*i/3,.941,o,a+(b-a)*i/3,1.189,o);
        for(let j=0;j<7;j++){
          const x=a+.126+j*.199;
          for(const s of [-1,1]){
            const u=x+.031*s;
            staaf(u,.944,o,u,.094,o+.183,.011);
            staaf(u,.094,o+.183,u,.034,o+.334,.011);
          }
          staaf(x-.031,.043,o+.329,x+.031,.043,o+.329,.011);
        }
        bots([F.kaart(a,o-.29),F.kaart(b,o-.29),F.kaart(b,o+.34),F.kaart(a,o+.34)]);
        // Geen verhoging tegen de stoep. De twee matten volgen het
        // maaiveld op de plek van de gevel.
        for(const [x,X,v,k] of [[5.293,6.414,.643,'#695246'],[12.213,13.184,.702,'#857468']]){
          const y=grond(...F.kaart((x+X)*.5,v*.54))-F.g;
          blok(x,X,y-.051,y+.024,.035,v,kl('#565353'),D);
          blok(x+.039,X-.039,y+.022,y+.032,.068,v-.029,kl(k),D);
        }
        // Een hoge, vrij gesnoeide kroon met zichtbare takken. De
        // lage beplanting hangt over de rand van de betonnen bak.
        const hout=kl('#715440'),H=bak(F,'heg'),donker=kl('#394429');
        for(const [x,v,breed,diep,h] of [[9.551,.754,.642,.747,1.704],[14.279,.694,1.022,.625,1.829]]){
          const u=breed*.5,d=diep*.5,z=grond(...F.kaart(x,v))-F.g;
          blok(x-u,x+u,z-.026,z+.417,v-d,v+d,bleek);
          blok(x-u+.044,x+u-.044,z+.413,z+.428,v-d+.045,v+d-.048,donker,D);
          bots([F.kaart(x-u,v-d),F.kaart(x+u,v-d),F.kaart(x+u,v+d),F.kaart(x-u,v+d)]);
          zuil(D,F,x,v,z+.42,z+h-.042,.039,.022,6,hout);
          const blad=(p,r,j)=>{
            const [a,y,o]=p;
            const k=[kl('#485f39'),kl('#77934b'),kl('#687f40'),kl('#8c9955')];
            for(let n=0;n<8;n++){
              const t=n*.785398+j*.54,c=Math.cos(t),s=Math.sin(t);
              const punt=(l,b,q)=>[a+r*(l*c-b*s),y+r*q,o+r*(s*l+b*c)];
              vlak(H,F,[punt(.04,0,0),punt(.467,.376,.39),punt(1,0,.313*Math.sin(j+n)),
                       punt(.531,-.378,.249)],[c,.771,s],k[(n+j)%4]);
            }
          };
          for(let j=0;j<10;j++){
            const t=j*2.39996,u=Math.cos(t),d=Math.sin(t);
            const p=[x+.298*u,z+h+.139*Math.sin(t*5),v+.267*d];
            lijn([x,z+h-.366,v],p,.022,hout);
            blad(p,.237,j);
            blad([x+breed*.389*u,z+.472+.034*Math.cos(t*3),v+diep*.356*d],.219,j);
          }
          blad([x,z+h+.106,v],.338,6);
        }
        return;
      }
      if(d.model==='zuiddeur'){
        const zwart=kl('#232022'),zilver=kl('#d5c9b4');
        for(const y of [.107,.829,2.154])blok(7.378,8.398,y,y+.061,.012,.084,zwart,D);
        blok(7.958,8.301,.816,.907,.052,.095,zwart,D);
        blok(7.969,8.292,.832,.901,.093,.106,zilver,D);
        blok(8.296,8.341,1.119,1.327,.049,.112,zilver,D);
        blok(8.192,8.332,1.224,1.245,.108,.156,zilver,D);
        blok(7.971,8.291,.887,.905,.105,.117,kl('#b3a68e'),D);
        blok(7.97,8.142,.992,1.153,.038,.077,kl('#e3dece'),D);
        for(let i=0;i<5;i++)blok(8.013,8.122,1.013+i*.026,1.02+i*.026,.071,.082,kl('#60584d'),D);
        for(let i=0;i<4;i++)blok(8.165,8.235,1.062+i*.076,1.129+i*.076,.051,.092,kl(['#385574','#4f8296','#84503f','#597da1'][i]),D);
        blok(7.291,8.469,.007,.079,-.039,.163,zwart);
        const v=grond(...F.kaart(7.897,.566))-F.g;
        blok(7.489,8.296,v-.031,v+.019,.226,.761,zwart,D);
        blok(7.529,8.256,v+.017,v+.025,.273,.717,kl('#443e38'),D);
        return;
      }
      if(d.model==='zuidetalage'){
        const {b,z,h}=nis(F,d),hout=kl('#ab7951'),staal=kl('#a3a099');
        const lijn=(p,q,r,k)=>stang(F,'glad',p,q,r,k);
        // Houten kledinghangers, open aansluitingen bij de mouwen en
        // contrasterende binnenkanten van de korte jasjes.
        const hanger=(x,y,o)=>{
          for(let s of [-1,1])lijn([x,y,o],[x+s*.149,y-.089,o],.017,hout);
          lijn([x,y,o],[x,y+.059,o],.007,staal);
          lijn([x,y+.057,o],[x,y+.083,o-.031],.008,staal);
        };
        const jas=(x,y,o,r,kleur,voering,jurk=false)=>{
          const k=kl(kleur),v=kl(voering),n=10;
          const lagen=[[0,.055,.05],[.05,.152,.076],[.191,.113,.091],
                [jurk?.51:.357,jurk?.214:.142,.094]];
          const p=(j,i)=>{
            const [a,b,e]=lagen[j],t=i*6.283185/n;
            const plooien=j===3?1+.111*Math.cos(4*t):1;
            return [x+r*b*Math.cos(t)*plooien,y-r*a,o-r*e*Math.sin(t)*plooien];
          };
          for(let j=0;j<3;j++)for(let i=0;i<n;i++){
            const t=(i+.5)*6.283185/n;
            vlak(D,F,[p(j+1,i),p(j+1,i+1),p(j,i+1),p(j,i)],
                [Math.cos(t),j===0?.73:.08,-Math.sin(t)],k);
          }
          for(const s of [-1,1]){
            const a=[x+s*.122*r,y-.078*r,o],b=[x+s*.182*r,y-.257*r,o+.019*r];
            lijn(a,b,.091*r,k);
            lijn(b,[b[0]+s*.005,b[1]-.026*r,b[2]],.075*r,v);
          }
          if(!jurk){
            const q=(a,b,c)=>[x+r*a,y-r*b,o+r*c];
            vlak(D,F,[q(-.056,.351,.103),q(.056,.351,.103),q(.024,.022,.092),q(-.019,.022,.092)],[0,0,1],v);
            for(const s of [-1,1])lijn(q(.019*s,.015,.091),q(s*.052,.113,.091),.024*r,k);
          }
          zuil(D,F,x,o,y-.017,y+.036,.055*r,.047*r,6,hout,{deksel:true});
        };
        const staand=(x,y,o,s,k,l,p,rok=false)=>{
          const voet=z+.041;
          zuil(D,F,x,o,voet,voet+.014,.119,.122,8,staal,{deksel:true});
          lijn([x,voet,o],[x,y-.283*s,o],.019,staal);
          if(!rok)for(let i of [-1,1]){
            const a=x+i*.058*s;
            lijn([a,y-.322*s,o],[a+i*.018,Math.max(voet+.036,y-.688*s),o],.099*s,kl(p));
          }
          jas(x,y,o,s,k,l,rok);
        };
        const achter=kl('#9b805b');
        blok(.032,b-.031,z,z+.034,-1.301,-.065,kl('#c2ac8b'),D);
        for(const x of [.088,b-.089])blok(x-.012,x+.012,z+.041,h-.122,-1.231,-1.178,staal,D);
        for(let j=0;j<4;j++){
          const y=z+.117+j*.459;
          for(const a of [b*.056,b*.637])blok(a,a+b*.296,y,y+.412,-1.316,-1.302,achter,D);
          lijn([.094,y+.427,-1.192],[b-.093,y+.427,-1.192],.019,staal);
        }
        // Per etalageruit staan twee kinderpasvormen op een
        // lage vloer. Alleen rechts hangen twee outfits hoog in de nis.
        if(d.kant){
          staand(.294,1.104,-.446,.908,'#91b6d6','#b14038','#bda578');
          staand(1.134,1.273,-.486,1.026,'#a0354f','#e3cea6',null,true);
          lijn([.112,2.091,-.872],[b-.112,2.091,-.872],.021,staal);
          for(const [x,k] of [[.323,'#333240'],[1.092,'#8e3452']]){
            hanger(x,2.013,-.837);
            jas(x,1.971,-.826,1.067,k,k,x>.5);
          }
          // Het ovale, opengewerkte object aan het koord onder het
          // konijn. De opdruk is in de referentie niet leesbaar.
          const x=.796;
          for(let j=0;j<12;j++){
            const p=t=>[x+.155*Math.cos(t),.553+.207*Math.sin(t),-.259];
            lijn(p(.523599*j),p(.523599*(j+1)),.013,hout);
          }
          for(let i=-1;i<=1;i++)blok(x-.141,x+.141,.536+i*.062,.553+i*.062,-.267,-.25,hout,D);
        }else{
          staand(.321,1.219,-.783,1.099,'#d4c4a4','#302b32','#33465a');
          staand(1.212,1.116,-.625,.787,'#c7af91','#ebe3d0','#665342');
          lijn([.438,.767,-.347],[1.161,.767,-.347],.016,staal);
          for(const [x,k] of [[.596,'#a98c65'],[.968,'#e0d9c2']]){
            hanger(x,.691,-.316);
            jas(x,.66,-.316,.936,k,k);
          }
        }
        // Witte konijnen van de twee voorjaarsvitrines, opgehangen aan
        // dun koord en met twee lange oren.
        const x=d.kant?.778:.891,y=d.kant?.929:1.161,o=d.kant?-.319:-.568;
        const pluche=kl('#e9e4d2');
        lijn([x,y+.143,o],[x,h-.006,o],.005,staal);
        bol(D,F,x,y,o,.093,pluche,7,1.395);
        bol(D,F,x-.047,y+.119,o+.017,.069,pluche,7,.997);
        for(const i of [-1,1])lijn([x-.056,y+.139,o],[x-.034+i*.057,y+.263,o],.04,pluche);
        bol(D,F,x-.078,y+.126,o+.076,.011,kl('#504644'),5,1.006);
        return;
      }
      if(d.model==='huboplein'){
        const staal=kl('#515052'),zwart=kl('#28292e'),alu=kl('#b3b0a7'),bruin=kl('#73523c');
        const lijn=(p,q,r=.022,k=staal)=>stang(F,'metaal',p,q,r,k);
        const voet=(x,v)=>grond(...F.kaart(x,v))-F.g;
        const vast=(a,b,o,u)=>bots([F.kaart(a,o),F.kaart(b,o),F.kaart(b,u),F.kaart(a,u)]);
        // Zeven korte betonnen palen met brede voet en ronde kop.
        // Exact dezelfde harten als de oude cilinders van de erflaag.
        const beton=kl('#736c61'),donker=kl('#5a554c');
        for(const [x,v] of d.palen){
          const z=voet(x,v);
          zuil(M,F,x,v,z-.034,z+.119,.155,.112,8,donker);
          zuil(M,F,x,v,z+.119,z+.623,.112,.083,8,beton);
          zuil(M,F,x,v,z+.623,z+.744,.083,.103,8,beton);
          zuil(M,F,x,v,z+.744,z+.816,.103,.062,8,beton,{deksel:true});
          vast(x-.096,x+.096,v-.096,v+.096);
        }
        // De losse stalen hebben een eigen U-onderstel onder de lichte kop.
        const z=voet(1.745,1.203);
        blok(1.187,2.294,z+.076,z+.142,.949,1.494,zwart);
        for(const x of [1.223,2.253]){
          blok(x-.029,x+.029,z-.015,z+.078,.898,1.527,staal,D);
          lijn([x,z+.073,1.092],[x,1.437,1.391],.046);
        }
        const kleuren=['#76382d','#87503e','#8d5440','#a0766c','#86544b',
                       '#574845','#58595d','#616b70','#949998','#b2b6b5','#e7e5df'];
        for(let i=0;i<kleuren.length;i++){
          const a=1.227+.094*i;
          blok(a,a+.091,z+.147,1.101,1.142,1.432-.028*(i%3),kl(kleuren[i]),D);
        }
        vast(1.187,2.294,.94,1.488);
        // Aan de linkerzijde van de schuifpui staat een smalle, open
        // verkoopwagen. De middenstrook voor de deuren blijft vrij.
        const a=2.451,b=3.302,t=voet(2.89,.708);
        for(const x of [a,b])for(const v of [.372,1.027]){
          lijn([x,t+.054,v],[x,t+1.391,v],.033,zwart);
          bol(D,F,x,t+.044,v,.053,zwart,6,1.009);
        }
        for(let j=0;j<3;j++){
          const y=t+.137+j*.478;
          blok(a-.029,b+.029,y,y+.031,.342,1.073,zwart);
          lijn([a,y+.107,1.062],[b,y+.107,1.062],.017,zwart);
          for(let k=0;k<2;k++){
            const l=a+.017+k*.417;
            const c=kl(['#865434','#b76a45','#987652','#bb964d','#775c4f','#ab9480'][2*j+k]);
            blok(l,l+.394,y+.031,y+.292,.395,1.025,c,D);
            blok(l+.081,l+.333,y+.145,y+.212,1.019,1.032,kl('#dfcead'),D);
          }
        }
        vast(a,b,.367,1.057);
        // Picknicktafel naast de zijruit langs de korte vleugel.
        const x=1.113,q=4.214,e=voet(x,q),hout=kl('#b78f5a'),hout2=kl('#a47b49');
        for(const v of [q-.628,q+.628]){
          for(const s of [-1,1]){
            stang(F,'glad',[x+s*.604,e-.019,v],[x+s*.183,e+.764,v],.096,hout2);
          }
          blok(x-.815,x+.815,e+.367,e+.427,v-.043,v+.043,hout2);
        }
        for(let j=0;j<6;j++){
          const u=x-.411+j*.139;
          blok(u,u+.13,e+.725,e+.766,q-.922,q+.922,j%2?hout:hout2);
        }
        for(const s of [-1,1])for(let i=0;i<2;i++){
          const u=x+s*(.635+.131*i);
          blok(u-.061,u+.061,e+.426,e+.469,q-.923,q+.923,i?hout:hout2);
        }
        blok(x-.03,x+.03,e+.514,e+.636,q-.667,q+.653,bruin,D);
        vast(x-.808,x+.808,q-.886,q+.886);
        // De eerste en de laatste kolom hebben een stalen voetplaat.
        for(const l of [2.093,6.977]){
          blok(l-.112,l+.112,-.033,.056,.084,.485,zwart,D);
          blok(l-.119,l+.118,2.528,2.586,.174,.863,staal,D);
        }
        for(const l of [3.213,4.351,5.643]){
          blok(l-.118,l+.118,2.618,2.637,.724,.884,alu,D);
          blok(l-.092,l+.092,2.613,2.623,.739,.871,kl('#f5eac9'),D);
        }
        return;
      }
      if(d.model==='schoolbak'){
        const z=grond(...F.kaart(1.038,.929))-F.g;
        const paars=kl('#893a74'),rand=kl('#602455'),donker=kl('#512649');
        const a=.316,b=1.755,o=.186,u=1.351,t=z+2.041,h=t+.195;
        blok(a,b,z+.114,t,o,u,paars);
        for(const x of [a+.108,b-.167])blok(x,x+.061,z-.036,z+.127,o+.063,u-.073,donker,D);
        blok(a+.023,b-.023,z+.089,z+.149,o-.011,u+.019,rand);
        // Drie langslopende dakvlakken. Het informatiepaneel ligt aan
        // de rechter, op de opname zichtbare zijde onder de korte nok.
        const profiel=[[o,t],[o+.319,h],[u-.308,h],[u,t]];
        for(let j=0;j<3;j++){
          const [v,y]=profiel[j],[w,q]=profiel[j+1];
          vlak(M,F,[[a,y,v],[a,q,w],[b,q,w],[b,y,v]],[0,w-v,y-q],j===2?rand:paars);
        }
        for(const x of [a,b]){
          const p=profiel.map(([v,y])=>[x,y,v]);
          vlak(M,F,x===b?p:p.reverse(),[x===b?1:-1,0,0],rand);
        }
        blok(a+.074,b-.074,t-.461,t-.071,u-.022,u+.033,rand,D);
        blok(a+.122,b-.122,t-.371,t-.113,u+.029,u+.062,paars,D);
        blok(a+.156,b-.156,t-.156,t-.103,u+.05,u+.081,donker,D);
        for(const x of [a+.067,b-.086])blok(x,x+.023,z+.192,t-.499,u-.015,u+.016,rand,D);
        for(const y of [.427,1.317])blok(b-.099,b-.042,z+y,z+y+.05,u,u+.049,zink,D);
        const q=b+.003;
        prent(F,[[q,z+.157,u-.023],[q,z+.157,o+.027],[q,t-.01,o+.027],[q,t-.01,u-.023]],
              [1,0,0],vakBord({beeld:'klimroosinzameling',b:1.101,h:1.885,ppm:158}));
        vlak(D,F,[[q,t-.012,u-.023],[q,t-.012,o+.027],[q,h-.023,o+.329],[q,h-.023,u-.322]],[1,0,0],wit);
        bots([F.kaart(a,o),F.kaart(b,o),F.kaart(b,u),F.kaart(a,u)]);
        return;
      }
      if(d.model==='schoolperk'){
        const voet=(x,v)=>grond(...F.kaart(x,v))-F.g;
        const grondkleur=kl('#4b382d'),B=bak(F,'heg'),bes=kl('#9c5857');
        const rand=['#706554','#796c5c','#6a6051'].map(kl);
        // Geprofileerd randje in losse opsluitbanden, links breed, aan
        // de overzijde slechts een kort plantvak. De bestrating blijft vrij.
        const vak=(x,X,o,u)=>{
          const z=voet((x+X)*.5,(o+u)*.5);
          blok(x,X,z-.095,z+.177,o,u,grondkleur);
        };
        vak(.015,5.027,.023,.517);
        vak(.015,.581,.514,3.229);
        vak(4.428,5.027,.509,1.264);
        const randje=(a,b,o,u)=>{
          const n=Math.max(1,Math.round(Math.max(b-a,u-o)/.511));
          const dwars=b-a>u-o;
          for(let i=0;i<n;i++){
            const l=dwars?a+(b-a)*i/n:a,r=dwars?a+(b-a)*(i+1)/n:b;
            const y=dwars?o:o+(u-o)*i/n,v=dwars?u:o+(u-o)*(i+1)/n;
            const z=voet((l+r)*.5,(y+v)*.5);
            blok(l+.002,r-.002,z-.063,z+.198,y+.002,v-.002,rand[i%3]);
          }
        };
        randje(.554,4.489,.489,.554);
        randje(.548,.612,.554,3.193);
        randje(.015,.612,3.193,3.254);
        randje(4.415,4.481,.554,1.24);
        randje(4.415,5.029,1.24,1.303);
        // Lage bodembedekkers en de drie pollen licht siergras. Deze
        // delen krijgen geen botsing, ook langs de linker zijwand niet.
        const palet=['#7b8441','#506931','#55672d','#b19962','#bba068','#9c8855'].map(kl);
        const pol=(x,o,j,h)=>{
          const y=voet(x,o)+.161,n=h?19:8,r=h?.211:.118;
          for(let i=0;i<n;i++){
            const t=i*2.399963+j,s=Math.sin(t),c=Math.cos(t);
            const z=y+r*(.74+.28*Math.sin(i+j)),b=h?.015:.048;
            const p=(a,d,v)=>[x+a*c-d*s,v,o+a*s+d*c];
            const m=p(.51*r,-b*.62,z),q=p(.49*r,b*.75,z);
            const k=palet[i%3+(h?3:0)];
            vlak(B,F,[p(.01,-b,y),p(.01,b,y),q,m],[c,.63,s],k);
            vlak(B,F,[m,q,p(r,.003,z-.431*r),p(r,-.003,z-.431*r)],[c,.83,s],k);
          }
          if(!h){
            const kleur=j%3===0?wit:j%3===1?bes:kl('#b64364');
            for(let s=0;s<3;s++){
              const t=j+s*2.0944,a=r*.37*Math.cos(t),b=r*.37*Math.sin(t);
              const X=x+a,V=o+b,Y=y+.089+s*.01;
              vlak(D,F,[[X-.029,Y,V],[X,Y+.026,V+.03],[X+.031,Y,V],[X,Y+.027,V-.032]],[0,1,.41],kleur);
            }
          }
        };
        for(let i=0;i<18;i++)pol(.157+i*.267,.224+.121*Math.sin(i*2.425),i,false);
        for(let i=0;i<12;i++)pol(.207+.092*Math.cos(i*4.766),.638+i*.207,i,false);
        for(const [x,o] of [[2.478,.423],[4.665,.699],[4.568,1.121]])pol(x,o,5,true);
        return;
      }
      if(d.model==='schoolportiek'){
        const staal=kl('#77797a'),zwart=kl('#27232a'),velg=kl('#a3a2a3'),rood=kl('#ad2527');
        const lijn=(p,q,r=.022,k=staal)=>stang(F,'metaal',p,q,r,k);
        // Terugliggende deur onder de witte dorpel. Het bestaande
        // gevelmodel verzorgt de ramen, de deur en de blauwe middenstijl.
        const blauw=kl('#478090'),ivoor=kl('#e4e6dc');
        blok(.016,4.607,2.833,2.861,.021,.411,blauw);
        blok(.011,4.611,3.349,3.396,-.016,.316,ivoor);
        for(const x of [.046,4.577])blok(x-.021,x+.021,2.846,3.352,.027,.293,ivoor,D);
        for(const x of [.643,1.951,3.112]){
          blok(x-.144,x+.144,2.788,2.829,.121,.315,kl('#aba892'),D);
          blok(x-.127,x+.127,2.763,2.798,.134,.292,kl('#eee0bd'),D);
        }
        // Kleine blauwe instructiekaart op de middenstijl. Houd de
        // fijne tekstblokken abstract zolang de regels niet leesbaar zijn.
        blok(2.121,2.502,1.723,1.879,.075,.096,kl('#25436a'),D);
        for(const q of [1.759,1.819])blok(2.139,2.449,q,q+.017,.091,.101,kl('#95aaba'),D);
        blok(2.163,2.358,1.395,1.688,.078,.099,kl('#5d7a99'),D);
        blok(2.171,2.349,1.411,1.468,.095,.102,kl('#bcc3b4'),D);
        // Bovenkant van elke tegel volgt de plaatselijke maaiveldhoogte.
        // De laatste voeg ligt bij de voorrand van de rechter aanbouw.
        const voet=(x,v)=>grond(...F.kaart(x,v))-F.g+.043;
        const tint=['#99948c','#a39d92','#a6a194','#9f998d','#aaa597'].map(kl);
        const tegel=(a,b,o,u,h,k,B)=>{
          const p=(x,d)=>[x,voet(x,d)+h,d];
          vlak(B,F,[p(a,u),p(b,u),p(b,o),p(a,o)],[0,1,0],k);
        };
        for(let i=0;i<5;i++)for(let j=0;j<4;j++)tegel(i*.923,(i+1)*.923,j*.609,(j+1)*.609,-.006,kl('#5c5851'),M);
        for(let i=0;i<15;i++)for(let j=0;j<8;j++){
          const x=i*.30767,v=j*.3045;
          tegel(x+.002,x+.305,v+.002,v+.302,.001,tint[(i*i+j*13+i*j*3)%5],D);
        }
        for(let j=0;j<5;j++){
          const a=j*.923,b=a+.923,z=voet(a,2.434),w=voet(b,2.434);
          vlak(D,F,[[a,z-.052,2.433],[b,w-.052,2.433],[b,w,2.433],[a,z,2.433]],[0,0,1],tint[j]);
        }
        // Verzinkt U-rek links van de fietsen. Er is ruim twee meter
        // vrij langs de linkerdeur, het rek staat achter de gevellijn.
        const a=2.157;
        for(const v of [.334,1.491]){
          const z=voet(a,v);
          lijn([a,z,v],[a,z+.805,v],.042,staal);
          zuil(D,F,a,v,z,z+.016,.081,.081,8,staal,{deksel:true});
        }
        lijn([a,voet(a,.334)+.805,.334],[a,voet(a,1.491)+.805,1.491],.042);
        // De vier sturen en achterbanden zijn afzonderlijk zichtbaar.
        // Schuin geparkeerd met de achterlichten naar de straat.
        const fiets=(x,hoek,kleur,j)=>{
          const z=voet(x,1.217)+.008,c=Math.cos(hoek),s=Math.sin(hoek);
          const lak=kl(kleur),band=kl('#25262a'),koffer=kl('#313035');
          const p=(a,y,v=0)=>[x-a*s+v*c,z+y,1.235-a*c-v*s];
          const buis=(a,b,r,k=lak)=>lijn(p(...a),p(...b),r,k);
          const r=.341;
          for(const xw of [-.544,.544]){
            const q=(i,r0,v=0)=>p(xw+r0*Math.cos(i*Math.PI/8),r+r0*Math.sin(i*Math.PI/8),v);
            for(let i=0;i<16;i++){
              const t=(i+.5)*Math.PI/8;
              for(const m of [-1,1]){
                const u=[
                  q(i,r,m*.024),q(i+1,r,m*.024),
                  q(i+1,r-.043,m*.024),q(i,r-.043,m*.024)];
                vlak(D,F,m>0?u:u.reverse(),[m*c,0,-m*s],band);
              }
              vlak(D,F,[q(i,r,-.024),q(i+1,r,-.024),q(i+1,r,.024),q(i,r,.024)],
                        [-Math.cos(t)*s,Math.sin(t),-Math.cos(t)*c],band);
              if(i<8&&i%2===0)lijn(q(i,r-.046),q(i+8,r-.046),.006,velg);
            }
            buis([xw,r,-.071],[xw,r,.071],.043,velg);
          }
          const trap=[-.112,.316],zadel=[-.252,.797],voor=[.422,.794];
          buis([-.544,r],trap,.039);
          buis([-.544,r],zadel,.028);
          buis(trap,zadel,.044);
          buis(trap,voor,.049);
          if(j===0||j===3)buis([-.201,.578],[.409,.69],.033);
          else buis(zadel,voor,.037);
          buis(zadel,[-.276,.914],.029,velg);
          buis([-.385,.908],[-.156,.889],.074,zwart);
          for(const m of [-1,1]){
            buis([.544,r,m*.043],voor,.027);
            buis([-.544,r,m*.046],[-.707,.73,m*.064],.017,staal);
            buis([-.738,.731,m*.082],[-.326,.731,m*.082],.017,staal);
          }
          const hoogte=1.046+.061*(j%3);
          buis(voor,[.376,hoogte],.032,staal);
          buis([.417,hoogte,-.217],[.327,hoogte+.026,.216],.024,staal);
          for(const m of [-1,1]){
            buis([.375-.044*m,hoogte+.015,m*.207],[.286-.042*m,hoogte+.041,m*.243],.036,zwart);
          }
          buis([-.762,.721,-.075],[-.762,.721,.075],.027,staal);
          buis([-.773,.686,-.059],[-.773,.686,.059],.046,rood);
          if(j>1)for(const m of [-1,1]){
            const q=p(-.537,.638,m*.157);
            blok(q[0]-.078,q[0]+.078,z+.398,z+.741,q[2]-.173,q[2]+.169,koffer,D);
            blok(q[0]-.083,q[0]+.081,z+.691,z+.754,q[2]-.182,q[2]+.176,zwart,D);
          }
        };
        d.fietsen.forEach(([x,hoek,kleur],i)=>fiets(x,hoek,kleur,i));
        // Alleen het vaste rek heeft een botsrand.
        bots([F.kaart(a-.036,.309),F.kaart(a+.036,.309),
              F.kaart(a+.036,1.514),F.kaart(a-.036,1.514)]);
        return;
      }
      if(d.model==='jumboentree'){
        const staal=kl('#9c9b8c'),licht=kl('#c2c0af'),donker=kl('#3a3b36');
        const geel=kl('#e3a32e'),groen=kl('#657a39'),papier=kl('#d3d4c6');
        const lijn=(p,q,r=.022,k=staal)=>stang(F,'metaal',p,q,r,k);
        const voet=(x,v)=>grond(...F.kaart(x,v))-F.g;
        // Onder de kap doorlopende gele daglijst en de lichte handregel
        // aan de voorzijde van het rechtervak, zichtbaar op de opname 2026.
        for(const [a,b] of [[.27,5.542],[5.542,9.743],[9.743,15.417]]){
          blok(a,b,2.382,2.783,.056,.127,geel);
          blok(a,b,2.769,2.801,.049,.156,kl('#835e2a'),D);
        }
        lijn([9.726,.883,2.623],[15.401,.893,2.624],.054,wit);
        bots([F.kaart(9.723,2.597),F.kaart(15.423,2.596),
              F.kaart(15.423,2.644),F.kaart(9.723,2.644)]);
        // Stalen vakken om de linker plantenwagen. Het originele
        // bloemenmodel en de verplaatsbare rekken blijven op hun plek.
        for(let i=0;i<6;i++)lijn([-.39+i*.221,.105,1.554],[-.39+i*.221,1.769,1.554],.014,licht);
        for(let i=0;i<8;i++)lijn([-.393,.184+i*.223,1.553],[.713,.184+i*.223,1.553],.013,licht);
        for(const [x,v] of [[.161,1.271],[4.611,1.306],[5.817,1.202]]){
          for(let s of [-1,1]){
            const a=x+s*.48,z=voet(a,v+.222);
            zuil(D,F,a,v+.222,z,z+.147,.045,.05,6,donker,{deksel:true});
          }
        }
        // Folderhouder links van de etalage, gevouwen plaatwerk en
        // donkere rug. Geen prijzen of dagaanbiedingen overgenomen.
        const x=-.663,v=1.872,z=voet(x,v);
        blok(x-.191,x+.191,z,z+.04,v-.189,v+.186,staal,D);
        blok(x-.141,x+.141,z+.029,z+.309,v-.119,v+.093,licht,D);
        for(const s of [-1,1]){
          const a=x+s*.179;
          lijn([a,z+.184,v+.177],[a,z+.712,v-.036],.024,staal);
          lijn([a,z+.718,v-.041],[a,z+.324,v-.116],.021,staal);
        }
        lijn([x-.184,z+.704,v-.032],[x+.184,z+.704,v-.032],.021);
        blok(x-.182,x+.182,z+.279,z+.334,v-.156,v+.179,staal,D);
        const folder=(a,b,c,h,u,k)=>{
          const p=(s,e)=>[x+s,z+e,v+.284-e*.431+u];
          vlak(D,F,[p(a,c),p(b,c),p(b,h),p(a,h)],[0,.43,1],k);
        };
        folder(-.141,.141,.327,.676,.003,papier);
        folder(-.128,.134,.564,.664,.006,kl('#8f924a'));
        for(let i=0;i<3;i++)folder(-.1,.111-i*.024,.393+.042*i,.414+.042*i,.009,staal);
        // Rolcontainers met zwenkwielen en liggende lichte zakken.
        // De ronde schouders van de zakken ontstaan uit drie ringen.
        const zak=(x,y,v,j,k)=>{
          const p=(r,i)=>{
            const a=i*Math.PI/4,m=r===1?1:.927;
            return [x+.423*m*Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.382),
                    y+.051*r,v+.318*m*Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.363)];
          };
          for(let i=0;i<8;i++){
            const t=(i+.5)*Math.PI/4;
            for(let r=0;r<2;r++)vlak(D,F,[p(r,i+1),p(r,i),p(r+1,i),p(r+1,i+1)],
                 [Math.cos(t),r?.577:-.531,Math.sin(t)],k);
          }
          for(let i=0;i<3;i++)vlak(D,F,[p(2,7-i),p(2,6-i),p(2,1+i),p(2,i)],[0,1,0],k);
          if(j%2===0)blok(x-.137,x+.136,y+.039,y+.072,v+.303,v+.327,groen,D);
        };
        for(let j=0;j<3;j++){
          const a=7.009+.992*j,v=1.116,y=voet(a,v);
          blok(a-.484,a+.484,y+.118,y+.151,v-.369,v+.371,staal);
          for(let s of [-1,1])for(let t of [-1,1]){
            const x=a+s*.44,o=v+t*.349;
            lijn([x,y+.108,o],[x,y+1.763,o],.031,staal);
            zuil(D,F,x,o,y+.021,y+.119,.054,.041,6,donker);
          }
          for(let s of [-1,1]){
            const o=v+.343*s;
            for(let q=1;q<=4;q++)lijn([a-.44,y+.154+.401*q,o],[a+.44,y+.154+.401*q,o],.019,staal);
            for(let q=1;q<5;q++)lijn([a-.44+.176*q,y+.146,o],[a-.44+.176*q,y+1.75,o],.013,staal);
          }
          for(let q=0;q<7-j;q++)zak(a+.019*Math.sin(q*2.7),y+.153+.103*q,v,q,(j+q)%2?papier:kl('#bfc3ad'));
          blok(a-.141,a+.141,y+.542,y+.786,v+.359,v+.381,kl('#e8e4d8'),D);
          blok(a-.112,a+.096,y+.726,y+.744,v+.38,v+.386,donker,D);
          blok(a-.076,a+.093,y+.636,y+.681,v+.38,v+.386,groen,D);
        }
        bots([F.kaart(6.521,.744),F.kaart(9.478,.744),F.kaart(9.478,1.484),F.kaart(6.521,1.484)]);
        // Schuifdeurstickers en bedieningsunit.
        blok(2.556,2.864,1.602,1.799,.023,.056,geel,D);
        blok(2.604,2.807,1.702,1.739,.052,.063,donker,D);
        blok(4.041,4.353,1.127,1.559,.046,.069,papier,D);
        blok(4.079,4.311,1.447,1.509,.064,.076,groen,D);
        for(let j=0;j<4;j++)blok(4.082,4.288,1.168+j*.056,1.181+j*.056,.071,.079,staal,D);
        return;
      }
      if(d.model==='krabentree'){
        const staal=kl('#71716e'),zwart=kl('#292729'),licht=kl('#c2c1be');
        const lijn=(p,q,r=.022,k=staal)=>stang(F,'metaal',p,q,r,k);
        // De losse plankjes op de lange zitbank lopen horizontaal.
        // Op enkele tafels ligt een smalle menukaart in een houder.
        for(let i=0;i<4;i++){
          const y=.548+i*.096;
          blok(.927,6.467,y,y+.092,.646,.669,kl(i%2?'#c19862':'#bc9159'),D);
        }
        for(const x of [1.708,4.412]){
          blok(x-.091,x+.091,.763,.785,1.24,1.34,zwart,D);
          blok(x-.081,x+.081,.781,.969,1.268,1.289,kl('#37363a'),D);
          blok(x-.061,x+.062,.819,.894,1.285,1.295,kl('#9c6640'),D);
        }
        // Twee verschillende ingangspartijen. Smalle deur met greep en
        // vier geprofileerde panelen links, draaideuren met vierkante
        // schilden onder de cafetaria-aanduiding rechts.
        for(let i=0;i<4;i++)blok(7.633,8.32,.128+i*.127,.139+i*.127,.008,.035,kl('#c6c1b6'),D);
        blok(7.488,7.538,.968,1.199,.023,.081,staal,D);
        blok(7.507,7.639,1.111,1.133,.075,.132,licht,D);
        for(const [x,X,y,Y,c] of [[7.135,7.272,1.396,1.564,'#536886'],[7.136,7.27,1.183,1.365,'#465786'],
             [9.749,9.911,1.576,1.774,'#36516b'],[9.766,9.886,1.32,1.551,'#cccdc4'],
             [10.047,10.248,1.289,1.34,'#c7c1af']])blok(x,X,y,Y,.016,.047,kl(c),D);
        for(const x of [9.838,10.188]){
          blok(x-.117,x+.117,.886,1.082,.041,.086,staal,D);
          blok(x-.094,x+.094,.917,1.061,.083,.093,zwart,D);
          lijn([x-.083,.978,.091],[x+.083,.978,.091],.027,licht);
        }
        // Twee blank verweerde rechthoekige buitentafels rechts, zoals
        // zichtbaar vanaf beide adressen aan de Noordweg.
        const hout=['#747268','#7a766d','#80786c','#8b877b'].map(kl);
        for(const [x,v] of [[12.602,1.124],[14.967,1.139]]){
          const z=grond(...F.kaart(x,v))-F.g;
          for(const s of [-1,1])for(const q of [-1,1]){
            const a=x+s*.363,o=v+q*.638;
            blok(a-.046,a+.046,z-.032,z+.736,o-.046,o+.046,hout[1]);
          }
          for(let j=0;j<6;j++){
            const l=x-.487+j*.163;
            blok(l,l+.158,z+.727,z+.777,v-.797,v+.797,hout[(5*j+1)%4]);
          }
          for(const o of [v-.666,v+.612])blok(x-.418,x+.414,z+.604,z+.731,o,o+.059,hout[0],D);
          if(x<14)zuil(D,F,x,v,z+.777,z+.796,.048,.057,8,staal,{deksel:true});
          bots([F.kaart(x-.412,v-.689),F.kaart(x+.412,v-.689),F.kaart(x+.412,v+.689),F.kaart(x-.412,v+.689)]);
        }
        // Lage bodembedekking en een hogere heester in de brede bak.
        // Ongetextureerd blad vermijdt de strepen van de hegshader op
        // de kleine vlakken. De plant groeit vanuit het midden van de bak.
        const blad=['#536632','#627842','#818b48','#506837'].map(kl);
        for(const [x,v,b,h] of [[8.706,1.452,.454,.654],[11.523,1.324,.598,1.146]]){
          const z=grond(...F.kaart(x,v))-F.g,a=x-b*.5,X=x+b*.5;
          for(let j=0;j<4;j++){
            const y=z+.017+j*.094;
            blok(a,X,y,y+.089,v-.531,v+.522,hout[(j+2)%4]);
          }
          blok(a+.024,X-.024,z+.347,z+.403,v-.51,v+.496,kl('#4c3926'),D);
          const breed=b>.5;
          for(let n=0;n<(breed?14:9);n++){
            const t=n*2.399963,s=Math.sin(t),c=Math.cos(t);
            const hoog=n>8;
            const o=v+(hoog?.246*Math.cos(t*2):.097*(n-4));
            const u=x+b*(hoog?.165:.202)*s;
            const q=z+(hoog?h-.183-.099*c:.465+.023*c);
            const r=hoog?.184:.14+.023*s;
            if(hoog)stang(F,'glad',[x,z+.392,v-.042],[u,q,o],.025,kl('#594530'));
            bol(D,F,u,q,o,r,blad[n%2?0:3],5,hoog?1.09:.791);
            for(let j=0;j<7;j++){
              const Y=q+r*(.126+.757*(j%3)/3),a=t+j*2*Math.PI/7;
              const p=(R,w,y)=>[u+Math.cos(a)*R+Math.sin(a)*w,y,o+Math.sin(a)*R-Math.cos(a)*w];
              vlak(D,F,[p(.03,0,Y-.075),p(r*.821,.057,Y),p(r+.067,0,Y+.053),
                   p(r*.854,-.049,Y-.015)],[Math.cos(a),.73,Math.sin(a)],blad[(j+n)%4]);
            }
          }
        }
        // De gestalde stadsfiets met donkere tas op de bagagedrager
        // staat voor de bank, vrij van de beide ingangen.
        const x=5.754,v=2.576,z=grond(...F.kaart(x,v))-F.g;
        const p=(a,y,o=0)=>[x+a,y+z,v+o-.094*a];
        const staaf=(a,b,r=.034,k=zwart)=>lijn(p(...a),p(...b),r,k);
        const band=kl('#1f2020'),lak=kl('#30363c');
        for(const u of [-.54,.532]){
          const q=(j,r,e)=>p(u+Math.cos(j*Math.PI/10)*r,.342+Math.sin(j*Math.PI/10)*r,e);
          for(let j=0;j<20;j++){
            const t=(j+.5)*Math.PI/10;
            for(const s of [-1,1]){
              const w=[q(j,.342,.024*s),q(j+1,.342,.024*s),q(j+1,.301,.024*s),q(j,.301,.024*s)];
              vlak(D,F,s>0?w:w.reverse(),[.094*s,0,s],band);
            }
            vlak(D,F,[q(j,.342,-.024),q(j+1,.342,-.024),q(j+1,.342,.024),q(j,.342,.024)],[Math.cos(t),Math.sin(t),-.094*Math.cos(t)],band);
            if(j<10)lijn(q(j,.303,.011),q(j+10,.303,.011),.008,staal);
          }
          staaf([u,.342,-.067],[u,.342,.067],.043,licht);
        }
        const trap=[-.112,.312],buis=[-.269,.819],kop=[.414,.839];
        staaf([-.54,.342],trap,.042);staaf([-.54,.342],buis,.032);
        staaf(trap,buis,.051);staaf(trap,kop,.063,lak);
        staaf([-.216,.531],kop,.031,lak);
        staaf(buis,[-.294,.915],.027,staal);
        staaf([-.407,.921],[-.183,.894],.076,zwart);
        for(const s of [-1,1]){
          staaf([.532,.342,s*.037],kop,.032);
          staaf([-.54,.342,s*.061],[-.733,.751,s*.073],.02,lak);
          staaf([-.759,.747,s*.109],[-.319,.747,s*.109],.023,lak);
          staaf([.391,1.058,0],[.386,1.149,s*.235],.023,staal);
          staaf([.386,1.149,s*.235],[.263,1.138,s*.274],.034,zwart);
        }
        staaf(kop,[.391,1.058],.039,lak);
        staaf([-.121,.336,-.019],[.012,.011,-.17],.026,staal);
        blok(x-.801,x-.352,z+.37,z+.739,v+.131,v+.296,kl('#4b515d'),D);
        blok(x-.808,x-.342,z+.569,z+.771,v+.287,v+.328,kl('#606574'),D);
        for(const a of [x-.742,x-.402])blok(a-.024,a+.024,z+.501,z+.574,v+.312,v+.344,staal,D);
        return;
      }
      if(d.model==='broodruit'){
        const {b,z,h}=nis(F,d),hout=kl('#a6754c'),oker=kl('#b6814a'),boter=kl('#e3ba76');
        const rug=kl('#47372b'),metaal=kl('#716256'),papier=kl('#e5d6b7');
        // De ruit links van de schuifdeur loopt tot achter de markies.
        // Onderaan staan kleine, lichte verpakkingen. Achteraan blijft
        // een lage houten broodstelling met enkele planken herkenbaar.
        blok(.056,b-.053,z+.024,z+.118,-1.013,-.092,hout,D);
        blok(.064,b-.061,z+.117,z+.136,-1.038,-.064,metaal,D);
        for(let x of [.241,1.317,2.351,3.376])blok(x-.021,x+.021,z+.027,h-.363,-1.516,-1.437,rug,D);
        for(let i=0;i<3;i++){
          const y=z+.337+i*.341;
          blok(.178,b-.162,y,y+.036,-1.512,-1.118,hout,D);
          blok(.178,b-.162,y+.01,y+.078,-1.146,-1.113,oker,D);
          for(let j=0;j<9;j++){
            const x=.384+.354*j+.019*Math.cos(i+j),u=y+.081;
            const brood=kl(['#a26830','#b98242','#c68c43','#8a5025'][(j+3*i)%4]);
            const p=(s,o,v)=>[x+s,u+o,-1.329+v];
            const boog=[[-.141,.007],[-.126,.074],[-.064,.115],[.049,.119],
                        [.119,.088],[.142,.005]];
            for(let k=0;k<5;k++){
              const [a,A]=boog[k],[q,Q]=boog[k+1];
              vlak(D,F,[p(a,A,.121),p(q,Q,.121),p(q,Q,-.133),p(a,A,-.133)],
                   [A-Q,q-a,0],brood);
            }
            vlak(D,F,[p(-.138,.006,.121),p(.142,.006,.121),
                      p(.119,.088,.121),p(-.126,.074,.121)],[0,0,1],brood);
            vlak(D,F,[p(-.126,.074,.121),p(.119,.088,.121),
                      p(.049,.119,.121),p(-.064,.115,.121)],[0,0,1],brood);
          }
        }
        // Volumetrische papieren zakken, papier dubbel omgevouwen.
        for(let j=0;j<8;j++){
          const a=.748+j*.216+(j>4?.671:0),y=z+.14,u=-.438+.071*Math.sin(j*2.466);
          const k=[papier,kl('#c2b79a'),kl('#d6d3ba')][j%3];
          blok(a,a+.163,y,y+.248,u-.089,u+.101,k,D);
          blok(a+.009,a+.152,y+.248,y+.271,u-.043,u+.021,boter,D);
          blok(a+.037,a+.129,y+.086,y+.147,u+.098,u+.105,kl('#927951'),D);
        }
        return;
      }
      if(d.model==='broodentree'){
        const k=kl('#514840'),zwart=kl('#232424'),staal=kl('#716960');
        const lijn=(a,b,d=.019,c=k)=>stang(F,'metaal',a,b,d,c);
        // Rechts op het glas zitten twee blauwe en een witte sticker.
        blok(8.099,8.231,1.471,1.626,.019,.048,kl('#655d80'),D);
        blok(8.101,8.232,1.289,1.438,.019,.049,kl('#4e6693'),D);
        blok(8.289,8.512,1.329,1.492,.019,.049,kl('#e3decf'),D);
        for(let i=0;i<4;i++)blok(8.319,8.482-i*.011,1.36+i*.034,1.37+i*.034,.047,.054,zink,D);
        for(const x of [6.012,8.581])blok(x-.024,x+.024,.035,.149,.029,.074,zwart,D);
        // Houten ombouw van de afvalbak rechts van de schuifdeur.
        for(let j=0;j<13;j++){
          const t=j*.483322,x=Math.cos(t),v=Math.sin(t);
          lijn([9.349+.153*x,.048,.333+.153*v],[9.349+.161*x,.716,.333+.161*v],.031,kl('#975a3b'));
        }
        zuil(D,F,9.349,.333,.624,.694,.169,.177,13,zwart);
        zuil(D,F,9.349,.333,.711,.742,.181,.18,13,staal);
        // Kruisschoren voor de stoeltjes en dunne zwarte bladen op de
        // twee terrastafels. De bestaande posities van de poten blijven.
        for(const x of [11.013,13.553]){
          blok(x-.364,x+.364,.764,.779,.672,1.406,k,D);
          for(const s of [-1,1]){
            const a=x+s*.604;
            for(const q of [-1,1]){
              const v=1.039+q*.17;
              lijn([a-.192,.01,v],[a+.156,.428,v]);
              lijn([a+.192,.01,v],[a-.156,.428,v]);
            }
          }
        }
        // Een derde stoel is bij de rechtertafel naar de gevel gericht.
        const a=13.456,v=1.718,z=grond(...F.kaart(a,v))-F.g;
        for(const s of [-1,1]){
          const x=a+s*.178;
          lijn([x,z+.014,v-.226],[x,z+.471,v+.165]);
          lijn([x,z+.016,v+.218],[x,z+.46,v-.178]);
          lijn([x,z+.445,v+.147],[x,z+.925,v+.243],.022,zwart);
        }
        for(let j=0;j<5;j++)blok(a-.191,a+.191,z+.432,z+.459,v-.184+j*.079,v-.113+j*.079,k,D);
        for(let j=0;j<3;j++)blok(a-.198,a+.198,z+.717+j*.078,z+.785+j*.078,v+.19+j*.017,v+.227+j*.017,zwart,D);
        return;
      }
      if(d.model==='slagerentree'){
        const witk=kl('#d9d3be'),dun=kl('#b2a987');
        // Twee gebosseleerde panelen onder de ruiten en de briefopening
        // in de onderste strook van de deur.
        for(const [a,b] of [[.822,1.694],[1.73,2.634],[2.701,3.892],[3.936,4.837],[4.867,5.785]]){
          blok(a,b,.055,.274,.006,.035,witk);
          for(const x of [a+.032,b-.049])blok(x,x+.016,.083,.237,.034,.048,dun,D);
          for(const y of [.083,.224])blok(a+.034,b-.032,y,y+.013,.034,.049,dun,D);
        }
        blok(3.128,3.514,.116,.195,.041,.067,kl('#9c937d'),D);
        blok(3.14,3.503,.127,.195,.065,.085,kl('#eee7d2'),D);
        blok(2.897,3.026,1.226,1.283,.017,.041,kl('#304b84'),D);
        // Hoge donkerbruine bakken. De vlag hogebakken onderdrukt de
        // oude lage potten met bloemtakken op dezelfde plek.
        const blad=D,grondkleur=kl('#3e352c');
        for(const x of [2.78,4.23]){
          const v=.637,z=grond(...F.kaart(x,v))-F.g;
          const pot=kl('#494339');
          const hoek=(i,r,h)=>[x+r*(i===0||i===3?-1:1),z+h,v+r*(i<2?1:-1)];
          for(let j=0;j<4;j++){
            const t=j*Math.PI/2;
            vlak(M,F,[hoek(j,.176,-.038),hoek((j+1)%4,.176,-.038),
              hoek((j+1)%4,.268,.694),hoek(j,.268,.694)],
              [Math.sin(t),-.126,Math.cos(t)],pot);
          }
          blok(x-.271,x+.271,z+.683,z+.719,v-.271,v+.271,pot);
          blok(x-.247,x+.247,z+.717,z+.742,v-.242,v+.242,grondkleur,D);
          for(let i=0;i<5;i++){
            const t=i*2*Math.PI/5+.35;
            bol(D,F,x+.151*Math.cos(t),z+.762,v+.151*Math.sin(t),.143,
                kl(i%2?'#4c6330':'#536831'),5,.772);
          }
          for(let j=0;j<21;j++){
            const t=j*2.399963+x,u=Math.cos(t),w=Math.sin(t),r=.184+.111*(j%3)/2;
            const y=z+.773+.147*Math.sin(t*7)*Math.sin(t*7);
            const p=(a,b,h)=>[x+u*a-w*b,h,v+w*a+u*b];
            vlak(blad,F,[p(.078,0,z+.663),p(r*.651,.068,y),
                 p(r+.067,0,y+.024),p(r*.739,-.064,y+.025)],[u,.68,w],
                 kl(['#618441','#768738','#4e6031'][j%3]));
            if(j%2!==0)continue;
            const k=kl(['#ce3735','#e7a7a5','#ea7775','#b93442','#d55d4c'][j%5]);
            bol(D,F,x+u*r,y+.045,v+w*r,.067,k,5,.859);
          }
          bots([F.kaart(x-.189,v-.19),F.kaart(x+.189,v-.19),
                F.kaart(x+.189,v+.19),F.kaart(x-.189,v+.19)]);
        }
        return;
      }
      if(d.model==='boekportiek'){
        const hout=['#936d52','#88654a','#a08160','#91694e','#a1785b'].map(kl);
        const plint=kl('#292929'),zwart=kl('#22232a'),ecru=kl('#d4c8ae');
        const a=d.a,b=d.b,v=-d.diepte;
        // Beide haakse dagkanten lopen tot bij het donkere winkelpui-
        // kozijn. De ingang bevindt zich 85 cm achter de straatgevel.
        for(const s of [-1,1]){
          const x=s>0?a:b;
          const zij=(m,n,y,Y,o,u,k,B=M)=>blok(x+Math.min(s*m,s*n),x+Math.max(s*m,s*n),y,Y,o,u,k,B);
          zij(-.012,.025,.013,2.655,v+.018,.017,plint);
          for(let j=0;j<8;j++){
            const o=.014+j*v/8;
            zij(.005,.037,.058,2.629,o+v/8+.005,o,hout[j%5]);
          }
          zij(.008,.042,.006,.081,v+.029,.017,plint,D);
        }
        blok(a,b,2.618,2.677,v+.017,.003,kl('#726354'));
        for(let i=0;i<5;i++){
          const x=a+.701+i*1.339;
          zuil(D,F,x,-.402,2.591,2.619,.079,.081,8,zwart,{bodem:true});
          zuil(D,F,x,-.402,2.586,2.592,.056,.055,8,ecru,{bodem:true});
        }
        const tegel=['#847c6d','#7a7569','#8d8779','#929083','#858173'].map(kl);
        blok(a,b,-.042,.022,v+.012,.05,kl('#4a4741'));
        for(let i=0;i<17;i++)for(let j=0;j<3;j++){
          const y=v+.021+j*.284,u=y+.279;
          const x=a+(b-a)*i/17;
          vlak(D,F,[[x,.029,u],[x+.393,.029,u],[x+.393,.029,y],[x,.029,y]],
            [0,1,0],tegel[(i*3+j*i+j)%5]);
        }
        // Zwarte brievenbus, slanke handgrepen en kleine boom naast
        // de houten retourwand. De etalageruiten blijven vrij.
        blok(a+.237,a+.488,1.008,1.331,v+.031,v+.133,plint,D);
        blok(a+.256,a+.455,1.279,1.292,v+.131,v+.145,zwart,D);
        for(const x of [3.3,3.387])for(const y of [.852,1.319])
          blok(x-.015,x+.015,y-.013,y+.013,v+.012,v+.093,zink,D);
        const x=a+.413,o=-.456;
        zuil(D,F,x,o,.029,.419,.173,.231,8,plint);
        zuil(D,F,x,o,.412,.441,.237,.238,8,zwart,{deksel:true});
        zuil(D,F,x,o,.44,1.203,.024,.016,7,hout[1]);
        const B=bak(F,'heg');
        for(let i=0;i<12;i++){
          const t=i*.523599,c=Math.cos(t),s=Math.sin(t),h=1.151+.095*Math.sin(5*t);
          stang(F,'glad',[x,.839,o],[x+.189*c,h,o+.188*s],.015,hout[2]);
          for(let j=0;j<4;j++){
            const p=(a,b,y)=>[x+c*a-s*b,y,o+s*a+c*b],r=.079+j*.057;
            vlak(B,F,[p(.034,0,h-.065),p(r*.69,.103,h+.127),
                     p(r+.076,0,h+.058*Math.sin(i+j)),p(r*.81,-.076,h+.069)],
                     [c,.412,s],kl(['#4d623b','#596938','#657b43','#75834e'][(j+i)%4]));
          }
        }
        return;
      }
      if(d.model==='eloiseglas'){
        const {b,z,h,a}=nis(F,d),y=z+.119;
        const huid=kl('#e3e1d7'),voet=kl('#b4b1a3');
        const lijn=(p,q,r,k)=>stang(F,'glad',p,q,r,k);
        // Geen tweede etalage tegen het glas. De kleding hangt verder
        // naar achteren, gedeeltelijk achter de lage gebroken witte wand.
        kledingrek(F,.164,b-.179,y,-a+.289,h-.524,
                   ['#424940','#5b3e31','#a58b73','#676962','#554446','#383538','#867258']);
        blok(.058,b-.059,z,y,-1.035,-.067,kl('#c2b79d'));
        blok(.093,b-.097,y,.806,-.991,-.904,kl('#cfcbc0'));
        blok(.069,.238,y,2.184,-1.107,-.827,kl('#dcd8c8'),D);
        blok(b-.241,b-.057,y,2.184,-1.107,-.827,kl('#dcd8c8'),D);
        blok(.069,b-.057,2.184,2.307,-1.107,-.827,kl('#ddd8cb'),D);
        const stof=(x,o,vorm,prentje,kleur,n=12)=>{
          const S=prentje?schrift(F,false):null;
          const v=prentje?vakBord({beeld:prentje,b:1,h:.895,ppm:172}):null;
          const p=(j,i)=>{
            const [z,w,d,a=0]=vorm[j],t=i*2*Math.PI/n+Math.PI*.5;
            const plooien=(z<.694?.079:.019)*Math.sin(5*t+.723*z)+1;
            return [x+a+w*Math.cos(t)*plooien,y+z,o-d*Math.sin(t)*plooien];
          };
          const Y=j=>1-(vorm[j][0]-vorm[0][0])/(vorm[vorm.length-1][0]-vorm[0][0]);
          for(let j=1;j<vorm.length;j++){
            const dz=vorm[j][0]-vorm[j-1][0],helling=(vorm[j-1][1]-vorm[j][1])/dz;
            for(let i=0;i<n;i++){
              const q=[p(j-1,i),p(j-1,i+1),p(j,i+1),p(j,i)],hoek=(i+.5)*2*Math.PI/n+Math.PI*.5;
              const norm=[Math.cos(hoek),helling,-Math.sin(hoek)];
              if(!S){vlak(D,F,q,norm,kleur);continue;}
              const t=S.p.length/3,richting=F.N(...norm);
              for(let r=0;r<4;r++){
                S.p.push(...F.P(...q[r]));S.n.push(...richting);
                S.u.push((r===0||r===3?i:i+1)/n,Y(r<2?j-1:j),v);
              }
              S.i.push(t,t+1,t+2,t,t+2,t+3);
            }
          }
        };
        // Zes hoofdloze etalagefiguren. De blousons en de rokken
        // dragen elk een eigen motief, ook op de achterste figuren.
        const figuur=(x,o,soort,draai)=>{
          const jurk=soort===3,broek=soort===2;
          const smal=soort===1||soort===5,rok=soort===4||soort===5;
          const kleur=kl(['#713e38','#cfb793','#394339','#64855c','#dfdfcc','#477546'][soort]);
          const boven=jurk?'eloblad':soort===4||soort===2?'elostip':null;
          const broekstof=kl('#e6e3d4'),schoen=kl('#b6ab8e');
          zuil(D,F,x,o,y,y+.017,.181,.178,9,voet,{deksel:true});
          for(const s of [-1,1]){
            const a=x+s*.093,u=a+(s===1?.021:.002)*draai;
            blok(u-.034,u+.032,y+.017,y+.054,o-.043,o+.115,schoen,D);
            lijn([u,y+.052,o],[a,y+.325,o-.011],.056,huid);
            lijn([a,y+.312,o-.011],[x+s*.083,y+.636,o],.086,huid);
            if(broek){
              stof(a,o,[[.073,.089,.092],[.346,.08,.08],[.544,.087,.085],
                      [.794,.093,.119,-s*.011]],null,broekstof,8);
            }
          }
          if(jurk){
            stof(x,o,[[.079,.242,.175],[.269,.224,.165],[.317,.24,.181],
                [.536,.199,.162],[.586,.211,.156],[.777,.171,.122],
                [.909,.131,.098],[1.137,.179,.124],[1.271,.192,.094],
                [1.315,.056,.073]],boven,null,16);
            zuil(D,F,x,o,y+.881,y+.918,.144,.139,11,kl('#596742'));
          }else{
            if(!broek)stof(x,o,[[rok?.353:.216,.215,.176],[.633,.186,.137],
                [.798,.173,.129],[.912,.148,.113]],
                soort===5?'elostip':null,soort===4?kl('#473333'):kleur);
            stof(x,o,[[.833,.179,.138],[.933,.151,.117],[1.138,.19,.132],
                [1.263,smal?.14:.201,.107],[1.311,.062,.059]],
                boven,kleur);
            if(soort===1)lijn([x-.123,y+1.23,o+.088],[x+.094,y+.881,o+.111],.019,voet);
          }
          zuil(D,F,x,o,y+1.17,y+1.401,.062,.056,8,huid,{deksel:true});
          for(const s of [-1,1]){
            const m=[x+s*.183,y+1.217,o],u=[x+s*.226,y+1.073,o+.009];
            const elle=[x+s*.235,y+.913,o+.018],hand=[x+s*.246+.032*draai,y+.714,o+.072];
            bol(D,F,m[0],m[1],m[2],.062,smal?huid:kleur,5,1.121);
            lijn(m,u,smal?.068:.125,smal?huid:kleur);
            lijn(u,elle,.064,huid);
            lijn(elle,hand,.053,huid);
            lijn(hand,[hand[0]+s*.008,hand[1]-.079,hand[2]+.021],.054,huid);
          }
        };
        if(d.rechts){
          figuur(.738,-.46,3,-1);
          figuur(2.139,-.636,4,1);
          figuur(2.909,-.483,5,-1);
        }else{
          figuur(.948,-.672,0,-1);
          figuur(1.397,-.427,1,1);
          figuur(2.539,-.593,2,1);
        }
        const druk=(x,X,z,Z,v,beeld,ppm)=>
          prent(F,[[x,z,v],[X,z,v],[X,Z,v],[x,Z,v]],[0,0,1],
                vakBord({beeld,b:X-x,h:Z-z,ppm}));
        // Het vaandel hangt vrij. Recht onder het doek staat een
        // klein glaswerk met een korte groene steel.
        const x=d.rechts?1.516:1.955,v=-.337;
        lijn([x-.231,2.304,v],[x+.231,2.304,v],.019,voet);
        for(const s of [-1,1])lijn([x+s*.179,2.303,v],[x+s*.179,h,v],.007,voet);
        druk(x-.227,x+.227,.529,2.303,v,'elovaandel',191);
        zuil(D,F,x+.044,v+.117,y,y+.152,.036,.027,6,kl('#536a43'),{deksel:true});
        lijn([x+.043,y+.142,v+.117],[x+.065,y+.289,v+.113],.009,kl('#788a4a'));
        if(d.rechts){
          druk(1.421,4.102,.227,1.052,.066,'eloslinger',123);
          blok(.194,.493,y,y+.322,-.207,-.168,kl('#735562'),D);
          blok(.209,.479,y+.017,y+.308,-.168,-.159,kl('#cdbdb7'),D);
          blok(.251,.425,y+.071,y+.123,-.159,-.147,kl('#8a5e6a'),D);
        }
        return;
      }
      if(d.model==='eloisedeur'){
        const staal=kl('#969894'),licht=kl('#e6e3dd'),noot=kl('#785d55');
        const plaat=(x,X,z,Z,o,k)=>vlak(D,F,[[x,z,o],[X,z,o],[X,Z,o],[x,Z,o]],[0,0,1],k);
        // Beide deuren hebben horizontale lamellen, een vierkant
        // duwschild en een eigen kleine affiche in het midden.
        for(const [x,a] of [[4.741,5.121],[5.766,5.386]]){
          plaat(x-.451,x+.451,.439,2.151,.019,kl('#8d8a80'));
          for(let j=0;j<39;j++){
            const z=.442+j*.0436;
            vlak(D,F,[[x-.449,z,.042],[x+.449,z,.042],[x+.449,z+.04,.023],
                       [x-.449,z+.04,.023]],[0,.44,.898],kl('#c0c1ba'));
          }
          blok(a-.073,a+.07,1.066,1.224,.064,.148,staal,D);
          plaat(a-.061,a+.061,1.079,1.211,.152,kl('#c5c6bf'));
          const b=x+(x<5?.236:-.211);
          plaat(b-.085,b+.085,1.261,1.551,.057,kl('#cbb7bb'));
          plaat(b-.069,b+.069,1.311,1.501,.058,kl('#86646d'));
        }
        plaat(4.305,4.49,1.254,1.557,.055,licht);
        plaat(4.319,4.465,1.418,1.462,.063,noot);
        for(const x of [3.538,6.909]){
          blok(x-.034,x+.034,.148,.985,.009,.038,kl('#505940'),D);
          for(let j=-1;j<2;j++)stang(F,'glad',[x,.662,.043],[x+j*.064,1.361-.029*j,.041],
                                    .011,kl('#78864c'));
          prent(F,[[x-.225,.868,.068],[x+.225,.868,.068],
                   [x+.225,1.241,.068],[x-.225,1.241,.068]],[0,0,1],
                vakBord({beeld:'elovlinder',b:.45,h:.373,ppm:333}));
        }
        plaat(6.676,6.933,.166,.516,.051,noot);
        plaat(6.692,6.917,.183,.501,.059,kl('#e5d7d4'));
        return;
      }
      if(d.model==='beeldvitrine'){
        const {b,z,h}=nis(F,d),y=z+.042;
        const krijt=kl('#e3dfd1'),ivoor=kl('#ede8d9'),steen=kl('#c2b9a2');
        const staal=kl('#494442'),donker=kl('#2f3131'),groen=kl('#747357');
        const lijn=(p,q,r,k)=>stang(F,'glad',p,q,r,k);
        // Houten opstand, een donkere nis en het ondiepe achterpaneel
        // aan de rechterkant van het grote venster.
        blok(.04,b-.037,z,y,-1.167,-.06,kl('#aba69b'));
        blok(2.357,b-.055,y,h-.05,-1.082,-.973,kl('#aea38a'));
        for(const v of [.493,.967])blok(2.348,b-.043,y+v,y+v+.018,-.973,-.951,steen,D);
        const buste=(x,o,t,s,draai)=>{
          // Smal voetje, geplooide schouderdoek, haar met een knot.
          const deel=(u,h,r,R,k)=>zuil(D,F,x,o,t+u*s,t+h*s,r*s,R*s,8,k,{deksel:true});
          deel(0,.036,.123,.123,steen);
          deel(.036,.073,.102,.077,krijt);
          deel(.073,.123,.069,.081,ivoor);
          deel(.118,.244,.082,.177,krijt);
          for(const d of [-1,1]){
            bol(D,F,x+d*.112*s,t+.235*s,o,.069*s,krijt,6,.83);
            lijn([x+d*.126*s,t+.239*s,o+.022*s],[x-d*.028*s,t+.137*s,o+.088*s],
                 .039*s,ivoor);
          }
          deel(.241,.286,.149,.063,ivoor);
          deel(.267,.367,.064,.043,krijt);
          const u=x+.019*s*draai;
          bol(D,F,u,t+.412*s,o+.012*s,.087*s,ivoor,8,1.243);
          bol(D,F,u-.019*s*draai,t+.483*s,o-.022*s,.101*s,steen,7,.767);
          bol(D,F,u-.037*s*draai,t+.517*s,o-.073*s,.066*s,krijt,6,.755);
          lijn([u,t+.441*s,o+.074*s],[u+.038*s*draai,t+.412*s,o+.11*s],.021*s,krijt);
        };
        for(const [x,o,v,draai] of [[.592,-.595,.765,-1],[1.046,-.459,.728,1],[1.459,-.636,.792,-1]]){
          const sokkel=(u,t,r,R,k)=>zuil(D,F,x,o,y+u,y+t,r,R,10,k,{deksel:true});
          blok(x-.151,x+.151,y,y+.057,o-.157,o+.157,steen,D);
          sokkel(.05,.106,.166,.133,krijt);
          sokkel(.105,v-.123,.105,.087,krijt);
          for(let j=0;j<7;j++){
            const t=(j-3)*Math.PI/7,c=Math.cos(t),s=Math.sin(t);
            lijn([x+.106*s,y+.109,o+.106*c],[x+.087*s,y+v-.123,o+.087*c],.016,ivoor);
          }
          sokkel(v-.129,v-.057,.094,.159,steen);
          sokkel(v-.074,v-.027,.137,.171,ivoor);
          blok(x-.171,x+.171,y+v-.032,y+v,o-.17,o+.17,steen,D);
          buste(x,o,y+v,1.076,draai);
        }
        // Onder de grote beelden staan drie kleine witte figuurtjes.
        for(const x of [.785,1.017,1.291]){
          zuil(D,F,x,-.166,y,y+.084,.052,.044,6,krijt);
          bol(D,F,x,y+.095,-.166,.054,krijt,6,.857);
          bol(D,F,x,y+.171,-.166,.032,ivoor,5,1.178);
        }
        const hout=kl('#dcdcd1');
        blok(1.838,2.362,y,y+.676,-.758,-.303,hout);
        for(let i=0;i<4;i++){
          const v=y+.022+.161*i;
          blok(1.862,2.346,v,v+.148,-.303,-.284,ivoor,D);
          blok(2.043,2.161,v+.083,v+.096,-.281,-.264,staal,D);
        }
        blok(3.127,3.407,y,y+.394,-.615,-.335,hout,D);
        blok(3.139,3.392,y+.029,y+.378,-.338,-.327,donker,D);
        buste(3.258,-.481,y+.395,.658,-1);
        // Drie dunne stelen en een olijfkleurige vlindervorm in een
        // witte taps toelopende vaas.
        const x=2.798,o=-.357;
        zuil(D,F,x,o,y,y+.371,.086,.129,6,ivoor,{deksel:true});
        for(const s of [-1,0,1])lijn([x+.037*s,y+.335,o],[x+.112*s,y+.749,o],.013,staal);
        for(const s of [-1,1]){
          const vleugel=(a,v,r,R,t,k,q)=>{
            const p=j=>{
              const u=2*Math.PI*j/10;
              return [x+s*(a+r*Math.cos(u)+t*Math.sin(u)),y+v+R*Math.sin(u),o+q];
            };
            const midden=[x+s*a,y+v,o+q+.048];
            for(let j=0;j<10;j++){
              const u=s===1?j:10-j;
              vlak(D,F,[midden,p(u),p(u+s),midden],[0,.16,1],k);
            }
          };
          vleugel(.136,.842,.127,.146,.094,groen,.021);
          vleugel(.123,.653,.103,.101,-.035,groen,.023);
          vleugel(.112,.831,.071,.089,.057,kl('#ada888'),.077);
        }
        lijn([x,y+.626,o+.068],[x,y+.893,o+.061],.021,staal);
        return;
      }
      if(d.model==='beeldbank'){
        const beton=kl('#b3aea2'),hout=['#77695b','#887c6b','#786d5e'].map(kl);
        // Zitting op twee betonnen zijkanten. Beide luchtfoto's tonen
        // de bank op dezelfde plaats naast de rij parkeervakken.
        const a=5.238,b=7.433,o=5.641,u=6.166;
        const y=grond(...F.kaart((a+b)*.5,(o+u)*.5))-F.g;
        for(const x of [a,b-.129]){
          blok(x,x+.129,y-.046,y+.459,o,u,beton);
          blok(x+.022,x+.105,y+.449,y+.471,o-.008,u+.011,kl('#c9c4b8'),D);
        }
        for(const v of [o+.063,u-.092]){
          blok(a+.128,b-.128,y+.338,y+.4,v,v+.043,kl('#423f3b'));
        }
        for(let j=0;j<6;j++){
          const v=o+.007+j*.086;
          blok(a+.128,b-.128,y+.384,y+.454,v,v+.079,hout[j%3]);
        }
        bots([F.kaart(a,o),F.kaart(b,o),F.kaart(b,u),F.kaart(a,u)]);
        const staal=kl('#777067'),zwart=kl('#242524');
        blok(6.735,6.828,1.356,1.604,.014,.078,kl('#9c865f'),D);
        blok(6.752,6.807,1.383,1.578,.074,.098,zwart,D);
        blok(6.639,6.903,1.235,1.256,.125,.157,staal,D);
        blok(6.991,7.079,2.288,2.343,.013,.126,zwart,D);
        blok(7.005,7.072,2.296,2.332,.115,.138,kl('#d6cfbc'),D);
        for(let i=0;i<12;i++){
          const p=j=>[7.648+.082*Math.cos(j*Math.PI/6),2.486+.082*Math.sin(j*Math.PI/6),.036];
          stang(F,'glad',p(i),p(i+1),.015,staal);
        }
        return;
      }
      if(d.model==='adviesglas'){
        const {b,z,h}=nis(F,d),x=b*.5;
        const achter=kl('#a89c87'),lat=kl('#746c5d'),papier=kl('#dfdfd5');
        for(let a=.063;a<b-.042;a+=.083){
          vlak(D,F,[[a-.026,z,-.434],[a+.026,z,-.388],[a+.026,h,-.388],
               [a-.026,h,-.434]],[-.66,0,.75],achter);
        }
        // Links blijft de onderste glasstrook transparant. Midden is
        // hij lichtgroen, bij het rode hoogpaneel rechts steenrood.
        if(d.vak>0)blok(.035,b-.035,.576,.809,-.005,.014,kl(d.vak===2?'#a14331':'#aabaac'),D);
        const druk=(x,y,b,h,o,beeld)=>prent(F,[[x,y,o],[x+b,y,o],
                [x+b,y+h,o],[x,y+h,o]],[0,0,1],vakBord({beeld,b,h,ppm:394}));
        const draad=(a,t,v)=>stang(F,'glad',[a,t,v],[a,h,v],.006,lat);
        if(d.vak!==1){
          const w=.608;
          for(const s of [-1,1])draad(x+s*(w*.5+.011),1.012,-.182);
          for(let j=0;j<3;j++){
            const t=1.034+.346*j;
            blok(x-w*.5-.006,x+w*.5+.006,t-.006,t+.333,-.212,-.168,papier,D);
            druk(x-w*.5,t,w,.327,-.166,'regiohuizen');
            if(j===0&&d.vak===2){
              blok(x-.068,x+.073,t+.024,t+.295,-.162,-.157,kl('#2e5168'),D);
              for(let i=0;i<5;i++){
                const v=t+.128+i*.031;
                blok(x-.056,x+.045,v,v+.009,-.156,-.153,papier,D);
              }
            }
          }
        }else{
          for(const s of [-1,1]){
            const u=x+s*.197,v=s===1?kl('#8a9968'):kl('#aa4135');
            for(const q of [-1,1])draad(u+q*.134,1.321,-.208);
            blok(u-.134,u+.134,1.308,1.702,-.228,-.206,lat,D);
            blok(u-.124,u+.124,1.316,1.692,-.203,-.199,s===1?papier:v,D);
            if(s===1){
              blok(u-.112,u+.113,1.468,1.673,-.197,-.193,v,D);
              bol(D,F,u+.038,1.528,-.191,.046,kl('#9c3d32'),6,.876);
            }
            for(let i=0;i<4;i++){
              const y=1.359+i*.023;
              blok(u-.097,u+.074-.027*(i%2),y,y+.009,-.192,-.189,s===1?lat:papier,D);
            }
          }
          draad(x,1.203,-.205);
          druk(x-.188,.848,.376,.376,-.185,'regiorond');
        }
        return;
      }
      if(d.model==='adviesdeur'){
        // De camera kijkt schuin omlaag vanaf het uiteinde van de
        // brede tekststrook. Daarnaast kleine stickers op de deur.
        blok(.298,.397,2.824,2.859,.137,.283,kl('#dcd8c8'),D);
        stang(F,'glad',[.331,2.855,.223],[.414,2.789,.33],.103,kl('#d3ccba'));
        stang(F,'glad',[.403,2.797,.317],[.422,2.785,.347],.068,kl('#414240'));
        blok(5.641,5.793,1.456,1.527,.031,.048,kl('#ebdfcb'),D);
        blok(5.644,5.775,1.539,1.614,.031,.048,kl('#bd4437'),D);
        blok(6.777,6.884,1.166,1.376,.093,.119,kl('#817863'),D);
        blok(6.792,6.87,1.178,1.344,.119,.132,kl('#292725'),D);
        return;
      }
      if(d.model==='kosterbalkon'){
        // De projectie van elke vloer valt tussen de twee steenpenanten.
        // Het glas heeft geen ondoorzichtige achterplaat. Achter de leuning
        // blijven de vitrage, planten en balkonmeubels dus zichtbaar.
        const j=d.j,glas=bak(F,'etalageruit',true),beton=bak(F,'beton',true);
        const dik=kl('#d1cdc0'),kap=kl('#403e3e'),mat=kl('#a69f95'),koel=kl('#93a4ad');
        const staal=kl('#bec3c1'),lak=kl('#37363b'),licht=kl('#f1ece2');
        const roede=(p,q,r=.022,k=staal,ver=false)=>stang(F,'glad',p,q,r,k,ver);
        for(const [x,X,z,Z] of d.scherm){
          const doek=kl(['#b9a998','#beb09e','#bcad9e'][(j+(x<0?1:0))%3]);
          vlak(M,F,[[x,z,-.052],[X,z,-.052],[X,Z,-.058],[x,Z,-.058]],[0,0,1],doek);
          blok(x-.008,X+.008,z-.028,z+.003,-.065,-.022,mat,D);
        }
        // Ronde opbouwarmaturen tussen de verdiepingshoge puien.
        function lamp(h){
          const p=(a,r,k)=>[r*Math.cos(a),h+r*Math.sin(a),k];
          for(let n=0;n<12;n++){
            const t=n*Math.PI/6,T=t+Math.PI/6;
            vlak(D,F,[p(t,.174,-.009),p(T,.174,-.009),p(T,.174,.071),p(t,.174,.071)],
                 [Math.cos(t+.264),Math.sin(t+.264),0],mat);
            vlak(D,F,[p(t,.174,.071),p(T,.174,.071),p(T,.152,.093),p(t,.152,.093)],[Math.cos(t+.262),Math.sin(t+.262),.966],staal);
            if(n%2===0)vlak(M,F,[p(t,.152,.093),p(T,.152,.093),p(T+Math.PI/6,.152,.093),[0,h,.093]],[0,0,1],licht);
          }
        }
        for(const h of d.laag)lamp(h+2.106);

        function scherm(h){
          const uit=[2.39,.153,2.025,2.193,1.923,.156,2.05,.154][j];
          blok(-2.836,2.835,h-.009,h+.145,-.097,.209,lak);
          if(uit<.19)return;
          const val=j===6?1.373:.176;
          const punt=(a,p)=>[a,h+.067-val*p-.046*Math.sin(p*Math.PI),.17+p*uit];
          for(let i=0;i<5;i++){
            const p=i/5,v=(i+1)/5,k=kl(j===6?'#ada394':'#908981');
            const stuk=[punt(-2.743,p),punt(2.743,p),punt(2.743,v),punt(-2.743,v)];
            vlak(M,F,stuk.slice().reverse(),[0,1,val/uit],k);
            vlak(D,F,stuk,[0,-1,-val/uit],kl('#c3b9ab'));
          }
          roede(punt(-2.776,1),punt(2.776,1),.072,kap,true);
          for(const s of [-1,1]){
            const a=punt(2.608*s,.02),b=punt(1.76*s,.439),c=punt(2.607*s,.994);
            for(const p of [a,b,c])p[1]-=.083;
            roede(a,b,.051,kap);roede(b,c,.051,kap);
          }
        }
        function rand(a,b,z){
          const [x,o]=a,[X,O]=b,l=Math.hypot(X-x,O-o),N=[(o-O)/l,0,(X-x)/l];
          const punt=(f,h)=>[x+f*(X-x),z+h,o+f*(O-o)];
          const n=l>3?3:2;
          for(let i=0;i<n;i++){
            const p=i/n+.0017,q=(i+1)/n-.0017;
            vlak(glas,F,[punt(p,.095),punt(q,.095),punt(q,1.081),punt(p,1.081)],N,koel);
            if(i)roede(punt(p,.083),punt(p,1.086),.009,staal);
          }
          roede(punt(0,1.086),punt(1,1.086),.043,staal,true);
          roede(punt(0,.071),punt(1,.071),.067,kap,true);
        }
        const voet=(z,k)=>{
          blok(-1.861,1.861,z-.318,z,-.075,2.17,dik,beton);
          // De verdikte rand steekt iets onder de terugliggende onderplaat.
          blok(-1.906,1.906,z-.382,z+.036,2.051,2.253,dik);
          blok(-1.854,1.854,z-.005,z+.018,.014,2.086,mat,D);
          for(const s of [-1,1]){
            const x=s*1.806;
            blok(x-.094,x+.094,z-.379,z+.033,-.022,2.052,dik);
            blok(x-.026,x+.026,z+.021,z+1.104,2.117,2.164,staal,D);
            blok(x-.042,x+.042,z+.026,z+1.113,-.024,.084,lak,D);
            blok(x-.052,x+.052,z-.397,z-.37,1.983,2.067,mat,D);
          }
          rand([-1.806,2.146],[1.806,2.146],z);
          rand([-1.806,.05],[-1.806,2.146],z);
          rand([1.806,2.146],[1.806,.05],z);
          const x=((k*19+j*31)%12-6)*.173;
          blok(x,x+.017,z-.377,z+.029,2.251,2.26,mat,D);
        };
        voet(d.laag[1]-.031,1);voet(d.laag[2]-.033,2);
        scherm(d.laag[2]+2.551);

        // Op de eerste verdieping hangen de planten over het glas.
        // De parasols zijn ingevouwen, zoals op de adresbeelden.
        const bloembak=(x,h,rood)=>{
          const o=2.27;
          blok(x-.312,x+.312,h+.737,h+.943,o-.078,o+.137,kl('#484744'),D);
          blok(x-.326,x+.326,h+.909,h+.966,o-.094,o+.154,kl('#68645f'),D);
          for(const s of [-1,1]){
            const a=x+s*.226;
            roede([a,h+1.116,2.088],[a,h+1.116,o+.025],.023,lak);
            roede([a,h+.779,o-.041],[a,h+1.116,o-.041],.022,lak);
          }
          for(let t=0;t<6;t++){
            const l=x-.286+t*.115,m=Math.sin(t*7.84+j);
            const z=h+1.015+.044*m,y=o+.037+m*.076;
            bol(D,F,l,z-.044,y,.127,kl(t%2?'#39552d':'#546f3d'),5,.72);
            const k=kl(rood?(t%2?'#b32c51':'#e54673'):(t%2?'#dc89b1':'#c861a6'));
            bol(D,F,l-.021,z+.049,y+.056,.071,k,5,.74);
            if(t%2===0)bol(D,F,l-.023,z-.039,y+.143,.058,kl('#f1c0d0'),5,.73);
          }
        };
        function doek(x,z,o){
          zuil(D,F,x,o,z+.016,z+2.408,.024,.021,8,kap,{deksel:true});
          const ecru=kl('#d9d4c6');
          for(let n=0;n<10;n++){
            const A=n*Math.PI/5,B=(n+1)*Math.PI/5;
            const punt=(a,r,h)=>[x+r*Math.cos(a),z+h,o+r*Math.sin(a)];
            const p=a=>punt(a,.141,1.278+.12*Math.cos(a*4));
            const q=a=>punt(a,.064,1.669);
            const r=a=>punt(a,.157,2.231);
            const v=a=>punt(a,.038,2.393);
            for(const [a,b] of [[p,q],[q,r],[r,v]]){
              // De rafelrand van het doek is niet vlak. De twee diagonalen
              // geven de gemiddelde normaal van beide driehoeken.
              const hoek=[a(A),b(A),b(B),a(B)];
              const e=hoek[2].map((x,i)=>x-hoek[0][i]),f=hoek[3].map((x,i)=>x-hoek[1][i]);
              const N=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];
              vlak(D,F,hoek,N,n%2?ecru:kl('#bcb7af'));
            }
          }
        }
        const een=d.laag[1],twee=d.laag[2];
        if(j===0)bloembak(.766,een,false);
        if(j===5||j===6){bloembak(-.697,een,j===6);bloembak(.694,een,j===6);}
        if([2,5,6].includes(j))doek(j===2?-.69:-.09,een,1.777);
        // Aluminium klapstoelen en een paar kleine zitjes wisselen per etage.
        const stoel=(x,z,o,a,k)=>{
          const cs=Math.cos(a),sn=Math.sin(a);
          const p=(u,h,v)=>[x+u*cs+v*sn,z+h,o-u*sn+v*cs];
          const plaat=(y,v,Y,V)=>vlak(D,F,[p(-.252,y,v),p(.252,y,v),p(.252,Y,V),p(-.252,Y,V)],
                                     [sn*(Y-y),v-V,cs*(Y-y)],k);
          plaat(.472,.257,.445,-.228);plaat(.48,-.236,.973,-.355);
          for(const s of [-.247,.247]){
            roede(p(s,.027,.222),p(s,.973,-.355),.029,k);
            roede(p(s,.028,-.269),p(s,.477,.237),.031,k);
            roede(p(s,.651,-.285),p(s,.643,.18),.034,k);
            roede(p(s,.643,.18),p(s,.452,.183),.027,k);
          }
        };
        if(j!==4)stoel(-1.165,een,.774,.532,kl(j%2?'#dbd6d1':'#343234'));
        if(j!==6)stoel(1.171,twee,.85,-.596,j%2?kap:licht);
        if([0,2,7].includes(j))stoel(1.131,een,1.113,-1.053,licht);
        if([0,2,3,7].includes(j)){
          zuil(D,F,.226,1.186,een+.023,een+.696,.048,.045,7,kap);
          zuil(D,F,.226,1.186,een+.712,een+.754,.39,.39,11,licht,{deksel:true,bodem:true});
        }
        if(j===6)blok(-1.73,1.73,twee-.008,twee+.033,.077,2.023,kl('#6b8446'),D);
        return;
      }
      if(d.model==='speergevel'){
        const c=d.c,verf=kl('#eeeadd'),grijs=kl('#b4b1a3');
        // Lichte luifel boven de roededeur met negen ruitjes. De sluitsteen
        // wijst naar de witte middenstijl in het bovenraam.
        const ring=(x,r,h,pijl,b,diep,kleur,achter=-.03)=>{
          for(let j=0;j<12;j++){
            const l=j/6-1,v=(j+1)/6-1;
            const a=x+l*r,e=x+v*r,y=h+pijl*(1-l*l),Y=h+pijl*(1-v*v);
            vlak(M,F,[[a,y,diep],[e,Y,diep],[e,Y+b,diep],[a,y+b,diep]],[0,0,1],kleur);
            vlak(D,F,[[a,y,achter],[e,Y,achter],[e,Y,diep],[a,y,diep]],[0,-1,0],grijs);
            vlak(M,F,[[a,y+b,diep],[e,Y+b,diep],[e,Y+b,achter],[a,y+b,achter]],[0,1,0],kleur);
          }
          for(const [a,i] of [[x-r,-1],[x+r,1]]){
            const zijde=[[a,h,diep],[a,h+b,diep],[a,h+b,achter],[a,h,achter]];
            vlak(D,F,i<0?zijde:zijde.reverse(),[i,0,0],grijs);
          }
        };
        ring(c,.661,2.073,.107,.068,.186,verf,-.131);
        vlak(M,F,[[c-.028,2.243,.046],[c+.028,2.243,.046],[c+.102,2.817,.046],[c-.102,2.817,.046]],[0,0,1],verf);
        for(const v of [-1,1]){
          const kant=[[c+.028*v,2.243,-.01],[c+.028*v,2.243,.046],[c+.102*v,2.817,.046],[c+.102*v,2.817,-.01]];
          vlak(D,F,v<0?kant:kant.reverse(),[v,-.129,0],grijs);
        }
        ring(c,.364,4.291,.073,.082,.041,verf,-.081);
        ring(c,.364,3.535,-.063,.079,.041,verf,-.081);
        for(const x of [1.341,2.016])blok(x,x+.055,3.54,4.37,-.081,.04,verf);
        blok(1.803,1.866,3.518,4.358,-.137,.022,verf);
        // Twee open klimrekken. Schuin gespijkerde latten met ruimte
        // tussen de twee richtingen en de muur, ook van opzij zichtbaar.
        for(const [s,b] of [[.595,.636],[5.873,.527]]){
          const h=1.779,stap=b/2;
          for(const richting of [-1,1]){
            const a=richting===1?.069:.083;
            for(let i=0;i<Math.ceil((h+b)/stap);i++){
              const y=(i-.75)*stap,x0=Math.max(0,-y),x1=Math.min(b,h-y);
              if(x1-x0<.04)continue;
              const p=s+richting*(x0-b/2),q=s+richting*(x1-b/2),z=y+x0+.164,Z=y+x1+.164;
              const r=.0115;
              const kant=[[p-r,z,a],[p+r,z,a],[q+r,Z,a],[q-r,Z,a]];
              vlak(D,F,kant,[0,0,1],verf);
              vlak(D,F,[kant[0],kant[3],[q-r,Z,a-.015],[p-r,z,a-.015]],[-.707,.707*richting,0],grijs);
            }
          }
        }
        // Smeedijzeren anker onder de schoorsteen.
        blok(2.893,2.932,5.75,6.279,-.013,.044,kl('#42413b'),D);
        blok(2.829,2.991,5.992,6.035,.035,.071,kl('#413933'),D);
        return;
      }
      if(d.model==='nieulandeboog'){
        const krijt=kl(d.kleur),rand=kl(d.krans?'#b9ad99':'#666763');
        // Boogjes met een licht aflopende bovenzijde en terugliggende onderkant.
        // Ook in de zijaanblik sluit de lichte omlijsting op de steen aan.
        for(const [a,b] of d.lint){
          const h=d.basis,o=.064,r=d.krans?.229:.363;
          for(let j=0;j<12;j++){
            const l=a+(b-a)*j/12,v=a+(b-a)*(j+1)/12;
            const y=h+.074*(1-((j-6)/6)**2),Y=h+.074*(1-((j-5)/6)**2);
            vlak(M,F,[[l,y,o],[v,Y,o],[v,Y+r,o],[l,y+r,o]],[0,0,1],krijt);
            vlak(D,F,[[l,y+r,o],[v,Y+r,o],[v,Y+r,-.018],[l,y+r,-.018]],[0,1,0],krijt);
            vlak(D,F,[[l,y,-.101],[v,Y,-.101],[v,Y,o],[l,y,o]],[0,-1,0],rand);
          }
          for(const [x,s] of [[a,-1],[b,1]]){
            const P=[[x,h,-.052],[x,h,o],[x,h+r,o],[x,h+r,-.052]];
            vlak(D,F,s<0?P:P.reverse(),[s,0,0],rand);
          }
        }
        if(d.krans){
          for(let j=0;j<9;j++){
            const x=1.953+.1*j;
            blok(x,x+.008,.108,1.955,-.13,-.062,kl('#596274'),D);
          }
          // IJzeren bel en een ring van takjes aan de blauwe planken.
          blok(2.121,2.214,1.579,1.802,-.141,-.023,kl('#383d43'),D);
          const A=[kl('#514431'),kl('#6b6041'),kl('#615744'),kl('#474b35')];
          for(let j=0;j<18;j++){
            const a=j*Math.PI/9,b=a+.386;
            const punt=(a,r,z)=>[2.351+Math.cos(a)*r,1.102+Math.sin(a)*r,z];
            stang(F,'glad',punt(a,.188,.003),punt(b,.184,.007),.026,A[j%4]);
            stang(F,'glad',punt(a,.167,.029),punt(b,.218,.019),.019,A[(j+1)%4]);
          }
        }
        return;
      }
      if(d.model==='nieulandetop'){
        // De windveer volgt de twee verschillende dakhellingen.
        const lat=kl('#dcd8c7');
        for(const [a,b,c,h] of [[-.238,5.144,3.287,7.912],[3.287,7.912,7.652,3.113]]){
          const l=Math.hypot(c-a,h-b),dx=-(h-b)*.108/l,dy=(c-a)*.108/l;
          const p=[a-dx,b-dy,.203],q=[c-dx,h-dy,.203],r=[c+dx,h+dy,.203],s=[a+dx,b+dy,.203];
          vlak(M,F,[p,q,r,s],[0,0,1],lat);
          const binnen=w=>[w[0],w[1],-.035];
          vlak(M,F,[binnen(p),binnen(q),q,p],[-dx/.108,-dy/.108,0],kl('#a39b85'));
          vlak(M,F,[s,r,binnen(r),binnen(s)],[dx/.108,dy/.108,0],lat);
        }
        return;
      }
      if(d.model==='bedrijfsvlag'){
        // De schaduw en de twee bedrukte kanten volgen dezelfde ingemeten
        // mast. Verspring de plooien tussen naast elkaar staande vlaggen.
        const j=d.vak||0,H=d.mast,E=grond(F.x,F.y)-F.g;
        const geel=d.vaan==='nhlandbouw',x0=geel?-.055:.049;
        const W=geel?1.121:1.393,h=geel?3.334:1.078;
        const vernis=kl('#d9dbde'),touw=kl('#8c8d89');
        const V=vakBord({beeld:d.vaan,b:W,h,ppm:geel?119:191});
        zuil(M,F,0,0,E-.042,E+H,.058,.033,9,vernis,{deksel:true});
        zuil(D,F,0,0,E,E+.065,.139,.136,8,kl('#323743'),{deksel:true});
        zuil(D,F,0,0,E+.062,E+.149,.089,.061,8,touw,{deksel:true});
        bol(M,F,0,E+H+.034,0,geel?.078:.066,geel?kl('#8f5138'):kl('#2f405a'),7,.715);
        const plooien=(t,boven)=>{
          const u=geel?1-t:t;
          const uit=(geel?-1:1)*W*u;
          const golf=Math.sin(6.7*u+.85*j+(boven?.15:.85))*.114*u;
          const val=(boven?.125:.187)*u+.028*Math.sin((j+2)*u*3.1);
          return [x0+uit*(geel?.9:.82),E+H-.083-(boven?0:h)-val,
                  (geel?.296:.494)*u+golf];
        };
        for(let i=0;i<9;i++){
          const a=i/9,b=(i+1)/9;
          const p=plooien(a,false),q=plooien(b,false),r=plooien(b,true),s=plooien(a,true);
          const x=q[0]-p[0],o=q[2]-p[2];
          prent(F,[p,q,r,s],[-o,0,x],V,[a,b],true);
          prent(F,[q,p,s,r],[o,0,-x],V,[1-b,1-a],true);
        }
        stang(F,'metaal',[0,E+H-.068,.005],plooien(geel?0:1,true),.022,vernis,true);
        for(let k=0;k<=4;k++){
          const z=E+H-.1-h*k/4;
          stang(F,'metaal',[-.049,z+.006,-.013],[.05,z-.053,.018],.014,touw);
        }
        return;
      }
      if(d.model==='drijfglas'){
        // Doorzicht in het voorportaal. Blauwe deur met twee vaste zijlichten,
        // drie bovenlichten en een donkere deurtrekker op afstandhouders.
        const b=d.b,g=d.z,h=g+d.h,blauw=kl('#1e3966'),zwart=kl('#292d39');
        const glas=bak(F,'etalageruit',true),licht=kl('#c2c2bf'),donker=kl('#535357');
        blok(-.018,b+.018,.002,h,-1.433,-1.37,licht);
        blok(0,b,.005,.041,-1.411,.061,kl('#969a9e'));
        blok(0,b,h-.053,h,-1.393,.027,kl('#878f94'));
        for(const x of [0,b])blok(x-.021,x+.021,g,h,-1.404,.014,licht);
        blok(1.957,3.073,.04,2.273,-1.381,-1.302,donker);
        blok(2.013,3.015,.043,2.219,-1.312,-1.281,kl('#686e6f'));
        blok(2.855,2.97,1.023,1.057,-1.284,-1.237,zink,D);
        blok(.188,.632,.779,.808,-1.23,-.484,kl('#594844'),D);
        for(const x of [.207,.581])blok(x,x+.02,.034,.785,-1.138,-.516,zwart,D);
        zuil(D,F,.401,-.831,.805,1.138,.118,.165,9,kl('#53535a'),{deksel:true});
        for(let i=0;i<7;i++){
          const a=i*2.399;
          stang(F,'glad',[.401,1.093,-.831],[.401+Math.cos(a)*.177,1.32+.094*(i%3),-.831+Math.sin(a)*.192],.028,kl('#546047'));
        }
        for(const x of [0,1.052,2.123,b])blok(x-.043,x+.043,g,h,-.074,.042,blauw);
        for(const z of [.054,2.001,h-.038])blok(-.033,b+.033,z-.039,z+.039,-.068,.047,blauw);
        for(const x of [1.124,2.05])blok(x-.039,x+.039,g,1.972,-.037,.067,blauw);
        vlak(glas,F,[[.008,.065,.016],[b-.008,.065,.016],[b-.008,h-.032,.016],[.008,h-.032,.016]],[0,0,1],kl('#738490'));
        blok(1.151,2.014,.102,.211,-.016,.056,zink);
        for(const y of [.719,1.397])blok(1.925,1.958,y,y+.031,.023,.146,zwart,D);
        stang(F,'metaal',[1.941,.661,.143],[1.941,1.491,.143],.035,zwart);
        blok(.173,.281,1.323,1.457,.028,.052,zwart,D);
        return;
      }
      if(d.model==='drijfhal'){
        const b=d.b,h=d.z+d.h,wand=kl('#44464b'),zwart=kl('#2a2a2c'),hek=kl('#52555e');
        // Laadopening met de grijze deur op halve hoogte. Naast de
        // geopende helft zijn aan beide kanten de geleidingen zichtbaar.
        blok(-.025,b+.025,-.032,.023,-4.785,.021,kl('#726d62'));
        blok(-.031,b+.031,.016,h,-4.828,-4.741,kl('#242523'));
        for(const x of [0,b]){blok(x-.049,x+.049,0,h,-4.753,.016,wand);
          blok(x-.047,x+.047,.022,h+.041,-.137,.077,zwart);}
        blok(.019,b-.018,1.634,h+.014,-.138,-.051,hek);
        for(let j=0;j<20;j++){
          const z=1.644+j*.145;
          blok(.046,b-.046,z,z+.012,-.061,-.036,kl('#40454d'),D);
        }
        blok(.011,b-.011,1.591,1.646,-.168,-.03,zwart);
        for(const [x,o] of [[.779,-1.497],[2.102,-2.16],[3.425,-1.341]]){
          const hout=kl('#af946c');
          blok(x-.526,x+.526,.141,.624,o-.539,o+.524,kl('#948469'));
          for(let j=0;j<4;j++)blok(x-.558,x+.558,.147+j*.13,.258+j*.13,o+.518,o+.541,hout,D);
          for(const s of [-1,0,1])blok(x+s*.491-.044,x+s*.491+.044,.022,.149,o-.54,o+.532,kl('#6d5b45'));
          blok(x-.553,x+.553,.093,.132,o-.554,o+.556,hout);
          for(const s of [-1,1])blok(x+s*.511-.037,x+s*.511+.037,.141,.669,o+.523,o+.565,hout,D);
        }
        return;
      }
      if(d.model==='drijfventilator'){
        // Losse witte ventilator met slakkenhuis, aanzuigmond met
        // rode kern, geboute flens en rechthoekige uitblaasopening.
        const g=grond(F.x,F.y)-F.g,k=kl('#deddda'),diep=kl('#aaa7a1');
        const y=g+.712,x=-.11;
        for(const u of [-.268,.252])blok(-.608,.609,g,g+.089,u-.05,u+.05,zink);
        blok(.156,.589,g+.204,g+1.273,-.341,.313,k);
        blok(.097,.654,g+1.265,g+1.301,-.371,.341,wit);
        blok(.159,.589,g+1.295,g+1.311,-.303,.282,kl('#74736f'),D);
        blok(.566,.784,g+.103,g+.331,-.288,.215,zink);
        const P=(a,r,o)=>[x+r*Math.cos(a),y+r*Math.sin(a),o];
        const voor=(a,b,u,v,t,h,K,B=M)=>{
          const m=(a+b)*.5,n=[(h-t)*Math.cos(m),(h-t)*Math.sin(m),u-v];
          vlak(B,F,[P(a,u,t),P(b,u,t),P(b,v,h),P(a,v,h)],n,K);
        };
        const N=20;
        for(let j=0;j<N;j++){
          const a=j*2*Math.PI/N,b=(j+1)*2*Math.PI/N,c=(a+b)*.5;
          voor(a,b,.668,.668,-.247,.219,k);
          voor(a,b,.576,.668,-.323,-.247,diep);
          voor(a,b,.668,.593,.219,.315,k);
          voor(a,b,.593,.295,.315,.315,wit);
          voor(a,b,.295,.251,.315,.389,k);
          voor(a,b,.251,.182,.389,.39,wit);
          voor(a,b,.182,.168,.39,.324,diep);
          voor(a,b,.168,0,.324,.324,kl('#823339'));
          vlak(M,F,[P(a,.577,-.323),P(a,0,-.323),P(b,0,-.323),P(b,.577,-.323)],[0,0,-1],diep);
          if(!(j%2))bol(D,F,...P(c,.239,.39),.014,zink,4);
        }
        return;
      }
      if(d.model==='weelegevel'){
        // De schijnwerper onder de nok heeft een eigen voet en een
        // klein lusje kabel. De windveren volgen de gemeten kap.
        const blauw=kl('#343d4a'),zwart=kl('#272934');
        for(const [a,b,z,h] of [[-.065,6.039,2.992,5.327],[6.039,11.816,5.327,3.112]]){
          const lijst=(x,X,u,k)=>{
            vlak(M,F,[[a,z+x,u],[b,h+x,u],[b,h+X,u],[a,z+X,u]],[0,0,1],k);
            vlak(M,F,[[a,z+X,u],[b,h+X,u],[b,h+X,-.016],[a,z+X,-.016]],[(z-h)/(b-a),1,0],k);
          };
          lijst(-.221,-.097,.183,kl('#d3d0c8'));
          lijst(-.098,.041,.19,blauw);
        }
        blok(5.858,6.173,4.735,4.839,.104,.229,zwart);
        blok(5.89,6.144,4.759,4.814,.228,.234,kl('#d7d9d4'));
        for(const x of [5.884,6.137])blok(x-.021,x+.021,4.72,4.86,-.023,.154,zwart,D);
        let p=[6.115,4.76,.112];
        for(let i=1;i<=7;i++){
          const a=Math.PI*i/7,q=[6.115+Math.sin(a)*.06,4.76-.147*i/7,.111-.113*i/7];
          stang(F,'metaal',p,q,.011,zwart);p=q;
        }
        return;
      }
      if(d.model==='weelebrug'){
        const b=d.b,g=d.z,h=g+d.h,al=kl('#bfc3c4'),rub=kl('#212327');
        const blauw=kl('#234274'),licht=kl('#e4e6d9'),wand=kl('#626467');
        const staal=kl('#424750'),rood=kl('#97382d'),geel=kl('#d0a151');
        const G=bak(F,'etalageruit',true);
        blok(-.018,b+.018,-.06,.025,-5.763,-.032,kl('#655e57'));
        blok(-.016,b+.016,.02,h,-5.824,-5.747,kl('#565756'));
        blok(-.021,b+.023,h-.023,h+.024,-5.779,-.02,wand);
        for(const x of [0,b]){
          blok(x-.034,x+.034,0,h,-5.833,.048,wand);
          blok(x-.068,x+.056,g,h+.076,-.084,.071,al);
          blok(x-.029,x+.049,.04,h,-.147,-.079,rub,D);
        }
        // Vier secties van vier vakken op het lage blauwe blad.
        const z0=.612;
        blok(0,b,.022,z0,-.187,-.081,blauw);
        for(let j=1;j<5;j++)blok(.045,b-.045,.021+j*.119,.03+j*.119,-.087,-.071,kl('#1f3458'),D);
        vlak(G,F,[[.012,z0,-.116],[b-.012,z0,-.116],[b-.012,h,-.116],[.012,h,-.116]],
             [0,0,1],kl('#606e74'));
        for(let j=0;j<=4;j++){
          const x=.083+j*(b-.166)/4,y=z0+(h-.024-z0)*j/4;
          blok(x-.04,x+.04,z0,h,-.173,-.067,al);
          blok(.046,b-.046,y-.035,y+.035,-.168,-.057,al);
          blok(.066,b-.066,y-.049,y-.033,-.163,-.079,staal,D);
        }
        blok(-.071,b+.071,h-.006,h+.069,-.143,.046,al);
        blok(.048,b-.048,.014,.069,-.171,-.061,al);
        for(const o of [-1.294,-3.464,-5.188]){
          blok(-.012,b+.011,h-.129,h-.021,o-.067,o+.079,staal);
          for(const x of [.904,4.204]){
            blok(x-.454,x+.454,h-.184,h-.116,o-.105,o+.106,al,D);
            blok(x-.418,x+.418,h-.19,h-.161,o-.09,o+.091,licht);
          }
        }
        // Blauwe compacte auto op de brug. Het silhouet is zichtbaar
        // door de onderste drie rijen glas. Geen kenteken of mensfiguur.
        const {vorm,wiel,zicht}=machine(F);
        const lak=kl('#245592'),ruit=kl('#303e4d');
        for(const x of [1.341,4.648]){
          blok(x-.105,x+.105,.038,2.862,-2.671,-2.427,blauw);
          blok(x-.192,x+.192,.011,.158,-2.791,-2.316,staal);
          blok(x-.122,x+.122,.402,.607,-2.667,-2.407,geel);
          for(const o of [-3.02,-2.08])stang(F,'metaal',[x,.462,-2.523],[x<3?2.45:3.58,.533,o],.102,geel);
        }
        vorm([[1.104,.529],[4.852,.529],[4.954,.774],[4.892,1.08],[4.167,1.247],[1.113,1.247],[1.003,.923]],-3.38,-1.69,lak);
        vorm([[1.113,1.237],[4.211,1.237],[3.484,1.819],[3.173,1.871],[1.799,1.867],[1.386,1.706]],-3.287,-1.779,lak);
        zicht([[1.239,1.296],[2.448,1.296],[2.448,1.791],[1.804,1.795],[1.483,1.669]],-1.771,ruit);
        zicht([[2.554,1.296],[4.001,1.296],[3.431,1.744],[3.16,1.794],[2.554,1.794]],-1.771,ruit);
        blok(1.121,4.818,.483,.609,-3.249,-1.658,staal);
        for(const x of [1.725,4.25]){
          wiel(x,.632,-1.886,-1.597,.311,rub,M,15);
          wiel(x,.632,-1.599,-1.583,.188,al,D,14);
          wiel(x,.632,-1.576,-1.566,.074,staal,D,9);
        }
        blok(1.041,1.249,.901,1.13,-2.19,-1.669,rood);
        blok(4.684,4.912,.923,1.052,-2.086,-1.676,licht);
        blok(3.686,3.891,1.228,1.336,-1.815,-1.555,lak,D);
        for(const x of [1.47,2.811])blok(x,x+.172,1.094,1.117,-1.709,-1.678,al,D);
        // Lage gereedschapswagen met laden naast de brug.
        blok(.133,.961,.184,1.217,-1.883,-1.184,rood);
        blok(.102,.989,1.203,1.278,-1.915,-1.153,staal);
        for(let j=0;j<6;j++){
          const z=.387+j*.142;
          blok(.183,.923,z,z+.016,-1.207,-1.163,rub,D);
          blok(.323,.781,z+.033,z+.065,-1.186,-1.149,al,D);
        }
        return;
      }
      if(d.model==='weelewas'){
        const b=d.b,g=d.z,h=g+d.h,voeg=kl('#777772'),tegel=kl('#b7b9b3');
        const staal=kl('#6d7376'),rooster=kl('#373b3a');
        blok(-.022,b+.022,-.072,.021,-7.484,.072,kl('#676660'));
        blok(-.023,b+.023,.016,h,-7.539,-7.442,kl('#646661'));
        blok(-.061,b+.053,h-.04,h+.011,-7.519,.025,kl('#73716d'));
        // Tegellijnen in de twee zijwanden lopen tot aan de spatplint.
        for(const x of [0,b]){
          const u=x===0?1:-1,y=x+u*.047;
          blok(x-.046,x+.046,g,h,-7.478,.041,tegel);
          blok(x-.078,x+.078,.028,.176,-7.445,.029,staal);
          blok(x-.054,x+.054,.029,h+.01,-.032,.084,kl('#959a9c'));
          const lint=(z,Z,o,O)=>{
            const a=x===0?O:o,q=x===0?o:O;
            vlak(D,F,[[y,z,a],[y,z,q],[y,Z,q],[y,Z,a]],[u,0,0],voeg);
          };
          for(let j=1;j<10;j++){
            const z=.176+j*.213;lint(z,z+.007,-7.441,-.022);
          }
          for(let j=1;j<35;j++){
            const o=-.213*j;lint(.17,h-.023,o-.004,o+.004);
          }
        }
        for(const o of [-.768,-3.611,-6.277]){
          blok(.461,b-.461,h-.12,h-.059,o-.081,o+.077,staal);
          blok(.494,b-.494,h-.129,h-.086,o-.065,o+.055,kl('#dedbcc'));
        }
        blok(.564,b-.576,.021,.027,-1.37,-1.106,rooster);
        for(let j=0;j<39;j++){
          const x=.584+j*(b-1.19)/39;
          vlak(D,F,[[x,.031,-1.107],[x+.024,.031,-1.107],[x+.024,.031,-1.368],[x,.031,-1.368]],[0,1,0],staal);
        }
        return;
      }
      if(d.model==='westentree'){
        // De kap is trapeziumvormig op de beide loodrechte opnamen.
        // Ook de afgeschuinde vlakken hebben een eigen ruit en kader.
        const b=d.b,g=d.z,h=g+d.h,rood=kl('#82232f'),staal=kl('#43474d');
        const glas=bak(F,'etalageruit',true),blauw=kl('#192f57'),donker=kl('#413d3d');
        blok(-.027,b+.028,g-.021,g+.009,-1.822,.681,kl('#77736c'));
        blok(-.035,b+.025,g,h,-1.882,-1.803,kl('#6d6761'));
        blok(0,b,h-.022,h+.033,-1.841,.057,donker);
        blok(.316,b-.316,g+.011,g+.02,-.654,.393,kl('#383839'));
        for(const x of [0,b])blok(x-.032,x+.032,g,h,-1.855,.035,kl('#8c8780'));
        for(const x of [.397,b-.408])blok(x-.049,x+.049,g,h,-1.674,-1.555,staal,D);
        blok(.467,b-.448,1.831,2.025,-1.671,-1.562,blauw,D);
        const punten=[[0,.019],[.836,.646],[b-.781,.646],[b,.019]];
        for(let i=0;i<3;i++){
          const [a,y]=punten[i],[c,Y]=punten[i+1],w=Math.hypot(c-a,Y-y);
          const r=(c-a)/w,q=(Y-y)/w;
          const T={...F,P:(x,z,o)=>F.P(a+r*x-q*o,z,y+q*x+r*o),
                    N:(x,z,o)=>F.N(r*x-q*o,z,q*x+r*o)};
          const balk=(x,X,z,Z,o,O,k,B=M)=>kist(B,T,x,X,z,Z,o,O,k);
          const vlakje=(x,X,z,Z,o,k,B=M)=>vlak(B,T,
             [[x,z,o],[X,z,o],[X,Z,o],[x,Z,o]],[0,0,1],k);
          balk(-.016,w+.019,h-.042,3.575,-.163,.066,blauw);
          balk(-.028,w+.036,3.509,3.583,-.151,.088,wit);
          balk(-.029,w+.032,h-.109,h-.008,-.06,.062,rood);
          vlakje(.016,w-.018,g+.023,h-.07,-.005,kl('#606e78'),glas);
          const stijlen=i===1?[0,w*.5,w]:[0,.506*w,w];
          for(const x of stijlen)balk(x-.035,x+.035,g,h-.064,-.074,.039,rood);
          balk(.017,w-.017,g,g+.088,-.079,.047,rood);
          if(i===2){
            const letters=vakBord({b:.418,h:.082,ppm:412,regels:[{t:'INGANG',kleur:'#f5f2eb',font:'zwaar',h:.91,b:.976}]});
            prent(T,[[.068,1.641,.01],[.486,1.641,.01],[.486,1.723,.01],[.068,1.723,.01]],[0,0,1],letters);
          }
          if(i===1){
            for(const x of [w*.5-.093,w*.5+.093]){
              balk(x-.013,x+.013,.842,1.369,.077,.112,staal,D);
              for(const z of [.887,1.295])balk(x-.014,x+.014,z,z+.034,-.012,.081,zink,D);
            }
          }
        }
        blok(.818,b-.762,3.498,3.552,.01,.649,zink);
        for(const t of [0,2]){
          const [a,y]=punten[t],[c,Y]=punten[t+1];
          vlak(M,F,[[a,3.542,y],[c,3.542,Y],[c,3.542,-.022],[a,3.542,-.022]],[0,1,0],zink);
        }
        return;
      }
      if(d.model==='westshow'){
        // De twee getekende T7-symbolen op de buitenruit liggen voor
        // de stijlen. Het rode werktuig en de twee assen staan erachter.
        const b=d.b,g=d.z,h=g+d.h,blauw=kl('#1b365e'),witmetaal=kl('#d5d4c9');
        const zwart=kl('#292929'),vloer=kl('#8e877d'),rood=kl('#b5372c'),oranje=kl('#c74426');
        const G=bak(F,'etalageruit',true);
        blok(0,b,g-.076,g+.024,-4.528,.014,vloer);
        blok(0,b,h-.054,h,-4.524,.022,kl('#77706a'));
        blok(-.022,b+.024,g,h,-4.539,-4.469,kl('#7e7569'));
        for(const x of [0,b])blok(x-.032,x+.032,g,h,-4.538,.049,kl('#8b8274'));
        for(const x of [1.046,4.104,7.162,10.22]){
          blok(x-.024,x+.024,g,h,-4.439,-4.35,zink,D);
          blok(x-.722,x+.794,h-.169,h-.115,-2.433,-2.296,kl('#c9c4aa'));
        }
        blok(.357,1.415,g+.009,2.3,-4.457,-4.38,kl('#43484b'));
        blok(.398,1.381,g+.011,2.234,-4.385,-4.362,kl('#5d6260'),D);
        blok(7.831,9.489,g+.011,1.071,-3.173,-2.491,kl('#73563a'));
        blok(7.802,9.516,1.061,1.127,-3.217,-2.459,kl('#a27950'));
        for(const x of [6.731,8.223]){
          zuil(M,F,x,-1.571,g+.018,g+.349,.131,.035,9,oranje);
          blok(x-.163,x+.164,g,g+.052,-1.737,-1.406,zwart);
        }
        // Gemeten witte schijven met rode draagarmen en stalen assen.
        const {vorm,wiel,staaf}=machine(F);
        for(const x of [3.603,5.522]){
          wiel(x,.841,-2.537,-2.346,.484,kl('#938d7f'),M,14);
          wiel(x,.841,-2.339,-2.32,.428,witmetaal,D,14);
          wiel(x,.841,-2.312,-2.293,.116,zink,D,9);
          blok(x-.045,x+.048,g+.014,.881,-2.01,-1.924,rood);
          staaf(x,.968,4.613,1.573,-2.588,-2.489,.106,rood);
          staaf(x,.854,4.58,1.289,-1.958,-1.874,.102,rood);
        }
        blok(3.282,5.863,.838,.971,-2.052,-1.831,rood);
        blok(4.406,4.805,1.081,1.61,-2.627,-2.131,rood);
        blok(4.372,4.863,1.511,1.613,-2.687,-2.052,oranje);
        for(const x of [4.507,4.724]){
          blok(x-.041,x+.041,1.562,1.871,-2.364,-2.176,rood,D);
          wiel(x,1.816,-2.184,-2.165,.027,zwart,D,7);
        }
        // Deels verscholen voorraad aan de zijkant van het raam.
        for(const x of [10.251,10.709,11.169,11.592]){
          wiel(x,g+.542,-3.211,-3.027,.387,zwart,M,12);
          wiel(x,g+.542,-3.026,-3.021,.239,zink,D,12);
        }
        blok(9.873,12.077,.989,1.077,-3.226,-2.922,blauw);
        for(const x of [9.917,12.014])blok(x-.042,x+.042,g,1.072,-3.167,-3.01,blauw,D);

        vlak(G,F,[[.017,g+.028,.003],[b-.017,g+.028,.003],[b-.017,h-.017,.003],[.017,h-.017,.003]],[0,0,1],kl('#627480'));
        for(let i=0;i<=9;i++){
          const x=i*b/9;
          blok(x-.049,x+.049,g,h,-.111,.048,blauw);
          blok(x-.022,x+.021,g+.049,h-.077,.045,.056,kl('#30486b'),D);
        }
        for(const z of [g+.038,h-.044])blok(-.03,b+.03,z-.042,z+.042,-.104,.061,blauw);
        const teken=vakBord({beeld:'westt7',b:.834,h:.776,ppm:201});
        for(const x of [2.057,6.608])prent(F,
          [[x-.417,1.414,.027],[x+.417,1.414,.027],[x+.417,2.19,.027],[x-.417,2.19,.027]],[0,0,1],teken,null,true);
        return;
      }
      if(d.model==='westfiets'){
        const g=grond(F.x,F.y)-F.g,zwart=kl('#212327'),staal=kl('#7e8381');
        const band=kl('#292a28'),witlak=kl('#d0d1cb');
        const {wiel,staaf}=machine(F);
        // Fiets staat op de standaard voor de eerste ramen. Op afstand
        // kan het lijf zonder de metalen spaken en de kabels blijven staan.
        const buis=(x,z,X,Z,o,r,k,B=M)=>staaf(x,g+z,X,g+Z,o-r*.5,o+r*.5,r,k,B);
        for(const x of [-.554,.551]){
          const y=g+.336,N=16;
          for(let i=0;i<N;i++){
            const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N;
            const punt=(a,r)=>[x+r*Math.cos(a),r*Math.sin(a)+.336];
            const [u,v]=punt(a,.321),[U,V]=punt(b,.321);
            buis(u,v,U,V,0,.033,band);
            buis(u,v,x,.336,.004,.006,staal,D);
          }
          wiel(x,y,-.089,.09,.037,zwart,D,7);
        }
        for(const [x,z,X,Z,r,v] of [
          [-.554,.336,-.331,.909,.038,zwart],[-.331,.909,-.416,1.028,.021,zwart],
          [-.353,.785,.088,.326,.047,witlak],[.088,.326,.227,.871,.052,witlak],
          [-.366,.747,.207,.799,.032,witlak],[.207,.799,.551,.336,.024,zwart],
          [.551,.336,.088,.326,.026,zwart],[.22,.838,.233,.972,.031,zwart],
          [.569,.34,.72,.705,.017,staal],[.239,.716,.781,.708,.024,zwart],
          [.087,.331,.331,.023,.013,zwart]])buis(x,z,X,Z,0,r,v);
        blok(.124,.339,g+.954,g+.995,-.066,.071,zwart);
        blok(-.446,-.415,g+1.018,g+1.046,-.293,.264,zwart);
        wiel(.091,g+.326,-.062,.056,.091,zwart,D,10);
        buis(.091,.326,.191,.19,.076,.02,staal,D);
        blok(.158,.234,g+.177,g+.201,.043,.194,zwart,D);
        blok(.517,.66,g+.674,g+.738,.076,.097,kl('#a22f24'),D);

        // De lage witte blokken staan net binnen de markering en
        // vormen geen extra botsmuur op het parkeerterrein.
        for(const x of [-6.323,1.111,3.602,6.09,8.587,11.077]){
          const o=1.069,y=grond(...F.kaart(x,o))-F.g;
          blok(x-.358,x+.358,y-.034,y+.082,o-.117,o+.116,kl('#d9d9cf'));
          blok(x-.31,x-.203,y+.021,y+.075,o+.115,o+.121,kl('#254477'),D);
          blok(x-.201,x+.243,y+.035,y+.054,o+.115,o+.121,staal,D);
        }
        return;
      }
      if(d.model==='kruinwinkel'){
        const b=d.b,g=d.z,h=g+d.h,kozijn=kl('#dfdaca'),groen=kl('#23302b');
        const G=bak(F,'etalageruit',true),hout=kl('#b3aa8e');
        blok(-.021,b+.019,g-.032,g+.027,-.784,.028,hout);
        blok(0,b,g,h,-.824,-.768,kl('#786d58'));
        blok(0,b,h-.042,h+.011,-.798,.027,kl('#8c836d'));
        for(let i=0;i<4;i++){
          const x=i*b/3;
          blok(x-.024,x+.024,g,h,-.794,-.184,hout);
          blok(x-.038,x+.037,g,h,-.139,-.043,groen);
          blok(x-.025,x+.024,g,h,-.114,.011,kozijn);
        }
        for(const z of [g+.03,2.251,h-.029]){
          blok(-.016,b+.016,z-.04,z+.04,-.141,-.046,groen);
          blok(-.018,b+.018,z-.028,z+.028,-.092,.014,kozijn);
        }
        vlak(G,F,[[.016,g+.016,-.079],[b-.016,g+.016,-.079],[b-.016,h-.014,-.079],[.016,h-.014,-.079]],[0,0,1],kl('#838886'));
        for(const z of [1.357,1.797,2.223])blok(.011,b-.011,z,z+.034,-.78,-.221,kozijn);
        // Drie kasten met verspreide dozen en kleurvlakken zoals op de
        // foto. De merknamen op de verpakking zijn niet af te lezen.
        const kleuren=['#b99539','#95888b','#bd705f','#b1833a','#4a6781','#a76475','#586b5b','#cc5a40','#30718b'];
        for(let i=0;i<9;i++){
          const x=(i%3+.5)*b/3,y=[g+.028,1.391,1.831][Math.floor(i/3)];
          const w=i===7?.269:[.203,.169,.162,.204,.221,.106,.099,.211,.154][i];
          const h=[.216,.284,.171,.218,.323,.243,.243,.133,.154][i],k=kl(kleuren[i]);
          blok(x-w,x+w,y,y+h,-.547,-.257,k);
          if(i!==7)blok(x-w*.73,x+w*.73,y+h*.33,y+h*.756,-.266,-.252,kozijn,D);
          if(i%3===2)blok(x+w+.036,x+w+.144,y,y+h*.865,-.474,-.289,groen,D);
        }
        for(const x of [.024,b-.025])blok(x-.016,x+.016,g,h,-.789,-.031,hout);
        return;
      }
      if(d.model==='kruinvlag'){
        const groen=kl('#25342f'),donker=kl('#47423b');
        for(let i=0;i<12;i++){
          const x=.447+.748*i;
          blok(x-.053,x+.052,3.291,3.465,-.025,.294,groen,D);
        }
        const begin=[8.637,3.201,.049],einde=[8.648,4.717,1.343];
        stang(F,'metaal',begin,einde,.028,kl('#dcd8c8'),true);
        bol(M,F,...einde,.043,kl('#a38556'),6);
        blok(8.579,8.683,3.159,3.327,-.02,.087,donker);
        const V=vakBord({beeld:'kruinzeeuws',b:.972,h:.667,ppm:215});
        const p=(s,v)=>[8.647-.758*s,4.673-.547*v-.34*s+.046*Math.sin(s*5.464+v*.39),
                        1.308-.468*v+.178*s+.094*Math.sin(s*7+v*.58)];
        for(let i=0;i<9;i++){
          const a=i/9,b=(i+1)/9,P=p(b,1),Q=p(a,1),R=p(a,0),S=p(b,0);
          const x=Q[0]-P[0],o=Q[2]-P[2],z=Q[1]-P[1],u=S[1]-P[1],v=S[2]-P[2];
          const n=[z*v-o*u,-x*v,x*u];
          prent(F,[P,Q,R,S],n,V,[1-b,1-a],true);
          prent(F,[Q,P,S,R],n.map(v=>-v),V,[a,b],true);
        }
        return;
      }
      if(d.model==='kruinstoep'){
        const hout=kl('#503b29'),staal=kl('#303137');
        // Twee verschillende schuine winkelborden staan net buiten de
        // gevelhoek. Het stoepoppervlak bepaalt de hoogte van de voeten.
        for(const [x,y,a,w,h,beeld] of [[.018,.015,1.091,.616,1.396,'kruinkrijt'],[.642,-.302,-.263,.897,1.433,'kruinman']]){
          const r=Math.cos(a),q=Math.sin(a),[X,Y]=F.kaart(x,y);
          const T={...F,x:X,y:Y,kaart:(u,v)=>F.kaart(x+u*r-v*q,y+u*q+v*r),
                   P:(u,z,v)=>F.P(x+u*r-v*q,z,y+u*q+v*r),N:(u,z,v)=>F.N(u*r-v*q,z,u*q+v*r)};
          const g=grond(X,Y)-F.g;
          const V=vakBord({beeld,b:w,h,ppm:243}),t=w*.5;
          for(const s of [-1,1]){
            const o=.014*s;
            prent(T,[[-s*t,g+.014,o],[s*t,g+.014,o],[s*t,g+h,o],[-s*t,g+h,o]],[0,0,s],V,null,true);
          }
          kist(D,T,-.035,.035,g+.027,g+.941,-.035,.001,hout);
          kist(M,T,-t*.77,t*.77,g-.009,g+.039,-.104,.056,staal);
          for(const u of [-t*.51,t*.51]){
            kist(D,T,u-.044,u+.044,g-.01,g+.048,-.219,.14,staal);
            stang(T,'metaal',[u,g+.041,-.192],[u*.5,g+.426,-.024],.021,staal);
          }
        }
        return;
      }
      if(d.model==='kruinwijzer'){
        const hout=kl('#998061'),donker=kl('#594131');
        blok(-.051,.051,.003,4.331,.073,.178,donker);
        for(let i=0;i<13;i++){
          const z=1.739+i*.163,x=.028*(i%3);
          blok(x-.463,x+.379,z,z+.132,.152,.213,hout);
          blok(x-.421,x-.404,z+.049,z+.069,.204,.221,donker,D);
        }
        for(const [i,k]of ['#273b64','#ddd5c2','#974337'].entries()){
          const z=4.023+.091*i;
          blok(-.923,-.012,z,z+.093,.151,.22,kl(k));
        }
        return;
      }
      if(d.model==='bonnepoort'){
        const b=d.b,g=d.z,h=g+d.h,grijs=kl('#d3d2c9'),staal=kl('#919494'),zwart=kl('#24262b');
        const G=bak(F,'etalageruit',true);
        blok(0,b,g-.047,g+.027,-2.681,.742,kl('#77746b'));
        blok(-.024,b+.018,g,h,-2.743,-2.662,kl('#565653'));
        blok(.143,b-.118,2.681,2.776,-2.671,-2.472,staal,D);
        blok(.241,b-.238,g+.008,g+.042,-1.182,.512,kl('#413f3d'));
        blok(.01,b-.01,h-.043,h,-2.696,.637,grijs);
        for(const x of [0,b])blok(x-.027,x+.027,.02,h,-2.682,.057,grijs);
        for(const x of [.152,b-.151])blok(x-.029,x+.03,.031,2.747,-2.665,-2.437,staal,D);
        vlak(G,F,[[.012,g+.013,-.064],[b-.012,g+.013,-.064],[b-.012,h-.027,-.064],[.012,h-.027,-.064]],[0,0,1],kl('#768891'));
        const u=b/4;
        for(let i=0;i<5;i++){
          const x=i*u;
          blok(x-.034,x+.034,i===2?2.36:g,h,-.108,.036,grijs);
        }
        for(const z of [g+.036,2.352,h-.031])blok(-.029,b+.027,z-.038,z+.038,-.131,.042,grijs);
        for(const s of [-1,1]){
          const x=2*u+s*.148,a=s===1?2*u: u;
          blok(a+.013,a+u-.014,g+.021,2.327,-.119,-.011,kl(s===1?'#253331':'#27302e'));
          blok(x-.019,x+.019,g+.383,2.136,.069,.131,staal);
          blok(x-.015,x-.004,g+.39,2.129,.129,.135,grijs,D);
          for(const y of [.425,2.079])blok(x-.021,x+.021,y,y+.036,-.02,.083,staal,D);
        }
        // Aan elke kant van de deuren zes postvakjes en een apart
        // bedieningspaneel. Er staan geen bewonersnamen op de plaatjes.
        for(const a of [0,3*u]){
          blok(a+.017,a+u-.012,.764,1.428,-.119,.061,zwart);
          for(const z of [.756,1.43])blok(a+.008,a+u-.009,z-.028,z+.026,-.036,.079,grijs);
          const x0=a===0?a+.277:a+.046;
          for(let j=0;j<3;j++)for(const r of [0,1]){
            const z=.866+.188*j,x=x0+r*.312;
            blok(x,x+.279,z,z+.059,.053,.085,staal);
            blok(x+.011,x+.208,z+.032,z+.05,.084,.093,grijs,D);
            blok(x+.252,x+.272,z-.034,z-.015,.06,.081,staal,D);
          }
          const x=a+(a===0?.054:.708);
          blok(x,x+.121,.871,1.314,.048,.083,staal);
          for(let j=0;j<6;j++)blok(x+.016,x+.094,.917+j*.057,.936+j*.057,.082,.09,zwart,D);
        }
        blok(2*u-.021,2*u+.021,g+.067,2.308,-.06,.021,zwart);
        blok(2*u+.038,2*u+.102,1.236,1.347,-.016,.031,staal,D);
        return;
      }
      if(d.model==='bonneplein'){
        const x=-.019,o=4.136,y=grond(...F.kaart(x,o))-F.g,staal=kl('#54575b');
        zuil(M,F,x,o,y-.029,y+6.734,.059,.038,9,wit,{deksel:true});
        bol(M,F,x,y+6.738,o,.067,kl('#baa25d'),7,.826);
        stang(F,'metaal',[x,y+6.713,o-.052],[x+.014,y+1.246,o-.061],.01,staal);
        // Houten vak op het betegelde middenveld. De twee geparkeerde
        // auto's in de luchtfoto geven de randen van de doorgangen aan.
        const a=1.264,b=2.697,v=4.944,w=6.302;
        const g=grond(...F.kaart((a+b)/2,(v+w)/2))-F.g,h=g+.625;
        const grondkleur=kl('#4b4230');
        blok(a+.014,b-.014,g-.043,h-.082,v+.021,w-.022,grondkleur);
        for(let j=0;j<3;j++){
          const z=g+.022+j*.203,k=kl(['#817566','#928475','#948a77'][j]);
          for(const q of [a,b])blok(q-.023,q+.024,z,z+.196,v,w,k);
          for(const q of [v,w])blok(a,b,z,z+.196,q-.03,q+.031,k);
        }
        for(const x of [a,b])for(const q of [v,w])blok(x-.036,x+.036,g-.023,h+.026,q-.036,q+.036,staal,D);
        // Het lage groen volgt de vier randen van de bak.
        const groen=[kl('#46512a'),kl('#505d38'),kl('#63682f'),kl('#50592c')];
        zuil(M,F,1.98,5.63,h-.086,h+.123,.829,.704,8,groen[0],{deksel:true,fase:Math.PI*.125});
        for(let i=0;i<69;i++){
          const s=i*2.3999,r=.66*Math.sqrt(i/69),x=1.98+Math.cos(s)*r,q=5.63+Math.sin(s)*r;
          const z=h+.096+.037*(i%3),R=.176+(i%6)*.016;
          const dx=Math.cos(s)*R,dy=Math.sin(s)*R;
          const laag=h+.019,hoog=z+.073,midden=(laag+hoog)*.5;
          vlak(D,F,[[x-dx,laag,q-dy],[x-dy,midden,q+dx],[x+dx,hoog,q+dy],[x+dy,midden,q-dx]],
               [dx*(laag-hoog),2*R*R,dy*(laag-hoog)],groen[i%4]);
        }
        return;
      }
      if(d.model==='rijksgeel'){
        const g=grond(F.x,F.y)-F.g,geel=kl('#dca835');
        zuil(M,F,0,0,g-.025,g+1.168,.085,.081,11,geel,{deksel:true});
        const m=machine(F);
        for(const s of [-1,1]){
          m.staaf(s*.068,g+1.033,s*.174,g+1.531,-.056,.056,.063,geel);
          blok(-.11,.107,g+1.046,g+1.129,-.064,.063,geel);
        }
        blok(-.071,.071,g+1.124,g+1.282,-.043,.056,zink);
        m.wiel(0,g+1.212,.049,.066,.026,kl('#323333'),D,8);
        zuil(M,F,.048,-.349,4.311,4.595,.094,.097,8,kl('#d6d6d3'),{deksel:true,bodem:true});
        return;
      }
      if(d.model==='rijksbrug'){
        const b=d.b,g=d.z,h=g+d.h,ink=kl('#2b2b2c'),grijs=kl('#77797a');
        const staal=kl('#494f56'),grijswit=kl('#bfc2bd'),blauw=kl('#203960');
        const rood=kl('#a7392d'),geel=kl('#d3952d'),band=kl('#202331');
        const {vorm,wiel,staaf}=machine(F);
        // Rechts een gereedschapstelling, links een haspel. De twee
        // geribbelde platen op de grond volgen het zicht op de werkput.
        blok(-.03,b+.03,g-.06,g+.016,-13.751,.018,kl('#65635d'));
        blok(0,b,h-.086,h,-13.759,.013,kl('#77716a'));
        blok(-.028,b+.031,.01,h,-13.81,-13.712,kl('#393632'));
        for(const x of [0,b]){
          blok(x-.036,x+.036,g,h,-13.789,-.007,kl('#8f8f8c'));
          blok(x-.066,x+.067,g,h+.073,-.147,.091,staal);
          blok(x-.019,x+.019,g,h,-.51,-.153,ink);
        }
        blok(-.039,b+.051,h-.026,h+.061,-.14,.097,staal);
        blok(.012,b-.012,h-.111,h,-.795,-.251,grijswit);
        for(const x of [1.341,b-1.337]){
          blok(x-.197,x+.197,g+.016,g+.026,-3.427,-1.624,staal);
          for(let j=0;j<20;j++){
            const o=-3.358+j*.087;
            vlak(D,F,[[x-.168,g+.027,o],[x+.168,g+.027,o],[x+.168,g+.027,o-.027],[x-.168,g+.027,o-.027]],[0,1,0],ink);
          }
          blok(x-.211,x+.211,g+.016,g+.052,-11.528,-6.671,ink);
        }
        for(const o of [-2.782,-6.462,-9.769,-12.908]){
          blok(-.031,b+.033,h-.194,h-.085,o-.063,o+.068,staal);
          for(const x of [.922,b-.917]){
            blok(x-.068,x+.068,h-.207,h-.124,o-.554,o+.556,grijs);
            blok(x-.052,x+.052,h-.229,h-.197,o-.486,o+.495,kl('#dad6ab'),D);
          }
        }
        // Een witte bestelwagen staat hoog op de brug achter in de unit.
        const m=b*.5;
        for(const s of [-1,1]){
          const x=m+s*1.358;
          blok(x-.102,x+.104,.034,3.396,-9.634,-9.412,blauw);
          blok(x-.147,x+.149,.021,.167,-9.716,-9.331,staal);
          blok(x-.115,x+.116,1.151,1.336,-9.657,-9.369,geel);
          for(const o of [-10.769,-8.178])stang(F,'metaal',[x,1.271,-9.525],[x-.72*s,1.317,o],.099,geel);
          for(const o of [-10.862,-7.984])blok(x-.671*s-.121,x-.671*s+.121,.943,1.53,o-.276,o+.281,band);
        }
        vorm([[m-.886,1.304],[m+.889,1.304],[m+.915,1.586],[m+.852,3.131],[m+.757,3.22],[m-.759,3.22],[m-.842,3.112],[m-.916,1.593]],-11.698,-7.311,grijswit);
        blok(m-.929,m+.933,1.269,1.424,-7.427,-7.223,ink);
        blok(m-.021,m+.018,1.426,3.143,-7.315,-7.293,grijs,D);
        blok(m-.216,m+.214,1.51,1.606,-7.317,-7.289,geel,D);
        for(const s of [-1,1]){
          const x=m+s*.819;
          blok(x-.047,x+.047,1.452,1.931,-7.34,-7.276,rood);
          blok(x-.036,x+.038,1.753,1.826,-7.28,-7.267,grijswit,D);
        }
        // De schappen zijn ondiep genoeg om beide rijplaten vrij te houden.
        for(const o of [-3.764,-1.175]){
          for(const x of [b-.504,b-.088])blok(x-.017,x+.017,.021,1.814,o-.016,o+.016,staal,D);
        }
        for(let i=0;i<4;i++){
          const z=.127+.523*i;
          blok(b-.521,b-.068,z,z+.034,-3.816,-1.132,staal);
          for(let j=0;j<3;j++){
            const o=-1.38-.857*j+.084*(i%2),k=[blauw,grijswit,rood,ink][(i+j)%4];
            blok(b-.441,b-.216,z+.031,z+.187+(j%2)*.103,o-.151,o+.148,k,D);
          }
        }
        for(const x of [b-.598,b-.212])blok(x-.028,x+.027,.02,2.569,-4.562,-4.477,blauw);
        for(let i=0;i<9;i++)blok(b-.601,b-.181,.232+i*.271,.266+i*.271,-4.596,-4.496,blauw,D);
        for(const o of [-1.62,-3.39,-5.22])blok(.014,.229,.02,1.986,o-.126,o+.115,grijs);
        zuil(D,F,.062,-1.64,.976,1.321,.152,.156,9,rood,{deksel:true});
        stang(F,'metaal',[.146,1.027,-1.641],[.169,.352,-1.406],.03,ink);
        stang(F,'metaal',[.169,.352,-1.406],[.241,.581,-1.141],.029,ink);
        for(const z of [2.251,2.94])blok(.029,.598,z,z+.054,-6.444,-2.143,staal,D);
        for(let j=0;j<5;j++)blok(.09,.55,2.305,2.906,-6.334+j*.668,-5.864+j*.668,band,D);
        return;
      }
      if(d.model==='rijksolijf'){
        const grondvlak=grond(F.x,F.y)-F.g,roest=kl('#874a35'),aarde=kl('#514532');
        const g=grondvlak,h=g+.853;
        // De lichte stalen voeten, de dubbelgevouwen bovenrand en de
        // gespleten stam zijn vanuit beide rijrichtingen te onderscheiden.
        for(const x of [-.711,.711]){
          for(const o of [-.696,.696])blok(x-.031,x+.031,g-.018,g+.138,o-.032,o+.037,zink,D);
          blok(x-.051,x+.051,g+.071,g+.143,-.728,.727,zink);
        }
        blok(-.752,.752,g+.083,g+.151,-.738,.738,zink);
        blok(-.744,.744,g+.133,h,-.732,.732,roest);
        blok(-.713,.713,h-.042,h+.017,-.698,.693,aarde);
        for(const s of [-1,1]){
          const x=s*.703;
          blok(x-.042,x+.042,h-.023,h+.043,-.732,.732,roest,D);
          blok(-.741,.746,h-.021,h+.039,x-.031,x+.034,roest,D);
        }
        const bast=kl('#665747'),donker=kl('#4e493e'),licht=kl('#948571');
        zuil(M,F,-.076,.007,h+.009,h+.742,.227,.157,8,bast,{deksel:true});
        for(let i=0;i<7;i++){
          const a=i*2.399,x=Math.cos(a),o=Math.sin(a);
          stang(F,'glad',[-.072+.189*x,h+.039,.202*o],[-.076+.12*x,h+.626,.119*o],.106,i%2?donker:licht);
          stang(F,'glad',[-.088,h+.486,.026],[x*.611,h+1.233+.132*(i%3),o*.6],.066,bast,true);
        }
        const groen=['#4f593e','#5b674d','#677258','#6c7253','#43533e'].map(kl);
        // Een grillige kroon is opgebouwd uit kleine bundels ovaal blad.
        const blad=(x,o,y,r,H,a,k,B)=>{
          const u=Math.cos(a),v=Math.sin(a);
          const P=[x-r*u,y,o-r*v],Q=[x+r*v*.48,y+H*.5,o-r*u*.48];
          const R=[x+r*u,y+H,o+r*v],S=[x-r*v*.48,y+H*.5,o+r*u*.48];
          const N=[-u*H,2*r,-v*H];
          vlak(B,F,[P,S,R,Q],N,k);
          vlak(B,F,[Q,R,S,P],N.map(x=>-x),k);
        };
        for(let i=0;i<43;i++){
          const a=i*2.39991,r=.831*Math.sqrt(i/43),x=Math.cos(a)*r,o=Math.sin(a)*r;
          const y=h+1.496-.226*r+.137*(i%3);
          blad(x,o,y-.269,.261,.437,a+.533,groen[i%5],M);
          blad(x,o,y-.157,.199,.324,a+1.832,groen[(i+2)%5],D);
          blad(x*.756,o*.759,h+.024,.106,.116+.027*(i%4),a,groen[(i+1)%5],D);
        }
        return;
      }
      if(d.model==='velzenentree'){
        const b=d.b,g=d.z,h=g+d.h,blauw=kl('#152a4d'),zwart=kl('#30302f');
        const G=bak(F,'etalageruit',true),licht=kl('#b4b1a7'),grijs=kl('#55595a');
        blok(-.021,b+.019,g-.047,g+.019,-2.523,.076,grijs);
        blok(-.017,b+.019,g,h,-2.565,-2.49,kl('#888074'));
        blok(-.038,b+.037,h-.042,h+.056,-2.527,.044,licht);
        for(const x of [0,b])blok(x-.027,x+.027,.014,h,-2.547,.052,licht);
        blok(1.244,2.351,.036,2.086,-2.503,-2.422,grijs);
        blok(1.284,2.311,.038,2.038,-2.437,-2.399,kl('#76736a'));
        blok(2.119,2.243,1.116,1.147,-2.414,-2.366,zink,D);
        blok(3.21,4.421,.824,1.239,-2.507,-2.446,zwart,D);
        blok(3.27,4.365,.877,1.195,-2.456,-2.428,licht,D);
        blok(1.456,b-1.446,g+.026,g+.04,-1.342,-.18,zwart);
        vlak(G,F,[[.016,g+.034,-.061],[b-.015,g+.034,-.061],[b-.015,h-.041,-.061],[.016,h-.041,-.061]],[0,0,1],kl('#5d6972'));
        for(let i=0;i<5;i++){
          const x=i*b*.25;
          blok(x-.047,x+.047,g,h,-.127,.053,blauw);
        }
        for(const z of [.054,.732,1.412,2.108,2.508,h-.042])blok(0,b,z-.041,z+.039,-.124,.043,blauw);
        for(const x of [b*.25+.087,b*.5-.088,b*.5+.088,b*.75-.087])blok(x-.022,x+.021,g,2.1,-.101,.073,blauw);
        for(const x of [b*.5-.113,b*.5+.111]){
          blok(x-.021,x+.021,.835,1.282,.083,.131,zink);
          for(const y of [.878,1.224])blok(x-.024,x+.024,y,y+.027,-.02,.089,zink,D);
        }
        blok(.039,b-.04,2.453,h-.046,-.074,-.028,kl('#253e60'));
        return;
      }
      if(d.model==='velzenboog'){
        // De boog is vanaf de straat vrijwel vlak. De twee opnamen
        // van boven tonen de cirkelsector en de haakse eindaansluitingen.
        const n=20,m=2.406,r=6.126,voor=2.427;
        const boven=kl('#afb0ad'),staal=kl('#aeaeab'),onder=kl('#686862');
        const punt=(j,k=0)=>{
          const a=(j/n-.5)*1.32;
          return [m+Math.sin(a)*(r+k),voor-r+Math.cos(a)*(r+k)];
        };
        for(let j=0;j<n;j++){
          const [x,o]=punt(j),[X,O]=punt(j+1);
          const terug=v=>-.021-Math.max(0,Math.abs(v-m)-2.819);
          const A=terug(x),B=terug(X);
          const plaat=(z,k,richting)=>{
            const q=[[x,z,o],[X,z,O],[X,z,B],[x,z,A]];
            vlak(M,F,richting>0?q:q.reverse(),[0,richting,0],k);
          };
          plaat(2.49,boven,1);plaat(2.221,onder,-1);
          const rand=(z,Z,d,k,B=M)=>{
            const [a,y]=punt(j,d),[b,Y]=punt(j+1,d);
            vlak(B,F,[[a,z,y],[b,z,Y],[b,Z,Y],[a,Z,y]],[y-Y,0,b-a],k);
          };
          rand(2.221,2.494,0,staal);
          rand(2.206,2.241,.013,onder,D);
          rand(2.469,2.522,.017,boven);
          if(j===0||j===n-1){
            const u=j?X:x,v=j?O:o,q=j?B:A,t=j?1:-1;
            const p=[[u,2.221,v],[u,2.221,q],[u,2.491,q],[u,2.491,v]];
            vlak(M,F,t>0?p:p.reverse(),[t,0,0],staal);
          }
        }
        for(const x of [.816,2.407,4.026])zuil(D,F,x,1.316,2.194,2.23,.089,.092,8,wit,{bodem:true});
        return;
      }
      if(d.model==='velzenschaal'){
        const g=grond(F.x,F.y)-F.g,grijs=kl('#484d4e'),k=kl('#70604c');
        zuil(M,F,0,0,g-.031,g+.077,.219,.292,14,grijs);
        zuil(M,F,0,0,g+.068,g+.191,.294,.609,14,grijs);
        zuil(M,F,0,0,g+.19,g+.397,.609,.834,14,grijs,{deksel:true});
        zuil(M,F,0,0,g+.391,g+.42,.838,.838,14,zink,{deksel:true});
        zuil(M,F,0,0,g+.417,g+.426,.789,.786,14,k,{deksel:true});
        zuil(M,F,.023,0,g+.422,g+1.054,.031,.023,8,kl('#8d7961'));
        const groen=['#4b5840','#677455','#758063','#505c46'].map(kl);
        for(let i=0;i<7;i++){
          const x=.162*Math.cos(i*2.39),o=.158*Math.sin(i*2.39);
          stang(F,'glad',[.019,g+.899,.004],[x,g+1.184,o],.019,k);
          bol(D,F,x,g+1.191+(i%3)*.06,o,.147,groen[i%4],5,.873);
        }
        return;
      }
      if(d.model==='velzenbank'){
        const z=grond(F.x,F.y)-F.g,staal=kl('#39424b'),grijs=kl('#68747d');
        for(const x of [-.709,.711]){
          blok(x-.047,x+.047,z-.062,z+.378,-.113,.087,staal);
          blok(x-.043,x+.043,z+.329,z+.417,-.251,.239,staal);
          stang(F,'metaal',[x,z+.34,-.068],[x,z+.876,-.264],.038,staal);
        }
        for(let j=0;j<7;j++){
          const o=-.211+.067*j;
          blok(-.914,.914,z+.401,z+.438,o,o+.048,grijs);
        }
        for(let j=0;j<24;j++){
          const x=-.879+.076*j;
          stang(F,'metaal',[x,z+.511,-.189],[x,z+.883,-.253],.042,grijs);
        }
        for(const [h,o]of [[.502,-.187],[.885,-.246]])blok(-.911,.912,z+h-.034,z+h+.033,o-.027,o+.031,staal);
        return;
      }
      if(d.model==='praktijk'){
        // De kapel loopt door over de woningscheiding. De bovenkant is
        // NAP +6,51, de hoogte van de oorspronkelijke gemeten kapel.
        const glas=bak(F,'etalageruit',true),metsel=bak(F,'muurtje',true);
        const a=-3.994,b=3.12,H=5.71,V=3.903,steen=kl('#866052');
        blok(a,b,V-.081,V+.083,.059,.479,wit);
        blok(a-.046,b+.057,H-.208,H,.004,.499,wit);
        blok(a-.054,b+.071,H-.013,H+.027,-.393,.512,zink);
        blok(a,b,H-.086,H+.019,-.94,.054,kl('#55585a'));
        for(const [x,X] of [[a,a+.284],[b-.317,b]]){
          blok(x,X,V,H,-.867,.468,wit);
        }
        blok(-1.528,.808,V+.04,H-.165,.076,.409,steen,metsel);
        const ruit=(x,X,u)=>{
          const z=V+.087;
          blok(x,X,z,H-.174,.099,.251,kl('#5d6260'));
          for(let i=0;i<2;i++){
            const l=i?u:x,r=i?X:u;
            blok(l+.033,r-.028,z+.067,H-.275,.281,.301,kl(i?'#9eabaa':'#798383'),glas);
            blok(l+.045,r-.041,z+.073,H-.302,.241,.273,kl(i?'#aaa599':'#c8c3bc'));
          }
          for(const p of [x+.029,u,X-.029])blok(p-.039,p+.039,z,H-.154,.243,.389,wit);
          for(const y of [z,H-.261])blok(x,X,y,y+.074,.271,.406,wit);
          blok(x-.031,X+.031,z-.046,z+.027,.282,.471,zink);
        };
        ruit(a+.247,-1.487,-2.496);ruit(.765,b-.284,1.874);
        blok(a+.28,-1.467,5.237,5.284,.271,.387,wit);
        return;
      }
      if(d.model==='gaas'){
        const staal=kl('#6d7775'),a=1.123,b=11.029,s=4.397,o=4.428;
        for(let i=0;i<=6;i++){
          const x=a+(b-a)*i/6;
          zuil(M,F,x,s,-.05,1.445,.029,.03,8,staal,{deksel:true});
        }
        stang(F,'metaal',[a,1.406,s],[b,1.406,s],.043,staal,true);
        stang(F,'metaal',[a,.107,s],[b,.107,s],.019,staal);
        for(let i=0;i<70;i++){
          const x=a+i*.142;
          for(const t of [-1,1]){
            const h=Math.min(t<0?x-a:b-x,1.265);
            if(h>.012)stang(F,'metaal',[x,.109,o],[x+h*t,.109+h,o],.007,staal);
            if(i<9){
              const d0=.142*i,z=.109+1.265-d0;
              if(z<1.368)stang(F,'metaal',[t<0?b:a,z,o],[t<0?b-d0:a+d0,1.374,o],.007,staal);
            }
          }
        }
        return;
      }
      if(d.model==='steen'){
        blok(-.077,.074,d.z,d.z+.065,.004,.094,wit,D);
        stang(F,'glad',[-.086,d.z+.094,.031],[.086,d.z+.014,.163],.064,zink);
        return;
      }
      if(d.model==='scherm'){
        const b=d.b/2,hoog=d.rol?2.36:2.315;
        blok(-b,b,hoog-.113,hoog,.007,.191,wit);
        for(const x of [-b+.034,b-.034])blok(x-.021,x+.021,d.rol?.651:1.55,hoog-.101,.008,.077,wit,D);
        if(d.rol){
          blok(-b+.04,b-.04,1.51,hoog-.092,.065,.089,kl('#e1e2de'));
          for(let z=1.512;z<hoog-.151;z+=.047)blok(-b+.041,b-.041,z,z+.006,.088,.096,kl('#8c8f89'),D);
        } else {
          const doek=kl('#d3b99e');
          vlak(M,F,[[-b,2.139,.378],[b,2.139,.378],[b,2.232,.105],[-b,2.232,.105]],[0,.946,.322],doek);
          blok(-b,b,2.053,2.143,.357,.381,doek);
          for(const s of [-1,1])stang(F,'glad',[s*(b-.04),1.649,.065],[s*(b-.04),2.1,.37],.028,wit);
        }
        return;
      }
      if(d.model==='lattenbank'){
        // De zitlatten en ruglatten volgen de schuine buis.
        for(let i=0;i<5;i++){
          blok(-.775,.775,.373,.416,.29+.088*i,.364+.088*i,wit);
          blok(-.774,.774,.454+i*.093,.532+i*.093,.27-i*.035,.304-i*.035,wit);
        }
        for(const s of [-1,1]){
          const x=s*.581;
          const sta=(z,o,Z,O,b=.031)=>stang(F,'metaal',[x,z,o],[x,Z,O],b,wit,true);
          sta(.018,.19,.365,.346);sta(.018,.718,.365,.57);
          sta(.354,.277,.354,.71,.041);sta(.356,.323,.916,.111);
          sta(.03,.188,.03,.719);
        }
        bots([F.kaart(-.758,.139),F.kaart(.758,.139),F.kaart(.758,.73),F.kaart(-.758,.73)]);
        return;
      }
      if(d.model==='muur146'){
        // Lage muur langs het gras. De band uit de tuinmeting vervalt hier.
        const steen=kl('#927765'),B=bak(F,'muurtje',true),a=-3.778,b=10.029;
        blok(a,b,-.217,.224,4.412,4.639,steen,B);
        const pal=['#8a6e5f','#997968','#a18371','#957763','#846e61'].map(c=>kl(c));
        const hoogte=o=>.368-(o-4.39)*.359;
        vlak(M,F,[[a,.264,4.673],[b,.264,4.673],[b,.358,4.371],[a,.358,4.371]],[0,.956,.292],steen);
        blok(a,b,.203,.258,4.386,4.664,kl('#6d544a'));
        for(let i=0;i<147;i++){
          const x=a+(b-a)*i/147,X=a+(b-a)*(i+1)/147-.006,k=pal[(i*53+Math.floor(i/7))%5];
          vlak(D,F,[[x,hoogte(4.671),4.671],[X,hoogte(4.671),4.671],[X,hoogte(4.382),4.382],[x,hoogte(4.382),4.382]],[0,.941,.338],k);
          vlak(D,F,[[x,.201,4.673],[X,.201,4.673],[X,.273,4.673],[x,.273,4.673]],[0,0,1],k);
        }
        blok(b-.203,b+.023,-.163,.581,4.368,4.674,steen,B);
        blok(b-.219,b+.037,.58,.624,4.351,4.688,pal[3]);
        bots([F.kaart(a,4.412),F.kaart(b,4.412),F.kaart(b,4.639),F.kaart(a,4.639)]);
        return;
      }
      if(d.model==='boeideel'){
        const a=-.507,b=4.383,h=x=>4.928+.0921*x;
        vlak(M,F,[[a,h(a)-.169,.461],[b,h(b)-.169,.461],[b,h(b),.461],[a,h(a),.461]],[0,0,1],wit);
        vlak(M,F,[[a,h(a)-.169,-.018],[b,h(b)-.169,-.018],[b,h(b)-.169,.461],[a,h(a)-.169,.461]],[.092,-.996,0],wit);
        stang(F,'glad',[a,h(a)+.002,.449],[b,h(b)+.002,.449],.054,zink,true);
        return;
      }
      if(d.model==='krans'){
        const wilg=['#644539','#684c3d','#553428','#7e5d49'].map(c=>kl(c));
        const punt=(i,j)=>{
          const a=Math.PI*i/16,b=4*a+2.0944*j,r=.283+.036*Math.cos(b);
          return [Math.sin(a)*r,1.58+Math.cos(a)*r,.098+Math.sin(b)*.032];
        };
        for(let i=0;i<32;i++)for(let j=0;j<3;j++)
          stang(F,'glad',punt(i,j),punt(i+1,j),.063,wilg[(i*3+j)%4]);
        return;
      }
      if(d.model==='lantaarn'){
        blok(-.046,.046,2.597,2.735,.01,.067,zink,D);
        stang(F,'glad',[0,2.65,.018],[0,2.71,.219],.038,wit);
        zuil(D,F,0,.219,2.675,2.723,.054,.084,6,zink,{bodem:true});
        zuil(M,F,0,.219,2.723,2.89,.064,.108,6,kl('#dcd5c3'));
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3,p=r=>[r*Math.cos(a),r*Math.sin(a)+.219];
          const [x,o]=p(.064),[X,O]=p(.109);
          stang(F,'glad',[x,2.718,o],[X,2.898,O],.011,zink);
        }
        zuil(M,F,0,.219,2.89,2.954,.145,.024,6,wit,{bodem:true});
        bol(D,F,0,2.966,.219,.034,zink,7,1.22);
        return;
      }
      // Een kleine kap met twee rijen gewelfde rode pannen, ieder met
      // een korte overlap boven de kop van de volgende rij.
      const k=kl('#9c533e'),H=o=>3.077-.65*o;
      blok(-.667,.667,2.203,2.401,.892,1.046,wit);
      for(const s of [-1,1]){
        const a=s*.617,h=H(1.042);
        stang(F,'glad',[a,3.051,.004],[a,h-.038,1.02],.103,wit,true);
        blok(a-.046,a+.046,2.247,2.366,.003,.967,wit);
        stang(F,'glad',[a,1.888,.025],[a,2.302,.783],.062,wit);
        const x=s*.659;
        vlak(M,F,[[x,2.313,.017],[x,2.313,1.023],[x,h,1.023],[x,3.095,.017]],[s,0,0],wit);
      }
      vlak(M,F,[[-.61,H(1),1],[.61,H(1),1],[.61,H(0),0],[-.61,H(0),0]],[0,.838,.545],k);
      vlak(M,F,[[-.61,2.309,0],[.61,2.309,0],[.61,2.309,1],[-.61,2.309,1]],[0,-1,0],wit);
      for(let j=0;j<2;j++)for(let i=0;i<5;i++){
        const a=-.575+i*.23,o=.51*j,O=o+.544;
        const tint=kl(['#b65c3e','#b86549','#b96146','#c16c4a'][(j*3+i*7)%4]);
        for(let n=0;n<6;n++){
          const t=n*Math.PI/3,A=a+.23*n/6,B=A+.23/6;
          const P=(x,u,r)=>[x,H(u)+.042+.023*Math.cos(r)+.042*(u-o),u];
          const p=P(A,O,t),q=P(B,O,t+Math.PI/3),m=1/Math.hypot((q[1]-p[1])/(B-A),1,.608);
          vlak(D,F,[p,q,P(B,o,t+Math.PI/3),P(A,o,t)],[(p[1]-q[1])/(B-A)*m,m,.608*m],tint);
          vlak(D,F,[[A,p[1]-.041,O],[B,q[1]-.041,O],q,p],[0,0,1],k);
        }
      }
      for(let i=0;i<13;i++)bol(D,F,-.576+i*.096,2.202,1.002,.054,wit,6,.47);
    },
    doestkap(d){
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad');
      const wit=kl('#e4e6e9'),zink=kl('#676871'),luik=kl('#6d7586'),schaduw=kl('#393e47');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k);
      const b=d.eind-d.s,w=d.tien?3.856:3.84,h=d.tien?5.541:5.57;
      blok(-d.s,5.865-d.s,3.29,3.479,.237,.562,wit);
      blok(-d.s,5.865-d.s,3.481,3.517,.221,.576,zink);
      blok(-.034,b+.037,h-.286,h-.036,-.018,.135,wit);
      blok(-.061,b+.064,h-.036,h+.034,-.112,.162,wit);
      blok(-.063,b+.065,h+.022,h+.062,-.143,.174,zink);
      blok(-.071,b+.069,w-.094,w+.013,-.012,.192,zink);
      for(const x of [0,b]){
        const v=x===0?-1:1;
        blok(x-.047,x+.042,w+.009,h-.045,-.081,.099,wit);
        // Driehoekige wang sluit precies aan op de korte dakhelling.
        const o=x+.046*v,p=[o,w,.043],q=[o,h-.03,.042],r=[o,h-.072,-1.62];
        vlak(M,F,[p,q,r,r],[v,0,0],wit);
        stang(F,'glad',p,r,.048,zink,true);
        stang(F,'glad',q,r,.072,wit,true);
      }
      if(!d.tien)return;
      for(let i=0;i<10;i++)blok(1.782,2.361,3.941+i*.124,3.951+i*.124,.01,.028,kl('#bfc3c5'),D);
      for(const [a,b] of [[.038,.626],[1.874,2.47],[2.53,3.136],[4.375,4.947]]){
        const p=a-d.s,q=b-d.s;
        blok(p,q,.782,2.571,.012,.094,luik);
        blok(p+.061,q-.061,.857,2.496,.083,.101,schaduw);
        for(let j=0;j<24;j++){
          const z=.874+j*.067;
          blok(p+.054,q-.054,z,z+.034,.086,.131,luik,D);
        }
      }
    },
    doesterker(d){
      const F=stelselVan(d),M=bak(F,'glad',true),A=bak(F,'muurtje',true),G=bak(F,'etalageruit',true);
      const wit=kl('#e5e6e0'),metaal=kl('#787c7e'),steen=kl('#b3a996');
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k,1.532);
      blok(-.025,4.103,2.91,3.057,-.012,3.443,wit);
      blok(-.028,4.117,3.049,3.089,-.014,3.467,metaal);
      blok(3.976,4.123,2.694,3.048,-.037,3.454,wit);
      blok(-.025,4.105,2.694,3.048,3.336,3.459,wit);
      for(const x of [.089,1.989,3.971]){
        blok(x-.065,x+.065,.051,2.991,3.219,3.358,wit);
      }
      blok(-.13,7.045,-.19,.751,3.279,3.497,steen,A);
      blok(-.118,7.079,.735,.79,3.231,3.524,kl('#878680'));
      blok(6.914,7.207,-.093,1.021,3.22,3.511,steen,A);
      blok(6.895,7.223,1.009,1.063,3.216,3.516,metaal);
      for(const z of [.794,2.22])blok(.022,4.018,z,z+.054,3.285,3.354,wit);
      for(const x of [1.029,2.998])blok(x-.037,x+.037,.799,2.226,3.29,3.367,wit);
      for(const [a,b] of [[.10,1.03],[1.03,1.984],[1.997,3.002],[3.002,3.956]]){
        vlak(G,F,[[a,.818,3.31],[b,.818,3.31],[b,2.247,3.31],[a,2.247,3.31]],[0,0,1],kl('#839290'));
      }
      // De lage gemetselde wand is vast, de opening aan de opritzijde blijft vrij.
      bots([F.kaart(-.014,3.264),F.kaart(7.154,3.264),F.kaart(7.154,3.492),F.kaart(-.014,3.492)]);
    },
    zeiltje(d){
      // Klein keramisch reliëf met golven, een vissersboot en een meeuw.
      const F=stelselVan(d),M=bak(F,'glad'),z=d.z;
      const lat=(a,h,b,k,u,v,c)=>kist(M,F,a,b,z+h,z+k,u,v,kl(c));
      lat(-.267,0,.267,.993,-.02,.022,'#7c7970');
      lat(-.25,.017,.25,.976,.012,.038,'#d7d9d4');
      const motief=(punten,k,o=.046)=>{
        const p=punten.map(([x,h])=>[x,h+z,o]);
        vlak(M,F,p.length===3?[...p,p[2]]:p,[0,0,1],kl(k));
      };
      const lijn=(a,b,c,h,t,k)=>stang(F,'glad',[a,z+b,.049],[c,z+h,.049],t,kl(k));
      const inkt='#2f343b';
      motief([[-.217,.334],[-.13,.234],[.119,.235],[.213,.321]],inkt);
      motief([[-.127,.37],[.063,.359],[.071,.716]],'#918568');
      motief([[.093,.361],[.194,.367],[.096,.618]],'#aca285');
      lijn(.079,.302,.079,.741,.019,inkt);
      lijn(-.146,.885,-.038,.763,.033,inkt);
      lijn(-.038,.763,.116,.862,.031,inkt);
      lijn(-.034,.781,.134,.747,.023,inkt);
      for(let j=0;j<2;j++)for(let i=0;i<5;i++){
        const a=-.2+i*.08,h=.155-j*.06,s=(i+j)%2?.018:-.018;
        lijn(a,h+s,a+.08,h-s,.017,'#777e83');
      }
    },
    boogmuur(d){
      // Noordweg 45. Vier gebogen velden in het metselwerk en het ronde
      // eindstuk naast de oprit zijn ook op beide luchtfoto’s zichtbaar.
      const F=stelselVan(d),M=bak(F,'muurtje',true),B=bak(F,'glad',true);
      const baksteen=kl('#b99380'),blauw=kl('#666669'),voeg=kl('#ac9788');
      const paal=[-5.342,-3.324,-1.405,.402,2.222];
      const pal=['#bb9278','#c0a08b','#ae8573','#9e796c','#bd967f','#c4a793','#a69586'].map(kl);
      // Houd de lintvoegen van elke laag horizontaal onder de gebogen
      // ezelsrug. De gewone rechthoekige UV's rekken bij een schuine kop.
      const metselvlak=(p,s,k)=>{
        const q=p.map(v=>F.P(...v));
        M.vier(...q,F.N(0,0,s),[0,0,1,1],k);
        if(M.u){
          const i=M.u.length-8;
          for(let j=0;j<4;j++){
            M.u[i+2*j]=p[j][0]/1.636;
            M.u[i+2*j+1]=(p[j][1]+.154)/1.636;
          }
        }else M.uvLaatste?.(p.flatMap(v=>[v[0]/1.636,(v[1]+.154)/1.636]));
      };
      for(let j=0;j<paal.length;j++){
        const a=paal[j],b=paal[j+1];
        kist(M,F,a-.162,a+.162,-.154,1.083,-.172,.163,baksteen,1.636);
        kist(B,F,a-.197,a+.197,1.062,1.13,-.199,.197,blauw);
        if(!b)continue;
        const m=(a+b)*.5,r=(b-a)*.5-.127;
        const p=(u,v,o)=>[m-(r+.113*v)*Math.cos(u),1-(.684+.103*v)*Math.sin(u),o];
        const n=21;
        for(let l=0;l<n;l++){
          const a=Math.PI*l/n,c=Math.PI*(l+1)/n;
          const A=p(a,.966,.109),C=p(c,.966,.109);
          const laag=(x,o)=>[x,-.233,o];
          const gevel=(s)=>{
            const o=.116*s;
            metselvlak([laag(A[0],o),laag(C[0],o),p(c,.966,o),p(a,.966,o)],s,baksteen);
            const k=pal[(l+j*3)%pal.length];
            vlak(B,F,[p(a,1,o*1.157),p(c,1,o*1.157),p(c,0,o*1.157),p(a,0,o*1.157)],[0,0,s],k);
            if(s===1)stang(F,'glad',p(a,0,o*1.167),p(a,1,o*1.167),.012,voeg);
          };
          gevel(-1);gevel(1);
          vlak(B,F,[p(a,0,.137),p(c,0,.137),p(c,0,-.137),p(a,0,-.137)],[Math.cos(a),Math.sin(a),0],pal[(l+3)%6]);
        }
      }
      const x=2.997,r=.742,h=r+grond(...F.kaart(x,0))-F.g-.049;
      const p=(a,l,o)=>[x+l*Math.cos(a),h+l*Math.sin(a),o];
      const ring=(n,a,b,o,palet,Bak)=>{
        for(let j=0;j<n;j++){
          const u=j*Math.PI*2/n,v=(j+1)*Math.PI*2/n;
          const k=palet[j%palet.length];
          const binnen=Math.max(0,a-.008);
          vlak(Bak,F,[p(u,binnen,o),p(u,b,o),p(v,b,o),p(v,binnen,o)],[0,0,1],k);
          if(n>16)stang(F,'glad',p(u,a,o+.004),p(u,b,o+.004),.012,voeg);
        }
      };
      ring(16,0,.071,.179,[kl('#534541')],B);
      ring(16,.071,.279,.174,[kl('#493d39'),kl('#bf987e')],B);
      ring(31,.279,.54,.167,pal,B);
      ring(42,.54,r,.172,pal,B);
      for(let i=0;i<42;i++){
        const a=i/42*2*Math.PI,b=(i+1)/42*2*Math.PI;
        vlak(B,F,[p(a,r,-.717),p(b,r,-.717),p(b,r,.172),p(a,r,.172)],[Math.cos(a),Math.sin(a),0],pal[i%6]);
        metselvlak([p(b,r,-.715),p(a,r,-.715),p(a,0,-.715),p(b,0,-.715)],-1,baksteen);
        if(i%2===0)stang(F,'glad',p(a,r+.003,-.715),p(a,r+.003,.171),.014,voeg);
      }
      bots([F.kaart(paal[0]-.156,-.142),F.kaart(2.264,-.142),F.kaart(2.264,.142),F.kaart(paal[0]-.156,.142)]);
      bots([F.kaart(2.254,-.714),F.kaart(3.71,-.714),F.kaart(3.71,.155),F.kaart(2.254,.155)]);
    },
    verlengdetuin(d){
      // De stammen staan op de gemeten punten van de groenlaag.
      const F=stelselVan(d),M=bak(F,'beton',true),H=bak(F,'hout'),D=bak(F,'glad');
      const rand=kl('#868175'),steen=kl('#797064'),metaal=kl('#4b5150'),muur=kl('#d3c7b8');
      for(const [x,o] of [[1.38,2.96],[3.51,2.93],[8.36,2.99]]){
        for(let j=0;j<3;j++){
          const z=grond(...F.kaart(x,o))-F.g-.035+j*.164,k=j%2?rand:steen;
          for(const s of [-1,1]){
            kist(M,F,x-.686,x+.686,z,z+.163,o+.604*s-.076,o+.604*s+.076,k);
            kist(M,F,x+.604*s-.076,x+.604*s+.076,z,z+.163,o-.529,o+.529,k);
          }
        }
        const t=grond(...F.kaart(x,o))-F.g;
        kist(M,F,x-.53,x+.53,t-.005,t+.395,o-.53,o+.53,kl('#514538'));
      }
      for(const [x,o] of [[6.823,.673]]){
        kist(M,F,x-.199,x+.199,.016,.751,o-.199,o+.199,kl('#9b9990'));
        zuil(H,F,x,o,.724,1.255,.031,.023,6,kl('#695140'));
        for(let k=0;k<8;k++)bol(bak(F,'heg'),F,x+.129*Math.cos(k*2.39),1.297+.065*(k%3),o+.138*Math.sin(k*2.39),.148,kl('#4d5b39'),6);
      }
      for(const x of [.152,2.201,4.522,6.852,8.94]){
        kist(M,F,x-.157,x+.157,-.486,.815,5.643,5.956,muur);
        kist(D,F,x-.188,x+.188,.811,.86,5.614,5.984,rand);
      }
      for(const [a,b] of [[.157,4.521],[6.862,8.971]])
        for(const z of [.369,.631])kist(D,F,a,b,z,z+.064,5.743,5.823,metaal);
    },
    dorpswinkel(d) {
      // De pui aan de Dorpsstraat is over de volledige breedte afgewerkt.
      // Achter de glasvlakken staan de gordijnen en de lange plantenbak.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),G=bak(F,'etalageruit',true);
      const H=bak(F,'muurtje',true),b=5.667;
      const room=kl('#dfc797'),mat=kl('#e4d6ba'),wit=kl('#efe7d9'),donker=kl('#393438'),bruin=kl('#827059');
      const vak=(x,X,z,Z,o,O,k,B=M)=>kist(B,F,x,X,z,Z,o,O,k,1.48);
      const ruit=(x,X,z,Z,o,k,B=G)=>vlak(B,F,[[x,z,o],[X,z,o],[X,Z,o],[x,Z,o]],[0,0,1],k);
      const lijn=(x,z,X,Z,o,a,k)=>stang(F,'glad',[x,z,o],[X,Z,o],a,k,true);
      // Staande en liggende panelen met een verdiepte vulling en een kraal.
      const paneel=(a,c,z,h)=>{
        vak(a,c,z,h,.249,.294,room);
        vak(a+.048,c-.048,z+.051,h-.051,.291,.309,bruin,D);
        vak(a+.058,c-.058,z+.062,h-.062,.307,.324,mat);
        for(const x of [a+.069,c-.069])vak(x-.014,x+.014,z+.073,h-.073,.319,.342,wit,D);
        for(const y of [z+.074,h-.074])vak(a+.052,c-.052,y-.012,y+.012,.319,.342,wit,D);
      };
      // Schaduw in de negge, per glasvlak een eigen plooiing.
      const stof=(a,c,z,h,o,k,n,golf)=>{
        const pal=k.map(kl);
        for(let i=0;i<n;i++){
          const x=a+(c-a)*i/n,u=o+.031*Math.sin(i*.663),y=z+golf*Math.cos(i*.29);
          const v=x+(c-a)/n*.58,w=x+(c-a)/n;
          vlak(D,F,[[x,y,u],[v,y+.008,u+.025],[v,h,u+.025],[x,h,u]],[-.53,0,1],pal[i%2]);
          vlak(D,F,[[v,y+.008,u+.025],[w,y,u-.004],[w,h,u-.004],[v,h,u+.025]],[.44,0,1],pal[2+i%2]);
        }
      };
      const glas=kl('#9ca6ad'),grijs=['#b1aba0','#bab4a9','#ccc5b8','#d7d0bc'];
      vak(.35,b-.35,.05,2.669,.013,.047,kl('#493f3c'));
      for(const a of [0,b-.519]){
        const c=a+.519;
        vak(a,c,.012,2.65,-.253,.259,room);
        vak(a-.012,c+.012,.006,.325,-.251,.303,donker);
        paneel(a,c,.325,1.462);paneel(a,c,1.462,2.639);
      }
      vak(-.023,b+.023,2.617,3.073,-.23,.31,room);
      for(let j=0;j<6;j++)paneel(.024+j*(b-.048)/6,.024+(j+1)*(b-.048)/6,2.628,3.053);
      vak(-.037,b+.037,3.052,3.136,-.224,.343,donker);
      vak(-.015,b+.015,2.564,2.635,-.062,.314,mat);
      for(const [a,c,l] of [[.523,1.299,true],[b-1.299,b-.523,false]]){
        stof(a,c,.125,2.568,.098,grijs,11,.015);
        ruit(a,c,.123,2.576,.174,glas);
        for(const x of [a+.026,c-.026])vak(x-.031,x+.031,.063,2.587,.043,.258,mat);
        for(const z of [.114,2.11,2.483])vak(a,c,z-.05,z+.05,.044,.252,mat);
        const x=l?c-.128:a+.128;
        vak(x-.023,x+.023,.868,1.367,.182,.264,donker);
        vak(x-.019,x+.019,1.019,1.305,.257,.301,bruin);
      }
      for(const x of [1.341,b-1.341])vak(x-.045,x+.045,.077,2.59,-.036,.281,mat);
      stof(1.37,2.569,.171,2.559,.081,grijs,16,.015);
      stof(3.045,b-1.37,.174,2.559,.084,grijs,14,.014);
      vak(1.27,b-1.27,.032,.145,-.057,.284,kl('#817d73'));
      vak(1.689,b-1.689,.187,.417,.108,.223,kl('#c2c2b9'),D);
      for(let i=0;i<14;i++){
        const x=1.77+i*.159,z=.421+Math.sin(54*i)*.048;
        bol(D,F,x,z,.17,.082,kl(i%2?'#547440':'#496042'),5,1.276);
        if(i%3)bol(D,F,x-.016,z+.094,.168,.044,kl(i%2?'#af6674':'#e2cb98'),5);
      }
      ruit(1.375,b-1.375,.138,2.562,.254,glas);
      // De bovenverdieping bestaat uit geschilderde steen met zwarte
      // onderramen en een lichte omlijsting met zes bovenlichten.
      const contour=[[0,5.407],[2.645,6.8],[4.662,5.709],[5.678,3.615]];
      for(let j=1;j<contour.length;j++){
        const [x,z]=contour[j-1],[X,Z]=contour[j];
        vlak(H,F,[[x,3.104,.018],[X,3.104,.018],[X,Z,.018],[x,z,.018]],[0,0,1],kl('#9998a1'),1.72);
      }
      const a=1.528,c=4.021,z=3.56,h=5.457;
      vak(a-.045,c+.045,z-.037,h+.06,.018,.052,donker);
      stof(a,c,z,h,.077,['#9b8583','#a7988c','#b2a19c','#c7b1a3'],32,.012);
      ruit(a,c,z,h,.139,glas);
      for(const x of [a,c])vak(x-.046,x+.046,z,h,.058,.18,mat);
      for(const y of [z,h])vak(a-.043,c+.043,y-.041,y+.041,.055,.18,mat);
      for(const x of [a+.097,a+.683,c-.683,c-.097])vak(x-.031,x+.031,z+.043,4.827,.114,.184,donker);
      for(const y of [z+.108,4.862])vak(a+.043,c-.043,y-.042,y+.042,.134,.186,donker);
      for(let i=1;i<6;i++){
        const x=a+(c-a)*i/6;
        vak(x-.019,x+.019,4.886,h-.043,.123,.19,i===3?mat:donker);
      }
      vak(a-.084,c+.084,z-.109,z-.041,.001,.226,donker);
      // Geprofileerde windveren die de ingemeten knikken volgen.
      const randen=[[-.052,3.54],[.699,5.798],...contour.slice(1)];
      for(let j=1;j<randen.length;j++){
        const [x,z]=randen[j-1],[X,Z]=randen[j],u=X-x,v=Z-z,l=Math.hypot(u,v),ax=.11*v/l,az=-.11*u/l;
        const p=[x+ax,z+az,.275],q=[X+ax,Z+az,.275],r=[X-ax,Z-az,.275],s=[x-ax,z-az,.275];
        vlak(M,F,[p,q,r,s],[0,0,1],mat);
        vlak(M,F,[[p[0],p[1],-.262],[q[0],q[1],-.262],q,p],[v,-u,0],bruin);
        vlak(M,F,[s,r,[r[0],r[1],-.262],[s[0],s[1],-.262]],[-v,u,0],wit);
        lijn(s[0],s[1],r[0],r[1],.279,.044,room);
      }
      lijn(1.276,5.996,4.014,5.996,.203,.069,room);
      lijn(2.643,5.941,2.643,6.71,.211,.061,room);
      for(const s of [-1,1])lijn(2.643,5.971,2.643+s*.616,6.388,.198,.067,room);
      for(let i=0;i<14;i++)vak(b-.086-i*.018,b+.235-i*.012,3.233,3.402,-.32-i*.728,-.245-i*.728,room,D);
      vak(b-.109,b+.24,3.389,3.493,-10.02,.256,mat);
    },
    raadkap(d){
      // In de zijaanzichten van nummer 83A en 116 zijn het kleine rode
      // luiken met een koperen schilddak, bol en spits op de voorste nok.
      const F=stelselVan(d),M=bak(F,'metaal',true),B=bak(F,'glad',true),N=bak(F,'glad');
      const z=d.z,h=z+.87,top=h+.642,e=.542,l=1.94,w=.548,u=.18;
      const wit=kl('#dfd9c8'),zij=kl('#65534e'),rood=kl('#813f46'),lood=kl('#787c7a');
      const groen=kl('#7ea49c'),fels=kl('#59867d'),rand=kl('#96b5aa'),donker=kl('#413e40');
      const lat=(p,q,a,k=fels)=>stang(F,'metaal',p,q,a,k,true);
      // Aansluiting in het schuine pannenvlak, met een zinken waterslag.
      kist(B,F,-.402,.402,z-.21,h,-1.23,.006,zij);
      for(const s of [-1,1]){
        lat([s*.415,z-.058,.053],[s*.415,h,-1.105],.066,lood);
        kist(B,F,s*.367-.041,s*.367+.041,z-.042,h-.016,.005,.104,wit);
      }
      kist(M,F,-.445,.445,z-.103,z+.02,-.018,.162,lood);
      kist(B,F,-.331,.331,z,h-.075,.009,.071,rood);
      for(let j=1;j<8;j++){
        const a=-.331+j*.08275;
        kist(N,F,a-.005,a+.005,z+.018,h-.102,.071,.077,kl('#542e34'));
      }
      for(const a of [z,h-.106])kist(B,F,-.396,.396,a,a+.069,.004,.12,wit);
      kist(B,F,-w,w,h-.048,h+.015,-1.21,u,kl('#b39779'));
      kist(M,F,-w-.009,w+.009,h,h+.038,-1.21,u+.005,groen);
      const nok=[0,top,-e],achter=[0,top,-l];
      const a=[-w,h,u],b=[w,h,u],c=[w,h,-1.205],f=[-w,h,-1.205];
      vlak(M,F,[a,b,nok,nok],[0,1,(u+e)/.6422],rand);
      vlak(M,F,[b,c,achter,nok],[.642/w,1,0],groen);
      vlak(M,F,[f,a,nok,achter],[-.642/w,1,0],groen);
      lat(a,b,.023);lat(a,nok,.027);lat(b,nok,.027);lat(nok,achter,.029);
      for(const s of [-1,1]){
        lat([s*w,h,u],[s*w,h,-1.208],.026);
        for(let i=0;i<2;i++)lat([s*w,h,-.38-i*.54],[0,top,-.821-i*.54],.017);
      }
      lat([0,top-.037,-e],[0,top+.474,-e],.021,donker);
      bol(M,F,0,top+.066,-e,.078,donker,8);
    },
    raadlijst(d){
      const F=stelselVan(d),B=bak(F,'glad',true),N=bak(F,'glad');
      const h=d.z,w=d.b,wit=kl('#ece6d9'),room=kl('#ccc4b4'),zink=kl('#747b7b');
      const plank=(u,v,o,k)=>kist(B,F,0,w,h+u,h+v,-.012,o,k);
      plank(-.155,-.096,.345,room);
      plank(-.108,-.055,.398,wit);
      plank(-.055,.003,.421,wit);
      plank(.003,.031,.433,zink);
      const n=Math.round((w-.25)/.72);
      for(let i=0;i<=n;i++){
        const a=.12+(w-.24)*i/n;
        kist(N,F,a-.043,a+.043,h-.256,h-.15,-.013,.351,wit);
        kist(N,F,a-.056,a+.056,h-.197,h-.144,-.015,.366,room);
        kist(N,F,a-.038,a+.038,h-.31,h-.254,-.008,.112,room);
      }
    },
    kloktoren(d){
      const u=stelselVan(d),F=stelsel(d.dx,d.dy,...u.r,...u.n,u.g),z=d.z;
      const M=bak(F,'metaal',true),B=bak(F,'glad',true),hout=kl('#433f36'),lei=kl('#494f4c');
      const oct=(z0,z1,a,b,k,dek=false)=>zuil(B,F,0,0,z+z0,z+z1,a,b,8,k,{fase:Math.PI/8,deksel:dek,bodem:dek});
      // De gemetselde schacht blijft vierkant tot de kroonlijst.
      const rand=(breed,onder,boven,k)=>kist(B,F,-breed,breed,z+onder,z+boven,-breed,breed,k);
      const h=d.half,been=kl('#e4dfd1'),zink=kl('#828783');
      rand(h+.025,-.13,-.077,kl('#835d50'));
      rand(h+.065,-.076,.007,kl('#ac836d'));
      rand(h+.096,.007,.063,kl('#ada697'));
      rand(h+.147,.063,.133,been);
      rand(h+.177,.133,.178,zink);
      rand(h+.042,.178,.227,lei);
      oct(.202,.351,1.43,1.42,hout,true);oct(.345,.44,1.46,1.38,lei,true);
      for(let j=0;j<8;j++){
        const a=Math.PI*(j+.5)/4, x=1.27*Math.cos(a),o=1.27*Math.sin(a);
        zuil(M,F,x,o,z+.43,z+1.93,.105,.1,8,hout);
        zuil(M,F,x,o,z+.38,z+.64,.144,.123,8,hout,{deksel:true});
        for(const j of [-1,1])stang(F,'metaal',[x,z+1.58,o],[x+j*.32*Math.sin(a),z+1.93,o-j*.32*Math.cos(a)],.074,hout,true);
      }
      zuil(M,F,0,0,z+1.45,z+2,.098,.103,8,ijzer);
      zuil(M,F,0,0,z+.876,z+1.59,.48,.22,10,kl('#6d6045'),{deksel:true});
      zuil(M,F,0,0,z+.81,z+.93,.556,.44,10,kl('#6f684e'),{bodem:true});
      bol(M,F,0,z+.764,0,.082,ijzer);
      oct(1.876,1.99,1.64,1.76,hout,true);
      const p=[[1.99,1.82],[2.065,1.79],[2.14,1.53],[2.30,1.22],[2.51,.94],[2.76,.68],[3.07,.48],[3.38,.29],[3.76,.122],[3.84,.104]];
      for(let j=1;j<p.length;j++){
        const [h,r]=p[j-1],[H,R]=p[j];oct(h,H,r,R,lei);
        for(let i=0;i<8;i++){
          const u=Math.cos(Math.PI*(i+.5)/4),v=Math.sin(Math.PI*(i+.5)/4);
          stang(F,'metaal',[r*u,z+h,r*v],[R*u,z+H,R*v],.029,kl('#73756a'),true)
        }
      }
      bol(M,F,0,z+3.89,0,.148,koper,9);
      zuil(M,F,0,0,z+3.96,z+5.23,.044,.014,7,ijzer);
      stang(F,'metaal',[-.27,z+4.66,0],[.27,z+4.66,0],.028,ijzer,true);
      oct(1.957,2.035,1.822,1.835,been,true);
    },
    kerkhek(d) {
      const F=stelselVan(d),M=bak(F,'metaal'),k=kl('#263c33'),b=kl('#654337');
      lantaarn(F,0,3.87,.42,.98);
      for(const s of [-1,1]){
        const x=s*1.64;
        for(let i=0;i<3;i++)boog(F,x,1.75,.026+.025*i,.98+.103*i,.98+.103*i,.063,b,0,Math.PI,22,true);
        for(const j of [-1,1])for(let i=0;i<3;i++)stang(F,'glad',[x+j*(1+.1*i),1.75,.026+.025*i],[x+j*(1+.1*i),.35,.026+.025*i],.05,b,true);
        stang(F,'metaal',[x,1.15,.011],[x,1.36,.011],.037,kl('#ccceca'));
        stang(F,'metaal',[x-.108,1.305,.026],[x+.014,1.305,.026],.032,kl('#ccceca'));
      }
      for(const x of [-5.01,.12,5.01]){
        for(const o of [.48,1.36])stang(F,'metaal',[x,.34,o],[x,1.04-o*.195,o],.032,k);
        stang(F,'metaal',[x,.96,.46],[x,.75,1.48],.04,k);
      }
      const hek=(a,b,o,n,y)=>{
        const h=t=>1.244+y*(Math.cos(2*t*Math.PI)-1)*.5+(a<0?t:1-t)*.245;
        let v=[a,h(0),o];
        for(let i=0;i<=n;i++){
          const t=i/n,x=a+t*(b-a),z=h(t),p=[x,z,o];
          if(i)stang(F,'metaal',v,p,.029,k,true);v=p;
          const eind=i===0||i===n;
          stang(F,'metaal',[x,-.33,o],[x,z+.109,o],eind?.061:.021,k,true);
          if(i)stang(F,'metaal',[x-(b-a)/n,h((i-1)/n)-.146,o],[x,z-.146,o],.019,k);
          if(i%2===1)zuil(M,F,x,o,.377,.46,.028,.0,5,k);
          zuil(M,F,x,o,z+.08,z+.184,.033,.001,4,k);
          if(eind)bol(M,F,x,z+.154,o,.066,kl('#ccb88a'));
        }
        stang(F,'metaal',[a,.27,o],[b,.27,o],.034,k,true);
      };
      // Hek staat aan de voorzijde van het plein. De opening volgt het toegangspad.
      hek(-2.91,-.153,9.78,14,.32);hek(-.074,2.625,9.78,14,.32);
      for(const t of [-1,1])boog(F,-.116+t*.127,1.487,9.78,.115,.122,.021,k,-.4,4.19);
      bots([F.kaart(-2.93,9.78),F.kaart(2.65,9.78)]);
    },
    doorgang(d) {
      // Dagkanten van de doorgang. Het linker houten vlak rust op een bakstenen penant.
      const F=stelselVan(d), B=bak(F,'muur'), w=d.b/2, k=kl('#997d69');
      kist(B,F,w-.005,w+.24,-.11,d.h,-3.6,.001,k,1.8);
      kist(B,F,-w-.73,-w,-.1,d.h,-.72,-.012,k,1.8);
      kist(bak(F,'glad'),F,-w-.75,w,d.h-.018,d.h+.065,-3.55,-.01,kl('#41333a'));
      for(const a of [-.65,.18,1.0])kist(bak(F,'glad'),F,a-.008,a+.008,d.h,d.h+2.01+a*.56,.002,.025,kl('#171720'));
    },
    panelen(d) {
      const F=stelselVan(d),B=bak(F,'glad'), k=kl(d.kleur),o=d.uit;
      const donker=kl(d.nx===4?'#501d2a':'#202943'),licht=kl(d.nx===4?'#8a3543':'#32405d');
      kist(B,F,-d.b/2,d.b/2,d.z,d.z+d.h,o-.048,o,donker);
      for(let i=1;i<d.nx;i++){const a=-d.b/2+i*d.b/d.nx;kist(B,F,a-.031,a+.031,d.z,d.z+d.h,o,o+.021,k)}
      for(let j=1;j<d.nz;j++){const h=d.z+j*d.h/d.nz;kist(B,F,-d.b/2,d.b/2,h-.029,h+.029,o,o+.018,k)}
      for(let j=0;j<d.nx;j++)for(let i=0;i<d.nz;i++){
        const a=-d.b/2+j*d.b/d.nx+.041, e=a+d.b/d.nx-.082;
        const z=d.z+i*d.h/d.nz+.048,h=z+d.h/d.nz-.096;
        kist(B,F,a,e,z,h,o,o+.022,licht);
        kist(B,F,a+.028,e-.028,z+.03,h-.03,o+.022,o+.036,k);
      }
      if(d.nx!==4)kist(bak(F,'metaal'),F,-.145,.145,d.z+.72,d.z+.79,o+.038,o+.067,kl('#bbb4a2'));
    },
    voetpomp(d){
      // De maatketen volgt de luchtfoto van 2026. De lange as langs de
      // rijbanen is richting x. De luifel reikt verder dan het winkelblok.
      const F=stelselVan(d),M=bak(F,'glad',true),D=bak(F,'glad'),A=bak(F,'metaal',true);
      const blok=(a,b,z,h,o,u,k,B=M)=>kist(B,F,a,b,z,h,o,u,k);
      const wit=kl('#f1efea'),al=kl('#bfc3c5'),gr=kl('#a3a5a3'),zw=kl('#26282c'),staal=kl('#45474c'),
            lak=kl('#bc1933'),licht=kl('#fff9dc'),beton=kl('#96999a'),geel=kl('#d7b134');
      const rechthoek=(x,X,o,u)=>bots([F.kaart(x,o),F.kaart(X,o),F.kaart(X,u),F.kaart(x,u)]);
      const merk=vakBord({beeld:'okstation',b:2.616,h:1.168,ppm:154});
      const logo=(x,o,z,i)=>{
        const a=1.316*Math.cos(i),b=1.316*Math.sin(i),dx=-b/1.316,du=a/1.316;
        // Ieder lettervlak zit met twee steunen op de rode dakrand.
        for(const r of [-.49,.47]){
          const s=x+r*a-.118*dx,t=o+r*b-.118*du;
          blok(s-.048,s+.048,z-.203,z+1.052,t-.047,t+.047,staal,D);
        }
        prent(F,[[x-a,z,o-b],[x+a,z,o+b],[x+a,z+1.169,o+b],[x-a,z+1.169,o-b]],[dx,0,du],merk,null,true);
      };
      // Dezelfde dakhoogte over de twee evenwijdige pompstroken. Het
      // laagste deel is de looproute naar de shop.
      for(const [a,b,o,u,h] of [[21.1,30.798,-24.339,3.813,5.779],[30.798,39.374,-14.634,3.813,5.779],
                              [10.727,21.1,-6.69,-1.288,4.611]]){
        blok(a,b,h-.741,h-.118,o,u,wit);
        blok(a-.024,b+.024,h-.123,h+.035,o-.031,u+.031,lak);
        blok(a+.188,b-.188,h+.034,h+.057,o+.161,u-.161,al);
        blok(a+.062,b-.062,h-.809,h-.736,o+.054,u-.054,al);
        blok(a+.09,b-.09,h-.923,h-.812,(o+u)/2-.128,(o+u)/2+.128,wit);
        for(let j=a+.554;j<b-.252;j+=1.158)blok(j,j+.028,h-.817,h-.807,o+.093,u-.093,gr,D);
        for(let l=o+2.151;l<u-.93;l+=4.368)for(const x of [a+1.858,b-1.858]){
          blok(x-.63,x+.63,h-.877,h-.801,l-.22,l+.22,zw,D);
          blok(x-.596,x+.596,h-.889,h-.876,l-.193,l+.193,licht);
        }
      }
      logo(34.918,3.901,5.807,0);logo(39.464,-10.511,5.806,-Math.PI/2);
      logo(26.643,-24.42,5.806,Math.PI);logo(21.024,-19.454,5.805,Math.PI/2);
      const tekst=vakBord({beeld:'okpomp',b:1.2,h:.398,ppm:182});
      const handvat=[kl('#258854'),kl('#144688'),kl('#151819')];
      const slang=(x,z,o,X,Z,O,d,k)=>stang(F,'glad',[x,z,o],[X,Z,O],d,k);
      const eiland=(x,o,n,vracht=false)=>{
        const g=grond(...F.kaart(x,o))-F.g,meer=vracht?1.416:0;
        blok(x-2.624-meer,x+2.624,-.2+g,g+.114,o-.649,o+.649,beton);
        blok(x-2.623-meer,x+2.623,g+.113,g+.136,o-.641,o+.641,gr,D);
        rechthoek(x-2.624-meer,x+2.624,o-.64,o+.64);
        const as=x+.944;
        blok(as-.223,as+.223,g+.126,5.075,o-.206,o+.206,al,A);
        blok(as-.262,as+.262,g+.106,g+.989,o-.24,o+.24,staal);
        blok(as-.26,as+.26,g+2.691,g+3.264,o-.24,o+.24,lak);
        const nr=vakBord({grond:'#ba1933',b:.462,h:.42,ppm:212,
            regels:[{t:String(n),kleur:'#faf7f1',font:'rond',h:.845,b:.772}]});
        for(const kant of [-1,1]){
          const t=o+kant*.258;
          prent(F,[[as-kant*.231,g+2.769,t],[as+kant*.231,g+2.769,t],[as+kant*.231,g+3.189,t],
            [as-kant*.231,g+3.189,t]],[0,0,kant],nr);
        }
        // Paaltjes en lage aanrijbeugel om de pomp.
        for(const kant of [-1,1]){
          const a=kant>0?x+2.364:x-2.363-meer;
          for(const y of [o-.449,o+.449]){
            zuil(A,F,a,y,g+.076,g+.816,.059,.059,8,staal);
            zuil(D,F,a,y,g+.669,g+.789,.061,.061,8,geel);
          }
          stang(F,'metaal',[a,g+.814,o-.446],[a,g+.814,o+.446],.105,staal,true);
        }
        const p=x-.401;
        blok(p-.872,p+.87,g+.117,g+1.049,o-.321,o+.321,al);
        blok(p-.927,p+.927,g+.97,g+1.645,o-.356,o+.356,zw);
        blok(p-.933,p+.933,g+1.647,g+1.761,o-.352,o+.352,lak);
        blok(p-.948,p+.948,g+2.439,g+2.62,o-.339,o+.339,al);
        for(const t of [p-.88,p+.88])blok(t-.048,t+.048,g+1.719,g+2.489,o-.168,o+.168,staal);
        for(const k of [-1,1]){
          const t=o+k*.365;
          prent(F,[[p-k*.599,g+1.117,t],[p+k*.599,g+1.117,t],[p+k*.599,g+1.515,t],
            [p-k*.599,g+1.515,t]],[0,0,k],tekst);
          for(let j=0;j<3;j++){
            const l=p-.496+.495*j,t=o+k*.417;
            blok(l-.093,l+.093,g+.411,g+.834,t-.058,t+.058,zw,D);
            blok(l-.056,l+.056,g+.566,g+.854,t-.069,t+.069,handvat[j]);
            const y=o+k*(.467+j*.034);
            slang(l,g+.604,t,l-.213,g+.371,y,.023,zw);
            slang(l-.213,g+.371,y,l-.317,g+.607,y,.026,zw);
            slang(l-.317,g+.607,y,l-.242,g+2.237,y,.022,zw);
            slang(l-.242,g+2.237,y,l-.045,g+2.489,o+k*.31,.023,zw);
          }
        }
        if(vracht){
          blok(x-3.644,x-2.738,g+.147,g+1.764,o-.339,o+.339,kl('#2a689d'));
          blok(x-3.661,x-2.724,g+1.064,g+1.472,o-.351,o+.351,zw);
        }else{
          blok(x+1.514,x+2.01,g+.128,g+.969,o-.262,o+.262,staal);
          blok(x+1.51,x+2.016,g+.781,g+.879,o-.272,o+.272,zw,D);
        }
      };
      eiland(25.307,-1.986,1);eiland(34.486,-1.986,3);
      eiland(25.307,-10.682,5);eiland(34.486,-10.682,7);
      eiland(25.307,-19.572,9,true);
      // Markeer de rijrichting met dunne witte stroken naast de pompen.
      for(const o of [-2.006,-10.706,-19.618])for(const x of [25.307,34.486]){
        if(o<-15&&x>30)continue;
        for(const l of [-1,1]){
          const z=grond(...F.kaart(x,o+l*1.52))-F.g+.054;
          blok(x-2.41,x+2.41,z-.024,z,o+l*1.483-.039,o+l*1.483+.039,kl('#dbd9cb'),D);
        }
      }
    },
    tankstation(d) {
      const F=stelselVan(d), B=bak(F,'glad',true), M=bak(F,'metaal',true);
      const grijs=kl('#919494'), alu=kl('#b7bab8'), donker=kl('#3a3b3e'),wit=kl('#efefeb'), zwart=kl('#1f2121');
      const w=d.b/2,z=d.h,a=d.begin,e=d.eind;
      // Drie gebogen melkwitte platen met doorlopende gebogen en rechte klemprofielen.
      const P=[],N=[],I=[],R=w/3;
      for(let j=-1;j<=1;j++){
        const x=j*R*2;
        for(let i=0;i<=16;i++){
          const v=i*Math.PI/16,u=-Math.cos(v),h=Math.sin(v),y=z+h*R*.88;
          for(const o of [a,e]){
            P.push(...F.P(x+u*R,y,o)); N.push(...F.N(u,h/.88,0));
            if(o===a&&i%4===0)stang(F,'metaal',[x+u*R,y-.012,a],[x+u*R,y-.012,e],.022,alu,true);
          }
          if(!i)continue;
          const m=P.length/3-4;I.push(m,m+1,m+3,m,m+3,m+2);
          const t=(i-1)*Math.PI/16;
          for(const o of [a,(a+e)/2,e])stang(F,'metaal',[x-Math.cos(t)*R,z+Math.sin(t)*R*.88,o],[x+u*R,y,o],o===e?.058:.036,grijs,true);
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);
      const mat=new THREE.MeshLambertMaterial({color:0xe6e1d3,transparent:true,opacity:.79,depthWrite:false,side:THREE.DoubleSide});
      mat.forceSinglePass=true;
      const boog=new THREE.Mesh(g,mat);boog.matrixAutoUpdate=false;boog.name='winkels_boogkap';boog.receiveShadow=true;scene.add(boog);K.zicht(boog,K.mobiel?190:300);
      for(let j=-3;j<=3;j+=2){
        const x=R*j;
        kist(M,F,x-.072,x+.072,z-.124,z+.044,a-.08,e+.08,grijs);
        for(const o of [a,e])zuil(M,F,x,o,z-.053,z+.03,.093,.093,9,alu,{deksel:true});
      }
      const o=2.63;
      kist(M,F,-w-.07,w+.07,z-.26,z-.107,o-.082,o+.082,grijs);
      kist(M,F,-w+.15,w-.15,z-.256,z-.12,a-.052,a+.052,alu);
      for(const x of [-w+.15,w-.15]){
        zuil(M,F,x,o,-.13,z-.13,.113,.113,12,grijs);
        zuil(M,F,x,o,-.12,.15,.166,.155,12,donker,{deksel:true});
        zuil(M,F,x,o,z-.36,z-.26,.116,.18,10,alu);
        for(const dy of [-1,1])stang(F,'metaal',[x,z-.32,o],[x,z-.07,o+dy*.39],.062,alu,true);
        bots([F.kaart(x-.115,o-.115),F.kaart(x+.115,o-.115),F.kaart(x+.115,o+.115),F.kaart(x-.115,o+.115)]);
      }
      const logo=vakBord({beeld:'totaal',grond:'#f4f4f1',b:.35,h:.29,ppm:335});
      for(let j=-1;j<=1;j++){
        const x=.14+1.67*j,b=.43;
        kist(B,F,x-b-.022,x+b+.022,-.078,.075,o-.34,o+.34,zwart);
        kist(B,F,x-b,x+b,.075,.86,o-.29,o+.29,donker);
        kist(B,F,x-b+.054,x+b-.054,.08,.82,o-.297,o+.297,wit);
        for(const s of [-1,1]){
          kist(B,F,x+s*.331-.047,x+s*.331+.047,.74,1.46,o-.205,o+.21,donker);
          kist(B,F,x+s*.30-.068,x+s*.30+.068,.704,.887,o+.204,o+.292,s>0?kl('#e4aa27'):kl('#39904d'));
        }
        kist(B,F,x-b,x+b,1.18,1.64,o-.237,o+.237,alu);
        kist(B,F,x-b+.02,x+b-.02,1.20,1.60,o+.232,o+.25,wit);
        kist(B,F,x-.318,x-.056,1.28,1.49,o+.25,o+.264,donker);
        for(let m=0;m<3;m++)kist(B,F,x+.12,x+.318,1.3+m*.067,1.326+m*.067,o+.25,o+.265,donker);
        prent(F,[[x-.182,.45,o+.302],[x+.182,.45,o+.302],[x+.182,.759,o+.302],[x-.182,.759,o+.302]],[0,0,1],logo);
        for(const s of [-1,1]){
          let vorig;
          for(let m=0;m<=16;m++){
            const t=m/16,A=[x+s*(.41+.22*Math.sin(t*Math.PI)+.05*Math.sin(2*t*Math.PI)),.64+(t*.37)-.753*Math.sin(t*Math.PI),o+.06+.158*t];
            if(vorig)stang(F,'glad',vorig,A,.032,zwart);vorig=A;
          }
          stang(F,'glad',[x+s*.37,.82,o+.233],vorig,.069,zwart);
        }
        bots([F.kaart(x-b,o-.31),F.kaart(x+b,o-.31),F.kaart(x+b,o+.31),F.kaart(x-b,o+.31)]);
      }
    },
    pompbord(d) {
      const F=stelselVan(d), M=bak(F,'metaal',true), o=d.uit, w=d.b/2, z=d.z;
      const alu=kl('#a3a6a4');
      zuil(M,F,.86,o,-.1,z+d.h+.17,.075,.051,10,alu,{deksel:true});
      kist(M,F,-w-.056,.88,z+d.h+.1,z+d.h+.174,o-.036,o+.036,alu);
      kist(M,F,-w-.015,w+.015,z-.014,z+d.h+.014,o-.071,o+.071,alu);
      for(const x of [-.56,.54])stang(F,'metaal',[x,z+d.h,o],[x,z+d.h+.13,o],.025,alu,true);
      const logo=vakBord({beeld:'totaal',grond:'#f3f4f4',b:d.b,h:d.h,ppm:205});
      for(const l of [-1,1])prent(F,[[-l*w,z,o+l*.077],[l*w,z,o+l*.077],[l*w,z+d.h,o+l*.077],[-l*w,z+d.h,o+l*.077]],[0,0,l],logo,null,true);
      bots([F.kaart(.78,o-.08),F.kaart(.94,o-.08),F.kaart(.94,o+.08),F.kaart(.78,o+.08)]);
    },
    voorplein(d) {
      const F=stelselVan(d), M=bak(F,'metaal'),W=kl('#e8e9e6'),A=kl('#a7a9a8');
      zuil(M,F,3.55,5.83,-.06,5.66,.067,.042,10,A,{deksel:true});
      const rail=(x,y,X,Y)=>{
        const n=Math.max(1,Math.round(Math.hypot(X-x,Y-y)/1.51));
        for(let j=0;j<=n;j++){
          const a=x+(X-x)*j/n,o=y+(Y-y)*j/n;
          kist(M,F,a-.043,a+.043,-.092,.49,o-.043,o+.043,W);
        }
        stang(F,'metaal',[x,.16,y],[X,.16,Y],.096,W);
      };
      rail(.23,7.24,2.95,7.24);rail(3.91,6.91,3.91,2.52);
      rail(6.26,4.87,6.26,1.04);rail(6.26,4.87,4.44,4.87);
      const r=9.91;
      for(let j=0;j<5;j++){
        const x=r+.408*j;
        stang(F,'metaal',[x,0,1.3],[x,.52,1.3],.032,A);
        stang(F,'metaal',[x,.52,1.3],[x,.52,1.68],.032,A);
        stang(F,'metaal',[x,.52,1.68],[x,0,1.68],.032,A);
      }
      for(const h of [.07,.51])stang(F,'metaal',[r-.064,h,1.3],[r+1.72,h,1.3],.033,A);
    },
    bord(d) {
      const F = stelselVan(d), h = d.h, b = d.b, o = d.uit || 0, v = vakBord(d), dik = d.dik ?? (d.grond && d.gevel && !d.vorm ? .035 : 0);
      if (dik) kist(bak(F, 'glad'), F, -b / 2, b / 2, d.z, d.z + h, o - dik, o - .004, kl(d.grond || '#444444'));
      prent(F, [[-b / 2, d.z, o], [b / 2, d.z, o], [b / 2, d.z + h, o], [-b / 2, d.z + h, o]], [0, 0, 1], v, null, d.distant);
      if (d.beeld==='klok') klokkenspel(F);
      if (!d.gevel && !dik) prent(F, [[b / 2, d.z, o - .01], [-b / 2, d.z, o - .01], [-b / 2, d.z + h, o - .01], [b / 2, d.z + h, o - .01]], [0, 0, -1], v);
    },
    uithang(d) {
      const F = stelselVan(d), v = vakBord(d), t = (d.dik || .05) / 2, o0 = d.uit || .05, o1 = o0 + d.b, z0 = d.z, z1 = d.z + d.h;
      kist(bak(F, 'glad'), F, -t + .004, t - .004, z0 + .02, z1 - .02, o0 + .02, o1 - .02, kl(d.grond || '#333333'));
      prent(F, [[t, z0, o1], [t, z0, o0], [t, z1, o0], [t, z1, o1]], [1, 0, 0], v,null,d.distant); prent(F, [[-t, z0, o0], [-t, z0, o1], [-t, z1, o1], [-t, z1, o0]], [-1, 0, 0], v,null,d.distant);
      stang(F, 'metaal', [0, z1 + .05, 0], [0, z1 + .05, o1], .035, kl('#22242a'));
    },
    rond(d) {
      const F = stelselVan(d), v = d.beeld ? vakBord({...d,b:d.d,h:d.d,vorm:'rond',ppm:340}) : vakRond(d), r = d.d / 2, o = d.uit || .05, z0 = d.z, z1 = d.z + d.d;
      if (d.haaks) {
        const m = o + .12; prent(F, [[.03, z0, m + d.d], [.03, z0, m], [.03, z1, m], [.03, z1, m + d.d]], [1, 0, 0], v); prent(F, [[-.03, z0, m], [-.03, z0, m + d.d], [-.03, z1, m + d.d], [-.03, z1, m]], [-1, 0, 0], v);
        zuil(bak(F, 'glad'), F, 0, m + r, z0 + r - .04, z0 + r + .04, .05, .05, 6, kl(d.grond)); stang(F, 'metaal', [0, z0 + r, 0], [0, z0 + r, m + .02], .035, kl('#22242a')); stang(F, 'metaal', [0, z1 + .06, 0], [0, z1 + .02, m + r], .025, kl('#22242a'));
      } else {
        prent(F, [[-r, z0, o], [r, z0, o], [r, z1, o], [-r, z1, o]], [0, 0, 1], v); prent(F, [[r, z0, o - .03], [-r, z0, o - .03], [-r, z1, o - .03], [r, z1, o - .03]], [0, 0, -1], v);
        if (d.s < 0) stang(F, 'metaal', [r - .03, z0 + r, o - .015], [-d.s, z0 + r, o - .015], .035, kl('#22242a')); // arm naar de hoek van de gevel
      }
    },
    vlag(d) {
      const F = stelsel(d.x, d.y, 1, 0, 0, -1, grond(d.x, d.y)), B = bak(F, 'metaal', true), wit = kl('#e9ebee'), v = vakVlag(d), top = d.mast - .08;
      zuil(B, F, 0, 0, 0, d.mast, .055, .035, 6, wit, { s: 1 }); bol(B, F, 0, d.mast + .04, 0, .055, kl('#b9bcc2'), 6);
      const h = d.r * Math.PI / 180, ex = Math.sin(h), ey = Math.cos(h), W = stelsel(d.x, d.y, ex, ey, ey, -ex, F.g), golf = t => Math.sin(t * 7.5) * .09 * t, N = 6;
      stang(W, 'metaal', [0, top, 0], [d.b + .06, top, golf(1)], .03, wit, true);
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N, a0 = .06 + d.b * t0, a1 = .06 + d.b * t1, o0 = golf(t0), o1 = golf(t1), z0 = top - d.v, z1 = top, k0 = -.06 * t0, k1 = -.06 * t1;
        prent(W, [[a0, z0 + k0, o0 + .004], [a1, z0 + k1, o1 + .004], [a1, z1 + k1, o1 + .004], [a0, z1 + k0, o0 + .004]], [-(o1 - o0), 0, a1 - a0], v, [t0, t1], true);
        prent(W, [[a1, z0 + k1, o1 - .004], [a0, z0 + k0, o0 - .004], [a0, z1 + k0, o0 - .004], [a1, z1 + k1, o1 - .004]], [o1 - o0, 0, -(a1 - a0)], v, [1 - t1, 1 - t0], true);
      }
      bots([[d.x - .06, d.y - .06], [d.x + .06, d.y - .06], [d.x + .06, d.y + .06], [d.x - .06, d.y + .06]]);
    },
    strandvlag(d) {
      const F = stelselVan(d), v = vakStrand(), k = kl('#222428'), pts = [[0, 0], [0, .9], [.02, 1.7], [.1, 2.15], [.3, 2.36], [.5, 2.34]];
      for (let i = 1; i < pts.length; i++) stang(F, 'metaal', [pts[i - 1][0], pts[i - 1][1], 0], [pts[i][0], pts[i][1], 0], .028, k);
      prent(F, [[0, .35, .006], [.62, .35, .006], [.62, 2.38, .006], [0, 2.38, .006]], [0, 0, 1], v); prent(F, [[.62, .35, -.006], [0, .35, -.006], [0, 2.38, -.006], [.62, 2.38, -.006]], [0, 0, -1], v);
      zuil(bak(F, 'glad'), F, 0, 0, 0, .06, .22, .2, 8, k, { deksel: true });
    },
    markies(d) {
      const F=stelselVan(d),B=bak(F,'glad',true),k=kl(d.kleur),k2=k.map(c=>c*.55),n=8,a0=d.s0,a1=d.s1;
      const q=i=>{const h=i/n*Math.PI/2;return [d.z-d.val*(1-Math.cos(h)),.03+d.uit*Math.sin(h)]};
      const strepen=d.strepen||1,tweede=d.tweede&&kl(d.tweede);
      for(let i=0;i<n;i++){
        const [z0,o0]=q(i),[z1,o1]=q(i+1),h=(i+.5)/n*Math.PI/2,nz=Math.cos(h)/d.val,no=Math.sin(h)/d.uit;
        for(let j=0;j<strepen;j++){
          const a=a0+(a1-a0)*j/strepen,b=a0+(a1-a0)*(j+1)/strepen;
          vlak(B,F,[[a,z1,o1],[b,z1,o1],[b,z0,o0],[a,z0,o0]],[0,nz,no],j%2?tweede:k);
        }
        vlak(B,F,[[a1,z1-.012,o1],[a0,z1-.012,o1],[a0,z0-.012,o0],[a1,z0-.012,o0]],[0,-nz,-no],k2);
        for(const [a,r] of [[a0,-1],[a1,1]]){
          const p=[[a,d.z-d.val,.03],[a,d.z-d.val,.03],[a,z1,o1],[a,z0,o0]];
          vlak(B,F,p,[r,0,0],k);vlak(B,F,[p[1],p[0],p[3],p[2]],[-r,0,0],k2);
        }
        const t=d.naden||5;
        for(let j=0;j<=t;j++){
          const a=a0+(a1-a0)*j/t;
          stang(F,'glad',[a,z1+.005,o1+.008],[a,z0+.005,o0+.008],.014,k2);
        }
      }
      const [zo,oo]=q(n),stuk=d.strepen||Math.max(1,Math.round((a1-a0)/.24)),bw=(a1-a0)/stuk;
      for(let i=0;i<stuk;i++){
        const a=a0+i*bw,u=zo-(d.bies||.105),p=[[a,u+.022,oo+.005],[a+bw,u+.022,oo+.005],[a+bw,zo,oo+.005],[a,zo,oo+.005]],c=i%2&&tweede?tweede:k;
        vlak(B,F,p,[0,0,1],c);vlak(B,F,[p[1],p[0],p[3],p[2]],[0,0,-1],k2);
        vlak(B,F,[[a+bw*.24,u-.009,oo+.005],[a+bw*.76,u-.009,oo+.005],p[1],p[0]],[0,0,1],c);
      }
    },
    kast(d) {
      const F = stelselVan(d), B = bak(F, 'glad'), k = kl(d.kleur), a0 = -d.b / 2, a1 = d.b / 2;
      kist(B, F, a0, a1, d.z + .12, d.z + d.h, .01, d.uit, k);
      const stuk = Math.max(1, Math.round(d.b / .26)), bw = d.b / stuk;
      for (let i = 0; i < stuk; i++) { const a = a0 + i * bw; vlak(B, F, [[a + bw * .25, d.z, d.uit], [a + bw * .75, d.z, d.uit], [a + bw, d.z + .12, d.uit], [a, d.z + .12, d.uit]], [0, 0, 1], k); }
    },
    plantenbak(d) {
      const F = stelselVan(d), B = bak(F, 'glad'), l = d.l || 1.4, b = d.b || .7, h = d.h || .73; zaad = 1 + Math.round(d.x * 97 + d.y * 13);
      kist(B, F, -l / 2, l / 2, .07, h, -b / 2, b / 2, kl(d.kleur || '#4b362c'));
      for (const a of [-l / 2 + .1, l / 2 - .2]) for (const o of [-b / 2 + .06, b / 2 - .16]) kist(B, F, a, a + .1, 0, .07, o, o + .1, kl('#2b211c'));
      vlak(B, F, [[-l / 2 + .05, h + .004, b / 2 - .05], [l / 2 - .05, h + .004, b / 2 - .05], [l / 2 - .05, h + .004, -b / 2 + .05], [-l / 2 + .05, h + .004, -b / 2 + .05]], [0, 1, 0], kl('#3a2e22'));
      const P = bak(F, 'heg'), groen = ['#6f8c46', '#93a15a', '#55763c', '#a9a776'];
      for (let i = 0; i < 12; i++) bol(P, F, -l / 2 + .16 + (l - .32) * (i % 6) / 5 + (toeval() - .5) * .14, h + .03 + toeval() * (i < 6 ? .08 : .2), (i < 6 ? -.16 : .14) + (toeval() - .5) * .16, .1 + toeval() * .09, kl(groen[(i * 3 + (toeval() * 4 | 0)) % 4]), 5, .7);
      bots([F.kaart(-l / 2, -b / 2), F.kaart(l / 2, -b / 2), F.kaart(l / 2, b / 2), F.kaart(-l / 2, b / 2)]);
    },
    pot(d) {
      const F = stelselVan(d); zuil(bak(F, 'glad'), F, 0, 0, 0, .48, .17, .25, 10, kl('#33302f'), { deksel: true });
      bol(bak(F, 'heg'), F, 0, .7, 0, .27, kl('#4a6630'), 8);
      bots([F.kaart(-.25, -.25), F.kaart(.25, -.25), F.kaart(.25, .25), F.kaart(-.25, .25)]);
    },
    boompje(d) {
      const F = stelselVan(d), B = bak(F, 'glad'), H = bak(F, 'heg');
      kist(B, F, -.28, .28, 0, .6, -.28, .28, kl('#e4e2dc'));
      for (const [a, o] of [[-.16, -.1], [.15, -.14], [.02, .15], [-.14, .12], [.17, .08]]) bol(H, F, a, .64, o, .14, kl('#5d7440'), 6, .7);
      zuil(bak(F, 'hout'), F, 0, 0, .6, 1.5, .03, .025, 6, kl('#6b5a45')); bol(H, F, 0, 1.72, 0, .31, kl('#4d6436'), 9);
      bots([F.kaart(-.28, -.28), F.kaart(.28, -.28), F.kaart(.28, .28), F.kaart(-.28, .28)]);
    },
    blok(d) {
      const F = stelselVan(d), B = bak(F, 'beton'), k = kl('#b4b1a8');
      kist(B, F, -.8, .8, 0, .55, -.4, .4, k, 1.6);
      for (let i = 0; i < 4; i++) for (const o of [-.2, .2]) zuil(B, F, -.6 + i * .4, o, .55, .65, .12, .11, 8, k, { deksel: true, s: 1.6 });
      bots([F.kaart(-.8, -.4), F.kaart(.8, -.4), F.kaart(.8, .4), F.kaart(-.8, .4)]);
    },
    nietje(d) {
      const F = stelselVan(d), k = kl('#9aa0a6');
      stang(F, 'metaal', [-.3, 0, 0], [-.3, .74, 0], .05, k); stang(F, 'metaal', [.3, 0, 0], [.3, .74, 0], .05, k); stang(F, 'metaal', [-.32, .74, 0], [.32, .74, 0], .05, k);
      bots([F.kaart(-.3, -.04), F.kaart(.3, -.04), F.kaart(.3, .04), F.kaart(-.3, .04)]);
    },
    rek(d) {
      const F = stelselVan(d), k = kl('#aab0b5'), w = d.b / 2;
      for (let i = 0; i <= 6; i++) { const a = -w + i * d.b / 6; stang(F, 'metaal', [a, 0, 0], [a, .9, 0], .028, k); }
      for (const z of [.3, .9]) stang(F, 'metaal', [-w, z, 0], [w, z, 0], .035, k);
      for (let i = 0; i < 6; i += 2) { const a = -w + (i + .5) * d.b / 6; stang(F, 'metaal', [a, .3, 0], [a, .06, .45], .022, k); }
      bots([F.kaart(-w, -.05), F.kaart(w, -.05), F.kaart(w, .05), F.kaart(-w, .05)]);
    },
    afvalbak(d) {
      const F = stelselVan(d), B = bak(F, 'glad'), r = d.b / 2;
      if(d.naam==='gele afvalbak bij de ingang'){
        zuil(B,F,0,0,-.078,d.h-.19,r*.86,r,12,kl(d.kleur),{deksel:true});
        zuil(B,F,0,0,d.h-.19,d.h-.052,r,r*.79,12,kl(d.kleur),{deksel:true});
        zuil(B,F,0,0,d.h-.052,d.h,r*.79,r*.536,12,kl(d.kleur),{deksel:true});
        for(let i=0;i<2;i++){
          const a=i?1:-1;
          kist(B,F,-r*.49,r*.49,d.h-.32,d.h-.174,a*r-.032,a*r+.032,ijzer);
        }
        zuil(B,F,0,0,-.031,.109,r*.921,r*.893,12,ijzer);
        bots([F.kaart(-r,-r),F.kaart(r,-r),F.kaart(r,r),F.kaart(-r,r)]);return;
      }
      kist(B, F, -r, r, 0, d.h - .12, -r, r, kl(d.kleur)); kist(B, F, -r - .03, r + .03, d.h - .12, d.h, -r - .03, r + .03, kl(d.kleur));
      vlak(B, F, [[-r * .7, d.h - .32, r + .004], [r * .7, d.h - .32, r + .004], [r * .7, d.h - .2, r + .004], [-r * .7, d.h - .2, r + .004]], [0, 0, 1], kl('#16160f'));
      bots([F.kaart(-r, -r), F.kaart(r, -r), F.kaart(r, r), F.kaart(-r, r)]);
    },
    aframe(d) {
      const F = stelselVan(d), v = vakBord(d), w = d.b / 2, z0 = .08, z1 = d.h, o0 = .26, k = kl('#c9ccd0');
      prent(F, [[-w, z0, o0], [w, z0, o0], [w, z1, .02], [-w, z1, .02]], [0, o0 / z1, 1], v); prent(F, [[w, z0, -o0], [-w, z0, -o0], [-w, z1, -.02], [w, z1, -.02]], [0, o0 / z1, -1], v);
      for (const a of [-w, w]) for (const s of [1, -1]) stang(F, 'metaal', [a, 0, s * (o0 + .02)], [a, z1, s * .02], .035, k);
      bots([F.kaart(-w, -.25), F.kaart(w, -.25), F.kaart(w, .25), F.kaart(-w, .25)]);
    },
    // reclamebord rechtop op twee stalen voeten, aan beide kanten bedrukt
    stoepbord(d) {
      const F = stelselVan(d), v = vakBord(d), w = d.b / 2, z0 = d.z, z1 = d.z + d.h, k = kl('#b9bdc0');
      prent(F, [[-w, z0, .022], [w, z0, .022], [w, z1, .022], [-w, z1, .022]], [0, 0, 1], v); prent(F, [[w, z0, -.022], [-w, z0, -.022], [-w, z1, -.022], [w, z1, -.022]], [0, 0, -1], v);
      kist(bak(F, 'glad'), F, -w - .012, w + .012, z0 - .012, z1 + .012, -.018, .018, k);
      for (const a of [-w * .7, w * .7]) { stang(F, 'metaal', [a, .03, 0], [a, z0, 0], .045, kl('#2a2c2e')); stang(F, 'metaal', [a, .03, -.3], [a, .03, .3], .04, k); }
      bots([F.kaart(-w, -.28), F.kaart(w, -.28), F.kaart(w, .28), F.kaart(-w, .28)]);
    },
    leeuw(d) {
      const F = stelselVan(d), B = bak(F, 'beton'), k = kl('#99958a');
      kist(B, F, -.36, .36, 0, .14, -.42, .42, k, 1.6); kist(B, F, -.29, .29, .14, .46, -.34, .34, k, 1.6); kist(B, F, -.34, .34, .46, .55, -.4, .4, k, 1.6);
      bol(B, F, 0, .76, -.12, .25, k, 8); bol(B, F, 0, .92, .06, .2, k, 8, 1.25); bol(B, F, 0, 1.18, .12, .2, k, 9); bol(B, F, 0, 1.14, .08, .23, k, 7, .9); bol(B, F, 0, 1.12, .29, .09, k, 6);
      for (const a of [-.13, .13]) { kist(B, F, a - .06, a + .06, .55, .92, .14, .27, k, 1.6); kist(B, F, a - .07, a + .07, .55, .63, .24, .38, k, 1.6); bol(B, F, a * 1.1, 1.36, .1, .055, k, 5); }
      bots([F.kaart(-.36, -.42), F.kaart(.36, -.42), F.kaart(.36, .42), F.kaart(-.36, .42)]);
    },
    bollen(d) {
      for (const s of d.s) {
        const F = stelselVan({ ...d, s }), k = kl('#f1f0ea');
        kist(bak(F, 'glad'), F, -.035, .035, d.z + .06, d.z + .15, 0, d.uit, kl('#c9c8c2')); bol(bak(F, 'glad'), F, 0, d.z, d.uit, .095, k, 8);
      }
    },
    kast_straat(d) {
      const F = stelselVan(d), B = bak(F, 'glad'), w = d.b / 2, t = d.d / 2, k = kl(d.kleur);
      kist(B, F, -w, w, 0, .14, -t, t, kl('#55575a')); kist(B, F, -w + .03, w - .03, .14, d.h, -t + .03, t - .03, k); kist(B, F, -w, w, d.h, d.h + .07, -t, t, kl('#7c8183'));
      for (let i = 1; i < 4; i++) { const a = -w + i * d.b / 4; vlak(B, F, [[a - .008, .2, t - .026], [a + .008, .2, t - .026], [a + .008, d.h - .08, t - .026], [a - .008, d.h - .08, t - .026]], [0, 0, 1], kl('#3c4043')); }
      bots([F.kaart(-w, -t), F.kaart(w, -t), F.kaart(w, t), F.kaart(-w, t)]);
    },
    container(d) {
      const F = stelselVan(d), B = bak(F, 'glad'), w = d.b / 2, t = d.d / 2, k = kl(d.kleur);
      kist(B, F, -w, w, .06, d.h - .2, -t, t, k); zuil(B, F, 0, 0, d.h - .2, d.h, Math.min(w, t) * 1.36, Math.min(w, t) * .9, 4, k, { fase: Math.PI / 4, deksel: true });
      kist(B, F, -w + .06, w - .06, 0, .06, -t + .06, t - .06, kl('#44464a'));
      vlak(B, F, [[-.4, 1.25, t + .004], [.4, 1.25, t + .004], [.4, 1.55, t + .004], [-.4, 1.55, t + .004]], [0, 0, 1], kl('#2e3133'));
      bots([F.kaart(-w, -t), F.kaart(w, -t), F.kaart(w, t), F.kaart(-w, t)]);
    },
    // achthoekige muziektent: gemetselde voet, zwart ijzeren hek en stijlen, donker tentdak met witte geschulpte rand
    muziektent(d) {
      const F = stelsel(d.x, d.y, 1, 0, 0, -1, grond(d.x, d.y)), R = d.r, fase = (90 - (d.k || 0)) * Math.PI / 180 + Math.PI / 8;
      // zuil() telt de hoek tegen de klok in, gerekend van oost: a = oost, o = zuid
      const H = (i, r) => { const h = fase + i * Math.PI / 4; return [Math.cos(h) * r, -Math.sin(h) * r]; };
      const steen = bak(F, 'muur', true), beton = bak(F, 'beton', true), glad = bak(F, 'glad', true), baksteen = kl('#8a5a46'), zwart = kl('#17191b'), room = kl('#e9e5d8'), dak = kl('#2f3133');
      zuil(steen, F, 0, 0, 0, 1.14, R, R, 8, baksteen, { fase, s: 1.75 });
      zuil(beton, F, 0, 0, 1.14, 1.27, R + .12, R + .12, 8, kl('#a9a49a'), { fase, deksel: true, bodem: true, s: 1.6 });
      for (let i = 0; i < 8; i++) { const [a, o] = H(i, R); zuil(steen, F, a, o, 0, 1.12, .23, .23, 4, baksteen, { fase: fase + i * Math.PI / 4 + Math.PI / 4, deksel: true, s: 1.75 }); }
      for (let i = 0; i < 8; i++) {
        const [a0, o0] = H(i, R - .22), [a1, o1] = H(i + 1, R - .22), p = (t, z) => [a0 + (a1 - a0) * t, z, o0 + (o1 - o0) * t];
        zuil(glad, F, a0, o0, 1.27, 4.32, .075, .06, 8, zwart); zuil(glad, F, a0, o0, 1.27, 1.55, .12, .09, 8, zwart, { deksel: true });
        for (const z of [1.42, 2.3]) stang(F, 'metaal', p(0, z), p(1, z), .055, zwart, true);
        for (let j = 0; j < 8; j++) { const t = j / 8; stang(F, 'metaal', p(t, 1.44), p(Math.min(1, t + .25), 2.28), .022, zwart, true); stang(F, 'metaal', p(Math.min(1, t + .25), 1.44), p(t, 2.28), .022, zwart, true); }
        // schoor onder het dak
        stang(F, 'metaal', p(0, 3.7), p(.17, 4.25), .03, zwart, true); stang(F, 'metaal', p(1, 3.7), p(.83, 4.25), .03, zwart, true); stang(F, 'metaal', p(0, 4.2), p(1, 4.2), .06, zwart, true);
        const [b0, q0] = H(i, R + .38), [b1, q1] = H(i + 1, R + .38), r = (t, z) => [b0 + (b1 - b0) * t, z, q0 + (q1 - q0) * t];
        for (let j = 0; j < 9; j++) { const q = [r((j + .5) / 9, 4.14), r((j + .5) / 9, 4.14), r((j + 1) / 9, 4.3), r(j / 9, 4.3)], m = H(i + .5, 1); vlak(glad, F, q, [m[0], 0, m[1]], room); vlak(glad, F, [q[1], q[0], q[3], q[2]], [-m[0], 0, -m[1]], room); }
      }
      zuil(glad, F, 0, 0, 4.3, 4.46, R + .38, R + .38, 8, room, { fase, bodem: true });
      zuil(glad, F, 0, 0, 4.46, 5.1, R + .46, R * .52, 8, dak, { fase }); zuil(glad, F, 0, 0, 5.1, 5.85, R * .52, .12, 8, dak, { fase, deksel: true });
      bol(glad, F, 0, 5.98, 0, .14, dak, 8); zuil(glad, F, 0, 0, 6.05, 6.5, .03, .005, 6, dak);
      bots([0, 1, 2, 3, 4, 5, 6, 7].map(i => { const [a, o] = H(i, R); return F.kaart(a, o); }));
    }
  };

  const mislukt=[];
  let n = 0;
  for (const d of IT) {
    if (d.soort === 'weg') continue;
    try { DING[d.soort](d); } catch (e) { mislukt.push(d.naam || d.soort); console.error('winkels: ' + d.naam, e); }
    if (++n % 8 === 0) await K.adem();
  }

  // ---------- het doek tekenen en de opschriften neerzetten
  const zet=indeel(), TW=zet.w, TH=zet.h, doek = document.createElement('canvas'); doek.width = TW; doek.height = TH;
  const g = doek.getContext('2d');
  K.winkels={mislukt,breed:TW,hoog:TH,schaal:zet.schaal,borden:vakken.size,aantal:IT.length,
    buiten:[...vakken.values()].filter(v=>v.x+v.w>TW||v.y+v.h>TH).length};
  for (const v of vakken.values()) { g.save(); g.translate(v.x, v.y); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip(); v.teken(g, v.w, v.h); g.restore(); await K.adem(); }
  const tex = new THREE.CanvasTexture(doek); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .33 });
  for (const S of SCHRIFT.values()) {
    const U = new Float32Array(S.p.length / 3 * 2);
    for (let i = 0; i < U.length / 2; i++) { const u = S.u[i * 3], w = S.u[i * 3 + 1], v = S.u[i * 3 + 2]; U[i * 2] = (v.x + .5 + u * (v.w - 1)) / TW; U[i * 2 + 1] = 1 - (v.y + .5 + w * (v.h - 1)) / TH; } // w = 1 is de onderkant: onderrand van het vak
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S.p), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(S.n), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(S.i);
    const m = new THREE.Mesh(geo, mat); m.name = 'winkels_schrift'; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); K.zicht(m, S.ver ? (K.mobiel ? 280 : 450) : (K.mobiel ? 90 : 160));
  }
  // Het kleine doek heeft een eigen bewegende vorm, met dezelfde
  // letters- en beeldatlas als de winkelborden en zonder extra textuur.
  for(const [F,x,o,z,V] of vlaggenOpErf){
    const breed=K.mobiel?12:22,hoog=K.mobiel?3:6;
    const geo=new THREE.PlaneGeometry(1,1,breed,hoog);
    const uv=geo.attributes.uv,P=geo.attributes.position,N=geo.attributes.normal;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(V.x+.5+uv.getX(i)*(V.w-1))/TW,1-(V.y+.5+(1-uv.getY(i))*(V.h-1))/TH);
    }
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:tex,side:THREE.DoubleSide}));
    m.name='winkels_vlag';m.matrixAutoUpdate=false;m.receiveShadow=true;
    const [X,Y]=F.kaart(x,o);m.position.set(...F.P(x,z,o));
    // De wind staat op dezelfde hoek als bij de andere vlaggen.
    m.rotation.y=.55;m.updateMatrix();
    geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(1.09,-.774,0),1.89);
    const plaatsen=t=>{
      let p=0;
      for(let j=0;j<=hoog;j++){
        const v=j/hoog;
        let s=0,d=0;
        for(let i=0;i<=breed;i++){
          const u=i/breed,f=7.6*u-4.9*t+.31*v;
          const a=.1*Math.sin(t*.8)+(.14+.39*u)*Math.sin(f)+.098*u*Math.sin(2.31*f+v);
          const c=Math.cos(a),q=Math.sin(a);
          if(i){s+=2.285*c/breed;d+=2.285*q/breed;}
          P.setXYZ(p,s,-1.521*v-u*u*(.158+.047*Math.sin(1.48*f)),d);
          N.setXYZ(p++,-q,-.034*u,c);
        }
      }
      P.needsUpdate=N.needsUpdate=true;
    };
    plaatsen(0);scene.add(m);K.zicht(m,K.mobiel?125:211,X,Y);
    let t=0,vorig=0;
    K.opFrame.push((dt,S)=>{
      t+=dt;
      if(!m.visible||!S)return;
      const r=(S.x-X)**2+(S.y-Y)**2;
      if(r>45500||t-vorig<(r<3200&&!K.mobiel ? .013 : r<9200 ? .03 : .064))return;
      vorig=t;plaatsen(t);
    });
  }
  K.spoelBak(); await K.spoelt;
  if (BOTS.length) K.bots(new Int32Array(BOTS));

  // ---------- wat een andere module op deze plekken neerzet en op de foto's niet (meer) zo is, weghalen (zie VERZOEKEN.md)
  const WEG = IT.filter(d => d.soort === 'weg').map(d => ({ d, F: stelselVan({ gevel: d.gevel }), n: 0 }));
  if (WEG.length) for (const m of scene.children) {
    const hier = WEG.filter(w => m.isMesh && m.name.startsWith(w.d.mesh)); if (!hier.length || !m.geometry.index) continue;
    const P = m.geometry.attributes.position.array, I = m.geometry.index.array; let raak = false;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = (P[a] + P[b] + P[c]) / 3 + K.CX, z = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, y = K.CY - (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      for (const w of hier) {
        const F = w.F, s = (x - F.x) * F.r[0] + (y - F.y) * F.r[1], o = (x - F.x) * F.n[0] + (y - F.y) * F.n[1], h = z - F.g;
        if (s > w.d.s0 && s < w.d.s1 && o > w.d.uit0 && o < w.d.uit1 && h > w.d.z0 && h < w.d.z1) { I[t + 1] = I[t + 2] = I[t]; raak = true; w.n++; break; }
      }
    }
    if (raak) m.geometry.index.needsUpdate = true;
  }
  if (location.hash.includes('test')) console.log('winkels: ' + IT.length + ' dingen, doek ' + TW + 'x' + TH + ', weggehaald ' + WEG.map(w => w.n).join('+'));
} });
