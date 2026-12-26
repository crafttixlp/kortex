// Erwachen (Etappe 15): Ermutigung und Ansteckung. Ein Bewohner, der selbst aus der Routine herausgewachsen ist (belegte Stufe ab 2 oder mindestens drei Belege), kann einen Freund mit weniger Belegen
// im Gespräch zu etwas Neuem ermutigen (erw-talk.js). Wagt der Freund daraufhin innerhalb von 5 Tagen wirklich etwas Neues (ein Routinebruch, ein neues Hobby, ein eigener Einfall),
// entsteht ein Ereignis mit der Ermutigung als Ursache. So verbreitet sich Eigenständigkeit über Gespräche und Vorbilder, Beleg für Beleg, nie durch Ansteckung ohne Ursache.
import { emit } from './events.js';
import { adjust } from './relations.js';
import { isKind } from './leben.js';
import { erwStat, bewahre, ne, npcByName, sortiert, tagVon, lebendig, STELL, DAY } from './erw-basis.js';
import { beleg } from './erw-spur.js';

const NEU = new Set(['hobby', 'einfall', 'dinge-probiert', 'vorhaben-gegruendet', 'verein-beitritt', 'routine-bruch']);

// Nach dem Gespräch (erw-talk.js): der Zuhörer ist ermutigt worden
export function ermutigt(state, S, L, cause) {
  const id = emit(state, { type: 'erw-ermutigt', actor: S.name, about: L.name, cause: cause ?? S.lastActionEvent ?? null, reason: `hat selbst Neues erlebt und will ${L.name} ermutigen, auch etwas Neues zu wagen`, text: `${S.name} ermutigt ${L.name}, etwas Neues zu wagen` });
  const c = ne(L); if (c.erm) bewahre(state, c.erm.ev, false); c.erm = { von: S.name, t: Math.round(state.t), ev: id }; bewahre(state, id); // bis zum Wagnis oder Fristende bewahrt
  adjust(L.rel, S.name, { familiarity: 0.5, trust: 0.3 }, state.t); adjust(S.rel, L.name, { familiarity: 0.3 }, state.t);
  beleg(state, L, 'gespraech', id, `von ${S.name} ermutigt`); beleg(state, S, 'anstoss', id, `${L.name} ermutigt`); erwStat(state, 'ermutigt');
  return id;
}
// Einmal pro Nacht: hat der Ermutigte etwas Neues gewagt?
export function wagtNacht(state) {
  for (const n of sortiert(state)) {
    const c = n.erw, m = c?.erm; if (!m) continue;
    if (!lebendig(n) || isKind(n) || state.t - m.t > STELL.ermutigen.frist * DAY) { bewahre(state, m.ev, false); delete c.erm; continue; }
    const e = [...state.events].reverse().find((x) => x.t > m.t && x.actor === n.name && NEU.has(x.type) && !/verloren/.test(x.text)); if (!e) continue;
    const von = npcByName(state, m.von);
    const id = emit(state, { type: 'erw-wagt', actor: n.name, about: m.von, cause: m.ev, reason: `wurde von ${m.von} ermutigt und hat etwas Neues gewagt (${e.text})`, text: `${n.name} wagt etwas Neues, nachdem ${m.von} dazu ermutigt hat` });
    beleg(state, n, 'ermutigung', id, `Neues gewagt: ${e.text}`); if (von) beleg(state, von, 'anstoss', id, `${n.name} hat sich etwas getraut`);
    adjust(n.rel, m.von, { affection: 0.8 }, state.t); bewahre(state, id); bewahre(state, m.ev, false); delete c.erm; erwStat(state, 'wagt');
  }
  void tagVon;
}
