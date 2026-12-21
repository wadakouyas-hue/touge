# コース選択画面用のまとめ（data/courses_info.json）を作る。コースを足したら実行し直す
#   python3 tools/course_info.py
import json, math
FILES = {'asakawa': 'course', 'togakushi': 'togakushi', 'zenkoji': 'zenkoji', 'gunsai_a': 'gunsai_a', 'gunsai_b': 'gunsai_b'}
out = {}
for cid, f in FILES.items():
    d = json.load(open(f'data/{f}.json')); P = d['pts']; loop = bool(d.get('loop'))
    Q = P + [P[0]] if loop else P[d['startIdx']:d['finishIdx'] + 1]
    s = [0]
    for a, b in zip(Q, Q[1:]): s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    N = 260; line = []; prof = []; j = 0
    for k in range(N + 1):
        t = s[-1] * k / N
        while j < len(s) - 2 and s[j + 1] < t: j += 1
        line.append([round(Q[j][0], 1), round(Q[j][1], 1)]); prof.append(round(Q[j][2], 1))
    ys = [p[2] for p in Q]
    w = sorted(p[3] for p in Q)
    out[cid] = {'dataId': d['id'], 'loop': loop, 'length': round(s[-1]), 'min': round(min(ys)), 'max': round(max(ys)), 'width': round(sum(w) / len(w), 1), 'line': line, 'prof': prof}
    print(cid, out[cid]['length'], out[cid]['min'], out[cid]['max'], out[cid]['width'])
json.dump(out, open('data/courses_info.json', 'w'), separators=(',', ':'))
