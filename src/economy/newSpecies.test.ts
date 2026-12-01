import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ANIMAL_CATALOG,
  ANIMAL_LIST,
  DELI_RECIPES,
  DELI_RECIPE_LIST,
  GAME_BALANCE_CONFIG,
  GAME_STATE_VERSION,
  PRODUCT_CATALOG,
  PROGRESSION_CONFIG,
  STORAGE_KEY,
} from './config';
import {
  advanceSimulation,
  buyAnimal,
  buyFeed,
  careForSpecies,
  collectOffspring,
  computeEconomyMetrics,
  craftDeliBatch,
  craftDeliProduct,
  createInitialGameState,
  expandFarm,
  getQualityProductPrice,
  getSpeciesEfficiency,
  purchaseUpgrade,
  sellAllProducts,
  sellProduct,
  setFeedPreference,
  startBreeding,
} from './engine';
import { createInitialDeliOrdersState } from './deliOrders';
import { purchaseHouseWithGold } from './goldShop';
import { getRecipeIngredients, hasPondPolycultureSynergy, isHousingUnlocked } from './specialMechanics';
import { loadGameState, saveGameState } from '../services/storage';
import { GameProvider } from '../context/GameContext';
import { MarketView } from '../components/MarketView';
import { HousingView } from '../components/HousingView';
import { DeliView } from '../components/DeliView';
import { AnimalVisual } from '../components/AnimalVisual';
import { AnimalId, DeliProductId, FarmGameState, HousingType, ProductId, UpgradeId } from '../types/game';

const T0 = 1_750_000_000_000;

const NEW_SPECIES_IDS: AnimalId[] = [
  AnimalId.SILKIE_CHICKEN,
  AnimalId.MERINO_SHEEP,
  AnimalId.ANGORA_GOAT,
  AnimalId.ITALIAN_BEE,
  AnimalId.CAUCASIAN_BEE,
  AnimalId.JERSEY_COW,
  AnimalId.HOLSTEIN_COW,
];

const EXPANSION_SPECIES_IDS: AnimalId[] = [
  AnimalId.PEKIN_DUCK,
  AnimalId.BRONZE_TURKEY,
  AnimalId.ANGORA_RABBIT,
  AnimalId.HUACAYA_ALPACA,
  AnimalId.TRUFFLE_PIG,
  AnimalId.WATER_BUFFALO,
  AnimalId.OSTRICH,
  AnimalId.RAINBOW_TROUT,
  AnimalId.FRESHWATER_CRAYFISH,
  AnimalId.SILKWORM,
];

function unlockAllHabitatsForTest(state: FarmGameState, gold = 500_000): FarmGameState {
  let next: FarmGameState = {
    ...state,
    gold,
    feedStock: 500,
    starter: state.starter ? { ...state.starter, enabled: false } : undefined,
  };
  next = expandFarm(next, T0).state; // Lv 2
  next = expandFarm(next, T0).state; // Lv 3 (Gölet kilidi açılır)
  next = expandFarm(next, T0).state; // Lv 4 (İpekhane kilidi açılır)
  next = purchaseUpgrade(next, UpgradeId.POND_CAPACITY, T0).state;
  next = purchaseUpgrade(next, UpgradeId.SERICULTURE_CAPACITY, T0).state;
  return next;
}

function createMockStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
}

