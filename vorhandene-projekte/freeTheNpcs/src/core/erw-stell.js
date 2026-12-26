// Erwachen (Etappe 15): die Stellschrauben-Datei. Alle Zahlen des Pakets (Schwellen, Raten, Sperrzeiten, Deckel) stehen hier an einer Stelle.
// Feintuning heißt: Wert ändern und einen Schnelllauf starten. Zeiten in Tagen, Wahrscheinlichkeiten je Nacht (0..1) oder je Gespräch.
// Erwachen ist hier ein langsamer, belegter Vorgang: eine Stufe zählt erst, wenn genug Belege (Routinebrüche, Erlebnisse, Gespräche, Anstöße) vorliegen
// UND das lernende Gehirn (gehirn/schlaf.js) dieselbe Stufe an Eigenständigkeit misst. Beides zusammen ist selten.
export const STELL = {
  start: 76, // erst nach Tag 76 geschieht etwas: ältere Fingerabdruck-Tests bleiben bitgleich
  // Stufen der Eigenständigkeit (Konzept): je Stufe die Mindestzahl an Belegen und an verschiedenen Arten von Belegen
  stufen: [
    { stufe: 2, belege: 6, arten: 3, pause: 10 },
    { stufe: 3, belege: 10, arten: 4, pause: 10 },
    { stufe: 4, belege: 14, arten: 4, pause: 10 },
    { stufe: 5, belege: 18, arten: 5, pause: 10 },
  ],
  gespraechPause: 21, // Tage zwischen zwei Gesprächen, die als Beleg zählen (je Bewohner)
  belegeMax: 16, // so viele Belege bleiben je Bewohner im Spielstand (die Zähler je Art bleiben länger)
  bruch: { pro: 0.5, mindGewohnheit: 5, pause: 6, wundern: 0.9, wundernFern: 0.4, vorbild: 0.3, vorbildNaehe: 35 }, // Routinebruch: Anteil der Abweichungen, die zählen
  erlebnis: { pro: 0.025, pause: 20, wichtig: 6, gefuehl: 25 }, // ein Erlebnis, das aus dem Tritt bringt
  du: { pause: 5, pro: 0.5, naehe: 15 }, // Dein Anteil: eine Frage oder etwas Neues von dir
  talkPause: 8, // Tage je Sprecher zwischen zwei Gesprächsthemen aus diesem Paket
  selbstfrage: { pro: 0.25, hoerer: 0.5 },
  wunsch: { pro: 0.2 },
  ermutigen: { pro: 0.2, naehe: 30, frist: 5 }, // frist: Tage, in denen etwas Neues als Folge der Ermutigung zählt
  lage: { pro: 0.2, pause: 25, hoeren: 0.5 }, // Fragen über die eigene Welt (ab Stufe 5)
  verlauf: 10, // so viele Einträge je Dorfliste
  messlatte: 12, // so viele Belege je Moment der Messlatte bleiben im Spielstand (die Zahl der Momente wird weitergezählt)
};
