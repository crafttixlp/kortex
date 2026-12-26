// Wettbewerbe (13b): Ein Bewohner mit Können in einem Hobby (Angeln, Backen, Schach, Musizieren, Zeichnen) und Ehrgeiz richtet aus eigenem Antrieb einen Wettbewerb aus
// (höchstens einer zugleich, mindestens 14 Tage Pause). Drei Tage vorher steht er fest; am Tag danach entscheidet jeder Erwachsene selbst, ob er mitmacht
// (Können, Zuneigung zum Ausrichter, Rivalität, Laune); mit weniger als drei Teilnehmern fällt er aus. Das Ergebnis am Termin (17 Uhr) kommt aus Können
// mal Tagesform plus Zufall aus dem eigenen zweiten Strom (state.fein.rng, nie der Haupt-Strom). Wer wenig Gewissen hat und ehrgeizig ist, schummelt vielleicht
// (Gewissen: gewissen.js; der Ausrichter kann es entdecken). Der Sieger gewinnt Stolz und Ansehen (Ruf: tüchtig, weitergetragen vom Ausrichter), Verlierer spüren Neid,
// knappe Verlierer werden Rivalen (n.fein.rival). Vor und nach dem Wettbewerb ist er Gesprächsthema im Dorf (fein-talk.js). Es wird nur Ansehen verteilt, kein Geld.
// Die Teilnehmer werden nicht zum Ort geschickt (der Ablauf bleibt im Kern, kein Eingriff in Arbeitszeiten, Treffen oder Wege).
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { spreadRuf } from './village.js';
import { activity } from './hobbies.js';
import { ehrgeiz } from './macht.js';
import { erwachsen } from './leben.js';
import { gewissen } from './gewissen.js';
import { feinZustand, feinStat, fr, zufall01, fn, sortiert, npcByName, DAY, clamp, tagVon } from './fein-basis.js';

export const WB_ARTEN = {
  angeln: { name: 'Angelwettbewerb', akk: 'den Angelwettbewerb', nom: 'der Angelwettbewerb', dat: 'dem Angelwettbewerb' },
  backen: { name: 'Backpreis', akk: 'den Backpreis', nom: 'der Backpreis', dat: 'dem Backpreis' },
  schach: { name: 'Schachturnier', akk: 'das Schachturnier', nom: 'das Schachturnier', dat: 'dem Schachturnier' },
  musizieren: { name: 'Liederabend', akk: 'einen Liederabend', nom: 'der Liederabend', dat: 'dem Liederabend' },
  zeichnen: { name: 'Malwettbewerb', akk: 'den Malwettbewerb', nom: 'der Malwettbewerb', dat: 'dem Malwettbewerb' },
};
export const MIN_KOENNEN = 25, VORLAUF = 3, PAUSE = 14 * DAY, MIN_TEILNEHMER = 3, MAX_TEILNEHMER = 8, NACH_TAGE = 6, AUSRICHT_P = 0.03, TERMIN_STUNDE = 17, KNAPP = 0.06, SCHUMMEL_P = 0.08, ENTDECK_P = 0.35, SCHUMMEL_PLUS = 12;
const uhrzeit = TERMIN_STUNDE * 60;

export const wbAktiv = (state) => state.fein?.wb ?? null;
// Ist n im Gespräch über den Wettbewerb dabei? (alle Erwachsenen kennen ihn, solange er läuft und sechs Tage danach)
export const wbThema = (state) => { const w = state.fein?.wb; return w && w.status !== 'aus' ? w : null; };
const skillOf = (n, art) => n.hobbies?.[art]?.skill ?? 0;
const rivalVon = (n, name) => n.fein?.rival?.name === name;

