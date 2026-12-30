#!/bin/sh
# Kortex mit dem Wissen aus 12 Leben. Anhalten: stop oder Strg+C
cd "$(dirname "$0")/paket" && exec python3 -u start.py
