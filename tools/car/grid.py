"""写真の一部を大きくして、px の目盛りを重ねる。目盛りの数字は元の写真の px（photojoint.py・photocam.py に書く値）。
使い方: python3 grid.py <id> <写真のファイル名> <左,上,右,下> <倍率> <保存先.png>"""
import os, sys
from PIL import Image, ImageDraw
import photos

cid, name, box, k, out = sys.argv[1:6]; k = int(k); x0, y0, x1, y1 = map(int, box.split(','))
im = Image.open(os.path.join(photos.folder(cid), name)).convert('RGB'); print(name, '元の大きさ', im.size)
im = im.crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.BICUBIC); d = ImageDraw.Draw(im)
g = 10 if k >= 4 else 20
for x in range((x0 // g + 1) * g, x1, g):
    d.line([((x - x0) * k, 0), ((x - x0) * k, im.height)], fill=(255, 160, 0) if x % (g * 5) == 0 else (90, 190, 90))
    if x % (g * 2) == 0: d.text(((x - x0) * k + 2, 1), str(x), fill=(255, 0, 0))
for y in range((y0 // g + 1) * g, y1, g):
    d.line([(0, (y - y0) * k), (im.width, (y - y0) * k)], fill=(255, 160, 0) if y % (g * 5) == 0 else (90, 190, 90)); d.text((1, (y - y0) * k + 1), str(y), fill=(255, 0, 0))
im.save(out)
