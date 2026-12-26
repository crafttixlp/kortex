// Kinder: Kinderwunsch, Geburt, Aufwachsen (Eltern als erste Vorbilder), Jugend und Erwachsenwerden.
// Rein; Zufall nur über withX. Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { getRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel, TOPICS } from './influence.js';
import { learn, strongest, findLesson } from './learning.js';
import { living, START_FOLLOWER, RITUAL_MIN } from './glaube.js';
import { adoptionScore, ADOPT_MIN } from './bekehrung.js';
import { DAY, lebenStat, jahrTage, erwachsen, isKind, phase, elternVon, kinderVon, freeHomes, MAX_BIRTH, MAX_VILLAGERS } from './leben.js';
import { loveOf } from './liebe.js';
import { umzug, kinderwunschEnde } from './paar.js';
import { buildNpc, addVillager, freierName, blendColor, KINDER_NAMEN } from './bewohner.js';

export const ZUSAMMEN_MIN = 8 * DAY, GELD_MIN = 100, WUNSCH_MIN = 0.5, ZUSTIMMUNG_MIN = 0.4, WUNSCH_PAUSE = 10 * DAY, TRAGEZEIT = 0.75, PFLEGE_BIS = 6;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const avg = (a, b) => (a + b) / 2;
const frag = (n) => `${n.trait ?? ''}`.split(', ').filter((f) => f && !/(in|er)$/.test(f));

// ---------- Wunsch nach einem Kind: aus Liebe, Geselligkeit, Stimmung, Polster und Vorbildern ----------
export function kinderlust(state, x, y) {
  const model = x.vorbild && npcNamed(state, x.vorbild);
  return 0.2 + 0.2 * clamp((x.attitudes?.geselligkeit ?? 0) / 100, -1, 1) + 0.35 * clamp((loveOf(x, y) - 60) / 40, 0, 1) + 0.1 * clamp((x.mood ?? 0) / 100, -1, 1)
    + 0.12 * (model && (model.kinder ?? []).length ? 1 : 0) + 0.1 * clamp((x.money - 60) / 200, 0, 1);
}
// Darf dieses Paar überhaupt ein Kind wollen? (Zusammenleben, Alter, Geld, Platz im Dorf)
export function kinderFaehig(state, p, a, b) {
  return p.zusammen != null && state.t - p.zusammen >= ZUSAMMEN_MIN && erwachsen(a) && erwachsen(b) && phase(a) !== 'alt' && phase(b) !== 'alt'
    && a.money + b.money >= GELD_MIN && state.npcs.length < MAX_BIRTH && !p.kind && state.t - (p.kwAt ?? -Infinity) >= WUNSCH_PAUSE;
}

export function kindDaily(state, aged) {
  withX(state, () => {
    for (const { n, before, after } of aged) {
      if (before === 'kind' && after === 'jugend') { lebenStat(state, 'jugend'); addEpisode(n.mem, { t: state.t, who: [], kind: 'lebensabschnitt', feeling: 20, text: 'Ich bin jetzt kein Kind mehr und darf kleine Jobs übernehmen.' }); }
      if (before === 'jugend' && after === 'erwachsen') werdeErwachsen(state, n);
    }
    for (const p of [...state.paare]) wunschOderGeburt(state, p);
    for (const c of state.npcs.filter((n) => isKind(n) || phase(n) === 'jugend')) aufwachsen(state, c);
  });
}

