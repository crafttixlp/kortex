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
| `code/lokal/` | Paket zum Üben auf dem eigenen Rechner |
| übrige Ordner in `code/` | einzelne Versuche mit Hürden und Ergebnissen, oft mit eigener Kopie des Kerns |
| `pterodactyl/` | Start auf dem Server, Anleitung und Hilfsskripte |
| `minecraft-server/` | Einstellungen des Login-Plugins |
| `kindergarten/` | Regeln der Deutsch-Prüfung, ohne die geheimen Aufgaben |
| `kopf3d/`, `standseite/` | Webseiten zum Anschauen |
| `werkzeuge/` | Abgleich mit dem Projektordner und Suche nach Geheimnissen |

**Tests:** `bash code/gemeinsam/pruefen/alletests.sh code/gemeinsam` (Python 3.12 oder neuer, numpy).

**Auf den neuesten Stand bringen:** `python3 werkzeuge/abgleich.py`, dann `python3 werkzeuge/geheimnisse.py`. Erst bei 0 Funden committen. Änderungen am Code gehören in den Projektordner, der Abgleich überschreibt sie sonst hier.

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

**Nicht im Repo:** geheime Prüfungsaufgaben, Passwörter, Serverprotokolle, Tagebücher (`.db`), gelernte Zustände (`.pkl`, `.wissen`), gepackte ZIPs und alte Sicherungen; außerdem die Schlüsseldatei `stammtisch.jks` und die APK. Baue Stammtisch-Updates nur mit deiner alten Schlüsseldatei. `build.sh` erzeugt sonst eine neue, und das Update lässt sich nicht über die alte App installieren.
