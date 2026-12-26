// Spielstand als Text. Die Versionsnummer erlaubt späteren Fassungen, alte Stände weiter zu lesen.
import { createMemory, addEpisode } from './memory.js';
import { initPlanFields } from './plans.js';
import { initLearnFields } from './learning.js';
import { initHobbyFields, assignTalents } from './hobbies.js';
import { initInfluenceFields } from './influence.js';
import { initInnerFields } from './inner.js';
import { createRelations, getRelation } from './relations.js';
import { initRuf, syncChronik } from './village.js';
import { initEconomy } from './economy.js';
import { initMacht } from './macht.js';
import { initGlaube } from './glaube.js';
import { initRecht } from './recht.js';
import { initGeheimnis } from './geheimnis.js';
import { initLeben } from './lebenslauf.js';
import { initGesundheit } from './gesundheit.js';
import { initBeruf } from './beruf.js';
import { initTier } from './tier.js';
import { initKultur } from './kultur.js';
import { initDorf } from './dorffrage.js';
import { initTraum } from './traum.js';
import { initMenschlich } from './menschlich.js';
import { initMenschlich2 } from './menschlich2.js';
import { initRausch } from './rausch.js';
import { initSprache } from './sprache/kontext.js';
import { initGehirn } from './gehirn/index.js';
import { initMenschlich3 } from './menschlich3.js';
import { initWeltteile } from './weltteile.js';
import { initJahr } from './jahr.js';
import { initWissen } from './wissen.js';
import { initLebenslauf } from './leben-basis.js';
import { initStimmen } from './stimmen-basis.js';
import { initFeinheiten } from './fein-basis.js';
import { initZusammen } from './zus-basis.js';
import { initVertiefung1 } from './v1-basis.js';
import { initVertiefung2 } from './v2-basis.js';
import { initVertiefung3 } from './v3-basis.js';
import { initErwachen } from './erw-basis.js';
import { initTiefe } from './tief-basis.js';
import { initWelt } from './welt-grund.js';

export const SAVE_FORMAT = 'freeTheNpcs';
export const SAVE_VERSION = 35; // 35 brachte die Tiefe des Erlebens (settings.tiefe, Präfix tief-),  33 brachte das Erwachen (settings.erwachen, Präfix erw-), 34 die selbst lebende Welt (settings.welt, Präfix welt-)

export function serialize(state) {
  return JSON.stringify({ format: SAVE_FORMAT, version: SAVE_VERSION, state });
}

