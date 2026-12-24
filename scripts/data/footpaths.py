"""Build compact Karachi walking tiles and a local landmark index.
python3 -m pip install osmium
python3 scripts/data/footpaths.py pakistan-latest.osm.pbf
OSM contributors, ODbL 1.0. Source https://download.geofabrik.de/asia/pakistan.html
"""
import sys, osmium, json, collections, math, re
from pathlib import Path
dest = Path("public/walk")
dest.mkdir(exist_ok=True,parents=True)
paths = collections.defaultdict(list)
points = {}
places = {}
blocked = set()
classes = set("residential living_street unclassified tertiary secondary primary pedestrian footway steps path service track crossing primary_link secondary_link tertiary_link road".split())
restricted = {'private','no','customers','military','permit','delivery','agricultural','forestry','students','residents','destination'}
def inside(lat,lon):
    return 24.725 < lat < 25.20 and 66.82 < lon < 67.48
def invalid(t):
    return t.get('foot') in restricted or (t.get('access') in restricted and t.get('foot') not in ('yes','permissive','designated'))
def point(t,lat,lon):
    kind = t.get("amenity") or t.get('tourism') or t.get('place') or t.get('shop') or t.get('leisure') or t.get('railway')
    if kind not in ('hospital','university','college','neighbourhood','suburb','school','museum','mall','bus_station','stadium','park','station','clinic','attraction','marketplace','theatre','library','town','cinema','sports_centre','courthouse','hotel','department_store','supermarket','public_building','townhall'):return
    name = (t.get('name:en') or t.get('name') or '').strip()
    if not name or len(name)<3 or len(name)>77 or name.lower()==kind:return
    key=(name.lower(),round(lat,3),round(lon,3))
    places[key]=[name,round(lat,6),round(lon,6),kind,t.get('name:ur','')[:80]]
class OSM(osmium.SimpleHandler):
    def node(self,n):
        if not inside(n.location.lat,n.location.lon):return
        if invalid(n.tags) or n.tags.get("barrier") in ("wall","fence","retaining_wall","hedge","block","city_wall","border_control"):blocked.add(n.id)
        if n.tags.get('name'):point(n.tags,n.location.lat,n.location.lon)
    def way(self,w):
        if not w.nodes or not w.nodes[0].location.valid() or not inside(w.nodes[0].lat,w.nodes[0].lon):return
        t=w.tags
        if t.get('name') and not t.get('highway') and len(w.nodes)>=3:
            p=[(n.lat,n.lon)for n in w.nodes if n.location.valid()]
            point(t,sum(a for a,b in p)/len(p),sum(b for a,b in p)/len(p))
        kind=t.get('highway')
        if not kind or (kind not in classes and t.get('foot') not in ('yes','designated')) or invalid(t) or t.get('area')=='yes' or t.get('service') in ['driveway','parking_aisle','drive-through'] or t.get('construction') or t.get('proposed') or t.get('oneway:foot') in ('yes','-1'):return
        if kind in ('primary','primary_link') and not t.get('sidewalk') and t.get('foot') not in ('yes','designated'):return
        if t.get('sidewalk')=='no' and kind in ('primary','secondary','primary_link','secondary_link'):return
        name = t.get('name:en') or t.get('name') or ('Steps' if kind=='steps' else 'Footpath' if kind in ['footway','pedestrian','path'] else '')
        current=None
        for n in w.nodes:
            if n.ref in blocked or not n.location.valid():current=None;continue
            y,x=round(n.lat*1e6),round(n.lon*1e6)
            v=points.setdefault(n.ref,len(points))
            if current:
                prev,py,px=current
                if prev!=v and 0 < (py-y)**2+(px-x)**2 < 5000**2:
                    for cell in {(py//25000,px//25000),(y//25000,x//25000)}:
                        paths[cell].append((prev,py,px,v,y,x,name[:80]))
            current=(v,y,x)
OSM().apply_file(sys.argv[1],locations=True,idx='sparse_mem_array')
def write(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')))
tiles=[]
for (y,x),edges in sorted(paths.items()):
    nodes={};local=[];routes=[];names={}
    def idx(v,a,b):
        if v not in nodes:
            nodes[v]=len(nodes)
            local.extend((v,a-y*25000,b-x*25000))
        return nodes[v]
    for a,b,c,d,e,f,name in edges:
        routes.extend((idx(a,b,c),idx(d,e,f),names.setdefault(name,len(names))))
    key=str(y)+'-'+str(x)
    write(dest/(key+'.json'),[local,routes,list(names)])
    tiles.append(key)
write(dest/'index.json',tiles)
write(Path('public/data/landmarks.json'),sorted(places.values()))
print(len(tiles),'tiles',len(points),'nodes',len(places),'landmarks')

