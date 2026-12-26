# Konzept: Bewohner handeln in Minecraft (bauen, abbauen, ernten, craften, sich wehren)

Stand: 25.11.2026, main nach PR #37 (Spielstand Version 28, Brücken-Protokoll 4). Dieses Dokument ist der Bauplan für einen umsetzenden Chat. Es soll ohne Rückfragen umsetzbar sein. Lies vorher: `minecraft/AGENTS.md` (Regeln, Dateien), `docs/MINECRAFT.md` (Bedienung), `src/bruecke/protokoll.js` (Protokoll, Quelle der Wahrheit), `src/core/entdecken/koennen.js` (Lernen durch Vormachen), `src/core/bau-werk-plan.js` und `src/core/natur-ernte.js` (Bauen und Ernten im Kern).

## 1. Ziel in einem Satz

Was ein Bewohner im Kern tun **will** (Holz hacken, ernten, an der Baustelle mitarbeiten, etwas herstellen, ein gelerntes Bauwerk errichten, sich gegen ein Monster wehren), tut sein Bot in Minecraft **wirklich**, und was dabei herauskommt (Erfolg, Beute, Fehlschlag, Grund), geht zurück in den Kern, der daraus lernt.

Heute: Bots laufen, reden, nehmen wahr, ducken sich und üben vorgemachte Handgriffe (`haende.js`). Bauwerke (`bauwerk.js`) und Körpersprache (`koerpersprache.js`) gibt es als reine Funktionen, aber sie werden nicht ausgeführt.

## 2. Grundsätze (bindend)

1. **Alles passiert, weil ein Bewohner es wollte.** Jede Handlung in Minecraft beginnt mit einem Ereignis im Kern (`emit` mit `actor`, `reason`, `cause`). Der Bot erfindet nichts (Regel 3 in `minecraft/AGENTS.md` bleibt, wird nur um „außer der Kern erteilt einen Auftrag“ erweitert).
2. **Der Kern bleibt die einzige Wahrheit und läuft ohne Minecraft.** Ohne Ansicht rechnet der Kern den Ausgang selbst (Hash, kein `Math.random`), genau wie heute beim Üben (`koennen.js`). Mit Ansicht wartet er auf deren Ergebnis.
3. **Offenes Lernen statt fester Listen.** Der Kern kennt keine Minecraft-Rezepte, Blocknamen oder Werkzeugregeln als Liste. Er kennt nur offene Einträge, die aus der Welt kommen (Wahrnehmung, Ausprobieren, Vormachen, Weitergeben). Minecraft ist hier die „Physik“: Ob ein Rezept funktioniert, entscheidet die Welt, nicht der Kern.
4. **Schalter, bitgleich aus.** Alles hängt an `settings.handeln` (`'an'`/`'aus'`, fehlender Eintrag gilt als `'an'` wie bei den anderen Schaltern). Mit `'aus'` ist jeder Lauf bitgleich zu vorher (Fingerabdruck-Test). Zusätzlich gibt es die Ansicht-Einstellung `handeln: 'ansicht'` (wie heute `haende: 'ansicht'`), die sagt: Eine Ansicht führt Aufträge wirklich aus.
5. **Nichts kaputt machen, was dem Spieler gehört.** Bots bauen nie Blöcke ab, die ein Spieler gesetzt hat, und nie innerhalb fremder Bauwerke (Abschnitt 7).
6. **Neue Dateien statt Eingriffe.** Ein anderer Thread baut parallel Etappen 14 bis 16 im Kern. Dieses Paket legt eigene Dateien an (Abschnitt 4) und berührt bestehende Dateien nur an wenigen, kurz genannten Einhängepunkten. Spielstand-Version erst beim Zusammenführen vergeben (eine Nummer über dem dann höchsten Stand).
7. **Keine geschlechtlichen Pronomen** für Bewohner in Texten, kein echtes Erleben behaupten, Ereignistexte kurz und auf Deutsch.

## 3. Architektur

```
Kern (src/core)                                Brücke (src/bruecke)                 Ansicht (minecraft/)
──────────────────────────────────────         ─────────────────────────            ────────────────────────────────
Wunsch/Handlung (natur-ernte, bau-werk-plan,   stand.bewohner[].auftrag  ───────▶   auftraege.js: Warteschlange je Bot
koennen, erfinden, …)                                                                 ↓
  → handeln/auftrag.js: erteile(n, auftrag)                                          taten/*.js: abbauen, ernten, setzen,
  → wartet (mit Ansicht) oder rechnet Ausgang                                        craften, kaempfen (Mineflayer + Plugins)
    per Hash (ohne Ansicht)                                                           ↓
  ← handeln/ergebnis.js: verbucht, lernt,       ◀─────  getan {id, ausgang, …}       Ergebnis + Gründe
    emit(...)                                   ◀─────  habe {wer, liste}            Inventar je Bot (bei Änderung)
                                                ◀─────  rezept {wer, aus, ergibt}    was die Welt beim Ausprobieren sagt
                                                ◀─────  wo {wer, x, y, steckt}       echte Position (alle 5 s)
```

