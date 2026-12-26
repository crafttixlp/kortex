// Das Gehirn spricht mit: Inhalte für den Sprachkern aus dem, was ein Bewohner gelernt hat und gerade denkt
// (eigene Regeln, Gedanken, Unsicherheit, Irrtümer, Fragen über das eigene Dasein, eigene Wörter). Liest nur das Gehirn;
// was gesagt wurde, merkt sich allein state.sprache (Wortlaut, keine Zahl der Simulation).
import { gross } from '../sprache/grammatik.js';
import { anteil, gewichtet, h32 } from '../sprache/zufall.js';
import { sicherheit } from './bewusst.js';
import { naechster } from './begriffe.js';
import { vorwaerts } from './netz.js';
import { merkmale } from './erleben.js';
import { praege, mitbringen, bestesWort, wortNp, kennt } from './woerter.js';

const DAY = 1440;
export const sprachLernAn = (state) => state.settings?.gehirn === 'lernend' && state.settings?.sprachLernen !== 'aus';
const ohneNamen = (t, sp, li) => !t.includes(sp.name) && !t.includes(li.name);
const gefragt = (state, sp) => ((state.sprache.lern ??= {}).gefragt ??= {})[sp.name] ??= [];
const fakt = (sp, sub, x) => ({ art: 'gehirn', sub, ...x, ref: { typ: 'gehirn', npc: sp.name, k: sub, id: x.id ?? null } });

// Kandidaten [{ thema, fakt, w }] für erzaehlStoff (inhalt.js)
const STOFF = new WeakMap(); // je Gehirn: Stoff dieses Augenblicks für dieses Gegenüber (Gruß und Inhalt fragen beide)
export function gehirnStoff(state, sp, li) {
  const g = sp.gehirn;
  if (!g || state.settings?.gehirn !== 'lernend') return [];
  const m = STOFF.get(g); if (m && m.t === state.t && m.li === li.name && m.n === g.n) return m.out;
  const out = stoff(state, sp, li, g); STOFF.set(g, { t: state.t, li: li.name, n: g.n, out });
  return out;
}
function stoff(state, sp, li, g) {
  const out = [];
  const add = (sub, f, w) => out.push({ thema: `gehirn:${sub}`, fakt: fakt(sp, sub, f), w });
  const rg = [...g.regeln].reverse().find((r) => ohneNamen(r.text, sp, li));
  if (rg) add('einsicht', { text: rg.text, von: rg.von, sicher: sicherheit(g, 'handeln') }, state.t - rg.t < 6 * DAY ? 0.9 : 0.25);
  const ged = g.strom.at(-1);
  if (ged && state.t - ged.t < 180 && ['zeit', 'abschweifen', 'verknuepfung', 'gefuehl'].includes(ged.a) && ohneNamen(ged.s, sp, li)) add('gedanke', { text: ged.s }, 0.35);
  if (g.n > 60 && sicherheit(g, 'handeln') < 0.4) add('unsicher', {}, 0.25);
  if (g.irrtum && state.t - g.irrtum.t < 2 * DAY && ohneNamen(g.irrtum.text, sp, li)) add('irrtum', { text: g.irrtum.text }, 0.4);
  if (g.stufe >= 4 && g.frage && !gefragt(state, sp).includes(li.name)) add('frage', { text: g.frage.text }, li.name === 'Du' ? 0.9 : 0.6);
  for (const k of NEU) { const f = k.f(g, state); if (f && state.t - f.t < 2 * DAY && ohneNamen(f.text, sp, { name: f.von === li.name ? '' : li.name })) add(k.sub, f, k.w); }
  if (sprachLernAn(state) && li.name !== 'Du') wortStoff(state, sp, li, g, add);
  return out;
}
// Eigene Wörter: prägen, erklären (Vertrauten) oder benutzen (wer es kennt; selten auch bei anderen, die dann nachfragen)
function wortStoff(state, sp, li, g, add) {
  const rg = g.regeln.find((r) => !r.von && r.c >= 0), c = rg && g.beg.find((b) => b.id === rg.c);
  if (c) praege(state, sp, c, rg);
  if (!sp.eltern?.length && (sp.id ?? 0) >= 6) mitbringen(state, sp); // Zugezogene (nach den sechs ersten) bringen Wörter von außerhalb mit
  const nah = (sp.rel?.[li.name]?.affection ?? 0), eng = nah >= 20 || (sp.eltern ?? []).includes(li.name) || (sp.kinder ?? []).includes(li.name);
  const l = g.lz && state.t - g.lz.t < 60 ? g.lz : null, jetzt = l ? (l.c == null ? null : { id: l.c }) : naechster(g, vorwaerts(g.net, merkmale(state, sp, g)).h); // passt das Wort gerade zur Lage?
  const sinne = new Set(Object.values(state.sprache.neuwoerter ?? {}).filter((w) => kennt(w, sp.name)).map((w) => w.sinn));
  for (const sinn of sinne) {
    const w = bestesWort(state, sp.name, sinn); if (!w || w.bedeutung.includes(li.name) || w.bedeutung.includes(sp.name)) continue;
    if (kennt(w, li.name)) add('wort-nutzen', { id: w.id, wort: w.wort, wert: w.wert, passt: jetzt && w.c === jetzt.id && w.erfinder === sp.name }, 0.7);
    else if (eng) add('wort-erklaeren', { id: w.id, wort: w.wort, adv: w.eigen[sp.name]?.[0] ?? w.adv, wer: w.wer }, 0.8);
    else if (nah >= 0) add('wort-nutzen', { id: w.id, wort: w.wort, wert: w.wert, fremd: true }, 0.12);
  }
}

