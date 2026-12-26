// Tiefe des Erlebens (Etappe 16): Tabus, behutsam und jugendfrei. Ein Thema wird gemieden, wenn es im Dorf wiederholt Schmerz oder Streit ausgelöst hat
// (Verlust, Trennung, Verrat, Streit um Geld oder Glauben, Unglück, Feuer, aufgeflogene Lügen). Wer es anspricht, erntet Schweigen, einen Themenwechsel oder Empörung;
// ahnungslos hinein treten Kinder und Zugezogene. Ein Tabubruch kann das Dorf befreien (kaum Empörung) oder spalten. Nach langer Zeit weiß niemand mehr, warum man
// nicht darüber spricht: der Grund wird vergessen. Der Spieler kann Tabus nur nachlesen (Abfrage, Brücke); nichts hier ändert ein Verhalten des Spielers.
// Die Schmerz-Zähler stehen im Paketzustand (state.tief.schmerz), denn das Ereignisprotokoll reicht nur rund 25 Tage zurück.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { relieve, stir } from './inner.js';
import { isKind } from './leben.js';
import { h, tn, tagVon, sortiert, lebendig, merke, tiefStat, npcByName, decke, STELL, DAY } from './tief-basis.js';

const T = STELL.tabu;
// Ereignisart des Protokolls -> Thema des Tabus
export const SCHMERZ = { tod: 'Verlust', trauerfeier: 'Verlust', trennung: 'Trennung', verrat: 'Verrat', schuldenstreit: 'Streit ums Geld', schuld: 'Streit ums Geld', glaubensstreit: 'Streit um den Glauben', unglueck: 'Unglück', feuer: 'Unglück', 'luege-aufgeflogen': 'aufgeflogene Lüge', 'haus-streit': 'Streit im Haus', 'bau-streit': 'Streit ums Bauen', 'verein-streit': 'Streit im Verein' };
export const THEMEN = [...new Set(Object.values(SCHMERZ))];
const GRUND = { Verlust: 'ein Verlust, der im Dorf schmerzte', Trennung: 'eine Trennung, die Streit nach sich zog', Verrat: 'ein Verrat, der Vertrauen gekostet hat', 'Streit ums Geld': 'wiederholter Streit ums Geld', 'Streit um den Glauben': 'wiederholter Streit um den Glauben', Unglück: 'ein Unglück, das keiner noch einmal erleben will', 'aufgeflogene Lüge': 'eine Lüge, die aufgeflogen ist', 'Streit im Haus': 'Streit unter einem Dach', 'Streit ums Bauen': 'Streit um ein Bauvorhaben', 'Streit im Verein': 'Streit in einem Verein' };

