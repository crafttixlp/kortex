// Kleine Eigenheiten, Langeweile und Verlegenheit. Jeder Bewohner hat 2 bis 3 Eigenheiten aus dem Katalog (marotten-katalog.js),
// jede mit einer echten kleinen Wirkung. Andere bemerken sie mit der Zeit (n.kenntMarotte[name]) und finden sie liebenswert oder lästig.
// Langeweile (n.langeweile 0..100) und Verlegenheit (n.peinlich) sind eigene Zustände dieses Moduls. Zufall nur über withX.
import { rnd, pick } from './rng.js';
import { emit } from './events.js';
import { say } from './util.js';
import { dayOf, hourOf, dist } from './world.js';
import { adjust, compatibility, peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { activePlan, SHARED_ACTIONS } from './plans.js';
import { holds } from './village.js';
import { DAY, clamp, m2stat, wirkt, mx } from './m2-basis.js';
import { MAROTTEN, MAROTTE, SAMMELN } from './marotten-katalog.js';

export const hat = (n, id) => !!n.marotten?.some((q) => q.id === id);
export const marotteOf = (n, id) => n.marotten?.find((q) => q.id === id) ?? null;
export const LANGWEILIG = 60, FREIZEIT = ['relax', 'social', 'hobby'];

// Zwei bis drei Eigenheiten: Frühaufsteher und Langschläfer folgen der Aufstehzeit, der Rest wird gelost
export function assignMarotten(state, n) {
  const ids = [];
  const add = (id) => { const m = MAROTTE[id]; if (m && !ids.includes(id) && !ids.some((x) => m.gegen?.includes(x) || MAROTTE[x].gegen?.includes(id))) ids.push(id); };
  if ((n.wake ?? 8) <= 6) add('fruehvogel'); else if ((n.wake ?? 8) >= 9) add('nachteule');
  const ziel = rnd(state, 0, 1) < 0.35 ? 3 : 2;
  for (let i = 0; ids.length < ziel && i < 40; i++) add(pick(state, MAROTTEN).id);
  n.marotten = ids.map((id) => ({ id, ...param(state, id) }));
}
function param(state, id) {
  if (id === 'unpuenktlich') return { min: Math.round(rnd(state, 6, 18)) };
  if (id === 'sammler') return { item: pick(state, SAMMELN) };
  if (id === 'erzaehler') return { geschichte: Math.floor(rnd(state, 0, 4)) % 4 };
  if (id === 'aberglaeubisch') return { tag: Math.floor(rnd(state, 0, 7)) % 7 };
  return {};
}
export function initMarotten(state, n) {
  if (!n.marotten) assignMarotten(state, n);
  n.kenntMarotte ??= {}; n.langeweile ??= 0; n.peinlich ??= null; n.m2 ??= {}; n.m2.tagH ??= {};
}

// Leistung bei der Arbeit: ordentliche Leute arbeiten etwas sorgfältiger
export const marottenLeistung = (n) => (hat(n, 'ordentlich') ? 1.01 : 1);

// ---------- Nutzenwerte (verändert s; gibt zurück, welche Eigenheiten verändert haben und welche bei einer Verschiebung der Entscheidung zählen) ----------
export function marottenScores(state, n, s) {
  const h = hourOf(state.t), starke = [], leise = [], night = h >= 22 || h < (n.wake ?? 7);
  const q = (id) => marotteOf(n, id);
  let m;
  if ((m = q('unpuenktlich'))) {
    const p = activePlan(state, n);
    if (p && p.owner !== n.name && s[p.place] > 0 && state.t < p.at + m.min) { s[p.place] = Math.max(0, s[p.place] - 0.55); starke.push('unpuenktlich'); }
  }
  if (q('traeumer') && n.arrived && FREIZEIT.includes(n.action) && s[n.action] > 0) { s[n.action] += 0.1; leise.push('traeumer'); }
  if (q('plappermaul') && s.social > 0 && !night) { s.social += 0.03; leise.push('plappermaul'); }
  if ((m = q('aberglaeubisch')) && dayOf(state.t) === m.tag) { if (s.work > 0) s.work *= 0.92; if (s.social > 0) s.social *= 0.9; starke.push('aberglaeubisch'); }
  if (q('fruehvogel')) { if (h < 11 && s.work > 0) { s.work += 0.05; leise.push('fruehvogel'); } else if (h >= 21 && s.sleep > 0) { s.sleep += 0.01; leise.push('fruehvogel'); } }
  if (q('nachteule') && h >= 18 && h < 24) { if (s.social > 0) s.social += 0.02; if (s.sleep > 0) s.sleep = Math.max(0, s.sleep - 0.12); leise.push('nachteule'); }
  // Verlegenheit: wer dabei war, wird einen Tag lang gemieden
  const pe = n.peinlich;
  if (pe && state.t < pe.bis) {
    for (const k of SHARED_ACTIONS) if (s[k] > 0 && state.npcs.some((o) => o.name === pe.vor && o.arrived && o.action === k)) { s[k] *= 0.4; (hat(n, 'empfindlich') ? starke : leise).push('empfindlich'); }
  }
  // Langeweile: das Immergleiche verliert, etwas anderes lockt
  if (n.langeweile >= LANGWEILIG) {
    const top = n.m2?.gestern;
    if (top && s[top] > 0) { s[top] *= top === 'work' ? 0.85 : 0.6; leise.push('unrastig'); }
    for (const k of FREIZEIT) if (k !== top && s[k] > 0) s[k] += 0.12;
  }
  return { starke, leise };
}

// ---------- Jede Stunde: Summen, Sammeln, Sorgfalt ----------
export function marottenHour(state, n) {
  const arbeit = n.arrived && n.action === 'work';
  if (arbeit && hat(n, 'brummer')) {
    n.needs.fun = Math.min(100, n.needs.fun + 1.2);
    for (const o of state.npcs) if (o !== n && o.arrived && o.action === 'work' && dist(n, o) < 90) feel(o, compatibility(o, n) >= 0.5 ? 1 : -1, `hört ${n.name} bei der Arbeit summen`, state.t);
    if (!n.bubble && rnd(state, 0, 1) < 0.2) say(n, 'Hm hm hmmm …', state, { akt: 'summen' });
    wirkt(state, n, 'brummer');
  }
  if (arbeit && hat(n, 'ordentlich')) wirkt(state, n, 'ordentlich');
  const sa = marotteOf(n, 'sammler');
  if (sa && holds(n, sa.item) > 0) { feel(n, 1.5 * Math.min(2, holds(n, sa.item)), `freut sich über ${sa.item} in der Sammlung`, state.t); wirkt(state, n, 'sammler'); }
  if (hat(n, 'regenfreund') && ['regen', 'sturm'].includes(state.wetter?.art) && n.arrived && ['relax', 'social', 'wander'].includes(n.action)) wirkt(state, n, 'regenfreund');
  if (hat(n, 'unrastig') && n.langeweile >= LANGWEILIG) wirkt(state, n, 'unrastig');
}

// ---------- Jede Nacht: Langeweile ----------
export function marottenDaily(state, n) {
  const m = n.m2, tag = m.tagH ?? {};
  let top = null, v = 0.5;
  for (const k of FREIZEIT) if ((tag[k] ?? 0) > v) { v = tag[k]; top = k; }
  if (top && top === m.gestern) n.langeweile = clamp(n.langeweile + (hat(n, 'unrastig') ? 12 : 6), 0, 100);
  else n.langeweile = clamp(n.langeweile - 15, 0, 100);
  if (top) m.gestern = top;
  m.tagH = {};
  if (n.langeweile >= LANGWEILIG && !m.lwAn) {
    m.lwAn = true; m2stat(state, 'langeweile');
    n.langeweileEvent = emit(state, { type: 'langeweile', actor: n.name, reason: 'ist des Immergleichen überdrüssig und will etwas anderes', text: `${n.name} langweilt sich: immer dasselbe` });
  } else if (n.langeweile < 40) m.lwAn = false;
  if (n.peinlich && state.t >= n.peinlich.bis) n.peinlich = null;
}

// ---------- Verlegenheit ----------
// Wer eine Peinlichkeit erlebt, meidet die Zeugen einen Tag lang (empfindliche Menschen eher und länger)
export function peinlich(state, n, vor, why, cause = null) {
  if (n.peinlich && state.t < n.peinlich.bis) return false;
  const lang = hat(n, 'empfindlich') ? 1.5 : 1;
  n.peinlich = { t: state.t, bis: state.t + DAY * lang, vor, why };
  feel(n, -4 * lang, why, state.t); m2stat(state, 'peinlich');
  const id = emit(state, { type: 'peinlich', actor: n.name, about: vor, cause, reason: why, text: `${n.name} ist verlegen${vor ? ` wegen ${vor}` : ''}` });
  addEpisode(n.mem, { t: state.t, who: vor ? [vor] : [], kind: 'peinlich', feeling: -15, importance: 4, event: id, text: `Das war mir peinlich${vor ? ` vor ${vor}` : ''}.` });
  if (hat(n, 'empfindlich')) wirkt(state, n, 'empfindlich');
  return true;
}

// ---------- Bemerken ----------
// o bemerkt (nach einem Gespräch) eine Eigenheit von x; je nach Passung liebenswert oder lästig
export function bemerke(state, o, x, cause = null) {
  const kennt = (o.kenntMarotte[x.name] ??= {}), neu = (x.marotten ?? []).filter((q) => !(q.id in kennt));
  if (!neu.length) return null;
  const q = neu[0], def = MAROTTE[q.id], comp = compatibility(o, x), r = peekRelation(o.rel, x.name);
  const wert = comp >= 0.55 ? 1 : comp < 0.4 ? -1 : 0;
  kennt[q.id] = wert;
  if (wert) adjust(o.rel, x.name, { affection: wert * 1.5 }, state.t);
  const urteil = wert > 0 ? 'findet das liebenswert' : wert < 0 ? 'findet das lästig' : 'nimmt es gelassen';
  const id = emit(state, { type: 'eigenheit', actor: o.name, about: x.name, cause, reason: `hat bemerkt, ${def.merkt(x.name)}, und ${urteil}`, text: `${o.name} bemerkt an ${x.name}: ${def.name}` });
  const alt = wert ? o.mem.episodes.find((e) => e.kind === 'eigenheit' && e.who[0] === x.name) : null; // pro Person nur eine Erinnerung an ihre Eigenheiten
  if (alt) { alt.feeling = Math.max(-30, Math.min(30, alt.feeling + wert * 4)); alt.event = id; const mehr = ` Außerdem ${def.name}.`; alt.text += mehr; if (alt.wahr) alt.wahr += mehr; alt.strength = Math.max(alt.strength ?? 0, 60); }
  else if (wert) addEpisode(o.mem, { t: state.t, who: [x.name], kind: 'eigenheit', feeling: wert * 8, importance: 3, event: id, text: `${x.name} ${def.name}; ich ${wert > 0 ? 'mag das' : 'finde das lästig'}.` });
  m2stat(state, wert > 0 ? 'bemerktLieb' : wert < 0 ? 'bemerktLaestig' : 'bemerktEgal');
  void r;
  return { q, wert, id };
}

// Zeilen fürs Inspektor-Fenster
export function describeMarotten(state, n) {
  const out = (n.marotten ?? []).map((q) => `${MAROTTE[q.id].name}${q.item ? ` (${q.item})` : ''} – ${MAROTTE[q.id].wirkung}`);
  out.push(`Langeweile ${Math.round(n.langeweile ?? 0)}${n.peinlich && state.t < n.peinlich.bis ? `; verlegen wegen ${n.peinlich.vor ?? 'etwas'}` : ''}`);
  const bem = Object.entries(n.kenntMarotte ?? {}).map(([w, ids]) => `${w}: ${Object.entries(ids).map(([id, v]) => `${MAROTTE[id].name} (${v > 0 ? 'liebenswert' : v < 0 ? 'lästig' : 'egal'})`).join(', ')}`);
  if (bem.length) out.push(`Bemerkt: ${bem.join('; ')}`);
  return out;
}

// Für die Zufallszüge dieses Moduls bei neuen Bewohnern (Zuzug, Geburt) und alten Ständen
export const initMarottenAll = (state) => mx(state, () => state.npcs.forEach((n) => initMarotten(state, n)));
