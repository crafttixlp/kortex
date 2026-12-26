// Satzbau für die Feinheiten 13b (wie bau-leben.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
// Über Verstorbene wird in der Vergangenheit und ohne Behauptung über ihr Erleben gesprochen.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function feinTeile(f) {
  if (f.art === 'gewohnheit') {
    return f.sub === 'vermisst'
      ? [[`${cap(f.ort)} habe ich dich heute um ${f.h} Uhr vermisst.`, `Um ${f.h} Uhr warst du heute nicht da, wie sonst.`], ['Ist alles in Ordnung?', 'Das war ungewohnt ohne dich.']]
      : [[`Um ${f.h} Uhr bist du immer ${f.ort}, das ist schon ein kleines Ritual.`, `Man kann die Uhr nach dir stellen: um ${f.h} Uhr bist du ${f.ort}.`], ['Das gefällt mir.', 'Ich mag es, dass auf dich Verlass ist.']];
  }
  if (f.art === 'andenken') {
    switch (f.rolle) {
      case 'du': return [[`${cap(f.akk)}, ${f.anlassText}, hebe ich immer noch auf.`, `Ich habe noch ${f.akk} von dir, ${f.anlassText}.`], ['Das bedeutet mir viel.', 'Das erinnert mich an dich.']];
      case 'tot': return [[`${cap(f.nom)} ist von ${f.von}, ${f.anlassText}.`, `Von ${f.von} habe ich noch ${f.akk}, ${f.anlassText}.`], [`Wenn ich ${f.akk} ansehe, denke ich an ${f.von}.`, 'Das halte ich in Ehren.']];
      default: return [[`${cap(f.nom)} hier ist von ${f.von}, ${f.anlassText}.`, `Ich habe ${f.akk} von ${f.von}, ${f.anlassText}.`], ['Das hebe ich gut auf.', 'Das ist mir wichtig.']];
    }
  }
  if (f.art === 'wettbewerb') {
    const ich = f.rolle === 'ich';
    if (f.sub === 'vor') return [[ich ? `Ich veranstalte bald ${f.akk}.` : `Bald ist ${f.nom} von ${f.ausr}.`, ich ? `Bald ist ${f.nom}, und ich lade alle ein.` : `${cap(f.nom)} von ${f.ausr} steht bevor.`], [f.dabei ? 'Ich mache mit.' : 'Mal sehen, ob ich mitmache.', 'Das wird spannend.']];
    const s = f.sieger ? (f.siegerRolle === 'ich' ? 'Ich habe gewonnen.' : f.siegerRolle === 'du' ? 'Du hast gewonnen, das war verdient.' : `${f.sieger} hat gewonnen.`) : 'Es ist ausgegangen.';
    return [[`${cap(f.nom)} ${ich ? 'bei mir ' : `von ${f.ausr} `}ist vorbei.`, `${cap(f.nom)} liegt hinter uns.`], [s, f.dabei && f.siegerRolle !== 'ich' ? 'Beim nächsten Mal will ich besser sein.' : 'Das war ein schöner Tag für das Dorf.']];
  }
  return null;
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function feinReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || !['gewohnheit', 'andenken', 'wettbewerb'].includes(f.art)) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  if (f.art === 'gewohnheit') return f.sub === 'vermisst' ? R('beistehen', w('re-fn-gwv', ['Danke, dass du fragst.', 'Es ist alles gut, danke.', 'Ich war aufgehalten, aber das ist lieb von dir.'])) : R('erwidern', w('re-fn-gw', ['Du hast recht, das ist eine Gewohnheit.', 'Stimmt, darauf achte ich selbst.', 'Das tut mir einfach gut.']));
  if (f.art === 'andenken') return f.rolle === 'tot' ? R('beistehen', w('re-fn-at', ['Das kann ich verstehen.', 'Daran denkt man gern zurück.'])) : R('erwidern', w('re-fn-an', ['Das freut mich.', 'Schön, dass du das aufhebst.', 'Es ist gut aufgehoben.']));
  return f.sub === 'vor' ? R('freuen', w('re-fn-wv', ['Da bin ich dabei.', 'Das wird sicher ein guter Tag.', 'Ich bin gespannt.'])) : R('erwidern', w('re-fn-wn', ['Das war ein guter Tag.', 'Nächstes Mal läuft es besser.', 'Glückwunsch an den Sieger.']));
}
