// Regie-Modus: Du greifst von außen ein: ein Ereignis auslösen, einen neuen Bewohner mit eigenem Steckbrief erschaffen, das Wetter ändern, Zeit vorspulen.
// Jeder Eingriff ist ein Eingriff des Spielers: Ereignis vom Typ 'regie', Akteur Du (URHEBER_SPIELER), Grund und, wo es Folgen gibt, die Folge mit cause = Regie-Ereignis.
// So steht er in der Ursachenkette. Ohne Aufruf passiert nichts. Alle Funktionen liefern { ok: true, ... } oder { fehler: 'Text' } und ändern bei Fehlern nichts.
// Zufall nur aus dem eigenen Strom (state.ll.rng über mitLL), nie aus dem Haupt-Strom. Bei settings.lebenslauf 'aus' kehrt jeder Einstieg sofort mit einem Fehler zurück.
import { emit, URHEBER_SPIELER } from './events.js';
import { advance } from './sim.js';
import { adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { feel, initInfluenceFields, TOPICS } from './influence.js';
import { stir } from './inner.js';
import { flow } from './economy.js';
import { ACTIVITIES, practice } from './hobbies.js';
import { WETTER, WETTER_WORT } from './tagesform.js';
import { buildNpc, addVillager, randomColor, usedNames } from './bewohner.js';
import { MAX_VILLAGERS, freeHomes, jahrTage, erwachsen } from './leben.js';
import { rnd } from './rng.js';
import { lebenslaufAn, llZustand, llStat, mitLL, DAY, npcByName } from './leben-basis.js';

export const REGIE_EREIGNISSE = ['geschenk', 'missgeschick', 'fest'];
export const MAX_BETRAG = 200, MAX_TAGE = 120;
const FEHLER_AUS = 'Der Lebenslauf ist aus (settings.lebenslauf "aus"): kein Regie-Modus.';
const WORT = /^[\p{L}][\p{L}\- ]{0,22}[\p{L}]$/u, RESERVIERT = ['du', 'natur', 'dorf'];
const fehler = (grund) => ({ fehler: grund });
const regieEv = (state, text, reason, about = null) => { const L = llZustand(state, true); L.regie++; llStat(state, 'regie'); return emit(state, { type: 'regie', actor: URHEBER_SPIELER, about, reason, text }); };
const start = (state) => lebenslaufAn(state); // der Zustand state.ll entsteht erst beim ersten gelungenen Eingriff
const betragOk = (b) => Number.isFinite(b) && b >= 1 && b <= MAX_BETRAG;

// Ein Ereignis auslösen: { art: 'geschenk'|'missgeschick', wer, betrag } oder { art: 'fest' }
export function regieEreignis(state, o = {}) {
  if (!start(state)) return fehler(FEHLER_AUS);
  if (!REGIE_EREIGNISSE.includes(o.art)) return fehler(`art muss eines von ${REGIE_EREIGNISSE.join(', ')} sein.`);
  if (o.art === 'fest') return fest(state);
  const n = typeof o.wer === 'number' ? state.npcs.find((x) => x.id === o.wer) : npcByName(state, o.wer);
  if (!n) return fehler('wer: unbekannter Bewohner.');
  const b = Math.round(o.betrag ?? 20);
  if (!betragOk(b)) return fehler(`betrag muss eine Zahl von 1 bis ${MAX_BETRAG} sein.`);
  if (o.art === 'geschenk') {
    const id = regieEv(state, `Du lässt ${n.name} ${b} € zukommen`, 'Eingriff des Spielers (Regie-Modus): Geld für einen Bewohner', n.name);
    flow(state, n, b); feel(n, 8, 'hat unerwartet Geld bekommen', state.t); stir(n, 'freude', 25, { why: 'hat unerwartet Geld bekommen', t: state.t });
    addEpisode(n.mem, { t: state.t, who: ['Du'], kind: 'geschenk', feeling: 40, event: id, text: `Du hast mir ${b} € zukommen lassen.` });
    return { ok: true, ereignis: id, wer: n.name };
  }
  const weg = Math.min(b, Math.floor(n.money)); // nie ins Minus
  const id = regieEv(state, `Du lässt ${n.name} ${weg} € verlieren`, 'Eingriff des Spielers (Regie-Modus): ein Missgeschick für einen Bewohner', n.name);
  flow(state, n, -weg); feel(n, -8, 'hat Geld verloren', state.t); stir(n, 'trauer', 15, { why: 'hat Geld verloren', t: state.t });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'allgemein', feeling: -35, event: id, text: `Mir sind ${weg} € abhandengekommen.` });
  return { ok: true, ereignis: id, wer: n.name };
}
function fest(state) {
  const gaeste = state.npcs.filter(erwachsen), id = regieEv(state, 'Du lädst ganz Kleinfeld zu einem Fest ein', 'Eingriff des Spielers (Regie-Modus): ein Fest für das Dorf');
  for (const x of gaeste) {
    feel(x, 8, 'war auf einem Fest', state.t); stir(x, 'freude', 20, { why: 'war auf einem Fest', t: state.t });
    for (const y of gaeste) if (y !== x) adjust(x.rel, y.name, { familiarity: 1, affection: 0.5 }, state.t);
    addEpisode(x.mem, { t: state.t, who: ['Du', ...gaeste.filter((y) => y !== x).map((y) => y.name)].slice(0, 6), kind: 'fest', feeling: 35, importance: 6, event: id, text: 'Du hast alle zu einem Fest eingeladen, und wir haben zusammen gefeiert.' });
  }
  return { ok: true, ereignis: id, gaeste: gaeste.length };
}

