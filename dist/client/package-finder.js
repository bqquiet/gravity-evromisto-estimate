function createPackageFinder(container, { tiers, formatMoney, onChoose }) {
  const preferences = new Set();
  const controls = new Map();
  let features = new Map();
  let totals = [];
  let activeTier;
  let recommendedTier;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  const disclosure = element('details', 'package-finder');
  const summary = element('summary', 'package-finder__summary', 'Підібрати пакет за функціями');
  const body = element('div', 'package-finder__body');
  const field = element('fieldset', 'package-finder__field');
  const options = element('div', 'package-finder__options');
  const clear = element('button', 'package-finder__clear', 'Зняти всі позначки');
  clear.type = 'button';
  clear.hidden = true;
  field.append(element('legend', 'package-finder__legend', 'Потрібні функції'), options, clear);

  const result = element('div', 'package-finder__result');
  const area = element('p', 'package-finder__area');
  const status = element('div', 'package-finder__status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  const choiceLabel = element('span', 'package-finder__best-label', 'Найнижча вартість');
  const resultTitle = element('strong', 'package-finder__result-title');
  const amount = element('strong', 'package-finder__amount');
  const note = element('p', 'package-finder__note');
  status.append(choiceLabel, resultTitle, amount, note);
  const choose = element('button', 'package-finder__choose', 'Обрати пакет');
  choose.type = 'button';
  result.append(area, status, choose, element('p', 'package-finder__source', 'Ціни наведено за підсумками систем у кошторисі. Кабелізацію оцінюють окремо.'));
  body.append(field, result);
  disclosure.append(summary, body);
  container.replaceChildren(disclosure);

  function addFeature({ id, title }) {
    const label = element('label', 'package-finder__feature');
    const checkbox = element('input', 'package-finder__checkbox');
    checkbox.type = 'checkbox';
    checkbox.value = id;
    const caption = element('span', 'package-finder__feature-copy');
    const name = element('span', 'package-finder__feature-title', title);
    const unavailable = element('span', 'package-finder__unavailable', 'Поза всіма пакетами');
    caption.append(name, unavailable);
    label.append(checkbox, caption);
    options.append(label);
    controls.set(id, { label, checkbox, name, unavailable });
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) preferences.add(id);
      else preferences.delete(id);
      render();
    });
  }

  function matchingPackages() {
    if (!preferences.size) return [];
    const required = [...preferences];
    return tiers
      .map((name, index) => ({ name, index, price: totals[index] }))
      .filter(({ index, price }) => Number.isFinite(price) &&
        required.every((id) => features.get(id)?.available[index] === true))
      .sort((first, second) => first.price - second.price || first.index - second.index);
  }

  function render() {
    const focused = document.activeElement;
    let focusRemoved = false;
    for (const [id, item] of controls) {
      const feature = features.get(id);
      const checked = preferences.has(id);
      const hidden = !feature && !checked;
      item.checkbox.checked = checked;
      item.label.hidden = hidden;
      if (hidden && focused === item.checkbox) focusRemoved = true;
      item.unavailable.hidden = Boolean(feature?.available.includes(true));
      if (feature) setText(item.name, feature.title);
    }

    clear.hidden = !preferences.size;
    if (clear.hidden && focused === clear) focusRemoved = true;

    const [best, ...alternatives] = matchingPackages();
    recommendedTier = best?.index;
    result.dataset.state = best ? 'match' : preferences.size ? 'none' : 'empty';
    choose.hidden = !best;
    if (choose.hidden && focused === choose) focusRemoved = true;
    if (focusRemoved) {
      const firstVisible = [...controls.values()].find(({ label }) => !label.hidden);
      (firstVisible?.checkbox || summary).focus();
    }

    choiceLabel.hidden = !best;
    amount.hidden = !best;
    if (!best) {
      setText(resultTitle, preferences.size ? 'Пакета з усіма функціями немає' : 'Позначте потрібні функції');
      setText(amount, '');
      setText(note, preferences.size ? 'Змініть набір функцій або оберіть іншу квартиру.' : '');
      note.hidden = !preferences.size;
      return;
    }

    const selected = best.index === activeTier;
    setText(resultTitle, best.name);
    setText(amount, formatMoney(best.price));
    const otherNames = alternatives.map(({ name }) => `«${name}»`).join(', ');
    const otherLabel = alternatives.length === 1 ? 'Також підходить пакет' : 'Також підходять пакети';
    setText(note, otherNames ? `${otherLabel} ${otherNames}.` : '');
    note.hidden = !otherNames;
    setText(choose, selected ? 'Пакет уже обрано' : 'Обрати пакет');
    choose.setAttribute('aria-disabled', String(selected));
  }

  clear.addEventListener('click', () => {
    preferences.clear();
    render();
  });
  choose.addEventListener('click', () => {
    if (recommendedTier !== undefined && recommendedTier !== activeTier) onChoose(recommendedTier);
  });

  function setApartment(apartment, selectedTier) {
    totals = apartment.totals;
    activeTier = selectedTier;
    features = new Map(apartment.features.map((feature) => [feature.id, feature]));
    for (const feature of features.values()) {
      if (!controls.has(feature.id)) addFeature(feature);
    }
    setText(area, apartment.areaLabel);
    render();
  }

  render();
  return { setApartment };
}
