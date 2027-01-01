# 真田線 地蔵峠（data/sanada.json）の作り直し。作業フォルダは /tmp/sanada
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/sanada; cd /tmp/sanada
[ -f rcl.json ] || python3 $T/sanada/tiles.py
python3 $T/sanada/route.py
[ -f roads_all.json ] || python3 $T/fetch2.py 138.215 36.500 138.255 36.555 | tail -1
[ -f dem.npz ] || python3 $T/dem.py
python3 $T/sanada/align.py   # 地図の線を、標高データと航空写真で実際の道に合わせる
GMAX=0.13 CELL=10 python3 $T/build_course.py | tail -4
python3 $T/far.py | tail -1
for s in buildings veg sideroads; do python3 $T/$s.py course.json | tail -1; done   # 道路縁は記号の幅（約20m）なので、道幅は town.py で決める
python3 $T/sanada/town.py course.json
cp course.json /home/user/touge/data/sanada.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
