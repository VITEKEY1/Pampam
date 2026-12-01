import {
  AnimalCatalogItem,
  AnimalId,
  DeliRecipe,
  FarmGameState,
  HousingType,
  ProductId,
  UpgradeId,
} from '../types/game';
import {
  FARM_EXPANSION_TIERS,
  HOUSING_CATALOG,
  PROGRESSION_CONFIG,
  UPGRADE_CATALOG,
} from './config';

export interface RecipeIngredient {
  productId: ProductId;
  amount: number;
}

export function getRecipeIngredients(recipe: DeliRecipe): RecipeIngredient[] {
  if (Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0) {
    return recipe.ingredients;
  }
  return [{ productId: recipe.inputProductId, amount: recipe.inputAmount }];
}

export function isHousingUnlocked(state: FarmGameState, housingId: HousingType): {
  unlocked: boolean;
  minExpansionLevel: number;
  requiredTierName: string;
  upgradeLevel: number;
} {
  const housing = HOUSING_CATALOG[housingId];
  const upgradeDef = UPGRADE_CATALOG[housing.upgradeId];
  const minExpansionLevel = housing.minFarmExpansionLevel ?? upgradeDef.minFarmExpansionLevel ?? 1;
  const expansionLevel = state.farmExpansionLevel || 1;
  const upgradeLevel = state.upgrades[housing.upgradeId] ?? (upgradeDef.startsLocked ? 0 : 1);
  const tier =
    FARM_EXPANSION_TIERS[Math.min(FARM_EXPANSION_TIERS.length - 1, Math.max(0, minExpansionLevel - 1))];

  const landMet = expansionLevel >= minExpansionLevel;
  const facilityBuilt = !upgradeDef.startsLocked || upgradeLevel >= 1;

  return {
    unlocked: landMet && facilityBuilt,
    minExpansionLevel,
    requiredTierName: tier.name,
    upgradeLevel,
  };
}

export function hasPondPolycultureSynergy(state: FarmGameState): boolean {
  return (
    (state.animals[AnimalId.RAINBOW_TROUT] || 0) > 0 &&
    (state.animals[AnimalId.FRESHWATER_CRAYFISH] || 0) > 0
  );
}

export function getSpeciesSpecialBonus(
  state: FarmGameState,
  animal: AnimalCatalogItem,
  premiumShare: number,
): {
  yieldBonusMultiplier: number;
  qualityBonus: number;
  activeSynergyLabels: string[];
} {
  let yieldBonusMultiplier = 1;
  let qualityBonus = 0;
  const activeSynergyLabels: string[] = [];

  // Gölet polikültürü: Gökkuşağı Alabalığı + Tatlı Su Kereviti aynı anda varsa
  if (animal.polycultureGroup === 'pond' && hasPondPolycultureSynergy(state)) {
    yieldBonusMultiplier *= 1.08;
    qualityBonus += 0.06;
    activeSynergyLabels.push('Gölet Polikültürü (+%8 Verim, +%6 Kalite)');
  }

  // Trüf Domuzu: Aktif üretim döngüsünde yapılan bakım başına koku hassasiyeti / kalite bonusu
  if (animal.careQualityBonusPerCare && animal.careQualityBonusPerCare > 0) {
    const cycleCares = Math.min(2, Math.max(0, state.care?.cycleCareCountBySpecies?.[animal.id] || 0));
    if (cycleCares > 0) {
      const careBonus = cycleCares * animal.careQualityBonusPerCare;
      qualityBonus += careBonus;
      activeSynergyLabels.push(`Toprak Kokusu (+%${Math.round(careBonus * 100)} Kalite)`);
    }
  }

  // Dut İpekböceği: Kaliteli yaprak/yem kullanımında koza ipek kalitesi ekstra artar
  if (animal.premiumQualityBoostBonus && animal.premiumQualityBoostBonus > 0 && premiumShare > 0) {
    const boost = animal.premiumQualityBoostBonus * premiumShare;
    qualityBonus += boost;
    activeSynergyLabels.push(`Seçkin Dut Beslemesi (+%${Math.round(boost * 100)} Kalite)`);
  }

  // Genel kalite tavanını koru
  return {
    yieldBonusMultiplier,
    qualityBonus: Math.min(PROGRESSION_CONFIG.maxQualityChance, qualityBonus),
    activeSynergyLabels,
  };
}

export function getFacilityLockedReason(
  upgradeId: UpgradeId,
  farmExpansionLevel: number,
): { locked: boolean; minExpansionLevel: number; requiredTierName: string } {
  const def = UPGRADE_CATALOG[upgradeId];
  const minExpansionLevel = def.minFarmExpansionLevel ?? 1;
  const tier =
    FARM_EXPANSION_TIERS[Math.min(FARM_EXPANSION_TIERS.length - 1, Math.max(0, minExpansionLevel - 1))];
  return {
    locked: farmExpansionLevel < minExpansionLevel,
    minExpansionLevel,
    requiredTierName: tier.name,
  };
}
