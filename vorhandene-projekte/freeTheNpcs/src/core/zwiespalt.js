// Innere Widersprüche: Liegen die beiden besten Handlungen in decide dicht beieinander und ziehen an verschiedenen Werten
// (Pflicht, Vergnügen, Gesellschaft, eigenes Bedürfnis, Fürsorge), zögert der Bewohner kurz, nennt beide Seiten und entscheidet sich.
// Die verworfene Seite merkt sich n.zwiespalt. Später folgt Reue (Gefühl, vielleicht eine Lehre, kleiner Zug in den Nutzenwerten)
// oder Schönreden (die Haltung zum Gewählten steigt, die Erinnerung färbt sich). Schwache Widersprüche zählen nur in state.zwiespaltStats.
// Zufall nur über withX.
import { rnd } from './rng.js';
import { emit } from './events.js';
import { withX, say } from './util.js';
import { stir } from './inner.js';
import { nudge } from './influence.js';
import { teach } from './lessons.js';
import { isKind } from './leben.js';
import { fassungOf, SKIP } from './erinnern.js';
import { SAETZE } from './selbstbild.js';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const MIN_WERT = 0.3, GAP = 0.0785, MITTEL = 0.4, STARK = 0.93, PAUSE = 360, PRUEF = 360, REUE_EREIGNIS = 0.7, DRINGEND = 25;
const WERT = { work: 'pflicht', relax: 'vergnuegen', hobby: 'vergnuegen', social: 'gesellschaft', eat: 'eigenes', sleep: 'eigenes', pflege: 'fuersorge' };
export const RUF = { work: 'die Arbeit ruft', relax: 'die Ruhe lockt', hobby: 'das Hobby lockt', social: 'die Gesellschaft zieht', eat: 'der Hunger drängt', sleep: 'die Müdigkeit drängt', pflege: 'die Sorge um die kranke Person mahnt' };
export const NOM = { work: 'die Arbeit', relax: 'die Ruhe', hobby: 'das Hobby', social: 'die Gesellschaft', eat: 'das Essen', sleep: 'der Schlaf', pflege: 'die Pflege' };
export const ACC = { ...NOM, sleep: 'den Schlaf' };
const BEDARF = { eat: 'hunger', sleep: 'energy', social: 'social', relax: 'fun', hobby: 'fun' };
const HALTUNG = { work: ['arbeit', 1], social: ['geselligkeit', 1], relax: ['arbeit', -1], hobby: ['arbeit', -1] };
const LEHRE = { eat: { kind: 'vorsorge-essen', key: 'eat' }, sleep: { kind: 'vorsorge-schlaf', key: 'sleep' }, work: { kind: 'vorsorge-geld', key: 'work' } };
const stats = (state) => (state.zwiespaltStats ??= { schwach: 0, mittel: 0, stark: 0, reue: 0, schoen: 0, rat: 0 });
export const initZwiespalt = (state) => { stats(state); };

// Wie gut es der Seite a gerade geht, 0..100 (für den Rückblick)
const stand = (n, a) => (a === 'work' ? clamp(n.money / 60 * 100, 0, 100) : BEDARF[a] ? n.needs[BEDARF[a]] : 50);

// Die beiden besten Handlungen: ein Widerspruch, wenn sie dicht beieinander liegen und an verschiedenen Werten ziehen
export function konflikt(n, best) {
  const s = n.scores ?? {}, ks = Object.keys(s).filter((k) => WERT[k] && s[k] >= MIN_WERT && WERT[k] !== WERT[best]).sort((a, b) => s[b] - s[a]);
  if (!WERT[best] || !ks.length || s[best] < MIN_WERT || (n.needs && (n.needs.hunger < DRINGEND || n.needs.energy < DRINGEND))) return null; // wer hungert oder erschöpft ist, zögert nicht
  const b = ks[0], gap = s[best] - s[b];
  if (gap > GAP || gap < -GAP) return null;
  return { a: best, b, staerke: clamp(1 - Math.abs(gap) / GAP, 0, 1) * 0.6 + clamp((s[b] - MIN_WERT) / 0.4, 0, 1) * 0.4 };
}

// Aus decide aufgerufen, sobald die Handlung wechselt: true = der Bewohner zögert noch (nichts ändern)
export function zwiespalt(state, n, best) {
  if (isKind(n)) return false;
  const z = n.zoegern;
  if (z && state.t - z.bis > 60) n.zoegern = null; // veraltet
  else if (z) {
    if (state.t < z.bis) return true;
    n.zoegern = null;
    const c = konflikt(n, best);
    if (c && c.staerke >= MITTEL) entschieden(state, n, c);
    return false;
  }
  const c = konflikt(n, best);
  if (!c) return false;
  if (c.staerke < MITTEL) { stats(state).schwach++; return false; }
  if (state.t - (n.zwiespaltAt ?? -Infinity) < PAUSE) return false;
  const text = `Einerseits ${RUF[c.a]}, andererseits ${RUF[c.b]}.`;
  n.zoegern = { bis: state.t + 4 + Math.round(6 * c.staerke) }; n.thought = text; say(n, text);
  return true;
}

