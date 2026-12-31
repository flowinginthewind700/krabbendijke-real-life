'use strict';
// Vormen van het verkeer: mensen (lopend, fietsend, achter het stuur) en de trekker. Allemaal zelf gevormd, zonder merk; de mensen zijn verzonnen.

// ---------- mensen: een vorm per persoon, elk lichaamsdeel rond zijn eigen gewricht; de houding rekent de videokaart uit
// Per punt: aP = [deel, kleurklasse]; deel 0 romp, 1 hoofd, 2 dij, 3 scheen, 4 voet, 5 bovenarm, 6 onderarm; +10 = rechterkant.
// Kleurklasse: 0 jas, 1 broek, 2 huid, 3 haar, 4 schoen. Per persoon: iA = [stap 0..1, zwaai, houding (0 lopen, 1 fietsen, 2 zitten, 3 staan), -], iJas, iBroek, iHuid, iHaar.
const VERKEER_MENS = (() => {
  const geo = (THREE, fijn) => {
    const P = [], N = [], A = [], I = [];
    const voeg = (g, deel, kl) => { const p = g.attributes.position, n = g.attributes.normal, k = P.length / 3, ix = g.index; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); A.push(deel, kl); } if (ix) for (let i = 0; i < ix.count; i++) I.push(k + ix.getX(i)); else for (let i = 0; i < p.count; i++) I.push(k + i); g.dispose(); };
    const draai = (prof, seg, sx = 1, sz = 1) => { const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.scale(sx, 1, sz); g.computeVertexNormals(); return g; }; // profiel van onder naar boven
    const bol = (rx, ry, rz, x, y, z, w, h, van = 0, tot = Math.PI) => { const g = new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, van, tot - van); g.scale(rx, ry, rz); g.computeVertexNormals(); g.translate(x, y, z); return g; };
    const s = fijn ? 9 : 5;
    // romp: bekken (broek) en jas
    voeg(draai(fijn ? [[0, -.11], [.105, -.08], [.135, -.02], [.128, .07], [0, .09]] : [[0, -.11], [.13, -.02], [0, .09]], s, .82, 1.18), 0, 1);
    voeg(draai(fijn ? [[0, -.075], [.14, -.065], [.138, .02], [.128, .11], [.127, .2], [.147, .31], [.162, .4], [.158, .46], [.128, .515], [.075, .555], [0, .575]] : [[0, -.075], [.14, -.065], [.128, .18], [.162, .42], [.11, .545], [0, .575]], s, .76, 1.17), 0, 0); // de jas valt over de heupen
    // hoofd, hals en haar (draaipunt bovenaan de romp)
    voeg(draai([[0, -.02], [.048, 0], [.043, .09], [0, .1]], fijn ? 7 : 4), 1, 2);
    voeg(bol(.092, .118, .082, .015, .185, 0, fijn ? 10 : 6, fijn ? 8 : 4), 1, 2);
    { const h = new THREE.SphereGeometry(1, fijn ? 12 : 6, fijn ? 8 : 4, 0, Math.PI * 2, 0, 1.75); h.rotateZ(.68); h.scale(.101, .129, .091); h.computeVertexNormals(); h.translate(.013, .187, 0); voeg(h, 1, 3); } // schil om het hoofd (eerst kantelen, dan pas pletten: dan prikt het er niet doorheen)
    if (fijn) for (const z of [-.03, .03]) voeg(bol(.008, .007, .012, .104, .2, z, 5, 3), 1, 4); // ogen
    if (fijn) voeg(bol(.006, .006, .024, .099, .139, 0, 5, 3), 1, 4); // mond
    if (fijn) voeg(bol(.02, .022, .016, .108, .175, 0, 5, 4), 1, 2); // neus
    if (fijn) {
      // Opstaande kraag, oren, wenkbrauwen en een smalle rits.
      voeg(draai([[.067,.51],[.082,.555],[.076,.59],[.051,.586]],10,1,1.14),0,5);
      for (const kant of [-1,1]) {
        voeg(bol(.016,.023,.012,.008,.17,.078*kant,6,4),1,2);
        voeg(bol(.006,.004,.018,.099,.216,.031*kant,5,3),1,3);
      }
      const rits = new THREE.BoxGeometry(.008,.20,.009);
      rits.translate(.103,.302,0); rits.rotateZ(-.065); voeg(rits,0,5);
    }
    for (const kant of [0, 10]) {
      if (fijn) voeg(bol(.126,.015,.051,.055,-.063,0,8,4),4+kant,6);
      voeg(draai([[0, -.46], [.056, -.43], [.064, -.25], [.077, -.07], [.066, .02], [0, .05]], s), 2 + kant, 1);
      voeg(draai([[0, -.43], [.041, -.41], [.05, -.27], [.062, -.12], [.058, .02], [0, .045]], s), 3 + kant, 1);
      voeg(bol(.125, .042, .05, .055, -.028, 0, fijn ? 8 : 5, fijn ? 5 : 3), 4 + kant, 4);
      voeg(draai([[0, -.31], [.039, -.29], [.047, -.14], [.06, -.01], [.052, .03], [0, .055]], fijn ? 7 : 4), 5 + kant, 0);
      voeg(bol(.058, .062, .058, 0, -.008, 0, fijn ? 8 : 5, fijn ? 6 : 3), 5 + kant, 0); // ronde schouder
      voeg(draai([[0, -.25], [.028, -.24], [.04, -.05], [.039, .02], [0, .035]], fijn ? 7 : 4), 6 + kant, 0);
      voeg(bol(.032, .048, .024, .004, -.285, 0, fijn ? 6 : 4, fijn ? 5 : 3), 6 + kant, 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return g;
  };
  const DECL = `
attribute vec2 aP;attribute vec4 iA;attribute vec3 iJas;attribute vec3 iBroek;attribute vec3 iHuid;attribute vec3 iHaar;
vec2 vkR(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
vec3 vkKijk(vec3 p){
  if(aP.x==1.)p.xz=vkR(p.xz,iA.w);
  return p;
}
vec2 vkLid(float a,float l){return vec2(sin(a),-cos(a))*l;}
// twee botten naar een doel: geeft de twee hoeken (0 = recht omlaag, + = naar voren); buig kiest de kant van de knik
vec2 vkIK(vec2 van,vec2 naar,float l1,float l2,float buig){vec2 d=naar-van;float D=clamp(length(d),.06,l1+l2-.004),b=atan(d.x,-d.y),h=acos(clamp((l1*l1+D*D-l2*l2)/(2.*l1*D),-1.,1.));float a=b+buig*h;vec2 k=van+vkLid(a,l1),e=van+normalize(d)*D-k;return vec2(a,atan(e.x,-e.y));}
void vkPop(out vec3 J,out float a){
  float deel=mod(aP.x+.5,10.)-.5,z=aP.x>9.5?1.:-1.,m=iA.z,A=iA.y,tau=6.2831853,f=iA.x*tau+(z>0.?3.14159265:0.);
  vec2 heup,doelV=vec2(0.),doelH=vec2(0.);float romp;
  if(m<.5){// De steunvoet legt in een halve cyclus 71 cm af ten opzichte van de heup.
    float fase=fract(iA.x+(z>0.?.5:0.));
    float stap=fract(2.*fase),x=.71*(.5-stap);
    float til=fase<.5?0.:sin(stap*3.14159265);
    doelV=vec2(fase<.5?x:-.355*cos(stap*3.14159265),.075+.115*A*til*til);
    heup=vec2(0.,.075+sqrt(.86*.86-x*x));romp=-.06*A;}
  else if(m<1.5){heup=vec2(-.21,.985);romp=-.55;}
  else if(m<2.5){heup=vec2(0.,0.);romp=.14;}
  else{heup=vec2(0.,.925);romp=0.;}
  vec2 schouder=heup+vkR(vec2(0.,.47),romp);
  float dij,sch,voet,boven,onder;
  if(m<.5){vec2 been=vkIK(heup,doelV,.45,.42,1.);
    dij=been.x;sch=been.y;voet=0.;boven=-.38*A*cos(f);onder=boven+.23+.2*A*max(0.,cos(f));}
  else if(m<1.5){vec2 p=vec2(-.06+cos(f)*.165,.33-sin(f)*.165)+vec2(-.04,.085);vec2 h=vkIK(heup,p,.45,.42,1.);dij=h.x;sch=h.y;voet=.12*sin(f)-.05;vec2 arm=vkIK(schouder,vec2(.14,1.075),.3,.28,-1.);boven=arm.x;onder=arm.y;}
  else if(m<2.5){dij=1.42;sch=.42;voet=.1;boven=.5;onder=1.42;}
  else{dij=.02*z;sch=0.;voet=0.;boven=.04;onder=.14;}
  vec3 heupJ=vec3(heup,z*.092),knie=heupJ+vec3(vkLid(dij,.45),0.),enkel=knie+vec3(vkLid(sch,.42),0.),sj=vec3(schouder+vkR(vec2(0.,-.015),romp),z*.182),elleboog=sj+vec3(vkLid(boven,.3),z*.038);
  if(deel<.5){J=vec3(heup,0.);a=romp;}
  else if(deel<1.5){J=vec3(heup+vkR(vec2(.0,.55),romp),0.);a=romp*.3;}
  else if(deel<2.5){J=heupJ;a=dij;}
  else if(deel<3.5){J=knie;a=sch;}
  else if(deel<4.5){J=enkel;a=voet;}
  else if(deel<5.5){J=sj;a=boven;}
  else{J=elleboog;a=onder;}
}
`;
  const haak = (m, kleur) => { m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DECL)
      .replace('#include <begin_vertex>', 'vec3 vkJ;float vkA;vkPop(vkJ,vkA);vec3 vkP=vkKijk(position);vec3 transformed=vec3(vkR(vkP.xy,vkA),vkP.z)+vkJ;');
    if (kleur) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 vkNJ;float vkNA;vkPop(vkNJ,vkNA);vec3 vkN=vkKijk(normal);vec3 objectNormal=vec3(vkR(vkN.xy,vkNA),vkN.z);')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb=aP.y<.5?iJas:aP.y<1.5?iBroek:aP.y<2.5?iHuid:aP.y<3.5?iHaar:aP.y<4.5?vec3(.018,.016,.015):aP.y<5.5?iJas*.42:vec3(.12,.115,.1);\n#endif');
  }; m.customProgramCacheKey = () => 'verkeermens' + (kleur ? 'k' : 'd'); return m; };
  const materialen = THREE => ({ kleur: haak(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }), true), diep: haak(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false) });
  return { geo, materialen };
})();

