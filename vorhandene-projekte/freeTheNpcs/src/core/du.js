// Du als Bewohner (optional): ein eigenes Haus, Geld, Beruf und dieselben Bedürfnisse wie alle. Ohne Einzug (state.du === null) bleibst du Besucher
// und nichts davon läuft. Die Taten stehen in du-tun.js, du-geld.js, du-recht.js und du-amt.js; hier Zustand, Zeitablauf und Anzeige.
// Rein; Zufall nur beim Einzug und über withX. Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { HOMES, clamp, dayNo, fmtTime } from './world.js';
import { withX, MEAL_COST } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { feel } from './influence.js';
import { assignTalents, describeHobbies } from './hobbies.js';
import { rufScore, rufWord, rufOf, RUF_DIMS } from './village.js';
import { freeHomes, erwachsen } from './leben.js';
import { flow, MAX_DEBTS } from './economy.js';
import { DECAY, SLEEP_GAIN, SLEEP_SLOWDOWN } from './step.js';
import { titelOf } from './beruf-katalog.js';
import { addEpisode } from './memory.js';
import { DU, DAY, HOURLY_HELP_BELOW, fail, good } from './du-basis.js';
import { duSchuldenTaeglich, duSchuldenAufgeben } from './du-geld.js';
import { duFaelleTaeglich } from './du-recht.js';
import { duWahlStunde, duAmtTaeglich, duAmtBeenden } from './du-amt.js';

export { DU } from './du-basis.js';
export const START_MONEY = [20, 45], HELP_FOOD = 35, HELP_PAUSE = DAY, HELP_RADIUS = 120, HELP_MIN_AFFECTION = 20, HELP_MIN_TRUST = 30;

// ---------- Einzug und Auszug ----------
export function becomeResident(state) {
  if (state.du) return fail('Du wohnst schon in Kleinfeld.');
  const home = freeHomes(state)[0];
  if (home == null) return fail('In Kleinfeld ist gerade kein Haus frei.');
  const d = {
    name: DU, age: 30, w: { eat: 1, sleep: 1, work: 1, social: 1, relax: 1 }, trait: '', rel: {}, items: [],
    home, since: state.t, money: 0, needs: { hunger: 70, energy: 70, social: 60, fun: 60 },
    beruf: null, schlaf: null, schulden: [], owes: [], faelle: [], helpAt: {}, hilfen: 0, wahl: null, amt: null, lostAt: null, told: {}, lastHour: Math.floor(state.t / 60),
  };
  withX(state, () => { d.money = Math.round(rnd(state, START_MONEY[0], START_MONEY[1])); assignTalents(state, d); });
  state.du = d;
  state.player.x = HOMES[home].door.x; state.player.y = HOMES[home].door.y; state.player.tx = null; state.player.ty = null;
  emit(state, { type: 'einzug', actor: DU, reason: 'wolltest in Kleinfeld wohnen', text: 'Du ziehst in Kleinfeld ein und bekommst ein eigenes Haus' });
  return good(`Du wohnst jetzt in Kleinfeld, mit ${d.money} € in der Tasche.`);
}
export function leaveResident(state) {
  const d = state.du;
  if (!d) return fail('Du bist schon Besucher.');
  duSchuldenAufgeben(state);
  if (d.amt) duAmtBeenden(state, 'bist ausgezogen', 'Du bist nicht mehr Dorfstimme: du bist aus Kleinfeld ausgezogen');
  emit(state, { type: 'auszug', actor: DU, reason: 'wolltest wieder nur zuschauen', text: 'Du ziehst aus und bist wieder Besucher in Kleinfeld' });
  state.du = null;
  return good('Du bist wieder Besucher und schaust nur zu.');
}

// ---------- Zeit: Bedürfnisse, Hilfe, Wahl ----------
export function stepDu(state, dm) {
  const d = state.du, nd = d.needs, h = dm / 60, asleep = d.schlaf != null && state.t < d.schlaf;
  nd.hunger -= DECAY.hunger * (asleep ? SLEEP_SLOWDOWN : 1) * h;
  nd.energy -= (asleep ? -SLEEP_GAIN : DECAY.energy) * h;
  nd.social -= DECAY.social * h; nd.fun -= DECAY.fun * h;
  for (const k in nd) nd[k] = clamp(nd[k], 0, 100);
  const hr = Math.floor(state.t / 60);
  if (d.lastHour === hr) return;
  d.lastHour = hr;
  withX(state, () => { hilfe(state, d); duWahlStunde(state); });
}

