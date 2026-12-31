'use strict';
// Alleen na een botsing. De echte houding op het moment van contact wordt het
// begin van een 3D simulatie met lengtes, knieën, ellebogen en bodemcontacten.
const VERKEER_VAL = (() => {
  const klem=(x,a,b)=>Math.max(a,Math.min(x,b));
  const glad=x=>{x=klem(x,0,1);return x*x*(3-2*x);};
  function bouw(K,bewoners,vast) {
    const T=K.THREE,V=T.Vector3,Q=T.Quaternion,M=T.Matrix4;
    const px=new V(),py=new V(),pz=new V(),b1=new V(),b2=new V(),b3=new V();
    const rot=new Q(),draai=new Q(),m4=new M(),een=new V(1,1,1),nul=new V(),op=new V(0,1,0);
    const wereld=(a,s)=>new M().compose(new V(a.x-400,a.Y,1150-a.y),new Q().setFromEuler(new T.Euler(0,a.h,a.p||0,'YZX')),new V(s,s,s));
    const grond=(x,z,g)=>K.hoogte(x+400,1150-z)??g;
    // De hoge kant van een abrupte terreinrand heeft een wand. Zoek op
    // de werkelijk afgelegde weg het vlak waarmee het onderdeel botst.
    const kantvlak=new V();
    function randvlak(r,x,z,hoog){
      const dx=x-r.x,dz=z-r.z,midden=.5*(r.y+hoog);
      let a=0,b=1;
      for(let j=0;j<7;j++){
        const f=.5*(a+b);
        if(grond(r.x+dx*f,r.z+dz*f,r.y)<midden)a=f;else b=f;
      }
      const u=r.x+b*dx,w=r.z+b*dz;
      let nx=0,nz=0;
      // Niet alleen twee haakse monsters. Bij een schuin lopende rand
      // kan het onderdeel haast evenwijdig aan het vlak bewegen.
      for(let j=0;j<12;j++){
        const c=Math.cos(j*Math.PI/6),s=Math.sin(j*Math.PI/6);
        if(grond(u+c*.009,w+s*.009,r.y)>midden){nx+=c;nz+=s;}
      }
      let l=Math.hypot(nx,nz);
      if(l<.2||dx*nx+dz*nz<.00001){nx=dx;nz=dz;l=Math.hypot(nx,nz);}
      if(l<1e-8)return false;
      const d=(dx*nx+dz*nz)/l;
      kantvlak.set(nx/l,(1-a)*d+.008,nz/l);
      return true;
    }
    // Basis uit twee assen. De derde volgt uit het uitproduct en kan niet spiegelen.
    function basis(x,y,z,uit) {
      y.normalize();x.crossVectors(y,z);
      if(x.lengthSq()<1e-8)return uit;
      x.normalize();z.crossVectors(x,y);
      return uit.setFromRotationMatrix(m4.makeBasis(x,y,z));
    }
    function romp(p,q) {
      py.subVectors(p[4],p[0]);
      pz.subVectors(p[26],p[7]).add(b1.subVectors(p[48],p[44]));
      return basis(px,py,pz,q);
    }
    function houding(a,stand) {
      const o=bewoners?.houding(a,stand);
      if(!o)return null;
      const {huid,f}=o,rust=huid.rust,bron=huid.tabel.image.data,van=T.DataUtils.fromHalfFloat;
      const nn=Math.floor(f),w=f-nn,n=huid.w*4,bot=nn*n;
      // Zelfde rij-interpolatie en gewichten als bwPose, eenmalig bij de klap.
      const {stil=0,mix=0,blik=0}=o,t=Math.floor(stil),v=stil-t;
      const twee=mix>.001,delta=(t-nn)*n;
      const punten=[],assen=[],d=new Float32Array(12);
      const vorm=twee&&mix<.999?[]:null;
      for(let j=0;j<rust.length;j++) {
        for(let i=0;i<12;i++){
          const k=bot+j*12+i;
          const a0=van(bron[k])*(1-w)+van(bron[k+n])*w;
          d[i]=twee?a0*(1-mix)+(van(bron[k+delta])*(1-v)+van(bron[k+delta+n])*v)*mix:a0;
        }
        m4.set(...d,0,0,0,1);
        punten.push(new V(...rust[j]).applyMatrix4(m4));
        assen.push(new Q().setFromRotationMatrix(m4).normalize());
        // Twee gemengde poses vormen niet altijd een zuivere draaiing.
        // Bewaar het verschil tot de eerste beweging van de val.
        if(vorm)vorm.push(new M().makeRotationFromQuaternion(rot.copy(assen[j]).invert()).multiply(m4).setPosition(nul));
      }
      if(blik){
        // bwStof.y geeft het hoofd gewicht 1 en de nek .44.
        assen[5].premultiply(draai.setFromAxisAngle(op,-blik));
        assen[4].premultiply(draai.setFromAxisAngle(op,-.44*blik));
        punten[4].sub(punten[5]).applyQuaternion(draai).add(punten[5]);
      }
      return {rust,punten,assen,vorm};
    }
    // Punten op het lichaam die de grond of een muur kunnen raken.
    const stralen={0:.135,1:.118,2:.132,3:.138,4:.072,5:.092,52:.101,
      7:.083,8:.057,9:.043,16:.035,26:.083,27:.057,28:.043,35:.035,
      44:.091,45:.079,46:.077,47:.031,48:.091,49:.079,50:.077,51:.031};
    const leden=[0,1,2,3,4,5,52,7,8,9,16,26,27,28,35,44,45,46,47,48,49,50,51];
    const rompDelen=[0,3,4,7,26,44,48];
    const ketens=[[7,8,9,16],[26,27,28,35],[44,45,46,47],[48,49,50,51]];
    const aanhechting=[[5,52],[7,8],[8,9],[9,16],[26,27],[27,28],[28,35],
      [44,45],[45,46],[46,47],[48,49],[49,50],[50,51]];
    const ouder=Array.from({length:52},(_,i)=>i>=10&&i<25?9:i>=29&&i<44?28:i===6?7:i===25?26:i===47?46:i===51?50:i);
    const volgend=new Map(aanhechting);
    function mens(a,klap) {
      const o=houding(a);
      if(!o)return null;
      const s=a.soort==='fiets'?1:a.mens.maat, mw=wereld(a,s);
      const q0=new Q().setFromEuler(new T.Euler(0,a.h,a.p||0,'YZX'));
      const p=o.punten.map(v=>v.clone().applyMatrix4(mw));
      // Extra contactpunt midden in de schedel.
      p.push(p[5].clone().add(b1.subVectors(p[5],p[4]).normalize().multiplyScalar(.076*s)));
      const begin=p.map(v=>v.clone()), vorige=p.map(v=>v.clone()), snelheid=p.map(()=>new V());
      const rot0=romp(p,new Q()).invert(),as=new Q();
      const bot=o.assen.map(v=>q0.clone().multiply(v));
      const wi=[],banden=[],grootte=[],z0=a.Y;
      for(const i of leden) {
        wi[i]=i<4?.19:i===5||i===52?.63:i===7||i===26||i===44||i===48?.42:1;
        grootte[i]=stralen[i]*s;
        const h=(p[i].y-z0)/s,hef=glad((h-.15)/.86);
        const f=.24+.84*hef;
        snelheid[i].set(klap.fx*(1-f)+klap.vx*f,Math.min(2.3,.08*klap.kracht)*hef,-klap.fy*(1-f)-klap.vy*f);
        const armX=p[i].x-p[0].x,armZ=p[i].z-p[0].z;
        snelheid[i].x+=klap.hoek*armZ*.43;
        snelheid[i].z-=klap.hoek*armX*.43;
      }
      function band(i,j,min=1,max=1,sterk=1) {
        const d=p[i].distanceTo(p[j]);
        banden.push({i,j,lo:d*min,hi:d*max,f:sterk/(wi[i]+wi[j])});
      }
      for(let i=0;i<rompDelen.length;i++)for(let j=i+1;j<rompDelen.length;j++)
        band(rompDelen[i],rompDelen[j],1,1,.84);
      for(const i of [1,2])for(const j of [0,4,7,26])band(i,j);
      band(4,5);band(5,52);band(4,52,.93,1);band(3,52,.81,1.04);
      for(const [a,b,c,d] of ketens) {
        band(a,b);band(b,c);band(c,d);band(b,d,.76,1.08,.84);
        const max=p[a].distanceTo(p[b])+p[b].distanceTo(p[c]);
        banden.push({i:a,j:c,lo:max*.32,hi:max*.997,f:.85/(wi[a]+wi[c])});
      }
      // Vermijd het kruisen van benen en het inslaan van armen in de romp.
      const scheid=(i,j,d)=>banden.push({i,j,lo:d*s,hi:20,f:.65/(wi[i]+wi[j])});
      scheid(45,49,.144);scheid(46,50,.12);scheid(47,51,.12);
      banden.push({i:45,j:49,lo:.14,hi:.56*s,f:.61/(wi[45]+wi[49])},
        {i:46,j:50,lo:.1,hi:.93*s,f:.43/(wi[46]+wi[50])});
      for(const i of [8,9,27,28])for(const j of [0,3,5])scheid(i,j,.189);
      for(const i of [45,49])scheid(i,3,.25);
      const borst=new V(),rechts=new V(),richting=new V();
      function verbind(){
        for(const b of banden){
          const u=p[b.i],v=p[b.j],x=v.x-u.x,y=v.y-u.y,z=v.z-u.z,l2=x*x+y*y+z*z;
          if(l2>=b.lo*b.lo&&l2<=b.hi*b.hi||l2<1e-14)continue;
          const l=Math.sqrt(l2),k=(1-(l<b.lo?b.lo:b.hi)/l)*b.f,r=k*wi[b.i],t=k*wi[b.j];
          u.x+=x*r;u.y+=y*r;u.z+=z*r;v.x-=x*t;v.y-=y*t;v.z-=z*t;
        }
        borst.subVectors(p[4],p[0]);rechts.subVectors(p[26],p[7]).normalize();
        richting.crossVectors(borst,rechts).normalize();
        for(const [i,j,k] of ketens) {
          const been=i>40;
          b1.subVectors(p[k],p[i]).normalize();
          b2.copy(richting).multiplyScalar(been?1:-1);
          // Projecteer de buigrichting op het vlak dwars op het lidmaat.
          b2.addScaledVector(b1,-b1.dot(b2)).normalize();
          const val=b3.subVectors(p[j],p[i]).dot(b2);
          if(val<-.012) {
            const w=(-.012-val)*.61;
            p[j].addScaledVector(b2,w);p[i].addScaledVector(b2,-w*.22);p[k].addScaledVector(b2,-w*.51);
          }
          if(been){
            const teken=i===44?-1:1;
            const zij=b3.subVectors(p[j],p[0]).dot(rechts)*teken;
            if(zij<.036)p[j].addScaledVector(rechts,(.036-zij)*.38*teken);
          }
        }
        // De heup heeft minder zijdelingse speelruimte dan de schouder.
        for(const i of [44,48]) {
          const kant=i===44?-1:1;
          const v=b1.subVectors(p[i+1],p[i]);
          const zij=v.dot(rechts)*kant,voor=v.dot(richting);
          const opzij=klem(zij,-.049*s,.214*s)-zij;
          const terug=Math.max(0,-.213*s-voor);
          b2.copy(rechts).multiplyScalar(kant*opzij*.22).addScaledVector(richting,terug*.14);
          p[i+1].add(b2);p[i+2].addScaledVector(b2,.51);
          p[i].addScaledVector(b2,-.20);
        }
        // Eindig met de werkelijke lengtes. De voorkeur voor de buigrichting is
        // zwakker dan een bot, ook bij het opstaan vanuit een gedraaide houding.
        for(const [i,j,k] of ketens) {
          const u=p[i],m=p[j],v=p[k];
          b1.subVectors(m,u).normalize();b2.subVectors(v,m).normalize();
          m.copy(u).addScaledVector(b1,begin[i].distanceTo(begin[j]));
          v.copy(m).addScaledVector(b2,begin[j].distanceTo(begin[k]));
        }
      }
      let tik=0, slaap=false, rust=0, rechtop=0, hulp=0;
      const stand=houding(a,'staan'),stil=stand.punten.map(v=>v.clone().multiplyScalar(s).applyQuaternion(q0));
      stil.push(stil[5].clone().add(b1.subVectors(stil[5],stil[4]).normalize().multiplyScalar(.076*s)));
      const richting0=new V(1,0,0).applyQuaternion(q0);
      const voet=new V(),doel=new V(),schuif=new V();
      const grondZ=[],vis=[];
      let rand=false;
      const peil=a.soort==='fiets'?p.map(u=>new V(u.x,grond(u.x,u.z,z0),u.z)):null;
      function zetDoel(f,dt) {
        const knie=glad(f*1.6),strek=glad((f-.31)/.69);
        const laag=1-strek;
        for(const i of leden) {
          const been=i===45||i===49,opGrond=i===46||i===47||i===50||i===51;
          doel.copy(stil[i]).add(voet);
          if(been) {
            doel.addScaledVector(richting0,.32*s*laag);doel.y-=.14*s*laag;
          } else if(!opGrond) {
            const h=stil[i].y/s;
            doel.y-=Math.min(h*.68,.56)*s*laag;
            doel.addScaledVector(richting0,(h-1.11)*s*.55*laag);
            if(i===9||i===28||i===16||i===35) {
              doel.y-=.18*laag;doel.addScaledVector(richting0,.28*laag);
            }
          }
          // Eerst de steunpunten onder het lichaam trekken, dan pas omhoog.
          const k=opGrond||been?knie:glad((f-.05)/.7);
          p[i].lerp(doel,Math.min(1,k*dt*(f>.85?40:18)));
        }
      }
      function stap(dt,magOp,frame) {
        tik++;
        if(slaap&&!magOp)return;
        if(magOp&&!rechtop){
          voet.copy(p[0]);voet.y=grond(voet.x,voet.z,z0);
          rechtop=1e-5;slaap=false;
        }
        if(rechtop)rechtop+=dt;
        for(const i of leden) {
          const v=snelheid[i],u=p[i];
          vorige[i].copy(u);v.y-=9.81*dt;
          v.multiplyScalar(1-(rechtop?15:.28)*dt);
          u.addScaledVector(v,dt);
          if(frame){
            const r=peil[i],g=grond(u.x,u.z,r.y);
            r.kant=false;
            if(g-r.y>.17&&g+grootte[i]-u.y>.046&&randvlak(r,u.x,u.z,g)){
              const n=kantvlak;
              rand=true;r.kant=true;r.nx=n.x;r.nz=n.z;r.vlak=u.x*n.x+u.z*n.z-n.y;
            }else r.set(u.x,g,u.z);
            if(frame.rand||rand||(tik&3)===1||grondZ[i]===undefined)grondZ[i]=r.y;
          }else if((tik&3)===1||grondZ[i]===undefined)grondZ[i]=grond(u.x,u.z,z0);
          if(tik%3===0 && (i===0||i===3||i===52||i===46||i===50)){
            const q=vast(u.x+400,1150-u.z,grootte[i],2);
            if(q[2]){u.x=q[0]-400;u.z=1150-q[1];}
          }
        }
        if(rechtop)zetDoel(Math.min(1,rechtop/1.82),dt);
        const A=klap.bron,tegen=A&&Math.abs(A.P[0]-p[0].x)<5&&Math.abs(A.P[2]-p[0].z)<5;
        for(let j=0;j<6;j++) {
          verbind();
          if(frame&&!rechtop&&(j===1||j===4))frame.contact(p,vorige,wi,dt);
          if(tegen&&(j===2||j===5))for(const i of leden)auto(p[i],A,grootte[i]);
          for(const i of leden) {
            const u=p[i],onder=grondZ[i]+grootte[i];
            if(j===5 && (i===45||i===46||i===49||i===50||i===8||i===9||i===27||i===28)) {
              // Glij over de vloer langs de boog rond de knie of elleboog.
              const b=p[i-1],l=begin[i-1].distanceTo(begin[i]);
              u.sub(b).setLength(l).add(b);
              if(u.y<onder) {
                const d=Math.hypot(u.x-b.x,u.z-b.z),dy=onder-b.y;
                if(d>1e-6&&Math.abs(dy)<l) {
                  const f=Math.sqrt(l*l-dy*dy)/d;
                  u.x=b.x+f*(u.x-b.x);u.z=b.z+f*(u.z-b.z);
                }
              }
            }
            if(frame&&j===5){
              const r=peil[i];
              if(r.kant){
                const d=u.x*r.nx+u.z*r.nz-r.vlak;
                if(d>0){u.x-=r.nx*d;u.z-=r.nz*d;}
              }
              const g=grond(u.x,u.z,r.y);
              if(g-r.y>.17&&g+grootte[i]-u.y>.046&&randvlak(r,u.x,u.z,g)){
                const n=kantvlak;
                r.kant=true;r.nx=n.x;r.nz=n.z;r.vlak=u.x*n.x+u.z*n.z-n.y;
                u.x-=n.x*n.y;u.z-=n.z*n.y;
                if(grond(u.x,u.z,r.y)-r.y>.17){u.x=r.x;u.z=r.z;}
              }
            }else if(frame&&peil[i].kant){
              const r=peil[i],d=u.x*r.nx+u.z*r.nz-r.vlak;
              if(d>0){u.x-=r.nx*d;u.z-=r.nz*d;}
            }
            if(u.y<onder)u.y=onder;
          }
        }
        let max=0;
        for(const i of leden) {
          const u=p[i],v=snelheid[i],vIn=v.y;
          v.subVectors(u,vorige[i]).multiplyScalar(1/dt);
          if(u.y<grondZ[i]+grootte[i]+.002){
            const w=Math.hypot(v.x,v.z),rem=Math.max(0,1-(.52*Math.max(0,-vIn)+.10)/Math.max(w,.00001));
            v.x*=rem;v.z*=rem;v.y=vIn<-.7?-vIn*.06:Math.max(0,v.y);
          }
          if(frame&&peil[i].kant){
            const r=peil[i],vn=v.x*r.nx+v.z*r.nz;
            if(vn>0){v.x-=r.nx*vn;v.z-=r.nz*vn;}
          }
          if(v.lengthSq()>196)v.setLength(14);
          max=Math.max(max,v.lengthSq());
        }
        if(!rechtop && max<.05)rust+=dt; else rust=0;
        if(!rechtop && (rust>.28||tik>380))slaap=true;
      }
      // Oppakken. De voeten steunen op de straat, de knieën buigen naar voren.
      // De twee handen mikken op het zadel en de stuurpen, ook halverwege de draai.
      const k0=new V(),k1=new V(),k2=new V(),k3=new V(),k4=new V(),k5=new V();
      const rotHeup=new Q(),rotRug=new Q(),lijn=new V(),knik=new V();
      function reik(i,j,k,eind,richting) {
        const d0=begin[i].distanceTo(begin[j]),d1=begin[j].distanceTo(begin[k]);
        lijn.subVectors(eind,p[i]);
        const l=klem(lijn.length(),Math.abs(d0-d1)+.001,d0+d1-.0005);
        lijn.normalize();
        knik.copy(richting).addScaledVector(lijn,-richting.dot(lijn)).normalize();
        const x=(l*l+d0*d0-d1*d1)/(2*l);
        p[j].copy(p[i]).addScaledVector(lijn,x).addScaledVector(knik,Math.sqrt(Math.max(0,d0*d0-x*x)));
        p[k].copy(p[i]).addScaledVector(lijn,l);
      }
      function til(plek,h,mat,zijde,buigen,grijp,terrein) {
        rotHeup.setFromAxisAngle(op,h);
        rotRug.setFromAxisAngle(k1.set(0,0,1),-buigen*1.03).premultiply(rotHeup);
        const heup=k0.copy(stand.punten[0]);
        heup.x-=.13*buigen;heup.y-=.40*buigen;
        heup.applyQuaternion(rotHeup).add(plek);
        for(const i of [0,1,2,3,4,5,7,26,44,48]) {
          p[i].subVectors(stand.punten[i],stand.punten[0]).applyQuaternion(i>40?rotHeup:rotRug).add(heup);
        }
        // Op een talud moet de fietser soms wat verder van het stuur
        // staan. Laat de heup mee kantelen, maar alleen voor zover de
        // enkels hun plek houden en de armen niet uitgerekt hoeven te zijn.
        if(terrein&&grijp>.002){
          const verschuif=k0.set(0,0,0);
          for(let iter=0;iter<3;iter++){
            for(const w of [-1,1]){
              const i=w<0?7:26,stuur=w===zijde;
              const hand=k1.copy(stand.punten[i+2]).applyQuaternion(rotHeup).add(plek);
              const g=k2.set(stuur?.315:-.243,stuur?1.035:.993,0).applyMatrix4(mat);
              g.y+=.078;hand.lerp(g,grijp).sub(p[i]).sub(verschuif);
              const l=begin[i].distanceTo(begin[i+1])+begin[i+1].distanceTo(begin[i+2])-.006;
              const d=hand.length();
              if(d>l)verschuif.addScaledVector(hand,.78*grijp*(d-l)/d);
            }
            verschuif.clampLength(0,.41*grijp);
            for(const i of [44,48]){
              const been=k1.copy(stand.punten[i+2]).applyQuaternion(rotHeup).add(plek);
              been.y=grond(been.x,been.z,plek.y)+stand.punten[i+2].y;
              been.sub(p[i]).sub(verschuif);
              const l=begin[i].distanceTo(begin[i+1])+begin[i+1].distanceTo(begin[i+2])-.008;
              const d=been.length();
              if(d>l)verschuif.addScaledVector(been,(d-l)/d);
            }
          }
          for(const j of [0,1,2,3,4,5,7,26,44,48])p[j].add(verschuif);
        }
        p[52].copy(p[5]).add(k1.subVectors(p[5],p[4]).normalize().multiplyScalar(.076));
        for(const w of [-1,1]) {
          const i=w<0?44:48,j=w<0?7:26;
          const v=k2.copy(stand.punten[i+2]).applyQuaternion(rotHeup).add(plek);
          v.y=grond(v.x,v.z,plek.y)+stand.punten[i+2].y;
          reik(i,i+1,i+2,v,k3.set(1,0,w*.15).applyQuaternion(rotHeup));
          p[i+3].subVectors(stand.punten[i+3],stand.punten[i+2]).applyQuaternion(rotHeup).add(p[i+2]);
          const u=k4.copy(stand.punten[j+2]).applyQuaternion(rotHeup).add(plek);
          const stuur=w===zijde;
          const g=k5.set(stuur?.315:-.243,stuur?1.035:.993,0).applyMatrix4(mat);
          g.y+=.078;
          u.lerp(g,grijp);
          reik(j,j+1,j+2,u,k3.set(-.7,-.34,w*.57).applyQuaternion(rotHeup));
          p[j+9].copy(p[j+2]).add(k3.set(.05,-.077,w*.012).applyQuaternion(rotHeup));
        }
      }
      const correctie=o.vorm?new M():null;
      function schrijf(array,beginRij,referentie) {
        // De simulatie levert enkel gewrichtspunten. Draai elk bot ten opzichte
        // van zijn houding bij de klap. Handen en vingers volgen de pols.
        romp(p,as).multiply(rot0);
        const schrijf=T.DataUtils.toHalfFloat;
        const overgang=correctie&&tik<22?1-glad(tik/22):0;
        for(let i=0;i<bot.length;i++) {
          const j=ouder[i],k=volgend.get(j);
          rot.copy(as);
          if(k!==undefined) {
            b1.subVectors(begin[k],begin[j]).normalize().applyQuaternion(as);
            b2.subVectors(p[k],p[j]).normalize();
            draai.setFromUnitVectors(b1,b2);
            rot.premultiply(draai);
          }
          schuif.subVectors(begin[i],begin[j]).applyQuaternion(rot).add(p[j]).sub(referentie);
          rot.multiply(bot[i]);
          m4.makeRotationFromQuaternion(rot);
          const e=m4.elements, r=o.rust[i];
          if(overgang){
            const u=correctie.multiplyMatrices(m4,o.vorm[i]).elements;
            for(let k=0;k<11;k++)e[k]+=overgang*(u[k]-e[k]);
          }
          for(let j=0;j<3;j++){
            const l=beginRij+i*12+j*4;
            array[l]=schrijf(e[j]*s);
            array[l+1]=schrijf(e[4+j]*s);
            array[l+2]=schrijf(e[8+j]*s);
            array[l+3]=schrijf(schuif.getComponent(j)-s*(r[0]*e[j]+r[1]*e[j+4]+r[2]*e[j+8]));
          }
        }
      }
      return {stap,p,schrijf,begin,til,get rand(){return rand;},get stil(){return slaap;},get staat(){return rechtop>=1.94;}};
    }

    // Het dak en de neus vormen een afgeronde steun. Laat een lichaam niet
    // door de motorkap zakken of door een stilstaande auto heen glijden.
    function auto(u,A,r) {
      const dx=u.x-A.P[0],dz=u.z-A.P[2];
      const langs=dx*A.f[0]+dz*A.f[2],dwars=dx*A.r[0]+dz*A.r[2];
      const l=A.G.L*.5+r,b=A.G.B*.48+r;
      if(Math.abs(langs)>=l||Math.abs(dwars)>=b)return;
      const g=A.P[1]-A.zh,H=A.G.doos[1][1];
      const z=g+H*(.49+.51*(1-glad((Math.abs(langs)/l-.36)*2)))+r;
      if(u.y>=z)return;
      const land=z-u.y,c=b-Math.abs(dwars),e=l-Math.abs(langs);
      if(land<Math.min(c,e)+.17||u.y>z-.20)u.y=z;
      else {
        const as=c<e?A.r:A.f;
        const t=Math.min(.135,c,e)*Math.sign((c<e?dwars:langs)||1);
        u.x+=t*as[0];u.z+=t*as[2];
      }
    }
    // Vrij fietsframe. De punten op beide wielen, beide handvatten, pedalen
    // en het zadel begrenzen de val. Traagheid is per as verschillend.
    const voelers=[];
    for(const x of [-.56,.56])for(let i=0;i<12;i++)
      voelers.push(new V(x+.335*Math.sin(i*Math.PI/6),-.145+.335*Math.cos(i*Math.PI/6),0));
    for(const z of [-1,1]) {
      voelers.push(new V(.09,.54,.29*z),new V(-.06,-.2,.15*z),new V(-.24,.47,.085*z));
    }
    const raakdelen=leden.map(i=>[i,i,0,stralen[i]]);
    for(const [i,j]of aanhechting){
      if(i===5)continue;
      for(const f of [.25,.5,.75])raakdelen.push([i,j,f,stralen[i]*(1-f)+stralen[j]*f]);
    }
    function fiets(a,klap) {
      const mat=wereld(a,1);
      const q=new Q().setFromEuler(new T.Euler(0,a.h,a.p||0,'YZX'));
      const c=new V(0,.49,0).applyMatrix4(mat);
      const kant=Math.sign(klap.nx*Math.sin(a.h)-klap.ny*Math.cos(a.h)||klap.zij||1);
      const stoot=Math.min(8,klap.kracht*.57+.44);
      const v=new V(klap.nx*stoot+klap.fx*.44,Math.min(1.7,stoot*.16),-klap.ny*stoot-klap.fy*.44);
      const w=new V(kant*(1.9+stoot*.33),klap.hoek*.61,Math.max(-3,Math.min(3,klap.zij*3))).applyQuaternion(q);
      const grondpunt=new V(),offset=new V(0,-.49,0);
      let tijd=0,stilstaan=0,z=a.Y,stil=false;
      const bij=()=>mat.compose(grondpunt.copy(offset).applyQuaternion(q).add(c),q,een);
      // Botsvormen in de eigen assen van de fiets. Alleen aanmaken na
      // een aanrijding. Het stuur en de trappers hebben de getekende stand.
      const delen=[];
      function buis(x,y,z,X,Y,Z,r){
        const a=X-x,b=Y-y,d=Z-z;
        delen.push({x,y,z,a,b,d,r,l:1/(a*a+b*b+d*d||1)});
      }
      buis(-.06,.29,0,-.215,.935,0,.020);
      buis(-.06,.29,0,.40,.72,0,.023);
      buis(-.13,.60,0,.415,.66,0,.021);
      buis(.56,.345,0,.43,.66,0,.036);
      buis(.43,.64,0,.335,1.03,0,.022);
      buis(-.32,.96,0,-.14,.96,0,.048);
      buis(-.88,.722,0,-.34,.722,0,.046);
      buis(-.42,.72,0,-.21,.86,0,.021);
      buis(-.56,.347,.051,-.06,.30,.051,.080);
      buis(.31,1.034,-.22,.31,1.034,.22,.031);
      const steun=voelers.slice();
      for(const s of [-1,1]){
        buis(.026,1.021,s*.29,.272,1.04,s*.25,.021);
        buis(.27,1.04,s*.25,.34,1.03,s*.08,.017);
        const f=a.weg_/4.6*Math.PI*2+(s>0?Math.PI:0);
        const x=-.06+.16*Math.cos(f),y=.30-.16*Math.sin(f);
        buis(-.06,.30,s*.079,x,y,s*.087,.014);
        buis(x,y,s*.093,x,y,s*.151,.036);
        steun.push(new V(x,y-.49,s*.156),new V(.27,.55,s*.25),
          new V(-.93,.232,s*.05),new V(-.34,.232,s*.05),
          new V(.325,.545,s*.129),new V(.04,.536,s*.29),
          new V(-.31,.48,s*.04),new V(-.14,.48,s*.036));
      }
      // Verdeel de normale impuls over het geraakte lichaamsdeel en het
      // frame. De hefboom bepaalt hoeveel het frame om elke as kantelt.
      const ter=new Q(),plek=new V(),normaal=new V(),arm=new V(),rel=new V(),druk=new V();
      function contact(p,vorige,wi,dt){
        ter.copy(q).invert();
        for(const [i,j,f,R]of raakdelen){
          plek.lerpVectors(p[i],p[j],f).sub(c).applyQuaternion(ter);
          const x=plek.x,y=plek.y+.49,z=plek.z;
          if(Math.abs(x)>1.08||y<-.16||y>1.21||Math.abs(z)>.47)continue;
          let diep=.001;
          for(const d of delen){
            const u=x-d.x,g=y-d.y,s=z-d.z,r=R+d.r;
            const k=klem((u*d.a+g*d.b+s*d.d)*d.l,0,1);
            const X=u-k*d.a,Y=g-k*d.b,Z=s-k*d.d;
            const l2=X*X+Y*Y+Z*Z;
            if(l2>=r*r||l2<1e-10)continue;
            const l=Math.sqrt(l2);
            if(r-l>diep){diep=r-l;normaal.set(X/l,Y/l,Z/l);}
          }
          // De spaken sluiten het wiel af, de band rondt de buitenrand af.
          const X=x-(x<0?-.56:.56),Y=y-.345,l=Math.sqrt(X*X+Y*Y);
          const d=Math.max(0,l-.326),h=Math.sqrt(d*d+z*z);
          const r=R+(l>.295?.024:.011);
          if(h>1e-5&&r-h>diep){
            diep=r-h;
            const g=d>0?d/(l*h):0;
            normaal.set(X*g,Y*g,z/h);
          }
          if(diep<=.001)continue;
          arm.crossVectors(plek,normaal);
          const inv=stil?0:.050;
          const traag=inv*(1+3.4*arm.x*arm.x+1.9*arm.y*arm.y+1.85*arm.z*arm.z);
          normaal.applyQuaternion(q);
          plek.applyQuaternion(q);
          rel.lerpVectors(vorige[i],vorige[j],f).sub(c);
          rel.subVectors(plek,rel).multiplyScalar(1/dt);
          if(!stil)rel.sub(v).sub(arm.crossVectors(w,plek));
          const vn=normaal.dot(rel),a=wi[i]*(1-f),b=wi[j]*f;
          const jn=klem((tijd<1?.215:.125)*Math.min(.036,diep-.001)/dt-vn,0,5.6)/(a*(1-f)+b*f+traag);
          if(!jn)continue;
          druk.copy(normaal).multiplyScalar(jn);
          rel.addScaledVector(normaal,-vn);
          druk.addScaledVector(rel,-Math.min(.13*jn/Math.max(.001,rel.length()),.5/(a+b+traag)));
          p[i].addScaledVector(druk,a*dt);
          if(f)p[j].addScaledVector(druk,b*dt);
          if(!stil){
            v.addScaledVector(druk,-inv);
            arm.crossVectors(plek,druk).applyQuaternion(ter);
            arm.x*=3.4;arm.y*=1.9;arm.z*=1.85;
            w.addScaledVector(arm.applyQuaternion(q),-inv);
          }
        }
      }
      // Een scherpe rand kan juist het achterlicht, de trappers, een
      // stuuruiteinde of de band tussen twee steunpunten raken.
      const basisAantal=steun.length;
      let rand=false;
      for(const s of [-1,1]){
        steun.push(new V(-.944,.228,s*.04),new V(-.944,.184,s*.04),
          new V(-.92,.24,s*.055),new V(-.32,.225,s*.055),
          new V(-.92,.225,s*.055),new V(-.32,.24,s*.055),
          new V(.02,.53,s*.29),new V(.14,.54,s*.285));
        const f=a.weg_/4.6*Math.PI*2+(s>0?Math.PI:0);
        const x=-.06+.16*Math.cos(f),y=-.19-.16*Math.sin(f);
        const hoek=-.14-.21*Math.sin(f),C=Math.cos(hoek),S=Math.sin(hoek);
        for(const e of [-.047,.047])for(const u of [-.018,.012]){
          steun.push(new V(x+e*C-u*S,y+e*S+u*C,.164*s));
        }
        for(let i=0;i<32;i++){
          const r=i*Math.PI/16;
          steun.push(new V(.56*s+.326*Math.sin(r),-.145+.326*Math.cos(r),0));
        }
      }
      const peil=steun.map(j=>{
        const u=j.clone().applyQuaternion(q).add(c);u.y=grond(u.x,u.z,z);return u;
      });
      function stap(dt){
        if(stil)return;
        tijd+=dt;
        v.y-=9.81*dt;v.multiplyScalar(1-.15*dt);
        w.multiplyScalar(1-.55*dt);
        c.addScaledVector(v,dt);
        const om=w.length();
        if(om>.0001)q.premultiply(rot.setFromAxisAngle(b1.copy(w).normalize(),om*dt)).normalize();
        z=grond(c.x,c.z,z);
        const muur=vast(c.x+400,1150-c.z,.31,2);
        if(muur[2]){c.x=muur[0]-400;c.z=1150-muur[1];v.x*=.56;v.z*=.56;}
        const A=klap.bron;
        if(A && Math.abs(c.x-A.P[0])<5 && Math.abs(c.z-A.P[2])<5) {
          // Voorkom dat een wiel in de bumper steekt. Toets ook beide velgen en
          // het stuur, schuif het frame in de richting van de kleinste overlap.
          const l=A.G.L*.5+.045,b=A.G.B*.48+.03;
          const mid=(A.G.doos[0][0]+A.G.doos[1][0])*.5-(A.cx||0);
          const dx=c.x-A.P[0],dz=c.z-A.P[2],mx=dx*A.f[0]+dz*A.f[2]-mid,mz=dx*A.r[0]+dz*A.r[2];
          let links=0,rechts=0,voor=0,achter=0,raak=false;
          for(const j of voelers) {
            b3.copy(j).applyQuaternion(q);
            const x=mx+b3.x*A.f[0]+b3.z*A.f[2],z=mz+b3.x*A.r[0]+b3.z*A.r[2];
            if(Math.abs(x)<l&&Math.abs(z)<b && c.y+b3.y<A.P[1]-.02)raak=true;
            links=Math.max(links,b+z);rechts=Math.max(rechts,b-z);
            voor=Math.max(voor,l-x);achter=Math.max(achter,l+x);
          }
          if(raak){
            const d=Math.min(links,rechts,voor,achter);
            const as=d===links||d===rechts?A.r:A.f;
            const f=d===links||d===achter?-1:1;
            const nx=as[0]*f,nz=as[2]*f;
            const duw=Math.min(.14,d+.005);
            c.x+=nx*duw;c.z+=nz*duw;
            const vn=(v.x-A.v[0])*nx+(v.z-A.v[2])*nz;
            if(vn<0) {
              const u=Math.min(-vn*1.10,12);
              v.x+=u*nx;v.z+=u*nz;
              w.y+=klem((nx*dz-nz*dx)*u*.6,-.65,.65);
            }
          }
        }

        let diepste=0,stapX=0,stapZ=0,stapL=0;
        for(let i=0;i<steun.length;i++){
          const u=b1.copy(steun[i]).applyQuaternion(q),r=peil[i];
          const x=c.x+u.x,y=c.z+u.z,g=grond(x,y,z),diepte=g+.018-c.y-u.y;
          if(g-r.y>.17&&diepte>.038&&randvlak(r,x,y,g)){
            rand=true;
            const n=kantvlak;
            const ax=u.y*n.z,ay=u.z*n.x-u.x*n.z,az=-u.y*n.x;
            const vn=v.x*n.x+v.z*n.z+w.x*ax+w.y*ay+w.z*az;
            if(vn>0){
              const k=1.04*vn/(1+3.4*ax*ax+1.9*ay*ay+1.85*az*az);
              v.x-=k*n.x;v.z-=k*n.z;
              w.x-=k*3.4*ax;w.y-=k*1.9*ay;w.z-=k*1.85*az;
            }
            n.y+=.012;
            if(n.y>stapL){
              stapL=Math.min(.09,n.y);stapX=stapL*n.x;stapZ=stapL*n.z;
            }
            continue;
          }
          r.set(x,g,y);
          if(i>=basisAantal&&!rand)continue;
          if(diepte<0)continue;
          diepste=Math.max(diepste,diepte);
          const vn=v.y+w.z*u.x-w.x*u.z;
          if(vn>=0)continue;
          const f=-vn*1.12/(1+u.x*u.x*2.15+u.z*u.z*6.4);
          v.y+=f;w.x-=u.z*f*6.4;w.z+=u.x*f*2.15;
          const tx=v.x+w.y*u.z-w.z*u.y,tz=v.z+w.x*u.y-w.y*u.x;
          const mu=Math.min(.36,.5*f/Math.max(.001,Math.hypot(tx,tz)));
          v.x-=tx*mu;v.z-=tz*mu;
          w.y-=(u.z*tx-u.x*tz)*mu*1.9;
          w.z+=u.y*tx*mu*2.15;w.x-=u.y*tz*mu*6.4;
        }
        if(stapL>0){
          c.x-=stapX;c.z-=stapZ;
          for(let k=0;k<4;k++){
            let verder=0,sx=0,sz=0;
            for(let i=0;i<steun.length;i++){
              const u=b1.copy(steun[i]).applyQuaternion(q),r=peil[i];
              const x=c.x+u.x,y=c.z+u.z,g=grond(x,y,z);
              if(g-r.y>.17&&g+.018-c.y-u.y>.048&&randvlak(r,x,y,g)){
                const n=kantvlak;
                if(n.y>verder){
                  verder=Math.min(.06,n.y+.006);sx=verder*n.x;sz=verder*n.z;
                }
              }
            }
            if(!verder)break;
            c.x-=sx;c.z-=sz;
          }
        }
        if(diepste>0) {
          c.y+=diepste;
          w.multiplyScalar(1-(tijd>.9?4.6:2.7)*dt);
          // Op zijn twee banden mist een losgelaten fiets zijdelingse
          // steun, ook in het korte ogenblik dat de draaiing bijna stilvalt.
          const gekanteld=q.x*q.x+q.z*q.z>.14;
          if(gekanteld&&v.lengthSq()+w.lengthSq()<.12)stilstaan+=dt;else stilstaan=0;
          if(stilstaan>.22||tijd>3.6)stil=true;
        }
        bij();
      }
      return {stap,c,mat,steun,contact,get rand(){return rand;},get stil(){return stil;}};
    }

    function start(a,k){
      const isFiets=a.soort==='fiets';
      const lijf=mens(a,k),frame=isFiets?fiets(a,k):null;
      const herstelNa=2.3+Math.min(2.4,k.kracht*.13);
      let rest=0,duur=0,deelfase=0,laatste=0;
      const plek=new V(a.x-400,a.Y,1150-a.y),mat=new M();
      const p0=new V(),q0=new Q(),e0=new V(),h0=a.h,doelStap=new V();
      let hVal=h0,kant=1,aanloop=h0;
      const val={lijf,frame,plek,mat,stap,ritV:a.v,ritWeg:a.weg_,duur:0,fase:'val',ritme:0,los:true,zie:true};
      // Na een val langs een hoge rand kan het gewone aangrijppunt
      // achter de rand liggen. Zoek een nabije plaats met ruimte voor
      // de voeten, de voorband en de achterband.
      let pad=null;
      function aanpak(){
        const c=Math.cos(h0),s=Math.sin(h0);
        const hoog=(x,z)=>grond(x,z,plek.y);
        function sprong(x,z,u,w,maat=.083){
          const n=Math.max(1,Math.ceil(Math.hypot(u-x,w-z)/maat));
          let y=hoog(x,z);
          for(let j=1;j<=n;j++){
            const t=j/n,b=hoog(x+(u-x)*t,z+(w-z)*t);
            if(Math.abs(b-y)>.18)return true;
            y=b;
          }
          return false;
        }
        const voet=doelStap.clone(),zij=.34*kant;
        const past=(x,z)=>!sprong(x-c*.91,z+s*.91,x+c*.91,z-s*.91,.033);
        const steil=Math.abs(hoog(voet.x+.6*c,voet.z-.6*s)-hoog(voet.x-.6*c,voet.z+.6*s))>.086;
        const zoek=frame.rand||lijf.rand||!past(voet.x,voet.z)||sprong(plek.x,plek.z,voet.x,voet.z);
        if(!steil&&!zoek)return null;
        const laag=frame.c.y-.17;
        let beste=Infinity;
        const test=(x,z,d)=>{
          const y=hoog(x,z);
          let score=d*d+1.65*Math.abs(y-laag);
          const voor=hoog(x+c*.6,z-s*.6),achter=hoog(x-c*.6,z+s*.6);
          score+=12*Math.max(0,Math.abs((voor+achter)*.5-y)-.017);
          if(Math.abs(voor-achter)>.37)score+=3;
          if(score>=beste||vast(x+400,1150-z,.27,2)[2])return;
          for(const j of [0,.5,1]){
            if(!past(x-s*zij*j,z-c*zij*j))score+=2.4;
          }
          if(score>=beste)return;
          for(const d of [-.049,.049])if(!past(x-s*d,z-c*d))score+=.26;
          if(sprong(frame.c.x,frame.c.z,x,z))score+=6;
          if(sprong(plek.x,plek.z,x,z))score+=.28;
          if(score<beste){beste=score;doelStap.set(x,y,z);}
        };
        if(zoek)test(voet.x,voet.z,0);
        for(const d of [.17,.33,.52,.73,.96,1.22,1.51]){
          if(!zoek||beste<d*d)break;
          for(let j=0;j<12;j++){
            const a=j*Math.PI/6;
            test(voet.x+d*Math.cos(a),voet.z+d*Math.sin(a),d);
          }
        }
        const x=doelStap.x,z=doelStap.z;
        const helling=Math.atan2(hoog(x+c*.6,z-s*.6)-hoog(x-c*.6,z+s*.6),1.2);
        // Ga om een hoog zijvlak heen. Een klein, tijdelijk raster rond
        // de val volstaat. Beide uiteinden van ieder stapje liggen op
        // gemeten grond. De afstanden blijven in meters gerekend.
        const langs=[];
        if(sprong(plek.x,plek.z,x,z)){
          const stappen=new Map(),open=[];
          const stap=(i,j,vorige)=>{
            const k=i*512+j;
            let w=stappen.get(k);
            if(w?.dicht)return;
            if(!w){
              const u=plek.x+.375*i,v=plek.z+.375*j,y=hoog(u,v);
              w={x:u,y,z:v,i,j,af:Math.hypot(u-x,v-z),weg:Infinity};
              stappen.set(k,w);
            }
            const d=vorige?vorige.weg+Math.hypot(w.x-vorige.x,w.z-vorige.z)+Math.abs(w.y-vorige.y)*.45:0;
            if(d>=w.weg||d+w.af>12)return;
            if(vorige&&(Math.abs(w.y-vorige.y)>.28||sprong(vorige.x,vorige.z,w.x,w.z)))return;
            if(vast(w.x+400,1150-w.z,.23,2)[2]&&vorige)return;
            w.weg=d;w.kosten=d+1.12*w.af;w.van=vorige;
            open.push(w);
          };
          stap(0,0,null);
          for(let m=0;m<750&&open.length;m++){
            let j=0;
            for(let i=1;i<open.length;i++)if(open[i].kosten<open[j].kosten)j=i;
            const r=open[j],laatste=open.pop();
            if(j<open.length)open[j]=laatste;
            if(r.dicht)continue;
            r.dicht=true;
            if(r.af<.72&&!sprong(r.x,r.z,x,z)){
              let a=doelStap;
              for(let k=r;k?.van;k=k.van){
                if(sprong(k.van.x,k.van.z,a.x,a.z)){
                  langs.unshift(k);a=k;
                }
              }
              break;
            }
            for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
              if(i||j)stap(r.i+i,r.j+j,r);
            }
          }
        }
        const punt=new V(),v=new V(),q=new Q(),e=new T.Euler(0,0,0,'YZX');
        function stand(t){
          const draai=glad((t-.63)/1.07),stuur=glad((t-1.42)/.73);
          const f=glad((t-.63)/1.35),opstap=glad((t-2.15)/.85);
          const l=zij*(1-opstap);
          punt.lerpVectors(p0,v.set(plek.x-s*l,plek.y,plek.z-c*l),f);
          e.set(0,hVal+hoek(h0-hVal)*stuur,helling*stuur,'YZX');
          q.copy(q0).slerp(rot.setFromEuler(e),draai);
        }
        // Bereken de ruimte voor de hele draai voordat de handen het
        // frame optillen. Een wiel komt geleidelijk los bij een rand.
        const n=151,spoor=frame.steun.map(j=>{
          const u=j.clone();u.y+=.49;u.applyQuaternion(q0).add(p0);
          u.y=hoog(u.x,u.z);return u;
        });
        const sturing=frame.steun.map(()=>new V());
        const bocht=[p0.clone()];
        let uitX=0,uitZ=0;
        function hoogtes(t){
          // Verdeel de opmetingen over het bukken. De route van het
          // stuur blijft aan de lage kant tot het over de richel past.
          const tot=Math.min(n,Math.ceil(n*t/.58));
          for(let i=bocht.length;i<=tot;i++){
            stand(.62+2.38*i/n);
            const projectie=bocht[i-1].y,ideaalX=punt.x,ideaalZ=punt.z;
            const los=Math.min(1,.03/(Math.hypot(uitX,uitZ)||1));
            punt.x+=uitX*(1-los);punt.z+=uitZ*(1-los);
            for(let k=0;k<sturing.length;k++){
              const u=sturing[k].copy(frame.steun[k]);u.y+=.49;u.applyQuaternion(q);
            }
            for(let j=0;j<4;j++){
              let duw=0,dx=0,dz=0,bodem=-Infinity;
              for(let k=0;k<sturing.length;k++){
                const v=sturing[k],r=spoor[k];
                const x=punt.x+v.x,z=punt.z+v.z,g=hoog(x,z);
                const y=g+.018-v.y;
                v.g=g;
                if(g-r.y>.17&&y>projectie+.034&&randvlak(r,x,z,g)){
                  const n=kantvlak;
                  if(n.y>duw){duw=n.y;dx=n.x;dz=n.z;}
                }
                bodem=Math.max(bodem,y);
              }
              if(!duw||j===3){punt.y=bodem;break;}
              punt.x-=(duw+.006)*dx;punt.z-=(duw+.006)*dz;
            }
            uitX=punt.x-ideaalX;uitZ=punt.z-ideaalZ;
            for(let k=0;k<sturing.length;k++){
              const v=sturing[k];spoor[k].set(punt.x+v.x,v.g,punt.z+v.z);
            }
            bocht[i]=punt.clone();
          }
          if(tot<n)return;
          for(let i=n-1;i>0;i--)bocht[i].y=Math.max(bocht[i].y,bocht[i+1].y-.0235);
          for(let i=1;i<=n;i++)bocht[i].y=klem(bocht[i].y,bocht[i-1].y-.0235,bocht[i-1].y+.0235);
        }
        function zet(t){
          if(bocht.length<=n)hoogtes(t);
          if(t<.62)return;
          stand(t);
          const f=klem((t-.62)*n/2.38,0,n),i=Math.min(n-1,Math.floor(f));
          punt.lerpVectors(bocht[i],bocht[i+1],f-i);
          frame.mat.compose(punt,q,een);
        }
        // Wie aan de andere kant van de fiets moest gaan staan
        // draait zich naar het frame en verwisselt de handgrepen.
        const greep=new V(.036,1.014,0).applyMatrix4(frame.mat);
        const blik=Math.hypot(greep.x-x,greep.z-z)>.14
          ?Math.atan2(z-greep.z,greep.x-x):hVal+kant*Math.PI*.5;
        const zijde=Math.sin(blik-hVal)<0?-1:1;
        return {langs,z:hoog(x,z),helling,zoek,zet,blik,zijde};
      }
      const oudStil=a.weg_;
      a.val=val;a.v=0;a.stil=0;a.p=0;
      function stap(dt) {
        duur+=dt;val.duur=duur;
        if(!lijf) {
          // Tijdelijke terugval bij een mislukte download van het gedetailleerde model.
          const f=glad(duur/.64)*(1-glad((duur-herstelNa)/1.2));
          const stap=(Math.exp(-laatste*2.1)-Math.exp(-duur*2.1))*.42;
          a.x+=stap*k.vx;a.y+=stap*k.vy;a.Y=grond(a.x-400,1150-a.y,a.Y);
          a.h=Math.atan2(k.ny,k.nx);a.p=-1.52*f;
          mat.copy(wereld(a,1));mat.elements[13]+=.15*f;
          frame?.stap(Math.min(dt,.02));
          laatste=duur;return duur>herstelNa+1.25;
        }
        rest+=Math.min(.1,dt);
        const h=1/120;
        while(rest>=h) {
          if(val.fase==='val') {
            frame?.stap(h);
            lijf.stap(h,duur>herstelNa,frame);
          }
          rest-=h;
        }
        if(val.fase==='val') {
          a.x=lijf.p[0].x+400;a.y=1150-lijf.p[0].z;a.Y=grond(a.x-400,1150-a.y,a.Y);
          plek.set(a.x-400,a.Y,1150-a.y);
          mat.makeTranslation(plek.x,plek.y,plek.z);
          if(lijf.staat) {
            if(!isFiets) return true;
            val.fase='ophalen';val.los=false;deelfase=0;
            frame.mat.decompose(p0,q0,e0);
            const e=frame.mat.elements;hVal=Math.atan2(-e[2],e[0]);
            kant=Math.sign(e[4]*Math.sin(hVal)+e[6]*Math.cos(hVal))||1;
            doelStap.copy(p0);
            doelStap.x+=e[4]*.84+Math.sin(hVal)*kant*.32;
            doelStap.z+=e[6]*.84+Math.cos(hVal)*kant*.32;
            pad=aanpak();
          }
        }
        if(val.fase==='ophalen'){
          const stapNaar=pad?.langs[0]||doelStap;
          const u=stapNaar.x-plek.x,r=stapNaar.z-plek.z;
          const l=Math.hypot(u,r),d=Math.min(l,dt*1.23);
          if(l>(pad?.zoek ? .00001 : .03)&&deelfase<10) {
            a.h+=hoek(Math.atan2(-r,u)-a.h)*Math.min(1,dt*6);
            a.v=Math.min(l/.28,1.23);a.weg_+=d;
            plek.x+=d*u/l;plek.z+=d*r/l;
            const y=grond(plek.x,plek.z,plek.y);
            plek.y=pad?plek.y+klem(y-plek.y,-1.34*dt,1.34*dt):y;
            a.x=plek.x+400;a.y=1150-plek.z;a.Y=plek.y;
            deelfase+=dt;
          } else if(pad?.langs.length){
            pad.langs.shift();
          } else if(pad?.zoek&&Math.abs(plek.y-pad.z)>.013){
            plek.y+=klem(pad.z-plek.y,-1.34*dt,1.34*dt);
            a.Y=plek.y;
          } else {
            val.fase='optillen';deelfase=0;a.v=0;aanloop=a.h;
          }
        }
        if(val.fase==='optillen') {
          deelfase+=dt;
          const fk=glad((deelfase-.63)/1.07),stuur=glad((deelfase-1.42)/.73);
          const f=glad((deelfase-.63)/1.35);
          const pakHoek=pad?.blik??hVal+kant*Math.PI*.5;
          a.h=aanloop+hoek(pakHoek-aanloop)*glad(deelfase/.6)+hoek(h0-pakHoek)*stuur;
          if(pad)pad.zet(deelfase);
          else {
            const doel=rot.setFromAxisAngle(op,hVal+hoek(h0-hVal)*stuur);
            draai.copy(q0).slerp(doel,fk);
            const pos=b2.copy(p0).lerp(b1.copy(plek).addScaledVector(b3.set(Math.sin(h0),0,Math.cos(h0)),-.34*kant),f);
            // Laagste punt van band, pedaal of stuur blijft op de grond.
            let y=-Infinity;
            for(const j of voelers) {
              b3.copy(j);b3.y+=.49;b3.applyQuaternion(draai);
              y=Math.max(y,grond(pos.x+b3.x,pos.z+b3.z,plek.y)+.015-b3.y);
            }
            pos.y=y;
            frame.mat.compose(pos,draai,een);
          }
          val.pakt=true;
          lijf.til(plek,a.h,frame.mat,pad?.zijde??kant,glad(deelfase/.53)*(1-fk),glad(deelfase/.55)*(1-stuur),pad);
          mat.makeTranslation(plek.x,plek.y,plek.z);
          if(deelfase>2.15) {
            val.pakt=false;val.fase='opstappen';deelfase=0;a.h=h0;
            a.weg_=oudStil;if(!pad)p0.setFromMatrixPosition(frame.mat);
          }
        }
        if(val.fase==='opstappen') {
          deelfase+=dt;
          val.ritme=glad(deelfase/.85);
          const f=val.ritme;
          if(pad){
            pad.zet(2.15+deelfase);
            a.p=pad.helling*f;
          }else{
            const v=b2.copy(p0).lerp(plek,f);
            frame.mat.compose(v,rot.setFromAxisAngle(op,h0),een);
          }
          if(f>=1)return true;
        }
        if(!val.los&&!val.pakt)mat.copy(wereld(a,1));
        a.lijf.length=0;
        a.lijf.push([a.x,a.y,val.los?.65:.33]);
        if(frame)a.lijf.push([frame.mat.elements[12]+400,1150-frame.mat.elements[14],.61]);
        return false;
      }
    }
    function hoek(q){return Math.atan2(Math.sin(q),Math.cos(q));}
    return {start,houding};
  }
  return {bouw};
})();
if(typeof module!=='undefined')module.exports=VERKEER_VAL;
