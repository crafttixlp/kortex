"""Startet Kortex und den Minecraft-Spieler zusammen (Pterodactyl oder jeder Linux-Server).

Einstellungen: Variablen im Panel oder die Datei einstellungen.txt. Anhalten: "stop" eintippen.

Bis zu vier Gruppen (gruppe2 bis gruppe4; Datei "angehalten" im Ordner: Gruppe startet nicht von selbst).
Liegt ein zweites, vollständiges Paket im Ordner gruppe2 (eigene einstellungen.txt, eigenes daten),
läuft es unabhängig daneben. Befehle dann: stop, stop 1, start 1, stop 2, start 2, wissen 1, wissen 2.
"""
import glob
import hashlib
import os
import platform
import shutil
import signal
import socket
import subprocess
import sys
import tarfile
import threading
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
NODE_ORDNER = os.path.join(HIER, ".node")
NODE_QUELLE = "https://nodejs.org/dist/latest-v22.x/"
ende = threading.Event()
wissen_bitte = threading.Event()


def sag(text):
    print(f"[start] {text}", flush=True)


def einstellungen():
    env = dict(os.environ)
    pfad = os.path.join(HIER, "einstellungen.txt")
    if os.path.exists(pfad):
        with open(pfad, encoding="utf-8-sig") as f:
            for zeile in f:
                name, gleich, wert = zeile.strip().partition("=")
                if gleich and not name.startswith("#") and wert.strip() and not env.get(name.strip()):
                    env[name.strip()] = wert.strip()
    return env


def node_neu_genug(pfad):
    try:
        v = subprocess.run([pfad, "-v"], capture_output=True, text=True).stdout
        return int(v.lstrip("v").split(".")[0]) >= 22
    except (OSError, ValueError):
        return False


