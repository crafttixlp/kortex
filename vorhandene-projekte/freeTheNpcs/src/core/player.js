// Du im Dorf: bewegen, grüßen, ansprechen, anrempeln.
import { W, H, clamp, dist } from './world.js';
import { pick } from './rng.js';
import { emit, URHEBER_SPIELER } from './events.js';
import { INTENTS, playerLine, replyTo, PLAYER_MOOD } from './talk.js';
import { antwortSpieler } from './sprache/index.js';
import { feel, nudge } from './influence.js';
import { stir } from './inner.js';
import { adjust } from './relations.js';
import { decide } from './actions.js';
import { teach, experience } from './lessons.js';
import { PLAYER, opinionOf, say, remember } from './util.js';
import { playerConfide } from './geheimnis.js';
import { duSpeed, duSocial } from './du-basis.js';
import { gehirnSpieler } from './gehirn/index.js';
import { erwachenSpieler } from './erw-lauf.js';
import { m3Antwort, m3Danach, m3Frage } from './menschlich3.js';
import { erzaehleVonAnderen } from './mitspieler-hoeren.js';

const TALK_KEEP = 40;

// ---------- Du ----------
export function nearestNpc(state, radius) {
  let best = null, bestDist = radius;
  for (const n of state.npcs) { const d = dist(n, state.player); if (d < bestDist) { bestDist = d; best = n; } }
  return best;
}

// Absichten, die der Spieler wählen kann (Reihenfolge wie in der Oberfläche)
export const PLAYER_INTENTS = ['gruss', 'plaudern', 'kompliment', 'frage', 'entschuldigung', 'spott'];
export const PLAYER_INTENT_LABELS = Object.fromEntries(PLAYER_INTENTS.map((i) => [i, INTENTS[i].label]));
const SAY = { // Erinnerung, Gefühl (Grund und Ereignistext stehen in EVENT_REASON und EVENT_TEXT)
  gruss: ['Du hast mich freundlich gegrüßt.', 15],
  plaudern: ['Du hast ein wenig mit mir geplaudert.', 6],
  kompliment: ['Du hast mir ein Kompliment gemacht.', 25],
  frage: ['Du hast mich etwas gefragt.', 4],
  entschuldigung: ['Du hast dich bei mir entschuldigt.', 15],
  spott: ['Du hast dich über mich lustig gemacht.', -35],
};
const SUMMARY = { gruss: (n) => `Du hast ${n} gegrüßt.`, plaudern: (n) => `Du hast mit ${n} geplaudert.`, kompliment: (n) => `Du hast ${n} ein Kompliment gemacht.`, frage: (n) => `Du hast ${n} etwas gefragt.`, entschuldigung: (n) => `Du hast dich bei ${n} entschuldigt.`, spott: (n) => `Du hast über ${n} gespottet.` };
export const EVENT_TEXT = { gruss: (n) => `Du grüßt ${n}`, plaudern: (n) => `Du plauderst mit ${n}`, kompliment: (n) => `Du machst ${n} ein Kompliment`, frage: (n) => `Du fragst ${n} etwas`, entschuldigung: (n) => `Du entschuldigst dich bei ${n}`, spott: (n) => `Du spottest über ${n}` };
export const EVENT_REASON = { gruss: () => 'wolltest freundlich sein', plaudern: (n) => `wolltest mit ${n} plaudern`, kompliment: (n) => `wolltest ${n} etwas Nettes sagen`, frage: (n) => `wolltest ${n} etwas fragen`, entschuldigung: (n) => `wolltest dich mit ${n} versöhnen`, spott: (n) => `wolltest ${n} sticheln` };

