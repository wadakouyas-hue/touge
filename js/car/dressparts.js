// ドレスアップの一覧と、付けられる車（v0.186）。形は dressup.js（3Dの部品を読まないよう、走りの計算と試験が使う物だけをここに分ける）
import { mudFits } from './tires.js';

const TRUCK = ['sambar_tt2', 'canter_dump'], SOFT = ['beat_pp1', 's2000_ap1']; // 荷台のある車、屋根が幌の車
const RAILED = ['atenza_gj', 'lancaster_bhe']; // 初めから屋根の棒がある車
const SPARED = ['jimny_jb64', 'pajero_v55w', 'fj_cruiser', 'lc76_grj', 'defender_110']; // 初めから背面タイヤがある車
// 後ろが立っていて、はしごや背面タイヤを付けられる車
const UPRIGHT = ['sg9', 'forester_sh5', 'cx5_kf', 'vezel_rv5', 'probox_ncp160v', 'alphard_agh40w', 'cx60_kh3p', 'pajero_v55w', 'jimny_jb64', 'tocot_la550s', 'defender_110', 'fj_cruiser', 'lc76_grj', 'sequoia_xk60', 'elysion_rr5', 'voxy_zrr80', 'esse_l235s', 'none_rs_jg3', 'zrv_rz4', 'cx7_er3p', 'crosstrek_tb'];
// 部品の一覧。id は開放の記録に残るので変えない。g = 絵（paintshop.js が車の横向きの絵に重ねる線）
export const DRESSUP = {
  lift: { title: '車高を上げる', none: '純正の車高', L: [
    { id: 'up40', name: 'リフトアップ 40mm', m: 0.04, text: '車体を40mm持ち上げます。重心が上がる分、カーブでは少し傾きやすくなります。', g: 'M8 47v-9M5 41l3-3 3 3' },
    { id: 'up75', name: 'リフトアップ 75mm', m: 0.075, text: '車体を75mm持ち上げます。タイヤのまわりのすき間が大きく見えます。重心がかなり上がるので、速く曲がると転ぶことがあります。', g: 'M8 47v-9M5 41l3-3 3 3M8 36v-8M5 31l3-3 3 3' }] },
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
  flap: { title: 'マッドガード', none: 'なし', L: [
    { id: 'red', name: '赤', hex: 0xb31c22, text: 'タイヤの後ろに付く、赤い泥よけです。' }, { id: 'blue', name: '青', hex: 0x2456a8, text: 'タイヤの後ろに付く、青い泥よけです。' },
    { id: 'white', name: '白', hex: 0xe8e8e2, text: 'タイヤの後ろに付く、白い泥よけです。' }, { id: 'black', name: '黒', hex: 0x1c1d1f, text: 'タイヤの後ろに付く、黒い泥よけです。' }] },
  tail: { title: 'テールランプ', none: '純正の色', L: [
    { id: 'black', name: 'ブラックテール', hex: 0x1d0d10, text: '黒っぽいレンズの尾灯です。点くと赤く光ります。' }, { id: 'clear', name: 'クリアテール', hex: 0xd9dcde, text: '透明なレンズの尾灯です。点くと赤く光ります。' },
    { id: 'red', name: 'レッドテール', hex: 0xb01418, text: '後ろの灯を、全部赤いレンズにそろえます。' }] },
  two: { title: '塗り分け', none: '純正のまま', L: [
    { id: 'white', name: '白い屋根', hex: 0xf0f0ea, text: '屋根だけを白くします。' }, { id: 'black', name: '黒い屋根', hex: 0x1b1d20, text: '屋根だけを黒くします。' },
    { id: 'hood', name: '黒いボンネット', hex: 0x1b1d20, hood: true, text: 'ボンネットだけを黒くします。' }] },
  deco: { title: 'ステッカー', none: 'なし', L: [
    { id: 'glitter', name: 'キラキラの文字', text: '後ろの窓に、きらきら光る粒の文字「DCD」を貼ります。' },
    { id: 'apple', name: '大きなりんご', text: '左右のドアに、大きなりんごを貼ります。' },
    { id: 'center-w', name: '白い2本ライン', hex: 0xf0f0ea, text: '前から後ろまで続く、2本の白いラインです。' }, { id: 'center-k', name: '黒い2本ライン', hex: 0x1b1d20, text: '前から後ろまで続く、2本の黒いラインです。' },
    { id: 'side-w', name: '白いサイドライン', hex: 0xf0f0ea, text: '車体の横に、白いラインと文字「SHINSHU」を貼ります。' }, { id: 'side-k', name: '黒いサイドライン', hex: 0x1b1d20, text: '車体の横に、黒いラインと文字「SHINSHU」を貼ります。' }, { id: 'side-r', name: '赤いサイドライン', hex: 0xb31c22, text: '車体の横に、赤いラインと文字「SHINSHU」を貼ります。' }] },
};
export const DRESS_KINDS = Object.keys(DRESSUP);
export const dressOf = (kind, id) => DRESSUP[kind].L.find((p) => p.id === id);
export const liftOf = (id) => dressOf('lift', id)?.m || 0;
// その車に付けられるか
export function dressFits(spec, kind, id) {
  const c = spec.id, soft = SOFT.includes(c) || spec.open, truck = TRUCK.includes(c);
  if (id === 'stock') return true;
  if (kind === 'lift' || kind === 'snorkel') return mudFits(c) && (kind === 'lift' ? c !== 'canter_dump' : !truck); // スポーツカー以外
  if (kind === 'roof') return !soft && !truck && !(id === 'rail' && RAILED.includes(c));
  if (kind === 'nose') return id === 'guard' ? mudFits(c) : id === 'bar' ? !soft && !truck : true;
  if (kind === 'back') return UPRIGHT.includes(c) && !(id === 'spare' && SPARED.includes(c));
  if (kind === 'two') return id === 'hood' ? !truck : !soft && !truck;
  if (id === 'glitter' && ['a45_amg', 'beat_pp1', 'brera_939'].includes(c)) return false; // 後ろの窓に、字が乗る広さが無い
  if (kind === 'deco') return !truck || id !== 'glitter' && !id.startsWith('center');
  return true;
}
// 今付けている物のうち、この車に付けられる物だけ
export const dressNow = (spec, fit) => Object.fromEntries(DRESS_KINDS.map((k) => [k, fit[k] && dressFits(spec, k, fit[k]) ? fit[k] : 'stock']));

