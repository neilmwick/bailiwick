"""The southeast of the 1775 map again, from close-ups four times the size."""
import glob,numpy as np,os
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates
from geor import S,G,N,mx,my
K=[['hswsf6','xbo1m1','lghqr7'],['tjpou4','e7aucx','g5rwpm']]
M=np.zeros((1832,2864,3),np.uint8)
for r in(0,1):
    for c in range(3):
        a=np.array(Image.open(glob.glob('closeups/*-%s-*.png'%K[r][c])[0]).convert('RGB'))
        y,x=912*r,952*c; h=min(a.shape[0],1832-y); w=min(a.shape[1],2864-x); M[y:y+h,x:x+w]=a[:h,:w]
Image.fromarray(M).save('scull/se.png')
keep=[i for i,n in enumerate(N) if n!='Wyalusing']
f=RBFInterpolator(G[keep]/1e5,S[keep],kernel='thin_plate_spline',smoothing=.004)
x0,x1=mx(-77.02),mx(-74.55); y0,y1=my(39.60),my(40.66); W=3400; res=(x1-x0)/W; H=int((y1-y0)/res)
gx=np.linspace(x0,x1,W//20+1); gy=np.linspace(y1,y0,H//20+1); A,B=np.meshgrid(gx,gy)
q=f(np.c_[A.ravel(),B.ravel()]/1e5).reshape(len(gy),len(gx),2); q=(q*1882/4080-[1130,515])*4
yy,xx=np.mgrid[0:H,0:W]; fy=yy/(H-1)*(len(gy)-1); fx=xx/(W-1)*(len(gx)-1)
U=map_coordinates(q[...,0],[fy,fx],order=1); V=map_coordinates(q[...,1],[fy,fx],order=1)
out=np.stack([map_coordinates(M[...,c].astype(np.float32),[V,U],order=1,cval=0) for c in range(3)],-1)
e=np.minimum.reduce([U,2863-U,V,1822-V,xx.astype(float),W-1.-xx,yy.astype(float),H-1.-yy]); al=np.clip(e/70,0,1)
# inside the neat line at the foot
al*=np.clip((1826-55-V)/4,0,1) if False else 1
Image.fromarray(np.dstack([out,al*255]).clip(0,255).astype(np.uint8),'RGBA').save('out/img/scull-1775-southeast.webp',quality=60,method=6,alpha_quality=60)
print(H,W,os.path.getsize('out/img/scull-1775-southeast.webp'),[round(v) for v in(x0,y0,x1-x0,y1-y0)])
