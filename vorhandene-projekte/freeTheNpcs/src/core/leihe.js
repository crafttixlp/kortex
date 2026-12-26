// Leihen: Wer sich etwas nicht leisten kann, bittet jemanden um Geld, dem er vertraut. Der Verleiher entscheidet nach eigenen Zahlen.
// Dazu die Schulden: Rückzahlung beim Treffen, Mahnung, Erlass oder Bruch nach drei Wochen Verzug.
import { dist, clamp } from './world.js';
import { pick } from './rng.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { feel, nudge } from './influence.js';
import { stir } from './inner.js';
import { teach } from './lessons.js';
import { SHARED_ACTIONS, PLAN_KINDS } from './plans.js';
import { festWish, FEST_MIN_MONEY } from './fest.js';
import { giveUp, endPlan, plog } from './planning.js';
import { noteStageChange } from './social.js';
import { onLateDebt } from './verstoss.js';
import { maybeSecret } from './geheimnis.js';
import { onRepay } from './luege.js';
import { npcNamed, say, MEAL_COST } from './util.js';
import { rauschGeldNot } from './rausch.js';
import {
  loanDecision, wealthWord, debtsOf, owes, canAfford, forgives, econStat, LOAN_MIN, LOAN_MAX, LOAN_TERM, CUSHION, MAX_DEBTS, FORGIVE_AFTER,
} from './economy.js';

const DAY = 1440, LOAN_PAUSE = 10 * DAY, round5 = (v) => clamp(Math.round(v / 5) * 5, LOAN_MIN, LOAN_MAX), nameOf = (state, x) => npcNamed(state, x);
// Wofür n Geld bräuchte: Essen, ein Fest oder ein Geschenk, das er sich sonst nicht leisten kann. { amount, strength, reason } oder null.
export function loanNeed(state, n) {
  const have = Math.round(n.money);
  if (n.needs.hunger < 40 && n.money < MEAL_COST) return { amount: 20, strength: 0.8, reason: `hat nur ${have} € und kann sich nichts zu essen kaufen` };
  if (n.money < FEST_MIN_MONEY - 15 && festWish(state, { ...n, money: FEST_MIN_MONEY })) return { amount: round5(FEST_MIN_MONEY - n.money), strength: 0.5, reason: `will ein Fest geben, hat aber nur ${have} €` };
  if (n.money < 12) {
    const g = state.npcs.find((o) => o !== n && PLAN_KINDS.geschenk.wish(state, { ...n, money: 20 }, o));
    if (g) return { amount: round5(30 - n.money), strength: 0.46, reason: `will ${g.name} etwas schenken, hat aber nur ${have} €` };
  }
  return rauschGeldNot(state, n); // Geldnot durch Abhängigkeit (rausch.js), sonst null
}
// Wunsch von n, o um Geld zu bitten: nur wer Vertrauen (ab 45) und Zuneigung (ab 20) hat, und nur wer nicht schon zwei Schulden trägt.
export function leiheWish(state, n, o) {
  const r = peekRelation(n.rel, o.name);
  if (r.trust < 45 || r.affection < 20 || debtsOf(state, n.name, 'to').length >= MAX_DEBTS || owes(state, n.name, o.name) || state.t - (n.leiheAt?.[o.name] ?? -Infinity) < 3 * DAY || state.t - (n.leiheAt?.['*'] ?? -Infinity) < LOAN_PAUSE
    || wealthWord(state, o) === 'knapp bei Kasse') return null;
  const need = loanNeed(state, n);
  return need && o.money >= CUSHION * need.amount && { strength: need.strength + 0.1 * (r.trust - 45) / 55, reason: need.reason, plan: { amount: need.amount } };
}

const ASK = (L, a) => [`${L}, könntest du mir ${a} € leihen?`, `Ich bin gerade knapp, ${L}. Hättest du ${a} € für mich?`, `${L}, kannst du mir mit ${a} € aushelfen?`];
const GRANT = ['Klar, hier. Gib sie mir bald zurück.', 'Gern, das geht schon in Ordnung.', 'Ich vertraue dir, hier bitte.'];
const REFUSE = ['Tut mir leid, das geht nicht.', 'Bei Geld sage ich lieber nein.', 'Diesmal nicht.'];
const THANKS = ['Danke, ich zahle es zurück!', 'Du rettest mich, danke!', 'Vielen Dank, das vergesse ich nicht.'];

