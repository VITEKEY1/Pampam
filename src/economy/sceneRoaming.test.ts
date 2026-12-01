import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AnimalVisual } from '../components/AnimalVisual';
import { FarmHomeView } from '../components/FarmHomeView';
import { GameProvider } from '../context/GameContext';
import { AnimalId, FarmEstateThemeId, HousingType, ScenePosition, UpgradeId } from '../types/game';
import { exportGameStateJson, importGameStateJson, saveGameState } from '../services/storage';
import { AD_ARTIFACT_LIST } from './adCollection';
import { ANIMAL_LIST, STORAGE_KEY } from './config';
import { computeEconomyMetrics, createInitialGameState } from './engine';
import {
  isInsideThemePasture,
  THEME_SCENE_PROFILES,
} from './scenePlacement';
import {
  computeMoveDurationMs,
  computeRoamingDistance,
  getAnimalRoamingProfile,
  isInsidePondWaterZone,
  isInsideSpecialFacilityZone,
  isValidYardRoamingPoint,
  pickNextPondTarget,
  pickNextYardTarget,
  resolveFacingDirection,
  YardRoamingBoundsContext,
} from './sceneRoaming';

const BASE_TIME = new Date(2026, 6, 1, 10, 0, 0).getTime();

const ALL_FARM_THEMES: FarmEstateThemeId[] = [
  'classic',
  ...AD_ARTIFACT_LIST.map((item) => item.id),
];

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('SR1. Tüm 26 hayvan türü kendi doğal hareket profiline sahiptir ve İpekhane sabit kalır', () => {
  assert.equal(ANIMAL_LIST.length, 26);

  for (const animal of ANIMAL_LIST) {
    const profile = getAnimalRoamingProfile(animal.id);

    if (animal.id === AnimalId.SILKWORM || animal.housingId === HousingType.SERICULTURE) {
      assert.equal(profile.canRoam, false);
      assert.equal(profile.motionStyle, 'none');
      assert.equal(profile.speedPctPerSec, 0);
    } else if (animal.id === AnimalId.RAINBOW_TROUT) {
      assert.equal(profile.canRoam, true);
      assert.equal(profile.motionStyle, 'swim');
      assert.equal(profile.category, 'pond_fish');
    } else if (animal.id === AnimalId.FRESHWATER_CRAYFISH) {
      assert.equal(profile.canRoam, true);
      assert.equal(profile.motionStyle, 'crawl');
      assert.equal(profile.category, 'pond_crayfish');
    } else if (animal.housingId === HousingType.APIARY) {
      assert.equal(profile.canRoam, true);
      assert.equal(profile.motionStyle, 'glide');
      assert.equal(profile.category, 'bee');
    } else {
      assert.equal(profile.canRoam, true);
      assert.equal(profile.motionStyle, 'walk');
    }
  }

  const chicken = getAnimalRoamingProfile(AnimalId.MANISA_CHICKEN);
  const sheep = getAnimalRoamingProfile(AnimalId.MERINO_SHEEP);
  const cow = getAnimalRoamingProfile(AnimalId.ANATOLIAN_COW);
  const ostrich = getAnimalRoamingProfile(AnimalId.OSTRICH);

  assert.ok(chicken.speedPctPerSec > sheep.speedPctPerSec);
  assert.ok(sheep.speedPctPerSec > cow.speedPctPerSec);
  assert.ok(ostrich.speedPctPerSec > cow.speedPctPerSec);
  assert.ok(cow.minIdleMs > chicken.minIdleMs);
});

test('SR2. 11 temanın tamamında avlu hedef seçimi mera sınırları içinde kalır ve Gölet/İpekhane alanlarından uzak durur', () => {
  const rng = createSeededRng(20260701);

  for (const themeId of ALL_FARM_THEMES) {
    const context: YardRoamingBoundsContext = {
      pondUnlocked: true,
      sericultureUnlocked: true,
    };

    const profile = THEME_SCENE_PROFILES[themeId];
    const activePositions: ScenePosition[] = profile.animalAnchors.map((a) => ({ x: a.x, y: a.y }));

    for (let stepRound = 0; stepRound < 8; stepRound++) {
      for (let i = 0; i < activePositions.length; i++) {
        const animal = ANIMAL_LIST[i % 10];
        const peers = activePositions.filter((_, idx) => idx !== i);
        const result = pickNextYardTarget({
          animalId: animal.id,
          estateArtifactId: themeId === 'classic' ? null : themeId,
          currentPos: activePositions[i],
          currentFacing: i % 2 === 0 ? 'right' : 'left',
          peerPositions: peers,
          context,
          rng,
        });

        if (result.ok) {
          assert.equal(
            isInsideThemePasture(themeId, result.target),
            true,
            `${themeId} hedefi (${result.target.x}, ${result.target.y}) mera içinde kalmalı`,
          );
          assert.equal(
            isInsideSpecialFacilityZone(result.target, context),
            false,
            `${themeId} hedefi Gölet/İpekhane alanına girmemeli`,
          );
          for (const peer of peers) {
            const peerDist = computeRoamingDistance(result.target, peer);
            assert.ok(
              peerDist >= 6.5,
              `${themeId} diğer hayvanla minimum mesafe korunmalı (${peerDist.toFixed(2)})`,
            );
          }
          assert.ok(result.durationMs >= getAnimalRoamingProfile(animal.id).minMoveMs);
          assert.ok(result.durationMs <= getAnimalRoamingProfile(animal.id).maxMoveMs);
          activePositions[i] = result.target;
        } else {
          assert.deepEqual(result.target, activePositions[i]);
          assert.equal(result.durationMs, 0);
        }
      }
    }
  }
});

