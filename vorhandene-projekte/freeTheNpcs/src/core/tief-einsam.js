// Tiefe des Erlebens (Etappe 16): Einsamkeit und Außenseiter, behutsam. Das Außenseiter-Gefühl über den Freundeskreis (m3-kreis.js, Einbeziehen) gab es schon; neu ist die
// allgemeine Einsamkeit mit ihren Gründen (schwieriger Charakter, schlechter Ruf, Zuzug, Trauer, ungewöhnlicher Rhythmus), ihre Folgen (das Gefühl Einsamkeit hält an, Groll auf das
// Dorf wird vermerkt), Auswege (eine Einladung von jemandem, der es will) und das gewählte Alleinsein: wer gern allein ist, bekommt weder ein Ereignis noch Hilfe.
// Einsam heißt hier: keine Freunde, oder kaum Freunde und kaum Anschluss, seit Tagen. Das Dorf als Ganzes: wie viele aufgefangen wurden, hängt davon ab, ob jemand es wollte. Zufall nur über festen Hash.
import { emit, findEvent } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { isKind, erwachsen } from './leben.js';
import { chronotyp } from './tief-rhythmus.js';
import { h, tn, tagVon, sortiert, lebendig, merke, tiefStat, npcByName, STELL, DAY } from './tief-basis.js';

