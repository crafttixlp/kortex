// Eigene Handlungen als eigene Wahl (nur mit state.settings.eigensinn = 'an'; ohne den Schalter geschieht hier nichts).
// Bisher gab es acht feste Handlungen; was ein Bewohner sich zu eigen gemacht hat (sein Hobby, eine eigene oder gelernte Erfindung,
// eine Tätigkeit, mit der er gute Erfahrung hat), steckte unsichtbar in der einen Handlung „Hobby“ und kam erst zum Zug, wenn die
// schon gewonnen hatte. Hier tritt jede dieser Tätigkeiten selbst gegen die festen Handlungen an: mit ihrem eigenen Nutzen und dem,
// was das Gehirn über genau diese Tätigkeit gelernt hat (gehirn/lernen.js, g.eh). Gewinnt eine, führt der Bewohner sie aus
// (über den vorhandenen Weg von „Hobby“: Ort, Üben, Können), und die Wahl steht mit Grund im Ereignis.
// Kein Zufall, kein neues Feld im Zustand außer g.eh im Gehirn. Not geht vor: wer hungrig oder müde ist, bleibt bei den festen Handlungen.
import { hourOf, dayOf } from './world.js';
import { activity, tryScore } from './hobbies.js';
import { erfindenAn, erfindungsLust, eigeneErfindungen, erfindungenEintragen } from './erfinden.js';
import { gehirnTatWert, gehirnTaten, gehirnVorhabenTat } from './gehirn/index.js';

export const eigensinnAn = (state) => state.settings?.eigensinn === 'an';
const urgency = (v) => Math.pow(1 - v / 100, 1.6), clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const TAT_MAX = 6, TAT_LERN = 0.6, TAT_LERN_MIN = -0.12, TAT_LERN_MAX = 0.15, TAT_SELBST = 0.04;

// Die Tätigkeiten, die dieser Bewohner sich zu eigen gemacht hat: [{ id, art }] (höchstens TAT_MAX)
export function eigeneTaten(state, n) {
  const o = [], drin = new Set(), dazu = (id, art) => { if (id != null && !drin.has(id) && o.length < TAT_MAX && activity(id, state)) { drin.add(id); o.push({ id, art }); } };
  if (n.hobby) dazu(n.hobby, 'hobby');
  if (erfindenAn(state)) for (const e of eigeneErfindungen(state, n)) dazu(e.id, e.erfinder ? 'erfunden' : 'gelernt');
  for (const id of gehirnTaten(state, n)) dazu(id, 'erfahrung'); // womit das Gehirn gute Erfahrung hat
  return o;
}

// Tritt eine eigene Tätigkeit gegen die beste feste Handlung an und gewinnt? Gibt { id, art, v, grund } oder null.
export function eigeneWahl(state, n, best, bestValue) {
  if (!eigensinnAn(state) || !n.gehirn) return null;
  if (n.action === 'hobby' || best === 'avoid' || best === 'greet' || best === 'pflege' || best === 'sleep') return null;
  const h = hourOf(state.t), weekday = dayOf(state.t) < 5, night = h >= 22 || h < n.wake;
  if (night || (weekday && h >= 8 && h < 17 && n.w.work >= 0.8)) return null; // nur in freier Zeit, wie das Hobby
  if (n.needs.hunger < 25 || n.needs.energy < 30 || (n.money ?? 0) < 20) return null; // Not geht vor
  const partner = state.npcs.some((o) => o !== n && o.action === 'social' && o.arrived);
  let top = null;
  for (const t of eigeneTaten(state, n)) {
    const a = activity(t.id, state); if (!a || (!a.solo && !partner)) continue;
    const lust = a.erf ? erfindungsLust(state, n, t.id) : tryScore(state, n, t.id); if (lust == null) continue;
    const gelernt = clamp(TAT_LERN * gehirnTatWert(n, t.id), TAT_LERN_MIN, TAT_LERN_MAX);
    const v = urgency(n.needs.fun) * n.w.relax * (0.25 + lust) + gelernt + (t.art === 'erfunden' ? TAT_SELBST : 0) + gehirnVorhabenTat(state, n, t.id); // ein laufendes Vorhaben „… meistern“ zieht etwas mehr
    if (!top || v > top.v) top = { ...t, v, gelernt, label: a.label };
  }
  if (!top || top.v <= bestValue) return null;
  if (activity(top.id, state)?.erf && !activity(top.id)) erfindungenEintragen(state);
  const woher = top.art === 'erfunden' ? 'hat es selbst erfunden' : top.art === 'gelernt' ? 'hat es von anderen gelernt' : top.art === 'hobby' ? 'es ist das eigene Hobby' : 'hat damit gute Erfahrung gemacht';
  top.grund = `entscheidet sich aus eigenem Antrieb für ${top.label} (${woher}${top.gelernt >= 0.03 ? ' und hat erlebt, dass es guttut' : ''}; Spaß ${Math.round(n.needs.fun)})`;
  return top;
}
