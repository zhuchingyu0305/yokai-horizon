"""Build the original Crownvale cast as portable glTF skins and VRM 1 avatars."""
import json, math, struct, pathlib, zlib, base64
from math import sin, cos, pi
from collections import defaultdict
OUT=pathlib.Path(__file__).resolve().parents[1]/'public/assets/characters'
class Model:
    def __init__(self):
        self.faceRanges=[]; self.nodes=[]; self.bones={}; self.centers={}; self.p=[]; self.uv=[]; self.j=[]; self.w=[]; self.faces=[]; self.colors=[]; self.eyes=[];self.mouth=[];self.brows=[]
    def bone(self,name,pos,parent=None):
        idx=len(self.nodes); self.bones[name]=idx; self.centers[name]=pos
        origin=self.centers[parent] if parent else (0,0,0)
        self.nodes.append(dict(name=name,translation=[a-b for a,b in zip(pos,origin)]))
        if parent:self.nodes[self.bones[parent]].setdefault('children',[]).append(idx)
    def tube(self,rings,color,bone,n=14,axis='y',feature=None):
        if color not in self.colors:self.colors.append(color)
        base=len(self.p)
        for k,(x,y,z,r,d) in enumerate(rings):
            joint=bone[min(k,len(bone)-1)] if isinstance(bone,list) else bone
            if isinstance(joint,tuple):a,b,f=joint
            else:a=b=joint;f=0
            for i in range(n):
                angle=2*pi*i/n;c=cos(angle)*r;s=sin(angle)*d
                pos={'y':(x+c,y,z+s),'x':(x,y+c,z+s),'z':(x+c,y+s,z)}[axis]
                idx=len(self.p);self.p.append(pos);self.uv.append(((self.colors.index(color)+.5)/64,.5))
                self.j.append((self.bones[a],self.bones[b],0,0));self.w.append((1-f,f,0,0))
                if feature is not None:feature.append(idx)
        for k in range(len(rings)-1):
            for i in range(n):
                a=base+k*n+i;b=base+k*n+(i+1)%n
                self.faces.extend([(a,a+n,b),(b,a+n,b+n)] if axis=='y' else [(a,b,a+n),(b,b+n,a+n)])
        for i in range(1,n-1):
            self.faces.extend([(base,base+i,base+i+1),(base+(len(rings)-1)*n,base+(len(rings)-1)*n+i+1,base+(len(rings)-1)*n+i)])
    def lens(self,x,y,z,w,h,col,bone,feature=None):
        self.tube([(x,y,z,.01*w,.01*h),(x,y,z+.005,w,h),(x,y,z+.012,w*.88,h*.86)],col,bone,18,'z',feature)
    def save(self,name,human=True):
        raw=bytearray(); views=[];acc=[]
        def buf(data):
            while len(raw)%4:raw.append(0)
            views.append(dict(buffer=0,byteOffset=len(raw),byteLength=len(data)));raw.extend(data);return len(views)-1
        def attr(vals,fmt,typ,comp,dim,bounds=False):
            flat=[v for row in vals for v in row];obj=dict(bufferView=buf(struct.pack('<'+fmt*len(flat),*flat)),componentType=comp,count=len(vals),type=typ)
            if bounds:obj.update(min=[min(a[i] for a in vals) for i in range(dim)],max=[max(a[i] for a in vals) for i in range(dim)])
            acc.append(obj);return len(acc)-1
        norm=[[0,0,0] for _ in self.p]
        for a,b,c in self.faces:
            u=[self.p[b][i]-self.p[a][i] for i in range(3)];v=[self.p[c][i]-self.p[a][i] for i in range(3)]
            n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
            for j in [a,b,c]:
                for k in range(3):norm[j][k]+=n[k]
        norm=[[x/(math.sqrt(sum(y*y for y in n)) or 1) for x in n] for n in norm]
        attrs=dict(POSITION=attr(self.p,'f','VEC3',5126,3,True),NORMAL=attr(norm,'f','VEC3',5126,3),TEXCOORD_0=attr(self.uv,'f','VEC2',5126,2),JOINTS_0=attr(self.j,'H','VEC4',5123,4),WEIGHTS_0=attr(self.w,'f','VEC4',5126,4))
        prim=dict(attributes=attrs,indices=attr([(i,) for f in self.faces for i in f],'H','SCALAR',5123,1),material=0)
        joints=list(range(len(self.nodes)));mats=[]
        for x,y,z in self.centers.values():mats.append([1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1])
        inv=attr(mats,'f','MAT4',5126,16);meshNode=len(self.nodes);self.nodes.append(dict(name=name,mesh=0,skin=0))
        if name in ('Elowen','Marta','Bran','Nell','Aya','Pip','Guardian','Bandit'):
            self.nodes[meshNode]['extras']={'maskFaceRanges':self.faceRanges}
            if hasattr(self,'hatRange'):self.nodes[meshNode]['extras']['hatRange']=self.hatRange
        presets={}
        if human:
            prim['targets']=[]
            for exp in ['blink','happy','angry','surprised','aa']:
                delta=[[0.,0.,0.] for _ in self.p]
                if exp=='blink':
                    for i in self.eyes:delta[i][1]=(1.729-self.p[i][1])*.96
                if exp in ['happy','surprised','aa']:
                    for i in self.mouth:delta[i][1]=(abs(self.p[i][0])*.29 if exp=='happy' else (self.p[i][1]-1.63)*2.6)
                if exp in ['angry','surprised']:
                    for i in self.brows:delta[i][1]=(-.025+abs(self.p[i][0])*.19 if exp=='angry' else .017)
                target=attr(delta,'f','VEC3',5126,3,True);idx=len(prim['targets']);prim['targets'].append(dict(POSITION=target))
                presets[exp]=dict(morphTargetBinds=[dict(node=meshNode,index=idx,weight=1)])
        def chunk(k,b):return struct.pack('>I',len(b))+k+b+struct.pack('>I',zlib.crc32(k+b))
        pixels=b''.join(bytes.fromhex(col) for col in self.colors);pixels+=bytes(64*3-len(pixels))
        png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',64,1,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b'\0'+pixels))+chunk(b'IEND',b'')
        tex=buf(png);material=dict(name=name+' palette',doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=1))
        data=dict(asset=dict(version='2.0',generator='Crownvale Atelier'),scene=0,scenes=[dict(nodes=[0,meshNode])],nodes=self.nodes,skins=[dict(joints=joints,inverseBindMatrices=inv)],meshes=[dict(primitives=[prim])],materials=[material],textures=[dict(source=0,sampler=0)],images=[dict(bufferView=tex,mimeType='image/png')],samplers=[dict(magFilter=9728,minFilter=9728)],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(raw))])
        if human:
            material['extensions']={'VRMC_materials_mtoon':dict(specVersion='1.0',shadeColorFactor=[.60,.62,.79],shadingShiftFactor=-.12,shadingToonyFactor=.77,parametricRimColorFactor=[.24,.22,.18],rimLightingMixFactor=.75,outlineWidthMode='worldCoordinates',outlineWidthFactor=.0018,outlineColorFactor=[.13,.08,.14])}
            vrm=dict(specVersion='1.0',meta=dict(name=name,authors=['Crownvale Atelier'],licenseUrl='https://vrm.dev/licenses/1.0/',otherLicenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',allowRedistribution=True,modification='allowModificationRedistribution'),humanoid=dict(humanBones={b:dict(node=i) for b,i in self.bones.items() if b not in ['ribbon','ribbonTip']}),expressions=dict(preset=presets),lookAt=dict(type='bone',offsetFromHeadBone=[0,.05,.12],**{k:dict(inputMaxValue=75,outputScale=12) for k in ['rangeMapHorizontalInner','rangeMapHorizontalOuter','rangeMapVerticalDown','rangeMapVerticalUp']}))
            spring=dict(specVersion='1.0',springs=[dict(name='Cloth',joints=[dict(node=self.bones[k],hitRadius=.015,stiffness=.65,dragForce=.5,gravityPower=.22,gravityDir=[0,-1,0]) for k in ['ribbon','ribbonTip']])])
            data['extensionsUsed']=['VRMC_vrm','VRMC_materials_mtoon','VRMC_springBone'];data['extensions']={'VRMC_vrm':vrm,'VRMC_springBone':spring}
        j=json.dumps(data,separators=(',',':')).encode();j+=b' '*(-len(j)%4);raw+=bytes(-len(raw)%4)
        (OUT/(name+('.vrm' if human else '.glb'))).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(raw))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(raw),b'BIN\0')+raw)

