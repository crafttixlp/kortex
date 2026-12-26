// Die Simulation: Bedürfnisse, Entscheidungen und Begegnungen der Bewohner.
// Rechnet ohne Darstellung, damit dieselbe Welt später in 2D, in 3D oder ganz ohne Bild laufen kann.
// Der gesamte Zustand ist reines JSON und lässt sich deshalb speichern und wieder laden.
// Dies ist der öffentliche Einstieg; die Teile liegen in util, npcs, actions, step, social, hobbyplay,
// lessons, planning, player und night.
import { lebhaft } from './dorfleben.js';
import { startStellen } from './beruf.js';
import { emit, URHEBER_NATUR } from './events.js';
import { stepNpc } from './step.js';
import { stepPlans } from './planning.js';
import { decide } from './actions.js';
import { nightly } from './night.js';
import { syncChronik } from './village.js';
import { settleDebts } from './leihe.js';
import { handelDaily } from './handel.js';
import { stepMacht, machtDaily } from './amt.js';
import { stepGlaube, glaubeDaily } from './glaube.js';
import { rechtDaily, stepRecht } from './verstoss.js';
import { geheimDaily } from './geheimnis.js';
import { stepGeheimnis } from './luege.js';
import { lebenDaily } from './lebenslauf.js';
import { gesundheitDaily, stepGesundheit } from './gesundheit.js';
import { berufDaily, stepBeruf } from './beruf.js';
import { tierDaily, stepTier } from './tier.js';
import { kulturDaily } from './kultur.js';
import { dorfDaily, stepDorf } from './dorffrage.js';
import { stepDu, duDaily } from './du.js';
import { menschlich2Daily, menschlich2Step } from './menschlich2.js';
import { stepRausch, rauschDaily } from './rausch.js';
import { menschlich3Daily, menschlich3Step } from './menschlich3.js';
import { erfindenAn, erfindenDaily, erfindungenEintragen } from './erfinden.js';
import { entdeckenTakt, entdeckenTag } from './entdecken/index.js';
import { weltteileStep, weltteileDaily } from './weltteile.js';
import { jahrDaily, jahrStep } from './jahr.js';
import { wissenDaily, wissenStep } from './wissen.js';
import { lebenslaufDaily } from './leben-lauf.js';
import { feinheitenDaily, feinheitenStep } from './fein-lauf.js';
import { vertiefung2Daily } from './v2-lauf.js';
import { vertiefung3Daily } from './v3-lauf.js';
import { erwachenDaily } from './erw-lauf.js';
import { tiefeDaily } from './tief-lauf.js';
import { weltDaily } from './welt-lauf.js';
import { v1Daily, v1Step } from './v1-lauf.js';
import { zusammenDaily, zusammenStep } from './zus-lauf.js';
import { stimmenDaily, stimmenStep } from './stimmen.js';

export { PLAYER, opinionOf } from './util.js';
export { describeWelt } from './weltteile.js';
export { createState } from './npcs.js';
export { NEED_LABELS, ACTIONS, score, decide } from './actions.js';
export { nearestNpc, PLAYER_INTENTS, PLAYER_INTENT_LABELS, playerSay, interact, movePlayer } from './player.js';

