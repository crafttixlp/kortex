// Sprachkern ohne Sprachmodell: sprich() plant, was ein Bewohner sagt (aus seinem Wissen, Fühlen, Wollen und Wesen),
// knüpft an das Vorige an und formuliert es in seinem eigenen Ton. Der Sprachkern entscheidet nur über Worte:
// keine Zahl der Simulation ändert sich, und er zieht nie aus state.rng. Abwechslung entsteht aus einem Hash.
import { h32 } from './zufall.js';
import { UEBERGANG } from './worte.js';
import { kontext, zuletztOf, initSprache, reich, SPIELER, annehmen, satzKuerzlich } from './kontext.js';
import { plane, merke, gespraechEnde } from './fuehrung.js';
import { erzaehle, klage, frage, lob, stichel, reue } from './bau-kern.js';
import { extra, geruecht } from './bau-extra.js';
import { gruss, abschied } from './bau-rahmen.js';
import { reagiere } from './bau-antwort.js';
import { zusammen, sauber } from './stil.js';
import { satz, klein } from './grammatik.js';
import { aufloesen } from './belege.js';
import { personalisiere } from './person.js';
import { gehoert, bekanntAnteil, kinderBudget } from '../gehirn/sprechen.js';
import { gehirnSaetze } from '../gehirn/sprache.js';
import { M2_THEMEN, hatM } from './inhalt-m2.js';
import { m2Kern, sorgeAntwort, wetterGruss } from './bau-m2.js';
import { M3_THEMEN } from './inhalt-m3.js';
import { m3Kern } from './bau-m3.js';
const KALT2 = ['kuehl', 'gereizt'];

export { gespraechEnde } from './fuehrung.js';
export { belegText, aufloesen } from './belege.js';
export { sage, sauber } from './stil.js';
export { initSprache, reich } from './kontext.js';
const DAY = 1440, VERSUCHE = 6;

// Ein allgemeiner Satz, falls zu einem Inhalt nichts passt (Beleg: Uhrzeit bzw. Laune)
const ALLGEMEIN = {
  erzaehlen: ['Ein ruhiger Tag heute.', 'Heute ist nicht viel los.', 'So ein Tag wie aus dem Bilderbuch.', 'Ruhige Tage gehören auch dazu.'],
  fragen: ['Was gibt es Neues?', 'Wie läuft es bei dir?', 'Erzähl mal, was treibt dich um?'],
  klagen: ['Irgendwie ist heute alles mühsam.', 'Heute ist nicht mein Tag.'],
  loben: ['Mit dir redet es sich gut.', 'Schön, dass es dich gibt.'],
  sticheln: ['Ach, du schon wieder.', 'Was für ein Auftritt.'],
  entschuldigen: ['Tut mir leid wegen neulich.', 'Lass uns das vergessen.'],
};

