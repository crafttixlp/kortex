# Kleinfeld in 3D mit Godot

Kurz gesagt: Das Dorf wird in einem eigenen Programm berechnet (dem **Kern**). Godot zeigt nur an, was der Kern meldet, und schickt zurück, was du tust. Beide reden über eine lokale Verbindung miteinander. Der Kern kennt Godot nicht, Godot kennt die Regeln des Dorfes nicht. So kannst du die 3D-Welt beliebig umbauen, ohne dass die Simulation kaputtgeht.

## 1. Einmal einrichten

1. **Node.js** installieren (Version 22 oder neuer): <https://nodejs.org>, die "LTS"-Version nehmen.
2. **Godot 4.3 oder neuer** herunterladen: <https://godotengine.org/download>. Die normale Version (nicht ".NET") reicht. Godot muss nicht installiert werden, die Datei einfach starten.
3. Dieses Projekt als Ordner auf dem Rechner haben (Download oder `git clone`).

## 2. Jedes Mal starten

1. Ein Terminal (Eingabeaufforderung) im Projektordner öffnen und eingeben:
   ```
   npm run bruecke
   ```
   Es erscheint zum Beispiel:
   ```
   Kern läuft auf ws://127.0.0.1:8765
   Spielstand-Datei: /…/spielstand.json
   ```
   Dieses Fenster **offen lassen**. Das Dorf läuft, solange es offen ist.
2. Godot starten, im Projektmanager auf **Importieren** klicken und die Datei `godot/project.godot` wählen. Dann **Importieren & Bearbeiten**.
3. Oben rechts auf den **Start-Knopf** (Dreieck, Taste F5) drücken.
4. Im Terminal steht jetzt "Godot verbunden". Beenden: Strg+C im Terminal. Der Spielstand wird dabei in `spielstand.json` gespeichert und beim nächsten Start wieder geladen. Wer ganz neu anfangen will, löscht die Datei.

Optionen: `npm run bruecke -- --port 8766 --startzahl 7 --datei meinstand.json`. Die Startzahl bestimmt das Dorf (gleiche Zahl, gleiches Dorf).

## 3. Was du siehst

- Grüne Fläche = das Dorf. Flache farbige Kästen mit Namen = Bäckerei, Büro, Marktplatz und Park. Kleine helle Kästen = die Häuser.
- Jeder Bewohner ist ein **farbiger Würfel** mit Namen. Darüber erscheint in hellgelb, was er gerade sagt (die Sprechblase). Wer schläft, trägt "(schläft)" hinter dem Namen.
- Die weiße **Kapsel** bist du. Die Kamera folgt dir schräg von oben.
- Oben links: Uhrzeit, Wetter, Tempo, Verbindungsstatus, das letzte Ereignis. Unten: das letzte Gespräch.

Tasten:

| Taste | Wirkung |
| --- | --- |
| W A S D oder Pfeile | laufen |
| E | den nächsten Bewohner ansprechen (mit der gewählten Absicht) |
| 1 bis 6 | Absicht wählen: Gruß, Plauderei, Kompliment, Frage, Entschuldigung, Spott |
| T | Tempo weiterschalten (Pause, 1, 4, 12, 60) |
| I | Einzelheiten zum nächsten Bewohner |
| F5 / F9 | speichern / laden |

(Achtung: In Godot selbst startet F5 das Spiel. Im laufenden Spiel ist F5 das Speichern.)

Ansprechen geht nur aus der Nähe (etwa 2,5 Meter). Der Bewohner, der dir am nächsten ist, trägt ein ">" vor dem Namen.

## 4. Eigene 3D-Figuren statt der Würfel

Die Würfel entstehen in der Datei `godot/welt.gd`, in der Funktion `_baue_figur`. Dort wird ein `MeshInstance3D` mit `BoxMesh` angelegt. Der einfachste Weg:

1. Dein Modell als `.glb`-Datei (zum Beispiel aus Blender oder von kenney.nl) in den Ordner `godot/` legen.
2. In `welt.gd` in `_baue_figur` den Würfel durch dein Modell ersetzen:
   ```gdscript
   var modell: PackedScene = load("res://meinmodell.glb")
   var figur: Node3D = modell.instantiate()
   wurzel.add_child(figur)
   ```
   (Die Zeilen zu `form` für den Würfel dafür entfernen oder ausklammern.)
3. Die Namen und Sprechblasen hängen am selben Knoten und bleiben erhalten. Falls dein Modell größer oder kleiner ist, `figur.scale = Vector3(0.5, 0.5, 0.5)` setzen.

Die Bewohner melden ihre Farbe (`col`) und ihre Tätigkeit (`action`, zum Beispiel `sleep`, `work`, `eat`). Damit kannst du später Animationen auswählen.

## 5. Maßstab und Achsen

