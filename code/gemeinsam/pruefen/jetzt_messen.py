"""python pruefen/jetzt_messen.py <ordner mit fragen.jsonl, antworten.jsonl, dinge.jsonl> [fehler]   Hürden in sprechen/JETZT-HUERDEN.md"""
import json
import sys
from collections import Counter
from pathlib import Path

from test_jetzt import JetztTest


def main():
    lies = lambda n: [json.loads(z) for z in open(p, encoding="utf-8")] if (p := Path(sys.argv[1]) / n).exists() else []        # noqa: E731
    zeig = "fehler" in sys.argv
    JetztTest.setUpClass()
    t = JetztTest()
    t.setUp()
    j, z = t.p.jetzt, Counter()
    fragen = lies("fragen.jsonl")
    for x in fragen:
        a = j.art(j.gerade(x["text"]))[0] or "anderes"
        z[x["art"], a] += 1
        if zeig and a != x["art"]:
            print(" ", x["art"], a, x["text"])
    n = Counter(x["art"] for x in fragen)
    print("Fragen", {a: f"{z[a, a]}/{n[a]}" for a in n}, "verwechselt untereinander", sum(v for (a, b), v in z.items() if a != b and "anderes" not in (a, b)))
    for an in (False, True):
        z = Counter()
        for x in lies("antworten.jsonl"):
            t.setUp()
            p = t.p
            if not an:
                p.jetzt = None
            p.sagte["Le"], p.pending = "Laufen also. " + x["frage"], ("weiter",)
            a = p.nachricht("Le", x["text"])
            als = not any(w in a for w in ("weiß ich leider nicht", "nicht verstanden", "nicht ganz mit", "nicht sicher")) if x["art"] == "antwort" else "merke ich mir" in a
            z[x["art"], als] += 1
            if zeig and an and als != (x["art"] == "antwort"):
                print(" ", x, "|", a)
        print("Antworten, jetzt", "an" if an else "aus", dict(z))
    t.setUp()
    j, z = t.p.jetzt, Counter()
    for x in lies("dinge.jsonl"):
        g = j.gerade(x["text"])
        d = (t.p.selbst.ding(g, False) or "") if x["ding"] else g if g.lower() != x["text"].lower() else ""
        gut = x["ding"] and (x["ding"] in d or d and d in x["ding"])
        wie = ("richtig" if gut else "falsches Ding" if d else "nicht verstanden") if x["ding"] else "Alltagswort verdreht" if d else "Alltagswort gelassen"
        z[wie] += 1
        if zeig and wie not in ("richtig", "Alltagswort gelassen"):
            print(" ", wie, x, "|", g, "|", d)
    print("Dinge", dict(z))
    t.tearDown()
    JetztTest.tearDownClass()


if __name__ == "__main__":
    main()