### 3.1 Der Auftrag (Kern → Ansicht)

Kein eigener Nachrichtentyp, sondern ein Feld im `stand` (wie `ueben`): so geht nach einem Neuverbinden nichts verloren.

```json
"auftrag": {
  "id": "a17",               // eindeutig im Dorf, fortlaufend (state.handeln.n)
  "art": "abbauen",          // abbauen | ernten | saeen | setzen | bauen | craften | ausprobieren | nehmen | ablegen | essen | wehren
  "ziel": "holz",            // offenes Wort aus dem Wortschatz des Bewohners ODER ein Weltname (z. B. "oak_log"), siehe 5.2
  "menge": 4,                // optional
  "ort": { "x": 410, "y": 190 },   // Kern-Koordinaten, optional (sonst: nächster passender Ort)
  "plan": [ { "dx": 0, "dy": 0, "dz": 0, "block": "oak_planks" } ],  // nur bei setzen/bauen, höchstens 64 Einträge je Auftrag
  "bis": 12345,              // Spielminute, nach der der Kern aufgibt
  "grund": "braucht Holz für die neue Bank"   // nur zur Anzeige (Flüstern bei !info), nicht umschreiben
}
```

Regeln: höchstens **ein** offener Auftrag je Bewohner; höchstens 4 gleichzeitig im Dorf (Server-Last); ein Auftrag dauert höchstens 3 echte Minuten in der Ansicht.

### 3.2 Das Ergebnis (Ansicht → Kern)

```json
{ "typ": "getan", "id": "a17", "wer": 3, "ausgang": "erfolg",        // erfolg | teil | fehlschlag | unmoeglich | abgebrochen
  "menge": 3, "beute": [ { "name": "oak_log", "anzahl": 3 } ], "verbraucht": [ { "name": "oak_planks", "anzahl": 0 } ],
  "gruende": ["werkzeug_fehlt"], "dauer": 41000 }
```

`gruende` ist eine offene Liste kurzer Schlüssel (z. B. `kein_ziel`, `weg_versperrt`, `werkzeug_fehlt`, `material_fehlt`, `geschuetzt`, `rezept_falsch`, `zu_weit`, `schaden`, `zeit`). Der Kern lernt aus ihnen, kennt sie aber nicht vorab (unbekannte Schlüssel werden als neues Wort im Bereich `welt` des Entdeckens behandelt).

Weitere neue Nachrichten (alle Ansicht → Kern, alle ohne Antwort, unbekannte Felder ignorieren):

- `habe`: `{ "typ":"habe", "wer":3, "liste":[{"name":"oak_log","anzahl":3}] }` bei jeder Inventaränderung, höchstens alle 2 s je Bot, höchstens 36 Einträge.
- `rezept`: `{ "typ":"rezept", "wer":3, "aus":[{"name":"oak_log","anzahl":1}], "ergibt":{"name":"oak_planks","anzahl":4}, "ort":"hand"|"werkbank"|"ofen", "geklappt":true }` nach jedem Herstellen oder Ausprobieren.
- `wo`: `{ "typ":"wo", "wer":3, "x":410, "y":190, "steckt":false }` alle 5 s, wenn der Bot mehr als 3 Blöcke von seiner Kern-Position entfernt ist. Behebt die bekannte Grenze „Kern weiß nicht, wo der Bot steht“: Steckt ein Bot über 20 s fest, verwirft der Kern einen laufenden Auftrag mit Grund `weg_versperrt`.

`hallo` bekommt `handeln: 'an'|'aus'`; `einstellung` nimmt `handeln` (`an`/`aus`/`ansicht`). `PROTOKOLL_VERSION` wird 5 (die Felder sind additiv; ältere Ansichten ignorieren `auftrag`).

### 3.3 Ohne Ansicht (reiner Kern, Tests, 24/7-Server ohne Minecraft)

`handeln/aus-sich.js` rechnet den Ausgang, sobald `bis` halb verstrichen ist: Erfolgschance aus Können (`n.entd.kann`), Werkzeug in der Habe und einem Hash `h32('handeln', n.name, auftrag.id)`. Beute nach einfachen, **dem Kern eigenen** Annahmen (Holz hacken liefert `holz`, Ernte liefert `essen`), damit die Wirtschaft (`n.vorrat.h`, `n.vorrat.e`) auch ohne Minecraft läuft. Die Zufallsfolge des restlichen Kerns darf sich dadurch nicht ändern (eigener Hash, kein Ziehen aus dem gemeinsamen Zufall).

