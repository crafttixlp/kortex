#!/usr/bin/env python3
"""Gegenstelle für die Mistress-App. Hier kommt später Kortex hinein: ersetze Gehirn.fuehlen und Gehirn.denken.

Nur auf diesem PC:  python3 kortex_anschluss.py
Für das Handy:      KORTEX_KENNWORT=... python3 kortex_anschluss.py --lan
"""
import hmac, json, os, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT, KENNWORT, LAN = 8765, os.environ.get("KORTEX_KENNWORT", ""), "--lan" in sys.argv
MAX = 4_000_000


class Gehirn:
    """Platzhalter mit einer einzigen Stimmung pro Figur, damit sich die Verbindung testen lässt."""

    def __init__(self):
        self.stimmung = {}

    def fuehlen(self, r):
        """Ein Reiz: r['art'] ist nachricht, aufgabe_erledigt, aufgabe_abgelehnt, strafe_erledigt, ..."""
        d = {"aufgabe_erledigt": .3, "strafe_erledigt": .2, "aufgabe_abgelehnt": -.1}.get(r.get("art"), .02)
        i = r["person"]["id"]
        self.stimmung[i] = max(-1, min(1, self.stimmung.get(i, 0) * .95 + d))

    def denken(self, a):
        """Vor jeder Antwort. Rückgabe, alles freiwillig:
        innen:       Sätze über das Innenleben, das Sprachmodell der App schreibt damit
        nachrichten: fertige Nachrichten, dann schreibt Kortex selbst (a['prompt'] und a['auftrag'] enthalten die Vorgaben)
        melden_in:   Minuten bis zur nächsten eigenen Nachricht"""
        s = self.stimmung.get(a["person"]["id"], 0)
        return {"innen": ["Du bist richtig gut aufgelegt." if s > .3 else "Du bist etwas verstimmt." if s < -.05 else "Du bist entspannt."]}


gehirn, schloss = Gehirn(), threading.Lock()


class Web(BaseHTTPRequestHandler):
    def log_message(self, f, *a):
        print(time.strftime("%H:%M:%S"), self.command, self.path)

    def antwort(self, code, j):
        b = json.dumps(j, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def erlaubt(self):
        if not KENNWORT or hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + KENNWORT).encode()):
            return True
        self.antwort(401, {"fehler": "Kennwort falsch"})

    def do_GET(self):
        if self.erlaubt():
            self.antwort(*((200, {"name": "Kortex-Platzhalter", "version": "0.1"}) if self.path == "/v1/status" else (404, {})))

    def do_POST(self):
        if not self.erlaubt():
            return
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= MAX:
                return self.antwort(413, {"fehler": "Größe"})
            j = json.loads(self.rfile.read(n))
            with schloss:
                if self.path == "/v1/reiz":
                    gehirn.fuehlen(j)
                    return self.antwort(200, {"ok": True})
                if self.path == "/v1/antwort":
                    return self.antwort(200, gehirn.denken(j))
            self.antwort(404, {})
        except (ValueError, KeyError, TypeError) as e:
            self.antwort(400, {"fehler": repr(e)})


if __name__ == "__main__":
    if LAN and len(KENNWORT) < 8:
        sys.exit("Für --lan zuerst KORTEX_KENNWORT mit mindestens 8 Zeichen setzen.")
    print(f"Kortex-Anschluss auf {'allen Adressen' if LAN else '127.0.0.1'}, Port {PORT}")
    ThreadingHTTPServer(("0.0.0.0" if LAN else "127.0.0.1", PORT), Web).serve_forever()
