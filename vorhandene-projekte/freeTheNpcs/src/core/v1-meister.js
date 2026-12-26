// Vom Anfänger zum Meister (14b), was zu hobbies.js (Können, verborgenes Talent, Stufen Anfänger bis Meister, Üben, Beibringen), hobbyplay.js, beruf.js (Hobby wird Beruf:
// Stand und Berufswechsel), erfinden.js (Erfindungen), m3-neugier.js (Nachfragen) und werk.js (Werke) noch fehlte:
// 1. Vier Stufen (Neuling 0 bis 19, Geübt 20 bis 49, Könner 50 bis 79, Meister 80 bis 100): Könner und Meister werden bemerkt; Meister bringen Ansehen.
// 2. Durststrecken: kurz vor der nächsten Stufe stockt der Fortschritt; Charakter und Ermutigung entscheiden über Durchhalten oder Aufgeben.
// 3. Ausrüstung: kostet Geld, lässt sich verleihen oder verschenken, bessere macht das Lernen leichter (wirkt in hobbies.js practice).
// 4. Kombinationen: zwei Fähigkeiten ergeben etwas Neues (Angeln und Backen: Fischbrötchen).
// 5. Gemeinsame Vorhaben: mehrere Bewohner gründen eine Band oder legen einen Dorfgarten an; sie brauchen Absprachen und halten dadurch zusammen.
// 6. Eigene Tätigkeiten anlegen: ein Formular des Spielers (geprüft wie jede Erfindung), das Bewohner später entdecken können (braucht settings.erfinden 'an').
// Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit, URHEBER_SPIELER } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { activity } from './hobbies.js';
import { flow } from './economy.js';
import { erfindenAn, erfindungenEintragen } from './erfinden.js';
import { pruefeErfindung } from './erfindung-form.js';
import { ACTIVITIES } from './hobbies.js';
import { willenskraft } from './v1-lernen.js';
import { DAY, zufall01, clamp, v1Stat, v1An, vn, decke, tagVon, sortiert, npcByName } from './v1-basis.js';

// ---------- 1. Stufen ----------
export const STUFEN = [{ i: 0, min: 0, name: 'Neuling' }, { i: 1, min: 20, name: 'Geübt' }, { i: 2, min: 50, name: 'Könner' }, { i: 3, min: 80, name: 'Meister' }];
export const stufeVon = (skill) => STUFEN.reduce((m, s) => (skill >= s.min ? s : m), STUFEN[0]);
const label = (id) => activity(id)?.label ?? id;
function stufenDaily(state, n) {
  const c = vn(n), S = (c.stufe ??= {});
  for (const [id, r] of Object.entries(n.hobbies ?? {})) {
    const s = stufeVon(r.skill ?? 0).i, vor = S[id];
    S[id] = s;
    if (vor == null || s <= vor || s < 2) continue;
    const art = s === 3 ? 'meister' : 'koenner';
    const ev = emit(state, { type: `stufe-${art}`, actor: n.name, cause: r.first ?? n.lastActionEvent ?? null, reason: `hat durch viel Übung ${label(id)} auf Können ${Math.round(r.skill)} gebracht (${STUFEN[s].name})`, text: s === 3 ? `${n.name} ist ein Meister im ${label(id)}` : `${n.name} ist jetzt Könner im ${label(id)} und kann andere anleiten` });
    addEpisode(n.mem, { t: state.t, who: [], kind: 'stufe', feeling: s === 3 ? 60 : 40, importance: s === 3 ? 8 : 7, event: ev, text: s === 3 ? `Ich bin ein Meister im ${label(id)} geworden.` : `Ich bin Könner im ${label(id)} geworden.` });
    stir(n, 'stolz', s === 3 ? 30 : 20, { why: `${STUFEN[s].name} im ${label(id)}`, t: state.t });
    if (s === 3 && state.ruf?.[n.name]) state.ruf[n.name].tuechtig = Math.min(100, (state.ruf[n.name].tuechtig ?? 0) + 12); // im Dorf bekannt
    v1Stat(state, `stufe-${art}`);
  }
}
export const koennerVon = (n, id) => stufeVon(n.hobbies?.[id]?.skill ?? 0).i >= 2;

