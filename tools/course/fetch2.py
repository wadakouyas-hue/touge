# 汎用: 範囲を指定して地理院 道路中心線タイル(z16)を取得し roads_all.json に。使い方: python3 fetch2.py lon0 lat0 lon1 lat1
import math, json, os, sys, urllib.request, concurrent.futures as cf
lon0,lat0,lon1,lat1=map(float,sys.argv[1:5])
def tile(lat, lon, z):
    n=2**z; return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
x0,y1=tile(lat0,lon0,16); x1,y0=tile(lat1,lon1,16)
def get(xy):
    x,y=xy; f=f"rd_{x}_{y}.json"
    if not os.path.exists(f):
        try: open(f,'wb').write(urllib.request.urlopen(f"https://cyberjapandata.gsi.go.jp/xyz/experimental_rdcl/16/{x}/{y}.geojson",timeout=30).read())
        except Exception: open(f,'w').write('{"features":[]}')
    try: return json.load(open(f))['features']
    except Exception: return []
feats=[]
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(get,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): feats+=r
print('tiles',(x1-x0+1)*(y1-y0+1),'feats',len(feats))
json.dump(feats,open('roads_all.json','w'),ensure_ascii=False)
