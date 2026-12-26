// Körper-Färbung von Orten: Wo sich ein Bewohner im Mittel körperlich wohlfühlt (Wärme, Licht, Ruhe) oder unwohl (Nässe, Schmerz, Lärm),
// merkt er sich je Ort, Ding und Tagesstimmung (höchstens 3 Einträge). Daraus entsteht ein Lieblingsort ("am Brunnen in der Abendsonne").
// Das Gehirn färbt Orte schon aus starken Erinnerungen (gehirn/gefuehl.js); starke Körpererlebnisse werden hier Episoden und gelangen so
// ohne zweite Gefühlsfarbe dorthin. Diese Datei hält nur die Körper-Statistik und den Wortlaut.
import { hourOf } from './world.js';
import { wetterArt } from './tagesform.js';
import { ORTE, ortIndex } from './gehirn/erleben.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { naheDinge, findeDing } from './dinge-basis.js';
import { clamp, R2, DAY, zufall01, tagesDeckel } from './welt-basis.js';

const MAX = 3, MIN_BESUCHE = 6; // höchstens 3 Orte je Bewohner (Spielstandgröße)
const BEI = { bank: 'an der Bank', brunnen: 'am Brunnen', ball: 'beim Ball', blumenbeet: 'am Blumenbeet', feuerstelle: 'an der Feuerstelle', drehorgel: 'an der Drehorgel', ofen: 'am Ofen', tisch: 'am Tisch', schreibtisch: 'am Schreibtisch', lagerfeuer: 'am Lagerfeuer' };
const TAG = { Morgensonne: 'in der Morgensonne', Mittagssonne: 'in der Mittagssonne', Abendsonne: 'in der Abendsonne', Regen: 'im Regen', Sturm: 'im Sturm', Nebel: 'im Nebel', Dunkel: 'im Dunkeln', Ruhe: '' };
// Wie der Moment körperlich daherkommt (nach Wetter und Tageszeit)
export function tagStimmung(state, n, K) {
  const art = wetterArt(state), h = hourOf(state.t);
  if (K.licht < 0.2) return 'Dunkel'; if (art === 'regen') return 'Regen'; if (art === 'sturm') return 'Sturm'; if (art === 'nebel') return 'Nebel';
  if (art === 'sonnig' && K.licht >= 0.7) return h < 11 ? 'Morgensonne' : h < 16 ? 'Mittagssonne' : 'Abendsonne';
  return 'Ruhe';
}
// Schlüssel "ort:ding:stimmung" und Wortlaut
export function ortSchluessel(state, n, K) {
  const d = naheDinge(state, n, 45)[0], o = ortIndex(n);
  return `${o}:${d?.id ?? '-'}:${tagStimmung(state, n, K)}`;
}
export function ortText(state, key) {
  const [o, id, tag] = key.split(':'), d = id === '-' ? null : findeDing(state, id);
  const wo = d ? BEI[d.art] ?? `bei ${d.name}` : o === '-1' ? 'draußen' : ORTE[+o];
  return `${wo}${TAG[tag] ? ` ${TAG[tag]}` : ''}`;
}
// Wie wohl tut der Körper dieser Moment (-1..1)
export function koerperWohl(K, drin) {
  return clamp((K.licht - 0.5) * 0.6 * (drin ? 0 : 1) + (K.waerme - 0.5) * 0.8 - K.naesse * 0.5 - K.schmerz * 0.8 - K.laerm * 0.5 - K.enge * 0.4, -1, 1);
}
export function notiereOrt(state, n, K, drin) {
  const O = (K.orte ??= {}), key = ortSchluessel(state, n, K), w = koerperWohl(K, drin) * 100;
  if (!O[key] && Object.keys(O).length >= MAX) { const weg = Object.keys(O).sort((a, b) => O[a][0] - O[b][0] || (a < b ? -1 : 1))[0]; delete O[weg]; }
  const e = (O[key] ??= [0, 0]); e[0] = Math.min(999, e[0] + 1); e[1] = Math.round(e[1] + (w - e[1]) / Math.min(e[0], 20));
  return key;
}
// Lieblingsort: das Beste mit genug Besuchen (oder null)
export function lieblingsort(n) {
  let best = null;
  for (const [k, [anz, w]] of Object.entries(n.koerper?.orte ?? {})) if (anz >= MIN_BESUCHE && w >= 10 && (!best || w > best.w)) best = { key: k, w, anz };
  return best;
}
// Neuer Lieblingsort: einmal ein Ereignis und eine freundliche Erinnerung
export function pruefeLieblingsort(state, n) {
  const K = n.koerper, l = lieblingsort(n); if (!l || K.lo === l.key) return;
  const alt = K.lo && K.orte?.[K.lo]; if (alt && alt[0] >= MIN_BESUCHE && l.w < alt[1] + 15) return; // erst bei deutlich besserem Ort wechseln
  K.lo = l.key; if (zufall01('lieblingsort', n.name, Math.floor(state.t / DAY / 7)) >= 0.5 || !tagesDeckel(state, n, 'lieblingsort')) return; // ein neuer Lieblingsort wird nur gelegentlich Ereignis
  const text = ortText(state, l.key), id = emit(state, { type: 'koerper-lieblingsort', actor: n.name, reason: `fühlt sich ${text} im Mittel am wohlsten (Wohl ${R2(l.w / 100)}, ${l.anz} Besuche)`, text: `${n.name} hat einen Lieblingsplatz gefunden: ${text}` });
  addEpisode(n.mem, { t: state.t, kind: 'koerper', feeling: 30, text: `Am wohlsten fühle ich mich ${text}.`, event: id });
}
