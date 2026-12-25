# 信州ドライブシミュレーター（旧称 長野最速伝説・峠タイムアタック、リポジトリ名 touge）技術メモ

実在の道（国土地理院データ）を走るドライブシミュレーター。オーナー yas 用。プログラマーではないので説明は短く平易に。

## 方針（オーナー決定）
- 見た目はシンプル（面ごとの単色・ローポリ）。光・影・時刻・天気で風景を変える。
- 挙動はできる限り実車に近く（タイヤ・サスペンション・路面）。
- 一人で走って時間を測るだけ。ライバル・賞金は無し。
- **言葉づかい（yas 2026-12-23）**: 公道での危険運転を助長しないよう、画面・説明文に「タイムアタック・ドリフト・最速・攻める・レース」などを使わない。公道のコース=「ドライブコース」、群サイ・エムウェーブ=「練習コース」（main.js kindOf）。ドリフト練習→車両コントロール練習、ドリフト角→横滑り角。開始画面に安全運転の注意書き（#tNote）。タイム・ベストとの差・ゴーストは公道でも今まで通り表示（yas）。コードの中の名前（timeattack.js など）と記録のキーはそのまま
- 群サイAコースは v0.41 で削除（yas、B だけ）。作り直す時は git の履歴の data/gunsai_a.json。garage.js が開放済みならチケットを1枚返す
- 遊ぶ環境: Mac の Chrome + Logitech G29（iPad 対応は不要）。PS4 コントローラー・キーボードも可。
- 視点: ボンネット / 後ろから（v0.73、yas 2026-12-25「運転席視点廃止」。下の項に「運転席」「3人称」とあるのは前の版の話。保存が 'cockpit' なら bonnet に読み替え、室内の形は model.js から削除）。後ろのカメラは車の後ろの端から約2.8m（yas「もっと近く」、値は [推]）。遅れるのは向きと上下だけ（前は位置ごと遅れて、100km/h で 4.6m 余分に離れていた）
- 遊ぶブラウザは Chrome のみ（Safari は入力が止まる・ハンコン非対応）。
- iPhone は「試す用」（yas 2026-12-20）: js/touch.js の画面操作。ペダルは指を上に滑らせるほど強く、ハンドルは傾き／なぞる（メニュー、settings.touchSteer・tiltFlip）。main.js の TOUCH（指で操作する端末、または ?touch=1）で、変速は自動・画面の細かさ1・影1024・course.lowDetail（木 0.3倍）。確認は tools/shot_iphone.mjs。初期は「なぞる」（settings.touchVer=2 で一度だけ切り替え）。ハンドルは中央に遊び（傾き ±3.4°、なぞる 8%）と中央がゆるやかな曲がり方（shape）。全画面ボタン（toggleFullscreen、iPhone の Safari は非対応なので「ホーム画面に追加」の案内。manifest.json は display fullscreen）
- 駆動方式はメニューの切り替え式（実車は後で1台ずつ追加）。
- エンジン音: 直3・直4・直6・V6・水平対向4・水平対向6・V8 を合成で作る（録音素材は使わない）。
- 車は実車の公表値を元に。推定値はコードに [推] と書く。

- 画面に出す車名は実車名（v0.20.0 で架空名にしたが、yas の希望で v0.20.1 で元に戻した、2026-12-22）。js/car/info.js と spec.name。id を変えるとベスト記録が消える
- 順走・逆走（全コース、settings.reverse）: 道のデータ・凹凸・景色は共通で、course.setReverse(rev) がスタート・ゴール・助走位置（lineStart / lineFinish / spawnIdx）と距離（runS）、向き（runYawAt）だけを逆にする。計測・進み具合・リプレイのカメラは必ず runS を通す。記録のキーは「データの向き」で決まり、データと逆向きは id に -rev が付く。main.js の COURSES の flip:true は「データの逆向きを順走とする」印（群サイB、yas 指定）。flip のコースは順走の記録に -rev が付く

## 構成（ビルドなし、素の ES モジュール）
- index.html / css/style.css
- vendor/three.module.js, three.core.js（three.js r187）
- js/main.js … 全体のまとめ、視点、メニュー、ループ（物理 500Hz 固定刻み）
- js/car/specs.js … 車の諸元（EP3 シビックタイプR、公式資料を細かく反映）
- js/car/cars.js … 車の一覧 CARS（EP3・EK9・SG9・ZN8・ジュリア Ti・ER34 ＋ cars12.js の12台）。推定の関数は js/car/make.js（make）。js/car/cars12.js … 2026-12-21 追加の12台（NSX NA1・GR スープラ・ロードスター NC・A45 S・スイフトスポーツ ZC31S・CX-5 KF ディーゼル・ヴェゼル e:HEV・プロボックス・ミラトコット・アルファード 40・サンバートラック TT2・キャンター ダンプ）。主な値は公表値（出典は /mnt/project-files/レースゲーム/車両諸元_12台_v0.19.csv、変速比などに [推] が残る車は js/car/info.js の check に書く）、CVT・ハイブリッドは段のある自動変速で近似 [推]。profile/glass は glb から取り出した（glass[0]=前窓の根元、glass[1]=前窓の上端）。ほかの5台は yas がほかの AI で集めた表（出典URLなし、yas 了承）＋足りない値を関数で推定（トルク曲線は最大トルクと最高出力から、足回りは揺れの速さ Hz から、慣性・切れ角・ブレーキは EP3 に合わせた式）。車はメニューで選び、ページを読み直す
- js/car/cars5.js … 2026-12-23 追加の5台（v0.42、v0.43 で写真と見比べて直した。yas: CX-60 XD 2WD・ヤリス Z 1.5 6MT・E36 M3 クーペ 3.2・レガシィ B4 3.0R 5AT（yas 2026-12-23「ワゴンではなくセダンのB4」。id は記録と開放を残すため legacy_bpe のまま、実車は BLE・2006年）・アルト ターボRS 5AGS。グレードは Claude が選んだ）。出典は /mnt/project-files/レースゲーム/車両諸元_5台_v0.43.csv。形は yas の写真各2枚（車モデル資料/<id>/、公開しない）に合わせた。写真なしで作る車は cars.py の NOPHOTO に入れ、写真が来たら外す。RIMS の lip = ふちだけ別の色。水平対向6気筒の音 b6 を追加、spec.shiftTime = 上の段への変速で駆動が途切れる時間（アルトの AGS 0.3s [推]）。レガシィの 100-0km/h は 38.6m（v0.42 のワゴンは約44m だった。車高・重心・重さを B4 の値にしたら縮んだ。ばらつきの原因は未調査）。車を足したら test_picker に加えて選択画面のいちばん下まで目で見る（18台を越えたら行が縮んで字が切れた → .pkList の grid-auto-rows）
- js/car/cars6.js … 2026-12-23 追加の5台（v0.45、yas: スカイライン 400R〔V37型の RV37 と読んだ〕・パジェロエボリューション V55W 5MT・プレリュード BF1・キザシ RE91S 2WD・エリーゼ 111R。グレードは Claude が選んだ）、計28台。出典は /mnt/project-files/レースゲーム/車両諸元_5台_v0.45.csv。プレリュードはモーターの出力＋8段で近似、キザシの CVT は7段で近似。形と色は v0.46 で yas の写真各2枚（車モデル資料/<id>/、公開しない）に合わせた。真横は [推]。会社の印は丸だけ。パジェロは重心が高く、グリップの高いタイヤでは転ぶことがある（test_setup の転倒の欄）
- CR-X SiR（EF8、id は crx_ef8、v0.49、yas 2026-12-24「黒いCR-X」。グレードは Claude が選んだ）: 計29台。諸元は cars6.js の最後、出典は /mnt/project-files/レースゲーム/車両諸元_CR-X_v0.49.csv。形は v0.50 で yas の写真5枚（車モデル資料/crx_ef8/、公開しない）に合わせた。乗れる車は写真の赤、AI のゴーストだけ黒（rival.js の color）
- js/car/vehicle.js … 車の物理（自作）。ターボ（spec.turbo: naFrac・spoolStart/Full・lag、boost 0〜1、blowoff）、LSD の種類（helical/torsen/viscous/mechanical/open: bias・preload・visc）、AWD の配分 spec.awd、トラクションコントロール spec.tcs、AT（spec.automatic: 発進回転を高めに・変速 0.06s）。剛体 + 4輪バネ下 + 緩和長つきタイヤ（Pacejka 形）+ クラッチ/変速/ヘリカルLSD/ABS。駆動方式 LAYOUTS（FF/FR/MR/RR/AWD、前輪荷重比も変える。AWD はセンターデフ 40:60）。steerFeel = ハンドルの手ごたえ
  - クラッチペダル（v0.55、yas 2026-12-24。設定「クラッチ」=「ペダルを使う」、手動変速、ペダルのある機器の時だけ。それ以外は car.autoClutch = true で前と同じ）: CLUTCH = open 0.55（ここより踏むと完全に切れる）・full 0.1（ここまで戻すと完全につながる）・shift 0.65（ここより踏んでいればギアが入る）[推]。踏まずに入れるとニュートラルのままで案内が出る（抜くのはいつでも可）。踏んだまま入れると回転は合わせない（前は変速した瞬間に、クラッチに関係なく次のギアの回転へ合わせる処理が働いていた）。自動クラッチの計算は変えていないので AI の走りは作り直し不要。確認は `node tools/test_clutch.mjs`、`node tools/test_clutch_ui.mjs [画像.png]`
  - 自動変速の「人の操作の間」（v0.75、yas 2026-12-25「ATの時シフトチェンジに人間味が欲しい」。時間はすべて [推]）: MT の車を自動変速で走らせる時（handShift = autoShift かつ spec.automatic でない）だけ、startHand / stepHand で out クラッチを切る → lever シフトを動かす（真ん中で段が変わる）→ join つなぐ、の順に進む。全開 0.41秒・軽いアクセル 約0.5秒・ブレーキ中に下げる 0.38秒（前は 0.12秒）。回転は次の段に合わせてからつなぐ。駆動輪の空転で回転だけ高い時は段を上げない（early）。AT・CVT・DCT・AGS の車と、手動変速（AI の走りも autoShift = false）は前とまったく同じ＝AI の作り直し不要。car.handCut = アクセルを戻している間（音・リプレイの21番の値 2）。0-100km/h は約0.2〜0.4秒、コースは約0.4〜1秒遅くなる。確認は `node tools/test_hand_shift.mjs`
