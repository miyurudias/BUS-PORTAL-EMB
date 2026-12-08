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
  fbSnapshotFares: [],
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
    admTabVerifyText: isEn ? 'Verify Web Details' : 'වෙබ් දත්ත පරීක්ෂාව',
    admTabToolsText: isEn ? 'Backup / Import / Reset' : 'Backup / Import / Reset',
    verifyPanelTitle: isEn ? 'Web & Data Verification' : 'වෙබ් අඩවි සහ දත්ත පරීක්ෂාව (Verify Web)',
    verifyPanelSubtitle: isEn ? 'Live checks for public portal sync, schedules, 2026 fares, ads, and SQLite integrity.' : 'පොදු වෙබ් අඩවිය, කාලසටහන්, 2026 ගාස්තු, දැන්වීම් සහ SQLite දත්ත සමුදාය සජීවීව පරීක්ෂා කරන්න.',
    verifyRunBtnText: isEn ? 'Run Verification' : 'පරීක්ෂාව අරඹන්න',
    verifyOpenWebText: isEn ? 'Open Web Portal' : 'වෙබ් පිටුව බලන්න',
    vLblWebStatus: isEn ? 'Live Web Sync' : 'වෙබ් සමමුහුර්තකරණය',
    vLblPassed: isEn ? 'Passed Checks' : 'සමත් පරීක්ෂණ',
    vLblWarnings: isEn ? 'Warnings / Notes' : 'අවවාද / සටහන්',
    vLblErrors: isEn ? 'Critical Errors' : 'බරපතළ දෝෂ',
    vLblWarnHint: isEn ? 'Duplicates, info & expired ads' : 'අනුපිටපත්, සටහන් සහ කල්ඉකුත් දැන්වීම්',
    vLblErrHint: isEn ? 'Invalid times, fares or missing fields' : 'දෝෂ සහිත වේලාවන්, ගාස්තු හෝ හිස් තැන්',
    verifyLiveChecksHeading: isEn ? 'Live Web & File Checks' : 'වෙබ් සහ ගොනු පරීක්ෂාවන්',
    verifyCoverageHeading: isEn ? 'Route Coverage' : 'මාර්ග ආවරණය',
    vThRoute: isEn ? 'Route' : 'මාර්ගය',
    vThDep: isEn ? 'Dep.' : 'පිටත්වීම්',
    vThArr: isEn ? 'Ret.' : 'පැමිණීම්',
    vThTotal: isEn ? 'Total' : 'මුළු',
    verifyIssuesHeading: isEn ? 'Flagged Details & Quick Fix' : 'සටහන් සහ ඉක්මන් නිවැරදි කිරීම්',
    vFilterAllText: isEn ? 'All' : 'සියල්ල',
    vFilterErrText: isEn ? 'Errors' : 'දෝෂ',
    vFilterWarnText: isEn ? 'Warnings' : 'අවවාද',
    vFilterInfoText: isEn ? 'Info' : 'තොරතුරු',
    verifyChecklistIdle: isEn ? 'Waiting to run verification…' : 'පරීක්ෂාව ආරම්භ කිරීමට රැඳී සිටී…',
    verifyIssuesIdle: isEn ? 'Click "Run Verification" to inspect schedules, fares, ads, and endpoints.' : 'කාලසටහන්, ගාස්තු, දැන්වීම් සහ පද්ධතිය පරීක්ෂා කිරීමට "පරීක්ෂාව අරඹන්න" ඔබන්න.',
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
    fbRouteLabel: isEn ? 'Select Route:' : 'මාර්ගය තෝරන්න (Select Route):',
    fbLangLabel: isEn ? 'Caption Language:' : 'Caption භාෂාව (Post Language):',
    fbNoteLabel: isEn ? 'Announcement / Custom Note (Optional):' : 'විශේෂ නිවේදනය / සටහන (Optional):',
    fbOptViaText: isEn ? 'Via & Notes' : 'හරහා / සටහන් (Via & Notes)',
    fbOptDetailsText: isEn ? 'Bus Name / Plate' : 'බස් නම / අංකය',
    fbOptBookingText: isEn ? 'Seat Booking' : 'ආසන වෙන්කිරීම් (Seat Booking)',
    fbOptFaresText: isEn ? 'Include 2026 Bus Fares' : '2026 බස් ගාස්තු (Include 2026 Fares)',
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
  if (typeof renderVerifySnapshot === 'function') renderVerifySnapshot();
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
  if (tab === 'verify' && !admState.verifyHasRun) {
    runPortalVerification();
  }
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
  const routeSel = document.getElementById('fbRouteFilter');
  const singleOpt = document.getElementById('fbSingleOption');
  const langSel = document.getElementById('fbLangSelect');
  if (!modal || !sourceSel) return;

  if (langSel) {
    langSel.value = 'si';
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
    if (routeSel) routeSel.value = 'all';
  } else {
    admState.fbSingleEntry = null;
    if (singleOpt) singleOpt.style.display = 'none';
    if (mode === 'auto') {
      sourceSel.value = admState.sessionChanges.length > 0 ? 'session' : 'full';
    } else {
      sourceSel.value = mode;
    }
    if (routeSel) {
      routeSel.value = (sourceSel.value === 'filtered' && admState.busCategory && admState.busCategory !== 'all' && admState.busCategory !== 'booking')
        ? admState.busCategory
        : 'all';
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
  const source = document.getElementById('fbSourceSelect')?.value || 'full';
  const includeFares = Boolean(document.getElementById('fbOptIncludeFares')?.checked);
  const textarea = document.getElementById('fbCaptionTextarea');
  if (textarea) {
    textarea.value = 'Generating Facebook caption...';
  }

  const ensureSnapshotFares = async () => {
    if (admState.fbSnapshotFares.length > 0) return;
    const snapRes = await fetch('api/buses.php?snapshot=1', { cache: 'no-store' });
    const snapData = await snapRes.json();
    if (snapData && snapData.success && Array.isArray(snapData.fares)) {
      admState.fbSnapshotFares = snapData.fares;
    }
  };

  if (source === 'single' && admState.fbSingleEntry) {
    admState.fbLoadedItems = [admState.fbSingleEntry];
    buildFbCaption();
    return;
  }

  if (source === 'session') {
    admState.fbLoadedItems = admState.sessionChanges.slice();
    if (includeFares) {
      try { await ensureSnapshotFares(); } catch (_) {}
    }
    buildFbCaption();
    return;
  }

  try {
    const sessionMap = new Map(
      admState.sessionChanges.filter(s => s.bus).map(s => [s.bus.id, s])
    );

    if (source === 'full') {
      const res = await fetch('api/buses.php?snapshot=1', { cache: 'no-store' });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to load full schedule snapshot');
      admState.fbSnapshotFares = Array.isArray(data.fares) ? data.fares : [];
      const items = Array.isArray(data.buses) ? data.buses : [];
      admState.fbLoadedItems = items.map(bus => {
        const match = sessionMap.get(bus.id);
        return {
          action: match ? match.action : 'schedule',
          bus,
          previousTime: match ? match.previousTime : null
        };
      });
      buildFbCaption();
      return;
    }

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

    const [res] = await Promise.all([
      fetch(`api/buses.php?${params.toString()}`, { cache: 'no-store' }),
      includeFares ? ensureSnapshotFares() : Promise.resolve()
    ]);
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

function getFbCleanPlate(bus) {
  const plate = String(bus?.busNumber || '').trim();
  return plate && plate !== '-' ? plate : '';
}

function getFbEntryStatusPrefix(entry, lang) {
  if (entry.action === 'cancelled') {
    return lang === 'en' ? '[CANCELLED] ' : '[අවලංගුයි] ';
  }
  if (entry.action === 'added') {
    return lang === 'en' ? '[NEW] ' : '[නව වාරය] ';
  }
  if (entry.action === 'updated') {
    return lang === 'en' ? '[UPDATED] ' : '[යාවත්කාලීන] ';
  }
  return '';
}

function formatFbTimeRange(entry) {
  const t = entry.bus?.time || '--:--';
  if (entry.previousTime && entry.previousTime !== t) {
    return `${entry.previousTime} -> ${t}`;
  }
  return t;
}

function cleanFbNotes(notes, skipPatterns = []) {
  let txt = String(notes || '').trim();
  if (!txt) return '';
  for (const pat of skipPatterns) {
    if (pat.test(txt)) return '';
  }
  return txt;
}

function cleanBookingUrlForPost(rawUrl) {
  let u = String(rawUrl || '').trim();
  if (!u) return '';
  u = u.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return u;
}

function formatFbSeatBookingLines(bus, opts) {
  if (!opts || !opts.showBooking) return [];
  const phone = String(bus?.bookingPhone || '').trim();
  const link = cleanBookingUrlForPost(bus?.bookingLink);
  if (!phone && !link) return [];

  // Multi-operator labeled phones separated by '|' e.g. "Rajapakse... : 071... | Sethmini... : 070..."
  if (phone && phone.includes('|') && phone.includes(':')) {
    const parts = phone.split('|').map(p => p.trim()).filter(Boolean);
    const out = ['For seat booking'];
    if (link) out.push(link);
    parts.forEach(p => out.push(p));
    return out;
  }

  if (link && phone) {
    return [`For seat booking: ${link} | ${phone}`];
  }
  if (phone) {
    return [`For seat booking: ${phone}`];
  }
  return [`For seat booking: ${link}`];
}

function compactHyphen(text) {
  return String(text || '').replace(/\s*-\s*/g, '-').trim();
}

function stripTrailingParan(text) {
  return String(text || '').replace(/^\((.+)\)$/u, '$1').trim();
}

function formatFbRoute03Or122Line(entry, opts, lang, isInbound = false) {
  const bus = entry.bus || {};
  const prefix = getFbEntryStatusPrefix(entry, lang);
  const timeTxt = formatFbTimeRange(entry);
  const plate = getFbCleanPlate(bus);
  const namePart = opts.showDetails
    ? [bus.busName || bus.operator || '', plate].filter(Boolean).join(' ')
    : (bus.destination || '');

  let noteText = '';
  const rawNotes = String(bus.notes || '').trim();
  if (opts.showVia) {
    noteText = cleanFbNotes(rawNotes, isInbound ? [
      /^බැස්ටියන් මාවත/i,
      /^CBS පිටකොටුව$/i
    ] : []);
  }

  // Normalize Maharagama / Nugegoda / Apeksha hospital return tags
  if (isInbound && noteText) {
    noteText = noteText
      .replace(/^මහරගමින් පිටත්වේ$/u, 'මහරගමින්')
      .replace(/^නුගේගොඩින් පිටත්වේ$/u, 'නුගේගොඩින්');
  }

  let extraBulletLine = '';
  if (noteText && noteText.includes('*')) {
    const idx = noteText.indexOf('*');
    extraBulletLine = noteText.slice(idx).trim();
    noteText = noteText.slice(0, idx).trim();
  }

  // Normalize notes so schedule tags like (ඉරිදා හැර) / (සතියේ දින) / (අර්ධ සුඛෝපභෝගී සේවාව) appear cleanly
  let parenChunk = '';
  if (noteText) {
    let cleaned = noteText.replace(/\s*පැමිණේ$/u, '').trim();
    // Separate trailing day condition if combined without parens
    cleaned = cleaned
      .replace(/\s+(ඉරිදා හැර|සෙනසුරාදා හැර|සතියේ දින)$/u, ')($1')
      .replace(/\s*\.\s*/g, ')(');
    parenChunk = `(${cleaned.replace(/^\(|\)$/g, '').replace(/\)\s*\(/g, ')(')})`;
  }

  if (!isInbound && bus.serviceType === 'Semi-Luxury' && !parenChunk.includes('අර්ධ සුඛෝපභෝගී')) {
    parenChunk += '(අර්ධ සුඛෝපභෝගී සේවාව)';
  }

  const lines = [`${prefix}${timeTxt} ${namePart}${parenChunk}`.trim()];
  lines.push(...formatFbSeatBookingLines(bus, opts));
  if (extraBulletLine) lines.push(extraBulletLine);

  return lines.join('\n');
}

function formatFbExpresswayOutbound(entry, opts, lang) {
  const bus = entry.bus || {};
  const prefix = getFbEntryStatusPrefix(entry, lang);
  const timeTxt = formatFbTimeRange(entry);
  const dest = compactHyphen(lang === 'en' ? translateDynamicText(bus.destination || '', 'en') : (bus.destination || ''));
  const plate = getFbCleanPlate(bus);
  const busLine = [bus.busName || bus.operator || '', plate].filter(Boolean).join(' ');

  const rawNotes = opts.showVia ? String(bus.notes || '').trim() : '';
  const rawVia = opts.showVia ? String(bus.via || '').trim() : '';

  // Clean redundant boilerplate from via & notes
  let cleanVia = rawVia
    .replace(/බරවකුඹුක හුවමාරුව ඔස්සේ අධිවේගී මාර්ගය/gu, '')
    .replace(/බරවකුඹුක හුවමාරුව ඔස්සේ/gu, '')
    .replace(/^දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ$/gu, '')
    .trim();

  let dayOnlyNote = '';
  let originNote = '';
  if (rawNotes) {
    const cleanedNote = rawNotes
      .replace(/\.?\s*බරවකුඹුක හුවමාරුව ඔස්සේ අධිවේගී මාර්ගය\.?/gu, '')
      .replace(/\.?\s*බරවකුඹුක හුවමාරුව ඔස්සේ\.?/gu, '')
      .trim()
      .replace(/\.+$/, '');
    if (/^(ඉරිදා හැර|සෙනසුරාදා හැර|සතියේ දින)/u.test(cleanedNote)) {
      const m = cleanedNote.match(/^(ඉරිදා හැර|සෙනසුරාදා හැර|සතියේ දින)[.\s]*(.*)$/u);
      dayOnlyNote = m ? m[1] : cleanedNote;
      originNote = m && m[2] ? m[2].trim() : '';
    } else if (/^තාවකාලික ධාවනය$/u.test(cleanedNote)) {
      // Plate already contains (Temporary)
      originNote = '';
    } else {
      originNote = cleanedNote;
    }
  }

  let headerParens = '';
  if (cleanVia) headerParens += `(${cleanVia})`;
  if (originNote) headerParens += `(${originNote})`;

  const lines = [`${prefix}${timeTxt} ${dest}${headerParens}`.trim()];
  if (opts.showDetails && busLine) {
    lines.push(dayOnlyNote ? `${busLine}(${dayOnlyNote})` : busLine);
  } else if (dayOnlyNote) {
    lines.push(`(${dayOnlyNote})`);
  }
  lines.push(...formatFbSeatBookingLines(bus, opts));
  return lines.join('\n');
}

function formatFbExpresswayInbound(entry, opts, lang, groupType) {
  const bus = entry.bus || {};
  const prefix = getFbEntryStatusPrefix(entry, lang);
  const timeTxt = formatFbTimeRange(entry);
  const plate = getFbCleanPlate(bus);
  const busLine = [bus.busName || bus.operator || '', plate].filter(Boolean).join(' ');
  const via = opts.showVia ? String(bus.via || '').trim() : '';
  const notes = opts.showVia ? String(bus.notes || '').trim() : '';

  const lines = [];
  if (groupType === 'colombo') {
    lines.push(`${prefix}${timeTxt} ${opts.showDetails ? busLine : (bus.destination || '')}`.trim());
    const parenParts = [];
    if (notes && !/තාවකාලික ධාවනය/u.test(notes)) parenParts.push(notes);
    if (via && via !== 'දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ') parenParts.push(via);
    if (parenParts.length > 0) lines.push(`(${parenParts.join(' ')})`);
  } else {
    let inlineNote = '';
    if (notes && !/කඩවතින් පිටත්වේ|තාවකාලික ධාවනය/u.test(notes)) {
      inlineNote = notes.replace(/\s*\(තාවකාලික ධාවනය\)/u, '').trim();
    } else if (via && !/දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ/u.test(via)) {
      inlineNote = via.replace(/\s*හරහා\s*/u, ' හරහා ').trim();
    }
    if (via && inlineNote && !inlineNote.includes('සූරියවැව') && /සූරියවැව/u.test(via)) {
      inlineNote = via;
    }
    const header = `${prefix}${timeTxt} ${opts.showDetails ? busLine : (bus.destination || '')}`.trim();
    lines.push(inlineNote ? `${header}(${inlineNote})` : header);
  }
  lines.push(...formatFbSeatBookingLines(bus, opts));
  return lines.join('\n');
}

function formatFbRegionalBlock(entry, opts, lang) {
  const bus = entry.bus || {};
  const prefix = getFbEntryStatusPrefix(entry, lang);
  const timeTxt = formatFbTimeRange(entry);
  const destRaw = lang === 'en' ? translateDynamicText(bus.destination || '', 'en') : (bus.destination || '');
  const dest = compactHyphen(destRaw);
  const plate = getFbCleanPlate(bus);
  const busName = bus.busName || bus.operator || '';
  const busLine = [busName, plate].filter(Boolean).join(' ');
  const via = opts.showVia ? String(bus.via || '').trim() : '';
  const notes = opts.showVia ? String(bus.notes || '').trim() : '';

  // Clean up notes: separate origin ("... සිට HH:MM"), service tag, rotation, and return time ("... ආපසු HH:MM")
  let originNote = '';
  let serviceTag = '';
  let rotationTag = '';
  let dayTag = '';
  let returnNote = '';

  if (notes) {
    const cleaned = notes.replace(/\.+$/, '');
    const segments = cleaned.split(/\.\s*/).map(s => s.trim()).filter(Boolean);
    segments.forEach(seg => {
      if (/^(rotation|\(rotation\))$/i.test(seg)) {
        rotationTag = 'rotation';
      } else if (/සුඛෝපභෝගී සේවාව/u.test(seg)) {
        serviceTag = seg;
      } else if (/ආපසු\s+/u.test(seg)) {
        // e.g. "මහනුවරින් ආපසු 10:35" -> "මහනුවරින් 10:35"
        let r = seg.replace(/\s*ආපසු\s+/gu, ' ');
        if (/(ඉරිදා පමණි|සෙනසුරාදා පමණි|ඉරිදා හැර|සෙනසුරාදා හැර|\(.*?\))/u.test(r)) {
          r = r.replace(/\s*\(([^)]+)\)/gu, ')($1');
        }
        returnNote = r;
      } else if (/සිට\s+\d/u.test(seg)) {
        originNote = seg;
      } else if (/^(ඉරිදා|සෙනසුරාදා)/u.test(seg)) {
        dayTag = seg;
      } else if (seg.includes('rotation')) {
        rotationTag = 'rotation';
      } else {
        returnNote = returnNote ? `${returnNote})(${seg}` : seg;
      }
    });
  }

  let destLine = `${prefix}${timeTxt} ${dest}`;
  // For longer routes or specific corridors include key via on first line (matching official FB post)
  const category = bus.category || '';
  const includeViaInline = via && (
    category !== 'route69'
    || /මිහින්තලේ|තලාව|රත්නපුර|අනුරාධපුර|මාතලේ/u.test(via)
  );
  if (includeViaInline && !dest.includes(via.replace(/\s*හරහා$/u, ''))) {
    destLine += `(${via})`;
  }
  if (originNote) {
    destLine += `(${originNote})`;
  }

  const lines = [destLine.trim()];

  if (opts.showDetails && busLine) {
    let suffix = '';
    if (serviceTag) suffix += `(${serviceTag})`;
    if (rotationTag || /\(rotation\)/i.test(busLine)) {
      if (!/\(rotation\)/i.test(busLine)) suffix += '(rotation)';
    }
    if (dayTag) suffix += `(${dayTag})`;
    if (returnNote) suffix += `(${returnNote})`;
    lines.push(`${busLine}${suffix}`);
  } else {
    const meta = [serviceTag, rotationTag, dayTag, returnNote].filter(Boolean).map(s => `(${s})`).join('');
    if (meta) lines.push(meta);
  }

  lines.push(...formatFbSeatBookingLines(bus, opts));
  return lines.join('\n');
}

function formatFareNumber(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val || '');
  return num.toFixed(2);
}

function getLiveFareAmount(fares, routeCode, segmentMatch, typeCode = null) {
  const match = (fares || []).find(f =>
    String(f.route) === routeCode
    && String(f.segment || '').includes(segmentMatch)
    && (!typeCode || String(f.typeCode || f.type_code || '') === typeCode)
  );
  return match ? formatFareNumber(match.fare) : null;
}

function buildFbFaresText(fares, routeFilter) {
  if (!fares || fares.length === 0) return '';
  const routeGroupsMap = {
    route03: ['3-1'],
    route122: ['122/210', '210'],
    expressway: ['EX'],
    route69: ['69', '69-1', '69/15-7', '69/15-7/87-1', '69/15-8'],
    southern: ['11-1', '11/342', '210-2', '211', '211/5', '211/69/45', '363', '363-12', '493-1', '493-3', '493-4', '493/5'],
    uvawellassa: ['25', '25/27/218', '25/76', '998'],
    other: ['3/245', '66', '210/250', '488', '750/3']
  };

  const allowedRoutes = routeFilter !== 'all' ? new Set(routeGroupsMap[routeFilter] || []) : null;
  const sortedFares = fares.slice().sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
  const filtered = sortedFares.filter(f => {
    const r = String(f.route || '');
    if (r === 'EX') return false;
    return allowedRoutes ? allowedRoutes.has(r) : true;
  });
  if (filtered.length === 0) return '';

  const out = [
    '2026 ජූලි 06 වාර්ෂික බස් ගාස්තු සංශෝධනයට අනුව බස් ගාස්තු',
    'N-සාමාන්‍ය සේවා(Normal)',
    'S-අර්ධ සුඛෝපභෝගී සේවා(Semi-Luxury)',
    'A/C-සුඛෝපභෝගී සේවා(Luxury)'
  ];

  // Track printed route+typeCode headers; special handling for 25, 69, 69-1, 211/5
  let lastGroupKey = '';
  let printedRoute25 = false;
  let printedRoute69_1 = false;

  filtered.forEach(item => {
    const r = String(item.route || '');
    const tc = String(item.typeCode || item.type_code || 'N') === 'AC' ? 'A/C' : String(item.typeCode || item.type_code || 'N');
    const segRaw = String(item.segment || '').trim();
    const amt = formatFareNumber(item.fare);

    // Special format for Route 25: "25 ඇඹිලිපිටිය-තණමල්විල(N)" followed by indented sub-lines
    if (r === '25') {
      const m = segRaw.match(/^(.+?)\s*\(([^)]+)\)$/u);
      if (m) {
        if (!printedRoute25) {
          out.push(`25 ${compactHyphen(m[1])}(${tc})`);
          printedRoute25 = true;
        }
        out.push(`${m[2].trim()} ${amt}`);
        lastGroupKey = '25|N';
        return;
      }
    }

    // Special format for Route 69: "69 ඇඹිලිපිටිය-කෑගල්ල(N)\nපෞද්ගලික 827.00"
    if (r === '69') {
      const m = segRaw.match(/^(.+?)\s*\(([^)]+)\)$/u);
      if (m) {
        out.push(`69 ${compactHyphen(m[1])}(${tc})`);
        out.push(`${m[2].trim()} ${amt}`);
        lastGroupKey = '69|N';
        return;
      }
    }

    // Special format for Route 69-1: Private/SLTB under single "69-1 මහනුවර-ඇඹිලිපිටිය(N)"
    if (r === '69-1' && /\((පෞද්ගලික|ලංගම)\)/u.test(segRaw)) {
      const m = segRaw.match(/^(.+?)\s*\(([^)]+)\)$/u);
      if (m) {
        if (!printedRoute69_1) {
          out.push(`69-1 ${compactHyphen(m[1])}(${tc})`);
          printedRoute69_1 = true;
        }
        out.push(`${m[2].trim()} ${amt}`);
        lastGroupKey = '69-1|N';
        return;
      }
    }

    const cleanSeg = compactHyphen(segRaw.replace(/\s*\(A\/C\)$/i, ''));
    const groupKey = r === '211/5'
      ? (segRaw.includes('කුඹුගොඩආර') ? `211/5-sub|${tc}` : `${r}|${tc}|${item.id}`)
      : `${r}|${tc}`;

    const showRoutePrefix = groupKey !== lastGroupKey && !(r === '211/5' && lastGroupKey.startsWith('211/5-sub'));
    out.push(showRoutePrefix ? `${r} ${cleanSeg}(${tc}) ${amt}` : `${cleanSeg}(${tc}) ${amt}`);
    lastGroupKey = groupKey;
  });

  return out.join('\n');
}

