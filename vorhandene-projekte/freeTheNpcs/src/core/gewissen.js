// Gewissen (13b): Schuld nach eigenem Fehlverhalten, das noch niemand aufgedeckt hat. Quellen sind echte frühere Taten: eine Lüge (n.lies, nicht aufgeflogen, keine Notlüge),
// ein Regelbruch (Ereignis verstoss), ein gebrochenes Versprechen oder eine versäumte Verabredung, ein Griff in die Dorfkasse, ein Wettbewerbsbetrug (wettbewerb.js).
// Das Gewissen ist ein Mechanismus aus Zahlen, kein Erleben: Wie stark es ausfällt, hängt vom Wesen ab (Regeltreue, Ehrlichkeit, Neugier), nicht vom Zufall.
// Wer ein Gewissen hat, wählt mit der Zeit einen Weg, gewichtet nach Wesen: Geständnis (kostet kurzfristig Vertrauen, bringt langfristig mehr zurück),
// Wiedergutmachung (eine bestehende Entschuldigung einlösen, Geld zurückgeben oder ersetzen) oder Verdrängen (die Schuld bleibt, kostet Schlaf und Laune).
// Abgestimmt mit dem Vorhandenen: wo schon eine verlangte Entschuldigung offen ist (n.recht.owes, verstoss.js), löst das Gewissen genau diese ein (fulfilOwe),
// statt eine zweite zu erfinden; wo die Buße schon gezahlt wurde, ist die Schuld beglichen. Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund, Ursache.
import { emit } from './events.js';
import { addEpisode, learnFact } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { feel } from './influence.js';
import { spreadRuf } from './village.js';
import { regeltreue } from './recht.js';
import { ehrlichkeit } from './geheimnis.js';
import { fulfilOwe } from './verstoss.js';
import { flow } from './economy.js';
import { erwachsen } from './leben.js';
import { feinZustand, feinStat, zufall01, fn, sortiert, npcByName, DAY, clamp, tagVon } from './fein-basis.js';

export const MIN_GEWISSEN = 0.3, MAX_OFFEN = 3, ENTSCHEID_P = 0.4, SCHWER = { luege: 0.5, regelbruch: 0.5, versprechen: 0.5, verabredung: 0.3, diebstahl: 0.9, betrug: 0.6 };
export const TAT = { luege: 'belogen', regelbruch: 'eine Dorfregel gebrochen', versprechen: 'ein Versprechen gebrochen', verabredung: 'eine Verabredung versäumt', diebstahl: 'Geld aus der Dorfkasse genommen', betrug: 'bei einem Wettbewerb geschummelt' };
const STIL = { gestanden: 'hat gestanden', gutgemacht: 'hat es wiedergutgemacht', verdraengt: 'schiebt es weg', beglichen: 'ist schon belangt worden' };
export { STIL };

// 0..1: wie sehr das Gewissen drückt, aus dem Wesen (regeltreue und ehrlich = stark, neugierig und locker = schwächer)
export const gewissen = (state, n) => clamp(0.2 + 0.6 * regeltreue(state, n) + 0.4 * (ehrlichkeit(n) - 0.5) - (n.curious ? 0.08 : 0), 0, 1);
export const offene = (n) => (n.fein?.gew ?? []).filter((s) => !s.zu);

// Einmal pro Nacht (nach nightly, damit die Müdigkeit dieser Nacht zählt)
export function gewissenDaily(state) {
  const F = feinZustand(state); if (!F) return;
  neueTaten(state, F);
  const tag = tagVon(state);
  for (const n of sortiert(state)) {
    for (const s of [...(n.fein?.gew ?? [])]) {
      if (s.nach) nachwirkung(state, n, s);
      if (s.zu) { if (state.t - s.zu > 20 * DAY) n.fein.gew.splice(n.fein.gew.indexOf(s), 1); continue; }
      if (beglichen(state, n, s)) { schliesse(s, 'beglichen', state.t); continue; }
      if (s.weg === 'verdraengt') druck(state, n, s, tag);
      else if (state.t - s.t >= DAY && zufall01('gew-akt', s.id, tag) < ENTSCHEID_P) entscheide(state, n, s);
      else if (state.t - s.t >= DAY) druck(state, n, s, tag, 0.5);
    }
  }
}

