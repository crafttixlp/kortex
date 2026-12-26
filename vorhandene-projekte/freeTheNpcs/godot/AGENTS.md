# Briefing für den Godot-Agenten: Kleinfeld in 3D

Stand: 24.11.2026 (Repo `crafttixlp/freethenpcs`, main nach PR #21, Protokoll-Version 1, Spielstand-Version 21).
Diese Datei ist die Einstiegsanleitung für jeden KI-Coding-Agenten, der im Ordner `godot/` arbeitet. Bedienung für Menschen steht in [`docs/GODOT.md`](../docs/GODOT.md).

## 1. Worum es geht

**Kleinfeld** ist ein kleines Dorf, dessen Bewohner (NPCs) aus sich selbst leben. Leitbild: Die Bewohner sollen am Ende so lebendig wirken wie die Statisten im Film „Free Guy“, die eigenständig werden: eigene Gedanken, Gefühle, Erinnerungen, Beziehungen, sie lernen dazu. Es ist eine **eigene Welt mit eigenen Figuren**, keine Nachbildung des Films (keine Namen, Orte, Figuren oder Optik daraus übernehmen).

**Oberster Grundsatz: Alles in der Welt passiert, weil ein NPC es wollte.** Keine Skripte, kein Regisseur, keine eingestreuten Zufallsereignisse. Ausnahmen sind nur die Natur (Wetter, Tageszeit) und der Spieler. Jedes Ereignis im Kern hat deshalb einen Urheber (`actor`) und einen Grund (`reason`).

Der Projektinhaber (Le) baut die 3D-Welt selbst in Godot, mit dir. Le programmiert nicht selbst: Erkläre Ergebnisse kurz, auf Deutsch, ohne Fachjargon.

## 2. Architektur: Der Kern rechnet, Godot zeigt an

```
┌──────────────────────────────┐   WebSocket, JSON-Text   ┌─────────────────────────┐
│ Kern (Node.js, src/core)     │  ws://127.0.0.1:8765     │ Godot 4.3+ (godot/)     │
│ Bewohner, Gehirn, Gefühle,   │ ───── hallo, stand, ───► │ Darstellung, Animation, │
│ Gespräche, Wirtschaft, Zeit, │      ereignisse, …       │ Kamera, Eingabe, UI,    │
│ Wetter, Spielstand           │ ◄──── bewege, sagen, ─── │ Physik nur für Optik    │
│ Brücke: src/bruecke, tools/  │      ansprechen, …       │                         │
└──────────────────────────────┘                          └─────────────────────────┘
```

- Start: `npm run bruecke` im Repo-Hauptordner (Node 22+). Optionen: `-- --port 8766 --startzahl 7 --datei meinstand.json`. Die Startzahl bestimmt das Dorf (gleiche Zahl, gleiches Dorf, deterministisch).
- Der Kern ist die **einzige Wahrheit**. Er kennt Godot nicht; Godot kennt die Dorfregeln nicht.
- Dateien der Brücke: `tools/bruecke.js` (Startprogramm), `src/bruecke/dienst.js` (Server, Takt, Rollen), `src/bruecke/protokoll.js` (**alle Nachrichten, maßgeblich**), `src/bruecke/ws.js` (WebSocket ohne Fremdpakete). Tests: `tests/bruecke-*.test.js`.
- Godot-Beispiel: `godot/project.godot`, `godot/haupt.tscn`, `godot/kern_verbindung.gd` (Verbindung, Signale, Sende-Funktionen), `godot/welt.gd` (baut Boden, Orte, Würfel-Bewohner, Spieler-Kapsel, Kamera, Anzeige).
- Der Kern läuft mit 8 Spielminuten pro echter Sekunde bei Tempo 1 (ein Tag = 3 Minuten). Er schickt 10-mal pro Sekunde einen `stand`; Godot glättet dazwischen (`STAND_INTERVALL` in `welt.gd`).
- Mehrere Godot-Fenster dürfen sich verbinden: das erste steuert, weitere schauen nur zu (Nachricht `rolle`).

## 3. Regeln für die Arbeit in Godot

1. **Keine Spiellogik in Godot.** Bedürfnisse, Entscheidungen, Gespräche, Beziehungen, Geld, Zeit, Wetter, Ereignisse: alles rechnet der Kern. Godot zeigt an, was im `stand` und in `ereignisse` steht, und schickt nur Eingaben des Spielers.
2. **Keine Zufalls-Ereignisse oder Skripte in Godot**, die so tun, als hätte ein Bewohner etwas gewollt. Rein optische Dinge (Blätter wehen, Leerlauf-Animation, Fußschritt-Geräusch) sind erlaubt.
3. **Positionen kommen vom Kern.** Bewohner nicht mit eigener Wegfindung oder Physik woanders hinbewegen. Animation, Drehung in Laufrichtung (aus `x/y` und `ziel`) und Glättung sind erlaubt.
4. **Der Spieler** wird ebenfalls vom Kern bewegt: Godot schickt `bewege`, zeigt die Position aus `stand.spieler` an.
5. **Achsen und Maßstab:** Kern-Karte 960 x 600 Einheiten, x nach rechts, y nach unten (Draufsicht). Godot-x = Kern-x, **Godot-z = Kern-y**, Godot-y = Höhe (der Kern kennt keine Höhe). `MASSSTAB = 0.05` (1 Einheit = 5 cm, Karte 48 x 30 m). Immer `kern_zu_welt(x, y, hoehe)` aus `welt.gd` benutzen.
6. **Hindernisse:** Der Kern läuft heute in geraden Linien ohne Hindernisse. Bäume, Zäune, Wände in Godot werden durchlaufen. Orte und Türen (`tuer`) kommen aus `hallo`; Gebäude sollten so stehen, dass Wege zwischen Türen frei bleiben. Wenn echte Hindernisse nötig sind: als Wunsch an den Kern melden, nicht in Godot umgehen.
7. **Texte aus dem Kern nicht umschreiben** (Sprechblasen, Gedanken, Ereignistexte). Anzeigen ja, kürzen für Platz ja, Inhalt erfinden nein.
8. **Keine geschlechtlichen Pronomen** für Bewohner in eigenen Texten (Name oder „der Bewohner“ benutzen).
9. **Protokoll nicht stillschweigend erweitern.** Neue Nachrichten oder Felder baut der Kern (`src/bruecke/protokoll.js` plus Tests). Braucht Godot mehr Daten (z. B. Blickrichtung, Körperhaltung), als Wunsch formulieren.
10. Unbekannte Felder und unbekannte `typ`-Werte **ignorieren**, nicht abstürzen: Der Kern wird erweitert.

## 4. Nachrichten vom Kern zu Godot

Alles ist JSON-Text mit dem Feld `typ`. Zeit `t` in Spielminuten seit Beginn, Positionen in Kern-Einheiten. Vollständige Beispiele aus einem echten Lauf: `docs/GODOT.md`, Abschnitt 7.

| `typ` | Wann | Felder |
| --- | --- | --- |
| `hallo` | einmal nach dem Verbinden (und in `geladen.hallo`) | `protokoll` (aktuell 4), `spielstandVersion`, `karte{breite,hoehe}`, `orte[]`, `haeuser[]`, `absichten[{id,label}]`, `tempi[]`, `minutenProSekunde`, `reichweite`, `spieler{x,y}` |
| `rolle` | nach dem Verbinden | `steuert` (true/false) |
| `stand` | 10-mal pro Sekunde | siehe unten |
| `ereignisse` | wenn es neue gibt | `liste[]` mit `id, t, type, actor, reason, text, cause, about` (jedes Ereignis genau einmal; `cause` = id des auslösenden Ereignisses) |
| `gespraech` | Antwort auf `ansprechen`/`sagen` | `id, bewohner, absicht, absichtLabel, zeilen[{sprecher,text}], ereignis` |
| `bewohner` | Antwort auf Anfrage `bewohner` | `id, name, wesen, alter, beruf, geld, beduerfnisse{}, gefuehle{}, stimmung, beziehungZuDir{zuneigung,vertrauen,vertrautheit}, gedanke, aktion` |
| `tempo` | an alle, wenn das Tempo wechselt | `tempo` |
| `gespeichert` | nach `speichern` | `t, zeit, bytes` |
| `geladen` | nach `laden`/`neu` | `quelle` ("datei"/"neu"), `startzahl`, `zeit`, `hallo{…}` (Welt komplett neu aufbauen) |
| `fehler` | bei unerlaubter Nachricht | `grund` (es hat sich nichts geändert) |

**`orte[]`**: `id` (baeckerei, buero, platz, park), `name`, `x, y, w, h` (Rechteck, links oben), `mitteX, mitteY`, `col` (Farbe), `flaeche` (true = offene Fläche ohne Gebäude), `tuer{x,y}` oder `null`.
**`haeuser[]`**: `id` (0 bis 11), `name`, `x, y, w, h`, `mitteX, mitteY`, `tuer{x,y}`. Zwölf Hausplätze; anfangs sind nicht alle bewohnt (Zuzug, Paare, Kinder).

**`stand`**:
- `t`, `zeit` (z. B. "Mo 10:14"), `tag` (ab 1), `stunde` (0 bis 24, mit Nachkommastellen: für Sonnenstand/Licht), `wetter` (deutsches Wort), `wetterArt` (Kennung, z. B. `regen`; für Effekte), `tempo`.
- `spieler{x, y, ziel{x,y}|null, naechster}`: `naechster` = id des ansprechbaren Bewohners oder `null`.
- `bewohner[]` je Bewohner: `id`, `name`, `x`, `y`, `ziel{x,y}|null`, `action` (Kennung für Animationen; heute `eat`, `sleep`, `work`, `social`, `relax`, `hobby`, `wander`, weitere können dazukommen), `aktion` (deutsche Beschriftung), `bubble` (was gerade gesagt wird, sonst `null`), `thought` (Gedanke), `gefuehl{name,staerke}|null` (stärkstes Gefühl ab 10), `col` (Farbe), `schlaeft`, `zuHause`.
- Die Zahl der Bewohner kann sich ändern (Zuzug, Geburt, Abschied): Figuren anhand der `id` anlegen und entfernen.

## 5. Nachrichten von Godot zum Kern

Nur der steuernde Client darf sie schicken (außer `bewohner`). Fertige Funktionen in `kern_verbindung.gd` stehen in Klammern.

| Nachricht | Wirkung |
| --- | --- |
| `{"typ":"bewege","dx":1,"dy":0}` (`bewege`) | Laufrichtung, je -1 bis 1, gilt 0,4 s: solange die Taste gehalten wird, regelmäßig wiederholen (Beispiel: alle 0,15 s). 0/0 hält an. |
| `{"typ":"bewege","x":450,"y":300}` (`bewege_zu`) | zu einem Punkt laufen (Klick auf den Boden: Welt-Position durch `MASSSTAB` teilen, z wird y). |
| `{"typ":"ansprechen","id":0}` (`ansprechen`) | Gruß an den nächsten Bewohner (id optional). Antwort `gespraech`. Reichweite 55 Einheiten (ca. 2,75 m). |
| `{"typ":"sagen","id":0,"absicht":"plaudern","text":"…"}` (`sagen`) | Absicht aus `hallo.absichten` (gruss, plaudern, kompliment, frage, entschuldigung, spott); `text` optional, höchstens 200 Zeichen. |
| `{"typ":"tempo","tempo":4}` (`tempo`) | 0 (Pause), 1, 4, 12, 60. |
| `{"typ":"bewohner","id":0}` (`bewohner_info`) | Einzelheiten anfordern. |
| `{"typ":"speichern"}` / `{"typ":"laden"}` / `{"typ":"neu","startzahl":5}` | Spielstand-Datei schreiben, laden, neues Dorf. |

Signale von `kern_verbindung.gd`: `verbunden`, `getrennt`, `hallo_erhalten`, `stand_erhalten`, `ereignis` (einzeln je Eintrag aus `ereignisse`), `gespraech_erhalten`, `nachricht_erhalten` (alles andere). Neuverbindung alle 2 s automatisch. Adresse im Inspector (`adresse`).

Grenzen: ohne Schlüssel nur `127.0.0.1`; für einen Kern auf einem Server gibt es den Schlüssel (`BRUECKE_TOKEN`, im Inspector `schluessel`, siehe `docs/SERVER.md`). Nachrichten höchstens 1 MB. Neben Godot kann gleichzeitig die Minecraft-Ansicht verbunden sein (`minecraft/AGENTS.md`); es steuert der erste Client.

## 6. Namen im Kern (nur zur Orientierung)

Godot greift nie direkt auf den Kern zu, nur über die Nachrichten. Wer im Kern nachliest, findet: `state.npcs` (Bewohner), `state.events` (Ereignisprotokoll, `emit` mit Urheber und Grund), `state.wetter`, `state.t` (Spielminuten), `state.player`; Funktionen in `src/core/sim.js`: `createState(seed)`, `advance(state, minuten)`, `movePlayer`, `playerSay`, `interact`, `nearestNpc`; Speichern in `src/core/save.js` (`serialize`/`deserialize`, `SAVE_VERSION`). Orte und Zeit: `src/core/world.js`.

## 7. Was gerade im Kern entsteht (GEPLANT, noch nicht im Protokoll)

Stand 24.11.2026 ist davon **nichts** in main. Nachrichtennamen und Felder sind noch nicht festgelegt. Vor dem Bauen in `src/bruecke/protokoll.js` und `docs/GODOT.md` nachsehen, was wirklich existiert, und erst dann anbinden. Bis dahin höchstens Platzhalter vorbereiten.

**a) Gegenstände in der Welt.** Dinge bekommen eine Beschreibung (was, wo, was man damit tun kann). Bewohner probieren sie aus Neugier, das Gehirn lernt je Ding, es entstehen Vorlieben, Streit um Dinge, Abschauen bei anderen. Godot soll Dinge **melden** können (z. B. eine Bank, die Le im Park platziert). Erwartbar: Godot schickt Ding-Beschreibungen mit Position, der Kern meldet Dinge und ihre Benutzung zurück (im `stand` oder als Ereignis).

