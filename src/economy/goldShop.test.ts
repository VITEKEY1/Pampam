import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AdArtifactCollectionSection } from '../components/AdArtifactCollectionSection';
import { EconomyStatsView } from '../components/EconomyStatsView';
import { FarmerProfileView } from '../components/FarmerProfileView';
import { GoldShopModal } from '../components/GoldShopModal';
import { TopBar } from '../components/TopBar';
import { GameProvider } from '../context/GameContext';
import {
  clearGameState,
  exportGameStateJson,
  importGameStateJson,
  loadGameState,
  saveGameState,
} from '../services/storage';
import { AdArtifactId, AnimalId, TransactionType } from '../types/game';
import {
  AD_ARTIFACT_LIST,
  equipAdArtifact,
  getAdCollectionViewModels,
  reconcileAdCollectionWithTotalWatched,
  unequipAdArtifact,
} from './adCollection';
import { GAME_STATE_VERSION, STORAGE_KEY } from './config';
import { compute7DayEconomySummary, ECONOMY_CATEGORY_LABELS } from './economyStats';
import { advanceSimulation, buyAnimal, computeEconomyMetrics, createInitialGameState } from './engine';
import {
  GOLD_PACKAGE_CATALOG,
  GOLD_SHOP_BILLING_ENABLED,
  purchaseHouseWithGold,
} from './goldShop';
import { AD_REWARD_CONFIG, claimRewardedAdReward, syncRewardedAdPeriod } from './rewardedAds';

const BASE_TIME = new Date(2026, 5, 10, 10, 0, 0).getTime();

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
      callbackId: `shop-ad-${i}`,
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

test('GS1. 5 altın paketi kataloğu ve gerçek ödeme kilidi doğru yapılandırılmıştır', () => {
  assert.equal(GOLD_SHOP_BILLING_ENABLED, false);
  assert.equal(GOLD_PACKAGE_CATALOG.length, 5);

  const expected = [
    {
      name: 'Başlangıç Kesesi',
      baseGold: 1250,
      bonusGold: 250,
      totalGold: 1500,
      priceLabel: '29,99 TL',
      highlighted: false,
    },
    {
      name: 'Küçük Altın Sandığı',
      baseGold: 3750,
      bonusGold: 750,
      totalGold: 4500,
      priceLabel: '69,99 TL',
      highlighted: false,
    },
    {
      name: 'Orta Bereket Çuvalı',
      baseGold: 9000,
      bonusGold: 2500,
      totalGold: 11500,
      priceLabel: '149,99 TL',
      highlighted: true,
    },
    {
      name: 'Büyük Çiftlik Kasası',
      baseGold: 19500,
      bonusGold: 6500,
      totalGold: 26000,
      priceLabel: '289,99 TL',
      highlighted: false,
    },
    {
      name: 'Kraliyet Hazine Sandığı',
      baseGold: 38000,
      bonusGold: 17000,
      totalGold: 55000,
      priceLabel: '499,99 TL',
      highlighted: true,
    },
  ];

  GOLD_PACKAGE_CATALOG.forEach((pkg, idx) => {
    const exp = expected[idx];
    assert.equal(pkg.name, exp.name);
    assert.equal(pkg.baseGold, exp.baseGold);
    assert.equal(pkg.bonusGold, exp.bonusGold);
    assert.equal(pkg.totalGold, exp.totalGold);
    assert.equal(pkg.baseGold + pkg.bonusGold, pkg.totalGold);
    assert.equal(pkg.priceLabel, exp.priceLabel);
    assert.equal(Boolean(pkg.highlighted), exp.highlighted);
  });
});

test('GS2. 10 çiftlik evinin altın fiyatları spesifikasyon ile birebir eşleşir', () => {
  const expectedPrices: Record<AdArtifactId, number> = {
    artifact_wooden_village_house: 1800,
    artifact_anatolian_adobe_house: 4200,
    artifact_blacksea_highland_house: 8500,
    artifact_aegean_stone_house: 15000,
    artifact_bereket_manor: 24000,
    artifact_vineyard_manor: 36000,
    artifact_cappadocia_stone_house: 52000,
    artifact_windmill_farmhouse: 75000,
    artifact_golden_wheat_palace: 105000,
    artifact_grand_farm_manor: 145000,
  };

  assert.equal(AD_ARTIFACT_LIST.length, 10);
  for (const house of AD_ARTIFACT_LIST) {
    assert.equal(house.priceGold, expectedPrices[house.id]);
  }
});