export function deserialize(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Der Spielstand ist kein lesbarer Text.');
  }
  if (!data || data.format !== SAVE_FORMAT) throw new Error('Das ist kein Spielstand von freeTheNpcs.');
  if (!Number.isInteger(data.version) || data.version < 1) throw new Error('Der Spielstand hat keine gültige Versionsnummer.');
  if (data.version > SAVE_VERSION) throw new Error('Der Spielstand stammt aus einer neueren Fassung.');
  const state = migrate(data.state, data.version);
  if (!state || !Array.isArray(state.npcs) || !Array.isArray(state.events)) {
    throw new Error('Der Spielstand ist unvollständig.');
  }
  if (data.version < 12) {
    // Fassung 12 brachte Lebensläufe: Alter, Liebe (love 0), Familie, Paare, Verstorbene; Alter wird aus dem zweiten Zufallsstrom vergeben.
    for (const n of state.npcs) for (const r of Object.values(n.rel ?? {})) r.love ??= 0;
    initLeben(state);
  }
  if (data.version < 13) {
    // Fassung 13 brachte Kultur, Dorffragen und Träume: keine Stücke, keine offene Frage, noch nichts beschlossen, noch kein Traum.
    initKultur(state); initDorf(state); initTraum(state);
  }
  if (data.version < 14) {
    // Fassung 14 brachte Gesundheit, Berufe und Tiere: alle starten gesund, mit einer Stelle und ohne Tier (Zufall aus dem zweiten Strom).
    initGesundheit(state); initBeruf(state); initTier(state);
  }
  if (data.version < 15) {
    // Fassung 15 brachte Du als Bewohner: alte Stände zeigen dich als Besucher.
    state.du ??= null;
  }
  if (data.version < 16) {
    // Fassung 16 brachte fehlbare Erinnerung, innere Widersprüche und Selbstbild: Merkfähigkeit (zweiter Strom), Selbstbild aus dem Charakter, keine Fassungen, kein Zwiespalt.
    initMenschlich(state);
  }
  if (data.version < 17) {
    // Fassung 17 brachte den Sprachkern: leeres Gesprächsgedächtnis, Einstellung „reich“ (kein Zufall nötig).
    initSprache(state);
  }
  if (data.version < 18) {
    // Fassung 18 brachte Wetter, Tagesform, Eigenheiten, Vermutungen und Launen: Wetter bewölkt oder sonnig, 2 bis 3 Eigenheiten, noch keine Vermutungen (Zufall aus dem zweiten Strom).
    initMenschlich2(state);
  }
  if (data.version < 19) {
    // Fassung 19 brachte Rauschmittel: Einstellung (an), Neigungen aus dem Namen, nichts genommen, keine Herstellung (ohne Zufallszahlen).
    initRausch(state);
  }
  if (data.version < 20) {
    // Fassung 20 brachte das lernende Gehirn: alte Stände bekommen ein frisches, ungelerntes Gehirn (entsteht bei der ersten Entscheidung).
    initGehirn(state);
  }
  if (data.version < 21) {
    // Fassung 21 brachte Menschlicher, Teil 3 (Zeit ohne dich, Vermissen und Groll, Prägung, Krisen, Rollen): Einstellung „an“ (eine vorhandene bleibt), Prägung aus Wesen und Lebenslauf, keine Altlasten (ohne Zufallszahlen).
    initMenschlich3(state);
  }
  if (data.version < 22) {
    // Fassung 22 brachte Menschlicher, Teil 3b (Freundeskreise und Außenseiter, eigene Werke, Neugier, Patzer im Gespräch, Langzeit-Wandel): keine Kreise, keine Werke, keine Fragen, eine erste Momentaufnahme je Bewohner (ohne Zufallszahlen).
    initMenschlich3(state);
  }
  if (data.version < 23) {
    // Fassung 23 brachte Dinge in der Welt, Sehen und Hören und Körpergefühl: beide Schalter 'an' (ein vorhandener bleibt), Startdinge an den Orten, noch keine Erfahrung (ohne Zufallszahlen).
    initWeltteile(state);
  }
  if (data.version < 24) {
    // Fassung 24 brachte den Jahreslauf (Jahreszeiten, Natur und Vorräte, Feiertage, Bauen): Schalter 'an' (ein vorhandener bleibt); Natur, Dorf-Zustand und Vorräte entstehen beim ersten Schritt (ohne Zufallszahlen aus dem Haupt-Strom).
    initJahr(state);
  }
  if (data.version < 25) {
    // Fassung 25 brachte Wissen und Werke (Nachbardorf, Bücher und Schule, Kunstwerke, Vorbilder): Schalter 'an' (ein vorhandener bleibt); der Dorf-Zustand entsteht beim ersten Schritt aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initWissen(state);
  }
  if (data.version < 26) {
    // Fassung 26 brachte den Lebenslauf 12c (Humor und Spitznamen, Charakterwandel, Tod und Erbe, Rückblick, Regie): Schalter lebenslauf und tod gelten 'an' (ein fehlender Schlüssel ist 'an', ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 60 Tagen (ohne Zufallszahlen aus dem Haupt-Strom).
    initLebenslauf(state);
  }
  if (data.version < 27) {
    // Fassung 27 brachte Etappe 13a (Gruppengespräche, Mithören, Briefe und Zettel, Körpersprache): Schalter stimmen gilt 'an' (ein fehlender Schlüssel ist 'an', ein vorhandener bleibt; es wird nichts geschrieben); Gehörtes, Gruppen und Post entstehen nach 60 Tagen (ohne Zufallszahlen aus dem Haupt-Strom).
    initStimmen(state);
  }
  if (data.version < 28) {
    // Fassung 28 brachte die Feinheiten 13b (feste Gewohnheiten, Andenken, Gewissen, Wettbewerbe, weitere Spieler): Schalter feinheiten gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 60 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom), weitere Spieler erst mit dem ersten Gast.
    initFeinheiten(state);
  }
  if (data.version < 29) {
    // Fassung 29 brachte das Zusammenleben 14a (Vereine, Nachbarschaftshilfe, Rivalitäten, Schwarzes Brett, Rollen im Freundeskreis, Besuche, Jung und Alt, Stammtisch, Dorfdienste, Willkommen): Schalter zusammen gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 76 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initZusammen(state);
  }
  if (data.version < 30) {
    // Fassung 30 brachte die Vertiefungen 14b (Gesprächsführung, Erinnerung, Lernwege, Beziehungen, Meisterschaft, Dorfwissen): Schalter vertiefung1 gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 60 Tagen aus dem eigenen Strom.
    initVertiefung1(state);
  }
  if (data.version < 31) {
    // Fassung 31 brachte die Vertiefungen 14c (Taktiken, Innenleben, Geld, Macht, Glaube, Lebenswege, Recht, Kultur): Schalter vertiefung2 gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 60 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initVertiefung2(state);
  }
  if (data.version < 32) {
    // Fassung 32 brachte die Vertiefungen 14d (Unglücke, Dorfgeheimnis, Mode, Museum, Ausflüge, Orte mit Geschichte, Tagebücher, Beziehungskarte, Feinheiten der Sprache): Schalter vertiefung3 gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 76 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initVertiefung3(state);
  }
  if (data.version < 33) {
    // Fassung 33 brachte das Erwachen (Etappe 15: Routinebruch, Ursachenkette je Stufe, Ermutigung, Fragen über die eigene Welt, Messlatte): Schalter erwachen gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 76 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initErwachen(state);
  }
  if (data.version < 34) {
    // Fassung 34 brachte die selbst lebende Welt (Etappe 16: benannte Jahre, Namen für Bauwerke, Trost und Spott nach dem Scheitern, unbeabsichtigte Folgen, Modi und Zuschauen): Schalter welt gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 76 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initWelt(state);
  }
  if (data.version < 35) {
    // Fassung 35 brachte die Tiefe des Erlebens (Etappe 16: Rhythmus, Haltungen, Tabus, Einsamkeit, Kunst, Sprache, Abschied von dir): Schalter tiefe gilt 'an' (ein vorhandener bleibt; es wird nichts geschrieben); alles Weitere entsteht beim ersten Schritt nach 76 Tagen aus dem eigenen Strom (ohne Zufallszahlen aus dem Haupt-Strom).
    initTiefe(state);
  }
  return state;
}

