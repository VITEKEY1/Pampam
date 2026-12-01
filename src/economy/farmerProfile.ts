import {
  FarmerLevelProgress,
  FarmerLevelReward,
  FarmerState,
  FarmerXpActionType,
  FarmGameState,
} from '../types/game';
import { recordGoldTransaction } from './economyStats';

export const FARMER_XP_RATES: Record<FarmerXpActionType, number> = {
  collect_products: 2,
  sell_products: 2,
  complete_daily_quest: 25,
  complete_daily_bonus: 60,
  buy_animal: 15,
  breed_animal: 30,
  upgrade_animal: 20,
  upgrade_building: 35,
  expand_farm: 80,
  craft_deli: 10,
  starter_milestone: 5,
  animal_care: 3,
  farm_milestone: 1,
  deli_order: 1,
};

const CURATED_LEVEL_GOLD: Record<number, { gold: number; summary: string }> = {
  2: { gold: 40, summary: '40 Altın seviye ödülü' },
  3: { gold: 60, summary: '60 Altın seviye ödülü' },
  4: { gold: 75, summary: '75 Altın seviye ödülü' },
  5: { gold: 100, summary: '100 Altın seviye ödülü' },
  6: { gold: 120, summary: '120 Altın seviye ödülü' },
  7: { gold: 140, summary: '140 Altın seviye ödülü' },
  8: { gold: 160, summary: '160 Altın seviye ödülü' },
  9: { gold: 180, summary: '180 Altın çiftlik geliştirme desteği' },
  10: { gold: 220, summary: '220 Altın seviye ödülü' },
  11: { gold: 240, summary: '240 Altın çiftlik geliştirme desteği' },
  12: { gold: 260, summary: '260 Altın seviye ödülü' },
  13: { gold: 280, summary: '280 Altın çiftlik geliştirme desteği' },
  14: { gold: 300, summary: '300 Altın çiftlik geliştirme desteği' },
  15: { gold: 350, summary: '350 Altın seviye ödülü' },
};

const MAX_XP_TX_IDS = 80;

export function getXpRequiredForLevelUp(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(100 + (safeLevel - 1) * 60 + Math.pow(safeLevel - 1, 1.45) * 25);
}

export function computeFarmerLevelProgress(totalXp: number): FarmerLevelProgress {
  const safeTotal = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = safeTotal;
  let needed = getXpRequiredForLevelUp(level);

  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = getXpRequiredForLevelUp(level);
  }

  return {
    level,
    totalXp: safeTotal,
    currentLevelXp: remaining,
    xpForNextLevel: needed,
    xpRemaining: Math.max(0, needed - remaining),
    percent: needed > 0 ? Math.min(100, Math.round((remaining / needed) * 100)) : 0,
  };
}

export function getRewardForLevel(level: number): FarmerLevelReward {
  const safeLevel = Math.max(2, Math.floor(level));
  if (safeLevel <= 15) {
    const curated = CURATED_LEVEL_GOLD[safeLevel] || {
      gold: 50,
      summary: '50 Altın ödülü',
    };
    return {
      level: safeLevel,
      gold: curated.gold,
      summary: curated.summary,
    };
  }

  const prestigeGold = 150 + Math.min(250, (safeLevel - 15) * 15);
  return {
    level: safeLevel,
    gold: prestigeGold,
    summary: `${prestigeGold} Altın ustalık ödülü`,
  };
}

export function createInitialFarmerState(): FarmerState {
  return {
    totalXp: 0,
    level: 1,
    claimedRewards: [],
    recordedXpTxIds: [],
  };
}

export interface GrantFarmerXpInput {
  txId: string;
  actionType: FarmerXpActionType;
  count?: number;
  explicitXp?: number;
  timestamp?: number;
}

export interface GrantFarmerXpResult {
  state: FarmGameState;
  xpAdded: number;
  previousLevel: number;
  newLevel: number;
  unlockedRewards: FarmerLevelReward[];
}

export function grantFarmerXp(
  state: FarmGameState,
  input: GrantFarmerXpInput,
): GrantFarmerXpResult {
  const farmer = state.farmer || createInitialFarmerState();
  const count = Math.max(0, Math.floor(input.count ?? 1));
  const xpAmount =
    input.explicitXp !== undefined
      ? Math.max(0, Math.round(input.explicitXp))
      : Math.max(0, Math.round(FARMER_XP_RATES[input.actionType] * count));

  if (!input.txId || xpAmount <= 0 || farmer.recordedXpTxIds.includes(input.txId)) {
    return {
      state,
      xpAdded: 0,
      previousLevel: farmer.level,
      newLevel: farmer.level,
      unlockedRewards: [],
    };
  }

  const timestamp = input.timestamp ?? Date.now();
  const prevProgress = computeFarmerLevelProgress(farmer.totalXp);
  const nextTotalXp = farmer.totalXp + xpAmount;
  const nextProgress = computeFarmerLevelProgress(nextTotalXp);

  const claimedSet = new Set<number>(farmer.claimedRewards);
  const unlockedRewards: FarmerLevelReward[] = [];
  let bonusGold = 0;

  let workingState = state;

  if (nextProgress.level > 1) {
    for (let lvl = 2; lvl <= nextProgress.level; lvl++) {
      if (claimedSet.has(lvl)) {
        continue;
      }
      claimedSet.add(lvl);
      const reward = getRewardForLevel(lvl);
      unlockedRewards.push(reward);
      bonusGold += reward.gold;

      if (reward.gold > 0) {
        workingState = recordGoldTransaction(workingState, {
          txId: `level-reward:${lvl}`,
          amount: reward.gold,
          category: 'quest_achievement_rewards',
          timestamp,
        });
      }
    }
  }

  const nextGold = workingState.gold + bonusGold;
  const nextFarmer: FarmerState = {
    totalXp: nextTotalXp,
    level: nextProgress.level,
    claimedRewards: Array.from(claimedSet).sort((a, b) => a - b),
    recordedXpTxIds: [...farmer.recordedXpTxIds, input.txId].slice(-MAX_XP_TX_IDS),
  };

  const finalState: FarmGameState = {
    ...workingState,
    gold: nextGold,
    achievementStats: workingState.achievementStats
      ? {
          ...workingState.achievementStats,
          peakGold: Math.max(workingState.achievementStats.peakGold, nextGold),
        }
      : undefined,
    farmer: nextFarmer,
  };

  return {
    state: finalState,
    xpAdded: xpAmount,
    previousLevel: prevProgress.level,
    newLevel: nextProgress.level,
    unlockedRewards,
  };
}
