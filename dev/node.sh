#!/bin/sh
# Runs Node, or the copy inside VS Code when Node is not installed.
if command -v node >/dev/null 2>&1; then exec node "$@"; fi
app="/Applications/Visual Studio Code.app/Contents/MacOS"
ELECTRON_RUN_AS_NODE=1 exec "$app/$(ls "$app" | head -1)" "$@"