def humanoid(name,cloth,hair,eye,long=False,role=''):
    m=Model();t=m.tube;b=m.bone;gold='e2af61';hide='6e4440';boots='4b3640';skin='f2bc9c';dark='384156';white='f8ecd4'
    b('hips',(0,.90,0));b('spine',(0,1.05,0),'hips');b('chest',(0,1.29,0),'spine');b('neck',(0,1.51,0),'chest');b('head',(0,1.59,0),'neck')
    def rings(spec,color,joint,n=18):t([(0,y,z,r,d) for y,z,r,d in spec],color,joint,n)
    rings([(.81,0,.17,.12),(.98,0,.155,.104),(1.10,0,.144,.101),(1.27,.004,.203,.128),(1.39,0,.238,.123),(1.475,0,.128,.079)],cloth,['hips','hips','spine',('spine','chest',.6),'chest','chest'])
    rings([(1.43,0,.075,.066),(1.54,0,.061,.064),(1.605,0,.068,.065)],skin,'neck')
    start=len(m.faces)
    rings([(1.565,.04,.012,.02),(1.588,.031,.076,.076),(1.635,.022,.12,.108),(1.71,0,.149,.141),(1.786,-.006,.155,.144),(1.84,-.012,.122,.112),(1.865,-.018,.025,.03)],skin,'head',28)
    m.faceRanges.append([start,len(m.faces)])
    # A tapered forelock and overlapping lancet-shaped strands soften the silhouette.
    rings([(1.775,-.012,.16,.148),(1.837,-.015,.148,.135),(1.89,-.024,.089,.094),(1.90,-.027,.012,.012)],hair,'head',24)
    for i in range(19):
        a=i*2*pi/19;front=max(0,cos(a));x=.134*sin(a);z=.129*cos(a)-.014
        tip=1.55+.205*front+.027*sin(i*4.2) if long else 1.64+.113*front+.028*sin(i*4.2)
        t([(x-.022,tip,z+.012,.002,.003),(x,tip+.066,z+.013,.047,.033),(x*.96,1.81,z,.055,.041),(x*.58,1.865,z*.57,.035,.036)],'a13945' if i==2 and name=='Rowan' else hair,'head',8)
    b('ribbon',(0,1.78,-.132),'head');b('ribbonTip',(0,1.48,-.20),'ribbon')
    if long:t([(0,1.13,-.21,.018,.025),(.036,1.37,-.24,.084,.07),(0,1.6,-.213,.09,.065),(0,1.79,-.16,.057,.06)],hair,['ribbonTip','ribbonTip','ribbon','ribbon'])
    t([(-.07,1.76,-.17,.06,.02),(0,1.793,-.16,.037,.06),(.07,1.82,-.17,.055,.032)],cloth,'ribbon',8)
    for side,s in [('left',1),('right',-1)]:
        eyeBone=side+'Eye';b(eyeBone,(s*.064,1.729,.135),'head')
        for suffix,x,y,parent in [('UpperArm',.205,1.39,'chest'),('LowerArm',.45,1.39,side+'UpperArm'),('Hand',.665,1.39,side+'LowerArm')]:b(side+suffix,(s*x,y,0),parent)
        b(side+'UpperLeg',(s*.102,.92,0),'hips');b(side+'LowerLeg',(s*.102,.49,0),side+'UpperLeg');b(side+'Foot',(s*.102,.102,0),side+'LowerLeg')
        start=len(m.faces)
        for x,y,z,w,h,col,bone,feature in [(.065,1.731,.134,.048,.029,'503543','head',m.eyes),(.065,1.728,.139,.045,.024,'fff6e6','head',m.eyes),(.061,1.728,.151,.022,.025,eye,eyeBone,m.eyes),(.061,1.732,.159,.011,.017,'49363c',eyeBone,m.eyes),(.057,1.74,.169,.007,.008,'fff9dd',eyeBone,m.eyes),(.065,1.777,.131,.043,.007,hair,'head',m.brows)]:m.lens(s*x,y,z,w,h,col,bone,feature)
        m.faceRanges.append([start,len(m.faces)])
        def arm(rows,col,joints):t([(s*x,1.39,z,r,d) for x,z,r,d in rows],col,joints,14,'x')
        up=side+'UpperArm';lo=side+'LowerArm';hand=side+'Hand'
        arm([(.18,0,.091,.082),(.253,0,.09,.084),(.36,0,.067,.066),(.452,0,.059,.061)],cloth,[up,up,up,(up,lo,.5)])
        arm([(.44,0,.061,.061),(.49,0,.068,.064),(.60,0,.046,.047),(.659,0,.04,.04)],skin,lo)
        arm([(.55,0,.058,.058),(.65,0,.048,.047),(.69,.009,.049,.04)],hide,[lo,lo,hand])
        arm([(.658,0,.039,.037),(.71,.009,.042,.053),(.755,.017,.029,.044),(.782,.023,.013,.017)],skin,hand)
        u=side+'UpperLeg';l=side+'LowerLeg';f=side+'Foot';x=s*.102
        t([(x,.45,0,.054,.059),(x,.52,0,.068,.069),(x,.68,0,.084,.079),(x,.87,0,.092,.087),(x,.94,0,.085,.079)],dark,[l,(l,u,.55),u,u,u])
        top=.67 if long else .48
        t([(x,.065,.04,.059,.093),(x,.13,0,.053,.062),(x,.28,-.011,.074,.081),(x,.42,0,.067,.068),(x,top,0,.084,.083)],boots,[f,(f,l,.72),l,l,u if long else l])
        t([(x,.022,.044,.061,.123),(x,.055,.052,.068,.14),(x,.086,.027,.059,.107),(x,.12,-.005,.053,.064)],boots,f)
        t([(x,top-.022,0,.084,.083),(x,top,0,.086,.084)],gold,u if long else l)
    start=len(m.faces)
    m.lens(0,1.631,.133,.027,.005,'b27774','head',m.mouth)
    t([(0,1.677,.145,.008,.014),(0,1.69,.147,.014,.021),(0,1.71,.139,.004,.008)],skin,'head',10)
    m.faceRanges.append([start,len(m.faces)])
    hem=.59 if long else .77
    rings([(hem,-.012,.245,.16),(.86,0,.213,.146),(1.01,0,.15,.11)],cloth,'hips')
    rings([(hem,-.012,.247,.162),(hem+.017,-.012,.244,.161)],gold,'hips')
    rings([(.986,0,.16,.12),(1.041,0,.157,.117)],hide,'spine')
    t([(0,1.05,.116,.035,.012),(0,1.27,.135,.073,.013),(0,1.43,.114,.096,.013)],white,'chest')
    t([(0,1.01,.124,.033,.02),(0,1.034,.124,.038,.021)],gold,'spine')
    m.lens(0,1.312,.153,.031,.043,'75ddd0','chest')
    t([(-.15,.9,.085,.071,.042),(-.15,1.005,.085,.06,.043)],hide,'hips')
    rings([(1.423,-.006,.142,.096),(1.505,-.01,.105,.088)],cloth,'chest')
    t([(-.06,.85,-.158,.16,.032),(-.035,1.17,-.16,.22,.045),(0,1.42,-.11,.198,.036)],'7f3846' if role=='hero' else cloth,['ribbonTip','chest','chest'])
    if name=='Liora':
        # The ponytail sweeps back above a folded bow so both read from behind.
        for i in range(7):
            a=2*pi*i/7;dx=.064*cos(a);dz=.042*sin(a)
            t([(.09+dx,.99+.045*sin(a),-.266+dz,.007,.009),
               (.11+dx,1.22,-.32+dz,.041,.034),
               (.045+dx,1.48,-.30+dz,.058,.044),
               (-.015+dx,1.69,-.242+dz,.054,.048),
               (dx*.72,1.84,-.18+dz,.039,.035)],
              ['e7e3e7','f5ecdf','c4bfcd'][i%3],['ribbonTip','ribbonTip',('ribbonTip','ribbon',.5),'ribbon','ribbon'],9)
        for side in [-1,1]:
            t([(side*.037,1.81,-.208,.025,.023),(side*.127,1.861,-.221,.064,.028),(side*.157,1.884,-.208,.036,.018)],'c42e44','ribbon',9)
            t([(side*.124,1.54,-.218,.023,.008),(side*.095,1.69,-.23,.036,.012),(side*.038,1.826,-.215,.026,.021)],'a92e46',['ribbonTip','ribbon','ribbon'],7)
            t([(side*.112,1.605,.096,.004,.009),(side*.147,1.691,.083,.028,.031),(side*.14,1.79,.058,.041,.045)],'eee7e0','head',9)
            t([(side*.098,1.055,.089,.032,.023),(side*.101,1.28,.102,.051,.031),(side*.102,1.414,.074,.063,.043)],'fff0dc','chest',12)
            # Tapered side panels split on either side of the walking legs.
            t([(side*.218,.49,-.073,.028,.021),(side*.185,.65,-.049,.081,.06),(side*.145,.87,-.046,.096,.073),(side*.119,.985,-.038,.061,.068)],cloth,'hips',12)
            t([(side*.218,.486,-.073,.029,.023),(side*.213,.513,-.073,.039,.03)],gold,'hips',10)
        t([(0,1.286,.174,.006,.009),(0,1.312,.172,.031,.019),(0,1.35,.17,.005,.009)],'76e3d4','chest',5)
    if role=='warden':
        rings([(1.414,-.045,.228,.15),(1.57,-.062,.17,.14)],cloth,'chest')
        # The right arm rotates down from its horizontal VRM bind pose.
        t([(-1.47,1.39,.06,.017,.018),(-.14,1.39,.06,.022,.024)],hide,'rightHand',10,'x')
        t([(-.15,1.39,.06,.006,.006),(-.07,1.39,.06,.065,.046),(.045,1.39,.06,.002,.003)],'73e3e8','rightHand',5,'x')
        for i in range(13):
            a=pi*.30+i*pi*1.40/12
            x,z=.157*sin(a),.133*cos(a)-.016
            t([(x*1.16,1.47,z*1.13,.045,.048),(x*1.12,1.72,z*1.14,.051,.046),(x*.91,1.855,z,.048,.048),(x*.46,1.91,z*.45,.034,.031)],cloth,'head',8)
    if role in ['farmer','merchant']:
        start=len(m.faces)
        rings([(1.80,-.013,.225,.19),(1.823,-.013,.232,.192),(1.838,-.015,.14,.14),(1.933,-.022,.088,.09)],'d5ab72','head')
        m.hatRange=[start,len(m.faces)]
    if role=='smith':t([(0,.68,.14,.143,.025),(0,1.02,.132,.136,.024),(0,1.36,.131,.095,.022)],hide,'spine')
    m.save(name)
