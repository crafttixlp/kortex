// Vertiefung: Suchfunktion, Gerüchtewege, Lesezeichen und gleichbleibende Stimme (14d, Mehr Werkzeuge für dich). Alles reine Abfragen auf dem wirklichen Zustand
// (Gedächtnis der Bewohner, Ereignisprotokoll): kein Zufall, keine Änderung des Zustands, mit einer Ausnahme: Lesezeichen legt einen kleinen Eintrag an (deine Handlung).
// frageDorf: „Wer weiß von meinem Streit mit Bertram?“ in Worten. geruechtWeg: über welche Stationen ein Gerücht gewandert ist und wie sicher es dabei blieb.
import { causeChain, findEvent } from './events.js';
import { v3Fach, v3An, npcByName, tagVon, decke, STELL } from './v3-basis.js';

const SPIELER = 'Du';
const SCHLUESSEL = {
  streit: ['streit', 'zank', 'ärger', 'krach', 'spott', 'beleidig', 'kränk', 'versprechen-gebrochen'], geheimnis: ['geheimnis', 'anvertraut'], geschenk: ['geschenk'], hilfe: ['hilf', 'beistand', 'geholfen'],
  liebe: ['lieb', 'verliebt', 'paar', 'kuss'], gerücht: ['gerücht', 'geruecht', 'tratsch'], fest: ['fest', 'feier'], unglück: ['unglück', 'brand', 'sturm', 'hochwasser'], lüge: ['lüge', 'gelogen'], versöhnung: ['versöhn', 'entschuldig', 'verzeih', 'vertrag'],
};
const KIND_ZU = { streit: ['streit', 'spott', 'beleidigung', 'erinnerung-streit', 'missverstaendnis', 'versprechen-gebrochen'], geheimnis: ['geheimnis', 'anvertraut'], geschenk: ['geschenk'], hilfe: ['hilfe', 'beistand'], liebe: ['liebe'], gerücht: ['geruecht'], fest: ['fest'], unglück: ['unglueck'], lüge: ['luege'], versöhnung: ['entschuldigung', 'verzeihen', 'klaerung'] };
const stamm = (s) => s.toLowerCase().replace(/[^a-zäöüß-]/g, '');
// Wer in der Frage vorkommt: Bewohnernamen und „Du“ (mein, mir, ich ...)
export function frageLesen(state, text) {
  const t = ` ${String(text ?? '').toLowerCase().slice(0, 200)} `, namen = state.npcs.map((n) => n.name).filter((nm) => new RegExp(`(^|[^a-zäöüß])${nm.toLowerCase()}([^a-zäöüß]|$)`).test(t));
  const ich = /(^|[^a-zäöüß])(mein|meine|meinem|meinen|meiner|mir|mich|ich)([^a-zäöüß]|$)/.test(t);
  const themen = Object.keys(SCHLUESSEL).filter((k) => SCHLUESSEL[k].some((w) => t.includes(w)));
  return { namen: ich ? [SPIELER, ...namen] : namen, themen };
}
export function frageDorf(state, text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const q = frageLesen(state, text), treffer = [];
  if (!q.namen.length && !q.themen.length) return { frage: text.slice(0, 200), namen: [], themen: [], treffer: [], antwort: 'Dazu habe ich keinen Namen und kein Thema erkannt. Frage etwa: Wer weiß von meinem Streit mit Bertram?' };
  const passt = (e, n) => {
    const rest = q.namen.filter((m) => m !== n.name); if (!rest.every((m) => e.who.includes(m) || e.text.includes(m))) return false;
    if (!q.themen.length) return true;
    return q.themen.some((k) => KIND_ZU[k].includes(e.kind) || SCHLUESSEL[k].some((w) => e.text.toLowerCase().includes(w)));
  };
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) {
    const e = (n.mem?.episodes ?? []).filter((x) => passt(x, n)).sort((a, b) => b.importance - a.importance || b.t - a.t)[0];
    if (e) treffer.push({ wer: n.name, art: e.source === 'selbst' ? 'dabei gewesen' : `gehört von ${e.source}`, text: e.text.slice(0, 140), t: Math.round(e.t), sicher: e.certainty, ev: e.event ?? null });
  }
  treffer.sort((a, b) => (a.art === 'dabei gewesen' ? 0 : 1) - (b.art === 'dabei gewesen' ? 0 : 1) || b.sicher - a.sicher);
  const ereignisse = state.events.filter((e) => e.type !== 'gespraech' && e.type !== 'handlung' && (q.namen.includes(e.actor) || q.namen.includes(e.about)) && (!q.themen.length || q.themen.some((k) => SCHLUESSEL[k].some((w) => `${e.type} ${e.text}`.toLowerCase().includes(w))))).slice(-5).map((e) => ({ id: e.id, t: Math.round(e.t), text: e.text }));
  const wissen = treffer.map((x) => x.wer);
  return { frage: text.slice(0, 200), namen: q.namen, themen: q.themen, treffer: treffer.slice(0, 12), ereignisse, antwort: wissen.length ? `Davon wissen: ${wissen.slice(0, 8).join(', ')}.` : 'Dazu weiß im Dorf niemand etwas.' };
}
// Gerüchtewege: die Stationen eines Gerüchts über eine Person (alt nach neu): wer es wann von wem hörte und wie sicher er oder sie es hielt
export function geruechtWeg(state, ueber) {
  if (typeof ueber !== 'string' || ueber.length > 40) return null;
  const st = [];
  for (const n of state.npcs) for (const e of n.mem?.episodes ?? []) if (e.kind === 'geruecht' && (e.who.includes(ueber) || e.text.includes(ueber)) && n.name !== ueber) st.push({ wer: n.name, von: e.source && e.source !== 'selbst' ? e.source : null, t: Math.round(e.t), sicher: e.certainty, text: e.text.slice(0, 140), ev: e.event ?? null });
  for (const n of state.npcs) for (const k of n.mem?.knowledge ?? []) if (k.about === ueber && k.source && k.source !== 'selbst' && n.name !== ueber && !st.some((s) => s.wer === n.name && s.von === k.source)) st.push({ wer: n.name, von: k.source, t: Math.round(k.t ?? 0), sicher: k.certainty, text: `${k.fact}`.slice(0, 140), ev: null });
  st.sort((a, b) => a.t - b.t || a.wer.localeCompare(b.wer));
  const tiefe = (s, seen = new Set()) => (s.von && !seen.has(s.von) ? 1 + Math.max(0, ...st.filter((x) => x.wer === s.von).map((x) => tiefe(x, new Set([...seen, s.von])))) : 0);
  const stationen = st.slice(0, 12).map((s) => ({ ...s, stufe: tiefe(s) }));
  const ersterWert = stationen[0]?.sicher ?? null, letzterWert = stationen.length ? stationen[stationen.length - 1].sicher : null;
  return { ueber, stationen, verformung: stationen.length >= 2 ? { von: ersterWert, nach: letzterWert, text: letzterWert < ersterWert ? 'Auf dem Weg ist das Gerücht unsicherer geworden.' : 'Das Gerücht hat sich auf dem Weg gehalten.' } : null };
}
// Lesezeichen: besondere Momente markieren und wieder ansehen (deine Handlung; der Eintrag ist dein eigener Zustand im Spielstand, höchstens 24)
export function zeichenSetzen(state, { ev = null, notiz = '' } = {}) {
  const V = v3Fach(state); if (!V) return { fehler: 'Lesezeichen sind aus (einstellung vertiefung3 "an").' };
  const id = ev ?? (state.events.length ? state.events[state.events.length - 1].id : null), e = id != null ? findEvent(state, id) : null;
  if (id != null && !e) return { fehler: 'Dieses Ereignis ist nicht mehr im Protokoll.' };
  const z = { id: ++V.zeichenSeq, t: Math.round(state.t), tag: tagVon(state), ev: id, titel: e ? e.text.slice(0, 100) : 'Ein Moment im Dorf', notiz: String(notiz ?? '').slice(0, 80) };
  V.zeichen.push(z); decke(V.zeichen, STELL.zeichen); return { zeichen: z };
}
export const zeichenListe = (state) => (state.v3?.zeichen ?? []).map((z) => ({ ...z }));
export function zeichenLoeschen(state, id) { const V = state.v3; const i = V?.zeichen.findIndex((z) => z.id === id) ?? -1; if (i < 0) return false; V.zeichen.splice(i, 1); return true; }
export function zeichenAnsehen(state, id) {
  const z = state.v3?.zeichen.find((x) => x.id === id); if (!z) return null;
  return { zeichen: { ...z }, ereignis: z.ev != null ? (findEvent(state, z.ev) ?? null) : null, kette: z.ev != null ? causeChain(state, z.ev, 8).map((e) => ({ id: e.id, t: Math.round(e.t), text: e.text, grund: e.reason })) : [] };
}
// Gleichbleibende Stimme: wenige echte Beispielsätze des Bewohners (aus den letzten Gesprächen), die bei jedem Sprachmodell-Aufruf mitgehen können
export function stimmeBeispiele(state, name, max = 3) {
  const n = npcByName(state, name); if (!n) return null;
  const aus = []; for (const rec of [...(state.talks ?? [])].reverse()) for (const t of rec.turns ?? []) if (t.speaker === name && !t.antwort && t.text.length >= 12 && t.text.length <= 120 && !aus.includes(t.text)) aus.push(t.text);
  return aus.slice(0, Math.max(1, Math.min(5, max)));
}
void v3An;
