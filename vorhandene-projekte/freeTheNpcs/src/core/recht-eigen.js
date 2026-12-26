// Eigene Dorfregeln (nur mit state.settings.eigensinn = 'an'; ohne den Schalter geschieht hier nichts und es entsteht kein Feld).
// Neben den festen Regelarten (recht.js) erfinden die Bewohner Regeln aus dem, was sie selbst erleben: Wer wiederholt von derselben
// Tätigkeit am selben Ort zur selben Tageszeit gestört wird (und darunter messbar leidet), merkt sich das als Muster. Ab genug Tagen
// mit diesem Erlebnis entsteht ein Vorschlag „Kein Musizieren am Marktplatz nachts“. Abstimmung, Verstoß, Strafe und Aufheben laufen
// über die vorhandenen Wege (abstimmung.js, verstoss.js). Kein Zufall; der Zustand ist reines JSON mit festen Obergrenzen.
import { PLACES, HOMES, hourOf } from './world.js';
import { activity } from './hobbies.js';
import { peekRelation } from './relations.js';
import { withX } from './util.js';
import { lebt } from './welt-basis.js';
import { KIND_PAUSE, REJECT_PAUSE, activeRule, activeRules } from './recht.js'; // nur zur Laufzeit gebraucht (recht.js importiert dieses Modul)

const DAY = 1440, WINDOW = 30 * DAY; // wie in recht.js

export const eigenAn = (state) => state.settings?.eigensinn === 'an';
export const EIGEN_NEED = 2, MUSTER_MAX = 6, TUT_MAX = 6, TS_MAX = 6, EIGEN_MAX = 8, EIGEN_FRIST = 40 * DAY;
// Wie weit eine Störung trägt (Pixel): Musik weiter als Plaudern
const WEITE = { social: 150, musizieren: 220 }, weite = (tat) => WEITE[tat] ?? 170;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mal = (c) => (c === 2 ? 'zweimal' : `${c}-mal`);

// Orte, Tageszeiten, Tätigkeiten
export const ORT_LABEL = { platz: 'am Marktplatz', park: 'im Park', baeckerei: 'an der Bäckerei', buero: 'am Büro', haeuser: 'bei den Häusern' };
export const ZEIT_LABEL = { nachts: 'nachts', morgens: 'morgens', tags: 'tagsüber', abends: 'abends' };
export const zeitVon = (h) => (h >= 22 || h < 6 ? 'nachts' : h < 10 ? 'morgens' : h < 18 ? 'tags' : 'abends');
export function ortVon(p) {
  for (const [id, q] of Object.entries(PLACES)) if (p.x >= q.x - 20 && p.x <= q.x + q.w + 20 && p.y >= q.y - 20 && p.y <= q.y + q.h + 30) return id;
  return HOMES.some((h) => p.x >= h.x - 30 && p.x <= h.x + h.w + 30 && p.y >= h.y - 30 && p.y <= h.y + h.h + 30) ? 'haeuser' : null;
}
const LEISE = new Set(['lesen', 'zeichnen', 'angeln', 'spazieren', 'gaertnern', 'backen']);
// Was jemand gerade Störendes tut: Plaudern oder eine Tätigkeit, die nicht leise ist
export function tatVon(o) {
  if (o.action === 'social') return 'social';
  if (o.action === 'hobby' && o.doing && !LEISE.has(o.doing)) return o.doing;
  return null;
}
export const tatLabel = (state, tat) => (tat === 'social' ? 'Plaudern' : activity(tat, state)?.label ?? 'Lärmen');
export const eigenKind = (tat, ort, zeit) => `eigen-${tat}-${ort}-${zeit}`;
export const isEigen = (kind) => typeof kind === 'string' && kind.startsWith('eigen-');
function parse(kind) {
  const p = kind.slice(6).split('-'), zeit = p.pop(), ort = p.pop();
  return { tat: p.join('-'), ort, zeit };
}

// ---------- Die Regelart als Daten (reines JSON im Zustand) und als Beschreibung wie eine feste Art ----------
export function eigenDaten(state, tat, ort, zeit) {
  const t = tatLabel(state, tat), o = ORT_LABEL[ort] ?? 'im Dorf', z = ZEIT_LABEL[zeit] ?? '';
  return { tat, ort, zeit, label: `Kein ${t} ${o} ${z}`, beschluss: `${z[0].toUpperCase()}${z.slice(1)} ist ${o} kein ${t} erlaubt`, sanction: zeit === 'nachts' || zeit === 'morgens' ? 'busse' : 'entschuldigung',
    stoert: `${z} ${o} durch ${t}`, used: state.t };
}
// Wie RULE_KINDS[kind]: label, beschluss, need, att, sanction, why(c); dazu eigen: true und die Bestandteile
export function eigenArt(state, kind) {
  if (!isEigen(kind)) return undefined;
  const d = state.recht?.eigen?.[kind] ?? (() => { const p = parse(kind); return eigenDaten(state, p.tat, p.ort, p.zeit); })();
  return { label: d.label, beschluss: d.beschluss, need: EIGEN_NEED, log: null, att: ['geselligkeit', -1], sanction: d.sanction, eigen: true, tat: d.tat, ort: d.ort, zeit: d.zeit,
    why: (c) => `wurde in den letzten 30 Tagen ${mal(c)} ${d.stoert} gestört und will, dass das dort aufhört` };
}

