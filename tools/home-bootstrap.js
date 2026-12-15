// The menu can receive input while the deferred game scripts are still downloading.
(() => {
  const home = document.getElementById('home');
  const status = document.getElementById('opening-choice');
  const welcome = document.getElementById('school-welcome');
  const error = document.getElementById('opening-error');
  const saves = document.getElementById('home-saves');
  const resume = document.getElementById('home-continue');
  const options = [...home.querySelectorAll('#school-welcome button, #home-continue, .home-grid button, .ticket-tools button')];
  const onMenu = () => !location.hash || location.hash === '#home';
  const optionKey = button => button.id || button.dataset.enterMode;
  const listeners = new AbortController();
  const listen = (node, type, fn) => node.addEventListener(type, fn, {signal:listeners.signal});
  let choice = null, padFrame = 0, repeat, lastDirection = '';
  const heldButtons = new Map();

  function select(button) {
    choice?.removeAttribute('data-opening');
    choice = button || null;
    if (!choice) { status.textContent = ''; return; }
    choice.setAttribute('data-opening', '');
    const label = choice.querySelector('.ticket-corner, b') || choice;
    status.textContent = choice === resume ? 'Opening saved game…' : choice.id === 'welcome-dismiss' ? 'Skipping tutorial…' :
      'Opening ' + (choice.id === 'welcome-play' ? 'Fight School' : label.textContent.trim()) + '…';
  }

  // These small records can offer Continue immediately. The game checks and ranks the full saves on entry.
  function saved(store, key) {
    try { return JSON.parse(store.getItem('dog-fight-3.' + key)); } catch { return null; }
  }
  function hasProgress() {
    try {
      const school = saved(localStorage, 'school');
      if (saved(localStorage, 'stock-ready') || school?.started && (!school.firstFightDone || school.rematch || school.passed?.length < 10)) return true;
      const yard = saved(localStorage, 'last-dispatch.v1'), night = saved(localStorage, 'night-mail.v1');
      if (yard?.started && (!yard.complete || yard.pending || !night?.complete || night.pending)) return true;
      const shift=saved(localStorage,'lantern-shift.v1');
      if (Number.isInteger(shift) && shift>=0 && shift<4) return true;
      if (['pip','brisket','noodle','clover','fern','otis'].some(dog => saved(localStorage, 'cup.' + dog)?.active)) return true;
    } catch {}
    try {
      const bracket = saved(sessionStorage, 'tournament.1');
      return bracket?.started && bracket.results?.length < bracket.players?.length - 1;
    } catch { return false; }
  }
  let checkpoint = false;
  function prepareMenu() {
    select(null);
    home.inert = !onMenu();
    let fresh = false;
    try { fresh = !Object.keys(localStorage).some(key => key.startsWith('dog-fight-3.')); } catch {}
    saves.hidden = !onMenu() || !(checkpoint || hasProgress());
    welcome.hidden = !onMenu() || !fresh || !saves.hidden;
    home.classList.toggle('has-welcome', !welcome.hidden);
    home.classList.toggle('has-saves', !saves.hidden);
    if (document.activeElement === document.body) {
      if (!saves.hidden) resume.focus({preventScroll:true});
      else if (!welcome.hidden) document.getElementById('welcome-play').focus({preventScroll:true});
    }
  }
  prepareMenu();
  listen(window, 'hashchange', prepareMenu);
  // A suspended mission can be the only save. Never create an empty database while looking for it.
  async function findCheckpoint() {
    const dbName = 'dog-fight-3.suspended';
    if (!saves.hidden || !onMenu() || !(await window.indexedDB?.databases?.())?.some(db => db.name === dbName) || listeners.signal.aborted) return;
    const opening = indexedDB.open(dbName);
    opening.onupgradeneeded = () => opening.transaction.abort();
    opening.onsuccess = () => {
      const db = opening.result;
      if (db.objectStoreNames.contains('headers') && !listeners.signal.aborted) {
        const count = db.transaction('headers').objectStore('headers').count();
        count.onsuccess = () => {
          checkpoint = count.result > 0;
          if (checkpoint && onMenu() && !choice && !listeners.signal.aborted) prepareMenu();
        };
      }
      db.close();
    };
  }
  findCheckpoint().catch(() => {});
  function moveFocus(direction) {
    if (!window.FightControls || !onMenu() || error.open) return;
    const visible = options.filter(button => !button.closest('[hidden]') && button.getClientRects().length);
    const current = visible.indexOf(document.activeElement);
    if (current < 0) { visible[0].focus(); return; }
    const bounds = visible.map(button => button.getBoundingClientRect());
    const rect = bounds[current], horizontal = direction === 'left' || direction === 'right';
    const lane = horizontal ? (rect.top + rect.bottom) / 2 : (rect.left + rect.right) / 2;
    visible[FightControls.menuNeighbor(bounds, current, direction, lane)].focus();
  }
  function pads() {
    return window.FightControls?.readPads() || [];
  }
  const buttons = pad => Number(!!pad.buttons[0]?.pressed) | (Number(!!pad.buttons[1]?.pressed) << 1);
  function readPads(time) {
    padFrame = 0;
    const connected = pads();
    if (!connected.length) { heldButtons.clear(); return; }
    let pressed = 0, direction = '';
    for (const pad of connected) {
      const held = buttons(pad);
      pressed |= held & ~(heldButtons.get(pad.index) || 0);
      heldButtons.set(pad.index, held);
      direction ||= FightControls.menuDirection(pad, lastDirection);
    }
    lastDirection = direction;
    if ((pressed || direction) && (onMenu() || error.open)) {
      document.body.classList.add('pad-navigation');
      if (error.open) {
        if (pressed & 1) document.getElementById('opening-retry').click();
      } else {
        if (repeat.poll(direction, 'opening', time / 1000)) moveFocus(direction);
        if (pressed & 2) select(null);
        else if (pressed & 1) (options.includes(document.activeElement) ? document.activeElement :
          options.find(button => !button.closest('[hidden]')))?.click();
      }
    } else repeat.poll('', '', time / 1000);
    padFrame = requestAnimationFrame(readPads);
  }
  function connectPad() {
    if (!padFrame && window.FightControls && pads().length) {
      repeat = new FightControls.MenuRepeat();
      padFrame = requestAnimationFrame(readPads);
    }
  }
  listen(document.getElementById('menu-controls'), 'load', connectPad);
  listen(window, 'gamepadconnected', connectPad);
  listen(home, 'click', event => {
    const button = event.target.closest('button');
    if (!onMenu() || !options.includes(button)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    select(button);
  });
  let keyboard;
  function savedKeys() {
    if (!keyboard) {
      let layout;
      try { layout = saved(localStorage, 'controls'); } catch {}
      keyboard = FightControls.load(layout).keyboard;
    }
    return keyboard;
  }
  listen(window, 'keydown', event => {
    if (event.key === 'Escape' && !error.open) select(null);
    if (!onMenu() || error.open || !window.FightControls || event.altKey || event.metaKey ||
        event.ctrlKey && !event.code.startsWith('Control') || event.target.closest?.('input,select,textarea,[contenteditable=true]')) return;
    const action = FightControls.homeKey(event.code, savedKeys()) ||
      (/^Arrow(Up|Down|Left|Right)$/.test(event.key) ? event.key.slice(5).toLowerCase() : '');
    if (!action) return;
    event.preventDefault();
    if (action === 'attack') {
      if (!event.repeat) (options.includes(document.activeElement) ? document.activeElement : options.find(b => !b.closest('[hidden]')))?.click();
    } else if (action === 'special') select(null);
    else moveFocus(action);
  });
  // A retry belongs to this tab, history entry and URL. Consume it once.
  const retry = history.state?.dogFightOpening;
  if (retry) {
    const {dogFightOpening, ...rest} = history.state;
    try { history.replaceState(rest, ''); } catch {}
    if (onMenu() && retry.url === location.href)
      select(options.find(button => optionKey(button) === retry.key && (button === resume || !button.closest('[hidden]'))));
  }
  listen(document, 'dogfight-ready', event => {
    const selected = choice;
    listeners.abort();
    cancelAnimationFrame(padFrame);
    for (const pad of heldButtons.size ? pads() : []) {
      const held = buttons(pad) & (heldButtons.get(pad.index) || 0);
      if (held) event.detail.consumePad(pad.index, held);
    }
    home.inert = false;
    select(null);
    if (onMenu() && selected === resume) event.detail.resumeLatest();
    else if (onMenu() && selected && !selected.disabled && !selected.closest('[hidden]')) selected.click();
  });
  listen(document, 'DOMContentLoaded', () => {
    document.getElementById('opening-retry').onclick = () => {
      if (choice && onMenu()) {
        try { history.replaceState({...history.state, dogFightOpening:{url:location.href, key:optionKey(choice)}}, ''); } catch {}
      }
      location.reload();
    };
    error.oncancel = event => event.preventDefault();
    error.showModal();
    document.getElementById('opening-retry').focus();
  });
})();
