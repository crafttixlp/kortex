// Gewöhnung, Abhängigkeit, Entzug, Einsicht und der Weg zurück: einmal pro Nacht für jeden Erwachsenen.
// Alles aus den eigenen Zahlen; kein Zufall nötig (der Rückfall entsteht im Alltag, siehe rausch-nutz.js).
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { debtsOf } from './economy.js';
import { maybeSecret } from './geheimnis.js';
import { MITTEL, IDS, DAY, ABHAENGIG, ENTZUG_AB, SAUBER_TAGE, EINSICHT_STOPP, clamp, abhaengig, suechtige, maxSuechtig, suchtWort, rstat } from './rausch-daten.js';
import { kummer } from './rausch-nutz.js';

const woche = (state, r) => r.konsumAt.filter((t) => state.t - t < 7 * DAY).length;

export function suchtDaily(state, n, r) {
  const voll = suechtige(state).length >= maxSuechtig(state), meine = abhaengig(n);
  let last = 0;
  for (const m of IDS) {
    const M = MITTEL[m], used = r.heute[m] ?? 0;
    if (used) { // Gebrauch baut Abhängigkeit auf: mehr bei Anfälligkeit und Kummer, mehr bei mehreren Dosen am Tag
      const lim = voll && meine !== m ? ABHAENGIG - 0.01 : 1; // das Dorf trägt nur begrenzt viele zugleich
      r.sucht[m] = Math.min(lim, clamp(r.sucht[m] + M.sucht * r.anfaellig * (0.7 + 0.6 * kummer(n)) * (1 + 0.4 * Math.min(3, used - 1)), 0, 1));
    } else r.sucht[m] = Math.max(0, r.sucht[m] - (r.sauber ? 0.012 : 0.006));
    r.gewoehnung[m] = used ? r.gewoehnung[m] : r.gewoehnung[m] * 0.96;
    if (used || r.sucht[m] > 0) last += M.schaden * ((used ? 1 : 0.4) * (0.4 + r.sucht[m])); // nur Konsum oder bestehende Bindung belastet; wer nie etwas nimmt, verliert nichts
  }
  r.heute = {};
  if (n.gesund) n.gesund.wert = Math.min(n.gesund.wert, Math.max(25, n.gesund.wert - 6 * last)); // hebt nie an (gesundheit.js geht bis 5 herunter); die Last für die Gesundheit; Krankheitsrisiko und Alter (gesundheit.js) folgen daraus
  const m = abhaengig(n);
  if (m && !r.suchtEvent) klar(state, n, r, m);
  einsicht(state, n, r, m);
  if (m && r.einsicht >= EINSICHT_STOPP && !r.stoppt && !r.entzug) r.stoppt = { mittel: m, seit: state.t };
  entzug(state, n, r);
  sauber(state, n, r);
  if (r.fehlStunden >= 4) r.fehl++; else r.fehl = Math.max(0, r.fehl - 0.5);
  r.fehlStunden = 0;
}

// Die Abhängigkeit wird deutlich: Ereignis, Geheimnis, Erinnerung
function klar(state, n, r, m) {
  const M = MITTEL[m], w = woche(state, r);
  r.suchtEvent = emit(state, { type: 'sucht', actor: n.name, cause: r.lastEv ?? n.lastActionEvent, reason: `kommt ohne ${M.name} kaum noch aus (${suchtWort(r.sucht[m])}, in der letzten Woche ${w}-mal genommen)`, text: `${n.name} ist auf ${M.name} angewiesen` });
  rstat(state, 'sucht'); (r.suchtStat ??= []).push({ t: state.t, mittel: m }); if (r.suchtStat.length > 6) r.suchtStat.shift();
  stir(n, 'angst', 15, { why: `merkt, dass ${M.name} zu viel wird`, t: state.t }); stir(n, 'trauer', 10, { why: `kommt von ${M.name} nicht los`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'rausch', feeling: -25, importance: 6, event: r.suchtEvent, text: `Ich merke, dass ich ${M.name} brauche.` });
  maybeSecret(state, n, 'rausch', { about: null, fact: `${n.name} kommt von ${M.name} nicht mehr los`, eventId: r.suchtEvent });
}

// Einsicht = der Wunsch aufzuhören: wächst mit Folgen (Gesundheit, Schulden, Arbeit, Kater) und mit Gesprächen, sinkt ohne Abhängigkeit
function einsicht(state, n, r, m) {
  let d = r.sauber ? -0.002 : -0.01;
  if (m) d = 0.012 + (n.gesund?.wert < 55 ? 0.01 : 0) + (debtsOf(state, n.name, 'to').length ? 0.01 : 0) + (r.fehl >= 2 ? 0.01 : 0) + (r.kater ? 0.008 : 0);
  r.einsicht = clamp(r.einsicht + d, 0, 1);
}

