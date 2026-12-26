// Menschlicher, Teil 3, Nachtragen: Aus einer echten Kränkung (negative Erinnerung mit einem Gegenüber) wird Groll. Er hält je nach Wesen
// unterschiedlich lange (nachtragend: lange, vergebend: kurz), wird im Gespräch angesprochen und vergeht durch Entschuldigung oder
// Wiedergutmachung, mit der Zeit von selbst, oder er verhärtet. Zufall nur über mx3 (Annahme einer Entschuldigung).
import { emit, findEvent } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { DAY, DU, clamp, stat, sub, lebt } from './m3-basis.js';

// Erinnerungsarten, die eine Kränkung sein können, und wie man sie nennt (ohne Pronomen)
export const KRAENKUNG = {
  'verabredung-geplatzt': 'das Versetzen bei der Verabredung', beleidigung: 'die Beleidigung', rempler: 'das Anrempeln', streit: 'den Streit', spott: 'den Spott',
  luege: 'die Lüge', griff: 'den Griff in die Kasse', diebstahl: 'den Diebstahl', ungleich: 'die ungleiche Behandlung', schuld: 'das nicht zurückgezahlte Geld',
};
const MIN_GEFUEHL = 20, HALBWERT = 6, VERHAERTET_NACH = 10, VERGESSEN = 5;

const nachtragend = (n) => clamp(n.grudge ?? 1, 0.8, 2) / clamp(n.forgive ?? 1, 0.8, 2); // 0.4 (Otto) bis 2,5
export const halbwert = (n, g) => HALBWERT * nachtragend(n) * (g.hart ? 3 : 1); // Tage

// Eine Kränkung entsteht oder wächst (aus Erinnerung oder direkt, z. B. wenn du jemanden verspottest)
export function kraenke(state, n, von, { kind, gefuehl, text = '', cause = null }) {
  if (!n.m3 || von === n.name) return null;
  const G = (n.m3.groll ??= {}), basis = clamp(-gefuehl * 1.1, 10, 80) * Math.sqrt(nachtragend(n));
  let g = G[von];
  if (g) { g.wert = clamp(g.wert + basis * 0.6, 0, 100); g.t = state.t; return g; }
  const label = KRAENKUNG[kind] ?? 'eine Kränkung';
  g = G[von] = { wert: Math.round(clamp(basis, 8, 100)), t: state.t, seit: state.t, kind, grund: label, text, hart: false, angesprochen: null, abgelehnt: 0, event: null };
  g.event = emit(state, { type: 'groll', actor: n.name, about: von, cause, reason: `trägt ${von} etwas nach: ${label}`, text: `${n.name} trägt ${von} ${label} nach` });
  stir(n, 'aerger', 12, { about: von, why: `trägt ${von === DU ? 'dir' : von} ${label} nach`, t: state.t }); stat(state, 'groll'); sub(state, 'grollArt', kind);
  return g;
}

// Neue Erinnerungen prüfen: negative Erlebnisse mit einem Gegenüber werden zur Kränkung
export function grollScan(state, n) {
  const m = n.m3; let hoechst = m.ep ?? 0;
  for (const e of n.mem.episodes) {
    if (e.id <= (m.ep ?? 0)) continue;
    hoechst = Math.max(hoechst, e.id);
    if (!KRAENKUNG[e.kind] || e.feeling > -MIN_GEFUEHL || e.source !== 'selbst') continue;
    const von = e.who.find((x) => x !== n.name && lebt(state, x));
    if (von) kraenke(state, n, von, { kind: e.kind, gefuehl: e.feeling, text: e.text, cause: e.event && findEvent(state, e.event) ? e.event : null });
  }
  m.ep = hoechst;
  for (const k of m.offen ?? []) kraenke(state, n, k.von, k); // Kränkungen, die gerade erst geschehen sind (z. B. dein Spott)
  m.offen = [];
}

