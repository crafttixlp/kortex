// Wetter und Tagesform: Das Wetter wechselt etwa einmal am Tag (mit Beharrung) und gehört der Natur.
// Jeden Morgen entsteht aus Schlaf, Hunger, Gesundheit, dem stärksten Gefühl von gestern und dem Wetter die Tagesform jedes Bewohners.
// Schlechte Tage machen reizbarer, ungeduldiger und langsamer; Regen hält drinnen. Zufall nur über withX.
import { rnd } from './rng.js';
import { emit, URHEBER_NATUR } from './events.js';
import { say } from './util.js';
import { dayOf } from './world.js';
import { activity } from './hobbies.js';
import { DAY, clamp, m2stat, m2sub, mx } from './m2-basis.js';
import { hat } from './marotten.js';
import { jahrWetter, jahrForm } from './jahr-zeit.js';

export const WETTER = ['sonnig', 'bewoelkt', 'regen', 'sturm', 'nebel'];
export const WETTER_WORT = { sonnig: 'Sonne', bewoelkt: 'Wolken', regen: 'Regen', sturm: 'Sturm', nebel: 'Nebel' };
const WETTER_GRUND = { sonnig: 'reißen die Wolken auf', bewoelkt: 'ziehen Wolken zusammen', regen: 'bringt Regen', sturm: 'lässt einen Sturm aufziehen', nebel: 'lässt Nebel aufsteigen' };
// Übergänge: heute -> morgen. Nach MAX_LAUF Tagen wird gewechselt.
const UEBERGANG = {
  sonnig: { sonnig: 0.45, bewoelkt: 0.3, regen: 0.1, sturm: 0.07, nebel: 0.08 },
  bewoelkt: { sonnig: 0.25, bewoelkt: 0.25, regen: 0.25, sturm: 0.1, nebel: 0.15 },
  regen: { sonnig: 0.12, bewoelkt: 0.28, regen: 0.35, sturm: 0.15, nebel: 0.1 },
  sturm: { sonnig: 0.1, bewoelkt: 0.35, regen: 0.35, sturm: 0.1, nebel: 0.1 },
  nebel: { sonnig: 0.25, bewoelkt: 0.3, regen: 0.12, sturm: 0.08, nebel: 0.25 },
};
export const MAX_LAUF = 5, SCHLECHT = -0.3, GUT = 0.35;
const BASIS = { sonnig: 0.18, bewoelkt: 0, regen: -0.2, sturm: -0.3, nebel: -0.12 };
const AUSSEN = { regen: 0.3, sturm: 0.5, nebel: 0.08 }; // so stark hält das Wetter drinnen (bei durchschnittlicher Wetterfühligkeit etwa ×1)
const GEFUEHL_WORT = { aerger: 'Ärger von gestern', trauer: 'Trauer', einsamkeit: 'Einsamkeit', angst: 'Sorgen', eifersucht: 'Eifersucht' };
const NEG = Object.keys(GEFUEHL_WORT);

export const wetterArt = (state) => state.wetter?.art ?? 'bewoelkt';
export const wetterWort = (state) => WETTER_WORT[wetterArt(state)];

export function initWetter(state) {
  if (!state.wetter) { // nur beim ersten Anlegen zählen, nicht bei jedem Laden
    state.wetter = mx(state, () => ({ art: WETTER[Math.floor(rnd(state, 0, 1) * 3) % 3], seit: state.t })); // der Start ist nie Sturm oder Nebel
    m2sub(state, 'tage', state.wetter.art);
  }
  m2stat(state, 'wetterwechsel', 0);
}

// Einmal pro Nacht: das Wetter von morgen
export function wetterDaily(state) {
  const w = state.wetter, lauf = Math.round((state.t - w.seit) / DAY), row = { ...UEBERGANG[w.art] };
  if (lauf >= MAX_LAUF) row[w.art] = 0;
  jahrWetter(state, row); // Jahreszeit färbt die Übergänge (jahr-zeit.js)
  const total = WETTER.reduce((a, k) => a + row[k], 0);
  let x = mx(state, () => rnd(state, 0, total)), next = w.art;
  for (const k of WETTER) { if (row[k] > 0 && (x -= row[k]) <= 0) { next = k; break; } }
  if (next !== w.art) {
    state.wetter = { art: next, seit: state.t }; m2stat(state, 'wetterwechsel');
    emit(state, { type: 'wetter', actor: URHEBER_NATUR, reason: WETTER_GRUND[next], text: `Das Wetter wechselt: ${WETTER_WORT[next]}` });
  }
  m2sub(state, 'tage', state.wetter.art);
}

