# 浅川ループライン（data/course.json）の作り直し。作業フォルダは /tmp/asakawa。old.json = v0.158 の data/course.json（git show v0.158 の版。/mnt/project-files/レースゲーム/コース資料/浅川ループライン/old_v0.158.json にも控え）
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/asakawa; cd /tmp/asakawa
[ -f old.json ] || cp /mnt/project-files/レースゲーム/コース資料/浅川ループライン/old_v0.158.json old.json
[ -f rcl.json ] || python3 $T/asakawa/tiles.py | tail -1
python3 $T/asakawa/route.py
[ -f roads_all.json ] || python3 $T/fetch2.py 138.13 36.675 138.21 36.725 | tail -1
[ -f dem.npz ] || python3 $T/dem.py | tail -2
python3 $T/asakawa/town.py build
for s in buildings veg sideroads; do VEG_R=${VEG_R:-600} PYTHONHASHSEED=0 python3 $T/$s.py course.json | tail -1; done
python3 $T/asakawa/town.py deco
cp course.json /home/user/touge/data/course.json; python3 $T/asakawa_town.py

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
