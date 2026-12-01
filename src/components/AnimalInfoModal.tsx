import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Crown, Star, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { ANIMAL_CATALOG, HOUSING_CATALOG, PRODUCT_CATALOG } from '../economy/config';
import { getAnimalInstanceProgressionSummary } from '../economy/engine';
import { AnimalId } from '../types/game';
import { AnimalVisual } from './AnimalVisual';
import { CoinMedallion } from './farmTheme';

export interface AnimalInspectionSelection {
  speciesId: AnimalId;
  instanceId: string;
}

interface AnimalInfoModalProps {
  selection: AnimalInspectionSelection | null;
  onSelectInstance: (speciesId: AnimalId, instanceId: string) => void;
  onClose: () => void;
}

function getLevelBadgeStyle(level: number, maxLevel: number): string {
  if (level >= maxLevel) {
    return 'bg-[#FEF3C7] border-[#DFAF3E] text-[#7A4D00]';
  }
  if (level >= 3) {
    return 'bg-[#E1F2E7] border-[#9FD3B1] text-[#1F7A4C]';
  }
  return 'bg-[#F2F5EC] border-[#D2DEC5] text-[#3C5C43]';
}

export const AnimalInfoModal: React.FC<AnimalInfoModalProps> = ({
  selection,
  onSelectInstance,
  onClose,
}) => {
  const { state, metrics, themeMode, navigateToHousing } = useGame();

  const roster = selection ? state.animalRoster[selection.speciesId] || [] : [];
  const selectedIndex = selection
    ? roster.findIndex((inst) => inst.id === selection.instanceId)
    : -1;
  const resolvedIndex = selectedIndex >= 0 ? selectedIndex : roster.length > 0 ? 0 : -1;
  const activeInstance = resolvedIndex >= 0 ? roster[resolvedIndex] : null;
  const isOpen = Boolean(selection && activeInstance);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      const hasRemainingDialog = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]'),
      );
      document.body.style.overflow = hasRemainingDialog
        ? 'hidden'
        : prevOverflow === 'hidden'
          ? ''
          : prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!selection || !activeInstance) {
    return null;
  }

  const animal = ANIMAL_CATALOG[selection.speciesId];
  const housing = HOUSING_CATALOG[animal.housingId];
  const product = PRODUCT_CATALOG[animal.productId];
  const summary = getAnimalInstanceProgressionSummary(
    animal.id,
    activeInstance,
    state.lastTickAt,
  );
  const canAffordNext = !summary.isMaxLevel && state.gold >= summary.upgradeCost;

  const handleManageLevel = () => {
    onClose();
    navigateToHousing(animal.housingId, 'barns', {
      speciesId: animal.id,
      instanceId: activeInstance.id,
    });
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[54] bg-black/45 backdrop-blur-[1.5px] flex items-end sm:items-center justify-center p-0 sm:p-4 pb-safe"
      role="dialog"
      aria-modal="true"
      aria-labelledby="animal-info-modal-title"
      data-testid="animal-info-modal"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm max-h-[88dvh] game-panel rounded-t-3xl sm:rounded-3xl border-b-0 sm:border-b-2 flex flex-col overflow-hidden shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="w-10 h-1 bg-[#C8B58D] rounded-full mx-auto mt-2.5 sm:hidden shrink-0"
          aria-hidden="true"
        />

        {/* Header */}
        <div className="px-4 sm:px-5 pt-3 pb-3 border-b border-[#E5ECD9] bg-[#FAFBF7] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AnimalVisual
              animalId={animal.id}
              idleAnimate={metrics.isProducing}
              isProducing={metrics.isProducing}
              isNight={themeMode === 'night'}
              className="w-14 h-14 rounded-2xl border border-[#D2BF97] shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2
                  id="animal-info-modal-title"
                  data-testid="animal-info-species-name"
                  className="font-display text-base font-bold text-[#1B2A1E] leading-tight truncate"
                >
                  {animal.name}
                </h2>
                <span
                  data-testid="animal-info-level-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold tabular-nums whitespace-nowrap ${getLevelBadgeStyle(
                    summary.level,
                    summary.maxLevel,
                  )}`}
                >
                  {summary.isMaxLevel && <Crown className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  <span>{`Sv.${summary.level}/${summary.maxLevel}`}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#5A6B5C]">
                <span className="truncate">{`${housing.name} · ${product.name}`}</span>
              </div>

              <div
                className="flex items-center gap-1"
                aria-label={`Seviye ${summary.level} / ${summary.maxLevel}`}
                data-testid="animal-info-stars"
              >
                {Array.from({ length: summary.maxLevel }, (_, idx) => {
                  const filled = idx < summary.level;
                  return (
                    <Star
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        filled
                          ? 'text-[#D97706] fill-[#F59E0B]'
                          : 'text-[#C8B58D] fill-transparent'
                      }`}
                      aria-hidden="true"
                    />
                  );
                })}
                <span className="ml-1 text-[11px] font-semibold text-[#5A6B5C] tabular-nums">
                  #{resolvedIndex + 1}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#D7E0CB] bg-white hover:bg-[#EFF5EB] text-[#4F6151] hover:text-[#1B2A1E] flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {/* Individual selector when player owns multiple animals of this species */}
          {roster.length > 1 && (
            <div className="space-y-1.5" data-testid="animal-info-instance-selector">
              <p className="text-[11px] font-semibold text-[#5A6B5C]">
                {`Birey Seç (${roster.length} ${animal.name})`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {roster.map((inst, idx) => {
                  const selected = inst.id === activeInstance.id;
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => onSelectInstance(animal.id, inst.id)}
                      data-testid={`animal-info-pick-${inst.id}`}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                        selected
                          ? 'bg-[#1F7A4C] border-[#165B38] text-white shadow-xs'
                          : 'bg-white border-[#D7E0CB] hover:bg-[#EFF5EB] text-[#1B2A1E]'
                      }`}
                    >
                      {`#${idx + 1} · Sv.${inst.level}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Core Stats Grid */}
          <div className="rounded-2xl border border-[#DECFA9] bg-[#FAFBF7] p-3.5 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] text-[#5A6B5C]">Bireysel Seviye</p>
              <p
                data-testid="animal-info-level"
                className="mt-0.5 font-mono text-sm font-bold text-[#1B2A1E] tabular-nums"
              >
                {`Sv.${summary.level} / ${summary.maxLevel}`}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5A6B5C]">Yaşam Evresi</p>
              <p
                data-testid="animal-info-lifestage"
                className="mt-0.5 text-sm font-bold text-[#1B2A1E] tabular-nums truncate"
              >
                {`${summary.lifeStageLabel} · ${summary.ageText}`}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5A6B5C]">Mevcut Verim Çarpanı</p>
              <p
                data-testid="animal-info-yield"
                className="mt-0.5 font-mono text-sm font-bold text-[#1F7A4C] tabular-nums"
              >
                {`×${summary.currentYieldMultiplier.toFixed(2)}`}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5A6B5C]">Mevcut Kalite Bonusu</p>
              <p
                data-testid="animal-info-quality"
                className="mt-0.5 font-mono text-sm font-bold text-[#1F7A4C] tabular-nums"
              >
                {`+%${summary.currentQualityBonusPct}`}
              </p>
            </div>
          </div>

          {/* Next Level Preview or Max Level Banner */}
          {summary.isMaxLevel ? (
            <div
              data-testid="animal-info-max-level"
              className="rounded-2xl border border-[#9FD3B1] bg-[#EEF8F1] p-3.5 flex items-start gap-2.5"
            >
              <CheckCircle2
                className="w-4 h-4 text-[#1F7A4C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#1B2A1E]">
                  {`Maksimum Seviye (Sv.${summary.maxLevel})`}
                </p>
                <p className="text-xs text-[#4F6151] leading-snug">
                  Bu hayvan maksimum seviyeye ulaştı. En yüksek verim ve kalite bonusunu sağlıyor.
                </p>
              </div>
            </div>
          ) : (
            <div
              data-testid="animal-info-next-level"
              className="rounded-2xl border border-[#DFAF3E] bg-[#FFFDF7] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#1B2A1E] tabular-nums">
                  {`Sonraki Seviye: Sv.${summary.level} → Sv.${summary.nextLevel}`}
                </p>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#7A4D00] tabular-nums">
                  <CoinMedallion className="w-3.5 h-3.5 shrink-0" />
                  <span>{`${summary.upgradeCost.toLocaleString('tr-TR')} Altın`}</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-[#E5ECD9] bg-[#FAFBF7] px-2.5 py-2">
                  <p className="text-[11px] text-[#5A6B5C]">Kazanılacak Verim</p>
                  <p className="mt-0.5 font-mono font-bold text-[#1F7A4C] tabular-nums">
                    {`+%${summary.yieldGainPct} (×${summary.nextYieldMultiplier?.toFixed(2)})`}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E5ECD9] bg-[#FAFBF7] px-2.5 py-2">
                  <p className="text-[11px] text-[#5A6B5C]">Kazanılacak Kalite</p>
                  <p className="mt-0.5 font-mono font-bold text-[#1F7A4C] tabular-nums">
                    {`+%${summary.qualityGainPct} (+%${summary.nextQualityBonusPct})`}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-[#5A6B5C] tabular-nums">
                {canAffordNext
                  ? `Mevcut altının yeterli (${state.gold.toLocaleString('tr-TR')} Altın).`
                  : `Yükseltme için ${(summary.upgradeCost - state.gold).toLocaleString('tr-TR')} Altın daha gerekiyor.`}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-[#E5ECD9] bg-[#FAFBF7] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4DEC8] bg-white hover:bg-[#EFF5EB] text-sm font-semibold text-[#1B2A1E] transition-colors"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={handleManageLevel}
            data-testid="animal-info-manage-level-btn"
            className="game-btn-green min-h-[44px] flex-1 px-4 py-2 rounded-xl text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all"
          >
            <span>Seviye Yönet</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
};