// ---------- Muster: eigene Erlebnisse (je Bewohner höchstens 6, je Muster höchstens 6 Tage, Verfall nach 30 Tagen) ----------
const dayKey = (t) => Math.floor((t - 6 * 60) / DAY);
const frisch = (state, ts) => ts.filter((t) => state.t - t < WINDOW);
function merke(list, max, tat, ort, zeit, t) {
  let m = list.find((x) => x.tat === tat && x.ort === ort && x.zeit === zeit);
  if (!m) {
    if (list.length >= max) list.splice(list.reduce((bi, x, i, a) => ((x.ts.at(-1) ?? 0) < (a[bi].ts.at(-1) ?? 0) ? i : bi), 0), 1);
    list.push((m = { tat, ort, zeit, ts: [] }));
  }
  if (m.ts.length && dayKey(m.ts.at(-1)) === dayKey(t)) return null; // je Tag zählt es einmal
  m.ts.push(t); if (m.ts.length > TS_MAX) m.ts.shift();
  return m;
}
export const musterCount = (state, n, tat, ort, zeit) => frisch(state, n.recht?.muster?.find((x) => x.tat === tat && x.ort === ort && x.zeit === zeit)?.ts ?? []).length;
const tutCount = (state, n, tat, ort, zeit) => frisch(state, n.recht?.tut?.find((x) => x.tat === tat && x.ort === ort && x.zeit === zeit)?.ts ?? []).length;

// Trifft es den Bewohner messbar? Er ruht, schläft, arbeitet oder ist in etwas Leises vertieft, und das Bedürfnis dazu leidet;
// oder er kann den Störer ohnehin nicht leiden. Gute Freunde nehmen es hin.
const RUHIG = ['sleep', 'relax', 'work'];
export function getroffen(n, o) {
  if (!lebt(n) || !n.arrived || n === o) return false;
  if (!(RUHIG.includes(n.action) || (n.action === 'hobby' && LEISE.has(n.doing)))) return false;
  const aff = peekRelation(n.rel, o.name).affection, nd = n.needs ?? {};
  if (aff >= 50) return false;
  const leidet = n.action === 'sleep' ? nd.energy < 85 : n.action === 'relax' ? nd.energy < 70 || nd.fun < 60 : n.action === 'work' ? nd.energy < 60 || nd.fun < 45 : nd.fun < 70;
  return leidet || aff < -10;
}

// ---------- Einmal pro Spielstunde: Störungen merken, Verstöße gegen eigene Regeln erkennen ----------
// record = recordViolation aus verstoss.js (als Argument, damit sich die Module nicht im Kreis laden)
export function eigenStunde(state, record) {
  if (!eigenAn(state)) return;
  const zeit = zeitVon(hourOf(state.t)), key = dayKey(state.t);
  for (const o of state.npcs) {
    if (!lebt(o) || !o.arrived || !o.recht) continue;
    const tat = tatVon(o), ort = tat && ortVon(o);
    if (!ort) continue;
    merke((o.recht.tut ??= []), TUT_MAX, tat, ort, zeit, state.t);
    const opfer = state.npcs.filter((n) => n.recht && Math.hypot(n.x - o.x, n.y - o.y) < weite(tat) && getroffen(n, o)).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y) || (a.name < b.name ? -1 : 1));
    for (const n of opfer) { const m = merke((n.recht.muster ??= []), MUSTER_MAX, tat, ort, zeit, state.t); if (m) { m.ev = o.lastActionEvent ?? null; m.von = [o.name, ...(m.von ?? []).filter((x) => x !== o.name)].slice(0, 3); } }
    const kind = eigenKind(tat, ort, zeit);
    if (!activeRule(state, kind) || (o.recht.eigenTag ??= {})[kind] === key) continue;
    o.recht.eigenTag[kind] = key;
    const t = tatLabel(state, tat), harmed = opfer[0] ?? null;
    withX(state, () => record(state, { kind, offender: o, harmed, cause: o.lastActionEvent ?? null,
      reason: tat === 'social' ? `sucht ${ORT_LABEL[ort]} Gesellschaft (Kontakte ${Math.round(o.needs?.social ?? 0)}), obwohl dort ${ZEIT_LABEL[zeit]} kein Plaudern erlaubt ist` : `will ${t} (Spaß ${Math.round(o.needs?.fun ?? 0)}) und macht es ${ORT_LABEL[ort]} ${ZEIT_LABEL[zeit]}, obwohl es dort verboten ist` }));
  }
}

