window.createComparisonPrint = function createComparisonPrint(container, { formatMoney, formatArea }) {
  const roomLabels = ['1 кімната', '2 кімнати', '3 кімнати'];
  const printTitle = 'Євромісто — порівняння квартир';
  const imageWaitLimit = 1800;
  let printing = false;

  container.classList.add('comparison-print');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function row(section, label, values, className) {
    const line = element('tr', className);
    const heading = element('th', '', label);
    heading.scope = 'row';
    line.append(heading);
    for (const value of values) {
      const cell = element('td');
      cell.append(value);
      line.append(cell);
    }
    section.append(line);
  }

  function asMoney(amount) {
    return Number.isFinite(amount) ? formatMoney(amount) : '—';
  }

  function createSheet(tierLabel, quotes) {
    const header = element('header', 'comparison-print__heading');
    header.append(
      element('p', 'comparison-print__property', 'ЖК «Євромісто» · вул. Щастя'),
      element('h2', '', 'Порівняння квартир'),
      element('p', 'comparison-print__tier', `Комплектація «${tierLabel}»`),
    );

    const table = element('table', 'comparison-print__table');
    table.setAttribute('aria-label', 'Кошториси систем для обраних квартир у євро');
    const columns = element('thead');
    const names = element('tr');
    const columnLabel = element('th', '', 'Квартира');
    columnLabel.scope = 'col';
    names.append(columnLabel);

    const previews = quotes.map(({ apartment }) => {
      const area = formatArea(apartment.area, apartment);
      const column = element('th');
      column.scope = 'col';
      column.append(element('strong', '', area), element('span', '', roomLabels[apartment.rooms - 1]));
      names.append(column);

      const image = element('img', 'comparison-print__plan');
      image.alt = `Креслення квартири ${area}`;
      image.src = apartment.plan || apartment.thumbnail;
      return image;
    });
    columns.append(names);

    const body = element('tbody');
    row(body, 'Планування', previews, 'comparison-print__plans');
    const groupAmounts = quotes.map(({ apartment, amounts }) =>
      new Map(apartment.prices.map(({ name }, index) => [name, amounts[index]])));
    const groups = new Set(groupAmounts.flatMap((amounts) => [...amounts.keys()]));
    for (const group of groups) {
      row(body, group, groupAmounts.map((amounts) => {
        const amount = amounts.get(group);
        return amount === 0 ? 'Поза пакетом' : asMoney(amount);
      }));
    }

    const footer = element('tfoot');
    row(footer, 'Разом', quotes.map(({ total }) => asMoney(total)), 'comparison-print__total');
    const totals = quotes.map(({ total }) => total).filter(Number.isFinite);
    const least = Math.min(...totals);
    if (totals.length > 1 && totals.some((total) => total !== least)) {
      row(footer, 'До найнижчої суми', quotes.map(({ total }) => {
        if (!Number.isFinite(total)) return '—';
        return total === least ? 'Найнижча сума' : `+${formatMoney(total - least)}`;
      }), 'comparison-print__delta');
    }

    table.append(columns, body, footer);
    const notes = element('div', 'comparison-print__notes');
    notes.append(
      element('p', '', 'Суми наведено за розділами вихідних кошторисів Gravity. Кабелізацію та обладнання, яким керує клімат-контроль, оцінюють окремо.'),
      element('p', '', 'Креслення відображено в різному масштабі. Площі вказано в заголовках колонок.'),
    );
    return { nodes: [header, table, notes], previews };
  }

  async function prepareImages(images) {
    let timer;
    const pending = images.map((image) => {
      if (typeof image.decode === 'function') return image.decode().catch(() => {});
      if (image.complete) return Promise.resolve();
      return new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      });
    });
    await Promise.race([
      Promise.all(pending),
      new Promise((resolve) => { timer = setTimeout(resolve, imageWaitLimit); }),
    ]);
    clearTimeout(timer);
  }

  async function print({ tierLabel, quotes }) {
    if (printing || quotes.length < 2 || quotes.length > 3) return false;
    printing = true;
    let previousTitle = null;
    function reset() {
      window.removeEventListener('afterprint', reset);
      document.body.classList.remove('printing-comparison');
      if (previousTitle !== null && document.title === printTitle) document.title = previousTitle;
      container.replaceChildren();
      printing = false;
    }

    try {
      const { nodes, previews } = createSheet(tierLabel, quotes);
      container.replaceChildren(...nodes);
      await prepareImages(previews);
      previousTitle = document.title;
      document.title = printTitle;
      document.body.classList.add('printing-comparison');
      window.addEventListener('afterprint', reset, { once: true });
      window.print();
      return true;
    } catch (error) {
      reset();
      throw error;
    }
  }

  return { print };
};
