# Two cars built from measured outlines (metres; x left, y back, z up; nose at y=0). Written straight to GLB.
import numpy as np, json, struct, sys
from math import *
def pch(P):
    x=np.array([p[0] for p in P],float); y=np.array([p[1] for p in P],float); h=np.diff(x); d=np.diff(y)/h; m=np.zeros(len(x)); m[0]=d[0]; m[-1]=d[-1]
    for i in range(1,len(x)-1):
        if d[i-1]*d[i]>0: a=2*h[i]+h[i-1]; b=h[i]+2*h[i-1]; m[i]=(a+b)/(a/d[i-1]+b/d[i])
    def f(t):
        t=min(max(t,x[0]),x[-1]); i=min(max(np.searchsorted(x,t)-1,0),len(h)-1); s=(t-x[i])/h[i]
        return (1+2*s)*(1-s)**2*y[i]+s*(1-s)**2*h[i]*m[i]+s*s*(3-2*s)*y[i+1]+s*s*(s-1)*h[i]*m[i+1]
    return f
class Part:
    def __init__(s): s.T={}          # material -> list of triangles (3 x [pos,normal])
    def tri(s,m,a): s.T.setdefault(m,[]).append(a)
    def add(s,V,F,m,smooth=True,mir=False):
        V=np.array(V,float); tr=[]
        for f in F:
            for k in range(1,len(f)-1): tr.append((f[0],f[k],f[k+1]))
        tr=np.array(tr); fn=np.cross(V[tr[:,1]]-V[tr[:,0]],V[tr[:,2]]-V[tr[:,0]]); N=np.zeros_like(V)
        for k in range(3): np.add.at(N,tr[:,k],fn)
        N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
        for t,n in zip(tr,fn):
            l=np.linalg.norm(n)
            if l<1e-12: continue
            a=np.zeros((3,6)); a[:,:3]=V[t]; a[:,3:]=N[t] if smooth else n/l; s.tri(m,a)
            if mir: b=a[::-1].copy(); b[:,0]*=-1; b[:,3]*=-1; s.tri(m,b)
    def box(s,c,d,m,mir=False,rx=0,bev=0):
        V=np.array([(i*d[0]/2,j*d[1]/2,k*d[2]/2) for i in(-1,1) for j in(-1,1) for k in(-1,1)]); V=V@np.array([[1,0,0],[0,cos(rx),sin(rx)],[0,-sin(rx),cos(rx)]])+c
        s.add(V,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,False,mir)
    def soft(s,c,d,m,mir=False,rx=0,n=4,u=14,w=8):    # rounded cushion
        V=[];F=[]
        for i in range(w+1):
            a=-pi/2+pi*i/w
            for k in range(u):
                b=2*pi*k/u; q=np.array([cos(a)*cos(b),cos(a)*sin(b),sin(a)]); q/=(np.abs(q)**n).sum()**(1/n); V.append(q*np.array(d)/2)
        for i in range(w):
            for k in range(u): F.append((i*u+k,i*u+(k+1)%u,(i+1)*u+(k+1)%u,(i+1)*u+k))
        V=np.array(V)@np.array([[1,0,0],[0,cos(rx),sin(rx)],[0,-sin(rx),cos(rx)]])+c; s.add(V,F,m,True,mir)
    def tube(s,P,r,m,seg=10,mir=False,closed=False):
        P=np.array(P,float); n=len(P); V=[];F=[]; up=None
        for i in range(n):
            t=P[(i+1)%n]-P[i-1] if closed else P[min(i+1,n-1)]-P[max(i-1,0)]; t/=np.linalg.norm(t)
            if up is None: up=np.cross(t,[.3,.5,.81]); 
            up=up-t*up.dot(t); up/=np.linalg.norm(up); w=np.cross(t,up); q=r[i] if hasattr(r,'__len__') else r
            for k in range(seg): a=2*pi*k/seg; V.append(P[i]+(up*cos(a)+w*sin(a))*q)
        for i in range(n if closed else n-1):
            for k in range(seg): j=(i+1)%n; F.append((i*seg+k,i*seg+(k+1)%seg,j*seg+(k+1)%seg,j*seg+k))
        if not closed: F+= [tuple(range(seg))[::-1],tuple(range((n-1)*seg,n*seg))]
        s.add(V,F,m,True,mir)
    def lathe(s,prof,m,seg=36,a0=0,a1=2*pi,mir=False,c=(0,0,0)):   # around x; prof = (x,radius), outside to the left of travel
        V=[];F=[];full=abs(a1-a0-2*pi)<1e-6; k=seg if full else seg+1
        for x,r in prof:
            for i in range(k): a=a0+(a1-a0)*i/seg; V.append((c[0]+x,c[1]+r*cos(a),c[2]+r*sin(a)))
        for j in range(len(prof)-1):
            for i in range(seg): i2=(i+1)%k; F.append((j*k+i,j*k+i2,(j+1)*k+i2,(j+1)*k+i))
        s.add(V,F,m,True,mir)
    # split triangles by a convex outline seen along one direction
    def cut(s,src,dst,proj,poly,cond=lambda c,n:True):
        poly=np.array(poly,float); ar=0.5*sum(poly[i-1][0]*poly[i][1]-poly[i][0]*poly[i-1][1] for i in range(len(poly)))
        if ar<0: poly=poly[::-1]
        lo,hi=poly.min(0),poly.max(0); out=[]; ins=[]
        for t in s.T.get(src,[]):
            q=np.array([proj(p) for p in t[:,:3]])
            if (q.max(0)<=lo).any() or (q.min(0)>=hi).any() or not cond(t[:,:3].mean(0),t[:,3:].mean(0)): out.append(t); continue
            P=[(q[i],t[i]) for i in range(3)]; bits=[]
            for i in range(len(poly)):
                a=poly[i-1];b=poly[i]; e=b-a; D=[e[0]*(p[0][1]-a[1])-e[1]*(p[0][0]-a[0]) for p in P]; I=[];O=[]
                for k in range(len(P)):
                    p,r=P[k-1],P[k]; dp,dr=D[k-1],D[k]
                    if (dp>1e-9 and dr<-1e-9) or (dp<-1e-9 and dr>1e-9):
                        w=dp/(dp-dr); x=(p[0]+(r[0]-p[0])*w,p[1]+(r[1]-p[1])*w); I.append(x);O.append(x)
                    if dr>=-1e-9: I.append(r)
                    if dr<=1e-9: O.append(r)
                if len(O)>2 and min(D)<-1e-9: bits.append(O)
                P=I
                if len(P)<3: break
            if len(P)<3: out.append(t); continue
            for B in bits: out+= [np.array([B[0][1],B[k][1],B[k+1][1]]) for k in range(1,len(B)-1)]
            ins+= [np.array([P[0][1],P[k][1],P[k+1][1]]) for k in range(1,len(P)-1)]
        s.T[src]=out
        if dst: s.T.setdefault(dst,[]).extend(ins)
    def line(s,src,dst,proj,pts,w,cond=lambda c,n:True):
        pts=[np.array(p,float) for p in pts]
        for a,b in zip(pts,pts[1:]):
            e=(b-a)/np.linalg.norm(b-a); n=np.array([-e[1],e[0]])*w/2; s.cut(src,dst,proj,[a-n-e*w*.4,b-n+e*w*.4,b+n+e*w*.4,a+n-e*w*.4],cond)
    def mirror(s):
        for m in s.T: s.T[m]=s.T[m]+[(lambda b:(b.__setitem__((slice(None),0),-b[:,0]),b.__setitem__((slice(None),3),-b[:,3]),b)[2])(t[::-1].copy()) for t in s.T[m]]
