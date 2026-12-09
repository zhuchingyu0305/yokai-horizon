// Speeds are world metres/second. A cycle includes both footfalls.
// strideScale edits the captured travel and the corresponding ankle placement together.
export const animationConfig = {
  // Main hero: feet to top of the head, hair excluded.
  heroHeight: 1.6,
  // Total peak-to-peak vertical travel in world metres.
  hipBob: {idle: 0, walk: .025, jog: .035, run: .045, sprint: .045},
  terrainIK: {fullSpeed: 1.4, fadeSpeed: 3, maxLower: .25, sharpness: 9},
  playback: { min: 0.8, max: 1.1 },
  speedSlider: { min: 0.5, max: 1.25 },
  gaits: {
    walk:   { clip: 'walkRelaxed',  speed: 1.4, cycle: 1.14, strideScale: 1,    stance: 0.48 },
    jog:    { clip: 'jog',    speed: 3.0, cycle: 0.80, strideScale: 1.07, stance: 0.39 },
    run:    { clip: 'runLow',    speed: 4.5, cycle: 0.70, strideScale: 1.17, stance: 0.27 },
    sprint: { clip: 'sprintLow', speed: 6.0, cycle: 0.60, strideScale: 1.49, stance: 0.23 },
  },
  npc: { minSpeed: 1.12, maxSpeed: 1.25, minRate: 0.9, maxRate: 1, strideScale: 0.91 },
};

export const liveGait = { playback: 1, movement: 1 };

export function villagerSpeed(index) {
  const {minSpeed, maxSpeed} = animationConfig.npc;
  return minSpeed + (maxSpeed - minSpeed) * ((index * 3) % 8) / 7;
}
