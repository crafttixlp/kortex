#!/bin/bash
# los.sh <saat>: Leben, Gespräche, Messung
cd /home/user/arbeit/sprachteil/heim/pruefen; L=/home/user/arbeit/sprachteil/lauf; PY=/home/user/arbeit/pypy/pypy3.11-v7.3.19-linux64/bin/pypy3; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1
s=$1; [ -f $L/$s-basis.pkl ] || $PY basis.py $s $L/$s-basis.pkl
[ -f $L/$s.pkl.leben ] || $PY sammle.py $L/$s-basis.pkl $s 8000 $L/$s.pkl
python3 sprachteil_messen.py $L/$s.pkl $s 300 fragen
