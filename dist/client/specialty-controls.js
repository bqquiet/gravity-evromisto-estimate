const specialtyPoints = {
  '39': { cameras: [43, 28], lock: [66.5, 6] },
  '40-5': { cameras: [60, 69.5], lock: [53.7, 86] },
  '41-5': { cameras: [58.5, 43], lock: [81.2, 83.5] },
  '59': { cameras: [58.5, 47.5], lock: [27.7, 61.5], rgb: [55.6, 22.3] },
  '64-5': { cameras: [37, 50], lock: [63.8, 62.5], rgb: [42.5, 88.5] },
  '87': { cameras: [78.5, 44.5], lock: [55.3, 60], rgb: [38.51, 73.33] },
};

const specialtyDevices = {
  smart: [
    { id: 'rgb', name: 'RGB-освітлення', icon: '◉', room: 'Вітальня', start: 'Увімкнути RGB', stop: 'Вимкнути RGB',
      on: 'RGB-освітлення ввімкнено', off: 'RGB-освітлення вимкнено',
      describe: () => 'Одна лінія керування кольором у кошторисі. Оберіть відтінок у симуляції.' },
  ],
  security: [
    { id: 'cameras', name: 'Внутрішні камери', icon: '◧', room: 'Передпокій', start: 'Показати сектор огляду', stop: 'Сховати сектор огляду',
      on: 'Схематичний сектор огляду показано', off: 'Сектор огляду сховано',
      describe: (count) => `${count === 1 ? 'Одна внутрішня камера' : `${count} внутрішні камери`} у кошторисі. На плані показано умовний сектор однієї камери.` },
    { id: 'lock', name: 'Електрозамок', icon: '▤', room: 'Вхід', start: 'Заблокувати вхід', stop: 'Розблокувати вхід',
      on: 'Вхід заблоковано · симуляція', off: 'Вхід розблоковано · симуляція',
      describe: () => 'Електрозамок вхідних дверей у кошторисі. Керування доступом показано в симуляції.' },
  ],
};

const rgbPalette = [
  { id: 'amber', label: 'Бурштин', color: '#fab652' },
  { id: 'cyan', label: 'Блакитний', color: '#3ecfe0' },
  { id: 'violet', label: 'Бузковий', color: '#aa79f5' },
  { id: 'green', label: 'Зелений', color: '#77d585' },
];

function getSpecialtyDevices(apartmentId, scope) {
  return specialtyDevices[scope].flatMap(({ describe, ...device }) => {
    const position = specialtyPoints[apartmentId]?.[device.id];
    if (!position) return [];
    const [x, y] = position;
    const notes = specialtyPackageCounts[apartmentId][device.id].map((count) => count ? describe(count) : null);
    return [{ ...device, x, y, notes }];
  });
}

function renderRgbPalette(colorId, onSelect) {
  const options = document.createElement('div');
  options.className = 'rgb-options';
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', 'Колір RGB-освітлення');
  for (const preset of rgbPalette) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'rgb-option';
    control.id = `rgb-${preset.id}`;
    control.textContent = preset.label;
    control.style.setProperty('--rgb-swatch', preset.color);
    control.setAttribute('aria-pressed', String(preset.id === colorId));
    control.addEventListener('click', () => onSelect(preset, control.id));
    options.append(control);
  }
  return options;
}