// Wirkung auf die Beziehung des Bewohners zu dir (Zahlen, kein Modell)
export function playerEffect(n, intent, aff = opinionOf(n)) { // aff: Zuneigung zu dir; weitere Spieler (mitspieler.js) rufen mit ihrer eigenen Zuneigung auf
  const g = n.grudge ? 0.5 : 1;
  switch (intent) {
    case 'gruss': return { affection: n.grudge && aff < 0 ? 8 : 16, trust: 2, familiarity: 3 };
    case 'plaudern': return { affection: 4, trust: 1, familiarity: 3 };
    case 'kompliment': return { affection: 10, trust: 2, familiarity: 2 };
    case 'frage': return { affection: 3, trust: 1, familiarity: 3 };
    case 'entschuldigung': return aff < 0 ? { affection: Math.min(12, -aff) * g, trust: 1 * g, familiarity: 1 } : { familiarity: 1 };
    default: return { affection: -14 * (n.grudge || 1), trust: -6, familiarity: 2 }; // spott
  }
}

// Du sagst dem nächsten Bewohner etwas. text ist optional (freie Eingabe); sonst ein Satzbaustein.
export function playerSay(state, intent, text = null) {
  const n = nearestNpc(state, 55);
  if (!n || !Object.hasOwn(SAY, intent)) return null;
  const [memText, feeling] = SAY[intent];
  const warSauer = opinionOf(n) < 0; // vor der Wirkung der Entschuldigung (wie in playerEffect)
  const said = text || playerLine(state, intent);
  adjust(n.rel, PLAYER, playerEffect(n, intent), state.t);
  n.needs.social = Math.min(100, n.needs.social + 8); if (state.du) duSocial(state, intent);
  if (intent === 'spott') { feel(n, -8, 'wurde von dir verspottet', state.t); stir(n, 'aerger', 25, { about: PLAYER, why: 'wurde von dir verspottet', t: state.t }); }
  else if (intent === 'kompliment') feel(n, 4, 'hat von dir ein Kompliment bekommen', state.t);
  const reply = replyTo(state, n, intent, null, text);
  if (intent === 'gruss') { // alter Gruß: eigene Antworten
    const op = opinionOf(n);
    const alt = op < -10 ? 'Hm. Na gut.' : n.name === 'Bertram' && op < 30 ? 'Jaja, hallo.' : pick(state, ['Hallo!', 'Moin!', 'Hey, schön!']);
    reply.text = antwortSpieler(state, n, 'gruss', 'neutral', text) ?? alt; // Sprachkern formuliert, der Zufall bleibt derselbe
  }
  const m3 = m3Antwort(state, n, intent); // Wiedersehen nach langer Zeit, Krise, Entschuldigung bei Groll (menschlich3.js)
  if (m3?.text) reply.text = m3.text;
  const frage = reply.text ? m3Frage(state, n, intent) : null; // Neugier (die Länge hängt nie davon ab, ob der Sprachkern formuliert: 'reich' und 'einfach' ergeben dieselben Zahlen): eine Frage an dich oder das Aufgreifen deiner früheren Antwort
  if (frage) reply.text = `${reply.text} ${frage}`;
  say(n, reply.text);
  const event = emit(state, { type: intent === 'gruss' ? 'gruss' : 'gespraech', actor: PLAYER, about: n.name, reason: EVENT_REASON[intent](n.name), text: EVENT_TEXT[intent](n.name) });
  n.lastPlayerEvent = event;
  erzaehleVonAnderen(state, n, PLAYER, event); // weitere Spieler im Dorf: der Bewohner erzählt vielleicht von ihnen (ohne weitere Spieler sofort zurück)
  m3Danach(state, n, intent, event, m3, text);
  gehirnSpieler(state, n, intent, text); // Spielerbild und Rat des Spielers
  erwachenSpieler(state, n, intent, event); // Erwachen (Etappe 15): Dein Anteil (bei settings.erwachen 'aus' und in den ersten 76 Tagen ohne Wirkung)
  if (intent === 'frage') { const c = playerConfide(state, n, event); if (c) { reply.text = c.text; say(n, c.text); } } // wer dir vertraut (ab 60), vertraut dir ein Geheimnis an
  if (['gruss', 'plaudern', 'kompliment', 'entschuldigung'].includes(intent)) { // mehrfach freundlich: der Neue ist ein Netter
    experience(state, n, PLAYER, true, event);
    if (++n.kindCount >= 3) { n.kindCount = 0; teach(state, n, { kind: 'fremder', key: PLAYER, good: true }, 'hat dich mehrfach freundlich erlebt', event); }
  } else if (intent === 'spott') n.kindCount = 0;
  remember(state, n, { text: memText, kind: intent === 'gruss' ? 'gruss' : 'gespraech', feeling: intent === 'entschuldigung' && warSauer ? 3 : feeling, event, dim: Math.abs(feeling) >= 15 ? 'freundlich' : null });
  const reason = EVENT_REASON[intent](n.name);
  const rec = {
    t: state.t, who: [PLAYER, n.name], place: null,
    turns: [{ speaker: PLAYER, listener: n.name, intent, text: String(said).slice(0, 200), reason }, { speaker: n.name, listener: PLAYER, intent: reply.intent, text: reply.text, reason: `antwortete auf: ${INTENTS[intent].label}` }],
    summary: SUMMARY[intent](n.name), mood: PLAYER_MOOD[intent], changes: [], event,
  };
  (state.talks ??= []).push(rec);
  if (state.talks.length > TALK_KEEP) state.talks.shift();
  decide(state, n);
  return { npc: n.name, intent, said, reply: { intent: reply.intent, text: reply.text }, event };
}