- js/car/tires.js … タイヤの種類（コンフォート/スポーツラジアル/スポーツ）・幅・温度・キャンバーによるグリップの倍率（すべて [推]）
- js/car/model.js … 車の3Dモデル。models/<id>.glb（yas が別のAIで作った6台、原点=ホイールベース中央の地面・前-Z、材質名 body/glass/dark/lamp_front/lamp_rear、タイヤ無し）を読み込んで外形を差し替える。無い時は横からの輪郭を押し出した形。室内（運転席視点）は輪郭の窓の点から作る
- 車の形の作り直し（v0.26、yas 2026-12-22「A案」= 図面・写真から Claude が1台ずつ専用の形を作る。面の数は増やしてよい）: tools/car/carmesh.py（道具）＋車ごとの tools/car/<id>.py（数字）→ models/<id>.glb。EP3 が見本（約7,100面）。資料は /mnt/project-files/レースゲーム/車モデル資料/<id>/。手順: ①図・写真から px を読み mm に直す（全長・全幅・全高・軸距で合わせる）②列×線の格子 P を書く ③paint で窓・ライトなどを切り分ける ④`cd tools/car && python3 ep3.py /tmp/x.glb` → `node tools/car/shot_car.mjs ep3 /tmp/n /tmp/x.glb`（要 http.server 8123）⑤overlay.py で図と重ねる ⑥models/ に置き make_thumbs。材質名 body・glass・dark・lamp_front・lamp_rear 以外（trim・lens・amber・red・metal）は glb の色のまま。片側だけの部品は札 'right' / 'left'。ホイールは js/car/wheel.js、spec.rim = { spokes, color, width, double }（無い車は前の簡単な形）
- EK9 は v0.28 で写真3枚（車モデル資料/ek9/、CC0）と見比べて直した。残り16台は v0.29 で yas が Google の AI に集めてもらった写真（車モデル資料/<id>/、撮影者・権利不明なので見比べる資料としてだけ使い、ゲームや repo に入れない）と見比べて cars.py を直した。横の形は写真2枚からの [推]。図面サイト2つは robots.txt で AI を拒否、ウィキメディアも自動取得を断るので、写真は yas からもらう。ナンバー板は材質 plate（白、文字なし）
- EP3 以外の17台（v0.27）: tools/car/shape.py（数字から車体を組み立てる Car。箱形 = tail 9点、段つき = rtop/rbase と tail 8点）＋ tools/car/cars.py（1台 = 1つの関数の数字。寸法は公表値、形は写真なしで特徴から [推]。写真が来たらここの数字を直す）。作り直し: `cd tools/car && python3 cars.py <id> /tmp/gl` → `node tools/car/shots.mjs /tmp/gl <保存先> <id>` で見る → models/ に置く → 全車を作った後 `python3 cars.py looks ../../js/car/looks.js`（視点の位置とホイール RIMS の表。cars.js が諸元に上書きする）→ make_thumbs → test_picker。AF（前の張り出し）は諸元の frontOverhang とそろえる
- 重心の高さ（v0.30、yas「直してOK」）: 車体の原点 = 重心。vehicle.js setHardpoints() が、停車時に原点が地面から spec.cgHeight になるよう取付点の高さを決める（v0.29 までは全車ほぼ同じ 0.43〜0.55m）。見た目も groundY = -spec.cgHeight。確認は `node tools/test_height.mjs`。記録（リプレイ・ゴースト）には h = cgHeight を入れ、h の無い古い記録は model.js recordLift で高さを合わせる。cgHeight は全車 [推]。キャンターは後輪2本ずつの支えを dualR で足し、約0.7G で転ぶ（国内の基準の最大安定傾斜角35°＝約0.7G とおおよそ同じ、基準値は記憶による）。低速の揺れ止め（low）は前後＋横の速さで消す（前後だけだと真横に滑った時に転ぶ誤りがあった）
- タイヤの始まりの温度（v0.32、yas）: 群サイ（course.circuit）は car.startTemp = 50℃、ほかは気温＋10℃。スタート前に止まっている間は冷めない。走行中に道へ戻した時は温度を保つ（place の keepTemps）
- ディーゼル音（v0.32、すべて [推]）: exhaust.diesel（CX-5 0.6・キャンター 1）。engine-worklet.js の KNOCK＝燃焼の衝撃で鳴る3つの高さ。予備と本番の2回の衝撃、1回ごとに強さがばらつく。排気音は少し小さくする
- 描く量（v0.32、iPhone の長いコースで約38FPS だった）: 木と地形を区画に分け（buildTrees の treeCells、splitMesh）、画面に入る区画だけ描く。カメラから treeNear（iPhone 150m・PC 450m）より遠い木は簡単な形・影なし。切り替えは course.updateDetail（毎コマ）。木の本数・地形・建物は減らしていない。戸隠で面の数 iPhone 343万→80万、PC 730万→94万。確認は `node tools/draw_load.mjs 8123 togakushi x`
- iPhone の画質は細かさ1のまま（v0.33.0 で画質の設定を足したが、yas の希望で v0.33.1 で元に戻した、2026-12-22）
- iPhone の画面の配置（v0.32、yas）: 上の左からタイム（0.45倍）・全体マップ #minimap、下の真ん中（ハンドルとブレーキの間）にタイヤと G・車のまわりのマップ #minimapNear。PC は #minimap 1枚に両方
- iPhone のリプレイ（v0.36.1、yas「操作を上に移して視界確保」）: #replayBar を画面のいちばん上に細く1列（高さ34px）。リプレイ中は左上のタイム・時刻などの行・fps・メニューのボタンを消し、マップ・高低図・メーターはその下（css の body.touchmode.replaying）。PC は前のまま
- 滑った後の立て直し（v0.31、yas「グリップが戻るまで妙に長い」）: ①ffb.js は後輪が流れている間（vehicle.js slideInfo の k）、中央ではなく前輪の進む向きの半分へ戻す力にする（前は中央へ戻す力がカウンターの邪魔をしていた）②input.js widen = コントローラー・キーボード・iPhone の速度による切れ角の制限を、カウンターの向きだけ必要な角度まで広げる ③限界を越えた横滑りの落ち込みを小さく（vehicle.js 0.6）④熱くなりすぎた表面は数秒で冷め、熱ダレも半分（tires.js hotLoss・下限0.8）。限界までの感触は変えていない。すべて [推]。確認は `node tools/test_slide.mjs [タイヤ温度]`
- 車の設定（v0.39、yas 2026-12-23、数値はすべて [推] = Claude が決めた）:
  - タイヤの幅は純正と1サイズ上・下だけ（10mm。settings.tireWidth = down/auto/up、tires.js widthFor、純正の幅は spec.stockTireWidth）。外径は変えない。種類に flagship（最上位、mu 1.23、適温85℃、冷えていると落ちが大きい）を追加
  - サスペンション settings.susp = stock/sport。js/car/suspension.js SUSPENSIONS が車ごとの純正の値に倍率（ばね1.4・スタビ1.25・減衰1.3/1.35、車高と重心 -20mm）。停車時の縮みがそろうよう初期荷重を減らす。vehicle.js setSuspension()。見た目は純正の重心の高さ stockCgHeight で作るので、車体だけ下がる
  - マフラー settings.muffler = stock/sport/straight。engine-worklet.js MUFFLERS が車ごとの排気系に、タイコの量・管の太さ・響きの高さ・音量の倍率を掛ける。つまみ（タイコ・高さ）は v0.40 で削除
  - 記録は設定ごとに分けていない（車・駆動方式ごと）。確認は `node tools/test_setup.mjs [0〜2]`（全車、3つに分けて同時に走らせる）、`node tools/test_setup_ui.mjs /tmp/x [phone]`（PART=0 と PART=1 を同時に走らせると早い）、`node tools/test_exhaust.mjs`、test_real.js は TIRE=flagship SUSP=sport を付けられる
- 走りのパーツの追加（v0.62、yas 2026-12-24「全部入れよう」。数値はすべて [推]）: 設定のタブ「パーツ」。1つにつきりんごチケット1枚、車ごと
  - js/car/driveparts.js（vehicle.js setParts(fit)。タイヤの幅が変わるので setTire の前に呼ぶ）: lsd（機械式）・gear（final = 最終減速比1.1倍、cross = 段の間を詰める＋1.1倍、AT は final だけ）・flywheel（慣性 0.72倍）・brake・steer（切れ角1.3倍、上限0.9rad。画面では「ドリフト」と書かず「切れ角アップ」）・aero（sport / gt）・wide（オーバーフェンダー: タイヤ +20mm、左右の間隔は v0.74 から車ごと = 下の行）。boost（ターボ車だけ）は engineparts.js の KIT。付けられない車には partFits で出さない（トラック2台はエアロなし）
  - オーバーフェンダーのツライチ（v0.74、yas 2026-12-25「ホイールがフェンダーとツライチに」）: fitTrack() が、今のタイヤの幅でタイヤの外側の面がフェンダーの縁の 3mm 内側に来るトレッドにする（前は全車 +50mm、今は +50〜140mm）。見た目の車輪も物理の取り付け点 hp に置くので両方いつも同じ。縁の位置の表 js/car/widefit.js は `node tools/make_widefit.mjs`（要 http.server 8123）が3Dモデルから作る。**車を足した時・形を直した時は作り直す**。表に無い車はトレッドが変わらない。確かめるだけは末尾に check。キャンターの後輪だけは荷台の下で上限（片側95mm）まで。限界の横G（80km/h、キャンター以外の平均）は純正比 +4.1% → +4.7%。純正の車と AI は変わらない。ホイールを外へ出した時のハンドルの取られ・ばねの効きの変化は計算に入れていない
  - 空気の上下の力: spec.clA = [前, 後]（m²、正 = 押しつける）。**純正の車にも入れた**（yas）。普通の車は少し浮く（STOCK_CLA、車ごと）ので、v0.61 までより高速の限界がわずかに低い
  - ブレーキの熱: car.brakeTemp（4輪）、純正は450℃から効きが落ち 800℃で6割。弱ると画面に案内。道に戻しても冷めない、スタートからやり直すと冷める
  - 切れ角アップの時、ハンドルを回す角度の上限は同じ（切れが速くなる）。コントローラー・キーボード・iPhone は速い時の切れ角が純正と同じになるように抑える（input.js steerK）
  - 見た目: js/car/bodykit.js が、車体の面に線を当てて形に沿った板・羽・フェンダーを作る（車ごとの数字は無い）。model.setKit()
  - AI の CR-X はこれらを付けていない。確認は `node tools/test_drive_parts.mjs [0〜2]`、`node tools/test_setup_ui.mjs`、`node tools/shot_kit.mjs x.png ep3,zn8 gt`
