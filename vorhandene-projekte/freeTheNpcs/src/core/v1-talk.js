// Gesprächsstoff aus den Vertiefungen 14b (Art 'v1' mit Unterart sub): ein offener Faden, ein Auslöser, Verdrängtes, eigene Taten, Verweise auf Kenner, Rat zu einem Wissensgebiet,
// eine Dorfgeschichte oder Legende, ein erkanntes Muster, ein Vorsatz, eine Faustregel, Dank und Respekt, ein Meilenstein, Kränkung durch langes Schweigen, ein ausgefallenes Ritual,
// Ermutigung, geliehene Ausrüstung, eine Kombination, ein gemeinsames Vorhaben, die Haltung zu einem Ort.
// Aus m3-talk2.js aufgerufen (mx3 läuft dann schon). Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand (n.v1, state.v1).
// Eine Sperrzeit je Sprecher (n.v1.talkT) hält die Themen selten; Fäden, Rituale und Vorhaben haben eigene, kürzere.
import { adjust, peekRelation, stageOf } from './relations.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { activity } from './hobbies.js';
import { DAY, v1Aktiv, zufall01, vn, tagVon, v1Stat, npcByName } from './v1-basis.js';
import { offenerFaden, fadenWirkung } from './v1-gespraech.js';
import { ausloeserFrisch, verdraengtFuer, verdraengtGesagt, tatBlick, ORT_WORT } from './v1-erinnerung.js';
import { regelText, ermutigen } from './v1-lernen.js';
import { geschichteVon, wochentag, ortHaltung, DANK_MIN } from './v1-beziehung.js';
import { verweisFuer, verweisGesagt, ratFuer, ratGegeben, geschichteFuer, geschichteErzaehlt } from './v1-dorf.js';
import { ausrBesitz, ausrFehlt, ausruestungWeitergeben, vorhabenVon, VORHABEN, KOMBI } from './v1-meister.js';

export const V1_KINDS = ['v1'];
export const V1_PAUSE = 3 * DAY, FADEN_P = 0.35, VH_P = 0.5, RITUAL_P = 0.6;
const ARTEN = ['plaudern', 'erinnerung', 'frage', 'klagen'];
const fester = (S, L) => ['freund', 'enger-freund'].includes(stageOf(peekRelation(S.rel, L.name)));
const best = (n) => Object.entries(n.hobbies ?? {}).sort((a, b) => b[1].skill - a[1].skill)[0]?.[0] ?? null;
const T = (sub, extra, reason) => ({ topic: { kind: 'v1', sub, ...extra }, reason });

