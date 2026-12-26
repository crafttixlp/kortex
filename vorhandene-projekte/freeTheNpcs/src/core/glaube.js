// Glaube: Bewohner deuten auffällige Häufungen in ihren stärksten Erlebnissen als mehr als Zufall und bilden eigene Dorfglauben.
// Nur erfundene Volksweisheiten über Orte, Zeiten, Tätigkeiten und Dinge. Rein; Zufall nur über rng.js. Importiert bewusst nicht sim.js.
import { emit, findEvent } from './events.js';
import { addEpisode } from './memory.js';
import { relieve } from './inner.js';

export const DAY = 1440, MAX_BELIEFS = 3, STRONG = 30, WINDOW = 30 * DAY, NEED_COUNT = 3, GLAUBE_MIN = 0.5;
export const START_FOUNDER = 60, START_FOLLOWER = 30, FIT = 6, CONTRADICT = 8, DROP_BELOW = 10, RITUAL_MIN = 40, DECAY = 1;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const cap = (s) => s[0].toUpperCase() + s.slice(1), low = (s) => s[0].toLowerCase() + s.slice(1);
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export const initGlaubeVillager = (n) => { n.glaube ??= { founded: false, scanId: 0, rit: {}, ever: false, skeptic: {}, pitched: {} }; };
export function initGlaube(state) { state.glaube ??= { beliefs: [], history: [], seq: 0 }; state.glaubeStats ??= {}; state.npcs.forEach(initGlaubeVillager); }
export function glaubeStat(state, key, n = 1) { const st = (state.glaubeStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

// ---------- Umstände einer Erinnerung ----------
const PLACE_OF = { relax: 'Park', social: 'Marktplatz', eat: 'Bäckerei', work: 'Büro', sleep: 'Zuhause' };
const TUN = { fest: 'Fest', treffen: 'Treffen', geschenk: 'Geschenk', tausch: 'Tausch', verkauf: 'Verkauf', arbeit: 'Arbeit', leihe: 'Leihe', rueckzahlung: 'Leihe', hobby: 'Hobby', koennen: 'Hobby' };
const ITEMS = ['Brot', 'Kuchen', 'Brezel', 'Fisch', 'Blumen', 'Gemüse', 'Zeichnung'];
const PLACE = { Teich: ['Der Teich', 'am Teich'], Park: ['Der Park', 'im Park'], Marktplatz: ['Der Marktplatz', 'am Marktplatz'], Bäckerei: ['Die Bäckerei', 'in der Bäckerei'], Büro: ['Das Büro', 'im Büro'], Zuhause: ['Das Zuhause', 'zu Hause'] };
const TIME = { Morgen: ['morgens', 6, 11], Abend: ['abends', 17, 22], Nacht: ['nachts', 22, 30] };
const TUN_VERB = { Fest: 'ein Fest feiert', Treffen: 'sich mit anderen trifft', Geschenk: 'etwas verschenkt', Tausch: 'etwas tauscht', Verkauf: 'etwas verkauft', Arbeit: 'fleißig arbeitet', Leihe: 'Geld verleiht', Hobby: 'ein Hobby pflegt' };
const TUN_WHERE = { Fest: 'beim Fest', Treffen: 'bei Verabredungen', Geschenk: 'beim Schenken', Tausch: 'beim Tauschen', Verkauf: 'beim Verkaufen', Arbeit: 'bei der Arbeit', Leihe: 'beim Leihen', Hobby: 'beim Hobby' };
const DING_VERB = { Brot: 'Brot teilt', Kuchen: 'Kuchen teilt', Brezel: 'Brezeln teilt', Fisch: 'Fisch fängt', Blumen: 'Blumen schenkt', Gemüse: 'Gemüse zieht', Zeichnung: 'Zeichnungen malt' };
export const KINDS = { ort: Object.keys(PLACE), zeit: Object.keys(TIME), tun: Object.keys(TUN_VERB), ding: ITEMS };

export function circumstances(ep) {
  const out = [], h = (ep.t / 60) % 24;
  if (PLACE_OF[ep.place]) out.push({ kind: 'ort', key: ep.place === 'relax' && /Angel|angel/.test(ep.text) ? 'Teich' : PLACE_OF[ep.place] });
  const z = Object.entries(TIME).find(([, [, a, b]]) => (h >= a && h < b) || (b > 24 && h < b - 24));
  if (z) out.push({ kind: 'zeit', key: z[0] });
  if (TUN[ep.kind]) out.push({ kind: 'tun', key: TUN[ep.kind] });
  for (const it of ITEMS) if (ep.text.includes(it)) out.push({ kind: 'ding', key: it });
  return out;
}
const SKIP = ['gespraech', 'gemeinsame-zeit', 'tagesnotiz', 'ritual', 'andacht'];
export const striking = (ep, t) => Math.abs(ep.feeling) >= STRONG && !SKIP.includes(ep.kind) && ep.source === 'selbst' && t - ep.t < WINDOW;
export const matches = (ep, c) => circumstances(ep).some((x) => x.kind === c.kind && x.key === c.key);

// Dasselbe Umstand in mindestens drei starken Erlebnissen gleichen Vorzeichens: { circ, sign, eps } oder null
export function detectPattern(state, n, skip = []) {
  const groups = new Map();
  for (const ep of n.mem.episodes) {
    if (!striking(ep, state.t)) continue;
    for (const c of circumstances(ep)) {
      const k = `${Math.sign(ep.feeling)}|${c.kind}|${c.key}`, g = groups.get(k) ?? { circ: c, sign: Math.sign(ep.feeling), eps: [], sum: 0 };
      g.eps.push(ep); g.sum += Math.abs(ep.feeling); groups.set(k, g);
    }
  }
  const ok = [...groups.values()].filter((g) => g.eps.length >= NEED_COUNT && !skip.some((s) => s.kind === g.circ.kind && s.key === g.circ.key && s.sign === g.sign));
  return ok.sort((a, b) => b.eps.length - a.eps.length || b.sum - a.sum)[0] ?? null;
}

// Neigung zum Glauben 0..1: neugierig, bedrückt oder dankbar, offen für Erzähltes; wer Erzählern misstraut, glaubt weniger (keine Zufallszahl)
export function glaubensneigung(n) {
  const f = n.feelings ?? {}, sk = Math.max(0, ...(n.lessons ?? []).filter((l) => l.kind === 'tratsch').map((l) => -l.weight));
  return clamp(0.3 + (n.curious ? 0.25 : 0) + 0.3 * clamp(Math.max(f.trauer ?? 0, f.angst ?? 0, f.dankbarkeit ?? 0) / 60, 0, 1) + 0.1 * clamp((n.attitudes?.tratsch ?? 0) / 100, -1, 1) - 0.35 * sk, 0, 1);
}

// ---------- Namen und Sprüche aus Bausteinen (ohne Pronomen und ohne Religion) ----------
const SAY = {
  ort: { glück: [(a) => `${a[0]} bringt Glück.`, (a) => `Wer ${a[1]} verweilt, dem gelingt der Tag.`, (a) => `${cap(a[1])} lächelt das Glück.`], unglück: [(a) => `${cap(a[1])} geht alles schief.`, (a) => `${a[0]} bringt Pech.`, (a) => `Wer ${a[1]} zu lange bleibt, den holt das Pech ein.`] },
  zeit: { glück: [(a) => `${cap(a)} gelingt alles.`, (a) => `Wer ${a} etwas beginnt, hat Glück.`, (a) => `${cap(a)} lacht das Glück.`], unglück: [(a) => `${cap(a)} geht alles schief.`, (a) => `Wer ${a} etwas wagt, zahlt dafür.`, (a) => `${cap(a)} lauert das Pech.`] },
  verb: { glück: [(v) => `Wer ${v}, hat einen guten Tag.`, (v) => `Wer ${v}, dem lächelt das Glück.`, (v) => `Wer ${v}, hat Glück im ganzen Dorf.`], unglück: [(v) => `Wer ${v}, bekommt bald Ärger.`, (v) => `Wer ${v}, bezahlt es teuer.`, (v) => `Wer ${v}, den holt das Pech ein.`] },
};
export const arg = (c) => (c.kind === 'ort' ? PLACE[c.key] : c.kind === 'zeit' ? TIME[c.key][0] : c.kind === 'tun' ? TUN_VERB[c.key] : DING_VERB[c.key]);
export const whereOf = (c) => (c.kind === 'ort' ? PLACE[c.key][1] : c.kind === 'zeit' ? TIME[c.key][0] : c.kind === 'tun' ? TUN_WHERE[c.key] : `mit ${c.key}`);
const SIGN = { 1: 'glück', '-1': 'unglück' };
export function beliefName(c, sign) {
  const g = sign > 0 ? 'Glück' : 'Pech';
  return c.kind === 'ort' ? `${g} ${PLACE[c.key][1]}` : `${c.key}${g.toLowerCase()}`;
}
export function beliefSaying(c, sign, seed) {
  const list = SAY[c.kind === 'ort' || c.kind === 'zeit' ? c.kind : 'verb'][SIGN[sign]];
  return list[hash(`${seed}|${c.kind}|${c.key}`) % list.length](arg(c));
}
// "der Teich Glück bringt", "abends alles schiefgeht": der Nebensatz nach "dass"
export function claimOf(b) {
  const c = b.circumstance, pos = b.sign === 'glück', g = pos ? 'Glück' : 'Pech';
  if (c.kind === 'ort') return `${low(PLACE[c.key][0])} ${g} bringt`;
  if (c.kind === 'zeit') return `${TIME[c.key][0]} ${pos ? 'alles gelingt' : 'alles schiefgeht'}`;
  return `es ${g} bringt, wenn man ${arg(c)}`;
}
const ORT_ACTION = { Teich: 'relax', Park: 'relax', Marktplatz: 'social', Bäckerei: 'eat', Büro: 'work', Zuhause: 'relax' };
const WO = { relax: 'im Park', social: 'am Marktplatz', eat: 'in der Bäckerei', work: 'im Büro' };
export function ritualOf(c, sign) {
  if (c.kind === 'ort') { const a = sign > 0 ? ORT_ACTION[c.key] : 'relax'; return { action: a, place: sign > 0 && c.key === 'Teich' ? 'am Teich' : WO[a], hours: [10, 18] }; }
  if (c.kind === 'zeit') return { action: 'relax', place: WO.relax, hours: sign > 0 ? [TIME[c.key][1], Math.min(24, TIME[c.key][2])] : [10, 17] };
  if (c.kind === 'tun') return { action: 'social', place: WO.social, hours: [12, 20] };
  return { action: 'eat', place: WO.eat, hours: [8, 19] };
}
export const TIMES = { 2: 'zweimal', 3: 'dreimal', 4: 'viermal', 5: 'fünfmal' };

// ---------- Gründen ----------
export const living = (state) => state.glaube.beliefs;
export const beliefById = (state, id) => state.glaube.beliefs.find((b) => b.id === id) ?? null;
export const followsAny = (state, n) => living(state).filter((b) => b.followers[n.name] != null);

export function foundBelief(state, n, pat) {
  const g = state.glaube, c = pat.circ, last = pat.eps.map((e) => e.event).filter((x) => x != null).at(-1) ?? null;
  const b = { id: ++g.seq, founder: n.name, since: state.t, circumstance: { kind: c.kind, key: c.key }, sign: SIGN[pat.sign], name: beliefName(c, pat.sign), saying: beliefSaying(c, pat.sign, n.name), ritual: ritualOf(c, pat.sign), followers: { [n.name]: START_FOUNDER }, eventId: null, last: {} };
  const t = pat.eps.length, times = TIMES[t] ?? `${t}-mal`;
  b.sign = pat.sign > 0 ? 'glück' : 'unglück';
  b.eventId = emit(state, { type: 'glaube', actor: n.name, cause: last, reason: `hat ${times} ${whereOf(c)} etwas ${pat.sign > 0 ? 'Schönes' : 'Schlimmes'} erlebt und sieht darin kein Zufall`, text: `${n.name} glaubt jetzt fest daran, dass ${claimOf(b)}: „${b.saying}“` });
  findEvent(state, b.eventId).keep = true;
  g.beliefs.push(b); n.glaube.founded = true; n.glaube.ever = true; glaubeStat(state, 'gegruendet');
  return b;
}

// ---------- Konviktion ----------
export const convictionWord = (c) => (c < 40 ? 'zweifelnd' : c < 75 ? 'überzeugt' : 'fest überzeugt');
export function describeGlaube(state, n) {
  const own = followsAny(state, n);
  if (!own.length) return ['Glaubt an nichts Besonderes.'];
  return own.map((b) => `Glaube: „${b.saying}“ (${convictionWord(b.followers[n.name])})`);
}
export const villageGlaube = (state) => living(state).map((b) => ({ id: b.id, name: b.name, saying: b.saying, followers: Object.keys(b.followers), founder: b.founder }));

function die(state, b) {
  const ev = findEvent(state, b.eventId); if (ev) delete ev.keep;
  state.glaube.beliefs = state.glaube.beliefs.filter((x) => x !== b);
  state.glaube.history.push({ ...b, died: state.t, followers: { ...b.followers } }); glaubeStat(state, 'gestorben');
}
// Jemand lässt den Glauben fallen; der Grund ist wahr (Erlebnis, Gespräch oder lange nichts Bestätigendes)
export function dropFollower(state, n, b, reason) {
  delete b.followers[n.name];
  emit(state, { type: 'abkehr', actor: n.name, cause: b.eventId, reason, text: `${n.name} glaubt nicht mehr daran, dass ${claimOf(b)}` });
  glaubeStat(state, 'abkehr');
  if (!Object.keys(b.followers).length) die(state, b);
}
// Bestätigung wächst mit Abstand zu 100 (je fester, desto zäher), Widerspruch wirkt voll
export const bump = (state, n, b, d, now) => { const c = b.followers[n.name]; if (c == null) return; b.followers[n.name] = clamp(c + (d > 0 ? d * (1 - c / 100) : d), 0, 100); if (d > 0) b.last[n.name] = now; };

// Einmal pro Nacht: Erlebnisse bestätigen oder widerlegen, ohne Bestätigung verblasst die Überzeugung, wer neu bemerkt, gründet.
export function glaubeDaily(state) {
  for (const n of state.npcs) {
    const gl = n.glaube, fresh = n.mem.episodes.filter((e) => e.id > gl.scanId && striking(e, state.t));
    gl.scanId = n.mem.nextId - 1;
    for (const b of [...followsAny(state, n)]) {
      let fit = 0, bad = null;
      for (const ep of fresh) if (matches(ep, b.circumstance)) { if (Math.sign(ep.feeling) === (b.sign === 'glück' ? 1 : -1)) fit++; else bad = bad ?? ep; }
      if (fit) bump(state, n, b, Math.min(2, fit) * FIT, state.t);
      if (bad) b.followers[n.name] = Math.max(0, b.followers[n.name] - CONTRADICT * Math.min(2, fresh.filter((e) => matches(e, b.circumstance) && Math.sign(e.feeling) !== (b.sign === 'glück' ? 1 : -1)).length));
      if (!fit) b.followers[n.name] -= DECAY; // ohne Bestätigung verblasst die Überzeugung langsam
      if (b.followers[n.name] < DROP_BELOW) dropFollower(state, n, b, bad ? `hat ${whereOf(b.circumstance)} wieder ${b.sign === 'glück' ? 'Schlimmes' : 'Schönes'} erlebt und zweifelt daran` : 'hat schon lange nichts mehr erlebt, was dafür spricht');
    }
    if (!gl.founded && living(state).length < MAX_BELIEFS && glaubensneigung(n) >= GLAUBE_MIN) {
      const pat = detectPattern(state, n, living(state).map((b) => ({ ...b.circumstance, sign: b.sign === 'glück' ? 1 : -1 })));
      if (pat) foundBelief(state, n, pat);
    }
  }
}

// ---------- Wirkung auf Entscheidungen ----------
const IT_ACTION = { Brot: 'eat', Kuchen: 'eat', Brezel: 'eat' };
function actionsOf(c, hour) {
  if (c.kind === 'ort') return c.key === 'Zuhause' ? [] : [ORT_ACTION[c.key]];
  if (c.kind === 'zeit') { const [, a, b] = TIME[c.key]; return (hour >= a && hour < b) || (b > 24 && hour < b - 24) ? ['social', 'relax'] : []; }
  if (c.kind === 'tun') return [c.key === 'Arbeit' ? 'work' : c.key === 'Hobby' ? 'hobby' : 'social'];
  return [IT_ACTION[c.key] ?? 'hobby'];
}
const today = (t) => Math.floor(t / DAY);
export const ritualDue = (n, b, t) => (b.followers[n.name] ?? 0) >= RITUAL_MIN && !(n.glaube.rit[b.id]?.day === today(t) && n.glaube.rit[b.id].done);
// Kleine Verschiebung des Nutzenwerts: hin zum Glück-Umstand, weg vom Pech-Umstand (höchstens 0,08 × Überzeugung), dazu ein Zug zum Ritual
export function glaubeBias(state, n, action, hour) {
  if (!state.glaube?.beliefs.length || (action === 'sleep')) return 0;
  let v = 0;
  for (const b of state.glaube.beliefs) {
    const c = b.followers[n.name];
    if (c == null) continue;
    if (actionsOf(b.circumstance, hour).includes(action) && !(action === 'eat' && b.sign !== 'glück' && n.needs.hunger < 40)) v += 0.08 * (c / 100) * (b.sign === 'glück' ? 1 : -1);
    if (c >= RITUAL_MIN && action === b.ritual.action && hour >= b.ritual.hours[0] && hour < b.ritual.hours[1] && ritualDue(n, b, state.t)) v += 0.05 * (c / 100);
  }
  return v;
}

// Ein Ritual: kurz an dem Ort verweilen (30 Minuten, höchstens einmal am Tag), lindert Trauer und Angst um 20 %.
export function stepGlaube(state) {
  if (!state.glaube?.beliefs.length) return;
  const hour = (state.t / 60) % 24;
  for (const n of state.npcs) {
    if (!n.arrived) continue;
    for (const b of followsAny(state, n)) {
      const r = b.ritual, c = b.followers[n.name];
      if (c < RITUAL_MIN || n.action !== r.action || hour < r.hours[0] || hour >= r.hours[1]) continue;
      const rec = n.glaube.rit[b.id] = n.glaube.rit[b.id]?.day === today(state.t) ? n.glaube.rit[b.id] : { day: today(state.t), min: 0, done: false };
      if (rec.done || ++rec.min < 30) continue;
      rec.done = true; glaubeStat(state, 'rituale');
      relieve(n, 'trauer', 0.2); relieve(n, 'angst', 0.2); n.mood = clamp((n.mood ?? 0) + 3, -100, 100);
      addEpisode(n.mem, { t: state.t, place: r.action, kind: 'ritual', feeling: 12, text: `Ich habe ${r.place} einen Moment innegehalten: ${b.saying}` });
      if (!n.glaube.ritEv?.[b.id] && findEvent(state, b.eventId)) { // nur mit auffindbarer Ursache (das Protokoll ist begrenzt)
        (n.glaube.ritEv ??= {})[b.id] = true; emit(state, { type: 'ritual', actor: n.name, cause: b.eventId, reason: `ist überzeugt, dass ${claimOf(b)}, und hält ${r.place} einen Moment inne`, text: `${n.name} hält ${r.place} einen Moment inne` }); }
    }
  }
}
