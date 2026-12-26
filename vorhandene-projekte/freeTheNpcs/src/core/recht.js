// Dorfregeln: wer was vorschlägt, wie jemand dazu steht (Haltung −100..100), wie treu er Regeln folgt und wie ein Vorschlag entsteht.
// Alles aus eigenen Zahlen. Rein; Zufall nur über den zweiten Strom (withX). Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { peekRelation } from './relations.js';
import { standing } from './influence.js';
import { rufScore } from './village.js';
import { ehrgeiz, isStimme } from './macht.js';
import { debtsOf } from './economy.js';
import { addEpisode } from './memory.js';
import { npcNamed, withX } from './util.js';
import { eigenArt, eigenAffected, eigenWuensche, eigenEintragen, eigenTidy } from './recht-eigen.js';

export const DAY = 1440, WINDOW = 30 * DAY, MAX_RULES = 4, VOTE_MIN = 3, PROPOSAL_LIFE = 10 * DAY, KIND_PAUSE = 20 * DAY, REJECT_PAUSE = 30 * DAY, REPEAL_AFTER = 5 * DAY, REPEAL_SANCTIONS = 3, REPEAL_STANCE = -50;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mal = (c) => (c === 2 ? 'zweimal' : `${c}-mal`);

// Die fünf Regelarten. need = wie oft man es selbst erlebt haben muss, log = welche eigene Erfahrung zählt, att = [Haltung, Vorzeichen], sanction = die Folge, die die Regel nennt.
export const RULE_KINDS = {
  'schulden-frist': { label: 'Schuldenfrist', beschluss: 'Geliehenes wird binnen sieben Tagen zurückgezahlt, sonst vermittelt die Dorfstimme', need: 3, log: 'schuld', att: ['geben', -1], sanction: 'busse',
    why: (c) => `hat in den letzten 30 Tagen ${mal(c)} erlebt, dass Geliehenes zu spät oder gar nicht zurückkam, und will eine Frist im Dorf` },
  nachtruhe: { label: 'Nachtruhe', beschluss: 'Nach 22 Uhr ist am Marktplatz Ruhe', need: 2, log: 'laerm', att: ['geselligkeit', -1], sanction: 'busse',
    why: (c) => `wurde in den letzten 30 Tagen ${mal(c)} nachts vom Lärm am Marktplatz geweckt und will nachts Ruhe` },
  'wort-halten': { label: 'Wort halten', beschluss: 'Wer eine Verabredung versäumt, entschuldigt sich bei dem, der gewartet hat', need: 3, log: 'verlass', att: ['arbeit', 1], sanction: 'entschuldigung',
    why: (c) => `wurde in den letzten 30 Tagen ${mal(c)} versetzt und will, dass sich Versäumte entschuldigen müssen` },
  'kein-spott': { label: 'Kein Spott', beschluss: 'Auf dem Marktplatz und bei Treffen wird nicht gespottet', need: 3, log: 'spott', att: ['tratsch', -1], sanction: 'entschuldigung',
    why: (c) => `wurde in den letzten 30 Tagen ${mal(c)} verspottet und will, dass das aufhört` },
  'kasse-offen': { label: 'Offene Kasse', beschluss: 'Der Stand der Dorfkasse wird bei jedem Fest genannt', need: 1, log: 'griff', att: ['tratsch', 1], sanction: null,
    why: () => 'hat erfahren, dass Geld aus der Dorfkasse fehlte, und will, dass der Kassenstand bei jedem Fest genannt wird' },
  'kein-mondtau': { label: 'Kein Mondtau', beschluss: 'Mondtau wird im Dorf nicht verkauft', need: 2, log: 'mondtau', att: ['arbeit', 1], sanction: 'busse',
    why: (c) => `hat in den letzten 30 Tagen ${mal(c)} mitbekommen, wie Mondtau verkauft oder genommen wurde, und will, dass das im Dorf aufhört` },
  'platz-trunk': { label: 'Kein Trinken nachts', beschluss: 'Nachts wird am Marktplatz nicht getrunken', need: 2, log: 'rauschlaerm', att: ['geselligkeit', -1], sanction: 'busse',
    why: (c) => `wurde in den letzten 30 Tagen ${mal(c)} nachts vom Lärm Betrunkener am Marktplatz geweckt und will dort nachts keinen Rausch mehr` },
};
export const KINDS = Object.keys(RULE_KINDS);
// Feste Art aus RULE_KINDS oder eine von Bewohnern selbst erfundene (recht-eigen.js, nur mit Eigensinn)
export const ruleKind = (state, kind) => RULE_KINDS[kind] ?? eigenArt(state, kind);

