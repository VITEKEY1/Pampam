import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Coins,
  Home,
  Lock,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { GOLD_PACKAGE_CATALOG, GOLD_SHOP_BILLING_ENABLED } from '../economy/goldShop';
import { AdArtifactId, GoldShopTab, TabId } from '../types/game';
import { AdArtifactThumbnail } from './FarmArtifactVisuals';
import { CoinMedallion } from './farmTheme';

interface GoldShopModalProps {
  open?: boolean;
  initialTab?: GoldShopTab;
  onClose?: () => void;
}

interface ShortfallAlertState {
  artifactId: AdArtifactId;
  houseName: string;
  missingGold: number;
  message: string;
}

export const GoldShopModal: React.FC<GoldShopModalProps> = ({
  open: openProp,
  initialTab,
  onClose: onCloseProp,
}) => {
  const {
    state,
    goldShopOpen,
    goldShopTab,
    setGoldShopTab,
    closeGoldShop,
    adArtifacts,
    equippedAdEstate,
    buyHouse,
    equipAdArtifact,
    unequipAdArtifact,
    themeMode,
    setActiveTab,
    animalQuotaStatus,
    goldSupportPrompt,
    openGoldSupportModal,
  } = useGame();

  const isControlled = typeof openProp === 'boolean';
  const isOpen = isControlled ? openProp : goldShopOpen;
  const [localTab, setLocalTab] = useState<GoldShopTab>(initialTab ?? 'packages');
  const activeShopTab = isControlled ? localTab : goldShopTab;
  const [shortfallAlert, setShortfallAlert] = useState<ShortfallAlertState | null>(null);

  useEffect(() => {
    if (initialTab) {
      setLocalTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!isOpen) {
      setShortfallAlert(null);
    }
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setShortfallAlert(null);
    if (onCloseProp) {
      onCloseProp();
    } else {
      closeGoldShop();
    }
  }, [closeGoldShop, onCloseProp]);

  const handleSwitchTab = (tab: GoldShopTab) => {
    if (tab === 'packages') {
      setShortfallAlert(null);
    }
    if (isControlled) {
      setLocalTab(tab);
    } else {
      setGoldShopTab(tab);
    }
  };

  const isGoldSupportOpen = Boolean(goldSupportPrompt);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      const hasRemainingDialog = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]'),
      );
      document.body.style.overflow = hasRemainingDialog
        ? 'hidden'
        : prevOverflow === 'hidden'
          ? ''
          : prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || isGoldSupportOpen || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isGoldSupportOpen, handleClose]);

  if (!isOpen) return null;

  const unlockedCount = adArtifacts.filter((item) => item.unlocked).length;

  const handleBuyHouse = (artifactId: AdArtifactId, houseName: string, priceGold: number) => {
    const res = buyHouse(artifactId, { suppressShortfallToast: !GOLD_SHOP_BILLING_ENABLED });
    if (!res.ok && typeof res.missingGold === 'number' && res.missingGold > 0) {
      if (!GOLD_SHOP_BILLING_ENABLED) {
        setShortfallAlert(null);
        openGoldSupportModal({
          actionTitle: `${houseName} Satın Al`,
          requiredGold: priceGold,
          source: 'gold_shop',
        });
      } else {
        setShortfallAlert({
          artifactId,
          houseName,
          missingGold: res.missingGold,
          message: res.message,
        });
      }
    } else if (res.ok) {
      setShortfallAlert(null);
    }
  };

  const handleViewOnFarm = () => {
    setActiveTab(TabId.HOME);
    handleClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 pb-safe"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gold-shop-modal-title"
      data-testid="gold-shop-modal"
      onClick={handleClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[92dvh] game-panel rounded-t-3xl sm:rounded-3xl border-b-0 sm:border-b-2 flex flex-col overflow-hidden shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Sticky Header with Always-Visible Gold Balance & 2-Tab Navigation */}
        <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-[#E5ECD9] bg-[#FAFBF7] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] border border-[#DFAF3E] flex items-center justify-center shrink-0 text-[#8A5600]">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="gold-shop-modal-title"
                  className="font-display text-base sm:text-lg font-bold text-[#1B2A1E] truncate"
                >
                  Altın Mağazası
                </h2>
                <p className="text-[11px] font-medium text-[#5A6B5C] truncate">
                  Altın paketleri ve çiftlik evleri
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                data-testid="gold-shop-balance"
                className="game-coin-badge flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl"
                aria-label={`Mevcut Altın Bakiyesi: ${state.gold}`}
              >
                <CoinMedallion className="w-4 h-4 shrink-0" />
                <span className="font-mono text-xs sm:text-sm font-bold text-[#6F4300] tabular-nums whitespace-nowrap">
                  {state.gold.toLocaleString('tr-TR')}
                </span>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Altın Mağazasını kapat"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-[#D7E0CB] bg-white hover:bg-[#EFF5EB] text-[#4F6151] hover:text-[#1B2A1E] flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 2-Tab Selector */}
          <div
            role="tablist"
            aria-label="Altın Mağazası Sekmeleri"
            className="grid grid-cols-2 gap-1.5 p-1 game-tab-tray rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeShopTab === 'packages'}
              data-testid="gold-shop-tab-packages"
              onClick={() => handleSwitchTab('packages')}
              className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeShopTab === 'packages'
                  ? 'bg-[#FFFDF8] text-[#1F7A4C] shadow-xs'
                  : 'text-[#4F6151] hover:text-[#1B2A1E]'
              }`}
            >
              <Coins className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Altın Paketleri</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeShopTab === 'houses'}
              data-testid="gold-shop-tab-houses"
              onClick={() => handleSwitchTab('houses')}
              className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeShopTab === 'houses'
                  ? 'bg-[#FFFDF8] text-[#1F7A4C] shadow-xs'
                  : 'text-[#4F6151] hover:text-[#1B2A1E]'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{`Çiftlik Evleri (${unlockedCount}/${adArtifacts.length})`}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {activeShopTab === 'packages' ? (
            <div className="space-y-4" data-testid="gold-shop-packages-panel">
              {/* Billing Preview Info Notice */}
              <div className="rounded-2xl border border-[#DFAF3E] bg-gradient-to-r from-[#FFFDF7] to-[#FEF7DF] px-4 py-3 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#FEF3C7] border border-[#EED083] flex items-center justify-center shrink-0 text-[#8A5600]">
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 text-xs leading-relaxed">
                  <p className="font-bold text-[#1B2A1E]">
                    Google Play Altın Paketleri (Yakında)
                  </p>
                  <p className="text-[#5A6B5C] mt-0.5">
                    Gerçek para ile ödeme altyapısı sonraki güncellemede Google Play üzerinden
                    etkinleştirilecektir. Şu an yalnızca paket kataloğunu inceleyebilirsin.
                  </p>
                </div>
              </div>

              {/* 5 Gold Packages Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {GOLD_PACKAGE_CATALOG.map((pkg) => (
                  <article
                    key={pkg.id}
                    data-gold-package={pkg.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                      pkg.highlighted
                        ? 'bg-gradient-to-r from-[#FFFDF7] to-[#FEF7DF] border-[#DFAF3E] shadow-[0_3px_0_0_#E6D9B8]'
                        : 'bg-[#FFFDF8] border-[#D7E0CB] shadow-[0_3px_0_0_#DCE4D2]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-[#1B2A1E] leading-snug">
                            {pkg.name}
                          </h3>
                          <p className="text-xs text-[#5A6B5C] mt-0.5 leading-snug">
                            {pkg.description}
                          </p>
                        </div>
                        {pkg.badgeLabel && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FEF3C7] border border-[#DFAF3E] text-[11px] font-bold text-[#8A5600] whitespace-nowrap shrink-0">
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>{pkg.badgeLabel}</span>
                          </span>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#E5ECD9] bg-[#FAFBF7] px-3 py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CoinMedallion className="w-6 h-6 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-mono text-base sm:text-lg font-bold text-[#6F4300] tabular-nums leading-tight">
                              {`${pkg.totalGold.toLocaleString('tr-TR')} Altın`}
                            </p>
                            <p className="font-mono text-[11px] text-[#5A6B5C] tabular-nums">
                              {`${pkg.baseGold.toLocaleString('tr-TR')} temel + `}
                              <strong className="text-[#1F7A4C]">
                                {`${pkg.bonusGold.toLocaleString('tr-TR')} bonus`}
                              </strong>
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-sm font-bold text-[#1B2A1E] bg-white border border-[#D7E0CB] px-2.5 py-1 rounded-lg tabular-nums whitespace-nowrap shrink-0">
                          {pkg.priceLabel}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!GOLD_SHOP_BILLING_ENABLED}
                      aria-disabled="true"
                      data-testid={`buy-gold-package-${pkg.id}`}
                      className="min-h-[42px] w-full px-4 py-2 rounded-xl border border-[#D7E0CB] bg-[#EFF4EA] text-[#5A6B5C] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-not-allowed opacity-85"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{`Google Play Yakında · ${pkg.priceLabel}`}</span>
                    </button>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4" data-testid="gold-shop-houses-panel">
              {/* Active House Strip */}
              <div className="rounded-2xl border border-[#D7E0CB] bg-[#FAFBF7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#E1F2E7] border border-[#9FD3B1] text-[#1F7A4C] flex items-center justify-center shrink-0">
                    <Home className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <p className="text-[#4F6151] min-w-0 truncate">
                    Aktif Çiftlik Evi:{' '}
                    <strong className="text-[#1B2A1E]">
                      {equippedAdEstate ? equippedAdEstate.name : 'Klasik Çiftlik'}
                    </strong>
                    <span className="text-[#1F7A4C] font-mono font-semibold">
                      {` · Kota: ${animalQuotaStatus.used}/${animalQuotaStatus.quota}`}
                    </span>
                  </p>
                </div>

                {equippedAdEstate ? (
                  <button
                    type="button"
                    onClick={() => unequipAdArtifact('estate')}
                    className="min-h-[34px] px-3 py-1 rounded-xl border border-[#D7E0CB] bg-white hover:bg-[#EFF5EB] text-xs font-semibold text-[#1F7A4C] whitespace-nowrap transition-colors"
                  >
                    Klasik Çiftliğe Dön
                  </button>
                ) : (
                  <span className="font-mono text-[11px] font-semibold text-[#4F6151] tabular-nums">
                    Varsayılan Tema Etkin
                  </span>
                )}
              </div>

              {/* Clickable Insufficient Gold Alert Banner */}
              {shortfallAlert && (
                <button
                  type="button"
                  data-testid="insufficient-gold-banner"
                  onClick={() => handleSwitchTab('packages')}
                  className="w-full text-left rounded-2xl border-2 border-[#E8A09A] bg-[#FDF0EA] px-4 py-3 flex items-center justify-between gap-3 transition-transform active:scale-[0.99]"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle
                      className="w-5 h-5 text-[#B42318] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#B42318]">
                        {shortfallAlert.message}
                      </p>
                      <p className="text-[11px] font-medium text-[#5A6B5C] mt-0.5">
                        Altın Paketleri sekmesine gitmek için bu mesaja dokun.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B42318] whitespace-nowrap shrink-0">
                    <span>Paketler</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </button>
              )}

              <p className="text-xs text-[#5A6B5C] leading-relaxed">
                Çiftlik evlerini ödüllü reklamlarla ücretsiz açmaya devam edebilir veya yeterli
                oyun içi altına sahipsen hemen satın alabilirsin. Açtığın her ev çiftliğine kalıcı
                hayvan kotası kazandırır.
              </p>

              {/* All 10 Farm Houses Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {adArtifacts.map((item) => {
                  const {
                    definition,
                    unlocked,
                    purchasedWithGold,
                    equipped,
                    progress,
                    remaining,
                    percent,
                  } = item;
                  const canAfford = state.gold >= definition.priceGold;
                  const missingGold = Math.max(0, definition.priceGold - state.gold);

                  return (
                    <article
                      key={definition.id}
                      data-shop-house-card={definition.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                        equipped
                          ? 'bg-[#EEF8F1] border-[#9FD3B1] shadow-[0_3px_0_0_#CCE4D4]'
                          : unlocked
                            ? 'bg-[#FFFDF8] border-[#D7E0CB] shadow-[0_3px_0_0_#DCE4D2]'
                            : 'bg-[#F8F9F4] border-[#D7E0CB]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <AdArtifactThumbnail
                            artifactId={definition.id}
                            themeMode={themeMode}
                            alt={definition.name}
                            className={`w-24 h-14 sm:w-28 sm:h-16 ${
                              !unlocked ? 'opacity-75 grayscale-[25%]' : ''
                            }`}
                          />
                          {!unlocked && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-xl bg-black/25 flex items-center justify-center"
                            >
                              <Lock className="w-4 h-4 text-white drop-shadow-xs" />
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm sm:text-base font-bold text-[#1B2A1E] leading-snug">
                              {definition.name}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 ${
                                equipped
                                  ? 'bg-[#E1F2E7] text-[#1F7A4C] border border-[#9FD3B1]'
                                  : unlocked
                                    ? 'bg-[#EEF8F1] text-[#1F7A4C] border border-[#B8DFC6]'
                                    : 'bg-[#EFF4EA] text-[#5A6B5C] border border-[#D7E0CB]'
                              }`}
                            >
                              {equipped ? 'Aktif Ev' : unlocked ? 'Sahip Olundu' : 'Kilitli'}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-[#6F5829] mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span>{definition.architectureRegion}</span>
                            <span className="px-1.5 py-0.5 rounded-md bg-[#E1F2E7] border border-[#9FD3B1] font-mono text-[10px] font-bold text-[#1F7A4C] tabular-nums">
                              {`+${definition.animalQuotaBonus} Hayvan Kotası`}
                            </span>
                          </p>
                          <p className="text-xs text-[#5A6B5C] mt-1 leading-snug">
                            {definition.description}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        {/* Price & Ad Progress Row */}
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className="font-mono font-semibold text-[#4F6151]">
                            {`${progress} / ${definition.requiredAds} reklam`}
                          </span>
                          <span className="game-coin-badge px-2 py-0.5 rounded-lg font-mono text-[11px] font-bold text-[#6F4300] inline-flex items-center gap-1">
                            <CoinMedallion className="w-3.5 h-3.5 shrink-0" />
                            <span>{`${definition.priceGold.toLocaleString('tr-TR')} Altın`}</span>
                          </span>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[#E5ECD9] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ${
                              unlocked ? 'bg-[#1F7A4C]' : 'bg-[#94A88B]'
                            }`}
                            style={{ width: `${unlocked ? 100 : percent}%` }}
                          />
                        </div>

                        {!unlocked && (
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-[#5A6B5C]">
                              {`Ücretsiz için ${remaining} reklam kaldı`}
                            </span>
                            {!canAfford && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!GOLD_SHOP_BILLING_ENABLED) {
                                    openGoldSupportModal({
                                      actionTitle: `${definition.name} Satın Al`,
                                      requiredGold: definition.priceGold,
                                      source: 'gold_shop',
                                    });
                                    return;
                                  }
                                  handleSwitchTab('packages');
                                }}
                                className="font-semibold text-[#B45309] hover:underline whitespace-nowrap tabular-nums"
                              >
                                {`Eksik: ${missingGold.toLocaleString('tr-TR')} Altın`}
                              </button>
                            )}
                          </div>
                        )}

                        {unlocked && (
                          <p className="text-[11px] font-medium text-[#1F7A4C]">
                            {purchasedWithGold && progress < definition.requiredAds
                              ? 'Altınla satın alındı · Kalıcı sahip olundu'
                              : 'Koleksiyonunda kalıcı olarak açık'}
                          </p>
                        )}

                        {/* Actions */}
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                          {!unlocked ? (
                            <button
                              type="button"
                              data-testid={`buy-house-${definition.id}`}
                              onClick={() =>
                                handleBuyHouse(definition.id, definition.name, definition.priceGold)
                              }
                              className={`min-h-[42px] w-full px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all ${
                                canAfford
                                  ? 'game-btn-gold text-white'
                                  : 'border border-[#E5D3A7] bg-[#FEF3C7]/70 hover:bg-[#FEF3C7] text-[#7A4D00]'
                              }`}
                            >
                              <CoinMedallion className="w-4 h-4 shrink-0" />
                              <span>
                                {`Altınla Satın Al · ${definition.priceGold.toLocaleString('tr-TR')} Altın`}
                              </span>
                            </button>
                          ) : equipped ? (
                            <>
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1F7A4C] whitespace-nowrap mr-auto">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Çiftlikte Etkin</span>
                              </span>
                              <button
                                type="button"
                                onClick={handleViewOnFarm}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E1F2E7] hover:bg-[#D2EBD9] text-xs font-semibold text-[#1F7A4C] whitespace-nowrap transition-colors"
                              >
                                Çiftlikte Gör
                              </button>
                              <button
                                type="button"
                                onClick={() => unequipAdArtifact('estate')}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#9FD3B1] bg-white hover:bg-[#EFF5EB] text-xs font-semibold text-[#1F7A4C] whitespace-nowrap"
                              >
                                Klasik Çiftliğe Dön
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              data-testid={`equip-house-${definition.id}`}
                              onClick={() => equipAdArtifact(definition.id)}
                              className="game-btn-green min-h-[40px] w-full px-4 py-2 rounded-xl text-white text-xs font-semibold whitespace-nowrap transition-all"
                            >
                              Evi Seç
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
};