test('N1. Hayvan kataloğu tüm 26 türü (8 kümes, 6 ağıl, 3 arılık, 6 ahır, 2 gölet, 1 ipekhane) içerir ve mevcut türleri korur', () => {
  const byHousing: Record<HousingType, AnimalId[]> = {
    [HousingType.COOP]: [],
    [HousingType.FOLD]: [],
    [HousingType.APIARY]: [],
    [HousingType.BARN]: [],
    [HousingType.POND]: [],
    [HousingType.SERICULTURE]: [],
  };

  for (const item of ANIMAL_LIST) {
    byHousing[item.housingId].push(item.id);
  }

  assert.equal(byHousing[HousingType.COOP].length, 8);
  assert.equal(byHousing[HousingType.FOLD].length, 6);
  assert.equal(byHousing[HousingType.APIARY].length, 3);
  assert.equal(byHousing[HousingType.BARN].length, 6);
  assert.equal(byHousing[HousingType.POND].length, 2);
  assert.equal(byHousing[HousingType.SERICULTURE].length, 1);
  assert.equal(ANIMAL_LIST.length, 26);
  assert.equal(DELI_RECIPE_LIST.length, 16);

  // Mevcut 9 hayvanın temel değerleri değişmemiş olmalı
  assert.equal(ANIMAL_CATALOG[AnimalId.MANISA_CHICKEN].priceGold, 100);
  assert.equal(ANIMAL_CATALOG[AnimalId.ZIBRIT_CHICKEN].priceGold, 160);
  assert.equal(ANIMAL_CATALOG[AnimalId.DENIZLI_CHICKEN].priceGold, 260);
  assert.equal(ANIMAL_CATALOG[AnimalId.ANDALUSIAN_CHICKEN].priceGold, 420);
  assert.equal(ANIMAL_CATALOG[AnimalId.ROMANOV_SHEEP].priceGold, 750);
  assert.equal(ANIMAL_CATALOG[AnimalId.SAANEN_GOAT].priceGold, 1100);
  assert.equal(ANIMAL_CATALOG[AnimalId.CARNIOLAN_BEE].priceGold, 1600);
  assert.equal(ANIMAL_CATALOG[AnimalId.ANATOLIAN_COW].priceGold, 2400);
  assert.equal(ANIMAL_CATALOG[AnimalId.TOSUN_STEER].priceGold, 3500);

  // Tüm arı türleri gerçek bal arısı olmalı ve bal üretmeli
  for (const beeId of byHousing[HousingType.APIARY]) {
    assert.equal(ANIMAL_CATALOG[beeId].productId, ProductId.HONEY);
  }
});

test('N2. Her yeni hayvan satın alınır, yem tüketir, üretim yapar ve ürünleri satılır', () => {
  for (const speciesId of NEW_SPECIES_IDS) {
    const def = ANIMAL_CATALOG[speciesId];
    let state = createInitialGameState(T0);
    // Başlangıç hızlı kümes hızlandırmasını devre dışı bırakarak normal döngüyü test et
    state = {
      ...state,
      gold: 50_000,
      feedStock: 100,
      starter: state.starter ? { ...state.starter, enabled: false } : undefined,
    };

    const buyRes = buyAnimal(state, speciesId, 1, T0 + 1_000);
    assert.equal(buyRes.ok, true, `${def.name} satın alınamadı: ${buyRes.message}`);
    state = buyRes.state;
    assert.equal(state.animals[speciesId], 1);
    assert.equal(state.animalRoster[speciesId].length, 1);
    assert.equal(state.gold, 50_000 - def.priceGold);

    const beforeFeed = state.feedStock;
    const step = advanceSimulation(state, T0 + 1_000 + def.cycleSeconds * 1000);
    state = step.state;

    assert.equal(step.producedNow, def.productAmountPerCycle);
    const totalProducedForProduct =
      (state.products[def.productId] || 0) + (state.qualityProducts[def.productId] || 0);
    assert.equal(totalProducedForProduct, def.productAmountPerCycle);
    assert.ok(
      Math.abs(beforeFeed - state.feedStock - def.feedPerCycle) < 1e-6,
      `${def.name} yem tüketimi beklenenden farklı`,
    );

    const goldBeforeSale = state.gold;
    const stdQty = state.products[def.productId] || 0;
    const qualQty = state.qualityProducts[def.productId] || 0;
    const expectedSaleGold =
      stdQty * PRODUCT_CATALOG[def.productId].priceGold +
      qualQty * getQualityProductPrice(def.productId);

    const sellRes = sellAllProducts(state, T0 + 2_000 + def.cycleSeconds * 1000);
    assert.equal(sellRes.ok, true);
    assert.equal(sellRes.state.gold, goldBeforeSale + expectedSaleGold);
    assert.equal(sellRes.state.products[def.productId], 0);
    assert.equal(sellRes.state.qualityProducts[def.productId], 0);
  }
});

