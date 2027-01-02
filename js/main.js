// ゲームのまとめ役：画面・ループ・視点・メニュー
import './boot.js'; // 必ず最初に読む
import * as THREE from 'three';
import { Gate, stay, again } from './ui/gate.js';
import { CARS, carById } from './car/cars.js';
import { carCard, HIDDEN } from './car/info.js';
import { Picker, carItems, carTools, courseItems } from './ui/picker.js';
import { PaintShop } from './ui/paintshop.js';
import { dressName, AERO, DRESSUP, DRESS_KINDS, dressNow, dressOf, liftOf, leanOf } from './car/dressparts.js';
import { Neon } from './car/neon.js';
import { paintById, paintHex, rimById, sideById, shapeById } from './car/paints.js';
import { Vehicle, LAYOUTS } from './car/vehicle.js';
import { widthFor, widthFits, WIDTHS, TIRE_TYPES, stockTire } from './car/tires.js';
import { SUSPENSIONS, weightCut } from './car/suspension.js';
import { partFits, downforceAt150, brakeGrip, BODY } from './car/driveparts.js';
import { KIT, applyEngineParts, enginePower, popAmount } from './car/engineparts.js';
import { Garage, FREE, LOOKS, checkDevPassword } from './game/garage.js';
import { Customs, ROWS } from './ui/customs.js';
import { FFB } from './ffb.js';
import { buildCarModel, recordLift } from './car/model.js';
import { Course } from './world/course.js';
import { calmShadows } from './world/bundle.js';
import { makeTestCourse } from './world/testcourse.js';
import { BEAM, RETRO } from './world/headbeam.js';
import { LAMPS, lampKind, kelvin, lightMats, Flares } from './car/lights.js';
import { Sky } from './world/sky.js';
import { rollSky, clockAt, applySky, skyLabel, valleyMist, mountainFog } from './world/climate.js';
import { Input, WheelMapper } from './input.js';
import { TouchControls, isTouchDevice, toggleFullscreen, isStandalone, press } from './touch.js';
import { TouchLayout, NO_TOUCH } from './ui/layout.js';
import { Sound } from './audio/sound.js';
import { TrackFx } from './game/trackfx.js';
import { CarFx } from './game/carfx.js';
import { surround } from './audio/surround.js';
import { voiceOf } from './audio/voice.js';
import { tireFeel } from './car/tirefeel.js';
import { padRumble } from './padrumble.js';
import { AIS, loadAi, aiRecord } from './game/rival.js';
import { TimeAttack, fmt, sign } from './game/timeattack.js';
import { AutoReturn } from './game/autoreturn.js';
import { Cones, DriftMeter } from './game/cones.js';
import { Wildlife } from './world/wildlife.js';
import { Flora, PLANTS } from './world/flora.js';
import { Moments } from './world/moments.js';
import { Sights } from './world/sights.js';
import { Steam } from './world/shibu.js';
import { HighSnow } from './world/norikura.js';
import { NightLights } from './world/highway.js';
import { Roadwork } from './world/roadwork.js';
import { part, tuneOf } from './ui/particons.js';
import { TUNE, TUNE_GROUPS, tuneFits, tuneFixed, tuneText, cleanTune } from './car/tuning.js';
import { Zukan, ALL, byId as zukanById } from './game/zukan.js';
import { RareFx, levelOf } from './game/rarefx.js';
import { zukanScreen, paint } from './ui/zukan.js';
import { LensHud, PaceHud } from './game/lens.js';
import { UiNav } from './ui/nav.js';
import { TrackCams } from './game/replaycam.js';
import { Director, RIGS } from './game/director.js';
import { Ridge, icon, planIcon } from './ui/ridge.js';
import { showTicket } from './ui/ticket.js';
import { SettingsView, NOTE, pic, cut } from './ui/settings.js';
import { Scenery } from './ui/scenery.js';
import { ResultRidge } from './ui/result.js';
import { LEVELS, pace as paceOf, Trophies, runKey, allKeys, cupSvg, CAR_IMG } from './game/cry.js';
import { LESSON_COURSE, CAMS, SCENES, loadLesson, buildLine, LessonRun, LessonPanel, lessonCamera } from './game/lesson.js';
import { Recorder, Player, snapCar, ghostOfReplay, saveReplay, loadReplay } from './game/replay.js';

import { initSave, keepSafe, attachGhost, snapshot, snapList, restore, makeFile, readFile, summary, AutoFile, FILE } from './game/save.js';

export const VERSION = '0.193.0';

const $ = (id) => document.getElementById(id);
const PHYS_HZ = 500;

const savedBack = await initSave(); // 控えを作る・ゴーストを移す。保存が消えていたら控えから戻す（設定を読む前に）
const settings = Object.assign({
  weather: 'auto', view: 'bonnet', autoShift: true, sMode: false, autoClutch: true, abs: true, tcs: true,
  engineSound: 'auto', autoReturn: true, stations: true, mapStations: false, lensGuide: 'both', quality: 'normal', drive: 'auto', hShifter: false, car: 'ep3',
}, JSON.parse(localStorage.getItem('touge.settings') || '{}'));
// v0.150（yas 2026-12-29）：駆動方式とエンジン音はいつも車に合わせる。道に戻す・道筋の表示は選べなくしたので、前に「しない」にしていた人も一度だけ「する」に戻す
settings.drive = settings.engineSound = 'auto';
if (!settings.v150) { settings.autoReturn = settings.guide = true; settings.v150 = true; }
if (!settings.v154) { if (settings.lensGuide === 'map') settings.lensGuide = 'both'; settings.v154 = true; } // ペースノート＋マップを標準に（yas 2026-12-30）。ペースノートだけを選んでいた人はそのまま
if (!settings.v1471) { settings.stations = true; settings.v1471 = true; } // v0.147.0 で消した道ばたの札を一度だけ戻す（yas 2026-12-29）
// 走り方のレクチャー（?lesson=1、game/lesson.js）：黒い CR-X と群サイB を一時的に使う。この間は設定・開放・走行距離を何も保存しない
const LESSON = /[?&]lesson=1/.test(location.search), lessonRep = LESSON ? await loadLesson().catch((e) => { console.warn(e); return null; }) : null;
const lessonUrl = (on) => { const q = new URLSearchParams(location.search); if (on) q.set('lesson', '1'); else q.delete('lesson'); return location.pathname + (q.size ? '?' + q : ''); };
if (LESSON && !lessonRep) { stay(); location.replace(lessonUrl(false)); }
if (lessonRep) Object.assign(settings, { car: lessonRep.car, course: LESSON_COURSE, reverse: false, drive: 'auto', rival: 'off', weather: 'clear', timeMode: 'fixed', time: 12, flow: 0, autoReturn: false, hShifter: false });
if (settings.rival === 'crx' || settings.rival === 'ai') settings.rival = 'best'; // 黒いCR-Y はゴーストの切り替えから外した（v0.160）
// 黒いCR-Y に挑戦（game/cry.js、v0.161）：オンの間は、ゴーストの代わりに CR-Y が走る。rv() = 今いっしょに走る相手
if (!settings.cry || !LEVELS[settings.cry.lv]) settings.cry = { on: false, lv: 0 };
const cryOn = () => !LESSON && settings.cry.on, rv = () => (cryOn() ? 'crx' : settings.rival);
const saveSettings = () => { if (!LESSON) localStorage.setItem('touge.settings', JSON.stringify(settings)); };

// ---------- 準備 ----------
// iPhone など画面で操作する端末（試す用）：軽くして、画面の操作を出す。?touch=1 でも試せる
const TOUCH = isTouchDevice() || /[?&]touch=1/.test(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: TOUCH ? 'default' : 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1 : settings.quality === 'high' ? 2 : 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.08, 32000);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// コースの一覧（メニューで選ぶ。選ぶとページを読み直す）
// 公道は「ドライブコース」、閉鎖された施設（群サイ・エムウェーブ）は「練習コース」と呼ぶ（yas 2026-12-23）
const kindOf = (id) => (/^(gunsai|mw)_/.test(id) ? '練習コース' : 'ドライブコース');
const COURSES = [
  { id: 'asakawa', file: 'data/course.json', area: '信州・北', name: '朝川ループライン', text: 'ループ橋とトンネルを抜けて、天狗高原へ上っていく山道。' },
  { id: 'togakushi', file: 'data/togakushi.json', area: '信州・北', name: '十隠 ことりライン', text: '池のほとりから門前の集落を通り、森の奥の鳥居まで。森の中を抜ける長いコース。' },
  { id: 'kinasa', file: 'data/kinasa.json', flip: true, area: '信州・北', name: '鬼なし街道', text: '町はずれの交差点から川の谷を上り、山あいの町まで。トンネルと洞門が続く道。' },
  { id: 'nanamagari', file: 'data/nana.json', area: '信州・北', name: '八曲り坂', text: '門前町の北から、スノーシェッドにおおわれた急坂のつづら折りを上りきる。' },
  { id: 'sanada', file: 'data/sanada.json', area: '信州・北', name: '六文峠', text: 'ふもとの信号から標高差 約590m を上り、折り返しの続く森を抜けて、峠の待避所へ。' },
  { id: 'venus', file: 'data/venus.json', area: '信州・南', name: '美茄子ライン', text: '霧の峰の草原を上って風車肩へ。山見台、風車高原を通り、茄子紺湖のほとりまで下る、見晴らしのよいコース。' },
  { id: 'usui', file: 'data/usui.json', area: '信州・東', name: '薄日峠（旧道）', text: 'ふもとの町から県境まで、番号の付いた184のカーブを上る。湖、レンガのアーチ橋「虫めがね橋」、狸ノ平の駅の跡を通る、林の中の旧道。' },
  { id: 'azusa', file: 'data/azusa.json', area: '信州・中', name: '三つダム街道', text: '深い谷を上る道。稲架・水鏡・渡り川の3つのアーチダムと湖をたどり、せまい古いトンネルを抜けて、渡り川ダムの堤の上でゴール。' },
  { id: 'shibu', file: 'data/shibu.json', area: '信州・北', name: '渋柿峠', text: '筆川から雪よけの屋根を抜けて渋柿峠へ上り、標高2172mの最高地点を越える。山鳥峠、白煙山のレストハウス、つづら折りの下りを経て、硫黄のガスで白く荒れた硫黄河原まで約20km。' },
  { id: 'norikura', file: 'data/norikura.json', area: '信州・中', name: '馬岳こだまライン', text: '馬岳高原の案内所前から、標高2716mの県境を越え、板の間平のバスターミナル前まで約20km。カラマツの森を抜けると、ハイマツと岩の斜面を折り返しながら上る。春は雪の壁の間を走る。' },
  { id: 'nagano_ex', file: 'data/obasute.json', revFile: 'data/obasute_up.json', dirs: ['下り線', '上り線'], area: '信州・北', name: '信州スカイウェイ（月見SA〜あんずIC）', text: '片側2車線の高速道路。下り線は月見サービスエリアの建物の裏から駐車場の外側を回って本線へ合流し、盆地を見下ろす長い下り坂と5つのトンネルを抜けて、あんずインターの料金所へ。上り線は、料金所から月見サービスエリアへ上る。' },
  { id: 'zenkoji', file: 'data/zenkoji.json', area: '信州・北', name: '門前町', text: '寺のまわりをぐるりと回る周回コース。石積みとなまこ壁の塀、石畳の道、山門の横を通る。曲がる所は矢印の看板とパイロンが目印。3周のタイムを計る。' },
  { id: 'gunsai_b', file: 'data/gunsai_b.json', area: 'となりの県の山の中', name: '山菜モーターパーク', flip: true, text: '折り返しを回り、林の中を抜けて下っていく。うねりの多い荒れた路面と、路肩の落ち葉が特徴。' },
  { id: 'mw_circle_s', file: 'data/mwave_circle_s.json', area: '練習場', name: '定常円 小', text: '半径12mの円を5周。前輪が逃げない速さとアクセルの加減を覚える。左回り。' },
  { id: 'mw_circle_l', file: 'data/mwave_circle_l.json', area: '練習場', name: '定常円 大', text: '半径25mの円を5周。小より速く、横滑りを保つ練習にも使える。左回り。' },
  { id: 'mw_slalom', file: 'data/mwave_slalom.json', area: '練習場', name: 'パイロンスラローム', text: '18mおきの12本を、左右交互にぬって走る。東側の細長い駐車場。' },
  { id: 'mw_gymkhana', file: 'data/mwave_gymkhana.json', area: '練習場', name: 'ジムカーナ', text: 'スラローム、180度ターン、360度ターン、8の字、折り返しをつないだコース。緑の線が走る道筋。' },
  { id: 'mw_drift', file: 'data/mwave_drift.json', area: '練習場', name: '車両コントロール練習', text: '長い直線から大きな左、切り返して右、もう一度左。白線の間を通り、内側の3本並んだパイロンに寄せる。' },
];
for (const c of COURSES) { c.kind = kindOf(c.id); c.one = c.kind === '練習コース'; } // one = 順走だけ（群サイと練習コース、v0.157、yas 2026-12-30）
if (COURSES.find((c) => c.id === settings.course)?.one) settings.reverse = false;
// 高速道路は、逆走ではなく反対側の車線（別のデータ）を走る
const fileOf = (c) => (c.revFile && settings.reverse ? c.revFile : c.file);
async function loadCourseData() {
  // 実在の道のデータがあればそれを使う。無ければ試験コース
  const c = COURSES.find((c) => c.id === settings.course) || COURSES[0];
  try {
    const r = await fetch(fileOf(c), { cache: 'no-cache' });
    if (r.ok) {
      let d = await r.json();
      if (d.base) d = { ...(await (await fetch(`data/${d.base}.json`, { cache: 'no-cache' })).json()), ...d }; // 同じ場所を使うコースの共通部分
      if (d.twin) d.twinData = await (await fetch(`data/${d.twin}.json`, { cache: 'no-cache' })).json(); // 高速道路の反対側の車線
      d.terrain.h = Float32Array.from(d.terrain.h);
      d.isReal = true;
      return d;
    }
  } catch (e) { /* 試験コースへ */ }
  return makeTestCourse();
}

const courseData = await loadCourseData();
const course = new Course(courseData);
// 走る向き。flip = 道のデータの逆向きを「順走」とするコース（群サイB、yas 2026-12-22）
const curCourse = COURSES.find((c) => c.id === settings.course) || COURSES[0];
course.setReverse(!curCourse.revFile && !!settings.reverse !== !!curCourse.flip);
course.setStations(curCourse.flip); // 測点は順走のスタートが 0
delete settings.sect; // v0.47 までの区間選択（v0.48 で削除）
const runLabel = () => (curCourse.one ? '' : (curCourse.dirs || ['順走', '逆走'])[settings.reverse ? 1 : 0]);
course.lowDetail = TOUCH; // 木を減らす
course.anisotropy = renderer.capabilities.getMaxAnisotropy();
course.buildMeshes(scene);
$('credit').textContent = (courseData.attribution || '') + '。コースと地名は架空の名前です';

const sky = new Sky(scene, renderer);
if (TOUCH) sky.sun.shadow.mapSize.set(1024, 1024);
// 天気・開始時刻・霧は走るたびに抽選（yas 2026-12-24、world/climate.js）。路面の滑りやすさと気温は、いつも晴れと同じ
if (!settings.v53) { settings.weather = 'auto'; settings.v53 = true; } delete settings.timeSpeed;
if (!settings.v93) { for (const k of ['time', 'timeMode', 'flow']) delete settings[k]; settings.v93 = true; } // 時刻と時間の流れは選べなくした（yas 2026-12-26）。timeMode: 'fixed' は試験とレクチャーだけが使う
if (settings.timeMode !== 'fixed') settings.weather = 'auto'; // 天気を自分で選ぶ設定は v0.148 で削除（yas 2026-12-29）。開始画面の「空模様」を押すと抽選し直す
const roadwork = LESSON ? null : new Roadwork(course, scene); // 路肩の工事現場・除雪車（見た目だけ）
let skySt = null; // この回の空
const AMBIENT = 22; // AI の走りと同じ気温
function newSky(st) { skySt = st || rollSky(sky, course, settings); if (!st) skySt.flora = { seed: 1 + Math.floor(Math.random() * 1e6), miss: PLANTS.filter((p) => !zukan.d.seen[p.id]).map((p) => p.id) }; applySky(sky, skySt); sound.amb?.change(); roadwork?.set(skySt.show?.work); sights?.set(skySt.show?.sights); if (window.__game && !started) syncTitle(); }
course.setWeather('clear'); course.rough = 1; delete settings.rough;

