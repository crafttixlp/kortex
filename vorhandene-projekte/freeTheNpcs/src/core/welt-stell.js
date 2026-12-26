// Selbst lebende Welt (Etappe 16): die Stellschrauben-Datei. Alle Zahlen des Pakets (Schwellen, Raten, Sperrzeiten, Deckel) stehen hier an einer Stelle.
// Feintuning heißt: Wert ändern und einen Schnelllauf starten. Zeiten in Tagen, Wahrscheinlichkeiten je Nacht oder je Gespräch (0..1).
export const STELL = {
  start: 76, // erst nach Tag 76 geschieht etwas (wie die Vertiefungen 14d): ältere Fingerabdruck-Tests bleiben bitgleich
  jahr: { minWert: 1.5, uebernahme: 0.55, uebernahmeFreund: 0.3, uneinig: 0.5, verlauf: 8, maxStimmen: 40 }, // Jahresnamen: Mindestgewicht eines Themas, Übernahme je Bewohner
  ort: { pro: 0.6, uebernahme: 0.7, mitbauer: 0.7, max: 8 }, // Namen für Bauwerke: Vorschlag am Tag nach der Fertigstellung, Übernahme im Gespräch
  scheitern: { trost: 0.45, spott: 0.3, mindNaehe: 28, mindAbneigung: -25, maxJe: 2, anlauf: 0.35, anlaufTage: 3, verlauf: 12 }, // Trost und Spott nach einem Scheitern
  neid: { pro: 0.045, naehe: 25, sperre: 10, vorwurf: 0.5, maxNacht: 1, verlauf: 12 }, // unbeabsichtigte Folge eines Geschenks
  talkPause: 12, // Tage je Sprecher zwischen zwei Gesprächsthemen aus diesem Paket
  kette: 24, // längste Ursachenkette, die die Abfrage liefert
  halt: 12, // höchstens so viele besondere Momente je Abfrage
  nachtTage: 120, // längster Langzeitlauf je Abfrage
};
