# Hürde: Von wem handelt ein Satz? (festgelegt am 28.12.2026, vor dem Bauen und vor allen Sätzen)

Anlass: "Mein Bruder wohnt in Graz" merkte er sich als "der Sprecher wohnt in Graz", "Ich wohne nicht in Wien" als "wohnt in Wien".
Ziel: Fakten haben eine Person (ich oder jemand anderes), eine Beziehung (auch verneint) und ein Ding. Wer gemeint ist, lernt ein kleines Netz aus beschrifteten Sätzen, es gibt keine Satzmuster von Hand. Kein Sprachmodell zur Laufzeit.

Prüfsätze: `geheim/`, 240 Sätze von zwei Schreibern (Claude Sonnet), die weder Code noch Übungssätze kennen. Vor der Messung sieht sie niemand an, nur die Zahl der Zeilen und die Form der Einträge wird geprüft. Sätze, die wortgleich in den Übungssätzen stehen, fliegen vorher raus. Gemessen wird einmal, alle Teile getrennt nach Sätzen über andere, Ich-Sätzen und gemischten.
Eingestellt wird nur an den Übungssätzen (`lernen/`), mit zurückgehaltenen Schreibern.

Maße
- erkannt: Anteil der richtigen Fakten, bei denen Person, Beziehung (samt Verneinung) und Ding stimmen.
- falsch gemerkt: Anteil der gemerkten Fakten, die nicht stimmen.
- verwechselt: Anteil der Sätze, bei denen er dem Sprecher etwas zuschreibt, das über jemand anderen gesagt wurde.

Bestanden, wenn alles zutrifft
1. Fakten über andere: mindestens 65 % erkannt.
2. Falsch gemerkt, über alle Sätze: höchstens 15 %.
3. Verwechselt: höchstens 3 % der Sätze über andere und der gemischten.
4. Ich-Sätze: erkannt nicht belegt schlechter als der heutige Versteher (95-%-Spanne, gepaart je Satz), falsch gemerkt nicht mehr als heute.
5. Verneinte Fakten: höchstens 5 % werden bejaht gemerkt.
Verfehlt heißt: wird nicht eingeschaltet. Dann höchstens eine zweite Messung mit neuen Sätzen und derselben Hürde.

## Festgelegt vor der Messung (28.12.2026)
Drei Netze (Saaten 0 bis 2), 20 Runden, 2800 Übungssätze, Schwelle `Wer.AB` 0,7, gewählt nur an den Übungssätzen. Kein geheimer Satz steht wortgleich in den Übungssätzen.
Probe mit zurückgehaltenen Schreibern: über andere 69,5 % erkannt, falsch gemerkt 10,9 %, verwechselt 0,3 %, verneint als bejaht 3,3 %, Ich-Sätze 70,8 % erkannt.

## Messung 1 (28.12.2026, einmal, 240 geheime Sätze): BESTANDEN, alle fünf Punkte
| | neu | heute | Hürde |
|---|---|---|---|
| 1. über andere erkannt (110 Sätze) | 80,6 % (104/129) | 0 % | ≥ 65 % |
| 2. falsch gemerkt, alle Sätze | 9,3 % (24/259) | 70,0 % (163/233) | ≤ 15 % |
| 3. verwechselt (andere und gemischt, 160 Sätze) | 0 | 52 (32,5 %) | ≤ 3 % |
| 4. Ich-Sätze erkannt | 80,9 % | 57,4 % | Unterschied +23,5 Punkte [+9,6, +38,2] |
| 4. Ich-Sätze falsch gemerkt | 9,8 % | 23,5 % | nicht mehr als heute |
| 5. verneint als bejaht | 2,5 % (2/79) | 2,5 % | ≤ 5 % |

Rohausgabe: messung/messung1.txt. Beide geheimen Listen sind damit verbraucht.
Grenzen: Übungs- und Prüfsätze stammen von verschiedenen Schreibern, aber alle von Claude Sonnet. Echte Chatsätze (Tippfehler, Mundart) sind nicht gemessen. Merken und Antworten im Gespräch (plaudern.patch) sind nur mit Tests geprüft, nicht mit einer Hürde.

## Zweite Runde: Chatstil (festgelegt am 28.12.2026, vor dem Nachüben und vor allen neuen Sätzen)
Anlass: Le hat echte Sätze geliefert. An seinen 43 Übungssätzen (Familie und frei) war das Netz von Messung 1 nur bei wenigem falsch (eine Zahl in einem Spieltitel wurde zum Alter), übersah aber Umzüge und geänderte Vorlieben. Diese Sätze sind gesehen, also kein Beweis.
Nachgeübt wird mit neuen Sätzen im Chatstil (klein, ohne Punkt, Tippfehler). Schwelle bleibt 0,7. Les Übungssätze kommen nicht wörtlich ins Netz.
Gemessen einmal, altes gegen neues Netz an denselben Sätzen:
- geheim/g3.jsonl: 160 neue Sätze im Chatstil von einem eigenen Schreiber. Es gelten die Hürden 1, 2, 3 und 5 von oben.
- Les 21 geheime Sätze (Familie 10, frei 11), beschriftet von jemandem, der das Netz nicht kennt. Zu wenige für eine Hürde: Zahlen werden nur berichtet, Bedingung ist, dass nichts über andere bei Le landet.
- Ersetzt wird das alte Netz nur, wenn die Hürden halten und das neue an g3 nicht weniger erkennt als das alte.

## Messung 2, Chatstil (28.12.2026, einmal): VERFEHLT, das Netz von Messung 1 bleibt
g3, 160 Sätze:

