// Innenleben: Gefühle, persönliche Ziele und die lose Tagesroutine. Rein; Zufall nur über rng.js.
// Importiert weder sim.js noch talk.js (beide ziehen dieses Modul herein).
import { lebhaft, LEBHAFT } from './dorfleben.js';
import { rnd } from './rng.js';
import { emit, URHEBER_SPIELER as DU } from './events.js';
import { addEpisode } from './memory.js';
import { peekRelation, stageOf } from './relations.js';
import { standing } from './influence.js';
import { ACTIVITIES, SKILL_LEVELS, levelOf, imText } from './hobbies.js';
import { rufScore } from './village.js';
import { maybeSecret } from './geheimnis.js';
import { isKind } from './leben.js';
import { KARRIERE } from './beruf-katalog.js';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dat = (x) => (x === DU ? 'dir' : x), acc = (x) => (x === DU ? 'dich' : x);

// ---------- Gefühle ----------
export const FEELINGS = ['freude', 'trauer', 'aerger', 'angst', 'stolz', 'einsamkeit', 'dankbarkeit', 'eifersucht'];
export const HALF_LIFE = { freude: 6, trauer: 48, aerger: 8, angst: 4, stolz: 24, einsamkeit: 6, dankbarkeit: 24, eifersucht: 24 }; // Stunden
const DOMINANT = 25, CONFIDE = 40;
export const NEGATIVE = ['aerger', 'trauer', 'einsamkeit', 'angst', 'eifersucht'], POSITIVE = ['freude', 'stolz', 'dankbarkeit'];

export function initInnerFields(n) {
  n.feelings ??= Object.fromEntries(FEELINGS.map((f) => [f, 0])); n.feelCause ??= {};
  n.goal ??= null; n.goalsDone ??= []; n.goalEnd ??= null; n.habits ??= {}; n.innerHour ??= null;
}
export const halfLife = (n, f) => HALF_LIFE[f] * (f === 'aerger' ? n.grudge ?? 1 : 1);

// Hebt ein Gefühl; die Ursache merkt sich der jeweils stärkste Anlass.
export function stir(n, f, amount, { about = null, why = null, t = 0 } = {}) {
  if (!n.feelings) initInnerFields(n);
  const before = n.feelings[f];
  n.feelings[f] = clamp(before + amount, 0, 100);
  if (amount > 0 && (!n.feelCause[f] || amount >= before)) n.feelCause[f] = { about, why, t };
  return n.feelings[f];
}
export function relieve(n, f, share) { if (n.feelings?.[f]) n.feelings[f] *= 1 - share; }
export function decayFeelings(n, hours = 1) {
  for (const f of FEELINGS) {
    const v = n.feelings[f] * 0.5 ** (hours / halfLife(n, f));
    n.feelings[f] = v < 1 ? 0 : v;
    if (!n.feelings[f]) delete n.feelCause[f];
  }
}
export function dominantFeeling(n) {
  let best = null;
  for (const f of FEELINGS) {
    const v = n.feelings?.[f] ?? 0;
    if (v >= DOMINANT && (!best || v > best.value)) best = { feeling: f, value: v, about: null, why: null, ...(n.feelCause?.[f] ?? {}) };
  }
  return best;
}
export function feelingWord(n) {
  const d = dominantFeeling(n), a = d?.about;
  if (!d) return 'ist gelassen';
  switch (d.feeling) {
    case 'aerger': return a ? `ärgert sich über ${acc(a)}` : 'ist verärgert';
    case 'dankbarkeit': return a ? `ist ${dat(a)} dankbar` : 'ist dankbar';
    case 'angst': return a ? `hat Angst vor ${dat(a)}` : 'ist ängstlich';
    case 'eifersucht': return a ? `ist eifersüchtig wegen ${dat(a)}` : 'ist eifersüchtig';
    case 'trauer': return 'ist traurig';
    case 'einsamkeit': return 'fühlt sich einsam';
    case 'stolz': return 'ist stolz';
    default: return 'ist froh';
  }
}
// Verschiebungen von Nutzenwerten durch das vorherrschende Gefühl; who = die Person, um die es gerade geht.
export function feelBias(n, what, who = null) {
  const d = dominantFeeling(n);
  if (!d) return 0;
  const f = d.feeling, on = who != null && d.about === who, glad = f === 'stolz' || f === 'freude';
  switch (what) {
    case 'social': return f === 'einsamkeit' ? 0.05 : f === 'trauer' ? -0.03 : 0;
    case 'relax': return f === 'trauer' ? 0.04 : 0;
    case 'avoid': return f === 'angst' && d.about === DU ? 40 : 0;
    case 'spott': return (f === 'aerger' || f === 'eifersucht') && on ? 0.25 : 0;
    case 'kompliment': return f === 'dankbarkeit' ? (on ? 0.25 : 0.1) : glad ? 0.05 : 0;
    case 'plaudern': return glad ? 0.05 : 0;
    case 'treffen': return f === 'aerger' && on ? -0.2 : 0;
    case 'geschenk': return f === 'dankbarkeit' && on ? 0.2 : 0;
    case 'accept': return f === 'einsamkeit' ? 0.1 : 0;
    default: return 0;
  }
}
// Wem man sich anvertraut: vorherrschendes Gefühl ab 40 und Vertrauen ab 40; klagen für Schweres, plaudern für Schönes.
export function confide(speaker, listener, intent) {
  const d = dominantFeeling(speaker);
  if (!d || d.value < CONFIDE || peekRelation(speaker.rel, listener.name).trust < 40) return null;
  if (!(intent === 'klagen' ? NEGATIVE : intent === 'plaudern' ? POSITIVE : []).includes(d.feeling)) return null;
  return d.about === listener.name && d.feeling !== 'dankbarkeit' && d.feeling !== 'eifersucht' ? null : d; // Eifersucht spricht man beim Partner an
}
// Einmal pro Spielstunde: Gefühle klingen ab, Einsamkeit wächst bei Mangel an Kontakten, Tagesablauf und Zähler.
export function innerHour(state, n) {
  if (!n.feelings) initInnerFields(n);
  decayFeelings(n, 1);
  const lone = clamp((32 - n.needs.social) * 3, 0, 100), v = n.feelings.einsamkeit;
  if (lone > v) { n.feelings.einsamkeit = v + (lone - v) * 0.15; if (!n.feelCause.einsamkeit) n.feelCause.einsamkeit = { about: null, why: 'hatte lange wenig Gesellschaft', t: state.t }; }
  if (n.arrived) noteHabit(n, Math.floor((state.t / 60) % 24), n.action);
  const d = dominantFeeling(n), st = (state.feelStats ??= {}), k = d ? d.feeling : 'keins';
  st[k] = (st[k] || 0) + 1;
}

