#!/bin/sh
# 使い方: npm i のあと sh build.sh <出力先>
set -e; o=${1:-out}; npx esbuild src/app.js --bundle --minify --format=esm --target=es2021 --legal-comments=none --outfile=$o/app.js; cp src/index.html src/style.css $o/