// 公開版から外した車を選んでいた時は、初めの車に戻す（デベロッパーモードの間は乗れる、v0.129）
if (HIDDEN.includes(settings.car) && localStorage.getItem('touge.dev') !== '1') settings.car = FREE.car;
const spec = carById(settings.car);
const car = new Vehicle(spec, course);
const driveOf = () => (settings.drive === 'auto' || !LAYOUTS[settings.drive] ? spec.drive : settings.drive);
spec.stockTireWidth = spec.tireWidth; // 純正の幅（setTire が tireWidth を書き換えるので取っておく）
// チケットと開放、車ごとに付けているパーツ（game/garage.js）
const garage = new Garage({ car: spec.id, course: curCourse.id }, LESSON ? { getItem: (k) => localStorage.getItem(k), setItem() {}, removeItem() {} } : undefined);
if (['down', 'up'].includes(settings.tireWidth)) { garage.keepWidth(spec.id, settings.tireWidth); garage.setFit(spec.id, 'width', settings.tireWidth); } // v0.39 の幅の設定を引き継ぐ
for (const k of ['tireType', 'tireWidth', 'susp', 'muffler', 'camberF', 'camberR', 'muffle', 'exPitch']) delete settings[k];
saveSettings();
let fit = lessonRep ? { ...lessonRep.fit } : garage.fit(spec.id);
const widthOf = () => widthFor(spec, fit.width);
car.autoShift = settings.autoShift || !!spec.automatic || TOUCH; car.autoClutch = settings.autoClutch; spec.abs = settings.abs; car.tcsOn = settings.tcs !== false; car.sMode = !!settings.sMode;
if (spec.automatic) settings.hShifter = false;
car.setLayout(driveOf()); car.setTune(fit.tune); car.setParts(fit);
car.setTire(fit.tire, widthOf());
const liftNow = () => { const k = dressNow(spec, fit).lift; spec.liftH = LESSON ? 0 : liftOf(k); spec.liftK = dressOf('lift', k)?.k; }; liftNow(); // リフトアップ（v0.186）
car.setWeight(fit.weight); car.setSuspension(fit.susp);
applyEngineParts(spec, fit);
const ffb = new FFB();
const model = buildCarModel(spec, LESSON ? AIS.crx.color : paintHex(spec, fit.paint), TOUCH);
scene.add(model.root); const kitNow = () => ({ wide: fit.wide, ...(LESSON ? {} : dressNow(spec, fit)) }), neon = new Neon(scene, spec), showKit = () => { const k = kitNow(); model.setKit(k); neon.set(k.neon); }; showKit();
const wheelsNow = () => ({ shape: shapeById(fit.shape)?.rim ?? null, rim: rimById(fit.rim)?.hex ?? null, side: sideById(fit.side) ?? null, mud: fit.tire === 'mud', width: spec.tireWidth, inch: spec.inchUp || 0, rimw: spec.rimJ || 0 }), showWheels = () => { if (!LESSON) model.setWheels(wheelsNow()); }; showWheels(); // ホイールの色とタイヤの見た目（v0.185）
for (const w of model.wheels) scene.add(w.steerG);
for (const w of model.wheelSet) scene.add(w);
// 前照灯（左右2灯の照らし方は world/headbeam.js、位置と色は car/lights.js）
const lampK = LAMPS[lampKind(spec.id)], lampColor = kelvin(lampK.k);
const headL = new THREE.SpotLight(lampColor, 0, 0, 1);
model.root.add(headL, headL.target);
const flares = new Flares(model.root), lit = { on: 0, hi: 0, stop: 0, pop: 0 };
// 灯の点き具合を決めて、照らす強さ・レンズ・光の玉に反映する。roofed = トンネルなど
function updateLights(dt, roofed) {
  const near = (k, v, rate) => (lit[k] += (v - lit[k]) * Math.min(1, dt * rate));
  const want = sky.sunElev < 4 || (sky.weather !== 'clear' && sky.weather !== 'cloudy') || sky.mist || roofed;
  const day = roofed ? 0 : Math.max(0, Math.min(1, sky.sunElev / 8)); // 昼の雨や霧では弱く見える
  const pop = model.lamp.pop; if (pop) { near('pop', want ? 1 : 0, 5); pop.visible = lit.pop > 0.03;
    pop.position.y = (lit.pop - 1) * 0.17; }
  near('on', want && (!pop || lit.pop > 0.8) ? 1 : 0, 12);
  // 走行用（ハイビーム）：対向車がいないので、暗い郊外の道を走る間は自動で切り替わる。街・練習場・雨・雪・霧・トンネルではすれ違い用
  const dark = sky.darkness > 0.25 && !roofed && !sky.mist && (sky.weather === 'clear' || sky.weather === 'cloudy') && !course.data.town && !course.data.pads;
  near('hi', dark && car.speed > (lit.hi > 0.5 ? 6 : 9) ? 1 : 0, 6);
  near('stop', car.input.brake > 0.02 ? 1 : 0, 30);
  if (lit.on < 0.005) lit.on = 0; if (lit.stop < 0.01) lit.stop = 0;
  const F = model.lamp.front, R = model.lamp.rear, B = BEAM.beamP.value, night = 1 - 0.8 * day;
  headL.position.set(0, F[1], F[2]); headL.target.position.set(0, F[1], F[2] - 10);
  headL.intensity = HEAD_POWER * lampK.power * lit.on * night;
  B.x = F[0]; B.y = lampK.sharp; B.z = lit.hi; B.w = R[2] - F[2];
  const back = Math.max(lit.on * 0.16, lit.stop) * night * 5; Object.assign(BEAM.beamR.value, { x: back, y: back * 0.03, z: back * 0.02 });
  lightMats(Object.values(model.lampM), lit.on, lit.stop, day);
  // 白線・反射板が返す光
  const w = retroV.set(0, F[1], F[2]).applyQuaternion(car.quat).add(car.pos), I = headL.intensity * 0.055, set = (u, v) => { u.value.x = v.x; u.value.y = v.y; u.value.z = v.z; };
  set(RETRO.retroP, w); RETRO.retroP.value.w = 1 - 0.93 * sky.darkness;
  set(RETRO.retroF, retroV.set(0, 0, -1).applyQuaternion(car.quat)); set(RETRO.retroU, retroV.set(0, 1, 0).applyQuaternion(car.quat));
  set(RETRO.retroC, { x: lampColor.r * I, y: lampColor.g * I, z: lampColor.b * I });
}
const retroV = new THREE.Vector3(), HEAD_POWER = 60; // 照らす強さ [推]

// ゴースト：自分のベスト（今の車・うすい水色）と、AI の車（rival.js の AIS）。使う方だけ作る
const ghosts = {};
function ghostOf(who) { // who = AIS の名前、null = 自分のベスト
  const ai = who && AIS[who], k = who || 'best'; if (ghosts[k]) return ghosts[k];
  const sp = ai ? carById(ai.car) : spec, m = buildCarModel(sp, ai ? ai.color : 0x9fd0ff, TOUCH && 'ghost'), a = sp.wheelbase * (1 - sp.frontWeight), G = { spec: sp, model: m, root: m.root, wheels: m.wheels, mats: new Set() };
  if (!ai) { const k = dressNow(spec, fit); m.setKit({ wide: fit.wide, ...Object.fromEntries(Object.keys(AERO).map((q) => [q, k[q]])) }); }
  m.wheels.forEach((w, i) => { w.steerG.position.set((i % 2 ? 1 : -1) * (i < 2 ? sp.trackF : sp.trackR) / 2, 0, i < 2 ? -a : sp.wheelbase - a); m.root.add(w.steerG); });
  for (const w of m.wheelSet) m.root.add(w);
  const style = () => { m.root.traverse((o) => { if (o.material && !o.material.userData.ghost) { o.material = o.material.clone(); o.material.userData.ghost = true; o.material.transparent = true; o.material.depthWrite = !!ai; G.mats.add(o.material); } if (!ai) o.castShadow = false; }); G.fade(G.op); };
  G.op = 0.35; G.fade = (v) => { G.op = v; for (const q of G.mats) q.opacity = v; };
  style(); m.glbReady.then(style); m.root.visible = false; scene.add(m.root);
  return (ghosts[k] = G);
}

const input = new Input();
if (TOUCH && settings.touchVer !== 2) { settings.touchSteer = 'swipe'; settings.touchVer = 2; saveSettings(); } // v0.15.2 で初期を「なぞる」に
const touch = TOUCH ? new TouchControls(settings.touchSteer || 'swipe') : null;
if (touch) { input.touch = touch; touch.tiltFlip = !!settings.tiltFlip; touch.show(false); document.body.classList.add('touchmode'); }
input.steerK = spec.maxSteer / spec.stockDrive.maxSteer; // 切れ角アップを付けた倍率（速い時の切れ角を純正と同じに保つ）
const sound = new Sound(TOUCH); sound.course = course;
// 音が消えて自動で作り直した時の控え（設定「音」のいちばん下に出す。無ければ何も出さない）
const soundNote = () => { let q = null; try { q = JSON.parse(localStorage.getItem('touge.sndfix')); } catch { /* 無し */ } $('mSndFix').textContent = q ? `音が止まったため、自動で戻しました（${q.when}・${q.why}・${q.id}・v${q.v}）` : ''; };
sound.onFault = (f) => { localStorage.setItem('touge.sndfix', JSON.stringify({ ...f, v: VERSION, when: new Date().toLocaleString('ja-JP') })); soundNote(); };
// ベスト記録とゴーストは駆動方式ごとに分ける（FF は元の記録をそのまま使う）
const taKey = () => spec.id + (driveOf() === spec.drive ? '' : '-' + driveOf());
// ゴースト：settings.rival = best 自分のベスト／last 直前／off 無し（v0.47 までは settings.ghost のあり・なし）
if (!settings.rival) settings.rival = settings.ghost === false ? 'off' : 'best';
delete settings.ghost;
if (settings.rival === 'off' && !LESSON) settings.rival = 'best'; // 「なし」は v0.148 で無くした（AI・直前・ベストの3つ、yas 2026-12-29）
const lastGhost = {}; // 直前の走りのゴースト（車と駆動方式ごと。リプレイの「直前」の記録から作る）
const aiData = {}, aiRec = (laps) => (cryOn() ? paceOf(aiRecord(aiData.crx, laps), LEVELS[settings.cry.lv].k) : settings.rival === 'last' ? lastGhost[taKey()] || null : null); // 読み込んだ記録（AIS の名前ごと）と、いま挑戦している記録
const newTA = () => { const t = new TimeAttack(course, taKey()); t.rival = aiRec(t.laps); attachGhost(t); return t; };
let ta = newTA();
const roadHint = {}; let brakeHot = false;
const cones = course.pads || course.town || course.hwy?.guide || course.spurs ? new Cones(course, scene) : null, drift = course.pads ? new DriftMeter() : null;
const hwyNight = new NightLights(course, scene, renderer.getPixelRatio()); // 高速道路と町の夜の明かり
const highSnow = new HighSnow(course, scene); // 乗鞍の残雪と、春の雪の壁
const steam = new Steam(course, scene, renderer.getPixelRatio()); // 殺生河原の噴気
const moments = LESSON ? null : new Moments(course, scene, renderer.getPixelRatio()); // 花火・ホタル・流れ星
const sights = LESSON ? null : new Sights(course, scene, renderer.getPixelRatio()); // 虹・熱気球・桜吹雪など（v0.120）
const wildSky = () => ({ season: skySt?.season, calm: sky.weather === 'clear' || sky.weather === 'cloudy', rain: sky.weather === 'rain' });
const zukan = new Zukan(); let zukanT = 0; // 生きもの図鑑の記録
const rareFx = new RareFx(scene, document.getElementById('rareFx')); // 星3以上に出会った時の光
const wild = LESSON ? null : new Wildlife(course, scene); // 動物（見た目だけ。車の動きは変えない）
const flora = LESSON ? null : new Flora(course, scene, wild); // 季節の花と植物（見た目だけ）
const showGuide = () => { if (course.guide) course.guide.visible = settings.guide !== false; };
showGuide();
const autoRet = new AutoReturn(course);

// 群サイ（サーキット扱いのコース）は、タイヤを温めてから走り出したことにして 50℃ で始める（yas 2026-12-22）
if (course.circuit) { car.startTemp = 50; car.resetTireTemps(); }

let repSec = null; // 前の走りのリプレイの後に結果を出している間の、空の時計（秒）
let metF = 0; // 今どこまで走ったか（0〜1）。出会った場所の記録に使う
const runMet = new Map(); // この走行で出会った生きもの id → [回数, 初めてか, 初めに出会った所の割合]（v0.109、結果画面に出す）
const metNow = { id: null, list: [], paint: (cv, id) => { const S = zukanById[id]; cv.height = 208; cv.width = S.scene ? 347 : 208; paint(cv, S, true, skySt?.season === 'winter', 'rgba(176,182,179,.62)'); } }; // 中央の円に出す、いちばん新しい出会いと、種類ごとのめずらしさ
let started = false, paused = false;
// 車を置く場所。CR-Y に挑戦する時の開始画面だけは、待っている CR-Y が大きく見えるよう線の約14m 手前に寄せ、スタートを押すと元の場所から走る
const startAt = () => { const a = course.spawnIdx, b = course.lineStart; return !started && cryOn() ? b + Math.sign(a - b) * Math.min(7, Math.abs(a - b)) : a; };
const putCar = () => { const i = startAt(); car.place(course.px[i], course.pz[i], course.runYawAt(i)); roadHint._ri = i; autoRet.reset(i); settle(); };
function settle() { car.input.brake = 1; for (let k = 0; k < 400; k++) car.step(1 / PHYS_HZ); car.input.brake = 0; }
function placeAtStart() {
  runMet.clear(); metNow.id = null; metNow.list.length = 0; rareFx.hide(); metF = 0; repSec = null;
  document.getElementById('result').classList.remove('open');
  const i = startAt();
  car.place(course.px[i], course.pz[i], course.runYawAt(i));
  ta.reset(); if (rv() === 'last') ta.rival = aiRec(ta.laps); cones?.reset(); drift?.reset(); wild?.reset(); flora?.reset();
  roadHint._ri = i;
  autoRet.reset(i);
  newSky(); if (TOUCH) calmShadows(scene); // 影の材質の取り合いをなくす（world/bundle.js）
}
function placeOnRoad() {
  const r = course.nearestRoad(car.pos.x, car.pos.z, roadHint, car.pos.y);
  const i = !r ? course.lineStart : course.reverse ? Math.min(course.n - 3, r.i + 4) : Math.max(2, r.i - 3);
  const keepTime = ta.state === 'running';
  car.place(course.px[i], course.pz[i], course.runYawAt(i), keepTime);
  if (!keepTime) { ta.reset(); cones?.reset(); drift?.reset(); }
  roadHint._ri = i; autoRet.reset(i);
}
// 大きく外れた時の自動復帰。最後に道にいた所の少し手前へ戻す（計測は止めない）
function autoReturn(idx) {
  const i = Math.max(2, Math.min(course.n - 3, idx + (course.reverse ? 4 : -3)));
  car.place(course.px[i], course.pz[i], course.runYawAt(i), true);
  if (Math.abs(car.pos.y - course.py[i]) > 2) car.pos.y = course.py[i] + spec.cgHeight + 0.01; // 道が上下に重なる所
  roadHint._ri = i; autoRet.reset(i); chaseInit = false;
  if (ta.state !== 'finished') ta.say('コースに戻しました', 2);
}
placeAtStart();
// 開始画面で車が地面に立って見えるように、少しだけ物理を進めておく
settle();

// ---------- 視点 ----------
const VIEWS = ['bonnet', 'chase'];
if (!VIEWS.includes(settings.view)) settings.view = 'bonnet'; // 運転席の視点は v0.73 で廃止（yas 2026-12-25）
let view = settings.view;
const chaseDir = new THREE.Vector3(), chaseF = new THREE.Vector3(), chaseLook = new THREE.Vector3();
let chaseInit = false, chaseY = 0;
// 速いほど視野を少し広げる（200km/h で +7°）。景色が外へ流れて速さを感じやすくなる
let fovAdd = 0;
const speedFov = () => (fovAdd += (Math.min(1, car.speed / 55) * 7 - fovAdd) * 0.05);
function updateCamera(dt) {
  const q = car.quat;
  for (const l of model.lamps) l.visible = view !== 'bonnet';
  if (view === 'chase') {
    camera.fov = 62 + speedFov();
    // 車の後ろの端から約 2.8m、背の高い車は全体が入るようにもう少し後ろ（v0.73 で近くした。前は車の中心から 5.6m で、速いほどさらに離れていた）。速い時だけ少し離れる [推]
    const fwd = chaseF.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const back = spec.length - spec.frontOverhang - spec.wheelbase / 2 + 2.8 + Math.max(0, spec.height - 1.45) * 1.4 + Math.min(0.5, car.speed * 0.012), ground = car.pos.y - spec.cgHeight;
    if (Math.abs(ground - chaseY) > 3) chaseInit = false;
    if (!chaseInit) { chaseDir.copy(fwd); chaseY = ground; chaseInit = true; }
    // 遅れて付いてくるのは向きと上下だけ。距離は遅れない
    chaseDir.lerp(fwd, 1 - Math.exp(-dt * 7)).normalize(); chaseY += (ground - chaseY) * (1 - Math.exp(-dt * 12));
    const p = camera.position.copy(car.pos).addScaledVector(chaseDir, -back); p.y = chaseY + spec.height + 0.55;
    p.y = Math.max(p.y, course.heightAt(p.x, p.z, null, car.pos.y).h + 0.6); // 地面にもぐらない
    camera.up.set(0, 1, 0);
    camera.lookAt(chaseLook.copy(car.pos).addScaledVector(fwd, 3).setY(chaseY + spec.height * 0.6));
  } else {
    chaseInit = false;
    camera.fov = 62 + speedFov();
    camera.position.copy(model.eyeBonnet).applyQuaternion(q).add(car.pos);
    camera.quaternion.copy(q);
    camera.rotateX(-0.03); // 少し下向き
  }
  camera.updateProjectionMatrix();
}