// ---------- Tagesplan: aus dem Tun entsteht eine Gewohnheit ----------
const ALPHA = 0.15, HABIT_MAX = 0.06, PARTS = [['Morgens', 6, 11], ['Mittags', 11, 14], ['Nachmittags', 14, 18], ['Abends', 18, 22], ['Nachts', 22, 30]];
const WHERE = { eat: 'in der Bäckerei', work: 'im Büro', social: 'am Marktplatz', relax: 'im Park', hobby: 'beim Hobby', sleep: 'zu Hause' };
export function noteHabit(n, hour, action) {
  if (!WHERE[action]) return;
  const h = (n.habits[hour] ??= {});
  for (const k in h) h[k] *= 1 - ALPHA;
  h[action] = (h[action] ?? 0) + ALPHA;
}
function slot(n, hour) {
  const h = n.habits?.[Math.floor(hour) % 24];
  if (!h) return null;
  let sum = 0, top = null;
  for (const k in h) { sum += h[k]; if (!top || h[k] > h[top]) top = k; }
  return { h, sum, top };
}
// Bis zu +0.06 für das, was man um diese Uhrzeit meist tut (Spontane halb so viel)
export function habitBias(n, hour, action) {
  const s = slot(n, hour);
  return s && s.top === action ? HABIT_MAX * (n.curious ? 0.5 : 1) * (s.h[action] / s.sum) * Math.min(1, s.sum / 0.5) : 0;
}
// 0..1: wie vorhersehbar der Tag ist (Anteil der häufigsten Handlung je Stunde, nach Gewicht gemittelt)
export function routineStrength(n) {
  let top = 0, sum = 0;
  for (const hr of Object.keys(n.habits ?? {})) { const s = slot(n, +hr); top += s.h[s.top]; sum += s.sum; }
  return sum ? top / sum : 0;
}
export function describeDay(n) {
  const out = [];
  for (const [label, from, to] of PARTS) {
    const w = {};
    let sum = 0;
    for (let h = from; h < to; h++) for (const [k, v] of Object.entries(n.habits?.[h % 24] ?? {})) { w[k] = (w[k] ?? 0) + v; sum += v; }
    const top = Object.keys(w).sort((a, b) => w[b] - w[a])[0];
    if (!top || sum < 0.3) continue;
    const share = w[top] / sum;
    out.push(`${label} ${share >= 0.6 ? 'meist' : share >= 0.4 ? 'oft' : 'manchmal'} ${WHERE[top]}`);
  }
  return out;
}