// ---------- trekker: hoge achterwielen, smalle neus, open cabine met stijlen (dan zie je de boer zitten)
if (typeof LEVEN_VORM !== 'undefined') LEVEN_VORM.EXTRA.trekker = { L: 4.1, W: 2.25, H: 2.78, maak(N) {
  for (const s of [-1, 1]) { N.wiel(-.95, .8, s * .86, .8, .46, 22, 0); N.wiel(1.45, .46, s * .78, .46, .28, 18, 0);
    // spatborden over de achterwielen
    let v = null; for (let i = 0; i <= 8; i++) { const h = .12 + i / 8 * 2.45, p = [-.95 + Math.cos(h) * .9, .8 + Math.sin(h) * .9]; if (v) { N.vier([v[0], v[1], s * 1.1], [v[0], v[1], s * .56], [p[0], p[1], s * .56], [p[0], p[1], s * 1.1], 'lak'); N.vier([p[0], p[1], s * 1.1], [p[0], p[1], s * .56], [v[0], v[1], s * .56], [v[0], v[1], s * 1.1], 'zwart'); } v = p; }
    N.buis([[.34, 1.0, s * .56], [.22, 2.7, s * .56]], .032, 5, 'kunst'); N.buis([[-1.3, 1.6, s * .58], [-1.22, 2.7, s * .58]], .032, 5, 'kunst');
    N.doos(1.93, 1.98, 1.14, 1.27, s * .26 - .08, s * .26 + .08, 'alu'); N.doos(-1.86, -1.8, 1.12, 1.24, s * .92 - .08, s * .92 + .08, 'rood'); }
  N.doos(-1.75, .4, .62, 1.0, -.45, .45, 'zwart'); N.doos(-.5, .5, .55, .66, -.62, .62, 'kunst');
  N.doos(.38, 1.92, 1.02, 1.42, -.34, .34, 'lak'); N.vier([.38, 1.56, .3], [1.92, 1.42, .3], [1.92, 1.42, -.3], [.38, 1.56, -.3], 'lak'); for (const s of [-1, 1]) N.twee([.38, 1.42, s * .3], [1.92, 1.42, s * .3], [1.92, 1.42, s * .3], [.38, 1.56, s * .3], 'lak');
  N.doos(1.93, 1.95, 1.05, 1.36, -.24, .24, 'naad'); N.doos(.95, 1.95, .7, 1.02, -.24, .24, 'zwart'); N.doos(1.9, 2.1, .52, .82, -.42, .42, 'kunst');
  N.doos(-1.32, .36, 2.68, 2.8, -.66, .66, 'lak'); N.doos(-1.38, -1.28, 1.0, 1.55, -.55, .55, 'lak');
  N.buis([[.62, 1.45, .3], [.62, 2.45, .3]], .05, 6, 'naad'); N.bol(-.3, 2.86, -.45, .07, .06, .07, 'velg', 7, 4);
  // stoel en stuur
  N.doos(-1.02, -.62, 1.18, 1.3, -.24, .24, 'zwart'); N.doos(-1.12, -1.02, 1.28, 1.8, -.22, .22, 'zwart'); N.buis([[.36, 1.45, 0], [.06, 1.8, 0]], .03, 5, 'zwart');
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1) / 12 * 2 * Math.PI, p = h => [.04 + Math.sin(h) * .09, 1.82 + Math.sin(h) * .16, Math.cos(h) * .2]; N.buis([p(a), p(b)], .018, 4, 'zwart'); }
} };
