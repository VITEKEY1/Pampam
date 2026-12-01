import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getAnimalRoamingProfile,
  pickNextPondTarget,
  pickNextYardTarget,
  RoamingMotionStyle,
  YardRoamingBoundsContext,
} from '../economy/sceneRoaming';
import { AnimalCatalogItem, AnimalId, FarmEstateThemeId } from '../types/game';

export interface YardActorDescriptor {
  animal: AnimalCatalogItem;
  x: number;
  y: number;
  scale: number;
  facing: 'left' | 'right';
  zIndex: number;
}

export interface PondActorDescriptor {
  animal: AnimalCatalogItem;
  x: number;
  y: number;
  facing: 'left' | 'right';
}

export interface RoamingRuntimePose {
  x: number;
  y: number;
  facing: 'left' | 'right';
  isMoving: boolean;
  moveDurationMs: number;
  easing: 'linear' | 'cubic-bezier(0.42, 0, 0.58, 1)';
  motionStyle: RoamingMotionStyle;
  zIndex: number;
}

function randomIdleDelayMs(minMs: number, maxMs: number, calmMode: boolean): number {
  const multiplier = calmMode ? 1.55 : 1;
  const span = Math.max(200, maxMs - minMs);
  return Math.round((minMs + Math.random() * span) * multiplier);
}

