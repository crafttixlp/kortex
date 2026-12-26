// Erwachen (Etappe 15): Fragen über die eigene Welt. Erst ab der belegten Stufe 5 („Vorbild“) kann ein Bewohner anfangen, Fragen über die eigene Lage zu stellen, etwa warum die Tage im Dorf
// so gleichförmig verlaufen. Es sind Fragen, keine Erkenntnisse: das Spiel sagt nichts darüber, was dahinter steckt. Wie ein Bewohner damit umgeht, hängt vom Wesen ab
// (Neugier, Trotz, Angst oder Gelassenheit); wer es hört, kann es weitertragen und sich ein Lager aus Gleichgesinnten bilden. Selten: Stufe 5 braucht 14 Belege aus fünf Arten.
// Zufall nur über festen Hash mit der Startzahl.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { isKind } from './leben.js';
import { aengstlichkeit } from './welt-basis.js';
import { erwStat, h, ne, npcByName, sortiert, tagVon, decke, lebendig, STELL, DAY } from './erw-basis.js';
import { beleg } from './erw-spur.js';

export const FRAGEN = ['warum die Tage im Dorf so gleichförmig verlaufen', 'was hinter dem Rand des Dorfes liegt', 'wer festgelegt hat, was jeder tun soll', 'woher wir wissen, was wir wissen'];
export const UMGANG = { neugier: 'mit Neugier', trotz: 'mit Trotz', angst: 'mit Sorge', gelassen: 'mit Gelassenheit' };
const L = STELL.lage;
export function umgangVon(n) {
  if (n.curious) return 'neugier';
  if (`${n.trait ?? ''}`.includes('grantig')) return 'trotz';
  if (aengstlichkeit(n) >= 0.8) return 'angst';
  return 'gelassen';
}
export function lageNacht(state) {
  const tag = tagVon(state), V = state.erw;
  for (const n of sortiert(state)) {
    const c = n.erw; if (!c || c.stufe < 5 || isKind(n) || !lebendig(n)) continue;
    if (state.t - (c.lageT ?? -Infinity) < L.pause * DAY || h(state, 'lage', tag, n.name) >= L.pro) continue;
    c.lageT = state.t;
    const frage = FRAGEN[Math.floor(h(state, 'lage-f', tag, n.name) * FRAGEN.length)], umgang = umgangVon(n), letzter = [...c.b].reverse().find((b) => b.ev != null);
    const id = emit(state, { type: 'erw-weltfrage', actor: n.name, cause: letzter?.ev ?? n.lastActionEvent ?? null, reason: `stellt sich die Frage, ${frage}, und geht damit ${UMGANG[umgang]} um`, text: `${n.name} fragt sich, ${frage}` });
    V.fragen.push({ ev: id, wer: n.name, tag, frage, umgang, kennen: [n.name] }); decke(V.fragen, STELL.verlauf); erwStat(state, 'weltfrage'); c.frage = { ev: id, frage, umgang, tag };
  }
}
// Im Gespräch (erw-talk.js): ein Freund hört die Frage mit
export function weltfrageHoeren(state, S, Li, cause) {
  const V = state.erw, f = V.fragen.find((x) => x.wer === S.name && !x.kennen.includes(Li.name)); if (!f) return null;
  f.kennen.push(Li.name); decke(f.kennen, 8);
  const id = emit(state, { type: 'erw-weltfrage-gehoert', actor: Li.name, about: S.name, cause: f.ev ?? cause ?? null, reason: `hat von ${S.name} die Frage gehört, ${f.frage}, und denkt ${UMGANG[umgangVon(Li)]} darüber nach`, text: `${Li.name} hört ${S.name} zu, wenn es um die Frage geht, ${f.frage}` });
  adjust(Li.rel, S.name, { familiarity: 0.5 }, state.t); adjust(S.rel, Li.name, { familiarity: 0.5 }, state.t); beleg(state, Li, 'gespraech', id, `Weltfrage von ${S.name} gehört`); erwStat(state, 'weltfrageGehoert');
  return id;
}
// Abfrage: die Fragen im Dorf und die Lager (wer geht wie damit um)
export function weltfragen(state) {
  const V = state.erw; if (!V) return { fragen: [], lager: {} };
  const lager = {}; for (const n of state.npcs) { const f = n.erw?.frage; if (f) (lager[f.umgang] ??= []).push(n.name); }
  return { fragen: V.fragen.map((f) => ({ ev: f.ev, wer: f.wer, tag: f.tag, frage: f.frage, umgang: f.umgang, kennen: [...f.kennen] })), lager };
}
void peekRelation; void npcByName; void ne;
