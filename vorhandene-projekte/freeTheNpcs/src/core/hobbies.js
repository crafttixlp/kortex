// Hobbys und Können: Bewohner probieren Zeitvertreibe aus, mögen manche mit der Zeit und werden durch Übung besser.
// Rein und deterministisch über state.rng; verändert nur n.hobbies, n.hobby, n.talent. Importiert weder sim.js noch talk.js.
import { rnd } from './rng.js';
import { peekRelation, stageOf } from './relations.js';
import { gewerbeBonus } from './economy.js';
import { lernFaktor, hobbyVorbild } from './leben.js';
import { v1An } from './v1-basis.js';
import { ausrBonus, durstTempo } from './v1-blatt.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const has = (n, t) => (`${n.trait ?? ''}`.includes(t) ? 1 : 0);
// Charakterzüge als Zahl 0..1 aus den Gewichten der Bewohner
const lean = (n, k, lo, span) => clamp(((n.w?.[k] ?? 1) - lo) / span, 0, 1);
const calm = (n) => 1 - lean(n, 'social', 0.35, 1.35);

// place ist eine Handlung (relax = Park, social = Marktplatz, eat = Bäckerei, sleep = zu Hause); needs gelten pro Stunde.
export const ACTIVITIES = [
  { id: 'angeln', label: 'Angeln', verb: 'angelt am Teich', how: 'angelt', place: 'relax', solo: true, needs: { fun: 22, energy: -1 },
    fits: (n) => clamp(0.25 + 0.35 * calm(n) + 0.25 * has(n, 'grantig') + 0.15 * lean(n, 'relax', 0.7, 1), 0, 1) },
  { id: 'gaertnern', label: 'Gärtnern', verb: 'gärtnert', how: 'gärtnert', place: 'relax', solo: true, needs: { fun: 18, energy: -3 },
    fits: (n) => clamp(0.2 + 0.35 * lean(n, 'work', 0.6, 1) + 0.2 * has(n, 'gutmütig') + 0.2 * calm(n), 0, 1) },
  { id: 'zeichnen', label: 'Zeichnen', verb: 'zeichnet', how: 'zeichnet', place: 'relax', solo: true, needs: { fun: 22 },
    fits: (n) => clamp(0.2 + 0.4 * (n.curious ? 1 : 0) + 0.25 * lean(n, 'relax', 0.7, 1) + 0.15 * (1 - lean(n, 'work', 0.6, 1)), 0, 1) },
  { id: 'spazieren', label: 'Spazieren', verb: 'geht spazieren', how: 'schön spazieren geht', place: 'relax', solo: true, needs: { fun: 16, energy: -2 },
    fits: (n) => clamp(0.35 + 0.3 * lean(n, 'relax', 0.7, 1) + 0.1 * lean(n, 'social', 0.35, 1.35) + 0.1 * has(n, 'gesellig'), 0, 1) },
  { id: 'backen', label: 'Backen', verb: 'backt', how: 'backt', place: 'eat', solo: true, needs: { fun: 20, energy: -3 },
    fits: (n) => clamp(0.15 + 0.45 * lean(n, 'eat', 1, 0.7) + 0.25 * (has(n, 'gutmütig') || has(n, 'verfressen')) + 0.1 * lean(n, 'work', 0.6, 1), 0, 1) },
  { id: 'musizieren', label: 'Musizieren', verb: 'musiziert', how: 'musiziert', place: 'social', solo: true, needs: { fun: 24, social: 6 },
    fits: (n) => clamp(0.15 + 0.4 * lean(n, 'social', 0.35, 1.35) + 0.25 * (has(n, 'gesellig') || has(n, 'verspielt')) + 0.2 * (n.curious ? 1 : 0), 0, 1) },
  { id: 'schach', label: 'Schach', verb: 'spielt Schach', how: 'Schach spielt', place: 'social', solo: false, needs: { fun: 22, social: 8 },
    fits: (n) => clamp(0.2 + 0.3 * lean(n, 'work', 0.6, 1) + 0.3 * has(n, 'grantig') + 0.15 * (1 - lean(n, 'relax', 0.7, 1)), 0, 1) },
  { id: 'lesen', label: 'Lesen', verb: 'liest', how: 'sich in ein Buch vertieft', place: 'sleep', solo: true, needs: { fun: 20, energy: -1 },
    fits: (n) => clamp(0.2 + 0.4 * calm(n) + 0.2 * (n.curious ? 1 : 0) + 0.15 * has(n, 'faul') + 0.1 * has(n, 'grantig'), 0, 1) },
];
// Zusätzliche Tätigkeiten: Erfindungen (erfinden.js). Mit state wird aus state.erfindungen abgeleitet (je Spielstand eine WeakMap, auch nach
// dem Laden und mit mehreren Welten im selben Prozess); ohne state bleibt der alte Weg über die modulweite Map (zuletzt eingetragene Welt).
const ZUSATZ = new Map(), ZUSATZ_JE = new WeakMap();
let zusatzBauer = null; // erfinden.js setzt die Funktion, die aus einer Erfindung ihre Tätigkeit baut (hobbies.js darf erfinden.js nicht importieren)
export const setzeZusatzBauer = (fn) => { zusatzBauer = fn; };
export function zusatzTaetigkeit(a, state = null) {
  ZUSATZ.set(a.id, a);
  if (state && typeof state === 'object') { let m = ZUSATZ_JE.get(state); if (!m) ZUSATZ_JE.set(state, (m = new Map())); m.set(a.id, a); }
  return a;
}
export function activity(id, state = null) {
  const a = ACTIVITIES.find((x) => x.id === id);
  if (a || !state) return a ?? ZUSATZ.get(id);
  const erf = state.erfindungen?.find((e) => e.id === id);
  if (!erf || !zusatzBauer) return undefined;
  let z = ZUSATZ_JE.get(state)?.get(id);
  if (!z || z.ref !== erf || z.stand !== erf.verbessert) z = zusatzTaetigkeit(zusatzBauer(erf), state);
  return z;
}
// "im Angeln" usw. für Sätze
const IM = { angeln: 'im Angeln', gaertnern: 'im Gärtnern', zeichnen: 'im Zeichnen', spazieren: 'im Spazieren', backen: 'im Backen', musizieren: 'im Musizieren', schach: 'im Schach', lesen: 'im Lesen' };
export const imText = (id) => IM[id];
export const gernVerb = (a) => { const [v, ...r] = a.verb.split(' '); return [v, 'gern', ...r].join(' '); };

