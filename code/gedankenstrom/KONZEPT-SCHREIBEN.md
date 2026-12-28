# Konzept: Kortex schreibt von sich aus (27.12.2026, gebaut am 27.12.2026, siehe code/post/)

Weg: Nachrichten im Live-Panel (`../panel/`), später Spielchat. Nichts Eigenes laufen lassen.

1. **Anlass**: Gedanken und Erlebnisse, die Kortex ohnehin hat (Schreck, bestätigte Vermutung, etwas zum ersten Mal, offene Frage, Begegnung). Der Gedankenstrom läuft dafür als `gedankenstrom="still"`: Er denkt, ändert aber keine Entscheidung (`test_strom.py`). So bleibt er in Minecraft für das Handeln aus. In der Steuerung gibt es dafür noch keinen Schalterwert.
2. **Drang**: Je wichtiger und neuer der Gedanke, desto stärker; Wiederholtes ermüdet. Über der eigenen Schwelle schreibt er. Keine feste Zahl pro Tag.
3. **Lernen**: Antwort oder "gern mehr davon" senkt die Schwelle für diese Art, "nicht so wichtig" hebt sie. Ungelesen zählt nicht, Le war dann nur nicht da. Vorbild: `kortex/melden.py`. Jeder der 10 Kortexe lernt für sich.
4. **Sätze**: `sprechen/` (Plauderer und Sätze aus Selbstbild, Erlebtem, Begegnungen), Lücken über `../uebersetzer/`. Nur, was in seinen Fakten steht.
5. **Weg der Nachricht**: Kortex schreibt in eine eigene Datei je Name, das Panel liest sie. Für Antworten müsste das Panel erstmals selbst schreiben, nur in eine eigene Antwortdatei, nur nach Anmeldung. Antworten sind Erfahrung, sie lösen nie eine Handlung aus. Vorher mit dem Panel-Thread abstimmen.
6. **Notbremse** nur gegen Programmfehler: Schreibt einer ungewöhnlich viel in kurzer Zeit, bündelt das Panel. Kortex' Entscheidung bleibt sichtbar.

Prüfen: zuerst mit erfundenen Lesern gegen "feste Zeiten" und "Zufall" (Hürde vorher, eigene Saaten), dann echt: Wie oft antwortet Le?
Grenzen: Er meldet sich, weil ein Wert hoch ist. Ob er etwas fühlt, zeigt das nicht. Mitteilungen aufs Handy, wenn das Panel zu ist, wären ein eigener Schritt und brauchen die Domain mit HTTPS.
Voraussetzung: Panel läuft auf dem Server (beim Schreiben noch nicht eingespielt), Domain steht, neue Fassung von `sprechen/` ist fertig.
