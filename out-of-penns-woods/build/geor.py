import glob,numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
K=[['l0xfkc','ercuyu','21pox4','as5293'],['vu9bhz','acr4ez','vldc9c','u3t66x']]
M=np.zeros((2151,4080,3),np.uint8)
for r in(0,1):
    for c in range(4):
        a=np.array(Image.open(glob.glob('closeups/*-%s-*.png'%K[r][c])[0]).convert('RGB'))
        y=1074*r; M[y:y+a.shape[0],1020*c:1020*c+a.shape[1]]=a[:2151-y]
Image.fromarray(M).save('scull/src.png')
P='''Venango 0 0 393 172 41.389 -79.821
Clarion 0 0 533 408 41.116 -79.683
Kittanning 0 0 736 851 40.816 -79.523
Kiski 0 0 612 980 40.680 -79.664
FortPitt 0 1 272 100 40.4417 -80.012
TurtleCr 0 1 375 185 40.388 -79.853
McKeesport 0 1 385 236 40.3515 -79.868
Brownsville 0 1 430 522 40.022 -79.889
Ligonier 0 1 789 316 40.243 -79.238
Connellsville 0 1 640 540 40.017 -79.592
Turkeyfoot 0 1 772 748 39.812 -79.355
Cheat 0 1 362 838 39.739 -79.905
GreatMeadows 0 1 648 755 39.816 -79.587
Saltsburg 0 1 768 25 40.486 -79.451
Johnstown 0 1 968 268 40.327 -78.922
Clearfield 1 0 368 693 41.021 -78.440
Milesburg 1 0 838 730 40.943 -77.790
Frankstown 1 1 402 135 40.444 -78.355
Bedford 1 1 322 511 40.0187 -78.504
Huntingdon 1 1 645 22 40.485 -78.010
FtShirley 1 1 743 135 40.299 -77.874
FtLittleton 1 1 686 476 40.063 -77.962
FtLoudon 1 1 747 612 39.912 -77.905
Shippensburg 1 1 1003 570 40.0506 -77.520
Chambersburg 1 1 893 683 39.9376 -77.661
Cumberland 1 1 163 935 39.6506 -78.765
Williamsport 1 1 836 980 39.600 -77.828
Hancock 1 1 575 902 39.700 -78.180
Sunbury 2 0 465 815 40.880 -76.795
LockHaven 2 0 105 549 41.140 -77.420
Wmsport 2 0 385 463 41.226 -77.035
Muncy 2 0 540 486 41.203 -76.800
Nescopeck 2 0 820 695 41.052 -76.215
Wyalusing 2 0 735 108 41.668 -76.262
MahanoyMouth 2 0 437 960 40.727 -76.840
Juniata 2 1 297 222 40.395 -77.012
HarrisFerry 2 1 405 383 40.256 -76.890
Carlisle 2 1 240 430 40.2015 -77.189
Halifax 2 1 352 128 40.472 -76.938
York 2 1 488 684 39.9626 -76.7277
Hanover 2 1 325 806 39.8007 -76.983
Wyoming 3 0 88 540 41.246 -75.885
FortAllen 3 0 200 945 40.829 -75.706
Lackawaxen 3 0 797 370 41.487 -74.986
PortJervis 3 0 962 583 41.358 -74.695
FortPenn 3 0 553 862 40.987 -75.190
Nazareth 3 0 457 1027 40.740 -75.310
Pittston 3 0 163 430 41.335 -75.795
HancockNY 3 0 528 88 41.945 -75.280
Tunkhannock 3 0 130 358 41.535 -75.950
Easton 3 1 512 18 40.691 -75.206
Bethlehem 3 1 437 82 40.617 -75.378
Trenton 3 1 828 438 40.218 -74.775
Bristol 3 1 785 556 40.099 -74.852
Philadelphia 3 1 545 676 39.950 -75.148
Chester 3 1 414 775 39.845 -75.360
Wilmington 3 1 285 885 39.722 -75.525
NewCastle 3 1 265 925 39.660 -75.562
Norristown 3 1 408 500 40.111 -75.345'''
R=6378137
mx=lambda lon:np.radians(lon)*R
my=lambda lat:R*np.log(np.tan(np.pi/4+np.radians(lat)/2))
N=[];S=[];G=[]
for l in P.split('\n'):
    n,c,r,x,y,la,lo=l.split(); N.append(n);S.append((1020*int(c)+float(x),1074*int(r)+float(y)));G.append((mx(float(lo)),my(float(la))))
S=np.array(S);G=np.array(G)
if __name__=='__main__':
    A=np.c_[G/1e6,np.ones(len(G))]; co,_,_,_=np.linalg.lstsq(A,S,rcond=None)
    aff=S-A@co
    g=G/1e5
    e=[]
    for i in range(len(N)):
        k=np.arange(len(N))!=i
        f=RBFInterpolator(g[k],S[k],kernel='thin_plate_spline',smoothing=.02)
        e.append((f(g[i:i+1])[0]-S[i]))
    for n,a,b in sorted(zip(N,aff,e),key=lambda t:-np.hypot(*t[2])): print(n,a.round(),b.round(),round(float(np.hypot(*b))))
    print('px per km approx',np.linalg.norm(co[0])/1e6*1000)
