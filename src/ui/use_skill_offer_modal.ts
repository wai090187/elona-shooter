import { useState } from 'react';
import type { PendingSkillOffer } from '../shared/progression';

export function useSkillOfferModal(
  pendingOffers: readonly PendingSkillOffer[],
  onBuy: (offerId: string, optionId: string) => void,
  onDismiss: (offerId: string) => void
) {
  const [selection, setSelection] = useState<{ offerId: string; heroId: string } | null>(null);

  const activeOffer = selection
    ? pendingOffers.find((o) => o.offerId === selection.offerId) ??
      pendingOffers.find((o) => o.heroId === selection.heroId) ??
      null
    : null;

  const activeHeroOfferCount = activeOffer
    ? pendingOffers.filter((o) => o.heroId === activeOffer.heroId).length
    : 0;

  return {
    activeOffer,
    activeHeroOfferCount,
    countForHero: (heroId: string) => pendingOffers.filter((o) => o.heroId === heroId).length,
    openForHero: (heroId: string) => {
      const first = pendingOffers.find((o) => o.heroId === heroId);
      if (first) setSelection({ offerId: first.offerId, heroId });
    },
    closeModal: () => setSelection(null),
    buyOption: onBuy,
    dismissOffer: onDismiss,
  };
}
