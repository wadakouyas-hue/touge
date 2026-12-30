// 春夏秋冬の見た目（v0.93、yas 2026-12-26「処理や容量を食わない方法で、簡素でもよい」）
//   画像・形・データは増やさず、材質を描く計算の中で、緑の面の色だけを季節の色に変える。夏 = 元の色のまま
//   路面の滑りやすさ・気温・走りの計算は変えない。色・雪の量はすべて [推]
export const SEASONS = { spring: { label: '春', n: 0, day: 115 }, summer: { label: '夏', n: 1, day: 206 }, autumn: { label: '秋', n: 2, day: 301 }, winter: { label: '冬', n: 3, day: 25 } }; // day = 日の出・日の入りの計算に使う、1月1日からの日数
const S = { seasonN: { value: 1 } }; // 全部の材質で同じ物を使う
export const setSeason = (k) => { S.seasonN.value = (SEASONS[k] || SEASONS.summer).n; };

const HS = { value: 1e5 }; // 春でも地面に雪が残る高さ（乗鞍だけ。ほかのコースは届かない値）
export const setHighSnow = (on) => { HS.value = on ? 2330 : 1e5; };

const vary = 'varying vec3 vSeaW; varying float vSeaH;\n';
const noise = `uniform float seasonN; uniform float highSnow;
float seaH(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float seaN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(seaH(i), seaH(i+vec2(1,0)), f.x), mix(seaH(i+vec2(0,1)), seaH(i+vec2(1,1)), f.x), f.y); }
`;
// 色の変え方。c = 面の色、L = 明るさ、g = 緑の強さ、up = 面の向き（1 = 真上）、cov = 雪の量（標高が高いほど多い）
const BODY = {
  // 地面・遠くの山・法面の草
  ground: `if (seasonN < 0.5) { c *= mix(vec3(1.0), vec3(1.08, 1.10, 0.85), g); if (vSeaW.y > highSnow) c = mix(c, vec3(0.74, 0.79, 0.85), smoothstep(0.45, 0.72, up) * smoothstep(0.0, 170.0, vSeaW.y - highSnow - seaN(vSeaW.xz * 0.03) * 60.0)); }
    else if (seasonN < 2.5) c = mix(c, L * mix(vec3(1.75, 0.98, 0.34), vec3(1.42, 1.06, 0.40), seaN(vSeaW.xz * 0.02)), g * 0.72);
    else { c = mix(c, L * vec3(1.32, 1.02, 0.66), g * 0.85); c = mix(c, vec3(0.70, 0.75, 0.82), smoothstep(0.55, 0.78, up) * smoothstep(-0.12, 0.12, cov - seaN(vSeaW.xz * 0.045) * 0.75 - seaN(vSeaW.xz * 0.31) * 0.25)); }`,
  // 広葉樹（1本ごとに色を変える）：春は新緑と山桜、秋は紅葉、冬は葉の落ちた枝の色
  broad: `if (seasonN < 0.5) c = vSeaH < 0.11 ? (L * 1.6 + 0.52) * vec3(1.0, 0.56, 0.66) : c * vec3(1.32, 1.22, 0.75);
    else if (seasonN < 2.5) c = L * (vSeaH < 0.24 ? vec3(3.0, 0.50, 0.22) : vSeaH < 0.52 ? vec3(2.9, 0.95, 0.18) : vSeaH < 0.80 ? vec3(2.5, 1.45, 0.20) : vec3(1.35, 1.05, 0.35));
    else { c = (L * 1.5 + 0.05) * vec3(1.22, 1.0, 0.86) * (0.8 + vSeaH * 0.4); c = mix(c, vec3(0.64, 0.68, 0.74), smoothstep(0.1, 0.8, up) * cov * (0.45 + vSeaH * 0.4)); }`,
  // 針葉樹：一年中緑。冬は上の面に雪
  cedar: `if (seasonN < 0.5) c *= vec3(1.1, 1.1, 0.95);
    else if (seasonN < 2.5) c *= vec3(1.12, 0.96, 0.85);
    else { c *= vec3(0.95, 0.9, 0.95); c = mix(c, vec3(0.66, 0.71, 0.78), smoothstep(0.12, 0.42, up) * cov * (0.35 + vSeaH * 0.5)); }`,
  // カラマツ：春は明るい若葉、秋は黄金色、冬は葉が落ちて枝の色
  larch: `if (seasonN < 0.5) c *= vec3(1.35, 1.32, 0.8);
    else if (seasonN < 2.5) c = L * mix(vec3(2.05, 1.16, 0.30), vec3(1.75, 1.18, 0.36), vSeaH);
    else { c = (L * 1.2 + 0.05) * vec3(1.18, 0.95, 0.76) * (0.8 + vSeaH * 0.4); c = mix(c, vec3(0.64, 0.68, 0.74), smoothstep(0.15, 0.7, up) * cov * 0.4); }`,
  // 屋根など：冬の雪だけ
  roof: 'if (seasonN > 2.5) c = mix(c, vec3(0.70, 0.75, 0.82), smoothstep(0.6, 0.8, up) * smoothstep(0.1, 0.7, cov));',
};
// 材質に季節の色を付ける
export function seasonal(mat, kind) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.seasonN = S.seasonN; s.uniforms.highSnow = HS;
    s.vertexShader = vary + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 q = vec4( transformed, 1.0 ); vSeaH = 0.5;
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; vec2 k = fract( instanceMatrix[3].xz * vec2( 0.1731, 0.2917 ) ); vSeaH = fract( ( k.x + k.y * 1.7 ) * 7.13 + k.x * k.y * 31.7 );
  #elif defined( USE_COLOR_ALPHA )
    vSeaH = color.a; // 束にした木（bundle.js）。1本ごとの数を、色の4つ目に入れてある
  #endif
  vSeaW = ( modelMatrix * q ).xyz; }`);
    s.fragmentShader = vary + noise + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if ( seasonN < 0.5 || seasonN > 1.5 ) {
    vec3 c = diffuseColor.rgb; float L = dot( c, vec3( 0.3, 0.59, 0.11 ) ), g = smoothstep( 0.04, 0.26, ( c.g - max( c.r, c.b ) * 0.98 ) / max( c.g, 0.001 ) );
    float up = inverseTransformDirection( normal, viewMatrix ).y, cov = 0.5 + 0.5 * smoothstep( 400.0, 1100.0, vSeaW.y );
    ${BODY[kind]}
    diffuseColor.rgb = c;
  }`);
  };
  mat.customProgramCacheKey = () => 'season-' + kind; return mat;
}
