// LICHT 4/4: nabewerking, alleen op de computer. Het beeld wordt eerst in hoge lichtomvang getekend (met MSAA), daarna:
//  1. omgevingsschaduw uit de diepte (GTAO): hoeken, plinten, onder auto's en goten. Werkt alleen op het deel van het licht dat uit de hemel komt (alfa);
//  2. lichte gloed (bloom) rond wat echt fel is; 3. ontwikkelen met AgX, zelfde formule als op de telefoon; 4. lichte verscherping en ruis tegen strepen.
'use strict';
const LUCHT_NA = (R, W) => { // W = LUCHT_WOLKEN (voor het tekenen van een schermvullend vlak)
  const v = value => ({ value }), VS = W.VS, { pas } = W;
  const mat = (u, f, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: u, vertexShader: VS, fragmentShader: 'in vec2 vU;out vec4 uit;' + f, ...extra });
  const doel = (w, h, type = THREE.HalfFloatType, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { depthBuffer: false, type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
  let w = 0, h = 0, beeld = null, ao1 = null, ao2 = null, g = [], stand = 2;
  const U = { beeld: v(null), diep: v(null), ao: v(null), px: v(new THREE.Vector2()), proj: v(new THREE.Vector4()), nabij: v(new THREE.Vector2()), kant: v(new THREE.Vector2()), bron: v(null), stap: v(new THREE.Vector2()), gloed: v(null), eerste: v(false), sterk: v(.035), aoK: v(1), scherp: v(-.115), luBel: LUCHT.U.luBel };
  const DIEP = 'uniform highp sampler2D diep;uniform vec2 nabij;uniform vec4 proj;float zz(vec2 u){float d=textureLod(diep,u,0.).r;return nabij.x*nabij.y/(nabij.y-d*(nabij.y-nabij.x));}vec3 pp(vec2 u){float z=zz(u);return vec3((u*2.-1.)*proj.xy*z,-z);}';
  const aoM = mat(U, `uniform vec2 px;${DIEP}
    void main(){float d0=textureLod(diep,vU,0.).r;if(d0>=.99999){uit=vec4(1.);return;}
      vec3 P=pp(vU);float z=-P.z;if(z>140.){uit=vec4(1.);return;}
      vec3 a=pp(vU+vec2(px.x,0.))-P,b=P-pp(vU-vec2(px.x,0.)),c=pp(vU+vec2(0.,px.y))-P,e=P-pp(vU-vec2(0.,px.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
      vec3 V=normalize(-P);P+=N*z*.0012;const float RS=1.5;float rs=RS/(proj.y*z)*.5;rs=min(rs,.22); // 1,5 m in de wereld, als deel van de beeldhoogte
      if(rs<px.y*1.5){uit=vec4(1.);return;}
      float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),m=fract(52.9829189*fract(dot(gl_FragCoord.yx+41.,vec2(.06711056,.00583715))));float som=0.,contact=0.;
      const int SN=3,ST=5;
      for(int s=0;s<SN;s++){float f=(float(s)+n)*3.14159265/float(SN);vec2 o=vec2(cos(f),sin(f));vec3 D=vec3(o,0.),oD=D-dot(D,V)*V,ax=normalize(cross(D,V)),pN=N-ax*dot(N,ax);float lN=length(pN),cn=clamp(dot(pN,V)/max(lN,1e-4),-1.,1.),sg=sign(dot(oD,pN)),nn=sg*acos(cn);
        float rand=0.;float h0=cos(nn-1.5707963),h1=cos(nn+1.5707963);vec2 so=vec2(o.x*px.x/px.y,o.y)*rs;
        for(int t=0;t<ST;t++){float q=(float(t)+m)/float(ST);q*=q;vec2 u=so*q+o*px*1.2;vec3 A=pp(vU+u)-P,B=pp(vU-u)-P;float la=length(A),lb=length(B),wa=1.-smoothstep(RS*.35,RS,la),wb=1.-smoothstep(RS*.35,RS,lb);
          // Benut dezelfde dieptemonsters voor contact binnen 32 cm van het oppervlak.
          vec2 bereik=vec2(la,lb);
          vec2 hoek=vec2(dot(A,N),dot(B,N))/max(bereik,vec2(.0001));
          vec2 nabijheid=smoothstep(vec2(.08),vec2(.68),hoek)*(1.-smoothstep(vec2(.065),vec2(.32),bereik));
          rand=max(rand,max(nabijheid.x,nabijheid.y));
          h1=max(h1,mix(cos(nn+1.5707963),dot(A/la,V),wa));h0=max(h0,mix(cos(nn-1.5707963),dot(B/lb,V),wb));}
        float x0=-acos(clamp(h0,-1.,1.)),x1=acos(clamp(h1,-1.,1.));x0=nn+max(x0-nn,-1.5707963);x1=nn+min(x1-nn,1.5707963);
        contact+=rand;
        som+=lN*.25*((-cos(2.*x0-nn)+cn+2.*x0*sin(nn))+(-cos(2.*x1-nn)+cn+2.*x1*sin(nn)));}
      float ao=clamp(som/float(SN),0.,1.);ao*=1.-.40*contact/float(SN);ao=mix(ao,1.,smoothstep(70.,140.,z));uit=vec4(ao,0.,0.,1.); }`);
  // vervagen langs vlakken op gelijke diepte
  const vaagM = mat(U, `uniform sampler2D bron;uniform vec2 stap;${DIEP}void main(){float z=zz(vU),s=textureLod(bron,vU,0.).r*1.6,w=1.6;float dz=(zz(vU+stap)-zz(vU-stap))*.5;for(int i=1;i<=3;i++){float f=float(i);vec2 o=stap*f;float g=exp(-f*f*.14);float a=zz(vU+o),b=zz(vU-o),q=g*exp(-abs(a-z-dz*f)*14./(.3+z*.12)),r=g*exp(-abs(b-z+dz*f)*14./(.3+z*.12));s+=textureLod(bron,vU+o,0.).r*q+textureLod(bron,vU-o,0.).r*r;w+=q+r;}uit=vec4(s/w,0.,0.,1.);}`);
  const neerM = mat(U, `uniform sampler2D bron;uniform vec2 stap;uniform bool eerste;
    // Selecteer felle pixels bij het maken van het eerste halve beeld.
    // Een geleidelijke drempel houdt kleine lampen stabiel in beweging.
    vec3 lichtkern(vec3 k){
      float top=max(k.r,max(k.g,k.b));
      float rand=clamp(top-.8,.0,1.2);
      float energie=max(top-1.4,rand*rand/2.4);
      return k*(energie/max(top,.001));
    }
    void main(){vec4 o=stap.xyxy*vec4(-1.,-1.,1.,1.);vec3 a=min(texture(bron,vU+o.xy).rgb,40.),b=min(texture(bron,vU+o.zy).rgb,40.),c=min(texture(bron,vU+o.xw).rgb,40.),d=min(texture(bron,vU+o.zw).rgb,40.);
    if(eerste){a=lichtkern(a);b=lichtkern(b);c=lichtkern(c);d=lichtkern(d);}
    uit=vec4((a+b+c+d)*.25,1.);}`);
  const opM = mat(U, `uniform sampler2D bron;uniform vec2 stap;void main(){// Vier bilineaire monsters voor een zachte gloed.
    vec2 h=stap*.5;
    vec3 s=texture(bron,vU+h).rgb+texture(bron,vU-h).rgb
          +texture(bron,vU+vec2(h.x,-h.y)).rgb+texture(bron,vU+vec2(-h.x,h.y)).rgb;
    uit=vec4(s*.178,1.);}`, { blending: THREE.AdditiveBlending });
  // Dunne nevel tussen kijker en eerste oppervlak. Een verlichte opening
  // telt vooral mee als ook een boom of gevel vlak naast de lichtbaan staat.
  let bundels = null;
  const kijk = new THREE.Vector3(), zon = LUCHT.U;
  U.stralen = v(null); U.straalK = v(new THREE.Vector3());
  const Z = { diep: U.diep, nabij: U.nabij, proj: U.proj, luSM: zon.luSM,
    luS0: zon.luS0, luS1: zon.luS1, luZonR: zon.luZonR, wereld: v(new THREE.Matrix4()), tijd: v(0) };
  const zonM = mat(Z, `${DIEP}
    uniform highp sampler2DShadow luS0,luS1;
    uniform mat4 luSM[3],wereld;
    uniform vec3 luZonR;
    float opening(highp sampler2DShadow kaart,vec3 p,float breed){
      float licht=textureLod(kaart,p,0.);
      if(licht<.01)return 0.;
      vec3 a=vec3(breed,.4*breed,0.);
      return licht*(1.-.5*(textureLod(kaart,p+a,0.)+textureLod(kaart,p-a,0.)));
    }
    float vrij(vec3 p){
      vec3 a=(luSM[0]*vec4(p,1.)).xyz;
      if(max(abs(a.x-.5),abs(a.y-.5))<.45)return opening(luS0,a,.042);
      vec3 b=(luSM[1]*vec4(p,1.)).xyz;
      if(max(abs(b.x-.5),abs(b.y-.5))<.48)return opening(luS1,b,.0115);
      return 0.;
    }
    void main(){
      vec3 r=mat3(wereld)*vec3((vU*2.-1.)*proj.xy,-1.);
      float cosZ=dot(normalize(r),luZonR);
      uit=vec4(0.);
      if(cosZ<.69)return;
      float stap=min(zz(vU),45.)/20.,som=0.;
      float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<20;i++){
        float l=(float(i)+n)*stap;
        vec3 p=wereld[3].xyz+r*l;
        float mist=smoothstep(.15,4.2,p.y)*(1.-smoothstep(11.,23.,p.y))*(1.-smoothstep(17.,45.,l));
        if(mist>.001)som+=vrij(p)*mist;
      }
      float fase=smoothstep(.69,.99,cosZ)*(.3+.7*smoothstep(.93,1.,cosZ));
      uit=vec4(vec3(som*stap*fase),1.);
    }`);
  // Stof beweegt in wereldcoördinaten en verdwijnt in de schaduw en aan de randen.
  const stofG = new THREE.BufferGeometry(), korrels = new Float32Array(360*3);
  for(let i=0;i<korrels.length;i++) korrels[i]=10*((Math.sin(i*37.1)*47521.352)%1);
  stofG.setAttribute('position',new THREE.BufferAttribute(korrels,3));
  const stof = new THREE.Points(stofG,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3, uniforms:Z, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`uniform float tijd;uniform mat4 luSM[3];uniform vec3 luZonR;
    out float k;out vec3 schaduw;
    void main(){
      vec3 d=mod(position+vec3(.105*tijd,.048*sin(tijd+position.x),.04*tijd)-cameraPosition+5.,10.)-5.;
      vec3 p=d+cameraPosition;
      schaduw=(luSM[0]*vec4(p,1.)).xyz;
      float l=length(d);
      k=smoothstep(.76,.985,dot(normalize(d),luZonR))
        *smoothstep(.4,1.3,l)*(1.-smoothstep(3.,5.,l))*(1.-smoothstep(9.,17.,p.y));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=clamp(4.5/max(l,.2),1.3,3.2);
    }`,
    fragmentShader:`in float k;in vec3 schaduw;uniform highp sampler2DShadow luS0;
    out vec4 uit; void main(){
      float zon=textureLod(luS0,schaduw,0.);
      uit=vec4(1.,.79,.46,.54*k*zon*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`
  }));
  stof.name='stof in zonlicht'; stof.frustumCulled=false; stof.visible=false;
  function tegenlicht(scene,cam,tijd) {
    const r=zon.luZonR.value, k=zon.luZonK.value;
    const aan=stand===2 && k.r>.35 && r.y>.06 && cam.position.y<23 && cam.getWorldDirection(kijk).dot(r)>.20;
    if(aan && !stof.parent)scene.add(stof);
    stof.visible=aan; Z.tijd.value=tijd;
    return aan;
  }
  function stralen(cam, aan) {
    if(!aan){ U.stralen.value=wit; U.straalK.value.setScalar(0); return; }
    Z.wereld.value.copy(cam.matrixWorld);
    if(!bundels)bundels=doel(w>>2,h>>2);
    pas(zonM,bundels);
    U.stralen.value=bundels.texture;
    const k=zon.luZonK.value;
    const zicht=THREE.MathUtils.smoothstep(kijk.dot(zon.luZonR.value),.20,.56);
    const hoogte=THREE.MathUtils.smoothstep(zon.luZonR.value.y,.06,.12);
    U.straalK.value.set(k.r,k.g*.94,k.b*.79).multiplyScalar(.006*zicht*hoogte);
  }
  // De sluitertijd hangt af van de verplaatsing van de auto. Een draaibeweging
  // van de muis komt daar niet in voor. Zet de zichtstraal om naar autocoördinaten.
  U.rit=v(new THREE.Vector4()); U.naarAuto=v(new THREE.Matrix4());
  U.boxMin=v(new THREE.Vector3()); U.boxMax=v(new THREE.Vector3());
  U.asVoor=v(new THREE.Vector4()); U.asAchter=v(new THREE.Vector4());
  const oogV=new THREE.Vector3();
  function rijbeeld(q,cam){
    U.rit.value.set(0,0,0,0);
    if(!q||stand<2)return;
    const {A,G,m}=q,snel=Math.hypot(A.v[0],A.v[2]);
    if(snel<6)return;
    const kracht=THREE.MathUtils.smoothstep(snel,6,24);
    oogV.fromArray(A.v).applyMatrix3(assen.setFromMatrix4(cam.matrixWorldInverse));
    U.rit.value.set(oogV.x,oogV.y,oogV.z,kracht);
    U.naarAuto.value.copy(m.groep.matrixWorld).invert().multiply(cam.matrixWorld);
    U.boxMin.value.fromArray(G.doos[0]).addScalar(-.09);
    U.boxMax.value.fromArray(G.doos[1]).addScalar(.09);
    for(let i=0;i<2;i++){
      const as=G.wielen[i];
      (i===0?U.asVoor:U.asAchter).value.set(as.x,as.R,as.z,as.b);
    }
  }
  const assen=new THREE.Matrix3();
  const RIJD=`${DIEP}
    uniform vec4 rit,asVoor,asAchter;
    uniform mat4 naarAuto;
    uniform vec3 boxMin,boxMax;
    vec2 scherm(vec3 p){return .5+p.xy/(-2.*proj.xy*p.z);}
    bool koets(vec3 p){
      vec3 a=(naarAuto*vec4(p,1.)).xyz;
      return all(greaterThan(a,boxMin)) && all(lessThan(a,boxMax));
    }
    vec3 veeg(vec3 scherpK){
      if(rit.w<.001)return scherpK;
      vec3 p=pp(vU);
      if(-p.z>54.)return scherpK;
      bool eigen=koets(p);
      vec2 spoor;
      if(eigen){
        vec3 a=(naarAuto*vec4(p,1.)).xyz;
        vec4 asW=abs(a.x-asVoor.x)<abs(a.x-asAchter.x)?asVoor:asAchter;
        vec2 wiel=a.xy-asW.xy;
        if(length(wiel)>asW.y||abs(abs(a.z)-asW.z)>asW.w*.65)return scherpK;
        vec3 draai=transpose(mat3(naarAuto))*vec3(wiel.y,-wiel.x,0.)*(length(rit.xyz)/asW.y);
        spoor=scherm(p+.009*draai)-vU;
      }else{
        spoor=(scherm(p+rit.xyz*.019)-vU)*(1.-smoothstep(15.,54.,-p.z));
      }
      float rand=smoothstep(.04,.53,length(vU-.5));
      spoor*=rit.w*(eigen?1.:.28+.85*rand);
      float pixels=length(spoor/px);
      if(pixels<.85)return scherpK;
      spoor*=min(1.,26./pixels);
      vec3 som=vec3(0.); float totaal=0.;
      for(int i=0;i<9;i++){
        float f=(float(i)-4.)*.125;
        vec2 u=vU+spoor*f;
        vec3 t=pp(u);
        if(koets(t)!=eigen)continue;
        float g=(1.-abs(f)*.57)*(1.-smoothstep(.15,.55,abs(t.z/p.z-1.)));
        som+=textureLod(beeld,u,0.).rgb*g; totaal+=g;
      }
      return mix(scherpK,onw(som/max(totaal,.001)),smoothstep(.85,3.8,pixels)*.94);
    }`;
  const slotM = mat(U, `uniform sampler2D beeld,ao,gloed,stralen;uniform vec3 straalK;vec3 sluier;uniform vec2 px;uniform float sterk,aoK,scherp;${LUCHT.AGX}
    vec3 punt(vec2 u){vec4 k=textureLod(beeld,u,0.);float a=k.a>.95?.45:clamp((k.a-.01)/.9,0.,1.),o=mix(1.,textureLod(ao,u,0.).r,aoK);o=mix(1.,o*o*.35+o*.65,a);return k.rgb*o;}
    vec3 onw(vec3 c){return luAgx(c+sluier);}
    ${RIJD}
    void main(){
      sluier=textureLod(gloed,vU,0.).rgb*sterk;
      if(straalK.r>0.){
        // Middel een klein kruis om de spikkels van de bemonstering te onderdrukken.
        vec2 o=px*vec2(2.6,0.);
        float mist=textureLod(stralen,vU+o,0.).r+textureLod(stralen,vU-o,0.).r
          +textureLod(stralen,vU+o.yx,0.).r+textureLod(stralen,vU-o.yx,0.).r;
        sluier+=mist*.25*straalK;
      }
      vec3 m=onw(punt(vU)),a=onw(punt(vU+vec2(px.x,0.))),b=onw(punt(vU-vec2(px.x,0.))),c=onw(punt(vU+vec2(0.,px.y))),d=onw(punt(vU-vec2(0.,px.y)));
      vec3 lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d)));vec3 s=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-4),0.,1.))*scherp;vec3 vlak=(hi-lo)/max(hi,1e-4);s*=smoothstep(.02,.09,max(vlak.r,max(vlak.g,vlak.b)));m=clamp((m+(a+b+c+d)*s)/(1.+4.*s),lo*.92,min(hi*1.08,vec3(1.))); // verscherpen naar plaatselijk contrast; in een effen vlak (lucht) niet, daar versterkt het alleen ruis
      m=veeg(m);
      m=mix(1.055*pow(max(m,0.),vec3(.41666))-.055,m*12.92,step(m,vec3(.0031308)));
      float li=dot(m,vec3(.2126,.7152,.0722));m*=mix(vec3(.955,.99,1.06),vec3(1.045,1.008,.95),smoothstep(.12,.72,li)); // zoals op een foto: koele schaduw, warme zon
      vec2 rv=vU-.5;m*=1.-.2*smoothstep(.16,.62,dot(rv,rv)*1.25); // lichte randverdonkering van een lens
      float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));uit=vec4(m+(n-.5)/255.,1.);}`);
  slotM.toneMapped = false;
  const wit = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); wit.needsUpdate = true;
  const TAA = typeof LUCHT_TAA === 'undefined' ? null : LUCHT_TAA.maak(R, { mat, doel, pas }); // rustig beeld: lucht_taa.js mengt opeenvolgende beelden, voor de gloed en het ontwikkelen
  function maat() { const s = R.getDrawingBufferSize(new THREE.Vector2()); if (s.x === w && s.y === h) return; weg(); w = s.x; h = s.y; const MS = stand === 1 || w * h > 5.5e6 ? 2 : 4;
    beeld = doel(w, h, THREE.HalfFloatType, { depthBuffer: true, samples: MS }); beeld.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = w >> 1, hh = h >> 1; ao1 = doel(hw, hh, THREE.UnsignedByteType); ao2 = doel(hw, hh, THREE.UnsignedByteType); g = []; for (let i = 1; i <= 6 && (w >> i) > 4 && (h >> i) > 4; i++) g.push(doel(w >> i, h >> i)); }
  function weg() { TAA?.weg(); for (const d of [beeld, ao1, ao2, bundels, ...g]) if (d) { d.depthTexture?.dispose(); d.dispose(); } bundels = beeld = null; w = h = 0; }
  return { weg, maat, zet(n) { if (stand !== n && beeld) weg(); stand = n; if (TAA) LUCHT_TAA.wis(); }, sterk(x) { U.sterk.value = x; }, get beeld() { return beeld; },
    teken(scene, cam, tijd, uitvoer=null, auto=null) { maat(); const zonAan=tegenlicht(scene,cam,tijd); const n = TAA ? TAA.begin(cam, w, h, scene) : 1, I = R.info.render, tel = {}; let klaar = beeld; // n = aantal deelbeelden: 1 tijdens het lopen, 8 bij losse testbeelden
     for (let k = 0; k < n; k++) { LUCHT.U.luNa.value = 1; TAA?.schuif(cam, k); R.setRenderTarget(beeld); R.render(scene, cam); TAA?.terug(cam); LUCHT.U.luNa.value = 0;
      U.beeld.value = beeld.texture; U.diep.value = beeld.depthTexture; U.nabij.value.set(cam.near, cam.far); U.proj.value.set(cam.aspect * Math.tan(cam.fov * Math.PI / 360), Math.tan(cam.fov * Math.PI / 360), 0, 0);
      if (stand > 1) { U.px.value.set(1 / ao1.width, 1 / ao1.height); pas(aoM, ao1); U.bron.value = ao1.texture; U.stap.value.set(1 / ao1.width, 0); pas(vaagM, ao2); U.bron.value = ao2.texture; U.stap.value.set(0, 1 / ao1.height); pas(vaagM, ao1); U.ao.value = ao1.texture; } else U.ao.value = wit;
      const m = TAA?.meng(cam, beeld, U.ao.value, k); if (m) { klaar = m; U.beeld.value = m.texture; U.ao.value = wit; } U.scherp.value = m ? LUCHT_TAA.scherp : -.115; // (de omgevingsschaduw zit dan al in het gemengde beeld)
      if (k === 0) Object.assign(tel, I); else Object.assign(I, tel); } // de teller van driehoeken en aanroepen blijft die van een beeld
      stof.visible=false; stralen(cam,zonAan); rijbeeld(auto,cam);
      let b = klaar; for (const d of g) { U.eerste.value = d===g[0]; U.bron.value = b.texture; U.stap.value.set(.5 / d.width, .5 / d.height); pas(neerM, d); b = d; }
      for (let i = g.length - 1; i > 0; i--) { U.bron.value = g[i].texture; U.stap.value.set(1 / g[i].width, 1 / g[i].height); pas(opM, g[i - 1]); }
      U.gloed.value = g[0].texture; U.px.value.set(1 / w, 1 / h); pas(slotM, uitvoer); } };
};

