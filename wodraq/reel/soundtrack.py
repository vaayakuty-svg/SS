# Original synthesised soundtrack: warm pad, felt-piano plucks, wooden knocks on the cuts. No samples.
import numpy as np, wave
SR=44100; D=32; N=SR*D; L=np.zeros(N); R=np.zeros(N); rng=np.random.default_rng(3)
def put(x,t,g=1,pan=0):
    i=int(t*SR); x=x[:max(0,N-i)]; L[i:i+len(x)]+=x*g*np.sqrt((1-pan)/2); R[i:i+len(x)]+=x*g*np.sqrt((1+pan)/2)
f=lambda m:440*2**((m-69)/12)
def lp(x,c):
    X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(q/c)**4),len(x))
def pad(ms,d):
    t=np.arange(int(d*SR))/SR; x=sum(np.sin(2*np.pi*f(m)*(1+dt)*t+k)*a for m in ms for k,(dt,a) in enumerate([(0,1),(.0021,.6),(-.0019,.6)]))
    return x*np.minimum(1,t/1.2)*np.minimum(1,(d-t)/1.4)/len(ms)
def pluck(m,d=1.6):
    t=np.arange(int(d*SR))/SR; w=2*np.pi*f(m)*t
    return (np.sin(w)+.35*np.sin(2*w)*np.exp(-5*t)+.12*np.sin(3.01*w)*np.exp(-9*t))*np.exp(-3.2*t)*np.minimum(1,t/.004)
def knock(p=190,d=.35):
    t=np.arange(int(d*SR))/SR; return np.sin(2*np.pi*(p*t+18*(1-np.exp(-40*t))/40))*np.exp(-26*t)+.5*np.sin(2*np.pi*p*2.76*t)*np.exp(-55*t)+lp(rng.normal(size=len(t)),2500)*np.exp(-160*t)
def whoosh(d,c=1400):
    n=int(d*SR); t=np.linspace(0,1,n); return lp(rng.normal(size=n),c)*np.sin(np.pi*t**1.6)**2
def thump(d=.5):
    t=np.arange(int(d*SR))/SR; return np.sin(2*np.pi*(46*t+60*(1-np.exp(-28*t))/28))*np.exp(-7*t)
beat=.5; ch=[[50,57,62,66],[47,54,59,62],[43,50,59,66],[45,52,57,64]]
for i in range(8):
    dim=.8 if i in(0,) else 1; put(pad(ch[i%4],5.2),i*4,.16*dim)
pat=[0,2,3,1,2,3,1,2]
for b in range(int((31-5.6)/beat)):
    t=5.5+b*beat
    if 18<t<21.4: continue
    c=ch[int(t//4)%4]; put(pluck(c[pat[b%8]]+12+(12 if b%8==5 else 0)),t,.13,(-1)**b*.35)
    if t<30 and b%4==0: put(thump(),t,.26)
    if t<30 and b%2==1: put(knock(330,.12),t,.05,.3)
put(whoosh(2.6,900),.9,.55,-.2); put(whoosh(1.8,1500),3,.5,.2); put(thump(.9),5.1,.55); put(whoosh(1.4,2200),4.9,.4)
put(whoosh(1.5),7.7,.35); put(knock(120,.5),9.5,.6); put(thump(),9.5,.4)
for j in range(6): put(knock(420+j*14,.08),10.15+j*.14,.13,.4)
put(whoosh(1.1),11.6,.4)
for j,t in enumerate([12.4,13.9,15,16.1,17.1]): put(knock(150+j*22),t,.4,(-1)**j*.3)
put(whoosh(1.2),17.7,.4); put(lp(rng.normal(size=int(2.6*SR)),4200)*np.linspace(1,0,int(2.6*SR))**1.5*np.minimum(1,np.linspace(0,6,int(2.6*SR))),18.4,.07)
put(knock(120,.5),21.95,.6); put(thump(),21.95,.4)
for j in range(7): put(knock(420+j*14,.08),23.05+j*.155,.13,.4)
for j in range(9): put(knock(170+rng.integers(0,260),.25),24.65+j*.07,.2,rng.uniform(-.8,.8))
put(whoosh(1),24.6,.5)
for t in[26.05,27.05,28.05,29.15]: put(whoosh(.7,2600),t-.2,.28); put(knock(240),t+.15,.3)
for m in[62,66,69,74]: put(pluck(m,2.4),30,.12)
x=np.stack([L,R],1); t=np.arange(N)/SR; x*=(np.minimum(1,t/.3)*np.minimum(1,(D-t)/1.6))[:,None]
# short room
for dl,g in[(.031,.22),(.047,.17),(.083,.12),(.127,.08)]: k=int(dl*SR); x[k:]+=x[:-k][:,::-1]*g
x=np.tanh(x/np.abs(x).max()*1.5)*.86
w=wave.open(__import__('sys').argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
print(np.abs(x).max())