- チケットと開放（画面での名前は「りんごチケット」、yas 2026-12-23、v0.41.1。v0.40 で追加）: js/game/garage.js。5km（v0.54、yas 2026-12-24。前は10km）走るごとに1枚。数え方は「総距離÷5km−使った枚数」なので、前に走った分も5kmごとに数え直される。もらった時は js/ui/ticket.js のマーク（SVG）がタイムの下に3.6秒出て、小さな音 sound.chime()（全車共通、走った距離は main.js の物理ループで足す）。車・コース・パーツ（タイヤの種類・サスペンション・マフラー・ECU・吸気・軽量化の、純正以外の選択肢1つ）を1枚で開放。パーツの開放と付けている物（fit）は車ごと。保存は localStorage touge.garage（ブラウザごと）。Claude が決めた点: 初めから使えるのは EP3・浅川ループラインと、更新した時に選んでいた車・コース、コンフォートタイヤとタイヤの幅は無料、エムウェーブも1種目1枚。選んだだけでは使わず、ボタンを押して開放（車・コースは2回押し）
  - デベロッパーモード（v0.44、yas 2026-12-23「パスワードでチケット不要に。俺が試す用」）: 設定「車」のいちばん下。garage.dev = true の間は has / hasPart が全部 true。開放の記録とチケットは変えず、終わると元に戻る（開放していない車・コースを使っていたら EP3・浅川へ）。localStorage touge.dev、ブラウザごと。repo にはハッシュだけ（garage.js DEV_HASH、変える時は新しいパスワードの SHA-256 に）。公開リポジトリで4桁なので、本気で調べれば破れる＝遊びの鍵。確認は `PW=… node tools/test_dev.mjs /tmp/x [phone]`
  - 軽量化（v0.51、yas 2026-12-24）: パーツ weight = stock / light。車両重量の8%・最大100kg を減らす [推]（suspension.js weightCut、vehicle.js setWeight）。車体だけ軽くなり慣性も同じ割合で減る。重心の高さ・前後の配分・車高は変えない（足回りの初期荷重で合わせる）。純正の重さは spec.stockMass。確認は `node tools/test_weight.mjs [0〜2]`
  - 出力の変化は js/car/engineparts.js（低回転・高回転の倍率、ターボは立ち上がりも、数値はすべて [推]）。キャンバーの任意調整とタイコ・高さのつまみは削除し、スポーツ足に角度（前 -1.5°・後 -0.8° を純正に足す [推]）を含めた。G センサーは体が押される向き（ブレーキ＝上、右旋回＝左）
  - 同時に直した誤り: クラッチの伝える力が全車 450Nm で、500Nm の車（スープラ・A45 S）が加速中ずっと滑っていた → 最大トルクの1.3倍。自動変速が続けて何段も上がることがあった → 駆動輪の回転も見る
  - 確認は `node tools/test_garage.mjs`、`test_picker.mjs`、`test_setup_ui.mjs`。**画面の試験で車・コースを選ぶ時は tools/garage_open.mjs の openAll で全部開放してから**。記録（ベスト）はパーツごとに分けていない
- セーブデータの保護（v0.63、yas 2026-12-24「セーブデータ消えないようにする仕組みが欲しい」）: js/game/save.js。設定のタブ「記録」（data-tab="save"）
  - localStorage は 5MB まで。長いコースのベストのゴースト（1本 約250KB）が約20本で一杯になり、記録もチケットも保存できなくなる作りだった → ゴーストだけ IndexedDB 'touge-save'/'ghosts' へ（ベストの日時 date が同じ物だけを組にする。前の版の分は起動時に移す）。ta.best.ghost は attachGhost で後から付くので、無い瞬間がある
  - initSave()（main.js の最初、設定を読む前）: localStorage だけが消えていたら控えから自動で戻す → ゴーストを移す → 1日1つ・7日分の控え 'snaps' を作る。具合が悪くても4秒で先へ進む
  - ファイル: 手で保存・読み込み、Mac の Chrome は選んだフォルダーへゴールのたびに自動保存（AutoFile）。同じ名前のファイルに今より長く走った記録があれば _old_ の名前で残す。リプレイと touge.dev は入れない。ファイル名は半角（日本語だと環境により失敗した）
  - 新しく localStorage に物を足す時は、キーを touge. で始めれば自動で控えとファイルに入る。値に < を入れない（読み込みの検査で断る）
  - 確認は `node tools/test_save.mjs /tmp/x [phone]`
- vendor/addons/ … three.js の GLTFLoader と依存ファイル（r187）
- js/world/course.js … コースデータ → 地面の高さ・路面・橋/トンネル・見た目
- js/world/roadside.js … 道ばたの物（ガードレール・視線誘導標・擁壁・標識・トンネル照明・電柱と電線）の配置と見た目、路面などの模様（canvas で作る）
- js/world/testcourse.js … 試験コース（data/course.json が無い時）
- js/world/sky.js … 太陽の位置（長野の緯度）、空の色、霧、雨・雪
- js/input.js … G29（割り当て画面で軸・ボタン・Hシフターの各ギアを覚える）、PS4、キーボード
  - 入力の守り（v0.25.2）: つながった時から倒れた・押されたままの軸とボタンは、一度離した状態を見るまで使わない（guard / view、設定の「操作」に出る値の ※ が使っていない印）。G29 の十字キーは軸9、hatDir が 2/7 刻みの値だけを方向と読む（0 は離した状態）。機器は最後に動かした物を使う（キーボードにも切り替わる）。割り当ては機器名と軸の数（map.pad）が違えばやり直し。確認は `node tools/test_input.mjs`
- js/ffb.js … G29 フォースフィードバック（WebHID、lg4ff 方式の7バイト命令。一定の力を毎フレーム送る。実機未確認の部分は [推]）
  - つなぎ直し（v0.54.1）: keep() が毎コマ呼ばれ、つながっていなければ許可済みの機器を2.5秒ごとに探す（抜き差し・送信4回連続失敗の後も戻る）。許可が無い時は画面に #ffbAsk「ハンドルの手ごたえが切れています」を出す。Chrome の許可画面はマウスかキーボードの操作からしか出せず、ハンコンのボタンで「スタート」を押すと出ない（前はここで黙って切れたままだった）。確認は `node tools/test_ffb_ui.mjs [画像.png]`（にせの機器）
  - 窓口の選び方（v0.54.2、yas「操作はできるが手ごたえが返らない」の原因。直した後、yas の実機で手ごたえが戻った）: G29 は同じ名前の HID が2つ見える。力は出力番号 0（7バイト）の方へ送る。番号 0x10・0x11・0x12（6・19バイト）は設定用（HID++）で、送ると成功するのに何も起きない。並び順は起動ごとに変わりうるので pickForce() で選ぶ。状態の表示の ● が使っている窓口
  - 路面の振動（v0.54.3、yas「沈下とかの振動の手ごたえもう少し抑えて」）: 沈下・段差の突き上げ（左右前輪の荷重差の急変）に ffb.road を掛ける。初期 0.4、1 = 前と同じ。設定「操作」の「路面の振動の強さ」#mFfbRoad。確認は `node tools/test_ffb_road.mjs <コース> [比べる前の ffb.js]`（速い揺れとカーブの重さを分けて測る）
  - 雨の音は v0.54.1 で約3割、水はねは約半分に下げた（sound.js rainG・splashG、yas）
- js/audio/engine-worklet.js … エンジン音の合成（点火間隔 + 排気の響き）。排気系 EXHAUST_DEFAULTS（エキマニの長さの差・集合形式・管の長さと太さ・中間/リアのタイコ・マフラー本数と位置）、車ごとは specs.js の exhaust で上書き。純正相当（タイコの量 M≈0.86）で以前と同じ音になるよう差分で効かせる
- js/audio/sound.js … エンジン（3人称はマフラー位置で左右に振る）・スキール・ロードノイズ（ゴー・こもり・トレッドのシャー・水はね・継ぎ目のゴトン）・風（ゴーッ＋車内の風切り音）・雨の音
- 音の反響とバブリング（v0.56、yas 2026-12-24「iPhone のこともあるから重くならないように」。数値はすべて [推]）
  - 反響: js/audio/surround.js。surround() が今の場所（トンネル・洞門・スノーシェッド・擁壁・塀・建物・山の斜面・林）から響きの強さ・長さ・左右の返りを決め（main.js から1秒に10回）、Echo が音にする。重いたたみ込みは使わず、遅れ4本＋左右の返り2本だけ。車外の音（エンジン・スキール・ブローオフ）= sound.js の outside だけを響かせる。エムウェーブは反響なし。設定「音」#mEcho
  - バブリング: engine-worklet.js の hot（踏んで回すとたまり、戻すと約1秒で冷める）と pops。量は engineparts.js popAmount（純正 0・スポーツ 0.5・直管 1、ターボと ECU は各 1.25倍）、車ごとは exhaust.pop / popStock（A45 S は純正でも少し鳴る）。ディーゼルとハイブリッド2台は鳴らない。設定「音」#mBubble
  - エンジン音の計算は、毎回の exp を掛け算に変えて約3割軽くした（音は同じ）
  - 確認は `node tools/test_echo.mjs [比べる前の engine-worklet.js]` と `node tools/test_echo_ui.mjs /tmp/x [phone]`
