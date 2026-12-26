// Erfinden aus Bausteinen (Stufe 1, ohne Sprachmodell): Bewohner setzen aus einem Baukasten (Stoffe, Handgriffe, Orte, Anlässe)
// eigene Tätigkeiten zusammen (Hobby, Rezept, Brauch, Spiel, Handwerk), probieren sie aus, merken, ob sie guttun, verbessern sie
// und bringen sie anderen bei. Beschreibung: docs/ERFINDEN.md; die verbindliche Form prüft pruefeErfindung (erfindung-form.js).
//
// Schalter state.settings.erfinden: nur 'an' schaltet ein. Ohne Angabe ändert dieses Modul nichts am Zustand (kein Feld, kein
// Ereignis, kein Zufall). Zufall nur über withX (eigener Strom), nie aus dem Hauptstrom state.rng.
// Zustand (nur bei 'an'): state.erfindungen[] und je Bewohner n.erfinden = { lust, antrieb, zuletzt, frei, lehre: {}, kann: {} }.
//
// Ausüben: Eine Erfindung wird als zusätzliche Tätigkeit der Hobby-Logik eingetragen (hobbies.js: zusatzTaetigkeit), sodass
// activity(id) sie findet. Gewählt wird sie in decide (actions.js) statt eines bekannten Hobbys, ausgeübt in doHobby über
// uebeErfindung. Können und Zuneigung liegen bewusst NICHT in n.hobbies (viele Teile lesen dort feste Hobby-Kennungen), sondern
// in n.erfinden.kann.
import { pruefeErfindung, ERF_WIRKUNG, ERF_SUMME_MAX } from './erfindung-form.js';
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { addEpisode } from './memory.js';
import { isKind } from './leben.js';
import { dist } from './world.js';
import { peekRelation, adjust } from './relations.js';
import { ACTIVITIES, activity, levelOf, tryScore, zusatzTaetigkeit, setzeZusatzBauer } from './hobbies.js';
import { BERUFE } from './beruf-katalog.js';

export const erfindenAn = (state) => state.settings?.erfinden === 'an';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Tempo: höchstens WOCHE_MAX neue Erfindungen in sieben Tagen im ganzen Dorf, je Bewohner höchstens eine in PERSON_PAUSE Tagen.
export const ERF_TEMPO = { wocheMax: 4, personPause: 6, lustSchwelle: 1, lustChance: 0.45, lustRest: 0.8 };
// Feste Deckel: höchstens erfindungen Einträge in state.erfindungen (gekannte bleiben, sonst geht die älteste unbekannte), höchstens kannJe Übungsstände je Bewohner
export const ERF_DECKEL = { erfindungen: 80, kannJe: 12 };
const SESSION_GAP = 60, LEHRE_PAUSE = 2 * DAY, VERBESSER_PAUSE = 2 * DAY, FADE_AB = 12 * DAY, UNGEUEBT_VERGESSEN = 20 * DAY;
const NEED_LABEL = { fun: 'Spaß', social: 'Geselligkeit', energy: 'Erholung', hunger: 'Sättigung' };

