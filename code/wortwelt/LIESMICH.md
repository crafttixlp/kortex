# Wortwelt: Wörter durch Erleben lernen

Eine kleine Wohnung mit Spielzeug, Möbeln, Tieren und simulierten Eltern. Kortex sieht nur Zahlen (Farbe, Form, Größe) und Kennungen wie "x17" und hört Wörter als fremde Zeichenfolgen. Kein Sprachmodell, keine Wortliste.
- `kortex/worte.py`: das Lernen (Schalter `worte`, aus). Der übrige Kern ist eine Kopie von `../gemeinsam/kortex`, geändert nur in `gehirn.py` (nach `worte` suchen).
- `welt/zuhause.py`: Welt, Eltern und ihre deutsche Grammatik. `Zuhause(saat, erfunden=True)` ersetzt alle Wörter durch erfundene.
- `SCHNITTSTELLE-WORTE.md`: was ein Körper dafür melden muss.
- Prüfen: `python pruefen/test_worte.py`. Zuschauen im Text: `python pruefen/leben.py 1000 1001 3000 kortex x`. Messen: `pruefen/messen_worte.py`. Schnell einstellen ohne Kern: `pruefen/schnell.py`. Ergebnis: `HUERDEN.md`.

## So lernt er
Zu jedem Wort merkt er sich, wie die Dinge aussahen, um die es ging, und was getan wurde. Worin sich diese Dinge gleichen und von allen anderen abheben, das meint das Wort: bei "rot" die Farbe, bei "ball" die Form, bei "den" nichts. Eine Bitte deutet er, indem er alle Möglichkeiten vergleicht und die wahrscheinlichste tut. Lob und "nein" zeigen ihm, ob es stimmte.
Vorgegeben sind Tonfall, Blickrichtung und dass Zusammengehöriges im Satz beieinander steht. Dass er beim Hören einer Bitte ihr folgen will, solange ihm nichts fehlt, ist ebenfalls vorgegeben.

## Stufe 2
Sprechen, "nicht" und freie Sätze liegen in `stufe2/` (eigene Kopie, eigene HUERDEN mit Ergebnis). Seit 28.12.2026 im Kern, ausgeschaltet (Schalter `worte` und `sagen`), auf Entscheidung des Koordinators trotz einer verfehlten Teilhürde. Einschalten erst nach Zustimmung des Nutzers.

## Entfernte Zwischenstufen (30.12.2026)
Der Python-Code in `heim/`, `garten/`, `stufe2/`, `stufe3/`, `wege/`, `zahlen/` und `frei/` ist entfernt, letzter Stand: Tag `vor-aufraeumen`. Notizen, Hürden und Ergebnisse bleiben dort. Weiter geht es in `namen/`.
