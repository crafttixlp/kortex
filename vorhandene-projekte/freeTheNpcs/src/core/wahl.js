// Kandidatur und Wahl: drei Tage Wahlkampf (im Gespräch, siehe talk-extra.js), dann Abstimmung am Marktplatz wie bei einem Fest:
// Wer kommt, stimmt ab. Jeder wählt nach eigenen Zahlen. Importiert bewusst nicht sim.js.
import { erwachsen } from './leben.js';
import { fmtTime, PLACES, clamp } from './world.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { feel } from './influence.js';
import { stir } from './inner.js';
import { lessonWeight } from './learning.js';
import { rufScore } from './village.js';
import { stubbornness } from './economy.js';
import { plog, giveUp, endPlan } from './planning.js';
import { npcNamed } from './util.js';
import { DAY, CAMPAIGN_DAYS, VOTE_HOUR, MIN_VOTERS, machtStat } from './macht.js';
import { closeTerm } from './amt.js';

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
const platz = PLACES.platz;
// Am Marktplatz, wer dort Plaudern gewählt hat (auch beim Umherschlendern)
const present = (x) => x.action === 'social' && x.x > platz.x - 20 && x.x < platz.x + platz.w + 20 && x.y > platz.y - 20 && x.y < platz.y + platz.h + 20;

export const makeKandidatur = (state) => ({ place: 'social', at: state.t, until: state.t + (CAMPAIGN_DAYS + 3) * DAY });
export const campaigners = (state) => (state.macht?.wahl && state.t < state.macht.wahl.at ? state.macht.wahl.candidates.filter((c) => !c.incumbent).map((c) => c.name) : []);

// Was dem Zuhörer am Herzen liegt: ein Fest, weniger Streit um Schulden oder Ruhe im Park (null, wenn nichts passt)
export function promiseWish(state, S, L) {
  const a = L.attitudes ?? {}, debts = state.debts.some((d) => d.from === L.name || d.to === L.name);
  const care = {
    fest: 0.25 + 0.3 * ((L.w?.social ?? 1) - 1) + 0.25 * (L.needs.social < 45 ? 1 : 0) + 0.2 * clamp((a.geselligkeit ?? 0) / 100, 0, 1),
    schulden: (debts ? 0.45 : 0) + 0.3 * Math.max(0, -lessonWeight(L, 'schulden', S.name)) + 0.2 * (L.lessons ?? []).filter((l) => l.kind === 'schulden' && l.weight < 0).length,
    ruhe: 0.3 * ((L.w?.relax ?? 1) - 1) + 0.25 * ((a.geselligkeit ?? 0) < -10 ? 1 : 0) + 0.1,
  };
  const top = Object.entries(care).sort((x, y) => y[1] - x[1])[0];
  return top[1] >= 0.35 ? top[0] : null;
}

// Wahlkampf im Gespräch: S wirbt bei L. Verschiebt L.macht.support[S] nach Vertrauen, Zuneigung, Ruf von S und Sturheit von L.
export function campaign(state, S, L, promise = null) {
  const r = peekRelation(L.rel, S.name), sup = L.macht.support, m = state.macht;
  const shift = r.affection < -10 ? -3 : clamp(14 * (0.3 * r.trust / 100 + 0.35 * clamp(r.affection, -30, 100) / 100 + 0.2 * clamp(rufScore(state, S.name) / 50, -1, 1) + 0.15 - 0.5 * stubbornness(L)), -6, 14);
  let p = null;
  if (promise && shift > 0 && !m.promises.some((x) => x.by === S.name && x.to === L.name && ['offen', 'aktiv'].includes(x.status))) {
    p = { id: ++m.seq, to: L.name, by: S.name, what: promise, t: state.t, status: 'offen', eventId: null };
    m.promises.push(p);
  }
  sup[S.name] = clamp((sup[S.name] ?? 0) + shift + (p ? 6 : 0), -100, 100);
  return { shift, promise: p, changes: [{ who: L.name, other: S.name, change: adjust(L.rel, S.name, { familiarity: 1 }, state.t) }] };
}

