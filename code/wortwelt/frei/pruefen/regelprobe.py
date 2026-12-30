"""python pruefen/regelprobe.py   Wie oft wird eine Regel zu Recht oder zu Unrecht übernommen? Alte Grenze (Stammtisch) gegen neue."""
import random
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent)]
from kortex.probe import Probe      # noqa: E402


def alt(wirkung, r):
    s = {True: [], False: []}
    while min(map(len, s.values())) < 7:
        mit = r.random() < .5
        s[mit].append(r.gauss(wirkung * mit, .35))
    return sum(s[True]) / len(s[True]) - sum(s[False]) / len(s[False]) > .04, len(s[True]) + len(s[False])


def neu(wirkung, r):
    p, n = Probe("x"), 0
    while p.urteil() is None:
        mit, n = r.random() < .5, n + 1
        p.lerne(mit, r.gauss(wirkung * mit, .35))
    return p.urteil(), n


if __name__ == "__main__":
    print("Wirkung  Verfahren  übernommen  Antworten bis zum Urteil")
    for wirkung in (-.1, 0, .1, .2, .3):
        for name, f in (("alt", alt), ("neu", neu)):
            r = random.Random(30000)
            w = [f(wirkung, r) for _ in range(4000)]
            print(f"{wirkung:+7.1f}  {name:9s}  {100 * sum(x for x, _ in w) / 4000:9.1f}%  {sum(n for _, n in w) / 4000:8.0f}")