## 4. Dateien

**Kern (neu):**

| Datei | Aufgabe |
| --- | --- |
| `src/core/handeln/basis.js` | `handelnAn(state)`, `ansichtHandelt(state)`, Konstanten (`MAX_OFFEN`, `MAX_PLAN`), Zustand `state.handeln = { n, offen: {[id]: Auftrag}, rez: {}, statistik }` |
| `src/core/handeln/auftrag.js` | `erteile(state, n, auftrag, cause)` (emit `auftrag`), `offenerAuftrag(n)`, `aufgeben(state, id, grund)`, Ablauf über `bis` |
| `src/core/handeln/ergebnis.js` | `verbuche(state, getan)`: Beute in Habe/Vorrat, Können anpassen, Episode, Gefühl (`stir`), Ereignis `getan`/`misslungen` mit `cause` = Auftragsereignis |
| `src/core/handeln/aus-sich.js` | Ausgang ohne Ansicht (3.3) |
| `src/core/handeln/habe.js` | `n.habe = { [weltName]: anzahl }` (Spiegel des Bot-Inventars), Zuordnung Weltname → eigenes Wort über `entdecken/wort.js` und Eigenschaften aus `welt`-Meldungen |
| `src/core/handeln/rezepte.js` | Offenes Rezeptwissen: `state.handeln.rez[schluessel] = { aus, ergibt, ort, wer: [Namen], geklappt, fehl }`, je Bewohner `n.rez = {schluessel: sicherheit 0..1}`; Weitergeben im Gespräch und in Büchern (Anschluss an `teilen.js`, `buch.js` nur über deren öffentliche Funktionen) |
| `src/core/handeln/wollen.js` | Übersetzt bestehende Wünsche in Aufträge (Abschnitt 5) |
| `src/bruecke/handeln-nachrichten.js` | `getan`, `habe`, `rezept`, `wo` annehmen und prüfen; `auftragKurz(n)` für den `stand` |
| `tests/handeln-*.test.js` | siehe Abschnitt 8 |

**Kern (Einhängepunkte, je wenige Zeilen):** `sim.js` bzw. `step.js` (einmal je Takt `handelnTakt(state)`), `jahr.js` oder `natur-ernte.js` (Holzhacken/Ernte rufen `erteile` statt direkt zu verbuchen, nur wenn `ansichtHandelt`), `bau-werk-plan.js` (`bauTag`: Arbeitseinsatz als Auftrag `bauen` mit einem Plan-Abschnitt), `save.js` (Version, Felder `handeln`, `habe`, `rez`), `protokoll.js` (Nachrichten durchreichen, `auftrag` in den `stand`). Vor jedem Eingriff `git log -p` der Datei prüfen und den Etappen-14-bis-16-Zweig nicht anfassen.

**Ansicht (neu, `minecraft/lib/`):**

| Datei | Aufgabe |
| --- | --- |
| `auftraege.js` | **Rein**: Warteschlange je Figur, Abgleich `stand.auftrag` ↔ laufend (neu, gleich, weg = abbrechen), Zeitlimit, `getan` bauen. Setzt `f.beschaeftigt` wie beim Üben. |
| `schutz.js` | **Rein**: darf dieser Block abgebaut werden? Merkt Spieler-Blöcke (aus `onBlock`), Ortsrechtecke aus der Karte, `einstellungen.schutz`. |
| `taten/abbauen.js` | Block finden (`bot.findBlocks` nach Weltname oder Eigenschaft), Werkzeug wählen (`mineflayer-tool`), hinlaufen, `collectblock` |
| `taten/ernten.js` | reife Feldfrucht finden (Block-Zustand `age`), abbauen, neu säen, wenn Samen da |
| `taten/setzen.js` | Plan-Einträge von unten nach oben setzen (`bot.placeBlock`, Referenzblock suchen), fehlendes Material melden |
| `taten/craften.js` | `bot.recipesFor` / `bot.craft`, Werkbank in der Nähe suchen oder (wenn Auftrag `setzen` mit Werkbank vorher kam) nutzen; `ausprobieren`: prüft eine vom Kern vorgeschlagene Kombination gegen `minecraft-data` und meldet `rezept` mit `geklappt` |
| `taten/kaempfen.js` | nur `wehren`: `mineflayer-pvp` gegen ein Monster in Reichweite, abbrechen bei wenig Leben, nie gegen Spieler oder zahme Tiere |
| `taten/habe.js` | Inventar in `habe`-Liste wandeln, Ablegen/Nehmen aus einer Truhe (für den Vorratsschuppen) |

