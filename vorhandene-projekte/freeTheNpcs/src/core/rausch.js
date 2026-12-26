// Rauschmittel: Einstieg. Drei erfundene Stoffe (Dorfwein, Rauchkraut, Mondtau), die Bewohner aus eigenen Zahlen nehmen, herstellen und verkaufen,
// mit ehrlichen Folgen: Rausch, Kater, Gewöhnung, Abhängigkeit, Entzug, Rückfall und der Weg zurück; das Dorf sorgt sich, redet, hilft und stimmt über Regeln ab.
// Hier laufen die Teile zusammen (sim.js, night.js, actions.js, step.js, npcs.js und save.js rufen nur diese Einstiegspunkte auf).
// Mit state.settings.rausch = false läuft nichts davon: keine Ereignisse, keine Zufallszahlen, keine Zähler.
import { withX, npcNamed, MEAL_COST } from './util.js';
import { hourOf } from './world.js';
import { erwachsen } from './leben.js';
import { an, rr, initRauschVillager, gesamt, verlangen, verlangenStoff } from './rausch-daten.js';
import { wirkung, rauschNacht as nachtKater } from './rausch-wirkung.js';
import { nimm, herstellungDaily } from './rausch-nutz.js';
import { suchtDaily } from './rausch-sucht.js';
import { belastung } from './rausch-folgen.js';
import { begleitungDaily, begleitenStunde } from './rausch-hilfe.js';
import { duStunde } from './du-rausch.js';

export { an as rauschAn, MITTEL, IDS } from './rausch-daten.js';
export { rauschLeistung } from './rausch-wirkung.js';
export { describeRausch, rauschLebenslauf, rauschBericht } from './rausch-text.js';
export { duDrink } from './du-rausch.js';

// Ganz am Ende von createState und beim Laden alter Stände (ohne Zufallszahlen: Neigung und Anfälligkeit stammen aus dem Namen)
export function initRausch(state) {
  state.settings ??= {}; state.settings.rausch ??= true; state.rauschStats ??= {};
  state.npcs.forEach(initRauschVillager);
}

// Stündlich: Pegel, Wirkung, Entzug, Begleitung und die Frage, wer zugreift
export const stepRausch = (state) => {
  const hr = Math.floor(state.t / 60);
  if (state.rauschStunde === hr || !an(state)) return;
  state.rauschStunde = hr;
  withX(state, () => {
    const h = hourOf(state.t);
    for (const n of state.npcs) {
      if (!erwachsen(n)) continue; // Kinder und Jugendliche nehmen nie etwas
      const r = rr(n);
      wirkung(state, n, r, h);
      if (r.begleiter) begleitenStunde(state, n, r);
      nimm(state, n, r, h);
    }
    if (state.du) duStunde(state);
  });
};
// Einmal pro Nacht, je Bewohner (night.js): der Kater nach einem schweren Abend
export const rauschNacht = (state, n) => { if (an(state) && erwachsen(n)) nachtKater(state, n); };
// Einmal pro Nacht fürs Dorf (sim.js): Gewöhnung und Abhängigkeit, Herstellung, Begleitung
export const rauschDaily = (state) => {
  if (!an(state)) return;
  withX(state, () => {
    for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) if (erwachsen(n)) { suchtDaily(state, n, rr(n)); belastung(state, n); }
    herstellungDaily(state); begleitungDaily(state);
  });
};

// Nutzenwert (actions.js): das Verlangen zieht zum Ort des Stoffs und macht Arbeit und Essen unwichtiger; Rausch, Kater und Entzug dämpfen die Arbeit;
// wer einen Begleiteten durch den Entzug begleitet, sucht dessen Nähe
const ZIEL = { wein: 'social', kraut: 'relax', mondtau: 'relax' };
export function rauschBias(state, n, k) {
  const r = n.rausch;
  if (!r || !an(state) || !erwachsen(n)) return 0;
  const g = gesamt(n), kat = r.kater?.s ?? 0, ent = r.entzug?.jetzt ?? 0, crav = verlangen(n);
  let v = 0;
  if (crav > 0.25 && ZIEL[verlangenStoff(n)] === k) v += 0.5 * crav;
  if (k === 'work') v -= 0.3 * g + 0.25 * kat + 0.35 * ent + (crav > 0.5 ? 0.15 * crav : 0);
  else if (k === 'sleep') v += 0.25 * kat + (g > 0.6 ? 0.2 : 0);
  else if (k === 'eat') v -= crav > 0.5 && n.money < MEAL_COST + 20 ? 0.2 * crav : 0;
  else if (k === 'social') v += 0.1 * g;
  if (r.begleitet && (k === 'social' || k === 'relax')) { const p = npcNamed(state, r.begleitet); if (p?.rausch?.entzug && p.arrived && p.action === k) v += 0.25; }
  return v;
}
// Grund für die Beförderung und Kündigung (beruf.js): wer oft wegen des Rauschs fehlt
export const rauschGrund = (n) => (n.rausch?.fehl >= 3 ? { text: 'hat wegen des Rauschs und den Folgen oft bei der Arbeit gefehlt und bekam Ärger im Betrieb', cause: n.rausch.suchtEvent ?? null } : null);
// Geldnot durch Abhängigkeit (leihe.js: loanNeed)
export function rauschGeldNot(state, n) {
  const r = n.rausch;
  if (!r || !an(state) || n.money >= 12 || verlangen(n) < 0.4) return null;
  return { amount: 15, strength: 0.5, reason: `hat nur ${Math.round(n.money)} € übrig, weil das Geld für ${verlangenStoff(n) === 'wein' ? 'Wein' : verlangenStoff(n) === 'kraut' ? 'Rauchkraut' : 'Mondtau'} draufgeht` };
}
// Grund, falls eine versäumte Verabredung mit dem Rausch zu tun hat (verstoss.js: afterNoShow)
export const rauschNoShow = (n, reason) => (n.rausch && (gesamt(n) > 0.3 || n.rausch.kater || n.rausch.entzug) ? 'war noch vom Rausch benommen oder im Entzug' : reason);