**b) Sehen und Hören aus Godot.** Heute zählt im Kern nur die Entfernung (rund ein Platz weit, auch hinter dem Rücken, Wände verdecken nichts). Geplante Aufteilung:
- Godot gibt jedem Bewohner einen **Sichtkegel** (Blickrichtung, Winkel, Reichweite) und einen **Hörkreis**, prüft mit einem **Raycast**, ob eine Wand dazwischen ist, und meldet dem Kern, was ein Bewohner wirklich sieht oder hört (Person, Spieler, Ding, Geräusch).
- Der Kern macht daraus Bemerken, Erinnern und Lernen. Er entscheidet weiterhin alles selbst; Godot liefert nur Sinneseindrücke, keine Absichten.
- Gedanken zur Umsetzung, sobald es so weit ist: nur Änderungen melden (sieht neu / sieht nicht mehr), nicht jeden Frame; schlafende Bewohner nehmen nichts wahr (`schlaeft`); die Blickrichtung kann der Kern auf Wunsch mitliefern, bis dahin aus der Laufrichtung ableiten.

**c) Weitere Wünsche an den Kern**, die Godot helfen würden: Blickrichtung und Körperhaltung im `stand`, Hindernisse/Wege. Diese bei Bedarf über Le anfragen.

Danach geplant (Kern): Gruppen und Außenseiter, eigene Werke, Neugier (Teil 3b), Etappen 12 bis 16 (Welt und Zeit, feinere Kommunikation, Zusammenleben, Erwachen, selbst lebende Welt). Für Godot heißt das vor allem: mehr Ereignisarten, mehr Bewohner, neue `action`-Werte. Darum unbekannte Werte immer anständig anzeigen (z. B. `aktion` als Text) statt abzustürzen.

