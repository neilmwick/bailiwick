import collections
import json,re,numpy as np,collections
from shapely.geometry import shape,Polygon,LineString,Point,box,mapping,MultiPolygon
from shapely.ops import unary_union,transform,split,linemerge
from shapely.validation import make_valid
R=6378137
mx=lambda lon:np.radians(lon)*R
my=lambda lat:R*np.log(np.tan(np.pi/4+np.radians(lat)/2))
M=lambda p:(float(mx(p[0])),float(my(p[1])))
EX={'pa':(-9006000,4779000,736000,460000),'se':(-8690000,4795000,400000,250000),'wide':(-10090000,4055000,2080000,1300000)}
bx=box(-10090000,4055000,-10090000+2080000,4055000+1300000)
rnd=lambda ring:[[round(x),round(y)] for x,y in ring]
def flat(g):
    out=[]
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type=='Polygon' and p.area>2e6: out+= [rnd(p.exterior.coords)]+[rnd(i.coords) for i in p.interiors if i.area if False or Polygon(i).area>2e6]
    return out
# ---------- counties ----------
t=json.load(open('topo.json')); ob=list(t['objects'].values())[0]['geometries']
sx,sy=t['transform']['scale'];tx,ty=t['transform']['translate']
arcs=[]
for a in t['arcs']:
    x=y=0;o=[]
    for d in a: x+=d[0];y+=d[1];o.append((x*sx+tx,y*sy+ty))
    arcs.append(o)
def ring(r):
    o=[]
    for i in r:
        a=arcs[i] if i>=0 else arcs[~i][::-1]
        o+=a if not o else a[1:]
    return o
def geom(g):
    P=[g['arcs']] if g['type']=='Polygon' else g['arcs']
    ps=[]
    for p in P:
        rs=[ring(r) for r in p]
        if len(rs[0])>=4: ps.append(Polygon(rs[0],[r for r in rs[1:] if len(r)>=4]))
    return make_valid(unary_union([make_valid(p) for p in ps]))
SM={'And','Of','The','From','To','In'}
def tc(s):
    s=s.replace(' (ext)','')
    def w(m):
        q=m.group(0)
        q=q[0]+q[1:].lower()
        q=re.sub(r"^(Mc)(\w)",lambda k:k.group(1)+k.group(2).upper(),q)
        q=re.sub(r"^(O')(\w)",lambda k:k.group(1)+k.group(2).upper(),q)
        return q
    s=re.sub(r"[A-Z][A-Z']+",w,s)
    return s.replace('Mckean','McKean').replace('Dekalb','DeKalb').replace(' And ',' and ').replace('Pa Nca 1','No county').replace('Ii','II')
def ch(s):
    s=re.sub(r"\b(?!PA\b|VA\b|MD\b|NJ\b|NY\b|DE\b|NC\b|SC\b|CT\b|OH\b|KY\b|TN\b|IN\b|IL\b|WV\b|US\b|NCA\b|ID\b|II\b|III\b)[A-Z][A-Z']+(?: [A-Z][A-Z']+)*",lambda m:tc(m.group(0)),s)
    s=re.sub(r'Non-County Area \d+','unorganized land',s)
    return s.replace('PA ','Pennsylvania ').replace('VA.','Virginia.').strip()
G=[geom(g) for g in ob]
pr=[g['properties'] for g in ob]
pa_now=unary_union([G[i].buffer(300) for i,p in enumerate(pr) if p['s']=='PA' and p['e']>18800000 and p['b']<18800000]).buffer(-300)
print('PA area km2 3857',pa_now.area/1e6)
# families: the colonial county each later one was mostly cut from
roots=[(i,p) for i,p in enumerate(pr) if p['s']=='PA' and p['b']<=17731231<=p['e']]
print('1773:',[p['n'] for i,p in roots])
FAM={}
first={}
for i,p in enumerate(pr):
    if p['s']=='PA' and (p['n'] not in first or p['b']<pr[first[p['n']]]['b']): first[p['n']]=i
rn=[p['n'] for i,p in roots]
for n,i in first.items():
    if n in rn: FAM[n]=n; continue
    FAM[n]=max(roots,key=lambda r:G[r[0]].intersection(G[i]).area)[1]['n']