// Eine Entschuldigung oder Wiedergutmachung von `von` kommt an; Gegenüber n entscheidet nach Wesen. Gibt 'verziehen', 'milder' oder 'abgelehnt' zurück, sonst null.
export function entschuldigt(state, n, von, art, cause = null) {
  const g = n.m3?.groll?.[von]; if (!g) return null;
  const w = art === 'wieder' ? 0.2 : 0, aff = peekRelation(n.rel, von).affection;
  const p = 0.72 + w - 0.35 * ((n.grudge ?? 1) - 1) + 0.15 * ((n.forgive ?? 1) - 1) - (g.hart ? 0.4 : 0) - (g.wert > 70 ? 0.15 : 0) + (aff > 30 ? 0.1 : 0);
  g.angesprochen ??= state.t;
  if (rnd(state, 0, 1) < p) {
    g.wert *= (art === 'wieder' ? 0.15 : 0.35) * nachtragend(n); g.hart = false;
    if (g.wert < 10) return vergeben(state, n, von, art === 'wieder' ? 'Wiedergutmachung' : 'Entschuldigung', cause);
    adjust(n.rel, von, { affection: 1.5 }, state.t); sub(state, 'grollErgebnis', 'milder');
    return 'milder';
  }
  g.abgelehnt++; g.wert *= 0.92; sub(state, 'grollErgebnis', 'abgelehnt');
  if (g.abgelehnt >= 2 && g.wert >= 45 && !g.hart) verhaerte(state, n, von, g, 'hat die Entschuldigung schon zweimal nicht angenommen', cause);
  return 'abgelehnt';
}

function vergeben(state, n, von, womit, cause) {
  const g = n.m3.groll[von]; delete n.m3.groll[von]; (n.m3.vorbei ??= {})[von] = { ...g, wert: 0, vorbei: state.t };
  const id = emit(state, { type: 'verzeihen', actor: n.name, about: von, cause: cause ?? g.event, reason: `nimmt die ${womit} an und trägt ${g.grund} nicht mehr nach`, text: `${n.name} verzeiht ${von}` });
  adjust(n.rel, von, { affection: 3, trust: 1 }, state.t); feel(n, 4, `hat ${von} verziehen`, state.t); stat(state, 'verziehen'); sub(state, 'grollErgebnis', womit);
  addEpisode(n.mem, { t: state.t, who: [von], kind: 'versoehnung', feeling: 30, importance: 6, event: id, text: `Ich habe ${von === DU ? 'dir' : von} verziehen und trage nichts mehr nach.` });
  return 'verziehen';
}
function verhaerte(state, n, von, g, warum, cause) {
  g.hart = true; g.wert = Math.max(g.wert, 40);
  emit(state, { type: 'groll-verhaertet', actor: n.name, about: von, cause: cause ?? g.event, reason: `${warum} und trägt ${von === DU ? 'dir' : von} ${g.grund} jetzt hart nach`, text: `${n.name} verhärtet gegen ${von}` });
  stat(state, 'verhaertet');
}

// Jede Nacht: nachwirken, mit der Zeit abklingen oder verhärten
export function grollDaily(state, n) {
  const G = n.m3.groll; if (!G) return;
  for (const von of Object.keys(G)) {
    const g = G[von], tage = (state.t - g.seit) / DAY;
    if (von !== DU && !lebt(state, von)) { delete G[von]; continue; }
    g.wert *= 0.5 ** (1 / halbwert(n, g));
    if (g.wert >= 30 && von !== DU) adjust(n.rel, von, { affection: -0.05 * g.wert / 50 }, state.t); // wer etwas nachträgt, wird kühler
    if (!g.hart && tage >= VERHAERTET_NACH && g.wert >= (nachtragend(n) >= 1.5 ? 35 : 50) && (n.forgive ?? 1) <= 1 && !g.angesprochen) verhaerte(state, n, von, g, `hat sich seit ${Math.floor(tage)} Tagen nicht versöhnt`, null);
    if (g.wert < VERGESSEN) {
      delete G[von]; (n.m3.vorbei ??= {})[von] = { ...g, wert: 0, vorbei: state.t };
      const id = emit(state, { type: 'groll-vergangen', actor: n.name, about: von, cause: g.event, reason: `trägt ${g.grund} nach ${Math.max(1, Math.floor(tage))} Tagen nicht mehr nach`, text: `${n.name} ist nicht mehr verstimmt gegen ${von}` });
      addEpisode(n.mem, { t: state.t, who: [von], kind: 'versoehnung', feeling: 10, importance: 3, event: id, text: `Ich bin nicht mehr böse auf ${von === DU ? 'dich' : von}.` });
      stat(state, 'vergangen');
    }
  }
}

// Der stärkste Groll gegen jemanden (oder null)
export const grollGegen = (n, name) => { const g = n.m3?.groll?.[name]; return g && g.wert >= 8 ? g : null; };
export const grollListe = (n) => Object.entries(n.m3?.groll ?? {}).filter(([, g]) => g.wert >= 8).sort((a, b) => b[1].wert - a[1].wert);
