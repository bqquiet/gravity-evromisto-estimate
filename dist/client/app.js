const byId = (id) => document.getElementById(id);
const page = document.querySelector('main');
const workspace = byId('workspace');
const workspaceToolbar = document.querySelector('.workspace-toolbar');
const planDialog = byId('plan-dialog');
const drawing = byId('drawing');
const planScroll = byId('plan-scroll');
const planImage = byId('plan-image');
const planOverview = byId('plan-overview');
const planMarks = byId('plan-marks');
const zoomOut = byId('zoom-out');
const zoomIn = byId('zoom-in');
const zoomReset = byId('zoom-reset');
const planUploadShortcut = byId('plan-upload-shortcut');
const planFile = byId('plan-file');
const pdfPreview = byId('pdf-preview');
const apartmentControls = byId('apartment-controls');
const packageControls = byId('package-controls');
const tierControls = byId('tier-controls');
const estimateTotal = byId('estimate-total');
const systemVideos = createSystemVideos();
const originalQuotes = installOriginalQuoteDownload({
  button: byId('download-estimate'), status: byId('estimate-message'),
  smartLink: byId('download-smart-home'), securityLink: byId('download-electric-security'),
});
const displayNumber = new Intl.NumberFormat('uk-UA');
const euro = (amount) => `${displayNumber.format(amount)} €`;
const layouts = ['Однокімнатна', 'Двокімнатна', 'Трикімнатна'];
const roomCounts = ['1 кімната', '2 кімнати', '3 кімнати'];
const tierKeys = ['minimal', 'base', 'extended', 'maximum'];
const wholePlanRoom = 'all';
const planTier = createPlanTierMenu(byId('plan-tier'), { tiers: apartmentData.tiers, formatMoney: euro, onChoose: chooseTier });
const workspaceAnchor = document.createComment('Workspace position');
workspace.before(workspaceAnchor);
const toolbarAnchor = document.createComment('Toolbar position');
workspaceToolbar.before(toolbarAnchor);
const deviceDetail = byId('device-detail');
const detailAnchor = document.createComment('Device detail position');
deviceDetail.before(detailAnchor);
const phoneLayout = matchMedia('(max-width: 680px)');
let detailFromList = false;
const planSystems = [
  { id: 'climate', scope: 'smart', title: 'Клімат-контроль', icon: '≈', members: ['floor', 'ac', 'fan'],
    description: 'Керуйте опаленням, кондиціонуванням і вентиляцією з однієї системи.' },
  { id: 'lighting', scope: 'smart', title: 'Розумне освітлення', icon: '☼', members: ['light', 'rgb'],
    description: 'Вмикайте світло, налаштовуйте яскравість і колір там, де їх підтримує пакет.' },
  { id: 'control', scope: 'smart', title: 'Керування', icon: '▥', members: ['curtain'],
    description: 'Керуйте шторами зі смартфона або за налаштованим сценарієм.' },
  { id: 'alarm', scope: 'security', title: 'Охоронна сигналізація', icon: '⌂', members: ['alarm'],
    description: 'Датчики фіксують події, а сигналізація сповіщає про них.' },
  { id: 'access', scope: 'security', title: 'Відеоспостереження та контроль доступу', icon: '◧', members: ['cameras', 'lock'],
    description: 'Переглядайте зони огляду камер і керуйте електрозамком, якщо їх передбачено в пакеті.' },
  { id: 'engineering', scope: 'security', title: 'Інженерна безпека', icon: '◈', members: ['leak', 'smoke'],
    description: 'Система реагує на дим і воду. У разі протікання вона може автоматично перекрити воду.' },
  { id: 'media', scope: 'security', title: 'Медіа', icon: '▣', members: ['tv'],
    description: 'Керуйте телевізором у тих комплектаціях, де передбачено цю функцію.' },
  { id: 'power', scope: 'security', title: 'Електропостачання', icon: 'ϟ', members: ['power'],
    description: 'Подивіться, де на плані позначено електрощит квартири.' },
];
const videoKeysByTitle = new Map(planSystems.map(({ title, id }) => [title, id]));
videoKeysByTitle.set('Інші функції для будинку', 'other');

function readAddress() {
  const options = new URLSearchParams(location.search);
  const tier = tierKeys.indexOf(options.get('tier'));
  const layer = options.get('layer');
  return {
    apartment: apartments.find(({ id }) => id === options.get('apartment')) || apartments[0],
    tier: tier === -1 ? 1 : tier,
    scope: layer === 'smart' || layer === 'security' ? layer : 'all',
    presentation: options.get('view') === 'showcase' ? 'showcase' : 'dashboard',
    roomId: options.get('room'),
    systemId: options.get('system') || options.get('device'),
  };
}

const { roomId: initialRoom, systemId: initialSystemId, ...initialRoute } = readAddress();
function isRoomRoute(apartment, roomId) {
  return roomId === wholePlanRoom || planRooms[apartment.id].some(({ id }) => id === roomId);
}

function findPlanSystem(scope, id) {
  return planSystems.find((system) => (scope === 'all' || system.scope === scope)
    && (system.id === id || system.members.includes(id)));
}

const initialRoomMode = isRoomRoute(initialRoute.apartment, initialRoom);
const state = {
  ...initialRoute,
  roomMode: initialRoomMode,
  selected: initialRoomMode ? null : findPlanSystem(initialRoute.scope, initialSystemId)?.id ?? null,
  showPlanMarks: true,
  zoom: 1,
  upload: null,
};
let uploadRequest = 0;
let overviewFrame = 0;
let fittedWidth = 0;
let fittedHeight = 0;
let fittedCenter = null;
let previousSearch = location.search;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const feedbackAnimations = new Map();
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  for (const animation of feedbackAnimations.values()) animation.cancel();
  feedbackAnimations.clear();
});
const roomBrowser = createRoomBrowser({
  list: byId('room-list'),
  markers: byId('room-markers'),
  highlight: byId('room-highlight'),
  readout: byId('room-readout'),
  formatArea: (area) => `${displayNumber.format(area)} м²`,
  onSelect: selectRoom,
});

function tag(name, className, content) {
  const element = document.createElement(name);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}

function button(label, className) {
  const element = tag('button', className, label);
  element.type = 'button';
  return element;
}