- 変速・駆動系の音（v0.58、yas 2026-12-24「エンジン音や駆動音をリアルで爽快に」。数値はすべて [推]）
  - js/audio/enginefeel.js EngineFeel が、段の変化とクラッチのつながりから音だけを変える（車の動きは変えない。リプレイは段の変化だけから作る live=false）: クラッチがつながった瞬間の回転・音量のゆれ（回転が高いほど大きい、トルコン AT は弱い）、上の段への変速での途切れ、全開変速の「ボッ」（スポーツマフラー・直管だけ）、変速の「コッ」、ギアのうなり、アイドリングのふらつき
  - オートブリッピング: 変速が自動の時（autoShift）、ブレーキ中に vehicle.js が回転を合わせながら早めに段を落とす（blipDown）。音はクラッチが自動なら手動変速の減速でも鳴る。手動変速・AI の走り（autoShift=false）の物理は前とまったく同じなので AI は作り直し不要。同時に、ディーゼル（キャンター）がブレーキ中に上げ下げを繰り返す誤りを直した
  - 吸気の「クォー」は engine-worklet.js の roar（tune.turbo・intake で量が変わる）。このため test_echo の③（前の版と同じ音か）は v0.57 以前と比べると必ず NG になる
  - 確認は `node tools/test_shift_sound.mjs [比べる前の vehicle.js]`（比べる物は js/car/ の中に一時的に置く）
  - 大きな破裂音「パァン！」（v0.59、yas 2026-12-24「時々パァン！と鳴るのを入れたい」）: いつ鳴るかは enginefeel.js の bang（最高回転の55%以上で0.5秒以上踏んだ後、アクセルを戻す＝直管で約5割・スポーツで約25%、上の段へ＝約3割、下の段へ＝約1割。続けては鳴らず 2.5秒あける）。出やすさは popAmount と同じ値なので、純正（A45 S 以外）・ディーゼル・ハイブリッドは鳴らない。波形は sound.js makeBang で始めに3種類作っておき、鳴らす時だけ流す（軽い）。設定「バブリング」なし で一緒に消える。確認は `node tools/test_bang.mjs`、`node tools/test_bang_ui.mjs [phone]`
- リプレイの音を聞く場所（v0.60、yas 2026-12-24「カメラが車から遠くても一定の音」。数値は [推]）: 「道ばた」のカメラの時だけ、sound.listen(ear) が車の音全部を距離で変える（hearAt: 8m で車について行く視点と同じ、25m で約4割、100m で約1割。遠いほど高い音が減り、反響の割合が増える。音の届く遅れ d/340 秒を動かすので、近づく時は高く離れる時は低くなる。マフラー側が少し大きい）。カメラの切り替わりは2本の遅れを短く入れ替えて「プツッ」を防ぐ。ear は main.js updateReplayCamera が作る（車について行く視点は null = 素通し）。同時に、リプレイの音の「車内・車外」が走行中の視点の設定のままだった誤りを直した。確認は `node tools/test_listen.mjs [phone]`
- 滑りの知らせ（v0.57、yas 2026-12-24「スキール音をリアルに、路面感触・スリップ感、特にブレーキの時」。数値はすべて [推]）: 車の物理は変えていない（AI の走りは作り直し不要）
  - js/car/tirefeel.js tireFeel() が車輪の sc・slipRatio から毎コマ car.feel を作り、音・ハンコン・コントローラーが同じ値を使う。grind = 限界の手前のこすれ、warn = 前輪がブレーキの限界に近い、absF / absR、under = 前輪の横逃げ、hum = 石敷き・コンクリートの模様。リプレイは slipRatio を車輪の回った量から戻す（replay.js）
  - 音は js/audio/tire-worklet.js（前後の軸で別々に鳴く。横滑り=高め、ブレーキ=低く濁る、ABS=1秒13回とぎれる）。鳴いていない間は計算しない
  - ハンコンは ffb.js slipBuzz（1秒60回しか送れないので振動は20回/秒まで）。強さは ffb.slip、初期 0.6、設定「操作」の「滑りの手ごたえ」#mFfbSlip。PS4 の振動は js/padrumble.js（実機未確認）
  - 今の物理では、ペダルを約6割踏むと後輪、7〜8割で前輪が限界を越える（EP3・100km/h から）
  - 確認は `node tools/test_tire_feel.mjs`、`node tools/test_tire_ui.mjs /tmp/x [phone]`、`node tools/test_ffb_road.mjs <コース> <前の ffb.js>`
- js/game/meter.js … 車ごとのメーター（canvas、spec.meter で回転計の最大・レッドゾーン・速度計の形式・色・斜体・ブースト計）
- js/game/gpanel.js … 左下の表示：G センサー（accNG を車の向きに直す、1.25G で円の端）とタイヤ4本（棒 = グリップの使い具合 w.sc、枠の色 = 温度、太さ = 荷重）
- js/game/minimap.js … 走行中のマップ。全体（北が上）と車のまわり 320m（進む向きが上）。settings.map = both/all/near/off。iPhone は2枚に分ける
- js/game/autoreturn.js … 大きく外れた時の自動復帰（settings.autoReturn）。道の端から10m以上が1秒続く／25m以上／2m間隔の番号で60以上とんだ所（近道・下の道へ落下）が1秒／裏返しで2秒 → 最後に道にいた所の少し手前へ。計測は止めない。値は Claude が決めた。確認は `node tools/test_autoreturn.mjs`（全コース・両向き）
- js/game/replay.js … リプレイ。Recorder（計測中＋ゴール後3秒、1秒30回、Float32 で車の状態・車輪・メーター用の値、並びはファイル先頭）、Player（記録を補間して car に書き込む。物理は止める）、道ばたのカメラは js/game/replaycam.js（v0.54、yas「構造物や木が邪魔で見えない」。道から34m以内の物の面を集め、候補72か所から、車までの間に何も無く長く見え続ける場所を選ぶ。隠れる手前で次のカメラへ。どこからも見えない所は後ろからの視点。遠いほど望遠。リプレイを初めて開く時に1〜2秒かかる。確認は `node tools/test_replaycam.mjs <コースid,…>` と、絵を並べる `node tools/shot_replaycam.mjs <コースid> x.png [始まりm] [間隔m]`）、IndexedDB 'touge'/'replays' に ta.key + '.last' / '.best' で保存。main.js: recordStep・startReplay・endReplay、上の #replayBar、ゴール後の結果画面、開始画面、メニューの「リプレイ（直前／ベスト）」
- 走り方のレクチャー（v0.61、yas 2026-12-24「黒いCRXの走行データ1つとリプレイ機能を使って、走るコツをレクチャー」）: 開始画面 #tLesson → `?lesson=1` で読み直し、黒い CR-X と群サイB（閉鎖された練習コース）を一時的に使う。main.js の LESSON の間は saveSettings と garage の保存を止めるので、yas の設定・開放・距離・記録は変わらない。「終わる」で元の URL へ
  - 教材: data/lesson/gunsai_b.bin・.json（リプレイと同じ並び、86.86秒）。AI のゴーストの記録は位置と向きだけなので、学習結果から同じ走りをやり直して書き出した: `node tools/ai/lesson.mjs /mnt/project-files/レースゲーム/AIの走り_CR-X_v0.62/gunsai_b-r.json`。**物理・コース・CR-X を変えて AI を作り直しても、再生は記録だけで動くので、そのままでもよい。作り直すと場面（後輪が滑る所など）が変わり文の直しが要るので、v0.62 では AI の走りだけ作り直し、教材は v0.61 の走りのまま。作り直した時は `node tools/test_lesson.mjs` で文の中の数値と場面の時刻を確かめる**
  - 場面（11個、文・時刻・再生の速さ・カメラ・検算 check）は js/game/lesson.js の SCENES。1場面 = a 見る所（再生）→ b なぜ（止めて説明）→ c コツ（続きを再生）。図 LessonPanel はタイヤの重さとグリップを前後 win 秒ならし、ペダルも前後0.2秒ならして描く（自動運転は細かく踏み直すため）。路面の線 = 走った跡（緑アクセル・赤ブレーキ）
  - 走り方の説明は一般的な知識と、このゲームの記録の数値。確認は `node tools/test_lesson_ui.mjs /tmp/x [phone]`