print(collections.Counter(FAM.values())); print(FAM)
cty=[];claims=[]
for i,(g,p) in enumerate(zip(ob,pr)):
    A=[g['arcs']] if g['type']=='Polygon' else g['arcs']
    a3=G[i].area
    r=G[i].representative_point() if G[i].area else Point(0,0)
    big=max((q for q in (G[i].geoms if hasattr(G[i],'geoms') else [G[i]]) if q.geom_type=='Polygon'),key=lambda q:q.area,default=None)
    if big is None: continue
    c=big.centroid
    if not big.contains(c): 
        from shapely.ops import polylabel
        try: c=polylabel(big,2000)
        except Exception: c=r
    fam=rn.index(FAM[p['n']]) if p['s']=='PA' and p['n'] in FAM else -1
    cl=0
    if p['s']!='PA':
        it=G[i].intersection(pa_now); 
        if it.area>6e8: cl=1; claims.append([len(cty),flat(it.simplify(200))])
    cty.append([tc(p['n']),p['s'],p['b'],p['e'],round(p['a'] or 0),ch(p['c'] or ''),A,round(c.x),round(c.y),round(np.sqrt(big.area/np.pi)),fam,cl])
print('claims',[(cty[c][0],cty[c][1],cty[c][2],cty[c][3]) for c,_ in claims])
# ---------- water ----------
land=[make_valid(shape(f['geometry'])) for f in json.load(open('dl/ne_10m_land.json'))['features']]
b2=box(-91,34,-71.5,43.6)
lon=unary_union([l.intersection(b2) for l in land])
lk=unary_union([make_valid(shape(f['geometry'])).intersection(b2) for f in json.load(open('dl/ne_10m_lakes.json'))['features'] if shape(f['geometry']).intersects(b2) and (f['properties'].get('name') or '') in('Lake Erie','Lake Ontario','Lake Huron','Lake Michigan','Lake Saint Clair','Cayuga Lake','Seneca Lake','Oneida Lake','Lake St. Clair','Lake Champlain','Lake George','Otsego Lake','Keuka Lake','Canandaigua Lake','Skaneateles Lake','Owasco Lake','Chautauqua Lake')])
tr=lambda g:transform(lambda x,y,z=None:(mx(np.asarray(x)),my(np.asarray(y))),g)
water=unary_union([bx.difference(tr(lon)),tr(lk).intersection(bx)]).simplify(250)
# ---------- rivers ----------
rv=json.load(open('rivers.json'))
sea=water.buffer(-900)
def pack(rs):
    o=[]
    for a,p in rs:
        l=LineString(p)
        if sea.contains(l): continue
        q=[p[0][0],p[0][1]]
        for u,v in zip(p,p[1:]): q+=[v[0]-u[0],v[1]-u[1]]
        o.append([a]+q)
    o.sort(key=lambda r:-r[0]); return o
# a close-up grid does not see the whole basin: take a big river's size from the wide grid
from shapely.strtree import STRtree
CUT={}
RAW={k:[a for a,p in rv[k]] for k in('pa','se')}
big=[(a,LineString(p)) for a,p in rv['wide'] if a>2500]; tree=STRtree([b[1] for b in big])
DN={k:{tuple(p[0]):[i] for i,(a,p) in enumerate(rv[k])} for k in('pa','se')}
for k in('pa','se'):
    X0,Y0,W_,H_={'pa':(-9006000,4779000,736000,460000),'se':(-8690000,4795000,400000,250000)}[k]
    edge=lambda p:min(p[0]-X0,X0+W_-p[0],p[1]-Y0,Y0+H_-p[1])<15000
    ups=collections.defaultdict(list)
    for i,r in enumerate(rv[k]): ups[tuple(r[1][-1])].append(i)
    order=sorted(range(len(rv[k])),key=lambda i:rv[k][i][0]); cut={}
    for i in order: cut[i]=edge(rv[k][i][1][0]) or any(cut.get(j) for j in ups[tuple(rv[k][i][1][0])])
    for i,r in enumerate(rv[k]):
        if not cut[i]: continue
        l=LineString(r[1]); P=[l.interpolate(q,normalized=True) for q in(.1,.3,.5,.7,.9)]; best=(1300,0)
        for j in tree.query(l.buffer(1300)):
            d=[big[j][1].distance(p) for p in P]
            if max(d)<1500 and sum(d)<3000: best=min(best,(sum(d)/5,big[j][0]))
        if not best[1]:
            hit=[min(((big[j][1].distance(p),big[j][0]) for j in tree.query(p.buffer(1300))),default=(9e9,0)) for p in P]
            if max(h[0] for h in hit)<1300 and sum(h[0] for h in hit)<3000: best=(0,min(h[1] for h in hit))
        r[0]=max(r[0],best[1])
    CUT[k]=cut
    # a river only grows on its way down
    for i in sorted(order,key=lambda i:rv[k][i][0]):
        q=i
        for _ in range(3000):
            n=[j for j in DN[k].get(tuple(rv[k][q][1][-1]),[])]
            if not n or rv[k][n[0]][0]>=rv[k][q][0]: break
            rv[k][n[0]][0]=rv[k][q][0]; q=n[0]
