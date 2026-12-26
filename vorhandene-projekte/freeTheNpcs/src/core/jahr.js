// Jahreslauf: der gemeinsame Einstieg für sim.js, step.js, actions.js, tagesform.js, koerper-basis.js und save.js.
// Jahreszeiten (jahr-zeit.js), Natur und Vorräte (natur-*.js), Feiertage (jahr-feiertag.js), Bauen (bau-werk-*.js).
// Bei settings.jahr 'aus' kehrt jeder Einstieg sofort zurück. Zufall nur aus dem eigenen Strom (jr) oder aus festem Hash, nie aus dem Haupt-Strom.
import { emit, URHEBER_NATUR } from './events.js';
import { jahrAn, jahrZustand, zeitInfo, jstat, ZEITEN } from './jahr-basis.js';
import { istSchnee } from './jahr-zeit.js';
import { naturDaily, naturText, initNatur } from './natur-basis.js';
import { ernteRunde, bittenRunde, vorratDaily, describeVorrat } from './natur-ernte.js';
import { feuerTick } from './natur-feuer.js';
import { feiertagDaily, schlageVor, ANLASS, feiertagLinien } from './jahr-feiertag.js';
import { bauDaily, baustelleLinie } from './bau-werk-plan.js';
import { mangelTick } from './bau-eigen.js';

export { initJahr, jahrAn } from './jahr-basis.js';
const WECHSEL = ['Der Frühling beginnt: es wird grün und die Tage werden länger.', 'Der Sommer beginnt: lange, warme Tage.', 'Der Herbst beginnt: es wird früher dunkel, die Ernte reift.', 'Der Winter beginnt: kurze, kalte Tage, draußen wächst kaum etwas.'];
const WECHSEL_GRUND = ['die Tage werden länger und wärmer', 'die Sonne steht am höchsten', 'die Tage werden kürzer und kühler', 'die Sonne steht am tiefsten'];

// Einmal pro Nacht, vor dem Wetter (sim.js): Jahreszeit, Natur, Vorräte, Feiertage, Bauen
export function jahrDaily(state) {
  const J = jahrZustand(state); if (!J) return;
  const Z = zeitInfo(state);
  if (J.z !== Z.z) {
    const erst = J.z < 0; J.z = Z.z;
    if (!erst) { J.zEv = emit(state, { type: 'jahreszeit', actor: URHEBER_NATUR, reason: WECHSEL_GRUND[Z.z], text: WECHSEL[Z.z] }); jstat(state, `zeit${Z.z}`); }
  }
  naturDaily(state); vorratDaily(state); feiertagDaily(state); bauDaily(state);
}
// Jede Spielminute (sim.js): alle 5 Minuten die Feuer, jede volle Stunde ernten und bitten, erster Schnee
export function jahrStep(state) {
  const J = jahrZustand(state); if (!J) return;
  initNatur(state);
  const slot = Math.floor(state.t / 5);
  if (J.s5 !== slot) { J.s5 = slot; feuerTick(state); }
  const h = Math.floor(state.t / 60);
  if (J.h === h) return;
  J.h = h;
  mangelTick(state);
  const Z = zeitInfo(state);
  if (istSchnee(state) && J.sn !== Z.jahr) {
    J.sn = Z.jahr; J.snEv = emit(state, { type: 'erster-schnee', actor: URHEBER_NATUR, reason: 'es ist kalt genug, dass der Regen als Schnee fällt', text: 'Der erste Schnee des Winters fällt in Kleinfeld' });
    schlageVor(state, { key: 'schnee', ...ANLASS.schnee }, J.snEv);
  }
  ernteRunde(state); bittenRunde(state);
}
// Anzeige für den Inspektor
export const describeJahr = (state, n) => [...describeVorrat(state, n)];
export function dorfJahrLinien(state) {
  if (!jahrAn(state)) return [];
  const Z = zeitInfo(state), out = [`${Z.name}, Tag ${Z.im + 1} im Jahr ${Z.jahr}`];
  if (state.natur) out.push(`Natur: ${naturText(state)}`);
  const f = feiertagLinien(state); if (f.length) out.push(...f.map((x) => `Feiertag: ${x}`));
  const b = baustelleLinie(state); if (b) out.push(`Baustelle: ${b}`);
  for (const d of (state.dinge ?? []).filter((x) => x.bau && !x.zustand)) out.push(`Gebaut: ${d.name} (${d.erbauer.join(', ')}, Jahr ${d.baujahr})`);
  return out;
}
export const jahreszeitName = (state) => (jahrAn(state) ? ZEITEN[zeitInfo(state).z] : null);
