# Versuch: Hilft in Minecraft das Wissen früherer Leben?

Plan, Hürde und Messungen: Ende von `../gemeinsam/HUERDEN.md`. Vom Nutzer erlaubt am 28.12.2026, 10:49 UTC (Testserver).

- `grundwissen.wissen` (2,2 MB, sha256 c1b8cec5162b...): aus zwölf Leben, 179.326 Erfahrungen: Kortex bis Kortex10 vom ersten Server (Stand 11:18 UTC) und Kortex2, Kortex4 vom Testserver (Stand 10:34 UTC). Keines mit Werkzeug-Meldung. Auf dem Server nach `gruppe2/daten/grundwissen.wissen`, dort nie "wissen" aufrufen.
- `start.patch` (auf start.py aus R10): GRUNDWISSEN=Nummern (leer = alle), ZWISCHENZIELE=Liste. Fehlt die Datei, steht "ACHTUNG" im Protokoll.
- Laden und Lernen dauern rund 90 Sekunden je Start. So lange steht der Spieler still; gezählt wird ab der ersten Handlung.
- Geprüft an 674 Lagen aus drei Server-Tagebüchern: Plan bis Ofen in allen, bis Eisenbarren in keiner. Woher Roheisen kommt, weiß keines der zwölf Leben sicher.

| Abschnitt | GRUNDWISSEN |
|---|---|
| a01, a04, a05, a08, a09, a12 | 1,3,5 |
| a02, a03, a06, a07, a10, a11 | 2,4 |

Tagebücher je Abschnitt als Kortex.db bis Kortex5.db nach `pterodactyl/server-stand/wissen/a01` bis `a12`.
Auswerten: in `../gemeinsam`: `python pruefen/wissen_server.py <ordner>/a01=1,3,5 <ordner>/a02=2,4 ...`

## Ergebnis (29.12.2026): Hürde verfehlt
Stufen 1,33 statt 0,87 (p = 0,36), Tode 8,77 statt 6,80 (p = 0,059). Einzelheiten am Ende von `../gemeinsam/HUERDEN.md`. `ursachen.py` und `tode.py` sind die nachträglichen Auszählungen (erwarten Kopien der Tagebücher in /tmp/wv/a01 bis a12).
