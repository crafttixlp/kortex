// Selbst lebende Welt: Scheitern mit Folgen und unbeabsichtigte Folgen. Niemand rettet ein Vorhaben von außen; wie das Dorf auf ein Scheitern reagiert (Trost oder Spott),
// prägt, ob der Gescheiterte es noch einmal versucht oder sich zurückzieht. Und jede Tat wirkt weiter, als der Urheber dachte: ein Geschenk kann einen Dritten kränken, der
// Vorwurf trifft den Schenkenden, auch wenn er es nicht wollte. Alles geht von Bewohnern aus, jedes Ereignis zeigt auf ein früheres (das Scheitern, das Geschenk).
// Einmal pro Nacht über die neuen Ereignisse; Zufall nur über festen Hash.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { addEpisode } from './memory.js';
import { erwachsen } from './leben.js';
import { wStat, h, nw, npcByName, sortiert, tagVon, decke, lebendig, STELL } from './welt-grund.js';

const S = STELL.scheitern, N = STELL.neid;
// Was als Scheitern zählt: Ereignisart -> ob andere es mitbekommen (öffentlich) oder nur Nahestehende
export const SCHEITERN = { 'bau-gescheitert': true, 'gemeinschaft-gescheitert': true, 'wettbewerb-ausgefallen': true, 'verein-ausgefallen': true, 'ziel-aufgegeben': false };
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const aktiv = (n) => n && lebendig(n) && erwachsen(n);

