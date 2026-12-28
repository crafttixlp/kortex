# Ballast und Nische (28.12.2026)

- `kern.patch`: Kern gibt her, was am wenigsten nützt. In gemeinsam/ eingebaut.
- `koerper.patch`: Fähigkeit `wegwerfen`, `abbauen: nein (inventar_voll)`, Nische für Werkbank, Ofen und Truhe, Test `test/platz.js`.
- `start.patch`: Schalter `BALLAST=1,3` wie SCHEU, setzt `WEGWERFEN=ja`. Ohne ihn meldet der Körper die Fähigkeit nicht. Die Nische gilt immer.
- Hürde und Messung: HUERDEN.md, dort auch die Prüfung für den Testserver. Patches am 28.12. um 15:50 UTC an den heutigen Stand angepasst; platz, logik, herstellen, personen, stein und hinaus bestehen. Auf dem Server ungeprüft.
- Offen: `test/test.js` „zuwenden“ scheiterte mit dem Körper-Patch in 5 von 13 Läufen, ohne in 0 von 14 (kein_weg). Ein weiterer Satz unter Last (je 9, teils abgebrochen): 0 und 0. Ursache nicht gefunden; der Patch berührt diesen Weg nicht.
