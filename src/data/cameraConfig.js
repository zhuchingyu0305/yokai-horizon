export const cameraConfig = {
  followHeight: 1.4,
  horizontalSharpness: 10,
  verticalSharpness: 4,
  groundHeightTolerance: 0.045,
  orbitSharpness: 14,
  orbit: {
    minPitch: -Math.PI/6, maxPitch: 70*Math.PI/180, defaultPitch: 22*Math.PI/180,
    minDistance: 1.5, maxDistance: 10, defaultDistance: 7,
    radiansPerPixel: .004, wheelScale: .008, dragThreshold: 5, zoomSharpness: 10,
  },
  collision: {
    approachSharpness: 17,
    releaseSharpness: 4,
    releaseDelay: 0.12,
    clearance: 0.4,
    nearClearance: 0.15,
    probeWidth: 0.24,
  },
  shake: {
    defaultLevel: 'Low',
    levels: {Off: 0, Low: 0.4, Normal: 1},
    heavyHit: 0.008, // peak camera pitch in radians
    highLanding: 0.006,
    minLandingSpeed: 10, // downward metres/second at impact
    duration: 0.18,
  },
};
