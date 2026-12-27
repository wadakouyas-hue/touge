// 前照灯の照らし方（v0.94、yas 2026-12-26「真ん中から1灯照らすだけ → 現実に近く」）
// three.js のスポットライト1つの計算を差し替え、左右2灯の配光と、後ろの灯の赤い照り返しを1回の計算で出す（灯を増やさないので軽い）
//   すれ違い用 = 水平より少し下で切れ、左側だけ斜めに上がる（日本の左側通行）。走行用 = 正面の遠くまで届く
//   ゲームの中のスポットライトは前照灯だけ、という前提。形と強さはすべて [推]
import { ShaderChunk, ShaderLib } from '../../vendor/three.module.js';

// 全材質で同じ物を共有する（mist.js と同じやり方。Vector にすると材質ごとに写しになる）
export const BEAM = {
  beamP: { value: { x: 0.6, y: 0.01, z: 0, w: 4.2 } }, // 左右の灯の間隔の半分, 境のぼけ, 走行用の割合 0〜1, 前の灯から後ろの灯まで m
  beamR: { value: { x: 0, y: 0, z: 0 } },              // 後ろの灯の照り返しの色と強さ
};
for (const k in ShaderLib) if (ShaderLib[k].uniforms.spotLights) Object.assign(ShaderLib[k].uniforms, BEAM);

const beamFn = `float beamOf( float h, float v ) {
  float cut = - 0.010 + clamp( - h * 0.27, 0.0, 0.032 );
    float under = 1.0 - smoothstep( cut - beamP.y, cut + beamP.y, v );
    float h2 = h * h, vh = v + 0.034;
    float low = 1.05 * exp( - ( h + 0.03 ) * ( h + 0.03 ) * 45.0 - vh * vh * 900.0 )
      + 0.42 * exp( - h2 * 7.0 - v * v * 60.0 ) + 0.13 * exp( - h2 * 1.3 - v * v * 7.0 );
    float over = 0.016 * exp( - h2 * 4.0 - v * v * 40.0 ); // 境より上へもれる弱い光（標識や木がうっすら見える）
    float high = 1.5 * exp( - h2 * 70.0 - v * v * 260.0 ) + 0.4 * exp( - h2 * 9.0 - v * v * 45.0 );
    return low * under + over + beamP.z * high;
  }
`;
const src = ShaderChunk.lights_pars_begin, at = src.indexOf('void getSpotLightInfo('), end = src.indexOf('#endif', at);
if (at < 0) console.error('headbeam: getSpotLightInfo が見つからない');
else ShaderChunk.lights_pars_begin = src.slice(0, at) + `
  uniform vec4 beamP; uniform vec3 beamR;
${beamFn}  void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
    if ( spotLight.color.g <= 0.0 && beamR.r <= 0.0 ) { light.color = vec3( 0.0 ); light.direction = vec3( 0.0, 1.0, 0.0 ); light.visible = false; return; } // 昼（灯が消えている）は計算しない（v0.127）
    vec3 L = spotLight.position - geometryPosition;
    vec3 f = - spotLight.direction, r = normalize( cross( f, viewMatrix[ 1 ].xyz ) ), u = cross( r, f );
    float X = - dot( L, r ), Y = - dot( L, u ), Z = - dot( L, f );
    light.color = vec3( 0.0 ); light.direction = u;
    if ( Z > 0.05 ) {
      if ( spotLight.color.g > 0.0 ) {
        float k = 1.0 / Z, a = beamOf( ( X - beamP.x ) * k, Y * k ) + beamOf( ( X + beamP.x ) * k, Y * k );
        // 遠いほど目が慣れて明るく見える分、落ち方を実際（距離の2乗）よりゆるくする
        light.color = spotLight.color * ( a / ( 1.0 + 0.055 * Z * sqrt( Z ) ) * ( 1.0 - smoothstep( 110.0, 230.0, Z ) ) );
        // 路面は浅い角度でも光を返すので、光の来る向きを少し上に起こす
        light.direction = normalize( normalize( L ) + u * 0.16 );
      }
    } else if ( Z < - beamP.w && beamR.r > 0.0 ) {
      vec3 B = L - f * beamP.w; float d2 = dot( B, B );
      light.color = beamR * ( 1.0 - smoothstep( 30.0, 110.0, d2 ) ) * smoothstep( 0.0, 1.6, - Z - beamP.w ) / ( 1.0 + d2 );
      light.direction = normalize( B );
    }
    light.visible = light.color.r > 0.0;
  }
` + src.slice(end);

// 白線・反射板（MeshBasicMaterial）：昼は元の色のまま、夜は暗くなり、前照灯の当たる所だけ光を返す
export const RETRO = {
  retroP: { value: { x: 0, y: 0, z: 0, w: 1 } }, // 前照灯の位置（世界座標）, 昼の明るさ 0〜1
  retroF: { value: { x: 0, y: 0, z: -1 } }, retroU: { value: { x: 0, y: 1, z: 0 } }, // 車の前・上
  retroC: { value: { x: 0, y: 0, z: 0 } }, // 光の色と強さ
};
export function retro(mat, gain = 1) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, RETRO, { beamP: BEAM.beamP });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRetro;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
      vRetro = ( modelMatrix * q ).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRetro; uniform vec4 beamP, retroP; uniform vec3 retroF, retroU, retroC;\n' + beamFn)
      .replace('#include <opaque_fragment>', `{ vec3 d = vRetro - retroP.xyz; float Z = dot( d, retroF ), k = retroP.w;
      vec3 e = vec3( k );
      if ( retroC.g > 0.0 && Z > 0.05 ) { float X = dot( d, cross( retroF, retroU ) ), Y = dot( d, retroU );
        float a = beamOf( ( X - beamP.x ) / Z, Y / Z ) + beamOf( ( X + beamP.x ) / Z, Y / Z );
        e += retroC * ( a * ${gain.toFixed(2)} / ( 1.0 + 0.03 * Z * sqrt( Z ) ) * ( 1.0 - smoothstep( 110.0, 230.0, Z ) ) ); }
      outgoingLight *= min( e, vec3( 1.0 ) ); }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'retro' + gain; return mat;
}