// sign > 0: freundlich grüßen, sign < 0: anrempeln. Gibt den betroffenen Bewohner zurück.
export function interact(state, sign) {
  if (sign > 0) { const r = playerSay(state, 'gruss'); return r ? state.npcs.find((x) => x.name === r.npc) : null; }
  const n = nearestNpc(state, 55);
  if (!n) return null;
  const player = state.player;
  adjust(n.rel, PLAYER, { affection: -28 * (n.grudge || 1), trust: -10, familiarity: 3 }, state.t);
  const dx = n.x - player.x, dy = n.y - player.y, l = Math.hypot(dx, dy) || 1;
  n.x = clamp(n.x + (dx / l) * 18, 10, W - 10); n.y = clamp(n.y + (dy / l) * 18, 10, H - 10); // nicht aus der Karte schieben
  say(n, pick(state, ['Hey! Spinnst du?', 'Pass doch auf!', 'Unverschämt!']), state, { akt: 'empoert' });
  const id = emit(state, { type: 'rempler', actor: URHEBER_SPIELER, about: n.name, reason: 'wolltest rempeln', text: `Du rempelst ${n.name} an` });
  n.lastPlayerEvent = id;
  m3Danach(state, n, 'rempler', id, null);
  n.kindCount = 0;
  nudge(n, 'fremde', -6); feel(n, -10, 'wurde von dir angerempelt', state.t);
  stir(n, 'angst', 40, { about: PLAYER, why: 'wurde von dir angerempelt', t: state.t });
  stir(n, 'aerger', 35, { about: PLAYER, why: 'wurde von dir angerempelt', t: state.t });
  teach(state, n, { kind: 'fremder', key: PLAYER, good: false }, 'wurde von dir angerempelt', id);
  experience(state, n, PLAYER, false, id);
  remember(state, n, { text: 'Du hast mich angerempelt!', kind: 'rempler', feeling: -50, event: id, dim: 'freundlich' });
  n.lock = 0;
  decide(state, n);
  return n;
}

// vx, vy: Richtung von der Tastatur (-1, 0, 1). Ohne Tasten läuft die Figur zum angetippten Ziel.
export function movePlayer(state, vx, vy, dt) {
  const p = state.player, reach = 180 * dt * (state.du ? duSpeed(state.du) : 1); // wer hungrig oder erschöpft ist, läuft langsamer
  if (vx || vy) {
    p.tx = null; p.ty = null;
    const l = Math.hypot(vx, vy); p.x += (vx / l) * reach; p.y += (vy / l) * reach;
  } else if (p.tx != null) {
    const dx = p.tx - p.x, dy = p.ty - p.y, l = Math.hypot(dx, dy);
    if (l < 3) { p.tx = null; p.ty = null; }
    else { const m = Math.min(l, reach); p.x += (dx / l) * m; p.y += (dy / l) * m; }
  }
  p.x = clamp(p.x, 10, W - 10); p.y = clamp(p.y, 10, H - 10);
}