// Läuft jede Spielminute für den Bittenden (n) und den Gefragten (o).
export function runLeihe(state, n, o, p) {
  if (state.t > p.until) return giveUp(state, p, n.name, `hat ${o.name} nicht angetroffen`, `${n.name} gibt die Bitte an ${o.name} auf`);
  if (!(dist(n, o) < 70 && n.action !== 'sleep' && o.action !== 'sleep')) return;
  const need = loanNeed(state, n);
  if (!need) return giveUp(state, p, n.name, 'braucht das Geld inzwischen nicht mehr', `${n.name} verzichtet auf die Bitte an ${o.name}`);
  const amount = need.amount, bitte = plog(state, p, 'bitte', n.name, need.reason, `${n.name} bittet ${o.name} um ${amount} €`, p.events[0]?.id ?? null, o.name);
  say(n, pick(state, ASK(o.name, amount)), state, { akt: 'leihbitte', an: o.name, betrag: amount });
  const dec = loanDecision(state, o, n, amount);
  if (!dec.grant) {
    plog(state, p, 'absage', o.name, dec.reason, `${o.name} lehnt ab, ${n.name} ${amount} € zu leihen`, bitte, n.name);
    econStat(state, 'leihenAbgelehnt'); say(o, pick(state, REFUSE), state, { akt: 'absage', an: n.name });
    adjust(n.rel, o.name, { affection: -1 }, state.t); stir(n, 'trauer', 8, { about: o.name, why: `wurde von ${o.name} bei einer Bitte um Geld abgewiesen`, t: state.t });
    return endPlan(state, p, 'abgesagt');
  }
  o.money -= amount; n.money += amount;
  const id = emit(state, { type: 'leihe', actor: o.name, about: n.name, cause: bitte, reason: dec.reason, text: `${o.name} leiht ${n.name} ${amount} €` });
  p.events.push({ type: 'leihe', id });
  state.debts.push({ id: ++state.debtSeq, from: o.name, to: n.name, amount, t: state.t, due: state.t + LOAN_TERM, eventId: id });
  econStat(state, 'leihenGewaehrt'); econStat(state, 'verliehen', amount);
  noteStageChange(state, n, o.name, adjust(n.rel, o.name, { affection: 3, trust: 2 }, state.t), `hat von ${o.name} Geld geliehen bekommen`);
  feel(n, 6, `hat von ${o.name} Geld geliehen bekommen`, state.t); stir(n, 'dankbarkeit', 25, { about: o.name, why: `hat von ${o.name} ${amount} € geliehen bekommen`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'leihe', feeling: 30, dim: 'grosszuegig', event: id, text: `${o.name} hat mir ${amount} € geliehen.` });
  addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'leihe', feeling: 5, event: id, text: `Ich habe ${n.name} ${amount} € geliehen.` });
  say(o, pick(state, GRANT), state, { akt: 'leihen', an: n.name }); say(n, pick(state, THANKS), state, { akt: 'leihdank', an: o.name });
  endPlan(state, p, 'erfüllt');
}

// Wen n wegen Geld aufsuchen will: der Schuldner, der zahlen kann, den Verleiher; der Verleiher bei Verzug den Schuldner.
export function debtPull(state, n) {
  const names = [...debtsOf(state, n.name, 'to').filter((d) => canAfford(n, d)).map((d) => d.from), ...debtsOf(state, n.name, 'from').filter((d) => state.t > d.due).map((d) => d.to)];
  const o = names.map((x) => nameOf(state, x)).find((x) => x && x.arrived && SHARED_ACTIONS.includes(x.action));
  return o ? { name: o.name, action: o.action } : null;
}

