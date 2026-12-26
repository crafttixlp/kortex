# Kleinfeld in Minecraft

Kurz gesagt: Das Dorf rechnet weiter der **Kern** (`npm run bruecke`). Ein kleines Zusatzprogramm im Ordner `minecraft/` meldet jeden Bewohner als eigenen Spieler (Bot) auf einem Minecraft-Server an. Die Bots laufen dorthin, wo der Kern ihren Bewohner sieht, und sagen im Chat, was der Bewohner sagt. Was du im Chat schreibst, geht an den Kern, und der angesprochene Bewohner antwortet. Entschieden wird alles im Kern; Minecraft zeigt es nur.

Mehrere Ansichten können gleichzeitig mit demselben Kern verbunden sein (siehe Abschnitt 6). Godot ist gestrichen; Minecraft ist die Zielplattform.

## 1. Einmal einrichten

1. **Node.js 22 oder neuer** (<https://nodejs.org>, „LTS“) und dieses Projekt als Ordner, wie in [GODOT.md](GODOT.md) beschrieben (Altbestand: Godot selbst brauchst du nicht; maßgeblich für das Protokoll ist `src/bruecke/protokoll.js`).
2. **Java 21** (zum Beispiel von <https://adoptium.net>), damit der Minecraft-Server läuft.
3. **Einen Minecraft-Server zum Testen**, am einfachsten Paper: <https://papermc.io/downloads/paper>. Die Datei `paper-….jar` in einen leeren Ordner legen, dort einmal starten:
   ```
   java -Xmx2G -jar paper-1.21.4.jar --nogui
   ```
   Beim ersten Start bricht er ab. In der neuen Datei `eula.txt` das `false` durch `true` ersetzen.
4. In der Datei `server.properties` dieser Zeilen setzen:
   ```
   online-mode=false
   level-type=minecraft\:flat
   spawn-protection=0
   max-players=30
   ```
   `online-mode=false` ist nötig, weil die Bots kein gekauftes Konto haben. Das ist nur für einen Server auf deinem eigenen Rechner gedacht: so kann sich jeder mit jedem Namen anmelden. Eine flache Welt ist für den Anfang am besten, weil die Bewohner sonst über Berge und Flüsse müssen.
5. Das Zusatzprogramm einmal einrichten. Im Projektordner:
   ```
   cd minecraft
   npm install
   ```

Ein Vanilla-Server (von minecraft.net) geht genauso. Unterstützt werden die Minecraft-Versionen, die Mineflayer kennt (bis 1.21.x).

## 2. Jedes Mal starten

Drei Fenster, in dieser Reihenfolge:

1. Minecraft-Server: `java -Xmx2G -jar paper-1.21.4.jar --nogui` (im Server-Ordner).
2. Kern: im Projektordner `npm run bruecke`.
3. Minecraft-Ansicht: im Ordner `minecraft` `npm start`. Jetzt erscheinen die Meldungen „Mara ist in Minecraft als Mara“ und so weiter. Die Bots kommen im Abstand von rund 4 Sekunden, weil Paper zu schnelle Anmeldungen abweist.

Dann Minecraft öffnen, **Multiplayer**, **Direkt verbinden**, Adresse `localhost`. Das Dorf liegt um die Koordinaten x 0, z 0 (mit F3 siehst du, wo du bist). Beim Start nennt das Fenster der Minecraft-Ansicht, wo Bäckerei, Büro, Marktplatz und Park liegen.

Beenden: Strg+C in jedem Fenster. Den Spielstand speichert der Kern (Hinweise dazu in GODOT.md, Altbestand; das Protokoll steht in `src/bruecke/protokoll.js`).

## 3. Mit Bewohnern sprechen

Geh nah an einen Bewohner heran (etwa 5 Blöcke) und schreib in den Chat (Taste T). Wer zuerst schreibt, spielt „Du“, andere Spieler werden danach überhört. Den Namen kannst du auch fest einstellen (`spieler`, Abschnitt 4).

- Normaler Text wird gedeutet: „Hallo“ ist ein Gruß, eine Frage ist eine Frage, „danke“ oder „toll“ ein Kompliment, „sorry“ eine Entschuldigung, alles andere Plauderei.
- Willst du die Absicht selbst wählen, stell sie davor: `!hallo`, `!plaudern`, `!lob`, `!frage`, `!sorry`, `!spott`, zum Beispiel `!spott Du Schlafmütze`.
- `!info` zeigt dir Einzelheiten über den nächsten Bewohner (als Flüstern nur an dich).
- `!tempo 0` hält die Zeit an, `!tempo 1`, `4`, `12`, `60` lassen sie schneller laufen.
- `!hilfe` zeigt diese Liste.

Antwortet niemand, flüstert dir ein Bewohner, woran es liegt (zum Beispiel „Niemand in der Nähe.“).

Was Bewohner von sich aus sagen, erscheint nur im Chat, wenn du höchstens 24 Blöcke entfernt bist, und je Bewohner höchstens alle 4 Sekunden. Sonst würde der Chat überlaufen und Minecraft wirft Vielschreiber hinaus. Schlafende Bewohner ducken sich.

## 4. Einstellungen

Die Datei `minecraft/einstellungen.beispiel.json` zu `minecraft/einstellungen.json` kopieren und dort ändern (die Kopie wird bevorzugt und nicht ins Projekt hochgeladen).

| Feld | Bedeutung |
| --- | --- |
| `server.host`, `server.port` | Wo der Minecraft-Server läuft (Standard `127.0.0.1`, `25565`). |
| `server.version` | Minecraft-Version, z. B. `"1.21.4"`; `false` = selbst erkennen. |
| `kern.adresse` | Wo der Kern läuft (Standard `ws://127.0.0.1:8765`). Bei einem Kern auf einem Server mit Schlüssel: `wss://…` und den Schlüssel als Umgebungsvariable `BRUECKE_TOKEN` (siehe SERVER.md). |
| `spieler` | Dein Minecraft-Name. Leer = wer zuerst schreibt. |
| `bloeckeProEinheit` | Maßstab. Der Kern rechnet auf 960 x 600 Einheiten; 0.1 ergibt ein Dorf von 96 x 60 Blöcken. Größer = weitere Wege, die Bewohner kommen dann bei hohem Tempo nicht hinterher. |
| `ursprung` | Wo die linke obere Ecke der Kern-Karte in Minecraft liegt (x, z). Standard −48, −30, damit die Dorfmitte bei 0, 0 liegt. |
| `orte` | Eigene Lage einzelner Orte, siehe unten. |
| `sprechblasen.reichweite`, `sprechblasen.abstandSekunden` | Siehe Abschnitt 3. |
| `anmeldeAbstandMs` | Pause zwischen zwei Bot-Anmeldungen in Millisekunden. |
| `teleportAbBloecken` | 0 = aus. Sonst springt ein Bot per `/tp`, wenn er weiter als so viele Blöcke hinter seinem Bewohner liegt (hilft bei hohem Tempo). Dafür müssen die Bots OP sein: in der Server-Konsole `op Mara` usw. |
| `tempo` | Tempo, das beim Verbinden gesetzt wird (0, 1, 4, 12, 60), `null` = nicht ändern. |

### Orte auf eigene Gebäude legen

Hast du in Minecraft schon eine Bäckerei gebaut, trag ihre Mitte ein. Alles, was im Kern in der Bäckerei passiert, passiert dann um diesen Punkt herum. Der Rest des Dorfes bleibt, wo er ist.

```json
"orte": {
  "baeckerei": { "x": 120, "z": -40 },
  "buero":     { "x": 200, "z": -40 },
  "platz":     { "x": 150, "z": 10 },
  "park":      { "x": 190, "z": 40 },
  "haus1":     { "x": 100, "z": 60 }
}
```

Die Namen der Orte sind `baeckerei`, `buero`, `platz` (Marktplatz), `park` und `haus1` bis `haus12`. Ein Ort ist im Kern so groß wie in der flachen Ansicht (die Bäckerei zum Beispiel 150 x 90 Einheiten, bei 0.1 also 15 x 9 Blöcke). Ein Gebäude sollte also etwa so groß sein und eine offene Tür haben. Auf dem Weg dazwischen laufen die Bewohner selbst um Hindernisse herum, graben und bauen aber nichts.

## 5. Grenzen (Stand jetzt)

- Die Bewohner **laufen, sprechen und ducken sich**. Abbauen, Bauen und Gegenstände kommen später, wenn der Kern Dinge in der Welt kennt.
- Jeder Bewohner belegt einen Spielerplatz. Bis zu 12 Bewohner gibt es; `max-players` muss also mindestens 13 sein.
- Minecraft meldet dem Kern nur, wo du stehst. Wo die Bots wirklich stehen, entscheidet der Kern nicht mit: hängt ein Bot fest, sieht der Kern seinen Bewohner trotzdem am Ziel.
- Getestet wurde das Zusammenspiel mit dem Kern und das Betreten eines Test-Servers. Ein Lauf mit einem echten Paper-Server und deinem Minecraft fehlt noch: Wenn etwas hakt, schick die Meldungen aus dem Fenster der Minecraft-Ansicht.

## 6. Mehrere Ansichten gleichzeitig

Der Kern lässt einen Client steuern, alle weiteren schauen zu. Wer zuerst verbunden ist, steuert. Schaut Minecraft nur zu, laufen die Bewohner trotzdem, aber dein Chat erreicht sie nicht (das Fenster sagt es dann). Für Minecraft also zuerst die Minecraft-Ansicht starten, dann weitere Ansichten (z. B. das alte Godot-Projekt), oder die andere Ansicht schließen.

## 7. Wenn es nicht klappt

| Meldung | Abhilfe |
| --- | --- |
| „Kern nicht erreichbar“ | Läuft `npm run bruecke`? Stimmen Port und `kern.adresse`? |
| „Mineflayer fehlt“ | Im Ordner `minecraft` einmal `npm install`. |
| „… kam nicht auf den Server“ | Läuft der Minecraft-Server? Ist `online-mode=false`? Stimmt `server.port`? |
| „… wurde vom Server geworfen: … logged in too fast“ | `anmeldeAbstandMs` erhöhen, z. B. auf 6000. |
| „… wurde vom Server geworfen: … spam“ | `sprechblasen.abstandSekunden` erhöhen. |
| „Server is full“ | `max-players` in `server.properties` erhöhen. |
| Bewohner hängen fest oder sind weit weg | Flache Welt nehmen, Hindernisse entfernen, oder `teleportAbBloecken` setzen (Bots als OP). |

## 8. Entdecken, Zeigen, Vormachen

Ist im Kern das offene Entdecken eingeschaltet, lernen die Bewohner aus dem, was sie in Minecraft wahrnehmen und was du ihnen zeigst. Einschalten beim Start des Kerns: `BRUECKE_ENTDECKEN=an npm run bruecke` (oder in `einstellungen.json` `"entdecken": true`). Ohne diesen Schalter meldet Minecraft nichts davon, und alles bleibt wie bisher.

**Was ein Bewohner von selbst wahrnimmt.** Etwa alle 3 Sekunden meldet jeder wache Bot dem Kern bis zu 3 Dinge: Blöcke im Umkreis von 4 Blöcken, Tiere und Monster bis 12 Blöcke weit (Spieler nicht) und den Gegenstand in der Hand. Neue Dinge kommen zuerst, dasselbe Ding frühestens nach 2 Minuten wieder. Gemeldet werden nur grobe Eigenschaften von 0 bis 1 (hart, essbar, brennbar, leuchtend, flüssig, lebendig, gefährlich, zahm, beweglich, tragbar, wachsend, selten, nützlich, dazu kalt, heiß, giftig, zerbrechlich). Der Bewohner bildet daraus selbst Sorten mit eigenen Wörtern und merkt sich, was man mit einer Sache tun kann und wie es ausging.

**Chat-Befehle** (in der Nähe eines Bewohners, höchstens 8 Blöcke):

| Befehl | Wirkung |
| --- | --- |
| `!das Glitzerstein` | Zeigt dem nächsten Bewohner, was du in der Hand hältst (sonst den Block, auf den du schaust), und nennt es „Glitzerstein“. Wer dich mag, übernimmt das Wort; fest sitzt es, wenn der Bewohner die Sache selbst wieder sieht. |
| `!zeig Treppe` … `!fertig` | Ab `!zeig` schaut der nächste Bewohner zu, wie du Blöcke setzt und abbaust. Mit `!fertig` (oder einfach `fertig`) geht das als Ablauf „Treppe“ an den Kern. |
| Bauen ohne Befehl | Setzt oder baust du mindestens zwei Blöcke nahe einem Bewohner und machst dann 4 Sekunden Pause, gilt das auch als Vormachen (Name nach dem häufigsten Block, z. B. „Bau aus cobblestone“). |
| `!mlg` | Macht den Wasser-Sprung vor: Wassereimer nehmen, von der Kante springen, kurz vor dem Boden Wasser setzen, Wasser wieder aufheben. |

Der Bewohner behält beim ersten Zusehen meist nur einen Teil der Schritte, beim nächsten Mal mehr. Ein Bot flüstert dir, wie viele Schritte es waren.

**Üben.** Steht in `einstellungen.json` `"haende": true`, üben die Bots wirklich in Minecraft, aber nur, wenn der Kern es will (der Bewohner hat Muße: Hobby, Erholung oder Bummeln) und je Bot höchstens alle 60 Sekunden (`uebenAbstandSekunden`). Beim Wasser-Sprung gilt: gelungen, wenn der Bot keinen Fallschaden nimmt. Am Anfang ist das Zeitgefühl ungenau (der Kern sagt, um wie viele Millisekunden ein genauer Schritt danebenliegen darf), mit jedem Versuch wird es genauer. Der Ausgang geht an den Kern, der daraus Können und Zeitgefühl rechnet. Ohne `haende` übt der Bewohner nur im Kern, gerechnet.

Grenzen: Die Bots brauchen die Dinge im Inventar (z. B. `/give Mara water_bucket`). Den Wasser-Sprung übt ein Bot nur, wenn er mindestens 4 Blöcke über dem Boden an einer Kante steht; sonst zählt der Versuch nicht. Die Bewohner lernen über Merkmale und Wörter, nicht durch echtes Erleben.

Nachrichten und Felder: [ENTDECKEN.md](ENTDECKEN.md), Abschnitt „Nachrichten der Brücke“.

## 9. Dinge, Sehen und Hören, Körpergefühl

Seit Protokoll 2 (`hallo.protokoll`) kennt der Kern Dinge in der Welt. Die Bots melden Blöcke und Gegenstände in der Nähe als Dinge (`minecraft/lib/dinge.js`: Lagerfeuer wärmt, Bett ruht, Werkbank und Ofen arbeiten, Notenblock musiziert, Kuchen isst man, Treppen sitzt man, Blumen schaut man an), die Blickrichtung, was ein Bot sieht und hört, und seine Messwerte (Licht, Regen, Biomkälte, Schaden, Gedränge, Geräusche, Luft). Der Kern entscheidet, wer was nutzt; im `stand` steht dann `nutzt` am Bewohner, und der Bot geht zum Ding. Zwei Schalter in den Einstellungen des Kerns (`dinge`, `koerper`) schalten alles ab; ohne beide läuft der Kern wie vorher.

- `ding` (`aktion` `anlegen`, `aendern`, `entfernen`): `{"typ":"ding","aktion":"anlegen","id":"mc:12,64,-3","art":"lagerfeuer","name":"Lagerfeuer","x":300,"y":200,"kann":["waermen","sitzen"]}`, Antwort `{"typ":"ding","aktion":"anlegen","id":"mc:12,64,-3","neu":true,"anzahl":11}`. Höchstens 60 Dinge; `kann` aus `sitzen spielen essen trinken arbeiten anschauen musizieren ruhen waermen nehmen`.
- `sicht`: `{"typ":"sicht","wer":0,"gesehen":[{"art":"person","id":"Jonas","d":40}],"gehoert":[{"art":"ereignis","id":"3","laut":0.6}]}` (höchstens 6 je Liste, 30 Spielminuten gültig, geht vor der Rechnung des Kerns). Keine Antwort.
- `koerper`: `{"typ":"koerper","wer":0,"kaelte":0.7,"naesse":0.4,"licht":0.2,"x_atemnot":0.8}`; Werte 0 bis 1; freie Signale `x_<name>` (höchstens 6 im Dorf) liest der Bereich `empfindung` des Entdeckens. Keine Antwort.
- Vom Kern an alle: `{"typ":"dinge","v":4,"liste":[{"id":"k1","art":"bank","name":"Parkbank","x":700,"y":395,"kann":["sitzen","ruhen"]}, …]}` nur bei Änderung. Im `stand` hat jeder Bewohner dazu `blick` (Grad) und `nutzt`; `einstellung` nimmt `dinge` und `koerper` (`"an"`/`"aus"`).

Nicht gegen einen echten Server geprüft: die Methoden `dinge()`, `blickGrad()`, `sichtfrei()` und `koerperMesswerte()` im Mineflayer-Adapter. Getestet sind die reinen Funktionen (`tests/minecraft-welt.test.js`) und die Nachrichten gegen den Kern.

## 10. Jahreslauf und Bauwerke

Die Brücke meldet im `hallo` das Feld `jahreslauf` (`an`/`aus`, Protokoll 3) und im `stand` `jahreszeit`, `jahreszeitNr`, `tagImJahr`, `jahr` und `wetterBild` (zum Beispiel Schnee oder Hitze). Bauwerke und die Baustelle sind Dinge in der `dinge`-Liste mit den Zusatzfeldern `bauwerk` (Schlüssel), `fortschritt` (0 bis 1, nur bei der Baustelle), `erbauer` und `baujahr`; bei eigenen Bauwerken der Bewohner (nur mit Eigensinn) zusätzlich `bauArt` (Grundform) und `bauGroesse` (1 bis 3). `minecraft/lib/bauwerk.js` bildet den Schlüssel rein auf eine Blockliste ab (`bauwerkBloecke(key, fortschritt, info)`, `bauwerkMaterial(key, info)`, mit `info = { art, groesse }` nur für eigene Bauwerke; getestet in `tests/minecraft-bauwerk.test.js`). Die Bots bauen damit noch nichts: das wäre nach Regel 3 nur erlaubt, wenn der Kern es anordnet.

**Die Bots bauen jetzt, was der Kern anordnet.** Arbeitet ein Bewohner laut Kern gerade an der Baustelle (Bauzeit, wach, in der Nähe), steht im `stand` bei ihm ein Feld `auftrag` im Format aus `docs/KONZEPT-MINECRAFT-HANDELN.md` (Abschnitt 3.1) mit `art: 'bauen'`: `id` (stabil, aus Bauwerk, Fortschritt in Prozent und Bewohner), `ziel` (Schlüssel des Bauwerks), `ort` (Kern-Koordinaten der Baustelle), `plan` (die Blöcke bei diesem Fortschritt als `dx`, `dy`, `dz`, `block` relativ zum Bauplatz, unten zuerst, höchstens 64), `bis` (Spielminute, bis zu der der Auftrag gilt, jetzt + 60) und `grund` (z. B. „hilft beim Bau: Neue Bank“). Ohne Baustelle fehlt das Feld; höchstens 4 solcher Aufträge gleichzeitig im Dorf, einer je Bewohner. Eigene Bauwerke der Bewohner (nur mit Eigensinn) laufen genauso: ihr Plan kommt aus Grundform und Größe. Das Protokoll bleibt bei Version 4, es ist nur ein zusätzliches Feld. Die Ansicht gleicht den Auftrag je Bot ab (`minecraft/lib/auftraege.js`: neu, gleich, weg; nach 3 Minuten wird abgebrochen; andere Arten als `bauen` ergeben das Ergebnis „unmöglich, noch nicht“) und setzt die Blöcke mit `minecraft/lib/taten/setzen.js`: von unten nach oben, nahe Blöcke zuerst, höchstens einen Block alle 4 Sekunden. Die Blöcke nimmt der Bot aus seinem Inventar (z. B. `/give Mara oak_planks 64`); fehlt etwas, steht eine Zeile im Fenster der Minecraft-Ansicht (Grund `material_fehlt`), und er baut nicht. Er baut nur auf freie Plätze aus dem Plan, baut nie etwas ab und lässt alles, was schon dort steht, in Ruhe (auch Gebäude von Spielern). Die Baustelle liegt an der Stelle, die der Kern ihr auf der Karte gibt (gleiche Umrechnung wie für Orte, Abschnitt 4), die unterste Reihe auf dem Boden dort. Das Ergebnis (Ausgang, Anzahl gesetzter Blöcke, Gründe) legt die Ansicht an und schreibt es ins Fenster; an den Kern zurückgeschickt wird es noch nicht (das gehört zu Etappe H1 des Konzepts).

Abschalten: Das Bauen läuft nur, wenn in `einstellungen.json` `"haende": true` steht (Abschnitt 8) und die Umgebungsvariable `BRUECKE_BAUEN` nicht `aus` ist (Standard `an`). Zum Beispiel: `BRUECKE_BAUEN=aus npm start` im Ordner `minecraft`. Nicht gegen einen echten Server geprüft: das Setzen mit echtem Mineflayer (Reichweite, Blickrichtung, Wege). Getestet ist alles mit einer Attrappe in `tests/minecraft-bauen.test.js`.

## 11. Wissen und Werke

Mit Protokoll 4 meldet die Brücke im `hallo` das Feld `wissen` (`an`/`aus`) und nimmt `einstellung` mit `wissen` an. Ein Bewohner, der gerade im Nachbardorf ist, trägt im `stand` das Feld `unterwegs` (`ziel`, `zweck`, `bis`); sein `x` steht dann bei -60 außerhalb der Karte. Die Minecraft-Ansicht soll ihn in dieser Zeit ausblenden. Neue Ereignisarten (`reise`, `reise-zurueck`, `buch-geschrieben`, `kunstwerk`, `vorbild-bewundert` und weitere) erscheinen im Strom `ereignisse` wie alle anderen mit Urheber, Grund und Ursache.

## 12. Lebenslauf: Tod, Regie, Lebenslinie (Protokoll 4)

Stirbt ein Bewohner, sendet der Kern `tod` an alle; `minecraft/lib/tod.js` (rein, getestet in `tests/minecraft-tod.test.js`: `deuteTod`, `abschiedZeile`, `zuEntfernen`) deutet die Nachricht, die Leitung meldet den Bot ab und schreibt dem Spieler eine ruhige Zeile in den Chat. Der Bewohner fehlt danach auch im `stand`. Neue Bewohner (Zuzug, Geburt oder Regie-Modus) erscheinen wie bisher über den `stand`. Die Nachrichten `regie` und `lebenslinie` und die Schalter `lebenslauf` und `tod` stehen in `godot/AGENTS.md` (Abschnitt „Protokoll 4“). Die Minecraft-Seite schickt sie noch nicht von sich aus: Bots handeln nur, was der Kern meldet.

## 13. Feinheiten und weitere Spieler (Protokoll 4)

Der Kern kennt jetzt feste Gewohnheiten und Stammplätze, Dinge mit Bedeutung (Geschenk, Erbstück, Andenken), Gewissen (Geständnis, Wiedergutmachung, Verdrängen), Wettbewerbe und weitere Spieler. Alles hängt an einem Schalter, `einstellung feinheiten` (`an` ist der Standard, `aus` ist bitgleich zu vorher), und beginnt erst nach 60 Spieltagen. Die Nachricht `mitspieler` (`beitritt`, `geht`, `bewege`, `sagen`, `liste`) steuert bis zu drei weitere Spieler; jeder hat eigene Beziehungen und einen eigenen Ruf. `PROTOKOLL_VERSION` bleibt 4, alle neuen Felder sind additiv und erscheinen nur mit Gästen. Offen: Anzeige und Steuerung weiterer Spieler in Godot und Minecraft, Wahrnehmung der Bewohner für Gäste, Schenken und Kaufen durch Gäste. Einzelheiten stehen in `minecraft/AGENTS.md` Abschnitt 13.

## 13. Stimmen und Körpersprache (Etappe 13a, Protokoll 4)

Der Kern lässt drei oder mehr Bewohner miteinander reden (jemand stößt dazu, im Streit ergreift er Partei), Umstehende hören mit (abgeschwächt, daraus können Gerücht, Missverständnis oder Betroffenheit werden) und Bewohner hinterlassen Zettel, auch an deiner Tür. Das ergibt Ereignisse im Strom `ereignisse` (`gruppe`, `partei`, `mithoeren`, `zettel`, `zettel-da` und weitere). Im `stand` hat jeder Bewohner Körpersprache-Felder (`haltung`, `geste`, `zugewandt`, `abgewandt`, `abstand`, `blickGrad`) und bei Post `post`. Neue Nachrichten: `post` (Liste der Zettel), `zettel` (lesen oder antworten), `lauschen`. Schalter: `einstellung` mit `stimmen` `an`/`aus` (fehlt der Schlüssel, gilt `an`; die ersten 60 Spieltage bleiben ruhig). Die reinen Funktionen für Minecraft (Sneaken, Kopf wegdrehen, Abstand) stehen in `minecraft/lib/koerpersprache.js`; sie sind noch nicht in die Leitung eingehängt.

## 16. Vertiefungen 14c

Der Kern kennt jetzt Taktiken beim Überreden (Schmeicheln, Gegenleistung, Druck und weitere, mit Preis; Durchschauen, Meinungsführer, Gruppendruck, stille Wirkung, Vermitteln, Aushandeln), mehr Innenleben (Ängste, Heimweh, Vorurteile, Stress, stille Sorgen, Lebensträume, Werte, Geschmack), Zeigen und Verbergen von Wohlstand und eine seltene Notfall-Sammlung, Dorfrat, Amtsstil, stille Macht, Skandal und Protest, Hüter, Glaubenstage und Aberglaube, Feste des Lebens, Erziehung, Kinderfreundschaften, Hausgemeinschaft, ungeschriebene Sitten, zweite Chance, falschen Verdacht und das Dorfgericht, Erzähler, Markenzeichen und den Wandel der Bräuche. Auf der Leitung neu: `hallo.vertiefung2` und `einstellung vertiefung2`; alles andere sind neue Ereignisarten.


## 14. Vertiefungen Teil 1 (Etappe 14b, Protokoll 4, additiv)

Der Kern führt Gespräche gezielter (Gesprächsziele, Unterbrechungen mit offenem Faden, Gedankenblasen, Selbstgespräche), lässt Erinnerung spürbar werden (Auslöser, Kernerinnerungen, Auffrischen, Verdrängen, falsche Erinnerungen), kennt mehr Lernwege (Vorsätze, Faustregeln, Lernen aus Geschichten, Lernphasen, deine Rückmeldung), Feinheiten von Beziehungen (Respekt, Dankbarkeit, erster Eindruck, bester Freund, Rituale, Stufen der Versöhnung) und den Weg vom Anfänger zum Meister (vier Stufen, Durststrecken, Ausrüstung, Kombinationen, gemeinsame Vorhaben) sowie Wissen im Dorf (Wissensgebiete, Legenden). Alles hängt an einem Schalter, `einstellung vertiefung1` (`an` ist der Standard, ein fehlender Schlüssel gilt als `an`, `aus` ist bitgleich zu vorher), und beginnt erst nach 60 Spieltagen. Die Wirkungsanzeige lässt sich getrennt abschalten (`einstellung wirkungsanzeige` `aus`). `PROTOKOLL_VERSION` bleibt 4, alle neuen Felder sind additiv.

Neu: `hallo.vertiefung1` (`an`/`aus`); `einstellung` mit `vertiefung1` und `wirkungsanzeige`; in der Antwort `gespraech` zusätzlich `wirkung` (ein Satz, was sich durch das Gespräch geändert hat, nur wenn die Wirkungsanzeige an ist) und `merkzeichen` (was sich der Bewohner aus deinen Sätzen gemerkt hat, nur wenn etwas da ist). Neue Nachricht `hilfen` mit `art`: `vorschlaege` (`wer`; Antwort `saetze`, drei Sätze `{absicht, text, grund}`, nie Spott), `protokoll` (optional `name`, `limit` 1 bis 30; Antwort `eintraege`: deine Gespräche und die mitgehörten, jüngstes zuerst), `merkzeichen` (`wer`; Antwort `zeichen`), `rueckmeldung` (`wer`, `urteil` `gut` oder `nicht-nett`; nur in Reichweite, einmal am Tag je Bewohner) und `taetigkeit` (`sorte`, `name`, `verb`, `ort`, `solo`, `wirkung`, `ware`, `grund`: eine eigene Tätigkeit anlegen, braucht `einstellung erfinden`). `vorschlaege`, `protokoll` und `merkzeichen` lesen nur. Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `gespraech-enttaeuscht`, `selbstgespraech`, `erinnerung-ausgeloest`, `kernerinnerung`, `erinnerung-falsch`, `vorsatz`, `vorsatz-gehalten`, `vorsatz-gebrochen`, `faustregel`, `faustregel-korrigiert`, `lehre-gehoert`, `selbsterkenntnis`, `lernphase`, `rueckmeldung`, `erster-eindruck`, `vernachlaessigt`, `ritual-fest`, `ritual-ausgefallen`, `versoehnung-stufe`, `freunde-eifersucht`, `ungleiche-beziehung`, `loyalitaetskonflikt`, `bester-freund`, `bester-freund-verloren`, `durststrecke-aufgegeben`, `ausruestung-gekauft`, `kombination`, `durchbruch`, `vorhaben-gegruendet`, `vorhaben-vollendet`, `gemeinschaft-gescheitert`, `erfindung-entdeckt`, `legende-entstanden`. Unbekannte Felder und Ereignisarten ignorieren.


## 14. Zusammenleben (Etappe 14a, Protokoll 4)

Der Kern lässt Bewohner Vereine gründen (Treffpunkt, fester Wochentag, kleine Kasse, Vorsitz, Streit um den Vorsitz), einander bei Aufgaben helfen (erst Freunde, dann Nachbarn, offene Gefallen, Hilfe in der Not), sich freundschaftlich messen, Aushänge am Schwarzen Brett am Marktplatz lesen, im Freundeskreis Rollen übernehmen, sich zu Hause besuchen, Jung und Alt aneinandergeraten und voneinander lernen, am Freitag zum Stammtisch gehen, reihum Dorfdienste erledigen und Zugezogene willkommen heißen. Alles erscheint als Ereignisse im Strom `ereignisse`. Neue Nachricht `zusammen` (Vereine ansehen, beitreten, gründen, etwas aushängen), Schalter `einstellung` mit `zusammen` `an`/`aus` (fehlt der Schlüssel, gilt `an`; die ersten 76 Spieltage bleiben ruhig). Einzelheiten in `minecraft/AGENTS.md` Abschnitt 14. Offen: eine Anzeige des Schwarzen Bretts und der Treffen in der Welt.

## 15. Vertiefungen Teil 3 (Etappe 14d, Protokoll 4)

Der Kern kennt jetzt Unglücke (Brand, Hochwasser, Sturm; wer hilft und wer sich drückt, prägt Beziehungen), ein Dorfgeheimnis mit Hinweisen, die in Gesprächen wandern, Moden, ein Dorfmuseum, Ausflüge, Nachtrunden, Orte mit Geschichte, Lieblingsthemen, Ironie, Missverständnisse mit Klärung, Schweigen, Dorfwörter und nächtliche Tagebücher. Dazu Werkzeuge für dich: Aufgaben aus echter Not, Beziehungskarte mit Verlauf, eine Suche in Worten, Lesezeichen, Gerüchtewege und Was-wäre-wenn (Zweig und Vergleich). Neue Nachricht `werkzeug`, Schalter `einstellung` mit `vertiefung3` `an`/`aus` (fehlt der Schlüssel, gilt `an`; die ersten 76 Spieltage bleiben ruhig). Einzelheiten in `minecraft/AGENTS.md` Abschnitt 15. Offen: Ansichten für Karte, Tagebuch, Museum und Vergleich.

## 16. Erwachen (Etappe 15, Protokoll 4)

Der Kern zeigt jetzt, wie Bewohner langsam aus Rolle und Routine herauswachsen: ein Routinebruch, bei dem andere sich wundern, Erlebnisse, die aus dem Tritt bringen, Gespräche über die eigene Routine, eigene Wünsche, Ermutigung zu etwas Neuem und, ganz selten, Fragen über die eigene Welt. Jede Stufe der Eigenständigkeit hat Belege und eine Ursachenkette; die Messlatte aus dem Konzept ist eine Abfrage. Gemessen werden Verhalten und Ursachen, nicht Erleben. Neue Nachricht `erwachen` (`messlatte`, `spur`, `stufen`, `weltfragen`), Schalter `einstellung` mit `erwachen` `an`/`aus` (fehlt der Schlüssel, gilt `an`; die ersten 76 Spieltage bleiben ruhig). Einzelheiten in `minecraft/AGENTS.md` Abschnitt 16. Offen: eine Anzeige der Stufe über dem Bewohner und der Messlatte.

## 17. Selbst lebende Welt (Etappe 16, Protokoll 4)

Der Kern kennt jetzt benannte Jahre (ein Bewohner gibt dem vergangenen Jahr nach dem, was es geprägt hat, einen Namen; Lager können es verschieden nennen), Namen für gemeinsam gebaute Bauwerke („Ottos Steg“), Trost und Spott nach einem Scheitern mit neuem Anlauf oder Rückzug und unbeabsichtigte Folgen eines Geschenks (Neid, Vorwurf). Dazu die Modi Mitleben, Verstehen, Regie und Beobachten sowie Abfragen zum Zuschauen: Ursachenkette, Kamera, Halt bei besonderen Momenten, Erzählzeile und Langzeitlauf. Neue Nachricht `selbstwelt`, Schalter `einstellung` mit `welt` `an`/`aus` (fehlt der Schlüssel, gilt `an`; die ersten 76 Spieltage bleiben ruhig). Einzelheiten in `minecraft/AGENTS.md` Abschnitt 17. Offen: Ansichten für Kamera, Zeitraffer mit Halt und die Ursachenkette.

## 18. Tiefe des Erlebens (Etappe 16, Protokoll 4)

Der Kern vertieft, wie Bewohner Rhythmus, Gedanken und Gemeinschaft verarbeiten: die innere Uhr (Nachteulen, Anpassung aus Zuneigung), Haltungen zu Fragen ohne richtige Antwort und Denkrichtungen, Tabus (entstehen aus wiederholtem Schmerz, werden gebrochen oder vergessen), Einsamkeit mit Gründen und Auswegen (wer gern allein ist, wird nicht gerettet), die Deutung von Werken (Heldengeschichte, Warnung, Witz, auch über dich), Bedeutungswandel und Gruppensprache mit dem Wörterbuch des Dorfes sowie den Abschied von dir (vermisst, verblasst, Rückkehr nach Charakter; nur als Abfrage). Neue Nachricht `tiefe`, Schalter `einstellung` mit `tiefe` `an`/`aus` (fehlt der Schlüssel, gilt `an`; die ersten 76 Spieltage bleiben ruhig). Einzelheiten in `minecraft/AGENTS.md` Abschnitt 18. Gemessen werden Verhalten und Ursachen, nicht Erleben. Offen: Ansichten für Wörterbuch, Tabu-Liste und Abschied.
