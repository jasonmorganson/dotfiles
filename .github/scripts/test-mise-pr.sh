#!/usr/bin/env bash
# Exercise the real git publication logic against a disposable remote and fake gh.
set -euo pipefail
scripts=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
git init -q --bare "$tmp/remote"
git init -q -b main "$tmp/work"
cd "$tmp/work"
git remote add origin "$tmp/remote"
echo baseline > mise.lock
git add mise.lock
git -c user.name=Test -c user.email=test@example.org commit -qm baseline

cat > "$tmp/gh" <<'STUB'
#!/usr/bin/env bash
set -eu
case "$1 $2" in
  "pr list") if test -e "$TMP_PR"; then echo 42; fi ;;
  "pr create") test ! -f "$TMP_PR"; echo create > "$TMP_PR" ;;
  "pr edit") test "$3" = 42; echo edit >> "$TMP_PR" ;;
  "workflow run")
    test "$*" = "workflow run test.yml --ref automation/mise-lock"
    test -f "$TMP_PR"
    echo dispatch >> "$TMP_PR" ;;
  *) exit 1 ;;
esac
STUB
chmod +x "$tmp/gh"
export PATH="$tmp:$PATH" TMP_PR="$tmp/pr" GH_TOKEN=fixture
body="$tmp/body"
touch "$body"
bash "$scripts/publish-mise-updates.sh" "$body"
test ! -e "$TMP_PR"
for change in first second; do
    git switch --detach --quiet main
    echo "$change" > mise.lock
    echo "$change" > "$body"
    bash "$scripts/publish-mise-updates.sh" "$body"
    test "$(git --git-dir="$tmp/remote" show automation/mise-lock:mise.lock)" = "$change"
done
test "$(cat "$TMP_PR")" = "$(printf 'create\ndispatch\nedit\ndispatch')"
