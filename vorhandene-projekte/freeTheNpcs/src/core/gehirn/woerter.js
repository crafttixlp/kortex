// Eigene Wörter: Für einen selbst gefundenen Begriff ohne Wort im Lexikon prägt ein Bewohner ein neues Wort (aus Silben und
// Bruchstücken der Merkmale, per Hash, ohne Zufallsstrom). Andere lernen es nur, wenn die Bedeutung klar ist (Erklärung oder
// gemeinsame Lage); Wörter für dieselbe Sache konkurrieren (Benennungsspiel), ungenutzte werden vergessen.
// Nur Wortlaut: state.sprache.neuwoerter. Wird ein Wort Gemeingut (mehr als die Hälfte der Erwachsenen kennt und benutzt es), Eintrag neues-wort in state.sprache.gemeingut
// (nicht in state.events: Ereignisse tragen Nummern, und Sprechenlernen darf keine Zahl ändern).
import { artikel } from '../sprache/grammatik.js';
import { NOMEN } from '../sprache/lexikon.js';
import { h32 } from '../sprache/zufall.js';
import { teile } from './begriffe.js';

const DAY = 1440, VERGESSEN = 40 * DAY;
const FRAG = { morgens: 'Morgen', mittags: 'Mittag', nachmittags: 'Vesper', abends: 'Abend', nachts: 'Nacht', werktags: 'Werk', 'am Wochenende': 'Sonntag', allein: 'Still', 'unter Leuten': 'Schwatz', 'zu Hause': 'Heim', 'im Park': 'Park', 'am Marktplatz': 'Platz', 'in der Bäckerei': 'Back', 'im Büro': 'Akten' };
const SILBE = ['el', 'ri', 'mo', 'la', 'ku', 'be', 'ti', 'no', 'wa', 'su'];
// Endungen mit Grammatik: Geschlecht, Mehrzahl, Genitiv
const ENDUNG = [{ e: 'ling', g: 'm', pl: 'linge', gen: 'lings' }, { e: 'el', g: 'm', pl: 'el', gen: 'els' }, { e: 'ung', g: 'f', pl: 'ungen', gen: 'ung' }, { e: 'chen', g: 'n', pl: 'chen', gen: 'chens' }, { e: 'ei', g: 'f', pl: 'eien', gen: 'ei' }];
// Was Zugezogene von außerhalb mitbringen: [Bedeutung als Lage, Bruchstück]
const MITGEBRACHT = [['abends zu Hause', 'Ofen'], ['morgens unter Leuten', 'Tratsch'], ['am Wochenende im Park', 'Bummel'], ['abends am Marktplatz', 'Laternen']];

export const woerterVon = (state) => (state.sprache.neuwoerter ??= {});
export const kennt = (w, name) => w.kenner.includes(name);
// Sinn: woran man erkennt, dass zwei Wörter dieselbe Sache meinen (Zeit und Ort des Begriffs)
const sinnVon = (adv) => (adv ?? '').split(' ').filter((x) => ['morgens', 'mittags', 'nachmittags', 'abends', 'nachts', 'Park', 'Marktplatz', 'Hause', 'Bäckerei', 'Büro', 'allein', 'Leuten'].includes(x)).join('-') || 'lage';

// Form eines eigenen Wortes in Fall und Zahl (Dativ Mehrzahl mit -n, wenn nötig)
export function wortForm(w, kasus = 'nom', zahl = 'sg') {
  if (zahl === 'pl') return kasus === 'dat' && !/[ns]$/.test(w.mehr) ? `${w.mehr}n` : w.mehr;
  return kasus === 'gen' ? w.gen : w.wort;
}
export const wortNp = (w, kasus = 'nom', art = 'def', zahl = 'sg') => [artikel(art, w.g, kasus, zahl), wortForm(w, kasus, zahl)].filter(Boolean).join(' ');

