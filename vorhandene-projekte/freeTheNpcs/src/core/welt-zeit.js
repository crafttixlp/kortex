// Selbst lebende Welt: Eigene Zeitrechnung (benannte Jahre). Am Ende jedes Spieljahrs (alle 24 Tage) gibt ein Bewohner dem vergangenen Jahr einen Namen nach dem, was dort
// am meisten gewogen hat („das Jahr des großen Festes“). Der Name hat einen Urheber (wer das Ereignis erlebt oder ausgelöst hat), einen Grund und eine Ursache (das Ereignis).
// Andere übernehmen den Namen nach Zuneigung zum Urheber; Lager können dasselbe Jahr verschieden nennen. Einmal pro Nacht, Zufall nur über festen Hash.
import { emit, findEvent, URHEBER_NATUR, URHEBER_SPIELER } from './events.js';
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { erwachsen } from './leben.js';
import { zeitInfo } from './jahr-basis.js';
import { wStat, h, nw, npcByName, sortiert, decke, lebendig, STELL } from './welt-grund.js';

const J = STELL.jahr;
// Ereignisart -> Gewicht je Ereignis, Namensteil und Grund. Häufiges (Ernte, Geschenke) wiegt wenig, Seltenes viel: so entsteht der Name aus dem, was herausragt.
export const THEMEN = {
  fest: { w: 3, wort: 'des großen Festes', g: 'das Fest' }, dorffest: { w: 3, wort: 'des Dorffestes', g: 'das Dorffest' }, 'bau-fertig': { w: 5, wort: 'des neuen Baus', g: 'der neue Bau' },
  'bau-gescheitert': { w: 3, wort: 'des gescheiterten Baus', g: 'der unfertige Bau' }, unglueck: { w: 6, wort: 'des Unglücks', g: 'das Unglück' }, zuzug: { w: 4, wort: 'des Zuzugs', g: 'der Zuzug' },
  geburt: { w: 5, wort: 'der Geburt', g: 'die Geburt' }, tod: { w: 6, wort: 'des Abschieds', g: 'der Abschied' }, wahl: { w: 4, wort: 'der Wahl', g: 'die Wahl' },
  'verein-gegruendet': { w: 4, wort: 'des Vereins', g: 'der neue Verein' }, 'raetsel-geloest': { w: 4, wort: 'des gelösten Rätsels', g: 'das gelöste Rätsel' },
  wettbewerb: { w: 3, wort: 'des Wettstreits', g: 'der Wettstreit' }, 'wettbewerb-ausgerichtet': { w: 3, wort: 'des Wettstreits', g: 'der Wettstreit' }, 'schule-eroeffnet': { w: 5, wort: 'der Schule', g: 'die neue Schule' },
  'museum-gegruendet': { w: 5, wort: 'des Museums', g: 'das neue Museum' }, 'feiertag-neu': { w: 3, wort: 'des neuen Feiertags', g: 'der neue Feiertag' }, paar: { w: 3, wort: 'der Liebe', g: 'die junge Liebe' },
  'vorhaben-vollendet': { w: 3, wort: 'des gemeinsamen Werks', g: 'das gemeinsame Werk' }, verrat: { w: 1, wort: 'des Verrats', g: 'der Verrat' }, 'trend-neu': { w: 1, wort: 'der neuen Mode', g: 'die neue Mode' },
  'dorffrage-ergebnis': { w: 0.5, wort: 'der großen Frage', g: 'die Dorffrage' }, kunstwerk: { w: 0.4, wort: 'der Kunstwerke', g: 'die vielen Kunstwerke' }, 'erster-schnee': { w: 0.3, wort: 'des frühen Schnees', g: 'der frühe Schnee' },
  krank: { w: 0.3, wort: 'der Krankheit', g: 'die Krankheit' }, 'bester-freund': { w: 0.3, wort: 'der Freundschaft', g: 'die neue Freundschaft' }, 'ziel-erreicht': { w: 0.15, wort: 'der erreichten Ziele', g: 'die erreichten Ziele' },
  'kultur-neu': { w: 0.12, wort: 'der neuen Bräuche', g: 'die neuen Bräuche' }, geschenk: { w: 0.08, wort: 'der Geschenke', g: 'die vielen Geschenke' }, ernte: { w: 0.03, wort: 'der Ernte', g: 'die Ernte' }, feuer: { w: 0.03, wort: 'der Lagerfeuer', g: 'die Lagerfeuer' },
};
export const jahrWortVon = (j) => `das Jahr ${j.name}`;

// Neue Ereignisse seit der letzten Nacht zählen (nur Arten aus THEMEN); das erste Ereignis je Art merkt sich, wer es ausgelöst hat
function zaehle(W, neue) {
  const T = (W.tally ??= { z: {}, erst: {} });
  for (const e of neue) {
    if (!THEMEN[e.type]) continue;
    T.z[e.type] = (T.z[e.type] ?? 0) + 1;
    if (!T.erst[e.type]) { // das erste Ereignis je Art wird gemerkt und vor dem Beschneiden des Protokolls geschützt: es ist die Ursache des Jahresnamens
      T.erst[e.type] = { id: e.id, actor: e.actor, about: e.about ?? null };
      if (!e.keep) { e.keep = true; T.erst[e.type].k = 1; }
    }
  }
}
// Wer hat den Namen vorgeschlagen? Wer das Ereignis ausgelöst hat oder davon betroffen war (Natur und Spieler benennen nicht)
function urheber(state, erst) {
  for (const nm of [erst.actor, erst.about]) { if (!nm || nm === URHEBER_NATUR || nm === URHEBER_SPIELER) continue; const n = npcByName(state, nm); if (n && lebendig(n) && erwachsen(n)) return n; }
  return null;
}
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
// Wie bereitwillig übernimmt n den Namen von u? (0..1)
const neigung = (n, u) => Math.min(0.95, Math.max(0.05, J.uebernahme + (aff(n, u) >= 30 ? J.uebernahmeFreund : 0) - (aff(n, u) <= -20 ? 0.35 : 0)));

