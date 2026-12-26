// Du und das Geld: Leihen, Zurückzahlen und die Folgen von Verzug. Der Verleiher entscheidet mit loanDecision (economy.js) nach eigenen Zahlen;
// deine Schulden stehen in state.du.schulden (die Schuldenliste der Bewohner, state.debts, rechnet mit Namen von Bewohnern und kennt dich nicht).
import { emit } from './events.js';
import { dayNo } from './world.js';
import { adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { stir } from './inner.js';
import { teach } from './lessons.js';
import { say } from './util.js';
import { flow, loanDecision, forgives, LOAN_MIN, LOAN_MAX, LOAN_TERM, MAX_DEBTS, FORGIVE_AFTER } from './economy.js';
import { DU, fail, good, bereit, naechster, duWort, erzaehle } from './du-basis.js';

const NEAR = 70;
const nameOf = (state, name) => state.npcs.find((n) => n.name === name);

export const leihenFehlt = (state) => {
  const d = state.du, n = bereit(state) ? null : naechster(state, NEAR);
  return bereit(state) ?? (!n ? 'Dafür musst du bei einem Bewohner stehen.' : d.schulden.length >= MAX_DEBTS ? 'Du hast schon zu viele Schulden.' : d.schulden.some((s) => s.from === n.name) ? `Du schuldest ${n.name} noch Geld.` : n.action === 'sleep' ? `${n.name} schläft gerade.` : null);
};
export const zurueckFehlt = (state) => bereit(state) ?? (!state.du.schulden.length ? 'Du schuldest niemandem etwas.' : !state.du.schulden.some((x) => { const L = nameOf(state, x.from); return L && Math.hypot(L.x - state.player.x, L.y - state.player.y) < NEAR; }) ? `Dafür musst du bei ${state.du.schulden.map((x) => x.from).join(' oder ')} sein.` : null);
// Um Geld bitten: nur wer bei dem Bewohner steht, höchstens zwei Schulden, nie bei dem, dem du schon etwas schuldest
export function duBorrow(state, npcName, amount) {
  const e = bereit(state), d = state.du, L = nameOf(state, npcName);
  if (e) return fail(e);
  if (!L) return fail('Diesen Bewohner kennst du nicht.');
  if (!Number.isFinite(amount) || amount < LOAN_MIN || amount > LOAN_MAX) return fail(`Du kannst zwischen ${LOAN_MIN} und ${LOAN_MAX} € leihen.`);
  if (Math.hypot(L.x - state.player.x, L.y - state.player.y) >= NEAR) return fail(`Dafür musst du bei ${L.name} sein.`);
  if (L.action === 'sleep') return fail(`${L.name} schläft gerade.`);
  if (d.schulden.length >= MAX_DEBTS) return fail('Du hast schon zu viele Schulden, zahl erst etwas zurück.');
  if (d.schulden.some((s) => s.from === L.name)) return fail(`Du schuldest ${L.name} noch Geld.`);
  const bitte = emit(state, { type: 'du-bitte', actor: DU, about: L.name, reason: `brauchtest Geld (du hast ${Math.round(d.money)} €)`, text: `Du bittest ${L.name} um ${amount} €` });
  const dec = loanDecision(state, L, { name: DU }, amount);
  if (!dec.grant) {
    emit(state, { type: 'du-absage', actor: L.name, about: DU, cause: bitte, reason: duWort(dec.reason), text: `${L.name} lehnt ab, dir ${amount} € zu leihen` });
    adjust(L.rel, DU, { affection: -1 }, state.t); say(L, 'Tut mir leid, das geht nicht.', state, { akt: 'absage' });
    return fail(`${L.name} lehnt ab. ${L.name} ${duWort(dec.reason)}.`);
  }
  flow(state, L, -amount); d.money += amount;
  const id = emit(state, { type: 'leihe', actor: L.name, about: DU, cause: bitte, reason: duWort(dec.reason), text: `${L.name} leiht dir ${amount} €` });
  d.schulden.push({ from: L.name, amount, t: state.t, due: state.t + LOAN_TERM, eventId: id, late: null });
  adjust(L.rel, DU, { affection: 3, trust: 2 }, state.t); feel(L, 2, 'hat dir Geld geliehen', state.t);
  addEpisode(L.mem, { t: state.t, who: [DU], kind: 'leihe', feeling: 5, event: id, text: `Ich habe dir ${amount} € geliehen.` });
  say(L, 'Klar, hier. Gib sie mir bald zurück.', state, { akt: 'leihen' });
  return good(`${L.name} leiht dir ${amount} €. Du musst sie bis Tag ${dayNo(state.t + LOAN_TERM)} zurückgeben.`, { amount });
}

// Zurückzahlen: bei dem Verleiher, dem du etwas schuldest (npcName oder der nächste, der in Frage kommt)
export function duRepay(state, npcName = null) {
  const e = bereit(state), d = state.du;
  if (e) return fail(e);
  if (!d.schulden.length) return fail('Du schuldest niemandem etwas.');
  const s = d.schulden.find((x) => (npcName ? x.from === npcName : true) && nameOf(state, x.from) && Math.hypot(nameOf(state, x.from).x - state.player.x, nameOf(state, x.from).y - state.player.y) < NEAR);
  if (!s) return fail(`Dafür musst du bei ${npcName ?? d.schulden.map((x) => x.from).join(' oder ')} sein.`);
  if (d.money < s.amount) return fail(`Dir fehlen noch ${Math.ceil(s.amount - d.money)} €, um ${s.from} zurückzuzahlen.`);
  const L = nameOf(state, s.from), late = state.t > s.due;
  d.money -= s.amount; flow(state, L, s.amount); d.schulden.splice(d.schulden.indexOf(s), 1);
  const id = emit(state, { type: 'du-rueckzahlung', actor: DU, about: L.name, cause: s.eventId, reason: `hast wieder Geld (${Math.round(d.money + s.amount)} €) und zahlst ${L.name} die ${s.amount} € zurück${late ? ', wenn auch spät' : ''}`, text: `Du zahlst ${L.name} ${s.amount} € zurück` });
  adjust(L.rel, DU, { trust: late ? 2 : 4 }, state.t); feel(L, 4, 'hat von dir das Geliehene zurückbekommen', state.t);
  addEpisode(L.mem, { t: state.t, who: [DU], kind: 'rueckzahlung', feeling: 30, dim: 'verlaesslich', event: id, text: `Du hast mir die ${s.amount} € zurückgezahlt.` });
  teach(state, L, { kind: 'schulden', key: DU, good: true }, `hat erlebt, dass du ${s.amount} € zurückgezahlt hast`, id);
  erzaehle(state, L, 'verlaesslich', 1, id); say(L, 'Danke, das ist anständig.', state, { akt: 'anstaendig' });
  return good(`Du hast ${L.name} ${s.amount} € zurückgezahlt.`, { amount: s.amount });
}

// Jede Nacht: Verzug ärgert den Verleiher, nach drei Wochen Verzug erlässt er die Schuld oder schreibt sie bitter ab
export function duSchuldenTaeglich(state) {
  const d = state.du;
  for (const s of [...d.schulden]) {
    const L = nameOf(state, s.from), late = state.t - s.due;
    if (!L) { d.schulden.splice(d.schulden.indexOf(s), 1); continue; }
    if (late > 0 && !s.late) {
      s.late = state.t;
      const id = emit(state, { type: 'du-schuld-ueberfaellig', actor: L.name, about: DU, cause: s.eventId, reason: `wartet auf ${s.amount} € von dir`, text: `${L.name} wartet auf die ${s.amount} € von dir` });
      stir(L, 'aerger', 30, { about: DU, why: `wartet auf ${s.amount} € von dir`, t: state.t }); adjust(L.rel, DU, { trust: -3 }, state.t);
      teach(state, L, { kind: 'schulden', key: DU, good: false }, `wartet auf ${s.amount} €, die du schuldest`, s.eventId);
      addEpisode(L.mem, { t: state.t, who: [DU], kind: 'schuld', feeling: -30, dim: 'verlaesslich', event: id, text: `Du hast die geliehenen ${s.amount} € nicht pünktlich zurückgezahlt.` });
      erzaehle(state, L, 'verlaesslich', -1, id);
    }
    if (late >= FORGIVE_AFTER) abschreiben(state, d, s, L);
  }
}
function abschreiben(state, d, s, L) {
  d.schulden.splice(d.schulden.indexOf(s), 1);
  const fine = forgives(L, { name: DU });
  if (fine) {
    emit(state, { type: 'erlass', actor: L.name, about: DU, cause: s.eventId, reason: `mag dich oder vergibt leicht und lässt die ${s.amount} € nicht zwischen euch stehen`, text: `${L.name} erlässt dir die Schuld` });
    adjust(L.rel, DU, { affection: 1 }, state.t);
  } else {
    const id = emit(state, { type: 'schuldenstreit', actor: L.name, about: DU, cause: s.eventId, reason: `hat drei Wochen auf ${s.amount} € gewartet und schreibt den Betrag enttäuscht ab`, text: `${L.name} schreibt deine Schuld ab und wendet sich enttäuscht ab` });
    adjust(L.rel, DU, { affection: -12, trust: -15 }, state.t);
    teach(state, L, { kind: 'schulden', key: DU, good: false }, `hat ${s.amount} € an dich abschreiben müssen`, id);
    addEpisode(L.mem, { t: state.t, who: [DU], kind: 'schuld', feeling: -40, dim: 'verlaesslich', event: id, text: `Ich habe die ${s.amount} € von dir abgeschrieben.` });
    erzaehle(state, L, 'verlaesslich', -1, id);
  }
}
// Beim Auszug mit offenen Schulden: der Verleiher schreibt sie ab
export function duSchuldenAufgeben(state) {
  const d = state.du;
  for (const s of [...d.schulden]) {
    d.schulden.splice(d.schulden.indexOf(s), 1);
    const L = nameOf(state, s.from);
    if (L && !forgives(L, { name: DU })) { adjust(L.rel, DU, { affection: -12, trust: -15 }, state.t); erzaehle(state, L, 'verlaesslich', -1); }
  }
}
