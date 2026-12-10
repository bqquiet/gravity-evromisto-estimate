function createSavedConfigurations(mount, { tiers, formatMoney, formatArea, getConfiguration, getHref, onCompare }) {
  const storageKey = 'evromisto.saved-configurations.v1';
  const limit = 6;
  const rows = new Map();
  let persistent = true;
  let hasSavedInTab = false;
  let current = null;
  let saved = [];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(className, text) {
    const node = element('button', className, text);
    node.type = 'button';
    return node;
  }

  function keyOf({ id, tier }) {
    return `${id}/${tier}`;
  }

  function normalizePair(value) {
    if (!value || typeof value !== 'object') return null;
    const id = typeof value.id === 'string' || Number.isInteger(value.id)
      ? String(value.id).trim() : '';
    const tier = typeof value.tier === 'string' && /^\d+$/.test(value.tier.trim())
      ? Number(value.tier) : value.tier;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(id)) return null;
    if (!Number.isInteger(tier) || tier < 0 || tier >= tiers.length) return null;
    return getConfiguration(id, tier) ? { id, tier } : null;
  }

  function parseSaved(raw) {
    let values;
    try {
      values = JSON.parse(raw);
    } catch {
      return [];
    }
    if (!Array.isArray(values)) return [];
    const entries = [];
    const seen = new Set();
    for (const value of values) {
      const entry = normalizePair(value);
      if (!entry) continue;
      const key = keyOf(entry);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push(entry);
      if (entries.length === limit) break;
    }
    return entries;
  }

  function refreshSaved() {
    if (!persistent) return;
    try {
      saved = parseSaved(window.localStorage.getItem(storageKey));
    } catch {
      persistent = false;
    }
  }

  function persist() {
    if (!persistent) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      persistent = false;
    }
  }

  function changeSaved(change) {
    let started = false;
    function apply() {
      if (started) return;
      started = true;
      refreshSaved();
      change();
    }

    if (persistent) {
      try {
        const locks = window.navigator?.locks;
        if (typeof locks?.request === 'function') {
          locks.request(storageKey, apply).catch(apply);
          return;
        }
      } catch {
        // A browser can expose Web Locks while denying access in this context.
      }
    }
    apply();
  }

  const tray = element('div', 'saved-configurations');
  const details = element('details', 'saved-configurations__details');
  const summary = element('summary', 'saved-configurations__summary');
  const title = element('span', 'saved-configurations__heading', 'Збережені варіанти');
  const count = element('span', 'saved-configurations__count');
  count.setAttribute('aria-hidden', 'true');
  summary.append(title, count);

  const body = element('div', 'saved-configurations__body');
  const warning = element('p', 'saved-configurations__warning');
  warning.hidden = true;
  const empty = element('p', 'saved-configurations__empty', 'Збережіть квартиру й пакет, щоб швидко повернутися до цього вибору.');
  const list = element('ul', 'saved-configurations__list');
  list.setAttribute('role', 'list');
  const compare = button('saved-configurations__compare', 'Порівняти квартири');
  const compareTier = element('p', 'saved-configurations__compare-tier');
  const privacy = element('p', 'saved-configurations__privacy');
  const actions = element('div', 'saved-configurations__actions');
  actions.append(compare, compareTier);
  body.append(warning, empty, list, actions, privacy);
  details.append(summary, body);

  const save = button('saved-configurations__save', 'Зберегти вибір');
  const status = element('p', 'saved-configurations__status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  tray.append(save, details, status);
  mount.replaceChildren(tray);

  function announce(message, visible = false) {
    warning.hidden = !visible;
    warning.textContent = visible ? message : '';
    status.textContent = message;
  }

  function makeRow(key) {
    const item = element('li', 'saved-configurations__item');
    const link = element('a', 'saved-configurations__link');
    const price = element('strong', 'saved-configurations__price');
    const remove = button('saved-configurations__remove', 'Видалити');
    item.append(link, price, remove);
    remove.addEventListener('click', () => changeSaved(() => {
      const remaining = saved.filter((entry) => keyOf(entry) !== key);
      const removed = remaining.length !== saved.length;
      if (removed) {
        saved = remaining;
        persist();
      }
      render();
      announce(removed ? 'Збережений вибір видалено.' : 'Вибір уже видалено.');
    }));
    return { item, link, price, remove };
  }

  function apartmentIds() {
    return [...new Set(saved.map(({ id }) => id))];
  }

  function render() {
    const focused = document.activeElement;
    const oldRows = [...list.children];
    const oldFocusIndex = oldRows.findIndex((row) => row.contains(focused));
    const keys = new Set(saved.map(keyOf));
    for (const [key, row] of rows) {
      if (keys.has(key)) continue;
      row.item.remove();
      rows.delete(key);
    }
    saved.forEach(({ id, tier }, index) => {
      const key = keyOf({ id, tier });
      let row = rows.get(key);
      if (!row) {
        row = makeRow(key);
        rows.set(key, row);
      }
      const configuration = getConfiguration(id, tier);
      const label = `${formatArea(configuration.area)} · ${tiers[tier]}`;
      row.link.textContent = label;
      row.link.href = getHref(id, tier);
      row.price.textContent = formatMoney(configuration.total);
      row.remove.setAttribute('aria-label', `Видалити ${label} зі збережених`);
      const before = list.children[index] || null;
      if (row.item !== before) list.insertBefore(row.item, before);
    });

    count.textContent = String(saved.length);
    count.hidden = !saved.length;
    summary.setAttribute('aria-label', saved.length ? `Збережені варіанти. ${saved.length} із ${limit}` : 'Збережені варіанти');
    empty.hidden = Boolean(saved.length);
    list.hidden = !saved.length;
    const ids = apartmentIds();
    actions.hidden = ids.length < 2 || !current;
    compare.textContent = ids.length > 3 ? 'Порівняти 3 останні квартири' : 'Порівняти квартири';
    compareTier.textContent = current ? `Поточний пакет «${tiers[current.tier]}»` : '';
    privacy.textContent = persistent
      ? 'До шести варіантів у цьому браузері.'
      : 'Браузер не зберігає ці варіанти після закриття сторінки.';

    const isSaved = current && keys.has(keyOf(current));
    save.textContent = isSaved ? 'Збережено' : 'Зберегти вибір';
    save.setAttribute('aria-disabled', String(!current || Boolean(isSaved)));
    if (current) {
      save.setAttribute('aria-label', `${save.textContent}. ${formatArea(current.area)} · ${tiers[current.tier]}`);
    } else save.removeAttribute('aria-label');

    if (oldFocusIndex !== -1) {
      if (!list.contains(oldRows[oldFocusIndex])) {
        const next = list.children[Math.min(oldFocusIndex, saved.length - 1)];
        (next?.querySelector('button') || summary).focus();
      } else if (document.activeElement !== focused) focused.focus();
    } else if (actions.hidden && focused === compare) summary.focus();
  }

  save.addEventListener('click', () => {
    if (!current) return;
    const { id, tier } = current;
    const clicked = { id, tier };
    changeSaved(() => {
      if (saved.some((entry) => keyOf(entry) === keyOf(clicked))) {
        render();
        return;
      }
      if (saved.length >= limit) {
        render();
        details.open = true;
        announce('Видаліть один зі збережених варіантів, щоб додати новий.', true);
        return;
      }
      const showFirstSaved = !hasSavedInTab && saved.length === 0;
      saved.unshift(clicked);
      hasSavedInTab = true;
      persist();
      render();
      if (showFirstSaved) details.open = true;
      announce(persistent ? 'Вибір збережено в цьому браузері.' : 'Вибір збережено до закриття сторінки.');
    });
  });

  compare.addEventListener('click', () => {
    const ids = apartmentIds().slice(0, 3);
    if (current && ids.length >= 2) onCompare(ids, current.tier);
  });

  window.addEventListener('storage', (event) => {
    if (!persistent || (event.key !== storageKey && event.key !== null)) return;
    refreshSaved();
    render();
    announce('');
  });

  function update(configuration) {
    const pair = normalizePair(configuration);
    current = pair ? { ...getConfiguration(pair.id, pair.tier), ...configuration, ...pair } : null;
    render();
    announce('');
  }

  refreshSaved();
  render();
  return { update };
}
