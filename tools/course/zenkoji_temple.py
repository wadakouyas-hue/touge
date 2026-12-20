# 善光寺周回：善光寺の建物に種類を付ける（buildings.py のあとに実行）。地理院の建物の形のうち、中心がいちばん近いものを選ぶ
# 種類 9001=本堂 9002=門（2階建て）9003=堂・鐘楼。高さ=棟の高さ m [推]。境内（大木・石敷き）の円も入れる
import json, sys, numpy as np
CJ = sys.argv[1] if len(sys.argv) > 1 else 'data/zenkoji.json'
d = json.load(open(CJ))
T = [('本堂', (-6, 142), 9001, 29.0), ('山門', (-10, 225), 9002, 20.0), ('仁王門', (-5, 444), 9002, 14.0), ('経蔵', (-61, 171), 9003, 15.0), ('鐘楼', (32, 134), 9003, 9.0)]
C = np.array([[np.mean(b[2::2]), np.mean(b[3::2])] for b in d['bld']])
for name, xz, code, h in T:
    k = int(np.argmin(np.hypot(*(C - np.array(xz)).T)))
    print(name, k, C[k].round(1), 'dist', round(float(np.hypot(*(C[k] - xz))), 1))
    d['bld'][k][0] = h; d['bld'][k][1] = code
d['sacred'] = [[-5, 150, 95]]
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
