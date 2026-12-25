#!/usr/bin/env bash
# Junta a águia 3D e o three.js em loja/aguia3d.js. Rode depois de mudar aguia3d.js e suba o ?v= em loja/intro.js.
set -e
aqui=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp "$aqui/aguia3d.js" "$tmp/"; cd "$tmp"; npm init -y >/dev/null; npm i --silent three@0.170.0 esbuild@0.24.0
npx esbuild aguia3d.js --bundle --minify --format=iife --target=es2020 --outfile="$aqui/../../loja/aguia3d.js"
