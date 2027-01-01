# 乗鞍エコーライン 県道84号（data/norikura.json）の作り直し。作業フォルダは /tmp/norikura
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/norikura; cd /tmp/norikura
[ -f rcl.json ] || python3 $T/norikura/tiles.py | tail -1
python3 $T/norikura/route.py | sed -n 1,9p
[ -f roads_all.json ] || python3 $T/fetch2.py 137.535 36.10 137.64 36.135 | tail -1
[ -f dem.npz ] || python3 $T/dem.py | tail -2
python3 $T/norikura/align.py   # 地図の線を、標高データと航空写真で実際の道に合わせる（確かめる絵は strip.py・plan.py）
SM=1.5 GMAX=0.12 CELL=${CELL:-12} python3 $T/build_course.py | grep -v ^cross | tail -20
FAR_R=14000 FAR_CELL=70 python3 $T/far.py | tail -1
for s in buildings veg sideroads; do VEG_R=1500 python3 $T/$s.py course.json | tail -1; done
cp course.json raw.json; python3 $T/norikura/town.py course.json   # 道幅・待避所・植生・目印
cp course.json /home/user/touge/data/norikura.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
