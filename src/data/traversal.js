export const GLIDER_MIN_HEIGHT = 6;
export const GLIDER_CLOSE_HEIGHT = 1.5;

export const groundMotion = {
  stepTime: 1/60,
  snapDistance: 0.20,
  coyoteTime: 0.10,
  visualSharpness: 16,
  maxVisualLag: 0.065,
  // World metres above the measured, scaled sole plane at the capsule base.
  modelFootOffset: 0,
};

export const ledgeConfig = {
  LEDGE_MIN_HEIGHT: .5, VAULT_MAX_HEIGHT: 1, MANTLE_MAX_HEIGHT: 1.6, LEDGE_MAX_HEIGHT: 2.2,
  REACH_DISTANCE: .6, chestHeight: 1.2, lowProbeHeight: .43, headAllowance: .7,
  maxSlopeDegrees: 40, wallMaxNormalY: .65, minApproachDot: .2,
  lipInsets: [.035, .18, .32], standMargin: .08, handSpacing: .34, handTolerance: .16,
  hangDepth: 1.48, wallGap: .005, peakSpeed: 2, shimmySpeed: 1.05, shimmyHeightTolerance: .10,
  vaultDuration: .4, mantleDuration: .68, catchDuration: .16, autoPullDelay: .65, hangDelay: .18, pullDuration: .72,
  releaseCooldown: .3, vaultCost: .02, mantleCost: .055, pullCost: .08,
  vaultSurfaceTolerance: .08, toeClearance: .07,
};
