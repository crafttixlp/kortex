"""Rechnet das Panel das Mögen genauso wie Kortex selbst?   python -m pruefen.vergleich_leute TAGEBUCH.db ORDNER-MIT-kortex"""
import json
import sqlite3
import sys

sys.path.insert(0, sys.argv[2])
from kortex.bekannte import Bekannte  # noqa: E402
from kortex.bitten import Bitten  # noqa: E402
from kortex.folgen import Folgen  # noqa: E402

from panel import leute  # noqa: E402

echt, b = Bekannte(), leute.neu()
bitten, folgen, davor = Bitten(), Folgen(echt), ""
groesste, wo, n = 0.0, None, 0
for nr, s in sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True).execute("SELECT nr, daten FROM erlebnis ORDER BY nr"):
    e = json.loads(s)
    w, h, t = e["vor"], e["handlung"], e["nach"]["t"]
    geschont = bitten.geschont(w)
    bitten.erlebe(w, h, e["ereignisse"], e["nach"], davor)
    for x in e["ereignisse"]:
        if x["art"] == "von_person":
            folgen.erlebe(x["daten"], t)
    for wer in {x["daten"]["wer"] for x in e["ereignisse"] if x["art"] == "von_person" and x["daten"]["was"] == "schaden"}:
        if folgen.neigung("lass:angreifen", wer)[0] < 0:                # wie Gehirn._ueberdenke
            bitten.schont = {k: v for k, v in bitten.schont.items() if v != wer}
    davor = h
    echt.erlebe(w, h, bool(e["ergebnis"]["ok"]) and not any(x["art"] == "tod" for x in e["ereignisse"]), e["ereignisse"], t, nr, geschont)
    leute.erlebe(b, e, None, 0)
    n += 1
    for wer in b["leute"]:
        d = abs(folgen.mag(wer) - leute.mag(b, wer))
        if d > groesste:
            groesste, wo = d, (nr, wer)
print(f"{n} Erlebnisse, größter Unterschied {groesste:.4f} bei {wo}")
for p in leute.fuer_seite(b, lambda x: x.startswith("Kortex"))[0]:
    print(p["wer"], p["mag"], round(folgen.mag(p["wer"]), 2), p["zahl"])
