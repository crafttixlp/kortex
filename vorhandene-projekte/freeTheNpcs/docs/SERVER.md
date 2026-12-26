# Kleinfeld rund um die Uhr auf einem Server

Der Kern braucht weder Bildschirm noch Grafik. Auf einem kleinen gemieteten Linux-Server lebt das Dorf deshalb Tag und Nacht weiter, auch wenn dein Rechner aus ist. Die Minecraft-Ansicht (Godot ist gestrichen) verbindet sich übers Internet damit, so oft du willst.

## 1. Was du brauchst

- Einen kleinen Linux-Server (VPS) mit **Ubuntu 24.04** oder Debian 12. 1 Prozessorkern und 1 GB Arbeitsspeicher reichen. Solche Server gibt es bei vielen Anbietern für ungefähr 4 bis 6 Euro im Monat.
- Eine **Domain** oder Subdomain, die auf die Adresse des Servers zeigt (z. B. `kleinfeld.deinname.de`). Damit wird die Verbindung verschlüsselt. Ohne Domain geht es auch, dann aber unverschlüsselt (Abschnitt 6).
- Eine Anmeldung per SSH (der Anbieter erklärt, wie). Alle Befehle unten tippst du dort ein.

## 2. Kern auf den Server holen

```bash
sudo apt update && sudo apt install -y git curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo useradd --system --home /opt/kleinfeld kleinfeld
sudo git clone https://github.com/crafttixlp/freethenpcs /opt/kleinfeld
```

Ist das Repo privat, braucht der Server einen Zugang zu GitHub (z. B. ein „Deploy Key“), oder du kopierst den Ordner von deinem Rechner hoch.

## 3. Einstellungen und Dauerbetrieb (systemd)

```bash
sudo cp /opt/kleinfeld/deploy/kleinfeld.env.beispiel /etc/kleinfeld.env
openssl rand -hex 24          # gibt einen langen Schlüssel aus: kopieren
sudo nano /etc/kleinfeld.env  # bei BRUECKE_TOKEN einfügen, speichern mit Strg+O, Enter, Strg+X
sudo chmod 600 /etc/kleinfeld.env
sudo cp /opt/kleinfeld/deploy/kleinfeld.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kleinfeld
```

Ab jetzt gilt:
- Der Kern startet beim Hochfahren des Servers von selbst.
- **Stürzt er ab, startet er nach 5 Sekunden neu** und lädt die letzte Sicherung. Eine Notiz zum Absturz liegt dann neben dem Spielstand (`spielstand.json.absturz.txt`).
- **Alle 5 Minuten wird gesichert** (`AUTOSPEICHERN`), dazu beim Beenden. Die vorige Fassung bleibt als `spielstand.json.bak`; ist der Spielstand einmal kaputt, lädt der Kern diese Kopie. Alles liegt in `/var/lib/kleinfeld/`.
- Wer `neu` schicken will, bekommt auf dem Server eine Absage (`BRUECKE_OHNE_NEU=1`), damit das Dorf nicht aus Versehen gelöscht wird.

Nützliche Befehle:

| Was | Befehl |
| --- | --- |
| Läuft er? | `systemctl status kleinfeld` |
| Was passiert gerade? | `journalctl -u kleinfeld -f` (beenden mit Strg+C) |
| Neu starten | `sudo systemctl restart kleinfeld` |
| Neue Fassung holen | `cd /opt/kleinfeld && sudo git pull && sudo systemctl restart kleinfeld` |
| Spielstand sichern | `sudo cp /var/lib/kleinfeld/spielstand.json ~/kleinfeld-$(date +%F).json` |

## 4. Verschlüsselte Verbindung mit Caddy (empfohlen)

Caddy holt sich selbst ein Zertifikat und leitet die verschlüsselte Verbindung an den Kern weiter. Der Kern selbst bleibt dabei nur auf dem Server erreichbar (`BRUECKE_HOST=127.0.0.1`).

