// Beeinflussen: Haltungen, Überzeugen, Stimmung und Vorbilder. Rein; Zufall nur über rng.js.
// Importiert weder sim.js noch talk.js (beide importieren dieses Modul).
import { rnd } from './rng.js';
import { peekRelation, adjust } from './relations.js';
import { starrsinn, rebelliert } from './leben.js';

const DAY = 1440, WEEK = 7 * DAY, MAX_SHIFT = 12, KEEP = 20, MODEL_PAUSE = 10 * DAY, MODEL_DRIFT = 0.03, ANCHOR = 0.03;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const has = (n, t) => `${n.trait ?? ''}`.includes(t);
// Wessen-Form für Namen: Maras, Jonas'
export const gen = (name) => (/[sßxz]$/.test(name) ? `${name}'` : `${name}s`);

// bias = größte Verschiebung eines Nutzenwerts (bei Haltung ±100); Sätze beginnen klein, damit Einleitungen davorpassen.
export const TOPICS = [
  { id: 'arbeit', label: 'Fleiß', pro: 'Ohne Fleiß geht nichts.', contra: 'Man muss sich nicht totarbeiten.', bias: 0.06 },
  { id: 'geselligkeit', label: 'Geselligkeit', pro: 'Unter Leuten lebt es sich besser als allein.', contra: 'Lieber einmal Ruhe als ständig Trubel.', bias: 0.06 },
  { id: 'fremde', label: 'Offenheit für Fremde', pro: 'Gegenüber Fremden sollte man erst einmal freundlich sein.', contra: 'Gegenüber Fremden bleibe ich lieber misstrauisch.', bias: 0.1 },
  { id: 'geben', label: 'Großzügigkeit', pro: 'Wer gibt, bekommt es doppelt zurück.', contra: 'Jeder soll zuerst für sich selbst sorgen.', bias: 0.1 },
  { id: 'tratsch', label: 'Tratschen', pro: 'Ein bisschen Tratsch hält das Dorf zusammen.', contra: 'Tratschen hinter dem Rücken anderer gehört sich nicht.', bias: 0.15 },
];
export const topicOf = (id) => TOPICS.find((t) => t.id === id);
export const statementOf = (id, side) => topicOf(id)[side === 'pro' ? 'pro' : 'contra'];
export const attitudeBias = (n, what) => ((n.attitudes?.[what] ?? 0) / 100) * topicOf(what).bias;
export const nudge = (n, id, d) => { if (n.attitudes) n.attitudes[id] = clamp(n.attitudes[id] + d, -100, 100); };

export const baseline = (n) => { const v = Object.values(n.needs); return clamp((v.reduce((a, b) => a + b, 0) / v.length - 50) * 1.2, -60, 60); };

// Startwerte aus dem Charakter, dazu etwas Zufall (bei neuen Spielständen als Letztes gezogen)
export function initInfluenceFields(state, n) {
  const w = n.w ?? {}, g = (n.grudge ?? 1) - 1, f = (n.forgive ?? 1) - 1, cur = n.curious ? 1 : 0, x = (k) => (w[k] ?? 1) - 1;
  const base = {
    arbeit: x('work') * 100,
    geselligkeit: x('social') * 90,
    fremde: 10 + cur * 55 - g * 100 + f * 30 + x('social') * 40,
    geben: 5 + f * 35 - g * 35 + (has(n, 'gutmütig') ? 20 : 0) - (x('eat') > 0.5 ? 25 : 0),
    tratsch: x('social') * 50 + cur * 30 - g * 20 + (has(n, 'redet') ? 15 : 0),
  };
  n.attitudes = Object.fromEntries(TOPICS.map((t) => [t.id, Math.round(clamp(base[t.id] + rnd(state, -15, 15), -100, 100))]));
  n.attitudes0 ??= { ...n.attitudes };
  n.mood ??= 0;
  n.moodLog ??= []; n.influences ??= []; n.vorbild ??= null; n.vorbildAt ??= null; n.trotzAt ??= {};
  state.influenceStats ??= {};
}

// ---------- Überzeugen ----------
// Wie viele Bewohner n mögen (Zuneigung ab 25), 0..1
export const standing = (state, n) => {
  const others = state.npcs.filter((o) => o !== n);
  return others.filter((o) => peekRelation(o.rel, n.name).affection >= 25).length / Math.max(1, others.length);
};

