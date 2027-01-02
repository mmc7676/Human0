#!/usr/bin/env bash
# Puts the package together: the program's files from the server folder, NASA's file, and the guide. Usage: pack.sh <output folder>
# flight-engine.js is made into one file, because it uses the mission program's own code and the package must run without that folder.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; src="$here/../../plugins/space-at-scale/server"; out="$(cd "$1" && pwd)"; tmp="$(mktemp -d)"; d="$tmp/outside-data"; mkdir -p "$d/data"; zip="$out/space-at-scale-outside-data-1.1.1.zip"
cp "$here/package.json" "$here/README.md" "$d/"; cp "$here"/data/*.fits "$d/data/"
for f in run-outside outside-program outside-star outside-flight outside-tables outside-map outside-save outside-load outside-duckdb outside-snowflake outside-fits flight-rows crossing-core mission-ask context-http graph-http link-tenses; do cp "$src/$f.js" "$d/"; done
(cd "$src" && npx -y esbuild@0.24.0 flight-engine.js --bundle --platform=node --target=node22 --format=cjs --log-level=warning --outfile="$d/flight-engine.js")
cd "$tmp" && rm -f "$zip" && zip -q -X -r "$zip" outside-data && sha256sum "$zip"