// ---------- 画面表示 ----------
// ギアが入らなかった時の案内（進めない理由なので、ほかの知らせより優先）
const CLUTCH_MSG = 'クラッチをしっかり踏むとギアが入ります'; let lastLever;
function needClutch() { ta.message = CLUTCH_MSG; ta.messageT = 1.5; }
const hud = { msg: $('msg') };
const lens = new LensHud($('lens'), $('lensT'), spec, course, TOUCH), pace = new PaceHud($('pace'), course, TOUCH);
// 中央の案内（settings.lensGuide）：map = 車の周りマップ、pace = ペースノート、both = 両方（v0.154 から標準）。pace の時、中央の円は出会った生きもの。エムウェーブはカーブの続く道ではなく、レクチャーは生きものが出ないので、いつもマップ
function showStations() { const g = course.pads || LESSON ? 'map' : settings.lensGuide; if (course.stationSigns) course.stationSigns.visible = settings.stations; lens.stations = settings.mapStations; lens.setGuide(g === 'pace' ? 'met' : 'map'); pace.show(g !== 'map'); }
lens.met = metNow; showStations();
let meterT = performance.now();
// 字は、変わった時だけ書きかえる（同じ字でも、書くと画面の作り直しが起きる）
const put = (e, t) => { if (e.shown !== t) { e.shown = t; e.textContent = t; } };
function hudMsg() {
  if (started && (document.hidden || !document.hasFocus())) { put(hud.msg, '操作が画面から外れています。ゲーム画面をクリックすると戻ります'); hud.msg.style.opacity = 1; } else { put(hud.msg, ta.messageT > 0 ? ta.message : ''); hud.msg.style.opacity = ta.messageT > 0 && !resultOpen() && !player ? Math.min(1, ta.messageT) : 0; }
}
function progOf(roadInfo) { const s = (player ? null : ta.curS) ?? (roadInfo ? course.runS(roadInfo.s) : null); return s !== null ? Math.max(0, Math.min(1, (s - ta.sStart) / (ta.sFinish - ta.sStart))) : 0; }
function updateHud(roadInfo) { // 走行画面。iPhone は1秒に約30回
  const t = performance.now(), dt = (t - meterT) / 1000; if (TOUCH && dt < 0.03) return; meterT = t; hudMsg();
  if (resultOpen() && !player || !started && !layout?.editing) return;
  const df = player ? null : ta.liveDiff(), prog = progOf(roadInfo), ready = ta.state === 'ready';
  lens.draw(car, Math.min(0.1, dt), car.input, roadInfo ? roadInfo.i : null, ghostSeen ? ghostPos : null, df); if (!player) pace.draw(car.speed, roadInfo ? roadInfo.i : null);
  const note = player ? '' : ta.loop ? `${ready ? 1 : Math.min(ta.laps, Math.floor(prog * ta.laps) + 1)}/${ta.laps}` : drift && Math.abs(drift.now) >= 5 ? `${Math.round(Math.abs(drift.now))}°` : '';
  lens.time(player ? fmt(player.t) : ready ? '-:--.--' : fmt(ta.total), player ? '' : df !== null ? sign(df) : ready && ta.ref ? fmt(ta.ref.time) : '', df === null ? '' : df <= 0 ? 'fast' : 'slow', note, prog);
}

