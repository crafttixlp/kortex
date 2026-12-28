"""Mitlesen: holt aus einem lebenden Kortex heraus, was er gerade denkt. Verändert ihn nicht.

Das sind Vorhaben, Erlebnisse, neue Regeln und Gefahren, dazu der Gedankenstrom, falls der Kern einen hat.
"""
import re

_WARUM = re.compile(r"^(?P<art>[^:]+): (?P<x>.+?)(?: \(\d+\.\d+\))?(?: über (?P<kette>.+))?$")


class Mitleser:
    def __init__(self, gehirn):
        self.g, self.regeln, self.gefahr = gehirn, {}, {}
        self.gelesen = 0                        # so viele Gedanken des Stroms sind schon gezeigt
        self.offen, self.ratlos = {}, set()     # angefangenes Grübeln je Handlung; wo er schon einmal nicht weiterkam

    def strom(self):
        """Neue Gedanken des Stroms. Leere Einfälle fehlen, ergebnisloses Grübeln über dasselbe kommt nur einmal."""
        s = getattr(self.g, "strom", None)
        if s is None:
            return []
        neu, self.gelesen = s.n - self.gelesen, s.n
        letzte = list(s.spur)[-neu:] if neu else []
        o = []
        for x in map(dict, letzte):
            h = x.get("handlung")
            if x["art"] == "wieso":
                self.offen[h] = [x]
            elif x["art"] == "erinnerung":
                self.offen.setdefault(h, []).append(x)
            elif x["art"] in ("vermutung", "ratlos"):
                vorher = self.offen.pop(h, [])
                if x["art"] == "vermutung" or h not in self.ratlos:
                    o += [*vorher, x]
                if x["art"] == "ratlos":
                    self.ratlos.add(h)
            elif x["art"] != "jetzt" and (x["art"] != "einfall" or x.get("wozu")):
                o.append(x)
        return o

    def vorhaben(self, handlung):
        """Nach entscheide(): Was hat er vor und warum?"""
        m = _WARUM.match(self.g.warum)
        if not m:
            return {"art": "vorhaben", "schritte": [handlung]}
        schritte = m["kette"].split(" < ")[::-1] if m["kette"] else []
        if handlung not in schritte:            # er prüft gerade, ob es auch ohne eine Voraussetzung geht
            schritte = [handlung]
        if m["art"] not in ("neugier", "vermutung", "tipp"):
            menge = next((n for f, n in self.g.fernziele if f == m["x"]), 1)
            return {"art": "vorhaben", "ziel": m["x"], "menge": menge, "schritte": schritte}
        if m["x"].startswith("hat:"):
            return {"art": "vorhaben", "ziel": m["x"], "schritte": schritte}
        return {"art": "vorhaben", "ausprobieren": m["x"], "schritte": schritte, **({"vermutet": True} if m["art"] == "vermutung" else {})}

    def erlebnis(self, vorher, handlung, ok, ereignisse=()):
        """Nach erlebe(): Was ist passiert, und was hat er daraus gelernt? vorher: Lage davor"""
        lage = self.g.lage
        d = {k: lage.get(k, 0) - vorher.get(k, 0) for k in {**vorher, **lage} if lage.get(k, 0) != vorher.get(k, 0)}
        tod = any(x["art"] == "tod" for x in ereignisse)
        yield {"art": "erlebnis", "handlung": handlung, "ok": ok and not tod, "tod": tod,
               "aenderung": {k: n for k, n in d.items() if k.startswith("hat:") or k == "leben"}}
        w = self.g.modell.wissen.get(handlung)
        if w is None:
            return
        if w.gut:
            r = {"braucht": dict(w.voraus), "bringt": {k: n for k, (p, n) in w.folgen.items() if p >= 0.5 and (k != "nacht")}}
            kern = {k: sorted(v) for k, v in r.items()}
            if (r["braucht"] or r["bringt"]) and self.regeln.get(handlung) != kern:
                self.regeln[handlung] = kern
                yield {"art": "regel", "handlung": handlung, **r, "sicher": len(w.gut) / (len(w.gut) + 1)}
        risiko = w.risiko(self.g.lage.get("leben", 1))
        if risiko >= 0.25 and not self.gefahr.get(handlung):
            yield {"art": "gefahr", "handlung": handlung, "risiko": risiko}
        self.gefahr[handlung] = risiko >= 0.25
