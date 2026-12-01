import { ANIMAL_CATALOG } from './config';
import {
  isInsideThemePasture,
  resolveFarmEstateThemeId,
} from './scenePlacement';
import { AnimalId, HousingType, ScenePosition } from '../types/game';

export type RoamingCategory =
  | 'poultry'
  | 'small_livestock'
  | 'large_livestock'
  | 'bee'
  | 'pond_fish'
  | 'pond_crayfish'
  | 'sericulture';

export type RoamingMotionStyle = 'walk' | 'glide' | 'swim' | 'crawl' | 'none';

export interface RoamingBehaviorProfile {
  category: RoamingCategory;
  motionStyle: RoamingMotionStyle;
  canRoam: boolean;
  speedPctPerSec: number;
  minStepPct: number;
  maxStepPct: number;
  minIdleMs: number;
  maxIdleMs: number;
  minMoveMs: number;
  maxMoveMs: number;
  easing: 'linear' | 'cubic-bezier(0.42, 0, 0.58, 1)';
}

export interface YardRoamingBoundsContext {
  pondUnlocked: boolean;
  sericultureUnlocked: boolean;
}

export interface RoamingStepResult {
  ok: boolean;
  target: ScenePosition;
  durationMs: number;
  facing: 'left' | 'right';
}

const POND_EXCLUSION_RECT = {
  minX: 0,
  maxX: 25.5,
  minY: 73.5,
  maxY: 100,
} as const;

const SERICULTURE_EXCLUSION_RECT = {
  minX: 74.5,
  maxX: 100,
  minY: 73.5,
  maxY: 100,
} as const;

const POND_WATER_ELLIPSE = {
  cx: 46,
  cy: 71,
  rx: 21,
  ry: 10.5,
  minX: 26,
  maxX: 66,
  minY: 61,
  maxY: 81,
} as const;

const YARD_PEER_MIN_DIST = 6.5;
const POND_PEER_MIN_DIST = 11;

export function getAnimalRoamingProfile(animalId: AnimalId): RoamingBehaviorProfile {
  const def = ANIMAL_CATALOG[animalId];

  if (animalId === AnimalId.SILKWORM || def.housingId === HousingType.SERICULTURE) {
    return {
      category: 'sericulture',
      motionStyle: 'none',
      canRoam: false,
      speedPctPerSec: 0,
      minStepPct: 0,
      maxStepPct: 0,
      minIdleMs: 4000,
      maxIdleMs: 7000,
      minMoveMs: 0,
      maxMoveMs: 0,
      easing: 'linear',
    };
  }

  if (animalId === AnimalId.RAINBOW_TROUT) {
    return {
      category: 'pond_fish',
      motionStyle: 'swim',
      canRoam: true,
      speedPctPerSec: 7.2,
      minStepPct: 12,
      maxStepPct: 26,
      minIdleMs: 1200,
      maxIdleMs: 2800,
      minMoveMs: 2000,
      maxMoveMs: 4200,
      easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
    };
  }

  if (animalId === AnimalId.FRESHWATER_CRAYFISH) {
    return {
      category: 'pond_crayfish',
      motionStyle: 'crawl',
      canRoam: true,
      speedPctPerSec: 4.0,
      minStepPct: 8,
      maxStepPct: 16,
      minIdleMs: 2600,
      maxIdleMs: 5200,
      minMoveMs: 2200,
      maxMoveMs: 4200,
      easing: 'linear',
    };
  }

  if (def.housingId === HousingType.APIARY) {
    return {
      category: 'bee',
      motionStyle: 'glide',
      canRoam: true,
      speedPctPerSec: 5.2,
      minStepPct: 10,
      maxStepPct: 22,
      minIdleMs: 900,
      maxIdleMs: 2100,
      minMoveMs: 2200,
      maxMoveMs: 4400,
      easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
    };
  }

  if (def.housingId === HousingType.COOP) {
    const isDuck = animalId === AnimalId.PEKIN_DUCK;
    return {
      category: 'poultry',
      motionStyle: 'walk',
      canRoam: true,
      speedPctPerSec: isDuck ? 3.1 : 3.7,
      minStepPct: 7,
      maxStepPct: 15,
      minIdleMs: 2200,
      maxIdleMs: 4800,
      minMoveMs: 2000,
      maxMoveMs: 4200,
      easing: 'linear',
    };
  }

  if (def.housingId === HousingType.FOLD) {
    return {
      category: 'small_livestock',
      motionStyle: 'walk',
      canRoam: true,
      speedPctPerSec: 2.7,
      minStepPct: 7,
      maxStepPct: 16,
      minIdleMs: 2800,
      maxIdleMs: 5800,
      minMoveMs: 2400,
      maxMoveMs: 4800,
      easing: 'linear',
    };
  }

  const isOstrich = animalId === AnimalId.OSTRICH;
  return {
    category: 'large_livestock',
    motionStyle: 'walk',
    canRoam: true,
    speedPctPerSec: isOstrich ? 3.4 : 2.1,
    minStepPct: isOstrich ? 9 : 7,
    maxStepPct: isOstrich ? 19 : 15,
    minIdleMs: isOstrich ? 2600 : 3600,
    maxIdleMs: isOstrich ? 5400 : 7200,
    minMoveMs: 2600,
    maxMoveMs: 5400,
    easing: 'linear',
  };
}