Adapter `mineflayer-bot.js` bekommt die Methoden `inventar()`, `fuehreAuftrag(auftrag, optionen)` → Promise `{ausgang, menge, beute, verbraucht, gruende}`, `abbrechen()`. Wichtig: `canDig` bleibt beim normalen Laufen `false`. Nur innerhalb von `fuehreAuftrag` wird ein eigenes `Movements` mit `canDig = true` (nur für `abbauen`/`ernten`) und `scafoldingBlocks` (so geschrieben im Pathfinder) aus der Habe (nur für `bauen`) gesetzt und danach zurückgestellt.

## 5. Woher die Aufträge kommen (wollen.js)

Keine neue Entscheidungslogik, sondern bestehende Wünsche werden handfest:

| Wunsch im Kern | Auftrag | Minecraft |
| --- | --- | --- |
| Holzhacken (`natur-ernte.js`, Vorsorge, Bau braucht `holz`) | `abbauen` Ziel = Wort des Bewohners für „Baum“ | Stamm in der Nähe fällen, Blätter stehen lassen, Setzling pflanzen, wenn einer fällt (Pflanzen ist dann Auftrag `saeen`, vom Kern aus Gewohnheit/Gewissen) |
| Ernte (`ernte`, Beruf Garten, Hobby gärtnern) | `ernten` | reifen Weizen/Karotten im Park-Feld ernten, neu säen |
| Arbeitseinsatz Baustelle (`bau-einsatz`) | `bauen` mit dem nächsten Abschnitt aus `bauwerkBloecke(key, fortschritt)` | Blöcke am Bauplatz setzen; Fortschritt im Kern aus gesetzten Blöcken |
| Herstellen (Bewohner braucht einen Gegenstand, den er nicht hat, kennt aber ein Rezept) | `craften` | Rezept ausführen, Ergebnis in Habe |
| Neugier auf Dinge in der Habe (Bereich `welt` im Entdecken, Muße) | `ausprobieren` mit zwei bis vier Dingen aus der Habe | Welt prüft die Kombination; `rezept` zurück, auch wenn es nicht geklappt hat |
| Gelernter Bau-Ablauf (`koennen.js`, Ablauf mit `setzen`-Schritten) an selbst gewähltem Ort | `bauen` mit den Schritten als Plan | wie Baustelle |
| Essen (Handlung `eat`, Habe enthält Essbares) | `essen` | `bot.consume()` |
| Angst vor Monster in der `sicht` + Gefahr nah | `wehren` (nur mit Schalter `kampf`) | 5.3 |

### 5.1 Material und Mittel

Holz aus `n.vorrat.h` und Geld bleiben die Kern-Rechnung. Mit Ansicht gilt: Die Habe ist der Spiegel des Bot-Inventars, und der Kern verbucht `vorrat.h` nur über `getan.beute`. Fehlt Material für `bauen`, kommt `material_fehlt` zurück; der Kern kann daraufhin einen `abbauen`-Auftrag erteilen oder einen Nachbarn um Holz bitten (bestehende Bitten-Logik `vorrat-bitte`). Der Vorratsschuppen (Bauwerk `schuppen`) bekommt in Minecraft eine Truhe; `nehmen`/`ablegen` laufen dorthin.

### 5.2 Offene Wörter statt Blocklisten

Der Kern schreibt `ziel` als Wort des Bewohners, wenn er eins hat (z. B. „Bratholz“ für Stämme, selbst geprägt in `entdecken/wort.js`). Die Ansicht löst das Wort über eine **gelernte** Zuordnung auf: Jede `welt`-Meldung enthält schon den Weltnamen und die Eigenschaften; der Kern schickt im `auftrag` zusätzlich `kennt: ["oak_log", "birch_log"]` (Weltnamen, die dieser Bewohner unter dem Wort gesehen hat). Kennt der Bewohner nichts Passendes, sucht die Ansicht nach Eigenschaften (`brennbar > 0.6 und hart > 0.3`) und meldet zurück, was sie gefunden hat: so lernt der Bewohner neue Sorten dazu.

### 5.3 Kämpfen (zurückhaltend)

Eigener Schalter `settings.kampf`, Standard **`'aus'`**. Nur Notwehr und Schutz anderer: Auftrag `wehren` entsteht nur, wenn ein Monster in der `sicht` ist, der Bewohner Angst oder Schutzwunsch hat (Beziehung zum Bedrohten) und genug Leben. Kein Jagen, kein Angriff auf Spieler, Bewohner oder zahme Tiere. Flucht ist der Normalfall (Kern-Handlung `avoid`). Ergebnis (`schaden`, `vertrieben`) geht in Gefühl und Erinnerung (Mut, Angst).