rivers={k:pack(v) for k,v in rv.items()}
# ---------- true banks ----------
from shapely.geometry import Polygon as Pg
banks=unary_union([Pg(p[0],p[1:]).buffer(0) for p in json.load(open('banks.json'))])
tide=box(float(mx(-75.66)),4806000,float(mx(-74.6)),4905000)      # the tidal Delaware: the survey's banks, not the small-scale coast
low=box(float(mx(-75.66)),4806000,float(mx(-74.6)),4851500)
water=unary_union([water.difference(tide),banks.intersection(low.buffer(300))]).buffer(0)
wide=banks.difference(box(float(mx(-75.66)),4700000,float(mx(-74.6)),4851000))
# ---------- named streams: each name follows its own line ----------
LOG=[]; AR=[]
from named import on,cover
def streams():
    BAND={'A':(190,2600),'B':(90,270),'C':(36,135)}
    N=[l.rstrip('\n').split('|') for l in open('streams.txt') if l.strip() and l[0]!='#']
    lv={}
    for k in('pa','se'):
        seg=[(a*.58,[tuple(q) for q in p]) for a,p in rv[k]]; up=collections.defaultdict(list)
        for i,(a,p) in enumerate(seg): up[p[-1]].append(i)
        lv[k]=(seg,up)
    sx0,sy0,sw,sh=EX['se']; rows=[]
    for n,x,y,b,*sheet in N:
        x,y=-int(x)*100,int(y)*100
        k='se' if sx0+6000<x<sx0+sw-6000 and sy0+6000<y<sy0+sh-6000 and not (b.isdigit() and int(b)>3000) else 'pa'
        if sheet: k=sheet[0]
        lo,hi=BAND[b] if b in BAND else (int(b)*.6,int(b)*1.6); R=(32000 if b.isdigit() and int(b)>=9000 else 8500 if b.isdigit() else 4300)
        rows.append([n,x,y,k,lo,hi,R,int(b) if b.isdigit() else (lo*hi)**.5])
    rows.sort(key=lambda r:-r[7]); taken={'pa':{},'se':{}}; miss=[]
    # name and water are paired all at once, so that two creeks with neighbouring mouths cannot trade names
    from scipy.optimize import linear_sum_assignment
    def cost(r,k,i,a,p):
        d=np.hypot(p[-1][0]-r[1],p[-1][1]-r[2])
        if d>=r[6] or (k=='se' and CUT['se'][i]): return 1e6            # a river that runs off the sheet is named on the statewide one
        sure=r[5]/r[4]<3
        if sure: a=min((a,RAW[k][i]*.58),key=lambda v:abs(np.log(v/r[7])))
        if not r[4]<=a<=r[5]: return 1e6
        return d/(2500 if sure else 700)+(1.6 if sure else .5)*abs(np.log(a/r[7]))+(0 if cover(r[0],p)>.6 else 6)
    for k in('se','pa'):
        R=[r for r in rows if len(r)==8 and (r[3]==k or k=='pa')]; seg=lv[k][0]
        K=np.array([[cost(r,k,i,a,p) for i,(a,p) in enumerate(seg)] for r in R])
        for u,v in zip(*linear_sum_assignment(K)):
            r=R[u]; r[3]=k
            if K[u,v]>=1e6: continue
            r.append(int(v)); taken[k][int(v)]=r[0]; p=seg[v][1][-1]; LOG.append((r[0],k,round(r[7]),round(seg[v][0]),round(np.hypot(p[0]-r[1],p[1]-r[2]))))
    for r in rows:
        if len(r)==8: miss.append((r[0],r[3],round(r[7]),sorted((round(np.hypot(p[-1][0]-r[1],p[-1][1]-r[2])),round(a)) for a,p in lv[r[3]][0])[:3])); r.append(None)
    # where two unlike waters of a like size meet, say so: which is which must be checked by hand
    for r in rows:
        if r[8] is None: continue
        seg,up=lv[r[3]]; a,p=seg[r[8]]; b=[j for j in up[p[-1]] if j!=r[8] and r[4]<=seg[j][0]<=r[5]]
        if b: print('FORK',r[0],'|',round(r[7]),'| has',round(a),'| other',[(round(seg[j][0]),taken[r[3]].get(j)) for j in b],r[1],r[2])
    out=[]
    own=[(r[0],LineString(lv[r[3]][0][r[8]][1]),lv[r[3]][0][r[8]][0]) for r in rows if r[8] is not None]; ot=STRtree([o[1] for o in own])
    def theirs(p,n,a):
        """does this reach already belong to another name, on either sheet?"""
        l=LineString(p); q=[l.interpolate(t,normalized=True) for t in(.2,.4,.6,.8)]
        return any(own[j][0]!=n and .6<own[j][2]/a<1.7 and max(own[j][1].distance(x) for x in q)<330 for j in ot.query(l.buffer(330)))
    for r in rows:
        if r[8] is None: continue
        seg,up=lv[r[3]]; i=r[8]; path=list(seg[i][1])
        while True:
            u=[j for j in up[seg[i][1][0]] if j not in taken[r[3]] and cover(r[0],seg[j][1])>.45]
            if not u and cover(r[0],path)<.1: u=[j for j in up[seg[i][1][0]] if j not in taken[r[3]]]      # nothing named yet: still in a modern reservoir
            if not u: break
            j=max(u,key=lambda j:seg[j][0])
            path=seg[j][1][:-1]+path; i=j
        AR.append((r[0],r[3],round(r[7]),round(RAW[r[3]][r[8]]*.58),round(LineString(path).length*.76/1000)))
        while len(path)>2 and not on(r[0],*path[0]) and not on(r[0],*path[1]): path=path[1:]      # the head carries another name, or none
        cv=cover(r[0],path,40)
        if cv<.8: print('UNPROVED',r[0],r[3],round(seg[r[8]][0]),'covered',round(cv,2),r[1],r[2])
        l=LineString(path).simplify(130); q=[(round(a),round(b)) for a,b in l.coords]
        d=[q[0][0],q[0][1]]
        for u,v in zip(q,q[1:]): d+=[v[0]-u[0],v[1]-u[1]]
        out.append([r[0].replace(' (east)',''),round(r[7]/.58) if r[7]>=9000 or r[5]/r[4]<3 else round(RAW[r[3]][r[8]]),*d])
    print('BAND',[q for q in AR if q[2]==703 or q[4]<1.0*q[3]**.5*.55])
    print('streams',len(out),'missed',miss); print('LOOSE',[l for l in LOG if l[4]>2500 or not .72<l[3]/l[2]<1.4 and l[2] not in(703,156,70)]); return out
