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
