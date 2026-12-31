import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates
from geor import S,G,N,mx,my
keep=[i for i,n in enumerate(N) if n not in('Wyalusing',)]
f=RBFInterpolator(G[keep]/1e5,S[keep],kernel='thin_plate_spline',smoothing=.004)
src=np.array(Image.open('scull/src.png')).astype(np.float32)
x0,x1=mx(-80.75),mx(-74.42); y0,y1=my(39.52),my(41.98)
W=4000; res=(x1-x0)/W; H=int((y1-y0)/res)
gx=np.linspace(x0,x1,W//20+1); gy=np.linspace(y1,y0,H//20+1)
A,B=np.meshgrid(gx,gy); q=f(np.c_[A.ravel(),B.ravel()]/1e5).reshape(len(gy),len(gx),2)
J=np.gradient(q[...,0],axis=1)*np.gradient(q[...,1],axis=0)-np.gradient(q[...,0],axis=0)*np.gradient(q[...,1],axis=1)
print('min jacobian',J.min(),np.median(J))
from scipy.ndimage import zoom
yy,xx=np.mgrid[0:H,0:W]
fy=yy/(H-1)*(len(gy)-1); fx=xx/(W-1)*(len(gx)-1)
U=map_coordinates(q[...,0],[fy,fx],order=1); V=map_coordinates(q[...,1],[fy,fx],order=1)
out=np.stack([map_coordinates(src[...,c],[V,U],order=1,cval=0) for c in range(3)],-1)
# inside the neat line only
nl=(70,3060+958,78,1074+995)   # left,right,top,bottom in source px
m=((U>nl[0])&(U<nl[1])&(V>nl[2])&(V<nl[3]))
im=np.dstack([out,m*255]).clip(0,255).astype(np.uint8)
I=Image.fromarray(im,'RGBA'); I.save('out/img/scull-1775.webp',quality=68,method=6,alpha_quality=60)
import os; print(H,W,os.path.getsize('out/img/scull-1775.webp'),[round(v) for v in(x0,y0,x1-x0,y1-y0)])
I.resize((1360,int(1360*H/W))).save('prev-scull.png')