function formatBusCaptionEntry(entry, lang, opts) {
  const bus = entry?.bus || {};
  const action = entry?.action;
  const previousTime = entry?.previousTime;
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
    timeStr = `${previousTime} -> ${bus.time}`;
  }

  const tagPrefix = action === 'added'
    ? (lang === 'en' ? '[NEW] ' : '[නව වාරය] ')
    : (action === 'updated' && (!previousTime || previousTime === bus.time)
      ? (lang === 'en' ? '[UPDATED] ' : '[යාවත්කාලීන] ')
      : '');

  const routeTxt = bus.route ? (lang === 'en' ? `Route ${bus.route}` : `මාර්ග අංක ${bus.route}`) : '';
  const lines = [`• ${tagPrefix}${timeStr} | ${routeTxt ? `${routeTxt} - ` : ''}${destLabel}`];

  if (opts.showDetails) {
    const plate = getFbCleanPlate(bus);
    const details = [srvLabel, bus.operator, bus.busName, plate].filter(Boolean).join(' • ');
    if (details) lines.push(`   ${details}`);
  }

  if (opts.showVia && bus.via) {
    const viaLabel = lang === 'en' ? translateDynamicText(bus.via, 'en') : translateDynamicText(bus.via, 'si');
    lines.push(`   ${lang === 'en' ? 'Via' : 'හරහා'}: ${viaLabel}`);
  }

  if (opts.showBooking) {
    const contactParts = [];
    if (bus.bookingPhone) contactParts.push(`For seat booking: ${bus.bookingPhone}`);
    if (bus.bookingLink) contactParts.push(bus.bookingLink);
    if (contactParts.length > 0) lines.push(`   ${contactParts.join(' | ')}`);
    if (opts.showVia && bus.notes) lines.push(`   (${bus.notes})`);
  }

  return lines.join('\n');
}

