window.renderPackageComparison = (() => {
  const views = new WeakMap();
  let comparisonId = 0;
  let rowGroupId = 0;

  function element(name, className, text) {
    const node = document.createElement(name);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function createRow(parent, className) {
    const row = element('tr', className);
    const label = element('th');
    label.scope = 'row';
    row.append(label);
    parent.append(row);
    return { row, label, cells: [] };
  }

  function createView(container) {
    const id = `package-comparison-${++comparisonId}`;
    const section = element('section', 'package-comparison');
    const heading = element('h3', 'package-comparison__heading', 'Порівняння пакетів');
    heading.id = `${id}-heading`;
    section.setAttribute('aria-labelledby', heading.id);

    const navigation = element('div', 'package-comparison__navigation');
    navigation.hidden = true;
    const hint = element('p', 'package-comparison__hint', 'Гортайте, щоб побачити всі пакети');
    hint.id = `${id}-hint`;
    const scrollControls = element('div', 'package-comparison__scroll-controls');
    scrollControls.setAttribute('role', 'group');
    scrollControls.setAttribute('aria-label', 'Перегляд колонок');

    const viewport = element('div', 'package-comparison__viewport');
    viewport.id = `${id}-viewport`;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Порівняння вартості пакетів');
    viewport.tabIndex = -1;
    const previous = scrollButton('prev', 'Показати попередню колонку', viewport.id);
    const next = scrollButton('next', 'Показати наступну колонку', viewport.id);
    scrollControls.append(previous, next);
    navigation.append(hint, scrollControls);

    const table = element('table', 'package-comparison__table');
    const header = element('thead');
    const headerRow = element('tr');
    const systemLabel = element('th', '', 'Система');
    systemLabel.scope = 'col';
    headerRow.append(systemLabel);
    header.append(headerRow);
    const footer = element('tfoot');
    const total = createRow(footer, 'package-comparison__total');
    total.label.textContent = 'Загалом';
    table.append(header, footer);
    viewport.append(table);
    const sourceNote = element('p', 'package-comparison__source-note', 'Для деяких пакетів сума рядків відрізняється від підсумку розділу. У таблиці збережено підсумки з PDF.');
    section.append(heading, navigation, viewport, sourceNote);
    container.replaceChildren(section);
    const view = {
      navigation, hint, previous, next, viewport, table, header, systemLabel, headerRow, buttons: [],
      groups: new Map(), total, sourceNote, onChoose: null, onVideo: null,
    };
    headerRow.addEventListener('focusin', (event) => {
      if (event.target.classList.contains('package-comparison__choose')) revealTier(view, event.target);
    });
    previous.addEventListener('click', () => scrollByTier(view, -1));
    next.addEventListener('click', () => scrollByTier(view, 1));
    viewport.addEventListener('scroll', () => syncNavigation(view), { passive: true });
    viewport.addEventListener('keydown', (event) => {
      if (event.target !== viewport || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!direction || navigation.hidden) return;
      event.preventDefault();
      scrollByTier(view, direction);
    });
    let previousWidth;
    new ResizeObserver(() => {
      if (previousWidth !== viewport.clientWidth) {
        previousWidth = viewport.clientWidth;
        revealTier(view, view.buttons[view.selectedTier]?.button);
      }
      syncNavigation(view);
    }).observe(viewport);
    return view;
  }

  function createGroup(name) {
    const header = element('tbody', 'package-comparison__group');
    const parent = createRow(header);
    const details = element('tbody', 'package-comparison__subgroups');
    details.id = `package-comparison-group-${++rowGroupId}`;
    details.hidden = true;
    const text = element('span', '', name);
    const disclosure = element('button', 'package-comparison__disclosure');
    disclosure.type = 'button';
    disclosure.setAttribute('aria-expanded', 'false');
    disclosure.setAttribute('aria-controls', details.id);
    disclosure.append(element('span', '', name));
    parent.label.append(text, disclosure);
    disclosure.addEventListener('click', () => {
      const expanded = details.hidden;
      if (!expanded && details.contains(document.activeElement)) disclosure.focus();
      details.hidden = !expanded;
      disclosure.setAttribute('aria-expanded', String(expanded));
    });
    return { header, parent, details, disclosure, text, rows: [] };
  }

  function createSubgroup(view, parent) {
    const item = createRow(parent);
    const heading = element('span', 'package-comparison__subgroup-label');
    const video = element('button', 'package-comparison__video', 'Відео');
    video.type = 'button';
    item.label.append(heading, video);
    video.addEventListener('click', () => {
      if (!video.hidden) view.onVideo?.(heading.textContent, video);
    });
    return { ...item, heading, video };
  }

  function scrollButton(direction, label, controlledId) {
    const button = element('button', `package-comparison__scroll-button package-comparison__scroll-${direction}`);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', controlledId);
    return button;
  }

  function syncNavigation(view) {
    const { navigation, hint, previous, next, viewport } = view;
    const maximum = viewport.scrollWidth - viewport.clientWidth;
    const canScroll = viewport.clientWidth > 0 && maximum > 1;
    if (!canScroll && viewport.clientWidth && navigation.contains(document.activeElement)) viewport.focus({ preventScroll: true });
    if (view.canScroll !== canScroll) {
      view.canScroll = canScroll;
      navigation.hidden = !canScroll;
      viewport.tabIndex = canScroll ? 0 : -1;
      if (canScroll) viewport.setAttribute('aria-describedby', hint.id);
      else viewport.removeAttribute('aria-describedby');
    }
    previous.setAttribute('aria-disabled', String(!canScroll || viewport.scrollLeft <= 1));
    next.setAttribute('aria-disabled', String(!canScroll || viewport.scrollLeft >= maximum - 1));
  }

  function visibleRange({ viewport, systemLabel }) {
    const viewportStart = viewport.getBoundingClientRect().left + viewport.clientLeft;
    const stickyWidth = getComputedStyle(systemLabel).position === 'sticky'
      ? systemLabel.getBoundingClientRect().width : 0;
    return { start: viewportStart + stickyWidth, end: viewportStart + viewport.clientWidth };
  }

  function scrollByTier(view, direction) {
    const control = direction < 0 ? view.previous : view.next;
    if (control.getAttribute('aria-disabled') === 'true') return;
    const { start } = visibleRange(view);
    const offsets = view.buttons.map(({ cell }) => cell.getBoundingClientRect().left - start);
    const offset = direction < 0 ? offsets.findLast((value) => value < -1) : offsets.find((value) => value > 1);
    const { viewport } = view;
    viewport.scrollLeft = offset === undefined ? (direction < 0 ? 0 : viewport.scrollWidth) : viewport.scrollLeft + offset;
    syncNavigation(view);
  }

  function revealTier(view, button) {
    const { viewport } = view;
    if (!button || !viewport.clientWidth || viewport.scrollWidth <= viewport.clientWidth) return;
    if (document.activeElement && view.headerRow.contains(document.activeElement) && document.activeElement !== button) return;
    const { start, end } = visibleRange(view);
    const edges = button.parentElement.getBoundingClientRect();
    if (edges.left < start - 1) viewport.scrollLeft += edges.left - start;
    else if (edges.right > end + 1) viewport.scrollLeft += edges.right - end;
  }

  function syncItems(items, count, create, remove) {
    while (items.length > count) remove(items.pop());
    while (items.length < count) items.push(create(items.length));
  }

  function setAmount(cell, amount, isSelected, formatMoney) {
    if (!Number.isFinite(amount)) cell.textContent = '—';
    else cell.textContent = amount ? formatMoney(amount) : 'Поза пакетом';
    cell.classList.toggle('is-selected', isSelected);
  }

  return function renderPackageComparison(container, {
    tiers, priceGroups, selectedTier, formatMoney, onChoose, videoLabels = [], onVideo,
  }) {
    let view = views.get(container);
    if (!view) {
      view = createView(container);
      views.set(container, view);
    }
    const movedSelection = view.selectedTier !== selectedTier;
    const focused = document.activeElement;
    const focusedInTable = view.table.contains(focused);
    view.onChoose = onChoose;
    view.onVideo = onVideo;
    view.selectedTier = selectedTier;
    if (tiers.length !== view.buttons.length) view.table.style.setProperty('--comparison-tier-count', tiers.length);

    syncItems(view.buttons, tiers.length, (index) => {
      const cell = element('th');
      cell.scope = 'col';
      const button = element('button', 'package-comparison__choose');
      button.type = 'button';
      button.addEventListener('click', () => view.onChoose(index));
      cell.append(button);
      view.headerRow.append(cell);
      return { cell, button };
    }, ({ cell }) => cell.remove());

    view.buttons.forEach(({ cell, button }, index) => {
      const current = index === selectedTier;
      button.textContent = tiers[index];
      button.setAttribute('aria-pressed', String(current));
      cell.classList.toggle('is-selected', current);
    });

    const groupNames = new Set(priceGroups.map(({ name }) => name));
    for (const [name, group] of view.groups) {
      if (groupNames.has(name)) continue;
      group.header.remove();
      group.details.remove();
      view.groups.delete(name);
    }

    const videos = new Set(videoLabels);
    const packageTotals = tiers.map(() => 0);
    let hasDiscrepancy = false;
    let next = view.header.nextElementSibling;
    for (const { name, totals, rows = [] } of priceGroups) {
      const group = view.groups.get(name) ?? createGroup(name);
      view.groups.set(name, group);
      for (const body of [group.header, group.details]) {
        if (body !== next) view.table.insertBefore(body, next);
        next = body.nextElementSibling;
      }
      group.disclosure.hidden = !rows.length;
      group.text.hidden = rows.length > 0;
      if (!rows.length) {
        group.details.hidden = true;
        group.disclosure.setAttribute('aria-expanded', 'false');
      }
      const parent = group.parent;
      syncItems(parent.cells, tiers.length, () => parent.row.appendChild(element('td')), (cell) => cell.remove());
      parent.cells.forEach((cell, tierIndex) => {
        const amount = totals[tierIndex];
        packageTotals[tierIndex] += Number.isFinite(amount) ? amount : Number.NaN;
        setAmount(cell, amount, tierIndex === selectedTier, formatMoney);
        const entries = rows.map(([, amounts]) => amounts[tierIndex]);
        if (Number.isFinite(amount) && entries.length && entries.every(Number.isFinite)) {
          hasDiscrepancy ||= entries.reduce((sum, value) => sum + value, 0) !== amount;
        }
      });

      syncItems(group.rows, rows.length, () => createSubgroup(view, group.details), ({ row }) => row.remove());
      group.rows.forEach(({ row, heading, video, cells }, rowIndex) => {
        const [label, amounts] = rows[rowIndex];
        heading.textContent = label;
        video.hidden = typeof onVideo !== 'function' || !videos.has(label);
        video.setAttribute('aria-label', `Переглянути відео про «${label}»`);
        syncItems(cells, tiers.length, () => row.appendChild(element('td')), (cell) => cell.remove());
        cells.forEach((cell, tierIndex) => setAmount(cell, amounts[tierIndex], tierIndex === selectedTier, formatMoney));
      });
    }

    syncItems(view.total.cells, tiers.length, () => view.total.row.appendChild(element('td')), (cell) => cell.remove());
    view.total.cells.forEach((cell, index) => setAmount(cell, packageTotals[index], index === selectedTier, formatMoney));
    view.sourceNote.hidden = !hasDiscrepancy;
    const selection = view.buttons[selectedTier]?.button;
    if (focusedInTable) {
      if (!view.table.contains(focused) || focused.closest('[hidden]')) (selection || view.viewport).focus();
      else if (document.activeElement !== focused) focused.focus();
    }
    if (movedSelection) revealTier(view, selection);
    syncNavigation(view);
  };
})();
