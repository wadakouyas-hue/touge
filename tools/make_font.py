# 画面の字（Noto Sans JP）を、ゲームに出てくる文字だけに減らして fonts/ に置く。
# 使い方: npm pack @fontsource/noto-sans-jp を展開し、python3 tools/make_font.py <展開した package/files>
# 新しい文字を足した時に実行し直す（しなくても、無い文字は Mac の字で出る）
import glob, os, re, subprocess, sys
src = sys.argv[1]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(root)
text = ''.join(open(f, encoding='utf-8').read() for f in ['index.html', *glob.glob('js/**/*.js', recursive=True)])
chars = ''.join(sorted({c for c in text if ord(c) > 0x2e7f})) + ''.join(map(chr, range(0x3041, 0x30ff)))
open('/tmp/_chars.txt', 'w', encoding='utf-8').write(chars)
for w in (300, 500, 700, 900):
    subprocess.run([sys.executable, '-m', 'fontTools.subset', f'{src}/noto-sans-jp-japanese-{w}-normal.woff2', '--text-file=/tmp/_chars.txt', '--flavor=woff2', '--layout-features=palt,vert', f'--output-file=fonts/noto-jp-{w}.woff2'], check=True)
    print(w, os.path.getsize(f'fonts/noto-jp-{w}.woff2') // 1024, 'KB')
# 細い字（開始画面）の英小文字。Montserrat は数字と A〜Z だけなので、足りない分に使う
subprocess.run([sys.executable, '-m', 'fontTools.subset', f'{src}/noto-sans-jp-latin-300-normal.woff2', '--unicodes=U+20-7E', '--flavor=woff2', '--output-file=fonts/noto-latin-300.woff2'], check=True)
