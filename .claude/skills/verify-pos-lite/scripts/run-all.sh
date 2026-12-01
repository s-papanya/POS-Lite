#!/usr/bin/env bash
# Run every journey (or the ones named) against the running verify stack and print a summary.
#   run-all.sh                 all journeys in scripts/journeys/
#   run-all.sh reports fixed-costs
# Exit 1 if any journey fails. Requires `verify.sh up` first; each journey seeds its own preconditions.
set -uo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
"$DIR/verify.sh" doctor >/dev/null || { echo "run-all: doctor failed; run verify.sh up (or doctor) first" >&2; exit 1; }
names=("$@")
[[ ${#names[@]} -eq 0 ]] && names=($(ls "$DIR/journeys" | sed 's/\.cjs$//'))
fail=0; summary=()
for n in "${names[@]}"; do
  out=$(node "$DIR/journeys/$n.cjs" 2>&1); code=$?
  echo "$out" | sed "s/^/[$n] /"
  summary+=("$(echo "$out" | grep -o 'RESULT: .*' | tail -1 | sed "s/^/$n: /")")
  [[ $code -eq 0 ]] || fail=1
done
echo; echo "== summary =="; printf '%s\n' "${summary[@]}"
exit $fail
