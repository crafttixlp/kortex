#!/bin/bash
# setzt den Lauf fort: 12 kleine Kerne + 4 große (je ein Thread), 4 große bleiben frei
cd "/home/thepepelex/Dokumente/AI Folder/Kortex/pc-sprachteil/sprachteil-nacht"
"../../.venv/bin/python" lauf.py --kerne 8,10,12,14,16-27 --gleichzeitig 16 >> lauf.log 2>&1; echo "$(date) ENDE $?"