test('SR3. Sınır/özel yapı kenarındaki başlangıç noktasından kurtarma ve sıkışmada güvenli geri çekilme çalışır', () => {
  const rng = createSeededRng(998877);
  const context: YardRoamingBoundsContext = {
    pondUnlocked: true,
    sericultureUnlocked: true,
  };

  // Standard courtyard'daki (25, 76) noktası Gölet açıldığında sınırda kalır -> merkezi meraya adım seçebilmeli
  const fromPondEdge = pickNextYardTarget({
    animalId: AnimalId.MANISA_CHICKEN,
    estateArtifactId: 'artifact_wooden_village_house',
    currentPos: { x: 25, y: 76 },
    currentFacing: 'right',
    peerPositions: [],
    context,
    rng,
  });
  assert.equal(fromPondEdge.ok, true);
  assert.equal(isValidYardRoamingPoint('artifact_wooden_village_house', fromPondEdge.target, context), true);
  assert.equal(isInsideSpecialFacilityZone(fromPondEdge.target, context), false);

  // Bereket Konağı'ndaki (84, 83) noktası İpekhane sınırındadır -> geçerli meraya adım seçebilmeli
  const fromSericultureEdge = pickNextYardTarget({
    animalId: AnimalId.HOLSTEIN_COW,
    estateArtifactId: 'artifact_bereket_manor',
    currentPos: { x: 84, y: 83 },
    currentFacing: 'left',
    peerPositions: [],
    context,
    rng,
  });
  assert.equal(fromSericultureEdge.ok, true);
  assert.equal(isValidYardRoamingPoint('artifact_bereket_manor', fromSericultureEdge.target, context), true);

  // Tüm mera yoğun şekilde diğer hayvanlarla doluysa geçersiz koordinat yerine mevcut konumda kalır
  const densePeers: ScenePosition[] = [];
  for (let x = 26; x <= 84; x += 6) {
    for (let y = 66; y <= 92; y += 5) {
      densePeers.push({ x, y });
    }
  }
  const trappedStart = { x: 50, y: 78 };
  const blocked = pickNextYardTarget({
    animalId: AnimalId.MANISA_CHICKEN,
    estateArtifactId: null,
    currentPos: trappedStart,
    currentFacing: 'left',
    peerPositions: densePeers,
    context,
    rng,
  });
  assert.equal(blocked.ok, false);
  assert.deepEqual(blocked.target, trappedStart);
  assert.equal(blocked.durationMs, 0);
  assert.equal(blocked.facing, 'left');

  // İpekhane ipek böceği avlu hedefi üretmez
  const silkwormAttempt = pickNextYardTarget({
    animalId: AnimalId.SILKWORM,
    estateArtifactId: null,
    currentPos: { x: 56, y: 76 },
    currentFacing: 'right',
    peerPositions: [],
    context,
    rng,
  });
  assert.equal(silkwormAttempt.ok, false);
  assert.equal(silkwormAttempt.durationMs, 0);
});

test('SR4. Gölet içi alabalık ve kerevit hareketi su elipsi içinde kalır, iskeleden kaçar ve yönü doğru çevirir', () => {
  const rng = createSeededRng(445566);

  // İskele ve su oluğu dışı kontrolleri
  assert.equal(isInsidePondWaterZone({ x: 60, y: 65 }, AnimalId.RAINBOW_TROUT), false);
  assert.equal(isInsidePondWaterZone({ x: 28, y: 62 }, AnimalId.RAINBOW_TROUT), false);
  assert.equal(isInsidePondWaterZone({ x: 46, y: 72 }, AnimalId.RAINBOW_TROUT), true);
  assert.equal(isInsidePondWaterZone({ x: 46, y: 63 }, AnimalId.FRESHWATER_CRAYFISH), false);
  assert.equal(isInsidePondWaterZone({ x: 46, y: 74 }, AnimalId.FRESHWATER_CRAYFISH), true);

  let troutPos: ScenePosition = { x: 35, y: 67 };
  let troutFacing: 'left' | 'right' = 'right';
  let crayfishPos: ScenePosition = { x: 58, y: 76 };
  let crayfishFacing: 'left' | 'right' = 'left';

  for (let i = 0; i < 16; i++) {
    const troutStep = pickNextPondTarget({
      animalId: AnimalId.RAINBOW_TROUT,
      currentPos: troutPos,
      currentFacing: troutFacing,
      peerPositions: [crayfishPos],
      rng,
    });
    if (troutStep.ok) {
      assert.equal(isInsidePondWaterZone(troutStep.target, AnimalId.RAINBOW_TROUT), true);
      assert.ok(computeRoamingDistance(troutStep.target, crayfishPos) >= 11);
      assert.equal(
        troutStep.facing,
        resolveFacingDirection(troutStep.target.x - troutPos.x, troutFacing),
      );
      troutPos = troutStep.target;
      troutFacing = troutStep.facing;
    }

    const crayfishStep = pickNextPondTarget({
      animalId: AnimalId.FRESHWATER_CRAYFISH,
      currentPos: crayfishPos,
      currentFacing: crayfishFacing,
      peerPositions: [troutPos],
      rng,
    });
    if (crayfishStep.ok) {
      assert.equal(isInsidePondWaterZone(crayfishStep.target, AnimalId.FRESHWATER_CRAYFISH), true);
      assert.ok(crayfishStep.target.y >= 66.5);
      assert.ok(computeRoamingDistance(crayfishStep.target, troutPos) >= 11);
      crayfishPos = crayfishStep.target;
      crayfishFacing = crayfishStep.facing;
    }
  }

  // Hız & yön yardımcı kontrolleri
  assert.equal(resolveFacingDirection(4.2, 'left'), 'right');
  assert.equal(resolveFacingDirection(-3.1, 'right'), 'left');
  assert.equal(resolveFacingDirection(0.1, 'left'), 'left');
  const troutProfile = getAnimalRoamingProfile(AnimalId.RAINBOW_TROUT);
  assert.ok(
    computeMoveDurationMs({ x: 35, y: 67 }, { x: 52, y: 74 }, troutProfile, 1) >= troutProfile.minMoveMs,
  );
});

