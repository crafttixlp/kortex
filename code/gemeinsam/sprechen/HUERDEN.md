# Hürden für das Verstehen im Chat (festgelegt am 27.12.2026, vor der Messung)

Eingestellt mit 1000 Sätzen (`daten/lernen.jsonl`, `daten/einstellen.jsonl`). Gemessen wird einmal mit 300 anderen Sätzen (`daten/messen.jsonl`), die bis dahin nicht angesehen wurden.
Alle Sätze hat ein Sprachmodell (Claude Sonnet) nach derselben Anleitung geschrieben und beschriftet, ohne den Code zu kennen. Echte Menschen schreiben anders.
Punkte je Nachricht = Mittel aus: Art richtig, Thema richtig, Fakten (F1). "Belegt" heißt: 95-%-Spanne ohne 0, gepaart je Nachricht.

1. Alles zusammen ist belegt besser als der bisherige Chat (Stichwörter).
2. Jeder Teil (Muster, kleines Netz, Prüfung) bleibt nur an, wenn das Ganze ohne ihn belegt schlechter ist. Sonst wird er abgeschaltet, es sei denn, er wird für etwas anderes gebraucht, was hier nicht gemessen wird; das muss dann dabeistehen.

## Erste Messung (276 Sätze, 24 doppelte entfernt)
1 bestanden: 0,750 gegen 0,563 (+0,187 [+0,135, +0,238]). 2: Für keinen Teil einzeln belegt (Muster +0,007 [-0,001, +0,017], Netz +0,031 [-0,006, +0,067], Prüfung +0,002 [+0,000, +0,006]); alle drei zusammen aber gegen nur Regeln +0,054 [+0,014, +0,094].
Die Sätze waren zu wenige, um die Teile zu trennen, und zeigten einen Fehler: Das Netz hielt fremde einzelne Wörter ("piroggen") für Ja oder Nein. Er ist behoben, diese Sätze gelten jetzt als Übungssätze.

## Zweite Messung (festgelegt vor dem Ansehen)
600 neue Sätze, zwei Verfasser (Claude Sonnet und Claude Opus), `daten/messen2.jsonl`. Dieselben Hürden 1 und 2. Es gibt keine dritte Messung.

Ergebnis (577 Sätze, 23 doppelte entfernt): 0,728 gegen 0,600 beim bisherigen Chat (+0,127 [+0,102, +0,154]), Hürde 1 bestanden.
Netz bleibt (+0,049 [+0,032, +0,066]). Muster bleiben (+0,007 [+0,002, +0,012], klein). Prüfung ohne belegten Nutzen (+0,000 [+0,000, +0,001]), daher aus.
# Hürden für den Ausbau der Sprache (festgelegt am 27.12.2026, vor dem Schreiben der Testsätze)

Eingestellt wird mit den alten Sätzen (`../daten/*.jsonl`, alle verbraucht) und neuen Übungssätzen (`lernen/`). Gemessen wird genau einmal mit geheimen Sätzen (`geheim/`), die andere Verfasser ohne Kenntnis von Code und Übungssätzen schreiben und die vorher niemand ansieht. Doppelte zu den Übungssätzen fliegen vorher raus. "Belegt": 95-%-Spanne ohne 0, gepaart je Nachricht.
Alle Sätze stammen von Claude-Modellen, nicht von echten Menschen.

1. Aussagen: Neu ist belegt besser als der heutige Stand (Punkte wie bisher: Art, Thema, Fakten).
2. Wortfinder (gelerntes Finden der Fakten): bleibt nur an, wenn Neu ohne ihn belegt schlechter ist.
3. Fragen: Die Absicht wird in mindestens 70 % der geheimen Fragen richtig erkannt. Das Netz dafür bleibt nur, wenn Regeln allein belegt schlechter sind.
4. Erzählen über sich: 120 geheime Fragen an Kortexe aus frischen Übungsleben (Saaten 83000 bis 83011). Ein Prüfer (Claude), der nicht weiß, welche Fassung es ist, bekommt Tagebuch-Auszug, Frage und Antwort. Bestanden, wenn höchstens 5 % der neuen Antworten etwas Falsches behaupten und belegt mehr Antworten zur Frage passen als heute.
Was eine Hürde verfehlt, wird nicht eingebaut, und das steht dann im Bericht.

## Ergebnis der ersten Messung (27.12.2026)
1. Aussagen (588): 0,764 gegen 0,691, Unterschied +0,073 [+0,053; +0,093]. Bestanden.
2. Ohne Wortfinder 0,723, Unterschied +0,041 [+0,027; +0,055]. Bleibt an.
3. Fragen (359): 0,891 richtig, nur Regeln 0,270. Bestanden, Netz bleibt.
4. Erzählen (120): passend 92 gegen 15 (belegt), falsch 11 gegen 13, also 9,2 % statt höchstens 5 %. **Verfehlt.**

## Zweite Messung zu Hürde 4 (festgelegt, bevor etwas geändert wurde)
Gleiche Hürde, gleicher Prüfauftrag, 120 andere Fragen aus dem geheimen Vorrat (Texte bisher von niemandem beim Einstellen gelesen, nur in der Summe von Hürde 3 enthalten), neue Leben 83012 bis 83023. Genau einmal. Wird sie wieder verfehlt, wird das Erzählen nicht eingebaut.

### Ergebnis der zweiten Messung (27.12.2026)
120 Fragen, 12 neue Leben, zwei blinde Prüfer (Claude Sonnet, je die Hälfte): falsch 1 gegen 11 (0,8 %), passend 86 gegen 22, Unterschied +0,533 [+0,442; +0,633]. **Bestanden, eingebaut.** 22 der neuen Antworten konnte der Prüfer am Tagebuch-Auszug nicht ganz prüfen.
Geändert zwischen beiden Messungen: Warum-Fragen bestätigen keine unbekannte Behauptung mehr, gezählt wird nur Gelungenes, Bedingungen werden als Beobachtung gesagt.
Die geheimen Aussagen und Fragen sind damit verbraucht, die Saaten 83000 bis 83023 auch.

## Satzformen beim Chatten lernen (27.12.2026)
Hürden und beide Messungen: `code/denken/formen/HUERDEN-FORMEN.md`. Erste Messung an Hürde 2 gescheitert (+2,5 Prozentpunkte Falsches), strenger gemacht, zweite mit neuen Sätzen bestanden: nach einmal Erklären Fakten-F1 0,343 auf 0,556, +1,7 Prozentpunkte Falsches bei ähnlichen Sätzen (erlaubt 2), 82 von 82 falschen Formen verlernt. Sagen: 2 von 92 Sätzen falsch, 48 besser, 8 schlechter.

## Aus fertigen Texten lernen (27.12.2026)
`lesen.py`, Hürden und Ergebnis: `code/denken/texte/HUERDEN-TEXTE.md`. Sätze versteht er danach nicht besser (Hürde 1 verfehlt). Belegt besser: Wörter einordnen; Geschlecht zu 96 % richtig. Nur das ist eingebaut, und es wirkt erst, wenn man ihm Texte gibt.

## Satzregeln selbst finden (27.12.2026)
Bestanden: erfundene Verben 91 % richtig (traut sich bei 76 %), Frage 100 %, weil 97 %, Fall 100 % (traut sich bei 64 %), Verlernen vollständig, keine neuen falschen Fakten, im Gespräch 76 besser und 10 schlechter von 86 (im zweiten Anlauf; der erste hatte 9 % falsche Antworten). Verfehlt und nicht eingebaut: Mehrzahl (79,8 statt 80 %). Einzelheiten: `code/denken/regeln/HUERDEN-REGELN.md`.
