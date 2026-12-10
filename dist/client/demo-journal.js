function createDemoJournal(container) {
  const limit = 8;
  const journalTitle = 'Журнал демонстрації';
  const clock = new Intl.DateTimeFormat('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  let lastEntry = null;

  function element(tag, className, text) {
    const item = document.createElement(tag);
    item.className = className;
    if (text) item.textContent = text;
    return item;
  }

  const journal = element('details', 'demo-journal');
  const summary = element('summary', 'demo-journal__summary');
  const title = element('span', 'demo-journal__heading', journalTitle);
  const counter = element('span', 'demo-journal__count');
  counter.setAttribute('aria-hidden', 'true');
  summary.append(title, counter);

  const body = element('div', 'demo-journal__body');
  const empty = element('p', 'demo-journal__empty', 'Спробуйте керування на плані або запустіть демо. Події з’являться тут.');
  const list = element('ol', 'demo-journal__entries');
  list.reversed = true;
  list.tabIndex = 0;
  list.setAttribute('role', 'list');
  list.setAttribute('aria-label', 'Події демонстрації');
  const clear = element('button', 'demo-journal__clear', 'Очистити');
  clear.type = 'button';
  clear.setAttribute('aria-label', 'Очистити журнал демонстрації');
  const status = element('p', 'demo-journal__status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');

  function syncControls() {
    const count = list.childElementCount;
    const noun = count === 1 ? 'подія' : count < 5 ? 'події' : 'подій';
    counter.textContent = String(count);
    summary.setAttribute('aria-label', count ? `${journalTitle}, ${count} ${noun}` : journalTitle);
    counter.hidden = !count;
    list.hidden = !count;
    clear.hidden = !count;
    empty.hidden = Boolean(count);
  }

  function add(entry) {
    const title = typeof entry?.title === 'string' ? entry.title.trim() : '';
    if (!title) return;
    const detail = typeof entry.detail === 'string' ? entry.detail.trim() : '';
    const kind = typeof entry.kind === 'string' && entry.kind ? entry.kind : 'status';
    if (lastEntry?.title === title && lastEntry.detail === detail && lastEntry.kind === kind) return;
    lastEntry = { title, detail, kind };

    const event = element('li', 'demo-journal__entry');
    event.dataset.kind = kind;
    const timestamp = new Date();
    const time = element('time', 'demo-journal__time', clock.format(timestamp));
    time.dateTime = timestamp.toISOString();
    event.append(element('strong', 'demo-journal__event', title), time);
    if (detail) event.append(element('p', 'demo-journal__detail', detail));

    const atTop = list.scrollTop <= 1;
    list.prepend(event);
    if (list.childElementCount > limit) list.lastElementChild.remove();
    if (atTop) list.scrollTop = 0;
    syncControls();
    if (journal.open && entry.announce !== false) status.textContent = detail ? `${title}. ${detail}` : title;
  }

  function reset() {
    if (document.activeElement === clear || document.activeElement === list) {
      summary.focus({ preventScroll: true });
    }
    lastEntry = null;
    list.replaceChildren();
    list.scrollTop = 0;
    status.textContent = '';
    syncControls();
  }

  clear.addEventListener('click', () => {
    reset();
    status.textContent = 'Журнал демонстрації очищено.';
  });
  journal.addEventListener('toggle', () => {
    if (!journal.open) status.textContent = '';
  });

  body.append(empty, list, clear, status);
  journal.append(summary, body);
  container.replaceChildren(journal);
  syncControls();
  return { add, reset };
}
