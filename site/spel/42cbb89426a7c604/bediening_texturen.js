// Rekenwerk naast de hoofdlus. Staat als eerste script in index.html, zodat de zware materiaaltexturen al getekend worden terwijl de rest nog binnenkomt.
//  TEXWERK.wacht(namen)  klaar zodra die texturen er zijn        TEXWERK.start()  aanroepen direct na maakTexturen()
//  WERKER(f, ...gegevens) = K.werker: voert de losse functie f uit in een werker en geeft een Promise van het resultaat.
//  WERKER.uit('groen_atlas.js', 'NAAM', ...gegevens) = K.werker.uit: laadt een bestand in de werker en roept daar self.NAAM(...gegevens) aan. Handig als er meer functies bij horen;
//    zet het bestand ook als gewoon script in de pagina, dan werkt het zonder werkers eveneens.
//    f mag niets van buiten gebruiken (alleen haar eigen argumenten); document.createElement('canvas') en OffscreenCanvas werken wel. Getypeerde arrays gaan zonder kopie heen en weer.
'use strict';
const TEXWERK = (() => {
  const GROND = ['asfalt', 'klinker', 'betonsteen', 'tegel', 'beton', 'grind', 'gras', 'aarde', 'akker', 'schors', 'zand', 'kunststof'], telefoon = matchMedia('(pointer:coarse)').matches, slaap = ms => new Promise(r => setTimeout(r, ms));
  const NAMEN = ['hout', 'steen', 'gras', ...GROND.filter(n => n !== 'gras'), 'golf', 'plat', 'damwand', 'pan', 'zink', 'heg', 'ballast', 'steen_wild', 'steen_oud', 'stuc', 'rabat', 'pan_vlak', 'leien', 'vlonder', 'tegel_half', 'grasklinker'], klaar = new Map(), los = new Map();
  let ruw = []; // binnengekomen voor maakTexturen()
  if (self.Worker && self.OffscreenCanvas) try {
    for (const n of NAMEN) klaar.set(n, new Promise(r => los.set(n, r)));
    const rij = NAMEN.slice(), vraag = w => { const naam = rij.shift(); if (naam) w.postMessage({ namen: [naam], telefoon }); else w.terminate(); }, stop = e => { console.warn('textuurwerker', e.message); for (const r of los.values()) r(); }; // lukt het niet, dan tekent de hoofdlus ze zelf
    for (let i = Math.min(telefoon ? 2 : 6, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)); i--;) { const w = new Worker('bediening_werker.js'); w.onerror = stop; w.onmessage = ({ data: q }) => { if (!q.fout) neem(q); los.get(q.naam)?.(); vraag(w); }; vraag(w); }
  } catch (e) { console.warn('textuurwerker', e); for (const r of los.values()) r(); }
  function neem(q) { // pixels van de werker; de textuur zelf ontstaat pas bij eerste gebruik
    if (ruw) { ruw.push(q); return; } const { naam, w, h, kleur, relief, extra } = q;
    for (const [x, buf, srgb] of [[naam, kleur, true], [naam + 'N', relief, false]]) {
      const oud = Object.getOwnPropertyDescriptor(TEX, x); if (!oud || !oud.get) continue; // al getekend, of bestaat niet meer
      const vast = v => Object.defineProperty(TEX, x, { value: v, writable: true, configurable: true, enumerable: true });
      Object.defineProperty(TEX, x, { configurable: true, enumerable: true, set: vast, get() {
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(new Uint8ClampedArray(buf), w, h), 0, 0);
        const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = extra; vast(t); return t;
      } });
    }
  }
  return { GROND, telefoon, start() { const l = ruw || []; ruw = null; l.forEach(neem); }, wacht: namen => Promise.race([Promise.all((namen || NAMEN).map(n => klaar.get(n))), slaap(12000)]) };
})();
self.WERKER = (() => {
  const vrij = []; let n = 0; const wacht = [], MAX = TEXWERK.telefoon ? 1 : 3;
  const bron = `self.document={createElement:()=>new OffscreenCanvas(1,1)};const buf=(o,l)=>{if(!o||typeof o!=='object')return l;if(o instanceof ArrayBuffer)l.add(o);else if(ArrayBuffer.isView(o))l.add(o.buffer);else if(o instanceof ImageBitmap)l.add(o);else for(const v of Object.values(o))buf(v,l);return l};
    onmessage=async e=>{try{const r=await (0,eval)('('+e.data[0]+')')(...e.data[1]);postMessage({r},[...buf(r,new Set())])}catch(f){postMessage({f:String(f&&f.stack||f)})}}`;
  let url = null;
  // Geef ook na een geweigerde of uitgevallen werker de beurt door.
  // Anders kon bij één beschikbare werker de hele start op een telefoon vastlopen.
  function verdeel() {
    while (wacht.length && (vrij.length || n < MAX)) {
      const taak = wacht.shift();
      let w = vrij.pop();
      if (!w) {
        try {
          url = url || URL.createObjectURL(new Blob([bron], { type: 'text/javascript' }));
          w = new Worker(url);
          n++;
        } catch (e) { taak.nee(e); continue; }
      }
      const klaar = (fout, resultaat, defect = false) => {
        if (!w) return;
        w.onmessage = w.onerror = w.onmessageerror = null;
        if (defect) { w.terminate(); n--; } else vrij.push(w);
        w = null;
        if (fout) taak.nee(fout); else taak.ja(resultaat);
        verdeel();
      };
      w.onmessage = ({ data }) => klaar(data.f ? new Error(data.f) : null, data.r);
      w.onerror = e => { e.preventDefault(); klaar(new Error(e.message || 'werker gestopt'), null, true); };
      w.onmessageerror = () => klaar(new Error('antwoord werker onleesbaar'), null, true);
      try { w.postMessage(taak.data); }
      catch (e) { klaar(e, null, true); }
    }
  }
  const voer = (f, ...a) => new Promise((ja, nee) => {
    if (!self.Worker || !self.OffscreenCanvas) { ja(f(...a)); return; }
    wacht.push({ data:[String(f), a], ja, nee });
    verdeel();
  });
  // Alle grote voorbereidingen zijn voorbij. Houd de tijdelijke canvassen
  // en modellen niet tijdens het spelen in de werkers vast.
  voer.rust = () => {
    for (const w of vrij.splice(0)) { w.terminate(); n--; }
    if (url && n === 0) { URL.revokeObjectURL(url); url = null; }
  };
  voer.uit = (bestand, naam, ...a) => self.Worker && self.OffscreenCanvas ? voer('(url,naam,a)=>{if(!self[naam])importScripts(url);return self[naam](...a)}', new URL(bestand, document.baseURI).href, naam, a) : Promise.resolve().then(() => self[naam](...a));
  return voer;
})();
