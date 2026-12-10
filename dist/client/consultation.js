(() => {
  const dialog = document.getElementById('consultation-dialog');
  if (!dialog?.showModal || !window.fetch || !window.crypto?.randomUUID) return;

  const form = document.getElementById('consultation-form');
  const nameField = document.getElementById('consultation-name');
  const phoneField = document.getElementById('consultation-phone');
  const nameError = document.getElementById('consultation-name-error');
  const phoneError = document.getElementById('consultation-phone-error');
  const submit = form.querySelector('[type="submit"]');
  const status = document.getElementById('consultation-status');
  let opener;
  let attempt;
  let submitting = false;
  let sent = false;

  function report(state, message = '') {
    status.dataset.state = state;
    status.textContent = message;
  }

  function fieldError(input, notice, message = '') {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    notice.textContent = message;
  }

  function setSubmitting(value) {
    submitting = value;
    nameField.readOnly = value;
    phoneField.readOnly = value;
    submit.setAttribute('aria-disabled', String(value));
    submit.textContent = value ? 'Надсилаємо…' : 'Надіслати заявку';
  }

  for (const control of document.querySelectorAll('.consultation-button')) {
    control.setAttribute('aria-haspopup', 'dialog');
    control.setAttribute('aria-controls', dialog.id);
    control.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog.open) return;
      opener = control;
      dialog.showModal();
      document.documentElement.classList.add('consultation-dialog-open');
      if (sent) status.focus({ preventScroll: true });
    });
  }

  document.getElementById('consultation-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('consultation-dialog-open');
    opener?.focus({ preventScroll: true });
    if (!sent) return;
    sent = false;
    form.hidden = false;
    report('idle');
  });

  for (const [input, notice] of [[nameField, nameError], [phoneField, phoneError]]) {
    input.addEventListener('input', () => fieldError(input, notice));
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || sent) return;

    const name = nameField.value.trim();
    const phone = phoneField.value.trim();
    const normalizedPhone = phone.replace(/[\s().-]/g, '');
    const hasValidName = name.length > 0 && name.length <= 80;
    const hasValidPhone = /^\+?[0-9]{7,15}$/.test(normalizedPhone);
    fieldError(nameField, nameError, hasValidName ? '' : 'Вкажіть ваше ім’я.');
    fieldError(phoneField, phoneError, hasValidPhone ? '' : 'Вкажіть номер телефону з кодом оператора або країни.');
    if (!hasValidName || !hasValidPhone) {
      report('idle');
      (hasValidName ? phoneField : nameField).focus();
      return;
    }

    if (attempt?.name !== name || attempt?.phone !== phone) {
      attempt = { name, phone, requestId: crypto.randomUUID() };
    }

    setSubmitting(true);
    report('pending', 'Надсилаємо заявку…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(attempt),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null);
      if (response.ok && payload?.ok === true) {
        sent = true;
        attempt = undefined;
        form.reset();
        form.hidden = true;
        report('success', 'Заявку отримано. Команда Gravity зателефонує вам.');
        if (dialog.open) status.focus({ preventScroll: true });
        return;
      }

      const code = payload?.code ?? payload?.error?.code ?? payload?.error;
      if (response.status === 429 || code === 'RATE_LIMITED') {
        report('error', 'Забагато спроб. Зачекайте трохи й надішліть заявку ще раз.');
      } else if (response.status === 400 || code === 'INVALID_INPUT') {
        report('error', 'Перевірте ім’я та номер телефону й повторіть спробу.');
      } else {
        report('error', 'Не вдалося підтвердити відправлення. Спробуйте ще раз.');
      }
    } catch {
      report('error', 'Не вдалося підтвердити відправлення. Спробуйте ще раз.');
    } finally {
      clearTimeout(timeout);
      setSubmitting(false);
    }
  });
})();
