// Geld und Handel: Preise, Feilschen, Wohlstand, Leihen und Schulden. Rein und ohne Zufall (Zufall liefert der Aufrufer).
// Importiert bewusst nicht sim.js. Die Abläufe (Verkauf, Leihe) stehen in handel.js und leihe.js.
import { likes, want, keepValue, rufOf, SOURCE } from './village.js';
import { attitudeBias } from './influence.js';
import { peekRelation } from './relations.js';
import { lessonWeight } from './learning.js';
import { dayNo } from './world.js';
import { MEAL_COST } from './util.js';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const BID_SCALE = 1.8;
export const BASE = { Fisch: 7, Blumen: 6, Gemüse: 5, Kuchen: 10, Zeichnung: 14, Brot: 5, Brezel: 4 }; // Grundpreis bei mittlerer Qualität
export const LIKE_WORD = { Fisch: 'Fisch', Blumen: 'Blumen', Gemüse: 'Gemüse', Kuchen: 'Kuchen', Zeichnung: 'Zeichnungen', Brot: 'Brot', Brezel: 'Brezeln' };
export const FRIEND_AFFECTION = 40, FRIEND_DISCOUNT = 0.8, HAGGLE_BAND = 0.75, BUYER_RESERVE = 12, SALE_KEEP_MAX = 0.55, SELL_MEMORY = 5 * DAY;
export const LOAN_MIN = 10, LOAN_MAX = 40, LOAN_TERM = 7 * DAY, CUSHION = 3, MAX_DEBTS = 2, REPAY_BUFFER = 15, FORGIVE_AFTER = 21 * DAY, LOAN_SCORE = 0.3;
export const GEWERBE_SALES = 3, GEWERBE_WINDOW = 14 * DAY, GEWERBE_FADE = 30 * DAY, KNAPP_DAYS = 5, GIFT_CASH = 20;

// ---------- Zustand ----------
export function initEconFields(n) { n.knownLikes ??= {}; n.gewerbe ??= null; n.saleLog ??= []; n.verkaufAt ??= {}; n.leiheAt ??= {}; n.knappSince ??= null; n.neidAt ??= null; }
export function initEconomy(state) { state.debts ??= []; state.debtSeq ??= 0; state.econStats ??= { external: 0 }; state.econStats.external ??= 0; state.npcs.forEach(initEconFields); }
export const econStat = (state, key, n = 1) => { const st = (state.econStats ??= { external: 0 }); st[key] = (st[key] || 0) + n; return st[key]; };
// Geld, das das Dorf von außen bekommt (Lohn) oder verliert (Bäckerei); Handel und Leihen laufen nur zwischen Bewohnern.
export function flow(state, n, delta) { n.money += delta; econStat(state, 'external', delta); }
export function ware(state, name, price) { const w = ((state.econStats ??= { external: 0 }).ware ??= {}); w[name] ??= { n: 0, sum: 0 }; w[name].n++; w[name].sum += price; }

// ---------- Wohlstand ----------
export function medianMoney(state) { const v = state.npcs.map((n) => n.money).sort((a, b) => a - b), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; }
export const WEALTH = ['knapp bei Kasse', 'kommt zurecht', 'gut gestellt', 'wohlhabend'];
// Geld im Verhältnis zum Mittelwert (Median) des Dorfes; ganz ohne Geld ist man immer knapp, wohlhabend nur mit echtem Vermögen
export function wealthWord(state, n) {
  const r = n.money / Math.max(40, medianMoney(state));
  const i = n.money < 2 * MEAL_COST || r < 0.5 ? 0 : r < 1.3 ? 1 : r < 2 || n.money < 100 ? 2 : 3;
  return WEALTH[i];
}

