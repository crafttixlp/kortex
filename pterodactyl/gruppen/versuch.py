"""Läuft als start.py einer Gruppe und schaltet während eines Versuchs selbst um (Plan in versuch.json).

{"schalter": "SCHMERZ", "A": "1,3,5", "B": "2,4", "folge": "ABBABAABABBABAAB", "minuten": 60}
Jeder Abschnitt startet start_echt.py mit dem Schalter in einstellungen.txt neu; die Leben gehen weiter.
versuch.jsonl: je Abschnitt Beginn und Ende (UTC) und die höchste Nummer jedes Tagebuchs. Nach einem Neustart geht es
mit dem nächsten Abschnitt weiter, der abgebrochene wird wiederholt. "stop" beendet beides. Danach läuft er ohne Schalter weiter.
"""
import json, os, re, shutil, sqlite3, subprocess, sys, threading, time

H = os.path.dirname(os.path.abspath(__file__))
DATEN, LISTE = os.path.join(H, "daten"), os.path.join(H, "versuch.jsonl")
ende = threading.Event()


def nummern():
    r = {}
    for i in range(1, 11):
        p = os.path.join(DATEN, f"leben{'' if i == 1 else i}.db")
        if os.path.exists(p):
            try:
                d = sqlite3.connect(f"file:{p}?mode=ro", uri=True)
                r[i] = d.execute("select max(nr) from erlebnis").fetchone()[0] or 0
                d.close()
            except sqlite3.Error as e:
                r[i] = repr(e)
    return r


def schreibe(**x):
    with open(LISTE, "a", encoding="utf-8") as f:
        f.write(json.dumps(dict(x, zeit=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())), ensure_ascii=False) + "\n")


def stelle(name, wert):
    p = os.path.join(H, "einstellungen.txt")
    with open(p, encoding="utf-8") as f:
        s = f.read()
    s, n = re.subn(rf"(?m)^{name}=.*$", f"{name}={wert}", s)
    if n != 1:
        raise SystemExit(f"[versuch] {name} fehlt in einstellungen.txt")
    with open(p + ".neu", "w", encoding="utf-8") as f:
        f.write(s)
    os.replace(p + ".neu", p)


def laufe(sekunden):
    """-> True, wenn der Abschnitt ganz lief"""
    bis, p = time.monotonic() + sekunden if sekunden else None, None
    while not ende.is_set() and (bis is None or time.monotonic() < bis):
        if p is None or p.poll() is not None:
            if p is not None:
                print("[versuch] start_echt.py ist beendet, neu in 10 Sekunden", flush=True)
                schreibe(art="neustart")
                if ende.wait(10):
                    break
            p = subprocess.Popen([sys.executable, "-u", os.path.join(H, "start_echt.py")], cwd=H, stdin=subprocess.PIPE)
        ende.wait(1)
    if p is not None and p.poll() is None:
        try:
            p.stdin.write(b"stop\n")
            p.stdin.flush()
            p.wait(60)
        except (OSError, subprocess.TimeoutExpired):
            p.terminate()
            p.wait(20)
    return not ende.is_set()


def hoere():
    for z in sys.stdin:
        if z.strip() == "stop":
            break
    ende.set()


if __name__ == "__main__":
    threading.Thread(target=hoere, daemon=True).start()
    with open(os.path.join(H, "versuch.json"), encoding="utf-8") as f:
        plan = json.load(f)
    fertig = 0
    if os.path.exists(LISTE):
        with open(LISTE, encoding="utf-8") as f:
            fertig = sum(json.loads(z)["art"] == "ende" for z in f if z.strip())
    for i, x in enumerate(plan["folge"][fertig:], fertig + 1):
        stelle(plan["schalter"], plan[x])
        print(f"[versuch] Abschnitt {i} von {len(plan['folge'])}: {plan['schalter']}={plan[x]}", flush=True)
        schreibe(art="beginn", a=i, folge=x, an=plan[x], nr=nummern())
        ganz = laufe(plan["minuten"] * 60)
        schreibe(art="ende" if ganz else "abbruch", a=i, nr=nummern())
        if os.path.exists(os.path.join(DATEN, "konsole.log")):
            shutil.copyfile(os.path.join(DATEN, "konsole.log"), os.path.join(DATEN, f"konsole-{i}{'' if ganz else '-abbruch-' + str(int(time.time()))}.log"))
        if not ganz:
            sys.exit()
    print("[versuch] Alle Abschnitte fertig, weiter ohne Schalter.", flush=True)
    stelle(plan["schalter"], "")
    laufe(None)
