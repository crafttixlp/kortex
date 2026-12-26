// Schwarzes Brett am Marktplatz (14a): Aushänge sind Nachrichten an alle: Gesuche (unerfüllte Bitten um Hilfe), Angebote (Hilfe, Unterricht), Einladungen
// (Vereine, Treffen) und Ankündigungen (Verein gegründet, Wettbewerb, Dorfdienst, Zuzug). Wer am Marktplatz ist, liest beim Vorbeigehen und weiß es danach
// (n.zus.kenntnis), auch ohne Gespräch; darüber wird geredet (zus-talk.js). Ein Gesuch kann einen Leser zum Helfen bewegen, eine Einladung zum Beitreten.
// Auch der Spieler hängt aus (zus-du.js). Höchstens 8 Aushänge zugleich, jeder hängt einige Tage.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { activity } from './hobbies.js';
import { zusZustand, zusStat, zufall01, clamp, aff, tagVon, npcByName, sortiert, zn, da, decke, MAX_AUSHAENGE, WOCHENTAG, DAY } from './zus-basis.js';
import { hilfeWille, hilft, bitteById, HILFE } from './zus-hilfe.js';
import { VEREIN_ARTEN, interessiert, vereinBeitreten, vereinById, vereinOf, MAX_MITGLIEDER } from './zus-verein.js';
import { erwachsen } from './leben.js';

export const BRETT_ARTEN = ['gesuch', 'angebot', 'einladung', 'ankuendigung'];
export const ART_WORT = { gesuch: 'Gesuch', angebot: 'Angebot', einladung: 'Einladung', ankuendigung: 'Ankündigung' };
export const LESE_P = 0.4, HAENGT = { gesuch: 6, angebot: 8, einladung: 7, ankuendigung: 5 }, MAX_KENNTNIS = 12, ANGEBOT_P = 0.012, EINLADUNG_P = 0.15, MAX_TEXT = 90;
export const aushangById = (state, id) => (state.zus?.aushaenge ?? []).find((a) => a.id === id) ?? null;
export const aktuell = (state) => (state.zus?.aushaenge ?? []).filter((a) => state.t < a.bis);

// Einen Aushang anbringen: Ereignis mit Urheber, Grund und Ursache, danach hängt er am Brett
export function aushaengen(state, Z, { art, von, was, text, ref = null, cause = null, reason, bitte = null, v = null }) {
  const clean = `${text}`.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  const ev = emit(state, { type: 'aushang', actor: von, cause, reason, text: `${von === 'Du' ? 'Du hängst' : `${von} hängt`} am Schwarzen Brett aus (${ART_WORT[art]}): ${clean}` });
  const a = { id: ++Z.seq, art, von, was, text: clean, ref, t: Math.round(state.t), bis: Math.round(state.t + HAENGT[art] * DAY), ev, gelesen: [], bitte, v, antworten: [] };
  Z.aushaenge.push(a); while (Z.aushaenge.length > MAX_AUSHAENGE) Z.aushaenge.shift();
  zusStat(state, 'aushaenge'); zusStat(state, `aushang-${art}`);
  return a;
}
export const kennt = (n, id) => (n.zus?.kenntnis ?? []).includes(id);
export function merke(n, id) { const k = (zn(n).kenntnis ??= []); if (!k.includes(id)) { k.push(id); decke(k, MAX_KENNTNIS); } }