function sortByBusTime(a, b) {
  return String(a.bus?.time || '').localeCompare(String(b.bus?.time || ''));
}

window.buildFbCaption = function() {
  const textarea = document.getElementById('fbCaptionTextarea');
  if (!textarea) return;

  try {
    const source = document.getElementById('fbSourceSelect')?.value || 'full';
    const routeFilter = document.getElementById('fbRouteFilter')?.value || 'all';
    const lang = document.getElementById('fbLangSelect')?.value || 'si';
    const customNote = (document.getElementById('fbCustomNote')?.value || '').trim();
    const opts = {
      showVia: Boolean(document.getElementById('fbOptShowVia')?.checked),
      showDetails: Boolean(document.getElementById('fbOptShowDetails')?.checked),
      showBooking: Boolean(document.getElementById('fbOptShowBooking')?.checked),
      includeFares: Boolean(document.getElementById('fbOptIncludeFares')?.checked)
    };

    let entries = (admState.fbLoadedItems || []).slice();
    if (routeFilter !== 'all') {
      entries = entries.filter(e => e.bus?.category === routeFilter);
    }
    entries.sort(sortByBusTime);

    if (entries.length === 0) {
      textarea.value = lang === 'en'
        ? 'No matching or updated bus schedules found for this route/selection. Try choosing "Full Official Timetable & Fares" or another route.'
        : 'මෙම මාර්ගය හෝ තේරීම සඳහා ගැලපෙන බස් කාලසටහන් හමු නොවීය. කරුණාකර "සම්පූර්ණ නිල කාලසටහන" හෝ වෙනත් මාර්ගයක් තෝරන්න.';
      updateFbCharCount();
      return;
    }

    // English-only concise format
    if (lang === 'en') {
      const todayDate = getColomboDateStr();
      const departures = entries.filter(e => e.bus?.direction === 'from_embilipitiya');
      const arrivals = entries.filter(e => e.bus?.direction === 'to_embilipitiya');
      const out = [
        'EMB BUSES | Embilipitiya Central Bus Station Timetable',
        `Date: ${todayDate}`
      ];
      if (customNote) out.push(`Notice: ${customNote}`);
      out.push('');
      if (departures.length > 0) {
        out.push('Departures from Embilipitiya:');
        departures.forEach(entry => out.push(formatBusCaptionEntry(entry, 'en', opts)));
        out.push('');
      }
      if (arrivals.length > 0) {
        out.push('Towards Embilipitiya (Returns):');
        arrivals.forEach(entry => out.push(formatBusCaptionEntry(entry, 'en', opts)));
        out.push('');
      }
      const fares = admState.fbSnapshotFares || [];
      if (opts.includeFares && fares.length > 0) {
        const fareText = buildFbFaresText(fares, routeFilter);
        if (fareText) out.push(fareText);
      }
      out.push('View full schedules and 2026 bus fares on the EMB BUSES portal.');
      textarea.value = out.join('\n').trim();
      updateFbCharCount();
      return;
    }

  // Official Sinhala Facebook Post Template (or Bilingual)
  const out = [];
  if (customNote) {
    out.push(`📢 ${customNote}`);
    out.push('');
  }

    const fares = admState.fbSnapshotFares || [];
    const r03Norm = getLiveFareAmount(fares, '3-1', 'කොළඹ', 'N') || '724.00';
    const r03Semi = getLiveFareAmount(fares, '3-1', 'කොළඹ', 'S') || '1086.00';
    const r122Norm = getLiveFareAmount(fares, '122/210', 'කොළඹ', 'N') || '793.00';
    const r122Semi = getLiveFareAmount(fares, '122/210', 'කොළඹ', 'S') || '1190.00';

    const r03Dep = entries.filter(e => e.bus?.category === 'route03' && e.bus?.direction === 'from_embilipitiya');
    const r03Arr = entries.filter(e => e.bus?.category === 'route03' && e.bus?.direction === 'to_embilipitiya');
    const r122Dep = entries.filter(e => e.bus?.category === 'route122' && e.bus?.direction === 'from_embilipitiya');
    const r122Arr = entries.filter(e => e.bus?.category === 'route122' && e.bus?.direction === 'to_embilipitiya');
    const expDep = entries.filter(e => e.bus?.category === 'expressway' && e.bus?.direction === 'from_embilipitiya');
    const expArr = entries.filter(e => e.bus?.category === 'expressway' && e.bus?.direction === 'to_embilipitiya');
    const r69List = entries.filter(e => e.bus?.category === 'route69');
    const southList = entries.filter(e => e.bus?.category === 'southern');
    const uvaList = entries.filter(e => e.bus?.category === 'uvawellassa');
    const otherList = entries.filter(e => e.bus?.category === 'other');

    if (r03Dep.length > 0) {
      out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් මාර්ග අංක 03 පරණ පාර ඔස්සේ කොළඹ දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
      if (source === 'full' || routeFilter === 'route03') {
        out.push('වැදගත්: සාමාන්‍ය මාර්ගය ඔස්සේ පිටකොටුව දක්වාම ගමන්ගන්නා මගියෙක්ට සහ පිටකොටුවෙන් බස් රථයට ගොඩවෙන මගියෙක්ට පරණ පාර ඔස්සේ ධාවනය වන බස් රථයක් තෝරාගැනීමෙන් කාලයත් මුදලත් දෙකම ඉතිරි කර ගත හැකි වේ.');
        out.push('(X)ඇඹිලිපිටිය 03 කොළඹ(පරණ පාර)');
        out.push('සම්පූර්ණ දුර ප්‍රමාණය:165kmක් පමණ');
        out.push('සාමාන්‍ය ධාවන කාලය:පැය 4 මිනිත්තු 45ක් පමණ');
        out.push('සම්පූර්ණ ගමන් ගාස්තුව');
        out.push(`සාමාන්‍ය සේවා: රු.${r03Norm}`);
        out.push(`අර්ධ සුඛෝපභෝගී සේවා: රු.${r03Semi}`);
      }
      r03Dep.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, false)));
    }

    if (r122Dep.length > 0) {
      out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් මාර්ග අංක 122 අලුත් පාර ඔස්සේ කොළඹ දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
      if (source === 'full' || routeFilter === 'route122') {
        out.push('(X)ඇඹිලිපිටිය 122 කොළඹ(අලුත් පාර)');
        out.push('සම්පූර්ණ දුර ප්‍රමාණය:175kmක් පමණ');
        out.push('සාමාන්‍ය ධාවන කාලය:පැය 5 මිනිත්තු 15ක් පමණ');
        out.push('සම්පූර්ණ ගමන් ගාස්තුව');
        out.push(`සාමාන්‍ය සේවා: රු.${r122Norm}`);
        out.push(`අර්ධ සුඛෝපභෝගී සේවා: රු.${r122Semi}`);
      }
      r122Dep.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, false)));
    }

    if (r03Arr.length > 0) {
      const r03Bastian = r03Arr.filter(e => e.bus?.operator !== 'SLTB');
      const r03Cbs = r03Arr.filter(e => e.bus?.operator === 'SLTB');
      if (r03Bastian.length > 0) {
        out.push('පිටකොටුව බැස්ටියන් මාවත අන්තර් පළාත් දුර ගමන් සේවා බස් නැවතුම්පොළින් මාර්ග අංක 03 පරණ පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
        r03Bastian.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, true)));
      }
      if (r03Cbs.length > 0) {
        out.push('පිටකොටුව මධ්‍යම බස් නැවතුම්පොළින් (CBS) මාර්ග අංක 03 පරණ පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
        r03Cbs.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, true)));
      }
    }

    if (r122Arr.length > 0) {
      const r122OtherTown = r122Arr.filter(e =>
        /මහරගම|නුගේගොඩින්|අපේක්ෂා/u.test(String(e.bus?.notes || ''))
      );
      const r122Cbs = r122Arr.filter(e => e.bus?.operator === 'SLTB' && !r122OtherTown.includes(e));
      const r122Bastian = r122Arr.filter(e => e.bus?.operator !== 'SLTB' && !r122OtherTown.includes(e));
      if (r122Bastian.length > 0) {
        out.push('පිටකොටුව බැස්ටියන් මාවත අන්තර් පළාත් දුර ගමන් සේවා බස් නැවතුම්පොළින් මාර්ග අංක 122 අලුත් පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
        r122Bastian.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, true)));
      }
      if (r122Cbs.length > 0) {
        out.push('පිටකොටුව මධ්‍යම බස් නැවතුම්පොළින් (CBS) මාර්ග අංක 122 අලුත් පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
        r122Cbs.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, true)));
      }
      if (r122OtherTown.length > 0) {
        out.push('අලුත් පාරේ වෙනත් ප්‍රධාන නගරවල සිට ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
        r122OtherTown.forEach(e => out.push(formatFbRoute03Or122Line(e, opts, lang, true)));
      }
    }

    if (expDep.length > 0 || expArr.length > 0) {
      out.push('බරවකුඹුක හුවමාරුව හරහා ඇඹිලිපිටිය සිට දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ ධාවනයට යොදවා ඇති බස් රථ කාලසටහන');
      if (expDep.length > 0) {
        out.push('ඇඹිලිපිටියෙන් පිටත්වීමේ වේලාවන්');
        expDep.forEach(e => out.push(formatFbExpresswayOutbound(e, opts, lang)));
      }
      if (expArr.length > 0) {
        const fromColombo = [];
        const fromKadawatha = [];
        const fromKarapitiya = [];
        const fromMakumbura = [];
        expArr.forEach(e => {
          const b = e.bus || {};
          const viaNotesOrig = `${b.via || ''} ${b.notes || ''} ${b.origin || ''}`;
          if (/කරාපිටියෙන්/u.test(b.origin || '') || /කරාපිටිය/u.test(b.origin || '')) {
            fromKarapitiya.push(e);
          } else if (/කඩවත/u.test(b.origin || '') || /කඩවතින්/u.test(viaNotesOrig)) {
            fromKadawatha.push(e);
          } else if (/කොළඹ/u.test(b.origin || '') || /පෑලියගොඩ|කඩුවෙල හුවමාරුව/u.test(b.via || '')) {
            fromColombo.push(e);
          } else {
            fromMakumbura.push(e);
          }
        });
        if (fromColombo.length > 0) {
          out.push('කොළඹින් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්');
          fromColombo.forEach(e => out.push(formatFbExpresswayInbound(e, opts, lang, 'colombo')));
        }
        if (fromMakumbura.length > 0) {
          out.push('මාකුඹුරෙන් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්');
          fromMakumbura.forEach(e => out.push(formatFbExpresswayInbound(e, opts, lang, 'makumbura')));
        }
        if (fromKadawatha.length > 0) {
          out.push('කඩවතින් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්');
          fromKadawatha.forEach(e => out.push(formatFbExpresswayInbound(e, opts, lang, 'kadawatha')));
        }
        if (fromKarapitiya.length > 0) {
          out.push('කරාපිටියෙන් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්');
          fromKarapitiya.forEach(e => out.push(formatFbExpresswayInbound(e, opts, lang, 'karapitiya')));
        }
      }
      if (source === 'full' || routeFilter === 'expressway') {
        const exGalle = getLiveFareAmount(fares, 'EX', 'ගාල්ල') || '1130.00';
        const exMak = getLiveFareAmount(fares, 'EX', 'මාකුඹුර') || '1670.00';
        const exKad = getLiveFareAmount(fares, 'EX', 'කඩවත') || '1830.00';
        const exCol = getLiveFareAmount(fares, 'EX', 'ඇඹිලිපිටිය - කොළඹ') || '1850.00';
        const exUda = getLiveFareAmount(fares, 'EX', 'උඩවලව') || '1960.00';
        const exKol = getLiveFareAmount(fares, 'EX', 'කොලොන්න') || '2150.00';
        out.push('සම්පූර්ණ ගමන් ගාස්තුව:');
        out.push(`ඇඹිලිපිටිය-ගාල්ල/කරාපිටිය ${exGalle}`);
        out.push(`ඇඹිලිපිටිය-මාකුඹුර ${exMak}`);
        out.push(`ඇඹිලිපිටිය-කඩවත ${exKad}`);
        out.push(`ඇඹිලිපිටිය-කොළඹ ${exCol}`);
        out.push(`උඩවලව-කොළඹ ${exUda}`);
        out.push(`කොලොන්න-කොළඹ ${exKol}`);
        out.push('දෛනිකව ධාවනය වන බස් රථ සංඛ්‍යාව අනුව මෙම කාලසටහනෙහි සුළු වෙනස්කම් සිදු විය හැක.');
        out.push('යම් බස් රථයක ආසන ධාරිතාව සම්පූර්ණ වූ පසු නියමිත වේලාවට කලින් වුවද ගමන් ආරම්භ කිරීම සිදු වේ.');
        out.push('ආසන ධාරිතාව කොළඹින්ම සම්පූර්ණ වුවහොත් එම කොළඹ-ඇඹිලිපිටිය අධිවේගී මාර්ග බස් රථය මාකුඹුර අධිවේගී බස් නැවතුම්පොළට නොපැමිණේ.');
        out.push('පවතින මාර්ග අවහිරතා හේතුවෙන් කොළඹ-ඇඹිලිපිටිය අධිවේගී මාර්ග බස් රථ හයිලෙවල් මාර්ගය ඔස්සේ ධාවනය නොවේ. පෑලියගොඩින් අධිවේගී මාර්ගයට පිවිස මාකුඹුර අධිවේගී බස් නැවතුම්පොළට පැමිණේ.');
        out.push('සඳුදා දිනවල සහ දීර්ඝ සතිඅන්තයකට පසු එළඹෙන වැඩ කරන දිනයෙහි ඇඹිලිපිටිය සිට අලුයම ගමන් වාර සඳහා අධික මගී තදබදයක් පවතින බැවින් ඇතිවන අපහසුතා අවම කරගැනීමට පෙර දින උදෑසන අදාළ බස් රථයේ දුරකථන අංකයට අමතා ආසනයක් වෙන්කරවා ගැනීම උචිත වේ. ඒ සඳහා අමතර ගාස්තුවක් අය නොකෙරේ.');
        out.push('ලංගම බස් රථවල ආසන sltb.eseat.lk හරහා වෙන්කරවා ගැනීමේදී රු. 110ක අමතර ගාස්තුවක් අය වේ.');
      }
    }

    if (r69List.length > 0) {
      out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් මාර්ග අංක 69 ඔස්සේ ගමන්ගන්නා කෑගල්ල/මහනුවර/මාතලේ/අනුරාධපුර/වව්නියා/යාපනය/ත්‍රිකුණාමලය දුර ගමන් සේවා බස් රථ කාලසටහන');
      r69List.forEach(e => out.push(formatFbRegionalBlock(e, opts, lang)));
      if (source === 'full' || routeFilter === 'route69') {
        out.push('ඉහත දක්වා ඇති සාමාන්‍ය ගාස්තු බස් රථ අතරින් සබරගමුව පළාත් මාර්ගස්ථ මගී ප්‍රවාහන අධිකාරිය යටතේ ධාවනය වන ඇඹිලිපිටිය 69 කෑගල්ල පෞද්ගලික බස් රථවල ගාස්තු අවස්ථා ප්‍රමාණය වැඩි නිසා ගමන් ගාස්තුව අනෙකුත් සාමාන්‍ය ගාස්තු බස් රථවලට සාපේක්ෂව ඉහළ අගයකි.');
      }
    }
    if (southList.length > 0) {
      out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් දක්ෂිණ පුරවරයට ගමන්ගන්නා දුර ගමන් සේවා බස් රථ කාලසටහන');
      southList.forEach(e => out.push(formatFbRegionalBlock(e, opts, lang)));
    }
    if (uvaList.length > 0) {
      out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් ඌව වෙල්ලස්සට ගමන්ගන්නා දුර ගමන් සේවා බස් රථ කාලසටහන');
      uvaList.forEach(e => out.push(formatFbRegionalBlock(e, opts, lang)));
    }
    if (otherList.length > 0) {
      out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් ගමන්ගන්නා අනෙක් දුර ගමන් සේවා බස් රථ කාලසටහන');
      otherList.forEach(e => out.push(formatFbRegionalBlock(e, opts, lang)));
    }

    if (opts.includeFares && fares.length > 0) {
      const fareText = buildFbFaresText(fares, routeFilter);
      if (fareText) {
        out.push(fareText);
      }
    }

    textarea.value = out.join('\n').trim();
    updateFbCharCount();
  } catch (err) {
    console.error('buildFbCaption error:', err);
    textarea.value = `Error generating caption: ${err.message || err}`;
    updateFbCharCount();
    showToast(err.message || 'Failed to build caption', 'danger');
  }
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