test('SR5. SSR ve kayıt bütünlüğü: animasyon sınıfları, avlu arıları, gölet/ipekhane katmanları ve kayıt uyumu korunur', () => {
  // AnimalVisual sahne sınıfları: animate-farm-float ve çakışmasız yürüyüş/yön sarmalayıcıları
  const producingWalkerHtml = renderToString(
    React.createElement(AnimalVisual, {
      animalId: AnimalId.MANISA_CHICKEN,
      variant: 'scene',
      interactive: true,
      isProducing: true,
      isMoving: true,
      motionStyle: 'walk',
      facing: 'left',
    }),
  );
  assert.ok(producingWalkerHtml.includes('animate-farm-float'));
  assert.equal(producingWalkerHtml.includes('animate-farm-gentle-float'), false);
  assert.ok(producingWalkerHtml.includes('rig-walk-gait'));
  assert.ok(producingWalkerHtml.includes('scaleX(-1)'));

  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    let state = createInitialGameState(BASE_TIME);
    state = {
      ...state,
      farmExpansionLevel: 12,
      animals: {
        ...state.animals,
        [AnimalId.MANISA_CHICKEN]: 1,
        [AnimalId.ITALIAN_BEE]: 1,
        [AnimalId.RAINBOW_TROUT]: 1,
        [AnimalId.FRESHWATER_CRAYFISH]: 1,
        [AnimalId.SILKWORM]: 1,
      },
      upgrades: {
        ...state.upgrades,
        [UpgradeId.POND_CAPACITY]: 1,
        [UpgradeId.SERICULTURE_CAPACITY]: 1,
      },
    };
    const metricsBefore = computeEconomyMetrics(state);
    saveGameState(state);

    const html = renderToString(
      React.createElement(GameProvider, null, React.createElement(FarmHomeView)),
    );

    // Avlu içi uçan arı SVGlari (statik nokta yerine) ve Gölet / İpekhane aktörleri
    assert.ok(html.includes('animate-farm-bee-flight-a'));
    assert.ok(html.includes('animate-farm-bee-flight-b'));
    assert.ok(html.includes('animate-farm-bee-flight-c'));
    assert.ok(html.includes(`data-yard-animal="${AnimalId.MANISA_CHICKEN}"`));
    assert.ok(html.includes(`data-yard-animal="${AnimalId.ITALIAN_BEE}"`));
    assert.ok(html.includes(`data-habitat-animal="${AnimalId.RAINBOW_TROUT}"`));
    assert.ok(html.includes(`data-habitat-animal="${AnimalId.FRESHWATER_CRAYFISH}"`));
    assert.ok(html.includes(`data-habitat-animal="${AnimalId.SILKWORM}"`));
    assert.ok(html.includes('rig-bee-glide'));

    // İlk SSR render konumları kalibre edilen başlangıç mera/gölet noktalarını korur
    assert.ok(isInsideThemePasture('classic', THEME_SCENE_PROFILES.classic.animalAnchors[0]));

    // Kayıt export/import ve ekonomi metrikleri hiçbir roaming state'i barındırmadan birebir korunur
    const exported = exportGameStateJson(state);
    const imported = importGameStateJson(exported, BASE_TIME + 5000);
    assert.equal(imported.ok, true);
    assert.ok(imported.state);
    assert.equal(imported.state!.gold, state.gold);
    assert.deepEqual(imported.state!.animals, state.animals);
    assert.deepEqual(computeEconomyMetrics(imported.state!), metricsBefore);
    assert.ok(localStorage.getItem(STORAGE_KEY));
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
