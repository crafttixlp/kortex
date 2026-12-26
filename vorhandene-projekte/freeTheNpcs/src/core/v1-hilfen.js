// Hilfen für dich beim Sprechen (14b): reine Abfragefunktionen, die nur lesen (keine Ansicht, keine Zufallszahl, keine Änderung des Zustands).
// 1. Satzvorschläge: drei passende Sätze zum Antippen, aus dem, was der Bewohner gerade ist (Beziehung zu dir, Hobby, Gefühl, Wetter).
// 2. Gesprächsprotokoll: deine Gespräche (aus state.talks) und die der Bewohner untereinander, die du mitgehört hast (state.v1.protokoll).
// 3. Merkzeichen: was sich der Bewohner aus deinen Sätzen gemerkt hat (Erinnerungen, Wissen, Lehren über dich).
// 4. Wirkungsanzeige: ein Satz, was sich durch das Gespräch geändert hat; abschaltbar (settings.wirkungsanzeige 'aus').
// Die Brücke macht daraus die additive Nachricht „hilfen“ (bruecke/hilfen-nachrichten.js).
import { peekRelation } from './relations.js';
import { dominantFeeling } from './inner.js';
import { activity } from './hobbies.js';
import { fmtTime } from './world.js';
import { zufall01, wirkungAn, decke } from './v1-basis.js';

export const HOERWEITE = 110, PROTOKOLL_MAX = 30;
const pick = (liste, ...salz) => liste[Math.floor(zufall01('v1-hilfe', ...salz) * liste.length)];
const IMD = { angeln: 'am Angeln', gaertnern: 'am Gärtnern', zeichnen: 'am Zeichnen', spazieren: 'am Spazieren', backen: 'am Backen', musizieren: 'am Musizieren', schach: 'am Schach', lesen: 'am Lesen' };
const IKO = { angeln: 'beim Angeln', gaertnern: 'beim Gärtnern', zeichnen: 'beim Zeichnen', spazieren: 'beim Spazieren', backen: 'beim Backen', musizieren: 'beim Musizieren', schach: 'beim Schach', lesen: 'beim Lesen' };
const WETTER = { sonnig: ['Schönes Wetter heute, oder?', 'Die Sonne tut gut, finde ich.'], bewoelkt: ['Ein ruhiger, grauer Tag heute.', 'Mal sehen, ob die Wolken sich verziehen.'], regen: ['Bei dem Regen bleibt man gern drinnen.', 'Hoffentlich hört der Regen bald auf.'], sturm: ['Was für ein Sturm heute.', 'Pass bei dem Wind gut auf dich auf.'], nebel: ['Der Nebel ist heute richtig dicht.', 'Im Nebel sieht alles anders aus.'] };
const ALLG = { gruss: ['Hallo!', 'Guten Tag!', 'Moin!'], plaudern: ['Und, was gibt es so Neues?', 'Ein ruhiger Tag, nicht wahr?', 'Wie läuft es so bei dir?'], kompliment: ['Mit dir redet es sich gut.', 'Schön, dass es dich gibt.', 'Du bist wirklich nett.'], frage: ['Wie geht es dir?', 'Was machst du so den ganzen Tag?', 'Wohnst du gern hier?'], entschuldigung: ['Tut mir leid wegen vorhin.', 'Entschuldige, das war nicht so gemeint.', 'Lass uns wieder gut sein.'] };

// Drei Sätze { absicht, text, grund } für den Bewohner n (nie Spott; verschiedene Absichten)
export function satzvorschlaege(state, n) {
  if (!n) return [];
  const r = peekRelation(n.rel, 'Du'), out = [], sn = n.name, tag = Math.floor(state.t / 120);
  const add = (absicht, text, grund) => { if (text && out.length < 3 && !out.some((o) => o.absicht === absicht)) out.push({ absicht, text, grund }); };
  if (r.affection < -5) add('entschuldigung', pick(ALLG.entschuldigung, sn, 'e', tag), `${sn} ist dir gegenüber verstimmt`);
  if (r.familiarity < 10) add('gruss', pick(ALLG.gruss, sn, 'g', tag), `ihr kennt euch noch kaum`);
  const d = dominantFeeling(n);
  if (d && ['trauer', 'einsamkeit', 'angst', 'aerger'].includes(d.feeling)) add('frage', pick(['Du wirkst bedrückt. Magst du darüber reden?', 'Ist alles in Ordnung bei dir?'], sn, 'f', tag), `${sn} scheint etwas zu beschäftigen`);
  const h = n.hobby && activity(n.hobby), skill = n.hobby ? n.hobbies?.[n.hobby]?.skill ?? 0 : 0;
  if (h && skill >= 50) add('kompliment', pick([`Du bist richtig gut ${IKO[n.hobby] ?? `im ${h.label}`}.`, `Was du ${IKO[n.hobby] ?? `im ${h.label}`} kannst, beeindruckt mich.`], sn, 'k', tag), `${sn} ist gut in ${h.label}`);
  if (h) add('frage', pick([`Was gefällt dir ${IMD[n.hobby] ?? `an ${h.label}`}?`, `Wie bist du zu ${h.label} gekommen?`], sn, 'f2', tag), `${sn}s Hobby ist ${h.label}`);
  add('plaudern', pick(WETTER[state.wetter?.art ?? 'bewoelkt'] ?? ALLG.plaudern, sn, 'p', tag), 'das Wetter heute');
  for (const a of ['plaudern', 'frage', 'kompliment', 'gruss']) add(a, pick(ALLG[a], sn, a, tag), 'allgemein');
  return out;
}