// Das Wetter ändern (wirkt bis zum nächsten natürlichen Wechsel)
export function regieWetter(state, art) {
  if (!start(state)) return fehler(FEHLER_AUS);
  if (!WETTER.includes(art)) return fehler(`wetter muss eines von ${WETTER.join(', ')} sein.`);
  state.wetter = { art, seit: state.t };
  const id = regieEv(state, `Du lässt das Wetter wechseln: ${WETTER_WORT[art]}`, 'Eingriff des Spielers (Regie-Modus): das Wetter');
  return { ok: true, ereignis: id, wetter: art };
}

// Zeit vorspulen: ein Ereignis, dann advance (alles läuft wie sonst, bewusst nichts anders)
export function regieVorspulen(state, tage) {
  if (!start(state)) return fehler(FEHLER_AUS);
  if (!Number.isInteger(tage) || tage < 1 || tage > MAX_TAGE) return fehler(`tage muss eine ganze Zahl von 1 bis ${MAX_TAGE} sein.`);
  const id = regieEv(state, `Du spulst die Zeit um ${tage} ${tage === 1 ? 'Tag' : 'Tage'} vor`, 'Eingriff des Spielers (Regie-Modus): Zeit vorspulen');
  advance(state, tage * DAY);
  return { ok: true, ereignis: id, tage };
}