STREAMS=streams()# ---------- routes ----------
par=np.load('par.npz')
def node(n,ll):
    x0,y0,w,h=EX[n]; res=w/2720; x,y=M(ll); return int((x-x0)/res),int((y0+h-y)/res)
ACC={}
def down(ll,to,n='wide',rad=9):
    """follow the traced river downstream from near ll to near `to`"""
    P=par[n]; x0,y0,w,h=EX[n]; res=w/2720
    if n not in ACC:
        A=np.zeros(len(P)); 
        for a,p in rv[n]:
            for x,y in p: pass
        ACC[n]=[(a,LineString(p)) for a,p in rv[n]]
    pt=Point(M(ll)); c=max((x for x in ACC[n] if x[1].distance(pt)<rad*res),key=lambda x:x[0])
    s=c[1].interpolate(c[1].project(pt)); i=int((s.x-x0)/res)+int((y0+h-s.y)/res)*2720
    T=np.array(M(to)); o=[];best=(1e18,0)
    while i>=0 and len(o)<6000:
        x,y=x0+(i%2720+.5)*res,y0+h-(i//2720+.5)*res; o.append((x,y)); d=np.hypot(*(np.array((x,y))-T))
        if d<best[0]: best=(d,len(o))
        i=P[i]
    print('  river',ll,'->',to,'miss km',round(best[0]*.76/1000,1),'pts',best[1])
    o=np.array(o[:best[1]])
    for _ in range(3): o[1:-1]=(o[:-2]+2*o[1:-1]+o[2:])/4
    return [tuple(p) for p in LineString(o).simplify(res*.8).coords]
def road(*pts):
    P=np.array([M(p) for p in pts]); 
    if len(P)==2: return [tuple(p) for p in P]
    Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]; n=max(3,int(np.hypot(*(c-b))/9000))
        for t in np.linspace(0,1,n,endpoint=False): o.append(tuple(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)))
    return o+[tuple(P[-1])]
