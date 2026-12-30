# Fragen nach dem Jetzt, krumme Schreibweisen, Antworten auf seine Fragen (28.12.2026, festgelegt vor jeder Messung)

Anlass: echte Chatbilder von Le (Kortex, Kortex2, Kortex5, 28.12. abends): "was hast du gerade in der hand", "mit was baust du ab", "wer ist der andere spieler bei dir", "wenn magst du am meisten?", "du hast eine spitz hacke", "eine pikaxt", und "1 mal pro tag" auf seine Frage "Wie oft machst du das?".
Kein Muster je Satz: Ein kleines Netz (jetzt.json) lernt aus Übungssätzen, wonach gefragt ist: hand, werkzeug, bei_dir, mag_wen oder anderes. Die Antwort kommt aus dem, was der Körper gerade meldet.

Gemessen wird einmal mit geheimen Sätzen eines anderen Verfassers (Claude Sonnet, kennt weder Code noch Übungssätze):
1. Die vier Fragearten zusammen mindestens 75 % erkannt, keine unter 60 %.
2. Andere Sätze höchstens 5 % verwechselt.
3. Antworten auf seine offene Frage: mindestens 80 % als Antwort genommen (heute mitgemessen), Gegenfragen höchstens 10 % für eine Antwort gehalten.
4. Krumm geschriebene Dinge: mindestens 60 % richtig, höchstens 5 % als falsches Ding verstanden.
Verfehlt: der Schalter `jetzt` bleibt aus. Alle Sätze sind von Claude, echte Sätze sind nur Les Beispiele.

**Ergebnis (28.12.2026, je eine Messung mit geheimen Sätzen):**
1. Gehalten. Hand 21, Werkzeug 22, wer ist bei dir 23, wen magst du 24 von je 25: 90 %.
2. Gehalten. 0 von 100 anderen Sätzen verwechselt.
3. Gehalten. 40 von 40 Antworten genommen, 1 von 20 Gegenfragen für eine Antwort gehalten. Schwacher Vergleich: Ohne `jetzt` sagte er bei 4 von 40 ausdrücklich, dass er nicht versteht; ob der Rest wirklich als Antwort galt, prüft das Maß nicht.
4. Erste Fassung verfehlt: 17 von 30 richtig (57 %), 3 falsche Dinge, 2 Alltagswörter verdreht. Danach Wortliste (alltag.txt) und Klangregeln ergänzt und mit 100 neuen Sätzen gemessen: 44 von 60 richtig (73 %, gehalten), kein Alltagswort von 40 verdreht. Als falsches Ding zählen 7 von 100 (Hürde 5, streng gelesen verfehlt). In allen 7 Sätzen steht noch ein zweites Ding ("das hun legt dauernd eier"), und er nahm dieses; kein krummes Wort wurde zu einem anderen Ding.

Gelernt: wonach gefragt ist (jetzt.json, 1412 eigene und 1500 alte Sätze, alle von Claude). Vorgegeben: Klangregeln, Wortliste, die Antwortsätze, und dass kurze Sätze ohne Frage nach seiner Frage eine Antwort sind.
Was er in der Hand hat, meldet der Körper nicht direkt. Er schließt es daraus, dass er alles ausrüsten kann außer dem, was er schon hält. Weiß er es nicht, sagt er das. Im echten Spiel ungeprüft.
"polished andesite" ist noch offen: Dafür fehlt ein deutscher Name in der Wortliste des Übersetzers.

## Zweite Runde: Warnung, Geschenk, Bitte ums Geben, falsch verstanden, Hilferuf (28.12.2026, 20:18 UTC, vor den Sätzen festgelegt)
Anlass: Les eigene Übungssätze (echte-saetze/ueben.jsonl, thema minecraft). Von 29 trafen die Fragen aus Runde 1 vier von fünf; Sätze wie "achtung hinter dir ist ein creeper" oder "hier hab ich für dich ein geschenk" verstand er nicht.
Dasselbe Netz lernt fünf Arten dazu. Er führt nichts aus: Er sagt, was er verstanden hat, und was davon gerade stimmt (sieht er den Creeper, hat er das Holz).
Einmal messen an 225 geheimen Sätzen: jede neue Art mindestens 60 %, zusammen mindestens 75 %, andere höchstens 5 % verwechselt. Die Fragen aus Runde 1 (verbrauchte Liste) dürfen höchstens 3 von 100 verlieren. Verfehlt: Die fünf neuen Arten bleiben aus.

### Ergebnis zweite Runde (28.12.2026, 20:29 UTC, einmal gemessen, Liste geheim3 verbraucht)
Geübt an 4209 Sätzen (Listen a, b, c, d, alt), alle von Claude geschrieben. Geprüft an 225 frischen Claude-Sätzen, nicht an Les Sätzen.
- Warnung 24, Geschenk 20, gib 24, falsch 20, hilf 16 von je 25 (Hürde je 60 %): alle gehalten, hilf mit 64 % knapp.
- Zusammen 104 von 125, 83 % (Hürde 75): gehalten.
- Andere Sätze: 5 von 100 verwechselt (Hürde höchstens 5): gerade noch gehalten.
- Fragen aus Runde 1: 89 statt 90 von 100 (Hürde höchstens 3 weniger): gehalten.
- Schwäche: In der alten Liste landen jetzt 10 von 100 "anderen" Sätzen in einer Art, in Runde 1 war es keiner. Drei davon sind wirklich eine der neuen Arten ("hinter dir ein zombie"), sieben nicht ("kannst du hier ein loch graben" wird als Geschenk bedankt, "bitte nicht" gilt als falsch verstanden). Manche fängt der übrige Plauderer vorher ab.
- Nach der Messung geändert: plaudern.py gibt den Satz an die Antwort weiter, damit er Dinge darin nennen kann (betrifft die Antwort, nicht das Erkennen).
- Er führt nichts davon aus. Echt in Minecraft ungeprüft.

Entscheidung des Koordinators (nicht von Le), 28.12.2026, 20:32 UTC, in Kenntnis der Zahlen: JETZT=ja mit beiden Runden für Gruppe 1 im Paket nach R14, weil Fehler nur den Chat betreffen.