// ---------- neue Schuld aus echten Taten ----------
function neueTaten(state, F) {
  for (const n of sortiert(state)) for (const l of n.lies ?? []) if (!l.g && !l.found && !l.weisse && state.t - l.t < 10 * DAY) { l.g = 1; schuld(state, n, { art: 'luege', an: l.to, ur: l.eventId, schwere: SCHWER.luege * (0.6 + 0.8 * l.stakes), lie: l.id }); }
  const ab = F.gk ?? 0; let bis = ab;
  for (const e of state.events) {
    if (e.id <= ab) continue;
    bis = Math.max(bis, e.id);
    const n = npcByName(state, e.actor); if (!n) continue;
    if (e.type === 'verstoss') schuld(state, n, { art: 'regelbruch', an: e.about, ur: e.id });
    else if (e.type === 'versprechen-gebrochen') schuld(state, n, { art: 'versprechen', an: e.about, ur: e.id });
    else if (e.type === 'griff-in-die-kasse') schuld(state, n, { art: 'diebstahl', an: null, ur: e.id });
    else if (e.type === 'wettbewerb-betrug') schuld(state, n, { art: 'betrug', an: e.about, ur: e.id });
    else if (e.type === 'vorhaben-gescheitert' && e.about && /ist nicht zum (Treffen|Fest)/.test(e.text) && !/unterwegs/.test(e.reason)) schuld(state, n, { art: 'verabredung', an: e.about, ur: e.id });
  }
  F.gk = bis;
}
function schuld(state, n, { art, an, ur, schwere = SCHWER[art], lie = null }) {
  const g = gewissen(state, n), c = fn(n), liste = (c.gew ??= []);
  if (!erwachsen(n) || g < MIN_GEWISSEN) { feinStat(state, 'ohneGewissen'); return null; }
  if (liste.filter((x) => !x.zu).length >= MAX_OFFEN) return null;
  const st = Math.round(100 * clamp(schwere, 0.1, 1) * (0.35 + 0.65 * g)), s = { id: ++state.fein.gseq, art, an: an ?? null, ur: ur ?? null, t: Math.round(state.t), st, g: Math.round(100 * g), weg: null, zu: null, lie };
  liste.push(s);
  if (st >= 25) s.ev = emit(state, { type: 'schuld', actor: n.name, about: an ?? null, cause: ur ?? null, reason: `hat ${an ? `${an} gegenüber ` : ''}${TAT[art]} und kann es nicht abschütteln (Gewissen ${s.g}, Schuld ${st})`, text: `${n.name} fühlt sich schuldig: ${TAT[art]}${an ? ` (${an})` : ''}` });
  feinStat(state, 'schuld'); feinStat(state, `schuld-${art}`);
  return s;
}
const schliesse = (s, wie, t) => { s.weg = s.weg ?? wie; s.zu = Math.round(t); };

// Wurde schon gebüßt oder entschuldigt (über die vorhandenen Wege), ist nichts mehr offen
function beglichen(state, n, s) {
  return state.events.some((e) => e.id > (s.ur ?? 0) && e.actor === n.name && (e.type === 'busse' || (e.type === 'wiedergutmachung' && (!s.an || e.about === s.an))) && e.t >= s.t - DAY);
}

// ---------- Weg wählen, gewichtet nach Wesen ----------
function entscheide(state, n, s) {
  const g = s.g / 100, L = s.an ? npcByName(state, s.an) : null, tr = L ? clamp(peekRelation(n.rel, L.name).trust / 100, 0, 1) : 0;
  const w = {
    gestehen: L ? g * (0.2 + 0.8 * tr) + 0.15 * ((n.forgive ?? 1) - 1) : 0,
    gutmachen: 0.3 + 0.3 * clamp((n.attitudes?.geben ?? 0) / 100, 0, 1) + (n.money >= 25 ? 0.2 : -0.2) + (n.recht?.owes?.some((o) => o.to === s.an) ? 0.4 : 0),
    verdraengen: (1 - g) + (n.feelings?.stolz ?? 0) / 200 + 0.2 * ((n.grudge ?? 1) - 1),
  };
  const sum = w.gestehen + w.gutmachen + w.verdraengen; let x = zufall01('gew-weg', s.id, n.name) * sum, weg = 'verdraengen';
  for (const k of ['gestehen', 'gutmachen', 'verdraengen']) { if ((x -= w[k]) < 0) { weg = k; break; } }
  if (weg === 'gutmachen' && !gutmachen(state, n, s, L)) weg = L ? 'gestehen' : 'verdraengen';
  else if (weg === 'gutmachen') return;
  if (weg === 'gestehen' && L) return gestehen(state, n, s, L);
  verdraengen(state, n, s);
}