PHL=(-75.148,39.95);LAN=(-76.3055,40.038);WRI=(-76.51,40.028);YOR=(-76.7277,39.963);HAR=(-76.889,40.2565);CAR=(-77.189,40.2015);SHI=(-77.52,40.0506);CHA=(-77.661,39.9376);HAG=(-77.72,39.642);WAT=(-77.822,39.598);WIN=(-78.163,39.186);STA=(-79.072,38.15);BIG=(-79.941,37.271);SAL=(-80.243,36.095);SLB=(-80.474,35.671)
BED=(-78.504,40.0187);LIG=(-79.238,40.243);PIT=(-80.006,40.4417);CUM=(-78.765,39.6506);RED=(-79.885,40.022);HTN=(-76.983,39.8007)
valley=[HAG,WAT,(-77.964,39.456),WIN,(-78.36,38.99),(-78.506,38.88),(-78.67,38.648),(-78.869,38.449),STA,(-79.443,37.784),(-79.68,37.527),BIG]
bradd=[CUM,(-79.04,39.70),(-79.41,39.72),(-79.587,39.816),(-79.66,39.88),(-79.592,40.017),(-79.60,40.20),(-79.853,40.398)]
R_={}
def rt(id,label,pts,kind='road',lab=None): R_[id]={'label':label,'kind':kind,'d':[[round(x),round(y)] for x,y in pts],'lab':lab}
rt('swedes','Ships from Gothenburg, 1638',road((-74.2,38.3),(-75.02,38.86),(-75.2,39.15),(-75.52,39.45),(-75.53,39.72)),'sea')
rt('ships','Immigrant ships for Philadelphia',road((-73.0,37.9),(-74.6,38.55),(-75.05,38.87),(-75.22,39.15),(-75.53,39.45),(-75.52,39.62),(-75.36,39.83),PHL),'sea','Rotterdam, by way of Cowes')
rt('germantown','Philadelphia to Germantown',road(PHL,(-75.173,40.036)))
rt('pequea','Mennonites to the Pequea',road(PHL,(-75.48,40.03),(-75.80,39.98),(-76.22,39.95)))
s1=down((-75.31,42.33),(-76.732,40.191)); s2=down((-76.42,40.41),(-76.732,40.191),'pa',14)[::-1]
rt('schoharie','Schoharie to Tulpehocken',road((-74.313,42.666),(-74.62,42.60),(-74.98,42.45),(-75.31,42.33))+s1+s2+road((-76.42,40.41),(-76.19,40.365))[0:],'river')
rt('ulster','Ulster families to the Susquehanna',road((-75.562,39.66),(-75.95,39.80),(-76.22,39.88),(-76.55,40.10),(-76.83,40.24),(-77.189,40.2015),(-77.52,40.05),(-77.72,39.82)))
rt('walk','The Walk of 1737',road((-74.985,40.265),(-75.17,40.45),(-75.35,40.60),(-75.52,40.72),(-75.62,40.79),(-75.74,40.88)))
rt('wagon','Great Wagon Road',road(PHL,(-75.48,40.04),(-75.70,40.006),(-76.02,39.987),LAN,WRI,YOR,HTN,(-77.23,39.81),(-77.47,39.737),*valley,(-79.892,36.998),(-80.02,36.70),(-80.14,36.295),SAL,SLB))
rt('valleyroad','Harris’s Ferry and the Cumberland Valley',road(LAN,(-76.60,40.15),HAR,CAR,SHI,CHA,(-77.728,39.79),HAG))
rt('monocacy','Monocacy Road',road(HTN,(-77.17,39.658),(-77.41,39.414),(-77.80,39.43),WIN))
rt('wachovia','Moravians, Bethlehem to Wachovia, 1753',road((-75.378,40.617),(-75.927,40.336),(-76.42,40.34),HAR,CAR,SHI,(-77.728,39.79),*valley[1:],(-79.892,36.998),(-80.02,36.70),(-80.25,36.20)))
rt('braddock','Braddock’s Road, 1755',road(*bradd))
rt('burd','Burd’s road to Redstone, 1759',road((-79.66,39.88),(-79.76,39.95),RED))
rt('forbes','Forbes Road, 1758',road(CAR,SHI,(-77.86,39.93),(-77.962,40.063),(-78.23,40.02),BED,(-78.65,40.05),(-78.90,40.08),LIG,(-79.60,40.33),PIT))
rt('yankee','Connecticut families to Wyoming',road((-72.68,41.76),(-73.45,41.55),(-73.98,41.51),(-74.32,41.40),(-74.695,41.36),(-74.80,41.32),(-75.07,41.37),(-75.40,41.36),(-75.70,41.33),(-75.885,41.246)))
oh=down(PIT,(-88.13,37.70),rad=14)
rt('ohio','Down the Ohio',oh,'river')
rt('redstone','Redstone to Pittsburgh by the Monongahela',down(RED,PIT,'pa',10),'river')
rt('penroad','The Pennsylvania Road',road(PHL,(-75.48,40.04),(-76.02,39.987),LAN,HAR,CAR,SHI,CHA,(-77.962,40.063),BED,LIG,(-79.545,40.30),PIT))
rt('gap','Wilderness Road',road(BIG,(-80.41,37.13),(-80.945,36.94),(-81.52,36.83),(-81.975,36.71),(-82.60,36.62),(-83.675,36.604),(-83.90,36.95),(-84.51,37.464),(-84.72,37.76),(-85.76,38.25)))
rt('gap2','To Boonesborough',road((-83.90,36.95),(-84.25,37.45),(-84.265,37.90),(-84.50,38.047)))
rt('national','National Road, 1811–1818',road(CUM,(-79.04,39.70),(-79.41,39.72),(-79.72,39.90),RED,(-80.246,40.174),(-80.72,40.07)))
rt('ohiofarms','To the Ohio backbone',road(PIT,(-80.70,40.70),(-81.375,40.80),(-81.935,40.805)))
rt('zane','Zane’s Trace',road((-80.72,40.07),(-81.58,40.02),(-82.01,39.94),(-82.60,39.71),(-82.98,39.33),(-83.75,38.65)))
rt('canada','To Upper Canada',road(LAN,HAR,(-76.795,40.88),(-77.03,41.23),(-77.10,41.80),(-77.3,42.33),(-78.0,42.75),(-78.9,42.92),(-79.6,43.15),(-80.15,43.24)))
# ---------- lines on the ground, by hand ----------
blue=[(-74.70,41.28),(-74.95,41.09),(-75.13,40.965),(-75.29,40.865),(-75.45,40.81),(-75.61,40.782),(-75.84,40.70),(-76.02,40.578),(-76.28,40.525),(-76.53,40.475),(-76.75,40.41),(-76.93,40.345),(-77.10,40.32),(-77.28,40.285),(-77.46,40.225),(-77.62,40.13),(-77.72,40.02),(-77.80,39.925),(-77.90,39.89),(-77.96,39.80),(-78.00,39.72),(-78.05,39.6)]
south=[(-75.19,40.57),(-75.40,40.56),(-75.62,40.46),(-75.88,40.32),(-76.05,40.275),(-76.32,40.265),(-76.55,40.215),(-76.75,40.16),(-76.95,40.13),(-77.17,40.09),(-77.35,40.02),(-77.47,39.90),(-77.50,39.72),(-77.52,39.55)]
fall=[(-76.1,39.60),(-75.75,39.68),(-75.53,39.76),(-75.36,39.875),(-75.19,39.965),(-75.02,40.05),(-74.86,40.17),(-74.75,40.23)]
front=[(-78.86,39.55),(-78.80,39.72),(-78.70,39.98),(-78.60,40.22),(-78.50,40.45),(-78.33,40.66),(-78.12,40.84),(-77.88,40.99),(-77.60,41.13),(-77.33,41.24),(-77.05,41.30),(-76.75,41.31),(-76.45,41.28)]
P_=lambda l:[M(p) for p in l]
def poly(*pts): return make_valid(Polygon(P_(pts)))
import itertools
LAX=(-74.986,41.487); MAH=(-76.840,40.727); MCH=(-75.735,40.87)
st=pa_now
sus=[(-76.0,39.6),(-76.15,39.72),(-76.33,39.88),(-76.51,40.03),(-76.72,40.13),(-76.80,40.21),(-76.89,40.26),(-76.93,40.345),(-77.01,40.395),(-76.95,40.48),(-76.94,40.62),(-76.84,40.727),(-76.80,40.86),(-76.795,40.88)]
def below(line,yb=39.0,xw=None): # polygon south of a line running east to west
    return poly(*line,(line[-1][0],yb),(line[0][0],yb))
