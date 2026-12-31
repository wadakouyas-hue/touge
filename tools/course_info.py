# コース選択画面用のまとめ（data/courses_info.json）を作る。コースを足したら実行し直す
#   python3 tools/course_info.py
import json, math
FILES = {'asakawa': 'course', 'togakushi': 'togakushi', 'kinasa': 'kinasa', 'nanamagari': 'nana', 'sanada': 'sanada', 'venus': 'venus', 'usui': 'usui', 'azusa': 'azusa', 'shibu': 'shibu', 'norikura': 'norikura', 'nagano_ex': 'obasute', 'nagano_ex/rev': 'obasute_up', 'zenkoji': 'zenkoji', 'gunsai_b': 'gunsai_b',
         'mw_circle_s': 'mwave_circle_s', 'mw_circle_l': 'mwave_circle_l', 'mw_slalom': 'mwave_slalom', 'mw_gymkhana': 'mwave_gymkhana', 'mw_drift': 'mwave_drift'}
FLIP = {'gunsai_b', 'kinasa'}  # main.js の COURSES の flip と合わせる（データの逆向きが順走）
out = {}
for cid, f in FILES.items():
    d = json.load(open(f'data/{f}.json')); P = d['pts']; loop = bool(d.get('loop'))
    Q = P + [P[0]] if loop else P[d['startIdx']:d['finishIdx'] + 1]
    s = [0]
    for a, b in zip(Q, Q[1:]): s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    N = 800 if s[-1] > 6000 else 300; line = []; prof = []; j = 0
    for k in range(N + 1):
        t = s[-1] * k / N
        while j < len(s) - 2 and s[j + 1] < t: j += 1
        line.append([round(Q[j][0], 1), round(Q[j][1], 1)]); prof.append(round(Q[j][2], 1))
    # pt0 = 図の線の順走側の端から、測点 Pt.0（スタートの線）までの m（course.js の setStations と同じ決め方）
    seg = lambda a, b: sum(math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]) for k in range(a, b))
    pt0 = seg(0, d['startIdx']) if loop else seg(min(d['finishIdx'], len(P) - 26), d['finishIdx']) if cid in FLIP else 0
    ys = [p[2] for p in Q]
    w = sorted(p[3] for p in Q)
    out[cid] = {'dataId': d['id'], 'loop': loop, 'length': round(s[-1]), 'pt0': round(pt0, 1), 'min': round(min(ys)), 'max': round(max(ys)), 'width': round(sum(w) / len(w), 1), 'line': line, 'prof': prof}
    if d.get('event'):  # エムウェーブ練習場：道ではなく舗装面の上のコース
        out[cid].update(pad=True, cones=sum(c[2] == d['event'] for c in json.load(open(f"data/{d['base']}.json"))['cones']))
    print(cid, out[cid]['length'], out[cid]['min'], out[cid]['max'], out[cid]['width'])
out['nagano_ex']['rev'] = out.pop('nagano_ex/rev')  # 高速道路：反対側の車線（main.js の revFile）
json.dump(out, open('data/courses_info.json', 'w'), separators=(',', ':'))