export function initForm(state, n) {
  n.wetterfuehlig ??= Math.round(rnd(state, 0.1, 1) * 100) / 100;
  n.lieblingswetter ??= WETTER[Math.floor(rnd(state, 0, 5)) % 5];
  n.form ??= { t: state.t, wert: 0, gruende: [] };
  n.m2 ??= {}; n.m2.schlaf ??= 7; n.m2.tage ??= 0; n.m2.schlecht ??= 0; n.m2.gut ??= 0;
}

// Die Tagesform des heutigen Tages (Schlaf der letzten 24 Stunden, Gefühl von gestern)
export function formDaily(state, n) {
  const m = n.m2, art = wetterArt(state), g = [], add = (v, why) => { sum += v; if (why && Math.abs(v) >= 0.12) g.push([why, v]); };
  let sum = 0;
  const h = m.schlaf; m.schlaf = 0;
  add(clamp((h - 8) * 0.15, -0.5, 0.15), h < 6.5 ? 'schlecht geschlafen' : 'gut geschlafen');
  if (n.needs.hunger < 30) add(-0.2, 'Hunger');
  const ge = n.gesund;
  if (ge?.krank) add(-0.45, 'krank'); else if ((ge?.erschoepft ?? 0) >= 45) add(-0.25, 'erschöpft'); else if ((ge?.wert ?? 80) < 50) add(-0.12, 'angeschlagen');
  if (m.gefMax) { const { f, v } = m.gefMax; if (NEG.includes(f)) add(-Math.min(0.3, (v / 100) * 0.6), GEFUEHL_WORT[f]); else add(Math.min(0.25, (v / 100) * 0.5), 'gestern etwas Schönes erlebt'); }
  m.gefMax = null;
  const wf = 0.5 + 0.9 * n.wetterfuehlig;
  let wv = BASIS[art] * wf; if (art === 'regen' && hat(n, 'regenfreund')) wv = 0.1;
  if (n.lieblingswetter === art) wv += 0.2;
  add(wv, n.lieblingswetter === art && wv > 0 ? `Lieblingswetter (${WETTER_WORT[art]})` : WETTER_WORT[art]);
  { const sf = jahrForm(state, n); if (sf) add(sf[0], sf[1]); } // Jahreszeit und Lieblingsjahreszeit
  if (hat(n, 'nachteule')) add(-0.12, 'Nachteule am Morgen');
  if (hat(n, 'fruehvogel')) add(0.1, null);
  if (hat(n, 'aberglaeubisch') && dayOf(state.t) === n.marotten.find((q) => q.id === 'aberglaeubisch').tag) add(-0.2, 'Unglückstag');
  if (n.peinlich && state.t - n.peinlich.t < DAY) add(-0.15, 'gestern peinlich');
  add(mx(state, () => rnd(state, -0.15, 0.15)), null);
  // Form heißt: im Vergleich zu sonst. Wer ständig etwas drückt oder hebt, gewöhnt sich teilweise daran.
  m.basis ??= sum; m.streu ??= 0.09; const dev = sum - 0.9 * m.basis; // und im Maß der eigenen Schwankung, damit jeder etwa gleich oft schlecht drauf ist
  const wert = Math.round(clamp((dev / Math.max(0.15, Math.sqrt(m.streu))) * 0.28, -1, 1) * 100) / 100; m.streu = m.streu * 0.95 + dev * dev * 0.05; m.basis = m.basis * 0.95 + sum * 0.05;
  g.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  n.form = { t: state.t, wert, gruende: g.slice(0, 3).map((x) => x[0]), event: null };
  m.tage++; if (wert <= SCHLECHT) m.schlecht++; else if (wert >= GUT) m.gut++;
  m2stat(state, wert <= SCHLECHT ? 'schlechteTage' : wert >= GUT ? 'guteTage' : 'normaleTage');
  if (wert <= -0.55 || wert >= 0.7) {
    n.form.event = emit(state, { type: 'tagesform', actor: n.name, reason: wert < 0 ? `ist heute nicht gut drauf${g.length ? `: ${n.form.gruende.join(', ')}` : ''}` : `ist heute bestens in Form${g.length ? `: ${n.form.gruende.join(', ')}` : ''}`, text: `${n.name} ${wert < 0 ? 'hat einen schlechten Tag' : 'hat einen richtig guten Tag'}` });
  }
}
export const schlechterTag = (n) => (n.form?.wert ?? 0) <= SCHLECHT;
export const guterTag = (n) => (n.form?.wert ?? 0) >= GUT;
export function formText(n) {
  const f = n.form; if (!f) return 'Noch keine Angaben.';
  const why = f.gruende.length ? `: ${f.gruende.join(', ')}` : '';
  return f.wert <= SCHLECHT ? `Heute nicht gut drauf${why}` : f.wert >= GUT ? `Heute bestens in Form${why}` : `Heute ein ganz normaler Tag${why}`;
}
export function describeForm(state, n) {
  const f = n.form, m = n.m2 ?? {};
  if (!f) return ['Noch keine Angaben.'];
  return [`${formText(n)} (Form ${f.wert.toFixed(2)})`, `Wetter: ${wetterWort(state)}; wetterfühlig ${Math.round(n.wetterfuehlig * 100)} %, Lieblingswetter ${WETTER_WORT[n.lieblingswetter]}`,
    `Schlecht drauf an ${m.schlecht ?? 0} von ${m.tage ?? 0} Tagen`];
}

