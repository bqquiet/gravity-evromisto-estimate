function createRoomBrowser({ list, markers, highlight, readout, formatArea, onSelect }) {
  let rooms = [];
  let selected = null;
  let highlightEntrance;

  function makeButton(className, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    return button;
  }

  function locate(node, room) {
    node.style.setProperty('--x', `${room.x}%`);
    node.style.setProperty('--y', `${room.y}%`);
  }

  function refresh() {
    for (const control of [...list.querySelectorAll('button'), ...markers.querySelectorAll('button')]) {
      control.setAttribute('aria-pressed', String(control.dataset.room === (selected?.id || '')));
    }
    readout.hidden = !selected;
    highlight.hidden = !selected;
    if (!selected) return;
    readout.textContent = `${selected.name} · ${formatArea(selected.area)}`;
    locate(highlight, selected);
    if (highlight.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      highlightEntrance?.cancel();
      highlightEntrance = highlight.animate(
        [{ opacity: .35, transform: 'translate(-50%, -50%) scale(.72)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }],
        { duration: 460, easing: 'cubic-bezier(.22,.61,.36,1)' },
      );
    }
  }

  function choose(id, fromList = false, notify = true) {
    selected = rooms.find((room) => room.id === id) || null;
    refresh();
    if (notify) onSelect(selected, fromList);
  }

  function setRooms(items, selectedId) {
    rooms = items;
    selected = rooms.find((room) => room.id === selectedId) || null;
    const whole = makeButton('room-link room-link-all', 'Увесь план');
    whole.dataset.room = '';
    list.replaceChildren(whole);
    markers.replaceChildren();

    for (const room of rooms) {
      const areaText = formatArea(room.area);
      const row = makeButton('room-link', '');
      const name = document.createElement('span');
      const area = document.createElement('strong');
      name.textContent = room.name;
      area.textContent = areaText;
      row.append(name, area);
      row.dataset.room = room.id;
      list.append(row);

      const leader = document.createElement('span');
      leader.className = 'marker-leader';
      leader.setAttribute('aria-hidden', 'true');
      const marker = makeButton('hotspot room-marker', '');
      marker.dataset.room = room.id;
      marker.setAttribute('aria-label', `${room.name} · ${areaText}`);
      marker.title = `${room.name} · ${areaText}`;
      locate(leader, room);
      locate(marker, room);
      markers.append(leader, marker);
    }
    refresh();
  }

  function handleClick(event) {
    const control = event.target.closest('button[data-room]');
    if (!control) return;
    const fromList = event.currentTarget === list;
    const fromPointer = event.detail > 0;
    choose(control.dataset.room, fromList && fromPointer);
    if (fromList && !fromPointer) control.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  list.addEventListener('click', handleClick);
  markers.addEventListener('click', handleClick);

  return { setRooms, choose, getSelection: () => selected };
}