test('N3. Yeni türlerin doğal kalite ihtimali ve kaliteli yem sistemi doğru çalışır', () => {
  // Jersey İneği %30 baz kalite şansına sahip -> 4 döngüde 12 süt üretir -> en az 3 kaliteli süt üretmeli
  let state = createInitialGameState(T0);
  state = {
    ...state,
    gold: 20_000,
    feedStock: 100,
    starter: state.starter ? { ...state.starter, enabled: false } : undefined,
  };
  state = buyAnimal(state, AnimalId.JERSEY_COW, 1, T0).state;

  const effStd = getSpeciesEfficiency(state, AnimalId.JERSEY_COW, 0);
  assert.ok(Math.abs(effStd.qualityChance - 0.3) < 1e-9);

  // 4 döngü = 4 * 5400 sn = 21600 sn (6 saat)
  const simStd = advanceSimulation(state, T0 + 21_600_000);
  const stdProduced = simStd.state.products[ProductId.COW_MILK] || 0;
  const qualProduced = simStd.state.qualityProducts[ProductId.COW_MILK] || 0;
  assert.equal(stdProduced + qualProduced, 12);
  assert.equal(qualProduced, 3); // 12 * 0.30 = 3.6 -> 3 adet kaliteli

  // Kaliteli süt satışı %40 zamlı fiyattan yapılır
  const goldBefore = simStd.state.gold;
  const soldQual = sellProduct(simStd.state, ProductId.COW_MILK, qualProduced, 'quality', T0 + 21_600_000);
  assert.equal(soldQual.ok, true);
  assert.equal(
    soldQual.state.gold - goldBefore,
    qualProduced * getQualityProductPrice(ProductId.COW_MILK),
  );

  // Kaliteli Yem seçildiğinde kalite ihtimali baz + %25 artar
  let premState = buyFeed(state, 50, 'premium', T0).state;
  premState = setFeedPreference(premState, 'premium', T0).state;
  const effPrem = getSpeciesEfficiency(premState, AnimalId.JERSEY_COW, 1);
  assert.ok(
    Math.abs(effPrem.qualityChance - (0.3 + PROGRESSION_CONFIG.premiumFeedQualityBonus)) < 1e-9,
  );
  const simPrem = advanceSimulation(premState, T0 + 21_600_000);
  assert.ok((simPrem.state.qualityProducts[ProductId.COW_MILK] || 0) > qualProduced);
});