// Das Thema, bei dem der Sprecher fest steht (≥ 40) und der Zuhörer deutlich anders denkt (≥ 30)
export function persuadeTopic(speaker, listener) {
  let best = null;
  for (const t of TOPICS) {
    const sv = speaker.attitudes?.[t.id] ?? 0, lv = listener.attitudes?.[t.id] ?? 0, w = Math.abs(sv) + Math.abs(sv - lv) / 2;
    if (Math.abs(sv) >= 40 && Math.abs(sv - lv) >= 30 && (!best || w > best.w)) best = { id: t.id, side: sv > 0 ? 'pro' : 'contra', conviction: Math.abs(sv) / 100, w };
  }
  return best;
}

// Der Sprecher versucht, den Zuhörer zu überzeugen. Verschiebt dessen Haltung (höchstens 12) und die Beziehung.
// Gibt shift (mit Vorzeichen), outcome, reason und, wenn es ins Protokoll gehört, emit ('einfluss' | 'trotz') zurück.
export function persuade(state, speaker, listener, id) {
  const sv = speaker.attitudes[id], lv = listener.attitudes[id], t = state.t, S = speaker.name, L = listener.name;
  const r = peekRelation(listener.rel, S), dir = Math.sign(sv - lv) || 1, changes = [];
  const recent = (listener.influences ??= []).filter((h) => h.from === S && h.topic === id && t - h.t < WEEK);
  const power = (0.3 * r.trust / 100 + 0.3 * clamp(r.affection, 0, 100) / 100 + 0.2 * standing(state, speaker) + 0.2 * Math.abs(sv) / 100) * 0.75 ** recent.length * (state.macht?.stimme === S ? 1.15 : 1); // die Dorfstimme findet etwas mehr Gehör
  const stubborn = clamp(0.35 + ((listener.grudge ?? 1) - 1) * 0.4 + (has(listener, 'grantig') ? 0.1 : 0) - (listener.curious ? 0.2 : 0), 0.1, 0.95);
  const resist = stubborn * 0.6 + Math.abs(lv) / 100 * 0.4 + starrsinn(listener); // Ältere sind schwerer zu überzeugen
  const rebel = rebelliert(listener, speaker) && r.affection >= -10 && rnd(state, 0, 1) < 0.3; // Jugendliche widersprechen ihren Eltern
  let shift, outcome;
  if (r.affection < -10 || rebel) { // Reaktanz: wer den Sprecher nicht leiden kann (oder gerade rebelliert), geht erst recht auf Abstand
    outcome = 'trotz'; shift = -dir * (rebel ? 2 + rnd(state, 0, 3) : Math.min(MAX_SHIFT, 2 + (-r.affection - 10) / 90 * 8 + rnd(state, 0, 2)));
  } else {
    const mag = Math.min(MAX_SHIFT, 12 * clamp(power - 0.6 * resist + 0.2 + rnd(state, -0.05, 0.05), 0, 1), Math.abs(sv - lv) / 2);
    shift = dir * mag; outcome = mag >= 5 ? 'überzeugt' : mag >= 2.5 ? 'bewegt' : 'abgeprallt';
  }
  const after = clamp(lv + shift, -100, 100); shift = after - lv;
  listener.attitudes[id] = after;
  const before = recent.reduce((s, h) => s + h.shift * dir, 0), cum = before + shift * dir;
  listener.influences.push({ from: S, topic: id, shift: Math.round(shift * 10) / 10, t, outcome });
  if (listener.influences.length > KEEP) listener.influences.shift();
  const worked = outcome === 'überzeugt' || outcome === 'bewegt';
  if (worked) {
    changes.push({ who: L, other: S, change: adjust(listener.rel, S, { trust: 1 }, t) }, { who: S, other: L, change: adjust(speaker.rel, L, { affection: 1 }, t) });
  } else if (outcome === 'trotz') changes.push({ who: L, other: S, change: adjust(listener.rel, S, { affection: -2 }, t) });
  let emit = null;
  if (worked && ((lv !== 0 && Math.sign(lv) !== Math.sign(after)) || (before < 15 && cum >= 15))) emit = 'einfluss';
  if (outcome === 'trotz' && t - (listener.trotzAt?.[S] ?? -Infinity) >= WEEK) { (listener.trotzAt ??= {})[S] = t; emit = 'trotz'; }
  const st = (state.influenceStats ??= {});
  st.attempts = (st.attempts || 0) + 1; st[outcome] = (st[outcome] || 0) + 1;
  const side = sv > 0 ? 'pro' : 'contra';
  const reason = outcome === 'trotz' ? (rebel ? `will sich von ${S} nichts mehr sagen lassen und hält dagegen` : `kann ${S} nicht leiden und hält erst recht dagegen`) : `ist überzeugt: „${statementOf(id, side)}“`;
  return { from: S, to: L, topic: id, side, shift, outcome, reason, emit, changes };
}