cast=[('Liora','ba3746','e8e4de','e6aa4f',True,'hero'),('Rowan','b1353e','523c39','4fb7aa',False,'hero'),('Elowen','377571','274f48','82b89c',True,'warden'),('Marta','c9785d','744e40','b58162',True,'merchant'),('Pip','718ca1','b9794c','6f9e95',False,'child'),('Bran','7b685c','473d43','b08258',False,'smith'),('Aya','9c799c','775653','8f8059',True,'farmer'),('Nell','748d66','695345','97a787',False,'farmer'),('Bandit','6b635d','423a38','a7866b',False,'rogue'),('Guardian','578d90','a3c0bb','7ee7de',True,'sentinel')]
for args in cast:humanoid(*args)
def wolf():
    m=Model();b=m.bone;t=m.tube
    b('body',(0,.62,0));b('neck',(0,.79,.39),'body');b('head',(0,.96,.54),'neck');b('tail',(0,.65,-.53),'body')
    fur='737d78';ruff='a9aea0';dark='4e5861';thorn='57725c'
    t([(0,.65,-.67,.09,.15),(0,.65,-.48,.235,.27),(0,.65,-.14,.18,.20),(0,.72,.19,.25,.33),(0,.82,.4,.21,.24),(0,.91,.53,.13,.13)],fur,['body','body','body','body',('body','neck',.6),'neck'],18,'z')
    t([(0,.90,.29,.17,.18),(0,1.01,.46,.205,.235),(0,1.03,.61,.17,.178),(0,.98,.72,.105,.104),(0,.969,.88,.074,.057)],ruff,['neck','head','head','head','head'],18,'z')
    t([(0,.973,.864,.073,.055),(0,.981,.903,.057,.036)],dark,'head',10,'z')
    for s in [-1,1]:
        t([(s*.13,1.145,.49,.08,.085),(s*.145,1.22,.48,.056,.051),(s*.17,1.345,.45,.009,.008)],dark,'head',8)
        m.lens(s*.114,1.066,.676,.038,.018,'abffad','head')
        for front,z in [('fore',.31),('hind',-.43)]:
            name=front+('L' if s==1 else 'R');x=s*.158;b(name,(x,.74,z),'body')
            t([(x,.02,z+.045,.063,.094),(x,.09,z+.02,.057,.074),(x,.30,z-.065,.046,.054),(x,.49,z+(.06 if front=='hind' else -.025),.083,.084),(x,.72,z,.104,.12)],fur,name)
    t([(0,.38,-1.15,.02,.026),(0,.46,-1.02,.125,.14),(0,.56,-.82,.136,.15),(0,.66,-.55,.087,.087)],fur,'tail',14,'z')
    for i in range(8):
        z=-.53+i*.13;x=.12*sin(i*1.6);t([(x,.91,z,.052,.054),(x+.032,1.07,z-.055,.006,.008)],thorn,'body',6)
    for s in [-1,1]:
        for i in range(10):
            z=-.48+i*.078;y=.76+.10*sin(i*.9)
            t([(s*.181,y,z,.022,.022),(s*.203,y+.016,z+.085,.021,.021)],thorn,'body',8,'z')
    m.save('BriarWolf',False)
wolf()
