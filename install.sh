#!/bin/sh
set -e

curl -fsSL https://mise.run | sh
export PATH="$HOME/.local/bin:$PATH"
mise bootstrap --adopt "${GITHUB_USER:-jasonmorganson}/dotfiles"