bl_full=[(-74.0,41.7)]+blue
so_full=[(-74.4,40.62)]+south
S_=below(so_full,39.3); B_=below(bl_full,39.3)
E_sus=poly(*sus,(-76.795,43),(-73,43),(-73,39.0),(-76.0,39.0))   # east of the river
w49=poly(MAH,LAX,(-74.0,41.88),(-74.0,41.0),(-74.70,41.28),*blue[1:12],(-76.94,40.345),(-77.01,40.395),(-76.95,40.48),(-76.94,40.62))
w37=poly(MCH,LAX,(-74.0,41.9),(-74.0,40.0),(-75.1,40.0),(-75.02,40.27),(-75.19,40.57),(-75.40,40.56),(-75.55,40.50),(-75.61,40.70),(-75.65,40.78))
p54=poly(MAH,(-76.80,40.862),(-77.10,41.00),(-77.42,41.14),(-77.60,41.13),(-77.88,40.99),(-78.12,40.84),(-78.33,40.66),(-78.50,40.45),(-78.60,40.22),(-78.70,39.98),(-78.80,39.72),(-78.84,39.6),(-78.05,39.6),*blue[::-1][1:11],(-76.94,40.345),(-77.01,40.395),(-76.95,40.48),(-76.94,40.62))
nw=poly((-76.33,42.2),(-76.33,42.0),(-76.44,41.77),(-76.75,41.62),(-77.02,41.50),(-77.035,41.226),(-77.28,41.17),(-77.42,41.14),(-77.75,41.25),(-77.90,41.26),(-78.10,41.16),(-78.44,41.02),(-78.70,40.86),(-78.80,40.73),(-79.523,40.816),(-79.664,40.68),(-79.80,40.55),(-80.006,40.4417),(-80.25,40.60),(-80.40,40.62),(-80.7,40.65),(-81.5,40.65),(-81.5,42.2))
tri=poly((-80.7,42.0),(-79.762,42.0),(-79.762,42.6),(-80.7,42.6))
PUR=[]
rem=st
def take(name,yr,g,note,lab=None):
    global rem
    q=rem.intersection(g); rem=rem.difference(g); q=make_valid(q).buffer(-150).buffer(150)
    big=max((q.geoms if hasattr(q,'geoms') else [q]),key=lambda a:a.area); c=big.representative_point() if not big.contains(big.centroid) else big.centroid
    if lab: c=Point(M(lab))
    PUR.append([name,yr,flat(q.simplify(250)),round(c.x),round(c.y),note]); print('purchase',name,round(q.area*.578/2.59e6),'sq mi')