function cancelFeedback(element) {
  feedbackAnimations.get(element)?.cancel();
  feedbackAnimations.delete(element);
}

function animateFeedback(element, from, duration) {
  cancelFeedback(element);
  if (reducedMotion.matches || !element.animate) return;
  const animation = element.animate([from, { opacity: 1, transform: 'none' }], {
    duration, easing: 'cubic-bezier(.22,.61,.36,1)',
  });
  feedbackAnimations.set(element, animation);
  animation.onfinish = () => {
    if (feedbackAnimations.get(element) === animation) feedbackAnimations.delete(element);
  };
}

function moveNode(node, parent, before = null) {
  if (parent.moveBefore) parent.moveBefore(node, before);
  else parent.insertBefore(node, before);
}

function placeDeviceDetail() {
  const dock = byId('device-dock');
  const hasSystem = Boolean(state.selected && !state.upload && !state.roomMode);
  const nextToList = hasSystem && detailFromList;
  const underPlan = phoneLayout.matches && hasSystem && !detailFromList;
  const adjacentRow = nextToList && !phoneLayout.matches ? byId('row-' + state.selected) : null;
  const target = underPlan ? dock : adjacentRow?.parentNode ?? detailAnchor.parentNode;
  const reference = adjacentRow ? adjacentRow.nextSibling : underPlan || nextToList ? null : detailAnchor.nextSibling;
  if (deviceDetail.parentNode !== target || (deviceDetail !== reference && deviceDetail.nextSibling !== reference)) {
    moveNode(deviceDetail, target, reference);
  }
  deviceDetail.classList.toggle('device-detail--from-list', nextToList);
  dock.hidden = !underPlan;
}

function setPressed(group, field, value) {
  group.querySelectorAll('button').forEach((item) => {
    item.setAttribute('aria-pressed', item.dataset[field] === String(value));
  });
}

function getDevices(scope = state.scope, apartment = state.apartment) {
  if (scope === 'all') return [...getDevices('smart', apartment), ...getDevices('security', apartment)];
  const apartmentDevices = apartmentData.systems[scope].map((device) => ({
    ...device,
    ...apartment.devices[device.id],
  }));
  return [...apartmentDevices, ...getSpecialtyDevices(apartment.id, scope)];
}

function apartmentArea(apartment = state.apartment) {
  return `${displayNumber.format(apartment.area)} м²`;
}

function apartmentName(apartment = state.apartment) {
  return `${layouts[apartment.rooms - 1]} квартира`;
}

