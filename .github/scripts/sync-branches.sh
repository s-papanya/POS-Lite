#!/usr/bin/env bash
# Bring long-lived branches up to date with main (the rule in docs/branching.md).
#   sync-branches.sh develop hotfix
# For each branch: fast-forward when it has nothing of its own, otherwise merge main into it.
# If the merge conflicts, nothing is pushed; a pull request main → <branch> is opened instead so a
# person resolves it. Needs: a checkout with full history, push rights, and GH_TOKEN for the PR.
set -euo pipefail
REPO="${GITHUB_REPOSITORY:?set GITHUB_REPOSITORY=owner/name}"
git fetch --quiet origin
status=0
for b in "$@"; do
  if ! git rev-parse --verify --quiet "origin/$b" >/dev/null; then
    echo "$b: no such branch, skipped"; continue
  fi
  if git merge-base --is-ancestor origin/main "origin/$b"; then
    echo "$b: already contains main"; continue
  fi
  git checkout --quiet -B "$b" "origin/$b"
  if git merge-base --is-ancestor "origin/$b" origin/main; then
    git merge --quiet --ff-only origin/main
    git push --quiet origin "$b"
    echo "$b: fast-forwarded to main"
  elif git merge --quiet --no-edit -m "Sync $b with main" origin/main; then
    git push --quiet origin "$b"
    echo "$b: merged main"
  else
    git merge --abort
    echo "$b: CONFLICT merging main; opening a pull request for a person to resolve"
    open=$(gh api "repos/$REPO/pulls?state=open&head=${REPO%%/*}:main&base=$b" --jq length)
    if [[ "$open" == 0 ]]; then
      gh api "repos/$REPO/pulls" -f head=main -f base="$b" \
        -f title="Sync $b with main (conflicts to resolve)" \
        -f body="main changed and could not be merged into \`$b\` automatically. Resolve the conflicts (merge \`main\` into \`$b\` locally, fix, push) and merge this. See docs/branching.md." >/dev/null
    fi
    status=1
  fi
done
exit $status
