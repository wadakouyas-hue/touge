// 景色の追加分（v0.146、yas 2026-12-28「陽炎とか雲の種類みたいな気象現象」「超激レア枠でUFO…皆神山にオカルト話」）。使うのは sights.js
//   気象現象は板1枚（模様は描く計算の中）。雲は1回の走行に1つまで。出ていない物は描く命令も計算も0。割合・大きさ・場所は Claude が決めた値 [推]
import * as THREE from 'three';
import { shapeOf, KIND } from './critters.js';
const h = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); }, D = Math.PI / 180;
export const MORE = [
  // 雲（十種雲形と、めずらしい形）
  ['wata', 'わた雲', 1, '春から秋の晴れた昼', '綿をちぎったような雲。積雲ともいい、底が平らにそろいます。'],
  ['nyudo', '入道雲', 1, '夏の晴れやくもりの昼', '強い日ざしで上へ伸びた雲。急な雨や雷の前ぶれになります。'],
  ['kanatoko', 'かなとこ雲', 2, '夏の午後', '入道雲の頭が空の天井に当たり、横へ広がった形です。'],
  ['suji', 'すじ雲', 1, '晴れた昼（秋に多い）', 'いちばん高い空にできる、氷の粒の雲。はけでなでたような形です。'],
  ['uroko', 'うろこ雲', 1, '秋の昼', '小さな雲の粒が、魚のうろこのように並びます。'],
  ['hitsuji', 'ひつじ雲', 1, '秋や春の昼', 'うろこ雲より低く、ひとつひとつが大きな雲。羊の群れのようです。'],
  ['lens', 'レンズ雲', 2, '山の近くの晴れた昼（冬と春に多い）', '山を越える強い風でできる、つるりとした雲。UFOと見まちがえる人もいます。'],
  ['chibusa', '乳房雲', 3, '夏のくもりの日の夕方近く', '雲の底から、こぶが垂れ下がった形。発達した雲の下で見られます。'],
  ['nami', '波雲', 3, '晴れやくもりの昼', '空気の層の境で起きた渦が、くだける波の形になった雲。数分で消えます。'],
  ['ana', '穴あき雲', 3, '秋から春の昼', 'うすい雲の一部が氷になって落ち、丸い穴があきます。'],
  // 光
  ['saiun', '彩雲', 2, '晴れた昼（太陽の近く）', '雲の水の粒で光が曲がり、虹色に色づきます。昔から吉兆とされます。'],
  ['genjitsu', '幻日', 2, '晴れた朝や夕方', '太陽の左右に現れる、もうひとつの光。氷の粒がプリズムになります。'],
  ['arc', '環水平アーク', 3, '夏の晴れた昼ごろ', '太陽の下に、水平に伸びる虹色の帯。太陽が高い季節だけに見えます。'],
  ['venus', 'ビーナスベルト', 1, '晴れた日の出前・日の入り後', '太陽と反対の空にできる桃色の帯。下の青黒い部分は、地球の影です。'],
  ['hakko', '白虹', 3, '朝もやや霧が出て、日が差す時', '霧の細かい粒でできる、色の無い白い虹です。'],
  ['brocken', 'ブロッケン現象', 3, '霧が出て、低い日が後ろから差す時', '霧に映った自分の影のまわりに、虹色の輪ができます。'],
  ['hankou', '反薄明光線', 3, '晴れた日の入りごろ', '夕日の光の筋が空を渡り、反対側の空の1点に集まって見えます。'],
  ['shaft', '遠くの雨柱', 2, '夏のくもりの昼', '遠くの雲の下だけに降る雨が、灰色の幕のように見えます。'],
  ['aurora', '低緯度オーロラ', 3, '晴れた夜・北の空', '大きな太陽の活動の後、北の低い空がうっすら赤くなります。2024年5月には、本州でも写真に写りました。'],
  ['train', '人工衛星の列', 2, '晴れた日の明け方や夕暮れ', '打ち上げられたばかりの衛星が、一列に並んで進みます。よくUFOと間違われます。'],
  ['fireball', '大火球', 3, '晴れた夜', '特に明るい流れ星。数秒だけ、あたりが明るくなることもあります。'],
  // 地面の近く
  ['kagero', '陽炎（かげろう）', 1, '夏の晴れた昼', '熱い路面の上で空気の濃さが変わり、向こうの景色がゆらゆら揺れます。'],
  ['nigemizu', '逃げ水', 1, '夏の晴れた昼', '道の先に水たまりが見えますが、近づくと逃げます。空の色が映った蜃気楼の一種です。'],
  ['tsumuji', 'つむじ風', 2, '春から秋の晴れた昼', '日なたで温まった空気が回りながら上がり、枯れ葉を巻き上げます。'],
];
export const RARE = [
  ['ufo', '空飛ぶ円盤', '夜', '急に止まり、急に曲がる光る円盤。地蔵峠のそばの皆神山には、昔から不思議な話が多くあります。'],
  ['cigar', '葉巻型UFO', '夜', '窓の並んだ細長い影が、音も無く進みます。'],
  ['tri', '三角のUFO', '夜', '三つの角が光る、黒い三角。1989年からベルギーで目撃が相次ぎました。'],
  ['fleet', '光の編隊', '夜', '並んだ光が、いっせいに向きを変えます。衛星の列とは動きが違います。'],
  ['cattle', '牛をさらうUFO', '夜・道ばたの空き地', '牛が光の中を上っていきます。後で無事に帰してくれます。'],
  ['mina', '皆神山の発光', '夜・地蔵峠コース（皆神山の方向）', '1960年代の松代群発地震で、皆神山のあたりの空が白く光る様子が実際に撮影されました。'],
  ['pyramid', '光るピラミッド', '夜・地蔵峠コース（皆神山の方向）', '皆神山は大昔のピラミッドだ、という説にちなんだ冗談です。本当は溶岩でできた山です。'],
  ['kitsunebi', '狐火', '夜・山や里', '山すそに、青白い火が一列に並びます。狐の嫁入りの行列ともいわれます。'],
  ['hitodama', '人魂', '夏の夜', '尾を引いて、ふわふわと飛ぶ青い火の玉です。'],
  ['ryu', '龍', '雨やくもりの昼', '雲の間をうねって進む龍。戸隠には九頭龍の伝説があります。'],
  ['daidara', 'だいだらぼっち', 'くもりや霧の日、夕暮れ', '山より大きな巨人。信州には、足跡が池になったという話が各地にあります。'],
  ['station', '存在しない駅', '夜・道ばたの空き地', '線路の無い所に、明かりのついた駅。列車が来ても、乗らないように。'],
];
export const CLOUDS = ['wata', 'nyudo', 'kanatoko', 'suji', 'uroko', 'hitsuji', 'lens', 'chibusa', 'nami', 'ana'];

