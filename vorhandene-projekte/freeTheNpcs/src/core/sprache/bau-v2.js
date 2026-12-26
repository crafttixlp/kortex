// Satzbau für die Vertiefungen 14c (wie bau-fein.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const AKZ = { zeichen: 'Für mich war das ein Zeichen.', zufall: 'Manche sagen, es war nur Zufall.', warnung: 'Für mich ist es eine Warnung.', dank: 'Dafür bin ich dankbar.' };
export function v2Teile(f) {
  if (f.art !== 'vertiefung') return null;
  switch (f.sub) {
    case 'sorge': return [['Mir ist aufgefallen, dass dich etwas bedrückt.', 'Du wirkst in letzter Zeit nicht wie sonst.'], ['Wenn du reden magst, ich höre zu.', 'Du kannst mit mir darüber sprechen.']];
    case 'heimweh': return [['Manchmal denke ich an früher, an mein altes Zuhause.', 'Hier ist noch vieles fremd, ich vermisse mein altes Zuhause.'], ['Es braucht wohl Zeit anzukommen.', 'Mit dir zu reden hilft mir.']];
    case 'verdacht': return [[`Man verdächtigt mich zu Unrecht, ${f.von} glaubt, dass ich es war.`, `${f.von} hält mich für den Täter, und ich war es nicht.`], ['Ich hoffe, dass sich das aufklärt.', 'Es tut gut, dass ich es dir sagen kann.']];
    case 'traum': return [[`Mein großer Wunsch: ${f.traum}.`, `Ich wünsche mir schon lange ${f.traum}.`], [`Bis dahin ist es noch ein Stück, ich bin bei ${f.p} Prozent.`, 'Das gibt mir eine Richtung.']];
    case 'angst': return [[`Ich muss dir gestehen: Ich habe Angst ${f.angst}.`, `Ganz ehrlich, ${f.angst} habe ich Angst.`], ['Mit jemandem an der Seite ist es leichter.', 'Es hilft, dass ich es dir sagen kann.']];
    case 'legende': return [[f.selbst ? `Ich habe damals ${f.wo} gemerkt, dass ${f.claim}.` : `Angefangen hat es an Tag ${f.tag} mit ${f.gruender}: ${f.gruender} glaubte, dass ${f.claim}.`, f.selbst ? `Damals, an Tag ${f.tag}, fing es bei mir an: ${f.claim}.` : `An Tag ${f.tag} hat ${f.gruender} ${f.wo} etwas erlebt, seitdem heißt es, dass ${f.claim}.`], [!f.glueck && f.akz === 'dank' ? AKZ.warnung : AKZ[f.akz]]];
    case 'aber': return f.aber === 'glueckstag' ? [[`${f.tag} ist mein Glückstag.`, `An einem ${f.tag} gelingt mir einfach mehr.`], ['Ich weiß, das ist Aberglaube.', 'Glaub, was du willst, aber bei mir stimmt es.']] : [[`Bei mir ist ${f.was} der Glücksbringer.`, `Ich habe ${f.was} immer dabei, als Glücksbringer.`], ['Ich weiß, das ist Aberglaube.', 'Es schadet ja nicht.']];
    case 'geschmack': return [[`Am liebsten esse ich ${f.essen} und höre gern ${f.musik}.`, `Mein Lieblingsessen: ${f.essen}. Und bei Musik mag ich ${f.musik}.`], [f.gleich ? 'Bei dir ist es genauso, oder?' : 'Und du?', 'Über Geschmack lässt sich reden.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function v2Reaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || f.art !== 'vertiefung') return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.sub) {
    case 'sorge': return R('beistehen', w('re-v2-so', ['Danke, dass du das merkst.', 'Es ist nicht leicht, aber danke.', 'Schön, dass du fragst.']));
    case 'heimweh': return R('beistehen', w('re-v2-hw', ['Das kann ich gut verstehen.', 'Du gehörst doch schon dazu.', 'Gib dir Zeit.']));
    case 'verdacht': return R('beistehen', w('re-v2-vd', ['Ich glaube dir.', 'Das tut mir leid, das klärt sich sicher.']));
    case 'traum': return R('freuen', w('re-v2-tr', ['Das wünsche ich dir.', 'Ein schöner Wunsch.', 'Ich drücke dir die Daumen.']));
    case 'angst': return R('beistehen', w('re-v2-an', ['Danke für dein Vertrauen.', 'Du bist nicht allein damit.']));
    case 'legende': return R('erwidern', w('re-v2-le', ['So habe ich es auch gehört.', 'Bei mir klingt es ein wenig anders, aber im Kern stimmt es.']));
    case 'aber': return R('erwidern', w('re-v2-ab', ['Schaden kann es nicht.', 'Jeder hat so seine Eigenheiten.']));
    default: return R('erwidern', w('re-v2-ge', ['Das mag ich auch.', 'Interessant, das wusste ich nicht.']));
  }
}
void cap;
