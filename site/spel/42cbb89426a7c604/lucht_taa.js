// RUSTIG BEELD: alles tegen flikkeren. Hoort bij LICHT (lucht_na.js roept LUCHT_TAA.maak aan); verder hoeft geen module iets te doen.
//  1. In alle materialen (computer en telefoon): blad en gras wiegen langzaam, trillen houdt op zodra een blaadje kleiner is dan ca. 3 pixels;
//     glans wordt doffer waar het relief kleiner is dan een pixel; het korrelpatroon van overgangen wisselt per beeld, zodat stap 2 er een egaal verloop van maakt.
//  2. Alleen op de computer: elk beeld wordt een deel van een pixel verschoven getekend (8 plekken, Halton) en gemengd met het vorige beeld, dat via de dieptekaart op de goede plek
//     wordt gelegd. Het oude beeld mag alleen kleuren houden die nu ook in de buurt voorkomen, zodat auto's, vogels en blad geen spoor achterlaten.
//     Staat de camera stil, dan wordt elk punt vergeleken met 8 beelden geleden (zelfde verschuiving): gelijk = muurvast, anders = er beweegt iets.
// Bij #test (losse beelden) rekent LICHT.teken in een keer 8 deelbeelden uit: meteen scherp en af, en elke keer hetzelfde.
// Proberen in de console: LUCHT_TAA.aan = false | LUCHT_TAA.rust en .vaart (verscherping bij stilstaan en bij bewegen) | LUCHT_TAA.stof (het materiaal dat mengt) | LUCHT_TAA.wis() | LUCHT_TAA.los = false (in #test: net zo mengen als tijdens het lopen).
'use strict';
const LUCHT_TAA = (() => {
  const v = value => ({ value }), mobiel = LUCHT.mobiel, TEST = /test/.test(location.hash);
  const U = { luRuis: v(0), luFijn: v(new THREE.Vector2(0, 1)), luBlad: v(.34), luHoog: v(innerHeight * Math.min(devicePixelRatio || 1, mobiel ? 1.6 : 2) * .5) }; // [verschuiving van het korrelpatroon, texturen scherper aflezen (mip-verschuiving en maal afgeleiden), halve beeldhoogte in pixels]
  addEventListener('resize', () => { U.luHoog.value = innerHeight * Math.min(devicePixelRatio || 1, mobiel ? 1.6 : 2) * .5; });
  const uit = { U, aan: true, los: TEST, wis() { uit.schoon = true; }, schoon: true, spreiding: .8, // spreiding = hoe ver de deelbeelden uit elkaar liggen (in pixels), scherp = verscherping die lucht_na.js nu gebruikt (tussen rust en vaart in), fijn = mip-verschuiving van de texturen
    scherp: -.18, rust: -.18, vaart: -.21, fijn: -.5 };

  // ---------- 1. materialen: bovenop wat de module zelf en lucht_shaders.js al met de shader doen
  const WIND = .4, KRACHT = .62; // tempo en uitslag van de wind t.o.v. wat in mod_groen.js staat
  const gemist = new Set(), mis = n => { if (!gemist.has(n)) { gemist.add(n); console.warn('lucht_taa: regel niet gevonden, ' + n); } };
  const RUIS = /fract\(52\.9829189\*fract\(dot\(gl_FragCoord\.xy,vec2\(\.06711056,\.00583715\)\)\)\)/g;
  // Computer: texturen iets scherper aflezen dan normaal; over 8 verschoven beelden gemiddeld is dat precies goed, zonder zou het beeld vager worden dan het hoort.
  // Telefoon (mengt geen beelden): dichtbij niets veranderen, voorbij 12 m juist geleidelijk gladder
  const leesFijn = f => { // geeft texture2D(x, y) een derde waarde mee (mip-verschuiving); aanroepen die er al een hebben blijven staan
    let r = '', i = 0; for (;;) { const k = f.indexOf('texture2D(', i); if (k < 0) return r + f.slice(i); let d = 0, n = 1, j = k + 9; for (; j < f.length; j++) { const c = f[j]; if (c === '(') d++; else if (c === ')') { if (!--d) break; } else if (c === ',' && d === 1) n++; } const binnen = leesFijn(f.slice(k + 10, j)); r += f.slice(i, k) + 'texture2D(' + binnen + (n === 2 ? ',luMip)' : ')'); i = j + 1; } };
  const FIJN = ['map_fragment', 'normal_fragment_maps', 'roughnessmap_fragment', 'specularmap_fragment', 'emissivemap_fragment'];
  function rustig(m, s) {
    let a = s.vertexShader, f = s.fragmentShader;
    if (m.blending === THREE.CustomBlending && m.blendAlpha > 0 && m.blendAlpha < 1) U.luBlad.value = m.blendAlpha; // planten hebben een vaste alfa in het tussenbeeld: daaraan is blad te herkennen
    if (!mobiel && m.blending === THREE.AdditiveBlending && m.transparent) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; } // lampschijn telt licht op maar moet van de alfa afblijven, anders lijkt een lamp te bewegen
    if (a.includes('uniform vec4 gWind;')) { // planten uit mod_groen.js
      s.uniforms.luHoog = U.luHoog; const tril = '*(eig.w*gWind.y*.014/iH';
      if (a.includes('eig.w*gWind.y')) { if (a.includes(tril)) a = a.replace(tril, '*(eig.w*gWind.y*.009/iH*smoothstep(3.,8.,.05*luHoog*projectionMatrix[1][1]/max(gd,.3))'); else mis('trillend blad in mod_groen.js'); } // een blaadje is ca. 5 cm
      a = a.replace(/gWind\.x/g, `(gWind.x*${WIND.toFixed(3)})`).replace(/gWind\.y/g, `(gWind.y*${KRACHT.toFixed(3)})`).replace('uniform vec4 gWind;', 'uniform vec4 gWind;uniform float luHoog;');
    }
    if (a.includes('sin(uT*1.3+q.x*.31+q.z*.23)')) a = a.replace('sin(uT*1.3+q.x*.31+q.z*.23)', 'sin(uT*.55+q.x*.31+q.z*.23)*.6'); // bomenrijen in de polder
    if (RUIS.test(f) && !f.includes('vec3 onw(')) { // (niet in het ontwikkelen zelf: dat komt na het mengen)
      RUIS.lastIndex = 0; f = 'uniform float luRuis;\n' + f.replace(RUIS, 'fract(52.9829189*fract(dot(gl_FragCoord.xy+luRuis,vec2(.06711056,.00583715))))'); s.uniforms.luRuis = U.luRuis; } RUIS.lastIndex = 0;
    if (!m.isShaderMaterial && !m.isMeshDepthMaterial && !f.includes('luMip')) { for (const n of FIJN) f = f.replace(`#include <${n}>`, () => THREE.ShaderChunk[n]);
      if (/texture2D\(|textureGrad\(/.test(f)) { f = (mobiel ? '#define luMip (.8*smoothstep(12.,60.,1./gl_FragCoord.w))\n#define luMaal exp2(luMip)\n' : 'uniform vec2 luFijn;\n#define luMip luFijn.x\n#define luMaal luFijn.y\n') + '#define textureGrad(t,u,a,b) textureGrad(t,u,(a)*luMaal,(b)*luMaal)\n' + leesFijn(f); s.uniforms.luFijn = U.luFijn; } }
    // wat rijdt of vliegt (vlag luBew, zie beweging() hieronder) krijgt alfa 2 in het tussenbeeld: daar rekent stap 2 niet met het vorige beeld
    if (!mobiel && (m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial) && !a.includes('attribute vec4 eig;') && /void main\(\)\s*{/.test(a) && f.includes('#include <dithering_fragment>')) {
      a = a.replace(/void main\(\)\s*{/, 'attribute float luBew;varying float vLuBew;\nvoid main() {\nvLuBew=luBew;'); f = 'varying float vLuBew;\n' + f.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      #if defined( OPAQUE ) && defined( LU_LICHT )
        if(vLuBew>.5&&luNa>.5)gl_FragColor.a=2.;
      #endif`); }
    // glans: verschilt de normaal veel van pixel tot pixel, dan is het relief te fijn om te zien en hoort de glans breder en zwakker te zijn (Kaplanyan en Tokuyoshi)
    if (m.isMeshStandardMaterial) f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      {vec3 na=dFdx(normal),nb=dFdy(normal);float r=material.roughness*material.roughness;material.roughness=sqrt(sqrt(clamp(r*r+min(.5*(dot(na,na)+dot(nb,nb)),.3),0.,1.)));}`);
    else if (m.isMeshPhongMaterial) f = f.replace('#include <lights_phong_fragment>', `#include <lights_phong_fragment>
      {vec3 na=dFdx(normal),nb=dFdy(normal);material.specularShininess/=1.+material.specularShininess*min(.25*(dot(na,na)+dot(nb,nb)),.2);}`);
    s.vertexShader = a; s.fragmentShader = f;
  }
  { const P = THREE.Material.prototype, d = Object.getOwnPropertyDescriptor(P, 'onBeforeCompile'); Object.defineProperty(P, 'onBeforeCompile', { configurable: true, set: d.set, get() { const m = this, g = d.get.call(m); return (s, R) => { g(s, R); rustig(m, s); }; } }); }

  // ---------- 2. beelden mengen
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const PLEK = Array.from({ length: 8 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]); { const g = [0, 1].map(k => PLEK.reduce((s, p) => s + p[k], 0) / 8); for (const p of PLEK) { p[0] -= g[0]; p[1] -= g[1]; } } // gemiddeld precies in het midden, dan verschuift het beeld niet

  // Welke auto's, fietsers, vogels en treinstellen bewogen sinds het vorige beeld? Per ding een vlag, zonder dat de modules iets hoeven te melden: om de 30 beelden kijken wat er ooit verplaatst,
  // daarna alleen die nalopen. De volgorde in een voorraad wisselt, dus vergelijken op plek: stond er precies hier al een, dan staat hij stil.
  const plek = new WeakMap(); let kand = [], keer = 0;
  const vlag = (o, n) => { let q = o.geometry.attributes.luBew; if (!q || q.count < n) { q = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage); o.geometry.setAttribute('luBew', q); } return q; };
  function beweging(scene) {
    if (--keer < 0) { keer = 30; kand = []; scene.traverse(o => { if (!o.isMesh || o.userData.groen || o.material.isShaderMaterial) return; let p = plek.get(o);
      if (o.isInstancedMesh) { if (o.instanceMatrix.count > 1500) return; if (!p) plek.set(o, p = { v: o.instanceMatrix.version, s: new Set(), n: 0, w: 0 }); else if (p.w || o.instanceMatrix.version !== p.v) { p.w = 1; kand.push(o); } }
      else { const e = o.matrixWorld.elements; if (!p) plek.set(o, p = { x: e[12], y: e[13], z: e[14], w: 0 }); else if (p.w || p.x !== e[12] || p.y !== e[13] || p.z !== e[14]) { p.w = 1; kand.push(o); } } }); }
    for (const o of kand) { const p = plek.get(o);
      if (!o.isInstancedMesh) { const e = o.matrixWorld.elements, b = p.x !== e[12] || p.y !== e[13] || p.z !== e[14] ? 1 : 0, q = vlag(o, 1); if (q.array[0] !== b) { q.array[0] = b; q.needsUpdate = true; } p.x = e[12]; p.y = e[13]; p.z = e[14]; continue; }
      const M = o.instanceMatrix; if (M.version === p.v && !p.n) continue; p.v = M.version; const a = M.array, q = vlag(o, M.count), s = new Set(), n = Math.min(o.count, M.count); let ander = false; p.n = 0;
      for (let i = 0; i < n; i++) { const k = i * 16, c = a[k + 12] * 1009.7 + a[k + 14] * 7.31e6 + a[k + 13] * 13.77, b = p.s.size && !p.s.has(c) ? 1 : 0; s.add(c); p.n += b; if (q.array[i] !== b) { q.array[i] = b; ander = true; } }
      p.s = s; if (ander) q.needsUpdate = true; }
  }

  uit.beweging = beweging;
  // gereedschap uit lucht_na.js: mat(uniforms, shader), doel(b, h) en pas(materiaal, doel)
  uit.maak = (R, { mat, doel, pas }) => {
    const T = { beeld: v(null), vorig: v(null), diep: v(null), ao: v(null), px: v(new THREE.Vector2()), schok: v(new THREE.Vector2()), nabij: v(new THREE.Vector2()), proj: v(new THREE.Vector4()), naar: v(new THREE.Matrix4()), blad: U.luBlad, stuur: v(new THREE.Vector4()), fase: v(null), monster: v(new THREE.Vector2()) };
    const IN = `uniform sampler2D beeld,ao;
      // rekenen in samengedrukt licht (anders wint een felle glinstering het van alle andere beelden) en in helderheid plus twee kleurverschillen
      vec3 in_(vec3 c){c=max(c,0.);c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
      vec3 punt(vec4 k,float o){float a=k.a>.95?.45:clamp((k.a-.01)/.9,0.,1.);return in_(k.rgb*mix(1.,o*o*.35+o*.65,a));} // omgevingsschaduw hoort erbij voor het mengen, dan wordt die ook rustig
      `;
    // Staat de camera stil, dan komt elke verschuiving om de 8 beelden terug. Van elke verschuiving bewaren we de helderheid: is een punt precies gelijk aan 8 beelden geleden,
    // dan beweegt daar niets en is elk verschil met het vorige beeld alleen die verschuiving. Zo blijven draden, lijnen van zonnepanelen en lampjes muurvast, en valt echte beweging meteen op.
    const F = mat(T, IN + `void main(){uit=vec4(sqrt(punt(texelFetch(beeld,ivec2(gl_FragCoord.xy),0),textureLod(ao,vU,0.).r).x),0.,0.,1.);}`);
    const M = mat(T, IN + `uniform sampler2D vorig,fase;uniform highp sampler2D diep;uniform vec2 px,schok,nabij,monster;uniform vec4 proj,stuur;uniform mat4 naar;uniform float blad;
      vec3 terug(vec3 y){float t=y.x-y.z;vec3 c=clamp(vec3(t+y.y,y.x+y.z,t-y.y),0.,.995);return c/(1.-max(c.r,max(c.g,c.b)));}
      float zz(float d){return nabij.x*nabij.y/(nabij.y-d*(nabij.y-nabij.x));}
      float trede(float z){return clamp(log2(max(z,.1)*10.)*8.,0.,126.);} // afstand in stappen van 9 procent
      // Het vorige beeld aflezen op een plek tussen de pixels. Dat gebeurt elk beeld opnieuw, dus een kleine fout stapelt op: een kubische aflezing (4 punten) maakt het beeld
      // bij lopen vager of schuift het ongemerkt een halve pixel op. Daarom Lanczos met 6 punten, met het zwaartepunt precies op de goede plek; in 13 keer lezen.
      vec3 oud(vec2 S){vec2 b=floor(S-.5)+.5,f=S-b,w[6],som=vec2(0.),mid=vec2(0.);
        for(int i=0;i<6;i++){vec2 x=max(abs(f-float(i-2)),1e-3)*3.14159265;w[i]=3.*sin(x)*sin(x/3.)/(x*x);som+=w[i];mid+=w[i]*float(i-2);}
        vec2 e=f-mid/som;for(int i=0;i<6;i++)w[i]/=som;w[3]+=e;w[2]-=e;vec2 m=w[2]+w[3],c=(b+w[3]/m)*px;vec4 k=vec4(textureLod(vorig,c,0.).rgb,1.)*m.x*m.y;
        for(int i=0;i<6;i++){if(i==2||i==3)continue;vec2 q=(b+float(i-2))*px;k+=vec4(textureLod(vorig,vec2(q.x,c.y),0.).rgb,1.)*w[i].x*m.y+vec4(textureLod(vorig,vec2(c.x,q.y),0.).rgb,1.)*m.x*w[i].y;
          if(i==1||i==4){vec2 r=(b.yy+vec2(-1.,2.))*px.y;k+=vec4(textureLod(vorig,vec2(q.x,r.x),0.).rgb,1.)*w[i].x*w[1].y+vec4(textureLod(vorig,vec2(q.x,r.y),0.).rgb,1.)*w[i].x*w[4].y;}}
        return max(k.rgb/k.a,0.);}
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy),mx=textureSize(beeld,0)-1;
        float kern=stuur.z+stuur.w>.5?6.:12.,o=textureLod(ao,vU,0.).r,som=0.,s2=0.;vec3 nu=vec3(0.),laag=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float d0=1.,dn=2.,df=0.,bl=0.,bw=0.,dv=0.,dd[9];vec2 on=vec2(0.);
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(p+ivec2(x,y),ivec2(0),mx);vec4 k=texelFetch(beeld,q,0);
          if(k.a>1.05)bw=1.;vec3 c=punt(k,o);if(stuur.z>8.5){float v=texelFetch(fase,q,0).r;dv+=abs(punt(k,textureLod(ao,(vec2(q)+.5)*px,0.).r).x-v*v);}
          if(abs(k.a-blad)<.004)bl+=x==0&&y==0?4.:1.;vec2 v=vec2(x,y)-schok;float r=dot(v,v),w=exp(-kern*r),g=exp(-.9*r);nu+=c*w;som+=w;laag+=c*g;s2+=g;m1+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);
          float d=texelFetch(diep,q,0).r;dd[y*3+x+4]=d;if(d<dn){dn=d;on=vec2(x,y);}df=max(df,d);}
        d0=dd[4];nu=clamp(nu/som,lo,hi);laag/=s2;m1/=9.;m2=sqrt(max(m2/9.-m1*m1,0.));float t0=floor(trede(zz(d0)));
        if(stuur.x<.5){uit=vec4(terug(nu),t0*16.+1.);return;}
        if(stuur.w>.5){vec4 h=texelFetch(vorig,p,0);uit=vec4(terug(mix(in_(h.rgb),nu,1./(stuur.y+1.))),t0*16.);return;} // losse beelden: gewoon het gemiddelde
        // waar was dit punt in het vorige beeld? Ligt een buurpunt duidelijk dichterbij, neem dan dat: dan gaan randen heel mee. Op een doorlopend vlak juist niet, anders glijdt de grond weg bij het lopen
        float z=dn>=.99999?1e5:zz(dn),zm=d0>=.99999?1e5:zz(d0);if(z>zm*.93){z=zm;on=vec2(0.);}vec2 u=vU+(on-schok+monster)*px;
        // de diepte is niet midden in de pixel gemeten; op een vlak rekenen we hem daarheen om, anders schuift bijvoorbeeld de grond bij het lopen elk beeld een fractie op
        if(on==vec2(0.)&&d0<.99999){vec2 a=vec2(dd[5],dd[7])-d0,c=d0-vec2(dd[3],dd[1]);z=zz(d0+dot(mix(vec2(0.),mix(a,c,lessThan(abs(c),abs(a))),greaterThan(a*c,vec2(0.))),schok-monster));u=vU;}
        vec4 P=naar*vec4((u*2.-1.)*proj.xy*z,-z,1.);vec2 gaat=P.xy/max(-P.z,1e-4)/proj.zw*.5+.5-u;float snel=length(gaat/px);if(snel<.004){gaat=vec2(0.);snel=0.;}
        vec2 H=vU+gaat;bool weg=P.z>-.01||any(lessThan(H,vec2(0.)))||any(greaterThan(H,vec2(1.)));
        vec2 S=H/px;vec3 h=snel==0.?texelFetch(vorig,p,0).rgb:oud(S); // stilstaand hoeft er niets verschoven te worden
        vec3 l=vec3(0.);for(int i=0;i<4;i++)l+=in_(textureLod(vorig,H+(vec2(i&1,i>>1)-.5)*px*1.1,0.).rgb);l*=.25;h=in_(h);
        ivec2 q=ivec2(floor(S-.5));vec4 g;for(int i=0;i<4;i++)g[i]=texelFetch(vorig,clamp(q+ivec2(i&1,i>>1),ivec2(0),mx),0).a;
        float n=mod(texelFetch(vorig,clamp(ivec2(S),ivec2(0),mx),0).a,16.);
        // stond daar toen iets op een heel andere afstand, dan was dit stukje nog verborgen: opnieuw beginnen
        if(snel>.3){vec4 e=floor(g/16.);float a=trede(-P.z)-2.5,c=trede(df>=.99999?1e5:zz(df))+2.5;if(max(max(e.x,e.y),max(e.z,e.w))<a||min(min(e.x,e.y),min(e.z,e.w))>c)weg=true;}
        for(int i=0;i<4;i++)n=min(n,mod(g[i],16.));
        if(weg||bw>.5||n<.5){uit=vec4(terug(nu),t0*16.+(bw>.5?0.:1.));return;} // bewegende dingen: n = 0 bewaren, dan begint de plek erachter meteen schoon
        // klopt het vervaagde oude beeld met het vervaagde nieuwe, dan is een verschil alleen flikker van iets heel fijns: ruim laten staan. Klopt het niet, dan bewoog er iets: strak begrenzen
        vec3 dl=abs(laag-l);float anders=(dl.x+.5*(abs(dl.y)+abs(dl.z)))/(m2.x*.55+.012),ok=1.-mix(smoothstep(.7,1.9,anders),smoothstep(.8,2.2,anders),min(bl/5.,1.)),stil=1.-smoothstep(.02,.6,snel);
        // 'vast' = 1: dit stukje is hetzelfde als 8 beelden geleden. Dan nooit begrenzen en steeds rustiger mengen
        float vast=stuur.z>8.5&&snel==0.?1.-smoothstep(.12,.7,(dv/9.-.002)/(m2.x*.5+.008)):0.;
        vec3 r=m2*mix(.75,mix(1.25,3.,stil),ok)+mix(.0006,mix(.0015,.006,ok),stil);vec3 e=(h-m1)/r;float k=max(1.,max(abs(e.x),max(abs(e.y),abs(e.z))));vec3 g_=m1+(h-m1)/k;g_=mix(clamp(g_,lo,hi),g_,stil);h=mix(g_,h,vast);
        float al=max(1./(min(n,mix(2.,15.,ok))+1.),mix(.2,.06,stil));al=mix(max(al,.5),al,ok);al=mix(al,1./(n<14.5?n+1.:clamp(stuur.z,15.,63.)+1.),vast);n=mix(min(n,mix(2.,15.,ok)),n,vast);
        uit=vec4(terug(mix(h,nu,al)),t0*16.+min(n+1.,15.)); }`);
    uit.stof = M; let fs = [], stil = 0, gang = 0, d = [], i = 0, w = 0, h = 0, n = 0; const pV = new THREE.Matrix4(), pT = [1, 1], kleur = [0, 0, 0, 0], oud = [0, 0];
    return {
      weg() { for (const q of [...d, ...fs]) q?.dispose(); /* fs begint op een willekeurige plek en kan dus gaten hebben */ d = []; fs = []; w = h = 0; uit.schoon = true; },
      // voor het tekenen: maat, sprongen herkennen; geeft hoeveel deelbeelden er nodig zijn
      begin(cam, b, h_, scene) {
        if (b !== w || h_ !== h) { this.weg(); w = b; h = h_; d = [doel(w, h), doel(w, h)]; } U.luHoog.value = h / 2; if (!uit.aan) { U.luRuis.value = 0; U.luFijn.value.set(0, 1); uit.schoon = true; return 1; } U.luFijn.value.set(uit.fijn, 2 ** uit.fijn);
        const z = LUCHT.U.luZonK.value, r = LUCHT.U.luZonR.value; [z.r, z.g, r.x, r.y].forEach((x, k) => { if (Math.abs(x - kleur[k]) > 1e-6) { kleur[k] = x; uit.schoon = true; } }); // andere tijd van de dag
        if (!uit.los && scene) beweging(scene); return uit.los ? PLEK.length : 1; },
      schuif(cam, k) { if (!uit.aan) return; if (uit.los && k === 0) uit.schoon = true; n = uit.los ? k : (n + 1) % 8; const p = PLEK[n], e = cam.projectionMatrix.elements; oud[0] = e[8]; oud[1] = e[9]; T.schok.value.set(p[0] * uit.spreiding, p[1] * uit.spreiding); e[8] -= T.schok.value.x * 2 / w; e[9] -= T.schok.value.y * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); U.luRuis.value = 5.588238 * n; },
      terug(cam) { if (!uit.aan) return; const e = cam.projectionMatrix.elements; e[8] = oud[0]; e[9] = oud[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); },
      // na het tekenen: geeft het gemengde beeld
      meng(cam, beeld, ao, k) {
        if (!uit.aan) { stil = 0; return null; } const ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect, N = T.naar.value.multiplyMatrices(pV, cam.matrixWorld), e = N.elements;
        if (Math.hypot(e[12], e[13], e[14]) > Math.max(2.5, Math.abs(cam.position.y) * .15) || e[0] + e[5] + e[10] < 2.2) uit.schoon = true; // gesprongen of omgekeerd
        T.beeld.value = beeld.texture; T.diep.value = beeld.depthTexture; T.ao.value = ao; T.vorig.value = d[i].texture; T.px.value.set(1 / w, 1 / h); T.nabij.value.set(cam.near, cam.far); T.proj.value.set(tx, ty, pT[0], pT[1]);
        // staat de camera precies stil? Tel de beelden; na 8 is elke verschuiving een keer geweest
        stil = uit.schoon || uit.los || pT[0] !== tx || pT[1] !== ty || e.some((x, q) => Math.abs(x - (q % 5 ? 0 : 1)) > 2e-6) ? 0 : Math.min(stil + 1, 99); if (stil && !fs[n]) fs[n] = doel(w, h, THREE.UnsignedByteType, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
        T.fase.value = fs[n]?.texture ?? beeld.texture; T.monster.value.set(...({ 4: [-.125, -.375], 2: [.25, .25] }[beeld.samples] || [0, 0])); // waar in de pixel de diepte gemeten is (eerste meetpunt van MSAA)
        gang = uit.los ? 0 : gang + ((stil || uit.schoon ? 0 : 1) - gang) * .15; uit.scherp = uit.rust + (uit.vaart - uit.rust) * gang; // bij bewegen wordt het oude beeld elk beeld opnieuw afgelezen en dus iets zachter: iets meer verscherpen
        T.stuur.value.set(uit.schoon ? 0 : 1, k, stil, uit.los ? 1 : 0);
        i = 1 - i; pas(M, d[i]); if (stil) pas(F, fs[n]); uit.schoon = false; pV.copy(cam.matrixWorld).invert(); pT[0] = tx; pT[1] = ty; return d[i]; } };
  };
  // lucht_na.js moet dit bestand aanroepen; wie een oudere lucht_na.js terugzet (bv. uit src/licht_dev) krijgt het flikkeren terug, en hoort dat te merken
  if (!mobiel && typeof LUCHT_NA === 'function' && !LUCHT_NA.toString().includes('LUCHT_TAA.maak')) console.error('module lucht: lucht_na.js roept lucht_taa.js niet meer aan, het beeld flikkert weer. Zie "RUSTIG BEELD" in src/VERZOEKEN.md.');
  return uit;
})();
