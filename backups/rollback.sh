#!/usr/bin/env bash
#
# Rollback helper — restores the pre-gate-fix state.
#
# Usage:
#   ./backups/rollback.sh code     # restore the 5 files from backups/pre-gate-fix/
#   ./backups/rollback.sh git      # hard-reset the branch to the pre-gate-fix tag
#   ./backups/rollback.sh status   # show what currently differs from the backup
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

FILES=(
  "src/app/api/pumpfun/live/route.ts:pumpfun-live.route.ts.bak"
  "src/app/api/pumpfun/enrich/route.ts:pumpfun-enrich.route.ts.bak"
  "src/lib/screener/scoring.ts:scoring.ts.bak"
  "src/lib/screener/types.ts:types.ts.bak"
  "src/components/TradingTerminal.tsx:TradingTerminal.tsx.bak"
)

case "${1:-status}" in
  code)
    echo "Restoring files from backups/pre-gate-fix/ ..."
    for pair in "${FILES[@]}"; do
      dest="${pair%%:*}"
      src="backups/pre-gate-fix/${pair##*:}"
      cp "$src" "$dest"
      echo "  restored $dest"
    done
    echo
    echo "Done. Run 'npx tsc --noEmit && npm run build' to verify."
    ;;

  git)
    echo "This hard-resets $(git branch --show-current) to tag pre-gate-fix."
    read -r -p "Type 'yes' to continue: " confirm
    [ "$confirm" = "yes" ] || { echo "Aborted."; exit 1; }
    git reset --hard pre-gate-fix
    echo "Reset to pre-gate-fix ($(git rev-parse --short 'pre-gate-fix^{commit}'))."
    echo "Push with: git push --force-with-lease origin $(git branch --show-current)"
    ;;

  status)
    echo "=== diff vs backups/pre-gate-fix/ ==="
    for pair in "${FILES[@]}"; do
      dest="${pair%%:*}"
      src="backups/pre-gate-fix/${pair##*:}"
      if diff -q "$src" "$dest" >/dev/null 2>&1; then
        echo "  unchanged  $dest"
      else
        echo "  CHANGED    $dest"
      fi
    done
    echo
    echo "=== git ==="
    echo "  branch : $(git branch --show-current)"
    echo "  HEAD   : $(git rev-parse --short HEAD)"
    echo "  tag    : pre-gate-fix -> $(git rev-parse --short 'pre-gate-fix^{commit}')"
    ;;

  *)
    echo "Usage: $0 {code|git|status}"
    exit 1
    ;;
esac
