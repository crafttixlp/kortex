# Rat und Zielvorschläge aus dem Spielchat (28.12.2026, Hürde festgelegt 18:27 UTC vor jeder Messung)

Anlass: echter Chat mit Kortex8 (19:22 Uhr Wien). "dein neues ziel ist gold" hielt er für eine Frage nach seinen Plänen, "du brauchst aber eine" (Spitzhacke) für etwas Persönliches.
Idee: kein Muster je Satz. Ein kleines Netz (rat.json, gleicher Bau wie fragen.json) lernt aus vielen Beispielsätzen, ob etwas ein Rat, ein Zielvorschlag oder etwas anderes ist. Worum es geht, sucht er im Satz, sonst im Satz davor. Dann wird daraus eine Vermutung für kortex/tipps.py: ausprobieren, prüfen, behalten oder vergessen. Kein Befehl; Hunger und Gefahr gehen vor.

Gemessen wird einmal mit geheimen Sätzen (Claude Sonnet, ohne Kenntnis von Code und Übungssätzen), mit Gespräch davor:
1. Rat und Ziel je mindestens 70 % erkannt, Ähnliches (Fragen, Erzähltes, Lob, Bitten) höchstens 5 % verwechselt.
2. Weitergegebene Vermutungen: höchstens 10 % mit falschem Ding oder falscher Richtung, gemessen an allen Sätzen mit Rat oder Ziel. Nicht verstanden ist erlaubt und wird mitgezählt.
3. Vergleich: der vorhandene Tipp-Leser (post/tipps_lesen.py, feste Muster) mit denselben Sätzen. Das Netz muss mehr Rat und Ziele erkennen, sonst bleibt es draußen.
Ob Rat ihm überhaupt hilft, ist schon gemessen (../HUERDEN.md, Tipps) und wird nicht wiederholt.

**Erste Messung (150 geheime Sätze): bestanden.** Rat 38 von 50 (76 %), Ziel 26 von 35 (74 %), Ähnliches 2 von 65 verwechselt (3 %). Falsch verstanden 6 von 85 (7 %), nicht genau verstanden 40 von 85. Feste Muster zum Vergleich: 56 und 40 % erkannt, 14 % verwechselt.
Danach zeigten ältere Listen eine Lücke: "die truhe gehört der leni" und "lass die schafe in ruhe" hielt er oft für einen Rat, und die Prüfung hatte solche Sätze nicht. Deshalb mit 620 verbrauchten Sätzen dieser Art nachgeübt, Schwelle 0,5 statt 0,6, und eine zweite, letzte Messung mit 170 neuen geheimen Sätzen. Gleiche Hürden.

**Zweite, letzte Messung (170 neue geheime Sätze): zwei Hürden knapp verfehlt.** Rat 40 von 45 (89 %) und Ziel 26 von 35 (74 %) bestanden. Ähnliches 5 von 90 verwechselt (5,6 % statt höchstens 5). Falsch verstanden 9 von 80 (11 % statt höchstens 10), nicht genau verstanden 36 von 80. Feste Muster: 53 und 37 % erkannt, 11 % verwechselt; das Netz ist besser. Nur 2 von 90 anderen Sätzen wurden wirklich zu einer falschen Vermutung.
Danach zwei Fehler behoben (Schenken wird nie geraten, "irgendwann" und "zum Schluss" heißen später), nicht frisch gemessen. Alle Satzlisten sind verbraucht.

Gelernt: ob etwas Rat, Zielvorschlag oder etwas anderes ist (rat.json, 1820 eigens geschriebene, 1200 alte und 620 Gegensätze, alle von Claude).
Vorgegeben: Fragen an der Wortstellung erkennen, das Ding suchen, "eine" auf den Satz davor beziehen, und aus einem Ding eine Handlung vermuten (was schon klappte, sonst Erz abbauen, Wesen angreifen, sonst herstellen).
Ein Zielvorschlag ändert seine Ziele nicht, er reizt nur seine Neugier. Niemanden angreifen und nichts verschenken, weil es jemand sagt. Von anderen Kortexen nimmt er im Chat keinen Rat an.
Schwach: "eine Spitzhacke" ohne Sorte versteht er zuerst als die einfachste.

**Dritte Messung, vom Koordinator verlangt (festgelegt 28.12.2026, 18:39 UTC, vor den Sätzen):** 220 neue geheime Sätze, Fassung eingefroren. Hürden wie oben. "Deutlich darüber", also bleibt es aus: mehr als 8 % verwechselt oder mehr als 15 % falsch verstanden.
**Ergebnis der dritten Messung: verfehlt, bleibt aus.** 209 Sätze (11 doppelte entfernt). Rat 49 von 60 (82 %), Ziel 30 von 45 (67 %, Hürde 70). Ähnliches 9 von 104 verwechselt (8,7 %, Hürde 5, Grenze 8). Falsch verstanden 8 von 105 (7,6 %, Hürde 10, gehalten), nicht genau verstanden 67 von 105. Von den 104 anderen Sätzen wurden 4 zu einer falschen Vermutung. Feste Muster: 47 und 38 % erkannt, 12 % verwechselt.
Zweite und dritte Messung zusammen (gleiche rat.json): 14 von 194 verwechselt (7,2 %). Beispiele: "unsere katze liegt auf der tastatur", "mach die tür zu es zieht". Dem Netz fehlen Beispiele für Alltag und kleine Bitten. Besser würde es mit mehr Übungssätzen dieser Art, danach frisch messen. RAT erst einschalten, wenn das bestanden ist.

**Vierte Messung (festgelegt 28.12.2026, 18:42 UTC, vor den Sätzen; Koordinator: letzte Runde):** nach weiterem Üben einmal mit 220 neuen geheimen Sätzen, doppelte entfernt. Hürden unverändert: Rat und Ziel je mindestens 70 %, höchstens 5 % verwechselt, höchstens 10 % falsch verstanden, mehr erkannt als feste Muster. Verfehlt heißt ruhen lassen.
**Ergebnis der vierten Messung: knapp verfehlt, RAT bleibt aus und ruht.** 195 Sätze (25 doppelte entfernt). Rat 52 von 60 (87 %) und Ziel 38 von 45 (84 %) erkannt, falsch verstanden 6 von 105 (5,7 %): drei Hürden gehalten. Ähnliches 6 von 90 verwechselt (6,7 %, erlaubt 5), davon 2 mit falscher Vermutung ("mach die tür hinter dir zu", "brauch selber noch 2 wolle fürs bett"). Mit den doppelten wären es 6 von 115 (5,2 %), auch das ist zu viel. Feste Muster: 47 und 33 % erkannt, 10 % verwechselt.
Geübt mit 1040 weiteren Sätzen und den drei verbrauchten Listen, Schwelle 0,55. Vor der Messung auch das Suchen des Dings verbessert (Bezug auf den Satz davor nur bei echtem "eine" oder "das", Hacke heißt Spitzhacke, "erst wenn" heißt später).
Diese Fassung liegt im Kern, weil sie in allen Punkten besser ist als die der dritten Messung. Auf echten Sätzen von Menschen ist nichts gemessen.