// ---------- Ziele ----------
const THRESHOLD = 0.5, PAUSE = 3 * DAY, KEEP_DONE = 10;
const friendish = (r) => ['freund', 'enger-freund'].includes(stageOf(r));
// Ansehen: wie viele Bewohner jemanden mögen; ein guter Ruf im Dorf (Mittel ab 15) zählt für einen weiteren
const likers = (state, n) => Math.round(standing(state, n) * (state.npcs.length - 1)) + (rufScore(state, n.name) >= 15 ? 1 : 0);
const bestOf = (state, n, f) => { let b = null; for (const o of state.npcs) if (o !== n) { const c = f(o, peekRelation(n.rel, o.name)); if (c && (!b || c.v > b.v)) b = { target: o.name, ...c }; } return b; };
const nextLevel = (n, id) => SKILL_LEVELS[levelOf(n.hobbies[id].skill).i + 1] ?? null;

// desire: Lust auf dieses Ziel aus den eigenen Zahlen (null = nicht in Frage); prog: absoluter Stand 0..1; done: erreicht?; won: Begründung
export const GOALS = {
  freundschaft: { days: 14, text: (g) => `mit ${g.target} Freundschaft schließen`,
    desire: (state, n) => bestOf(state, n, (o, r) => (friendish(r) || r.affection < 15 ? null : { v: 0.25 + r.affection / 100 * 0.9 + r.familiarity / 100 * 0.2 + (n.w.social - 1) * 0.2 + n.feelings.einsamkeit / 100 * 0.3, reason: `versteht sich gut mit ${o.name} und will mehr daraus machen` })),
    prog: (state, n, g) => { const r = peekRelation(n.rel, g.target); return (Math.min(1, r.affection / 40) + Math.min(1, r.trust / 40) + Math.min(1, r.familiarity / 40)) / 3; },
    done: (state, n, g) => friendish(peekRelation(n.rel, g.target)), won: (state, n, g) => `ist jetzt mit ${g.target} befreundet` },
  koennen: { days: 14, text: (g) => `${imText(g.target)} ${SKILL_LEVELS[g.value].say} werden`,
    desire(state, n) {
      let b = null;
      for (const [id, r] of Object.entries(n.hobbies)) {
        const nx = r.tries > 0 && r.liking >= 20 && nextLevel(n, id);
        if (!nx) continue;
        const v = 0.1 + r.liking / 100 * 0.35 + (n.hobby === id ? 0.15 : 0) + ((n.talent?.[id] ?? 0.3) - 0.3) * 0.3 + n.feelings.stolz / 100 * 0.2;
        if (!b || v > b.v) b = { v, target: id, value: nx.i, reason: `übt ${ACTIVITIES.find((a) => a.id === id).label} gern (Zuneigung ${Math.round(r.liking)}) und will besser werden` };
      }
      return b;
    },
    prog: (state, n, g) => clamp(n.hobbies[g.target].skill / SKILL_LEVELS[g.value].min, 0, 1),
    done: (state, n, g) => n.hobbies[g.target].skill >= SKILL_LEVELS[g.value].min, won: (state, n, g) => `ist jetzt ${SKILL_LEVELS[g.value].say} ${imText(g.target)}` },
  sparen: { days: 14, text: (g) => `auf ${g.value} € sparen`,
    desire: (state, n) => (isKind(n) || n.money >= SPAR_POLSTER ? null : { v: 0.1 + clamp((60 - n.money) / 60, 0, 1) * 0.2 + (n.w.work - 1) * 0.5 + (n.attitudes?.arbeit ?? 0) / 100 * 0.2 + (n.lessons?.find((l) => l.kind === 'vorsorge-geld')?.weight ?? 0) * 0.4, target: null,
      reason: n.money < 20 ? `hat nur ${Math.round(n.money)} € und will etwas zurücklegen` : 'will einen Notgroschen anlegen' }),
    prog: (state, n, g) => clamp(n.money / g.value, 0, 1), done: (state, n, g) => n.money >= g.value, won: (state, n, g) => `hat ${Math.round(n.money)} € beisammen` },
  versoehnen: { days: 30, text: (g) => `sich mit ${g.target} versöhnen`,
    desire: (state, n) => bestOf(state, n, (o, r) => (r.affection >= -10 || r.affection < -70 ? null : { v: 0.3 + (-r.affection - 10) / 60 * 0.15 + ((n.forgive ?? 1) - 1) * 0.3 - ((n.grudge ?? 1) - 1) * 0.3 + r.familiarity / 100 * 0.3 + n.feelings.trauer / 100 * 0.2 - n.feelings.aerger / 100 * 0.2 + (n.mood ?? 0) / 400, reason: `will sich mit ${o.name} wieder vertragen (Zuneigung ${Math.round(r.affection)})` })),
    prog: (state, n, g) => clamp((peekRelation(n.rel, g.target).affection + 60) / 60, 0, 1), done: (state, n, g) => peekRelation(n.rel, g.target).affection >= 0,
    won: (state, n, g) => `hat sich mit ${g.target} versöhnt` },
  ansehen: { days: 28, text: () => 'bei mindestens drei Bewohnern beliebt werden',
    desire: (state, n) => (likers(state, n) >= 3 ? null : { v: 0.2 + [-0.3, 0.1, 0.3][likers(state, n)] + (n.w.social - 1) * 0.25 + n.feelings.stolz / 100 * 0.2 + (n.mood ?? 0) / 300, target: null, reason: `wird erst von ${likers(state, n)} Bewohnern wirklich gemocht und will mehr Ansehen` }),
    prog: (state, n) => Math.min(1, likers(state, n) / 3), done: (state, n) => likers(state, n) >= 3, won: (state, n) => `wird von ${likers(state, n)} Bewohnern gemocht` },
  karriere: KARRIERE, // beruflich aufsteigen (beruf-katalog.js)
};
// Sparen: Wer schon ein Polster hat, setzt sich kein Sparziel mehr. Ab etwa 250 € ist die Arbeitslust auf 60 % gesunken (workDrive in actions.js), ein Ziel von +30 % wäre dann
// nicht mehr erreichbar (gemessen: ohne diese Grenze nur 14 von 28 Sparzielen erreicht, die gescheiterten meist bei Bewohnern mit über 200 €).
const SPAR_POLSTER = 250;
export const goalText = (g) => GOALS[g.kind].text(g);
const PERSON = ['freundschaft', 'versoehnen'];
const count = (state, kind, what) => { const st = ((state.goalStats ??= {})[kind] ??= { gesetzt: 0, erreicht: 0, aufgegeben: 0 }); st[what]++; };

