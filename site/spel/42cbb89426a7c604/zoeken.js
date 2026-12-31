// De bouwlaag houdt zijn oorspronkelijke nummering voor geometrie en voor bestaande spelregels.
// De zoeklijst, adreskaartjes, straatbalk en plattegrond delen de publieke adresaanvulling.
function maakAdresboek(geb, aanvulling) {
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.’']/g, '').trim();
  const compact = s => norm(s).replace(/[\s-]/g, '');
  const lijst = [], straten = new Map(), perPand = new Map(), perAdres = new Map(), nummers = new Map(), front = new Map();
  const sorteer = new Intl.Collator('nl', { numeric: true, sensitivity: 'base' });
  for (let i = 0; i < geb.length; i++) {
    const r = geb[i], ad = aanvulling.ad[i] || r[6];
    if (!ad.length) { if (r[6].length) perPand.set(r, ad); continue; }
    perPand.set(r, ad);
    if (aanvulling.voor[i]) front.set(r, aanvulling.voor[i]);
    for (const [s, n] of ad) {
      const adres = s + ' ' + n, bedrijf = aanvulling.namen[adres] || '';
      const nummer = compact(n), basis = String(parseInt(n, 10));
      const a = { r, s, n, adres, bedrijf, nummer, basis, t: norm(s + ' ' + bedrijf + ' ' + (aanvulling.tref[adres] || '')) };
      lijst.push(a);
      perAdres.set(compact(adres), a);
    }
  }
  lijst.sort((a, b) => sorteer.compare(a.adres, b.adres));
  for (const a of lijst) {
    const straat = norm(a.s);
    if (!straten.has(straat)) straten.set(straat, []);
    straten.get(straat).push(a);
    const k = compact(a.s) + a.basis;
    if (!nummers.has(k)) nummers.set(k, a);
  }
  // Het oude nummer blijft bruikbaar voor testcamera's zonder letter, bv. Zwartebessestraat 40.
  function zoekAdres(s, n) {
    const k = compact(s) + compact(n);
    return (perAdres.get(k) || nummers.get(k))?.r || null;
  }
  function vind(tekst) {
    const q = norm(tekst), begin = q.search(/\d/), nr = begin < 0 ? '' : compact(q.slice(begin));
    const woorden = (begin < 0 ? q : q.slice(0, begin)).split(/\s+/).filter(Boolean);
    const straat = nr && woorden.length && woorden.join(' ');
    const l = straat && straten.has(straat) ? straten.get(straat) : lijst.filter(a => woorden.every(w => a.t.includes(w)));
    if (!nr) {
      // Bij een bedrijfsnaam staan de letterlijke namen boven de trefwoorden.
      // Een straat of een leeg veld behoudt de numerieke huisnummervolgorde.
      if (q.length >= 3 && l.length > 1 && l.some(a => a.bedrijf && norm(a.bedrijf).includes(q))) {
        const rang = a => norm(a.bedrijf) === q ? 0 : norm(a.bedrijf).startsWith(q) ? 1 : norm(a.bedrijf).includes(q) ? 2 : 3;
        l.sort((a,b) => rang(a)-rang(b) || (rang(a) < 3 ? sorteer.compare(a.bedrijf,b.bedrijf) : 0));
      }
      return { woorden, nr, hits: l };
    }
    const exact = l.filter(a => a.nummer === nr), letters = l.filter(a => a.basis === nr && a.nummer !== nr);
    const hits = exact.length || letters.length ? exact.concat(letters) : l.filter(a => a.nummer.startsWith(nr));
    // Een cijfer in de winkelnaam kan ook deel van een zoekterm zijn.
    if (!hits.length && woorden.length) return { woorden, nr, hits: l.filter(a => a.bedrijf && (' '+a.t+' ').includes(' '+q+' ')) };
    return { woorden, nr, hits };
  }
  const adressen = r => perPand.get(r) || r[6];
  return { lijst, zoekAdres, vind, adressen, voor: (r, adres) => aanvulling.ingang?.[adres] || front.get(r), norm };
}
