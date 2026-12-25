#!/usr/bin/env bash
# Regrava o voo da águia (loja/voo/*.webp e os dados Q de loja/aguia-voo.js). Leva cerca de 1 minuto.
# Rode depois de mudar aguia3d.js e suba o ?v= das folhas em loja/aguia-voo.js e loja/index.html.
set -e
aqui=$(cd "$(dirname "$0")" && pwd); loja="$aqui/../../loja"; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/q"; cp "$aqui/aguia3d.js" "$aqui/aguia.glb" "$tmp/"; cd "$tmp"; npm init -y >/dev/null; npm i --silent three@0.170.0 esbuild@0.24.0
npx esbuild aguia3d.js --bundle --minify --format=iife --outfile=aguia3d.min.js --log-level=error
echo '<!DOCTYPE html><script src="aguia3d.min.js"></script>' > index.html
ps=(); for i in 0 1 2 3; do node "$aqui/quadros.js" "$tmp" "$tmp/q" $i 4 & ps+=($!); done; for p in "${ps[@]}"; do wait "$p"; done
python3 "$aqui/folhas.py" "$tmp/q" "$loja"
python3 - "$tmp/q/dados.js" "$loja/aguia-voo.js" <<'P'
import sys,re
d=open(sys.argv[1]).read().strip();s=open(sys.argv[2]).read()
open(sys.argv[2],'w').write(re.sub(r'const Q=.*?;(?=\n)',lambda m:d,s,count=1))
P
