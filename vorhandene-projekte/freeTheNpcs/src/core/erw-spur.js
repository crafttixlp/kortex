// Erwachen (Etappe 15): die Spur eines Bewohners. Belege sind Ereignisse, die ihn aus Rolle und Routine geführt haben (Routinebruch, Erlebnis, Gespräch, Anstoß von dir,
// Vorbild, Ermutigung). Eine Stufe der Eigenständigkeit (Konzept: Routine, Neugier, Eigene Wünsche, Selbstbestimmung, Vorbild) gilt erst, wenn genug Belege verschiedener Art
// vorliegen UND das lernende Gehirn (gehirn/schlaf.js, Wert g.eigen) dieselbe Stufe misst. Eine Stufe entsteht nie aus Zufall oder Zeitplan; das Ereignis nennt seine Ursachenkette.
// Gemessen wird ein Mechanismus aus Zahlen; das Paket sagt nichts darüber, ob dabei etwas erlebt wird.
import { emit, findEvent } from './events.js';
import { erwStat, bewahre, ne, decke, npcByName, sortiert, lebendig, STELL, STUFEN_NAMEN, DAY } from './erw-basis.js';
import { isKind } from './leben.js';

export const ART_WORT = { bruch: 'Routinebruch', erlebnis: 'Erlebnis', gespraech: 'Gespräch', du: 'Anstoß von dir', vorbild: 'Vorbild', ermutigung: 'Ermutigung', anstoss: 'Anstoß für andere' };

// Einen Beleg anlegen: ev ist das Ereignis, das ihn trägt (Ursache einer späteren Stufe)
export function beleg(state, n, art, ev, text) {
  const c = ne(n);
  if (art === 'gespraech') { if (state.t - (c.gT ?? -Infinity) < STELL.gespraechPause * DAY) return false; c.gT = state.t; } // Gespräche zählen höchstens alle 21 Tage als Beleg
  c.b.push({ art, t: Math.round(state.t), ev: ev ?? null, text: `${text}`.slice(0, 100) }); decke(c.b, STELL.belegeMax);
  c.z[art] = (c.z[art] || 0) + 1; c.n = (c.n || 0) + 1;
  erwStat(state, `beleg-${art}`);
  return true;
}
export const stufeVon = (n) => n.erw?.stufe ?? 1;
export const gemessenVon = (n) => n.gehirn?.stufe ?? 1;
const zaehlArten = (c) => Object.keys(c.z).length;

// Einmal pro Nacht: reicht die Spur für die nächste Stufe? Dann ein Ereignis mit der Kette der Belege als Ursache
export function stufenNacht(state) {
  for (const n of sortiert(state)) {
    const c = n.erw; if (!c || !lebendig(n) || isKind(n) || !c.b.length) continue;
    const nx = STELL.stufen.find((s) => s.stufe === c.stufe + 1); if (!nx) continue;
    if (gemessenVon(n) < nx.stufe || (c.n ?? 0) < nx.belege || zaehlArten(c) < nx.arten) continue;
    if (state.t - (c.stufeT ?? -Infinity) < nx.pause * DAY) continue;
    c.stufe = nx.stufe; c.stufeT = Math.round(state.t);
    const letzter = [...c.b].reverse().find((b) => b.ev != null && findEvent(state, b.ev)), kette = c.b.filter((b) => b.ev != null).slice(-6).map((b) => b.ev);
    const arten = Object.entries(c.z).map(([a, k]) => `${k}-mal ${ART_WORT[a] ?? a}`).join(', ');
    const id = emit(state, { type: 'erw-stufe', actor: n.name, cause: letzter?.ev ?? n.lastActionEvent ?? null, reason: `hat sich über ${c.n} Belege aus der gewohnten Rolle herausbewegt (${arten}; Ereignisse ${kette.join(', ')}), und das Gehirn misst dazu Eigenständigkeit ${Math.round(n.gehirn?.eigen ?? 0)}`, text: `${n.name} erreicht die belegte Stufe „${STUFEN_NAMEN[c.stufe - 1]}“` });
    bewahre(state, id);
    (c.sv ??= []).push({ stufe: c.stufe, t: Math.round(state.t), ev: id }); decke(c.sv, 5);
    erwStat(state, `stufe${c.stufe}`);
  }
}
// Abfrage: die Spur eines Bewohners (nur lesen)
export function spurVon(state, name) {
  const n = npcByName(state, name); if (!n) return null;
  const c = n.erw, g = n.gehirn, nx = STELL.stufen.find((s) => s.stufe === stufeVon(n) + 1) ?? null;
  return {
    bewohner: n.name, stufe: stufeVon(n), stufeName: STUFEN_NAMEN[stufeVon(n) - 1], gemessen: gemessenVon(n), eigenstaendigkeit: Math.round(g?.eigen ?? 0),
    belege: (c?.b ?? []).map((b) => ({ art: b.art, tag: Math.floor(b.t / DAY), ev: b.ev, text: b.text })), zaehler: { ...(c?.z ?? {}) },
    naechste: nx ? { stufe: nx.stufe, name: STUFEN_NAMEN[nx.stufe - 1], belegeNoetig: nx.belege, artenNoetig: nx.arten, gemessenNoetig: nx.stufe } : null,
    stufenEreignisse: (c?.sv ?? []).map((s) => ({ ...s })),
  };
}
// Abfrage: alle Bewohner mit belegter und gemessener Stufe
export const stufenListe = (state) => sortiert(state).map((n) => ({ bewohner: n.name, stufe: stufeVon(n), gemessen: gemessenVon(n), belege: n.erw?.n ?? 0 }));
export const describeSpur = (state, n) => (n.erw?.n ? [`Erwachen: belegte Stufe ${stufeVon(n)} „${STUFEN_NAMEN[stufeVon(n) - 1]}“ (gemessen ${gemessenVon(n)}), ${n.erw.n} Belege`] : []);
