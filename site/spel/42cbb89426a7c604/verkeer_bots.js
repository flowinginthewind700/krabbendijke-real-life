'use strict';
// Het wegdek gebruikt kaartcoördinaten (oost, noord), positief draaien is linksom.
// De rijmotor roept ons na integratie aan in dezelfde kleine tijdstappen als de banden.
// Hier worden geen snelheden uit beeldposities geschat.
const VERKEER_BOTS = (() => {
  const klem = (x,l,h) => x<l?l:x>h?h:x;
  const massa = {klein:1050, oud:1120, midden:1370, stationwagen:1510, elektrisch:1830,
    suv:1870, bus:2350, trekker:5450, vrachtwagen:8200};
  const hoek = a => Math.atan2(Math.sin(a),Math.cos(a));
  const abs = Math.abs, hypot = Math.hypot;
  const wagentje = a => !a.soort || a.soort==='auto';
  const naarNul = (v,stap) => Math.sign(v)*Math.max(0,abs(v)-stap);

  // Gemiddelde van het contactvlak bij vlakke botsingen. Anders de uitstekende
  // hoek van de indringende rechthoek, begrensd door de getroffen zijde.
  function steun(b,nx,ny) {
    const f=nx*b.c+ny*b.s, k=-nx*b.s+ny*b.c;
    const u=b.x*(-ny)+b.y*nx;
    const a=abs(f)<.028?0:Math.sign(f)*b.l, d=abs(k)<.028?0:Math.sign(k)*b.b;
    return u-a*k+d*f;
  }
  function contact(a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    if(abs(dx)>a.l+b.l+1 || abs(dy)>a.l+b.l+1)return null;
    if (b.rond) {
      const x=dx*a.c+dy*a.s,y=dy*a.c-dx*a.s;
      let u=x-klem(x,-a.l,a.l),w=y-klem(y,-a.b,a.b);
      const d=hypot(u,w);
      if(d>=b.b)return null;
      let diep=b.b-d;
      if(d>1e-6) {u/=d;w/=d;}
      else if(a.l-abs(x)<a.b-abs(y)) {u=Math.sign(x||1);w=0;diep+=a.l-abs(x);}
      else {u=0;w=Math.sign(y||1);diep+=a.b-abs(y);}
      const nx=u*a.c-w*a.s,ny=u*a.s+w*a.c;
      return {nx,ny,diep,x:b.x-nx*b.b,y:b.y-ny*b.b};
    }
    let nx=0,ny=0,diep=Infinity,rf=0,z=0;
    for(let i=0;i<4;i++) {
      const q=i<2?a:b;
      let x=i%2?-q.s:q.c,y=i%2?q.c:q.s;
      const ra=abs(x*a.c+y*a.s)*a.l+abs(y*a.c-x*a.s)*a.b;
      const rb=abs(x*b.c+y*b.s)*b.l+abs(y*b.c-x*b.s)*b.b;
      const p=dx*x+dy*y,d=ra+rb-abs(p);
      if(d<=0)return null;
      if(d<diep) {
        const f=p<0?-1:1;
        nx=x*f;ny=y*f;diep=d;rf=i;z=ra-.5*d;
      }
    }
    const sa=abs(ny*a.c-nx*a.s)*a.l+abs(nx*a.c+ny*a.s)*a.b;
    const sb=abs(ny*b.c-nx*b.s)*b.l+abs(nx*b.c+ny*b.s)*b.b;
    const v=-dx*ny+dy*nx;
    const lo=Math.max(-sa,v-sb),hi=Math.min(sa,v+sb);
    let t=(lo+hi)*.5;
    const rond=abs(a.c*b.s-a.s*b.c);
    if(rond>.028 && rond<.9996) {
      t=klem((rf<2?-steun(b,-nx,-ny):steun(a,nx,ny))+a.x*ny-a.y*nx,lo,hi);
    }
    return {nx,ny,diep,x:a.x+z*nx-t*ny,y:a.y+z*ny+t*nx};
  }

  // Eén normale en één schuivende impuls. Beide voertuigen krijgen dezelfde impuls
  // met tegengesteld teken. De afstand tot het zwaartepunt bepaalt het draaimoment.
  function impuls(a,b,p) {
    const {nx,ny}=p, tx=-ny,ty=nx, ax=p.x-a.mx,ay=p.y-a.my,bx=p.x-b.mx,by=p.y-b.my;
    const vx=a.vx-a.w*ay-b.vx+b.w*by,vy=a.vy+a.w*ax-b.vy-b.w*bx;
    const sluit=vx*nx+vy*ny;
    const massa=a.inv+b.inv;
    if(sluit<=0)return 0;
    const an=ax*ny-ay*nx,bn=bx*ny-by*nx,at=ax*ty-ay*tx,bt=bx*ty-by*tx;
    const e=sluit<1.6?0:(b.zacht?.025:.135);
    const j=(1+e)*sluit/(massa+a.spin*an*an+b.spin*bn*bn);
    const dv=(vx*tx+vy*ty)-j*(an*at*a.spin+bn*bt*b.spin);
    const u=klem(dv/(massa+a.spin*at*at+b.spin*bt*bt),-.34*j,.34*j);
    const jx=j*nx+u*tx,jy=j*ny+u*ty;
    a.vx-=jx*a.inv;a.vy-=jy*a.inv;
    a.w-=(an*j+at*u)*a.spin;
    b.vx+=jx*b.inv;b.vy+=jy*b.inv;
    b.w+=(bn*j+bt*u)*b.spin;
    p.j=j;
    return sluit;
  }
  function speler(q,A) {
    const f=A.f,G=A.G,d=1/(hypot(f[0],f[2])||1),offset=(G.doos[0][0]+G.doos[1][0])*.5-A.cx;
    q.c=f[0]*d;q.s=-f[2]*d;
    q.mx=A.P[0]+400;q.my=1150-A.P[2];
    q.x=q.mx+offset*q.c;q.y=q.my+offset*q.s;
    q.vx=A.v[0];q.vy=-A.v[2];q.w=A.o[1];
    q.l=G.L*.5-.045;q.b=G.B*.5-.035;
    q.inv=1/G.massa;q.spin=12*q.inv/((G.L*G.L+G.B*G.B)*.92);
    q.Y=A.P[1]-A.zh;
    return q;
  }
  function voertuig(q,a) {
    const d=a.inslag;
    q.c=Math.cos(a.h);q.s=Math.sin(a.h);
    q.x=q.mx=a.x;q.y=q.my=a.y;q.Y=a.Y;
    const v=a.soort?(a.v||0):0;
    q.vx=d?d.vx:v*q.c;q.vy=d?d.vy:v*q.s;q.w=d?d.w:0;
    q.rond=a.soort==='loper';q.zacht=q.rond||a.soort==='fiets';
    q.l=q.rond?.255:a.L*.5-(q.zacht?.04:.05);
    q.b=q.rond?.255:a.W*.5-(q.zacht?.04:.035);
    q.inv=1/(q.rond?73:q.zacht?89:massa[a.slot?.t||a.t]||1480);
    q.spin=q.rond?0:3*q.inv/(q.l*q.l+q.b*q.b);
    return q;
  }
  function bouw(K, opties) {
    const {rijders,lopers,laatLos,vast0,lijfAuto,omvallen,terugOpWeg} = opties;
    const park=K.leven?.parkeren, hoogte=K.hoogte;
    const buurt=[],kandidaten=[],actief=new Set(), links={},rechts={};
    const teller={auto:0,loper:0,fiets:0,park:0,ketting:0};
    let stappen=0;
    function omgeving(x,y,r,lijst) {
      lijst.length=0;
      for(const a of rijders) if(!a.val && abs(a.x-x)<r && abs(a.y-y)<r) lijst.push(a);
      for(const a of lopers) if(!a.val && abs(a.x-x)<r && abs(a.y-y)<r) lijst.push(a);
      park?.nabij(x,y,r,lijst);
    }
    function begin(A,dt) {
      stappen=0;
      const r=9+dt*hypot(A.v[0],A.v[2]);
      omgeving(A.P[0]+400,1150-A.P[2],r,buurt);
    }
    function start(a,v) {
      if(!a.soort) park.maakLos(a);
      else laatLos(a);
      teller[a.soort||'park']++;
      const d=a.inslag={vx:v.vx,vy:v.vy,w:v.w,duur:0,stil:0,rol:0,rolV:0,duik:0,duikV:0,
        spoor:a.s,check:0,eerste:true,buren:[],rest:0,geraakt:0};
      actief.add(a);
      return d;
    }
    function schrijf(a,v,schuifX,schuifY) {
      const d=a.inslag||start(a,v);
      a.x+=schuifX; a.y+=schuifY;
      const dvx=v.vx-d.vx,dvy=v.vy-d.vy;
      d.rolV+=klem((dvy*v.c-dvx*v.s)*.16,-1.7,1.7);
      d.duikV+=klem((dvx*v.c+dvy*v.s)*.14,-1.4,1.4);
      d.vx=v.vx;d.vy=v.vy;d.w=klem(v.w,-6,6);
      if(hypot(v.vx,v.vy)>.12 || abs(v.w)>.08) {
        d.stil=0; d.geraakt=d.duur;
        actief.add(a);
      }
    }
    function tik(a,van,v,p,k) {
      if(a.val)return;
      const fietst=a.soort==='fiets';
      if(k<(fietst?.95:1.55))return;
      laatLos(a);
      teller[a.soort]++;
      const fietsZij=(a.x-p.x)*p.ny-(a.y-p.y)*p.nx;
      const extra=(a.v||0)*(fietst?.85:.56);
      const doel=Math.min(11.5,k*.68+.3),langs=klem((v.vx*(-p.ny)+v.vy*p.nx)*.66,-3.6,3.6);
      // Breng de eigen voorwaartse snelheid mee. Van opzij kan het wiel
      // onder de fietser wegschuiven, ook als de speler zelf stilstaat.
      const basis=(a.v||0)*(v.c*p.nx+v.s*p.ny);
      const weg=klem(basis+doel,.4,12.5);
      omvallen(a,{
        vx:weg*p.nx-langs*p.ny,vy:weg*p.ny+langs*p.nx,
        fx:v.c*extra,fy:v.s*extra,hoek:klem(v.w,-5,5),kracht:k,
        nx:p.nx,ny:p.ny,zij:fietsZij,bron:van
      });
    }
    function raak(A,a) {
      if (a.val || abs(a.x-links.x)>8 || abs(a.y-links.y)>8) return;
      if(a.Y!=null && (links.Y>a.Y+(a.H||a.slot?.H||1.7) || links.Y+1.35<a.Y))return;
      const b=voertuig(rechts,a),p=contact(links,b);
      if(!p)return;
      const k=impuls(links,b,p);
      if(!b.zacht) {
        if(!a.inslag && k<.01 && p.diep<.005)return;
        const f=links.inv/(links.inv+b.inv), d=Math.min(.35,Math.max(0,p.diep-.001)*.92);
        schrijf(a,b,(1-f)*d*p.nx,(1-f)*d*p.ny);
        A.P[0]-=d*f*p.nx;A.P[2]+=d*f*p.ny;
        links.x-=d*f*p.nx;links.mx-=d*f*p.nx;links.y-=d*f*p.ny;links.my-=d*f*p.ny;
      } else {
        tik(a,A,b,p,k);
        // Geen onzichtbare muur van iemand die al ligt.
        if(!a.val && k>.01) {
          const d=Math.min(.08,p.diep)*.28;
          A.P[0]-=p.nx*d;A.P[2]+=p.ny*d;
        }
      }
      if(k<=0)return;
      A.v[0]=links.vx; A.v[2]=-links.vy; A.o[1]=klem(links.w,-7,7);
      const klap=b.zacht?Math.min(3.2,k*.22):k;
      if(klap>A.klap){
        A.klap=klap;
        A.klapP=[p.x-400,A.P[1],1150-p.y,-p.nx,p.ny];
        A.zachteKlap=b.zacht;
      }
    }
    function muur(a,d) {
      const c=Math.cos(a.h),s=Math.sin(a.h),r=Math.min(.52,a.W*.27);
      const l=.5*a.L-r-.02,w=.5*a.W-r-.03;
      const n=Math.max(2,Math.ceil(l/r));
      for(let i=0;i<=n;i++)for(let j=-1;j<=1;j+=2){
        const x=l*(2*i/n-1),y=w*j;
        const u=x*c-y*s,v=x*s+y*c;
        const b=vast0(a.x+u,a.y+v,r,2);
        if(!b[2])continue;
        let nx=b[0]-a.x-u,ny=b[1]-a.y-v;
        const z=hypot(nx,ny);
        if(z<1e-5)continue;
        nx/=z;ny/=z;
        const rn=u*ny-v*nx,dr=3/(a.L*a.L*.25+a.W*a.W*.25);
        const vn=d.vx*nx+d.vy*ny+rn*d.w;
        if(vn<0){
          const q=-vn*1.08/(1+rn*rn*dr);
          d.vx+=q*nx;d.vy+=q*ny;d.w+=rn*q*dr;
        }
        // Voorkom dat een auto die voor de botsing al deels op de stoep stond wegschiet.
        a.x+=Math.min(.075,z)*nx;a.y+=Math.min(.075,z)*ny;
      }
    }
    function ketting(a,d,h) {
      if((d.check-=h)<=0){
        omgeving(a.x,a.y,9,d.buren);
        d.check=Math.min(.25,1.5/Math.max(1,hypot(d.vx,d.vy)));
      }
      for(const b of d.buren){
        if(b===a||b.weg||b.val||!b.soort&&!b.t||b.slot?.weg)continue;
        if(abs(b.x-a.x)>7||abs(b.y-a.y)>7)continue;
        voertuig(links,a);voertuig(rechts,b);
        const p=contact(links,rechts);
        if(!p)continue;
        const k=impuls(links,rechts,p);
        if(k<.06)continue;
        if(!rechts.zacht){
          if(!b.inslag)teller.ketting++;
          const f=links.inv/(links.inv+rechts.inv),z=Math.min(.25,p.diep*.91);
          schrijf(a,links,-f*z*p.nx,-f*z*p.ny);
          schrijf(b,rechts,(1-f)*z*p.nx,(1-f)*z*p.ny);
        } else {
          tik(b,null,rechts,p,k);
          schrijf(a,links,0,0);
        }
      }
    }
    function beweeg(a,d,h) {
      d.duur+=h;
      const c=Math.cos(a.h),s=Math.sin(a.h);
      const handrem = !a.soort || d.duur>.33;
      const langs=naarNul(c*d.vx+s*d.vy,h*(handrem?5.7:1.55));
      const dwars=naarNul(c*d.vy-s*d.vx,h*6.8);
      d.w=naarNul(d.w*Math.exp(-h*1.35),h*.84);
      d.vx=(c*langs-s*dwars)*Math.exp(-.14*h);
      d.vy=(s*langs+c*dwars)*Math.exp(-.14*h);
      const x=a.x+d.vx*h,y=a.y+d.vy*h;
      if(hoogte(x,y)==null){d.vx*=-.1;d.vy*=-.1;d.w*=.5;}
      else {a.x=x;a.y=y;a.h+=d.w*h;}
      d.rolV-=(d.rol*110+d.rolV*9.5)*h; d.rol=klem(d.rol+d.rolV*h,-.18,.18);
      d.duikV-=(d.duik*126+d.duikV*11)*h; d.duik=klem(d.duik+d.duikV*h,-.13,.13);
      if(abs(langs)+abs(dwars)+abs(d.w)<.06){
        d.stil+=h;
        if(!a.soort&&d.stil>.8){d.vx=d.vy=d.w=0;d.rol=d.duik=0;}
      } else d.stil=0;
      if(d.stil<.05){
        ketting(a,d,h);
        d.rest-=h;
        if(d.rest<=0) {muur(a,d);d.rest=Math.min(.025,.25/Math.max(1,hypot(d.vx,d.vy)));}
      }
    }
    function stap(h) {
      for(const a of actief) if(a.inslag.stil<.9 || a.soort) beweeg(a,a.inslag,h);
    }
    function perBand(A,h) {
      stappen+=h;
      if(buurt.length) {
        speler(links,A);
        for(const a of buurt) raak(A,a);
      }
      if(actief.size)stap(h);
    }
    function ververs(a,d) {
      const c=Math.cos(a.h),s=Math.sin(a.h),b=Math.max(.56,a.L*.31);
      const z1=hoogte(a.x+b*c,a.y+b*s)??a.Y,z0=hoogte(a.x-b*c,a.y-b*s)??a.Y;
      a.p=Math.atan2(z1-z0,2*b)+d.duik;
      a.Y=(z1+z0)*.5;
      if(a.soort) {a.v=hypot(d.vx,d.vy);lijfAuto(a);}
      else {
        const w=a.W*.38;
        const l=hoogte(a.x-w*s,a.y+w*c)??a.Y,r=hoogte(a.x+w*s,a.y-w*c)??a.Y;
        a.r=Math.atan2(l-r,2*w)+d.rol;
        park.verplaats(a);
      }
    }
    function na(dt,S) {
      if(!actief.size){stappen=0;return;}
      const over=Math.max(0,dt-stappen),n=Math.ceil(over*120);
      for(let i=0;i<n;++i)stap(over/n);
      stappen=0;
      for(const a of actief){
        const d=a.inslag;
        if(!a.soort && (a.x-S.x)**2+(a.y-S.y)**2 > 280*280) {
          actief.delete(a);park.terug(a);continue;
        }
        if(!a.soort&&d.stil>.9&&!d.eerste)continue;
        d.eerste=false;ververs(a,d);
        if(a.soort && d.stil>2.1 && terugOpWeg(a,d,dt)) {
          actief.delete(a);
          a.inslag=null;
        }
      }
    }
    function vergeet(a) {actief.delete(a);a.inslag=null;a.val=null;}
    function wis() {
      for(const a of actief){if(!a.soort)park.terug(a);else a.inslag=null;}
      actief.clear();buurt.length=0;stappen=0;
    }
    // Als de speler lopend/fietsend met vaart op iemand inloopt, weegt hij
    // ongeveer evenveel als de ander. Een auto houdt hem gewoon tegen.
    function lopend(x,y,vx,vy,r) {
      if(vx*vx+vy*vy<5)return;
      for(const l of [lopers,rijders])for(const a of l)if(!a.val&&!wagentje(a)&&
        abs(a.x-x)<1.6&&abs(a.y-y)<1.6){
        const b=voertuig(rechts,a),q={x,y,mx:x,my:y,c:1,s:0,b:r,l:r,rond:true,vx,vy,w:0,inv:1/82,spin:0};
        const p=contact(b,q);if(!p)continue;
        const k=impuls(b,q,p);
        p.nx=-p.nx;p.ny=-p.ny;
        if(k>2.6){tik(a,null,b,p,k*.66);return true;}
      }
      return false;
    }
    return {begin,perBand,na,vergeet,wis,lopend,actief,teller};
  }
  return {bouw,contact,impuls};
})();
if (typeof module!=='undefined') module.exports=VERKEER_BOTS;
