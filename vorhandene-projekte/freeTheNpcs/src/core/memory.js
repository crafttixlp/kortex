// Gedächtnis eines Dorfbewohners: Erlebnisse (Episoden) und Wissen über andere. Gelernte Lektionen liegen nicht hier, sondern in n.lessons (lessons.js).
// Alles ist reines JSON; Zeit t in Spielminuten (1 Tag = 1440).
const DAY = 1440;

export const IMPORTANCE = {
  gruss: 1, plaudern: 2, 'gemeinsame-zeit': 2, lob: 4, hilfe: 6, entschuldigung: 6,
  beleidigung: 6, rempler: 6, streit: 6, geruecht: 4,
  'versprechen-gehalten': 7, 'versprechen-gebrochen': 8, tagesnotiz: 3, fest: 7, tausch: 4, koennen: 4,
};

// Obergrenze der Erinnerungen: gilt immer, nicht nur nachts (eine Tagesnotiz kommt beim Verdichten dazu, deshalb +1; condense schafft dafür vorher Platz).
// Tagesnotizen sind vor dem Verblassen geschützt, aber selbst gedeckelt: nur die jüngsten bleiben. Wissen über andere ist ebenfalls gedeckelt.
export const MAX_EPISODES = 200, MAX_NOW = MAX_EPISODES + 1, MAX_NOTIZEN = 20, MAX_KNOWLEDGE = 60;
const isProtected = (e) => e.importance >= 9 || e.kind === 'tagesnotiz' || e.kern === true; // kern: Kernerinnerung (v1-erinnerung.js)

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const defaultCertainty = (source) => (source === 'selbst' ? 100 : 60);

export function createMemory() {
  return { episodes: [], knowledge: [], nextId: 1 }; // (alte Stände dürfen noch ein leeres lessons tragen, es wird nicht gelesen)
}

export function importanceFor(kind, feeling) {
  const f = Math.abs(feeling || 0);
  const base = IMPORTANCE[kind] ?? 3;
  return clamp(base + (f >= 40 ? 1 : 0) + (f >= 70 ? 1 : 0), 1, 10);
}

export function addEpisode(mem, { t, place = null, who = [], text, kind, feeling = 0, importance, source = 'selbst', certainty, event = null, topics = [], dim = null } = {}) {
  if (!text) throw new Error('Episode ohne Text');
  if (!kind) throw new Error('Episode ohne Art');
  if (!Number.isFinite(t)) throw new Error('Episode ohne gültige Zeit');
  const fe = clamp(feeling, -100, 100);
  const ep = {
    id: mem.nextId++, t, place, who: [...who], text, kind, feeling: fe,
    importance: importance ?? importanceFor(kind, fe),
    source, certainty: clamp(certainty ?? defaultCertainty(source), 0, 100),
    strength: 100, event, topics: [...topics], lastRecalled: null,
    ...(dim ? { dim } : {}), // Ruf-Dimension, falls davon im Dorf erzählt werden kann (village.js)
  };
  mem.episodes.push(ep);
  while (mem.episodes.length > MAX_NOW) { // Grenze hält von selbst: das schwächste ungeschützte Erlebnis geht (nachts wird daraus eine Notiz)
    let w = null;
    for (const e of mem.episodes) if (e !== ep && !isProtected(e) && (w === null || e.strength < w.strength || (e.strength === w.strength && (e.t < w.t || (e.t === w.t && e.id < w.id))))) w = e;
    if (w === null) break;
    mem.episodes.splice(mem.episodes.indexOf(w), 1);
  }
  return ep;
}

export function recall(mem, query, t, limit = 6) {
  const who = query.who == null ? [] : [].concat(query.who);
  const topics = query.topics || [];
  const hasCriteria = who.length > 0 || !!query.place || topics.length > 0 || !!query.kind;
  const scored = [];
  for (const ep of mem.episodes) {
    let rel = 0;
    for (const w of who) if (ep.who.includes(w)) rel += 3;
    if (query.place && ep.place === query.place) rel += 2;
    for (const tp of topics) if (ep.topics.includes(tp)) rel += 2;
    if (query.kind && ep.kind === query.kind) rel += 1;
    if (hasCriteria && rel <= 0) continue;
    const age = Math.max(0, (t - ep.t) / DAY);
    scored.push({ ep, score: rel + ep.importance * 0.4 + 3 / (1 + age) + ep.strength / 50 });
  }
  scored.sort((a, b) => b.score - a.score || b.ep.t - a.ep.t || b.ep.id - a.ep.id);
  const result = scored.slice(0, limit).map((s) => s.ep);
  for (const ep of result) {
    ep.strength = Math.min(100, ep.strength + 5);
    ep.lastRecalled = t;
  }
  return result;
}