// Einmal pro Nacht: ausrichten, zusagen, aufräumen
export function wettbewerbDaily(state) {
  const F = feinZustand(state); if (!F) return;
  const tag = tagVon(state), w = F.wb;
  if (w) {
    if (w.status === 'angekuendigt' && tag > w.t0) entscheiden(state, F, w);
    if (w.status === 'zugesagt' && state.t > w.at + 2 * DAY) durchfuehren(state, F, w); // Rückfall: der Termin ist verstrichen
    if (w.status === 'fertig' && tag > w.tag + NACH_TAGE) { F.wb = null; F.wbLetzt = w.at; }
    return;
  }
  if (F.wbLetzt != null && state.t - F.wbLetzt < PAUSE) return;
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.reise || (n.mood ?? 0) < -15) continue;
    const art = Object.keys(WB_ARTEN).filter((a) => skillOf(n, a) >= MIN_KOENNEN).sort((a, b) => skillOf(n, b) - skillOf(n, a) || (a < b ? -1 : 1))[0];
    const eg = ehrgeiz(state, n);
    if (!art || zufall01('wb-ausricht', n.name, tag) >= AUSRICHT_P * (0.5 + 2 * eg)) continue;
    return ausrichten(state, F, n, art, eg, tag);
  }
}
function ausrichten(state, F, n, art, eg, tag) {
  const k = skillOf(n, art), motiv = eg >= 0.5 ? 'will zeigen, was möglich ist, und gewinnt gern Ansehen' : 'bringt das Dorf gern zusammen und kann dabei etwas vorführen';
  const w = { id: ++F.wseq, art, ausr: n.name, t0: tag, tag: tag + VORLAUF, at: (tag + VORLAUF) * DAY + uhrzeit, t: Math.round(state.t), ev: null, status: 'angekuendigt', teil: [n.name], absagen: 0, punkte: null, sieger: null };
  w.ev = emit(state, { type: 'wettbewerb-ausgerichtet', actor: n.name, cause: n.lastActionEvent ?? null, reason: `kann ${activity(art).label} gut (Können ${Math.round(k)}) und ${motiv}`, text: `${n.name} lädt zu ${WB_ARTEN[art].dat} ein (in ${VORLAUF} Tagen, ${TERMIN_STUNDE} Uhr)` });
  F.wb = w; feinStat(state, 'wbAusgerichtet');
  addEpisode(n.mem, { t: state.t, who: [], kind: 'wettbewerb', feeling: 25, importance: 5, event: w.ev, text: `Ich habe zu ${WB_ARTEN[art].dat} eingeladen.` });
}

// Am Tag nach der Einladung: wer macht mit?
function entscheiden(state, F, w) {
  const A = npcByName(state, w.ausr);
  if (!A) return abbrechen(state, F, w, 'der Ausrichter ist nicht mehr da');
  for (const o of sortiert(state)) {
    if (o === A || w.teil.length >= MAX_TEILNEHMER || !erwachsen(o) || o.reise) continue;
    const k = skillOf(o, w.art), aff = peekRelation(o.rel, A.name).affection;
    const rivale = w.teil.some((nm) => rivalVon(o, nm) || rivalVon(npcByName(state, nm) ?? {}, o.name));
    const p = 0.25 + 0.5 * (k / 100) + (aff >= 20 ? 0.2 : 0) + (rivale ? 0.25 : 0) + (o.curious ? 0.1 : 0) - ((o.mood ?? 0) < -25 ? 0.3 : 0) - (o.needs.energy < 30 ? 0.15 : 0);
    if (zufall01('wb-zusage', w.id, o.name) >= p) { w.absagen++; continue; }
    w.teil.push(o.name);
    emit(state, { type: 'wettbewerb-zusage', actor: o.name, about: A.name, cause: w.ev, reason: k >= 20 ? `kann ${activity(w.art).label} (Können ${Math.round(k)})${rivale ? ' und will sich mit einem Rivalen messen' : aff >= 20 ? ` und mag ${A.name}` : ''}` : `will ${activity(w.art).label} einmal im Wettbewerb versuchen${aff >= 20 ? ` und mag ${A.name}` : ''}`, text: `${o.name} macht bei ${WB_ARTEN[w.art].dat} von ${A.name} mit` });
  }
  if (w.teil.length < MIN_TEILNEHMER) return abbrechen(state, F, w, `nur ${w.teil.length} wollten mitmachen`);
  w.status = 'zugesagt';
}
function abbrechen(state, F, w, grund) {
  const A = npcByName(state, w.ausr);
  if (A) {
    emit(state, { type: 'wettbewerb-ausgefallen', actor: A.name, cause: w.ev, reason: `${grund}, deshalb findet ${WB_ARTEN[w.art].nom} nicht statt`, text: `${WB_ARTEN[w.art].nom[0].toUpperCase()}${WB_ARTEN[w.art].nom.slice(1)} von ${A.name} fällt aus` });
    stir(A, 'trauer', 8, { why: `${WB_ARTEN[w.art].nom} fällt aus`, t: state.t }); feel(A, -2, `${WB_ARTEN[w.art].nom} ist ausgefallen`, state.t);
  }
  F.wb = null; F.wbLetzt = Math.round(state.t); feinStat(state, 'wbAusgefallen');
}

