// Anzeige: Zeilen fürs Inspektor-Fenster (in Worten, nicht nur Zahlen), für die Lebensgeschichte und den Bericht.
import { dayNo } from './world.js';
import { erwachsen } from './leben.js';
import { MITTEL, IDS, DAY, an, gesamt, abhaengig, verlangen, pegelWort, suchtWort, gewoehnungWort, suechtige } from './rausch-daten.js';

const einsichtWort = (e) => (e < 0.2 ? 'sieht kein Problem' : e < 0.4 ? 'zweifelt manchmal' : e < 0.55 ? 'will es ernsthaft versuchen' : 'will aufhören');
const haltungWort = (r) => {
  const h = r.haltung;
  return h.wein <= 0 ? 'rührt nie etwas an' : h.mondtau > 0.2 ? 'aufgeschlossen, auch für Stärkeres' : h.kraut > 0 ? 'trinkt Wein und probiert auch Rauchkraut' : 'trinkt höchstens ein Glas Wein';
};

export function describeRausch(state, n) {
  if (!an(state)) return ['Rauschmittel sind im Dorf abgeschaltet.'];
  if (!erwachsen(n)) return ['Kinder und Jugendliche nehmen nie etwas.'];
  const r = n.rausch; if (!r) return ['Keine Angaben.'];
  const out = [`Haltung: ${haltungWort(r)}`], p = gesamt(n);
  if (p >= 0.1) out.push(`Jetzt: ${pegelWort(p)}`);
  if (r.kater) out.push('Hat heute einen Kater.');
  for (const m of IDS) {
    const used = r.erstes[m];
    if (!used) continue;
    const M = MITTEL[m], seit = Math.max(0, Math.floor((state.t - (r.letzte[m] ?? 0)) / DAY));
    out.push(`${M.name}: ${gewoehnungWort(r.gewoehnung[m])}, ${suchtWort(r.sucht[m])}; zuletzt ${seit === 0 ? 'heute' : `vor ${seit} ${seit === 1 ? 'Tag' : 'Tagen'}`}`);
  }
  if (r.entzug) out.push(`Im Entzug von ${MITTEL[r.entzug.mittel].name} seit Tag ${dayNo(r.entzug.seit)}${r.begleiter ? `, begleitet von ${r.begleiter}` : ''}`);
  else if (r.sauber) out.push(`Seit ${r.sauber.tage} Tagen ohne ${MITTEL[r.sauber.mittel].name}${r.sauber.frei ? ' (frei)' : ''}${r.begleiter ? `, begleitet von ${r.begleiter}` : ''}`);
  if (abhaengig(n) || r.entzug || r.sauber) out.push(`Einsicht: ${einsichtWort(r.einsicht)}`);
  if (verlangen(n) >= 0.3) out.push(`Verlangen: ${verlangen(n) >= 0.6 ? 'stark' : 'spürbar'}`);
  for (const m of ['kraut', 'mondtau']) if (r.herstellt[m]) out.push(`Stellt ${MITTEL[m].name} her und verkauft es (Vorrat ${r.lager[m]})`);
  if (r.begleitet) out.push(`Begleitet ${r.begleitet} durch eine schwere Zeit.`);
  if (r.frei.length) out.push(`Hat sich von ${r.frei.map((f) => MITTEL[f.mittel].name).join(', ')} gelöst und kann anderen helfen.`);
  const n7 = r.konsumAt.filter((t) => state.t - t < 7 * DAY).length;
  if (out.length === 1 && n7 === 0) out.push('Hat bisher nichts genommen.');
  return out;
}
// Zeilen für story.js: Datiertes aus dem Weg eines Bewohners
export function rauschLebenslauf(n) {
  const r = n.rausch, out = [];
  if (!r) return out;
  for (const f of r.frei) out.push({ t: f.t, text: `Tag ${dayNo(f.t)}: frei von ${MITTEL[f.mittel].name}, nach einem langen Weg.` });
  for (const s of r.suchtStat ?? []) out.push({ t: s.t, text: `Tag ${dayNo(s.t)}: ${MITTEL[s.mittel].name} wurde zur Gewohnheit, die schwer zu lassen war.` });
  return out;
}
// Zeilen für tools/report.js
export function rauschBericht(state) {
  const st = state.rauschStats ?? {}, g = (k) => st[k] || 0, erw = state.npcs.filter(erwachsen);
  const out = [`Konsum: Wein ${g('wein')}, Kraut ${g('kraut')}, Mondtau ${g('mondtau')}; Rausch-Ereignisse ${g('rausch')}, Kater ${g('kater')}, Streit im Rausch ${g('streit')}, Geheimnisse ausgeplaudert ${g('ausgeplaudert')}, Nachtlärm ${g('laerm')}`];
  out.push(`Herstellung ${g('herstellung')} (Verkauf Kraut ${g('verkauf-kraut')}, Mondtau ${g('verkauf-mondtau')} Dosen, Umsatz ${Math.round(g('umsatz'))} €); unversorgt ${g('unversorgt')}`);
  out.push(`Abhängigkeit ${g('sucht')}, Entzug ${g('entzug')}, Rückfall ${g('rueckfall')}, frei ${g('frei')}; Sorge/Begleitung ${g('sorge')}/${g('begleitung')} (Besuche ${g('besuch')}); weitererzählt ${g('weitererzaehlt')}, Belastung ${g('belastung')}`);
  out.push(`Jetzt abhängig: ${suechtige(state).map((n) => `${n.name} (${MITTEL[abhaengig(n)].name})`).join(', ') || 'niemand'} (von ${erw.length} Erwachsenen)`);
  for (const n of erw) out.push(`${n.name.padEnd(8)} ${describeRausch(state, n).join('; ')}`);
  return out;
}
