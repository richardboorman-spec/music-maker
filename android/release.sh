#!/bin/bash
# Signs the newest app build and publishes it as the download. Needs the signing key, which is deliberately not in this
# repository: it's in the project's files, under fire-app/signing-key. Without that same key, devices refuse the update.
#   android/release.sh /path/to/signing-key "What's new, in a sentence"
set -euo pipefail
KEY=$1; NEWS=$2; R=repos/${REPO:-20013002/music-maker}; T=$(mktemp -d); cd "$(dirname "$0")/.."
CODE=$(sed -n 's/^ *versionCode \([0-9]*\).*/\1/p' android/app/build.gradle); NAME=$(sed -n "s/^ *versionName '\(.*\)'.*/\1/p" android/app/build.gradle); TAG=app-$NAME
BUILD=$(gh api "$R/releases?per_page=50" --jq '[.[]|select(.draft and .tag_name=="app-build")][0]'); echo "$BUILD" | python3 -c 'import json,sys; print(json.load(sys.stdin)["body"])' | tee "$T/about"
grep -q 'Tests: success' "$T/about" || { echo 'That build did not pass its tests, so it is not being published.'; exit 1; }
gh api -H 'Accept: application/octet-stream' "$R/releases/assets/$(echo "$BUILD" | python3 -c 'import json,sys; print(next(a["id"] for a in json.load(sys.stdin)["assets"] if a["name"].endswith("unsigned.apk")))')" > "$T/unsigned.apk"
apksigner sign --ks "$KEY/music-maker.p12" --ks-pass "file:$KEY/password.txt" --min-sdk-version 22 --out "$T/MusicMaker.apk" "$T/unsigned.apk"
apksigner verify --min-sdk-version 22 --print-certs "$T/MusicMaker.apk" | grep -i 'SHA-256' | head -1
aapt dump badging "$T/MusicMaker.apk" 2>/dev/null | head -1; echo "Publishing $TAG (version code $CODE)"
[ -z "${DRY:-}" ] || { cp "$T/MusicMaker.apk" "$DRY"; exit 0; }
ID=$(gh api "$R/releases" -f tag_name="$TAG" -f target_commitish="$(git rev-parse HEAD)" -f name="Music Maker $NAME" -f body="$NEWS" -F draft=true --jq .id)
gh api --method POST -H 'Content-Type: application/vnd.android.package-archive' "https://uploads.github.com/$R/releases/$ID/assets?name=MusicMaker.apk" --input "$T/MusicMaker.apk" --jq .state
gh api --method PATCH "$R/releases/$ID" -F draft=false -f make_latest=true --jq .html_url
