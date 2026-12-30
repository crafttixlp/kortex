"""Nachfragen, wenn er nicht sicher ist, von wem oder was ein Satz handelt: "Stimmt das: Dein Bruder wohnt in Graz?"

Vorgegeben ist nur der Bau der Frage. Die Antwort ("jo", "ne mein vater", "klagenfurt inzwischen") liest ein kleines Netz, das aus
beschrifteten Antworten gelernt hat (rueckfrage_ueben.py): Ist das ja, nein, eine Berichtigung oder etwas anderes, und welches Wort
nennt die richtige Person oder das richtige Ding? Das Wortgefühl kommt aus wer.py.
"""
import re
from pathlib import Path

from .rat import FRAGE
from .wer import SPRECHER, stuecke, weich

ARTEN = ("ja", "berichtigt", "nein", "anderes")
JA = {"ja", "jo", "jap", "jep", "jup", "joa", "jop", "genau", "richtig", "stimmt", "passt", "eh", "klar", "yes", "yep", "sicher", "freilich", "jawohl", "ok"}
NEIN = {"nein", "ne", "nö", "nee", "na", "naa", "nope", "no", "falsch", "nicht", "ned", "net", "nix", "nie", "quatsch", "nimmer", "nimma"}
ICH = {"ich", "i", "mir", "mi", "mich", "ma"}
BILD = {"👍": "ja", "✅": "ja", "👌": "ja", "✔": "ja", "👎": "nein", "❌": "nein", "🙅": "nein"}
VORSATZ = re.compile(r"^\W*(?:(?:ja+|jo+|joa|jap|jep|jup|genau|richtig|stimmt|passt|eh|klar)\b[\s,.!]*)*(?:(?:und|aber)\b\s*)?", re.I)      # vor dem, was nach dem Ja noch kommt
MEIN = {"mein": "dein", "mei": "dein", "meinen": "dein", "meinem": "dein", "mein'": "dein", "meine": "deine", "meiner": "deine", "mene": "deine", "dein": "mein", "deine": "meine"}
VOR = {"der", "die", "da", "ein", "eine", "unser", "unsere", "sein", "seine", "ihr", "ihre"}
DAZU = {"ein", "eine", "einen", "an", "a", "am", "kein", "keine", "keinen", "ka", "kan", "zwei", "drei", "vier", "viele", "bei", "beim", "auf", "im", "in", "neben"}


def _dazu(text, wort, erlaubt):
    """Das kleine Wort direkt vor wort, wenn es dazugehört"""
    st = [x[0] for x in stuecke(text)]
    i = st.index(wort) if wort in st else 0
    return st[i - 1] if i and st[i - 1] in erlaubt else ""


def teile(f, text, wort=str, ich=False):
    """Vermuteter Fakt -> (Subjekt, Verb, Rest). ich: aus Sicht dessen, der es erzählt hat ("mein bruder"), sonst "dein Bruder"."""
    p, b, was = f[:3]
    b, nicht = b.removesuffix("_nicht"), b.endswith("_nicht")
    selbst = p == SPRECHER
    if selbst:
        subjekt = "ich" if ich else "du"
    else:
        vor = _dazu(text, p, MEIN.keys() | VOR)
        subjekt = f"{vor if ich or vor not in MEIN else MEIN[vor]} {wort(p)}".strip()
    n = (0 if ich else 1) if selbst else 2
    verb = {"mag": ("mag", "magst", "mag"), "macht": ("mache", "machst", "macht"), "hat": ("habe", "hast", "hat"), "ist": ("bin", "bist", "ist"), "will": ("will", "willst", "will"),
            "wohnt": ("wohne", "wohnst", "wohnt"), "heisst": ("heiße", "heißt", "heißt"), "alter": ("bin", "bist", "ist")}[b][n]
    vor, x = _dazu(text, was, DAZU), was if b == "ist" else wort(was)
    if b == "hat":
        x, nicht = f"{vor} {x}".strip() if vor not in ("bei", "beim", "auf", "im", "in", "neben", "am") else x, nicht and not vor.startswith("k")
    elif b == "wohnt":
        x = f"{vor if vor in ('bei', 'beim', 'auf', 'am', 'im', 'neben') else 'in'} {x}"
    elif b == "macht":
        x, nicht = f"{'nichts' if nicht else 'etwas'} mit {x}", False
    elif b == "alter":
        x = f"{'nicht ' if nicht else ''}{x} Jahre alt"
        nicht = False
    return subjekt, verb, f"{x}{' nicht' if nicht else ''}"


