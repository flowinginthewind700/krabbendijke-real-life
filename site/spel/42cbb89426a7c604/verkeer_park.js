'use strict';
// Geparkeerde auto's behouden hun ingemeten plek in de bronbestanden. Alleen een
// geraakte auto komt los. Na vertrek uit de buurt kan zijn oorspronkelijke plek terug.
const VERKEER_PARK = (() => {
  const typen = new Set(['klein','midden','oud','stationwagen','elektrisch','suv','bus','vrachtwagen']);
  function bouw(autos, lijnen, plaats, wijzig) {
    const vakken = new Map(), los = [];
    const key = (x,y) => x*4096 + y, deel = 16;
    for (const e of autos) if (!e.rijdt && typen.has(e.t)) {
      const k = key(Math.floor(e.x/deel),Math.floor(e.y/deel));
      if (!vakken.has(k)) vakken.set(k,[]);
      vakken.get(k).push(e);
    }
    function nabij(x,y,r,lijst) {
      for (let i=Math.floor((x-r)/deel), ei=Math.floor((x+r)/deel); i<=ei; ++i) {
        for (let j=Math.floor((y-r)/deel), ej=Math.floor((y+r)/deel); j<=ej; ++j) {
          const vak=vakken.get(key(i,j));
          if (vak) for(const e of vak) if (!e.weg && !e.los &&
            (e.x-x)**2+(e.y-y)**2 < (r+e.L*.5)**2) lijst.push(e);
        }
      }
      for(const e of los) if((e.x-x)**2+(e.y-y)**2 < (r+e.L*.5)**2) lijst.push(e);
    }
    function maakLos(e) {
      if(e.los) return;
      const c=Math.cos(e.h),s=Math.sin(e.h), oud={x:e.x,y:e.y,Y:e.Y,h:e.h,p:e.p,r:e.r,lijnen:[]};
      // In leven.json staan ook lijnen van fietsenrekken en trailers. Een wagen kan
      // daar tussen staan. Vergelijk beide uiteinden met de vier hoeken van deze auto.
      if(lijnen) {
        const hoek=i=>{
          const x=lijnen[i]/100-e.x,y=lijnen[i+1]/100-e.y;
          return Math.abs(Math.abs(c*x+s*y)-e.L*.485)<.085 && Math.abs(Math.abs(c*y-s*x)-e.W*.47)<.085;
        };
        for(let i=0;i<lijnen.length;i+=4) if(hoek(i)&&hoek(i+2)){
          oud.lijnen.push([i,lijnen.slice(i,i+4)]);
          lijnen.fill(900000000,i,i+4);
        }
      }
      e.los=oud;
      los.push(e);
    }
    function terug(e) {
      const o=e.los;
      if(!o)return;
      for(const [i,l] of o.lijnen) lijnen.set(l,i);
      e.x=o.x;e.y=o.y;e.h=o.h;e.p=o.p;e.Y=o.Y;e.r=o.r;
      plaats(e);wijzig();
      e.los=null; e.inslag=null; los.splice(los.indexOf(e),1);
    }
    function verplaats(e){
      plaats(e);
      wijzig();
    }
    // Als een auto verschoven is, mag de rest van het verkeer niet door de nieuwe plek lopen.
    function stoot(x,y,r) {
      let raak=false;
      for(const e of los){
        const dx=x-e.x,dy=y-e.y;
        if(dx*dx+dy*dy>(e.L*.6+r)**2) continue;
        const c=Math.cos(e.h),s=Math.sin(e.h),l=e.L*.485,b=e.W*.47;
        const u=c*dx+s*dy,w=c*dy-s*dx;
        let du=u-Math.min(l,Math.max(-l,u)),dw=w-Math.min(b,Math.max(-b,w));
        const d=Math.hypot(du,dw);
        if(d>=r)continue;
        if(d<1e-6) {
          if(l-Math.abs(u)<b-Math.abs(w)){du=Math.sign(u||1)*(l+r)-u; dw=0;}
          else {du=0;dw=Math.sign(w||1)*(b+r)-w;}
        } else {du*=r/d-1;dw*=r/d-1;}
        x+=c*du-s*dw;y+=s*du+c*dw;raak=true;
      }
      return [x,y,raak];
    }
    return {nabij,maakLos,verplaats,terug,stoot,los};
  }
  return {bouw};
})();
if (typeof module!=='undefined') module.exports=VERKEER_PARK;
