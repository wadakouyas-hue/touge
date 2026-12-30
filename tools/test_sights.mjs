// 景色の一場面の抽選：どのコースで何がどのくらい出るか、出る場面が無い景色が無いか。使い方: node tools/test_sights.mjs [回数]
import * as THREE from '../vendor/three.module.js';
import { loadCourse } from './load_course.mjs';
import { rollSky } from '../js/world/climate.js';
import { Sky } from '../js/world/sky.js';
import { SIGHTS } from '../js/world/sights.js';
const N = +process.argv[2] || 3000, sky = Object.create(Sky.prototype), all = {}; sky._st = {};
for (const [n, spots] of [['course', 4], ['togakushi', 6], ['zenkoji', 0], ['venus', 4], ['shibu', 2], ['norikura', 1], ['obasute', 0], ['sanada', 4]]) {
  const d = loadCourse(n), hit = {}; let any = 0, two = 0;
  for (let i = 0; i < N; i++) { const s = rollSky(sky, { data: d, workSpots: Array(spots).fill([0, 0]), town: d.town, highway: d.highway, circuit: d.circuit }, {}), w = s.show || {}, k = [...(w.sights?.k || []), ...['fire', 'fly', 'star'].filter((q) => w[q]), ...(s.mist?.sea ? ['sea'] : [])]; if (k.length) any++; if (k.length > 1) two++; if ((w.sights?.k.length || 0) > 3) console.log('NG 4つ以上'); for (const q of k) { hit[q] = (hit[q] || 0) + 1; all[q] = 1; } }
  console.log(`${n}: 何か出る ${(any / N * 100).toFixed(0)}%・2つ以上 ${(two / N * 100).toFixed(0)}%  ` + SIGHTS.filter((s) => hit[s.k]).map((s) => `${s.name}${(hit[s.k] / N * 100).toFixed(1)}`).join(' '));
}
const no = SIGHTS.filter((s) => !all[s.k]); console.log(no.length ? 'NG 出ない景色: ' + no.map((s) => s.name) : `全部OK（${SIGHTS.length}種類とも出る）`);
