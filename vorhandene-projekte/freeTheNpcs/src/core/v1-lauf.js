// Vertiefungen Teil 1 (14b): der gemeinsame Einstieg für sim.js, social.js, save.js und die Brücke.
// Gesprächsführung (v1-gespraech.js), Erinnerung (v1-erinnerung.js), Lernwege (v1-lernen.js), Beziehungen (v1-beziehung.js), Meister (v1-meister.js), Wissen im Dorf (v1-dorf.js),
// Gesprächsstoff (v1-talk.js), Hilfen für den Spieler (v1-hilfen.js).
// Bei settings.vertiefung1 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall.
import { v1Aktiv, v1Zustand, v1Stat, vn } from './v1-basis.js';
import { dist } from './world.js';
import { gespraechsZiele, gespraechUnterbrochen, gedankenAnhaengen, selbstgespraechTakt, describeGespraech } from './v1-gespraech.js';
import { erinnerungDaily, ausloeserTakt, erinnernAuffrischen, selbstTat, describeErinnerung } from './v1-erinnerung.js';
import { lernenDaily, stimmungTakt, geschichteLernen, describeLernen } from './v1-lernen.js';
import { beziehungDaily, ritualTakt, versoehnungTakt, versoehnungGespraech, ersterEindruck, describeBeziehung } from './v1-beziehung.js';
import { meisterDaily, vorhabenAbsprache, describeMeister } from './v1-meister.js';
import { dorfDaily, describeDorf } from './v1-dorf.js';
import { protokollMerken } from './v1-hilfen.js';

export { v1An, initVertiefung1 } from './v1-basis.js';
// Einmal pro Nacht (sim.js), als Letztes, erst nach der Eingewöhnung von 60 Tagen
export function v1Daily(state) {
  if (!v1Aktiv(state)) return;
  v1Zustand(state);
  erinnerungDaily(state); lernenDaily(state); beziehungDaily(state); meisterDaily(state); dorfDaily(state);
}
// Jede Spielminute aufgerufen, rechnet aber nur alle 30 Spielminuten
export function v1Step(state) {
  if (!v1Aktiv(state)) return;
  const V = v1Zustand(state), halb = Math.floor(state.t / 30);
  if (V.halb === halb) return;
  V.halb = halb;
  selbstgespraechTakt(state); ausloeserTakt(state); stimmungTakt(state); ritualTakt(state); versoehnungTakt(state);
}
// Nach einem Gespräch zweier Bewohner (social.js talk): Ziele, Unterbrechung, Gedanken, Auffrischen, Lernen aus Geschichten, erster Eindruck, Versöhnung, Vorhaben
export function v1NachGespraech(state, rec, a, b) {
  if (!v1Aktiv(state) || !state.v1) return;
  const echt = (rec.turns ?? []).filter((t) => !t.antwort);
  gespraechsZiele(state, rec, a, b); gespraechUnterbrochen(state, rec, a, b); gedankenAnhaengen(state, rec);
  for (const t of echt) {
    const S = t.speaker === a.name ? a : b, L = S === a ? b : a, tp = t.topic ?? {};
    if (t.intent === 'erinnerung' && tp.text) erinnernAuffrischen(state, S, L, tp);
    geschichteLernen(state, S, L, tp, rec.event ?? null);
    if (t.intent === 'spott' && state.t - (vn(S).tatT ?? -Infinity) >= 1440) { vn(S).tatT = Math.round(state.t); selbstTat(state, S, 'spott', L.name, rec.event ?? null); }
  }
  ersterEindruck(state, rec, a, b); versoehnungGespraech(state, rec, a, b); vorhabenAbsprache(state, rec, a, b);
  protokollMerken(state, rec, a, b, dist);
  v1Stat(state, 'gespraeche');
}
// Anzeige für den Inspektor
export const describeV1 = (state, n) => (v1Aktiv(state) && n.v1 ? [...describeGespraech(n), ...describeErinnerung(n), ...describeLernen(state, n), ...describeBeziehung(state, n), ...describeMeister(state, n), ...describeDorf(n)] : []);
