function createDevicePackageOffer({ device, currentTier, tiers, totals, formatMoney, onChoose }) {
  const actionFromTier = device.actionFromTier || 0;
  const hasControl = (tier) => tier >= actionFromTier && Boolean(device.notes[tier]);
  const currentPrice = totals[currentTier];
  if (hasControl(currentTier) || !Number.isFinite(currentPrice)) return null;

  const offers = tiers
    .map((name, tier) => ({ name, tier, price: totals[tier] }))
    .filter(({ tier, price }) => hasControl(tier) && Number.isFinite(price))
    .sort((first, second) => (
      Math.abs(first.price - currentPrice) - Math.abs(second.price - currentPrice)
      || first.price - second.price
      || first.tier - second.tier
    ));
  const offer = offers[0];
  if (!offer) return null;

  const button = document.createElement('button');
  button.className = 'device-package-offer';
  button.type = 'button';
  const label = document.createElement('span');
  label.className = 'device-package-offer__label';
  label.textContent = `Перейти до пакета «${offer.name}»`;
  const price = document.createElement('strong');
  price.className = 'device-package-offer__price';
  price.textContent = `Разом ${formatMoney(offer.price)}`;
  button.append(label, price);
  button.addEventListener('click', () => onChoose(offer.tier));
  return button;
}