export function useFarmRoaming(options: {
  estateThemeId: FarmEstateThemeId;
  activeYardPage: number;
  yardAnchors: ReadonlyArray<YardActorDescriptor>;
  pondActors: ReadonlyArray<PondActorDescriptor>;
  boundsContext: YardRoamingBoundsContext;
  isProducing: boolean;
}): {
  getYardPose: (actor: YardActorDescriptor) => RoamingRuntimePose;
  getPondPose: (actor: PondActorDescriptor) => RoamingRuntimePose;
  notifyAnimalTapped: (animalId: AnimalId) => void;
  reducedMotion: boolean;
} {
  const {
    estateThemeId,
    activeYardPage,
    yardAnchors,
    pondActors,
    boundsContext,
    isProducing,
  } = options;

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const [yardPoses, setYardPoses] = useState<Partial<Record<AnimalId, RoamingRuntimePose>>>({});
  const [pondPoses, setPondPoses] = useState<Partial<Record<AnimalId, RoamingRuntimePose>>>({});

  const yardPosesRef = useRef<Partial<Record<AnimalId, RoamingRuntimePose>>>({});
  const pondPosesRef = useRef<Partial<Record<AnimalId, RoamingRuntimePose>>>({});
  const tapHoldUntilRef = useRef<Partial<Record<AnimalId, number>>>({});

  const yardAnchorsRef = useRef(yardAnchors);
  yardAnchorsRef.current = yardAnchors;

  const pondActorsRef = useRef(pondActors);
  pondActorsRef.current = pondActors;

  const boundsRef = useRef<YardRoamingBoundsContext>(boundsContext);
  boundsRef.current = boundsContext;

  const isProducingRef = useRef(isProducing);
  isProducingRef.current = isProducing;

  const estateThemeRef = useRef(estateThemeId);
  estateThemeRef.current = estateThemeId;

  const yardSignature = useMemo(
    () =>
      `${estateThemeId}|${activeYardPage}|${yardAnchors
        .map((a) => `${a.animal.id}:${a.x}:${a.y}`)
        .join(',')}`,
    [estateThemeId, activeYardPage, yardAnchors],
  );

  const pondSignature = useMemo(
    () => pondActors.map((a) => `${a.animal.id}:${a.x}:${a.y}`).join(','),
    [pondActors],
  );

  useEffect(() => {
    const initialMap: Partial<Record<AnimalId, RoamingRuntimePose>> = {};
    for (const actor of yardAnchorsRef.current) {
      const profile = getAnimalRoamingProfile(actor.animal.id);
      initialMap[actor.animal.id] = {
        x: actor.x,
        y: actor.y,
        facing: actor.facing,
        isMoving: false,
        moveDurationMs: 0,
        easing: profile.easing,
        motionStyle: profile.motionStyle,
        zIndex: actor.zIndex,
      };
    }
    yardPosesRef.current = initialMap;
    setYardPoses(initialMap);

    if (
      reducedMotion ||
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      yardAnchorsRef.current.length === 0
    ) {
      return;
    }

    let disposed = false;
    const timers = new Map<string, number>();

    const clearAllTimers = () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };

    const scheduleIdleCycle = (animalId: AnimalId, explicitDelayMs?: number) => {
      if (disposed) return;
      if (document.visibilityState !== 'visible') return;

      const profile = getAnimalRoamingProfile(animalId);
      if (!profile.canRoam) return;

      const existing = timers.get(`yard-${animalId}`);
      if (existing) window.clearTimeout(existing);

      const delay =
        explicitDelayMs ??
        randomIdleDelayMs(profile.minIdleMs, profile.maxIdleMs, !isProducingRef.current);

      const timerId = window.setTimeout(() => {
        if (disposed || document.visibilityState !== 'visible') return;

        const holdUntil = tapHoldUntilRef.current[animalId] ?? 0;
        const now = Date.now();
        if (holdUntil > now) {
          scheduleIdleCycle(animalId, holdUntil - now + 150);
          return;
        }

        const currentPose = yardPosesRef.current[animalId];
        if (!currentPose) return;

        const peerPositions = yardAnchorsRef.current
          .filter((peer) => peer.animal.id !== animalId)
          .map((peer) => {
            const p = yardPosesRef.current[peer.animal.id];
            return p ? { x: p.x, y: p.y } : { x: peer.x, y: peer.y };
          });

        const step = pickNextYardTarget({
          animalId,
          estateArtifactId: estateThemeRef.current,
          currentPos: { x: currentPose.x, y: currentPose.y },
          currentFacing: currentPose.facing,
          peerPositions,
          context: boundsRef.current,
          speedMultiplier: isProducingRef.current ? 1 : 0.78,
        });

        if (!step.ok || step.durationMs <= 0) {
          scheduleIdleCycle(animalId);
          return;
        }

        const activeZIndex =
          20 +
          Math.round(
            step.target.y > currentPose.y ? step.target.y : currentPose.y,
          );

        const movingPose: RoamingRuntimePose = {
          x: step.target.x,
          y: step.target.y,
          facing: step.facing,
          isMoving: true,
          moveDurationMs: step.durationMs,
          easing: profile.easing,
          motionStyle: profile.motionStyle,
          zIndex: activeZIndex,
        };

        yardPosesRef.current = {
          ...yardPosesRef.current,
          [animalId]: movingPose,
        };
        setYardPoses(yardPosesRef.current);

        const arrivalTimer = window.setTimeout(() => {
          if (disposed) return;
          const latest = yardPosesRef.current[animalId];
          if (!latest) return;
          const arrivedPose: RoamingRuntimePose = {
            ...latest,
            isMoving: false,
            moveDurationMs: 0,
            zIndex: 20 + Math.round(latest.y),
          };
          yardPosesRef.current = {
            ...yardPosesRef.current,
            [animalId]: arrivedPose,
          };
          setYardPoses(yardPosesRef.current);
          scheduleIdleCycle(animalId);
        }, step.durationMs + 40);

        timers.set(`yard-${animalId}`, arrivalTimer);
      }, delay);

      timers.set(`yard-${animalId}`, timerId);
    };

    const startAll = () => {
      if (disposed || document.visibilityState !== 'visible') return;
      yardAnchorsRef.current.forEach((actor, idx) => {
        const staggerMs = 600 + idx * 420 + Math.round(Math.random() * 650);
        scheduleIdleCycle(actor.animal.id, staggerMs);
      });
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        clearAllTimers();
        const settled: Partial<Record<AnimalId, RoamingRuntimePose>> = {};
        for (const [id, pose] of Object.entries(yardPosesRef.current)) {
          if (pose) {
            settled[id as AnimalId] = {
              ...pose,
              isMoving: false,
              moveDurationMs: 0,
              zIndex: 20 + Math.round(pose.y),
            };
          }
        }
        yardPosesRef.current = settled;
        setYardPoses(settled);
      } else {
        clearAllTimers();
        startAll();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startAll();

    return () => {
      disposed = true;
      clearAllTimers();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [yardSignature, reducedMotion]);

  useEffect(() => {
    const initialPondMap: Partial<Record<AnimalId, RoamingRuntimePose>> = {};
    for (const actor of pondActorsRef.current) {
      const profile = getAnimalRoamingProfile(actor.animal.id);
      initialPondMap[actor.animal.id] = {
        x: actor.x,
        y: actor.y,
        facing: actor.facing,
        isMoving: false,
        moveDurationMs: 0,
        easing: profile.easing,
        motionStyle: profile.motionStyle,
        zIndex: 10,
      };
    }
    pondPosesRef.current = initialPondMap;
    setPondPoses(initialPondMap);

    if (
      reducedMotion ||
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      pondActorsRef.current.length === 0
    ) {
      return;
    }

    let disposed = false;
    const timers = new Map<string, number>();

    const clearAllTimers = () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };

    const schedulePondCycle = (animalId: AnimalId, explicitDelayMs?: number) => {
      if (disposed || document.visibilityState !== 'visible') return;
      const profile = getAnimalRoamingProfile(animalId);
      if (!profile.canRoam) return;

      const existing = timers.get(`pond-${animalId}`);
      if (existing) window.clearTimeout(existing);

      const delay =
        explicitDelayMs ??
        randomIdleDelayMs(profile.minIdleMs, profile.maxIdleMs, !isProducingRef.current);

      const timerId = window.setTimeout(() => {
        if (disposed || document.visibilityState !== 'visible') return;

        const holdUntil = tapHoldUntilRef.current[animalId] ?? 0;
        const now = Date.now();
        if (holdUntil > now) {
          schedulePondCycle(animalId, holdUntil - now + 150);
          return;
        }

        const currentPose = pondPosesRef.current[animalId];
        if (!currentPose) return;

        const peerPositions = pondActorsRef.current
          .filter((peer) => peer.animal.id !== animalId)
          .map((peer) => {
            const p = pondPosesRef.current[peer.animal.id];
            return p ? { x: p.x, y: p.y } : { x: peer.x, y: peer.y };
          });

        const step = pickNextPondTarget({
          animalId,
          currentPos: { x: currentPose.x, y: currentPose.y },
          currentFacing: currentPose.facing,
          peerPositions,
          speedMultiplier: isProducingRef.current ? 1 : 0.75,
        });

        if (!step.ok || step.durationMs <= 0) {
          schedulePondCycle(animalId);
          return;
        }

        const movingPose: RoamingRuntimePose = {
          x: step.target.x,
          y: step.target.y,
          facing: step.facing,
          isMoving: true,
          moveDurationMs: step.durationMs,
          easing: profile.easing,
          motionStyle: profile.motionStyle,
          zIndex: 10,
        };

        pondPosesRef.current = {
          ...pondPosesRef.current,
          [animalId]: movingPose,
        };
        setPondPoses(pondPosesRef.current);

        const arrivalTimer = window.setTimeout(() => {
          if (disposed) return;
          const latest = pondPosesRef.current[animalId];
          if (!latest) return;
          pondPosesRef.current = {
            ...pondPosesRef.current,
            [animalId]: {
              ...latest,
              isMoving: false,
              moveDurationMs: 0,
            },
          };
          setPondPoses(pondPosesRef.current);
          schedulePondCycle(animalId);
        }, step.durationMs + 40);

        timers.set(`pond-${animalId}`, arrivalTimer);
      }, delay);

      timers.set(`pond-${animalId}`, timerId);
    };

    const startAll = () => {
      if (disposed || document.visibilityState !== 'visible') return;
      pondActorsRef.current.forEach((actor, idx) => {
        schedulePondCycle(actor.animal.id, 800 + idx * 750);
      });
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        clearAllTimers();
        const settled: Partial<Record<AnimalId, RoamingRuntimePose>> = {};
        for (const [id, pose] of Object.entries(pondPosesRef.current)) {
          if (pose) {
            settled[id as AnimalId] = {
              ...pose,
              isMoving: false,
              moveDurationMs: 0,
            };
          }
        }
        pondPosesRef.current = settled;
        setPondPoses(settled);
      } else {
        clearAllTimers();
        startAll();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startAll();

    return () => {
      disposed = true;
      clearAllTimers();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [pondSignature, reducedMotion]);

  const notifyAnimalTapped = useCallback((animalId: AnimalId) => {
    tapHoldUntilRef.current[animalId] = Date.now() + 950;
  }, []);

  const getYardPose = useCallback(
    (actor: YardActorDescriptor): RoamingRuntimePose => {
      const live = yardPoses[actor.animal.id];
      if (live && !reducedMotion) {
        return live;
      }
      const profile = getAnimalRoamingProfile(actor.animal.id);
      return {
        x: actor.x,
        y: actor.y,
        facing: actor.facing,
        isMoving: false,
        moveDurationMs: 0,
        easing: profile.easing,
        motionStyle: profile.motionStyle,
        zIndex: actor.zIndex,
      };
    },
    [yardPoses, reducedMotion],
  );

  const getPondPose = useCallback(
    (actor: PondActorDescriptor): RoamingRuntimePose => {
      const live = pondPoses[actor.animal.id];
      if (live && !reducedMotion) {
        return live;
      }
      const profile = getAnimalRoamingProfile(actor.animal.id);
      return {
        x: actor.x,
        y: actor.y,
        facing: actor.facing,
        isMoving: false,
        moveDurationMs: 0,
        easing: profile.easing,
        motionStyle: profile.motionStyle,
        zIndex: 10,
      };
    },
    [pondPoses, reducedMotion],
  );

  return {
    getYardPose,
    getPondPose,
    notifyAnimalTapped,
    reducedMotion,
  };
}