// ---- 抽選 ----
// o = rollSights の材料＋ mist（霧）・id（コースのデータ名）。rnd は試験で差し替える
export function rollMore(o, R = Math.random) {
  const { season, w, time, el, sr, ss, hi, mist, spots, id } = o, P = [], add = (k, p) => { if (R() < p) P.push([R(), k]); }, clear = w === 'clear', calm = clear || w === 'cloudy', day = el > 6, warm = season !== 'winter', noon = (sr + ss) / 2, eve = time > noon, mistSun = calm && mist && !mist.sea && el > 2, night = el < -7 || eve && el < -3;
  if (clear && warm && el > 14) add('saiun', 0.14); if (clear && el > 4 && el < 32) add('genjitsu', 0.18);
  if (clear && season === 'summer' && el > 62) add('arc', 0.12);
  if (clear && (eve ? el < 3 && el > -5 : el < -0.5 && el > -7)) add('venus', 0.6); if (clear && eve && el > -3 && el < 5) add('hankou', 0.2);
  if (mistSun && el > 5 && el < 32) add('hakko', 0.12); if (mistSun && el > 2 && el < 12) add('brocken', 0.13);
  if (w === 'cloudy' && season === 'summer' && day) add('shaft', 0.35);
  if (clear && night) { add('aurora', 0.06); add('fireball', 0.13); } if (clear && el > -16 && el < (eve ? 5 : -4)) add('train', 0.14);
  if (clear && season === 'summer' && el > 42) { add('kagero', 0.55); add('nigemizu', 0.5); } if (clear && warm && el > 25) add('tsumuji', 0.2);
  // 雲：その日の季節と天気に合う物から1つ
  const C = []; const c = (k, p) => { if (p > 0) C.push([k, p]); };
  if (calm && day && !(mist && !mist.sea)) { c('wata', clear && warm ? 5 : 0); c('nyudo', season === 'summer' ? 5 : 0); c('kanatoko', season === 'summer' && eve ? 2 : 0); c('suji', clear ? (season === 'autumn' ? 4 : 2) : 0); c('uroko', season === 'autumn' ? 4 : 0); c('hitsuji', season === 'autumn' || season === 'spring' ? 4 : 0); c('lens', clear && hi > 700 ? (warm && season !== 'spring' ? 0.8 : 3) : 0); c('chibusa', season === 'summer' && w === 'cloudy' && eve ? 0.7 : 0); c('nami', 0.3); c('ana', season !== 'summer' ? 0.35 : 0); }
  let cloud = null; if (C.length && R() < 0.6) { let r = R() * C.reduce((a, b) => a + b[1], 0); cloud = C[0][0]; for (const [k, p] of C) if ((r -= p) < 0) { cloud = k; break; } }
  // 超激レア：1回の走行につき 昼 0.5%・夜 3%（全体で約1%。地蔵峠コースは2倍）
  const U = [], sana = id === 'sanada_jizo'; let ur = null;
  if (night && calm) U.push('ufo', 'cigar', 'tri', 'fleet', ...(sana ? ['mina', 'mina', 'pyramid'] : []));
  if (night) { U.push('kitsunebi'); if (season === 'summer') U.push('hitodama'); if (spots) U.push('cattle', 'station'); }
  if (!clear && day) U.push('ryu'); if (!night && (w !== 'clear' || mist || el < 6)) U.push('daidara');
  if (U.length && R() < (night ? 0.03 : 0.005) * (sana ? 2 : 1)) ur = U[Math.floor(R() * U.length)];
  return { P, cloud, ur };
}

