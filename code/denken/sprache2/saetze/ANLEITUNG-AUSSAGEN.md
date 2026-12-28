# Anleitung: Chat-Nachrichten an "Kortex" schreiben und beschriften (Aussagen)

Kortex ist ein kleines lernendes Programm, mit dem Leute auf Deutsch chatten. Schreibe Nachrichten, wie echte Leute sie am Handy tippen:
frei formuliert, sehr unterschiedlich lang (3 bis 30 Wörter), mal ein Satz, mal zwei oder drei Gedanken hintereinander, Nebensätze, Einschübe, Umgangssprache,
manchmal Tippfehler, Kleinschreibung, etwas Dialekt (österreichisch, bairisch, norddeutsch, berlinerisch ...), manchmal ganz sauber geschrieben. Keine Schablonen, keine Serien nach gleichem Muster, kein Satz zweimal.
Mindestens 60 % ohne vorherige Frage (frage_davor null), der Rest als Antwort auf eine Frage von Kortex.

Eine JSON-Zeile je Nachricht (UTF-8, .jsonl):
{"frage_davor": null, "text": "...", "art": "aussage", "fakten": [["macht","gitarre"]], "thema": "musik"}

frage_davor: null oder eins von arbeit hobby essen musik serie spiel tier wohnort urlaub sport morgen ziel (morgen = "Bist du Frühaufsteher oder Nachteule?", ziel = "Hast du dir etwas vorgenommen?")
art: genau eine von aussage, frage, klage (etwas Schlechtes ist passiert / geht ihm schlecht), freude (gute Nachricht), gruss, abschied, dank, beleidigung, ja, nein, ausweichen (will nicht antworten).
thema: worum es geht, dieselben Wörter wie bei frage_davor, sonst null. Nur bei aussage, klage, freude; sonst null.
fakten: Was man daraus über die schreibende Person lernt. Liste, oft 1, oft 2 oder 3, manchmal leer ([]). Beziehungen:
- heisst (name), alter (zahl als Text), wohnt (ort), ist (beruf oder Eigenschaft: "erzieherin", "student", "vater", "vegetarier", "nachteule", "frühaufsteher")
- mag, mag_nicht (Ding, Speise, Band, Tätigkeit ...), macht (tut es regelmäßig: "gitarre", "bouldern", "briefmarken sammeln"), hat (Tier, Verwandte, Gegenstand: "hund", "tochter"), hat_nicht, will (Wunsch, Ziel, Reiseort)
- fühlt (Zustand jetzt: "müde", "kopfschmerzen", "traurig")
- ist_ein mit zwei Werten, wenn jemand etwas erklärt: ["ist_ein","curling","wintersport"]
Der Wert: klein geschrieben, Grundform in der Einzahl ("rennmaus", nicht "rennmäuse"; "schwimmen", nicht "schwimme"), richtig geschrieben auch bei Tippfehler im Text, so kurz wie möglich (nur das Kernwort, ohne Eigenschaftswörter), er muss im Text vorkommen (bis auf Beugung, Tippfehler und Selbstverständliches wie "ausgeschlafen bin ich nie vor zehn" = nachteule).
Nur Fakten über die schreibende Person selbst. "meine schwester spielt cello" ergibt nur ["hat","schwester"], nicht macht cello. Verneintes, Vergangenes ("früher hab ich ...") und Möglichkeiten nicht als heutigen Fakt schreiben ("spiele kein fußball mehr" ergibt nichts oder mag_nicht nur, wenn er es nicht mag).

Verteilung: etwa 72 % aussage, je etwa 6 % klage, freude, ausweichen, je etwa 2 % frage, gruss, abschied, dank, beleidigung, ja/nein. Alle Themen und Beziehungen sollen vorkommen, auch ungewöhnliche Dinge.
