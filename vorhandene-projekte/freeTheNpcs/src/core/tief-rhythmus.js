// Tiefe des Erlebens (Etappe 16): der eigene Tagesrhythmus. Die innere Uhr gab es schon als Aufstehzeit (n.wake) und Nachteulen-Eigenschaft; Schlafmangel zählt die Tagesform (tagesform.js).
// Neu: der Chronotyp (früh, mittel, Eule) als Abfrage, wie stark der Rhythmus Freundeskreise formt, die kleine Gesellschaft der Nachteulen (seltene Abende zu zweit),
// und die Anpassung: wer jemanden gern hat, dessen Rhythmus sehr verschieden ist, ändert für ein Treffen den eigenen Tag, was Energie kostet. Zufall nur über festen Hash.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { isKind, erwachsen } from './leben.js';
import { istKrank } from './gesundheit.js';
import { h, tn, tagVon, sortiert, lebendig, merke, tiefStat, STELL, DAY } from './tief-basis.js';

const R = STELL.rhythmus;
export const NACHTTHEMEN = ['die Sterne', 'die stille Zeit nach Mitternacht', 'alte Geschichten', 'das, was am Tag keinen Platz hat'];
export function chronotyp(n) {
  const w = n.wake ?? 7, t = `${n.trait ?? ''}`;
  if (/Nachteule/i.test(t) || n.marotten?.some((q) => q.id === 'nachteule') || w >= R.eule) return 'eule';
  if (/Frühaufsteher/i.test(t) || w <= R.frueh) return 'frueh';
  return 'mittel';
}
export const typWort = { frueh: 'Frühaufsteher', mittel: 'mittlerer Rhythmus', eule: 'Nachteule' };
const aff = (a, b) => peekRelation(a.rel, b.name).affection;

// Einmal pro Nacht
export function rhythmusNacht(state) {
  const V = state.tief, tag = tagVon(state), alle = sortiert(state).filter((n) => !isKind(n) && lebendig(n));
  const eulen = alle.filter((n) => chronotyp(n) === 'eule');
  for (let i = 0; i < eulen.length; i++) {
    const a = eulen[i]; if (state.t - (tn(a).nT ?? -Infinity) < R.nachtPause * DAY || istKrank(a)) continue;
    const b = eulen.find((o) => o !== a && state.t - (tn(o).nT ?? -Infinity) >= R.nachtPause * DAY && peekRelation(a.rel, o.name).familiarity >= R.nachtNaehe && !istKrank(o));
    if (!b || h(state, 'nacht', tag, a.name, b.name) >= R.nachtPro) continue;
    const thema = NACHTTHEMEN[Math.floor(h(state, 'nthema', tag, a.name) * NACHTTHEMEN.length)];
    tn(a).nT = state.t; tn(b).nT = state.t;
    const id = emit(state, { type: 'tief-nachteulen', actor: a.name, about: b.name, cause: a.lastActionEvent ?? null, reason: `ist abends noch wach, trifft ${b.name}, der ebenfalls spät munter wird, und redet über ${thema}`, text: `${a.name} und ${b.name} sitzen spät zusammen und reden über ${thema}` });
    adjust(a.rel, b.name, { familiarity: 0.6, affection: 0.4 }, state.t); adjust(b.rel, a.name, { familiarity: 0.6, affection: 0.4 }, state.t);
    merke(state, V.nacht, { ev: id, a: a.name, b: b.name, thema, tag }); tiefStat(state, 'nachteulen');
  }
  for (const a of alle) { // Anpassung: aus Zuneigung den eigenen Tag verschieben
    const c = tn(a); if (!erwachsen(a) || state.t - (c.aT ?? -Infinity) < R.anpassPause * DAY || h(state, 'anp', tag, a.name) >= R.anpassPro) continue;
    const ziel = alle.filter((o) => o !== a && aff(a, o) >= R.anpassNaehe && Math.abs((o.wake ?? 7) - (a.wake ?? 7)) >= R.anpassAbstand).sort((x, y) => aff(a, y) - aff(a, x) || x.id - y.id)[0];
    if (!ziel) continue;
    c.aT = state.t;
    const frueher = (ziel.wake ?? 7) < (a.wake ?? 7), kosten = Math.min(R.anpassKosten, a.needs?.energy ?? 0);
    if (a.needs) a.needs.energy -= kosten;
    const id = emit(state, { type: 'tief-anpassung', actor: a.name, about: ziel.name, cause: a.lastActionEvent ?? null, reason: `will ${ziel.name} treffen, dessen Tag ${frueher ? 'früher' : 'später'} beginnt, und ${frueher ? 'steht' : 'bleibt'} dafür ${frueher ? 'früher auf' : 'länger wach'}, was Energie kostet`, text: `${a.name} stellt den eigenen Tagesrhythmus um, um ${ziel.name} zu treffen` });
    adjust(ziel.rel, a.name, { affection: 0.5, trust: 0.3 }, state.t); // ein Zeichen von Zuneigung
    merke(state, V.anpass, { ev: id, wer: a.name, ziel: ziel.name, tag, frueher }); tiefStat(state, 'anpassung');
  }
}
// Abfrage: Chronotyp aller Bewohner und wie stark der Rhythmus die Freundschaften prägt (nur lesen)
export function rhythmusListe(state) {
  const liste = sortiert(state).map((n) => ({ bewohner: n.name, typ: chronotyp(n), aufstehen: n.wake ?? 7, schlafmangelTage: n.m2?.schlecht ?? 0 }));
  const paare = [], fremd = [];
  const alle = sortiert(state).filter((n) => !isKind(n));
  for (let i = 0; i < alle.length; i++) for (let j = i + 1; j < alle.length; j++) {
    const d = Math.abs((alle[i].wake ?? 7) - (alle[j].wake ?? 7)), a = Math.min(aff(alle[i], alle[j]), aff(alle[j], alle[i]));
    (a >= 25 ? paare : fremd).push(d);
  }
  const m = (x) => (x.length ? Math.round((x.reduce((s, v) => s + v, 0) / x.length) * 100) / 100 : null);
  return { bewohner: liste, abstandFreunde: m(paare), abstandSonstige: m(fremd), nachtkreis: (state.tief?.nacht ?? []).map((x) => ({ ev: x.ev, a: x.a, b: x.b, thema: x.thema, tag: x.tag })), anpassungen: (state.tief?.anpass ?? []).map((x) => ({ ev: x.ev, wer: x.wer, ziel: x.ziel, tag: x.tag })) };
}
export const describeRhythmus = (n) => [`Rhythmus: ${typWort[chronotyp(n)]}, steht um ${n.wake ?? 7} Uhr auf`];