export function v1Choice(state, S, L, intent, a) {
  const r = v1Wahl(state, S, L, intent, a);
  return r ? { intent, ...r } : null;
}
function v1Wahl(state, S, L, intent, a) {
  if (!v1Aktiv(state) || !ARTEN.includes(intent) || !erwachsen(S) || !erwachsen(L) || !state.v1) return null;
  const c = vn(S), ln = L.name, sn = S.name, halb = Math.floor(state.t / (DAY / 2)), p = (sub, w) => zufall01('v1-talk', sn, ln, sub, halb) < w;
  // kurze Sperrzeiten: offener Faden, Ritual, Vorhaben
  const u = offenerFaden(state, S, L);
  if (u && p('faden', FADEN_P)) return T('faden', { grund: u.grund }, `erinnert sich, dass das Gespräch mit ${ln} unterbrochen wurde, und will wissen, wo das Gespräch stehen geblieben war`);
  const nf = c.nachfrage?.[ln], R = nf && state.v1.ritual[nf.key];
  if (nf && R && state.t - nf.t < 3 * DAY && p('ritual', RITUAL_P)) return T('ritual', { wt: R.wt, was: R.id, key: nf.key }, `hat das gemeinsame ${activity(R.id)?.label ?? R.id} am ${wochentag(R.wt)} erwartet und fragt ${ln}, was war`);
  const vh = vorhabenVon(state, S);
  if (vh && vh.mit.includes(ln) && intent !== 'klagen' && p('vorhaben', VH_P)) return T('vorhaben', { art: vh.art, id: vh.id }, `will mit ${ln} das Vorhaben besprechen: ${VORHABEN[vh.art].name} aufbauen`);
  if (state.t - (c.talkT ?? -Infinity) < V1_PAUSE) return null;
  const au = ausloeserFrisch(state, S);
  if (au && ['plaudern', 'erinnerung'].includes(intent) && a >= 15 && p('ausloeser', 0.4)) { const ep = S.mem.episodes.find((e) => e.id === au.ep); const wer = ep?.who[0]; if (ep && wer && wer !== 'Du') return T('ausloeser', { art: au.art, wer, ep: au.ep, ort: ep.place ?? null }, `wurde ${{ jahrestag: 'durch den Jahrestag', ort: 'durch den Ort', wetter: 'durch das Wetter', gegenstand: 'durch einen Gegenstand' }[au.art]} an ${wer} erinnert und erzählt ${ln} davon`); }
  const vd = verdraengtFuer(state, S, L);
  if (vd && ['klagen', 'plaudern', 'erinnerung'].includes(intent) && p('schmerz', vd.nah ? 0.2 : 0.1)) return T('schmerz', { id: vd.v.id, wer: vd.v.wer }, vd.nah ? `vertraut ${ln} als engem Freund etwas Schmerzhaftes an, das lange verdrängt war` : 'kann nach langer Zeit über etwas Schmerzhaftes sprechen, das verdrängt war');
  const tat = tatBlick(S);
  if (tat && state.t - tat.t < 3 * DAY && !(c.tatSagt ?? []).includes(ln) && a >= 20 && p('selbsttat', 0.15)) return T('selbsttat', { art: tat.art, was: tat.was, about: tat.about }, tat.was === 'stolz' ? `ist stolz auf etwas, das getan wurde (${tat.art}), und erzählt ${ln} davon` : `schämt sich für etwas, das getan wurde (${tat.art}), und vertraut es ${ln} an`);
  const k = c.muster?.find((m) => !(m.gesagt ?? []).includes(ln));
  if (k && a >= 30 && ['plaudern', 'klagen'].includes(intent) && p('muster', 0.12)) return T('muster', { art: k.art, aendern: k.aendern }, `hat über sich etwas gemerkt und will ${ln} vorwarnen`);
  if (c.vorsatz && !(c.vorsatz.gesagt ?? []).includes(ln) && a >= 20 && p('vorsatz', 0.2)) return T('vorsatz', { art: c.vorsatz.art }, `hat sich etwas vorgenommen und erzählt ${ln} davon`);
  const d = S.v1?.fac?.[ln];
  if (d && d.dank >= DANK_MIN * 2 && p('dank', 0.15)) return T('dank', {}, `schuldet ${ln} noch Dank (Dankbarkeit ${Math.round(d.dank)}) und will Dank aussprechen`);
  const kr = c.gekraenkt?.[ln];
  if (kr && kr.n > 0 && a >= 20 && p('gekraenkt', 0.3)) return T('gekraenkt', {}, `fühlt sich gekränkt, weil sich ${ln} lange nicht gemeldet hat, und will es ansprechen`);
  const ec = L.v1?.durst && Object.keys(L.v1.durst)[0];
  if (ec && fester(S, L) && p('ermutigung', 0.25)) return T('ermutigung', { was: ec }, `merkt, dass ${ln} beim ${activity(ec)?.label ?? ec} nicht vorankommt, und will Mut machen`);
  for (const id of Object.keys(S.v1?.ausr ?? {})) if (ausrBesitz(S, id) && ausrFehlt(L, id) && fester(S, L) && p('ausruestung', 0.25)) return T('ausruestung', { was: id, schenken: stageOf(peekRelation(S.rel, ln)) === 'enger-freund' && S.money >= 40 }, `hat Ausrüstung für ${activity(id)?.label ?? id} und merkt, dass ${ln} noch keine hat`);
  if (d && d.respekt >= 45 && best(L) && p('respekt', 0.1)) return T('respekt', { was: best(L) }, `hat Respekt vor ${ln} und will das sagen`);
  const ms = geschichteVon(state, sn, ln); if (ms.length && a >= 30 && ['plaudern', 'erinnerung'].includes(intent) && p('meilenstein', 0.1)) { const m = ms[Math.floor(zufall01('v1-ms', sn, ln, halb) * ms.length)]; return T('meilenstein', { art: m.art }, `denkt an einen Meilenstein mit ${ln} (${m.art})`); }
  const rat = ['frage'].includes(intent) ? ratFuer(state, S, L) : null; if (rat && p('wissensrat', 0.25)) return T('wissensrat', { gebiet: rat.gebiet }, `weiß über ${rat.gebiet === 'wetter' ? 'das Wetter' : rat.gebiet === 'kraeuter' ? 'Kräuter' : 'die Dorfgeschichte'} weniger als ${ln} und will Rat holen`);
  const vw = ['plaudern', 'frage'].includes(intent) ? verweisFuer(state, S, L) : null; if (vw && a >= 20 && p('verweis', 0.15)) return T('verweis', { wer: vw.wer, was: vw.was }, `weiß, dass sich ${vw.wer} auskennt, und gibt ${ln} den Tipp`);
  const g = geschichteFuer(state, S, L); if (g && ['plaudern', 'erinnerung'].includes(intent) && p('dorfgeschichte', g.legende ? 0.12 : 0.08)) return T('dorfgeschichte', { ev: g.ev }, g.legende ? `erzählt ${ln} eine Legende des Dorfes (schon ${g.var}-mal weitererzählt)` : `erinnert ${ln} an etwas, das viele im Dorf erlebt haben`);
  const kb = Object.entries(c.kombi ?? {})[0]; if (kb && a >= 20 && p('kombination', 0.08)) return T('kombination', { was: kb[0] }, `ist stolz auf die eigene Erfindung ${kb[0]}`);
  const fr = (c.regeln ?? []).find((r) => L.beruf?.art !== r.art); if (fr && a >= 30 && p('faustregel', 0.08)) return T('faustregel', { kind: fr.kind, art: fr.art, sign: fr.sign }, `hat eine Faustregel gebildet und erzählt ${ln} davon`);
  const oh = S.action && ORT_WORT[S.action] ? ortHaltung(S, S.action) : null; if (oh && ['plaudern'].includes(intent) && p('ort', 0.1)) return T('ort', { ort: S.action, wert: oh.wert }, `hat am Ort eine klare Haltung (${oh.wert > 0 ? 'gern' : 'ungern'}) und sagt es`);
  return null;
}

