// Satzbau für den Lebenslauf 12c (wie bau-jahr.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
// Spitznamen stehen in Anführungszeichen; über Verstorbene wird in der Vergangenheit und ohne Behauptung über ihr Erleben gesprochen.
export function lebenTeile(f) {
  if (f.art !== 'witz') return null;
  switch (f.rolle) {
    case 'ich': return [[`Seit ${f.anlass} nennt man mich „${f.nick}“.`, `Wegen ${f.anlass} heiße ich bei euch „${f.nick}“.`], ['Daran habe ich mich längst gewöhnt.', 'Ich muss immer noch schmunzeln.']];
    case 'du': return [[`Weißt du noch, ${f.anlass}? Seitdem bist du für mich „${f.nick}“.`, `Du bleibst für mich „${f.nick}“, seit ${f.anlass}.`], ['Das war ein guter Tag.', 'Daran denke ich gern zurück.']];
    case 'tot': return [[`Wir haben ${f.holder} immer „${f.nick}“ genannt.`, `${f.holder} hieß bei uns „${f.nick}“, seit ${f.anlass}.`], ['Daran denke ich gern zurück.', 'Das war eine gute Zeit.']];
    default: return [[`Denkst du auch manchmal an ${f.holder}, unseren „${f.nick}“?`, `Unser „${f.nick}“ ${f.holder}: das war seit ${f.anlass} nicht mehr aus dem Kopf zu kriegen.`], ['Da mussten wir alle lachen.', 'Das bleibt unser kleiner Insiderwitz.']];
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function lebenReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (f?.art !== 'witz') return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  return f.rolle === 'tot' ? R('beistehen', w('re-wz-tot', ['Ja, das war eine gute Zeit.', 'Daran erinnere ich mich auch.', 'Das bleibt uns.']))
    : R('erwidern', w('re-wz', ['Ha, daran erinnere ich mich auch.', 'Das war ein Tag.', 'Da mussten wir alle lachen.']));
}
