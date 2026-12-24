"""Create clipped Karachi map layers. pip install mapbox-vector-tile mercantile shapely.
Use a local directory containing OpenMapTiles-format files named z-x-y."""
import sys,math,json,collections
from pathlib import Path
from shapely.geometry import box,shape
import mapbox_vector_tile as mvt
import mercantile as mt
root=Path(sys.argv[1])
out=Path('public/map')
out.mkdir(exist_ok=True,parents=True)
labels=[]
def path(g):
 if g.is_empty:return ''
 if g.geom_type=='Polygon':return path(g.exterior)+''.join(map(path,g.interiors))
 if hasattr(g,'geoms'): return ''.join(map(path,g.geoms))
 if len(g.coords)<2:return ''
 return 'M'+' '.join(str(round(x))+','+str(round(y))for x,y in g.coords)+('Z' if g.is_ring else '')
for file in sorted(root.glob('*')):
 z,x,y=map(int,file.name.split('-'))
 if z==13:continue
 v=mvt.decode(file.read_bytes(),default_options={'y_coord_down':True})
 layers=collections.defaultdict(list)
 for layer in ['water','waterway','landcover','landuse','aeroway','transportation','place']:
  for f in v.get(layer,{}).get('features',[]):
   tag=f['properties'];cls=tag.get('class')
   if layer=='place':
    if z!=12:continue
    a,b=f['geometry']['coordinates']
    name=tag.get('name:en') or tag.get('name','')
    if not(0<=a<4096 and 0<=b<4096) or not name.isascii() or not name or len(name)>37:continue
    lng,lat=mt.ul(x+a/4096,y+b/4096,z)
    labels.append([round(lat,5),round(lng,5),name,cls])
    continue
   if layer=='transportation':
    key={'motorway':'highway','trunk':'highway','primary':'main','secondary':'second','tertiary':'local','rail':'rail','minor':'small','busway':'local','service':'small'}.get(cls)
   elif layer=='water':key='water'
   elif layer=='waterway':key='river'
   elif layer=='aeroway':key='runway' if cls=='runway' else None
   elif cls in ['park','forest','grass','wood','wetland','recreation_ground','playground','stadium','cemetery','pitch','garden','golf_course','scrub']:key='green'
   elif cls in ['hospital','university','school','college','military','industrial','retail']:key='plot'
   elif cls=='sand':key='sand'
   else: continue
   if not key: continue
   g=shape(f['geometry'])
   if not g.is_valid:g=g.buffer(0)
   g=g.simplify(1.2)
   if g.area>0 and g.area<280: continue
   layers[key].append(path(g))
 (out/(file.name+'.json')).write_text(json.dumps({k:''.join(s) for k,s in layers.items()},separators=(',',':')))
(out/'places.json').write_text(json.dumps(labels,separators=(',',':')))
print(len(labels))
keys=['12-'+str(x)+'-'+str(y) for x in range(2809,2813)for y in range(1754,1758)]
(out/'central.json').write_text(json.dumps({k:json.loads((out/(k+'.json')).read_text())for k in keys},separators=(',',':')))