// ---------- Baukasten ----------
// Jeder Baustein trägt kleine Beiträge zur Wirkung (je Stunde) und passt zu Hobbys (h) und Berufen (b), die Bewohner schon kennen.
// Stoffe: stamm für zusammengesetzte Namen, akk (Akkusativ), aus (nach „aus“/„mit“).
const S = (id, stamm, akk, aus, w, { h = [], b = [], essbar = false } = {}) => ({ id, typ: 'stoff', stamm, akk, aus, w, h, b, essbar });
const STOFFE = [
  S('holz', 'Holz', 'Holz', 'Holz', { fun: 3 }, { h: ['zeichnen'] }),
  S('weiden', 'Weiden', 'Weidenruten', 'Weidenruten', { fun: 2 }, { h: ['gaertnern'], b: ['garten'] }),
  S('ton', 'Ton', 'Ton', 'Ton', { fun: 4, energy: -1 }, { h: ['zeichnen'] }),
  S('wolle', 'Woll', 'Wolle', 'Wolle', { fun: 3, energy: 1 }, { h: ['lesen'] }),
  S('kraeuter', 'Kräuter', 'Kräuter', 'Kräutern', { fun: 2, energy: 1 }, { h: ['gaertnern'], b: ['garten'], essbar: true }),
  S('steine', 'Stein', 'Steine', 'Steinen', { fun: 2 }, { h: ['angeln', 'spazieren'] }),
  S('teichwasser', 'Wasser', 'Teichwasser', 'Teichwasser', { fun: 3, energy: 1 }, { h: ['angeln'] }),
  S('mehl', 'Mehl', 'Mehl', 'Mehl', { hunger: 2 }, { h: ['backen'], b: ['baeckerei'], essbar: true }),
  S('beeren', 'Beeren', 'Beeren', 'Beeren', { fun: 2, hunger: 2 }, { h: ['spazieren', 'backen'], essbar: true }),
  S('zapfen', 'Zapfen', 'Tannenzapfen', 'Tannenzapfen', { fun: 3 }, { h: ['spazieren'] }),
  S('blaetter', 'Blätter', 'Blätter', 'Blättern', { fun: 2 }, { h: ['gaertnern', 'spazieren'], b: ['garten'] }),
  S('papier', 'Papier', 'Papier', 'Papier', { fun: 3 }, { h: ['lesen', 'zeichnen'], b: ['buero'] }),
  S('nuesse', 'Nuss', 'Nüsse', 'Nüssen', { fun: 1, hunger: 2 }, { h: ['backen'], essbar: true }),
  S('honig', 'Honig', 'Honig', 'Honig', { fun: 2, hunger: 3 }, { h: ['backen'], b: ['baeckerei'], essbar: true }),
  S('wachs', 'Wachs', 'Wachs', 'Wachs', { fun: 3 }, { h: ['lesen'] }),
  S('federn', 'Feder', 'Federn', 'Federn', { fun: 3 }, { h: ['zeichnen', 'spazieren'] }),
  S('pilze', 'Pilz', 'Pilze', 'Pilzen', { fun: 1, hunger: 3 }, { h: ['spazieren'], essbar: true }),
  S('aepfel', 'Apfel', 'Äpfel', 'Äpfeln', { fun: 2, hunger: 3 }, { h: ['gaertnern', 'backen'], b: ['garten'], essbar: true }),
  S('kastanien', 'Kastanien', 'Kastanien', 'Kastanien', { fun: 3, hunger: 1 }, { h: ['spazieren'], essbar: true }),
];
// Handgriffe für Handwerk, Hobby und Spiel: mit = { stoff: [verb, ware?, eigener Name?] }; nomen ergibt mit dem Stamm den Namen.
const G = (id, nomen, art, orte, w, mit, { h = [], b = [], solo = art !== 'spiel', preis = 5 } = {}) => ({ id, typ: 'griff', nomen, art, orte, w, mit, h, b, solo, preis });
const GRIFFE = [
  G('schnitzen', 'schnitzen', 'handwerk', ['relax', 'sleep'], { fun: 12, energy: -1 }, {
    holz: ['schnitzt Figuren aus Holz', 'Holzfigur'], nuesse: ['schnitzt kleine Boote aus Nussschalen', 'Nussboot'],
    kastanien: ['schnitzt Männchen aus Kastanien', 'Kastanienmännchen'], wachs: ['schnitzt Figuren aus Wachs', 'Wachsfigur'] }, { h: ['zeichnen'] }),
  G('flechten', 'flechten', 'handwerk', ['relax', 'sleep', 'social'], { fun: 11, energy: -1 }, {
    weiden: ['flicht Körbe aus Weidenruten', 'Korb'], wolle: ['flicht Bänder aus Wolle', 'Wollband'], blaetter: ['flicht Kränze aus Blättern', 'Blätterkranz'],
    kraeuter: ['flicht Kränze aus Kräutern', 'Kräuterkranz'], federn: ['flicht Schmuck aus Federn', 'Federschmuck'] }, { b: ['garten'] }),
  G('formen', 'formen', 'handwerk', ['sleep', 'relax'], { fun: 12, energy: -2 }, {
    ton: ['formt Schalen aus Ton', 'Tonschale'], wachs: ['formt Kerzen aus Wachs', 'Kerze'], mehl: ['formt Figuren aus Salzteig', 'Teigfigur', 'Teigfiguren'] }, { h: ['backen'] }),
  G('binden', 'binden', 'handwerk', ['relax', 'sleep'], { fun: 10 }, {
    kraeuter: ['bindet Kräuter zu Sträußen', 'Kräuterstrauß'], blaetter: ['bindet Blätter zu Sträußen', 'Blätterstrauß'],
    weiden: ['bindet Weidenruten zu Besen', 'Besen', 'Besenbinden'], federn: ['bindet Federn zu Fächern', 'Federfächer'] }, { h: ['gaertnern'], b: ['garten'] }),
  G('faedeln', 'fädeln', 'handwerk', ['sleep', 'social'], { fun: 10, social: 1 }, {
    beeren: ['fädelt Beeren zu Ketten', 'Beerenkette'], kastanien: ['fädelt Kastanien zu Ketten', 'Kastanienkette'],
    nuesse: ['fädelt Nüsse zu Ketten', 'Nusskette'], federn: ['fädelt Federn zu Girlanden', 'Federgirlande'] }),
  G('falten', 'falten', 'hobby', ['sleep', 'relax'], { fun: 11 }, {
    papier: ['faltet Vögel aus Papier', 'Papiervogel'], blaetter: ['faltet Boote aus Blättern', null, 'Blätterboote'] }, { h: ['lesen'], b: ['buero'] }),
  G('malen', 'malen', 'hobby', ['relax', 'sleep'], { fun: 13 }, {
    beeren: ['malt Bilder mit Beerensaft'], teichwasser: ['malt mit Teichwasser auf Steine'], blaetter: ['malt Muster auf Blätter'],
    steine: ['bemalt Steine mit Farben', 'bemalter Stein'], holz: ['bemalt Bretter aus Holz', 'Holzbild'], papier: ['malt Bilder auf Papier', 'Bild'] }, { h: ['zeichnen'] }),
  G('sammeln', 'sammeln', 'hobby', ['relax'], { fun: 10, energy: -2 }, {
    kraeuter: ['sammelt Kräuter am Wegrand'], pilze: ['sammelt Pilze unter den Bäumen'], beeren: ['sammelt Beeren am Wegrand'], federn: ['sammelt bunte Federn'],
    steine: ['sammelt schöne Steine'], kastanien: ['sammelt Kastanien'], zapfen: ['sammelt Tannenzapfen'], blaetter: ['sammelt bunte Blätter'] }, { h: ['spazieren', 'gaertnern'] }),
  G('pressen', 'pressen', 'hobby', ['sleep', 'relax'], { fun: 9, hunger: 1 }, {
    blaetter: ['presst Blätter zwischen Büchern'], kraeuter: ['presst Kräuter zwischen Brettern'],
    aepfel: ['presst Saft aus Äpfeln', 'Apfelsaft'], beeren: ['presst Saft aus Beeren', 'Beerensaft'] }, { h: ['gaertnern', 'lesen'] }),
  G('bauen', 'bauen', 'hobby', ['relax', 'sleep'], { fun: 13, energy: -3 }, {
    holz: ['baut Flöße aus Holz', 'Floß', 'Floßbauen'], steine: ['baut Mäuerchen aus Steinen', null, 'Mäuerchenbauen'],
    weiden: ['baut Hütten aus Weidenruten', null, 'Hüttenbauen'], ton: ['baut Häuschen aus Ton', 'Tonhäuschen', 'Häuschenbauen'],
    zapfen: ['baut Burgen aus Tannenzapfen', null, 'Zapfenburgen'] }, { b: ['garten'] }),
  G('trommeln', 'trommeln', 'hobby', ['relax', 'social', 'sleep'], { fun: 13, social: 3 }, {
    holz: ['trommelt auf Holzstücken'], steine: ['klopft Rhythmen mit Steinen', null, 'Steinklopfen'], ton: ['trommelt auf Tontöpfen'],
    nuesse: ['rasselt mit Nussschalen', null, 'Nussrasseln'] }, { h: ['musizieren'] }),
  G('stapeln', 'stapeln', 'spiel', ['relax', 'social'], { fun: 12, social: 3 }, {
    steine: ['stapelt Steine zu Türmen'], holz: ['stapelt Holzklötze zu Türmen'], zapfen: ['stapelt Tannenzapfen zu Türmchen'],
    nuesse: ['stapelt Nüsse zu Türmchen'], kastanien: ['stapelt Kastanien zu Türmchen'] }, { h: ['schach'] }),
  G('werfen', 'werfen', 'spiel', ['relax', 'social'], { fun: 13, social: 4, energy: -2 }, {
    steine: ['wirft Steine übers Wasser'], zapfen: ['wirft Tannenzapfen in einen Korb'], nuesse: ['wirft Nüsse in ein Loch'],
    kastanien: ['wirft Kastanien auf Ziele'], aepfel: ['wirft Äpfel in einen Eimer'] }, { h: ['angeln'] }),
  G('rollen', 'rollen', 'spiel', ['relax', 'social'], { fun: 12, social: 4, energy: -1 }, {
    kastanien: ['rollt Kastanien um die Wette'], aepfel: ['rollt Äpfel einen Hang hinab'], nuesse: ['rollt Nüsse durch eine Rinne'],
    steine: ['rollt Steine auf ein Ziel'] }, { h: ['schach'] }),
  G('verstecken', 'verstecken', 'spiel', ['relax', 'social'], { fun: 13, social: 5, energy: -1 }, {
    nuesse: ['versteckt Nüsse zum Suchen'], steine: ['versteckt bemalte Steine zum Suchen'], zapfen: ['versteckt Tannenzapfen zum Suchen'],
    federn: ['versteckt Federn zum Suchen'] }, { h: ['schach', 'spazieren'] }),
];
// Kochgriffe für Rezepte: haupt (Hauptzutat), zu (mögliche zweite Zutat), Name und Verb aus Zutaten
const K = (id, ort, w, haupt, zu, name, verb, { mehl = false, h = ['backen'], b = ['baeckerei'] } = {}) => ({ id, typ: 'griff', art: 'rezept', orte: [ort], w, haupt, zu, name, verb, mehl, h, b, solo: true, preis: 5 });
const KOCHGRIFFE = [
  K('backen-brot', 'eat', { fun: 8, hunger: 6, energy: -2 }, ['beeren', 'nuesse', 'kraeuter', 'honig', 'aepfel', 'kastanien', 'pilze'], ['beeren', 'nuesse', 'kraeuter', 'honig', 'aepfel'],
    (a) => `${a.stamm}brot`, (a, z) => `backt Brot mit ${a.aus}${z ? ` und ${z.aus}` : ''}`, { mehl: true }),
  K('backen-kuchen', 'eat', { fun: 10, hunger: 5, energy: -2 }, ['beeren', 'nuesse', 'honig', 'aepfel', 'kastanien'], ['beeren', 'nuesse', 'honig', 'aepfel'],
    (a) => `${a.stamm}kuchen`, (a, z) => `backt Kuchen mit ${a.aus}${z ? ` und ${z.aus}` : ''}`, { mehl: true }),
  K('kochen-suppe', 'sleep', { fun: 7, hunger: 7 }, ['pilze', 'kraeuter', 'kastanien', 'aepfel'], ['pilze', 'kraeuter', 'kastanien', 'nuesse'],
    (a) => `${a.stamm}suppe`, (a, z) => `kocht Suppe aus ${a.aus}${z ? ` und ${z.aus}` : ''}`, { h: ['backen', 'gaertnern'], b: ['baeckerei', 'garten'] }),
  K('bruehen-tee', 'sleep', { fun: 6, energy: 3, hunger: 2 }, ['kraeuter', 'beeren', 'aepfel'], ['honig', 'kraeuter', 'beeren'],
    (a) => `${a.stamm}tee`, (a, z) => `brüht Tee aus ${a.aus}${z ? ` und ${z.aus}` : ''}`, { h: ['gaertnern', 'lesen'], b: ['garten'] }),
  K('stampfen-mus', 'sleep', { fun: 7, hunger: 5 }, ['aepfel', 'beeren', 'kastanien', 'nuesse'], ['honig', 'beeren', 'aepfel'],
    (a) => `${a.stamm}mus`, (a, z) => `stampft Mus aus ${a.aus}${z ? ` und ${z.aus}` : ''}`),
  K('roesten', 'relax', { fun: 9, hunger: 5, energy: -1 }, ['nuesse', 'kastanien', 'pilze', 'aepfel'], [],
    (a) => `Röst${a.akk.toLowerCase()}`, (a) => `röstet ${a.akk} über dem Feuer`, { h: ['spazieren', 'backen'], b: [] }),
  K('einkochen', 'sleep', { fun: 8, hunger: 4 }, ['beeren', 'aepfel'], ['honig', 'kraeuter', 'beeren', 'aepfel'],
    (a) => `${a.stamm}marmelade`, (a, z) => `kocht Marmelade aus ${a.aus}${z ? ` und ${z.aus}` : ''}`),
];
// Anlässe für Bräuche: stamm für den Namen, bei für das Verb, g = passende Brauchgriffe
const A = (id, stamm, bei, g, w) => ({ id, typ: 'anlass', stamm, bei, g, w, h: [], b: [] });
const ANLAESSE = [
  A('abend', 'Abend', 'am Abend', ['singen', 'lichter', 'geschichten', 'gruss'], { fun: 2, energy: 1 }),
  A('morgen', 'Morgen', 'am Morgen', ['singen', 'gruss', 'tanz'], { energy: 2 }),
  A('mond', 'Mond', 'bei Vollmond', ['tanz', 'lichter', 'geschichten', 'singen'], { fun: 4 }),
  A('ernte', 'Ernte', 'zur Ernte', ['tanz', 'singen', 'schmuck', 'mahl'], { fun: 3, social: 1 }),
  A('regen', 'Regen', 'bei Regen', ['tanz', 'geschichten', 'singen'], { fun: 4 }),
  A('fruehling', 'Frühlings', 'im Frühling', ['tanz', 'schmuck', 'singen', 'gruss'], { fun: 3, energy: 1 }),
  A('winter', 'Winter', 'im Winter', ['lichter', 'geschichten', 'mahl', 'singen'], { fun: 2, social: 2 }),
  A('sonne', 'Sonnen', 'bei Sonnenuntergang', ['gruss', 'tanz', 'singen'], { fun: 3 }),
  A('willkommen', 'Willkommens', 'für Neue im Dorf', ['mahl', 'schmuck', 'singen'], { social: 3 }),
  A('abschied', 'Abschieds', 'zum Abschied', ['lichter', 'singen', 'mahl'], { social: 3 }),
  A('feierabend', 'Feierabend', 'nach der Arbeit', ['singen', 'geschichten', 'tanz', 'mahl'], { energy: 1, fun: 2 }),
  A('markt', 'Markt', 'am Markttag', ['tanz', 'singen', 'schmuck'], { social: 2, fun: 1 }),
];
// Brauchgriffe: Name aus dem Anlass, Verb mit dem Anlass; schmuck kann einen Stoff dazunehmen (dritter Baustein)
const B = (id, orte, w, name, verb, { stoffe = [], h = [], b = [] } = {}) => ({ id, typ: 'griff', art: 'brauch', orte, w, name, verb, stoffe, h, b, solo: false });
const BRAUCHGRIFFE = [
  B('singen', ['social', 'relax'], { fun: 9, social: 7 }, (a) => `${a.stamm}singen`, (a) => `singt Lieder ${a.bei}`, { h: ['musizieren'] }),
  B('tanz', ['social', 'relax'], { fun: 12, social: 6, energy: -4 }, (a) => `${a.stamm}tanz`, (a) => `tanzt ${a.bei}`, { h: ['musizieren'] }),
  B('lichter', ['social', 'relax'], { fun: 10, social: 5 }, (a) => (a.id === 'abend' ? 'Lichterabend' : `${a.stamm}lichter`), (a, s) => `zündet ${a.bei} ${s ? 'Kerzen' : 'Lichter'} an`, { stoffe: ['wachs'] }),
  B('geschichten', ['social', 'sleep'], { fun: 10, social: 7 }, (a) => `${a.stamm}geschichten`, (a) => `erzählt Geschichten ${a.bei}`, { h: ['lesen'] }),
  B('schmuck', ['social'], { fun: 9, social: 5, energy: -1 }, (a) => `${a.stamm}schmuck`, (a, s) => `schmückt das Dorf ${a.bei}${s ? ` mit ${s.aus}` : ''}`,
    { stoffe: ['blaetter', 'federn', 'zapfen', 'kastanien', 'beeren'], h: ['gaertnern'], b: ['garten'] }),
  B('gruss', ['social', 'relax'], { fun: 6, social: 8 }, (a) => `${a.stamm}gruß`, (a) => `grüßt alle ${a.bei} mit einem Lied`, { h: ['musizieren'] }),
  B('mahl', ['eat', 'social'], { fun: 6, social: 8, hunger: 6 }, (a) => `${a.stamm}mahl`, (a) => `teilt ein Mahl ${a.bei}`, { h: ['backen'], b: ['baeckerei'] }),
];
const O = (id, w, zusatz) => ({ id, typ: 'ort', w, zusatz, h: [], b: [] });
// Orte (aus ERF_ORTE) mit Namenszusatz; der Park hat einen Teich
const ORTE = [
  O('relax', { fun: 3, energy: 1 }, ['im Park', 'am Teich']), O('social', { social: 5 }, ['am Marktplatz']),
  O('sleep', { energy: 2 }, ['zu Hause']), O('eat', { hunger: 2, social: 1 }, ['in der Bäckerei']),
];
export const BAUSTEINE = { stoffe: STOFFE, griffe: [...GRIFFE, ...KOCHGRIFFE, ...BRAUCHGRIFFE], orte: ORTE, anlaesse: ANLAESSE };
const BY_ID = new Map([...STOFFE, ...BAUSTEINE.griffe, ...ANLAESSE].map((x) => [x.id, x]));
const ORT = Object.fromEntries(ORTE.map((o) => [o.id, o]));