export function zeitNacht(state, neue, Z = zeitInfo(state)) {
  const W = state.welt; zaehle(W, neue);
  if (Z.im !== 0 || Z.jahr < 2 || W.jahre.some((j) => j.jahr === Z.jahr - 1)) return;
  const T = W.tally, jahr = Z.jahr - 1;
  const rang = Object.keys(T.z).map((t) => ({ t, s: T.z[t] * THEMEN[t].w })).filter((x) => x.s >= J.minWert).sort((a, b) => b.s - a.s || (a.t < b.t ? -1 : 1));
  W.tally = { z: {}, erst: {} };
  const frei = () => { for (const x of Object.values(T.erst)) if (x.k) { const ev = findEvent(state, x.id); if (ev) delete ev.keep; } }; // Schutz am Jahresende wieder lösen (der Verweis des neuen Ereignisses schützt es weiter)
  const erste = rang.map((r) => ({ ...r, u: urheber(state, T.erst[r.t]) })).filter((r) => r.u);
  if (!erste.length) { frei(); return; } // nichts ragt heraus oder niemand will es benennen: das Jahr bleibt namenlos
  const a = erste[0], A = THEMEN[a.t], u = a.u, ev = T.erst[a.t].id;
  const id = emit(state, { type: 'jahr-benannt', actor: u.name, cause: ev, reason: `wollte dem vergangenen Jahr einen Namen geben, weil ${A.g} es geprägt hat`, text: `${u.name} nennt das vergangene Jahr „das Jahr ${A.wort}“` });
  const eintrag = { jahr, name: `das Jahr ${A.wort}`, von: u.name, tag: Z.tag, ev: id, kennt: [u.name], alt: null };
  addEpisode(u.mem, { t: state.t, who: [], kind: 'zeit', feeling: 8, importance: 4, event: id, text: `Ich habe das vergangene Jahr „das Jahr ${A.wort}“ genannt.` });
  // ein zweiter Bewohner mit anderem Blick nennt dasselbe Jahr anders: ein Lager
  const b = erste.find((x) => x.t !== a.t && x.u !== u && aff(x.u, u) < 20 && h(state, 'jahr-alt', jahr, x.u.name) < J.uneinig);
  if (b) {
    const B = THEMEN[b.t], idB = emit(state, { type: 'jahr-uneinig', actor: b.u.name, about: u.name, cause: T.erst[b.t].id, reason: `sieht das vergangene Jahr anders als ${u.name}, weil ${B.g} mehr gezählt hat`, text: `${b.u.name} nennt das vergangene Jahr „das Jahr ${B.wort}“, anders als ${u.name}` });
    eintrag.alt = { name: `das Jahr ${B.wort}`, von: b.u.name, ev: idB, kennt: [b.u.name] }; wStat(state, 'jahrUneinig');
  }
  for (const n of sortiert(state)) {
    if (!lebendig(n) || !erwachsen(n) || eintrag.kennt.includes(n.name) || eintrag.alt?.kennt.includes(n.name)) continue;
    const pa = neigung(n, u), pb = eintrag.alt ? neigung(n, b.u) : 0;
    const ra = h(state, 'jahr-n', jahr, n.name);
    if (eintrag.alt && aff(n, u) < aff(n, b.u) && ra < pb) eintrag.alt.kennt.push(n.name); else if (ra < pa) eintrag.kennt.push(n.name); else if (eintrag.alt && ra < pb) eintrag.alt.kennt.push(n.name);
  }
  frei(); for (const nm of eintrag.kennt) nw(npcByName(state, nm)).jahrT = jahr;
  W.jahre.push(eintrag); decke(W.jahre, J.verlauf); wStat(state, 'jahrBenannt'); wStat(state, 'jahrGekannt', eintrag.kennt.length);
}
// Wie nennt n das Jahr j? (Lager: wer dem zweiten Namen folgt, benutzt ihn); null, wenn n den Namen nicht kennt
export function jahrNameFuer(j, n) { return j.alt?.kennt.includes(n.name) ? j.alt.name : j.kennt.includes(n.name) ? j.name : null; }
// Der gebräuchlichste Name eines Jahres (wer ihn öfter benutzt, setzt sich durch)
export const gebraeuchlich = (j) => (j.alt && j.alt.kennt.length > j.kennt.length ? j.alt.name : j.name);
export const jahrNamen = (state) => (state.welt?.jahre ?? []).map((j) => ({ jahr: j.jahr, name: gebraeuchlich(j), urheber: j.von, ev: j.ev, uneinig: !!j.alt, kennen: j.kennt.length + (j.alt?.kennt.length ?? 0), ...(j.alt ? { anders: j.alt.name, andersVon: j.alt.von } : {}) }));
export const describeZeit = (state, n) => (state.welt?.jahre ?? []).filter((j) => j.von === n.name || j.alt?.von === n.name).slice(-1).map((j) => `Hat ${j.von === n.name ? j.name : j.alt.name} genannt (Jahr ${j.jahr})`);
