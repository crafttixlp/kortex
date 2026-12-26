// Jung und Alt (14a): Jüngere (bis 32) sind neugieriger und regelkritischer, Ältere (ab 55) erfahrener und beständiger. Daraus entsteht Reibung über Bräuche und Regeln
// (ein Jüngerer findet etwas überholt und sagt es offen), aber auch Weitergabe von Wissen (ein Älterer, der ein Hobby gut kann, gibt es an einen Jüngeren weiter, über den
// bestehenden Weg teach in hobbies.js). Wie die Reibung ausgeht, hängt vom Verhältnis der Generationen ab; ein gutes Verhältnis (state.zus.gen.v) macht das Dorf stabil
// (es fließt in den Zusammenhalt ein, zus-basis.js). Schon vorhanden und nicht doppelt gebaut: Schule und Vorbilder (wissen.js), Lernen bei Eltern (leben.js).
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { teach, activity } from './hobbies.js';
import { lehreFaktor, erwachsen } from './leben.js';
import { activeRules, RULE_KINDS } from './recht.js';
import { zusZustand, zusStat, zufall01, aff, tagVon, sortiert, zn, DAY } from './zus-basis.js';

export const JUNG_BIS = 32, ALT_AB = 55, REIB_P = 0.04, WEITER_P = 0.06, WEITER_PAUSE = 6 * DAY, VERSTAENDNIS_AB = 25;
export const jung = (n) => erwachsen(n) && (n.age ?? 30) <= JUNG_BIS && !n.reise;
export const alt = (n) => (n.age ?? 30) >= ALT_AB && !n.reise;
export const generation = (n) => (jung(n) ? 'jung' : alt(n) ? 'alt' : 'mittel');
export const HALTUNG = { jung: 'neugierig und regelkritisch', alt: 'erfahren und beständig', mittel: 'ausgleichend' };
const skill = (n, art) => n.hobbies?.[art]?.skill ?? 0;
const mittel = (a, b) => (aff(a, b) + aff(b, a)) / 2;

