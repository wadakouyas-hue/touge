"""車を作り、写真と同じ向きで撮って、写真（左）とモデル（右）を並べる。形を直すたびに実行する（要 http.server 8123）。
使い方: python3 build.py <id> <保存先フォルダ> [写真キー 左,上,右,下]   範囲（写真の px）を付けると、そこだけ大きく並べる
出る物: <id>.glb、cmp_<写真キー>.png。ホイールと窓の表 js/car/looks.js のこの車の行も書き直す。写真と並べた絵は repo に入れない"""
import json, os, subprocess, sys
from PIL import Image
import photocam, photos

here = os.path.dirname(os.path.abspath(__file__)); cid, out = sys.argv[1:3]; out = os.path.abspath(out); os.makedirs(out, exist_ok=True); src = photos.folder(cid)
subprocess.run([sys.executable, 'cars.py', cid, out], cwd=here, check=True)
looks = os.path.join(here, '../../js/car/looks.js'); L = open(looks, encoding='utf-8').read().rstrip('\n').split('\n')
row = f'  {cid}: {json.dumps(json.load(open(f"/tmp/look_{cid}.json")))},'; at = [i for i, x in enumerate(L) if x.startswith(f'  {cid}:')]
if at: L[at[0]] = row
else: L.insert(len(L) - 1, row)  # 最後の行は };
open(looks, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
subprocess.run([sys.executable, 'photocam.py', cid, src, f'{out}/{cid}.glb', out], cwd=here, check=True)
only = (sys.argv[3], tuple(map(int, sys.argv[4].split(',')))) if len(sys.argv) > 4 else None
photocam.use(cid)
for k, v in photocam.PH.items():
    if only and k != only[0]: continue
    a = Image.open(f'{src}/{v[0]}').convert('RGB').resize((v[1], v[2])); b = Image.open(f'{out}/m_{k}.png').convert('RGB'); s = b.width / v[1]
    x = only[1] if only else (0, 0, v[1], v[2]); W, H = 900, round(900 * (x[3] - x[1]) / (x[2] - x[0]))
    o = Image.new('RGB', (W * 2, H)); o.paste(a.crop(x).resize((W, H), Image.BICUBIC), (0, 0)); o.paste(b.crop([round(q * s) for q in x]).resize((W, H), Image.BICUBIC), (W, 0)); o.save(f'{out}/cmp_{k}.png'); print(f'{out}/cmp_{k}.png')
