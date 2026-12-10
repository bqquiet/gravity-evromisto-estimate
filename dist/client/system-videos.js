function createSystemVideos() {
  const videos = new Map([
    ['climate', ['Клімат-контроль', 'ZILwzcmA_rM']],
    ['lighting', ['Розумне освітлення', 'kQDRrdWmX1I']],
    ['control', ['Керування розумним будинком', 'KFvNUod4sbA']],
    ['other', ['Інші функції розумного будинку', 'eECn9jv-snI']],
    ['alarm', ['Охоронна сигналізація', 'wZ-6ATT7eko']],
    ['access', ['Відеоспостереження та контроль доступу', 'Im8zEHHXvhk']],
    ['engineering', ['Інженерна безпека', 'WnzTyrOgeIA']],
    ['media', ['Мультимедіа', 'OU9dzLG8_Lw']],
    ['power', ['Керування електроживленням', '_3U_ZK-Cp_Q']]
  ].map(([key, [title, id]]) => [key, Object.freeze({
    title,
    url: `https://youtube.com/shorts/${id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1`
  })]));

  const dialog = document.createElement('dialog');
  dialog.className = 'system-video-dialog';
  dialog.id = 'system-video-dialog';
  dialog.setAttribute('aria-labelledby', 'system-video-title');
  dialog.innerHTML = `
    <header class="system-video-dialog__header">
      <h2 id="system-video-title"></h2>
      <button class="system-video-dialog__close" type="button" aria-label="Закрити відео" autofocus>×</button>
    </header>
    <div class="system-video-dialog__player"></div>
    <footer class="system-video-dialog__footer">
      <a href="" target="_blank" rel="noopener" aria-label="Відкрити на YouTube у новій вкладці">
        Відкрити на YouTube <span aria-hidden="true">↗</span>
      </a>
    </footer>`;
  const title = dialog.querySelector('h2');
  const closeButton = dialog.querySelector('button');
  const player = dialog.querySelector('.system-video-dialog__player');
  const link = dialog.querySelector('a');
  let returnFocus;
  let backdropPress = false;
  let nextPreviewId = 0;
  document.body.append(dialog);

  function get(key) {
    return videos.get(key) || null;
  }

  function createPlayer(video, autoplay = false) {
    const iframe = document.createElement('iframe');
    iframe.title = `Відео Gravity. ${video.title}`;
    iframe.allow = 'encrypted-media; fullscreen; picture-in-picture';
    if (autoplay) iframe.allow = 'autoplay; ' + iframe.allow;
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.src = autoplay ? video.embedUrl + '&autoplay=1' : video.embedUrl;
    return iframe;
  }

  function open(key, trigger = document.activeElement, autoplay = false) {
    const video = get(key);
    if (!video) return null;
    if (!dialog.open) returnFocus = trigger;
    title.textContent = video.title;
    link.href = video.url;
    player.replaceChildren(createPlayer(video, autoplay));
    if (!dialog.open) dialog.showModal();
    return video;
  }

  function createButton(key, label = 'Дивитися відео') {
    const video = get(key);
    if (!video) return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'system-video-button';
    button.textContent = label;
    button.setAttribute('aria-label', `${label}. ${video.title}`);
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    button.addEventListener('click', () => open(key, button));
    return button;
  }

  function createPreview(key) {
    const video = get(key);
    if (!video) return null;
    const preview = document.createElement('div');
    preview.className = 'system-video-preview';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'system-video-preview__toggle';
    const poster = document.createElement('span');
    poster.className = 'system-video-preview__poster';
    poster.setAttribute('aria-hidden', 'true');
    if (key !== 'other') {
      const image = document.createElement('img');
      image.alt = '';
      image.width = 192;
      image.height = 144;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => image.remove(), { once: true });
      image.src = `assets/video-preview-${key}.webp`;
      poster.append(image);
    }
    const icon = document.createElement('span');
    icon.className = 'system-video-preview__icon';
    poster.append(icon);
    const label = document.createElement('span');
    toggle.append(poster, label);
    const inlinePlayer = document.createElement('div');
    inlinePlayer.className = 'system-video-preview__player';
    inlinePlayer.id = `system-video-preview-${++nextPreviewId}`;
    toggle.setAttribute('aria-controls', inlinePlayer.id);

    function setExpanded(expanded) {
      toggle.setAttribute('aria-expanded', String(expanded));
      label.textContent = expanded ? 'Згорнути відео' : 'Дивитися відео';
      toggle.setAttribute('aria-label', `${label.textContent}. ${video.title}`);
      inlinePlayer.hidden = !expanded;
      if (expanded) inlinePlayer.append(createPlayer(video, true));
      else inlinePlayer.replaceChildren();
    }

    setExpanded(false);
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      if (!expanded) {
        inlinePlayer.hidden = false;
        const padding = parseFloat(getComputedStyle(inlinePlayer).paddingInlineStart);
        if (inlinePlayer.clientWidth - 2 * padding < 200) {
          inlinePlayer.hidden = true;
          open(key, toggle, true);
          return;
        }
      }
      setExpanded(!expanded);
      toggle.focus({ preventScroll: true });
      if (!expanded) preview.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });

    const link = document.createElement('a');
    link.className = 'system-video-preview__link';
    link.href = video.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Відкрити на YouTube';
    link.setAttribute('aria-label', `${link.textContent} у новій вкладці. ${video.title}`);
    preview.append(toggle, inlinePlayer, link);
    return preview;
  }

  function close() {
    player.replaceChildren();
    dialog.close();
  }

  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('pointerdown', (event) => {
    backdropPress = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    if (backdropPress && event.target === dialog) close();
    backdropPress = false;
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    player.replaceChildren();
    backdropPress = false;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  });

  return { createButton, createPreview, open, get };
}
