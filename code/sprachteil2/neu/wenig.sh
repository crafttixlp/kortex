#!/bin/bash
# Prüfung "wenig gehört": Lagen nur aus 100 oder 200 Sätzen statt 800. Mit Vorwissen über Satzbau sollte er dann besser sprechen.
cd "$(dirname "$0")"; export CHOR=3 DARF=3 GEH='{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35,"SICHER":0.35}'
for n in 100 200; do
  s=$(date +%s); NAME=-w$n-jetzt bash s3.sh ueben 1001 1012 $n; echo "$(date +%T) w$n-jetzt $(( $(date +%s)-s )) s"
  s=$(date +%s); TEXT=0.25 NAME=-w$n-mit bash s3.sh ueben 1001 1012 $n; echo "$(date +%T) w$n-mit $(( $(date +%s)-s )) s"
  s=$(date +%s); TEXTNETZ="$PWD/../sprachnetz/ohne" TEXT=0.25 NAME=-w$n-ohne bash s3.sh ueben 1001 1012 $n; echo "$(date +%T) w$n-ohne $(( $(date +%s)-s )) s"
done; echo ENDE