function verdraengen(state, n, s) {
  s.weg = 'verdraengt';
  s.ev2 = emit(state, { type: 'gewissen-verdraengt', actor: n.name, about: s.an ?? null, cause: s.ev ?? s.ur ?? null, reason: `hat ${TAT[s.art]} und will nicht darüber reden (Gewissen ${s.g}), das Gefühl bleibt und kostet Schlaf und gute Laune`, text: `${n.name} schiebt die Schuld weg: ${TAT[s.art]}` });
  feinStat(state, 'verdraengt');
}
// Folgen des Nicht-Gestehens über bestehende Wege: Müdigkeit (energy), Laune (mood) und etwas Trauer und Angst; die Schuld verblasst langsam
function druck(state, n, s, tag, faktor = 1) {
  const k = faktor * s.st / 100;
  n.needs.energy = Math.max(0, n.needs.energy - 3 * k); feel(n, -0.8 * k, `lässt die Schuld nicht los: ${TAT[s.art]}`, state.t);
  stir(n, 'angst', 2 * k, { about: s.an, why: `hat ${TAT[s.art]}`, t: state.t }); stir(n, 'trauer', 2 * k, { about: s.an, why: `hat ${TAT[s.art]}`, t: state.t });
  if (s.weg === 'verdraengt') {
    s.st = Math.round(s.st * 0.95 * 10) / 10;
    if (s.st < 8) { schliesse(s, 'verdraengt', state.t); feinStat(state, 'verblasst'); return; }
    const L = s.an ? npcByName(state, s.an) : null;
    if (L && s.g >= 40 && state.t - s.t > 4 * DAY && zufall01('gew-bricht', s.id, tag) < 0.04) gestehen(state, n, s, L); // irgendwann bricht es doch heraus
  }
}

// ---------- Geständnis ----------
function gestehen(state, n, s, L) {
  const k = clamp(SCHWER[s.art] ?? 0.5, 0.2, 1), lie = s.lie ? n.lies?.find((l) => l.id === s.lie) : null, wahr = (peekRelation(L.rel, n.name).affection >= 50 || (L.forgive ?? 1) > 1) ? 1 : (L.grudge ?? 1) > 1 ? 0.3 : 0.6;
  const id = emit(state, { type: 'gestaendnis', actor: n.name, about: L.name, cause: s.ev ?? s.ur ?? null, reason: `hat ${L.name} gegenüber ${TAT[s.art]} und will es nicht länger verschweigen (Gewissen ${s.g}, Schuld ${Math.round(s.st)})`, text: `${n.name} gesteht ${L.name}: ${TAT[s.art]}` });
  if (lie) { lie.found = state.t; lie.gestanden = true; learnFact(L.mem, { about: n.name, fact: lie.truth, source: n.name, certainty: 90, t: state.t }); }
  adjust(L.rel, n.name, { trust: -10 * k, affection: -2 * k }, state.t); // kurzfristig: das Vertrauen leidet
  stir(L, 'aerger', 10 * k, { about: n.name, why: `${n.name} hat ${TAT[s.art]} und es gestanden`, t: state.t });
  addEpisode(L.mem, { t: state.t, who: [n.name], kind: 'gestaendnis', feeling: -12 * k, importance: 5, event: id, text: `${n.name} hat mir gestanden: ${TAT[s.art]}.` });
  addEpisode(n.mem, { t: state.t, who: [L.name], kind: 'gestaendnis', feeling: 10, importance: 5, event: id, text: `Ich habe ${L.name} gestanden, dass ich ${TAT[s.art]} habe.` });
  const g = L.m3?.groll?.[n.name]; if (g) g.wert *= 0.6;
  const ow = n.recht?.owes?.findIndex((o) => o.to === L.name && o.kind === 'luege'); if (ow >= 0) n.recht.owes.splice(ow, 1); // die verlangte Entschuldigung ist mit dem Geständnis erfüllt
  relieve(n, 'angst', 0.5); relieve(n, 'trauer', 0.4); feel(n, 3, `hat ${L.name} die Wahrheit gesagt`, state.t);
  if (wahr < 0.6) { const l2 = sortiert(state).filter((x) => x !== L && x !== n).sort((a, b) => peekRelation(L.rel, b.name).trust - peekRelation(L.rel, a.name).trust)[0]; if (l2) spreadRuf(state, { teller: L.name, listener: l2.name, about: n.name, dim: 'verlaesslich', sign: -1 }, id); } // wer nicht verzeiht, erzählt es weiter: der kurzfristige Ansehensverlust
  s.nach = { t: Math.round(state.t + 6 * DAY), an: L.name, f: wahr, k, ev: id }; s.ev2 = id; schliesse(s, 'gestanden', state.t);
  feinStat(state, 'gestanden');
}
// Sechs Tage später: wer ehrlich war, bekommt Vertrauen zurück (langfristig mehr, als das Geständnis gekostet hat), vor allem von Verzeihenden
function nachwirkung(state, n, s) {
  const x = s.nach; if (state.t < x.t) return;
  s.nach = null; const L = npcByName(state, x.an); if (!L) return;
  adjust(L.rel, n.name, { trust: 12 * x.k * x.f, affection: 4 * x.k * x.f }, state.t);
  const id = emit(state, { type: 'gestaendnis-gewuerdigt', actor: L.name, about: n.name, cause: x.ev, reason: `hat gemerkt, dass ${n.name} von selbst ehrlich war, und vertraut ${x.f >= 0.6 ? 'wieder mehr' : 'ein Stück weit wieder'}`, text: `${L.name} schätzt, dass ${n.name} ehrlich war` });
  const l2 = sortiert(state).filter((y) => y !== L && y !== n).sort((a, b) => peekRelation(L.rel, b.name).trust - peekRelation(L.rel, a.name).trust)[0];
  if (l2 && x.f >= 0.6) spreadRuf(state, { teller: L.name, listener: l2.name, about: n.name, dim: 'verlaesslich', sign: 1 }, id);
  feinStat(state, 'vertrauenZurueck');
}

