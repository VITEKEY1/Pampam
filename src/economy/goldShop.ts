import {
  AdArtifactId,
  FarmGameState,
  GoldPackageDefinition,
  GoldPackageId,
  PurchaseHouseResult,
  TransactionLogItem,
  TransactionType,
} from '../types/game';
import {
  getAdArtifactById,
  reconcileAdCollectionWithTotalWatched,
} from './adCollection';
import { GAME_BALANCE_CONFIG } from './config';
import { recordGoldTransaction } from './economyStats';
import { syncRewardedAdPeriod } from './rewardedAds';

/**
 * Gerçek para (Google Play Billing) altyapısı bu aşamada kapalıdır.
 * Katalog ve UI önizleme amaçlıdır; satın alma doğrulaması sonraki aşamada eklenecektir.
 */
export const GOLD_SHOP_BILLING_ENABLED = false;

export const GOLD_PACKAGE_CATALOG: GoldPackageDefinition[] = [
  {
    id: 'gold_pack_starter',
    name: 'Başlangıç Kesesi',
    description: 'İlk çiftlik yatırımları ve küçük ahır ihtiyaçları için pratik altın paketi.',
    baseGold: 1250,
    bonusGold: 250,
    totalGold: 1500,
    priceTry: 29.99,
    priceLabel: '29,99 TL',
    googlePlayProductId: 'com.neseliciftlik.gold.starter',
  },
  {
    id: 'gold_pack_small',
    name: 'Küçük Altın Sandığı',
    description: 'Yeni hayvan ırkları ve yem stokları için dengeli destek sandığı.',
    baseGold: 3750,
    bonusGold: 750,
    totalGold: 4500,
    priceTry: 69.99,
    priceLabel: '69,99 TL',
    googlePlayProductId: 'com.neseliciftlik.gold.small',
  },
  {
    id: 'gold_pack_medium',
    name: 'Orta Bereket Çuvalı',
    description: 'Tesis büyütme ve köy evi açılışları için oyuncuların en çok tercih ettiği paket.',
    baseGold: 9000,
    bonusGold: 2500,
    totalGold: 11500,
    priceTry: 149.99,
    priceLabel: '149,99 TL',
    badgeLabel: 'Popüler Seçim',
    highlighted: true,
    googlePlayProductId: 'com.neseliciftlik.gold.medium',
  },
  {
    id: 'gold_pack_large',
    name: 'Büyük Çiftlik Kasası',
    description: 'Konak açılışları ve gelişmiş arazi yatırımları için yüksek bonuslu kasa.',
    baseGold: 19500,
    bonusGold: 6500,
    totalGold: 26000,
    priceTry: 289.99,
    priceLabel: '289,99 TL',
    googlePlayProductId: 'com.neseliciftlik.gold.large',
  },
  {
    id: 'gold_pack_royal',
    name: 'Kraliyet Hazine Sandığı',
    description: 'Büyük konak ve saray koleksiyonu için maksimum bonus oranına sahip dev hazine.',
    baseGold: 38000,
    bonusGold: 17000,
    totalGold: 55000,
    priceTry: 499.99,
    priceLabel: '499,99 TL',
    badgeLabel: 'En İyi Değer',
    highlighted: true,
    googlePlayProductId: 'com.neseliciftlik.gold.royal',
  },
];

export const GOLD_PACKAGE_MAP: Record<GoldPackageId, GoldPackageDefinition> =
  GOLD_PACKAGE_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<GoldPackageId, GoldPackageDefinition>,
  );

function appendHistoryItem(
  history: TransactionLogItem[],
  entry: TransactionLogItem,
): TransactionLogItem[] {
  return [entry, ...history].slice(0, GAME_BALANCE_CONFIG.maxHistoryItems);
}

/**
 * Oyun içi altın ile çiftlik evi satın alır.
 * - Reklamla veya altınla zaten sahip olunan bir ev ikinci kez satın alınamaz.
 * - Yetersiz altında bakiye değişmez ve eksik miktar (missingGold) döndürülür.
 * - XP, görev, başarım veya üretim hızı/verimi bonusu vermez; evin kalıcı hayvan kotası bonusunu ekler.
 * - Ekonomi defterine BUY_HOUSE / house_purchases olarak işlenir.
 */
export function purchaseHouseWithGold(
  state: FarmGameState,
  artifactId: AdArtifactId,
  now: number = Date.now(),
): PurchaseHouseResult {
  const def = getAdArtifactById(artifactId);
  if (!def) {
    return {
      state,
      ok: false,
      message: 'Seçilen çiftlik evi bulunamadı.',
    };
  }

  const synced = syncRewardedAdPeriod(state, now);
  const adState = synced.adRewards!;
  const { collection: currentCollection } = reconcileAdCollectionWithTotalWatched(
    adState.collection,
    adState.totalWatched,
    { autoEquipNewlyUnlocked: false },
  );

  if (currentCollection.unlockedIds.includes(def.id)) {
    return {
      state,
      ok: false,
      message: `${def.name} zaten koleksiyonunda açık.`,
    };
  }

  const currentGold = Math.max(0, Math.floor(Number.isFinite(synced.gold) ? synced.gold : 0));
  const priceGold = Math.max(0, Math.floor(def.priceGold));

  if (currentGold < priceGold) {
    const missingGold = priceGold - currentGold;
    return {
      state,
      ok: false,
      missingGold,
      message: `Yetersiz altın! ${def.name} için ${missingGold.toLocaleString('tr-TR')} Altın daha gerekiyor.`,
    };
  }

  const nextPurchasedIds = Array.from(
    new Set([...(currentCollection.purchasedIds ?? []), def.id]),
  );

  const { collection: nextCollection } = reconcileAdCollectionWithTotalWatched(
    {
      ...currentCollection,
      purchasedIds: nextPurchasedIds,
    },
    adState.totalWatched,
    { autoEquipNewlyUnlocked: false },
  );

  const nextGold = currentGold - priceGold;

  let nextState: FarmGameState = {
    ...synced,
    gold: nextGold,
    adRewards: {
      ...adState,
      collection: nextCollection,
    },
    history: appendHistoryItem(synced.history, {
      id: `${now}-house-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      type: TransactionType.BUY_HOUSE,
      title: `Çiftlik Evi Alındı: ${def.name}`,
      detail: `${def.architectureRegion} · Altın Mağazası`,
      goldDelta: -priceGold,
    }),
  };

  nextState = recordGoldTransaction(nextState, {
    txId: `house:${def.id}:${now}`,
    amount: -priceGold,
    category: 'house_purchases',
    timestamp: now,
  });

  return {
    state: nextState,
    ok: true,
    purchasedArtifactId: def.id,
    message: `${def.name} satın alındı! Evi Seç ile çiftliğinde kullanabilirsin.`,
  };
}
