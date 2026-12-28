import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def tausch(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
tausch('''Einstellungen: Variablen im Panel oder die Datei einstellungen.txt. Anhalten: "stop" eintippen.
''','''Einstellungen: Variablen im Panel oder die Datei einstellungen.txt. Anhalten: "stop" eintippen.

Zwei Gruppen: Liegt ein zweites, vollständiges Paket im Ordner gruppe2 (eigene einstellungen.txt, eigenes daten),
läuft es unabhängig daneben. Befehle dann: stop, stop 1, start 1, stop 2, start 2, wissen 1, wissen 2.
''')
tausch('''        self.env = dict(env, MC_NAME=self.name, GEHIRN_PORT=str(4710 + nr))''',
'''        self.port = int(env.get("PORT_BASIS") or 4710) + nr    # jede Gruppe braucht eigene Ports
        self.env = dict(env, MC_NAME=self.name, GEHIRN_PORT=str(self.port))''')
tausch('"--port", str(4710 + self.nr)','"--port", str(self.port)')
tausch('def mitschreiben(daten):','def mitschreiben(daten, name="konsole.log"):')
tausch('nach daten/konsole.log (bei','nach daten/konsole.log oder NAME (bei')
tausch('os.path.join(daten, "konsole.log")]','os.path.join(daten, name)]')
tausch('''def main():
    daten =''','''class Gruppe:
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
            if self.nr > 1:         # gleiche Namen in beiden Gruppen, darum die Nummer davor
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
                self.p.stdin.write(text.encode() + b"\\n")
                self.p.stdin.flush()
            except OSError:
                pass


def gruppen(zweite):
    """Führt beide Gruppen und das Live-Panel. Eine Gruppe anzuhalten, lässt die andere laufen."""
    # Nur die eigenen Meldungen und die des Live-Panels kommen nach gruppen.log; jede Gruppe hat ihr konsole.log.
    aus = os.dup(1)
    daten = os.path.join(HIER, "daten")
    os.makedirs(daten, exist_ok=True)
    mitschreiben(daten, "gruppen.log")
    env = einstellungen()
    # Gruppe 2 richtet sich nur nach ihrer eigenen einstellungen.txt, nicht nach den Feldern im Panel.
    eigene = {"MC_HOST", "MC_PORT", "EIGENER_SERVER", "MC_NAME", "FERNZIEL", "ANZAHL", "SPIELER_ANGREIFEN", "SCHEU",
              "PERSONEN", "UEBERTRAGEN", "POST", "AUFMERKSAMKEIT", "PANEL", "PANEL_PORT", "PANEL_PROXY"}
    env2 = {n: w for n, w in os.environ.items() if n not in eigene}
    env2["PATH"] = os.path.join(NODE_ORDNER, "bin") + os.pathsep + env2.get("PATH", "")
    alle = {1: Gruppe(1, HIER, dict(os.environ, GRUPPE="1", PANEL="nein"), aus),
            2: Gruppe(2, zweite, dict(env2, GRUPPE="2", PANEL="nein", PORT_BASIS="4810"), aus)}
    alle[2].ab = time.monotonic() + 15      # die erste holt beim allerersten Start Node.js
    panel = LivePanel(env)
    signal.signal(signal.SIGINT, lambda *_: ende.set())
    signal.signal(signal.SIGTERM, lambda *_: ende.set())

    def hoeren():
        for zeile in sys.stdin:
            wort, _, nr = zeile.strip().partition(" ")
            if wort == "stop" and not nr:
                ende.set()
                return
            if wort in ("stop", "start", "wissen") and (nr or "1") in ("1", "2"):
                alle[int(nr or 1)].befehl(wort)
    threading.Thread(target=hoeren, daemon=True).start()
    sag("Zwei Gruppen. Befehle: stop, stop 1, start 1, stop 2, start 2, wissen 1, wissen 2")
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
    sag("Beide Gruppen angehalten.")


def main():
    zweite = os.path.join(HIER, "gruppe2")
    if not os.environ.get("GRUPPE") and os.path.exists(os.path.join(zweite, "start.py")):
        return gruppen(zweite)
    daten =''')
open(p,'w',encoding='utf-8').write(s)
