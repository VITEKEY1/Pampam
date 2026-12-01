import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AdArtifactCollectionSection } from '../components/AdArtifactCollectionSection';
import { ArtifactCollectionModal } from '../components/ArtifactCollectionModal';
import { GoldShopModal } from '../components/GoldShopModal';
import { HousingView } from '../components/HousingView';
import { MarketView } from '../components/MarketView';
import { GameProvider } from '../context/GameContext';
import { loadGameState, saveGameState } from '../services/storage';
import { AnimalId, HousingType, UpgradeId } from '../types/game';
import {
  AD_ARTIFACT_LIST,
  BASE_FARM_ANIMAL_QUOTA,
  calculateHouseAnimalQuotaBonus,
  equipAdArtifact,
  getFarmAnimalQuota,
  MAX_FARM_ANIMAL_QUOTA,
  reconcileAdCollectionWithTotalWatched,
  unequipAdArtifact,
} from './adCollection';
import { GAME_STATE_VERSION, STORAGE_KEY } from './config';
import {
  advanceSimulation,
  buyAnimal,
  collectOffspring,
  computeEconomyMetrics,
  createInitialGameState,
  getAnimalQuotaStatus,
  purchaseUpgrade,
  startBreeding,
} from './engine';
import { purchaseHouseWithGold } from './goldShop';
import { AD_REWARD_CONFIG, claimRewardedAdReward } from './rewardedAds';

const BASE_TIME = new Date(2026, 5, 15, 10, 0, 0).getTime();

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

function advanceAndWatchVerifiedAds(
  initialState: ReturnType<typeof createInitialGameState>,
  count: number,
) {
  let state = initialState;
  let dayOffset = 0;
  let inDayIndex = 0;

  for (let i = 1; i <= count; i++) {
    const ts =
      BASE_TIME +
      dayOffset * 86_400_000 +
      inDayIndex * (AD_REWARD_CONFIG.cooldownSeconds + 60) * 1000;
    const res = claimRewardedAdReward(state, {
      callbackId: `quota-ad-${i}`,
      timestamp: ts,
    });
    assert.equal(res.ok, true, `Reklam #${i} başarısız olmamalıydı: ${res.message}`);
    state = res.state;

    inDayIndex += 1;
    if (inDayIndex >= AD_REWARD_CONFIG.maxDailyAds) {
      dayOffset += 1;
      inDayIndex = 0;
    }
  }

  return state;
}

test('AQ1-3. Başlangıç hayvan kotası 14’tür; kota içinde satın alma başarılı olur, dolunca atomik reddedilir', () => {
  let state = createInitialGameState(BASE_TIME);
  state.gold = 200_000;

  assert.equal(BASE_FARM_ANIMAL_QUOTA, 14);
  assert.equal(getFarmAnimalQuota(state), 14);

  const initialStatus = getAnimalQuotaStatus(state);
  assert.equal(initialStatus.quota, 14);
  assert.equal(initialStatus.used, 0);
  assert.equal(initialStatus.remaining, 14);
  assert.equal(initialStatus.overflow, 0);

  // Fiziksel barınak kapasitesini 14'ün üzerine çıkar (Kümes 6->12, Ağıl 4->6, Ahır 4) -> toplam 22 fiziksel yer ama kota 14
  state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, BASE_TIME).state;
  state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, BASE_TIME).state;
  state = purchaseUpgrade(state, UpgradeId.FOLD_CAPACITY, BASE_TIME).state;

  // 10 tavuk + 4 koyun = 14 hayvan
  const buy10 = buyAnimal(state, AnimalId.MANISA_CHICKEN, 10, BASE_TIME + 1000);
  assert.equal(buy10.ok, true);
  state = buy10.state;

  const buy4 = buyAnimal(state, AnimalId.ROMANOV_SHEEP, 4, BASE_TIME + 2000);
  assert.equal(buy4.ok, true);
  state = buy4.state;

  const fullMetrics = computeEconomyMetrics(state);
  assert.equal(fullMetrics.totalAnimals, 14);
  assert.equal(fullMetrics.animalQuota, 14);
  assert.equal(fullMetrics.animalQuotaUsed, 14);
  assert.equal(fullMetrics.animalQuotaRemaining, 0);

  // Kota doluyken fiziksel yer olsa bile 15. hayvan reddedilir ve state atomik kalır
  const goldBeforeFail = state.gold;
  const historyBeforeFail = state.history.length;
  const fail15 = buyAnimal(state, AnimalId.ANATOLIAN_COW, 1, BASE_TIME + 3000);
  assert.equal(fail15.ok, false);
  assert.ok(fail15.message.includes('kota') || fail15.message.includes('Kota'));
  assert.equal(fail15.state.gold, goldBeforeFail);
  assert.equal(fail15.state.history.length, historyBeforeFail);
  assert.equal(computeEconomyMetrics(fail15.state).totalAnimals, 14);
});

