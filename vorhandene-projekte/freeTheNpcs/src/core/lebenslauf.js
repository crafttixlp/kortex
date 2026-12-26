// Lebensläufe, Einstieg: Was einmal pro Nacht im Dorf mit Alter, Liebe, Familie, Abschied und Zuzug geschieht (siehe leben.js und die Module dort).
// Reihenfolge: älter werden, Liebe, Paare, Kinder, Wille und Tod, Zuzug. Alles Zufällige läuft über den zweiten Strom.
import { withX } from './util.js';
import { altern } from './leben.js';
import { liebeDaily } from './liebe.js';
import { paarDaily } from './paar.js';
import { kindDaily } from './kind.js';
import { abschiedDaily } from './abschied.js';
import { zuzugDaily } from './zuzug.js';
import { lebenslaufAn, todAn } from './leben-basis.js';

export const lebenDaily = (state) => withX(state, () => {
  const stopp = lebenslaufAn(state) && !todAn(state); // Lebenslauf 12c, Unterschalter tod 'aus': niemand altert, niemand stirbt
  const aged = stopp ? [] : altern(state);
  liebeDaily(state); paarDaily(state); kindDaily(state, aged); if (!stopp) abschiedDaily(state); zuzugDaily(state);
});
export { initLeben } from './leben.js';