// Hungerst du ganz unten, gibt dir ein Bewohner in der Nähe, der dich mag, etwas zu essen (er entscheidet nach eigenen Zahlen)
function hilfe(state, d) {
  if (d.needs.hunger >= HOURLY_HELP_BELOW || d.needs.hunger >= 100) return;
  const cand = state.npcs.filter((n) => erwachsen(n) && n.action !== 'sleep' && Math.hypot(n.x - state.player.x, n.y - state.player.y) < HELP_RADIUS && n.money >= MEAL_COST + 10 && state.t - (d.helpAt[n.name] ?? -Infinity) >= HELP_PAUSE
    && peekRelation(n.rel, DU).affection >= HELP_MIN_AFFECTION && peekRelation(n.rel, DU).trust >= HELP_MIN_TRUST).sort((a, b) => peekRelation(b.rel, DU).affection - peekRelation(a.rel, DU).affection || a.id - b.id);
  const v = cand[0];
  if (!v) return;
  d.helpAt[v.name] = state.t; d.hilfen++;
  flow(state, v, -MEAL_COST); d.needs.hunger = clamp(d.needs.hunger + HELP_FOOD, 0, 100);
  const aff = Math.round(peekRelation(v.rel, DU).affection);
  const id = emit(state, { type: 'du-hilfe', actor: v.name, about: DU, reason: `sieht, dass du Hunger hast, und mag dich (Zuneigung ${aff})`, text: `${v.name} gibt dir etwas zu essen` });
  adjust(v.rel, DU, { affection: 2, familiarity: 1 }, state.t); feel(v, 4, 'hat dir aus der Not geholfen', state.t);
  addEpisode(v.mem, { t: state.t, who: [DU], kind: 'hilfe', feeling: 20, dim: 'grosszuegig', event: id, text: 'Du hattest großen Hunger, und ich habe dir etwas zu essen gegeben.' });
}

// ---------- Jede Nacht ----------
export const duDaily = (state) => withX(state, () => { duSchuldenTaeglich(state); duFaelleTaeglich(state); duAmtTaeglich(state); });

// ---------- Anzeige ----------
// Dein Ruf im Dorf: dieselbe Rechnung wie bei den Bewohnern (village.js), nur in der Du-Form
export function duRuf(state) {
  const w = rufWord(state, DU);
  const text = w.startsWith('über ') ? 'Über dich wird noch wenig geredet.' : w.startsWith('gilt als') ? `Du giltst als ${w.slice(9)}.` : w.startsWith('hat einen') ? `Du hast einen${w.slice(9)}.` : `${w}.`;
  return { score: Math.round(rufScore(state, DU)), dims: Object.fromEntries(RUF_DIMS.map((k) => [k, Math.round(rufOf(state, DU, k))])), text };
}
export function describeDu(state) {
  const d = state.du;
  if (!d) return ['Du bist Besucher.'];
  const out = [`Haus: Nummer ${d.home + 1}`, `Geld: ${Math.round(d.money)} €`, d.beruf ? `Beruf: ${titelOf(d.beruf)} (${d.beruf.arbeitgeber}), ${Math.round(d.beruf.stunden)} Stunden` : 'Beruf: keiner', `Ruf: ${duRuf(state).text}`];
  for (const s of d.schulden) out.push(`Du schuldest ${s.from} ${s.amount} € bis Tag ${dayNo(s.due)}${state.t > s.due ? ' (überfällig)' : ''}`);
  for (const o of d.owes) out.push(`Du schuldest ${o.to} eine Entschuldigung und ${o.amount} €`);
  if (d.amt) out.push(`Amt: Dorfstimme seit Tag ${dayNo(d.amt.since)}`);
  else if (d.wahl) out.push(`Du kandidierst; Wahl am ${fmtTime(d.wahl.at)}`);
  const h = describeHobbies(d, 3);
  out.push(h.hobby ? `Hobby: ${h.hobby.label} (${h.hobby.level})` : h.count ? `Du übst ${h.tried.map((t) => `${t.label} (${t.level})`).join(', ')}` : 'Noch kein Hobby');
  out.push(`Schulden: ${d.schulden.length} von höchstens ${MAX_DEBTS}`);
  return out;
}