export function computeRoamingDistance(a: ScenePosition, b: ScenePosition): number {
  return Math.hypot(a.x - b.x, (a.y - b.y) * 1.35);
}

export function resolveFacingDirection(
  dx: number,
  fallback: 'left' | 'right',
): 'left' | 'right' {
  if (Math.abs(dx) < 0.35) {
    return fallback;
  }
  return dx > 0 ? 'right' : 'left';
}

export function computeMoveDurationMs(
  from: ScenePosition,
  to: ScenePosition,
  profile: RoamingBehaviorProfile,
  speedMultiplier: number = 1,
): number {
  if (!profile.canRoam || profile.speedPctPerSec <= 0) {
    return 0;
  }
  const dist = computeRoamingDistance(from, to);
  const effectiveSpeed = Math.max(0.5, profile.speedPctPerSec * speedMultiplier);
  const rawMs = (dist / effectiveSpeed) * 1000;
  return Math.round(Math.min(profile.maxMoveMs, Math.max(profile.minMoveMs, rawMs)));
}

export function isInsideSpecialFacilityZone(
  pos: ScenePosition,
  context: Pick<YardRoamingBoundsContext, 'pondUnlocked' | 'sericultureUnlocked'>,
): boolean {
  if (
    context.pondUnlocked &&
    pos.x >= POND_EXCLUSION_RECT.minX &&
    pos.x <= POND_EXCLUSION_RECT.maxX &&
    pos.y >= POND_EXCLUSION_RECT.minY &&
    pos.y <= POND_EXCLUSION_RECT.maxY
  ) {
    return true;
  }

  if (
    context.sericultureUnlocked &&
    pos.x >= SERICULTURE_EXCLUSION_RECT.minX &&
    pos.x <= SERICULTURE_EXCLUSION_RECT.maxX &&
    pos.y >= SERICULTURE_EXCLUSION_RECT.minY &&
    pos.y <= SERICULTURE_EXCLUSION_RECT.maxY
  ) {
    return true;
  }

  return false;
}

export function isValidYardRoamingPoint(
  estateArtifactId: string | null | undefined,
  pos: ScenePosition,
  context: YardRoamingBoundsContext,
): boolean {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return false;
  }
  const themeId = resolveFarmEstateThemeId(estateArtifactId);
  if (!isInsideThemePasture(themeId, pos)) {
    return false;
  }
  if (isInsideSpecialFacilityZone(pos, context)) {
    return false;
  }
  return true;
}

export function isInsidePondWaterZone(
  pos: ScenePosition,
  speciesId?: AnimalId,
): boolean {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return false;
  }
  if (
    pos.x < POND_WATER_ELLIPSE.minX ||
    pos.x > POND_WATER_ELLIPSE.maxX ||
    pos.y < POND_WATER_ELLIPSE.minY ||
    pos.y > POND_WATER_ELLIPSE.maxY
  ) {
    return false;
  }
  // Keep clear of the wooden pier & bait shelter in the upper-right of the pond
  if (pos.x > 55 && pos.y < 70.5) {
    return false;
  }
  // Keep clear of the spring spout rocks in the upper-left corner
  if (pos.x < 32 && pos.y < 64.5) {
    return false;
  }
  if (speciesId === AnimalId.FRESHWATER_CRAYFISH && pos.y < 66.5) {
    return false;
  }

  const nx = (pos.x - POND_WATER_ELLIPSE.cx) / POND_WATER_ELLIPSE.rx;
  const ny = (pos.y - POND_WATER_ELLIPSE.cy) / POND_WATER_ELLIPSE.ry;
  return nx * nx + ny * ny <= 1;
}

function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

