// Dinge in der Welt (state.dinge): Bänke, Brunnen, Bälle, Öfen, Lagerfeuer ... mit dem, was man damit tun kann.
// Ding: { id, art, name, x, y, kann: [Nutzungsarten], zustand?, besitzer?, quelle: 'kern' | 'welt' }. Höchstens 60 Dinge.
// Ohne Außenwelt legt der Kern beim Start ein paar plausible Dinge an den vorhandenen Orten an (fest, ohne Zufall).
// Von außen (Brücke, Minecraft) kommen Dinge über legeAn / aendere / entferne mit strenger Eingabeprüfung; Fehler ändern nichts.
import { emit, URHEBER_SPIELER } from './events.js';
import { W, H } from './world.js';
import { dingeAn, R2, tagesDeckel, zaehle, lebt } from './welt-basis.js';

export const KANN = ['sitzen', 'spielen', 'essen', 'trinken', 'arbeiten', 'anschauen', 'musizieren', 'ruhen', 'waermen', 'nehmen'];
export const MAX_DINGE = 60;
// So viele können ein Ding gleichzeitig nutzen
const PLAETZE = { sitzen: 2, spielen: 2, essen: 2, trinken: 2, arbeiten: 1, anschauen: 3, musizieren: 1, ruhen: 1, waermen: 4, nehmen: 2 };
export const plaetze = (d) => Math.max(...d.kann.map((k) => PLAETZE[k] ?? 1));
const NAME_OK = /^[\p{L}\p{N}_ -]+$/u, ID_OK = /^[A-Za-z0-9_.:,-]+$/;
export const GRENZE = { art: 24, name: 28, id: 24, zustand: 16, kann: 4 };

// Ein paar Dinge an den vorhandenen Orten (Marktplatz, Park, Bäckerei, Büro)
const START = [
  ['bank', 'Parkbank', 700, 395, ['sitzen', 'ruhen']], ['brunnen', 'Brunnen', 780, 450, ['trinken', 'anschauen']], ['ball', 'Ball', 860, 520, ['spielen', 'nehmen']],
  ['blumenbeet', 'Blumenbeet', 880, 385, ['anschauen']], ['bank', 'Marktbank', 395, 340, ['sitzen']], ['feuerstelle', 'Feuerstelle', 470, 270, ['waermen', 'anschauen']],
  ['drehorgel', 'Drehorgel', 550, 250, ['musizieren', 'anschauen']], ['ofen', 'Backofen', 95, 75, ['arbeiten', 'waermen']], ['tisch', 'Backstubentisch', 170, 108, ['sitzen', 'arbeiten']],
  ['schreibtisch', 'Schreibtisch', 800, 85, ['arbeiten']],
];

const text = (v, max, feld, pflicht = false) => {
  if (v === undefined || v === null) return pflicht ? [null, `${feld} fehlt.`] : [undefined, null];
  if (typeof v !== 'string' || !v.trim()) return [null, `${feld} muss ein nicht leerer Text sein.`];
  if (v.trim().length > max) return [null, `${feld} ist zu lang (höchstens ${max} Zeichen).`];
  if (feld !== 'id' && !NAME_OK.test(v.trim())) return [null, `${feld}: nur Buchstaben, Ziffern, Leerzeichen, _ und -.`];
  return [v.trim(), null];
};
// Prüft ein Ding von außen. teil: true = nur die gegebenen Felder (ändern). Gibt [felder, fehlertext] zurück.
export function pruefeDing(state, m, teil = false) {
  const f = {};
  for (const [feld, max] of [['art', GRENZE.art], ['name', GRENZE.name], ['zustand', GRENZE.zustand]]) {
    const [v, e] = text(m[feld], max, feld, !teil && feld !== 'zustand' && feld !== 'name'); if (e) return [null, e]; if (v !== undefined) f[feld] = v;
  }
  for (const [feld, max] of [['x', W], ['y', H]]) {
    if (m[feld] === undefined && teil) continue;
    if (typeof m[feld] !== 'number' || !Number.isFinite(m[feld]) || m[feld] < 0 || m[feld] > max) return [null, `${feld} muss eine Zahl auf der Karte sein (0 bis ${max}).`];
    f[feld] = R2(m[feld]);
  }
  if (m.kann !== undefined || !teil) {
    if (!Array.isArray(m.kann) || !m.kann.length || m.kann.length > GRENZE.kann) return [null, `kann muss eine Liste mit 1 bis ${GRENZE.kann} Nutzungsarten sein.`];
    if (m.kann.some((k) => !KANN.includes(k)) || new Set(m.kann).size !== m.kann.length) return [null, `kann: nur verschiedene Werte aus ${KANN.join(', ')}.`];
    f.kann = [...m.kann];
  }
  if (m.besitzer !== undefined && m.besitzer !== null) {
    if (typeof m.besitzer !== 'string' || !state.npcs.some((n) => n.name === m.besitzer)) return [null, 'besitzer muss der Name eines Bewohners sein.'];
    f.besitzer = m.besitzer;
  }
  return [f, null];
}
export const pruefeId = (id) => (typeof id === 'string' && id.length >= 1 && id.length <= GRENZE.id && ID_OK.test(id) ? null : `id: 1 bis ${GRENZE.id} Zeichen aus Buchstaben, Ziffern und _ . : , -.`);

