# 道のデータ（data/*.json）の中の実名を、画面に出す架空の名前に置き換える（v0.182、yas 2027-01-01「コース名全て変えよう」）。
# 使い方: python3 tools/course/fake_names.py [check]
#   **make.sh・town.py で data を作り直した後は、必ず走らせる**（何度でも同じ結果）。check = 置き換えずに、残っている実名だけを出す
import glob, json, os, re, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
NAME = {  # データの名前（画面のコース名は js/main.js の COURSES）
 'course': '朝川ループライン', 'togakushi': '十隠 ことりライン', 'kinasa': '鬼なし街道', 'nana': '八曲り坂', 'sanada': '六文峠', 'venus': '美茄子ライン', 'usui': '薄日峠', 'azusa': '三つダム街道',
 'shibu': '渋柿峠', 'norikura': '馬岳こだまライン', 'obasute': '信州スカイウェイ', 'obasute_up': '信州スカイウェイ', 'zenkoji': '門前町', 'gunsai_b': '山菜モーターパーク',
 'mwave_circle_s': '練習場 定常円 小', 'mwave_circle_l': '練習場 定常円 大', 'mwave_slalom': '練習場 パイロンスラローム', 'mwave_gymkhana': '練習場 ジムカーナ', 'mwave_drift': '練習場 車両コントロール練習' }
SIGN = {  # 看板・標識・トンネルの名前
 'azusa': {'稲核ダム': '稲架ダム', '稲核': '稲架', '水殿ダム': '水鏡ダム', '奈川渡ダム': '渡り川ダム', '道の駅 風穴の里': '道の駅 風の里', '入山隧道': '山入隧道', '新入山隧道': '新山入隧道', '奈川渡トンネル': '渡り川トンネル', '小雪薙隧道': '粉雪隧道', '大白川1号隧道': '白滝1号隧道', '大白川2号隧道': '白滝2号隧道', '三本松トンネル': '二本松トンネル'},
 'course': {'真光寺ループ橋': '朝日ループ橋', '飯綱高原': '天狗高原', '飯綱': '天狗', '戸隠': '十隠', '八櫛トンネル': '七櫛トンネル', '飯綱トンネル': '天狗トンネル'},
 'kinasa': {'小鍋第一号隧道': '大鍋第一号隧道', '銚子口トンネル': '徳利口トンネル', '志垣トンネル': '石垣トンネル', '裾花隧道': '裾野隧道', '城岩隧道': '白岩隧道', '中峰隧道': '中嶺隧道', '瀬戸トンネル': '瀬音トンネル', '川下隧道': '川上隧道', '松島トンネル': '松風トンネル', '頼朝山トンネル': '殿様山トンネル', '祖山トンネル': '曽山トンネル'},
 'norikura': {'冷泉小屋': '湧水小屋', '休暇村前': '一休み前', '三本滝': '四本滝', '大雪渓・肩の小屋口': '雪渓・稜線の小屋口', '乗鞍高原 観光センター前': '馬岳高原 案内所前', '畳平 標高2702m': '板の間平 標高2702m', '位ヶ原山荘前': '雷鳥山荘前', '岐阜県': 'となりの県', '高山市': '板の間村', '長野県': '信州', '松本市': '馬岳村'},
 'obasute': {'小坂トンネル': '小道トンネル', '長谷トンネル': '長居トンネル', '芝山トンネル': '芝原トンネル', '稲荷山トンネル': '狐山トンネル', '八幡トンネル': '八福トンネル'},
 'shibu': {'山田峠': '山鳥峠', '渋峠 標高2152m': '渋柿峠 標高2152m', '硯川': '筆川', '万座三叉路': '万歩三叉路', '群馬県 中之条町': 'となりの県', '殺生河原': '硫黄河原', '横手山 のぞき': '横道山 のぞき', '草津白根山': '白煙山'},
 'usui': {'めがね橋': '虫めがね橋', '熊ノ平': '狸ノ平', '碓氷湖': '薄日湖', '碓氷峠': '薄日峠'},
 'venus': {'白樺湖': '茄子紺湖', '富士見台': '山見台', '霧ヶ峰': '霧の峰', '車山高原': '風車高原', '車山肩': '風車肩'} }
SIGN['obasute_up'] = SIGN['obasute']
KEYS = {'passSign', 'tunnels', 'asa', 'echo'}
if __name__ == '__main__':
    check = 'check' in sys.argv[1:]; left = 0
    for f in sorted(glob.glob('data/*.json')):
        k = os.path.basename(f)[:-5]; raw = open(f, encoding='utf-8').read(); t = raw; d = json.loads(raw); M = SIGN.get(k, {})
        if k in NAME and d.get('name') != NAME[k]:
            old = json.dumps(d['name'], ensure_ascii=False); esc = json.dumps(d['name'])
            for o in (old, esc): t = re.sub(r'("name":\s*)' + re.escape(o), lambda m: m[1] + json.dumps(NAME[k], ensure_ascii=False), t, count=1)
            if json.loads(t).get('name') != NAME[k]: raise SystemExit(f'{f}: 名前を置き換えられない')
        for a, b in M.items():  # 引用符ごと丸ごと一致する物だけ
            for o in (json.dumps(a, ensure_ascii=False), json.dumps(a)): t = t.replace(o, json.dumps(b, ensure_ascii=False))
        if t != raw:
            left += 1; print(('残っている ' if check else '直した ') + f)
            if not check: open(f, 'w', encoding='utf-8').write(t)
    print('実名は無い' if not left else f'{left} ファイル'); sys.exit(1 if check and left else 0)
