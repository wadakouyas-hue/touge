import numpy as np
from scipy.ndimage import median_filter,gaussian_filter1d as g
D=dict(np.load('sides.npz'));N=np.load('lane.npz');s=D['s'];n=len(s);out=dict(D)
for k,kk in(('L','kl'),('R','kr')):
    off=N[k]-D[k];val=N['c'+k];t=D[kk]==2;ok=(~t)&(val>14)&(s>1850)&(s<21900)
    # トンネルのそば（坑口の影）は使わない。トンネルの中は、両側の口のずれを直線でつなぐ
    off=np.interp(s,s[ok],median_filter(off[ok],9));out['M'+k]=D[k];out[k]=D[k]+g(off,3)
np.savez('final.npz',**out)
