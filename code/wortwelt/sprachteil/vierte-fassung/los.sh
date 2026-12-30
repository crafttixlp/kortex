#!/bin/bash
# los.sh <saat>: Leben von null an, Gespräche mit Farben und (als Vergleich) wie bisher ohne, Messung
cd /home/user/arbeit/sprachteil/heim3/pruefen; L=/home/user/arbeit/sprachteil/lauf4; PY=/home/user/arbeit/pypy/pypy3.11-v7.3.19-linux64/bin/pypy3; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1
s=$1; [ -f $L/$s-basis.pkl ] || $PY basis.py $s $L/$s-basis.pkl
for f in .7 0; do
[ -f $L/$s-$f.pkl.leben ] || FARBIG=$f $PY sammle.py $L/$s-basis.pkl $s 14000 $L/$s-$f.pkl > /dev/null
[ -f $L/$s-$f.pkl.json ] || python3 sprachteil_messen.py $L/$s-$f.pkl $s 300 fragen > $L/$s-$f.log 2>&1
done