function updateAddress(key, value) {
  if (!['http:', 'https:'].includes(location.protocol)) return;
  const url = new URL(location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  history.replaceState(history.state, '', url);
  previousSearch = location.search;
}

function syncSystemAddress() {
  updateAddress('layer', state.roomMode || state.scope === 'all' ? null : state.scope);
  updateAddress('system', state.roomMode ? null : state.selected);
  updateAddress('device', null);
}

function packageTotals(apartment) {
  return apartmentData.tiers.map((_, tier) => apartment.prices.reduce((sum, group) => sum + group.totals[tier], 0));
}

function loadApartment(apartment, roomId) {
  clearUpload();
  state.apartment = apartment;
  state.showPlanMarks = true;
  renderApartment(roomId);
}

function renderApartment(roomId) {
  const { apartment } = state;
  for (const control of apartmentControls.children) {
    const selected = control.dataset.apartment === apartment.id;
    control.setAttribute('aria-checked', String(selected));
    control.tabIndex = selected ? 0 : -1;
  }
  document.title = `${apartmentArea()} · Gravity × Evromisto`;
  byId('intro-selected').textContent = `${apartmentArea()} · ${roomCounts[apartment.rooms - 1]}`;
  byId('available-plan').textContent = `Відкрити план · ${apartmentArea()}`;
  byId('estimate-caption').textContent = `${apartmentName()} · ${apartmentArea()}`;
  byId('estimate-download-area').textContent = apartmentArea();
  roomBrowser.setRooms(planRooms[apartment.id], roomId);
  byId('overview-image').src = apartment.thumbnail;
  renderUpload();
  renderPrices();
  renderDevices();
}

function locate(element, device) {
  element.style.setProperty('--x', `${device.x}%`);
  element.style.setProperty('--y', `${device.y}%`);
}

const markerDirections = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

function spacePlanMarkers() {
  const width = drawing.offsetWidth;
  const height = drawing.offsetHeight;
  if (!width || !height || state.upload || !state.showPlanMarks) return;

  const placed = [];
  const layer = byId(state.roomMode ? 'room-markers' : 'hotspots');
  for (const marker of layer.querySelectorAll('.hotspot')) {
    const x = parseFloat(marker.style.getPropertyValue('--x')) * width / 100;
    const y = parseFloat(marker.style.getPropertyValue('--y')) * height / 100;
    const radius = marker.offsetWidth / 2;
    const limit = Math.max(0, radius - 8);
    const fits = (point) => placed.every((other) => (
      Math.hypot(point.x - other.x, point.y - other.y) >= radius + other.radius + 4
    ));
    const candidate = (point) => ({
      x: Math.min(width - limit, Math.max(limit, point.x)),
      y: Math.min(height - limit, Math.max(limit, point.y)),
    });
    const options = [candidate({ x, y })];
    for (const distance of [15, 24, 34, 46]) {
      for (const [dx, dy] of markerDirections) {
        options.push(candidate({ x: x + dx * distance, y: y + dy * distance }));
      }
    }
    const position = options.find(fits) || options[0];
    placed.push({ ...position, radius });

    const dx = position.x - x;
    const dy = position.y - y;
    const leader = marker.previousElementSibling;
    leader.style.setProperty('--leader-width', `${Math.hypot(dx, dy)}px`);
    leader.style.setProperty('--leader-angle', `${Math.atan2(dy, dx)}rad`);
    marker.style.setProperty('--shift-x', `${dx}px`);
    marker.style.setProperty('--shift-y', `${dy}px`);
  }
}

const effectControls = [
  ['light', 'lighting'], ['floor', 'heat'], ['ac', 'cooling'], ['fan', 'airflow'],
  ['curtain', 'shade'], ['leak', 'water-alert'], ['smoke', 'smoke-alert'], ['alarm', 'armed'],
  ['rgb', 'rgb'], ['cameras', 'camera'], ['lock', 'lock'], ['tv', 'system-point'], ['power', 'system-point'],
];
const stageEffects = Object.fromEntries(effectControls.map(([id, type]) => {
  const element = tag('span', 'plan-effect effect-' + type);
  byId('plan-effects').append(element);
  return [id, element];
}));
const detailCopy = tag('div', 'system-detail-copy');
const detailPreview = tag('div', 'system-detail-preview');
const detailPlanLink = button('Показати на плані', 'button system-detail-plan-link');
deviceDetail.tabIndex = -1;
deviceDetail.replaceChildren(detailCopy, detailPlanLink, detailPreview);

detailPlanLink.addEventListener('click', (event) => {
  setPlanMarks(true);
  const marker = isPlanReady() ? byId('marker-' + state.selected) : null;
  if (marker) revealMarker(state.selected, 'auto', true);
  planScroll.scrollIntoView({ block: 'center', behavior: 'instant' });
  const retry = byId('retry-plan');
  if (!event.detail) (marker ?? (!retry.hidden ? retry : planScroll)).focus({ preventScroll: true });
});

function viewPlanSystems() {
  const devices = new Map(getDevices().map((device) => [device.id, device]));
  const quotes = new Map(state.apartment.prices.flatMap(({ name, totals, rows }) => [[name, totals], ...rows]));
  return planSystems
    .filter(({ scope }) => state.scope === 'all' || state.scope === scope)
    .map((system) => {
      const members = system.members.map((id) => devices.get(id)).filter(Boolean);
      const included = members.filter((device) => device.notes[state.tier]);
      const amount = quotes.get(system.title)?.[state.tier];
      const inPackage = Number.isFinite(amount) ? amount > 0 : Boolean(included.length);
      return { ...system, inPackage, included, anchor: included[0] ?? members[0] };
    });
}

function renderPlanEffects(system = viewPlanSystems().find(({ id }) => id === state.selected)) {
  const showing = !state.upload && !state.roomMode && state.showPlanMarks;
  const active = new Map((showing ? system?.included ?? [] : []).map((device) => [device.id, device]));
  for (const [id, effect] of Object.entries(stageEffects)) {
    const device = active.get(id);
    if (device) locate(effect, device);
    effect.classList.toggle('is-active', Boolean(device));
  }
  stageEffects.light.style.setProperty('--strength', '.84');
  stageEffects.floor.style.setProperty('--strength', '.62');
  stageEffects.ac.style.setProperty('--strength', '.62');
  stageEffects.rgb.style.setProperty('--rgb-color', '#a38de0');
  workspace.classList.toggle('has-plan-alert', active.has('leak') || active.has('smoke'));
  if (state.upload) return;
  const defaultStatus = state.roomMode ? 'Перегляд приміщень' : 'Інтерактивний план';
  const systemStatus = system?.inPackage ? 'На плані' : 'Поза пакетом';
  setViewerIndicator(showing && system ? systemStatus + ' · ' + system.title : defaultStatus);
}

function setViewerIndicator(message) {
  const indicator = byId('viewer-indicator');
  if (indicator.textContent !== message) indicator.textContent = message;
}

function renderSystemDetail(system) {
  const previousSystem = detailCopy.dataset.system;
  const selectedSystem = system?.id ?? '';
  deviceDetail.classList.toggle('device-detail--selected', Boolean(system));
  if (!system) {
    deviceDetail.removeAttribute('role');
    deviceDetail.removeAttribute('aria-labelledby');
    detailCopy.replaceChildren(tag('p', '', 'Оберіть систему на плані або в списку, щоб побачити, як вона працює.'));
  } else {
    const heading = tag('h3', '', system.title);
    heading.id = 'system-detail-title';
    deviceDetail.setAttribute('role', 'group');
    deviceDetail.setAttribute('aria-labelledby', heading.id);
    const description = tag('p', '', system.description);
    const content = [heading, description];
    if (system.included.length) {
      const details = tag('details', 'system-detail-pieces');
      details.open = previousSystem === selectedSystem && Boolean(detailCopy.querySelector('details')?.open);
      const list = tag('ul');
      for (const device of system.included) {
        list.append(tag('li', '', device.name + '. ' + device.notes[state.tier]));
      }
      details.append(tag('summary', '', 'Що входить у цей пакет'), list);
      content.push(details);
    } else if (!system.inPackage) {
      content.push(tag('p', 'system-detail-availability', 'Система поза пакетом «' + apartmentData.tiers[state.tier] + '».'));
    } else {
      content.push(tag('p', 'system-detail-availability', 'Система входить у пакет. Склад і вартість дивіться в кошторисі.'));
    }
    detailCopy.replaceChildren(...content);
  }
  detailCopy.dataset.system = selectedSystem;
  if (selectedSystem !== previousSystem) {
    if (selectedSystem && previousSystem !== undefined) {
      animateFeedback(detailCopy, { transform: 'translateY(4px)' }, 200);
    } else cancelFeedback(detailCopy);
  }
  const key = system && !state.upload && !state.roomMode ? system.id : '';
  if (detailPreview.dataset.video !== key) {
    detailPreview.replaceChildren();
    const preview = key && systemVideos.createPreview(key);
    if (preview) detailPreview.append(preview);
    detailPreview.dataset.video = key;
  }
  detailPreview.hidden = !detailPreview.childElementCount;
}

function activateSystem(id, fromList, keyboard) {
  state.selected = id;
  detailFromList = fromList;
  setPlanMarks(true);
  syncSystemAddress();
  renderPlanSelection(viewPlanSystems());
  revealMarker(id, reducedMotion.matches ? 'auto' : 'smooth');
  if (phoneLayout.matches && keyboard) deviceDetail.focus({ preventScroll: true });
  if (phoneLayout.matches || fromList) {
    byId('system-detail-title')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
}

function renderPlanSelection(systems) {
  const selected = systems.find((item) => item.id === state.selected);
  state.selected = selected?.id ?? null;
  for (const system of systems) {
    const pressed = system === selected;
    for (const prefix of ['marker-', 'row-']) {
      const control = byId(prefix + system.id);
      if (!control) continue;
      control.setAttribute('aria-pressed', String(pressed));
      control.classList.toggle('is-on', pressed && system.inPackage);
    }
  }
  renderSystemDetail(selected);
  renderPlanEffects(selected);
  placeDeviceDetail();
}

function renderDevices() {
  const markers = byId('hotspots');
  const list = byId('devices');
  const systems = viewPlanSystems();
  if (deviceDetail.parentNode === list) moveNode(deviceDetail, detailAnchor.parentNode, detailAnchor.nextSibling);
  markers.replaceChildren();
  list.replaceChildren();
  byId('device-count').textContent = systems.filter((system) => system.inPackage).length + ' із ' + systems.length + ' систем у пакеті';

  for (const system of systems) {
    if (!system.anchor) continue;
    const marker = button(system.icon, 'hotspot');
    const leader = tag('span', 'marker-leader');
    leader.setAttribute('aria-hidden', 'true');
    locate(marker, system.anchor);
    locate(leader, system.anchor);
    marker.title = system.title;
    marker.setAttribute('aria-label', system.inPackage ? system.title : system.title + '. Поза пакетом');
    const row = button('', 'device-row');
    const icon = tag('span', 'device-icon', system.icon);
    icon.setAttribute('aria-hidden', 'true');
    const copy = tag('span', 'system-row-copy');
    copy.append(tag('span', '', system.title));
    if (!system.inPackage) copy.append(tag('small', '', 'Поза пакетом'));
    const indicator = tag('span', 'row-indicator');
    indicator.setAttribute('aria-hidden', 'true');
    row.append(icon, copy, indicator);

    for (const [control, prefix] of [[marker, 'marker'], [row, 'row']]) {
      control.id = prefix + '-' + system.id;
      control.dataset.system = system.id;
      control.setAttribute('aria-controls', deviceDetail.id);
      control.classList.toggle('is-unavailable', !system.inPackage);
    }
    marker.addEventListener('click', (event) => activateSystem(system.id, false, !event.detail));
    row.addEventListener('click', (event) => activateSystem(system.id, true, !event.detail));
    markers.append(leader, marker);
    list.append(row);
  }

  renderPlanSelection(systems);
  spacePlanMarkers();
}

function createPriceDetails(name, rows, open, note) {
  const details = tag('details');
  details.dataset.group = name;
  details.open = open;
  const list = tag('ul');
  for (const [label, amount] of rows) {
    const item = tag('li');
    item.append(tag('span', '', label), tag('strong', '', amount));
    list.append(item);
  }
  details.append(tag('summary', '', name), list);

  const printed = tag('section', 'print-price-group');
  printed.append(tag('h3', '', name), list.cloneNode(true));
  if (note) {
    details.append(tag('p', 'source-difference', note));
    printed.append(tag('p', 'source-difference', note));
  }
  return [details, printed];
}

function renderPrices() {
  const { tiers } = apartmentData;
  const { prices } = state.apartment;
  const totals = packageTotals(state.apartment);
  const cards = byId('estimate-breakdown');
  const distribution = byId('cost-distribution');
  const details = byId('estimate-detail');
  const printed = byId('estimate-print');
  const expanded = details.querySelector('details')?.open ?? false;
  cards.replaceChildren();
  details.replaceChildren();
  printed.replaceChildren();

  const selectedTotal = euro(totals[state.tier]);
  const previousTotal = estimateTotal.textContent;
  if (selectedTotal !== previousTotal) {
    estimateTotal.textContent = selectedTotal;
    if (previousTotal) animateFeedback(estimateTotal, { transform: 'translateY(3px)' }, 210);
  }
  byId('estimate-total-label').textContent = 'Пакет «' + tiers[state.tier] + '» · разом';
  byId('starting-price').textContent = 'Від ' + euro(Math.min(...totals));
  byId('console-caption').textContent = tiers[state.tier] + ' пакет · ' + euro(totals[state.tier]);
  originalQuotes.update(state.apartment.id);
  if (!distribution.childElementCount) distribution.append(...prices.map(() => tag('span')));
  distribution.style.gridTemplateColumns = prices.map((group) => 'minmax(0, ' + group.totals[state.tier] + 'fr)').join(' ');
  tierControls.querySelectorAll('[data-tier-price]').forEach((element, tier) => {
    element.textContent = euro(totals[tier]);
  });

  for (const group of prices) {
    const total = group.totals[state.tier];
    const card = tag('div', 'estimate-card');
    card.classList.toggle('is-outside-package', !total);
    card.append(tag('span', '', group.name), tag('strong', '', total ? euro(total) : 'Поза пакетом'));
    cards.append(card);
    if (!group.rows.length) continue;
    const amounts = group.rows.map(([name, values]) => [name, values[state.tier]]);
    const sum = amounts.reduce((result, [, value]) => result + value, 0);
    const note = sum === total ? '' : 'Підсумок групи наведено за вихідним PDF.';
    const rows = amounts.map(([name, amount]) => [name, amount ? euro(amount) : 'Поза пакетом']);
    printed.append(createPriceDetails(group.name, rows, false, note)[1]);
  }
  const cableRows = cablingEstimates[state.apartment.id].map((amounts, index) => {
    const amount = amounts[state.tier];
    return [cablingCategories[index], amount === null ? '—' : euro(amount)];
  });
  const [cableAccordion, cablePaper] = createPriceDetails('Кабелізація', cableRows, expanded,
    'Кабелізацію розраховують окремо. Тире означає, що в цьому рядку ціну не зазначено.');
  details.append(cableAccordion);
  printed.append(cablePaper);
  setPressed(tierControls, 'tier', state.tier);
  planTier.update(state.tier, totals);
  renderPackageComparison(byId('package-comparison'), {
    tiers,
    priceGroups: prices,
    selectedTier: state.tier,
    formatMoney: euro,
    onChoose: chooseTier,
    videoLabels: [...videoKeysByTitle.keys()],
    onVideo(label, trigger) {
      systemVideos.open(videoKeysByTitle.get(label), trigger);
    },
  });
}

function fitDrawing(recenter = false) {
  if (!isPlanReady()) return;
  const css = getComputedStyle(planScroll);
  fittedWidth = planScroll.clientWidth;
  fittedHeight = planScroll.clientHeight;
  const innerWidth = fittedWidth - 2 * parseFloat(css.paddingLeft);
  const innerHeight = fittedHeight - 2 * parseFloat(css.paddingTop);
  const ratio = planImage.naturalWidth / planImage.naturalHeight;
  const proposed = Math.min(innerWidth, innerHeight * ratio);
  drawing.style.setProperty('--drawing-width', `${Math.max(Math.floor(proposed * state.zoom), 10)}px`);
  spacePlanMarkers();
  if (recenter) {
    planScroll.scrollLeft = (planScroll.scrollWidth - planScroll.clientWidth) / 2;
    planScroll.scrollTop = (planScroll.scrollHeight - planScroll.clientHeight) / 2;
  }
  queuePlanOverview();
}

const boundFraction = (value) => Math.min(1, Math.max(0, value));

function planCenter() {
  if (!isPlanReady() || state.zoom === 1) return null;
  const stage = planScroll.getBoundingClientRect();
  const outline = drawing.getBoundingClientRect();
  return {
    x: boundFraction((stage.left + planScroll.clientWidth / 2 - outline.left) / outline.width),
    y: boundFraction((stage.top + planScroll.clientHeight / 2 - outline.top) / outline.height),
  };
}

function centerPlanAt({ x, y }, behavior = 'auto') {
  const stage = planScroll.getBoundingClientRect();
  const outline = drawing.getBoundingClientRect();
  planScroll.scrollTo({
    left: planScroll.scrollLeft + outline.left + x * outline.width - stage.left - planScroll.clientWidth / 2,
    top: planScroll.scrollTop + outline.top + y * outline.height - stage.top - planScroll.clientHeight / 2,
    behavior,
  });
}

function updatePlanOverview() {
  overviewFrame = 0;
  if (planScroll.clientWidth === fittedWidth && planScroll.clientHeight === fittedHeight) {
    fittedCenter = planCenter();
  }
  const show = state.zoom > 1 && !state.upload && planImage.complete && planImage.naturalWidth > 0
    && (planScroll.scrollWidth > planScroll.clientWidth || planScroll.scrollHeight > planScroll.clientHeight);
  planOverview.hidden = !show;
  if (!show) return;

  const sheet = byId('overview-sheet');
  const ratio = planImage.naturalWidth / planImage.naturalHeight;
  const width = Math.min(104, 110 * ratio);
  sheet.style.width = `${width}px`;
  sheet.style.height = `${width / ratio}px`;
  const stage = planScroll.getBoundingClientRect();
  const outline = drawing.getBoundingClientRect();
  const x = boundFraction((stage.left - outline.left) / outline.width);
  const y = boundFraction((stage.top - outline.top) / outline.height);
  const right = boundFraction((stage.left + planScroll.clientWidth - outline.left) / outline.width);
  const bottom = boundFraction((stage.top + planScroll.clientHeight - outline.top) / outline.height);
  const viewport = byId('overview-viewport');
  viewport.style.left = `${x * 100}%`;
  viewport.style.top = `${y * 100}%`;
  viewport.style.width = `${(right - x) * 100}%`;
  viewport.style.height = `${(bottom - y) * 100}%`;
}

function queuePlanOverview() {
  if (!overviewFrame) overviewFrame = requestAnimationFrame(updatePlanOverview);
}

planScroll.addEventListener('scroll', queuePlanOverview, { passive: true });
planOverview.addEventListener('click', (event) => {
  const sheet = byId('overview-sheet').getBoundingClientRect();
  const x = event.detail ? boundFraction((event.clientX - sheet.left) / sheet.width) : 0.5;
  const y = event.detail ? boundFraction((event.clientY - sheet.top) / sheet.height) : 0.5;
  centerPlanAt({ x, y }, reducedMotion.matches ? 'auto' : 'smooth');
});

function updateZoom(zoom, point) {
  const viewport = planScroll.getBoundingClientRect();
  const before = drawing.getBoundingClientRect();
  const x = point?.x ?? viewport.left + planScroll.clientWidth / 2;
  const y = point?.y ?? viewport.top + planScroll.clientHeight / 2;
  const focused = document.activeElement;
  state.zoom = Math.max(1, Math.min(3, zoom));
  if (state.zoom === 1) fittedCenter = null;
  const label = `${Math.round(state.zoom * 100)}%`;
  zoomReset.textContent = label;
  zoomReset.setAttribute('aria-label', `Масштаб ${label}. Повернути до 100%`);
  syncPlanZoomControls();
  if (!zoomReset.disabled && ((focused === zoomOut && zoomOut.disabled) || (focused === zoomIn && zoomIn.disabled))) {
    zoomReset.focus({ preventScroll: true });
  }
  planScroll.classList.toggle('is-zoomed', state.zoom > 1);
  const recenter = state.zoom === 1 || before.width === 0 || before.height === 0;
  fitDrawing(recenter);
  queuePlanOverview();
  if (recenter) return;

  const after = drawing.getBoundingClientRect();
  const worldX = (x - before.left) / before.width;
  const worldY = (y - before.top) / before.height;
  planScroll.scrollLeft += after.left + worldX * after.width - x;
  planScroll.scrollTop += after.top + worldY * after.height - y;
}

function statusMessage(message) {
  const status = byId('file-status');
  status.textContent = message;
  status.hidden = !message;
}

function planCaption() {
  if (!state.showPlanMarks) return 'Креслення без позначок';
  return state.roomMode ? 'Оберіть кімнату, щоб наблизити її' : 'Оберіть точку, щоб переглянути функцію';
}

function selectRoom(room, fromList) {
  updateAddress('system', null);
  updateAddress('device', null);
  updateAddress('room', room?.id || wholePlanRoom);
  setPlanMarks(true);
  focusPlanRoom(room, { fromList, smooth: true });
}

function syncPlanMarks() {
  const uploaded = Boolean(state.upload);
  const visible = state.showPlanMarks && !uploaded;
  const rooms = visible && state.roomMode;
  const devices = visible && !state.roomMode;
  planMarks.hidden = uploaded;
  planMarks.setAttribute('aria-pressed', String(visible));
  byId('hotspots').hidden = !devices;
  byId('plan-effects').hidden = !devices;
  byId('room-markers').hidden = !rooms;
  byId('room-shading').hidden = !rooms;
  byId('room-readout').hidden = !rooms || !roomBrowser.getSelection();
  if (!uploaded) byId('viewer-caption').textContent = planCaption();
}

function setPlanMarks(show) {
  if (state.showPlanMarks === show) return;
  state.showPlanMarks = show;
  syncPlanMarks();
  if (show) spacePlanMarkers();
  renderPlanEffects();
}

function renderPlanLayer() {
  const uploaded = Boolean(state.upload);
  const rooms = state.roomMode && !uploaded;
  const devices = !state.roomMode && !uploaded;
  if (state.roomMode) workspace.classList.remove('has-plan-alert');
  workspace.classList.toggle('rooms-view', rooms);
  setPressed(packageControls, 'package', state.roomMode ? 'rooms' : state.scope);
  syncPlanMarks();
  byId('console-content').hidden = !devices;
  byId('room-roster').hidden = !rooms;
  byId('console-title').textContent = uploaded ? 'Власний план' : rooms ? 'Кімнати' : 'Системи квартири';
  byId('console-caption').hidden = !devices;
  placeDeviceDetail();
  spacePlanMarkers();
}

function focusPlanRoom(room, { fromList = false, ensureZoom = true, smooth = false } = {}) {
  if (!state.roomMode || state.upload) return;
  if (!room) {
    updateZoom(1);
    return;
  }
  if (!isPlanReady()) return;
  const zoom = state.apartment.portrait && !phoneLayout.matches ? 1.75 : 1.5;
  if (ensureZoom && state.zoom < zoom) updateZoom(zoom);
  const behavior = smooth && !reducedMotion.matches ? 'smooth' : 'auto';
  centerPlanAt({ x: room.x / 100, y: room.y / 100 }, behavior);
  if (fromList && phoneLayout.matches) planScroll.scrollIntoView({ block: 'nearest' });
}

function renderPresentation() {
  const center = planCenter();
  planTier.close();
  page.classList.toggle('showcase', state.presentation === 'showcase');
  recenterViewer(center);
}

function recenterViewer(center) {
  fitDrawing(true);
  if (center) centerPlanAt(center);
  else if (state.roomMode && roomBrowser.getSelection()) focusPlanRoom(roomBrowser.getSelection(), { ensureZoom: false });
}

function renderUpload() {
  const file = state.upload;
  planTier.close(false);
  const pdf = file?.format === 'pdf';
  workspace.classList.toggle('portrait-plan', file ? file.portrait : state.apartment.portrait);
  planScroll.classList.toggle('pdf-mode', pdf);
  planScroll.tabIndex = pdf ? -1 : 0;
  if (pdf) planScroll.removeAttribute('aria-describedby');
  else planScroll.setAttribute('aria-describedby', 'plan-keyboard');
  drawing.hidden = Boolean(pdf);
  pdfPreview.hidden = !pdf;
  byId('open-pdf').hidden = !pdf;
  byId('plan-actions').hidden = Boolean(pdf);
  byId('viewer-note').hidden = Boolean(pdf);
  byId('viewer-tier').hidden = Boolean(file);
  byId('restore').hidden = !file;
  byId('upload-info').hidden = !file;
  planUploadShortcut.hidden = Boolean(file);
  byId('viewer-title').textContent = file ? 'Завантажений план' : `План квартири · ${apartmentArea()}`;
  byId('expanded-plan-title').textContent = byId('viewer-title').textContent;
  if (file) {
    byId('viewer-caption').textContent = file.name;
    setViewerIndicator('Файл із вашого пристрою');
  }

  if (pdf) {
    cancelFeedback(planImage);
    byId('plan-loading').hidden = true;
    planScroll.removeAttribute('aria-busy');
    pdfPreview.src = file.url;
    byId('open-pdf').href = file.url;
  } else {
    pdfPreview.removeAttribute('src');
    byId('open-pdf').removeAttribute('href');
    loadPlanImage(file?.url || state.apartment.plan);
    planImage.alt = file ? 'Завантажене зображення плану' : `План квартири · ${apartmentArea()}`;
  }
  renderPlanLayer();
  renderSystemDetail(file || state.roomMode ? null : viewPlanSystems().find(({ id }) => id === state.selected));
  renderPlanEffects();
  updateZoom(1);
}

function loadPlanImage(src, retry = false) {
  if (!retry && planImage.dataset.source === src) {
    const pending = drawing.classList.contains('image-pending');
    byId('plan-loading').hidden = !pending && !drawing.classList.contains('image-error');
    if (pending) planScroll.setAttribute('aria-busy', 'true');
    return;
  }
  cancelFeedback(planImage);
  drawing.classList.remove('image-error');
  drawing.classList.add('image-pending');
  planScroll.setAttribute('aria-busy', 'true');
  byId('plan-loading-status').textContent = 'Завантажуємо креслення…';
  byId('plan-loading').hidden = false;
  byId('retry-plan').hidden = true;
  syncPlanZoomControls();
  let requestSource = src;
  if (retry) {
    const address = new URL(src, document.baseURI);
    if (address.protocol === 'http:' || address.protocol === 'https:') {
      address.searchParams.set('retry', Date.now());
      requestSource = address.href;
    } else planImage.removeAttribute('src');
  }
  planImage.dataset.source = src;
  planImage.src = requestSource;
  if (!state.upload) drawing.style.setProperty('--plan-mask', `url("${requestSource}")`);
}

function isPlanReady() {
  return !drawing.hidden && !drawing.matches('.image-pending, .image-error') && planImage.complete && planImage.naturalWidth > 0;
}

function syncPlanZoomControls() {
  const ready = isPlanReady();
  zoomOut.disabled = !ready || state.zoom === 1;
  zoomIn.disabled = !ready || state.zoom === 3;
  zoomReset.disabled = !ready;
}

function clearUpload() {
  ++uploadRequest;
  const previous = state.upload;
  state.upload = null;
  if (previous) URL.revokeObjectURL(previous.url);
  statusMessage('');
}

async function previewFile(file) {
  const request = ++uploadRequest;
  statusMessage('');
  const type = file.type.toLowerCase();
  const genericType = !type || type === 'application/octet-stream';
  const pdf = type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const image = /^image\/(jpe?g|pjpeg|(?:x-)?png|webp|gif)$/.test(type) || (genericType && /\.(jpe?g|png|webp|gif)$/i.test(file.name));
  if (!pdf && !image) {
    return { error: 'Оберіть план у форматі PDF, JPG, PNG, WebP або GIF.' };
  }

  let url;
  let portrait = false;
  try {
    if (pdf) {
      const header = await file.slice(0, 8).text();
      if (!header.startsWith('%PDF-')) throw new Error('Invalid PDF');
      url = URL.createObjectURL(file.slice(0, file.size, 'application/pdf'));
    } else {
      url = URL.createObjectURL(file);
      const testImage = new Image();
      testImage.src = url;
      await testImage.decode();
      portrait = testImage.naturalHeight > testImage.naturalWidth;
    }
  } catch {
    if (url) URL.revokeObjectURL(url);
    return request === uploadRequest ? { error: 'Не вдалося прочитати файл. Спробуйте інший план.' } : null;
  }

  if (request !== uploadRequest) {
    URL.revokeObjectURL(url);
    return null;
  }
  const previous = state.upload;
  state.upload = { url, name: file.name, format: pdf ? 'pdf' : 'image', portrait };
  renderUpload();
  if (previous) URL.revokeObjectURL(previous.url);
  return { ready: true };
}

function chooseTier(tier) {
  if (state.tier === tier) return;
  state.tier = tier;
  renderPrices();
  renderDevices();
  updateAddress('tier', tier === 1 ? '' : tierKeys[tier]);
}

for (const apartment of apartments) {
  const control = button('', 'apartment-card');
  control.dataset.apartment = apartment.id;
  control.setAttribute('role', 'radio');
  const photo = tag('img', 'apartment-thumb');
  photo.src = apartment.thumbnail;
  photo.alt = '';
  photo.draggable = false;
  photo.decoding = 'async';
  const thumbnail = tag('span', 'apartment-thumb-frame');
  thumbnail.append(photo);
  const label = tag('span', 'apartment-card-label');
  label.append(tag('strong', '', apartmentArea(apartment)), tag('span', '', roomCounts[apartment.rooms - 1]));
  control.append(thumbnail, label);
  apartmentControls.append(control);
}

apartmentControls.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-apartment]');
  if (!selected) return;
  if (selected.dataset.apartment === state.apartment.id) {
    if (state.upload) {
      clearUpload();
      renderUpload();
    }
    return;
  }
  const apartment = apartments.find(({ id }) => id === selected.dataset.apartment);
  if (!apartment) return;
  loadApartment(apartment);
  updateAddress('apartment', apartment.id);
  updateAddress('room', state.roomMode ? wholePlanRoom : null);
  syncSystemAddress();
});