function entschieden(state, n, c) {
  const st = stats(state), stark = c.staerke >= STARK;
  n.zwiespaltAt = state.t; st[stark ? 'stark' : 'mittel']++;
  n.zwiespalt = { t: state.t, gewaehlt: c.a, verworfen: c.b, staerke: Math.round(c.staerke * 100) / 100, vor: { [c.a]: stand(n, c.a), [c.b]: stand(n, c.b) }, geprueft: false, ergebnis: null, ergebnisT: null, schoen: false, event: null, erzaehlt: [] };
  if (stark) n.zwiespalt.event = emit(state, { type: 'zwiespalt', actor: n.name, reason: `ist hin- und hergerissen: ${RUF[c.a]}, aber ${RUF[c.b]}`, text: `${n.name} schwankt zwischen ${NOM[c.a]} und ${NOM[c.b]} und entscheidet sich für ${NOM[c.a]}` });
}

// Nachts: Wie ist der Widerspruch ausgegangen? Reue, Schönreden oder nichts. Gibt das Ergebnis zurück.
export function zwiespaltNacht(state, n) {
  for (const k of Object.keys(n.zwBias ?? {})) if (n.zwBias[k].bis <= state.t) delete n.zwBias[k];
  const z = n.zwiespalt;
  if (!z || z.geprueft || state.t - z.t < PRUEF) return null;
  z.geprueft = true;
  if (state.t - z.t > 3 * DAY) return null;
  return withX(state, () => {
    const g = z.gewaehlt, v = z.verworfen, vg = stand(n, g), vv = stand(n, v), kurz = vv < 35 && vg - vv >= 15, schlecht = vg < 25;
    z.ergebnisT = state.t; z.ergebnis = 'gut';
    if (!kurz && !schlecht) return 'gut';
    const stolz = (n.selbst?.saetze ?? []).some((s) => s.staerke >= 60 && SAETZE[s.key]?.fuer.includes(g));
    const p = clamp(0.15 + ((n.grudge ?? 1) - 1) * 0.5 + (n.feelings?.stolz ?? 0) / 200 + (stolz ? 0.2 : 0), 0, 0.7), st = stats(state);
    if (rnd(state, 0, 1) < p) { // Schönreden: die Haltung zum Gewählten steigt, die Erinnerung färbt sich
      z.ergebnis = 'schoen'; z.schoen = true; st.schoen++;
      const h = HALTUNG[g]; if (h) nudge(n, h[0], 3 * h[1]);
      for (const ep of n.mem.episodes) if (ep.t >= z.t - 120 && !SKIP.includes(ep.kind) && ep.who.length) { const f = fassungOf(ep); f.farbe = clamp(f.farbe + (ep.feeling >= 0 ? 1 : 0), -3, 3); }
      return 'schoen';
    }
    z.ergebnis = 'reue'; st.reue++;
    stir(n, 'trauer', 12 + 14 * z.staerke, { why: `bereut, sich für ${ACC[g]} entschieden zu haben`, t: state.t });
    const id = z.staerke < REUE_EREIGNIS ? null : emit(state, { type: 'reue', actor: n.name, cause: z.event, reason: kurz ? `hat gemerkt, dass ${NOM[v]} zu kurz kam` : `ist unzufrieden, weil ${NOM[g]} nicht brachte, was erhofft war`, text: `${n.name} bereut es, sich für ${ACC[g]} statt für ${ACC[v]} entschieden zu haben` });
    (n.zwBias ??= {})[v] = { v: 0.04 + 0.04 * z.staerke, bis: state.t + 3 * DAY };
    const key = `${g}>${v}`, cnt = ((n.zwReue ??= {})[key] = (n.zwReue[key] || 0) + 1);
    const spec = LEHRE[v] ?? (g === 'work' ? { kind: 'ueberarbeitung', key: 'arbeit' } : null);
    if (cnt >= 2 && spec) teach(state, n, { ...spec, good: true }, `bereut zum wiederholten Mal, sich für ${ACC[g]} entschieden zu haben`, id, true);
    return 'reue';
  });
}
// Kleiner Zug in den Nutzenwerten durch Reue oder einen Rat
export const zwiespaltBias = (n, k, t) => (n.zwBias?.[k]?.bis > t ? n.zwBias[k].v : 0);
export const describeZwiespalt = (n) => {
  const z = n.zwiespalt; if (!z) return ['Noch nie in einem Zwiespalt.'];
  return [`Zuletzt zwischen ${NOM[z.gewaehlt]} (gewählt) und ${NOM[z.verworfen]} (verworfen), Stärke ${Math.round(z.staerke * 100)} %${z.ergebnis === 'reue' ? '; bereut' : z.ergebnis === 'schoen' ? '; schönredet es' : ''}.`];
};
