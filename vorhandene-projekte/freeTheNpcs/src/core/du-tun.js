// Deine Taten als Bewohner: essen, schlafen, arbeiten, einen Beruf annehmen, ein Hobby üben, schenken, kaufen und dich entschuldigen.
// Jede Tat liefert { ok, text } und, wenn sie etwas bewirkt, ein Ereignis von "Du" mit Grund. Sie verlangt den richtigen Ort (sonst ok: false);
// Essen, Schlafen, Arbeiten und Üben lassen die Zeit laufen (advance). Die Prüfungen (*Fehlt) liefern der Oberfläche auch den Hinweis für gesperrte Knöpfe.
import { emit } from './events.js';
import { advance } from './sim.js';
import { clamp } from './world.js';
import { withX, MEAL_COST, WAGE } from './util.js';
import { adjust, peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { ACTIVITIES, activity, practice, levelOf } from './hobbies.js';
import { addItem, itemLabel } from './village.js';
import { flow, askPrice, sellable } from './economy.js';
import { SLEEP_GAIN } from './step.js';
import { BERUFE, NEED_STUNDEN, STELLEN_CAP, titelOf, berufLohn } from './beruf-katalog.js';
import { playerSay } from './player.js';
import { DU, fail, good, bereit, ortFehlt, naechster, erzaehle } from './du-basis.js';

const PLACE_OF = { relax: 'park', social: 'platz', eat: 'baeckerei', sleep: 'home' }; // wo ein Hobby geübt wird (Handlung → Ort)
const round1 = (v) => Math.round(v * 10) / 10;

// ---------- Prüfungen: null, wenn die Tat möglich ist, sonst der Hinweis ----------
export const essenFehlt = (state) => bereit(state) ?? ortFehlt(state, 'baeckerei') ?? (state.du.money < MEAL_COST ? `Eine Mahlzeit kostet ${MEAL_COST} €, du hast nur ${Math.floor(state.du.money)} €.` : state.du.needs.hunger >= 90 ? 'Du bist satt.' : null);
export const schlafenFehlt = (state) => bereit(state) ?? ortFehlt(state, 'home') ?? (state.du.needs.energy >= 90 ? 'Du bist nicht müde.' : null);
export const arbeitFehlt = (state) => bereit(state) ?? (!state.du.beruf ? 'Du hast noch keinen Beruf.' : ortFehlt(state, BERUFE[state.du.beruf.art].ort) ?? (state.du.needs.energy < 15 ? 'Du bist zu erschöpft zum Arbeiten.' : null));
export const hobbyFehlt = (state, id) => {
  const a = activity(id);
  return bereit(state) ?? (!a ? 'Das kennt man in Kleinfeld nicht.' : ortFehlt(state, PLACE_OF[a.place]) ?? (!a.solo && !naechster(state, 70) ? `Für ${a.label} brauchst du ein Gegenüber in der Nähe.` : state.du.needs.energy < 10 ? 'Du bist zu erschöpft.' : null));
};
const ganz = (v) => Math.round(Number(v)); // NaN bleibt NaN
const stunden = (h) => Number.isFinite(Number(h)) ? null : 'Die Stundenzahl muss eine Zahl sein.';
export const schenkenFehlt = (state, amount = 5) => bereit(state) ?? (!Number.isFinite(ganz(amount)) || ganz(amount) < 1 ? 'Der Betrag muss eine ganze Zahl von mindestens 1 € sein.' : !naechster(state, 55) ? 'Dafür musst du bei einem Bewohner stehen.' : state.du.money < ganz(amount) ? `Du hast nur ${Math.floor(state.du.money)} €.` : null);
export const kaufenFehlt = (state) => {
  const e = bereit(state), n = e ? null : naechster(state, 55);
  return e ?? (!n ? 'Dafür musst du bei einem Bewohner stehen.' : !(n.items ?? []).some((it) => sellable(n, it)) ? `${n.name} hat nichts zu verkaufen.` : null);
};
export const entschuldigenFehlt = (state) => bereit(state) ?? (!naechster(state, 55) ? 'Dafür musst du bei einem Bewohner stehen.' : null);

// ---------- Essen und Schlafen ----------
export function duEat(state) {
  const e = essenFehlt(state), d = state.du;
  if (e) return fail(e);
  const before = Math.round(d.needs.hunger);
  d.money -= MEAL_COST; d.needs.hunger = clamp(d.needs.hunger + 55, 0, 100);
  emit(state, { type: 'du-essen', actor: DU, reason: `hattest Hunger (Sattheit ${before})`, text: 'Du isst eine Mahlzeit in der Bäckerei' });
  advance(state, 40);
  return good(`Du hast gegessen und ${MEAL_COST} € bezahlt. Dir bleiben ${Math.floor(d.money)} €.`);
}
export function duSleep(state, hours = 8) {
  const e = schlafenFehlt(state) ?? stunden(hours), d = state.du;
  if (e) return fail(e);
  const h = clamp(Math.ceil((95 - d.needs.energy) / SLEEP_GAIN), 1, clamp(Math.round(hours), 1, 12)), before = Math.round(d.needs.energy);
  emit(state, { type: 'du-schlaf', actor: DU, reason: `warst müde (Energie ${before})`, text: `Du legst dich für ${h} Stunden schlafen` });
  d.schlaf = state.t + h * 60; advance(state, h * 60); d.schlaf = null;
  return good(`Du hast ${h} Stunden geschlafen (Energie ${Math.round(d.needs.energy)}).`, { hours: h });
}

// ---------- Beruf ----------
// name: Schlüssel (buero), Arbeitgeber (Büro) oder Titel einer Stufe (Aushilfe im Büro)
export function berufArt(name) {
  const low = `${name}`.toLowerCase();
  return Object.keys(BERUFE).find((k) => k === low || BERUFE[k].arbeitgeber.toLowerCase() === low || BERUFE[k].titel.some((t) => t.toLowerCase() === low)) ?? null;
}
export function duTakeJob(state, name) {
  const e = bereit(state), d = state.du, art = berufArt(name);
  if (e) return fail(e);
  if (!art) return fail('Diesen Beruf gibt es in Kleinfeld nicht.');
  if (d.beruf?.art === art) return fail(`Du arbeitest schon bei ${BERUFE[art].arbeitgeber}.`);
  if (state.npcs.filter((o) => o.beruf?.art === art && !o.beruf.eigenes).length >= BERUFE[art].platz) return fail(`Bei ${BERUFE[art].arbeitgeber} ist keine Stelle frei.`);
  const def = BERUFE[art], alt = d.beruf ? titelOf(d.beruf) : null;
  d.beruf = { name: def.titel[0], art, stufe: 0, seit: state.t, arbeitgeber: def.arbeitgeber, eigenes: false, ort: def.ort, stunden: 0 };
  emit(state, { type: 'du-stelle', actor: DU, reason: alt ? `wolltest etwas anderes machen als ${alt}` : `brauchtest Geld (du hast ${Math.floor(d.money)} €)`, text: `Du fängst bei ${def.arbeitgeber} an: ${def.titel[0]}` });
  return good(`Du arbeitest jetzt als ${def.titel[0]} bei ${def.arbeitgeber}.`);
}
export function duWork(state, hours = 2) {
  const e = arbeitFehlt(state) ?? stunden(hours), d = state.du;
  if (e) return fail(e);
  const b = d.beruf, h = clamp(Math.round(hours), 1, 8), wage = round1(WAGE * berufLohn(b) * h);
  d.money += wage; b.stunden += h; d.needs.fun = clamp(d.needs.fun - 2 * h, 0, 100);
  emit(state, { type: 'du-arbeit', actor: DU, reason: `wolltest Geld verdienen (du hast ${Math.floor(d.money - wage)} €)`, text: `Du arbeitest ${h} Stunden als ${titelOf(b)} und verdienst ${wage} €` });
  advance(state, h * 60);
  const stufe = befoerdern(state, d, b);
  return good(`Du hast ${h} Stunden gearbeitet und ${wage} € verdient.${stufe ? ` Du wirst befördert: ${titelOf(b)}.` : ''}`, { wage, promoted: stufe });
}
// Genug Arbeitsstunden und eine freie Stelle in der nächsten Stufe: du steigst auf (wie berufDaily in beruf.js, ohne Neid und Zufall)
function befoerdern(state, d, b) {
  if (b.stufe >= 3 || b.stunden < NEED_STUNDEN[b.stufe] || state.npcs.filter((o) => o.beruf?.arbeitgeber === b.arbeitgeber && o.beruf.stufe === b.stufe + 1).length >= STELLEN_CAP[b.stufe + 1]) return false;
  b.stufe++; b.name = titelOf(b); b.stunden = 0; b.seit = state.t;
  const id = emit(state, { type: 'befoerderung', actor: DU, reason: 'hast fleißig gearbeitet', text: `Du wirst befördert: ${b.name}` });
  const kollege = state.npcs.find((o) => o.beruf?.arbeitgeber === b.arbeitgeber) ?? naechster(state, 9999);
  if (kollege) erzaehle(state, kollege, 'tuechtig', 1, id);
  return true;
}

// ---------- Hobby ----------
export function duHobby(state, id, hours = 1) {
  const e = hobbyFehlt(state, id) ?? stunden(hours), d = state.du;
  if (e) return fail(e);
  const a = activity(id), h = clamp(Math.round(hours), 1, 4), partner = a.solo ? null : naechster(state, 70), had = d.hobbies[id]?.tries > 0;
  const r = withX(state, () => practice(state, d, id, h, { partner: partner ? { name: partner.name } : null }));
  for (const [k, v] of Object.entries(a.needs)) d.needs[k] = clamp(d.needs[k] + v * h, 0, 100);
  const up = r.levelUp ? ` Du bist jetzt ${levelOf(r.skill).say}.` : '';
  emit(state, { type: 'du-hobby', actor: DU, reason: had ? `wolltest besser werden (Können ${Math.round(r.skill)})` : 'wolltest etwas Neues ausprobieren', text: `Du übst ${a.label} (${h} Std.)${r.levelUp ? `, jetzt ${levelOf(r.skill).label}` : ''}` });
  advance(state, h * 60);
  return good(`Du hast ${a.label} geübt.${up}`, { skill: r.skill, levelUp: r.levelUp });
}

// ---------- Schenken, kaufen, entschuldigen ----------
export function duGive(state, amount = 5) {
  const e = schenkenFehlt(state, amount), d = state.du;
  if (e) return fail(e);
  const n = naechster(state, 55), a = ganz(amount), poor = n.money < 20;
  d.money -= a; flow(state, n, a);
  const id = emit(state, { type: 'du-geschenk', actor: DU, about: n.name, reason: poor ? `siehst, dass ${n.name} knapp bei Kasse ist` : `wolltest ${n.name} eine Freude machen`, text: `Du schenkst ${n.name} ${a} €` });
  adjust(n.rel, DU, { affection: clamp(a * 0.8, 1, 12), trust: 1, familiarity: 1 }, state.t); feel(n, 3, 'hat von dir Geld geschenkt bekommen', state.t);
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'geschenk', feeling: 25, dim: 'grosszuegig', event: id, text: `Du hast mir ${a} € geschenkt.` });
  erzaehle(state, n, 'grosszuegig', 1, id);
  return good(`Du hast ${n.name} ${a} € geschenkt.`, { amount: a });
}
export function duBuy(state) {
  const e = kaufenFehlt(state), d = state.du;
  if (e) return fail(e);
  const n = naechster(state, 55), it = n.items.find((x) => sellable(n, x)), price = Math.max(1, Math.round(askPrice(n, { name: DU }, it)));
  if (d.money < price) return fail(`${itemLabel(it, n.name)} kostet ${price} €, du hast nur ${Math.floor(d.money)} €.`);
  d.money -= price; flow(state, n, price); n.items.splice(n.items.indexOf(it), 1); addItem(d, { ...it, t: state.t });
  const id = emit(state, { type: 'du-kauf', actor: DU, about: n.name, reason: `wolltest ${it.name} von ${n.name} haben`, text: `Du kaufst ${n.name} ${it.name} für ${price} € ab` });
  adjust(n.rel, DU, { affection: 1, familiarity: 1 }, state.t);
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'verkauf', feeling: 8, event: id, text: `Ich habe dir ${it.name} für ${price} € verkauft.` });
  return good(`Du hast ${it.name} für ${price} € gekauft.`, { price, item: it.name });
}
// Wer dir etwas schuldet (nach Entdeckung eines Diebstahls): Rückgabe und Entschuldigung. Sonst eine ganz gewöhnliche Entschuldigung (playerSay).
export function duApologize(state) {
  const e = entschuldigenFehlt(state), d = state.du;
  if (e) return fail(e);
  const n = naechster(state, 55), o = d.owes.find((x) => x.to === n.name);
  if (!o) { const r = playerSay(state, 'entschuldigung'); return r ? good(`Du hast dich bei ${n.name} entschuldigt.`) : fail('Hier ist niemand.'); }
  if (d.money < o.amount) return fail(`Dir fehlen noch ${Math.ceil(o.amount - d.money)} €, um ${n.name} das Genommene zurückzugeben.`);
  d.money -= o.amount; flow(state, n, o.amount); d.owes.splice(d.owes.indexOf(o), 1);
  const f = (n.forgive ?? 1) > 1 || peekRelation(n.rel, DU).affection >= 50 ? 1 : (n.grudge ?? 1) > 1 ? 0.3 : 0.6;
  const id = emit(state, { type: 'du-wiedergutmachung', actor: DU, about: n.name, cause: o.eventId, reason: `hast ${n.name} Geld genommen und willst es wieder gutmachen`, text: `Du gibst ${n.name} ${o.amount} € zurück und entschuldigst dich` });
  adjust(n.rel, DU, { affection: 12 * f, trust: 15 * f }, state.t);
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'entschuldigung', feeling: 20 * f, event: id, text: `Du hast mir das Geld zurückgegeben und dich entschuldigt.` });
  erzaehle(state, n, 'verlaesslich', 1, id);
  return good(`Du hast ${n.name} ${o.amount} € zurückgegeben und dich entschuldigt.`, { amount: o.amount });
}
export const HOBBY_LIST = ACTIVITIES.map((a) => ({ id: a.id, label: a.label }));
export const JOB_LIST = Object.keys(BERUFE).map((k) => ({ key: k, label: BERUFE[k].arbeitgeber }));
