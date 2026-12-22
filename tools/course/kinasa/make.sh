# 国道406号（data/kinasa.json）の作り直し。作業フォルダ（/tmp/r406）に route.json（このフォルダの物。洞門3か所の種類は直し済み）を置き、
# fetch2.py 138.0 36.645 138.192 36.695 と dem.py を済ませてから実行する。最後に course.json を data/kinasa.json へ、続けて tools/course_info.py
set -e
T=/home/user/touge/tools/course; cd /tmp/r406
python3 $T/build_course.py | grep -v ^cross | tail -12
FAR_R=16000 FAR_CELL=90 python3 $T/far.py | tail -1
python3 $T/edges.py course.json | tail -1
MINW=5.8 python3 $T/apply_edges.py course.json | sed -n 1,2p
for s in buildings veg sideroads; do python3 $T/$s.py course.json | tail -1; done
python3 $T/kinasa_town.py course.json
ls -la course.json
