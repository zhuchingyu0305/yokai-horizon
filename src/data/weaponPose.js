// Local metres and XYZ Euler angles (radians) in the normalized VRM bone frames.
export const weaponPose={
  // Right hand: the handle crosses the closed palm diagonally (index knuckle to heel), through
  // the curl of the fingers; the guard rests just past the index finger, blade out on the thumb side.
  grip:{position:[-.036,-.028,-.067],rotation:[1.571,0,.20]},
  // Finger bend (radians) around the handle when the sword is held; sized to the handle's width.
  fingerCurl:{Proximal:1.0,Intermediate:.80,Distal:.50},
  // Per thumb joint (XYZ): wraps the thumb under the handle, opposite the fingers and below the guard.
  thumbCurl:[1.25,.30,-.20],
  // Sheathed on the spine bone: horizontal across the lower back, handle out past the right hip.
  back:{position:[-.28,.03,-.15],rotation:[0,3.1416,1.50]},
  secondHand:[0,-.092,0],
  drawContact:.115,drawDuration:.39,sheatheContact:.58,sheatheDuration:.76,
  sheatheDelay:5,enemyRange:8
};
