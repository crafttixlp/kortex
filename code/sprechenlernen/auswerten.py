"""python auswerten.py <werte.jsonl>    Spannen über die Prüfsätze (je Satz das Mittel aller Leben), 95 %"""
import json
import random
import sys

r = [json.loads(z) for z in open(sys.argv[1])]
neu, r = r[0]["neu"], r[1:]
WER = [("lehrer", m) for m in (100, 300, 1000, 3000)] + [("muster", 3000), ("zaehlen", 3000), ("schueler2", 3000), ("schueler3", 3000)]


def saetze(wer, m, was):
    v = [x["verstehen"] for x in r if x["wer"] == wer and x["menge"] == m]
    n = len(v[0]["lage"])
    if was in ("lage", "ding"):
        return [None if v[0][was][i] is None else sum(x[was][i] for x in v) / len(v) for i in range(n)]
    nur = {"beides": (0, 1), "beides neu": (1,), "beides bekannt": (0,)}[was]
    return [None if v[0]["ding"][i] is None or neu[i] not in nur else sum(x["ding"][i] * x["lage"][i] for x in v) / len(v) for i in range(n)]


def spanne(a, b=None):
    d, rng = [x - (y if b else 0) for x, y in zip(a, b or a) if x is not None], random.Random(1)
    s = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(4000))
    return sum(d) / len(d), s[100], s[3899]


def spricht(wer, m, was):
    v = [x["sprechen"][was] for x in r if x["wer"] == wer and x["menge"] == m]
    return sum(v) / len(v)


t = lambda s: f"{100 * s[0]:.0f} % [{100 * s[1]:.0f}, {100 * s[2]:.0f}]"
if __name__ != "__main__":
    WER = []
print(f"{len(neu)} Prüfsätze, {len({x['saat'] for x in r})} Leben")
for wer, m in WER:
    print(f"{wer:10s}{m:5d}  versteht: " + "  ".join(f"{w} {t(spanne(saetze(wer, m, w)))}" for w in ("lage", "ding", "beides bekannt", "beides neu")) +
          "  | spricht verständlich: " + "  ".join(f"{w} {100 * spricht(wer, m, w):.0f} %" for w in ("ding", "lage", "beides_neu")))
if __name__ == "__main__":
    L = ("lehrer", 3000)
    h = lambda nr, gut, text: print(f"{nr}. {'gehalten' if gut else 'VERFEHLT'}: {text}")
    a = spanne(saetze(*L, "lage"), saetze("muster", 3000, "lage"))
    h(1, a[0] >= .10 and a[1] > 0, f"Lage, Lehrer minus feste Muster {t(a)}")
    a, b = spanne(saetze(*L, "lage")), spanne(saetze(*L, "ding"))
    h(2, a[0] >= .65 and b[0] >= .85, f"Lage {t(a)}, Ding {t(b)}")
    a = spanne(saetze(*L, "beides neu"))
    h(3, a[0] >= .5, f"nie gehörte Verbindungen {t(a)}")
    a, b = spricht(*L, "ding"), spricht(*L, "lage")
    h(4, min(a, b) >= .9, f"spricht verständlich: Ding {a:.0%}, Lage {b:.0%}")
    a, b, c = spricht("schueler2", 3000, "ding"), spricht("schueler2", 3000, "lage"), spanne(saetze("schueler2", 3000, "beides"))[0] / spanne(saetze(*L, "beides"))[0]
    h(5, min(a, b) >= .8 and c >= .7, f"zweiter Kortex: spricht Ding {a:.0%}, Lage {b:.0%}; versteht {c:.0%} von dem, was der erste versteht")
    a = spanne(saetze(*L, "ding"), saetze("zaehlen", 3000, "ding"))
    h(6, a[1] > 0, f"Ding, Werben minus Mitzählen {t(a)}")
