// Vertiefungen Teil 3 (14d): die Stellschrauben-Datei. Alle Zahlen des Pakets (Schwellen, Raten, Sperrzeiten, Deckel) stehen hier an einer Stelle.
// Feintuning heißt: Wert ändern und einen Schnelllauf starten. Zeiten in Tagen, Wahrscheinlichkeiten je Nacht (0..1) und je Gespräch.
export const STELL = {
  start: 76, // erst nach Tag 76 geschieht etwas (wie das Zusammenleben 14a): ältere Fingerabdruck-Tests bleiben bitgleich
  unglueck: { pro: 0.025, pause: 18, ende: 2, helfBasis: 0.4, helfNaehe: 0.45, mindHelfer: 2, maxEreignisse: 4, ruf: 3, verlauf: 6 },
  raetsel: { pro: 0.06, pause: 22, frist: 40, hinweise: 4, loesenMin: 3, loesenCurious: 0.5, loesenSonst: 0.2, teilenNacht: 0.15, teilenMax: 2, verlauf: 4 },
  trend: { pro: 0.07, pause: 22, dauerMin: 16, dauerSpanne: 12, neugierig: 0.28, normal: 0.13, skeptisch: 0.05, bonusFreund: 0.5, bonusGespraech: 0.15, junge: 0.6, verlauf: 6 },
  museum: { stuecke: 24, gruendung: 0.1, mindKandidaten: 2, spende: 0.3, pause: 2, besuch: 0.08, werkQ: 55 },
  ausflug: { pro: 0.12, pause: 6, gaeste: 3, zusage: 0.4, nah: 2.5 },
  nacht: { pro: 0.18, pause: 4, vertrauen: 1.2, anvertrauen: 0.35 },
  orte: { proOrt: 4, sperre: 10, ruhig: 10 }, // ruhig: Tage, in denen ein Ort nach einem leisen Eintrag (erinnert, gefreut) keinen weiteren leisen bekommt
  rede: { lieblingsthema: 0.07, langweiler: 0.05, ironie: 0.15, schweigen: 0.06, schweigenPause: 6, missverstand: 0.015, missverstandNiedrigVertrauen: 0.03, missverstandSchlechterTag: 0.03, klaeren: 0.7, missvFrist: 14, dorfwort: 0.2, maxWoerter: 6, wortLernen: 0.12 },
  tagebuch: { eintraege: 10, laenge: 140, lesen: 0.01, entdeckt: 0.5 },
  karte: { alle: 8, bilder: 14 },
  talkPause: 6, // Tage je Sprecher zwischen zwei Gesprächsthemen aus diesem Paket
  zeichen: 24, // Lesezeichen
};
