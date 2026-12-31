// LICHT: zon, hemel, schaduw, spiegeling en het tekenen van het beeld. Bouwstenen: lucht_shaders.js (hoe materialen licht krijgen),
// lucht_hemel.js (berekende dampkring), lucht_wolken.js (hemelgewelf met wolken), lucht_na.js (nabewerking op de computer).
// LICHT.zetTijd(uur, datum) | .teken(dt) | .maat(b, h) | .opnieuw() na een sprong | .kwaliteit(0..2) | .nieuw(module) na het laden van een module | .hersteld() na verlies van WebGL
'use strict';
// In centimeters uit site/terrein.json, bijwerken via src/astra_kustlijn.py.
const KUST_CM=[[[167200,145600],[163713,153512],[163611,153474],[161766,157491],[161679,157629],[160222,159515],[155916,164664],[154824,166470],[153660,168096],[153660,168141],[153885,168354],[154089,168594],[154170,168790],[154215,168966],[154230,169148],[154215,169340],[154160,169528],[154080,169686],[153924,169905],[150429,174369],[150111,174840],[150051,175020],[150080,175447],[149452,176123],[148649,176075],[147594,175284],[146460,176490],[146538,176571],[146205,176931],[144847,178280],[143765,178884],[142866,179016],[142411,179010],[141625,178845],[141366,178749],[140505,178746],[139551,178851],[139095,178935],[137632,179250],[137151,179319],[136881,179340],[136869,179484],[135700,179550],[134939,179278],[134340,178419],[133095,176355],[132585,175461],[132291,175491],[131709,175515],[131025,175515],[128895,175251],[127350,174963],[125850,174777],[124638,174648],[123072,174531],[121554,174381],[120315,174345],[119022,174207],[117879,174183],[115344,175917],[113565,177087],[111639,178416],[109803,179637],[109122,180072],[107973,180924],[106458,181989],[105453,182646],[104625,183246],[102630,184566],[101658,185244],[100602,185952],[99594,186660],[96264,188871],[94452,190113],[92802,191196],[91308,192264],[90495,192825],[89640,193329],[88884,193881],[87327,194958],[86472,195465],[85674,196000]],[[150714,176124],[150625,176130],[150588,176102],[150741,175896],[150901,175739],[150996,175686],[151116,175680],[151710,176031],[152181,176349],[152754,176664],[153270,177120],[153519,177255],[153900,177579],[154329,177840],[154890,178314],[155385,178590],[156105,179205],[156489,179469],[156834,179751],[157143,179923],[157134,180129],[157206,180255],[157329,180360],[157389,180489],[157470,180606],[157689,180786],[157950,180969],[158150,180847],[158247,180863],[158169,180996],[158160,181074],[158340,180981],[158499,180951],[158559,180891],[158595,180817],[158694,180810],[159017,180547],[159204,180471],[159585,180036],[160029,179580],[160230,179310],[160395,179034],[160560,178821],[160719,178576],[160950,178416],[161130,178230],[161488,177776],[161655,177660],[161745,177300],[161841,177189],[161895,177024],[161969,176920],[162105,176805],[162129,176694],[162217,176567],[162561,176496],[162759,176199],[162864,176121],[163209,175734],[163353,175458],[163545,175191],[163626,174981],[163716,174841],[163875,174729],[164019,174591],[164145,174396],[164271,174255],[164619,174015],[164904,173625],[165015,173364],[165128,173227],[165450,173055],[165540,172920],[165600,172710],[165621,172434],[165486,172221],[165352,172113],[165321,171975],[165240,171876],[165120,171774],[165000,171504],[164814,171324],[164690,171290],[164454,171051],[164286,170949],[164190,170961],[164069,170915],[163881,170754],[163830,170604],[163734,170505],[161410,168569],[161420,168548],[161467,168565],[163296,169995],[163614,170199],[163821,170235],[163911,170160],[163881,170019],[163674,169830],[163530,169596],[163266,169434],[163041,169380],[162804,169296],[162578,169133],[162495,168974],[162450,168276],[162120,168006],[161931,167909],[161760,167709],[161679,167580],[161481,167394],[161341,167286],[161280,167076],[160554,166575],[160041,166284],[159936,166265],[159825,166119],[159189,165534],[158931,165375],[158754,165291],[158460,165285],[158241,165249],[158153,165259],[157926,164934],[157811,164842],[157825,164690],[157911,164505],[158031,164310],[158115,164091],[158316,163839],[158557,163719],[159245,163506],[159340,163522],[159564,163716],[159697,163786],[159879,164061],[159996,164151],[160094,164273],[160119,164424],[160119,164781],[160290,164856],[160491,164895],[160740,164919],[160911,164901],[161034,164919],[161181,164844],[161368,164717],[161415,164946],[161394,165051],[161235,165324],[161145,165549],[161205,165834],[161334,166194],[161574,166410],[161694,166491],[161806,166540],[162180,166854],[162516,167034],[162606,167046],[162847,167004],[163080,167040],[163223,167139],[163386,167375],[163425,167533],[163380,167745],[163374,167874],[163614,168165],[163866,168366],[164085,168455],[164679,168894],[164865,168894],[165200,168834],[165280,168856],[165390,168952],[165435,169056],[165444,169200],[165600,169575],[165831,169905],[166014,170010],[166469,170220],[166500,170266],[166494,170325],[166641,170475],[166882,170605],[166950,170691],[166989,170795],[167003,170901],[166929,170985],[166854,171039],[166851,171120],[167064,171262],[167130,171345],[167139,171445],[167103,171555],[166981,171579],[166896,171546],[166746,171594],[166785,171945],[166770,172056],[166779,172170],[166724,172420],[164865,174714],[164694,174879],[164491,175026],[164166,175110],[163989,175185],[163845,175359],[163790,175570],[163695,175680],[163494,175824],[163434,175905],[163500,176100],[163604,176330],[163589,176422],[163200,176820],[163041,177015],[162974,177174],[162895,177199],[162849,177144],[162765,177141],[162675,177234],[162615,177426],[162643,177534],[161655,178845],[160686,180174],[160499,180315],[159915,180345],[159819,180399],[159600,180840],[159345,181011],[159234,181146],[159279,181219],[159264,181328],[159171,181515],[159186,181634],[159133,181713],[158979,181641],[158886,181626],[158805,181764],[158768,181911],[158631,182040],[158500,182203],[158435,182174],[158310,181950],[158220,181920],[157755,182001],[157426,181950],[157335,181740],[157191,181605],[157117,181492],[157080,181230],[156990,181149],[156891,181161],[156803,181193],[156735,181161],[156549,181020],[156411,180981],[156285,180996],[156169,180989],[155678,180691],[155619,180546],[155210,180395],[154915,180160],[154875,179991],[154770,179886],[154634,179865],[154470,179799],[154329,179711],[154329,179640],[154296,179520],[154194,179409],[154056,179346],[153924,179316],[153861,179378],[153787,179369],[153750,179271],[153532,179064],[153516,178866],[153420,178785],[153210,178755],[153099,178697],[153090,178614],[152976,178521],[152739,178508],[152685,178389],[152571,178290],[152466,178146],[152325,178056],[152265,177945],[152241,177759],[152205,177654],[152106,177621],[152015,177636],[151901,177598],[151773,177503],[151869,177306],[151806,177225],[151551,177173],[151521,177096],[151509,176934],[151386,176835],[151044,176744],[150960,176586],[150801,176436],[150730,176306],[150726,176235],[150765,176160],[150714,176124]]];
function maakKustAfstand(scene){
  // Maximaal 10.2 meter water langs de echte oever. Eén kanaal, een halve
  // meter per texel. Alleen bij het opbouwen berekenen, daarna hergebruiken.
  const w=2048,h=1024,kaart=new Uint8Array(w*(h+w)).fill(255,0,w*h);
  for(const lijn of KUST_CM)for(let k=1;k<lijn.length;k++){
    const [xa,ya]=lijn[k-1],[xb,yb]=lijn[k];
    const x=(xa-80000)/50-.5,y=(ya-144000)/50-.5;
    const dx=(xb-xa)/50,dy=(yb-ya)/50,den=dx*dx+dy*dy;
    if(den<1e-8)continue;
    const x0=Math.max(0,Math.floor(Math.min(x,x+dx)-21)),x1=Math.min(w,Math.ceil(Math.max(x,x+dx)+21));
    const y0=Math.max(0,Math.floor(Math.min(y,y+dy)-21)),y1=Math.min(h,Math.ceil(Math.max(y,y+dy)+21));
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const u=Math.min(1,Math.max(0,((i-x)*dx+(j-y)*dy)/den));
      const a=i-x-u*dx,b=j-y-u*dy,o=j*w+i;
      kaart[o]=Math.min(kaart[o],Math.round(12.5*Math.sqrt(a*a+b*b)));
    }
  }
  // Rasteriseer de bestaande waterdriehoeken één keer onder de kuststrook.
  // Een afstand tot de landrand geeft een geschatte diepte, ook in een sloot.
  const veld=kaart.subarray(w*h), schaal=w/1600;
  for(const m of scene.children){
    if(m.name!=='water')continue;
    const g=m.geometry, p=g.attributes.position.array, ix=g.index.array;
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
      const ax=(p[a]+800)*schaal,ay=(p[a+2]+850)*schaal,
            bx=(p[b]+800)*schaal,by=(p[b+2]+850)*schaal,
            cx=(p[c]+800)*schaal,cy=(p[c+2]+850)*schaal;
      const j0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),j1=Math.min(w,Math.ceil(Math.max(ay,by,cy)-.5));
      for(let j=j0;j<j1;j++){
        const y=j+.5;
        // Precies één van de drie hoeken ligt aan de andere kant van de scanlijn.
        const x1=(ay>y)!==(by>y)?ax+(bx-ax)*(y-ay)/(by-ay):cx+(ax-cx)*(y-cy)/(ay-cy);
        const x2=(by>y)!==(cy>y)?bx+(cx-bx)*(y-by)/(cy-by):cx+(ax-cx)*(y-cy)/(ay-cy);
        const l=Math.max(0,Math.ceil(Math.min(x1,x2)-.5)),r=Math.min(w,Math.ceil(Math.max(x1,x2)-.5));
        if(l<r)veld.fill(255,j*w+l,j*w+r);
      }
    }
  }
  // 4 cm per stap in het opgeslagen kanaal. Twee richtingen, inclusief diagonalen.
  for(const s of [1,-1]){
    for(let j=s===1?1:w-2;j>0&&j<w-1;j+=s){
      const rij=j*w;
      for(let k=rij+(s===1?1:w-2);k>rij&&k<rij+w-1;k+=s){
        if(!veld[k])continue;
        const t=k-w*s;
        veld[k]=Math.min(veld[k],veld[k-s]+20,veld[t]+20,veld[t+1]+28,veld[t-1]+28);
      }
    }
  }
  const tex=new THREE.DataTexture(kaart,w,h+w,THREE.RedFormat,THREE.UnsignedByteType);
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
// Een aparte dieptekaart voor wieken en verkeer. De wereldkaarten mogen
// tussen de bewegingen blijven staan, zonder een oud silhouet te bewaren.
function maakBeweegkaart(kaart, R, scene, cam, U, licht, rx, ry) {
  const N = 1536, B = 40, stap = 2 * B / N;
  const zon = new THREE.DirectionalLight(), s = zon.shadow, oog = s.camera;
  const groep = new THREE.Scene(), objecten = [], bewaard = [], materialen = new WeakMap();
  groep.matrixWorldAutoUpdate = false;
  oog.left = oog.bottom = -B; oog.right = oog.top = B;
  oog.near = 1; oog.far = 900; oog.updateProjectionMatrix();
  const kop = new THREE.Vector3();
  const t = zon.target.position, gebied = U.luDR.value, instelling = U.luDP.value;
  U.luDM.value = s.matrix;
  let verreMens, mensDiepte;
  const nieuw = () => {
    objecten.length = 0; verreMens = mensDiepte = null;
    for (const m of scene.children) {
      // De eenvoudige figuren gebruiken verderop dezelfde loop- en trapbewegingen.
      if (m.name === 'mensen') mensDiepte = m.customDepthMaterial;
      if (m.name === 'mensen ver') verreMens = m;
      if (m.name === 'bz_rozeboom') objecten.push(...m.children);
      else if (m.name === 'mensen' || m.name === 'fietsen' || m.name.startsWith('bewoner ')) objecten.push(m);
    }
  };
  const herstel = () => {
    instelling.x = 0; U.luDO.value.set(0, 0); U.luD.value = U.luS0.value;
    if (s.map) { s.map.depthTexture.dispose(); s.map.dispose(); s.map = null; }
  };
  const maak = () => {
    s.map = new THREE.WebGLRenderTarget(N, N, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const d = new THREE.DepthTexture(N, N, THREE.UnsignedIntType, undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter);
    d.compareFunction = THREE.LessEqualCompare;
    s.map.depthTexture = U.luD.value = d;
  };
  const verborgen = m => {
    for (let p = m; p && p !== scene; p = p.parent) if (!p.visible) return true;
    return false;
  };
  const binnen = (x, y, z, r) => {
    x -= t.x; y -= t.y; z -= t.z;
    const u = x * rx.x + y * rx.y + z * rx.z, v = x * ry.x + y * ry.y + z * ry.z;
    if (Math.abs(u) > B + r || Math.abs(v) > B + r) return false;
    const l = .5 / B;
    gebied.x = Math.min(gebied.x, .5 + (u - r) * l); gebied.y = Math.min(gebied.y, .5 + (v - r) * l);
    gebied.z = Math.max(gebied.z, .5 + (u + r) * l); gebied.w = Math.max(gebied.w, .5 + (v + r) * l);
    return true;
  };
  const over = m => {
    if (!m.isMesh || (!m.castShadow && m !== verreMens) || !m.layers.test(cam.layers) || verborgen(m)) return;
    if (!m.customDepthMaterial && Array.isArray(m.material)) return;
    if (m.castShadow) { m.castShadow = false; bewaard.push(m); }
    if (m.isInstancedMesh) {
      const a = m.instanceMatrix.array;
      let toon = false;
      for (let j = 0; j < m.count * 16; j += 16) if (binnen(a[j + 12], a[j + 13], a[j + 14], 3.5)) toon = true;
      if (!toon) return;
    } else {
      const a = m.matrixWorld.elements;
      if (!binnen(a[12], a[13], a[14], m.parent.name === 'bz_rozeboom' ? 13 : 4)) return;
    }
    groep.children.push(m);
  };
  const diep = m => {
    if (m === verreMens) return mensDiepte;
    if (m.customDepthMaterial) return m.customDepthMaterial;
    const v = m.material;
    if (!materialen.has(v)) materialen.set(v, new THREE.MeshDepthMaterial({
      map: v.map, alphaMap: v.alphaMap, alphaTest: v.alphaTest,
      side: v.shadowSide ?? v.side, colorWrite: false
    }));
    return materialen.get(v);
  };
  const klaar = () => {
    for (const m of bewaard) m.castShadow = true;
    bewaard.length = groep.children.length = 0;
  };
  const origineel = [];
  const teken = (aan, rijdt) => {
    instelling.x = 0; U.luDO.value.set(0, 0);
    if (!aan) return false;
    // Volg de camera in hele texels in beide richtingen van het licht.
    t.copy(cam.position); t.y -= 1;
    // De bestuurderscamera houdt een vrije rand rondom de auto, ook
    // bij achteruitkijken. Geef de weg vóór de camera meer bereik.
    if (rijdt) {
      cam.getWorldDirection(kop);
      t.x += kop.x * 16; t.z += kop.z * 16;
    }
    const x = t.dot(rx), y = t.dot(ry);
    t.addScaledVector(rx, Math.round(x / stap) * stap - x).addScaledVector(ry, Math.round(y / stap) * stap - y);
    gebied.set(1, 1, 0, 0);
    for (const m of objecten) over(m);
    if (rijdt && verreMens && mensDiepte) over(verreMens);
    const mens = globalThis.WERELD?.SPEL?.mens?.groep;
    if (mens?.visible && mens.parent === scene) { mens.updateMatrixWorld(true); mens.traverseVisible(over); }
    // Laat de overgang tussen beide wereldkaarten met de camera meebewegen,
    // ook wanneer de laatste fietser uit beeld verdwijnt. De kaart zelf
    // blijft op de lichttexels uitgelijnd.
    const vorige = kaart.l.target.position, breedte = 2 * kaart.b;
    if (!rijdt) U.luDO.value.set((x - vorige.dot(rx)) / breedte, (y - vorige.dot(ry)) / breedte);
    if (!groep.children.length) return false;
    if (!s.map) maak();
    zon.position.copy(t).addScaledVector(licht, 450);
    zon.updateMatrixWorld(); zon.target.updateMatrixWorld();
    s.updateMatrices(zon); oog.layers.mask = cam.layers.mask;
    // Gebruik dezelfde geometrie, animatie en alpha-test als in de wereld.
    // Verander geen ouders of posities. Ook na een tekenfout blijft alles intact.
    const doel = R.getRenderTarget(), vlak = R.getActiveCubeFace(), niveau = R.getActiveMipmapLevel();
    const schaduw = R.shadowMap.needsUpdate, tel = R.info.autoReset, wis = R.autoClear;
    try {
      for (const m of groep.children) { origineel.push(m.material); m.material = diep(m); }
      R.shadowMap.needsUpdate = false; R.info.autoReset = false; R.autoClear = true;
      R.setRenderTarget(s.map); R.render(groep, oog);
    } finally {
      for (let j = 0; j < origineel.length; j++) groep.children[j].material = origineel[j];
      origineel.length = 0; R.shadowMap.needsUpdate = schaduw; R.info.autoReset = tel; R.autoClear = wis;
      R.setRenderTarget(doel, vlak, niveau);
    }
    instelling.set(N, 1 / N, stap + .014, (.016 + stap * .34) / 899);
    return true;
  };
  herstel();
  return { nieuw, herstel, teken, klaar };
}

function maakLucht(K, R, scene, cam, mobiel, rustig) {
  const klem = (v, a, b) => Math.min(b, Math.max(a, v)), LAT = 51.4308, LON = 4.1147, TEST = /test/.test(location.hash), GR = Math.PI / 180, U = LUCHT.U, H = LUCHT_HEMEL;
  const glad = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, tabel = (l, x) => { let i = 1; while (i < l.length - 1 && x > l[i][0]) i++; const [a, p] = l[i - 1], [b, q] = l[i], t = klem((x - a) / (b - a), 0, 1); return p + (q - p) * t; };
  let stand = 2; const naar = { snel: false, vaart: 0, loopt: false }; // naar = wat hier naar buiten gaat. snel: in een auto, hoge verversing dichtbij; vaart in m/s
  R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 1;
  const WOLK = LUCHT_WOLKEN(R, mobiel), UG = WOLK.U; scene.add(WOLK.gewelf); WOLK.maakRuis();
  // Eén wolkenkaart en dezelfde lichtwaarden als boven de horizon.
  // Geef de verwijzingen door, zodat een stap in de golven of de klok
  // nooit een tweede hemelberekening of extra tekenronde vereist.
  const luGolfTijd={value:0};
  LUCHT.water={bron:WOLK.hemelKleur,uniforms:{...UG,luGolfTijd,luKust:{value:maakKustAfstand(scene)}}};
  const NA = mobiel ? null : LUCHT_NA(R, WOLK);

  // ---------- zon met schaduwkaarten: dichtbij scherp, middenin en (op de computer) tot 270 m ver
  const KAART = mobiel ? [[1024, 19, 3], [1024, 125, 24]] : [[2048, 24, 2.5], [2048, 88, 10], [2048, 290, 36]]; // [punten, halve breedte in m, opnieuw na zoveel meter]
  const Z = KAART.map(([n, b, stap], i) => { const l = new THREE.DirectionalLight('#fff', i ? 0 : 1), s = l.shadow, c = s.camera; l.name = i ? 'zon_ver' + i : 'zon'; l.castShadow = true; s.mapSize.set(n, n); s.autoUpdate = false; c.userData.verreZon = i > 0; c.left = c.bottom = -b; c.right = c.top = b; c.near = 1; c.far = 900; c.updateProjectionMatrix(); scene.add(l, l.target); return { l, n, b, stap, x: null, z: null, i }; });
  const zon = Z[0].l;
  const maakKaart = z => { const s = z.l.shadow; s.map?.depthTexture?.dispose(); s.map?.dispose(); const d = new THREE.DepthTexture(z.n, z.n, THREE.UnsignedIntType, undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter); d.compareFunction = THREE.LessEqualCompare; s.map = new THREE.WebGLRenderTarget(z.n, z.n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); s.map.depthTexture = d; U['luS' + z.i].value = d; U.luSM.value[z.i] = s.matrix; const p = 2 * z.b / z.n; U.luSP.value[z.i].set(z.n, 1 / z.n, p * 1.2 + .02, (.02 + p * .4) / 899); z.x = null; };
  Z.forEach(maakKaart); if (!U.luS2.value) U.luS2.value = U.luS1.value;
  const rx = new THREE.Vector3(), ry = new THREE.Vector3(), OP = new THREE.Vector3(0, 1, 0), zr = new THREE.Vector3(.4, .8, .3).normalize(), licht = new THREE.Vector3(0, 1, 0); let beeld = 0, vol1 = false; // vol1 = de losse beurt voor een kaart of de spiegel is gebruikt
  // Houd de drie afstanden onafhankelijk geldig. De bewegende schaduw rond de auto
  // mag nooit de verplaatsing van de andere twee kaarten blijven verdringen.
  const tekenKaart = (z, p) => {
    z.x = z.doelX; z.z = z.doelZ; z.h = p.y; z.wacht = 0;
    z.laatst = beeld; z.versie = K.schaduwVersie || 0;
    const t = z.l.target.position.set(z.x, p.y - 1, z.z), e = 2 * z.b / z.n;
    const a = t.dot(rx), b = t.dot(ry);
    t.addScaledVector(rx, Math.round(a / e) * e - a).addScaledVector(ry, Math.round(b / e) * e - b);
    z.l.position.copy(t).addScaledVector(licht, 450);
    z.l.updateMatrixWorld(); z.l.target.updateMatrixWorld();
    z.l.shadow.needsUpdate = true; R.shadowMap.needsUpdate = vol1 = true;
  };
  const schaduw = () => {
    rx.crossVectors(OP, licht).normalize(); ry.crossVectors(licht, rx); vol1 = false;
    const p = cam.position, v = K.rijZicht;
    // De auto en zijn schaduw horen bij dezelfde simulatiestap. De prioriteit van
    // de wereldkaarten en de instelling 'zuinig' mogen daar geen beeld tussen zetten.
    const rijdt = !mobiel && naar.snel;
    let beurt = null, hoogste = 0;
    for (const z of Z) {
      // De eerste kaart blijft om de camera. Schuif de andere in de echte rijrichting,
      // ook bij achteruitrijden of een opzij gedraaide camera.
      const factor = !v || TEST ? 0 : z.i === 0 ? 0 : z.i === 1 ? 1 : 2;
      z.doelX = p.x + (factor ? v.x * factor : 0);
      z.doelZ = p.z + (factor ? v.z * factor : 0);
      const verplaatst = z.x === null || Math.max(Math.abs(z.doelX - z.x),
        Math.abs(z.doelZ - z.z), Math.abs(p.y - z.h)) >= z.stap;
      // De overgang volgt de camera. Ook bij grotere stappen moet het
      // scherpe deel van de kaart aan de voorzijde beschikbaar blijven.
      const apart = !z.i && naar.beweegt && !rijdt && stand === 2;
      const t = z.l.target.position;
      const schuif = apart ? Math.max(Math.abs(p.dot(rx) - t.dot(rx)), Math.abs(p.dot(ry) - ry.y - t.dot(ry))) : 0;
      const nodig = verplaatst || schuif > .9 || z.versie !== (K.schaduwVersie || 0);
      const sinds = beeld - z.laatst;
      if (!z.i && rijdt) {
        tekenKaart(z, p);
        vol1 = false; // laat ruimte voor één extra kaart of een kant van de spiegel
        continue;
      }
      if (TEST || beeld <= 3) { if (nodig) tekenKaart(z, p); continue; }
      // Eens per zoveel beelden ook bewegend verkeer en blad bijwerken.
      // Wachten telt zwaarder dan een kleiner kaartnummer, zelfs bij hele grote stappen.
      const interval = z.i === 0 ? (mobiel ? 7 : stand < 2 || rustig ? 5 : apart && schuif < .48 ? 8 : naar.loopt ? 2 : 4)
        : z.i === 1 ? (mobiel ? 90 : 42) : 360;
      const ververs = sinds >= interval;
      z.wacht = nodig ? (z.wacht || 0) + 1 : 0;
      const belang = nodig ? 10 + z.wacht : ververs ? sinds / interval : 0;
      if (belang > hoogste) { hoogste = belang; beurt = z; }
    }
    if (beurt) tekenKaart(beurt, p);
  };
  Object.defineProperty(zon, 'castShadow', { get: () => true, set(v) { if (!v && stand > 0) kwaliteit(0); } }); // app.js zet dit uit als het hapert

  U.luD.value = U.luS0.value;
  const beweging = !mobiel && !rustig && R.capabilities.isWebGL2 ? maakBeweegkaart(Z[0], R, scene, cam, U, licht, rx, ry) : null;
  let eigenKaart = false;

  // ---------- hemelzicht uit het hoogtemodel (prep_lucht.py): drie vakken onder elkaar, samen in een kleurplaatje
  const wit = new THREE.DataTexture(new Uint8Array([255, 255, 80, 255]), 1, 1); wit.needsUpdate = true; U.luAO.value = wit;
  (async () => { const b = await createImageBitmap(await (await fetch('lucht_ao.jpg')).blob()), n = mobiel ? 800 : 1600, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(n * n * 4).fill(255), B = b.width, DH = [[0, B], [B, B], [2 * B, B / 4]]; DH.forEach(([y, h], k) => { g.drawImage(b, 0, y, k === 2 ? B / 4 : B, h, 0, 0, n, n); const q = g.getImageData(0, 0, n, n).data; for (let i = 0; i < n * n; i++) d[i * 4 + k] = q[i * 4]; }); b.close(); c.width = c.height = 0;
    for (let i = 0; i < n; i++) for (const o of [i, (n - 1) * n + i, i * n, i * n + n - 1]) d[o * 4] = d[o * 4 + 1] = 255; const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.luAO.value = t; omg.vuil = true; })().catch(e => console.warn('hemelzicht', e));

  // ---------- spiegeling: de echte omgeving, een kant per keer opgenomen vanaf de plek van de bezoeker
  const KB = mobiel ? 256 : 512, hfl = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'), kubus = () => { const t = new THREE.WebGLCubeRenderTarget(KB, { type: hfl ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); return t; };
  const omg = { d: [kubus(), kubus()], nu: 0, k: -1, vuil: true, p: new THREE.Vector3(1e9, 0, 0), q: new THREE.Vector3(), c: new THREE.CubeCamera(.3, mobiel ? 150 : 450, null), t: 0 }; omg.c.coordinateSystem = R.coordinateSystem; omg.c.updateCoordinateSystem();
  U.luOmg.value = omg.d[0].texture; U.luOmgP.value.set(0, 2, 0, Math.log2(KB) - 2);
  // De camera van een spiegelvlak kijkt vaak de andere kant op dan de speler.
  // Laat per groep alleen het achterste, geheel buiten dat vlak gelegen deel weg.
  const spBlik = new THREE.Frustum(), spMat = new THREE.Matrix4(), spBol = new THREE.Sphere(), spEen = new THREE.Matrix4();
  const spAantal = (m, n, kroon) => {
    const g = m.geometry, b = g.boundingSphere;
    // Laat Three zelf eerst de gewone sorteerbol opbouwen. De modellen hebben
    // rechte, onderling loodrechte assen en staan rechtstreeks in de wereld.
    if (!b || !m.boundingSphere || !m.matrixWorld.equals(spEen) || !m.matrix.equals(spEen)) return n;
    if (kroon) {
      const wind = K.wind?.value;
      if (!wind || !(Math.abs(wind.y) <= 1 && Math.hypot(wind.z, wind.w) <= 1.05)) return n;
    }
    // Inclusief het krimpen naar de voet en de verschuiving naar de bladmiddenpunten
    // (drie genormaliseerde componenten van maximaal 0,30 per as).
    const straal = b.radius + (kroon ? b.center.length() + (g.attributes.mid ? .52 : 0) : 0);
    for (let j = n - 1; j >= 0; j--) {
      m.getMatrixAt(j, spMat);
      const s = spMat.getMaxScaleOnAxis();
      if (kroon) {
        const h = spMat.elements[5];
        if (!(h > 0)) return n;
        spBol.center.setFromMatrixPosition(spMat);
        // Maximale winduitslag, bladtrilling en extra marge voor afronding.
        spBol.radius = (straal + .036) * s + .026 * s / h + .14;
      } else {
        spBol.center.copy(b.center).applyMatrix4(spMat);
        spBol.radius = straal * s + .1;
      }
      if (spBlik.intersectsSphere(spBol)) return j + 1;
    }
    return 0;
  };
  const kant = k => {
    const d = omg.d[1 - omg.nu], a = R.shadowMap.needsUpdate, i = R.info.autoReset, l = [];
    if (k === 0) { omg.q.copy(cam.position); omg.q.y += .5; }
    omg.c.position.copy(omg.q); omg.c.updateMatrixWorld();
    const oog = omg.c.children[k];
    spBlik.setFromProjectionMatrix(spMat.multiplyMatrices(oog.projectionMatrix, oog.matrixWorldInverse));
    R.shadowMap.needsUpdate = false; R.info.autoReset = false; d.texture.generateMipmaps = k === 5; UG.schijf.value = 0;
    try {
      for (const m of scene.children) if (m.isInstancedMesh && m.visible) {
        // Ook planten achter de speler komen in aanmerking voor de spiegeling.
        const n = m.userData.a > m.count ? m.userData.a : m.count;
        if (!n) continue;
        const kroon = m.userData.spiegelKroon;
        const aantal = kroon || m.userData.autos ? spAantal(m, n, kroon) : n;
        if (aantal === m.count && aantal) continue;
        l.push([m, m.count]);
        m.count = aantal;
        if (!aantal) m.visible = false;
      }
      R.setRenderTarget(d, k); R.clear(); R.render(scene, oog);
    } finally {
      for (const [m, n] of l) { m.count = n; m.visible = true; }
      UG.schijf.value = 1; R.shadowMap.needsUpdate = a; R.info.autoReset = i; R.setRenderTarget(null);
    }
    if (k === 5) { omg.nu = 1 - omg.nu; U.luOmg.value = d.texture; U.luOmgP.value.set(omg.q.x, omg.q.y, omg.q.z, Math.log2(KB) - 2); }
  };
  const spiegel = () => { const ver = Math.hypot(cam.position.x - omg.p.x, cam.position.z - omg.p.z);
    if (omg.k < 0) { if (omg.vuil || ver > ((mobiel ? 14 : 4) + (naar.vaart || 0) * .5) * (stand > 1 ? 1 : 3)) { omg.vuil = false; omg.p.copy(cam.position); omg.k = 0; } else return; }
    if (TEST || ver > 60) { for (omg.k = 0; omg.k < 6; omg.k++) kant(omg.k); omg.k = -1; } else if (beeld % (mobiel ? 3 : naar.snel ? 4 : 2) === 0 && !vol1) { kant(omg.k); if (++omg.k > 5) omg.k = -1; } };

  // ---------- zonstand
  const zomer = new Date(2026, 4, 12);
  function zonstand(datum, uur) { // hoogte en azimut in Krabbendijke
    const n = Math.round((Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) - Date.UTC(datum.getFullYear(), 0, 0)) / 864e5), B = 2 * Math.PI * (n - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const laatsteZo = m => 31 - new Date(datum.getFullYear(), m, 31).getDay(), md = datum.getMonth() * 100 + datum.getDate(), zt = md >= 200 + laatsteZo(2) && md < 900 + laatsteZo(9) ? 2 : 1;
    const w = (uur - zt + LON / 15 + eot / 60 - 12) * Math.PI / 12, dc = 23.44 * GR * Math.sin(2 * Math.PI * (284 + n) / 365), f = LAT * GR, sh = Math.sin(f) * Math.sin(dc) + Math.cos(f) * Math.cos(dc) * Math.cos(w);
    return [Math.asin(sh), Math.atan2(-Math.cos(dc) * Math.sin(w), Math.cos(f) * Math.sin(dc) - Math.sin(f) * Math.cos(dc) * Math.cos(w))];
  }

  // ---------- licht uit de hele hemel
  const DEK = .3, OPEN = 1.75, GROND = [.2, .19, .165], u3 = [0, 0, 0], NEN = 14, NAN = 20, L709 = [.2126, .7152, .0722], lum = c => c[0] * L709[0] + c[1] * L709[1] + c[2] * L709[2];
  const horizontaal = t => { const E = [0, 0, 0]; for (let j = 0; j < NEN; j++) { const s = (j + .5) / NEN, el = Math.asin(s); for (let i = 0; i < NAN; i++) { H.kleur(t, el, (i + .5) / NAN * Math.PI, u3); for (let c = 0; c < 3; c++) E[c] += u3[c] * s * 2 * Math.PI / NAN / NEN; } } return E; };
  const tex = (d, t) => { const h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]); const x = new THREE.DataTexture(h, t.NA, t.NE, THREE.RGBAFormat, THREE.HalfFloatType); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; };
  // witbalans: een camera op daglicht. Bij 42 graden zonhoogte is zon plus hemel samen neutraal; 's avonds past het oog zich maar deels aan
  const REF = (() => { const t = H.reken(42 * GR), E = horizontaal(t); return [0, 1, 2].map(c => E[c] + t.zon[c] * t.zy); })(), rl = lum(REF), WB = REF.map(x => rl / x);
  const MEET = (Eh, z, h) => lum(Eh) + lum(z) * (.45 * Math.max(0, Math.sin(h)) + .41 * Math.cos(h)), rm = (() => { const t = H.reken(42 * GR); return rl / MEET(horizontaal(t), t.zon, 42 * GR); })(); // lichtmeting op grond en gevels samen, anders branden muren uit bij lage zon
  const STERKTE = 5.2, HELDER = [[-14, .02], [-9, .045], [-5, .08], [-2, .13], [0, .2], [4, .46], [12, .78], [25, .98], [70, 1.04]]; // totaal licht op de grond naar zonhoogte, na gewenning van het oog
  const SH = U.luSH.value; let uur = 10.5, dag = zomer, nacht = 0;
  function zetTijd(u, d = dag) {
    uur = u; dag = d; const [h, az] = zonstand(d, u), g = h / GR, t = H.reken(Math.max(h, -13 * GR)), Eh = horizontaal(t), Ez = t.zon.map(x => x * Math.max(0, t.zy));
    zr.set(Math.sin(az) * Math.cos(h), Math.sin(h), -Math.cos(az) * Math.cos(h)); nacht = 1 - glad(-9, 0, g);
    const nu = [0, 1, 2].map(c => Eh[c] + Ez[c]), nl = Math.max(lum(nu), 1e-7), ml = Math.max(MEET(Eh, h > -.01 ? t.zon : [0, 0, 0], h) * rm, 1e-7), k = Math.min(STERKTE * tabel(HELDER, g) / ml, STERKTE / rl * 260) * glad(-15, -11, g), wb = WB.map((w, c) => k * w * (1 + .3 * ((nl / Math.max(nu[c], 1e-7)) / w - 1) * glad(20, 2, g) * glad(-1, 5, g)) ); // k = lichtsterkte in onze eenheden
    // nachthemel: licht van dorp, kassen en haven tegen de lucht, naar de horizon toe warmer
    const nn = 1 - glad(-8, -2, g), nK = [.028 * nn, .051 * nn, .098 * nn], nH = [.074 * nn, .097 * nn, .149 * nn];
    // zon of maan
    // Warme strijkzon en koel invullicht. De richting blijft die van de
    // astronomische zon, ook bij draaien of bij gebruik van de knop Nu.
    const goud=glad(.4,7,g)*glad(31,13,g);
    const zonTint=[1+.22*goud,1-.085*goud,1-.34*goud];
    const blauw = 1 - glad(-4, 4, g);
    const luchtTint=[1-.205*goud-.14*blauw,1-.103*goud+.08*blauw,1+.065*goud+.35*blauw];
    const zk = t.zon.map((x, c) => x * wb[c] * zonTint[c]), maan = glad(-3, -9, g) * .16, dagz = g > -1.4; licht.copy(dagz ? zr : UG.maan.value); if (licht.y < .05) { licht.y = .05; licht.normalize(); }
    const zc = dagz ? zk : [maan * .62, maan * .88, maan * 1.23]; Z.forEach(z => { z.l.color.setRGB(zc[0], zc[1], zc[2], THREE.LinearSRGBColorSpace); z.x = null; }); Z.forEach((z, i) => { z.l.intensity = i ? 0 : 1; }); U.luZonR.value.copy(licht); U.luZonK.value.setRGB(zc[0], zc[1], zc[2], THREE.LinearSRGBColorSpace);
    // hemellicht als sferische harmonischen: lucht, wolken en teruggekaatst licht van de grond en de gevels
    SH.fill(0); const wolk = [0, 1, 2].map(c => (zk[c] * .5 + Eh[c] * wb[c] * .9) / Math.PI + nK[c] * 1.5), grond = [0, 1, 2].map(c => GROND[c] * (Ez[c] * wb[c] * .62 + Eh[c] * wb[c]) / Math.PI + nK[c] * .5), zx = Math.sin(az), zz = -Math.cos(az), bij = (x, y, z, L, w) => { const Y = [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)]; for (let i = 0; i < 9; i++) for (let c = 0; c < 3; c++) SH[i * 3 + c] += Y[i] * L[c] * w; }, Lp = [0, 0, 0];
    for (let j = 0; j < NEN; j++) { const s = (j + .5) / NEN, el = Math.asin(s), q = Math.cos(el); for (let i = 0; i < NAN * 2; i++) { const a = (i + .5) / NAN * Math.PI, ah = a > Math.PI ? 2 * Math.PI - a : a, ca = Math.cos(a), sa = Math.sin(a), x = (zx * ca - zz * sa) * q, z = (zz * ca + zx * sa) * q, w = 2 * Math.PI / (NAN * 2) / NEN; H.kleur(t, el, ah, u3);
      for (let c = 0; c < 3; c++) Lp[c] = (u3[c] * wb[c]) * (1 - DEK) + wolk[c] * DEK + nK[c] + (nH[c] - nK[c]) * (1 - s); const l = lum(Lp); for (let c = 0; c < 3; c++) Lp[c] = (Lp[c] + (l - Lp[c]) * .3) * OPEN; // een camera ziet schaduw minder blauw en, met tegenlichtcorrectie, wat lichter dan hij is
      bij(x, s, z, Lp, w); bij(x, -s, z, grond, w * OPEN); } }
    for(let i=0;i<SH.length;i++) SH[i]*=luchtTint[i%3];
    // hemelgewelf
    UG.tabA.value?.dispose(); UG.tabB.value?.dispose(); UG.tabA.value = tex(t.A, t); UG.tabB.value = tex(t.B, t); UG.tab.value.set(t.NA, t.NE); UG.zr.value.copy(zr); UG.zk.value.setRGB(...zk, THREE.LinearSRGBColorSpace); UG.schaal.value.set(...wb); UG.nacht.value = nn; UG.nachtK.value.setRGB(...nK, THREE.LinearSRGBColorSpace); UG.nachtH.value.setRGB(...nH, THREE.LinearSRGBColorSpace);
    // onder de horizon staan hoge wolken nog in de zon
    const wz = zk.map((x, c) => x * .2 + (g < 3 ? [1, .5, .34][c] * lum(Eh.map((x, i) => x * wb[i])) * .28 * glad(-6, -1, g) * glad(3, 0, g) : 0)), wh = [0, 1, 2].map(c => (Eh[c] * wb[c] * 1.05 + Ez[c] * wb[c] * .16) / Math.PI + nH[c] * .5); UG.wZon.value.setRGB(...wz, THREE.LinearSRGBColorSpace); UG.wHem.value.setRGB(...wh, THREE.LinearSRGBColorSpace);
    // nevel in de kleur van de horizon
    const hor = a => { const s = [0, 0, 0]; for (const e of [.012, .03, .06]) { H.kleur(t, e, a, u3); for (let c = 0; c < 3; c++) s[c] += (u3[c] * wb[c] * 1.3 + nH[c]) / 3; } return s; }; const A = hor(Math.PI / 2); U.luNevA.value.setRGB(...A, THREE.LinearSRGBColorSpace); U.luNevZ.value.setRGB(...hor(.12), THREE.LinearSRGBColorSpace); U.luNevT.value.setRGB(...hor(Math.PI), THREE.LinearSRGBColorSpace); U.luNevZR.value.set(zx, zz, 0).normalize(); 
    // Lagere zonnestand geeft meer verstrooiing over de polders.
    const waas=(1+.46*glad(34,3,g))*(1-.49*nn);
    U.luNevE.value.set(.00032*waas,.000355*waas,.000405*waas,65);
    UG.onder.value.setRGB(...A.map(x => x * .8), THREE.LinearSRGBColorSpace); scene.fog.color.setRGB(...A, THREE.LinearSRGBColorSpace);
    const n = 1 - glad(-3, 7, g); U.luLampK.value.setRGB(1, .595, .29).multiplyScalar(n * 90); if (n > 0) lampen(); if (punten) punten.visible = n > 0; if (NA) NA.sterk(.044 + .055 * n); K.M.licht.emissiveIntensity = n * 1.05; for (const f of K.opUur) f(n, g);
    WOLK.zon(licht); if (TEST && geteld) WOLK.direct(); omg.vuil = true;
  }

  // ---------- lantaarns: een plattegrond (1 m per punt) met per plek de richting en sterkte van het lantaarnlicht, achter gebouwen donker
  let lampStand = ''; const pauze = () => new Promise(r => setTimeout(r, 0)); let lt = 0; const vol = () => !TEST && performance.now() - lt > 7; // buiten de testbeelden rekenen in stukjes van 7 ms, dan hapert het schuiven aan de tijd niet
  // Houd de dichtstbijzijnde lampkoppen apart voor hun spiegelbeeld op straat.
  // Geen extra renderpass. De zevende afstand verzacht de overgang aan de rand.
  let lampKoppen=[],lampX=Infinity,lampZ=Infinity;
  function straatglans(){
    const G=K.grondU;
    if(!G?.nat?.value||!G.gKop||!lampKoppen.length||U.luLampK.value.r<=0)return;
    const x=cam.position.x,z=cam.position.z;
    if((x-lampX)**2+(z-lampZ)**2<1)return;
    lampX=x; lampZ=z;
    const l=G.gKop.value;
    let grens=55*55;
    for(const a of l)a.w=grens;
    for(const p of lampKoppen){
      const d=(p[0]-x)**2+(p[2]-z)**2;
      if(d>=grens)continue;
      let i=l.length;
      while(i>0&&d<l[i-1].w)i--;
      if(i===l.length){grens=d;continue;}
      grens=l[l.length-1].w;
      for(let j=l.length-1;j>i;j--)l[j].copy(l[j-1]);
      l[i].set(p[0],p[1],p[2],d);
    }
    for(const a of l)a.w=glad(0,8,Math.sqrt(grens)-Math.sqrt(a.w));
  }
  async function lampen() {
    // Neem steeds het midden van het lichtgevende glas, ook bij vervangen
    // armaturen op het plein en bij dubbele koppen op een parkeerplaats.
    if(lampStand)return; // nieuw('straat') en hersteld() maken de kaart ongeldig
    const vak=new Map(),l=[];
    scene.traverse(m=>{
      if(m.name!=='straat_kop'||!m.geometry)return;
      const p=m.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const a=Math.round(x),b=Math.round(z);
        let q=null;
        for(let s=0;s<9&&!q;s++){
          const r=vak.get((a+s%3-1)+','+(b+(s/3|0)-1));
          if(r&&Math.hypot(r[0]/r[3]-x,r[2]/r[3]-z)<.84)q=r;
        }
        if(!q){q=[0,0,0,0];vak.set(a+','+b,q);l.push(q);}
        q[0]+=x; q[1]+=y; q[2]+=z; q[3]++;
      }
    });
    for(const q of l){q[0]/=q[3];q[1]/=q[3];q[2]/=q[3];q.length=3;}
    const s = l.length + ''; if (s === lampStand || !l.length) return; lampStand = s; lampKoppen=l; lampX=Infinity; lt = performance.now(); schijn(l); const N = 1600, V = new Float32Array(N * N * 4), dicht = new Uint8Array(N * N);
    for (const r of K.panden || []) { if (vol()) { await pauze(); if (lampStand !== s) return; lt = performance.now(); } const f = r[8]; let y0 = 1e9, y1 = -1e9; for (let i = 1; i < f.length; i += 2) { y0 = Math.min(y0, 2000 - f[i]); y1 = Math.max(y1, 2000 - f[i]); } for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(N - 1, y1); y++) { const X = []; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const a = 2000 - f[i + 1], b = 2000 - f[j + 1]; if ((a > y + .5) !== (b > y + .5)) X.push(f[i] + 400 + (f[j] - f[i]) * (y + .5 - a) / (b - a)); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.max(0, Math.ceil(X[i] - .2)); x < Math.min(N, X[i + 1] - .3); x++) dicht[y * N + x] = 1; } }
    for (const [X, Y, Zz] of l) { if (vol()) { await pauze(); if (lampStand !== s) return; lt = performance.now(); } const cx = X + 800, cy = Zz + 850, S = 26, gy = (K.hoogte(X + 400, 1150 - Zz) ?? Y - 4), h = Math.max(2.5, Y - gy); for (let y = Math.max(0, Math.floor(cy - S)); y < Math.min(N, cy + S); y++) for (let x = Math.max(0, Math.floor(cx - S)); x < Math.min(N, cx + S); x++) { const dx = cx - x - .5, dy = cy - y - .5, q = Math.hypot(dx, dy); if (q > S) continue; let vrij = true; for (let t = 1; t < q; t += 1) if (dicht[(y + .5 + dy * t / q | 0) * N + (x + .5 + dx * t / q | 0)]) { vrij = false; break; } if (!vrij) continue; const H1 = h - .4, d2 = q * q + H1 * H1, d = Math.sqrt(d2), e = 1 / d2 * (1 - (q / S) ** 2) * (.35 + .65 * Math.min(1, H1 / d * 1.6)), o = (y * N + x) * 4; V[o] += dx / d * e; V[o + 1] += H1 / d * e; V[o + 2] += dy / d * e; V[o + 3] += e; } }
    const hf = new Uint16Array(V.length); for (let i = 0; i < V.length; i++) { if (V[i]) hf[i] = THREE.DataUtils.toHalfFloat(V[i]); if (!(i & 131071) && vol()) { await pauze(); if (lampStand !== s) return; lt = performance.now(); } } const t = new THREE.DataTexture(hf, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.luLamp.value?.dispose?.(); U.luLamp.value = t; omg.vuil = true;
  }
  // de lampen zelf: een lichtpunt met een kleine stralenkrans, ook van ver te zien
  let punten = null; const puntM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { luLampK: U.luLampK, luBel: U.luBel, luNa: U.luNa, hoog: { value: 600 } },
    vertexShader: 'uniform float hoog;varying float vK;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float z=max(-p.z,.5);p.xyz*=1.-min(.35/z,.5);gl_Position=projectionMatrix*p;float s=hoog*projectionMatrix[1][1]*1.1/z;vK=min(1.,s/3.)*mix(1.,.45,smoothstep(150.,700.,z));gl_PointSize=clamp(s*1.44,4.,hoog*.44);}',
    fragmentShader: `uniform vec3 luLampK;varying float vK;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float k=(1.-smoothstep(.056,.184,r))*2.82+exp(-r*r*14.)*.235+pow(1.-r,2.)*.074;
      gl_FragColor=vec4(luLampK*vec3(.066,.06,.053)*k*vK,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  function schijn(l) { if (punten) { punten.removeFromParent(); punten.geometry.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(l.flatMap(p => [p[0], p[1], p[2]])), 3)); punten = new THREE.Points(g, puntM); punten.name = 'lampschijn'; punten.renderOrder = 950; punten.frustumCulled = false; punten.visible = U.luLampK.value.r > 0; scene.add(punten); }
  const zwart = new THREE.DataTexture(new Uint8Array(4), 1, 1); zwart.needsUpdate = true; U.luLamp.value = zwart;

  // ---------- naar buiten
  let foto = null, portretAan = false;
  function portret(aan) {
    portretAan = !!aan;
    if(portretAan) foto ??= LUCHT_PORTRET(R, WOLK);
    else foto?.weg();
  }
  function kwaliteit(n) { stand = klem(Math.round(n), 0, 2); if (NA) { NA.zet(stand); if (stand === 0) NA.weg(); } omg.vuil = true; }
  function nieuw(naam) { // een module is net geladen
    if (!naam || naam === 'bijzonder' || naam === 'verkeer') beweging?.nieuw();
    if (!naam || naam === 'straat') { const weg = []; scene.traverse(m => { if (m.material && m.material.map && m.material.map === K.TEX.plas) weg.push(m); }); for (const m of weg) m.removeFromParent(); lampStand = ''; if (nacht > 0) lampen(); } // de lichtvlekken op de grond komen nu uit de lantaarnkaart
    omg.vuil = true; for (const z of Z) z.x = null;
  }
  nieuw(); let tijd = 0, geteld = false;
  return Object.defineProperties(naar, Object.getOwnPropertyDescriptors({ zon, hemel: null, zomer, zetTijd, schaduw, kwaliteit, portret, nieuw, get stand() { return stand; }, get uur() { return uur; }, opnieuw() { for (const z of Z) z.x = null; omg.vuil = true; },
    hersteld() { foto?.weg(); Z.forEach(maakKaart); U.luD.value = U.luS0.value; beweging?.herstel(); if (NA) NA.weg(); WOLK.herstel(); omg.vuil = true; lampStand = ''; if (nacht > 0) lampen(); },
    teken(dt) { tijd += dt; luGolfTijd.value=tijd; straatglans(); beeld++; if (!geteld) { geteld = true; WOLK.direct(); } WOLK.gewelf.position.copy(cam.position); const w = K.M.water; if (w.normalMap) w.normalMap.offset.set(tijd * .006, tijd * .004); WOLK.stap(dt, rustig);
      const apart = !!beweging && stand === 2;
      if (apart !== eigenKaart) { eigenKaart = apart; for (const z of Z) z.x = null; }
      try {
        schaduw(); naar.beweegt = !!beweging?.teken(apart, naar.snel);
        if (beeld > 1 && (stand > 0 || omg.vuil)) spiegel();
        if (portretAan) foto.teken(scene, cam, tijd, stand > 0 ? NA : null);
        else if (NA && stand > 0) NA.teken(scene, cam, tijd, null, naar.rijauto); else { R.setRenderTarget(null); R.render(scene, cam); }
      } finally { beweging?.klaar(); }
    },
    maat(b, h, s) { puntM.uniforms.hoog.value = (h || innerHeight) * (s || 1) * .5; } }));
}
