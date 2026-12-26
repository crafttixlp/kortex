// Ausführen: Bedürfnisse, Bewegung und die Wirkung der Handlung am Ort, jede Spielminute.
import { lebhaft, LEBHAFT } from './dorfleben.js';
import { W, H, clamp, dist } from './world.js';
import { rnd, pick } from './rng.js';
import { moodTick } from './influence.js';
import { SHARED_ACTIONS } from './plans.js';
import { ACTIONS } from './actions.js';
import { doHobby } from './hobbyplay.js';
import { CLOSENESS, meetOthers, gossip, canTalk, talk } from './social.js';
import { teach } from './lessons.js';
import { say, emitInfluence, MEAL_COST, WAGE } from './util.js';
import { flow } from './economy.js';
import { energyDecay, wageFactor, payerOf, isKind } from './leben.js';
import { lohnFaktor } from './beruf.js';
import { pflegeStep } from './gesundheit.js';
import { parkFaktor, marktFaktor } from './dorf-wirkung.js';
import { tagTick } from './menschlich.js';
import { m2Leistung } from './menschlich2.js';
import { rauschLeistung } from './rausch.js';
import { mahlzeitPreis } from './natur-ernte.js';

function spotIn(state, place) {
  if (place.area) {
    return { x: rnd(state, place.x + 20, place.x + place.w - 20), y: rnd(state, place.y + 20, place.y + place.h - 20) };
  }
  return { x: place.door.x + rnd(state, -40, 40), y: place.door.y + rnd(state, 0, 22) };
}

