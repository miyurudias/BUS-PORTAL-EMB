// Theme-consistent custom dropdowns backed by native selects for application state.
(() => {
  const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const indexDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  let activeMenu = null;
  let activeClose = null;
  let activePlace = null;

  function enhance(select) {
    if (!(select instanceof HTMLSelectElement) || select.multiple || select.dataset.themedSelectReady || select.hasAttribute('data-native-select')) return;
    select.dataset.themedSelectReady = '1';
    select.classList.add('themed-native-select');
    select.tabIndex = -1;

    const wrapper = document.createElement('div');
    wrapper.className = 'themed-select';
    if (select.classList.contains('glass-select-sm')) wrapper.classList.add('themed-select-compact');
    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'themed-select-trigger';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    const labelElement = select.labels?.[0] || select.closest('.form-group, .calc-field')?.querySelector('label');
    trigger.setAttribute('aria-label', labelElement?.textContent?.trim() || select.getAttribute('aria-label') || 'Choose an option');
    if (select.hasAttribute('data-dialog-initial-focus')) {
      select.removeAttribute('data-dialog-initial-focus');
      trigger.setAttribute('data-dialog-initial-focus', '');
    }
    const menu = document.createElement('div');
    menu.className = 'themed-select-menu';
    menu.setAttribute('role', 'listbox');
    menu.id = (select.id || ('select-' + Math.random().toString(36).slice(2))) + 'Options';
    trigger.setAttribute('aria-controls', menu.id);
    menu.hidden = true;
    const overlay = select.closest('.modal-overlay');

    function update() {
      const option = select.options[select.selectedIndex];
      trigger.setAttribute('aria-label', labelElement?.textContent?.trim() || select.getAttribute('aria-label') || 'Choose an option');
      trigger.replaceChildren();
      const label = document.createElement('span');
      label.textContent = option?.textContent?.trim() || select.getAttribute('placeholder') || '';
      const arrow = document.createElement('i');
      arrow.className = 'fas fa-chevron-down';
      arrow.setAttribute('aria-hidden', 'true');
      trigger.append(label, arrow);
      trigger.disabled = select.disabled;
      trigger.setAttribute('aria-disabled', String(select.disabled));
      menu.replaceChildren();
      [...select.options].filter(item => !item.hidden).forEach(item => {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.className = 'themed-select-option';
        choice.setAttribute('role', 'option');
        choice.setAttribute('aria-selected', String(item.value === select.value));
        choice.disabled = item.disabled;
        choice.dataset.value = item.value;
        const mark = document.createElement('i');
        mark.className = item.value === select.value ? 'fas fa-check' : 'themed-select-option-spacer';
        mark.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = item.textContent.trim();
        choice.append(mark, text);
        menu.appendChild(choice);
      });
    }

    function close(restoreFocus) {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (activeMenu === menu) activeMenu = null;
      if (activeMenu === null) { activeClose = null; activePlace = null; }
      if (restoreFocus) trigger.focus({ preventScroll: true });
    }

    function place() {
      if (menu.classList.contains('themed-select-flow')) return;
      const rect = trigger.getBoundingClientRect();
      const pad = 8;
      const requestedWidth = Number(select.dataset.menuMinWidth) || 0;
      const width = Math.min(Math.max(rect.width, requestedWidth), window.innerWidth - pad * 2);
      const left = Math.max(pad, Math.min(rect.left, window.innerWidth - width - pad));
      menu.style.left = left + 'px';
      menu.style.width = width + 'px';
      const cap = Math.min(320, window.innerHeight - pad * 2);
      const natural = Math.min(menu.scrollHeight, cap);
      const below = window.innerHeight - rect.bottom - pad;
      const above = rect.top - pad;
      const down = below >= Math.min(natural, 220) || below >= above;
      const available = down ? below : above;
      const height = Math.min(natural, Math.max(72, available));
      menu.style.maxHeight = height + 'px';
      menu.style.top = (down ? rect.bottom + 5 : Math.max(pad, rect.top - height - 5)) + 'px';
    }

    function open() {
      if (select.disabled) return;
      if (activeClose && activeMenu !== menu) activeClose(false);
      update();
      const flow = Boolean(overlay && window.matchMedia('(max-width: 768px)').matches);
      menu.classList.toggle('themed-select-flow', flow);
      const host = flow ? wrapper : (overlay || document.body);
      if (menu.parentElement !== host) host.appendChild(menu);
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      activeMenu = menu;
      activeClose = close;
      activePlace = place;
      if (flow) {
        // Scroll only the sheet, never its overlay or the document.
        requestAnimationFrame(() => {
          if (menu.hidden) return;
          const sheet = wrapper.closest('.glass-modal');
          if (!sheet) return;
          const bounds = sheet.getBoundingClientRect();
          const items = menu.getBoundingClientRect();
          const footer = sheet.querySelector('.modal-footer');
          const bottom = Math.min(bounds.bottom, footer?.getBoundingClientRect().top ?? bounds.bottom);
          if (items.bottom > bottom) sheet.scrollTop += items.bottom - bottom + 8;
        });
      }
      else place();
    }

    trigger.addEventListener('click', () => menu.hidden ? open() : close(false));
    trigger.addEventListener('keydown', event => {
      if (['ArrowDown', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        open();
        menu.querySelector('[aria-selected="true"]:not(:disabled)')?.focus({ preventScroll: true });
      } else if (event.key === 'Escape') close(false);
    });
    menu.addEventListener('click', event => {
      const choice = event.target.closest('.themed-select-option');
      if (!choice || choice.disabled) return;
      select.value = choice.dataset.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      close(true);
    });
    menu.addEventListener('keydown', event => {
      const choices = [...menu.querySelectorAll('.themed-select-option:not(:disabled)')];
      const index = choices.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        choices[(index + (event.key === 'ArrowDown' ? 1 : choices.length - 1)) % choices.length]?.focus({ preventScroll: true });
      }
    });
    document.addEventListener('pointerdown', event => {
      const labelClick = [...(select.labels || [])].includes(event.target);
      if (!wrapper.contains(event.target) && !menu.contains(event.target) && !labelClick) close(false);
    });
    select.addEventListener('change', update);
    labelElement?.addEventListener('click', event => { event.preventDefault(); trigger.focus(); trigger.click(); });

    const optionsObserver = new MutationObserver(update);
    optionsObserver.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'label', 'selected', 'value'] });
    for (const [property, descriptor] of [['value', valueDescriptor], ['selectedIndex', indexDescriptor]]) {
      if (!descriptor) continue;
      Object.defineProperty(select, property, {
        configurable: true,
        get() { return descriptor.get.call(this); },
        set(value) { descriptor.set.call(this, value); update(); }
      });
    }
    select.form?.addEventListener('reset', () => requestAnimationFrame(update));
    update();
    wrapper.appendChild(trigger);
  }

  function scan(root) {
    if (root instanceof HTMLSelectElement) enhance(root);
    root.querySelectorAll?.('select:not([data-native-select])').forEach(enhance);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => scan(document));
  else scan(document);
  window.addEventListener('resize', () => { if (activeMenu && activePlace) activePlace(); });
  window.addEventListener('scroll', () => { if (activeMenu && activePlace) activePlace(); }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeClose) {
      event.preventDefault();
      event.stopImmediatePropagation();
      activeClose(true);
    }
  });
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === Node.ELEMENT_NODE) scan(node);
  }))).observe(document.documentElement, { childList: true, subtree: true });
})();
