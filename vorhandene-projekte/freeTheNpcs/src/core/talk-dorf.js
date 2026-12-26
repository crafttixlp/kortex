// Gesprächsstoff für Kultur, Dorffragen und Träume (talk-extra.js ruft dieses Modul auf).
// Zahlen entscheiden, Text entsteht aus Satzbausteinen. Importiert bewusst nicht sim.js und nicht talk.js.
import { pick, rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { knownBy, knowsItem, passOn, checkDorfgut, itemsOf } from './kultur.js';
import { KINDS } from './kultur-text.js';
import { traumFresh } from './traum.js';
import { openFrage, stanceOf, persuadeFrage } from './dorffrage.js';
import { FRAGEN } from './dorf-fragen.js';
import { rede } from './sprache/index.js';

export const DORF_KINDS = ['kultur', 'dorffrage', 'traum'];
// Stücke, die der Sprecher kennt und der Zuhörer nicht (das beliebteste zuerst)
const unknownTo = (state, speaker, listener) => knownBy(state, speaker).filter((it) => !knowsItem(it, listener.name)).sort((a, b) => b.beliebt - a.beliebt || a.id - b.id);
const FRAGE_DIFF = 0.2, FRAGE_MIN = 0.15, FRAGE_TOLD = 2;
function frageWish(state, speaker, listener) {
  const f = openFrage(state), a = stanceOf(state, speaker), b = stanceOf(state, listener);
  if (!f || a == null || b == null || Math.abs(a) < FRAGE_MIN || Math.abs(a - b) < FRAGE_DIFF || (listener.dorf.told[speaker.name] ?? 0) >= FRAGE_TOLD) return null;
  return { f, side: a > 0 ? 'pro' : 'contra' };
}

// Nutzenwerte: Wer ein Stück kennt, das der andere nicht kennt, oder einen frischen Traum hat, plaudert gern; wer eine Haltung hat, wirbt dafür
export function dorfScores(state, speaker, listener, s) {
  const items = knownBy(state, speaker);
  if (unknownTo(state, speaker, listener).length) s.plaudern = Math.max(s.plaudern, 0.5 + 0.1 * unknownTo(state, speaker, listener)[0].beliebt / 100);
  else if (items.length) s.plaudern += 0.08;
  if (traumFresh(state, speaker, listener)) s.plaudern = Math.max(s.plaudern, 0.65);
  if (frageWish(state, speaker, listener)) s.ueberzeugen = Math.max(s.ueberzeugen, 0.5);
}

// Absicht plaudern (Kultur, Traum) oder ueberzeugen (Dorffrage): { intent, topic, reason } oder null
export function dorfChoice(state, speaker, listener, intent, ptStrength = null) {
  const L = listener.name;
  return withX(state, () => {
    if (intent === 'ueberzeugen') {
      const w = frageWish(state, speaker, listener);
      if (!w || (ptStrength != null && 0.5 <= ptStrength)) return null;
      const Q = FRAGEN[w.f.key];
      return { intent, topic: { kind: 'dorffrage', id: w.f.id, key: w.f.key, side: w.side }, reason: `hat sich zur Dorffrage „${Q.label}“ eine Meinung gebildet und will ${L} ${w.side === 'pro' ? 'dafür' : 'dagegen'} gewinnen` };
    }
    if (intent !== 'plaudern') return null;
    if (traumFresh(state, speaker, listener) && rnd(state, 0, 1) < 0.6) return { intent, topic: { kind: 'traum', text: speaker.traum.text, about: speaker.traum.about }, reason: `hat letzte Nacht geträumt und wollte ${L} davon erzählen` };
    const fresh = unknownTo(state, speaker, listener), all = knownBy(state, speaker);
    const it = fresh[0] ?? (all.length && rnd(state, 0, 1) < 0.5 ? pick(state, all) : null);
    if (!it) return null;
    return { intent, topic: { kind: 'kultur', id: it.id, art: it.kind, text: it.text }, reason: `kennt ${KINDS[it.kind].art} und wollte ${L} ${fresh.length ? 'etwas Neues' : 'etwas Bekanntes'} zum Besten geben` };
  });
}

// Text: alter Baustein (Rückfall), formuliert vom Sprachkern
export const dorfPhrase = (state, speaker, listener, topic, ctx = {}) => rede(state, speaker, listener, ctx.intent ?? (topic.kind === 'dorffrage' ? 'ueberzeugen' : 'plaudern'), topic, dorfAlt(state, speaker, listener, topic), ctx);
export function dorfAlt(state, speaker, listener, topic) {
  const L = listener.name, t = topic.text;
  if (topic.kind === 'traum') return pick(state, [`Stell dir vor, ${L}, ich habe geträumt. ${t}`, `${L}, ich hatte heute Nacht einen seltsamen Traum. ${t}`, `Weißt du, was ich geträumt habe, ${L}? ${t}`]);
  if (topic.kind === 'dorffrage') {
    const Q = FRAGEN[topic.key], pro = topic.side === 'pro';
    return pick(state, pro
      ? [`${Q.frage} Ich finde, ${L}: Das wäre gut fürs Dorf.`, `Hast du schon gehört, ${L}? ${Q.frage} Ich bin dafür.`, `${L}, bei der Frage „${Q.label}“ bin ich dafür. Und du?`]
      : [`${Q.frage} Ich finde, ${L}: Das braucht das Dorf nicht.`, `Hast du schon gehört, ${L}? ${Q.frage} Ich bin dagegen.`, `${L}, bei der Frage „${Q.label}“ bin ich dagegen. Und du?`]);
  }
  return pick(state, {
    spruch: [`Kennst du den Spruch, ${L}? „${t}“`, `In Kleinfeld sagt man: „${t}“`, `${L}, ich sage dazu immer: „${t}“`],
    witz: [`Den musst du hören, ${L}: ${t}`, `${L}, kennst du den? ${t}`, `Noch ein Witz, ${L}: ${t}`],
    lied: [`${L}, hör mal, das Lied geht so: ${t}`, `Ich muss dir etwas vorsingen, ${L}: ${t}`, `Das singt man jetzt bei uns, ${L}: ${t}`],
    brauch: [`Bei uns ist es Brauch, ${L}: ${t}`, `Weißt du, ${L}, bei mir gilt: ${t}`, `Ein alter Brauch, ${L}: ${t}`],
  }[topic.art]);
}
export const dorfSummary = (t) => (t.topic.kind === 'dorffrage' ? `${t.listener} bei der Dorffrage ${t.topic.side === 'pro' ? 'dafür' : 'dagegen'} zu gewinnen versucht` : t.topic.kind === 'traum' ? `${t.listener} von einem Traum erzählt` : `${t.listener} etwas aus der Dorfkultur weitererzählt`);

// Wirkung nach dem Gespräch: Stücke weitergeben, Haltung verschieben, Traum merken
export function afterDorf(state, rec) {
  withX(state, () => {
    for (const t of rec.turns ?? []) {
      const S = npcNamed(state, t.speaker), L = npcNamed(state, t.listener), tp = t.topic ?? {};
      if (!S || !L || !DORF_KINDS.includes(tp.kind)) continue;
      if (tp.kind === 'kultur') {
        const it = itemsOf(state).find((x) => x.id === tp.id);
        if (!it || !knowsItem(it, S.name)) continue;
        if (passOn(state, it, S, L) === 'neu') { adjust(L.rel, S.name, { affection: 0.5 }, state.t); checkDorfgut(state, it); }
      } else if (tp.kind === 'dorffrage') persuadeFrage(state, S, L);
      else if (S.traum && !S.traum.told.includes(L.name)) {
        S.traum.told.push(L.name); state.traumStats.erzaehlt++;
        addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'traum', feeling: 0, importance: 2, text: `${S.name} hat mir von einem Traum erzählt.` });
      }
    }
  });
}