export const SKILL_LEVELS = [
  { i: 0, min: 0, label: 'Anfänger', say: 'noch Anfänger' }, { i: 1, min: 25, label: 'Geübt', say: 'geübt' }, { i: 2, min: 50, label: 'Gut', say: 'gut' },
  { i: 3, min: 75, label: 'Sehr gut', say: 'sehr gut' }, { i: 4, min: 90, label: 'Meister', say: 'ein Meister' },
];
export const levelOf = (skill) => SKILL_LEVELS.reduce((m, l) => (skill >= l.min ? l : m), SKILL_LEVELS[0]);

const SKILL_RATE = 6, LIKE_RATE = 0.25, NOISE = 1.5, SESSION_GAP = 60, TALENT_DEFAULT = 0.3, DAY = 1440;
const HOBBY_MIN_LIKING = 40, HOBBY_MIN_TRIES = 4, HOBBY_SWITCH = 15, HOBBY_DROP = 10, FADE_AFTER = 14 * DAY;

export function initHobbyFields(n) { n.hobbies ??= {}; n.hobby ??= null; n.doing ??= null; n.lastLeisure ??= null; n.talent ??= {}; n.leisure ??= { relax: 0, hobby: 0 }; }
// Zwei verborgene Talente je Bewohner
export function assignTalents(state, n) {
  initHobbyFields(n);
  const a = Math.floor(rnd(state, 0, ACTIVITIES.length));
  let b = Math.floor(rnd(state, 0, ACTIVITIES.length - 1)); if (b >= a) b++;
  for (const i of [a, b]) n.talent[ACTIVITIES[i].id] = Math.round(rnd(state, 0.5, 1) * 100) / 100;
}
export const talentOf = (n, id) => n.talent?.[id] ?? TALENT_DEFAULT;
const rec = (n, id) => (n.hobbies[id] ??= { tries: 0, liking: 0, skill: 0, xp: 0, last: null, first: null });

