// Überraschung: Etwa alle zwei bis vier Wochen tut jeder Bewohner einmal etwas, das nicht zu ihm passt (der Schüchterne lädt jemanden ein,
// der Sparsame schenkt, der Fleißige nimmt sich einen Tag frei). Es braucht einen echten Anlass: sehr guter Tag, Langeweile, ein Traum oder Reue.
// Ereignis "laune" mit dem Anlass als Grund und Ursachenkette, Erinnerung, Gesprächsstoff. Die anderen bemerken es und sind überrascht.
// Zufall nur über withX.
import { rnd } from './rng.js';
import { emit, findEvent } from './events.js';
import { dayOf, hourOf, dist } from './world.js';
import { peekRelation } from './relations.js';
import { makePlan } from './plans.js';
import { addEpisode } from './memory.js';
import { isKind } from './leben.js';
import { DAY, m2stat, m2sub } from './m2-basis.js';
import { LANGWEILIG } from './marotten.js';
import { beobachte, guess } from './vermuten.js';

export const LAUNE_MIN = 14, LAUNE_MAX = 28;
const TEXT = {
  einladen: (x) => `${x} spontan einzuladen`, schenken: (x) => `${x} spontan etwas zu schenken`,
  freinehmen: () => 'mir einen Tag freizunehmen', ausflug: () => 'spontan einen Ausflug in den Park zu machen',
};
const DRITTE = { freinehmen: 'sich einen Tag freizunehmen' }; // die Fassung für das Protokoll; sonst gilt TEXT
export const WARUM = {
  reue: 'Ich hatte etwas bereut und wollte es diesmal anders machen.', traum: 'Ich hatte so lebhaft geträumt, dass ich etwas Neues wagen musste.',
  langeweile: 'Mir war alles zu eintönig geworden.', topform: 'Ich war an dem Tag einfach bestens in Form.',
};

export function initLaune(state, n) {
  n.launeNext ??= Math.floor(state.t / DAY) + Math.floor(rnd(state, 7, LAUNE_MAX));
  n.laune ??= null; n.launeLast ??= null;
}

// Der Anlass: { grund, reason, cause } oder null
function anlass(state, n) {
  const z = n.zwiespalt, ev = (id) => (id != null && findEvent(state, id) ? id : null);
  if (z?.ergebnis === 'reue' && state.t - z.t < 3 * DAY) {
    const r = [...state.events].reverse().find((e) => e.type === 'reue' && e.actor === n.name && state.t - e.t < 4 * DAY);
    return { grund: 'reue', reason: 'bereut eine frühere Entscheidung und will es diesmal anders machen', cause: r?.id ?? null };
  }
  if (n.traum?.feeling && state.t - n.traum.t <= DAY) return { grund: 'traum', reason: 'hat so lebhaft geträumt, dass ein Tag wie jeder andere nicht genügt', cause: null };
  if (n.langeweile >= LANGWEILIG) return { grund: 'langeweile', reason: 'ist des Immergleichen überdrüssig und will etwas ganz anderes', cause: ev(n.langeweileEvent) };
  if (n.form?.wert >= 0.5) return { grund: 'topform', reason: 'hat einen so guten Tag, dass heute etwas Ungewohntes dran ist', cause: ev(n.form.event) };
  return null;
}

// Was ihm am wenigsten ähnlich sieht und gerade möglich ist
function wahl(state, n) {
  const frei = state.npcs.filter((o) => o !== n && !isKind(o));
  const bekannt = frei.filter((o) => { const r = peekRelation(n.rel, o.name); return r.affection >= 10 && r.familiarity >= 10; }).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection);
  const plan = !n.plan && !n.invites?.length && bekannt.length;
  const arten = [];
  if (n.w.social < 1.05 && plan) arten.push(['einladen', bekannt[0]]);
  if (n.w.work >= 1.1 && dayOf(state.t) < 5) arten.push(['freinehmen', null]);
  if (n.money >= 45 && plan) arten.push(['schenken', bekannt[bekannt.length > 1 ? 1 : 0]]);
  if (plan) arten.push(['einladen', bekannt[0]]);
  arten.push(['ausflug', null]);
  return arten[0];
}

