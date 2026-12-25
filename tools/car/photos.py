"""車の写真の置き場所（repo の外。写真は公開しない）。環境変数 CARPHOTO → クラウドの共有フォルダ → Mac の ~/車の写真 の順に探す"""
import os
SHARED = '/mnt/project-files/レースゲーム/車モデル資料'


def folder(cid):
    base = os.environ.get('CARPHOTO') or (SHARED if os.path.isdir(SHARED) else os.path.expanduser('~/車の写真'))
    d = os.path.join(base, cid)
    if not os.path.isdir(d): raise SystemExit(f'写真のフォルダがない: {d}')
    return d