// ---------- 2. Durststrecken ----------
export const DURST_NAH = 4, DURST_TAGE = 8;
export { DURST_BREMSE, durstTempo, ausrBonus } from './v1-blatt.js';
function durstDaily(state, n) {
  const c = vn(n), D = (c.durst ??= {}), id = n.hobby, r = id ? n.hobbies?.[id] : null;
  const grenze = r ? [20, 50, 80].find((b) => b > r.skill) : null, nah = grenze != null && grenze - r.skill <= DURST_NAH;
  for (const k of Object.keys(D)) if (k !== id || !nah) delete D[k]; // die Stufe ist geschafft oder das Hobby gewechselt
  if (!nah) return;
  if (D[id]) { durstEntscheid(state, n, id, D[id], r); return; }
  if (state.t < (c.durstSperre?.[id] ?? 0)) return;
  D[id] = { seit: Math.round(state.t), s0: r.skill, ermutigt: 0 }; v1Stat(state, 'durststrecke');
}
function durstEntscheid(state, n, id, d, r) {
  if (state.t - d.seit < DURST_TAGE * DAY) return;
  const haelt = zufall01('v1-durst', n.name, id, d.seit) < willenskraft(n) + 0.2 * (d.ermutigt ?? 0), c = vn(n);
  delete c.durst[id]; (c.durstSperre ??= {})[id] = Math.round(state.t + 20 * DAY);
  if (haelt) {
    r.skill = clamp(r.skill + 1.5, 0, 100); stir(n, 'stolz', 8, { why: `hat die Durststrecke im ${label(id)} überstanden`, t: state.t });
    emit(state, { type: 'durchbruch', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat im ${label(id)} trotz stockendem Fortschritt ${DURST_TAGE} Tage durchgehalten (Willenskraft ${Math.round(willenskraft(n) * 100)}${d.ermutigt ? ', von Freunden ermutigt' : ''})`, text: `${n.name} schafft den Durchbruch im ${label(id)}` });
    v1Stat(state, 'durchbruch');
  } else {
    r.liking = clamp(r.liking - 12, -100, 100);
    emit(state, { type: 'durststrecke-aufgegeben', actor: n.name, cause: n.lastActionEvent ?? null, reason: `kommt im ${label(id)} nicht voran (Willenskraft ${Math.round(willenskraft(n) * 100)}) und verliert die Lust`, text: `${n.name} will das ${label(id)} fast aufgeben` });
    v1Stat(state, 'durstAufgabe');
  }
}

// ---------- 3. Ausrüstung ----------
export const AUSR_NAME = { 1: 'einfache Ausrüstung', 2: 'gute Ausrüstung', 3: 'beste Ausrüstung' };
export const AUSR_PREIS = { 1: 12, 2: 28 }, AUSR_LEIH_TAGE = 6;
function ausruestungDaily(state, n) {
  const c = vn(n), A = (c.ausr ??= {});
  for (const [id, a] of Object.entries(A)) if (a.bis != null && state.t >= a.bis) { delete A[id]; v1Stat(state, 'ausrZurueck'); } // Leihgabe zurückgegeben
  const id = n.hobby, r = id ? n.hobbies?.[id] : null; if (!r || r.tries < 5) return;
  const a = A[id], guete = !a ? 1 : !a.von && a.guete < 2 && r.skill >= 40 ? 2 : 0;
  if (!guete || (a?.bis != null) || n.money < AUSR_PREIS[guete] + 30 || zufall01('v1-kauf', n.name, id, tagVon(state)) >= 0.15) return;
  flow(state, n, -AUSR_PREIS[guete]);
  A[id] = { guete, t: Math.round(state.t) };
  emit(state, { type: 'ausruestung-gekauft', actor: n.name, cause: n.lastActionEvent ?? null, reason: `übt ${label(id)} schon lange (Können ${Math.round(r.skill)}) und kauft sich ${AUSR_NAME[guete]} für ${AUSR_PREIS[guete]} €`, text: `${n.name} kauft ${AUSR_NAME[guete]} für das ${label(id)}` });
  v1Stat(state, 'ausrGekauft');
}
// Aus dem Gespräch: S leiht (Freund) oder schenkt (enger Freund) L die Ausrüstung für das gemeinsame Hobby
export function ausruestungWeitergeben(state, S, L, id, schenken, cause) {
  const a = S.v1?.ausr?.[id], b = vn(L).ausr ??= {}; if (!a || a.bis != null || b[id]) return false;
  if (schenken) { if (S.money < 40) return false; flow(state, S, -AUSR_PREIS[1]); b[id] = { guete: 1, von: S.name, geschenk: true, t: Math.round(state.t) }; }
  else b[id] = { guete: a.guete, von: S.name, bis: Math.round(state.t + AUSR_LEIH_TAGE * DAY), t: Math.round(state.t) };
  adjust(L.rel, S.name, { affection: schenken ? 2 : 1, trust: 1 }, state.t); stir(L, 'dankbarkeit', schenken ? 8 : 5, { about: S.name, why: schenken ? `${S.name} hat mir Ausrüstung geschenkt` : `${S.name} hat mir Ausrüstung geliehen`, t: state.t });
  emit(state, { type: schenken ? 'ausruestung-geschenkt' : 'ausruestung-verliehen', actor: S.name, about: L.name, cause, reason: `${schenken ? 'schenkt' : 'leiht'} ${L.name} ${AUSR_NAME[a.guete]} für das ${label(id)}, weil ${L.name} das auch gern macht und es noch nichts hat`, text: `${S.name} ${schenken ? 'schenkt' : 'leiht'} ${L.name} Ausrüstung für das ${label(id)}` });
  v1Stat(state, schenken ? 'ausrGeschenkt' : 'ausrVerliehen'); return true;
}
// Wer hat Ausrüstung für id (eigene, nicht geliehen) und wem fehlt sie?
export const ausrFehlt = (n, id) => !!n.hobbies?.[id] && n.hobbies[id].tries >= 2 && !n.v1?.ausr?.[id];
export const ausrBesitz = (n, id) => { const a = n.v1?.ausr?.[id]; return a && !a.von && a.bis == null ? a : null; };

// ---------- 4. Kombinationen ----------
export const KOMBI = [['angeln', 'backen', 'Fischbrötchen'], ['musizieren', 'gaertnern', 'Gartenfest'], ['zeichnen', 'backen', 'verzierte Torte'], ['schach', 'lesen', 'Schachbuch-Runde'], ['gaertnern', 'backen', 'Kräuterbrot'], ['zeichnen', 'gaertnern', 'Gartenskizzen'], ['musizieren', 'schach', 'Schachmusik']];
export const KOMBI_AB = 40, MAX_KOMBI = 3;
function kombiDaily(state, n) {
  const c = vn(n), K = (c.kombi ??= {}); if (Object.keys(K).length >= MAX_KOMBI) return;
  for (const [a, b, was] of KOMBI) {
    if (K[was] || (n.hobbies?.[a]?.skill ?? 0) < KOMBI_AB || (n.hobbies?.[b]?.skill ?? 0) < KOMBI_AB || zufall01('v1-kombi', n.name, was) >= 0.25) continue;
    K[was] = { a, b, t: Math.round(state.t) };
    for (const id of [a, b]) n.hobbies[id].liking = clamp(n.hobbies[id].liking + 3, -100, 100);
    stir(n, 'freude', 12, { why: `${label(a)} und ${label(b)} ergeben ${was}`, t: state.t });
    emit(state, { type: 'kombination', actor: n.name, cause: n.lastActionEvent ?? null, reason: `kann ${label(a)} (${Math.round(n.hobbies[a].skill)}) und ${label(b)} (${Math.round(n.hobbies[b].skill)}) und kommt darauf, beides zu verbinden`, text: `${n.name} erfindet ${was}` });
    v1Stat(state, 'kombi'); return;
  }
}

// ---------- 5. Gemeinsame Vorhaben ----------
export const VORHABEN = { band: { hobby: 'musizieren', name: 'eine Band', kurz: 'Band' }, garten: { hobby: 'gaertnern', name: 'einen Dorfgarten', kurz: 'Dorfgarten' } };
export const VH_MAX = 2, VH_TAGE_SCHEITERN = 12;
const kann = (o, hobby) => (o.hobbies?.[hobby]?.skill ?? 0) >= 20 && (o.hobbies[hobby].liking ?? 0) >= 20;
function vorhabenDaily(state) {
  const V = state.v1.vorhaben, tag = tagVon(state), alle = sortiert(state).filter((n) => erwachsen(n) && !n.reise);
  for (const v of [...V]) {
    const org = npcByName(state, v.org), mit = v.mit.filter((m) => npcByName(state, m));
    if (!org || mit.length < 3) { V.splice(V.indexOf(v), 1); continue; }
    v.mit = mit;
    if (state.t - v.letzt > VH_TAGE_SCHEITERN * DAY) {
      V.splice(V.indexOf(v), 1); stir(org, 'trauer', 5, { why: `${VORHABEN[v.art].name} ist eingeschlafen`, t: state.t });
      emit(state, { type: 'gemeinschaft-gescheitert', actor: org.name, cause: v.ev ?? null, reason: `wollte mit ${mit.filter((m) => m !== org.name).join(' und ')} ${VORHABEN[v.art].name} aufbauen, aber es gab seit ${VH_TAGE_SCHEITERN} Tagen keine Absprache mehr`, text: `${VORHABEN[v.art].kurz} von ${org.name} schläft ein` }); v1Stat(state, 'vhScheitert'); continue;
    }
    v.fort = Math.min(100, v.fort + 8 * Math.min(1, v.absprachen / mit.length));
    if (v.fort < 100) continue;
    V.splice(V.indexOf(v), 1);
    for (const a of mit) { const x = npcByName(state, a); stir(x, 'freude', 20, { why: `${VORHABEN[v.art].kurz} ist geschafft`, t: state.t }); if (state.ruf?.[a]) state.ruf[a].tuechtig = Math.min(100, (state.ruf[a].tuechtig ?? 0) + 4); for (const b of mit) if (a < b) { adjust(x.rel, b, { affection: 2, familiarity: 2 }, state.t); adjust(npcByName(state, b).rel, a, { affection: 2, familiarity: 2 }, state.t); } }
    const ev = emit(state, { type: 'vorhaben-vollendet', actor: org.name, cause: v.ev ?? null, reason: `hat mit ${mit.filter((m) => m !== org.name).join(', ')} ${VORHABEN[v.art].name} aufgebaut (${v.absprachen} Absprachen in ${Math.round((state.t - v.t0) / DAY)} Tagen)`, text: `${org.name} und ${mit.filter((m) => m !== org.name).join(', ')} haben ${VORHABEN[v.art].name} geschafft` });
    for (const a of mit) addEpisode(npcByName(state, a).mem, { t: state.t, who: mit.filter((m) => m !== a), kind: 'gemeinsames-vorhaben', feeling: 50, importance: 7, event: ev, text: `Wir haben zusammen ${VORHABEN[v.art].name} geschafft.` });
    v1Stat(state, 'vhFertig');
  }
  if (V.length >= VH_MAX || zufall01('v1-vorhaben', tag) >= 0.2) return;
  const art = zufall01('v1-vh-art', tag) < 0.5 ? 'band' : 'garten', def = VORHABEN[art];
  if (V.some((v) => v.art === art)) return;
  const frei = alle.filter((n) => kann(n, def.hobby) && !V.some((v) => v.mit.includes(n.name))), org = [...frei].sort((a, b) => (b.hobbies[def.hobby].skill - a.hobbies[def.hobby].skill) || a.id - b.id)[0];
  if (!org) return;
  const mit = frei.filter((o) => o !== org && peekRelation(org.rel, o.name).affection >= 15 && peekRelation(o.rel, org.name).affection >= 5 && peekRelation(org.rel, o.name).familiarity >= 20).slice(0, 3);
  if (mit.length < 2) return;
  const namen = [org.name, ...mit.map((o) => o.name)];
  const ev = emit(state, { type: 'vorhaben-gegruendet', actor: org.name, cause: org.lastActionEvent ?? null, reason: `kann ${label(def.hobby)} (Können ${Math.round(org.hobbies[def.hobby].skill)}) und will mit ${mit.map((o) => o.name).join(' und ')} ${def.name} aufbauen`, text: `${org.name} will mit ${mit.map((o) => o.name).join(' und ')} ${def.name} gründen` });
  V.push({ id: (state.v1.seq = (state.v1.seq ?? 0) + 1), art, org: org.name, mit: namen, absprachen: 0, fort: 0, t0: Math.round(state.t), letzt: Math.round(state.t), ev }); v1Stat(state, 'vhGegruendet');
}
// Aus dem Gespräch: eine Absprache unter Mitgliedern (ohne Spott) zählt
export function vorhabenAbsprache(state, rec, a, b) {
  const v = state.v1.vorhaben.find((x) => x.mit.includes(a.name) && x.mit.includes(b.name)); if (!v) return;
  if ((rec.turns ?? []).some((t) => t.intent === 'spott') || !(rec.turns ?? []).some((t) => t.topic?.kind === 'v1' && t.topic.sub === 'vorhaben')) return; // zählt nur, wenn wirklich darüber gesprochen wurde
  v.absprachen = Math.min(12, v.absprachen + 1); v.letzt = Math.round(state.t); v1Stat(state, 'vhAbsprache');
}
export const vorhabenVon = (state, n) => (state.v1?.vorhaben ?? []).find((v) => v.mit.includes(n.name)) ?? null;

// ---------- 6. Eigene Tätigkeiten anlegen ----------
// roh: { art, name, verb, ort, solo, wirkung: { fun, social, energy, hunger }, ware, grund } (Prüfung wie bei jeder Erfindung, erfindung-form.js)
export function eigeneTaetigkeit(state, roh) {
  if (!v1An(state)) return { ok: false, fehler: ['vertiefung1 aus'] };
  if (!erfindenAn(state)) return { ok: false, fehler: ['erfinden aus'] };
  const list = (state.erfindungen ??= []);
  const p = pruefeErfindung(roh, { namenVergeben: [...list.map((e) => e.name), ...ACTIVITIES.map((a) => a.label)] });
  if (!p.ok) return p;
  if (list.filter((e) => e.quelle === 'spieler').length >= 6) return { ok: false, fehler: ['zu viele eigene Tätigkeiten (höchstens 6)'] };
  const erf = { id: `erf-${list.length + 1}`, ...p.erf, grund: p.erf.grund ?? 'vom Spieler angelegt', erfinder: URHEBER_SPIELER, t: state.t, quelle: 'spieler', teile: [], kenner: [], uebungen: 0, stunden: 0, verbessert: 0, vergessen: null, ereignis: null };
  list.push(erf);
  erf.ereignis = emit(state, { type: 'erfindung', actor: URHEBER_SPIELER, reason: erf.grund, text: `Du hast dem Dorf etwas Neues gezeigt: ${erf.name} (${erf.verb})` });
  erfindungenEintragen(state);
  return { ok: true, erf };
}
// Nachts: ein neugieriger Bewohner stößt auf eine Tätigkeit des Spielers und probiert sie
function entdeckeSpielerTaetigkeit(state) {
  if (!erfindenAn(state)) return;
  for (const erf of state.erfindungen ?? []) {
    if (erf.quelle !== 'spieler' || erf.kenner.length >= 3 || zufall01('v1-entdeckt', erf.id, tagVon(state)) >= 0.3) continue;
    const n = sortiert(state).find((x) => erwachsen(x) && !x.reise && x.curious && !erf.kenner.includes(x.name) && zufall01('v1-entd-wer', erf.id, x.name, tagVon(state)) < 0.35);
    if (!n) continue;
    const f = (n.erfinden ??= { lust: 0, antrieb: null, zuletzt: null, frei: null, lehre: {}, kann: {} });
    f.kann[erf.id] = { tries: 0, liking: null, skill: 0, xp: 0, last: null, seit: state.t, aufgegeben: null };
    erf.kenner.push(n.name);
    emit(state, { type: 'erfindung-entdeckt', actor: n.name, about: null, cause: erf.ereignis ?? null, reason: `ist neugierig und hat im Dorf von „${erf.name}“ gehört, das sich der Neue im Dorf ausgedacht hat`, text: `${n.name} will ${erf.name} ausprobieren` });
    v1Stat(state, 'spielerTaetigkeitEntdeckt'); return;
  }
}

export function meisterDaily(state) {
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.reise || !n.hobbies) continue;
    stufenDaily(state, n); durstDaily(state, n); ausruestungDaily(state, n); kombiDaily(state, n);
  }
  vorhabenDaily(state); entdeckeSpielerTaetigkeit(state);
}
export const describeMeister = (state, n) => {
  const c = n.v1 ?? {}, out = [];
  for (const [id, s] of Object.entries(c.stufe ?? {})) if (s >= 2) out.push(`${STUFEN[s].name} im ${label(id)}`);
  for (const id of Object.keys(c.durst ?? {})) out.push(`Durststrecke im ${label(id)}: der Fortschritt stockt`);
  for (const [id, a] of Object.entries(c.ausr ?? {})) out.push(`Ausrüstung für ${label(id)}: ${AUSR_NAME[a.guete]}${a.von ? ` (von ${a.von}${a.bis ? ', geliehen' : ''})` : ''}`);
  for (const was of Object.keys(c.kombi ?? {})) out.push(`Kombination: ${was}`);
  const vh = vorhabenVon(state, n); if (vh) out.push(`Gemeinsames Vorhaben: ${VORHABEN[vh.art].name} (${Math.round(vh.fort)} %, ${vh.absprachen} Absprachen)`);
  return out;
};
void decke;
