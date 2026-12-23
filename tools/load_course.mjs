// コースのデータを読む（確認用の道具で共通）。base のあるコース（エムウェーブ練習場）は共通部分と合わせる
import fs from 'fs';
export function loadCourse(name) {
  let d = JSON.parse(fs.readFileSync(`data/${name}.json`));
  if (d.base) d = { ...JSON.parse(fs.readFileSync(`data/${d.base}.json`)), ...d };
  d.terrain.h = Float32Array.from(d.terrain.h);
  return d;
}
