// Der Spieler als Teil der Welt: dasselbe kleine Modell wie für Bewohner (was der Neue im Dorf meist sagt, ob Versprechen gehalten
// werden), Neugier im Maß des Vorhersagefehlers (wirkt auf die Aufmerksamkeit), und die Erinnerung an das, was der Spieler beigebracht hat.
const INTENTS = ['gruss', 'frage', 'kompliment', 'plaudern', 'spott', 'entschuldigung', 'geruecht', 'klagen', 'ueberzeugen', 'abschied'];
const DU = (g) => (g.du ??= { n: 0, i: {}, f: 30, gel: [] });
const ART = { gruss: 'grüßt', frage: 'fragt etwas', kompliment: 'sagt etwas Nettes', plaudern: 'plaudert', spott: 'stichelt', entschuldigung: 'entschuldigt sich', geruecht: 'erzählt Gerüchte', klagen: 'klagt', ueberzeugen: 'will überzeugen' };

// Der Spieler spricht mit diesem Bewohner: erst vorhersagen, dann nachlernen
export function spielerGehoert(state, n, intent) {
  const g = n.gehirn; if (!g) return;
  const D = DU(g), top = Object.entries(D.i).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
  const falsch = top !== intent ? 1 : 0;
  D.f = Math.round(D.f * 0.85 + falsch * 100 * 0.15); D.n++; D.t = state.t;
  if (INTENTS.includes(intent)) D.i[intent] = (D.i[intent] ?? 0) + 1;
}
// Neugier auf den Spieler: je schlechter vorhersagbar, desto auffälliger (0..0,4)
export const spielerNeugier = (g) => 0.4 * ((g.du?.f ?? 50) / 100);
// Nachts: Versprechen (geliehenes Geld) gehalten oder nicht?
export function spielerNacht(state, n, g) {
  const s = state.du?.schulden?.find((x) => x.from === n.name), D = g.du;
  if (!D && !s) return;
  const d = DU(g);
  if (d.offen && !s) { if (state.t <= d.offen + 1440) d.h = (d.h ?? 0) + 1; d.offen = null; }
  if (s) { d.offen = s.due; if (state.t > s.due && !d.spaet) { d.b = (d.b ?? 0) + 1; d.spaet = s.due; } }
  else d.spaet = null;
}
export function spielerZeilen(g) {
  const D = g.du; if (!D) return [];
  const top = Object.entries(D.i).sort((a, b) => b[1] - a[1])[0];
  const out = [`Bild vom Neuen im Dorf: ${D.n} Begegnungen, ${top ? `meist ${ART[top[0]] ?? top[0]}` : 'noch nichts Typisches'}; Vorhersage daneben ${D.f} %`];
  if (D.h || D.b) out.push(`Versprechen: ${D.h ?? 0} gehalten, ${D.b ?? 0} gebrochen`);
  if (D.gel?.length) out.push(`Vom Neuen im Dorf gehört: ${D.gel.slice(-2).map((x) => `„${x}“`).join(', ')}`);
  return out;
}
