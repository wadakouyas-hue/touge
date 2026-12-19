import math, subprocess, json, os, sys
def tile(lat, lon, z):
    n=2**z; x=int((lon+180)/360*n); y=int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n); return x,y
x0,y1=tile(36.665,138.125,16); x1,y0=tile(36.745,138.225,16)
feats=[]
for x in range(x0,x1+1):
  for y in range(y0,y1+1):
    f=f"rd_{x}_{y}.json"
    if not os.path.exists(f):
      subprocess.run(["curl","-sS","--max-time","30","-o",f,f"https://cyberjapandata.gsi.go.jp/xyz/experimental_rdcl/16/{x}/{y}.geojson"])
    try: feats+=json.load(open(f))['features']
    except Exception as e: pass
print('tiles',(x1-x0+1)*(y1-y0+1),'feats',len(feats))
json.dump(feats,open('roads_all.json','w'),ensure_ascii=False)
from collections import Counter
c=Counter((f['properties']['rdCtg'],f['properties']['rnkWidth']) for f in feats); print(c.most_common(20))
pref=[f for f in feats if f['properties']['rdCtg'] in ('都道府県道','主要道路(都道府県道)') or '県道' in f['properties']['rdCtg']]
print('pref',len(pref)); print(Counter(f['properties']['rdCtg'] for f in feats))
print(Counter((f['properties']['name'],f['properties']['comName'],f['properties']['rtCode']) for f in feats if f['properties']['rdCtg']!='市区町村道等').most_common(30))
