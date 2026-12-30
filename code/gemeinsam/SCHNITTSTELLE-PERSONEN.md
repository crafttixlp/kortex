# Vorschlag v0.4: Personen und Geben

Ergänzt `../SCHNITTSTELLE.md`. Alles freiwillig: Ohne diese Felder verhält sich Kortex wie vorher.

Körper -> Kortex
- `wesen[].wer`: Name einer Person (nur Buchstaben, Ziffern, _). Kein Beweis, wer dahintersteckt.
- Fähigkeit `geben` mit einem Argument der `art` "person".
- `ereignis` mit art "von_person", daten {wer, was, ...}:
  - was "gabe": name, anzahl. Nur, wenn Kortex es wirklich aufgehoben hat.
  - was "schaden": menge 0..1, zusätzlich zum üblichen Ereignis `schaden`.
  - was "text": text (höchstens 200 Zeichen), nah, gemeint ("ich", "andere", "offen"). Reine Erfahrung, löst nie eine Handlung aus. Einzige Ausnahme, fest im Körper (STOPP=ja, nur mit PERSONEN=ja, Standard aus, minecraft/src/stopp.js): Auf "stopp", "hör auf", "lass das" bricht er ab und meldet erst nach 10 s `ergebnis` mit grund "gestoppt"; daraus lernt das Gehirn nichts über die Handlung.
  - was "angenommen": name, anzahl. Die Person hob ein Geschenk erst auf, als `geben` schon beendet war (höchstens 60 s später).
  - was "benutzt": name, ort [x,y,z] wie in `bloecke`. Jemand hat das vor seinen Augen geöffnet.
  - Weitere `was` sind erlaubt und werden nur gemerkt.
- `ereignis` "entnommen" und "eingelegt", daten {ort, dinge: {name: anzahl}}: was wirklich darin war und was er selbst hineinlegte. Fehlt beim Wiederkommen etwas, lernt er, wie Verlust ist (Schalter `mitgefuehl`; am Server über MITFUEHLEN=ja, Standard aus).
- Fähigkeit mit `nimmt_aus`: [Namen von Dingen in `bloecke`]: Sie nimmt aus dem nächsten davon. Hat sie ein Argument (Abbauen), gilt das nur, wenn das Argument einer dieser Namen ist. Nur dann lernt Kortex, wann das Ärger bringt (kortex/besitz.py, Schalter `besitz`). Körper: BESITZ=ja, nur mit PERSONEN=ja, Standard aus.

Kortex -> Körper
- `aktion` geben: argumente {person, gegenstand, anzahl}. ok erst, wenn die Person es aufgehoben hat.

Zum Erzählen: `g.bekannte.fakten()` -> [{"art": "person", "wer", "was", "ding", "nr"}], was: geschenkt, geschlagen, gesagt (von der Person), gegeben, angegriffen (von Kortex selbst). `g.bekannte.erzaehle()` -> je Person Zählungen und erwartetes Wohl.

## Spielchat

Antworten und von sich aus schreiben: Nachrichten `sagen`, `gesagt`, `online`, siehe spielchat/LIESMICH.md. Schalter SPIELCHAT=ja und --spielchat NAME, Standard aus.