// Gleich nach dem Gruß: manchmal ein Satz aus dem, was das Gehirn gerade beschäftigt (eigene Wörter, Gedanken, frische Einsichten)
export function gehirnGruss(state, sp, li, samen) {
  if (li.name === 'Du') return null;
  const st = gehirnStoff(state, sp, li).filter((k) => ['wort-nutzen', 'wort-erklaeren', 'gedanke', 'einsicht', 'frage'].includes(k.fakt.sub) && (k.fakt.sub !== 'einsicht' || k.w > 0.5));
  if (!st.length || anteil(samen, 'gh-gruss') > 0.45) return null;
  return gewichtet(samen, st.map((k) => [k, k.w * (k.fakt.sub.startsWith('wort') ? 2 : 1)]), 'gh-gr');
}
// Frisch Gelerntes: geprüfter Rat, Erinnerung, die mitentscheidet, Vorfreude, eigener Ablauf, bewährter Einfall, eigenes Ziel, Wesenswandel
const NEU = [
  { sub: 'urteil', w: 0.7, f: (g) => g.urteil && { t: g.urteil.t, text: g.urteil.text, ok: g.urteil.ok, von: g.urteil.von } },
  { sub: 'erinnert', w: 0.4, f: (g) => g.erinnert && { t: g.erinnert.t, text: g.erinnert.text, drift: g.erinnert.drift } },
  { sub: 'vorfreude', w: 0.45, f: (g) => g.erw && { t: g.erw.t, text: g.erw.text, d: g.erw.d } },
  { sub: 'ablauf', w: 0.35, f: (g) => { const o = Object.values(g.opt ?? {}).filter((x) => x.name && !x.von).sort((a, b) => b.t - a.t)[0]; return o && { t: o.t, text: o.name }; } },
  { sub: 'einfall', w: 0.5, f: (g) => { const i = g.ideen?.at(-1); return i && { t: i.t, text: i.text }; } },
  { sub: 'ziel', w: 0.4, f: (g) => g.wunsch && { t: g.wunsch.seit, text: g.wunsch.text } },
  { sub: 'wesen', w: 0.3, f: (g) => { const m = g.meil?.findLast((x) => x.k === 'wesen'); return m && { t: m.t, text: m.text }; } },
];
const satzEnde = (t) => (/[.!?…“]$/.test(t) ? t : `${t}.`);
// Sätze zu einem Gehirn-Inhalt (aus bau-extra.js)
export function gehirnSaetze(f, K) {
  const W = (slot, l) => K.w(slot, l), w = f.id ? K.state.sprache.neuwoerter?.[f.id] : null;
  switch (f.sub) {
    case 'einsicht': {
      if (f.von) return [`${f.von === K.li.name ? 'Das hast du mir beigebracht:' : `Das hat mir ${f.von} beigebracht:`} ${f.text}`];
      const intro = f.sicher < 0.45 ? W('gh-e0', ['Ich bin mir nicht ganz sicher, aber ich glaube:', 'Vielleicht täusche ich mich, aber:']) // Metakognition: unsicher oder fest
        : f.sicher >= 0.7 ? W('gh-e2', ['Da bin ich mir inzwischen sicher:', 'Das habe ich selbst herausgefunden:']) : W('gh-e1', ['Das habe ich selbst herausgefunden:', 'Ich habe etwas über mich gelernt:', 'Weißt du, was ich gemerkt habe?']);
      return [`${intro} ${f.text}`];
    }
    case 'gedanke': return [`${W('gh-g', ['Mir ging eben durch den Kopf:', 'Ich hab gerade gedacht:', 'Weißt du, was mir eben einfiel?'])} ${f.text}`];
    case 'unsicher': return [W('gh-u', ['Ich bin mir gerade bei vielem nicht sicher, was mir eigentlich guttut.', 'Ehrlich gesagt weiß ich im Moment oft nicht, was richtig für mich ist.', 'Ich merke, dass ich mich in letzter Zeit oft verschätze.'])];
    case 'irrtum': return [`${W('gh-i', ['Ich habe mich geirrt:', 'Da lag ich falsch:', 'Man lernt nie aus:'])} ${f.text}`];
    case 'frage': return [f.text, W('gh-f', ['Was meinst du?', 'Fragst du dich das auch manchmal?', 'Komisch, oder?'])];
    case 'urteil': {
      const wer = f.von === 'Du' || f.von === K.li.name ? 'Du hattest recht' : `${f.von} hatte recht`;
      return f.ok ? [`${wer}: „${f.text}.“`, W('gh-u1', ['Ich habe es selbst ausprobiert.', 'Ich habe es ein paar Mal versucht, es stimmt.'])]
        : [`${W('gh-u0', ['Bei mir stimmt das nicht:', 'Für mich passt das nicht:'])} „${f.text}.“`, W('gh-u2', ['Ich habe es ausprobiert.', 'Vielleicht ist es bei anderen anders.'])];
    }
    case 'erinnert': return [f.text, W('gh-r', f.drift ? ['Glaube ich jedenfalls, so genau weiß ich es nicht mehr.', 'So habe ich es jedenfalls in Erinnerung.'] : ['Das habe ich mir gemerkt.', 'Daran denke ich noch.'])];
    case 'vorfreude': return [f.text];
    case 'ablauf': return [`${W('gh-a', ['Ich habe meinen eigenen Ablauf gefunden:', 'So mache ich es inzwischen gern:', 'Bei mir hat sich etwas eingespielt:'])} ${satzEnde(f.text)}`];
    case 'einfall': return [`${W('gh-n', ['Ich hatte eine Idee und habe das ausprobiert:', 'Mir ist etwas eingefallen, und es hat geklappt:'])} ${satzEnde(f.text)}`];
    case 'ziel': return [`${W('gh-z', ['Ich habe mir etwas vorgenommen:', 'Mein eigener Vorsatz:'])} ${satzEnde(f.text)}`];
    case 'wesen': return [`${W('gh-w', ['Ich glaube, ich habe mich verändert.', 'Man ändert sich ja.'])} ${f.text.replace(/^Mit der Zeit/, 'Ich bin mit der Zeit')}`];
    case 'wort-erklaeren': {
      if (!w) return null;
      const lage = f.adv ? `Wenn ich ${f.adv} bin${f.wer ? ` und ${f.wer} dabei ist` : ''}` : `Wenn ${f.wer} dabei ist`;
      return [`${lage}, nenne ich das „${w.wort}“.`, W('gh-we', ['Mein eigenes Wort.', 'Das Wort habe ich mir ausgedacht.', 'So sage ich dazu.'])];
    }
    case 'wort-nutzen': {
      if (!w) return null;
      const L = f.wert >= 0 ? [`Ich freue mich schon auf ${wortNp(w, 'akk', 'def')}.`, `Nichts geht über ${wortNp(w, 'akk', 'ein')}.`, `Mit ${wortNp(w, 'dat', 'ein')} bin ich glücklich.`, `${gross(wortNp(w, 'nom', 'def'))} tut mir einfach gut.`]
        : [`Vor ${wortNp(w, 'dat', 'def')} graut mir ein bisschen.`, `Hoffentlich bleibt mir ${wortNp(w, 'nom', 'def')} heute erspart.`];
      return [f.passt ? `${W('gh-wp', ['Gerade ist wieder so ein Moment.', 'Jetzt ist es wieder so weit.'])} ${W('gh-wn', L)}` : W('gh-wn', L)];
    }
    default: return null;
  }
}
// „Was ich zuletzt gelernt habe“: die jüngsten Lerninhalte in eigenen Worten, über dieselben Satzbausteine wie im Gespräch
export function zuletztGelernt(state, n, max = 3) {
  const g = n.gehirn; if (!g) return [];
  const f = [...NEU.map((k) => { const x = k.f(g, state); return x && { sub: k.sub, ...x }; }).filter(Boolean)];
  const rg = g.regeln.at(-1); if (rg) f.push({ sub: 'einsicht', t: rg.t, text: rg.text, von: rg.von, sicher: sicherheit(g, 'handeln') });
  const K = { state, li: { name: 'Du' }, w: (slot, l) => l[h32(n.name, slot, state.t >> 10) % l.length] };
  return f.sort((a, b) => b.t - a.t).slice(0, max).map((x) => (gehirnSaetze(x, K) ?? []).join(' ')).filter(Boolean);
}
// Merkt, wem man eine Frage über das eigene Dasein schon gestellt hat (nur state.sprache)
export function gehirnGesagt(state, sp, li, f) { if (f?.art === 'gehirn' && f.sub === 'frage') gefragt(state, sp).push(li.name); }
