import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { FarmHomeView } from '../components/FarmHomeView';
import { GameProvider } from '../context/GameContext';
import { ANIMAL_LIST, GAME_STATE_VERSION, STORAGE_KEY } from './config';
import { AD_ARTIFACT_LIST, equipAdArtifact } from './adCollection';
import { computeEconomyMetrics, createInitialGameState } from './engine';
import { grantFarmerXp } from './farmerProfile';
import { AD_REWARD_CONFIG, claimRewardedAdReward } from './rewardedAds';
import {
  getThemeSceneProfile,
  isInsideThemePasture,
  resolveFarmEstateThemeId,
  THEME_SCENE_PROFILES,
  UNIFIED_STAGE_VIEWBOX,
} from './scenePlacement';
import {
  exportGameStateJson,
  importGameStateJson,
  loadGameState,
  saveGameState,
} from '../services/storage';
import { AnimalId, FarmEstateThemeId, FarmGameState } from '../types/game';

const BASE_TIME = new Date(2026, 6, 1, 10, 0, 0).getTime();

const ALL_FARM_THEMES: FarmEstateThemeId[] = [
  'classic',
  ...AD_ARTIFACT_LIST.map((item) => item.id),
];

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

function createProgressedEstateState(adCount = 300): FarmGameState {
  let state = createInitialGameState(BASE_TIME);
  let dayOffset = 0;
  let inDayIndex = 0;

  for (let i = 1; i <= adCount; i++) {
    const ts =
      BASE_TIME +
      dayOffset * 86_400_000 +
      inDayIndex * (AD_REWARD_CONFIG.cooldownSeconds + 60) * 1000;
    const res = claimRewardedAdReward(state, { callbackId: `sp-ad-${i}`, timestamp: ts });
    assert.equal(res.ok, true);
    state = res.state;
    inDayIndex += 1;
    if (inDayIndex >= AD_REWARD_CONFIG.maxDailyAds) {
      dayOffset += 1;
      inDayIndex = 0;
    }
  }

  state = grantFarmerXp(state, {
    txId: 'sp-xp-unlock',
    actionType: 'expand_farm',
    count: 90,
    timestamp: BASE_TIME,
  }).state;

  return state;
}

test('SP1. Her 11 çiftlik temasının profili baca, gece pencere ışıkları, hayvan çapa noktaları ve odak kalibrasyonuna sahiptir', () => {
  assert.equal(ALL_FARM_THEMES.length, 11);
  assert.equal(UNIFIED_STAGE_VIEWBOX.width, 1600);
  assert.equal(UNIFIED_STAGE_VIEWBOX.height, 900);
  assert.equal(UNIFIED_STAGE_VIEWBOX.panoramaHeightPct, 100);

  for (const themeId of ALL_FARM_THEMES) {
    const profile = THEME_SCENE_PROFILES[themeId];
    assert.ok(profile, `${themeId} profili tanımlı olmalı`);
    assert.ok(profile.animalAnchors.length >= 12, `${themeId} en az 12 hayvan noktasına sahip olmalı`);
    assert.ok(
      profile.mobileScrollFocusRatio >= 0 && profile.mobileScrollFocusRatio <= 1,
      `${themeId} mobileScrollFocusRatio [0..1] aralığında olmalı`,
    );
    assert.ok(
      profile.windowLights.length >= 2,
      `${themeId} gece pencere ışıkları tanımlı olmalı`,
    );
    if (profile.chimney !== null) {
      assert.ok(
        profile.chimney.topPct >= 5 && profile.chimney.topPct <= 45,
        `${themeId} baca topPct geçerli olmalı`,
      );
      assert.ok(
        profile.chimney.leftPct >= 10 && profile.chimney.leftPct <= 90,
        `${themeId} baca leftPct geçerli olmalı`,
      );
    }
  }

  assert.ok(getThemeSceneProfile('classic').mobileScrollFocusRatio < 0.25);
  assert.equal(getThemeSceneProfile('artifact_bereket_manor').mobileScrollFocusRatio, 0.5);
  assert.equal(getThemeSceneProfile('artifact_vineyard_manor').mobileScrollFocusRatio, 0.5);
  assert.equal(getThemeSceneProfile('artifact_golden_wheat_palace').mobileScrollFocusRatio, 0.5);
  assert.equal(resolveFarmEstateThemeId(null), 'classic');
  assert.equal(
    getThemeSceneProfile('artifact_grand_farm_manor').estateId,
    'artifact_grand_farm_manor',
  );
});

