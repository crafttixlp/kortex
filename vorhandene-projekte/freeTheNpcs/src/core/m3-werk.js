// Menschlicher, Teil 3b, Eigene Werke: Bewohner schaffen aus eigenem Antrieb kleine Werke aus echtem Erleben: ein Lied, einen Tagebucheintrag
// oder einen Brief an eine bestimmte Person. Der Text wird aus echten Erinnerungen und Gefühlen gebaut (nichts Erfundenes), ist höchstens
// 200 Zeichen lang, und jeder Bewohner behält höchstens drei. Briefe werden zugestellt und wirken (Freude, Versöhnung bei Groll, Trost in der
// Krise). Lieder werden beim Fest oder im Gespräch vorgetragen und im Dorf bekannt. Das Tagebuch ist privat (nur im Inspektor).
// Zufall nur über mx3 (ob und was jemand schafft, ob jemand singt). Der Text selbst entsteht ohne Zufall.
import { emit, findEvent } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir, FEELINGS } from './inner.js';
import { feel } from './influence.js';
import { activity } from './hobbies.js';
import { erwachsen } from './leben.js';
import { npcNamed } from './util.js';
import { dayNo } from './world.js';
import { DAY, DU, stat, sub, tageSeit } from './m3-basis.js';
import { beistehen } from './m3-krise.js';
import { entschuldigt } from './m3-groll.js';