// ==========================================================================
// WEB & DATA VERIFICATION CENTER
// ==========================================================================
let verifyLastIssues = [];
let verifyIssueFilter = 'all';

window.setVerifyIssueFilter = function(filter) {
  verifyIssueFilter = filter;
  document.querySelectorAll('[data-verify-filter]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-verify-filter') === filter);
  });
  renderVerifyIssues();
};

let lastVerifySnapshot = null;

window.runPortalVerification = async function() {
  admState.verifyHasRun = true;
  const isEn = admState.lang === 'en';
  const runBtn = document.getElementById('runPortalVerifyBtn');
  const checklistEl = document.getElementById('verifyLiveChecklist');
  const issuesEl = document.getElementById('verifyIssuesList');
  if (runBtn) runBtn.disabled = true;
  if (checklistEl) checklistEl.innerHTML = `<li class="verify-check-idle">${isEn ? 'Running live checks across web portal, APIs & SQLite...' : 'වෙබ් පිටුව, API සහ SQLite පරීක්ෂා කරමින් පවතී...'}</li>`;
  if (issuesEl) issuesEl.innerHTML = `<div class="verify-check-idle">${isEn ? 'Inspecting bus schedules, 2026 fares, and assets...' : 'බස් කාලසටහන්, 2026 ගාස්තු සහ ගොනු පරීක්ෂා කරමින් පවතී...'}</div>`;

  try {
    const [verifyRes, indexRes, snapRes, faresRes] = await Promise.all([
      fetch('api/verify_portal.php', { cache: 'no-store' }),
      fetch('index.php', { cache: 'no-store' }),
      fetch('api/buses.php?snapshot=1', { cache: 'no-store' }),
      fetch('api/fares.php?limit=5', { cache: 'no-store' })
    ]);

    const verifyData = await verifyRes.json();
    if (!verifyData.success) throw new Error(verifyData.error || 'Verification API failed');

    const indexHtml = await indexRes.text();
    const snapData = await snapRes.json();
    const faresData = await faresRes.json();

    const dbBuses = verifyData.counts?.buses ?? 0;
    const dbFares = verifyData.counts?.fares ?? 0;
    const pubBuses = Array.isArray(snapData?.buses) ? snapData.buses.length : -1;
    const pubFares = Array.isArray(snapData?.fares) ? snapData.fares.length : -1;
    const syncMatches = pubBuses === dbBuses && pubFares === dbFares;

    const requiredIds = ['upcomingRoutesGrid', 'nextBusDetails', 'timetableContainer', 'faresSection', 'routeComparisonBanner'];
    const domIdsPresent = indexRes.ok && requiredIds.every(id => indexHtml.includes(`id="${id}"`));
    const assetsMissing = (verifyData.assetChecks || []).filter(a => !a.ok);

    lastVerifySnapshot = {
      verifyData,
      indexStatus: indexRes.status,
      domIdsPresent,
      snapOk: Boolean(snapData?.success),
      pubBuses,
      pubFares,
      dbBuses,
      dbFares,
      syncMatches,
      faresOk: Boolean(faresRes.ok && faresData?.success),
      faresStatus: faresRes.status,
      assetsMissing,
      assetsTotal: (verifyData.assetChecks || []).length
    };

    verifyLastIssues = Array.isArray(verifyData.issues) ? verifyData.issues : [];
    renderVerifySnapshot();

    const errorsCount = (verifyData.counts?.errors ?? 0) + (lastVerifySnapshot.liveErrors ?? 0);
    showToast(
      errorsCount === 0
        ? (isEn ? 'Web portal & data verification completed' : 'වෙබ් පිටුව සහ දත්ත පරීක්ෂාව සාර්ථකව අවසන් විය')
        : (isEn ? `Verification found ${errorsCount} error(s)` : `පරීක්ෂාවේදී දෝෂ ${errorsCount} ක් හමු විය`),
      errorsCount === 0 ? 'success' : 'warning'
    );
  } catch (err) {
    showToast(err.message, 'danger');
    if (checklistEl) checklistEl.innerHTML = `<li class="verify-check-idle">${escapeHtml(err.message)}</li>`;
  } finally {
    if (runBtn) runBtn.disabled = false;
  }
};

