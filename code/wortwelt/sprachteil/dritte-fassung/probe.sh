#!/bin/bash
# probe.sh <basis-saat> <saat> <schritte>: Übungslauf auf einem schon verbrauchten Leben
cd /home/user/arbeit/sprachteil/heim2/pruefen; L=/home/user/arbeit/sprachteil; PY=/home/user/arbeit/pypy/pypy3.11-v7.3.19-linux64/bin/pypy3; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1
$PY sammle.py $L/lauf/$1-basis.pkl $2 $3 $L/probe/$2.pkl && python3 sprachteil_messen.py $L/probe/$2.pkl $2 300 $4
