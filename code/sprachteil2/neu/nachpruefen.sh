#!/bin/bash
# Gleiches Messprogramm wie bei Stufe 1, Alt und S1 an frisch3; und S1 heute noch gleich S1 von mittags?
cd "$(dirname "$0")"; while ! grep -q ENDE test4.log; do sleep 5; done
eins() { export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 WEIL=0
  o=$1 s=$2; H="$PWD"; export NAME=-$3; case $3 in S1*) export NETZ='{"GLEICH":1,"SCHLUSS":3,"PAAR":1,"TRAUM":3,"FOLGE":1}' GEH='{"KLEINE":3,"LIEBER":0.85}';; esac
  cd pruefen; "$H/../../.venv/bin/python" sprachteil_messen.py "$H/$o/$s.pkl" $s 300 > "$H/$o/$s-$3.log" 2>&1 || echo "FEHLER $s $3"; }
export -f eins
{ for s in 176200 176201 176202 176203 176204 176205; do echo frisch $s S1neu; done; for s in $(seq 176400 176471); do echo frisch3 $s Alt; echo frisch3 $s S1; done; } | taskset -c 16-27 nice -n 15 xargs -P 12 -L 1 bash -c 'eins $0 $1 $2'
for s in 176200 176201 176202 176203 176204 176205; do cmp <(python3 -c "import json;print(json.load(open('frisch/$s.pkl-S1.json'))['netz']['neu, Wort bekannt'],json.load(open('frisch/$s.pkl-S1.json'))['netz']['richtig von allen'])") <(python3 -c "import json;print(json.load(open('frisch/$s.pkl-S1neu.json'))['netz']['neu, Wort bekannt'],json.load(open('frisch/$s.pkl-S1neu.json'))['netz']['richtig von allen'])") && echo "$s gleich"; done
sed 's#frisch/#frisch3/#; s/f\[7:13\]/f[8:14]/' auswerten_s1.py > a_s1_f3.py; python3 a_s1_f3.py | tee frisch3/S1-NACHPRUEFUNG.txt; echo "$(date +%T) FERTIG"
