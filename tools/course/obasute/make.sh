# 長野自動車道 姨捨SA⇔更埴IC（data/obasute_base.json・obasute.json・obasute_up.json）の作り直し。作業フォルダは /tmp/obasute
# 2車線の境の線 lanes.npz は、航空写真の白線から読んで作った物（trace.py。やり直す時だけ使う）
set -e
T=/home/user/touge/tools/course; W=/tmp/obasute; mkdir -p $W/down $W/up; cd $W
[ -f rcl.json ] || python3 $T/obasute/tiles.py | tail -1
[ -f roads_all.json ] || python3 $T/fetch2.py 138.055 36.485 138.14 36.565 | tail -1
for u in down up; do (cd $u; python3 $T/obasute/route.py $u); done
[ -f dem.npz ] || (cp down/route.json .; python3 $T/dem.py | tail -2)
for u in down up; do
  (cd $u; ln -sf ../dem.npz .; ln -sf ../roads_all.json .; ln -sf ../rcl.json .
   SM=6 GMAX=0.06 CELL=12 python3 $T/build_course.py | grep -v ^cross | tail -3
   python3 $T/buildings.py course.json | tail -1)
done
(cd down; FAR_R=13000 FAR_CELL=70 python3 $T/far.py | tail -1; VEG_R=900 python3 $T/veg.py course.json | tail -1)
python3 $T/obasute/town.py

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
