import bpy
src=open('scene.py').read(); exec(src[:src.index('# ---------- bicycle')])
SK=mat('pskin',(.30,.145,.08),.55); HR=mat('phair',(.012,.009,.008),.5); SH=mat('pshirt',(.6,.05,.05),.8); MU=mat('pmundu',(.82,.78,.68),.85); KA=mat('pgold',(.75,.45,.08),.4); EW=mat('peye',(.55,.52,.49),.25); IR=mat('piris',(.03,.015,.01),.15); LP=mat('plip',(.30,.09,.07),.5); SD=mat('psandal',(.10,.05,.025),.7)
D=[]
def part(w,name,mats,parent=None,loc=(0,0,0),vox=0,tris=0,sm=4):
    o=w.obj(name,mats,parent); o.location=loc
    if vox:
        q=o.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=vox; q.use_smooth_shade=True; q=o.modifiers.new('s','SMOOTH'); q.iterations=sm; q.factor=.5
        q=o.modifiers.new('d','DECIMATE'); dg=bpy.context.evaluated_depsgraph_get(); q.ratio=1; n=len(o.evaluated_get(dg).data.polygons)*2; q.ratio=min(1,tris/n)
    return o
P=ob('body',None); HIP=ob('hips',None,P,(0,0,.95)); SPI=ob('spine',None,P,(0,0,1.0)); NEC=ob('neck',None,SPI,(0,.012,.44))
from mathutils import Matrix as MX
def off(o,x,y,z):      # built around the feet, hung on a joint
    for v in o.data.vertices: v.co.x-=x; v.co.y-=y; v.co.z-=z
    return o
# head: forward is -Y, metres
w=MB(); H=1.60
w.ell((0,.012,H+.035),(.076,.094,.088)); w.ell((0,-.018,H-.025),(.060,.070,.075)); w.ell((0,-.040,H-.078),(.036,.040,.026))
w.ell((0,-.080,H+.028),(.050,.016,.012)); w.tube([(0,-.082,H+.022),(0,-.098,H-.004),(0,-.106,H-.022)],[.008,.011,.013],10); [w.ell((s*.012,-.094,H-.024),(.010,.011,.008)) for s in(-1,1)]
for s in(-1,1): w.ell((s*.038,-.062,H-.012),(.022,.020,.018)); w.ell((s*.078,.012,H+.004),(.009,.019,.030),rot=Matrix.Rotation(s*.25,3,'Z'))
w.tube([(0,.02,1.42),(0,.012,1.48),(0,.008,H-.05)],[.062,.050,.052],18); part(w,'head',[SK],P,vox=.0055,tris=3000,sm=3)
w=MB()
for s in(-1,1):
    w.ell((s*.031,-.071,H+.010),(.0125,.0115,.0066),0,u=14,w=10); w.ell((s*.031,-.0795,H+.010),(.0066,.0058,.0066),1,u=12,w=8)
    w.tube([(s*.014,-.090,H+.030),(s*.032,-.0885,H+.037),(s*.050,-.074,H+.031)],[.0025,.0042,.002],8,2)
w.ell((0,-.0855,H-.050),(.021,.007,.0042),3,u=16,w=8); w.ell((0,-.0845,H-.058),(.018,.007,.0048),3,u=16,w=8); w.obj('face',[EW,IR,HR,LP],P)
w=MB(); random.seed(3)
w.ell((0,.026,H+.052),(.086,.098,.090)); w.ell((0,.075,H-.005),(.068,.046,.060)); w.ell((.012,-.050,H+.108),(.062,.045,.030)); [w.ell((s*.074,.012,H+.040),(.014,.040,.034)) for s in(-1,1)]
for i in range(60):
    a=random.uniform(0,6.28); t=random.uniform(0,1.15); w.ell((.080*sin(t)*cos(a),.030+.092*sin(t)*sin(a),H+.055+.086*cos(t)),random.uniform(.010,.018),u=8,w=6)
