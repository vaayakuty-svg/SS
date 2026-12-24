# the hill road and the ring road: centre lines with heights, one point every 10 cm -> public/roads.jstxt (also roads.json and map.png here)
import numpy as np, math, json, subprocess, sys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from math import *
HL=[(-4.6,6.0,3.3,2.9),(3.4,7.1,3.5,4.6),(-.6,7.9,2.4,3.0),(7.3,5.4,2.2,2.2),(-8.0,3.9,1.7,1.5),(-2.5,6.9,2.4,2.3),(1.4,7.5,2.5,3.5),(5.6,7.0,2.5,3.7),(5.2,5.0,1.9,2.2)]
def ease(x): x=max(0,min(1,x)); return x*x*(3-2*x)
def ry(x): return 1.5+.3*sin(x*.4)
def cx(y): return 1.5+1.2*sin(y*.5)
def hw(y): return .55+2.9*ease((1.5-y)/5)
def nat(x,y):
    k=0
    for a,b,r,q in HL: d=hypot(x-a,y-b)/r; k=max(k,q*(1-ease(d)) if d<1 else 0)
    return .32+k*ease((y-2.1)/1.1)
def spline(P,step=.1):
    P=[np.array(p,float) for p in P]; Q=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; out=[]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]
        for t in np.linspace(0,1,40,endpoint=False): out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(P[-1]); return resample(np.array(out),step)
def resample(A,step=.1):
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(A[:,:2],axis=0),axis=1))]); n=int(round(s[-1]/step)); u=np.linspace(0,s[-1],n+1); return np.stack([np.interp(u,s,A[:,k]) for k in range(A.shape[1])],1)
def smooth(a,w,keep=1):
    b=a.copy()
    for _ in range(w): b[1:-1]=(a[:-2]+2*a[1:-1]+a[2:])/4; a=b.copy()
    return b
def limit(z,g,step=.1):          # nowhere steeper than g, ends fixed
    z=z.copy()
    for _ in range(4000):
        d=np.diff(z); e=np.clip(d,-g*step,g*step); r=d-e
        if np.abs(r).max()<1e-5: break
        c=np.zeros_like(z); c[:-1]+=r/2; c[1:]-=r/2; c[0]=c[-1]=0; z+=c
    return z
# the hill road: [x, y, height] from the east junction over the top to the west junction
C=[(5.88,ry(5.88)+.42,.44),(5.89,2.4,.45),(5.95,3.3,.62),(6.35,4.1,.90),(7.1,4.38,1.12),(7.75,4.6,1.32),(7.78,5.4,1.54),(7.05,5.98,1.76),(6.2,5.45,1.98),(5.5,5.0,2.2),(4.75,4.68,2.42),(4.0,5.0,2.62),(3.86,5.8,2.84),(4.4,6.45,3.04),(5.2,6.5,3.20),(5.85,6.85,3.38),(5.65,7.65,3.56),(4.75,8.05,3.74),(4.1,8.05,3.9),(3.2,8.0,4.0),(2.3,7.75,3.92),(1.4,7.35,3.62),(.4,7.55,3.32),(-.6,7.6,3.10),(-1.7,7.3,2.88),(-2.9,7.0,2.72),(-4.1,7.2,2.62),(-5.3,7.05,2.36),(-6.1,6.25,2.04),(-6.35,5.2,1.72),(-6.75,4.1,1.32),(-7.0,3.1,.86),(-6.9,2.35,.50),(-6.9,ry(-6.9)+.42,.44)]
def spline3(P):
    Q=np.array([2*np.array(P[0])-P[1]]+[np.array(p) for p in P]+[2*np.array(P[-1])-P[-2]]); out=[]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]
        for t in np.linspace(0,1,40,endpoint=False): out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return resample(np.array(out+[Q[-2]]))
