# Live-Panel

Webseite zum Zusehen, läuft auf dem Kortex-Server neben den Kortexen (Port 14684). Nur ansehen, keine Steuerung. Einzige Ausnahme beim Schreiben: Antworten auf Post von Kortex werden in `daten/post/` gespeichert (`post.py`), sie steuern nichts. Nur Python-Standardbibliothek, nichts aus fremden Quellen.

- `panel/`: das Programm (`zugang.py` Passwort und Sitzungen, `sammler.py` liest Tagebücher und konsole.log, `__main__.py` Webserver, `web/` die Seite). Kommt als Ordner `panel/` neben `start.py` ins Paket.
- `start.patch`: startet das Panel aus `start.py` heraus (nachrangig, startet nach einem Absturz neu, `PANEL=nein` schaltet ab).
- `koerper-live.js`: freiwillig, für `minecraft/src/live.js`.
- `DOMAIN.md`: Einrichten von Domain und HTTPS (macht der Nutzer).
- Prüfen: `python3.12 -m unittest pruefen.test_panel`; ansehen mit echten Daten: `pruefen/abspielen.py`, dann `PANEL_DATEN=… PANEL_PRIVAT=… PANEL_OHNE_HTTPS=ja ANZAHL=10 python -m panel` (nur am eigenen Rechner).

## Sicherheit
- Passwort setzt der Nutzer auf der Seite, mit einem Einmalcode aus `.panel/EINRICHTUNGSCODE.txt`. Gespeichert wird nur ein scrypt-Prüfwert in `.panel/`. **`.panel/` nie kopieren, packen oder ausgeben.** Vergessen: `.panel/zugang.json` löschen.
- Ohne HTTPS und am Webserver vorbei antwortet es nur mit einem Hinweis. Geglaubt wird nur dem eigenen Rechner (127.0.0.1, Gateway, SERVER_IP) und `PANEL_PROXY`.
- 5 Fehlversuche je Adresse, 40 insgesamt, je 15 Minuten. Bei 40 kann sich auch der Nutzer so lange nicht neu anmelden; angemeldete Geräte bleiben angemeldet (14 Tage).
- IP-Adressen im Protokoll werden ersetzt. Dateien gibt es nur aus einer festen Liste.

## Grenzen
- Todesursache ist eine Vermutung aus dem Tagebuch, außer der Körper schreibt `Todesmeldung: …`.
- Die Position ist ohne `koerper-live.js` vom Ende der letzten Handlung (bis etwa 1 Minute alt).
- Zeitangaben vor dem ersten Start des Panels sind Spielzeit, weil das Tagebuch keine Uhrzeit hat.

## Zwei Gruppen
Liegt neben `daten/` ein Ordner `gruppe2/` mit eigenem `daten/`, zeigt das Panel beide Gruppen getrennt (Adressen mit `?g=2`). ANZAHL und MC_NAME von Gruppe 2 liest es aus `gruppe2/einstellungen.txt`. Es läuft immer nur ein Panel, im Hauptordner.

## Rangliste und Stufen
Gereiht wird im Browser (`rangliste` in worte.js): weiteste Stufe, dann Tode je Stunde Spielzeit, dann Holz. Unter 10 Minuten Spielzeit zählt die Todesrate noch nicht. Eine Stufe zählt nur, wenn er sie selbst abgebaut oder hergestellt hat (`geschafft` in sammler.py); Gefundenes, Geschenktes und Truheninhalt zählen nicht.
Ändert sich, was gezählt wird: `FORMAT` in sammler.py erhöhen, dann liest das Panel alle Tagebücher neu.

## Neue Fassung einspielen
Ab der Fassung mit Rangliste merkt das Panel selbst, wenn neue Dateien in `panel/` liegen, und startet nach ein bis zwei Minuten allein neu. Die Kortexe laufen dabei weiter.
