# ビーナスライン（data/venus.json）の作り直し。作業フォルダは /tmp/venus
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/venus; cd /tmp/venus
[ -f rcl.json ] || python3 $T/venus/tiles.py
python3 $T/venus/route.py      # 地図の線は航空写真の道と合っている（ずれの直しは不要）
[ -f roads_all.json ] || python3 $T/fetch2.py 138.155 36.085 138.25 36.12 | tail -1
[ -f dem.npz ] || python3 $T/dem.py
GMAX=0.13 CELL=12 python3 $T/build_course.py | tail -4
FAR_R=13000 python3 $T/far.py | tail -1
python3 $T/buildings.py course.json | tail -1; VEG_R=1800 python3 $T/veg.py course.json | tail -1; python3 $T/sideroads.py course.json | tail -1
python3 $T/venus/town.py course.json
cp course.json /home/user/touge/data/venus.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