take('Penn’s deeds, 1682–1718',1718,S_.intersection(E_sus).difference(w37.intersection(poly((-75.6,41),(-74,41),(-74,40.42),(-75.6,40.42)))),'Some two dozen deeds with the Lenape and others, 1682 to 1701, confirmed as one tract, Delaware to Susquehanna, in 1718.',(-75.75,40.1))
take('1784 and 1785',1784,unary_union([nw]).difference(tri),'Fort Stanwix, October 1784, from the Six Nations; Fort McIntosh, January 1785, from the Wyandot and Lenape.',(-79.0,41.5))
take('Erie Triangle, 1792',1792,tri,'Bought by Pennsylvania from the United States, to give the state a harbour on Lake Erie.')
take('1737',1737,w37,'The Walking Purchase.',(-75.2,41.08))
take('1758',1758,p54,'Bought to the Ohio at Albany in 1754; cut back to the Allegheny crest at Easton in 1758.',(-78.05,40.45))
take('1732',1732,B_.intersection(E_sus).intersection(poly((-76.32,40.0),(-76.32,41),(-74,41),(-74,40))),'The Schuylkill waters between South Mountain and Blue Mountain.',(-75.98,40.44))
take('1736',1736,B_,'Both sides of the Susquehanna, up to Blue Mountain.',(-77.05,39.95))
take('1749',1749,w49,'From Blue Mountain north to a line from Mahanoy Creek to the Lackawaxen.',(-76.1,40.82))
take('1768',1768,bx,'The first Treaty of Fort Stanwix, November 1768: the “New Purchase”.',(-79.3,40.15))
L={'blue':[[round(a) for a in M(p)] for p in blue],'south':[[round(a) for a in M(p)] for p in south],'fall':[[round(a) for a in M(p)] for p in fall],'front':[[round(a) for a in M(p)] for p in front]}
for k in L: 
    pts={'blue':blue,'south':south,'fall':fall,'front':front}[k]; L[k]=[[round(x),round(y)] for x,y in road(*pts)]
