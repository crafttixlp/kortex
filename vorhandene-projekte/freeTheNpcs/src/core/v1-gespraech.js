// Gesprächsführung (14b), was zu Sprachkern (sprache/), Tonlagen (profil.js lage), Redeanteil (profil.js redselig), Roter Faden (fuehrung.js),
// Klärungsfragen (m3-patzer.js) und Begrüßung nach Stufe (bau-rahmen.js) noch fehlte:
// 1. Gesprächsziele: jeder geht mit einem Ziel hinein (erfahren, loswerden, erreichen, Zeit vertreiben); wer es erreicht, geht zufrieden, wer abgewürgt wird, ist enttäuscht.
// 2. Unterbrechungen: Regen, ein Dritter oder ein dringendes Bedürfnis beenden ein Gespräch; beim nächsten Treffen heißt es „Wo waren wir stehen geblieben?“.
// 3. Gedankenblasen: was jemand denkt, aber nicht sagt (nur dort, wo es sich vom Gesagten unterscheidet), aus echtem Zustand.
// 4. Selbstgespräche: allein murmelt ein Bewohner über das, was ihn beschäftigt.
// Alles ohne Zufallsstrom (fester Hash). Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { peekRelation, adjust } from './relations.js';
import { stir, dominantFeeling } from './inner.js';
import { say } from './util.js';
import { erwachsen } from './leben.js';
import { dist } from './world.js';
import { DAY, zufall01, clamp, v1Stat, vn, paarKey, decke, tagVon, sortiert, npcByName } from './v1-basis.js';

export const ZIEL_ART = { klagen: 'loswerden', geruecht: 'loswerden', frage: 'erfahren', ueberzeugen: 'erreichen', werben: 'erreichen', kompliment: 'erreichen', entschuldigung: 'erreichen', plaudern: 'zeitvertreiben', erinnerung: 'zeitvertreiben' };
export const ZIEL_TEXT = { erfahren: 'etwas erfahren', loswerden: 'etwas loswerden', erreichen: 'etwas erreichen', zeitvertreiben: 'Zeit vertreiben' };
export const UNTERBR_P = 0.1, UNTERBR_TAGE = 4, SELBST_PAUSE = 10 * 60, SELBST_P = 0.004;
const echt = (rec) => (rec.turns ?? []).filter((t) => !t.antwort);

// ---------- 1. Gesprächsziele ----------
// Das Ziel ist die erste inhaltliche Absicht der eigenen Zeilen. Abgewürgt: das Gegenüber stichelt als Nächstes oder mag den Sprecher gerade nicht.
export function gespraechsZiele(state, rec, a, b) {
  const zeilen = echt(rec);
  for (const [x, o] of [[a, b], [b, a]]) {
    const i = zeilen.findIndex((t) => t.speaker === x.name && ZIEL_ART[t.intent]);
    if (i < 0) continue;
    const ziel = ZIEL_ART[zeilen[i].intent], antwort = zeilen.slice(i + 1).find((t) => t.speaker === o.name);
    const kalt = peekRelation(o.rel, x.name).affection < -10 && ziel !== 'zeitvertreiben';
    const abgewuergt = antwort?.intent === 'spott' || kalt;
    const c = vn(x); c.ziel = { art: ziel, ok: !abgewuergt, t: Math.round(state.t), mit: o.name };
    c.zielOk = (c.zielOk ?? 0) + (abgewuergt ? 0 : 1); c.zielFehl = (c.zielFehl ?? 0) + (abgewuergt ? 1 : 0);
    x.mood = clamp((x.mood ?? 0) + (abgewuergt ? -3 : 1.5), -100, 100);
    v1Stat(state, abgewuergt ? 'zielFehl' : 'zielOk');
    if (abgewuergt) {
      stir(x, 'aerger', 6, { about: o.name, why: `wollte ${ZIEL_TEXT[ziel]} und wurde abgewürgt`, t: state.t });
      if (state.t - (c.zielEvT ?? -Infinity) >= DAY) {
        c.zielEvT = Math.round(state.t);
        emit(state, { type: 'gespraech-enttaeuscht', actor: x.name, about: o.name, cause: rec.event ?? null, reason: `wollte ${ZIEL_TEXT[ziel]} und wurde von ${o.name} abgewürgt`, text: `${x.name} geht enttäuscht aus dem Gespräch mit ${o.name}` });
      }
    }
  }
}

