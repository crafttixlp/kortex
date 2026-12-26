// Du und die Regeln: heimlich Geld nehmen. Wer es sieht (wach, innerhalb von 90 Pixeln), entscheidet nach eigenen Zahlen wie bei den Bewohnern
// (reactionScores in verstoss.js): übersehen, ermahnen, dem Bestohlenen sagen oder der Dorfstimme melden. Ohne Zeugen bleibt es geheim.
// Die Dorfstimme verhängt höchstens eine Buße (sanctionChance in verstoss.js). Die Regeln der Bewohner (recht.js) kennen dich nicht als Täter, daher
// ist das hier eine schlanke Spielerfassung statt recordViolation.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { clamp, dist } from './world.js';
import { adjust, peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { spreadRuf } from './village.js';
import { flow } from './economy.js';
import { teach } from './lessons.js';
import { say, withX } from './util.js';
import { reactionScores, sanctionChance } from './verstoss.js';
import { DU, DAY, fail, good, bereit, naechster, erzaehle } from './du-basis.js';

const SEE = 90, AMOUNT_MIN = 3, AMOUNT_MAX = 8, MIN_VICTIM_MONEY = 6;
const nameOf = (state, name) => state.npcs.find((n) => n.name === name);
export const BREAK_KINDS = ['diebstahl'];

export const nehmenFehlt = (state) => bereit(state) ?? (!naechster(state, 55) ? 'Dafür musst du bei einem Bewohner stehen.' : null);
export function duBreakRule(state, kind = 'diebstahl') {
  const e = bereit(state), d = state.du;
  if (e) return fail(e);
  if (!BREAK_KINDS.includes(kind)) return fail('Das kannst du hier nicht tun.');
  const v = naechster(state, 55);
  if (!v) return fail('Dafür musst du bei einem Bewohner stehen.');
  if (v.money < MIN_VICTIM_MONEY) return fail(`Bei ${v.name} ist nichts zu holen.`);
  const amount = clamp(Math.round(v.money * 0.3), 3, 12), before = Math.round(d.money);
  flow(state, v, -amount); d.money += amount;
  const id = emit(state, { type: 'du-diebstahl', actor: DU, about: v.name, reason: `wolltest schnell an Geld kommen (du hattest ${before} €)`, text: `Du nimmst ${v.name} heimlich ${amount} €` });
  const zeugen = state.npcs.filter((x) => x !== v && x.action !== 'sleep' && dist(x, state.player) < SEE);
  withX(state, () => { for (const w of zeugen) zeuge(state, d, w, v, amount, id); });
  return good(`Du hast ${v.name} ${amount} € heimlich weggenommen.`, { amount, victim: v.name, witnesses: zeugen.map((x) => x.name) });
}

function zeuge(state, d, w, v, amount, cause) {
  const c = { offender: DU, harmed: v.name, kind: 'diebstahl' }, sc = reactionScores(state, c, w), mag = Math.max(0, peekRelation(w.rel, v.name).affection) / 100;
  sc.erzaehlen += 0.3 * mag; if (sc.melden > 0) sc.melden += 0.3 * mag; // wer den Bestohlenen mag, schweigt weniger
  const j = Object.fromEntries(Object.keys(sc).map((k) => [k, sc[k] + rnd(state, 0, 0.05)])), act = Object.keys(j).reduce((m, k) => (j[k] > j[m] ? k : m));
  const mem = (text, feeling) => addEpisode(w.mem, { t: state.t, who: [DU, v.name], kind: 'diebstahl', feeling, event: cause, dim: 'verlaesslich', text });
  if (act === 'ignorieren') { adjust(w.rel, DU, { trust: -6, affection: -2 }, state.t); mem(`Ich habe gesehen, wie du ${v.name} Geld genommen hast, aber nichts gesagt.`, -15); return; }
  if (act === 'ermahnen') {
    emit(state, { type: 'ermahnung', actor: w.name, about: DU, cause, reason: `hat gesehen, wie du ${v.name} Geld genommen hast, und spricht dich darauf an`, text: `${w.name} ermahnt dich: So etwas gehört sich nicht` });
    say(w, 'Das gehört sich nicht!', state, { akt: 'ermahnen' }); adjust(w.rel, DU, { trust: -8, affection: -3 }, state.t); mem(`Ich habe dich ermahnt, weil du ${v.name} Geld genommen hast.`, -20); return;
  }
  if (act === 'erzaehlen') { mem(`Ich habe ${v.name} erzählt, dass du Geld genommen hast.`, -20); entdeckt(state, d, v, w, amount, cause); return; }
  d.faelle.push({ id: (d.faelle.at(-1)?.id ?? 0) + 1, harmed: v.name, amount, t: state.t, status: 'offen', reportedBy: w.name, eventId: cause });
  if (d.faelle.length > 20) d.faelle.shift();
  adjust(w.rel, DU, { trust: -8, affection: -3 }, state.t); mem(`Ich habe der Dorfstimme gemeldet, dass du ${v.name} Geld genommen hast.`, -20);
}

// Der Bestohlene erfährt es: Zorn, Misstrauen, er erzählt weiter; du schuldest ihm Rückgabe und Entschuldigung
function entdeckt(state, d, v, w, amount, cause) {
  const id = emit(state, { type: 'aufgedeckt', actor: w.name, about: DU, cause, reason: `hat gesehen, wie du ${v.name} Geld genommen hast, und sagt es ${v.name}`, text: `${w.name} verrät ${v.name}, dass du ${amount} € genommen hast` });
  adjust(v.rel, DU, { affection: -25, trust: -35 }, state.t); stir(v, 'aerger', 50, { about: DU, why: `hat erfahren, dass du ${amount} € genommen hast`, t: state.t });
  addEpisode(v.mem, { t: state.t, who: [DU, w.name], kind: 'diebstahl', feeling: -60, dim: 'verlaesslich', source: w.name, event: id, text: `${w.name} hat mir erzählt, dass du mir ${amount} € genommen hast.` });
  teach(state, v, { kind: 'fremder', key: DU, good: false }, `hat erfahren, dass du ${amount} € genommen hast`, id);
  spreadRuf(state, { teller: w.name, listener: v.name, about: DU, dim: 'verlaesslich', sign: -1 }, id); erzaehle(state, v, 'verlaesslich', -1, id);
  const o = d.owes.find((x) => x.to === v.name);
  if (o) o.amount += amount; else d.owes.push({ to: v.name, amount, t: state.t, eventId: id });
}

// Jede Nacht: gemeldete Fälle, die die Dorfstimme aufgreift (oder nicht)
export function duFaelleTaeglich(state) {
  const d = state.du, stimme = state.macht?.stimme && nameOf(state, state.macht.stimme);
  for (const c of d.faelle) {
    if (c.status !== 'offen' || state.t - c.t < 360) continue;
    if (!stimme) { if (state.t - c.t > 5 * DAY) c.status = 'ohne-folge'; continue; } // niemand, der es ahndet (auch nicht, wenn du selbst das Amt hast)
    if (rnd(state, 0, 1) >= sanctionChance(state, stimme, { name: DU })) { c.status = 'verschont'; continue; }
    const amount = clamp(AMOUNT_MIN + d.faelle.filter((x) => x.id < c.id && x.status === 'sanktioniert').length, AMOUNT_MIN, AMOUNT_MAX), m = state.macht;
    c.status = 'sanktioniert';
    const sid = emit(state, { type: 'sanktion', actor: stimme.name, about: DU, cause: c.eventId, reason: `hat vom Diebstahl bei ${c.harmed} erfahren und verlangt ${amount} € für die Dorfkasse`, text: `${stimme.name} verlangt von dir ${amount} € Buße` });
    if (d.money < amount + 2) { adjust(stimme.rel, DU, { trust: -4 }, state.t); continue; } // wer nicht zahlen kann, bleibt mit der Sache allein
    d.money -= amount; m.kasse += amount; m.soll += amount;
    emit(state, { type: 'busse', actor: DU, about: stimme.name, cause: sid, reason: `hast ${c.harmed} Geld genommen und akzeptierst die Buße der Dorfstimme`, text: `Du zahlst ${amount} € Buße in die Dorfkasse` });
    adjust(stimme.rel, DU, { trust: 1 }, state.t);
  }
}