A=spline3(C)
for k in(0,1,2): A[:,k]=smooth(A[:,k],40)
z=smooth(limit(A[:,2],.36),8); A=A[:,:2]; H=np.column_stack([A,z,np.zeros(len(A))])
V=spline([(-6.92,ry(-6.92)-.42),(-7.0,.45),(-7.25,-.55),(-7.27,-1.4),(-7.0,-2.4),(-6.5,-3.4),(-6.2,-4.4),(-5.72,-5.6),(-5.3,-6.7),(-4.55,-7.6),(-3.5,-8.2),(-2.2,-8.6),(-.6,-8.85),(1.3,-8.95),(3.1,-8.7),(4.6,-8.05),(5.7,-7.2),(6.25,-6.3),(6.4,-5.3),(6.65,-4.2),(7.4,-3.25),(8.2,-2.4),(8.5,-1.2),(8.45,0),(8.35,ry(8.35)-.42)])
def bank(x,y): return abs(x-cx(y))-hw(y)
b=np.array([bank(x,y) for x,y in V]); wet=np.where(b<.45)[0]; i0,i1=wet[0],wet[-1]; print('bridge from',V[i0],'to',V[i1])
z=np.array([.40 if not(i0<=i<=i1) else .40+.62*sin(pi*(i-i0)/(i1-i0))**.7 for i in range(len(V))]); z[0]=z[-1]=.44; z=limit(smooth(z,40),.3); z=smooth(z,10); z=np.maximum(z,.36)
Vv=np.column_stack([V,z,[1 if i0<=i<=i1 else 0 for i in range(len(V))]])
# reports
for n,R in(('hill',H),('ring',Vv)):
    t=np.diff(R[:,:2],axis=0); a=np.unwrap(np.arctan2(t[:,1],t[:,0])); k=np.abs(np.diff(a))/.1; ks=smooth(k,3); print('bends',[(round(R[i+1,0],1),round(R[i+1,1],1),round(1/ks[i],2)) for i in range(1,len(ks)-1) if ks[i]>=max(ks[max(0,i-5):i+6]) and ks[i]>1]); print(n,'length',len(R)/10,'tightest radius %.2f'%(1/max(smooth(k,3).max(),1e-6)),'steepest %.2f'%(np.abs(np.diff(R[:,2])).max()/.1),'top %.2f'%R[:,2].max(),'rim %.2f'%np.hypot(R[:,0],R[:,1]).max())
m=9
for i in range(len(H)):
    for j in range(i+16,len(H)): m=min(m,hypot(H[i,0]-H[j,0],H[i,1]-H[j,1]))
dv=np.array([H[i,2]-nat(H[i,0],H[i,1]) for i in range(len(H))]); print('worst fill at',H[dv.argmax()],'cut at',H[dv.argmin()]); print('cut %.2f fill %.2f'%(dv.min(),dv.max()))
print('closest two passes %.2f'%m)
# wider mouths where the new roads meet the main road
FAN=[]
for Q in(H,Vv):
    for E in(Q[:7],Q[::-1][:7]):
        d=E[5,:2]-E[0,:2]; d/=hypot(*d)
        for i in range(6):
            for s in(-1,1): o=s*.36*(1-i/6)**2; FAN.append([round(E[i,0]-d[1]*o,3),round(E[i,1]+d[0]*o,3),round(E[i,2],3),0])
R=[dict(name='hill',p=np.round(H,3).tolist()),dict(name='ring',p=np.round(Vv,3).tolist())]; json.dump(dict(hills=HL,roads=R,fan=FAN),open('roads.json','w'))
open('../public/roads.jstxt','w').write('// written by tools/roads.py: hills [x, y, radius, height]; roads: a point every 10 cm [x, y, height, on a bridge]\nexport const HILLS='+json.dumps(HL,separators=(',',':'))+';\nexport const ROADS='+json.dumps([[[round(v*1000) if k<3 else int(v) for k,v in enumerate(q)] for q in r['p']] for r in R],separators=(',',':'))+'.map(r=>r.map(([x,y,z,b])=>[x/1000,y/1000,z/1000,b]));\n// wider mouths at the junctions\nexport const FAN='+json.dumps(FAN,separators=(',',':'))+';\n')
from PIL import Image,ImageDraw
im=Image.new('RGB',(800,800),'#88b'); d=ImageDraw.Draw(im); q=lambda x,y:((x+10)*40,(10-y)*40)
for i in range(200):
    for j in range(200):
        x=-10+(i+.5)*.1; y=-10+(j+.5)*.1
        if hypot(x,y)<10 and (bank(x,y)>0 or y>4.3): h=nat(x,y); c=int(h/.25)*13; d.rectangle([i*4,796-j*4,i*4+3,799-j*4],fill=(120+c//2,190-c//2,110-c//3))
for a,b,r in[(-7.6,-3.6,.8),(-3.2,3.3,.8),(-3.4,-6.7,.8),(5,-3.3,.8),(-2.6,-.35,.8),(4.5,3.0,.8),(-7.05,-5.45,.8),(4.6,-.2,.8),(-8.6,-1.2,.8),(4.75,-5.45,.6),(4.5,-6.85,.6),(-5,-2.2,1.5),(7.3,-5.1,.45),(7.4,3.05,.9),(6.86,-.87,1.15),(-3.6,-5.1,1.5)]: d.ellipse([*q(a-r,b+r),*q(a+r,b-r)],fill='#c86')
d.line([q(x*.1,ry(x*.1)) for x in range(-98,99)],fill='#222',width=46)
for r in(V,H):
    d.line([q(p[0],p[1]) for p in r],fill='#a22',width=27)
for i in range(0,len(H),10): d.text(q(H[i,0]-.12,H[i,1]+.12),'%.1f'%H[i,2],fill='white')
im.save('map.png')