// Satz fürs Inspektor-Fenster: "Von Selin bei Geselligkeit bewegt"
const OUT = { überzeugt: 'überzeugt', bewegt: 'bewegt', abgeprallt: 'nicht erreicht', trotz: 'zum Widerspruch gereizt' };
export const influenceText = (h) => `Von ${h.from} bei ${topicOf(h.topic).label} ${OUT[h.outcome] ?? 'bewegt'}`;

// ---------- Stimmung ----------
// Erlebnisse schieben die Stimmung; why und der Zeitpunkt merken die jüngsten Gründe.
export function feel(n, delta, why = null, t = 0) {
  n.mood = clamp((n.mood ?? 0) + delta, -100, 100);
  if (why && Math.abs(delta) >= 2) { (n.moodLog ??= []).push({ d: delta, why, t }); if (n.moodLog.length > 6) n.moodLog.shift(); }
}
export const moodWord = (m) => (m < -40 ? 'bedrückt' : m < -15 ? 'missmutig' : m < 20 ? 'ausgeglichen' : m < 50 ? 'gut gelaunt' : 'bestens gelaunt');
// Stimmung nähert sich dem Grundwert aus den Bedürfnissen. Gibt {dir, why} zurück, wenn sie einen ganzen Tag extrem war (höchstens alle 5 Tage).
export function moodTick(n, hours, t) {
  n.mood = (n.mood ?? 0) + (baseline(n) - (n.mood ?? 0)) * (1 - 0.85 ** hours);
  const dir = n.mood < -50 ? -1 : n.mood > 60 ? 1 : 0;
  if (!dir) { n.moodSpan = null; return null; }
  if (n.moodSpan?.dir !== dir) n.moodSpan = { dir, since: t };
  if (t - n.moodSpan.since < DAY || t - (n.stimmungAt ?? -Infinity) < 5 * DAY) return null;
  n.stimmungAt = t;
  const top = (n.moodLog ?? []).filter((x) => Math.sign(x.d) === dir && t - x.t < 2 * DAY).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  return { dir, why: top?.why ?? null };
}
// Gute Laune steckt an, wenn man den anderen mag (ab Zuneigung 10); höchstens ±2 pro Stunde.
export function contagion(n, o, hours) {
  const aff = peekRelation(n.rel, o.name).affection;
  if (aff < 10) return;
  const lim = 2 * hours;
  n.mood = clamp((n.mood ?? 0) + clamp(((o.mood ?? 0) - (n.mood ?? 0)) * (aff / 100) * 0.1 * hours, -lim, lim), -100, 100);
}

// ---------- Vorbild ----------
// Wer genug Zuneigung (≥ 35) und Vertrauen (≥ 40) weckt, kann Vorbild sein; der bisherige bleibt bei knappem Abstand.
export function chooseModel(n, names) {
  const val = (o) => { const r = peekRelation(n.rel, o); return r.affection >= 35 && r.trust >= 40 ? r.trust + r.affection : null; };
  let best = null;
  for (const o of names) if (o !== n.name && val(o) != null && (!best || val(o) > val(best))) best = o;
  const cur = n.vorbild && names.includes(n.vorbild) ? val(n.vorbild) : null;
  return cur != null && best && val(best) < cur + 10 ? n.vorbild : best;
}
// Einmal pro Nacht: Vorbild wählen und Haltungen ein Stück ans Vorbild (3 %) und an den eigenen Charakter (3 %) angleichen.
// Gibt {about, reason} zurück, wenn ein neues Vorbild ins Protokoll soll (höchstens alle 10 Tage je Bewohner).
export function nightlyInfluence(state, n) {
  const model = chooseModel(n, state.npcs.map((o) => o.name)), o = model && state.npcs.find((x) => x.name === model);
  let note = null;
  if (model !== (n.vorbild ?? null)) {
    n.vorbild = model;
    if (model && state.t - (n.vorbildAt ?? -Infinity) >= MODEL_PAUSE) { n.vorbildAt = state.t; note = { about: model, reason: `schätzt ${model} und vertraut auf ${gen(model)} Urteil` }; }
  }
  for (const t of TOPICS) {
    let a = n.attitudes[t.id];
    if (o?.attitudes) a += (o.attitudes[t.id] - a) * MODEL_DRIFT;
    if (n.attitudes0) a += (n.attitudes0[t.id] - a) * ANCHOR;
    n.attitudes[t.id] = clamp(a, -100, 100);
  }
  return note;
}
