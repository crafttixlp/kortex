// Sehen und Hören (n.sinne). Kern-Regel ohne Außenwelt: Die Blickrichtung (n.blick, Grad) folgt der Bewegungsrichtung, gesehen wird
// im Sichtkegel (120 Grad, Reichweite nach Tageslicht und Wetter), gehört wird rundum, aber kürzer und je nach Lautstärke der Quelle.
// Wer schläft, sieht nichts und hört nur Lautes. Minecraft kann melden, was ein Bewohner wirklich sieht und hört (Sichtlinie prüft
// Minecraft); eine frische Meldung (30 Spielminuten) geht der Kern-Regel vor.
// n.sinne = { gesehen: [{ art: 'person'|'ding'|'ort'|'ereignis', id, d }], gehoert: [{ art, id, laut }] }, je höchstens 6, wird ersetzt.
import { PLACES, hourOf } from './world.js';
import { wetterArt } from './tagesform.js';
import { sinneAn, lebt, drinnen, R2 } from './welt-basis.js';

export const KEGEL = 120, FRISCH = 30, MAX = 6, NAEHE = 25;
const SICHT = { sonnig: 1, bewoelkt: 0.9, regen: 0.75, sturm: 0.7, nebel: 0.45 };
export const ARTEN = ['person', 'ding', 'ort', 'ereignis'];
// Wie laut ein Ereignis ist (0..1); die Quelle steht dort, wo der Akteur ist
export const LAUT = { 'dinge-streit': 0.9, schuldenstreit: 0.8, 'lied-vorgetragen': 0.8, fest: 0.7, spott: 0.6, rempler: 0.5, 'koerper-hilfe': 0.5 };
const SPRECH = 0.3, HOER = 220, PLAUDER = 2; // Plaudern; Hörweite = HOER * Lautstärke; so viele Plaudernde werden gemerkt

const winkel = (dx, dy) => ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
export function sichtweite(state, n) {
  const h = hourOf(state.t);
  let r = 150 * (SICHT[wetterArt(state)] ?? 0.9) * (h >= 7 && h < 19 ? 1 : h >= 5 && h < 21 ? 0.65 : 0.35);
  if (drinnen(n)) r = Math.min(r, 90);
  return r;
}
// Liegt der Punkt im Sichtkegel des Bewohners und in Reichweite?
export function imKegel(n, p, reichweite, kegel = KEGEL) {
  const dx = p.x - n.x, dy = p.y - n.y, d = Math.hypot(dx, dy);
  if (d <= NAEHE) return true; if (d > reichweite) return false;
  const diff = Math.abs(((winkel(dx, dy) - (n.blick ?? 0) + 540) % 360) - 180);
  return diff <= kegel / 2;
}
const schlaeft = (n) => n.action === 'sleep' && n.arrived;
const frisch = (state, n) => n.sinne?.ext != null && state.t - n.sinne.ext < FRISCH;

// Hilfsfunktion für alle: nimmt n das Ziel (Bewohner, Ding oder { x, y }) gerade wahr? Ohne Sehen und Hören (beide Teile aus): immer ja.
export function nimmtWahr(state, n, ziel) {
  if (!sinneAn(state) || !n || !ziel) return true;
  if (schlaeft(n)) return false;
  if (frisch(state, n)) { // gemeldet hat Vorrang
    const id = ziel.name ?? ziel.id, art = ziel.kann ? 'ding' : ziel.name ? 'person' : null;
    if (art && id) return [...n.sinne.gesehen, ...n.sinne.gehoert].some((s) => s.art === art && s.id === id);
  }
  if (n.blick == null) return true;
  if (imKegel(n, ziel, sichtweite(state, n))) return true;
  return !!ziel.bubble && Math.hypot(ziel.x - n.x, ziel.y - n.y) <= HOER * SPRECH; // wer spricht, wird gehört
}

function blickAktualisieren(state, n) {
  let dx = null, dy = null; const P = state.player;
  if (n.action === 'greet' && P) { dx = P.x - n.x; dy = P.y - n.y; } else if (n.action === 'avoid' && P) { dx = n.x - P.x; dy = n.y - P.y; }
  else if (!n.arrived && n.target && Number.isFinite(n.target.x)) { dx = n.target.x - n.x; dy = n.target.y - n.y; }
  if (dx != null && Math.hypot(dx, dy) > 6) n.blick = Math.round(winkel(dx, dy));
  else n.blick ??= 0;
}
// Laute Ereignisse der letzten Minuten mit ihrem Ort (einmal je Runde berechnet)
export function ereignisQuellen(state, minuten = 15) {
  const out = [];
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i]; if (e.t < state.t - minuten) break;
    const laut = LAUT[e.type]; if (!laut) continue;
    const a = state.npcs.find((o) => o.name === e.actor && lebt(o)); if (a) out.push({ id: String(e.id), art: e.type, laut, wer: a.name, x: a.x, y: a.y });
  }
  return out;
}
const kuerze = (l) => l.slice(0, MAX);