// ---------- Kombinationen ----------
const summe = (...ws) => { const r = { fun: 0, social: 0, energy: 0, hunger: 0 }; for (const w of ws) for (const k in w) r[k] += w[k]; return r; };
let ALLE = null;
// Alle sinnvollen Kombinationen als rohe Erfindungen (ohne grund) mit ihren Teilen; einmal berechnet, rein und ohne Zufall.
export function kombinationen() {
  if (ALLE) return ALLE;
  const out = [], add = (k) => { if (k.name.length <= 30 && k.verb.length <= 50) out.push(k); };
  for (const g of GRIFFE) for (const [sid, [verb, ware, eigen]] of Object.entries(g.mit)) {
    const s = BY_ID.get(sid), base = eigen ?? `${s.stamm}${g.nomen}`;
    g.orte.forEach((ort, i) => {
      const mk = (name, v) => ({ art: g.art, name, verb: v, ort, solo: g.solo, wirkung: summe(g.w, s.w, ORT[ort].w), ware: ware && g.art === 'handwerk' ? { name: ware, preis: g.preis } : null, teile: [sid, g.id, ort] });
      if (i === 0) add(mk(base[0].toUpperCase() + base.slice(1), verb));
      for (const z of ORT[ort].zusatz) if (i > 0 || z === 'am Teich') add(mk(`${base[0].toUpperCase() + base.slice(1)} ${z}`, `${verb} ${z}`));
    });
  }
  for (const g of KOCHGRIFFE) for (const hid of g.haupt) {
    const a = BY_ID.get(hid);
    for (const zid of [null, ...g.zu.filter((x) => x !== hid)]) {
      const z = zid ? BY_ID.get(zid) : null, name = z ? `${z.stamm}-${g.name(a)}` : g.name(a);
      add({ art: 'rezept', name, verb: g.verb(a, z), ort: g.orte[0], solo: true, wirkung: summe(g.w, a.w, z?.w ?? {}, ORT[g.orte[0]].w), ware: name.length <= 20 ? { name, preis: g.preis } : null,
        teile: [...(g.mehl && !zid ? ['mehl'] : []), hid, ...(zid ? [zid] : []), g.id] });
    }
  }
  for (const g of BRAUCHGRIFFE) for (const a of ANLAESSE) {
    if (!a.g.includes(g.id)) continue;
    for (const sid of [null, ...g.stoffe]) {
      const s = sid ? BY_ID.get(sid) : null;
      g.orte.forEach((ort, i) => add({ art: 'brauch', name: i === 0 ? g.name(a) : `${g.name(a)} ${ORT[ort].zusatz[0]}`, verb: g.verb(a, s), ort, solo: false,
        wirkung: summe(g.w, a.w, s?.w ?? {}, ORT[ort].w), ware: null, teile: [a.id, g.id, ...(sid ? [sid] : [])] }));
    }
  }
  return (ALLE = out);
}

