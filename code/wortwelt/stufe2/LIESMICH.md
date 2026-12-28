# Wortwelt: Wörter durch Erleben lernen

Eine kleine Wohnung mit Spielzeug, Möbeln, Tieren und simulierten Eltern. Kortex sieht nur Zahlen (Farbe, Form, Größe) und Kennungen wie "x17" und hört Wörter als fremde Zeichenfolgen. Kein Sprachmodell, keine Wortliste.
- `kortex/worte.py`: das Lernen (Schalter `worte`, aus). Der übrige Kern ist eine Kopie von `../gemeinsam/kortex`, geändert nur in `gehirn.py` (nach `worte` suchen).
- `welt/zuhause.py`: Welt, Eltern und ihre deutsche Grammatik. `Zuhause(saat, erfunden=True)` ersetzt alle Wörter durch erfundene.
- `SCHNITTSTELLE-WORTE.md`: was ein Körper dafür melden muss.
- Prüfen: `python pruefen/test_worte.py`. Zuschauen im Text: `python pruefen/leben.py 1000 1001 3000 kortex x`. Messen: `pruefen/messen_worte.py`. Schnell einstellen ohne Kern: `pruefen/schnell.py`. Ergebnis: `HUERDEN.md`.

## So lernt er
Zu jedem Wort merkt er sich, wie die Dinge aussahen, um die es ging, und was getan wurde. Worin sich diese Dinge gleichen und von allen anderen abheben, das meint das Wort: bei "rot" die Farbe, bei "ball" die Form, bei "den" nichts. Eine Bitte deutet er, indem er alle Möglichkeiten vergleicht und die wahrscheinlichste tut. Lob und "nein" zeigen ihm, ob es stimmte.
Vorgegeben sind Tonfall, Blickrichtung und dass Zusammengehöriges im Satz beieinander steht. Dass er beim Hören einer Bitte ihr folgen will, solange ihm nichts fehlt, ist ebenfalls vorgegeben.

## Stufe 2: sprechen, "nicht", freie Sätze
- `kortex/sprechen.py`: Klappt etwas nicht, kann er etwas sagen. Kein Satz ist vorgegeben. Er wählt gehörte Wörter so, dass er selbst sie richtig verstünde und sie ähnlich klingen wie bei anderen. Er merkt sich, was jemand tat, wenn es danach klappte (je Grund, warum es nicht ging), bei welchen Wörtern andere das Verlangte taten, und ob Reden überhaupt lohnt. Er redet erst, wenn er selbst etwa jede zweite Bitte versteht.
- Vorgegeben ist: dass man bei Misserfolg etwas sagen kann, dass man verständlich sein will, und dass er nach einer Antwort gleich nochmal probiert.
- `worte.py`: drei Lesarten einer Bitte (tu es, lass es, dies aber nicht das). Welche Wörter wofür sprechen, lernt er aus Lob und "nein".
- `welt/saetze_ueben.json` 300 Satzformen, `welt/saetze_geheim.json` 150 zum Prüfen (nach der Messung verbraucht). Beide von Claude geschrieben, nicht von Menschen.
- Messen: `pruefen/messen2.py`. Einstellen: `pruefen/teile.py` mit den Saaten 1000 bis 1011.
- Schalter im Kern: `worte=True` hört und versteht, zusätzlich `sagen=True` spricht. Beide Standard aus, einschalten erst nach Zustimmung des Nutzers.
