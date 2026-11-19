#!/usr/bin/env bash
# usage: bash tools/kaggle_push_dataset.sh DIR SLUG "Title"
# Creates the (private) Kaggle dataset from DIR, or adds a new version if it exists, then waits until it is ready.
set -euo pipefail
DIR="$1"; SLUG="$2"; TITLE="$3"
cat > "$DIR/dataset-metadata.json" <<EOF
{"title": "$TITLE", "id": "$KAGGLE_USERNAME/$SLUG", "licenses": [{"name": "CC0-1.0"}]}
EOF
st=$(kaggle datasets status "$KAGGLE_USERNAME/$SLUG" 2>&1 || true)
if echo "$st" | grep -qiE '^(ready|pending|queued|error)'; then
  kaggle datasets version -p "$DIR" -m "update $(date -u +%F-%H%M)"
else
  kaggle datasets create -p "$DIR"
fi
sleep 15
for i in $(seq 1 40); do
  st=$(kaggle datasets status "$KAGGLE_USERNAME/$SLUG" 2>&1 || true)
  echo "[$i] dataset $SLUG: $st"
  if echo "$st" | grep -qi 'ready'; then exit 0; fi
  sleep 15
done
echo "dataset $SLUG was not ready in time"; exit 1
