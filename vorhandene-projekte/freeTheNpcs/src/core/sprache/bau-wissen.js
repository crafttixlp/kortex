// Satzbau für Wissen und Werke (wie bau-jahr.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
const NACHRICHT = {
  markt: (f) => [[`Auf dem Markt in ${f.ort} war richtig Betrieb.`, `In ${f.ort} geht es auf dem Markt lebhaft zu.`], [`${f.host} von der ${f.beruf} hat mir davon erzählt.`, 'Man hört dort allerhand.']],
  ernte: (f) => [[`In ${f.ort} ist die Ernte gut ausgefallen.`, `Die Ernte in ${f.ort} war angeblich reichlich.`], [`${f.host} von der ${f.beruf} hat es mir gesagt.`, 'Da können wir uns etwas abschauen.']],
  fest: (f) => [[`In ${f.ort} wird bald gefeiert.`, `In ${f.ort} bereitet man ein Fest vor.`], ['Vielleicht schauen wir einmal vorbei.', `${f.host} von der ${f.beruf} hat uns eingeladen.`]],
  handwerk: (f) => [[`${f.host} von der ${f.beruf} in ${f.ort} hat mir etwas Neues gezeigt.`, `In ${f.ort} habe ich bei der ${f.beruf} einen Kniff gesehen.`], ['Davon könnte man sich etwas abschauen.', 'Das war wirklich geschickt.']],
};
const GERUECHT = {
  erfolg: (f) => [[`In ${f.ort} heißt es, ${f.ueber} habe großen Erfolg.`, `Man erzählt sich in ${f.ort}, dass ${f.ueber} gut vorankommt.`], ['Ob das stimmt, weiß ich nicht.', 'Ich gebe nur weiter, was ich gehört habe.']],
  streit: (f) => [[`In ${f.ort} soll ${f.ueber} Streit haben.`, `Man munkelt in ${f.ort}, ${f.ueber} sei mit den Nachbarn über Kreuz.`], ['Ob das stimmt, weiß ich nicht.', 'Ich gebe nur weiter, was ich gehört habe.']],
  prahlen: (f) => [[`In ${f.ort} gibt man sich als die besseren Nachbarn aus.`, `In ${f.ort} tut man so, als wären wir die Kleineren.`], ['Das hat mich geärgert.', 'Das lasse ich nicht auf uns sitzen.']],
  lob: (f) => [[`In ${f.ort} spricht man gut über uns.`, `Man lobt Kleinfeld in ${f.ort}.`], ['Das hat mich gefreut.', 'Das tut gut zu hören.']],
};
export function wissenTeile(f) {
  switch (f.art) {
    case 'w-reise': return (f.sub === 'geruecht' ? GERUECHT : NACHRICHT)[f.s2]?.(f) ?? null;
    case 'w-buch': return f.sub === 'eigen'
      ? [[`Ich habe ein Buch geschrieben: „${f.titel}“.`, `Ich habe „${f.titel}“ geschrieben.`], [f.bart === 'hobby' ? `Darin steht, was ich über ${f.was} weiß.` : f.bart === 'lektion' ? 'Darin halte ich fest, was ich gelernt habe.' : 'Darin steht, was man im Dorf wissen sollte.', 'Es soll nicht verloren gehen, was ich weiß.']]
      : [[`Ich lese „${f.titel}“ von ${f.urheber}.`, `Ich habe „${f.titel}“ von ${f.urheber} gelesen.`], ['Man lernt daraus mehr, als ich dachte.', 'Das Buch ist lesenswert.']];
    case 'w-werk': return f.sub === 'eigen'
      ? [[`Ich habe ${f.wort} geschaffen: „${f.titel}“.`, `Mir ist ${f.wort} gelungen: „${f.titel}“.`], ['Ich bin gespannt, was andere davon halten.', 'Ich bin ein wenig stolz darauf.']]
      : f.sub === 'lob' ? [[`„${f.titel}“ von ${f.urheber} gefällt mir sehr.`, `${f.urheber} hat mit „${f.titel}“ etwas Schönes geschaffen.`], ['Das ist wirklich gelungen.', 'Das darf ruhig jeder sehen.']]
        : [[`„${f.titel}“ von ${f.urheber} ist nicht mein Geschmack.`, `Mit „${f.titel}“ von ${f.urheber} kann ich nichts anfangen.`], ['Das sage ich ganz ehrlich.', 'Mir gefällt es einfach nicht.']];
    case 'w-vorbild': return f.sub === 'lob'
      ? [[`Ich bewundere ${f.wen}.`, `${f.wen} ist mir ein Vorbild.`], [`${f.wen} ${f.grund}.`, 'Davon möchte ich mir etwas abschauen.']]
      : [[`Ich bin von ${f.wen} enttäuscht.`, `${f.wen} hat mich enttäuscht.`], [`${f.grund}.`], ['Das hätte ich nicht gedacht.', 'Ein Vorbild sollte es besser machen.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function wissenReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.art) {
    case 'w-reise': return f.s2 === 'prahlen' ? R('nachdenken', w('re-wi-pr', ['Das ärgert mich auch.', 'Das kann man so nicht stehen lassen.'])) : f.s2 === 'lob' ? R('freuen', w('re-wi-lo', ['Das freut mich zu hören.', 'Dann sind es wohl gute Nachbarn.'])) : R('nachdenken', w('re-wi-re', ['Interessant, was dort so passiert.', 'Das habe ich noch nicht gehört.', 'Wir sollten auch wieder hinfahren.']));
    case 'w-buch': return R('erwidern', w('re-wi-bu', ['Das möchte ich auch lesen.', 'Zeigst du es mir einmal?', 'Das klingt lesenswert.']));
    case 'w-werk': return f.sub === 'spott' ? R('nachdenken', w('re-wi-ws', ['Geschmäcker sind verschieden.', 'Ich fand es gar nicht so schlecht.'])) : f.sub === 'lob' ? R('erwidern', w('re-wi-wl', ['Da stimme ich dir zu.', 'Das muss ich mir auch ansehen.'])) : R('freuen', w('re-wi-we', ['Das möchte ich sehen.', 'Glückwunsch dazu.']));
    case 'w-vorbild': return f.sub === 'enttaeuscht' ? R('beistehen', w('re-wi-ve', ['Das tut mir leid.', 'Das kann ich verstehen.'])) : R('verstehen', w('re-wi-vl', ['Das kann ich verstehen.', 'Davon kann man sich wirklich etwas abschauen.']));
    default: return undefined;
  }
}