## 8. Praktische Hinweise

- Eigene 3D-Figuren: in `welt.gd` in `_baue_figur` den Würfel durch eine `.glb`-Szene ersetzen (Anleitung in `docs/GODOT.md`, Abschnitt 4). Namen und Sprechblasen hängen am selben Knoten.
- Animationen nach `action` wählen; Laufen erkennen, wenn sich `x/y` ändert oder `ziel` gesetzt ist.
- Tag und Nacht aus `stand.stunde`, Wetter-Effekte aus `wetterArt`.
- Sprechblasen aus `bubble`, Gedanken aus `thought`, Ereignisticker aus `ereignisse` (`text`).
- Fehlersuche Verbindung: `docs/GODOT.md`, Abschnitt 6.
- Kern-Tests laufen mit `npm test` (Node). Godot-Code ändert den Kern nicht; wer doch am Kern oder an der Brücke etwas ändert, muss `npm test` grün halten und den Spielstand-Aufbau nicht brechen.
- Repo-Arbeitsweise: Änderungen auf einem eigenen Zweig, Pull Request gegen `main`, kurzer Bericht an Le.

## 9. Kern auf einem Server (24/7)

Der Kern kann rund um die Uhr auf einem Linux-Server laufen (Anleitung für Menschen: [`docs/SERVER.md`](../docs/SERVER.md)). Für Godot ändert sich nur die Verbindung, das Protokoll bleibt gleich:

