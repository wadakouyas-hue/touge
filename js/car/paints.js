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
];
export const paintById = (id) => PAINTS.find((p) => p.id === id);
// 今の色。純正の時は車の諸元の色
export const paintHex = (spec, id) => paintById(id)?.hex ?? spec.color ?? 0xf2f2ee;