// ---------- Preise ----------
export const basePrice = (it) => Math.round((BASE[it.name] ?? 5) * (0.6 + (0.8 * (it.quality ?? 50)) / 100) * 100) / 100;
const need = (n) => clamp((60 - n.money) / 60, 0, 1);
// Gier -1..1: wer arm ist, will mehr; wer großzügig denkt (Haltung "geben"), will weniger
export const greed = (n) => clamp(0.8 * need(n) - 0.8 * ((n.attitudes?.geben ?? 0) / 100), -1, 1);
// Was der Verkäufer verlangt: Grundpreis × (1 + 0,3 × Gier), Freunde zahlen 20 % weniger
export function askPrice(seller, buyer, it) {
  const friend = peekRelation(seller.rel, buyer.name).affection >= FRIEND_AFFECTION;
  return basePrice(it) * (1 + 0.3 * greed(seller)) * (friend ? FRIEND_DISCOUNT : 1);
}
// Was der Käufer höchstens zahlt: Wert für ihn (nach Vorlieben und Besitz) × Geldfaktor; nie mehr, als er nach Abzug einer Reserve hat
export const moneyFactor = (n) => clamp(0.6 + 0.4 * (n.money / 100), 0.4, 1.3);
export function bidPrice(buyer, seller, it) {
  const v = BID_SCALE * basePrice(it) * want(buyer, it) * moneyFactor(buyer) * (1 + 0.2 * lessonWeight(buyer, 'handel', seller.name));
  return Math.max(0, Math.min(v, buyer.money - BUYER_RESERVE));
}
export const stubbornness = (n) => clamp(0.35 + ((n.grudge ?? 1) - 1) * 0.4 + (`${n.trait ?? ''}`.includes('grantig') ? 0.1 : 0) - (n.curious ? 0.2 : 0), 0.1, 0.95);
// Wie weit x dem Gegenüber y entgegenkommt (Anteil der Lücke): sturer = weniger, mag man y = mehr
const yieldOf = (x, y, jit) => clamp(0.7 - 0.6 * stubbornness(x) + 0.3 * clamp(peekRelation(x.rel, y.name).affection, 0, 100) / 100 + jit, 0.15, 0.85);
const mid = (a, b) => Math.max(1, Math.round((a + b) / 2));
// Preisverhandlung: bid >= ask → Mitte; innerhalb von 25 % eine Feilschrunde (beide rücken zur Mitte, je nach Sturheit und Zuneigung); sonst Absage.
export function negotiate(seller, buyer, ask, bid, jit = 0) {
  if (bid >= ask) return { deal: true, haggled: false, price: mid(ask, bid), ask, bid };
  if (bid < ask * HAGGLE_BAND) return { deal: false, haggled: false, price: null, ask, bid };
  const gap = ask - bid, ask2 = ask - gap * yieldOf(seller, buyer, jit), bid2 = bid + gap * yieldOf(buyer, seller, -jit);
  return bid2 >= ask2 ? { deal: true, haggled: true, price: mid(ask2, bid2), ask, bid } : { deal: false, haggled: true, price: null, ask, bid };
}

// ---------- Wissen über Vorlieben ----------
export function learnLikes(n, other, item, value) { if (other && item && item in BASE) ((n.knownLikes ??= {})[other.name ?? other] ??= {})[item] = Math.round(value * 100) / 100; }
export const knownLike = (n, who, item) => n.knownLikes?.[who]?.[item] ?? null;
// Im Gespräch erwähnt jeder, was er am liebsten hat (die drei Dinge mit dem höchsten Wert, ab 0,5)
export function mentionLikes(a, b) {
  for (const [s, l] of [[a, b], [b, a]]) {
    const top = Object.keys(BASE).map((k) => [k, likes(s, k)]).filter(([, v]) => v >= 0.5).sort((x, y) => y[1] - x[1]).slice(0, 3);
    for (const [k, v] of top) learnLikes(l, s, k, v);
  }
}
export const sellable = (n, it) => it.made && it.from === n.name && keepValue(n, it) <= SALE_KEEP_MAX;