# Mason and Dixon's line, and the state line
state=flat(pa_now.simplify(300))
# ---------- the cross-section ----------
D=np.load('dem.npz')['pa']; x0,y0,w,h=EX['pa']; res=w/2720
way=[('Philadelphia',PHL),('Lancaster',LAN),('Harris’s Ferry',HAR),('Carlisle',CAR),('Shippensburg',SHI),('Fort Littleton',(-77.962,40.063)),('Bedford',BED),('Ligonier',LIG),('Pittsburgh',PIT)]
prof=[];mk=[];d0=0
hav=lambda a,b:3958.8*2*np.arcsin(np.sqrt(np.sin(np.radians(b[1]-a[1])/2)**2+np.cos(np.radians(a[1]))*np.cos(np.radians(b[1]))*np.sin(np.radians(b[0]-a[0])/2)**2))
for (n,a),(m_,b) in zip(way,way[1:]):
    dd=hav(a,b); mk.append([n,round(d0,1)])
    for s in np.linspace(0,1,int(dd/0.75),endpoint=False):
        x,y=M((a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s)); i,j=int((x-x0)/res),int((y0+h-y)/res)
        prof.append([round(d0+dd*s,1),round(float(D[j-1:j+2,i-1:i+2].mean())*3.281)])
    d0+=dd
mk.append(['Pittsburgh',round(d0,1)]); print('profile',len(prof),d0,max(p[1] for p in prof))
json.dump({'w':way and mk,'p':prof},open('profile.json','w'))
T=t['arcs']
geo={'ext':EX,'q':[sx,sy,tx,ty],'arcs':[[v for d in a for v in d] for a in T],'cty':cty,'claims':claims,'water':flat(water.simplify(60)),'wide':flat(wide),'streams':STREAMS,'rivers':rivers,'routes':R_,'purchases':PUR,'lines':L,'state':state,'fam':[tc(n) for n in rn],'profile':{'towns':mk,'pts':prof}}
s=json.dumps(geo,separators=(',',':'),ensure_ascii=False); open('out/geo.json','w').write(s); print(len(s))