// ---------- メニュー ----------
const menu = $('menu');
function openMenu(open, tab) { menu.classList.toggle('open', open); paused = open; if (open) { syncMenu(); saveMsg = backMsg; backMsg = ''; fileData = null; snapSure = false; syncSave(); $('mClose').setAttribute('aria-label', started ? '走行に戻る' : 'もどる'); showTab(tab || tabNow); setView.start(); } else if (!started) syncTitle(); }
const tabBtns = [...menu.querySelectorAll('[data-tab]')];
let tabNow = 'car'; function showTab(k) { tabNow = k; for (const b of tabBtns) b.classList.toggle('on', b.dataset.tab === k); for (const s of menu.querySelectorAll('[data-sec]')) s.classList.toggle('on', s.dataset.sec === k); menu.querySelector('.mnR').scrollTop = 0; setView.tab(k); }
for (const b of tabBtns) b.onclick = () => showTab(b.dataset.tab);
for (const [id, k] of [['mClose', 'back'], ['mRestart', 'again'], ['mReplayNow', 'back10'], ['mReplayLast', 'replay'], ['mReplayBest', 'replay'], ['mTitle', 'home']]) $(id).insertAdjacentHTML('afterbegin', pic(k));
function syncMenu() {
  $('mView').value = view; syncS();
  $('mShift').value = car.autoShift ? 'at' : settings.hShifter ? 'h' : 'mt';
  syncParts();
  $('mFfbStr').value = ffb.strength; $('mFfbRoad').value = ffb.road; $('mFfbSlip').value = ffb.slip; $('mFfbInv').value = ffb.invert ? 'on' : 'off'; $('mFfbOn').value = ffb.enabled ? 'on' : 'off';
  $('mFfbStatus').textContent = ffb.describe();
  $('mClutch').value = settings.autoClutch ? 'auto' : 'pedal';
  // トラクションコントロールは、実車に付いている車だけ切り替えられる
  $('mTcs').value = !spec.tcs ? 'none' : settings.tcs !== false ? 'on' : 'off'; $('mTcs').disabled = !spec.tcs;
  $('mAbs').value = spec.abs ? 'on' : 'off';
  $('mEcho').value = settings.echo === false ? 'off' : 'on'; $('mBubble').value = settings.bubble === false ? 'off' : 'on';
  $('mVol').value = sound.volume; $('mAmb').value = settings.ambVol ?? 1; $('mEngVol').value = settings.engVol || 1; $('mSqueal').value = settings.squeal || 1; $('mGrip').value = settings.gripCue === false ? 'off' : 'on';
  $('mStations').value = settings.stations ? 'on' : 'off'; $('mMapStations').value = settings.mapStations ? 'on' : 'off'; $('mLensGuide').value = settings.lensGuide;
  $('mRange').value = String(input.wheelRange);
  $('mReplayNow').style.display = started && ta.state === 'running' && recorder.on && recorder.n > 45 ? '' : 'none'; // 走っている途中で止めた時だけ
  soundNote(); $('mVersion').textContent = 'v' + VERSION;
}
// 天気の設定を変えたら、その場で反映する
$('mLensGuide').onchange = (e) => { settings.lensGuide = e.target.value; showStations(); layout.apply(); saveSettings(); };
$('mMapStations').onchange = (e) => { settings.mapStations = e.target.value === 'on'; showStations(); saveSettings(); };
$('mStations').onchange = (e) => { settings.stations = e.target.value === 'on'; showStations(); saveSettings(); };
$('mView').onchange = (e) => { view = e.target.value; settings.view = view; saveSettings(); };
$('mShift').onchange = (e) => {
  if (spec.automatic && e.target.value === 'h' || (spec.cvt || spec.hybrid) && e.target.value !== 'at') { e.target.value = 'at'; return; } // CVT・ハイブリッドは段が無い
  car.autoShift = e.target.value === 'at'; settings.autoShift = car.autoShift;
  settings.hShifter = e.target.value === 'h'; saveSettings(); syncS();
  if (settings.hShifter && !input.wheelMap?.shifter) alert('シフターの位置がまだ覚えられていません。「ハンコンの割り当て」をやり直して、シフターの段で各ギアに入れてください。');
};
$('mFfbTest').onclick = async () => { const lines = []; await ffb.test((t) => { lines.push(t); $('mFfbStatus').textContent = lines.join('\n'); }); };
// パーツを付け替える
const FIT = {
  tire: () => { car.setTire(fit.tire, widthOf()); car.resetTireTemps(); showWheels(); },
  susp: () => { liftNow(); const h = spec.cgHeight; car.setSuspension(fit.susp); car.pos.y += spec.cgHeight - h; },
  weight: () => car.setWeight(fit.weight), boost: () => { applyEngineParts(spec, fit); applyEngineSound(); },
  muffler: () => { applyEngineParts(spec, fit); applyEngineSound(); }, ecu: () => { applyEngineParts(spec, fit); applyEngineSound(); }, intake: () => { applyEngineParts(spec, fit); applyEngineSound(); },
};
FIT.charger = FIT.disp = FIT.rev = FIT.boost;
FIT.width = FIT.inch = FIT.rimw = () => { const h = spec.cgHeight; car.setParts(fit); car.setTire(fit.tire, widthOf()); car.setWeight(fit.weight); car.pos.y += spec.cgHeight - h; car.resetTireTemps(); showWheels(); syncPaint(); }; // タイヤとリムの大きさ（car/wheelsize.js）。リムの幅は、タイヤの幅に付いて変わる
for (const k of ['lsd', 'gear', 'flywheel', 'brake', 'steer']) FIT[k] = () => { car.setParts(fit); input.steerK = spec.maxSteer / spec.stockDrive.maxSteer; };
FIT.shift = () => car.setParts(fit);
FIT.paint = () => { if (!LESSON) model.setColor(paintHex(spec, fit.paint)); }; // 色だけ。走りは変わらない
FIT.shape = FIT.rim = FIT.side = showWheels;
for (const k of DRESS_KINDS) FIT[k] ||= showKit; FIT.lift = () => FIT.susp(); for (const k of Object.keys(AERO)) FIT[k] = () => { car.setParts(fit); showKit(); }; FIT.camber = FIT.spacer = () => FIT.tune(); // ドレスアップ（car/dressparts.js）。走りに効くのは、足元とエアロ
FIT.body = FIT.wheel = () => { car.setParts(fit); car.setTire(fit.tire, widthOf()); car.setWeight(fit.weight); };
FIT.wide = () => { car.setParts(fit); showKit(); };
// 細かい調整（car/tuning.js）：つまみを動かすたびに、パーツ → タイヤ → 足回りの順に入れ直す
FIT.tune = () => { car.setTune(fit.tune); car.setParts(fit); car.setTire(fit.tire, widthOf()); FIT.susp(); };
const setPart = (k, v) => { garage.setFit(spec.id, k, v); fit = garage.fit(spec.id); FIT[k](); if (k === 'susp') FIT.tune(); }; // 調整は、純正の足では効かない（garage.fit）
// 開放が要るパーツ：選ぶと右に「チケット1枚で開放」のボタンが出て、押すまでは付かない
const deg = (r) => Math.round(r * 180 / Math.PI);
const PART_UI = {
  width: ['mWidth', Object.entries(WIDTHS).filter(([k]) => widthFits(spec, k)).map(([k, d]) => { const w = widthFor(spec, k); return [k, `${spec.tireStagger ? `前${w}・後${w + spec.tireStagger}` : w}mm（${d ? `純正より${Math.abs(d)}mm${d > 0 ? '太い' : '細い'}` : '純正の幅'}）`]; })],
  tire: ['mTire', Object.entries(TIRE_TYPES).map(([k, t]) => [k, k === stockTire(spec.id) ? t.label.replace('）', '・この車の標準）') : t.label])], susp: ['mSusp', Object.entries(SUSPENSIONS).map(([k, t]) => [k, t.label])],
  muffler: ['mMuffler', [['stock', '純正'], ['sport', 'スポーツ（低めの音・高回転が少し伸びる）'], ['straight', '直管（大きい音・高回転が伸び、低回転は細い）']]],
  ecu: ['mEcu', [['stock', '純正'], ['sport', spec.stockEngine.turbo ? 'スポーツ（過給アップ）' : 'スポーツ（全体に少しアップ）']]], intake: ['mIntake', [['stock', '純正'], ['sport', 'スポーツ（高回転と反応・吸気音）']]],
  boost: ['mBoost', [['stock', '純正'], ['up', `ブーストアップ（力が大きく増える${spec.turbo?.sc ? '' : '、立ち上がりは少し遅い'}）`]]],
  charger: ['mCharger', [['stock', spec.stockEngine.turbo ? '純正' : '純正（なし）'], ['big', '大きいタービン（高回転の力が大きく増える、立ち上がりは遅い）'], ['turbo', 'ターボを後付け（力が大きく増える、少し遅れて効く）'], ['sc', 'スーパーチャージャーを後付け（低い回転からすぐ効く）']]],
  disp: ['mDisp', [['stock', '純正'], ['up', '排気量アップ（どの回転でも太くなる）']]],
  rev: ['mRev', [['stock', `純正（レブリミット ${spec.stockEngine.limiter.toLocaleString()}回転）`], ...['mid', 'high'].map((v) => [v, `${{ mid: 'ハイカム', high: 'ハイカム＋軽量ピストン' }[v]}（レブリミット ${(spec.stockEngine.limiter + KIT.rev[v].rev).toLocaleString()}回転・低回転は${v === 'mid' ? '少し' : ''}細い）`])]],
  body: ['mBody', [['stock', '純正'], ['bar', `補強バー（反応が少し速い・+${BODY.bar.kg}kg）`], ['full', `全体を補強（反応が速く、傾いてもタイヤが付く・+${BODY.full.kg}kg）`]]],
  wheel: ['mWheel', [['stock', '純正'], ['light', '軽量ホイール（足がよく動き、加減速が軽い）']]],
  shift: ['mQuick', [['stock', '純正'], ['quick', 'クイックシフト（変速の時間が約3割短い）']]],
  gear: ['mGear', [['stock', '純正'], ['final', 'ファイナルギア（加速寄り・最高速は下がる）'], ['cross', 'クロスミッション（段の間を詰める＋ファイナル）']]],
  lsd: ['mLsd', [['stock', { open: '純正（なし）', helical: '純正（ヘリカル）', torsen: '純正（トルセン）', viscous: '純正（ビスカス）', mechanical: '純正（機械式）' }[spec.stockDrive.lsd?.type] || '純正'], ['sport', '強化LSD（カーブの出口で片輪の空転を抑える）']]],
  flywheel: ['mFly', [['stock', '純正'], ['light', '軽量（回転の上がり下がりが速い）']]],
  brake: ['mBrake', [['stock', '純正'], ['sport', '強化（効きが強く、長い下りでも熱で弱りにくい）'], ['big', '大径（効きがさらに強く、熱にとても強い）']]],
  steer: ['mSteer', [['stock', `純正 ${deg(spec.stockDrive.maxSteer)}°`], ['wide', `切れ角アップ ${deg(Math.min(Math.max(spec.stockDrive.maxSteer, 0.9), spec.stockDrive.maxSteer * 1.3))}°（小回り・横滑りの立て直し）`]]],
  wide: ['mWide', [['stock', '純正'], ['wide', `オーバーフェンダー（フェンダーが太く張り出す）`]]],
  weight: ['mWeight', [['stock', `純正 ${spec.stockMass.toLocaleString()}kg`], ['light', `軽量化 ${(spec.stockMass - weightCut(spec.stockMass)).toLocaleString()}kg（-${weightCut(spec.stockMass)}kg）`], ['max', `徹底した軽量化 ${(spec.stockMass - weightCut(spec.stockMass, 'max')).toLocaleString()}kg（-${weightCut(spec.stockMass, 'max')}kg）`]]],
};
// この車に付けられない物は、選択肢か行ごと消す（ターボの無い車のブーストアップ、AT のクロスミッションなど）
for (const [k, e] of Object.entries(PART_UI)) { e[1] = e[1].filter(([v]) => partFits(spec, k, v)); if (e[1].length < 2) $(e[0]).closest('.row').style.display = 'none'; }
function syncPart(k) {
  const el = $(PART_UI[k][0]), v = el.value, buy = el.parentNode.querySelector('.buy'), own = garage.hasPart(spec.id, k, v);
  buyButton(buy, own);
}
function buyButton(buy, own) {
  buy.style.display = own ? 'none' : ''; buy.disabled = garage.tickets < 1;
  buy.textContent = garage.tickets < 1 ? `チケット不足（あと ${garage.nextKm.toFixed(1)}km）` : '1枚で開放';
}
function syncParts() {
  { const a = [spec.liftH && '車高', spec.camX && 'タイヤの傾き'].filter(Boolean); NOTE.mSusp = a.length ? `${a.join('と')}は、今は「外見」で付けた物で決まっています。ここで変わるのは、ばねなどの硬さです。` : ''; }
  syncTune();
  for (const [k, [id, list]] of Object.entries(PART_UI)) { $(id).innerHTML = list.map(([v, t]) => `<option value="${v}">${t}${garage.hasPart(spec.id, k, v) ? '' : ' ※りんごチケット1枚'}</option>`).join(''); $(id).value = fit[k]; syncPart(k); }
  const p = enginePower(spec), q = spec.info; $('mPower').textContent = `${p.ps}PS / ${p.nm}Nm` + (p.ps !== q.ps || p.nm !== q.nm ? `（純正 ${q.ps}PS / ${q.nm}Nm）` : '');
  $('mTicket').innerHTML = $('tTicket').innerHTML = `${icon('apple')}<span>${garage.dev ? '∞' : garage.tickets}</span>`;
}
for (const [k, [id]] of Object.entries(PART_UI)) {
  $(id).onchange = (e) => { if (garage.hasPart(spec.id, k, e.target.value)) { setPart(k, e.target.value); syncParts(); } else syncPart(k); };
  $(id).parentNode.querySelector('.buy').onclick = () => { const v = $(id).value; if (garage.openPart(spec.id, k, v)) { setPart(k, v); syncParts(); } };
}
// 設定の「調整」：車ごとのつまみ。使えない物（LSDの無い車、羽を付けていない時など）は行を出さない
$('mTuneList').innerHTML = TUNE.map((t) => `${t.group ? `<h3 data-g="${t.g}">${t.group}<button class="buy"></button></h3>` : ''}<div class="row" data-t="${t.k}">${part(tuneOf(t.k)[0])}<label>${t.name}</label><button class="st" data-d="-1" tabindex="-1">${tuneOf(t.k)[2][0]}</button><input type="range" min="${t.min}" max="${t.max}" step="${t.step}" data-step="${t.step}" aria-label="${t.name}"><button class="st" data-d="1" tabindex="-1">${tuneOf(t.k)[2][1]}</button><output title="押すと標準に戻る"></output></div>`).join('');
const tuneRows = Object.fromEntries([...$('mTuneList').querySelectorAll('.row')].map((r) => [r.dataset.t, { row: r, inp: r.querySelector('input'), out: r.querySelector('output') }]));
const tuneBuy = [...$('mTuneList').querySelectorAll('h3')];
$('mKit').innerHTML = ROWS;
const setView = new SettingsView(menu, { kit: () => customs, ticket: () => [garage.tickets, garage.nextKm], fitted: (id) => fit[Object.keys(PART_UI).find((k) => PART_UI[k][0] === id)], onPick: (e) => nav.focus(e, false, false) }); // 目次・項目・選択肢の並び（ui/settings.js）
function syncTune() {
  const std = fit.susp === 'stock'; // 調整は、サスペンションが純正以外の時だけ使える（yas 2026-12-29）
  for (const h of tuneBuy) buyButton(h.querySelector('.buy'), std || h.dataset.g === 'ride' && !!tuneFixed(car, 'rideF') || garage.hasPart(spec.id, 'tune', h.dataset.g));
  { const d = downforceAt150(spec); $('mDown').textContent = `150km/h で ${Math.abs(d).toFixed(0)}kg ${d < 0 ? '浮き上がる' : '押しつける'}`; }
  let n = 0;
  for (const t of TUNE) { const { row, inp, out } = tuneRows[t.k], v = car.tune[t.k] || 0, fits = tuneFits(car, t.k), fix = !std && tuneFixed(car, t.k); row.style.display = fits ? '' : 'none'; if (fits && v && !fix) n++; const lock = std || !!fix || !garage.hasPart(spec.id, 'tune', t.g); inp.disabled = lock; for (const b of row.querySelectorAll('.st')) b.disabled = lock || v === (b.dataset.d < 0 ? t.min : t.max); row.classList.toggle('lock', lock); inp.value = v; out.textContent = fix ? '外見で固定' : tuneText(car, t.k); row.classList.toggle('hot', !!v && !fix); }
  let any = false; for (const e of [...$('mTuneList').children].reverse()) { if (e.tagName === 'H3') { e.style.display = any ? '' : 'none'; any = false; } else any ||= e.style.display !== 'none'; } // 中身の無い見出しは出さない
  $('mTuneN').textContent = std ? '純正のサスペンションでは使えません' : n ? `${n}か所を変更中` : 'すべて標準'; if (std !== tuneStd) tuneCur = null; tuneStd = std; tuneHelp(tuneCur); $('mTuneReset').disabled = !n; $('mTuneReset').style.display = std ? 'none' : ''; $('mTuneGo').style.display = std ? '' : 'none';
}
let tuneStd = null, tuneCur = null;
// 右の板：選んだつまみの絵・今の値・説明と、左右どちらへ動かすとどうなるか
const TUNE_STEPS = (o) => `<ol>${o.map((t) => `<li>${t}</li>`).join('')}</ol>`, GO = '<button class="opt open" data-go>サスペンションを選ぶ</button>';
function tuneHelp(t) {
  const el = $('mTuneNote'); let h;
  if (t !== tuneCur) el.parentNode.scrollTop = 0; tuneCur = t || null;
  if (!t) h = tuneStd ? `<h3>調整を使うには</h3><p>サスペンションを純正以外に替えると、車高やばねなどを細かく変えられます。</p>${GO}<p>前に決めた値は消えずに残っていて、足を替えるとまた効きます。</p>`
    : `<h3>調整のしかた</h3>${TUNE_STEPS(['まとまりごとに、りんごチケット1枚で開放します。', '両側のボタンか、つまみで少しずつ変えます。', '走ってみて、合わなければ標準に戻します。'])}<p>値は、この車だけに保存されます。</p>`;
  else {
    const A = tuneOf(t.k), fix = !tuneStd && tuneFixed(car, t.k), v = fix ? 0 : car.tune[t.k] || 0, own = garage.hasPart(spec.id, 'tune', t.g);
    h = `<h3>${part(A[0])}${t.name}</h3><p>${A[1]}</p><div class="eff${v < 0 ? ' on' : ''}"><b>← ${A[2][0]}</b>${t.lo}</div><div class="eff${v > 0 ? ' on' : ''}"><b>${A[2][1]} →</b>${t.hi}</div>`
      + (tuneStd ? GO : fix ? `<p class="std">今は「外見」の${DRESSUP[fix].title}「${dressOf(fix, fit[fix]).name}」で決まっているので、ここでは変わりません。</p><p>前に決めた値は残っていて、外すとまた効きます。</p>` : !own ? (garage.tickets < 1 ? `<p>りんごチケットが足りません。あと ${garage.nextKm.toFixed(1)}km 走ると1枚もらえます</p>` : `<button class="opt open" data-g="${t.g}">りんごチケット1枚で開放<small>「${TUNE_GROUPS[t.g]}」の項目が全部使えます</small></button>`) : v ? '<button class="opt" data-zero>標準に戻す</button>' : '<p class="std">今は標準です</p>');
  }
  if (el._h !== h) el.innerHTML = el._h = h;
}
const goSusp = () => { menu.querySelector('[data-tab=parts]').click(); const r = $('mSusp').closest('.row'); r.click(); r.scrollIntoView({ block: 'center' }); };
$('mTuneGo').onclick = goSusp;
$('mTuneNote').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if ('go' in b.dataset) goSusp(); else if (b.dataset.g) tuneBuy.find((h) => h.dataset.g === b.dataset.g).querySelector('.buy').click(); else if (tuneCur) setTune({ [tuneCur.k]: 0 }); };
const setTune = (d) => { const o = cleanTune({ ...garage.rawTune(spec.id), ...d }); garage.setFit(spec.id, 'tune', o); fit = garage.fit(spec.id); FIT.tune(); syncTune(); };
for (const t of TUNE) {
  const { inp, out } = tuneRows[t.k];
  for (const b of tuneRows[t.k].row.querySelectorAll('.st')) b.onclick = () => { tuneHelp(t); setTune({ [t.k]: (car.tune[t.k] || 0) + b.dataset.d * t.step }); };
  inp.oninput = () => { setTune({ [t.k]: Number(inp.value) }); tuneHelp(t); }; inp.onfocus = inp.onpointerdown = () => tuneHelp(t); out.onclick = () => { if (inp.disabled) return; setTune({ [t.k]: 0 }); tuneHelp(t); };
}
for (const h of tuneBuy) h.querySelector('.buy').onclick = () => { if (garage.openPart(spec.id, 'tune', h.dataset.g)) { fit = garage.fit(spec.id); FIT.tune(); syncParts(); } };
tuneHelp();
$('mTuneReset').onclick = () => { garage.setFit(spec.id, 'tune', {}); fit = garage.fit(spec.id); FIT.tune(); syncTune(); tuneHelp(); };
// デベロッパーモード（garage.js）。終わる時は、開放していない車・コースを使っていたら初めの物に戻す
const showDev = (msg = '') => { $('mDevPw').style.display = garage.dev ? 'none' : ''; $('mDevPw').value = ''; $('mDevBtn').textContent = garage.dev ? '終わる' : '入る'; $('mDevMsg').textContent = garage.dev ? '使用中' : msg; };
const devGo = async () => {
  if (garage.dev) {
    garage.setDev(false);
    if (!garage.has('cars', spec.id) || HIDDEN.includes(spec.id)) settings.car = FREE.car;
    if (!garage.has('courses', curCourse.id)) settings.course = FREE.course;
    saveSettings(); again(); return;
  }
  if (!await checkDevPassword($('mDevPw').value)) { showDev('パスワードが違います'); return; }
  garage.setDev(true); refit(); showDev();
};
$('mDevBtn').onclick = devGo;
$('mDevPw').onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') devGo(); }; // 打った数字がゲームの操作にならないように
showDev();
// セーブデータ（設定の「記録」、game/save.js）
const sum = (ls) => { const q = summary(ls); return `走行 ${q.km.toFixed(1)}km・車 ${q.cars}台・コース ${q.courses}・ベスト ${q.bests}件`; }, when = (t) => new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
let backMsg = savedBack ? `保存が消えていたため、控え（${when(savedBack)}）から自動で戻しました` : '', saveMsg = '', fileData = null, snaps = [], snapSure = false;
async function syncSave() {
  garage.save(); const safe = await keepSafe();
  $('mSafe').textContent = safe ? '有効（ブラウザが勝手に消しません）' : '未許可（下のファイル保存をお使いください）';
  const A = AutoFile; $('mAutoRow').style.display = A.ok ? '' : 'none'; $('mAuto').textContent = A.state === 'off' ? 'フォルダーを選ぶ' : A.state === 'on' ? 'やめる' : 'つなぎ直す';
  $('mAutoMsg').textContent = { off: '使っていません', on: `使用中${A.at ? `（${when(A.at)}）` : ''}`, ask: '許可が必要です', err: '保存できませんでした' }[A.state];
  $('mFileGo').style.display = fileData ? '' : 'none'; $('mFilePick').style.display = fileData ? 'none' : '';
  snaps = await snapList().catch(() => []); const n = $('mSnap').selectedIndex;
  $('mSnap').innerHTML = snaps.map((s, i) => `<option value="${i}">${when(s.at)}${s.undo ? '（戻す前）' : ''}　${sum(s.ls)}</option>`).join('') || '<option>まだありません</option>'; if (n > 0 && n < snaps.length) $('mSnap').selectedIndex = n;
  $('mSnapGo').disabled = !snaps.length; $('mSnapGo').textContent = snapSure ? 'もう一度押すと戻す' : 'この控えに戻す';
  $('mSaveMsg').textContent = saveMsg;
}
async function saveFile() {
  garage.save(); const text = await makeFile(), name = FILE.replace('.json', `_${new Date().toLocaleDateString('sv-SE')}.json`), f = new File([text], name, { type: 'application/json' });
  if (TOUCH && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); saveMsg = 'ファイルに保存しました'; return; } catch (e) { if (e.name === 'AbortError') { saveMsg = '保存をやめました'; return; } } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  saveMsg = 'ダウンロードのフォルダーに保存しました';
}
const doRestore = async (d) => { try { garage.save(); garage.frozen = zukan.frozen = true; await restore(d); again(); } catch (e) { console.warn(e); garage.frozen = zukan.frozen = false; saveMsg = '戻せませんでした。今のデータはそのままです'; syncSave(); } };
$('mFileSave').onclick = () => saveFile().catch((e) => { console.warn(e); saveMsg = '保存できませんでした'; }).then(syncSave);
$('mFilePick').onclick = () => $('mFile').click();
$('mFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; fileData = readFile(await f.text()); saveMsg = fileData ? `${when(fileData.at)} のデータ：${sum(fileData.ls)}。今のデータと入れ替わります` : 'このファイルは、セーブデータとして読み取れません'; syncSave(); };
$('mFileGo').onclick = () => doRestore(fileData);
$('mAuto').onclick = async () => {
  try {
    if (AutoFile.state === 'on') { await AutoFile.stop(); saveMsg = '自動保存をやめました（保存済みのファイルは残ります）'; }
    else if (AutoFile.state === 'off') { garage.save(); const kept = await AutoFile.pick(); saveMsg = kept ? `同じ名前のファイルがあったため、「${kept}」として残しました` : 'ゴールするたびに、このフォルダーへ保存します'; }
    else { await AutoFile.ask(); if (AutoFile.state === 'err') { AutoFile.state = 'on'; await AutoFile.write(); } saveMsg = ''; }
  } catch (e) { if (e.name !== 'AbortError') { console.warn(e); saveMsg = 'このフォルダーは使えません。別のフォルダーを選んでください'; } }
  syncSave();
};
$('mSnap').onchange = () => { snapSure = false; syncSave(); };
$('mSnapGo').onclick = () => { if (!snapSure) { snapSure = true; syncSave(); return; } doRestore(snaps[$('mSnap').selectedIndex]); };
AutoFile.init().catch(console.warn);
// ゴールの後と、開放した後に、控えとファイルを新しくする
const backup = () => { if (!LESSON) { garage.save(); snapshot().catch(console.warn); AutoFile.write(); } };
// 車とコースの選択画面で使う鍵
const lockOf = (kind) => ({ has: (id) => garage.has(kind, id), tickets: () => garage.tickets, nextKm: () => garage.nextKm, open: (id) => garage.open(kind, id) });
addEventListener('pagehide', () => garage.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) garage.save(); sound.rest(document.hidden); }); // 隠れている間は、音も休む
// 車とコースの選択画面（選ぶとページを読み直す）
const picker = new Picker($('picker')); let pickCam = false;
const pickCar = () => { const items = carItems(CARS.filter((c) => garage.dev || !HIDDEN.includes(c.id)).map((c) => ({ ...carCard(c), paint: paintById(garage.fit(c.id).paint) }))); picker.open({ kind: 'car', title: '車', items, tools: carTools(items), current: spec.id, lock: lockOf('cars'), okLabel: 'この車にする', onPick: (id) => { settings.car = id; saveSettings(); again(); } }); };
// ボディカラー（v0.143、yas）：選ぶと、その場で塗り替わる。レクチャーは黒い車の走りを見せる画面なので出さない
const paintShop = new PaintShop(renderer, spec, TOUCH, () => renderer.render(scene, camera));
const DRESS = { paint: ['mPaint', (id) => paintById(id)?.name || '純正の色'], shape: ['mShape', (id) => shapeById(id)?.name || '純正の形'], rim: ['mRim', (id) => rimById(id)?.name || '純正の色'], side: ['mSide', (id) => sideById(id)?.name || 'なし'],
  ...Object.fromEntries(DRESS_KINDS.map((k) => [k, ['m' + k[0].toUpperCase() + k.slice(1), (id) => dressName(spec, k, partFits(spec, k, id) ? id : 'stock')]])) }; // ホイールカラー・タイヤの飾りは v0.185
const syncPaint = () => { for (const [k, [id, name]] of Object.entries(DRESS)) { $(id).textContent = name(fit[k]); $(id + 'Row').style.display = LESSON || (DRESSUP[k] && !DRESSUP[k].L.some((p) => partFits(spec, k, p.id))) ? 'none' : ''; } menu.querySelector('[data-tab=looks]').style.display = LESSON ? 'none' : ''; }; syncPaint();
for (const [k, [id]] of Object.entries(DRESS)) $(id).onclick = () => picker.open(paintShop.screen(k, { current: DRESSUP[k] ? dressNow(spec, fit)[k] : fit[k] || 'stock', now: () => ({ kit: kitNow(), paint: fit.paint, wheels: wheelsNow() }), onPick: (v) => { setPart(k, v); syncPaint(); syncTitleCar(); },
  lock: { ...lockOf('paint'), has: (v) => garage.hasPart(spec.id, k, v), open: (v) => { const ok = garage.openPart(spec.id, k, v); syncParts(); return ok; } } }));
// 付けている物を、まるごと入れ直す（デベロッパーモードに入った時・カスタムを付け替えた時）。同じ処理は1回だけ
function refit() { fit = garage.fit(spec.id); input.steerK = 1; FIT.tune(); for (const f of new Set([...Object.keys(PART_UI), 'paint', 'shape', 'rim', 'side', ...DRESS_KINDS].map((k) => FIT[k]))) f(); syncParts(); syncPaint(); syncTitleCar(); }
// 設定の「カスタム」（ui/customs.js）：車ごとの保存と、純正に戻す
const customs = new Customs($('mKit'), { garage, id: spec.id, looks: LOOKS, fits: (k, v) => partFits(spec, k, v), tunes: (t) => Object.values(t).filter(Boolean).length, apply: refit,
  name: (k, v) => { const [id, x] = PART_UI[k] || DRESS[k], row = $(id).closest('.row'); return [row.querySelector('label').firstChild.textContent, PART_UI[k] ? cut(x.find(([q]) => q === v)?.[1] || v)[0] : x(v)]; } });