part(w,'hair',[HR],P,vox=.007,tris=1800,sm=2)
# torso with shirt
w=MB(); w.ell((0,.005,1.27),(.150,.098,.155)); w.ell((0,-.005,1.08),(.132,.096,.150)); w.ell((0,0,.97),(.140,.102,.085)); [w.ell((s*.118,.012,1.372),(.066,.054,.046)) for s in(-1,1)]; w.tube([(0,.016,1.36),(0,.014,1.435)],[.105,.066],18)
part(w,'torso',[SH],P,vox=.012,tris=1500,sm=5)
w=MB(); w.torus(.063,.010,0,28,8); w.v=[(x,.014+z*.95,1.437-z*.10*(-1)) for x,y,z in w.v] if False else [(x,.012+z,1.438+y+z*.18) for x,y,z in w.v]
for i in range(5): w.ell((0,-.100-.004*sin(i),1.33-.075*i),(.0055,.004,.0055),1,u=8,w=6)
w.obj('collar',[SH,EW],P)
for s,n in((-1,'L'),(1,'R')):
    a=ob('arm'+n,None,SPI,(s*.180,.010,.375)); w=MB(); w.tube([(0,0,.012),(s*.006,0,-.03),(s*.012,0,-.12),(s*.014,0,-.185)],[.030,.046,.048,.052],16,0); w.ell((0,0,.0),(.040,.043,.036),0); w.obj('sleeve'+n,[SH],a)
    w=MB(); w.tube([(s*.012,0,-.12),(s*.014,0,-.2),(s*.016,0,-.275)],[.040,.038,.033],14); w.ell((s*.016,0,-.275),.034); w.obj('upper'+n,[SK],a)
    f=ob('fore'+n,None,a,(s*.016,0,-.275)); w=MB(); w.tube([(0,0,0),(0,-.004,-.07),(0,-.006,-.15),(0,-.006,-.235)],[.033,.036,.029,.021],14); w.ell((0,-.008,-.285),(.018,.034,.048))
    for k in range(4): y=-.032+.017*k; w.tube([(0,y,-.31),(-s*.004,y*1.05,-.345),(-s*.014,y*1.05,-.375-.006*(k in(1,2)))],[.0095,.0088,.0065],8)
    w.tube([(0,-.032,-.265),(-s*.010,-.056,-.295),(-s*.012,-.062,-.322)],[.012,.0105,.008],8); part(w,'hand'+n,[SK],f,vox=.0055,tris=900,sm=3)
    l=ob('leg'+n,None,HIP,(s*.085,0,-.02)); w=MB(); w.tube([(0,0,.03),(0,-.004,-.12),(0,-.006,-.28),(0,-.002,-.42),(0,0,-.46)],[.070,.076,.064,.052,.047],16); w.ell((0,-.012,-.450),(.047,.050,.055)); part(w,'thigh'+n,[SK],l,vox=.010,tris=420,sm=3)
    k_=ob('shin'+n,None,l,(0,0,-.45)); w=MB(); w.tube([(0,0,.02),(0,.006,-.10),(0,.016,-.17),(0,.012,-.29),(0,.008,-.40)],[.047,.052,.054,.040,.031],16); w.ell((0,-.014,.0),(.044,.044,.05)); part(w,'calf'+n,[SK],k_,vox=.009,tris=460,sm=3)
    f=ob('ankle'+n,None,k_,(0,.008,-.40)); w=MB(); w.tube([(0,0,.03),(0,0,-.02)],[.032,.034],14); w.ell((0,-.050,-.032),(.040,.100,.028)); w.ell((0,.022,-.022),(.032,.038,.036)); [w.ell((s*(-.022+.012*k),-.140+.006*k,-.044),(.0085,.017,.011),u=8,w=6) for k in range(5)]
    part(w,'foot'+n,[SK],f,vox=.008,tris=560,sm=3); w=MB(); w.ell((0,-.050,-.062),(.050,.128,.012)); w.tube([(-.040,-.055,-.050),(0,-.090,.004),(.040,-.055,-.050)],.009,8); w.obj('sandal'+n,[SD],f)
# mundu folded up to the knee, two layers, gold border
w=MB(); nz,na=14,72; v=[]
for layer,(z0,z1,out) in enumerate(((1.03,.50,0),(1.025,.62,.012))):
    n0=len(v)
    for i in range(nz+1):
        t=i/nz; z=z0+(z1-z0)*t
        for k in range(na):
            a=2*pi*k/na; fold=(.002+.010*t)*sin(a*11+.8*sin(a*3)+layer*2)+(.008*t)*sin(a*5+1+layer); r=out*min(1,.4+t)+fold; v.append(((.152+.034*t+r)*cos(a),(.112+.046*t+r)*sin(a),z+(.012*sin(a*3+layer) if i==nz else 0)))
    w.add(v[n0:],[(i*na+k,(i+1)*na+k,(i+1)*na+(k+1)%na,i*na+(k+1)%na) for i in range(nz) for k in range(na)],0)
    for q in range(nz*na): w.m[-nz*na+q]=1 if q//na==nz-1 else 0
w.tube([(.151*cos(2*pi*k/36),.111*sin(2*pi*k/36),1.022+.004*sin(k)) for k in range(37)],.012,8,0)
o=w.obj('mundu',[MU,KA],P)
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.modifiers:
        dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
bpy.context.view_layer.update()
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.parent==P:
        if o.name.startswith('mundu'): off(o,0,0,.95); o.parent=HIP
        elif o.name.startswith(('head','face','hair')): off(o,0,.012,1.44); o.parent=NEC
        else: off(o,0,0,1.0); o.parent=SPI
print('TRIS',sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type=='MESH'))
bpy.ops.export_scene.gltf(filepath='models/person2.glb',export_format='GLB',export_animations=False)
