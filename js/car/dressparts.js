// ドレスアップの一覧と、付けられる車（v0.186）。形は dressup.js（3Dの部品を読まないよう、走りの計算と試験が使う物だけをここに分ける）
import { mudFits } from './tires.js';
import { WIDE_LIP } from './widefit.js';
import { STOCK_WING } from './stockwing.js';
import { inchFits, inchText, sizeText, jText } from './wheelsize.js';

const TRUCK = ['sambar_tt2', 'canter_dump'], SOFT = ['beat_pp1', 's2000_ap1']; // 荷台のある車、屋根が幌の車
const RAILED = ['atenza_gj', 'lancaster_bhe']; // 初めから屋根の棒がある車
const SPARED = ['jimny_jb64', 'pajero_v55w', 'fj_cruiser', 'lc76_grj', 'defender_110']; // 初めから背面タイヤがある車
// 後ろが立っていて、はしごや背面タイヤを付けられる車
const UPRIGHT = ['hijet_s321', 'spacia_base', 'sg9', 'forester_sh5', 'cx5_kf', 'vezel_rv5', 'probox_ncp160v', 'alphard_agh40w', 'cx60_kh3p', 'pajero_v55w', 'jimny_jb64', 'tocot_la550s', 'defender_110', 'fj_cruiser', 'lc76_grj', 'sequoia_xk60', 'elysion_rr5', 'voxy_zrr80', 'esse_l235s', 'none_rs_jg3', 'zrv_rz4', 'cx7_er3p', 'crosstrek_tb'];
const NARROW = { a45_amg: 0, beat_pp1: 0, brera_939: 0, ferrari_f40: 0, cx5_kf: ['apple', 'snow'] }; // 後ろの窓が狭い車。0 = どのステッカーも貼れない、並び = 小さくなりすぎる物
// 部品の一覧。id は開放の記録に残るので変えない。g = 絵（paintshop.js が車の横向きの絵に重ねる線）
export const DRESSUP = {
  lift: { title: '車高', none: '純正の車高', L: [
    { id: 'up40', name: 'リフトアップ 40mm', m: 0.04, text: '車体を40mm持ち上げます。重心が上がる分、カーブでは少し傾きやすくなります。', g: 'M8 47v-9M5 41l3-3 3 3' },
    { id: 'up75', name: 'リフトアップ 75mm', m: 0.075, text: '車体を75mm持ち上げます。タイヤのまわりのすき間が大きく見えます。重心がかなり上がるので、速く曲がると転ぶことがあります。', g: 'M8 47v-9M5 41l3-3 3 3M8 36v-8M5 31l3-3 3 3' },
    { id: 'down40', name: 'シャコタン 40mm', m: -0.04, k: 1.5, text: '車体を40mm下げます。ばねも硬くなり、カーブでの傾きが減ります。', g: 'M8 29v9M5 35l3 3 3-3' },
    { id: 'down70', name: 'シャコタン 70mm', m: -0.07, k: 2.1, text: '車体を70mm下げます。ばねがかなり硬くなり、荒れた道でははねやすく、車体の底が路面に触れて火花が出ることがあります。', g: 'M8 29v9M5 35l3 3 3-3M8 19v8M5 24l3 3 3-3' }] },
  // エアロ（v0.190、yas 2027-01-02。前は「スポーツ」「大型」の2つだけ）。形は aero.js。走りも変わる：f・r = 前と後ろを路面へ押しつける力、cd = 空気抵抗（どちらも m²）[推]
  lip: { title: 'フロント', none: '純正', L: [
    { id: 'small', name: 'リップスポイラー', f: 0.14, r: 0, cd: 0, text: 'バンパーの下に付く、車体と同じ色の薄い板です。速い時に、前のタイヤが少し路面に押しつけられます。', g: 'M4 44h12M5 41h8' },
    { id: 'big', name: '大型スプリッター', f: 0.32, r: 0, cd: 0.015, text: '前へ大きく張り出す黒い板と、角の小さな羽です。前のタイヤを強く押しつけますが、空気抵抗が増えます。', g: 'M1 44.500h17M2 44.500v-5M9 37l6-2M9 40.500l5-1.500' }] },
  skirt: { title: 'サイド', none: '純正', L: [
    { id: 'small', name: 'サイドスカート', f: 0.01, r: 0.01, cd: 0, text: 'ドアの下に付く、車体と同じ色の張り出しです。走りはほとんど変わりません。', g: 'M25 42h22M25 39.500h22' },
    { id: 'big', name: '大型サイドステップ', f: 0.02, r: 0.03, cd: 0.003, text: '横へ大きく張り出す黒い板です。後ろのタイヤの手前に、小さな縦の板が付きます。', g: 'M25 43.500h23M44 43.500l4-7v7' }] },
  under: { title: 'リア', none: '純正', L: [
    { id: 'small', name: 'リアアンダースポイラー', f: 0, r: 0.03, cd: 0, text: '後ろのバンパーの下に付く、車体と同じ色の張り出しです。走りは少しだけ変わります。', g: 'M58 42h10M60 39.500h8' },
    { id: 'big', name: '大型ディフューザー', f: 0, r: 0.08, cd: 0.006, text: '後ろの下に付く、黒い板と縦の仕切りです。車体の下を流れる空気で、後ろのタイヤを押しつけます。', g: 'M56 45l13-5M60 46v-3.500M64 46v-5M68 46v-6' }] },
  wing: { title: 'ウイング', none: (s) => (STOCK_WING[s.id] ? '純正のウイング' : '純正（ウイング無し）'), L: [
    { id: 'none', name: 'ウイング無し', f: 0, r: 0, cd: 0, text: '純正のウイングを外して、すっきりした後ろ姿にします。速い時に、後ろが少し軽くなります。', g: 'M56 17l8 7M64 17l-8 7' },
    { id: 'duck', name: 'トランクスポイラー 小', f: 0, r: 0.05, cd: 0.004, text: 'トランクの後ろの端に付く、低い張り出しです。箱形の車では、屋根の後ろの端に付きます。', g: 'M58 25l8-2.500v3' },
    { id: 'duck2', name: 'トランクスポイラー 大', f: 0, r: 0.11, cd: 0.01, text: 'トランクの後ろの端から、大きく立ち上がる張り出しです。箱形の車では、屋根の後ろへ長く伸びます。', g: 'M56 25l11-6v7' },
    { id: 'small', name: 'ウイング 小', f: 0, r: 0.2, cd: 0.02, text: '左右の足で支える、車体と同じ色の低いウイングです。速いカーブで、後ろが安定します。', g: 'M55 19h12M59 19v6M64 19v6' },
    { id: 'big', name: 'ウイング 大', f: 0, r: 0.46, cd: 0.055, text: '黒い大きなウイングです。速いカーブで後ろがとても安定しますが、最高速は下がります。', g: 'M53 13h16M53 10v6M69 10v6M58 13v12M64 13v12' }] },
  // 足まわり（v0.187、yas 2027-01-01）。走りも変わる。deg = 純正に足すキャンバー °、m = 片側で外へ出す量 m [推]
  camber: { title: 'キャンバー', none: '純正の角度', L: [
    { id: 'deg6', name: '鬼キャンバー 6°', deg: -6, text: 'タイヤの上側を内側へ6°倒します。加速とブレーキは弱くなります。背の高い車は、グリップの高いタイヤだと転びやすくなります。', g: 'M15 33l2 14M57 33l-2 14' },
    { id: 'deg10', name: '鬼キャンバー 10°', deg: -10, text: 'タイヤの上側を、内側へ10°倒します。見た目は大きく変わりますが、加速・ブレーキ・カーブのどれも弱くなります。', g: 'M14 32l4 15M58 32l-4 15' }] },
  // ホイールの大きさ（v0.189、yas 2027-01-02）。決まりと走りへの効き方は wheelsize.js。up = 純正からのインチの差、j = タイヤの幅に合うリムの幅からの差。name・text は今の車とタイヤの幅で変わる
  inch: { title: 'リムサイズ', none: (s) => `純正の${inchText(s, 0)}`, L: [-2, -1, 1, 2, 3, 4, 5, 6].map((up) => ({ id: (up < 0 ? 'm' : 'p') + Math.abs(up), up, name: (s) => inchText(s, up),
    text: (s) => `${sizeText(s, up)}になります。外径は純正とほぼ同じです。${up > 0 ? 'タイヤが薄くなり、ハンドルへの反応が速くなりますが、足元は重くなります。' : 'タイヤが厚くなり、足元が軽くなりますが、反応は少しゆっくりになります。'}` })) },
  rimw: { title: 'リム幅', none: (s) => `標準（${jText(s, 0)}）`, L: [
    { id: 'narrow', j: -1, name: (s) => `細め（${jText(s, -1)}）`, text: 'リムが細く、タイヤの横がふっくらふくらみます。反応は少しゆっくりになります。' },
    { id: 'wide', j: 1, name: (s) => `広め（${jText(s, 1)}）`, text: 'リムのふちが深くなり、タイヤを軽く引っ張った形になります。反応が少し速くなります。' },
    { id: 'wide2', j: 2, name: (s) => `さらに広め（${jText(s, 2)}）`, text: 'リムがタイヤより大きく外へ張り出し、強く引っ張った形になります。反応は速くなりますが、つかむ力が少し落ちます。' }] },
  spacer: { title: 'ハブスペーサー', none: 'なし', L: [
    { id: 'mm15', name: 'ハブスペーサー 15mm', m: 0.015, text: 'ホイールを、片側15mmずつ外へ出します。左右のタイヤの間が広がり、少しふんばりが増えます。', g: 'M12 40H4M7 37l-3 3 3 3M60 40h8M65 37l3 3-3 3' },
    { id: 'mm30', name: 'ハブスペーサー 30mm', m: 0.03, text: 'ホイールを、片側30mmずつ外へ出します。車によっては、フェンダーから少しはみ出します。', g: 'M12 40H2M5 37l-3 3 3 3M60 40h10M67 37l3 3-3 3' },
    { id: 'flush', name: 'ツライチ', flush: true, text: 'ホイールの上側が、フェンダーの面とそろう所まで外へ出します。出す量は、車・タイヤの幅・車高・キャンバーに合わせて決まります。', g: 'M10 30v17M62 30v17' }] },
  roof: { title: '屋根の上', none: 'なし', L: [
    { id: 'rail', name: 'ルーフレール', text: '屋根の左右に付く、前後に長い棒です。', g: 'M29 17h25M31 17v3M52 17v3' },
    { id: 'bars', name: 'ベースキャリア', text: '荷物を載せる土台になる、2本の横棒です。', g: 'M32 16h4M47 16h4M34 16v4M49 16v4' },
    { id: 'rack', name: 'ルーフラック', text: '大きなかご形の荷台です。', g: 'M28 11h28v6H28zM35 11v6M42 11v6M49 11v6M33 17v3M51 17v3' },
    { id: 'box', name: 'ルーフボックス', text: '流線形の大きな荷物箱です。', g: 'M25 15c3-7 9-7 14-7h17c2 0 3 7 0 8H27zM33 16v4M50 16v4' },
    { id: 'ski', name: 'スキー板', text: '2組のスキー板を載せます。', g: 'M23 11c2 3 4 4 7 4h27M26 9c2 3 4 3 7 3h24M34 15v5M50 15v5' },
    { id: 'bike', name: '自転車', text: '自転車を1台、立てて載せます。', g: 'M34 14m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M51 14m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M34 14l4-8h9l4 8M38 6l5 8 4-8M34 14h9M36 4h4M47 6l-1-3h-3' }] },
  nose: { title: '前まわり', none: 'なし', L: [
    { id: 'guard', name: 'フロントガード', text: '前に付く、太いパイプの枠です。', g: 'M4 44V32h5M4 38h6' },
    { id: 'fog', name: '丸形補助灯', text: '丸い灯を2つ付けます。前照灯と一緒に点きます。', g: 'M6 34m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0' },
    { id: 'quad', name: '4連補助灯', text: '丸い灯を4つ並べます。前照灯と一緒に点きます。', g: 'M6 32m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 32m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0' },
    { id: 'bar', name: '屋根のLEDバー', text: '屋根の前に、横長の灯を付けます。前照灯と一緒に点きます。', g: 'M25 16h7v4h-7zM23 18h-7M24 14l-6-3' }] },
  back: { title: '後ろまわり', none: 'なし', L: [
    { id: 'ladder', name: 'リアラダー', text: '屋根へ上がるための、後ろのはしごです。', g: 'M62 44V21c0-3-3-4-6-4M66 44V20c0-5-5-6-10-6M62 26h4M62 32h4M62 38h4' },
    { id: 'spare', name: '背面タイヤ', text: '後ろに、予備のタイヤを付けます。ホイールは今の形と色です。', g: 'M62 23h5v17h-5zM62 28h5M62 35h5' }] },
  snorkel: { title: 'シュノーケル', none: 'なし', L: [
    { id: 'snorkel', name: 'シュノーケル', text: '空気の吸い込み口を、屋根の高さまで伸ばす筒です。見た目だけで、走りは変わりません。', g: 'M18 31l11-14v-5h-5' }] },
  pin: { title: 'ボンネットピン', none: 'なし', L: [
    { id: 'silver', name: 'シルバー', hex: 0xd4d9dd, text: 'ボンネットの前の左右に付く、銀色の留め具です。' }, { id: 'red', name: '赤', hex: 0xc0222a, text: 'ボンネットの前の左右に付く、赤い留め具です。' },
    { id: 'blue', name: '青', hex: 0x2b62c4, text: 'ボンネットの前の左右に付く、青い留め具です。' }, { id: 'gold', name: '金', hex: 0xc79a3a, text: 'ボンネットの前の左右に付く、金色の留め具です。' }] },
  hook: { title: '牽引フック', none: 'なし', L: [
    { id: 'red', name: '赤い牽引フック', hex: 0xc8202a, text: '前と後ろに付く、赤い金属の輪です。' }, { id: 'blue', name: '青い牽引フック', hex: 0x2b62c4, text: '前と後ろに付く、青い金属の輪です。' },
    { id: 'yellow', name: '黄色い牽引フック', hex: 0xe8b81c, text: '前と後ろに付く、黄色い金属の輪です。' }, { id: 'belt', name: '赤い牽引ベルト', hex: 0xc8202a, belt: true, text: '前と後ろに下がる、赤い布のベルトです。' }] },
  neon: { title: 'ネオン', none: 'なし', L: [
    { id: 'blue', name: '青', hex: 0x1e6bff, text: '車体の下から、青い光で路面を照らします。暗い所でよく見えます。' }, { id: 'purple', name: '紫', hex: 0x9a30ff, text: '車体の下から、紫の光で路面を照らします。暗い所でよく見えます。' },
    { id: 'pink', name: 'ピンク', hex: 0xff3aa0, text: '車体の下から、ピンクの光で路面を照らします。暗い所でよく見えます。' }, { id: 'green', name: '緑', hex: 0x22f08a, text: '車体の下から、緑の光で路面を照らします。暗い所でよく見えます。' },
    { id: 'white', name: '白', hex: 0xdfe8ff, text: '車体の下から、白い光で路面を照らします。暗い所でよく見えます。' }, { id: 'rainbow', name: 'にじ色', hex: 0x22c8ff, cycle: true, text: '色がゆっくり変わり続ける光で、路面を照らします。暗い所でよく見えます。' }] },
  flap: { title: 'マッドガード', none: 'なし', L: [
    { id: 'red', name: '赤', hex: 0xb31c22, text: 'タイヤの後ろに付く、赤い泥よけです。' }, { id: 'blue', name: '青', hex: 0x2456a8, text: 'タイヤの後ろに付く、青い泥よけです。' },
    { id: 'white', name: '白', hex: 0xe8e8e2, text: 'タイヤの後ろに付く、白い泥よけです。' }, { id: 'black', name: '黒', hex: 0x1c1d1f, text: 'タイヤの後ろに付く、黒い泥よけです。' }] },
  tail: { title: 'テールランプ', none: '純正の色', L: [
    { id: 'black', name: 'ブラックテール', hex: 0x1d0d10, text: '黒っぽいレンズの尾灯です。点くと赤く光ります。' }, { id: 'clear', name: 'クリアテール', hex: 0xd9dcde, text: '透明なレンズの尾灯です。点くと赤く光ります。' },
    { id: 'red', name: 'レッドテール', hex: 0xb01418, text: '後ろの灯を、全部赤いレンズにそろえます。' }] },
  two: { title: '塗り分け', none: '純正のまま', L: [
    { id: 'white', name: '白い屋根', hex: 0xf0f0ea, text: '屋根だけを白くします。' }, { id: 'black', name: '黒い屋根', hex: 0x1b1d20, text: '屋根だけを黒くします。' },
    { id: 'hood', name: '黒いボンネット', hex: 0x1b1d20, hood: true, text: 'ボンネットだけを黒くします。' }] },
  rear: { title: 'リアウインドウ', none: 'なし', L: [ // 絵は rearart.js（v0.188）
    { id: 'dcd', name: 'DCD', text: '後ろの窓に、白い文字「DCD」を貼ります。' }, { id: 'shinshu', name: 'SHINSHU', text: '後ろの窓に、白い文字「SHINSHU」を貼ります。' }, { id: 'ringo', name: 'RINGO', text: '後ろの窓に、白い文字「RINGO」を貼ります。' },
    { id: 'club', name: 'SHINSHU DRIVE CLUB', text: '後ろの窓に、2段の白い文字「SHINSHU DRIVE CLUB」を貼ります。' }, { id: 'yama', name: '山並み', text: '後ろの窓に、雪の残る山並みの白い線画を貼ります。' }, { id: 'apple', name: '白いりんご', text: '後ろの窓に、白いりんごを1つ貼ります。' },
    { id: 'family', name: 'りんごの家族', text: '後ろの窓に、大きさの違う4つのりんごを並べて貼ります。' }, { id: 'paw', name: '足あと', text: '後ろの窓に、動物の足あとを3つ貼ります。' }, { id: 'snow', name: '雪の結晶', text: '後ろの窓に、白い雪の結晶を貼ります。' }] },
  deco: { title: 'ステッカー', none: 'なし', L: [
    { id: 'apple', name: '大きなりんご', text: '左右のドアに、大きなりんごを貼ります。' },
    { id: 'center-w', name: '白い2本ライン', hex: 0xf0f0ea, text: '前から後ろまで続く、2本の白いラインです。' }, { id: 'center-k', name: '黒い2本ライン', hex: 0x1b1d20, text: '前から後ろまで続く、2本の黒いラインです。' },
    { id: 'side-w', name: '白いサイドライン', hex: 0xf0f0ea, text: '車体の横に、白いラインと文字「SHINSHU」を貼ります。' }, { id: 'side-k', name: '黒いサイドライン', hex: 0x1b1d20, text: '車体の横に、黒いラインと文字「SHINSHU」を貼ります。' }, { id: 'side-r', name: '赤いサイドライン', hex: 0xb31c22, text: '車体の横に、赤いラインと文字「SHINSHU」を貼ります。' }] },
};
export const AERO = { lip: 1, skirt: 1, under: 1, wing: 1 }; // エアロの種類（ゴーストの自分の車にも付く）
export const DRESS_KINDS = Object.keys(DRESSUP);
export const dressOf = (kind, id) => DRESSUP[kind].L.find((p) => p.id === id);
// 画面に出す名前と説明（大きさの2つは、車とタイヤの幅で変わる）。id = 'stock' は何も付けない時
const say = (v, s) => (typeof v === 'function' ? v(s) : v);
export const dressName = (spec, kind, id) => say(dressOf(kind, id)?.name ?? DRESSUP[kind].none, spec), dressText = (spec, p) => say(p.text, spec);
export const liftOf = (id) => dressOf('lift', id)?.m || 0;
// 傾けた車輪の置き方。c = 足したキャンバー °、left = 左の車輪 → [車体の前後の軸で回す角度 rad, 下の角が路面に沈まないよう中心を上げる量 m]
export const leanOf = (c, left, R, w) => { const a = Math.abs(c) * Math.PI / 180; return [(left ? -1 : 1) * a, R * (Math.cos(a) - 1) + w / 2 * Math.sin(a)]; };
// その車に付けられるか
export function dressFits(spec, kind, id) {
  const c = spec.id, soft = SOFT.includes(c) || spec.open, truck = TRUCK.includes(c);
  if (id === 'stock') return true;
  if (kind === 'inch') return inchFits(spec, dressOf('inch', id)?.up || 0); if (kind === 'rimw') return c !== 'canter_dump';
  if (c === 'canter_dump' && ['lift', 'camber', 'spacer'].includes(kind)) return false; // 後輪が2本ずつの大きなトラック
  if (kind === 'lift' && liftOf(id) < 0) return true; if (kind === 'camber') return true; if (kind === 'spacer') return id !== 'flush' || !!WIDE_LIP[c]; if (kind === 'pin') return !truck;
  if (kind === 'lift' || kind === 'snorkel') return mudFits(c) && (kind === 'lift' || !truck); // スポーツカー以外
  if (kind in AERO) return !truck && (id !== 'none' || !!STOCK_WING[c]);
  if (kind === 'roof') return !soft && !truck && !(id === 'rail' && RAILED.includes(c));
  if (kind === 'nose') return id === 'guard' ? mudFits(c) : id === 'bar' ? !soft && !truck : true;
  if (kind === 'back') return UPRIGHT.includes(c) && !(id === 'spare' && SPARED.includes(c));
  if (kind === 'two') return id === 'hood' ? !truck : !soft && !truck;
  if (kind === 'rear') return !truck && !(c in NARROW && (!NARROW[c] || NARROW[c].includes(id))); // 後ろの窓に、絵が乗る広さが無い車
  if (kind === 'deco') return !truck || !id.startsWith('center');
  return true;
}
// 今付けている物のうち、この車に付けられる物だけ
export const dressNow = (spec, fit) => Object.fromEntries(DRESS_KINDS.map((k) => [k, fit[k] && dressFits(spec, k, fit[k]) ? fit[k] : 'stock']));

