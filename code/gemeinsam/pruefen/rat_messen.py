"""Erkennt er Rat und Zielvorschläge, und versteht er sie richtig? python pruefen/rat_messen.py <saetze.jsonl> [fehler]
Hürden in sprechen/RAT-HUERDEN.md. Falsch heißt: anderes Ding, oder lassen und später verwechselt mit tun."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path[:0] = [str(HIER), str(HIER.parent), str(HIER.parent.parent / "uebersetzer")]
from sprechen.ansage import Ansagen             # noqa: E402
from sprechen.rat import Rat                    # noqa: E402
from sprechen.selbst import Selbst              # noqa: E402
from sprechen.woerter import Woerter            # noqa: E402
from test_personen import welt_und_gehirn       # noqa: E402


def kern(x):
    return re.sub(r"^(raw|deepslate|wooden|white)_|_(ingot|ore|nugget|log)$", "", x)


def gleich(soll, ist):
    a, b = kern(soll.replace(" ", "_")), kern(ist)
    return a in b or b in a


if __name__ == "__main__":
    _, g = welt_und_gehirn(94000)
    r = Rat(Ansagen(Woerter()).spielding, selbst=Selbst(g))
    z, muster, sinn, saetze = Counter(), Counter(), Counter(), [json.loads(x) for x in open(sys.argv[1], encoding="utf-8")]
    for x in saetze:
        r.tut_gerade = lambda x=x: x["vorhaben"]
        art, _ = r.art(x["text"])
        z[x["art"], art or "anderes"] += 1
        v = art and r.vermutung(x["text"], art, [s for s in (x["kortex_davor"], x["mensch_davor"]) if s])
        muster[x["art"], bool(r._lies().lies(x["text"], x["vorhaben"], g))] += 1
        ruhe = {"lass", "spaeter"}
        if not v:
            wie = "nicht verstanden"
        elif x["art"] == "anderes":
            wie = "falsch"
        else:
            dinge = [k.partition(":")[2] for k in v["braucht"]] or [v["handlung"].partition(":")[2]]
            soll = x["richtung"] if x["art"] == "rat" else "probier"
            falsch = (v["rat"] in ruhe or soll in ruhe) and v["rat"] != soll or x["ding"] and v["rat"] not in ruhe and not any(gleich(x["ding"], d) for d in dinge)
            wie = "falsch" if falsch else "richtig"
        sinn[x["art"], wie] += 1
        if "fehler" in sys.argv and (wie == "falsch" or (art or "anderes") != x["art"]):
            print(f"{x['art']}>{art} {wie} | {x['text']} | {x['vorhaben']} | soll {x['richtung']} {x['ding']} | {v and (v['handlung'], v['rat'], v['braucht'])}")
    n = Counter(x["art"] for x in saetze)
    for a in ("rat", "ziel", "anderes"):
        als = z[a, "rat"] + z[a, "ziel"]
        print(f"{a:8} {z[a, a]}/{n[a]} = {z[a, a] / n[a]:.2f} | als Vorschlag {als / n[a]:.2f}, feste Muster {muster[a, True] / n[a]:.2f} | " + ", ".join(f"{k} {sinn[a, k]}" for k in ("richtig", "falsch", "nicht verstanden")))
