import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Package,
  Play,
  ScrollText,
  X,
} from 'lucide-react';
import { GoldSupportPrompt, useGame } from '../context/GameContext';
import { formatAdCooldown } from '../economy/rewardedAds';
import { TabId } from '../types/game';
import { CoinMedallion } from './farmTheme';

interface InsufficientGoldModalProps {
  previewPrompt?: GoldSupportPrompt | null;
}

export const InsufficientGoldModal: React.FC<InsufficientGoldModalProps> = ({
  previewPrompt,
}) => {
  const {
    state,
    goldSupportPrompt,
    closeGoldSupportModal,
    navigateFromGoldSupport,
    rewardedAdStatus,
    adAvailability,
    adBusy,
    watchRewardedAd,
  } = useGame();

  const activePrompt = previewPrompt !== undefined ? previewPrompt : goldSupportPrompt;
  const isOpen = Boolean(activePrompt);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (!adBusy) {
          closeGoldSupportModal();
        }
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
  }, [isOpen, adBusy, closeGoldSupportModal]);

  if (!activePrompt) {
    return null;
  }

  const requiredGold = Math.max(0, Math.ceil(activePrompt.requiredGold));
  const currentGold = Math.max(0, Math.floor(state.gold));
  const missingGold = Math.max(0, requiredGold - currentGold);
  const hasEnoughGoldNow = missingGold === 0;

  const {
    remainingDaily,
    maxDaily,
    cooldownRemainingSeconds,
    nextRewardGold,
    farmerLevel,
    canWatch,
    blockReason,
  } = rewardedAdStatus;

  const isAdActionReady = adAvailability.ready && canWatch;
  const canCoverFullShortfall = missingGold > 0 && nextRewardGold >= missingGold;

  let unavailableTitle = 'Reklam Desteği Şu Anda Kullanılamıyor';
  let unavailableDetail = adAvailability.reason || 'Reklam şu anda hazır değil.';

  if (blockReason === 'daily_limit') {
    unavailableTitle = 'Günlük Reklam Hakkı Doldu';
    unavailableDetail = "Bugünkü 3 ödüllü reklam hakkın kullanıldı. Yarın 00:00'da yenilenir.";
  } else if (blockReason === 'cooldown') {
    unavailableTitle = 'Reklam Bekleme Süresi';
    unavailableDetail = `Sonraki ödüllü reklam için ${formatAdCooldown(cooldownRemainingSeconds)} kaldı.`;
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-[55] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 pb-safe"
      role="dialog"
      aria-modal="true"
      aria-labelledby="insufficient-gold-modal-title"
      data-testid="insufficient-gold-modal"
      onClick={() => {
        if (!adBusy) {
          closeGoldSupportModal();
        }
      }}
    >
      <div
        className="w-full sm:max-w-md max-h-[90dvh] game-panel rounded-t-3xl sm:rounded-3xl border-b-0 sm:border-b-2 flex flex-col overflow-hidden shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#C8B58D] rounded-full mx-auto mt-2.5 sm:hidden shrink-0" aria-hidden="true" />

        {/* Header */}
        <div className="px-4 sm:px-5 pt-3 pb-3 border-b border-[#E5ECD9] bg-[#FAFBF7] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                hasEnoughGoldNow
                  ? 'bg-[#E1F2E7] border-[#9FD3B1] text-[#1F7A4C]'
                  : 'bg-[#FEF3C7] border-[#DFAF3E] text-[#8A5600]'
              }`}
            >
              {hasEnoughGoldNow ? (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="insufficient-gold-modal-title"
                className="font-display text-base sm:text-lg font-bold text-[#1B2A1E] leading-snug"
              >
                {hasEnoughGoldNow ? 'Altın Yeterli!' : 'Altın Yetersiz'}
              </h2>
              <p
                data-testid="insufficient-gold-action-title"
                className="text-xs font-medium text-[#5A6B5C] truncate"
              >
                {activePrompt.actionTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!adBusy) {
                closeGoldSupportModal();
              }
            }}
            disabled={adBusy}
            aria-label="Kapat"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#D7E0CB] bg-white hover:bg-[#EFF5EB] disabled:opacity-50 text-[#4F6151] hover:text-[#1B2A1E] flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {/* Required / Current / Missing Gold Summary */}
          <div className="rounded-2xl border border-[#DECFA9] bg-[#FAFBF7] p-3.5 grid grid-cols-3 gap-2 text-center">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#5A6B5C]">Gereken</p>
              <p
                data-testid="insufficient-gold-required"
                className="mt-0.5 font-mono text-sm font-bold text-[#1B2A1E] tabular-nums inline-flex items-center justify-center gap-1"
              >
                <CoinMedallion className="w-3.5 h-3.5 shrink-0" />
                <span>{requiredGold.toLocaleString('tr-TR')}</span>
              </p>
            </div>

            <div className="min-w-0 border-x border-[#E5ECD9] px-1">
              <p className="text-[11px] font-medium text-[#5A6B5C]">Mevcut</p>
              <p
                data-testid="insufficient-gold-current"
                className="mt-0.5 font-mono text-sm font-bold text-[#7A4D00] tabular-nums inline-flex items-center justify-center gap-1"
              >
                <CoinMedallion className="w-3.5 h-3.5 shrink-0" />
                <span>{currentGold.toLocaleString('tr-TR')}</span>
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#5A6B5C]">Eksik</p>
              <p
                data-testid="insufficient-gold-missing"
                className={`mt-0.5 font-mono text-sm font-bold tabular-nums inline-flex items-center justify-center gap-1 ${
                  hasEnoughGoldNow ? 'text-[#1F7A4C]' : 'text-[#B42318]'
                }`}
              >
                <CoinMedallion className="w-3.5 h-3.5 shrink-0" />
                <span>{missingGold.toLocaleString('tr-TR')}</span>
              </p>
            </div>
          </div>

          {hasEnoughGoldNow && (
            <div
              data-testid="insufficient-gold-ready-notice"
              className="rounded-2xl border border-[#9FD3B1] bg-[#EEF8F1] px-3.5 py-3 flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[#1F7A4C] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#1B2A1E] leading-relaxed">
                Gereken altına ulaştın! Pencereyi kapatıp işlemini kendin tamamlayabilirsin.
              </p>
            </div>
          )}

          {/* Contextual Rewarded Ad Block */}
          {isAdActionReady ? (
            <div
              data-testid="insufficient-gold-ad-ready"
              className="rounded-2xl border border-[#DFAF3E] bg-gradient-to-r from-[#FFFDF7] to-[#FEF7DF] p-3.5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-xs font-bold text-[#1B2A1E]">
                      İsteğe Bağlı Reklam Desteği
                    </p>
                    {adAvailability.isDevMock && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FEF3C7] border border-[#E6C775] text-[10px] font-semibold text-[#8A5600]">
                        Test Modu
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5A6B5C] mt-0.5 leading-snug">
                    {hasEnoughGoldNow
                      ? `İstersen bütçene +${nextRewardGold.toLocaleString('tr-TR')} Altın (Sv.${farmerLevel}) daha ekleyebilirsin.`
                      : canCoverFullShortfall
                        ? `Tek reklamla +${nextRewardGold.toLocaleString('tr-TR')} Altın kazanıp eksiği tamamen kapatabilirsin.`
                        : `Kısa bir reklam izleyerek eksik altının +${nextRewardGold.toLocaleString('tr-TR')} Altın kısmını kapatabilirsin.`}
                  </p>
                </div>

                <span className="game-coin-badge px-2 py-1 rounded-xl font-mono text-xs font-bold text-[#6F4300] inline-flex items-center gap-1 shrink-0 tabular-nums">
                  <CoinMedallion className="w-3.5 h-3.5 shrink-0" />
                  <span>+{nextRewardGold.toLocaleString('tr-TR')}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A6B5C] tabular-nums">
                <span>
                  Kalan Günlük Hak:{' '}
                  <strong className="font-mono text-[#1B2A1E]">{`${remainingDaily} / ${maxDaily}`}</strong>
                </span>
                <span>Sv.{farmerLevel} Ödülü</span>
              </div>

              <button
                type="button"
                onClick={() => void watchRewardedAd()}
                disabled={adBusy}
                data-testid="insufficient-gold-watch-ad-btn"
                className="game-btn-gold min-h-[44px] w-full px-4 py-2.5 rounded-xl disabled:opacity-65 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>
                  {adBusy
                    ? 'Reklam Oynatılıyor...'
                    : `Reklam İzle (+${nextRewardGold.toLocaleString('tr-TR')} Altın)`}
                </span>
              </button>

              <p className="text-[11px] text-[#5A6B5C] leading-snug">
                Reklam tamamlanmadan kapatılırsa veya yüklenemezse ödül verilmez ve günlük hakkın eksilmez.
              </p>
            </div>
          ) : (
            <div
              data-testid="insufficient-gold-ad-unavailable"
              className="rounded-2xl border border-[#DCE4D5] bg-[#F6F8F1] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#1B2A1E] inline-flex items-center gap-1.5">
                  {blockReason === 'cooldown' ? (
                    <Clock className="w-3.5 h-3.5 text-[#8A5600] shrink-0" aria-hidden="true" />
                  ) : (
                    <Info className="w-3.5 h-3.5 text-[#5A6B5C] shrink-0" aria-hidden="true" />
                  )}
                  <span>{unavailableTitle}</span>
                </p>
                <span className="font-mono text-[11px] font-semibold text-[#4F6151] tabular-nums shrink-0">
                  {`Hak: ${remainingDaily} / ${maxDaily}`}
                </span>
              </div>

              <p className="text-xs text-[#5A6B5C] leading-relaxed">{unavailableDetail}</p>

              <p className="text-[11px] text-[#6F5829] tabular-nums">
                Mevcut seviye reklam ödülü: +{nextRewardGold.toLocaleString('tr-TR')} Altın (Sv.{farmerLevel})
              </p>
            </div>
          )}

          {/* Non-Ad In-Game Gold Alternatives */}
          <div className="space-y-2 pt-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6B5C]">
              Oyun İçi Altın Yolları
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={adBusy}
                data-testid="insufficient-gold-go-warehouse"
                onClick={() => navigateFromGoldSupport(TabId.WAREHOUSE)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DEC8] bg-white hover:bg-[#EFF5EB] disabled:opacity-50 text-xs font-semibold text-[#1B2A1E] inline-flex items-center justify-between gap-2 transition-colors"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Package className="w-4 h-4 text-[#1F7A4C] shrink-0" aria-hidden="true" />
                  <span className="truncate">Depodan Ürün Sat</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#5A6B5C] shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={adBusy}
                data-testid="insufficient-gold-go-quests"
                onClick={() => navigateFromGoldSupport(TabId.QUESTS)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DEC8] bg-white hover:bg-[#EFF5EB] disabled:opacity-50 text-xs font-semibold text-[#1B2A1E] inline-flex items-center justify-between gap-2 transition-colors"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <ScrollText className="w-4 h-4 text-[#8A5600] shrink-0" aria-hidden="true" />
                  <span className="truncate">Günlük Görevler</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#5A6B5C] shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-[#E5ECD9] bg-[#FAFBF7] shrink-0">
          <button
            type="button"
            disabled={adBusy}
            data-testid="insufficient-gold-cancel-btn"
            onClick={closeGoldSupportModal}
            className={`min-h-[44px] w-full px-4 py-2 rounded-xl text-sm font-semibold transition-all disabled:opacity-50 ${
              hasEnoughGoldNow
                ? 'game-btn-green text-white'
                : 'border border-[#D4DEC8] bg-white hover:bg-[#EFF5EB] text-[#1B2A1E]'
            }`}
          >
            {hasEnoughGoldNow ? 'Kapat ve İşleme Dön' : 'Vazgeç'}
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
