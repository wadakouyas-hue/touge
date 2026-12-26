# 航空写真の白線から、2車線の境の線を読んで lanes.npz を作り直す。作業フォルダ /tmp/obasute（tiles.py の rcl.json がある所）で実行
#   cen.py   地図の中心線をたどって基準の線を作る（麻績ICの南〜更埴JCTの北東）
#   sides.py 地図の線から、下り線（L）と上り線（R）のおおよその位置
#   strip.py 道をまっすぐに伸ばした航空写真（lane.py が使う。単独でも絵を保存できる）
#   lane.py  白線の位置に合わせてずれを直す　final.py  トンネルのそばは使わず、直線でつなぐ
import os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs('ph', exist_ok=True)
for f in ('cen', 'sides', 'lane', 'final'): subprocess.run([sys.executable, f'{HERE}/trace/{f}.py'], check=True)
shutil.copy('final.npz', f'{HERE}/lanes.npz')
