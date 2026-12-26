// Erwachen (Etappe 15): Routinebruch, Erlebnisse und Dein Anteil. Das sind die drei Wege, auf denen ein Bewohner einen ersten Beleg für das Herauswachsen aus der Rolle bekommt.
// Routinebruch: wer eine feste Gewohnheit hat (gewohnheit.js, mindestens 8 gehaltene Tage) und sie ausfallen lässt, ohne krank oder unterwegs zu sein, bricht mit der Routine;
// wer die Gewohnheit kennt und das Fehlen bemerkt hat (gewohnheit-vermisst), wundert sich. Wer den Bruch bewundert (Zuneigung), nimmt ihn sich vielleicht zum Vorbild.
// Erlebnis: ein starkes Erlebnis des Tages (nicht Alltag) bringt zum Nachdenken, höchstens alle 14 Tage. Dein Anteil: eine Frage oder etwas Neues von dir (player.js).
// Zufall nur über festen Hash mit der Startzahl. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { isKind, erwachsen } from './leben.js';
import { istKrank } from './gesundheit.js';
import { GW_ART } from './gewohnheit.js';
import { erwStat, h, ne, PRONOMEN, npcByName, sortiert, tagVon, decke, lebendig, STELL, DAY } from './erw-basis.js';
import { beleg } from './erw-spur.js';

const B = STELL.bruch, E = STELL.erlebnis;
const BANAL = new Set(['gruss', 'plaudern', 'gemeinsame-zeit', 'gespraech', 'tagesnotiz', 'arbeit', 'gewohnheit', 'traum', 'erkenntnis']);

export function bruchNacht(state) {
  const tag = tagVon(state), V = state.erw;
  for (const n of sortiert(state)) {
    if (isKind(n) || !lebendig(n)) continue;
    const gw = n.fein?.gw; if (!gw?.length) continue;
    const c = ne(n), gf = (c.gf ??= {});
    for (const g of gw) {
      const last = gf[g.h]; gf[g.h] = g.fehl;
      if (last == null || g.fehl <= last || g.n < B.mindGewohnheit || istKrank(n) || !GW_ART[g.akt]) continue;
      if (c.bt != null && tag - c.bt < B.pause) continue;
      if (h(state, 'bruch', tag, n.name, g.h) >= B.pro) continue;
      bruch(state, V, n, g, c, tag);
    }
    for (const k of Object.keys(gf)) if (!gw.some((g) => `${g.h}` === k)) delete gf[k]; // abgelegte Gewohnheiten vergessen
  }
}
function bruch(state, V, n, g, c, tag) {
  const art = GW_ART[g.akt], erst = !c.z.bruch;
  const id = emit(state, { type: 'routine-bruch', actor: n.name, cause: g.ev ?? n.lastActionEvent ?? null, reason: `hielt die feste Gewohnheit um ${g.h} Uhr (${art.tun}, seit ${g.n} Tagen) nicht ein und tat etwas anderes${erst ? ', zum ersten Mal' : ''}`, text: `${n.name} weicht von der gewohnten Routine ab: um ${g.h} Uhr ist heute niemand ${art.ort}` });
  c.bt = tag; beleg(state, n, 'bruch', id, `Routine um ${g.h} Uhr ${art.ort} nicht eingehalten`); erwStat(state, 'bruch');
  V.bruch.push({ ev: id, wer: n.name, tag, h: g.h, erst }); decke(V.bruch, STELL.verlauf);
  let n_ = 0;
  for (const name of g.kennt ?? []) {
    const o = npcByName(state, name), vm = o?.fein?.vm;
    if (!o || !lebendig(o) || n_ >= 2 || h(state, 'wund', tag, o.name, n.name) >= (vm != null && tag - vm <= 1 ? B.wundern : B.wundernFern)) continue; // wer das Fehlen selbst bemerkt hat, wundert sich fast immer, wer die Gewohnheit nur kennt, seltener
    n_++;
    const wid = emit(state, { type: 'erw-wundert', actor: o.name, about: n.name, cause: id, reason: `kennt die feste Gewohnheit von ${n.name} (um ${g.h} Uhr ${art.ort}) und wundert sich über die Abweichung`, text: `${o.name} wundert sich über ${n.name}` });
    adjust(o.rel, n.name, { familiarity: 0.3 }, state.t); erwStat(state, 'wundert');
    if (!isKind(o) && peekRelation(o.rel, n.name).affection >= B.vorbildNaehe && h(state, 'vorb', tag, o.name, n.name) < B.vorbild) { beleg(state, o, 'vorbild', wid, `hat bei ${n.name} eine Abweichung von der Routine gesehen`); erwStat(state, 'vorbildBruch'); }
  }
}

// Erlebnisse, die aus dem Tritt bringen: das stärkste Erlebnis des Tages, selten
export function erlebnisNacht(state) {
  const tag = tagVon(state);
  for (const n of sortiert(state)) {
    if (isKind(n) || !lebendig(n) || !erwachsen(n)) continue;
    const c = ne(n); if (state.t - (c.erT ?? -Infinity) < E.pause * DAY || h(state, 'erl', tag, n.name) >= E.pro) continue;
    const e = (n.mem?.episodes ?? []).filter((x) => x.t > state.t - DAY && !BANAL.has(x.kind) && !PRONOMEN.test(x.text) && (x.importance >= E.wichtig || Math.abs(x.feeling) >= E.gefuehl)).sort((a, b) => (b.importance - a.importance) || (Math.abs(b.feeling) - Math.abs(a.feeling)) || (a.id - b.id))[0];
    if (!e) continue;
    c.erT = state.t;
    const kurz = `${e.text}`.slice(0, 80), id = emit(state, { type: 'erw-erlebnis', actor: n.name, cause: e.event ?? n.lastActionEvent ?? null, reason: `hat etwas erlebt, das nicht zum gewohnten Tagesablauf gehört (${kurz}), und denkt darüber nach`, text: `${n.name} wird durch ein Erlebnis aus dem Tritt gebracht` });
    beleg(state, n, 'erlebnis', id, kurz); erwStat(state, 'erlebnis');
  }
}

// Dein Anteil (player.js, nach jedem Satz an einen Bewohner): wer etwas gefragt oder etwas Neues gezeigt bekommt, was nicht zur Rolle gehört, denkt darüber nach
export function erwDu(state, n, intent, ev) {
  if (!['frage', 'ueberzeugen'].includes(intent) || isKind(n) || !lebendig(n)) return;
  const c = ne(n), tag = tagVon(state);
  if (state.t - (c.duT ?? -Infinity) < STELL.du.pause * DAY || peekRelation(n.rel, 'Du').familiarity < STELL.du.naehe || h(state, 'du', tag, n.name, c.z.du ?? 0) >= STELL.du.pro) return;
  c.duT = state.t;
  const id = emit(state, { type: 'erw-anstoss', actor: n.name, about: 'Du', cause: ev ?? null, reason: intent === 'frage' ? 'wurde von dir etwas gefragt, das nicht zur gewohnten Rolle gehört, und denkt darüber nach' : 'hat von dir einen neuen Gedanken gehört und denkt darüber nach', text: `${n.name} denkt über das nach, was du gesagt hast` });
  beleg(state, n, 'du', id, 'von dir angeregt'); erwStat(state, 'du');
}