- js/ui/picker.js … 車とコースの選択画面（開始画面の #tCar・#tCourse、設定の「車」#mCar・「道」#mCourse から開く）。車の表示名・注意書きは js/car/info.js、性能は spec.info（make.js が作る）、絵は img/cars/<id>.png。**車を足したら** cars に追加 → info.js に名前 → `node tools/make_thumbs.mjs`（要 http.server 8123）。**コースを足したら** main.js の COURSES（area・name・text）→ `python3 tools/course_info.py`（data/courses_info.json）。どちらも最後に `node tools/test_picker.mjs`（実際に押して選べるか。末尾に `pc pick` と `pc lock` を付けた2つを同時に走らせると早い。v0.18 は一覧に足しただけでメニューに出ていなかった）
- js/game/ranking.js … コースごとの走行記録ランキング（v0.41、yas「車種は混ぜて大丈夫」）。ゴールごとに1件、コース・向き・周回数・区間ごとに速い順で50件（localStorage touge.rank.*、端末ごと、自分の記録だけ）。前からのベスト記録も混ぜて出す。画面は picker.js の courseItems(…, rank=true)、開始画面 #tRank・設定の「道」#mRank・結果画面に順位。確認は `node tools/test_ranking_ui.mjs [phone]`
- js/game/timeattack.js … 計測、区間、ベスト、ゴースト（localStorage）
- data/course.json … 浅川ループライン、data/togakushi.json … 戸隠（バードライン）（大座法師池→奥社入口 12.2km、id は togakushi_birdline）、data/zenkoji.json … 善光寺周回（1周 1.9km、loop:true）、data/gunsai_a.json / gunsai_b.json … 群馬サイクルスポーツセンター A コース 3.4km・B コース 2.5km（yas「A の終わり・B の終わりで止めて2コースに」、場内の道は地理院の「庭園路」。circuit:true = 標識・電柱・マンホール・水路のこぶ・中央線・視線誘導標・擁壁無し、ガードレールは少なめ（落差4m以上か急カーブの外側）、立ち木が近い、外側線はかすれ、落ち葉と小枝（roadside.js buildLitter）、荒れは一般の道と同じ（走行記事の「荒れている・凹凸と段差が多い・車線なし・落ち葉」による、v0.19）。作り方の経由点は tools/course/gunsai/README）。tools/course/ の Python で作る。main.js の COURSES に足すとメニューで選べる（選ぶと読み直し、ベスト記録はコースの id ごと）
- UI（v0.24、yas 2026-12-22「A案・アクセントは緑系」、見本と経緯は /mnt/project-files/レースゲーム/UI案/）: 黒の斜めの帯＋緑 --ac #2fe07a（速い=緑、遅い・レッドゾーン=赤）。字は fonts/（BC = Barlow Condensed の数字、NJ = Noto Sans JP をゲームに出る文字だけに減らした物、tools/make_font.py で作り直す）。画面は .layer（#title 開始・#menu 設定・#result 結果）、大きなボタンは .bar。設定はタブ（data-tab / data-sec = car・road・view・snd・ctl）。js/ui/nav.js UiNav = PS4・G29・矢印キーで選ぶ（getLayer が今の画面を返す。開いている間はゲームの操作を受け付けない。G29 の十字キー・×・○ の番号は [推] 実機未確認、パドルは割り当て済みの番号）。js/game/barmeter.js 横棒の回転計（settings.meter = bar/dial、dial は前の丸いメーター meter.js）、js/game/profile.js 上の高低図と測点、timeattack.js liveDiff() = 走行中のベストとの差（ゴーストの記録から）、ta.result → main.js showResult()。確認は `node tools/test_ui.mjs /tmp/u pad gunsai_b` と `… wheel zenkoji`。**次の段階（yas と相談してから）: 各車の実際のメーターデザインの特徴を取り入れる**
- 測点（yas 2026-12-22、画面の書き方は「850m」。初めは Pt.850 だったが m に変更）: 順走のスタートを 0 として道に沿った m。順走の番号だけで、逆走でも同じ場所は同じ番号。yas は「群サイB の 850m の左に看板」のように場所を伝える（左右は順走で進む向き）。course.setStations(flip)・ptOf(s)・sOfPt(pt)、札は roadside.js buildStations（100m ごと、順走の左側、両面）、画面は上の高低図の右（profile.js）、メニュー settings.stations。**指示が来たら `node tools/pt.mjs gunsai_b 850 [右への距離m]` で番号・座標・道幅・今ある物を調べる**（番号無しで100mごとの表）。course_info.py の FLIP は main.js の flip と合わせる
- 戸隠（バードライン）の作り（v0.25、yas 2026-12-22）: 道は大座法師池の北岸を通る幅5.5m以上の道（v0.24 までは県道優先の route_gen.py が約300m北の旧道を選んでいた誤り）。作り直す時は、tools/course/togakushi/route.json（角の丸めと、行って戻る枝の除去まで済んだ経路。origin つき）を作業フォルダに置く → dem・build_course・far・edges・apply_edges（SHOULDER=0 MINW=5.8）・buildings・veg・sideroads → tools/course/togakushi_town.py。この最後のスクリプトが data に water（池 [水面の高さ, x,z...]、地形も掘る）・concrete（コンクリート舗装の測点の範囲 7840〜8404・約9350〜10194、yas の航空写真のスクショ2枚に合わせた）・noPole（電柱なし）・torii・steps（石段）・giant（大杉）・lantern・clear（木を置かない参道）・yard（広場）・pier・boats・openView・birch（白樺をまぜる範囲）を入れ、集落の大きい建物を宿坊（種類 9011=茅葺き、9012=金属板の屋根）にする。見た目は js/world/scenery.js、舗装は course.js（concMat、SURFACES.concrete、5m ごとの目地の段差）。宿坊の割り当て・大きさ・ボート・神木の位置は [推]
  - 経路を作り直した時は、道が自分に重なる所（半径が道幅の半分より小さい）が無いか必ず調べる（v0.25.0 は 120m 付近に行って戻る枝が残っていた）
- 善光寺〜七曲り（v0.36、yas 2026-12-23、id と記録のキーは nanamagari、データは data/nana.json）: 作り直しは tools/course/nana/make.sh（RdCL から経路 → town.py で目印と舗装）。順走は上り 4.5km。kinds の 4 = スノーシェッド（course.shed = 3、測点 2310〜3595、地理院の「雪覆い」と yas の「全線にある」が一致）。形は course.buildSnowRoof（片流れの波板屋根、こげ茶の鉄骨、上の端110mは灰色 [推]、両端に看板）で、yas の写真3枚（/mnt/project-files/レースゲーム/コース資料/七曲り/、地図サービスの画像なので repo に入れない）に合わせた。data.rings = 丸い滑り止めの舗装（roadside.js ringTexture）・赤い帯・中央の目地、roughZones = [始まり, 終わり, 荒れの上乗せ, うねり]、posts = 道の真ん中の一本松の切り株（測点 2654、当たりは vehicle.js）、dango = 栄心堂（測点 490 の右、建物は住所と航空写真からの [推]）、graves・stupa は scenery.js buildNana。雲上殿は測点 1175〜1425 から見える。自動復帰は七曲りだけ番号のとび 20 で判定
  - 背の高い車の自動運転は `G=0.25 COURSE=nana node tools/test_real.js canter_dump` のようにゆっくり走らせる。キャンターの下り（REV=1）は途中で転ぶ
  - v0.36 で全コース共通: コンクリート区間に細かい凹凸が効いていなかった誤りを直した。路面の上に出る地形の三角形を conformTerrain の仕上げで下げる（確認は路面の横断で地形が路面より 12cm 以上高い所が0か）
- 真田線 地蔵峠（v0.37、yas 2026-12-23、id・記録のキーは sanada、data の id は sanada_jizo、県道35号、順走は豊栄の信号→新地蔵峠の待避所の上り 8.5km・標高 451→1028m）: 作り直しは tools/course/sanada/make.sh（tiles → route → **align.py** → build_course → … → town.py）。地理院の道路中心線は山の中で実際の道から最大19mずれていたので、align.py が標高データ（5m）で道の平らな帯を探して経路を移し、折り返しの頂点は航空写真で読んだ点（PIN）を通す。山道の新しいコースでは同じ方法を使うとよい（ずれは航空写真に重ねて確かめる）。道路縁は記号の幅（約20m）なので使わず、道幅は 6.8m・折り返し +1.8m・起点の町中 8.5m [推]
  - 目印（形・色・高さは [推]、場所は航空写真）: 信号と横断歩道（起点、data.signals・zebra・stops）、保育園 42m の左、豊栄小 132〜220m の左、採石場の入口 2776m の左、製材所らしい置き場 3344m の右、待避所 8427〜8497m の左（data.lot）、公衆トイレ 8439m の左、スポーツランド信州 8463m の右の下、食堂 8579m の右（ゴール 8521m の先）。小屋は data.hut、車・丸太・機械は data.boxes、看板 passSign、ベンチ bench。見た目は scenery.js buildSanada
  - 頂上付近（6900m から先）は、yas の希望で実際より木を少なくして見晴らしを良くした：data.thin = [x, z, 半径, 残す割合]。data.noRail = 交差点・待避所のガードレール無し、data.skip = 自動復帰の番号のとび（折り返しが近いので 24）
- ビーナスライン 霧ヶ峰〜白樺湖（v0.47、yas 2026-12-23、id・記録のキーは venus、data の id は venus_line、県道40号、順走は霧ヶ峰インターチェンジの農場直売所の前→池の平ホテルの前 12.0km・標高 1672→最高1803→1425m）: 作り直しは tools/course/venus/make.sh（tiles → route → build_course → … → town.py、約20秒）。地図の道路中心線は航空写真の道と合っていたので align は不要。大門峠の信号から先は白樺湖の北の道（市道）を通る（yas のスクショの濃い線）
  - 路面（v0.47.1、yas「うねりとひび割れもっと多く」）: roughZones の5つ目の値 = 道を横切るひびと、わだちに沿ったひびの多さ。4つ目のうねりは全線 0.6、荒れた3区間 0.85（群サイ=1）[推]
  - data.meadow = 高原の草原（地図記号の荒地・笹地を明るい草地にし、木はほとんど置かない。遠くの1500m以上も緑）、data.noWall = 擁壁なしの区間、VEG_R=1800 = 植生の記号を広く取る。草原と林の境は town.py で記号を足し引きして写真に合わせた
  - 目印: 駐車場は data.field（道の幅を引いた多角形）、霧鐘塔 bell（場所は標高1684m の説明から [推]）、車山のレーダー dome、リフト lift、池の平ホテル前の白い塔 tower [推]、地名の看板 passSign（4つ目に名前）。建物の色は航空写真、高さは [推]。道幅 7.0m [推]。見た目は scenery.js buildSanada の後半。擁壁の高さ・電柱の有無も [推]
