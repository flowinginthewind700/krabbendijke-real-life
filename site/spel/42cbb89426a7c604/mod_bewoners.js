'use strict';
// Dorpsbewoners uit Microsoft Rocketbox (MIT). De bewegingstabel komt uit src/astra_bewoners.py.
// Op de CPU passen we alleen positie en fase aan. Dezelfde houding geldt voor licht en schaduwen.
const DORPSBEWONERS = (() => {
  const BOT = `
uniform highp sampler2D bwBot;
uniform vec2 bwStap;
attribute vec4 bwIndex;
attribute vec4 bwGewicht;
attribute vec4 bwStof;
attribute vec4 bwTijd;
attribute vec4 bwTint;
varying vec4 bwKleur;
varying vec2 bwSoort;

mat3x4 bwLees(float nr, float y) {
  float x = (nr * 3. + .5) * bwStap.x;
  return mat3x4(texture2D(bwBot, vec2(x,y)),texture2D(bwBot, vec2(x+bwStap.x,y)),texture2D(bwBot, vec2(x+2.*bwStap.x,y)));
}
mat3x4 bwMatrix(float y) {
  mat3x4 m = bwLees(bwIndex.x, y) * bwGewicht.x;
  if (bwGewicht.y > 0.) m += bwLees(bwIndex.y,y) * bwGewicht.y;
  if (bwGewicht.z > 0.) m += bwLees(bwIndex.z,y) * bwGewicht.z;
  if (bwGewicht.w > 0.) m += bwLees(bwIndex.w,y) * bwGewicht.w;
  return m;
}
void bwPose(out vec3 p, out vec3 n) {
  // Horizontaal exact in het midden van de texel. Verticaal interpoleert de videokaart tussen twee poses.
  vec2 rij = (bwTijd.xy + .5) * bwStap.y;
  mat3x4 m = bwMatrix(rij.x);
  float q = bwTijd.z;
  if(q>.001) m = m*(1.-q)+bwMatrix(rij.y)*q;
  p = vec4(position,1.)*m;
  n = vec4(normal,0.)*m;
  if(bwStof.y>.005) {
    vec3 punt=texture2D(bwBot,vec2(1.-.5*bwStap.x,rij.x)).xyz;
    if(q>.001) punt=mix(punt,texture2D(bwBot,vec2(1.-.5*bwStap.x,rij.y)).xyz,q);
    float h=bwStof.y*bwTijd.w;
    mat2 r=mat2(cos(h),sin(h),-sin(h),cos(h));
    p.xz=punt.xz+r*(p.xz-punt.xz);
    n.xz=r*n.xz;
  }
  bwKleur=vec4(bwTint.rgb,bwTint.a*bwStof.x);
  bwSoort=bwStof.zw;
}
`;
  function bewerk(m, huid, diepte, iris) {
    m.onBeforeCompile = shader => {
      shader.uniforms.bwBot = { value: huid.tabel };
      shader.uniforms.bwStap = { value: huid.stap };
      let v = shader.vertexShader.replace('#include <common>', '#include <common>\n' + BOT);
      const positie = 'vec3 bwP,bwN; bwPose(bwP,bwN);';
      if (diepte) {
        v = v.replace('#include <begin_vertex>', positie + 'vec3 transformed=bwP;');
      } else {
        v = v.replace('#include <beginnormal_vertex>', positie + 'vec3 objectNormal=normalize(bwN);')
          .replace('#include <begin_vertex>', 'vec3 transformed=bwP;');
        shader.uniforms.bwIris = { value: iris };
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 bwKleur; varying vec2 bwSoort; uniform vec3 bwIris;')
          .replace('#include <map_fragment>', `#include <map_fragment>
           // Variatie in de bovenkleding, met behoud van het weefsel en de schaduwen van de opname.
           float bwL = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
           diffuseColor.rgb=mix(diffuseColor.rgb,bwKleur.rgb*bwL,bwKleur.a);
           diffuseColor.rgb*=mix(1.,1.045,bwSoort.x);
           // Beide ogen delen één eiland in de Rocketbox-atlas. Van dichtbij
           // vervangen we de ingefotografeerde lichtpunten door een echte glans.
           vec2 bwQ=(vMapUv*vec2(1344.,896.)-vec2(1014.,417.5))/8.;
           float bwR=length(bwQ);
           float bwOog=bwSoort.x*(1.-smoothstep(1.63,2.4,bwR))*(1.-smoothstep(2.4,6.,length(vViewPosition)));
           if(bwOog>.001){
             float hoek=atan(bwQ.y,bwQ.x+.00001);
             float rand=smoothstep(.71,.99,bwR);
             float kern=smoothstep(.36,.44,bwR);
             float vezel=.93+.21*sin(hoek*39.+sin(hoek*18.)*2.+bwR*3.)
                         +.18*cos(hoek*73.+sin(hoek*37.)*3.-bwR*5.)+.13*cos(hoek*123.+bwR*14.);
             vec3 iris=mix(bwIris*vec3(1.18,.92,.72),bwIris,smoothstep(.4,.69,bwR));
             iris=mix(iris,vec3(dot(iris,vec3(.3,.59,.11))),.23);
             iris*=mix(1.,vezel,.82*(1.-smoothstep(.26,1.48,length(vViewPosition))))*(1.-.84*rand);
             vec3 oog=mix(vec3(.003,.002,.003),iris,kern);
             vec3 wit=mix(vec3(.415,.376,.34),diffuseColor.rgb,smoothstep(1.04,1.8,bwR));
             oog=mix(oog,wit,smoothstep(.958,1.053,bwR));
             oog*=mix(.37,1.,smoothstep(-.76,.16,bwQ.y));
             diffuseColor.rgb=mix(diffuseColor.rgb,oog,bwOog);
           }
          `)
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
           roughnessFactor = mix(mix(roughnessFactor, .59, bwSoort.x), .215, bwOog);
          `)
          .replace('#include <opaque_fragment>', `
           #ifdef LU_LICHT
           // De twee oorschelpen in de bewonersatlas hebben elk hun eigen
           // UV-eiland. Alleen de dunne, huidkleurige rand laat zonlicht door.
           #if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
           if(bwSoort.x>.5 && length(vViewPosition)<5.){
             vec2 q=vMapUv*vec2(1344.,896.);
             q=vec2(abs(q.x-1119.)-116.,q.y-151.)/vec2(17.,29.);
             float rand=smoothstep(.22,.64,length(q))*(1.-smoothstep(.76,1.08,length(q)));
             float huid=smoothstep(.031,.153,diffuseColor.r)*smoothstep(.0,.064,diffuseColor.r-diffuseColor.b);
             float tegen=smoothstep(.17,.95,dot(normalize(vViewPosition),-directLight.direction));
             outgoingLight+=directLight.color*vec3(.29,.048,.009)*huid*rand*tegen*(1.-smoothstep(2.,5.,length(vViewPosition)));
           }
           #endif
           if(bwOog>.001){
             vec2 licht=(mat3(viewMatrix)*luZonR).xy;
             vec2 stip=vec2(-.294,-.175)+vec2(1.,-1.)*(.105*licht+.276*normalize(vViewPosition).xy);
             float d=length((bwQ-stip)*vec2(.91,1.08));
             float vonk=1.-smoothstep(.048,.125,d);
             vec3 hemel=luHemel(vec3(0.,1.,0.))*.31831;
             outgoingLight+=bwOog*hemel*(1.53*vonk+.136*exp(-d*d*11.));
           }
           #endif
           #include <opaque_fragment>
          `);
      }
      shader.vertexShader = v;
    };
    m.customProgramCacheKey = () => 'bewoner3' + (diepte ? 'diep' : 'kleur');
    return m;
  }

  // Materialen en atlassen zijn gedeeld tussen alle exemplaren van dezelfde figuur.
  async function bouw(K) {
    const { THREE:T, scene, mobiel } = K;
    const bin = await SPEL_MODEL.lees('bewoners/dorp.bin');
    const n = new DataView(bin).getUint32(0,true);
    const data = JSON.parse(new TextDecoder().decode(new Uint8Array(bin,4,n)));
    if (data.v !== 1) throw new Error('Andere versie bewonersdata');
    const start = 4+n, typen = {};
    for(const [k,h] of Object.entries(data.typen)) {
      // De extra rijen worden uitsluitend geschreven tijdens een botsing.
      const hoogte=h.h+(mobiel?6:14);
      const poses=new Uint16Array(h.w*hoogte*4);
      poses.set(new Uint16Array(bin,start+h.offset,h.w*h.h*4));
      const t = new T.DataTexture(poses,h.w,hoogte,T.RGBAFormat,T.HalfFloatType);
      t.minFilter=t.magFilter=T.LinearFilter;
      t.generateMipmaps=false;
      t.needsUpdate=true;
      typen[k]={...h,tabel:t,staplengte:h.stap,vrij:h.h,hoogte,stap:new T.Vector2(1/h.w,1/hoogte)};
    }
    const modellen=[], cap=mobiel?5:10, grens=mobiel?25:56, bestuur=mobiel?12:26;
    function maak(d, map, normalMap) {
      const huid=typen[d.type];
      const kleuren=[0x687d77,0x775135,0x5b7485,0x785f39,0x526544];
      const iris=new T.Color(kleuren[Number(d.naam.slice(-2))%kleuren.length]);
      const m=bewerk(new T.MeshStandardMaterial({map, normalMap, normalScale:new T.Vector2(.75,-.75), roughness:.84,
        metalness:0, alphaTest:.40, side:T.DoubleSide}),huid,false,iris);
      const diepte=bewerk(new T.MeshDepthMaterial({map,alphaTest:.40,side:T.DoubleSide,depthPacking:T.RGBADepthPacking}),huid,true);
      const g=new T.BufferGeometry();
      const vast=(naam, A, p, k, norm=false)=>g.setAttribute(naam,new T.BufferAttribute(new A(bin,start+p,d.n*k),k,norm));
      const punten=new Int16Array(bin,start+d.pos,d.n*3), pos=new Float32Array(punten.length);
      for(let j=0;j<pos.length;j++)pos[j]=punten[j]*d.s;
      g.setAttribute('position',new T.BufferAttribute(pos,3));
      vast('normal',Int8Array,d.nor,3,true);
      vast('uv',Uint16Array,d.uv,2,true);
      vast('bwIndex',Uint8Array,d.bot,4);
      vast('bwGewicht',Uint8Array,d.gewicht,4,true);
      vast('bwStof',Uint8Array,d.materiaal,4,true);
      g.setIndex(new T.BufferAttribute(new Uint16Array(bin,start+d.ix,d.i),1));
      for(const k of ['bwTijd','bwTint']) g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage));
      const groep=new T.InstancedMesh(g,m,cap);
      groep.customDepthMaterial=diepte;
      groep.instanceMatrix.setUsage(T.DynamicDrawUsage);
      groep.count=0;
      groep.visible=false;
      groep.frustumCulled=false;
      groep.castShadow=!mobiel;
      groep.receiveShadow=true;
      groep.matrixAutoUpdate=false;
      groep.name='bewoner '+d.naam;
      scene.add(groep);
      return {groep,huid,at:g.attributes,wie:[]};
    }
    async function plaat(pad,srgb){
      const r=await fetch(pad);
      if(!r.ok)throw new Error(pad+' '+r.status);
      const o={premultiplyAlpha:'none',colorSpaceConversion:'none'};
      if(mobiel)Object.assign(o,{resizeWidth:672,resizeHeight:448,resizeQuality:'high'});
      const i=await createImageBitmap(await r.blob(),o);
      const t=new T.Texture(i); t.flipY=false; t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
      t.anisotropy=mobiel?2:4; t.needsUpdate=true;
      return t;
    }
    let volgende=0;
    async function laad(){
      while(volgende<data.figuren.length){
        const i=volgende++,d=data.figuren[i];
        const [kleur,relief]=await Promise.all([plaat(d.pad+'.webp',true),plaat(d.pad+'_n.webp',false)]);
        modellen[i]=maak(d,kleur,relief);
        await K.adem();
      }
    }
    await Promise.all([laad(),laad()]);

    const tinten=[[1,1,1,0],[.44,.69,1.31,.86],[1.16,.83,.50,.84],[.46,.63,.40,.91],[1.3,.35,.32,.82],
      [.56,.38,.72,.74],[.83,.87,.91,.78],[.26,.39,.45,.9],[.87,.74,.51,.5],[1.53,1.63,1.75,.4]];
    let aantal=0;
    const maxAantal=mobiel?7:22;
    const begin=()=>{ aantal=0; for(const q of modellen) { q.groep.count=0; q.huid.vrij=q.huid.h; } };
    const fract=x=>x-Math.floor(x);
    const rij=(clip,fase)=>clip[0]+clip[1]*fract(fase);
    // Alleen tijdens het afremmen en wegrijden zijn twee poses nodig.
    // Onzichtbare fietsers en een onderbroken rit starten vanuit de actuele snelheid.
    const voetAanGrond=new WeakMap();
    function steun(m,v,tijd){
      let r=voetAanGrond.get(m);
      const doel=Math.min(1,Math.max(0,1-v/1.05));
      if(!r){
        r={t:tijd,stand:doel};
        voetAanGrond.set(m,r);
      }
      const dt=tijd-r.t;
      r.t=tijd;
      if(dt<0||dt>.2)r.stand=doel;
      else r.stand+=Math.max(-dt*3.1,Math.min(dt*2.7,doel-r.stand));
      const f=r.stand;
      return f*f*(3-2*f);
    }
    function houding(a,stand){
      const q=modellen[a.mens.model],huid=q?.huid;
      if(!huid?.rust)return null;
      const clips=huid.clips;
      if(stand==='staan')return {huid,f:clips.staan[0]};
      // Bij een klap gebruiken we exact de laatst getekende rijen, ook
      // halverwege een stap of tijdens het rondkijken. Alleen actieve slots.
      const t=q.at.bwTijd.array;
      for(let i=0;i<q.groep.count;i++)if(q.wie[i]===a.mens){
        const j=4*i;
        return {huid,f:t[j],stil:t[j+1],mix:t[j+2],blik:t[j+3]};
      }
      const f=a.soort==='fiets'?rij(a.v<.05&&clips.steun||clips.fiets,a.weg_/4.6):
        a.v<.4?clips.staan[0]:rij(clips.lopen,a.weg_/(huid.staplengte*a.mens.maat));
      return {huid,f};
    }
    function plaats(a,m,d,matrix,tijd,blik,passagier=false){
      const inAuto=!!a.slot, isFiets=a.soort==='fiets' && !a.val;
      if(!a.val && (d>(inAuto?bestuur:grens)||aantal>=maxAantal)) return false;
      const q=modellen[m.model];
      if(!q||q.groep.count>=cap)return false;
      const {groep,huid,at}=q,i=groep.count++,clips=huid.clips;
      const offset=m.offset||0;
      let stil=0,f=0,w=0;
      if((a.val?.los || a.val?.pakt) && a.val.lijf && huid.vrij<huid.hoogte) {
        f=huid.vrij++; blik=0;
        a.val.lijf.schrijf(huid.tabel.image.data,f*huid.w*4,a.val.plek);
        matrix=a.val.mat;
      } else if(a.val?.fase==='opstappen') {
        f=clips.staan[0];stil=rij(clips.steun||clips.fiets,a.weg_/4.6);w=a.val.ritme;
      } else if(inAuto) f=(passagier?clips.passagier:clips.sturen)[0];
      else if(isFiets){
        const fase=a.weg_/4.6;
        f=rij(clips.fiets,fase);
        if(clips.steun){
          w=steun(m,a.v,tijd);
          if(w>=.999){f=rij(clips.steun,fase);w=0;}
          else if(w>.001){
            if(w<.4){stil=rij(clips.los,fase);w/=.4;}
            else if(w<.72){f=rij(clips.los,fase);stil=rij(clips.zak,fase);w=(w-.4)/.32;}
            else {f=rij(clips.zak,fase);stil=rij(clips.steun,fase);w=(w-.72)/.28;}
          }
        }
      }
      else {
        const stap=rij(clips.lopen,a.weg_/(huid.staplengte*m.maat));
        const rust=rij(clips.staan,offset+tijd*.096);
        const v=Math.min(1,Math.max(0,a.v/.95));
        if(v<.025) {
          f=rust;
          if(a.stil>1.3) {
            const t=fract((a.stil-1.3)/10);
            if(t<.42){
              stil=rij(clips.kijken,t/.42);
              w=Math.min(1,t*20,(.42-t)*20);
            }
          }
        } else {
          f=stap; stil=rust; w=(1-v)*(1-v)*(1+2*v);
        }
      }
      q.wie[i]=m;
      at.bwTijd.setXYZW(i,f,stil,w,blik);
      at.bwTint.array.set(tinten[m.kleur]||tinten[0],i*4);
      groep.setMatrixAt(i,matrix);
      aantal++;
      return true;
    }
    function klaar(){
      for(const h of Object.values(typen))if(h.vrij>h.h)h.tabel.needsUpdate=true;
      for(const {groep,at} of modellen) {
        groep.visible=groep.count>0;
        if(!groep.visible) continue;
        groep.instanceMatrix.needsUpdate=at.bwTijd.needsUpdate=at.bwTint.needsUpdate=true;
      }
    }
    return {begin,plaats,klaar,houding,get aantal(){return aantal;},grens,bestuur};
  }
  return {bouw};
})();
