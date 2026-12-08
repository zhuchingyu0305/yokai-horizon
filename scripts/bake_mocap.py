"""Bake CMU ASF/AMC into in-place, phase-aligned normalized VRM rotations."""
import json
import re
import sys
import struct
import subprocess
from fit_gait import fit_contacts
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.signal import find_peaks

folder = Path(sys.argv[1])
mapping = {'root':'hips','lowerback':'spine','upperback':'chest','head':'head'}
for side, prefix in [('left','l'),('right','r')]:
    for src,dst in [('humerus','UpperArm'),('radius','LowerArm'),('femur','UpperLeg'),('tibia','LowerLeg'),('foot','Foot')]:
        mapping[prefix+src] = side+dst

def ana_bind_positions():
    # The VRM normalized rig has identity rest rotations and the raw bind joint centres.
    data = Path('character/Ana.vrm').read_bytes()
    length, = struct.unpack_from('<I', data, 12)
    gltf = json.loads(data[20:20+length])
    nodes = gltf['nodes']
    transforms = {}
    def visit(index, parent):
        node = nodes[index]
        local = np.eye(4)
        local[:3,:3] = R.from_quat(node.get('rotation',[0,0,0,1])).as_matrix() @ np.diag(node.get('scale',[1,1,1]))
        local[:3,3] = node.get('translation',[0,0,0])
        transforms[index] = parent @ local
        for child in node.get('children',[]): visit(child,transforms[index])
    for index in gltf['scenes'][gltf.get('scene',0)]['nodes']: visit(index,np.eye(4))
    humanoid = gltf['extensions']['VRMC_vrm']['humanoid']['humanBones']
    return {name:transforms[ref['node']][:3,3] for name,ref in humanoid.items()}

bind = ana_bind_positions()
children = {'spine':'chest','chest':'upperChest'}
for side in ['left','right']:
    for chain in [('UpperArm','LowerArm','Hand'),('UpperLeg','LowerLeg','Foot','Toes')]:
        children.update({side+a:side+b for a,b in zip(chain,chain[1:])})

def bone_frame(direction, reference):
    y = direction / np.linalg.norm(direction)
    x = np.cross(y,reference); x /= np.linalg.norm(x)
    return R.from_matrix(np.column_stack((x,y,np.cross(x,y))))