// Lust, jetzt etwas zu tun: Neugier bei Unbekanntem, Zuneigung bei Bekanntem; Freunde bei ihrem Hobby ziehen etwas an.
export function tryScore(state, n, id) {
  const a = activity(id, state), r = n.hobbies?.[id], fit = a.fits(n);
  let v;
  if (!r || r.tries === 0) v = 0.25 + 0.3 * fit + (n.curious ? 0.2 : 0);
  else v = 0.7 * (r.liking + 100) / 200 + 0.2 * fit + Math.min(0.2, ((state.t - r.last) / DAY) * 0.04);
  if (r?.last != null) v -= 0.2 * clamp(1 - (state.t - r.last) / (8 * 60), 0, 1); // eben erst gemacht: erst mal genug davon
  v += (1 - n.needs.fun / 100) * 0.1 + gewerbeBonus(n, id) + hobbyVorbild(state, n, id); // der Nebenverdienst macht Lust auf das Hobby dahinter
  for (const o of state.npcs) {
    if (o === n || o.action !== 'hobby' || o.doing !== id || !o.arrived) continue;
    if (['freund', 'enger-freund'].includes(stageOf(peekRelation(n.rel, o.name)))) { v += 0.1; break; }
  }
  if (n.vorbild && state.npcs.find((o) => o.name === n.vorbild)?.hobby === id) v += 0.1; // das Hobby des Vorbilds reizt
  const ph = n.v1?.phase; // 14b: Lernphase (v1-lernen.js): neugierig auf Neues oder vorsichtig nach einer Pechsträhne
  if (ph && v1An(state) && state.t < ph.bis) { const neu = !r || r.tries === 0; v += ph.art === 'probier' ? (neu ? 0.15 : -0.05) : (neu ? -0.1 : 0.05); }
  return clamp(v, 0, 1);
}
// Die gerade passendste Tätigkeit {id, v}; Schach nur, wenn jemand auf dem Marktplatz ist. jitter(): kleine Streuung für die Wahl.
export function pickActivity(state, n, jitter = () => 0, bias = () => 0) {
  const partner = state.npcs.some((o) => o !== n && o.action === 'social' && o.arrived);
  let best = null;
  for (const a of ACTIVITIES) {
    if (!a.solo && !partner) continue;
    const v = tryScore(state, n, a.id) + jitter() + bias(a.id);
    if (!best || v > best.v) best = { id: a.id, v };
  }
  return best;
}

// Hobby setzen, ersetzen oder aufgeben, je nach Zuneigung. Gibt 'became', 'dropped' oder null zurück.
function standing(n, id) {
  const r = n.hobbies[id], cur = n.hobby && n.hobbies[n.hobby];
  if (n.hobby === id && r.liking < HOBBY_DROP) { n.hobby = null; return 'dropped'; }
  if (n.hobby === id || r.tries < HOBBY_MIN_TRIES || r.liking < HOBBY_MIN_LIKING) return null;
  const best = Object.values(n.hobbies).every((o) => o === r || o.liking <= r.liking);
  if ((!cur && best) || (cur && r.liking >= cur.liking + HOBBY_SWITCH)) { n.hobby = id; return 'became'; }
  return null;
}

