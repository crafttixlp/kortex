// Wirkung des Rauschs: Stimmung hoch, Hemmung runter, Ungeschick, schlechtere Arbeit, Kater am nächsten Morgen und die Zeit im Entzug.
// Rein; Zufall nur über den zweiten Strom (der Aufrufer läuft in withX).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { dayOf } from './world.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { MITTEL, IDS, DAY, clamp, gesamt, rstat, rr, verlangen } from './rausch-daten.js';
import { enthemmt, plaudert, laerm } from './rausch-folgen.js';

// Wie gut jemand arbeitet: berauscht, verkatert oder im Entzug deutlich schlechter (Faktor auf den Lohn, step.js)
export const rauschLeistung = (n) => (n.rausch ? clamp(1 - 0.45 * gesamt(n) - 0.25 * (n.rausch.kater?.s ?? 0) - 0.3 * (n.rausch.entzug?.jetzt ?? 0), 0.35, 1) : 1);

// Stündlich für jeden Erwachsenen (auch im Schlaf klingt der Pegel ab)
export function wirkung(state, n, r, h) {
  for (const m of IDS) if (r.pegel[m] > 0) r.pegel[m] = Math.max(0, r.pegel[m] - MITTEL[m].abbau);
  const g = gesamt(n), e = r.entzug, wach = n.action !== 'sleep';
  if (r.kater && state.t >= r.kater.bis) r.kater = null;
  if (r.kater && !r.kater.da && h >= 7) katerTag(state, n, r);
  if (g > 0.05) {
    r.tagMax = Math.max(r.tagMax, g);
    feel(n, 2 + 5 * g, null, state.t); n.needs.social = clamp(n.needs.social + 2 * g, 0, 100); n.needs.energy = clamp(n.needs.energy - 1.5 * g, 0, 100);
    if (g > 0.6 && n.gesund && rnd(state, 0, 1) < 0.05) { n.gesund.wert = clamp(n.gesund.wert - 1, 5, 100); rstat(state, 'ungeschickt'); } // ein Stolpern, ein Sturz
    if (wach && g >= 0.25) { enthemmt(state, n, g); plaudert(state, n, g); }
    if (wach && (h >= 22 || h < 5)) laerm(state, n, g);
  }
  if (e) { // Entzug: gereizt, schlecht geschlafen, niedergeschlagen; die Schwere klingt über die Tage ab
    e.jetzt = e.schwere * clamp(1 - (state.t - e.seit) / (e.tage * DAY), 0.15, 1);
    feel(n, -5 * e.jetzt, null, state.t); n.needs.fun = clamp(n.needs.fun - 1.5 * e.jetzt, 0, 100);
    if (!wach) n.needs.energy = clamp(n.needs.energy - 5 * e.jetzt, 0, 100); // schläft schlecht
    else stir(n, 'aerger', 3 * e.jetzt, { why: 'ist im Entzug gereizt', t: state.t });
    if (wach && e.jetzt > 0.3) enthemmt(state, n, 0.5 * e.jetzt, true);
  }
  if (dayOf(state.t) < 5 && h >= 8 && h < 17 && n.action !== 'work' && n.beruf?.art && (g > 0.3 || r.kater || (e?.jetzt ?? 0) > 0.2 || verlangen(n) > 0.6)) r.fehlStunden++; // versäumte Arbeitszeit
}

// Nachts (night.js): wer am Tag stark getrunken hat, wacht verkatert auf
export function rauschNacht(state, n) {
  const r = rr(n);
  if (r.tagMax >= 0.55) {
    const stoff = IDS.reduce((b, m) => ((r.heute[m] ?? 0) * MITTEL[m].staerke > (r.heute[b] ?? 0) * MITTEL[b].staerke ? m : b), IDS[0]);
    r.kater = { s: clamp((r.tagMax - 0.4) * 1.4, 0.15, 1), bis: state.t + 11 * 60, da: false, stoff };
  }
  r.tagMax = 0;
}
function katerTag(state, n, r) {
  const k = r.kater, M = MITTEL[k.stoff]; k.da = true;
  n.needs.energy = clamp(n.needs.energy - 22 * k.s, 0, 100); n.needs.fun = clamp(n.needs.fun - 14 * k.s, 0, 100);
  if (n.gesund) n.gesund.wert = clamp(n.gesund.wert - 3 * k.s, 5, 100);
  feel(n, -10 * k.s, 'hat einen Kater', state.t); rstat(state, 'kater');
  if (k.s < 0.35 || state.t - (r.ereignisAt.kater ?? -Infinity) < 3 * DAY) return;
  r.ereignisAt.kater = state.t;
  const id = emit(state, { type: 'kater', actor: n.name, cause: r.lastEv ?? n.lastActionEvent, reason: `hat gestern ${M.name} reichlich genommen und leidet am Morgen darunter`, text: `${n.name} hat einen Kater` });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'rausch', feeling: -15, importance: 3, event: id, text: `Ich hatte einen schlimmen Kater von ${M.name}.` });
}