side=lambda p:(p[1],p[2]); front=lambda p:(p[0],p[2]); top=lambda p:(p[0],p[1])
def diag(a,back=False):
    c,s=cos(a),sin(a)     # seen from the corner: a=0 from the front, pi/2 from the side
    return (lambda p:(p[0]*c+(p[1] if not back else -p[1])*s,p[2]))
def rnd(P,r=.03,n=3):     # round the corners of an outline
    P=[np.array(p,float) for p in P]; out=[]
    for i in range(len(P)):
        p,a,b=P[i],P[i-1],P[(i+1)%len(P)]; ra=min(r,np.linalg.norm(a-p)*.45); rb=min(r,np.linalg.norm(b-p)*.45); A=p+(a-p)/np.linalg.norm(a-p)*ra; B=p+(b-p)/np.linalg.norm(b-p)*rb
        for k in range(n+1): t=k/n; out.append((1-t)**2*A+2*t*(1-t)*p+t*t*B)
    return out
circ=lambda x,y,r,n=22:[(x+r*cos(2*pi*k/n),y+r*sin(2*pi*k/n)) for k in range(n)]

def shell(c):
    L=c['L']; zt,zb,bl,W,ne,bow=[pch(c[k]) for k in('top','bot','belt','wid','sq','bow')]; tum=c['tum']; ax=c['axles']; R=c['arch']; fl=c['flare']
    e=lambda n,a,b,p:[a+(b-a)*(i/n)**p for i in range(n)]
    Y=sorted(set(np.round(e(17,0,.35,2.2)+list(np.linspace(.35,L-.35,56))+[L-v for v in e(15,0,.35,2.2)],5)))
    V=[];nl,nu=10,22
    for y in Y:
        a,b,h0,w=zt(y),zb(y),bl(y),W(y); h0=min(max(h0,b+(a-b)*.35),a-(a-b)*.12); sec=[(0,b),(w*.5,b)]
        for i in range(nl):
            t=i/nl; z=b+(h0-b)*t; x=w*(1-.075*(1-t)**3.2-.030*t*t); sec.append((x,z))
        h=a-h0; n=ne(y); x0=w*.97
        for i in range(nu+1):
            th=pi/2*(i/nu); C,S_=cos(th),sin(th); r=(C**n+S_**n)**(-1/n); z=h0+h*r*S_; k=tum*(z-h0)*max(0,min(1,(h-.12)/.3)); sec.append((max(0,(x0-k)*r*C) if i<nu else 0,z))
        for x,z in sec:
            g=0
            if x>w*.6:
                for q in ax:
                    d=hypot(y-q,z-c['r']); g=max(g,exp(-((d-R)/.055)**2) if d>R else 1)
                if z<c['r']-.12: g*=max(0,1-(c['r']-.12-z)/.12)
            f=c['line'](y,z) if 'line' in c and x>w*.6 else 0
            q=x/max(w,.01); V.append((x+g*fl+f,y+bow(y)*q**2.6,z))
    k=len(V)//len(Y); F=[(j*k+i,j*k+i+1,(j+1)*k+i+1,(j+1)*k+i) for j in range(len(Y)-1) for i in range(k-1)]
    p=Part(); V=np.array(V); a=V[F[len(F)//2][0]]; p.add(V,[f[::-1] for f in F],'paint'); 
    # make sure faces look outward
    t=[q for q in p.T['paint'] if q[:,2].mean()>zt(L*.5)-.05][0]
    if t[:,5].mean()<0: p.T['paint']=[np.concatenate([q[::-1,:3],-q[::-1,3:]],1) for q in p.T['paint']]
    return p

def wheel(c):
    p=Part(); r=c['r']; w=c['tw']; ri=c['rim']; q=w/2
    p.lathe([(-q*.86,ri*.96),(-q*.98,ri*1.06),(-q,(ri+r)/2),(-q*.93,r*.965),(-q*.74,r*.995),(-.028,r),(-.024,r-.007),(-.016,r-.007),(-.012,r),(.012,r),(.016,r-.007),(.024,r-.007),(.028,r),(q*.74,r*.995),(q*.93,r*.965),(q,(ri+r)/2),(q*.98,ri*1.06),(q*.86,ri*.96)],'rubber',36)
    p.lathe([(q*.88,ri*.985),(q*.93,ri*1.01),(q*.90,ri*.93),(q*.45,ri*.87),(-q*.8,ri*.87)],'alloy',44); p.lathe([(q*.10,ri*.9),(q*.10,.001)],'under',30); p.lathe([(q*.22,ri*.60),(q*.22,ri*.25)],'disc',30)
    n,kind=c['spokes']
    for i in range(n):
        a=2*pi*i/n; ca,sa=cos(a),sin(a)
        for off in ((0,) if kind=='fat' else (-.11,.11)):
            w0,w1=(.040,.050) if kind=='fat' else (.019,.024); V=[]
            for rr,ww,xx in((.045,w0,q*.80),(ri*.55,(w0+w1)/2,q*.88),(ri*.93,w1,q*.84)):
                for s,xd in((-1,-.012),(-.72,0),(.72,0),(1,-.012),(1,-.05),(-1,-.05)):
                    o=off*rr*1.0; u,v=rr,s*ww+o*(1 if kind!='fat' else 0); V.append((xx+xd,u*ca-v*sa,u*sa+v*ca))
            F=[(j*6+k,j*6+(k+1)%6,(j+1)*6+(k+1)%6,(j+1)*6+k) for j in(0,1) for k in range(6)]; p.add(V,F,'alloy',False)
    p.lathe([(q*.70,.062),(q*.90,.058),(q*.95,.040),(q*.95,.001)],'alloy',24)
    for i in range(5): a=2*pi*(i+.5)/5; p.lathe([(q*.90,.009),(q*.95,.008),(q*.95,.0005)],'under',8,c=(0,.049*cos(a),.049*sin(a)))
    p.lathe([(q*.95,.026),(q*.985,.024),(q*.985,.001)],'chrome',18)
    return p

def cabin(p,c):
    f=c['floor']; ys=c['seat']; yr=c['rear']; x=c['sx']; m='seat'
    p.box((0,(c['fire']+c['tail'])/2,f-.02),(2*c['hw']-.22,c['tail']-c['fire'],.05),'inner')
    for q,yy in((x,ys),(-x,ys)): p.soft((q,yy,f+.24),(.50,.52,.24),m); p.soft((q,yy+.30,f+.60),(.48,.17,.66),m,rx=-.20); p.soft((q,yy+.385,f+1.00),(.25,.10,.17),m,rx=-.15)
    p.soft((0,yr,f+.25),(2*c['hw']-.36,.50,.24),m,n=6); p.soft((0,yr+.29,f+.58),(2*c['hw']-.38,.17,.62),m,rx=-.24,n=6)
    for q in(-x,x): p.soft((q,yr+.40,f+.94),(.25,.09,.14),m)
    d=c['dash']; p.soft((0,d,c['dz']-.13),(2*c['hw']-.20,.46,.30),'dash',n=5); p.soft((x,d+.14,c['dz']+.02),(.36,.22,.12),'dash',n=3); p.soft((0,d+.20,c['dz']-.30),(.30,.30,.44),'dash',n=5)
    p.soft((0,c['fire']+.02,c['dz']-.22),(2*c['hw']-.2,.10,.6),'inner',n=8)
    p.box((0,c['tail']-.02,f+.22),(2*c['hw']-.3,.04,.5),'inner')
    p.soft((0,c['mir'][0],c['mir'][1]),(.22,.03,.06),'black',n=3)

def build(c):
    p=shell(c); L=c['L']; ax=c['axles']; Rr=c['arch']; r=c['r']; S=lambda k,n:n[0]>.25 and k[0]>.35
    for a in ax: p.cut('paint',None,side,circ(a,r,Rr,36),lambda k,n:k[0]>.45)
    c['skin'](p,c,S)
    p.mirror(); w0=c['hw']
    for a in ax:
        for s in(1,-1):
            q=Part(); q.lathe([(w0-.012,Rr+.012),(w0-.30,Rr+.012)],'under',22,-.10,pi+.10,c=(0,a,r)); q.lathe([(w0-.30,Rr+.012),(w0-.30,.001)],'under',30,c=(0,a,r))
            for t in q.T['under']:
                t=t.copy(); 
                if s<0: t=t[::-1]; t[:,0]*=-1; t[:,3]*=-1
                p.tri('under2',t)
    cabin(p,c); c['trim'](p,c); return p

# ------------------------------------------------ red hatchback
def tiida_skin(p,c,S):
    L=c['L']; P='paint'; F=lambda k,n:k[1]<1.9 and n[1]<.05; B=lambda k,n:k[1]>L-1.1 and n[1]>.05
    p.cut(P,'black',side,rnd([(1.13,.965),(1.64,1.285),(2.00,1.425),(2.45,1.468),(2.95,1.452),(3.42,1.385),(3.60,1.245),(3.62,1.10),(2.5,1.005),(1.2,.945)],.05),S)
    for w in([(1.20,.965),(1.49,1.165),(1.49,.975)],[(1.545,.985),(1.545,1.20),(1.72,1.305),(2.00,1.408),(2.38,1.447),(2.43,1.012)],[(2.515,1.018),(2.475,1.450),(2.95,1.434),(3.10,1.410),(3.145,1.07)],[(3.185,1.075),(3.145,1.402),(3.40,1.365),(3.555,1.235),(3.575,1.115)]): p.cut('black','glass',side,rnd(w,.035),S)
    p.cut(P,'black',front,rnd([(-.75,1.022),(-.60,1.462),(0,1.482),(.60,1.462),(.75,1.022),(.4,1.012),(-.4,1.012)],.06),lambda k,n:F(k,n) and k[1]>.75); p.cut('black','glass',front,rnd([(-.71,1.045),(-.575,1.445),(0,1.466),(.575,1.445),(.71,1.045),(.4,1.035),(-.4,1.035)],.05),lambda k,n:F(k,n) and k[1]>.75)
    p.cut(P,'glass',front,rnd([(-.60,1.06),(-.52,1.385),(0,1.41),(.52,1.385),(.60,1.06)],.06),B)
    # grille with chrome frame, lower intake
    p.cut(P,'chrome',front,rnd([(-.50,.795),(0,.800),(.50,.795),(.44,.655),(.25,.605),(-.25,.605),(-.44,.655)],.05),F); p.cut('chrome','mesh',front,rnd([(-.47,.782),(0,.787),(.47,.782),(.42,.668),(.24,.622),(-.24,.622),(-.42,.668)],.045),F)
    for z in(.675,.725): p.line('mesh','chrome',front,[(-.6,z),(.6,z)],.012,F)
    p.cut(P,'black',front,rnd([(-.46,.40),(.46,.40),(.40,.265),(-.40,.265)],.03),F); p.cut(P,'black',front,rnd([(.53,.40),(.70,.385),(.68,.285),(.55,.275)],.03),F)
    D=diag(.62); C=lambda k,n:k[1]<1.05 and k[0]>.3
    p.cut(P,'lampedge',D,rnd([(.440,.650),(.500,.760),(.700,.860),(1.000,.930),(1.095,.905),(1.040,.780),(.860,.655),(.620,.612)],.035),C); p.cut('lampedge','lamp',D,rnd([(.452,.655),(.508,.752),(.703,.850),(.998,.920),(1.080,.899),(1.030,.785),(.856,.664),(.622,.622)],.035),C)
    p.cut('lamp','reflect',D,circ(.700,.735,.074),C); p.cut('reflect','bulb',D,circ(.700,.735,.036),C); p.cut('lamp','reflect',D,circ(.555,.700,.040),C); p.cut('lamp','amber',D,rnd([(.86,.70),(.84,.80),(1.02,.885),(1.04,.86),(.99,.77)],.02),C)
    E=diag(.70,True); o=-L*sin(.70); C2=lambda k,n:k[1]>L-.75 and k[0]>.3
    p.cut(P,'tail',E,rnd([(o+.475,.905),(o+.455,1.130),(o+.640,1.175),(o+.905,1.130),(o+.900,1.03),(o+.720,.885)],.04),C2); p.cut('tail','white',E,rnd([(o+.50,.935),(o+.50,.985),(o+.80,1.00),(o+.75,.945)],.015),C2)
    G=lambda k,n:S(k,n)
    p.line(P,'gap',side,[(1.215,.935),(1.235,.70),(1.225,.40),(1.26,.30),(2.36,.285),(2.44,.36),(2.475,.62),(2.465,1.00)],.008,G); p.line(P,'gap',side,[(2.44,.33),(2.50,.29),(2.93,.29),(3.02,.36),(3.09,.52),(3.24,.665),(3.42,.75),(3.50,.90),(3.545,1.09)],.008,G)
    p.line(P,'gap',top,[(.47,.10),(.62,.30),(.715,.62),(.745,1.02)],.009,lambda k,n:k[2]>.70 and k[1]<1.3); p.line(P,'gap',front,[(-.45,.803),(.45,.803)],.008,F); p.line(P,'gap',front,[(-.66,.60),(.66,.60)],.007,B); p.line(P,'gap',front,[(.655,.60),(.66,1.0),(.61,1.40)],.007,B)
    p.cut(P,'gap',side,rnd([(3.62,.93),(3.78,.94),(3.78,.79),(3.62,.78)],.03),S); p.cut('gap',P,side,rnd([(3.627,.923),(3.773,.933),(3.773,.797),(3.627,.787)],.027),S)
L_=lambda c:c['L']
def back(c,z):      # y of the tail at height z
    f=pch(c['top']); y=c['L']
    while f(y)<z: y-=.002
    return y
def tiida_trim(p,c):
    X=c['hw']; H=lambda y,z:p.soft((X-.010,y,z),(.045,.20,.032),'paint',True,n=3)
    H(2.29,.905); H(3.13,.945)
    p.soft((X+.075,1.50,1.035),(.175,.115,.145),'paint',True,n=3); p.soft((X+.078,1.555,1.037),(.145,.012,.112),'mirror',True,n=4); p.soft((X-.01,1.49,.985),(.10,.07,.05),'black',True)
    p.tube([(.035+.052*cos(2*pi*k/28),-.004,.705+.052*sin(2*pi*k/28)) if 0 else (.050*cos(2*pi*k/28),-.012+.010*(sin(2*pi*k/28)+1)*.5,.705+.050*sin(2*pi*k/28)) for k in range(28)],.0075,'chrome',8,closed=True); p.box((0,-.010,.705),(.125,.012,.022),'chrome')
    p.tube([(-.36+.045*cos(2*pi*k/24),.030+.012*sin(2*pi*k/24),.345+.045*sin(2*pi*k/24)) for k in range(24)],.0095,'hook',8,closed=True); p.tube([(-.36,-.035,.39),(-.36,.10,.40)],.013,'under',8)
    p.box((0,-.028,.480),(.46,.010,.115),'black'); p.box((0,back(c,.80)+.012,.80),(.46,.010,.115),'black',rx=-.3)
    p.tube([(-.62,.985,1.022),(-.25,.905,1.030),(.10,.93,1.045)],[.010,.008,.007],'black',6); p.tube([(.05,.93,1.028),(.35,.925,1.04),(.66,1.06,1.05)],[.010,.008,.007],'black',6)
    p.tube([(.0,L_(c)-.62,1.51),(.0,L_(c)-.50,1.67)],[.006,.002],'black',6); p.soft((0,3.735,1.437),(1.04,.24,.045),'paint',n=3,rx=-.12); p.box((0,3.853,1.424),(.26,.01,.02),'tail')
    p.box((0,back(c,.93)+.004,.93),(.62,.03,.028),'chrome')
TI=dict(name='tiida',L=4.205,hw=.848,r=.311,tw=.185,rim=.205,arch=.352,axles=(.875,3.475),flare=.012,tum=.30,spokes=(7,'fat'),
 top=[(0,.47),(.006,.56),(.022,.66),(.05,.735),(.10,.795),(.20,.835),(.42,.900),(.70,.957),(.93,1.000),(1.02,1.045),(1.25,1.172),(1.55,1.330),(1.85,1.452),(2.05,1.500),(2.35,1.530),(2.75,1.528),(3.25,1.500),(3.62,1.462),(3.74,1.42),(3.84,1.31),(3.93,1.17),(4.00,1.04),(4.06,.95),(4.125,.80),(4.165,.68),(4.19,.60),(4.205,.48)],
 bot=[(0,.47),(.006,.38),(.03,.27),(.10,.205),(.3,.185),(1.2,.185),(3.0,.19),(3.9,.23),(4.12,.30),(4.19,.38),(4.205,.48)],
 belt=[(0,.47),(.10,.60),(.40,.76),(.9,.905),(1.3,.950),(2.4,1.000),(3.5,1.070),(3.85,1.00),(4.05,.80),(4.205,.48)],
 wid=[(0,.60),(.03,.66),(.10,.715),(.25,.785),(.5,.825),(.9,.845),(1.5,.848),(3.2,.848),(3.7,.830),(3.95,.795),(4.1,.745),(4.18,.69),(4.205,.62)],
 sq=[(0,2.6),(.3,2.8),(.9,3.2),(1.2,3.6),(1.9,4.2),(3.4,4.2),(4.0,3.4),(4.205,2.6)],bow=[(0,.30),(.3,.24),(.9,.24),(1.3,.26),(1.9,.10),(2.6,0),(3.3,-.02),(3.8,-.13),(4.205,-.16)],
 line=lambda y,z:-.010*exp(-((z-(.60+.03*y))/.05)**2)*min(1,max(0,(y-1.25)/.3))*min(1,max(0,(3.1-y)/.3))-.006*exp(-((z-.40)/.05)**2)*min(1,max(0,(y-1.25)/.2))*min(1,max(0,(3.0-y)/.2)),
 floor=.30,seat=1.98,rear=2.88,sx=.36,fire=1.02,tail=3.95,dash=1.36,dz=.99,mir=(1.62,1.33),skin=tiida_skin,trim=tiida_trim,wheelx=.755,steer=(.36,1.66,.93,.185),head=.30)

# ------------------------------------------------ silver SUV
def xt_skin(p,c,S):
    L=c['L']; P='paint'; F=lambda k,n:k[1]<2.0 and n[1]<.05; B=lambda k,n:k[1]>L-.9 and n[1]>.05
    p.cut(P,'black',side,rnd([(1.33,1.085),(1.80,1.440),(2.02,1.545),(3.0,1.572),(3.98,1.545),(4.10,1.40),(4.14,1.135),(2.6,1.075)],.045),S)
    for w in([(1.46,1.100),(1.86,1.425),(2.05,1.520),(2.43,1.538),(2.455,1.098)],[(2.545,1.100),(2.535,1.540),(3.30,1.538),(3.40,1.105)],[(3.475,1.130),(3.40,1.532),(3.95,1.516),(4.045,1.385),(4.075,1.155)]): p.cut('black','glass',side,rnd(w,.04),S)
    p.cut(P,'black',front,rnd([(-.76,1.12),(-.62,1.570),(0,1.592),(.62,1.570),(.76,1.12),(.4,1.105),(-.4,1.105)],.06),lambda k,n:F(k,n) and k[1]>.9); p.cut('black','glass',front,rnd([(-.72,1.135),(-.595,1.552),(0,1.574),(.595,1.552),(.72,1.135),(.4,1.12),(-.4,1.12)],.05),lambda k,n:F(k,n) and k[1]>.9)
    p.cut(P,'glass',front,rnd([(-.63,1.13),(-.565,1.52),(0,1.54),(.565,1.52),(.63,1.13)],.07),B)
    p.cut(P,'chrome',front,rnd([(-.42,.930),(.42,.930),(.33,.725),(.20,.690),(-.20,.690),(-.33,.725)],.04),F); p.cut('chrome','mesh',front,rnd([(-.385,.905),(.385,.905),(.305,.742),(.19,.710),(-.19,.710),(-.305,.742)],.035),F)
    for z in(.75,.785,.82,.855,.888): p.line('mesh','chrome',front,[(-.5,z),(.5,z)],.014,F)
    p.cut(P,'black',front,rnd([(-.42,.47),(.42,.47),(.34,.335),(-.34,.335)],.03),F); p.cut(P,'black',front,rnd([(.50,.52),(.68,.53),(.66,.41),(.52,.40)],.03),F)
    D=diag(.60); C=lambda k,n:k[1]<1.05 and k[0]>.3
    p.cut(P,'lampedge',D,rnd([(.405,.720),(.450,.945),(.700,1.000),(.965,.990),(.940,.820),(.850,.720),(.600,.690)],.05),C); p.cut('lampedge','lampold',D,rnd([(.418,.727),(.461,.935),(.702,.989),(.952,.979),(.928,.825),(.844,.730),(.602,.701)],.045),C)
    p.cut('lampold','reflect',D,circ(.590,.835,.088),C); p.cut('reflect','bulb',D,circ(.590,.835,.040),C); p.cut('lampold','reflect',D,circ(.775,.860,.062),C); p.cut('reflect','bulb',D,circ(.775,.860,.026),C)
    E=diag(.80,True); o=-L*sin(.80); C2=lambda k,n:k[1]>L-.75 and k[0]>.3
    p.cut(P,'tail',E,rnd([(o+.545,.86),(o+.560,1.18),(o+.600,1.52),(o+.665,1.52),(o+.735,1.15),(o+.760,.86)],.03),C2); p.cut('tail','white',E,rnd([(o+.56,.99),(o+.565,1.08),(o+.735,1.08),(o+.74,.99)],.012),C2)
    p.line(P,'gap',side,[(1.375,1.075),(1.375,.70),(1.36,.42),(1.40,.375),(2.40,.36),(2.475,.42),(2.50,.72),(2.50,1.085)],.009,S); p.line(P,'gap',side,[(2.48,.39),(2.52,.36),(3.02,.36),(3.10,.43),(3.16,.60),(3.33,.77),(3.43,.92),(3.44,1.10)],.009,S)
    p.line(P,'gap',top,[(.40,.13),(.63,.36),(.735,.70),(.755,1.18)],.010,lambda k,n:k[2]>.86 and k[1]<1.45); p.line(P,'gap',front,[(-.42,.945),(.42,.945)],.008,F); p.line(P,'gap',side,[(.06,.665),(.55,.70)],.008,S)
    p.line(P,'gap',front,[(-.68,.64),(.68,.64)],.008,B); p.line(P,'gap',front,[(.665,.64),(.66,1.1),(.60,1.55)],.008,B)
    p.cut(P,'gap',side,rnd([(3.80,1.06),(3.96,1.06),(3.96,.90),(3.80,.90)],.03),S); p.cut('gap',P,side,rnd([(3.807,1.053),(3.953,1.053),(3.953,.907),(3.807,.907)],.027),S)
def xt_trim(p,c):
    X=c['hw']; L=c['L']
    for y,z in((2.30,.985),(3.22,.985)): p.soft((X-.022,y,z),(.03,.215,.085),'paint',True,n=3); p.soft((X-.004,y,z),(.036,.165,.030),'chrome',True,n=3)
    p.soft((X-.004,1.90,.655),(.038,.98,.062),'paint',True,n=8); p.soft((X-.004,2.80,.655),(.038,.62,.062),'paint',True,n=8); p.box((X+.0145,1.90,.655),(.003,.93,.010),'chrome',True); p.box((X+.0145,2.80,.655),(.003,.57,.010),'chrome',True)
    p.soft((X+.085,1.60,1.150),(.200,.125,.165),'paint',True,n=3.5); p.soft((X+.088,1.660,1.152),(.170,.012,.132),'mirror',True,n=5); p.soft((X-.01,1.58,1.095),(.12,.08,.05),'black',True)
    p.box((X-.006,1.27,.915),(.012,.085,.040),'chrome',True); p.box((X+.0005,1.27,.915),(.003,.068,.026),'amber',True)
    p.tube([(.595,2.00,1.605),(.605,2.12,1.662),(.61,2.6,1.688),(.61,3.4,1.684),(.60,3.95,1.645),(.59,4.05,1.60)],.021,'black',8,True)
    p.tube([(.052*cos(2*pi*k/28),-.006+.012*(sin(2*pi*k/28)+1)*.5,.815+.052*sin(2*pi*k/28)) for k in range(28)],.009,'chrome',8,closed=True); p.box((0,-.004,.815),(.13,.012,.024),'chrome')
    p.box((0,-.030,.560),(.46,.010,.115),'black'); p.box((0,back(c,.86)+.008,.86),(.46,.010,.115),'black',rx=-.12)
    p.tube([(-.64,1.13,1.140),(-.25,1.055,1.150),(.10,1.08,1.165)],[.011,.009,.007],'black',6); p.tube([(.05,1.08,1.148),(.35,1.075,1.16),(.67,1.20,1.17)],[.011,.009,.007],'black',6)
    for x in(-.33,.33): p.soft((x,.86,1.075),(.05,.035,.022),'black')
    p.tube([(-.10,2.10,1.63),(-.10,2.24,1.70)],[.014,.004],'black',6); p.box((0,back(c,1.03)+.006,1.03),(.62,.03,.03),'chrome')
XT=dict(name='xtrail',L=4.51,hw=.882,r=.343,tw=.215,rim=.212,arch=.402,axles=(.915,3.54),flare=.022,tum=.27,spokes=(8,'twin'),
 top=[(0,.56),(.006,.68),(.02,.80),(.045,.885),(.09,.935),(.20,.975),(.50,1.030),(.85,1.075),(1.08,1.100),(1.16,1.135),(1.35,1.265),(1.60,1.430),(1.80,1.548),(1.96,1.605),(2.25,1.640),(2.8,1.655),(3.5,1.645),(4.00,1.622),(4.13,1.578),(4.22,1.42),(4.30,1.22),(4.355,1.08),(4.39,.95),(4.41,.75),(4.45,.67),(4.49,.63),(4.51,.52)],
 bot=[(0,.56),(.006,.45),(.03,.36),(.10,.30),(.3,.275),(1.2,.27),(3.2,.28),(4.1,.32),(4.42,.38),(4.50,.44),(4.51,.52)],
 belt=[(0,.56),(.08,.72),(.35,.90),(1.0,1.020),(1.4,1.065),(2.6,1.070),(3.9,1.090),(4.2,1.02),(4.38,.80),(4.51,.52)],
 wid=[(0,.64),(.03,.70),(.10,.755),(.25,.815),(.5,.850),(.9,.868),(1.4,.872),(3.4,.872),(3.9,.860),(4.2,.835),(4.38,.79),(4.48,.735),(4.51,.68)],
 sq=[(0,2.8),(.3,3.0),(1.0,3.8),(1.4,4.2),(2.0,4.8),(3.8,4.8),(4.3,4.0),(4.51,2.8)],bow=[(0,.27),(.3,.21),(1.0,.19),(1.4,.20),(2.0,.07),(2.7,0),(3.5,0),(4.0,-.07),(4.51,-.12)],
 floor=.42,seat=2.08,rear=3.00,sx=.38,fire=1.18,tail=4.28,dash=1.48,dz=1.10,mir=(1.74,1.44),skin=xt_skin,trim=xt_trim,wheelx=.765,steer=(.38,1.77,1.04,.19),head=.42)

MAT=dict(paint_t=(.23,.010,.017,.24,.20),paint_x=(.37,.375,.375,.30,.45),glass=(.012,.016,.018,.06,0),black=(.012,.012,.013,.45,0),gap=(.006,.004,.004,.9,0),chrome=(.72,.73,.74,.14,1),mesh=(.012,.012,.013,.7,0),lamp=(.40,.42,.44,.08,.45),lampold=(.46,.41,.24,.14,.3),lampedge=(.05,.05,.05,.4,0),reflect=(.80,.81,.83,.10,.9),bulb=(.93,.93,.90,.15,.1),amber=(.42,.15,.05,.2,0),tail=(.42,.008,.010,.12,0),white=(.75,.74,.72,.15,0),rubber=(.022,.022,.023,.9,0),alloy=(.56,.57,.59,.32,.75),under=(.014,.014,.015,.95,0),disc=(.30,.30,.31,.4,.8),seat=(.21,.19,.165,.9,0),dash=(.055,.055,.055,.8,0),inner=(.030,.029,.028,.95,0),mirror=(.75,.78,.80,.03,1),hook=(.60,.02,.02,.35,.1))
def glb(items,path):
    B=b'';acc=[];views=[];meshes=[];nodes=[];mats=[];mi={}
    def put(a,ty,ct,tgt,mm=False,norm=False):
        nonlocal B
        views.append(dict(buffer=0,byteOffset=len(B),byteLength=a.nbytes,target=tgt,**({'byteStride':a.nbytes//len(a)} if tgt==34962 else {}))); d=dict(bufferView=len(views)-1,componentType=ct,count=len(a),type=ty)
        if mm: d['min']=a[:,:3].min(0).tolist(); d['max']=a[:,:3].max(0).tolist()
        if norm: d['normalized']=True
        acc.append(d); B+=a.tobytes(); B+=b'\0'*(-len(B)%4); return len(acc)-1
    tot=0
    for name,p,suf in items:
        pr=[]; groups={}
        for m,T in p.T.items():
            if not T: continue
            m0={'paint':'paint'+suf,'under2':'under'}.get(m,m); g={'glass':'glass','bulb':'head','reflect':'head','tail':'tail'}.get(m,'all'); c=MAT[m0]; A=np.array(T).reshape(-1,6)
            P=np.stack([A[:,0],A[:,2],-A[:,1]],1); N=np.stack([A[:,3],A[:,5],-A[:,4]],1); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
            q=np.round(P*4000).astype(np.int32); n=np.round(N*63).astype(np.int32)*2; extra=np.tile(np.round(np.array([*c[:3]])*65535).astype(np.int32).tolist()+[int(c[3]*255),int(c[4]*255)],(len(q),1)); groups.setdefault(g,[]).append(np.concatenate([q,n,extra],1))
        for g,K in groups.items():
            U,ix=np.unique(np.concatenate(K),axis=0,return_inverse=True); ix=ix.reshape(-1,3); ix=ix[(ix[:,0]!=ix[:,1])&(ix[:,1]!=ix[:,2])&(ix[:,0]!=ix[:,2])]
            u,first=np.unique(ix.ravel(),return_index=True); order=u[np.argsort(first)]; re=np.zeros(len(U),int); re[order]=np.arange(len(order)); U=U[order]; ix=re[ix]
            if g not in mi: mi[g]=len(mats); mats.append(dict(name='c_'+g,pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,1],roughnessFactor=1,metallicFactor=1)))
            nn=np.zeros((len(U),4),np.int8); nn[:,:3]=U[:,3:6]; cc=np.full((len(U),4),65535,'<u2'); cc[:,:3]=U[:,6:9]; uv=np.zeros((len(U),4),np.uint8); uv[:,:2]=U[:,9:11]
            pr.append(dict(attributes=dict(POSITION=put((U[:,:3]/4000).astype('<f4'),'VEC3',5126,34962,True),NORMAL=put(nn,'VEC3',5120,34962,norm=True),COLOR_0=put(cc,'VEC4',5123,34962,norm=True),TEXCOORD_0=put(uv,'VEC2',5121,34962,norm=True)),indices=put(ix.ravel().astype('<u4'),'SCALAR',5125,34963),material=mi[g])); tot+=len(ix); print(name,g,len(ix))
        meshes.append(dict(name=name,primitives=pr)); nodes.append(dict(name=name,mesh=len(meshes)-1))
    J=json.dumps(dict(asset=dict(version='2.0'),extensionsUsed=['KHR_mesh_quantization'],extensionsRequired=['KHR_mesh_quantization'],scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,materials=mats,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(B))]),separators=(',',':')).encode(); J+=b' '*(-len(J)%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(J)+len(B))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(B),0x004E4942)+B); print(path,'triangles',tot)
