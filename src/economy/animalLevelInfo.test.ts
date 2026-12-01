import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AnimalInfoModal } from '../components/AnimalInfoModal';
import { HousingView } from '../components/HousingView';
import { GameProvider } from '../context/GameContext';
import { saveGameState } from '../services/storage';
import { AnimalId } from '../types/game';
import { ANIMAL_CATALOG, PROGRESSION_CONFIG } from './config';
import {
  buyAnimal,
  createInitialGameState,
  getAnimalInstanceProgressionSummary,
  getAnimalLevelQualityBonus,
  getAnimalLevelYieldMultiplier,
  getAnimalUpgradeCost,
  upgradeAnimalInstance,
} from './engine';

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

test('AL1. getAnimalInstanceProgressionSummary PROGRESSION_CONFIG ile birebir uyumlu hesaplar', () => {
  const baseTime = Date.now();
  const speciesId = AnimalId.MANISA_CHICKEN;
  const basePrice = ANIMAL_CATALOG[speciesId].priceGold;

  for (let level = 1; level <= PROGRESSION_CONFIG.maxAnimalLevel; level++) {
    const summary = getAnimalInstanceProgressionSummary(
      speciesId,
      {
        id: `inst-${level}`,
        speciesId,
        level,
        acquiredAt: baseTime - 3600_000 * 25, // 25 saat -> Olgun
      },
      baseTime,
    );

    assert.equal(summary.level, level);
    assert.equal(summary.maxLevel, PROGRESSION_CONFIG.maxAnimalLevel);
    assert.equal(summary.lifeStage, 'prime');
    assert.equal(summary.lifeStageLabel, 'Olgun');
    assert.equal(summary.currentYieldMultiplier, getAnimalLevelYieldMultiplier(level));
    assert.equal(summary.currentQualityBonus, getAnimalLevelQualityBonus(level));

    if (level < PROGRESSION_CONFIG.maxAnimalLevel) {
      assert.equal(summary.isMaxLevel, false);
      assert.equal(summary.nextLevel, level + 1);
      assert.equal(summary.upgradeCost, getAnimalUpgradeCost(speciesId, level));
      assert.equal(
        summary.upgradeCost,
        Math.round(basePrice * PROGRESSION_CONFIG.levelUpgradeCostRatios[level - 1]),
      );
      const expectedYieldGain = Math.round(
        (getAnimalLevelYieldMultiplier(level + 1) - getAnimalLevelYieldMultiplier(level)) * 100,
      );
      const expectedQualityGain = Math.round(
        (getAnimalLevelQualityBonus(level + 1) - getAnimalLevelQualityBonus(level)) * 100,
      );
      assert.equal(summary.yieldGainPct, expectedYieldGain);
      assert.equal(summary.qualityGainPct, expectedQualityGain);
    } else {
      assert.equal(summary.isMaxLevel, true);
      assert.equal(summary.nextLevel, null);
      assert.equal(summary.upgradeCost, 0);
      assert.equal(summary.yieldGainPct, 0);
      assert.equal(summary.qualityGainPct, 0);
    }
  }
});

