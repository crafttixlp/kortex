// Vertiefung: Aufgaben aus echter Not (14d, Mehr Werkzeuge für dich). Es gibt keine vorgefertigten Aufträge: jede Aufgabe entsteht aus der Lage im Dorf, nur wenn ein Bewohner
// dir genug vertraut, um dich zu bitten. aufgabenAusNot ist eine reine Abfrage (kein Zufall, keine Änderung); erledigt ist eine Aufgabe, sobald die Not nicht mehr besteht.
// Arten: vermitteln (Streit mit jemandem), aufmuntern (Trauer, Einsamkeit), besorgen (Hunger bei leerem Geldbeutel), helfen (nach einem Unglück oder bei einem Dorfrätsel).
import { peekRelation } from './relations.js';
import { PLAYER } from './util.js';
import { erwachsen } from './leben.js';
import { v3An, sortiert, lebendig } from './v3-basis.js';
import { UNGLUECK_ART } from './v3-unglueck.js';
import { RAETSEL_ART } from './v3-raetsel.js';

const VERTRAUT = 12; // so viel Zuneigung zu dir braucht es, damit ein Bewohner dich um etwas bittet
export function aufgabenAusNot(state, { limit = 6 } = {}) {
  if (!v3An(state)) return [];
  const out = [], an = (n) => peekRelation(n.rel, PLAYER).affection, lim = Math.max(1, Math.min(12, limit)), U = state.v3?.ung, Rt = state.v3?.raetsel;
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || !lebendig(n) || an(n) < VERTRAUT) continue;
    const id = (art, mit = '') => `${art}:${n.name}${mit ? `:${mit}` : ''}`, push = (art, text, grund, dringend, mit = null) => out.push({ id: id(art, mit ?? ''), von: n.name, art, mit, text, grund, dringend: Math.round(dringend) });
    for (const o of state.npcs) { if (o === n) continue; const a = peekRelation(n.rel, o.name).affection; if (a <= -15) push('vermitteln', `${n.name} bittet dich, mit ${o.name} zu reden`, `${n.name} ist mit ${o.name} zerstritten und leidet darunter`, -a + 20, o.name); }
    const tr = n.feelings?.trauer ?? 0, ei = n.feelings?.einsamkeit ?? 0;
    if (tr >= 25 || ei >= 30) push('aufmuntern', `${n.name} wünscht sich, dass du vorbeikommst und aufmunterst`, tr >= 25 ? `${n.name} ist bedrückt` : `${n.name} fühlt sich allein`, Math.max(tr, ei));
    if ((n.needs?.hunger ?? 100) < 25 && (n.money ?? 0) < 6) push('besorgen', `${n.name} bittet dich, etwas zu essen zu besorgen`, `${n.name} hat Hunger und kaum Geld`, 60 - (n.needs.hunger ?? 0));
    if (U && U.b === n.name) push('helfen', `${n.name} bittet dich um Hilfe beim Aufräumen nach dem ${UNGLUECK_ART[U.art].name}`, `${UNGLUECK_ART[U.art].schaden}`, 70);
    if (Rt && Rt.o === n.name) push('helfen', `${n.name} bittet dich, bei der Suche zu helfen: ${RAETSEL_ART[Rt.art].titel(n.name, Rt.ding)}`, 'ein Rätsel lässt keine Ruhe', 40, 'raetsel');
  }
  return out.sort((a, b) => b.dringend - a.dringend || a.id.localeCompare(b.id)).slice(0, lim);
}
