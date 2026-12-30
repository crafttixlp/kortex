#!/bin/bash
cd "$(dirname "$0")"
v() { NAME="$1" GEH="$2" bash s3.sh ueben 1001 1012; }
v -w5 '{"WIE_GANZ":5}'
v -w5t '{"WIE_GANZ":5,"WIE_TREFF":0.5}'
v -w4t '{"WIE_GANZ":4,"WIE_TREFF":0.5}'
v -w5n '{"WIE_GANZ":5,"WIE_TREFF":0.5,"WIE_NAH":0.35}'
v -w0 '{}'
echo ENDE