const NAME = { faden: 'an einen offenen Faden', ausloeser: 'an eine ausgelöste Erinnerung', schmerz: 'von etwas Schmerzhaftem', selbsttat: 'von einer eigenen Tat', verweis: 'einen Tipp', wissensrat: 'um Rat', dorfgeschichte: 'von der Dorfgeschichte', muster: 'von einem erkannten Muster', vorsatz: 'von einem Vorsatz', faustregel: 'von einer Faustregel', dank: 'Dank', respekt: 'Respekt', meilenstein: 'an einen Meilenstein', gekraenkt: 'Kränkung', ritual: 'nach dem Ritual', ermutigung: 'Mut', ausruestung: 'Ausrüstung', kombination: 'von einer Erfindung', vorhaben: 'das gemeinsame Vorhaben', ort: 'von einem Ort' };
export const v1Summary = (t) => ({ faden: `${t.listener} gefragt, wo das Gespräch stehen geblieben war`, ausloeser: `${t.listener} erzählt, woran eine Kleinigkeit erinnert hat`, schmerz: `${t.listener} etwas Schweres anvertraut`, selbsttat: `${t.listener} von einer eigenen Tat erzählt`, verweis: `${t.listener} einen Tipp zu einem Kenner gegeben`, wissensrat: `${t.listener} um Rat gefragt`, dorfgeschichte: `${t.listener} eine gemeinsame Geschichte des Dorfes erzählt`, muster: `${t.listener} vor einer eigenen Eigenart gewarnt`, vorsatz: `${t.listener} von einem Vorsatz erzählt`, faustregel: `${t.listener} von einer Faustregel erzählt`, dank: `${t.listener} gedankt`, respekt: `${t.listener} Respekt gezollt`, meilenstein: `mit ${t.listener} an einen Meilenstein erinnert`, gekraenkt: `${t.listener} auf das lange Schweigen angesprochen`, ritual: `${t.listener} nach dem ausgefallenen Ritual gefragt`, ermutigung: `${t.listener} Mut gemacht`, ausruestung: `${t.listener} Ausrüstung angeboten`, kombination: `${t.listener} von einer Erfindung erzählt`, vorhaben: `mit ${t.listener} das gemeinsame Vorhaben besprochen`, ort: `${t.listener} von der eigenen Haltung zu einem Ort erzählt` }[t.topic.sub] ?? `mit ${t.listener} geredet (${NAME[t.topic.sub]})`);

