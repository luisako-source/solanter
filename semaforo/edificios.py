"""Edificios de la Región para el 3D, desde Overture Maps. Uso: pip install pyarrow shapely requests numpy; python semaforo/edificios.py"""
import json,collections
import numpy as np,shapely
import pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc,requests,io,re,time,concurrent.futures as cf,sys
B='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/';S=requests.Session();S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=64,max_retries=4))
class F(io.RawIOBase):
  def __init__(s,k,n): s.k,s.n,s.p=k,n,0
  def seekable(s):return True
  def readable(s):return True
  def tell(s):return s.p
  def seek(s,o,w=0): s.p={0:0,1:s.p,2:s.n}[w]+o;return s.p
  def read(s,n=-1):
    if n<0:n=s.n-s.p
    if n<=0 or s.p>=s.n:return b''
    r=S.get(B+s.k,headers={'Range':f'bytes={s.p}-{min(s.n,s.p+n)-1}'},timeout=90);r.raise_for_status();s.p+=len(r.content);return r.content
ks=[];tok=''
while True:
  x=S.get(B,params={'list-type':2,'prefix':'release/2026-12-16.0/theme=buildings/type=building/',**({'continuation-token':tok} if tok else {})}).text
  ks+=re.findall(r'<Key>([^<]*)</Key>.*?<Size>(\d+)',x);m=re.search('<NextContinuationToken>([^<]*)',x)
  if not m:break
  tok=m[1]
print(len(ks),sum(int(n) for _,n in ks)/1e9)
X0,Y0,X1,Y1=-2.36,37.36,-0.63,38.77
def scan(a):
  k,n=a;f=pq.ParquetFile(F(k,int(n)));md=f.metadata;idx={md.schema.column(i).path:i for i in range(md.num_columns)}
  o=[]
  for g in range(md.num_row_groups):
    r=md.row_group(g);st=lambda p:r.column(idx[p]).statistics
    if st('bbox.xmin').min<=X1 and st('bbox.xmax').max>=X0 and st('bbox.ymin').min<=Y1 and st('bbox.ymax').max>=Y0:o.append((k,int(n),g,r.num_rows))
  return o
t=time.time()
with cf.ThreadPoolExecutor(48) as ex: hits=sum(ex.map(scan,ks),[])
print(time.time()-t,len(hits),sum(h[3] for h in hits))

import numpy as np,shapely
X0,Y0,X1,Y1=-2.36,37.36,-0.63,38.77
def rd(h):
  t=pq.ParquetFile(F(h[0],h[1])).read_row_group(h[2],columns=['height','num_floors','sources','bbox','geometry'])
  b=t['bbox'].combine_chunks();m=pc.and_(pc.and_(pc.less(b.field('xmin'),X1),pc.greater(b.field('xmax'),X0)),pc.and_(pc.less(b.field('ymin'),Y1),pc.greater(b.field('ymax'),Y0)))
  t=t.filter(m)
  return [(x['height'],x['num_floors'],'+'.join(sorted({s['dataset'] for s in x['sources']})),x['geometry']) for x in t.to_pylist()]
t0=time.time()
with cf.ThreadPoolExecutor(12) as ex: R=sum(ex.map(rd,hits),[])
print(time.time()-t0,len(R));
import json,re,math,collections,os,shutil,numpy as np,shapely
from shapely.geometry import Polygon
g=shapely.from_wkb([r[3] for r in R])
# contorno de la Región a partir del mapa (Mercator)
mp=json.load(open('datos/mapa.json'));polys=[]
for m in mp['municipios']:
    for sub in re.findall(r'M([^MZz]*)',m['d']): 
        n=list(map(float,re.findall(r'-?\d+\.?\d*',sub)));polys.append((m['d'][:1],n))
print(mp['municipios'][0]['d'][:80])
k=365.48
def ll(x,y): return ((x-855.7)/k, math.degrees(2*math.atan(math.exp(math.radians((15385.4-y)/k)))-math.pi/2))
P=[Polygon([ll(n[i],n[i+1]) for i in range(0,len(n)-1,2)]).buffer(0) for _,n in polys if len(n)>=6]
reg=shapely.union_all(P).buffer(0.004);print(reg.bounds,reg.area)
shapely.prepare(reg)
c=shapely.centroid(g);cx,cy=shapely.get_x(c),shapely.get_y(c)
ok=shapely.contains_xy(reg,cx,cy);print(ok.sum())
lat0=math.radians(37.9);ax,ay=111320*math.cos(lat0),110990
T=collections.defaultdict(list);D=100
S=1e6
for i in np.nonzero(ok)[0]:
    h,n,_,_=R[i];q=g[i]
    if q.geom_type=='MultiPolygon': q=max(q.geoms,key=lambda z:z.area)
    if q.geom_type!='Polygon': continue
    q=q.simplify(2.2e-6);co=np.asarray(q.exterior.coords)[:-1]
    if len(co)<3: continue
    a=q.area*ax*ay
    if a<12: continue
    tx,ty=math.floor(cx[i]*D),math.floor(cy[i]*D)
    p=np.rint((co-[tx/D,ty/D])*S).astype(int);d=np.vstack([p[:1],np.diff(p,axis=0)]).ravel().tolist()
    # altura en decímetros; 0 si no se sabe
    H=round(n*31) if n and n<40 else round(min(h,60)*10) if h and h>2.2 else 0
    T[tx,ty].append([H]+d)
shutil.rmtree('datos/edificios',ignore_errors=True);os.makedirs('datos/edificios')
tot=0;big=0
for (x,y),v in T.items():
    s=json.dumps(v,separators=(',',':'));tot+=len(s);big=max(big,len(s));open(f'datos/edificios/{x}_{y}.json','w').write(s)
print(len(T),tot/1e6,big/1e3,sum(len(v) for v in T.values()),sum(b[0]>0 for v in T.values() for b in v))
