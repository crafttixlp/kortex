"""Was ihn beschäftigt: macht aus einem Erlebnis Gedanken, von denen er erzählen könnte. Nur Fakten, nichts erfunden.

Jeder Gedanke: art, worueber (gegen Wiederholung), wichtig 0..1 und die Felder für den Übersetzer.
"""


def _mehr(n, halb):
    """0..1, wächst mit n und ist bei `halb` auf der Hälfte"""
    return 1 - 0.5 ** (n / halb)


class Beobachter:
    def __init__(self, g):
        self.g = g
        self.gedacht = g.strom.n if g.strom else 0
        self.personen = len(g.bekannte.fakten()) if g.bekannte else 0
        self.gefahr = {h for h, w in g.modell.wissen.items() if w.risiko(1) >= 0.25}
        self.kennt = {f["wer"] for f in g.bekannte.fakten()} if g.bekannte else set()

    def nach(self, handlung, ok, ereignisse):
        """Nach erlebe()"""
        g, o = self.g, []
        w = g.modell.wissen.get(handlung)
        tot = any(x["art"] == "tod" for x in ereignisse)
        neu = []
        if g.strom:
            n, self.gedacht = g.strom.n - self.gedacht, g.strom.n
            neu = list(g.strom.spur)[-n:] if n > 0 else []
        if tot:
            o.append({"art": "tod", "worueber": "tod", "wichtig": 0.75, "handlung": handlung})
        elif ok and w and len(w.gut) == 1:      # zum ersten Mal: je länger der Weg dahin, desto wichtiger
            o.append({"art": "geschafft", "worueber": handlung, "wichtig": 0.35 + 0.6 * _mehr(w.fehler, 5),
                      "handlung": handlung, "versuche": w.fehler + 1})
        for x in neu:                           # woran er lange scheitert und wozu ihm nichts mehr einfällt
            if x["art"] == "ratlos" and (r := g.modell.wissen.get(x["handlung"])) and r.fehler >= 5 and not r.gut:
                o.append({"art": "ratlos", "worueber": "frage:" + x["handlung"], "wichtig": 0.35 + 0.45 * _mehr(r.fehler - 5, 6),
                          "handlung": x["handlung"], "versuche": r.fehler})
        if w and handlung not in self.gefahr and w.risiko(1) >= 0.25:
            self.gefahr.add(handlung)
            o.append({"art": "gefahr", "worueber": "gefahr:" + handlung, "wichtig": 0.6, "handlung": handlung})
        if g.bekannte:
            alle = g.bekannte.fakten()
            for f in [f for f in alle if f["nr"] >= g.nr - 1] if alle else []:
                if f["was"] in ("geschenkt", "geschlagen", "gegeben"):
                    erste = f["wer"] not in self.kennt
                    self.kennt.add(f["wer"])
                    o.append({"art": "person", "worueber": f"{f['was']}:{f['wer']}", "wichtig": 0.8 if erste else 0.6,
                              "wer": f["wer"], "was": f["was"], "ding": f.get("ding")})
        return o
