// Tiefe des Erlebens (Etappe 16): Philosophie. Bewohner stellen Fragen, auf die es keine richtige Antwort gibt, und kommen aus Charakter, Werten und Erlebnissen zu einer
// Haltung (Überzeugung), die in der Anzeige beim Bewohner steht. Gespräche darüber finden nur unter Vertrauten statt (tief-talk.js) und festigen die Freundschaft stärker als
// Alltagsgespräche. Teilen mehrere eine Haltung und mögen sich, entsteht eine Denkrichtung, die neben dem Glauben (glaube.js) steht und ihn nicht ersetzt.
// Hier stehen nur die Mechanismen; das Spiel behauptet nicht, dass dabei etwas erlebt wird. Zufall nur über festen Hash.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { erwachsen } from './leben.js';
import { h, tn, tagVon, sortiert, lebendig, merke, tiefStat, PRONOMEN, STELL, DAY } from './tief-basis.js';

const P = STELL.philo;
export const FRAGEN = ['was ein gutes Leben ist', 'was man anderen schuldet', 'warum die Welt so eingerichtet ist', 'was nach dem Tod kommt'];
export const HALTUNGEN = {
  gemeinschaft: { name: 'Gemeinschaft', satz: 'Ein gutes Leben ist ein Leben mit anderen' },
  tat: { name: 'Tatkraft', satz: 'Ein gutes Leben heißt, etwas Sinnvolles zu schaffen' },
  ruhe: { name: 'Genügsamkeit', satz: 'Ein gutes Leben braucht Ruhe und Genügsamkeit' },
  neugier: { name: 'Offenheit', satz: 'Ein gutes Leben bleibt offen für Neues' },
  treue: { name: 'Verlässlichkeit', satz: 'Wer einem nahesteht, dem schuldet man Verlässlichkeit' },
};
const w = (n, k) => n.w?.[k] ?? 1;
// Aus Charakter und Werten (die Gewichte der Handlungen, Neugier, Nachtragen, Alter) und kleinem Hash-Anteil für die Erlebnisse: die Haltung eines Bewohners
export function haltungWahl(state, n) {
  const s = {
    gemeinschaft: w(n, 'social') + (n.curious ? 0.1 : 0) + (n.m3?.kr != null ? 0.2 : 0),
    tat: w(n, 'work') + ((n.beruf?.stufe ?? 0) > 1 ? 0.1 : 0),
    ruhe: w(n, 'relax') + ((n.age ?? 30) >= 55 ? 0.3 : 0),
    neugier: (n.curious ? 1.3 : 0.7) + ((n.age ?? 30) < 35 ? 0.15 : 0),
    treue: 0.6 + ((n.forgive ?? 1) - 1) * 0.5 + (n.glaube?.id != null || n.glaube?.zugehoerig ? 0.3 : 0) - ((n.grudge ?? 1) - 1) * 0.2,
  };
  let best = null, bw = -Infinity;
  for (const k of Object.keys(s)) { const v = s[k] + h(state, 'hal', n.name, k) * 0.35; if (v > bw) { bw = v; best = k; } }
  return best;
}
export const haltungVon = (n) => n.tief?.hal ?? null;
const naehe = (a, b) => Math.min(peekRelation(a.rel, b.name).affection, peekRelation(b.rel, a.name).affection);