## 6. Lernen: Rezepte und Bauen ohne feste Liste

Drei Wege, auf denen ein Bewohner ein Rezept lernt (alle mit Ereignis, Urheber und Grund):

1. **Ausprobieren** (eigene Neugier): `ausprobieren` mit Dingen aus der Habe. Der Kern wählt Kombinationen nach Ähnlichkeit zu Bekanntem (gleiche Eigenschaften, gleiche Wortfamilie) und merkt sich Fehlversuche, damit er nicht dieselbe Kombination wiederholt. Die Ansicht prüft in `minecraft-data`, ob es ein Rezept gibt, das genau mit diesen Zutaten (Form egal) klappt. Wenn ja, führt sie es wirklich aus. Erfolg geht als `rezept` mit `geklappt: true` zurück, Misserfolg mit `false`.
2. **Zuschauen** beim Spieler: Mineflayer sieht fremde Werkbank-Fenster nicht. Deshalb: Die Ansicht vergleicht, was der Spieler vorher und nachher in der Hand hält (vorhandene Funktion `spielerZeigt`), während der Spieler bis zu 6 Blöcke von einem Bewohner an einer Werkbank steht. Dazu ein Chat-Befehl `!mach <Name>` … `!fertig` (wie `!zeig`), in dem der Spieler einen Gegenstand herstellt und dem Bewohner danach gibt (Wegwerfen in seine Nähe, Bot hebt nur auf, wenn ein Auftrag `nehmen` läuft). Die Meldung ist ein `vormachen` mit dem Schritt `{tat: "craften", ziel: <Ergebnis>, aus: [...]}`; `koennen.js` kennt Taten nicht vorab und nimmt das unverändert.
3. **Weitergeben**: Wer ein Rezept sicher kann (Sicherheit ≥ 0.7), erzählt es im Gespräch oder schreibt es in ein Buch (Anschluss über die öffentlichen Funktionen von `teilen.js`, `buch.js`). Der Zuhörer hat es dann unsicher (0.3) und muss es selbst einmal schaffen.

**Bauen lernen:** Bauwerke der Baustelle kommen aus `bau-werk-katalog.js` plus `bauwerkBloecke`. Darüber hinaus baut ein Bewohner nur, was er gelernt hat (vorgemachte Abläufe mit `setzen`-Schritten, abgewandelt durch `koennen.js`/`erfinden.js`). Mit Eigensinn gibt es schon eigene Bauwerke der Bewohner (`src/core/bau-eigen.js`: Grundform und Größe, `bauwerkBloecke(key, fortschritt, info)`), die genauso als Auftrag `bauen` laufen wie die festen. Ort wählt der Kern (eigener Garten, Platz, Nähe zum Haus), die Ansicht verschiebt nur, wenn der Platz belegt ist, und meldet den echten Ort zurück.

## 7. Schutz und Sicherheit

- `schutz.js` sperrt: Blöcke, die ein Spieler gesetzt hat (aus `onBlock`, im Speicher der Ansicht und zusätzlich in `minecraft/daten/spieler-bloecke.json` gesichert), alles innerhalb der Ortsrechtecke und verankerten Orte außer dem Bauplatz des laufenden Auftrags, Truhen, Betten, Türen, Schilder, und jede Höhe unter dem Boden der flachen Welt minus 1 (kein Graben in die Tiefe).
- Abbauen nur in `einstellungen.abbauZonen` (Rechtecke in MC-Koordinaten) **oder** bei natürlich gewachsenen Blöcken (Stämme, Feldfrüchte, Gras, Erde an der Oberfläche). Standard: nur natürliche Blöcke außerhalb der Orte.
- Kein Bot setzt Lava, Feuer, TNT oder öffnet fremde Truhen (Liste `VERBOTEN` in `schutz.js`; das ist Sicherheit, keine Spiellogik).
- Ein Auftrag bricht sofort ab, wenn der Bot unter 6 Leben fällt, ein Spieler `!halt` schreibt (neuer Befehl, stoppt alle Aufträge für 5 Minuten und meldet `abgebrochen` mit Grund `spieler_halt`) oder der Kern den Auftrag aus dem `stand` nimmt.
- Werkzeuge, Samen und Material bekommen Bots nur über Minecraft selbst (Abbauen, Ernte, Truhe, vom Spieler geschenkt) oder vom Spieler per `/give`. Die Ansicht gibt nichts aus dem Nichts.

## 8. Etappen mit Abnahme

Jede Etappe ist ein eigener Zweig und ein eigener Pull Request gegen `main`. **Nicht mergen** (Le mergt selbst). `npm test` muss grün sein; Testgrenzen bestehender Tests nicht ändern.