| | nachgeübt | Messung-1-Netz | Hürde |
|---|---|---|---|
| 1. über andere erkannt | 60,2 % (50/83) | 59,0 % (49/83) | ≥ 65 % |
| 2. falsch gemerkt | 9,2 % (11/119) | 12,9 % (16/124) | ≤ 15 % |
| 3. verwechselt (andere und gemischt, 115 Sätze) | 1 (0,9 %) | 2 (1,7 %) | ≤ 3 % |
| 5. verneint als bejaht | 1,5 % | 1,5 % | ≤ 5 % |

Les 21 geheime Sätze (nur 10 Fakten, kein Beweis): Messung-1-Netz 5 von 10 erkannt, 2 von 7 falsch; nachgeübt 3 von 10, 3 von 6 falsch. Nichts über andere landete bei Le.
Das nachgeübte Netz liegt in versuch2/, die 900 Chatsätze in lernen/i, j, k. Beide Listen (g3, le) sind verbraucht. Eine dritte Runde braucht eine neue Entscheidung.
Rohausgabe: messung/messung2.txt.

## Dritte Runde: Rückfragen (festgelegt am 28.12.2026, vor der Messung)
Neue Entscheidung des Koordinators: Bei echter Unsicherheit einmal nachfragen und aus der Antwort lernen. Netz: versuch2 (mit Chatsätzen nachgeübt). Ab Sicherheit 0,7 merkt er sich etwas, zwischen 0,5 und 0,7 fragt er nach der wahrscheinlichsten Vermutung, höchstens eine Frage je Satz. Beide Werte sind an Übungssätzen mit zurückgehaltenen Schreibern gewählt (dort 18 % der Sätze mit Frage, 70 % der Fragen nützlich).
Gemessen einmal: geheim/g4.jsonl (240 neue Chatsätze) mit wahrheitsgemäßen Antworten vom Prüfprogramm, geheim/antworten1.jsonl (120 von einem anderen Schreiber getippte Antworten).
Nützlich heißt: Zu dem gefragten Wort steht wirklich ein Fakt im Satz. Sonst ist die Frage unnötig.
1. Sätze über andere: mit Rückfragen mindestens 65 % erkannt.
2. Falsch gemerkt, alle Sätze: höchstens 15 %. 3. Verwechselt: höchstens 3 %.
4. Nicht nerven: Fragen bei höchstens 20 % aller Sätze, bei höchstens 5 % der Sätze ohne Fakt, höchstens ein Drittel der Fragen unnötig.
5. Antworten: mindestens 85 % richtig verstanden, bei höchstens 5 % ein falscher Fakt gemerkt.
Bestanden, wenn 1 bis 5 halten.
Getrennt davon das Lernen im Netz (Wer.uebe): Er lernt aus den Antworten zu g3 und einer Hälfte von g4 und wird ohne Rückfragen an der anderen Hälfte geprüft, dann umgekehrt. Es bleibt nur an, wenn falsch Gemerktes sinkt und erkannt um höchstens 3 Punkte fällt.

## Messung 3, Rückfragen (28.12.2026): Punkte 1 bis 4 GEHALTEN, Punkt 5 VERFEHLT
| | ohne Rückfragen | mit | Hürde |
|---|---|---|---|
| 1. über andere erkannt (110 Sätze) | 55,7 % | 71,0 % (93/131) | ≥ 65 % |
| 2. falsch gemerkt, alle | 10,1 % | 8,4 % (18/214) | ≤ 15 % |
| 3. verwechselt | 0,4 % | 0,4 % (1/240) | ≤ 3 % |
| 4. Fragen | | 16,3 % der Sätze (39/240), bei Sätzen ohne Fakt 0/50, unnötig 3 von 39 | ≤ 20 %, ≤ 5 %, ≤ 1/3 |
| 5. Antworten verstanden | | 60 % (72/120), falscher Fakt gemerkt 0,8 % | ≥ 85 %, ≤ 5 % |

1 und 2 rechnen mit fehlerfrei verstandenen Antworten.
Lernen im Netz aus rund 50 Antworten: erkannt 62,4 statt 60,5 %, falsch gemerkt 9,8 statt 10,1 %. Regel gehalten, bleibt an, aber der Unterschied ist klein und nicht belegt.
Rohausgabe messung/messung3.txt. Feste Wörter für ja und nein reichten nicht. Neu liest ein kleines Netz die Antworten (rueckfrage.npz, 1580 Übungsantworten, darin die verbrauchte Liste antworten1).

## Festgelegt vor der zweiten Messung der Antworten
Einmal an geheim/antworten2.jsonl (160 Fälle, eigener Schreiber), Schwelle 0,7, gewählt an zurückgehaltenen Übungsschreibern (79 bis 90 % verstanden, 4 bis 6 % falscher Fakt). Dieselbe Hürde: mindestens 85 % verstanden, höchstens 5 % falscher Fakt gemerkt.

## Messung 4, Antworten auf Rückfragen (28.12.2026, einmal, 160 geheime Fälle): BESTANDEN
93,8 % verstanden (150/160; ja 52/55, berichtigt 54/60, nein 20/20, anderes 24/25), falscher Fakt gemerkt 1 von 160 (0,6 %). Damit halten alle fünf Punkte der dritten Runde, Punkt 5 im zweiten Anlauf.
Nach der Messung geändert: Ist er bei der Art der Antwort unsicher, redet er normal weiter, statt "dann merke ich mir das nicht" zu sagen. Dieselben Fälle geben danach dieselben Zahlen.
Nicht gemessen: beides hintereinander im echten Chat (Frage stellen und getippte Antwort lesen), echte Antworten von Menschen. Alle Sätze sind von Claude Sonnet. Verbraucht: g4, antworten1, antworten2.
