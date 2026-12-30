"""Demo des Textnetzes: python demo.py, dann im Browser http://localhost:8765 öffnen. Läuft nur auf diesem PC (nur localhost)."""
import json, sys, os, numpy as np
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "neu"))
from kortex.textnetz import Textnetz
T = Textnetz("netz.npz", "daten/worte.json"); W = T.worte; R = np.random.default_rng()

def naechste(davor, n=8):
    l = T.logp(davor, W); l[1] = -np.inf                   # <unk> nie zeigen
    i = np.argsort(-l)[:n]; return [(W[j] if j else "(Satzende)", round(float(np.exp(l[j])) * 100, 1)) for j in i]

def weiter(davor, n=3, warm=0.8):
    aus = []
    for _ in range(n):
        s = list(davor)
        for _ in range(20):
            l = T.logp(s, W); l[1] = -np.inf; p = np.exp((l - l.max()) / warm); p /= p.sum(); j = R.choice(len(W), p=p)
            if j == 0: break
            s.append(W[j])
        aus.append(" ".join(s))
    return aus

SEITE = open(os.path.join(os.path.dirname(__file__), "demo.html"), encoding="utf-8").read()
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}
        worte = [w for w in q.get("t", "").lower().replace(",", " ").replace(".", " ").replace("?", " ").replace("!", " ").split()]
        if u.path == "/":
            b, typ = SEITE.encode(), "text/html; charset=utf-8"
        elif u.path == "/api":
            unbekannt = [w for w in worte if w not in T.nr]
            r = {"naechste": naechste(worte), "weiter": weiter(worte), "unbekannt": unbekannt}
            if worte: r["klang"] = round(float(T.satz(worte)) / (len(worte) + 1), 2)
            b, typ = json.dumps(r, ensure_ascii=False).encode(), "application/json"
        else:
            self.send_response(404); self.end_headers(); return
        self.send_response(200); self.send_header("Content-Type", typ); self.end_headers(); self.wfile.write(b)
print("Demo läuft: http://localhost:8765"); ThreadingHTTPServer(("127.0.0.1", 8765), H).serve_forever()
