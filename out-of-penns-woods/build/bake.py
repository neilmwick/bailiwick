import numpy as np,json
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter,zoom
D=np.load('dem.npz')
EX={'pa':(-9006000,4779000,736000,460000),'se':(-8690000,4795000,400000,250000),'wide':(-10090000,4055000,2080000,1300000)}
STOPS=[(0,'#dde3c9'),(60,'#e6e8cd'),(150,'#f1ecd3'),(260,'#f3e6c6'),(400,'#ead5ae'),(560,'#dcc096'),(760,'#c9a67c'),(1000,'#b58d67'),(1500,'#a07a5a'),(2100,'#92705a')]
h=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],float)
xs=[s[0] for s in STOPS]; cs=np.array([h(s[1]) for s in STOPS])
def shade(z,res,ex,az):
    gy,gx=np.gradient(z*ex/res); sl=np.arctan(np.hypot(gx,gy)); asp=np.arctan2(gy,-gx)
    al=np.radians(45); a=np.radians(360-az+90)
    return np.sin(al)*np.cos(sl)+np.cos(al)*np.sin(sl)*np.cos(a-asp)
for n,(x,y,w,hh) in EX.items():
    z=D[n]; res=w/2720*0.76
    s={'pa':.9,'se':1.4,'wide':.6}[n]; ex={'pa':5,'se':4,'wide':9}[n]
    zs=gaussian_filter(z,s)
    H=.6*shade(zs,res,ex,315)+.25*shade(zs,res,ex,280)+.15*shade(zs,res,ex,350)
    broad=shade(gaussian_filter(z,9),res,ex*1.6,315)
    flat=np.sin(np.radians(45)); H=(H-flat)*.8+(broad-flat)*.25
    col=np.stack([np.interp(gaussian_filter(z,1.5),xs,cs[:,i]) for i in range(3)],-1)
    dark=np.clip(-H,0,1)[...,None]; lite=np.clip(H,0,1)[...,None]
    sh=np.array([74,62,70.]); out=col*(1-dark*1.05)+sh*dark*1.05*.55+0
    out=out+(255-out)*np.clip(lite*1.25,0,.75)
    im=Image.fromarray(np.clip(out,0,255).astype(np.uint8))
    if n!='wide':   # fade the edges, so a sheet laid over a coarser one shows no seam
        k=110; ry=np.minimum(np.arange(1700),np.arange(1700)[::-1])/k; rx=np.minimum(np.arange(2720),np.arange(2720)[::-1])/k
        al=np.clip(np.minimum(ry[:,None],rx[None,:]),0,1); al=al*al*(3-2*al)
        im=Image.fromarray(np.dstack([np.array(im),(al*255).astype(np.uint8)]),'RGBA')
    im.save('out/img/relief-%s.webp'%n,quality={'pa':70,'se':68,'wide':68}[n],method=6)
    import os; print(n,os.path.getsize('out/img/relief-%s.webp'%n))
    im.convert('RGB').resize((1360,850)).save('prev-%s.png'%n)
