// Admin & Employee Panel Controller (SQLite REST + Pagination + Auth CRUD)

const admState = {
  lang: localStorage.getItem('embilipitiya_lang') || 'si',
  theme: localStorage.getItem('theme') === 'dark' ? 'dark' : 'light',
  accent: 'purple',
  activeTab: 'buses',

  busSearch: '',
  busCategory: 'all',
  busDirection: 'all',
  busService: 'all',
  busSort: 'time',
  busPage: 1,
  busPerPage: 15,
  busItems: [],

  fareSearch: '',
  fareRoute: 'all',
  farePage: 1,
  farePerPage: 15,
  fareItems: [],

  sessionChanges: [],
  fbLoadedItems: [],
  fbSingleEntry: null
};

let admBusSearchTimer = null;
let admFareSearchTimer = null;

function focusAfterDialogOpens(controlId) {
  const control = document.getElementById(controlId);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (control?.closest('.modal-overlay.active')) control.focus({ preventScroll: true });
  }));
}

document.addEventListener('DOMContentLoaded', () => {
  applyTheme(admState.theme);
  applyAccentColor(admState.accent);
  loadSessionChanges();
  setAdminLanguage(admState.lang, false);
  setupAdminListeners();
  loadAdminBuses();
  loadAdminFares();
  initDesktopSinglishKeyboard();
  if (window.ADMIN_BOOT?.user?.role === 'admin') {
    loadAdminUsers();
  }
});

function csrfHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-CSRF-TOKEN': window.ADMIN_BOOT?.csrfToken || ''
  };
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  let icon = 'info-circle';
  if (type === 'success') icon = 'check-circle';
  if (type === 'warning') icon = 'exclamation-triangle';
  if (type === 'danger') icon = 'times-circle';
  toast.innerHTML = `<i class="fas fa-${icon}"></i> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function requestAdminConfirmation({ title, description, confirmLabel, destructive = true }) {
  const dialog = document.getElementById('adminConfirmDialog');
  if (!dialog) return Promise.resolve(window.confirm(`${title}\n\n${description}`));
  document.getElementById('adminConfirmTitle').textContent = title;
  document.getElementById('adminConfirmDescription').textContent = description;
  document.getElementById('adminConfirmCancel').textContent = admState.lang === 'en' ? 'Cancel' : 'අවලංගු කරන්න';
  document.getElementById('adminConfirmAccept').textContent = confirmLabel;
  document.getElementById('adminConfirmAccept').classList.toggle('glass-btn-danger', destructive);
  document.getElementById('adminConfirmAccept').classList.toggle('glass-btn-primary', !destructive);
  return new Promise(resolve => {
    const finish = () => {
      dialog.removeEventListener('close', onClose);
      resolve(dialog.returnValue === 'confirm');
    };
    const onClose = () => finish();
    dialog.addEventListener('close', onClose, { once: true });
    dialog.showModal();
  });
}

function requestAdminPassword(username) {
  const dialog = document.getElementById('adminPasswordDialog');
  const input = document.getElementById('adminPasswordInput');
  const isEn = admState.lang === 'en';
  document.getElementById('adminPasswordTitle').textContent = isEn ? `Reset password for ${username}` : `${username} සඳහා මුරපදය යළි සකසන්න`;
  document.getElementById('adminPasswordDescription').textContent = isEn ? 'Choose a temporary password with at least 6 characters.' : 'අවම වශයෙන් අක්ෂර 6ක් ඇති තාවකාලික මුරපදයක් තෝරන්න.';
  document.getElementById('adminPasswordLabel').textContent = isEn ? 'New temporary password' : 'නව තාවකාලික මුරපදය';
  document.getElementById('adminPasswordCancel').textContent = isEn ? 'Cancel' : 'අවලංගු කරන්න';
  document.getElementById('adminPasswordAccept').textContent = isEn ? 'Save password' : 'මුරපදය සුරකින්න';
  input.value = '';
  return new Promise(resolve => {
    const form = document.getElementById('adminPasswordForm');
    const submit = event => { event.preventDefault(); dialog.close(input.value); };
    const close = () => {
      form.removeEventListener('submit', submit);
      dialog.removeEventListener('close', onClose);
      resolve(dialog.returnValue || null);
    };
    const onClose = () => close();
    form.addEventListener('submit', submit);
    dialog.addEventListener('close', onClose, { once: true });
    document.getElementById('adminPasswordCancel').onclick = () => dialog.close('');
    dialog.showModal();
    input.focus();
  });
}

// Theme & Language
function applyTheme(theme) {
  admState.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    const isDark = theme === 'dark';
    btn.setAttribute('aria-checked', String(isDark));
    btn.setAttribute('aria-label', admState.lang === 'en'
      ? `${isDark ? 'Dark' : 'Light'} theme. Switch to ${isDark ? 'light' : 'dark'}.`
      : `${isDark ? 'අඳුරු' : 'ආලෝක'} තේමාව. ${isDark ? 'ආලෝක' : 'අඳුරු'} තේමාවට මාරු කරන්න.`);
    const label = document.getElementById('adminThemeLabel');
    if (label) label.textContent = admState.lang === 'en'
      ? (isDark ? 'Dark' : 'Light')
      : (isDark ? 'අඳුරු' : 'ආලෝක');
    btn.querySelector('.admin-theme-thumb')?.replaceChildren(Object.assign(document.createElement('i'), {
      className: `fas ${isDark ? 'fa-moon' : 'fa-sun'}`, ariaHidden: 'true'
    }));
  }
}

window.toggleTheme = function() {
  applyTheme(admState.theme === 'dark' ? 'light' : 'dark');
};

function applyAccentColor() {
  admState.accent = 'purple';
  document.documentElement.setAttribute('data-accent', 'purple');
}

window.setAdminLanguage = function(lang, notify = true) {
  admState.lang = lang;
  localStorage.setItem('embilipitiya_lang', lang);
  document.documentElement.setAttribute('lang', lang);
  document.getElementById('langBtnSi')?.classList.toggle('active', lang === 'si');
  document.getElementById('langBtnEn')?.classList.toggle('active', lang === 'en');

  const isEn = lang === 'en';
  const isAdm = window.ADMIN_BOOT?.user?.role === 'admin';
  const map = {
    adminSummaryLabel: isEn ? 'Overview' : 'දළ විශ්ලේෂණය',
    adminBrandTitleFull: isEn ? 'Admin & Staff Control Panel' : 'පාලන පුවරුව (Admin & Staff Panel)',
    viewPublicBtnText: isEn ? 'View Passenger Portal' : 'මගී ද්වාරය බලන්න',
    adminLogoutText: isEn ? 'Logout' : 'පිටවීම',
    admLblTotal: isEn ? 'Total Buses' : 'සමස්ත බස් වාර',
    admLblExpressway: isEn ? 'Expressway' : 'දක්ෂිණ අධිවේගී',
    admLblRoute03: isEn ? 'Route 03' : '03 පරණ පාර',
    admLblRoute122: isEn ? 'Route 122' : '122 අලුත් පාර',
    admLblFares: isEn ? 'Fare Stages' : 'ගාස්තු සටහන්',
    admTabBusesText: isEn ? 'Manage Bus Schedules' : 'බස් කාලසටහන් කළමනාකරණය',
    admTabFaresText: isEn ? 'Manage Bus Fares' : 'බස් ගාස්තු කළමනාකරණය',
    admTabToolsText: isEn ? 'Backup / Import / Reset' : 'Backup / Import / Reset',
    admTabAccountText: isEn ? 'My account' : 'මගේ ගිණුම',
    adminStaffLabel: isEn ? 'Staff accounts' : 'සේවක ගිණුම්',
    admAddBusBtnText: isEn ? 'Add New Bus' : 'නව බස් රථයක් එක්කරන්න',
    admAddFareBtnText: isEn ? 'Add Fare Stage' : 'නව ගාස්තුවක් එක්කරන්න',
    admFaresTitleText: isEn ? 'Bus Fares Editor' : 'බස් ගාස්තු සංස්කරණය',
    chgUserTitle: isEn ? 'Change My Username' : 'පරිශීලක නාමය වෙනස් කිරීම (Change Username)',
    btnSaveUsernameText: isEn ? 'Update Username' : 'Update Username',
    chgPwdTitle: isEn ? 'Change My Password' : 'මගේ මුරපදය වෙනස් කිරීම',
    empMgmtTitle: isEn ? 'Staff Accounts' : 'සේවක ගිණුම් කළමනාකරණය',
    toolExportTitle: isEn ? 'SQLite Backup (JSON Export)' : 'SQLite දත්ත Backup (JSON Export)',
    toolImportTitle: isEn ? 'Restore from JSON File' : 'දත්ත ගොනුවක් ආයාත කිරීම (JSON Import)',
    toolResetTitle: isEn ? 'Reset Factory Defaults' : 'මුල් නිල දත්ත වලට යළි සකසන්න (Factory Reset)',
    admFbCaptionBtnText: isEn ? 'FB Post Caption' : 'FB Post Caption',
    fbModalTitleText: isEn ? 'Facebook Post Caption Summary' : 'Facebook Post Caption සාරාංශය',
    fbSourceLabel: isEn ? 'Schedules to Include (Source):' : 'ඇතුළත් කළ යුතු කාලසටහන් (Source):',
    fbLangLabel: isEn ? 'Caption Language:' : 'Caption භාෂාව (Post Language):',
    fbNoteLabel: isEn ? 'Announcement / Custom Note (Optional):' : 'විශේෂ නිවේදනය / සටහන (Optional):',
    fbOptViaText: isEn ? 'Via Route Towns' : 'හරහා (Via Route)',
    fbOptDetailsText: isEn ? 'Bus Name / Plate' : 'බස් නම / අංකය',
    fbOptBookingText: isEn ? 'Booking Phone / Link' : 'දුරකථන / ආසන වෙන්කිරීම්',
    fbCopyBtnText: isEn ? 'Copy Caption' : 'Copy Caption',
    fbClearBtnText: isEn ? 'Clear Changes' : 'වෙනස්කම් ඉවත් කරන්න'
  };
  for (const [id, text] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  const ariaMap = isEn ? {
    admBusCategory: 'Filter bus schedules by route', admBusDirection: 'Filter bus schedules by direction',
    admBusService: 'Filter bus schedules by service type', admBusSort: 'Sort bus schedules',
    admBusPerPage: 'Bus schedules per page', admFareRouteFilter: 'Filter fares by route',
    admFarePerPage: 'Fare records per page', admFareSearch: 'Search fares', admBusSearch: 'Search bus schedules'
  } : {
    admBusCategory: 'මාර්ගය අනුව බස් කාලසටහන් පෙරහන් කරන්න', admBusDirection: 'දිශාව අනුව බස් කාලසටහන් පෙරහන් කරන්න',
    admBusService: 'සේවා වර්ගය අනුව බස් කාලසටහන් පෙරහන් කරන්න', admBusSort: 'බස් කාලසටහන් අනුපිළිවෙල',
    admBusPerPage: 'පිටුවකට බස් කාලසටහන් ගණන', admFareRouteFilter: 'මාර්ගය අනුව ගාස්තු පෙරහන් කරන්න',
    admFarePerPage: 'පිටුවකට ගාස්තු ගණන', admFareSearch: 'ගාස්තු සොයන්න', admBusSearch: 'බස් කාලසටහන් සොයන්න'
  };
  for (const [id, label] of Object.entries(ariaMap)) document.getElementById(id)?.setAttribute('aria-label', label);
  const perPageLabel = document.getElementById('admFarePerPageLabel');
  if (perPageLabel) perPageLabel.textContent = isEn ? 'Rows per page' : 'පිටුවකට පේළි';
  const fareSearch = document.getElementById('admFareSearch');
  if (fareSearch) fareSearch.placeholder = isEn ? 'Search route, destination, or fare…' : 'මාර්ගය, ගමනාන්තය හෝ ගාස්තුව සොයන්න…';
  applyTheme(admState.theme);

  renderAdminBusTable();
  renderAdminFareTable();
  if (notify) {
    showToast(isEn ? 'Switched to English' : 'භාෂාව සිංහලට මාරු කරන ලදී', 'success');
  }
};

window.switchAdminTab = function(tab) {
  admState.activeTab = tab;
  document.querySelectorAll('[data-admin-tab]').forEach(btn => {
    const selected = btn.getAttribute('data-admin-tab') === tab;
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-selected', String(selected));
    btn.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll('.admin-panel-section').forEach(sec => {
    sec.style.display = sec.id === `panel-${tab}` ? 'block' : 'none';
  });
  window.refreshAdminSinglishPlacement?.();
};

const adminMobileLayout = window.matchMedia('(max-width: 768px)');
const adminSummary = document.getElementById('adminSummaryDisclosure');
adminSummary.open = !adminMobileLayout.matches;
adminMobileLayout.addEventListener('change', event => { adminSummary.open = !event.matches; });

const adminTabs = [...document.querySelectorAll('[data-admin-tab]')];
adminTabs.forEach((tab, index) => {
  tab.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? adminTabs[0] : event.key === 'End' ? adminTabs[adminTabs.length - 1]
      : adminTabs[(index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : adminTabs.length - 1)) % adminTabs.length];
    next.focus();
    next.click();
  });
});

// ==========================================================================
// BUS SCHEDULES CRUD + PAGINATION
// ==========================================================================
async function loadAdminBuses() {
  const params = new URLSearchParams({
    mode: 'grid',
    tab: admState.busCategory,
    direction: admState.busDirection,
    service: admState.busService,
    search: admState.busSearch.trim(),
    sort: admState.busSort,
    page: String(admState.busPage),
    limit: String(admState.busPerPage)
  });

  try {
    const res = await fetch(`api/buses.php?${params.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Error loading buses');

    admState.busItems = data.items || [];
    if (data.stats) {
      document.getElementById('admStatTotal').textContent = data.stats.total ?? 0;
      document.getElementById('admStatExpressway').textContent = data.stats.expressway ?? 0;
      document.getElementById('admStatRoute03').textContent = data.stats.route03 ?? 0;
      document.getElementById('admStatRoute122').textContent = data.stats.route122 ?? 0;
    }
    if (data.tabCounts) {
      document.getElementById('admStatFares').textContent = data.tabCounts.fares ?? 0;
    }

    renderAdminBusTable(data.pagination);
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function renderAdminBusTable(pagination) {
  const tbody = document.getElementById('admBusTableBody');
  const pagEl = document.getElementById('admBusPagination');
  if (!tbody) return;

  if (admState.busItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted);">No matching bus schedules found.</td></tr>`;
    if (pagEl && pagination) pagEl.innerHTML = '';
    return;
  }

  tbody.innerHTML = admState.busItems.map(b => {
    const dirLabel = b.direction === 'from_embilipitiya'
      ? '<span class="badge badge-expressway">Departure ↑</span>'
      : '<span class="badge badge-private">To Emb ↓</span>';
    const dest = translateDynamicText(b.destination, admState.lang);
    const via = translateDynamicText(b.via, admState.lang);

    return `
      <tr>
        <td style="font-weight:800; color:var(--theme-primary); white-space:nowrap;">${escapeHtml(b.time)}</td>
        <td><span class="route-pill">${escapeHtml(b.route)}</span></td>
        <td>${dirLabel}</td>
        <td>
          <div style="font-weight:700;">${escapeHtml(dest)}</div>
          ${via ? `<div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(via)}</div>` : ''}
        </td>
        <td>
          <div style="font-weight:600;">${escapeHtml(b.busName)}</div>
          ${b.busNumber ? `<span class="bus-plate">${escapeHtml(b.busNumber)}</span>` : ''}
        </td>
        <td>
          <span class="badge ${b.operator === 'SLTB' ? 'badge-sltb' : 'badge-private'}">${escapeHtml(b.operator)}</span>
          <span class="badge badge-normal">${escapeHtml(b.serviceType)}</span>
        </td>
        <td style="font-size:0.78rem; color:var(--text-muted);">
          <div>${escapeHtml(b.updatedBy || 'system')}</div>
        </td>
        <td style="text-align:right; white-space:nowrap;">
          <div class="admin-row-actions">
          <button type="button" class="glass-btn glass-btn-sm glass-btn-icon admin-row-action-btn fb-row-btn" onclick="openFbCaptionModal('single', ${b.id})" title="FB Post Caption Summary" aria-label="${admState.lang === 'en' ? 'Create Facebook caption' : 'Facebook සටහන සකස් කරන්න'}">
            <i class="fab fa-facebook-f"></i>
          </button>
          <button type="button" class="glass-btn glass-btn-sm glass-btn-icon admin-row-action-btn" onclick="openBusModal(${b.id})" title="Edit" aria-label="${admState.lang === 'en' ? 'Edit bus schedule' : 'බස් කාලසටහන සංස්කරණය කරන්න'}">
            <i class="fas fa-pen"></i>
          </button>
          <button type="button" class="glass-btn glass-btn-danger glass-btn-sm glass-btn-icon admin-row-action-btn" onclick="deleteBusRecord(${b.id})" title="Delete" aria-label="${admState.lang === 'en' ? 'Delete bus schedule' : 'බස් කාලසටහන මකන්න'}">
            <i class="fas fa-trash-alt"></i>
          </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (pagEl && pagination) {
    pagEl.innerHTML = renderPaginationBar(pagination, 'setAdmBusPage');
  }
}

window.setAdmBusPage = function(p) {
  admState.busPage = Math.max(1, p);
  loadAdminBuses();
};

window.openBusModal = function(id = null) {
  const form = document.getElementById('busForm');
  form.reset();
  document.getElementById('formBusId').value = '';

  if (id) {
    const bus = admState.busItems.find(b => b.id === id);
    if (!bus) return;
    document.getElementById('busModalTitle').innerHTML = `<i class="fas fa-edit"></i> Edit Bus Schedule (#${bus.id})`;
    document.getElementById('formBusId').value = bus.id;
    document.getElementById('formTime').value = bus.time || '';
    document.getElementById('formRoute').value = bus.route || '';
    document.getElementById('formRouteName').value = bus.routeName || '';
    document.getElementById('formCategory').value = bus.category || 'route03';
    document.getElementById('formDirection').value = bus.direction || 'from_embilipitiya';
    document.getElementById('formOrigin').value = bus.origin || '';
    document.getElementById('formDestination').value = bus.destination || '';
    document.getElementById('formBusName').value = bus.busName || '';
    document.getElementById('formBusNumber').value = bus.busNumber || '';
    document.getElementById('formOperator').value = bus.operator || 'Private';
    document.getElementById('formServiceType').value = bus.serviceType || 'Normal';
    document.getElementById('formVia').value = bus.via || '';
    document.getElementById('formNotes').value = bus.notes || '';
    document.getElementById('formBookingPhone').value = bus.bookingPhone || '';
    document.getElementById('formBookingLink').value = bus.bookingLink || '';
  } else {
    document.getElementById('busModalTitle').innerHTML = `<i class="fas fa-plus-circle"></i> Add New Bus Schedule`;
  }
  document.getElementById('busModal').classList.add('active');
  focusAfterDialogOpens('formTime');
};

window.closeBusModal = function() {
  document.getElementById('busModal').classList.remove('active');
};

async function handleBusSubmit(e) {
  e.preventDefault();
  const idVal = document.getElementById('formBusId').value;
  const parsedId = idVal ? parseInt(idVal, 10) : null;
  const existingBus = parsedId ? admState.busItems.find(b => b.id === parsedId) : null;
  const prevTime = existingBus ? (existingBus.time || null) : null;

  const payload = {
    id: parsedId,
    time: document.getElementById('formTime').value.trim(),
    route: document.getElementById('formRoute').value.trim(),
    routeName: document.getElementById('formRouteName').value.trim(),
    category: document.getElementById('formCategory').value,
    direction: document.getElementById('formDirection').value,
    origin: document.getElementById('formOrigin').value.trim(),
    destination: document.getElementById('formDestination').value.trim(),
    busName: document.getElementById('formBusName').value.trim(),
    busNumber: document.getElementById('formBusNumber').value.trim(),
    operator: document.getElementById('formOperator').value,
    serviceType: document.getElementById('formServiceType').value,
    via: document.getElementById('formVia').value.trim(),
    notes: document.getElementById('formNotes').value.trim(),
    bookingPhone: document.getElementById('formBookingPhone').value.trim(),
    bookingLink: document.getElementById('formBookingLink').value.trim()
  };

  try {
    const res = await fetch('api/buses.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to save bus');
    if (data.bus) {
      recordSessionChange(parsedId ? 'updated' : 'added', data.bus, prevTime);
    }
    closeBusModal();
    showToast(data.message || 'Saved successfully', 'success');
    loadAdminBuses();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

window.deleteBusRecord = async function(id) {
  const bus = admState.busItems.find(b => b.id === id);
  const label = bus ? `${bus.time} - ${bus.destination}` : `#${id}`;
  const isEn = admState.lang === 'en';
  if (!await requestAdminConfirmation({
    title: isEn ? 'Delete this bus schedule?' : 'මෙම බස් කාලසටහන මකන්නද?',
    description: isEn ? `${label} will be removed from the timetable.` : `${label} කාලසටහනෙන් ඉවත් කරනු ඇත.`,
    confirmLabel: isEn ? 'Delete schedule' : 'කාලසටහන මකන්න'
  })) return;

  try {
    const res = await fetch(`api/buses.php?id=${id}`, {
      method: 'DELETE',
      headers: csrfHeaders()
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to delete bus');
    if (bus) {
      recordSessionChange('cancelled', bus, bus.time || null);
    }
    showToast(data.message || 'Deleted', 'info');
    loadAdminBuses();
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

// ==========================================================================
// FARES CRUD + PAGINATION
// ==========================================================================
async function loadAdminFares() {
  const params = new URLSearchParams({
    search: admState.fareSearch.trim(),
    route: admState.fareRoute,
    page: String(admState.farePage),
    limit: String(admState.farePerPage)
  });

  try {
    const res = await fetch(`api/fares.php?${params.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Error loading fares');

    admState.fareItems = data.items || [];
    const routeSel = document.getElementById('admFareRouteFilter');
    if (routeSel && data.routes) {
      const prev = admState.fareRoute;
      routeSel.innerHTML = `<option value="all">${admState.lang === 'si' ? 'සියලුම මාර්ග' : 'All routes'}</option>`
        + data.routes.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
      routeSel.value = data.routes.includes(prev) ? prev : 'all';
    }

    renderAdminFareTable(data.pagination);
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function renderAdminFareTable(pagination) {
  const tbody = document.getElementById('admFareTableBody');
  const pagEl = document.getElementById('admFarePagination');
  if (!tbody) return;

  if (admState.fareItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:var(--text-muted);">No fare records found.</td></tr>`;
    if (pagEl && pagination) pagEl.innerHTML = '';
    return;
  }

  tbody.innerHTML = admState.fareItems.map(f => {
    const seg = translateDynamicText(f.segment, admState.lang);
    return `
      <tr>
        <td style="font-weight:700; color:var(--theme-primary);">${escapeHtml(f.route)}</td>
        <td style="font-weight:600;">${escapeHtml(seg)}</td>
        <td><span class="badge badge-normal">${escapeHtml(f.type)} (${escapeHtml(f.typeCode)})</span></td>
        <td class="fare-amount">Rs. ${Number(f.fare).toFixed(2)}</td>
        <td style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(f.updatedBy || 'system')}</td>
        <td style="text-align:right; white-space:nowrap;">
          <button type="button" class="glass-btn glass-btn-sm" onclick="openFareModal(${f.id})" title="Edit" aria-label="${admState.lang === 'en' ? 'Edit fare record' : 'ගාස්තු සටහන සංස්කරණය කරන්න'}">
            <i class="fas fa-edit"></i>
          </button>
          <button type="button" class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteFareRecord(${f.id})" title="Delete" aria-label="${admState.lang === 'en' ? 'Delete fare record' : 'ගාස්තු සටහන මකන්න'}">
            <i class="fas fa-trash-alt"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  if (pagEl && pagination) {
    pagEl.innerHTML = renderPaginationBar(pagination, 'setAdmFarePage');
  }
}

window.setAdmFarePage = function(p) {
  admState.farePage = Math.max(1, p);
  loadAdminFares();
};

window.openFareModal = function(id = null) {
  const form = document.getElementById('fareForm');
  form.reset();
  document.getElementById('formFareId').value = '';

  if (id) {
    const item = admState.fareItems.find(f => f.id === id);
    if (!item) return;
    document.getElementById('fareModalTitle').innerHTML = `<i class="fas fa-edit"></i> Edit Fare (#${item.id})`;
    document.getElementById('formFareId').value = item.id;
    document.getElementById('formFareRoute').value = item.route || '';
    document.getElementById('formFareType').value = item.type || 'Normal';
    document.getElementById('formFareSegment').value = item.segment || '';
    document.getElementById('formFareAmount').value = item.fare;
  } else {
    document.getElementById('fareModalTitle').innerHTML = `<i class="fas fa-plus-circle"></i> Add New Fare Stage`;
  }
  document.getElementById('fareModal').classList.add('active');
  focusAfterDialogOpens('formFareRoute');
};

window.closeFareModal = function() {
  document.getElementById('fareModal').classList.remove('active');
};

async function handleFareSubmit(e) {
  e.preventDefault();
  const idVal = document.getElementById('formFareId').value;
  const payload = {
    id: idVal ? parseInt(idVal, 10) : null,
    route: document.getElementById('formFareRoute').value.trim(),
    type: document.getElementById('formFareType').value,
    segment: document.getElementById('formFareSegment').value.trim(),
    fare: parseFloat(document.getElementById('formFareAmount').value)
  };

  try {
    const res = await fetch('api/fares.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to save fare');
    closeFareModal();
    showToast(data.message || 'Fare saved', 'success');
    loadAdminFares();
    loadAdminBuses();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

window.deleteFareRecord = async function(id) {
  const isEn = admState.lang === 'en';
  if (!await requestAdminConfirmation({
    title: isEn ? 'Delete this fare record?' : 'මෙම ගාස්තු සටහන මකන්නද?',
    description: isEn ? 'This fare will no longer appear in fare search or the fare calculator.' : 'මෙම ගාස්තුව සෙවුමේ හෝ ගාස්තු ගණකයේ තවදුරටත් නොපෙන්වයි.',
    confirmLabel: isEn ? 'Delete fare' : 'ගාස්තුව මකන්න'
  })) return;
  try {
    const res = await fetch(`api/fares.php?id=${id}`, {
      method: 'DELETE',
      headers: csrfHeaders()
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to delete fare');
    showToast(data.message || 'Deleted', 'info');
    loadAdminFares();
    loadAdminBuses();
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

// ==========================================================================
// DATA BACKUP / IMPORT / RESET
// ==========================================================================
window.resetFactoryDatabase = async function() {
  const isEn = admState.lang === 'en';
  if (!await requestAdminConfirmation({
    title: isEn ? 'Restore factory data?' : 'මුල් නිල දත්ත යළි පිහිටුවන්නද?',
    description: isEn ? 'All current bus schedules and fare edits will be replaced by factory data. Export a backup first if you may need those changes.' : 'දැනට ඇති බස් කාලසටහන් සහ ගාස්තු වෙනස්කම් සියල්ල මුල් දත්ත වලින් ප්‍රතිස්ථාපනය වේ. වෙනස්කම් අවශ්‍ය විය හැකි නම් පළමුව Backup එකක් ගන්න.',
    confirmLabel: isEn ? 'Restore factory data' : 'මුල් දත්ත යළි පිහිටුවන්න'
  })) return;
  try {
    const res = await fetch('api/admin_tools.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify({ action: 'reset' })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Reset failed');
    showToast(data.message, 'success');
    admState.busPage = 1;
    admState.farePage = 1;
    loadAdminBuses();
    loadAdminFares();
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

function handleAdminImport(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      const isEn = admState.lang === 'en';
      if (!await requestAdminConfirmation({
        title: isEn ? 'Replace schedules and fares from this backup?' : 'මෙම Backup එකෙන් කාලසටහන් සහ ගාස්තු ප්‍රතිස්ථාපනය කරන්නද?',
        description: isEn ? 'Import replaces the current bus schedules and fares. Export a backup first if you may need the existing data.' : 'Import කිරීමෙන් දැනට ඇති බස් කාලසටහන් සහ ගාස්තු ප්‍රතිස්ථාපනය වේ. දැනට ඇති දත්ත අවශ්‍ය නම් පළමුව Backup එකක් ගන්න.',
        confirmLabel: isEn ? 'Replace with backup' : 'Backup දත්ත ප්‍රතිස්ථාපනය කරන්න'
      })) return;
      const res = await fetch('api/admin_tools.php', {
        method: 'POST',
        headers: csrfHeaders(),
        body: JSON.stringify({ action: 'import', data: parsed })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Import failed');
      showToast(data.message, 'success');
      loadAdminBuses();
      loadAdminFares();
    } catch (err) {
      showToast('Import failed: ' + err.message, 'danger');
    } finally {
      e.target.value = '';
    }
  };
  reader.readAsText(file);
}

// ==========================================================================
// USER & PASSWORD MANAGEMENT
// ==========================================================================
async function handleUsernameChange(e) {
  e.preventDefault();
  const newUsername = document.getElementById('newUsernameInput').value.trim();
  const currentPassword = document.getElementById('usernameCurPwd').value;

  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify({
        action: 'change_username',
        newUsername,
        currentPassword
      })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to update username');

    window.ADMIN_BOOT.user.username = data.username;
    const hdrEl = document.getElementById('headerUsernameText');
    if (hdrEl) hdrEl.textContent = data.username;
    document.getElementById('usernameCurPwd').value = '';

    showToast(data.message, 'success');
    if (window.ADMIN_BOOT?.user?.role === 'admin') {
      loadAdminUsers();
    }
    loadAdminBuses();
    loadAdminFares();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handlePasswordChange(e) {
  e.preventDefault();
  const currentPassword = document.getElementById('curPwd').value;
  const newPassword = document.getElementById('newPwd').value;
  const confirmPassword = document.getElementById('confirmPwd').value;

  if (newPassword !== confirmPassword) {
    showToast('New passwords do not match.', 'warning');
    return;
  }

  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify({
        action: 'change_password',
        currentPassword,
        newPassword
      })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to update password');
    document.getElementById('changePasswordForm').reset();
    showToast(data.message, 'success');
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function loadAdminUsers() {
  const tbody = document.getElementById('admUsersTableBody');
  if (!tbody) return;
  try {
    const res = await fetch('api/users.php', { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) return;

    tbody.innerHTML = data.users.map(u => {
      const isSelf = u.id === window.ADMIN_BOOT.user.id;
      return `
        <tr>
          <td style="font-weight:700;">${escapeHtml(u.username)}</td>
          <td>${escapeHtml(u.fullName)}</td>
          <td><span class="badge ${u.role === 'admin' ? 'badge-luxury' : 'badge-private'}">${escapeHtml(u.role)}</span></td>
          <td><span class="badge ${u.isActive ? 'badge-expressway' : 'badge-sltb'}">${u.isActive ? 'Active' : 'Disabled'}</span></td>
          <td style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(u.lastLogin)}</td>
          <td style="text-align:right; white-space:nowrap;">
            <button type="button" class="glass-btn glass-btn-sm" onclick="openEditUserModal(${u.id}, '${escapeHtml(u.username)}', '${escapeHtml(u.fullName)}')" title="Change Username / Name" aria-label="${admState.lang === 'en' ? `Edit ${escapeHtml(u.username)} account` : `${escapeHtml(u.username)} ගිණුම සංස්කරණය කරන්න`}">
              <i class="fas fa-user-edit"></i>
            </button>
            <button type="button" class="glass-btn glass-btn-sm" onclick="resetStaffPassword(${u.id}, '${escapeHtml(u.username)}')" title="Reset Password" aria-label="${admState.lang === 'en' ? `Reset ${escapeHtml(u.username)} password` : `${escapeHtml(u.username)} මුරපදය යළි පිහිටුවන්න`}">
              <i class="fas fa-key"></i>
            </button>
            ${!isSelf ? `
              <button type="button" class="glass-btn glass-btn-sm" onclick="toggleStaffActive(${u.id})" title="Enable/Disable" aria-label="${admState.lang === 'en' ? `Toggle ${escapeHtml(u.username)} account status` : `${escapeHtml(u.username)} ගිණුම් තත්ත්වය වෙනස් කරන්න`}">
                <i class="fas fa-power-off"></i>
              </button>
              <button type="button" class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteStaffUser(${u.id}, '${escapeHtml(u.username)}')" title="Delete" aria-label="${admState.lang === 'en' ? `Delete ${escapeHtml(u.username)} account` : `${escapeHtml(u.username)} ගිණුම මකන්න`}">
                <i class="fas fa-trash-alt"></i>
              </button>
            ` : ''}
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.warn(err);
  }
}

window.openUserModal = function() {
  document.getElementById('userForm')?.reset();
  document.getElementById('userModal')?.classList.add('active');
  focusAfterDialogOpens('uUsername');
};

window.closeUserModal = function() {
  document.getElementById('userModal')?.classList.remove('active');
};

window.openEditUserModal = function(id, username, fullName) {
  document.getElementById('editUserId').value = id;
  document.getElementById('editUUsername').value = username;
  document.getElementById('editUFullName').value = fullName;
  document.getElementById('editUserModal')?.classList.add('active');
  focusAfterDialogOpens('editUUsername');
};

window.closeEditUserModal = function() {
  document.getElementById('editUserModal')?.classList.remove('active');
};

async function handleUpdateUser(e) {
  e.preventDefault();
  const payload = {
    action: 'update_user',
    id: parseInt(document.getElementById('editUserId').value, 10),
    username: document.getElementById('editUUsername').value.trim(),
    fullName: document.getElementById('editUFullName').value.trim()
  };

  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Error updating user');

    if (data.user && data.user.id === window.ADMIN_BOOT.user.id) {
      window.ADMIN_BOOT.user.username = data.user.username;
      window.ADMIN_BOOT.user.fullName = data.user.fullName;
      const hdrUser = document.getElementById('headerUsernameText');
      if (hdrUser) hdrUser.textContent = data.user.username;
      const newUInput = document.getElementById('newUsernameInput');
      if (newUInput) newUInput.value = data.user.username;
      const hdrStrong = document.querySelector('#headerStaffPill strong');
      if (hdrStrong) hdrStrong.textContent = data.user.fullName;
    }

    closeEditUserModal();
    showToast(data.message, 'success');
    loadAdminUsers();
    loadAdminBuses();
    loadAdminFares();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handleCreateUser(e) {
  e.preventDefault();
  const payload = {
    action: 'create',
    username: document.getElementById('uUsername').value.trim(),
    fullName: document.getElementById('uFullName').value.trim(),
    role: document.getElementById('uRole').value,
    password: document.getElementById('uPassword').value
  };
  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Error creating user');
    closeUserModal();
    showToast(data.message, 'success');
    loadAdminUsers();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

window.toggleStaffActive = async function(id) {
  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify({ action: 'toggle_active', id })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    showToast(data.message, 'info');
    loadAdminUsers();
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

window.resetStaffPassword = async function(id, username) {
  const newPassword = await requestAdminPassword(username);
  if (!newPassword) return;
  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify({ action: 'reset_password', id, newPassword })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    showToast(data.message, 'success');
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

window.deleteStaffUser = async function(id, username) {
  const isEn = admState.lang === 'en';
  if (!await requestAdminConfirmation({
    title: isEn ? `Delete the ${username} account?` : `${username} ගිණුම මකන්නද?`,
    description: isEn ? 'That user will lose access immediately. This action cannot be undone.' : 'එම පරිශීලකයාගේ ප්‍රවේශය වහාම අහිමි වේ. මෙම ක්‍රියාව ආපසු හැරවිය නොහැක.',
    confirmLabel: isEn ? 'Delete account' : 'ගිණුම මකන්න'
  })) return;
  try {
    const res = await fetch('api/users.php', {
      method: 'POST',
      headers: csrfHeaders(),
      body: JSON.stringify({ action: 'delete', id })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    showToast(data.message, 'info');
    loadAdminUsers();
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

// Shared Pagination Renderer for Admin Tables
function renderPaginationBar(pag, fnName) {
  if (!pag || pag.total <= 0) return '';
  const { page, limit, total, totalPages } = pag;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const info = `Showing ${from}–${to} of ${total} (Page ${page} / ${totalPages})`;

  if (totalPages <= 1) {
    return `<div class="pagination-bar"><span class="pagination-info">${info}</span></div>`;
  }

  const pages = [];
  let last = 0;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page - 2 && i <= page + 2)) {
      if (last && i - last > 1) pages.push('...');
      pages.push(i);
      last = i;
    }
  }

  return `
    <div class="pagination-bar">
      <span class="pagination-info">${info}</span>
      <div class="pagination-controls">
        <button class="page-btn page-nav-btn" ${page <= 1 ? 'disabled' : ''} onclick="${fnName}(${page - 1})">
          <i class="fas fa-chevron-left"></i> Prev
        </button>
        ${pages.map(p => p === '...'
          ? '<span class="page-ellipsis">…</span>'
          : `<button class="page-btn ${p === page ? 'active' : ''}" onclick="${fnName}(${p})">${p}</button>`
        ).join('')}
        <button class="page-btn page-nav-btn" ${page >= totalPages ? 'disabled' : ''} onclick="${fnName}(${page + 1})">
          Next <i class="fas fa-chevron-right"></i>
        </button>
      </div>
    </div>
  `;
}

function setupAdminListeners() {
  document.getElementById('admBusSearch')?.addEventListener('input', (e) => {
    admState.busSearch = e.target.value;
    admState.busPage = 1;
    clearTimeout(admBusSearchTimer);
    admBusSearchTimer = setTimeout(loadAdminBuses, 250);
  });

  document.getElementById('admBusCategory')?.addEventListener('change', (e) => {
    admState.busCategory = e.target.value;
    admState.busPage = 1;
    loadAdminBuses();
  });

  document.getElementById('admBusDirection')?.addEventListener('change', (e) => {
    admState.busDirection = e.target.value;
    admState.busPage = 1;
    loadAdminBuses();
  });

  document.getElementById('admBusService')?.addEventListener('change', (e) => {
    admState.busService = e.target.value;
    admState.busPage = 1;
    loadAdminBuses();
  });

  document.getElementById('admBusSort')?.addEventListener('change', (e) => {
    admState.busSort = e.target.value;
    admState.busPage = 1;
    loadAdminBuses();
  });

  document.getElementById('admBusPerPage')?.addEventListener('change', (e) => {
    admState.busPerPage = parseInt(e.target.value, 10) || 15;
    admState.busPage = 1;
    loadAdminBuses();
  });

  document.getElementById('admFareSearch')?.addEventListener('input', (e) => {
    admState.fareSearch = e.target.value;
    admState.farePage = 1;
    clearTimeout(admFareSearchTimer);
    admFareSearchTimer = setTimeout(loadAdminFares, 250);
  });

  document.getElementById('admFareRouteFilter')?.addEventListener('change', (e) => {
    admState.fareRoute = e.target.value;
    admState.farePage = 1;
    loadAdminFares();
  });

  document.getElementById('admFarePerPage')?.addEventListener('change', (e) => {
    admState.farePerPage = parseInt(e.target.value, 10) || 15;
    admState.farePage = 1;
    loadAdminFares();
  });

  document.getElementById('busForm')?.addEventListener('submit', handleBusSubmit);
  document.getElementById('fareForm')?.addEventListener('submit', handleFareSubmit);
  document.getElementById('changeUsernameForm')?.addEventListener('submit', handleUsernameChange);
  document.getElementById('changePasswordForm')?.addEventListener('submit', handlePasswordChange);
  document.getElementById('userForm')?.addEventListener('submit', handleCreateUser);
  document.getElementById('editUserForm')?.addEventListener('submit', handleUpdateUser);
  document.getElementById('admImportFile')?.addEventListener('change', handleAdminImport);

  document.getElementById('busModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'busModal') closeBusModal();
  });
  document.getElementById('fareModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'fareModal') closeFareModal();
  });
  document.getElementById('userModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'userModal') closeUserModal();
  });
  document.getElementById('editUserModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'editUserModal') closeEditUserModal();
  });
  document.getElementById('fbCaptionModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'fbCaptionModal') closeFbCaptionModal();
  });
}

// ==========================================================================
// FACEBOOK POST CAPTION SUMMARY GENERATOR
// ==========================================================================
const FB_SESSION_STORAGE_KEY = 'emb_fb_session_changes';

function loadSessionChanges() {
  try {
    const raw = sessionStorage.getItem(FB_SESSION_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    admState.sessionChanges = Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    admState.sessionChanges = [];
  }
  updateSessionChangeBadge();
}

function saveSessionChanges() {
  try {
    sessionStorage.setItem(FB_SESSION_STORAGE_KEY, JSON.stringify(admState.sessionChanges));
  } catch (e) {
    // Ignore storage quota errors
  }
  updateSessionChangeBadge();
}

function updateSessionChangeBadge() {
  const count = admState.sessionChanges.length;
  const badge = document.getElementById('fbSessionChangeCount');
  if (badge) {
    badge.textContent = String(count);
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  }
  const clearBtn = document.getElementById('fbClearSessionBtn');
  if (clearBtn) {
    clearBtn.style.display = count > 0 ? 'inline-flex' : 'none';
  }
}

function recordSessionChange(action, bus, previousTime = null) {
  if (!bus || !bus.id) return;
  const existingIdx = admState.sessionChanges.findIndex(item => item.bus && item.bus.id === bus.id);
  let preservedPrevTime = previousTime;

  if (existingIdx !== -1) {
    const prevEntry = admState.sessionChanges[existingIdx];
    if (prevEntry.previousTime) {
      preservedPrevTime = prevEntry.previousTime;
    }
    admState.sessionChanges.splice(existingIdx, 1);
  }

  admState.sessionChanges.unshift({
    action,
    bus,
    previousTime: preservedPrevTime,
    recordedAt: getColomboDateStr()
  });
  saveSessionChanges();
}

function getColomboDateStr() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

window.clearFbSessionChanges = function() {
  admState.sessionChanges = [];
  saveSessionChanges();
  if (document.getElementById('fbSourceSelect')?.value === 'session') {
    loadAndBuildFbCaption();
  }
  showToast('Session change log cleared', 'info');
};

window.openFbCaptionModal = function(mode = 'auto', busId = null) {
  const modal = document.getElementById('fbCaptionModal');
  const sourceSel = document.getElementById('fbSourceSelect');
  const singleOpt = document.getElementById('fbSingleOption');
  const langSel = document.getElementById('fbLangSelect');
  if (!modal || !sourceSel) return;

  if (langSel) {
    langSel.value = admState.lang === 'en' ? 'en' : 'si';
  }

  if (mode === 'single' && busId !== null) {
    const bus = admState.busItems.find(b => b.id === busId);
    if (!bus) return;
    const sessMatch = admState.sessionChanges.find(item => item.bus && item.bus.id === busId);
    admState.fbSingleEntry = {
      action: sessMatch ? sessMatch.action : 'updated',
      bus,
      previousTime: sessMatch ? sessMatch.previousTime : null
    };
    if (singleOpt) {
      singleOpt.style.display = 'block';
      singleOpt.textContent = `${bus.time} - ${translateDynamicText(bus.destination, admState.lang)}`;
    }
    sourceSel.value = 'single';
  } else {
    admState.fbSingleEntry = null;
    if (singleOpt) singleOpt.style.display = 'none';
    if (mode === 'auto') {
      sourceSel.value = admState.sessionChanges.length > 0 ? 'session' : 'recent';
    } else {
      sourceSel.value = mode;
    }
  }

  updateSessionChangeBadge();
  modal.classList.add('active');
  focusAfterDialogOpens('fbSourceSelect');
  loadAndBuildFbCaption();
};

window.closeFbCaptionModal = function() {
  document.getElementById('fbCaptionModal')?.classList.remove('active');
};

window.loadAndBuildFbCaption = async function() {
  const source = document.getElementById('fbSourceSelect')?.value || 'recent';
  const textarea = document.getElementById('fbCaptionTextarea');
  if (textarea) {
    textarea.value = 'Generating Facebook caption summary...';
  }

  if (source === 'single' && admState.fbSingleEntry) {
    admState.fbLoadedItems = [admState.fbSingleEntry];
    buildFbCaption();
    return;
  }

  if (source === 'session') {
    admState.fbLoadedItems = admState.sessionChanges.slice();
    buildFbCaption();
    return;
  }

  try {
    const params = new URLSearchParams({
      mode: 'grid',
      limit: source === 'filtered' ? '100' : (source === 'today' ? '100' : '15')
    });

    if (source === 'filtered') {
      params.set('tab', admState.busCategory);
      params.set('direction', admState.busDirection);
      params.set('service', admState.busService);
      params.set('search', admState.busSearch.trim());
      params.set('sort', admState.busSort);
    } else {
      params.set('tab', 'all');
      params.set('sort', 'recent');
    }

    const res = await fetch(`api/buses.php?${params.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load buses for caption');

    let items = data.items || [];
    if (source === 'today') {
      const todayStr = getColomboDateStr();
      items = items.filter(b => String(b.updatedAt || '').startsWith(todayStr));
    } else if (source === 'recent') {
      const userEdited = items.filter(b => b.updatedBy && b.updatedBy !== 'system');
      items = userEdited.length > 0 ? userEdited : items.slice(0, 10);
    }

    const sessionMap = new Map(
      admState.sessionChanges.filter(s => s.bus).map(s => [s.bus.id, s])
    );

    admState.fbLoadedItems = items.map(bus => {
      const match = sessionMap.get(bus.id);
      return {
        action: match ? match.action : 'schedule',
        bus,
        previousTime: match ? match.previousTime : null
      };
    });

    buildFbCaption();
  } catch (err) {
    showToast(err.message, 'danger');
    if (textarea) textarea.value = '';
    updateFbCharCount();
  }
};

function formatBusCaptionEntry(entry, lang, opts) {
  const { bus, action, previousTime } = entry;
  const destSi = translateDynamicText(bus.destination || '', 'si');
  const destEn = translateDynamicText(bus.destination || '', 'en');
  const destLabel = lang === 'si' ? destSi : (lang === 'en' ? destEn : (destSi === destEn ? destSi : `${destSi} / ${destEn}`));

  const srvSi = translateDynamicText(bus.serviceType || '', 'si');
  const srvEn = bus.serviceType || '';
  const srvLabel = lang === 'si' ? srvSi : (lang === 'en' ? srvEn : `${srvSi} (${srvEn})`);

  let timeStr = bus.time || '--:--';
  if (action === 'cancelled') {
    timeStr = lang === 'en' ? `❌ CANCELLED (${bus.time})` : `❌ අවලංගුයි (${bus.time})`;
  } else if (previousTime && previousTime !== bus.time) {
    timeStr = `🕒 ${previousTime} ➝ ${bus.time}`;
  } else {
    timeStr = `🕒 ${bus.time}`;
  }

  const tagPrefix = action === 'added'
    ? (lang === 'en' ? '[NEW] ' : (lang === 'si' ? '[නව වාරය] ' : '[NEW / නව] '))
    : (action === 'updated' && (!previousTime || previousTime === bus.time)
      ? (lang === 'en' ? '[UPDATED] ' : (lang === 'si' ? '[යාවත්කාලීන] ' : '[UPDATED] '))
      : '');

  const routeTxt = bus.route ? (lang === 'en' ? `Route ${bus.route}` : `මාර්ග අංක ${bus.route}`) : '';
  const lines = [`• ${tagPrefix}${timeStr} | ${routeTxt ? `${routeTxt} - ` : ''}${destLabel}`];

  if (opts.showDetails) {
    const details = [srvLabel, bus.operator, bus.busName, bus.busNumber].filter(Boolean).join(' • ');
    if (details) {
      lines.push(`   🚌 ${details}`);
    }
  }

  if (opts.showVia && bus.via) {
    const viaSi = translateDynamicText(bus.via, 'si');
    const viaEn = translateDynamicText(bus.via, 'en');
    const viaLabel = lang === 'si' ? viaSi : (lang === 'en' ? viaEn : viaSi);
    lines.push(`   📍 ${lang === 'en' ? 'Via' : 'හරහා'}: ${viaLabel}`);
  }

  if (opts.showBooking) {
    const contactParts = [];
    if (bus.bookingPhone) contactParts.push(`📞 ${bus.bookingPhone}`);
    if (bus.bookingLink) contactParts.push(`🔗 ${bus.bookingLink}`);
    if (contactParts.length > 0) {
      lines.push(`   ${contactParts.join(' | ')}`);
    }
    if (bus.notes) {
      lines.push(`   ℹ️ ${bus.notes}`);
    }
  }

  return lines.join('\n');
}

window.buildFbCaption = function() {
  const textarea = document.getElementById('fbCaptionTextarea');
  if (!textarea) return;

  const lang = document.getElementById('fbLangSelect')?.value || 'si';
  const customNote = (document.getElementById('fbCustomNote')?.value || '').trim();
  const opts = {
    showVia: Boolean(document.getElementById('fbOptShowVia')?.checked),
    showDetails: Boolean(document.getElementById('fbOptShowDetails')?.checked),
    showBooking: Boolean(document.getElementById('fbOptShowBooking')?.checked)
  };

  const entries = admState.fbLoadedItems || [];
  if (entries.length === 0) {
    textarea.value = lang === 'en'
      ? 'No matching or updated bus schedules found for this selection. Try editing a bus or choosing "Recent 15 Updates" / "Current Filtered View".'
      : 'මෙම තේරීම සඳහා යාවත්කාලීන කළ බස් කාලසටහන් හමු නොවීය. කරුණාකර බස් වේලාවක් සංස්කරණය කරන්න හෝ "Recent 15 Updates" / "Current Filtered View" තෝරන්න.';
    updateFbCharCount();
    return;
  }

  const todayDate = getColomboDateStr();
  const departures = entries.filter(e => e.bus?.direction === 'from_embilipitiya');
  const arrivals = entries.filter(e => e.bus?.direction === 'to_embilipitiya');

  const out = [];
  if (lang === 'si') {
    out.push('🚌 EMB BUSES | ඇඹිලිපිටිය බස් කාලසටහන් යාවත්කාලීන කිරීම');
    out.push(`📅 දිනය: ${todayDate}`);
  } else if (lang === 'en') {
    out.push('🚌 EMB BUSES | Embilipitiya Bus Timetable Update');
    out.push(`📅 Date: ${todayDate}`);
  } else {
    out.push('🚌 EMB BUSES | ඇඹිලිපිටිය බස් කාලසටහන් යාවත්කාලීන කිරීම (Timetable Update)');
    out.push(`📅 දිනය / Date: ${todayDate}`);
  }

  if (customNote) {
    out.push(`📢 ${customNote}`);
  }
  out.push('');

  if (departures.length > 0) {
    const depHdr = lang === 'si'
      ? '🔴 ඇඹිලිපිටියෙන් පිටත්වීම්:'
      : (lang === 'en' ? '🔴 Departures from Embilipitiya:' : '🔴 ඇඹිලිපිටියෙන් පිටත්වීම් (From Embilipitiya):');
    out.push(depHdr);
    departures.forEach(entry => out.push(formatBusCaptionEntry(entry, lang, opts)));
    out.push('');
  }

  if (arrivals.length > 0) {
    const arrHdr = lang === 'si'
      ? '🟢 ඇඹිලිපිටිය දෙසට / පැමිණීම්:'
      : (lang === 'en' ? '🟢 Towards Embilipitiya (Returns):' : '🟢 ඇඹිලිපිටිය දෙසට (To Embilipitiya):');
    out.push(arrHdr);
    arrivals.forEach(entry => out.push(formatBusCaptionEntry(entry, lang, opts)));
    out.push('');
  }

  if (lang === 'si') {
    out.push('✅ සම්පූර්ණ සජීවී කාලසටහන් සහ 2026 බස් ගාස්තු EMB BUSES වෙබ් පද්ධතියෙන් බලන්න.');
  } else if (lang === 'en') {
    out.push('✅ View full live schedules and 2026 bus fares anytime on the EMB BUSES portal.');
  } else {
    out.push('✅ සජීවී කාලසටහන් සහ 2026 ගාස්තු EMB BUSES වෙබ් පද්ධතියෙන් බලන්න | Check live schedules on EMB BUSES.');
  }
  out.push('#EMBBUSES #Embilipitiya #BusTimetable #SriLankaBus');

  textarea.value = out.join('\n').trim();
  updateFbCharCount();
};

window.updateFbCharCount = function() {
  const textarea = document.getElementById('fbCaptionTextarea');
  const metaEl = document.getElementById('fbCaptionMetaCount');
  if (!textarea || !metaEl) return;
  const itemsCount = (admState.fbLoadedItems || []).length;
  metaEl.textContent = `${itemsCount} bus${itemsCount === 1 ? '' : 'es'} • ${textarea.value.length} chars`;
};

window.copyFbCaption = async function() {
  const textarea = document.getElementById('fbCaptionTextarea');
  if (!textarea || !textarea.value.trim()) {
    showToast('Nothing to copy', 'warning');
    return;
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(textarea.value);
    } else {
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
    }
    const msg = admState.lang === 'si'
      ? 'Facebook Caption එක Copy කරන ලදී! දැන් Post එකට Paste කරන්න.'
      : 'Facebook caption copied to clipboard!';
    showToast(msg, 'success');
  } catch (err) {
    textarea.focus();
    textarea.select();
    try {
      document.execCommand('copy');
      showToast('Facebook caption copied!', 'success');
    } catch (fallbackErr) {
      showToast('Please press Ctrl+C to copy the text.', 'warning');
    }
  }
};

// ==========================================================================
// Desktop-Only Singlish-to-Sinhala Floating Toggle (Bottom-Right in Admin)
// ==========================================================================
function bindAdmSinglishInputSync(inputEl) {
  if (!inputEl || inputEl.dataset.singlishSyncBound === '1') return;
  inputEl.dataset.singlishSyncBound = '1';

  let lastValue = inputEl.value;
  let syncTimer = null;

  function checkAndNotify() {
    if (inputEl.value !== lastValue) {
      lastValue = inputEl.value;
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  inputEl.addEventListener('input', () => {
    lastValue = inputEl.value;
  });

  inputEl.addEventListener('keyup', () => {
    checkAndNotify();
    const delay = (typeof window.SINHALA_TYPING_DELAY === 'number' ? window.SINHALA_TYPING_DELAY : 500) + 60;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(checkAndNotify, delay);
  });

  inputEl.addEventListener('blur', checkAndNotify);
}

function initDesktopSinglishKeyboard() {
  const isDesktop = () => window.innerWidth > 768;
  let resizeTimer = null;

  function syncAdminSinglish() {
    const searchInput = document.getElementById('admBusSearch');
    const searchWrapper = searchInput?.closest('.search-input-wrapper');
    if (!isDesktop()) {
      searchWrapper?.classList.remove('has-singlish-toggle');
      document.getElementById('admFareSearch')?.closest('.search-input-wrapper')?.classList.remove('has-singlish-toggle');
      if (window.singlishToSinhala && typeof window.singlishToSinhala.disable === 'function' && window.singlishToSinhala.isEnabled()) {
        window.singlishToSinhala.disable();
      }
      const helper = document.getElementById('sinhala-toggle-container');
      if (helper) helper.hidden = true;
      return;
    }

    if (!window.singlishToSinhala && typeof window.SinglishToSinhala === 'function') {
      window.singlishToSinhala = window.SinglishToSinhala({
        autoAddToggle: true,
        togglePosition: 'bottom-right',
        startEnabled: localStorage.getItem('sinhalaInputEnabled') === 'true'
      });
    }

    bindAdmSinglishInputSync(searchInput);
    bindAdmSinglishInputSync(document.getElementById('admFareSearch'));
    bindAdmSinglishInputSync(document.getElementById('fbCustomNote'));
  }

  function placeAdminTypingHelper() {
    if (!isDesktop()) return;
    const toggleEl = document.getElementById('sinhala-toggle-container');
    if (!toggleEl) return;
    const activeModal = document.querySelector('.modal-overlay.active');
    const focusedSearch = document.activeElement?.closest('#admBusSearch, #admFareSearch');
    const activeSearch = focusedSearch || (admState.activeTab === 'fares'
      ? document.getElementById('admFareSearch')
      : admState.activeTab === 'buses'
        ? document.getElementById('admBusSearch')
        : null);
    const destination = activeModal || (activeSearch?.id === 'admFareSearch'
      ? document.getElementById('adminFareSinglishSearchEmbed')
      : activeSearch?.id === 'admBusSearch'
        ? document.getElementById('adminSinglishSearchEmbed')
        : document.body);
    if (!destination) return;
    if (!toggleEl.dataset.modalClickBoundary) {
      toggleEl.dataset.modalClickBoundary = 'true';
      toggleEl.addEventListener('click', event => {
        if (document.querySelector('.modal-overlay.active')) event.stopPropagation();
      });
    }
    if (toggleEl.parentElement !== destination) destination.appendChild(toggleEl);
    toggleEl.classList.toggle('admin-modal-typing-helper', Boolean(activeModal));
    const showInSearch = Boolean(activeSearch) && !activeModal;
    toggleEl.hidden = !activeModal && !showInSearch;
    document.getElementById('admBusSearch')?.closest('.search-input-wrapper')?.classList.toggle('has-singlish-toggle', showInSearch && activeSearch.id === 'admBusSearch');
    document.getElementById('admFareSearch')?.closest('.search-input-wrapper')?.classList.toggle('has-singlish-toggle', showInSearch && activeSearch.id === 'admFareSearch');
  }

  syncAdminSinglish();
  const modalObserver = new MutationObserver(placeAdminTypingHelper);
  document.querySelectorAll('.modal-overlay').forEach(modal => modalObserver.observe(modal, { attributes: true, attributeFilter: ['class'] }));
  const helperObserver = new MutationObserver(placeAdminTypingHelper);
  helperObserver.observe(document.body, { childList: true });
  window.refreshAdminSinglishPlacement = placeAdminTypingHelper;
  placeAdminTypingHelper();
  requestAnimationFrame(placeAdminTypingHelper);
  document.addEventListener('focusin', placeAdminTypingHelper);
  document.addEventListener('focusout', () => setTimeout(placeAdminTypingHelper, 0));
  document.querySelectorAll('[data-admin-tab]').forEach(tab => tab.addEventListener('click', () => setTimeout(placeAdminTypingHelper, 0)));
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { syncAdminSinglish(); placeAdminTypingHelper(); }, 150);
  });
}
