"""Where the survey (USGS National Hydrography Dataset) writes names beginning with a given letter: used to prove each stream's name along its length."""
import glob,numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation
G={'AL':'ux64fr','S':'f3a79g','M':'hxtlpn','C':'ffw6c2','B':'cuqvh1','WP':'wjs7ul','TERD':'zmd48s','FGHIJKNOQUVY':'6wxcwn'}
MASK={}
for k,f in G.items():
    a=np.array(Image.open(glob.glob('nhd/*%s*.png'%f)[0]).convert('RGB')).astype(int); m=binary_dilation(a.min(-1)<250,np.ones((3,3)),iterations=1)
    for c in k: MASK[c]=(m,736000/a.shape[1])
def on(name,x,y):
    m,r=MASK['S' if name=='North Branch Susquehanna' else name[0]]; j,i=int((x+9006000)/r),int((5239000-y)/r)
    return 0<=i<m.shape[0] and 0<=j<m.shape[1] and bool(m[i,j])
def cover(name,p,n=15):
    from shapely.geometry import LineString
    l=LineString(p); return float(np.mean([on(name,c.x,c.y) for c in (l.interpolate(t,normalized=True) for t in np.linspace(.06,.94,n))]))
