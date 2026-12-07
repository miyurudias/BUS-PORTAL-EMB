(() => {
  const overlays = [...document.querySelectorAll('.modal-overlay')];
  const focusable = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';
  const visibleControls = overlay => [...overlay.querySelectorAll(focusable)].filter(el => el.getClientRects().length && !el.closest('[inert]'));
  let active;
  let trigger;
  const inerted = new Set();

  function syncOverlay() {
    const next = [...overlays].reverse().find(overlay => overlay.classList.contains('active')) || null;
    if (next === active) return;
    inerted.forEach(element => { element.inert = false; });
    inerted.clear();
    if (active) {
      active.inert = true;
      if (!next) trigger?.focus();
    }
    if (next) {
      trigger = document.activeElement;
      next.inert = false;
      for (const sibling of document.body.children) {
        if (sibling !== next && !sibling.inert && !sibling.contains(next)) {
          sibling.inert = true;
          inerted.add(sibling);
        }
      }
      const initial = next.querySelector('[data-dialog-initial-focus]') || visibleControls(next)[0];
      // Move focus as soon as the modal becomes active. The animation-frame pass
      // below keeps a fallback for browsers that apply inert/display later.
      initial?.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        if (active === next && next.classList.contains('active')) initial?.focus();
      });
    }
    active = next;
  }

  const overlayObserver = new MutationObserver(syncOverlay);
  for (const overlay of overlays) {
    overlay.inert = !overlay.classList.contains('active');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    const heading = overlay.querySelector('.modal-title[id]');
    if (heading) overlay.setAttribute('aria-labelledby', heading.id);
    overlayObserver.observe(overlay, { attributes: true, attributeFilter: ['class'] });
  }
  document.addEventListener('keydown', event => {
    if (!active) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      const close = active.querySelector('.modal-close-btn');
      if (close) close.click();
      else if (active === document.getElementById('passengerHelp')) active.close();
    }
    if (event.key !== 'Tab') return;
    const controls = visibleControls(active);
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement === edge) {
      event.preventDefault();
      (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
    }
  });

  // Reduce the third-party helper's bulky settings panel to an accessible,
  // three-stop speed picker while retaining its existing conversion logic.
  function configureTypingSpeedPopup() {
    const container = document.querySelector('.sinhala-toggle-container');
    const popup = container?.querySelector('.speed-settings-popup');
    const settings = container?.querySelector('.settings-icon');
    const group = popup?.querySelector('.speed-labels');
    if (!container || !popup || !settings || !group) return;

    const sinhala = document.documentElement.lang === 'si';
    const heading = popup.querySelector('.speed-settings-content h4');
    const headingText = sinhala ? 'ලිවීමේ වේගය' : 'Typing speed';
    // Avoid retriggering this body-subtree observer with an identical text write.
    if (heading && heading.textContent !== headingText) heading.textContent = headingText;
    popup.setAttribute('role', 'group');
    popup.setAttribute('aria-label', sinhala ? 'ලිවීමේ වේග සැකසුම' : 'Typing speed settings');
    settings.setAttribute('role', 'button');
    settings.setAttribute('tabindex', '0');
    settings.setAttribute('aria-label', sinhala ? 'ලිවීමේ වේගය සකසන්න' : 'Set typing speed');
    settings.setAttribute('aria-controls', popup.id);
    settings.setAttribute('aria-expanded', String(popup.classList.contains('active')));
    if (!settings.dataset.keyboardReady) {
      settings.dataset.keyboardReady = 'true';
      settings.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          settings.click();
        }
      });
    }

    group.removeAttribute('role');
    group.removeAttribute('aria-hidden');
    const labels = [...group.querySelectorAll('.speed-label')];
    const compactNames = sinhala ? ['මන්ද', 'මධ්‍ය', 'වේග'] : ['Slow', 'Normal', 'Fast'];
    const spokenNames = sinhala ? ['මන්දගාමී', 'මධ්‍යම', 'වේගවත්'] : ['Slow', 'Normal', 'Fast'];
    labels.forEach((label, index) => {
      label.setAttribute('role', 'button');
      label.setAttribute('aria-label', spokenNames[index]);
      label.setAttribute('tabindex', '0');
      label.setAttribute('aria-pressed', String(popup.querySelector('.speed-slider')?.value === String(index)));
      label.querySelector('svg')?.setAttribute('aria-hidden', 'true');
      if (label.dataset.compactText !== compactNames[index]) {
        label.replaceChildren(document.createTextNode(compactNames[index]));
        label.dataset.compactText = compactNames[index];
      }
      if (!label.dataset.selectableStop) {
        label.dataset.selectableStop = 'true';
        const selectStop = () => {
          const range = popup.querySelector('.speed-slider');
          if (!range) return;
          range.value = String(index);
          range.dispatchEvent(new Event('input', { bubbles: true }));
          range.dispatchEvent(new Event('change', { bubbles: true }));
        };
        label.addEventListener('click', selectStop);
        label.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStop(); }
        });
      }
    });

    const slider = popup.querySelector('.speed-slider');
    if (slider) {
      slider.min = '0';
      slider.max = '2';
      slider.step = '1';
      slider.setAttribute('aria-label', sinhala ? 'ලිවීමේ වේගය' : 'Typing speed');
      const updateSliderDescription = () => {
        const speed = slider.value === '0' ? 0 : slider.value === '2' ? 2 : 1;
        slider.value = String(speed);
        slider.style.setProperty('--speed-progress', `${speed * 50}%`);
        slider.setAttribute('aria-valuetext', spokenNames[speed]);
        labels.forEach((label, index) => label.setAttribute('aria-pressed', String(index === speed)));
      };
      if (!slider.dataset.accessibleStops) {
        slider.dataset.accessibleStops = 'true';
        slider.addEventListener('input', updateSliderDescription);
        slider.addEventListener('change', updateSliderDescription);
      }
      updateSliderDescription();
    }
  }
  const typingPopupObserver = new MutationObserver(configureTypingSpeedPopup);
  typingPopupObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  configureTypingSpeedPopup();
  document.addEventListener('keydown', event => {
    const container = document.querySelector('.sinhala-toggle-container');
    const popup = container?.querySelector('.speed-settings-popup.active');
    if (event.key === 'Escape' && popup) {
      event.preventDefault();
      popup.classList.remove('active');
      container.querySelector('.settings-icon')?.focus();
    }
  });

  const help = document.getElementById('passengerHelp');
  if (!help) return;
  const invitation = document.getElementById('helpInvitation');
  const sidebar = document.getElementById('appSidebar');
  const menuButtons = [...document.querySelectorAll('[aria-controls="appSidebar"]')];
  new MutationObserver(() => {
    const open = sidebar.classList.contains('open');
    menuButtons.forEach(button => {
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close navigation and settings menu' : 'Open navigation and settings menu');
    });
    if (open) requestAnimationFrame(() => sidebar.classList.contains('open') && sidebar.querySelector('button')?.focus());
    else if (sidebar.contains(document.activeElement)) menuButtons[0]?.focus();
  }).observe(sidebar, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      window.toggleSidebar(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = [...sidebar.querySelectorAll(focusable)].filter(el => el.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });

  const quickDirection = document.getElementById('quickDirection');
  const filterDirection = document.getElementById('directionFilterSelect');
  quickDirection.addEventListener('change', () => {
    filterDirection.value = quickDirection.value;
    filterDirection.dispatchEvent(new Event('change', { bubbles: true }));
  });
  function syncDirection() {
    document.getElementById('directionShortcut').hidden = document.getElementById('faresSection').style.display !== 'none';
  }
  new MutationObserver(syncDirection).observe(document.getElementById('faresSection'), { attributes: true, attributeFilter: ['style'] });
  syncDirection();
  function translate() {
    const english = document.documentElement.lang === 'en';
    const labels = {
      quickDirectionLabel: english ? 'Direction' : 'දිශාව',
      mobileBooking: english ? 'Booking' : 'වෙන්කිරීම්',
      mobileMore: english ? 'More' : 'තවත්',
      helpLabel: english ? 'Help' : 'උදව්',
      helpTitle: english ? 'Using EMB Buses' : 'EMB Buses භාවිතය',
      helpInvitationText: english ? 'First time here?' : 'පළමු වරට පැමිණියාද?',
      startHelp: english ? 'New here? View guide' : 'භාවිත මාර්ගෝපදේශය',
      skipHelp: english ? 'Dismiss' : 'වසන්න',
      helpDone: english ? 'Done' : 'අවසන්',
      appUpdateText: english ? 'A new version is ready.' : 'යෙදුමේ නව සංස්කරණයක් සූදානම්.',
    };
    Object.entries(labels).forEach(([id, value]) => { document.getElementById(id).textContent = value; });
    document.querySelector('[data-update-apply]').textContent = english ? 'Update now' : 'දැන් යාවත්කාලීන කරන්න';
    document.querySelector('[data-update-dismiss]').setAttribute('aria-label', english ? 'Dismiss app update' : 'යාවත්කාලීන දැනුම්දීම වසන්න');
    document.getElementById('searchInput').setAttribute('aria-label', english ? 'Search timetable' : 'කාලසටහන සොයන්න');
    quickDirection.replaceChildren(...[...filterDirection.options].map(option => option.cloneNode(true)));
    quickDirection.value = filterDirection.value;
    const steps = english
      ? ['Search by destination, route number, or time.', 'Use Filters to choose a direction or service type. Open Fares or Booking for your next step.', 'Open More to find installation options. Offline availability depends on data saved on this device.']
      : ['ගමනාන්තය, මාර්ග අංකය හෝ වේලාව අනුව සොයන්න.', 'දිශාව හෝ සේවා වර්ගය තේරීමට පෙරහන් භාවිත කරන්න. ගාස්තු සහ ආසන වෙන්කිරීම්ද මෙහි ඇත.', 'ස්ථාපන විකල්ප සඳහා තවත් මෙනුව විවෘත කරන්න.'];
    document.getElementById('helpSteps').replaceChildren(...steps.map(step => {
      const item = document.createElement('li');
      item.textContent = step;
      return item;
    }));
  }
  function dismissHelp() {
    invitation.hidden = true;
    try { localStorage.setItem('emb_help_seen', '1'); } catch {}
  }
  let seen = true;
  try { seen = !!localStorage.getItem('emb_help_seen'); } catch {}
  invitation.hidden = seen;
  document.getElementById('skipHelp').addEventListener('click', dismissHelp);
  document.getElementById('startHelp').addEventListener('click', () => help.showModal());
  document.getElementById('helpBtn').addEventListener('click', () => help.showModal());
  help.addEventListener('close', dismissHelp);
  new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  translate();
})();