// Alle 30 Spielminuten (aus feinStep): zum Termin wird gewertet
export function wettbewerbTakt(state) {
  const F = state.fein, w = F?.wb;
  if (w?.status === 'zugesagt' && state.t >= w.at) durchfuehren(state, F, w);
}
function durchfuehren(state, F, w) {
  const A = npcByName(state, w.ausr), da = w.teil.map((nm) => npcByName(state, nm)).filter((x) => x && !x.reise).sort((a, b) => a.id - b.id);
  if (!A || da.length < MIN_TEILNEHMER) return abbrechen(state, F, w, !A ? 'der Ausrichter ist nicht mehr da' : 'am Termin waren zu wenige da');
  const eg = Object.fromEntries(da.map((x) => [x.name, ehrgeiz(state, x)])), best = Math.max(...da.map((x) => skillOf(x, w.art)));
  const wertung = da.map((x) => {
    const k = skillOf(x, w.art), form = clamp(x.form?.wert ?? 0, -1, 1);
    let p = k * (0.75 + 0.5 * fr(state)) + 6 * form + (x.mood ?? 0) / 20, schummelt = false;
    if (x !== A && k < best && eg[x.name] >= 0.4 && gewissen(state, x) < 0.45 && zufall01('wb-schummel', w.id, x.name) < SCHUMMEL_P * (1 + eg[x.name])) { p += SCHUMMEL_PLUS; schummelt = true; }
    return { n: x, p: Math.round(p * 10) / 10, k, schummelt };
  }).sort((a, b) => b.p - a.p || (a.n.name < b.n.name ? -1 : 1));
  for (const r of wertung) if (r.schummelt) { r.ev = emit(state, { type: 'wettbewerb-betrug', actor: r.n.name, about: A.name, cause: w.ev, reason: `will unbedingt gewinnen (Ehrgeiz ${Math.round(eg[r.n.name] * 100)}), kann nur ${Math.round(r.k)} und schummelt, obwohl das Gewissen kaum drückt`, text: `${r.n.name} schummelt bei ${WB_ARTEN[w.art].dat} von ${A.name}` }); feinStat(state, 'wbBetrug'); }
  const betrueger = wertung.find((r, i) => r.schummelt && i < 2 && zufall01('wb-aufdeck', w.id, r.n.name) < ENTDECK_P);
  if (betrueger) { // der Ausrichter merkt es: der Schummler fliegt aus der Wertung
    wertung.splice(wertung.indexOf(betrueger), 1);
    const id = emit(state, { type: 'wettbewerb-betrug-entdeckt', actor: A.name, about: betrueger.n.name, cause: betrueger.ev, reason: `hat gemerkt, dass ${betrueger.n.name} geschummelt hat, und schließt es aus der Wertung aus`, text: `${A.name} schließt ${betrueger.n.name} wegen Schummelns aus` });
    adjust(A.rel, betrueger.n.name, { trust: -15, affection: -5 }, state.t); stir(A, 'aerger', 25, { about: betrueger.n.name, why: 'hat beim eigenen Wettbewerb geschummelt', t: state.t });
    stir(betrueger.n, 'angst', 20, { about: A.name, why: 'wurde beim Schummeln erwischt', t: state.t });
    addEpisode(A.mem, { t: state.t, who: [betrueger.n.name], kind: 'luege', feeling: -35, importance: 6, event: id, dim: 'verlaesslich', text: `${betrueger.n.name} hat bei meinem Wettbewerb geschummelt.` });
    feinStat(state, 'wbBetrugEntdeckt');
  }
  const S = wertung[0], Z = wertung[1], knapp = (S.p - Z.p) / Math.max(1, S.p) < KNAPP;
  w.sieger = S.n.name; w.punkte = wertung.map((r) => [r.n.name, r.p]); w.status = 'fertig'; w.ev2 = null;
  w.ev2 = emit(state, { type: 'wettbewerb', actor: A.name, about: S.n.name, cause: w.ev, reason: `hat zu ${WB_ARTEN[w.art].dat} geladen, und ${wertung.length} haben teilgenommen`, text: `${S.n.name} gewinnt ${WB_ARTEN[w.art].akk} von ${A.name}${knapp ? ` knapp vor ${Z.n.name}` : ` vor ${Z.n.name}`}` });
  F.wbHist.push({ id: w.id, art: w.art, ausr: A.name, t: Math.round(state.t), sieger: S.n.name, zweiter: Z.n.name, ev: w.ev2 }); if (F.wbHist.length > 6) F.wbHist.shift();
  feinStat(state, 'wbDurchgefuehrt');
  wertung.forEach((r, i) => wirkung(state, w, A, S, r, i, wertung.length, knapp, Z));
}
function wirkung(state, w, A, S, r, i, anzahl, knapp, Z) {
  const x = r.n, art = WB_ARTEN[w.art];
  if (i === 0) {
    stir(x, 'stolz', 40, { about: A.name, why: `hat ${art.akk} gewonnen`, t: state.t }); feel(x, 10, `hat ${art.akk} gewonnen`, state.t);
    addEpisode(x.mem, { t: state.t, who: [A.name], kind: 'wettbewerb', feeling: 50, importance: 7, event: w.ev2, dim: 'tuechtig', text: `Ich habe ${art.akk} gewonnen.` });
    const hoerer = sortiert(state).filter((y) => y !== A && y !== x).sort((a, b) => peekRelation(A.rel, b.name).trust - peekRelation(A.rel, a.name).trust).slice(0, 3);
    for (const y of hoerer) spreadRuf(state, { teller: A.name, listener: y.name, about: x.name, dim: 'tuechtig', sign: 1 }, w.ev2); // Ansehen
    if (x !== A) adjust(A.rel, x.name, { affection: 0.5, familiarity: 1 }, state.t);
    return;
  }
  const abstand = S.p - r.p, neid = clamp(5 + 10 * (r.k >= S.k - 5 ? 1 : 0) + abstand / 3, 4, 22);
  stir(x, 'eifersucht', neid, { about: S.n.name, why: `hat ${art.akk} nicht gewonnen: ${S.n.name} war besser`, t: state.t });
  const sportlich = zufall01('wb-sport', w.id, x.name) < 0.5 + 0.3 * (x.forgive ?? 1) / 2;
  adjust(x.rel, S.n.name, { familiarity: 1.5, affection: sportlich ? 0.5 : -0.8 }, state.t);
  addEpisode(x.mem, { t: state.t, who: [S.n.name, A.name], kind: 'wettbewerb', feeling: i === anzahl - 1 ? -15 : 5, importance: 5, event: w.ev2, text: `Bei ${art.dat} von ${A.name} belegte ich Platz ${i + 1} von ${anzahl}; ${S.n.name} hat gewonnen.` });
  if (i === 1 && knapp && !x.fein?.rival) { // knapp verloren: Rivalität (einer pro Bewohner)
    fn(x).rival = { name: S.n.name, t: Math.round(state.t), art: w.art };
    stir(x, 'aerger', 8, { about: S.n.name, why: `hat knapp gegen ${S.n.name} verloren`, t: state.t }); adjust(x.rel, S.n.name, { affection: -2 }, state.t);
    emit(state, { type: 'rivalitaet', actor: x.name, about: S.n.name, cause: w.ev2, reason: `hat bei ${art.dat} knapp gegen ${S.n.name} verloren (${Math.round(abstand * 10) / 10} Punkte) und will es nächstes Mal besser machen`, text: `${x.name} und ${S.n.name} sind jetzt Rivalen (${activity(w.art).label})` });
    feinStat(state, 'rivalitaet');
  }
  void Z;
}

// Zeilen für den Inspektor
export function describeWettbewerb(state, n) {
  const out = [], w = state.fein?.wb;
  if (w && (w.ausr === n.name || w.teil.includes(n.name))) out.push(`Wettbewerb: ${WB_ARTEN[w.art].name} von ${w.ausr} (${w.status === 'angekuendigt' ? 'angekündigt' : w.status === 'zugesagt' ? 'Termin steht' : `Sieger ${w.sieger}`})`);
  const r = n.fein?.rival; if (r) out.push(`Rivale: ${r.name} (${activity(r.art).label})`);
  return out;
}