// Kern einer Kombination: Handgriff und Hauptstoff oder Anlass. Gibt es den Kern im Dorf schon, ist es nichts Neues.
// Mehl zählt nur als Hauptstoff, wenn kein anderer da ist (Teigfigur = formen:mehl; Brot mit Beeren = backen-brot:beeren). Ohne Kern: null.
export const kernVon = (teile = []) => { const g = teile.find((id) => BY_ID.get(id)?.typ === 'griff'), x = teile.find((id) => id !== 'mehl' && ['stoff', 'anlass'].includes(BY_ID.get(id)?.typ)) ?? (teile.includes('mehl') ? 'mehl' : null); return g && x ? `${g}:${x}` : null; };

// ---------- Neigungen ----------
const has = (n, t) => (`${n.trait ?? ''}`.includes(t) ? 1 : 0);
const lean = (n, k, lo, span) => clamp(((n.w?.[k] ?? 1) - lo) / span, 0, 1);
// Wie sehr eine Art von Erfindung zum Bewohner passt (0..1) und mit welchem Wort sich das sagen lässt
function neigung(n) {
  const calm = 1 - lean(n, 'social', 0.35, 1.35), soc = lean(n, 'social', 0.35, 1.35);
  return {
    hobby: [clamp(0.2 + 0.3 * lean(n, 'relax', 0.7, 1) + 0.3 * calm + 0.2 * (has(n, 'grantig') || has(n, 'Einzelgänger')), 0, 1), 'macht gern etwas für sich'],
    handwerk: [clamp(0.2 + 0.45 * lean(n, 'work', 0.6, 1) + 0.25 * has(n, 'fleißig') + 0.1 * calm, 0, 1), 'arbeitet gern mit den Händen'],
    rezept: [clamp(0.15 + 0.5 * lean(n, 'eat', 1, 0.7) + 0.3 * has(n, 'verfressen') + 0.1 * has(n, 'gutmütig'), 0, 1), 'isst gern'],
    spiel: [clamp(0.15 + 0.4 * has(n, 'verspielt') + 0.25 * soc + 0.15 * (n.curious ? 1 : 0), 0, 1), 'spielt gern'],
    brauch: [clamp(0.15 + 0.45 * soc + 0.25 * has(n, 'gesellig') + 0.1 * has(n, 'gutmütig'), 0, 1), 'ist gern unter Leuten'],
  };
}
const magHobby = (n, id) => n.hobby === id || (n.hobbies?.[id]?.liking ?? 0) >= 30;
// Wie gut eine Erfindung zu einem Bewohner passt (0..1): Art, Hobbys, Beruf
export function erfFit(n, erf) {
  const teile = (erf.teile ?? []).map((id) => BY_ID.get(id)).filter(Boolean);
  const hob = teile.some((t) => t.h.some((h) => magHobby(n, h))) ? 0.15 : 0, ber = teile.some((t) => t.b.includes(n.beruf?.art)) ? 0.1 : 0;
  return clamp(0.15 + 0.6 * (neigung(n)[erf.art]?.[0] ?? 0.4) + hob + ber + (n.curious ? 0.1 : 0), 0, 1);
}
// Wie gut die Wirkung gerade tut: positive Beiträge gewichtet mit dem, was fehlt (0..1)
const tutGut = (n, w) => clamp(Object.entries(w).reduce((s, [k, v]) => s + Math.max(0, v) * (1.2 - (n.needs?.[k] ?? 50) / 100), 0) / 22, 0, 1);

