# Größeres Sprachnetz für Kortex (Plan, 30.12.2026)
Ziel (Le, 30.12. 01:10): mehr echte Alltagssprache hören und ein etwas größeres Sprachnetz, das Satzbau aus vielen Texten lernt. Was er sagen will, kommt weiter aus seinem Gehirn. Läuft in Kortex auf dem Prozessor.

## Aufbau
- Textnetz: kleines Wortnetz (GPT-Art, 6 Schichten, 256 breit, 12,9 Mio. Gewichte, 32 000 Wörter), gelernt aus ~30 Mio. Wörtern (QUELLEN.md). Training: trainieren.py auf Les RTX 4070 SUPER, 20 000 Schritte in ~14 Minuten.
- Einbau: Beim Sprechen addiert Kortex zu den Wortwerten seines eigenen Sprachteils (drei Netze, Gedanke -> Satz) den Wortwert des Textnetzes, mal einem Gewicht TEXT. Plätze ({ding}, {wie} ...) werden dafür mit dem echten Wort gefüllt. Das Textnetz sagt nur, was gut klingt; was gemeint ist, bleibt beim Gehirn. Seine Selbstprüfung (passt) bleibt.
- Kortex rechnet das Textnetz mit numpy (netz.npz), ohne torch.
- Weg 1 (mehr Alltagssprache hören) steckt im Textnetz: Fremde Sätze haben keinen Gedanken dazu, deshalb lernt sie das Textnetz, nicht der Sprachteil direkt.

## Ablauf
1. TEXT in {0,1; 0,25; 0,5} an Übungsleben (ueben) gegen die Stufe-4-Fassung, Wahl nach neuen Verbindungen und Gesagtem.
2. Fassung einfrieren, Hürden mit SHA-256 festschreiben, dann einmal an frischen Leben ab 176644 (144 Leben).

## Hürden (Entwurf, endgültig vor der Messung)
1. Neue Verbindungen mindestens 3 Punkte über der Stufe-4-Fassung am selben Leben, untere Grenze des Unterschieds über 0.
2. Gesagtes höchstens 1 Punkt schlechter richtig, falsch erzählt <= 1,5 %.
3. Farben, Lagen und Satzarten halten die Hürden 5-7 von Stufe 4.
4. Ein Leben braucht höchstens doppelt so lange.

## GPU
Nicht nötig: 30 Mio. Wörter lernt die 4070 SUPER in einer Viertelstunde. Die Grenze sind die Texte, nicht die Rechenleistung. Mehr Text gäbe es aus der deutschen Wikipedia (CC BY-SA, ~1 Mrd. Wörter, keine Kindersprache): auf der 4070 SUPER etwa eine Nacht, auf einer gemieteten RTX 4090 oder A100 1-2 Stunden. Ein viel größeres Netz liefe in Kortex auf dem Prozessor zu langsam.

## Ergebnis Übungsleben 1001-1012 (30.12.2026 10:06, gebrauchte Leben, nur zum Einstellen)
| Fassung | neu | gesagt richtig | falsch | Lagen neue Paare | Zeit |
|---|---|---|---|---|---|
| jetzt (Stufe 4) | 158/192 82,3 % | 95,9 % | 1,02 % | 92 % | 1x |
| mit CHILDES, TEXT .25 | 160/192 83,3 % | 96,5 % | 1,08 % | 91 % | 2x |
| mit CHILDES, TEXT .1 | 158/192 82,3 % | 96,3 % | 1,02 % | 92 % | 2x |
| ohne CHILDES, TEXT .25 | 161/192 83,9 % | 96,7 % | 0,90 % | 91 % | 2x |
Alle Unterschiede liegen im Rauschen von 12 Leben. Erster Einbau (Textnetz bei jedem Wort, TEXT .25) an 1001: Lagen 6/204 statt 190, 3,2x so langsam: verworfen.
Warum kaum Wirkung: Die Übungswelt hat wenige feste Satzmuster, Kortex trifft sie schon zu ~95 %. Das Textnetz wählt nur zwischen Sätzen, die dasselbe meinen.

## Prüfung „wenig gehört“ (Lagen aus 100 statt 800 Sätzen, Übungsleben 1001-1012, 30.12. 14:35)
jetzt 855/1300 + 800/1155, gesagt richtig 92,1 % (870 s) | mit CHILDES 861 + 807, 93,1 % (2530 s) | ohne CHILDES 858 + 807, 93,1 % (2522 s). Auch hier nur etwa 1 Punkt, 3x so langsam. Die 200er-Runde abgebrochen, sie hätte dasselbe gezeigt.
Schluss: Als Richter über fertige Sätze bringt das Textnetz fast nichts, denn die Sätze kommen weiter aus Kortex' eigenem kleinen Netz. Helfen könnte es nur, wenn es selbst spricht (Gedanke als Eingabe, auf der GPU auf Gedanke->Satz nachtrainiert). Dann lernt Kortex Sprache aber nicht mehr selbst im Leben: Entscheidung von Le.
