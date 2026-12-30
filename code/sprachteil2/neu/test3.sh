#!/bin/bash
cd "$(dirname "$0")"; while pgrep -f 'leben_sammeln.sh frisch3' > /dev/null; do sleep 10; done; echo "$(date +%T) gesammelt $(ls frisch3/*.leben | wc -l)"
NAME= bash s3.sh frisch3 176400 176471; python3 auswerten_s2.py frisch3 | tee frisch3/ERGEBNIS-STUFE2B.txt; echo "$(date +%T) ENDE"
