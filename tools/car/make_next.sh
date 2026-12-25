#!/bin/bash
# 写真がそろった車を、1台ごとに新しい会話で順に作る: bash tools/car/make_next.sh [台数。無指定は1]
# 人の確認なしで公開（git push）まで進む。1台が合格して公開まで済んだ時だけ次へ進む。途中で止まった時は、同じ命令で続きから始まる
cd "$(dirname "$0")/../.." || exit 1
N=${1:-1}; P="${CARPHOTO:-$HOME/車の写真}"; run=(claude); command -v caffeinate >/dev/null && run=(caffeinate -i claude) # 動いている間、Mac を眠らせない
for ((i = 1; i <= N; i++)); do
  id=""; for d in "$P"/*/; do d=${d%/}; [ -e "$d/済.txt" ] || [ -e "$d/保留.txt" ] && continue
    n=$(find "$d" -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.webp' -o -iname '*.heic' \) | wc -l); [ "$n" -ge 4 ] && { id=$(basename "$d"); break; }; done
  [ -z "$id" ] && { echo "写真が4枚以上そろった車はもうない"; exit 0; }
  echo "=== $id を始める（$i / $N）"
  "${run[@]}" -p "tools/car/docs/手順書.md を最初から最後まで読み、その手順で $id を1台だけ作って公開まで進める。ほかの車には手を付けない。" \
    --permission-mode auto --permission-prompts none --allowedTools "Read" "Edit" "Write" "WebSearch" "WebFetch" "Bash(git push origin HEAD:main)" || { echo "$id の途中で止まった。同じ命令で続きから始められる"; exit 1; }
  if [ -e "$P/$id/保留.txt" ]; then echo "$id は保留: $(cat "$P/$id/保留.txt")"; continue; fi
  git fetch -q origin; if [ ! -e "$P/$id/済.txt" ] || [ -n "$(git status --porcelain)" ] || [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then echo "$id は公開まで終わっていない。続きは同じ命令で"; exit 1; fi
  echo "=== $id 完了"
done