// Portret gebruikt de diepte van de bestaande beeldgang. Zonder nabewerking
// krijgt het tijdelijke fotodoel zelf een dieptebuffer.
const LUCHT_PORTRET = (R, W) => {
  const maat = new THREE.Vector2(), U = {
    foto:{value:null},diepte:{value:null},lineair:{value:false},luBel:LUCHT.U.luBel,
    nabij:{value:new THREE.Vector2()}, px:{value:new THREE.Vector2()}
  };
  let rt = null;
  const lens = new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3, toneMapped:false, depthTest:false, depthWrite:false,
    blending:THREE.NoBlending, uniforms:U, vertexShader:W.VS,
    fragmentShader:`in vec2 vU;out vec4 uit;
    uniform sampler2D foto;uniform highp sampler2D diepte;
    uniform bool lineair;uniform vec2 nabij,px;
    ${LUCHT.AGX}
    float meter(vec2 uv) {
      float d=textureLod(diepte,uv,0.).x;
      return nabij.x*nabij.y/(nabij.y-d*(nabij.y-nabij.x));
    }
    void main(){
      vec2 c=vec2(.5),o=vec2(.016,0.);
      float focus=min(meter(c),min(min(meter(c+o),meter(c-o)),min(meter(c+o.yx),meter(c-o.yx))));
      float grens=focus*1.14+.14;
      float onscherp=clamp(1.-grens/meter(vU),0.,1.)*(1.-smoothstep(6.,10.,focus));
      float r=min(16.,.016/px.y)*onscherp;
      vec3 kleur=textureLod(foto,vU,0.).rgb;
      if(r>.45){
        vec3 som=vec3(0.);float totaal=0.;
        float mip=max(0.,log2(r*.29));
        vec2 richting=vec2(1.,0.);
        const int N=28;
        for(int i=0;i<N;i++){
          vec2 uv=vU+richting*px*r*sqrt((float(i)+.5)/float(N));
          richting=mat2(-.73737,.67549,-.67549,-.73737)*richting;
          // Houd scherpe haren, banden en gevelranden buiten de achtergrond.
          float ver=smoothstep(grens,grens*1.18,meter(uv));
          vec3 k=textureLod(foto,uv,mip).rgb;
          float piek=max(k.r,max(k.g,k.b));
          float gewicht=ver*(1.+smoothstep(.48,1.,piek)*3.2);
          som+=k*gewicht;totaal+=gewicht;
        }
        if(totaal>.01)kleur=mix(kleur,som/totaal,smoothstep(.45,2.,r));
      }
      if(lineair){
        kleur=luAgx(kleur);
        kleur=mix(1.055*pow(max(kleur,0.),vec3(.41666))-.055,kleur*12.92,step(kleur,vec3(.0031308)));
      }
      uit=vec4(kleur,1.);
    }`
  });
  function weg() {
    if(rt){rt.depthTexture?.dispose();rt.dispose();rt=null;}
    U.foto.value=U.diepte.value=null;
  }
  function teken(scene,cam,tijd,na) {
    R.getDrawingBufferSize(maat);
    const w=maat.x,h=maat.y;
    if(rt && (rt.width!==w || rt.height!==h || !!rt.depthTexture===!!na))weg();
    if(!rt){
      const type=!na && R.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
      rt=new THREE.WebGLRenderTarget(w,h,{type,depthBuffer:!na,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
      if(!na)rt.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
    }
    if(na)na.teken(scene,cam,tijd,rt);
    else {R.setRenderTarget(rt);R.render(scene,cam);}
    U.foto.value=rt.texture; U.diepte.value=na ? na.beeld.depthTexture : rt.depthTexture;
    U.lineair.value=!na; U.nabij.value.set(cam.near,cam.far); U.px.value.set(1/w,1/h);
    W.pas(lens,null);
  }
  return {teken,weg};
};