export function decay(mem, days, forgetFactor = 1) {
  for (const ep of mem.episodes) {
    if (ep.importance >= 9 || ep.kern) continue;
    ep.strength = Math.max(0, ep.strength - (10 - ep.importance) * 1.5 * forgetFactor * days);
  }
}

// Nur die jüngsten Tagesnotizen bleiben (ältere werden verworfen, es gibt keine Wochennotizen)
function kuerzeNotizen(mem) {
  const notes = mem.episodes.filter((e) => e.kind === 'tagesnotiz');
  if (notes.length <= MAX_NOTIZEN) return;
  const weg = new Set(notes.sort((a, b) => b.t - a.t || b.id - a.id).slice(MAX_NOTIZEN));
  mem.episodes = mem.episodes.filter((e) => !weg.has(e));
}

export function condense(mem, t, { threshold = 15, maxEpisodes = MAX_EPISODES } = {}) {
  kuerzeNotizen(mem);
  const protectedEp = isProtected;
  const removed = new Set(mem.episodes.filter((e) => !protectedEp(e) && e.strength < threshold));
  let left = mem.episodes.length - removed.size;
  if (left + (removed.size > 0 ? 1 : 0) > maxEpisodes) { // die neue Tagesnotiz braucht noch einen Platz
    const weakest = mem.episodes.filter((e) => !protectedEp(e) && !removed.has(e))
      .sort((a, b) => a.strength - b.strength || a.t - b.t || a.id - b.id);
    for (const e of weakest) {
      if (left <= maxEpisodes - 1) break;
      removed.add(e);
      left--;
    }
  }
  if (removed.size === 0) return 0;
  const gone = mem.episodes.filter((e) => removed.has(e));
  mem.episodes = mem.episodes.filter((e) => !removed.has(e));
  const counts = new Map();
  for (const e of gone) for (const w of e.who) counts.set(w, (counts.get(w) || 0) + 1);
  const who = [...counts.keys()];
  const top = who.reduce((best, w) => (best === null || counts.get(w) > counts.get(best) ? w : best), null);
  const n = gone.length;
  const count = n === 1 ? '1 Erlebnis' : `${n} Erlebnisse`;
  addEpisode(mem, {
    t, who, kind: 'tagesnotiz', importance: 3, topics: [],
    feeling: Math.round(gone.reduce((s, e) => s + e.feeling, 0) / n),
    text: top === null ? `Verblasst: ${count}.` : `Verblasst: ${count}, vor allem mit ${top}.`,
  });
  kuerzeNotizen(mem);
  return n;
}

export function learnFact(mem, { about, fact, source = 'selbst', certainty, t, dim = null, sign = 0 } = {}) {
  if (!about) throw new Error('Wissen ohne Gegenstand');
  if (!fact) throw new Error('Wissen ohne Inhalt');
  const c = clamp(certainty ?? defaultCertainty(source), 0, 100);
  const old = mem.knowledge.find((k) => k.about === about && k.fact === fact);
  if (old) {
    if (c > old.certainty) Object.assign(old, { certainty: c, source, t });
    return old;
  }
  const entry = { id: mem.nextId++, about, fact, source, certainty: c, t, ...(dim ? { dim, sign } : {}) };
  mem.knowledge.push(entry);
  while (mem.knowledge.length > MAX_KNOWLEDGE) { // das am längsten nicht bestätigte Wissen geht zuerst
    let w = null;
    for (const k of mem.knowledge) if (k !== entry && (w === null || (k.t ?? 0) < (w.t ?? 0) || ((k.t ?? 0) === (w.t ?? 0) && k.id < w.id))) w = k;
    mem.knowledge.splice(mem.knowledge.indexOf(w), 1);
  }
  return entry;
}

export function factsAbout(mem, about) {
  return mem.knowledge.filter((k) => k.about === about).sort((a, b) => b.certainty - a.certainty || a.id - b.id);
}

export function feelingAbout(mem, who) {
  let sum = 0, weight = 0;
  for (const ep of mem.episodes) {
    if (!ep.who.includes(who)) continue;
    const w = ep.strength * ep.importance;
    sum += ep.feeling * w;
    weight += w;
  }
  return weight > 0 ? Math.round(sum / weight) : 0;
}
