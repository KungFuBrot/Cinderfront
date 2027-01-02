#!/bin/bash
# Builds the Windows version and packs it: tools/release.sh <Godot console exe> <version>
# Needs the export templates of the same Godot version. Result: godot/build/Cinderfront-<version>-windows.zip
set -e
cd "$(dirname "$0")/../godot"
out=build/Cinderfront
rm -rf "$out"
mkdir -p "$out"
sed -i "s/^config\/version=.*/config\/version=\"$2\"/" project.godot
sed -i "s/_version=\"[0-9.]*\"/_version=\"$2.0\"/" export_presets.cfg
# Without this, Godot waits ten minutes for the compiler service that the build leaves running
export UseSharedCompilation=false MSBUILDDISABLENODEREUSE=1
"$1" --headless --path . --export-release Windows "$out/Cinderfront.exe"
cp ../docs/licenses.txt "$out/LICENSES.txt"
test -f "$out/Cinderfront.exe" && test -f "$out/Cinderfront.pck"
if command -v powershell > /dev/null
then powershell -NoProfile -Command "Compress-Archive -Force -CompressionLevel Optimal -Path '$out' -DestinationPath 'build/Cinderfront-$2-windows.zip'"
else (cd build && rm -f "Cinderfront-$2-windows.zip" && zip -qr9 "Cinderfront-$2-windows.zip" Cinderfront)
fi
ls -la build/*.zip
