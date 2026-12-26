// Verkaufen: Wer etwas Selbstgemachtes übrig hat, bietet es jemandem an, der solche Dinge mag. Preis und Feilschen rechnet economy.js.
// Dazu die täglichen Folgen des Handels: Nebenverdienst verblasst, Neid auf Wohlhabende.
import { dist, clamp } from './world.js';
import { rnd, pick } from './rng.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { ITEM_TEXT, likes, want, addItem, bestSwap } from './village.js';
import { feel, gen } from './influence.js';
import { stir } from './inner.js';
import { lessonWeight } from './learning.js';
import { teach } from './lessons.js';
import { giveUp, endPlan, plog } from './planning.js';
import { say } from './util.js';
import {
  askPrice, bidPrice, negotiate, learnLikes, knownLike, sellable, basePrice, wealthWord, econStat, ware, LIKE_WORD, SELL_MEMORY, FRIEND_AFFECTION, GEWERBE_SALES, GEWERBE_WINDOW, GEWERBE_FADE, KNAPP_DAYS,
} from './economy.js';

const DAY = 1440;
// Wunsch zu verkaufen: n hat etwas übrig und weiß aus Gesprächen der letzten fünf Tage, dass o solche Dinge mag.
export function verkaufWish(state, n, o) {
  if (state.t - (n.lastTalk?.[o.name] ?? -Infinity) > SELL_MEMORY || state.t - (n.verkaufAt?.[o.name] ?? -Infinity) < 2 * DAY || peekRelation(n.rel, o.name).affection < -10 || wealthWord(state, o) === 'knapp bei Kasse') return null;
  let best = null;
  for (const it of n.items ?? []) {
    if (!sellable(n, it) || state.npcs.some((x) => x !== n && bestSwap(state, n, x)?.give.t === it.t)) continue; // wie bei bestSwap: nach einem Gespräch weiß man, was der andere hat und wie viel davon
    const known = knownLike(n, o.name, it.name), glueck = known == null && n.money < 50 && peekRelation(n.rel, o.name).affection >= 0; // wer Geld braucht, versucht es auch bei dem, dessen Geschmack er nicht kennt
    if (glueck ? false : known == null || known < 0.5 || want(o, it) < 0.4) continue;
    const poor = clamp((80 - n.money) / 80, 0, 1), strength = 0.5 + 0.3 * poor + (glueck ? -0.05 : 0.7 * (known - 0.5)) + (n.gewerbe === it.name ? 0.15 : 0) + 0.3 * lessonWeight(n, 'handel', o.name);
    if (!best || strength > best.strength) {
      const reason = glueck ? `braucht Geld und versucht es mit ${LIKE_WORD[it.name]} bei ${o.name}, ohne den Geschmack zu kennen` : n.money < 50 ? `braucht Geld und hat ${LIKE_WORD[it.name]} übrig` : `weiß, dass ${o.name} ${LIKE_WORD[it.name]} mag`;
      best = { strength, reason, plan: { goods: { name: it.name, t: it.t } } };
    }
  }
  return best;
}

const OFFER = (o, it, p) => [`${LIKE_WORD[it.name]} für ${p} €, ${o.name}? Selbst gemacht.`, `Für ${p} € bekommst du ${ITEM_TEXT[it.name]}, ${o.name}.`, `${o.name}, ich hätte etwas für dich: ${p} €.`];
const HAGGLE_S = ['Na gut, ein Stück komme ich dir entgegen.', 'Hm, ganz billig gebe ich es nicht her.', 'Wie wäre es mit der Mitte?'];
const HAGGLE_B = ['Ein bisschen weniger, oder?', 'So viel ist es mir nicht wert.', 'Da geht doch noch was, oder?'];
const YES = ['Abgemacht!', 'Gut, das nehme ich.', 'Einverstanden, hier ist das Geld.'], THANKS = ['Danke, das Geld kann ich brauchen.', 'Gern geschehen!', 'Guter Handel!'];
const NO = ['Das ist mir zu teuer.', 'Lieber nicht.', 'Heute nicht, tut mir leid.'];

