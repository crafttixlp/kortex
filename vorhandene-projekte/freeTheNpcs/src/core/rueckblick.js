// Rückblick: die Lebenslinie eines Bewohners (auch eines Verstorbenen) mit den wichtigsten Momenten: erste Freundschaft, größter Streit,
// entdecktes Hobby, gewonnene Wahl, Verlust, Familie, Spitznamen und Charakterwandel. Sie entsteht aus prägenden Erinnerungen (Episoden),
// Beziehungsstufen, der Dorfchronik und den Ereignissen. REINE LESEFUNKTION: ändert nichts, zieht keinen Zufall, schaltet nichts ein (auch bei 'aus' erreichbar).
// Ergebnis: Liste { t, art, text, ev } nach Zeit, höchstens MAX_MOMENTE; ev = Ereignis-id, wenn eines dazu passt, sonst null.
import { dayNo } from './world.js';

export const MAX_MOMENTE = 14;
const STREIT = ['streit', 'spott', 'beleidigung', 'missverstaendnis', 'luege', 'diebstahl', 'versprechen-gebrochen'];
const ROUTINE = ['gespraech', 'tagesnotiz', 'gruss', 'plaudern', 'gemeinsame-zeit', 'ort', 'wetter', 'traum', 'laune'];
const FREUND = ['freund', 'enger-freund'];

const evId = (state, f) => state.events.find(f)?.id ?? null;
const evText = (state, t, type, text) => evId(state, (e) => e.t === t && e.type === type && e.text === text);

export function lebenslinie(state, wer) {
  const n = state.npcs.find((x) => (Number.isInteger(wer) ? x.id === wer : x.name === wer));
  if (n) return fertig(lebend(state, n));
  const v = (state.verstorbene ?? []).find((x) => (Number.isInteger(wer) ? x.id === wer : x.name === wer));
  return v ? fertig(verstorben(state, v)) : [];
}

function lebend(state, n) {
  const out = [], add = (t, art, text, ev = null) => { if (Number.isFinite(t) && text) out.push({ t: Math.round(t), art, text, ev }); };
  const eps = n.mem?.episodes ?? [], chron = state.chronik ?? [];
  // erste Freundschaft: die früheste Stufe „Freund“ gegenüber irgendwem
  let ers = null;
  for (const [o, r] of Object.entries(n.rel ?? {})) { const m = r.milestones?.find((x) => FREUND.includes(x.to)); if (m && (!ers || m.t < ers.t)) ers = { t: m.t, o }; }
  if (ers) add(ers.t, 'freundschaft', `Wird mit ${ers.o} befreundet (Tag ${dayNo(ers.t)}).`, evId(state, (e) => e.type === 'beziehung' && e.actor === n.name && e.about === ers.o && e.t === ers.t));
  // größter Streit: das schlimmste Erlebnis dieser Art
  const st = eps.filter((e) => STREIT.includes(e.kind) && e.feeling < 0).sort((a, b) => a.feeling * a.importance - b.feeling * b.importance || a.t - b.t)[0];
  if (st) add(st.t, 'streit', st.text, st.event);
  // Hobby entdeckt
  const h = chron.find((e) => e.type === 'hobby' && e.actor === n.name && /gefunden/.test(e.text));
  if (h) add(h.t, 'hobby', h.text, evText(state, h.t, 'hobby', h.text));
  // Wahl gewonnen
  const m = state.macht, amt = [...(m?.history ?? []).filter((x) => x.name === n.name).map((x) => x.from), ...(m?.stimme === n.name ? [m.since] : [])].filter((x) => x != null).sort((a, b) => a - b)[0];
  if (amt != null) { const w = chron.find((e) => e.type === 'wahl' && e.text.includes(`${n.name} wird`) && Math.abs(e.t - amt) < 2880); add(amt, 'wahl', `Wird zur Dorfstimme gewählt (Tag ${dayNo(amt)}).`, w ? evText(state, w.t, 'wahl', w.text) : null); }
  // Verlust: der schwerste
  const vl = eps.filter((e) => e.kind === 'verlust').sort((a, b) => a.feeling - b.feeling || a.t - b.t)[0];
  if (vl) add(vl.t, 'verlust', vl.text, vl.event);
  // Familie: Paar, Kinder, Erbe
  for (const e of eps.filter((x) => ['geburt', 'liebe', 'paar', 'erbe', 'lebensabschnitt'].includes(x.kind) && x.importance >= 6).slice(0, 4)) add(e.t, e.kind === 'erbe' ? 'erbe' : 'familie', e.text, e.event);
  // Spitznamen und Charakterwandel
  for (const w of (state.ll?.witze ?? []).filter((x) => x.holder === n.name).slice(0, 2)) add(w.t, 'spitzname', `Bekommt den Spitznamen „${w.nick}“ von ${w.coiner}.`, w.ev);
  for (const w of n.ll?.w ?? []) add(w.t, 'wandel', w.art === 'misstrauen' ? 'Wird misstrauischer nach vielen Enttäuschungen.' : 'Wird großzügiger nach viel erfahrener Hilfe.', w.ev);
  // bis mindestens drei Momente: die prägendsten übrigen Erlebnisse
  if (out.length < 6) for (const e of eps.filter((x) => !ROUTINE.includes(x.kind) && x.importance >= 5 && !out.some((o) => o.text === x.text)).sort((a, b) => b.importance - a.importance || a.t - b.t).slice(0, 6 - out.length)) add(e.t, 'erlebnis', e.text, e.event);
  if (out.length < 3) for (const e of eps.filter((x) => !ROUTINE.includes(x.kind) && x.importance >= 3 && !out.some((o) => o.text === x.text)).sort((a, b) => b.importance - a.importance || a.t - b.t).slice(0, 3 - out.length)) add(e.t, 'erlebnis', e.text, e.event);
  return out;
}
function verstorben(state, v) {
  const out = [{ t: Math.round(v.t), art: 'tod', text: `Stirbt im Alter von ${v.age} Jahren.`, ev: v.eventId ?? null }];
  for (const w of (state.ll?.witze ?? []).filter((x) => x.holder === v.name).slice(0, 2)) out.push({ t: w.t, art: 'spitzname', text: `Bekam den Spitznamen „${w.nick}“ von ${w.coiner}.`, ev: w.ev });
  return out;
}
function fertig(liste) {
  const gesehen = new Set(), out = [];
  for (const x of liste.sort((a, b) => a.t - b.t || a.art.localeCompare(b.art))) { if (gesehen.has(x.text)) continue; gesehen.add(x.text); out.push(x); }
  return out.slice(0, MAX_MOMENTE);
}