test('SP2. Eski v4/v5 kayıtlarındaki kozmetik ve sceneLayout alanları veri kaybı olmadan temizlenir', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const base = createProgressedEstateState(150);
    const legacyV4: Record<string, unknown> = {
      ...base,
      version: 4,
      gold: 9876,
      farmer: {
        ...base.farmer!,
        unlockedCosmeticIds: ['title_new_farmer', 'decor_flowers', 'sign_classic'],
        equippedTitleId: 'title_new_farmer',
        equippedBadgeId: null,
        equippedSignId: 'sign_classic',
        equippedDecorationId: 'decor_flowers',
        equippedDecorationIds: ['decor_flowers'],
        hiddenDecorationIds: [],
      },
      adRewards: {
        ...base.adRewards!,
        collection: {
          unlockedIds: base.adRewards!.collection!.unlockedIds,
          equippedSignId: 'artifact_nostalgic_sign',
          equippedLandmarkId: 'artifact_stone_fountain',
          equippedLandmarkIds: ['artifact_stone_fountain'],
          equippedEstateId: 'artifact_vineyard_manor',
          equippedPathId: 'artifact_cobble_path',
        },
      },
      sceneLayout: {
        positions: {
          artifact_stone_fountain: { x: 12, y: 15 },
          decor_flowers: { x: 44, y: 73 },
        },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyV4));

    const migrated = loadGameState();
    assert.equal(migrated.version, GAME_STATE_VERSION);
    assert.equal(migrated.gold, 9876);
    assert.equal(migrated.farmer?.totalXp, base.farmer?.totalXp);
    assert.equal(migrated.farmer?.level, base.farmer?.level);
    assert.equal(migrated.adRewards?.collection?.equippedEstateId, 'artifact_vineyard_manor');
    assert.equal('sceneLayout' in migrated, false);
    assert.equal('unlockedCosmeticIds' in (migrated.farmer ?? {}), false);

    // JSON export / import idempotent kalmalı
    const exportedJson = exportGameStateJson(migrated);
    const imported = importGameStateJson(exportedJson, BASE_TIME + 5000);
    assert.equal(imported.ok, true);
    assert.ok(imported.state);
    assert.equal(imported.state!.gold, 9876);
    assert.equal(imported.state!.adRewards?.collection?.equippedEstateId, 'artifact_vineyard_manor');
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('SP3. Birleşik 16:9 sahnede tabela ve dekoratif süs eşyaları render edilmez, 11 temanın tamamı temiz SSR render olur', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const base = createProgressedEstateState(300);
    const metricsBefore = computeEconomyMetrics(base);

    const withEstate = equipAdArtifact(base, 'artifact_bereket_manor').state;
    assert.deepEqual(computeEconomyMetrics(withEstate), metricsBefore);
    assert.equal(withEstate.gold, base.gold);

    saveGameState(withEstate);
    const html = renderToString(
      React.createElement(GameProvider, null, React.createElement(FarmHomeView)),
    );

    assert.ok(html.includes('data-scene-scroll-container="mobile"'));
    assert.ok(html.includes('data-scene-stage="unified"'));
    assert.ok(html.includes('data-scene-estate="artifact_bereket_manor"'));
    assert.ok(html.includes('w-[585px] md:w-full aspect-video'));
    assert.equal(html.includes('data-scene-sign-slot="entrance"'), false);
    assert.equal(html.includes('data-scene-sign='), false);
    assert.equal(html.includes('data-artifact-visual='), false);
    assert.equal(html.includes('data-scene-decoration='), false);
    assert.ok(html.includes('Koleksiyonda Göster / Gizle'));

    for (const themeId of ALL_FARM_THEMES) {
      const themed =
        themeId === 'classic'
          ? {
              ...withEstate,
              adRewards: {
                ...withEstate.adRewards!,
                collection: {
                  ...withEstate.adRewards!.collection!,
                  equippedEstateId: null,
                },
              },
            }
          : equipAdArtifact(withEstate, themeId).state;
      saveGameState(themed);
      const themeHtml = renderToString(
        React.createElement(GameProvider, null, React.createElement(FarmHomeView)),
      );
      assert.ok(themeHtml.includes(`data-scene-estate="${themeId}"`));
      assert.equal(themeHtml.includes('data-scene-sign-slot="entrance"'), false);
      assert.equal(themeHtml.includes('data-scene-sign='), false);
      assert.equal(themeHtml.includes('data-scene-decoration='), false);
    }
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('SP4. 11 çiftlik temasının tamamında hayvanlar avlu/mera sınırları içinde kalır ve birbirleriyle çakışmaz', () => {
  for (const themeId of ALL_FARM_THEMES) {
    const profile = THEME_SCENE_PROFILES[themeId];
    assert.equal(profile.animalAnchors.length, 12);

    for (let i = 0; i < profile.animalAnchors.length; i++) {
      const a = profile.animalAnchors[i];
      assert.ok(
        a.y < UNIFIED_STAGE_VIEWBOX.panoramaHeightPct,
        `${themeId} hayvan noktası #${i} (${a.x}, ${a.y}) panorama zemini içinde kalmalı`,
      );
      assert.equal(
        isInsideThemePasture(themeId, a),
        true,
        `${themeId} hayvan noktası #${i} (${a.x}, ${a.y}) tanımlı avlu/mera alanı içinde olmalı`,
      );

      for (let j = i + 1; j < profile.animalAnchors.length; j++) {
        const b = profile.animalAnchors[j];
        const peerDist = Math.hypot(a.x - b.x, (a.y - b.y) * 1.35);
        assert.ok(
          peerDist > 6,
          `${themeId} hayvan noktaları #${i} ve #${j} arası mesafe > 6 olmalı (şu an ${peerDist.toFixed(2)})`,
        );
      }
    }
  }

  // SSR kontrolü: başlangıç tavuğu ve tüm hayvan sürüsü 11 temada da mera içinde dengeli dağılır
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const animalMatches = (html: string) =>
      [...html.matchAll(/<div[^>]*data-yard-animal="([^"]+)"[^>]*>/g)].map((m) => {
        const tag = m[0];
        const leftMatch = tag.match(/left:\s*([\d.]+)%/);
        const topMatch = tag.match(/top:\s*([\d.]+)%/);
        return {
          id: m[1],
          x: Number(leftMatch?.[1] ?? NaN),
          y: Number(topMatch?.[1] ?? NaN),
        };
      });

    const starterRaw = createProgressedEstateState(300);
    const starterBase: FarmGameState = {
      ...starterRaw,
      animals: {
        ...starterRaw.animals,
        [AnimalId.MANISA_CHICKEN]: 1,
      },
    };
    for (const themeId of ALL_FARM_THEMES) {
      const themed =
        themeId === 'classic'
          ? {
              ...starterBase,
              adRewards: {
                ...starterBase.adRewards!,
                collection: {
                  ...starterBase.adRewards!.collection!,
                  equippedEstateId: null,
                },
              },
            }
          : equipAdArtifact(starterBase, themeId).state;
      saveGameState(themed);
      const html = renderToString(
        React.createElement(GameProvider, null, React.createElement(FarmHomeView)),
      );
      const actors = animalMatches(html);
      assert.equal(actors.length, 1);
      assert.equal(actors[0].id, AnimalId.MANISA_CHICKEN);
      assert.equal(
        isInsideThemePasture(themeId, { x: actors[0].x, y: actors[0].y }),
        true,
        `${themeId} temasında tek başlangıç tavuğu (${actors[0].x}, ${actors[0].y}) mera içinde olmalı`,
      );
    }

    const crowdedBase = createProgressedEstateState(300);
    const allAnimals = { ...crowdedBase.animals };
    for (const item of ANIMAL_LIST) {
      allAnimals[item.id] = 2;
    }
    const crowdedWithAnimals: FarmGameState = {
      ...crowdedBase,
      animals: allAnimals,
    };

    for (const themeId of ALL_FARM_THEMES) {
      const themed =
        themeId === 'classic'
          ? {
              ...crowdedWithAnimals,
              adRewards: {
                ...crowdedWithAnimals.adRewards!,
                collection: {
                  ...crowdedWithAnimals.adRewards!.collection!,
                  equippedEstateId: null,
                },
              },
            }
          : equipAdArtifact(crowdedWithAnimals, themeId).state;
      saveGameState(themed);
      const html = renderToString(
        React.createElement(GameProvider, null, React.createElement(FarmHomeView)),
      );
      const actors = animalMatches(html);
      assert.equal(actors.length, THEME_SCENE_PROFILES[themeId].animalAnchors.length);
      const uniqueCoords = new Set(actors.map((a) => `${a.x},${a.y}`));
      assert.equal(uniqueCoords.size, actors.length, `${themeId} içinde hayvanlar üst üste binmemeli`);
      for (const actor of actors) {
        assert.equal(
          isInsideThemePasture(themeId, { x: actor.x, y: actor.y }),
          true,
          `${themeId} sürüsündeki ${actor.id} (${actor.x}, ${actor.y}) mera sınırında olmalı`,
        );
      }
    }
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
