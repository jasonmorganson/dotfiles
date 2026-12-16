#!/usr/bin/env bash
set -euo pipefail
body=$1
[[ -s "$body" ]] || exit 0
: "${GH_TOKEN:?The publication job requires GITHUB_TOKEN}"
branch=automation/mise-lock
title='Update shared Mise tools'
git_remote() {
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' "$@"
}
# Only replace our single generated commit. Never overwrite a contributor's work.
old=$(git_remote ls-remote origin "refs/heads/$branch" | cut -f1)
if [[ -n "$old" ]]; then
  git_remote fetch --no-tags origin "refs/heads/$branch"
  [[ $(git rev-parse FETCH_HEAD) == "$old" ]]
  [[ $(git log -1 --format=%s "$old") == "$title" ]]
  [[ $(git diff --name-only "$old^" "$old") == mise.lock ]]
fi
git add -- mise.lock
[[ $(git diff --cached --name-only) == mise.lock ]]
if [[ -z "$old" || $(git write-tree) != "$(git rev-parse "$old^{tree}")" ]]; then
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -m "$title"
  git_remote push --no-follow-tags --force-with-lease="refs/heads/$branch:$old" origin "HEAD:refs/heads/$branch"
fi
number=$(gh pr list --base main --head "$branch" --state open --json number --jq '.[0].number // empty')
if [[ -n "$number" ]]; then
  gh pr edit "$number" --body-file "$body"
else
  gh pr create --base main --head "$branch" --title "$title" --body-file "$body"
fi
# GitHub holds pull_request runs from its built-in token for approval.
# Dispatch the same tests directly on the PR head, including on retries.
gh workflow run test.yml --ref "$branch"