export const MAX_WERKE = 3, MAX_TEXT = 200, PAUSE = 3 * DAY;
const NOM = { freude: 'Freude', trauer: 'Trauer', aerger: 'Ärger', angst: 'Angst', stolz: 'Stolz', einsamkeit: 'Einsamkeit', dankbarkeit: 'Dankbarkeit', eifersucht: 'Eifersucht' };
const ICH = { freude: 'froh', trauer: 'traurig', aerger: 'verärgert', angst: 'ängstlich', stolz: 'stolz', einsamkeit: 'einsam', dankbarkeit: 'dankbar', eifersucht: 'eifersüchtig' };
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm', ' Er ', ' Sie ', ' Ihr', ' Ihm'];
const UNGEEIGNET = ['gespraech', 'gruss', 'tagesnotiz', 'traum', 'kultur', 'wiedersehen', 'vermissen', 'kreis', 'aussen', 'einbezogen', 'werk', 'angesprochen', 'rausch'];
const KREATIV = ['musizieren', 'zeichnen', 'lesen'];
const kuerz = (t, max = MAX_TEXT) => (t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')} …`);

// Das gewichtigste eigene Erlebnis der letzten Tage (echt, ohne Pronomen für andere, kurz), optional mit einer bestimmten Person
export function erlebnis(state, n, tage = 2, mit = null) {
  let best = null, bw = 0;
  for (const e of n.mem.episodes) {
    if (state.t - e.t > tage * DAY || e.source !== 'selbst' || UNGEEIGNET.includes(e.kind) || e.text.length > 115 || GENDERED.some((g) => ` ${e.text} `.includes(g)) || !/^(Ich|Mein|Meine) /.test(e.text)) continue;
    if (mit && !e.who.includes(mit)) continue;
    if (e.importance < 4 && Math.abs(e.feeling) < 20) continue;
    const w = e.importance * 10 + Math.abs(e.feeling) + e.strength / 20;
    if (w > bw) { bw = w; best = e; }
  }
  return best;
}
// Der Text eines Werks: Lieder entstehen aus (Gefühl, Anlass, Hobby) und werden nicht als Text gespeichert; Tagebuch und noch nicht zugestellte Briefe tragen ihn
export const werkText = (w) => (w.a === 'lied' ? liedText(w.f ?? null, w.y ?? null, w.h ?? null) : w.text ?? null);
const gefuehl = (n) => FEELINGS.map((f) => [f, n.feelings?.[f] ?? 0]).sort((a, b) => b[1] - a[1])[0];

// ---------- Texte ----------
export function liedText(f, x, h) {
  const von = x ? ` wegen ${x}` : '';
  const Z = {
    freude: `Mir ist so leicht ums Herz${x ? `, und schuld daran ist ${x}` : ''}. Der Tag gehört mir, und ich singe.`,
    trauer: `Schwer ist mein Herz${von}, der Abend ist lang. Ich singe leise, damit es leichter wird.`,
    einsamkeit: `Ich singe in die Stille hinein${x ? `, und ${x} fehlt mir` : ''}. Vielleicht hört mich jemand.`,
    aerger: `Mein Ärger ist laut${x ? `, und ${x} hat den Anlass gegeben` : ''}. Das Lied macht den Ärger klein.`,
    angst: `Die Nacht ist groß${x ? ` und ${x} macht mir Angst` : ''}. Doch ich singe weiter, bis es hell wird.`,
    stolz: `Ich habe es geschafft, und ich singe davon.${h ? ` ${h} ist mein Ding.` : ''} Das nimmt mir keiner.`,
    dankbarkeit: `Danke${x ? `, ${x}` : ''}, das vergesse ich nicht. Ich singe es, damit es bleibt.`,
    eifersucht: `Mein Herz ist eng${x ? `, wenn ${x} mit anderen lacht` : ''}. Ich singe dagegen an.`,
  };
  return f ? Z[f] : `${h} macht meine Tage hell. Davon will ich singen.`;
}
const KRISE_SATZ = { tod: (k) => `${k.who ? `Der Verlust von ${k.who}` : 'Der Verlust'} geht mir selbst nahe.`, trennung: () => 'Die Trennung tut mir für dich leid.', jobverlust: () => 'Ich weiß, wie sehr dich die Sorge um die Arbeit quält.', krankheit: () => 'Ich hoffe, du erholst dich bald von der Krankheit.' };
const briefText = (n, o, art, d) => kuerz({
  trost: () => `Hallo ${o.name}, ich weiß, wie schwer die Zeit für dich ist. ${KRISE_SATZ[d.k.art]?.(d.k) ?? ''} Ich denke an dich. ${n.name}`,
  versoehnung: () => `Hallo ${o.name}, ich denke oft an ${d.g.grund}. Es tut mir leid. Lass uns das wieder in Ordnung bringen. ${n.name}`,
  vermisst: () => `Hallo ${o.name}, ich habe dich seit ${d.tage} Tagen nicht gesehen und vermisse dich. Komm doch bald vorbei. ${n.name}`,
  freude: () => `Hallo ${o.name}, ich denke gern an diese Zeit: ${d.e.text} Bis bald, ${n.name}`,
}[art]().replace(/\s+/g, ' '));

// ---------- Schaffen ----------
function ablegen(n, w) {
  const L = (n.m3.werke ??= []); L.push(w);
  while (L.length > MAX_WERKE) { const i = L.findIndex((x) => x.a !== 'lied'); L.splice(i >= 0 ? i : 0, 1); }
}
function briefAnlaesse(state, n) {
  const out = [];
  for (const o of state.npcs) {
    if (o === n || !o.m3 || !erwachsen(o) || (n.m3.werke ?? []).some((w) => w.a === 'brief' && w.an === o.name && tageSeit(state, w.t) < 12)) continue;
    const a = peekRelation(n.rel, o.name).affection, k = o.m3.krise, g = o.m3.groll?.[n.name], v = n.m3.vermisst?.[o.name];
    if (k && k.phase !== 'rueckkehr' && a >= 20) out.push({ o, art: 'trost', w: 3, d: { k }, cause: k.event, reason: `weiß, dass ${o.name} eine schwere Zeit hat, und will mit einem Brief Trost spenden` });
    if (g && g.wert >= 10 && a >= -5 && (n.forgive ?? 1) >= 1) out.push({ o, art: 'versoehnung', w: 2.5, d: { g }, cause: g.event, reason: `hat ${o.name} gekränkt (${g.grund}) und will sich in einem Brief entschuldigen` });
    if (v && a >= 25) out.push({ o, art: 'vermisst', w: 2.5, d: { tage: v.tage }, cause: v.event, reason: `vermisst ${o.name} und schreibt einen Brief` });
    const e = a >= 35 ? erlebnis(state, n, 10, o.name) : null;
    if (e && e.feeling >= 20) out.push({ o, art: 'freude', w: 1, d: { e }, cause: e.event ?? null, reason: `denkt gern an die gemeinsame Zeit mit ${o.name} und will das in einem Brief sagen` });
  }
  return out;
}
function waehlen(state, liste) {
  let x = rnd(state, 0, liste.reduce((s, e) => s + e.w, 0));
  for (const e of liste) { x -= e.w; if (x <= 0) return e; }
  return liste.at(-1);
}
export function schaffe(state, n, wunsch = null) {
  const m = n.m3, [f, fw] = gefuehl(n), h = n.hobby && activity(n.hobby)?.label, kreativ = KREATIV.includes(n.hobby) ? 1 : 0;
  const cand = wunsch ? [wunsch] : [];
  if (!wunsch) {
    cand.push(...briefAnlaesse(state, n).map((b) => ({ ...b, a: 'brief' })));
    if (fw >= 20 || (kreativ && fw >= 8)) cand.push({ a: 'lied', w: 1.2 + kreativ, f: fw >= 8 ? f : null });
    const e = erlebnis(state, n, 2); if (e) cand.push({ a: 'tagebuch', w: 1, e });
  }
  if (!cand.length) return null;
  const c = wunsch ?? waehlen(state, cand), d = { a: c.a, t: state.t }; // die Zeit dient zugleich als Kennung (eine Arbeit je drei Tage)
  let id = null, text = null;
  if (c.a === 'brief') { d.an = c.o.name; d.text = briefText(n, c.o, c.art, c.d); d.art = c.art; d.cause = c.cause; }
  else if (c.a === 'lied') {
    const about = c.f && n.feelCause?.[c.f]?.about, x = about && about !== DU && npcNamed(state, about) ? about : null;
    d.f = c.f ?? null; if (x) d.y = x; if (kreativ && h) d.h = h; text = kuerz(liedText(d.f, d.y ?? null, d.h ?? null));
    id = emit(state, { type: 'werk', actor: n.name, reason: c.f ? `${NOM[c.f]} muss raus und wird zu einem Lied` : `ist ganz bei ${h} und macht daraus ein Lied`, text: `${n.name} schreibt ein Lied` });
  } else {
    const ich = f && fw >= 8 ? ` Ich bin ${ICH[f]}.` : '';
    d.text = kuerz(`Tag ${dayNo(state.t)}: ${c.e.text}${ich}`, 90); // knapp gespeichert (Spielstand)
    id = emit(state, { type: 'werk', actor: n.name, reason: 'will den Tag festhalten und schreibt Tagebuch', text: `${n.name} schreibt Tagebuch` });
  }
  n.m3.wt = state.t; ablegen(n, d); stat(state, 'werk'); sub(state, 'werkArt', c.a);
  addEpisode(n.mem, { t: state.t, who: c.o ? [c.o.name] : [], kind: 'werk', feeling: 15, importance: 4, event: id, text: c.a === 'brief' ? `Ich habe ${c.o.name} einen Brief geschrieben.` : c.a === 'lied' ? 'Ich habe ein Lied geschrieben.' : 'Ich habe Tagebuch geschrieben.' });
  stir(n, 'stolz', 6, { why: 'hat etwas Eigenes geschaffen', t: state.t });
  return { ...d, text: text ?? d.text };
}

// Jede Nacht: zustellen, dann vielleicht etwas Neues schaffen
export function werkDaily(state) {
  for (const n of state.npcs) for (const w of [...(n.m3?.werke ?? [])]) if (w.a === 'brief' && state.t - w.t >= 10 * 60) stelleZu(state, n, w);
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) {
    const m = n.m3; if (!m || !erwachsen(n) || n.gesund?.krank || (m.wt != null && state.t - m.wt < PAUSE)) continue;
    const [, fw] = gefuehl(n), anl = briefAnlaesse(state, n).length;
    const p = 0.025 + 0.05 * (KREATIV.includes(n.hobby) ? 1 : 0) + (n.curious ? 0.02 : 0) + Math.min(0.06, fw / 800) + (anl ? 0.06 : 0);
    if (rnd(state, 0, 1) < p) schaffe(state, n);
  }
}