// Baut die Teile einer Äußerung
function formuliere(msg, prev, K, ctx) {
  const t = { reaktion: [], kern: [], zusatz: [], akt: msg.akt, eingebettet: [] };
  const r = prev ? reagiere(prev, K) : null;
  if (r) { t.reaktion = r.s.filter(Boolean); t.bezugArt = r.art; t.gen = !!r.gen; if (r.ein) t.eingebettet.push(...r.ein); if (r.art === 'gegengruss' && t.reaktion.at(-1)?.endsWith('?')) t.frage = 'befinden'; }
  const f = msg.fakten.find((x) => x.art !== 'zeit') ?? null;
  let kern = null;
  // nur ein Zögern, sonst nichts (die Antwort kommt danach)
  if (r?.allein) { t.nurReaktion = true; t.kern = []; t.eingebettet = []; t.ohneMarotte = true; return t; }
  switch (msg.akt) {
    case 'gruessen':
      if (prev?.akt === 'gruessen') {
        t.ohneAnrede = true; t.ohneFueller = true; t.ohneMarotte = true; kern = [];
        // zurückgegrüßt: manchmal ein Wort zum Wetter oder zum Wiedersehen
        if (prev.frage !== 'befinden' && !KALT2.includes(K.L.ton) && K.ob(0.6, 'gg-z')) { const wg = !K.L.kater && !prev.fakten?.some((x) => x.art === 'wetter') && wetterGruss(K.state, K.sp); kern = [K.w('gg-z', [...(wg || []), 'Schön, dich zu sehen.', 'Gut, dass ich dich treffe.', 'Was für ein Zufall.', 'Dich wollte ich sowieso sprechen.'])]; if (wg) msg.fakten.push({ art: 'wetter', wetter: K.state.wetter.art, ref: { typ: 'wetter' } }); }
        break;
      }
      { const g = gruss(K, msg.fakten); kern = g.saetze; t.frage = g.frage; t.ohneAnrede = true; t.ohneFueller = true; t.ohneMarotte = true; }
      { const z = msg.fakten.find((x) => x.art === 'gehirn'), zs = z && gehirnSaetze(z, K); if (zs?.length) { kern = [...kern.filter((x) => !x.endsWith('?')), ...zs]; t.frage = null; } } // was das Gehirn beschäftigt, gleich nach dem Gruß
      break;
    case 'verabschieden': { const a = abschied(K, ctx.gespraech, msg.fakten); kern = a.saetze; t.ohneAnrede = true; t.ohneMarotte = true; if (t.reaktion.length > 1) t.reaktion.length = 1; break; }
    case 'aussage':
      if (!msg.kern) break;
      // Antwort auf eine Sorge: Leugnen, Einsicht, Zweifel oder Ausweichen
      if (msg.schweigen) { kern = [K.w(`aus-sw-${msg.schweigen}`, msg.schweigen === 'ziel' ? ['Darüber rede ich gerade nicht so gern.', 'Frag lieber nicht.', 'Das erzähle ich dir ein andermal.'] : ['Dazu sage ich lieber nichts.', 'Das behalte ich lieber für mich.', 'Darüber möchte ich nicht reden.'])]; t.ohneMarotte = true; t.ohneFueller = true; break; }
      if (msg.sorge) { kern = sorgeAntwort(msg.sorge, K); t.eingebettet.push(...kern); t.ohneMarotte = true; t.ohneFueller = msg.sorge.stufe !== 'luege'; break; }
      if (msg.luege) kern = [!/^(Ja|Nein|Doch|Ach)\b/.test(msg.kern) && K.ob(0.5, 'lg') ? `${K.w('lg-z', ['Ähm', 'Na ja', 'Also'])}, ${klein(msg.kern, [...K.namen, ...K.nomen])}` : msg.kern];
      else {
        kern = [`${K.w('eh-v', ['Ehrlich gesagt:', 'Ich geb es zu:', 'Na gut, ganz ehrlich:', 'Ich will dich nicht anlügen:'])} ${msg.kern}`];
        if (K.ob(0.6, 'eh-t')) kern.push(K.w('eh-t', ['Tut mir leid.', 'Das war nicht schön von mir.', 'Ich hätte es dir sagen sollen.']));
      }
      t.eingebettet.push(kern[0]); t.ohneMarotte = true; t.ohneFueller = true;
      break;
    case 'tratschen': kern = f?.art === 'geheimnis' ? extra(msg, K) : geruecht(msg, K, t); break;
    case 'erinnern': case 'ueberzeugen': case 'werben': case 'mahnen': case 'nachfragen': case 'anvertrauen': kern = extra(msg, K); break;
    default:
      if (M2_THEMEN.includes(msg.topicKind)) { kern = m2Kern(msg, K); if (kern) { t.ohneMarotte = true; if (['geschichte', 'verwechselt'].includes(f?.art)) { t.ohneAnrede = true; t.ohneFueller = true; } } }
      else if (M3_THEMEN.includes(msg.topicKind)) { kern = m3Kern(msg, K); if (kern) t.ohneMarotte = true; }
      else if (f && ['traum', 'kultur', 'zwiespalt', 'abend', 'gehirn'].includes(f.art)) kern = extra(msg, K);
      else if (f?.art === 'offen') kern = [satz(K.w('offen', { ziel: ['wie ist es eigentlich mit deinem Vorhaben ausgegangen', 'was ist aus deinem Vorhaben geworden'], gesund: ['bist du wieder ganz gesund', 'geht es dir wieder besser als neulich'], zwiespalt: ['wie ist das mit deiner Entscheidung ausgegangen', 'bist du mit deiner Entscheidung noch zufrieden'] }[f.fakt.art] ?? ['wie ist das eigentlich ausgegangen']), '?')];
      else if (f?.art === 'witz') kern = [satz(K.w('witz-z', ['ich muss immer noch über den Witz von neulich lachen', 'der Witz von neulich geht mir nicht aus dem Kopf']))];
      else if (f) kern = { erzaehlen: erzaehle, klagen: klage, fragen: frage, loben: lob, sticheln: stichel, entschuldigen: reue }[msg.akt]?.(f, K) ?? null;
  }
  if (msg.kern) t.eingebettet.push(msg.kern);
  for (const x of msg.fakten) if (x.text) t.eingebettet.push(x.text);
  // gehörtes Wissen („Mara hatte Zeit …“) steht wörtlich da, auch wenn Subjekt und Verb getauscht werden
  for (const x of msg.fakten) if (typeof x.fact === 'string') t.eingebettet.push(x.fact, x.fact.split(' ').slice(2).join(' '));
  // Sprecher und Zuhörer in übernommenem Inhalt werden zu ich und du; geht das nicht, ein Ersatz
  if (kern && !['gruessen', 'verabschieden'].includes(msg.akt)) kern = selbstBezug(kern, msg, K, t);
  if (kern == null || (!kern.length && msg.akt !== 'gruessen')) {
    kern = [K.w(`allg-${msg.akt}`, ALLGEMEIN[msg.akt] ?? ALLGEMEIN.erzaehlen)];
    msg.fakten = [{ art: msg.akt === 'klagen' ? 'stimmung' : 'zeit', ref: msg.akt === 'klagen' ? { typ: 'stimmung', npc: K.sp.name } : { typ: 'zeit' } }];
  }
  // was das Gegenüber gerade gesagt hat, wird nicht wiederholt; bleibt nichts, genügt die Reaktion
  const norm = (x) => x.toLowerCase().replace(/[^a-zäöüß ]/g, '').trim();
  if (r && t.reaktion.length && prev?.text && msg.akt !== 'verabschieden') {
    const pt = norm(prev.text), rest = kern.filter((k) => !(norm(k).length > 15 && pt.includes(norm(k))));
    if (!rest.length && kern.length) { t.nurReaktion = true; t.kern = []; t.ohneMarotte = true; t.fakten = []; return t; }
    kern = rest;
  }
  // Eigenheiten: wer immer dieselben Geschichten erzählt, merkt es manchmal selbst; wer über eigene Witze lacht, lacht gleich mit
  if (f?.art === 'episode' && msg.akt === 'erzaehlen' && hatM(K.sp, 'erzaehler') && K.ob(0.3, 'm2-erz')) kern.push(K.w('m2-erz', ['Hab ich dir das schon erzählt?', 'Das erzähle ich dir bestimmt nicht zum ersten Mal, oder?']));
  if (f?.art === 'kultur' && f.kultur === 'witz' && !t.ersatz && hatM(K.sp, 'selbstlacher')) kern.push(K.w('m2-sl', ['Hihi, der ist gut, oder?', 'Haha! Ich kann nicht mehr.', 'Hihi!']));
  if (msg.topicKind === 'gefuehl' && msg.akt === 'klagen' && K.ob(0.35, 'anv')) kern.unshift(K.w('anv', ['Darf ich dir was sagen?', 'Ich muss das mal loswerden.', 'Ganz ehrlich?', 'Kann ich offen reden?']));
  // Übergang zum eigenen Thema, wenn es nicht an das Vorige anschließt
  if (r && kern.length && !t.zitatRahmen && !['gruessen', 'verabschieden'].includes(msg.akt) && !['antwort', 'gegengruss'].includes(r.art)) {
    if (prev?.thema && prev.thema === msg.thema) t.uebergang = r.art === 'ueberbieten' && K.ob(0.5, 'ue-w') ? K.w('ue-weiter', UEBERGANG.weiter) : null;
    else if (K.ob(K.L.verlegen || K.P.redselig < 0.3 ? 0.35 : 0.25, 'ue-h')) t.uebergang = `${K.w('ue-holp', UEBERGANG.holprig)}:`;
    else if (K.ob(0.4, 'ue-n')) t.uebergang = K.w('ue-neu', UEBERGANG.neu);
  }
  // sagt der Kern dasselbe wie die Begründung in der Reaktion, bleibt von der Reaktion nur der erste Satz
  if (t.reaktion.length && kern.some((k) => { const n = norm(k); return t.reaktion.some((r) => r.split(/(?<=[.!?])\s/).slice(1).some((x) => norm(x).length > 10 && n.includes(norm(x)))); })) t.reaktion = [t.reaktion[0].split(/(?<=[.!?])\s/)[0]];
  t.kern = kern; t.fakten = msg.fakten;
  t.kernSatz = kern.find((s) => /^Ich /.test(s)) ?? null;
  if (!t.frage && [...kern].reverse().find(Boolean)?.endsWith('?')) t.frage = msg.akt === 'fragen' ? msg.thema : 'meinung';
  return t;
}

