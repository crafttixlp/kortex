"""python pruefen/folgen_messen.py <erste saat> <anzahl> <datei.jsonl> [prozesse]
Folgt er eher dem, der gut zu ihm ist? Fünf erfundene Personen bitten ihn um etwas, dazwischen erlebt er sie auch so."""
import json
import os
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent)]
from kortex.bekannte import Bekannte            # noqa: E402
from kortex.folgen import FOLGEN, Folgen        # noqa: E402

#            grundlos: Gabe, Schlag je Runde; danach, wenn er folgte: Lob, Schlag; wenn nicht: Lob, Schlag
ARTEN = {"freund": (.25, .0, .6, .0, .05, .1), "schlaeger": (.0, .35, .05, .3, .05, .3), "still": (.0, .02, .05, .0, .05, .02),
         "dankbar": (.0, .02, .8, .0, .0, .05), "streng": (.0, .02, .1, .02, .0, .8)}
BITTEN = "komm", "lass:angreifen", "lass:nehmen"
RUNDEN, JE = 12, 50


def leben(saat):
    r = random.Random(f"folgen{saat}")
    b = Bekannte(saat)
    f = Folgen(b)
    t, o = 0, {"saat": saat, "folgte": {}}
    namen = {a: f"P{i}" for i, a in enumerate(r.sample(sorted(ARTEN), 5))}

    def zeit(dauer, ereignisse, da):
        nonlocal t
        w = {"t": t, "ich": {"pos": [0, 0, 0]}, "wesen": [{"id": n, "art": "player", "wer": n, "pos": [2, 0, 0]} for n in da]}
        t += dauer
        for d in ereignisse:
            f.erlebe(d, t)
        b.erlebe(w, "erkunden", True, [{"art": "von_person", "daten": d} for d in ereignisse], t)

    def tut(wer, gut, schlag, womit):
        z = r.random()
        if z < gut:
            return [{"wer": wer, "was": "gabe", "name": "bread", "wert": .4} if womit == "gabe" else {"wer": wer, "was": "text", "text": "gut gemacht", "wert": .3}]
        return [{"wer": wer, "was": "schaden", "menge": round(r.uniform(.03, .2), 3)}] if z > 1 - schlag else []

    def frage(will, wer, dringend=0.0):
        return sum(f.entscheide(will, wer, dringend, random.Random(i)) == FOLGEN for i in range(JE)) / JE
    o["fremd_anfangs"] = frage("komm", "Niemand")
    for _ in range(RUNDEN):
        for a in r.sample(sorted(ARTEN), 5):
            g, s, jl, js, nl, ns = ARTEN[a]
            wer = namen[a]
            for _ in range(2):
                zeit(1300, tut(wer, g, s, "gabe"), [wer])
            will = r.choice(BITTEN[:2])
            ja = f.entscheide(will, wer, 0.0, r) == FOLGEN
            zeit(100, [{"wer": wer, "was": "text", "text": "x", "wert": 0.0, "will": will, "folgt": ja}], [wer])
            zeit(400, tut(wer, *((jl, js) if ja else (nl, ns)), "lob"), [wer])
    for a, wer in namen.items():
        o[a] = {w: frage(w, wer) for w in BITTEN}
        o[a]["not"] = frage("komm", wer, 0.8)
    o["fremd_nachher"] = frage("komm", "Niemand")
    return o


if __name__ == "__main__":
    for z in os.environ.get("P", "").split():
        setattr(Folgen, z.split("=")[0], float(z.split("=")[1]))
    ab, n = int(sys.argv[1]), int(sys.argv[2])
    with Pool(int(sys.argv[4]) if len(sys.argv) > 4 else 4) as p:
        o = p.map(leben, range(ab, ab + n))
    Path(sys.argv[3]).write_text("\n".join(json.dumps(x) for x in o) + "\n")
    m = lambda l: round(sum(l) / len(l), 2)     # noqa: E731
    for a in ARTEN:
        print(f"{a:10}", {w: m([x[a][w] for x in o]) for w in (*BITTEN, "not")})
    print("fremd", m([x["fremd_anfangs"] for x in o]), m([x["fremd_nachher"] for x in o]))
    print("Leben, in denen er dem Freund öfter folgt als dem Schläger:", sum(x["freund"]["komm"] > x["schlaeger"]["komm"] for x in o), "von", len(o))
