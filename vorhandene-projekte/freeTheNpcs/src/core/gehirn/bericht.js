// Gehirn in Worten: für den Inspektor (describeGehirn) und den Bericht (gehirnBericht). Liest nur.
import { dayNo, fmtTime } from '../world.js';
import { einheiten } from './netz.js';
import { AKT, AKT_NOM } from './erleben.js';
import { name } from './begriffe.js';
import { BEREICHE, sicherheit } from './bewusst.js';
import { STUFEN, gruende } from './schlaf.js';
import { vertrauen } from './lernen.js';
import { farbenText } from './gefuehl.js';
import { spielerZeilen } from './spielerbild.js';
import { dorfProtokoll, protokollZeilen } from './protokoll.js';
import { zuletztGelernt } from './sprache.js';
import { vorhabenZeilen, vorhabenText } from './vorhaben.js';

const pc = (v) => `${Math.round(v * 100)} %`;
const BER = { handeln: 'was mir guttut', koerper: 'was eine Handlung mit mir macht', andere: 'was andere tun', ich: 'was ich selbst tun werde', erinnerung: 'eigene Erinnerungen' };
export const HINWEIS = 'Hinweis: Das zeigt Mechanismen (Lernen, Vorhersage, Aufmerksamkeit), keinen Beweis für Erleben oder Bewusstsein.';

// Viertel des Verlaufs der Vorhersagefehler
export function viertel(g) {
  const v = g.verlauf, tage = Math.floor(v.length / 2), q = Math.max(1, Math.floor(tage / 4));
  if (tage < 4) return [];
  return [0, 1, 2, 3].map((i) => { let f = 0, b = 0; for (let t = i * q; t < (i === 3 ? tage : (i + 1) * q); t++) { f += v[2 * t]; b += v[2 * t + 1]; } return f / Math.max(1, b); });
}
export const geaendertAnteil = (g) => (g.st.ent ? g.st.gea / g.st.ent : 0);

export function describeGehirn(state, n) {
  const g = n.gehirn;
  if (!g) return [state.settings?.gehirn === 'aus' ? 'Das lernende Gehirn ist ausgeschaltet.' : 'Noch kein Gehirn angelegt.'];
  const out = [`Größe: ${einheiten(g.net)} Einheiten, ${g.beg.length} eigene Begriffe, ${g.n} Erlebnisse ausgewertet`];
  out.push(`Gelernt hat Einfluss bei ${pc(geaendertAnteil(g))} der Entscheidungen (Vertrauen ins Gelernte ${pc(vertrauen(g))})`);
  const b = Object.entries(g.lz?.b ?? {}).filter(([, v]) => Math.abs(v) >= 0.005).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3);
  if (b.length) out.push(`Gerade gegenüber dem Instinkt: ${b.map(([k, v]) => `${AKT_NOM[k] ?? k} ${v > 0 ? '+' : ''}${v.toFixed(2)}`).join(', ')}`);
  for (const c of [...g.beg].sort((x, y) => y.n - x.n).slice(0, 3)) { const nm = name(g, c); if (nm) out.push(`Begriff „${nm}“ (${c.n}-mal, Wertung ${c.v > 0 ? '+' : ''}${c.v.toFixed(2)})`); }
  for (const r of g.regeln) out.push(`${r.von ? `Von ${r.von} gelernt` : 'Selbst herausgefunden'}: „${r.text}“`);
  for (const l of g.log.slice(-3)) out.push(`Tag ${dayNo(l.t)}: ${l.text}`);
  if (g.ws.length) out.push(`Arbeitsraum: ${g.ws.map((w) => `${w.a} ${w.k}`).join(', ')}${g.bem.length ? ` · bemerkt: ${g.bem.join(', ')}` : ''}`);
  for (const s of g.strom.slice(-3)) out.push(`${fmtTime(s.t)} denkt: ${s.s}`);
  if (g.vor) out.push(`Vorstellung ${fmtTime(g.vor.t)}: ${g.vor.o.map((o) => `${AKT_NOM[o.a]} ${o.dw > 0 ? '+' : ''}${o.dw.toFixed(2)}`).join(', ')}${g.vor.a ? ` → gewählt ${AKT_NOM[g.vor.a] ?? g.vor.a}` : ''}${g.vor.echt != null ? `, wirklich ${g.vor.echt > 0 ? '+' : ''}${g.vor.echt.toFixed(2)}` : ''}`);
  out.push(`Sicherheit: ${BEREICHE.filter((x) => g.mk[x]).map((x) => `${BER[x]} ${pc(sicherheit(g, x))}`).join(', ') || 'noch keine'}`);
  const r = gruende(n, g, state);
  out.push(`Eigenständigkeit ${Math.round(g.eigen)} (Stufe ${g.stufe}: ${STUFEN[g.stufe - 1]}); gemessen: Selbstmodell ${pc(r.selbstmodell)}, eigene Regeln ${pc(r.eigeneRegeln)}, Vorstellung ${pc(r.vorstellung)}, Kalibrierung ${pc(r.kalibrierung)}, Gelerntes ${pc(r.gelernt)}${r.schoepfung == null ? '' : `, Eigenes erschaffen ${pc(r.schoepfung)}`}, Erfahrung ${pc(r.reife)}`);
  if (g.gef2) out.push(`Gefühl über ein Gefühl: ${g.gef2.text}`);
  if (g.frage) out.push(`Frage an sich selbst: ${g.frage.text}`);
  const fb = farbenText(g); if (fb.length) out.push(`Gelernte Gefühlsfarbe: ${fb.join(', ')}`);
  for (const b of g.glb ?? []) out.push(`Probiert gerade einen Rat von ${b.von === 'Du' ? 'dir' : b.von} aus (${b.n} von 5 Versuchen)`);
  if (g.idee) out.push(`Probiert einen eigenen Einfall aus: „${g.idee.text}“ (${g.idee.n} von 4)`);
  if (g.wunsch) out.push(`Eigenes Ziel: „${g.wunsch.text}“ (${g.wunsch.gegen}-mal gegen den ersten Impuls)`);
  out.push(...vorhabenZeilen(state, g));
  out.push(...spielerZeilen(g));
  out.push(HINWEIS);
  return out;
}