- Der Kern rechnet auf einer Karte von **960 x 600** Einheiten (x nach rechts, y nach unten, von oben gesehen).
- Godot-x = Kern-x, **Godot-z = Kern-y**, Godot-y ist die Höhe (der Kern kennt keine Höhe).
- `MASSSTAB` (oben in `welt.gd`, jetzt 0.05) rechnet um: 1 Einheit = 5 Zentimeter. Die Karte ist also 48 x 30 Meter groß. Ein größerer Wert macht die Welt größer; Figuren und Häuser wachsen nicht mit, die musst du selbst vergrößern.
- Die Funktion `kern_zu_welt(x, y, hoehe)` in `welt.gd` macht die Umrechnung. Benutze sie auch für eigene Objekte, die an einem Ort im Dorf stehen sollen.
- Die Bewohner laufen im Kern in geraden Linien, ohne Hindernisse. Wenn du in Godot Bäume oder Zäune hinstellst, gehen sie hindurch. Orte und Wege bestimmt der Kern.

## 6. Keine Verbindung?

Oben links steht "keine Verbindung". Godot versucht es alle 2 Sekunden neu. Prüfe der Reihe nach:

1. Läuft im Terminal `npm run bruecke`? Dort muss "Kern läuft auf ws://127.0.0.1:8765" stehen.
2. Meldet das Terminal "Port 8765 ist schon belegt"? Dann läuft die Brücke schon in einem anderen Fenster, oder ein anderes Programm nutzt den Port. Anderen Port wählen: `npm run bruecke -- --port 8766`, und in Godot im Knoten `KernVerbindung` (links im Szenenbaum anklicken) das Feld **Adresse** auf `ws://127.0.0.1:8766` ändern.
3. Node zu alt? `node --version` muss 22 oder höher zeigen.
4. Firewall-Abfrage? Die Verbindung bleibt auf deinem Rechner (127.0.0.1), man kann sie zulassen.
5. Trotzdem nichts: Das Terminal-Fenster schließen, neu öffnen, `npm run bruecke`, danach in Godot neu starten.

Mehrere Godot-Fenster gleichzeitig sind erlaubt: Das erste steuert (laufen, sprechen, Tempo), die weiteren schauen nur zu.

## 7. Die Nachrichten (für den, der selbst Code schreibt)

Alles ist JSON-Text mit dem Feld `typ`. Die Beispiele stammen aus einem echten Lauf (gekürzt, `…` heißt "geht weiter"). Zeit `t` ist in Spielminuten seit Beginn, Orte und Positionen in Kern-Einheiten.

### Vom Kern zu Godot

**`hallo`**: kommt einmal direkt nach dem Verbinden (und nach `neu`/`laden` in `geladen.hallo`).
```json
{"typ":"hallo","protokoll":1,"spielstandVersion":21,"karte":{"breite":960,"hoehe":600},"orte":[{"id":"baeckerei","name":"Bäckerei","x":60,"y":40,"w":150,"h":90,"mitteX":135,"mitteY":85,"col":"#c98a4b","flaeche":false,"tuer":{"x":135,"y":140}}, …],"haeuser":[{"id":0,"name":"Haus 1","x":60,"y":450,"w":80,"h":56,"mitteX":100,"mitteY":478,"tuer":{"x":100,"y":440}}, …],"absichten":[{"id":"gruss","label":"Gruß"}, …],"tempi":[0,1,4,12,60],"minutenProSekunde":8,"reichweite":55,"spieler":{"x":470,"y":300}}
```

**`rolle`**: sagt, ob dieser Client steuert oder nur zuschaut.
```json
{"typ":"rolle","steuert":true}
```

**`stand`**: 10-mal pro Sekunde. `ziel` ist der Ort, zu dem ein Bewohner unterwegs ist, `aktion` die deutsche Beschriftung von `action`, `gefuehl` das stärkste Gefühl (oder `null`), `spieler.naechster` die id des Bewohners in Reichweite (oder `null`).
```json
{"typ":"stand","t":614.4,"zeit":"Mo 10:14","tag":1,"stunde":10.24,"wetter":"Regen","wetterArt":"regen","tempo":12,"spieler":{"x":452,"y":300,"ziel":null,"naechster":null},"bewohner":[{"id":0,"name":"Mara","x":793.1,"y":157,"ziel":{"x":801.3,"y":151.5},"action":"work","aktion":"Arbeiten","bubble":"Ja, im Büro ist es schön. Übrigens: Wie läuft die Arbeit im Büro?","thought":"Die Arbeit ruft.","gefuehl":null,"col":"#f2b45c","schlaeft":false,"zuHause":false}, …]}
```

**`ereignisse`**: neue Einträge aus dem Ereignisprotokoll, jeder genau einmal. Jedes Ereignis hat einen Urheber (`actor`) und einen Grund (`reason`); `cause` verweist auf das Ereignis, das es ausgelöst hat.
```json
{"typ":"ereignisse","liste":[{"id":7,"t":482,"type":"handlung","actor":"Mara","reason":"will die Arbeit erledigen","text":"Mara → Arbeiten","cause":null,"about":null}, …]}
```