byId('available-plan').addEventListener('click', (event) => {
  if (!state.upload || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  clearUpload();
  renderUpload();
});

apartmentControls.addEventListener('keydown', (event) => {
  if (!event.target.matches('.apartment-card') || event.ctrlKey || event.metaKey || event.altKey) return;
  const options = [...apartmentControls.children];
  const index = options.indexOf(event.target);
  const last = options.length - 1;
  let next;
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowUp': next = index === 0 ? last : index - 1; break;
    case 'ArrowRight':
    case 'ArrowDown': next = index === last ? 0 : index + 1; break;
    case 'Home': next = 0; break;
    case 'End': next = last; break;
    default: return;
  }
  event.preventDefault();
  const option = options[next];
  if (option === event.target) return;
  option.click();
  option.focus();
});

packageControls.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-package]');
  if (!selected) return;
  const layer = selected.dataset.package;
  if (!state.roomMode && layer === state.scope) return;
  const wasRoomMode = state.roomMode;
  state.roomMode = false;
  state.scope = layer;
  state.showPlanMarks = true;
  updateAddress('room', null);
  renderPlanLayer();
  renderDevices();
  syncSystemAddress();
  if (wasRoomMode) updateZoom(1);
});

apartmentData.tiers.forEach((label, index) => {
  const control = button('', 'tier-card');
  control.dataset.tier = index;
  const price = tag('strong');
  price.dataset.tierPrice = '';
  control.append(tag('span', '', label), price);
  tierControls.append(control);
});
tierControls.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-tier]');
  if (selected) chooseTier(Number(selected.dataset.tier));
});