// ---------- Ausführen ----------
// Wie schnell die Bedürfnisse pro Stunde sinken (Punkte); Schlaf füllt die Energie mit SLEEP_GAIN pro Stunde auf.
export const DECAY = { hunger: 4.8, energy: 4.4, social: 1.2, fun: 1.1 }, SLEEP_GAIN = 12, SLEEP_SLOWDOWN = 0.5;
// Zählt, wie oft jemand wirklich hungert oder erschöpft ist (unter 8), und das Mittel aller Bedürfnisse; für Bericht und Tests.
function tallyNeeds(state, n) {
  const st = (state.needStats ??= { hunger: 0, energy: 0, sum: 0, count: 0 }), nd = n.needs, low = (n.lowNeeds ??= { hunger: false, energy: false });
  for (const k of ['hunger', 'energy']) { const l = nd[k] < 8; if (l && !low[k]) st[k]++; low[k] = l; }
  st.sum += (nd.hunger + nd.energy + nd.social + nd.fun) / 4; st.count++;
}
// Eine Mahlzeit bezahlt, wer isst; die Mahlzeiten von Kindern zahlen die Eltern (leben.js)
function pay(state, n, cost) { const p = payerOf(state, n); flow(state, p, -Math.min(p.money, mahlzeitPreis(state, p, cost))); } // Vorrat und Winterpreis: natur-ernte.js
export function stepNpc(state, n, dm) {
  const nd = n.needs, h = dm / 60, a = n.action, player = state.player;
  const asleep = a === 'sleep' && n.arrived;
  nd.hunger -= DECAY.hunger * (asleep ? SLEEP_SLOWDOWN : 1) * h; // im Schlaf verbraucht der Körper weniger
  nd.energy -= (asleep ? -SLEEP_GAIN : DECAY.energy * energyDecay(n)) * h;
  nd.social -= DECAY.social * h;
  nd.fun -= DECAY.fun * h;
  n.lock -= dm;
  tagTick(n, a, dm); // Stunden je Handlung für den Abend (selbstbild.js)
  const low = moodTick(n, h, state.t);
  if (low) moodExtreme(state, n, low);
  if (!n.target) {
    const p = ACTIONS[a].place(n);
    if (p) n.target = spotIn(state, p);
    else if (a === 'wander') n.target = { x: rnd(state, 260, 640), y: rnd(state, 160, 420) };
  }
  let tx, ty, speed = 1.1;
  if (a === 'avoid') {
    const dx = n.x - player.x, dy = n.y - player.y, l = Math.hypot(dx, dy) || 1;
    tx = n.x + (dx / l) * 60; ty = n.y + (dy / l) * 60; speed = 1.9;
  } else if (a === 'greet') {
    tx = player.x; ty = player.y; speed = 1.3;
    if (dist(n, player) < 32) {
      if (!n.greeted) {
        say(n, pick(state, ['Schön dich zu sehen!', 'Na, alles gut?', 'Hallo du!']), state, { akt: 'gruss' });
        n.greeted = true; nd.social += 20; n.lock = 0; n.thought = 'Nett, mit dir zu reden.';
      }
      tx = n.x; ty = n.y;
    }
  } else {
    tx = n.target.x; ty = n.target.y;
  }
  const dx = tx - n.x, dy = ty - n.y, l = Math.hypot(dx, dy);
  const reach = speed * dm * 5 * (lebhaft(state) ? LEBHAFT.gehen : 1); // Pixel pro Spielminute
  if (l > 10) { const m = Math.min(l, reach); n.x += (dx / l) * m; n.y += (dy / l) * m; }
  else if (!n.arrived) n.arrived = true;
  if (a !== 'greet') n.greeted = false;
  if (n.meal && (a !== 'eat' || !n.arrived)) { // wer vor dem Sattwerden geht, zahlt anteilig; der nächste Besuch ist eine neue Mahlzeit
    if (!n.meal.paid && n.meal.gain >= 10) pay(state, n, MEAL_COST * Math.min(1, n.meal.gain / 55));
    n.meal = null;
  }
  // Abstand zu anderen halten
  for (const o of state.npcs) {
    if (o === n) continue;
    const d = dist(n, o);
    if (d < 16 && d > 0) { n.x += ((n.x - o.x) / d) * 0.6; n.y += ((n.y - o.y) / d) * 0.6; }
  }
  n.x = clamp(n.x, 10, W - 10); n.y = clamp(n.y, 10, H - 10);
  // Wirkung am Ort
  if (n.arrived) {
    if (a === 'eat') {
      const m = (n.meal ??= { gain: 0, paid: false }), before = nd.hunger;
      nd.hunger += 40 * h * (lebhaft(state) ? LEBHAFT.essen : 1); m.gain += Math.min(nd.hunger, 100) - before;
      if (nd.hunger >= 95 && !m.paid) { m.paid = true; pay(state, n, MEAL_COST); n.lock = 0; n.thought = 'Satt und zufrieden.'; } // eine Mahlzeit kostet einmal
    }
    if (a === 'work' && !isKind(n)) { flow(state, n, WAGE * wageFactor(n) * lohnFaktor(n) * m2Leistung(n) * rauschLeistung(n) * h); nd.fun -= 2 * h; } // Jugendliche verdienen die Hälfte, Kinder arbeiten nicht
    if (a === 'pflege') pflegeStep(state, n, dm);
    if (a === 'relax') { nd.fun += 18 * h * parkFaktor(state); if (rnd(state, 0, 1) < 0.02 * dm) { n.target = null; n.arrived = false; } }
    if (a === 'wander') { n.target = null; n.arrived = false; }
    if (a === 'hobby') doHobby(state, n, h);
    if (a === 'social') {
      const near = state.npcs.filter((o) => o !== n && dist(n, o) < 70);
      nd.social += (near.length ? 14 : 3) * h * marktFaktor(state);
      if (near.length && rnd(state, 0, 1) < 0.03 * dm) { n.target = null; n.arrived = false; }
      for (const o of near) gossip(state, n, o);
    }
  }
  if (n.arrived && (a === 'relax' || a === 'hobby')) n.leisure[a] += dm;
  if (n.arrived && SHARED_ACTIONS.includes(a)) {
    meetOthers(state, n, h);
    const partner = state.npcs.find((o) => o !== n && o.arrived && o.action === a && dist(n, o) < 70 && canTalk(state, n, o));
    if (partner && rnd(state, 0, 1) < 0.02 * CLOSENESS[a] * dm * (lebhaft(state) ? LEBHAFT.talkChance : 1)) talk(state, n, partner); // lebhaft: öfter ins Gespräch
  }
  for (const k in nd) nd[k] = clamp(nd[k], 0, 100);
  tallyNeeds(state, n);
  // Not lehrt Vorsorge (höchstens einmal am Tag je Art)
  if (nd.hunger < 8) teach(state, n, { kind: 'vorsorge-essen', key: 'eat', good: true }, `hat Hunger gelitten (Sattheit ${Math.round(nd.hunger)})`, n.lastActionEvent, true);
  if (nd.hunger < 25 && n.money < MEAL_COST) teach(state, n, { kind: 'vorsorge-geld', key: 'work', good: true }, `konnte sich nichts zu essen leisten (${Math.round(n.money)} €)`, n.lastActionEvent, true);
  if (nd.energy < 8) teach(state, n, { kind: 'vorsorge-schlaf', key: 'sleep', good: true }, `war völlig übermüdet (Energie ${Math.round(nd.energy)})`, n.lastActionEvent, true);
  if (n.bubble) { n.bubble.ttl -= dm; if (n.bubble.ttl <= 0) n.bubble = null; }
}

export function moodExtreme(state, n, { dir, why }) {
  const tail = dir < 0 ? 'kommt nicht darüber hinweg' : 'ist noch immer in Hochstimmung';
  emitInfluence(state, { type: 'stimmung', actor: n.name, reason: why ? `${why} und ${tail}` : dir < 0 ? 'ist seit einem Tag niedergeschlagen' : 'ist seit einem Tag bestens gelaunt', text: dir < 0 ? `${n.name} ist seit einem Tag bedrückt` : `${n.name} ist seit einem Tag bestens gelaunt` });
}
