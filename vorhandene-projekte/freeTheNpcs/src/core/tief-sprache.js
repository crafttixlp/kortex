// Tiefe des Erlebens (Etappe 16): Sprache, die sich wandelt. Dorfwörter mit Herkunft und Kennern (v3-raetsel.js, v3-rede.js: state.v3.woerter) gab es schon.
// Neu: Bedeutungswandel (ein altes Dorfwort wird weiter gefasst), Gruppensprache (ein Freundeskreis bekommt eine eigene Wendung; wer sie nutzt, gehört dazu),
// Ausdrücke der Generationen (Jung und Alt; Ältere verstehen manches nicht, Jüngere finden manches altmodisch) und das Wörterbuch des Dorfes als Abfrage mit Herkunft.
// Alles Wortwahl und Aufzeichnung: keine Zahl des Spiels hängt vom Wortlaut ab. Zufall nur über festen Hash.
import { emit, findEvent } from './events.js';
import { adjust } from './relations.js';
import { isKind } from './leben.js';
import { h, tagVon, sortiert, lebendig, merke, tiefStat, npcByName, STELL } from './tief-basis.js';

const S = STELL.sprache;
export const WENDUNGEN = ['„die Runde dreht sich“', '„wie immer, nur anders“', '„noch ein Weilchen“', '„auf unsere Art“', '„gut gebrüllt“'];
export const GENERATION = { jung: [['mega', 'sehr gut'], ['Alter', 'freundliche Anrede unter Gleichaltrigen']], alt: [['wacker', 'tüchtig und tapfer'], ['fürwahr', 'wirklich, tatsächlich']] };
export const gruppeVon = (n) => ((n.age ?? 30) < 30 ? 'jung' : (n.age ?? 30) >= 55 ? 'alt' : 'mitte');
const woerter = (state) => state.v3?.woerter ?? [];

// Einmal pro Nacht
export function spracheNacht(state) {
  const V = state.tief, tag = tagVon(state);
  for (const w of woerter(state)) { // Bedeutungswandel
    if (V.wandel.some((x) => x.wort === w.wort) || tag - w.tag < S.wandelAlter || h(state, 'wandel', w.wort, tag) >= S.wandelPro) continue;
    const von = npcByName(state, w.von) ?? sortiert(state).find((n) => lebendig(n) && w.kennt.includes(n.name)); if (!von) continue;
    const jetzt = `weiter gefasst: gilt jetzt für alles, was ähnlich ist wie „${w.sinn}“`;
    const id = emit(state, { type: 'tief-wortwandel', actor: von.name, cause: findEvent(state, w.ev) ? w.ev : null, reason: `„${w.wort}“ meint seit ${tag - w.tag} Tagen im Dorf mehr als anfangs (${w.sinn}); es wird für Ähnliches mitbenutzt`, text: `Das Dorfwort „${w.wort}“ bekommt eine weitere Bedeutung` });
    merke(state, V.wandel, { ev: id, wort: w.wort, vorher: w.sinn, jetzt, tag });
    tiefStat(state, 'wortwandel');
  }
  for (const k of state.m3?.kreise ?? []) { // Gruppensprache
    const c = (V.wendungen[k.id] ??= { seit: tag, wendung: null, nutzer: [] }); if (c.wendung) { c.nutzer = k.m.filter((x) => npcByName(state, x)); continue; }
    if (k.m.length < S.gruppeMin || tag - c.seit < S.wendungMinTage) continue;
    const mit = k.m.map((x) => npcByName(state, x)).filter((n) => n && lebendig(n) && !isKind(n)); if (mit.length < S.gruppeMin) continue;
    const wendung = WENDUNGEN[Math.floor(h(state, 'wend', k.id) * WENDUNGEN.length)], a = mit[0];
    const id = emit(state, { type: 'tief-wendung', actor: a.name, cause: a.lastActionEvent ?? null, reason: `gehört seit Wochen zu einem Freundeskreis (${mit.length} Mitglieder) und benutzt dort die Wendung ${wendung}; wer sie nutzt, gehört dazu`, text: `Im Freundeskreis um ${a.name} gibt es eine eigene Wendung: ${wendung}` });
    c.wendung = wendung; c.ev = id; c.nutzer = mit.map((n) => n.name); c.tag = tag; tiefStat(state, 'wendung');
    for (const x of mit.slice(1)) adjust(x.rel, a.name, { familiarity: 0.3 }, state.t); // geteilte Sprache verbindet ein wenig
  }
}
// Abfrage (nur lesen): das Wörterbuch des Dorfes mit Herkunft
export function woerterbuch(state) {
  const l = sortiert(state).filter((n) => lebendig(n));
  const dorf = woerter(state).map((w) => { const wd = state.tief?.wandel.find((x) => x.wort === w.wort); return { wort: w.wort, bedeutung: wd ? wd.jetzt : w.sinn, urspruenglich: w.sinn, herkunft: { von: w.von, tag: w.tag, ev: w.ev ?? null }, kenner: w.kennt.length, verstehenNicht: l.filter((n) => !w.kennt.includes(n.name)).map((n) => n.name).slice(0, 8), gewandelt: !!wd }; });
  const gruppen = Object.entries(state.tief?.wendungen ?? {}).filter(([, c]) => c.wendung).map(([id, c]) => ({ kreis: Number(id), wendung: c.wendung, nutzer: [...c.nutzer], herkunft: { tag: c.tag, ev: c.ev } }));
  const generation = Object.entries(GENERATION).map(([g, ws]) => ({ gruppe: g, ausdruecke: ws.map(([wort, sinn]) => ({ wort, bedeutung: sinn })), nutzer: l.filter((n) => gruppeVon(n) === g).map((n) => n.name), verstehenKaum: l.filter((n) => gruppeVon(n) === (g === 'jung' ? 'alt' : 'jung')).map((n) => n.name) }));
  return { dorfwoerter: dorf, gruppensprache: gruppen, generationen: generation, wandel: (state.tief?.wandel ?? []).map((x) => ({ ev: x.ev, wort: x.wort, vorher: x.vorher, jetzt: x.jetzt, tag: x.tag })) };
}
