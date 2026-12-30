# Spielchat: Kortex antwortet und schreibt von sich aus

An mit `SPIELCHAT=ja` am Körper (nur zusammen mit `PERSONEN=ja`) und `--personen --spielchat NAME` an der Steuerung,
NAME ist sein Name im Spiel. Ohne beide Schalter ändert sich nichts. Kein Sprachmodell.

- **Antworten:** sofort, wenn sein Name fällt oder das Gespräch noch offen ist (2 Minuten). Nennt jemand keinen Namen,
  antwortet zuerst, wer am nächsten steht, sonst einer von höchstens vieren; antwortet einer, schweigen die anderen.
- **Von sich aus:** Was ihn beschäftigt, kommt aus `post/` (Beobachter, Drang). Nur wenn jemand da ist, der kein Kortex ist.
  Er lernt aus der Antwort, ob so etwas interessiert.
- **Unter sich:** Ein Kortex antwortet einem anderen nur auf direkte Anrede, höchstens 2-mal in 10 Minuten.
- **Sicherheit:** Chattext löst nie eine Handlung aus. Der Körper entfernt führende `/`, `§` und Steuerzeichen und schreibt
  höchstens 10 Zeilen je Minute und 120 je Stunde (`minecraft/src/sprich.js`). Ein Fehler schaltet nur den Chat ab.
- **Gedächtnis:** `chat/<Name des Tagebuchs>` neben dem Tagebuch, getrennt davon. Rund 65 MB je Kortex, sobald er antwortet.

Nachrichten: Körper meldet `{"typ":"online","namen":[...]}` und `{"typ":"gesagt","art","an"}`, Gehirn schickt
`{"typ":"sagen","text","art":"antwort"|"gedanke","an","warte":ms}`. Mit `warte` entfällt die Antwort, wenn vorher ein anderer Kortex schreibt.

Fürs Paket nötig: `spielchat/`, `sprechen/`, `chat/`, `post/`, `uebersetzer/`, `woerter/`.
Prüfen: `python pruefen/test_spielchat.py`, im Körper `node test/sprich.js`.
Echter Spielerchat ist im Nachbau nicht prüfbar (er kennt keinen `playerChat`), das muss der Server zeigen.

ANSAGEN=ja (Umgebungsvariable, sonst aus): Er versteht im Spielchat Sätze wie „das ist meine Truhe“ und „geh weg von meiner Truhe“, antwortet passend und merkt sie sich (sprechen/ansage.py). Auf sein Tun wirkt das nicht. Nur der Ton zählt: „geh weg“ und „lass das“ gelten nach einem Griff in eine Kiste als Ärger, Lob und Zuspruch als freundlich (chat/deuten.py).

ZURUFE=ja (Umgebungsvariable, sonst aus): Er versteht auch „und du?“, „das ist interessant“ und „bau dich nach oben“ (sprechen/zuruf.py). Er führt nichts davon aus.

HILFE=ja (Umgebungsvariable, sonst aus): Er beantwortet „brauchst du hilfe?“ mit Ja oder Nein samt Grund aus Leben und Hunger.

RAT=ja (Umgebungsvariable, sonst aus; nur mit --tipps): Rat und Zielvorschläge aus dem Chat gehen als Vermutung an kortex/tipps.py (sprechen/rat.py). Er probiert sie aus und behält sie nur, wenn sie helfen. Von anderen Kortexen nimmt er keinen an.

JETZT=ja (Umgebungsvariable, sonst aus): Er versteht Fragen nach dem Augenblick wie „was hast du in der hand“ und „wer ist bei dir“ (sprechen/jetzt.py).

VERSTEHEN=ja (Umgebungsvariable, sonst aus): Er versteht, von wem ein Satz handelt („mein bruder wohnt in graz“), und fragt einmal nach, wenn er unsicher ist (sprechen/wer.py, sprechen/rueckfrage.py). Braucht numpy, sonst bleibt es still aus. Etwa 30 MB mehr je Kortex.

BITTEN=ja (Umgebungsvariable, sonst aus): „greif mich nicht an“, „geh weg von meinen kisten“ und „du darfst mich wieder angreifen“ hängen als `bitte` am Erlebnis (bitte.py), und das Leben hält sich daran (kortex/bitten.py). Von jedem, auch von anderen Kortexen; schlägt ihn einer, bittet er ihn im Chat, aufzuhören. Vorgegeben, nicht gelernt. Braucht ANSAGEN=ja und PERSONEN.