if (LESSON) menu.querySelector('[data-tab=kit]').style.display = 'none';
let coursesInfo = null, aiTimes = [];
async function loadInfo() {
  const get = (f) => fetch(f, { cache: 'no-cache' }).then((r) => r.json());
  [coursesInfo, ...aiTimes] = await Promise.all([get('data/courses_info.json'), ...Object.values(AIS).map((a) => get(a.dir + '/index.json').then((times) => ({ name: a.name, times })).catch(() => ({ name: a.name, times: {} })))]);
}
const carName = (k) => { const c = CARS.find((c) => k === c.id || k.startsWith(c.id + '-')); return c ? carCard(c).jp + (k === c.id ? '' : `・${k.slice(c.id.length + 1)}`) : k; };
async function pickCourse(rank = false) {
  if (!coursesInfo) await loadInfo();
  picker.open({ kind: rank ? 'rank' : 'course', title: rank ? 'ランキング' : 'コース', items: courseItems(COURSES, coursesInfo, carName, rank, aiTimes, Object.keys(trophies.d).length ? trophies : null), current: curCourse.id, lock: lockOf('courses'), rev: !!settings.reverse, okLabel: 'このコースにする',
    onPick: (id, rev) => { settings.course = id; settings.reverse = rev; saveSettings(); again(); } });
}
// 黒いCR-Y に挑戦：開始画面のボタンと、そこから開く画面（オン・オフ、速さ、トロフィー、説明）
const trophies = new Trophies(), cryEl = $('cry'), cryOpen = () => cryEl.classList.contains('open');
{ const A = AIS.crx, c = CARS.find((q) => q.id === A.car), s = { ...c }, m = c.stockMass || c.mass; applyEngineParts(s, A.parts);
  $('cryCar').innerHTML = `<img src="${CAR_IMG}" alt=""><span><b>${carCard(c).jp}</b><small>${carCard(c).sub}・${enginePower(s).ps}PS・${m - weightCut(m)}kg・${c.drive}</small><small>${A.partsText}</small></span>`;
  $('cryLv').innerHTML = LEVELS.map((l, i) => `<button data-lv="${i}">${cupSvg(i)}<b>${l.name}</b><small></small></button>`).join('');
  $('cryClose').innerHTML = icon('close'); }
function syncCry() {
  const on = cryOn(), { lv } = settings.cry, K = allKeys(COURSES), got = K.map((k) => trophies.get(k)), n = got.filter((v) => v >= 0).length, rec = aiRecord(aiData.crx, ta.laps), now = trophies.get(runKey(curCourse, settings.reverse));
  $('tCry').classList.toggle('on', on);
  $('tCry').innerHTML = `<i><img src="${CAR_IMG}" alt=""></i><span><small>${on ? `オン<em>${LEVELS[lv].name}</em>` : 'オフ'}<em>${cupSvg(0)}${n} / ${K.length}</em></small><b>黒いCR-Yに挑戦</b></span><s class="sw"></s>`;
  $('crySw').setAttribute('aria-checked', on); cryEl.classList.toggle('on', on); $('crySwT').textContent = on ? 'オン' : 'オフ';
  [...$('cryLv').children].forEach((b, i) => { b.classList.toggle('on', i === lv); b.setAttribute('aria-pressed', i === lv); b.querySelector('small').textContent = rec ? fmt(rec.time * LEVELS[i].k) : '--'; });
  $('cryCups').innerHTML = `<p><b>${n}</b> / ${K.length}</p>${LEVELS.map((l, i) => `<p>${cupSvg(i)}<b>${got.filter((v) => v === i).length}</b><small>${l.name}</small></p>`).join('')}<p class="here"><small>今のコース・${runLabel()}</small>${now < 0 ? '<small>まだなし</small>' : cupSvg(now) + `<small>${LEVELS[now].name}</small>`}</p>`;
}
const setCry = (o) => { const was = cryOn(); Object.assign(settings.cry, o); saveSettings(); syncCry(); if (cryOn() !== was) putCar(); setRival(); };
async function openCry(on) { cryEl.classList.toggle('open', on); document.body.classList.toggle('cryopen', on); if (!on) return; aiData.crx ||= await loadAi('crx', fileOf(curCourse), course.reverse); syncCry(); }
$('tCry').onclick = () => openCry(true); $('cryClose').onclick = () => openCry(false);
$('crySw').onclick = () => setCry({ on: !settings.cry.on });
$('cryLv').onclick = (e) => { const b = e.target.closest('[data-lv]'); if (b) setCry({ lv: +b.dataset.lv }); };
cryEl.onclick = (e) => { if (e.target === cryEl) openCry(false); }; // 画面の外側（景色）を押しても閉じる
$('mCar').textContent = carCard(spec).jp;
// ゴーストの相手を選ぶ（開始画面のボタンと、設定「画面」の「ゴースト」）
async function setRival(v = settings.rival) {
  settings.rival = v; saveSettings(); const w = rv();
  if (w === 'last' && !lastGhost[taKey()]) { const k = taKey(), g = ghostOfReplay(await loadReplay(rpKey('last')).catch(() => null)); if (g && !lastGhost[k]) lastGhost[k] = g; if (rv() !== w) return; }
  if (AIS[w]) { aiData[w] ||= await loadAi(w, fileOf(curCourse), course.reverse); if (rv() !== w) return; if (aiData[w]) ghostOf(w); }
  ta.rival = aiRec(ta.laps); $('tGhost').disabled = w === 'crx';
  $('tGhost').innerHTML = barHtml('ghost', 'ゴースト', w === 'crx' ? 'CR-Yに挑戦中' : v === 'last' ? (ta.rival ? '直前の走り' : '直前（まだなし）') : ta.best ? 'ベスト' : 'ベスト（まだなし）'); syncCry();
}
$('tGhost').onclick = () => setRival(settings.rival === 'last' ? 'best' : 'last'); // 押すたびに 直前 ⇔ ベスト
const barHtml = (k, a, b) => `${icon(k)}<span>${a}</span><small>${b}</small>`;
// 開始画面の3つの大きなボタン（コース・車・信州図鑑）：絵、何をするボタンか、今の中身、先がある印
const pickHtml = (art, what, name, more = '') => `<i>${art}</i><span><small>${what}</small><b>${name}</b>${more ? `<em>${more}</em>` : ''}</span>${icon('next')}`;
{ const [, a, b] = curCourse.name.match(/^([^（]+)(?:（(.+)）)?$/) || [0, curCourse.name]; $('tCourse').innerHTML = pickHtml(planIcon(course, ta.loop), `コースを選ぶ<em>${runLabel()}</em>`, a, b); }
$('startBtn').innerHTML = icon('start');
// 長い車名は、ボタンの幅に収まるまで字を小さくする。小さくなりすぎる時は2行にする（「車を選ぶ」の字は隠す）
function fitCar() { const e = $('tCar').querySelector('span'), st = $('tCar').style, L = $('tCar').classList; L.remove('long'); st.setProperty('--fit', 1); if (!e.clientWidth || e.scrollWidth <= e.clientWidth) return; const k = e.clientWidth / e.scrollWidth * 0.985; L.toggle('long', k < 0.63); st.setProperty('--fit', k < 0.63 ? 0.78 : k.toFixed(3)); }
addEventListener('resize', fitCar); document.fonts?.ready.then(fitCar);
function syncTitleCar() { const p = paintById(fit.paint), c = p && fit.paint !== 'stock'; $('tCar').innerHTML = pickHtml(c ? `<u style="background:#${p.hex.toString(16).padStart(6, '0')}"></u>` : `<img src="img/cars/${spec.id}.png" alt="">`, '車を選ぶ', carCard(spec).jp); fitCar(); }
// 車のボタンの右側：パーツと調整（設定画面）へ（v0.166、yas 2026-12-31）
$('tTune').innerHTML = `${icon('tune')}<span>セッティング</span>`; $('tTune').onclick = () => openMenu(true, 'parts');
$('mCar').onclick = $('tCar').onclick = pickCar;
$('tCourse').onclick = () => pickCourse();
$('tRank').innerHTML = barHtml('rank', 'ランキング', ''); $('tRank').onclick = () => pickCourse(true);
// 生きもの図鑑（v0.102）
const syncZukan = () => { $('tZukan').innerHTML = pickHtml(icon('zukan'), '図鑑を見る', '信州図鑑', `${zukan.count} / ${ALL.length}`); };
$('tZukan').onclick = () => picker.open(zukanScreen(zukan)); syncZukan();
// 図鑑の知らせ。星3以上の知らせが出ている間に来た物は、消えてから順に出す（ふつうの花の知らせで上書きされないように）
const getQ = []; let getLv = -1;
const tellGet = (html, lv) => {
  if (getLv > 0 && lv <= getLv) { if (getQ.length < 4) getQ.push([html, lv]); return; }
  const el = $('zukanGet'); getLv = lv; el.innerHTML = html; el.classList.remove('on', 'lv1', 'lv2', 'lv3'); void el.offsetWidth; el.classList.add('on', ...(lv ? ['lv' + lv] : [])); clearTimeout(zukanT);
  zukanT = setTimeout(() => { el.classList.remove('on'); getLv = -1; const n = getQ.shift(); if (n) zukanT = setTimeout(() => tellGet(...n), 500); }, lv ? 4600 : 3600);
};
const onMeet = (id, where) => {
  const won = zukan.bonus(id), g = zukan.meet(id, curCourse.name), m = runMet.get(id); if (m) m[0]++; else runMet.set(id, [1, !!g, metF]);
  const S = zukanById[id]; if (S) { metNow.id = id; if (!m) metNow.list.push(S.r); } const lv = levelOf(S); if (lv) { rareFx.start(lv, where); sound.rare(lv); } if (!g && !lv) return; if (g) syncZukan();
  tellGet(`<span><small>${g ? `信州図鑑に登録（${zukan.count} / ${ALL.length}）` : `また出会いました（${zukan.d.seen[id][0]}回目）`}</small>${S.name}<i>${lv === 3 ? '超激レア' : lv === 2 ? '極まれ' : '★'.repeat(S.r)}</i></span>`, lv);
  const n = won + (g?.tickets || 0); if (n) { garage.give(n); showTicket($('ticketGet'), n, garage.tickets, won ? 'めずらしい出会い' : '図鑑が増えました'); sound.chime(); }
};
if (wild) { wild.onMeet = onMeet; wild.has = (id) => !!zukan.d.seen[id]; }
$('titleVer').textContent = 'v' + VERSION;
$('mTitle').onclick = again;
for (const id of ['mTouchRow', 'mTurnRow', 'mTiltRow', 'mCsRow']) $(id).style.display = touch ? '' : 'none';
function touchVal() { return touch.mode + (touch.mode === 'tilt' && touch.tiltFlip ? '-flip' : ''); }
function turnRows() { $('mTurnRow').style.display = touch.mode === 'wheel' ? '' : 'none'; $('mTiltRow').style.display = touch.mode === 'tilt' ? '' : 'none'; }
function setTouchMode(v) {
  touch.setMode(v.replace('-flip', '')); if (touch.mode === 'tilt') touch.tiltFlip = v.endsWith('-flip');
  settings.touchSteer = touch.mode; settings.tiltFlip = touch.tiltFlip; saveSettings();
  $('mTouch').value = v; turnRows(); layout.apply();
  if (touch.mode === 'tilt') touch.requestTilt();
}
const layKey = touch ? 'layout' : 'layoutPc'; // Mac と iPhone は別に覚える
const layout = new TouchLayout({ get: () => settings[layKey], put: (d) => { settings[layKey] = d; saveSettings(); }, touch: touch || NO_TOUCH, modes: touch && { get: touchVal, set: setTouchMode, html: $('mTouch').innerHTML.replaceAll('ハンドル：', '') } });
if (touch) {
  $('mTouch').value = touchVal();
  $('mTouch').onchange = (e) => {
    setTouchMode(e.target.value);
  };
  touch.turn = settings.touchTurn || 120; $('mTurn').value = String(touch.turn);
  $('mTurn').onchange = (e) => { touch.turn = settings.touchTurn = Number(e.target.value); saveSettings(); };
  touch.tiltGain = settings.tiltGain || 1; $('mTilt').value = String(touch.tiltGain);
  $('mTilt').onchange = (e) => { touch.tiltGain = settings.tiltGain = Number(e.target.value); saveSettings(); };
  // ステアリングアシスト（v0.178、yas「弱めのみにして、オンオフ選択で」）。強さは前の「弱め」= 0.6。前の版の「なし」(0) を選んでいた人だけオフのまま
  const assist = (on) => { touch.counter = settings.counter = on ? 0.6 : 0; $('mCs').value = on ? 'on' : 'off'; }; assist(settings.counter !== 0);
  $('mCs').onchange = (e) => { assist(e.target.value === 'on'); saveSettings(); };
  // ハンコンだけの設定は出さない（v0.178、yas。iPhone ではハンコンが使えない）。コントローラーとキーボードの分は残す
  for (const id of ['mClutch', 'mMap', 'mRange', 'mFfbOn', 'mFfbStr', 'mFfbRoad', 'mFfbSlip', 'mFfbInv', 'mFfbTest', 'mFfbStatus', 'mInput']) $(id).closest('.row').style.display = 'none';
  $('mShift').querySelector('[value=h]').remove(); $('mShift').querySelector('[value=mt]').textContent = '手動（コントローラーのボタン）';
  for (const tr of document.querySelectorAll('.keys tr')) tr.children[1].remove();
  $('mPadNote').textContent = '設定は、PS4 では十字キーと ×（決定）・○（もどる）、キーボードでは矢印と Enter でも選べます。';
  turnRows();
}
$('mLay').onclick = () => { menu.classList.remove('open'); layout.edit(() => openMenu(true, 'ctl')); }; // 走行は止めたまま
$('mFfbConnect').onclick = async () => { await ffb.request(input.wheelRange); syncMenu(); };
$('ffbAsk').onclick = async () => { await ffb.request(input.wheelRange); $('ffbAsk').blur(); };
$('mFfbStr').oninput = (e) => { ffb.strength = Number(e.target.value); ffb.save(); };
$('mFfbSlip').oninput = (e) => { ffb.slip = Number(e.target.value); ffb.save(); };
$('mFfbRoad').oninput = (e) => { ffb.road = Number(e.target.value); ffb.save(); };
$('mFfbInv').onchange = (e) => { ffb.invert = e.target.value === 'on'; ffb.save(); };
$('mFfbOn').onchange = (e) => { ffb.enabled = e.target.value === 'on'; ffb.save(); if (!ffb.enabled) ffb.setForce(0); };
// Sモード（v0.95）：自動変速の時だけ。オン = 高い回転を保つ、オフ = アクセルの量に合わせる
function syncS() {
  $('sBtn').hidden = !car.autoShift; $('sBtn').classList.toggle('on', car.sMode);
  $('mSmode').value = !car.autoShift ? 'none' : car.sMode ? 'on' : 'off'; $('mSmode').disabled = !car.autoShift;
}
function setS(on) { if (!car.autoShift) return; settings.sMode = car.sMode = on; saveSettings(); syncS(); }
syncS();
press($('sBtn'), () => setS(!car.sMode)); // 運転中（ほかの指がペダルにある時）も反応する
$('mSmode').onchange = (e) => setS(e.target.value === 'on');
$('mTcs').onchange = (e) => { settings.tcs = car.tcsOn = e.target.value === 'on'; saveSettings(); };
$('mClutch').onchange = (e) => { settings.autoClutch = e.target.value === 'auto'; saveSettings(); };
$('mAbs').onchange = (e) => { spec.abs = e.target.value === 'on'; settings.abs = spec.abs; saveSettings(); };
for (const [id, k] of [['mEcho', 'echo'], ['mBubble', 'bubble']]) $(id).onchange = (e) => { settings[k] = e.target.value === 'on'; applyEngineSound(); saveSettings(); };
$('mSqueal').onchange = (e) => { settings.squeal = Number(e.target.value); sound.setSqueal(settings.squeal, true); saveSettings(); };
$('mEngVol').oninput = (e) => { settings.engVol = Number(e.target.value); sound.setEngVol(settings.engVol); saveSettings(); }; sound.setEngVol(settings.engVol || 1);
$('mAmb').oninput = (e) => { settings.ambVol = Number(e.target.value); sound.setAmb(settings.ambVol); saveSettings(); }; sound.setAmb(settings.ambVol ?? 1);
sound.setSqueal(settings.squeal || 1); sound.gripCue = settings.gripCue !== false;
$('mGrip').onchange = (e) => { settings.gripCue = sound.gripCue = e.target.value === 'on'; saveSettings(); };
$('mVol').oninput = (e) => sound.setVolume(Number(e.target.value));
const STILL = { F: { sq: 0, level: 0, grip: 0 }, R: { sq: 0, level: 0, grip: 0 }, abs: 0, absF: 0, absR: 0, grind: 0, warn: 0, under: 0, spin: 0, loose: 0, hum: 0, humHz: 0 };
let around = null, aroundAt = 0; const aroundF = new THREE.Vector3();
const applyEngineSound = () => { lens.setRange(); sound.setLayout(engineLayout(), settings.engineSound === 'auto' ? spec.exhaust : null); sound.setTune({ muffler: fit.muffler, intake: fit.intake, pop: settings.bubble === false ? 0 : popAmount(spec, fit), turbo: !!spec.turbo && !spec.turbo.sc }); sound.setEcho(settings.echo !== false); sound.setVoice(voiceOf(spec)); };

$('mRange').onchange = (e) => { input.setWheelRange(Number(e.target.value)); ffb.setRange(input.wheelRange); };
$('mClose').onclick = () => openMenu(false);
$('mFpsRow').style.display = TOUCH ? '' : 'none'; $('mFps').value = settings.fps30 ? '30' : '60'; $('mFps').onchange = (e) => { settings.fps30 = e.target.value === '30'; saveSettings(); };
$('mRestart').onclick = () => { placeAtStart(); openMenu(false); };
$('mMap').onclick = () => startMapping();
const engineLayout = () => (settings.engineSound === 'auto' ? spec.engineLayout : settings.engineSound);

