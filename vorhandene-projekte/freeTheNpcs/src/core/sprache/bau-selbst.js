// Satzbau für die selbst lebende Welt (Etappe 16; wie bau-v3.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
export function weltlaufTeile(f) {
  if (f.art !== 'weltlauf') return null;
  switch (f.sub) {
    case 'jahrname': return [[`Weißt du, wie wir das vergangene Jahr nennen? ${f.name}.`, `Bei uns heißt das vergangene Jahr jetzt: ${f.name}.`], [f.selbst ? 'Den Namen habe ich vorgeschlagen.' : `Den Namen hat ${f.von} vorgeschlagen.`, 'Das Jahr hat sich diesen Namen verdient.']];
    case 'ortsname': return [[`Du kennst doch ${f.alt}? Wir sagen jetzt „${f.name}“.`, `${f.alt} heißt bei uns jetzt „${f.name}“.`], [f.selbst ? 'Den Namen habe ich mir beim Bauen ausgedacht.' : `Ausgedacht hat sich den Namen ${f.von} beim Bauen.`, 'So bleibt in Erinnerung, wer es gebaut hat.']];
    default: return null;
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function weltlaufReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f || f.art !== 'weltlauf') return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.sub) {
    case 'jahrname': return R('interesse', w('re-wl-ja', ['Ein schöner Name für das Jahr.', 'So kann man es nennen, das merke ich mir.', 'Ja, das Jahr war wirklich so.']));
    case 'ortsname': return R('interesse', w('re-wl-or', ['Dann sage ich das auch.', 'Gefällt mir, so bleibt es in Erinnerung.', 'Ach so, so heißt es jetzt.']));
    default: return undefined;
  }
}