export function folgeNacht(state, neue) {
  const W = state.welt;
  for (const e of neue) {
    if (e.type in SCHEITERN) scheitern(state, W, e);
    else if (e.type === 'geschenk' && e.about) neid(state, W, e);
  }
  anlauf(state, W);
}
function scheitern(state, W, e) {
  const F = npcByName(state, e.actor); if (!aktiv(F)) return;
  const oeff = SCHEITERN[e.type], rest = sortiert(state).filter((r) => r !== F && aktiv(r));
  let trost = 0, spott = 0;
  for (const r of rest) {
    const a = aff(r, F);
    if (trost < S.maxJe && a >= (oeff ? S.mindNaehe : S.mindNaehe + 12) && h(state, 'trost', e.id, r.name) < S.trost) {
      trost++; adjust(F.rel, r.name, { affection: 1.5, trust: 1 }, state.t); adjust(r.rel, F.name, { familiarity: 0.5 }, state.t);
      stir(F, 'dankbarkeit', 8, { about: r.name, why: `${r.name} hat nach dem Scheitern Mut gemacht`, t: state.t }); relieve(F, 'trauer', 0.2);
      addEpisode(F.mem, { t: state.t, who: [r.name], kind: 'trost', feeling: 15, importance: 5, event: e.id, text: `${r.name} hat mich nach dem Scheitern aufgemuntert.` });
      emit(state, { type: 'trost-scheitern', actor: r.name, about: F.name, cause: e.id, reason: `mag ${F.name} und wollte, dass ${F.name} nach dem Scheitern nicht allein bleibt`, text: `${r.name} macht ${F.name} nach dem Scheitern Mut` }); wStat(state, 'trost');
    } else if (oeff && spott < S.maxJe && a <= S.mindAbneigung && h(state, 'spott', e.id, r.name) < S.spott) {
      spott++; adjust(F.rel, r.name, { affection: -1.5, trust: -1 }, state.t); adjust(r.rel, F.name, { affection: -0.5 }, state.t);
      stir(F, 'aerger', 10, { about: r.name, why: `${r.name} hat nach dem Scheitern gespottet`, t: state.t });
      addEpisode(F.mem, { t: state.t, who: [r.name], kind: 'spott', feeling: -18, importance: 5, event: e.id, text: `${r.name} hat sich über mein Scheitern lustig gemacht.` });
      emit(state, { type: 'spott-scheitern', actor: r.name, about: F.name, cause: e.id, reason: `kann ${F.name} nicht leiden und ließ es nach dem Scheitern spüren`, text: `${r.name} spottet über das Scheitern von ${F.name}` }); wStat(state, 'spott');
    }
  }
  const c = nw(F); c.mut = Math.max(-3, Math.min(3, (c.mut ?? 0) + trost - spott));
  W.folgen.push({ ev: e.id, wer: F.name, tag: tagVon(state), mut: c.mut }); decke(W.folgen, S.verlauf); wStat(state, 'scheitern');
}
// Nach ein paar Tagen: neuer Anlauf (wer ermutigt wurde oder von selbst zäh ist) oder Rückzug (wer verspottet wurde)
function anlauf(state, W) {
  const tag = tagVon(state);
  for (const f of W.folgen.filter((x) => !x.fertig && tag - x.tag >= S.anlaufTage)) {
    f.fertig = true; const n = npcByName(state, f.wer); if (!aktiv(n)) continue;
    const zaeh = /fleißig|mutig|ehrgeizig|neugierig/.test(`${n.trait ?? ''}`) ? 0.15 : 0, p = S.anlauf + 0.12 * f.mut + zaeh;
    if (f.mut < 0 && h(state, 'rueck', f.ev) < 0.5 - 0.1 * f.mut) {
      stir(n, 'einsamkeit', 8, { why: 'hat sich vom Spott entmutigen lassen', t: state.t });
      emit(state, { type: 'rueckzug-scheitern', actor: n.name, cause: f.ev, reason: 'wurde nach dem Scheitern verspottet und traut sich vorerst nichts Neues zu', text: `${n.name} zieht sich nach dem Scheitern zurück` }); wStat(state, 'rueckzug');
    } else if (h(state, 'anlauf', f.ev) < p) {
      stir(n, 'stolz', 12, { why: 'versucht es nach dem Scheitern noch einmal', t: state.t });
      emit(state, { type: 'neuer-anlauf', actor: n.name, cause: f.ev, reason: f.mut > 0 ? 'wurde nach dem Scheitern ermutigt und will es noch einmal versuchen' : 'will sich vom Scheitern nicht unterkriegen lassen', text: `${n.name} versucht es nach dem Scheitern noch einmal` }); wStat(state, 'anlauf');
    }
  }
}
// Unbeabsichtigte Folge eines Geschenks: ein Dritter, der dem Schenkenden nahesteht, fühlt sich übergangen
function neid(state, W, e) {
  const O = npcByName(state, e.actor), P = npcByName(state, e.about), tag = tagVon(state); if (!aktiv(O) || !aktiv(P) || tag - W.neidT < 1) return;
  const T = sortiert(state).find((t) => t !== O && t !== P && aktiv(t) && aff(t, O) >= N.naehe && aff(t, P) < aff(t, O) && tag - (nw(t).neidT ?? -99) >= N.sperre && h(state, 'neid', e.id, t.name) < N.pro);
  if (!T) return;
  nw(T).neidT = tag; W.neidT = tag;
  stir(T, 'eifersucht', 15, { about: O.name, why: `${O.name} hat ${P.name} etwas geschenkt`, t: state.t }); adjust(T.rel, P.name, { affection: -0.8 }, state.t); adjust(T.rel, O.name, { affection: -0.5 }, state.t);
  const id = emit(state, { type: 'neid-geschenk', actor: T.name, about: O.name, cause: e.id, reason: `hat erfahren, dass ${O.name} ${P.name} etwas geschenkt hat, und fühlt sich übergangen`, text: `${T.name} fühlt sich durch das Geschenk von ${O.name} an ${P.name} übergangen` });
  addEpisode(T.mem, { t: state.t, who: [O.name, P.name], kind: 'neid', feeling: -15, importance: 5, event: id, text: `${O.name} hat ${P.name} etwas geschenkt, mir nicht.` }); wStat(state, 'neid');
  if (h(state, 'neid-vorwurf', e.id) < N.vorwurf) { // der Schenkende wird als Urheber erkannt und bekommt den Vorwurf, auch für Ungewolltes
    adjust(O.rel, T.name, { affection: -0.5, familiarity: 0.5 }, state.t); stir(O, 'trauer', 5, { about: T.name, why: `${T.name} war wegen des Geschenks gekränkt`, t: state.t });
    addEpisode(O.mem, { t: state.t, who: [T.name], kind: 'vorwurf', feeling: -12, importance: 5, event: id, text: `${T.name} war gekränkt, weil ich ${P.name} etwas geschenkt hatte. Das wollte ich nicht.` });
    emit(state, { type: 'neid-vorwurf', actor: T.name, about: O.name, cause: id, reason: `wollte ${O.name} sagen, dass das Geschenk an ${P.name} wehgetan hat`, text: `${T.name} wirft ${O.name} das Geschenk an ${P.name} vor` }); wStat(state, 'neidVorwurf');
  }
}
