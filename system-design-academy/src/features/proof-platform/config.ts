/**
 * Feature flags for the Proof-of-Engineering platform.
 * Flip any flag to `false` to hide the feature without affecting existing pages or chapters.
 */
export const PROOF_PLATFORM_FLAGS = {
  chaosDrills: true,
  designDrills: true,
  adversarialRubric: true,
  gpuInferenceSim: true,
  saGateAndDossier: true,
} as const