test('AQ4 & AQ19. 2 bölmeli hayvanlar global kotadan 1, barınaktan 2 yer harcar; kota ve barınak kapasitesi birlikte uygulanır', () => {
  let state = createInitialGameState(BASE_TIME);
  state.gold = 200_000;
  // Başlangıçta Ahır Lv.1 (4 bölme) + Kümes Lv.1 (6 bölme) + Arılık Lv.1 (4 bölme)
  // 2 adet Devekuşu: kotadan 2, Ahırdan 4 bölme tüketir
  const buyOstrich = buyAnimal(state, AnimalId.OSTRICH, 2, BASE_TIME + 1000);
  assert.equal(buyOstrich.ok, true);
  state = buyOstrich.state;

  const m1 = computeEconomyMetrics(state);
  assert.equal(m1.animalQuotaUsed, 2);
  assert.equal(m1.animalQuotaRemaining, 12);
  assert.equal(m1.housingUsage[HousingType.BARN].used, 4);
  assert.equal(m1.housingUsage[HousingType.BARN].capacity, 4);

  // Kotada 12 yer olsa bile Ahır fiziksel olarak dolduğu için 3. Devekuşu reddedilir
  const barnFull = buyAnimal(state, AnimalId.OSTRICH, 1, BASE_TIME + 2000);
  assert.equal(barnFull.ok, false);
  assert.ok(barnFull.message.includes('kapasitesi yetersiz'));

  // Diğer tüm 2 bölmeli türler (Bronz Hindi, Trüf Domuzu, Akdeniz Su Mandası) aynı şekilde kotadan 1 yer tüketir
  state = purchaseUpgrade(state, UpgradeId.FOLD_CAPACITY, BASE_TIME).state;
  const buyTurkey = buyAnimal(state, AnimalId.BRONZE_TURKEY, 1, BASE_TIME + 3000);
  const buyPig = buyAnimal(buyTurkey.state, AnimalId.TRUFFLE_PIG, 1, BASE_TIME + 4000);
  assert.equal(buyTurkey.ok, true);
  assert.equal(buyPig.ok, true);

  const m2 = computeEconomyMetrics(buyPig.state);
  assert.equal(m2.animalQuotaUsed, 4); // 2 devekuşu + 1 hindi + 1 domuz
  assert.equal(m2.housingUsage[HousingType.COOP].used, 2);
  assert.equal(m2.housingUsage[HousingType.FOLD].used, 2);
});

test('AQ5-9. 10 evin kümülatif ve bağımsız kota bonusları (14 -> 22 -> 32 -> 45 -> 320; tek başına 10. ev -> 84)', () => {
  const expectedCumulative = [22, 32, 45, 62, 85, 115, 150, 195, 250, 320];
  let state = createInitialGameState(BASE_TIME);
  state.gold = 1_000_000;

  AD_ARTIFACT_LIST.forEach((house, idx) => {
    const res = purchaseHouseWithGold(state, house.id, BASE_TIME + idx * 1000);
    assert.equal(res.ok, true);
    state = res.state;
    assert.equal(
      getFarmAnimalQuota(state),
      expectedCumulative[idx],
      `${idx + 1}. ev sonrası kümülatif kota ${expectedCumulative[idx]} olmalı`,
    );
  });

  assert.equal(MAX_FARM_ANIMAL_QUOTA, 320);
  assert.equal(getFarmAnimalQuota(state), 320);

  // Yalnızca 10. evi (Büyük Çiftlik Konağı: +70) altınla açan oyuncunun kotası 14 + 70 = 84 olmalı (320 değil!)
  let only10th = createInitialGameState(BASE_TIME);
  only10th.gold = 200_000;
  only10th = purchaseHouseWithGold(only10th, 'artifact_grand_farm_manor', BASE_TIME).state;
  assert.equal(getFarmAnimalQuota(only10th), 14 + 70);
  assert.equal(getAnimalQuotaStatus(only10th).unlockedHouseCount, 1);
  assert.equal(getAnimalQuotaStatus(only10th).houseBonus, 70);
});

