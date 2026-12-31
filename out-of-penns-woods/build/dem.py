import glob,numpy as np
from PIL import Image
g=lambda k:glob.glob('dem/*'+k+'*.png')[0]
T={'pa':[['cc58de54','526afe91'],['124726fa','7007375f']],'se':[['b0ca6ac9','cdc46b87'],['d78f4f37','422f8bf8']],'wide':[['88727168','5a65ac2b'],['42f9a959','d82a7ce9']]}
def tile(k):
    a=np.array(Image.open(g(k)).convert('RGB')).astype(np.float32)
    # a dark row can sit along the bottom edge
    for r in range(1,4):
        if a[-r].mean()<0.8*a[-6].mean(): a[-r]=a[-5]
    return a
out={}
for n,t in T.items():
    a=np.vstack([np.hstack([tile(k) for k in r]) for r in t])
    r,gn,b=a[...,0],a[...,1],a[...,2]
    z=np.where(b>0,1020+b*4,np.where(gn>0,510+gn*2,r*2))
    from scipy.ndimage import median_filter
    m=median_filter(z,5); z=np.where(abs(z-m)>120,m,z)
    out[n]=z.astype(np.float32); print(n,z.shape,z.min(),z.max())
np.savez('dem.npz',**out)
