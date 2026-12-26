// Natur im Dorf (state.natur): Garten, Obst, Pilze, Fisch im Teich und Holz wachsen je nach Jahreszeit, gedeckelt, als wenige Zahlen.
// Das Wachsen gehört der Natur (keine Bewohner-Absicht nötig); Ernten, Sammeln, Angeln und Holzhacken kommen aus dem Antrieb der Bewohner (natur-ernte.js).
import { jahrAn, jahrZustand, zeitInfo, jr, clamp, R2 } from './jahr-basis.js';
import { istHitze } from './jahr-zeit.js';

export const QUELLEN = ['garten', 'obst', 'pilze', 'fisch', 'holz'];
export const CAP = { garten: 10, obst: 8, pilze: 6, fisch: 10, holz: 14 };
const START = { garten: 5, obst: 2, pilze: 1, fisch: 6, holz: 8 };
// Zuwachs je Tag nach Jahreszeit (Frühling, Sommer, Herbst, Winter); im Winter verdirbt, was draußen steht
const WACHS = [
  { garten: 1.5, obst: 0.3, pilze: 0.8, fisch: 1.0, holz: 1.0 },
  { garten: 2.5, obst: 1.5, pilze: 0.3, fisch: 1.5, holz: 0.8 },
  { garten: 1.0, obst: 2.5, pilze: 2.0, fisch: 1.0, holz: 1.0 },
  { garten: -0.8, obst: -0.5, pilze: -0.5, fisch: 0.5, holz: 0.6 },
];
export const WORT = { garten: 'Gemüse im Garten', obst: 'Obst', pilze: 'Pilze', fisch: 'Fisch im Teich', holz: 'Holz' };
export const initNatur = (state) => { if (jahrAn(state)) state.natur ??= { ...START }; };
export const naturDa = (state) => jahrAn(state) && !!state.natur;
export const nahrung = (N) => N.garten + N.obst + N.pilze + N.fisch;
export const knapp = (state) => nahrung(state.natur) < 5; // so wenig wächst: der Winter wird teuer

// Einmal pro Nacht (aus jahrDaily): wachsen und verderben. Ein Steg am Teich bringt etwas mehr Fisch.
export function naturDaily(state) {
  if (!jahrZustand(state)) return;
  initNatur(state); const N = state.natur, f = WACHS[zeitInfo(state).z], hitze = istHitze(state);
  const steg = (state.dinge ?? []).some((d) => d.bau && d.art === 'steg') ? 0.3 : 0;
  for (const k of QUELLEN) N[k] = R2(clamp(N[k] + (f[k] > 0 ? f[k] * (0.8 + 0.4 * jr(state)) * (hitze && k === 'garten' ? 0.6 : 1) + (k === 'fisch' ? steg : 0) : f[k]), 0, CAP[k]));
}
export const naturText = (state) => (naturDa(state) ? QUELLEN.map((k) => `${WORT[k]} ${Math.round(state.natur[k])}`).join(', ') : '');
