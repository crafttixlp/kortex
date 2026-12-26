// Dinge, Sehen und Hören, Körpergefühl: gemeinsame Kleinigkeiten (Schalter, Hash-Zufall ohne Strom, Tagesgrenzen).
// Schalter state.settings.dinge und state.settings.koerper: 'an' (Standard) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück.
// Zufall: nie aus dem Haupt-Zufallsstrom. Wo etwas "zufällig" wirken soll, entscheidet ein fester Hash aus Zeit, Name und Schlüssel
// (gleiche Lage, gleiche Wahl). So ziehen diese Teile keine Zufallszahl und verschieben keinen Strom.
import { ortIndex } from './gehirn/erleben.js';

export const DAY = 1440, TAKT = 5; // Spielminuten zwischen zwei Rechenrunden dieser Teile
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const R2 = (v) => Math.round(v * 100) / 100 + 0;
export const fnv = (s) => { let h = 0x811c9dc5; for (const c of `${s}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return h >>> 0; };
// fester Pseudozufall 0..1 aus beliebigen Schlüsselteilen
export const zufall01 = (...teile) => { let h = fnv(teile.join('|')); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; // mit Durchmischung am Ende (fnv allein streut bei ähnlichen Schlüsseln zu wenig)

export const dingeAn = (state) => state.settings?.dinge === 'an';
export const koerperAn = (state) => state.settings?.koerper === 'an';
export const sinneAn = (state) => dingeAn(state) || koerperAn(state); // Sehen und Hören laufen, sobald einer der beiden Teile an ist
export const lebt = (n) => !n.tot && !n.dead;

// Einstellungen anlegen (ohne Zufall), ganz am Ende von createState und beim Laden alter Stände
export function initSchalter(state) {
  state.settings ??= {};
  state.settings.dinge ??= 'an'; state.settings.koerper ??= 'an';
}
// Zähler für Berichte und Tests (nur wenn etwas an ist)
export const zaehle = (state, key, n = 1) => { const z = (state.weltZaehler ??= {}); z[key] = (z[key] || 0) + n; return z[key]; };
// Höchstens max Ereignisse je Bewohner, Art und Tag (schont das Ereignisprotokoll)
export function tagesDeckel(state, n, art, max = 1) {
  const tag = Math.floor(state.t / DAY), z = (state.weltTag = state.weltTag?.tag === tag ? state.weltTag : { tag, z: {} });
  const k = `${n.name}|${art}`; if ((z.z[k] ?? 0) >= max) return false;
  z.z[k] = (z.z[k] ?? 0) + 1; return true;
}
// Wesen: wie ängstlich, wie ruhebedürftig. Aus dem Wesenstext, sonst fester Wert aus dem Namen (auch für Zugezogene).
export function aengstlichkeit(n) {
  const t = `${n.trait ?? ''}`;
  if (/ängstlich|schüchtern|vorsichtig|zart/i.test(t)) return 0.9;
  if (/grantig|Einzelgänger|mutig|ruppig/i.test(t)) return 0.25;
  if (/neugierig|verspielt/i.test(t)) return 0.45;
  if (/gesellig|redet gern/i.test(t)) return 0.6;
  if (/fleißig|Frühaufsteher/i.test(t)) return 0.4;
  return R2(0.3 + 0.5 * zufall01('angst', n.name));
}
// Wer Ruhe braucht (0 = sucht Gesellschaft, 1 = zieht sich bei Lärm und Gedränge zurück)
export const ruheBedarf = (n) => clamp(1.25 - (n.w?.social ?? 1), 0, 1);
// Drinnen: im eigenen Haus, in der Bäckerei, im Büro oder schlafend (Dach und Wände, geschützt vor Wetter und Wind)
export function drinnen(n) {
  if (n.action === 'sleep' && n.arrived) return true;
  const o = ortIndex(n); return o === 0 || o === 3 || o === 4;
}
