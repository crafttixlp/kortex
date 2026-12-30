# Sprechen lernen wie ein Mensch: Stufe 1 und 2 (30.12.2026)

Auftrag von Le: Kortex soll selbst sprechen lernen und es weitergeben können. Nicht im Kern, kein Schalter, auf keinem Server.
Er fängt ohne ein einziges Wort an, hört Sätze zu dem, was er gerade erlebt, probiert selbst Wörter und merkt, ob man ihn versteht. Kein Netz, keine Wortliste, keine Grammatik, nur Standardbibliothek. 3000 Sätze lernt er in unter einer Sekunde.

| nach 3000 Sätzen, 304 fremde Prüfsätze | Lehrer | feste Muster | nur Mitzählen | zweiter Kortex, hört nur den ersten |
|---|---|---|---|---|
| versteht, was geschieht (5 Lagen) | **78 %** | 67 % | 76 % | 61 % |
| versteht das genannte Ding (von 30) | **98 %** | 91 % | 70 % | 90 % |
| versteht nie gehörte Verbindungen | 35 % | **61 %** | 15 % | 11 % |
| sagt verständliche einzelne Wörter | 100 % | 100 % | 100 % | 100 % |

Er lernt sie nach und nach: für "gestorben" sagt er in einem Leben erst "war", dann "tot".

- `ohr.py`: hören, verstehen, ein Wort sagen. `welt.py`: Erlebnisse und ein Zuhörer. `messen.py`, `auswerten.py`. `zeigen.py`: ausprobieren, `python zeigen.py 1 "achtung ein creeper"`.
- `saetze/lehrer.jsonl`: 960 Lehrersätze. Einzelne sind schief oder passen schlecht, das blieb absichtlich so.

**Nachtrag, zweite Messung am selben Tag:** Nie gehörte Verbindungen versteht er jetzt zu 73 % (vorher 54, feste Muster 56 %, neue Prüfsätze). Dafür bekannte zu 76 statt 86 %. Der zweite Kortex versteht nur 61 % von dem, was der erste versteht. Einzelheiten: `HUERDEN.md`.

## Grenzen
- Die Erlebnisse sind nachgestellt (Häufigkeit von Hunger und Feinden vom Server), nicht aus echten Tagebüchern. Es sind fünf Lagen.
- Er sagt einzelne Wörter, keine Sätze. Wortstellung kennt er nicht.
- Der Zuhörer ist eine Liste deutscher Wortstämme. Ein Mensch reagiert anders.
- Lehrer und Prüfer sind Sprachmodelle. Der eigentliche Beweis sind Sätze von echten Menschen.

## Weiter
1. Prüfen mit Sätzen von Le, die niemand vorher sieht.
2. Weitergeben: Der Meister soll abwechslungsreicher sprechen.
3. Stufe 3: zwei Wörter und kurze Sätze, der Lehrer wiederholt sie richtig.
4. Echte Erlebnisse aus Server-Tagebüchern, dann der Weg in den Kern (`kortex/worte.py` lernt schon Bitten, das gehört zusammen).
