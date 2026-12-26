// Etappe 13a, deine Seite: Post an deiner Tür lesen und beantworten, Gesprächen in der Nähe lauschen (und dabei bemerkt werden).
// Alles, was du hier tust, ist ein Ereignis mit dir als Urheber (emit); bei Schalter 'aus' kehrt jede Funktion sofort mit { fehler } zurück.
import { emit, URHEBER_SPIELER as DU } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { stZustand, stimmenAn, zufall01, stStat, kuerzer, MAX_POST } from './stimmen-basis.js';
import { zettelText } from './sprache/bau-stimmen.js';
import { inhaltVon, lautVon, hoerweite } from './mithoeren.js';

export const ANTWORTEN = ['freundlich', 'kuemmern', 'abwimmeln'];
const aus = () => ({ fehler: 'Gruppengespräche, Mithören und Zettel sind aus (einstellung stimmen "an").' });
const kurz = (p) => ({ id: p.id, von: p.von, t: p.t, text: p.text, art: p.art, gelesen: p.gel, antwort: p.antw });

// Zettel, die an deiner Tür hängen (zugestellt), neueste zuerst
export function post(state) {
  if (!stimmenAn(state)) return aus();
  return { zettel: (state.stimmen?.post ?? []).filter((p) => p.an === DU && p.zu).map(kurz).reverse() };
}
export function zettelLesen(state, id) {
  if (!stimmenAn(state)) return aus();
  const p = (state.stimmen?.post ?? []).find((x) => x.id === id && x.an === DU && x.zu); if (!p) return { fehler: 'Diesen Zettel gibt es nicht an deiner Tür.' };
  if (!p.gel) {
    p.gel = true;
    emit(state, { type: 'zettel-gelesen', actor: DU, about: p.von, cause: p.da ?? p.ev, reason: 'findet den Zettel an der Tür und liest ihn', text: `Du liest den Zettel von ${p.von}` });
  }
  return { zettel: kurz(p) };
}
// Antwort: wird dem Schreiber am nächsten Morgen an die Tür gelegt (Wirkung beim Schreiber siehe zettel.js)
export function zettelAntworten(state, id, art) {
  if (!stimmenAn(state)) return aus();
  const S = state.stimmen, p = (S?.post ?? []).find((x) => x.id === id && x.an === DU && x.zu);
  if (!p) return { fehler: 'Diesen Zettel gibt es nicht an deiner Tür.' };
  if (!ANTWORTEN.includes(art)) return { fehler: `art muss eines von ${ANTWORTEN.join(', ')} sein.` };
  if (p.antw) return { fehler: 'Du hast diesen Zettel schon beantwortet.' };
  if (!state.npcs.some((n) => n.name === p.von)) return { fehler: `${p.von} wohnt nicht mehr im Dorf.` };
  if (!p.gel) zettelLesen(state, id);
  p.antw = art;
  const ev = emit(state, { type: 'zettel-antwort', actor: DU, about: p.von, cause: p.da ?? p.ev, reason: { freundlich: 'antwortet freundlich auf den Zettel', kuemmern: 'will sich um die Sache kümmern und sagt es auf einem Zettel zu', abwimmeln: 'will mit der Sache nichts zu tun haben und sagt es auf einem Zettel' }[art], text: `Du antwortest ${p.von} auf den Zettel` });
  const ab = Math.round(state.t + 6 * 60);
  S.post.push({ id: ++S.zid, von: DU, an: p.von, t: Math.round(state.t), ab, art: `antwort-${art}`, text: kuerzer(zettelText(`antwort-${art}`, DU, p.von, {}, 0), 200), ev, zu: false, gel: false, antw: null });
  while (S.post.length > MAX_POST) { const i = S.post.findIndex((x) => x.zu && (x.gel || x.an !== DU)); S.post.splice(i >= 0 ? i : 0, 1); }
  S.naechste = S.naechste == null ? ab : Math.min(S.naechste, ab); stStat(state, `du-antwort-${art}`);
  return { zettel: kurz(p), ereignis: ev };
}

// Lauschen: du bleibst stehen und hörst, was in den letzten Minuten in Hörweite gesprochen wurde (Zeilen aus state.talks). Wer gerade spricht, merkt es manchmal.
export const LAUSCH_MINUTEN = 15;
export function lauschen(state) {
  if (!stimmenAn(state)) return aus();
  const P = state.player, gehoert = [], S = stZustand(state);
  for (const rec of [...(state.talks ?? [])].reverse()) {
    if (state.t - rec.t > LAUSCH_MINUTEN) break;
    const [a, b] = rec.who.map((nm) => state.npcs.find((n) => n.name === nm)); if (!a || !b) continue;
    const inh = inhaltVon(rec), weite = hoerweite(lautVon(rec, inh)), d = Math.hypot((a.x + b.x) / 2 - P.x, (a.y + b.y) / 2 - P.y);
    if (d > weite) continue;
    gehoert.push({ rec, a, b, d, weite });
  }
  if (!gehoert.length) return { zeilen: [], hinweis: 'Gerade ist nichts zu hören.' };
  const ev = emit(state, { type: 'lauschen', actor: DU, about: gehoert[0].a.name, cause: gehoert[0].rec.event ?? null, reason: 'bleibt stehen und hört zu, was in der Nähe gesprochen wird', text: `Du hörst zu, wie ${gehoert[0].a.name} und ${gehoert[0].b.name} reden` });
  const zeilen = gehoert.flatMap(({ rec }) => rec.turns.filter((t) => !t.antwort && t.intent !== 'gruss' && t.intent !== 'abschied').slice(0, 3).map((t) => ({ sprecher: t.speaker, text: t.text })));
  // belauscht werden: wer nahe genug steht und aufmerksam ist, bemerkt es (fester Hash)
  const bemerkt = [];
  if (S) for (const { rec, a, b, d, weite } of gehoert) {
    const w = [a, b].find((x) => d < weite * 0.6 && zufall01('belauscht', x.name, rec.event ?? 0, Math.floor(state.t)) < 0.5); if (!w || bemerkt.includes(w.name)) continue;
    const o = w === a ? b : a, heikel = inhaltVon(rec)?.art === 'geheimnis';
    const be = emit(state, { type: 'belauscht', actor: w.name, about: DU, cause: ev, reason: `hat bemerkt, dass du in der Nähe zuhörst${heikel ? ', obwohl es heikel war' : ''}`, text: `${w.name} merkt, dass du mithörst` });
    adjust(w.rel, DU, { affection: heikel ? -4 : -2, trust: heikel ? -5 : -3 }, state.t); stir(w, 'aerger', heikel ? 12 : 6, { about: DU, why: 'hat gemerkt, dass du zuhörst', t: state.t });
    addEpisode(w.mem, { t: state.t, who: [DU, o.name], kind: 'belauscht', feeling: -15, importance: 5, event: be, text: 'Ich habe gemerkt, dass du mitgehört hast.' });
    bemerkt.push(w.name); stStat(state, 'belauscht');
  }
  if (S) stStat(state, 'du-lauscht');
  return { zeilen: zeilen.slice(0, 8), bemerkt, ereignis: ev };
}
