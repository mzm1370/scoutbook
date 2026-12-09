#!/usr/bin/env sh
set -e
cd "$(dirname "$0")/.."
# Prefer local bin (PM2 PATH may omit node_modules/.bin)
if [ -x "./node_modules/.bin/tsc-alias" ]; then
  ./node_modules/.bin/tsc-alias -p tsconfig.build.json
elif [ -x "../../node_modules/.bin/tsc-alias" ]; then
  ../../node_modules/.bin/tsc-alias -p tsconfig.build.json
else
  pnpm exec tsc-alias -p tsconfig.build.json
fi
# @scoutbook/types points at source .ts — Node 22+ strip-types loads it at runtime
exec node --experimental-strip-types dist/main.js