// ---------- Schulden ----------
export const debtsOf = (state, name, role) => (state.debts ?? []).filter((d) => d[role] === name); // role: 'to' = schuldet, 'from' = bekommt
export const owes = (state, borrower, lender) => (state.debts ?? []).some((d) => d.to === borrower && d.from === lender);
export const overdueDebt = (state, lender, borrower) => (state.debts ?? []).find((d) => d.from === lender && d.to === borrower && state.t > d.due) ?? null;
export const canAfford = (n, d) => n.money >= d.amount + REPAY_BUFFER;
export const debtBias = (state, n) => (debtsOf(state, n.name, 'to').length ? 0.1 : 0); // wer Schulden hat, arbeitet etwas lieber

// Der Verleiher entscheidet nach eigenen Zahlen: Vertrauen, Zuneigung, Großzügigkeit, Ruf, Lehren, Polster. { grant, reason, score }
export function loanDecision(state, L, B, amount) {
  const r = peekRelation(L.rel, B.name), no = (reason) => ({ grant: false, reason, score: 0 });
  if (owes(state, B.name, L.name)) return no(`wartet noch auf Geld, das ${B.name} schuldet`);
  if (debtsOf(state, B.name, 'to').length >= MAX_DEBTS) return no(`sieht, dass ${B.name} schon genug Schulden hat`);
  if (lessonWeight(L, 'schulden', B.name) < -0.05) return no(`traut ${B.name} bei Geld nicht über den Weg`);
  if (L.money < CUSHION * amount) return no(`braucht das eigene Geld selbst (${Math.round(L.money)} €)`);
  const score = 0.45 * clamp((r.trust - 30) / 70, -1, 1) + 0.2 * clamp(r.affection / 100, -1, 1) + 1.5 * attitudeBias(L, 'geben') + 0.3 * rufOf(state, B.name, 'verlaesslich') / 100
    + 0.3 * lessonWeight(L, 'schulden', B.name) + 0.1 * clamp(L.money / (CUSHION * amount) - 1, 0, 1);
  return score >= LOAN_SCORE ? { grant: true, reason: `vertraut ${B.name} und hat genug`, score } : { grant: false, reason: `vertraut ${B.name} nicht genug für ${amount} €`, score };
}

// Reicht die Bereitschaft zum Verzeihen? Wer gutmütig ist oder den anderen mag (Zuneigung ab 50), erlässt die Schuld.
export const forgives = (L, B) => (L.forgive ?? 1) > 1 || peekRelation(L.rel, B.name).affection >= 50;

// Geldgeschenk an einen Freund in Not: wohlhabend, großzügig, Freund ist knapp bei Kasse
export function cashGiftWish(state, n, o) {
  const r = peekRelation(n.rel, o.name), recent = (x, y) => state.t - (x.giftAt?.[y.name] ?? -Infinity) < 7 * DAY;
  if (r.affection < FRIEND_AFFECTION || attitudeBias(n, 'geben') <= 0 || wealthWord(state, n) !== 'wohlhabend' || n.money < GIFT_CASH + 60 || wealthWord(state, o) !== 'knapp bei Kasse' || recent(n, o) || recent(o, n)) return null;
  return { strength: 0.55 + 0.3 * clamp(n.attitudes.geben / 100, 0, 1), reason: `ist wohlhabend und sieht, dass ${o.name} knapp bei Kasse ist`, plan: { item: `${GIFT_CASH} €`, cash: GIFT_CASH, status: 'läuft' } };
}

// Zeilen fürs Inspektor-Fenster und den Bericht
export function describeMoney(state, n) {
  const out = [`${Math.round(n.money)} € – ${wealthWord(state, n)}`];
  for (const d of debtsOf(state, n.name, 'to')) out.push(`schuldet ${d.from} ${d.amount} € bis Tag ${dayNo(d.due)}`);
  for (const d of debtsOf(state, n.name, 'from')) out.push(`bekommt ${d.amount} € von ${d.to}`);
  if (n.gewerbe) out.push(`Nebenverdienst: verkauft regelmäßig ${LIKE_WORD[n.gewerbe] ?? n.gewerbe}`);
  return out;
}
export const gewerbeBonus = (n, id) => (n.gewerbe && n.money < 100 && SOURCE[n.gewerbe] === id ? 0.06 : 0); // etwas mehr Lust auf das Hobby hinter dem Nebenverdienst