// Einmal pro Nacht: die Ereignisse des letzten Tages zählen (im Paketzustand), daraus entstehen Tabus; alte Gründe werden vergessen
export function tabuNacht(state) {
  const V = state.tief, tag = tagVon(state), seit = state.t - DAY;
  for (const e of state.events) {
    if (e.t <= seit || e.t > state.t) continue;
    const th = SCHMERZ[e.type]; if (!th) continue;
    const l = (V.schmerz[th] ??= []);
    if (l.some((x) => x.ev === e.id)) continue;
    l.push({ ev: e.id, tag, wer: e.actor === 'Natur' ? (e.about ?? null) : e.actor }); decke(l, 8);
  }
  for (const th of Object.keys(V.schmerz)) {
    const l = V.schmerz[th].filter((x) => tag - x.tag <= T.fenster); V.schmerz[th] = l;
    const personen = new Set(l.map((x) => x.wer).filter(Boolean));
    if (V.tabu.some((x) => x.thema === th) || l.length < T.schwelle || personen.size < T.mindPersonen || V.tabu.length >= T.max || h(state, 'tabu', tag, th) >= T.pro) continue;
    const letzte = l[l.length - 1], akteur = npcByName(state, letzte.wer) ?? sortiert(state).find(lebendig); if (!akteur) continue;
    const id = emit(state, { type: 'tief-tabu', actor: akteur.name, cause: letzte.ev, reason: `${GRUND[th]}: das Thema hat im Dorf schon ${l.length}-mal Schmerz oder Streit ausgelöst, und man meidet es von sich aus`, text: `Im Dorf wird über ${th} nicht mehr gern gesprochen` });
    merke(state, V.tabu, { ev: id, thema: th, tag, wer: [...personen].slice(0, 4), ursprung: akteur.name, vergessen: false, brueche: [], tageBruch: null }, T.max); tiefStat(state, 'tabu');
  }
  for (const t of V.tabu) if (!t.vergessen && tag - t.tag >= T.vergessen) { t.vergessen = true; tiefStat(state, 'tabu-vergessen'); }
}
export const tabuVon = (state, thema) => state.tief?.tabu.find((x) => x.thema === thema) ?? null;
// Wer ahnungslos oder mutig ein Tabu anspricht
export const ahnungslos = (state, n) => isKind(n) || (state.tief?.bekannt && !state.tief.bekannt.includes(n.name) && !isKind(n));
export function tabuWahl(state, S, L) {
  const V = state.tief; if (!V?.tabu.length || !lebendig(S) || !lebendig(L)) return null;
  const tag = tagVon(state), c = tn(S); if (tag - (c.tbT ?? -99) < T.bruchPause) return null;
  const mutig = ahnungslos(state, S) || h(state, 'mutig', S.name, Math.floor(tag / 30)) < T.brechen;
  if (!mutig) return null;
  return V.tabu.find((t) => !t.wer.includes(S.name) && (t.tageBruch == null || tag - t.tageBruch >= 3) && !t.zu) ?? null;
}
// Reaktion des Zuhörers nach Charakter und Nähe: Schweigen, Themenwechsel oder Empörung
export function reaktion(state, S, L, t) {
  const b = t.wer.includes(L.name) ? 1 : 0;
  if ((L.grudge ?? 1) >= 1.3 || b && (L.grudge ?? 1) > 1.1) return 'empoerung';
  if ((L.forgive ?? 1) >= 1.3 && !b) return 'themenwechsel';
  return 'schweigen';
}
const WORT = { empoerung: 'reagiert empört', themenwechsel: 'wechselt das Thema', schweigen: 'schweigt' };
export function tabuBruch(state, S, L, t, cause) {
  const V = state.tief, tag = tagVon(state), r = reaktion(state, S, L, t), c = tn(S);
  c.tbT = tag; t.tageBruch = tag;
  const id = emit(state, { type: 'tief-tabubruch', actor: S.name, about: L.name, cause: t.ev ?? cause ?? null, reason: `${ahnungslos(state, S) ? 'wusste nicht, dass man darüber nicht spricht,' : 'wollte das Schweigen brechen,'} und spricht ${L.name} auf ${t.thema} an: ${L.name} ${WORT[r]}`, text: `${S.name} spricht ${L.name} auf ${t.thema} an, und ${L.name} ${WORT[r]}` });
  merke(state, t.brueche, { ev: id, wer: S.name, zu: L.name, r, tag }, 6); tiefStat(state, `tabubruch-${r}`);
  if (r === 'empoerung') adjust(L.rel, S.name, { affection: isKind(S) ? -0.2 : -0.8 }, state.t);
  else if (r === 'schweigen') stir(L, 'trauer', 3, { about: null, why: `${t.thema}: das Thema wurde angesprochen`, t: state.t });
  // nach drei Brüchen: befreit (kaum Empörung) oder gespalten
  if (t.brueche.length >= 3 && !t.zu) {
    const emp = t.brueche.filter((x) => x.r === 'empoerung').length, befreit = emp <= 1;
    t.zu = befreit ? 'befreit' : 'gespalten';
    const fid = emit(state, { type: 'tief-tabu-gebrochen', actor: S.name, cause: id, reason: befreit ? `hat mit anderen das Schweigen über ${t.thema} gebrochen, und es gab kaum Widerstand` : `hat mit anderen das Schweigen über ${t.thema} gebrochen, und das Dorf ist sich darüber uneins`, text: befreit ? `Das Schweigen über ${t.thema} ist gebrochen: im Dorf wird es leichter` : `Das Schweigen über ${t.thema} ist gebrochen, aber das Dorf ist darüber uneins` });
    for (const n of state.npcs) if (lebendig(n) && t.wer.includes(n.name)) { if (befreit) relieve(n, 'trauer', 0.3); else stir(n, 'aerger', 4, { why: `Streit um das gebrochene Schweigen über ${t.thema}`, t: state.t }); }
    t.ev2 = fid; tiefStat(state, `tabu-${t.zu}`);
  }
}
// Abfrage: Tabus mit Grund (oder vergessenem Grund) und Brüchen (nur lesen)
export function tabus(state) {
  return (state.tief?.tabu ?? []).map((t) => ({ thema: t.thema, seitTag: t.tag, ev: t.ev, grund: t.vergessen ? 'vergessen' : GRUND[t.thema], beteiligte: t.vergessen ? [] : [...t.wer], bruecheZahl: t.brueche.length, brueche: t.brueche.map((b) => ({ ev: b.ev, wer: b.wer, zu: b.zu, reaktion: b.r, tag: b.tag })), ausgang: t.zu ?? null }));
}
void peekRelation;
