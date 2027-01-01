"""The banks of the Delaware and the Susquehanna, traced from USGS National Hydrography Dataset images."""
import glob,json,numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation,grey_closing,label
from skimage.measure import find_contours
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
g=lambda k:np.array(Image.open(glob.glob('nhd/*%s*.png'%k)[0]).convert('RGB')).astype(float)[:850,:1360]
def cover(a):
    R,G,B=a[...,0],a[...,1],a[...,2]
    c=np.clip((253-R)/138,0,1); blue=(B>235)&(G>R+8)&(G<B-2)|(R>245)
    return np.where(blue,c,0),~blue
T=[['spcsuk','dkzfme'],['iqd6uo','tjux13']]; L=[[None,None],['a82gpf','gajo9i']]
A=np.vstack([np.hstack([cover(g(k))[0] for k in r]) for r in T])
X0,Y0,W,H=-8690000,4795000,400000,250000; res=W/2720
# three modern dam pools hide the river's bed below Columbia: take the bed from the lake layer there, and close up the lettering
b=np.hstack([cover(g(k))[0] for k in L[1]]); t=np.hstack([cover(g(k))[1] for k in L[1]])
t=binary_dilation(t,iterations=3); cl=grey_closing(b,size=(15,15)); b=np.where(t,cl,b)
m=np.zeros_like(b,bool); x=lambda v:int((v-X0)/res); y=lambda v:int((Y0+H/2-v)/res)
m[y(4882000):y(4797500),x(-8527000):x(-8462000)]=1
lab,n=label((b>.35)&m,np.ones((3,3))); s=np.bincount(lab.ravel()); s[0]=0
keep=np.isin(lab,np.nonzero(s>900)[0])
A[850:]=np.maximum(A[850:],np.where(keep|(binary_dilation(keep)),b,0))
A=np.pad(A,1); P=[]
rings=[Polygon([(X0+(q[1]-.5)*res,Y0+H-(q[0]-.5)*res) for q in c]).buffer(0) for c in find_contours(A,.5) if len(c)>12]
rings=[r for r in rings if r.area>0]; rings.sort(key=lambda r:-r.area)
out=[]
for r in rings:
    for i,o in enumerate(out):
        if o.contains(r.representative_point()): out[i]=o.difference(r); break   # an island
    else: out.append(r)
riv=json.load(open('rivers.json'))['se']; from shapely.geometry import LineString
big=unary_union([LineString(p) for a,p in riv if a>2500] ).buffer(2500)
U=unary_union([o for o in out if o.area>1.2e6 and o.intersects(big)])
U=U.buffer(-70).buffer(70)                                                        # drop slivers thinner than a line on the map
parts=[p for p in (U.geoms if hasattr(U,'geoms') else [U]) if p.area>6e6]
parts=[Polygon(p.exterior,[i for i in p.interiors if Polygon(i).area>1.5e5]).simplify(35) for p in parts]
json.dump([[[list(map(round,c)) for c in r.coords] for r in [p.exterior,*p.interiors]] for p in parts],open('banks.json','w'))
print(len(parts),[round(p.area/1e6) for p in parts],[tuple(round(v/1000) for v in p.bounds) for p in parts],sum(len(p.exterior.coords) for p in parts))