export function pickNextYardTarget(options: {
  animalId: AnimalId;
  estateArtifactId: string | null | undefined;
  currentPos: ScenePosition;
  currentFacing: 'left' | 'right';
  peerPositions: ReadonlyArray<ScenePosition>;
  context: YardRoamingBoundsContext;
  speedMultiplier?: number;
  rng?: () => number;
}): RoamingStepResult {
  const {
    animalId,
    estateArtifactId,
    currentPos,
    currentFacing,
    peerPositions,
    context,
    speedMultiplier = 1,
    rng = Math.random,
  } = options;

  const profile = getAnimalRoamingProfile(animalId);
  if (!profile.canRoam) {
    return { ok: false, target: currentPos, durationMs: 0, facing: currentFacing };
  }

  const candidates: Array<{ pos: ScenePosition; score: number }> = [];
  const totalAttempts = 28;

  for (let i = 0; i < totalAttempts; i++) {
    let candidate: ScenePosition;
    if (i < 22) {
      const angle = rng() * Math.PI * 2;
      const dist =
        profile.minStepPct + rng() * Math.max(1, profile.maxStepPct - profile.minStepPct);
      candidate = {
        x: roundCoord(currentPos.x + Math.cos(angle) * dist),
        y: roundCoord(currentPos.y + (Math.sin(angle) * dist) / 1.35),
      };
    } else {
      // Recovery sampling inside central meadow in case the actor started on an edge
      candidate = {
        x: roundCoord(24 + rng() * 54),
        y: roundCoord(68 + rng() * 23),
      };
    }

    if (!isValidYardRoamingPoint(estateArtifactId, candidate, context)) {
      continue;
    }

    const moveDist = computeRoamingDistance(currentPos, candidate);
    if (moveDist < 4.5) {
      continue;
    }

    let minPeerDist = 999;
    for (const peer of peerPositions) {
      const d = computeRoamingDistance(candidate, peer);
      if (d < minPeerDist) {
        minPeerDist = d;
      }
    }

    if (minPeerDist < YARD_PEER_MIN_DIST) {
      continue;
    }

    const peerBonus = Math.min(minPeerDist, 18);
    const stepSweetSpot = 12 - Math.abs(moveDist - 12) * 0.35;
    candidates.push({
      pos: candidate,
      score: peerBonus + stepSweetSpot + rng() * 4,
    });
  }

  if (candidates.length === 0) {
    return { ok: false, target: currentPos, durationMs: 0, facing: currentFacing };
  }

  candidates.sort((a, b) => b.score - a.score);
  const topSlice = candidates.slice(0, Math.min(4, candidates.length));
  const picked = topSlice[Math.floor(rng() * topSlice.length)] ?? candidates[0];
  const target = picked.pos;

  return {
    ok: true,
    target,
    durationMs: computeMoveDurationMs(currentPos, target, profile, speedMultiplier),
    facing: resolveFacingDirection(target.x - currentPos.x, currentFacing),
  };
}

export function pickNextPondTarget(options: {
  animalId: AnimalId;
  currentPos: ScenePosition;
  currentFacing: 'left' | 'right';
  peerPositions: ReadonlyArray<ScenePosition>;
  speedMultiplier?: number;
  rng?: () => number;
}): RoamingStepResult {
  const {
    animalId,
    currentPos,
    currentFacing,
    peerPositions,
    speedMultiplier = 1,
    rng = Math.random,
  } = options;

  const profile = getAnimalRoamingProfile(animalId);
  if (!profile.canRoam) {
    return { ok: false, target: currentPos, durationMs: 0, facing: currentFacing };
  }

  const candidates: Array<{ pos: ScenePosition; score: number }> = [];
  for (let i = 0; i < 24; i++) {
    const candidate: ScenePosition = {
      x: roundCoord(POND_WATER_ELLIPSE.minX + rng() * (POND_WATER_ELLIPSE.maxX - POND_WATER_ELLIPSE.minX)),
      y: roundCoord(POND_WATER_ELLIPSE.minY + rng() * (POND_WATER_ELLIPSE.maxY - POND_WATER_ELLIPSE.minY)),
    };

    if (!isInsidePondWaterZone(candidate, animalId)) {
      continue;
    }

    const moveDist = computeRoamingDistance(currentPos, candidate);
    if (moveDist < profile.minStepPct || moveDist > profile.maxStepPct + 8) {
      continue;
    }

    let minPeerDist = 999;
    for (const peer of peerPositions) {
      const d = computeRoamingDistance(candidate, peer);
      if (d < minPeerDist) {
        minPeerDist = d;
      }
    }

    if (minPeerDist < POND_PEER_MIN_DIST) {
      continue;
    }

    candidates.push({
      pos: candidate,
      score: Math.min(minPeerDist, 24) + rng() * 5,
    });
  }

  if (candidates.length === 0) {
    return { ok: false, target: currentPos, durationMs: 0, facing: currentFacing };
  }

  candidates.sort((a, b) => b.score - a.score);
  const topSlice = candidates.slice(0, Math.min(3, candidates.length));
  const picked = topSlice[Math.floor(rng() * topSlice.length)] ?? candidates[0];
  const target = picked.pos;

  return {
    ok: true,
    target,
    durationMs: computeMoveDurationMs(currentPos, target, profile, speedMultiplier),
    facing: resolveFacingDirection(target.x - currentPos.x, currentFacing),
  };
}
