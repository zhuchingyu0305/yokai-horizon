"""Orthographic, supersampled toon renders of original lathed and sculpted item models."""
import json, math, re
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from PIL import Image, ImageDraw, ImageFilter, ImageColor

out=Path('public/assets/icons')
catalog=json.loads(Path('src/data/items.json').read_text())
faces=[]
def mesh(rows,color,origin=(0,0,0),rot=(0,0,0),scale=(1,1,1)):
    points=Rotation.from_euler('xyz',rot,degrees=True).apply((np.array(rows)*scale).reshape(-1,3)).reshape(np.shape(rows))+origin
    for lo,hi in zip(points,points[1:]):
        for j in range(len(lo)):
            k=(j+1)%len(lo);faces.append((np.array([lo[j],hi[j],hi[k],lo[k]]),color))
def lathe(profile,color,origin=(0,0,0),rot=(0,0,0),scale=(1,1,1),n=24):
    rows=[[(radius*math.cos(a),y,radius*math.sin(a)) for a in np.arange(n)*math.tau/n] for y,radius in profile]
    mesh(rows,color,origin,rot,scale)
def orb(p,scale,c,rot=(0,0,0),n=20):
    lathe([(math.sin(t),max(.001,math.cos(t))) for t in np.linspace(-math.pi/2,math.pi/2,13)],c,p,rot,scale,n)
def rod(p,r,h,c,rot=(0,0,0),n=16):
    lathe([(-h/2,0),(-h/2,r*.90),(-h*.44,r),(h*.44,r),(h/2,r*.90),(h/2,0)],c,p,rot,n=n)
def torus(p,r,w,c,rot=(0,0,0)):
    lathe([(w*math.sin(a),r+w*math.cos(a)) for a in np.linspace(0,math.tau,13)],c,p,rot)
def leaf(p,angle,color,size=1):
    lathe([(-.5,.01),(-.27,.16),(0,.22),(.25,.15),(.56,0)],color,p,(8,0,angle),(size,size,size*.28),8)