- エムウェーブの走行練習施設（架空、v0.38、yas 2026-12-23）: 定常円 小（mw_circle_s、半径12m×5周）・大（mw_circle_l、25m×5周）・パイロンスラローム（mw_slalom、18m おき12本）・ジムカーナ（mw_gymkhana、約805m）・ドリフト練習（mw_drift、幅11m の白線、506m）の5コース。「定常円台小」は大小と読んだ。舗装面は実際の敷地の南の空き地（230×299m）と東の駐車場（21×330m）の位置、配置・寸法は Claude が決めた。共通のデータは data/mwave.json（地形・建物・舗装面 pads・パイロン cones・白線 paint）、種目は data/mwave_*.json（base:'mwave'、道筋 pts・通る所の決まり gates）。作り直しは tools/course/mwave/make.py（配置図 layout.png が出る。景色も作り直す時は FRESH=1）
  - pads のあるコースは舗装の上を自由に走れる（js/world/pads.js）。pts は計測・ゴースト・マップの基準だけ。nearestRoad は前の番号の±10点だけを探すので、同じ所を何周しても取り違えない。自動復帰は舗装の外へ出た距離で判定。区間アタックは使えない
  - パイロン（js/game/cones.js）: 赤 = 今の種目、黄 = ほかの種目（加算なし）。接触 1本 +5秒、通り間違い 1か所 +10秒（Claude が決めた値、JAF の規則では確かめられていない）。タイム・ベストは加算後の合計（ta.total）。倒れた時刻はリプレイに残る。緑の道筋は設定「道」の「走る道筋」で消せる（settings.guide）。ドリフト練習は結果にドリフト角を出す
  - エムウェーブの建物は段になった M 字の屋根（形は文化庁・日建連の資料、高さと色は [推]、会社や施設の印は入れない）
  - 確認は `node tools/test_mwave.mjs [G=0.35] [車id]`（両向きの完走・加算・復帰。キャンターは G=0.22）と `node tools/test_mwave_ui.mjs /tmp/x [phone]`（パイロン接触→結果→リプレイ→やり直し）。data を node で読む時は tools/load_course.mjs（base を合わせる）
- 善光寺周回の作り込み（v0.52、yas 2026-12-24）: js/world/town.js（data.town があるコースだけ。setupTown = 分かれ道・歩道・塀・当たり、buildTown = 見た目、townGuides = 案内、facade = 建物の窓・格子・のれん）。data は `python3 tools/course/zenkoji_town.py [確認画像]`（data/zenkoji.json に上書き、何度でも可）が地理院の航空写真から、地面の色（12m マス）・木の位置・屋根の色・駐車場・墓地を読む。石敷き 1038〜1096m と 1250〜1492m（SURFACES.stone、mu 0.92）、塀の種類、歩道、灯籠、寺の堂の高さ（種類 9024）は [推]
  - コース外の道（data.side）は、コースから 45m 以内に来る物だけ town.js が舗装・白線つきで作り、走れる路面にする。口（mouths）と曲がり角に、パイロンと矢印看板（course.guides()、向きは順走・逆走で変わる）。js/game/cones.js が動かす。当たると倒れるが加算なし。塀は course.fence で当たる
  - 道のデータの幅・測点は変えていないので、記録のキーは同じ
- 国道406号（鬼無里〜西長野）（v0.34、yas 2026-12-22、id は kinasa、data の id は r406_kinasa_v2＝道を直して長さが変わったので記録を分けた）: 作り直しは tools/course/kinasa/make.sh（route.json も同じ所）＋ tools/course/kinasa_town.py。data に kinds（[始まり, 終わり, 種類]：1 橋・2 トンネル・3 洞門。ある時は course.classify の自動判定を使わない）、river（水面、40m マスに切った多角形 x,y,z）、dams、arch（赤いアーチ橋＝裾花大橋）、facade（建物の番号・壁・屋根の色＝学校と自治会館）、gasStand、footbridge、field・track（グラウンド）。洞門は course.shed（1 山側が左、2 右）で、形は buildSheds、当たりは barrier。道の勾配は build_course.py の GMAX=8% で上限を付けた（崖の高さを拾うため）[推]。道幅は SHOULDER 既定・MINW=5.8。目印の場所は地理院の航空写真（seamlessphoto）で見て決めた：ガソリンスタンド 810m の右（鬼無里）と 17256m の右（西長野、yas 2026-12-22、場所は航空写真で判断・色は [推]）、裾花大橋 約11020m、裾花ダム 約11600m の左、湯の瀬ダム 約13100m の左、歩道橋 約17690m、加茂小 約17960m の左、自治会館とグラウンドはゴールの先の左。県の一覧では洞門は8か所（府成・足出・中峰・七ツ室・裾花・七階沢・小鍋・百瀬）、ゲームは地理院の「雪覆い」4か所＋地形から洞門と判断した3か所の計7か所 [推]。終点の先へは道を延ばさない。v0.34.1: 5100〜6900m 付近を旧道から新しい道（トンネル2本・橋2本）に直した（yas 指摘）。**道路中心線 experimental_rdcl は古く、新しい道が市区町村道扱いか欠けている。経路を作ったら、必ずベクトルタイル optimal_bvmap-v1 の RdCL（vt_rdctg・vt_code 2703 橋・2704 トンネル）と重ねて、ずれを調べる**。道具は tools/course/kinasa/splice.py。トンネルの中は data.concrete でコンクリート舗装（洞門はアスファルト、yas）。橋の手前では、当たりの線を欄干の位置までなめらかに寄せる（course.bridgeDist。段差で車がはね上がって転んだため、全コース共通）
  - たくさんの部品でできた動かない物は scenery.js の bake() で材質ごとに1つの形にまとめる（描く回数を減らす）
- 浅川の 9300m から先の幅は最小 6.4m（data を直接直した。yas「現実は狭くなっていない」）。apply_edges.py をやり直すと戻るので注意
- 路面に貼る物（補修跡・目地・ひび・マンホール）は course.roadPoint(s, 横, true) で坂と横の傾きに合わせる。大きい面は buildRoadMesh の drape。路面の見た目は横4分割。確認は `node tools/test_patches.mjs togakushi`（すき間 mm、マイナスは埋まり）
- 区間選択（区間アタック、v0.35〜v0.47）は v0.48 で削除（yas 2026-12-23）。作り直す時は git の履歴（course.setSection・picker.js・tools/test_section*.mjs）。localStorage に残る末尾 .sec始-終 の記録は消していないが、ランキングには出さない。ゴール後の「区間1〜4」（4等分のタイム）は残している
- AIのゴースト（黒い CR-X、yas 2026-12-24「結構速めに」）: ゲームの中で AI が運転するのではなく、前もって同じ物理で走らせた記録 data/ai_crx/<データ名>-<f|r>.json（f = 道のデータの向き、r = 逆。群サイB の順走は r）を再生する。settings.rival = best／crx／off（開始画面 #tGhost、設定「画面」#mGhost）。js/game/rival.js の AIS、timeattack.js の ref（走行中に比べる相手）、main.js の ghostOf。周回コースは2周の記録。条件は晴れ・荒れ「ふつう」・22℃。線は道幅いっぱい（対向車線側も）を使う
  - v0.48〜v0.49 の黒い NSX（部品も走りも限界まで詰めた物）は「速すぎた」ので v0.50 で外した（yas）。戻す時は git の履歴（v0.49.0 の data/ai と rival.js）。学習の続きは /mnt/project-files/レースゲーム/AIの走り_v0.48/。保存済みの rival = 'ai' は crx に読み替える
  - CR-X の部品（v0.51、yas 指定）: 軽量化・スポーツマフラー・スポーツ足・ハイグリップタイヤ（sport）。幅・ECU・吸気は純正（v0.50 までは軽量化なし・スポーツ吸気あり）
  - 作り方: tools/ai/driver.mjs（線 = K1999 法、速度の計画、運転。前輪駆動は前輪の滑りを見てアクセルを弱める。車は環境変数 AICAR、無しは crx_ef8）→ learn.mjs（場所ごとの曲がり・ブレーキの倍率と運転のしかたを何度も走らせて詰める。保存先に続きがあれば続きから）→ `FITALL='{"tire":"sport","width":"auto","susp":"sport","muffler":"sport","ecu":"stock","intake":"stock","weight":"light"}' bash tools/ai/all.sh /tmp/ai_crx 0.55`（全26本、約25分）→ `node tools/ai/pack.mjs /tmp/ai_crx`（完走・道の中・記録のとびを確かめて data/ai_crx/ へ）。学習の続きは /mnt/project-files/レースゲーム/AIの走り_CR-X_v0.62/（部品や物理を変えた時は total を null・use を消し・corr を全部 0・set を 0.9〜0.95倍にして引き継ぐ。corr を残すと、線からのずれが直らず道の端を越え続けて遅くなる、v0.62）
  - 定常円 小だけは普通に学習すると57秒で止まり、長く学習すると34.3秒まで縮んで速すぎるので、パイロンまでの余裕（P の gap 1.4、倍率 0.85）を広げて 36.0秒にした
  - **物理・路面・コースのデータ・CR-X の諸元を変えたら、AI の走りは作り直す**（古い記録のままだと、道や地面とずれたり、出せないタイムになる）。コースを足した時も all.sh と pack.mjs の一覧に足す。AI の車を足す時は AIS・index.html の #mGhost・main.js の tGhost の順番
  - 確認は `node tools/test_ai_ui.mjs /tmp/x [phone]`
- 天気・時刻（v0.53、yas 2026-12-24）: 走るたび（placeAtStart）に js/world/climate.js の rollSky が天気（晴42・曇26・雨16・雪16%）、開始時刻、霧を抽選。数値はすべて Claude が決めた [推]
  - **見た目と音だけ**: 路面は course.setWeather('clear') のまま、気温も 22℃固定（main.js AMBIENT）、荒れは course.rough = 1 固定。だから AI の走り・記録は作り直さなくてよい。雪は降るだけで積もらせない
  - 時刻は日の出・日の入り（その日の日付と長野の経度・緯度から計算）を基準に、朝焼け22・朝20・昼24・夕方16・夕暮れ18%。おまかせでは太陽が -1.5°まで沈むと時計を止め、真っ暗にしない。夜は設定「道」で「自分で選ぶ」時だけ。時間の流れは 10倍（settings.flow。0/5/10/20/60）、時計が進むのは計測中とリプレイの間だけ（clockAt = 始まりの時刻＋計測の秒数。リプレイの記録 rep.sky に同じ値を入れ、走った時の空を再現）
  - 霧: js/world/mist.js が three.js の霧の部品（ShaderChunk）を差し替え、標高で濃さの変わる層を全材質に効かせる。朝もや = 低い所にたまる（早朝の晴れ・曇りの70%、日が高くなると薄れる）、山の霧 = 高い所をおおう（ビーナスライン 50%、最高 900m 超のコース 22%、群サイ・エムウェーブ 10%、ほか 0）。climate.js fogChance
  - 空（sky.js）: 太陽の方向の明るみ・計算で作る雲。雨・雪の粒はカメラのまわり 30m の箱、車の中とトンネル・洞門の中では出さない
  - 確認は `node tools/test_sky.mjs /tmp/x [phone] [コースid]`、画面は tools/shot_at.mjs（weather・time・mist:'valley'/'mountain'、指定なしは晴れ14時）
