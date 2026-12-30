# VERSTEHEN im Spielchat (Plan vom 28.12.2026, festgelegt vor dem ersten Einschalten)
Schalter: `VERSTEHEN=1,3` (Nummern wie SCHEU, leer = niemand), wirkt nur mit SPIELCHAT=ja und PERSONEN=ja. Damit versteht er, von wem ein Satz handelt, und fragt bei Unsicherheit einmal nach.
- `spielchat.patch` (auf code/gemeinsam/) und `start.patch` (auf pterodactyl/start.py), Ausgangsstand 28.12., 21:15 UTC. Anwenden im Ordner darüber mit `patch -p1`.
- Ins Paket, alles aus einem Stand: `sprechen/` ganz (neu: wer.py, wer.npz, rueckfrage.py, rueckfrage.npz, jetzt.py), `spielchat/__init__.py`, `start.py`, Zeile `VERSTEHEN=` in einstellungen.txt. Die `*_ueben.py` braucht der Server nicht. Das Paket wächst um rund 13 MB.
- Braucht numpy (start.py holt es). Fehlt es, bleibt VERSTEHEN still aus, der Spielchat läuft weiter. Speicher: rund 30 MB je Kortex, sobald ihn jemand anspricht. Rechenzeit: wenige Millisekunden je Nachricht, nach je zehn Antworten einmal etwa 0,4 Sekunden.
- Auf Handlungen im Spiel wirkt es nicht. Gelerntes steht im Chat-Tagebuch (daten/chat/), nicht im Leben. Zurück auf eine ältere Fassung ist deshalb unkritisch.

## Reihenfolge
1. Paket mit VERSTEHEN leer. Auf dem ersten Server bleibt es leer.
2. Der Versuch "Ich stecke fest" auf dem Testserver läuft mit unverändertem Paket und ohne VERSTEHEN zu Ende.
3. Danach auf dem Testserver VERSTEHEN=1,2,3,4,5. Vorprobe 10 Minuten: Absturz, "Spielchat aus" im Protokoll, Speicher.
4. Danach im echten Chat. Es zählt nur, was Menschen von sich aus schreiben.

## Woran wir messen
Aus dem Chat-Tagebuch: jede Rückfrage mit Antwort und jeder gemerkte Fakt samt Satz, dazu das Protokoll.
- Sofort aus: ein Absturz oder "Spielchat aus", der an VERSTEHEN liegt.
- Weiter an, sobald 30 Aussagesätze von Menschen da sind und gilt: höchstens 15 % falsch gemerkt, nichts über andere beim Sprecher (höchstens 1), Rückfrage bei höchstens 20 % der Nachrichten.
- Sind es weniger als 30, bleibt das Ergebnis offen und wird auch so berichtet.

## Abgesprochen (28.12.2026, 21:12 UTC)
Server-Thread: Testserver ab etwa 29.12., 14:30 UTC, nach "Ich stecke fest". Koordinator: Le nicht um Sätze bitten. Unter 30 Sätzen bleibt das Ergebnis offen, und VERSTEHEN geht nicht auf den ersten Server. Sobald es eingeschaltet ist, dem Koordinator Bescheid geben.

28.12., 22:10 UTC: VERSTEHEN ist in R15 enthalten (Testserver, vor "Ich stecke fest"), Schalter leer. Zum Einschalten reicht danach die Einstellung, ein neues Paket ist nicht nötig.

29.12., 08:59 UTC: VERSTEHEN=1,2,3,4,5 läuft auf dem Testserver (R15, Port 45322). Erste 11 Minuten ohne Absturz und ohne "Spielchat aus". Noch hat niemand geschrieben, das Verstehen und der Speicher im Gespräch sind also ungeprüft. Chat-Tagebuch: gruppe2/daten/chat/, holt der Server-Thread auf Anfrage.
