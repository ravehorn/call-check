(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.classList.add('icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }
  const { nearest, format, project, unproject, parseCSV } = Directory;
  const { starts, amenities, stations } = Atlas;
  const map = $('map'), origin = $('origin'), radius = $('radius'), list = $('list');
  const levels = [.65, 1, 1.5, 2.25, 3.5, 5];
  const state = {
    demo: true, items: stations, tags: amenities, origins: starts, center: starts[0], radius: 1000,
    filters: new Set(), results: [], level: 1, selected: null, popup: false, point: null
  };
  let pixelsPerMetre, visible = [], pending = null, readId = 0;
  const announce = msg => { $('status').textContent = msg; };
  const makeNum = (n) => el('span', n < 100 ? 'num' : 'num long', String(n));
  const tagLine = p => p.tags.join(' · ') || (p.note ? p.note : 'Ohne Merkmale');
  const stationLabel = p => p.name + ', ' + format(p.metres);
  const rowFor = id => list.querySelector('[data-id="' + id + '"]');
  const pinFor = id => $('markers').querySelector('[data-id="' + id + '"]');
  document.querySelectorAll('svg.icon').forEach(n => n.setAttribute('aria-hidden', 'true'));

  function setData(data) {
    const demo = !data;
    Object.assign(state, {
      demo, items: data?.items || stations, origins: data?.items || starts, tags: data?.tags || amenities,
      center: data?.items[0] || starts[0], radius: 1000, filters: new Set()
    });
    $('heading').textContent = demo ? 'Radstationen finden' : 'Orte in der Nähe';
    $('intro').textContent = demo ? 'Selbst reparieren in der Modellstadt Kettenau.' :
      data.items.length + ' ' + (data.items.length === 1 ? 'Ort' : 'Orte') + ' aus deiner lokalen CSV.';
    $('mode').replaceChildren(el('span', 'wide', demo ? 'Portfolio-' : 'Eigene '),
      demo ? 'Demo' : 'CSV', el('span', 'wide', demo ? ' · Fiktive Daten' : ' · Lokal'));
    $('map-note').textContent = demo ? 'Fiktive Karte' : 'Distanzraster';
    $('demo').hidden = demo;
    origin.replaceChildren(...state.origins.map((p, i) => new Option(p.name, i)));
    radius.replaceChildren(...(demo ? [250, 500, 1000, 2000, 3000] : [100, 250, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000])
      .map(m => new Option(format(m), m)));
    radius.value = String(state.radius);
    $('options').setAttribute('aria-label', demo ? 'Erforderliche Ausstattung' : 'Erforderliche Merkmale');
    $('options').replaceChildren(...state.tags.map((tag, i) => {
      const b = el('button');
      b.setAttribute('aria-pressed', 'false');
      if (demo) b.append(icon(['pump', 'wrench', 'patch'][i]));
      b.append(el('span', '', tag));
      b.addEventListener('click', () => {
        if (state.filters.has(tag)) state.filters.delete(tag);
        else state.filters.add(tag);
        b.setAttribute('aria-pressed', String(state.filters.has(tag)));
        update();
      });
      return b;
    }));
    update();
  }

  function changeStart(p, alreadyChosen = false) {
    state.center = p;
    if (!alreadyChosen) {
      const index = state.origins.indexOf(p);
      if (index >= 0) origin.value = String(index);
      else {
        const custom = new Option(p.name || 'Kartenpunkt', 'custom');
        origin.querySelector('[value="custom"]')?.remove();
        origin.add(custom);
        origin.value = 'custom';
      }
    }
    origin.title = p.name || 'Kartenpunkt';
    update();
  }

  function makeStart(p) {
    const b = el('button', 'set');
    b.append(icon('target'), 'Als Startpunkt');
    b.addEventListener('click', () => {
      changeStart(state.items.find(q => q.id === p.id));
      origin.focus();
    });
    return b;
  }

  function update() {
    stopPlacing();
    state.level = 1;
    state.selected = null;
    state.popup = false;
    state.results = nearest(state.items, state.center, state.radius, [...state.filters]);
    const n = state.results.length;
    $('count').textContent = n + ' Treffer';
    $('empty').hidden = n > 0;
    origin.title = state.center.name || 'Kartenpunkt';
    list.replaceChildren(...state.results.map((p, i) => {
      const li = el('li');
      const b = el('button', 'row');
      b.dataset.id = p.id;
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-controls', 'd-' + p.id);
      const content = el('span', 'main');
      content.append(el('span', 'entry-name', p.name), el('span', 'sub', tagLine(p)));
      b.append(makeNum(i + 1), content, el('span', 'metres', format(p.metres)), icon('chev'));
      const detail = el('div', 'details');
      detail.id = 'd-' + p.id;
      detail.hidden = true;
      if (p.note && p.tags.length) detail.append(el('p', '', p.note));
      if (p.metres > .1) detail.append(makeStart(p));
      else detail.append(el('p', '', 'Aktueller Startpunkt'));
      b.addEventListener('click', () => select(p.id, false));
      for (const event of ['pointerenter', 'focus', 'pointerleave', 'blur']) {
        b.addEventListener(event, () => pinFor(p.id)?.classList.toggle('highlight', ['focus', 'pointerenter'].includes(event)));
      }
      li.append(b, detail);
      return li;
    }));
    list.parentElement.scrollTop = 0;
    draw();
    announce(origin.title + ' · ' + format(state.radius) + ' · ' + n + ' Treffer.');
  }

  function select(id, popup) {
    stopPlacing();
    const previous = state.selected;
    state.selected = id === previous && popup === state.popup ? null : id;
    state.popup = state.selected !== null && popup;
    if (previous !== null) {
      const b = rowFor(previous);
      b.parentElement.classList.remove('active');
      b.setAttribute('aria-expanded', 'false');
      $('d-' + previous).hidden = true;
    }
    if (state.selected !== null) {
      const b = rowFor(id);
      b.parentElement.classList.add('active');
      $('d-' + id).hidden = popup;
      b.setAttribute('aria-expanded', String(!popup));
      if (popup && window.matchMedia('(min-width:781px)').matches) {
        b.scrollIntoView({ block: 'nearest' });
      } else if (!popup) {
        state.level = 1;
        b.parentElement.scrollIntoView({ block: 'nearest' });
      }
    }
    draw();
  }

  function displayPopup(marker) {
    const popup = $('popup'), { p, number, x, y, group } = marker;
    const h = el('div', 'pophead'), close = el('button', 'iconbutton');
    close.setAttribute('aria-label', 'Details schließen');
    close.append(icon('close'));
    close.addEventListener('click', () => {
      select(p.id, true);
      const target = pinFor(p.id) || $('markers').firstElementChild || $('pick');
      target.focus({ preventScroll: true });
    });
    h.append(makeNum(number), el('span', 'entry-name', p.name), close);
    popup.replaceChildren(h, el('div', 'sub', format(p.metres) + ' · ' + tagLine(p)));
    if (p.note && p.tags.length) popup.append(el('p', '', p.note));
    if (p.metres > .1) popup.append(makeStart(p));
    if (group.length > 1) {
      const next = el('button', 'set', 'Weiterer Treffer hier →');
      next.style.display = 'flex';
      next.addEventListener('click', () => {
        const ordered = [...group].sort((a, b) => a.number - b.number);
        const nextId = ordered[(ordered.indexOf(marker) + 1) % ordered.length].p.id;
        select(nextId, true);
        pinFor(nextId)?.focus({ preventScroll: true });
      });
      popup.append(next);
    }
    popup.hidden = false;
    const bottomSpace = map.clientHeight - y - 38;
    const topSpace = y - 38;
    popup.style.maxHeight = Math.max(topSpace, bottomSpace) + 'px';
    const w = popup.offsetWidth, height = popup.offsetHeight;
    const left = Math.max(12, Math.min(map.clientWidth - w - 12, x - w / 2));
    const top = topSpace >= height ? y - height - 26 : y + 26;
    popup.style.left = left + 'px';
    popup.style.top = Math.max(12, Math.min(top, map.clientHeight - height - 12)) + 'px';
    announce(stationLabel(p) + '. ' + tagLine(p) + '. ' + p.note);
  }

  function draw() {
    const width = map.clientWidth, height = map.clientHeight;
    const small = width < 600;
    const pad = small ? 40 : Math.max(65, Math.min(width, height) * .096);
    const r = Math.max(50, Math.min(width, height) / 2 - pad) * levels[state.level];
    pixelsPerMetre = r / state.radius;
    Atlas.paint($('surface'), state.center, pixelsPerMetre, width, height, state.demo);
    $('radiusCircle').setAttribute('r', r);
    $('plus').disabled = state.level === levels.length - 1;
    $('minus').disabled = state.level === 0;
    const active = document.activeElement;
    const wasPin = $('markers').contains(active);
    const focused = wasPin ? Number(active.dataset.id) : null;
    const proposed = state.results.map((p, i) => {
      const point = project(state.center, p);
      return { p, number: i + 1, x: width / 2 + point.x * pixelsPerMetre,
        y: height / 2 + point.y * pixelsPerMetre, group: [] };
    });
    // When two points overlap, draw one labelled cluster. Selection promotes
    // any individual member. The complete ordered list is always available.
    if (state.selected !== null) proposed.sort((a, b) => Number(b.p.id === state.selected) - Number(a.p.id === state.selected));
    visible = [];
    for (const dot of proposed) {
      if (dot.x < 16 || dot.y < 16 || dot.x > width - 16 || dot.y > height - 16) continue;
      const match = visible.find(v => Math.hypot(dot.x - v.x, dot.y - v.y) < (small ? 34 : 43));
      if (match) match.group.push(dot);
      else { dot.group.push(dot); visible.push(dot); }
    }
    visible.sort((a, b) => a.number - b.number);
    const tabId = visible.find(v => v.p.id === focused)?.p.id ??
      visible.find(v => v.p.id === state.selected)?.p.id ?? visible[0]?.p.id;
    list.querySelectorAll('.hovered').forEach(row => row.classList.remove('hovered'));
    $('markers').replaceChildren(...visible.map(({ p, number, x, y, group }) => {
      const b = el('button', p.metres < .1 ? 'pin origin-pin' : 'pin');
      b.dataset.id = p.id;
      b.style.left = x + 'px'; b.style.top = y + 'px';
      b.tabIndex = p.id === tabId && !state.point ? 0 : -1;
      b.title = number + '. ' + stationLabel(p) + (group.length > 1 ? ', ' + (group.length - 1) + ' weitere' : '');
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(p.id === state.selected));
      b.append(makeNum(number));
      if (group.length > 1) b.append(el('span', 'more', '+' + (group.length - 1)));
      b.addEventListener('click', () => select(p.id, true));
      b.addEventListener('pointerenter', () => rowFor(p.id).classList.add('hovered'));
      b.addEventListener('pointerleave', () => rowFor(p.id).classList.remove('hovered'));
      return b;
    }));
    if (state.demo) trimLabels();
    const current = visible.find(v => v.p.id === state.selected);
    $('popup').hidden = true;
    if (state.popup && current) displayPopup(current);
    if (wasPin) (pinFor(tabId) || $('pick')).focus({ preventScroll: true });
    if (state.point) moveCrosshair(0, 0);
  }

  function trimLabels() {
    // Measure together, then hide in one pass so streets never peek out from
    // behind a partly clipped label, marker or control at narrow widths.
    const box = map.getBoundingClientRect();
    const occupied = Array.from(map.querySelectorAll('.pin,.zoom,#pick,#dot,#map-note,.legend'),
      node => node.getBoundingClientRect());
    const hidden = [];
    for (const label of map.querySelectorAll('.map-labels span')) {
      const r = label.getBoundingClientRect();
      if (r.left < box.left + 5 || r.right > box.right - 5 || r.top < box.top + 5 || r.bottom > box.bottom - 5 ||
          occupied.some(b => r.right + 1 > b.left && b.right + 1 > r.left && r.bottom + 1 > b.top && b.bottom + 1 > r.top)) {
        hidden.push(label);
      } else occupied.push(r);
    }
    hidden.forEach(label => { label.hidden = true; });
  }

  function navigate(event, selector) {
    const entries = Array.from(event.currentTarget.querySelectorAll(selector));
    const i = entries.indexOf(event.target);
    if (i < 0) return;
    const j = ({ Home: 0, End: entries.length - 1, ArrowDown: i + 1, ArrowRight: i + 1,
      ArrowUp: i - 1, ArrowLeft: i - 1 })[event.key];
    if (j === undefined) return;
    event.preventDefault();
    const next = entries[Math.max(0, Math.min(entries.length - 1, j))];
    if (selector === '.pin') {
      entries.forEach(b => { b.tabIndex = b === next ? 0 : -1; });
    }
    next.focus();
  }
  list.addEventListener('keydown', e => navigate(e, '.row'));
  $('markers').addEventListener('keydown', e => navigate(e, '.pin'));
  radius.addEventListener('change', () => { state.radius = Number(radius.value); update(); });
  origin.addEventListener('change', () => {
    if (origin.value !== 'custom') {
      origin.querySelector('[value="custom"]')?.remove();
      changeStart(state.origins[Number(origin.value)], true);
    }
  });
  $('reset').addEventListener('click', () => {
    setData(state.demo ? null : { items: state.items, tags: state.tags });
    origin.focus();
  });
  for (const [id, delta] of [['plus', 1], ['minus', -1], ['fit', 0]]) {
    $(id).addEventListener('click', () => {
      state.level = delta ? Math.max(0, Math.min(levels.length - 1, state.level + delta)) : 1;
      draw();
      if ($(id).disabled) $('fit').focus({ preventScroll: true });
      announce('Kartenansicht ' + Math.round(100 * levels[state.level]) + ' Prozent.');
    });
  }

  function stopPlacing() {
    if (!state.point) return;
    state.point = null;
    map.classList.remove('placing');
    $('placing').hidden = true;
    $('pick').setAttribute('aria-pressed', 'false');
    $('pick').querySelector('span').textContent = 'Start setzen';
    $('markers').inert = false;
  }
  function applyPoint(x, y) {
    const coord = unproject(state.center, x / pixelsPerMetre, y / pixelsPerMetre);
    if (state.demo) {
      const local = project(Atlas.world, coord);
      if (Math.max(Math.abs(local.x), Math.abs(local.y)) > 3500) {
        announce('Punkt außerhalb der Modellstadt. Zurück zum Marktplatz.');
        changeStart(starts[0]);
        $('pick').focus({ preventScroll: true });
        return;
      }
    }
    changeStart(coord);
    $('pick').focus({ preventScroll: true });
  }
  function moveCrosshair(dx, dy) {
    const limit = (v, size) => Math.min(size / 2 - 25, Math.max(25 - size / 2, v));
    const p = state.point;
    p.x = limit(p.x + dx, map.clientWidth);
    p.y = limit(p.y + dy, map.clientHeight);
    $('crosshair').style.left = map.clientWidth / 2 + p.x + 'px';
    $('crosshair').style.top = map.clientHeight / 2 + p.y + 'px';
    const offset = format(Math.abs(p.x) / pixelsPerMetre) + (p.x < 0 ? ' West, ' : ' Ost, ') +
      format(Math.abs(p.y) / pixelsPerMetre) + (p.y < 0 ? ' Nord' : ' Süd');
    $('crosshair').setAttribute('aria-label', 'Start übernehmen. ' + offset);
    if (dx || dy) announce(offset);
  }
  $('pick').addEventListener('click', () => {
    if (state.point) { stopPlacing(); return; }
    if (state.selected !== null) select(state.selected, state.popup);
    state.point = { x: 0, y: 0 };
    map.classList.add('placing');
    $('placing').hidden = false;
    $('pick').setAttribute('aria-pressed', 'true');
    $('pick').querySelector('span').textContent = 'Abbrechen';
    $('markers').inert = true;
    moveCrosshair(0, 0);
    $('crosshair').focus({ preventScroll: true });
  });
  $('crosshair').addEventListener('keydown', e => {
    const steps = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!steps) return;
    e.preventDefault();
    moveCrosshair(...steps.map(n => n * (e.shiftKey ? 30 : 8)));
  });
  for (const id of ['crosshair', 'usePoint']) {
    $(id).addEventListener('click', () => applyPoint(state.point.x, state.point.y));
  }
  map.addEventListener('click', e => {
    if (e.target.closest('button,#place-help,#popup')) return;
    if (!state.point) {
      if (state.popup) select(state.selected, true);
      return;
    }
    const bounds = map.getBoundingClientRect();
    applyPoint(e.clientX - bounds.left - map.clientLeft - map.clientWidth / 2,
      e.clientY - bounds.top - map.clientTop - map.clientHeight / 2);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (state.point) {
      stopPlacing(); $('pick').focus({ preventScroll: true });
    } else if (state.selected !== null) {
      const id = state.selected, fromMap = state.popup;
      select(id, fromMap);
      ((fromMap && pinFor(id)) || rowFor(id)).focus({ preventScroll: true });
    }
  });

  // Imported labels are always text nodes. No HTML parsing, URLs, storage or uploads.
  function clearFile() {
    readId++;
    pending = null;
    $('csv').value = '';
    $('preview').replaceChildren();
    $('useData').hidden = true;
  }
  $('csv').addEventListener('change', async e => {
    const file = e.target.files[0], id = ++readId;
    pending = null;
    const preview = $('preview');
    preview.replaceChildren();
    $('useData').hidden = true;
    if (!file) return;
    try {
      if (file.size > Directory.MAX_BYTES) throw new Error('Datei größer als 256 KB.');
      const bytes = await file.arrayBuffer();
      if (id !== readId) return;
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { throw new Error('Bitte die CSV als UTF-8 speichern.'); }
      const data = parseCSV(text);
      const n = data.items.length;
      preview.append(el('p', '', n + ' gültig · ' + data.issues.length + ' fehlerhaft'));
      if (data.issues.length) {
        const ul = el('ul');
        ul.append(...data.issues.map(issue => el('li', '', issue)));
        preview.append(ul);
      }
      if (n) {
        preview.append(el('p', '', 'Startpunkt · ' + data.items[0].name));
        pending = data;
        $('useData').textContent = (data.issues.length ? 'Nur ' : '') + n + (n === 1 ? ' Ort übernehmen' : ' Orte übernehmen');
        $('useData').hidden = false;
      }
    } catch (error) {
      if (id === readId) preview.replaceChildren(el('p', 'error', error.message));
    }
  });
  $('useData').addEventListener('click', () => {
    if (!pending) return;
    setData(pending);
    $('library').close();
    origin.focus();
  });
  $('demo').addEventListener('click', () => {
    setData(null);
    $('library').close();
    origin.focus();
  });
  $('load').addEventListener('click', () => { clearFile(); $('library').showModal(); });
  $('library').addEventListener('close', clearFile);
  $('help').addEventListener('click', () => $('about').showModal());
  document.querySelectorAll('.dismiss').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

  setData(null);
  new ResizeObserver(draw).observe(map);
})();
