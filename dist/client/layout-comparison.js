window.createLayoutComparison = function createLayoutComparison(container, {
  apartments,
  tiers,
  formatMoney,
  formatArea,
  getHref,
  onChange,
  initialIds,
  initialTier,
}) {
  const maxSelections = 3;
  const rooms = ['1 кімната', '2 кімнати', '3 кімнати'];
  const plans = new Map(apartments.map((apartment) => [apartment.id, apartment]));
  const choices = new Map();
  const cards = new Map();
  const defaultTier = Math.min(1, tiers.length - 1);
  let ids = normalizeIds(initialIds ?? apartments.slice(0, 2).map(({ id }) => id));
  let tier = normalizeTier(initialTier, defaultTier);
  let expandByDefault = false;

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function group(label) {
    const fieldset = element('fieldset', 'layout-comparison__group');
    fieldset.append(element('legend', '', label));
    return fieldset;
  }

  function areaLabel(apartment) {
    return formatArea(apartment.area, apartment);
  }

  function normalizeIds(nextIds) {
    return [...new Set(nextIds.filter((id) => plans.has(id)))].slice(0, maxSelections);
  }

  function normalizeTier(nextTier, fallback) {
    return Number.isInteger(nextTier) && nextTier >= 0 && nextTier < tiers.length ? nextTier : fallback;
  }

  function getSelection() {
    return { ids: [...ids], tier };
  }

  function getQuotes() {
    return ids.map((id) => {
      const apartment = plans.get(id);
      const amounts = apartment.prices.map(({ totals }) => totals[tier]);
      const total = amounts.every(Number.isFinite) ? amounts.reduce((sum, value) => sum + value, 0) : null;
      return { id, apartment, amounts, total };
    });
  }

  function setSelection(nextIds, nextTier = tier) {
    ids = normalizeIds(nextIds);
    tier = normalizeTier(nextTier, tier);
    render();
  }

  function choose(nextIds, nextTier) {
    setSelection(nextIds, nextTier);
    onChange?.(getSelection());
  }

  const controls = element('div', 'layout-comparison__controls');
  const apartmentGroup = group('Квартири');
  const options = element('div', 'layout-comparison__options');
  for (const apartment of apartments) {
    const label = element('label', 'layout-comparison__option');
    const input = element('input');
    input.type = 'checkbox';
    input.value = apartment.id;
    const description = element('span', 'layout-comparison__option-copy');
    description.append(
      element('strong', '', areaLabel(apartment)),
      element('span', '', rooms[apartment.rooms - 1]),
    );
    label.append(input, description);
    options.append(label);
    choices.set(apartment.id, { label, input });
    input.addEventListener('change', () => {
      const nextIds = input.checked ? [...ids, apartment.id] : ids.filter((id) => id !== apartment.id);
      choose(nextIds, tier);
    });
  }
  apartmentGroup.append(options);

  const tierGroup = group('Спільна комплектація');
  const tierOptions = element('div', 'layout-comparison__tier-options');
  const tierButtons = tiers.map((label, index) => {
    const button = element('button', 'layout-comparison__tier', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      if (tier !== index) choose(ids, index);
    });
    tierOptions.append(button);
    return button;
  });
  tierGroup.append(tierOptions);
  controls.append(apartmentGroup, tierGroup);

  const status = element('p', 'layout-comparison__status');
  status.setAttribute('role', 'status');
  const expand = element('button', 'layout-comparison__expand', 'Показати суми за системами');
  expand.type = 'button';
  expand.addEventListener('click', () => {
    expandByDefault = !allDetailsExpanded();
    for (const { detail } of cards.values()) detail.open = expandByDefault;
    refreshExpandControl();
  });
  const summary = element('div', 'layout-comparison__summary');
  summary.append(status, expand);
  const results = element('div', 'layout-comparison__results');
  container.classList.add('layout-comparison');
  container.replaceChildren(controls, summary, results);

  function allDetailsExpanded() {
    return cards.size > 0 && [...cards.values()].every(({ detail }) => detail.open);
  }

  function refreshExpandControl() {
    const expanded = allDetailsExpanded();
    expand.hidden = ids.length < 2;
    expand.textContent = expanded ? 'Згорнути суми за системами' : 'Показати суми за системами';
    expand.setAttribute('aria-expanded', String(expanded));
  }

  function makeCard(apartment) {
    const area = areaLabel(apartment);
    const card = element('article', 'layout-comparison__card');
    const heading = element('div', 'layout-comparison__card-heading');
    heading.append(
      element('h3', '', area),
      element('p', '', rooms[apartment.rooms - 1]),
    );

    const preview = element('div', 'layout-comparison__preview');
    const image = element('img');
    image.src = apartment.plan || apartment.thumbnail;
    image.alt = `План квартири ${area}`;
    image.decoding = 'async';
    image.loading = 'lazy';
    image.fetchPriority = 'low';
    image.draggable = false;
    preview.append(image);

    const quote = element('div', 'layout-comparison__quote');
    const total = element('strong', 'layout-comparison__price');
    const delta = element('p', 'layout-comparison__delta');
    quote.append(element('span', 'layout-comparison__quote-label', 'Кошторис систем'), total, delta);

    const detail = element('details', 'layout-comparison__detail');
    detail.open = expandByDefault;
    detail.addEventListener('toggle', refreshExpandControl);
    const rows = element('dl', 'layout-comparison__prices');
    const groupAmounts = apartment.prices.map(({ name }) => {
      const line = element('div');
      const value = element('dd');
      line.append(element('dt', '', name), value);
      rows.append(line);
      return value;
    });
    const detailTitle = element('summary', '', 'За системами');
    detailTitle.setAttribute('aria-label', `За системами, квартира ${area}`);
    detail.append(detailTitle, rows);

    const link = element('a', 'layout-comparison__link', 'Відкрити план');
    link.setAttribute('aria-label', `Відкрити план квартири ${area}`);
    card.append(heading, preview, quote, link, detail);
    return { card, total, delta, groupAmounts, link, detail };
  }

  function render() {
    const focused = document.activeElement;
    let replacementFocus;
    const selected = new Set(ids);
    for (const [id, { label, input }] of choices) {
      input.checked = selected.has(id);
      input.disabled = ids.length === maxSelections && !input.checked;
      label.classList.toggle('is-selected', input.checked);
    }
    tierButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === tier)));

    const count = `Обрано ${ids.length} із ${maxSelections}.`;
    let tip = 'Можна додати ще одну квартиру.';
    if (ids.length < 2) tip = 'Для порівняння оберіть щонайменше дві квартири.';
    else if (ids.length === maxSelections) tip = 'Щоб додати іншу квартиру, зніміть одну позначку.';
    const message = `${count} ${tip}`;
    if (status.textContent !== message) status.textContent = message;
    results.dataset.count = ids.length;

    for (const [id, view] of cards) {
      if (selected.has(id)) continue;
      if (view.card.contains(focused)) {
        const input = choices.get(id).input;
        replacementFocus = input.disabled ? choices.get(ids[0]).input : input;
      }
      view.card.remove();
      cards.delete(id);
    }

    const quotes = getQuotes();
    const available = quotes.map(({ total }) => total).filter(Number.isFinite);
    const low = Math.min(...available);
    const comparable = available.length >= 2;
    const tied = comparable && available.every((total) => total === low);
    let next = results.firstElementChild;

    for (const { id, apartment, amounts, total } of quotes) {
      const view = cards.get(id) ?? makeCard(apartment);
      cards.set(id, view);
      if (view.card !== next) results.insertBefore(view.card, next);
      next = view.card.nextElementSibling;

      view.total.textContent = total === null ? 'Сума не вказана' : formatMoney(total);
      view.link.href = getHref(id, tier, ids);
      view.groupAmounts.forEach((cell, index) => {
        const amount = amounts[index];
        cell.textContent = amount === 0 ? 'Поза пакетом' : Number.isFinite(amount) ? formatMoney(amount) : '—';
      });

      const hasDelta = comparable && total !== null;
      const isLowest = hasDelta && total === low;
      view.delta.hidden = !hasDelta;
      view.delta.classList.toggle('is-lowest', isLowest && !tied);
      if (hasDelta) {
        if (tied) view.delta.textContent = 'Однакова сума';
        else if (isLowest) view.delta.textContent = 'Найнижча сума';
        else view.delta.textContent = `+${formatMoney(total - low)} до найнижчої суми`;
      }
    }
    refreshExpandControl();
    if (focused === expand && expand.hidden) {
      replacementFocus = (choices.get(ids[0]) || choices.values().next().value)?.input;
    }
    if (replacementFocus) replacementFocus.focus();
    else if (results.contains(focused) && document.activeElement !== focused) focused.focus();
  }

  render();
  return { setSelection, getSelection, getQuotes };
};
