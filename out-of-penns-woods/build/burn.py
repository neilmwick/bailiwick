"""Surveyed stream lines (USGS National Hydrography Dataset, drainage over 20 or 14 km2) as a mask on each sheet's grid."""
import glob,numpy as np
from PIL import Image
def g(k):
    a=np.array(Image.open(glob.glob('nhd/*%s*.png'%k)[0]).convert('RGB')).astype(int)[:850,:1360]
    canal=(a[...,0]>250)&(a[...,2]<a[...,1]-3)
    return (a.min(-1)<247)&~canal
T={'pa':[['rsy6i1','j0y7og'],['u2c7xr','5esw6f']],'se':[['4qpzim','e4in8f'],['3lhpq9','cqtxh7']]}
def lines(n): return np.vstack([np.hstack([g(k) for k in r]) for r in T[n]])