test('GS3. Altınla ev satın alma atomik çalışır, XP/görev/başarım/üretim vermez ve ekonomi defterine işlenir', () => {
  let state = createInitialGameState(BASE_TIME);
  state = buyAnimal(state, AnimalId.MANISA_CHICKEN, 2, BASE_TIME + 1000).state;
  state.gold = 30000;

  const metricsBefore = computeEconomyMetrics(state);
  const simBefore = advanceSimulation(state, state.lastTickAt + 3600_000);
  const xpBefore = state.farmer?.totalXp ?? 0;
  const questsBefore = structuredClone(state.quests);
  const achievementsBefore = structuredClone(state.achievements);

  const res = purchaseHouseWithGold(state, 'artifact_bereket_manor', BASE_TIME + 5000);
  assert.equal(res.ok, true);
  assert.equal(res.purchasedArtifactId, 'artifact_bereket_manor');

  const after = res.state;
  assert.equal(after.gold, 30000 - 24000);
  assert.deepEqual(after.adRewards?.collection?.purchasedIds, ['artifact_bereket_manor']);
  assert.ok(after.adRewards?.collection?.unlockedIds.includes('artifact_bereket_manor'));

  // Otomatik kuşanmaz; oyuncu isterse Evi Seç ile kuşanır
  assert.equal(after.adRewards?.collection?.equippedEstateId, null);

  // Üretim, yem, ambar, barınak etkilenmez; yalnızca hayvan kotası +23 artar
  assert.equal(after.farmer?.totalXp ?? 0, xpBefore);
  assert.deepEqual(after.quests, questsBefore);
  assert.deepEqual(after.achievements, achievementsBefore);
  const metricsAfter = computeEconomyMetrics(after);
  assert.equal(metricsAfter.animalQuota, metricsBefore.animalQuota + 23);
  assert.equal(metricsAfter.animalQuotaRemaining, metricsBefore.animalQuotaRemaining + 23);
  assert.deepEqual(
    {
      ...metricsAfter,
      animalQuota: metricsBefore.animalQuota,
      animalQuotaRemaining: metricsBefore.animalQuotaRemaining,
    },
    metricsBefore,
  );

  const simAfter = advanceSimulation(after, after.lastTickAt + 3600_000);
  assert.equal(simAfter.producedNow, simBefore.producedNow);

  // History ve Economy Ledger kaydı
  assert.equal(after.history[0]?.type, TransactionType.BUY_HOUSE);
  assert.equal(after.history[0]?.goldDelta, -24000);

  const ledgerSummary = compute7DayEconomySummary(after, BASE_TIME + 5000);
  assert.equal(ECONOMY_CATEGORY_LABELS.house_purchases, 'Çiftlik Evi Alımı');
  assert.equal(ledgerSummary.totalExpense, 24000);
  assert.equal(ledgerSummary.topExpenseCategories[0]?.category, 'house_purchases');
  assert.equal(ledgerSummary.topExpenseCategories[0]?.amount, 24000);

  // Satın alınan ev kuşanılabilir ve Klasik Çiftliğe dönülebilir
  const equipped = equipAdArtifact(after, 'artifact_bereket_manor');
  assert.equal(equipped.ok, true);
  assert.equal(equipped.state.adRewards?.collection?.equippedEstateId, 'artifact_bereket_manor');
  const unequipped = unequipAdArtifact(equipped.state, 'estate');
  assert.equal(unequipped.ok, true);
  assert.equal(unequipped.state.adRewards?.collection?.equippedEstateId, null);
});