### H0 Vorhandenes einhängen (klein, zuerst)

- `koerpersprache.js` in `leitung.js` einhängen: Sneaken, Kopf drehen (`bot.look`), Abstand halten, Winken (Arm schwingen) aus `stand.bewohner[]`.
- Bewohner mit `unterwegs` ausblenden (Bot meldet sich ab, kommt zurück, wenn das Feld weg ist).
- Abnahme: Test mit Schein-Bots zeigt `look`/`setControlState('sneak')`-Aufrufe aus einem Beispiel-`stand`; Bot mit `unterwegs` wird abgemeldet und wieder angemeldet.

### H1 Auftragsgerüst (Kern + Brücke + Ansicht, noch ohne echte Taten)

- Kern: `handeln/basis.js`, `auftrag.js`, `ergebnis.js`, `aus-sich.js`, Schalter, Spielstand-Felder, Protokoll 5 (`auftrag` im `stand`, `getan`, `wo`, `hallo.handeln`, `einstellung handeln`).
- Ansicht: `auftraege.js` (rein), Adapter-Stub `fuehreAuftrag` liefert `unmoeglich` mit `gruende: ["noch_nicht"]`.
- Abnahme: (a) Fingerabdruck mit `handeln: 'aus'` bitgleich zu main über mindestens 6 Startzahlen; (b) ohne Ansicht entstehen über 60 Tage Aufträge mit Ergebnis, jedes `getan`-Ereignis hat `cause` auf sein `auftrag`-Ereignis; (c) mit `ansicht` und ohne Antwort läuft jeder Auftrag nach `bis` mit `zeit` ab, nichts bleibt hängen; (d) `auftraege.js`-Test: neu, gleich, entfernt, Zeitlimit, ein Auftrag je Bot.

### H2 Abbauen, Ernten, Habe

- `taten/abbauen.js`, `taten/ernten.js`, `taten/habe.js`, `schutz.js`, Nachricht `habe`, Anschluss an Holzhacken und Ernte in `natur-ernte.js`.
- Plugins: `mineflayer-collectblock`, `mineflayer-tool`.
- Abnahme: Schein-Bot-Tests für Schutz (Spieler-Block wird nie abgebaut, Ort-Rechteck gesperrt, `!halt` bricht ab); Kern-Test: Holz im Vorrat steigt nur über `getan.beute`, wenn `ansicht` an; Ernte-Auftrag sät neu, wenn Samen in der Habe. Handprobe (Abschnitt 9): ein Bot fällt in der flachen Welt einen Baum und meldet 3 bis 6 Stämme.

### H3 Bauen an der Baustelle

**Vorstufe schon da (Zweig `claude/el-bau-fix`):** Die Brücke schreibt für Bewohner, die an der Baustelle arbeiten, ein `auftrag` mit `art: 'bauen'` in den `stand` (Plan aus `bauwerkBloecke`, höchstens 64 Blöcke, höchstens 4 im Dorf; `src/bruecke/welt-nachrichten.js`), die Ansicht führt ihn aus (`minecraft/lib/taten/setzen.js`, `minecraft/lib/auftraege.js` mit dem Minimum aus H1). Beim Umsetzen von H1 und H3 darauf aufbauen, nicht noch einmal anlegen. **Offen:** `getan` an den Kern senden (heute nur im Fenster geloggt, TODO H1), Fortschritt im Kern aus gesetzten Blöcken, Erteilen des Auftrags im Kern über `handeln/auftrag.js` (heute entsteht er nur in der Brücke aus dem Stand, ohne Ereignis; `id` ist dort stabil aus Bauwerk, Fortschritt und Bewohner statt aus einem Zähler).

- `taten/setzen.js`, `bauTag` erteilt `bauen` mit dem nächsten Abschnitt (Plan aus `bauwerkBloecke(key, fortschritt)`, höchstens 64 Blöcke), Bauplatz aus Katalog-`x/y` über `kernZuMc`.
- Fortschritt im Kern zählt nur gesetzte Blöcke (aus `getan.menge`).
- Abnahme: Test: Plan wird unten zuerst gesetzt, fehlendes Material ergibt `material_fehlt` und danach einen `abbauen`- oder Bitten-Schritt im Kern; Bauwerk ist in Minecraft vollständig, wenn der Kern `bau-fertig` meldet (Handprobe mit der Bank, 3 Holz).

### H4 Craften und Rezepte entdecken

