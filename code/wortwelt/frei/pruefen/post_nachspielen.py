"""Was hätte Kortex geschrieben? Spielt Tagebücher nach (nur lesend).   python pruefen/post_nachspielen.py <tagebuch.db> ... [--alles]"""
import json
import sqlite3
import sys
import tempfile
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HIER))
from kortex import Gehirn, Schalter                 # noqa: E402
from post.fach import Fach                          # noqa: E402
sys.path.append(str(HIER.parent / "uebersetzer"))
from uebersetzer import Uebersetzer, Woerterbuch    # noqa: E402


def erlebnisse(pfad):
    c = sqlite3.connect(f"file:{pfad}?mode=ro&immutable=1", uri=True)
    return [json.loads(d) for d, in c.execute("SELECT daten FROM erlebnis ORDER BY nr")]


def hallo(erl):
    """Die Fähigkeiten, wie sie im Tagebuch vorkommen (das hallo selbst steht nicht darin)."""
    art = {"abbauen": "block", "benutzen": "block", "angreifen": "wesen", "gehe_zu": "ort", "geben": "person"}
    verben = {}
    for e in erl:
        v, _, a = e["handlung"].partition(":")
        verben[v] = verben.get(v) or bool(a)
    return {"welt": "nachspiel", "faehigkeiten": [
        {"name": v, "argumente": [{"name": "x", "art": art.get(v, "gegenstand")}] if a else []} for v, a in verben.items()]}


def spiele(erl, pfad, sage, lernt=True, je=None):
    zeit = [0.0]
    g = Gehirn(hallo(erl), [("besiegt:ender_dragon", 1)], 0, Schalter(gedankenstrom="still", netze="", personen=True))
    f = Fach(pfad, g, sage, uhr=lambda: zeit[0], lernt=lernt)
    for e in erl:
        zeit[0] += min(1200, max(0, (e["nach"]["t"] - e["vor"]["t"]) / 20))
        g._verarbeite(e)
        ok = bool(e["ergebnis"]["ok"]) and not any(x["art"] == "tod" for x in e["ereignisse"])
        t = f.nach(e["handlung"], ok, e["ereignisse"])
        if je:
            je(f, zeit[0])
        if t:
            yield zeit[0], f, t


if __name__ == "__main__":
    u = Uebersetzer(Woerterbuch([HIER.parent / "uebersetzer/woerter/minecraft.json"]))
    for p in sys.argv[1:]:
        erl = erlebnisse(p)
        with tempfile.TemporaryDirectory() as d:
            n = 0
            print("\n" + Path(p).name, len(erl), "Handlungen")
            for t, _, text in spiele(erl, d + "/K.jsonl", u.sage):
                n += 1
                print(f"  {t / 60:5.0f} min  {text}")
            print(f"  {n} Nachrichten in {sum(min(1200, max(0, (e['nach']['t'] - e['vor']['t']) / 20)) for e in erl) / 3600:.1f} h")
