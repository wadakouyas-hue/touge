# 善光寺〜七曲り（data/nana.json）の作り直し。作業フォルダは /tmp/nana
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/nana; cd /tmp/nana
[ -f rcl.json ] || python3 $T/nana/tiles.py
python3 $T/nana/route.py
[ -f roads_all.json ] || python3 $T/fetch2.py 138.160 36.655 138.200 36.692 | tail -1
[ -f dem.npz ] || python3 $T/dem.py
GMAX=0.19 CELL=8 python3 $T/build_course.py | tail -4
python3 $T/far.py | tail -1
python3 $T/edges.py course.json | tail -1
SHOULDER=0 MINW=5.4 python3 $T/apply_edges.py course.json | sed -n 1,2p
for s in buildings veg sideroads; do python3 $T/$s.py course.json | tail -1; done
python3 $T/nana/town.py course.json
cp course.json /home/user/touge/data/nana.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
