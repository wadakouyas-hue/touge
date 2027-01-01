// ボディカラー（v0.143、yas 2026-12-28「チケット1枚消費でボディカラー変更」「架空の色で構わない」）
//   名前も色も架空（信州にちなんで Claude が決めた。実車の色名・色番号ではない）。id は開放の記録に残るので変えない
//   1色につき りんごチケット1枚、車ごと（game/garage.js の PARTS.paint）。塗り替わるのは材質 body の面だけ（樹脂や2色目の帯はそのまま）
export const PAINTS = [
  { id: 'apple', name: 'りんごレッド', hex: 0xb01824 },
  { id: 'maple', name: 'もみじオレンジ', hex: 0xd4581a },
  { id: 'apricot', name: 'あんずベージュ', hex: 0xe0b07c },
  { id: 'nanohana', name: '菜の花イエロー', hex: 0xe8bc14 },
  { id: 'wasabi', name: 'わさびグリーン', hex: 0x9dbb72 },
  { id: 'cedar', name: '杉木立グリーン', hex: 0x1f4c34 },
  { id: 'lake', name: '湖の青', hex: 0x1f74a8 },
  { id: 'sky', name: '高原の空', hex: 0x86b8dc },
  { id: 'dusk', name: '宵のネイビー', hex: 0x1c2c5c },
  { id: 'grape', name: 'ぶどうパープル', hex: 0x54306e },
  { id: 'sakura', name: 'さくらピンク', hex: 0xe6a6b8 },
  { id: 'chestnut', name: '栗ブラウン', hex: 0x5a3826 },
  { id: 'soba', name: 'そばグレー', hex: 0x7c7a75 },
  { id: 'rime', name: '霧氷シルバー', hex: 0xb8bfc5 },
  { id: 'snow', name: '新雪ホワイト', hex: 0xf3f4f2 },
  { id: 'night', name: '夜道ブラック', hex: 0x24272c },
  // ここから下は v0.185（yas 2027-01-01「他のボディ色いい感じに追加」）
  { id: 'kogyoku', name: '紅玉ワイン', hex: 0x6a1022 },
  { id: 'dawn', name: '朝焼けコーラル', hex: 0xdd7560 },
  { id: 'rice', name: '稲穂ゴールド', hex: 0xbf9434 },
  { id: 'sand', name: '土壁サンド', hex: 0xb7a27c },
  { id: 'pasture', name: '牧場アイボリー', hex: 0xebe0c2 },
  { id: 'young', name: '若葉ライム', hex: 0xa4c62c },
  { id: 'moss', name: '苔むすオリーブ', hex: 0x565c36 },
  { id: 'stream', name: '渓流ターコイズ', hex: 0x16897f },
  { id: 'ice', name: '雪渓アイスブルー', hex: 0xbfdbe3 },
  { id: 'gentian', name: 'りんどうブルー', hex: 0x2b3fb4 },
  { id: 'wisteria', name: '藤ラベンダー', hex: 0xa294c6 },
  { id: 'slate', name: '鉄平石グレー', hex: 0x464e57 },
];
// 選ぶ画面での並び（赤→黄→緑→青→紫→茶→灰→白黒）
const ORDER = 'apple kogyoku dawn sakura maple apricot rice nanohana young wasabi moss cedar stream sky ice lake gentian dusk wisteria grape chestnut sand pasture soba slate rime snow night'.split(' ');
PAINTS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
// ホイールの色（v0.185、yas「ホイールらしい色。ブロンズとか、白とか」）。ふちだけ別の色の車は、ふちは元の色のまま
export const RIM_COLORS = [
  { id: 'white', name: 'ホワイト', hex: 0xf2f2ee },
  { id: 'silver', name: 'シルバー', hex: 0xbcc1c5 },
  { id: 'bright', name: 'ブライトシルバー', hex: 0xdde3e8 },
  { id: 'titan', name: 'チタングレー', hex: 0x8a8781 },
  { id: 'gunmetal', name: 'ガンメタリック', hex: 0x555b62 },
  { id: 'black', name: 'マットブラック', hex: 0x35383c },
  { id: 'bronze', name: 'ブロンズ', hex: 0x8c6238 },
  { id: 'darkbronze', name: 'ダークブロンズ', hex: 0x57412c },
  { id: 'gold', name: 'ゴールド', hex: 0xcc9c34 },
  { id: 'champagne', name: 'シャンパン', hex: 0xcdb88e },
  { id: 'red', name: 'レッド', hex: 0xb31c22 },
  { id: 'blue', name: 'ブルー', hex: 0x2456a8 },
];
// タイヤの横の飾り（v0.185、yas「ホワイトレター等」）。kind = letter 文字・ribbon 太い帯・line 細い線。文字は架空の銘柄
export const SIDES = [
  { id: 'white', name: 'ホワイトレター', kind: 'letter', hex: 0xeceae2, text: 'タイヤの横に、白い文字が入ります。' },
  { id: 'yellow', name: 'イエローレター', kind: 'letter', hex: 0xe8b820, text: 'タイヤの横に、黄色い文字が入ります。' },
  { id: 'red', name: 'レッドレター', kind: 'letter', hex: 0xc82a26, text: 'タイヤの横に、赤い文字が入ります。' },
  { id: 'ribbon', name: 'ホワイトリボン', kind: 'ribbon', hex: 0xeceae2, text: 'タイヤの横に、太い白の帯が入ります。昔の車によく合います。' },
  { id: 'line', name: 'ホワイトライン', kind: 'line', hex: 0xeceae2, text: 'タイヤの横に、細い白の線が入ります。' },
  { id: 'redline', name: 'レッドライン', kind: 'line', hex: 0xc82a26, text: 'タイヤの横に、細い赤の線が入ります。' },
];
// ホイールの形（v0.185、yas「ホイールの見た目変更」）。大きさ（径）は車の純正のまま、見た目だけ。k = 径 0.2m の時の値（holes・gaps・cap の長さは径に合わせて伸び縮みする）。形も名前も架空
export const SHAPES = [
  { id: 'five', name: '5スポーク', rim: { spokes: 5, width: [0.062, 0.05] } },
  { id: 'star', name: '細身5スポーク', rim: { spokes: 5, width: [0.05, 0.026] } },
  { id: 'six', name: '6スポーク', rim: { spokes: 6, width: [0.046, 0.036] } },
  { id: 'twin', name: 'ツイン5スポーク', rim: { spokes: 5, double: 0.03, width: [0.026, 0.022] } },
  { id: 'y', name: 'Y字スポーク', rim: { spokes: 7, double: 0.036, root: 0.05, width: [0.022, 0.017] } },
  { id: 'ten', name: '10スポーク', rim: { spokes: 10, width: [0.026, 0.02] } },
  { id: 'fin', name: 'フィン', rim: { spokes: 20, width: [0.013, 0.015] } },
  { id: 'mesh', name: 'メッシュ', rim: { spokes: 10, double: 0.05, root: -0.6, thin: 0.02, width: [0.011, 0.011], lip: 0xd4d8db } },
  { id: 'eight', name: '8スポーク', rim: { spokes: 8, width: [0.04, 0.026], lip: 0xd4d8db } },
  { id: 'holes', name: '丸穴', rim: { holes: [8, 0.026, 0.138] } },
  { id: 'steel', name: 'スチール', rim: { holes: [12, 0.0125, 0.15], cap: 0.05 } },
  { id: 'dish', name: 'ディッシュ', rim: { holes: [5, 0.014, 0.15] } },
  // ここから下は v0.186（yas「追加のホイール」）
  { id: 'three', name: '3スポーク', rim: { spokes: 3, width: [0.085, 0.075] } },
  { id: 'bigfour', name: '4つ穴', rim: { holes: [4, 0.046, 0.108], lip: 0xd4d8db } },
  { id: 'bigeight', name: '大きな丸穴', rim: { holes: [6, 0.041, 0.118] } },
  { id: 'turbine', name: 'タービン', rim: { spokes: 9, holes: [9, 0.006, 0.05], cuts: [[0.42, 6], [0.62, 16], [0.90, 20], [0.90, 44], [0.62, 36], [0.42, 24]] } },
  { id: 'rally', name: '幅広8スポーク', rim: { spokes: 8, width: [0.052, 0.05] } },
  { id: 'bead', name: 'オフロード', rim: { spokes: 6, width: [0.058, 0.07], cap: 0.045, lip: 0xa9aeb2 } },
  { id: 'wire', name: 'ワイヤー', rim: { spokes: 16, double: 0.06, root: -0.9, thin: 0.03, width: [0.005, 0.005], lip: 0xdfe3e6 } },
  { id: 'snow', name: '雪の結晶', rim: { spokes: 6, double: 0.062, root: -0.15, width: [0.03, 0.02] } },
];
export const shapeById = (id) => SHAPES.find((p) => p.id === id);
// 形を、この車のホイールの半径 R に合わせる
export const shapeRim = (rim, R) => ({ ...rim, radius: R, ...(rim.holes && { holes: rim.holes.map((v, i) => (i ? v * R / 0.2 : v)) }), ...(rim.cap && { cap: rim.cap * R / 0.2 }) });
export const rimById = (id) => RIM_COLORS.find((p) => p.id === id);
export const sideById = (id) => SIDES.find((p) => p.id === id);
export const paintById = (id) => PAINTS.find((p) => p.id === id);
// 今の色。純正の時は車の諸元の色
export const paintHex = (spec, id) => paintById(id)?.hex ?? spec.color ?? 0xf2f2ee;