// Bewertet eine Kombination für einen Bewohner: { v, warum }
function bewerte(n, k, eigene) {
  const nei = neigung(n)[k.art], teile = k.teile.map((id) => BY_ID.get(id)).filter(Boolean);
  const hob = teile.flatMap((t) => t.h).find((h) => magHobby(n, h)), ber = teile.some((t) => t.b.includes(n.beruf?.art)) ? n.beruf.art : null;
  const bed = tutGut(n, k.wirkung), neu = eigene.some((id) => k.teile.includes(id)) ? 0 : 1;
  const teil = [[0.5 * nei[0], nei[1]], [0.3 * bed, null], [hob ? 0.3 : 0, hob ? `${gernVerbVon(hob)}` : null], [ber ? 0.2 : 0, ber ? `kennt sich von der Arbeit (${BERUFE[ber]?.arbeitgeber ?? ber}) damit aus` : null]];
  const v = teil.reduce((s, [x]) => s + x, 0) + (n.curious ? 0.12 * neu : 0.04 * neu);
  const top = teil.filter(([, w]) => w).sort((a, b) => b[0] - a[0])[0];
  let warum = top?.[1] ?? nei[1];
  if (!top || teil[1][0] > top[0]) { const k2 = Object.entries(k.wirkung).filter(([, x]) => x > 0).sort((a, b) => b[1] * (1.2 - n.needs[b[0]] / 100) - a[1] * (1.2 - n.needs[a[0]] / 100))[0]?.[0]; if (k2) warum = `wünschte sich mehr ${NEED_LABEL[k2]}`; }
  return { v, warum };
}
const gernVerbVon = (id) => { const a = activity(id); if (!a) return 'hat ein Hobby'; const [v, ...r] = a.verb.split(' '); return [v, 'gern', ...r].join(' '); };

// ---------- Aufnehmen ----------
// Was seit WIEDER_FREI Tagen vergessen ist, kann jemand neu erfinden (Name und Kern werden wieder frei): so versiegen die Einfälle über Jahre nicht.
const WIEDER_FREI = 60;
const belegt = (state) => (state.erfindungen ?? []).filter((e) => !(e.vergessen && state.t - e.vergessen > WIEDER_FREI * DAY));
const namenVergeben = (state) => [...belegt(state).map((e) => e.name), ...ACTIVITIES.map((a) => a.label)];
const neuerRec = (t, extra = {}) => ({ tries: 0, liking: null, skill: 0, xp: 0, last: null, seit: t, aufgegeben: null, ...extra });
const feld = (n) => (n.erfinden ??= { lust: 0, antrieb: null, zuletzt: null, frei: null, lehre: {}, kann: {} });
export const findeErfindung = (state, id) => (state.erfindungen ?? []).find((e) => e.id === id) ?? null;

// Nimmt eine rohe Erfindung (aus Bausteinen oder vom Sprachmodell) auf: prüfen, speichern, Ereignis, Erinnerung, eintragen.
export function nimmErfindung(state, n, roh, { quelle, teile = [] } = {}) {
  if (!erfindenAn(state)) return { ok: false, fehler: ['erfinden aus'] };
  if (!n?.name || !quelle) return { ok: false, fehler: [!n?.name ? 'erfinder' : 'quelle'] };
  if (quelle === 'modell') { // das Tempo des Bausteine-Wegs (erfindenDaily) gilt auch für Ideen des Sprachmodells
    if ((state.erfindungen ?? []).filter((e) => state.t - e.t < 7 * DAY).length >= ERF_TEMPO.wocheMax) return { ok: false, fehler: ['tempo'] };
    if (n.erfinden?.zuletzt != null && state.t - n.erfinden.zuletzt < ERF_TEMPO.personPause * DAY) return { ok: false, fehler: ['pause'] };
  }
  const p = pruefeErfindung(roh, { namenVergeben: namenVergeben(state) });
  if (!p.ok) return p;
  const list = (state.erfindungen ??= []);
  while (list.length >= ERF_DECKEL.erfindungen) { // Platz schaffen: die älteste, die niemand mehr kann
    const alt = list.find((e) => !state.npcs.some((o) => kennt(o, e.id)));
    if (!alt) return { ok: false, fehler: ['voll'] };
    entferne(state, alt);
  }
  const grund = p.erf.grund ?? 'wollte etwas Neues ausprobieren';
  const erf = { id: `erf-${list.reduce((m, e) => Math.max(m, Number(String(e.id).slice(4)) || 0), 0) + 1}`, ...p.erf, grund, erfinder: n.name, t: state.t, quelle, teile: [...teile], kenner: [n.name], uebungen: 0, stunden: 0, verbessert: 0, vergessen: null, ereignis: null };
  list.push(erf);
  const f = feld(n); f.kann[erf.id] = neuerRec(state.t, { erfinder: true }); f.zuletzt = state.t; f.lust = 0;
  erf.ereignis = emit(state, { type: 'erfindung', actor: n.name, reason: grund, text: `${n.name} hat sich etwas Neues ausgedacht: ${erf.name} (${erf.verb})`, cause: n.lastActionEvent ?? null });
  addEpisode(n.mem, { t: state.t, place: erf.ort, who: [], kind: 'erfindung', feeling: 35, importance: 6, text: `Ich habe mir ${erf.name} ausgedacht.`, event: erf.ereignis });
  eintragen(state, erf);
  kannDeckel(state, n, erf.id);
  return { ok: true, erf };
}