// Leistung bei der Arbeit: schlechte Tage langsamer, gute etwas schneller (im Mittel nahezu neutral)
export const formLeistung = (n) => (schlechterTag(n) ? 0.9 : guterTag(n) ? 1.03 : 1);

// Nutzenwerte: Wetter hält drinnen, schlechte Laune meidet Gedränge
export function aussenFaktor(n, art) {
  const wf = 0.5 + 0.9 * (n.wetterfuehlig ?? 0.5);
  if (art === 'sonnig') return 1 + 0.12 * wf;
  if (!AUSSEN[art]) return 1;
  let k = AUSSEN[art] * wf;
  if (n.lieblingswetter === art || (art === 'regen' && hat(n, 'regenfreund'))) k *= 0.25;
  return 1 - k;
}
const draussen = (n, k) => k === 'relax' || k === 'social' || (k === 'hobby' && ['relax', 'social'].includes(activity(n.hobbyPick)?.place));
export function formScores(state, n, s) {
  const f = aussenFaktor(n, wetterArt(state));
  if (f !== 1) for (const k in s) if (s[k] > 0 && draussen(n, k)) s[k] *= f;
  if (schlechterTag(n)) {
    if (s.social > 0) s.social *= 0.85;
    if (s.work > 0) s.work -= 0.03;
    if (s.sleep > 0) s.sleep -= 0.18; // unruhig, schiebt das Zubettgehen auf
    for (const k of ['social', 'relax']) {
      if (!(s[k] > 0)) continue;
      const crowd = state.npcs.filter((o) => o !== n && o.arrived && o.action === k).length;
      s[k] -= 0.04 * Math.min(3, crowd);
    }
  }
}

// Stündlich: was sich über den Tag am stärksten angestaut hat, und die Sprechblase an einem schlechten Tag
export function formHour(state, n) {
  const m = n.m2, d = Object.entries(n.feelings ?? {}).sort((a, b) => b[1] - a[1])[0];
  if (d && d[1] >= 25 && (!m.gefMax || d[1] > m.gefMax.v)) m.gefMax = { f: d[0], v: d[1] };
  const day = Math.floor(state.t / DAY);
  if (schlechterTag(n) && n.action !== 'sleep' && n.form.gesagt !== day && !n.bubble) { n.form.gesagt = day; say(n, formText(n), state, { akt: 'schlechtdrauf', gruende: n.form.gruende }); }
}
