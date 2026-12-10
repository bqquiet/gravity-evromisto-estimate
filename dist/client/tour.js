function createPlanTour(panel, { onStep, onStop }) {
  const stepDuration = 6000;
  const count = panel.querySelector('#tour-step-count');
  const title = panel.querySelector('#tour-title');
  const description = panel.querySelector('#tour-description');
  const previous = panel.querySelector('#tour-prev');
  const pause = panel.querySelector('#tour-pause');
  const next = panel.querySelector('#tour-next');
  const progress = panel.querySelector('#tour-progress');
  let activeTour = null;

  panel.dataset.paused = 'false';

  function clearTimer(tour) {
    if (tour.timer === null) return;
    clearTimeout(tour.timer);
    tour.timer = null;
  }

  function stop() {
    if (!activeTour) return;
    const hadFocus = panel.contains(document.activeElement);
    clearTimer(activeTour);
    activeTour = null;
    panel.hidden = true;
    panel.dataset.paused = 'false';
    progress.replaceChildren();
    onStop(hadFocus);
  }

  function advance(tour) {
    const index = tour.index + 1;
    if (index < tour.steps.length) showStep(tour, index);
    else stop();
  }

  function syncPlayback() {
    const tour = activeTour;
    if (!tour) return;
    const paused = tour.userPaused || document.hidden;
    panel.dataset.paused = String(paused);
    pause.textContent = paused ? 'Продовжити' : 'Пауза';
    if (paused) {
      if (tour.timer !== null) {
        tour.remaining = Math.max(0, tour.deadline - performance.now());
        clearTimer(tour);
      }
      return;
    }
    if (tour.timer !== null) return;

    tour.deadline = performance.now() + tour.remaining;
    const timer = setTimeout(() => {
      if (activeTour !== tour || tour.timer !== timer) return;
      tour.timer = null;
      if (document.hidden) {
        tour.remaining = 0;
        syncPlayback();
        return;
      }
      advance(tour);
    }, tour.remaining);
    tour.timer = timer;
  }

  function showStep(tour, index) {
    clearTimer(tour);
    tour.index = index;
    tour.remaining = stepDuration;
    const step = tour.steps[index];
    count.textContent = `Крок ${index + 1} із ${tour.steps.length}`;
    title.textContent = step.title;
    description.textContent = step.description;
    const wasPreviousFocused = previous === document.activeElement;
    previous.disabled = index === 0;
    if (previous.disabled && wasPreviousFocused) pause.focus({ preventScroll: true });
    next.textContent = index === tour.steps.length - 1 ? 'Завершити' : 'Далі';
    tour.buttons.forEach((button, buttonIndex) => {
      const current = buttonIndex === index;
      button.classList.toggle('is-current', current);
      button.classList.toggle('is-complete', buttonIndex < index);
      if (current) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    syncPlayback();
    onStep(step, index, tour.steps.length);
  }

  function stepButton(step, index) {
    const button = document.createElement('button');
    const label = step.label || step.title;
    const numberedTitle = `Крок ${index + 1}. ${step.title}`;
    button.type = 'button';
    button.className = 'tour-progress__step';
    button.textContent = label;
    button.setAttribute('aria-label', label === step.title ? numberedTitle : `${label}. ${numberedTitle}`);
    button.addEventListener('click', () => {
      const tour = activeTour;
      if (tour?.buttons[index] === button && tour.index !== index) showStep(tour, index);
    });
    return button;
  }

  function start(steps) {
    stop();
    if (!steps?.length || activeTour) return;
    const tour = {
      steps: [...steps],
      buttons: steps.map(stepButton),
      index: 0,
      timer: null,
      userPaused: false,
      remaining: stepDuration,
      deadline: 0,
    };
    activeTour = tour;
    progress.replaceChildren(...tour.buttons);
    panel.hidden = false;
    showStep(tour, 0);
  }

  previous.addEventListener('click', () => {
    if (activeTour?.index > 0) showStep(activeTour, activeTour.index - 1);
  });
  pause.addEventListener('click', () => {
    if (!activeTour) return;
    activeTour.userPaused = !activeTour.userPaused;
    syncPlayback();
  });
  next.addEventListener('click', () => {
    if (activeTour) advance(activeTour);
  });
  document.addEventListener('visibilitychange', syncPlayback);

  return { start, stop, isRunning: () => activeTour !== null };
}