// ---- 空の板 ---- p [方位の幅の半分, 下, 上]、f 模様、amp(up 太陽の高さ度, dark 0〜1, st)、az 向き（sun 太陽・anti 反対・road 道の向き・数字は方位）、aims 図鑑の判定 [方位の差, 高さ]、plus 光を足す
const cloudAmp = (up, dark, st) => st(-2, 5, up), LIT = 'vec3 hiC = mix(vec3(1.0, 1.0, 1.0), vec3(1.0, 0.80, 0.62), low), loC = mix(vec3(0.66, 0.73, 0.82), vec3(0.58, 0.48, 0.52), low);';
const cl = (p, f, aims, o = {}) => ({ p, f: LIT + f, amp: cloudAmp, az: 'road', aims, ...o });
const Q = 'vec2 q = vec2(sin(vP.x), cos(vP.x)) / max(tan(vP.y + 0.05), 0.06); q.x += t * 0.004;'; // 高い雲の層を真下から見た平面
export const SKY2 = {
  wata: cl([1.15, 0.03, 0.42], `float n = f3(vP * vec2(15.0, 19.0) + seed + t * 0.01), best = -1.0, sh = 0.0; for (int i = 0; i < 5; i++) { float k = float(i), w = 0.12 + 0.10 * h1(k + seed), b = 0.09 + 0.13 * h1(k * 3.1 + seed); vec2 e = vec2(vP.x + 0.92 - k * 0.45 - 0.12 * h1(k * 7.0 + seed), vP.y - b);
    float dn = (1.0 - length(vec2(e.x, max(e.y, 0.0) * 1.5) / w) + (n - 0.5) * 1.1) * smoothstep(-0.014, 0.004, e.y + (n - 0.5) * 0.02); if (dn > best) { best = dn; sh = clamp(e.y / w * 1.5, 0.0, 1.0); } } c = mix(loC, hiC, smoothstep(0.0, 0.55, sh + (n - 0.5) * 0.7)); al = smoothstep(0.05, 0.32, best) * 0.95;`, [[-0.47, 0.17], [-0.02, 0.17], [0.4, 0.17]]),
  nyudo: cl([0.75, -0.02, 0.50], `float n = f3(vP * 13.0 + vec2(seed, -t * 0.012)), y = vP.y, w = 0.36 - 0.42 * y - 0.05 * sin(y * 26.0 + seed); float dn = w - abs(vP.x + 0.05 * sin(y * 9.0)) + (n - 0.5) * 0.24 - smoothstep(0.30, 0.46, y) * 0.3; float sd = clamp(0.5 + vP.x * 1.4 + (n - 0.5) * 1.8 + y * 0.8, 0.0, 1.0);
    c = mix(loC, hiC, sd); al = smoothstep(0.0, 0.035, dn) * smoothstep(-0.02, 0.05, y) * 0.97;`, [[0, 0.2], [0, 0.12]]),
  kanatoko: cl([1.0, -0.02, 0.44], `float n = f3(vP * vec2(11.0, 16.0) + seed), y = vP.y, top = smoothstep(0.24, 0.31, y), w = mix(0.20 - 0.12 * y, 0.62 + (y - 0.31) * 1.2, top); float dn = w - abs(vP.x + 0.10 * top) + (n - 0.5) * mix(0.16, 0.12, top); dn = min(dn, (0.36 - y) * 3.0 + (n - 0.5) * 0.02);
    c = mix(loC, hiC, clamp(0.45 + (n - 0.5) * 1.6 + vP.x * 0.9 + top * 0.25, 0.0, 1.0)); al = smoothstep(0.0, mix(0.03, 0.09, top), dn) * smoothstep(-0.02, 0.04, y) * 0.96;`, [[0, 0.2], [0, 0.3]]),
  suji: cl([1.3, 0.10, 0.85], `vec2 r = vec2(vP.x * 0.88 + vP.y * 0.47, vP.y * 0.88 - vP.x * 0.47); r.y += 0.05 * sin(r.x * 5.0 + seed); float n = n2(vec2(r.x * 3.0 + t * 0.004, r.y * 52.0) + seed) * 0.6 + n2(vec2(r.x * 7.0, r.y * 120.0)) * 0.4, m = n2(r * vec2(2.6, 5.0) + seed * 1.7);
    c = hiC; al = smoothstep(0.38, 0.85, n) * smoothstep(0.35, 0.75, m) * 0.85 * smoothstep(0.10, 0.2, vP.y) * (1.0 - smoothstep(0.7, 0.85, vP.y)) * (1.0 - smoothstep(1.0, 1.3, abs(vP.x)));`, [[0, 0.3], [-0.3, 0.3], [0.3, 0.3]]),
  uroko: cl([1.3, 0.09, 0.95], `${Q} float n = n2(q * 15.0 + seed), m = n2(q * 1.5 + seed); c = mix(loC, hiC, smoothstep(0.35, 0.8, n)); al = smoothstep(0.42, 0.62, n) * smoothstep(0.25, 0.55, m) * 0.85 * smoothstep(0.09, 0.2, vP.y) * (1.0 - smoothstep(0.75, 0.95, vP.y)) * (1.0 - smoothstep(1.0, 1.3, abs(vP.x)));`, [[0, 0.3], [-0.3, 0.3], [0.3, 0.3]]),
  hitsuji: cl([1.3, 0.09, 0.95], `${Q} float n = n2(q * 5.2 + seed) * 0.75 + n2(q * 17.0) * 0.25, m = n2(q * 0.9 + seed); c = mix(loC, hiC, smoothstep(0.42, 0.72, n)); al = smoothstep(0.42, 0.54, n) * smoothstep(0.15, 0.4, m) * 0.92 * smoothstep(0.09, 0.18, vP.y) * (1.0 - smoothstep(0.75, 0.95, vP.y)) * (1.0 - smoothstep(1.0, 1.3, abs(vP.x)));`, [[0, 0.3], [-0.3, 0.3], [0.3, 0.3]]),
  lens: cl([0.8, 0.08, 0.42], `float a = 0.0; vec3 cc = hiC; for (int i = 0; i < 4; i++) { float k = float(i); vec2 e = (vP - vec2(0.05 * sin(k * 2.0 + seed), 0.18 + k * 0.034)) / vec2(0.40 - k * 0.065, 0.030); e.y *= e.y < 0.0 ? 1.5 : 1.0; float dd = 1.0 - length(e); if (dd > 0.0) { cc = mix(loC, hiC, clamp(0.55 + e.y * 0.8 + e.x * 0.2, 0.0, 1.0)); a = max(a, smoothstep(0.0, 0.22, dd)); } } c = cc; al = a * 0.95;`, [[0, 0.21], [0.1, 0.2]]),
  chibusa: cl([1.3, 0.10, 0.95], `${Q} vec2 g = q * 5.5 + seed; float a = n2(g), b = n2(g + vec2(0.0, 0.28)), m = n2(q * 0.8 + seed); a = a * a * (3.0 - 2.0 * a); c = mix(vec3(0.12, 0.14, 0.19), mix(vec3(0.66, 0.69, 0.75), vec3(1.0, 0.50, 0.22), low), clamp(a * 0.75 + (a - b) * 1.5 + 0.1, 0.0, 1.0)); al = smoothstep(0.10, 0.4, m) * 0.92 * smoothstep(0.10, 0.18, vP.y) * (1.0 - smoothstep(0.7, 0.95, vP.y)) * (1.0 - smoothstep(0.95, 1.3, abs(vP.x)));`, [[0, 0.3], [-0.3, 0.3], [0.3, 0.3]]),
  nami: cl([0.95, 0.10, 0.42], `float u = vP.x * 5.0 + t * 0.008, k0 = floor(u), y = (vP.y - 0.17) / 0.115, a = smoothstep(0.10, -0.12, y); for (int i = 0; i < 2; i++) { float k = k0 - float(i), x = u - k, g = 0.85 + 0.25 * h1(k + seed), yy = y / g; float hump = 0.92 * exp(-pow((x - 0.68) / (x < 0.68 ? 0.42 : 0.17), 2.0)); a = max(a, smoothstep(0.07, -0.05, yy - hump));
    vec2 e = vec2(x - 0.95, yy - 0.62); float ang = atan(e.y, e.x), th = 0.10 * smoothstep(-1.3, 1.6, ang); a = max(a, smoothstep(0.05, -0.02, abs(length(e) - 0.30) - th) * smoothstep(-1.4, -0.7, ang) * step(ang, 2.4)); a *= mix(1.0, smoothstep(0.16, 0.24, length(e)), step(0.0, e.x + 0.24)); }
    c = mix(loC, hiC, clamp(y * 0.7 + 0.4, 0.0, 1.0)); al = a * smoothstep(-0.6, -0.1, y) * (1.0 - smoothstep(0.7, 0.93, abs(vP.x))) * 0.9;`, [[0, 0.23], [0.2, 0.23], [-0.2, 0.23]]),
  ana: cl([1.3, 0.09, 0.95], `${Q} float n = n2(q * 9.0 + seed), r = length((vP - vec2(0.0, 0.34)) * vec2(0.8, 1.7)) + (n - 0.5) * 0.05, s = n2(vec2(vP.x * 30.0 + vP.y * 20.0, vP.y * 6.0) + seed); c = mix(loC, hiC, 0.55 + 0.6 * n); float sheet = (0.55 + 0.45 * n) * smoothstep(0.23, 0.29, r); float vir = smoothstep(0.4, 0.9, s) * (1.0 - smoothstep(0.05, 0.15, r)) * 0.8;
    al = max(sheet * 0.85, vir) * smoothstep(0.09, 0.18, vP.y) * (1.0 - smoothstep(0.7, 0.95, vP.y)) * (1.0 - smoothstep(0.9, 1.3, abs(vP.x)));`, [[0, 0.34]]),
  saiun: { p: [0.5, 0.05, 1.4], az: 'sun', amp: (u, d, st) => st(8, 14, u), f: `vec2 e = vec2(vP.x * cos(sunEl), vP.y - sunEl + 0.16); float n = f3(vP * vec2(11.0, 17.0) + seed + t * 0.01), a = degrees(acos(clamp(dot(d, sun), -1.0, 1.0))), k = a * 0.11 + n * 1.6; vec3 ir = 0.5 + 0.5 * cos(6.283 * (k + vec3(0.0, 0.33, 0.67))); c = mix(vec3(1.0), ir * 1.05 + 0.15, 0.62); al = smoothstep(0.40, 0.62, n) * (1.0 - smoothstep(0.10, 0.22, length(e * vec2(0.6, 1.0)))) * 0.9;`, aims: [['sun', -0.16], ['sun', -0.10]] },
  genjitsu: { p: [0.75, -0.02, 0.75], az: 'sun', amp: (u, d, st) => st(1, 5, u) * st(40, 32, u), f: `float w = 0.384 / max(cos(sunEl), 0.4), x = abs(vP.x) - w, y = vP.y - sunEl; float s = exp(-(x * x / 0.0009 + y * y / 0.0006)), tail = step(0.0, x) * exp(-x * 9.0) * exp(-y * y / 0.00025) * 0.5; c = mix(vec3(1.0, 0.45, 0.25), vec3(0.95, 0.98, 1.0), smoothstep(-0.030, 0.022, x)); c = mix(c, vec3(1.0, 0.95, 0.55), exp(-pow((x + 0.006) / 0.010, 2.0)) * 0.7); al = min(1.0, s * 1.1 + tail);`, aims: [['dogL', 0], ['dogR', 0]] },
  arc: { p: [0.85, 0.02, 0.62], az: 'sun', amp: (u, d, st) => st(57, 61, u), f: `float y = (vP.y - (sunEl - 0.803) - 0.10 * vP.x * vP.x * 0.6) / 0.034, n = n2(vec2(vP.x * 7.0, vP.y * 30.0) + seed) * 0.6 + n2(vec2(vP.x * 22.0, vP.y * 60.0)) * 0.4; vec3 k = clamp(1.3 - abs(vec3(y) - vec3(0.45, 0.0, -0.45)) * 2.0, 0.0, 1.0); c = k + 0.12; al = smoothstep(1.0, 0.55, abs(y)) * smoothstep(0.25, 0.6, n) * (1.0 - smoothstep(0.5, 0.82, abs(vP.x))) * 0.85;`, aims: [['sun', -0.803]] },
  venus: { p: [1.7, -0.03, 0.42], az: 'anti', amp: (u, d, st) => st(-7, -4, u) * st(4, 0, u), f: `float sh = clamp(-sunEl * 1.0, 0.0, 0.12), e = vP.y - sh; float belt = exp(-pow((e - 0.09) / 0.07, 2.0)); c = mix(vec3(0.26, 0.33, 0.48), vec3(0.98, 0.60, 0.66), smoothstep(-0.02, 0.05, e)); al = max(belt * 0.62, (1.0 - smoothstep(-0.03, 0.03, e)) * 0.5) * (1.0 - smoothstep(1.2, 1.7, abs(vP.x)));`, aims: [[0, 0.12], [0.4, 0.12], [-0.4, 0.12]] },
  hakko: { p: [0.95, -0.05, 0.8], az: 'anti', near: 90, amp: (u, d, st) => st(2, 6, u) * st(38, 30, u), f: `float a = degrees(acos(clamp(dot(d, -sun), -1.0, 1.0))), x = (a - 38.5) / 3.2; c = mix(vec3(1.0, 0.97, 0.94), vec3(0.93, 0.96, 1.0), step(x, 0.0)); al = exp(-x * x) * 0.62 * smoothstep(-0.05, 0.05, vP.y);`, aims: [['bow', 38.5]] },
  brocken: { p: [0.16, -0.16, 0.16], az: 'anti', ey: 'anti', near: 'fog', amp: (u, d, st) => st(1, 3, u) * st(15, 10, u), f: `float r = length(vP) / 0.055; vec3 k = 0.5 + 0.5 * cos(6.283 * (r * 0.9 + vec3(0.42, 0.72, 0.05))); float sh = smoothstep(0.035, 0.022, length(vP * vec2(0.8, 1.0) + vec2(0.0, 0.004))); c = mix(mix(vec3(0.9), k + 0.2, 0.6), vec3(0.05, 0.06, 0.08), sh); al = max(exp(-r * r * 0.22) * smoothstep(0.35, 0.8, r) * 0.42, sh * 0.6) * (1.0 - smoothstep(0.10, 0.155, length(vP)));`, aims: [['antiE', 0]] },
  hankou: { p: [1.1, -0.03, 0.75], az: 'anti', amp: (u, d, st) => st(-5, -2, u) * st(8, 4, u), f: `vec2 e = vec2(vP.x, vP.y + sunEl + 0.03); float th = atan(e.x, e.y), r = length(e), n = n1(th * 7.0 + seed) * 0.7 + n1(th * 15.0 - seed) * 0.3; c = mix(vec3(0.42, 0.46, 0.62), vec3(1.0, 0.66, 0.52), smoothstep(0.4, 0.6, n)); al = abs(smoothstep(0.35, 0.65, n) - 0.5) * 1.1 * smoothstep(0.02, 0.10, r) * (1.0 - smoothstep(0.3, 0.75, r)) * (1.0 - smoothstep(1.1, 1.5, abs(th)));`, aims: [[0, 0.14], [0.15, 0.14], [-0.15, 0.14]] },
  shaft: { p: [0.6, -0.03, 0.30], az: 'road', amp: (u, d, st) => st(0, 6, u), f: `float n = f3(vec2(vP.x * 9.0, vP.y * 14.0) + seed), base = 0.19 + (n - 0.5) * 0.05, w = 0.24 + 0.05 * sin(seed), x = vP.x + vP.y * 0.35; float cl = smoothstep(-0.02, 0.02, vP.y - base + 0.02) * (1.0 - smoothstep(0.03, 0.10, vP.y - base)) * (1.0 - smoothstep(0.35, 0.58, abs(vP.x))); float rn = (1.0 - smoothstep(base - 0.01, base + 0.02, vP.y)) * (1.0 - smoothstep(w * 0.6, w, abs(x))) * (0.55 + 0.45 * n2(vec2(x * 60.0, vP.y * 3.0 + t * 0.05)));
    c = mix(vec3(0.17, 0.21, 0.27), vec3(0.10, 0.12, 0.16), cl); al = max(cl * 0.85, rn * 0.72);`, aims: [[-0.03, 0.1]] },
  aurora: { p: [1.4, -0.02, 0.62], az: Math.PI, plus: 1, amp: (u, d, st) => st(0.6, 0.95, d), f: `float x = vP.x, n = n1(x * 5.0 + seed + t * 0.02) * 0.6 + n1(x * 17.0 - t * 0.03) * 0.4; c = mix(vec3(0.95, 0.10, 0.22), vec3(0.75, 0.18, 0.55), smoothstep(0.1, 0.45, vP.y)); al = (0.30 + 0.5 * n * n) * smoothstep(-0.02, 0.10, vP.y) * exp(-pow(max(0.0, vP.y - 0.10) / 0.20, 2.0)) * (1.0 - smoothstep(0.7, 1.35, abs(x))) * 0.75;`, aims: [[0, 0.12], [0.3, 0.12], [-0.3, 0.12]] },
  train: { p: [1.2, 0.08, 0.5], az: 'road', plus: 1, amp: (u, d, st) => st(0.05, 0.3, d), f: `float x0 = -1.0 + mod(t + 20.0, 200.0) * 0.012, y0 = 0.20 + 0.14 * cos(vP.x * 1.3), i = floor((x0 - vP.x) / 0.030 + 0.5); i = clamp(i, 0.0, 17.0); vec2 p = vec2((vP.x - x0 + i * 0.030), vP.y - y0); float r = length(p); c = vec3(1.0, 0.98, 0.92); al = ((1.0 - smoothstep(0.0018, 0.0034, r)) + 0.35 * exp(-r * r * 14000.0)) * (0.6 + 0.4 * h1(i + seed)) * (1.0 - smoothstep(0.95, 1.15, abs(vP.x)));`, aims: (s) => { const x = -1 + ((s + 20) % 200) * 0.012 - 0.2; return Math.abs(x) < 0.95 ? [[x, 0.2 + 0.14 * Math.cos(x * 1.3)]] : []; } },
  fireball: { p: [1.0, 0.05, 0.55], az: 'road', plus: 1, amp: (u, d, st) => st(0.5, 0.9, d), f: `float n = floor(t / 24.0), q = fract(t / 24.0) * 24.0 - 6.0, dir = step(0.5, h1(n + seed)) * 2.0 - 1.0; vec2 a = vec2(-0.42 * dir, 0.46), v = vec2(0.22 * dir, -0.085), hd = a + v * q, e = vP - hd; float L = length(v), al1 = dot(e, v / L), pr = abs(e.x * v.y / L - e.y * v.x / L); float on = step(0.0, q) * (1.0 - smoothstep(3.2, 3.5, q)), fl = 1.0 + 1.6 * exp(-pow((q - 2.9) * 6.0, 2.0));
    float hdg = exp(-dot(e, e) * 5200.0 / fl) * on * fl + exp(-dot(e, e) * 260.0) * 0.30 * on * fl; float tr = step(al1, 0.0) * step(-al1, L * max(q, 0.0)) * exp(-pr * pr / (0.000010 + 0.00002 * -al1)) * exp(al1 * 3.5) * exp(-max(q - 3.2, 0.0) * 1.6) * step(0.0, q) * 0.8; c = mix(vec3(0.55, 1.0, 0.72), vec3(1.0, 0.97, 0.9), clamp(hdg, 0.0, 1.0)); al = min(1.0, hdg + tr);`, aims: (s, sd) => { const q = (s % 24) - 6, n = Math.floor(s / 24), dir = h(n + sd) >= 0.5 ? 1 : -1; return q > 0.2 && q < 3.3 ? [[(-0.42 + 0.22 * q) * dir, 0.46 - 0.085 * q]] : []; } },
  // 路面の近く：道の先の点へ向けた小さな板。kagero は波打つ明るい筋、nigemizu は空の色の水たまり
  kagero: { p: [0.16, -0.022, 0.050], az: 'ahead', ey: 'ahead', near: 'ahead', d: 90, amp: (u, d, st) => st(35, 45, u), f: `float y = vP.y + 0.0022 * sin(vP.x * 90.0 + t * 4.0) + 0.0012 * sin(vP.x * 210.0 - t * 6.0), w = sin(y * 620.0 - t * 5.0), n = n2(vec2(vP.x * 45.0 + sin(y * 300.0 - t * 4.0) * 0.8, y * 210.0 - t * 3.0)); c = mix(vec3(0.18, 0.24, 0.32), vec3(1.0, 0.98, 0.90), step(0.0, w)); al = abs(w) * (0.25 + 0.75 * n) * 0.42 * smoothstep(-0.022, -0.008, vP.y) * (1.0 - smoothstep(0.006, 0.050, vP.y)) * (1.0 - smoothstep(0.05, 0.155, abs(vP.x)));`, aims: [['ahead', 0]] },
  nigemizu: { p: [0.10, -0.022, 0.010], az: 'ahead', ey: 'ahead', near: 'ahead', d: 120, amp: (u, d, st) => st(35, 45, u), f: `float n = n1(vP.x * 60.0 + seed) * 0.5 + 0.6, y = (vP.y + 0.004 + sin(vP.x * 160.0 + t * 4.0) * 0.0009) / (0.0075 * n); float e = 1.0 - pow(abs(vP.x) / 0.075, 2.0) - y * y; c = mix(vec3(0.36, 0.58, 0.88), vec3(0.88, 0.95, 1.0), n2(vec2(vP.x * 40.0, vP.y * 420.0 + t * 1.5))); al = smoothstep(0.0, 0.4, e) * 0.88;`, aims: [['ahead', 0]] },
  // ---- 超激レア ----
  ufo: { p: [0.9, 0.05, 0.48], az: 'road', amp: (u, d, st) => st(0.4, 0.8, d), f: `float q = t * 0.16, k = floor(q), f = smoothstep(0.72, 1.0, fract(q)); vec2 A = vec2((h1(k + seed) - 0.5) * 1.1, 0.15 + 0.20 * h1(k * 3.0 + seed)), B = vec2((h1(k + 1.0 + seed) - 0.5) * 1.1, 0.15 + 0.20 * h1(k * 3.0 + 3.0 + seed)), p = vP - mix(A, B, f) - vec2(0.0, 0.004 * sin(t * 2.0));
    float disc = 1.0 - length(p / vec2(0.062, 0.013)), dome = 1.0 - length((p - vec2(0.0, 0.009)) / vec2(0.026, 0.019)), lights = step(0.0, disc) * smoothstep(0.35, 0.8, sin(p.x * 330.0 + t * 7.0)) * smoothstep(0.006, 0.001, abs(p.y + 0.001)), g = exp(-dot(p * vec2(0.6, 1.0), p * vec2(0.6, 1.0)) * 420.0);
    c = mix(vec3(0.45, 0.95, 0.80), vec3(0.75, 0.80, 0.86), step(0.0, disc)); if (dome > 0.0 && disc < 0.0) c = vec3(0.80, 1.0, 0.95); c = mix(c, vec3(1.0, 0.85, 0.35), lights); al = max(max(smoothstep(0.0, 0.1, disc), smoothstep(0.0, 0.1, dome) * 0.9), g * 0.42);`, aims: (s, sd) => { const q = s * 0.16, k = Math.floor(q); return q % 1 < 0.7 ? [[(h(k + sd) - 0.5) * 1.1, 0.15 + 0.2 * h(k * 3 + sd)]] : []; } },
  cigar: { p: [1.0, 0.08, 0.40], az: 'road', amp: (u, d, st) => st(0.4, 0.8, d), f: `float x0 = -1.0 + mod(t * 0.017 + 0.35, 2.0); vec2 p = vP - vec2(x0, 0.22 + 0.02 * sin(t * 0.3)); vec2 e = vec2(max(abs(p.x) - 0.075, 0.0), p.y); float b = 1.0 - length(e) / 0.0135, win = smoothstep(0.35, 0.75, sin(p.x * 420.0)) * smoothstep(0.0042, 0.0020, abs(p.y - 0.001)) * step(abs(p.x), 0.078), g = exp(-dot(e, e) * 1500.0); c = mix(vec3(0.95, 0.62, 0.30), vec3(0.20, 0.23, 0.29), step(0.0, b)); c = mix(c, vec3(1.0, 0.93, 0.62), win); al = max(smoothstep(0.0, 0.15, b), g * 0.28) * (1.0 - smoothstep(0.8, 1.0, abs(vP.x)));`, aims: (s) => { const x = -1 + ((s * 0.017 + 0.35) % 2); return Math.abs(x) < 0.8 ? [[x, 0.22]] : []; } },
  tri: { p: [0.8, 0.10, 0.55], az: 'road', amp: (u, d, st) => st(0.4, 0.8, d), f: `vec2 p = vP - vec2(0.45 * sin(t * 0.05 + seed), 0.28 + 0.05 * sin(t * 0.07)); p.y *= 1.7; float a = 0.3 * sin(t * 0.04), ca = cos(a), sa = sin(a); p = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca); float d3 = max(-p.y - 0.045, max(p.x * 0.866 + p.y * 0.5, -p.x * 0.866 + p.y * 0.5) - 0.045); float g = 0.0; for (int i = 0; i < 3; i++) { float k = float(i) * 2.0944 + 1.5708; vec2 e = p - 0.078 * vec2(cos(k), sin(k)); g += exp(-dot(e, e) * 9000.0) + 0.25 * exp(-dot(e, e) * 900.0); }
    float m = exp(-dot(p, p) * 7000.0) * (0.6 + 0.4 * sin(t * 3.0)); float bd = smoothstep(0.003, -0.003, d3); c = mix(vec3(0.05, 0.06, 0.09), vec3(1.0, 0.98, 0.88), clamp(g, 0.0, 1.0)); c = mix(c, vec3(1.0, 0.30, 0.20), clamp(m, 0.0, 1.0)); al = max(bd * 0.92, min(1.0, g + m));`, aims: (s, sd) => [[0.45 * Math.sin(s * 0.05 + sd), 0.28 + 0.05 * Math.sin(s * 0.07)]] },
  fleet: { p: [1.0, 0.06, 0.50], az: 'road', plus: 1, amp: (u, d, st) => st(0.4, 0.8, d), f: `float q = t * 0.13, k = floor(q), f = smoothstep(0.0, 0.25, fract(q)); vec2 A = vec2((h1(k - 1.0 + seed) - 0.5) * 1.2, 0.17 + 0.18 * h1(k * 5.0 - 5.0 + seed)), B = vec2((h1(k + seed) - 0.5) * 1.2, 0.17 + 0.18 * h1(k * 5.0 + seed)), o = mix(A, B, f); float g = 0.0; for (int i = 0; i < 7; i++) { float j = float(i) - 3.0; vec2 e = vP - o - vec2(j * 0.032, -abs(j) * 0.014 + 0.004 * sin(t * 2.0 + j)); g += exp(-dot(e, e) * 60000.0) + 0.3 * exp(-dot(e, e) * 6000.0); } c = vec3(1.0, 0.72, 0.36); al = min(1.0, g);`, aims: (s, sd) => { const q = s * 0.13, k = Math.floor(q); return q % 1 > 0.25 ? [[(h(k + sd) - 0.5) * 1.2, 0.17 + 0.18 * h(k * 5 + sd)]] : []; } },
  mina: { p: [0.55, -0.12, 0.34], az: 'mina', plus: 1, amp: (u, d, st) => st(0.3, 0.8, d), f: `float r = length(vP * vec2(0.62, 1.0)), b = 0.72 + 0.28 * sin(t * 0.7) * sin(t * 0.23 + 1.0); c = mix(vec3(0.80, 0.92, 1.0), vec3(1.0, 1.0, 0.96), exp(-r * 9.0)); al = b * (exp(-pow(r / 0.15, 2.0)) * 0.95 + exp(-r * 7.0) * 0.4) * smoothstep(0.34, 0.2, vP.y);`, aims: [['mina', 0.06]] },
  ryu: { p: [1.3, 0.05, 0.60], az: 'road', amp: (u, d, st) => st(0, 6, u), f: `float x0 = -1.5 + mod(t * 0.030 + 0.8, 3.0), s = x0 - vP.x, L = 0.95, on = step(0.0, s) * step(s, L), y0 = 0.30 + 0.055 * sin(vP.x * 11.0 + t * 0.9) + 0.03 * sin(vP.x * 5.0), w = 0.021 * smoothstep(L, L * 0.35, s) * (0.8 + 0.2 * smoothstep(0.0, 0.05, s)), sl = cos(vP.x * 11.0 + t * 0.9) * 0.6 + 0.15 * cos(vP.x * 5.0), y = (vP.y - y0) / sqrt(1.0 + sl * sl); float b = on * smoothstep(w, w * 0.8, abs(y)), sc = 0.5 + 0.5 * sin(s * 260.0), fin = on * step(0.0, y) * smoothstep(w * (1.35 + 0.45 * sc), w * 1.2, y);
    float hy = 0.30 + 0.055 * sin(x0 * 11.0 + t * 0.9) + 0.03 * sin(x0 * 5.0); vec2 e = vP - vec2(x0 + 0.012, hy + 0.004); float hd = smoothstep(1.0, 0.85, length(e / vec2(0.044, 0.024))), eye = smoothstep(0.0055, 0.0035, length(e - vec2(0.012, 0.008))), hn = smoothstep(0.0045, 0.002, abs(e.y - 0.022 + (e.x + 0.02) * 0.9)) * step(-0.055, e.x) * step(e.x, -0.005), wk = smoothstep(0.0035, 0.001, abs(e.y + 0.006 - 0.012 * sin(e.x * 60.0 - t * 3.0))) * step(-0.10, e.x) * step(e.x, 0.03) * step(0.0, 0.08 - abs(e.x));
    c = mix(vec3(0.16, 0.42, 0.34), vec3(0.88, 0.80, 0.52), smoothstep(-0.1, -0.9, y / max(w, 0.001))) * (0.8 + 0.25 * sc); c = mix(c, vec3(0.80, 0.36, 0.20), fin * (1.0 - b)); c = mix(c, vec3(0.20, 0.50, 0.40), hd); c = mix(c, vec3(0.90, 0.82, 0.58), max(hn, wk) * (1.0 - hd)); c = mix(c, vec3(1.0, 0.85, 0.20), eye); al = max(max(b, fin), max(hd, max(hn, wk))); float mist = f3(vP * vec2(6.0, 9.0) + vec2(t * 0.02, seed)); al *= 1.0 - 0.95 * smoothstep(0.52, 0.72, mist);`, aims: (s) => { const x = -1.5 + ((s * 0.03 + 0.8) % 3) - 0.12; return Math.abs(x) < 1.1 ? [[x, 0.30]] : []; } },
  daidara: { p: [0.55, -0.12, 0.46], az: 'road', amp: () => 1, f: `vec2 p = vec2(vP.x - 0.10 * sin(t * 0.03 + seed), vP.y); float sw = 0.012 * sin(t * 0.5); float hd = length((p - vec2(sw, 0.335)) / vec2(0.055, 0.064)) - 1.0, bw = 0.155 - 0.20 * abs(p.y - 0.16) + 0.02 * sin(p.y * 40.0) * 0.3, bd = (abs(p.x - sw * 0.5) - (p.y > 0.265 ? 0.155 - (p.y - 0.265) * 3.2 : bw)) / 0.05; bd = max(bd, (p.y - 0.31) * 30.0); float arm = (abs(abs(p.x) - 0.148 - 0.05 * sin((0.27 - p.y) * 7.0)) - 0.030) / 0.03; arm = max(arm, max((p.y - 0.255) * 40.0, (0.02 - p.y) * 40.0)); float dd = min(min(hd, bd), arm); float eye = exp(-pow(length(vec2(abs(p.x - sw) - 0.020, p.y - 0.342)) / 0.0055, 2.0));
    c = mix(mix(vec3(0.11, 0.15, 0.20), vec3(0.14, 0.09, 0.13), low), vec3(1.0, 0.92, 0.55), min(1.0, eye * 1.3)); al = max(smoothstep(0.12, -0.10, dd) * 0.78 * smoothstep(-0.12, 0.10, p.y), eye);`, aims: [[0, 0.2], [0, 0.3]] },
};
export const UP2 = new Set(RARE.map((r) => r[0]));
export const HEAD2 = 'float f3(vec2 p){ return n2(p) * 0.55 + n2(p * 2.13 + 7.0) * 0.29 + n2(p * 4.31 + 3.0) * 0.16; }\n';