def model(name):
    green='#67ab68';cream='#ffe5ab';gold='#ecb956';brown='#92623f';steel='#b9d8df'
    if name in ('Herbs','Silverleaf'):
        rod((0,0,0),.038,1.32,brown,(0,0,-18))
        for i in range(5):leaf((-.28+.14*i,-.25+.14*i,.06),(-48 if i%2 else 50)-12,'#a5d8c5' if name=='Silverleaf' else ['#65a85f','#98b966'][i%2],.85)
    elif name=='Apple':
        lathe([(-.55,.12),(-.49,.36),(-.2,.51),(.17,.55),(.37,.45),(.44,.23),(.36,.04)],'#e9685d')
        rod((.02,.54,0),.043,.38,brown,(0,0,-12));leaf((.21,.56,0),-59,green,.59)
    elif name=='Sweet Berry':
        for x,y,z in [(-.3,-.12,0),(.05,-.29,.2),(.3,.03,0),(-.05,.18,-.12)]:orb((x,y,z),(.24,.27,.23),'#bd4e70')
        leaf((.02,.39,0),-68,green,.76);leaf((-.2,.38,0),56,'#86b76a',.66)
    elif name=='Mushroom':
        for x,z,s in [(.18,0,1),(-.38,.16,.64)]:
            lathe([(-.55,.19),(-.48,.23),(.08,.13),(.17,.17)],cream,(x,0,z),scale=(s,s,s))
            lathe([(.08,.05),(.10,.47),(.18,.49),(.39,.35),(.48,.17),(.5,0)],'#d68a52',(x,0,z),scale=(s,s,s))
    elif name in ('Wolf Meat','Boar Meat','Grilled Meat'):
        cooked=name=='Grilled Meat';meat='#a36235' if cooked else '#c75559'
        orb((0,0,0),(.68,.29,.46),cream,(0,0,15));orb((0,.085,.015),(.65,.25,.44),meat,(0,0,15))
        for i in [-1,0,1]:orb((i*.22,.28+i*.055,.08),(.026,.028,.22),'#653e29' if cooked else '#f2b6a2',(0,25,15))
        if name=='Boar Meat':rod((-.62,-.18,0),.11,.56,'#fff0cd',(0,0,73));orb((-.85,-.23,0),(.16,.15,.15),cream)
    elif name=='Fish':
        orb((0,0,0),(.64,.29,.20),'#79b8bf');lathe([(-.32,.3),(.21,.02)],'#64a1ab',(-.6,0,0),(0,0,-90),(1,1,.33),3)
        leaf((-.06,.24,0),35,'#66a0aa',.5);orb((.4,.09,.15),(.07,.075,.055),'#283d51')
    elif name=='Wolf Fang':lathe([(-.74,.008),(-.44,.12),(-.10,.22),(.28,.25),(.47,.17),(.48,0)],'#f4dfb0',rot=(0,0,-28));torus((-.14,.30,0),.23,.046,brown,(0,0,-28))
    elif name in ('Torch','Herb Skewer'):
        rod((0,0,0),.055 if name=='Herb Skewer' else .105,1.75,brown,(0,0,-24))
        if name=='Torch':
            lathe([(0,.12),(.17,.26),(.45,.21),(.68,.12),(.94,.01)],'#ec8542',(.22,.35,0),rot=(0,0,-18));leaf((.3,.82,.17),-22,'#ffdb76',.72)
        else:
            for i in range(5):orb((-.22+i*.11,-.41+i*.23,0),(.23,.17,.22),['#a85c32',green,'#d18748'][i%3],n=7)
    elif name in ('Berry Pie','Mushroom Soup',"Warden's Stew"):
        pie=name=='Berry Pie';lathe([(-.42,.23),(-.38,.32),(-.08,.61),(.04,.65),(.08,.64),(.08,0)],'#d79853' if pie else '#598e9a' if name=='Mushroom Soup' else '#874f39')
        orb((0,.09,0),(.61,.095,.61),'#95405b' if pie else '#e0b173' if name=='Mushroom Soup' else '#ae653d');torus((0,.08,0),.60,.057,cream)
        if pie:
            for i in [-1,0,1]:
                for ang in [-48,48]:orb((i*.19,.18,0),(.035,.023,.46),cream,(0,ang,0))
        else:
            for x,z in [(-.22,.11),(.2,-.12),(.04,.33)]:orb((x,.20,z),(.13,.06,.095),cream if name=='Mushroom Soup' else '#e79451');leaf((-.02,.21,-.17),65,green,.35)
    elif name in ('Rope','Thorny Vine'):
        for i in range(4):torus((0,i*.08,0),.43,.069,brown if name=='Rope' else '#6c8e53',(12,0,5))
        if name=='Thorny Vine':
            for i in range(7):lathe([(0,.1),(.26,0)],'#a4b766',(.4*math.cos(i),.26,.4*math.sin(i)),rot=(18,0,25),n=4)
        else:rod((.47,-.05,.28),.058,.54,'#bc8a52',(24,0,-40))
    elif name=='Tough Hide':
        rows=[]
        for z,w in [(-.65,.55),(-.42,.64),(-.25,.39),(.12,.43),(.38,.65),(.53,.47)]:
            rows.append([(x,.12*math.cos(x*3+z*4),z) for x in np.linspace(-w,w,7)])
        for lo,hi in zip(rows,rows[1:]):
            for i in range(6):faces.append((np.array([lo[i],hi[i],hi[i+1],lo[i+1]]),'#bb8351'))
    elif name in ('Healing Potion','Stamina Potion','Slime Gel'):
        color={'Healing Potion':'#ed6578','Stamina Potion':'#59c89e','Slime Gel':'#82d6ba'}[name]
        if name=='Slime Gel':
            lathe([(-.36,.10),(-.33,.44),(-.22,.56),(.02,.49),(.25,.33),(.56,.04),(.64,0)],color);orb((-.19,.1,.31),(.075,.065,.045),'#d6fff1')
        else:
            lathe([(-.53,.2),(-.45,.34),(-.23,.42),(.06,.39),(.25,.18),(.45,.14)],color)
            torus((0,.45,0),.145,.035,'#d5e7db');rod((0,.53,0),.13,.19,brown);torus((0,.25,0),.17,.045,gold)
    elif name in ('Iron','Hone Blade'):
        for x,y,z in [(-.24,0,0),(.18,.18,-.06)] if name=='Iron' else [(0,0,0)]:
            lathe([(-.2,0),(-.2,.66),(.16,.49),(.2,0)],steel if name=='Iron' else '#688699',(x,y,z),(0,35,0),(1,1,.55),4)
    elif name=='Spirit Moss':
        orb((0,-.1,0),(.62,.26,.5),'#6f9a63');orb((-.25,.05,.1),(.3,.2,.28),'#8bb87a');orb((.24,.02,-.05),(.28,.18,.26),'#7aa96b')
        for x,z in [(-.3,.2),(.05,.3),(.3,.18)]:rod((x,.18,z),.02,.22,'#d9e8c4');orb((x,.3,z),(.05,.05,.05),'#f1f6e3')
    elif name=='Lantern Paper':
        lathe([(-.6,.001),(-.6,.55),(.6,.55),(.6,.001)],'#f2dcab',rot=(8,0,-18),scale=(1,1,.04),n=4)
        for y in (-.3,0,.3):rod((0,y,.03),.02,1.4,'#8a5a3c',(0,0,72))
    elif name=='Ghost Flame':
        lathe([(-.55,.001),(-.45,.3),(-.1,.36),(.25,.22),(.7,.001)],'#8fd3f0',rot=(0,0,-8))
        lathe([(-.4,.001),(-.3,.17),(0,.2),(.4,.001)],'#e6f8ff',(.02,-.08,.05),rot=(0,0,-8))
    elif name=='Kappa Scale':
        lathe([(-.5,.001),(-.25,.4),(.15,.48),(.5,.001)],'#5f9c6c',rot=(80,0,-20),scale=(1,1,.35),n=6)
        lathe([(-.3,.001),(0,.22),(.3,.001)],'#a8d39a',(0,.08,.12),rot=(80,0,-20),scale=(1,1,.3),n=6)
    elif name=='Trickster Leaf':
        leaf((0,0,0),35,'#7fae5c',1.6);leaf((.05,.05,.05),35,'#a3c873',1.1);rod((-.5,-.42,0),.025,.45,brown,(0,0,40))
    elif name=='Spirit Tea':
        lathe([(-.45,.2),(-.4,.32),(.15,.42),(.2,.42),(.2,0)],'#c9b69a');orb((0,.17,0),(.4,.03,.4),'#8fbf7a')
        orb((.12,.2,.05),(.08,.02,.06),'#5f8f55');torus((0,.18,0),.41,.04,cream)
    elif name=='Ancient Gear':
        torus((0,0,0),.45,.14,'#b58a50',(70,0,0))
        for i in range(10):
            a=i*math.tau/10;rod((.57*math.cos(a),.54*math.sin(a),-.18*math.sin(a)),.115,.23,gold,(70,0,0),4)
    elif name in ('Waylight','Glowing Core','Veil Rune'):
        color={'Waylight':'#80e8e3','Glowing Core':'#bb88ef','Veil Rune':'#81a7dc'}[name]
        lathe([(-.65,0),(-.13,.38),(.2,.44),(.67,0)],color,rot=(10,14,-12),n=5)
        torus((0,.02,0),.44,.041,gold,(22,0,-20))
    elif name=='Crowns':
        for i in range(3):rod((.06*i,.09*i,0),.48,.14,gold,n=24)
        torus((.12,.26,0),.36,.025,'#ffe9a1');lathe([(0,.18),(.05,.16),(.05,0)],'#fff2bb',(.12,.26,0),n=4)
    else:
        steel={'Roadside Sword':'#9daeb9','Westmere Ironblade':'#bcd8cb','Iron Longsword':'#9bbdc9','Silver Longsword':'#e0e4ff'}[name]
        lathe([(-.32,.10),(.61,.09),(.97,0)],steel,scale=(1,1,.46),n=4);rod((0,-.51,0),.065,.42,brown)
        orb((0,-.31,0),(.25,.052,.085),gold);orb((0,-.76,0),(.09,.09,.08),gold)
        if name!='Roadside Sword':orb((0,-.3,.058),(.065,.06,.048),{'Westmere Ironblade':'#68b7a2','Iron Longsword':'#cc996d','Silver Longsword':'#817bc8'}[name])
