// Alle gedeelde materialen. Texturen komen uit texturen.js (TEX.naam = kleur, TEX.naamN = relief met de hoogte in alfa).
// Een textuur is maar 1,5 tot 4 m breed. verrijk() zorgt dat je daar in de wereld niets van ziet:
//  1. elke steen, pan, tegel of plank wordt in de shader door een willekeurige andere uit de tegel vervangen (vorm uit userData); van ver weg,
//     en bij gras, grind enz., verschuift de tegel per plek over een stap waarbij de voegen passen (rooster);
//  2. verkleuring op drie schalen (ca. 6 m, 1 m, 10 cm), in helderheid en in tint;
//  3. vuil: opspattend vuil en groene aanslag onder aan muren, strepen omlaag, vochtige donkere plekken, mos in voegen;
//  4. de voeg houdt zijn eigen grijze kleur, ook als de vertexkleur baksteenrood is.
// Kosten: 1 of 2 keer kleur, 1 keer relief, 2 keer ruis per pixel. Alle ruis komt uit een plaatje (TEX.vuil).
'use strict';
const TEX_GLSL = `
  // n = trage ruis 0..1; e = twee verschuivingen (deel van de tegel) die het patroon heel laten
  vec4 gevarieerd(sampler2D t,vec2 uv,vec4 e,float n){
    vec2 dx=dFdx(uv),dy=dFdy(uv);float k=n*11.,i=floor(k),f=k-i;
    vec2 a=floor(fract(vec2(i*.6180,i*.7549)+.13)*13.),b=floor(fract(vec2(i*.6180+.6180,i*.7549+.7549)+.13)*13.);
    vec4 p=textureGrad(t,uv+a.x*e.xy+a.y*e.zw,dx,dy),q=textureGrad(t,uv+b.x*e.xy+b.y*e.zw,dx,dy);
    return mix(p,q,smoothstep(.35,.65,f+.35*(q.g-p.g)));
  }
  vec3 toeval3(vec2 c){vec3 p=fract(c.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
  // welke steen is dit: geeft (verschuiving in uv naar een andere steen, toeval van deze steen). v = [vorm, breed, hoog, verspringing]
  vec3 andereSteen(vec2 uv,vec4 v){
    vec2 c=floor(vec2(uv.x,-uv.y)*v.yz);vec3 t;
    if(v.x<1.5){c.x=floor(uv.x*v.y-v.w*mod(c.y,2.));t=toeval3(c);float j=floor(t.y*v.z);return vec3((floor(t.x*v.y)+v.w*mod(j,2.))/v.y,-j/v.z,t.z);}
    if(v.x<2.5){t=toeval3(vec2(c.x,7.));return vec3(floor(t.xy*v.yz)/v.yz,t.z);}
    if(v.x<3.5){t=toeval3(vec2(c.y,3.));return vec3(floor(t.xy*v.yz)/v.yz,t.z);}
    float m=mod(c.x-c.y,4.);if(m>.5&&m<1.5)c.x-=1.;else if(m>1.5&&m<2.5)c.y-=1.; // keper: de helft die bij deze steen hoort
    t=toeval3(c);float j=floor(t.y*16.);return vec3((j+4.*floor(t.x*4.))/16.,-j/16.,t.z);
  }`;
