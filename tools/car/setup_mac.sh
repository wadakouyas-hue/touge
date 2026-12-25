#!/bin/bash
# Mac で車を作る準備（最初の1回だけ。何度実行してもよい）: bash tools/car/setup_mac.sh
cd "$(dirname "$0")/../.." || exit 1
ng=0; need() { command -v "$1" >/dev/null || { echo "足りない: $1（$2）"; ng=1; }; }
need git "xcode-select --install"; need node "https://nodejs.org の LTS 版"; need npm "node と一緒に入る"; PY=""; for p in python3.14 python3.13 python3.12 python3.11 python3.10 python3; do command -v $p >/dev/null && $p -c 'import sys; sys.exit(sys.version_info < (3, 10))' && { PY=$p; break; }; done
[ -z "$PY" ] && { echo "足りない: Python 3.10 以上（Mac に初めからある物は古い。https://www.python.org/downloads/ の物を入れる）"; ng=1; }
[ -n "$CHROME" ] || [ -e "/Applications/Google Chrome.app" ] || [ -e /usr/bin/google-chrome ] || { echo "足りない: Google Chrome"; ng=1; }
[ $ng = 1 ] && exit 1
npm install --no-fund --no-audit || exit 1
[ -d .venv ] || $PY -m venv .venv || exit 1
.venv/bin/pip install -q numpy scipy shapely pillow fonttools brotli || exit 1
# 画面の字を作り直す元（tools/make_font.py が使う）
[ -d .tools/package/files ] || { mkdir -p .tools && (cd .tools && npm pack @fontsource/noto-sans-jp --silent && tar xzf fontsource-noto-sans-jp-*.tgz) || exit 1; }
mkdir -p "${CARPHOTO:-$HOME/車の写真}"/{lancer_cp9a,impreza_gdb,jimny_jb64}
bash tools/car/serve.sh; mkdir -p /tmp/setup && .venv/bin/python tools/car/cars.py ek9 /tmp/setup && node tools/car/shots.mjs /tmp/setup /tmp/setup ek9 || { echo "車の絵が作れない"; exit 1; }
git push --dry-run origin HEAD:main || { echo "GitHub へ送れない（gh auth login が要る）"; exit 1; }
echo "準備完了。/tmp/setup/ek9_fq.png に車（白いシビック）が写っていれば正常"
