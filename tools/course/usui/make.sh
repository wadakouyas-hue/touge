# 碓氷峠 国道18号 旧道（data/usui.json）の作り直し。作業フォルダは /tmp/usui
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/usui; cd /tmp/usui
[ -f rcl.json ] || python3 $T/usui/tiles.py
python3 $T/usui/route.py
[ -f roads_all.json ] || python3 $T/fetch2.py 138.63 36.335 138.725 36.365 | tail -1
[ -f dem.npz ] || python3 $T/dem.py
[ -f apt.json ] || python3 $T/usui/apt.py >/dev/null   # 旧線（アプトの道）の線
python3 $T/usui/align.py   # 地図の線を、標高データと航空写真で実際の道に合わせる
MONO=1 GMAX=0.12 CELL=10 python3 $T/build_course.py | tail -4
python3 $T/far.py | tail -1
for s in buildings veg sideroads; do python3 $T/$s.py course.json | tail -1; done
python3 $T/usui/town.py course.json
cp course.json /home/user/touge/data/usui.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