// Anrede („…, Mara!“ am Satzende oder „Mara, …“ am Anfang) bleibt, sonst wird der Name umgeschrieben
const anredeMaske = (s, name) => s.replace(new RegExp(`, ${name}([.!?])$`), ', \u0001$1').replace(new RegExp(`^${name}, `), '\u0001, ');
function selbstBezug(kern, msg, K, t) {
  const sp = { name: K.sp.name }, li = { name: K.li.name }, out = [];
  // Dorfkultur mit dem eigenen Namen oder dem des Zuhörers: wörtlich in Anführungszeichen, mit passendem Rahmen
  const fk = msg.fakten.find((x) => x.art === 'kultur');
  if (fk?.text) {
    const wort = (n) => new RegExp(`(^|[^A-Za-zÄÖÜäöüß])${n}s?([^A-Za-zÄÖÜäöüß]|$)`).test(fk.text), ich = wort(K.sp.name), du = !K.du && wort(K.li.name);
    if (ich || du) {
      const q = `„${fk.text.replace(/„/g, '‚').replace(/“/g, '‘')}“`, was = { witz: 'einen Witz', lied: 'ein Lied', brauch: 'einen Brauch', spruch: 'einen Spruch' }[fk.kultur] ?? 'einen Spruch';
      t.eingebettet.push(q, fk.text); t.zitatRahmen = true; t.ohneFueller = true; t.ohneAnrede = true;
      return [K.w(`pe-q-${fk.kultur}-${ich}`, ich ? [`Über mich gibt es jetzt ${was}: ${q}`, `Stell dir vor, im Dorf heißt es jetzt: ${q}`, `Du wirst lachen, da komme ich drin vor: ${q}`] : [`Über dich gibt es jetzt ${was}: ${q}`, `Kennst du das schon? ${q} Da geht es um dich.`, `Im Dorf heißt es jetzt: ${q} Na, was sagst du?`])];
    }
  }
  for (const s0 of kern) {
    if (!s0) continue;
    const m = K.an ? anredeMaske(s0, K.an) : s0;
    let s = personalisiere(m, sp, li);
    if (s != null) { s = s.split('\u0001').join(K.an ?? ''); if (s !== s0) t.eingebettet.push(...t.eingebettet.map((e) => personalisiere(e, sp, li)).filter(Boolean), s); out.push(s); continue; }
    const f = msg.fakten.find((x) => x.art !== 'zeit') ?? {}, ich = s0.includes(K.sp.name);
    // Ersatz: über mich gibt es einen Witz, ich habe von dir geträumt …
    const ersatz = f.art === 'kultur' ? K.w(`pe-${f.kultur}-${ich}`, ich ? [`Über mich gibt es jetzt ${f.kultur === 'witz' ? 'einen Witz' : f.kultur === 'lied' ? 'ein Lied' : f.kultur === 'brauch' ? 'einen Brauch' : 'einen Spruch'} im Dorf. Den erzähl ich lieber nicht selbst.`, `Stell dir vor, im Dorf gibt es ${f.kultur === 'witz' ? 'einen Witz' : f.kultur === 'lied' ? 'ein Lied' : 'einen Spruch'} über mich.`] : [`Über dich gibt es ${f.kultur === 'witz' ? 'einen Witz' : f.kultur === 'lied' ? 'ein Lied' : 'einen Spruch'} im Dorf. Kennst du den schon?`, `Weißt du, dass im Dorf ${f.kultur === 'witz' ? 'ein Witz' : f.kultur === 'lied' ? 'ein Lied' : 'ein Spruch'} über dich die Runde macht?`])
      : f.art === 'traum' ? K.w(`pe-tr-${ich}`, ich ? ['Ich hatte einen Traum über mich selbst. Ganz schön seltsam.', 'Ich habe von mir selbst geträumt, stell dir vor.'] : ['Ich habe von dir geträumt. Frag lieber nicht, was.', 'Stell dir vor, du kamst in meinem Traum vor.'])
        : null;
    if (ersatz) { out.length = 0; out.push(ersatz); t.ersatz = true; return out; }
    // ein Satz ohne übernommenen Inhalt darf fehlen; fehlt Inhalt, passt der Rest nicht mehr (dann ein allgemeiner Satz)
    if (!t.eingebettet.some((e) => e && e.length > 8 && (e.includes(s0) || s0.includes(e.slice(0, 12)) || e.includes(s0.slice(0, 20))))) continue;
    return [];
  }
  return out;
}

