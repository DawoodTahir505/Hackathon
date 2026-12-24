"""Factual snapshot import from saved, public RastaYaar catalogue pages.
Usage: python3 scripts/data/rastayaar.py /path/to/pages 2026-12-25
Pages are routes, areas, fares and route slugs (without extensions). Requires beautifulsoup4.
"""
import sys, json, re, math, collections, datetime
from pathlib import Path
from bs4 import BeautifulSoup
root = Path(sys.argv[1])
checked = datetime.date.fromisoformat(sys.argv[2]).isoformat()
origin = 'https://www.rastayaar.com'
def page(p):
    return BeautifulSoup((root/p).read_text(), 'html.parser')
def text(a):
    return a.get_text(' ',strip=True)
def jsonfile(path):
    return json.loads(Path(path).read_text())
def store(path,obj):
    Path(path).write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False))
old=jsonfile('core/network.json')
lines=jsonfile('public/data/lines.json')
st={s['id']:s for s in old['stops']}
rr={r['id']:r for r in old['routes']}
cats={'Mini':'minibus','Red Bus':'red','Named':'named','Other':'other','Coach':'coach','EV':'ev','Pink Bus':'pink','BRT':'brt','Double Decker':'double'}
areas={}
def area_key(link,title):
    return 'five-and-half' if title=='5½' else link.split('/')[-1]
for a in page('areas').select('a[href^="/areas/"]'):
    title=text(a.select_one('span'))
    areas[area_key(a['href'],title)]=title
assert len(areas)==738
aliases={
 'nipa-chorangi':'nipa','sher-shah':'shershah','sher-shah-chowk':'shershah','gulbai-chowk':'gulbai',
 'maleer-halt':'malir-halt','saddar':'sadar','korangi-6':'no-6','korangi-no-6':'no-6',
 'khokhrapar':'khokrapar','karachi-university-ku':'karachi-university','mosamiyat':'mosmiat',
 'karachi-press-club':'press-club','sohrab-goth-chorangi':'sohrab-goth','five-star-chorangi':'5-star-chorangi',
 'drigh-road-station':'drigh-road','numaish-chorangi':'numaish','five-star-chorangi-station':'5-star-chorangi',
}
def area(k):
    if k in areas:return k
    a=aliases.get(k,k.removesuffix('-station').replace('chowrangi','chorangi'))
    assert a in areas,(k,a)
    return a
def busid(slug,cat):
    if cat=='pink':return slug
    if cat=='ev':return slug.replace('ev-','ev-ev')
    if cat=='red':return 'ev-r14' if slug=='r-14' else slug.replace('r-','red-r')
    if cat=='brt':return 'green-green' if slug=='green-line' else 'orange-orange'
    if cat=='double':return 'double-dd1'
    return ('coach-' if cat=='coach' else 'minibus-')+{'shiraaz':'sheraz','51-thatta':'51'}.get(slug,slug)
def norm(a):
    return re.sub('[^a-z0-9]','',a.lower().replace('chowrangi','chorangi').replace('saddar','sadar').replace('maleer','malir').replace('keemari','keamari').replace('khokhrapar','khokrapar').replace('aisha','ayesha').replace('morh','mor').replace('jauhar','johar').replace('laal','lal').replace('nata khan','natha khan'))
facts=[]
links=collections.defaultdict(list)
alt=collections.defaultdict(set)
for card in page('routes').select('a[href^="/routes/"]'):
    slug=card['href'].split('/')[-1]
    name,kind,n,price=map(text,card.select('span'))
    cat=cats[kind]
    base=busid(slug,cat)
    source=page(slug)
    labels=[];keys=[]
    for stop in source.select('li a[href^="/areas/"]'):
        value=re.sub(r'^\d+\s*\.\s*','',text(stop))
        k=area(area_key(stop['href'],value))
        keys.append(k);labels.append(value)
        if value!=areas[k]:alt[k].add(value)
        links[k].append(base)
    assert len(keys)==int(n.split()[0]) and price in text(source),(slug,n,price,keys)
    val=list(map(int,re.findall(r'\d+',price)))
    assert val in [[30,200],[80],[80,120]]
    if base not in rr:base=None
    facts.append((slug,name,cat,base,keys,labels,val))
assert len(facts)==82 and len(set(a[0]for a in facts))==82
assert set(areas)==set(links),(set(areas)-set(links))
override={'power-house':'power-house-chowrangi-2','bahria-town':'bahria-town-karachi','dha-city':'dha-city-karachi','toll-plaza':'karachi-toll-plaza-m-9',
 'm9-toll-plaza':'karachi-toll-plaza-m-9','malir-cantt-gate-5':'malir-cantt-check-post-5','malir-cantt-gate-6':'malir-cantt-check-post-6',
 'saudabad':'saudabad-chowrangi','al-asif':'al-asif-square','miran-nakka':'miran-naka','picd':'pidc','model-mor':'model-colony-mor',
 'ziauddin-hospital':'ziauddin-hospital-clifton','abdullah-shah-ghazi-mazar-clifton':'abdullah-shah-ghazi','abdullah-shah-ghazi-mazar':'abdullah-shah-ghazi',
 'guru-mandir':'patel-para-guru-mandir','ibrahim-haidri':'ibrahim-hyderi','malir-halt':'malir-halt','nipa':'nipa','numaish':'numaish-2','nagan-chorangi':'nagan-chowrangi',
 '5-star-chorangi':'five-star-chowrangi','board-office':'board-office','drigh-road':'drigh-road-station',
 'orangi-town-headquarter-terminal':'tmo-office-orangi-town','abdullah-college':'abdullah-college-abdullah-chowrangi',
 'jummah-bazaar-bhayani-center-station':'jummah-bazaar-bayani-center','dolmen-mall':'dolmen-mall-clifton',
 'i-i-chundrigar':'i-i-chundrigar-road','no-6':'korangi-no-6','sadar':'lucky-star-saddar','ned-university':'ned-university',
 'kalaboard':'kalaboard','kala-board':'kalaboard','people-secretariat-chorangi':'peoples-secretariat-chowrangi',
 'jinnah-ave':'jinnah-avenue','model-colony':'model-colony-2','power-house-chorangi':'power-house-chowrangi'}
