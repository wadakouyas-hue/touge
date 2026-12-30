#!/bin/bash
# 車は環境変数 AICAR（無しは CR-X）、FITALL に部品の JSON を入れると全コースその部品で走る（CR-X の作り方は CLAUDE.md）
# 全コース・両向きの学習を4つずつ同時に走らせる：bash tools/ai/all.sh <保存先> <時間の倍率（1 = 約40分）>
cd "$(dirname "$0")/../.."; OUT=${1:-/tmp/ai_all}; K=${2:-1}; mkdir -p "$OUT"; export OUT K
{ echo "obasute f 560"; echo "obasute_up f 560"; for d in f r; do echo "zenkoji $d 700"; echo "kinasa $d 700"; for c in venus usui azusa shibu norikura course togakushi; do echo "$c $d 560"; done; echo "sanada $d 500"; echo "nana $d 420"; echo "gunsai_b $d 240"; for m in circle_s circle_l slalom gymkhana drift; do echo "mwave_$m $d 110"; done; done; } | sort -k3 -n -r |
xargs -P 4 -L 1 bash -c 'case $0 in mwave_gymkhana|mwave_drift) F="{\"tire\":\"sportRadial\"}";; mwave_slalom) F="{\"tire\":\"sport\"}";; *) F="{}";; esac; [ -n "$FITALL" ] && F="$FITALL"; node tools/ai/learn.mjs $0 $1 $(python3 -c "print(int($2*$K))") "$OUT" "$F" >> "$OUT/log.txt" 2>&1'
echo 終わり >> "$OUT/log.txt"