export function sinneTick(state, n, quellen) {
  const S = (n.sinne ??= { gesehen: [], gehoert: [] });
  blickAktualisieren(state, n);
  if (frisch(state, n)) return;
  if (S.ext != null) delete S.ext;
  const schlaf = schlaeft(n), R = sichtweite(state, n), P = state.player, ges = [], hoe = [];
  if (!schlaf) {
    const sieht = (p, r = R) => imKegel(n, p, r);
    for (const o of state.npcs) if (o !== n && lebt(o) && sieht(o)) ges.push({ art: 'person', id: o.name, d: Math.round(Math.hypot(o.x - n.x, o.y - n.y)) });
    if (P && !state.du?.away && sieht(P)) ges.push({ art: 'person', id: 'Du', d: Math.round(Math.hypot(P.x - n.x, P.y - n.y)) });
    for (const d of state.dinge ?? []) if (sieht(d, R * 0.8)) ges.push({ art: 'ding', id: d.id, d: Math.round(Math.hypot(d.x - n.x, d.y - n.y)) });
    for (const [id, p] of Object.entries(PLACES)) { const m = { x: p.x + p.w / 2, y: p.y + p.h / 2 }; if (sieht(m, R * 1.6)) ges.push({ art: 'ort', id, d: Math.round(Math.hypot(m.x - n.x, m.y - n.y)) }); }
    for (const q of quellen) if (sieht(q)) ges.push({ art: 'ereignis', id: q.id, d: Math.round(Math.hypot(q.x - n.x, q.y - n.y)) });
  }
  for (const q of quellen) { const d = Math.hypot(q.x - n.x, q.y - n.y); if (d <= HOER * q.laut && (!schlaf || q.laut >= 0.7) && q.wer !== n.name) hoe.push({ art: 'ereignis', id: q.id, laut: R2(q.laut) }); }
  // Plaudern in der Nähe: nur die zwei Nächsten (alle gleich leise; mehr sagt nichts Neues und machte den Spielstand im Gedränge um 100 Byte je Bewohner größer)
  if (!schlaf) hoe.push(...state.npcs.filter((o) => o !== n && lebt(o) && o.bubble && Math.hypot(o.x - n.x, o.y - n.y) <= HOER * SPRECH)
    .sort((a, b) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(b.x - n.x, b.y - n.y) || (a.name < b.name ? -1 : 1)).slice(0, PLAUDER).map((o) => ({ art: 'person', id: o.name, laut: SPRECH })));
  S.gesehen = kuerze(ges.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)));
  S.gehoert = kuerze(hoe.sort((a, b) => b.laut - a.laut || (a.id < b.id ? -1 : 1)));
}

// Eine Meldung von außen (Minecraft): { gesehen: [{ art, id, d }], gehoert: [{ art, id, laut }] }; gibt [meldung, fehlertext] zurück
export function pruefeSicht(m) {
  const liste = (v, feld, zahlFeld, hoechst) => {
    if (v === undefined) return [[], null];
    if (!Array.isArray(v) || v.length > MAX) return [null, `${feld} muss eine Liste mit höchstens ${MAX} Einträgen sein.`];
    const out = [];
    for (const s of v) {
      if (!s || typeof s !== 'object' || Array.isArray(s)) return [null, `${feld}: jeder Eintrag muss ein Objekt sein.`];
      if (!ARTEN.includes(s.art)) return [null, `${feld}: art muss eines von ${ARTEN.join(', ')} sein.`];
      if (typeof s.id !== 'string' || !s.id || s.id.length > 24) return [null, `${feld}: id muss ein Text mit 1 bis 24 Zeichen sein.`];
      if (typeof s[zahlFeld] !== 'number' || !Number.isFinite(s[zahlFeld]) || s[zahlFeld] < 0 || s[zahlFeld] > hoechst) return [null, `${feld}: ${zahlFeld} muss eine Zahl von 0 bis ${hoechst} sein.`];
      out.push({ art: s.art, id: s.id, [zahlFeld]: R2(s[zahlFeld]) });
    }
    return [out, null];
  };
  if (m.gesehen === undefined && m.gehoert === undefined) return [null, 'sicht braucht gesehen und/oder gehoert.'];
  const [g, e1] = liste(m.gesehen, 'gesehen', 'd', 2000); if (e1) return [null, e1];
  const [h, e2] = liste(m.gehoert, 'gehoert', 'laut', 1); if (e2) return [null, e2];
  return [{ gesehen: g, gehoert: h }, null];
}
export function sinneMelden(state, n, meldung) {
  const S = (n.sinne ??= { gesehen: [], gehoert: [] });
  S.gesehen = meldung.gesehen; S.gehoert = meldung.gehoert; S.ext = state.t; n.blick ??= 0;
}
// Sprechbare Wahrnehmung für Gespräch und Inspektor
export const sinneText = (n) => {
  const S = n.sinne; if (!S) return [];
  const w = (l, f) => l.map(f).join(', ');
  return [S.gesehen.length ? `Sieht: ${w(S.gesehen, (s) => `${s.id}${s.art === 'ort' ? ` (${PLACES[s.id]?.label ?? s.id})` : ''}`)}` : 'Sieht gerade nichts Besonderes', S.gehoert.length ? `Hört: ${w(S.gehoert, (s) => `${s.id} (${Math.round(s.laut * 100)}%)`)}` : 'Hört nichts Besonderes'];
};