test('AQ10-13. Ev değiştirme/çıkarma kota düşürmez, çift sayım olmaz, reklam ve altın açılımları aynı havuzda birikimli çalışır', () => {
  // 15 reklam ile 2 ev aç (Ahşap Köy Evi +8, Anadolu Kerpiç Evi +10 => 14 + 18 = 32)
  let state = advanceAndWatchVerifiedAds(createInitialGameState(BASE_TIME), 15);
  assert.equal(getFarmAnimalQuota(state), 32);

  // Altınla 4. evi (Ege Taş Evi +17) aç => 32 + 17 = 49
  state.gold = 50_000;
  state = purchaseHouseWithGold(state, 'artifact_aegean_stone_house', BASE_TIME + 30 * 86_400_000).state;
  assert.equal(getFarmAnimalQuota(state), 49);

  // Ev kuşanma ve Klasik Çiftliğe dönüş kota değiştirmez
  state = equipAdArtifact(state, 'artifact_aegean_stone_house').state;
  assert.equal(getFarmAnimalQuota(state), 49);
  state = equipAdArtifact(state, 'artifact_wooden_village_house').state;
  assert.equal(getFarmAnimalQuota(state), 49);
  state = unequipAdArtifact(state, 'estate').state;
  assert.equal(getFarmAnimalQuota(state), 49);

  // Tekrar reconcile / duplicate ID durumunda bonus çift sayılmaz
  const duplicated = {
    unlockedIds: [
      'artifact_wooden_village_house',
      'artifact_wooden_village_house',
      'artifact_anatolian_adobe_house',
      'artifact_aegean_stone_house',
    ] as any,
    purchasedIds: ['artifact_aegean_stone_house', 'artifact_aegean_stone_house'] as any,
    equippedEstateId: null,
  };
  assert.equal(calculateHouseAnimalQuotaBonus(duplicated, 15), 8 + 10 + 17);
  const reconciled = reconcileAdCollectionWithTotalWatched(duplicated, 55);
  assert.equal(
    calculateHouseAnimalQuotaBonus(reconciled.collection, 55),
    8 + 10 + 17 + 13, // 30 reklamlık Karadeniz Yayla Evi (+13) de eklenir; Ege çift sayılmaz
  );
});