// ---------- 2. Unterbrechungen ----------
const UNTERBR_GRUND = { regen: 'Es fing an zu regnen', beduerfnis: 'Ein dringendes Bedürfnis rief', dritter: 'Jemand Drittes kam dazu' };
export function gespraechUnterbrochen(state, rec, a, b) {
  if (zufall01('v1-unterbr', paarKey(a.name, b.name), Math.floor(state.t / 30)) >= UNTERBR_P) return null;
  const regen = ['regen', 'sturm'].includes(state.wetter?.art);
  const drang = [a, b].find((x) => x.needs.hunger < 15 || x.needs.energy < 15);
  const dritter = state.npcs.find((o) => o !== a && o !== b && o.arrived && dist(o, a) < 60 && peekRelation(a.rel, o.name).familiarity >= 40);
  const grund = drang ? 'beduerfnis' : dritter ? 'dritter' : regen ? 'regen' : null;
  if (!grund) return null;
  const zeilen = echt(rec), letzte = [...zeilen].reverse().find((t) => !['gruss', 'abschied'].includes(t.intent));
  if (!letzte) return null;
  const P = (state.v1.paare[paarKey(a.name, b.name)] ??= {});
  P.unterbr = { t: Math.round(state.t), von: letzte.speaker, an: letzte.listener, thema: letzte.topic?.kind ?? 'allgemein', worum: String(letzte.text ?? '').slice(0, 90), grund, ev: rec.event ?? null };
  v1Stat(state, 'unterbrochen');
  return P.unterbr;
}
// Offener Faden zwischen zwei Bewohnern (nicht älter als UNTERBR_TAGE), den s aufgreifen darf
export function offenerFaden(state, s, l) {
  const u = state.v1?.paare?.[paarKey(s.name, l.name)]?.unterbr;
  return u && !u.erledigt && state.t - u.t < UNTERBR_TAGE * DAY && state.t - u.t > 20 ? u : null;
}
export const fadenErledigt = (state, a, b) => { const u = state.v1?.paare?.[paarKey(a, b)]?.unterbr; if (u) u.erledigt = true; };
export const unterbrGrundText = (g) => UNTERBR_GRUND[g] ?? 'Etwas kam dazwischen';

// ---------- 3. Gedankenblasen ----------
// Was jemand denkt, aber nicht sagt: nur wenn es sich vom Gesagten unterscheidet (freundliche Zeile bei Ablehnung, Ärger oder unausgesprochener Zuneigung).
// Liest nur; gibt { text, grund } oder null.
export function gedankenblase(state, sp, li, intent = 'plaudern') {
  if (!sp || !li || li.name === 'Du') return null;
  const freundlich = ['gruss', 'plaudern', 'kompliment', 'frage', 'erinnerung'].includes(intent);
  const mv = sp.vermutung?.[li.name];
  if (freundlich && mv && mv.sicher >= 0.3 && mv.mag <= -0.35) return { grund: 'vermutung', text: `Ich glaube, ${li.name} mag mich nicht.` };
  const d = dominantFeeling(sp);
  if (freundlich && d?.feeling === 'aerger' && d.about === li.name) return { grund: 'aerger', text: `Ich bin noch sauer auf ${li.name}, sage es aber nicht.` };
  if (freundlich && peekRelation(sp.rel, li.name).affection < -25 && peekRelation(sp.rel, li.name).familiarity >= 30) return { grund: 'abneigung', text: `Eigentlich kann ich ${li.name} nicht leiden.` };
  const liebe = peekRelation(sp.rel, li.name).love ?? 0;
  if (liebe >= 40 && !(state.paare ?? []).some((p) => (p.a === sp.name && p.b === li.name) || (p.b === sp.name && p.a === li.name))) return { grund: 'zuneigung', text: `Ich mag ${li.name} viel mehr, als ich zeige.` };
  if (peekRelation(sp.rel, li.name).trust < 15 && freundlich) return { grund: 'misstrauen', text: `Ich traue ${li.name} nicht so recht.` };
  return null;
}
// An die Zeilen des Gesprächs hängen (nur Anzeige, ändert keine Zahl)
export function gedankenAnhaengen(state, rec) {
  for (const t of echt(rec)) {
    const s = npcByName(state, t.speaker), l = npcByName(state, t.listener);
    const g = s && l ? gedankenblase(state, s, l, t.intent) : null;
    if (g) { t.gedanke = g.text; v1Stat(state, 'gedanke'); }
  }
}