// ---------- Zustellen und Wirken ----------
export function stelleZu(state, n, w) {
  const o = npcNamed(state, w.an); n.m3.werke = n.m3.werke.filter((x) => x !== w); // zugestellt: der Brief verlässt die Liste (er liegt beim Empfänger)
  if (!o?.m3) return null;
  const cause = w.cause != null && findEvent(state, w.cause) ? w.cause : null;
  const art = w.art, id = emit(state, { type: 'brief', actor: n.name, about: o.name, cause, reason: { trost: `will ${o.name} in der schweren Zeit Trost schicken`, versoehnung: 'will die Kränkung aus der Welt schaffen', vermisst: `vermisst ${o.name}`, freude: `denkt gern an die Zeit mit ${o.name}` }[art], text: `${n.name} schreibt ${o.name} einen Brief` });
  stir(o, 'freude', 10, { about: n.name, why: `hat einen Brief von ${n.name} bekommen`, t: state.t }); stir(o, 'dankbarkeit', 6, { about: n.name, why: `hat einen Brief von ${n.name} bekommen`, t: state.t });
  adjust(o.rel, n.name, { affection: 2, trust: 1 }, state.t); adjust(n.rel, o.name, { familiarity: 1 }, state.t); feel(o, 4, `hat einen Brief von ${n.name} bekommen`, state.t);
  addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'brief', feeling: 28, importance: 5, event: id, text: `${n.name} hat mir einen Brief geschrieben: „${w.text}“` });
  delete w.text; delete w.cause; delete w.art; // der Brief liegt jetzt beim Empfänger (in dessen Erinnerung)
  addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'brief', feeling: 10, importance: 3, event: id, text: `Mein Brief an ${o.name} ist angekommen.` });
  let wirkung = 'freude';
  if (art === 'trost' && o.m3.krise) { beistehen(state, n, o, 'brief', id); wirkung = 'trost'; }
  else if (art === 'versoehnung' && o.m3.groll?.[n.name]) wirkung = entschuldigt(state, o, n.name, 'entschuldigung', id) ?? 'freude';
  stat(state, 'brief'); sub(state, 'briefArt', art); sub(state, 'briefWirkung', wirkung);
  return { id, wirkung };
}

