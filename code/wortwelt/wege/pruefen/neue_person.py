"""Hilft Erfahrung mit anderen beim Kennenlernen?  python pruefen/neue_person.py <erste saat> <anzahl> <datei.jsonl> [zug,zug,...]

Kortex lernt erst 10 Nutzer reihum kennen (je 100 Nachrichten), dann einen neuen. Verglichen wird mit einem Kortex ohne Vorleben.
zug: Werte für Wahl.ZUG_ALLE (wie vorsichtig von allen auf Neue geschlossen wird), nur zum Einstellen.
"""
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from uebungschat import ANLASS, HAEUFIG, Nutzer     # noqa: E402
from chat import deuten, stile                      # noqa: E402
from kortex.umgang import Schalter, Umgang          # noqa: E402

BEKANNTE, VORHER, DANACH = 10, 100, 100


def rede(k, u, wer, i, r, zuletzt):
    lage = r.choices(list(HAEUFIG), HAEUFIG.values())[0]
    text, nr = r.choice(ANLASS[lage]), f"{wer}/{i}"
    sicht = deuten.lage(text)
    a = k.empfange({"typ": "anlass", "id": nr, "wer": wer, "lage": sicht, "erlaubt": stile.erlaubt(sicht)})
    z = u.z(lage, a["wahl"], zuletzt)
    zuletzt[:] = (zuletzt + [a["wahl"]])[-2:]
    t, minuten = u.reaktion(z, r)
    wert, sicher = deuten.rueckmeldung(t, minuten, a["wahl"])
    k.empfange({"typ": "rueckmeldung", "id": nr, "wert": wert, "sicher": sicher})
    return z


def lebe(auftrag):
    saat, vorleben, zug = auftrag
    k = Umgang(stile.hallo(), saat, Schalter(nachfragen=False))
    if zug is not None:
        k.wahl.ZUG_ALLE = zug
    if vorleben:
        alle = [(Nutzer(f"{saat}/{j}"), f"b{j}", []) for j in range(BEKANNTE)]
        r = random.Random(f"{saat}/vorher")
        for i in range(VORHER):
            for u, wer, zuletzt in alle:
                rede(k, u, wer, i, r, zuletzt)
    r, u, zuletzt = random.Random(f"{saat}/neu"), Nutzer(saat), []
    zs = [rede(k, u, "neu", i, r, zuletzt) for i in range(DANACH)]
    return {"saat": saat, "variante": f"vorleben{'' if zug is None else zug}" if vorleben else "neugeboren",
            "z_20": sum(zs[:20]) / 20, "z_50": sum(zs[:50]) / 50, "z_100": sum(zs) / DANACH}


if __name__ == "__main__":
    ab, zahl, datei = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    zuege = [float(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else [None]
    with ProcessPoolExecutor() as p:
        werte = list(p.map(lebe, [(s, v, z) for s in range(ab, ab + zahl) for v, z in [(False, None)] + [(True, z) for z in zuege]]))
    Path(datei).write_text("".join(json.dumps(w) + "\n" for w in werte))
    d = {}
    for w in werte:
        d.setdefault(w["variante"], []).append(w)
    for v, ws in d.items():
        print(f"{v:14s}" + "".join(f"  {m} {sum(w[m] for w in ws) / zahl:.3f}" for m in ("z_20", "z_50", "z_100")))
    for v in list(d)[1:]:
        for m in ("z_20", "z_50", "z_100"):
            x, r = [a[m] - b[m] for a, b in zip(d[v], d["neugeboren"])], random.Random(1)
            b = sorted(sum(r.choices(x, k=zahl)) / zahl for _ in range(4000))
            print(f"{v} minus neugeboren {m:6s}{sum(x) / zahl:+.3f} [{b[100]:+.3f}, {b[3899]:+.3f}]")
