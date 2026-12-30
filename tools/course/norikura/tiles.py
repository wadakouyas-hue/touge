# 地理院ベクトルタイル z16 を取り、道路中心線を全部書き出す（乗鞍エコーライン）
import math,os,urllib.request,concurrent.futures as cf,json,mapbox_vector_tile as mvt
L0,A0,L1,A1=137.515,36.070,137.665,36.165;N=65536
x=lambda lo:int((lo+180)/360*N);y=lambda la:int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*N)
os.makedirs('/tmp/vt',exist_ok=True)
T=[(i,j) for i in range(x(L0),x(L1)+1) for j in range(y(A1),y(A0)+1)]
def g(t):
  f=f'/tmp/vt/{t[0]}_{t[1]}.pbf'
  if not os.path.exists(f):
    try:open(f,'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/16/{t[0]}/{t[1]}.pbf',timeout=20).read())
    except Exception as e:return str(e)
  return None
with cf.ThreadPoolExecutor(8) as ex:er=[e for e in ex.map(g,T) if e]
print(len(T),'tiles err',er[:3])
la=lambda v:math.degrees(math.atan(math.sinh(math.pi*(1-2*v/N))))
out=[];ann=[]
for t in T:
  f=f'/tmp/vt/{t[0]}_{t[1]}.pbf'
  if not os.path.exists(f):continue
  D=mvt.decode(open(f,'rb').read(),default_options={'y_coord_down':True})
  q=lambda c:(t[0]/N*360-180+c[0]/4096/N*360,la(t[1]+c[1]/4096))
  for ft in D.get('RdCL',{}).get('features',[]):
    G=ft['geometry']
    for l in ([G['coordinates']] if G['type']=='LineString' else G['coordinates']):out.append((ft['properties'],[q(c) for c in l]))
  for ft in D.get('Anno',{}).get('features',[]):
    p=ft['properties'];n=p.get('vt_text') or p.get('vt_name')
    if n and ft['geometry']['type']=='Point':ann.append((n,q(ft['geometry']['coordinates'])))
json.dump(out,open('/tmp/norikura/rcl.json','w'));print(len(out))
print(sorted({(n,round(a,5),round(b,5)) for n,(a,b) in ann if len(n)>1 and not n.replace('.','').isdigit()}))
