#!/usr/bin/env bash
# Denetle → commit → push → doğrula. Herhangi bir adım düşerse hiçbir şey gönderilmez.
# Kullanım: bash scripts/gonder.sh <mesaj-dosyası> [--db] [--mutasyon <json>] <dosya...>
set -euo pipefail
cd "$(dirname "$0")/.."

mesaj=$1
shift
db=0
mutasyon=""
while true; do
  case "${1:-}" in
    --db) db=1; shift ;;
    --mutasyon) mutasyon=$2; shift 2 ;;
    *) break ;;
  esac
done
[ $# -gt 0 ] || { echo "Dosya verilmedi" >&2; exit 1; }
[ -s "$mesaj" ] || { echo "Mesaj dosyası boş" >&2; exit 1; }
[ "$(git branch --show-current)" = "gelistirme" ] || { echo "gelistirme dalında değil" >&2; exit 1; }
git diff --cached --quiet || { echo "Önceden hazırlanmış değişiklik var" >&2; exit 1; }

if [ -n "$mutasyon" ]; then python scripts/mutasyon.py "$mutasyon"; fi
corepack pnpm check
if [ $db = 1 ]; then corepack pnpm check:db; fi

git add -- "$@"
trap 'git reset -q' ERR
git diff --cached --check
git diff --cached --stat | cat
git commit -q -F "$mesaj"
trap - ERR

git push -q
git fetch -q
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/gelistirme)" ] || { echo "Uzak dal farklı" >&2; exit 1; }
echo "GÖNDERİLDİ $(git log -1 --format='%h %s')"
git status --short