def hole_node(env):
    """Gibt den Ordner mit node und npm zurück; lädt Node beim ersten Start herunter."""
    da = shutil.which("node")
    if da and node_neu_genug(da) and shutil.which("npm"):
        return os.path.dirname(da)
    ziel = os.path.join(NODE_ORDNER, "bin")
    if node_neu_genug(os.path.join(ziel, "node")):
        return ziel
    arch = {"x86_64": "x64", "aarch64": "arm64"}.get(platform.machine())
    if not arch:
        sys.exit(f"Unbekannter Prozessor: {platform.machine()}")
    sag("Lade Node.js (nur beim ersten Start) ...")
    liste = urllib.request.urlopen(NODE_QUELLE + "SHASUMS256.txt", timeout=60).read().decode()
    summe, name = next(z.split() for z in liste.splitlines() if z.endswith(f"-linux-{arch}.tar.xz"))
    paket = os.path.join(HIER, name)
    urllib.request.urlretrieve(NODE_QUELLE + name, paket)
    with open(paket, "rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != summe:
            sys.exit("Node.js-Download ist beschädigt, bitte neu starten.")
    with tarfile.open(paket) as t:
        t.extractall(HIER, filter="tar")
    shutil.rmtree(NODE_ORDNER, ignore_errors=True)
    os.rename(os.path.join(HIER, name.removesuffix(".tar.xz")), NODE_ORDNER)
    os.remove(paket)
    return ziel


def pakete(env):
    ordner = os.path.join(HIER, "minecraft")
    with open(os.path.join(ordner, "package-lock.json"), "rb") as f:
        stand = hashlib.sha256(f.read()).hexdigest()
    marke = os.path.join(ordner, "node_modules", ".stand")
    if os.path.exists(marke) and open(marke).read() == stand:
        return
    sag("Installiere Pakete (nur beim ersten Start) ...")
    subprocess.run(["npm", "ci", "--omit=dev", "--no-audit", "--no-fund"], cwd=ordner, env=env, check=True)
    with open(marke, "w") as f:
        f.write(stand)


def numpy_holen(env):
    """Für die kleinen Netze. Ohne numpy läuft Kortex auch, nur ohne Netze."""
    ziel = os.path.join(HIER, ".pylib", f"py{sys.version_info.major}{sys.version_info.minor}")
    env["PYTHONPATH"] = ziel
    env.setdefault("OMP_NUM_THREADS", "1")
    env.setdefault("OPENBLAS_NUM_THREADS", "1")
    if subprocess.run([sys.executable, "-c", "import numpy"], env=env, capture_output=True).returncode == 0:
        return
    sag("Installiere numpy (nur beim ersten Start) ...")
    r = subprocess.run([sys.executable, "-m", "pip", "install", "--no-cache-dir", "--disable-pip-version-check",
                        "--upgrade", "--target", ziel, "numpy>=2,<3"], env=env)
    if r.returncode:
        sag("numpy ließ sich nicht installieren, Kortex läuft ohne Netze.")


def mitschreiben(daten, name="konsole.log"):
    """Schreibt alle Ausgaben zusätzlich nach daten/konsole.log oder NAME (bei jedem Start neu)."""
    tee = subprocess.Popen(["tee", os.path.join(daten, name)], stdin=subprocess.PIPE, start_new_session=True)
    os.dup2(tee.stdin.fileno(), 1)
    os.dup2(tee.stdin.fileno(), 2)


def erreichbar(host, port):
    try:
        socket.create_connection((host, int(port)), 5).close()
        sag(f"Minecraft-Server {host}:{port} ist erreichbar.")
        return True
    except OSError as e:
        sag(f"Minecraft-Server {host}:{port} ist nicht erreichbar: {e}")
        return False


def interne_adresse():
    """Adresse des Rechners, auf dem dieser Container läuft (Standard-Gateway)."""
    try:
        with open("/proc/net/route") as f:
            for zeile in f:
                teile = zeile.split()
                if teile[1] == "00000000":
                    return socket.inet_ntoa(bytes.fromhex(teile[2])[::-1])
    except (OSError, IndexError, ValueError):
        pass
    return None


def adresse_waehlen(env):
    """Liegen beide Server auf demselben Rechner, geht die öffentliche Adresse oft nicht; dann die interne."""
    port = env.get("MC_PORT", "25565")
    if erreichbar(env["MC_HOST"], port) or env.get("EIGENER_SERVER") != "ja":
        return
    intern = interne_adresse()
    if intern and erreichbar(intern, port):
        env["MC_HOST"] = intern


def rechner_melden():
    """Freier Speicher und Prozessorlast des ganzen Rechners, damit man sieht, wie viele Kortexe passen."""
    try:
        with open("/proc/meminfo") as f:
            m = {z.split(":")[0]: int(z.split()[1]) // 1024 for z in f if z.startswith("Mem")}
        with open("/proc/loadavg") as f:
            last = f.read().split()[:3]
        sag(f"Rechner: {m['MemAvailable']} von {m['MemTotal']} MB frei, {os.cpu_count()} Kerne, Last {' '.join(last)}")
    except (OSError, KeyError, ValueError, IndexError):
        pass


_zeiten = {}


def last_melden():
    """Prozessorlast je Programm seit der letzten Meldung, in Kernen."""
    try:
        summe, takt, jetzt = {}, os.sysconf("SC_CLK_TCK"), time.monotonic()
        for pid in filter(str.isdigit, os.listdir("/proc")):
            try:
                with open(f"/proc/{pid}/cmdline", "rb") as f:
                    b = f.read().decode(errors="replace").split("\0")
                with open(f"/proc/{pid}/stat") as f:
                    w = f.read().rsplit(")", 1)[1].split()
                zeit = (int(w[11]) + int(w[12])) / takt
            except (OSError, IndexError, ValueError):
                continue
            wo = " ".join(b) + (os.readlink(f"/proc/{pid}/cwd") if os.access(f"/proc/{pid}/cwd", os.R_OK) else "")
            gruppe = next((f"G{n}" for n in (2, 3, 4) if f"gruppe{n}" in wo), "G1")
            art = f"{gruppe} Kern" if "kortex.steuerung" in b else f"{gruppe} Spieler" if "start.js" in b else "Rest"
            alt = _zeiten.get(pid)
            _zeiten[pid] = (jetzt, zeit)
            if alt and jetzt > alt[0]:
                summe[art] = summe.get(art, 0) + max(0, zeit - alt[1]) / (jetzt - alt[0])
        if summe:
            sag("Last in Kernen: " + ", ".join(f"{n} {w:.2f}" for n, w in sorted(summe.items())))
    except Exception as e:
        sag(f"Last nicht lesbar: {e}")


def konsole():
    for zeile in sys.stdin:
        if zeile.strip() == "stop":
            ende.set()
            return
        if zeile.strip() == "wissen":
            wissen_bitte.set()


def anzahl_lesen(env):
    try:
        return max(1, min(10, int(env.get("ANZAHL") or 1)))
    except ValueError:
        sys.exit("ANZAHL muss eine Zahl von 1 bis 10 sein.")


def starte(befehl, ordner, env, vorsatz):
    """Startet ein Programm; bei mehreren Kortexen bekommt jede Zeile den Namen davor."""
    # nice: der Minecraft-Server auf demselben Rechner hat Vorrang.
    p = subprocess.Popen(["nice", "-n", "10", *befehl] if shutil.which("nice") else befehl,
                         cwd=os.path.join(HIER, ordner), env=env, stdin=subprocess.DEVNULL,
                         stdout=subprocess.PIPE if vorsatz else None, stderr=subprocess.STDOUT if vorsatz else None,
                         start_new_session=True)
    if vorsatz:
        def weiter():
            for zeile in p.stdout:
                sys.stdout.buffer.write(vorsatz.encode() + zeile)
                sys.stdout.flush()
        threading.Thread(target=weiter, daemon=True).start()
    return p


def beende(p):
    if p is None:
        return
    p.terminate()
    try:
        p.wait(10)
    except subprocess.TimeoutExpired:
        p.kill()


ENTFERNT = ("SCHEU",)      # alte Einstellungen für entfernte Schalter


class Kortex:
    """Ein Spieler (Node) und sein Kern (Python). Nummer 1 ist das bisherige Leben in daten/leben.db."""

    def __init__(self, nr, anzahl, env, daten):
        self.nr = nr
        grund = env.get("MC_NAME") or "Kortex"
        self.name = grund if nr == 1 else f"{grund[:14]}{nr}"
        self.vorsatz = f"[{self.name}] " if anzahl > 1 else ""
        self.tagebuch = os.path.join(daten, "leben.db" if nr == 1 else f"leben{nr}.db")
        self.wissen = os.path.join(daten, "grundwissen.wissen")
        self.port = int(env.get("PORT_BASIS") or 4710) + nr    # jede Gruppe braucht eigene Ports
        self.env = dict(env, MC_NAME=self.name, GEHIRN_PORT=str(self.port))
        # Übertragen (Versuch): UEBERTRAGEN=2,4 wie BEDROHUNG. Nur diese Körper melden Eigenschaften.
        # Regeln selbst finden (Versuch): REGELN=1,3,5 wie BEDROHUNG, schließt Übertragen ein.
        self.regeln = str(nr) in (env.get("REGELN") or "").replace(" ", "").split(",")
        self.uebertragen = self.regeln or str(nr) in (env.get("UEBERTRAGEN") or "").replace(" ", "").split(",")
        self.env["EIGENSCHAFTEN"] = "ja" if self.uebertragen else ""
        # Werkzeug (Versuch): WERKZEUG=1,3 wie BEDROHUNG. Nur diese Körper melden, welches Werkzeug ein sichtbarer Block braucht.
        # Nie zusammen mit Übertragen: Dort soll er das selbst herausfinden.
        self.env["WERKZEUG_MELDEN"] = "ja" if not self.uebertragen and str(nr) in (env.get("WERKZEUG") or "").replace(" ", "").split(",") else ""
        # Ballast (Versuch): BALLAST=1,3 wie BEDROHUNG. Nur diese Körper können bei fast vollem Inventar etwas wegwerfen.
        self.env["WEGWERFEN"] = "ja" if str(nr) in (env.get("BALLAST") or "").replace(" ", "").split(",") else ""
        # Spielchat: nur zusammen mit PERSONEN=ja, dann wissen es Körper und Steuerung.
        self.spielchat = (env.get("SPIELCHAT") or "").lower() == "ja" and (env.get("PERSONEN") or "").lower() == "ja"
        self.env["SPIELCHAT"] = "ja" if self.spielchat else ""
        # Verstehen, von wem ein Satz handelt, und nachfragen: VERSTEHEN=1,3 wie BEDROHUNG, nur mit Spielchat.
        self.env["VERSTEHEN"] = "ja" if self.spielchat and str(nr) in (env.get("VERSTEHEN") or "").replace(" ", "").split(",") else ""
        self.koerper = self.kern = None
        self.koerper_ab = self.kern_ab = 0.0

    def befehl(self):
        b = [sys.executable, "-m", "kortex.steuerung", "--port", str(self.port), "--tagebuch", self.tagebuch]
        for n in ENTFERNT:
            if self.nr == 1 and self.env.get(n):
                sag(f"Hinweis: {n} gibt es nicht mehr, die Einstellung wird übergangen.")
        if self.uebertragen:
            b.append("--regeln" if self.regeln else "--uebertragen")
            sag(f"{self.name}: " + ("findet selbst Regeln" if self.regeln else "mit Übertragen"))
        # Fliehen oder wehren (Versuch): BEDROHUNG=2,4 (Nummern der Kortexe), leer = niemand.
        if str(self.nr) in (self.env.get("BEDROHUNG") or "").replace(" ", "").split(","):
            b.append("--bedrohung")
            sag(f"{self.name}: mit Bedrohung")
        # Aus gefährlicher Höhe heraus (Versuch): AUFTAUCHEN=2,4 wie BEDROHUNG.
        if str(self.nr) in (self.env.get("AUFTAUCHEN") or "").replace(" ", "").split(","):
            b.append("--auftauchen")
        # Zum Essen erst hingehen (Versuch): HINGEHEN=2,4 wie BEDROHUNG.
        if str(self.nr) in (self.env.get("HINGEHEN") or "").replace(" ", "").split(","):
            b.append("--hingehen")
        # Gefahr spüren und dorthin wollen, wo es sicherer ist (Versuch): SICHER=2,4 wie BEDROHUNG.
        if str(self.nr) in (self.env.get("SICHER") or "").replace(" ", "").split(","):
            b.append("--sicher")
        # Spüren, dass er feststeckt (Versuch): ENGE=2,4 wie BEDROHUNG.
        if str(self.nr) in (self.env.get("ENGE") or "").replace(" ", "").split(","):
            b.append("--enge")
        # Schaden zählt beim Planen auch, wenn er nicht tötet (Versuch): SCHMERZ=2,4 wie BEDROHUNG.
        if str(self.nr) in (self.env.get("SCHMERZ") or "").replace(" ", "").split(","):
            b.append("--schmerz")
        if (self.env.get("PERSONEN") or "").lower() == "ja":
            b.append("--personen")
        if self.spielchat:
            b += ["--spielchat", self.name]
        # Post: schreibt von sich aus, zu lesen im Live-Panel. Ändert nichts daran, was er im Spiel tut.
        if (self.env.get("POST") or "").lower() == "ja":
            b += ["--post", os.path.join(os.path.dirname(self.tagebuch), "post", self.name + ".jsonl")]
            # Tipps: probiert aus, was ihm auf seine Post geantwortet wird, und behält es nur, wenn es hilft.
            if (self.env.get("TIPPS") or "").lower() == "ja":
                b.append("--tipps")
        if self.env.get("FERNZIEL"):
            b += ["--fernziel", self.env["FERNZIEL"]]
        # Zwischenziele gelten, bis er sie in diesem Leben einmal erreicht hat: ZWISCHENZIELE=hat:furnace,hat:iron_ingot
        for z in filter(None, (self.env.get("ZWISCHENZIELE") or "").replace(" ", "").split(",")):
            b += ["--zwischenziel", z]
        # Grundwissen gilt nur für ein neues Leben; danach steckt es in dessen Tagebuch.
        # GRUNDWISSEN=1,3 wie BEDROHUNG: nur diese bekommen es (Versuch). Leer = alle.
        nur = (self.env.get("GRUNDWISSEN") or "").replace(" ", "")
        if not os.path.exists(self.tagebuch) and (not nur or str(self.nr) in nur.split(",")):
            if os.path.exists(self.wissen):
                b += ["--grundwissen", self.wissen]
                sag(f"{self.name}: neues Leben mit Grundwissen")
            elif nur:
                sag(f"{self.name}: ACHTUNG, sollte Grundwissen bekommen, aber {self.wissen} fehlt")
        return b

    def pflege(self, jetzt):
        """Startet, was noch nicht läuft, und nach 10 Sekunden neu, was beendet ist."""
        for teil in ("koerper", "kern"):
            p = getattr(self, teil)
            if p is not None and p.poll() is not None:
                sag(f"{self.name}: {'Spieler' if teil == 'koerper' else 'Kortex'} neu in 10 Sekunden ...")
                setattr(self, teil, None)
                setattr(self, teil + "_ab", jetzt + 10)
            elif p is None and jetzt >= getattr(self, teil + "_ab"):
                befehl, ordner = (["node", "start.js"], "minecraft") if teil == "koerper" else (self.befehl(), "gehirn")
                setattr(self, teil, starte(befehl, ordner, self.env, self.vorsatz))


class LivePanel:
    """Die Webseite zum Zusehen (Ordner panel). Sie liest nur; fällt sie aus, merken die Kortexe nichts."""

    def __init__(self, env):
        self.an = env.get("PANEL") != "nein" and os.path.isdir(os.path.join(HIER, "panel"))
        # Nur was sie braucht, nicht alle Einstellungen.
        self.env = {n: env[n] for n in ("PATH", "ANZAHL", "MC_NAME", "SERVER_IP", "PANEL_PORT", "PANEL_PROXY", "PYTHONUNBUFFERED")
                    if env.get(n)}
        self.p, self.ab, self.pause = None, 0.0, 10

    def pflege(self, jetzt):
        try:
            if self.p is not None and self.p.poll() is not None:
                sag(f"Live-Panel ist ausgefallen, neu in {self.pause} Sekunden. Kortex läuft weiter.")
                self.p, self.ab, self.pause = None, jetzt + self.pause, min(600, self.pause * 2)
            elif self.an and self.p is None and jetzt >= self.ab:
                self.p = starte([sys.executable, "-m", "panel"], ".", self.env, "")
        except Exception as e:
            self.an = False
            sag(f"Live-Panel aus: {e}")


def erzeuge_wissen(alle, env, daten):
    """Legt alle Tagebücher zu daten/grundwissen.wissen zusammen. Die Kortexe pausieren dabei."""
    leben = sorted(glob.glob(os.path.join(daten, "leben*.db")))
    if not leben:
        sag("Noch kein Tagebuch da.")
        return
    sag(f"Erzeuge Grundwissen aus {len(leben)} Leben, Kortex macht Pause ...")
    for k in alle:
        beende(k.kern)
        k.kern = None
    ziel = os.path.join(daten, "grundwissen.wissen")
    r = subprocess.run([sys.executable, "-m", "kortex.grundwissen", ziel + ".neu", *leben],
                       cwd=os.path.join(HIER, "gehirn"), env=env)
    if r.returncode:
        sag("Das hat nicht geklappt, altes Grundwissen bleibt.")
    else:
        os.replace(ziel + ".neu", ziel)
        sag("Gespeichert in daten/grundwissen.wissen. Neue Kortexe starten damit.")


class Gruppe:
    """Ein ganzes Paket mit eigenem start.py, das für sich allein läuft."""

    def __init__(self, nr, ordner, env, aus):
        self.nr, self.ordner, self.env, self.aus = nr, ordner, env, aus
        self.p, self.soll, self.ab = None, True, 0.0

    def pflege(self, jetzt):
        if self.p is not None and self.p.poll() is not None:
            self.p = None
            self.ab = jetzt + 30
            if self.soll:
                sag(f"Gruppe {self.nr} ist beendet, neu in 30 Sekunden ...")
            else:
                sag(f"Gruppe {self.nr} steht.")
        elif self.p is None and self.soll and jetzt >= self.ab:
            sag(f"Starte Gruppe {self.nr}")
            self.p = subprocess.Popen([sys.executable, "-u", os.path.join(self.ordner, "start.py")], cwd=self.ordner,
                                      env=self.env, stdin=subprocess.PIPE, start_new_session=True,
                                      stdout=subprocess.PIPE if self.nr > 1 else self.aus,
                                      stderr=subprocess.STDOUT)
            if self.nr > 1:         # gleiche Namen in allen Gruppen, darum die Nummer davor
                threading.Thread(target=self.weiter, args=(self.p,), daemon=True).start()

    def weiter(self, p):
        for zeile in p.stdout:
            os.write(self.aus, f"[G{self.nr}] ".encode() + zeile)

    def befehl(self, text):
        if text == "start":
            self.soll, self.ab = True, 0.0
            return
        if text == "stop":
            self.soll = False
        if self.p is not None:
            try:
                self.p.stdin.write(text.encode() + b"\n")
                self.p.stdin.flush()
            except OSError:
                pass


def weitere_gruppen():
    """Ordner gruppe2 bis gruppe4, soweit darin ein Paket liegt."""
    ordner = {nr: os.path.join(HIER, f"gruppe{nr}") for nr in (2, 3, 4)}
    return {nr: o for nr, o in ordner.items() if os.path.exists(os.path.join(o, "start.py"))}


def gruppen(weitere):
    """Führt alle Gruppen und das Live-Panel. Eine Gruppe anzuhalten, lässt die anderen laufen."""
    # Nur die eigenen Meldungen und die des Live-Panels kommen nach gruppen.log; jede Gruppe hat ihr konsole.log.
    aus = os.dup(1)
    daten = os.path.join(HIER, "daten")
    os.makedirs(daten, exist_ok=True)
    mitschreiben(daten, "gruppen.log")
    env = einstellungen()
    # Gruppe 2 bis 4 richten sich nur nach ihrer eigenen einstellungen.txt, nicht nach den Feldern im Panel.
    eigene = {"MC_HOST", "MC_PORT", "EIGENER_SERVER", "MC_NAME", "FERNZIEL", "ANZAHL", "SPIELER_ANGREIFEN", "BEDROHUNG", "AUFTAUCHEN", "HINGEHEN", "WERKZEUG",
              "PERSONEN", "UEBERTRAGEN", "REGELN", "POST", "TIPPS", "SPIELCHAT", "BESITZ", "MITFUEHLEN", "ANSAGEN", "ZURUFE", "HILFE", "RAT", "JETZT", "VERSTEHEN", "ENGE", "SCHMERZ", "SICHER", "BALLAST", "EXTRA", "STOPP", "MITSCHREIBEN", "GRUNDWISSEN", "ZWISCHENZIELE", "AUFMERKSAMKEIT", "PANEL", "PANEL_PORT", "PANEL_PROXY"}
    env2 = {n: w for n, w in os.environ.items() if n not in eigene}
    env2["PATH"] = os.path.join(NODE_ORDNER, "bin") + os.pathsep + env2.get("PATH", "")
    alle = {1: Gruppe(1, HIER, dict(os.environ, GRUPPE="1", PANEL="nein"), aus)}
    for nr, ordner in weitere.items():     # eigene Ports: 4811 ff., 4911 ff., 5011 ff.
        alle[nr] = Gruppe(nr, ordner, dict(env2, GRUPPE=str(nr), PANEL="nein", PORT_BASIS=str(4610 + 100 * nr)), aus)
    for i, g in enumerate(alle.values()):
        g.ab = time.monotonic() + 15 * i    # die erste holt beim allerersten Start Node.js
        if os.path.exists(os.path.join(g.ordner, "angehalten")):
            g.soll = False
            sag(f"Gruppe {g.nr} bleibt angehalten (Datei angehalten). Starten mit: start {g.nr}")
    panel = LivePanel(env)
    signal.signal(signal.SIGINT, lambda *_: ende.set())
    signal.signal(signal.SIGTERM, lambda *_: ende.set())

    def hoeren():
        for zeile in sys.stdin:
            wort, _, nr = zeile.strip().partition(" ")
            if wort == "stop" and not nr:
                ende.set()
                return
            if wort in ("stop", "start", "wissen") and (nr or "1") in map(str, alle):
                alle[int(nr or 1)].befehl(wort)
    threading.Thread(target=hoeren, daemon=True).start()
    sag(f"{len(alle)} Gruppen. Befehle: stop, " + ", ".join(f"stop {n}, start {n}, wissen {n}" for n in alle))
    while not ende.wait(1):
        jetzt = time.monotonic()
        panel.pflege(jetzt)
        for g in alle.values():
            g.pflege(jetzt)
    for g in alle.values():
        g.befehl("stop")
    frist = time.monotonic() + 60
    for g in alle.values():
        if g.p is not None:
            try:
                g.p.wait(max(1, frist - time.monotonic()))
            except subprocess.TimeoutExpired:
                beende(g.p)
    beende(panel.p)
    sag("Alle Gruppen angehalten.")


def main():
    weitere = weitere_gruppen()
    if weitere and not os.environ.get("GRUPPE"):
        return gruppen(weitere)
    daten = os.path.join(HIER, "daten")
    os.makedirs(daten, exist_ok=True)
    mitschreiben(daten)
    env = einstellungen()
    if not env.get("MC_HOST"):
        sys.exit("MC_HOST fehlt: Adresse des Minecraft-Servers im Panel oder in einstellungen.txt eintragen.")
    signal.signal(signal.SIGINT, lambda *_: ende.set())
    signal.signal(signal.SIGTERM, lambda *_: ende.set())
    env["PATH"] = hole_node(env) + os.pathsep + env.get("PATH", "")
    env["GEHIRN_PORT"] = "4711"
    env["PYTHONUNBUFFERED"] = "1"
    pakete(env)
    numpy_holen(env)
    adresse_waehlen(env)

    anzahl = anzahl_lesen(env)
    rechner_melden()
    abstand = 20    # Sekunden zwischen zwei Kortexen, damit der Server nicht alle auf einmal bekommt
    alle = [Kortex(nr, anzahl, env, daten) for nr in range(1, anzahl + 1)]
    panel = LivePanel(env)
    threading.Thread(target=konsole, daemon=True).start()
    start = gemeldet = time.monotonic()
    sag(f"Starte {anzahl} Kortex(e). Befehle: stop, wissen")
    sag("Kortex läuft. Anhalten mit: stop")
    while not ende.wait(1):
        if wissen_bitte.is_set():
            wissen_bitte.clear()
            erzeuge_wissen(alle, env, daten)
        jetzt = time.monotonic()
        if jetzt >= gemeldet + 60:
            gemeldet = jetzt
            rechner_melden()
            last_melden()
        panel.pflege(jetzt)
        for k in alle:
            if jetzt >= start + (k.nr - 1) * abstand:
                k.pflege(jetzt)

    for k in alle:          # erst Kortex: jedes Erlebnis ist schon gespeichert
        beende(k.kern)
    for k in alle:
        beende(k.koerper)
    beende(panel.p)
    sag("Angehalten.")


if __name__ == "__main__":
    main()
