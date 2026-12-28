# Herstellen, das Material verschluckt

Befund aus fünf Tagebüchern vom echten Server (Kortex2, 3, 4, 5, 9): Von 645 Versuchen mit vorhandenem Material scheiterten 191 mit "server_lehnt_ab". In 131 davon war Material weg und nichts dafür da. Oft tauchte es viel später wieder auf.
Vermutung, nicht bewiesen: Zutaten oder Ergebnis bleiben im Herstellfeld oder an der Hand hängen und stören auch das nächste Herstellen.
Änderung (herstellen.patch): vor und nach jedem Herstellen das eigene Fenster schließen (der Server legt dann alles zurück), den wahren Bestand holen und bis zu dreimal versuchen.
Geprüft nur mit einer Attrappe (test/logik.js, scheitert ohne die Änderung). Erfolg auf dem Server: "server_lehnt_ab" beim Herstellen deutlich unter 30 %.

Offen: "Event windowOpen did not fire" (je 20 s verloren). In den Tagebüchern traf es drei Kortexe alle an derselben Stelle, -8.5 62 -31.5. Vorschlag: eine Werkbank, die nicht aufgeht, einige Minuten meiden.

## Zweiter Schritt (28.12.): Ursache nachgestellt, ruhig.patch
R1 (Testserver): 142 von 334 Handversuchen meldeten "material_fehlt (nur 0 von 1)". Die Serverstatistik zeigt für Bretter: Der Server hatte sie jedes Mal hergestellt (Kortex5: 71 in der Statistik, 33 ok + 35 + 4 gemeldete Fehlschläge). Kortex lernte also "misslungen", obwohl es klappte. An der Werkbank scheiterten 42 von 127 (server_lehnt_ab, missing ingredient).
Die erste Korrektur sah nach C4 fertig aus (0 von 67), war es aber nicht.
Nachgestellt (test/herstellen.js: echtes Mineflayer gegen nachgebauten Inventar-Server): Ändert der Server beim Herstellen von sich aus einen Platz, z. B. durch Aufgehobenes, schickt er das ganze Fenster neu. Mineflayer hält das für die Antwort auf den nächsten Klick.
Änderung: nach jedem Klick warten, bis der Server 120 ms lang nichts mehr ändert. Im Nachbau 480 von 480 richtig (vorher bei Störung unter 60 %).
Offen: Die Werkbank ist im Nachbau nicht enthalten, dort wird dieselbe Ursache nur vermutet. Auf dem Server ungeprüft.