// Läuft jede Spielminute für den Verkäufer (n) und den Angefragten (o).
export function runVerkauf(state, n, o, p) {
  if (state.t > p.until) return giveUp(state, p, n.name, `hat ${o.name} nicht angetroffen`, `${n.name} gibt den Verkauf an ${o.name} auf`);
  if (!(dist(n, o) < 70 && n.action !== 'sleep' && o.action !== 'sleep')) return;
  const it = n.items.find((i) => i.name === p.goods.name && i.t === p.goods.t);
  if (!it) return giveUp(state, p, n.name, 'hat die Ware nicht mehr', `${n.name} gibt den Verkauf an ${o.name} auf`);
  const cause = p.events[0]?.id ?? null, ask = askPrice(n, o, it), bid = bidPrice(o, n, it);
  learnLikes(n, o, it.name, likes(o, it.name)); // das Angebot zeigt, wie der andere dazu steht
  say(n, pick(state, OFFER(o, it, Math.round(ask))), state, { akt: 'angebot', an: o.name, preis: Math.round(ask), ding: ITEM_TEXT[it.name], lob: LIKE_WORD[it.name] });
  let res = negotiate(n, o, ask, bid, rnd(state, -0.1, 0.1));
  if (res.deal && res.price > o.money - 5) res = { ...res, deal: false, poor: true };
  if (res.haggled) { say(n, pick(state, HAGGLE_S), state, { akt: 'feilschen', an: o.name }); say(o, pick(state, HAGGLE_B), state, { akt: 'handeln', an: n.name }); }
  if (!res.deal) return decline(state, n, o, p, it, res, cause);
  const i = n.items.indexOf(it), price = res.price;
  addItem(o, ...n.items.splice(i, 1)); n.money += price; o.money -= price;
  const id = emit(state, { type: 'verkauf', actor: n.name, about: o.name, cause, reason: p.reason, text: `${n.name} verkauft ${o.name} ${ITEM_TEXT[it.name]} für ${price} €${res.haggled ? ' nach kurzem Feilschen' : ''}` });
  p.events.push({ type: 'verkauf', id });
  econStat(state, 'verkaeufe'); econStat(state, 'umsatz', price); if (res.haggled) econStat(state, 'gefeilscht'); ware(state, it.name, price);
  sold(state, n, o, it, res, id);
  if (!res.haggled) { say(o, pick(state, YES), state, { akt: 'kauf', an: n.name }); say(n, pick(state, THANKS), state, { akt: 'verkauft', an: o.name }); }
  endPlan(state, p, 'erfüllt');
}

function decline(state, n, o, p, it, res, cause) {
  const w = LIKE_WORD[it.name], tooDear = !res.poor && want(o, it) >= 0.25 && o.money - 12 > 0;
  const reason = res.poor || o.money - 12 <= 0 ? 'hat selbst zu wenig Geld' : !tooDear ? `hat von ${w} schon genug` : `findet den Preis von ${Math.round(res.ask)} € ${res.haggled ? 'auch nach dem Feilschen ' : ''}zu hoch`;
  const id = plog(state, p, 'absage', o.name, reason, `${o.name} lehnt ab, ${n.name} ${ITEM_TEXT[it.name]} abzukaufen`, cause, n.name);
  econStat(state, 'verkaufAbsagen');
  if (!res.haggled) say(o, pick(state, NO), state, { akt: 'zuteuer', an: n.name });
  adjust(n.rel, o.name, { affection: -0.5 }, state.t);
  addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'absage', feeling: -6, event: id, text: `${o.name} wollte mein Angebot nicht.` });
  if (tooDear) teach(state, o, { kind: 'handel', key: n.name, good: false }, `fand ${gen(n.name)} Preis für ${w} zu hoch`, id);
  endPlan(state, p, 'abgesagt');
}

