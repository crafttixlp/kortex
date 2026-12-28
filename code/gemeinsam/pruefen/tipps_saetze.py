"""Der Ratgeber aus tipps_messen.py redet Deutsch: Aus einem Rat wird ein Satz, den post/tipps_lesen.py wieder verstehen muss."""
import json
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
ORT = next(o for o in (HIER, HIER.parent / "uebersetzer") if (o / "woerter").is_dir())
sys.path[:0] = [str(HIER), str(ORT)]
from post.tipps_lesen import Leser              # noqa: E402
from uebersetzer import Uebersetzer, Woerterbuch        # noqa: E402

SAETZE = {"lass": ["lass das", "das geht nicht", "Vergiss es.", "hör auf damit"], "spaeter": ["versuch es später nochmal", "warte noch ein bisschen"],
          "braucht": ["du brauchst zuerst {}", "Ohne {} geht das nicht.", "dir fehlt {}", "das geht nur mit {}"], "probier": ["versuch es weiter", "gib nicht auf"]}


def leser():
    return Leser(Uebersetzer(Woerterbuch([ORT / "woerter/minecraft.json"])), json.loads((ORT / "woerter/gegenstaende.json").read_text("utf-8")))


class Ratgeber:
    def __init__(self, z):
        self.z, self.leser = z, leser()

    def __call__(self, g, tipp):
        w = self.leser.w
        dinge = [w.wort(k[4:]).sag(2, n) for k, n in tipp["braucht"].items() if k.startswith("hat:")] + [
            "neben " + w.wort(k[5:]).sag(1) for k in tipp["braucht"] if k.startswith("nahe:")]
        satz = self.z.choice(SAETZE[tipp["rat"]]).format(" und ".join(dinge).replace("„", "").replace("“", ""))
        gelesen = self.leser.lies(satz, tipp["handlung"], g)
        return gelesen and {**gelesen, "nr": tipp["nr"]}


if __name__ == "__main__":                      # python pruefen/tipps_saetze.py <saetze.json>: wie viele Antworten versteht er richtig?
    class G:
        lage = {"hat:oak_log": 1}
        bekannt = {"block": {"stone", "iron_ore", "obsidian", "water", "oak_log"}, "wesen": {"salmon", "cow", "player"}, "gegenstand": {"oak_log", "dirt", "stick"}}
        entdeckt = {}
        faehig = {**{v: {"art": a} for v, a in (("abbauen", "block"), ("angreifen", "wesen"), ("gehe_zu", "ort"), ("herstellen", "gegenstand"),
                                                ("essen", "gegenstand"), ("platzieren", "gegenstand"))}, "erkunden": None, "schlafen": None, "angeln": None}
    le, zahl = leser(), {}
    for x in json.loads(Path(sys.argv[1]).read_text("utf-8")):
        t = le.lies(x["text"], x["handlung"], G)
        dinge = {k.partition(":")[2] for k in t["braucht"]} | {t["handlung"].partition(":")[2]} if t else set()
        richtig = t is None if x["rat"] == "nichts" else bool(t) and t["rat"] == x["rat"] and (not x["ding"] or x["ding"] in dinge)
        art = "richtig" if richtig else "falsch" if t else "nicht verstanden"
        zahl[art] = zahl.get(art, 0) + 1
        if not richtig:
            print(f"{art}: {x['handlung']} | {x['text']} | gemeint {x['rat']} {x['ding']} | gelesen {t and (t['handlung'], t['rat'], t['braucht'])}")
    print(zahl)