export function launeDaily(state, n) {
  const day = Math.floor(state.t / DAY);
  if (n.laune && state.t >= n.laune.bis) n.laune = null;
  if (day < n.launeNext || isKind(n) || n.gesund?.krank || n.laune) return;
  const a = anlass(state, n); if (!a) return;
  const [art, ziel] = wahl(state, n), ich = TEXT[art](ziel?.name), text = DRITTE[art] ?? ich;
  let cause = a.cause;
  if (cause == null) cause = emit(state, { type: 'anwandlung', actor: n.name, reason: a.reason, text: `${n.name} spürt eine Anwandlung` });
  const id = emit(state, { type: 'laune', actor: n.name, about: ziel?.name ?? null, cause, reason: a.reason, text: `${n.name} beschließt spontan, ${text}` });
  n.laune = { art, grund: a.grund, t: state.t, bis: state.t + DAY, event: id, ziel: ziel?.name ?? null, gesehen: false };
  n.launeLast = { t: state.t, art, grund: a.grund, reason: a.reason, text, ich, ziel: ziel?.name ?? null, event: id, told: [] };
  n.launeNext = day + Math.floor(rnd(state, LAUNE_MIN, LAUNE_MAX));
  if (art === 'einladen' || art === 'schenken') {
    const kind = art === 'einladen' ? 'treffen' : 'geschenk', reason = art === 'einladen' ? `will ${ziel.name} spontan treffen` : `will ${ziel.name} spontan eine Freude machen`;
    n.plan = makePlan(state, n, { kind, target: ziel.name, reason });
    if (kind === 'geschenk') (n.giftAt ??= {})[ziel.name] = state.t;
    const vid = emit(state, { type: 'vorhaben', actor: n.name, about: ziel.name, cause: id, reason, text: `${n.name} nimmt sich vor, ${kind === 'treffen' ? `${ziel.name} einzuladen` : `${ziel.name} etwas zu schenken`}` });
    n.plan.events.push({ type: 'vorhaben', id: vid });
  }
  addEpisode(n.mem, { t: state.t, who: ziel ? [ziel.name] : [], kind: 'laune', feeling: 12, importance: 4, event: id, text: `Ich habe spontan beschlossen, ${ich}. ${WARUM[a.grund]}` });
  m2stat(state, 'laune'); m2sub(state, 'launeArt', art); m2sub(state, 'launeGrund', a.grund);
}

// Nutzenwerte: der freie Tag und der Ausflug (nur am Tag der Laune)
export function launeScores(state, n, s) {
  const l = n.laune; if (!l || state.t >= l.bis) return false;
  const h = hourOf(state.t); let an = false;
  if (l.art === 'freinehmen' && h >= 7 && h < 17) { if (s.work > 0) s.work *= 0.1; s.relax = (s.relax ?? 0) + 0.75; an = true; }
  if (l.art === 'ausflug' && h >= 9 && h < 18) { s.relax = (s.relax ?? 0) + 0.75; an = true; }
  return an;
}

// Stündlich: Andere sehen die Laune und sind überrascht (ihre Vermutung über die Person gerät ins Wanken)
export function launeStunde(state, n) {
  const l = n.laune; if (!l || l.gesehen || !n.arrived || n.action === 'sleep' || state.t - l.t < 6 * 60) return;
  const zeugen = state.npcs.filter((o) => o !== n && o.arrived && o.action !== 'sleep' && dist(o, n) < 110);
  if (!zeugen.length) return;
  l.gesehen = true;
  for (const o of zeugen) {
    beobachte(state, o, n, { will: 'ueberraschung' });
    const g = guess(o, n.name); g.sicher = Math.max(0, g.sicher - 0.3);
    if (o === zeugen[0]) addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'ueberraschung', feeling: 3, importance: 3, event: l.event, text: `${n.name} hat mich überrascht: ${n.launeLast?.text ?? 'etwas Ungewohntes'}.` });
    m2stat(state, 'ueberrascht');
  }
}

export function describeLaune(state, n) {
  const l = n.launeLast;
  if (!l) return ['Noch keine spontane Laune.'];
  return [`Vor ${Math.max(0, Math.floor((state.t - l.t) / DAY))} Tagen spontan beschlossen, ${l.text}`, `Grund: ${n.name} ${l.reason}`];
}
