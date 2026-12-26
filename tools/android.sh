#!/bin/bash
# Builds the Android app: tools/android.sh <Godot console exe> <version>
# Needs android_release.apk from the export templates of the same Godot version, the Android SDK, a JDK 17, and the signing key outside of
# the repo: the folder CINDERFRONT_KEY (default ~/keys/cinderfront) with cinderfront.jks and key.properties (keyAlias, storePassword).
# Android only takes updates that carry the same signature. Result: godot/build/Cinderfront-<version>-android.apk
set -e
cd "$(dirname "$0")/../godot"
key=${CINDERFRONT_KEY:-$HOME/keys/cinderfront}
IFS=. read -r a b c <<< "$2"
sed -i "s/^version\/code=.*/version\/code=$((a * 10000 + b * 100 + c))/; s/^version\/name=.*/version\/name=\"$2\"/; s/^package\/name=.*/package\/name=\"Cinderfront $2\"/" export_presets.cfg
sed -i "s/^config\/version=.*/config\/version=\"$2\"/" project.godot
mkdir -p build
cp ../docs/licenses.txt assets/licenses.txt
out=build/Cinderfront-$2-android.apk
rm -f "$out"
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH=$(cygpath -m "$key/cinderfront.jks" 2>/dev/null || echo "$key/cinderfront.jks")
export GODOT_ANDROID_KEYSTORE_RELEASE_USER=$(sed -n 's/^keyAlias=//p' "$key/key.properties" | tr -d '\r')
export GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD=$(sed -n 's/^storePassword=//p' "$key/key.properties" | tr -d '\r')
export UseSharedCompilation=false MSBUILDDISABLENODEREUSE=1
"$1" --headless --path . --export-release Android "$out"
test -f "$out"
ls -la "$out"
