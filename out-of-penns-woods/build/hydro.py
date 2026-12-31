import numpy as np, heapq, json, sys
from numba import njit
from scipy.ndimage import gaussian_filter
D=np.load('dem.npz')
@njit
def flood(z,sea):
    H,W=z.shape; N=H*W
    par=np.full(N,-1,np.int64); done=np.zeros(N,np.uint8); order=np.empty(N,np.int64); k=0
    hz=np.empty(N*2,np.float64); hi=np.empty(N*2,np.int64); n=0
    zz=z.copy().ravel()
    def dummy(): return 0
    # heap ops inline
    for y in range(H):
        for x in range(W):
            if y==0 or x==0 or y==H-1 or x==W-1 or sea[y,x]:
                i=y*W+x; done[i]=1
                c=n; n+=1; v=zz[i]
                while c>0:
                    p=(c-1)//2
                    if hz[p]<=v: break
                    hz[c]=hz[p]; hi[c]=hi[p]; c=p
                hz[c]=v; hi[c]=i
    while n>0:
        i=hi[0]; v0=hz[0]; n-=1
        v=hz[n]; j=hi[n]; c=0
        while True:
            l=2*c+1
            if l>=n: break
            if l+1<n and hz[l+1]<hz[l]: l+=1
            if hz[l]>=v: break
            hz[c]=hz[l]; hi[c]=hi[l]; c=l
        hz[c]=v; hi[c]=j
        order[k]=i; k+=1
        y=i//W; x=i%W
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                if dy==0 and dx==0: continue
                a=y+dy;b=x+dx
                if a<0 or b<0 or a>=H or b>=W: continue
                q=a*W+b
                if done[q]: continue
                done[q]=1; par[q]=i
                d=1.41421 if dx and dy else 1.0
                w=zz[q]
                if w<v0+1e-4*d: w=v0+1e-4*d
                c=n; n+=1
                while c>0:
                    p=(c-1)//2
                    if hz[p]<=w: break
                    hz[c]=hz[p]; hi[c]=hi[p]; c=p
                hz[c]=w; hi[c]=q
    acc=np.ones(N,np.float64)
    for t in range(k-1,-1,-1):
        i=order[t]
        if par[i]>=0: acc[par[i]]+=acc[i]
    return par,acc
from scipy.ndimage import distance_transform_edt
from PIL import Image,ImageDraw
from shapely.geometry import shape,box
from build_util import M
OCEAN=box(-91,34,-71.5,43.6)
LAND=[shape(f['geometry']).buffer(0).intersection(OCEAN) for f in json.load(open('dl/ne_10m_land.json'))['features']]
def seamask(ext,W,H):
    x0,y0,w,h=ext; res=w/W; im=Image.new('1',(W,H),1); d=ImageDraw.Draw(im)
    for g in LAND:
        for p in (g.geoms if hasattr(g,'geoms') else [g]):
            if p.is_empty or p.geom_type!='Polygon': continue
            d.polygon([((M(c)[0]-x0)/res,(y0+h-M(c)[1])/res) for c in p.exterior.coords],fill=0)
            for i in p.interiors: d.polygon([((M(c)[0]-x0)/res,(y0+h-M(c)[1])/res) for c in i.coords],fill=1)
    return np.array(im,bool)
LAKE=[shape(f['geometry']).buffer(0) for f in json.load(open('dl/ne_10m_lakes.json'))['features'] if (f['properties'].get('name') or '') in('Lake Erie','Lake Ontario')]
def lakemask(ext,W,H):
    x0,y0,w,h=ext; res=w/W; im=Image.new('1',(W,H),0); d=ImageDraw.Draw(im)
    for g in LAKE:
        for p in (g.geoms if hasattr(g,'geoms') else [g]):
            d.polygon([((M(c)[0]-x0)/res,(y0+h-M(c)[1])/res) for c in p.exterior.coords],fill=1)
    return np.array(im,bool)
def run(n,ext,thr):
    z=gaussian_filter(D[n].astype(np.float64),0.8); low=D[n]<=0
    # tidewater lies at zero: give it a channel, deepest in the middle, so that a river runs on through it to the open sea
    H,W=z.shape; sea=seamask(ext,W,H); z[low]=-0.5*np.minimum(distance_transform_edt(low),12)[low]; z[sea]=-60
    # dams and narrow gorges block a river at this grain, so the surveyed channels are cut into the ground first
    if n!='wide':
        cut=lines(n); cut[:3]=cut[-3:]=0; cut[:,:3]=cut[:,-3:]=0          # not at the edge, where a river coming in would be turned round
        z[cut]-=120
    else:
        a,b,c,d=E_['pa']; yy,xx=np.nonzero(lines('pa')); r=c/2720; q=np.zeros_like(low)
        q[((ext[1]+ext[3]-(b+d-(yy+.5)*r))/(ext[2]/W)).astype(int),((a+(xx+.5)*r-ext[0])/(ext[2]/W)).astype(int)]=1; z[q]-=120
    par,acc=flood(z,sea|lakemask(ext,W,H)); PARS[n]=par; zz=D[n].ravel()
    st=(acc>=thr)
    kids=np.zeros(H*W,int)
    idx=np.nonzero(st)[0]
    for i in idx:
        if par[i]>=0: kids[par[i]]+=1
    x0,y0,w,h=ext; res=w/W
    segs=[]
    for i in idx:
        if kids[i]!=1:   # source or junction: trace down
            p=[i]; j=par[i]
            while j>=0:
                p.append(j)
                if kids[j]!=1: break
                j=par[j]
            if len(p)>1: segs.append((float(acc[p[-2]])*res*res/1e6,[(x0+(q%W+.5)*res, y0+h-(q//W+.5)*res) for q in p], [zz[q] for q in p]))
    return segs
from burn import lines
PARS={}
E_={'pa':(-9006000,4779000,736000,460000),'se':(-8690000,4795000,400000,250000),'wide':(-10090000,4055000,2080000,1300000)}
from shapely.geometry import LineString
out={}
for n,thr in(('pa',1300),('se',2200),('wide',2600)):
    s=run(n,E_[n],thr); res=E_[n][2]/2720
    r=[]
    for a,p,zs in s:
        l=LineString(p)
        # smooth: 5-point moving average, ends fixed
        c=np.array(p); 
        for _ in range(2):
            if len(c)>4: c[1:-1]=(c[:-2]+2*c[1:-1]+c[2:])/4
        l=LineString(c).simplify(res*0.7)
        r.append([round(a),[[round(x),round(y)] for x,y in l.coords]])
    out[n]=r; print(n,len(r),sum(len(q[1]) for q in r),len(json.dumps(r)))
json.dump(out,open('rivers.json','w'))
np.savez('par.npz',**PARS)