// ---------- Vortragen ----------
export const liedWahl = (n) => (n.m3?.werke ?? []).filter((x) => x.a === 'lied').sort((a, b) => (a.vor ?? -1) - (b.vor ?? -1) || b.t - a.t)[0] ?? null;
export function vortragen(state, n, hoerer, wo, cause = null) {
  const w = liedWahl(n), K = state.kultur;
  if (!w || !hoerer.length) return null;
  w.vor = state.t; const text = werkText(w);
  const id = emit(state, { type: 'lied-vorgetragen', actor: n.name, cause, reason: `hat ein eigenes Lied geschrieben und will es ${wo === 'fest' ? 'auf dem Fest' : hoerer[0].name} vorsingen`, text: `${n.name} singt ${wo === 'fest' ? 'auf dem Fest' : hoerer[0].name} ein eigenes Lied vor` });
  let it = K && w.k != null ? K.items.find((x) => x.id === w.k) : null;
  if (K && !it && K.items.filter((x) => !x.dorfgut).length < 9) { it = { id: ++K.seq, kind: 'lied', text, author: n.name, t: state.t, cause: id, eventId: id, known: [n.name], uses: 0, beliebt: 45, last: state.t, dorfgut: false, anlass: 'werk' }; K.items.push(it); w.k = it.id; }
  for (const o of hoerer) {
    if (it && !it.known.includes(o.name)) { it.known.push(o.name); it.beliebt = Math.min(100, it.beliebt + 5); }
    adjust(o.rel, n.name, { affection: 1.5, familiarity: 1 }, state.t); stir(o, 'freude', 6, { about: n.name, why: `hat ein Lied von ${n.name} gehört`, t: state.t });
    addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'werk', feeling: 22, importance: 4, event: id, text: `${n.name} hat ein selbstgeschriebenes Lied vorgetragen: „${text}“` });
  }
  if (it) { it.uses++; it.last = state.t; }
  stir(n, 'stolz', 14, { why: 'hat ein eigenes Lied vorgetragen', t: state.t }); adjust(n.rel, hoerer[0].name, { familiarity: 0.5 }, state.t);
  stat(state, 'liedVorgetragen'); sub(state, 'liedOrt', wo);
  return id;
}
// Stündlich: läuft ein Fest, singt vielleicht jemand mit eigenem Lied (einmal je Fest)
export function festVortrag(state) {
  for (const p of state.plans ?? []) {
    if (p.kind !== 'fest' || p.status !== 'läuft') continue;
    const seen = (state.m3.festLied ??= []); if (seen.includes(p.id)) continue;
    seen.push(p.id); if (seen.length > 6) seen.shift();
    const da = [p.owner, ...(p.guests ?? [])].map((x) => npcNamed(state, x)).filter((x) => x?.m3), saenger = da.filter((x) => (x.m3.werke ?? []).some((w) => w.a === 'lied')).sort((a, b) => (b.w?.social ?? 1) - (a.w?.social ?? 1) || a.id - b.id)[0];
    if (saenger && rnd(state, 0, 1) < 0.7) vortragen(state, saenger, da.filter((x) => x !== saenger), 'fest', p.events?.find((e) => e.type === 'fest')?.id ?? null);
  }
}

export function describeWerk(state, n) {
  return (n.m3?.werke ?? []).map((w) => `${{ lied: 'Lied', tagebuch: 'Tagebuch (privat)', brief: `Brief an ${w.an} (unterwegs)` }[w.a]}, Tag ${dayNo(w.t)}${werkText(w) ? `: „${werkText(w)}“` : ''}`);
}