const E = STELL.einsam;
const alleinGern = (n) => (n.w?.social ?? 1) < E.gewaehltSozial || /Einzelgänger|zurückgezogen/i.test(`${n.trait ?? ''}`);
const warm = (n) => !!n.curious || (n.forgive ?? 1) >= 1.5 || /gutmütig|gesellig|verspielt/.test(n.trait ?? '');
// Zahl der Freunde und der Menschen mit Kontakt in den letzten Tagen
export function kontakt(state, n) {
  let freunde = 0, nah = 0;
  for (const name of Object.keys(n.rel ?? {})) {
    const r = n.rel[name]; if (name === 'Du') continue;
    if (r.affection >= E.naehe) freunde++;
    if ((r.lastContact ?? -Infinity) >= state.t - E.kontaktTage * DAY && r.affection > -10) nah++;
  }
  return { freunde, nah };
}
export function gruende(state, n) {
  const g = [], c = tn(n), rf = state.ruf?.[n.name];
  if ((n.grudge ?? 1) >= 1.5) g.push('schwieriger Charakter');
  if (rf && Math.min(...Object.values(rf).filter((v) => typeof v === 'number'), 0) <= -25) g.push('schlechter Ruf');
  if (c.zz != null && tagVon(state) - c.zz <= 45) g.push('Zuzug');
  if ((n.feelings?.trauer ?? 0) >= 25) g.push('Trauer');
  const typen = state.npcs.filter((o) => lebendig(o) && !isKind(o)).map(chronotyp), eigen = chronotyp(n);
  if (eigen !== 'mittel' && typen.filter((x) => x === eigen).length <= 1) g.push('ungewöhnlicher Rhythmus');
  return g;
}
// Einmal pro Nacht
export function einsamNacht(state) {
  const V = state.tief, tag = tagVon(state);
  for (const n of state.npcs) if (!V.bekannt.includes(n.name)) { V.bekannt.push(n.name); if (!isKind(n)) tn(n).zz = tag; }
  for (const n of sortiert(state)) {
    if (!lebendig(n) || !erwachsen(n)) continue;
    const c = tn(n), k = kontakt(state, n), einsam = k.freunde === 0 || (k.freunde <= E.freunde && (n.m3?.au ?? 0) >= E.aussenAb); // keine Freunde, oder kaum Freunde und kaum Anschluss (Außenseiter-Gefühl aus m3-kreis.js)
    c.eT = einsam ? (c.eT ?? 0) + 1 : 0;
    if (c.ein) { // schon einsam: Folgen, Auswege, Ende
      stir(n, 'einsamkeit', 4, { about: null, why: 'seit Tagen kaum Kontakt', t: state.t });
      if (!c.ein.groll && (n.grudge ?? 1) >= 1.2 && tag - c.ein.tag >= 20) { c.ein.groll = true; tiefStat(state, 'groll'); }
      if (!einsam && k.freunde > E.freunde) { ende(state, n, c); continue; }
      if (tag - (c.einlT ?? -99) >= 7) einladung(state, n, c, tag);
    } else if (c.eT >= E.tage && tag - (c.enT ?? -99) >= E.pause) {
      if (alleinGern(n)) { c.allein = true; continue; } // gewähltes Alleinsein: kein Leiden, keine Rettung
      const g = gruende(state, n), grund = g[0] ?? 'wenig Gelegenheit, jemanden näher kennenzulernen';
      const id = emit(state, { type: 'tief-einsam', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat kaum Freunde und seit Tagen kaum Anschluss (${grund}); das Bedürfnis nach Gesellschaft bleibt unerfüllt`, text: `${n.name} ist seit Tagen allein und vermisst Gesellschaft` });
      c.ein = { tag, grund: g.length ? g : [grund], ev: id, groll: false };
      merke(state, V.ein, { ev: id, wer: n.name, tag, gruende: c.ein.grund }, 8); tiefStat(state, 'einsam');
    }
  }
}
function einladung(state, n, c, tag) {
  const helfer = sortiert(state).find((a) => a !== n && lebendig(a) && erwachsen(a) && !tn(a).ein && warm(a) && !a.plan && peekRelation(a.rel, n.name).affection >= -5 && peekRelation(a.rel, n.name).familiarity >= 0 && h(state, 'einl', tag, a.name, n.name) < E.einladung);
  c.einlT = tag; if (!helfer) return;
  const id = emit(state, { type: 'tief-einladung', actor: helfer.name, about: n.name, cause: findEvent(state, c.ein.ev) ? c.ein.ev : null, reason: `hat bemerkt, dass ${n.name} seit Tagen allein ist, und lädt ${n.name} ein, ein Stück des Tages zusammen zu verbringen`, text: `${helfer.name} lädt ${n.name} ein` });
  adjust(n.rel, helfer.name, { affection: 3, trust: 1.5, familiarity: 3 }, state.t); adjust(helfer.rel, n.name, { affection: 1, familiarity: 3 }, state.t);
  relieve(n, 'einsamkeit', 0.6); stir(n, 'dankbarkeit', 8, { about: helfer.name, why: `wurde von ${helfer.name} eingeladen`, t: state.t });
  c.ein.hilfe = helfer.name; merke(state, state.tief.hilfe, { ev: id, wer: helfer.name, fuer: n.name, tag }, 8); tiefStat(state, 'einladung');
}
function ende(state, n, c) {
  const e = c.ein, tag = tagVon(state), durch = e.hilfe ? `durch die Einladung von ${e.hilfe}` : 'aus eigener Kraft';
  emit(state, { type: 'tief-einsam-ende', actor: n.name, about: e.hilfe ?? null, cause: findEvent(state, e.ev) ? e.ev : null, reason: `hat wieder Anschluss gefunden, ${durch}, nach ${tag - e.tag} Tagen`, text: `${n.name} ist nicht mehr allein` });
  c.enT = tag; c.ein = null; tiefStat(state, e.hilfe ? 'aufgefangen' : 'selbst-gefunden');
}
// Abfrage: wer ist einsam (mit Gründen), wer allein gern, wie das Dorf damit umgeht (nur lesen)
export function einsamkeit(state) {
  const l = sortiert(state).filter((n) => !isKind(n) && lebendig(n));
  const einsam = l.filter((n) => n.tief?.ein).map((n) => ({ bewohner: n.name, seitTag: n.tief.ein.tag, gruende: [...n.tief.ein.grund], grollAufDasDorf: !!n.tief.ein.groll, geholfenVon: n.tief.ein.hilfe ?? null }));
  const st = state.tief?.st ?? {};
  return { einsam, alleinGern: l.filter((n) => n.tief?.allein && !n.tief?.ein).map((n) => n.name), aufgefangen: st.aufgefangen ?? 0, ausEigenerKraft: st['selbst-gefunden'] ?? 0, einladungen: st.einladung ?? 0, auffangquote: (st.aufgefangen ?? 0) + (st['selbst-gefunden'] ?? 0) + einsam.length ? Math.round(100 * (st.aufgefangen ?? 0) / ((st.aufgefangen ?? 0) + (st['selbst-gefunden'] ?? 0) + einsam.length)) : null };
}
export const describeEinsam = (state, n) => (n.tief?.ein ? [`Einsam seit Tag ${n.tief.ein.tag}: ${n.tief.ein.grund.join(', ')}${n.tief.ein.groll ? ' (Groll auf das Dorf)' : ''}`] : n.tief?.allein ? ['Ist gern allein und möchte nicht gerettet werden.'] : []);
void npcByName;
