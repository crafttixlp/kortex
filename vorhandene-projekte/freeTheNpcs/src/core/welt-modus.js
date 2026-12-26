// Selbst lebende Welt: „Du ohne Sonderrechte“ und „Zuschauen statt steuern“. Reine Abfragen über den Zustand (kein Zufall, keine Änderung der Welt), dazu die Wahl des Modus
// (state.welt.modus, nur eine Anzeige-Einstellung des Spielers; sie verändert nichts im Dorf).
// Mitleben: du siehst nur, was dich selbst betrifft (die Ursachenkette nur für Ereignisse mit dir). Verstehen: Inspektor und volle Ursachenkette. Regie: wie Verstehen; Eingriffe
// (regie.js) bleiben als Eingriffe des Spielers vermerkt. Beobachten: du greifst nicht ein und siehst zu (Kamera, Zeitraffer mit Halt, Erzählzeile, Langzeitlauf).
// Bestehende Werkzeuge werden nicht gesperrt: der Modus sagt nur, was als „ohne Sonderrechte“ gilt (modusRechte).
import { causeChain, findEvent, URHEBER_NATUR, URHEBER_SPIELER } from './events.js';
import { chronikText } from './village.js';
import { weltFach, weltAn, tagVon, npcByName, STELL } from './welt-grund.js';
import { THEMEN, jahrNamen } from './welt-zeit.js';

export const MODI = ['mitleben', 'verstehen', 'regie', 'beobachten'];
export const weltModus = (state) => (weltAn(state) ? state.welt?.modus ?? 'mitleben' : 'mitleben');
export function setzeModus(state, modus) {
  if (!weltAn(state)) return { fehler: 'Die selbst lebende Welt ist aus (settings.welt "aus").' };
  if (!MODI.includes(modus)) return { fehler: `modus muss eines von ${MODI.join(', ')} sein.` };
  weltFach(state).modus = modus; return { ok: true, modus };
}
export const modusRechte = (state) => { const m = weltModus(state); return { modus: m, inspektor: m === 'verstehen' || m === 'regie', ursachenkette: m !== 'mitleben', eingriffe: m === 'regie', beobachter: m === 'beobachten', eigeneKette: true }; };

// Was sagt ein Ereignis über seinen Ursprung? Natur und Spieler sind die beiden Ausnahmen; sonst steht ein Wunsch oder ein früheres Ereignis dahinter.
export const ursprungArt = (e) => (e.actor === URHEBER_NATUR ? 'natur' : e.actor === URHEBER_SPIELER ? (/Regie-Modus/.test(e.reason ?? '') ? 'regie' : 'spieler') : 'wunsch');
const zeile = (e) => ({ id: e.id, tag: tagVon({ t: e.t }) + 1, wer: e.actor, was: e.text, warum: e.reason, art: ursprungArt(e), ...(e.about ? { betrifft: e.about } : {}) });
export function ursachenkette(state, evId) {
  if (!weltAn(state)) return { fehler: 'Die selbst lebende Welt ist aus (settings.welt "aus").' };
  if (!Number.isInteger(evId) || !findEvent(state, evId)) return { fehler: 'Unbekanntes Ereignis (oder schon aus dem Protokoll gefallen).' };
  const kette = causeChain(state, evId, STELL.kette);
  if (weltModus(state) === 'mitleben' && !kette.some((e) => e.actor === URHEBER_SPIELER || e.about === URHEBER_SPIELER)) return { fehler: 'Im Mitleben siehst du nur, was dich selbst betrifft. Wechsle in den Modus verstehen.' };
  const zeilen = kette.map(zeile), wurzel = zeilen[zeilen.length - 1];
  return { ok: true, kette: zeilen, wurzel: { art: wurzel.art, wer: wurzel.wer, warum: wurzel.warum, ev: wurzel.id }, abgeschnitten: kette.length >= STELL.kette };
}
export const ursachenText = (state, evId) => { const r = ursachenkette(state, evId); return r.ok ? r.kette.map((z) => (z.art === 'natur' ? `Tag ${z.tag}: ${z.was} (${z.warum})` : `Tag ${z.tag}: ${z.was}: ${z.wer} ${z.warum}`)) : [r.fehler]; };

// Besondere Momente: Dinge, bei denen der Zeitraffer anhält und die Kamera hinschaut
const EXTRA = new Set(['beziehung', 'erwachen-stufe', 'durchbruch', 'bekehrung', 'rueckzug-scheitern', 'neuer-anlauf', 'jahr-uneinig', 'ort-benannt', 'neid-vorwurf']);
export const besonders = (e) => (THEMEN[e.type]?.w ?? 0) >= 3 || (e.type === 'beziehung' && /befreundet|verfeindet/.test(e.text ?? '')) || EXTRA.has(e.type) || e.type === 'jahr-benannt';
export function haltepunkte(state, seitEv = 0, limit = STELL.halt) {
  if (!weltAn(state)) return [];
  const aus = []; for (let i = state.events.length - 1; i >= 0 && state.events[i].id > seitEv && aus.length < Math.min(limit, STELL.halt); i--) if (besonders(state.events[i])) aus.push(state.events[i]);
  return aus.reverse().map(zeile);
}
// Kamera: wem folgt die Ansicht gerade? Dem, bei dem zuletzt (in den letzten drei Stunden) das Besondere geschah, sonst dem, der gerade am meisten erlebt
export function kameraZiel(state) {
  if (!weltAn(state)) return null;
  for (let i = state.events.length - 1; i >= 0 && state.t - state.events[i].t <= 180; i--) {
    const e = state.events[i], n = besonders(e) ? npcByName(state, e.actor) ?? npcByName(state, e.about) : null;
    if (n) return { wer: n.name, ev: e.id, grund: e.text, x: n.x ?? null, y: n.y ?? null };
  }
  return null;
}
// Erzählstimme: eine kurze Zeile zum jüngsten besonderen Moment (oder zum angegebenen Ereignis) mit dem Grund
export function erzaehlzeile(state, evId = null) {
  if (!weltAn(state)) return null;
  let e = evId != null ? findEvent(state, evId) : null;
  if (!e) for (let i = state.events.length - 1; i >= 0; i--) if (besonders(state.events[i])) { e = state.events[i]; break; }
  if (!e) return null;
  return { ev: e.id, text: e.actor === URHEBER_NATUR || e.actor === URHEBER_SPIELER ? `${e.text} (${e.reason})` : `${e.text}: ${e.actor} ${e.reason}.` };
}
// Langzeit: was die Chronik über die letzten Tage sagt, dazu die benannten Jahre
export function chronikBericht(state, tage = 24, limit = 20) {
  const t = Math.max(1, Math.min(STELL.nachtTage, Math.floor(tage)));
  return { tage: t, chronik: chronikText(state, { since: state.t - t * 1440, limit: Math.max(1, Math.min(60, limit)) }), jahre: jahrNamen(state) };
}
