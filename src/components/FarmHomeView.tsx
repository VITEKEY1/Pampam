import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Flag,
  Heart,
  HeartHandshake,
  Lock,
  Package,
  Play,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  ANIMAL_LIST,
  FARM_ASSETS,
  GAME_BRAND,
  HOUSING_CATALOG,
  PRODUCT_CATALOG,
  STARTER_CONFIG,
} from '../economy/config';
import { formatDuration } from '../economy/engine';
import { isHousingUnlocked } from '../economy/specialMechanics';
import { getStarterTierDurationSeconds } from '../economy/starter';
import { getThemeSceneProfile, resolveFarmEstateThemeId } from '../economy/scenePlacement';
import { AnimalId, HousingType, TabId } from '../types/game';
import { AnimalInfoModal, AnimalInspectionSelection } from './AnimalInfoModal';
import { AnimalVisual } from './AnimalVisual';
import { PondFacilitySvg, SericultureFacilitySvg } from './ExpansionFacilityVisuals';
import {
  AdArtifactThumbnail,
  getEstateHeroImageSrc,
} from './FarmArtifactVisuals';
import { GameImage } from './GameImage';
import { WindmillEstatePanorama } from './WindmillEstatePanorama';
import { CoinMedallion, GameNavEmblem, HOUSING_THEME, WarmWindowLights } from './farmTheme';
import { PondActorDescriptor, useFarmRoaming } from './useFarmRoaming';

const DevArtifactHomeBannerLazy =
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV
    ? React.lazy(() =>
        import('./DevArtifactTester').then((mod) => ({ default: mod.DevArtifactHomeBanner })),
      )
    : null;