// ---------- Abstimmung ----------
// Das Vorbild stimmt für den, den es selbst klar bevorzugt (Wert ab 0,15); ist es selbst Kandidat, ist es der bekannte Favorit.
function modelPick(state, v, cands) {
  const o = v.vorbild && npcNamed(state, v.vorbild);
  if (!o) return null;
  if (cands.includes(o.name)) return o.name;
  const sc = cands.map((c) => [c, 0.5 * (o.macht?.support?.[c] ?? 0) / 100 + 0.4 * peekRelation(o.rel, c).affection / 100]).sort((x, y) => y[1] - x[1])[0];
  return sc && sc[1] >= 0.15 ? sc[0] : null;
}
export function voteScore(state, v, c, cands = [c]) {
  if (v.name === c) return 1.2; // wer antritt, wählt sich selbst
  const r = peekRelation(v.rel, c), pr = state.macht.promises.some((p) => p.by === c && p.to === v.name && ['offen', 'aktiv'].includes(p.status));
  return 0.5 * (v.macht.support[c] ?? 0) / 100 + 0.4 * r.affection / 100 + 0.3 * (r.trust - 30) / 70 + 0.3 * rufScore(state, c) / 100 + 0.3 * lessonWeight(v, 'versprechen', c)
    + (pr ? 0.15 : 0) + (modelPick(state, v, cands) === c ? 0.12 : 0) + (state.macht.stimme === c ? 0.03 : 0);
}
// Wen v wählt: bei einem Kandidaten ja (Wert ab 0,1) oder nein, sonst den mit dem höchsten Wert
export function voteChoice(state, v, cands) {
  const scores = Object.fromEntries(cands.map((c) => [c, voteScore(state, v, c, cands)]));
  if (cands.length === 1) return { choice: scores[cands[0]] >= 0.1 ? cands[0] : null, scores };
  return { choice: cands.reduce((b, c) => (scores[c] > scores[b] ? c : b), cands[0]), scores };
}

// Wer wählen geht: Kandidaten immer, sonst nach Geselligkeit, Meinung zu den Kandidaten und Neugier (ohne Zufall)
function wantsToVote(state, n, w) {
  if (!erwachsen(n)) return false; // Kinder und Jugendliche wählen nicht
  if (w.candidates.some((c) => c.name === n.name)) return true;
  const strong = Math.max(...w.candidates.map((c) => Math.abs(peekRelation(n.rel, c.name).affection)));
  return 0.3 + 0.25 * ((n.w?.social ?? 1) - 0.8) + 0.3 * strong / 100 + (n.curious ? 0.1 : 0) + (n.needs.energy > 40 ? 0.1 : -0.15) + (hash(`${n.name}${w.id}`) - 0.5) * 0.2 >= 0.45;
}
// Zusätzlicher Nutzenwert für die Entscheidung: zur Wahl gehen
export function wahlBonus(state, n) {
  const w = state.macht?.wahl;
  if (!w || state.t < w.at - 90 || state.t > w.at + 45) return [];
  w.coming[n.name] ??= wantsToVote(state, n, w);
  if (!w.coming[n.name]) return [];
  const cand = w.candidates.some((c) => c.name === n.name);
  return [{ action: 'social', v: 0.9, reason: cand ? 'steht zur Wahl und geht zum Marktplatz' : 'will bei der Wahl der Dorfstimme am Marktplatz mitstimmen', thought: 'Heute Abend wird die Dorfstimme gewählt.', cause: w.events[0] ?? null }];
}

function endAll(state, w, status) {
  for (const c of w.candidates) { const x = npcNamed(state, c.name); if (x?.plan?.kind === 'kandidatur') endPlan(state, x.plan, status); }
  state.macht.wahl = null;
}

function holdVote(state, w) {
  const m = state.macht, owner = npcNamed(state, w.owner), here = state.npcs.filter(present).filter(erwachsen), cands = w.candidates.map((c) => c.name);
  if (here.length < MIN_VOTERS || !present(owner)) {
    const reason = !present(owner) ? `war selbst nicht rechtzeitig am Marktplatz (${here.length} Bewohner da)` : `hat nur ${here.length} Wähler am Marktplatz angetroffen, gebraucht werden ${MIN_VOTERS}`;
    for (const c of w.candidates) { const x = npcNamed(state, c.name); if (x?.plan?.kind === 'kandidatur') giveUp(state, x.plan, c.name, reason, `Die Wahl der Dorfstimme findet nicht statt`); }
    machtStat(state, 'gescheitert'); stir(owner, 'trauer', 25, { why: 'musste die Wahl absagen', t: state.t }); m.wahl = null;
    m.promises = m.promises.map((p) => (p.status === 'offen' && cands.includes(p.by) ? { ...p, status: 'verfallen' } : p)); // die Wahl fällt aus: Zusagen aus diesem Wahlkampf verfallen
    return;
  }
  const votes = {}, counts = Object.fromEntries(cands.map((c) => [c, 0])); let no = 0;
  for (const v of here) { const { choice } = voteChoice(state, v, cands); votes[v.name] = choice ?? 'nein'; if (choice) counts[choice]++; else no++; }
  const N = here.length, top = Math.max(...Object.values(counts)), leaders = cands.filter((c) => counts[c] === top);
  const single = cands.length === 1, win = single ? (counts[cands[0]] > no ? cands[0] : null) : leaders.length === 1 ? leaders[0] : null;
  const tie = !win && (single ? counts[cands[0]] === no : true);
  const prev = m.stimme;
  const text = win ? (win === prev ? `${win} bleibt mit ${counts[win]} von ${N} Stimmen Dorfstimme` : `${win} wird mit ${counts[win]} von ${N} Stimmen zur Dorfstimme gewählt`)
    : tie ? 'Die Wahl endet unentschieden, alles bleibt wie es ist' : `${cands[0]} verfehlt die Mehrheit (${counts[cands[0]]} von ${N} Stimmen), alles bleibt wie es ist`;
  const id = emit(state, { type: 'wahl', actor: w.owner, cause: w.events[0] ?? null, reason: `hat zur Wahl am Marktplatz gerufen, ${N} Bewohner haben abgestimmt`, text });
  machtStat(state, 'wahlen'); if (cands.length > 1) machtStat(state, 'umkaempft');
  m.lastVote = { t: state.t, candidates: cands, votes, counts, voters: here.map((x) => x.name), winner: win, tie, text };
  for (const c of cands) { const x = npcNamed(state, c); x.macht.stoodAt = state.t; if (win && c !== win) { x.macht.lostAt = state.t; loser(state, x, npcNamed(state, win)); } }
  if (win) crown(state, w, win, prev, counts[win], N, id);
  else m.promises = m.promises.filter((p) => p.status !== 'offen');
  for (const c of cands) addEpisode(npcNamed(state, c).mem, { t: state.t, who: here.map((x) => x.name).filter((x) => x !== c), kind: 'wahl', feeling: win === c ? 50 : win ? -35 : 0, event: id, text: `Wahl am Marktplatz: ${text}.` });
  endAll(state, w, 'erfüllt');
}

