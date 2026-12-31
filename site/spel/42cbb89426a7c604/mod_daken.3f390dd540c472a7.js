// DAKEN. Kleur van elk dakvlak = de echte luchtfoto (rechtgetrokken, zonder schaduw), patroon en relief (pannen, leien, bitumen, golfplaat ...) uit een eigen
// texture-array. Per kaartblok van 200 m is er een mesh en een fotoblad (dak_N.jpg, 10 cm per pixel). Volgorde: eerst de gemiddelde kleur per vlak, dan
// dak_klein.jpg (heel het dorp, 40 cm), daarna de scherpe bladen rond de speler; bladen ver weg worden weer vrijgegeven.
// Data: daken3d.json (vlakken) en daken.json (randen, schoorstenen, panelen, dakramen, dakkapellen) uit prep_daken.py.
'use strict';
{
  // ---------- detail: per laag [breedte m, hoogte m, pannen breed, pannen hoog, ruwheid, functie(x, y, ruis) -> [hoogte m, helderheid (1 = gemiddeld), ruwheid extra]]
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x), TP = Math.PI * 2;
  const hs = (i, j, z = 0) => { let h = Math.imul(i + 1, 374761393) + Math.imul(j + 1, 668265263) + Math.imul(z + 1, 974634777); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const md = (a, n) => ((a % n) + n) % n;
  // naadloze ruis: n vakken over de tegel
  const ruis = (u, v, n, m, z) => { const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), H = (p, q) => hs(md(p, n), md(q, m), z); return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b; };
  const pannen = (nb, nh, B, H, vorm, o = {}) => [nb * B, nh * H, nb, nh, o.ruw || .8, (x, y, U, V) => {
    const r = Math.floor(y / H), k = x / B + (o.verband && md(r, 2) ? .5 : 0), i = md(Math.floor(k), nb), fu = fr(k), fv = fr(y / H), t = hs(i, md(r, nh), 7), sch = (t - .5) * .004;
    const naad = 1 - sm(0, .035, Math.min(fu, 1 - fu) * (o.naad || 1)), onder = sm(1 - (o.lap || .1), 1, fv); // onder = strook vlak onder de rand van de pan erboven
    const h = vorm(fu) + (o.dik || .024) * (1 - fv) + sch - naad * .004 + (ruis(U, V, 64, 64, 3) - .5) * .0016;
    const k1 = 1 - .5 * onder - .34 * naad + (o.kuil || 0) * (vorm(fu) / (o.top || .03) - .5) + (ruis(U, V, 40, 40, 4) - .5) * .16 + (ruis(U, V, 110, 110, 5) - .5) * .14 + .1 * (1 - sm(0, .06, fv)); return [h, k1, 0]; }];
  const LAGEN = {
    glad: [1, 1, 1, 1, .6, () => [0, 1, 0]],
    ovh: pannen(8, 5, .205, .335, u => .036 * Math.pow(.5 + .5 * Math.cos(TP * (u - .24)), 1.5), { ruw: .88, kuil: .34, top: .036 }),
    sneldek: pannen(5, 5, .3, .34, u => .028 * Math.pow(.5 + .5 * Math.cos(TP * 2 * (u - .13)), 1.2), { ruw: .93, kuil: .3, top: .028 }),
    vlak: pannen(6, 6, .25, .34, u => .003 * Math.cos(TP * u), { ruw: .72, verband: 1, dik: .02, lap: .07, naad: 1.3 }),
    leien: pannen(8, 10, .2, .16, () => 0, { ruw: .5, verband: 1, dik: .007, lap: .08 }),
    bitumen: [3, 3, 3, 3, .92, (x, y, U, V) => { const n = Math.min(fr(x), 1 - fr(x)), s = 1 - sm(.004, .02, n), o = sm(.0, .012, fr(x) - .08) ; return [.004 * (1 - o) + (ruis(U, V, 180, 180, 1) - .5) * .003 + (ruis(U, V, 9, 9, 6) - .5) * .012, 1 - .28 * s + (ruis(U, V, 150, 150, 2) - .5) * .34 + (ruis(U, V, 12, 12, 9) - .5) * .16, 0]; }],
    golf: [1.239, 2.4, 7, 1, .85, (x, y, U, V) => { const w = .5 + .5 * Math.cos(TP * x / .177), f = V, s = sm(.985, 1, f); return [.025 * w + .006 * (1 - f), .82 + .3 * w - .4 * s + (ruis(U, V, 40, 70, 4) - .5) * .2 + (ruis(U, V, 14, 5, 5) - .5) * .16, 0]; }],
    grind: [1.2, 1.2, 1, 1, .95, (x, y, U, V) => { const n = 34, a = U * n, b = V * n, i = Math.floor(a), j = Math.floor(b); let d = 9, t = 0; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const A = md(i + p, n), B = md(j + q, n), dx = i + p + .15 + .7 * hs(A, B, 1) - a, dy = j + q + .15 + .7 * hs(A, B, 2) - b, e = dx * dx + dy * dy; if (e < d) { d = e; t = hs(A, B, 3); } } const h = Math.sqrt(Math.max(0, .42 - d)); return [h * .02, .5 + .55 * h + .5 * t, 0]; }],
    staal: [1, 1, 4, 1, .5, x => { const f = fr(x / .25), h = sm(.05, .17, f) - sm(.55, .67, f); return [.035 * h, .8 + .28 * h, 0]; }],
    riet: [1, 1, 1, 1, .97, (x, y, U, V) => { const a = ruis(U, V, 90, 7, 1), b = ruis(U, V, 46, 4, 2); return [.02 * a + .012 * b, .62 + .5 * a + .26 * b, 0]; }],
    // panelen: 1 herhaling = 1 paneel; helderheid = hoeveelheid lijn (0 = cel, 2 = lijn)
    paneel: [1, 1, 1, 1, .16, (x, y) => { const r = Math.min(x, 1 - x) * 1, q = Math.min(y, 1 - y) * 1.65, cx = fr(x * 6), cy = fr(y * 10), l = .5 - .5 * sm(.008, .03, Math.min(cx, 1 - cx, cy, 1 - cy)), b = 1 - sm(.002, .008, Math.min(Math.abs(fr(cx * 3) - .5)) * .055); const f = Math.min(r, q) < .022 ? 2 : Math.max(l * .8, b * .22); return [f > 1.5 ? .004 : 0, f, f > 1.5 ? .25 : 0]; }],
    zwartpaneel: [1, 1, 1, 1, .14, (x, y) => { const r = Math.min(x, 1 - x), q = Math.min(y, 1 - y) * 1.65, cx = fr(x * 6), cy = fr(y * 10), l = 1 - sm(.006, .02, Math.min(cx, 1 - cx, cy, 1 - cy)); const f = Math.min(r, q) < .018 ? .34 : l * .1; return [f > .3 ? .004 : 0, f, f > .3 ? .25 : 0]; }],
    poly: [.98, 2, 1, 1, .25, (x, y) => { const n = Math.min(x, .98 - x), p = 1 - sm(.022, .03, n), r = fr(x / .032); return [p * .015, 1 - .16 * p + (r < .16 ? -.1 : 0), p * .3]; }],
    steen: [.88, 1, 4, 16, .92, (x, y, U, V) => { const r = Math.floor(y / .0625), k = x / .22 + (md(r, 2) ? .5 : 0), i = md(Math.floor(k), 4), fu = fr(k), fv = fr(y / .0625), v = Math.max(1 - sm(.0, .05, Math.min(fu, 1 - fu)), 1 - sm(.0, .16, Math.min(fv, 1 - fv))), t = hs(i, md(r, 16), 3); return [-.006 * v + .002 * t, v > .5 ? 1.12 : .8 + .36 * t + (ruis(U, V, 90, 90, 2) - .5) * .2, 0]; }],
    vorst: [1, .4, 1, 1, .8, (x, y, U, V) => { const f = V; return [.016 * (1 - sm(0, .16, f)), 1 - .45 * sm(.93, 1, f) + (ruis(U, V, 30, 12, 4) - .5) * .2, 0]; }],
    // glas van dakramen (spiegelt), mat kunststof van lichtkoepels, beton van schoorsteenplaten
    ruitglas: [1, 1, 1, 1, .05, () => [0, 1, 0]],
    matglas: [1, 1, 1, 1, .28, () => [0, 1, 0]],
    beton: [1, 1, 1, 1, .95, (x, y, U, V) => [(ruis(U, V, 60, 60, 1) - .5) * .003, 1 + (ruis(U, V, 40, 40, 2) - .5) * .25 + (ruis(U, V, 7, 7, 3) - .5) * .3, 0]],
  };
  // Lagen zonder losse stukken: geen toevallige helderheid per 'pan', want een vak is daar 1 x 1 m en dat gaf blokken met harde naden op goten, dakranden en platte daken.
  // Daarvoor in de plaats zachte vuilstrepen uit de ruis van laag 'beton': [herhaling in m langs u, langs v, sterkte]. Sterkte 0 = egaal (glas); wat hier niet staat, heeft wel losse pannen of platen.
  const VUIL = { glad: [2.6, 14, 1.5], golf: [2.6, 14, .9], staal: [2.6, 14, .6], riet: [3, 9, .6], bitumen: [9, 9, .8], grind: [9, 9, .6], beton: [3, 3, .5], ruitglas: [1, 1, 0], matglas: [1, 1, 0] };
  const DIK = .08; // meter hoogte bij de grootste waarde in het vierde kanaal
  const DAKDETAIL = N => { // alleen rekenen, geen three.js: draait in een werker (WERKER.uit laadt dit bestand daar)
    const namen = Object.keys(LAGEN);
    const n = namen.length, D = new Uint8Array(N * N * 4 * n), H = new Float32Array(N * N), klem = v => v < 0 ? 0 : v > 255 ? 255 : v;
    namen.forEach((naam, l) => {
      const [w, h, , , ruw, f] = LAGEN[naam], o = l * N * N * 4, K = new Float32Array(N * N), R = new Float32Array(N * N); let som = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const U = (i + .5) / N, V = (j + .5) / N, r = f(U * w, V * h, U, V), q = j * N + i; H[q] = r[0]; K[q] = r[1]; R[q] = r[2]; som += r[1]; }
      let lo = 1e9; for (let q = 0; q < N * N; q++) lo = Math.min(lo, H[q]); const g = /paneel/.test(naam) ? 1 : N * N / som, dx = 2 * w / N, dy = 2 * h / N;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, a = (H[j * N + (i + N - 1) % N] - H[j * N + (i + 1) % N]) / dx, b = (H[((j + N - 1) % N) * N + i] - H[((j + 1) % N) * N + i]) / dy, m = Math.hypot(a, b, 1), p = o + q * 4; D[p] = klem((a / m * .5 + .5) * 255); D[p + 1] = klem((b / m * .5 + .5) * 255); D[p + 2] = klem(K[q] * g * 127.5); D[p + 3] = klem((H[q] - lo) / DIK * 255); }
    });
    return D;
  };
  self.DAKDETAIL = DAKDETAIL;
  const HIER = typeof MODS !== 'undefined', FIJN = HIER && matchMedia('(pointer:coarse)').matches ? 256 : 512; // in de werker bestaat MODS niet
  const ALVAST = HIER && self.WERKER ? WERKER.uit(document.currentScript?.src || 'mod_daken.js', 'DAKDETAIL', FIJN).catch(e => (console.warn('dakdetail', e), null)) : null;
  async function detailTextuur(THREE, namen, N) {
    const n = namen.length, D = N === FIJN && await ALVAST || DAKDETAIL(N);
    const t = new THREE.DataArrayTexture(D, N, N, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return t;
  }

  if (HIER) MODS.push({ naam: 'daken', data: ['daken3d.json', 'daken.json'], async bouw(K, [D3, D0]) {
    const { THREE, scene, mobiel, adem, zicht, CX, CY } = K, KOP = D3[0], NAMEN = Object.keys(LAGEN), LG = KOP.lagen.map(n => NAMEN.indexOf(n)), TEST = /test/.test(location.hash);
    const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
    const DETAIL = await detailTextuur(THREE, NAMEN, mobiel ? 256 : 512); await adem();
    const wit = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); wit.needsUpdate = true;
    const gem = { detailD: { value: DETAIL }, celD: { value: NAMEN.map(n => new THREE.Vector4(LAGEN[n][2], LAGEN[n][3], LAGEN[n][0], LAGEN[n][1])) }, ruwD: { value: NAMEN.map(n => LAGEN[n][4]) }, vuilD: { value: NAMEN.map(n => new THREE.Vector3(...VUIL[n] || [1, 1, -1])) } };
    // ---------- een materiaal per blok (zelfde programma, eigen foto)
    const maakMat = () => {
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85, metalness: 0 }); m.userData.U = { fotoD: { value: wit }, plekD: { value: new THREE.Vector4(0, 0, 0, 0) }, heeftD: { value: 0 }, ...gem };
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, m.userData.U);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 duv;attribute vec2 fuv;attribute vec4 klS;attribute vec3 raak;varying float vNoord;varying vec2 vD;varying vec2 vF;varying vec3 vKl;varying vec3 vR;flat varying float vL;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=duv;vF=fuv;vKl=klS.rgb*klS.rgb;vL=floor(klS.a*255.+.5);vR=normalMatrix*raak;vNoord=-normal.z;'); // hoeveel het dakvlak naar het noorden kijkt
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vNoord;varying vec2 vD;varying vec2 vF;varying vec3 vKl;varying vec3 vR;flat varying float vL;uniform sampler2D fotoD;uniform highp sampler2DArray detailD;uniform vec4 plekD;uniform float heeftD;uniform vec4 celD[${NAMEN.length}];uniform float ruwD[${NAMEN.length}];uniform vec3 vuilD[${NAMEN.length}];vec4 dT;float zonD=1.;float dichtD=1.;
float hashD(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`)
          .replace('#include <map_fragment>', `
{ int l=int(vL)%32;vec3 k=vKl;vec2 dp=vD,gx=dFdx(vD),gy=dFdy(vD);float ver=length(vViewPosition);
${mobiel ? '' : `  // dichtbij: de golven en randen van de pannen steken echt uit (stap voor stap langs de kijkrichting), en ze werpen zelf schaduw
  if(ver<34.&&((l>0&&l<11)||l==13||l==14)&&dot(vNormal,vViewPosition)>0.){ vec3 N=normalize(vNormal);vec3 T=normalize(vR-N*dot(vR,N)),B=cross(N,T),V=normalize(vViewPosition);vec3 v=vec3(dot(V,T),dot(V,B),max(dot(V,N),.12));
    float sterk=(1.-smoothstep(20.,34.,ver))*smoothstep(.06,.26,dot(V,N)),D=${DIK}*.62;vec2 st=-v.xy/v.z*D/celD[l].zw*sterk/12.;float h=1.,z=0.,hv=1.,zv=0.;
    for(int i=0;i<12;i++){z=textureGrad(detailD,vec3(dp,float(l)),gx,gy).a/.62;if(z>=h)break;hv=h;zv=z;h-=1./12.;dp+=st;}
    if(z>=h){float a=(hv-zv)/max((hv-zv)+(z-h),1e-4);dp-=st*(1.-a);h=mix(hv,h,a);}
    vec3 Z=(viewMatrix*vec4(luZonR,0.)).xyz;vec3 zt=vec3(dot(Z,T),dot(Z,B),dot(Z,N));
    if(zt.z>.02){vec2 sz=zt.xy/max(zt.z,.12)*D/celD[l].zw/6.;float zh=h,o=0.;for(int i=1;i<=6;i++){float q=textureGrad(detailD,vec3(dp+sz*float(i)*(1.-h),float(l)),gx,gy).a/.62;o=max(o,(q-(h+(1.-h)*float(i)/6.)-.04)*(1.-float(i)/9.));}zonD=mix(1.,1.-clamp(o*9.,0.,.85),sterk);}
  }`}
  dT=textureGrad(detailD,vec3(dp,float(l)),gx,gy);
  if(vF.x>=0.){ if(heeftD>0.){vec3 f=texture2D(fotoD,plekD.xy+vF*plekD.zw,mix(1.1,0.,smoothstep(12.,45.,ver))).rgb;k=mix(k,f,heeftD);} }
  if(l==${NAMEN.indexOf('paneel')}||l==${NAMEN.indexOf('zwartpaneel')}){ k=mix(k*(.9+.2*hashD(floor(vD))),vec3(.36,.38,.4),clamp(dT.b*1.02,0.,1.)*(l==${NAMEN.indexOf('paneel')}?.7:.25)); }
  else if(vuilD[l].z>=0.){ // effen lagen: zachte vuilstrepen; verder weg een grover niveau, dan vlakken ze vanzelf uit
    vec2 m=celD[l].zw/vuilD[l].xy,q=vD*m;float lod=max(${Math.log2(mobiel ? 256 : 512) - 4}.,log2(max(length(gx*m),length(gy*m))*${mobiel ? 256 : 512}.+1e-6));
    k*=1.+1.3*vuilD[l].z*(textureLod(detailD,vec3(q,${NAMEN.indexOf('beton')}.),lod).b+textureLod(detailD,vec3(q*.23+.37,${NAMEN.indexOf('beton')}.),lod).b-1.);k*=dT.b*2.; }
  else { vec2 c=dp*celD[l].xy;float w=max(length(dFdx(c)),length(dFdy(c)));float r=hashD(floor(c+(l==3||l==4?vec2(.5*mod(floor(c.y),2.),0.):vec2(0.))));
    k*=mix(1.,.86+.28*r,1.-smoothstep(.25,.9,w));k*=dT.b*2.; }
  if(vF.x>=0.&&(l==1||l==2||l==3||l==4||l==6)){ // mos in plukken op de schaduwkant van pannen, leien en golfplaat
    float nk=smoothstep(.12,.6,vNoord); if(nk>0.){ vec2 me=dp*celD[l].zw; float m1=textureGrad(detailD,vec3(me*.17,${NAMEN.indexOf('beton')}.),gx*celD[l].zw*.17,gy*celD[l].zw*.17).b,m2=textureGrad(detailD,vec3(me*.83+.31,${NAMEN.indexOf('beton')}.),gx*celD[l].zw*.83,gy*celD[l].zw*.83).b;
      k=mix(k,vec3(.07,.082,.034)*(.6+m2),nk*smoothstep(.485,.575,m1*.6+m2*.4)*.6); } }
  diffuseColor.rgb=k; }`)
          .replace('#include <roughnessmap_fragment>', `int lR=int(vL)%32;float roughnessFactor=clamp(ruwD[lR]+(lR==${NAMEN.indexOf('paneel')}||lR==${NAMEN.indexOf('zwartpaneel')}?dT.b*.25:(.5-dT.b)*.12),.05,1.);` /* dT.a is de hoogte van de pan, niet de ruwheid */).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=0.;')
          .replace('#include <normal_fragment_maps>', `{vec3 T=normalize(vR-normal*dot(vR,normal)),B=cross(normal,T)*faceDirection;vec2 q=dT.rg*2.-1.;normal=normalize(T*q.x+B*q.y+normal*sqrt(max(.05,1.-dot(q,q))));}`).replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse*=zonD;reflectedLight.directSpecular*=zonD;')
          .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nif(int(vL)%32==${NAMEN.indexOf('ruitglas')})material.specularColor=vec3(.2); // ruiten in het dak en de kapellen spiegelen de lucht, net als de gevelramen`);
      }; m.customProgramCacheKey = () => 'daken8'; return m;
    };
    // ---------- geometrie verzamelen: positie, normaal, raaklijn, detail-uv, foto-uv, kleur + laag
    class Bouw {
      // De maat in meters blijft in dubbele precisie tot na de projectie.
      static herhalingen(laag) {
        const [breed, hoog] = LAGEN[NAMEN[laag]];
        return [1 / breed, 1 / hoog];
      }
      // Schrijf direct in het formaat van de videokaart. Een blok groeit alleen
      // wanneer er niet genoeg ruimte is voor de volgende rij punten.
      constructor(aantal = 0, indices = 0) {
        this.nr = this.ni = this.cap = 0;
        this.p = this.n = this.r = this.d = this.f = this.k = null;
        this.i = new Uint32Array(indices);
        if (aantal) this.groei(aantal);
      }
      groei(cap) {
        const ruimer = (Type, perPunt, oud) => {
          const a = new Type(perPunt * cap);
          if (oud) a.set(oud);
          return a;
        };
        this.p = ruimer(Float32Array, 3, this.p);
        this.n = ruimer(Int8Array, 3, this.n);
        this.r = ruimer(Int8Array, 3, this.r);
        this.d = ruimer(Float32Array, 2, this.d);
        this.f = ruimer(Float32Array, 2, this.f);
        this.k = ruimer(Uint8Array, 4, this.k);
        this.cap = cap;
      }
      punt(x, y, z, N, R, du, dv, fu, fv, k, l) {
        const j = this.nr++;
        if (j === this.cap) this.groei(j ? j * 2 : 128);
        const a = j * 3, b = j * 2, c = j * 4;
        this.p[a] = x - CX; this.p[a+1] = z; this.p[a+2] = CY - y;
        this.n[a] = N[0] * 127; this.n[a+1] = N[2] * 127; this.n[a+2] = -N[1] * 127;
        this.r[a] = R[0] * 127; this.r[a+1] = R[2] * 127; this.r[a+2] = -R[1] * 127;
        this.d[b] = du; this.d[b+1] = dv; this.f[b] = fu; this.f[b+1] = fv;
        this.k[c] = k[0]; this.k[c+1] = k[1]; this.k[c+2] = k[2]; this.k[c+3] = l;
      }
      groeiIndex() {
        const i = new Uint32Array(Math.max(192, this.i.length * 2));
        i.set(this.i); this.i = i;
      }
      drie(a,b,c) {
        const j = this.ni;
        if (j + 3 > this.i.length) this.groeiIndex();
        this.i[j] = a; this.i[j+1] = b; this.i[j+2] = c;
        this.ni += 3;
      }
      zes(a,b,c,d,e,f) {
        const j = this.ni;
        if (j + 6 > this.i.length) this.groeiIndex();
        const i = this.i;
        i[j]=a; i[j+1]=b; i[j+2]=c; i[j+3]=d; i[j+4]=e; i[j+5]=f;
        this.ni += 6;
      }
      // vlakje a,b,c,d (kaartpunten [x,y,z], tegen de klok in van buiten gezien); R = richting a->b; maat in meters
      vier(a, b, c, d, k, laag, s = 1, u0 = 0, v0 = 0) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2], L = Math.hypot(ux, uy, uz) || 1, H = Math.hypot(wx, wy, wz) || 1; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const m = Math.hypot(nx, ny, nz) || 1; const N = [nx / m, ny / m, nz / m], R = [ux / L, uy / L, uz / L], q = LAGEN[NAMEN[laag]], w = q[0] / s, h = q[1] / s, i = this.nr;
        const u = u0 / w, v = v0 / h, U = (u0 + L) / w, V = (v0 + H) / h;
        this.punt(a[0], a[1], a[2], N, R, u, v, -1, -1, k, laag);
        this.punt(b[0], b[1], b[2], N, R, U, v, -1, -1, k, laag);
        this.punt(c[0], c[1], c[2], N, R, U, V, -1, -1, k, laag);
        this.punt(d[0], d[1], d[2], N, R, u, V, -1, -1, k, laag);
        this.zes(i, i + 1, i + 2, i, i + 2, i + 3);
      }
      mesh(m) {
        const g = new THREE.BufferGeometry();
        // Geef overmaat vrij. Bij de ingelezen 3D-daken zijn de lengtes vooraf bekend.
        const bewaar = (naam, a, n, schaal = false) => {
          const einde = n * this.nr;
          g.setAttribute(naam, new THREE.BufferAttribute(a.length === einde ? a : a.slice(0, einde), n, schaal));
        };
        bewaar('position', this.p, 3); bewaar('normal', this.n, 3, true); bewaar('raak', this.r, 3, true);
        bewaar('duv', this.d, 2); bewaar('fuv', this.f, 2); bewaar('klS', this.k, 4, true);
        const index = this.nr <= 65535 ? new Uint16Array(this.i.subarray(0, this.ni)) :
          this.ni === this.i.length ? this.i : this.i.slice(0, this.ni);
        g.setIndex(new THREE.BufferAttribute(index, 1));
        const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.name = 'dak'; q.updateMatrix(); q.matrixAutoUpdate = false; scene.add(q); return q;
      }
    }
    // ---------- pannenrand (alleen op de computer): onderaan een pannendak steken de pannen golvend over de goot, met een kopje dat een schaduwlijn geeft.
    // Hier worden alleen de onderranden onthouden; de driehoeken komen pas als je dichtbij bent (zie verderop).
    const RAND = new Map(), PANRAND = [NAMEN.indexOf('ovh'), NAMEN.indexOf('sneldek'), NAMEN.indexOf('vlak')], RANDVAK = 40;
    const randZoek = (pt, T, it0, nt, N, nr, l, k) => { // pt = [x, y, z, du, dv, fu, fv] per hoek van een dakvlak
      if (N[2] < .35 || N[2] > .96) return; const tel = new Map(); let zmin = 9e9; for (const p of pt) zmin = Math.min(zmin, p[2]);
      for (let t = it0; t < it0 + nt * 3; t += 3) for (let e = 0; e < 3; e++) { const a = T[t + e], c = T[t + (e + 1) % 3], s = a < c ? a * 4096 + c : c * 4096 + a; tel.set(s, (tel.get(s) || 0) + 1); }
      let mx = 0, my = 0; for (const p of pt) { mx += p[0] / pt.length; my += p[1] / pt.length; }
      for (const [s, n] of tel) { if (n !== 1) continue; let A = pt[Math.floor(s / 4096)], B = pt[s % 4096]; if (!A || !B || Math.abs(A[2] - B[2]) > .04 || A[2] > zmin + .08) continue; const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .5) continue;
        if (B[3] < A[3]) { const q = A; A = B; B = q; } let ux = -(B[1] - A[1]) / L, uy = (B[0] - A[0]) / L; if (ux * (mx - A[0]) + uy * (my - A[1]) > 0) { ux = -ux; uy = -uy; } // naar buiten
        const key = Math.floor(A[0] / RANDVAK) + ',' + Math.floor(A[1] / RANDVAK); let lijst = RAND.get(key); if (!lijst) RAND.set(key, lijst = []); lijst.push({ A, B, ux, uy, N, nr, l, k }); }
    };
    // ---------- dakvlakken
    const BL = [];
    for (let n = 0; n < KOP.blokken.length; n++) {
      const o = KOP.blokken[n], [V, Pd, Td] = D3[n + 1], v = new Int32Array(b64(V.d)), P = new Uint16Array(b64(Pd.d)), T = new Uint16Array(b64(Td.d)), b = new Bouw(P.length / 3, T.length); let ip = 0, it = 0;
      for (let q = 0; q < v.length; q += V.b) {
        const np = v[q], nt = v[q + 1], N = [v[q + 2] / 1e4, v[q + 3] / 1e4, v[q + 4] / 1e4], rx = v[q + 5] / 1e4, ry = v[q + 6] / 1e4, ox = v[q + 7] / 1e4, oy = v[q + 8] / 1e4, c = v[q + 9] / 1e4, U0 = v[q + 10] / 1e3, V1 = v[q + 11] / 1e3, ua = v[q + 12] / 1e3, va = v[q + 13] / 1e3, ax = v[q + 14], ay = v[q + 15], s = v[q + 16] / 1e3, l = LG[v[q + 17]], kl = [v[q + 18], v[q + 19], v[q + 20]], [mw0, mh0] = LAGEN[NAMEN[l]], mw = V.b > 21 && v[q + 21] ? mw0 * v[q + 21] / 1e4 : mw0, mh = V.b > 21 && v[q + 22] ? mh0 * v[q + 22] / 1e4 : mh0, i0 = b.nr, op = VUIL[NAMEN[l]] ? Math.floor(hs(ax, ay, n) * 61) : 0;
        if(V.vervangen && V.vervangen.has(q)){ip+=3*np;it+=3*nt;continue;}
        const pt = !mobiel && PANRAND.includes(l) ? [] : null;
        for (let i = 0; i < np; i++, ip += 3) { const x = o.x + P[ip] * o.f, y = o.y + P[ip + 1] * o.f, z = P[ip + 2] / 500 - 6, u = x * rx + y * ry, w = (x * ox + y * oy) / c, du = (u - ua) / mw + op, dv = (w - va) / mh, fu = V.straatkleur?.has(q) ? -1 : (ax + (u - U0) / s) / o.w, fv = (ay + (V1 - w) / s) / o.h; b.punt(x, y, z, N, [rx, ry, 0], du, dv, fu, fv, kl, l); if (pt) pt.push([x, y, z, du, dv, fu, fv]); }
        if (pt) randZoek(pt, T, it, nt, N, n, l, kl);
        for (let i = 0; i < nt * 3; i++, it++) b.i[b.ni++] = i0 + T[it];
      }
      const m = maakMat(), mesh = b.mesh(m); mesh.geometry.computeBoundingBox(); const bb = mesh.geometry.boundingBox;
      BL.push({ o, m, x0: bb.min.x + CX, x1: bb.max.x + CX, y0: CY - bb.max.z, y1: CY - bb.min.z, staat: 0 }); await adem();
    }
    // ---------- foto's: eerst het kleine blad, dan scherp rond de speler
    const plaatje = async (naam, f = 1, w, h) => { const r = await fetch(naam); if (!r.ok) throw new Error(naam + ' ' + r.status); return createImageBitmap(await r.blob(), f < 1 ? { resizeWidth: Math.round(w * f), resizeHeight: Math.round(h * f), resizeQuality: 'high' } : undefined); };
    const textuur = b => { const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = mobiel ? 4 : 8; t.needsUpdate = true; return t; };
    let klein = null;
    const naarKlein = b => { const U = b.m.userData.U, k = b.o.klein; if (!klein) { U.heeftD.value = 0; return; } U.fotoD.value = klein; U.plekD.value.set(k[0] / KOP.breed, k[1] / KOP.hoog, k[2] / KOP.breed, k[3] / KOP.hoog); U.heeftD.value = 1; };
    const scherp = async (b, f) => { b.staat = 1; try { const t = textuur(await plaatje(b.o.foto, f, b.o.w, b.o.h)); const U = b.m.userData.U; if (b.t) b.t.dispose(); b.t = t; U.fotoD.value = t; U.plekD.value.set(0, 0, 1, 1); U.heeftD.value = 1; b.staat = 2; } catch (e) { b.staat = 0; } };
    const laatLos = b => { naarKlein(b); if (b.t) { b.t.image.close && b.t.image.close(); b.t.dispose(); b.t = null; } b.staat = 0; };
    const eerste = plaatje('dak_klein.jpg').then(p => { klein = textuur(p); for (const b of BL) if (!b.t) naarKlein(b); }).catch(e => console.error('dakfoto', e));
    const R_ = mobiel ? 130 : 9000, MAX = mobiel ? 5 : 999; /* computer: alle dakfoto's blijven staan (samen ruim onder 1 GB) */ let klok = 0, bezig = false; const afstand = (b, x, y) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
    const kies = async S => { if (bezig || !S) return; const l = BL.map(b => [afstand(b, S.x, S.y), b]).sort((p, q) => p[0] - q[0]); l.forEach(([d, b], i) => { if (b.staat === 2 && (d > R_ * 1.35 || i >= MAX + 1)) laatLos(b); }); const w = l.slice(0, MAX).find(([d, b]) => d < R_ && !b.staat); if (w) { bezig = true; await scherp(w[1], 1); bezig = false; } };
    // Haal de dakfoto's binnen die het gekozen profiel bij de start gebruikt.
    // Laat de rest van het dorp tegelijk opbouwen.
    if (!TEST && K.starttaken) {
      const rij = BL.map(b => [afstand(b, K.S.x, K.S.y), b])
        .filter(([d]) => d < R_).sort((a,b) => a[0]-b[0]).slice(0,MAX);
      const haal = async () => {
        while (rij.length) await scherp(rij.shift()[1], 1);
      };
      K.starttaken.push(eerste, ...Array.from({ length: mobiel ? 2 : 3 }, haal));
    }
    if (TEST) { await eerste; for (const b of BL) if (!b.o.ver) await scherp(b, mobiel ? .4 : .55); } else K.opFrame.push((dt, S) => { klok -= dt; if (klok < 0) { klok = mobiel ? .25 : .03; kies(S); } });
    // ---------- pannenrand bouwen rond de wandelaar (per vak van 40 m en per fotoblok een mesh, met het materiaal van dat blok: zelfde fotokleur als het dak)
    const randBouw = key => { const per = new Map(), uit = [];
      for (const { A, B, ux, uy, N, nr, l, k } of RAND.get(key) || []) {
        if (!per.has(nr)) per.set(nr, new Bouw()); const b = per.get(nr), nb = LAGEN[NAMEN[l]][2], golf = l === PANRAND[2] ? f => .003 * Math.cos(TP * f) : l === PANRAND[1] ? f => .028 * Math.pow(.5 + .5 * Math.cos(TP * 2 * (f - .13)), 1.2) : f => .036 * Math.pow(.5 + .5 * Math.cos(TP * (f - .24)), 1.5);
        const t0 = A[3] * nb, t1 = B[3] * nb; if (!(t1 - t0 > 1) || t1 - t0 > 200) continue; const tn = Math.min(2, Math.sqrt(1 - N[2] * N[2]) / N[2]), rl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, R = [(B[0] - A[0]) / rl, (B[1] - A[1]) / rl, 0], voor = [ux * .55, uy * .55, -.83]; // de kopse kant kijkt iets omlaag: zo krijgt hij de donkere lijn van een echte pannenrand
        const T_ = [t0]; for (let t = Math.floor(t0); t < t1; t++) for (const f of [0, .24, .5, .74]) if (t + f > t0 + .05 && t + f < t1 - .05) T_.push(t + f); T_.push(t1);
        const vlakje = (i, j, v, w, pa, pb, pc, n) => { const e = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], f = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]]; if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] > 0) b.zes(i, v, w, i, w, j); else b.zes(i, w, v, i, j, w); }; // i-j aan het vorige punt, v-w aan dit punt; altijd met de goede kant naar n
        let vorig = null;
        for (const t of T_) { const a = (t - t0) / (t1 - t0), m = i => A[i] + (B[i] - A[i]) * a, x = m(0), y = m(1), z = m(2), h = golf(t - Math.floor(t)), du = m(3), dv = m(4), fu = m(5), fv = m(6);
          const p = [[x - ux * .12, y - uy * .12, z + .12 * tn + .006 + h * .3], [x + ux * .06, y + uy * .06, z + .042 + h * 1.15], [x + ux * .052, y + uy * .052, z + .006 + h * .35]], i0 = b.nr;
          b.punt(p[0][0], p[0][1], p[0][2], N, R, du, dv, fu, fv, k, l); b.punt(p[1][0], p[1][1], p[1][2], N, R, du, dv, fu, fv, k, l); b.punt(p[1][0], p[1][1], p[1][2], voor, R, du, dv, fu, fv, k, l); b.punt(p[2][0], p[2][1], p[2][2], voor, R, du, dv, fu, fv, k, l);
          if (vorig) { vlakje(vorig.i, vorig.i + 1, i0, i0 + 1, vorig.p[0], p[0], p[1], N); vlakje(vorig.i + 2, vorig.i + 3, i0 + 2, i0 + 3, vorig.p[1], p[1], p[2], voor); }
          vorig = { i: i0, p }; }
      }
      for (const [nr, b] of per) { if (!b.nr) continue; const m = b.mesh(BL[nr].m); m.castShadow = false; m.name = 'pannenrand'; uit.push(m); }
      return uit;
    };
    if (!mobiel) { const staan = new Map(), ZICHT = 55; let lx = 1e9, ly = 1e9, rij = [];
      K.opFrame.push((dt, S) => {
        if (Math.hypot(S.x - lx, S.y - ly) > 6) { const sprong = Math.hypot(S.x - lx, S.y - ly) > 40; lx = S.x; ly = S.y; const afs = key => { const [i, j] = key.split(',').map(Number); return Math.hypot(Math.max(i * RANDVAK - lx, 0, lx - (i + 1) * RANDVAK), Math.max(j * RANDVAK - ly, 0, ly - (j + 1) * RANDVAK)); };
          for (const [key, l] of staan) if (afs(key) > ZICHT + 25) { for (const m of l) { scene.remove(m); m.geometry.dispose(); } staan.delete(key); }
          rij = [...RAND.keys()].filter(key => !staan.has(key) && afs(key) < ZICHT).sort((a, b) => afs(a) - afs(b));
          if (sprong) for (const key of rij.splice(0)) staan.set(key, randBouw(key)); }
        if (rij.length) { const key = rij.shift(); if (!staan.has(key)) staan.set(key, randBouw(key)); }
      }); }
    // ---------- goten, windveren, daktrim, vorsten, lood, kilgoten. Grotere vakken voor wat ver zichtbaar is.
    const D = {}; for (const d of D0) if (d.d) { const a = new Int32Array(b64(d.d)); D[d.naam] = { a, b: d.b }; }
    const breedRand = mobiel ? 100 : 180, fijnRand = mobiel ? 50 : 84, gootRand = mobiel ? 100 : 160;
    const matR = maakMat(), blok = (x, y, m = 100, fijn = 0) => { m = fijn ? fijnRand : breedRand; const k = Math.floor(x / m) + ',' + Math.floor(y / m) + ',' + fijn; let b = RB.get(k); if (!b) { RB.set(k, b = new Bouw()); b.fijn = fijn; } return b; };
    const maal = (k, f) => { const w = Math.sqrt(f); return [Math.min(255, k[0] * w), Math.min(255, k[1] * w), Math.min(255, k[2] * w)]; };
    const LGn = n => NAMEN.indexOf(n), GLAD = LGn('glad'), VORST = LGn('vorst'), STEEN = LGn('steen');
    // strook met een doorsnede [[s, z], ..] (s = naar buiten, z = omhoog) van A naar B
    const strook = (b, A, B, ux, uy, pts, k, laag = GLAD) => { const P = (Q, s, z) => [Q[0] + ux * s, Q[1] + uy * s, Q[2] + z], om = ((B[0] - A[0]) * uy - (B[1] - A[1]) * ux) > 0; // zo dat de buitenkant naar u wijst
      if (om) { const t = A; A = B; B = t; } const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, lang = (A[0] * (B[0] - A[0]) + A[1] * (B[1] - A[1])) / L; for (let i = 0; i + 1 < pts.length; i++) { const [s0, z0] = pts[i], [s1, z1] = pts[i + 1], kl = pts[i][2] ? maal(k, pts[i][2]) : k; if (laag === GLAD) { b.vier(P(A, s1, z1), P(B, s1, z1), P(B, s0, z0), P(A, s0, z0), kl, laag, 1, lang); continue; } b.vier(P(A, s0, z0), P(A, s1, z1), P(B, s1, z1), P(B, s0, z0), kl, laag); } };
    const kap = (b, A, ux, uy, pts, k, kant) => { for (let i = 1; i + 1 < pts.length; i++) { const P = q => [A[0] + ux * q[0], A[1] + uy * q[0], A[2] + q[1]], q = [P(pts[0]), P(pts[i]), P(pts[i + 1])]; b.vier(q[0], q[1], q[2], q[2], k, GLAD); } };
    const SX = K.S ? K.S.x : 330, SY = K.S ? K.S.y : 1150, dichtbij = (x, y) => { const i = Math.floor(x / 100) * 100, j = Math.floor(y / 100) * 100; return Math.hypot(Math.max(i - SX, 0, SX - i - 100), Math.max(j - SY, 0, SY - j - 100)) <= K.VROEG; };
    const deel = (t, kx, bij) => { const { a, b } = t, l = []; for (let i = 0; i < a.length; i += b) if (dichtbij(a[i + kx] / 100, a[i + kx + 1] / 100) === bij) for (let j = 0; j < b; j++) l.push(a[i + j]); return { a: Int32Array.from(l), b }; };
    // schaduw onder de goot: een verloop dat met de muur erachter vermenigvuldigt (de muur staat op de maat van het overstek naar binnen); alleen op de computer
    const schM = mobiel ? null : new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const gootSchaduw = (S, A, B, ux, uy, m) => { const k = Math.floor(A[0] / gootRand) + ',' + Math.floor(A[1] / gootRand); let l = S.get(k); if (!l) S.set(k, l = { p: [], k: [], i: [] });
      const s = .015 - m, n = l.p.length / 3; for (const [Q, z, w] of [[A, -.66, 1], [B, -.66, 1], [B, -.34, .5], [A, -.34, .5], [B, -.15, .3], [A, -.15, .3]]) { l.p.push(Q[0] + ux * s - CX, Q[2] + z, CY - Q[1] - uy * s); l.k.push(w, w, w * 1.03); }
      l.i.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 3, n + 2, n + 4, n + 3, n + 4, n + 5); };
    const schaduwen = S => { for (const l of S.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(l.p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(l.k), 3)); g.setIndex(l.i); g.computeBoundingSphere(); const q = new THREE.Mesh(g, schM); q.name = 'gootschaduw'; q.matrixAutoUpdate = false; scene.add(q); zicht(q, 110); } };
    // De invoer is al gesplitst op de positie van ieder onderdeel. Splits een vak
    // op diezelfde grens zodat niets uit een aangrenzend vak achterblijft.
    const RB = new Map();
    const randen = async D => {
    const SCH = new Map();
    if (D.lijn) { const { a, b: w } = D.lijn; for (let i = 0; i < a.length; i += w) {
      const t = a[i], A = [a[i + 1] / 100, a[i + 2] / 100, a[i + 3] / 100], B = [a[i + 4] / 100, a[i + 5] / 100, a[i + 6] / 100], ux = a[i + 7] / 1000, uy = a[i + 8] / 1000, k = [a[i + 9], a[i + 10], a[i + 11]], m = a[i + 12] / 100, b = blok(A[0], A[1]);
      const F = blok(A[0], A[1], 100, 1);
      if (schM && (t === 0 || t === 1) && m > .03 && m < .5 && Math.abs(A[2] - B[2]) < .1) gootSchaduw(SCH, A, B, ux, uy, m);
      if (t === 0) { // houten bakgoot met zink: 17 cm hoog boeiboord, rand van 2,5 cm dik, goot verdiept
        strook(b, A, B, ux, uy, [[-m - .02, -.16, .55], [.055, -.175], [.08, .02], [.05, .02, .85]], k); strook(F, A, B, ux, uy, [[.05, .02, .6], [.04, -.075, .4], [-.03, -.08, .5]], k); strook(F, A, B, ux, uy, [[.059, -.14, .8], [.078, -.135, 1.05], [.083, -.11]], k); for (const Q of [A, B]) kap(b, Q, ux, uy, [[-m, -.16], [.055, -.175], [.08, .02], [-m, .02]], k); }
      else if (t === 1) { // zinken mastgoot met kraal en beugels om de 70 cm
        strook(b, A, B, ux, uy, [[-m - .02, -.14, .6], [-.03, -.14], [-.03, .0]], maal(k, 1.15)); const n = mobiel ? 4 : 7, p = []; for (let j = 0; j <= n; j++) { const h = Math.PI * (1 + j / n); p.push([.045 + .072 * Math.cos(h), -.015 + .072 * Math.sin(h), .7 + .35 * Math.sin(j / n * Math.PI)]); } strook(b, A, B, ux, uy, p, k);
        strook(F, A, B, ux, uy, [[.117, -.022], [.128, -.012, 1.1], [.122, .002, 1.15], [.11, -.004, .8]], k); strook(F, A, B, ux, uy, p.slice(1, -1).map(q => [.045 + (q[0] - .045) * .9, -.015 + (q[1] + .015) * .9, .45]), k); for (const Q of [A, B]) kap(b, Q, ux, uy, p, maal(k, .9));
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]), nb = Math.floor(L / .7); for (let j = 0; j < nb; j++) { const f = (j + .5) / nb, dx = (B[0] - A[0]) / L * .012, dy = (B[1] - A[1]) / L * .012, M = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]; strook(F, [M[0] - dx, M[1] - dy, M[2]], [M[0] + dx, M[1] + dy, M[2]], ux, uy, [[-.03, .012], [-.034, -.02], [.0, -.082], [.045, -.096], [.092, -.08], [.124, -.018]], maal(k, .75)); } }
      else if (t === 2) { strook(b, A, B, ux, uy, [[-.0, -m, .75], [.028, -m], [.028, .05], [-.05, .055, .95]], k); strook(F, A, B, ux, uy, [[-.12, -m + .03, .5], [.0, -m, .6]], k); strook(F, A, B, ux, uy, [[-.05, .055, .7], [-.05, .0, .6]], k); }
      else if (t === 3) { const p = [], n = mobiel ? 4 : 7; for (let j = 0; j <= n; j++) { const h = Math.PI * (j / n); p.push([-m * Math.cos(h), -.045 + m * .95 * Math.sin(h)]); } strook(b, A, B, ux, uy, p, k, VORST); for (const Q of [A, B]) kap(F, Q, ux, uy, p, maal(k, .8));
        // elke vorst heeft een bredere kop die over de vorige valt
        const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), nb = Math.min(60, Math.round(L / .4)); if (nb > 1 && m > .1) for (let j = 1; j < nb; j++) { const g = f => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f], q = p.map(([s, z]) => [s * 1.13, (z + .045) * 1.13 - .045]); strook(F, g(j / nb), g(j / nb + .045 / L), ux, uy, q, maal(k, .96)); } }
      else if (t === 4) { strook(b, A, B, ux, uy, [[-.07, .055, .95], [.045, .06], [.05, .0, .85], [.03, -.005, .8], [.03, -m]], k); strook(F, A, B, ux, uy, [[-.08, .0, .7], [-.07, .055, .7]], k); strook(F, A, B, ux, uy, [[.03, -m, .6], [-.02, -m, .6]], k); }
      else if (t === 5) { strook(F, A, B, ux, uy, [[-.16, .012], [-.012, .02], [-.012, m]], k); }
      else if (t === 7) { strook(F, A, B, ux, uy, [[-.01, .004], [.018, .002], [.018, -m]], k); } // naad tussen twee daken die iets verspringen
      else if (t === 6) { strook(b, A, B, ux, uy, [[-m, .05], [0, .02], [m, .05]], k); }
      if (i % (w * 300) === 0) await adem();
    } }
    if (schM) schaduwen(SCH);
    if (self.dakOp) await self.dakOp(K, D, { blok, strook, kap, maal, Bouw, LGn, TEX: K.TEX });
    for (const [sl, b] of RB) { RB.delete(sl); if (!b.nr) continue; const q = b.mesh(matR); zicht(q, b.fijn ? (mobiel ? 45 : 150) : (mobiel ? 260 : 700)); await adem(); }
    };
    if (!K.laat) await randen(D); else { const stuk = bij => Object.fromEntries(Object.entries(D).map(([n, t]) => [n, deel(t, n === 'lijn' ? 1 : 0, bij)])), ver = stuk(false); await randen(stuk(true)); K.laat.push(['daken', () => randen(ver)]); } // goten, dakramen en schoorstenen in de verte na het eerste beeld
  } });
}
