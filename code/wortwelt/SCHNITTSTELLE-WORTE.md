# Vorschlag: Gesprochenes hören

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