// Gesprächsprotokoll, jüngstes zuerst: deine Gespräche und mitgehörte; name begrenzt auf einen Bewohner
export function gespraechsprotokoll(state, { name = null, limit = 10 } = {}) {
  const alle = new Map();
  const zeile = (t) => ({ sprecher: t.speaker, text: t.text, ...(t.gedanke ? { gedanke: t.gedanke } : {}) });
  for (const rec of state.talks ?? []) if (rec.who?.includes('Du')) alle.set(`${rec.t}|${rec.who.join(',')}`, { t: rec.t, zeit: fmtTime(rec.t), art: 'du', mit: rec.who.filter((x) => x !== 'Du'), zusammenfassung: rec.summary, zeilen: (rec.turns ?? []).map(zeile) });
  for (const p of state.v1?.protokoll ?? []) alle.set(`${p.t}|${p.mit.join(',')}`, { ...p, zeit: fmtTime(p.t), art: 'mitgehoert' });
  return [...alle.values()].filter((p) => !name || p.mit.includes(name)).sort((a, b) => b.t - a.t).slice(0, Math.max(1, Math.min(30, limit)));
}
// Wird nach einem Gespräch zweier Bewohner aufgerufen: war der Spieler in Hörweite, wird es für das Protokoll festgehalten
export function protokollMerken(state, rec, a, b, dist) {
  const p = state.player; if (!p || dist(p, a) > HOERWEITE) return;
  const L = (state.v1.protokoll ??= []);
  L.push({ t: rec.t, mit: [a.name, b.name], zusammenfassung: rec.summary, zeilen: (rec.turns ?? []).map((t) => ({ sprecher: t.speaker, text: t.text, ...(t.gedanke ? { gedanke: t.gedanke } : {}) })) });
  decke(L, PROTOKOLL_MAX);
}

// Merkzeichen: was n sich aus deinen Sätzen gemerkt hat (jüngstes zuerst, höchstens 6)
export function merkzeichen(state, n) {
  if (!n?.mem) return [];
  const out = [];
  for (const ep of [...n.mem.episodes].reverse()) {
    if (out.length >= 4) break;
    if (ep.who?.includes('Du') && ['gespraech', 'gruss', 'rueckmeldung', 'geruecht'].includes(ep.kind) && ep.strength > 20) out.push({ zeichen: 'erinnerung', text: ep.text, t: ep.t, gefuehl: ep.feeling });
  }
  for (const k of [...n.mem.knowledge].reverse()) if (out.length < 6 && (k.source === 'Du' || k.about === 'Du') && k.certainty >= 40) out.push({ zeichen: 'wissen', text: `Weiß über dich: ${k.fact}`, t: k.t ?? 0 });
  for (const l of n.lessons ?? []) if (out.length < 6 && l.key === 'Du' && Math.abs(l.weight) >= 0.2) out.push({ zeichen: 'lehre', text: l.text, t: l.t ?? 0 });
  return out.slice(0, 6);
}

// Wirkungsanzeige: vorher messen, nach dem Gespräch in einem Satz sagen
export function wirkungVorher(n) { const r = peekRelation(n.rel, 'Du'); return { a: r.affection, t: r.trust, f: r.familiarity }; }
export function wirkungSatz(state, n, vorher) {
  if (!wirkungAn(state) || !vorher) return null;
  const r = peekRelation(n.rel, 'Du'), da = r.affection - vorher.a, dt = r.trust - vorher.t, df = r.familiarity - vorher.f;
  const teile = [];
  if (Math.abs(da) >= 3) teile.push([Math.abs(da), `mag dich ${Math.abs(da) >= 8 ? 'deutlich' : 'etwas'} ${da > 0 ? 'mehr' : 'weniger'}`]);
  if (Math.abs(dt) >= 1) teile.push([Math.abs(dt) * 3, `vertraut dir ${Math.abs(dt) >= 4 ? 'deutlich' : 'etwas'} ${dt > 0 ? 'mehr' : 'weniger'}`]);
  if (!teile.length && df >= 1) teile.push([1, 'kennt dich jetzt etwas besser']);
  if (!teile.length) return 'Es hat sich nichts Spürbares geändert.';
  teile.sort((a, b) => b[0] - a[0]);
  return `${n.name} ${teile.slice(0, 2).map((x) => x[1]).join(' und ')}.`;
}