// ハンコンの割り当て
let mapper = null;
function startMapping() {
  mapper = new WheelMapper(input);
  $('mapper').classList.add('open');
  showMapperStep();
}
function showMapperStep(err) {
  if (mapper.done()) {
    input.saveWheelMap(mapper.map);
    $('mapText').textContent = '割り当てが終わりました。';
    $('mapNext').style.display = 'none'; $('mapSkip').style.display = 'none';
    setTimeout(() => { $('mapper').classList.remove('open'); mapper = null; $('mapNext').style.display = ''; $('mapSkip').style.display = ''; }, 1200);
    return;
  }
  const st = mapper.current();
  $('mapText').textContent = (err ? err + '\n' : '') + `(${mapper.step + 1}/${WheelMapper.STEPS.length}) ` + st.text;
  $('mapNext').style.display = st.button ? 'none' : '';
  $('mapSkip').style.display = st.optional ? '' : 'none';
}
$('mapNext').onclick = () => { const e = mapper.next(false); showMapperStep(e); };
$('mapSkip').onclick = () => { mapper.next(true); showMapperStep(); };
$('mapCancel').onclick = () => { $('mapper').classList.remove('open'); mapper = null; };

// ---------- 開始画面 ----------
async function begin(drive = true) {
  $('title').style.display = 'none'; document.body.classList.remove('titling');
  started = true; camera.clearViewOffset(); chaseInit = false; if (cryOn()) putCar();
  if (touch) { touch.show(true); layout.apply(); if (touch.mode === 'tilt') touch.requestTilt(); }
  try { await sound.start(engineLayout()); applyEngineSound(); } catch (e) { console.warn('音が出せません', e); }
  if (!drive) return;
  if (input.pads().some((p) => input.isWheel(p) && !input.mapFor(p))) startMapping();
  if (!ffb.dev && ffb.supported && !(await ffb.autoConnect(input.wheelRange)) && input.pads().some((p) => input.isWheel(p)) && navigator.userActivation?.isActive !== false) {
    // はじめてのとき：ハンコンへの書き込みの許可をもらう（Chrome の選択画面が出る）。
    // ハンコンのボタンで始めた時は、Chrome が選択画面を出させない → 画面の「つなぐ」ボタン（#ffbAsk）で案内する
    await ffb.request(input.wheelRange);
  }
}
$('startBtn').onclick = () => { AutoFile.ask(); begin(); };
document.body.classList.add('titling');
function syncTitle() {
  setRival(); syncTitleCar();
  syncParts();
  { const L = skyLabel(sky, skySt); $('tSky').innerHTML = barHtml('sky', '空模様', `${L.when}・${L.sky}`); }
}
$('tSky').onclick = () => { newSky(); if (TOUCH) calmShadows(scene); }; // 押すたびに季節・時刻・天気を抽選し直す（yas 2026-12-29）
$('tSet').innerHTML = barHtml('set', '設定', '');
$('tSet').onclick = () => openMenu(true, 'car');
// 開始画面のリプレイ：直前の走り、無ければベスト
let titleRep = null;
$('tReplay').innerHTML = barHtml('replay', 'リプレイ', ''); $('tReplay').disabled = true;
async function syncTitleReplay() {
  for (const k of ['last', 'best']) { const r = await loadReplay(rpKey(k)).catch(() => null); if (r && r.n >= 10) { titleRep = k; $('tReplay').innerHTML = barHtml('replay', 'リプレイ', k === 'last' ? '直前の走り' : 'ベスト'); $('tReplay').disabled = false; return; } }
  $('tReplay').innerHTML = barHtml('replay', 'リプレイ', 'まだありません'); $('tReplay').disabled = true;
}
$('tReplay').onclick = async () => { await begin(false); startReplay(titleRep); };
// 開始画面のカメラ：車を斜め前から（車は画面の右寄り）
function updateTitleCamera(now) {
  for (const l of model.lamps) l.visible = true;
  if (cryOn() && ta.rival?.ai) { cryCamera(now); return; }
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(car.quat); f.y = 0; f.normalize();
  const a = 0.5 + Math.sin(now / 9000) * 0.16, d = 7.4, side = new THREE.Vector3(-f.z, 0, f.x);
  camera.position.copy(car.pos).addScaledVector(f, Math.cos(a) * d).addScaledVector(side, -Math.sin(a) * d);
  camera.position.y = Math.max(car.pos.y + 0.75, course.heightAt(camera.position.x, camera.position.z, null, car.pos.y).h + 0.5);
  camera.up.set(0, 1, 0); camera.lookAt(car.pos.x, car.pos.y + 0.45, car.pos.z); camera.fov = 42;
  camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, innerHeight * 0.11, innerWidth, innerHeight);
}
// CR-Y に挑戦する時の開始画面：自分の車の右後ろから、スタートの線で待つ CR-Y を見る（自分の車は画面の真ん中、CR-Y は右）
const cryAt = new THREE.Vector3(), cryQ = new THREE.Quaternion();
function cryCamera(now) {
  if (!ta.ghostAt(0, cryAt, cryQ)) return;
  const f = cryAt.clone().sub(car.pos); f.y = 0; f.normalize(); const P = camera.position, o = Math.sin(now / 9000) * 0.25, len = spec.wheelbase / 2 + 6.6;
  P.copy(car.pos).addScaledVector(f, -len); P.x += -f.z * (2.1 + o); P.z += f.x * (2.1 + o);
  P.y = Math.max(car.pos.y + 1.15, course.heightAt(P.x, P.z, null, car.pos.y).h + 0.6);
  camera.up.set(0, 1, 0); camera.lookAt(car.pos.x + (cryAt.x - car.pos.x) * 0.4, car.pos.y + (cryAt.y - car.pos.y) * 0.4 + 0.35, car.pos.z + (cryAt.z - car.pos.z) * 0.4); camera.fov = 31;
  camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.27, innerHeight * 0.07, innerWidth, innerHeight);
}
// 選択画面の後ろの景色：車の少し先の、建物や木より高い所から、道の斜め左の空と山を見る（一覧と重なる物を減らす）
function pickerCamera() {
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(car.quat), a = Math.atan2(-f.x, -f.z) + 0.6, P = camera.position;
  P.set(car.pos.x - Math.sin(a) * 9, 0, car.pos.z - Math.cos(a) * 9); P.y = Math.max(car.pos.y + 1.5, course.heightAt(P.x, P.z, null, car.pos.y).h + 1.5) + 24;
  camera.up.set(0, 1, 0); camera.lookAt(P.x - Math.sin(a), P.y + 0.05, P.z - Math.cos(a)); camera.fov = 48; camera.clearViewOffset(); camera.updateProjectionMatrix();
}
// ---------- ゴール後の結果画面 ----------
const resultEl = $('result'), resultRidge = new ResultRidge(resultEl, course, ta);
for (const [id, k, t] of [['rsAgain', 'again', 'もう一度'], ['rsReplay', 'replay', 'リプレイ'], ['rsClose', 'eye', '景色を見る'], ['rsMenu', 'set', '設定'], ['rsHome', 'home', '開始画面']]) $(id).innerHTML = `<i>${pic(k)}</i><span>${t}</span>`;
$('rsHome').onclick = again;
function resultOpen() { return resultEl.classList.contains('open'); }
// old = 前に終わった走り（リプレイの後）。トロフィーや音は、ゴールした時の1回だけ
function showResult(R = ta.result, old = false) {
  if (!R) return;
  $('rsCourse').textContent = `${curCourse.name} ${runLabel()}　${carCard(spec).jp}`;
  $('rsTitle').textContent = R.isBest ? (R.prev ? 'ベスト更新' : '初めての記録') : 'ゴール';
  $('rsTime').textContent = fmt(R.time);
  const cls = (d) => (d <= 0 ? 'fast' : 'slow'), notes = [], vs = (name, t) => notes.push(`${name} ${fmt(t)} <b class="${cls(R.time - t)}">${sign(R.time - t)}</b>`);
  if (R.ai) { vs(R.ai.last ? '直前の走り' : AIS.crx.name, R.ai.time); if (R.ai.ai) { const w = R.time < R.ai.time, lv = R.lv ??= settings.cry.lv, up = !old && w && trophies.win(runKey(curCourse, settings.reverse), lv); R.up ||= up; $('rsTitle').innerHTML = w ? `${cupSvg(lv)}CR-Yより先にゴール` : 'CR-Yが先にゴール'; notes.push(`CR-Yの速さ：${LEVELS[lv].name}${R.up ? '・トロフィーを受け取りました' : ''}`); if (up) { sound.rare(1); backup(); syncCry(); } } }
  if (R.prev) vs(R.isBest ? '前のベスト' : 'ベスト', R.prev.time);
  if (R.rank) notes.push(`ランキング ${R.rank.place}位（${R.rank.of}件中・全車種）`);
  if (R.cones) notes.push(`パイロン ${R.cones}本 +${R.cones * 5}秒`);
  if (R.miss) notes.push(`通り間違い ${R.miss}か所 +${R.miss * 10}秒`);
  if (!old && drift) R.drift = { max: drift.max, time: drift.time };
  if (R.drift?.max >= 10) notes.push(`横滑り角 最大${Math.round(R.drift.max)}°・10°以上 ${R.drift.time.toFixed(1)}秒`);
  $('rsDiff').innerHTML = notes.map((t) => `<span>${t}</span>`).join(' ');
  // 区間ごと（周回は1周ごと）のタイムと、ベスト（または AI）の同じ区間との差
  const parts = (t, sp) => [...sp, t].map((v, i, a) => v - (i ? a[i - 1] : 0));
  const now = parts(R.time, R.splits), ref = R.ai || R.prev, was = ref && ref.splits.length === R.splits.length ? parts(ref.time, ref.splits) : null; // AI に挑戦している時は AI との差
  const segs = now.map((t, i) => ({ to: i < now.length - 1 && ta.splitS[i] !== undefined ? (ta.splitS[i] - ta.sStart) / (ta.sFinish - ta.sStart) : (i + 1) / now.length, name: ta.loop ? `${i + 1}周目` : course.data.splitNames ? course.data.splitNames[i] : '', time: fmt(t), diff: was ? sign(t - was[i]) : '', cls: was ? cls(t - was[i]) : '' }));
  resultEl.classList.add('open'); showRunMet(segs);
}
// この走行で出会った生きもの：初めての種類、めずらしい順に場所を取り、出会った所に立てる。押すと図鑑の説明が開く
function showRunMet(segs) {
  const L = LESSON ? [] : ALL.filter((s) => runMet.has(s.id)).sort((a, b) => runMet.get(b.id)[1] - runMet.get(a.id)[1] || b.r - a.r), fresh = L.filter((s) => runMet.get(s.id)[1]).length;
  const cards = L.map((s) => ({ f: runMet.get(s.id)[2], make: () => { // 絵は、線の上に立てる物だけ描く
    const [n, first] = runMet.get(s.id), el = document.createElement('button'), cv = document.createElement('canvas'); cv.width = 208; cv.height = 128; el.className = 'rsCard' + (first ? ' new' : '');
    el.append(cv); el.insertAdjacentHTML('beforeend', `<span>${s.name}${n > 1 ? `<i>×${n}</i>` : ''}</span>`); el.onclick = () => openRunMet(L, s.id); paint(cv, s, true, skySt?.season === 'winter');
    return el; } }));
  resultRidge.draw({ segs, cards });
  const h = $('rsWildHead'); h.style.display = LESSON || metLost ? 'none' : ''; h.disabled = !L.length; h.onclick = () => openRunMet(L, L[0].id);
  h.innerHTML = L.length ? `${pic('book')}<span>出会った生きもの・景色 ${L.length}種類</span>${fresh ? `<em>初めて ${fresh}</em>` : ''}` : '<span>今回は出会いませんでした。</span>';
}
const openRunMet = (L, id) => picker.open(zukanScreen(zukan, L.map((s) => s.id), id));
function closeResult() { if (scenery.on) closeScene(); resultEl.classList.remove('open'); }
$('rsAgain').onclick = () => placeAtStart();
$('rsReplay').onclick = () => startReplay(ta.state === 'finished' ? 'last' : playedKind);
$('rsMenu').onclick = () => openMenu(true);
// 景色を見る（v0.169）：結果の画面を隠し、走ったコースの見晴らしの良い所を順に映す。触れるか、もう一度押すと結果に戻る
const sceneEl = $('scene'), scenery = new Scenery(sceneEl, course, THREE);
function openScene() { scenery.open(roadHint._ri ?? 0); document.body.classList.add('scening'); drawnAt = 0; course.wide = 2.7; course.detailAt = null; } // wide = 高い所から見るので、iPhone でも幹のある木を遠くまで描く
function closeScene() { scenery.close(); document.body.classList.remove('scening'); course.wide = 1; course.detailAt = null; chaseInit = false; drawnAt = 0; }
$('rsClose').onclick = openScene; sceneEl.onclick = closeScene;
$('mFull').onclick = $('tFullT').onclick = () => toggleFullscreen();
const syncFull = () => { $('tFullT').innerHTML = barHtml('full', '全画面', document.fullscreenElement || document.webkitFullscreenElement || isStandalone() ? 'オン' : ''); }; // 開始画面のボタン（v0.97）
for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, syncFull);
syncFull();
press($('menuBtn'), () => openMenu(!paused));

