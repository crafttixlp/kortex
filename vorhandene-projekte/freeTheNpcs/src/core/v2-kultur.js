// Vertiefung: Kultur (14c). Schon da: Redewendungen, Witze, Lieder und Bräuche aus echtem Erleben, Weitergabe im Gespräch, Dorfgut (kultur.js), Lieder aus Erleben (m3-werk.js),
// Rezepte als Werke und Erfindungen, die verbessert und weitergegeben werden (werk.js, erfinden.js).
// Neu: Erzähler (wer besonders gut erzählt, bringt Stücke eher unter die Leute), Markenzeichen des Dorfes (ein oft gelobtes Gericht), Wandel der Bräuche (Jüngere erneuern, Ältere
// halten fest). Einmal pro Nacht, Zufall nur über festen Hash (nie der Strom aus kultur.js); jedes Ereignis mit Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { rufScore, RUF_STEP } from './village.js';
import { adoptChance, itemsOf, knownBy, knowsItem } from './kultur.js';
import { KINDS } from './kultur-text.js';
import { erwachsen } from './leben.js';
import { v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon, DAY } from './v2-basis.js';

const aff = (a, b) => peekRelation(a.rel, b.name).affection;
export const erzaehlWert = (state, n) => (n.curious ? 20 : 0) + 15 * (n.w?.social ?? 1) + rufScore(state, n.name) / 4 + (n.kulturAt != null ? 6 : 0);

export function kulturNacht(state) {
  const V = state.v2, tag = tagVon(state);
  erzaehler(state, V, tag); marke(state, V); wandel(state, tag);
}
// Erzähler: ihre Fassung setzt sich im Dorf durch (ein Stück täglich zu einem Freund, nach der Annahmechance von kultur.js, aber mit festem Hash als Zufall)
function erzaehler(state, V, tag) {
  let best = null; for (const n of sortiert(state)) { if (!erwachsen(n) || n.reise || !knownBy(state, n).length) continue; const w = erzaehlWert(state, n); if (w >= 35 && (!best || w > best.w)) best = { n, w }; }
  if (!best) { V.erzaehler = null; return; }
  if (V.erzaehler !== best.n.name && (!V.erzaehler || !npcByName(state, V.erzaehler) || best.w > erzaehlWert(state, npcByName(state, V.erzaehler)) + 5)) {
    V.erzaehler = best.n.name; v2Stat(state, 'erzaehlerWechsel');
    emit(state, { type: 'erzaehler', actor: best.n.name, reason: 'kann besonders gut erzählen, kennt viele Leute und hat Geschichten und Sprüche im Kopf, die gern gehört werden', text: `${best.n.name} gilt im Dorf als guter Erzähler` });
  }
  const e = npcByName(state, V.erzaehler); if (!e || e.reise) return;
  const it = knownBy(state, e).sort((a, b) => b.beliebt - a.beliebt)[0]; if (!it || tag - (nv(e).erzT ?? -99) < 2) return;
  const hoerer = sortiert(state).find((x) => x !== e && erwachsen(x) && !x.reise && !knowsItem(it, x.name) && aff(x, e) >= 25); if (!hoerer) return;
  nv(e).erzT = tag; it.uses++; it.last = state.t;
  if (zufall01('v2-erz', e.name, hoerer.name, it.id, tag) < Math.min(0.95, adoptChance(state, it, e, hoerer) + 0.15)) {
    it.known.push(hoerer.name); it.beliebt = Math.min(100, it.beliebt + 6); v2Stat(state, 'erzaehlerWeiter');
    addEpisode(hoerer.mem, { t: state.t, who: [e.name], kind: 'kultur', feeling: 8, text: `${e.name} hat mir ${KINDS[it.kind].art} erzählt: „${it.text}“` });
    emit(state, { type: 'erzaehlt', actor: e.name, about: hoerer.name, cause: it.eventId, reason: `erzählt ${KINDS[it.kind].art} so gut, dass ${hoerer.name} es sich merkt`, text: `${e.name} erzählt ${hoerer.name} ${KINDS[it.kind].art}` });
    feel(hoerer, 2, 'hat eine gute Geschichte gehört', state.t);
  } else it.beliebt = Math.min(100, it.beliebt + 1);
}
// Dorfküche: ein Rezept, das viele loben, wird Markenzeichen des Dorfes
function marke(state, V) {
  const w = (state.wissen?.werke ?? []).filter((x) => x.art === 'rezept' && x.urteile.filter((u) => u[1] === 'lob').length >= 4).sort((a, b) => b.q - a.q)[0];
  if (!w || V.marke?.id === w.id || V.marke != null) return;
  const u = npcByName(state, w.urheber); V.marke = { id: w.id, titel: w.titel, urheber: w.urheber }; v2Stat(state, 'markenzeichen');
  if (state.ruf?.[w.urheber]) state.ruf[w.urheber].tuechtig = clamp(state.ruf[w.urheber].tuechtig + RUF_STEP, -100, 100);
  if (u) feel(u, 8, 'das eigene Rezept ist das Markenzeichen des Dorfes', state.t);
  emit(state, { type: 'markenzeichen', actor: w.urheber, cause: w.ev ?? null, reason: `hat ein Rezept erfunden, das ${w.urteile.filter((x) => x[1] === 'lob').length} im Dorf loben, und jetzt kennt man Kleinfeld dafür`, text: `${w.titel} von ${w.urheber} wird zum Markenzeichen des Dorfes` });
}
// Wandel der Bräuche: Traditionen verändern sich mit jeder Generation; Ältere halten fest, Jüngere erneuern
function wandel(state, tag) {
  for (const it of itemsOf(state)) {
    if (it.kind !== 'brauch' || it.beliebt < 45 || tag - (it.v2?.wT ?? -99) < 25) continue;
    const kenner = state.npcs.filter((n) => erwachsen(n) && !n.reise && knowsItem(it, n.name));
    const jung = kenner.find((n) => (n.age ?? 30) < 30), alt = kenner.find((n) => (n.age ?? 30) >= 60); if (!jung || !alt || zufall01('v2-wandel', it.id, tag) >= 0.08) continue;
    it.v2 = { wT: tag, gen: (it.v2?.gen ?? 0) + 1 };
    const id = emit(state, { type: 'brauch-erneuert', actor: jung.name, about: alt.name, cause: it.eventId, reason: `kennt den Brauch „${it.text}“ von den Älteren, will diesen Brauch aber mit eigenen Ideen für die Jüngeren auffrischen`, text: `${jung.name} erneuert einen Brauch` });
    adjust(alt.rel, jung.name, { affection: -0.5 }, state.t); adjust(jung.rel, alt.name, { familiarity: 0.5 }, state.t); it.beliebt = Math.min(100, it.beliebt + 3); v2Stat(state, 'brauchErneuert');
    if (zufall01('v2-wandel-a', alt.name, it.id, tag) < 0.7) { v2Stat(state, 'brauchBewahrt'); emit(state, { type: 'brauch-bewahrt', actor: alt.name, about: jung.name, cause: id, reason: `hält am Brauch „${it.text}“ unverändert fest und sagt das ${jung.name} deutlich`, text: `${alt.name} hält am alten Brauch fest` }); }
    return;
  }
}
export const describeKulturV2 = (state, n) => (state.v2?.erzaehler === n.name ? ['Erzähler: die eigene Fassung setzt sich im Dorf durch'] : []);
void DAY;