// Nach dem Gespräch: kleine Wirkung über die bestehenden Wege; die Sperrzeit läuft
export function v1Danach(state, S, L, t, cause) {
  const tp = t.topic, c = vn(S), jetzt = Math.round(state.t), sub = tp.sub;
  if (!['faden', 'ritual', 'vorhaben'].includes(sub)) c.talkT = jetzt;
  const gesagt = (liste, x) => { const arr = (liste.gesagt ??= []); if (!arr.includes(x)) arr.push(x); };
  switch (sub) {
    case 'faden': fadenWirkung(state, S, L); break;
    case 'ritual': { const nf = c.nachfrage?.[L.name]; if (nf) { const R = state.v1.ritual[nf.key]; if (R) R.aus = Math.max(0, R.aus - 1); delete c.nachfrage[L.name]; } adjust(S.rel, L.name, { affection: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 0.5 }, state.t); break; }
    case 'vorhaben': adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); adjust(L.rel, S.name, { familiarity: 0.3 }, state.t); break;
    case 'ausloeser': { if (c.ausl) c.ausl.gesagt = true; adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); if (tp.wer === L.name) { adjust(S.rel, L.name, { affection: 1 }, state.t); adjust(L.rel, S.name, { affection: 1 }, state.t); } else adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break; }
    case 'schmerz': verdraengtGesagt(state, S, L, tp.id); break;
    case 'selbsttat': { (c.tatSagt ??= []).push(L.name); if (c.tatSagt.length > 6) c.tatSagt.shift(); if (tp.was === 'stolz') adjust(L.rel, S.name, { affection: 0.3 }, state.t); else { adjust(S.rel, L.name, { trust: 0.5 }, state.t); if (tp.about === L.name) adjust(L.rel, S.name, { affection: 1.5, trust: 0.5 }, state.t); } break; }
    case 'verweis': verweisGesagt(state, S, L, tp.wer, tp.was); break;
    case 'wissensrat': ratGegeben(state, S, L, tp.gebiet); break;
    case 'dorfgeschichte': geschichteErzaehlt(state, S, L, tp.ev); break;
    case 'muster': { const m = c.muster?.find((x) => x.art === tp.art); if (m) gesagt(m, L.name); (vn(L).warnung ??= {})[S.name] = tp.art; adjust(L.rel, S.name, { trust: 0.5 }, state.t); break; }
    case 'vorsatz': { if (c.vorsatz) gesagt(c.vorsatz, L.name); if (fester(L, S)) ermutigen(state, L, S); break; }
    case 'dank': { const f = c.fac?.[L.name]; if (f) f.dank = Math.round(f.dank * 0.4 * 10) / 10; adjust(L.rel, S.name, { affection: 1.2 }, state.t); adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); break; }
    case 'respekt': adjust(L.rel, S.name, { affection: 1.5 }, state.t); stir(L, 'stolz', 4, { about: S.name, why: `${S.name} hat Respekt vor meinem Können`, t: state.t }); break;
    case 'meilenstein': adjust(S.rel, L.name, { affection: 1, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 1, familiarity: 0.5 }, state.t); break;
    case 'gekraenkt': { if (c.gekraenkt) delete c.gekraenkt[L.name]; adjust(S.rel, L.name, { affection: 1.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break; }
    case 'ermutigung': ermutigen(state, S, L); break;
    case 'ausruestung': ausruestungWeitergeben(state, S, L, tp.was, !!tp.schenken, cause); break;
    case 'kombination': adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break;
    case 'faustregel': case 'ort': adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); adjust(L.rel, S.name, { familiarity: 0.3 }, state.t); break;
    default: break;
  }
  v1Stat(state, `talk-${sub}`);
}
void tagVon; void KOMBI; void regelText; void npcByName;
