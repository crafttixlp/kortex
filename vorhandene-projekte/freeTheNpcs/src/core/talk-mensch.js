// Gesprächsstoff aus dem Innenleben (talk-extra.js ruft dieses Modul auf): gemeinsame Erinnerungen in der erinnerten Fassung,
// ein Zwiespalt, den man einem vertrauten Menschen vorlegt (der Rat kann die nächste Entscheidung kippen), und der Abendgedanke.
// Importiert bewusst nicht sim.js und nicht talk.js. Zufall nur über withX.
import { rnd, pick } from './rng.js';
import { withX, npcNamed } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { erzaehle, nachErzaehlen, SKIP } from './erinnern.js';
import { gehoert } from './selbstbild.js';
import { RUF, ACC, NOM, MITTEL } from './zwiespalt.js';
import { rede } from './sprache/index.js';

export const MENSCH_KINDS = ['fassung', 'dilemma', 'abend'];
const HOUR = 60, cap = (s) => s[0].toUpperCase() + s.slice(1);
const GEWICHT = { work: 'work', relax: 'relax', hobby: 'relax', social: 'social', eat: 'eat', sleep: 'sleep', pflege: 'social' };
const vertraut = (S, L) => { const r = peekRelation(S.rel, L.name); return r.affection >= 20 && r.trust >= 30; };
const dilemmaFrisch = (state, S, L) => { const z = S.zwiespalt; return !!z && z.staerke >= MITTEL && state.t - z.t < 36 * HOUR && !z.erzaehlt.includes(L.name) && vertraut(S, L); };
const abendFrisch = (state, S, L) => !!S.abend && state.t - S.abend.t < 18 * HOUR && !S.abend.told.includes(L.name);

// Das Erlebnis, von dem der Sprecher erzählt: wie in talk.js gemeinsam mit dem Zuhörer und schön, das wichtigste zuerst
function erzaehlbar(S, L) {
  let best = null;
  for (const e of S.mem.episodes) if (e.who.includes(L.name) && !SKIP.includes(e.kind) && e.kind !== 'erinnerung' && e.source === 'selbst' && e.feeling > 0 && (!best || e.importance > best.importance)) best = e;
  return best;
}

export function menschScores(state, S, L, s) {
  if (dilemmaFrisch(state, S, L)) s.plaudern = Math.max(s.plaudern, 0.45);
  else if (abendFrisch(state, S, L)) s.plaudern = Math.max(s.plaudern, 0.4);
}

export function menschChoice(state, S, L, intent) {
  if (intent === 'erinnerung') {
    const ep = erzaehlbar(S, L);
    if (!ep) return null;
    const v = erzaehle(state, S, ep, L);
    return { intent, topic: { kind: 'fassung', ep: ep.id, t: ep.t, text: v.text, fas: v.fas }, reason: `dachte an früher mit ${L.name}` };
  }
  if (intent !== 'plaudern') return null;
  return withX(state, () => {
    if (dilemmaFrisch(state, S, L) && rnd(state, 0, 1) < 0.4) { const z = S.zwiespalt; return { intent, topic: { kind: 'dilemma', g: z.gewaehlt, v: z.verworfen, ergebnis: z.ergebnis }, reason: `steckt noch im Zwiespalt zwischen ${NOM[z.gewaehlt]} und ${NOM[z.verworfen]} und wollte ${L.name} um Rat fragen` }; }
    if (abendFrisch(state, S, L) && rnd(state, 0, 1) < 0.3) return { intent, topic: { kind: 'abend', text: S.abend.text }, reason: `hat gestern Abend über sich nachgedacht und wollte ${L.name} davon erzählen` };
    return null;
  });
}

// Text: alter Baustein (Rückfall), formuliert vom Sprachkern
export const menschPhrase = (state, S, L, topic, ctx = {}) => rede(state, S, L, ctx.intent ?? (topic.kind === 'fassung' ? 'erinnerung' : 'plaudern'), topic, menschAlt(state, S, L, topic), ctx);
export function menschAlt(state, S, L, topic) {
  const n = L.name;
  if (topic.kind === 'fassung') return `${topic.text} ${pick(state, [`Erinnerst du dich, ${n}?`, `Weißt du noch, ${n}?`, `Das war schön, ${n}.`])}`;
  if (topic.kind === 'abend') return `Gestern Abend habe ich nachgedacht, ${n}. ${topic.text}`;
  const { g, v, ergebnis } = topic;
  if (ergebnis === 'schoen') return `Ich habe mich für ${ACC[g]} entschieden, ${n}, und das war genau richtig. ${cap(NOM[v])} wird überschätzt.`;
  const kopf = `Ich war neulich hin- und hergerissen, ${n}: ${RUF[g]}, aber ${RUF[v]}. Ich habe mich für ${ACC[g]} entschieden`;
  return `${kopf}${ergebnis === 'reue' ? ' und bereue es ein bisschen' : ''}. Was meinst du?`;
}
export const menschSummary = (t) => (t.topic.kind === 'dilemma' ? `${t.listener} um Rat in einem Zwiespalt gefragt` : t.topic.kind === 'abend' ? `${t.listener} von einem Abendgedanken erzählt` : 'sich an früher erinnert');

// Wirkung nach dem Gespräch (das Gesprächsereignis steht fest): Erzähltes merken, Rat geben, Lob und Spott für das Selbstbild vermerken
export function afterMensch(state, rec) {
  for (const t of rec.turns ?? []) {
    const S = npcNamed(state, t.speaker), L = npcNamed(state, t.listener), tp = t.topic ?? {};
    if (!S || !L) continue;
    if (t.intent === 'kompliment') gehoert(L, true); else if (t.intent === 'spott') gehoert(L, false);
    if (tp.kind === 'fassung') nachErzaehlen(state, S, L, tp, rec.event);
    else if (tp.kind === 'abend' && S.abend && !S.abend.told.includes(L.name)) {
      S.abend.told.push(L.name);
    } else if (tp.kind === 'dilemma' && S.zwiespalt && !S.zwiespalt.erzaehlt.includes(L.name)) {
      const z = S.zwiespalt, rat = (L.w?.[GEWICHT[z.verworfen]] ?? 1) > (L.w?.[GEWICHT[z.gewaehlt]] ?? 1) ? z.verworfen : z.gewaehlt, st = (state.zwiespaltStats ??= {});
      z.erzaehlt.push(L.name); adjust(S.rel, L.name, { trust: 0.5 }, state.t); adjust(L.rel, S.name, { trust: 0.5 }, state.t);
      if (rat === z.verworfen) {
        (S.zwBias ??= {})[rat] = { v: 0.06, bis: state.t + 36 * HOUR }; st.rat = (st.rat || 0) + 1;
        addEpisode(S.mem, { t: state.t, who: [L.name], kind: 'rat', feeling: 5, importance: 3, text: `${L.name} hat mir geraten: ${cap(NOM[rat])} wäre besser gewesen.` });
      } else stir(S, 'freude', 6, { about: L.name, why: `${L.name} fand die Entscheidung richtig`, t: state.t });
    }
  }
}
