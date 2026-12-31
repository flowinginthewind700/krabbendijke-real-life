// LICHT 3/4: het hemelgewelf dat je ziet. Hemelkleur uit de tabellen van lucht_hemel.js, zon, maan, sterren en wolken.
// Wolken zijn een echte laag van 850 tot 2100 m hoog, straal voor straal doorgerekend naar een ronde hemelkaart (stukje voor stukje per beeld,
// zodat het ook op een telefoon niet hapert). De kaart bewaart alleen vormen: [zonlicht in de wolk, hemellicht in de wolk, sluierwolk, dekking];
// de kleuren komen er elk beeld bij, dus de tijd verschuiven werkt meteen.
'use strict';
const LUCHT_WOLKEN = (R, mobiel) => {
  const v = value => ({ value }), VS = 'out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  const vlak = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))), scene = new THREE.Scene(), cam = new THREE.Camera(); vlak.frustumCulled = false; scene.add(vlak);
  const pas = (mat, doel, laag = 0) => { vlak.material = mat; const a = R.autoClear, s = R.shadowMap.needsUpdate, i = R.info.autoReset; R.autoClear = false; R.shadowMap.needsUpdate = false; R.info.autoReset = false; R.setRenderTarget(doel, laag); R.render(scene, cam); R.autoClear = a; R.shadowMap.needsUpdate = s; R.info.autoReset = i; };
  const RUIS = `
    vec3 h3(ivec3 q){uvec3 p=uvec3(q)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(p.x^p.y^p.z)*1597334673u;uvec3 r=n*uvec3(1597334673u,3812015801u,2798796415u);r^=r>>16u;return vec3(r&uvec3(65535u))/65535.;}
    ivec3 om(ivec3 p,int n){return ((p%n)+n)%n;}
    float cel(vec3 x,int n){x*=float(n);ivec3 i=ivec3(floor(x));vec3 f=fract(x);float d=1.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){ivec3 o=ivec3(a,b,c);vec3 q=vec3(o)+h3(om(i+o,n))-f;d=min(d,dot(q,q));}return 1.-min(1.,sqrt(d));}
    float gl(ivec3 i,vec3 f,int n,ivec3 o){vec3 g=h3(om(i+o,n))*2.-1.;return dot(g,f-vec3(o));}
    float per(vec3 x,int n){x*=float(n);ivec3 i=ivec3(floor(x));vec3 f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);
      return mix(mix(mix(gl(i,f,n,ivec3(0,0,0)),gl(i,f,n,ivec3(1,0,0)),u.x),mix(gl(i,f,n,ivec3(0,1,0)),gl(i,f,n,ivec3(1,1,0)),u.x),u.y),mix(mix(gl(i,f,n,ivec3(0,0,1)),gl(i,f,n,ivec3(1,0,1)),u.x),mix(gl(i,f,n,ivec3(0,1,1)),gl(i,f,n,ivec3(1,1,1)),u.x),u.y),u.z);}`;
  const N3 = 64, ruis = new THREE.WebGL3DRenderTarget(N3, N3, N3, { depthBuffer: false }); { const t = ruis.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false; }
  const ruisM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { z: v(0) }, vertexShader: VS, fragmentShader: `in vec2 vU;out vec4 k;uniform float z;${RUIS}
    void main(){vec3 p=vec3(vU,z);float pf=per(p,4)*.55+per(p,8)*.3+per(p,16)*.15,w4=cel(p,4),w8=cel(p,8),w16=cel(p,16),w=w4*.6+w8*.28+w16*.12;
    float pw=clamp(pf*.9+.5,0.,1.);pw=mix(w*.9,1.,pw);k=vec4(clamp((pw-.28)*1.5,0.,1.),w8*.6+w16*.4,clamp(per(p,3)*.8+.5+per(p,6)*.35,0.,1.),clamp(per(p+.37,8)*.7+per(p+.37,16)*.45+.5,0.,1.));}` });
  const maakRuis = () => { for (let i = 0; i < N3; i++) { ruisM.uniforms.z.value = (i + .5) / N3; pas(ruisM, ruis, i); } R.setRenderTarget(null); };

  // ---------- hemelkaart: stereografisch, midden = recht omhoog, cirkel met straal 1 = horizon
  const M = mobiel ? 1024 : 2048, doel = () => new THREE.WebGLRenderTarget(M, M, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), kaart = [doel(), doel()], DEEL = mobiel ? 8 : 4;
  const UW = { ruis: v(ruis.texture), zon: v(new THREE.Vector3(0, 1, 0)), schuif: v(new THREE.Vector2()), dek: v(.55) };
  const wolkM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: UW, vertexShader: VS, fragmentShader: `in vec2 vU;out vec4 uit;precision highp sampler3D;uniform sampler3D ruis;uniform vec3 zon;uniform vec2 schuif;uniform float dek;
    const float RA=6360000.,H0=850.,H1=2150.;
    float afstand(float m,float h){float q=RA*m;return sqrt(q*q+2.*RA*h+h*h)-q;}
    // dichtheid op plek p (meters, xz verschoven met de wind), a = hoogte
    float dicht(vec3 p,float a,bool fijn){
      float h=(a-H0)/(H1-H0);if(h<0.||h>1.)return 0.;
      vec2 w=texture(ruis,vec3(p.xz/15000.,.17)).ba;float groep=smoothstep(.3,.72,w.x),top=mix(.28,1.,groep*w.y*1.4);
      float vorm=smoothstep(0.,.07,h)*(1.-smoothstep(top*.35,top,h)*.75)*step(h,top),dk=dek*mix(.42,1.36,groep);
      float b=texture(ruis,p/vec3(2700.,2400.,2700.)).r;b=(b*vorm-(1.-dk))/dk;if(b<=0.)return 0.;
      if(fijn){vec3 kr=(texture(ruis,p/1700.).rba-.5)*170.;float d=texture(ruis,(p+kr)/1150.).g*.5+texture(ruis,(p+kr.yzx)/470.).g*.33+texture(ruis,p/190.).g*.17;d=clamp((d-.25)*1.7,0.,1.);d=mix(d,1.-d,smoothstep(.05,.35,h));b=(b-d*.8)/(1.-d*.8);if(b<=0.)return 0.;}
      return clamp(b*3.5,0.,1.)*mix(.45,1.,h); }
    void main(){
      vec2 q=vU*2.-1.;float r=dot(q,q);uit=vec4(0.);if(r>1.02)return;vec3 d=vec3(2.*q.x,1.-r,2.*q.y)/(1.+r);d.y=max(d.y,.004);d=normalize(d);
      float t0=afstand(d.y,H0),t1=min(afstand(d.y,H1),t0+26000.),mu=dot(d,zon);const int N=${mobiel ? 34 : 60};
      // sluierwolken op 8 km, langgerekt in de windrichting
      {float t=afstand(d.y,8200.);vec2 p=d.xz*t+schuif*1.7;p=mat2(.8,-.6,.6,.8)*p;float a=texture(ruis,vec3(p/vec2(90000.,26000.),.6)).b,b=texture(ruis,vec3(p/vec2(21000.,3900.),.3)).a,c=texture(ruis,vec3(p/vec2(7000.,1700.),.8)).a;uit.b=smoothstep(.5,.86,a)*smoothstep(.3,.95,b*.65+c*.45)*.62*smoothstep(0.,.12,d.y);}
      if(t0>36000.)return;
      float st=(t1-t0)/float(N),jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.,Z=0.,Hm=0.;
      vec3 zr=normalize(vec3(zon.x,max(zon.y,.06),zon.z));
      float g1=.8,f1=(1.-g1*g1)/pow(1.+g1*g1-2.*g1*mu,1.5),f2=(1.-.04)/pow(1.+.04+.4*mu,1.5),fase=.42*min(f1,7.)+.58*f2;
      // grove stappen tot er wolk is, dan terug en fijn verder: scherpe randen zonder korrel
      float t=t0+jit*st,sf=max(st*.2,14.);int leeg=99;
      for(int i=0;i<N*2;i++){
        if(t>t1||T<.012)break;vec3 p=d*t;float a=length(p+vec3(0.,RA,0.))-RA;p.xz+=schuif;bool gr=leeg>7;float g=dicht(p,a,!gr);
        if(gr){if(g>.002){leeg=0;t=max(t-st,t0)+sf*.5;}else t+=st;continue;}
        if(g>.002){ leeg=0;
          float od=0.,l=45.;vec3 s=p;float as=a;for(int k=0;k<${mobiel ? 4 : 6};k++){s+=zr*l;as+=zr.y*l;od+=dicht(s,as,k<3)*l;l*=1.8;}
          od*=.04;float h=clamp((a-H0)/(H1-H0),0.,1.);
          float licht=exp(-od)*fase+.42*exp(-od*.25)*mix(1.,fase,.4)+.13*exp(-od*.06); // eenmaal, vaker en heel vaak verstrooid
          licht*=mix(.62,1.,1.-exp(-g*9.));
          float ex=g*.045*sf,tr=exp(-ex),w=T*(1.-tr);Z+=w*licht;Hm+=w*(.36+.64*h);T*=tr;
        } else leeg++;
        t+=sf; }
      float A=1.-T;uit.rg=vec2(Z/2.6,Hm)/max(A,1e-4);uit.a=A*smoothstep(34000.,8000.,t0);uit.rg=sqrt(clamp(uit.rg,0.,1.)); }` });
  let bezig = -1, wacht = 0, naar = 0; const klaar = [false, false], S = [new THREE.Vector2(), new THREE.Vector2()];
  const stuk = () => { // een vakje van de kaart rekenen; geeft true als de kaart af is
    const k = kaart[naar], s = M / DEEL, x = bezig % DEEL, y = bezig / DEEL | 0; k.scissorTest = true; k.scissor.set(x * s, y * s, s, s); k.viewport.set(0, 0, M, M); pas(wolkM, k); if (++bezig < DEEL * DEEL) return false; bezig = -1; k.scissorTest = false; klaar[naar] = true; return true; };

  // ---------- het gewelf zelf
  const U = { tabA: v(null), tabB: v(null), zr: v(new THREE.Vector3(0, 1, 0)), zk: v(new THREE.Color()), schaal: v(new THREE.Vector3(1, 1, 1)), wk0: v(kaart[0].texture), wk1: v(kaart[1].texture), meng: v(0), dr: v(new THREE.Vector4()), wZon: v(new THREE.Color()), wHem: v(new THREE.Color()), nacht: v(0), nachtK: v(new THREE.Color()), nachtH: v(new THREE.Color()), maan: v(new THREE.Vector3(.4, .8, .3).normalize()), tab: v(new THREE.Vector2(32, 48)), schijf: v(1), luNa: LUCHT.U.luNa, luBel: LUCHT.U.luBel, onder: v(new THREE.Color()) };
  // Eén berekening voor de lucht en de reflectie op de Oosterschelde.
  const hemelKleur = `uniform sampler2D tabA,tabB,wk0,wk1;uniform vec3 zr,zk,schaal,wZon,wHem,nachtK,nachtH,maan,onder;uniform vec4 dr;uniform vec2 tab;uniform float meng,nacht;
      vec4 wolk(sampler2D w,vec3 d,vec2 s){float t=1500./(d.y+.03);vec3 q=normalize(vec3(d.xz*t+s*(1.-exp(-d.y*7.)),d.y*t));q=vec3(q.x,max(q.z,0.),q.y);return texture2D(w,q.xz/(1.+q.y)*.5+.5);}
      float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 luHemelKleur(vec3 d,float schijf){float el=asin(clamp(d.y,0.,1.));vec2 h=normalize(d.xz+1e-6),z=normalize(zr.xz+1e-6);
        float a=acos(clamp(dot(h,z),-1.,1.));vec2 u=(vec2(a/3.14159265,sqrt(el/1.5707963))*(tab-1.)+.5)/tab;float mu=dot(d,zr);const float G=${LUCHT_HEMEL.G.toFixed(3)};
        float f=.11936621*(1.-G*G)*(1.+mu*mu)/((2.+G*G)*pow(1.+G*G-2.*G*mu,1.5));
        vec3 k=(texture2D(tabA,u).rgb+texture2D(tabB,u).rgb*f)*schaal;k*=(1.+.5*exp(-max(d.y,0.)*7.))*mix(1.05,1.55,smoothstep(0.,.3,zr.y));k+=mix(nachtH,nachtK,pow(max(d.y,0.),.42)); // (horizon en helderheid zoals een camera ze ziet: geijkt op zeven vrije foto's uit het dorp, overdag 1,55 keer de berekende lucht)
        vec4 w=wolk(wk0,d,dr.xy);if(meng>0.)w=mix(w,wolk(wk1,d,dr.zw),meng);w.rg*=w.rg;
        #ifndef LU_WATER_HEMEL
        if(nacht>.02){ // sterren en maan
          vec3 c=abs(d);vec2 s=c.y>max(c.x,c.z)?d.xz/d.y:c.x>c.z?d.yz/d.x+7.:d.xy/d.z+13.;s*=150.;vec2 i=floor(s),o=fract(s)-.5-(vec2(h1(i),h1(i+3.7))-.5)*.7;float r=h1(i+11.3);
          k+=nacht*vec3(.9,.95,1.)*smoothstep(.994,1.,r)*smoothstep(.1,.02,dot(o,o))*.35*smoothstep(.03,.35,d.y);float m=dot(d,maan);k+=nacht*vec3(1.,.96,.88)*(smoothstep(.99996,.99998,m)*1.5+pow(max(m,0.),900.)*.02); }
        #endif
        k+=zk*schijf*(smoothstep(.99994,.999975,mu)*22.+pow(max(mu,0.),2600.)*.5)*(1.-w.a);
        float ver=exp(-1.7/(max(d.y,0.)*20.+.12)); // wolken bij de horizon gaan op in de nevel
        k=mix(k,k*.55+wZon*.55,w.b*mix(.35,1.,ver));
        vec3 wk=wZon*w.r*2.6+wHem*w.g;k=mix(k,mix(k,wk,ver),w.a);
        if(d.y<0.)k=mix(k,onder,smoothstep(0.,-.06,d.y));
        return k;
      }`;
  const gewelf = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=gl_Position.w*.9999999;}',
    fragmentShader: `varying vec3 vD;uniform float schijf;
      ${hemelKleur}
      void main(){
        vec3 k=luHemelKleur(normalize(vD),schijf);
        gl_FragColor=vec4(k,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); gewelf.frustumCulled = false; gewelf.renderOrder = 900; gewelf.name = 'hemel'; gewelf.matrixAutoUpdate = true;

  const wind = new THREE.Vector2(6.4, 3.1); let tijd = 0, start = [0, 0], nu = 0, over = 0, eerste = true;
  const begin = () => { naar = eerste ? 0 : 1 - nu; bezig = 0; UW.schuif.value.copy(wind).multiplyScalar(tijd).addScalar(41000); start[naar] = tijd; };
  return { U, gewelf, pas, vlak, VS, hemelKleur,
    // alles meteen rekenen (bij het laden en voor testbeelden)
    direct() { begin(); while (!stuk()); eerste = false; nu = naar; over = 0; U.wk0.value = U.wk1.value = kaart[nu].texture; U.meng.value = 0; R.setRenderTarget(null); },
    zon(r) { UW.zon.value.copy(r); wacht = Math.min(wacht, .25); },
    // elk beeld: verder rekenen, laten drijven en zacht overgaan naar de nieuwe kaart
    stap(dt, stil) { if (!stil) tijd += dt; if (eerste) return;
      if (over > 0) { over = Math.max(0, over - dt / 2.5); if (!over) { nu = naar; } }
      else if (bezig >= 0) { const v0 = R.getRenderTarget(); if (stuk()) { over = 1; wacht = mobiel ? 45 : 25; } R.setRenderTarget(v0); }
      else if ((wacht -= dt) < 0) begin();
      const a = over > 0 ? 1 - naar : nu, b = over > 0 ? naar : nu; U.wk0.value = kaart[a].texture; U.wk1.value = kaart[b].texture; U.meng.value = over > 0 ? 1 - over : 0;
      U.dr.value.set((tijd - start[a]) * wind.x, (tijd - start[a]) * wind.y, (tijd - start[b]) * wind.x, (tijd - start[b]) * wind.y); },
    herstel() { maakRuis(); eerste = true; this.direct(); }, maakRuis };
};