// Entfernt eine Erfindung samt Verweisen (Übungsstände der Bewohner). Nur für solche, die niemand mehr kann (kennt) und die keiner gerade ausübt.
function entferne(state, erf) {
  state.erfindungen.splice(state.erfindungen.indexOf(erf), 1);
  for (const o of state.npcs) { if (o.erfinden?.kann) delete o.erfinden.kann[erf.id]; if (o.doing === erf.id) { o.doing = null; o.lock = 0; } }
}
// Je Bewohner höchstens ERF_DECKEL.kannJe Übungsstände: Aufgegebenes zuerst, dann das am längsten nicht Geübte; die neue und die laufende bleiben.
// Wer eine Erfindung so verliert, steht auch nicht mehr unter ihren Kennern; kennt sie dann niemand, gilt sie als vergessen.
function kannDeckel(state, n, behalte) {
  const kann = n.erfinden?.kann, ids = Object.keys(kann ?? {}), zu = ids.length - ERF_DECKEL.kannJe;
  if (zu <= 0) return;
  const zeit = (r) => r.last ?? r.seit ?? 0;
  ids.filter((id) => id !== behalte && id !== n.doing).sort((a, b) => (!!kann[b].aufgegeben - !!kann[a].aufgegeben) || zeit(kann[a]) - zeit(kann[b]) || (a < b ? -1 : 1)).slice(0, zu).forEach((id) => {
    delete kann[id];
    const erf = findeErfindung(state, id);
    if (erf) { erf.kenner = erf.kenner.filter((k) => k !== n.name); vergessenPruefen(state, erf, n.name); }
  });
}

// Ein Bewohner denkt sich aus Bausteinen etwas Neues aus, passend zu Neigungen, Hobbys, Bedürfnissen und Beruf.
export function erfinde(state, n, antrieb = null) {
  if (!erfindenAn(state)) return null;
  return withX(state, () => {
    const vergeben = new Set(namenVergeben(state).map((x) => x.toLowerCase()));
    const eigene = (state.erfindungen ?? []).filter((e) => e.erfinder === n.name).flatMap((e) => e.teile);
    const kerne = new Set(belegt(state).map((e) => kernVon(e.teile)).filter((x) => x != null)); // ohne Kern (Modell): zählt nie als gleich
    const kand = kombinationen().filter((k) => { const kern = kernVon(k.teile); return !vergeben.has(k.name.toLowerCase()) && (kern == null || !kerne.has(kern)); }).map((k) => ({ k, ...bewerte(n, k, eigene) }));
    if (!kand.length) return null;
    kand.sort((a, b) => b.v - a.v || (a.k.name < b.k.name ? -1 : 1));
    const top = kand.slice(0, 15), sum = top.reduce((s, c) => s + c.v * c.v, 0);
    let r = rnd(state, 0, sum), wahl = top[0];
    for (const c of top) { r -= c.v * c.v; if (r <= 0) { wahl = c; break; } }
    const { teile, ...roh } = wahl.k;
    roh.grund = `${antrieb ?? 'wollte etwas Neues ausprobieren'} und ${wahl.warum}`.slice(0, 120);
    const res = nimmErfindung(state, n, roh, { quelle: 'bausteine', teile });
    return res.ok ? res.erf : null;
  });
}

// ---------- Eintragen als Tätigkeit ----------
// Die Hobby-Logik findet Erfindungen über activity(id, state): daraus wird je Spielstand aus state.erfindungen abgeleitet. Für Aufrufer ohne
// state (activity(id)) bleibt eine modulweite Map, die bei jedem advance mit Schalter an nachgezogen wird (zuletzt eingetragene Welt gilt).
const baueTaetigkeit = (erf) => ({ id: erf.id, label: erf.name, verb: erf.verb, how: erf.verb, place: erf.ort, solo: erf.solo, needs: { ...erf.wirkung },
  fits: (n) => erfFit(n, erf), erf: true, ref: erf, stand: erf.verbessert });
setzeZusatzBauer(baueTaetigkeit); // activity(id, state) baut daraus Tätigkeiten aus state.erfindungen (auch nach dem Laden, je Spielstand)
const eintragen = (state, erf) => zusatzTaetigkeit(baueTaetigkeit(erf), state);
export function erfindungenEintragen(state) {
  for (const erf of state.erfindungen ?? []) { const a = activity(erf.id); if (!a || a.ref !== erf || a.stand !== erf.verbessert) eintragen(state, erf); }
}

// ---------- Wählen und Ausüben ----------
const kennt = (n, id) => { const r = n.erfinden?.kann?.[id]; return r && !r.aufgegeben ? r : null; };
// In decide, wenn Hobby gewählt ist: Lieber eine eigene oder gelernte Erfindung als das gewählte Hobby? Setzt dann n.doing.
// Für eigentat.js: was ein Bewohner an Erfindungen kann, und wie sehr es ihn gerade dazu zieht (wie in waehleErfindung, ohne Zufall)
export function eigeneErfindungen(state, n) {
  if (!erfindenAn(state) || !n.erfinden) return [];
  return Object.keys(n.erfinden.kann).filter((id) => kennt(n, id) && !findeErfindung(state, id)?.vergessen).map((id) => ({ id, erfinder: !!n.erfinden.kann[id].erfinder }));
}
export function erfindungsLust(state, n, id) {
  const erf = findeErfindung(state, id), r = kennt(n, id); if (!erf || !r) return null;
  let v = !r.tries ? 0.6 + (r.erfinder ? 0.25 : 0.2) + 0.2 * erfFit(n, erf) : 0.7 * (r.liking + 100) / 200 + 0.2 * erfFit(n, erf) + Math.min(0.2, ((state.t - r.last) / DAY) * 0.04);
  if (r.last != null) v -= 0.25 * clamp(1 - (state.t - r.last) / (8 * 60), 0, 1);
  return v;
}
export function waehleErfindung(state, n) {
  if (!erfindenAn(state) || !n.erfinden) return;
  const ids = Object.keys(n.erfinden.kann).filter((id) => kennt(n, id) && !findeErfindung(state, id)?.vergessen);
  if (!ids.length) return;
  const base = n.doing && !activity(n.doing, state)?.erf ? tryScore(state, n, n.doing) : 0;
  withX(state, () => {
    let best = null;
    for (const id of ids) {
      const erf = findeErfindung(state, id), r = n.erfinden.kann[id];
      let v = !r.tries ? 0.6 + (r.erfinder ? 0.25 : 0.2) + 0.2 * erfFit(n, erf) : 0.7 * (r.liking + 100) / 200 + 0.2 * erfFit(n, erf) + Math.min(0.2, ((state.t - r.last) / DAY) * 0.04);
      if (r.last != null) v -= 0.25 * clamp(1 - (state.t - r.last) / (8 * 60), 0, 1); // eben erst gemacht
      v += rnd(state, 0, 0.2);
      if (!best || v > best.v) best = { id, v };
    }
    if (best && best.v > base + 0.1) { n.doing = best.id; activity(best.id) || erfindungenEintragen(state); }
  });
}

