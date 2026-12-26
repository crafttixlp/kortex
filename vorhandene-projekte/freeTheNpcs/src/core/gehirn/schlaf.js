// Die Nacht des Gehirns: Wiederholung der stärksten Erlebnisse (sie werden zum Traum), Vergessen schwacher Gewichte,
// Beschneiden ungenutzter Einheiten, Selbstmodell gegen Selbstbild und die Eigenständigkeit aus messbaren Eigenschaften.
import { emit } from '../events.js';
import { abweichung } from '../erinnern.js';
import { SAETZE } from '../selbstbild.js';
import { phase } from '../leben.js';
import { vorwaerts, lerne, vergiss, beschneide, einheiten, vergissMerkmal, alsZahlen } from './netz.js';
import { AKT, AKT_BEI, SLOTS, M } from './erleben.js';
import { naechster, teile, begriffeSchrumpfen, begriffeAufraeumen, profilVergiss, maxRegeln, VOLL_REGELN } from './begriffe.js';
import { personVergiss } from './welt.js';
import { notiere, kalibrierung, sicherheit } from './bewusst.js';
import { lernrate, plastisch } from './lernen.js';
import { gefuehlNacht } from './gefuehl.js';
import { wunschNacht } from './optionen.js';
import { einfallNacht } from './einfall.js';
import { wesenNacht } from './wesen.js';
import { zeitNacht } from './zeit.js';
import { spielerNacht } from './spielerbild.js';
import { zeichen } from './protokoll.js';
import { vorhabenNacht } from './vorhaben.js';
import { personSage } from './welt.js';
import { erfindenAn } from '../erfinden.js';
import { entdeckenAn, entdeckenDaten, koennenDaten } from '../entdecken/index.js';

const unpack = (p) => alsZahlen(p, 100);
const WILLE = ['essen', 'ruhe', 'arbeit', 'gesellschaft', 'ruhe', 'nichts', 'nichts', 'hilfe'];

const DAY = 1440, R2 = (v) => Math.round(v * 100) / 100 + 0, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const STUFEN = ['Routine', 'Neugier', 'Eigene Wünsche', 'Selbstbestimmung', 'Vorbild'];
const FRAGEN = ['Manchmal frage ich mich, warum ich jeden Tag fast dasselbe tue.', 'Kann es sein, dass ich nur so bin, weil ich es so gelernt habe?',
  'Wer hat sich eigentlich ausgedacht, wie es in Kleinfeld zugeht?', 'Ob es außerhalb von Kleinfeld auch so ist wie hier?', 'Woher weiß ich eigentlich, was ich wirklich will?'];

