// Mehr Wege zu lernen (14b), was zu learning.js und lessons.js (Lehren, Verblassen = Verlernen), gehirn/ (Lernen aus Erfolg, Rat weitergeben, Rat prüfen),
// gewohnheit.js (Routinen), m3-neugier.js (Nachfragen) und talk-mensch.js (Rat im Zwiespalt) noch fehlte:
// 1. Vorsätze: nach einer Lehre aus einem Fehler nimmt sich der Bewohner etwas vor; ob er es hält, hängt von der Willenskraft ab; Gebrochenes kratzt am Selbstbild.
// 2. Übertragen: gleiche Erfahrung mit mehreren Leuten aus demselben Betrieb wird zur Faustregel (auch Vorurteil); ein Gegenbeispiel korrigiert sie.
// 3. Aus Geschichten lernen: wer von Hunger oder Übermüdung erzählt, bringt den Zuhörer zum Mitlernen (schwächer als beim Selbsterleben).
// 4. Lernen über sich selbst: morgens und tagsüber wird die eigene Laune gezählt; ein deutlicher Unterschied wird erkannt („Morgens bin ich unausstehlich“).
// 5. Lernphasen: nach langer Langeweile probiert jemand mehr aus, nach einer Pechsträhne wird er vorsichtig (wirkt auf die Lust auf Neues in hobbies.js).
// 6. Deine Rückmeldung: „das war nicht nett“ oder „das war besonders gut“ ist ein Lernsignal für das Selbstbild, so stark wie das Vertrauen zu dir.
// 7. Rat einholen: guter Rat stärkt das Vertrauen, schlechter schwächt es (am Ausgang der Ratsprüfung aus gehirn/glauben.js).
// Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit, URHEBER_SPIELER } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { learn, findLesson } from './learning.js';
import { gehoert as selbstGehoert } from './selbstbild.js';
import { erwachsen } from './leben.js';
import { BERUFE } from './beruf-katalog.js';
import { DAY, zufall01, clamp, v1Stat, v1An, vn, decke, tagVon, sortiert, npcByName } from './v1-basis.js';

// ---------- 1. Vorsätze ----------
export const VORSATZ = { 'vorsorge-schlaf': 'Ich gehe ab jetzt früher schlafen.', 'vorsorge-essen': 'Ich esse ab jetzt rechtzeitig.', 'vorsorge-geld': 'Ich arbeite ab jetzt etwas mehr.', ueberarbeitung: 'Ich arbeite ab jetzt nicht mehr so lange.' };
export const VORSATZ_TAGE = 5;
export const willenskraft = (n) => clamp(0.3 + ((n.w?.work ?? 1) - 1) * 0.5 + ((n.grudge ?? 1) > 1 ? 0.1 : 0) + zufall01('v1-wille', n.name) * 0.3, 0.1, 0.95);
function vorsatzDaily(state, n) {
  const c = vn(n), v = c.vorsatz;
  if (v) {
    if (state.t - v.seit < VORSATZ_TAGE * DAY) return;
    const haelt = zufall01('v1-vorsatz', n.name, v.art, v.seit) < willenskraft(n) + 0.15 * (v.ermutigt ?? 0), l = findLesson(n, v.art, v.key);
    c.vorsatz = null; (c.vorsaetze ??= []).push({ art: v.art, ok: haelt, t: Math.round(state.t) }); decke(c.vorsaetze, 6);
    if (haelt) {
      if (l) l.weight = clamp(l.weight + 0.15, -1, 1);
      stir(n, 'stolz', 8, { why: 'hat den Vorsatz gehalten', t: state.t });
      emit(state, { type: 'vorsatz-gehalten', actor: n.name, cause: v.ev ?? null, reason: `hat sich ${VORSATZ_TAGE} Tage an den Vorsatz gehalten (Willenskraft ${Math.round(willenskraft(n) * 100)})`, text: `${n.name} hält den Vorsatz: „${VORSATZ[v.art]}“` });
      v1Stat(state, 'vorsatzOk');
    } else {
      if (l) l.weight = clamp(l.weight - 0.1, -1, 1);
      selbstGehoert(n, false); stir(n, 'trauer', 6, { why: 'hat den Vorsatz gebrochen', t: state.t });
      emit(state, { type: 'vorsatz-gebrochen', actor: n.name, cause: v.ev ?? null, reason: `hat den Vorsatz nicht durchgehalten (Willenskraft ${Math.round(willenskraft(n) * 100)}) und ist enttäuscht von sich`, text: `${n.name} bricht den Vorsatz: „${VORSATZ[v.art]}“` });
      v1Stat(state, 'vorsatzBruch');
    }
    return;
  }
  const l = (n.lessons ?? []).find((x) => VORSATZ[x.kind] && x.since >= state.t - DAY && state.t - (c.vorsatzT ?? -Infinity) > 8 * DAY);
  if (!l) return;
  c.vorsatzT = Math.round(state.t);
  const ev = emit(state, { type: 'vorsatz', actor: n.name, cause: l.source ?? null, reason: `hat aus einem Fehler gelernt („${l.text}“) und nimmt sich etwas vor`, text: `${n.name} nimmt sich vor: „${VORSATZ[l.kind]}“` });
  c.vorsatz = { art: l.kind, key: l.key, text: VORSATZ[l.kind], seit: Math.round(state.t), ev, ermutigt: 0 };
  v1Stat(state, 'vorsatz');
}