// Hauptzugang: Was sagt sp zu li? ctx: { topic, turn, gespraech, where, alt }. Gibt { text, inhalt } oder null (dann gilt der alte Baustein).
export function sprich(state, sp, li0, intent, ctx = {}) {
  if (!reich(state) || !sp?.name) return null;
  initSprache(state);
  const li = li0?.name ? li0 : SPIELER, z = zuletztOf(state, sp.name), st = state.spracheStats;
  const g = ctx.gespraech, prev0 = g?.turns?.at(-1), prev = prev0 && prev0.adressat === sp.name ? prev0 : null;
  let msg;
  // gegrüßt wird nur in der ersten eigenen Zeile eines Gesprächs
  if (intent === 'gruss' && g?.turns?.some((m) => m.sprecher === sp.name)) intent = 'plaudern';
  try { msg = plane(state, sp, li, intent, ctx.topic, ctx, h32(sp.name, li.name, state.t, z.n)); } catch { msg = null; }
  let text = null, teile = null, K = null;
  // Längenbudget: kurze Zeilen bleiben unter 110 Zeichen; lange, wörtlich übernommene Inhalte bekommen etwas Luft
  const altLen = ctx.alt?.length ?? 0, budget = kinderBudget(state, sp, altLen <= 110 ? 110 : Math.min(220, altLen + 30)); // Kinder reden kürzer
  for (let salz = 0; msg && salz < VERSUCHE; salz++) {
    K = kontext(state, sp, li, ctx, salz);
    try { teile = formuliere({ ...msg, fakten: [...msg.fakten] }, prev, K, ctx); } catch { teile = null; }
    if (!teile) break;
    // lange wörtliche Inhalte (Fassung, Witz, Abendgedanke) bekommen Platz bis 220 Zeichen
    const b = Math.max(budget, Math.min(220, Math.max(0, ...teile.eingebettet.map((e) => e.length)) + 50));
    const x = zusammen(teile, K, b);
    if (!sauber(x, teile.eingebettet) || x.length > b) continue;
    if (salz < VERSUCHE - 2 && bekanntAnteil(state, sp, x) < 0.6) continue; // Kinder sagen lieber, was sie schon gehört haben
    if (salz < VERSUCHE - 2 && satzKuerzlich(state, sp.name, x)) continue; // einzelne Sätze wiederholen sich nicht binnen zwei Tagen (nur Wortlaut, Hash)
    const doppelt = z.texte.some((e) => e.h === h32(x) && state.t - e.t <= 3 * DAY);
    if (doppelt && salz < VERSUCHE - 1) continue;
    text = x; if (doppelt) st.wiederholt++;
    if (teile.fakten) msg.fakten = teile.fakten;
    break;
  }
  st.zeilen++;
  if (!text) { st.fallback++; return null; }
  annehmen(state, sp, K, text); // benutzte Fassungen und Text merken
  if (teile.nurReaktion) { msg.fakten = []; msg.thema = prev?.thema ?? msg.thema; }
  msg.fakten = msg.fakten.filter((f) => f.ref);
  if (msg.fakten.some((f) => !aufloesen(state, f.ref))) st.ohneBeleg++;
  // fiel die Reaktion dem Längenbudget zum Opfer, gibt es keinen Bezug
  if (teile.ohneReaktion) { teile.bezugArt = null; teile.reaktion = []; teile.gen = false; }
  if (prev) { st.antworten++; if (teile.bezugArt) { st.bezug++; msg.bezug = { nr: prev.nr ?? null, turn: (ctx.turn ?? 1) - 1, art: teile.bezugArt, gen: teile.gen || undefined, r: teile.reaktion?.join(' ') || undefined }; } }
  // benutzte Reaktionen merken: keine zweimal im selben Gespräch, allgemeine nur einmal
  if (teile.reaktion?.length) { st.reaktionen = (st.reaktionen ?? 0) + 1; if (teile.gen) st.generisch = (st.generisch ?? 0) + 1; }
  if (g) { (g.reakt ??= []).push(...(teile.reaktion ?? [])); if (teile.gen) g.generisch = (g.generisch ?? 0) + 1; }
  // Kultur, die der Zuhörer schon kannte, und Wertung von Rahmen und Inhalt
  for (const f of msg.fakten) if (f.art === 'kultur' && f.id != null) { const k = ((state.sprache.kennt ??= {})[li.name] ??= []); f.bekannt = k.includes(f.id); if (!f.bekannt) { k.push(f.id); if (k.length > 40) k.shift(); } }
  if (teile.val) msg.val = teile.val;
  msg.frage = teile.nurReaktion ? null : teile.frage ?? null; msg.text = text;
  gehoert(state, sp, li, msg, text, K); // Sprechen lernen: Hörer und Sprecher lernen aus der Zeile (gehirn/sprechen.js)
  merke(state, msg, text, teile.kernSatz);
  if (g) { g.turns.push(msg); if (msg.thema) g.themen.push(msg.thema); if (msg.frage === 'befinden') g.themen.push('befinden'); }
  return { text, inhalt: msg };
}