// ---------- 4. Selbstgespräche ----------
// Alle 30 Spielminuten: wer allein und wach ist und etwas auf dem Herzen hat, murmelt davor hin (selten, mit langer Pause)
function sorge(state, n) {
  const d = dominantFeeling(n), a = d?.about;
  if (d) {
    const T = { aerger: a ? `Über ${a} ärgere ich mich immer noch.` : 'Das hat mich ganz schön geärgert.', trauer: 'Mir ist schwer ums Herz.', einsamkeit: 'Es ist so still, wenn man allein ist.', angst: a ? `${a} macht mir Sorgen.` : 'Hoffentlich geht alles gut.', freude: 'Heute ist ein guter Tag.', stolz: 'Das habe ich gut gemacht.', dankbarkeit: a ? `Ich bin ${a} wirklich dankbar.` : 'Ich kann dankbar sein.', eifersucht: a ? `Ob ${a} mich schon vergessen hat?` : 'Es nagt an mir.' };
    return { art: d.feeling, ort: a ?? null, text: T[d.feeling] };
  }
  if (n.needs.hunger < 25) return { art: 'hunger', text: 'Ich sollte bald etwas essen.' };
  if (n.needs.energy < 25) return { art: 'muede', text: 'Ich bin ziemlich müde.' };
  return null;
}
export function selbstgespraechTakt(state) {
  const halb = Math.floor(state.t / 30);
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.action === 'sleep' || !n.arrived || n.reise) continue;
    const c = vn(n);
    if (state.t - (c.selbstT ?? -Infinity) < SELBST_PAUSE || zufall01('v1-selbst', n.name, halb) >= SELBST_P) continue;
    if (state.npcs.some((o) => o !== n && dist(o, n) < 90) || (state.player && dist(state.player, n) < 90)) continue;
    const s = sorge(state, n); if (!s) continue;
    c.selbstT = Math.round(state.t);
    (c.sorgen ??= []).push({ t: c.selbstT, art: s.art, text: s.text }); decke(c.sorgen, 5);
    say(n, s.text);
    emit(state, { type: 'selbstgespraech', actor: n.name, cause: n.lastActionEvent ?? null, reason: `war allein und beschäftigt (${s.art})`, text: `${n.name} murmelt vor sich hin: „${s.text}“` });
    v1Stat(state, 'selbstgespraech');
  }
}
// Gesprächsstoff „Wo waren wir stehen geblieben“ löst die Adjust-Wirkung aus (kleine Vertrautheit für beide)
export function fadenWirkung(state, s, l) {
  adjust(s.rel, l.name, { familiarity: 0.5 }, state.t); adjust(l.rel, s.name, { familiarity: 0.5 }, state.t);
  fadenErledigt(state, s.name, l.name); v1Stat(state, 'fadenAufgegriffen');
}
export const describeGespraech = (n) => {
  const c = n.v1 ?? {}, out = [];
  if (c.ziel) out.push(`Letztes Gesprächsziel: ${ZIEL_TEXT[c.ziel.art]} mit ${c.ziel.mit} (${c.ziel.ok ? 'erreicht' : 'abgewürgt'}); gesamt ${c.zielOk ?? 0} erreicht, ${c.zielFehl ?? 0} abgewürgt`);
  if (c.sorgen?.length) out.push(`Hat zuletzt vor sich hin gemurmelt: „${c.sorgen.at(-1).text}“`);
  return out;
};
void tagVon;
