# マフラーの出口と床の高さを cars.py の数字から取り出し、js/car/underfx.js に書く（v0.130）。車を足した時・後ろの形を直した時に走らせる
#   cd tools/car && python3 make_underfx.py
# 出口の形が別の作り（板・箱）の車は、諸元の exhaust.side を見てゲーム側（js/game/carfx.js）が決める
import os
import shape, cars

rec, orig = [], shape.Car.pipe
def pipe(s, w, h, r, d1=None, side='part', ln=260, mat='metal'):
    d = d1 or s.c['L'] - 25; z = d - s.c['AF'] - s.c['WB'] / 2
    for k in ((1, -1) if side == 'part' else (1,) if side == 'right' else (-1,)):
        p = [round(k * w / 1000, 3), round(h / 1000, 3), round(z / 1000, 3)]
        if p not in rec: rec.append(p)
    return orig(s, w, h, r, d1, side, ln, mat)
shape.Car.pipe = pipe
# pipe() を使わず専用の形で作った出口 (横, 高さ, 前からの距離) mm、左右対称
OWN = {'cayman_987': [(0, 412, 4349)], 'nsx_na1': [(580, 271, 4406)], 'svx_cxw': [(640, 312, 4548)], 'brera_939': [(536, 388, 4322), (444, 388, 4356)]}
rows = []
for i in cars.CARS:
    rec.clear(); s = cars.CARS[i](); c = s.c
    for w, h, d in OWN.get(i, []): rec += [[k * w / 1000, h / 1000, round((d - c['AF'] - c['WB'] / 2) / 1000, 3)] for k in (1, -1)]
    rows.append(f"  {i}: {{ gc: {c['gc'] / 1000}, tips: {rec} }},"); print(rows[-1])
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../js/car/underfx.js')
open(out, 'w').write('// tools/car/make_underfx.py が書く表（手で直さない）。gc = 床の高さ m、tips = マフラーの出口 [右, 地面からの高さ, 後ろ（ホイールベースの中央から）] m\nexport const UNDER = {\n' + '\n'.join(rows) + '\n};\n')