test('GS4. Yetersiz altında işlem yapılmaz, eksik miktar hesaplanır ve çift satın alma engellenir', () => {
  let state = createInitialGameState(BASE_TIME);
  state.gold = 1250;

  // Yetersiz altın
  const failRes = purchaseHouseWithGold(state, 'artifact_wooden_village_house', BASE_TIME + 1000);
  assert.equal(failRes.ok, false);
  assert.equal(failRes.missingGold, 550);
  assert.ok(failRes.message.includes('550'));
  assert.equal(failRes.state.gold, 1250);
  assert.deepEqual(failRes.state.adRewards?.collection?.unlockedIds, []);
  assert.deepEqual(failRes.state.adRewards?.collection?.purchasedIds, []);
  assert.equal(failRes.state.history.length, state.history.length);

  // Altın yetince satın al ve ikinci kez satın almayı dene
  state.gold = 5000;
  const firstBuy = purchaseHouseWithGold(state, 'artifact_wooden_village_house', BASE_TIME + 2000);
  assert.equal(firstBuy.ok, true);
  assert.equal(firstBuy.state.gold, 3200);

  const duplicateBuy = purchaseHouseWithGold(
    firstBuy.state,
    'artifact_wooden_village_house',
    BASE_TIME + 3000,
  );
  assert.equal(duplicateBuy.ok, false);
  assert.equal(duplicateBuy.state.gold, 3200);

  // Reklamla açılmış ev de altınla tekrar satın alınamaz
  let adUnlocked = advanceAndWatchVerifiedAds(createInitialGameState(BASE_TIME), 5);
  adUnlocked.gold = 10000;
  const buyAdOwned = purchaseHouseWithGold(
    adUnlocked,
    'artifact_wooden_village_house',
    BASE_TIME + 10 * 86_400_000,
  );
  assert.equal(buyAdOwned.ok, false);
  assert.equal(buyAdOwned.state.gold, 10000);
});

test('GS5. Reklamla ve altınla açılan evler birlikte korunur; reklam ilerleme yeniden hesaplamaları satın alınan evleri kilitlemez', () => {
  // 5 reklamla Ahşap Köy Evi'ni aç
  let state = advanceAndWatchVerifiedAds(createInitialGameState(BASE_TIME), 5);
  assert.deepEqual(state.adRewards?.collection?.unlockedIds, ['artifact_wooden_village_house']);

  // Üst kademeden Kapadokya Taş Evi'ni (160 reklam eşiği) altınla satın al
  state.gold = 60000;
  const buyRes = purchaseHouseWithGold(
    state,
    'artifact_cappadocia_stone_house',
    BASE_TIME + 5 * 86_400_000,
  );
  assert.equal(buyRes.ok, true);
  state = buyRes.state;
  state = equipAdArtifact(state, 'artifact_cappadocia_stone_house').state;

  assert.deepEqual(state.adRewards?.collection?.unlockedIds, [
    'artifact_wooden_village_house',
    'artifact_cappadocia_stone_house',
  ]);
  assert.deepEqual(state.adRewards?.collection?.purchasedIds, ['artifact_cappadocia_stone_house']);

  // Dönem senkronizasyonu ve ek reklam izleme altınla alınan evi asla silmez
  const synced = syncRewardedAdPeriod(state, BASE_TIME + 6 * 86_400_000);
  assert.ok(synced.adRewards?.collection?.unlockedIds.includes('artifact_cappadocia_stone_house'));
  assert.equal(
    synced.adRewards?.collection?.equippedEstateId,
    'artifact_cappadocia_stone_house',
  );

  // 15. reklama ulaşınca Anadolu Kerpiç Evi açılırken Kapadokya korunur
  let progressed = synced;
  for (let i = 6; i <= 15; i++) {
    const res = claimRewardedAdReward(progressed, {
      callbackId: `mixed-ad-${i}`,
      timestamp: BASE_TIME + (7 + i) * 86_400_000,
    });
    assert.equal(res.ok, true);
    progressed = res.state;
  }

  assert.deepEqual(progressed.adRewards?.collection?.unlockedIds, [
    'artifact_wooden_village_house',
    'artifact_anatolian_adobe_house',
    'artifact_cappadocia_stone_house',
  ]);
  assert.deepEqual(progressed.adRewards?.collection?.purchasedIds, [
    'artifact_cappadocia_stone_house',
  ]);

  // 160. reklam eşiğine ulaşılınca Kapadokya tekrar "newlyUnlocked" bildirimi vermez
  const checkReconcile = reconcileAdCollectionWithTotalWatched(
    progressed.adRewards?.collection,
    160,
    { autoEquipNewlyUnlocked: false },
  );
  assert.equal(
    checkReconcile.newlyUnlocked.some((item) => item.id === 'artifact_cappadocia_stone_house'),
    false,
  );
  assert.ok(checkReconcile.collection.unlockedIds.includes('artifact_cappadocia_stone_house'));

  const models = getAdCollectionViewModels(progressed);
  const cappadociaModel = models.find(
    (m) => m.definition.id === 'artifact_cappadocia_stone_house',
  );
  assert.equal(cappadociaModel?.unlocked, true);
  assert.equal(cappadociaModel?.purchasedWithGold, true);
  assert.equal(cappadociaModel?.equipped, true);
});

