// Menschlicher, Teil 2: Wetter und Tagesform, kleine Eigenheiten, Absichten erraten, Überraschung. Hier laufen die Teile zusammen
// (sim.js, actions.js, step.js und npcs.js rufen nur diese wenigen Einstiegspunkte auf).
import { activity } from './hobbies.js';
import { bestOf, stundeStat, wirkt, m2sub, mx } from './m2-basis.js';
import { initWetter, wetterDaily, initForm, formDaily, formScores, formHour, formLeistung, describeForm, wetterWort } from './tagesform.js';
import { initMarotten, marottenScores, marottenHour, marottenDaily, marottenLeistung, describeMarotten } from './marotten.js';
import { initVermuten, vermutenStunde, vermutenDaily, vermutScores, describeVermutung } from './vermuten.js';
import { initLaune, launeDaily, launeScores, launeStunde, describeLaune } from './laune.js';

export { describeForm, describeMarotten, describeVermutung, describeLaune, wetterWort };

// Ein Bewohner bekommt alle Felder (Neuankömmlinge in der ersten Nacht, alte Stände beim Laden)
export function m2Ensure(state, n) {
  mx(state, () => { initForm(state, n); initMarotten(state, n); initVermuten(state, n); initLaune(state, n); });
}
// Ganz am Ende von createState und beim Laden alter Stände (Zufall nur aus dem zweiten Strom)
export function initMenschlich2(state) {
  state.m2Stats ??= {}; state.m2Cursor ??= state.events.at(-1)?.id ?? 0;
  mx(state, () => { initWetter(state); for (const n of state.npcs) m2Ensure(state, n); });
}

// Einmal pro Nacht: erst das Wetter, dann je Bewohner Tagesform, Langeweile, Vermutungen und eine mögliche Laune
export function menschlich2Daily(state) {
  mx(state, () => {
    wetterDaily(state);
    for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) {
      if (!n.m2?.tagH || !n.vermutung || !n.marotten || !n.form) m2Ensure(state, n);
      formDaily(state, n); marottenDaily(state, n); vermutenDaily(state, n); launeDaily(state, n);
    }
  });
}

const draussen = (n) => ['relax', 'social', 'wander'].includes(n.action) || (n.action === 'hobby' && ['relax', 'social'].includes(activity(n.doing)?.place));
// Jede Spielminute (dm Minuten): Schlaf und Stunden zählen; stündlich Sprechblase, Eigenheiten, Sichtbares
export function menschlich2Step(state, dm) {
  const h = dm / 60, art = state.wetter?.art ?? 'bewoelkt';
  for (const n of state.npcs) {
    if (!n.vermutung || !n.m2?.tagH) { m2Ensure(state, n); continue; }
    if (!n.arrived) continue;
    const m = n.m2;
    if (n.action === 'sleep') m.schlaf += h;
    m.tagH[n.action] = (m.tagH[n.action] ?? 0) + h;
    if (draussen(n)) m2sub(state, 'aussen', art, h);
  }
  const hr = Math.floor(state.t / 60);
  if (state.m2Stunde === hr) return;
  state.m2Stunde = hr;
  mx(state, () => {
    for (const n of state.npcs) { if (!n.vermutung) continue; formHour(state, n); marottenHour(state, n); launeStunde(state, n); }
    vermutenStunde(state);
  });
}

// Nutzenwerte (actions.js): Wetter und Form, Eigenheiten, Laune, vermutete Abneigung. Zählt, wenn sich dadurch die Entscheidung ändert.
export function m2Scores(state, n, s) {
  if (!n.m2?.tagH || !n.form) return;
  const vor = bestOf(s);
  formScores(state, n, s);
  const { starke, leise } = marottenScores(state, n, s);
  const vorLaune = bestOf(s), lau = launeScores(state, n, s), vorV = bestOf(s), vm = vermutScores(state, n, s), nach = bestOf(s);
  for (const id of starke) wirkt(state, n, id);
  if (nach !== vor) for (const id of leise) wirkt(state, n, id);
  if (lau && vorLaune !== vorV) stundeStat(state, n, 'launeEntscheidung');
  if (vm && vorV !== nach) stundeStat(state, n, 'vermeiden');
}

// Leistung bei der Arbeit (step.js): schlechte Tage langsamer, ordentliche Leute sorgfältiger
export const m2Leistung = (n) => formLeistung(n) * marottenLeistung(n);
