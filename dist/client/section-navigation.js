function installSectionNavigation(header) {
  const nav = header.querySelector('.site-nav');
  const consultation = header.querySelector('.consultation-button');
  const sections = [...nav.querySelectorAll('a[href^="#"]')].flatMap((link) => {
    const section = document.getElementById(link.hash.slice(1));
    return section ? [{ link, section }] : [];
  });
  const narrow = matchMedia('(max-width: 820px)');
  let activeLink;
  let frame;

  function updateLocation() {
    frame = null;
    const edge = Math.max(0, header.getBoundingClientRect().bottom) + 34;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const reachedEnd = maxScroll > 0 && window.scrollY >= maxScroll - 4;
    const current = (reachedEnd ? sections.at(-1) : sections.findLast(({ section }) => section.getBoundingClientRect().top <= edge))?.link;
    if (current === activeLink) return;
    activeLink?.removeAttribute('aria-current');
    current?.setAttribute('aria-current', 'location');
    activeLink = current;
  }

  function scheduleLocationUpdate() {
    if (frame == null) frame = requestAnimationFrame(updateLocation);
  }

  function measureHeader() {
    const hiddenTop = narrow.matches
      ? Math.max(0, Math.round(nav.getBoundingClientRect().top - header.getBoundingClientRect().top))
      : 0;
    header.style.setProperty('--nav-hidden-top', `${hiddenTop}px`);
    const visibleHeight = Math.max(0, Math.ceil(header.getBoundingClientRect().height - hiddenTop));
    document.documentElement.style.setProperty('--site-nav-space', `${visibleHeight}px`);
    scheduleLocationUpdate();
  }

  function arrangeHeaderControls() {
    const consultationBeforeNav = consultation.nextElementSibling === nav;
    if (consultationBeforeNav !== narrow.matches) {
      const focused = document.activeElement === consultation;
      const anchor = narrow.matches ? nav : nav.nextElementSibling;
      nav.parentElement.insertBefore(consultation, anchor);
      if (focused) consultation.focus({ preventScroll: true });
    }
    measureHeader();
  }

  function followSectionLink(event) {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!['http:', 'https:'].includes(location.protocol)) return;
    const link = event.target.closest('a[href^="#"]');
    const section = sections.find(({ link: navigationLink }) => navigationLink.hash === link?.hash)?.section;
    const atTop = link?.hash === '#top';
    if (!section && !atTop) return;

    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(history.state, '', link.hash);
    if (!event.detail) {
      const target = atTop ? document.getElementById('title')
        : section.id === 'plan' ? section : section.querySelector('h2');
      target?.focus({ preventScroll: true });
    }
    if (section) section.scrollIntoView({ block: 'start', behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
    scheduleLocationUpdate();
  }

  header.classList.add('has-section-nav');
  arrangeHeaderControls();
  const observer = new ResizeObserver(measureHeader);
  observer.observe(header);
  observer.observe(nav);
  narrow.addEventListener('change', arrangeHeaderControls);
  document.addEventListener('click', followSectionLink);
  window.addEventListener('scroll', scheduleLocationUpdate, { passive: true });
  window.addEventListener('hashchange', scheduleLocationUpdate);
}