const geaendert = (state) => { state.dingeV = (state.dingeV ?? 0) + 1; };
export const findeDing = (state, id) => (state.dinge ?? []).find((d) => d.id === id) ?? null;
const meldung = (state, text, grund) => { if (tagesDeckel(state, { name: 'Welt' }, 'ding', 6)) emit(state, { type: 'ding-welt', actor: URHEBER_SPIELER, reason: grund, text }); };

// Startdinge (ohne Zufall): entstehen beim ersten Schritt oder bei der ersten Meldung von außen, nie bei 'aus' (dann bleibt der Stand unberührt)
export function initDinge(state) {
  if (!dingeAn(state) || state.dinge) return;
  state.dinge = START.map(([art, name, x, y, kann], i) => ({ id: `k${i + 1}`, art, name, x, y, kann: [...kann], quelle: 'kern' }));
  state.dingeSeq = START.length; state.dingeV = 1;
}
// Legt ein Ding an; eine vorhandene id aus der Welt wird stattdessen aktualisiert (Minecraft meldet dieselben Dinge mehrfach).
export function legeAn(state, m, quelle = 'welt') {
  const [f, e] = pruefeDing(state, m); if (e) return { fehler: e };
  initDinge(state);
  let id = m.id;
  if (id !== undefined) { const ie = pruefeId(id); if (ie) return { fehler: ie }; } else id = `k${(state.dingeSeq = (state.dingeSeq ?? 0) + 1)}`;
  const alt = findeDing(state, id);
  if (alt) return alt.quelle === 'welt' && quelle === 'welt' ? aendere(state, id, m) : { fehler: `Ein Ding mit der id "${id}" gibt es schon.` };
  if ((state.dinge ??= []).length >= MAX_DINGE) return { fehler: `Zu viele Dinge (höchstens ${MAX_DINGE}).` };
  const d = { id, art: f.art, name: f.name ?? f.art, x: f.x, y: f.y, kann: f.kann, ...(f.zustand ? { zustand: f.zustand } : {}), ...(f.besitzer ? { besitzer: f.besitzer } : {}), quelle };
  state.dinge.push(d); geaendert(state); zaehle(state, 'dingeNeu');
  if (quelle === 'welt') meldung(state, `In Kleinfeld steht jetzt ${d.name}.`, 'hat etwas in die Welt gestellt');
  return { ding: d, neu: true };
}
export function aendere(state, id, m) {
  initDinge(state);
  const d = findeDing(state, id); if (!d) return { fehler: `Unbekanntes Ding "${String(id).slice(0, 24)}".` };
  const [f, e] = pruefeDing(state, m, true); if (e) return { fehler: e };
  let diff = false;
  for (const k of Object.keys(f)) if (JSON.stringify(d[k]) !== JSON.stringify(f[k])) { d[k] = f[k]; diff = true; }
  if (m.zustand === null && d.zustand) { delete d.zustand; diff = true; }
  if (diff) geaendert(state);
  return { ding: d, neu: false };
}
export function entferne(state, id) {
  initDinge(state);
  const i = (state.dinge ?? []).findIndex((d) => d.id === id); if (i < 0) return { fehler: `Unbekanntes Ding "${String(id).slice(0, 24)}".` };
  const [d] = state.dinge.splice(i, 1); geaendert(state);
  for (const n of state.npcs) { if (n.nutzt?.id === id) delete n.nutzt; if (n.warte?.id === id) delete n.warte; if (n.dinge?.[id]) delete n.dinge[id]; if (n.suche?.ding === id) delete n.suche; }
  if (d.quelle === 'welt') meldung(state, `${d.name} ist aus Kleinfeld verschwunden.`, 'hat etwas aus der Welt genommen');
  return { ding: d };
}

// Dinge in der Nähe, nächstes zuerst; art: nur Dinge mit dieser Nutzungsart
export function naheDinge(state, p, radius, art = null) {
  const out = [];
  for (const d of state.dinge ?? []) {
    if (art && !d.kann.includes(art)) continue;
    const dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd <= radius) out.push([dd, d]);
  }
  return out.sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1)).map((x) => x[1]);
}
// Wer nutzt ein Ding gerade (angekommene Nutzer)
export const nutzer = (state, id) => state.npcs.filter((o) => lebt(o) && o.nutzt?.id === id && o.nutzt.da);
// Kompakte Form für die Brücke
// Eigene Bauwerke (bau-eigen.js): Grundform und Größe, damit Minecraft sie abbilden kann; bei festen Bauwerken nichts
const eigenInfo = (state, d) => { const b = state.bauEigen && Object.hasOwn(state.bauEigen, d.bau) ? state.bauEigen[d.bau] : null; return b ? { bauArt: b.art, bauGroesse: b.g } : {}; };
export const dingeKompakt = (state) => (state.dinge ?? []).map((d) => ({ id: d.id, art: d.art, name: d.name, x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10, kann: d.kann, ...(d.zustand ? { zustand: d.zustand } : {}), ...(d.besitzer ? { besitzer: d.besitzer } : {}),
  ...(d.bau ? { bauwerk: d.bau, ...(d.fortschritt !== undefined ? { fortschritt: d.fortschritt } : {}), ...(d.erbauer ? { erbauer: d.erbauer } : {}), ...(d.baujahr ? { baujahr: d.baujahr } : {}), ...eigenInfo(state, d) } : {}) })); // Bauwerke und Baustellen des Jahreslaufs (bau-werk-plan.js): fortschritt 0..1 nur bei der Baustelle
