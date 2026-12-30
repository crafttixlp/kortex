"""Ballast: Ist kaum noch Platz, gibt es her, was ihm am wenigsten nützt.

Der Körper meldet eine Fähigkeit mit "hilft": ["platz"] und in "geht", was er dafür anbietet; leer heißt, es ist genug Platz.
Was etwas nützt, folgt nur aus Erfahrung und aus "braucht": Wozu kommt man damit, auch über mehrere Schritte?
"""
PLATZ = "platz"
GEHABT = 0.2            # so viel zählt, wozu man damit kommt, wenn es das schon einmal hatte


def verb(instinkt):
    return next((v for v, hilft in instinkt.items() if PLATZ in hilft), None)


def nutzen(modell, gehabt):
    """-> (funktion ding -> wie viel sich damit erreichen lässt, {ding: größte Menge, die etwas auf einmal braucht})"""
    fuehrt, menge = {}, {}
    for h in modell.bedarf.keys() | modell.wissen.keys():
        voraus, folgen, _, _ = modell.erwarte(h)
        ziele = {k[4:] if k.startswith("hat:") else k for k in folgen if k.startswith(("hat:", "in:", "besiegt:"))}
        if not folgen and h in modell.bedarf:   # weiß noch nicht, was dabei herauskommt: Dann zählt die Möglichkeit
            ziele = {h}
        for k, n in voraus.items():
            if k.startswith("hat:"):
                fuehrt.setdefault(k[4:], set()).update(ziele - {k[4:]})
                menge[k[4:]] = max(menge.get(k[4:], 1), n)

    def wert(ding):
        da, offen = {ding}, [ding]
        while offen:
            for z in fuehrt.get(offen.pop(), ()):
                if z not in da:
                    da.add(z)
                    offen.append(z)
        return sum(GEHABT if z in gehabt else 1.0 for z in da - {ding})
    return wert, menge


def waehle(angebot, lage, modell, gehabt, tabu=()):
    """-> (ding, wert) mit dem kleinsten Nutzen; viel Vorrat davon macht es entbehrlicher. None, wenn alles gebraucht wird."""
    wert, menge = nutzen(modell, gehabt)
    moeglich = [(wert(x) / (1 + lage.get("hat:" + x, 0) / menge.get(x, 1)), x) for x in angebot if x not in tabu]
    if not moeglich:
        return None
    v, x = min(moeglich)
    return x, v