// Zeilen für tools/report.js
export function gehirnBericht(state) {
  if (state.settings?.gehirn !== 'lernend') return ['  Ausgeschaltet.'];
  const out = [];
  for (const n of state.npcs) {
    const g = n.gehirn; if (!g) continue;
    const v = viertel(g).map((x) => x.toFixed(3)).join(' → ');
    out.push(`  ${n.name.padEnd(8)} ${String(einheiten(g.net)).padStart(2)} Einheiten, ${g.beg.length} Begriffe, Einfluss ${pc(geaendertAnteil(g))} der Entscheidungen, Fehler je Viertel (gegen den bloßen Mittelwert) ${v || '-'}, Einsichten ${g.st.eins}, Stufe ${g.stufe} (${Math.round(g.eigen)})`);
  }
  const st = state.gehirnStats ?? {};
  out.push(`  Einsichten im Dorf: ${st.einsichten || 0}, Stufenwechsel: ${st.stufen || 0}`);
  const vh = state.npcs.filter((n) => n.gehirn?.es && n.gehirn.vh);
  if (vh.length) out.push(`  Laufende Vorhaben: ${vh.flatMap((n) => n.gehirn.vh.l.map((v) => `${n.name} ${vorhabenText(state, v)}`)).join('; ') || 'keine'} (bisher ${vh.reduce((a, n) => a + n.gehirn.vh.ok, 0)} geschafft, ${vh.reduce((a, n) => a + n.gehirn.vh.aus, 0)} aufgegeben)`);
  for (const e of state.events.filter((x) => x.type === 'einsicht').slice(-3)) out.push(`  Tag ${dayNo(e.t)}: ${e.text} (Grund: ${e.actor} ${e.reason})`);
  for (const n of state.npcs.slice(0, 2)) for (const s of n.gehirn?.strom.slice(-2) ?? []) out.push(`  ${n.name} denkt: ${s.s}`);
  out.push('  Protokoll des Erwachens (Dorf):', ...dorfProtokoll(state).map((l) => `    ${l}`));
  const n0 = [...state.npcs].filter((n) => n.gehirn?.prot?.length).sort((a, b) => b.gehirn.prot.length - a.gehirn.prot.length)[0];
  if (n0) out.push(`  Protokoll von ${n0.name}:`, ...protokollZeilen(state, n0).slice(0, -1).map((l) => `    ${l}`));
  if (n0) out.push(`  ${n0.name}, zuletzt gelernt:`, ...zuletztGelernt(state, n0).map((l) => `    „${l}“`));
  out.push(`  ${HINWEIS}`);
  return out;
}
export { AKT };
