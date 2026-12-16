#!/bin/sh
set -eu

root_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
temporary_dir=$(mktemp -d /tmp/kleinanzeigen-consumer.XXXXXX)
consumer_dir="$temporary_dir/consumer"
npm_cli=$(printenv npm_execpath || true)

cleanup() {
  rm -rf "$temporary_dir"
}
trap cleanup EXIT INT TERM

run_npm() {
  if [ -n "$npm_cli" ]; then
    npm_config_cache="$temporary_dir/npm-cache" node "$npm_cli" "$@"
  else
    npm_config_cache="$temporary_dir/npm-cache" npm "$@"
  fi
}

cd "$root_dir"
mkdir -p "$consumer_dir"
run_npm pack --pack-destination "$temporary_dir"
set -- "$temporary_dir"/*.tgz
if [ ! -f "$1" ]; then
  echo "npm pack did not create a tarball." >&2
  exit 1
fi
tarball=$1
contents=$(tar -tzf "$tarball")

for required in \
  package/dist/index.js \
  package/dist/index.d.ts \
  package/README.md \
  package/LICENSE \
  package/examples/search.ts \
  package/docs/DATA_SOURCES.md
do
  printf '%s\n' "$contents" | grep -Fxq "$required" || {
    echo "Missing expected package file: $required" >&2
    exit 1
  }
done

if printf '%s\n' "$contents" | grep -Eq '^package/(packages/rest-server|tests|coverage)/|^package/\.env'; then
  echo "The core tarball contains a private server, test, coverage, or environment file." >&2
  exit 1
fi
if printf '%s\n' "$contents" | grep -Eq '^package/dist/(app|config|plugins|routes|server|utils)/'; then
  echo "The core tarball contains stale optional-server build output." >&2
  exit 1
fi

printf '%s\n' \
  '{' \
  '  "name": "consumer-smoke",' \
  '  "private": true,' \
  '  "type": "module",' \
  '  "dependencies": {' \
  '    "zod": "file:'"$root_dir"'/node_modules/zod"' \
  '  }' \
  '}' > "$consumer_dir/package.json"
cd "$consumer_dir"
run_npm install --strict-allow-scripts --offline --no-audit --no-fund --package-lock=false "$tarball"

cat > "$consumer_dir/consumer.mjs" <<'EOF'
import assert from "node:assert/strict";
import { KleinanzeigenClient, MockProvider } from "kleinanzeigen-api";

const client = new KleinanzeigenClient({
  provider: new MockProvider(),
  timeout: 10_000
});
const result = await client.search({ query: "iphone", maxPrice: 600, shipping: true });

assert.equal(result.source, "mock");
assert.ok(result.listings.length > 0);
assert.equal(result.pagination.page, 1);
assert.equal((await client.getListing("mock-001"))?.listing.id, "mock-001");
assert.equal(await client.getListing("missing"), null);
console.log("JavaScript consumer smoke test passed.");
EOF
node "$consumer_dir/consumer.mjs"

installed_examples="$consumer_dir/node_modules/kleinanzeigen-api/examples"
node "$root_dir/node_modules/typescript/bin/tsc" \
  --strict \
  --noEmit \
  --target ES2022 \
  --module NodeNext \
  --moduleResolution NodeNext \
  --lib ES2022,DOM \
  "$installed_examples/search.ts" \
  "$installed_examples/listing.ts" \
  "$installed_examples/custom-provider.ts"

timeout 5s node --input-type=module -e 'import "kleinanzeigen-api";' > "$temporary_dir/import.log"
if [ -s "$temporary_dir/import.log" ]; then
  echo "Importing the package produced unexpected console output." >&2
  exit 1
fi

echo "The packed SDK installed and passed JavaScript, TypeScript, and side-effect checks."
