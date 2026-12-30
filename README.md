# Kortex

Ein dauerhaft lernendes künstliches Gehirn nach dem Vorbild des Menschen. Stand: Kortex läuft als lernender Spieler auf einem Minecraft-Server und lernt in einer Übungswelt Deutsch.

## Aktueller Stand

| Ordner | Inhalt |
|---|---|
| `code/gemeinsam/` | der aktuelle Kern: Denken, Lernen, Sprechen, Spielchat. Zuerst `LIESMICH.md` lesen |
| `code/minecraft/` | der Körper: steuert einen Spieler in Minecraft (Node.js) |
| `code/panel/` | Webseite zum Zusehen |
| `code/wortwelt/` | Übungswelt, in der Kortex Wörter durch Erleben lernt |
| `code/uebersetzer/` | macht aus Fakten deutsche Sätze |
| `code/weltregeln/` | Versuch: selbst gefundene Weltregeln gegen Netz beim Vorhersagen, nicht im Kern |
| `code/sprechenlernen/` | Versuch: Wörter lernen durch Zuhören und Probieren, weitergeben an andere Kortexe, nicht im Kern |
| `code/sprachteil2/` | Sprachteil und Textnetz-Einbau von Les PC, nicht in Betrieb |
| `code/pc-rest/` | Reste von Les PC, nicht eingebaut |
| `code/lokal/` | Paket zum Üben auf dem eigenen Rechner |
| übrige Ordner in `code/` | einzelne Versuche mit Hürden und Ergebnissen, oft mit eigener Kopie des Kerns |
| `pterodactyl/` | Start auf dem Server, Anleitung und Hilfsskripte |
| `minecraft-server/` | Einstellungen des Login-Plugins |
| `kindergarten/` | Regeln der Deutsch-Prüfung, ohne die geheimen Aufgaben |
| `kopf3d/`, `standseite/` | Webseiten zum Anschauen |
| `werkzeuge/` | Server-Paket bauen, Suche nach Geheimnissen, alter Abgleich |

**Tests:** `bash code/gemeinsam/pruefen/alletests.sh code/gemeinsam` (Python 3.12 oder neuer, numpy).

Bei GitHub laufen bei jedem Pull Request Kern-, Panel- und Körper-Tests (`.github/workflows/pruefen.yml`). `python3 pruefen/fingerabdruck.py` in `code/gemeinsam` zeigt, ob sich das Verhalten geändert hat; nach gewollten Änderungen mit `--schreiben` und zusätzlich `--kurz --schreiben` neu festhalten.

**Arbeiten am Code:** Dieses Repo ist die Quelle. Vor jeder Arbeit `git pull`. Je Thema ein Branch, kleine Commits, Pull Request; nach `main` nur mit grünen Tests. Vor jedem Commit `python3 werkzeuge/geheimnisse.py`, es muss 0 Funde melden.

Der Projektordner ist nur noch für Daten und Messergebnisse (Tagebücher, `server-stand/`, `sicherung/`, geheime Prüfungen). Code wird dort nicht mehr geändert. Ein Server-Paket baut `python3 werkzeuge/paket.py`. Den Stand vor dem Aufräumen markiert der Tag `vor-aufraeumen`.

## Anfang: Auftrag und Forschung

| Datei oder Ordner | Inhalt |
|---|---|
| `Gehirn-Startprompt.md` | der Auftrag für das neue Projekt |
| `Bericht.pdf` | der Forschungsbericht zum Lesen, mit Schaubild |
| `Bericht.md` | derselbe Text für die KI |
| `kortex-versuch/` | kleine Blockwelt und erstes Weltmodell, mit eigener Anleitung |
| `forschungsnotizen/` | Rohnotizen mit allen Quellen, teils auf Englisch |
| `vorhandene-projekte/` | freeTheNpcs und Stammtisch 1.10 (Quellcode) zum Nachschlagen |

**Die zwei Formeln aus dem Bericht** (im PDF schwer lesbar):

- Bedürfnisse: D = (Σ |Sollwert − Istwert|^n)^(1/m), Belohnung r = D vorher − D nachher
- Stimmung: δ = r − v, dann m ← m + η'·(δ − m) und v ← v + η·(δ + f·m)

**Nicht im Repo:** geheime Prüfungsaufgaben, Passwörter, Serverprotokolle, Tagebücher (`.db`), gelernte Zustände (`.pkl`, `.wissen`, `.zwischenstand`), gepackte ZIPs und alte Sicherungen; außerdem die Schlüsseldatei `stammtisch.jks` und die APK. Baue Stammtisch-Updates nur mit deiner alten Schlüsseldatei. `build.sh` erzeugt sonst eine neue, und das Update lässt sich nicht über die alte App installieren.
