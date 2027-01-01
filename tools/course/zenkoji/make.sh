# 善光寺周回（data/zenkoji.json）の作り直し（v0.165、内側の1周）。作業フォルダは /tmp/zenkoji。old.json = v0.164 の data/zenkoji.json（地形・遠くの山だけ使う。控え: コース資料/善光寺周回/old_v0.164.json）
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/zenkoji; cd /tmp/zenkoji
[ -f old.json ] || cp /mnt/project-files/レースゲーム/コース資料/善光寺周回/old_v0.164.json old.json
python3 $T/zenkoji/route.py
[ -f roads_all.json ] || python3 $T/fetch2.py 138.181 36.656 138.193 36.667 | tail -1
[ -f dem.npz ] || python3 $T/dem.py | tail -2
python3 $T/zenkoji/build.py
for s in buildings veg sideroads; do VEG_R=600 PYTHONHASHSEED=0 python3 $T/$s.py course.json | tail -1; done
python3 $T/zenkoji_temple.py course.json && python3 $T/zenkoji/town.py course.json $1
cp course.json /home/user/touge/data/zenkoji.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
