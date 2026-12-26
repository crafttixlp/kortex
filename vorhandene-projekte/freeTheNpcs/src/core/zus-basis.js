// Zusammenleben (Etappe 14a: Vereine, Nachbarschaftshilfe, Rivalitäten, Schwarzes Brett, Rollen im Freundeskreis, Besuche, Jung und Alt, Stammtisch,
// Dorfdienste, Willkommen und Abschied, Hilfe in der Not): gemeinsame Kleinigkeiten.
// Schalter state.settings.zusammen: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück, legt nichts an
// und zieht keinen Zufall: der Verlauf ist bitgleich zu dem ohne dieses Paket. Der Standard 'an' wird nie in die Einstellungen geschrieben.
// Beginn erst nach Tag 76 (ZUS_START): älteren Fingerabdruck-Tests, die 60 und 75 Tage messen (Feinheiten 13b), bleibt der Lauf bitgleich, auch ohne
// dass sie den neuen Schalter kennen. Zufall nie aus dem Haupt-Strom: fester Hash (zufall01) oder zr() (eigener Strom state.zus.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';
import { peekRelation } from './relations.js';
import { erwachsen } from './leben.js';

export { zufall01, clamp, R2 };
export const DAY = 1440;
export const ZUS_START = 76 * DAY + 7 * 60; // nach genau 76 Tagen Laufzeit ist noch nichts passiert
export const ZUS_SALZ = fnv('zus-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt
// Deckel (Speicher)
export const MAX_VEREINE = 4, MAX_AUSHAENGE = 8, MAX_BITTEN = 6, MAX_RIVALEN = 4, MAX_HIST = 8;

export const zusAn = (state) => state.settings?.zusammen !== 'aus';
export const zusAktiv = (state) => zusAn(state) && state.t > ZUS_START;

// Einstellung anlegen (ohne Zufall): ganz am Ende von createState und im Ladeschritt „< 29“. Schreibt bewusst nichts; state.zus entsteht nach 76 Tagen.
export function initZusammen(state) { state.settings ??= {}; }
export function zusZustand(state) {
  if (!zusAktiv(state)) return null;
  return (state.zus ??= { rng: ((state.seed ?? 1) ^ ZUS_SALZ) >>> 0, seq: 0, vereine: [], vgPause: {}, aushaenge: [], bitten: [], rivalen: [], rollen: {}, dienst: { rota: [], i: 0, art: -1, tag: -1, ev: null, wer: null, ok: 0, nein: 0 }, willk: [], bekannt: null, stamm: { ev: null, tag: -1, n: 0 }, gen: { v: 0, t: 0 }, zh: 0, halb: -1, st: {} });
}
export function zr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const Z = state.zus; Z.rng = (Z.rng + 0x6d2b79f5) >>> 0;
  let t = Z.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function zusStat(state, key, n = 1) { const st = (state.zus.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

export const tagVon = (state) => Math.floor(state.t / DAY);
export const wochentag = (state) => Math.floor(state.t / DAY) % 7; // 0 = Montag (wie world.js)
export const WOCHENTAG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
export const zn = (n) => (n.zus ??= {});
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
export const aff = (a, b) => peekRelation(a.rel ?? {}, b.name ?? b).affection;
export const namen = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}` : xs[0] ?? '');
// Wer gerade Zeit hat (nicht schlafend, nicht bei der Arbeit, nicht im Nachbardorf, nicht krank im Bett)
export const frei = (n) => erwachsen(n) && !n.reise && n.action !== 'sleep' && n.action !== 'work' && !n.gesund?.krank && (n.needs?.energy ?? 100) >= 25;
// Wer sich gerade überhaupt treffen kann (auch bei der Arbeit nicht erreichbar zählt nicht)
export const da = (n) => erwachsen(n) && !n.reise && n.action !== 'sleep';

// Zusammenhalt im Dorf (0..1): wie viele Erwachsene-Paare einander mögen oder meiden, dazu das Verhältnis der Generationen. Reine Rechnung, ohne Zufall.
export function zusammenhalt(state) {
  const e = state.npcs.filter((n) => erwachsen(n) && !n.reise); if (e.length < 2) return 0;
  let s = 0, k = 0;
  for (const a of e) for (const b of e) if (a !== b) { s += clamp(aff(a, b), -50, 50) / 50; k++; }
  return clamp(0.5 + s / (2 * k) + 0.1 * clamp((state.zus?.gen?.v ?? 0) / 50, -1, 1), 0, 1);
}
