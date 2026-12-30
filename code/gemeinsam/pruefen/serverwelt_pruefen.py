"""Prüft die Serverwelt einmal gegen die Prüfhälfte des Servers (Hürde in HUERDEN.md).
python pruefen/serverwelt_pruefen.py <server-stand> <erste saat> <anzahl> <ausgabe.json>
"""
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from server_profil import haelften, lies, zusammen     # noqa: E402
from serverwelt_messen import viele     # noqa: E402


def werte(p, faehig, ursachen):
    return {"tode_je_1000": p["tode_je_1000"], "stufen": p["stufen"], **{f"gelingt {f}": p["faehigkeiten"].get(f, {}).get("gelingt", 0) for f in faehig},
            **{f"tod {u}": p["ursachen_je_1000"].get(u, 0) for u in ursachen}}


def urteile(welt, leben, mal=4000):
    """-> ([(maß, Welt, Server, unten, oben)], {punkt: (streng, mit Zufall)})"""
    s = zusammen(leben)
    faehig, ursachen = list(s["faehigkeiten"])[:5], [u for u in s["ursachen_je_1000"] if u not in ("unbekannt", "sonst")][:4]
    w, b, r = werte(welt, faehig, ursachen), werte(s, faehig, ursachen), random.Random(1)
    proben = [werte(zusammen(r.choices(leben, k=len(leben))), faehig, ursachen) for _ in range(mal)]
    spanne = {k: (x := sorted(p[k] for p in proben)) and (x[int(0.025 * mal)], x[int(0.975 * mal) - 1]) for k in b}

    def drin(k):
        return spanne[k][0] <= w[k] <= spanne[k][1]
    a = abs(w["tode_je_1000"] / b["tode_je_1000"] - 1) <= 0.25
    folge = list(welt["ursachen_je_1000"])[:3] == list(s["ursachen_je_1000"])[:3]
    quote = {f: abs(w[f"gelingt {f}"] - b[f"gelingt {f}"]) <= 10 for f in faehig}
    st = abs(w["stufen"] - b["stufen"]) <= 0.5
    return [(k, w[k], b[k], *spanne[k]) for k in b], {"1 Tode": (a, a or drin("tode_je_1000")), "2 Ursachen": (folge, folge or all(drin(f"tod {u}") for u in ursachen)),
                                                     "3 Erfolgsquoten": (all(quote.values()), all(quote[f] or drin(f"gelingt {f}") for f in faehig)), "4 Stufen": (st, st or drin("stufen"))}


if __name__ == "__main__":
    ab, n = int(sys.argv[2]), int(sys.argv[3])
    einstellen, pruefen = (lies(x) for x in haelften(sys.argv[1]))
    welt = zusammen(viele(range(ab, ab + n)))
    zeilen, punkte = urteile(welt, pruefen)
    for k, w, s, u, o in zeilen:
        print(f"{k:22s} Welt {w:6.2f}  Server {s:6.2f} [{u:.2f}, {o:.2f}]")
    print("Reihenfolge Welt:", list(welt["ursachen_je_1000"])[:4], "Server:", list(zusammen(pruefen)["ursachen_je_1000"])[:4])
    for k, (streng, zufall) in punkte.items():
        print(f"{k:16s} streng {'ja' if streng else 'NEIN'}, mit Zufall {'ja' if zufall else 'NEIN'}")
    Path(sys.argv[4]).write_text(json.dumps({"saaten": [ab, ab + n - 1], "zeilen": zeilen, "punkte": punkte, "welt": welt, "server_einstellen": zusammen(einstellen), "server_pruefen": zusammen(pruefen)}, indent=1, ensure_ascii=False) + "\n", "utf-8")
