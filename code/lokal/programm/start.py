"""Startet Kortex zu Hause:  python start.py [--ordner PFAD] [--port 8765] [--kein-browser]

Öffnet ein Chatfenster im Browser. Erreichbar ist es nur von diesem Computer aus, ins Internet geht nichts.
"""
import argparse
import os
import subprocess
import sys
import urllib.request
import webbrowser
from pathlib import Path

HIER = Path(__file__).resolve().parent


def laeuft(port):
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f"http://127.0.0.1:{port}/kortex", timeout=1) as a:
            return a.read() == b"kortex"
    except (OSError, ValueError):
        return False


def main():
    if sys.version_info < (3, 11):
        print(f"Kortex braucht Python 3.11 oder neuer, gefunden wurde {sys.version.split()[0]}.\nNeues Python gibt es kostenlos auf python.org.")
        return 1
    p = argparse.ArgumentParser()
    p.add_argument("--ordner", default=str(Path.home() / "Kortex-Gedaechtnis"))
    p.add_argument("--port", type=int, default=8765)
    p.add_argument("--kein-browser", action="store_true")
    a = p.parse_args()
    if laeuft(a.port):
        print("Kortex läuft schon. Ich öffne nur das Fenster.")
        if not a.kein_browser:
            webbrowser.open(f"http://127.0.0.1:{a.port}/")
        return 0
    umgebung = {**os.environ, "PYTHONHASHSEED": "0", "PYTHONUTF8": "1", "PYTHONDONTWRITEBYTECODE": "1"}
    try:
        return subprocess.call([sys.executable, str(HIER / "server.py"), a.ordner, str(a.port), "" if a.kein_browser else "browser"], env=umgebung, cwd=HIER)
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