function bilde(state, teil1, teil2, salz) {
  const W = woerterVon(state);
  for (let k = 0; k < 6; k++) {
    const h = h32(teil1, teil2 ?? '', salz, k), E = ENDUNG[h % ENDUNG.length];
    let stamm = `${teil1}${teil2 ? teil2.toLowerCase() : SILBE[(h >>> 4) % SILBE.length]}`;
    if (/(ling|el|ung|chen|ei)$/.test(stamm)) stamm += SILBE[(h >>> 8) % SILBE.length];
    if (/[aeiou]$/.test(stamm) && /^[aeiou]/.test(E.e)) stamm += 'r';
    const wort = stamm + E.e;
    if (NOMEN[wort] || Object.values(W).some((x) => x.wort === wort)) continue;
    return { wort, g: E.g, mehr: stamm + E.pl, gen: stamm + E.gen };
  }
  return null;
}
// Prägt ein Wort für den Begriff c eines Bewohners (oder gibt das schon geprägte zurück)
export function praege(state, n, c, rg) {
  const W = woerterVon(state), alt = Object.values(W).find((w) => w.erfinder === n.name && w.c === c.id);
  if (alt) return alt;
  const tl = teile(n.gehirn, c); if (!tl) return null;
  const fr = (tl.adv ?? '').split(' ').map((x, i, a) => FRAG[x] ?? FRAG[`${a[i - 1]} ${x}`] ?? FRAG[`${x} ${a[i + 1]}`]).filter(Boolean);
  const f1 = fr[0] ?? (tl.wer ? tl.wer.slice(0, 3) : 'Lage'), f2 = fr[1] ?? (tl.wer && fr[0] ? tl.wer.slice(0, 3) : null);
  const b = bilde(state, f1, f2, n.name); if (!b) return null;
  const id = `w${(state.sprache.wortNr = (state.sprache.wortNr ?? 0) + 1)}`;
  return (W[id] = { id, ...b, bedeutung: [tl.adv, tl.wer && `wenn ${tl.wer} dabei ist`].filter(Boolean).join(', '), adv: tl.adv, wer: tl.wer ?? null, sinn: sinnVon(tl.adv) + (tl.wer ? `-${tl.wer}` : ''),
    erfinder: n.name, c: c.id, t: state.t, kenner: [n.name], s: { [n.name]: 3 }, nutzer: {}, nutzung: 0, letzt: { [n.name]: state.t }, ev: rg?.ev ?? null, wert: Math.sign(c.v || rg?.s || 1), eigen: {} });
}
// Ein Zugezogener bringt ein Wort von außerhalb mit (einmal)
export function mitbringen(state, n) {
  const W = woerterVon(state); if (Object.values(W).some((w) => w.erfinder === n.name)) return null;
  const [adv, fr] = MITGEBRACHT[h32(n.name, 'mit') % MITGEBRACHT.length], b = bilde(state, fr, null, n.name); if (!b) return null;
  const id = `w${(state.sprache.wortNr = (state.sprache.wortNr ?? 0) + 1)}`;
  return (W[id] = { id, ...b, bedeutung: adv, adv, wer: null, sinn: sinnVon(adv), erfinder: n.name, c: null, t: state.t, kenner: [n.name], s: { [n.name]: 3 }, nutzer: {}, nutzung: 0, letzt: { [n.name]: state.t }, ev: null, wert: 1, eigen: {}, mitgebracht: true });
}
// Das Wort, das jemand für einen Sinn benutzt: das stärkste, das er kennt
export function bestesWort(state, name, sinn) {
  let best = null;
  for (const w of Object.values(woerterVon(state))) if (w.sinn === sinn && kennt(w, name) && (!best || (w.s[name] ?? 0) > (best.s[name] ?? 0))) best = w;
  return best;
}
export const bekannteWoerter = (state, name) => Object.values(woerterVon(state)).filter((w) => kennt(w, name));