// Wer nichts mehr nimmt (aus Einsicht, Geldmangel oder weil es nichts gibt), kommt nach anderthalb Tagen in den Entzug
function entzug(state, n, r) {
  const e = r.entzug;
  if (e) { // vorbei? dann bleibt die Gewöhnung zurück, der saubere Weg beginnt
    if (state.t < e.seit + e.tage * DAY) return;
    r.entzug = null; r.sucht[e.mittel] *= 0.45; r.sauber = { mittel: e.mittel, seit: state.t, tage: 0, event: e.event }; feel(n, 6, 'hat den Entzug überstanden', state.t);
    return;
  }
  for (const m of IDS) {
    const M = MITTEL[m];
    if (r.sucht[m] < ENTZUG_AB || state.t - (r.letzte[m] ?? -Infinity) < 36 * 60 || r.sauber) continue;
    const tage = Math.max(1, Math.round((state.t - (r.letzte[m] ?? 0)) / DAY)), schwer = clamp(0.35 + 0.8 * r.sucht[m] * (0.6 + 0.5 * M.staerke), 0.2, 1);
    const frei = r.stoppt?.mittel === m, grund = frei ? `will aufhören (Einsicht ${Math.round(r.einsicht * 100)} %) und hat seit ${tage} ${tage === 1 ? 'Tag' : 'Tagen'} nichts mehr genommen` : n.money < M.preis ? `hat kein Geld mehr für ${M.name} und bekommt seit ${tage} ${tage === 1 ? 'Tag' : 'Tagen'} nichts mehr` : `bekommt seit ${tage} ${tage === 1 ? 'Tag' : 'Tagen'} kein ${M.name} mehr`;
    const laut = state.t - (r.ereignisAt.entzug ?? -Infinity) >= 6 * DAY; // sonst ohne eigenes Ereignis: das Protokoll bleibt lesbar
    if (laut) r.ereignisAt.entzug = state.t;
    const id = laut ? emit(state, { type: 'entzug', actor: n.name, cause: r.suchtEvent ?? r.lastEv ?? n.lastActionEvent, reason: `${grund} (Entzug, ${suchtWort(r.sucht[m])})`, text: `${n.name} macht einen Entzug durch` }) : null;
    r.entzug = { mittel: m, seit: state.t, schwere: schwer, tage: Math.round(2 + 6 * schwer), event: id, jetzt: schwer }; rstat(state, 'entzug');
    stir(n, 'angst', 12, { why: `ist im Entzug von ${M.name}`, t: state.t }); if (id) addEpisode(n.mem, { t: state.t, who: [], kind: 'rausch', feeling: -30, importance: 6, event: id, text: `Ich bin im Entzug von ${M.name}.` });
    return;
  }
}

// Saubere Zeit zählen; nach SAUBER_TAGE Tagen ist die Person frei (und darf anderen helfen)
function sauber(state, n, r) {
  const s = r.sauber;
  if (!s) return;
  s.tage = Math.floor((state.t - s.seit) / DAY);
  if (s.tage < SAUBER_TAGE) return;
  r.sauber = null; // die saubere Zeit endet immer; ein späterer Rückfall kann wieder zu Sucht und Entzug führen
  if (!r.suchtEvent) return; // bloße Gewohnheit: kein großes Ereignis
  const M = MITTEL[s.mittel];
  const id = emit(state, { type: 'rausch-frei', actor: n.name, cause: s.event ?? r.suchtEvent, reason: `ist seit ${s.tage} Tagen ohne ${M.name} und will dabei bleiben${r.begleiter ? `; ${r.begleiter} hat geholfen` : ''}`, text: `${n.name} ist frei von ${M.name}` });
  r.frei.push({ mittel: s.mittel, t: state.t }); if (r.frei.length > 6) r.frei.shift(); r.suchtEvent = null; r.stoppt = null; r.sucht[s.mittel] = Math.min(r.sucht[s.mittel], 0.1); rstat(state, 'frei');
  stir(n, 'stolz', 45, { why: `ist seit ${s.tage} Tagen frei von ${M.name}`, t: state.t }); stir(n, 'freude', 25, { why: 'hat es geschafft', t: state.t }); feel(n, 15, 'ist frei von Rausch', state.t);
  addEpisode(n.mem, { t: state.t, who: r.begleiter ? [r.begleiter] : [], kind: 'rausch', feeling: 55, importance: 8, event: id, dim: 'tuechtig', text: `Ich habe es geschafft: ${s.tage} Tage ohne ${M.name}.` });
}
