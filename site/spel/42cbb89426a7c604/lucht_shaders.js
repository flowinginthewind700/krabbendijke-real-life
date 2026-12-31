// LICHT 2/4: hoe alle materialen licht ontvangen. Past de gedeelde shaderstukken van three.js aan, zodat elk materiaal van elke module
// vanzelf hetzelfde licht krijgt (de module hoeft niets te doen):
//  - zon met 2 of 3 schaduwkaarten (dichtbij scherp, ver tot honderden meters), zacht gefilterd in de videokaart;
//  - hemellicht per richting (sferische harmonischen uit lucht_hemel.js) maal de zichtbare hemel op die plek (lucht_ao.jpg);
//  - spiegeling van de echte omgeving (kubuskaart uit lucht.js) in glas, lak, water en alle standaardmaterialen;
//  - lantaarnlicht uit een plattegrond met lichtrichtingen; nevel in de kleur van de horizon; eigen AgX-ontwikkeling.
// Afspraken voor modules: kleur uit een luchtfoto? Gebruik in je shader luFoto(kleur) of zet material.userData.luchtfoto = true (dan geldt het voor map).
//  material.userData.glas = true (of { kracht, golf, water }) laat een Lambert- of Phongmateriaal spiegelen, met specularMap als masker.
//  material.userData.eigenAO = true: geen hemelzicht uit de kaart erbij (de grond heeft dat al in de foto). In shaders bestaat dan ook luSpiegel(richting, ruwheid).
'use strict';
const LUCHT = (() => {
  const v = value => ({ value });
  const U = {
    luSH: v(new Float32Array(27)), luZonR: v(new THREE.Vector3(0, 1, 0)), luZonK: v(new THREE.Color(1, 1, 1)),
    luD: v(null), luDM: v(new THREE.Matrix4()), luDP: v(new THREE.Vector4()), luDR: v(new THREE.Vector4()), luDO: v(new THREE.Vector2()),
    luS0: v(null), luS1: v(null), luS2: v(null), luSM: v([new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]), luSP: v([new THREE.Vector4(1, 1, 0, 0), new THREE.Vector4(1, 1, 0, 0), new THREE.Vector4(1, 1, 0, 0)]), // [punten, 1/punten, afstand langs de normaal, dieptemarge]
    luAuto: v(Array.from({length:6},()=>new THREE.Vector4())), luAantal: v(0), luAO: v(null), luLamp: v(null), luLampK: v(new THREE.Color(0, 0, 0)), luOmg: v(null), luOmgP: v(new THREE.Vector4(0, 2, 0, 0)), // plek van de opname, w = hoogste mip
    luNevA: v(new THREE.Color()), luNevZ: v(new THREE.Color()), luNevT: v(new THREE.Color()), luNevE: v(new THREE.Vector4(1, 1, 1, 220)), // horizon opzij, aan de zonkant, aan de andere kant; uitdoving per meter en hoogte van de nevellaag
    luNa: v(0), luBel: v(new THREE.Vector4(1.03, 1.55, 1.17, 1.14)) // nabewerking aan (alfa = deel omgevingslicht); [belichting, contrast, verzadiging, wit]
  };
  const C = THREE.ShaderChunk, mobiel = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches, vervang = (n, a, b) => { if (!C[n].includes(a)) console.error('lucht_shaders: stuk niet gevonden in ' + n); C[n] = C[n].replace(a, b); };

  // ---------- ontwikkelen: AgX (Troy Sobotka) met wat meer contrast en verzadiging, zoals een gewone camera bij helder weer
  const AGX = `
uniform vec4 luBel;
vec3 luAgx(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*(c*luBel.x);
  c=clamp((log2(max(c,vec3(1e-9)))+12.47393)/16.5,0.,1.);
  vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  c=max(c,vec3(0.))*luBel.w;c=pow(c,vec3(luBel.y));float l=dot(c,vec3(.2126,.7152,.0722));c=max(l+(c-l)*luBel.z,vec3(0.));
  c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return pow(clamp(c,0.,1.),vec3(2.2));
}`;
  vervang('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', AGX + '\nvec3 CustomToneMapping( vec3 color ) { return luAgx( color ); }');

  // ---------- zachte overgang: een object verschijnt en verdwijnt korrelig in plaats van in een klap. object.luWeg: 0 = helemaal te zien, 1 = weg
  // (three.min.js geeft luWeg per object door, naast modelMatrix; W.lod in wereld.js zet hem). Op de telefoon niet: discard is daar duur
  if (!mobiel) {
    C.clipping_planes_pars_fragment += '\nuniform float luWeg;';
    C.clipping_planes_fragment = 'if(luWeg>0.){float lw=fract(52.9829189*fract(dot(gl_FragCoord.xy+luWeg*61.,vec2(.06711056,.00583715))));if(lw<luWeg)discard;}\n' + C.clipping_planes_fragment;
  }

  // ---------- nevel: voor het ontwikkelen, langs de echte kijkrichting
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vNevel;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vNevel=mvPosition.xyz*mat3(viewMatrix);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;varying float vFogDepth;varying vec3 vNevel;uniform float fogNear,fogFar;
uniform vec3 luNevA,luNevZ,luNevT,luNevZR;uniform vec4 luNevE;
vec3 luNevKleur(vec2 r){float c=dot(r,luNevZR.xy);return c>0.?mix(luNevA,luNevZ,c*c*(.35+.65*c)):mix(luNevA,luNevT,c*c);}
vec4 luNevel(vec4 k,float hoogst){
  // Integreer een exponentiële laag langs het zichtpad. Dezelfde laag
  // werkt daardoor ook vanaf de drone en bij het naar beneden kijken.
  float d=length(vNevel),h=clamp(vNevel.y/luNevE.w,-12.,12.);
  float w=exp(-clamp(cameraPosition.y/luNevE.w,-.5,12.))*(abs(h)>.001?(1.-exp(-h))/h:1.);
  float pad=max(0.,d-16.)*mix(.19,1.,smoothstep(20.,195.,d))*(.24+.76*min(w,1.35));
  pad+=72.*smoothstep(11.,36.,cameraPosition.y+vNevel.y)*smoothstep(.06,.41,vNevel.y/max(d,.01))*smoothstep(14.,55.,d);
  vec3 t=max(exp(-luNevE.xyz*pad),vec3(1.-hoogst));
  vec2 r=vNevel.xz/max(length(vNevel.xz),1e-3);
  vec3 lucht=luNevKleur(r)*mix(vec3(.84,.945,1.09),vec3(1.04,.99,.96),smoothstep(.48,1.,dot(r,luNevZR.xy)));
  return vec4(min(max(k.rgb,0.),60.)*t+lucht*(1.-t),k.a*t.g); // (min en max halen ook ongeldige getallen weg)
}
#endif`;
  C.fog_fragment = '';
  U.luNevZR = v(new THREE.Vector3(1, 0, 0));
  C.tonemapping_fragment = `#ifdef USE_FOG
#ifndef LU_NEVELMAX
#define LU_NEVELMAX 1.
#endif
{vec4 nv=luNevel(gl_FragColor,LU_NEVELMAX);
#ifdef LU_LICHT
#ifdef OPAQUE
gl_FragColor.a=luNa>.5?nv.a:1.;
#endif
#endif
gl_FragColor.rgb=nv.rgb;}
#endif
` + C.tonemapping_fragment;

  // ---------- licht
  C.shadowmap_pars_vertex = ''; C.shadowmap_vertex = ''; // de plek in de schaduwkaart rekenen we per pixel uit
  C.shadowmap_pars_fragment += `
#ifdef RE_IndirectDiffuse // (de belichte materialen)
#define LU_LICHT
uniform vec4 luAuto[6];uniform int luAantal;uniform vec3 luSH[9];uniform float luNa;uniform sampler2D luAO,luLamp;uniform vec3 luLampK;uniform samplerCube luOmg;uniform vec4 luOmgP;uniform vec3 luZonR,luZonK;
// luchtfoto als materiaalkleur: blauwe waas van kilometers lucht eruit, belichting en verzadiging naar die van het materiaal zelf
vec3 luFoto(vec3 k){k=max(k-vec3(.018,.024,.036)*smoothstep(0.,.13,k.g),0.)*.66;float l=dot(k,vec3(.2126,.7152,.0722)),d=1.-smoothstep(.012,.06,l);k=mix(k,l*vec3(1.06,1.,.86),d*.7)*sqrt(1.+.0016/max(l*l,1e-5)); // donkerder dan 4 procent is op de grond en op daken haast altijd schaduw in de foto
  k.b=min(k.b,mix(k.b,max(k.r,k.g)*.95,.8)); // schaduw is op een luchtfoto blauw, het materiaal niet
  float m=max(k.r,max(k.g,k.b)),s=mix(.62,1.15,smoothstep(.12,.38,1.-min(k.r,min(k.g,k.b))/max(m,1e-4)));return max(mix(vec3(dot(k,vec3(.2126,.7152,.0722)))*vec3(1.02,1.,.96),k,s),0.);} // bijna grijs blijft grijs, gras en pannen krijgen hun kleur terug
vec3 luW(){return cameraPosition-vViewPosition*mat3(viewMatrix);} // plek in de wereld
vec3 luHemel(vec3 n){return max(vec3(0.),luSH[0]*.886227+1.023328*(luSH[1]*n.y+luSH[2]*n.z+luSH[3]*n.x)+.858086*(luSH[4]*n.x*n.y+luSH[5]*n.y*n.z+luSH[7]*n.x*n.z)+luSH[6]*(.743125*n.z*n.z-.247708)+luSH[8]*.429043*(n.x*n.x-n.y*n.y));}
// zichtbare hemel op deze plek: rood = op de grond, groen = op 3 m, blauw = hoogte van het maaiveld
float luZicht(vec3 w,vec3 n){
  #ifdef LU_EIGENAO
    return 1.;
  #else
    vec3 a=texture2D(luAO,((w.xz+n.xz*.9)-vec2(-800.,-850.))/1600.).rgb;float h=w.y-(a.b*20.-6.);
    return h<3.?mix(a.r,a.g,smoothstep(0.,3.,h)):mix(a.g,1.,smoothstep(3.,9.,h));
  #endif
}
// spiegelbeeld van de omgeving: r = richting in de wereld, ruw = ruwheid 0..1; dichtbij gecorrigeerd voor de plek van de opname
vec3 luSpiegel(vec3 r,float ruw){
  vec3 q=normalize(r+clamp((luW()-luOmgP.xyz)/24.,-1.2,1.2));float a=ruw*ruw,l=min(log2(1.+a*150.),luOmgP.w);
  vec3 s=textureLod(luOmg,q,l).rgb;
  return ruw>.45?mix(s,luHemel(r)*.3183,smoothstep(.45,.8,ruw)):s;
}
#ifdef USE_SHADOWMAP
uniform highp sampler2DShadow luS0,luS1${mobiel ? '' : ',luS2'};uniform mat4 luSM[3];uniform vec4 luSP[3];
float luPcf3(highp sampler2DShadow s,vec3 c,vec2 m){vec2 u=c.xy*m.x+.5,b=floor(u),f=u-b;b=(b-.5)*m.y;vec2 a=3.-2.*f,d=1.+2.*f,p=((2.-f)/a-1.)*m.y,q=(f/d+1.)*m.y;
  return(a.x*a.y*textureLod(s,vec3(b+p,c.z),0.)+d.x*a.y*textureLod(s,vec3(b+vec2(q.x,p.y),c.z),0.)+a.x*d.y*textureLod(s,vec3(b+vec2(p.x,q.y),c.z),0.)+d.x*d.y*textureLod(s,vec3(b+q,c.z),0.))/16.;}
float luPcf5(highp sampler2DShadow s,vec3 c,vec2 m){vec2 u=c.xy*m.x+.5,b=floor(u),f=u-b;b=(b-.5)*m.y;
  vec2 a=4.-3.*f,d=1.+3.*f,p=((3.-2.*f)/a-2.)*m.y,q=(3.+f)/7.*m.y,r=(f/d+2.)*m.y;
  // Aan de verre kant van een lange slagschaduw mag de halfschaduw
  // breder worden. Meet of de afdekking nog bestaat 5 m richting zon.
  if(luZonR.y<.46){
    float weg=1.-textureLod(s,vec3(c.xy,c.z-5./899.),0.);
    float extra=.62*weg*(1.-smoothstep(.20,.46,luZonR.y));
    vec2 midden=c.xy-b;
    p+=(p-midden)*extra; q+=(q-midden)*extra; r+=(r-midden)*extra;
  }
  return(a.x*a.y*textureLod(s,vec3(b+p,c.z),0.)+7.*a.y*textureLod(s,vec3(b+vec2(q.x,p.y),c.z),0.)+d.x*a.y*textureLod(s,vec3(b+vec2(r.x,p.y),c.z),0.)
   +7.*(a.x*textureLod(s,vec3(b+vec2(p.x,q.y),c.z),0.)+7.*textureLod(s,vec3(b+q,c.z),0.)+d.x*textureLod(s,vec3(b+vec2(r.x,q.y),c.z),0.))
   +d.y*(a.x*textureLod(s,vec3(b+vec2(p.x,r.y),c.z),0.)+7.*textureLod(s,vec3(b+vec2(q.x,r.y),c.z),0.)+d.x*textureLod(s,vec3(b+r,c.z),0.)))/144.;}
#ifdef LU_BLAD
#define LU_BIAS .00016
#else
#define LU_BIAS 0.
#endif
${mobiel ? '' : 'uniform vec2 luDO;'}
vec4 luKaart(int i,vec3 w,vec3 n){vec3 c=(luSM[i]*vec4(w+n*luSP[i].z,1.)).xyz;c.z-=luSP[i].w+LU_BIAS;vec2 e=abs(c.xy-.5);return vec4(c,max(e.x,e.y));}
float ${mobiel ? 'luZon' : 'luVast'}(vec3 w,vec3 n){
  vec4 a=luKaart(0,w,n);float s=1.;
  ${mobiel ? '' : 'vec2 u=abs(a.xy-.5-luDO);a.w=max(max(u.x,u.y),a.w-.011);'}
  if(a.w<.485){s=${mobiel ? 'luPcf3' : 'luPcf5'}(luS0,a.xyz,luSP[0].xy);if(a.w<.43)return s;}
  vec4 b=luKaart(1,w,n);float t=1.;
  if(b.w<.485)t=luPcf3(luS1,b.xyz,luSP[1].xy);
  ${mobiel ? 't=mix(t,1.,smoothstep(.42,.485,b.w));' : `if(b.w>.45){vec4 c=luKaart(2,w,n);float q=1.;if(c.w<.49)q=mix(luPcf3(luS2,c.xyz,luSP[2].xy),1.,smoothstep(.42,.49,c.w));t=mix(t,q,smoothstep(.45,.485,b.w));}`}
  return mix(s,t,smoothstep(.43,.485,a.w));
}
${mobiel ? '' : `uniform highp sampler2DShadow luD;
uniform mat4 luDM;
uniform vec4 luDP,luDR;
float luZon(vec3 w,vec3 n){
  float s=luVast(w,n);
  if(luDP.x<1.||s<=0.)return s;
  vec3 c=(luDM*vec4(w+n*luDP.z,1.)).xyz;
  if(any(lessThan(c.xy,luDR.xy))||any(greaterThan(c.xy,luDR.zw)))return s;
  vec2 e=abs(c.xy-.5);
  float q=max(e.x,e.y);
  if(q>=.485)return s;
  c.z-=luDP.w+LU_BIAS;
  float d=luPcf3(luD,c,luDP.xy);
  return min(s,mix(d,1.,smoothstep(.405,.485,q)));
}`}
#endif
#endif
`;
  { // zon: een lamp, eigen schaduw; de andere lichtbronnen in de scene dienen alleen om de verre schaduwkaarten te tekenen
    let t = C.lights_fragment_begin; const a = t.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = t.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'), c = t.indexOf('#if defined( RE_IndirectDiffuse )'), d = t.indexOf('#if defined( RE_IndirectSpecular )');
    if (Math.min(a, b, c, d) < 0) console.error('lucht_shaders: lights_fragment_begin is anders dan verwacht');
    C.lights_fragment_begin = t.slice(0, a) + `
vec3 luWp=luW(),luWn=inverseTransformDirection(geometryNormal,viewMatrix);float luZi=luZicht(luWp,luWn);
#if NUM_DIR_LIGHTS > 0 && defined( RE_Direct )
  directLight.color=directionalLights[0].color;directLight.direction=directionalLights[0].direction;directLight.visible=true;
  #if defined( USE_SHADOWMAP )
    if(receiveShadow&&dot(directLight.color,vec3(1.))>1e-4)directLight.color*=luZon(luWp,luWn);
  #endif
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
#if defined( RE_IndirectDiffuse )
  vec3 iblIrradiance=vec3(0.);
  vec3 irradiance=luHemel(luWn)*(.16+.84*luZi);
  if(luLampK.r>0.){vec4 l=texture2D(luLamp,(luWp.xz-vec2(-800.,-850.))/1600.);irradiance+=luLampK*(max(0.,dot(l.xyz,luWn))+l.w*.1);
    // Twee overlappende lichtkegels per voertuig met een lage bovengrens.
    for(int i=0;i<3;i++){
      if(i>=luAantal)break;
      vec4 bron=luAuto[2*i],asAuto=luAuto[2*i+1];
      vec3 delta=luWp-bron.xyz;
      float langs=dot(delta.xz,asAuto.xz);
      if(langs<=0.||langs>=17.)continue;
      float op=delta.y-langs*asAuto.y;
      float dwars=abs(dot(delta.xz,vec2(-asAuto.z,asAuto.x)));
      float breed=.32+.29*langs;
      float bundel=1.-smoothstep(.2*breed,breed,abs(dwars-asAuto.w));
      bundel*=smoothstep(-.45*langs-.22,-.18*langs,op)*(1.-smoothstep(-.05*langs,.12,op));
      bundel*=smoothstep(0.,1.4,langs)*(1.-smoothstep(9.,17.,langs));
      float inval=max(0.,dot(luWn,-normalize(delta)));
      irradiance+=vec3(1.,.935,.81)*luLampK.r*bron.w*bundel*(.055+inval)/(1.+.13*langs*langs);
    }
  }
#endif
` + t.slice(d);
  }
  // Materiaalsporen blijven in modelruimte vast op de lak, ook bij het
  // sturen. Hoge frequenties verdwijnen geleidelijk buiten het nabijbeeld.
  C.lu_gebruik = `
float luKorrel(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float luVlek(vec2 p){
  vec2 i=floor(p),d=fract(p);d=d*d*(3.-2.*d);
  return mix(mix(luKorrel(i),luKorrel(i+vec2(1.,0.)),d.x),
             mix(luKorrel(i+vec2(0.,1.)),luKorrel(i+1.),d.x),d.y);
}
// Resten van spatwater, stof en schuurplekken. Invoer in meters.
vec3 luGebruik(vec3 p,vec3 n,float sterkte,float rand,float wiel,float px,float zaad){
  vec3 sporen=vec3(.0);
  if(sterkte<.002)return sporen;
  vec2 uv=vec2(p.x+.71*p.z,p.y+.13*p.z)+vec2(.31,1.52)*zaad;
  float breed=luVlek(uv*vec2(5.,8.));
  float fijn=1.-smoothstep(.004,.023,px);
  float vlek=.55*breed+.29*luVlek(uv*vec2(19.,33.))+.16*mix(.5,luVlek(uv*111.),fijn);
  float laag=1.-smoothstep(.10,.51+.17*wiel,p.y+.33*(.49-vlek));
  float spat=laag*(.13+.87*smoothstep(.285,.74,vlek))+.27*wiel*smoothstep(.49,.72,vlek);
  float stip=smoothstep(.68,.84,luVlek(uv*vec2(71.,134.)))*fijn;
  spat+=(.39+.61*wiel)*stip*(1.-smoothstep(.19,.77,p.y));
  float stof=smoothstep(.33,.96,n.y)*(.088+.21*breed);
  float schuur=luVlek(uv*vec2(9.,182.)+vlek*.35);
  float kras=fijn*smoothstep(.62,.85,schuur)*smoothstep(.37,.69,breed);
  return saturate(sterkte*vec3(spat,stof,rand*(kras*1.65+.46*smoothstep(.53,.71,vlek))));
}
`;
  C.lights_fragment_maps = `
#if defined( RE_IndirectDiffuse ) && defined( USE_LIGHTMAP )
  irradiance+=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
#endif
#if defined( RE_IndirectSpecular )
  // Gebruik de actuele kubuskaart (wolken, horizon, gevels en grond).
  // Bewaar het contrast van de hemel op gepolijst metaal. Mat materiaal
  // blijft de brede, gefilterde lichtverdeling gebruiken.
  vec3 luR=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);
  float glansMetaal=smoothstep(.04,.65,metalnessFactor)*(1.-smoothstep(.28,.65,material.roughness));
  vec3 luOmgeving=luSpiegel(luR,material.roughness*mix(1.,.68,glansMetaal));
  float luHoog=mix(.72,1.53,smoothstep(-.16,.19,luR.y));
  radiance+=luOmgeving*(.25+.75*luZi)*mix(1.,luHoog,glansMetaal);
  #ifdef USE_CLEARCOAT
    clearcoatRadiance+=luSpiegel(inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix),material.clearcoatRoughness)*(.25+.75*luZi)*mix(.90,1.28,smoothstep(-.15,.12,luR.y));
  #endif
#endif`;
  // glas en water op goedkope materialen: spiegelt volgens de kijkhoek (Fresnel); ruiten zijn nooit helemaal vlak
  const envmap = C.envmap_fragment;
  C.envmap_fragment = `#ifdef LU_GLAS
{ vec3 V=normalize(vViewPosition),N=normal;
  #ifndef LU_WATER
    {vec3 p=luWp;N=normalize(N+(viewMatrix*vec4(sin(p.y*2.3+p.x*1.1+p.z*1.7),sin(p.x*1.9+p.z*2.2),sin(p.y*1.7-p.x*1.3+p.z*.9),0.)).xyz*float(LU_GOLF));}
  #endif
  float f=1.-clamp(dot(N,V),0.,1.);f=f*f*f*f*f;f=LU_WATER_F;
  vec3 r=inverseTransformDirection(reflect(-V,N),viewMatrix);
  #ifdef LU_WATER_HEMEL
    // Buiten de dijk valt de spiegeling van een lokale kubus op een
    // vlak van honderden meters. Gebruik daar het hemelgewelf zelf.
    // In kleine sloten blijft de spiegeling van gevels en riet behouden.
    vec3 oog=cameraPosition-luWp;
    float af=max(.01,length(oog));
    vec3 o=oog/af;
    float zee=smoothstep(.35,.61,luWp.y)*smoothstep(329.,470.,luWp.x)*smoothstep(425.,483.,-luWp.z);
    vec2 p=luWp.xz;
    float tijd=luGolfTijd;
    // Vier golfgroepen met hun eigen richting en voortplantingssnelheid.
    // Demp golven die kleiner worden dan een beeldpunt.
    float voet=max(length(dFdx(p)),length(dFdy(p)));
    vec4 fase=p.x*vec4(.946,2.214,4.92,1.56)+p.y*vec4(.53,-.431,3.98,9.33)-tijd*vec4(3.261,4.703,7.88,9.634);
    vec4 golf=sin(fase+sin(fase.yzwx*.173)*1.184)*vec4(.032,.024,.021,.017);
    golf*=1.-smoothstep(vec4(.46),vec4(2.78),voet*vec4(1.084,2.255,6.33,9.46));
    vec2 lang=vec2(dot(golf,vec4(.87,.982,.777,.165)),dot(golf,vec4(.49,-.191,.629,.986)));
    vec2 kort=luWn.xz;
    #if defined(USE_NORMALMAP)
      vec2 uv=mat2(.91,-.414,.414,.91)*p*.284+vec2(-.063,.034)*tijd;
      kort+=(texture2D(normalMap,uv).xy-.5)*.216;
    #endif
    vec2 druk=kort*mix(.88,1.34,zee)+lang*mix(.238,1.,zee);
    vec3 wn=normalize(vec3(druk.x,1.,druk.y));
    vec3 wr=reflect(-o,wn);
    wr.y=abs(wr.y)+.002;
    wr=normalize(wr);
    // De korte golven geven de zonschittering. Verder weg loopt de
    // schittering uit over meer golfhellingen.
    float kijk=clamp(dot(o,wn),.0,1.);
    float glij=1.-mix(kijk,max(o.y,.0),.35);
    float spiegel=.024+.935*glij*glij*glij*glij*glij;
    vec3 beeld=vec3(.0);
    float oever=10.2;
    if(zee<1.){
      beeld=luSpiegel(wr,.076);
      vec2 q=(p+vec2(800.,850.))/1600.;
      if(min(q.x,q.y)>.001 && max(q.x,q.y)<.999)
        oever=max(.0,texture2D(luKust,vec2(q.x,(1.+2.*q.y)/3.)).r*10.2-.39);
    }
    if(zee>.0){
      vec2 uvKust=(vec2(p.x,-p.y)-vec2(400.,290.))/vec2(1024.,512.);
      oever=mix(oever,texture2D(luKust,vec2(uvKust.x,clamp(uvKust.y,.0005,.9995)/3.)).r*10.2,zee);
      beeld=mix(beeld,luHemelKleur(wr,0.),zee);
    }
    float licht=max(.0,dot(wr,luZonR));
    float ver=smoothstep(.12,1.3,voet);
    float zon=pow(licht,mix(3800.,317.,ver))*mix(9.25,1.08,ver)+pow(licht,184.)*.243;
    vec3 dag=luHemel(vec3(.0,1.,.0))*.31831;
    // De ondiepe zand- en slibbodem schemert door langs de kant.
    // Doorzicht neemt af met de weglengte door het water.
    float laag=oever*mix(.42,.255,zee);
    float zicht=exp(-laag*mix(1.49,1.26,zee)/max(.37,kijk));
    vec3 waterK=mix(vec3(.024,.068,.064),vec3(.018,.056,.091),zee);
    vec3 diep=outgoingLight*vec3(.43,.58,.67)+dag*waterK;
    vec3 ondiep=dag*mix(vec3(.068,.135,.091),vec3(.084,.202,.193),zee)+outgoingLight*.71;
    diep=mix(diep,ondiep,exp(-laag*.8));
    if(zicht>.005){
      vec2 bodem=p+(.55*druk-.21*o.xz)*laag;
      float vlek=.92+.065*sin(dot(bodem,vec2(3.1,-.94)))+.06*cos(dot(bodem,vec2(1.3,1.8)));
      #ifdef USE_NORMALMAP
        vec2 du=vec2(1.,.0)*voet;
        vec2 zand=textureGrad(normalMap,bodem*1.583,du*1.583,du.yx*1.583).rg-.5;
        vlek+=dot(zand,vec2(.73,.58));
      #endif
      float lijnen=1.-smoothstep(.003,.026,abs(lang.x+kort.y*.8));
      vlek+=lijnen*.29*(1.-smoothstep(.035,.21,voet))*smoothstep(-.02,.35,luZonR.y);
      vec3 slib=mix(vec3(.27,.222,.133),vec3(.39,.326,.202),zee);
      vec3 grond=(dag*slib+outgoingLight*1.14)*vlek;
      diep=mix(diep,grond,zicht);
    }
    spiegel=min(.98,spiegel+.17*smoothstep(35.,240.,af));
    vec3 zonlicht=luZonK;
    #if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
      zonlicht=directLight.color;
    #endif
    // De oever, bomen en bruggen verduisteren de bodem, maar in de
    // schaduw blijft het oppervlak de heldere hemel weerspiegelen.
    float zonDeel=dot(zonlicht,vec3(.33))/max(.001,dot(luZonK,vec3(.33)));
    diep*=mix(.65,1.,clamp(zonDeel,.0,1.))*(.77+.23*luZi);
    beeld=mix(beeld,beeld*vec3(.823,.807,.736),zee);
    outgoingLight=mix(diep,beeld,spiegel)+zonlicht*zon*spiegel;
    if(oever<10.15){
      // Slib bij de oever en de smalle, af en toe brekende waterlijn.
      float draai=sin(tijd*1.63+golf.x*17.+golf.y*22.);
      float dichtbij=1.-smoothstep(.2,8.5,oever),golflicht=0.;
      if(oever<1.6){
        float bellen=0.,vlokken=0.;
        #ifdef USE_NORMALMAP
          // Twee schalen van dezelfde rimpelkaart. De gradaties uit de
          // wereldruimte voorkomen flikkeren bij het wisselen van vak.
          vec2 dp=vec2(1.,0.)*voet,dy=dp.yx;
          vec2 b=textureGrad(normalMap,p*.556+vec2(-.084,.019)*tijd,dp*.556,dy*.556).xy-.5;
          vec2 w=textureGrad(normalMap,p*1.971+vec2(.017,-.12)*tijd+b*.15,dp*1.971,dy*1.971).xy-.5;
          vlokken=dot(b,vec2(1.7,-1.23));
          bellen=dot(w,vec2(-2.31,.84));
        #endif
        float bries=clamp(.467+vlokken*.59+bellen*.76+golf.x*4.3+golf.y*3.,.0,1.);
        float rand=oever+vlokken*.137+bellen*.082+druk.y*.46;
        float branding=1.-smoothstep(.087,.38,rand-.062*draai);
        float uitloop=1.-smoothstep(.017,.168,abs(rand-.415-.154*draai));
        golflicht=(branding*.297+uitloop*.112)*bries*mix(.16,1.,zee)*(1.-smoothstep(.1,.76,voet));
      }
      outgoingLight=mix(outgoingLight,outgoingLight*.93+dag*vec3(.01,.012,.007),dichtbij*zee);
      outgoingLight=mix(outgoingLight,dag*.95+zonlicht*.094,golflicht);
    }
#else
    #ifdef LU_WATER
      r.y=abs(r.y)+.02;
    #endif
    r=normalize(r);f=clamp(f*specularStrength*float(LU_GLAS),0.,1.);float gz=max(dot(r,luZonR),0.);
    outgoingLight=mix(outgoingLight,luSpiegel(r,0.),f)+luZonK*f*(pow(gz,9000.)*30.+pow(gz,700.)*.6);
#endif
  }
#else
${envmap}
#endif`.replace('LU_WATER_F', 'LU_FRESNEL');
  // alfa van ondoorzichtige dingen = deel van het licht dat uit de omgeving komt; de nabewerking maakt alleen dat deel donker in hoeken
  C.opaque_fragment = C.opaque_fragment.replace('diffuseColor.a = 1.0;', `diffuseColor.a=1.;
#ifdef LU_LICHT
  if(luNa>.5)diffuseColor.a=.01+.9*clamp(dot(reflectedLight.indirectDiffuse,vec3(.3333))/max(dot(outgoingLight,vec3(.3333)),1e-5),0.,1.);
#endif`);

  // ---------- elk ingebouwd materiaal krijgt dezelfde gedeelde waarden, bovenop wat een module zelf met onBeforeCompile doet
  const soort = m => (m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial || m.isMeshToonMaterial) ? 2 : m.isShaderMaterial || m.isMeshDepthMaterial || m.isMeshDistanceMaterial || m.isMeshNormalMaterial ? 0 : 1;
  const vlag = m => { const g = m.userData && m.userData.glas; return (g ? 'g' + (g.kracht || 1) + '_' + (g.golf ?? .012) + (g.water ? 'w' : '') : '') + (m.userData && m.userData.eigenAO ? 'a' : '') + (m.userData && m.userData.luchtfoto ? 'f' : ''); };
  function haak(m, s, R) {
    if (m.__luVoor) m.__luVoor(s, R); if (!soort(m)) return;
    Object.assign(s.uniforms, U); let kop = '', f = s.fragmentShader;
    // de grond heeft zijn hemelzicht al in de foto; oude eigen nevel van een module omzetten naar een grens op de gedeelde nevel
    if ((m.userData && m.userData.eigenAO) || s.uniforms.maskT) kop += '#define LU_EIGENAO\n'; if (f.includes('RE_Direct_Blad')) kop += '#define LU_BLAD\n'; // bladeren: ruimere marge, anders werpt elk blad schaduw op zichzelf
    f = f.replace(/#ifdef USE_FOG\s*#ifdef FOG_EXP2[\s\S]*?min\(fogFactor,([\d.]+)\)\);\s*#endif/, (_, n) => { kop += `#define LU_NEVELMAX ${n}\n`; return ''; });
    // alles wat zijn kleur uit een luchtfoto haalt (verre polder) krijgt dezelfde correctie. Grond en graspollen niet: hun plaatjes ZIJN al de materiaalkleur (K.grondEcht)
    f = f.replace('k=mix(k,f,heeftD);', 'k=mix(k,luFoto(f),heeftD);');
    if ((m.userData && m.userData.luchtfoto) || (m.map && m.__luSleutel && /^verrand[gr]$/.test(m.__luSleutel.call(m)))) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb=luFoto(diffuseColor.rgb);');
    const g = m.userData && m.userData.glas; if (g) { kop += `#define LU_GLAS ${(g.kracht || 1).toFixed(3)}\n#define LU_GOLF ${(g.golf ?? .012).toFixed(4)}\n` + (g.water ? '#define LU_WATER\n#define LU_FRESNEL .025+.975*f\n' : '#define LU_FRESNEL .085+.915*f\n'); }
    if(g && g.water && LUCHT.water){
      Object.assign(s.uniforms,LUCHT.water.uniforms);
      kop+='#define LU_WATER_HEMEL\n';
      kop+='uniform float luGolfTijd;uniform highp sampler2D luKust;\n'+LUCHT.water.bron+'\n';
    }
    s.fragmentShader = kop + f;
  }
  Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', { configurable: true, get() { const m = this; return (s, R) => haak(m, s, R); }, set(f) { Object.defineProperty(this, '__luVoor', { value: f, writable: true, configurable: true, enumerable: false }); } });
  Object.defineProperty(THREE.Material.prototype, 'customProgramCacheKey', { configurable: true, get() { const m = this; return () => (m.__luSleutel ? m.__luSleutel.call(m) : m.__luVoor ? m.__luVoor.toString() : '') + '|' + vlag(m); }, set(f) { Object.defineProperty(this, '__luSleutel', { value: f, writable: true, configurable: true, enumerable: false }); } });
  // Schaduwkaart: teken de kant die naar de zon kijkt. Three neemt standaard de achterkant; bij een dun kapje, een goot of een vensterbank ligt die zo dicht op de muur eronder
  // dat hij binnen de marge van luKaart valt, en dan lekt er licht (met streepjes) op de plek die juist het donkerst hoort te zijn. Een module die zelf shadowSide zet houdt die.
  Object.defineProperty(THREE.Material.prototype, 'shadowSide', { configurable: true, get() { return this.__luKant ?? (this.side === THREE.FrontSide ? THREE.FrontSide : null); }, set(v) { Object.defineProperty(this, '__luKant', { value: v, writable: true, configurable: true, enumerable: false }); } });
  return { U, AGX, mobiel };
})();