test('AQ14-18. Yavru üretimi kota rezervasyonu yapar, kota doluyken başlangıç reddedilir ve toplama çift sayım yapmaz', () => {
  let state = createInitialGameState(BASE_TIME);
  state.gold = 100_000;
  state = purchaseUpgrade(state, UpgradeId.NURSERY_CAPACITY, BASE_TIME).state;
  state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, BASE_TIME).state;
  state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, BASE_TIME).state;

  // 13 tavuk al -> kota 13/14 (1 boş)
  state = buyAnimal(state, AnimalId.MANISA_CHICKEN, 13, BASE_TIME).state;
  // 35 dakika yaşlandır ki yetişkin olsunlar
  state = advanceSimulation(state, BASE_TIME + 35 * 60_000).state;

  // 1 boş kota varken yavru başlatma başarılı olur ve 1 kota rezerve eder (13 + 1 = 14/14)
  const breed1 = startBreeding(state, AnimalId.MANISA_CHICKEN, BASE_TIME + 35 * 60_000);
  assert.equal(breed1.ok, true);
  state = breed1.state;

  const afterReserve = computeEconomyMetrics(state);
  assert.equal(afterReserve.totalAnimals, 13);
  assert.equal(afterReserve.reservedOffspringCount, 1);
  assert.equal(afterReserve.animalQuotaUsed, 14);
  assert.equal(afterReserve.animalQuotaRemaining, 0);

  // Rezerveli yavru varken ne satın alma ne de 2. yavru başlatma kabul edilir
  const buyBlocked = buyAnimal(state, AnimalId.MANISA_CHICKEN, 1, BASE_TIME + 36 * 60_000);
  assert.equal(buyBlocked.ok, false);
  const breedBlocked = startBreeding(state, AnimalId.MANISA_CHICKEN, BASE_TIME + 36 * 60_000);
  assert.equal(breedBlocked.ok, false);

  // Yavru hazır olduğunda collectOffspring net 0 kota değişimiyle (offspring -1, animals +1) çiftliğe katılır
  const readyState = {
    ...state,
    offspring: [{ ...state.offspring[0], progress: 1 }],
  };
  const collected = collectOffspring(readyState, readyState.offspring[0].id, BASE_TIME + 4 * 3600_000);
  assert.equal(collected.ok, true);
  const afterCollect = computeEconomyMetrics(collected.state);
  assert.equal(afterCollect.totalAnimals, 14);
  assert.equal(afterCollect.reservedOffspringCount, 0);
  assert.equal(afterCollect.animalQuotaUsed, 14);
  assert.equal(afterCollect.animalQuotaRemaining, 0);

  // Taşma (overflow) durumunda bile önceden rezerve edilmiş yavru fiziksel yer varsa çiftliğe katılabilir
  const extraRoster = [
    ...readyState.animalRoster[AnimalId.MANISA_CHICKEN],
    ...Array.from({ length: 3 }, (_, i) => ({
      id: `overflow-chicken-${i + 1}`,
      speciesId: AnimalId.MANISA_CHICKEN,
      level: 1,
      acquiredAt: BASE_TIME,
    })),
  ];
  const overflowWithReadyChild = {
    ...readyState,
    upgrades: {
      ...readyState.upgrades,
      [UpgradeId.COOP_CAPACITY]: 5,
    },
    animals: { ...readyState.animals, [AnimalId.MANISA_CHICKEN]: 16 },
    animalRoster: { ...readyState.animalRoster, [AnimalId.MANISA_CHICKEN]: extraRoster },
  };
  const collectedOverflow = collectOffspring(
    overflowWithReadyChild,
    overflowWithReadyChild.offspring[0].id,
    BASE_TIME + 5 * 3600_000,
  );
  assert.equal(collectedOverflow.ok, true);
  assert.equal(collectedOverflow.state.animals[AnimalId.MANISA_CHICKEN], 17);
});

