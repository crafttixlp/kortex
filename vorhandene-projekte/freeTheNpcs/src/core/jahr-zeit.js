// Jahreszeiten: färben das vorhandene Wetter (Wahrscheinlichkeiten), die Tageslänge (Licht), die Kälte und die Stimmung leicht.
// Schnee und Hitze sind keine eigenen Wetterarten, sondern Lesarten des vorhandenen Wetters (Regen im Winter, Sonne im Sommer).
// Alles reine Rechnung aus der Zeit; bei 'aus' kehrt jede Funktion sofort mit dem neutralen Wert zurück. Kein Zufall, nur fester Hash.
import { jahrAn, zeitInfo, zufall01, ZEITEN, tageBis } from './jahr-basis.js';

// Übergangsgewichte des Wetters je Jahreszeit (Frühling, Sommer, Herbst, Winter), mit den vorhandenen Übergängen multipliziert
const WETTER_F = [
  { sonnig: 1, bewoelkt: 1, regen: 1.3, sturm: 1, nebel: 1.1 },
  { sonnig: 1.5, bewoelkt: 0.9, regen: 0.7, sturm: 0.8, nebel: 0.4 },
  { sonnig: 0.8, bewoelkt: 1.1, regen: 1.1, sturm: 1.4, nebel: 1.6 },
  { sonnig: 0.6, bewoelkt: 1.1, regen: 1.5, sturm: 1.1, nebel: 1.3 },
];
export function jahrWetter(state, row) {
  if (!jahrAn(state)) return;
  const f = WETTER_F[zeitInfo(state).z];
  for (const k in f) if (k in row) row[k] *= f[k];
}
// Regen im Winter fällt als Schnee; Sonne im Hochsommer ist an manchen Tagen Hitze
export const istSchnee = (state) => jahrAn(state) && zeitInfo(state).z === 3 && state.wetter?.art === 'regen';
export const istHitze = (state) => jahrAn(state) && zeitInfo(state).z === 1 && state.wetter?.art === 'sonnig' && zufall01('hitze', zeitInfo(state).tag) < 0.6;
export function wetterBild(state, wort) { return istSchnee(state) ? 'Schnee' : istHitze(state) ? 'Hitze' : wort; }

// Kälte: im Winter kälter, im Sommer wärmer (kommt zur Kälte aus dem Wetter dazu)
export function kaelteZuschlag(state) {
  if (!jahrAn(state)) return 0;
  return [0.02, -0.08, 0.05, 0.12][zeitInfo(state).z] + (istSchnee(state) ? 0.05 : 0) - (istHitze(state) ? 0.05 : 0);
}
// Tageslänge: [Sonnenaufgang, Sonnenuntergang] in Stunden; ohne Jahreslauf wie immer 6 und 21
const LICHT = [[6, 20.5], [5, 22], [6.5, 19.5], [8, 16.5]];
export function lichtGrenzen(state) { return jahrAn(state) ? LICHT[zeitInfo(state).z] : [6, 21]; }

// Lieblingsjahreszeit: aus dem Wesen, mit etwas persönlichem Geschmack; Erlebtes (ein gelungenes Fest) kann sie verschieben (n.jz)
export function lieblingszeit(n) {
  if (n.jz != null) return n.jz;
  const t = `${n.trait ?? ''}`;
  if (zufall01('jz', n.name) < 0.3) return Math.floor(zufall01('jz2', n.name) * 4) % 4;
  return /gesellig|redet gern/i.test(t) ? 1 : /grantig|Einzelgänger/i.test(t) ? 3 : /neugierig|verspielt/i.test(t) ? 0 : /fleißig|Frühaufsteher/i.test(t) ? 2 : Math.floor(zufall01('jz3', n.name) * 4) % 4;
}
// Stimmung am Morgen: die Lieblingsjahreszeit hebt, der dunkle Winter drückt etwas; [Wert, Grund] oder null
export function jahrForm(state, n) {
  if (!jahrAn(state)) return null;
  const z = zeitInfo(state).z, lieb = lieblingszeit(n) === z, v = [0.03, 0.05, 0, -0.06][z] + (lieb ? 0.16 : 0);
  return [v, lieb ? `Lieblingsjahreszeit (${ZEITEN[z]})` : null];
}
// Worauf sich jemand freut: die Lieblingsjahreszeit beginnt in höchstens drei Tagen
const FREUDE = ['die ersten Blumen', 'die langen Abende', 'die Ernte', 'den ersten Schnee'];
export function vorfreude(state, n) {
  if (!jahrAn(state)) return null;
  const l = lieblingszeit(n), d = tageBis(state, l);
  return d >= 1 && d <= 3 ? { zeit: ZEITEN[l], z: l, was: FREUDE[l], tage: d } : null;
}
export const jahrWort = (state) => (jahrAn(state) ? zeitInfo(state).name : null);
