#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .build/Group.iconset
swift Icon.swift .build/Group.iconset
iconutil -c icns .build/Group.iconset -o .build/Group.icns
node --check web/app.js
node --check web/ops.js
node --check web/art.js
node --test tests/*.test.mjs
bundle="$(mktemp -d "$PWD/.build/package.XXXXXX")/电商工作群.app"
mkdir -p "$bundle/Contents/MacOS" "$bundle/Contents/Resources"
swiftc -O App.swift -o "$bundle/Contents/MacOS/MarketTeam" -framework WebKit -framework Cocoa -framework PDFKit
cp Info.plist "$bundle/Contents/"
cp -R .build/Group.icns web operation.mjs service.mjs codex.mjs team.mjs directions.json plan.json roles.json "$bundle/Contents/Resources/"
codesign --force --sign - "$bundle"
codesign --verify --deep --strict "$bundle"
dest="${1:-$HOME/Desktop/电商工作群.app}"
if [[ -e "$dest" ]]; then
  if [[ "$(defaults read "$dest/Contents/Info.plist" CFBundleIdentifier)" != "local.market.teamdesk" ]]; then
    echo "目标位置已有其他文件，停止安装。" >&2
    exit 1
  fi
  backup="$(dirname "$bundle")/previous"
  ditto "$dest" "$backup"
  # Keep the running instance's executable intact and replace each new file atomically.
  while IFS= read -r -d '' src; do
    tailpath="${src#"$bundle/"}"
    mkdir -p "$dest/$(dirname "$tailpath")"
    mv -f "$src" "$dest/$tailpath"
  done < <(find "$bundle" -type f -print0)
  codesign --verify --deep --strict "$dest"
  touch "$dest"
  echo "$dest"
  exit 0
fi
mv "$bundle" "$dest"
echo "$dest"
