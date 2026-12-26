// Humor und Spitznamen: Aus einem gemeinsamen Erlebnis (je eine Episode mit demselben Ereignis in beiden Gedächtnissen) wird manchmal ein
// Insiderwitz: einer nennt den anderen seitdem bei einem Spitznamen. Nur Wortlaut plus eigener kleiner Zustand (state.ll.witze, n.ll.wz);
// ändert keine Zahlen außerhalb davon; die kleine Beziehungswirkung (gemeinsam gelacht) entsteht erst im Gespräch (leben-talk.js, über adjust). Kein Zufall außer festem Hash.
import { emit } from './events.js';
import { peekRelation } from './relations.js';
import { erwachsen } from './leben.js';
import { llZustand, zufall01, llStat, npcByName, sortiert, tagVon } from './leben-basis.js';

export const MAX_WITZE = 30, MAX_PRO_TAG = 2, MAX_PRO_TRAEGER = 2, FREUND_AB = 55, GRIFF_P = 0.35;
// Erlebnisart -> Anlass im Dativ („seit dem Fest“) und mögliche Spitznamen (ohne Geschlecht, als Name gedacht)
export const SPITZ = {
  fest: { a: 'dem Fest', n: ['Festnudel', 'Tanzbär', 'Partyhase'] },
  geschenk: { a: 'dem Geschenk', n: ['Gönner', 'Glückspilz', 'Paketbote'] },
  hilfe: { a: 'der Hilfe damals', n: ['Retter in der Not', 'Notnagel', 'Schutzengel'] },
  beistand: { a: 'der schweren Zeit', n: ['Fels in der Brandung', 'Trostpflaster', 'Schulterklopfer'] },
  streit: { a: 'dem Streit', n: ['Streithahn', 'Funkenflug', 'Dickkopf'] },
  versoehnung: { a: 'der Versöhnung', n: ['Friedensstifter', 'Olivenzweig', 'Brückenbauer'] },
  tausch: { a: 'dem Tausch', n: ['Schnäppchenjäger', 'Handelsfuchs', 'Tauschprofi'] },
  missverstaendnis: { a: 'dem Missverständnis', n: ['Dreher', 'Wortverdreher', 'Fragezeichen'] },
  treffen: { a: 'dem Treffen', n: ['Stammgast', 'Wegbegleiter', 'Spaziergänger'] },
  hobby: { a: 'dem gemeinsamen Hobby', n: ['Meister', 'Tüftler', 'Hobbyprofi'] },
  werk: { a: 'dem Werk', n: ['Künstler', 'Meisterwerk', 'Schöpfer'] },
};
export const anlassText = (art) => SPITZ[art]?.a ?? 'damals';

// Wer kennt den Witz: wer dabei war oder mit Träger oder Namensgeber eng befreundet ist (Zuneigung ab 55)
export function kenntWitz(state, w, name) {
  if (w.mit.includes(name)) return true;
  const n = npcByName(state, name); if (!n) return false;
  return [w.holder, w.coiner].some((p) => p !== name && peekRelation(n.rel, p).affection >= FREUND_AB);
}
export const witzById = (state, id) => state.ll?.witze.find((w) => w.id === id) ?? null;
export const witzeVon = (state, name) => (state.ll?.witze ?? []).filter((w) => w.holder === name);

// Einmal pro Nacht: neue Erlebnisse ansehen, aus manchen wird ein Spitzname
export function witzDaily(state) {
  const L = llZustand(state); if (!L) return;
  let neu = 0;
  for (const n of sortiert(state)) {
    if (!erwachsen(n)) continue;
    const c = (n.ll ??= {}), von = c.wz ?? 0; let bis = von;
    for (const e of n.mem.episodes) {
      if (e.id <= von) continue;
      if (e.id > bis) bis = e.id;
      if (neu >= MAX_PRO_TAG || !SPITZ[e.kind] || e.source !== 'selbst' || e.event == null || e.importance < 5 || Math.abs(e.feeling) < 15) continue;
      if (L.witze.some((w) => w.ur === e.event)) continue;
      const o = e.who.map((x) => npcByName(state, x)).find((x) => x && x !== n && erwachsen(x) && x.mem.episodes.some((q) => q.event === e.event && q.who.includes(n.name)));
      if (!o || zufall01('witz', e.event, n.name, o.name) >= GRIFF_P) continue;
      if (witzeNeu(state, n, o, e)) neu++;
    }
    c.wz = bis;
  }
}
function witzeNeu(state, a, b, e) {
  const L = state.ll, holder = zufall01('witz-wer', e.event) < 0.5 ? a : b, coiner = holder === a ? b : a;
  if (witzeVon(state, holder.name).length >= MAX_PRO_TRAEGER) return false;
  const liste = SPITZ[e.kind].n, belegt = new Set(witzeVon(state, holder.name).map((w) => w.nick));
  const frei = liste.filter((x) => !belegt.has(x)); if (!frei.length) return false;
  const nick = frei[Math.floor(zufall01('witz-wort', e.event, holder.name) * frei.length)], anlass = anlassText(e.kind);
  const mit = [...new Set([a.name, b.name, ...e.who.filter((x) => x !== 'Du')])].slice(0, 5);
  const ev = emit(state, { type: 'spitzname', actor: coiner.name, about: holder.name, cause: e.event, reason: `denkt gern an das gemeinsame Erlebnis mit ${holder.name} zurück (${e.kind}) und gibt ${holder.name} seitdem einen Spitznamen`, text: `${coiner.name} nennt ${holder.name} seit ${anlass} „${nick}“` });
  L.witze.push({ id: ++L.wseq, ur: e.event, ev, art: e.kind, holder: holder.name, coiner: coiner.name, nick, t: Math.round(state.t), mit, n: 0, last: null });
  while (L.witze.length > MAX_WITZE) L.witze.splice(Math.max(0, L.witze.findIndex((w) => !w.n)), 1); // zuerst Ungenutzte, sonst die ältesten
  llStat(state, 'spitzname');
  return true;
}
// Kurzbeschreibung für den Inspektor
export const describeWitze = (state, n) => witzeVon(state, n.name).map((w) => `Spitzname „${w.nick}“ (seit ${anlassText(w.art)}, Tag ${tagVon({ t: w.t }) + 1}; von ${w.coiner}${w.n ? `, ${w.n}x erwähnt` : ''})`);
