"""Fit heel strikes and toe-offs to Ana's bind skeleton while baking the in-place tracks."""
import numpy as np
from scipy.spatial.transform import Rotation as R


def swing_between(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    return R.from_quat(np.r_[np.cross(a, b), 1 + np.clip(a @ b, -1, 1)])


def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def fit_contacts(clip, bind, gait, bob_limit):
    stride, stance = clip['stride']*gait['strideScale'], gait['stance']
    joints = {key: R.from_quat(np.reshape(track, (-1,4))) for key,track in clip['joints'].items()}
    heights = np.clip(np.array(clip['lift'])*bind['hips'][1]/clip['sourceHipHeight'], -bob_limit/2, bob_limit/2)
    # Allow the measured heel strike to reach forward without locking the knee.
    # Estimate the required mid-gait height from this rig, never from the source's absolute root.
    leg = np.linalg.norm(bind['leftLowerLeg']-bind['leftUpperLeg']) + np.linalg.norm(bind['leftFoot']-bind['leftLowerLeg'])
    reach = .5*stride*stance
    clip['stanceDrop'] = round(min(.055,max(0,leg-np.sqrt(max(0,leg**2-reach**2))-bob_limit/2)),5)
    heights -= clip['stanceDrop']
    for side,shift in [('left',0),('right',.5)]:
        upper,lower,foot,toes = [side+k for k in ('UpperLeg','LowerLeg','Foot','Toes')]
        thigh,shin = bind[lower]-bind[upper], bind[foot]-bind[lower]
        a,b = np.linalg.norm(thigh),np.linalg.norm(shin)
        output = {key:[] for key in (upper,lower,foot)}
        for i,height in enumerate(heights):
            phase = (i/(len(heights)-1)+shift)%1
            pelvis = joints['hips'][i]
            hip = bind['hips'] + [0,height,0] + pelvis.apply(bind[upper]-bind['hips'])
            upper_world = pelvis*joints[upper][i]
            lower_world = upper_world*joints[lower][i]
            ankle = hip+upper_world.apply(thigh)+lower_world.apply(shin)
            swing = np.clip((phase-stance)/(1-stance),0,1)
            ankle[2] = bind[foot][2]+stride*stance*(.5-phase/stance if phase<stance else smooth(swing)-.5)
            # Roll through the shoe at toe-off; preserve the capture's clearance in swing.
            roll = .65*smooth((phase/stance-.55)/.45) if phase<stance else .65*(1-smooth(swing/.32))
            lift = np.sin(roll)*(bind[toes][2]-bind[foot][2])
            animated_y=ankle[1]
            swing_weight=np.sin(np.pi*swing)**2
            ankle[1]=bind[foot][1]+lift+max(0,animated_y-bind[foot][1])*swing_weight
            axis=ankle-hip
            dist=np.clip(np.linalg.norm(axis),abs(a-b)+1e-5,a+b-1e-5)
            axis/=np.linalg.norm(axis)
            ankle=hip+axis*dist
            bend=np.array([0.,0.,1.]);bend-=axis*(axis@bend);bend/=np.linalg.norm(bend)
            along=(a*a-b*b+dist*dist)/(2*dist)
            knee=hip+axis*along+bend*np.sqrt(max(0,a*a-along*along))
            fitted_upper=swing_between(upper_world.apply(thigh),knee-hip)*upper_world
            fitted_lower=swing_between(lower_world.apply(shin),ankle-knee)*lower_world
            flat=R.from_euler('x',roll)
            foot_world=flat*R.from_rotvec((flat.inv()*lower_world*joints[foot][i]).as_rotvec()*swing_weight)
            for key,rotation in [(upper,pelvis.inv()*fitted_upper),(lower,fitted_upper.inv()*fitted_lower),(foot,fitted_lower.inv()*foot_world)]:
                output[key].extend(rotation.as_quat().round(5))
        clip['joints'].update(output)