test('GS6. Kayıt, yedekleme, sıfırlama ve v4/v5/v6 -> v7 migration süreçlerinde satın alınan evler korunur', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    // 1) Altınla satın alınan ve kuşanılan ev save/load ve JSON yedeklemede korunur
    let state = createInitialGameState(BASE_TIME);
    state.gold = 90000;
    state = purchaseHouseWithGold(state, 'artifact_windmill_farmhouse', BASE_TIME + 1000).state;
    state = equipAdArtifact(state, 'artifact_windmill_farmhouse').state;
    saveGameState(state);

    const loaded = loadGameState();
    assert.equal(loaded.version, GAME_STATE_VERSION);
    assert.equal(loaded.gold, 15000);
    assert.deepEqual(loaded.adRewards?.collection?.purchasedIds, ['artifact_windmill_farmhouse']);
    assert.ok(loaded.adRewards?.collection?.unlockedIds.includes('artifact_windmill_farmhouse'));
    assert.equal(loaded.adRewards?.collection?.equippedEstateId, 'artifact_windmill_farmhouse');

    const exported = exportGameStateJson(loaded);
    clearGameState();
    const afterClear = loadGameState();
    assert.deepEqual(afterClear.adRewards?.collection?.purchasedIds, []);
    assert.deepEqual(afterClear.adRewards?.collection?.unlockedIds, []);

    const imported = importGameStateJson(exported, BASE_TIME + 5000);
    assert.equal(imported.ok, true);
    assert.deepEqual(imported.state?.adRewards?.collection?.purchasedIds, [
      'artifact_windmill_farmhouse',
    ]);
    assert.equal(
      imported.state?.adRewards?.collection?.equippedEstateId,
      'artifact_windmill_farmhouse',
    );

    // 2) v6 kaydı (reklamla açılmış evler + diğer ilerlemeler) v7'ye kayıpsız göç eder
    let legacyV6 = advanceAndWatchVerifiedAds(createInitialGameState(BASE_TIME), 15);
    legacyV6.gold = 5000;
    const buyAnimalRes = buyAnimal(legacyV6, AnimalId.MANISA_CHICKEN, 1, BASE_TIME + 20 * 86_400_000);
    assert.equal(buyAnimalRes.ok, true);
    legacyV6 = buyAnimalRes.state;
    legacyV6.version = 6;
    legacyV6.gold = 7777;
    if (legacyV6.farmer) {
      legacyV6.farmer.totalXp = 420;
    }
    delete legacyV6.adRewards?.collection?.purchasedIds;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyV6));

    const migratedV6 = loadGameState();
    assert.equal(migratedV6.version, GAME_STATE_VERSION);
    assert.equal(migratedV6.gold, 7777);
    assert.equal(migratedV6.animals[AnimalId.MANISA_CHICKEN], 1);
    assert.equal(migratedV6.farmer?.totalXp, 420);
    assert.deepEqual(migratedV6.adRewards?.collection?.unlockedIds, [
      'artifact_wooden_village_house',
      'artifact_anatolian_adobe_house',
    ]);
    assert.deepEqual(migratedV6.adRewards?.collection?.purchasedIds, []);

    // 3) v6 kaydında purchasedIds varsa totalWatched düşük olsa bile korunur
    const v6WithGoldHouse = {
      ...legacyV6,
      adRewards: {
        ...legacyV6.adRewards!,
        totalWatched: 2,
        collection: {
          unlockedIds: ['artifact_grand_farm_manor'],
          purchasedIds: ['artifact_grand_farm_manor'],
          equippedEstateId: 'artifact_grand_farm_manor',
        },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v6WithGoldHouse));

    const migratedPurchased = loadGameState();
    assert.deepEqual(migratedPurchased.adRewards?.collection?.purchasedIds, [
      'artifact_grand_farm_manor',
    ]);
    assert.deepEqual(migratedPurchased.adRewards?.collection?.unlockedIds, [
      'artifact_grand_farm_manor',
    ]);
    assert.equal(
      migratedPurchased.adRewards?.collection?.equippedEstateId,
      'artifact_grand_farm_manor',
    );
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('GS7. TopBar, GoldShopModal (2 sekme), AdArtifactCollectionSection ve EconomyStatsView SSR render edilir', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const now = Date.now();
    let state = createInitialGameState(now);
    state.gold = 35000;
    state = purchaseHouseWithGold(state, 'artifact_aegean_stone_house', now).state;
    state = purchaseHouseWithGold(state, 'artifact_wooden_village_house', now + 100).state;
    state = equipAdArtifact(state, 'artifact_aegean_stone_house').state;
    saveGameState(state);

    // TopBar: mağaza erişim butonu ve koleksiyon butonu
    const topBarHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(TopBar)),
    );
    const syncedGold = loadGameState().gold;
    assert.ok(topBarHtml.includes('data-testid="topbar-gold-shop-btn"'));
    assert.ok(topBarHtml.includes(syncedGold.toLocaleString('tr-TR')));
    assert.ok(topBarHtml.includes('Altın Mağazasını Aç'));

    // Kapalı GoldShopModal render etmez
    const closedShopHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(GoldShopModal, { open: false, onClose: () => {} }),
      ),
    );
    assert.equal(closedShopHtml, '');

    // Altın Paketleri sekmesi: 5 paket + devre dışı Google Play butonları + görünür bakiye
    const packagesTabHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(GoldShopModal, {
          open: true,
          initialTab: 'packages',
          onClose: () => {},
        }),
      ),
    );
    assert.ok(packagesTabHtml.includes('Altın Mağazası'));
    assert.ok(packagesTabHtml.includes('data-testid="gold-shop-balance"'));
    assert.ok(packagesTabHtml.includes('Başlangıç Kesesi'));
    assert.ok(packagesTabHtml.includes('Küçük Altın Sandığı'));
    assert.ok(packagesTabHtml.includes('Orta Bereket Çuvalı'));
    assert.ok(packagesTabHtml.includes('Büyük Çiftlik Kasası'));
    assert.ok(packagesTabHtml.includes('Kraliyet Hazine Sandığı'));
    assert.ok(packagesTabHtml.includes('29,99 TL'));
    assert.ok(packagesTabHtml.includes('499,99 TL'));
    assert.ok(packagesTabHtml.includes('Google Play Yakında'));
    assert.ok(packagesTabHtml.includes('disabled=""'));

    // Çiftlik Evleri sekmesi: 10 evin tamamı, fiyatlar, aktif/sahiplik durumu, satın al & seç butonları
    const housesTabHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(GoldShopModal, {
          open: true,
          initialTab: 'houses',
          onClose: () => {},
        }),
      ),
    );
    for (const house of AD_ARTIFACT_LIST) {
      assert.ok(housesTabHtml.includes(house.name), `${house.name} mağazada bulunmalı`);
    }
    assert.ok(housesTabHtml.includes('Çiftlik Evleri (2/10)'));
    assert.ok(housesTabHtml.includes('Aktif Ev'));
    assert.ok(housesTabHtml.includes('Sahip Olundu'));
    assert.ok(housesTabHtml.includes('Evi Seç'));
    assert.ok(housesTabHtml.includes('Klasik Çiftliğe Dön'));
    assert.ok(housesTabHtml.includes('Altınla Satın Al'));
    assert.ok(housesTabHtml.includes('145.000 Altın'));

    // Koleksiyon bölümü altınla alınan evleri açık (etkin + seçilebilir) gösterir
    const collectionHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(AdArtifactCollectionSection)),
    );
    assert.ok(collectionHtml.includes('2 / 10 Ev Açıldı'));
    assert.ok(collectionHtml.includes('Altınla Alındı'));
    assert.ok(collectionHtml.includes('Evi Seç'));
    assert.ok(collectionHtml.includes('Ege Taş Evi'));

    // Profil ve Ekonomi istatistikleri görünümü sorunsuz render olur
    const profileHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(FarmerProfileView)),
    );
    assert.ok(profileHtml.includes('Çiftlik Evleri Koleksiyonu'));

    const statsHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(EconomyStatsView)),
    );
    assert.ok(statsHtml.includes('Çiftlik Evi Alımı'));
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