// Einmal pro Nacht: Abgelaufenes abnehmen, neue Aushänge aus dem, was im Dorf los ist
export function brettDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  const tag = tagVon(state);
  Z.aushaenge = Z.aushaenge.filter((a) => state.t < a.bis && !(a.bitte && bitteById(state, a.bitte)?.status === 'erfuellt'));
  for (const b of Z.bitten) { // unerfüllte Bitte: ein Gesuch
    if (b.status !== 'unerfuellt' || b.aushang || !npcByName(state, b.von)) continue;
    b.aushang = true;
    aushaengen(state, Z, { art: 'gesuch', von: b.von, was: 'hilfe', text: `Gesucht: Hilfe ${HILFE[b.art].was}`, cause: b.last, reason: `hat niemanden gefunden, der ${HILFE[b.art].dazu} übernimmt, und hängt ein Gesuch am Marktplatz aus`, bitte: b.id });
  }
  for (const v of Z.vereine) {
    const vors = npcByName(state, v.vors); if (!vors) continue;
    if (!v.ank) { v.ank = true; aushaengen(state, Z, { art: 'ankuendigung', von: vors.name, was: 'verein', text: `Neu: der ${v.name}, ${WOCHENTAG[v.tag]}s um ${v.h} Uhr ${v.ort}`, ref: { v: v.id }, cause: v.ev, reason: `hat den ${v.name} gegründet und gibt es im Dorf bekannt`, v: v.id }); continue; }
    if (v.m.length < MAX_MITGLIEDER - 2 && v.n >= 2 && !Z.aushaenge.some((a) => a.v === v.id && a.art === 'einladung' && state.t < a.bis) && zufall01('zus-bv', v.id, tag) < EINLADUNG_P)
      aushaengen(state, Z, { art: 'einladung', von: vors.name, was: 'verein', text: `${VEREIN_ARTEN[v.art].name}: neue Mitglieder sind willkommen (${WOCHENTAG[v.tag]}s um ${v.h} Uhr ${v.ort})`, ref: { v: v.id }, cause: v.ev2, reason: `hat im ${v.name} noch Platz (${v.m.length} Mitglieder) und lädt am Marktplatz zum Mitmachen ein`, v: v.id });
  }
  const w = state.fein?.wb;
  if (w?.status === 'angekuendigt' && Z.wbAank !== w.id && npcByName(state, w.ausr)) { Z.wbAank = w.id; aushaengen(state, Z, { art: 'ankuendigung', von: w.ausr, was: 'wettbewerb', text: 'Ein Wettbewerb steht bevor, alle sind eingeladen', ref: { wb: w.id }, cause: w.ev, reason: 'hat zu einem Wettbewerb eingeladen und macht den Wettbewerb am Marktplatz bekannt' }); }
  for (const n of sortiert(state)) { // Angebote: wer hilfsbereit oder geübt ist
    if (!erwachsen(n) || n.reise || Z.aushaenge.some((a) => a.von === n.name && a.art === 'angebot') || zufall01('zus-bang', n.name, tag) >= ANGEBOT_P) continue;
    const k = Object.entries(n.hobbies ?? {}).filter(([, r]) => r.skill >= 50).sort((x, y) => y[1].skill - x[1].skill || (x[0] < y[0] ? -1 : 1))[0];
    if ((zn(n).hilft ?? 0) >= 2) aushaengen(state, Z, { art: 'angebot', von: n.name, was: 'hilfe', text: 'Ich helfe gern beim Tragen und Reparieren', cause: n.lastActionEvent ?? null, reason: `hat schon ${zn(n).hilft}-mal geholfen und bietet es allen im Dorf an` });
    else if (k) aushaengen(state, Z, { art: 'angebot', von: n.name, was: 'unterricht', text: `Ich zeige gern, wie ${activity(k[0])?.label ?? k[0]} geht`, ref: { hobby: k[0] }, cause: n.lastActionEvent ?? null, reason: `kann ${activity(k[0])?.label ?? k[0]} gut (Können ${Math.round(k[1].skill)}) und will es weitergeben` });
  }
}

