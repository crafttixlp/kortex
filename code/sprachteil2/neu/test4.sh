#!/bin/bash
cd "$(dirname "$0")"; while ! grep -q ENDE test3.log; do sleep 10; done
bash s4.sh frisch3 176400 176471; python3 auswerten_s3.py frisch3 | tee frisch3/ERGEBNIS-STUFE3.txt; echo "$(date +%T) ENDE"