// Ein neues Gespräch zwischen a und b (für converse in talk.js)
export const neuesGespraech = (a, b) => ({ wer: [a.name, b.name], turns: [], themen: [] });
export const beendeGespraech = (state, g) => { if (reich(state) && state.sprache) gespraechEnde(state, g); };

// Kurzform für das Gesprächsprotokoll und den Inspektor: Sprechakt, Thema, Belege, Bezug
export const kurz = (m) => JSON.parse(JSON.stringify({ akt: m.akt, thema: m.thema ?? null, belege: (m.fakten ?? []).map((f) => f.ref).filter(Boolean), bezug: m.bezug ?? null, frage: m.frage ?? null, val: m.val ?? null }));
export { antwortSpieler } from './spieler.js';
export { spracheVergiss } from './fuehrung.js';
// Text für einen Redebeitrag: neuer Sprachkern oder der alte Baustein (Rückfall wird gezählt)
export function rede(state, sp, li, intent, topic, alt, ctx = {}) {
  const r = sprich(state, sp, li, intent, { ...ctx, topic, alt });
  if (ctx.ziel && r) ctx.ziel.inhalt = kurz(r.inhalt);
  return r?.text ?? kuerze(alt);
}
// Der alte Baustein als Rückfall: zu lange Zeilen (über 220 Zeichen) verlieren Klammerzusätze, dann hintere Sätze
function kuerze(t) {
  if (typeof t !== 'string' || t.length <= 220) return t;
  let x = t.replace(/ \([^()]*\)/g, '');
  while (x.length > 220) { const s = x.split(/(?<=[.!?])\s+/); if (s.length < 2) break; s.splice(s.length > 2 ? -2 : -1, 1); x = s.join(' '); }
  return x.length <= 220 ? x : `${x.slice(0, 216).replace(/\s+\S*$/, '')} …`;
}
