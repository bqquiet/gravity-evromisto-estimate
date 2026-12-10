(() => {
  const video = document.querySelector('.showcase-picture__video');
  if (!video || !('IntersectionObserver' in window)) return;

  const picture = video.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const minimumVisible = 0.15;
  let inView = false;
  let hasFrame = false;
  let failed = false;

  function usePhoto() {
    failed = true;
    picture.classList.remove('has-video-frame');
  }

  function updatePlayback() {
    const allowed = !failed && !reducedMotion.matches && !connection?.saveData;
    picture.classList.toggle('has-video-frame', allowed && hasFrame);

    if (!allowed || !inView || document.hidden) {
      if (!video.paused) video.pause();
      return;
    }

    if (video.ended || !video.paused) return;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(error => {
      if (error.name !== 'AbortError') usePhoto();
    });
  }

  video.muted = true;
  video.addEventListener('error', usePhoto);
  video.addEventListener('playing', () => {
    const revealFrame = () => {
      hasFrame = true;
      updatePlayback();
    };
    if (typeof video.requestVideoFrameCallback === 'function') {
      video.requestVideoFrameCallback(revealFrame);
    } else {
      revealFrame();
    }
  }, { once: true });

  reducedMotion.addEventListener?.('change', updatePlayback);
  connection?.addEventListener?.('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= minimumVisible;
    updatePlayback();
  }, { threshold: minimumVisible });
  const observe = () => observer.observe(picture);

  // Let fragment navigation settle before deciding whether to request the video.
  if (location.hash && document.readyState !== 'complete') {
    window.addEventListener('load', observe, { once: true });
  } else {
    observe();
  }
})();