// Jede Spielminute: trifft ein Schuldner den Verleiher und hat genug (Betrag + 15 €), zahlt er zurück.
export function stepDebts(state) {
  for (const d of [...state.debts]) {
    const L = nameOf(state, d.from), B = nameOf(state, d.to);
    if (state.t - d.t < DAY || !canAfford(B, d) || !(dist(L, B) < 70 && L.action !== 'sleep' && B.action !== 'sleep')) continue;
    B.money -= d.amount; L.money += d.amount; state.debts.splice(state.debts.indexOf(d), 1);
    const id = emit(state, { type: 'rueckzahlung', actor: B.name, about: L.name, cause: d.eventId, reason: `hat wieder Geld (${Math.round(B.money + d.amount)} €) und zahlt ${L.name} die ${d.amount} € zurück`, text: `${B.name} zahlt ${L.name} ${d.amount} € zurück` });
    econStat(state, 'zurueckgezahlt'); if (state.t > d.due) econStat(state, 'spaetZurueck');
    adjust(L.rel, B.name, { trust: 4 }, state.t); adjust(B.rel, L.name, { trust: 1 }, state.t);
    feel(L, 4, `hat von ${B.name} das Geliehene zurückbekommen`, state.t); stir(B, 'stolz', 10, { why: 'hat die Schulden beglichen', t: state.t }); nudge(L, 'geben', 1);
    addEpisode(L.mem, { t: state.t, who: [B.name], kind: 'rueckzahlung', feeling: 30, dim: 'verlaesslich', event: id, text: `${B.name} hat mir die ${d.amount} € zurückgezahlt.` });
    addEpisode(B.mem, { t: state.t, who: [L.name], kind: 'rueckzahlung', feeling: 10, event: id, text: `Ich habe ${L.name} die ${d.amount} € zurückgezahlt.` });
    teach(state, L, { kind: 'schulden', key: B.name, good: true }, `hat erlebt, dass ${B.name} ${d.amount} € zurückgezahlt hat`, id);
    onRepay(state, B, L, d, id);
    say(B, `Hier, ${L.name}, deine ${d.amount} € mit Dank.`, state, { akt: 'zurueck', an: L.name, betrag: d.amount }); say(L, 'Danke, das ist anständig.', state, { akt: 'anstaendig', an: B.name });
  }
}

// Einmal pro Tag: Verzug bemerken (Ärger, Lehre, Ruf), nach drei Wochen Verzug erlassen oder bitter abschreiben.
export function settleDebts(state) {
  for (const d of [...state.debts]) {
    const L = nameOf(state, d.from), B = nameOf(state, d.to), late = state.t - d.due;
    if (late > 0 && !d.late) {
      d.late = state.t; econStat(state, 'ueberfaellig');
      stir(L, 'aerger', 30, { about: B.name, why: `wartet auf ${d.amount} € von ${B.name}`, t: state.t }); adjust(L.rel, B.name, { trust: -3 }, state.t);
      teach(state, L, { kind: 'schulden', key: B.name, good: false }, `wartet auf ${d.amount} €, die ${B.name} schuldet`, d.eventId);
      addEpisode(L.mem, { t: state.t, who: [B.name], kind: 'schuld', feeling: -30, dim: 'verlaesslich', event: d.eventId, text: `${B.name} hat die geliehenen ${d.amount} € nicht pünktlich zurückgezahlt.` });
      maybeSecret(state, B, 'schulden', { about: L.name, fact: `${B.name} schuldet ${L.name} noch ${d.amount} € und schämt sich dafür`, eventId: d.eventId }); onLateDebt(state, L, B, d);
    }
    if (late < FORGIVE_AFTER) continue;
    state.debts.splice(state.debts.indexOf(d), 1);
    const fine = forgives(L, B);
    emit(state, fine
      ? { type: 'erlass', actor: L.name, about: B.name, cause: d.eventId, reason: (L.forgive ?? 1) > 1 ? `vergibt leicht und will ${B.name} die ${d.amount} € nicht nachtragen` : `mag ${B.name} und lässt die ${d.amount} € nicht zwischen beiden stehen`, text: `${L.name} erlässt ${B.name} die Schuld` }
      : { type: 'schuldenstreit', actor: L.name, about: B.name, cause: d.eventId, reason: `hat drei Wochen auf ${d.amount} € gewartet und schreibt den Betrag enttäuscht ab`, text: `${L.name} schreibt die Schuld von ${B.name} ab und wendet sich enttäuscht ab` });
    if (fine) {
      econStat(state, 'erlassen'); stir(B, 'dankbarkeit', 40, { about: L.name, why: 'wurde von einer Schuld befreit', t: state.t });
      adjust(B.rel, L.name, { affection: 5, trust: 3 }, state.t); feel(B, 8, `wurde von ${L.name} von der Schuld befreit`, state.t);
    } else {
      econStat(state, 'abgeschrieben');
      noteStageChange(state, L, B.name, adjust(L.rel, B.name, { affection: -12, trust: -15 }, state.t), `wurde bei Geld von ${B.name} enttäuscht`);
      adjust(B.rel, L.name, { affection: -3 }, state.t); teach(state, L, { kind: 'schulden', key: B.name, good: false }, `hat ${d.amount} € an ${B.name} abschreiben müssen`, d.eventId);
    }
  }
}
