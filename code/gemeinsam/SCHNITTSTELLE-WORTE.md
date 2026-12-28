# Hören und sprechen

Ergänzt `../SCHNITTSTELLE.md` und SCHNITTSTELLE-EIGENSCHAFTEN.md. Freiwillig; wirkt nur mit `Schalter(worte=True)`.

Körper -> Kortex
- `ereignis` mit art "gehoert", daten {wer, worte: [...], melodie, blick?, gesehen?}:
  - `worte`: der Satz, in Wörter zerlegt, sonst nichts dazu. Nie sagen, was sie bedeuten.
  - `melodie`: Tonfall: "zeigen", "warnung", "bitte", "lob", "tadel", "bericht".
  - `blick`: worauf der Sprecher schaut (Name aus `bloecke`/`wesen`), bei "zeigen" und "warnung".
  - `gesehen`: [fähigkeit, ding, ziel oder null], wenn Kortex gerade sieht, wie jemand anderes das tut. Fehlt es bei "bericht", geht es wohl um Kortex' eigene letzte Handlung.
- `eigenschaften`: Zahlen zum Aussehen, in jeder Wahrnehmung für alles Sichtbare und das in der Hand.
- Im `hallo` je Argument freiwillig `arten`: ["block", "wesen"] und `haelt`: true (die Fähigkeit wirkt mit dem, was er in der Hand hat).
- Fähigkeit `schau` ohne Argument: Damit zeigt Kortex nach einer Bitte, dass er fertig ist. Danach kommt "lob" oder "tadel".

Sprechen (freiwillig, `sprechen.py`)
- Nur mit `Schalter(worte=True, sagen=True)`. Im `hallo` `sprache`: Name der Fähigkeit, mit der er spricht, etwa "sage". Fehlt das, schweigt er.
- Kortex -> Körper: Handlung "sage" mit {worte: [...]}. Im Tagebuch steht "sage:fähigkeit|worte". Was er damit verlangt, bleibt sein Geheimnis: Der Körper gibt nur die Worte weiter.
- `eigenschaften` enthält zusätzlich "ich": sein eigenes Aussehen. Nur so kann er "mir" von anderen Personen unterscheiden.
- `ergebnis.grund` bei Misserfolg immer gleich benennen ("zu hoch", "klemmt"): Er lernt je Grund, was hilft.
- Melodie "frage" für Rückfragen. Tut jemand etwas für ihn, `gesehen` melden, bei Übergaben mit "ich" als Ziel.
