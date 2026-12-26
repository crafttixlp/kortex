// Umformen vorhandener Texte des Zustands: Gründe in der dritten Person werden zu Sätzen in der ersten,
// Ziele werden zu du-Formen, Ja-Nein-Fragen zu ob-Sätzen, Zeitangaben wandern hinter das Verb.

import { zielInf } from './fakt.js';
const PRON = /^(mich|mir|dich|dir|sich|uns|euch)$/;
// "wurde von Otto abgewiesen" → "Otto hat mich abgewiesen"; "hat ein Ziel erreicht" → "ich habe ein Ziel erreicht".
// spieler: wie der Spieler genannt wird (du, wenn der Spieler zuhört). Gibt null, wenn kein Muster passt.
export function ichSatz(why, { spielerHoert = false } = {}) {
  if (!why) return null;
  let w = why.replace(/\s*\([^)]*\)/g, '').trim();
  const du = spielerHoert;
  if (!du && /\b(du|dich|dir|dein\w*)\b/.test(w)) return null; // über den Spieler nur, wenn er zuhört
  let m;
  if ((m = w.match(/^wurde von (\S+) (\S+)$/))) return m[1] === 'dir' ? `du hast mich ${m[2]}` : `${m[1]} hat mich ${m[2]}`;
  if ((m = w.match(/^wurde von (\S+) (.+)$/))) return null;
  const tab = [[/^hat sich /, 'ich habe mich '], [/^hat /, 'ich habe '], [/^ist /, 'ich bin '], [/^hatte /, 'ich hatte '], [/^wurde /, 'ich wurde '], [/^musste /, 'ich musste '],
    [/^konnte /, 'ich konnte '], [/^sah, /, 'ich habe gesehen, '], [/^bereut, sich /, 'ich bereue, mich '], [/^wünscht sich /, 'ich wünsche mir '], [/^wartet auf /, 'ich warte auf '],
    [/^denkt bei /, 'ich denke bei '], [/^sieht, /, 'ich sehe, '], [/^will /, 'ich will '], [/^mag /, 'ich mag ']];
  for (const [re, rep] of tab) if (re.test(w)) { w = w.replace(re, rep); return w.replace(/\bsich\b/, 'mich'); }
  return null;
}
// Fügt eine Partikel hinter Subjekt und Verb ein (und hinter ein folgendes Pronomen): "ich habe mich nämlich ..."
export function mitPartikel(satz, partikel) {
  const w = satz.split(' ');
  if (w.length < 3) return satz;
  const i = PRON.test(w[2]) ? 3 : 2;
  return [...w.slice(0, i), partikel, ...w.slice(i)].join(' ');
}
// Ziel in der Grundform ("sich mit Otto versöhnen") für ich / du
export const zielIch = (text) => zielInf(text).replace(/^sich /, 'mich ');
export const zielDu = (text) => zielInf(text).replace(/^sich /, 'dich ');
// "Soll der Park vergrößert werden?" → "ob der Park vergrößert werden soll"
export function obSatz(frage) {
  const m = String(frage).replace(/\?$/, '').match(/^(\S+) (.+)$/);
  return m ? `ob ${m[2]} ${m[1].toLowerCase()}` : null;
}
// Zeitangabe hinter das finite Verb eines Satzes in erster Person: "Ich habe Otto gepflegt." → "Ich habe gestern Otto gepflegt."
export function mitZeit(text, wann) {
  const m = text.match(/^(Ich|Wir) (habe|haben|bin|sind|war|wurde|hatte) (.+)$/);
  if (!m) return null;
  const rest = m[3].split(' '), i = PRON.test(rest[0]) ? 1 : 0;
  return `${m[1]} ${m[2]} ${[...rest.slice(0, i), wann, ...rest.slice(i)].join(' ')}`;
}
// Ein Satz des Sprechers in erster Person wird zum dass-Satz in zweiter Person (für "Du hast doch gesagt, dass …")
export function dassDu(satz) {
  const s = satz.replace(/[.!?]+$/, '');
  const m = s.match(/^Ich (bin|habe|will|muss|kann|mag|war|hatte) (.+)$/);
  if (!m) return null;
  const v = { bin: 'bist', habe: 'hast', will: 'willst', muss: 'musst', kann: 'kannst', mag: 'magst', war: 'warst', hatte: 'hattest' }[m[1]];
  const rest = m[2].replace(/\b(ja|doch|halt|eben|nämlich|wirklich|schon) /g, '').replace(/\bmich\b/g, 'dich').replace(/\bmir\b/g, 'dir').replace(/\bmein/g, 'dein');
  if (/[,:;„“]/.test(rest)) return null;
  // Verbletzt: Partizip oder Infinitiv steht schon am Ende, das finite Verb kommt dahinter
  return `dass du ${rest} ${v}`;
}
