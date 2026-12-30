#!/bin/bash
cd "$(dirname "$0")"; export CHOR=3 DARF=3 GEH='{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35,"SICHER":0.35}'
TEXT=0.25 NAME=-tc25 bash s3.sh ueben 1001 1012; echo "$(date +%T) tc25"
TEXT=0.1 NAME=-tc10 bash s3.sh ueben 1001 1012; echo "$(date +%T) tc10"
TEXTNETZ="$PWD/../sprachnetz/ohne" TEXT=0.25 NAME=-to25 bash s3.sh ueben 1001 1012; echo "$(date +%T) to25"
echo ENDE