// Einen neuen Bewohner mit eigenem Steckbrief: { name, wesen, w: { eat, sleep, work, social, relax }, aufstehen, alter, geld, hobby, haltungen, nachtragend, vergibt, neugierig }
export function regieNeuerBewohner(state, s = {}) {
  if (!start(state)) return fehler(FEHLER_AUS);
  if (!s || typeof s !== 'object' || Array.isArray(s)) return fehler('steckbrief muss ein Objekt sein.');
  const name = typeof s.name === 'string' ? s.name.trim() : '';
  if (!WORT.test(name) || RESERVIERT.includes(name.toLowerCase())) return fehler('name: 2 bis 24 Buchstaben (auch Bindestrich und Leerzeichen), nicht Du, Natur oder Dorf.');
  if (usedNames(state).has(name)) return fehler(`${name} gibt es in Kleinfeld schon.`);
  if (state.npcs.length >= MAX_VILLAGERS) return fehler(`Kleinfeld ist voll (höchstens ${MAX_VILLAGERS} Bewohner).`);
  const home = freeHomes(state)[0]; if (home == null) return fehler('Kein Haus frei.');
  const wesen = s.wesen === undefined ? 'unbekannt, neu im Dorf' : s.wesen;
  if (typeof wesen !== 'string' || !wesen.trim() || wesen.length > 60) return fehler('wesen muss ein Text mit höchstens 60 Zeichen sein.');
  const w = { eat: 1, sleep: 1, work: 1, social: 1, relax: 1 };
  for (const [k, v] of Object.entries(s.w ?? {})) { if (!(k in w) || !Number.isFinite(v) || v < 0.3 || v > 2) return fehler(`w.${String(k).slice(0, 20)}: eat, sleep, work, social, relax mit Zahlen von 0,3 bis 2.`); w[k] = Math.round(v * 100) / 100; }
  const alter = s.alter ?? 35, geld = s.geld ?? 30, wake = s.aufstehen ?? 7;
  if (!Number.isInteger(alter) || alter < 18 || alter > 80) return fehler('alter muss eine ganze Zahl von 18 bis 80 sein.');
  if (!Number.isFinite(geld) || geld < 0 || geld > 1000) return fehler('geld muss eine Zahl von 0 bis 1000 sein.');
  if (!Number.isInteger(wake) || wake < 5 || wake > 10) return fehler('aufstehen muss eine ganze Stunde von 5 bis 10 sein.');
  const hobby = s.hobby === undefined || s.hobby === null ? null : ACTIVITIES.find((a) => a.id === s.hobby);
  if (s.hobby != null && !hobby) return fehler(`hobby: unbekannt (${ACTIVITIES.map((a) => a.id).join(', ')}).`);
  for (const [k, v] of Object.entries(s.haltungen ?? {})) if (!TOPICS.some((t) => t.id === k) || !Number.isFinite(v) || Math.abs(v) > 100) return fehler(`haltungen.${String(k).slice(0, 20)}: ${TOPICS.map((t) => t.id).join(', ')} mit Zahlen von -100 bis 100.`);
  for (const k of ['nachtragend', 'vergibt']) if (s[k] !== undefined && (!Number.isFinite(s[k]) || s[k] < 0.8 || s[k] > 2)) return fehler(`${k} muss eine Zahl von 0,8 bis 2 sein.`);
  llZustand(state, true);
  const n = mitLL(state, () => {
    const def = { name, col: randomColor(state), trait: wesen.trim(), w, wake };
    if (s.nachtragend !== undefined) def.grudge = s.nachtragend; if (s.vergibt !== undefined) def.forgive = s.vergibt; if (s.neugierig) def.curious = true;
    const x = buildNpc(state, def, { home, age: alter, geburtstag: Math.floor(rnd(state, 0, jahrTage(state))) });
    initInfluenceFields(state, x);
    for (const [k, v] of Object.entries(s.haltungen ?? {})) { x.attitudes[k] = Math.round(v); x.attitudes0[k] = Math.round(v); }
    addVillager(state, x);
    flow(state, x, Math.round(geld));
    if (hobby) practice(state, x, hobby.id, 0.5);
    return x;
  });
  const id = regieEv(state, `Du lässt ${name} nach Kleinfeld ziehen`, `Eingriff des Spielers (Regie-Modus): ein neuer Bewohner (${n.trait}, ${alter} Jahre)`, name);
  feel(n, 5, 'ist in Kleinfeld angekommen', state.t);
  willkommen(state, n, id);
  return { ok: true, ereignis: id, id: n.id, name, haus: home };
}
// Der Offenste im Dorf heißt den Neuen willkommen (Folge des Eingriffs: cause = Regie-Ereignis)
function willkommen(state, neu, cause) {
  const g = state.npcs.filter((x) => x !== neu && erwachsen(x)).sort((a, b) => (b.attitudes?.fremde ?? 0) - (a.attitudes?.fremde ?? 0) || a.id - b.id)[0];
  if (!g) return;
  const id = emit(state, { type: 'begruessung', actor: g.name, about: neu.name, cause, reason: `ist offen für Neue (Haltung ${Math.round(g.attitudes?.fremde ?? 0)}) und heißt ${neu.name} willkommen`, text: `${g.name} begrüßt ${neu.name} in Kleinfeld` });
  adjust(g.rel, neu.name, { affection: 4, familiarity: 6 }, state.t); adjust(neu.rel, g.name, { affection: 5, familiarity: 6, trust: 3 }, state.t);
  addEpisode(g.mem, { t: state.t, who: [neu.name], kind: 'fremder', feeling: 20, importance: 5, event: id, text: `${neu.name} ist neu in Kleinfeld, ich habe ${neu.name} begrüßt.` });
  addEpisode(neu.mem, { t: state.t, who: [g.name], kind: 'fremder', feeling: 30, importance: 5, event: id, text: `${g.name} hat mich in Kleinfeld begrüßt.` });
}
