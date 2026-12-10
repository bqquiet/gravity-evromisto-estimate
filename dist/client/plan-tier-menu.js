function createPlanTierMenu(mount, { tiers, formatMoney, onChoose }) {
  const gap = 6;
  const inset = 8;
  const maxWidth = 286;
  const minHeight = 56;
  const typeaheadTimeout = 650;
  const visualViewport = window.visualViewport;
  const labelPrefixes = tiers.map((label) => label.toLocaleLowerCase('uk'));
  let selected = 0;
  let active = 0;
  let opened = false;
  let tabbingOut = false;
  let positioningFrame = 0;
  let typed = '';
  let lastTyped = 0;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const trigger = element('button', 'plan-tier-menu__trigger');
  const caption = element('span', 'plan-tier-menu__caption', 'Пакет');
  const current = element('span', 'plan-tier-menu__value', tiers[selected]);
  const chevron = element('span', 'plan-tier-menu__chevron');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  chevron.setAttribute('aria-hidden', 'true');
  trigger.append(caption, current, chevron);

  const list = element('div', 'plan-tier-menu__popup');
  list.id = `${mount.id}-listbox`;
  list.hidden = true;
  list.tabIndex = -1;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Комплектація на плані');
  trigger.setAttribute('aria-controls', list.id);

  const options = tiers.map((label, index) => {
    const row = element('div', 'plan-tier-menu__option');
    const mark = element('span', 'plan-tier-menu__mark');
    const price = element('span', 'plan-tier-menu__price');
    row.id = `${list.id}-${index + 1}`;
    row.setAttribute('role', 'option');
    mark.setAttribute('aria-hidden', 'true');
    row.append(mark, element('span', 'plan-tier-menu__label', label), price);
    row.addEventListener('mousedown', (event) => event.preventDefault());
    row.addEventListener('click', () => {
      if (opened) choose(index);
    });
    list.append(row);
    return { row, price };
  });

  mount.classList.add('plan-tier-menu');
  mount.replaceChildren(trigger, list);

  function close(returnFocus = list.contains(document.activeElement)) {
    if (!opened) return;
    opened = false;
    tabbingOut = false;
    typed = '';
    cancelAnimationFrame(positioningFrame);
    positioningFrame = 0;
    trigger.setAttribute('aria-expanded', 'false');
    list.removeAttribute('aria-activedescendant');
    if (returnFocus) trigger.focus({ preventScroll: true });
    list.hidden = true;
  }

  function positionList(revealAnchor = false) {
    const anchor = trigger.getBoundingClientRect();
    const viewer = mount.closest('.viewer')?.getBoundingClientRect();
    const dialog = mount.closest('dialog[open]');
    const dialogBounds = dialog?.getBoundingClientRect();
    const dialogBar = dialog?.querySelector('.plan-dialog__bar')?.getBoundingClientRect();
    const siteHeader = document.querySelector('.site-header')?.getBoundingClientRect();
    const visibleLeft = visualViewport?.offsetLeft ?? 0;
    const visibleTop = visualViewport?.offsetTop ?? 0;
    const visibleRight = visibleLeft + (visualViewport?.width ?? window.innerWidth);
    const visibleBottom = visibleTop + (visualViewport?.height ?? window.innerHeight);
    const left = Math.max(visibleLeft, viewer?.left ?? visibleLeft) + inset;
    const right = Math.min(visibleRight, viewer?.right ?? visibleRight) - inset;
    const obstruction = dialogBar?.bottom ?? dialogBounds?.top ?? siteHeader?.bottom ?? 0;
    const top = Math.max(visibleTop, obstruction) + inset;
    const bottom = Math.min(visibleBottom, dialogBounds?.bottom ?? visibleBottom) - inset;
    const below = Math.max(0, bottom - anchor.bottom - gap);
    const above = Math.max(0, anchor.top - top - gap);
    const anchorVisible = anchor.bottom > top && anchor.top < bottom
      && anchor.right > left && anchor.left < right;
    const fits = anchorVisible && right > left && Math.max(above, below) >= minHeight;
    if (!fits && revealAnchor) {
      trigger.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      positionList();
      return;
    }
    if (!fits) {
      close();
      return;
    }

    const width = Math.min(maxWidth, right - left);
    list.style.width = `${width}px`;
    list.style.left = `${Math.max(left, Math.min(anchor.right - width, right - width))}px`;
    const contentHeight = list.scrollHeight + 2;
    const opensAbove = below < contentHeight && above > below;
    const height = Math.min(contentHeight, opensAbove ? above : below);
    list.style.maxHeight = `${height}px`;
    list.style.top = `${opensAbove ? anchor.top - height - gap : anchor.bottom + gap}px`;
    list.classList.toggle('opens-above', opensAbove);
    revealActiveRow();
  }

  function queuePosition() {
    if (!opened || positioningFrame) return;
    positioningFrame = requestAnimationFrame(() => {
      positioningFrame = 0;
      positionList();
    });
  }

  function revealActiveRow() {
    const { row } = options[active];
    const start = row.offsetTop;
    const end = start + row.offsetHeight;
    if (start < list.scrollTop) list.scrollTop = start;
    else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
  }

  function setActive(index) {
    active = index;
    options.forEach(({ row }, optionIndex) => row.classList.toggle('is-active', optionIndex === index));
    const { row } = options[index];
    list.setAttribute('aria-activedescendant', row.id);
    revealActiveRow();
  }

  function open(index = selected) {
    opened = true;
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    positionList(true);
    if (!opened) return;
    setActive(index);
    list.focus({ preventScroll: true });
  }

  function activateByTyping(key, time) {
    const letter = key.toLocaleLowerCase('uk');
    if (time - lastTyped > typeaheadTimeout) typed = '';
    lastTyped = time;
    typed = typed === letter ? letter : typed + letter;
    const start = typed.length === 1 ? active + 1 : active;
    for (let offset = 0; offset < options.length; offset++) {
      const index = (start + offset) % options.length;
      if (!labelPrefixes[index].startsWith(typed)) continue;
      setActive(index);
      return;
    }
  }

  function choose(index) {
    close(true);
    if (index !== selected) onChoose(index);
  }

  function update(tier, totals) {
    close();
    selected = tier;
    const name = tiers[tier];
    const total = totals[tier];
    current.textContent = name;
    const selectedPrice = Number.isFinite(total) ? formatMoney(total) : '';
    caption.textContent = selectedPrice ? `Пакет · ${selectedPrice}` : 'Пакет';
    trigger.setAttribute('aria-label', `Пакет на плані. ${name}${selectedPrice ? `. ${selectedPrice}` : ''}`);
    options.forEach(({ row, price }, index) => {
      const amount = totals[index];
      price.textContent = Number.isFinite(amount) ? formatMoney(amount) : '—';
      row.setAttribute('aria-selected', String(index === tier));
    });
  }

  trigger.addEventListener('click', () => {
    if (opened) close(true);
    else open();
  });

  trigger.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    open();
  });

  list.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.key === 'Tab') {
      tabbingOut = true;
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    const last = options.length - 1;
    switch (event.key) {
      case 'ArrowDown': setActive(Math.min(active + 1, last)); break;
      case 'ArrowUp': setActive(Math.max(active - 1, 0)); break;
      case 'Home': setActive(0); break;
      case 'End': setActive(last); break;
      case 'Enter':
      case ' ': choose(active); break;
      default:
        if (event.key.length !== 1) return;
        activateByTyping(event.key, event.timeStamp);
    }
    event.preventDefault();
  });

  mount.addEventListener('focusout', (event) => {
    if (tabbingOut || !mount.contains(event.relatedTarget)) close(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!mount.contains(event.target)) close(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) close();
  });
  window.addEventListener('resize', queuePosition);
  window.addEventListener('scroll', (event) => {
    if (event.target !== list) queuePosition();
  }, { capture: true, passive: true });
  visualViewport?.addEventListener('resize', queuePosition);
  visualViewport?.addEventListener('scroll', queuePosition, { passive: true });

  return { update, close };
}