// ---------- リプレイ ----------
const recorder = new Recorder();
let player = null, rpView = 'mix', recPrev = 'ready', recPost = 0, trackCams = null, directors = {}; // directors = おまかせ・足回りなど、選んだカメラごとの撮り方の順番（v0.128）
const RP_NAMES = { mix: RIGS.mix.name, tv: '道ばた', chase: '後ろから', wheel: RIGS.wheel.name, near: RIGS.near.name, air: RIGS.air.name, far: RIGS.far.name, bonnet: 'ボンネット' }, RP_VIEWS = Object.keys(RP_NAMES);
const RP_SPEEDS = [0.25, 0.5, 1, 2, 4];
const rpKey = (kind) => ta.key + '.' + kind;
// 走り始めてからの秒数（時計を進めるのは、計測している間とリプレイの間だけ）
function skySec() { return player ? player.t : repSec !== null ? repSec : ta.state === 'ready' ? 0 : ta.time || 0; }
function recordStep(dt, steerDeg) {
  // 計測が始まったら記録を始め、ゴール後のスローモーションが終わるまで続ける
  if (ta.state === 'running' && recPrev !== 'running') { recorder.start(); recPost = 0; }
  if (recorder.on) {
    if (ta.state === 'running') recorder.capture(ta.time, car, steerDeg);
    else if (ta.state === 'finished') {
      recPost += dt; recorder.capture(ta.time + recPost, car, steerDeg);
      if (goalT > SLOW_SEC) {
        recorder.stop();
        const rep = recorder.take({ course: course.data.id, car: taKey(), time: ta.total, hits: cones ? cones.hits() : undefined, wild: wild?.log(), h: spec.cgHeight, cry: ta.rival?.ai ? LEVELS[settings.cry.lv].k : undefined, sky: { ...skySt }, splits: ta.result ? [...ta.result.splits] : [], end: ta.time, slow: 1, pens: ta.penLog.length ? [...ta.penLog] : undefined, date: new Date().toISOString() });
        showResult(); { const R = ta.result, slim = (b) => b && { time: b.time, splits: b.splits, ai: b.ai, last: b.last }; if (R) { rep.res = { ...R, prev: slim(R.prev), ai: slim(R.ai) }; rep.met = [...runMet]; } } // リプレイの後でも同じ結果の画面を出せるように（v0.177）
        backup();
        saveReplay(rpKey('last'), rep).catch((e) => console.warn('リプレイを保存できません', e));
        if (ta.result && ta.result.isBest) saveReplay(rpKey('best'), rep).catch(() => {});
        lastRep = rep; { const g = ghostOfReplay(rep); if (g) lastGhost[taKey()] = g; }
      }
    } else recorder.stop(); // やり直した時
  }
  recPrev = ta.state;
}
// ゴールの後（v0.169、yas）：なめらかにスローモーションになり、結果の画面で世界が止まる。リプレイも同じ所からゆっくりになる（rep.slow のある記録だけ）[推]
const SLOW = 0.28, SLOW_SEC = 3.2; let goalT = 0; // 遅くした時の速さ、結果を出すまでの秒数（実際の時間）、ゴールしてからの秒数
function paceNow(dt) {
  if (player) return !lesson && lastPlayed?.slow && player.speed <= 1 ? Math.max(SLOW, Math.min(1, 1 - (player.t - lastPlayed.end) * 2)) : 1;
  if (ta.state !== 'finished') { goalT = 0; return resultOpen() && !paused ? 0 : 1; }
  if (!started || paused) return 1;
  if (resultOpen()) return 0;
  goalT += dt; return Math.max(SLOW, 1 - goalT * 1.5);
}
let rpCry = null; // リプレイに映す CR-Y の記録（いっしょに走った時の速さ。挑戦していない走りでも、オンの間は今の速さで映す）
let lastRep = null, lastPlayed = null, trackFx = null; // trackFx = リプレイのタイヤ痕
// 火花・マフラーの火と煙（v0.130）。リプレイは再生の時刻の進み方に合わせる（とんだ時は消す）
const carFx = new CarFx(scene, course, car, TOUCH ? 1 : renderer.getPixelRatio()); let fxT = null;
function carFxStep(dt) {
  let d = paused || !started ? 0 : dt; const t = player ? player.t : null;
  if (player) { d = fxT === null ? 0 : t - fxT; if (d < 0 || d > 0.3) { carFx.clear(); d = 0; } carFx.run = t; } else if (fxT !== null) carFx.clear();
  fxT = t; const cool = sky.sunElev < 5 ? 0.55 : 0, E = sound.fx; sound.fx = null;
  carFx.update(d, E, { cold: skySt?.season === 'winter' ? 1 : skySt?.season === 'summer' ? 0 : cool, light: 1 - 0.85 * sky.darkness, H: renderer.domElement.height / 2 });
}
// リプレイが終わったら（v0.177、yas）：走っている途中から見た時 = 止めた所へ戻って設定の画面、ほか = その走りの結果の画面
let playedKind = 'last', repBack = null, metLost = false; // repBack = 元の場面へ戻す手順
const setRepSky = (s) => { skySt = { ...s }; applySky(sky, skySt); sound.amb?.change(); roadwork?.set(skySt.show?.work); sights?.set(skySt.show?.sights); };
async function startReplay(kind) {
  if (player) return;
  const now = kind === 'now', rep = now ? recorder.tail(60, { course: course.data.id, car: taKey(), time: ta.time, hits: cones ? cones.hits() : undefined, wild: wild?.log(), h: spec.cgHeight, cry: ta.rival?.ai ? LEVELS[settings.cry.lv].k : undefined })
    : kind === 'last' && lastRep ? lastRep : await loadReplay(rpKey(kind)).catch(() => null);
  if (!rep || rep.n < 10) { ta.say(kind === 'best' ? 'ベストのリプレイがありません（この版からゴールした走りが保存されます）' : 'リプレイがありません（ゴールすると保存されます）', 4); openMenu(false); return; }
  if (!trackCams) trackCams = new TrackCams(course);
  let cry = null; { const k = rep.cry || (cryOn() ? LEVELS[settings.cry.lv].k : 0); if (k) { aiData.crx ||= await loadAi('crx', fileOf(curCourse), course.reverse); cry = paceOf(aiRecord(aiData.crx, ta.laps), k); if (cry) ghostOf('crx'); } }
  if (player) return;
  const live = ta.state === 'running', done = ta.state === 'finished' && !!ta.result;
  if (live || done) { const car0 = snapCar(car), sky0 = skySt, ri = roadHint._ri; repBack = () => { car0(); if (!now) setRepSky(sky0); cones?.live(); roadHint._ri = ri; chaseInit = false; if (live) openMenu(true); else showResult(ta.result, true); }; } else repBack = null;
  openMenu(false); closeResult();
  rpCry = cry; playedKind = kind; player = new Player(rep); lastPlayed = rep; directors = {}; roadHint._ri = undefined; trackFx ||= new TrackFx(scene, course);
  if (rep.sky && !now) setRepSky(rep.sky); // 走った時の空にする
  document.body.classList.add('replaying');
  $('replayBar').classList.add('on');
  $('rpTitle').textContent = now ? '止めた所までの走り' : 'リプレイ ' + (kind === 'best' ? 'ベスト ' : '') + fmt(rep.time);
  syncReplayBar();
}
function endReplay() {
  const rep = lastPlayed;
  if (!repBack) { player.playing = false; player.seek(player.t1); player.apply(car, Object.values(course.surfCache)); } // 途中で終わっても、車はゴールの所に置く
  const t = player.t; player = rpCry = null; rpHold = false;
  document.body.classList.remove('replaying', 'rpClean');
  $('replayBar').classList.remove('on'); $('rpCams').classList.remove('on'); directors = {};
  if (repBack) { const f = repBack; repBack = null; f(); return; }
  // 前の走りのリプレイ（開始画面などから）：記録に残した結果を出す。前の版の記録には出会いが無いので、その欄は出さない
  repSec = t; chaseInit = false; roadHint._ri = undefined; runMet.clear(); for (const [id, m] of rep.met || []) runMet.set(id, m);
  metLost = !rep.met; showResult(rep.res || { time: rep.time, splits: rep.splits || [], prev: ta.best && ta.best.time < rep.time ? ta.best : null, ai: null, isBest: false }, true); metLost = false;
}
function syncReplayBar() {
  if (!player) return;
  $('rpPlay').innerHTML = icon(player.playing ? 'pause' : 'play'); $('rpPlay').ariaLabel = player.playing ? '止める' : '再生';
  $('rpSpeed').textContent = '×' + player.speed;
  $('rpCam').innerHTML = icon('cam') + RP_NAMES[rpView];
  for (const b of $('rpCams').children) b.classList.toggle('now', b.dataset.view === rpView);
}
$('rpBack').innerHTML = icon('back10') + '10秒'; $('rpExit').innerHTML = icon('close'); $('menuBtn').innerHTML = icon('menu');
$('rpPlay').onclick = () => { if (player.t >= player.t1) player.seek(player.t0); player.playing = !player.playing; syncReplayBar(); };
$('rpBack').onclick = () => { player.seek(player.t - 10); roadHint._ri = undefined; syncReplayBar(); };
$('rpSpeed').onclick = () => { player.speed = RP_SPEEDS[(RP_SPEEDS.indexOf(player.speed) + 1) % RP_SPEEDS.length]; syncReplayBar(); };
// カメラ：押すと一覧が開く。ハンコン・コントローラーの「視点」ボタンは順番に切り替え
function setReplayView(v) { rpView = v; chaseInit = false; $('rpCams').classList.remove('on'); syncReplayBar(); }
$('rpCams').innerHTML = RP_VIEWS.map((v) => `<button data-view="${v}">${RP_NAMES[v]}</button>`).join('');
for (const b of $('rpCams').children) b.onclick = () => setReplayView(b.dataset.view);
$('rpCam').onclick = () => $('rpCams').classList.toggle('on');
// 操作する所以外に触れると、表示を全部消して景色と車だけにする。もう一度触れると戻る（v0.167、yas）。カメラの一覧が開いている時は、先に一覧を閉じる
{ let at = null, many = false; const clean = (v) => document.body.classList.toggle('rpClean', v);
  addEventListener('pointerdown', (e) => { many = !e.isPrimary; if (e.isPrimary) at = player && !e.target.closest?.('button, input, #replayBar, .layer') ? [e.clientX, e.clientY] : null; else at = null; }, true);
  addEventListener('pointerup', (e) => { const a = at; at = null; if (!a || many || !player || Math.hypot(e.clientX - a[0], e.clientY - a[1]) > 14) return; if ($('rpCams').classList.contains('on')) return $('rpCams').classList.remove('on'); clean(!document.body.classList.contains('rpClean')); }, true); }
let rpHold = false; // 位置のつまみを触っている間は、時間を進めない
$('rpSeek').addEventListener('pointerdown', () => { rpHold = true; }); for (const k of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'blur', 'change']) addEventListener(k, () => { rpHold = false; }); // 離した知らせが1つ届かなくても、止まったままにしない
$('rpSeek').oninput = (e) => { player.seek(player.t0 + player.length * e.target.value / 1000); roadHint._ri = undefined; };
$('rpExit').onclick = () => endReplay();
$('mReplayNow').onclick = () => startReplay('now');
$('mReplayLast').onclick = () => startReplay('last');
$('mReplayBest').onclick = () => startReplay('best');
const rpCamPos = new THREE.Vector3();
// 環境音：聞く場所はカメラの位置。リプレイの「道ばた」のカメラでは、車の速さに関係なく聞こえる
const earR = new THREE.Vector3(), ambSky = {};
const pauseVol = () => tabNow === 'snd' ? 1 : 0.3; // 「音」のタブだけは、つまみを動かして聞けるように小さくしない。 走っている途中で止めた時（設定画面など）の、環境音・雨・アイドリングの大きさ。速さは止める前の値のままにする（0 にすると環境音が大きくなる）
function ambientStep(dt, menuOn, roofed) {
  const A = sound.amb; if (!A || !sound.ready || sound.hold) return;
  Object.assign(ambSky, { season: skySt?.season || 'summer', night: sky.sunElev < -1, dusk: Math.abs(sky.sunElev) < 8, wet: sky.weather === 'rain', wind: sky.wind });
  A.update(dt, { pos: camera.position, sky: ambSky, roofed, quiet: menuOn && started && !scenery.on ? pauseVol() : 1, speed: menuOn && !started || scenery.on || ear ? 0 : car.speed, inside: !(menuOn && !started) && !scenery.on && !player && view === 'bonnet' });
  if (wild && !menuOn && !lesson) A.animals(player ? lastPlayed?.wild || [] : wild.list, player ? player.t : wild.t, camera.position, earR.setFromMatrixColumn(camera.matrixWorld, 0), (e) => wild.hear(e));
}
let ear = null; // リプレイの「道ばた」で音を聞く場所（sound.listen）
const farSight = () => !skySt || skySt.mist ? 0 : skySt.weather === 'clear' || skySt.weather === 'cloudy' ? 700 : 240; // 遠くから眺められる距離(m)。霧の日はしない
function follow(v, dt) { const v0 = view; view = v; updateCamera(dt); view = v0; }
let shotNow = null;
function updateReplayCamera(dt, sCar) {
  ear = null; if (rpView === 'chase' || rpView === 'bonnet') { follow(rpView, dt); return; }
  if (rpView !== 'tv') {
    const D = directors[rpView] ||= new Director(trackCams, player.rep, car, rpView, farSight()), s = D.pick(player.t); D.prepare(player.t);
    if (s !== shotNow) { shotNow = s; chaseInit = false; }
    if (s.kind === 'chase' || s.kind === 'bonnet') { follow(s.kind, dt); return; }
    chaseInit = false; ear = D.shoot(camera, s, player.t, car); if (ear) ear.speed = player.speed;
    for (const l of model.lamps) l.visible = true; return;
  }
  const c = trackCams.pick(sCar); trackCams.ahead(sCar);
  if (c.chase) { follow('chase', dt); return; } // どこからも見えない所（せまい谷・密な林など）は、車の後ろから
  chaseInit = false;
  rpCamPos.set(c.x, c.y, c.z);
  camera.position.copy(rpCamPos); camera.up.set(0, 1, 0);
  const look = car.pos.clone(); look.y += 0.6;
  camera.lookAt(look);
  // 遠いほど望遠（車が画面の同じくらいの大きさに見える）
  const dist = rpCamPos.distanceTo(look);
  const bk = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quat); // 車の後ろの向き（音はマフラー側の方が大きい）
  ear = { key: c.from, d: dist, back: bk.dot(rpCamPos.clone().sub(look)) / Math.max(1, dist), speed: player.speed };
  camera.fov = Math.max(8, Math.min(60, 2 * Math.atan(9 / dist) * 180 / Math.PI));
  camera.updateProjectionMatrix();
  for (const l of model.lamps) l.visible = true;
}

// ---------- 走り方のレクチャー ----------
let lesson = null, lsPanel = null;
$('tLesson').onclick = () => { stay(); location.href = lessonUrl(true); };
$('tLesson').innerHTML = barHtml('lesson', 'レクチャー', '');
function exitLesson() { stay(); location.href = lessonUrl(false); }
function startLesson() {
  $('title').style.display = 'none'; document.body.classList.remove('titling'); document.body.classList.add('lesson');
  started = true; chaseInit = false;
  const lift = () => camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.17, innerWidth, innerHeight); lift(); addEventListener('resize', lift); // 下の説明に車が隠れないよう、絵を上へずらす
  lsPanel = new LessonPanel($('lsPanel'), spec); scene.add(buildLine(lessonRep, course));
  player = new Player(lessonRep); $('lesson').classList.add('open');
  lesson = new LessonRun(player, () => {}); lesson.change = syncLesson; syncLesson();
}
// 音は、ボタンを押すまで Chrome が鳴らさせない。止めて読む間は音も止める
function lessonSound() {
  if (!sound.ctx) { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; sound.start(engineLayout()).then(() => { applyEngineSound(); lessonSound(); }).catch((e) => console.warn('音が出せません', e)); return; }
  sound.hold = !player.playing; if (player.playing) sound.ctx.resume(); else sound.ctx.suspend();
}
function syncLesson() {
  const s = lesson.s, ph = lesson.ph;
  $('lsNo').textContent = `${lesson.i + 1} / ${SCENES.length}`; $('lsTitle').textContent = s.title;
  $('lsTag').textContent = s.tag || { a: '見る所', b: 'なぜ', c: 'コツ' }[ph]; $('lsText').textContent = lesson.text;
  $('lsState').textContent = player.playing ? (player.speed < 1 ? `スロー ×${player.speed}` : '再生中') : '停止中';
  $('lsNext').textContent = lesson.last && ph === 'c' ? '終わる' : '次へ'; $('lsPrev').disabled = lesson.i === 0 && ph !== 'c';
  $('lsCam').textContent = 'カメラ：' + CAMS[lesson.cam];
  lessonSound();
}
$('lsNext').onclick = () => { if (!lesson.next()) exitLesson(); };
$('lsPrev').onclick = () => lesson.prev();
$('lsAgain').onclick = () => lesson.again();
$('lsCam').onclick = () => { const k = Object.keys(CAMS); lesson.cam = k[(k.indexOf(lesson.cam) + 1) % k.length]; chaseInit = false; syncLesson(); };
$('lsExit').onclick = exitLesson;
function drawLesson(r) {
  lesson.jumped = false;
  let slope = null; if (r) { const a = Math.max(0, r.i - 5), b = Math.min(course.n - 1, r.i + 5); slope = (course.py[b] - course.py[a]) / (course.s[b] - course.s[a]) * 100 * (course.reverse ? -1 : 1); }
  lsPanel.draw(car, player, lesson.s, lesson.ph === 'b' ? lesson.s.hl : null, slope);
}