function setPlanActionLabel(control, full, short) {
  control.setAttribute('aria-label', full);
  control.querySelector('.plan-action-full').textContent = full;
  control.querySelector('.plan-action-short').textContent = short;
}

function revealMarker(id, behavior = 'auto', center = false) {
  if (state.zoom === 1) return;
  const marker = byId(`marker-${id}`)?.getBoundingClientRect();
  const stage = planScroll.getBoundingClientRect();
  if (!marker || (!center && marker.left >= stage.left && marker.right <= stage.right && marker.top >= stage.top && marker.bottom <= stage.bottom)) return;
  planScroll.scrollTo({
    left: planScroll.scrollLeft + (marker.left + marker.right - stage.left - stage.right) / 2,
    top: planScroll.scrollTop + (marker.top + marker.bottom - stage.top - stage.bottom) / 2,
    behavior,
  });
}

window.addEventListener('popstate', () => {
  if (location.search === previousSearch) return;
  previousSearch = location.search;
  planUpload.close();
  const { apartment, tier, presentation, roomId, systemId, scope } = readAddress();
  const roomMode = isRoomRoute(apartment, roomId);
  const system = roomMode ? null : findPlanSystem(scope, systemId)?.id ?? null;
  const changedApartment = apartment !== state.apartment;
  const changedTier = tier !== state.tier;
  const changedView = presentation !== state.presentation;
  const changedRoom = roomMode !== state.roomMode || (roomMode && roomId !== (roomBrowser.getSelection()?.id || wholePlanRoom));
  const changedSystem = state.scope !== scope || state.selected !== system;

  Object.assign(state, { tier, presentation, roomMode, scope, selected: system });
  if (changedRoom || changedSystem) state.showPlanMarks = true;
  if (changedApartment) loadApartment(apartment, roomId);
  else {
    if (changedRoom) roomBrowser.choose(roomId, false, false);
    if (state.upload && (roomMode || system)) {
      clearUpload();
      renderUpload();
    } else if (changedSystem || changedRoom) renderPlanLayer();
    if (changedTier) renderPrices();
    renderDevices();
    if (changedRoom && roomMode) focusPlanRoom(roomBrowser.getSelection());
  }
  if (changedView) renderPresentation();
});

