# Briefing für den Minecraft-Agenten: Kleinfeld in Minecraft

Stand: 24.11.2026 (main nach PR #24). Einstiegsanleitung für jeden KI-Coding-Agenten, der im Ordner `minecraft/` arbeitet. Bedienung für Menschen: [`docs/MINECRAFT.md`](../docs/MINECRAFT.md). Das Protokoll der Brücke (alle Nachrichten) steht in `src/bruecke/protokoll.js` (Quelle der Wahrheit, mit `tests/bruecke-protokoll.test.js`). Godot ist gestrichen; `godot/AGENTS.md` und `docs/GODOT.md` sind nur noch Altbestand und können vom Protokoll abweichen.

## 1. Worum es geht

**Kleinfeld** ist ein Dorf, dessen Bewohner (NPCs) aus sich selbst leben. Leitbild: so lebendig wie die Statisten im Film „Free Guy“, die eigenständig werden (Gedanken, Gefühle, Erinnerungen, Beziehungen, Lernen). Eigene Welt mit eigenen Figuren, keine Nachbildung des Films.

**Oberster Grundsatz: Alles in der Welt passiert, weil ein NPC es wollte.** Keine Skripte, kein Regisseur, keine eingestreuten Ereignisse. Ausnahmen nur Natur (Wetter, Tageszeit) und Spieler. Jedes Ereignis im Kern hat einen Urheber (`actor`) und einen Grund (`reason`).

Der Projektinhaber (Le) programmiert nicht selbst: Ergebnisse kurz, auf Deutsch, ohne Fachjargon erklären.

## 2. Architektur: Der Kern rechnet, Minecraft zeigt an

```
Kern (Node, src/core)  ⇄  Brücke (npm run bruecke, ws://127.0.0.1:8765, JSON)  ⇄  minecraft/start.js  ⇄  Minecraft-Server
                                                                                  ein Mineflayer-Bot je Bewohner
```

- Start (drei Fenster): Minecraft-Server (Paper, `online-mode=false`, flache Welt), im Repo `npm run bruecke`, dann `cd minecraft && npm install && npm start` (oder `node start.js <einstellungsdatei>`).
- Der Kern ist die **einzige Wahrheit** und hat keine Abhängigkeiten. Mineflayer gehört nur nach `minecraft/` (eigene `package.json`: `mineflayer ^4.39`, `mineflayer-pathfinder ^2.4.5`, Node 22+).
- Mehrere Clients dürfen gleichzeitig am Kern hängen (früher Godot und Minecraft, Godot ist gestrichen). **Nur der erste Client steuert** (Nachricht `rolle`); weitere schauen zu, ihr `bewege`/`sagen` wird abgelehnt.
- Kern auf einem Server: Schlüssel per `BRUECKE_TOKEN` oder `kern.schluessel`, Adresse `wss://…` (siehe `docs/SERVER.md`).

### Dateien

| Datei | Aufgabe |
| --- | --- |
| `start.js` | WebSocket-Client der Brücke (eingebautes Node-22-WebSocket), lädt Einstellungen, verbindet Leitung und Bot-Fabrik. |
| `lib/leitung.js` | **Reine Logik** ohne Netz und ohne Mineflayer: übersetzt Kern-Nachrichten in Bot-Befehle und Chat in Kern-Nachrichten. `erzeugeLeitung({ senden, erzeugeBot, einstellungen, log, jetzt })`, `STANDARD`, `mischeEinstellungen`. |
| `lib/mineflayer-bot.js` | Adapter: `botFabrik(server, log)` liefert je Name einen Bot mit `gehe(x,z)`, `sage(text)`, `fluester(an,text)` (per `/msg`), `schleichen(an)`, `position()`, `spielerPos(name)`, `teleportiere(x,z)` (per `/tp`), `onChat(cb)`, `onEnde(cb)`, `beenden()`. |
| `lib/karte.js` | Umrechnung Kern ⇄ Minecraft: `baueKarte(hallo, einstellungen)`, `kernZuMc`, `mcZuKern`, `ortsListe`. |
| `lib/chat.js` | Chat deuten (`deuteChat`), Bot-Namen (`botName`, 3 bis 16 Zeichen), Chatzeile säubern (`chatZeile`, max. 250 Zeichen), Bremse gegen Chat-Flut (`erzeugeBremse`). |
| `einstellungen.beispiel.json` | Vorlage; die echte `einstellungen.json` ist gitignored. |
| `../tests/minecraft.test.js` | Tests mit Schein-Bots (ohne Server). |

Neue Minecraft-Fähigkeiten gehören zuerst in die Adapter-Schnittstelle (`mineflayer-bot.js`) und werden in `leitung.js` mit Schein-Bots testbar benutzt.

## 3. Regeln

1. **Keine Spiellogik in Minecraft.** Bedürfnisse, Entscheidungen, Gespräche, Beziehungen, Geld, Zeit, Wetter, Ereignisse rechnet der Kern. Die Bots laufen nur dorthin, wo der Kern ihren Bewohner sieht (`stand.bewohner[].x/y` bzw. `ziel`), und sagen, was er sagt (`bubble`).
2. **Minecraft meldet nur Eingaben des Spielers:** seine Position (`{"typ":"bewege","x":…,"y":…}`, umgerechnet mit `mcZuKern`) und seinen Chat (`{"typ":"sagen","absicht":…,"text":…}`), dazu `bewohner` (für `!info`) und `tempo`. Mit Entdecken (Abschnitt 9) kommen hinzu: `welt` (Wahrnehmungen und Dingwissen), `zeigen` (`!das`), `vormachen` (`!zeig`, `!mlg`, Bauen), `versuch` (Ausgang eines Übungsversuchs) und `einstellung` (Entdecken und Hände einschalten). Der Kern entscheidet, was daraus wird.
3. **Keine erfundenen Bot-Handlungen.** Bots dürfen nicht von sich aus abbauen, bauen, kämpfen, Dinge aufheben oder Sätze sagen, die nicht vom Kern kommen. Pathfinder läuft mit `canDig = false` und ohne Türme bauen.
4. **Texte aus dem Kern nicht umschreiben.** Kürzen für die Chatzeile ja, Inhalt erfinden nein. Keine geschlechtlichen Pronomen für Bewohner in eigenen Texten.
5. **Chat bremsen:** Sprechblasen nur an Spieler in `sprechblasen.reichweite` (24 Blöcke), je Bewohner höchstens alle `abstandSekunden` (4 s). Bot-Anmeldungen im Abstand `anmeldeAbstandMs` (4500 ms), sonst wirft Paper sie hinaus.
6. **Protokoll nicht stillschweigend erweitern.** Neue Nachrichten baut der Kern (`src/bruecke/protokoll.js` plus Tests). Unbekannte `typ`-Werte und Felder ignorieren, nicht abstürzen.
7. `npm test` im Repo-Hauptordner muss grün bleiben (enthält `tests/minecraft.test.js`). Änderungen auf eigenem Zweig, Pull Request gegen `main`, kurzer Bericht an Le.

## 4. Karte und Maßstab

- Kern-Karte: 960 x 600 Einheiten, x nach rechts, y nach unten (Draufsicht), keine Höhe.
- Minecraft: **Kern-x → mc-x, Kern-y → mc-z.** Linear: `mc = ursprung + kern * bloeckeProEinheit`. Standard `0.1` und `ursprung {x:-48, z:-30}`: Dorf 96 x 60 Blöcke, Mitte bei 0, 0. Höhe (mc-y) bestimmt die Welt, nicht der Kern.
- **Verankerte Orte:** `orte.<id> = {x, z}` (ids `baeckerei`, `buero`, `platz`, `park`, `haus1` bis `haus12`) legt die Mitte eines Ortes auf ein eigenes Gebäude. Alles im Ortsrechteck (plus 15 Einheiten Rand für Türen) wird um diesen Anker abgebildet, der Rest bleibt linear. `mcZuKern` rechnet zurück.
- Größerer Maßstab = längere Wege; bei hohem Tempo kommen Bots nicht hinterher. Dann `teleportAbBloecken` setzen (Bots brauchen OP).

## 5. Einstellungen (`einstellungen.json`)

`server{host, port, version}`, `kern{adresse, schluessel}`, `spieler` (leer = wer zuerst schreibt, wird „Du“), `bloeckeProEinheit`, `ursprung{x,z}`, `orte{}`, `sprechblasen{reichweite, abstandSekunden}`, `anmeldeAbstandMs`, `teleportAbBloecken` (0 = aus), `tempo` (beim Verbinden setzen, `null` = nicht ändern). Erklärung je Feld: `docs/MINECRAFT.md` Abschnitt 4.

## 6. Chat

- Freitext wird zu einer Absicht geraten: `gruss`, `frage`, `kompliment`, `entschuldigung`, sonst `plaudern`.
- Befehle: `!hallo`, `!plaudern`, `!lob`, `!frage`, `!sorry`, `!spott` (jeweils mit optionalem Text), `!info` (Einzelheiten zum nächsten Bewohner, als Flüstern), `!tempo 0|1|4|12|60`, `!hilfe`.
- Ansprechen geht nur aus der Nähe (Kern-Reichweite 55 Einheiten, bei 0.1 etwa 5 Blöcke). Fehler des Kerns (`fehler.grund`) flüstert ein Bot dem Spieler.

## 7. Bekannte Grenzen

- Bots laufen, sprechen und ducken sich im Schlaf (`schlaeft`). Setzen, Abbauen und Benutzen gibt es nur beim Üben eines gelernten Ablaufs (Abschnitt 9), noch ungeprüft auf einem echten Server.
- Je Bewohner ein Spielerplatz (bis 12 Bewohner, `max-players` mindestens 13).
- Der Kern erfährt nicht, wo ein Bot wirklich steht: hängt er fest, gilt der Bewohner im Kern trotzdem als angekommen.
- Ein Lauf mit echtem Paper-Server und echtem Minecraft-Client steht noch aus.

## 8. Was im Kern entsteht (teils umgesetzt)

**Erledigt (Protokoll 2):** Gegenstände in der Welt, Sehen und Hören, Körpergefühl: Nachrichten `ding`, `sicht`, `koerper`, `dinge`, Felder `blick` und `nutzt` im `stand`, Code in `minecraft/lib/{dinge,koerper,welt}.js`, Beschreibung in `docs/MINECRAFT.md` Abschnitt 9. Der Rest dieses Abschnitts ist die ursprüngliche Planung.

Stand 24.11.2026 ist von den übrigen Punkten **nichts** in main, Nachrichtennamen stehen noch nicht fest. Vor dem Anbinden in `src/bruecke/protokoll.js` nachsehen.

- **Gegenstände in der Welt:** Dinge mit Beschreibung (was, wo, was man damit tun kann), Bewohner probieren aus Neugier, lernen je Ding, Vorlieben, Streit, Abschauen. Anzeigen sollen Dinge melden können. Für Minecraft naheliegend: Blöcke/Objekte als Dinge melden, Benutzung durch Bots erst, wenn der Kern sie anordnet.
- **Sehen und Hören von der Anzeige:** Die Anzeige prüft Sichtkegel, Hörkreis und Verdeckung (in Minecraft z. B. Blickrichtung und `bot.canSeeBlock`/Raycast) und meldet dem Kern nur, was ein Bewohner wirklich wahrnimmt. Der Kern macht daraus Bemerken, Erinnern, Lernen. Nur Änderungen melden, Schlafende nehmen nichts wahr.
- Danach: Gruppen und Außenseiter, eigene Werke, Etappen 12 bis 16. Für Minecraft heißt das vor allem neue `action`-Werte und Ereignisarten: unbekannte Werte immer anständig behandeln.

## 9. Entdecken, Zeigen, Vormachen

Neu in `lib/` (rein und mit Attrappen getestet in `../tests/minecraft-entdecken.test.js`; Protokoll in `docs/ENTDECKEN.md` Abschnitt „Nachrichten der Brücke“, Bedienung in `docs/MINECRAFT.md` Abschnitt 8):

| Datei | Aufgabe |
| --- | --- |
| `lib/sinne.js` | `eigenschaften(art, daten)` (rein: Block, Gegenstand, Tier, Monster → Eigenschaften 0..1 aus Name und minecraft-data-Feldern wie `hardness`, `emitLight`, `foodPoints`), `artVonEntity`, `wahrnehmen(bot)`, Drossel `erzeugeSinne` (alle 3 s bis 3 Meldungen je Bot, neue zuerst, derselbe Schlüssel nach 120 s wieder). |
| `lib/zuschauen.js` | `deuteBlockwechsel`, `schritteAusBloecken`, `erzeugeZuschauer` (Ruhe 4 s oder `!zeig` … `!fertig`), `zeigeZiel`, `blickRichtung`, `naechsteFigur`, Rezept `MLG`. |
| `lib/haende.js` | `setzen`, `abbauen`, `benutzen`, `nehmen`, `aufheben`, `springen`, `gehen`, `schauen`, `warten`, `abstandZumBoden`, Ausführer `fuehreAus(bot, schritte, { streuung, versuch })` → `{ erfolg, abweichung, moeglich }`. Streuung per Hash, kein Zufall. |
| `lib/auftraege.js`, `lib/taten/setzen.js` | Aufträge des Kerns (`stand.bewohner[].auftrag`, Konzept `docs/KONZEPT-MINECRAFT-HANDELN.md` 3.1): `auftraege.js` (rein) gleicht neu/gleich/weg ab und setzt das Zeitlimit; `taten/setzen.js` führt `art: 'bauen'` aus (ein Block alle 4 s, nur in Luft, nie abbauen, nur innerhalb des Plans). Adapter: `fuehreAuftrag(auftrag, optionen)`, `abbrechen()`. |
| `lib/lernen.js` | Verbindet das mit der Leitung: `welt` aus den Sinnen, `zeigen` und `vormachen` aus Chat und Blockwechseln, Üben aus `stand.bewohner[].ueben` und `versuch` zurück. |

Ablauf: Nur wenn die Bewohner im `stand` das Feld `entdeckt` tragen (Kern hat Entdecken an), meldet die Ansicht etwas. Chat: `!das <Name>`, `!zeig <Name>` … `!fertig`, `!mlg`. Üben nur mit `"haende": true` (die Ansicht schickt dann `einstellung` mit `haende: "ansicht"`), nur wenn der Kern `ueben` liefert, die Handlung `hobby`, `relax` oder `wander` ist, und höchstens alle `uebenAbstandSekunden` (60) je Bot. Während ein Bot übt, folgt er nicht dem Kern (`beschaeftigt`). Fehlen Dinge im Inventar oder fehlt beim Wasser-Sprung die Höhe (mindestens 4 Blöcke), wird kein `versuch` geschickt.

Ausnahme zu Regel 3: Bots handeln hier, weil der Kern einen Übungswunsch des Bewohners meldet, nie von sich aus. Die Bewohner lernen über Merkmale und Wörter; kein echtes Erleben versprechen.

Neue Adapter-Methoden in `mineflayer-bot.js`: `wahrnehmung()`, `fuehreAus(schritte, optionen)`, `onBlock(cb)` (Blockwechsel, nur am Ohr-Bot), `spielerZeigt(name)` (`{ gehalten, angeschaut }`). Attrappen ohne diese Methoden werden übersprungen. Neue Einstellungen: `entdecken`, `haende`, `uebenAbstandSekunden`, `sinne{abstandSekunden, maxJe, wiederSekunden}`.

## 10. Jahreslauf und Bauwerke (Protokoll 3)

Neu im Kern: `hallo.jahreslauf`, im `stand` `jahreszeit`, `jahreszeitNr`, `tagImJahr`, `jahr`, `wetterBild`; Dinge können `bauwerk`, `fortschritt` (Baustelle, 0 bis 1), `erbauer`, `baujahr` tragen. In `lib/bauwerk.js` (rein, Test `../tests/minecraft-bauwerk.test.js`): `bauwerkBloecke(key, fortschritt)` liefert `{dx, dy, dz, block}` unten zuerst, `bauwerkMaterial(key)` zählt die Blöcke. Gebaut wird noch nicht; Bots dürfen es erst, wenn der Kern es anordnet (Regel 3). Unbekannte Felder und Bauwerke ignorieren.

## 11. Wissen und Werke (Protokoll 4)

Neu im Kern: `hallo.wissen` (`an`/`aus`), `einstellung` mit `wissen`; im `stand` trägt ein Bewohner `unterwegs` (`{ziel, zweck, bis}`), solange er im Nachbardorf ist. Dann steht sein `x` bei -60, also außerhalb der Karte, und er schläft, isst und redet nicht im Dorf. Adapter blenden Bewohner mit `unterwegs` aus (kein Bot, keine Figur) und zeigen sie wieder, wenn das Feld verschwindet (`bis` ist die Spielminute der Rückkehr). Neue Ereignisarten im Strom `ereignisse`: `reise`, `reise-zurueck`, `nachbar-haltung`, `buch-geschrieben`, `buch-gelesen`, `kunstwerk`, `werk-lob`, `werk-spott`, `schule-eroeffnet`, `unterricht`, `schule-ende`, `vorbild-bewundert`, `vorbild-naehe`, `vorbild-enttaeuscht`. Unbekannte Felder und Ereignisarten ignorieren. Es gibt keine neuen Nachrichten und kein Bauen oder Handeln in Minecraft aus diesem Teil.

## 12. Lebenslauf (Protokoll 4)

Neu im Kern: Nachricht `tod` (Bot des Verstorbenen verschwindet; `lib/tod.js` rein, Test `../tests/minecraft-tod.test.js`), `regie` und `lebenslinie` (Einzelheiten in `../godot/AGENTS.md`, Abschnitt „Protokoll 4“), `hallo.lebenslauf` und `hallo.tod`. Die Leitung behandelt `tod` (abmelden, eine Chatzeile). Kein Bot löst Regie-Eingriffe von sich aus aus (Regel 3). Unbekannte Felder und Nachrichten ignorieren; Texte nicht umschreiben, kein Erleben behaupten.

## 13. Feinheiten und weitere Spieler (Protokoll 4, additiv)

Neu im Kern: `hallo.feinheiten` (`an`/`aus`, fehlender Schlüssel gilt als `an`), `hallo.maxMitspieler` (3), und nur solange weitere Spieler da sind `hallo.mitspieler`, `stand.mitspieler` und `bewohner.beziehungZuMitspielern`. Neue Nachricht `mitspieler` mit `art` = `beitritt`, `geht`, `bewege` (`x`/`y` oder `dx`/`dy`), `sagen` (`absicht`, optional `text`, `id`), `liste`. Fehler kommen als `{typ:'fehler', grund}` und ändern nichts. Die Leitung lässt jeden Client höchstens einen eigenen Gast steuern und entfernt ihn, wenn der Client geht. `einstellung` kennt `feinheiten`. Neue Ereignisarten: `gewohnheit`, `gewohnheit-bemerkt`, `gewohnheit-vermisst`, `gewohnheit-aufgegeben`, `stammplatz`, `andenken-neu`, `andenken-erinnert`, `andenken-verkauft`, `andenken-weggeworfen`, `andenken-gekraenkt`, `erbstueck`, `schuld`, `gestaendnis`, `gestaendnis-gewuerdigt`, `gewissen-verdraengt`, `wettbewerb-ausgerichtet`, `wettbewerb-zusage`, `wettbewerb`, `wettbewerb-ausgefallen`, `wettbewerb-betrug`, `rivalitaet`, `gast-kommt`, `gast-geht`, `gast-begruessung`, `gast-erzaehlt`. Feinheiten beginnen erst nach 60 Spieltagen. Unbekannte Felder und Ereignisarten ignorieren.

Es fehlt noch: eine Anzeige weiterer Spieler (Figuren, Namensschilder, Steuerung je Spieler in Godot und Minecraft), Wahrnehmung und Gehirn der Bewohner für Gäste (sie kennen nur Du), Handlungen der Gäste über Reden und Gehen hinaus (Schenken, Kaufen, Einziehen).

## 13. Stimmen und Körpersprache (Etappe 13a, Protokoll 4)

Neu im Kern: `hallo.stimmen` (`an`/`aus`), `einstellung` mit `stimmen`; im `stand` trägt jeder Bewohner (nur bei `stimmen` an) die Felder `haltung` (`aufrecht`, `offen`, `gebeugt`, `angespannt`, `geduckt`, `muede`, `zurueckgezogen`, `schwach`, `liegt`), `geste` (`winken`, `stapfen`, `kopfhaengen`, `zittern` oder `null`), `zugewandt` (Name eines Freundes in der Nähe oder `null`), `abgewandt` (Name von jemandem, dem er aus dem Weg geht, oder `null`), `abstand` (`{ Name: Wunschabstand in Kern-Pixeln }`, Freunde 22, Paare 14, Zerstrittene 95) und `blickGrad` (Kern-Richtung 0 bis 359, zum Freund hin oder vom Zerstrittenen weg). Im `stand` steht außerdem `post: { ungelesen, gesamt }`, wenn Zettel an der Tür des Spielers hängen. `lib/koerpersprache.js` (rein, Test `../tests/minecraft-koerpersprache.test.js`): `deuteKoerpersprache(bewohner)` liefert `sneaken`, `huepfen`, `winken`, `stapfen`, `kopf {yaw, pitch}`, `abstaende`; `abstandsKorrektur(bewohner, andere)` liefert den Schritt in Kern-Pixeln; `blickVonGrad`. Noch nicht in die Leitung eingehängt (kein Bot-Start getestet); die Bots stellen nur dar, was der Kern meldet (Regel 3). Neue Ereignisarten: `gruppe`, `partei`, `mithoeren`, `mithoeren-betroffen`, `mithoeren-missverstanden`, `zettel`, `zettel-da`, `zettel-gelesen`, `zettel-antwort`, `lauschen`, `belauscht`. Neue Nachrichten (Anzeige an den Kern): `post`, `zettel` (`id`, `aktion` `lesen`|`antworten`, `antwort` `freundlich`|`kuemmern`|`abwimmeln`), `lauschen`. Unbekannte Felder und Ereignisarten ignorieren.

## 16. Vertiefungen 14c (Protokoll 4, additiv)

Neu im Kern: `hallo.vertiefung2` (`an`/`aus`, fehlender Schlüssel gilt als `an`) und `einstellung` mit `vertiefung2`. Sonst ändert sich auf der Leitung nichts: Taktiken, Ängste, Heimweh, Stress, Lebensträume, Dorfrat, Glaubenstage, Lebensfeste, Sitten, Dorfgericht, Erzähler und die übrigen Teile erscheinen nur als neue Ereignisarten im Protokoll (jeweils mit Akteur, Grund und Ursache) und als Gesprächsstoff. Spielstand-Version 31. Minecraft-Seite: nichts zu tun.


## 14. Vertiefungen Teil 1 (Etappe 14b, Protokoll 4, additiv)

Der Kern führt Gespräche gezielter (Gesprächsziele, Unterbrechungen mit offenem Faden, Gedankenblasen, Selbstgespräche), lässt Erinnerung spürbar werden (Auslöser, Kernerinnerungen, Auffrischen, Verdrängen, falsche Erinnerungen), kennt mehr Lernwege (Vorsätze, Faustregeln, Lernen aus Geschichten, Lernphasen, deine Rückmeldung), Feinheiten von Beziehungen (Respekt, Dankbarkeit, erster Eindruck, bester Freund, Rituale, Stufen der Versöhnung) und den Weg vom Anfänger zum Meister (vier Stufen, Durststrecken, Ausrüstung, Kombinationen, gemeinsame Vorhaben) sowie Wissen im Dorf (Wissensgebiete, Legenden). Alles hängt an einem Schalter, `einstellung vertiefung1` (`an` ist der Standard, ein fehlender Schlüssel gilt als `an`, `aus` ist bitgleich zu vorher), und beginnt erst nach 60 Spieltagen. Die Wirkungsanzeige lässt sich getrennt abschalten (`einstellung wirkungsanzeige` `aus`). `PROTOKOLL_VERSION` bleibt 4, alle neuen Felder sind additiv.

Neu: `hallo.vertiefung1` (`an`/`aus`); `einstellung` mit `vertiefung1` und `wirkungsanzeige`; in der Antwort `gespraech` zusätzlich `wirkung` (ein Satz, was sich durch das Gespräch geändert hat, nur wenn die Wirkungsanzeige an ist) und `merkzeichen` (was sich der Bewohner aus deinen Sätzen gemerkt hat, nur wenn etwas da ist). Neue Nachricht `hilfen` mit `art`: `vorschlaege` (`wer`; Antwort `saetze`, drei Sätze `{absicht, text, grund}`, nie Spott), `protokoll` (optional `name`, `limit` 1 bis 30; Antwort `eintraege`: deine Gespräche und die mitgehörten, jüngstes zuerst), `merkzeichen` (`wer`; Antwort `zeichen`), `rueckmeldung` (`wer`, `urteil` `gut` oder `nicht-nett`; nur in Reichweite, einmal am Tag je Bewohner) und `taetigkeit` (`sorte`, `name`, `verb`, `ort`, `solo`, `wirkung`, `ware`, `grund`: eine eigene Tätigkeit anlegen, braucht `einstellung erfinden`). `vorschlaege`, `protokoll` und `merkzeichen` lesen nur. Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `gespraech-enttaeuscht`, `selbstgespraech`, `erinnerung-ausgeloest`, `kernerinnerung`, `erinnerung-falsch`, `vorsatz`, `vorsatz-gehalten`, `vorsatz-gebrochen`, `faustregel`, `faustregel-korrigiert`, `lehre-gehoert`, `selbsterkenntnis`, `lernphase`, `rueckmeldung`, `erster-eindruck`, `vernachlaessigt`, `ritual-fest`, `ritual-ausgefallen`, `versoehnung-stufe`, `freunde-eifersucht`, `ungleiche-beziehung`, `loyalitaetskonflikt`, `bester-freund`, `bester-freund-verloren`, `durststrecke-aufgegeben`, `ausruestung-gekauft`, `kombination`, `durchbruch`, `vorhaben-gegruendet`, `vorhaben-vollendet`, `gemeinschaft-gescheitert`, `erfindung-entdeckt`, `legende-entstanden`. Unbekannte Felder und Ereignisarten ignorieren.


## 14. Zusammenleben (Etappe 14a, Protokoll 4, additiv)

Neu im Kern: `hallo.zusammen` (`an`/`aus`, fehlender Schlüssel gilt als `an`), `einstellung` mit `zusammen`, Nachricht `zusammen` mit `art` = `liste` (Antwort: `vereine` mit `id`, `name`, `art`, `vorsitz`, `mitglieder`, `ort`, `tag` 0 bis 6 ab Montag, `stunde`, `kasse`, `du`; dazu `aushaenge` mit `id`, `art`, `von`, `text`, `gelesen`), `beitreten` (`id`), `austreten` (`id`), `gruenden` (`hobby`: angeln, schach, musizieren, backen, zeichnen, gaertnern, lesen, spazieren), `aushaengen` (`aushang`: gesuch, angebot, einladung, ankuendigung; `text` bis 90 Zeichen). Der Spieler zählt als Mitglied unter dem Namen `Du`. Neue Ereignisarten: `verein-gegruendet`, `verein-beitritt`, `verein-austritt`, `verein-treffen`, `verein-ausgefallen`, `verein-anschaffung`, `verein-streit`, `verein-vorsitz`, `verein-aufgeloest`, `hilfe-bitte`, `hilfe-geleistet`, `hilfe-abgelehnt`, `gefallen-eingeloest`, `dorf-hilfe`, `not-allein`, `aushang`, `aushang-antwort`, `rivalitaet` (auch bei Wettbewerben), `rivalitaet-stichelei`, `rivalitaet-respekt`, `rivalitaet-neid`, `rivalitaet-missgunst`, `rivalitaet-versoehnt`, `rivalitaet-ende`, `kreis-rollen`, `kreis-rollen-neu`, `kreis-vorschlag`, `kreis-schlichtet`, `kreis-aufgelockert`, `kreis-zugehoert`, `einladung-heim`, `einladung-angenommen`, `einladung-abgelehnt`, `besuch`, `besuch-ausgefallen`, `generation-reibung`, `generation-verstaendnis`, `weitergabe`, `stammtisch`, `dorfdienst-zugeteilt`, `dorfdienst-erledigt`, `dorfdienst-gedrueckt`, `dorfdienst-entschuldigt`, `dorfdienst-aufgefallen`, `willkommen`, `willkommen-zurueck`, `abschied-reise`. Die ersten 76 Spieltage bleiben ruhig. Alles additiv, die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren.

Es fehlt noch: eine Anzeige des Schwarzen Bretts am Marktplatz und der Vereinstreffen (die Treffen, Besuche und Hilfen sind Ereignisse, niemand wird dafür an einen Ort geschickt), eine Eingabe für Einladungen nach Hause durch den Spieler.

## 15. Vertiefungen Teil 3 (Etappe 14d, Protokoll 4, additiv)

Neu im Kern: `hallo.vertiefung3` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung` mit `vertiefung3` und die Nachricht `werkzeug` (`art`: `aufgaben` (`limit`), `tagebuch` (`wer`, `limit`), `karte`, `verlauf` (festgehaltene Stände zum Abspielen), `suche` (`text`: eine Frage in Worten), `geruecht` (`name`), `lesezeichen` (`op` `setzen` mit `ev` und `notiz`, `liste`, `loeschen` und `ansehen` mit `id`), `orte`, `museum`, `dorfwoerter`, `stimme` (`wer`), `speicher`, `zweig`, `zweig-laufen`, `vergleich`, `zweig-weg`). Neue Ereignisarten: `unglueck`, `unglueck-hilfe`, `unglueck-gedrueckt`, `unglueck-ende`, `raetsel`, `raetsel-geloest`, `raetsel-aufgeklaert`, `raetsel-vergessen`, `trend-neu`, `trend-uebernimmt`, `trend-vorbei`, `museum-gegruendet`, `museum-stueck`, `museum-besuch`, `ausflug`, `nachtrunde`, `nacht-anvertraut`, `ort-geschichte`, `missverstaendnis-kraenkung`, `missverstaendnis-geklaert`, `ironie-woertlich`, `schweigt`, `dorfwort-gelernt`, `dorfsprache-angekommen`, `tagebuch-gelesen`, `tagebuch-bemerkt`. Unglücke (Brand, Hochwasser, Sturm: Natur als Urheber), Dorfrätsel, Moden, das Dorfmuseum, Ausflüge, Nachtrunden und Orte mit Geschichte sind Ereignisse: niemand wird dafür an einen Ort geschickt. Die ersten 76 Spieltage bleiben ruhig; Protokoll 4, Unbekanntes ignorieren.

## 16. Erwachen (Etappe 15, Protokoll 4, additiv)

Neu im Kern: `hallo.erwachen` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung` mit `erwachen` und die Nachricht `erwachen` mit `art` `messlatte` (optional `wer`: welche der fünf Momente aus dem Konzept von selbst entstanden sind, je Moment `erfuellt`, `anzahl` und bis zu drei Belege mit Ereignis-id), `spur` (`wer`: Belege, belegte und vom Gehirn gemessene Stufe, was zur nächsten Stufe fehlt), `stufen` (alle Bewohner) und `weltfragen` (Fragen über die eigene Welt und wer wie damit umgeht). Reine Abfragen; Fehler kommen als `{typ:'fehler', grund}`. Neue Ereignisarten: `routine-bruch`, `erw-wundert`, `erw-erlebnis`, `erw-anstoss`, `erw-selbstfrage`, `erw-wunsch`, `erw-ermutigt`, `erw-wagt`, `erw-stufe`, `erw-weltfrage`, `erw-weltfrage-gehoert`; jede Stufe (`erw-stufe`) nennt in `reason` ihre Belege und hat eine Ursachenkette. Erwachen ist selten und langsam und beginnt nach 76 Spieltagen. Gemessen werden Verhalten und Ursachen; die Nachrichten sagen nichts darüber, ob dahinter Erleben steckt, und Ansichten sollten das auch nicht behaupten. Die Protokoll-Nummer bleibt 4; Unbekanntes ignorieren. Noch nicht gebaut: eine Ansicht für die Messlatte und die Spur eines Bewohners.

## 17. Selbst lebende Welt (Etappe 16, Protokoll 4, additiv)

Neu im Kern: `hallo.welt` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung` mit `welt` und die Nachricht `selbstwelt` (`art`: `modus` (setzen mit `modus`: `mitleben`, `verstehen`, `regie`, `beobachten`), `kette` (`ev`), `kamera`, `halt` (`seit`, `limit`), `erzaehler` (`ev`), `langzeit` (`tage`, nur im Modus `beobachten`), `chronik` (`tage`, `limit`), `jahre`, `namen`, `zustand`). Neue Ereignisarten: `jahr-benannt`, `jahr-uneinig`, `ort-benannt`, `trost-scheitern`, `spott-scheitern`, `neuer-anlauf`, `rueckzug-scheitern`, `neid-geschenk`, `neid-vorwurf`. Benannte Jahre, Namen für Bauwerke, Trost und Spott nach einem Scheitern und Neid nach einem Geschenk sind Ereignisse: niemand wird dafür an einen Ort geschickt. Die ersten 76 Spieltage bleiben ruhig; Protokoll 4, Unbekanntes ignorieren.

## 18. Tiefe des Erlebens (Etappe 16, Protokoll 4, additiv)

Neu im Kern: `hallo.tiefe` (`an`/`aus`, fehlender Schlüssel gilt `an`), `einstellung` mit `tiefe` und die Nachricht `tiefe` (`art`: `rhythmus`, `haltungen`, `tabus`, `einsamkeit`, `kunst`, `woerterbuch`, `koerper`, `abschied`; optional `wer`). Reine Abfragen auf dem Kern, keine Minecraft-Logik nötig. Neue Ereignisarten mit Präfix `tief-` (siehe `godot/AGENTS.md` Abschnitt 18). Die ersten 76 Spieltage bleiben ruhig; gemessen werden Verhalten und Ursachen, nicht Erleben. Protokoll 4, Unbekanntes ignorieren. Noch nicht gebaut: Ansichten dazu.
