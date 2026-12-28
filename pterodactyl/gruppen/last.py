# haengt an start.py: jede Minute Prozessorzeit je Prozessart melden (beide Gruppen, liest nur /proc)
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
a='def konsole():\n'; assert s.count(a)==1
s=s.replace(a,'''_zeiten = {}


def last_melden():
    """Prozessorlast je Programm seit der letzten Meldung, in Kernen."""
    try:
        summe, takt, jetzt = {}, os.sysconf("SC_CLK_TCK"), time.monotonic()
        for pid in filter(str.isdigit, os.listdir("/proc")):
            try:
                with open(f"/proc/{pid}/cmdline", "rb") as f:
                    b = f.read().decode(errors="replace").split("\\0")
                with open(f"/proc/{pid}/stat") as f:
                    w = f.read().rsplit(")", 1)[1].split()
                zeit = (int(w[11]) + int(w[12])) / takt
            except (OSError, IndexError, ValueError):
                continue
            gruppe = "G2" if "gruppe2" in " ".join(b) + (os.readlink(f"/proc/{pid}/cwd") if os.access(f"/proc/{pid}/cwd", os.R_OK) else "") else "G1"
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
''')
a='            gemeldet = jetzt\n            rechner_melden()\n'; assert s.count(a)==1
s=s.replace(a,a+'            last_melden()\n')
open(p,'w',encoding='utf-8').write(s)