// Folgen eines Verkaufs für beide Seiten: Vertrauen, Stimmung, Lehren, Stoff für den Ruf, Nebenverdienst.
function sold(state, n, o, it, res, id) {
  const price = res.price, friend = peekRelation(o.rel, n.name).affection >= FRIEND_AFFECTION;
  for (const [x, y] of [[n, o], [o, n]]) { adjust(x.rel, y.name, { trust: 1.5, familiarity: 1 }, state.t); feel(x, 4, `hat mit ${y.name} gehandelt`, state.t); }
  stir(n, 'freude', 12, { about: o.name, why: `hat ${o.name} ${ITEM_TEXT[it.name]} verkauft`, t: state.t });
  learnLikes(n, o, it.name, likes(o, it.name));
  if (!res.haggled) {
    teach(state, n, { kind: 'handel', key: o.name, good: true }, `hat ${o.name} ${ITEM_TEXT[it.name]} ohne Streit verkauft`, id);
    if (price <= 0.9 * res.bid) teach(state, o, { kind: 'handel', key: n.name, good: true }, `hat ${n.name} ${ITEM_TEXT[it.name]} zu einem guten Preis abgekauft`, id);
  }
  if ((it.quality ?? 0) >= 50) addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'handel', feeling: 25, dim: 'tuechtig', event: id, text: `${n.name} hat mir ${ITEM_TEXT[it.name]} verkauft, und zwar gute Arbeit.` });
  if (friend && price > 1.1 * basePrice(it)) addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'handel', feeling: -25, dim: 'grosszuegig', event: id, text: `${n.name} hat mir trotz Freundschaft einen hohen Preis für ${ITEM_TEXT[it.name]} abverlangt.` });
  addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'handel', feeling: 15, event: id, text: `Ich habe ${o.name} ${ITEM_TEXT[it.name]} für ${price} € verkauft.` });
  // Nebenverdienst: drei Verkäufe in 14 Tagen machen den häufigsten Artikel zum Gewerbe
  n.saleLog.push({ t: state.t, item: it.name, price }); n.saleLog = n.saleLog.filter((s) => state.t - s.t <= GEWERBE_WINDOW).slice(-12);
  if (!n.gewerbe && n.saleLog.length >= GEWERBE_SALES) {
    const cnt = {}; for (const s of n.saleLog) cnt[s.item] = (cnt[s.item] || 0) + 1;
    const kind = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (n.saleLog.findLast((s) => s.item === b).t - n.saleLog.findLast((s) => s.item === a).t))[0];
    n.gewerbe = kind; econStat(state, 'gewerbe');
    emit(state, { type: 'gewerbe', actor: n.name, cause: id, reason: `hat in ${GEWERBE_WINDOW / DAY} Tagen ${n.saleLog.length} Mal etwas verkauft und ${n.saleLog.reduce((s, x) => s + x.price, 0)} € eingenommen`, text: `${n.name} verkauft jetzt regelmäßig ${LIKE_WORD[kind]}` });
  }
}

// Einmal pro Tag: ein Nebenverdienst ohne Verkäufe verblasst; wer lange knapp bei Kasse ist, während ein Freund wohlhabend ist, wird etwas traurig.
export function handelDaily(state) {
  for (const n of state.npcs) {
    if (n.gewerbe && state.t - (n.saleLog.at(-1)?.t ?? 0) > GEWERBE_FADE) n.gewerbe = null;
    if (wealthWord(state, n) !== 'knapp bei Kasse') { n.knappSince = null; continue; }
    n.knappSince ??= state.t;
    const days = Math.floor((state.t - n.knappSince) / DAY), rich = state.npcs.find((o) => o !== n && peekRelation(n.rel, o.name).affection >= FRIEND_AFFECTION && wealthWord(state, o) === 'wohlhabend');
    if (days >= KNAPP_DAYS && rich && state.t - (n.neidAt ?? -Infinity) >= KNAPP_DAYS * DAY) {
      n.neidAt = state.t; econStat(state, 'neid');
      stir(n, 'trauer', 10, { about: rich.name, why: `ist seit ${days} Tagen knapp bei Kasse, während ${rich.name} wohlhabend ist`, t: state.t });
    }
  }
}