function vergiss(w, name) { w.kenner = w.kenner.filter((x) => x !== name); delete w.s[name]; delete w.letzt[name]; delete w.eigen[name]; }
// Gehört: lernen (wenn die Bedeutung klar ist), im Benennungsspiel stärken oder schwächen; gibt zurück, ob der Hörer es versteht
export function hoere(state, sp, li, w, { erklaert = false, gemeinsam = false } = {}) {
  const versteht = kennt(w, li.name);
  if (!versteht && !erklaert && !gemeinsam) return false; // die Bedeutung bleibt unklar: nichts gelernt
  if (!versteht) {
    w.kenner.push(li.name); w.s[li.name] = 1;
    const eigen = li.gehirn?.beg?.find((c) => { const t = teile(li.gehirn, c); return t?.adv && t.adv !== w.adv && sinnVon(t.adv).split('-').some((p) => p !== 'lage' && w.sinn.includes(p)); });
    if (eigen) w.eigen[li.name] = [teile(li.gehirn, eigen).adv, eigen.id]; // Bedeutungswandel: der Hörer hängt es an eine eigene, ähnliche Lage
  } else w.s[li.name] = Math.min(9, (w.s[li.name] ?? 1) + 1);
  w.letzt[li.name] = state.t;
  for (const v of Object.values(woerterVon(state))) { // Konkurrenz: andere Wörter für dieselbe Sache verlieren beim Hörer
    if (v === w || v.sinn !== w.sinn || !kennt(v, li.name)) continue;
    v.s[li.name] = (v.s[li.name] ?? 1) - 0.6; if (v.s[li.name] <= 0) vergiss(v, li.name);
  }
  return true;
}
// Benutzt: zählt, stärkt das eigene Wort und prüft, ob es Gemeingut geworden ist
export function benutzt(state, sp, w) {
  w.nutzung++; w.nutzer[sp.name] = (w.nutzer[sp.name] ?? 0) + 1; w.letzt[sp.name] = state.t; w.s[sp.name] = Math.min(9, (w.s[sp.name] ?? 1) + 0.3);
  const erw = state.npcs.filter((n) => (n.age ?? 30) >= 18), dabei = erw.filter((n) => kennt(w, n.name) && w.nutzer[n.name]);
  if (!w.verbreitet && erw.length >= 3 && dabei.length * 2 > erw.length) {
    w.verbreitet = state.t;
    const G = (state.sprache.gemeingut ??= []); if (G.length >= 20) G.shift();
    G.push({ type: 'neues-wort', t: state.t, actor: w.erfinder, cause: w.ev ?? null, reason: `hat das Wort für „${w.bedeutung}“ geprägt, und jetzt benutzen es ${dabei.length} von ${erw.length} Erwachsenen`, text: `In Kleinfeld sagt man jetzt „${w.wort}“ (${w.bedeutung}), ein Wort von ${w.erfinder}` });
  }
}
export const wortChronik = (state) => state.sprache?.gemeingut ?? [];
// Dorfübersicht: alle eigenen Wörter mit Erfinder, Bedeutung und Verbreitung (Inspektor, Bericht)
export function dorfWoerter(state) {
  const erw = state.npcs.filter((n) => (n.age ?? 30) >= 18).length;
  return Object.values(state.sprache?.neuwoerter ?? {}).sort((a, b) => b.kenner.length - a.kenner.length)
    .map((w) => `„${w.wort}“ (${w.bedeutung}) von ${w.erfinder}${w.mitgebracht ? ' (mitgebracht)' : ''}: kennen ${w.kenner.length}, benutzt ${w.nutzung}-mal von ${Object.keys(w.nutzer).length}${w.verbreitet ? `, Gemeingut seit Tag ${Math.floor(w.verbreitet / DAY) + 1}` : ''}${erw ? ` (${erw} Erwachsene)` : ''}`);
}
// Pflege: wer ein Wort lange nicht gehört oder benutzt hat, vergisst es; Wörter ohne Kenner verschwinden
export function pflege(state) {
  const W = woerterVon(state), lebt = new Set(state.npcs.map((n) => n.name));
  for (const [id, w] of Object.entries(W)) {
    for (const k of [...w.kenner]) if (!lebt.has(k) || state.t - (w.letzt[k] ?? w.t) > VERGESSEN) vergiss(w, k);
    if (!w.kenner.length) delete W[id];
  }
}