// Fortschritt seit dem Start, 0..1
export function goalProgress(state, n) {
  const g = n.goal;
  if (!g) return 0;
  const def = GOALS[g.kind];
  if (def.done(state, n, g)) return 1;
  return clamp((def.prog(state, n, g) - g.progress0) / Math.max(0.01, 1 - g.progress0), 0, 1);
}
const progressWord = (p) => (p < 0.15 ? 'gerade erst begonnen' : p < 0.4 ? 'ein Stück vorangekommen' : p < 0.7 ? 'gut vorangekommen' : 'fast geschafft');
export function describeGoal(state, n) {
  const g = n.goal;
  if (!g) return 'Kein Ziel.';
  const p = goalProgress(state, n), left = Math.max(0, Math.ceil((g.deadline - state.t) / DAY));
  return `Will ${goalText(g)}: ${progressWord(p)} (${Math.round(p * 100)} %), noch ${left} ${left === 1 ? 'Tag' : 'Tage'}.`;
}

// Nachts: hat jemand kein Ziel (und das letzte ist drei Tage her), wird das Ziel mit der größten Lust über der Schwelle gewählt.
export function pickGoal(state, n, npcs = state.npcs) {
  if (n.goal || state.t - (n.goalEnd ?? -Infinity) < (lebhaft(state) ? LEBHAFT.goalPause * DAY : PAUSE)) return null;
  let best = null;
  for (const [kind, def] of Object.entries(GOALS)) {
    const d = def.desire({ ...state, npcs }, n);
    if (d && kind === n.goalsDone?.at(-1)?.kind) d.v -= 0.15; // nicht immer dasselbe Ziel
    if (d && lebhaft(state)) d.v += LEBHAFT.goalBonus; // lebhaft: Ziele kommen leichter auf
    if (d && d.v >= THRESHOLD && (!best || d.v > best.v)) best = { kind, ...d };
  }
  if (!best) return null;
  const def = GOALS[best.kind], g = { kind: best.kind, target: best.target ?? null, value: best.value ?? null, since: state.t, deadline: state.t + def.days * DAY, progress0: 0, eventId: null };
  if (g.kind === 'sparen') g.value = Math.round(n.money * 1.3 + rnd(state, 45, 85)); // knapp ein Drittel mehr als jetzt: erreichbar, aber nicht von selbst
  if (g.kind === 'ansehen') g.value = 3;
  g.progress0 = def.prog(state, n, g);
  g.eventId = emit(state, { type: 'ziel', actor: n.name, about: PERSON.includes(g.kind) ? g.target : null, reason: best.reason, text: `${n.name} setzt sich ein Ziel: ${def.text(g)}` });
  n.goal = g; count(state, g.kind, 'gesetzt');
  return g;
}