// ---------- Wiedergutmachung ----------
function gutmachen(state, n, s, L) {
  if (L && n.recht?.owes?.some((o) => o.to === L.name)) { // eine verlangte Entschuldigung steht offen: genau diese einlösen (nichts doppelt)
    const id = fulfilOwe(state, n, L, s.ev ?? s.ur ?? null);
    if (id) { schliesse(s, 'gutgemacht', state.t); feinStat(state, 'gutgemacht'); feinStat(state, 'owesEingeloest'); return true; }
  }
  const betrag = Math.round(clamp(3 + 5 * (SCHWER[s.art] ?? 0.5), 3, 8));
  if (s.art === 'diebstahl') { // das Geld zurück in die Dorfkasse (Buchführung: macht.soll bleibt, kasse wächst, die Börse sinkt)
    const m = state.macht, g = m?.griff; if (!g || g.known) return false;
    const zahl = Math.floor(Math.min(g.amount, n.money - 5)); if (zahl < 3) return false;
    m.kasse += zahl; flow(state, n, -zahl); g.amount -= zahl; g.known = true;
    const id = emit(state, { type: 'wiedergutmachung', actor: n.name, about: m.stimme ?? null, cause: s.ev ?? s.ur ?? null, reason: `hat ${zahl} € aus der Dorfkasse genommen und legt sie heimlich zurück (Gewissen ${s.g})`, text: `${n.name} legt ${zahl} € in die Dorfkasse zurück` });
    addEpisode(n.mem, { t: state.t, who: [], kind: 'gestaendnis', feeling: 10, importance: 5, event: id, text: `Ich habe das Geld in die Dorfkasse zurückgelegt.` });
    relieve(n, 'angst', 0.4); schliesse(s, 'gutgemacht', state.t); feinStat(state, 'gutgemacht'); feinStat(state, 'kasseZurueck'); return true;
  }
  if (!L || n.money < betrag + 20) return false;
  n.money -= betrag; L.money += betrag; // Geld wechselt nur den Besitzer
  const id = emit(state, { type: 'wiedergutmachung', actor: n.name, about: L.name, cause: s.ev ?? s.ur ?? null, reason: `hat ${L.name} gegenüber ${TAT[s.art]} und gleicht das aus, ohne es zu erwähnen: ${betrag} € (Gewissen ${s.g})`, text: `${n.name} gibt ${L.name} ${betrag} € als Wiedergutmachung` });
  adjust(L.rel, n.name, { affection: 3, trust: 2 }, state.t); stir(L, 'dankbarkeit', 8, { about: n.name, why: `hat von ${n.name} unerwartet ${betrag} € bekommen`, t: state.t });
  addEpisode(L.mem, { t: state.t, who: [n.name], kind: 'entschuldigung', feeling: 12, importance: 4, event: id, text: `${n.name} hat mir ${betrag} € gegeben, ohne zu sagen, warum.` });
  addEpisode(n.mem, { t: state.t, who: [L.name], kind: 'gestaendnis', feeling: 8, importance: 4, event: id, text: `Ich habe ${L.name} ${betrag} € gegeben, um es gutzumachen.` });
  const gr = L.m3?.groll?.[n.name]; if (gr) gr.wert *= 0.5;
  relieve(n, 'angst', 0.4); relieve(n, 'trauer', 0.3); schliesse(s, 'gutgemacht', state.t); feinStat(state, 'gutgemacht'); feinStat(state, 'geldZurueck');
  return true;
}

export const describeGewissen = (state, n) => (n.fein?.gew ?? []).filter((s) => !s.zu || state.t - s.zu < 5 * DAY).map((s) => `Gewissen: ${TAT[s.art]}${s.an ? ` (${s.an})` : ''}, Schuld ${Math.round(s.st)}${s.weg ? `, ${STIL[s.weg] ?? s.weg}` : ''}`);
