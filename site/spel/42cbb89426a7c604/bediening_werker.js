// Werker voor app.js: tekent de zware materiaaltexturen (texturen.js) naast de hoofdlus, zodat laden sneller gaat en lopen niet hapert.
// Bericht erin: { namen: ['steen', ...], telefoon: bool }. Bericht eruit per naam: { naam, w, h, kleur, relief, extra } (pixels als ArrayBuffer) of { naam, fout }.
'use strict';
let ruw = false, klaar = false; // ruw = aanwijzer van een telefoon (texturen.js kiest daarop de maat)
self.matchMedia = () => ({ matches: ruw });
self.document = { createElement: () => new OffscreenCanvas(1, 1), fonts: { load: async () => [] } };
class Beeld { constructor(b, w, h) { this.image = w ? { data: b, width: w, height: h } : b; this.userData = {}; } }
self.THREE = { CanvasTexture: Beeld, DataTexture: Beeld, Texture: Beeld, RepeatWrapping: 1000, ClampToEdgeWrapping: 1001, SRGBColorSpace: 'srgb', LinearFilter: 1006, NearestFilter: 1003, LinearMipmapLinearFilter: 1008 };
importScripts('texturen.js');
const pixels = t => { const b = t.image; return b.data ? { w: b.width, h: b.height, d: b.data.buffer.slice(0) } : { w: b.width, h: b.height, d: b.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, b.width, b.height).data.buffer }; };
self.onmessage = ({ data: { namen, telefoon } }) => {
  try { if (!klaar) { ruw = telefoon; maakTexturen(); klaar = true; } } catch (e) { for (const naam of namen) postMessage({ naam, fout: String(e) }); return; }
  for (const naam of namen) {
    try { const a = pixels(TEX[naam]), b = pixels(TEX[naam + 'N']); postMessage({ naam, w: a.w, h: a.h, kleur: a.d, relief: b.d, extra: TEX[naam].userData }, [a.d, b.d]); for (const x of [naam, naam + 'N']) TEX[x].image = null; }
    catch (e) { postMessage({ naam, fout: String(e) }); }
  }
};
