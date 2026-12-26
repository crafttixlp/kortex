// Dorfleben: Ruf (was das Dorf über jemanden sagt), selbst gemachte Dinge samt Vorlieben und die Dorfchronik.
// Rein; Zufall nur über rng.js. Importiert bewusst nicht sim.js (sim.js zieht dieses Modul herein).
import { rnd, pick } from './rng.js';
import { emit } from './events.js';
import { standing } from './influence.js';
import { peekRelation } from './relations.js';
import { activity, levelOf } from './hobbies.js';
import { clamp, dayNo } from './world.js';
import { npcNamed } from './util.js';

const DAY = 1440;
export const stat = (state, key, n = 1) => { const st = (state.villageStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };

// ---------- Ruf ----------
export const RUF_DIMS = ['freundlich', 'verlaesslich', 'grosszuegig', 'tuechtig'];
export const RUF_STEP = 6, RUF_EVENT = 40, RUF_PAUSE = 10 * DAY, RUF_WORD_MIN = 25;
const WORDS = { freundlich: ['freundlich', 'unfreundlich'], verlaesslich: ['verlässlich', 'unzuverlässig'], grosszuegig: ['großzügig', 'knauserig'], tuechtig: ['tüchtig', 'ungeschickt'] };
const CLAIM = { freundlich: ['ein freundlicher Mensch ist', 'unfreundlich ist'], verlaesslich: ['immer zu Verabredungen kommt', 'nie zu Verabredungen kommt'], grosszuegig: ['gern etwas schenkt', 'nichts abgeben mag'], tuechtig: ['wirklich etwas kann', 'nichts zustande bringt'] };
const subj = (name) => (name === 'Du' ? 'der Neue' : name);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const emptyRuf = () => Object.fromEntries(RUF_DIMS.map((d) => [d, 0]));
export function initRuf(state) {
  state.ruf ??= {}; state.rufAt ??= {}; state.villageStats ??= {};
  for (const name of [...state.npcs.map((n) => n.name), 'Du']) state.ruf[name] ??= emptyRuf();
}
export const rufOf = (state, name, dim) => state.ruf?.[name]?.[dim] ?? 0;
// Mittelwert über alle Dimensionen, -100..100
export const rufScore = (state, name) => RUF_DIMS.reduce((s, d) => s + rufOf(state, name, d), 0) / RUF_DIMS.length;

// Der Sprecher erzählt dem Zuhörer etwas über about (g = {teller, listener, about, dim, sign}). Wer beliebt ist und wem man vertraut, wird eher geglaubt.
// Das ist der einzige Weg, auf dem sich der Ruf ändert. Gibt die Änderung zurück oder null.
export function spreadRuf(state, g, cause = null) {
  const { teller, listener, about, dim, sign } = g, r = state.ruf?.[about], T = npcNamed(state, teller), L = npcNamed(state, listener);
  if (!r || !T || !L || !sign || !RUF_DIMS.includes(dim) || about === listener || about === teller) return null;
  const heard = (L.rufHeard ??= {}), hk = `${teller}|${about}|${dim}`; // dieselbe Neuigkeit vom selben Erzähler zählt nur alle zehn Tage
  if (state.t - (heard[hk] ?? -Infinity) < RUF_PAUSE) return null;
  heard[hk] = state.t;
  const w = (0.4 + 0.6 * standing(state, T)) * (0.3 + 0.7 * peekRelation(L.rel, teller).trust / 100), s = Math.sign(sign);
  const before = r[dim];
  r[dim] = clamp(before + s * RUF_STEP * w * clamp(1 - (s * before) / 80, 0, 1), -100, 100); // je fester der Ruf, desto zäher wird es
  const out = { about, dim, before, after: r[dim], event: null };
  const key = `${about}|${dim}`;
  if (Math.abs(before) < RUF_EVENT && Math.abs(r[dim]) >= RUF_EVENT && state.t - (state.rufAt[key] ?? -Infinity) >= RUF_PAUSE) {
    state.rufAt[key] = state.t; stat(state, 'ruf');
    const word = WORDS[dim][r[dim] > 0 ? 0 : 1], claim = CLAIM[dim][r[dim] > 0 ? 0 : 1];
    out.event = emit(state, { type: 'ruf', actor: teller, about, cause, reason: `hat im Dorf erzählt, dass ${subj(about)} ${claim}`, text: `${cap(subj(about))} gilt im Dorf jetzt als ${word}` });
  }
  return out;
}

// Ein Satz fürs Inspektor-Fenster, setzt den Namen davor an: "Mara gilt als verlässlich und großzügig".
export function rufWord(state, name) {
  const pos = RUF_DIMS.filter((d) => rufOf(state, name, d) >= RUF_WORD_MIN).map((d) => WORDS[d][0]);
  const neg = RUF_DIMS.filter((d) => rufOf(state, name, d) <= -RUF_WORD_MIN).map((d) => WORDS[d][1]);
  const and = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}` : xs[0]);
  if (!pos.length && !neg.length) return `über ${name === 'Du' ? 'den Neuen' : name} wird wenig geredet`;
  if (!neg.length) return `gilt als ${and(pos)}`;
  if (!pos.length) return `hat einen schlechten Ruf als ${and(neg)}`;
  return `gilt als ${and(pos)}, aber auch als ${and(neg)}`;
}

// ---------- Dinge, die man herstellt, und Vorlieben ----------
export const MAX_ITEMS = 6, PRODUCE_RATE = 0.5, PRODUCE_MIN_SKILL = 25;
export const MADE = { angeln: ['Fisch'], gaertnern: ['Blumen', 'Gemüse'], backen: ['Kuchen'], zeichnen: ['Zeichnung'] };
export const ITEM_TEXT = { Brot: 'ein Brot', Kuchen: 'einen Kuchen', Brezel: 'eine Brezel', Fisch: 'einen Fisch', Blumen: 'einen Strauß Blumen', Gemüse: 'frisches Gemüse', Zeichnung: 'eine Zeichnung' };
export const ITEM_PLURAL = { Brot: 'Brote', Kuchen: 'Kuchen', Brezel: 'Brezeln', Fisch: 'Fische', Blumen: 'Blumen', Gemüse: 'Gemüse', Zeichnung: 'Zeichnungen' };
const MADE_VERB = { Fisch: 'geangelt', Blumen: 'gezogen', Gemüse: 'gezogen', Kuchen: 'gebacken', Zeichnung: 'gezeichnet' };
export const SOURCE = { Fisch: 'angeln', Blumen: 'gaertnern', Gemüse: 'gaertnern', Kuchen: 'backen', Zeichnung: 'zeichnen' };

const hash = (s) => { let h = 2166136261; for (const c of s) { h = Math.imul(h ^ c.charCodeAt(0), 16777619); } return ((h >>> 0) % 1000) / 1000; };
const lean = (n, k, lo, span) => clamp(((n.w?.[k] ?? 1) - lo) / span, 0, 1);
// Wie sehr jemand einen Gegenstand mag, 0..1: halb Charakter, halb persönlicher Geschmack (stabil, ohne Zufall)
export function likes(n, name) {
  const act = SOURCE[name] && activity(SOURCE[name]);
  const trait = act ? act.fits(n) : name === 'Brot' ? 0.35 + 0.5 * lean(n, 'work', 0.6, 1) : lean(n, 'social', 0.35, 1.35);
  return Math.round(clamp(0.15 + 0.5 * hash(`${n.name}|${name}`) + 0.35 * trait, 0, 1) * 100) / 100;
}
export const holds = (n, name) => (n.items ?? []).filter((i) => i.name === name).length;
export const worth = (n, it) => likes(n, it.name) * (0.85 + (0.15 * (it.quality ?? 50)) / 100); // was ein eigener Gegenstand wert ist
export const want = (n, it) => worth(n, it) * [1, 0.5, 0][Math.min(2, holds(n, it.name))]; // mehr als zwei von einer Sorte will niemand
export const keepValue = (n, it) => worth(n, it) * (holds(n, it.name) >= 2 ? 0.5 : 1);

// Nimmt einen Gegenstand auf; bei vollem Besitz wird still der älteste selbst gemachte (sonst der älteste) verbraucht.
export function addItem(n, item) {
  n.items ??= [];
  if (n.items.length >= MAX_ITEMS) {
    const i = n.items.findIndex((x) => x.made && x.from === n.name);
    n.items.splice(i >= 0 ? i : 0, 1);
  }
  n.items.push(item);
}
// Einmal pro Nacht: was länger als zehn Tage herumliegt, wird still aufgegessen, verschenkt oder weggeräumt.
export const ITEM_LIFE = 10 * DAY;
export function ageItems(n, t) { if (n.items?.length) n.items = n.items.filter((i) => t - i.t < ITEM_LIFE); }
// Beim Üben mit etwas Können (ab 25) entsteht ab und zu ein Gegenstand; hours = Dauer des Schritts
export function maybeProduce(state, n, id, hours) {
  const names = MADE[id], skill = n.hobbies?.[id]?.skill ?? 0;
  if (!names || skill < PRODUCE_MIN_SKILL || rnd(state, 0, 1) >= PRODUCE_RATE * hours * (0.5 + skill / 100)) return null;
  if (n.items.length >= MAX_ITEMS && !n.items.some((x) => x.made && x.from === n.name)) return null; // Besitz voll mit Geschenken
  const item = { name: names.length > 1 ? pick(state, names) : names[0], from: n.name, made: true, quality: Math.round(skill), t: state.t };
  addItem(n, item); stat(state, 'gemacht');
  return item;
}
// "Fisch, selbst geangelt (gut)" bzw. "Brot von Otto"
export function itemLabel(it, owner = null) {
  const q = it.quality != null ? ` (${levelOf(it.quality).label.toLowerCase()})` : '';
  if (!it.made) return `${it.name}${it.from && it.from !== owner ? ` von ${it.from}` : ''}`;
  return `${it.name}${it.from !== owner ? ` von ${it.from}` : ''}, selbst ${MADE_VERB[it.name]}${q}`;
}

// Tauschwunsch von n an o: nur was n bei o kürzlich gesehen hat (Gespräch in den letzten fünf Tagen), wenn der Gewinn deutlich ist
// und o den eigenen Gegenstand erkennbar nicht geringer schätzt als seinen (aus den Gesprächen weiß man, was o mag).
export const SWAP_MEMORY = 5 * DAY, SWAP_GAIN = 0.15, SWAP_KEEP_MAX = 0.55, SWAP_PAUSE = 3 * DAY;
export function bestSwap(state, n, o) {
  if (state.t - (n.lastTalk?.[o.name] ?? -Infinity) > SWAP_MEMORY || state.t - (n.tauschAt?.[o.name] ?? -Infinity) < SWAP_PAUSE || peekRelation(n.rel, o.name).affection < -10) return null;
  let best = null;
  for (const mine of n.items ?? []) {
    const k = keepValue(n, mine);
    if (k > SWAP_KEEP_MAX) continue;
    for (const theirs of o.items ?? []) {
      const gain = want(n, theirs) - k;
      if (theirs.name !== mine.name && want(o, mine) + 0.05 >= keepValue(o, theirs) && gain >= SWAP_GAIN && want(n, theirs) >= 0.5 && (!best || gain > best.gain)) best = { give: mine, take: theirs, gain };
    }
  }
  return best;
}

// ---------- Dorfchronik ----------
export const CHRONIK_MAX = 1500;
const SIGNIFICANT = {
  fest: () => true, ruf: () => true, 'ziel-erreicht': () => true, 'ziel-aufgegeben': () => true, vorbild: () => true, einfluss: () => true, tausch: () => true, stimmung: () => true, gewerbe: () => true, leihe: () => true, erlass: () => true, schuldenstreit: () => true, verkauf: () => true,
  kandidatur: () => true, wahl: () => true, amtsende: () => true, schlichtung: () => true, aufgedeckt: () => true, abwahl: () => true, glaube: () => true, abkehr: () => true, andacht: () => true,
  bekehrung: () => true, // wird nur beim ersten Annehmen je Bewohner ausgelöst
  einzug: () => true, auszug: () => true, // Du als Bewohner (du.js)
  paar: () => true, trennung: () => true, umzug: () => true, geburt: () => true, erwachsen: () => true, tod: () => true, erbe: () => true, 'letzter-wille': () => true, trauerfeier: () => true, zuzug: () => true, // Lebensläufe
  dorfgut: () => true, 'dorffrage-ergebnis': () => true, dorffest: () => true, // Kultur und Dorffragen
  'feiertag-neu': () => true, 'feiertag-wieder': () => true, 'bau-fertig': () => true, // Jahreslauf
  'jahr-benannt': () => true, 'ort-benannt': () => true, // Selbst lebende Welt (Etappe 16): eigene Zeitrechnung und Namen
  regie: () => true, // Eingriffe des Spielers (Lebenslauf 12c)
  regel: () => true, abgelehnt: () => true, aufhebung: () => true, busse: () => true, weigerung: () => true, 'luege-aufgeflogen': () => true,
  verrat: (ev, state) => state.npcs.some((n) => n.secrets?.some((s) => s.verratEvents.includes(ev.id) && s.knownBy.length + 1 >= 3)), // ein Geheimnis gehört in die Chronik, sobald mindestens drei im Dorf davon wissen
  koennen: (ev) => /ist jetzt (gut|sehr gut|ein Meister)/.test(ev.text), // erst ab "Gut"
  hobby: (ev) => /gefunden|aufgegeben/.test(ev.text),
  beziehung: (ev) => /befreundet|verfeindet|wieder fremd/.test(ev.text),
};
const pairKey = (a, b) => [a, b].sort().join('|');

// Nimmt ein Ereignis in die Chronik auf, falls es wichtig genug ist. Gibt den Eintrag zurück oder null.
export function chronicle(state, ev) {
  const ch = (state.chronik ??= []);
  let ok = SIGNIFICANT[ev.type]?.(ev, state);
  if ((ev.type === 'geschenk' || ev.type === 'verkauf') && ev.about) { // nur das erste Geschenk bzw. der erste Verkauf zwischen zwei Bewohnern
    const seen = (state.chronikGifts ??= {}), k = (ev.type === 'verkauf' ? 'v|' : '') + pairKey(ev.actor, ev.about);
    ok = !seen[k]; seen[k] = true;
  }
  if (!ok) return null;
  const entry = { t: ev.t, type: ev.type, text: ev.text, actor: ev.actor, about: ev.about ?? null, cause: ev.cause ?? null };
  if (ev.type === 'fest') entry.who = state.npcs.map((n) => n.name).filter((x) => ev.text.includes(x));
  if (ev.type === 'beziehung' && ev.about) { // Zuneigung ist einseitig: sind beide Seiten so weit, steht es einmal da
    const word = ev.text.match(/(eng befreundet|befreundet|verfeindet)$/)?.[1];
    const twin = word && ch.slice(-40).find((e) => e.type === 'beziehung' && !e.mutual && e.actor === ev.about && e.about === ev.actor && e.text.endsWith(word) && ev.t - e.t < 7 * DAY);
    if (twin) { twin.text = `${twin.actor} und ${twin.about} sind jetzt ${word}`; twin.mutual = true; return twin; }
  }
  ch.push(entry);
  for (const types of [['geschenk', 'tausch', 'verkauf'], ['stimmung', 'einfluss', 'vorbild'], null]) { // zu lang: Unwichtiges zuerst, das Älteste zuerst
    while (ch.length > CHRONIK_MAX) {
      const i = ch.findIndex((e) => !types || types.includes(e.type));
      if (i < 0) break;
      ch.splice(i, 1);
    }
  }
  return entry;
}
// Läuft nach jedem Schritt der Welt: alle neuen Ereignisse prüfen (emit bleibt unverändert).
export function syncChronik(state) {
  const last = state.chronikLast ?? 0, fresh = [];
  for (let i = state.events.length - 1; i >= 0 && state.events[i].id > last; i--) fresh.push(state.events[i]);
  for (const ev of fresh.reverse()) { chronicle(state, ev); state.chronikLast = ev.id; }
}
// Zeilen der letzten limit Einträge ab Zeit since, ältester zuerst: "Tag 12: Otto und Jonas sind jetzt befreundet."
export function chronikText(state, { since = 0, limit = 30 } = {}) {
  return (state.chronik ?? []).filter((e) => e.t >= since).slice(-limit).map((e) => `Tag ${dayNo(e.t)}: ${e.text}${/[.!?]$/.test(e.text) ? '' : '.'}`);
}