- `kern_verbindung.gd` hat zwei Felder im Inspector: `adresse` (z. B. `wss://kleinfeld.example.de` hinter Caddy, oder `ws://IP:8765`) und `schluessel` (= `BRUECKE_TOKEN` auf dem Server). Der Schlüssel wird als `?token=…` an die Adresse gehängt; der Kern nimmt auch `Authorization: Bearer …`. Leerer Schlüssel = Kern auf diesem Rechner wie bisher.
- Den Schlüssel **nie** ins Repo schreiben (nicht in `haupt.tscn` speichern, die Datei ist eingecheckt). Für eigene Builds aus einer nicht eingecheckten Datei oder Umgebungsvariable lesen, z. B. `OS.get_environment("KLEINFELD_TOKEN")`.
- Falscher Schlüssel: der Handshake scheitert mit 401, nach 10 Fehlversuchen 10 Minuten lang 429; `kern_verbindung.gd` versucht es dann einfach weiter alle 2 s. Mehr als 32 gleichzeitige Verbindungen: 503.
- Verbindungen übers Internet können abreißen: der vorhandene Neuversuch reicht, nach dem Wiederverbinden kommt wie immer `hallo`, `rolle`, `stand`. Dazwischen nichts Eigenes weitersimulieren.
- Das Dorf läuft weiter, während Godot aus ist. Nach dem Verbinden kann viel Zeit vergangen sein (andere Bewohner, Zuzug, Abschied): immer alles aus `hallo` und `stand` neu aufbauen, nichts aus einer früheren Sitzung annehmen.
- `stand.tempo` kann auf dem Server krumm sein (Echtzeit = 1/480 ≈ 0,002). Nur zur Anzeige benutzen; schicken darf Godot weiter nur die Werte aus `hallo.tempi`. Geht der letzte Client, setzt der Kern das Tempo selbst aufs Grundtempo zurück.
- Auf Servern mit `BRUECKE_OHNE_NEU=1` beantwortet der Kern `neu` mit `fehler`. Vor einem erlaubten `neu` sichert er das alte Dorf als `spielstand.json.vor-neu`.