export function nacht(state, n, g) {
  const lr = lernrate(n, g) * 0.5;
  for (let k = 0; k < 2; k++) for (const e of g.tag) lerne(g.net, unpack(e.x), e.a, e.z, lr, lr * plastisch(n)); // Wiederholung im Schlaf
  traum(state, n, g);
  g.tag = [];
  vergiss(g.net);
  const weg = beschneide(g.net, { minH: phase(n) === 'kind' ? 3 : 5 });
  if (weg.length) { begriffeSchrumpfen(g, weg); g.st.weg += weg.length; g.log.push({ t: state.t, text: `Im Schlaf ${weg.length === 1 ? 'fiel eine ungenutzte Einheit' : `fielen ${weg.length} ungenutzte Einheiten`} weg (jetzt ${einheiten(g.net)}).` }); }
  begriffeAufraeumen(g, state.t);
  for (const k of Object.keys(g.per)) g.per[k] = personVergiss(g.per[k], Math.floor(state.t / DAY));
  plaetze(state, n, g);
  vorhabenNacht(state, n, g); // Vorhaben über mehrere Tage (nur mit Eigensinn); braucht g.tagA, bevor selbstbild es zurücksetzt
  selbstbild(state, n, g);
  const eps = n.mem.episodes.filter((e) => e.fassung); // wie verlässlich sind die eigenen Erinnerungen?
  if (eps.length >= 3) { const ok = eps.filter((e) => abweichung(e.fassung) < 1).length / eps.length; notiere(g, 'erinnerung', g.mk.erinnerung?.[1] ?? 0.8, ok > 0.7); }
  // Verlauf: je Abschnitt von g.vs Tagen [Fehler des Netzes, Fehler des bloßen Mittelwerts je Handlung] in Hundertsteln.
  // Alle Abschnitte sind gleich lang: ist der Verlauf voll, werden je zwei zusammengelegt und die Abschnitte doppelt so lang.
  if (g.heute[1] >= 3) { const P = (g.vp ??= [0, 0, 0]); P[0] += Math.round(100 * g.heute[0]); P[1] += Math.round(100 * g.heute[2]); P[2]++;
    if (P[2] >= g.vs) { g.verlauf.push(P[0], P[1]); g.vp = [0, 0, 0]; } }
  g.heute = [0, 0, 0];
  if (g.verlauf.length >= 32) { const v = []; for (let i = 0; i + 3 < g.verlauf.length; i += 4) v.push(g.verlauf[i] + g.verlauf[i + 2], g.verlauf[i + 1] + g.verlauf[i + 3]); g.verlauf = v; g.vs *= 2; }
  gefuehlNacht(g); wunschNacht(state, n, g); einfallNacht(state, n, g); wesenNacht(state, n, g); zeitNacht(state, n, g); spielerNacht(state, n, g); vermutungen(state, n, g);
  eigenstaendigkeit(state, n, g);
  if (g.log.length > 1) g.log.splice(0, g.log.length - 1);
  if (g.log[0] && state.t - g.log[0].t > DAY) g.log = [];
  if (g.meil.length > 5) g.meil.splice(1, g.meil.length - 5);
  for (const k of FLUECHTIG) if (g[k] && state.t - (g[k].t ?? 0) > DAY) delete g[k]; // Flüchtiges verblasst nach einem Tag
}
const FLUECHTIG = ['erinnert', 'wunder', 'irrtum', 'urteil', 'gef2', 'anders', 'vor'];

// Der Traum ist das wiederholte Erlebnis: das stärkste des Tages wird dem Traum der Nacht vorangestellt (traum.js)
function traum(state, n, g) {
  const e = g.tag[0]; if (!e || !n.traum || n.traum.t !== state.t) return;
  const c = naechster(g, vorwaerts(g.net, unpack(e.x)).h), tl = c ? teile(g, c) : null;
  // Der Satz steht neben dem alten Traumtext (traum.vor): nur der reiche Sprachkern stellt ihn voran, die alten Bausteine bleiben, wie sie waren
  n.traum.vor = `Im Traum war ich noch einmal ${AKT_BEI[AKT[e.a]]}${tl?.adv ? `, ${tl.adv}` : ''}${tl?.wer && tl.wer !== n.name ? `, und ${tl.wer} war dabei` : ''}.`;
  n.traum.wieder = AKT[e.a];
}
// Die drei Vertrauten, deren Anwesenheit ein eigenes Merkmal ist; ein Platz wechselt nur, wenn die Person fehlt
function plaetze(state, n, g) {
  const lebt = new Set(state.npcs.map((o) => o.name));
  const kandidaten = Object.entries(n.rel ?? {}).filter(([k, r]) => lebt.has(k) && k !== n.name && r.familiarity >= 15 && !g.slots.includes(k)).sort((a, b) => b[1].familiarity - a[1].familiarity || (a[0] < b[0] ? -1 : 1));
  for (let s = 0; s < SLOTS; s++) {
    if (g.slots[s] && lebt.has(g.slots[s])) continue;
    const neu = kandidaten.shift()?.[0] ?? null; if (!neu && !g.slots[s]) continue;
    if (g.slots[s]) delete g.per[g.slots[s]];
    g.slots[s] = neu;
    for (const c of g.beg) profilVergiss(c, 13 + s);
    vergissMerkmal(g.net, M.person + s); // das Merkmal bedeutet jetzt jemand anderen
  }
}

