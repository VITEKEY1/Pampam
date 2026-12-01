import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Crown,
  Gift,
  Sparkles,
  User,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  createInitialFarmerState,
  getRewardForLevel,
} from '../economy/farmerProfile';
import { AdArtifactCollectionSection } from './AdArtifactCollectionSection';
import { ProgressSubNav } from './ProgressSubNav';
import { CoinMedallion } from './farmTheme';

export const FarmerProfileView: React.FC = () => {
  const {
    state,
    farmerProgress,
  } = useGame();

  const farmer = state.farmer || createInitialFarmerState();

  const nextLevel = farmerProgress.level + 1;
  const nextReward = useMemo(() => getRewardForLevel(nextLevel), [nextLevel]);

  const roadmapLevels = useMemo(() => {
    const levels: number[] = [];
    for (let lvl = 2; lvl <= 15; lvl++) {
      levels.push(lvl);
    }
    if (farmerProgress.level >= 15) {
      for (let lvl = 16; lvl <= farmerProgress.level + 3; lvl++) {
        levels.push(lvl);
      }
    }
    return levels;
  }, [farmerProgress.level]);

  return (
    <div className="space-y-6">
      <ProgressSubNav />

      {/* Farmer Profile Overview Card */}
      <section className="game-panel rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-[#FFF4C8] to-[#FDE38F] border border-[#DFAF3E] shadow-[0_3px_0_0_#CE9E30] flex flex-col items-center justify-center shrink-0">
              <User className="w-5 h-5 text-[#8A5600]" aria-hidden="true" />
              <span className="font-mono text-xs font-bold text-[#6F4300] leading-none mt-0.5">
                Sv.{farmerProgress.level}
              </span>
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-[#1B2A1E]">
                Çiftçi Profili
              </h1>
              <p className="mt-0.5 text-sm text-[#5A6B5C]">
                Çiftlik tecrübeni artırarak yeni seviyelere ulaş ve altın ödülleri kazan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0 bg-[#F5F8F0] border border-[#D7E0CB] rounded-2xl px-3.5 py-2.5">
            <div>
              <p className="text-[11px] font-semibold text-[#5A6B5C]">Toplam XP</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#1F7A4C] tabular-nums">
                {farmerProgress.totalXp.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="border-l border-[#D7E0CB] pl-2.5 sm:pl-3">
              <p className="text-[11px] font-semibold text-[#5A6B5C]">Kalan XP</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#8A5600] tabular-nums">
                {farmerProgress.xpRemaining.toLocaleString('tr-TR')}
              </p>
            </div>
            <div className="border-l border-[#D7E0CB] pl-2.5 sm:pl-3">
              <p className="text-[11px] font-semibold text-[#5A6B5C]">Alınan Ödül</p>
              <p className="font-mono text-base sm:text-lg font-bold text-[#1B2A1E] tabular-nums">
                {farmer.claimedRewards.length}
              </p>
            </div>
          </div>
        </div>

        {/* Horizontal Level Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#4F6151] mb-1.5 tabular-nums">
            <span>
              Seviye {farmerProgress.level} —{' '}
              {farmerProgress.currentLevelXp.toLocaleString('tr-TR')} /{' '}
              {farmerProgress.xpForNextLevel.toLocaleString('tr-TR')} XP
            </span>
            <span className="font-mono text-[#1F7A4C]">%{farmerProgress.percent}</span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#E5ECD9] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1F7A4C] transition-[width] duration-300"
              style={{ width: `${farmerProgress.percent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Next Level Reward Preview Card */}
      <section className="rounded-3xl border border-[#DFAF3E] bg-gradient-to-r from-[#FFFDF7] to-[#FEF7DF] shadow-[0_4px_0_0_#E6D9B8] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-[#FFF6D6] to-[#FDE7A2] border border-[#DFAF3E] text-[#8A5600] flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#8A5600]">
              Bir Sonraki Seviye Ödülü · Seviye {nextLevel}
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1B2A1E]">
              {nextReward.summary}
            </h2>
            <p className="text-xs text-[#5A6B5C] mt-0.5 tabular-nums">
              Seviye {nextLevel} için {farmerProgress.xpRemaining.toLocaleString('tr-TR')} XP kaldı.
              Seviye atlamak altın harcamaz.
            </p>
          </div>
        </div>

        <span className="game-coin-badge font-mono text-xs font-bold text-[#6F4300] px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 tabular-nums">
          <CoinMedallion className="w-4 h-4 shrink-0" />
          <span>+{nextReward.gold.toLocaleString('tr-TR')} Altın</span>
        </span>
      </section>

      {/* Çiftlik Evleri Koleksiyonu */}
      <AdArtifactCollectionSection />

      {/* Level Rewards Roadmap */}
      <section className="game-panel rounded-3xl p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1B2A1E]">
              Seviye Ödülleri Yolculuğu
            </h2>
            <p className="text-xs text-[#5A6B5C]">
              Her seviye atlayışında altın ödülleri otomatik olarak bir kez verilir; 15. seviyeden sonra
              prestij ödülleri sonsuza kadar devam eder.
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-[#C47F08] shrink-0" aria-hidden="true" />
        </div>

        <ul className="divide-y divide-[#EDF2E8]">
          {roadmapLevels.map((lvl) => {
            const reward = getRewardForLevel(lvl);
            const reached = farmerProgress.level >= lvl;
            const claimed = farmer.claimedRewards.includes(lvl);

            return (
              <li
                key={lvl}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-mono text-xs font-bold w-12 text-center py-1 rounded-lg border shrink-0 tabular-nums ${
                      reached
                        ? 'bg-[#E1F2E7] border-[#9FD3B1] text-[#1F7A4C]'
                        : 'bg-[#EFF2EA] border-[#D7E0CB] text-[#5A6B5C]'
                    }`}
                  >
                    Sv.{lvl}
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-[#1B2A1E] truncate">
                    {reward.summary}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  {claimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1F7A4C]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Alındı</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A6B5C]">
                      <Crown className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                      <span>Kilitli</span>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};
