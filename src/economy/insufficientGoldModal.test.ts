import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { FeedDepotView } from '../components/FeedDepotView';
import { GoldShopModal } from '../components/GoldShopModal';
import { HousingView } from '../components/HousingView';
import { InsufficientGoldModal } from '../components/InsufficientGoldModal';
import { MarketView } from '../components/MarketView';
import { UpgradesView } from '../components/UpgradesView';
import { GameProvider } from '../context/GameContext';
import {
  DevMockRewardedAdAdapter,
  setRewardedAdAdapter,
} from '../services/ads';
import { saveGameState } from '../services/storage';
import { AnimalId, UpgradeId } from '../types/game';
import { STORAGE_KEY } from './config';
import { buyAnimal, createInitialGameState, getUpgradeCapacity, purchaseUpgrade } from './engine';
import { claimRewardedAdReward } from './rewardedAds';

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

test('IG1. InsufficientGoldModal kapalıyken render edilmez, açıkken işlem ve altın özetini gösterir', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    setRewardedAdAdapter(new DevMockRewardedAdAdapter({ outcome: 'rewarded', delayMs: 0 }));
    const state = createInitialGameState(Date.now());
    state.gold = 45;
    saveGameState(state);

    const closedHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(InsufficientGoldModal, { previewPrompt: null }),
      ),
    );
    assert.equal(closedHtml, '');

    // Eksik 15 altın olsa bile Sv.1 reklam ödülü 60 altın olarak kırpılmadan gösterilir
    const openHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(InsufficientGoldModal, {
          previewPrompt: {
            actionTitle: 'Manisa Tavuğu Satın Al',
            requiredGold: 60,
            source: 'game',
          },
        }),
      ),
    );
    assert.ok(openHtml.includes('data-testid="insufficient-gold-modal"'));
    assert.ok(openHtml.includes('Altın Yetersiz'));
    assert.ok(openHtml.includes('Manisa Tavuğu Satın Al'));
    assert.ok(openHtml.includes('60'));
    assert.ok(openHtml.includes('45'));
    assert.ok(openHtml.includes('15'));
    assert.ok(openHtml.includes('Reklam İzle (+60 Altın)'));
    assert.ok(openHtml.includes('3 / 3'));
    assert.ok(openHtml.includes('Depodan Ürün Sat'));
    assert.ok(openHtml.includes('Günlük Görevler'));
    assert.ok(openHtml.includes('Vazgeç'));
  } finally {
    setRewardedAdAdapter(null);
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('IG2. Reklam hazır değilse, bekleme süresindeyse veya günlük hak bittiyse ölü reklam butonu render edilmez', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const now = Date.now();
    let state = createInitialGameState(now - 3 * 3600_000);
    state.gold = 20;
    saveGameState(state);

    // 1) Web ortamı (unavailable): Reklam İzle butonu yok, alternatifler var
    setRewardedAdAdapter(null);
    const unavailableHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(InsufficientGoldModal, {
          previewPrompt: { actionTitle: '15 Birim Normal Yem Satın Al', requiredGold: 30 },
        }),
      ),
    );
    assert.ok(unavailableHtml.includes('data-testid="insufficient-gold-ad-unavailable"'));
    assert.equal(unavailableHtml.includes('data-testid="insufficient-gold-watch-ad-btn"'), false);
    assert.ok(unavailableHtml.includes('Depodan Ürün Sat'));
    assert.ok(unavailableHtml.includes('Günlük Görevler'));

    // 2) Bekleme süresi aktifken (5 dk önce reklam izlenmiş): ölü buton yok, kalan süre gösterilir
    setRewardedAdAdapter(new DevMockRewardedAdAdapter({ outcome: 'rewarded', delayMs: 0 }));
    const afterOneAd = claimRewardedAdReward(state, {
      callbackId: 'ig-cooldown-1',
      timestamp: now - 5 * 60_000,
    }).state;
    afterOneAd.gold = 20;
    saveGameState(afterOneAd);

    const cooldownHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(InsufficientGoldModal, {
          previewPrompt: { actionTitle: '15 Birim Normal Yem Satın Al', requiredGold: 30 },
        }),
      ),
    );
    assert.ok(cooldownHtml.includes('Reklam Bekleme Süresi'));
    assert.ok(cooldownHtml.includes('2 / 3'));
    assert.equal(cooldownHtml.includes('data-testid="insufficient-gold-watch-ad-btn"'), false);

    // 3) Günlük 3 hak dolduğunda: ölü buton yok, limit bilgisi gösterilir
    let maxedState = createInitialGameState(now - 3 * 3600_000);
    maxedState = claimRewardedAdReward(maxedState, {
      callbackId: 'ig-max-1',
      timestamp: now - 120 * 60_000,
    }).state;
    maxedState = claimRewardedAdReward(maxedState, {
      callbackId: 'ig-max-2',
      timestamp: now - 80 * 60_000,
    }).state;
    maxedState = claimRewardedAdReward(maxedState, {
      callbackId: 'ig-max-3',
      timestamp: now - 40 * 60_000,
    }).state;
    maxedState.gold = 20;
    saveGameState(maxedState);

    const limitHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(InsufficientGoldModal, {
          previewPrompt: { actionTitle: 'Manisa Tavuğu Satın Al', requiredGold: 100 },
        }),
      ),
    );
    assert.ok(limitHtml.includes('Günlük Reklam Hakkı Doldu'));
    assert.ok(limitHtml.includes('0 / 3'));
    assert.equal(limitHtml.includes('data-testid="insufficient-gold-watch-ad-btn"'), false);
  } finally {
    setRewardedAdAdapter(null);
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('IG3. Reklam sonrası gereken altına ulaşıldığında modal kapanmadan hazır durumunu gösterir ve otomatik satın almaz', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    setRewardedAdAdapter(new DevMockRewardedAdAdapter({ outcome: 'rewarded', delayMs: 0 }));
    const state = createInitialGameState(Date.now());
    state.gold = 120;
    saveGameState(state);

    const readyHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(InsufficientGoldModal, {
          previewPrompt: { actionTitle: 'Manisa Tavuğu Satın Al', requiredGold: 100 },
        }),
      ),
    );
    assert.ok(readyHtml.includes('Altın Yeterli!'));
    assert.ok(readyHtml.includes('data-testid="insufficient-gold-ready-notice"'));
    assert.ok(readyHtml.includes('Kapat ve İşleme Dön'));
  } finally {
    setRewardedAdAdapter(null);
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('IG4. MarketView, FeedDepotView, HousingView, UpgradesView ve GoldShopModal ön koşul kurallarını korur ve hayvan kartlarında reklam butonu bulundurmaz', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const now = Date.now();
    let state = createInitialGameState(now);
    state.gold = 5000;
    state = purchaseUpgrade(state, UpgradeId.NURSERY_CAPACITY, now).state;
    state = buyAnimal(state, AnimalId.MANISA_CHICKEN, 2, now).state;
    state.gold = 10; // Çift var, büyütme alanı var, kota var, ambar boşluğu var, sadece altın yetersiz
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    const hasDisabledAttr = (buttonTag: string) => /\sdisabled(?:=""|\s|>)/.test(buttonTag);

    // MarketView: Kota/kapasite uygunken altın yetersizliği butonu disabled değildir; kartta Reklam İzle butonu yoktur
    const marketHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(MarketView)),
    );
    assert.equal(marketHtml.includes('Reklam İzle'), false);
    const manisaMatch = marketHtml.match(
      /<button[^>]*data-testid="buy-animal-manisa_chicken"[^>]*>/,
    );
    assert.ok(manisaMatch, 'Manisa Tavuğu satın alma butonu bulunmalı');
    assert.equal(hasDisabledAttr(manisaMatch[0]), false);

    // FeedDepotView: Ambar boşken altın yetersizliği butonu disabled değildir
    const feedHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(FeedDepotView)),
    );
    const packMatch = feedHtml.match(/<button[^>]*data-testid="buy-feed-pack-pack_15"[^>]*>/);
    assert.ok(packMatch);
    assert.equal(hasDisabledAttr(packMatch[0]), false);

    // FeedDepotView: Ambar tamamen doluyken buton disabled kalmalıdır
    const feedCap = getUpgradeCapacity(
      UpgradeId.FEED_STORAGE,
      state.upgrades[UpgradeId.FEED_STORAGE] || 1,
      state.farmExpansionLevel || 1,
    );
    const fullFeedState = { ...state, feedStock: feedCap };
    saveGameState(fullFeedState);
    const fullFeedHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(FeedDepotView)),
    );
    const fullPackMatch = fullFeedHtml.match(/<button[^>]*data-testid="buy-feed-pack-pack_15"[^>]*>/);
    assert.ok(fullPackMatch);
    assert.equal(hasDisabledAttr(fullPackMatch[0]), true);

    // HousingView: Hayvan kartlarında reklam butonu yok
    saveGameState(state);
    const housingHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(HousingView)),
    );
    assert.equal(housingHtml.includes('Reklam İzle'), false);

    // UpgradesView: Açık tesis ve arazi butonları aktif, arazi kilitli Gölet disabled kalır
    const upgradesHtml = renderToString(
      React.createElement(GameProvider, null, React.createElement(UpgradesView)),
    );
    const expandMatch = upgradesHtml.match(/<button[^>]*data-testid="expand-farm-btn"[^>]*>/);
    assert.ok(expandMatch);
    assert.equal(hasDisabledAttr(expandMatch[0]), false);
    const coopUpgradeMatch = upgradesHtml.match(
      /<button[^>]*data-testid="upgrade-facility-coop_capacity"[^>]*>/,
    );
    assert.ok(coopUpgradeMatch);
    assert.equal(hasDisabledAttr(coopUpgradeMatch[0]), false);
    assert.equal(upgradesHtml.includes('data-testid="upgrade-facility-pond_capacity"'), false);
    assert.ok(upgradesHtml.includes('Arazi Sv.'));
    assert.ok(upgradesHtml.includes('Gerekli'));

    // GoldShopModal: Evler sekmesi hatasız render olur
    const shopHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(GoldShopModal, { open: true, initialTab: 'houses', onClose: () => {} }),
      ),
    );
    assert.ok(shopHtml.includes('data-testid="buy-house-artifact_wooden_village_house"'));
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
