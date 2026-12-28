"""Vorschlag für stube.py: fragen, erzählen, seine Fragen beantworten. z ist ein Plauderheim, g hat den Schalter gespraech.
Nur die Ereignisse, keine Knöpfe. hoere, erlebe, schoen, worte_aus und lage sind die aus stube.py."""


def frage(text, blick=""):
    """"Wo ist der Ball?" -> seine Antwort. blick: worauf der Mensch dabei zeigt"""
    global gefragt
    schweige()
    w = worte_aus(text)
    z.ereignisse = []
    z.t += 20
    z.sage(" ".join(w), "frage", an="ich", **({"blick": blick} if blick in z.ort else {}))
    erlebe(z.ereignisse)
    G = g.gespraech
    a = G.antworte()
    gefragt = {"blick": blick}
    return {"art": "antwort", "text": schoen(a) if a else "", "denkt an": G.eben and G.eben["inhalt"].get("ding"), "lage": lage()}


def werte(gut, richtig=""):
    """Der Mensch sagt, ob die Antwort stimmte, und wenn er mag, wie sie hätte lauten sollen"""
    z.ereignisse = []
    z.t += 20
    if gut:
        z.sage("genau", "lob")
    else:
        z.sage("nein", "tadel")
        if richtig:
            z.sage(" ".join(worte_aus(richtig)), "antwort", an="ich", fuer="ich", **({"blick": gefragt["blick"]} if gefragt["blick"] in z.ort else {}))
    erlebe(z.ereignisse)


def erzaehle(text, blick=""):
    """"Ich habe dich gemacht." Davon weiß er selbst nichts, also merkt er es sich als gehört"""
    hoere(" ".join(worte_aus(text)), "erzaehlen", **({"blick": blick} if blick in z.ort else {}))


def antworte_ihm(text, blick):
    """Er hat selbst gefragt (schritt() liefert dann v == "rede", a = {"worte", "blick"}). blick: wonach er gefragt hat"""
    hoere(" ".join(worte_aus(text)), "antwort", an="ich", blick=blick)