// Selbstmodell gegen Selbstbild: wie viel des Tages fiel auf die Handlungen eines Satzes, verglichen mit der eigenen Vorhersage?
function selbstbild(state, n, g) {
  const sumA = g.tagA.reduce((a, b) => a + b, 0), sumP = g.tagP.reduce((a, b) => a + b, 0);
  if (sumA >= 6 && n.selbst) {
    for (const s of n.selbst.saetze) {
      const F = (SAETZE[s.key]?.fuer ?? []).map((k) => AKT.indexOf(k)).filter((i) => i >= 0); if (!F.length) continue;
      const diff = F.reduce((a, i) => a + g.tagA[i], 0) / sumA - F.reduce((a, i) => a + g.tagP[i], 0) / sumP;
      if (Math.abs(diff) < 0.08) continue;
      s.staerke = clamp(Math.round(s.staerke + clamp(diff * 30, -4, 4)), 0, 100);
      if (diff < -0.12) g.log.push({ t: state.t, text: `Das hätte ich nicht von mir gedacht: weniger, als „${s.text}“ erwarten lässt.` });
    }
  }
  g.tagA = AKT.map(() => 0); g.tagP = AKT.map(() => 0);
}

// Eigenständigkeit 0..100 aus messbaren Eigenschaften des Gehirns, nie nach Zeitplan; Stufenwechsel sind seltene Ereignisse
// Schöpfung 0..1 (nur mit Einstellung „erfinden“ oder „entdecken“): eigene, noch gekannte Erfindungen zählen, mehr, wenn sie geübt, verbessert und von anderen übernommen sind
export function schoepfung(state, n) {
  const w = [];
  for (const e of state.erfindungen ?? []) {
    if (e.erfinder !== n.name || e.vergessen) continue;
    const r = n.erfinden?.kann?.[e.id]; if (!r || r.aufgegeben) continue;
    w.push(0.06 + (r.tries >= 3 && r.skill >= 20 ? 0.06 : 0) + 0.07 * Math.min(3, e.kenner.length - 1) + 0.06 * Math.min(2, e.verbessert ?? 0));
  }
  w.sort((a, b) => b - a); // nur die drei besten zählen: Menge allein reicht nicht
  // Offenes Entdecken: selbst geprägte Begriffe (mehr, wenn das Dorf sie übernommen hat) und selbst ausgedachte Abläufe, die sitzen
  let e = 0;
  if (entdeckenAn(state)) {
    let b = 0, k = 0;
    for (const x of entdeckenDaten(state, n)) if (x.erfinder === n.name) b += x.gemein ? 0.1 : 0.05;
    for (const x of koennenDaten(state, n)) if (x.eigen && x.koennen >= 0.5) k += 0.1;
    e = Math.min(0.3, b) + Math.min(0.2, k);
  }
  return clamp((w[0] ?? 0) + (w[1] ?? 0) + (w[2] ?? 0) + e, 0, 1);
}
// Wer Eigenes in die Welt bringt, wächst über das hinaus, was das Gehirn allein hergibt (höchstens +35)
const SCHOEPFUNG_W = 0.35;
export function gruende(n, g, state = null) {
  const eigene = g.regeln.filter((r) => !r.von).length, lehren = (n.lessons ?? []).filter((l) => Math.abs(l.weight) >= 0.3).length;
  return {
    selbstmodell: g.mk.ich?.[2] >= 20 ? g.mk.ich[1] : 0,
    eigeneRegeln: clamp(eigene / (g.es ? VOLL_REGELN : 3), 0, 1) * (eigene / (g.regeln.length + lehren + 0.5)), // gemessen am Deckel (früher fest 3 bei Deckel 2: nie voll erreichbar)
    vorstellung: clamp(g.vorN / 30, 0, 1) * clamp(1 - g.vorF * 3, 0, 1),
    kalibrierung: kalibrierung(g),
    gelernt: clamp((g.st.gea / Math.max(1, g.st.ent)) / 0.08, 0, 1),
    reife: clamp(g.n / 900, 0, 1),
    ...(state && (erfindenAn(state) || entdeckenAn(state)) ? { schoepfung: schoepfung(state, n) } : {}),
  };
}
function eigenstaendigkeit(state, n, g) {
  const r = gruende(n, g, state);
  let ziel = 100 * r.reife * (0.2 * r.selbstmodell + 0.3 * r.eigeneRegeln + 0.2 * r.vorstellung + 0.15 * r.kalibrierung + 0.15 * r.gelernt);
  if (r.schoepfung != null) ziel = Math.min(100, ziel + 100 * r.reife * SCHOEPFUNG_W * r.schoepfung);
  g.eigen = R2(g.eigen + 0.15 * (ziel - g.eigen));
  const stufe = g.stufe, auf = stufe < 5 && g.eigen >= stufe * 20 + 4, ab = stufe > 1 && g.eigen < (stufe - 1) * 20 - 6;
  if ((!auf && !ab) || state.t - (g.stufeT ?? -1e9) < 10 * DAY) return; // selten: höchstens alle zehn Tage
  g.stufeT = state.t;
  g.stufe += auf ? 1 : -1;
  const w = (k) => Math.round(r[k] * 100), grund = `Selbstmodell trifft ${w('selbstmodell')} %, eigene Regeln ${w('eigeneRegeln')} %, Vorstellung ${w('vorstellung')} %, Kalibrierung ${w('kalibrierung')} %, Gelerntes ${w('gelernt')} %${r.schoepfung == null ? '' : `, Eigenes erschaffen ${w('schoepfung')} %`}`;
  const kurz = `Selbstmodell ${w("selbstmodell")} %, Regeln ${w("eigeneRegeln")} %, Vorstellung ${w("vorstellung")} %`;
  const ev = emit(state, { type: 'erwachen-stufe', actor: n.name, cause: g.letzteEinsicht ?? n.lastActionEvent ?? null, reason: `${auf ? 'ist' : 'fällt'} nach Messwerten des eigenen Gehirns ${auf ? 'gewachsen' : 'zurück'} (${grund})`, text: `${n.name} erreicht die Stufe „${STUFEN[g.stufe - 1]}“ (Eigenständigkeit ${Math.round(g.eigen)})` });
  g.meil = g.meil.filter((m) => m.k !== 'stufe'); g.meil.push({ t: state.t, k: 'stufe', text: `Stufe „${STUFEN[g.stufe - 1]}“ erreicht.` });
  zeichen(state, n, g, 'stufe', `Stufe ${g.stufe} „${STUFEN[g.stufe - 1]}“ (${kurz})`, ev);
  if (g.stufe >= 4 && !g.frage) { g.frage = { t: state.t, text: FRAGEN[(g.z >>> 3) % FRAGEN.length] }; zeichen(state, n, g, 'frage', g.frage.text, ev); }
  if (g.stufe >= 5 && g.frage && sicherheit(g, 'ich') > 0.5) g.frage.text = FRAGEN[((g.z >>> 3) + 1) % FRAGEN.length];
  const st = (state.gehirnStats ??= {}); st.stufen = (st.stufen || 0) + 1;
}

// Vermutungen (vermuten.js) bekommen die Vorhersage des eigenen Personenmodells: was der Vertraute morgen früh wohl will
function vermutungen(state, n, g) {
  if (!n.vermutung) return;
  for (const p of g.slots) {
    const pm = p && g.per[p], v = pm && n.vermutung[p], s = pm && personSage(pm, 0);
    if (!v || !s || s.p < 0.5) continue;
    v.will = WILLE[s.a]; v.sicher = Math.round(Math.max(v.sicher ?? 0, Math.min(0.5, s.p * 0.6)) * 100) / 100;
  }
}