// Nachts: Ziel erreicht oder Frist um? Gibt 'erreicht', 'aufgegeben' oder null zurück.
export function checkGoal(state, n) {
  const g = n.goal;
  if (!g) return null;
  const def = GOALS[g.kind], won = def.done(state, n, g);
  if (!won && state.t < g.deadline) return null;
  const p = goalProgress(state, n), days = Math.round((state.t - g.since) / DAY), text = def.text(g), person = PERSON.includes(g.kind) ? g.target : null;
  const reason = won ? def.won(state, n, g) : p >= 0.5 ? `ist dem Ziel nahegekommen (${Math.round(p * 100)} %), aber die Zeit ist um` : p > 0.05 ? `kam in ${days} Tagen nur ein Stück voran (${Math.round(p * 100)} %) und gibt auf` : `ist dem Ziel in ${days} Tagen nicht näher gekommen und gibt auf`;
  const goalEv = emit(state, { type: won ? 'ziel-erreicht' : 'ziel-aufgegeben', actor: n.name, about: person, reason, cause: g.eventId, text: `${n.name} ${won ? 'hat das Ziel erreicht' : 'gibt das Ziel auf'}: ${text}` });
  addEpisode(n.mem, { t: state.t, who: person ? [person] : [], kind: 'ziel', feeling: won ? 50 : -30, importance: won ? 6 : 4, text: won ? `Ich habe mein Ziel erreicht: ${text}.` : `Ich habe das Ziel aufgegeben: ${text}.` });
  if (won) { stir(n, 'stolz', 40, { why: 'hat ein Ziel erreicht', t: state.t }); stir(n, 'freude', 30, { why: 'hat ein Ziel erreicht', t: state.t }); }
  else { stir(n, 'trauer', 20, { why: 'hat ein Ziel aufgegeben', t: state.t }); maybeSecret(state, n, 'misserfolg', { about: null, fact: `${n.name} ist mit dem Ziel „${text}“ gescheitert und schämt sich dafür`, eventId: goalEv }); }
  n.goalsDone.push({ kind: g.kind, target: g.target, text, outcome: won ? 'erreicht' : 'aufgegeben', t: state.t });
  if (n.goalsDone.length > KEEP_DONE) n.goalsDone.shift();
  n.goal = null; n.goalEnd = state.t; count(state, g.kind, won ? 'erreicht' : 'aufgegeben');
  return won ? 'erreicht' : 'aufgegeben';
}

// Kleine Verschiebungen durch das Ziel; what: 'wish' {kind, who} | 'pull' {who} | 'tryScore' {id} | 'work' | 'eat' | 'entschuldigung' {who} | 'kompliment'
export function goalBias(n, what, c = {}) {
  const g = n.goal;
  if (!g) return 0;
  const k = g.kind, on = c.who != null && c.who === g.target;
  switch (what) {
    case 'wish': return k === 'freundschaft' && on ? 0.12 : k === 'versoehnen' && on && c.kind === 'treffen' ? 0.15 : c.kind === 'geschenk' ? (k === 'sparen' ? -0.2 : k === 'ansehen' ? 0.1 : 0) : 0;
    case 'pull': return k === 'freundschaft' && on ? 0.03 : 0;
    case 'tryScore': return k === 'koennen' && c.id === g.target ? 0.2 : 0;
    case 'work': return k === 'sparen' ? 0.08 : k === 'karriere' ? 0.06 : 0;
    case 'eat': return k === 'sparen' ? -0.04 : 0;
    case 'entschuldigung': return k === 'versoehnen' && on ? 0.35 : 0;
    case 'kompliment': return k === 'ansehen' ? 0.1 : 0;
    default: return 0;
  }
}
// Lust, jemanden einzuladen oder zu beschenken: Gefühl und Ziel zusammen
export const wishBonus = (n, kind, who) => feelBias(n, kind, who) + goalBias(n, 'wish', { kind, who });