def bake(code,start,end,loop=False):
    skeleton=(folder/(code.split('_')[0]+'.asf')).read_text()
    bones={}
    for block in re.findall(r'\bbegin\s+(.*?)\s+end',skeleton.split(':bonedata')[1].split(':hierarchy')[0],re.S):
        fields={line.split()[0]:line.split()[1:] for line in block.splitlines() if line.strip()}
        name=fields['name'][0]
        bones[name]=(np.array(fields['direction'],float),float(fields['length'][0]),R.from_euler('xyz',np.array(fields['axis'][:3],float),degrees=True),fields.get('dof',[]))
    parents={}
    for line in skeleton.split(':hierarchy')[1].splitlines():
        words=line.split()
        for child in words[1:]:parents[child]=words[0]
    frames=[]
    for line in (folder/(code+'.amc')).read_text().splitlines():
        words=line.split()
        if not words:continue
        if words[0].isdigit():frames.append({})
        elif frames:frames[-1][words[0]]=list(map(float,words[1:]))
    count=len(frames)
    root=np.array([f['root'] for f in frames])
    world={'root':R.from_euler('xyz',root[:,3:],degrees=True)}
    position={'root':root[:,:3]}
    for name,parent in parents.items():
        direction,length,axis,dof=bones[name]
        angles=np.zeros((count,3))
        for j,key in enumerate(dof):angles[:,'xyz'.index(key[1])]=[f[name][j] for f in frames]
        world[name]=world[parent]*axis*R.from_euler('xyz',angles,degrees=True)*axis.inv()
        position[name]=position[parent]+world[name].apply(direction*length)
    # Strip travel and stage heading, leaving the pelvis' short side-to-side sway.
    front=world['root'].apply([0,0,1]);yaw=np.unwrap(np.arctan2(front[:,0],front[:,2]))
    heading=R.from_euler('y',np.convolve(np.pad(yaw,(18,18),mode='edge'),np.ones(37)/37,'valid')[:,None])
    stride=heading.inv().apply(position['ltibia']-position['rtibia'])[:,2]
    end=min(count-1,end)
    if loop:
        peaks=find_peaks(stride,distance=43,prominence=2)[0]
        peaks=peaks[(peaks>=start)&(peaks<=end)]
        if len(peaks)>=2:start,end=peaks[:2]
        else:
            # Short captures may begin halfway through a stride. Align a full cycle and roll to left contact.
            period=min(end-start-1,max(range(53,min(150,end-start)),key=lambda k:-np.mean((stride[start:end-k]-stride[start+k:end])**2)))
            end=start+period
    frames_n=max(6,round((end-start)/4))
    ix=np.linspace(start,end,frames_n+1).round().astype(int)
    if loop:
        offset=np.argmax(stride[ix[:-1]]);ix=np.roll(ix[:-1],-offset);ix=np.r_[ix,ix[0]]
    joints={};corrected={}
    for name,dest in mapping.items():
        rotation=heading.inv()*world[name]
        if dest in children:
            # Map Ana's anatomical frame to the ASF rest frame, including twist.
            ref=[0,1,0] if dest.endswith('Foot') else [0,0,1]
            src=bone_frame(bones[name][0],ref)
            dst=bone_frame(bind[children[dest]]-bind[dest],ref)
            rotation=rotation*src*dst.inv()
        corrected[name]=rotation
        parent=parents.get(name)
        while parent and parent not in mapping:parent=parents.get(parent)
        local=corrected[parent].inv()*rotation if parent else rotation
        joints[dest]=np.round(local[ix].as_quat(),4).flatten().tolist()
    # Rest pelvis-to-sole scale, measured in world metres on both rigs.
    sourceHipHeight=(-sum(bones[n][0][1]*bones[n][1] for n in ['lhipjoint','lfemur','ltibia','lfoot','ltoes']))*.056444
    vertical=(root[ix,1]-np.median(root[start:end,1]))*.056444
    distance=np.linalg.norm(root[end,[0,2]]-root[start,[0,2]])*.056444
    print(code,start,end,'m/s',round(distance*120/(end-start),2))
    return dict(trial=code,sourceHipHeight=round(sourceHipHeight,5),duration=(end-start)/120,stride=round(distance,4),lift=vertical.round(4).tolist(),joints=joints)

clips={n:bake(*spec) for n,spec in {
    'walkA':('07_01',0,315,True),'walkB':('16_15',0,450,True),'walkF':('113_25',100,455,True),
    'idleA':('82_08',25,345),'idleB':('82_08',425,785),'idleF':('113_21',80,480),
    'jog':('16_35',0,161,True),'run':('09_01',0,147,True),'sprint':('16_55',60,180,True),
    'start':('82_08',1050,1120),'stop':('16_33',174,245),'turn':('91_54',445,560)}.items()}
def upright_idle(clip):
    # Keep the performer's breathing and weight shifts around a neutral standing pose.
    for bone,values in clip['joints'].items():
        samples=R.from_quat(np.reshape(values,(-1,4)))
        sign=1 if bone.startswith('left') else -1
        neutral=[0,0,0]
        if bone.endswith('UpperArm'): neutral=[0,sign*.08,-sign*1.37]
        if bone.endswith('LowerArm'): neutral=[0,-sign*.17,0]
        if bone.endswith('UpperLeg'): neutral=[-.027,0,sign*.015]
        if bone.endswith('LowerLeg'): neutral=[.05,0,0]
        if bone.endswith('Foot'): neutral=[-.023,0,-sign*.015]
        delta=samples.mean().inv()*samples
        gain=.04 if bone.endswith(('Leg','Foot')) else .22
        rotations=R.from_euler('xyz',neutral)*R.from_rotvec(delta.as_rotvec()*gain)
        clip['joints'][bone]=rotations.as_quat().round(5).flatten().tolist()

for name in ['idleA','idleB','idleF']: upright_idle(clips[name])

# The runtime and the bake use the same physical stride and contact timing.
config = json.loads(subprocess.check_output(['node','--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-e',
    "import {animationConfig as c} from './src/data/animationConfig.js';console.log(JSON.stringify(c))"]))
for name,gait in config['gaits'].items():
    fit_contacts(clips['walkA' if name=='walk' else name],bind,gait,config['hipBob'][name])
Path('src/data/motion/locomotion.json').write_text(json.dumps(clips,separators=(',',':'))+'\n')
subprocess.run(['node','scripts/fit_relaxed_walk.mjs'],check=True)