// Baut ältere Spielstände auf die heutige Form um.
function migrate(state, version) {
  if (!state || !Array.isArray(state.npcs)) return state;
  if (version < 2) {
    // Fassung 1 kannte nur eine Meinung über den Spieler und sechs Notizen. Daraus werden Beziehung und Gedächtnis.
    for (const n of state.npcs) {
      n.mem = createMemory(); n.rel = createRelations(); n.lastMet = {}; n.stageNoted = {}; n.pull = {};
      if (n.opinion) getRelation(n.rel, 'Du').affection = Math.max(-100, Math.min(100, n.opinion));
      for (const m of [...(n.memory || [])].reverse()) {
        addEpisode(n.mem, { t: m.t, who: ['Du'], text: m.txt, kind: 'erinnerung', event: m.event ?? null });
      }
      delete n.opinion; delete n.memory;
    }
  }
  if (version < 3) {
    // Fassung 3 brachte Vorhaben und Besitz.
    state.plans ??= []; state.planSeq ??= 0; state.planStats ??= {};
    for (const n of state.npcs) initPlanFields(n);
  }
  if (version < 4) {
    // Fassung 4 brachte Lektionen.
    for (const n of state.npcs) initLearnFields(n);
  }
  if (version < 5) {
    // Fassung 5 brachte Hobbys und Können; Talente werden für alte Stände nachträglich ausgelost.
    for (const n of state.npcs) { initHobbyFields(n); if (!Object.keys(n.talent).length) assignTalents(state, n); }
  }
  if (version < 6) {
    // Fassung 6 brachte Haltungen, Stimmung und Vorbilder; die Haltungen werden aus dem Charakter abgeleitet.
    for (const n of state.npcs) initInfluenceFields(state, n);
  }
  if (version < 7) {
    // Fassung 7 brachte Gefühle, Ziele und Tagesablauf; alte Stände starten gelassen, ohne Ziel und ohne Gewohnheiten.
    state.goalStats ??= {}; state.feelStats ??= {};
    for (const n of state.npcs) initInnerFields(n);
  }
  if (version < 8) {
    // Fassung 8 brachte Ruf, Tauschen, Feste und die Dorfchronik; alte Stände starten mit unbeschriebenem Ruf, die Chronik wird aus dem Protokoll nachgetragen.
    state.chronik = []; state.chronikLast = 0; state.chronikGifts = {}; state.villageStats ??= {};
    initRuf(state);
    for (const n of state.npcs) { n.items ??= []; n.tauschAt ??= {}; }
    syncChronik(state);
  }
  if (version < 9) {
    // Fassung 9 brachte Geld und Handel: keine Schulden, leere Zähler, kein Wissen über Vorlieben, kein Nebenverdienst.
    initEconomy(state);
  }
  if (version < 10) {
    // Fassung 10 brachte Macht und Glaube: kein Amt, keine Wahl, leere Kasse, keine Glauben; Bewohner starten ohne Unterstützer und ohne Glauben.
    initMacht(state); initGlaube(state);
  }
  if (version < 11) {
    // Fassung 11 brachte Regeln und Geheimnisse: keine Regeln, keine Geheimnisse, keine Lügen; Bewohner starten mit leerem Gewissen.
    initRecht(state); initGeheimnis(state);
  }
  return state;
}
