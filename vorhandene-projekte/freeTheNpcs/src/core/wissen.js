// Wissen und Werke (Etappe 12b): der gemeinsame Einstieg für sim.js, save.js und npcs.js.
// Nachbardorf und Reisen (nachbar.js), Bücher (buch.js), Schule (schule.js), Kunstwerke (werk.js), Vorbilder (vorbild.js).
// Bei settings.wissen 'aus' (oder ohne Jahreslauf) kehrt jeder Einstieg sofort zurück. Zufall nur aus dem eigenen Strom (wr) oder aus festem Hash.
import { wissenZustand, wissenAn, R2, DAY, liste } from './wissen-basis.js';
import { reiseRunde, rueckkehr, reiseText } from './nachbar.js';
import { buchSchreiben, buchLesen } from './buch.js';
import { schuleTag } from './schule.js';
import { werkSchaffen, werkUrteile, werkWort } from './werk.js';
import { vorbildTag, bewundert } from './vorbild.js';

export { initWissen, wissenAn } from './wissen-basis.js';
export { unterwegs } from './wissen-basis.js';

// Einmal pro Nacht (nach dem Jahreslauf): Haltung klingt ab, Bücher, Schule, Werke, Vorbilder
export function wissenDaily(state) {
  const W = wissenZustand(state); if (!W) return;
  const T = Math.floor(state.t / DAY), H = W.haltung;
  H.riv = R2(H.riv * 0.985); H.ver = R2(H.ver * 0.985);
  buchSchreiben(state, W, T); werkSchaffen(state, W, T);
  buchLesen(state, W, T); werkUrteile(state, W, T); schuleTag(state, W, T); vorbildTag(state, W, T);
}
// Jede Spielminute (sim.js): wer fort ist, kommt zurück; jede volle Stunde: wer reisen will, geht
export function wissenStep(state) {
  const W = wissenZustand(state); if (!W) return;
  for (const n of state.npcs) if (n.reise && state.t >= n.reise.bis) rueckkehr(state, W, n);
  const h = Math.floor(state.t / 60);
  if (W.h === h) return;
  W.h = h; reiseRunde(state, W);
}

// Anzeige für den Inspektor und das Dorf
export function describeWissen(state, n) {
  const W = state.wissen; if (!wissenAn(state) || !W) return [];
  const out = [], r = reiseText(n), v = bewundert(W, n.name), e = W.enttaeuscht[n.name];
  if (r) out.push(r);
  if (v) out.push(`Bewundert ${v.wen} (${v.grund})`); else if (e && state.t - e.t < 10 * DAY) out.push(`Enttäuscht von ${e.wen}`);
  for (const b of W.buecher.filter((x) => x.urheber === n.name)) out.push(`Buch: „${b.titel}“`);
  for (const w of W.werke.filter((x) => x.urheber === n.name)) out.push(`Werk: „${w.titel}“ (${werkWort(w.art).replace('ein ', '')})`);
  if (W.schule?.lehrer === n.name) out.push(`Unterrichtet ${liste(W.schule.schueler)}`);
  else if (W.schule?.schueler.includes(n.name)) out.push(`Geht in die Schule von ${W.schule.lehrer}`);
  const k = W.kennt[n.name]?.length; if (k) out.push(`Dorfwissen: ${k} Einträge`);
  return out;
}
export function dorfWissenLinien(state) {
  const W = state.wissen; if (!wissenAn(state) || !W) return [];
  const o = W.ort, out = [`Nachbardorf ${o.name}: ${o.bew.map((b) => `${b.name} (${b.beruf})`).join(', ')}`];
  if (W.haltung.art) out.push(`Haltung zum Nachbardorf: ${W.haltung.art === 'rivalitaet' ? 'Rivalität' : 'Verbundenheit'}`);
  const fort = state.npcs.filter((n) => n.reise).map((n) => n.name); if (fort.length) out.push(`Unterwegs: ${liste(fort)}`);
  for (const b of W.buecher) out.push(`Buch „${b.titel}“ (${b.urheber}, gelesen von ${b.gel.length})`);
  for (const w of W.werke) out.push(`${werkWort(w.art).replace('ein ', '').replace(/^./, (c) => c.toUpperCase())} „${w.titel}“ (${w.urheber})`);
  for (const v of W.vorb) out.push(`${v.von} bewundert ${v.wen}`);
  return out;
}
