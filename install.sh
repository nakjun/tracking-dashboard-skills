#!/usr/bin/env bash
# Link this checkout into the personal Codex skill directory without replacing an existing install.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
name=tracking-dashboard
dest="$HOME/.agents/skills/$name"
legacy="${CODEX_HOME:-$HOME/.codex}/skills/$name"

for item in SKILL.md agents/openai.yaml references/api.md scripts/check_dashboard.py \
            assets/{index.html,app.js,ui.css,PretendardVariable.woff2,Pretendard.LICENSE.txt}; do
    if [[ ! -s "$root/$item" ]]; then
        printf 'Missing file %s\n' "$item" >&2
        exit 1
    fi
done

for path in "$dest" "$legacy"; do
    if [[ -e "$path" || -L "$path" ]]; then
        if [[ "$path" -ef "$root" ]]; then
            printf 'Already installed at %s\n' "$path"
            exit 0
        fi
        printf 'An existing installation was left unchanged at %s\n' "$path" >&2
        exit 1
    fi
done
mkdir -p "$(dirname "$dest")"
ln -s "$root" "$dest"
printf 'Installed at %s\n' "$dest"
