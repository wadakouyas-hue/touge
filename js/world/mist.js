// 霧の描き方：three.js のふつうの霧（遠くほどかすむ）に、標高で濃さの変わる霧の層と、太陽の方向の明るみを足す
// 全部の材質に効くよう、three.js の霧の部品を起動時に差し替える（材質を作る前に読み込むこと）
import { ShaderChunk, ShaderLib } from '../../vendor/three.module.js';

// 値は全材質で同じ物を共有する（three.js は Vector・Color でない物は写しを作らない）
export const MIST = {
  mistP: { value: { x: 0, y: 0, z: 0.01, w: 0 } },   // 濃さ, 境の標高, 薄くなる割合, （空き）
  mistC: { value: { x: 1, y: 1, z: 1 } },            // 霧の色
  glowD: { value: { x: 0, y: 1, z: 0 } },            // 太陽の方向
  glowC: { value: { x: 0, y: 0, z: 0 } },            // 太陽の方向の明るみ
};
for (const k in ShaderLib) if (ShaderLib[k].uniforms.fogColor) Object.assign(ShaderLib[k].uniforms, MIST);

ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vFogW;
#endif`;
ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogW = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif`;
ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW;
  uniform vec4 mistP; uniform vec3 mistC; uniform vec3 glowD; uniform vec3 glowC;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float fogDist = length( vFogW );
  float fogS = max( dot( vFogW / max( fogDist, 0.001 ), glowD ), 0.0 );
  vec3 fogGlow = glowC * fogS * fogS * fogS * fogS;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + fogGlow, fogFactor );
  if ( mistP.x > 0.0 ) {
    float mA = max( ( cameraPosition.y - mistP.y ) * mistP.z, 0.0 ); // w = 雲海の上の面のうねり
    vec2 mQ = cameraPosition.xz + vFogW.xz;
    float mB = max( ( cameraPosition.y + vFogW.y - mistP.y - mistP.w * 14.0 * sin( mQ.x * 0.0061 + sin( mQ.y * 0.0043 ) ) * sin( mQ.y * 0.0053 ) ) * mistP.z, 0.0 );
    float mD = mB - mA;
    float mI = abs( mD ) < 0.01 ? exp( - 0.5 * ( mA + mB ) ) : ( exp( - mA ) - exp( - mB ) ) / mD;
    gl_FragColor.rgb = mix( gl_FragColor.rgb, mistC + fogGlow, 1.0 - exp( - mistP.x * mI * fogDist ) );
  }
#endif`;