function renderVerifySnapshot() {
  if (!lastVerifySnapshot) return;
  const isEn = admState.lang === 'en';
  const s = lastVerifySnapshot;
  const verifyData = s.verifyData;
  const checklistEl = document.getElementById('verifyLiveChecklist');
  const coverageEl = document.getElementById('verifyCoverageBody');

  const liveChecks = [
    {
      label: isEn ? 'SQLite Database Integrity' : 'SQLite දත්ත සමුදාය',
      ok: Boolean(verifyData.sqliteOk),
      status: verifyData.sqliteOk ? (isEn ? 'OK' : 'නිවැරදියි') : String(verifyData.sqliteIntegrity || 'Failed')
    },
    {
      label: isEn ? 'Public Portal Core Widgets' : 'පොදු වෙබ් පිටුවේ කොටස්',
      ok: s.domIdsPresent,
      status: s.domIdsPresent ? `HTTP ${s.indexStatus} • ${isEn ? 'OK' : 'සම්පූර්ණයි'}` : (isEn ? 'Missing Sections' : 'කොටස් අඩුයි')
    },
    {
      label: isEn ? 'DB & Web Snapshot Sync' : 'දත්ත සමුදාය සහ වෙබ් සමමුහුර්තය',
      ok: Boolean(s.snapOk && s.syncMatches),
      status: s.syncMatches
        ? (isEn ? `${s.pubBuses} Buses • ${s.pubFares} Fares` : `බස් ${s.pubBuses} • ගාස්තු ${s.pubFares}`)
        : (isEn ? `Mismatch (${s.pubBuses}/${s.dbBuses})` : `වෙනසක් (${s.pubBuses}/${s.dbBuses})`)
    },
    {
      label: isEn ? 'Public Fares API' : 'පොදු ගාස්තු API',
      ok: s.faresOk,
      status: s.faresOk ? `HTTP ${s.faresStatus} • ${isEn ? 'Working' : 'ක්‍රියාත්මකයි'}` : (isEn ? 'Error' : 'දෝෂයකි')
    },
    {
      label: isEn ? 'Static Assets & Fonts' : 'රූප සහ අකුරු ගොනු',
      ok: s.assetsMissing.length === 0,
      status: s.assetsMissing.length === 0
        ? `${s.assetsTotal}/${s.assetsTotal} ${isEn ? 'Verified' : 'තහවුරුයි'}`
        : `${isEn ? 'Missing' : 'අඩුයි'}: ${s.assetsMissing.map(a => a.file).join(', ')}`
    }
  ];

  s.liveErrors = liveChecks.filter(c => !c.ok).length;

  if (checklistEl) {
    checklistEl.innerHTML = liveChecks.map(c => `
      <li>
        <span class="verify-check-left">
          <i class="fas ${c.ok ? 'fa-check-circle' : 'fa-times-circle'}" style="color:${c.ok ? '#10b981' : '#ef4444'}"></i>
          <span>${escapeHtml(c.label)}</span>
        </span>
        <span class="verify-badge ${c.ok ? 'verify-badge-ok' : 'verify-badge-err'}">${escapeHtml(c.status)}</span>
      </li>
    `).join('');
  }

  const catLabels = isEn ? {
    route03: 'Route 03 (Old Rd)',
    route122: 'Route 122 (New Rd)',
    expressway: 'Expressway',
    route69: 'Route 69 (Kandy)',
    southern: 'Southern',
    uvawellassa: 'Uva Wellassa',
    other: 'Other Routes'
  } : {
    route03: '03 පරණ පාර',
    route122: '122 අලුත් පාර',
    expressway: 'අධිවේගී මාර්ගය',
    route69: '69 මහනුවර',
    southern: 'දකුණු පළාත',
    uvawellassa: 'ඌව වෙල්ලස්ස',
    other: 'වෙනත් දුර ගමන්'
  };
  const coverage = verifyData.categoryCoverage || {};
  if (coverageEl) {
    coverageEl.innerHTML = Object.entries(catLabels).map(([key, name]) => {
      const row = coverage[key] || { from_embilipitiya: 0, to_embilipitiya: 0, total: 0 };
      return `
        <tr>
          <td><strong>${escapeHtml(name)}</strong></td>
          <td>${row.from_embilipitiya}</td>
          <td>${row.to_embilipitiya}</td>
          <td><strong>${row.total}</strong></td>
        </tr>
      `;
    }).join('');
  }

  const passedLiveCount = liveChecks.filter(c => c.ok).length;
  const errorsCount = (verifyData.counts?.errors ?? 0) + s.liveErrors;
  const warningsCount = verifyData.counts?.warnings ?? 0;
  const infoCount = verifyData.counts?.info ?? 0;

  document.getElementById('verifyWebSyncVal').textContent = errorsCount === 0
    ? (isEn ? 'SYNCED' : 'නිවැරදියි')
    : (isEn ? `${errorsCount} ISSUE${errorsCount === 1 ? '' : 'S'}` : `දෝෂ ${errorsCount}`);
  document.getElementById('verifyLastChecked').textContent = isEn
    ? `Checked ${verifyData.checkedAt} • by ${verifyData.checkedBy}`
    : `පරීක්ෂා කළේ ${verifyData.checkedAt} • ${verifyData.checkedBy}`;
  document.getElementById('verifyPassedVal').textContent = `${passedLiveCount}/${liveChecks.length}`;
  document.getElementById('verifyCountsSub').textContent = isEn
    ? `${s.dbBuses} buses • ${s.dbFares} fares • ${verifyData.counts?.bookingBuses ?? 0} booking • ${verifyData.counts?.ads ?? 0} ads`
    : `බස් ${s.dbBuses} • ගාස්තු ${s.dbFares} • වෙන්කිරීම් ${verifyData.counts?.bookingBuses ?? 0} • දැන්වීම් ${verifyData.counts?.ads ?? 0}`;
  document.getElementById('verifyWarnVal').textContent = String(warningsCount + infoCount);
  document.getElementById('verifyErrVal').textContent = String(errorsCount);

  document.getElementById('vCntAll').textContent = String(verifyLastIssues.length);
  document.getElementById('vCntErr').textContent = String(verifyLastIssues.filter(i => i.severity === 'error').length);
  document.getElementById('vCntWarn').textContent = String(verifyLastIssues.filter(i => i.severity === 'warning').length);
  document.getElementById('vCntInfo').textContent = String(verifyLastIssues.filter(i => i.severity === 'info').length);

  renderVerifyIssues();
}

