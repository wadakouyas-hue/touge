# 志賀草津道路 渋峠 国道292号（data/shibu.json）の作り直し。作業フォルダは /tmp/shibu
set -e
T=/home/user/touge/tools/course; mkdir -p /tmp/shibu; cd /tmp/shibu
[ -f rcl.json ] || python3 $T/shibu/tiles.py | tail -1
python3 $T/shibu/route.py | sed -n 1,9p
[ -f roads_all.json ] || python3 $T/fetch2.py 138.48 36.61 138.58 36.695 | tail -1
[ -f dem.npz ] || python3 $T/dem.py | tail -2
python3 $T/shibu/align.py   # 地図の線を、標高データと航空写真で実際の道に合わせる
SM=1.5 GMAX=0.10 CELL=${CELL:-12} python3 $T/build_course.py | grep -v ^cross | tail -20
FAR_R=13000 FAR_CELL=70 python3 $T/far.py | tail -1
for s in buildings veg sideroads; do VEG_R=1500 python3 $T/$s.py course.json | tail -1; done
cp course.json raw.json; python3 $T/shibu/town.py course.json   # 道幅・待避所・駐車場・植生・目印
cp course.json /home/user/touge/data/shibu.json

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