// FOTOTEXTUREN (site/tex, gemaakt door src/tex_maak.py uit CC0-scans van ambientCG en Poly Haven; bronnen: data/spel/bron/BRONNEN.md).
// Eerst staat overal de getekende versie; zodra een foto binnen is, neemt hij op dezelfde textuur haar plaats in (zelfde verband, rooster, vorm en gemiddelde,
// dus de gemeten kleur per huis blijft de baas). Lukt het laden niet, dan blijft de tekening staan. FOTO.stand() zegt wat er nog loopt.
const FOTO = (() => {
  const NAMEN = new Set(['steen', 'steen_wild', 'steen_oud', 'stuc', 'hout', 'pan', 'klinker', 'betonsteen', 'tegel', 'tegel_half', 'asfalt', 'grind', 'gras', 'aarde', 'beton', 'schors']);
  const klaar = [], fout = []; let mobiel = false, loopt = 0, klok = null;
  const uit = /[#,]getekend\b/.test(location.hash); // #getekend: zonder foto's (vergelijken)
  const beeld = async f => { const r = await fetch('tex/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
  const doek = b => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return [c, g]; };
  const lees = async f => { const [c, g] = doek(await beeld(f)), d = g.getImageData(0, 0, c.width, c.height); return { c, g, d }; };
  const rust = () => new Promise(r => setTimeout(r, 0));
  async function vervang(naam) {
    loopt++;
    try {
      const T = TEX[naam], N = TEX[naam + 'N'], v = naam + (mobiel ? '_m' : ''), ruw = naam === 'pan' && !mobiel;
      const [k, n, r] = await Promise.all([lees(v + '_k.webp'), lees(v + '_n.jpg'), ruw ? lees(v + '_r.jpg') : null]); await rust();
      // n.jpg = [normaal x, normaal y, hoogte]; de textuur = [x, y, z (of ruwheid), 128 + hoogte] zoals in texturen.js
      const q = n.d.data; for (let i = 0; i < q.length; i += 4) { const h = q[i + 2], x = q[i] / 127.5 - 1, y = q[i + 1] / 127.5 - 1; q[i + 2] = r ? r.d.data[i] : 127.5 + 127.5 * Math.sqrt(Math.max(.05, 1 - x * x - y * y)); q[i + 3] = 128 + h * .498; }
      n.g.putImageData(n.d, 0, 0);
      let lr = 0, lg = 0, lb = 0, t = 0; const d = k.d.data; for (let i = 0; i < d.length; i += 92) { lr += Math.pow(d[i] / 255, 2.2); lg += Math.pow(d[i + 1] / 255, 2.2); lb += Math.pow(d[i + 2] / 255, 2.2); t++; }
      const u = T.userData; u.gem = [lr / t, lg / t, lb / t];
      await rust(); T.image = k.c; T.dispose(); T.needsUpdate = true; if (N) { N.image = n.c; N.dispose(); N.needsUpdate = true; N.userData = u; }
      if (ruw) (u.fotoRu || (u.fotoRu = { value: 0 })).value = 1;
      klaar.push(naam);
    } catch (e) { fout.push(naam); console.warn('fototextuur', naam, e.message || e); }
    loopt--;
  }
  let toneel = null, aantal = -1;
  function ronde() { // een textuur tegelijk, en pas als de getekende bestaat (texturen.js tekent bij het eerste gebruik)
    if (toneel && !mobiel && toneel.children.length !== aantal) { aantal = toneel.children.length; api.daken(toneel); }
    if (loopt) return;
    for (const naam of NAMEN) { if (klaar.includes(naam) || fout.includes(naam)) continue; const a = Object.getOwnPropertyDescriptor(TEX, naam), b = Object.getOwnPropertyDescriptor(TEX, naam + 'N'); if (!a || !a.value || !b || !b.value) continue; vervang(naam); return; }
  }
  // ---------- foto's in de shaders van gevels (mod_gevels.js) en daken (mod_daken.js): die leggen hun eigen verband, hier komt alleen de huid van echte stenen erbij.
  // Verandert hun shadertekst, dan gebeurt er niets (geen fout).
  let SH = null;
  const effen = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  function huid() {
    if (SH) return SH;
    SH = {}; for (const [n, letter, z] of [['steen', 'S', false], ['stuc', 'T', true], ['pan', 'P', false]]) for (const soort of ['k', 'n']) {
      const sleutel = 'foto' + letter + soort, U = SH[sleutel] = { value: soort === 'k' ? effen(128, 128, 128) : effen(128, 128, 255) };
      beeld('detail_' + n + (mobiel ? '_m' : '') + '_' + soort + (soort === 'k' ? '.webp' : '.jpg')).then(b => { const t = new THREE.Texture(b); t.flipY = false; if (z) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; U.value = t; }).catch(e => console.warn('fototextuur detail', n, e.message || e));
    }
    return SH;
  }
  function haak(m, sleutel, pas) {
    if (!m || m.userData.fotoHaak || uit || mobiel) return; m.userData.fotoHaak = true;
    const oud = m.__luVoor || m.onBeforeCompile, oudS = m.__luSleutel || m.customProgramCacheKey;
    m.onBeforeCompile = (s, R) => { if (oud) oud.call(m, s, R); pas(s); };
    m.customProgramCacheKey = () => (oudS ? oudS.call(m) : '') + sleutel; m.needsUpdate = true;
  }
  const zet = (tekst, paren) => { for (const [a] of paren) if (!tekst.includes(a)) return null; for (const [a, b] of paren) tekst = tekst.replace(a, () => b); return tekst; };
  // stuc (so 5 en 8): de grove laag zwak houden, sterker geeft wolken als schimmel op witte muren. Geen //-commentaar in de GLSL hieronder: dat slikt de rest van de regel in.
  const gevel = m => haak(m, 'fotogevel1', s => {
    const f = zet(s.fragmentShader, [
      ['vec3 gevelkleur(){', `uniform sampler2D fotoSk,fotoSn,fotoTk,fotoTn;
    vec3 gevelkleur(){ vec2 fP=vU,fX=dFdx(fP),fY=dFdy(fP),fn=vec2(0.);float fdicht=1.-smoothstep(.006,.05,max(length(fX),length(fY)));`],
      ['if(so==4){c*=mix(.8,1.,st)*(1.+v*.06+fijn*.1);}', `vec2 fQ=so==3?fP.yx:fP,fqx=so==3?fX.yx:fX,fqy=so==3?fY.yx:fY;
        // een echte steen uit de atlas (4 x 12), precies in het vak van deze steen; boven in het plaatje = boven op de muur
        vec2 cel=vec2(floor(id*4.),floor(fract(id*57.31)*12.)),sch_=vec2(.92/(4.*lb),-.86/(12.*bh)),uvS=(cel+vec2(.5+(fx-.5)*.92,.5-(fy-.5)*.86))/vec2(4.,12.);
        vec3 huidS=textureGrad(fotoSk,uvS,fqx*sch_,fqy*sch_).rgb*2.,mort=texture2D(fotoTk,fQ*.9).rgb*2.;
        fn=(textureGrad(fotoSn,uvS,fqx*sch_,fqy*sch_).rg*2.-1.)*(1.-max(ver,ver2))*step(.5,st);
        huidS=mix(vec3(1.),huidS,1.-.75*max(ver,ver2));mort=mix(vec3(1.),mort,fdicht);
        if(so==4){c*=mix(.8,1.,st)*(1.+v*.06+fijn*.1)*mix(vec3(1.),vec3(dot(huidS,vec3(.3,.6,.1))),.22)*mix(vec3(1.),mort,.55);}`],
      ['c=mix(vk*.92,b*1.05,st);}', 'float rood=smoothstep(.04,.23,b.r-max(b.g,b.b));b=mix(b,vec3(dot(b,vec3(.30,.59,.11))),.16*rood);c=mix(vk*.92*mort,b*1.05*huidS,st);}'],
      ['if(so==3)gvN=gvN.yx;', 'gvN+=fn*.9;if(so==3)gvN=gvN.yx;'],
      ['else if(so==5||so==8){c*=1.+groot*(so==8?.3:.1)+mid*.09+fijn*.28;gvN=vec2(g3.a-.5,g3.b-.5)*.5*dicht;', `else if(so==5||so==8){c*=1.+groot*(so==8?.3:.1)+mid*.09+fijn*.12;c*=mix(vec3(1.),texture2D(fotoTk,fP).rgb*2.,fdicht*.7)*mix(vec3(1.),texture2D(fotoTk,fP*.23+.41).rgb*2.,.14); gvN=vec2(g3.a-.5,g3.b-.5)*.5*dicht+(texture2D(fotoTn,fP).rg*2.-1.)*vec2(1.,-1.)*fdicht*.8;`]
    ]);
    if (f) { s.fragmentShader = f; Object.assign(s.uniforms, huid()); }
  });
  const dak = m => haak(m, 'fotodak1', s => {
    const f = zet(s.fragmentShader, [
      ['float hashD(vec2 p){', 'uniform sampler2D fotoPk,fotoPn,fotoTk;vec2 fotoN=vec2(0.);\nfloat hashD(vec2 p){'],
      ['k*=mix(1.,.86+.28*r,1.-smoothstep(.25,.9,w));k*=dT.b*2.; }', `float terracotta=smoothstep(.045,.22,k.r-max(k.g,k.b));k*=mix(vec3(1.),vec3(.82,.77,.89),terracotta);k*=.92*mix(1.,.9+.2*r,1.-smoothstep(.25,.9,w));k*=dT.b*2.;
    // elke pan de huid van een echte pan (atlas 5 x 3), met verwering in grote vlekken over het dakvlak
    vec2 tc=c+vec2(l==3||l==4?.5*mod(floor(c.y),2.):0.,0.),ti=floor(tc),tf=tc-ti;float r2=hashD(ti+17.3),ver=smoothstep(.25,.9,w);
    vec2 cel=vec2(floor(r2*5.),floor(fract(r2*7.7)*3.)),sch_=celD[l].xy*.9*vec2(.2,-1./3.),uvP=(cel+vec2(.05+.9*tf.x,.95-.9*tf.y))/vec2(5.,3.);
    vec3 huidP=textureGrad(fotoPk,uvP,gx*sch_,gy*sch_).rgb*2.;k*=mix(vec3(1.),huidP,.9-.6*ver);
    fotoN=(textureGrad(fotoPn,uvP,gx*sch_,gy*sch_).rg*2.-1.)*(1.-ver);
    vec2 me=dp*celD[l].zw;float vl=texture2D(fotoTk,me*.19+.13).g*2.-1.,vm=texture2D(fotoTk,me*.67+.71).g*2.-1.;k*=1.+.55*vl+.25*vm;k=mix(k,vec3(dot(k,vec3(.3,.6,.1)))*vec3(.82,.88,.66),clamp((-vl-.06)*2.2,0.,.4)); }`],
      ['vec2 q=dT.rg*2.-1.;', 'vec2 q=dT.rg*2.-1.+fotoN*.6;']
    ]);
    if (f) { s.fragmentShader = f; Object.assign(s.uniforms, huid()); }
  });
  const api = {
    zetToneel(s) { toneel = s; aantal = -1; },
    start(m) { mobiel = m; if (!klok && !uit) klok = setInterval(ronde, 120); },
    gevel, daken(scene) { if (uit || mobiel) return; for (const o of scene.children) if (o.name === 'dak' && o.material) dak(o.material); },
    uit, beeld, stand: () => ({ klaar, loopt, fout })
  };
  return api;
})();
self.FOTO = FOTO;
function maakMaterialen(mobiel) {
  if (TEX.hulp) TEX.hulp.GLSL = TEX_GLSL;
  FOTO.start(mobiel);
  const UN = { ruis: { value: TEX.vuil } }, g = x => x.toFixed(4), v4 = e => `vec4(${e.map(x => x.toFixed(6)).join(',')})`, v2 = e => `vec2(${g(e[1])},${g(e[2])})`;
  // vlek = sterkte van de verkleuring, voet = vuil volgens het attribuut 'voet' (hoogte boven de grond), schaal = fijnheid van de vlekken
  // wand = maat van de tegel in meters als uv langs een muur of dakvlak loopt (dan lopen strepen echt omlaag); 0 = plek op de kaart
  // voeg = hoe grijs de voeg blijft, streep = regenstrepen, nat = vochtige plekken, mos = groen in de voegen, groen = kleurverloop van blad
  const verrijk = (m, { vlek = .16, voet = false, schaal = .021, wand = 0, voeg = 0, streep = 0, nat = 0, mos = 0, groen = 0, vast = false } = {}) => {
    const ro = !vast && m.map && m.map.userData && m.map.userData.rooster, e = ro && ro.some(x => x) ? ro : null, vo = !vast && m.map && m.map.userData && m.map.userData.vorm;
    m.onBeforeCompile = s => {
      s.uniforms.ruisK = UN.ruis;
      const mu = m.map && m.map.userData; s.uniforms.fotoRu = mu ? mu.fotoRu || (mu.fotoRu = { value: 0 }) : { value: 0 }; // 1 = blauw van de normalmap is de ruwheid van de foto
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + (voet ? 'attribute float voet;varying float vVoet;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>
        {vec4 w=vec4(position,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        vWp=(modelMatrix*w).xyz;}` + (voet ? 'vVoet=voet;' : ''));
      const plek = wand ? `vec2 vp=vMapUv*${g(wand)}+vWp.xz*.013;` : 'vec2 vp=vWp.xz+vWp.y*vec2(.71,.43);';
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform sampler2D ruisK;uniform float fotoRu;vec4 vuA,vuB,rlT;float dikte,fotoR=1.;' + (voet ? 'varying float vVoet;' : '') + (e ? TEX_GLSL : '')).replace('#include <map_fragment>', `
        ${plek}
        vuA=texture2D(ruisK,vp*${g(schaal * 1.37)});vuB=texture2D(ruisK,vp*${g(schaal * 9.7)}+.37);
        rlT=vec4(.5,.5,1.,1.);
        #ifdef USE_MAP
          vec2 uvP=vMapUv;
          ${vo ? `vec2 ux=dFdx(uvP),uy=dFdy(uvP);float ver=smoothstep(.28,.6,max(length(ux*${v2(vo)}),length(uy*${v2(vo)})));vec4 kl=vec4(0.); // ver = steen kleiner dan ca. 2 pixels
          if(ver<1.){vec3 st=andereSteen(uvP,${v4(vo)});uvP+=st.xy;kl=textureGrad(map,uvP,ux,uy);kl.rgb*=.95+.1*st.z;}
          if(ver>0.)kl=mix(kl,gevarieerd(map,vMapUv,${v4(e)},vuA.a*.8+vuA.r*.2),ver);
          diffuseColor*=kl;` : `diffuseColor*=${e ? `gevarieerd(map,uvP,${v4(e)},vuA.a*.8+vuA.r*.2)` : 'texture2D(map,uvP)'};`}
          #ifdef USE_NORMALMAP
            rlT=${vo ? 'textureGrad(normalMap,uvP,ux,uy)' : 'texture2D(normalMap,uvP)'};
          #endif
        #endif
        if(fotoRu>.5){fotoR=.62+.55*rlT.b;vec2 nn=rlT.xy*2.-1.;rlT.b=sqrt(max(.05,1.-dot(nn,nn)))*.5+.5;}
        dikte=clamp(rlT.a*2.-1.,0.,1.); // 0 = voeg, 1 = bovenkant`).replace('#include <color_fragment>', `
        #ifdef USE_COLOR
          vec3 eigen=vColor.rgb;
          ${voeg ? `{float l=dot(eigen,vec3(.2126,.7152,.0722));eigen=mix(eigen,vec3(1.,.965,.9)*mix(l,.3,.6),clamp((.74-dikte)*2.2,0.,1.)*${g(voeg)}*(1.-smoothstep(.42,.7,l)));}` : ''}
          diffuseColor.rgb*=eigen;
        #endif
        {
          float groot=vuA.r-.5,klein=vuB.r-.5;
          diffuseColor.rgb*=1.+${g(vlek * 1.5)}*groot+${g(vlek * .9)}*klein+${g(vlek * .5)}*(vuB.b-.5);
          diffuseColor.rgb*=1.+vec3(1.,.1,-1.)*${g(vlek * .42)}*(vuA.a-.5+.5*(vuB.a-.5));
          ${groen ? `diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.28,1.1,.72),vec3(.78,.93,.86),vuA.a),${g(groen)});` : ''}
          ${mos ? `{float t=(1.-smoothstep(.3,.62,dikte))*smoothstep(.42,.72,vuA.r*.6+vuB.a*.4)*${g(mos)};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.1,.036)*(.7+.8*vuB.b),t);}` : ''}
          ${nat ? `{float t=smoothstep(.56,.8,vuA.r*.7+vuB.r*.3)*${g(nat)};diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.66,.69),t);}` : ''}
          ${streep ? `{float t=smoothstep(.5,.8,vuB.g)*smoothstep(.36,.66,vuA.r+.25*klein)*${g(streep)};diffuseColor.rgb*=mix(vec3(1.),vec3(.7,.71,.68),t);}` : ''}
          ${voet ? `{float h=vVoet+.5*klein+.35*groot;
            float t=1.-smoothstep(-.05,.5,h);diffuseColor.rgb*=mix(vec3(1.),vec3(.7,.66,.6),t*.85); // opgespat vuil
            t=(1.-smoothstep(.1,1.5,vVoet+1.6*klein))*smoothstep(.44,.72,vuA.a*.65+vuB.a*.35);diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.84,.62),t*.8); // groene aanslag
            diffuseColor.rgb*=mix(.74,1.,smoothstep(0.,.09,vVoet));}` : ''}
        }`).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'rlT'))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*fotoR+.3*(vuB.r-.5)+.22*(vuA.r-.5)+.25*(1.-dikte),.08,1.);');
    }; m.customProgramCacheKey = () => ['v3', vlek, voet, schaal, wand, voeg, streep, nat, mos, groen, e, vo].join('_'); return m;
  };
  const L = (naam, o = {}, v = {}) => verrijk(new THREE.MeshLambertMaterial({ map: TEX[naam], normalMap: TEX[naam + 'N'], vertexColors: true, ...o }), v);
  // met glans: op de computer een fysiek materiaal (spiegelt de lucht), op de telefoon een goedkope zonglans
  const G = (naam, ruw, o = {}, v = {}) => { const map = naam ? { map: TEX[naam], normalMap: TEX[naam + 'N'] } : {}, metaal = o.metalness || 0; if (mobiel) { delete o.metalness; const s = (1 - ruw) * .3; return verrijk(new THREE.MeshPhongMaterial({ ...map, vertexColors: true, shininess: 4 + 60 * (1 - ruw) ** 2, specular: new THREE.Color(s, s, s), ...o }), v); } return verrijk(new THREE.MeshStandardMaterial({ ...map, vertexColors: true, roughness: ruw, metalness: metaal, ...o }), v); };
  const D = { side: THREE.DoubleSide }, STRAAT = { vlek: .16, nat: .5, mos: .4 }, LOS = { vlek: .2, nat: .4 };
  const MUUR = { voet: true, vlek: .13, schaal: .05, wand: 1.76, voeg: .85, streep: .3 }, PAN = { vlek: .22, schaal: .05, wand: 2.4, streep: .5 };

  // Materialen worden pas gemaakt (en hun texturen pas getekend) als iemand ze opvraagt.
  const M = {}, lui = lijst => { for (const [naam, f] of Object.entries(lijst)) Object.defineProperty(M, naam, { configurable: true, enumerable: true, get() { const v = f(); Object.defineProperty(M, naam, { value: v, writable: true, configurable: true, enumerable: true }); return v; }, set(v) { Object.defineProperty(M, naam, { value: v, writable: true, configurable: true, enumerable: true }); } }); };
  // de gevels hebben een eigen materiaal (mod_gevels.js zet het hier neer): daar de huid van echte stenen in
  Object.defineProperty(M, 'gevelmuur', { configurable: true, enumerable: false, get: () => undefined, set(v) { Object.defineProperty(M, 'gevelmuur', { value: v, writable: true, configurable: true, enumerable: true }); FOTO.gevel(v); } });
  lui({
    // muren
    muur: () => L('steen', {}, MUUR), muurtje: () => L('steen', { ...D }, { vlek: .14, schaal: .05, voeg: .85, nat: .5 }),
    steen_wild: () => L('steen_wild', {}, MUUR), steen_oud: () => L('steen_oud', {}, { ...MUUR, voeg: .25, streep: .6, vlek: .1 }), stuc: () => L('stuc', {}, { voet: true, vlek: .08, schaal: .05, wand: 3, streep: .5 }),
    plank: () => L('hout', {}, { voet: true, vlek: .16, schaal: .06, wand: 1.7, streep: .3 }), rabat: () => L('rabat', {}, { voet: true, vlek: .09, schaal: .06, wand: 1.5, streep: .35 }), damwand: () => G('damwand', .5, {}, { voet: true, vlek: .07, schaal: .05, wand: 1.2, streep: .4 }),
    glad: () => G(null, .55, { ...D }, { vlek: .06 }), hout: () => L('hout', {}, { vlek: .18, schaal: .06 }), vlonder: () => L('vlonder', {}, { vlek: .2, schaal: .05, nat: .4 }),
    // daken
    pan: () => G('pan', .78, { ...D }, PAN), pan_vlak: () => G('pan_vlak', .7, { ...D }, PAN), leien: () => G('leien', .55, { ...D }, { ...PAN, wand: 2 }), plat: () => L('plat', {}, { vlek: .24, nat: .8 }), golf: () => L('golf', { ...D }, { vlek: .2, schaal: .05, wand: 1.2, streep: .6 }),
    zink: () => G('zink', .42, { ...D, metalness: .35 }, { vlek: .12, schaal: .05 }), paneel: () => new THREE.MeshPhongMaterial({ map: TEX.paneel, vertexColors: true, shininess: 90, specular: '#667' }),
    // grond
    asfalt: () => L('asfalt', {}, { vlek: .2, nat: .6 }), klinker: () => L('klinker', {}, STRAAT), betonsteen: () => L('betonsteen', {}, STRAAT), tegel: () => L('tegel', {}, STRAAT), tegel_half: () => L('tegel_half', {}, STRAAT), perron: () => L('tegel', {}, { ...STRAAT, mos: .4 }), flagstone: () => L('flagstone', {}, STRAAT), grasklinker: () => L('grasklinker', {}, { vlek: .18, nat: .4 }),
    beton: () => L('beton', {}, { vlek: .2, schaal: .04, nat: .5 }), grind: () => L('grind', {}, LOS), ballast: () => L('ballast', {}, LOS), gras: () => L('gras', {}, { vlek: .2, groen: .55 }), kunstgras: () => L('kunstgras', {}, { vlek: .1 }), aarde: () => L('aarde', {}, LOS), akker: () => L('akker', {}, { ...LOS, vast: true }), schors: () => L('schors', {}, LOS), zand: () => L('zand', {}, LOS), kunststof: () => L('kunststof', {}, { vlek: .12 }),
    heg: () => L('heg', {}, { vlek: .3, schaal: .11, groen: .5 }), metaal: () => G(null, .36, { metalness: .56 }, { vlek: .1, schaal: .076 }), nummer: () => new THREE.MeshLambertMaterial({ map: TEX.nummer, vertexColors: true }),
    // glas en water spiegelen de echte omgeving (userData.glas: zie lucht_shaders.js); specularMap = masker waar ruit zit
    water: () => new THREE.MeshPhongMaterial({ color: '#23291f', normalMap: TEX.waterN, normalScale: new THREE.Vector2(.16, .16), shininess: 200, specular: '#222', userData: { glas: { kracht: 1, water: 1 } } }),
    etalageruit: () => new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.32,depthWrite:false,userData:{glas:{kracht:2.23,golf:.003}}}),
    winkelglas: () => new THREE.MeshLambertMaterial({vertexColors:true,userData:{glas:{kracht:1.04,golf:.003}}}),
    glas: () => new THREE.MeshLambertMaterial({ map: TEX.kozijn, vertexColors: true, specularMap: TEX.kozijnGlas, userData: { glas: { kracht: 1, golf: .012 } } }), licht: () => new THREE.MeshLambertMaterial({ map: TEX.kozijn, vertexColors: true, specularMap: TEX.kozijnGlas, userData: { glas: { kracht: 1, golf: .012 } }, emissiveMap: TEX.kozijnLicht, emissive: 0xffffff, emissiveIntensity: 0 })
  });
  // tint, tegelmaat in meters (breedte van de textuur; TEX.naam.userData.maat = zelfde getal)
  const TINT = { gras: '#e6f2dc', weide: '#eef0cf', oever: '#e6e2c0', heester: '#c9b79e', bos: '#a4937e', erf: '#ebf1df', fruit: '#eaf0d6', riet: '#e2d3a2', ballast: '#f2ece6', grasklinker: '#f4f6ec', sloot: '#c9c7a4' }, NAAR = { weide: 'gras', oever: 'gras', heester: 'aarde', bos: 'aarde', erf: 'gras', fruit: 'gras', riet: 'gras', sloot: 'gras' };
  const MAAT = { asfalt: 3, klinker: 1.6, betonsteen: 1.6, tegel: 1.5, tegel_half: 1.8, perron: 1.5, beton: 3, grind: 1.8, ballast: 1.8, grasklinker: 1.6, gras: 4.2, aarde: 3, akker: 8, schors: 1.4, zand: 2.4, kunststof: 2, water: 9, steen: 1.76, steen_oud: 1.76, steen_wild: 1.76, stuc: 3, vlonder: 1.45, rabat: 1.5, zink: 2.4, leien: 2, flagstone: 2.4, kunstgras: 2, hout: 1.7, heg: 1.4, pan: 2.4, pan_vlak: 2.4, plat: 4, damwand: 1.2, golf: 1.2 };

  return { M, L, TINT, NAAR, MAAT, verrijk };
}
