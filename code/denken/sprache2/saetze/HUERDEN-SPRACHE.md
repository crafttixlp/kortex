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