const frameToggle = byId('expand-plan');
const closeExpandedPlan = byId('close-expanded-plan');
let planViewportOnClose;

function setFrameToggle(expanded) {
  frameToggle.setAttribute('aria-expanded', String(expanded));
  if (expanded) setPlanActionLabel(frameToggle, 'Згорнути план', 'Згорнути');
  else setPlanActionLabel(frameToggle, 'Розгорнути план', 'Розгорнути');
}

function closePlanDialog(result) {
  planViewportOnClose = planCenter();
  planDialog.close(result);
}

frameToggle.addEventListener('click', () => {
  planTier.close(false);
  if (planDialog.open) {
    closePlanDialog('plan');
    return;
  }
  if (!planDialog.showModal) {
    const center = planCenter();
    setFrameToggle(workspace.classList.toggle('is-inline-expanded'));
    recenterViewer(center);
    return;
  }
  const center = planCenter();
  planDialog.returnValue = '';
  moveNode(workspaceToolbar, planDialog);
  moveNode(workspace, planDialog);
  planDialog.showModal();
  document.documentElement.classList.add('plan-dialog-open');
  setFrameToggle(true);
  recenterViewer(center);
  closeExpandedPlan.focus({ preventScroll: true });
});

closeExpandedPlan.addEventListener('click', () => closePlanDialog('plan'));