```bash
sudo apt install -y caddy
sudo cp /opt/kleinfeld/deploy/Caddyfile /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile   # kleinfeld.example.de durch deine Domain ersetzen
sudo systemctl reload caddy
sudo ufw allow 22 && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

## 5. Client verbinden

Die Minecraft-Ansicht (Anleitung: [MINECRAFT.md](MINECRAFT.md)) trägst du in `minecraft/einstellungen.json` im Block `kern` ein:
- **adresse:** `wss://kleinfeld.deinname.de` (mit Caddy) oder `ws://ADRESSE-DES-SERVERS:8765` (ohne, Abschnitt 6)
- **schluessel:** derselbe Schlüssel wie `BRUECKE_TOKEN` auf dem Server (oder als Umgebungsvariable `BRUECKE_TOKEN`)

(Der alte Godot-Client, `godot/`, ist gestrichen; er trug dieselben Werte im Knoten **KernVerbindung** ein.)

Den Schlüssel nicht weitergeben und nicht ins Repo hochladen. Wer ihn hat, kann ins Dorf. Wer zehnmal einen falschen Schlüssel schickt, ist für 10 Minuten gesperrt.

Für den Kern auf deinem eigenen Rechner bleibt alles wie bisher (`ws://127.0.0.1:8765`, Schlüssel leer).

## 6. Ohne Domain (unverschlüsselt)

In `/etc/kleinfeld.env` `BRUECKE_HOST=0.0.0.0` setzen, `sudo systemctl restart kleinfeld`, Port freigeben mit `sudo ufw allow 8765`. Adresse für den Client: `ws://ADRESSE-DES-SERVERS:8765`. Der Schlüssel schützt dann zwar vor Fremden, wird aber lesbar übertragen. Für Tests ok, auf Dauer besser Abschnitt 4.

## 7. Wie die Zeit auf dem Server läuft

- **Solange niemand verbunden ist**, läuft das Dorf im Grundtempo `BRUECKE_TEMPO`. Voreingestellt ist `echtzeit`: eine Spielstunde dauert eine echte Stunde, ein Spieltag einen echten Tag. (Die Uhr im Dorf ist dabei nicht an deine Uhrzeit gekoppelt.) Alternativ eine Zahl: `1` heißt ein Spieltag in 3 Minuten (480 Spieltage pro echtem Tag; das Dorf altert dann sehr schnell, und der Spielstand wird mit der Zeit größer).
- **Bist du verbunden**, kannst du im Client (Minecraft: Chat `!tempo 4`) das Tempo wählen (Pause, 1, 4, 12, 60). Sobald der letzte Client geht, springt es zurück aufs Grundtempo. Eine vergessene Pause hält das Dorf also nicht an.
- Hinweis: Der Client sieht bei Echtzeit im `stand` ein sehr kleines Tempo (0,002) an. Das ist richtig so.

## 8. Docker statt systemd (für Leute, die Docker schon nutzen)

```bash
cd /opt/kleinfeld
cp deploy/kleinfeld.env.beispiel .env   # Schlüssel eintragen
docker compose up -d
```

Der Container startet nach Abstürzen und nach einem Neustart des Servers von selbst (`restart: unless-stopped`). Der Spielstand liegt im Docker-Speicher `daten`. Caddy aus Abschnitt 4 funktioniert genauso.

## 9. Was es kostet und was nicht geht

- Strom und Rechenzeit: der Kern braucht im Dauerbetrieb sehr wenig, auch bei Tempo 1 nur einen kleinen Bruchteil eines Prozessorkerns (gemessen: 400 Spieltage rechnen in rund 2 Minuten). Jeder verbundene Client bekommt 10-mal pro Sekunde einen Stand, das sind grob 20 bis 60 KB pro Sekunde; mit eingeschaltetem Entdecken (mehr Felder je Bewohner) etwa 150 KB pro Sekunde.
- Sprachmodelle (falls eingestellt) kosten pro Aufruf beim Anbieter, auch wenn niemand zuschaut.
- Es gibt nur ein Dorf pro Kern. Mehrere Spieler gleichzeitig: der Erste steuert, die anderen schauen zu.
