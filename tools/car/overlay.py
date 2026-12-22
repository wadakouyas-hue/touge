# 三面図と、作ったモデルの横・正面の図を重ねる（EP3）: python3 tools/car/overlay.py <shot_car の保存先の頭> <保存先.png>
import sys; from PIL import Image, ImageChops
src = Image.open('/mnt/project-files/レースゲーム/車モデル資料/ep3/ホンダ公式_三面図.png').convert('L'); q, out = sys.argv[1:3]; S = 2  # 2倍の大きさで
o = Image.new('RGB', (1800, 1360), 'white')
def put(name, w, h, box, k, cx, gy, at):
    # box=図の範囲、k=図の1px の mm、cx=図の中で画面中央になる px、gy=地面の px。モデルの図は 200px/m、地面は中央から 0.72m 下
    m = Image.open(f'{q}_{name}.png').convert('RGB').resize((w * S, h * S)); f = k * .2 * S
    d = src.crop(box).resize((round((box[2] - box[0]) * f), round((box[3] - box[1]) * f)), 3); L = Image.new('L', m.size, 255)
    L.paste(d, (round(w * S / 2 - (cx - box[0]) * f), round((h / 2 + 144) * S - (gy - box[1]) * f)))
    r = Image.merge('RGB', (Image.new('L', m.size, 255), L, L)); o.paste(ImageChops.multiply(m, r), at)
put('side', 900, 340, (0, 0, 312, 135), 4135 / 285, 14.5 + (817 + 1285) * 285 / 4135, 132.5, (0, 0))
put('front', 450, 340, (328, 0, 490, 135), 1695 / 134.5, 407.8, 133.5, (450, 680))
o.save(out)