// Lässt die Welt um dm Spielminuten weiterlaufen.
export function advance(state, dm) {
  if (lebhaft(state) && !state.beruf?.start) startStellen(state); // lebhaft: jeder wählt die passende Stelle
  if (erfindenAn(state)) erfindungenEintragen(state); // Erfindungen als Tätigkeiten bekannt machen (auch nach dem Laden)
  while (dm > 0) {
    const s = Math.min(dm, 1);
    const dayBefore = Math.floor(state.t / 1440);
    state.t += s;
    if (Math.floor(state.t / 1440) !== dayBefore) {
      emit(state, { type: 'tagesbeginn', actor: URHEBER_NATUR, reason: 'ein neuer Tag bricht an', text: 'Ein neuer Tag in Kleinfeld beginnt.' });
      jahrDaily(state); // Jahreslauf: Jahreszeit, Natur, Vorräte, Feiertage, Bauen (vor dem Wetter, das die Jahreszeit färbt)
      wissenDaily(state); // Wissen und Werke: Haltung zum Nachbardorf, Bücher, Schule, Kunstwerke, Vorbilder (wissen.js; nur bei settings.wissen nicht 'aus')
      menschlich2Daily(state); // Wetter, Tagesform, Eigenheiten, Vermutungen, Launen (vor der Nacht: ihre Erinnerungen werden danach verdichtet)
      for (const n of state.npcs) nightly(state, n);
      settleDebts(state); handelDaily(state); // Schulden und Handel einmal am Tag
      machtDaily(state); glaubeDaily(state); // Amtszeit, Kasse und Glaube einmal pro Nacht
      rechtDaily(state); geheimDaily(state); // Regeln, Folgen, Geheimnisse einmal pro Nacht
      lebenDaily(state); // Alter, Liebe, Familie, Abschied und Zuzug einmal pro Nacht
      gesundheitDaily(state); berufDaily(state); tierDaily(state); // Gesundheit, Karriere und Tiere einmal pro Nacht
      kulturDaily(state); dorfDaily(state); // Kultur und Dorffragen einmal pro Nacht
      if (erfindenAn(state)) erfindenDaily(state); // Erfindungen: Lust, Erfinden, Verblassen (erfinden.js)
      entdeckenTag(state); // Offenes Entdecken: Vergessen, Dorfwissen, Können erweitern (entdecken/)
      rauschDaily(state); // Gewöhnung, Abhängigkeit, Herstellung und Begleitung einmal pro Nacht
      if (state.du) duDaily(state); // du als Bewohner: Schulden, Fälle, Amt
      weltteileDaily(state); // Dinge, Sehen und Hören, Körpergefühl: Abgelaufenes aufräumen
      lebenslaufDaily(state); // Lebenslauf 12c: Spitznamen und Charakterwandel (nach allem anderen, damit die Erlebnisse dieser Nacht schon zählen)
      stimmenDaily(state); // Etappe 13a: Zettel schreiben (aus Anlässen des Tages), Gehörtes aufräumen (stimmen.js)
      menschlich3Daily(state); // Groll, Vermissen, Prägung, Krisen: als Letztes, damit Tod, Trennung und Kündigung dieser Nacht schon zählen
      vertiefung2Daily(state); // Vertiefungen 14c: Taktiken, Innenleben, Geld, Macht, Glaube, Lebenswege, Recht, Kultur (v2-lauf.js; nur bei settings.vertiefung2 nicht 'aus', erst nach 60 Tagen)
      v1Daily(state); // Vertiefungen 14b: Erinnerung, Lernen, Beziehung, Meisterschaft, Dorfwissen (v1-lauf.js; nur bei settings.vertiefung1 nicht 'aus', erst nach 60 Tagen)
      zusammenDaily(state); // Zusammenleben 14a: Vereine, Hilfe, Rivalitäten, Schwarzes Brett, Rollen, Jung und Alt, Willkommen (zus-lauf.js; nur bei settings.zusammen nicht 'aus', erst nach 76 Tagen)
      feinheitenDaily(state); // Feinheiten 13b: Gewohnheiten, Andenken, Gewissen, Wettbewerbe (fein-lauf.js; nur bei settings.feinheiten nicht 'aus', erst nach 60 Tagen)
      vertiefung3Daily(state); // Vertiefungen 14d: Unglücke, Dorfgeheimnis, Mode, Museum, Ausflüge, Tagebücher, Beziehungskarte, Sprache (v3-lauf.js; nur bei settings.vertiefung3 nicht 'aus', erst nach 76 Tagen)
      erwachenDaily(state); // Erwachen (Etappe 15): Routinebruch, Erlebnisse, Ermutigung, Fragen über die eigene Welt, belegte Stufen (erw-lauf.js; nur bei settings.erwachen nicht 'aus', erst nach 76 Tagen)
      tiefeDaily(state); // Etappe 16: Tiefe des Erlebens (tief-lauf.js; nur bei settings.tiefe nicht 'aus', erst nach 76 Tagen): Rhythmus, Haltungen, Tabus, Einsamkeit, Kunst, Sprache, Abschied
      weltDaily(state); // Etappe 16: benannte Jahre, Namen für Bauwerke, Trost und Spott, unbeabsichtigte Folgen (welt-lauf.js; nur bei settings.welt nicht 'aus', erst nach 76 Tagen)
    }
    for (const n of state.npcs) if (!n.reise) stepNpc(state, n, s); // wer im Nachbardorf ist (n.reise), steht nicht im Dorf
    stepPlans(state); stepMacht(state); stepGlaube(state); stepRecht(state); stepGeheimnis(state); stepDorf(state);
    stepGesundheit(state); stepBeruf(state); stepTier(state); // stündlich: Erschöpfung, Arbeitsstunden, Tiere
    stepRausch(state); // stündlich: Rausch, Entzug und die Frage, wer zugreift
    if (state.du) stepDu(state, s); // du als Bewohner: Bedürfnisse, Hilfe, Wahl
    menschlich2Step(state, s); // Schlaf und Stunden zählen, stündlich Eigenheiten und Sichtbares
    menschlich3Step(state); // stündlich: wer wen gesehen hat, wer in der Krise Beistand bekommt
    jahrStep(state); // Jahreslauf: Feuer, Ernten, Bitten um Vorrat, erster Schnee (jahr.js)
    wissenStep(state); // Reisende kommen zurück, stündlich neue Reisen ins Nachbardorf (wissen.js)
    weltteileStep(state); // alle 5 Spielminuten: Sehen und Hören, Körpergefühl, Dinge nutzen (weltteile.js)
    stimmenStep(state); // Etappe 13a: Zettel am Morgen zustellen (stimmen.js)
    entdeckenTakt(state); // stündlich: Erfahrungen aufnehmen, üben (entdecken/; nur bei settings.entdecken 'an')
    v1Step(state); // alle 30 Spielminuten: Selbstgespräche, Auslöser, Stimmung, Rituale, Versöhnung (v1-lauf.js)
    zusammenStep(state); // alle 30 Spielminuten: Vereinstermine, Bitten um Hilfe, Aushänge lesen, Sticheln, Besuche, Stammtisch, Dorfdienst (zus-lauf.js)
    feinheitenStep(state); // alle 30 Spielminuten: feste Gewohnheiten, Stammplätze, Wettbewerbstermin, Gäste (fein-lauf.js)
    syncChronik(state); // neue Ereignisse in die Dorfchronik
    state.acc += s;
    if (state.acc >= 2) { state.acc = 0; for (const n of state.npcs) if (!n.reise) decide(state, n); }
    dm -= s;
  }
}
