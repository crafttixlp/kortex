// Träume: In der Nacht entsteht aus dem stärksten Gefühl und den stärksten Erinnerungen des Tages ein kurzer Traum (Ich-Form, aus Satzbausteinen).
// Er verändert keine Werte (die Erinnerung ist ohne Gefühl und ohne Person, sie färbt keine Beziehung). Er wird als letzter Traum (n.traum) und als Erinnerung gespeichert und kann am Morgen Gesprächsstoff sein (talk-dorf.js).
// Ins Ereignisprotokoll kommt nichts, nur der Zähler state.traumStats. Rein; Zufall nur über withX.
import { rnd, pick } from './rng.js';
import { withX, npcNamed, PLAYER } from './util.js';
import { addEpisode } from './memory.js';
import { FEELINGS } from './inner.js';
import { imText } from './hobbies.js';

export const DAY = 1440, DREAM_P = 0.75, MORNING = 18 * 60, MIN_FEELING = 6;
export const initTraum = (state) => { state.traumStats ??= { n: 0, erzaehlt: 0 }; state.npcs.forEach((n) => { n.traum ??= null; }); };

// Mit {X} (eine Person aus dem Tag) und ohne
const FEEL = {
  aerger: ['Ich stritt im Traum mit {X} und kam nicht zu Wort.', 'Im Traum schimpfte ich über das ganze Dorf und konnte nicht aufhören.'],
  trauer: ['Ich lief im Traum durch ein leeres Dorf und rief nach {X}.', 'Im Traum regnete es den ganzen Tag über Kleinfeld.'],
  freude: ['Ich tanzte im Traum mit {X} über den Marktplatz.', 'Im Traum flog ich leicht über die Dächer von Kleinfeld.'],
  angst: ['Im Traum jagte mich ein Schatten, und {X} stand nur da und sah zu.', 'Im Traum fand ich meine Haustür nicht mehr.'],
  stolz: ['Im Traum klatschte das ganze Dorf für mich, sogar {X}.', 'Im Traum trug ich eine Krone aus Brot.'],
  einsamkeit: ['Im Traum rief ich über den Marktplatz, aber nur {X} winkte aus der Ferne.', 'Im Traum war der Marktplatz leer und still.'],
  dankbarkeit: ['Im Traum schenkte mir {X} einen Korb voller Brot.', 'Im Traum war der Tisch gedeckt, und alle waren freundlich.'],
  eifersucht: ['Im Traum saß {X} bei den anderen am Tisch, und für mich war kein Platz.', 'Im Traum gehörte alles, was ich wollte, jemand anderem.'],
};
const KIND = {
  gespraech: ['Das Gespräch mit {X} ging im Traum immer weiter.', 'Im Traum redete ich pausenlos.'], fest: ['Das Fest drehte sich im Traum im Kreis.'],
  hilfe: ['Im Traum half ich {X} schon wieder.'], spott: ['Im Traum lachte jemand, und ich wusste nicht, worüber.'], beleidigung: ['Im Traum wurde ich wieder beleidigt.'],
  kultur: ['Im Traum sang das ganze Dorf mein Lied.'], dorffrage: ['Im Traum stimmte das ganze Dorf ab, und niemand zählte die Stimmen.'],
  abstimmung: ['Im Traum stimmte das ganze Dorf ab, und niemand zählte die Stimmen.'],
};
const GENERIC = ['Der Tag lief im Traum noch einmal ab, nur wirr.', 'Im Traum wanderte ich ziellos durch Kleinfeld.'];
const fill = (s, X) => s.replace('{X}', X ?? 'jemand');
const pickFor = (state, list, X) => { const ok = list.filter((s) => X || !s.includes('{X}')); return fill(pick(state, ok.length ? ok : list), X); };

// Das stärkste Gefühl (ab MIN_FEELING) und die wichtigste Erinnerung der letzten 24 Stunden
function material(state, n) {
  let feel = null;
  for (const f of FEELINGS) { const v = n.feelings?.[f] ?? 0; if (v >= MIN_FEELING && (!feel || v > feel.v)) feel = { f, v, X: n.feelCause?.[f]?.about ?? null }; }
  let mem = null;
  for (const ep of n.mem.episodes) {
    if (state.t - ep.t > DAY || ep.kind === 'traum') continue;
    const w = ep.importance * (1 + Math.abs(ep.feeling) / 50);
    if (!mem || w > mem.w) mem = { ep, w };
  }
  return { feel, mem: mem?.ep ?? null };
}
const person = (state, n, x) => (x && x !== PLAYER && x !== n.name && npcNamed(state, x) ? x : null);

// Einmal pro Nacht je Bewohner (night.js). Gibt den Traum zurück oder null.
export const traumen = (state, n) => withX(state, () => {
  if (rnd(state, 0, 1) >= DREAM_P) return null;
  const { feel, mem } = material(state, n), parts = [];
  let about = person(state, n, feel?.X) ?? person(state, n, mem?.who.find((w) => person(state, n, w)));
  if (feel) parts.push(pickFor(state, FEEL[feel.f], about));
  if (mem && (KIND[mem.kind] || !feel)) parts.push(pickFor(state, KIND[mem.kind] ?? GENERIC, about));
  if (!parts.length && n.hobby) parts.push(`Im Traum war ich ganz ${imText(n.hobby)} versunken.`);
  if (!parts.length) parts.push(pick(state, GENERIC));
  const text = parts.join(' ');
  n.traum = { t: state.t, text, about: about ?? null, feeling: feel?.f ?? null, told: [] };
  addEpisode(n.mem, { t: state.t, who: [], kind: 'traum', feeling: 0, importance: 2, text: `Ich habe geträumt: ${text}` });
  const st = (state.traumStats ??= { n: 0, erzaehlt: 0 });
  st.n++; const k = feel?.f ?? 'keins'; (st.gefuehl ??= {})[k] = (st.gefuehl[k] || 0) + 1;
  return n.traum;
});
// Am Morgen und Nachmittag (bis 18 Uhr) kann der Traum erzählt werden, jedem höchstens einmal
export const traumFresh = (state, n, listener) => !!n.traum && state.t - n.traum.t < MORNING && !n.traum.told.includes(listener.name);
export const describeTraum = (n) => (n.traum ? [`Letzter Traum: ${n.traum.text}`] : ['Hat noch nichts Besonderes geträumt.']);
