#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXT_DIR="${ROOT_DIR}/extension"
OUT_DIR="${ROOT_DIR}/dist"
OUT_ZIP="${OUT_DIR}/driveradar-extension-mv3.zip"

if [ ! -f "${EXT_DIR}/manifest.json" ]; then
  echo "Error: extension/manifest.json not found." >&2
  exit 1
fi

mkdir -p "${OUT_DIR}"
rm -f "${OUT_ZIP}"

node -e '
const fs = require("fs");
const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
if (manifest.manifest_version !== 3) {
  throw new Error("Expected Manifest V3");
}
console.log(`Validated manifest v${manifest.manifest_version}: ${manifest.name} (${manifest.version})`);
' "${EXT_DIR}/manifest.json"

node --check "${EXT_DIR}/popup.js"

(
  cd "${EXT_DIR}"
  zip -r "${OUT_ZIP}" manifest.json popup.html popup.js README.md >/dev/null
)

echo "Packaged Chrome MV3 extension: ${OUT_ZIP}"
