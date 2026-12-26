// Satzbau für Etappe 13a (Gruppengespräche, Mithören, Zettel). Wie bau-leben.js: Listen von Fassungen je Satz, keine Zufallszahlen,
// keine Pronomen für Bewohner. Es wird nie behauptet, jemand erlebe etwas: es steht da, was gehört, geschrieben oder gesagt wurde.

// Text eines Zettels (reine Funktion; h: fester Hash aus Schreiber und Ereignis wählt die Fassung)
const ZETTEL = {
  'streit-zeuge': (w, an, d) => [`Hallo, ich habe ${d.ort ?? 'im Dorf'} mitbekommen, wie sich ${d.a} und ${d.b} gestritten haben. Vielleicht magst du dich darum kümmern. ${w}`, `Ich muss dir etwas sagen: ${d.a} und ${d.b} sind ${d.ort ?? 'im Dorf'} aneinandergeraten. Es hat mich nicht losgelassen. ${w}`],
  beschwerde: (w, an) => [`${an}, ich wollte es dir nicht ins Gesicht sagen: Was neulich gesagt wurde, hat mich getroffen. ${w}`, `${an}, so geht das nicht weiter. Ich schreibe es lieber auf, als es laut zu sagen. ${w}`],
  verabredung: (w, an) => [`${an}, wenn du zurück bist: Wir sehen uns auf dem Marktplatz. ${w}`, `${an}, ich habe dich verpasst. Melde dich, sobald du wieder da bist. ${w}`],
  'du-beschwerde': (w) => [`Das, was neulich zwischen uns war, hat mich geärgert. Ich wollte es dir wenigstens schreiben. ${w}`, `Ich bin noch immer verstimmt wegen neulich. Vielleicht reden wir einmal darüber. ${w}`],
  'du-dank': (w) => [`Danke für das, was du für mich getan hast. Das vergesse ich nicht. ${w}`, `Ich wollte dir nur sagen, wie sehr es mir geholfen hat. Danke. ${w}`],
  'antwort-freundlich': () => ['Danke für deinen Zettel, ich schaue bei Gelegenheit vorbei.'], 'antwort-kuemmern': () => ['Danke für deinen Zettel. Ich kümmere mich darum.'], 'antwort-abwimmeln': () => ['Das ist nicht meine Sache, tut mir leid.'],
};
export const ZETTEL_ARTEN = Object.keys(ZETTEL);
export function zettelText(art, schreiber, an, d, h) {
  const v = ZETTEL[art]?.(schreiber, an, d ?? {}); if (!v) return null;
  return v[Math.abs(h) % v.length].replace(/\s+/g, ' ');
}

// Gesprächsthemen: 'mitgehoert' (Gehörtes erzählen) und 'zettel' (nach dem Zettel fragen). Bausteine je Rolle, reich und einfach teilen sich die Sätze.
export function stimmenTeile(f) {
  if (f.art === 'mitgehoert') {
    const was = { streit: `sich ${f.ort} gestritten`, tratsch: `${f.ort} über ${f.thema} getratscht`, geheimnis: `${f.ort} etwas Heikles geflüstert`, klage: `${f.ort} geklagt`, versoehnung: `sich ${f.ort} wieder vertragen`, lob: `${f.ort} nett zueinander gesprochen`, meinung: `${f.ort} über etwas gestritten` }[f.sorte] ?? `${f.ort} geredet`;
    const klar = f.klar >= 70 ? '' : ' Ganz genau habe ich es nicht verstanden.';
    return [[`Ich habe vorhin mitgehört, wie ${f.von} und ${f.mit} ${was} haben.${klar}`, `Stell dir vor, ich stand ${f.ort} in der Nähe: ${f.von} und ${f.mit} haben ${was}.${klar}`], f.ton < 0 ? ['Das ging mir nicht aus dem Kopf.', 'Ich wollte es nur loswerden.'] : ['Das war schön zu hören.', 'Ich wollte es nur weitersagen.']];
  }
  if (f.art === 'zettel') return [[`Danke für deinen Zettel, ${f.von}.`, `Dein Zettel lag bei mir, ${f.von}.`], ['Ich habe ihn gelesen.', 'Das musste mal gesagt werden.']];
  return null;
}
const R = (art, s) => (s ? { art, s: [s] } : null);
export function stimmenReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || (f.art !== 'mitgehoert' && f.art !== 'zettel')) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  if (f.art === 'zettel') return R('erwidern', w('re-zt', ['Ja, ich habe ihn gelesen.', 'Danke, dass du es aufgeschrieben hast.', 'Wir sollten darüber reden.']));
  return f.ton < 0 ? R('nachdenken', w('re-mg-neg', ['Das ist unschön.', 'Da sollte man sich nicht einmischen.', 'Hoffentlich renkt sich das wieder ein.']))
    : R('erwidern', w('re-mg-pos', ['Das freut mich zu hören.', 'Schön, dass es sich gelegt hat.', 'Ja, das war ein guter Moment.']));
}