def render(name,path):
    faces.clear();model(name);view=Rotation.from_euler('yxz',[-21,22,-12],degrees=True)
    tris=[];light=np.array([-.45,.72,.52])
    for vs,c in faces:
        vs=view.apply(vs);normal=np.cross(vs[1]-vs[0],vs[2]-vs[0]);normal/=max(1e-9,np.linalg.norm(normal));normal*=1 if normal[2]>0 else -1
        lam=max(0,np.dot(normal,light));value=.64+.24*lam+.17*(lam>.45)+.09*(lam>.89)
        rgb=np.array(ImageColor.getrgb(c))*value+np.array([4,2,9])*(1-lam)
        tris.append((vs.mean(axis=0)[2],vs[:,:2],tuple(np.clip(rgb,0,255).astype(int))))
    coords=np.concatenate([tri[1] for tri in tris]);mid=(coords.max(0)+coords.min(0))/2;k=429/max(np.ptp(coords,axis=0))
    im=Image.new('RGBA',(512,512));draw=ImageDraw.Draw(im)
    for _,vs,col in sorted(tris,key=lambda tri:tri[0]):draw.polygon([tuple(p) for p in (vs-mid)*[k,-k]+256],fill=col+(255,))
    edge=Image.new('RGBA',im.size,'#493b42');edge.putalpha(im.getchannel('A').filter(ImageFilter.MaxFilter(11)));edge.alpha_composite(im)
    edge.resize((128,128),Image.Resampling.LANCZOS).save(path)
import sys
only=set(sys.argv[1:])  # item names to render; none = all
for name,item in catalog.items():
    if not only or name in only:render(name,out/Path(item['icon']).name)
