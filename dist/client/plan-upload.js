function installPlanUpload({ dialog, input, dropArea, status, launchers, choose, dismiss, preview, onLoaded, onCancel, reportError }) {
  let launcher;
  let generation = 0;
  let dragDepth = 0;
  let canceled = false;
  let backdropDown = false;

  function showStatus(message, kind = '') {
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function setReading(reading) {
    dropArea.classList.toggle('is-reading', reading);
    if (reading) choose.setAttribute('aria-disabled', 'true');
    else choose.removeAttribute('aria-disabled');
  }

  function stopDragging() {
    dragDepth = 0;
    dropArea.classList.remove('is-dragging');
  }

  function submitFileList(files) {
    if (files.length === 1) return submitFile(files[0]);
    if (!files.length) return;
    ++generation;
    onCancel();
    setReading(false);
    showStatus('Оберіть один файл плану.', 'error');
  }

  function cancelPending() {
    if (canceled) return;
    canceled = true;
    ++generation;
    onCancel();
    setReading(false);
  }

  async function submitFile(file) {
    const current = ++generation;
    const inDialog = dialog.open;
    if (inDialog) {
      setReading(true);
      showStatus('Перевіряємо й відкриваємо файл…');
    } else reportError('');
    let result;
    try {
      result = await preview(file);
    } catch {
      result = { error: 'Не вдалося відкрити файл. Спробуйте інший план.' };
    }
    if (generation !== current) return;
    setReading(false);
    if (!result) {
      if (inDialog) showStatus('');
      return;
    }
    if (result.error) {
      if (inDialog && dialog.open) showStatus(result.error, 'error');
      else reportError(result.error);
      return;
    }
    if (inDialog && dialog.open) dialog.close('loaded');
    else onLoaded();
  }

  launchers.forEach((button) => button.addEventListener('click', () => {
    launcher = button;
    if (!dialog.showModal) {
      input.click();
      return;
    }
    if (dialog.open) return;
    canceled = false;
    backdropDown = false;
    dialog.returnValue = '';
    status.hidden = false;
    showStatus('');
    dialog.showModal();
    document.documentElement.classList.add('upload-dialog-open');
    choose.focus({ preventScroll: true });
  }));
  choose.addEventListener('click', () => {
    if (choose.getAttribute('aria-disabled') !== 'true') input.click();
  });
  function closeDialog() {
    cancelPending();
    dialog.close();
  }
  dismiss.addEventListener('click', closeDialog);
  dialog.addEventListener('pointerdown', (event) => {
    backdropDown = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    const clickedBackdrop = backdropDown && event.target === dialog;
    backdropDown = false;
    if (clickedBackdrop) closeDialog();
  });
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.value = '';
    if (file) submitFile(file);
  });

  dialog.addEventListener('cancel', cancelPending);
  dialog.addEventListener('close', () => {
    stopDragging();
    backdropDown = false;
    document.documentElement.classList.remove('upload-dialog-open');
    if (dialog.returnValue === 'loaded') onLoaded();
    else {
      cancelPending();
      launcher?.focus({ preventScroll: true });
    }
  });

  const carriesFiles = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  dropArea.addEventListener('dragenter', (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    dragDepth++;
    dropArea.classList.add('is-dragging');
  });
  dropArea.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) stopDragging();
  });
  document.addEventListener('dragover', (event) => {
    if (!dialog.open || !carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = dropArea.contains(event.target) ? 'copy' : 'none';
  });
  document.addEventListener('drop', (event) => {
    if (!dialog.open || !carriesFiles(event)) return;
    event.preventDefault();
    stopDragging();
    if (dropArea.contains(event.target)) submitFileList(event.dataTransfer.files);
  });
  return {
    close() {
      if (!dialog.open) return;
      closeDialog();
    },
  };
}
