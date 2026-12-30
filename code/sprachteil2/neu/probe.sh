cd "$(dirname "$0")/pruefen"; export CHOR=3 DARF=3 GEH='{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35,"SICHER":0.35}' PYTHONHASHSEED=0 OMP_NUM_THREADS=1
s=$(date +%s); TEXT=0.5 NAME=-probe taskset -c 16 ../../../.venv/bin/python zwei.py ../ueben 1001 > ../ueben/1001-stufe2-probe.log 2>&1; echo "mit Text $(( $(date +%s)-s )) s"; echo ENDE
