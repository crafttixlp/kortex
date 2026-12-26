// Vertiefung: Orte mit Geschichte (14d, Mehr Welt). Jeder Ort sammelt, was dort geschah: Wo sich zwei nach einem Streit ausgesprochen haben, wird aus dem Ort
// „die Bank, auf der sich Jonas und Selin versöhnt haben“. Gesammelt wird aus echten Gesprächen (Haken nach jedem Gespräch, v3-lauf.js), je Ort höchstens vier Einträge.
// Die Bewohner erzählen davon (v3-talk.js, Thema „ort“). Zufall: keiner.
import { emit } from './events.js';
import { v3Stat, nv, tagVon, decke, npcByName, STELL } from './v3-basis.js';

const O = STELL.orte;
// Gesprächsort (Absicht des Sprechers, siehe actions.js) -> Name und Bezeichnung des Ortes
export const ORTE = {
  social: { name: 'der Marktplatz', akk: 'den Marktplatz', wo: 'am Marktplatz' },
  relax: { name: 'die Bank im Park', akk: 'die Bank im Park', wo: 'im Park' },
  eat: { name: 'die Bäckerei', akk: 'die Bäckerei', wo: 'in der Bäckerei' },
  work: { name: 'das Büro', akk: 'das Büro', wo: 'im Büro' },
};
export const ORT_ART = {
  versoehnt: (a, b) => `wo sich ${a} und ${b} versöhnt haben`,
  gestritten: (a, b) => `wo sich ${a} und ${b} gestritten haben`,
  erinnert: (a, b) => `wo ${a} und ${b} gemeinsam an früher gedacht haben`,
  gefreut: (a, b) => `wo ${a} und ${b} sich ein schönes Wort gesagt haben`,
};
// Aus einem Gespräch: welche Geschichte (oder null)?
export function geschichteAus(rec) {
  const ts = (rec.turns ?? []).filter((t) => !t.antwort);
  const w = (i) => ts.find((t) => t.intent === i);
  if (w('spott') && rec.mood <= -15) return { art: 'gestritten', von: w('spott').speaker, mit: w('spott').listener };
  const en = w('entschuldigung'); if (en && rec.mood >= 5) return { art: 'versoehnt', von: en.speaker, mit: en.listener };
  const er = w('erinnerung'); if (er && rec.mood >= 15) return { art: 'erinnert', von: er.speaker, mit: er.listener };
  const ko = w('kompliment'); if (ko && rec.mood >= 25) return { art: 'gefreut', von: ko.speaker, mit: ko.listener };
  return null;
}
export function ortNotieren(state, rec) {
  const V = state.v3, ort = ORTE[rec.place]; if (!V || !ort) return;
  const g = geschichteAus(rec); if (!g || !npcByName(state, g.von) || !npcByName(state, g.mit)) return;
  const tag = tagVon(state), l = (V.orte[rec.place] ??= []);
  if (l.some((x) => x.art === g.art && ((x.a === g.von && x.b === g.mit) || (x.a === g.mit && x.b === g.von)) && tag - x.tag < O.sperre) || l.some((x) => x.tag === tag) || (['erinnert', 'gefreut'].includes(g.art) && l.some((x) => tag - x.tag < O.ruhig))) return;
  const id = emit(state, { type: 'ort-geschichte', actor: g.von, about: g.mit, cause: rec.event ?? null, reason: g.art === 'gestritten' ? `hat sich ${ort.wo} mit ${g.mit} gestritten, und der Ort bleibt damit verbunden` : g.art === 'versoehnt' ? `wollte sich mit ${g.mit} aussprechen, und seitdem erinnert ${ort.name} daran` : `hat ${ort.wo} mit ${g.mit} etwas Besonderes geteilt`, text: `${ort.name[0].toUpperCase()}${ort.name.slice(1)} hat jetzt eine Geschichte: ${ORT_ART[g.art](g.von, g.mit)}` });
  l.push({ art: g.art, a: g.von, b: g.mit, tag, ev: id }); decke(l, O.proOrt); v3Stat(state, `ort-${g.art}`);
}
export const ortGeschichten = (state, key = null) => Object.entries(state.v3?.orte ?? {}).filter(([k]) => !key || k === key).flatMap(([k, l]) => l.map((x) => ({ ort: k, name: ORTE[k]?.name ?? k, text: `${ORTE[k]?.name ?? k}, ${ORT_ART[x.art](x.a, x.b)}`, akk: ORTE[k]?.akk ?? k, art: x.art, a: x.a, b: x.b, tag: x.tag, ev: x.ev })));
export const describeOrte = (state, n) => { void nv; return ortGeschichten(state).filter((x) => x.a === n.name || x.b === n.name).slice(-2).map((x) => `Ort mit Geschichte: ${x.text}`); };
