// Wortprägung für Entdeckungen: aus den Wortstämmen der vorherrschenden Merkmale entsteht ein neues Wort (per Hash, ohne Zufall),
// mit Geschlecht, Mehrzahl und Genitiv. Kein Wort doppelt (weder im Lexikon noch unter eigenen Wörtern oder Entdeckungen).
import { NOMEN } from '../sprache/lexikon.js';
import { h32 } from '../sprache/zufall.js';

const SILBE = ['el', 'ri', 'mo', 'la', 'ku', 'be', 'ti', 'no', 'wa', 'su'];
const ENDUNG = [{ e: 'ling', g: 'm', pl: 'linge', gen: 'lings' }, { e: 'el', g: 'm', pl: 'el', gen: 'els' }, { e: 'ung', g: 'f', pl: 'ungen', gen: 'ung' }, { e: 'chen', g: 'n', pl: 'chen', gen: 'chens' }, { e: 'ei', g: 'f', pl: 'eien', gen: 'ei' }, { e: 'nis', g: 'n', pl: 'nisse', gen: 'nisses' }];
const gross = (s) => s[0].toUpperCase() + s.slice(1);
const vergeben = (state, wort) => !!NOMEN[wort] || Object.values(state.sprache?.neuwoerter ?? {}).some((x) => x.wort === wort) || Object.values(state.entdeckungen ?? {}).some((x) => x.wort === wort);

export function prägeWort(state, stämme, salz) {
  const s = stämme.filter(Boolean).map((x) => String(x).replace(/[^A-Za-zÄÖÜäöüß]/g, '')).filter(Boolean); if (!s.length) return null;
  for (let k = 0; k < 8; k++) {
    const h = h32(s.join('+'), salz, k), E = ENDUNG[h % ENDUNG.length];
    let stamm = gross(s[0]) + (s[1] && k < 4 ? s[1].toLowerCase() : SILBE[(h >>> 4) % SILBE.length]);
    if (k >= 2) stamm += SILBE[(h >>> 8) % SILBE.length];
    if (/(ling|el|ung|chen|ei|nis)$/.test(stamm)) stamm += SILBE[(h >>> 12) % SILBE.length];
    if (/[aeiouäöü]$/.test(stamm) && /^[aeiou]/.test(E.e)) stamm += 'r';
    const wort = stamm + E.e;
    if (vergeben(state, wort)) continue;
    return { wort, g: E.g, mehr: stamm + E.pl, gen: stamm + E.gen };
  }
  return null;
}
// Ein Sprachmodell (oder der Spieler) darf einem Konzept einen schöneren Namen geben: nur Wortlaut, geprüft
export function benenneUm(state, kon, name, g = null) {
  const w = String(name ?? '').trim();
  if (!/^[A-ZÄÖÜ][a-zäöüß]{2,23}$/.test(w) || vergeben(state, w)) return false;
  kon.alt = kon.alt ?? kon.wort; kon.wort = w; kon.mehr = w; kon.gen = w; if (['m', 'f', 'n'].includes(g)) kon.g = g;
  return true;
}
