// Beziehungen: Jeder Bewohner führt zu jeder bekannten Person eine einseitige Beziehung.
// Alles ist reines JSON (Name -> Beziehung), damit der Zustand speicherbar bleibt.
const DAY = 1440;
const MAX_MILESTONES = 20;

export const STAGES = ['feindschaft', 'abneigung', 'fremd', 'bekannt', 'freund', 'enger-freund'];
export const STAGE_LABELS = {
  feindschaft: 'Feindschaft', abneigung: 'Abneigung', fremd: 'Fremde',
  bekannt: 'Bekannte', freund: 'Freunde', 'enger-freund': 'Enge Freunde',
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fresh = () => ({ affection: 0, trust: 30, familiarity: 0, lastContact: null, since: null, milestones: [] });

export function createRelations() {
  return {};
}

// Gibt die Beziehung zurück und legt sie bei Bedarf an.
export function getRelation(rels, other) {
  if (!Object.hasOwn(rels, other)) rels[other] = fresh();
  return rels[other];
}

// Wie getRelation, legt aber nichts an.
export function peekRelation(rels, other) {
  return Object.hasOwn(rels, other) ? rels[other] : fresh();
}

export function stageOf(r) {
  const { affection: a, trust: t, familiarity: f } = r;
  if (a < -60) return 'feindschaft';
  if (a < -25) return 'abneigung';
  if (a >= 70 && t >= 70 && f >= 70) return 'enger-freund';
  if (a >= 40 && t >= 40 && f >= 40) return 'freund';
  if (f >= 10) return 'bekannt';
  return 'fremd';
}

function addMilestone(r, t, from, to) {
  r.milestones.push({ t, from, to });
  if (r.milestones.length > MAX_MILESTONES) r.milestones.splice(0, r.milestones.length - MAX_MILESTONES);
}

export function adjust(rels, other, delta, t, { cap = null } = {}) {
  if (!Number.isFinite(t)) throw new Error('adjust: t muss eine endliche Zahl sein');
  if (!other) throw new Error('adjust: Name fehlt');
  const r = getRelation(rels, other);
  const before = stageOf(r);
  const step = (d) => {
    const v = Number.isFinite(d) ? d : 0;
    return typeof cap === 'number' ? clamp(v, -cap, cap) : v;
  };
  r.affection = clamp(r.affection + step(delta.affection), -100, 100);
  r.trust = clamp(r.trust + step(delta.trust), 0, 100);
  r.familiarity = clamp(r.familiarity + step(delta.familiarity), 0, 100);
  r.lastContact = t;
  if (r.since === null) r.since = t;
  const after = stageOf(r);
  const changed = after !== before;
  if (changed) addMilestone(r, t, before, after);
  return { before, after, changed };
}

// Lässt alle Beziehungen altern; gibt die Stufenwechsel zurück.
export function drift(rels, days, t, { forgive = 1, fade = 1 } = {}) {
  const changes = [];
  for (const other of Object.keys(rels)) {
    const r = rels[other];
    const before = stageOf(r);
    if (r.affection > 0) r.affection = Math.max(0, r.affection - 0.5 * fade * days);
    else if (r.affection < 0) r.affection = Math.min(0, r.affection + 0.2 * forgive * days);
    if (r.lastContact === null || t - r.lastContact > 7 * DAY) {
      r.familiarity = Math.max(0, r.familiarity - 0.1 * days);
    }
    const after = stageOf(r);
    if (after !== before) {
      addMilestone(r, t, before, after);
      changes.push({ other, before, after });
    }
  }
  return changes;
}

// Wie gut zwei Bewohner zueinander passen (0..1), anhand ihrer Bedürfnisgewichte.
export function compatibility(a, b) {
  if (!a || !b || !a.w || !b.w) return 0.5;
  const keys = ['eat', 'sleep', 'work', 'social', 'relax'];
  const d = keys.reduce((s, k) => s + Math.abs(a.w[k] - b.w[k]), 0) / keys.length;
  return clamp(1 - d / 0.8, 0, 1);
}

const namesWhere = (rels, stages, dir) => Object.keys(rels)
  .filter((n) => stages.includes(stageOf(rels[n])))
  .sort((x, y) => dir * (rels[y].affection - rels[x].affection));

export function friendsOf(rels) {
  return namesWhere(rels, ['freund', 'enger-freund'], 1);
}

export function foesOf(rels) {
  return namesWhere(rels, ['abneigung', 'feindschaft'], -1);
}

export function describe(r) {
  let text = STAGE_LABELS[stageOf(r)];
  if (r.trust < 20) text += ', misstrauisch';
  else if (r.trust >= 80) text += ', vertraut blind';
  return text;
}