- `taten/craften.js`, `handeln/rezepte.js`, Nachricht `rezept`, Chat `!mach … !fertig`, Weitergeben im Gespräch.
- Abnahme: Kern kennt nach dem Start **kein** Rezept; Test mit Schein-Welt (`minecraft-data` für 1.21.4): ein neugieriger Bewohner mit Stämmen in der Habe findet durch Ausprobieren Bretter, später Werkbank und Stöcke; Fehlversuche werden nicht wiederholt; ein Rezept wandert durch Gespräch zu einem zweiten Bewohner und wird dort erst nach eigenem Erfolg sicher. Ereigniskette Neugier → ausprobieren → rezept-entdeckt → erzählt lesbar.

### H5 Eigene Bauwerke aus gelerntem Können

Hinweis: Eigene Bauwerke aus `src/core/bau-eigen.js` (nur mit Eigensinn; Grundform und Größe, `bauwerkBloecke(key, fortschritt, info)` mit `info = { art, groesse }`) laufen schon als Auftrag `bauen` (siehe Vorstufe bei H3). H5 ergänzt Bauwerke, die aus gelernten Abläufen kommen, und nutzt denselben Weg.

- Gelernte Abläufe mit `setzen`-Schritten werden als `bauen` an selbst gewähltem Ort ausgeführt; Abwandlungen aus `koennen.js`/`erfinden.js`; Bauwerk wird Ding mit `erbauer`.
- Abnahme: Spieler macht mit `!zeig Hütte` … `!fertig` eine kleine Form vor; nach Üben baut ein Bewohner sie an anderer Stelle nach (Handprobe); Test: Kein Bau ohne vorheriges Ereignis mit Urheber; Bauplatz nie in einem fremden Ortsrechteck.

### H6 Sich wehren (Schalter `kampf`, Standard aus)

- `taten/kaempfen.js` mit `mineflayer-pvp`; Kern-Teil in `wollen.js`.
- Abnahme: mit `kampf: 'aus'` keinerlei Angriff (Test); mit `an` nur gegen feindliche Monster in Sicht, Abbruch unter 6 Leben, nie gegen Spieler/Bewohner/Tiere (Schein-Bot-Test mit gemischten Wesen).

### H7 Echter Server-Lauf und Doku

- Skript `tools/mc-probe.js`: startet die Ansicht gegen einen laufenden Paper-Server, gibt einem Bot per Konsole Werkzeug, erteilt über eine Test-Einstellung je einen Auftrag jeder Art und schreibt ein Protokoll (`minecraft/probe.log`).
- `docs/MINECRAFT.md` und `minecraft/AGENTS.md`: neue Abschnitte, Regel 3 angepasst, Befehle `!mach`, `!halt`, neue Einstellungen.
- Abnahme: Probe-Protokoll mit allen Arten `erfolg` oder einem begründeten `unmoeglich` liegt im PR; Le bekommt eine kurze Anleitung zum Selbst-Ausprobieren.

Reihenfolge: H0 und H1 dürfen parallel laufen (verschiedene Dateien). H2 braucht H1. H3 und H4 dürfen nach H2 parallel laufen (H3 `setzen`, H4 `craften`; Konflikte nur in `protokoll.js` und `save.js`). H5 nach H3, H6 nach H2, H7 zuletzt.

## 9. Prüfungen

- **Reine Tests ohne Server** (`node --test`, in `npm test`): `auftraege.js`, `schutz.js`, Plan-Reihenfolge, Rezeptprüfung gegen `minecraft-data` (die Bibliothek ist reine Daten und kommt mit Mineflayer), Kern-Module mit festen Startzahlen. Schein-Bots wie in `tests/minecraft.test.js` (Methoden, die fehlen, werden übersprungen).
- **Bitgleichheit:** mit `handeln: 'aus'` derselbe Fingerabdruck wie main (Muster wie in den bestehenden Fingerabdruck-Tests; der Schalter des parallelen Pakets dort auf `'aus'` setzen).
- **Ursachenkette:** jeder `getan`, `misslungen`, `rezept-entdeckt` hat `actor`, `reason`, `cause`; Test läuft über die Ereignisliste.
- **Bilanz über viele Startzahlen** (`BREIT` aus `tests/helpers.js`), nie nur eine: Holz-/Essen-Vorrat mit `handeln` an weicht im Mittel höchstens moderat von main ab (Grenze erst messen, dann Le per Entscheidungskarte fragen, Testgrenzen nie selbst festlegen oder lockern).
- **Handprobe** (Paper 1.21.4, flache Welt, `online-mode=false`, Bots als OP nur für `/give` in der Probe): Abnahmepunkte der Etappen.
- Voller Testlauf dauert 25 bis 35 Minuten: nur fehlgeschlagene Tests während der Arbeit wiederholen.

## 10. Mineflayer-Plugins