def aussage(f, text, wort):
    s = " ".join(teile(f, text, wort))
    return s[0].upper() + s[1:]


def frage(f, text, wort):
    return f"Stimmt das: {aussage(f, text, wort)}?"


def worte(text):
    return [BILD.get(x, x.lower()) for x in re.findall(r"[\w'&-]+|[^\w\s\ufe0f]", text)]


class Antwort:
    SICHER = 0.7        # so sicher muss er sein, sonst merkt er sich nichts

    def __init__(self, wer, d):
        self.wer = wer
        self.netze = [{k[2:]: d[k].astype("float32") for k in d if k.startswith(f"{n}/")} for n in range(int(d["netze"]))]

    @classmethod
    def lade(cls, wer, pfad=None):
        p = Path(pfad or Path(__file__).with_name("rueckfrage.npz"))
        if not wer or not p.exists():
            return None
        import numpy as np
        with np.load(p) as z:
            return cls(wer, {k: z[k] for k in z.files})

    def eingang(self, satz, vermutet, antwort):
        """-> (Zahlen je Wort, Stelle des ersten Worts der Antwort, Wörter der Antwort). Stelle 0 steht für den Sprecher und für die ganze Antwort"""
        import numpy as np
        a, b = [x[0] for x in stuecke(satz)][-40:], worte(antwort)[:40]
        v = self.wer._eingang([(x, 0, False) for x in [*a, ".", *b]])
        n = self.wer.netze[0]
        h = self.wer._merkmale(n, v)[0]             # was er beim Lesen von Sätzen schon gelernt hat: wer eine Person ist und was ein Ding
        m = np.zeros((len(v), 7), "float32")
        m[0, 0] = vermutet[0] == SPRECHER
        for i, x in enumerate([*a, ".", *b], 1):
            m[i] = x == vermutet[0], x == vermutet[2], i > len(a) + 1, i > len(a) + 1 and x in a, vermutet[1].endswith("_nicht"), x in JA, x in NEIN
        return np.concatenate([v, h * 0.5, weich(h @ n["r.weight"].T + n["r.bias"]), m], 1), len(a) + 2, b

    def deute(self, antwort, f, satz):
        """-> ("ja", None) | ("nein", berichtigter Fakt oder None) | None: das ist keine Antwort auf seine Frage"""
        import numpy as np
        v, ab, b = self.eingang(satz, f, antwort)
        if not b:
            return None
        art, rolle = 0, 0
        for n in self.netze:
            x = np.tanh(v @ n["ein.weight"].T + n["ein.bias"])
            for s in ("l0", "l1"):
                x = np.concatenate([self.wer._lies(n, x, s), self.wer._lies(n, x[::-1], s + "_reverse")[::-1]], 1)
            o = x @ n["o.weight"].T + n["o.bias"]
            art, rolle = art + weich(x[ab:].max(0) @ n["k.weight"].T + n["k.bias"]) / len(self.netze), rolle + weich(o[ab:]) / len(self.netze)
        was = ARTEN[int(art.argmax())]
        if art.max() < self.SICHER or was == "anderes" or was == "nein" and FRAGE.search(antwort):
            return None                             # nicht klar, ob das überhaupt eine Antwort ist: lieber weiterreden als etwas annehmen
        if was != "berichtigt":
            return was, None
        neu = [f[0], f[1], f[2]]
        for stelle, k in ((0, 1), (2, 2)):
            i = int(rolle[:, k].argmax())
            if rolle[i, k] >= self.SICHER and re.search(r"\w", b[i]):
                neu[stelle] = SPRECHER if k == 1 and b[i] in ICH else b[i]
        return "nein", tuple(neu) if tuple(neu) != tuple(f[:3]) else None
