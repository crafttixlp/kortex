// Satzbau für die Tiefe des Erlebens (Etappe 16; wie bau-erw.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
// Bewohner dürfen Fragen stellen und über sich nachdenken. Die Sätze stellen Fragen und beschreiben Beobachtungen; keiner behauptet, dass jemand etwas erlebt oder ein Bewusstsein hat.

export function tiefTeile(f) {
  if (f.art !== 'tiefe') return null;
  switch (f.sub) {
    case 'philo': return [[`Manchmal frage ich mich, ${f.frage}.`, `Eine Frage lässt mich nicht los: ${f.frage}?`], f.satz ? [`Ich glaube: ${f.satz}.`, `Für mich gilt: ${f.satz}.`] : ['Eine richtige Antwort gibt es wohl nicht.', 'Ich weiß keine Antwort, aber ich denke darüber nach.'], ['Was denkst du darüber?', 'Wie siehst du das?']];
    case 'tabu': return [[`Warum redet eigentlich keiner über das Thema ${f.thema}?`, `Ich habe gemerkt, dass über das Thema ${f.thema} niemand sprechen mag. Warum?`], ['Ich wollte es nur wissen.', 'Ist das ein Geheimnis?']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function tiefReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || f.art !== 'tiefe') return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.sub) {
    case 'philo': return R('nachdenken', w('re-tf-ph', ['Darüber habe ich auch schon nachgedacht.', 'Eine gute Frage, ich muss darüber nachdenken.', 'Vielleicht gibt es mehr als eine Antwort.']));
    case 'tabu': return f.r === 'empoerung' ? R('gekraenkt', w('re-tf-te', ['Darüber spricht man nicht.', 'Das gehört sich nicht, lass das.'])) : f.r === 'themenwechsel' ? R('erwidern', w('re-tf-tw', ['Reden wir lieber über etwas anderes.', 'Das ist ein langes Thema, ein andermal.'])) : R('nachdenken', w('re-tf-ts', ['Ich sage lieber nichts dazu.', 'Dazu fällt mir gerade nichts ein.']));
    default: return undefined;
  }
}
