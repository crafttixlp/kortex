// Tiefe des Erlebens (Etappe 16): die Stellschrauben-Datei. Alle Zahlen des Pakets (Schwellen, Raten, Sperrzeiten, Deckel) stehen hier an einer Stelle.
// Feintuning heißt: Wert ändern und einen Schnelllauf starten. Zeiten in Tagen, Wahrscheinlichkeiten je Nacht (0..1) oder je Gespräch.
export const STELL = {
  start: 76, // erst nach Tag 76 geschieht etwas: ältere Fingerabdruck-Tests bleiben bitgleich
  verlauf: 12, // so viele Einträge je Dorfliste im Spielstand
  talkPause: 9, // Tage je Sprecher zwischen zwei Gesprächsthemen aus diesem Paket
  rhythmus: { frueh: 6, eule: 8, nachtPro: 0.06, nachtPause: 5, nachtNaehe: 8, anpassPro: 0.04, anpassPause: 14, anpassNaehe: 40, anpassAbstand: 2, anpassKosten: 4, schlafMangel: 25 },
  philo: { pro: 0.02, pause: 25, mindAlter: 18, mindTag: 80, gespraech: 0.12, vertrauen: 25, naehe: 25, uebernahme: 0.3, schuleMin: 3, schuleNaehe: 20 },
  tabu: { fenster: 40, schwelle: 3, mindPersonen: 2, pro: 0.5, max: 5, vergessen: 90, brechen: 0.1, bruchPause: 12, schwerpunkt: 3 },
  einsam: { freunde: 1, aussenAb: 20, naehe: 25, kontaktTage: 4, tage: 6, pause: 15, einladung: 0.25, gewaehltSozial: 0.55, helferNaehe: 15 },
  abschied: { bemerkt: 2, vermisst: 7, nachfragen: 12, verblasst: 45, nachPro: 0.3, nachPause: 8, nachNaehe: 35 },
  kunst: { pro: 0.3, verlauf: 10, stoffFenster: 4 },
  sprache: { wendungMinTage: 14, wandelAlter: 40, wandelPro: 0.25, gruppeMin: 3 },
};
