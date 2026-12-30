#!/bin/bash
# wartet auf die gesammelten Leben, misst dann Alt und S1 an denselben Leben, je einmal
cd "$(dirname "$0")"
eins() { export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 WEIL=0
  s=$1; H="$PWD"; [ "$2" = S1 ] && export NETZ='{"GLEICH":1,"SCHLUSS":3,"PAAR":1,"TRAUM":3,"FOLGE":1}' GEH='{"KLEINE":3,"LIEBER":0.85}'
  export NAME=-$2; cd pruefen; "$H/../../.venv/bin/python" sprachteil_messen.py "$H/frisch/$s.pkl" $s 300 fragen > "$H/frisch/$s-$2.log" 2>&1 || echo "FEHLER $s $2"; }
export -f eins
while pgrep -f 'leben_sammeln.sh frisch' >/dev/null; do sleep 10; done
echo "$(date +%T) gesammelt: $(ls frisch/*.leben | wc -l)"
for s in $(seq 176200 176271); do for v in Alt S1; do echo $s $v; done; done | xargs -P 14 -L 1 bash -c 'eins $0 $1'
../../.venv/bin/python auswerten_s1.py | tee frisch/ERGEBNIS.txt
echo "$(date +%T) ENDE"
