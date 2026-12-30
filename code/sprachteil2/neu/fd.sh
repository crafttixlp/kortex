cd "$(dirname "$0")/pruefen"; export PYTHONHASHSEED=0 OMP_NUM_THREADS=1 GEH='{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35}'
seq 1001 1012 | taskset -c 16-27 nice -n 5 xargs -P 12 -I{} sh -c '../../../.venv/bin/python zdiag.py ../ueben {} > ../ueben/{}.fdiag 2>&1'
echo ENDE