// ---- 立体と点 ----
// 動物の形を、動かない立体にする（牛をさらうUFO）
function still(k) { const s = shapeOf(KIND[k], 0, false), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.p.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(s.c.slice(), 3)); g.setIndex(s.idx.slice()); return g.toNonIndexed(); }
const plain = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
export const MAKE2 = {
  // 皆神山の場所に、光の線の四角すいを重ねる
  pyramid(S, Bag) {
    const [x, z] = PEAK, y = 659, r = 520, B = [[-r, -230, -r], [r, -230, -r], [r, -230, r], [-r, -230, r]], p = [], q = [], T = [0, 45, 0]; for (let i = 0; i < 4; i++) p.push(...T, ...B[i], ...B[(i + 1) % 4]);
    for (let i = 0; i < 4; i++) { q.push(...T, ...B[i]); for (let j = 1; j < 9; j++) { const f = j / 9, a = B[i].map((v, n) => T[n] + (v - T[n]) * f), b = B[(i + 1) % 4].map((v, n) => T[n] + (v - T[n]) * f); q.push(...a, ...b); } }
    const g = new THREE.BufferGeometry(), l = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); l.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); const o = { color: 0xffc850, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending };
    const G = new THREE.Group(); G.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...o, opacity: 0.05, side: THREE.DoubleSide })), new THREE.LineSegments(l, new THREE.LineBasicMaterial({ ...o, opacity: 0.8 }))); G.position.set(x, y, z); G.children.forEach((m) => { m.frustumCulled = false; m.renderOrder = -0.4; });
    return { g: G, step: (x) => { const b = (0.75 + 0.25 * Math.sin(S.t * 1.3)) * x.st(0.3, 0.8, x.dark); G.children[0].material.opacity = 0.07 * b; G.children[1].material.opacity = 0.75 * b; G.visible = b > 0.02 && !x.roofed; return G.visible ? [G.position] : []; } };
  },
  cattle(S, Bag) {
    const L = S.spots(6.5); if (!L.length) return null; const G = new THREE.Group(), B = new Bag();
    B.add(new THREE.SphereGeometry(4.2, 20, 8).scale(1, 0.20, 1), 0x9aa4ae, null); B.add(new THREE.SphereGeometry(1.7, 14, 8).translate(0, 0.7, 0), 0x7ad8c8, null); for (let i = 0; i < 10; i++) { const a = i * 0.6283; B.add(new THREE.SphereGeometry(0.24, 6, 5).translate(Math.cos(a) * 3.7, -0.3, Math.sin(a) * 3.7), i % 2 ? 0xffd860 : 0xff6a50, null); }
    const ship = new THREE.Mesh(B.geo(), plain({ emissive: 0x4a5a58 })), cow = new THREE.Mesh(still('cow'), plain({ emissive: 0x3a4a44 })); cow.geometry.computeVertexNormals();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 3.2, 12, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x9affd8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.position.y = 6; G.add(ship, cow, beam);
    return { g: G, L, near: 320, step: () => { const u = (S.t * 0.08) % 1; ship.position.set(0, 12.6 + Math.sin(S.t) * 0.15, 0); ship.rotation.y = S.t * 0.8; cow.position.set(0, 0.2 + u * 9.5, 0); cow.rotation.set(0.25 * Math.sin(S.t * 1.1), S.t * 0.6, 0.3 * Math.sin(S.t * 0.9)); cow.scale.setScalar(u > 0.9 ? (1 - u) * 10 : 1); return [G.position.clone().setY(G.position.y + 9)]; }, see: 170 };
  },
  station(S, Bag) {
    const L = S.spots(4.4); if (!L.length) return null; const B = new Bag(), box = (w, y, d, X, Y, Z, c) => B.add(new THREE.BoxGeometry(w, y, d).translate(X, Y, Z), c, null);
    box(3.0, 0.9, 13, 0.4, 0.45, 0, 0x8a8a86); box(0.25, 0.04, 13, -0.85, 0.92, 0, 0xe0c040); box(2.6, 0.12, 6.5, 0.7, 3.5, 0, 0x4a4238); for (const z of [-2.8, 2.8]) box(0.14, 2.6, 0.14, 1.2, 2.2, z, 0x6a5a48); box(0.10, 2.2, 5.6, 1.7, 2.0, 0, 0x8a7a62); box(0.45, 0.08, 3.0, 1.35, 1.35, -0.5, 0x6a4a2c); for (const z of [-1.8, 0.8]) box(0.4, 0.4, 0.08, 1.35, 1.12, z, 0x4a3a28);
    for (const z of [4.4, 5.6]) box(0.07, 1.7, 0.07, 0.9, 1.7, z, 0x5a5a58); const lamp = new Bag(), lb = (w, y, d, X, Y, Z, c) => lamp.add(new THREE.BoxGeometry(w, y, d).translate(X, Y, Z), c, null); lb(0.06, 0.62, 1.35, 0.9, 2.3, 5.0, 0xf6f4ea); lb(0.07, 0.10, 1.35, 0.9, 2.10, 5.0, 0x4a5a7a); lb(0.07, 0.16, 0.7, 0.9, 2.38, 5.0, 0x1c1c22); lb(0.16, 0.07, 1.1, 0.6, 3.38, -1.4, 0xfff0c0); lb(0.16, 0.07, 1.1, 0.6, 3.38, 1.4, 0xfff0c0);
    const G = new THREE.Group(); G.add(new THREE.Mesh(B.geo(), plain({ emissive: 0x3a3020 })), new THREE.Mesh(lamp.geo(), new THREE.MeshBasicMaterial({ vertexColors: true }))); return { g: G, L, near: 300, flip: 1, step: () => [G.position.clone().setY(G.position.y + 2)], see: 110 };
  },
  // 道の先の脇に置く点の集まり
  kitsunebi: (S) => flames(S, 9, 0x8ac8ff, { row: 1, off: 24, size: 2.4, up: 1.6, ahead: 150 }), hitodama: (S) => flames(S, 3, 0x7ab0ff, { off: 7, size: 1.3, up: 1.9, ahead: 90, tail: 1 }),
  tsumuji(S) {
    const N = 150, id = Float32Array.from({ length: N }, (_, i) => h(i + 0.4)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 600 }, light: { value: 1 } }, vertexShader: 'attribute float id; uniform float t; uniform float px; varying float vI; varying float vA; void main(){ float q = fract(id * 13.0 + t * (0.10 + 0.10 * id)), a = id * 60.0 + t * (5.0 - 2.0 * q), r = 0.35 + q * 1.5 + 0.3 * fract(id * 31.0); vec3 p = vec3(cos(a) * r + 0.5 * sin(t * 0.7 + q * 3.0), 0.1 + q * 5.5, sin(a) * r); vI = id; vA = smoothstep(0.0, 0.1, q) * (1.0 - smoothstep(0.75, 1.0, q)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((fract(id * 7.0) < 0.35 ? 0.16 : 0.7) * px / max(-mv.z, 0.5), 1.5, 60.0); }',
      fragmentShader: 'uniform float light; varying float vI; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, leaf = step(fract(vI * 7.0), 0.35); if (r > 1.0) discard; gl_FragColor = vec4(mix(vec3(0.72, 0.62, 0.48), vec3(0.50, 0.30, 0.10), leaf) * light, vA * mix(0.20 * (1.0 - r), 0.95, leaf));\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false;
    return { g: m, ahead: 80, off: 1.6, step: (x) => { m.material.uniforms.t.value = S.t; m.material.uniforms.px.value = x.foc; m.material.uniforms.light.value = x.lit; return [m.position.clone().setY(m.position.y + 2)]; }, see: 75 };
  },
};
function flames(S, n, hex, o) {
  const id = Float32Array.from({ length: n * 7 }, (_, i) => i), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 21), 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, px: { value: 600 }, tint: { value: new THREE.Color(hex) } }, vertexShader: `attribute float id; uniform float t; uniform float px; varying float vK; varying float vB; void main(){ float n = floor(id / 7.0), k = mod(id, 7.0), T = t - k * ${o.tail ? '0.16' : '0.05'}; vec3 p = position; ${o.tail ? 'p += vec3(sin(T * 0.8 + n * 2.0) * 1.6 + (n - 1.0) * 2.2, sin(T * 1.7 + n) * 0.5 + n * 0.4, cos(T * 0.6 + n * 3.0) * 2.0);' : 'p += vec3(sin(T * 2.0 + n) * 0.10, k * 0.16 + sin(T * 1.6 + n * 1.3) * 0.12, 0.0);'} vK = 1.0 - k / 7.0; vB = 0.65 + 0.35 * sin(t * 6.0 + n * 5.0 + k); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(${o.size.toFixed(1)} * (0.35 + 0.65 * vK) * px / max(-mv.z, 0.5), 3.0, 160.0); }`,
    fragmentShader: 'uniform vec3 tint; varying float vK; varying float vB; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = pow(1.0 - r, 2.0) * vK * vB; gl_FragColor = vec4(mix(tint, vec3(1.0), pow(1.0 - r, 6.0)), a);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false;
  // 置く時に、1つずつ地面の上へ
  const seat = (q) => { const A = g.attributes.position, c = S.c, w = []; for (let k = 0; k < n; k++) { const j = Math.min(c.n - 3, Math.max(2, q.i + (o.row ? Math.round((k - n / 2) * 3.5) * q.dir : 0))), y = c.yawAt(j), d = (c.hw[j] + o.off + (o.row ? Math.sin(k * 0.7) * 3 : 0)) * q.s, x = c.px[j] + Math.cos(y) * d, z = c.pz[j] - Math.sin(y) * d, v = Math.max(S.ground(x, z, c.py[j]), c.py[j] - 6) + o.up; w.push(new THREE.Vector3(x, v, z)); for (let i = 0; i < 7; i++) A.setXYZ(k * 7 + i, x, v, z); } A.needsUpdate = true; m.userData.w = w; };
  return { g: m, ahead: o.ahead, off: o.off, seat, step: (x) => { m.material.uniforms.t.value = S.t; m.material.uniforms.px.value = x.foc; m.visible = x.dark > 0.3; return m.visible && m.userData.w ? [m.userData.w[n >> 1]] : []; }, see: 190 };
}
export const PEAK = [-390, -960]; // 遠くの山の標高データ（far）で、この場所の最高点 661m（皆神山は 659m）
