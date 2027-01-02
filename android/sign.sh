#!/bin/bash
# Signs an app build and puts it where the website's Get the app button looks for it: android/MusicMaker.apk.
# Needs the signing key, which is deliberately not in this repository: it's in the project's files, under
# fire-app/signing-key. Without that same key, devices refuse the update.
#   android/sign.sh app-release-unsigned.apk /path/to/signing-key
set -euo pipefail
APP=$1; KEY=$2; TO="$(dirname "$0")/MusicMaker.apk"
apksigner sign --ks "$KEY/music-maker.p12" --ks-pass "file:$KEY/password.txt" --min-sdk-version 22 --out "$TO" "$APP"
rm -f "$TO.idsig"; apksigner verify --min-sdk-version 22 --print-certs "$TO" | grep 'SHA-256' | head -1