function wunschOderGeburt(state, p) {
  const a = npcNamed(state, p.a), b = npcNamed(state, p.b);
  if (!a || !b) return;
  if (p.kind) { // Geburt zur Zeit
    if (state.t < p.kind.due) return;
    if (state.npcs.length >= MAX_BIRTH) { if (state.t > p.kind.due + 30 * DAY) { kinderwunschEnde(state, p, (npcNamed(state, p.kind.actor) ?? a).name, (npcNamed(state, p.kind.actor) === b ? a : b).name, 'im Dorf ist kein Platz für ein weiteres Kind'); p.kind = null; } return; } // ohne Platz im Dorf wird nicht geboren
    return geburt(state, p, a, b);
  }
  if (!kinderFaehig(state, p, a, b) || rnd(state, 0, 1) > 0.3) return;
  const [x, y] = kinderlust(state, a, b) >= kinderlust(state, b, a) ? [a, b] : [b, a], lx = kinderlust(state, x, y), ly = kinderlust(state, y, x);
  if (lx < WUNSCH_MIN) return;
  p.kwAt = state.t;
  if (ly < ZUSTIMMUNG_MIN) { // der andere ist noch nicht so weit: es bleibt bei einem Gespräch
    for (const [u, v] of [[x, y], [y, x]]) addEpisode(u.mem, { t: state.t, who: [v.name], kind: 'kinderwunsch', feeling: u === x ? -10 : 0, text: u === x ? `Ich wünsche mir ein Kind mit ${v.name}, aber ${v.name} ist noch nicht so weit.` : `${x.name} wünscht sich ein Kind, ich bin noch nicht so weit.` });
    lebenStat(state, 'kinderwunschNein');
    return;
  }
  const id = emit(state, { type: 'kinderwunsch', actor: x.name, about: y.name, cause: p.eventId, reason: `liebt ${y.name}, lebt mit ${y.name} zusammen und wünscht sich ein Kind; das Geld reicht (zusammen ${Math.round(a.money + b.money)} €)`, text: `${x.name} und ${y.name} wünschen sich ein Kind` });
  p.kind = { actor: x.name, eventId: id, due: state.t + TRAGEZEIT * jahrTage(state) * DAY }; lebenStat(state, 'kinderwuensche');
  for (const [u, v] of [[x, y], [y, x]]) { stir(u, 'freude', 35, { about: v.name, why: 'wünscht sich ein Kind', t: state.t }); addEpisode(u.mem, { t: state.t, who: [v.name], kind: 'kinderwunsch', feeling: 50, importance: 7, event: id, text: `${x.name} und ich wünschen uns ein Kind.` }); }
}

function geburt(state, p, a, b) {
  const child = makeChild(state, a, b);
  const actor = npcNamed(state, p.kind.actor) ?? a;
  if (!child) { kinderwunschEnde(state, p, actor.name, (actor === b ? a : b).name, 'im Dorf ist kein Platz oder Name für ein weiteres Kind'); p.kind = null; return; }
  const id = emit(state, { type: 'geburt', actor: actor.name, about: child.name, cause: p.kind.eventId, reason: 'hat sich ein Kind gewünscht', text: `${a.name} und ${b.name} bekommen ein Kind: ${child.name}` });
  p.kind = null; p.kwAt = state.t; lebenStat(state, 'geburten');
  for (const x of [a, b]) { stir(x, 'freude', 60, { about: child.name, why: 'hat ein Kind bekommen', t: state.t }); stir(x, 'stolz', 40, { about: child.name, why: 'hat ein Kind bekommen', t: state.t }); feel(x, 20, 'hat ein Kind bekommen', state.t);
    addEpisode(x.mem, { t: state.t, who: [child.name, x === a ? b.name : a.name], kind: 'geburt', feeling: 90, importance: 10, event: id, text: `${child.name} ist geboren, das Kind von ${a.name} und ${b.name}.` }); }
  return id;
}

