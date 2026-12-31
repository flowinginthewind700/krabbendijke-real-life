// SPEL 1/4: modellen voor het spelen (auto's en poppetje) uit site/spel_*.bin, gemaakt door src/prep_spel_auto.py, prep_spel_revuelto.py en prep_spel_mens.py.
// Assen van een model: x = vooruit, y = omhoog, z = rechts; y = 0 is de weg. SPEL_MODEL.auto(gegevens, map, { mobiel }) -> { groep, wielen, stuur(hoek), kleur(k), lampen(aan, rem), ... }
'use strict';
const SPEL_MODEL = (() => {
  // Kijk alvast terwijl de dorpsgeometrie wordt opgebouwd. Oudere
  // browsers en mislukte downloads kunnen altijd de originele bytes lezen.
  const lees = async pad => {
    if (pad.endsWith('.bin') && typeof DecompressionStream === 'function') {
      try {
        const r = await fetch(pad + '.pak');
        if (r.ok && r.body) {
          const stroom = r.body.pipeThrough(new DecompressionStream('gzip'));
          return await new Response(stroom).arrayBuffer();
        }
      } catch { /* probeer het onbewerkte model */ }
    }
    const r = await fetch(pad);
    if (!r.ok) throw new Error(pad + ' ' + r.status);
    return r.arrayBuffer();
  };
  // bin: uint32 lengte van de kop, kop (json), getallen
  function pakUit(b) {
    const n = new DataView(b).getUint32(0, true), K = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, uit = {};
    for (const d of K.delen) {
      const g = new THREE.BufferGeometry(), P = new Int16Array(b, o + d.p, d.n * 3), p = new Float32Array(d.n * 3); for (let i = 0; i < p.length; i++) p[i] = P[i] * d.s;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o + d.q, d.n * 3), 3, true));
      if (d.u !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b, o + d.u, d.n * 2), 2));
      if (d.c !== undefined) { const C = new Uint8Array(b, o + d.c, d.n * 3), c = new Float32Array(d.n * 3); for (let i = 0; i < c.length; i++) c[i] = (C[i] / 255) ** 2.2; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      if (d.a !== undefined) g.setAttribute('aLak', new THREE.BufferAttribute(new Uint8Array(b, o + d.a, d.n * 4), 4, true)); // Revuelto: [lak 1, lak 2, ruwheid, metaal] per punt
      if (d.g !== undefined) { g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o + d.g, d.n * 4), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o + d.j, d.n * 4), 4)); }
      g.setIndex(new THREE.BufferAttribute(d.w === 2 ? new Uint16Array(b, o + d.x, d.i) : new Uint32Array(b, o + d.x, d.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); uit[d.naam] = { ...d, g };
    }
    return { delen: uit, kop: K, buf: b, begin: o };
  }
  async function plaat(pad, maat, srgb = true) {
    const b = await (await fetch(pad)).blob(), i = await createImageBitmap(b, maat ? { resizeWidth: maat, resizeHeight: maat, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } : { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = new THREE.Texture(i); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
  }
  // Afstandsmodel uit dezelfde garagebestanden. Eén materiaal met een
  // lakmasker per hoekpunt. De kleur blijft gekoppeld aan de garage.
  // Houd de afwerking gelijk bij het wisselen van detailniveau. De
  // sportwagens hebben vooral een dunne stoffilm onderaan de portieren.
  function lakDetail(s,masker){
    s.vertexShader=s.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 spPlaats,spRichting;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nspPlaats=position;spRichting=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',
      '#include <common>\n#include <lu_gebruik>\nvarying vec3 spPlaats,spRichting;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float texel=max(.0001,length(fwidth(spPlaats)));
        float detail=${masker}*(1.-smoothstep(8.,20.,length(vViewPosition)));
        float boog=1.-smoothstep(.26,.65,abs(abs(spPlaats.x)-1.31));
        float zoom=1.-smoothstep(.0,.062,abs(spPlaats.y-.245));
        vec3 sporen=luGebruik(spPlaats,spRichting,.23*detail,zoom,boog,texel,.23);
        float stof=sporen.x+sporen.y;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.103,.057),stof*.73);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.45,.42),sporen.z*.35);
        roughnessFactor=mix(roughnessFactor,.81,stof);
        metalnessFactor*=1.-stof;`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
        material.clearcoat*=1.-.91*stof;
        material.clearcoatRoughness=mix(material.clearcoatRoughness,.48,stof);`);
  }
  function parkeerGereed(d, m) {
    if (!d) return null;
    const mat=new THREE.MeshPhysicalMaterial({
      vertexColors:true, roughness:.49, clearcoat:1, clearcoatRoughness:.05,
      side:THREE.DoubleSide, metalness:0
    });
    mat.onBeforeCompile=s=>{
      s.uniforms.parkLak=m.U.lak;
      s.vertexShader=s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLak; varying vec4 vPark;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPark=aLak;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 parkLak; varying vec4 vPark;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,parkLak,vPark.x);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(max(vPark.z,.119),.34,vPark.x);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vPark.w,.42,vPark.x);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=.04+.96*vPark.y;{float v=saturate(dot(normal,normalize(vViewPosition)));material.diffuseColor*=mix(1.,.72+.36*v,vPark.x);material.specularColor*=mix(1.,.8+.4*v*v,vPark.x);}');
      lakDetail(s,'vPark.x');
    };
    mat.customProgramCacheKey=()=> 'parkeerlak2';
    const klein=new THREE.Mesh(d.g,mat);
    klein.visible=false;klein.name='geparkeerd '+d.naam;
    klein.castShadow=klein.receiveShadow=true;klein.matrixAutoUpdate=false;
    // De echte ruit blijft behouden. Anders lichten de ramen blauw op bij
    // de wissel en verdwijnen de stoelen en het dashboard ineens.
    if(m.glas){
      const glas=m.glas.clone();
      glas.material=m.glas.material.clone();
      glas.material.forceSinglePass=true;
      glas.matrixAutoUpdate=false;
      klein.add(glas);
    }
    const vol=new THREE.Group();
    vol.name='volledig '+d.naam;vol.matrixAutoUpdate=false;
    vol.add(...m.groep.children.slice());
    m.groep.add(vol,klein);
    return {vol,klein,ver:false,wissels:0};
  }
  const wit = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

  // ---------- autolak: kleurlaag met metaalvlokjes onder blanke lak. De alfa van de foto zegt waar lak zit; de rest is kunststof, rooster of lamp
  const lakStof = (map, U, punt) => {
    const m = new THREE.MeshPhysicalMaterial({ map: map || null, roughness: .32, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide, vertexColors: punt });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { spLak: U.lak, spLak2: U.lak2, spLamp: U.lamp });
      if (punt) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLak;varying vec4 vLak;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLak=aLak;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 spLak,spLak2;${punt ? 'varying vec4 vLak;' : ''}float spM;float spH(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}`)
        .replace('#include <map_fragment>', punt ? 'spM=max(vLak.x,vLak.y);'
          : `vec4 spT=texture2D(map,vMapUv);spM=spT.a;diffuseColor.rgb=mix(spT.rgb,spLak*min(spT.g*1.25,1.15),spM);`)
        .replace('#include <color_fragment>', '#include <color_fragment>' + (punt ? '\ndiffuseColor.rgb=mix(diffuseColor.rgb,vLak.x>vLak.y?spLak:spLak2,spM);' : ''))
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(${punt ? 'vLak.z' : '.5'},.34,spM);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=mix(${punt ? 'vLak.w' : '.0'},.42,spM);`)
        // blanke lak alleen op de lak; van opzij gezien wordt de kleurlaag iets donkerder, zoals bij metallic
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.clearcoat*=spM*.96+.04;{float spV=saturate(dot(normal,normalize(vViewPosition)));material.diffuseColor*=mix(1.,.72+.36*spV,spM);material.specularColor*=mix(1.,.8+.4*spV*spV,spM);}`);
      lakDetail(s,'spM');
    }; m.customProgramCacheKey = () => 'splak2' + (punt ? 1 : 0); return m;
  };
  // ---------- gewone delen (binnenwerk, wielen, lampen): foto of kleur per punt
  const gewoon = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .6, metalness: 0, ...o });
  const tweeFotos = (m, a, b) => { // v >= 2 = tweede foto (binnenwerk)
    m.map = a; m.onBeforeCompile = s => { s.uniforms.spB = { value: b }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D spB;').replace('#include <map_fragment>', 'vec4 spT=vMapUv.y>1.5?texture2D(spB,vMapUv):texture2D(map,vMapUv);diffuseColor.rgb*=spT.rgb*spT.rgb*.35+spT.rgb*.65;'); }; m.customProgramCacheKey = () => 'spbinnen'; return m; };

  async function auto(G, map = '', { mobiel = false } = {}) {
    const nieuw = G.soort === 'glb2', punt = nieuw || G.soort === 'glb', [b, foto, binnen, carbon] = await Promise.all([lees(map + `spel_${G.id}${punt && mobiel ? '_m' : ''}.bin`), plaat(map + `spel_${G.id}.webp`, mobiel ? 1024 : 0), G.binnenfoto ? plaat(map + `spel_${G.id}_in.webp`, mobiel ? 512 : 0) : null, punt && !nieuw ? plaat(map + `spel_${G.id}_carbon.webp`) : null]);
    const D = pakUit(b).delen, U = { lak: { value: new THREE.Color(G.kleuren[0]) }, lak2: { value: new THREE.Color('#0b0c0e') }, lamp: { value: 0 } }, groep = new THREE.Group(), lijf = new THREE.Group(); groep.add(lijf); groep.name = 'speelauto ' + G.id;
    const zet = (naam, m, ouder = lijf, schaduw = true) => { const d = D[naam]; if (!d) return null; const o = new THREE.Mesh(d.g, m); o.name = naam; o.castShadow = schaduw; o.receiveShadow = true; ouder.add(o); return o; };
    const S = { lak: lakStof(punt ? null : foto, U, punt), glas: new THREE.MeshPhysicalMaterial({ color: '#0a0e10', roughness: .04, metalness: 0, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1 }),
      kop: gewoon({ map: foto, roughness: .12, emissive: '#dfe9ff', emissiveMap: foto, emissiveIntensity: 0, side: THREE.DoubleSide }), acht: gewoon({ map: foto, roughness: .16, emissive: '#ff1408', emissiveMap: foto, emissiveIntensity: .05, side: THREE.DoubleSide }),
      band: gewoon(punt ? { map: foto, roughness: .85 } : { vertexColors: true, roughness: .82 }), velg: gewoon(punt ? { vertexColors: true, roughness: .26, metalness: .45, color: '#ffffff' } : { vertexColors: true, roughness: .24, metalness: .85 }), klauw: gewoon({ vertexColors: true, roughness: .35, metalness: .1, side: THREE.DoubleSide }) };
    S.binnen = binnen ? tweeFotos(gewoon({ roughness: .7, side: THREE.DoubleSide }), foto, binnen) : gewoon({ map: punt ? null : foto, vertexColors: punt, roughness: punt ? .55 : .7, side: THREE.DoubleSide });
    if (punt) { S.plaat = gewoon({ map: foto, roughness: .4, side: THREE.DoubleSide }); S.carbon = gewoon({ map: carbon, color: '#cfcfcf', roughness: .36, side: THREE.DoubleSide }); }
    if (nieuw) { // aangeleverde modellen: een plaat met alle texturen, ruwheid en metaal per punt
      for (const d of Object.values(D)) if (!d.g.attributes.color) d.g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(d.n * 3).fill(1), 3));
      const rest = gewoon({ map: foto, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }); rest.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLak;varying vec4 vLak;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLak=aLak;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLak;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vLak.z;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vLak.w;'); }; rest.customProgramCacheKey = () => 'sprest';
      S.rest = S.velg = S.band = S.klauw = rest; S.binnen = rest; S.kop = gewoon({ map: foto, vertexColors: true, roughness: .12, emissive: '#dfe9ff', emissiveMap: foto, emissiveIntensity: 0, side: THREE.DoubleSide }); S.acht = gewoon({ map: foto, vertexColors: true, roughness: .16, emissive: '#ff1408', emissiveMap: foto, emissiveIntensity: 0, side: THREE.DoubleSide });
      S.rood = new THREE.MeshPhysicalMaterial({ color: '#8c0906', roughness: .05, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false });
    }
    if(!nieuw){
      S.velg.onBeforeCompile=s=>{
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 spVelg;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nspVelg=position;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n#include <lu_gebruik>\nvarying vec3 spVelg;')
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            float px=length(fwidth(spVelg));
            float kras=luVlek(spVelg.xy*vec2(23.,376.));
            roughnessFactor+=.09*(kras-.5)*(1.-smoothstep(.001,.008,px));`);
      };
      S.velg.customProgramCacheKey=()=>'spvelg2';
    }
    S.lak.shadowSide = S.binnen.shadowSide = THREE.DoubleSide;
    for (const k of nieuw ? ['lak', 'kop', 'acht', 'rest'] : ['lak', 'kop', 'acht', 'binnen', 'carbon', 'plaat']) zet(k, S[k]); if (nieuw) { const r = zet('rood', S.rood, lijf, false); if (r) r.renderOrder = 3; } const glas = zet('glas', S.glas, lijf, false); if (glas) glas.renderOrder = 2;
    const st = D.stuur ? new THREE.Group() : null; if (st) { zet('stuur', S.binnen, st); st.position.fromArray(D.stuur.midden); lijf.add(st); st.userData.as = new THREE.Vector3().fromArray(D.stuur.as); }
    // wielen: [linksvoor, rechtsvoor, linksachter, rechtsachter]; links is het spiegelbeeld
    const wielen = []; for (const [i, w] of G.wielen.entries()) for (const kant of [-1, 1]) {
      const t = i ? 'achter' : 'voor', spil = new THREE.Group(), draai = new THREE.Group(); spil.position.set(w.x, w.R, kant * w.z); const om = new THREE.Group(); om.scale.z = kant; spil.add(om); om.add(draai);
      zet('band_' + t, S.band, draai); zet('velg_' + t, S.velg, draai); zet('klauw_' + t, S.klauw, om); zet('dop_' + t, S.band, draai); groep.add(spil); wielen.push({ spil, draai, om, kant, voor: !i, x: w.x, z: kant * w.z, R: w.R, b: w.b });
    }
    const q = new THREE.Quaternion(), A = {
      G, groep, lijf, wielen, U, S, stuurgroep: st, glas,
      kleur(k) { U.lak.value.set(k); A.lak = k; }, stuur(h) { for (const w of wielen) if (w.voor) w.spil.rotation.y = -h; if (st) st.quaternion.setFromAxisAngle(st.userData.as, h * 7); },
      lampen(aan, rem, achteruit) { S.kop.emissiveIntensity = aan ? (nieuw ? 3.2 : 5.7) : punt && !nieuw ? 1.1 : 0; S.acht.emissiveIntensity = rem ? (nieuw ? 3.2 : 4.1) : aan ? 1.24 : nieuw ? 0 : .05; }
    };
    A.lak = G.kleuren[0]; if (!st && !D.stuur) q.identity(); return A;
  }
  // ---------- poppetje: huid op een skelet, houding = gewogen mengsel van bewegingen, daarna armen en benen naar een doel (stuur, pedalen)
  async function mens(map = '', { mobiel = false } = {}) {
    const m = mobiel ? 512 : 0, [b, lk, hk, ln, hn] = await Promise.all([lees(map + 'spel_mens.bin'), plaat(map + 'spel_mens_body.webp', m), plaat(map + 'spel_mens_head.webp', m), plaat(map + 'spel_mens_body_n.webp', m, false), plaat(map + 'spel_mens_head_n.webp', m, false)]);
    const { delen, kop, buf, begin } = pakUit(b), B = kop.botten, n = B.length, groep = new THREE.Group(), wortel = new THREE.Group(), één = new THREE.Vector3(1, 1, 1); groep.name = 'poppetje'; groep.add(wortel);
    const bot = B.map(d => { const q = new THREE.Bone(); q.name = d.naam; q.position.fromArray(d.plek); q.quaternion.fromArray(d.q); return q; }), nr = Object.fromEntries(B.map((d, i) => [d.naam, i])); B.forEach((d, i) => (d.ouder < 0 ? wortel : bot[d.ouder]).add(bot[i]));
    const skelet = new THREE.Skeleton(bot, B.map(d => new THREE.Matrix4().compose(new THREE.Vector3(...d.wp), new THREE.Quaternion(...d.wq), één).invert())), net = {};
    for (const [k, map_, nm, ruw] of [['lijf', lk, ln, .82], ['hoofd', hk, hn, .62]]) { const s = new THREE.SkinnedMesh(delen[k].g, new THREE.MeshStandardMaterial({ map: map_, normalMap: nm, normalScale: new THREE.Vector2(.9, -.9), roughness: ruw, metalness: 0 })); s.name = 'poppetje ' + k; s.bind(skelet, new THREE.Matrix4()); s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.5); s.castShadow = s.receiveShadow = true; wortel.add(s); net[k] = s; }
    const clips = Object.fromEntries(kop.clips.map(c => [c.naam, { ...c, duur: c.n > 1 ? (c.n - 1) / c.fps : 1, Q: new Int16Array(buf, begin + c.q, c.n * n * 4), H: new Float32Array(buf, begin + c.h, c.n * 3) }])), som = new Float32Array(n * 4), P = new THREE.Vector3();
    const V = () => new THREE.Vector3(), a = V(), b_ = V(), c = V(), d = V(), e = V(), f = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
    const houding = lijst => { // [[beweging, fase 0..1, gewicht], ...]
      som.fill(0); P.set(0, 0, 0); let tot = 0; for (const [, , g] of lijst) tot += g; for (const [naam, fase, g0] of lijst) { const g = g0 / tot; if (g < .002) continue; const C = clips[naam], t = (fase - Math.floor(fase)) * (C.n - 1), i = Math.floor(t), j = Math.min(i + 1, C.n - 1), w = t - i;
        for (let k = 0; k < n; k++) { const p = (i * n + k) * 4, r = (j * n + k) * 4, o = k * 4; let x = C.Q[p] + (C.Q[r] - C.Q[p]) * w, y = C.Q[p + 1] + (C.Q[r + 1] - C.Q[p + 1]) * w, z = C.Q[p + 2] + (C.Q[r + 2] - C.Q[p + 2]) * w, u = C.Q[p + 3] + (C.Q[r + 3] - C.Q[p + 3]) * w; const s = (som[o] * x + som[o + 1] * y + som[o + 2] * z + som[o + 3] * u < 0 ? -g : g) / 32767; som[o] += x * s; som[o + 1] += y * s; som[o + 2] += z * s; som[o + 3] += u * s; }
        P.x += (C.H[i * 3] + (C.H[j * 3] - C.H[i * 3]) * w) * g; P.y += (C.H[i * 3 + 1] + (C.H[j * 3 + 1] - C.H[i * 3 + 1]) * w) * g; P.z += (C.H[i * 3 + 2] + (C.H[j * 3 + 2] - C.H[i * 3 + 2]) * w) * g; }
      for (let k = 0; k < n; k++) bot[k].quaternion.set(som[k * 4], som[k * 4 + 1], som[k * 4 + 2], som[k * 4 + 3]).normalize(); bot[0].position.copy(P);
    };
    // twee botten (bovenarm en onderarm, of bovenbeen en onderbeen) zo draaien dat hand of voet op `doel` komt; `kant` = waar elleboog of knie heen wijst (allebei in de wereld)
    const reik = (A, M, E, doel, kant) => { const x = bot[nr[A]], y = bot[nr[M]], z = bot[nr[E]]; x.updateWorldMatrix(true, false); y.updateWorldMatrix(false, false); z.updateWorldMatrix(false, false); a.setFromMatrixPosition(x.matrixWorld); b_.setFromMatrixPosition(y.matrixWorld); c.setFromMatrixPosition(z.matrixWorld);
      const la = a.distanceTo(b_), lb = b_.distanceTo(c); d.copy(doel).sub(a); const l = Math.min(d.length(), (la + lb) * .998); d.normalize(); const cs = Math.max(-1, Math.min(1, (la * la + l * l - lb * lb) / (2 * la * l))); e.copy(kant).addScaledVector(d, -kant.dot(d)).normalize().multiplyScalar(la * Math.sqrt(1 - cs * cs)).addScaledVector(d, la * cs).add(a); // e = nieuwe elleboog
      q1.setFromUnitVectors(f.copy(b_).sub(a).normalize(), d.copy(e).sub(a).normalize()); x.parent.getWorldQuaternion(q2); x.getWorldQuaternion(q3).premultiply(q1); x.quaternion.copy(q2.invert()).multiply(q3); x.updateWorldMatrix(false, false);
      y.updateWorldMatrix(false, false); z.updateWorldMatrix(false, false); b_.setFromMatrixPosition(y.matrixWorld); c.setFromMatrixPosition(z.matrixWorld); q1.setFromUnitVectors(f.copy(c).sub(b_).normalize(), d.copy(doel).sub(b_).normalize()); y.parent.getWorldQuaternion(q2); y.getWorldQuaternion(q3).premultiply(q1); y.quaternion.copy(q2.invert()).multiply(q3); y.updateWorldMatrix(false, true); };
    houding([['staan', 0, 1]]); return { groep, wortel, bot, nr, net, clips, houding, reik };
  }
  return { auto, mens, pakUit, lees, plaat, wit, parkeerGereed };
})();