function loser(state, x, winner) { // verlieren schmerzt; wer nachtragend ist, nimmt es dem Gewinner mehr übel
  stir(x, 'trauer', 45, { about: winner.name, why: 'hat eine Wahl verloren', t: state.t }); feel(x, -12, 'hat eine Wahl verloren', state.t);
  adjust(x.rel, winner.name, { affection: -3 * (x.grudge ?? 1) }, state.t);
}
function crown(state, w, win, prev, k, N, id) {
  const m = state.macht, x = npcNamed(state, win);
  if (prev && prev !== win) { // abgewählt
    emit(state, { type: 'abwahl', actor: win, about: prev, cause: id, reason: `hat die Wahl gegen ${prev} gewonnen (${k} von ${N} Stimmen)`, text: `${win} löst ${prev} als Dorfstimme ab` });
    machtStat(state, 'abwahlen'); machtStat(state, 'wechsel'); closeTerm(state, 'abgewählt');
  } else if (prev === win) { machtStat(state, 'bestaetigt'); closeTerm(state, 'bestätigt'); }
  m.stimme = win; m.since = state.t; m.termCause = id; m.termVotes = `${k} von ${N}`; m.kasseEvent = null;
  m.promises = m.promises.filter((p) => p.status !== 'offen' || p.by === win).map((p) => (p.status === 'offen' ? { ...p, status: 'aktiv', ab: state.t } : p)); // ab: Amtsantritt, erst danach zählt ein Fest oder eine Hilfe als gehaltenes Versprechen (amt.js)
  stir(x, 'stolz', 50, { why: 'ist zur Dorfstimme gewählt worden', t: state.t }); stir(x, 'freude', 30, { why: 'ist zur Dorfstimme gewählt worden', t: state.t }); feel(x, 15, 'wurde zur Dorfstimme gewählt', state.t);
  if (!prev) machtStat(state, 'ersteWahl');
}

// ---------- Ablauf des Vorhabens (läuft jede Spielminute für den Kandidaten) ----------
export function runKandidatur(state, n, o, p) {
  const m = state.macht, w = m.wahl, t = state.t;
  if (p.status === 'gefasst') {
    const joined = !!w && w.owner !== n.name;
    if (joined && w.at - t < 240) return giveUp(state, p, n.name, 'kam zu spät, die Wahl steht kurz bevor', `${n.name} tritt nicht mehr zur Wahl an`);
    if (!joined) { const at = (Math.floor(t / DAY) + CAMPAIGN_DAYS) * DAY + VOTE_HOUR * 60; m.wahl = { id: ++m.seq, owner: n.name, at, candidates: [{ name: n.name, incumbent: false }], events: [], coming: {} }; if (m.stimme) m.wahl.candidates.push({ name: m.stimme, incumbent: true }); }
    else w.candidates.push({ name: n.name, incumbent: false });
    const wh = m.wahl;
    const id = plog(state, p, 'kandidatur', n.name, p.reason, joined ? `${n.name} tritt ebenfalls zur Wahl der Dorfstimme an` : `${n.name} stellt sich zur Wahl als Dorfstimme; abgestimmt wird ${fmtTime(wh.at)} am Marktplatz`, p.events[0]?.id ?? null, o.name);
    wh.events.push(id); p.status = 'läuft'; n.macht.stoodAt = t; machtStat(state, 'kandidaturen');
    addEpisode(n.mem, { t, who: [], kind: 'kandidatur', feeling: 15, event: id, text: 'Ich habe mich zur Wahl der Dorfstimme gestellt.' });
    return;
  }
  if (!w || !w.candidates.some((c) => c.name === n.name)) return giveUp(state, p, n.name, 'die Wahl ist ausgefallen', `${n.name} hat umsonst kandidiert`);
  if (w.owner === n.name && t >= w.at + 30) holdVote(state, w);
}
