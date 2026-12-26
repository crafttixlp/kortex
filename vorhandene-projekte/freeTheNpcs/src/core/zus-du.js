// Der Spieler im Zusammenleben (14a): einem Verein beitreten, einen Verein gründen, austreten, etwas am Schwarzen Brett aushängen (zum Beispiel eine Einladung).
// Alles wirkt nur bei settings.zusammen nicht 'aus' und nach der Eingewöhnung (76 Tage); jede Handlung ist ein Ereignis mit Urheber 'Du' und Grund.
import { emit, URHEBER_SPIELER } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { zusAktiv, zusZustand, zusStat, zufall01, aff, npcByName, sortiert, MAX_VEREINE } from './zus-basis.js';
import { VEREIN_ARTEN, MAX_MITGLIEDER, MIN_MITGLIEDER, anhaenger, vereinById, vereinGruenden } from './zus-verein.js';
import { BRETT_ARTEN, aushaengen, aktuell } from './zus-brett.js';

const fehler = (grund) => ({ fehler: grund });
export const MAX_DU_AUSHAENGE = 2;
const bereit = (state) => (zusAktiv(state) ? zusZustand(state) : null);
const AUS = 'Zusammenleben ist aus oder das Dorf ist noch zu jung.';

export function vereinBeitretenDu(state, id) {
  const Z = bereit(state); if (!Z) return fehler(AUS);
  const v = vereinById(state, id); if (!v) return fehler('Unbekannter Verein.');
  if (v.m.includes(URHEBER_SPIELER)) return fehler('Du bist schon Mitglied.');
  if (v.m.length >= MAX_MITGLIEDER) return fehler('Der Verein ist voll.');
  v.m.push(URHEBER_SPIELER); v.zug[URHEBER_SPIELER] = 40;
  const ev = emit(state, { type: 'verein-beitritt', actor: URHEBER_SPIELER, about: v.vors, cause: v.ev2, reason: `will beim ${v.name} mitmachen`, text: `Du trittst dem ${v.name} bei` });
  for (const x of v.m) { const n = npcByName(state, x); if (n) { adjust(n.rel, URHEBER_SPIELER, { affection: 0.5, familiarity: 1 }, state.t); addEpisode(n.mem, { t: state.t, who: [URHEBER_SPIELER], kind: 'verein', feeling: 6, importance: 3, event: ev, text: `Du bist jetzt im ${v.name}.` }); } }
  zusStat(state, 'vereinBeitrittDu');
  return { id: ev, verein: v.id };
}
export function vereinAustretenDu(state, id) {
  const Z = bereit(state); if (!Z) return fehler(AUS);
  const v = vereinById(state, id); if (!v || !v.m.includes(URHEBER_SPIELER)) return fehler('Du bist in diesem Verein nicht Mitglied.');
  v.m.splice(v.m.indexOf(URHEBER_SPIELER), 1); delete v.zug[URHEBER_SPIELER];
  if (v.vors === URHEBER_SPIELER) v.vors = v.m.find((x) => npcByName(state, x)) ?? v.vors;
  const ev = emit(state, { type: 'verein-austritt', actor: URHEBER_SPIELER, about: v.vors, cause: v.ev2, reason: `will beim ${v.name} nicht mehr mitmachen`, text: `Du trittst aus dem ${v.name} aus` });
  return { id: ev };
}
// Gründen: braucht mindestens zwei Bewohner, die dasselbe Hobby haben und Dir gut genug gesonnen sind (Zuneigung ab -5, dazu ein fester Hash)
export function vereinGruendenDu(state, art) {
  const Z = bereit(state); if (!Z) return fehler(AUS);
  if (!VEREIN_ARTEN[art]) return fehler(`art muss eines von ${Object.keys(VEREIN_ARTEN).join(', ')} sein.`);
  if (Z.vereine.length >= MAX_VEREINE) return fehler('Im Dorf gibt es schon genug Vereine.');
  if (Z.vereine.some((v) => v.art === art)) return fehler('Diesen Verein gibt es schon.');
  const mit = sortiert(state).filter((n) => anhaenger(n, art) && aff(n, URHEBER_SPIELER) >= -5 && zufall01('zus-dugr', art, n.name) < 0.85).slice(0, MAX_MITGLIEDER - 1);
  if (mit.length < MIN_MITGLIEDER - 1) return fehler(`Es finden sich nicht genug Bewohner, die ${art} mögen und mitmachen.`);
  const v = vereinGruenden(state, Z, art, URHEBER_SPIELER, [URHEBER_SPIELER, ...mit.map((n) => n.name)], null, `will einen ${VEREIN_ARTEN[art].name} gründen und hat ${mit.length} Bewohner gefunden, die mitmachen`);
  for (const n of mit) { adjust(n.rel, URHEBER_SPIELER, { affection: 1, familiarity: 1.5 }, state.t); stir(n, 'freude', 4, { about: URHEBER_SPIELER, why: `Du hast den ${v.name} gegründet`, t: state.t }); }
  return { id: v.ev, verein: v.id };
}
export function aushaengenDu(state, art, text) {
  const Z = bereit(state); if (!Z) return fehler(AUS);
  if (!BRETT_ARTEN.includes(art)) return fehler(`art muss eines von ${BRETT_ARTEN.join(', ')} sein.`);
  if (typeof text !== 'string' || !text.trim()) return fehler('text: ein kurzer Text.');
  if (aktuell(state).filter((a) => a.von === URHEBER_SPIELER).length >= MAX_DU_AUSHAENGE) return fehler('Du hast schon genug Aushänge am Brett.');
  const a = aushaengen(state, Z, { art, von: URHEBER_SPIELER, was: 'frei', text, reason: 'will im Dorf etwas bekannt machen' });
  return { id: a.id, ereignis: a.ev };
}
export const brettListe = (state) => aktuell(state).map((a) => ({ id: a.id, art: a.art, von: a.von, text: a.text, gelesen: a.gelesen.length }));
export const vereinListe = (state) => (state.zus?.vereine ?? []).map((v) => ({ id: v.id, name: v.name, art: v.art, vorsitz: v.vors, mitglieder: [...v.m], ort: v.ort, tag: v.tag, stunde: v.h, kasse: v.kasse, du: v.m.includes(URHEBER_SPIELER) }));
