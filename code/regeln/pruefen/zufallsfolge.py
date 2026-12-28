"""Echter Fall (Kortex6): Beim Platzieren kam einmal zufällig etwas anderes ins Inventar. Glaubt er danach, Platzieren bringe es ein?
python pruefen/zufallsfolge.py"""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex.bewaehrt import Bewaehrt            # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402

for name in ("ohne Regeln", "bewährt"):
    m = Weltmodell()
    u = m.muster = Bewaehrt() if name == "bewährt" else None
    if u:
        u.sieh({f"holz{i}": {"stoff": "faser", "zahl": i} for i in range(6)} | {"stamm": {"stoff": "faser", "zahl": 9}})

    def tu(ding, dazu, ok):
        vor = {f"hat:{ding}": 5}
        if u:
            u.erlebt(f"platzieren:{ding}", vor, ok, 0)
        m.lerne(f"platzieren:{ding}", vor, {f"hat:{ding}": -1, **dazu} if ok else {}, ok, 20, 0, None)
    for i in range(1, 6):                       # fünf andere Dinge platziert, nie kam etwas dazu
        tu(f"holz{i}", {}, True)
    tu("holz0", {"hat:stamm": 1}, True)
    for n in range(12):
        _, folgen, p, _ = m.erwarte("platzieren:holz0")
        if n in (0, 5, 11):
            print(f"{name}: nach {n} Ablehnungen: bringt Stamm mit {folgen.get('hat:stamm', (0,))[0]:.2f}, Gelingen {p:.2f}")
        tu("holz0", {}, False)