// ---------- 2. Übertragen ----------
export const LEHRE_WORT = { verlass: ['sind bei Verabredungen unzuverlässig', 'sind bei Verabredungen verlässlich'], ehrlich: ['sagen nicht immer die Wahrheit', 'sind ehrlich'], handel: ['sind mir zu teuer', 'machen gute Geschäfte'], schulden: ['zahlen Geliehenes nicht zurück', 'zahlen Geliehenes zuverlässig zurück'], versprechen: ['halten Versprechen nicht', 'halten Versprechen ein'], verschwiegen: ['können nichts für sich behalten', 'sind verschwiegen'], tratsch: ['erzählen Unwahres', 'erzählen Verlässliches'], korb: ['sagen oft ab', 'sagen gern zu'] };
export const regelText = (r) => `Leute aus dem Betrieb „${BERUFE[r.art]?.arbeitgeber ?? r.art}“ ${LEHRE_WORT[r.kind][r.sign > 0 ? 1 : 0]}`;
function uebertragenDaily(state, n) {
  const c = vn(n), R = (c.regeln ??= []), grp = {};
  for (const l of n.lessons ?? []) {
    if (!LEHRE_WORT[l.kind] || Math.abs(l.weight) < 0.2) continue;
    const o = npcByName(state, l.key), art = o?.beruf?.art; if (!art || o.beruf.eigenes || !BERUFE[art]) continue; // nur Betriebe mit Namen (kein eigener Stand, keine Arbeitslosigkeit)
    const g = (grp[`${l.kind}|${art}`] ??= { kind: l.kind, art, neg: 0, pos: 0 }); g[l.weight < 0 ? 'neg' : 'pos']++;
  }
  for (const r of [...R]) { // ein Gegenbeispiel (oder wenn die Erfahrungen verblasst sind) löst die Regel auf
    const g = grp[`${r.kind}|${r.art}`], gegen = g ? g[r.sign > 0 ? 'neg' : 'pos'] : 0;
    if (gegen > 0 || !g || !g[r.sign > 0 ? 'pos' : 'neg']) {
      R.splice(R.indexOf(r), 1);
      if (gegen > 0) { emit(state, { type: 'faustregel-korrigiert', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat jemanden aus dem Betrieb „${BERUFE[r.art]?.arbeitgeber}“ anders erlebt und gibt die Faustregel auf`, text: `${n.name} korrigiert eine Faustregel` }); v1Stat(state, 'faustregelKorrigiert'); }
    }
  }
  if (R.length >= 3) return;
  for (const g of Object.values(grp)) {
    for (const sign of [-1, 1]) {
      const k = sign < 0 ? g.neg : g.pos, gegen = sign < 0 ? g.pos : g.neg;
      if (k < 2 || gegen > 0 || R.some((r) => r.kind === g.kind && r.art === g.art)) continue;
      R.push({ kind: g.kind, art: g.art, sign, n: k, t: Math.round(state.t) });
      emit(state, { type: 'faustregel', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat mit ${k} Leuten aus dem Betrieb „${BERUFE[g.art]?.arbeitgeber}“ die gleiche Erfahrung gemacht und überträgt diese Erfahrung auf den ganzen Betrieb`, text: `${n.name} bildet eine Faustregel: ${regelText({ ...g, sign })}` });
      v1Stat(state, sign < 0 ? 'vorurteil' : 'faustregelGut');
      return;
    }
  }
}
// Kleine Vorab-Haltung zu jemandem, den man kaum kennt: aus den Faustregeln des Bewohners
export const faustregelHaltung = (n, o) => (n.v1?.regeln ?? []).reduce((s, r) => s + (o.beruf?.art === r.art ? r.sign : 0), 0);

// ---------- 3. Aus Geschichten lernen ----------
const GESCHICHTE = { hunger: ['vorsorge-essen', 'eat', 'wie jemand Hunger gelitten hat'], energy: ['vorsorge-schlaf', 'sleep', 'wie jemand übermüdet war'] };
export function geschichteLernen(state, S, L, topic, cause) {
  const g = topic?.kind === 'beduerfnis' ? GESCHICHTE[topic.need] : null;
  if (!g || !erwachsen(L) || findLesson(L, g[0], g[1])) return;
  const r = learn(L, { kind: g[0], key: g[1], good: true, t: state.t, source: S.name });
  if (!r.isNew) return;
  r.lesson.weight *= 0.4; // nur aus Erzählung: schwächer als beim eigenen Erleben
  emit(state, { type: 'lehre-gehoert', actor: L.name, about: S.name, cause, reason: `hat von ${S.name} gehört, ${g[2]}, und nimmt sich das zu Herzen (schwächer als beim Selbsterleben)`, text: `${L.name} lernt aus einer Erzählung von ${S.name}` });
  v1Stat(state, 'lehreGehoert');
}

// ---------- 4. Lernen über sich selbst ----------
export const MUSTER_UNTERSCHIED = 12, MUSTER_MIN = 12;
export const MUSTER_TEXT = { morgens: 'Morgens bin ich unausstehlich.', 'morgens-gut': 'Morgens bin ich am besten gelaunt.' };
export function stimmungTakt(state) {
  const h = (state.t / 60) % 24;
  const art = h >= 6 && h < 9 ? 'morgen' : h >= 14 && h < 17 ? 'tag' : null; if (!art) return;
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.action === 'sleep' || n.reise) continue;
    const c = vn(n), s = (c[art] ??= { s: 0, n: 0 });
    s.s += n.mood ?? 0; s.n++;
    if (s.n > 300) { s.s /= 2; s.n = 150; }
  }
}
function musterDaily(state, n) {
  const c = vn(n), m = c.morgen, t = c.tag; if (!m || !t || m.n < MUSTER_MIN || t.n < MUSTER_MIN) return;
  const d = m.s / m.n - t.s / t.n, art = d <= -MUSTER_UNTERSCHIED ? 'morgens' : d >= MUSTER_UNTERSCHIED ? 'morgens-gut' : null;
  if (!art || (c.muster ?? []).some((x) => x.art === art)) return;
  (c.muster ??= []).push({ art, d: Math.round(d), t: Math.round(state.t), aendern: willenskraft(n) >= 0.55 }); decke(c.muster, 2);
  emit(state, { type: 'selbsterkenntnis', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat über Tage bemerkt, dass die eigene Laune morgens ${Math.abs(Math.round(d))} Punkte ${d < 0 ? 'tiefer' : 'höher'} liegt als tagsüber`, text: `${n.name} erkennt ein Muster: „${MUSTER_TEXT[art]}“` });
  v1Stat(state, 'muster');
}

// ---------- 5. Lernphasen ----------
export const PHASE_TAGE = 4;
function phaseDaily(state, n) {
  const c = vn(n);
  c.langw = n.needs.fun < 30 ? (c.langw ?? 0) + 1 : 0;
  if (c.phase && state.t >= c.phase.bis) c.phase = null;
  if (c.phase) return;
  const pech = n.mem.episodes.filter((e) => state.t - e.t < 2 * DAY && e.feeling <= -30 && !['gespraech', 'tagesnotiz'].includes(e.kind)).length;
  const art = c.langw >= 3 ? 'probier' : pech >= 3 ? 'vorsichtig' : null; if (!art) return;
  c.phase = { art, bis: Math.round(state.t + PHASE_TAGE * DAY) }; c.langw = 0;
  emit(state, { type: 'lernphase', actor: n.name, cause: n.lastActionEvent ?? null, reason: art === 'probier' ? 'hat sich tagelang gelangweilt und will etwas Neues ausprobieren' : `hatte eine Pechsträhne (${pech} schlechte Erlebnisse in zwei Tagen) und geht vorsichtiger vor`, text: art === 'probier' ? `${n.name} ist in Probierlaune` : `${n.name} wird vorsichtig` });
  v1Stat(state, `phase-${art}`);
}

// ---------- 6. Deine Rückmeldung ----------
export const RUECK_PAUSE = DAY;
// urteil: 'gut' (besonders gut) oder 'nicht-nett'. Wirkt so stark wie das Vertrauen des Bewohners zu dir. Gibt { npc, urteil, staerke, text } oder { fehler }.
export function rueckmeldung(state, name, urteil) {
  if (!v1An(state)) return { fehler: 'Vertiefungen sind aus (einstellung vertiefung1 "an").' };
  if (!['gut', 'nicht-nett'].includes(urteil)) return { fehler: 'urteil muss "gut" oder "nicht-nett" sein.' };
  const n = npcByName(state, name); if (!n) return { fehler: 'Unbekannter Bewohner.' };
  const c = vn(n);
  if (state.t - (c.rueckT ?? -Infinity) < RUECK_PAUSE) return { fehler: `${n.name} hat deine Rückmeldung gerade erst bekommen.` };
  const trust = peekRelation(n.rel, 'Du').trust, staerke = clamp(trust / 100, 0.1, 1), plus = urteil === 'gut';
  const k = 1 + (trust >= 60 ? 1 : 0) + (trust >= 80 ? 1 : 0);
  for (let i = 0; i < k; i++) selbstGehoert(n, plus);
  stir(n, plus ? 'stolz' : 'trauer', Math.round(3 + staerke * 8), { about: 'Du', why: plus ? 'hast mir gesagt, dass etwas besonders gut war' : 'hast mir gesagt, dass etwas nicht nett war', t: state.t });
  adjust(n.rel, 'Du', plus ? { affection: 1.5 * staerke } : { trust: trust >= 50 ? 0.5 : -1 }, state.t);
  addEpisode(n.mem, { t: state.t, who: ['Du'], kind: 'rueckmeldung', feeling: plus ? 15 : -10, importance: 3, text: plus ? 'Du hast mir gesagt, dass das besonders gut war.' : 'Du hast mir gesagt, dass das nicht nett war.' });
  c.rueckT = Math.round(state.t); (c.rueck ??= []).push({ urteil, t: c.rueckT, staerke: Math.round(staerke * 100) }); decke(c.rueck, 5);
  const text = plus ? `${n.name} freut sich über dein Lob.` : trust >= 50 ? `${n.name} nimmt sich deine Kritik zu Herzen.` : `${n.name} nimmt deine Kritik nicht ernst.`;
  emit(state, { type: 'rueckmeldung', actor: URHEBER_SPIELER, about: n.name, reason: plus ? 'wolltest sagen, dass etwas besonders gut war' : 'wolltest sagen, dass etwas nicht nett war', text: `Du sagst ${n.name}: ${plus ? 'das war besonders gut' : 'das war nicht nett'}` });
  if (state.v1) v1Stat(state, plus ? 'rueckGut' : 'rueckKritik');
  return { npc: n.name, urteil, staerke: Math.round(staerke * 100), text };
}

// ---------- 7. Rat einholen: Folge der Ratsprüfung ----------
export { ratFolge } from './v1-blatt.js';

// Ein Freund macht Mut in der Durststrecke oder beim Vorsatz (aus dem Gespräch): erhöht die Chance, dass der andere durchhält
export function ermutigen(state, S, L) {
  const c = vn(L); let ja = false;
  if (c.vorsatz) { c.vorsatz.ermutigt = Math.min(1, (c.vorsatz.ermutigt ?? 0) + 1); ja = true; }
  if (c.durst) for (const d of Object.values(c.durst)) { d.ermutigt = Math.min(1, (d.ermutigt ?? 0) + 1); ja = true; }
  if (ja) { adjust(L.rel, S.name, { affection: 1, trust: 0.5 }, state.t); stir(L, 'dankbarkeit', 3, { about: S.name, why: `${S.name} hat mir Mut gemacht`, t: state.t }); v1Stat(state, 'ermutigt'); }
  return ja;
}

export function lernenDaily(state) {
  for (const n of sortiert(state)) {
    if (!n.mem || n.reise || !erwachsen(n)) continue;
    vorsatzDaily(state, n); uebertragenDaily(state, n); musterDaily(state, n); phaseDaily(state, n);
  }
}
export const describeLernen = (state, n) => {
  const c = n.v1 ?? {}, out = [];
  if (c.vorsatz) out.push(`Vorsatz: ${c.vorsatz.text} (seit ${Math.round((state.t - c.vorsatz.seit) / DAY)} Tagen)`);
  for (const r of c.regeln ?? []) out.push(`Faustregel: ${regelText(r)}`);
  for (const m of c.muster ?? []) out.push(`Über sich erkannt: ${MUSTER_TEXT[m.art]}`);
  if (c.phase && state.t < c.phase.bis) out.push(c.phase.art === 'probier' ? 'Lernphase: probiert gern Neues' : 'Lernphase: ist vorsichtig');
  return out;
};
void tagVon; void decke;
