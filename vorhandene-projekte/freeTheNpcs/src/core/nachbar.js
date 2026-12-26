// Nachbardorf: Kleinfelder entscheiden selbst zu reisen (Handel bei Überschuss oder Knappheit, Besuch aus Neugier oder Geselligkeit),
// sind dann einige Stunden weg (n.reise, außerhalb der Karte, ohne Schritt und Entscheidung), bringen Waren, Geld, Neuigkeiten und Gerüchte mit.
// Daraus kann Rivalität oder Verbundenheit als Dorfhaltung entstehen (W.haltung). Jedes Ereignis mit Akteur, Grund und Ursache.
// W.ort = { name, bew: [{ name, beruf, ruf }] } (6 bis 8 leichte Bewohner); W.nach: [{ id, von, host, beruf, art, sub, ueber, t, ev }] (höchstens 6).
import { emit } from './events.js';
import { flow } from './economy.js';
import { adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { addItem } from './village.js';
import { HOMES } from './world.js';
import { vorratVon, capE } from './natur-ernte.js';
import { wissenZustand, wstat, zufall01, clamp, R2, lebt, erwachsen, zeitInfo, deckel, liste, DAY, MAX_NACHRICHTEN } from './wissen-basis.js';

const MUSSE = ['wander', 'relax', 'hobby'], PAUSE = 3 * DAY;
const WARE = ['Brot', 'Brezel', 'Kuchen', 'Blumen', 'Gemüse'];

// Warum n gerade reisen möchte (oder nicht): { zweck, v, grund }; v ist die Stärke des Wunsches
function reiseGrund(state, n, W, Z) {
  const V = vorratVon(n), H = W.haltung;
  const best = [];
  if (V.e >= 5) best.push({ zweck: 'ueberschuss', v: 0.55 - H.riv / 300, grund: `hat mehr Essen im Vorrat (${V.e}), als gebraucht wird, und will es in ${W.ort.name} verkaufen` }); // Selbstgemachtes bleibt für den Markt im Dorf
  if (V.e < 1 && n.money >= 15 && Z.z >= 2) best.push({ zweck: 'knapp', v: 0.45 + 0.05 * V.s, grund: `hat im ${Z.name} kaum etwas im Vorrat und will in ${W.ort.name} einkaufen` });
  if ((n.curious || (n.attitudes?.geselligkeit ?? 0) >= 25) && n.needs.social < 55) best.push({ zweck: 'besuch', v: 0.3 + (n.curious ? 0.15 : 0) + H.ver / 200 + ((W.bekannt[n.name] ?? 0) > 0 ? 0.05 : 0), grund: n.curious ? `ist neugierig, wie es in ${W.ort.name} zugeht` : `sucht Gesellschaft (Kontakte ${Math.round(n.needs.social)}) und will Bekannte in ${W.ort.name} besuchen` });
  return best.sort((a, b) => b.v - a.v)[0] ?? null;
}
// Wer überhaupt losziehen kann: erwachsen, in Muße, gesund, satt und munter, ohne Vorhaben und Einladung
const frei = (state, n) => lebt(n) && erwachsen(n) && !n.reise && MUSSE.includes(n.action) && !n.plan && !n.invites?.length && !n.gesund?.krank && !n.nutzt && !n.suche && n.needs.hunger >= 30 && n.needs.energy >= 30 && state.jahr?.vorschlag?.urheber !== n.name;

// Ein Fest oder Treffen steht in den nächsten Stunden an: dann bleibt jeder im Dorf (wer fehlt, lässt die anderen im Stich)
const terminNah = (state) => state.npcs.some((o) => o.plan?.at != null && o.plan.at - state.t < 14 * 60 && o.plan.at > state.t - 3 * 60 && !['erfüllt', 'gescheitert', 'abgesagt'].includes(o.plan.status));

// Jede volle Stunde am Vormittag und frühen Nachmittag: höchstens ein Viertel des Dorfes ist zugleich fort
export function reiseRunde(state, W) {
  const Z = zeitInfo(state);
  if (Z.hour < 8 || Z.hour >= 15 || state.npcs.filter((n) => n.reise).length >= Math.max(1, Math.floor(state.npcs.length / 4)) || terminNah(state)) return;
  const h = Math.floor(state.t / 60), L = state.npcs.length;
  for (let i = 0; i < L; i++) {
    const n = state.npcs[(i + h) % L];
    if (!frei(state, n) || state.t - (W.letzte[n.name] ?? -Infinity) < PAUSE) continue;
    const g = reiseGrund(state, n, W, Z);
    if (!g || zufall01('reise', n.name, h) >= g.v * 0.1) continue;
    return losziehen(state, W, n, g, h);
  }
}
function losziehen(state, W, n, g, h) {
  const dauer = 120 + Math.floor(zufall01('dauer', n.name, h) * 120); // zwei bis vier Stunden
  const ev = emit(state, { type: 'reise', actor: n.name, cause: n.lastActionEvent ?? null, reason: g.grund, text: `${n.name} macht sich auf den Weg nach ${W.ort.name}` });
  n.reise = { bis: Math.round(state.t + dauer), von: Math.round(state.t), zweck: g.zweck, ev, ziel: W.ort.name };
  Object.assign(n, { x: -60, y: 300, target: null, arrived: false, lock: 0, bubble: null, action: 'wander' });
  W.letzte[n.name] = state.t; wstat(state, 'reisen'); wstat(state, `reise-${g.zweck}`);
}

// Dorfhaltung: Rivalität und Verbundenheit wachsen aus dem, was Reisende mitbringen; höchstens zwei Wörter im Dorf
export function haltungAendern(state, W, n, riv, ver, cause, grund) {
  const H = W.haltung; H.riv = clamp(H.riv + riv, 0, 100); H.ver = clamp(H.ver + ver, 0, 100);
  const neu = H.art == null ? (H.ver >= 12 && H.ver >= H.riv + 6 ? 'verbundenheit' : H.riv >= 12 && H.riv >= H.ver + 6 ? 'rivalitaet' : null) : (H[H.art === 'rivalitaet' ? 'riv' : 'ver'] < 5 ? 'ende' : null);
  if (!neu) return;
  const o = W.ort.name;
  if (neu === 'ende') { H.art = null; return emit(state, { type: 'nachbar-haltung', actor: n.name, cause, reason: 'hat zuletzt wenig Neues aus dem Nachbardorf mitgebracht, und die Aufregung legt sich', text: `Kleinfeld sieht ${o} wieder gelassen` }); }
  H.art = neu; wstat(state, neu);
  return emit(state, { type: 'nachbar-haltung', actor: n.name, cause, reason: neu === 'rivalitaet' ? `${grund}, und im Dorf wächst der Ärger auf die Nachbarn` : `${grund}, und im Dorf wächst die Verbundenheit mit den Nachbarn`, text: neu === 'rivalitaet' ? `Kleinfeld sieht ${o} als Rivalen` : `Kleinfeld fühlt sich ${o} verbunden` });
}

// Zurück aus dem Nachbardorf: Handel abwickeln, Mitbringsel, Neuigkeit oder Gerücht
export function rueckkehr(state, W, n) {
  const R = n.reise, o = W.ort, bew = o.bew, host = bew[Math.floor(zufall01('gast', n.name, R.von) * bew.length)], Z = zeitInfo(state);
  const gut = zufall01('handel', n.name, R.von) < clamp(0.7 - W.haltung.riv / 250, 0.35, 0.8), V = vorratVon(n), bringt = [];
  delete n.reise; const home = HOMES[n.home] ?? HOMES[0];
  Object.assign(n, { x: home.door.x, y: home.door.y, target: null, arrived: false, lock: 0, action: 'wander' });
  let dRiv = 0, dVer = 0, was = '';
  if (R.zweck === 'ueberschuss') {
    let erlös = 0;
    if (V.e >= 3) { V.e -= 3; erlös = 3 * 4 * (gut ? 1.15 : 0.85); }
    erlös = R2(erlös); if (erlös > 0) { flow(state, n, erlös); bringt.push(`${Math.round(erlös)} € Verkaufserlös`); wstat(state, 'verkauft'); }
    was = gut ? 'hat in ' + o.name + ' gut verkauft' : 'hat in ' + o.name + ' wenig für die Waren bekommen';
  } else if (R.zweck === 'knapp') {
    const preis = 5 * (gut ? 0.9 : 1.2), anz = Math.max(0, Math.min(3, capE(state) - V.e, Math.floor((n.money - 5) / preis)));
    if (anz > 0) { V.e += anz; flow(state, n, -R2(anz * preis)); bringt.push(`${anz} Essen`); wstat(state, 'eingekauft'); }
    was = gut ? 'hat in ' + o.name + ' günstig eingekauft' : 'musste in ' + o.name + ' überteuert einkaufen';
  } else { n.needs.social = Math.min(100, n.needs.social + 25); n.needs.fun = Math.min(100, n.needs.fun + 15); W.bekannt[n.name] = (W.bekannt[n.name] ?? 0) + 1; was = `hat ${host.name} von der ${host.beruf} in ${o.name} besucht`; }
  if (R.zweck !== 'besuch') { dRiv += gut ? 0 : 5; dVer += gut ? 4 : 0; } else dVer += 5;
  if (zufall01('mitbringsel', n.name, R.von) < 0.5) { addItem(n, { name: WARE[Math.floor(zufall01('ware', n.name, R.von) * WARE.length)], from: host.name, made: false, quality: 45 + Math.floor(zufall01('qware', n.name, R.von) * 30), t: state.t }); bringt.push('ein Mitbringsel'); }
  const nach = neuigkeit(state, W, n, host, R); bringt.push(nach.art === 'geruecht' ? 'ein Gerücht' : 'Neuigkeiten');
  dRiv += nach.dRiv; dVer += nach.dVer;
  feel(n, gut ? 6 : -3, `war in ${o.name}`, state.t);
  const id = emit(state, { type: 'reise-zurueck', actor: n.name, about: null, cause: R.ev, reason: `${was}`, text: `${n.name} ist aus ${o.name} zurück und bringt ${liste(bringt)} mit` });
  nach.eintrag.ev = id;
  addEpisode(n.mem, { t: state.t, who: [], kind: 'reise', feeling: gut ? 30 : -15, event: id, text: `Ich war in ${o.name}: ${was}.` });
  W.letzte[n.name] = state.t; wstat(state, 'rueckkehr');
  haltungAendern(state, W, n, dRiv, dVer, id, was);
  if (nach.art === 'geruecht') for (const m of state.npcs) if (m !== n && lebt(m) && !m.reise && zufall01('hoert', n.name, m.name, R.von) < 0.2) adjust(m.rel, n.name, { familiarity: 0.5 }, state.t);
  return id;
}
// Was der Reisende erfahren hat; verändert den Ruf im Nachbardorf und gibt die Wirkung auf die Haltung zurück
function neuigkeit(state, W, n, host, R) {
  const o = W.ort, g = zufall01('art', n.name, R.von) < 0.35, x = zufall01('sub', n.name, R.von);
  const ueber = o.bew[Math.floor(zufall01('ueber', n.name, R.von) * o.bew.length)];
  const e = { id: ++W.nid, von: n.name, host: host.name, beruf: host.beruf, art: g ? 'geruecht' : 'nachricht', sub: null, ueber: null, t: Math.round(state.t), ev: null, dRiv: 0, dVer: 0 };
  if (!g) e.sub = x < 0.3 ? 'markt' : x < 0.55 ? 'ernte' : x < 0.8 ? 'fest' : 'handwerk';
  else if (x < 0.3) { e.sub = 'erfolg'; e.ueber = ueber.name; ueber.ruf = clamp(ueber.ruf + 8, -100, 100); }
  else if (x < 0.55) { e.sub = 'streit'; e.ueber = ueber.name; ueber.ruf = clamp(ueber.ruf - 8, -100, 100); }
  else if (x < 0.8) { e.sub = 'prahlen'; e.dRiv = 8; }
  else { e.sub = 'lob'; e.dVer = 8; }
  W.nach.push({ id: e.id, von: e.von, host: e.host, beruf: e.beruf, art: e.art, sub: e.sub, ueber: e.ueber, t: e.t, ev: null });
  deckel(W.nach, MAX_NACHRICHTEN);
  return { eintrag: W.nach.at(-1), art: e.art, dRiv: e.dRiv, dVer: e.dVer };
}
export const reiseText = (n) => (n.reise ? `ist in ${n.reise.ziel} (${n.reise.zweck === 'besuch' ? 'zu Besuch' : 'zum Handeln'})` : null);
