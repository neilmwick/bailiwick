import numpy as np
R=6378137
def M(p): return (float(np.radians(p[0])*R),float(R*np.log(np.tan(np.pi/4+np.radians(p[1])/2))))