## Neue Nachrichten (Protokoll 2)

Vom Kern: `dinge` (Liste der Dinge in der Welt, nur bei Änderung), im `stand` je Bewohner `blick` und `nutzt`. Optional an den Kern: `ding`, `sicht`, `koerper`. Details: `docs/MINECRAFT.md`, Abschnitt 9. Unbekannte Nachrichten und Felder immer ignorieren.

## Nachtrag: Protokoll 4 (Wissen und Werke)

`stand.bewohner[]` trägt zusätzlich `unterwegs` (`{ziel, zweck, bis}`), solange der Bewohner im Nachbardorf ist (dann `x` bei -60, außerhalb der Karte): Figur ausblenden, nicht bewegen. `hallo.wissen` und `einstellung.wissen` (`an`/`aus`) sind neu. Neue Ereignisarten im Strom `ereignisse`: `reise`, `reise-zurueck`, `nachbar-haltung`, `buch-geschrieben`, `buch-gelesen`, `kunstwerk`, `werk-lob`, `werk-spott`, `schule-eroeffnet`, `unterricht`, `schule-ende`, `vorbild-bewundert`, `vorbild-naehe`, `vorbild-enttaeuscht`. Unbekannte Felder ignorieren.

## Neue Nachrichten (Protokoll 4: Lebenslauf)

Der Kern kennt Tod, Charakterwandel, Spitznamen, Rückblick und einen Regie-Modus (Schalter `lebenslauf` und `tod`, beide im `hallo`, per `einstellung` änderbar). Protokoll-Nummer 4 (ein anderes Paket kann dieselbe Nummer wählen: dann die nächste freie nehmen und hier nachtragen).

- Vom Kern an alle: `{"typ":"tod","id":3,"name":"Otto","alter":78,"t":41000,"ereignis":812,"text":"Otto ist im Alter von 78 Jahren gestorben","grund":"das Alter"}`. Figur und Bot der `id` entfernen (der Bewohner fehlt danach auch im `stand`); die Ursache steht als Ereignis `tod` (Urheber `Natur`). Unbekannte Felder ignorieren.
- An den Kern (nur der Steuernde): `regie` mit `art`: `ereignis` (`was`: `geschenk`, `missgeschick`, `fest`; `wer`, `betrag` 1 bis 200), `bewohner` (`steckbrief`: `name`, `wesen`, `w{eat,sleep,work,social,relax}`, `aufstehen`, `alter`, `geld`, `hobby`, `haltungen{}`, `nachtragend`, `vergibt`, `neugierig`), `wetter` (`wetter`: `sonnig|bewoelkt|regen|sturm|nebel`), `vorspulen` (`tage` 1 bis 30). Antwort `{"typ":"regie","art":…,"ereignis":<id>,…}` oder `fehler`. Jeder Eingriff ist ein Ereignis `regie` mit Urheber `Du`.
- An den Kern: `{"typ":"lebenslinie","wer":0}` (id oder Name). Antwort `{"typ":"lebenslinie","id","name","tot","momente":[{"t","art","text","ev"}]}`; `ev` ist eine Ereignis-id oder `null`. Reine Abfrage.
- `einstellung` nimmt zusätzlich `lebenslauf` und `tod` (`"an"`/`"aus"`).

## 13. Feinheiten und weitere Spieler (Protokoll 4, additiv)