test('N4. Yeni hayvanlar üreme, çevrimdışı 6 saat sınırı ve eski kayıt göçüyle uyumludur', () => {
  // Her yeni türde 2 yetişkin (30+ dk) ile üreme başlatılıp tamamlanabilmeli
  for (const speciesId of NEW_SPECIES_IDS) {
    let state = createInitialGameState(T0);
    state = {
      ...state,
      gold: 50_000,
      feedStock: 100,
      starter: state.starter ? { ...state.starter, enabled: false } : undefined,
    };
    state = purchaseUpgrade(state, UpgradeId.NURSERY_CAPACITY, T0).state;
    state = buyAnimal(state, speciesId, 2, T0).state;

    // 30 dakika geçmeden yetişkin sayılmaz
    const tooEarly = startBreeding(state, speciesId, T0 + 10 * 60_000);
    assert.equal(tooEarly.ok, false);

    // 35 dakika ilerlet -> yetişkin olurlar
    const grown = advanceSimulation(state, T0 + 35 * 60_000).state;
    const breedRes = startBreeding(grown, speciesId, T0 + 35 * 60_000);
    assert.equal(breedRes.ok, true, `${speciesId} üreme başlatılamadı: ${breedRes.message}`);
    assert.equal(breedRes.state.offspring.length, 1);

    // 6 saat çevrimdışı sınırını test et (12 saat geçse bile en fazla 6 saat işlenir)
    const after6h = advanceSimulation(breedRes.state, T0 + 35 * 60_000 + 6 * 3600_000);
    const after12h = advanceSimulation(breedRes.state, T0 + 35 * 60_000 + 12 * 3600_000);
    assert.equal(after6h.producedNow, after12h.producedNow);
    assert.equal(after6h.state.offspring[0].progress, after12h.state.offspring[0].progress);

    // Tamamlanan yavruyu çiftliğe kat
    const readyState = {
      ...breedRes.state,
      offspring: [{ ...breedRes.state.offspring[0], progress: 1 }],
    };
    const collected = collectOffspring(readyState, readyState.offspring[0].id, T0 + 10 * 3600_000);
    assert.equal(collected.ok, true);
    assert.equal(collected.state.animals[speciesId], 3);
  }

  // Eski 9 hayvanlı kayıt yükleme uyumluluğu testi (mevcut hayvanlar ve seviyeler sıfırlanmaz)
  const legacy9SpeciesSave = {
    version: 4,
    gold: 1850,
    feedStock: 42,
    premiumFeedStock: 5,
    feedPreference: 'standard',
    animals: {
      manisa_chicken: 3,
      zibrit_chicken: 1,
      denizli_chicken: 0,
      andalusian_chicken: 0,
      romanov_sheep: 2,
      saanen_goat: 0,
      carniolan_bee: 1,
      anatolian_cow: 0,
      tosun_steer: 0,
    },
    animalRoster: {
      manisa_chicken: [
        { id: 'old-m1', speciesId: 'manisa_chicken', level: 3, acquiredAt: T0 - 86_400_000 },
        { id: 'old-m2', speciesId: 'manisa_chicken', level: 2, acquiredAt: T0 - 43_200_000 },
        { id: 'old-m3', speciesId: 'manisa_chicken', level: 1, acquiredAt: T0 - 3_600_000 },
      ],
      romanov_sheep: [
        { id: 'old-r1', speciesId: 'romanov_sheep', level: 2, acquiredAt: T0 - 10_000_000 },
        { id: 'old-r2', speciesId: 'romanov_sheep', level: 1, acquiredAt: T0 - 5_000_000 },
      ],
    },
    animalProgress: { manisa_chicken: 0.45, carniolan_bee: 0.72 },
    products: { egg: 9, sheep_milk: 4, honey: 2 },
    upgrades: {
      coop_capacity: 2,
      fold_capacity: 1,
      apiary_capacity: 1,
      barn_capacity: 1,
      feed_storage: 1,
      warehouse_storage: 1,
      nursery_capacity: 0,
    },
    lastTickAt: T0,
    history: [],
  };

  const mockStorage = createMockStorage({
    [STORAGE_KEY]: JSON.stringify(legacy9SpeciesSave),
  });
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = { localStorage: mockStorage };

  try {
    const loaded = loadGameState();
    assert.equal(loaded.gold, 1850);
    assert.equal(loaded.animals[AnimalId.MANISA_CHICKEN], 3);
    assert.equal(loaded.animalRoster[AnimalId.MANISA_CHICKEN][0].level, 3);
    assert.equal(loaded.animalRoster[AnimalId.MANISA_CHICKEN][0].id, 'old-m1');
    assert.equal(loaded.animals[AnimalId.ROMANOV_SHEEP], 2);
    assert.equal(loaded.animals[AnimalId.CARNIOLAN_BEE], 1);
    assert.equal(loaded.animalProgress[AnimalId.MANISA_CHICKEN], 0.45);
    assert.equal(loaded.products[ProductId.EGG], 9);

    // Yeni türler temizce 0 / [] olarak başlatılmış olmalı
    for (const newId of NEW_SPECIES_IDS) {
      assert.equal(loaded.animals[newId], 0);
      assert.deepEqual(loaded.animalRoster[newId], []);
      assert.equal(loaded.animalProgress[newId], 0);
    }

    // Yeni tür satın alınıp kaydedildiğinde hem eski hem yeni türler korunmalı
    const withNew = buyAnimal(loaded, AnimalId.ITALIAN_BEE, 1, T0 + 1000).state;
    saveGameState(withNew);
    const reloaded = loadGameState();
    assert.equal(reloaded.animals[AnimalId.MANISA_CHICKEN], 3);
    assert.equal(reloaded.animals[AnimalId.ITALIAN_BEE], 1);
    assert.equal(reloaded.animalRoster[AnimalId.ITALIAN_BEE].length, 1);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('N5. Ekonomi dengesi simülasyonu: tüm 16 tür kârlıdır ve mevcut hayvanları değersizleştirmez', () => {
  const report: Array<{
    id: AnimalId;
    name: string;
    housing: HousingType;
    price: number;
    netPerHour: number;
    roiHours: number;
  }> = [];

  for (const animal of ANIMAL_LIST) {
    let state = unlockAllHabitatsForTest(createInitialGameState(T0), 500_000);
    state = buyAnimal(state, animal.id, 1, T0).state;
    const metrics = computeEconomyMetrics(state);

    assert.ok(metrics.netGoldPerHour > 0, `${animal.name} net kârı pozitif olmalı`);
    assert.ok(metrics.grossGoldPerHour > metrics.netGoldPerHour);

    const roiHours = Math.round((animal.priceGold / metrics.netGoldPerHour) * 10) / 10;
    report.push({
      id: animal.id,
      name: animal.name,
      housing: animal.housingId,
      price: animal.priceGold,
      netPerHour: metrics.netGoldPerHour,
      roiHours,
    });
  }

  const byId = Object.fromEntries(report.map((r) => [r.id, r]));

  // Kümes: Endülüs en yüksek saatlik ham/net yumurta hızında kalır; İpek kalite nişindedir
  assert.ok(byId[AnimalId.ANDALUSIAN_CHICKEN].netPerHour >= byId[AnimalId.SILKIE_CHICKEN].netPerHour);
  // Kümes başlangıç ROI'si Manisa'da en erişilebilir olmalı
  assert.ok(byId[AnimalId.MANISA_CHICKEN].roiHours <= byId[AnimalId.SILKIE_CHICKEN].roiHours);

  // Ağıl: Saanen en yüksek baz saatlik kârını korur; Merinos ve Ankara kendi nişlerini sunar
  assert.ok(byId[AnimalId.SAANEN_GOAT].netPerHour > byId[AnimalId.MERINO_SHEEP].netPerHour);
  assert.ok(byId[AnimalId.SAANEN_GOAT].netPerHour > byId[AnimalId.ANGORA_GOAT].netPerHour);

  // Arılık: Carniola en iyi ROI'ye sahip kalır; İtalyan en hızlı & en ucuz, Kafkas en yüksek verimli
  assert.ok(byId[AnimalId.CARNIOLAN_BEE].roiHours <= byId[AnimalId.ITALIAN_BEE].roiHours);
  assert.ok(byId[AnimalId.CARNIOLAN_BEE].roiHours <= byId[AnimalId.CAUCASIAN_BEE].roiHours);

  // Büyükbaş: Tosun en yüksek saatlik net kârda (#1) kalır
  assert.ok(byId[AnimalId.TOSUN_STEER].netPerHour > byId[AnimalId.HOLSTEIN_COW].netPerHour);
  assert.ok(byId[AnimalId.HOLSTEIN_COW].netPerHour > byId[AnimalId.ANATOLIAN_COW].netPerHour);
  // Anadolu ineği ham süt hacminde Jersey'den yüksektir (2.22 L/sa vs 2.00 L/sa)
  const anatolianRate =
    (ANIMAL_CATALOG[AnimalId.ANATOLIAN_COW].productAmountPerCycle * 3600) /
    ANIMAL_CATALOG[AnimalId.ANATOLIAN_COW].cycleSeconds;
  const jerseyRate =
    (ANIMAL_CATALOG[AnimalId.JERSEY_COW].productAmountPerCycle * 3600) /
    ANIMAL_CATALOG[AnimalId.JERSEY_COW].cycleSeconds;
  assert.ok(anatolianRate > jerseyRate);

  // Kafkas Bal Arısı Tosun'u geçmemeli
  assert.ok(byId[AnimalId.TOSUN_STEER].netPerHour > byId[AnimalId.CAUCASIAN_BEE].netPerHour);
});

test('N6. MarketView, HousingView, DeliView ve AnimalVisual tüm 26 türü SSR ile hatasız render eder', () => {
  let state = unlockAllHabitatsForTest(createInitialGameState(Date.now()), 500_000);
  state = purchaseHouseWithGold(state, 'artifact_wooden_village_house', Date.now()).state;
  state = purchaseUpgrade(state, UpgradeId.COOP_CAPACITY, Date.now()).state;
  state = purchaseUpgrade(state, UpgradeId.FOLD_CAPACITY, Date.now()).state;
  state = purchaseUpgrade(state, UpgradeId.BARN_CAPACITY, Date.now()).state;

  for (const speciesId of [...NEW_SPECIES_IDS, ...EXPANSION_SPECIES_IDS]) {
    const res = buyAnimal(state, speciesId, 1, Date.now());
    assert.equal(res.ok, true, `${speciesId} alınamadı: ${res.message}`);
    state = res.state;
  }

  const mockStorage = createMockStorage({
    [STORAGE_KEY]: JSON.stringify(state),
  });
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = { localStorage: mockStorage };

  try {
    const marketHtml = renderToStaticMarkup(
      React.createElement(GameProvider, null, React.createElement(MarketView)),
    );
    const housingHtml = renderToStaticMarkup(
      React.createElement(GameProvider, null, React.createElement(HousingView)),
    );
    const deliHtml = renderToStaticMarkup(
      React.createElement(GameProvider, null, React.createElement(DeliView)),
    );

    assert.ok(marketHtml.includes('Tümü (26)'));
    assert.ok(marketHtml.includes('Kümes (8)'));
    assert.ok(marketHtml.includes('Ağıl (6)'));
    assert.ok(marketHtml.includes('Arılık (3)'));
    assert.ok(marketHtml.includes('Ahır (6)'));
    assert.ok(marketHtml.includes('Gölet (2)'));
    assert.ok(marketHtml.includes('İpekhane (1)'));
    assert.ok(deliHtml.includes('Çiftlik Atölyesi (3)'));

    for (const speciesId of [...NEW_SPECIES_IDS, ...EXPANSION_SPECIES_IDS]) {
      const name = ANIMAL_CATALOG[speciesId].name;
      assert.ok(marketHtml.includes(name), `MarketView içinde ${name} görünmeli`);
      assert.ok(housingHtml.includes(name), `HousingView içinde ${name} görünmeli`);
      const visualHtml = renderToStaticMarkup(
        React.createElement(AnimalVisual, { animalId: speciesId }),
      );
      assert.ok(visualHtml.length > 50, `${name} görseli render edilmeli`);
    }
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('N7. 10 yeni hayvan satın alınır, yem tüketir, üretim yapar ve kilitli Gölet/İpekhane kurallarına uyar', () => {
  // Başlangıçta Gölet ve İpekhane kilitlidir
  let baseState = createInitialGameState(T0);
  baseState = { ...baseState, gold: 500_000, feedStock: 500 };
  assert.equal(isHousingUnlocked(baseState, HousingType.POND).unlocked, false);
  assert.equal(isHousingUnlocked(baseState, HousingType.SERICULTURE).unlocked, false);

  const lockedPondUpgrade = purchaseUpgrade(baseState, UpgradeId.POND_CAPACITY, T0);
  assert.equal(lockedPondUpgrade.ok, false);
  const lockedSeriUpgrade = purchaseUpgrade(baseState, UpgradeId.SERICULTURE_CAPACITY, T0);
  assert.equal(lockedSeriUpgrade.ok, false);
  const lockedTroutBuy = buyAnimal(baseState, AnimalId.RAINBOW_TROUT, 1, T0);
  assert.equal(lockedTroutBuy.ok, false);

  // Arazi genişletilince sırayla Gölet (Sv.3) ve İpekhane (Sv.4) açılır
  baseState = expandFarm(baseState, T0).state; // Lv 2
  baseState = expandFarm(baseState, T0).state; // Lv 3
  assert.equal(purchaseUpgrade(baseState, UpgradeId.SERICULTURE_CAPACITY, T0).ok, false);
  assert.equal(purchaseUpgrade(baseState, UpgradeId.POND_CAPACITY, T0).ok, true);

  for (const speciesId of EXPANSION_SPECIES_IDS) {
    const def = ANIMAL_CATALOG[speciesId];
    let state = unlockAllHabitatsForTest(createInitialGameState(T0), 500_000);
    // 2 bölmeli büyük türlerde (Su Mandası, Devekuşu) ve diğerlerinde yeterli ambar/barınak olsun
    state = purchaseUpgrade(state, UpgradeId.WAREHOUSE_STORAGE, T0).state;

    const buyRes = buyAnimal(state, speciesId, 1, T0 + 1_000);
    assert.equal(buyRes.ok, true, `${def.name} satın alınamadı: ${buyRes.message}`);
    state = buyRes.state;

    const metrics = computeEconomyMetrics(state);
    assert.equal(
      metrics.housingUsage[def.housingId].used,
      def.housingSlots,
      `${def.name} barınak slot hesabı (${def.housingSlots}) eşleşmeli`,
    );
    assert.ok(metrics.netGoldPerHour > 0, `${def.name} net saatlik geliri pozitif olmalı`);

    const step = advanceSimulation(state, T0 + 1_000 + def.cycleSeconds * 1000);
    state = step.state;
    const totalProduced =
      (state.products[def.productId] || 0) + (state.qualityProducts[def.productId] || 0);
    assert.ok(totalProduced >= def.productAmountPerCycle, `${def.name} üretim yapmış olmalı`);
  }
});

test('N8. 2 bölmeli hayvanlar (Akdeniz Su Mandası, Afrika Devekuşu) kapasiteyi tam 2 bölme olarak hesaplar', () => {
  let state = createInitialGameState(T0);
  state = { ...state, gold: 200_000, feedStock: 100 };
  // Ahır Lv.1 kapasitesi 4 bölmedir -> 2 adet Devekuşu (2*2=4) sığar, 3. sığmaz
  const buy2 = buyAnimal(state, AnimalId.OSTRICH, 2, T0);
  assert.equal(buy2.ok, true);
  assert.equal(computeEconomyMetrics(buy2.state).housingUsage[HousingType.BARN].used, 4);

  const buy3rd = buyAnimal(buy2.state, AnimalId.OSTRICH, 1, T0);
  assert.equal(buy3rd.ok, false);
});

test('N9. Tür özel mekanikleri: Gölet Polikültür bonusu, Trüf bakım bonusu ve Dut İpekböceği özel yem sinerjisi', () => {
  let state = unlockAllHabitatsForTest(createInitialGameState(T0), 500_000);
  // 1) Gölet Polikültür Sinerjisi (Alabalık + Kerevit birlikte)
  state = buyAnimal(state, AnimalId.RAINBOW_TROUT, 1, T0).state;
  assert.equal(hasPondPolycultureSynergy(state), false);
  const soloEff = getSpeciesEfficiency(state, AnimalId.RAINBOW_TROUT, 0);

  state = buyAnimal(state, AnimalId.FRESHWATER_CRAYFISH, 1, T0).state;
  assert.equal(hasPondPolycultureSynergy(state), true);
  const polyEff = getSpeciesEfficiency(state, AnimalId.RAINBOW_TROUT, 0);
  assert.ok(polyEff.yieldMultiplier > soloEff.yieldMultiplier);
  assert.ok(polyEff.qualityChance > soloEff.qualityChance);

  // 2) Trüf Domuzu döngü bakım bonusu
  state = buyAnimal(state, AnimalId.TRUFFLE_PIG, 1, T0).state;
  const beforeCare = getSpeciesEfficiency(state, AnimalId.TRUFFLE_PIG, 0).qualityChance;
  const careRes = careForSpecies(state, AnimalId.TRUFFLE_PIG, T0 + 1000);
  assert.equal(careRes.ok, true);
  const afterCare = getSpeciesEfficiency(careRes.state, AnimalId.TRUFFLE_PIG, 0).qualityChance;
  assert.ok(afterCare > beforeCare, 'Trüf Domuzu bakımı kalite şansını artırmalı');

  // 3) Dut İpekböceği kaliteli yem ekstra kalite bonusu
  state = buyAnimal(state, AnimalId.SILKWORM, 1, T0).state;
  const silkStd = getSpeciesEfficiency(state, AnimalId.SILKWORM, 0).qualityChance;
  const silkPrem = getSpeciesEfficiency(state, AnimalId.SILKWORM, 1).qualityChance;
  assert.ok(
    silkPrem - silkStd > PROGRESSION_CONFIG.premiumFeedQualityBonus,
    'Dut İpekböceği kaliteli yemde ekstra kalite bonusu kazanmalı',
  );
});

test('N10. Çoklu bileşenli tarifler atomik işlenir ve Çiftlik Atölyesi siparişleri gıda ile karışmaz', () => {
  let state = unlockAllHabitatsForTest(createInitialGameState(T0), 500_000);
  // Bal + Manda Kaymağı tarifi (BUFFALO_KAYMAK_HONEY): 2 buffalo_milk + 1 honey
  state.products[ProductId.BUFFALO_MILK] = 4;
  state.products[ProductId.HONEY] = 1; // sadece 1 bal var -> en fazla 1 adet yapılabilir

  const tooMany = craftDeliProduct(state, DeliProductId.BUFFALO_KAYMAK_HONEY, 2, 'standard', T0);
  assert.equal(tooMany.ok, false);
  assert.equal(state.products[ProductId.BUFFALO_MILK], 4);
  assert.equal(state.products[ProductId.HONEY], 1);

  const craftOne = craftDeliProduct(state, DeliProductId.BUFFALO_KAYMAK_HONEY, 1, 'standard', T0);
  assert.equal(craftOne.ok, true);
  assert.equal(craftOne.state.products[ProductId.BUFFALO_MILK], 2);
  assert.equal(craftOne.state.products[ProductId.HONEY], 0);
  assert.equal(craftOne.state.deliStock[DeliProductId.BUFFALO_KAYMAK_HONEY], 1);

  // Batch atomicity test
  craftOne.state.products[ProductId.SILK_COCOON] = 6;
  craftOne.state.products[ProductId.ALPACA_FLEECE] = 4;
  const batchOk = craftDeliBatch(
    craftOne.state,
    [
      { recipeId: DeliProductId.ROYAL_SILK_FABRIC, batches: 1, quality: 'standard' },
      { recipeId: DeliProductId.ALPACA_SHAWL, batches: 1, quality: 'standard' },
    ],
    T0,
  );
  assert.equal(batchOk.ok, true);
  assert.equal(batchOk.state.deliStock[DeliProductId.ROYAL_SILK_FABRIC], 1);
  assert.equal(batchOk.state.deliStock[DeliProductId.ALPACA_SHAWL], 1);

  // Siparişlerde gıda ve atölye ürünleri aynı siparişe karışmamalı
  for (let i = 0; i < 6; i++) {
    const seededState: FarmGameState = {
      ...batchOk.state,
      farmer: {
        ...batchOk.state.farmer!,
        level: 4 + i,
      },
    };
    const orders = createInitialDeliOrdersState(seededState, T0 + i * 1000);
    for (const slot of orders.slots) {
      if (!slot.order) continue;
      const categories = new Set(
        slot.order.requirements.map((req) => DELI_RECIPES[req.recipeId].craftCategory ?? 'food'),
      );
      assert.equal(categories.size, 1, 'Sipariş gıda ve atölye ürünlerini aynı sepette karıştırmamalı');
    }
  }
  assert.equal(getRecipeIngredients(DELI_RECIPES[DeliProductId.BUFFALO_KAYMAK_HONEY]).length, 2);
});

test('N11. V7 kayıtları V8 sürümüne kayıpsız göç eder (Gölet/İpekhane 0 kalır, mevcut hayvanlar korunur)', () => {
  const v7Save = {
    version: 7,
    gold: 12_500,
    feedStock: 85,
    premiumFeedStock: 12,
    feedPreference: 'standard',
    farmExpansionLevel: 2,
    animals: {
      manisa_chicken: 4,
      romanov_sheep: 2,
      carniolan_bee: 1,
      anatolian_cow: 1,
    },
    animalRoster: {
      manisa_chicken: [{ id: 'v7-m1', speciesId: 'manisa_chicken', level: 4, acquiredAt: T0 - 500_000 }],
    },
    products: { egg: 10, honey: 3 },
    upgrades: {
      coop_capacity: 2,
      fold_capacity: 2,
      apiary_capacity: 1,
      barn_capacity: 1,
      feed_storage: 2,
      warehouse_storage: 2,
      nursery_capacity: 1,
    },
    lastTickAt: T0,
    history: [],
  };

  const mockStorage = createMockStorage({
    [STORAGE_KEY]: JSON.stringify(v7Save),
  });
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = { localStorage: mockStorage };

  try {
    const loaded = loadGameState();
    assert.equal(loaded.version, GAME_STATE_VERSION);
    assert.equal(loaded.gold, 12_500);
    assert.equal(loaded.animals[AnimalId.MANISA_CHICKEN], 4);
    assert.equal(loaded.animalRoster[AnimalId.MANISA_CHICKEN][0].level, 4);
    assert.equal(loaded.upgrades[UpgradeId.POND_CAPACITY], 0);
    assert.equal(loaded.upgrades[UpgradeId.SERICULTURE_CAPACITY], 0);
    assert.equal(loaded.upgrades[UpgradeId.NURSERY_CAPACITY], 1);
    for (const newId of EXPANSION_SPECIES_IDS) {
      assert.equal(loaded.animals[newId], 0);
      assert.deepEqual(loaded.animalRoster[newId], []);
    }
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});
