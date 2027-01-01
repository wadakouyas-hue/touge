# 国道406号（data/kinasa.json）の作り直し（v0.174）。約20秒。作業フォルダ /tmp/r406 が空の時は、先にそこで
#   fetch2.py 138.0 36.645 138.192 36.695 と dem.py を済ませ、前の版のデータ（コース資料/国道406号/old_v0.173.json）を old/kinasa_v0.173.json に置く
# 順番: extend.py（横ずれの直し・西長野交差点までの延長）→ 道・高さ・幅・地形 → 建物・植生・横道 → town.py（道幅の固定・枝道・歩道・目印）→ data/kinasa.json → course_info.py
set -e
T=/home/user/touge/tools/course; cd /tmp/r406
python3 $T/kinasa/extend.py $T/kinasa/route.json old/kinasa_v0.173.json && python3 $T/build_course.py | grep "^len\|^terrain" && FAR_R=16000 FAR_CELL=90 python3 $T/far.py | tail -1 && python3 $T/edges.py course.json | tail -1 && MINW=5.8 python3 $T/apply_edges.py course.json | sed -n 1,2p
for s in buildings veg sideroads; do python3 $T/$s.py course.json | tail -1; done
cp course.json base.json   # ここまでは道が同じなら同じ。目印だけ直す時は: cd /tmp/r406 && cp base.json course.json && python3 town.py course.json && cp course.json data/
python3 $T/kinasa/town.py course.json && cp course.json /home/user/touge/data/kinasa.json && cd /home/user/touge && python3 tools/course_info.py | tail -1

(cd /home/user/touge && python3 tools/course/fake_names.py)   # 看板などの実名を架空の名前に（v0.182）