function renderVerifyIssues() {
  const listEl = document.getElementById('verifyIssuesList');
  if (!listEl) return;
  const isEn = admState.lang === 'en';

  const filtered = verifyIssueFilter === 'all'
    ? verifyLastIssues
    : verifyLastIssues.filter(i => i.severity === verifyIssueFilter);

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="verify-check-idle"><i class="fas fa-check-circle" style="color:#10b981"></i> ${isEn ? 'No issues detected. All checked records look healthy!' : 'කිසිදු දෝෂයක් හමු නොවීය. සියලු දත්ත නිවැරදියි!'}</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(issue => {
    const badgeCls = issue.severity === 'error'
      ? 'verify-badge-err'
      : (issue.severity === 'warning' ? 'verify-badge-warn' : 'verify-badge-ok');
    const sevLabel = issue.severity === 'error'
      ? (isEn ? 'ERROR' : 'දෝෂය')
      : (issue.severity === 'warning' ? (isEn ? 'WARNING' : 'අවවාදය') : (isEn ? 'INFO' : 'තොරතුරු'));
    let actionBtn = '';
    if (issue.type === 'bus' && issue.id) {
      actionBtn = `<button type="button" class="glass-btn glass-btn-sm" onclick="verifyEditBus(${issue.id})"><i class="fas fa-edit"></i> ${isEn ? `Edit Bus #${issue.id}` : `බස් #${issue.id} සකසන්න`}</button>`;
    } else if (issue.type === 'fare' && issue.record) {
      const idx = verifyLastIssues.indexOf(issue);
      actionBtn = `<button type="button" class="glass-btn glass-btn-sm" onclick="verifyEditFare(${idx})"><i class="fas fa-edit"></i> ${isEn ? `Edit Fare #${issue.id}` : `ගාස්තු #${issue.id} සකසන්න`}</button>`;
    } else if (issue.type === 'ad') {
      actionBtn = `<button type="button" class="glass-btn glass-btn-sm" onclick="switchAdminTab('ads')"><i class="fas fa-rectangle-ad"></i> ${isEn ? 'Open Ads Manager' : 'දැන්වීම් කළමනාකරණය'}</button>`;
    }
    return `
      <div class="verify-issue-row">
        <div class="verify-issue-main">
          <div class="verify-issue-title">
            <span class="verify-badge ${badgeCls}">${sevLabel}</span>
            <span>${escapeHtml(issue.title || '')}</span>
          </div>
          <div class="verify-issue-detail">${escapeHtml(issue.detail || '')}</div>
        </div>
        <div>${actionBtn}</div>
      </div>
    `;
  }).join('');
}

window.verifyEditBus = async function(id) {
  try {
    const res = await fetch(`api/buses.php?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.success || !data.bus) throw new Error(data.error || 'Bus record not found');
    const existingIdx = admState.busItems.findIndex(b => b.id === data.bus.id);
    if (existingIdx >= 0) admState.busItems[existingIdx] = data.bus;
    else admState.busItems.push(data.bus);
    openBusModal(data.bus.id);
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

window.verifyEditFare = function(issueIndex) {
  const issue = verifyLastIssues[issueIndex];
  const item = issue?.record;
  if (!item) return;
  const existingIdx = admState.fareItems.findIndex(f => f.id === item.id);
  if (existingIdx >= 0) admState.fareItems[existingIdx] = item;
  else admState.fareItems.push(item);
  openFareModal(item.id);
};
