// Persönlichkeit wächst aus Erfahrung: alle zehn Tage verschieben sich die Grundgewichte (n.w) ein wenig in Richtung dessen,
// was das Gehirn gelernt hat (g.mq: wie viel besser eine Handlung im Mittel war, als der Instinkt sie einschätzt), und zwar
// gemessen am Dorf: wer etwas mehr als die anderen genießt, wird darin stärker. So werden Bewohner verschiedener, ohne dass das
// ganze Dorf in eine Richtung kippt. Begrenzt auf ±0,12 um die Anlage, mit Ursache; ein spürbarer Wandel wird ein Ereignis und
// steht in der Lebensgeschichte (ein Eintrag, der alle Wandlungen zusammenfasst).
import { emit } from '../events.js';
import { AKT, AKT_NOM } from './erleben.js';
import { mittelJe } from './begriffe.js';

const DAY = 1440, SCHRITT = 0.012, GRENZE = 0.12, MERKLICH = 0.06;
const WORT = { social: ['geselliger', 'zurückhaltender'], work: ['fleißiger', 'gelassener bei der Arbeit'], relax: ['ruhiger', 'rastloser'], eat: ['genussfreudiger', 'genügsamer'], sleep: ['verschlafener', 'wacher'] };
const R3 = (v) => Math.round(v * 1000) / 1000 + 0;
const und = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} und ${l.at(-1)}` : l[0]);

// Mittel des Gelernten im Dorf je Handlung (alle Gehirne mit genug Erfahrung)
function dorfMittel(state) {
  const gs = state.npcs.map((o) => o.gehirn).filter((g) => g?.mq && g.n >= 300);
  return AKT.map((_, a) => (gs.length ? gs.reduce((s, g) => s + (mittelJe(g, 'mq')[a] ?? 0), 0) / gs.length : 0));
}
export function wesenNacht(state, n, g) {
  if (!n.w || g.n < 300 || Math.floor(state.t / DAY) % 10 !== 0) return;
  g.w0 ??= { ...n.w };
  const mittel = dorfMittel(state); let neu = false;
  for (const k of Object.keys(WORT)) {
    if (n.w[k] == null) continue;
    const a = AKT.indexOf(k), m = (mittelJe(g, 'mq')[a] ?? 0) - mittel[a];
    if (Math.abs(m) < 0.02) continue;
    const vor = n.w[k], w0 = g.w0[k] ?? vor;
    n.w[k] = R3(Math.min(w0 + GRENZE, Math.max(w0 - GRENZE, vor + Math.sign(m) * SCHRITT)));
    const weg = n.w[k] - w0, alt = g.wesen?.[k] ?? 0, schon = (g.wesenSchon ??= []).includes(`${k}${Math.sign(weg)}`);
    if (Math.abs(weg) >= MERKLICH && Math.sign(weg) !== Math.sign(alt) && !schon) {
      g.wesenSchon.push(`${k}${Math.sign(weg)}`); // jeder Wandel wird nur einmal ein Ereignis
      (g.wesen ??= {})[k] = Math.sign(weg); neu = true;
      const wort = WORT[k][weg > 0 ? 0 : 1];
      g.wesenEv = emit(state, { type: 'wesen-wandel', actor: n.name, cause: g.letzteEinsicht ?? n.lastActionEvent ?? null,
        reason: `hat über Wochen erlebt, dass ${AKT_NOM[k]} ${m > 0 ? 'mehr' : 'weniger'} guttut als den anderen im Dorf (gelernt ${m > 0 ? '+' : ''}${m.toFixed(2)} gegenüber dem Dorf; Gewicht ${w0.toFixed(2)} → ${n.w[k].toFixed(2)})`,
        text: `${n.name} ist mit der Zeit ${wort} geworden` });
    } else if (Math.abs(weg) >= MERKLICH && Math.sign(weg) !== Math.sign(alt)) { (g.wesen ??= {})[k] = Math.sign(weg); neu = true; }
    else if (Math.abs(weg) < MERKLICH / 2 && alt) { delete g.wesen[k]; neu = true; } // zurück zur Anlage
  }
  if (!neu) return;
  const woerter = Object.entries(g.wesen ?? {}).map(([k, s]) => WORT[k][s > 0 ? 0 : 1]);
  g.meil = g.meil.filter((x) => x.k !== 'wesen');
  if (woerter.length) g.meil.push({ t: state.t, k: 'wesen', text: `Mit der Zeit ${und(woerter)} geworden.`, ev: g.wesenEv });
}
