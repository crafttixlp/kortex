# Von wem handelt ein Satz, und nachfragen, wenn es unklar ist
"Mein Bruder wohnt in Graz" wird beim Bruder gemerkt, nicht beim Sprecher. Ist er unsicher, fragt er einmal: "Stimmt das: Dein Bruder wohnt in Graz?" Gelernt aus beschrifteten Sätzen, kein Sprachmodell. Stand 28.12.2026: Hürden gehalten, eingebaut in `gemeinsam/sprechen/`, Schalter aus, auf keinem Server.

- Einschalten: `Plauderer(..., wer=Wer.lade(Woerter()), rueck=True)`. Ohne `rueck` nur Verstehen, ohne `wer` alles wie früher. `spielchat/` reicht beides noch nicht durch. Braucht numpy.
- Code: `sprechen/wer.py` (verstehen, aus Antworten lernen), `sprechen/rueckfrage.py` (Frage bauen, Antwort lesen), `sprechen/*_ueben.py` (üben, braucht torch), Netze `wer.npz` und `rueckfrage.npz`, `pruefen/test_wer.py`, `wer_messen.py`, `rueckfrage_messen.py`.
- Sicherungen: `code/sicherung/gemeinsam-sprechen-2026-12-28-vor-wer/` und `-vor-rueckfrage/`.
- `HUERDEN.md`, `messung/`: Hürden und Ergebnisse. `SATZFORMAT.md`, `lernen/`: Übungssätze. `ANTWORTFORMAT.md`, `antworten/`: Übungsantworten. `geheim/`: alles verbraucht. `versuch2/`: Netz ohne die Beispiele zum Mitüben.

Vorgegeben: die acht Beziehungen, der Bau der Frage, Antworten im Wortlaut des Erzählten, Zuordnung von Fragewörtern, ab welcher Sicherheit er fragt (0,5 bis 0,7).
Gelernt: wer gemeint ist, was über ihn gesagt wird, Verneinung, "er" und "sie" aus dem Satz davor, wie sicher er ist, was eine Antwort bedeutet.
Aus Antworten im Betrieb: Der Fakt sitzt sofort. Nach je zehn Antworten stellt er die letzte Schicht des Netzes nach (0,4 Sekunden). Das hilft bisher nur wenig und ist nicht belegt.
Wortgefühl aus Tatoeba (tatoeba.org, CC BY 2.0 FR), 790.323 deutsche Sätze.