def shift(p,dy):
    for m in p.T:
        for t in p.T[m]: pass
        p.T[m]=[t-np.array([0,dy,0,0,0,0]) for t in p.T[m]]
def steering(c):
    p=Part(); r=c['steer'][3]; p.tube([(r*cos(2*pi*k/28),0,r*sin(2*pi*k/28)) for k in range(28)],.014,'black',8,closed=True); p.soft((0,.02,0),(.13,.05,.11),'black',n=3); p.box((0,.012,0),(2*r,.016,.032),'black'); p.box((0,.012,-r/2),(.032,.016,r),'black'); return p
if __name__=='__main__':
    it=[];info=[]
    for c,s in((TI,'_t'),(XT,'_x')):
        mid=sum(c['axles'])/2; b=build(c); shift(b,mid); it+= [(c['name'],b,s),(c['name']+'_wheel',wheel(c),s),(c['name']+'_steer',steering(c),s)]
        info.append(dict(name=c['name'],r=c['r'],ax=[mid-c['axles'][0],mid-c['axles'][1]],wx=c['wheelx'],st=[c['steer'][0],c['steer'][2],mid-c['steer'][1]],seats=[[c['sx'],mid-c['seat']],[-c['sx'],mid-c['seat']],[c['sx'],mid-c['rear']],[-c['sx'],mid-c['rear']]],floor=c['floor'],nose=mid,tail=mid-c['L'],hw=c['hw']))
    glb(it,'cars.glb'); print(json.dumps(info))