test('AQ20-21. Eski kayıt göçü (v8 -> v9) ve kota aşımı koruması hayvanları, seviyeleri, üretimi ve evleri korur', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    // 1) Evsiz ama 20 tavuklu (kota 14 üzeri) legacy v8 kaydı
    const legacyV8 = {
      ...createInitialGameState(BASE_TIME),
      version: 8,
      gold: 4321,
      feedStock: 90,
      animals: {
        ...createInitialGameState(BASE_TIME).animals,
        [AnimalId.MANISA_CHICKEN]: 20,
      },
      animalRoster: {
        ...createInitialGameState(BASE_TIME).animalRoster,
        [AnimalId.MANISA_CHICKEN]: Array.from({ length: 20 }, (_, i) => ({
          id: `legacy-m-${i + 1}`,
          speciesId: AnimalId.MANISA_CHICKEN,
          level: i === 0 ? 4 : 1,
          acquiredAt: BASE_TIME - 3_600_000,
        })),
      },
      upgrades: {
        ...createInitialGameState(BASE_TIME).upgrades,
        [UpgradeId.COOP_CAPACITY]: 4,
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyV8));

    const loaded = loadGameState();
    assert.equal(loaded.version, GAME_STATE_VERSION);
    assert.equal(loaded.animals[AnimalId.MANISA_CHICKEN], 20);
    assert.equal(loaded.animalRoster[AnimalId.MANISA_CHICKEN].length, 20);
    assert.equal(loaded.animalRoster[AnimalId.MANISA_CHICKEN][0].level, 4);

    const overflowMetrics = computeEconomyMetrics(loaded);
    assert.equal(overflowMetrics.animalQuota, 14);
    assert.equal(overflowMetrics.animalQuotaUsed, 20);
    assert.equal(overflowMetrics.animalQuotaRemaining, 0);
    assert.equal(overflowMetrics.animalQuotaOverflow, 6);

    // Taşma varken yeni alım engellenir ama üretim devam eder
    assert.equal(buyAnimal(loaded, AnimalId.MANISA_CHICKEN, 1, BASE_TIME + 1000).ok, false);
    const sim = advanceSimulation(loaded, BASE_TIME + 3600_000);
    assert.ok(sim.producedNow > 0);

    // 1. ev açılınca kota 22 olur ve kalan kota 2'ye çıkar -> artık 2 hayvan alınabilir
    const unlocked1 = purchaseHouseWithGold(loaded, 'artifact_wooden_village_house', BASE_TIME + 2000).state;
    assert.equal(computeEconomyMetrics(unlocked1).animalQuota, 22);
    assert.equal(computeEconomyMetrics(unlocked1).animalQuotaRemaining, 2);
    assert.equal(buyAnimal(unlocked1, AnimalId.MANISA_CHICKEN, 2, BASE_TIME + 3000).ok, true);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('AQ22. UI SSR: MarketView, HousingView, AdArtifactCollectionSection, ArtifactCollectionModal ve GoldShopModal kota bilgisiyle render olur', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    // Kota dolu (14/14) ve yetişkin çiftli state
    let state = createInitialGameState(BASE_TIME);
    state.gold = 50_000;
    state = purchaseUpgrade(state, UpgradeId.NURSERY_CAPACITY, BASE_TIME).state;
    state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, BASE_TIME).state;
    state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, BASE_TIME).state;
    state = purchaseUpgrade(state, UpgradeId.FOLD_CAPACITY, BASE_TIME).state;
    state = buyAnimal(state, AnimalId.MANISA_CHICKEN, 10, BASE_TIME - 4_000_000).state;
    state = buyAnimal(state, AnimalId.ROMANOV_SHEEP, 4, BASE_TIME - 4_000_000).state;
    state.lastTickAt = BASE_TIME;
    saveGameState(state);

    const marketHtml = renderToStaticMarkup(
      React.createElement(GameProvider, null, React.createElement(MarketView)),
    );
    assert.ok(marketHtml.includes('data-testid="market-quota-banner"'));
    assert.ok(marketHtml.includes('14 / 14 hayvan'));
    assert.ok(marketHtml.includes('Hayvan Kotası Dolu'));
    assert.ok(marketHtml.includes('Ev Koleksiyonu'));
    assert.ok(marketHtml.includes('Ev Aç'));

    const housingHtml = renderToStaticMarkup(
      React.createElement(GameProvider, null, React.createElement(HousingView)),
    );
    assert.ok(housingHtml.includes('Barınaklar (14)'));

    const collectionHtml = renderToStaticMarkup(
      React.createElement(GameProvider, null, React.createElement(AdArtifactCollectionSection)),
    );
    assert.ok(collectionHtml.includes('Mevcut Hayvan Kotan'));
    assert.ok(collectionHtml.includes('14 / 14 hayvan'));
    assert.ok(collectionHtml.includes('+8 Hayvan Kotası'));
    assert.ok(collectionHtml.includes('+70 Hayvan Kotası'));
    assert.equal(collectionHtml.includes('Tamamen kozmetiktir'), false);

    const modalHtml = renderToStaticMarkup(
      React.createElement(
        GameProvider,
        null,
        React.createElement(ArtifactCollectionModal, { open: true, onClose: () => {} }),
      ),
    );
    assert.ok(modalHtml.includes('Kota: 14 / 14'));
    assert.ok(modalHtml.includes('+8 Hayvan Kotası'));

    const shopHtml = renderToStaticMarkup(
      React.createElement(
        GameProvider,
        null,
        React.createElement(GoldShopModal, { open: true, initialTab: 'houses', onClose: () => {} }),
      ),
    );
    assert.ok(shopHtml.includes('Kota: 14/14'));
    assert.ok(shopHtml.includes('+70 Hayvan Kotası'));
    assert.equal(shopHtml.includes('Tamamen kozmetiktir'), false);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});
