# Hürden: aus fertigen Texten lernen (festgelegt am 27.12.2026, vor dem Bauen; geheime Sätze sind geschrieben, aber von niemandem gelesen)

Text zum Messen: Paket `fortunes-de` (GPL-2+, Zitate, Witze, Rezepte, Sprüche; rund 460.000 Wörter), ohne Bedeutungsangaben.
Eingestellt wird mit schon verbrauchten Sätzen. Gemessen wird einmal mit 300 geheimen Aussagen (`geheim/`). "Belegt": 95-%-Spanne ohne 0, gepaart je Satz.

1. Verstehen: Fakten-F1 auf den geheimen Aussagen ist nach dem Lesen belegt besser als vorher.
2. Nichts erfinden: höchstens 1 Prozentpunkt mehr Sätze mit einem falschen Fakt.
3. Wortschatz: Bei bekannten Wörtern, deren Bedeutung man ihm wegnimmt, errät er die Kategorie nach dem Lesen belegt öfter richtig, ohne öfter falsch zu raten.
4. Satzbau: Das Geschlecht (der, die, das), das er sich aus Texten erschließt, stimmt bei mindestens 95 % der Wörter, bei denen er sich sicher ist (Gegenprobe von Hand).
5. Aus einem Text entsteht nie ein Fakt über eine Person und nie ein Erlebnis (Test im Code).
1 und 2 entscheiden über "versteht besser". Werden sie verfehlt, 3 und 4 aber geschafft, bleibt nur der jeweils bestandene Teil, und das wird Le so gesagt.

## Ergebnis (27.12.2026, einmal gemessen, 300 geheime Aussagen)
- 1 **verfehlt**: Fakten-F1 0,667 vorher und nachher, kein Satz anders. 2 bestanden (kein Unterschied).
- 3 bestanden: Kategorie weggenommener Wörter richtig 0,336 auf 0,405 [+0,048; +0,090], falsch 0,139 auf 0,135.
- 4 bestanden: 144 von 150 (96 %), Gegenprobe von Hand durch Claude. Die Fehler sind Mehrzahlformen.
- 5 bestanden (`test_lesen.py`).
- Versuch, Wortgruppen aus den Texten in den Wortfinder zu geben (Nachbarn, 60 und 250 Gruppen, neu geübt, 3 Saaten, verbrauchte Sätze): -0,004 bis +0,008, nichts belegt, nicht eingebaut.
Eingebaut bleibt: Artikel beim Sprechen ("Bei dir gibt es einen Hund") und eine Vermutung, was ein unbekanntes Wort ist. Satzformen lernt er aus rohen Texten nicht.