// ---------- Ein Kind entsteht: Name, Farbe, Charakter aus beiden Eltern; Haltungen als Mittel der Eltern plus Streuung ----------
export function makeChild(state, a, b) {
  if (state.npcs.length >= MAX_VILLAGERS) return null;
  const name = freierName(state, KINDER_NAMEN);
  if (!name) return null;
  const w = {};
  for (const k of ['eat', 'sleep', 'work', 'social', 'relax']) {
    const lo = Math.min(a.w[k], b.w[k]), hi = Math.max(a.w[k], b.w[k]);
    w[k] = Math.round(clamp(avg(a.w[k], b.w[k]) + rnd(state, -0.12, 0.12), Math.max(0.3, lo - 0.12), Math.min(2, hi + 0.12)) * 100) / 100;
  }
  const fa = frag(a), fb = frag(b), parts = [fa[0] ?? 'aufgeweckt', fb.find((f) => f !== fa[0]) ?? fa[1] ?? 'neugierig'];
  const def = { name, col: blendColor(state, a.col, b.col), trait: parts.join(', '), w, wake: clamp(Math.round(avg(a.wake ?? 7, b.wake ?? 7) + rnd(state, -1, 1)), 6, 9),
    grudge: clamp(avg(a.grudge ?? 1, b.grudge ?? 1) + rnd(state, -0.1, 0.1), 0.8, 2), forgive: clamp(avg(a.forgive ?? 1, b.forgive ?? 1) + rnd(state, -0.1, 0.1), 0.8, 2) };
  if ((a.curious || b.curious) && rnd(state, 0, 1) < 0.5) def.curious = true;
  const day = Math.floor(state.t / DAY), n = buildNpc(state, def, { home: a.home, age: 0, geburtstag: day % jahrTage(state), needs: { hunger: 80, energy: 80 } });
  n.attitudes = Object.fromEntries(TOPICS.map((t) => [t.id, Math.round(clamp(avg(a.attitudes?.[t.id] ?? 0, b.attitudes?.[t.id] ?? 0) + rnd(state, -12, 12), -100, 100))]));
  n.attitudes0 = { ...n.attitudes }; n.mood = 0; n.moodLog = []; n.influences = []; n.vorbild = a.name; n.vorbildAt = state.t; n.trotzAt = {};
  n.eltern = [a.name, b.name];
  for (const s of new Set([...kinderVon(state, a), ...kinderVon(state, b)])) { setBond(state, n, s, 45); setBond(state, s, n, 45); } // Geschwister
  for (const p of [a, b]) { p.kinder.push(n.name); setBond(state, n, p, 70); setBond(state, p, n, 70); }
  addVillager(state, n);
  return n;
}
function setBond(state, x, y, v) { Object.assign(getRelation(x.rel, y.name), { affection: v, trust: Math.max(40, v - 15), familiarity: v, lastContact: state.t, since: state.t }); }

// ---------- Aufwachsen: Lehren werden erzählt, der Glaube der Eltern prägt ----------
function aufwachsen(state, c) {
  const parents = elternVon(state, c), day = Math.floor(state.t / DAY);
  if (!parents.length) return;
  if (day % 7 === c.id % 7) { // einmal pro Woche erzählt ein Elternteil eine seiner starken Lehren (ohne Ereignis)
    const par = parents[day % parents.length], l = strongest(par, 3).find((x) => Math.abs(x.weight) >= 0.4 && !findLesson(c, x.kind, x.key));
    if (l && (c.age ?? 0) >= 2) { const r = learn(c, { kind: l.kind, key: l.key, good: l.weight > 0, t: state.t, source: null }); r.lesson.told = par.name; lebenStat(state, 'lehrenErzaehlt'); }
  }
  if ((c.age ?? 0) >= 6 && day % 5 === c.id % 5) { // Glaube: wie üblich, mit Bonus, wenn ein Elternteil Anhänger ist
    for (const b of living(state)) {
      const par = parents.find((p) => (b.followers[p.name] ?? 0) >= RITUAL_MIN);
      if (!par || b.followers[c.name] != null || c.glaube.skeptic[b.id]) continue;
      if (adoptionScore(state, c, par, b) + 0.2 + rnd(state, -0.05, 0.05) >= ADOPT_MIN) { b.followers[c.name] = START_FOLLOWER; b.last[c.name] = state.t; c.glaube.ever = true; lebenStat(state, 'glaubeKind'); }
    }
  }
}

// ---------- Erwachsen werden: eigenes Haus, wenn eines frei ist ----------
export function werdeErwachsen(state, n) {
  const id = emit(state, { type: 'erwachsen', actor: n.name, reason: 'ist jetzt erwachsen und steht auf eigenen Füßen', text: `${n.name} ist jetzt erwachsen` });
  lebenStat(state, 'erwachsen');
  addEpisode(n.mem, { t: state.t, who: [], kind: 'lebensabschnitt', feeling: 40, importance: 7, event: id, text: 'Ich bin jetzt erwachsen und stehe auf eigenen Füßen.' });
  const free = freeHomes(state)[0];
  if (free != null) umzug(state, n, free, null, 'will auf eigenen Füßen stehen und zieht ins freie Haus', id);
  return id;
}

// ---------- Fürsorge: ein Elternteil ist in der Nähe, solange das Kind klein ist ----------
export function careBonus(state, n) {
  const out = [];
  for (const c of kinderVon(state, n)) {
    if ((c.age ?? 0) >= PFLEGE_BIS || !c.arrived || !['eat', 'relax', 'social'].includes(c.action)) continue;
    const ps = elternVon(state, c), carer = ps[Math.floor(state.t / DAY) % ps.length];
    if (carer === n && n.action !== 'sleep') out.push({ action: c.action, v: 0.45, with: c.name });
  }
  return out;
}
