"""python pruefen/eltern_auswerten.py <tagebuch.db> ...: Was hat er auf dem Server vom Elternteil gelernt? Ab dem ersten Ereignis "eltern"."""
import json
import sqlite3
import sys
from collections import Counter
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from eltern_messen import FORMEN, elternteil     # noqa: E402
from benennen_messen import FREMD, GEREDE        # noqa: E402
from kortex.benennen import Benennen             # noqa: E402


def lies(pfad, wb, neu=None):
    b, davor, da = Benennen(), "", False
    n, eltern, paare, person, erster, letzter, tode, h_alle = 0, Counter(), Counter(), 0, None, None, 0, Counter()
    for (z,) in sqlite3.connect(f"file:{pfad}?mode=ro", uri=True).execute("SELECT daten FROM erlebnis ORDER BY nr"):
        e = json.loads(z)
        h, er = e["handlung"], e["ereignisse"]
        saetze = [x for x in er if x["art"] == "eltern"]
        da = da or bool(saetze)
        if da and neu:                          # "--neu": dieselben Handlungen, aber die Sätze des heutigen Elternteils
            ok = bool(e["ergebnis"]["ok"]) and not any(x["art"] == "tod" for x in er)
            saetze = neu.sage(h, ok)
            er = [x for x in er if x["art"] != "eltern"] + saetze
        if da:
            n += 1
            h_alle[h.partition(":")[0]] += 1
            tode += any(x["art"] == "tod" for x in er)
            person += any(x["art"] == "von_person" and x["daten"]["was"] == "text" for x in er)
            b.erlebe(h, davor, er, e["nach"]["t"])
            for _ in saetze:
                v, _, d = h.partition(":")
                eltern[v] += 1
                if d and v != "gehe_zu":
                    eltern["d:" + d] += 1
                paare[v, "" if v == "gehe_zu" else d] += 1
        davor = h
    tun = {v: any(d for x, d in paare if x == v) for v in eltern if not v.startswith("d:")}
    dinge = [k[2:] for k in eltern if k.startswith("d:")]

    def tut(t):
        x = b.verstehe(t, tun, lambda _: dinge)
        return x[0] if x else None
    oft = [(v, d) for v, d in paare if eltern[v] >= 3 and (not d or eltern["d:" + d] >= 3)]
    q = lambda l: sum(l) / len(l) if l else None     # noqa: E731
    o = {"handlungen": n, "saetze": sum(paare.values()), "tode": tode, "personensaetze": person,
         "taten": {v: eltern[v] for v in tun}, "ohne_satz": {v: c for v, c in h_alle.items() if v not in tun}}
    for i, form in enumerate(("befehl", "grund")):
        x = {(v, d): tut(FORMEN[v][i].format(d=wb.wort(d).sag(2, 1) if d else "")) for v, d in oft}
        o[form + "_verben"] = {v: q([(x[p] or "").partition(":")[0] == v for p in x if p[0] == v]) for v in {p[0] for p in x}}
        o[form], o[form + "_n"] = q([(t or "").partition(":")[0] == p[0] for p, t in x.items()]), len(x)
        o[form + "_ding"] = q([t == f"{v}:{d}" for (v, d), t in x.items() if d])
    o["gerede"] = q([tut(t) is not None for t in FREMD + GEREDE])
    return o


if __name__ == "__main__":
    neu, alle = "--neu" in sys.argv, []
    for i, p in enumerate(x for x in sys.argv[1:] if x != "--neu"):
        t = elternteil(i)
        alle.append(o := lies(p, t.wb, t if neu else None))
        print(Path(p).stem, json.dumps(o, ensure_ascii=False))
    for k in ("befehl", "grund", "befehl_ding", "gerede"):
        print(f"Mittel {k:12} {sum(o[k] for o in alle) / len(alle):.3f}")
    for v in sorted({v for o in alle for v in o["befehl_verben"]}):
        l = [o["befehl_verben"][v] for o in alle if v in o["befehl_verben"]]
        print(f"Mittel {v:12} {sum(l) / len(l):.3f} ({len(l)})")