planDialog.addEventListener('cancel', () => {
  planViewportOnClose = planCenter();
});

planDialog.addEventListener('close', () => {
  planTier.close(false);
  const center = planViewportOnClose;
  planViewportOnClose = null;
  document.documentElement.classList.remove('plan-dialog-open');
  moveNode(workspaceToolbar, toolbarAnchor.parentNode, toolbarAnchor.nextSibling);
  moveNode(workspace, workspaceAnchor.parentNode, workspaceAnchor.nextSibling);
  setFrameToggle(false);
  recenterViewer(center);
  if (planDialog.returnValue === 'estimate') {
    const estimate = byId('estimate-title');
    estimate.focus({ preventScroll: true });
    const url = new URL(location.href);
    url.hash = 'estimate';
    if (location.protocol !== 'file:') history.pushState(history.state, '', url);
    byId('estimate').scrollIntoView({ block: 'start' });
  } else frameToggle.focus({ preventScroll: true });
});

workspace.querySelector('.estimate-shortcut').addEventListener('click', (event) => {
  if (!planDialog.open || event.defaultPrevented || event.button
    || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  closePlanDialog('estimate');
});

zoomOut.addEventListener('click', () => updateZoom(state.zoom - 0.25));
zoomIn.addEventListener('click', () => updateZoom(state.zoom + 0.25));
zoomReset.addEventListener('click', () => updateZoom(1));
planMarks.addEventListener('click', () => {
  const show = !state.showPlanMarks;
  setPlanMarks(show);
});
planImage.addEventListener('load', () => {
  if (!planImage.complete || !planImage.naturalWidth || planImage.currentSrc !== planImage.src) return;
  const wasPending = drawing.classList.contains('image-pending');
  drawing.classList.remove('image-pending', 'image-error');
  planScroll.removeAttribute('aria-busy');
  byId('plan-loading').hidden = true;
  syncPlanZoomControls();
  fitDrawing(true);
  if (state.roomMode && roomBrowser.getSelection()) focusPlanRoom(roomBrowser.getSelection());
  if (wasPending && !drawing.hidden) {
    animateFeedback(planImage, { opacity: .46, transform: 'scale(.992)' }, 250);
  }
});
planImage.addEventListener('error', () => {
  if (!planImage.complete || planImage.naturalWidth) return;
  drawing.classList.remove('image-pending');
  drawing.classList.add('image-error');
  planScroll.removeAttribute('aria-busy');
  byId('plan-loading-status').textContent = 'Не вдалося відкрити креслення.';
  byId('plan-loading').hidden = drawing.hidden;
  byId('retry-plan').hidden = false;
  syncPlanZoomControls();
});
byId('retry-plan').addEventListener('click', () => {
  loadPlanImage(state.upload?.url || state.apartment.plan, true);
  planScroll.focus({ preventScroll: true });
});
new ResizeObserver(() => {
  if (planScroll.clientWidth === fittedWidth && planScroll.clientHeight === fittedHeight) return;
  if (state.roomMode && roomBrowser.getSelection()) recenterViewer();
  else if (fittedCenter && isPlanReady()) recenterViewer(fittedCenter);
  else fitDrawing();
}).observe(planScroll);
phoneLayout.addEventListener('change', () => {
  const active = document.activeElement;
  const keepInView = deviceDetail.contains(active);
  placeDeviceDetail();
  if (!keepInView || !active.getClientRects().length) return;
  if (document.activeElement !== active) active.focus({ preventScroll: true });
  const target = active === deviceDetail ? byId('system-detail-title') || deviceDetail : active;
  target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
});
installPlanNavigation(planScroll, {
  getZoom: () => state.zoom,
  setZoom: updateZoom,
  canNavigate: isPlanReady,
});
const planUpload = installPlanUpload({
  dialog: byId('upload-dialog'), input: planFile, dropArea: byId('upload-drop'), status: byId('upload-dialog-status'),
  launchers: [planUploadShortcut, byId('replace-upload')], choose: byId('choose-plan'), dismiss: byId('close-upload'),
  preview: previewFile,
  onLoaded() {
    if (!planDialog.open) byId('plan').scrollIntoView({ block: 'start', behavior: 'instant' });
    byId(state.upload?.format === 'pdf' ? 'open-pdf' : 'restore').focus({ preventScroll: true });
  },
  onCancel() { ++uploadRequest; },
  reportError: statusMessage,
});
byId('restore').addEventListener('click', () => {
  clearUpload();
  renderUpload();
  const target = phoneLayout.matches ? planUploadShortcut : planDialog.open ? closeExpandedPlan : frameToggle;
  target.focus({ preventScroll: true });
});

renderApartment(initialRoom);
renderPresentation();
installSectionNavigation(document.querySelector('.site-header'));

const benefits = document.querySelector('.intro-benefits');
if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    benefits.classList.add('intro-benefits--entered');
    observer.disconnect();
  }, { rootMargin: '0px 0px -40px 0px' });
  observer.observe(benefits);
}
