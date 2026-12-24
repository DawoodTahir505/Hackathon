"""Normalize Karachi station & line catalogues. Python 3.10+, standard library only."""
import json, math, re, os, sys, zipfile, urllib.request, io, collections
from pathlib import Path
repo='https://github.com/ShahzebSpeaks/pakistan-bus-routes'
if len(sys.argv)>1:
 z=zipfile.ZipFile(sys.argv[1])
else:
 z=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen('https://codeload.github.com/ShahzebSpeaks/pakistan-bus-routes/zip/refs/heads/main',timeout=90).read()))
base=z.namelist()[0].split('/')[0]+'/'
def read(p):return json.loads(z.read(base+p))
def dist(a,b):return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*100860)
def poly(s):
 values=[];n=i=0;pt=[0,0]
 for ch in s:
  c=ord(ch)-63
  n|=(c&31)<<i
  if c>=32:i+=5;continue
  part=len(values)%2
  pt[part]+= ~(n>>1) if n&1 else n>>1
  values.append(pt[part]/1e5);n=i=0
 return list(zip(values[::2],values[1::2]))
def slug(s):return re.sub('[^a-z0-9]+','-',s.lower()).strip('-')
def norm(s):
 for a,b in [('sadar','saddar'),('nipa chowrangi','nipa'),('chorangi','chowrangi'),('morh','mor'),('kayemari','keamari'),('keemari','keamari'),('aisha','ayesha'),('kayumabad','qayyumabad'),('bolton','boulton'),('shahrah-e','shahra-e')]:s=s.lower().replace(a,b)
 return slug(s)
def leg_shape(s,t,shape):
 if not s or not t:return [],0,True
 def xy(p):return (p[1]*100860,p[0]*111195)
 def ix(p):
  px,py=xy(p); best=(float("inf"),0)
  for i,(pt,qt) in enumerate(zip(shape,shape[1:])):
   a,b=xy(pt);x,y=xy(qt);u=x-a;v=y-b
   t=max(0,min(1,((px-a)*u+(py-b)*v)/max(0.001,u*u+v*v)))
   best=min(best,(math.hypot(a+t*u-px,b+t*v-py),i+t))
  return best
 (da,a),(db,b)=ix(s),ix(t)
 ar=[s,*shape[math.floor(a)+1:math.ceil(b)],t] if a<b else [s,t]
 length=sum(dist(v,w)for v,w in zip(ar,ar[1:]))
 direct=dist(s,t)
 if a>=b or max(da,db)>280 or length>max(direct*2.1,480+direct*1.5):return [s,t],round(direct*1.17),True
 return ar,round(length),False
routes=[];stops={};lines={};lookup={}; seen=set()
for service in ['breeze','pbs','pink-bus','minibus','chinchi']:
 system='karachi-'+service
 d=read('data/systems/'+system+'.json')
 for r in d['routes']:
  code=r['id'];status=r['status']
  if status not in ['operational','unverified'] or '(Mnzil)' in code:continue
  if code in ['GREEN-EXPRESS','PINK-ACN'] or (service=='minibus' and (code.startswith(('pink-bus','Route-')))):continue
  if service=='pbs':cat='double' if code=='DD1' else r['variant']
  elif service=='breeze':cat=code.lower()
  elif service=='pink-bus':cat='pink'
  elif service=='minibus' and ('category: coach' in str(r.get('notes')) or 'coach' in code.lower()):cat='coach'
  else:cat=service
  f=(r.get('fare_override') or d['fare_rules']).copy()
  if service=='minibus' and not any(v in str(r.get('notes')) for v in ['category: other bus','category: named fleet']):
   f['slabs']=[dict(up_to_km=a,fare=b)for a,b in [(10,50),(30,80),(None,120)]]
  k=cat+'-'+slug(code);num=1
  while k in seen:num+=1;k=cat+'-'+slug(code)+'-'+str(num)
  seen.add(k)
  hours=r.get('hours') or d.get('hours')
  path='data/shapes/'+system+'/'+re.sub('[^A-Za-z0-9_-]+','_',code)+'.json'
  shape=read(path) if base+path in z.namelist() else {}
  geometry=poly(shape.get('polyline',''))
  ids=[]
  for s in r['stops']:
   name=s['name'].strip()
   alias=norm(name)
   lat,lon=s['lat'],s['lon']
   p=[round(lat,6),round(lon,6)] if lat and lon and 24.53<lat<25.55 and 66.48<lon<67.89 else None
   key=alias
   if not key:key='stop'
   i=1
   while key in stops:
    old=stops[key]['p']
    if not p or not old or dist(old,p)<60:break
    i+=1;key=alias+'-'+str(i)
   if key not in stops or not stops[key]['p']:
    stops[key]={'id':key,'name':name,'ur':s.get('name_ur') or '', 'p':p,'approx':str(s.get('coord_source')).startswith('auto:') or not p}
   if not ids or ids[-1]!=key:ids.append(key)
  if len(ids)<2:continue
  lengths=[0];shapes=[];gaps=[]
  for i,(u,v) in enumerate(zip(ids,ids[1:])):
   ar,length,gap=leg_shape(stops[u]['p'],stops[v]['p'],geometry)
   lengths.append(lengths[-1]+length)
   shapes.append(ar)
   if gap:gaps.append(i)
  lines[k]=shapes
  rule={k:v for k,v in f.items()if k in ('min','max','slabs','type','source_url','as_of','flat')and v!=None}
  src=[s['url'] for s in (r.get('sources') or d['sources']) if s.get('url','').startswith('https://')][:2]
  routes.append(dict(id=k,code=code,cat=cat,status=status,stops=ids,m=lengths,gaps=gaps,rule=rule,checked=d['last_verified'],sources=src,hours=(hours['start']+' – '+hours['end'] if hours and hours.get('start')and hours.get('end') else ''),confidence=r.get('stops_confidence','low')))
assert len(routes)>20 and len(stops)>200
assert all(len(r['m'])==len(r['stops']) for r in routes)
def save(f,v):Path('public/data/'+f+'.json').write_text(json.dumps(v,ensure_ascii=False,separators=(',',':')))
# Area labels for typed place search
areas=json.loads(Path("public/map/places.json").read_text())
for lat,lon,name,what in areas:
 if what=='city' or not slug(name) or norm(name) in stops or not (24.74<lat<25.15 and 66.82<lon<67.34): continue
 key='area-'+slug(name)
 stops[key]={'id':key,'name':name,'ur':'','p':[lat,lon],'approx':True,'area':True}
save('network',{'revision':z.comment.decode(),'routes':routes,'stops':list(stops.values())})
save('lines',lines)
Path('public/data/ATTRIBUTION.md').write_bytes(z.read(base+'DATA_LICENSE.md'))
print('Revision',z.comment,'routes',len(routes),collections.Counter(r['cat']for r in routes),'stops',len(stops),'positioned',sum(bool(s['p'])for s in stops.values()))
print('Active routes',[(r['code'],r['m'][-1]//1000,len(r['gaps']))for r in routes if r['status']=='operational'])

Path('core/network.json').write_bytes(Path('public/data/network.json').read_bytes())