// Eine Stunde Übung (h Stunden): Bedürfnisse nach Wirkung, Können und Zuneigung wachsen; Zuschauer können es lernen.
export function uebeErfindung(state, n, a, h) {
  if (!erfindenAn(state)) return;
  const erf = findeErfindung(state, a.id), r = n.erfinden?.kann?.[a.id];
  if (!erf || !r || r.aufgegeben || erf.vergessen) { n.doing = null; n.lock = 0; return; } // nicht mehr gekannt: gleich neu entscheiden
  for (const k in erf.wirkung) n.needs[k] += erf.wirkung[k] * h;
  erf.stunden += h;
  withX(state, () => {
    const neu = r.last == null || state.t - r.last > SESSION_GAP;
    if (neu) {
      r.tries++; erf.uebungen++;
      if (r.tries === 1) {
        r.liking = clamp(Math.round((erfFit(n, erf) - 0.4) * 60 + 50 * tutGut(n, erf.wirkung) - 10 + (r.erfinder ? 15 : 0) + rnd(state, -8, 8)), -100, 100);
        const id = emit(state, { type: 'erfindung-geuebt', actor: n.name, reason: r.erfinder ? 'will die eigene Idee ausprobieren' : `hat ${erf.name} von ${r.von ?? 'anderen'} gelernt und will es selbst versuchen`,
          text: `${n.name} ${erf.verb} (${erf.name}, zum ersten Mal)`, cause: r.erfinder ? erf.ereignis : (r.ereignis ?? null) });
        addEpisode(n.mem, { t: state.t, place: erf.ort, who: [], kind: 'erfindung', feeling: clamp(Math.round(r.liking / 2), -40, 40), text: `Ich habe ${erf.name} zum ersten Mal gemacht.`, event: id });
      } else if (r.tries >= 3 && r.liking < 0) return aufgeben(state, n, erf, r, `mag ${erf.name} nicht (Zuneigung ${Math.round(r.liking)})`);
      else if (r.tries >= 4 && r.liking >= 35 && r.skill >= 20 && state.t - (erf.verbessertT ?? -Infinity) > VERBESSER_PAUSE && rnd(state, 0, 1) < 0.3) verbessere(state, n, erf, r);
    }
    r.xp += h; r.skill = clamp(r.skill + 6 * (r.erfinder ? 0.6 : 0.45) * (1 - r.skill / 100) * h, 0, 100);
    const target = clamp(-8 + 140 * (0.4 * erfFit(n, erf) + 0.35 * tutGut(n, erf.wirkung) + 0.25 * r.skill / 100) + (r.erfinder ? 10 : 0), -100, 100);
    r.liking = clamp(r.liking + (target - r.liking) * Math.min(1, 0.25 * h), -100, 100);
    r.last = state.t;
    // Wer in der Freizeit nahe dabei ist, schaut zu und lernt es vielleicht (Vertrauen, Zuneigung oder Neugier nötig)
    for (const o of state.npcs) {
      if (o === n || !o.arrived || !['relax', 'social', 'hobby'].includes(o.action) || dist(o, n) > 80 || o.erfinden?.kann?.[erf.id]) continue;
      if (!offenFuer(o, n) || erfFit(o, erf) < 0.4 || rnd(state, 0, 1) >= 0.08 * h * (erf.solo ? 1 : 1.5)) continue;
      lerne(state, n, o, erf, `hat ${n.name} bei ${erf.name} zugesehen`, null);
    }
  });
}
const offenFuer = (l, t) => { const r = peekRelation(l.rel, t.name); return r.trust >= 30 || r.affection >= 30 || (l.curious && r.trust >= 15); };

function lerne(state, t, l, erf, reason, cause) {
  const ft = feld(t), skill = Math.min(20, (ft.kann[erf.id]?.skill ?? 0) * 0.3);
  ft.lehre[l.name] = state.t;
  if (!erf.kenner.includes(l.name)) erf.kenner.push(l.name);
  const id = emit(state, { type: 'erfindung-gelernt', actor: l.name, about: t.name, reason, text: `${l.name} lernt ${erf.name} von ${t.name}`, cause: cause ?? erf.ereignis });
  feld(l).kann[erf.id] = neuerRec(state.t, { skill, von: t.name, ereignis: id });
  addEpisode(l.mem, { t: state.t, place: erf.ort, who: [t.name], kind: 'erfindung', feeling: 20, text: `${t.name} hat mir ${erf.name} gezeigt.`, event: id });
  adjust(l.rel, t.name, { trust: 1 }, state.t);
  kannDeckel(state, l, erf.id);
}

// Im Gespräch erzählt jemand von der liebsten Erfindung; wer vertraut, lernt sie (Aufruf aus maybeTeach, hobbyplay.js).
export function erfindungImGespraech(state, a, b, cause) {
  if (!erfindenAn(state) || (!a.erfinden && !b.erfinden)) return;
  withX(state, () => {
    for (const [t, l] of [[a, b], [b, a]]) {
      if (!t.erfinden || state.t - (t.erfinden.lehre[l.name] ?? -Infinity) < LEHRE_PAUSE) continue;
      const opts = Object.entries(t.erfinden.kann).filter(([id, r]) => !r.aufgegeben && r.tries >= 2 && r.liking >= 30 && !l.erfinden?.kann?.[id] && !findeErfindung(state, id)?.vergessen)
        .sort((x, y) => y[1].liking - x[1].liking);
      const erf = opts.length ? findeErfindung(state, opts[0][0]) : null;
      if (!erf || !offenFuer(l, t) || (erfFit(l, erf) < 0.5 && !l.curious) || rnd(state, 0, 1) >= 0.3) continue; // nur, wem es liegt (oder wer neugierig ist)
      lerne(state, t, l, erf, `vertraut ${t.name}, der Bericht über ${erf.name} machte Lust darauf`, cause);
      return;
    }
  });
}

function verbessere(state, n, erf, r) {
  // Das Bedürfnis, das beim Üben gerade am meisten fehlt, bekommt +1 bis +3 (innerhalb der Grenzen und der Obergrenze der Summe)
  const pos = Object.values(erf.wirkung).reduce((s, v) => s + Math.max(0, v), 0), platz = ERF_SUMME_MAX - pos;
  const keys = Object.keys(erf.wirkung).filter((k) => erf.wirkung[k] < ERF_WIRKUNG[k][1]).sort((x, y) => (n.needs[x] ?? 50) - (n.needs[y] ?? 50) || (x < y ? -1 : 1));
  if (!keys.length || platz <= 0) return;
  const k = keys[0], wert = Math.min(Math.round(rnd(state, 1, 3)), ERF_WIRKUNG[k][1] - erf.wirkung[k], erf.wirkung[k] < 0 ? 3 : platz);
  if (wert <= 0) return;
  const probe = pruefeErfindung({ ...erf, wirkung: { ...erf.wirkung, [k]: erf.wirkung[k] + wert } });
  if (!probe.ok || probe.erf.wirkung[k] <= erf.wirkung[k]) return;
  erf.wirkung = probe.erf.wirkung; erf.verbessert++; erf.verbessertT = state.t;
  const id = emit(state, { type: 'erfindung-verbessert', actor: n.name, reason: `übt ${erf.name} oft und gern (Zuneigung ${Math.round(r.liking)}) und wollte mehr ${NEED_LABEL[k]} daraus machen`,
    text: `${n.name} verbessert ${erf.name}: mehr ${NEED_LABEL[k]} (+${wert})`, cause: erf.ereignis });
  addEpisode(n.mem, { t: state.t, place: erf.ort, who: [], kind: 'erfindung', feeling: 25, text: `Ich habe ${erf.name} besser gemacht.`, event: id });
  eintragen(state, erf);
}

