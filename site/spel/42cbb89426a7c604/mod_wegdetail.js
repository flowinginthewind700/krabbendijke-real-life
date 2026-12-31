// Wegdetail: wat de BGT niet weet. Data uit src/prep_straat_weg.py (straat_weg.json), bron per onderdeel staat daar in 'bron'.
//  vlak/strook = kleur en slijtage als vermenigvuldiging over de grond (de steen, de voeg en de schaduw blijven zichtbaar)
//  goot = donkere rij stenen waar in het centrum rijbaan en stoep gelijk liggen;  verf = markering die nog ontbrak
// Alles dooft in de shader met de afstand uit, dus er springt niets in beeld bij hard rijden.
'use strict';
MODS.push({ naam: 'wegdetail', data: ['straat_weg.json'], async bouw(K, [D0]) {
  const { THREE, scene, mobiel, adem, zicht, wx, wz } = K, D = D0[0];
  const z = (x, y) => K.hoogte(x, y) ?? 0;
  let zaad = 11; const rnd = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;

  // ---------- kleur en slijtage: uitkomst = grond x factor
  const tintMat = (d0, d1) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ver: { value: new THREE.Vector2(d0, d1) } },
    vertexShader: 'attribute vec3 aF;attribute float aU;varying vec3 vF;varying float vU,vD;varying highp vec2 vW;void main(){vF=aF;vU=aU;vec4 w=modelMatrix*vec4(position,1.);vW=w.xz;vec4 m=viewMatrix*w;vD=length(m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform vec2 ver;varying vec3 vF;varying float vU,vD;varying highp vec2 vW;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float r(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}
void main(){float a=(1.-smoothstep(.45,1.,abs(vU)))*(1.-smoothstep(ver.x,ver.y,vD));if(a<=0.)discard;
  float n=r(vW*.7)*.65+r(vW*2.9)*.35-.5; // vlekkerig, niet strak
  vec3 f=mix(vec3(1.),vF*(1.+n*.09),a);gl_FragColor=vec4(f*.5,1.);}` });
  const net = (naam, P, F, U, I, mat, ver) => { const g = new THREE.BufferGeometry(), A = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', A(P, 3)); g.setAttribute('aF', A(F, 3)); g.setAttribute('aU', A(U, 1)); g.setIndex(P.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(I), 1) : new THREE.BufferAttribute(new Uint16Array(I), 1)); const m = new THREE.Mesh(g, mat); m.name = naam; m.renderOrder = .5; scene.add(m); zicht(m, ver); };
  // centrum: rijbaan donkerder en koeler, stoep lichter
  { const ver = mobiel ? 130 : 240, mat = tintMat(ver * .6, ver);
    for (const v of D.vlak) { const P = [], F = [], U = [], n = v.p.length / 2; for (let i = 0; i < n; i++) { const x = v.p[i * 2] / 100, y = v.p[i * 2 + 1] / 100, a = v.f[i] / 100; P.push(wx(x), z(x, y) + .006, wz(y)); F.push(1 + (v.k[0] - 1) * a, 1 + (v.k[1] - 1) * a, 1 + (v.k[2] - 1) * a); U.push(0); }
      if (n) net('weg_tint', P, F, U, v.i, mat, ver); await adem(); } }
  // rijsporen, naden, gegoten scheuren en herstelvakken: stroken van drie punten breed, per blok van 130 m
  { const ver = mobiel ? 75 : 150, mat = tintMat(ver * .55, ver), blok = new Map(); let tel = 0;
    for (const [kl, b, p] of D.strook) { const k = D.kl[kl], w = b / 200, n = p.length / 2;
      for (let i = 0; i < n - 1; i++) { const x0 = p[i * 2] / 100, y0 = p[i * 2 + 1] / 100, x1 = p[i * 2 + 2] / 100, y1 = p[i * 2 + 3] / 100, sl = Math.floor(x0 / 130) + ',' + Math.floor(y0 / 130);
        let q = blok.get(sl); if (!q) blok.set(sl, q = { P: [], F: [], U: [], I: [] });
        const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w, o = q.U.length, e0 = i === 0 ? 0 : 1, e1 = i === n - 2 ? 0 : 1; // aan de uiteinden uitlopen
        for (const [x, y, e] of [[x0, y0, e0], [x1, y1, e1]]) for (const s of [-1, 0, 1]) { const X = x + nx * s, Y = y + ny * s; q.P.push(wx(X), z(X, Y) + .01, wz(Y)); q.F.push(k[0], k[1], k[2]); q.U.push(e ? s : 1); }
        q.I.push(o, o + 3, o + 4, o, o + 4, o + 1, o + 1, o + 4, o + 5, o + 1, o + 5, o + 2); }
      if (++tel % 40 === 0) await adem(); }
    for (const q of blok.values()) net('weg_slijt', q.P, q.F, q.U, q.I, mat, ver); }

  // ---------- donkere rij stenen en verf
  const doek = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = mobiel ? 4 : 8; return t; };
  const stenen = doek(256, 64, g => { g.fillStyle = '#34322f'; g.fillRect(0, 0, 256, 64); for (let r = 0; r < 2; r++) for (let i = -1; i < 7; i++) { const v = 78 + ((i + 6) % 6 * 7 + r * 11) % 26; g.fillStyle = `rgb(${v},${v - 2},${v - 4})`; g.fillRect((i + r * .5) * 256 / 6 + 1.5, r * 32 + 1.5, 256 / 6 - 3, 29); } for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? 'rgba(20,18,15,.25)' : 'rgba(220,214,200,.14)'; g.fillRect(rnd() * 256, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 2); } });
  const verf = doek(256, 32, g => { g.fillStyle = '#dbdad2'; g.fillRect(0, 0, 256, 32); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.globalAlpha = .15 + rnd() * .55; g.fillRect(rnd() * 256, rnd() * 32, 1 + rnd() * 3, 1 + rnd() * 2); } });
  const lagen = new Map(), laag = (soort, x, y) => { const k = soort + Math.floor(x / 200) + ',' + Math.floor(y / 200); let q = lagen.get(k); if (!q) lagen.set(k, q = { soort, P: [], U: [], I: [] }); return q; };
  const stuk = (soort, x0, y0, x1, y1, w, u0, maat, lift) => { const q = laag(soort, x0, y0), l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2, o = q.P.length / 3; for (const [x, y, u, v] of [[x0 - nx, y0 - ny, u0, 0], [x1 - nx, y1 - ny, u0 + l / maat, 0], [x1 + nx, y1 + ny, u0 + l / maat, 1], [x0 + nx, y0 + ny, u0, 1]]) { q.P.push(wx(x), z(x, y) + lift, wz(y)); q.U.push(u, v); } q.I.push(o, o + 1, o + 2, o, o + 2, o + 3); return l; };
  for (const p of D.goot) { let u = 0; for (let i = 0; i + 3 < p.length; i += 2) u += stuk('goot', p[i] / 100, p[i + 1] / 100, p[i + 2] / 100, p[i + 3] / 100, .3, u / 1.2, 1.2, .012); }
  await adem();
  D.verf.forEach(([x0, y0, x1, y1, w], i) => stuk('verf', x0 / 100, y0 / 100, x1 / 100, y1 / 100, w / 100, (i % 23) / 23, 2, .022));
  const mk = (map, o) => new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, ...o });
  const MAT = { goot: mk(stenen), verf: mk(verf, { transparent: true, depthWrite: false }) }, VER = mobiel ? { goot: 150, verf: 210 } : { goot: 260, verf: 340 };
  // De extra strook met gootstenen ligt vlak op de doorgaande bestrating.
  // Laat bij sneeuw het sneeuwdek en de sporen eronder doorlopen.
  K.gootMateriaal=MAT.goot;
  MAT.goot.visible=!K.grondU?.sneeuw?.value;
  for (const q of lagen.values()) { const g = new THREE.BufferGeometry(), N = new Float32Array(q.P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.U), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(q.I), 1));
    const m = new THREE.Mesh(g, MAT[q.soort]); m.name = 'weg_' + q.soort; m.receiveShadow = true; if (q.soort === 'verf') m.renderOrder = 1; scene.add(m); zicht(m, VER[q.soort]); await adem(); }
} });