Neu: `hallo.feinheiten`, `hallo.maxMitspieler`, `hallo.mitspieler`, `stand.mitspieler` (je `{name, x, y, ziel, naechster}`), `bewohner.beziehungZuMitspielern`, Nachricht `mitspieler` (`beitritt`, `geht`, `bewege`, `sagen`, `liste`), `einstellung feinheiten`, neue Ereignisarten für Gewohnheiten, Andenken, Gewissen, Wettbewerbe und Gäste (Liste in `../minecraft/AGENTS.md` Abschnitt 13). Die Felder fehlen ohne Gäste; Unbekanntes ignorieren. Die Anzeige weiterer Spieler ist noch nicht gebaut (Figuren, Namen, Steuerung je Client); die Leitung bindet jeden Gast an seinen Client.

## Neue Nachrichten (Protokoll 4: Stimmen, Etappe 13a)

`hallo.stimmen` (`an`/`aus`); `einstellung` mit `stimmen`. Im `stand`: je Bewohner `haltung`, `geste`, `zugewandt`, `abgewandt`, `abstand` (`{Name: Pixel}`), `blickGrad`; dazu `post: {ungelesen, gesamt}`. Client an Kern: `{"typ":"post"}` (Antwort `post` mit `zettel` Liste), `{"typ":"zettel","id":3,"aktion":"lesen"}` oder `{"typ":"zettel","id":3,"aktion":"antworten","antwort":"freundlich"}` (`kuemmern`, `abwimmeln`), `{"typ":"lauschen"}` (Antwort `lauschen` mit `zeilen`, `bemerkt`). Neue Ereignisarten: `gruppe`, `partei`, `mithoeren`, `mithoeren-betroffen`, `mithoeren-missverstanden`, `zettel`, `zettel-da`, `zettel-gelesen`, `zettel-antwort`, `lauschen`, `belauscht`. Alles additiv, die Protokoll-Nummer bleibt 4.

## Vertiefungen 14c (Protokoll 4, additiv)

Neu: `hallo.vertiefung2` (`an`/`aus`), `einstellung vertiefung2`, neue Ereignisarten (zum Beispiel `durchschaut`, `gruppendruck`, `angst`, `heimweh`, `lebenstraum`, `rat-berufen`, `skandal`, `ruecktritt`, `protest`, `glaubenstag`, `lebensfest`, `sitte-verletzt`, `verdacht`, `dorfgericht`, `markenzeichen`). Die Ansicht muss nichts ändern; ein unbekannter Ereignistyp wird wie bisher mit seinem Text angezeigt.


## 14. Vertiefungen Teil 1 (Etappe 14b, Protokoll 4, additiv)

Der Kern führt Gespräche gezielter (Gesprächsziele, Unterbrechungen mit offenem Faden, Gedankenblasen, Selbstgespräche), lässt Erinnerung spürbar werden (Auslöser, Kernerinnerungen, Auffrischen, Verdrängen, falsche Erinnerungen), kennt mehr Lernwege (Vorsätze, Faustregeln, Lernen aus Geschichten, Lernphasen, deine Rückmeldung), Feinheiten von Beziehungen (Respekt, Dankbarkeit, erster Eindruck, bester Freund, Rituale, Stufen der Versöhnung) und den Weg vom Anfänger zum Meister (vier Stufen, Durststrecken, Ausrüstung, Kombinationen, gemeinsame Vorhaben) sowie Wissen im Dorf (Wissensgebiete, Legenden). Alles hängt an einem Schalter, `einstellung vertiefung1` (`an` ist der Standard, ein fehlender Schlüssel gilt als `an`, `aus` ist bitgleich zu vorher), und beginnt erst nach 60 Spieltagen. Die Wirkungsanzeige lässt sich getrennt abschalten (`einstellung wirkungsanzeige` `aus`). `PROTOKOLL_VERSION` bleibt 4, alle neuen Felder sind additiv.