function aufgeben(state, n, erf, r, reason) {
  r.aufgegeben = state.t;
  if (n.doing === erf.id) { n.doing = null; n.lock = 0; }
  emit(state, { type: 'erfindung-aufgegeben', actor: n.name, reason, text: `${n.name} lässt ${erf.name} sein`, cause: erf.ereignis });
  vergessenPruefen(state, erf, n.name);
}
// Kennt sie niemand Lebendes mehr gern, gilt sie als vergessen (bleibt gespeichert).
function vergessenPruefen(state, erf, wer) {
  if (erf.vergessen) return;
  if (erf.kenner.some((k) => { const o = npcNamed(state, k); return o && kennt(o, erf.id); })) return;
  erf.vergessen = state.t;
  emit(state, { type: 'erfindung-vergessen', actor: wer, reason: `niemand im Dorf macht ${erf.name} mehr gern`, text: `${erf.name} gerät in Vergessenheit`, cause: erf.ereignis });
}

// ---------- Nacht ----------
// Einmal pro Nacht: lange Ungeübtes verblasst, Lust aufs Erfinden wächst (Langeweile, Neugier, freie Zeit), einige erfinden.
export function erfindenDaily(state) {
  if (!erfindenAn(state)) return;
  for (const n of state.npcs) {
    const f = n.erfinden; if (!f) continue;
    for (const [id, r] of Object.entries(f.kann)) {
      const erf = findeErfindung(state, id); if (!erf || r.aufgegeben || erf.vergessen) continue;
      if (!r.tries && state.t - r.seit > UNGEUEBT_VERGESSEN) { withX(state, () => aufgeben(state, n, erf, r, `hat ${erf.name} nie ausprobiert`)); continue; }
      if (r.tries && state.t - r.last > FADE_AB) { r.liking *= 0.95; if (r.liking < 5) aufgeben(state, n, erf, r, `hat ${erf.name} lange nicht mehr gemacht`); }
    }
  }
  for (const erf of state.erfindungen ?? []) vergessenPruefen(state, erf, erf.erfinder);
  // Lust aufs Erfinden: wächst Nacht für Nacht, verfliegt langsam; der stärkste Antrieb wird zum Grund
  const kandidaten = [];
  for (const n of state.npcs) {
    if (isKind(n)) continue;
    const f = feld(n), frei = (n.leisure?.relax ?? 0) + (n.leisure?.hobby ?? 0), dFrei = f.frei == null ? 0 : frei - f.frei; f.frei = frei;
    const teile = [
      [n.needs.fun < 50 ? ((50 - n.needs.fun) / 50) * 0.6 : 0, `langweilte sich seit Tagen (Spaß ${Math.round(n.needs.fun)})`],
      [n.curious ? 0.3 : has(n, 'verspielt') ? 0.15 : 0.06, 'ist neugierig'],
      [clamp(dFrei / 600, 0, 1) * 0.3, 'hatte viel freie Zeit'],
    ];
    f.lust = f.lust * ERF_TEMPO.lustRest + teile.reduce((s, [v]) => s + v, 0);
    const top = teile.sort((a, b) => b[0] - a[0])[0];
    if (top[0] > 0.12) f.antrieb = top[1];
    if (f.lust >= ERF_TEMPO.lustSchwelle && (f.zuletzt == null || state.t - f.zuletzt >= ERF_TEMPO.personPause * DAY)) kandidaten.push(n);
  }
  if (!kandidaten.length) return;
  const woche = (state.erfindungen ?? []).filter((e) => state.t - e.t < 7 * DAY).length;
  if (woche >= ERF_TEMPO.wocheMax) return;
  kandidaten.sort((a, b) => b.erfinden.lust - a.erfinden.lust || (a.name < b.name ? -1 : 1));
  withX(state, () => {
    const n = kandidaten.find(() => rnd(state, 0, 1) < ERF_TEMPO.lustChance); // höchstens eine neue Erfindung je Nacht
    if (n) erfinde(state, n, n.erfinden.antrieb);
  });
}

// ---------- Ansicht und Bericht ----------
const gernWort = (l) => (l == null ? 'noch nicht ausprobiert' : l >= 60 ? 'mag es sehr' : l >= 25 ? 'mag es' : l >= 0 ? 'mal so, mal so' : 'mag es nicht');
// Textzeilen: was dieser Bewohner erfunden hat und was dieser Bewohner kann
export function describeErfindungen(state, n) {
  const out = [];
  for (const e of state.erfindungen ?? []) if (e.erfinder === n.name) out.push(`Erfunden: ${e.name} (${e.verb})${e.vergessen ? ', inzwischen vergessen' : e.kenner.length > 1 ? `, ${e.kenner.length} kennen es` : ''}${e.ware ? `, dazu: ${e.ware.name}` : ''}`); // Ware nur beschrieben, nicht gehandelt
  for (const [id, r] of Object.entries(n.erfinden?.kann ?? {})) {
    const e = findeErfindung(state, id); if (!e) continue;
    out.push(r.aufgegeben ? `Hat ${e.name} aufgegeben` : `Kann ${e.name}: ${levelOf(r.skill).label}, ${gernWort(r.liking)}${r.von ? ` (gelernt von ${r.von})` : ''}`);
  }
  return out;
}
// Zählwerte für Tests und Bericht
export function erfindungBericht(state) {
  const l = state.erfindungen ?? [], tage = Math.max(1, state.t / DAY);
  const nachArt = {}; for (const e of l) nachArt[e.art] = (nachArt[e.art] ?? 0) + 1;
  let aufgegeben = 0; for (const n of state.npcs) for (const r of Object.values(n.erfinden?.kann ?? {})) if (r.aufgegeben) aufgegeben++;
  return {
    erfindungen: l.length, erfinder: new Set(l.map((e) => e.erfinder)).size, nachArt, proWoche: Math.round((l.length / tage) * 7 * 10) / 10,
    ausgeuebt: l.filter((e) => e.uebungen > 0).length, uebungen: l.reduce((s, e) => s + e.uebungen, 0), stunden: Math.round(l.reduce((s, e) => s + e.stunden, 0)),
    weitergaben: l.reduce((s, e) => s + e.kenner.length - 1, 0), verbessert: l.reduce((s, e) => s + e.verbessert, 0), aufgegeben, vergessen: l.filter((e) => e.vergessen).length,
  };
}
