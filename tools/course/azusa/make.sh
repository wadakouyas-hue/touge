# 梓川のダム街道 国道158号（data/azusa.json）の作り直し。作業フォルダは /tmp/azusa
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/azusa; cd /tmp/azusa
[ -f rcl.json ] || python3 $T/azusa/tiles.py | tail -1
python3 $T/azusa/route.py | sed -n 1,9p
[ -f roads_all.json ] || python3 $T/fetch2.py 137.70 36.12 137.80 36.19 | tail -1
[ -f dem.npz ] || python3 $T/dem.py | tail -2
ENDFLAT=1 GMAX=0.08 CELL=12 python3 $T/build_course.py | grep -v ^cross | tail -20
FAR_R=13000 FAR_CELL=70 python3 $T/far.py | tail -1
for s in buildings veg sideroads; do python3 $T/$s.py course.json | tail -1; done
python3 $T/azusa/town.py course.json
cp course.json /home/user/touge/data/azusa.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