// Das Thema der Reibung: eine geltende Dorfregel, sonst ein Brauch aus der Dorfkultur
function thema(state, J, A, tag) {
  const regeln = activeRules(state).filter((r) => RULE_KINDS[r.kind]), braeuche = (state.kultur?.items ?? []).filter((it) => it.kind === 'brauch' && it.known.includes(A.name));
  const i = Math.floor(zufall01('zus-rt', J.name, A.name, tag) * (regeln.length + braeuche.length));
  if (i < regeln.length) return { art: 'regel', label: RULE_KINDS[regeln[i].kind].label, text: `die Dorfregel „${RULE_KINDS[regeln[i].kind].label}“` };
  if (braeuche.length) { const b = braeuche[i - regeln.length]; return { art: 'brauch', label: b.text, text: `den Brauch „${b.text}“` }; }
  return null;
}
export function altDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  const tag = tagVon(state), ju = sortiert(state).filter(jung), al = sortiert(state).filter(alt);
  if (!ju.length || !al.length) { Z.gen = { v: 0, t: Math.round(state.t) }; return; }
  let s = 0, k = 0; for (const j of ju) for (const a of al) { s += mittel(j, a); k++; }
  Z.gen = { v: Math.round(s / k), t: Math.round(state.t) };
  let gebracht = false;
  for (const J of ju) for (const A of al) {
    if (gebracht) break;
    if (aff(J, A) < -60 || (J.rel?.[A.name]?.familiarity ?? 0) < 10 || zufall01('zus-reib', J.name, A.name, tag) >= REIB_P * (Z.gen.v >= 20 ? 0.6 : 1.3)) continue;
    const t = thema(state, J, A, tag); if (!t) continue;
    gebracht = true; reibung(state, J, A, t);
  }
  let gegeben = false;
  for (const A of al) {
    if (gegeben || state.t - (zn(A).weitergabeT ?? -Infinity) < WEITER_PAUSE) continue;
    const art = Object.keys(A.hobbies ?? {}).filter((x) => activity(x) && skill(A, x) >= 50).sort((x, y) => skill(A, y) - skill(A, x) || (x < y ? -1 : 1))[0]; if (!art) continue;
    for (const J of ju) {
      if (skill(J, art) > skill(A, art) - 15 || aff(J, A) < 0 || aff(A, J) < 0 || !(J.curious || (J.hobbies?.[art]?.liking ?? 0) >= 0) || zufall01('zus-weiter', A.name, J.name, tag) >= WEITER_P * lehreFaktor(A)) continue;
      gegeben = true; weitergabe(state, A, J, art); break;
    }
  }
}
function reibung(state, J, A, t) {
  const v = mittel(J, A);
  const ev = emit(state, { type: 'generation-reibung', actor: J.name, about: A.name, cause: J.lastActionEvent ?? null, reason: `ist jung, neugierig und regelkritisch, findet ${t.text} überholt und sagt das ${A.name} offen, obwohl ${A.name} viele Jahre mehr erlebt hat`, text: `${J.name} und ${A.name} geraten über ${t.text} aneinander` });
  zusStat(state, 'generationReibung');
  addEpisode(J.mem, { t: state.t, who: [A.name], kind: 'generation', feeling: -4, importance: 3, event: ev, text: `Ich habe mit ${A.name} über ${t.text} gestritten.` });
  addEpisode(A.mem, { t: state.t, who: [J.name], kind: 'generation', feeling: -6, importance: 3, event: ev, text: `${J.name} hält ${t.text} für überholt.` });
  if (v >= VERSTAENDNIS_AB) { // gutes Verhältnis: der Ältere hört zu, man findet einen Mittelweg
    const e2 = emit(state, { type: 'generation-verstaendnis', actor: A.name, about: J.name, cause: ev, reason: `schätzt ${J.name} (Zuneigung ${Math.round(aff(A, J))}) und hört zu, auch wenn ${A.name} anders denkt, und lässt sich auf einen Mittelweg ein`, text: `${A.name} und ${J.name} finden bei ${t.text} einen Mittelweg` });
    adjust(A.rel, J.name, { affection: 1, trust: 1 }, state.t); adjust(J.rel, A.name, { affection: 1, trust: 1 }, state.t); stir(J, 'freude', 4, { about: A.name, why: `${A.name} hat mir zugehört`, t: state.t });
    addEpisode(J.mem, { t: state.t, who: [A.name], kind: 'generation', feeling: 10, importance: 3, event: e2, text: `${A.name} hat mir zugehört, und wir haben einen Mittelweg gefunden.` });
    zusStat(state, 'generationVerstaendnis');
  } else {
    adjust(A.rel, J.name, { affection: -0.8 }, state.t); adjust(J.rel, A.name, { affection: -0.8 }, state.t);
    stir(A, 'aerger', 6, { about: J.name, why: `${J.name} will ${t.text} ändern`, t: state.t }); stir(J, 'aerger', 3, { about: A.name, why: `${A.name} hält an ${t.text} fest`, t: state.t });
  }
}
function weitergabe(state, A, J, art) {
  zn(A).weitergabeT = Math.round(state.t);
  const label = activity(art)?.label ?? art, vor = skill(J, art);
  const ev = emit(state, { type: 'weitergabe', actor: A.name, about: J.name, cause: A.lastActionEvent ?? null, reason: `kann ${label} sehr gut (Können ${Math.round(skill(A, art))}), ${J.name} steht noch am Anfang (Können ${Math.round(vor)}), und ${A.name} gibt gern Erfahrung weiter`, text: `${A.name} zeigt ${J.name}, wie ${label} geht` });
  const r = teach(state, A, J, art);
  stir(A, 'stolz', 10, { about: J.name, why: `habe ${J.name} ${label} beigebracht`, t: state.t }); stir(J, 'dankbarkeit', 10, { about: A.name, why: `${A.name} hat mir ${label} gezeigt`, t: state.t });
  adjust(J.rel, A.name, { affection: 1.5, trust: 1, familiarity: 1 }, state.t); adjust(A.rel, J.name, { affection: 1.5, familiarity: 1 }, state.t);
  addEpisode(J.mem, { t: state.t, who: [A.name], kind: 'generation', feeling: 15, importance: 4, event: ev, text: `${A.name} hat mir gezeigt, wie ${label} geht (Können +${Math.round(r.gain * 10) / 10}).` });
  addEpisode(A.mem, { t: state.t, who: [J.name], kind: 'generation', feeling: 12, importance: 4, event: ev, text: `Ich habe ${J.name} ${label} gezeigt.` });
  zusStat(state, 'weitergabe');
}
export const describeAlt = (state, n) => { const g = generation(n); return g === 'mittel' ? [] : [`Generation: ${g === 'jung' ? 'jünger' : 'älter'}, ${HALTUNG[g]}`]; };