// hours Stunden Übung: Fertigkeit wächst mit Talent und immer langsamer, die Zuneigung folgt einem Zielwert.
export function practice(state, n, id, hours, { partner = null } = {}) {
  const a = activity(id, state), r = rec(n, id), tal = talentOf(n, id), fit = a.fits(n);
  let first = false;
  if (r.last == null || state.t - r.last > SESSION_GAP) {
    r.tries++; first = r.tries === 1;
    if (first) r.liking = clamp(Math.round((fit - 0.4) * 60 + rnd(state, -8, 8)), -100, 100);
  }
  const lvl = levelOf(r.skill).i;
  r.xp += hours; r.skill = clamp(r.skill + SKILL_RATE * lernFaktor(n) * (n.v1 && v1An(state) ? ausrBonus(n, id) * durstTempo(n, id) : 1) * tal * (1 - r.skill / 100) * hours, 0, 100); // 14b: Ausrüstung beschleunigt, Durststrecke bremst (nur mit Vertiefungen)
  const bonus = partner ? peekRelation(n.rel, partner.name).affection / 10 : 0;
  const target = clamp(-8 + 140 * (0.4 * fit + 0.35 * tal + 0.25 * r.skill / 100) + bonus, -100, 100);
  r.liking = clamp(r.liking + (target - r.liking) * Math.min(1, LIKE_RATE * hours) + rnd(state, -1, 1) * NOISE * hours, -100, 100);
  r.last = state.t;
  const s = first ? null : standing(n, id);
  return { liking: r.liking, skill: r.skill, levelUp: levelOf(r.skill).i > lvl, became: s === 'became', dropped: s === 'dropped', first };
}

// Der Lehrer zeigt es dem Schüler: je größer der Abstand und je mehr Vertrauen, desto mehr Fortschritt.
export function teach(state, teacher, learner, id) {
  const r = rec(learner, id), trust = peekRelation(learner.rel, teacher.name).trust, lvl = levelOf(r.skill).i;
  const gap = Math.max(0, (teacher.hobbies?.[id]?.skill ?? 0) - r.skill);
  const gain = Math.min(12, gap * 0.25 * (0.3 + 0.7 * clamp(trust, 0, 100) / 100));
  r.skill = clamp(r.skill + gain, 0, 100); r.taughtBy = teacher.name;
  return { gain, levelUp: levelOf(r.skill).i > lvl };
}

// Einmal pro Nacht: lang Ungeübtes verblasst langsam, nie unter die Stufe; ein vergessenes Hobby wird aufgegeben.
export function fadeHobbies(state, n) {
  let dropped = null;
  for (const [id, r] of Object.entries(n.hobbies)) {
    if (!r.tries || state.t - r.last < FADE_AFTER) continue;
    r.liking *= 0.97;
    r.skill = Math.max(levelOf(r.skill).min, r.skill - 0.2);
    if (n.hobby === id && r.liking < HOBBY_DROP) { n.hobby = null; dropped = id; }
  }
  return dropped;
}

// Für Oberfläche und Bericht: Hobby und die bekannten Tätigkeiten nach Zuneigung
export function describeHobbies(n, limit = 5) {
  const item = (id) => { const r = n.hobbies[id], l = levelOf(r.skill); return { id, label: activity(id).label, level: l.label, skill: r.skill, liking: Math.round(r.liking) }; };
  const tried = Object.keys(n.hobbies).filter((id) => n.hobbies[id].tries > 0).map(item).sort((x, y) => y.liking - x.liking);
  return { hobby: n.hobby ? item(n.hobby) : null, tried: tried.slice(0, limit), count: tried.length };
}
// Anteil der Freizeit (Entspannen und Hobby), den Hobbys einnehmen
export function leisureShare(state) {
  let h = 0, r = 0;
  for (const n of state.npcs) { h += n.leisure?.hobby ?? 0; r += n.leisure?.relax ?? 0; }
  return h + r ? h / (h + r) : 0;
}