- 測点を指定して画面を撮る: `node tools/shot_at.mjs togakushi /tmp/x '[{"m":8172,"h":2.5,"pitch":12}]'`
- 群サイだけの作り（circuit:true、v0.22、強さ・配置は [推]）: addSwell = 道の高さ py そのものを地図の位置のノイズで上下させる（A と B の重なる道でほぼ同じ形、メニューの「路面の荒れ」では変わらない）、roadDetail は 1.25倍＋左右のねじれ＋わだち2倍、コンクリートで埋めた補修跡、leafWidth = 路肩の落ち葉の帯（見た目 buildLeafBand と滑りやすさ SURFACES.leaves 0.78 が同じ幅）、course.fence = 金網（谷側の落差1.2m以上とカーブ外側、当たると止まる。実物の種類・位置は資料が無く仮）。揺れの強さは `node tools/test_bumps.mjs gunsai_b [rev] [車]` で測る
- course.json の bld … 建物 [高さ, 種類, x1,z1,...]。course.js buildBuildings で1つの形にまとめて描く（当たり判定なし、木は建物を避ける）。家・店（450m²未満で四角に近い形）は切妻屋根（棟は外接長方形の長い向き）、大きな建物・堅ろう建物・複雑な形は平ら。種類 9001〜9003 は寺（本堂・2階建ての門・堂）で入母屋の大屋根（tools/course/zenkoji_temple.py で善光寺の5棟に付ける）。data.sacred = 境内の円 [x,z,半径]（大木と石敷きの地面）
- 周回コース（data.loop）: Course は1周の点の後ろに最初の151点（300m）をつけ足す（lapN=1周の点数、lapLen=1周の長さ）。見た目と道ばたの物は withLap() で1周分だけ作る。nearestRoad はつけ足し部分を過ぎたら番号を1周目に戻す。TimeAttack は s のとびを周回として数え、周回数は2周に固定（v0.51.1、yas 2026-12-24。timeattack.js の LAPS。設定の選択は削除、ほかの周回数の古い記録は localStorage に残すがランキングに出さない。AI も2周で学習・記録。learn.mjs の LAPS 既定 2）。記録のキーは .2laps
- 路面（course.js、すべて自動・[推]）: 横断勾配は 0〜6%（v0.47.1、yas 2026-12-23）: bank[i] = 片勾配（右が下がる=正）、crown[i] = 両勾配、|bank|+crown ≤ EMAX 0.06。直線は大きさ mag（140m くらいで変化）と種類（170m くらいで片⇔両）をノイズで決め、カーブは内側へ下がる片勾配（逆向きにはしない）、橋は両勾配1.5%、前後10mの平均2回ですりつけ。物理も見た目も必ず cross(横, i, t) を通す。端が下がる分は edgeDrop で地形も下げる。roadDetail = 区間の舗装の古さ age × course.rough（v0.49 から常に 1）× [長い波・わだち]、K = rough×1.6（旧「多め」をふつうに）× [沈下（120m に62%）・路肩の沈下（端1.1m）・水路のこぶ（250m に55%）・補修跡]、舗装の打ちかえ段差（180m 区画に1か所、±6mm）、中央の縦の継ぎ目、補修跡 patches（70m ごとに0〜3か所、小=穴埋め0.4〜1.2m／中=片車線2〜7m／大=全幅8〜25m、見た目も描く）、ひび割れ（見た目だけ。沈下・継ぎ目・補修跡のふち・水路・深い路肩沈下・マンホールのまわりに、seed つきの乱数で網目や線を作る）、マンホール、橋の継ぎ目
- course.json の side … 横道 [幅, x1,z1,...]（見た目だけ、走れる路面ではない）。townAt = 60m マスの建物の数（12以上は街：木を減らし地面を灰色に）
- 木（course.js buildTrees）: 針葉樹（2段の円すい、14〜26m）と広葉樹（丸い冠、8〜15m）を InstancedMesh で。森の区間は道の両側に最大6列、区間ごとに密さを変える（noise1）
- tools/*.js … node で動く確認用（test_physics, test_real, test_turn, test_audio, shot.mjs）

- iPhone の発熱対策（v0.64、yas 2026-12-24「ゲーム性保ちつつなるべく軽く」）: TOUCH（course.lowDetail）の時だけ。細かさ1・木の本数・地形・遠くの建物は減らしていない。PC の絵は同じ
  - js/world/lighten.js: lighten = 動かない小さな形を材質・区画ごとにまとめ、大きな形は区画に分ける。cullSmall（毎コマ、updateDetail の中）= 画面で小さすぎる区画を隠す。**course.group に動く物・後から材質や visible を変える物を足す時は、まとめられて動かなくなるので、lighten の除外に加えるか scene に直接入れる**。リプレイのカメラ（replaycam.js）は隠した物を戻してから面を集める
  - course.js: 道から150m以上の地形は24mの面、6km以上の山は2倍の面（fan がふちのすき間を防ぐ）。遠い木は3×3区画をまとめて描く（treeSupers）
  - main.js frameGap(): 走っていない画面は約20回/秒、設定画面の後ろの景色は0.5秒に1回、走行中60回。設定「画面のなめらかさ」#mFps（iPhone だけ表示、30 =「発熱をおさえる」）。物理は500Hzのまま。字・高低図・マップの書き直しも減らした
  - 測定（1コマ、スタート地点、前→今）: 面の数 戸隠 128万→70万・ビーナス 124万→60万、描く回数 676→418・808→524、計算 6.6→4.6ms・7.0→5.1ms。yas の実機で「熱くならなくなった」
  - 確認は `node tools/prof_phone.mjs [コース] [port] [秒]`、`node tools/test_heat.mjs [画像.png]`
- スキール音（v0.64.1、yas 2026-12-24）: v0.56 までの音色（三角波2つ＋のこぎり波少し＋1オクターブ上を帯域フィルターに通す）を tire-worklet.js で再現し、ブレーキ・ABS・空転の知らせは残した。前後の鳴きは1つの声にまとめる。経緯: v0.57 は「ヒュ〜に聞こえる」、v0.64.0（のこぎり波・高め）は「微妙、音の質は前の前の方が良かった」→ 戻した。**音色を大きく変える前に yas に聞いてもらう**。高さは設定「音」の「スキール音の高さ」#mSqueal（settings.squeal、0.8〜1.6、1 = 標準、動かすと試し聞き）。確認は `node tools/test_squeal.mjs`（当時の作りとの大きさの差。要 http.server 8123）
- グリップの知らせ（v0.65、yas 2026-12-24「この音使ってグリップの手応え感を演出」。数値は [推]）: スキール音がグリップの使い具合で3段階に変わる。前は限界（いちばん曲がる所）でほとんど鳴らず、滑りすぎてから大きくなっていた
  - tirefeel.js: grip（荷重で平均した使い具合、1前後がいちばん曲がる所）・level（鳴き＋限界の手前の分）。tire-worklet.js の cue = 1 の時: 手前 0.62〜 小さく切れ切れ → 限界 1〜1.4 つながっていちばん高い（約900Hz）→ 1.4〜 低く（約730Hz）ざらつく。後輪は 1.18倍高い。音色は v0.64.1 のまま
  - 設定「音」の「グリップの知らせ」#mGrip（settings.gripCue）、なし = v0.64.1 と同じ。tirefeel の戻り値の形を変えたら main.js の STILL（止まっている時の値）もそろえる
  - 確認は `node tools/test_grip_sound.mjs`、`node tools/test_grip_ui.mjs [画像.png]`（エンジン音との大きさの差）
- 排気音の大きさと開始画面の案内（v0.66、yas 2026-12-24「排気音、全体的に少しデカすぎかも」「黒いCRX（AI）にチャレンジ！みたいな案内、スペックも」）
  - 排気音: sound.js setEngVol() = 0.7（標準、前より -3dB）× settings.engVol（設定「音」の「排気音の大きさ」#mEngVol、0.4〜1.6）。エンジン・破裂音・変速音・ギアのうなりに掛かる。直管は MUFFLERS の gain も 1.3→1.15（合わせて約 -4dB）
  - 案内 #tRival（main.js syncRival）: 性能は諸元と AIS.crx の parts から計算（166PS・892kg [推] を含む）、タイムは data/ai_crx/index.json の今のコースと向き、今の車のベストとの差。「この車と走る」#tRvGo = ゴーストを crx にしてスタート。**AI の部品を変えたら rival.js の parts・partsText も直す**。絵 img/cars/crx_ef8_ai.png は make_thumbs.mjs が作る。安全運転の注意書きは下の中央 #tFoot へ移した
  - 確認は `node tools/test_rival_card.mjs [phone]`
- レガシィ B4 の形の作り直し（v0.67、yas 2026-12-24「あんま似てない」）: yas の写真4枚（車モデル資料/legacy_bpe/b4_*.png、公開しない）に合わせた。前期と後期の写真が混ざるので後期型にした。方法 = 写真のカメラの位置を車輪・全幅などから計算 → 写真の点を mm に直す → 同じカメラでモデルを撮って並べる（tools/car/photocam.py。**ほかの車が「似ていない」と言われた時も、点の表 PH を足してこの方法で**）。shape.py に eb・ef（ふた・ボンネットの角の丸み）・dropr（後ろのふたの角の下がり）を追加、既定値ではほかの車は1バイトも変わらない。諸元の物理は変えていない
- 車種の大量追加（v0.68〜、yas 2026-12-24）: リスト100台は /mnt/project-files/レースゲーム/車種リスト_100台_yas_2026-12-24.csv（うち29台は前からある車）。**形は yas の写真（正面・真後ろ・斜め前・斜め後ろ＋できれば真横）が届いてから作る。5〜10台ずつ**
  - js/car/cars7.js … ビート PP1（MR）・マーチ 12SR AK12（3ドア）・156 GTA。計32台。出典は 車両諸元_3台_v0.68.csv。写真は車モデル資料/<id>/（公開しない）
  - 作り方: photocam.py の CARS に写真の点を足す → `python3 photocam.py <id> <写真フォルダ> <glb> <保存先>` で写真と並べる。surf() で写真の点を mm に直す。3台の写真とのずれは真横 1px 前後
  - 幌を開けた車: cars.py の open=True ＋ s.cabin()（内張り・座席・ハンドル・前窓の枠）、諸元に open: true。材質名 in_〜 の部品は運転席視点では隠す（model.setInside）。clear = 透けた前窓。s.cowlplate() = 運転席から見てボンネットの後ろに向こうが透けて見えるのを防ぐ板（前窓の根元が大きく曲がった車に使う）
  - 丸穴のホイール: RIMS の holes = [数, 穴の半径, 中心からの距離]（wheel.js）
  - 選択画面の絞り込み（メーカー・駆動方式・開放）と並べ替え: picker.js carTools。確認は `node tools/test_picker_tools.mjs <保存先> [phone]`。test_picker は `node tools/test_picker.mjs <保存先> pc pick`（保存先を省くと repo に画像ができる）
  - **1台ずつ仕上げる（yas 2026-12-25、156 GTA が「ビートより精度が低い」）**: 写真は何台分まとめて受け取ってもよいが、制作は1台ずつ。写真5方向と並べて直し終えてから次の車へ
  - 156 GTA の作り直し（v0.69）= これからの車の見本: ①写真に目盛りを重ねて大きくし、同じ点（左右の対も）を全部の写真で読む ②tools/car/photojoint.py の O に点を書いて実行 → 全部の写真のカメラと点の mm が一度に求まる（ずれの平均 約1px。1枚ずつ解く photocam.py では顔と後ろが約7cm 低く出ていた）。カメラは cams_<id>.json に入り、photocam.py もそれを使う ③at() で写真の輪郭を mm に直して cars.py の数字にする ④jn=3・hbv=True と sculpt(d,h,w)（shape.py）で、張り出したフェンダー・すそ・バンパーの段・くぼみを付ける。egg（丸い鏡など）・strip（厚みのある帯、盾の枠など）もある ⑤写真と並べる → 直す、を合うまで。面の数は約2.3万（1.6MB）。後ろの面を塗る時は、横の窓を塗る前に（窓にはみ出す）
  - アルシオーネSVX（v0.70、yas 2026-12-25、id svx_cxw、CXW・1993年・4AT、計33台）: 諸元は cars7.js の最後、出典は 車両諸元_SVX_v0.70.csv。形は写真5枚（車モデル資料/svx_cxw/、公開しない）、色と羽が写真で違うので銀・低い羽にそろえた。photojoint.py の点は車ごとの表 PTS（新しい車はここに足す）、レンズの長さに歯止めあり（遠くへ逃げるため）。sculpt の中で前後の角のつなぎ目をならすと面の乱れが減る
  - ホイールの cuts = 渦巻き形のすき間 [ふちに対する割合, 角度]（wheel.js）
  - ホイールの gaps = 丸穴の間の三角のすき間（wheel.js）
  - アルファロメオ・ブレラ（v0.71、yas 2026-12-25「赤でいこう」、id brera_939、計34台）: グレードは Claude が 3.2 JTS Q4 スカイウインドウ 6MT（2006年）を選んだ。諸元は cars7.js の最後、出典は 車両諸元_ブレラ_v0.71.csv。形は写真5枚（車モデル資料/brera_939/、公開しない）、ホイールは3種類混ざっていたので赤い車の7つ穴の銀にそろえた（RIMS の cuts で卵形の穴）。斜めの面に付ける灯は cars.py の tilt（面に合わせて傾けた円板）
  - アコード ユーロR（v0.72、yas 2026-12-25「真横なかった」、id accord_cl1、CL1・2000年・5MT、計35台）: 諸元は cars7.js の最後、出典は 車両諸元_アコードユーロR_v0.72.csv。形は同じ白い車の写真4枚（車モデル資料/accord_cl1/、公開しない）。photojoint.py は写真が4枚でも解けるようにした。真横が無くても、斜め前と斜め後ろが同じ側なら、公表の全長・軸距と合わせて約0.5px で合う
- 天気の割合と雨の音（v0.64、yas）: 晴54・曇32・雨8・雪6%（v0.53 の割合より優先）。雨音と水はねは v0.54.1 の半分
- iPhone の画面の配置とハンドル（v0.73、yas 2026-12-25）
  - js/ui/layout.js TouchLayout: 12か所の位置・大きさ（50〜200%）・透過を、css の配置からのずれとして settings.layout に保存（translate vw/vh・scale・opacity）。TOUCH の時だけ。画面の外へは出さない、ペダル・ハンドル・設定ボタンは完全には消せない。ハンドルは方式ごと、ペダルは傾きの時だけ別に覚える。リプレイ・レクチャー中は位置と大きさを元に戻す（css）。#touch の色は濃く書き、薄さは要素の opacity（元は透過75%）で付ける。画面に動かせる物を足す時は ITEMS に加える
  - ハンドルの方式 settings.touchSteer = swipe（左右の帯、既定のまま）／ wheel（絵のハンドルを指で回す。設定「ハンドルを回す量」touchTurn 90/120/180°、離すと約0.3秒で中央 [推]）／ tilt
  - 確認は `node tools/test_layout_ui.mjs /tmp/x`

## 座標
- three.js と同じ Y 上。車の前 = -Z、右 = +X。
- コース: x = 東, z = 南（北が -z）, y = 標高 m。原点はスタート地点。

## コースデータの作り方（tools/course/）
1. fetch.py: 地理院 道路中心線タイル(experimental_rdcl z16)を取得
2. route3.py: 県道を道路網にして経路を作る（ループ橋は地物を順につなぐ）
3. dem.py: 地理院 標高タイル dem5a_png z15（欠けは dem_png z14）
4. build_course.py: 2m 間隔・なめらかに・標高（中央値フィルター + 橋/トンネル/ループは直線補間）・幅員・地形グリッド 12m
5. edges.py → apply_edges.py: 地理院ベクトルタイル optimal_bvmap-v1 z16 の道路縁(RdEdg)から左右の道路縁までの距離を測り、道幅 pts[3] を作り直す（車道幅 = 道路縁の間隔 − 路肩分 [推]、80m 以上見つからない所は元の幅。環境変数 SHOULDER=0 で路肩を引かない、MINW で最小幅。戸隠は SHOULDER=0 MINW=5.8：yas「実際は全区間に中央線あり、路肩も舗装」）。pip の mapbox-vector-tile が必要
6. far.py: 遠くの山（dem_png z12、60m）
7. buildings.py: 同じベクトルタイルの建物(BldA)のうち道から150m以内を入れる。高さは種類と面積から推定 [推]
8. veg.py: 同じベクトルタイルの注記(Anno)から植生の地図記号（6321広葉樹林・6322針葉樹林・6311田・6312畑・6327荒地など）の位置を veg に入れる。course.js vegAt が近くの記号でその場所の植生を決め、木の種類・量と地面の色を変える [推]
- 2つ目以降のコース（作業フォルダで実行）: fetch2.py 経度0 緯度0 経度1 緯度1（道路中心線）→ route_gen.py 始点経度 緯度 終点経度 緯度（県道優先の最短経路、route.png で確認）→ dem.py → build_course.py → far.py → edges.py course.json → apply_edges.py course.json → buildings.py course.json → veg.py course.json → sideroads.py course.json（横道）→（善光寺は zenkoji_temple.py）→ id・name・attribution を書き換えて data/ へ
- route_loop.py の環境変数: ONLY=庭園路（施設の中の道だけ使う）、OPEN=1（最初に戻らない＝始点→終点）。経由点が行き止まりの枝に乗ると行って戻る道になるので route.png で確認
- 周回コース: route_gen.py の代わりに route_loop.py "経度,緯度 経度,緯度 ..."（経由点を順にたどって最初に戻る。道の種類は区別しない）。build_course.py は route.json の loop を見て、なめらかにする処理を1周つながった形で行う。data には startIdx=finishIdx（スタート=ゴール）と loop:true を入れる
- 必要な通信先: cyberjapandata.gsi.go.jp（overpass-api.de は接続が切れることが多く未使用）
- 出典表示: 「標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル）を加工して作成」

## 確認方法
- node tools/test_physics.js（0-100km/h 約6.6秒、100→0 約1G）
- node tools/test_tires.js（タイヤの種類・幅ごとの限界、温まり方、キャンバー）
- node tools/test_layouts.js（駆動方式ごとの加速・旋回中にアクセルを踏んだ時の向きの変わり方）
- node tools/test_exhaust.mjs（排気系の設定ごとの音の大きさ・明るさ・左右の差）
- node tools/test_cars.js（全車の沈み・0-100・0-400m・40秒後の速度・100-0・ターボ）
- COURSE=togakushi node tools/test_real.js [車のid]（自動運転で全区間を完走するか。COURSE 無しは浅川。周回コースは2周。REV=1 を付けるとデータと逆向き。test_laps も同じ）
- node tools/test_laps.mjs（周回の数え方）、node tools/test_build.mjs（3コースの見た目を作る時間、木・建物の数）
- python3 -m http.server 8123 → CAR=er34 COURSE=togakushi node tools/shot.mjs /tmp/x '[{"name":"a","view":"chase","at":1300}]'