Neu: `hallo.vertiefung1` (`an`/`aus`); `einstellung` mit `vertiefung1` und `wirkungsanzeige`; in der Antwort `gespraech` zusätzlich `wirkung` (ein Satz, was sich durch das Gespräch geändert hat, nur wenn die Wirkungsanzeige an ist) und `merkzeichen` (was sich der Bewohner aus deinen Sätzen gemerkt hat, nur wenn etwas da ist). Neue Nachricht `hilfen` mit `art`: `vorschlaege` (`wer`; Antwort `saetze`, drei Sätze `{absicht, text, grund}`, nie Spott), `protokoll` (optional `name`, `limit` 1 bis 30; Antwort `eintraege`: deine Gespräche und die mitgehörten, jüngstes zuerst), `merkzeichen` (`wer`; Antwort `zeichen`), `rueckmeldung` (`wer`, `urteil` `gut` oder `nicht-nett`; nur in Reichweite, einmal am Tag je Bewohner) und `taetigkeit` (`sorte`, `name`, `verb`, `ort`, `solo`, `wirkung`, `ware`, `grund`: eine eigene Tätigkeit anlegen, braucht `einstellung erfinden`). `vorschlaege`, `protokoll` und `merkzeichen` lesen nur. Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `gespraech-enttaeuscht`, `selbstgespraech`, `erinnerung-ausgeloest`, `kernerinnerung`, `erinnerung-falsch`, `vorsatz`, `vorsatz-gehalten`, `vorsatz-gebrochen`, `faustregel`, `faustregel-korrigiert`, `lehre-gehoert`, `selbsterkenntnis`, `lernphase`, `rueckmeldung`, `erster-eindruck`, `vernachlaessigt`, `ritual-fest`, `ritual-ausgefallen`, `versoehnung-stufe`, `freunde-eifersucht`, `ungleiche-beziehung`, `loyalitaetskonflikt`, `bester-freund`, `bester-freund-verloren`, `durststrecke-aufgegeben`, `ausruestung-gekauft`, `kombination`, `durchbruch`, `vorhaben-gegruendet`, `vorhaben-vollendet`, `gemeinschaft-gescheitert`, `erfindung-entdeckt`, `legende-entstanden`. Unbekannte Felder und Ereignisarten ignorieren.


## 14. Zusammenleben (Etappe 14a, Protokoll 4, additiv)

Neu: `hallo.zusammen` (`an`/`aus`), `einstellung zusammen`, Nachricht `zusammen` (`liste`, `beitreten`, `austreten`, `gruenden`, `aushaengen`) und neue Ereignisarten für Vereine, Nachbarschaftshilfe, Rivalitäten, das Schwarze Brett, Rollen im Freundeskreis, Besuche, Jung und Alt, Stammtisch, Dorfdienste und Willkommen (Liste und Felder in `../minecraft/AGENTS.md` Abschnitt 14). Die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren. Eine Anzeige des Schwarzen Bretts am Marktplatz ist noch nicht gebaut.

## 15. Vertiefungen Teil 3 (Etappe 14d, Protokoll 4, additiv)

Neu: `hallo.vertiefung3` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung vertiefung3` und die Nachricht `werkzeug` mit `art` `aufgaben` (`limit`), `tagebuch` (`wer`, `limit`), `karte`, `verlauf` (festgehaltene Stände zum Abspielen), `suche` (`text`: eine Frage in Worten), `geruecht` (`name`), `lesezeichen` (`op` `setzen` mit `ev` und `notiz`, `liste`, `loeschen` und `ansehen` mit `id`), `orte`, `museum`, `dorfwoerter`, `stimme` (`wer`), `speicher`, `zweig`, `zweig-laufen`, `vergleich`, `zweig-weg`. Alles Abfragen auf dem Kern; nur `lesezeichen setzen` legt einen kleinen Eintrag an, `zweig` legt neben der Welt eine Kopie an. Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `unglueck`, `unglueck-hilfe`, `unglueck-gedrueckt`, `unglueck-ende`, `raetsel`, `raetsel-geloest`, `raetsel-aufgeklaert`, `raetsel-vergessen`, `trend-neu`, `trend-uebernimmt`, `trend-vorbei`, `museum-gegruendet`, `museum-stueck`, `museum-besuch`, `ausflug`, `nachtrunde`, `nacht-anvertraut`, `ort-geschichte`, `missverstaendnis-kraenkung`, `missverstaendnis-geklaert`, `ironie-woertlich`, `schweigt`, `dorfwort-gelernt`, `dorfsprache-angekommen`, `tagebuch-gelesen`, `tagebuch-bemerkt`. Die ersten 76 Spieltage bleiben ruhig. Die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren. Noch nicht gebaut: eine Ansicht für die Beziehungskarte, das Tagebuch im Inspektor, den Vergleich zweier Verläufe und das Dorfmuseum.

## 16. Erwachen (Etappe 15, Protokoll 4, additiv)

Neu im Kern: `hallo.erwachen` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung` mit `erwachen` und die Nachricht `erwachen` mit `art` `messlatte` (optional `wer`: welche der fünf Momente aus dem Konzept von selbst entstanden sind, je Moment `erfuellt`, `anzahl` und bis zu drei Belege mit Ereignis-id), `spur` (`wer`: Belege, belegte und vom Gehirn gemessene Stufe, was zur nächsten Stufe fehlt), `stufen` (alle Bewohner) und `weltfragen` (Fragen über die eigene Welt und wer wie damit umgeht). Reine Abfragen; Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `routine-bruch`, `erw-wundert`, `erw-erlebnis`, `erw-anstoss`, `erw-selbstfrage`, `erw-wunsch`, `erw-ermutigt`, `erw-wagt`, `erw-stufe`, `erw-weltfrage`, `erw-weltfrage-gehoert`; jede Stufe (`erw-stufe`) nennt in `reason` ihre Belege und hat eine Ursachenkette. Erwachen ist selten und langsam und beginnt nach 76 Spieltagen. Gemessen werden Verhalten und Ursachen; die Nachrichten sagen nichts darüber, ob dahinter Erleben steckt, und Ansichten sollten das auch nicht behaupten. Die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren. Noch nicht gebaut: eine Ansicht für die Messlatte und die Spur eines Bewohners (zum Beispiel als Stufenanzeige im Inspektor).

