// Satzbau für das Erwachen (Etappe 15; wie bau-v3.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
// Bewohner dürfen über sich nachdenken und Fragen stellen. Die Sätze stellen Fragen und beschreiben Beobachtungen; keiner behauptet, dass jemand etwas erlebt oder ein Bewusstsein hat.

export function erwTeile(f) {
  if (f.art !== 'erwachen') return null;
  switch (f.sub) {
    case 'selbstfrage': return f.was === 'routine'
      ? [[`Mir fällt auf: Um ${f.h} Uhr bin ich jeden Tag ${f.ort}. Warum eigentlich?`, `Seit Wochen bin ich um ${f.h} Uhr immer ${f.ort}. Muss das so bleiben?`], ['Darüber denke ich in letzter Zeit öfter nach.', 'Vielleicht probiere ich einmal etwas anderes aus.']]
      : [['Seit neulich lässt mich etwas nicht los.', 'Neulich ist etwas passiert, das mich nachdenken lässt.'], ['Seitdem frage ich mich, warum meine Tage genau so aussehen.', 'Ob ich etwas anders machen sollte?']];
    case 'wunsch': return [[`Ich habe mir etwas vorgenommen: ${f.text}.`, `Neuerdings will ich Folgendes: ${f.text}.`], ['Das hat mir niemand gesagt, das kommt von mir.', 'Ich bin gespannt, ob es mir gelingt.']];
    case 'ermutigen': return [[f.wunsch ? `Ich habe mir vorgenommen: ${f.wunsch}. Probier doch auch einmal etwas Neues.` : 'Du tust seit Wochen immer dasselbe. Probier doch einmal etwas Neues.', f.ort ? `Um ${f.h} Uhr bist du immer ${f.ort}. Wie wäre es mit etwas anderem?` : 'Wie wäre es, wenn du einmal einen anderen Weg gehst?'], ['Trau dich ruhig, ein neuer Weg kann guttun.', 'Es muss ja nicht für immer so bleiben.']];
    case 'weltfrage': return [[`Manchmal frage ich mich, ${f.frage}.`, `Ich überlege, ${f.frage}.`], f.umgang === 'neugier' ? ['Das möchte ich herausfinden.', 'Ich will dem nachgehen.'] : f.umgang === 'trotz' ? ['Eine Antwort hat mir noch niemand gegeben.', 'Ich lasse nicht locker.'] : f.umgang === 'angst' ? ['Das macht mir ein wenig Sorge.', 'Ich weiß nicht, ob ich das wissen will.'] : ['Es beunruhigt mich nicht, aber es beschäftigt mich.', 'Ich nehme es, wie es kommt.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function erwReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || f.art !== 'erwachen') return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.sub) {
    case 'selbstfrage': return R('erwidern', w('re-erw-sf', ['Darüber habe ich noch nie nachgedacht.', 'Stimmt, bei mir ist es ähnlich.', 'Gute Frage, ich weiß es nicht.']));
    case 'wunsch': return R('interesse', w('re-erw-wu', ['Das klingt gut, erzähl mehr davon.', 'Das passt zu dir.', 'Viel Erfolg dabei.']));
    case 'ermutigen': return R('erwidern', w('re-erw-er', ['Vielleicht hast du recht.', 'Ich überlege es mir.', 'Hm, einen Versuch wäre es wert.']));
    case 'weltfrage': return R('interesse', w('re-erw-we', ['Darüber habe ich auch schon gegrübelt.', 'Seltsame Frage, aber sie lässt mich nicht los.', 'Ich weiß keine Antwort darauf.']));
    default: return undefined;
  }
}