// ---------- Vorschläge aus eigenen Mustern (recht.js ruft das in proposalWish) ----------
export function eigenWuensche(state, n) {
  if (!eigenAn(state)) return [];
  const out = [];
  for (const m of n.recht?.muster ?? []) {
    const c = frisch(state, m.ts).length;
    if (c >= EIGEN_NEED && ORT_LABEL[m.ort]) out.push({ kind: eigenKind(m.tat, m.ort, m.zeit), log: m, count: c, cause: m.ev ?? null });
  }
  return out;
}
// Bei einem Vorschlag wird die Art im Zustand festgehalten (höchstens EIGEN_MAX; die am längsten unbenutzte, nicht gebrauchte fällt weg)
export function eigenEintragen(state, kind) {
  if (!isEigen(kind)) return;
  const r = state.recht, e = (r.eigen ??= {});
  if (e[kind]) { e[kind].used = state.t; return; }
  const p = parse(kind); e[kind] = eigenDaten(state, p.tat, p.ort, p.zeit);
  aufraeumen(state, true, kind);
}
// Wie sehr eine eigene Regel jemanden betrifft: eigene Störungen dafür, eigenes Tun dagegen
export function eigenAffected(state, n, kind) {
  const k = eigenArt(state, kind); if (!k) return 0;
  return clamp(Math.min(1, musterCount(state, n, k.tat, k.ort, k.zeit) / EIGEN_NEED) - 0.8 * Math.min(1, tutCount(state, n, k.tat, k.ort, k.zeit) / 3), -1, 1);
}
// Nutzenwert: eine gültige eigene Regel dämpft genau diese Tätigkeit zu dieser Zeit an diesem Ort
const ORT_HANDLUNG = { social: 'platz', relax: 'park', eat: 'baeckerei', work: 'buero', sleep: 'haeuser' };
export function eigenBias(state, n, k, h, treue) {
  if (!eigenAn(state) || (k !== 'social' && k !== 'hobby')) return 0;
  const tat = k === 'social' ? 'social' : n.doing ?? n.hobbyPick, zeit = zeitVon(h);
  if (!tat) return 0;
  const ort = k === 'social' ? 'platz' : ORT_HANDLUNG[activity(tat, state)?.place] ?? null, kind = ort && eigenKind(tat, ort, zeit);
  return kind && activeRule(state, kind) ? -0.25 * treue(kind) : 0;
}

// ---------- Nachts aufräumen ----------
function gebraucht(state) {
  const r = state.recht, u = new Set(activeRules(state).map((x) => x.kind));
  for (const p of r.proposals) if (['offen', 'ladung'].includes(p.status)) u.add(p.kind);
  for (const c of r.cases) if (c.status === 'offen') u.add(c.kind);
  return u;
}
function aufraeumen(state, nurCap = false, halten = null) {
  const r = state.recht, e = r.eigen ?? {}, u = gebraucht(state);
  if (halten) u.add(halten);
  for (const k of Object.keys(e)) if (u.has(k)) e[k].used = state.t;
  if (!nurCap) for (const k of Object.keys(e)) if (!u.has(k) && state.t - e[k].used > EIGEN_FRIST) delete e[k];
  const frei = Object.keys(e).filter((k) => !u.has(k)).sort((a, b) => e[a].used - e[b].used || (a < b ? -1 : 1));
  while (Object.keys(e).length > EIGEN_MAX && frei.length) delete e[frei.shift()];
}
export function eigenTidy(state) {
  if (!eigenAn(state) || !state.recht) return;
  const r = state.recht;
  if (r.eigen) aufraeumen(state);
  const pause = Math.max(KIND_PAUSE, REJECT_PAUSE);
  for (const m of [r.lastKind, r.rejected]) for (const k of Object.keys(m ?? {})) if (isEigen(k) && !r.eigen?.[k] && state.t - m[k] >= pause) delete m[k];
  const aktiv = new Set(activeRules(state).map((x) => x.kind));
  for (const n of state.npcs) {
    const R = n.recht; if (!R) continue;
    for (const f of ['muster', 'tut']) if (R[f]) { for (const m of R[f]) m.ts = frisch(state, m.ts); R[f] = R[f].filter((m) => m.ts.length); }
    if (R.eigenTag) for (const k of Object.keys(R.eigenTag)) if (!aktiv.has(k)) delete R.eigenTag[k];
  }
}