test('AL2. AnimalInfoModal seçili birey bilgilerini, yıldız rozetini ve Sv.5 maksimum durumunu gösterir', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const now = Date.now();
    let state = createInitialGameState(now - 3600_000 * 26);
    state.gold = 5000;

    // 2 adet tavuk: #1 -> Sv.2, #2 -> Sv.5
    const buyRes = buyAnimal(state, AnimalId.MANISA_CHICKEN, 2, now - 3600_000 * 26);
    assert.equal(buyRes.ok, true);
    state = buyRes.state;

    const firstId = state.animalRoster[AnimalId.MANISA_CHICKEN][0].id;
    const secondId = state.animalRoster[AnimalId.MANISA_CHICKEN][1].id;

    state = upgradeAnimalInstance(state, AnimalId.MANISA_CHICKEN, firstId, now).state; // Sv.2
    for (let i = 0; i < 4; i++) {
      state = upgradeAnimalInstance(state, AnimalId.MANISA_CHICKEN, secondId, now).state; // Sv.5
    }
    saveGameState(state);

    // #1 (Sv.2) paneli
    const firstHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(AnimalInfoModal, {
          selection: { speciesId: AnimalId.MANISA_CHICKEN, instanceId: firstId },
          onSelectInstance: () => {},
          onClose: () => {},
        }),
      ),
    );

    assert.ok(firstHtml.includes('data-testid="animal-info-modal"'));
    assert.ok(firstHtml.includes('Manisa Tavuğu'));
    assert.ok(firstHtml.includes('data-testid="animal-info-stars"'));
    assert.ok(firstHtml.includes('Sv.2 / 5'));
    assert.ok(firstHtml.includes('Olgun'));
    assert.ok(firstHtml.includes('×1.08'));
    assert.ok(firstHtml.includes('+%8'));
    assert.ok(firstHtml.includes('Sonraki Seviye: Sv.2 → Sv.3'));
    assert.ok(firstHtml.includes(`${getAnimalUpgradeCost(AnimalId.MANISA_CHICKEN, 2)} Altın`));
    assert.ok(firstHtml.includes('data-testid="animal-info-instance-selector"'));
    assert.ok(firstHtml.includes('Seviye Yönet'));

    // #2 (Sv.5) paneli: maksimum seviye ifadesi görünür, yükseltme maliyeti bloğu görünmez
    const maxHtml = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(AnimalInfoModal, {
          selection: { speciesId: AnimalId.MANISA_CHICKEN, instanceId: secondId },
          onSelectInstance: () => {},
          onClose: () => {},
        }),
      ),
    );

    assert.ok(maxHtml.includes('Sv.5 / 5'));
    assert.ok(maxHtml.includes('data-testid="animal-info-max-level"'));
    assert.ok(maxHtml.includes('Maksimum Seviye (Sv.5)'));
    assert.equal(maxHtml.includes('data-testid="animal-info-next-level"'), false);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('AL3. HousingView aynı türden seçilen bireyi vurgular, Sv.2->Sv.3 faydasını gösterir ve Sv.5 için yükseltme butonunu gizler', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage };

  try {
    const now = Date.now();
    let state = createInitialGameState(now - 3600_000 * 2);
    state.gold = 5000;
    state = buyAnimal(state, AnimalId.MANISA_CHICKEN, 2, now - 3600_000 * 2).state;

    const firstId = state.animalRoster[AnimalId.MANISA_CHICKEN][0].id;
    const secondId = state.animalRoster[AnimalId.MANISA_CHICKEN][1].id;
    state = upgradeAnimalInstance(state, AnimalId.MANISA_CHICKEN, firstId, now).state; // Sv.2
    for (let i = 0; i < 4; i++) {
      state = upgradeAnimalInstance(state, AnimalId.MANISA_CHICKEN, secondId, now).state; // Sv.5
    }
    saveGameState(state);

    const html = renderToString(
      React.createElement(
        GameProvider,
        null,
        React.createElement(HousingView, {
          previewFocus: {
            speciesId: AnimalId.MANISA_CHICKEN,
            instanceId: firstId,
          },
        }),
      ),
    );

    assert.ok(html.includes('Manisa Tavuğu'));
    assert.ok(html.includes(`data-animal-instance-id="${firstId}"`));
    assert.ok(html.includes('data-highlighted="true"'));
    assert.ok(html.includes('Seçili'));

    // #1 (Sv.2): Sv.2 -> Sv.3 fayda özeti ve yükseltme butonu görünür
    assert.ok(html.includes(`data-testid="upgrade-benefits-${firstId}"`));
    assert.ok(html.includes('Sv.2 → Sv.3:'));
    assert.ok(html.includes('Verim: +%8'));
    assert.ok(html.includes('Kalite bonusu: +%8'));
    assert.ok(
      html.includes(`Maliyet: ${getAnimalUpgradeCost(AnimalId.MANISA_CHICKEN, 2)} Altın`),
    );
    assert.ok(
      html.includes(`data-testid="upgrade-animal-${AnimalId.MANISA_CHICKEN}-${firstId}"`),
    );

    // #2 (Sv.5): maksimum seviye ifadesi görünür, yükseltme butonu render edilmez
    assert.ok(html.includes(`data-testid="max-level-label-${secondId}"`));
    assert.ok(html.includes('Maksimum Seviye (Sv.5)'));
    assert.equal(
      html.includes(`data-testid="upgrade-animal-${AnimalId.MANISA_CHICKEN}-${secondId}"`),
      false,
    );
    assert.equal(html.includes(`data-testid="upgrade-benefits-${secondId}"`), false);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
