#!/usr/bin/env bash
set -euo pipefail

SOLC_VERSION="0.8.27"

package_dir() {
  node -e "const p=require('node:path'),f=require('node:fs');console.log(f.realpathSync(p.dirname(require.resolve(process.argv[1]+'/package.json',{paths:[process.argv[2]]}))))" "$1" "$2"
}

FHEVM="$(package_dir @fhevm/solidity "$PWD")"
ENCRYPTED_TYPES="$(package_dir encrypted-types "$FHEVM")"
OZ="$(package_dir @openzeppelin/contracts "$PWD")"
OZ_UPGRADEABLE="$(package_dir @openzeppelin/contracts-upgradeable "$PWD")"
OZ_CONFIDENTIAL="$(package_dir @openzeppelin/confidential-contracts "$PWD")"
PYTH="$(package_dir @pythnetwork/pyth-sdk-solidity "$PWD")"
REMAPS="@fhevm/solidity/=$FHEVM/ encrypted-types/=$ENCRYPTED_TYPES/ @openzeppelin/contracts/=$OZ/ @openzeppelin/contracts-upgradeable/=$OZ_UPGRADEABLE/ @openzeppelin/confidential-contracts/=$OZ_CONFIDENTIAL/ @pythnetwork/pyth-sdk-solidity/=$PYTH/"
ALLOWED="$(cd ../.. && pwd)/node_modules"

solc-select install "$SOLC_VERSION" >/dev/null
solc-select use "$SOLC_VERSION" >/dev/null

FILES=$(find contracts -name "*.sol" -not -path "contracts/mocks/*" -not -path "contracts/interfaces/*" | sort)
FAILED=()
for file in $FILES; do
  echo "Slither: $file"
  if ! slither "$file" \
    --solc-remaps "$REMAPS" \
    --solc-args "--optimize --optimize-runs 800 --evm-version cancun --metadata-hash none --allow-paths $ALLOWED" \
    --filter-paths "node_modules" \
    --fail-medium; then
    FAILED+=("$file")
  fi
done

if [ "${#FAILED[@]}" -gt 0 ]; then
  echo "Slither found medium or higher issues in: ${FAILED[*]}"
  exit 1
fi
echo "Slither: no medium or higher issues."