// Einmal pro Nacht: wer lange genug lebt und genug erlebt hat, denkt über eine der Fragen nach und kommt zu einer Haltung; Denkschulen
export function philoNacht(state) {
  const V = state.tief, tag = tagVon(state);
  if (tag >= P.mindTag) for (const n of sortiert(state)) {
    if (!lebendig(n) || !erwachsen(n) || (n.age ?? 30) < P.mindAlter || tn(n).hal) continue;
    const c = tn(n); if (state.t - (c.pT ?? -Infinity) < P.pause * DAY || h(state, 'philo', tag, n.name) >= P.pro) continue;
    c.pT = state.t;
    const frage = FRAGEN[Math.floor(h(state, 'frage', n.name) * FRAGEN.length)], art = haltungWahl(state, n), e = (n.mem?.episodes ?? []).filter((x) => !PRONOMEN.test(x.text)).sort((a, b) => (b.importance - a.importance) || (a.id - b.id))[0];
    setzeHaltung(state, n, art, frage, e?.event ?? n.lastActionEvent ?? null, `hat sich gefragt, ${frage}, und ist nach den eigenen Erfahrungen zu einer Haltung gekommen: „${HALTUNGEN[art].satz}“`);
  }
  schulen(state, V, tag);
}
export function setzeHaltung(state, n, art, frage, cause, reason, von = null) {
  const id = emit(state, { type: 'tief-haltung', actor: n.name, about: von, cause, reason, text: `${n.name} hat eine eigene Haltung gefunden: ${HALTUNGEN[art].name}` });
  const c = tn(n); c.hal = { art, frage, t: Math.round(state.t), ev: id };
  merke(state, state.tief.haltungen, { ev: id, wer: n.name, art, frage, tag: tagVon(state) }); tiefStat(state, `haltung-${art}`);
  return id;
}
function schulen(state, V, tag) {
  for (const art of Object.keys(HALTUNGEN)) {
    if (V.schulen.some((s) => s.art === art)) continue;
    const mit = sortiert(state).filter((n) => lebendig(n) && haltungVon(n)?.art === art);
    if (mit.length < P.schuleMin) continue;
    const kern = mit.filter((a) => mit.some((b) => b !== a && naehe(a, b) >= P.schuleNaehe)); if (kern.length < P.schuleMin) continue;
    const gruender = kern[0], id = emit(state, { type: 'tief-schule', actor: gruender.name, cause: haltungVon(gruender).ev, reason: `teilt die Haltung „${HALTUNGEN[art].satz}“ mit ${kern.length - 1} anderen aus dem Dorf, die einander mögen: eine Denkrichtung, die neben dem Glauben besteht`, text: `Im Dorf entsteht eine Denkrichtung: ${HALTUNGEN[art].name}` });
    merke(state, V.schulen, { ev: id, art, name: HALTUNGEN[art].name, mit: kern.map((n) => n.name), tag }, 6); tiefStat(state, 'schule');
  }
}
// Gespräch über eine Frage unter Vertrauten: beide festigen die Freundschaft; wer noch keine Haltung hat, übernimmt manchmal die des anderen
export function philoGespraech(state, S, L, cause) {
  const hs = haltungVon(S), hl = haltungVon(L), frage = hs?.frage ?? FRAGEN[Math.floor(h(state, 'f2', S.name, L.name, tagVon(state)) * FRAGEN.length)];
  tn(S).gT = state.t; tiefStat(state, 'philo-gespraech');
  const id = emit(state, { type: 'tief-gespraech', actor: S.name, about: L.name, cause: cause ?? null, reason: `vertraut ${L.name} und redet mit ${L.name} über die Frage, ${frage}`, text: `${S.name} und ${L.name} sprechen darüber, ${frage}` });
  adjust(S.rel, L.name, { trust: 1.2, affection: 0.6, familiarity: 0.8 }, state.t); adjust(L.rel, S.name, { trust: 1.2, affection: 0.6, familiarity: 0.8 }, state.t);
  if (hs && !hl && erwachsen(L) && h(state, 'uebern', id, L.name) < P.uebernahme) setzeHaltung(state, L, hs.art, frage, id, `hat mit ${S.name} über die Frage gesprochen, ${frage}, und nimmt die Haltung „${HALTUNGEN[hs.art].satz}“ auf`, S.name);
  return id;
}
// Abfrage
export function haltungen(state) {
  return {
    haltungen: sortiert(state).filter((n) => haltungVon(n)).map((n) => ({ bewohner: n.name, haltung: HALTUNGEN[n.tief.hal.art].name, satz: `${HALTUNGEN[n.tief.hal.art].satz}.`, frage: n.tief.hal.frage, tag: Math.floor(n.tief.hal.t / DAY), ev: n.tief.hal.ev })),
    schulen: (state.tief?.schulen ?? []).map((s) => ({ ev: s.ev, name: s.name, mit: [...s.mit], tag: s.tag })), fragen: FRAGEN,
  };
}
export const describeHaltung = (n) => (haltungVon(n) ? [`Überzeugung: ${HALTUNGEN[n.tief.hal.art].satz}.`] : []);