export function initRechtVillager(n) { n.recht ??= { log: {}, sanc: {}, mod: {}, owes: [], heard: {}, refused: 0, broke: 0 }; n.recht.owes ??= []; }
export function initRecht(state) { state.recht ??= { rules: [], proposals: [], cases: [], seq: 0, lastKind: {}, rejected: {}, cool: {}, lastHour: null, voting: null }; state.rechtStats ??= {}; state.npcs.forEach(initRechtVillager); }
export const rechtStat = (state, key, n = 1) => { const st = (state.rechtStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
export const activeRules = (state) => (state.recht?.rules ?? []).filter((r) => r.active);
export const activeRule = (state, kind) => activeRules(state).find((r) => r.kind === kind) ?? null;

// ---------- Eigene Erfahrungen, gezählt über 30 Tage (wie ein Gedächtnis mit Zeitstempel) ----------
export function note(n, key, t, ev = null) {
  initRechtVillager(n);
  const l = (n.recht.log[key] ??= []);
  l.push({ t, ev }); if (l.length > 12) l.shift();
}
export const recent = (state, n, key) => (n.recht?.log?.[key] ?? []).filter((x) => state.t - x.t < WINDOW);
export const countOf = (state, n, key) => recent(state, n, key).length;

// ---------- Regeltreue 0..1: aus Haltungen und Charakter, ohne Zufall; Ermahnungen und Strafen verschieben sie je Regelart ----------
export function regeltreue(state, n, kind = null) {
  const a = n.attitudes ?? {}, w = n.w ?? {};
  const v = 0.55 + 0.12 * (a.arbeit ?? 0) / 100 + 0.1 * (a.geben ?? 0) / 100 - 0.08 * (a.tratsch ?? 0) / 100 - 0.12 * (n.curious ? 1 : 0) - 0.1 * ((n.grudge ?? 1) - 1) + 0.04 * ((n.forgive ?? 1) - 1)
    - 0.06 * ((w.social ?? 1) - 1) + (kind ? n.recht?.mod?.[kind] ?? 0 : 0);
  return clamp(v, 0, 1);
}
export const treueWord = (t) => (t >= 0.7 ? 'sehr regeltreu' : t >= 0.5 ? 'regeltreu' : t >= 0.35 ? 'nimmt es mit Regeln nicht so genau' : 'hält sich ungern an Regeln');

// Wie sehr eine Regel jemanden persönlich betrifft: −1 (schränkt ein) .. 1 (schützt)
export function affected(state, n, kind) {
  const c = (k) => countOf(state, n, k), stimme = isStimme(state, n.name);
  switch (kind) {
    case 'schulden-frist': return clamp((debtsOf(state, n.name, 'from').length ? 0.7 : 0) - (debtsOf(state, n.name, 'to').length ? 0.7 : 0) + Math.min(0.5, c('schuld') * 0.2), -1, 1);
    case 'wort-halten': return clamp(Math.min(1, c('verlass') / 3) - Math.min(1, c('verpasst') / 3), -1, 1);
    case 'nachtruhe': return clamp(Math.min(1, c('laerm') / 2) - Math.min(1, c('nachtschwaermer') / 3) * 0.8, -1, 1);
    case 'kein-spott': return clamp(Math.min(1, c('spott') / 3) - Math.min(1, c('gespottet') / 3), -1, 1);
    case 'kasse-offen': return clamp((state.macht?.contrib?.[n.name] ? 0.6 : 0) - (stimme ? 0.8 : 0) + Math.min(0.8, c('griff') * 0.8), -1, 1);
    case 'kein-mondtau': return clamp(Math.min(1, c('mondtau') / 2) - (n.rausch?.herstellt?.mondtau || (n.rausch?.sucht?.mondtau ?? 0) >= 0.3 ? 0.9 : 0), -1, 1); // wer es herstellt oder braucht, ist dagegen
    case 'platz-trunk': return clamp(Math.min(1, c('rauschlaerm') / 2) - 0.8 * Math.min(1, c('trunkenheit') / 2), -1, 1);
    default: return eigenAffected(state, n, kind);
  }
}
// Haltung zu einem Vorschlag (prop = { kind, by, id, aufhebung }): Betroffenheit, Haltungen, Vertrauen in den Vorschlagenden, Vorbild, Ruf, Regeltreue und Gehörtes
export function stance(state, n, prop) {
  const rule = prop.aufhebung != null ? state.recht.rules.find((r) => r.id === prop.aufhebung) : null;
  if (rule) { // Aufheben: das Gegenteil der Haltung zur Regel, dazu eigene Strafen
    const s = stance(state, n, { kind: rule.kind, by: rule.by, id: rule.proposalId, rule: true });
    return clamp(-s + 15 * Math.min(3, n.recht?.sanc?.[rule.id] ?? 0) + (n.recht?.heard?.[prop.id] ?? 0) + (n.name === prop.by ? 40 : 0), -100, 100);
  }
  const k = ruleKind(state, prop.kind), by = prop.by, mine = n.name === by;
  const personal = (x) => 55 * affected(state, x, prop.kind) + 20 * ((x.attitudes?.[k.att[0]] ?? 0) / 100) * k.att[1] + 40 * (regeltreue(state, x) - 0.5);
  const tr = mine ? 1 : clamp((peekRelation(n.rel, by).trust - 40) / 60, -1, 1), model = n.vorbild ? npcNamed(state, n.vorbild) : null;
  const v = personal(n) + 20 * tr + (model ? 0.25 * personal(model) : 0) + 15 * (rufScore(state, by) / 100) + (n.recht?.heard?.[prop.id] ?? 0) + (mine ? 30 : 0);
  return Math.round(clamp(v, -100, 100));
}
export const stanceWord = (v) => (v >= 40 ? 'klar dafür' : v > 0 ? 'eher dafür' : v > -40 ? 'eher dagegen' : 'klar dagegen');

// ---------- Vorschlag: aus eigenen gezählten Erfahrungen ----------
export function proposalWish(state, n) {
  const r = state.recht;
  if (activeRules(state).length >= MAX_RULES || r.proposals.some((p) => p.by === n.name && p.status !== 'beschlossen' && p.status !== 'abgelehnt' && p.status !== 'verworfen')) return null;
  let best = null;
  for (const [kind, k] of Object.entries(RULE_KINDS)) {
    if (activeRule(state, kind) || r.proposals.some((p) => p.kind === kind && ['offen', 'ladung'].includes(p.status)) || state.t - (r.lastKind[kind] ?? -Infinity) < KIND_PAUSE || state.t - (r.rejected[kind] ?? -Infinity) < REJECT_PAUSE) continue;
    const c = countOf(state, n, k.log);
    if (c < k.need) continue;
    const drive = c / k.need + 0.3 * ehrgeiz(state, n) + 0.2 * standing(state, n);
    if (!best || drive > best.drive) best = { kind, drive, count: c, reason: k.why(c), cause: recent(state, n, k.log).at(-1)?.ev ?? null };
  }
  for (const w of eigenWuensche(state, n)) { // selbst erfundene Regeln aus eigenen Mustern (nur mit Eigensinn)
    const kind = w.kind;
    if (activeRule(state, kind) || r.proposals.some((p) => p.kind === kind && ['offen', 'ladung'].includes(p.status)) || state.t - (r.lastKind[kind] ?? -Infinity) < KIND_PAUSE || state.t - (r.rejected[kind] ?? -Infinity) < REJECT_PAUSE) continue;
    const drive = w.count / ruleKind(state, kind).need + 0.3 * ehrgeiz(state, n) + 0.2 * standing(state, n);
    if (!best || drive > best.drive) best = { kind, drive, count: w.count, reason: ruleKind(state, kind).why(w.count), cause: w.cause };
  }
  return best;
}
// Wer sich über eine Regel selbst ärgert (mindestens drei eigene Strafen) oder klar dagegen ist (Haltung höchstens −50), will sie abschaffen
export function repealWish(state, n) {
  const r = state.recht;
  if (r.proposals.some((p) => p.by === n.name && p.status !== 'beschlossen' && p.status !== 'abgelehnt' && p.status !== 'verworfen')) return null; // jeder höchstens einer (wie bei neuen Regeln)
  for (const rule of activeRules(state)) {
    if (state.t - rule.since < REPEAL_AFTER || r.proposals.some((p) => p.aufhebung === rule.id && (['offen', 'ladung'].includes(p.status) || state.t - p.since < KIND_PAUSE)) || state.t - (rule.repealNo ?? -Infinity) < REJECT_PAUSE) continue; // nach einem Vorschlag KIND_PAUSE, nach einer Ablehnung REJECT_PAUSE Pause
    const sanc = n.recht?.sanc?.[rule.id] ?? 0, st = stance(state, n, { kind: rule.kind, by: rule.by, id: rule.proposalId, rule: true });
    if (sanc >= REPEAL_SANCTIONS) return { rule, reason: `wurde wegen der Regel „${ruleKind(state, rule.kind).label}“ schon ${mal(sanc)} belangt und will die Regel abschaffen`, cause: rule.eventId };
    if (st <= REPEAL_STANCE) return { rule, reason: `hält nichts von der Regel „${ruleKind(state, rule.kind).label}“ (Haltung ${st}) und will die Regel abschaffen`, cause: rule.eventId };
  }
  return null;
}

export function makeProposal(state, n, wish) {
  const r = state.recht, rep = wish.rule ?? null, kind = rep ? rep.kind : wish.kind;
  if (!rep) eigenEintragen(state, kind); // eine selbst erfundene Art wird beim Vorschlag im Zustand festgehalten
  const k = ruleKind(state, kind);
  const p = { id: ++r.seq, kind, by: n.name, since: state.t, status: 'offen', aufhebung: rep ? rep.id : null, eventId: null };
  p.eventId = emit(state, { type: 'vorschlag', actor: n.name, cause: wish.cause ?? null, reason: wish.reason,
    text: rep ? `${n.name} schlägt vor, die Regel aufzuheben: ${k.beschluss}` : `${n.name} schlägt vor: ${k.beschluss}` });
  r.proposals.push(p); if (r.proposals.length > 30) r.proposals.shift();
  if (!rep) r.lastKind[kind] = state.t;
  n.recht.heard[p.id] = 0;
  addEpisode(n.mem, { t: state.t, who: [], kind: 'vorschlag', feeling: 10, event: p.eventId, text: rep ? `Ich habe vorgeschlagen, die Regel „${k.label}“ abzuschaffen.` : `Ich habe eine Regel vorgeschlagen: ${k.beschluss}.` });
  rechtStat(state, rep ? 'aufhebungsvorschlaege' : 'vorschlaege');
  return p;
}

// Einmal pro Nacht: Vorschläge verlaufen, hängengebliebene Einladungen lösen, neue Vorschläge kommen auf (jeder höchstens einer)
export const proposalsDaily = (state) => withX(state, () => daily(state));
// Eine Einladung, die ohne Abstimmung endete, gibt den Vorschlag wieder frei
export function unstick(state) {
  const r = state.recht;
  for (const p of r.proposals) if (p.status === 'ladung' && !state.npcs.some((x) => x.plan?.kind === 'abstimmung' && x.plan.proposalId === p.id)) p.status = 'offen';
  if (r.voting != null && !state.npcs.some((x) => x.plan?.kind === 'abstimmung' && x.plan.proposalId === r.voting)) r.voting = null;
}
function daily(state) {
  const r = state.recht;
  unstick(state);
  for (const p of r.proposals) {
    if (p.status === 'offen' && state.t - p.since >= PROPOSAL_LIFE) {
      p.status = 'verworfen'; rechtStat(state, 'verlaufen');
      emit(state, { type: 'verworfen', actor: p.by, cause: p.eventId, reason: 'hat in zehn Tagen keine Abstimmung zustande gebracht und lässt den Vorschlag fallen', text: `Der Vorschlag von ${p.by} verläuft im Sand` });
    }
  }
  tidy(state);
  for (const n of state.npcs) {
    const w = proposalWish(state, n);
    if (w && rnd(state, 0, 1) < 0.25 + 0.4 * ehrgeiz(state, n)) { makeProposal(state, n, w); continue; }
    const rp = !w && repealWish(state, n);
    if (rp && rnd(state, 0, 1) < 0.3) makeProposal(state, n, rp);
  }
}
// Nachts aufräumen: Weigerungen klingen ab (−1 je 10 Tage ohne neue), alte aufgehobene Regeln und verwaiste Einträge nach ID verschwinden
export const COOL_DECAY = 10 * DAY, KEEP_REPEALED = 12;
function tidy(state) {
  const r = state.recht;
  const names = Object.keys(r.cool ?? {});
  if (names.length) {
    const at = (r.coolAt ??= {});
    for (const k of names) {
      at[k] ??= state.t;
      if (state.t - at[k] >= COOL_DECAY) { r.cool[k]--; at[k] = state.t; }
      if (!(r.cool[k] > 0)) { delete r.cool[k]; delete at[k]; }
    }
  }
  for (const k of Object.keys(r.coolAt ?? {})) if (r.cool[k] == null) delete r.coolAt[k];
  eigenTidy(state); // nur mit Eigensinn: verfallene Muster und ungebrauchte eigene Arten
  const used = new Set(r.cases.filter((c) => c.status === 'offen').map((c) => c.rule));
  for (const p of r.proposals) if (p.aufhebung != null && ['offen', 'ladung'].includes(p.status)) used.add(p.aufhebung);
  const old = r.rules.filter((x) => !x.active).sort((a, b) => (b.repealedAt ?? 0) - (a.repealedAt ?? 0)), drop = new Set(old.slice(KEEP_REPEALED).filter((x) => !used.has(x.id)));
  if (drop.size) r.rules = r.rules.filter((x) => !drop.has(x));
  const ruleIds = new Set(r.rules.map((x) => x.id)), propIds = new Set([...r.proposals.map((p) => p.id), ...r.rules.map((x) => x.proposalId)]);
  for (const n of state.npcs) {
    for (const k of Object.keys(n.recht?.sanc ?? {})) if (!ruleIds.has(+k)) delete n.recht.sanc[k];
    for (const k of Object.keys(n.recht?.heard ?? {})) if (!propIds.has(+k)) delete n.recht.heard[k];
  }
}
// Rechenhilfe für den Ruf der Regel (für Tests und Anzeige): wie viele Anwesende dafür sind
export const tally = (state, voters, prop) => { const yes = voters.filter((v) => stance(state, v, prop) > 0).length; return { yes, no: voters.length - yes, passed: yes * 2 > voters.length && voters.length >= VOTE_MIN }; };
// Wort halten: ein wenig mehr Gewicht auf eine Verabredung, wenn es die Regel gibt
export const wortBias = (state, n) => (activeRule(state, 'wort-halten') ? 0.1 * regeltreue(state, n, 'wort-halten') : 0);
// Wer wegen der Weigerung mehrfach als unnachgiebig gilt, bekommt seltener Zusagen (Faktor auf die Bereitschaft, Einladungen anzunehmen)
export const rechtCool = (state, name) => clamp(0.12 * Math.max(0, (state.recht?.cool?.[name] ?? 0) - 1), 0, 0.3);