| Paket | Wofür | Hinweis |
| --- | --- | --- |
| `mineflayer` ^4.39 (vorhanden) | Grundlage, `bot.dig`, `bot.placeBlock`, `bot.craft`, `bot.recipesFor`, `bot.consume`, Truhen | |
| `mineflayer-pathfinder` ^2.4.5 (vorhanden) | Wege | `canDig` nur innerhalb eines Auftrags an |
| `mineflayer-collectblock` | Block finden, hinlaufen, abbauen, Drops aufsammeln | nutzt pathfinder und tool |
| `mineflayer-tool` | bestes Werkzeug aus dem Inventar wählen | |
| `mineflayer-pvp` | nur H6 `wehren` | optional laden (dynamischer Import), wenn `kampf` an |
| `minecraft-data` (mit Mineflayer) | Rezepte, Blockeigenschaften, Feldfrucht-Reife | reine Daten, auch in Tests |
| `vec3` (mit Mineflayer) | Positionen | |

Bewusst **nicht**: `mineflayer-auto-eat`, `mineflayer-armor-manager` mit Automatik, `mineflayer-statemachine` oder fertige KI-Bots (Baritone-artig). Sie handeln von sich aus und verletzen Grundsatz 1. Essen und Rüstung anziehen sind Aufträge des Kerns.

Pakete nur in `minecraft/package.json`, Kern bleibt ohne Abhängigkeiten. Vor dem Einbinden prüfen, dass die Versionen zu Mineflayer 4.39 und Minecraft 1.21.4 passen (README der Pakete, `npm ls`); bei Unverträglichkeit die Funktion selbst mit `bot.dig`/`bot.findBlocks` schreiben.

## 11. Risiken und Gegenmittel

| Risiko | Gegenmittel |
| --- | --- |
| Bots zerstören Spielerbauten | `schutz.js` mit Tests, Standard nur natürliche Blöcke außerhalb der Orte, `!halt` |
| Kern und Minecraft laufen auseinander (Kern denkt, Holz ist da) | Habe nur über `getan`/`habe` verbuchen, wenn `ansicht` an; Zeitlimit `bis`; `wo` gegen festgefahrene Bots |
| Hohes Tempo (12, 60): Aufträge in Minecraft dauern echte Sekunden, der Kern rechnet Minuten | `bis` in Spielminuten großzügig; bei Tempo ≥ 12 erteilt der Kern nur Aufträge, die zur Ansicht passen (`ansichtHandelt` prüft Tempo) oder rechnet aus sich |
| Server-Last mit 12 Bots, die graben und Wege suchen | höchstens 4 Aufträge gleichzeitig, `pathfinder.thinkTimeout` 2 s, Suche im Radius 32 |
| Paper weist Bots ab (Spam, Fliegen, zu schnelles Abbauen) | `bot.dig` mit normaler Dauer, keine Teleports im Auftrag, Chat-Bremse bleibt |
| Plugin-Versionen passen nicht | eigene schlanke Umsetzung als Rückfall (Abschnitt 10) |
| Bitgleichheit bricht durch neuen Zufall | nur eigener Hash `h32('handeln', …)`, nie aus dem gemeinsamen Zufallsstrom |
| Konflikt mit dem parallelen Etappen-14-bis-16-Paket | eigene Dateien, Einhängepunkte klein, Spielstand-Version erst beim Zusammenführen, das zuerst grüne Paket wird zuerst gemergt (Le) |
| „Offenes Lernen“ wird heimlich doch eine Liste | Test: Kern-Zustand nach dem Start enthält keine Rezepte und keine Blocknamen außer aus Meldungen der Ansicht |
| Kein echter Server in der Cloud-Umgebung | Handproben lokal bei Le (Anleitung in H7) oder Paper-Server als Docker-Dienst, falls das Netzwerk den Download erlaubt |

## 12. Was ausdrücklich nicht dazugehört

- Keine neuen Bedürfnisse oder Persönlichkeitswerte im Kern (gehört zu den Etappen 14 bis 16).
- Kein Handel oder Schenken zwischen Spieler und Bewohner über Minecraft-Inventar (spätere Etappe; Gegenstände geben ist hier nur Teil von `!mach`).
- Keine Redstone-Technik, keine Tiere züchten, kein Nether.
- Keine Änderungen an Testgrenzen bestehender Tests.

## 13. Kurzanleitung für den umsetzenden Chat

1. Zweig je Etappe von `main` (z. B. `handeln-h1`), Reihenfolge aus Abschnitt 8.
2. Erst reine Module mit Tests, dann Adapter, dann Einhängepunkte.
3. `npm test` grün, Fingerabdruck mit `handeln: 'aus'` bitgleich.
4. Pull Request gegen `main`, **nicht mergen**, kurzer Bericht an Le auf Deutsch ohne Fachjargon: was die Bewohner jetzt in Minecraft können, wie man es ausprobiert, was noch fehlt.