// Alle 30 Spielminuten: wer am Marktplatz ist, liest einen Aushang, den er noch nicht kennt
export function brettTakt(state) {
  const Z = state.zus, halb = Math.floor(state.t / 30), da_ = aktuell(state); if (!da_.length) return;
  for (const n of sortiert(state)) {
    if (!(n.action === 'social' && n.arrived) || !da(n)) continue;
    const a = da_.find((x) => x.von !== n.name && !kennt(n, x.id)); if (!a || zufall01('zus-lese', n.name, a.id, halb) >= LESE_P) continue;
    lesen(state, Z, n, a);
  }
}
function lesen(state, Z, n, a) {
  merke(n, a.id); a.gelesen.push(n.name); zusStat(state, 'aushangGelesen');
  addEpisode(n.mem, { t: state.t, who: [a.von], kind: 'aushang', feeling: 2, importance: 2, event: a.ev, text: `Am Schwarzen Brett habe ich gelesen: ${a.text}${a.von === 'Du' ? ' (von Dir)' : ` (von ${a.von})`}.` });
  reaktion(state, Z, n, a);
}
export function reaktion(state, Z, n, a) {
  if (a.von === 'Du') return duReaktion(state, n, a);
  const V = npcByName(state, a.von);
  if (a.art === 'gesuch' && a.bitte) {
    const b = bitteById(state, a.bitte); if (!b || b.status === 'erfuellt' || !V || !erwachsen(n) || n.reise) return;
    const w = hilfeWille(state, n, V, a.id * 7); if (w.ja && zufall01('zus-gh', a.id, n.name) < 0.5) { hilft(state, Z, b, V, n, null, w, a.ev, true); a.bis = Math.round(state.t); }
    return;
  }
  if (a.art === 'einladung' && a.v != null) {
    const v = vereinById(state, a.v); if (!v || v.m.includes(n.name) || !interessiert(n, v.art) || vereinOf(state, n.name).length >= 2 || v.m.length >= MAX_MITGLIEDER) return;
    if (zufall01('zus-gv', a.id, n.name) < 0.3 && !v.m.some((m) => aff(n, npcByName(state, m) ?? { name: m, rel: {} }) < -25)) vereinBeitreten(state, Z, v, n, a.ev, `hat die Einladung des ${v.name} am Schwarzen Brett gelesen und möchte ${activity(v.art)?.label ?? v.art} gern ausprobieren`);
  }
}
// Dein Aushang: Bewohner, die Dich mögen, antworten (kommen vorbei, helfen)
function duReaktion(state, n, a) {
  if (!erwachsen(n) || n.reise || a.antworten.includes(n.name) || !['gesuch', 'einladung'].includes(a.art)) return;
  const p = 0.2 + 0.5 * clamp((aff(n, 'Du') + 10) / 60, 0, 1);
  if (zufall01('zus-du-a', a.id, n.name) >= p) return;
  a.antworten.push(n.name);
  const id = emit(state, { type: 'aushang-antwort', actor: n.name, about: 'Du', cause: a.ev, reason: `hat Deinen Aushang am Schwarzen Brett gelesen, mag Dich (Zuneigung ${Math.round(aff(n, 'Du'))}) und ${a.art === 'gesuch' ? 'will helfen' : 'kommt vorbei'}`, text: `${n.name} antwortet auf Deinen Aushang` });
  adjust(n.rel, 'Du', { affection: 1.2, trust: 0.6, familiarity: 1.5 }, state.t); stir(n, 'freude', 3, { about: 'Du', why: 'hat Deinem Aushang geantwortet', t: state.t });
  addEpisode(n.mem, { t: state.t, who: ['Du'], kind: 'aushang', feeling: 8, importance: 3, event: id, text: `Ich habe auf Deinen Aushang geantwortet.` });
  zusStat(state, 'aushangAntwort');
}
export const describeBrett = (state, n) => {
  const out = []; const mein = aktuell(state).find((a) => a.von === n.name); if (mein) out.push(`Aushang: ${ART_WORT[mein.art]} „${mein.text}“`);
  const k = aktuell(state).filter((a) => kennt(n, a.id) && a.von !== n.name).length; if (k) out.push(`Kennt ${k} Aushang${k > 1 ? 'e' : ''} vom Schwarzen Brett`);
  return out;
};