**`gespraech`**: Antwort auf `ansprechen` oder `sagen`.
```json
{"typ":"gespraech","id":0,"bewohner":"Mara","absicht":"kompliment","absichtLabel":"Kompliment","zeilen":[{"sprecher":"Du","text":"Mit dir redet es sich gut."},{"sprecher":"Mara","text":"Hallo."}],"ereignis":6}
```

**`bewohner`**: Antwort auf die Anfrage `bewohner`.
```json
{"typ":"bewohner","id":0,"name":"Mara","wesen":"fleißig, Frühaufsteherin","alter":56,"beruf":"Aushilfe im Büro","geld":34.1,"beduerfnisse":{"Sattheit":71,"Energie":55,"Kontakte":66,"Spaß":43},"gefuehle":{},"stimmung":4.3,"beziehungZuDir":{"zuneigung":10,"vertrauen":32,"vertrautheit":2},"gedanke":"Was mache ich heute?","aktion":"Bummeln"}
```

**`tempo`**: wird an alle gesendet, wenn das Tempo wechselt.
```json
{"typ":"tempo","tempo":12}
```

**`gespeichert`**
```json
{"typ":"gespeichert","t":566.4,"zeit":"Mo 09:26","bytes":53498}
```

**`geladen`**: nach `laden` (`quelle: "datei"`) oder `neu` (`quelle: "neu"`, mit `startzahl`). Enthält ein frisches `hallo`.
```json
{"typ":"geladen","quelle":"neu","startzahl":9,"zeit":"Mo 07:00","hallo":{"typ":"hallo", …}}
```

**`fehler`**: wenn eine Nachricht nicht erlaubt oder unsinnig war. Es ändert sich dann nichts.
```json
{"typ":"fehler","grund":"Unbekannte absicht. Erlaubt: gruss, plaudern, kompliment, frage, entschuldigung, spott."}
```

### Von Godot zum Kern

Nur der steuernde Client darf diese Nachrichten schicken (außer `bewohner`).

| Nachricht | Beispiel | Wirkung |
| --- | --- | --- |
| `bewege` (Richtung) | `{"typ":"bewege","dx":1,"dy":0}` | Spieler läuft in diese Richtung (je -1 bis 1). Gilt 0,4 s, also regelmäßig wiederholen. `dx` und `dy` gleich 0 hält an. |
| `bewege` (Ziel) | `{"typ":"bewege","x":450,"y":300}` | Spieler läuft zu diesem Punkt (0 bis 960 und 0 bis 600). |
| `ansprechen` | `{"typ":"ansprechen"}` oder mit `"id":0` | Grüßt den nächsten Bewohner (oder den mit dieser id, falls es der nächste ist). Antwort: `gespraech`. |
| `sagen` | `{"typ":"sagen","id":0,"absicht":"plaudern","text":"Schönes Wetter."}` | `absicht` aus der Liste in `hallo`; `id` und `text` sind optional. Der Bewohner muss in Reichweite sein. |
| `tempo` | `{"typ":"tempo","tempo":4}` | 0 = Pause, 1, 4, 12 oder 60. Bei 1 vergehen 8 Spielminuten pro Sekunde, ein Tag dauert 3 Minuten. |
| `bewohner` | `{"typ":"bewohner","id":0}` | Einzelheiten anfordern (dürfen auch Zuschauer). |
| `speichern` | `{"typ":"speichern"}` | schreibt die Spielstand-Datei. |
| `laden` | `{"typ":"laden"}` | lädt die Spielstand-Datei. |
| `neu` | `{"typ":"neu","startzahl":5}` | beginnt ein neues Dorf. |

Die Verbindung ist auf `127.0.0.1` beschränkt, kein anderer Rechner kommt heran. Nachrichten dürfen höchstens 1 MB groß sein.

## Nachrichten für Dinge, Sehen und Hören, Körpergefühl (Protokoll 2)

`ding` (`anlegen`, `aendern`, `entfernen`), `sicht` und `koerper` kommen von der Anzeige; der Kern sendet `dinge` bei Änderung. Im `stand` haben Bewohner `blick` und `nutzt`. `einstellung` nimmt `dinge` und `koerper`. Beispiele und Felder stehen in `docs/MINECRAFT.md`, Abschnitt 9. Godot muss nichts davon senden und darf `dinge` einfach anzeigen oder ignorieren.

## Nachrichten für den Lebenslauf (Protokoll 4)

`tod` (Kern an alle, wenn ein Bewohner stirbt), `regie` und `lebenslinie` (von der Anzeige) sowie die Einstellungen `lebenslauf` und `tod`: siehe `godot/AGENTS.md`, Abschnitt „Neue Nachrichten (Protokoll 4: Lebenslauf)“.