export const FarmHomeView: React.FC = () => {
  const {
    state,
    metrics,
    setActiveTab,
    navigateToHousing,
    playAnimalTapSound,
    claimableQuestCount,
    starterSteps,
    showStarterGuide,
    claimStarterReward,
    dismissStarter,
    equippedAdEstate,
    setFeedPreference,
    themeMode,
    farmMilestones,
    showFarmMilestones,
    claimFarmMilestone,
    careForAnimal,
    getAnimalCareStatus,
  } = useGame();

  const [yardPage, setYardPage] = useState(0);
  const [inspectedAnimal, setInspectedAnimal] = useState<AnimalInspectionSelection | null>(null);
  const stageScrollRef = useRef<HTMLDivElement | null>(null);

  const estateThemeId = resolveFarmEstateThemeId(equippedAdEstate?.id);
  const themeProfile = useMemo(() => getThemeSceneProfile(estateThemeId), [estateThemeId]);

  useEffect(() => {
    const el = stageScrollRef.current;
    if (!el) return;
    const focusRatio = themeProfile.mobileScrollFocusRatio;
    const centerStage = () => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 0) {
        el.scrollLeft = Math.round(maxScroll * focusRatio);
      }
    };
    centerStage();
    const rafId = typeof window !== 'undefined' ? window.requestAnimationFrame(centerStage) : 0;
    return () => {
      if (rafId && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [estateThemeId, themeProfile.mobileScrollFocusRatio]);

  const isSvgWindmillEstate = equippedAdEstate?.id === 'artifact_windmill_farmhouse';
  const heroImageSrc = equippedAdEstate
    ? getEstateHeroImageSrc(equippedAdEstate.id) ?? FARM_ASSETS.heroPanorama
    : FARM_ASSETS.heroPanorama;
  const estateSceneConfig = {
    isSvgWindmillEstate,
    heroImageSrc,
    heroImageAlt: equippedAdEstate
      ? `${GAME_BRAND.name} · ${equippedAdEstate.name} görünümü`
      : `${GAME_BRAND.name} genel görünümü`,
    fallbackLabel: equippedAdEstate?.name ?? GAME_BRAND.name,
    hasPrestigeRing: Boolean(equippedAdEstate),
  };

  const activeArtifactsList = equippedAdEstate ? [equippedAdEstate] : [];
  const ownedSpeciesKey = ANIMAL_LIST.filter((a) => (state.animals[a.id] || 0) > 0)
    .map((a) => a.id)
    .join(',');
  const ownedAnimals = useMemo(
    () => ANIMAL_LIST.filter((a) => (state.animals[a.id] || 0) > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ownedSpeciesKey],
  );
  const pondOwnedAnimals = useMemo(
    () => ownedAnimals.filter((a) => a.housingId === HousingType.POND),
    [ownedAnimals],
  );
  const sericultureOwnedAnimals = useMemo(
    () => ownedAnimals.filter((a) => a.housingId === HousingType.SERICULTURE),
    [ownedAnimals],
  );
  const landOwnedAnimals = useMemo(
    () =>
      ownedAnimals.filter(
        (a) => a.housingId !== HousingType.POND && a.housingId !== HousingType.SERICULTURE,
      ),
    [ownedAnimals],
  );
  const pondUnlocked = isHousingUnlocked(state, HousingType.POND).unlocked;
  const sericultureUnlocked = isHousingUnlocked(state, HousingType.SERICULTURE).unlocked;
  const hasBees = metrics.housingUsage[HousingType.APIARY].used > 0;
  const yardPageCount = Math.max(
    1,
    Math.ceil(landOwnedAnimals.length / Math.max(1, themeProfile.animalAnchors.length)),
  );
  const activeYardPage = yardPage % yardPageCount;

  // Position owned land species naturally inside theme-calibrated meadow anchors with page rotation beyond 12 species
  const yardAnimalActors = useMemo(() => {
    const anchors = themeProfile.animalAnchors;
    const pageStart = activeYardPage * anchors.length;
    const visibleSpecies = landOwnedAnimals.slice(pageStart, pageStart + anchors.length);
    const usedAnchors: Array<{ x: number; y: number }> = [];
    const usedIndices = new Set<number>();

    return visibleSpecies.map((animal, idx) => {
      let chosenIdx = -1;
      let bestScore = -Infinity;
      let fallbackIdx = -1;
      let bestFallbackPeerDist = -Infinity;

      for (let i = 0; i < anchors.length; i++) {
        if (usedIndices.has(i)) continue;
        const candidate = anchors[i];
        let minPeerDist = 999;
        for (const used of usedAnchors) {
          const d = Math.hypot(candidate.x - used.x, (candidate.y - used.y) * 1.35);
          if (d < minPeerDist) minPeerDist = d;
        }
        if (minPeerDist > bestFallbackPeerDist) {
          bestFallbackPeerDist = minPeerDist;
          fallbackIdx = i;
        }
        const score = Math.min(minPeerDist, 18) * 1.4;
        if (minPeerDist > 6 && score > bestScore) {
          bestScore = score;
          chosenIdx = i;
        }
      }

      const resolvedIdx = chosenIdx !== -1 ? chosenIdx : fallbackIdx !== -1 ? fallbackIdx : idx % anchors.length;
      const chosen = anchors[resolvedIdx];
      usedIndices.add(resolvedIdx);
      usedAnchors.push({ x: chosen.x, y: chosen.y });

      const sizeMultiplier =
        (animal.housingId === HousingType.BARN
          ? 1.14
          : animal.housingId === HousingType.FOLD
            ? 1.02
            : animal.housingId === HousingType.APIARY
              ? 0.82
              : 0.88) * (animal.sceneScale ?? 1);

      return {
        animal,
        x: chosen.x,
        y: chosen.y,
        scale: chosen.scale * sizeMultiplier,
        facing: chosen.facing,
        zIndex: 20 + Math.round(chosen.y),
      };
    });
  }, [landOwnedAnimals, activeYardPage, themeProfile]);

  const pondActorDescriptors = useMemo<PondActorDescriptor[]>(
    () =>
      pondOwnedAnimals.map((animal, idx) => ({
        animal,
        x: idx === 0 ? 35 : 58,
        y: idx === 0 ? 67 : 76,
        facing: idx === 0 ? 'right' : 'left',
      })),
    [pondOwnedAnimals],
  );

  const boundsContext = useMemo(
    () => ({
      pondUnlocked,
      sericultureUnlocked,
    }),
    [pondUnlocked, sericultureUnlocked],
  );

  const { getYardPose, getPondPose, notifyAnimalTapped, reducedMotion } = useFarmRoaming({
    estateThemeId,
    activeYardPage,
    yardAnchors: yardAnimalActors,
    pondActors: pondActorDescriptors,
    boundsContext,
    isProducing: metrics.isProducing,
  });

  const handlePanoramaAnimalTap = (speciesId: AnimalId, pauseRoaming: boolean) => {
    if (pauseRoaming) {
      notifyAnimalTapped(speciesId);
    }
    playAnimalTapSound();
    const roster = state.animalRoster[speciesId] || [];
    if (roster.length > 0) {
      setInspectedAnimal({ speciesId, instanceId: roster[0].id });
    }
  };

  const feedFillPct =
    metrics.feedCapacity > 0
      ? Math.min(100, Math.round((metrics.usableFeedStock / metrics.feedCapacity) * 100))
      : 0;
  const warehouseFillPct =
    metrics.warehouseCapacity > 0
      ? Math.min(100, Math.round((metrics.warehouseUsed / metrics.warehouseCapacity) * 100))
      : 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      {DevArtifactHomeBannerLazy && (
        <Suspense fallback={null}>
          <DevArtifactHomeBannerLazy />
        </Suspense>
      )}

      {/* Living 2.5D Unified Aspect-Locked Farmyard Panorama in Carved Wooden Showcase Frame */}
      <section
        className={`relative -mx-1 sm:mx-0 rounded-2xl sm:rounded-3xl overflow-hidden game-wood-frame p-1 sm:p-1.5 transition-colors duration-700 ${
          estateSceneConfig.hasPrestigeRing ? 'ring-1 ring-[#FDE68A]/50' : ''
        }`}
      >
        <div className="rounded-[14px] sm:rounded-[20px] overflow-hidden bg-[#1A291C]">
          <div
            ref={stageScrollRef}
            data-scene-scroll-container="mobile"
            className="w-full overflow-x-auto md:overflow-hidden no-scrollbar"
            style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain' }}
          >
            <div
              data-scene-stage="unified"
              data-scene-estate={estateThemeId}
              className="relative w-[585px] md:w-full aspect-video overflow-hidden select-none"
            >
              {estateSceneConfig.isSvgWindmillEstate ? (
                <WindmillEstatePanorama
                  themeMode={themeMode}
                  className="absolute inset-0 w-full h-full"
                />
              ) : (
                <GameImage
                  key={estateSceneConfig.heroImageSrc}
                  src={estateSceneConfig.heroImageSrc}
                  alt={estateSceneConfig.heroImageAlt}
                  eager
                  className="absolute inset-0 w-full h-full"
                  imgClassName="object-cover scale-[1.03]"
                  fallbackLabel={estateSceneConfig.fallbackLabel}
                />
              )}

              {/* Drifting Soft Daytime Clouds */}
              <div
                aria-hidden="true"
                data-night-fx="true"
                className={`pointer-events-none absolute inset-x-0 top-[4%] flex justify-between px-[6%] animate-farm-cloud transition-opacity duration-700 ease-in-out ${
                  themeMode === 'night' ? 'opacity-0' : 'opacity-65'
                }`}
              >
                <svg viewBox="0 0 120 44" className="w-[15%] sm:w-[13%] h-auto">
                  <path
                    d="M20 34 Q10 34 10 25 Q10 17 18 16 Q22 6 35 6 Q48 6 53 15 Q63 14 67 22 Q74 23 74 30 Q74 34 66 34 Z"
                    fill="#FFFFFF"
                    opacity="0.75"
                  />
                </svg>
                <svg viewBox="0 0 120 44" className="w-[13%] sm:w-[11%] h-auto hidden sm:block">
                  <path
                    d="M28 34 Q18 34 18 26 Q18 19 26 18 Q31 9 43 9 Q55 9 60 17 Q70 17 74 24 Q80 25 80 30 Q80 34 72 34 Z"
                    fill="#FFFDF5"
                    opacity="0.65"
                  />
                </svg>
              </div>

              {/* Warm Chimney Smoke calibrated per Farm House Theme */}
              {themeProfile.chimney && (
                <div
                  aria-hidden="true"
                  style={{
                    top: `${themeProfile.chimney.topPct}%`,
                    left: `${themeProfile.chimney.leftPct}%`,
                  }}
                  className="pointer-events-none absolute z-10 flex flex-col items-center gap-1"
                >
                  <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-white/50 blur-[1px] animate-farm-chimney-smoke" />
                  <span
                    className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white/40 blur-[1px] animate-farm-chimney-smoke"
                    style={{ animationDelay: '1.4s' }}
                  />
                </div>
              )}

              {/* Courtyard Honeybee Aerial Flight Swarm when player owns bees */}
              {hasBees && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[22%] left-[32%] z-[35] flex items-center gap-6"
                >
                  {[
                    { cls: 'animate-farm-bee-flight-a', delay: '0s', body: '#F59E0B' },
                    { cls: 'animate-farm-bee-flight-b', delay: '1.2s', body: '#FBBF24' },
                    { cls: 'animate-farm-bee-flight-c', delay: '2.4s', body: '#D97706' },
                  ].map((bee, idx) => (
                    <span
                      key={idx}
                      className={`inline-block ${reducedMotion ? '' : bee.cls}`}
                      style={reducedMotion ? undefined : { animationDelay: bee.delay }}
                    >
                      <svg viewBox="0 0 18 14" className="w-3.5 h-3 overflow-visible drop-shadow-xs">
                        <ellipse
                          cx="8"
                          cy="4"
                          rx="3.4"
                          ry="2.1"
                          transform="rotate(-18 8 4)"
                          fill="#E0F2FE"
                          fillOpacity="0.88"
                          stroke="#3A2514"
                          strokeWidth="0.9"
                          className={reducedMotion ? '' : 'rig-bee-wing'}
                        />
                        <ellipse
                          cx="9"
                          cy="8.5"
                          rx="5"
                          ry="3.2"
                          fill={bee.body}
                          stroke="#3A2514"
                          strokeWidth="1.1"
                        />
                        <line x1="7.5" y1="5.7" x2="7.5" y2="11.3" stroke="#452712" strokeWidth="1.3" />
                        <line x1="10.2" y1="5.7" x2="10.2" y2="11.3" stroke="#452712" strokeWidth="1.3" />
                        <circle cx="13.5" cy="8.2" r="1.7" fill="#3A2514" />
                      </svg>
                    </span>
                  ))}
                </div>
              )}

              <WarmWindowLights
                active={themeMode === 'night'}
                variant="hero"
                lights={themeProfile.windowLights}
              />

              {/* Day / Night Atmospheric Gradient Across Full Stage */}
              <div
                aria-hidden="true"
                data-night-fx="true"
                className={`pointer-events-none absolute inset-0 z-[6] bg-gradient-to-t from-[#132015]/32 via-transparent to-[#132015]/14 transition-opacity duration-700 ease-in-out ${
                  themeMode === 'night' ? 'opacity-0' : 'opacity-100'
                }`}
              />
              <div
                aria-hidden="true"
                data-night-fx="true"
                className={`pointer-events-none absolute inset-0 z-[6] bg-gradient-to-t from-[#0B1124]/58 via-[#121A34]/18 to-[#0B1124]/22 transition-opacity duration-700 ease-in-out ${
                  themeMode === 'night' ? 'opacity-100' : 'opacity-0'
                }`}
              />

            {/* Live Owned Animated Animals Roaming Naturally in Theme-Calibrated Meadow Bounds */}
            {yardAnimalActors.map((actor) => {
              const pose = getYardPose(actor);
              const isBee = actor.animal.housingId === HousingType.APIARY;
              const motionTransition =
                pose.isMoving && pose.moveDurationMs > 0
                  ? `left ${pose.moveDurationMs}ms ${pose.easing}, top ${pose.moveDurationMs}ms ${pose.easing}`
                  : 'none';

              return (
                <div
                  key={`yard-${actor.animal.id}`}
                  data-yard-animal={actor.animal.id}
                  style={{
                    left: `${pose.x}%`,
                    top: `${pose.y}%`,
                    width: `${(5.8 * actor.scale).toFixed(2)}%`,
                    zIndex: pose.zIndex,
                    transform: 'translate(-50%, -86%)',
                    transition: motionTransition,
                    willChange: pose.isMoving ? 'left, top' : undefined,
                  }}
                  className="absolute pointer-events-auto"
                >
                  <AnimalVisual
                    animalId={actor.animal.id}
                    variant="scene"
                    interactive
                    idleAnimate={!reducedMotion}
                    isProducing={metrics.isProducing}
                    isMoving={!reducedMotion && (pose.isMoving || isBee)}
                    motionStyle={pose.motionStyle}
                    facing={pose.facing}
                    isNight={themeMode === 'night'}
                    onReact={() => handlePanoramaAnimalTap(actor.animal.id, true)}
                    className="w-full h-auto aspect-square"
                  />
                </div>
              );
            })}

            {/* Dedicated Gölet (Pond) Zone Integrated on Farmyard Meadow */}
            {pondUnlocked && (
              <div
                data-scene-facility="pond"
                className="group absolute left-[1.5%] bottom-[2%] w-[21.5%] sm:w-[19.5%] aspect-[16/10] z-[34] overflow-visible"
              >
                <button
                  type="button"
                  onClick={() => navigateToHousing(HousingType.POND)}
                  title="Gölet Bölümüne Git"
                  className="absolute inset-0 w-full h-full cursor-pointer transition-transform duration-200 group-hover:scale-[1.03]"
                  aria-label="Gölet bölümünü aç"
                >
                  <PondFacilitySvg
                    variant="stage"
                    isNight={themeMode === 'night'}
                    className="w-full h-full drop-shadow-[0_6px_10px_rgba(14,26,12,0.34)]"
                  />
                </button>
                {pondActorDescriptors.map((actor) => {
                  const pose = getPondPose(actor);
                  const motionTransition =
                    pose.isMoving && pose.moveDurationMs > 0
                      ? `left ${pose.moveDurationMs}ms ${pose.easing}, top ${pose.moveDurationMs}ms ${pose.easing}`
                      : 'none';

                  return (
                    <div
                      key={`pond-actor-${actor.animal.id}`}
                      data-habitat-animal={actor.animal.id}
                      style={{
                        left: `${pose.x}%`,
                        top: `${pose.y}%`,
                        width: `${Math.round(30 * (actor.animal.sceneScale ?? 1))}%`,
                        transform: 'translate(-50%, -50%)',
                        transition: motionTransition,
                        willChange: pose.isMoving ? 'left, top' : undefined,
                      }}
                      className="absolute z-10 pointer-events-auto"
                    >
                      <AnimalVisual
                        animalId={actor.animal.id}
                        variant="scene"
                        interactive
                        idleAnimate={!reducedMotion}
                        isProducing={metrics.isProducing}
                        isMoving={!reducedMotion && pose.isMoving}
                        motionStyle={pose.motionStyle}
                        facing={pose.facing}
                        isNight={themeMode === 'night'}
                        onReact={() => handlePanoramaAnimalTap(actor.animal.id, true)}
                        className="w-full h-auto aspect-square"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* Dedicated İpekhane (Sericulture) Pavilion Integrated on Farmyard Meadow */}
            {sericultureUnlocked && (
              <div
                data-scene-facility="sericulture"
                className="group absolute right-[1.5%] bottom-[2%] w-[21.5%] sm:w-[19.5%] aspect-[16/10] z-[34] overflow-visible"
              >
                <button
                  type="button"
                  onClick={() => navigateToHousing(HousingType.SERICULTURE)}
                  title="İpekhane Bölümüne Git"
                  className="absolute inset-0 w-full h-full cursor-pointer transition-transform duration-200 group-hover:scale-[1.03]"
                  aria-label="İpekhane bölümünü aç"
                >
                  <SericultureFacilitySvg
                    variant="stage"
                    isNight={themeMode === 'night'}
                    className="w-full h-full drop-shadow-[0_6px_10px_rgba(14,26,12,0.34)]"
                  />
                </button>
                {sericultureOwnedAnimals.map((animal) => (
                  <div
                    key={`sericulture-actor-${animal.id}`}
                    data-habitat-animal={animal.id}
                    style={{
                      left: '56%',
                      top: '76%',
                      width: `${Math.round(28 * (animal.sceneScale ?? 1))}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute z-10 pointer-events-auto"
                  >
                    <AnimalVisual
                      animalId={animal.id}
                      variant="scene"
                      interactive
                      idleAnimate={!reducedMotion}
                      isProducing={metrics.isProducing}
                      motionStyle="none"
                      isNight={themeMode === 'night'}
                      onReact={() => handlePanoramaAnimalTap(animal.id, false)}
                      className="w-full h-auto aspect-square"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Rotation Pill when >12 Land Species Are Owned */}
            {yardPageCount > 1 && (
              <button
                type="button"
                onClick={() => setYardPage((p) => (p + 1) % yardPageCount)}
                className="absolute top-2.5 right-2.5 z-[40] px-2.5 py-1 rounded-xl bg-black/55 hover:bg-black/70 text-[#FFFDF7] border border-white/25 text-[11px] font-semibold backdrop-blur-xs shadow-sm tabular-nums"
              >
                Avlu {activeYardPage + 1}/{yardPageCount} · Sonraki
              </button>
            )}
            </div>
          </div>
        </div>
      </section>

      {/* Contextual Urgent / Rewarding Action Alert Strip */}
      {(() => {
        if (metrics.totalAnimals > 0 && metrics.pauseReason === 'no_feed') {
          const hasReservePremium = state.feedPreference === 'standard' && state.premiumFeedStock > 0;
          return (
            <section
              aria-label="Üretim uyarısı"
              className="rounded-2xl border-2 border-[#E8C5BA] bg-[#FFF9F6] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_3px_0_0_#E5D7BF]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#FEECE8] border border-[#F5B8AE] text-[#B42318] flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                </span>
                <p className="text-xs sm:text-sm font-semibold text-[#1B2A1E]">
                  {hasReservePremium
                    ? `Normal Yem bitti (Kaliteli Yem: ${state.premiumFeedStock.toFixed(1)} birim hazır).`
                    : 'Yem Ambarı boşaldığı için hayvan üretimi durdu.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {hasReservePremium && (
                  <button
                    type="button"
                    onClick={() => setFeedPreference('premium')}
                    className="game-btn-green min-h-[38px] px-3.5 py-1.5 rounded-xl text-white text-xs font-bold whitespace-nowrap transition-all"
                  >
                    Kaliteli Yeme Geç
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab(TabId.FEED)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#D7C6A3] bg-white hover:bg-[#EFF5EB] text-xs font-bold text-[#1B2A1E] whitespace-nowrap transition-colors"
                >
                  Yem Ambarına Git
                </button>
              </div>
            </section>
          );
        }

        if (metrics.totalAnimals > 0 && metrics.pauseReason === 'warehouse_full') {
          return (
            <section
              aria-label="Ambar dolu uyarısı"
              className="rounded-2xl border-2 border-[#E8C5BA] bg-[#FFF9F6] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_3px_0_0_#E5D7BF]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#FEECE8] border border-[#F5B8AE] text-[#B42318] flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4" aria-hidden="true" />
                </span>
                <p className="text-xs sm:text-sm font-semibold text-[#1B2A1E]">
                  Üretim Ambarı dolu ({metrics.warehouseUsed}/{metrics.warehouseCapacity}). Yer açmak için ürünleri sat veya Şarküteride işle.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab(TabId.DELI)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#EED083] text-xs font-bold text-[#7A4D00] whitespace-nowrap transition-colors"
                >
                  Şarküteride İşle
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab(TabId.WAREHOUSE)}
                  className="game-btn-green min-h-[38px] px-3.5 py-1.5 rounded-xl text-white text-xs font-bold whitespace-nowrap transition-all"
                >
                  Ambarı Sat
                </button>
              </div>
            </section>
          );
        }

        if (metrics.readyOffspringCount > 0) {
          return (
            <section
              aria-label="Hazır yavru bildirimi"
              className="rounded-2xl border-2 border-[#9FD3B1] bg-[#EEF8F1] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_3px_0_0_#CCE4D4]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#1F7A4C] text-white flex items-center justify-center shrink-0">
                  <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                </span>
                <p className="text-xs sm:text-sm font-semibold text-[#1B2A1E]">
                  {metrics.readyOffspringCount} yavru büyümesini tamamladı ve çiftliğe katılmaya hazır!
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateToHousing('all', 'breeding')}
                className="game-btn-green min-h-[38px] px-4 py-1.5 rounded-xl text-white text-xs font-bold whitespace-nowrap self-start sm:self-auto transition-all"
              >
                Yavruları Çiftliğe Kat
              </button>
            </section>
          );
        }

        if (claimableQuestCount > 0) {
          return (
            <section
              aria-label="Hazır görev ödülü"
              className="rounded-2xl border-2 border-[#DFAF3E] bg-gradient-to-r from-[#FFFDF7] to-[#FEF7DF] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_3px_0_0_#E6D9B8]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] border border-[#EED083] text-[#8A5600] flex items-center justify-center shrink-0">
                  <GameNavEmblem icon="quests" className="w-5 h-5" />
                </span>
                <p className="text-xs sm:text-sm font-semibold text-[#1B2A1E]">
                  {claimableQuestCount} günlük görev ödülü alınmayı bekliyor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab(TabId.QUESTS)}
                className="game-btn-gold min-h-[38px] px-4 py-1.5 rounded-xl text-white text-xs font-bold whitespace-nowrap self-start sm:self-auto transition-all"
              >
                Ödülleri Al
              </button>
            </section>
          );
        }

        return null;
      })()}

      {/* 4 Tactile Game Resource HUD Cards */}
      <section aria-label="Çiftlik özeti" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveTab(TabId.WAREHOUSE)}
          className="text-left game-panel rounded-2xl p-3.5 sm:p-4 hover:-translate-y-0.5 active:translate-y-[1px] transition-all"
        >
          <div className="flex items-center justify-between text-xs font-bold text-[#6F5829]">
            <span>Oyun Altını</span>
            <span className="w-8 h-8 rounded-xl bg-[#FEF3C7] border border-[#DFAF3E] flex items-center justify-center shrink-0 shadow-xs">
              <CoinMedallion className="w-5 h-5" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#1B2A1E] tabular-nums">
            {state.gold.toLocaleString('tr-TR')}
          </p>
          <p className="mt-1 text-xs text-[#6B6352] tabular-nums truncate">
            Toplam: {state.totalGoldEarned.toLocaleString('tr-TR')} Altın
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigateToHousing('all')}
          className="text-left game-panel rounded-2xl p-3.5 sm:p-4 hover:-translate-y-0.5 active:translate-y-[1px] transition-all"
        >
          <div className="flex items-center justify-between text-xs font-bold text-[#3C5C43]">
            <span>Toplam Hayvan</span>
            <span className="w-8 h-8 rounded-xl bg-[#E1F2E7] border border-[#9FD3B1] flex items-center justify-center shrink-0 shadow-xs">
              <GameNavEmblem icon="animals" className="w-5 h-5" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#1B2A1E] tabular-nums">
            {metrics.totalAnimals}
          </p>
          <p className="mt-1 text-xs text-[#4C6651] tabular-nums truncate">
            {metrics.isProducing ? `Net +${metrics.netGoldPerHour} altın/sa` : 'Kümes, ağıl, arılık, ahır'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab(TabId.FEED)}
          className="text-left game-panel rounded-2xl p-3.5 sm:p-4 hover:-translate-y-0.5 active:translate-y-[1px] transition-all"
        >
          <div className="flex items-center justify-between text-xs font-bold text-[#6F532A]">
            <span className="truncate pr-1">
              {state.feedPreference === 'premium' ? 'Yem Ambarı · Kaliteli' : 'Yem Ambarı · Normal'}
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#FDEFD9] border border-[#E6B875] flex items-center justify-center shrink-0 shadow-xs">
              <GameNavEmblem icon="feed" className="w-5 h-5" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#1B2A1E] tabular-nums">
            {metrics.usableFeedStock.toFixed(1)}
            <span className="text-xs font-normal text-[#6B6352]"> / {metrics.feedCapacity}</span>
          </p>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#EFE7D6] overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-200 ${
                metrics.pauseReason === 'no_feed' ? 'bg-[#DC2626]' : 'bg-[#D97706]'
              }`}
              style={{ width: `${feedFillPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#6B5A42] tabular-nums truncate">
            {metrics.totalAnimals > 0
              ? metrics.pauseReason !== 'no_feed'
                ? state.feedPreference === 'premium'
                  ? `${metrics.activeFeedType === 'premium' ? 'Kaliteli · ' : 'Normal (yedek) · '}${formatDuration(metrics.estimatedFeedSecondsLeft)}`
                  : state.premiumFeedStock > 0
                    ? `Normal · ${formatDuration(metrics.estimatedFeedSecondsLeft)} (+${state.premiumFeedStock.toFixed(1)} Kaliteli)`
                    : `Normal · ${formatDuration(metrics.estimatedFeedSecondsLeft)}`
                : state.feedPreference === 'standard' && state.premiumFeedStock > 0
                  ? `Normal tükendi (${state.premiumFeedStock.toFixed(1)} Kaliteli)`
                  : 'Yem tükendi'
              : state.feedPreference === 'standard' && state.premiumFeedStock > 0
                ? `Normal (+${state.premiumFeedStock.toFixed(1)} Kaliteli)`
                : 'Birim hazır yem'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab(TabId.WAREHOUSE)}
          className="text-left game-panel rounded-2xl p-3.5 sm:p-4 hover:-translate-y-0.5 active:translate-y-[1px] transition-all"
        >
          <div className="flex items-center justify-between text-xs font-bold text-[#3C5C43]">
            <span>Üretim Ambarı</span>
            <span className="w-8 h-8 rounded-xl bg-[#E1F2E7] border border-[#9FD3B1] flex items-center justify-center shrink-0 shadow-xs">
              <GameNavEmblem icon="warehouse" className="w-5 h-5" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#1B2A1E] tabular-nums">
            {metrics.warehouseUsed}
            <span className="text-xs font-normal text-[#5A6B5C]"> / {metrics.warehouseCapacity}</span>
          </p>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E3ECE2] overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-200 ${
                warehouseFillPct >= 95 ? 'bg-[#B42318]' : 'bg-[#1F7A4C]'
              }`}
              style={{ width: `${warehouseFillPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-[#4C6651] tabular-nums truncate">
            Değer: {metrics.warehouseTotalValueGold.toLocaleString('tr-TR')} Altın
          </p>
        </button>
      </section>

      {/* First 30 Minutes Guided Starter Milestones */}
      {showStarterGuide && (
        <section
          aria-label="İlk 30 Dakika Başlangıç Rehberi"
          className="game-panel rounded-3xl p-4 sm:p-6 space-y-3.5"
        >
          {(() => {
            const claimedCount = starterSteps.filter((s) => s.claimed).length;
            const allClaimed = claimedCount === starterSteps.length;
            const fastRemaining = state.starter?.fastCyclesRemaining ?? 0;
            const fastActive = state.starter?.fastBoostActivated && fastRemaining > 0;
            const nextOpenStepId = starterSteps.find((s) => !s.claimed)?.definition.id ?? null;
            const starterPct =
              starterSteps.length > 0 ? Math.round((claimedCount / starterSteps.length) * 100) : 0;

            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5D7BF]">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#E1F2E7] border border-[#9FD3B1] text-[#1F7A4C] flex items-center justify-center shrink-0 shadow-xs">
                      <Compass className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#1B2A1E]">
                        İlk 30 Dakika Başlangıç Rehberi
                      </h2>
                      <p className="text-xs text-[#5A6B5C]">
                        {!state.starter?.fastBoostActivated
                          ? 'İlk tavuklarını aldığında toplam 12 kümes hasadı kademeli başlangıç hızıyla (3 dk → 8 dk → 18 dk) çalışır.'
                          : fastActive
                            ? (() => {
                                const tierSec = getStarterTierDurationSeconds(fastRemaining);
                                const tierMins = Math.max(1, Math.round(tierSec / 60));
                                return `Hızlı İlk Hasat Aktif · Kalan ${fastRemaining}/${STARTER_CONFIG.fastCyclesCount} kümes döngüsü (${tierMins} dk/döngü · 3→8→18 dk kademeli), ardından normal süreye geçer.`;
                              })()
                            : 'Adımları tamamlayarak ek altın ve Çiftçi XP kazan.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
                    <span className="font-mono text-xs font-bold text-[#1F7A4C] tabular-nums">
                      {claimedCount}/{starterSteps.length} Tamamlandı
                    </span>
                    {allClaimed && (
                      <button
                        type="button"
                        onClick={dismissStarter}
                        className="min-h-[36px] px-3 py-1 rounded-xl border border-[#D7C6A3] bg-white hover:bg-[#EFF5EB] text-xs font-semibold text-[#4F6151] whitespace-nowrap"
                      >
                        Rehberi Gizle
                      </button>
                    )}
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-[#E5ECD9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1F7A4C] to-[#34D399] transition-[width] duration-300"
                    style={{ width: `${starterPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                  {starterSteps.map((step) => {
                    const { definition } = step;
                    const canClaim = step.completed && !step.claimed;
                    const isCurrent = definition.id === nextOpenStepId && !canClaim;

                    if (step.claimed) {
                      return (
                        <div
                          key={definition.id}
                          className="rounded-2xl border border-[#B8DFC6] bg-[#F8FCF9] px-3.5 py-2.5 flex items-center justify-between gap-2 opacity-80"
                        >
                          <span className="text-xs font-semibold text-[#1B2A1E] truncate">
                            0{definition.order} · {definition.title}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1F7A4C] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Alındı</span>
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={definition.id}
                        className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                          canClaim
                            ? 'bg-[#FEF9E3] border-[#DFAF3E] shadow-[0_2px_0_0_#CE9E30]'
                            : isCurrent
                              ? 'bg-[#FAFDF9] border-[#9FD3B1]'
                              : 'bg-white border-[#DECFA9]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-bold text-[#5A6B5C] tabular-nums">
                              0{definition.order} · {step.progress}/{step.target}{' '}
                              {definition.unitLabel}
                            </span>
                            <span className="font-mono font-semibold text-[#8A5600] tabular-nums">
                              +{definition.rewardGold} Altın · +{definition.rewardXp} XP
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#1B2A1E]">
                            {definition.title}
                          </h3>
                          <p className="text-xs text-[#5A6B5C] leading-snug">
                            {definition.description}
                          </p>
                        </div>

                        <div className="pt-1">
                          {canClaim ? (
                            <button
                              type="button"
                              onClick={() => claimStarterReward(definition.id)}
                              className="game-btn-green min-h-[38px] w-full px-3 py-1.5 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all"
                            >
                              <CoinMedallion className="w-4 h-4" />
                              <span>Ödülü Al (+{definition.rewardGold} Altın)</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveTab(definition.targetTab)}
                              className="min-h-[38px] w-full px-3 py-1.5 rounded-xl border border-[#D7C6A3] bg-white hover:bg-[#EFF5EB] active:scale-[0.98] text-xs font-bold text-[#1B2A1E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all"
                            >
                              <span>{definition.actionLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-[#1F7A4C]" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </section>
      )}

      {/* Permanent Sequential Farm Milestones */}
      {showFarmMilestones && farmMilestones.length > 0 && (
        <section
          aria-label="Çiftlik Hedefleri"
          className="game-panel rounded-3xl p-4 sm:p-5"
        >
          {(() => {
            const claimedCount = farmMilestones.filter((m) => m.claimed).length;
            const totalCount = farmMilestones.length;
            const activeMilestone =
              farmMilestones.find((m) => m.unlocked && !m.claimed) ?? null;

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5D7BF]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] border border-[#DFAF3E] text-[#8A5600] flex items-center justify-center shrink-0">
                      <Flag className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-bold text-[#1B2A1E] truncate">
                        Çiftlik Hedefleri
                      </h2>
                      <p className="text-xs text-[#5A6B5C] tabular-nums">
                        Sıralı gelişim yolu · {claimedCount}/{totalCount} aşama tamamlandı
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab(TabId.QUESTS)}
                    className="min-h-[36px] px-3 py-1 rounded-xl border border-[#D7C6A3] bg-white hover:bg-[#EFF5EB] text-xs font-bold text-[#1F7A4C] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>Tüm Aşamalar</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {activeMilestone ? (
                  <div
                    className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      activeMilestone.completed
                        ? 'bg-[#FEF9E3] border-[#DFAF3E]'
                        : 'bg-[#FAFDF9] border-[#CFE0D1]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#5A6B5C] tabular-nums">
                          Aşama {activeMilestone.definition.order}/{totalCount} ·{' '}
                          {activeMilestone.progress}/{activeMilestone.target}{' '}
                          {activeMilestone.definition.unitLabel}
                        </span>
                        <span className="font-mono font-semibold text-[#8A5600] tabular-nums">
                          +{activeMilestone.definition.rewardGold} Altın · +
                          {activeMilestone.definition.rewardXp} XP
                        </span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#1B2A1E]">
                        {activeMilestone.definition.title}
                      </h3>
                      <p className="text-xs text-[#5A6B5C]">
                        {activeMilestone.definition.description}
                      </p>
                      <div className="h-1.5 w-full rounded-full bg-[#E5ECD9] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            activeMilestone.completed ? 'bg-[#1F7A4C]' : 'bg-[#D97706]'
                          }`}
                          style={{ width: `${activeMilestone.percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="shrink-0">
                      {activeMilestone.completed ? (
                        <button
                          type="button"
                          onClick={() => claimFarmMilestone(activeMilestone.definition.id)}
                          className="game-btn-green min-h-[42px] w-full sm:w-auto px-4 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <CoinMedallion className="w-4 h-4" />
                          <span>Ödülü Al (+{activeMilestone.definition.rewardGold} Altın)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab(activeMilestone.definition.targetTab)}
                          className="min-h-[40px] w-full sm:w-auto px-3.5 py-2 rounded-xl border border-[#D7C6A3] bg-white hover:bg-[#EFF5EB] text-xs font-bold text-[#1B2A1E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <span>{activeMilestone.definition.actionLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#1F7A4C]" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#B8DFC6] bg-[#EEF8F1] px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[#1F7A4C]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Tüm {totalCount} çiftlik hedefi tamamlandı ve ödülleri alındı!
                    </span>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* Farm Courtyard Buildings & Live Animals */}
      <section className="game-panel rounded-3xl p-3.5 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1B2A1E]">
                Çiftlik Yerleşkesi ve Üretim Durumu
              </h2>
              <p className="text-xs text-[#5A6B5C]">
                Binalara dokunarak doğrudan o bölümü aç ve üretimi yönet
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap ${
                metrics.isProducing
                  ? 'bg-[#E1F2E7] text-[#1F7A4C] border border-[#9FD3B1]'
                  : metrics.pauseReason === 'no_feed' || metrics.pauseReason === 'warehouse_full'
                    ? 'bg-[#FEECE8] text-[#B42318] border border-[#E8C5BA]'
                    : 'bg-[#EFF4EA] text-[#5A6B5C] border border-[#D7E0CB]'
              }`}
            >
              {metrics.isProducing ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Aktif Üretim
                </>
              ) : metrics.pauseReason === 'no_feed' ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Yem Bitti
                </>
              ) : metrics.pauseReason === 'warehouse_full' ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Ambar Dolu
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Hayvan Yok
                </>
              )}
            </span>
          </div>

          {/* Interactive Distinct Farm Buildings */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {Object.values(HousingType).map((hType) => {
              const def = HOUSING_CATALOG[hType];
              const theme = HOUSING_THEME[hType];
              const usage = metrics.housingUsage[hType];
              const unlocked = isHousingUnlocked(state, hType).unlocked;
              const pct = usage.capacity > 0 ? Math.round((usage.used / usage.capacity) * 100) : 0;
              const isActiveBuilding = usage.used > 0 && metrics.isProducing;

              return (
                <button
                  key={hType}
                  type="button"
                  onClick={() => navigateToHousing(hType)}
                  className={`group text-left rounded-2xl overflow-hidden border-2 ${theme.borderColor} ${theme.tintBg} shadow-[0_4px_0_0_#CBB58B] hover:-translate-y-0.5 active:translate-y-[1px] transition-all`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    {theme.customVisual === 'pond' ? (
                      <PondFacilitySvg
                        isNight={themeMode === 'night'}
                        className="w-full h-full group-hover:scale-[1.04] transition-transform duration-200"
                      />
                    ) : theme.customVisual === 'sericulture' ? (
                      <SericultureFacilitySvg
                        isNight={themeMode === 'night'}
                        className="w-full h-full group-hover:scale-[1.04] transition-transform duration-200"
                      />
                    ) : (
                      <>
                        <GameImage
                          src={theme.imageUrl}
                          alt={theme.imageAlt}
                          className="w-full h-full"
                          imgClassName="group-hover:scale-[1.04] transition-transform duration-200"
                          fallbackLabel={def.name}
                        />
                        <WarmWindowLights active={themeMode === 'night'} />
                      </>
                    )}
                    {!unlocked && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 bg-black/35 flex items-center justify-center text-white"
                      >
                        <Lock className="w-5 h-5" />
                      </span>
                    )}
                    {isActiveBuilding && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-2 ring-white/85 animate-farm-ready-pulse"
                      />
                    )}
                    {hType === HousingType.APIARY && isActiveBuilding && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2.5 left-3 w-2 h-2 rounded-full bg-[#FBBF24] border border-[#78350F] animate-farm-bee-orbit"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-3 py-2 flex items-end justify-between gap-2">
                      <span className="font-display text-sm sm:text-base font-bold text-white leading-none drop-shadow-xs">
                        {def.name}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#FEF3C7] tabular-nums drop-shadow-xs">
                        {unlocked ? `${usage.used}/${usage.capacity}` : 'Kilitli'}
                      </span>
                    </div>
                  </div>
                  <div className={`px-3 py-2 ${theme.headerBg}`}>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#4F6151] mb-1">
                      <span className="truncate">{theme.label}</span>
                      <span
                        className="font-mono tabular-nums"
                        style={{ color: themeMode === 'night' ? '#FDE68A' : theme.accentColor }}
                      >
                        {unlocked ? `%${pct}` : `Arazi Sv.${def.minFarmExpansionLevel ?? 1}`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: theme.barColor,
                        }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Interactive Animal Courtyard Strip */}
          {ownedAnimals.length > 0 && (
            <div className="pt-3 border-t border-[#E5D7BF]">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-bold text-[#5A6B5C]">
                  Avludaki Hayvanların · Dokun, Sev ve Bakım Yap
                </p>
                <button
                  type="button"
                  onClick={() => navigateToHousing('all')}
                  className="text-xs font-bold text-[#1F7A4C] hover:underline whitespace-nowrap"
                >
                  Tümünü Yönet
                </button>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                {ownedAnimals.map((animal) => {
                  const count = state.animals[animal.id] || 0;
                  const pct = Math.min(
                    100,
                    Math.max(0, Math.round((state.animalProgress[animal.id] || 0) * 100)),
                  );
                  const product = PRODUCT_CATALOG[animal.productId];
                  const careStatus = getAnimalCareStatus(animal.id);
                  const minsLeft = Math.floor(careStatus.cooldownRemainingSeconds / 60);
                  const secsLeft = careStatus.cooldownRemainingSeconds % 60;
                  const cooldownClock = `${minsLeft}:${String(secsLeft).padStart(2, '0')}`;
                  const careButtonLabel = careStatus.canCare
                    ? `Bakım (${careStatus.feedCost.toFixed(1)})`
                    : careStatus.blockReason === 'cooldown'
                      ? cooldownClock
                      : careStatus.blockReason === 'cycle_limit'
                        ? `${careStatus.cycleCareCount}/${careStatus.maxCaresPerCycle} Bakım`
                        : careStatus.blockReason === 'daily_limit'
                          ? 'Günlük Dolu'
                          : careStatus.blockReason === 'cycle_ready'
                            ? 'Hazır'
                            : careStatus.blockReason === 'warehouse_full'
                              ? 'Ambar Dolu'
                              : 'Yem Az';

                  return (
                    <div
                      key={animal.id}
                      className="w-[126px] shrink-0 game-panel-soft rounded-2xl p-2.5 flex flex-col items-center gap-1.5"
                    >
                      <AnimalVisual
                        animalId={animal.id}
                        idleAnimate={metrics.isProducing}
                        isProducing={metrics.isProducing}
                        interactive
                        isNight={themeMode === 'night'}
                        onReact={playAnimalTapSound}
                        className="w-14 h-14 rounded-xl border border-[#C8B58D]"
                      />
                      <div className="w-full text-center min-w-0">
                        <p className="text-[11px] font-bold text-[#1B2A1E] truncate">
                          {animal.name}
                        </p>
                        <p className="text-[10px] text-[#5A6B5C] font-mono tabular-nums">
                          {count} adet · {product.unit}
                        </p>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E3EAD9] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            metrics.isProducing ? 'bg-[#1F7A4C]' : 'bg-[#D97706]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => careForAnimal(animal.id)}
                        disabled={!careStatus.canCare}
                        title={careStatus.blockMessage ?? 'Bakım Yap (+%12 ilerleme, +3 XP)'}
                        className="w-full min-h-[32px] px-1.5 py-1 rounded-lg bg-[#E1F2E7] hover:bg-[#CCEAD7] disabled:bg-[#EAEFE4] disabled:text-[#6B7B6D] border border-[#9FD3B1] disabled:border-[#DCE4D5] text-[#1F7A4C] text-[10px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap tabular-nums transition-colors"
                      >
                        <Heart className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{careButtonLabel}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Exhibited Farm House */}
          {activeArtifactsList.length > 0 && (
            <div className="pt-3 border-t border-[#E5D7BF]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-bold text-[#5A6B5C]">
                  Aktif Çiftlik Evi
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab(TabId.PROFILE)}
                  className="text-xs font-bold text-[#1F7A4C] hover:underline whitespace-nowrap"
                >
                  Koleksiyonda Göster / Gizle
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {activeArtifactsList.map((artifact) => (
                  <div
                    key={artifact.id}
                    className="game-panel-soft rounded-2xl p-2.5 flex items-center gap-2.5 min-w-0"
                  >
                    <AdArtifactThumbnail
                      artifactId={artifact.id}
                      themeMode={themeMode}
                      alt={artifact.name}
                      className="w-16 h-10"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1B2A1E] truncate">
                        {artifact.name}
                      </p>
                      <p className="text-[11px] text-[#5A6B5C] truncate">
                        {artifact.architectureRegion}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
      </section>

      <AnimalInfoModal
        selection={inspectedAnimal}
        onSelectInstance={(speciesId, instanceId) =>
          setInspectedAnimal({ speciesId, instanceId })
        }
        onClose={() => setInspectedAnimal(null)}
      />
    </div>
  );
};