# The published Green Line stop list starts at Abdullah Chowk and follows the
# reference sequence through Patel Para, without its additional Numaish stop.
gr=next(a for a in facts if a[0]=='green-line')
assert len(gr[4])==21 and gr[4][-1]=='patel-para-guru-mandir-station'
override.update(dict(zip(gr[4],rr['green-green']['stops'])))
index=collections.defaultdict(list)
for s in st.values():
    if s['p'] and not s.get('area'):index[norm(s['name'])].append(s['id'])
def match(k):
    if override.get(k)in st and st[override[k]]['p']:return override[k]
    hits=[]
    for title in [areas[k],*sorted(alt[k])]:
        hits.extend(index[norm(title)])
        if title.endswith(' Station'):hits.extend(index[norm(title[:-8])])
    if not hits:return None
    served=collections.Counter(i for b in links[k] if b in rr for i in rr[b]['stops'])
    best=max(hits,key=lambda i:served[i])
    if not served[best] and len(set(hits))>1:return None
    return best
ref={k:match(k)for k in areas}
# Omit doubtful coordinates rather than draw a spurious cross-city detour.
for k in ('5','five-and-half','no-6','rubi-mor','race-course','itihad-town','police-station','no-3','labour-square','sector-8','yousaf-goth','hub-river-road','saeedabad','muhajir-camp','new-saeedabad','rasheedabad','allah-wali-chorangi','dawood-goth','fareed-colony'):
    if k in ref:ref[k]=None
stops=[]
for k,label in areas.items():
    m=st.get(ref[k],{})
    stops.append(dict(id='ry-'+k,name=label,ur=m.get('ur',''),p=m.get('p'),approx=True,aliases=sorted(alt[k]),base=ref[k]))
mapped={s['id'][3:]:s['p'] for s in stops}
def meters(p,q):
    return math.hypot((p[0]-q[0])*111195,(p[1]-q[1])*100860)
def segments(base,k,h):
    p,q=mapped[k],mapped[h]
    if not p or not q:return [],True
    if base:
        ids=rr[base]['stops']
        def nearest(x):
            return min((meters(st[stop]['p'],x),j)for j,stop in enumerate(ids)if st[stop]['p'])
        d,i=nearest(p);e,j=nearest(q)
        if i<j and d<=130 and e<=130 and not any(a in rr[base]['gaps']for a in range(i,j)):
            path=[p]+[v for leg in lines[base][i:j]for v in leg]+[q]
            if sum(meters(a,b) for a,b in zip(path,path[1:]))<max(700,meters(p,q)*2.4):return path,False
    return [p,q],True
routes=[];shapes={}
for slug,name,cat,base,keys,labels,val in facts:
    ident='ry-'+slug
    disabled=slug in ('r-5','r-6','r-7')
    status='suspended' if disabled else rr[base]['status'] if base else 'unverified'
    src=[origin+'/routes/'+slug]
    if disabled:src.append('https://smta.gos.pk/routes/'+slug[-1])
    rule={'type':'flat' if len(val)==1 else 'choice' if val[0]==80 else 'range','min':val[0],'max':val[-1],'source_url':origin+'/fares'}
    legs=[];gaps=[];m=[0]
    for j,(x,y) in enumerate(zip(keys,keys[1:])):
        segment,gap=segments(base,x,y)
        legs.append(segment)
        if gap:gaps.append(j)
        length=sum(meters(p,q)for p,q in zip(segment,segment[1:]))
        m.append(m[-1]+round(length*(1.17 if gap else 1)))
    shapes[ident]=legs
    routes.append(dict(id=ident,code=name,cat=cat,status=status,stops=['ry-'+k for k in keys],labels=labels,base=base,m=m,gaps=gaps,
                       checked=checked,sources=src,hours='',confidence='guide',rule=rule))
db={'revision':checked,'source':'rastayaar','routes':routes,'stops':stops}
store('core/guide.json',db)
store('public/data/guide.json',db)
store('public/data/guide-lines.json',shapes)
print('Routes, unique areas, listed positions, mapped:',len(routes),len(stops),sum(len(r['stops'])for r in routes),sum(bool(s['p'])for s in stops))
print('Status',collections.Counter(r['status']for r in routes))
print('No earlier counterpart:',[r['id']for r in routes if not r['base']])
print('Unlocated stops',[(k,areas[k])for k in areas if not mapped[k]][:55])

