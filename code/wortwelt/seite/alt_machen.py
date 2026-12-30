"""Zahlen eines ausgelieferten Standes, damit beim nächsten Umzug nur Beigebrachtes dazukommt.   python alt_machen.py <kortex.pkl> <altN.b64>"""
import base64, pickle, sys
from pathlib import Path
hier = Path(__file__).resolve().parent
sys.path[:0] = [str(hier.parent / "heim5"), str(hier.parent / "heim5/welt"), str(hier)]
import stube
g, z = pickle.loads(Path(sys.argv[1]).read_bytes())
a, b = (pickle.loads(base64.b64decode((hier / "alt4.b64").read_text())))[:2]
W, G = g.worte, g.gespraech
t = {k: getattr(W, k) for k in a}, {k: getattr(W.sprechen, k) for k in b}, {"nr": G.nr, "tafeln": stube.tafeln(G),
     "sinne": {k: {"kraft": x.kraft, "mal": x.mal} for k in ("wegsinn", "tatsinn", "wersinn", "zahlsinn") if (x := getattr(W, k, None))},
     "zahlen": {"nach": G.zahlen.nach, "kraft": G.zahlen.sinn.kraft, "mal": G.zahlen.sinn.mal}}
Path(sys.argv[2]).write_text(base64.b64encode(pickle.dumps(t, 4)).decode())
