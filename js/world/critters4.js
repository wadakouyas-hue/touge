// 動物の形の追加分その3（v0.107、yas 2026-12-26「もっと増やせる？」）。作り方は critters3.js と同じ。大きさ・色は [推]
import { kite, register } from './critters.js';
import { both, fowl, flutter, dragonfly, snake, frog } from './critters2.js';
import { beetle, jaw, cicada, bee, lizard, mouse, B } from './critters3.js';
const mm = (P) => P.map((q) => q.map((v) => v / 1000));
// 番号（リプレイに残る）はこの並び順で決まる。足す時は必ず最後に足す
register([
  // 鳥
  ['peregrine', () => kite(0x5a6470, 0x2f363e, 0x23282e, 0xe6e0d4, 1.0)], ['hawkeagle', () => kite(0x6f5c48, 0x4a3c30, 0x3a2e26, 0xe0d4be, 1.7)],
  ['cormorant', () => fowl({ L: 0.24, r: 0.085, b: 0x1c1d1f, lo: 0x26282a, wg: 0x2a2622, hd: 0x1c1d1f, cheek: 0xe6e0c8, bk: 0xc9a86a, bl: 0.07, nk: [0.06, 0.22], hk: 0.04, tl: 0.14, S: [0.32, 0.66], W: 0.20, flap: 26 })],
  ['turtledove', () => fowl({ L: 0.10, r: 0.052, b: 0xa08a78, lo: 0xb09a8a, wg: 0x5a4a3e, wi: 0x9a6a44, hd: 0xa89488, neck: 0x5f7484, tl: 0.11, leg: 0.025, S: [0.14, 0.30], W: 0.12, flap: 46, scale: 1.1 })],
  ['magpie', B(0x9ab4cc, 0xd4d0c8, { hd: 0x17181c, cheek: 0xf0eee8, wg: 0x7aa4cc, tc: 0x7aa4cc, L: 0.09, r: 0.042, tl: 0.20, tw: 0.016, S: [0.09, 0.19], W: 0.10, flap: 34 })],
  ['lcuckoo', B(0x6f7680, 0xe6e4dc, { L: 0.105, r: 0.042, tl: 0.13, wg: 0x4a5058, S: [0.10, 0.24], W: 0.09, flap: 36, scale: 1.2 })],
  ['martin', () => fowl({ L: 0.050, r: 0.024, b: 0x1c2438, lo: 0xeeece4, wg: 0x171c2a, hd: 0x1c2438, cheek: 0xeeece4, tl: 0.045, tw: 0.014, fork: true, bl: 0.01, S: [0.07, 0.15], W: 0.05, scale: 1.35, flap: 40 })],
  ['swift', () => fowl({ L: 0.075, r: 0.026, b: 0x26221f, lo: 0x2f2a26, wg: 0x1c1917, hd: 0x26221f, cheek: 0xd8d0c4, tl: 0.07, tw: 0.012, fork: true, bl: 0.008, S: [0.10, 0.27], W: 0.045, scale: 1.35, flap: 44 })],
  ['stonechat', B(0x1f1c1c, 0xf0ece4, { hd: 0x17171a, cheek: 0x17171a, chest: 0xc8642a })], ['bluetail', B(0x2f62a8, 0xf0ece4, { cheek: 0xf0ece4, chest: 0xd88a3a })], ['robin', B(0x9a5a34, 0xb0aca4, { hd: 0xd8702a, cheek: 0xd8702a, chest: 0xd8702a })],
  ['wren', B(0x5f4230, 0x7a5a42, { L: 0.038, r: 0.026, tl: 0.025, climb: 0.9 })], ['dipper', B(0x3f2e24, 0x3f2e24, { L: 0.075, r: 0.046, tl: 0.03, S: [0.06, 0.13], W: 0.065 })], ['nuthatch', B(0x7a8ca0, 0xe8dccb, { cheek: 0xf0ece4, bl: 0.028, tl: 0.03 })], ['coaltit', B(0x5f6a74, 0xe0dccf, { hd: 0x17171a, cheek: 0xf0ece4, L: 0.044, r: 0.025, tl: 0.035 })],
  ['greenwood', B(0x7a8a4a, 0xd0ccb8, { hd: 0xb8302a, cheek: 0xb8bcb0, L: 0.10, r: 0.045, bl: 0.038, S: [0.10, 0.20], W: 0.10, flap: 32, peck: 0 })], ['bullfinch', B(0x8a929a, 0xa8aeb4, { hd: 0x17171a, cheek: 0xd8586a, wg: 0x1f2024, r: 0.036, bl: 0.014 })], ['grosbeak', B(0x9a9c9a, 0xb8b8b2, { hd: 0x1c2030, bk: 0xe8b82a, bl: 0.034, wg: 0x1c2030, L: 0.075, r: 0.042, hk: 0.030 })],
  ['brambling', B(0x2a2624, 0xf0ece4, { chest: 0xd8803a, hd: 0x3a3430, wg: 0x1f1c1c, wi: 0xd8803a })], ['siskin', B(0x8a9a34, 0xe0d44a, { hd: 0x2a2c1c, cheek: 0xd8cc3a, wg: 0x2a2c24, L: 0.045, r: 0.026 })], ['rosefinch', B(0xc0566a, 0xd8788a, { wg: 0x3a2e2c, tl: 0.065, L: 0.048, r: 0.028 })],
  ['teal', () => fowl({ L: 0.14, r: 0.062, b: 0x8f8e88, lo: 0xc0b8a8, wg: 0x5f564c, chest: 0xb8a488, hd: 0x8a4426, cheek: 0x2a6a4a, neck: 0x8a4426, bk: 0x2a2a2c, bl: 0.035, tl: 0.04, nk: [0.04, 0.06], hk: 0.036, S: [0.15, 0.33], W: 0.11, flap: 52 })],
  // けもの・小さな生き物
  ['mole', mouse(0x3a322c, 0x4a4038, { H: 0.035, L: 0.10, w: 0.030, d: 0.026, hl: 0.045, ear: [0.001, 0.001], tail: [[0.02, 0, 0.003]], nose: 0xe0a098, sn: 0.006 })], ['vole', mouse(0x6f5a44, 0xa89a88, { ear: [0.008, 0.006], tail: [[0.025, -0.012, 0.0025]] })],
  ['viper', () => snake(0x5a4634, 0x8a7258)], ['kajika', () => frog(0x7a7468, 1.9)], ['moriao', () => frog(0x3f8a34, 2.1)], ['salamander', lizard(0x3a3430, 0x6a6258, { scale: 2.1 })], ['ratgrass', () => snake(0xa8523a, 0xd8b88a)],
  // 虫
  ['camberwell', () => flutter(0x5a2a2c, 0xe8d8a0, 1.05)], ['wood', () => flutter(0xeceae0, 0x8a8a84, 0.85, { spots: [[0.034, -0.026, 0.005, 0x3a3a38]] })], ['skipper', () => flutter(0x6a5236, 0x4a3826, 0.6, { spots: [[0.028, -0.014, 0.003, 0xf0ece0], [0.022, 0.012, 0.003, 0xf0ece0]] })], ['glider', () => flutter(0x2a2420, 0x1c1815, 0.8, { spots: [[0.032, -0.018, 0.006, 0xf0ece4], [0.018, 0.010, 0.007, 0xf0ece4], [0.028, 0.012, 0.006, 0xf0ece4]] })], ['orangetip', () => flutter(0xf2f0e8, 0xe0ded4, 0.75, { spots: [[0.036, -0.022, 0.008, 0xf0902a]] })], ['beakb', () => flutter(0x5a4430, 0x3a2c20, 0.75, { spots: [[0.028, -0.014, 0.008, 0xd8802a], [0.024, 0.014, 0.007, 0xd8802a]] })],
  ['miyamaakane', () => dragonfly(0xd0341c, 0xa8542a, 0x9a3020, 1.9, 0xb88a5a)], ['kawatombo', () => dragonfly(0x2f9a6a, 0x3a8a5a, 0x2a5a44, 1.9, 0xc87a34)],
  ['ezoharu', () => cicada(0x6a4a2a, 0xa8824a, 0xc8ccc0, 14).done()], ['tsukutsuku', () => cicada(0x2a3a2c, 0x8a9a80, 0xc8d0c8, 14).done()], ['akaashi', () => jaw(beetle(0x241a18, 21, 9.5, { legs: 0x8a2a1c }), 21, 13, 0x1c1614, 0.5).done()],
  ['gomadara', () => { const s = beetle(0x17181c, 14, 5, { k: 4.8 }); for (const [x, z] of [[1.4, -3], [3, 0], [1.2, 3], [2.6, 6], [1.2, 9]]) both(s, 0, mm([[x - 0.8, 15.7 - x * 0.25, z], [x, 15.8 - x * 0.25, z - 0.9], [x + 0.8, 15.5 - x * 0.3, z], [x, 15.7 - x * 0.25, z + 0.9]]), 0xf0eee8); both(s, 0, mm([[1, 13, -13], [1.8, 13, -13], [15, 15, -24], [14, 15, -24.6]]), 0x5a5e64); return both(s, 0, mm([[14, 15, -24.6], [15, 15, -23.6], [24, 15, -8]]), 0x5a5e64).done(); }],
  ['tiger', () => { const s = beetle(0x2a4ac4, 10, 4, { k: 5.5, th: 0x2f9a6a, hd: 0xc8402a, legs: 0x2f6a9a }); return both(s, 0, mm([[0.4, 14.9, -1], [3.2, 14.3, -1], [3.2, 14.3, 1.2], [0.4, 14.9, 1.2]]), 0xd8542a).done(); }], ['bumblebee', () => bee(0x1f1a18, 0x17171a, 9, 5.2, { k: 5.5, th: 0xd8a83a }).done()],
]);