## 17. Selbst lebende Welt (Etappe 16, Protokoll 4, additiv)

Neu: `hallo.welt` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung welt` und die Nachricht `selbstwelt` mit `art` `modus` (ohne `modus` abfragen, mit `modus` `mitleben`, `verstehen`, `regie` oder `beobachten` setzen; die Antwort nennt auch die `rechte`), `kette` (`ev`: wer es wollte und warum, Glied für Glied bis zum Wunsch oder zur Natur; im Mitleben nur für Ereignisse, die dich selbst betreffen), `kamera` (wem die Ansicht folgen kann: `ziel` mit `wer`, `x`, `y` oder null), `halt` (`seit`: Ereignis-id; besondere Momente seit dann, bei denen ein Zeitraffer anhalten kann), `erzaehler` (`ev` optional: eine Zeile mit dem Grund), `langzeit` (`tage` 1 bis 120, nur im Modus `beobachten`: das Dorf läuft ohne dich weiter, die Antwort ist ein Chronik-Bericht), `chronik` (`tage`, `limit`), `jahre` (benannte Jahre), `namen` (Namen der Bauwerke), `zustand`. Alles Abfragen auf dem Kern; nur `modus` und `langzeit` ändern etwas. Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `jahr-benannt`, `jahr-uneinig`, `ort-benannt`, `trost-scheitern`, `spott-scheitern`, `neuer-anlauf`, `rueckzug-scheitern`, `neid-geschenk`, `neid-vorwurf`. Die ersten 76 Spieltage bleiben ruhig. Die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren. Noch nicht gebaut: Ansichten für Kamera-Folgen, Zeitraffer mit Halt und die Ursachenkette zum Anklicken.

## 18. Tiefe des Erlebens (Etappe 16, Protokoll 4, additiv)

Neu: `hallo.tiefe` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung tiefe` und die Nachricht `tiefe` mit `art` `rhythmus` (Chronotyp je Bewohner, Rhythmus der Freunde, Nachtkreis, Anpassungen), `haltungen` (Überzeugungen mit Frage und Denkrichtungen), `tabus` (Thema, Grund oder `vergessen`, Brüche mit Reaktion), `einsamkeit` (wer einsam ist, Gründe, Einladungen, wer gern allein ist), `kunst` (Deutungen von Werken, `ueberDich`: wie das Dorf dich sieht), `woerterbuch` (Dorfwörter mit Herkunft und Wandel, Gruppensprache, Generationen), `koerper` (Grenzen und Aufmerksamkeit) und `abschied` (Abschied von dir: je Bewohner Tage ohne dich, Stufe `bemerkt`/`vermisst`/`fragt-nach`/`verblasst`, Kernerinnerungen, Rückkehr `freude`/`vorwurf`/`verlegenheit`/`unbefangen`, das Dorf ohne dich); optional `wer` bei `rhythmus`, `koerper`, `abschied`. Alles Abfragen, Fehler als `{typ:'fehler', grund}`. Neue Ereignisarten: `tief-nachteulen`, `tief-anpassung`, `tief-haltung`, `tief-gespraech`, `tief-schule`, `tief-tabu`, `tief-tabubruch`, `tief-tabu-gebrochen`, `tief-einsam`, `tief-einladung`, `tief-einsam-ende`, `tief-fragt-nach`, `tief-deutung`, `tief-wortwandel`, `tief-wendung`. Die ersten 76 Spieltage bleiben ruhig. Gemessen werden Verhalten und Ursachen, nicht Erleben; Ansichten sollten das auch nicht behaupten. Die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren. Noch nicht gebaut: Ansichten dazu (Wörterbuch, Tabu-Liste, Abschied von dir).