// ---------- ループ ----------
let acc = 0, last = performance.now();
let ghostSeen = false;
const ghostPos = new THREE.Vector3(), ghostQuat = new THREE.Quaternion();
// 滑っている時にカウンターに必要な切れ角（-1..1）。コントローラーなどの切れ角の制限をここまで広げる
const slideSteer = () => { const s = car.slideInfo(); return { k: player ? 0 : s.k, dir: s.dir / spec.maxSteer }; };
const steerQ = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), leanQ = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), leanV = new THREE.Vector3(), neonY = [0, 0, 0, 0];
let inpT = 0, fpsT = 0, fpsN = 0, wasAway = false;
// 入口の画面（v0.158）。閉じるまで音は出さず、触れた時に音をゆっくり大きくする
const gate = new Gate($('gate'), () => { sound.ctx?.resume().catch(() => {}); if (lesson) lessonSound(); sound.fadeIn(gate.quick ? 1.4 : 2.6); }); if (!gate.open) sound.veil = true;
const nav = new UiNav(input, () => (!gate.open ? { el: gate.el } : scenery.on ? { el: sceneEl, back: closeScene } : picker.opened ? { el: picker.el, picker } : mapper || layout?.editing ? null : lesson ? { el: $('lesson'), back: exitLesson } : paused ? { el: menu, back: () => openMenu(false) } : resultOpen() ? { el: resultEl, back: openScene } : !started ? (cryOpen() ? { el: cryEl, back: () => openCry(false) } : { el: $('title') }) : null));
const ridge = new Ridge($('title'), course, ta); document.fonts?.ready.then(() => { ridge.key = ''; ridge.draw(); });
syncTitle(); syncTitleReplay(); if (lessonRep) startLesson();
// iPhone の発熱を減らす（v0.64）：走っていない画面は1秒に約20回、走行中は60回まで（設定「画面のなめらかさ」で30回）。車の計算はいつも同じ細かさ
const EASY = 45, frameGap = () => (scenery.on ? 30 : !started || paused && !player || resultOpen() && !player || player && !player.playing && !lesson ? EASY : settings.fps30 ? 30 : 12);
let drawnAt = 0, drawnN = 0;
function frame(now) {
  if (TOUCH && now - last < frameGap()) { requestAnimationFrame(frame); return; }
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (mapper && !mapper.done()) { if (mapper.pollButton()) showMapperStep(); }

  // sdt = 車の世界で進める時間（ゴール後はゆっくり、結果の画面では 0）、wdt = 雨・雲・湯気などの景色の時間（景色を見ている間は動かす）
  const slowK = paceNow(dt), sdt = dt * slowK, still = resultOpen() && !player, wdt = scenery.on ? dt : sdt;
  const inp = input.poll(dt, car.speed, spec.steeringLockDeg, slideSteer());
  if (paused && (inpT -= dt) <= 0) { inpT = 0.25; const e = $('mInput'); if (e.offsetParent) e.textContent = input.describe(); }
  const inUi = nav.poll(dt); // 画面が開いている間は、選ぶ操作だけ受け付ける
  // クラッチペダルは、手動変速で、ペダルのある機器の時だけ使う（コントローラーやキーボードでは自動）
  car.autoClutch = settings.autoClutch || car.autoShift || !inp.hasClutch;
  car.input.clutch = inp.clutch;
  for (const ev of input.events) {
    if (lesson) { if (ev === 'menu') exitLesson(); continue; }
    if (layout.editing) { if (ev === 'menu') layout.cancel(); continue; }
    if (ev === 'menu' && !picker.opened && !mapper) { if (cryOpen()) openCry(false); else if (scenery.on) closeScene(); else if (resultOpen() && !paused) openScene(); else openMenu(!paused); }
    if (inUi || paused || mapper) continue;
    if (player) { if (ev === 'camera') setReplayView(RP_VIEWS[(RP_VIEWS.indexOf(rpView) + 1) % RP_VIEWS.length]); if (ev === 'reset' || ev === 'restart') endReplay(); continue; }
    if (ev === 'shiftUp' && !car.shiftUp()) needClutch();
    if (ev === 'shiftDown' && !car.shiftDown()) needClutch();
    if (ev === 'camera') { view = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]; settings.view = view; saveSettings(); }
    if (ev === 'smode') setS(!car.sMode);
    if (ev === 'reset') placeOnRoad();
    if (ev === 'restart') placeAtStart();
  }

  // 気温。タイヤの温度に使う
  car.ambient = AMBIENT; car.wet = false; // 天気・時刻でタイムが変わらないよう、いつも同じ
  // ゲーム画面から操作が外れた時（別のアプリや通知、Mac の PS ボタン＝Launchpad など）は
  // コントローラーの値が届かず止まったままになるので、アクセル等を離した扱いにする
  const away = document.hidden || !document.hasFocus();
  wasAway = away;
  if (player) {
    if (!paused && gate.open && !rpHold) player.step(sdt); // 入口の画面の間は、レクチャーを始めない
    lesson?.update();
    player.apply(car, Object.values(course.surfCache));
    $('rpSeek').value = String(Math.round((player.t - player.t0) / Math.max(1e-3, player.length) * 1000));
    $('rpTime').textContent = fmt(player.t);
    if (!player.playing) syncReplayBar();
    if (!lesson && !rpHold && player.t >= player.t1) endReplay(); // 最後まで見たら（止めたまま、つまみで終わりまで送った時も。v0.179）、結果の画面（走行中なら止めた所）へ
  } else if (started && !paused && !mapper && !still) {
    if (away) { car.input.steer = 0; car.input.throttle = 0; car.input.brake = 0.3; car.input.clutch = 0; car.input.handbrake = 0; }
    else { car.input.steer = inp.steer; car.input.throttle = inp.throttle; car.input.brake = inp.brake;
    car.input.clutch = inp.clutch; car.input.handbrake = inp.handbrake; }
    // Hシフター：入っているギアをそのまま使う（変わった時だけ変速の時間をとる）
    if (settings.hShifter && inp.device === 'wheel' && inp.hGear !== undefined && !away && inp.hGear !== car.gear) {
      if (!car.selectGear(inp.hGear) && (inp.hGear !== lastLever || inp.throttle > 0.2)) needClutch();
    }
    lastLever = inp.hGear;
    acc += sdt;
    const h = 1 / PHYS_HZ;
    let n = 0;
    while (acc >= h && n < 40) { car.step(h); acc -= h; n++; }
    // ブレーキが熱くなって効きが落ちたら知らせる（一度知らせたら、冷めるまで繰り返さない）
    { const g = Math.min(...car.brakeTemp.map((t) => brakeGrip(car.brakeKit, t))); if (g < 0.88 && !brakeHot) { brakeHot = true; ta.say('ブレーキが熱くなり、効きが落ちています', 3); } else if (g > 0.98) brakeHot = false; }
    if (n >= 40) acc = 0;
    if (car.speed > 1 && garage.drive(car.speed * sdt)) { showTicket($('ticketGet'), 1, garage.tickets); sound.chime(); }
  }
  let roadInfo = course.nearestRoad(car.pos.x, car.pos.z, roadHint, car.pos.y);
  if (car.startTemp && ta.state === 'ready' && car.speed < 1) car.resetTireTemps(); // スタート前に止まっている間は冷めない
  if (started && !paused && !player && ta.state === 'running') metF = progOf(roadInfo);
  if (started && !paused && !player && !mapper && !still && settings.autoReturn) {
    const back = autoRet.update(sdt, car, roadInfo);
    if (back !== null) { autoReturn(back); roadInfo = course.nearestRoad(car.pos.x, car.pos.z, roadHint, car.pos.y); }
  }
  if (cones) {
    if (player) cones.replay(lastPlayed && lastPlayed.hits, player.t);
    else if (started && !paused && !still) {
      const n = cones.update(sdt, car, ta.state === 'running' ? ta.time : null);
      for (let k = 0; k < n.all; k++) sound.knock(car.speed);
      if (n.own && course.pads) ta.addCone(n.own); // 街なかの案内のパイロンは、当たっても加算しない
      drift?.update(sdt, car, ta.state);
    }
  }
  if (wild && started && !paused && !player && !still) {
    const met = wild.update(sdt, car, roadInfo, ta.state === 'running' ? ta.time : null, sky.sunElev < -1, wildSky());
    if (met) { sound.knock(car.speed); ta.say(`${met}と接触しました。動物の飛び出しに注意`, 3); }
  }
  if (started && !paused && !player && !still) { ta.update(dt, car, roadInfo); recordStep(sdt, inp.steerWheelDeg !== undefined ? inp.steerWheelDeg : inp.steer * spec.steeringLockDeg); }
  // タイヤの滑りの様子（音・手ごたえで使う）。止めている間は鳴らさない
  car.feel = still || paused && !player || player && !player.playing ? STILL : tireFeel(car, sdt, car.feel);
  if (inp.device !== 'wheel') padRumble(input.pads().find((p) => !input.isWheel(p)), car.feel, now, ffb.enabled && started && !player && inp.device === 'pad' ? ffb.slip : 0);
  // ハンドルの手ごたえ
  if (input.pads().some((p) => input.isWheel(p))) { ffb.keep(now, input.wheelRange); $('ffbAsk').classList.toggle('on', ffb.needsAsk && !mapper && !player); } else $('ffbAsk').classList.remove('on');
  if (ffb.dev && inp.device === 'wheel' && player) ffb.setForce(0);
  else if (ffb.dev && inp.device === 'wheel') {
    const angle = (inp.steerWheelDeg || 0) / (input.wheelRange / 2);
    ffb.setForce(ffb.compute(car, angle, dt, !started || paused || still || away || !!mapper, spec.steeringLockDeg / (input.wheelRange / 2)));
  }

  // 車の見た目
  model.root.position.copy(car.pos); model.root.quaternion.copy(car.quat);
  car.wheels.forEach((w, i) => {
    const m = model.wheels[i];
    m.steerG.position.copy(w.center);
    steerQ.setFromAxisAngle(yAxis, -w.steer);
    m.steerG.quaternion.copy(car.quat).multiply(steerQ);
    if (spec.camX) { const [a, up] = leanOf(spec.camX, w.left, car.radius(w), (spec.tireWidth + (i > 1 ? spec.tireStagger || 0 : 0)) / 1000); m.steerG.quaternion.multiply(leanQ.setFromAxisAngle(zAxis, a)); m.steerG.position.addScaledVector(leanV.set(0, 1, 0).applyQuaternion(car.quat), up); } // 鬼キャンバー
    m.spinG.rotation.x = -w.rot;
  });
  const roofed = !scenery.on && !!roadInfo && (course.kind[roadInfo.i] === 2 || !!course.shed[roadInfo.i]);
  updateLights(paused && !player ? 0 : sdt, roofed);
  if (neon.q) { steerQ.copy(car.quat).invert(); car.wheels.forEach((w, i) => { neonY[i] = leanV.copy(w.center).sub(car.pos).applyQuaternion(steerQ).y - car.radius(w); }); neon.update(car.pos, car.quat, neonY, roofed ? Math.max(0.7, sky.darkness) : sky.darkness, now / 1000); }

  // ゴースト
  for (const g of Object.values(ghosts)) g.root.visible = false;
  ghostSeen = false;
  // CR-Y に挑戦：スタートの線で待っていて（開始画面でも見える）、リプレイにも映る
  const inRep = !!player && !lesson && !!rpCry, waiting = !player && cryOn() && ta.state === 'ready' && !!ta.rival, ref = inRep ? rpCry : ta.ref, gt = inRep ? player.t : waiting ? 0 : ta.time;
  if (ref && (inRep || rv() !== 'off') && (inRep || waiting || !player && started && ta.state === 'running') && ta.ghostAt(gt, ghostPos, ghostQuat, ref)) {
    const ai = !!ref.ai, G = ghostOf(ai ? 'crx' : null), lift = ai ? 0 : recordLift(spec, ref), ground = ai ? ref.h : spec.cgHeight;
    ghostSeen = true; G.root.visible = true;
    const v = G.last ? Math.hypot(ghostPos.x - G.last.x, ghostPos.z - G.last.z) : 0; G.last = ghostPos.clone();
    G.wheels.forEach((w, i) => { const R = (i > 1 && G.spec.tireRadiusR) || G.spec.tireRadius; w.steerG.position.y = R - ground; if (v < 5) w.spinG.rotation.x -= v / R; });
    // ゴーストの灯：記録に踏み方は無いので、減速の強さから制動灯を決める
    const dv = G.v === undefined || dt <= 0 ? 0 : (G.v - v / dt) / dt; G.v = dt > 0 ? v / dt : G.v; G.dec = (G.dec || 0) + (dv - (G.dec || 0)) * Math.min(1, dt * 8); G.stop = G.dec > (G.stop ? 1 : 2) ? 1 : 0; if (waiting) { G.stop = 1; G.v = undefined; G.dec = 0; } lightMats(G.mats, lit.on, G.stop); if (G.model.lamp.pop) G.model.lamp.pop.visible = lit.on > 0.5;
    G.root.position.copy(ghostPos).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(ghostQuat), lift); G.root.quaternion.copy(ghostQuat);
    if (ai) { const d = ghostPos.distanceTo(car.pos), end = Math.min(1, (ref.time - gt) / 0.6); G.fade(Math.max(0.02, end) * (waiting && !started ? 1 : inRep ? Math.max(0.3, Math.min(1, (d - 1) / 3)) : Math.max(0.3, Math.min(1, (d - 5) / 9)))); } // 重なっている時は前が見えるように、うすくする。ゴールの線では、ふっと消える
  }

  if (!started) updateTitleCamera(now);
  else if (lesson) { if (lesson.cam === 'side' || lesson.cam === 'above') { chaseInit = false; for (const l of model.lamps) l.visible = true; lessonCamera(camera, lesson.cam, car, course, roadInfo); } else { const v0 = view; view = lesson.cam; if (lesson.jumped) chaseInit = false; updateCamera(dt); view = v0; } }
  else if (player) updateReplayCamera(sdt, roadInfo ? roadInfo.s : 0);
  else if (!still) updateCamera(sdt); // 結果の画面では、止まった時のまま
  if (picker.opened) { if (!pickCam) { pickCam = true; drawnAt = 0; } pickerCamera(); } else { if (pickCam) { pickCam = false; drawnAt = 0; } if (scenery.on) scenery.update(dt, camera); else if (still) updateCamera(0); } // 閉じたらすぐに元の景色へ
  if (window.__game.freeCam) { const f = window.__game.freeCam; camera.position.set(car.pos.x + f[0], car.pos.y + f[1], car.pos.z + f[2]); camera.up.set(0, 1, 0); camera.lookAt(car.pos); camera.fov = 60; camera.updateProjectionMatrix(); }
  if (!paused || player) sky.time = clockAt(sky, skySt, skySec());
  const focus = scenery.on ? scenery.focus : car.pos;
  sky.update(paused ? 0 : wdt, focus, course, camera.position, car.vel, roofed);
  roadwork?.update(paused && !player ? 0 : wdt, camera.position, sky.darkness);
  hwyNight.update(sky.darkness);
  highSnow.update(sky.season, camera.position);
  steam.update(paused && !player ? 0 : wdt, camera.position, sky.darkness, renderer.domElement.height / 2, !!sky.mist);
  moments?.update(paused && !player ? 0 : wdt, skySt?.show, sky.darkness, sky.weather === 'clear', sky.time, camera, roofed, started && !paused && !player ? (t, k) => sound.boom(t, k) : null);
  sights?.update({ dt: paused && !player ? 0 : wdt, sec: skySec(), sky, cam: camera, car: car.pos, roofed, work: skySt?.show?.work && course.workSpots?.length ? skySt.show.work.n % course.workSpots.length : undefined, H: renderer.domElement.height / 2, boom: started && !paused && !player ? (t, k) => sound.boom(t, k) : null, ex: moments, meet: started && !paused && !player ? onMeet : null });
  if (settings.echo !== false && now - aroundAt > 100) { // 1秒に10回だけ調べる
    aroundAt = now; const f = aroundF.set(0, 0, -1).applyQuaternion(car.quat);
    around = surround(course, roadInfo, car.pos.x, car.pos.z, f.x, f.z);
  }
  if (!player || lesson) ear = null;
  // メニュー（開始・選択・設定の画面）では、環境音と、カメラが車に近い時のアイドリングだけを鳴らす（v0.157、yas）
  const menuOn = !player && !lesson && (!started || paused || still); sound.rest(document.hidden);
  sound.slow = still ? 1 : slowK; sound.listen(ear, dt); ambientStep(dt, menuOn, roofed);
  if (menuOn) sound.idle(car, still ? 99 : camera.position.distanceTo(car.pos), roofed ? 'clear' : sky.weather, around, dt, started && !scenery.on ? pauseVol() : 1); // 結果の画面では世界が止まるので、車の音も止める
  else sound.update(car, lesson ? (lesson.cam === 'bonnet' ? 'bonnet' : 'chase') : player ? (rpView === 'bonnet' || (rpView === 'mix' && shotNow?.kind === 'bonnet') ? 'bonnet' : 'chase') : view, roofed ? 'clear' : sky.weather, around, paused && !player ? 0 : sdt, !player);
  if (lesson) drawLesson(roadInfo); else updateHud(roadInfo);
  if (!TOUCH || !paused && (!still || scenery.on) || player || now - drawnAt > 500) { // 設定の画面を開いている間、後ろの景色は1秒に2回だけ描く
    drawnAt = now;
    cones?.pack(camera.position);
    if (player && !lesson) trackFx?.update(player, spec); else trackFx?.hide();
    carFxStep(sdt);
    if (wild) { wild.winter = skySt.season === 'winter'; wild.draw(player ? lastPlayed?.wild || [] : wild.list, player ? player.t : wild.t, camera.position); }
    if (player) rareFx.hide(); else if (!paused) rareFx.update(sdt, camera.position);
    if (flora) { flora.setSeason(skySt?.season || 'summer', skySt?.flora); flora.update(camera.position, dt, started && !paused && !player && !still ? car.pos : null, onMeet, sky.darkness); }
    const dim = 0.35 + 0.65 * Math.min(1, Math.max(0, (6 - sky.sunElev) / 8)); flares.update(model.root, camera.position, model.lamp.front, model.lamp.rear, lampColor, lit.on * dim, Math.max(lit.on * 0.16, lit.stop * 0.75) * dim);
    course.updateDetail(camera.position, sky.fog.far, Math.max(1, 0.577 / Math.tan(camera.fov * Math.PI / 360)), focus);
    renderer.render(scene, camera);
  }

  if (!gate.set && ++drawnN > 4) gate.ready();
  fpsT += dt; fpsN++;
  if (fpsT > 1) { $('fps').textContent = `${fpsN} fps`; fpsT = 0; fpsN = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// 開始画面から音を用意しておく。Chrome も iPhone も、画面に1回触れるまでは鳴らさせないので、その時に鳴り始める
if (!LESSON) sound.start(engineLayout()).then(() => { applyEngineSound(); if (sound.ctx.state !== 'running') sound.revive(); }).catch((e) => console.warn('音が出せません', e));
// 確認用
window.__game = { recorder, get paused() { return paused; }, get skySt() { return skySt; }, scenery, openScene, get slowK() { return paceNow(0); }, get ghostSeen() { return ghostSeen; }, ghostPos, Director, get director() { return directors[rpView]; }, get shot() { return shotNow; }, setReplayView,  get trackFx() { return trackFx; }, carFx, sights, rareFx, meet: onMeet, meetAt: (id, f) => { metF = f; onMeet(id); }, allIds: ALL.map((s) => s.id), meter: lens, pace, layout, flora, TrackCams, model, lit, headL, ffb, showTicket: (n = 1) => { showTicket($('ticketGet'), n, garage.tickets); sound.chime(); }, setSky: (st) => { if (typeof st.mist === 'string') { const y = course.data.pts.map((p) => p[2]); st.mist = (st.mist === 'valley' ? valleyMist : mountainFog)(Math.min(...y), Math.max(...y)); } newSky(st); }, newSky, get skySt() { return skySt; }, garage, cones, drift, wild, startReplay, showResult, get mode() { return { started, paused, result: resultOpen() }; }, recorder, get lastRep() { return lastRep; }, get player() { return player; }, get lesson() { return lesson; }, car, course, sky, get ta() { return ta; }, input, moments, roadwork, camera, setView: (v) => (view = v), renderer, scene, sound };
