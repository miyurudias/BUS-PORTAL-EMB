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
  fbLoadedFares: [],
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
  loadAdminVisitors();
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
    adminBrandTitle: isEn ? 'Admin & Staff Control Panel' : 'පාලන පුවරුව (Admin & Staff Panel)',
    viewPublicBtnText: isEn ? 'View Passenger Portal' : 'මගී ද්වාරය බලන්න',
    adminLogoutText: isEn ? 'Logout' : 'පිටවීම',
    admLblTotal: isEn ? 'Total Buses' : 'සමස්ත බස් වාර',
    admLblExpressway: isEn ? 'Expressway' : 'දක්ෂිණ අධිවේගී',
    admLblRoute03: isEn ? 'Route 03' : '03 පරණ පාර',
    admLblRoute122: isEn ? 'Route 122' : '122 අලුත් පාර',
    admLblFares: isEn ? 'Fare Stages' : 'ගාස්තු සටහන්',
    admTabBusesText: isEn ? 'Manage Bus Schedules' : 'බස් කාලසටහන් කළමනාකරණය',
    admTabFaresText: isEn ? 'Manage 2026 Fares' : '2026 බස් ගාස්තු කළමනාකරණය',
    admTabVisitorsText: isEn ? 'Web Users' : 'වෙබ් පරිශීලකයින්',
    admTabToolsText: isEn ? 'Backup / Import / Reset' : 'Backup / Import / Reset',
    admVisitorsTitleText: isEn ? 'Web Users & Visitors Analytics' : 'වෙබ් පරිශීලකයින් සහ පැමිණීම්',
    admRefreshVisitorsText: isEn ? 'Refresh' : 'යාවත්කාලීන කරන්න',
    visLblActive: isEn ? 'Active Now (5 min)' : 'දැන් සක්‍රිය (වි. 5)',
    visLblToday: isEn ? "Today's Users" : 'අද පරිශීලකයින්',
    visLblWeek: isEn ? 'Last 7 Days Users' : 'දින 7 පරිශීලකයින්',
    visLblTotal: isEn ? 'All-Time Users' : 'මුළු පරිශීලකයින්',
    visDailyTitle: isEn ? 'Daily Breakdown (Last 14 Days)' : 'දෛනික සාරාංශය (දින 14)',
    visRecentTitle: isEn ? 'Recent Web Users' : 'මෑත පැමිණි පරිශීලකයින්',
    admTabAccountText: isAdm
      ? (isEn ? 'Accounts & Staff' : 'ගිණුම් සහ සේවක කළමනාකරණය')
      : (isEn ? 'Change Password' : 'මුරපදය වෙනස් කිරීම'),
    admAddBusBtnText: isEn ? 'Add New Bus' : 'නව බස් රථයක් එක්කරන්න',
    admAddFareBtnText: isEn ? 'Add Fare Stage' : 'නව ගාස්තුවක් එක්කරන්න',
    admFaresTitleText: isEn ? '2026 Bus Fares Editor' : '2026 බස් ගාස්තු සංස්කරණය',
    chgUserTitle: isEn ? 'Change My Username' : 'පරිශීලක නාමය වෙනස් කිරීම (Change Username)',
    btnSaveUsernameText: isEn ? 'Update Username' : 'Update Username',
    chgPwdTitle: isEn ? 'Change My Password' : 'මගේ මුරපදය වෙනස් කිරීම',
    empMgmtTitle: isEn ? 'Staff Accounts' : 'සේවක ගිණුම් කළමනාකරණය',
    toolExportTitle: isEn ? 'SQLite Backup (JSON Export)' : 'SQLite දත්ත Backup (JSON Export)',
    toolImportTitle: isEn ? 'Restore from JSON File' : 'දත්ත ගොනුවක් ආයාත කිරීම (JSON Import)',
    toolResetTitle: isEn ? 'Reset Factory Defaults' : 'මුල් නිල දත්ත වලට යළි සකසන්න (Factory Reset)',
    admFbCaptionBtnText: isEn ? 'FB Post Caption' : 'FB Post Caption',
    admFaresFbBtnText: isEn ? 'FB Post Caption' : 'FB Post Caption',
    fbModalTitleText: isEn ? 'Facebook Post Caption Summary' : 'Facebook Post Caption සාරාංශය',
    fbSourceLabel: isEn ? 'Schedules to Include (Source):' : 'ඇතුළත් කළ යුතු කාලසටහන් (Source):',
    fbLangLabel: isEn ? 'Caption Language:' : 'Caption භාෂාව (Post Language):',
    fbNoteLabel: isEn ? 'Announcement / Custom Note (Optional):' : 'විශේෂ නිවේදනය / සටහන (Optional):',
    fbOptViaText: isEn ? 'Via Route Towns' : 'හරහා (Via Route)',
    fbOptDetailsText: isEn ? 'Bus Name / Plate / Notes' : 'බස් නම / අංකය / සටහන්',
    fbOptBookingText: isEn ? 'Booking Phone / Link' : 'දුරකථන / ආසන වෙන්කිරීම්',
    fbOptFaresText: isEn ? '2026 Bus Fares' : '2026 බස් ගාස්තු',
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
  if (tab === 'visitors') {
    loadAdminVisitors();
  }
};

const adminTabs = [...document.querySelectorAll('[data-admin-tab]')];
adminTabs.forEach((tab, index) => {
  tab.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? adminTabs[0] : event.key === 'End' ? adminTabs[adminTabs.length - 1]
      : adminTabs[(index + (event.key === 'ArrowRight' ? 1 : adminTabs.length - 1)) % adminTabs.length];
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
  const cardsEl = document.getElementById('admBusCardsList');
  const pagEl = document.getElementById('admBusPagination');
  if (!tbody) return;
  const isEn = admState.lang === 'en';

  if (admState.busItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted);">No matching bus schedules found.</td></tr>`;
    if (cardsEl) {
      cardsEl.innerHTML = `<div class="empty-state"><i class="fas fa-bus"></i><h3>${isEn ? 'No matching bus schedules found.' : 'ගැලපෙන බස් කාලසටහන් හමු නොවීය.'}</h3></div>`;
    }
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
          <button type="button" class="glass-btn glass-btn-sm fb-row-btn" onclick="openFbCaptionModal('single', ${b.id})" title="FB Post Caption Summary" aria-label="${isEn ? 'Create Facebook caption' : 'Facebook සටහන සකස් කරන්න'}">
            <i class="fab fa-facebook-f"></i>
          </button>
          <button type="button" class="glass-btn glass-btn-sm" onclick="openBusModal(${b.id})" title="Edit" aria-label="${isEn ? 'Edit bus schedule' : 'බස් කාලසටහන සංස්කරණය කරන්න'}">
            <i class="fas fa-pen"></i>
          </button>
          <button type="button" class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteBusRecord(${b.id})" title="Delete" aria-label="${isEn ? 'Delete bus schedule' : 'බස් කාලසටහන මකන්න'}">
            <i class="fas fa-trash-alt"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  if (cardsEl) {
    cardsEl.innerHTML = admState.busItems.map(b => {
      const dest = translateDynamicText(b.destination, admState.lang);
      const busName = translateDynamicText(b.busName || 'Service', admState.lang);
      const via = translateDynamicText(b.via, admState.lang);
      const notes = translateDynamicText(b.notes, admState.lang);
      const dirIcon = b.direction === 'from_embilipitiya'
        ? `<span style="color: #34d399;"><i class="fas fa-arrow-up"></i> ${isEn ? 'Departure' : 'පිටත්වීම'}</span>`
        : `<span style="color: var(--theme-primary);"><i class="fas fa-arrow-down"></i> ${isEn ? 'To Emb' : 'ඇඹිලිපිටියට'}</span>`;

      let serviceBadge = `<span class="badge badge-normal">${escapeHtml(b.serviceType)}</span>`;
      if (b.serviceType === 'Expressway') serviceBadge = `<span class="badge badge-expressway"><i class="fas fa-bolt"></i> ${isEn ? 'Expressway' : 'අධිවේගී'}</span>`;
      else if (b.serviceType === 'Semi-Luxury') serviceBadge = `<span class="badge badge-semilux"><i class="fas fa-star-half-alt"></i> ${isEn ? 'Semi-Luxury' : 'අර්ධ සුඛෝපභෝගී'}</span>`;
      else if (b.serviceType === 'Luxury') serviceBadge = `<span class="badge badge-luxury"><i class="fas fa-gem"></i> ${isEn ? 'Luxury' : 'සුඛෝපභෝගී'}</span>`;

      const operatorBadge = b.operator === 'SLTB'
        ? `<span class="badge badge-sltb"><i class="fas fa-bus"></i> ${isEn ? 'SLTB' : 'ලංගම'}</span>`
        : `<span class="badge badge-private"><i class="fas fa-user-tie"></i> ${isEn ? 'Private' : 'පෞද්ගලික'}</span>`;

      return `
        <article class="bus-card bus-strip admin-bus-card">
          <div class="strip-time-col">
            <span class="dep-time">${escapeHtml(b.time)}</span>
            <span class="route-pill">${escapeHtml(b.route || '-')}</span>
          </div>

          <div class="strip-main-col">
            <div class="strip-top-line">
              <span class="bus-destination">${escapeHtml(dest)}</span>
              <span class="strip-dir-tag">${dirIcon}</span>
            </div>
            <div class="strip-meta-line">
              <span class="strip-bus-name"><strong>${escapeHtml(busName)}</strong></span>
              ${b.busNumber && b.busNumber !== '-' ? `<span class="bus-plate">${escapeHtml(b.busNumber)}</span>` : ''}
            </div>
            ${via ? `<div class="strip-via"><i class="fas fa-route" aria-hidden="true"></i><span>${escapeHtml(via)}</span></div>` : ''}
            ${notes ? `<div class="strip-note"><i class="fas fa-info-circle" aria-hidden="true"></i><span>${escapeHtml(notes)}</span></div>` : ''}
            <div class="adm-card-updated"><i class="fas fa-user-clock" aria-hidden="true"></i> ${escapeHtml(b.updatedBy || 'system')}</div>
          </div>

          <div class="strip-right-col">
            <div class="badge-group">
              ${operatorBadge}
              ${serviceBadge}
            </div>
            <div class="adm-card-actions">
              <button type="button" class="glass-btn glass-btn-sm fb-row-btn" onclick="openFbCaptionModal('single', ${b.id})" title="FB Post Caption" aria-label="${isEn ? 'Create Facebook caption' : 'Facebook සටහන සකස් කරන්න'}">
                <i class="fab fa-facebook-f"></i>
              </button>
              <button type="button" class="glass-btn glass-btn-primary glass-btn-sm" onclick="openBusModal(${b.id})" title="Edit" aria-label="${isEn ? 'Edit bus schedule' : 'බස් කාලසටහන සංස්කරණය කරන්න'}">
                <i class="fas fa-pen"></i> <span>${isEn ? 'Edit' : 'සංස්කරණය'}</span>
              </button>
              <button type="button" class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteBusRecord(${b.id})" title="Delete" aria-label="${isEn ? 'Delete bus schedule' : 'බස් කාලසටහන මකන්න'}">
                <i class="fas fa-trash-alt"></i>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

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
      routeSel.innerHTML = '<option value="all">All Routes</option>'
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

window.loadAdminVisitors = async function() {
  try {
    const res = await fetch('api/analytics.php', { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) return;

    const s = data.summary || {};
    const d = data.devices || {};
    const l = data.languages || {};

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setEl('visActiveNow', s.activeNow ?? 0);
    setEl('visTodayUsers', s.todayUsers ?? 0);
    setEl('visWeekUsers', s.weekUsers ?? 0);
    setEl('visTotalUsers', s.totalUsers ?? 0);
    setEl('visTodayViewsPill', `Today Views: ${s.todayViews ?? 0}`);
    setEl('visTotalViewsPill', `Total Views: ${s.totalViews ?? 0}`);
    setEl('visDevicePill', `Mobile: ${d.Mobile ?? 0} • Tablet: ${d.Tablet ?? 0} • Desktop: ${d.Desktop ?? 0}`);
    setEl('visLangPill', `සිංහල: ${l.si ?? 0} • English: ${l.en ?? 0}`);

    const dailyBody = document.getElementById('admVisitorsDailyBody');
    if (dailyBody) {
      const daily = data.daily || [];
      dailyBody.innerHTML = daily.length
        ? daily.map(row => `
            <tr>
              <td style="font-weight:700;">${escapeHtml(row.date)}</td>
              <td><span class="badge badge-expressway">${row.users}</span></td>
              <td style="font-weight:700; color:var(--theme-primary);">${row.views}</td>
            </tr>
          `).join('')
        : `<tr><td colspan="3" style="text-align:center; padding:1.25rem; color:var(--text-muted);">No visitor data recorded yet.</td></tr>`;
    }

    const recentBody = document.getElementById('admVisitorsRecentBody');
    if (recentBody) {
      const recent = data.recent || [];
      recentBody.innerHTML = recent.length
        ? recent.map(row => `
            <tr>
              <td><span class="bus-plate">#${escapeHtml(row.visitorCode)}</span></td>
              <td><span class="badge ${row.deviceType === 'Mobile' ? 'badge-private' : 'badge-normal'}">${escapeHtml(row.deviceType)}</span></td>
              <td>${row.lang === 'en' ? 'EN' : 'සිං'}</td>
              <td><span class="route-pill">${escapeHtml(row.lastTab)}</span></td>
              <td style="font-weight:700;">${row.pageViews}</td>
              <td style="font-size:0.78rem; color:var(--text-muted); white-space:nowrap;">${escapeHtml(row.lastSeen)}</td>
            </tr>
          `).join('')
        : `<tr><td colspan="6" style="text-align:center; padding:1.25rem; color:var(--text-muted);">No recent visitors yet.</td></tr>`;
    }
  } catch (err) {
    console.warn('Could not load visitor analytics:', err);
  }
};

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

  if (langSel && !langSel.value) {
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
  } else {
    admState.fbSingleEntry = null;
    if (singleOpt) singleOpt.style.display = 'none';
    if (mode === 'auto') {
      sourceSel.value = 'full';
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
  const source = document.getElementById('fbSourceSelect')?.value || 'full';
  const textarea = document.getElementById('fbCaptionTextarea');
  if (textarea) {
    textarea.value = 'Generating Facebook caption...';
  }

  const sessionMap = new Map(
    admState.sessionChanges.filter(s => s.bus).map(s => [s.bus.id, s])
  );

  async function ensureFaresLoaded() {
    try {
      const snapRes = await fetch('api/buses.php?snapshot=1', { cache: 'no-store' });
      const snapData = await snapRes.json();
      if (snapData.success) {
        admState.fbLoadedFares = (snapData.fares || []).slice().sort((a, b) => a.id - b.id);
        return snapData;
      }
    } catch (e) {
      // Fall back to empty fares
    }
    return null;
  }

  if (source === 'single' && admState.fbSingleEntry) {
    admState.fbLoadedItems = [admState.fbSingleEntry];
    if (admState.fbLoadedFares.length === 0) await ensureFaresLoaded();
    buildFbCaption();
    return;
  }

  if (source === 'session') {
    admState.fbLoadedItems = admState.sessionChanges.slice();
    if (admState.fbLoadedFares.length === 0) await ensureFaresLoaded();
    buildFbCaption();
    return;
  }

  try {
    if (source === 'full') {
      const snapData = await ensureFaresLoaded();
      if (!snapData || !snapData.success) {
        throw new Error('Failed to load full schedule snapshot');
      }
      admState.fbLoadedItems = (snapData.buses || []).map(bus => {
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
      limit: source === 'filtered' ? '500' : '150'
    });

    if (source === 'filtered') {
      params.set('tab', admState.busCategory);
      params.set('direction', admState.busDirection);
      params.set('service', admState.busService);
      params.set('search', admState.busSearch.trim());
      params.set('sort', 'time');
    } else {
      params.set('tab', 'all');
      params.set('sort', 'recent');
    }

    const [busRes] = await Promise.all([
      fetch(`api/buses.php?${params.toString()}`, { cache: 'no-store' }),
      admState.fbLoadedFares.length === 0 ? ensureFaresLoaded() : Promise.resolve(null)
    ]);
    const data = await busRes.json();
    if (!data.success) throw new Error(data.error || 'Failed to load buses for caption');

    let items = data.items || [];
    if (source === 'today') {
      const todayStr = getColomboDateStr();
      items = items.filter(b => String(b.updatedAt || '').startsWith(todayStr));
    } else if (source === 'recent') {
      const userEdited = items.filter(b => b.updatedBy && b.updatedBy !== 'system');
      items = userEdited.length > 0 ? userEdited.slice(0, 15) : items.slice(0, 15);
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

function cleanFbUrl(url) {
  return String(url || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

function extractFbOriginExtra(origin) {
  const m = String(origin || '').match(/\(([^)]+)\)/);
  if (!m) return '';
  const extra = m[1].trim();
  return /^CBS$/i.test(extra) ? '' : extra;
}

function isGenericFbVia(via) {
  const v = String(via || '').trim();
  if (!v) return true;
  const genericSet = [
    'පරණ පාර ඔස්සේ',
    'පරණ පාර ඔස්සේ (රත්නපුර, අවිස්සාවේල්ල)',
    'අලුත් පාර ඔස්සේ',
    'අලුත් පාර ඔස්සේ (හයිලෙවල් / රත්නපුර)',
    'දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ',
    'අධිවේගී මාර්ගය ඔස්සේ',
    'බරවකුඹුක හුවමාරුව ඔස්සේ',
    'බරවකුඹුක හුවමාරුව ඔස්සේ අධිවේගී මාර්ගය'
  ];
  return genericSet.includes(v);
}

function normalizeFbParenSpacing(text) {
  return String(text || '')
    .replace(/\s+\((rotation|Temporary)\)/gi, '($1)')
    .trim();
}

function formatFbBusIdentity(bus) {
  let name = normalizeFbParenSpacing(bus.busName || '');
  let num = normalizeFbParenSpacing(bus.busNumber || '');
  if (!num || num === '-') return name;

  const plateTokens = num.replace(/\([^)]*\)/g, '').match(/[A-Z]{2,3}-\d+/g) || [];
  if (plateTokens.length > 0 && plateTokens.every(p => name.includes(p))) {
    const hasRotInNum = /\(rotation\)/i.test(num);
    if (hasRotInNum && !/\(rotation\)/i.test(name)) {
      return `${name}(rotation)`;
    }
    return name;
  }

  // Handle "& Chilaw" + "NB-9660 & Chilaw NA-9015(rotation)" without duplicating "Chilaw"
  if (name.includes('&') && num.includes('&')) {
    const nameParts = name.split('&').map(s => s.trim());
    const numParts = num.split('&').map(s => s.trim());
    if (nameParts.length === 2 && numParts.length === 2) {
      if (numParts[1].toLowerCase().includes(nameParts[1].toLowerCase())) {
        return `${nameParts[0]} ${numParts[0]} & ${numParts[1]}`;
      }
      if (!/[A-Z]{2,3}-\d+/.test(name)) {
        return `${nameParts[0]} ${numParts[0]} & ${nameParts[1]} ${numParts[1]}`;
      }
    }
  }

  return `${name} ${num}`.trim();
}

function splitFbNotesAndStar(rawNotes) {
  const txt = String(rawNotes || '').trim();
  if (!txt) return { mainNote: '', starLines: [] };
  const idx = txt.indexOf('*');
  if (idx === -1) return { mainNote: txt, starLines: [] };
  const before = txt.slice(0, idx).trim();
  const after = txt.slice(idx).trim();
  return {
    mainNote: before,
    starLines: after ? [after] : []
  };
}

function formatFbBookingLines(bus) {
  const phone = String(bus.bookingPhone || '').trim();
  const link = cleanFbUrl(bus.bookingLink || '');
  if (!phone && !link) return [];

  // Multi-operator booking (e.g. "0712500700 | Suhada: 0769200553 / 0719848348")
  if (phone.includes(':')) {
    const parts = phone.split('|').map(s => s.trim()).filter(Boolean);
    const out = ['For seat booking'];
    const nameFirst = (bus.busName || '').split('&')[0]?.replace(/\s*[A-Z]{2,3}-\d+/g, '').trim() || 'Booking';
    parts.forEach((part, idx) => {
      if (part.includes(':')) {
        const [op, nums] = part.split(':').map(s => s.trim());
        const fullOp = op.toLowerCase() === 'suhada' ? 'Suhada Super Line' : op;
        out.push(`${fullOp}: ${nums.replace(/\s*\/\s*/g, ' | ')}`);
      } else {
        const prefix = idx === 0 && link ? `${link} | ` : '';
        out.push(`${nameFirst}: ${prefix}${part}`);
      }
    });
    return out;
  }

  // Two operators listed in busName with 3 phone numbers ("0716814053 | 0772274165 | 0704900099")
  if ((bus.busName || '').includes('&') && !link && phone.split('|').length === 3) {
    const ops = (bus.busName || '').split('&').map(s => s.replace(/\s*[A-Z]{2,3}-\d+/g, '').trim());
    const nums = phone.split('|').map(s => s.trim());
    if (ops.length === 2 && ops[0] && ops[1]) {
      return [
        'For seat booking',
        `${ops[0]} : ${nums[0]} | ${nums[1]}`,
        `${ops[1]} : ${nums[2]}`
      ];
    }
  }

  // Single operator with "&" in busName where phones belong to first operator (e.g. 2 phones)
  if ((bus.busName || '').includes('&') && !link && phone.split('|').length === 2 && /Rajapakse/i.test(bus.busName || '')) {
    const op0 = (bus.busName || '').split('&')[0].replace(/\s*[A-Z]{2,3}-\d+/g, '').trim();
    return ['For seat booking', `${op0} : ${phone}`];
  }

  const combined = [link, phone].filter(Boolean).join(' | ');
  return [`For seat booking: ${combined}`];
}

function formatParenChain(parts) {
  return parts
    .map(p => String(p || '').trim())
    .filter(Boolean)
    .map(p => (p.startsWith('(') && p.endsWith(')') ? p : `(${p})`))
    .join('');
}

function sortEntriesByTime(entries) {
  return entries.slice().sort((a, b) => {
    const cmp = String(a.bus.time || '').localeCompare(String(b.bus.time || ''));
    return cmp !== 0 ? cmp : (a.bus.id || 0) - (b.bus.id || 0);
  });
}

function getFareAmountStr(fares, route, segmentPart, type, fallback) {
  const match = (fares || []).find(f =>
    f.route === route &&
    f.type === type &&
    String(f.segment || '').includes(segmentPart)
  );
  return Number(match ? match.fare : fallback).toFixed(2);
}

function getFbSessionTag(entry, showSessionTag) {
  if (!entry) return '';
  if (entry.action === 'cancelled') return '(අවලංගුයි / CANCELLED)';
  if (showSessionTag && entry.previousTime && entry.previousTime !== entry.bus.time) {
    return `(කලින් ${entry.previousTime})`;
  }
  return '';
}

function formatColomboLineBus(entry, opts, showSessionTag, skipNotesSet = []) {
  const bus = entry.bus;
  const { mainNote, starLines } = splitFbNotesAndStar(bus.notes);
  const originExtra = extractFbOriginExtra(bus.origin);
  const timeStr = bus.time || '--:--';
  const identity = opts.showDetails ? formatFbBusIdentity(bus) : (bus.operator || '');

  const parens = [];
  if (opts.showDetails) {
    if (mainNote && !skipNotesSet.includes(mainNote)) {
      // Split nested trailing day rule e.g. "... හරහා (ඉරිදා හැර)" into two parens cleanly
      const subParen = mainNote.match(/^(.*?)\s*\(([^)]+)\)$/);
      if (subParen && subParen[1].trim()) {
        parens.push(subParen[1].trim().replace(/\s+පැමිණේ$/, ''));
        parens.push(subParen[2].trim());
      } else {
        let cleaned = mainNote.replace(/\s+පැමිණේ$/, '').trim();
        if (cleaned === 'නුගේගොඩ දක්වා පමණි') cleaned = 'නුගේගොඩ දක්වා';
        if (cleaned === 'මහරගම දක්වා පමණි') cleaned = 'මහරගම දක්වා';
        if (cleaned === 'මහරගමින් පිටත්වේ') cleaned = 'මහරගමින්';
        if (cleaned === 'නුගේගොඩින් පිටත්වේ') cleaned = 'නුගේගොඩින්';
        parens.push(cleaned);
      }
    } else if (originExtra) {
      parens.push(originExtra);
    }

    if (bus.serviceType === 'Semi-Luxury' && !parens.some(p => p.includes('අර්ධ සුඛෝපභෝගී'))) {
      parens.push('අර්ධ සුඛෝපභෝගී සේවාව');
    }
  }

  if (opts.showVia && !isGenericFbVia(bus.via)) {
    const norm = s => String(s || '').replace(/,\s*/g, ',').replace(/^ඇඹිලිපිටිය(?:\s*හරහා|\s*,)\s*/g, '').trim();
    const viaNorm = norm(bus.via);
    const alreadyCovered = parens.some(p => {
      const pNorm = norm(p);
      return pNorm.includes(viaNorm) || viaNorm.includes(pNorm);
    });
    if (!alreadyCovered) {
      parens.push(bus.via);
    }
  }

  // Other towns on Route 122 return (e.g. Maharagama Apeksha Hospital)
  if (bus.category === 'route122' && bus.direction === 'to_embilipitiya' &&
      !String(bus.origin || '').includes('බැස්ටියන්') && !String(bus.origin || '').includes('CBS')) {
    if (parens.length === 0 && bus.origin) {
      parens.push(`${bus.origin}ින්`);
    }
  }

  const sessTag = getFbSessionTag(entry, showSessionTag);
  if (sessTag) parens.push(sessTag);

  const lines = [`${timeStr} ${identity}${formatParenChain(parens)}`.trim()];
  if (opts.showBooking) {
    lines.push(...formatFbBookingLines(bus));
  }
  if (opts.showDetails && starLines.length > 0) {
    lines.push(...starLines);
  }
  return lines.join('\n');
}

function formatExpresswayFromBus(entry, opts, showSessionTag) {
  const bus = entry.bus;
  const originExtra = extractFbOriginExtra(bus.origin);
  const { mainNote, starLines } = splitFbNotesAndStar(bus.notes);
  const dest = String(bus.destination || '').replace(/\s*-\s*/g, '-').trim();

  const line1Parens = [];
  if (opts.showVia && !isGenericFbVia(bus.via)) {
    line1Parens.push(bus.via);
  }
  if (originExtra) {
    line1Parens.push(originExtra);
  }
  const sessTag = getFbSessionTag(entry, showSessionTag);
  if (sessTag) line1Parens.push(sessTag);

  const lines = [`${bus.time} ${dest}${formatParenChain(line1Parens)}`];

  if (opts.showDetails) {
    const identity = formatFbBusIdentity(bus);
    const line2Parens = [];
    if (mainNote && !isGenericFbVia(mainNote) && mainNote !== originExtra && mainNote !== 'තාවකාලික ධාවනය') {
      const cleanedNotes = mainNote
        .split('.')
        .map(s => s.trim())
        .filter(s => s && s !== originExtra && !isGenericFbVia(s));
      cleanedNotes.forEach(n => line2Parens.push(n));
    }
    lines.push(`${identity}${formatParenChain(line2Parens)}`);
  }

  if (opts.showBooking) {
    lines.push(...formatFbBookingLines(bus));
  }
  if (opts.showDetails && starLines.length > 0) {
    lines.push(...starLines);
  }
  return lines.join('\n');
}

function formatExpresswayToBus(entry, opts, showSessionTag, originGroup) {
  const bus = entry.bus;
  const originExtra = extractFbOriginExtra(bus.origin);
  const { mainNote, starLines } = splitFbNotesAndStar(bus.notes);
  const identity = opts.showDetails ? formatFbBusIdentity(bus) : (bus.operator || '');
  const sessTag = getFbSessionTag(entry, showSessionTag);
  const lines = [];

  if (originGroup === 'colombo') {
    lines.push(`${bus.time} ${identity}${sessTag ? ` ${sessTag}` : ''}`.trim());
    const detailParts = [];
    if (opts.showDetails && mainNote && mainNote !== 'තාවකාලික ධාවනය') {
      detailParts.push(mainNote);
    }
    if (opts.showVia && !isGenericFbVia(bus.via)) {
      detailParts.push(bus.via);
    }
    if (detailParts.length > 0) {
      lines.push(`(${detailParts.join(' ')})`);
    }
  } else {
    const parens = [];
    if (originExtra || (opts.showVia && !isGenericFbVia(bus.via))) {
      const combinedParts = [];
      if (originExtra) combinedParts.push(originExtra);
      if (opts.showVia && !isGenericFbVia(bus.via) && bus.via !== originExtra) {
        combinedParts.push(bus.via);
      }
      if (combinedParts.length > 0) {
        if (originGroup === 'karapitiya' && opts.showDetails && mainNote && !mainNote.includes(originExtra)) {
          combinedParts.push(mainNote);
        }
        parens.push(combinedParts.join('. ').replace(/\. \./g, '.').replace(/(සිට \d{2}:\d{2})\. /, '$1 '));
      }
    }
    const cleanMainNote = mainNote.replace(/\s*\(තාවකාලික ධාවනය\)\s*/g, '').trim();
    if (opts.showDetails && cleanMainNote && cleanMainNote !== originExtra &&
        cleanMainNote !== 'කඩවතින් පිටත්වේ' &&
        !parens.some(p => p.includes(cleanMainNote)) &&
        !/මීගමුව සිට \d{2}:\d{2}/.test(cleanMainNote) &&
        cleanMainNote !== 'තාවකාලික ධාවනය') {
      parens.push(cleanMainNote);
    }
    if (sessTag) parens.push(sessTag);
    lines.push(`${bus.time} ${identity}${formatParenChain(parens)}`.trim());
  }

  if (opts.showBooking) {
    lines.push(...formatFbBookingLines(bus));
  }
  if (opts.showDetails && starLines.length > 0) {
    lines.push(...starLines);
  }
  return lines.join('\n');
}

function formatRegionalBus(entry, opts, showSessionTag) {
  const bus = entry.bus;
  const originExtra = extractFbOriginExtra(bus.origin);
  const { mainNote, starLines } = splitFbNotesAndStar(bus.notes);
  let dest = String(bus.destination || '').replace(/\s*-\s*/g, '-').trim();

  // Handle "කෑගල්ල (රත්නපුර හරහා)" or "මාතලේ (මහනුවර හරහා)" cleanly
  if (bus.category === 'route69') {
    if (dest === 'මාතලේ (මහනුවර හරහා)') dest = 'මහනුවර-මාතලේ';
    else if (dest === 'කෑගල්ල (රත්නපුර හරහා)') dest = 'රත්නපුර-කෑගල්ල';
    else if (dest === 'කුරුණෑගල (කෑගල්ල හරහා)') dest = 'කෑගල්ල-කුරුණෑගල';
    else if (dest === 'කතරගම (තණමල්විල හරහා)') dest = 'තණමල්විල-කතරගම';
  }
  if (bus.category === 'southern' && dest === 'කතරගම (තණමල්විල හරහා)') {
    dest = 'තණමල්විල-කතරගම';
  }

  const line1Parens = [];
  if (opts.showVia && bus.via) {
    const viaClean = String(bus.via).trim();
    const skipRegionalVia =
      (bus.category === 'southern' && (viaClean === 'නෝනාගම, මාතර හරහා' || viaClean === 'හම්බන්තොට, තිස්සමහාරාම හරහා' || viaClean === 'දෙනියාය හරහා' || viaClean === 'තණමල්විල හරහා කතරගම')) ||
      (bus.category === 'route69' && (
        viaClean === 'පැල්මඩුල්ල, රත්නපුර, කෑගල්ල, මාවනැල්ල හරහා' ||
        viaClean === 'කෑගල්ල, මාවනැල්ල හරහා' ||
        viaClean === 'රත්නපුර හරහා' ||
        viaClean === 'කෑගල්ල හරහා' ||
        viaClean === 'පැල්මඩුල්ල, රත්නපුර හරහා' ||
        viaClean.includes('රත්නපුර හරහා කෑගල්ල') ||
        viaClean.includes('මහනුවර හරහා මාතලේ') ||
        viaClean.includes('කෑගල්ල හරහා කුරුණෑගල')
      )) ||
      (bus.category === 'other' && viaClean === 'පල්ලෙබැද්ද, බලංගොඩ හරහා');

    if (!skipRegionalVia && !dest.includes(viaClean)) {
      line1Parens.push(viaClean);
    }
  }
  if (originExtra) {
    line1Parens.push(originExtra);
  }
  const sessTag = getFbSessionTag(entry, showSessionTag);
  if (sessTag) line1Parens.push(sessTag);

  const lines = [`${bus.time} ${dest}${formatParenChain(line1Parens)}`];

  if (opts.showDetails) {
    const identity = formatFbBusIdentity(bus);
    const line2Parens = [];
    if (mainNote) {
      const parts = mainNote.split('.').map(s => s.trim()).filter(Boolean);
      parts.forEach(part => {
        if (originExtra && part === originExtra) return;
        if (originExtra && part.includes(originExtra)) return;
        if (part.toLowerCase() === 'rotation' && /\(rotation\)/i.test(identity)) return;
        // Split "(rotation)" or "(ඉරිදා පමණි)" if bundled
        const cleanPart = part.replace(/\s+ආපසු\s+/g, ' ').trim();
        const nested = cleanPart.match(/^(.*?)\s*\(([^)]+)\)$/);
        if (nested) {
          const left = nested[1].trim();
          const right = nested[2].trim();
          if (left && !(left.toLowerCase() === 'rotation' && /\(rotation\)/i.test(identity))) {
            line2Parens.push(left);
          }
          if (right && !(right.toLowerCase() === 'rotation' && /\(rotation\)/i.test(identity))) {
            line2Parens.push(right);
          }
        } else if (cleanPart) {
          line2Parens.push(cleanPart);
        }
      });
    }
    if (bus.serviceType === 'Semi-Luxury' && !line2Parens.some(p => p.includes('අර්ධ සුඛෝපභෝගී'))) {
      line2Parens.unshift('අර්ධ සුඛෝපභෝගී සේවාව');
    } else if (bus.serviceType === 'Luxury' && !line2Parens.some(p => p.includes('සුඛෝපභෝගී'))) {
      line2Parens.unshift('සුඛෝපභෝගී සේවාව');
    }
    lines.push(`${identity}${formatParenChain(line2Parens)}`);
  }

  if (opts.showBooking) {
    lines.push(...formatFbBookingLines(bus));
  }
  if (opts.showDetails && starLines.length > 0) {
    lines.push(...starLines);
  }
  return lines.join('\n');
}

function buildFbFaresBlock(fares, onlyExpressway = false) {
  const sorted = (fares || []).slice().sort((a, b) => a.id - b.id);
  const exFares = sorted.filter(f => f.route === 'EX');
  const lines = [];

  if (onlyExpressway) {
    if (exFares.length === 0) return [];
    lines.push('සම්පූර්ණ ගමන් ගාස්තුව:');
    exFares.forEach(f => {
      const seg = String(f.segment || '').replace(/\s*\(අධිවේගී\)\s*/g, '').replace(/\s*\/\s*/g, '/').replace(/\s*-\s*/g, '-').trim();
      lines.push(`${seg} ${Number(f.fare).toFixed(2)}`);
    });
    return lines;
  }

  const regularFares = sorted.filter(f => f.route !== 'EX');
  if (regularFares.length === 0) return [];

  lines.push('2026 ජූලි 06 වාර්ෂික බස් ගාස්තු සංශෝධනයට අනුව බස් ගාස්තු');
  lines.push('N-සාමාන්‍ය සේවා(Normal)');
  lines.push('S-අර්ධ සුඛෝපභෝගී සේවා(Semi-Luxury)');
  lines.push('A/C-සුඛෝපභෝගී සේවා(Luxury)');

  const groups = [];
  const groupMap = new Map();
  regularFares.forEach(f => {
    const key = `${f.route}||${f.typeCode}`;
    if (!groupMap.has(key)) {
      const grp = { route: f.route, typeCode: f.typeCode, items: [] };
      groupMap.set(key, grp);
      groups.push(grp);
    }
    groupMap.get(key).items.push(f);
  });

  groups.forEach(grp => {
    let subHeaderEmitted = new Set();
    grp.items.forEach((f, idx) => {
      let seg = String(f.segment || '').trim();
      if (f.typeCode === 'A/C') {
        seg = seg.replace(/\s*\(A\/C\)\s*$/i, '').trim();
      }
      const subMatch = seg.match(/^(.*?)\s*\(([^)]*(?:හරහා|පෞද්ගලික|ලංගම)[^)]*)\)$/);
      const prefix = idx === 0 ? `${grp.route} ` : '';

      if (subMatch) {
        const baseSeg = subMatch[1].replace(/\s*-\s*/g, '-').trim();
        const subLabel = subMatch[2].trim();
        const headerKey = `${baseSeg}||${grp.typeCode}`;
        if (!subHeaderEmitted.has(headerKey)) {
          lines.push(`${prefix}${baseSeg}(${grp.typeCode})`);
          subHeaderEmitted.add(headerKey);
        }
        lines.push(`${subLabel} ${Number(f.fare).toFixed(2)}`);
      } else {
        const cleanSeg = seg.replace(/\s*-\s*/g, '-').trim();
        lines.push(`${prefix}${cleanSeg}(${grp.typeCode}) ${Number(f.fare).toFixed(2)}`);
      }
    });
  });

  return lines;
}

window.buildFbCaption = function() {
  const textarea = document.getElementById('fbCaptionTextarea');
  if (!textarea) return;

  const source = document.getElementById('fbSourceSelect')?.value || 'full';
  const lang = document.getElementById('fbLangSelect')?.value || 'si';
  const customNote = (document.getElementById('fbCustomNote')?.value || '').trim();
  const opts = {
    showVia: Boolean(document.getElementById('fbOptShowVia')?.checked),
    showDetails: Boolean(document.getElementById('fbOptShowDetails')?.checked),
    showBooking: Boolean(document.getElementById('fbOptShowBooking')?.checked),
    includeFares: Boolean(document.getElementById('fbOptIncludeFares')?.checked)
  };

  const entries = admState.fbLoadedItems || [];
  const fares = admState.fbLoadedFares || [];
  const showSessionTag = source === 'session';

  if (entries.length === 0) {
    textarea.value = lang === 'en'
      ? 'No matching bus schedules found for this selection.'
      : 'මෙම තේරීම සඳහා බස් කාලසටහන් හමු නොවීය.';
    updateFbCharCount();
    return;
  }

  const out = [];
  if (customNote) {
    out.push(customNote);
  }

  if (lang === 'en') {
    const r03From = sortEntriesByTime(entries.filter(e => e.bus.category === 'route03' && e.bus.direction === 'from_embilipitiya'));
    const r122From = sortEntriesByTime(entries.filter(e => e.bus.category === 'route122' && e.bus.direction === 'from_embilipitiya'));
    const r03To = sortEntriesByTime(entries.filter(e => e.bus.category === 'route03' && e.bus.direction === 'to_embilipitiya'));
    const r122To = sortEntriesByTime(entries.filter(e => e.bus.category === 'route122' && e.bus.direction === 'to_embilipitiya'));
    const exAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'expressway'));
    const r69All = sortEntriesByTime(entries.filter(e => e.bus.category === 'route69'));
    const southAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'southern'));
    const uvaAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'uvawellassa'));
    const otherAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'other'));

    const appendEnList = (header, list) => {
      if (list.length === 0) return;
      out.push(header);
      list.forEach(entry => {
        const b = entry.bus;
        const dest = translateDynamicText(b.destination || '', 'en');
        const id = opts.showDetails ? formatFbBusIdentity(b) : (b.operator || '');
        const via = opts.showVia && !isGenericFbVia(b.via) ? ` (${translateDynamicText(b.via, 'en')})` : '';
        out.push(`${b.time} ${dest} - ${id}${via}`.trim());
        if (opts.showBooking) out.push(...formatFbBookingLines(b));
      });
    };

    appendEnList('Embilipitiya to Colombo Route 03 (Low-Level Road) Timetable', r03From);
    appendEnList('Embilipitiya to Colombo Route 122 (High-Level Road) Timetable', r122From);
    appendEnList('Colombo to Embilipitiya Route 03 (Low-Level Road) Timetable', r03To);
    appendEnList('Colombo to Embilipitiya Route 122 (High-Level Road) Timetable', r122To);
    appendEnList('Southern Expressway Bus Timetable (via Barawakumbuka Interchange)', exAll);
    appendEnList('Route 69 Long-Distance Timetable (Kegalle / Kandy / North)', r69All);
    appendEnList('Southern Province Long-Distance Timetable', southAll);
    appendEnList('Uva Wellassa Long-Distance Timetable', uvaAll);
    appendEnList('Other Long-Distance Services Timetable', otherAll);

    if (opts.includeFares && fares.length > 0 && (source === 'full' || admState.busCategory === 'all')) {
      out.push('2026 Bus Fares (July 06 Annual Revision)');
      fares.slice().sort((a, b) => a.id - b.id).forEach(f => {
        out.push(`${f.route} ${translateDynamicText(f.segment, 'en')} (${f.typeCode}) LKR ${Number(f.fare).toFixed(2)}`);
      });
    }

    textarea.value = out.join('\n').trim();
    updateFbCharCount();
    return;
  }

  // Official Sinhala Facebook Post Format matching Admin post template
  const r03From = sortEntriesByTime(entries.filter(e => e.bus.category === 'route03' && e.bus.direction === 'from_embilipitiya'));
  if (r03From.length > 0) {
    out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් මාර්ග අංක 03 පරණ පාර ඔස්සේ කොළඹ දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    out.push('වැදගත්: සාමාන්‍ය මාර්ගය ඔස්සේ පිටකොටුව දක්වාම ගමන්ගන්නා මගියෙක්ට සහ පිටකොටුවෙන් බස් රථයට ගොඩවෙන මගියෙක්ට පරණ පාර ඔස්සේ ධාවනය වන බස් රථයක් තෝරාගැනීමෙන් කාලයත් මුදලත් දෙකම ඉතිරි කර ගත හැකි වේ.');
    out.push('(X)ඇඹිලිපිටිය 03 කොළඹ(පරණ පාර)');
    out.push('සම්පූර්ණ දුර ප්‍රමාණය:165kmක් පමණ');
    out.push('සාමාන්‍ය ධාවන කාලය:පැය 4 මිනිත්තු 45ක් පමණ');
    out.push('සම්පූර්ණ ගමන් ගාස්තුව');
    out.push(`සාමාන්‍ය සේවා: රු.${getFareAmountStr(fares, '3-1', 'කොළඹ - ඇඹිලිපිටිය', 'Normal', 724)}`);
    out.push(`අර්ධ සුඛෝපභෝගී සේවා: රු.${getFareAmountStr(fares, '3-1', 'කොළඹ - ඇඹිලිපිටිය', 'Semi-Luxury', 1086)}`);
    r03From.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag)));
  }

  const r122From = sortEntriesByTime(entries.filter(e => e.bus.category === 'route122' && e.bus.direction === 'from_embilipitiya'));
  if (r122From.length > 0) {
    out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් මාර්ග අංක 122 අලුත් පාර ඔස්සේ කොළඹ දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    out.push('(X)ඇඹිලිපිටිය 122 කොළඹ(අලුත් පාර)');
    out.push('සම්පූර්ණ දුර ප්‍රමාණය:175kmක් පමණ');
    out.push('සාමාන්‍ය ධාවන කාලය:පැය 5 මිනිත්තු 15ක් පමණ');
    out.push('සම්පූර්ණ ගමන් ගාස්තුව');
    out.push(`සාමාන්‍ය සේවා: රු.${getFareAmountStr(fares, '122/210', 'කොළඹ - ඇඹිලිපිටිය', 'Normal', 793)}`);
    out.push(`අර්ධ සුඛෝපභෝගී සේවා: රු.${getFareAmountStr(fares, '122/210', 'කොළඹ - ඇඹිලිපිටිය', 'Semi-Luxury', 1190)}`);
    r122From.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag)));
  }

  const r03ToBastian = sortEntriesByTime(entries.filter(e =>
    e.bus.category === 'route03' && e.bus.direction === 'to_embilipitiya' &&
    !String(e.bus.origin || '').includes('CBS') && (String(e.bus.origin || '').includes('බැස්ටියන්') || e.bus.operator !== 'SLTB')
  ));
  if (r03ToBastian.length > 0) {
    out.push('පිටකොටුව බැස්ටියන් මාවත අන්තර් පළාත් දුර ගමන් සේවා බස් නැවතුම්පොළින් මාර්ග අංක 03 පරණ පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    r03ToBastian.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag, ['බැස්ටියන් මාවත අන්තර් පළාත් බස් නැවතුම්පොළ'])));
  }

  const r03ToCbs = sortEntriesByTime(entries.filter(e =>
    e.bus.category === 'route03' && e.bus.direction === 'to_embilipitiya' &&
    (String(e.bus.origin || '').includes('CBS') || (e.bus.operator === 'SLTB' && !String(e.bus.origin || '').includes('බැස්ටියන්')))
  ));
  if (r03ToCbs.length > 0) {
    out.push('පිටකොටුව මධ්‍යම බස් නැවතුම්පොළින් (CBS) මාර්ග අංක 03 පරණ පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    r03ToCbs.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag, ['CBS පිටකොටුව'])));
  }

  const r122ToBastian = sortEntriesByTime(entries.filter(e =>
    e.bus.category === 'route122' && e.bus.direction === 'to_embilipitiya' && String(e.bus.origin || '').includes('බැස්ටියන්')
  ));
  if (r122ToBastian.length > 0) {
    out.push('පිටකොටුව බැස්ටියන් මාවත අන්තර් පළාත් දුර ගමන් සේවා බස් නැවතුම්පොළින් මාර්ග අංක 122 අලුත් පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    r122ToBastian.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag, ['බැස්ටියන් මාවත අන්තර් පළාත් බස් නැවතුම්පොළ'])));
  }

  const r122ToCbs = sortEntriesByTime(entries.filter(e =>
    e.bus.category === 'route122' && e.bus.direction === 'to_embilipitiya' && String(e.bus.origin || '').includes('CBS')
  ));
  if (r122ToCbs.length > 0) {
    out.push('පිටකොටුව මධ්‍යම බස් නැවතුම්පොළින් (CBS) මාර්ග අංක 122 අලුත් පාර ඔස්සේ ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    r122ToCbs.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag, ['CBS පිටකොටුව'])));
  }

  const r122ToOther = sortEntriesByTime(entries.filter(e =>
    e.bus.category === 'route122' && e.bus.direction === 'to_embilipitiya' &&
    !String(e.bus.origin || '').includes('බැස්ටියන්') && !String(e.bus.origin || '').includes('CBS')
  ));
  if (r122ToOther.length > 0) {
    out.push('අලුත් පාරේ වෙනත් ප්‍රධාන නගරවල සිට ඇඹිලිපිටිය දක්වා ගමන්ගන්නා බස් රථ කාලසටහන');
    r122ToOther.forEach(entry => out.push(formatColomboLineBus(entry, opts, showSessionTag)));
  }

  const exAll = entries.filter(e => e.bus.category === 'expressway');
  if (exAll.length > 0) {
    out.push('බරවකුඹුක හුවමාරුව හරහා ඇඹිලිපිටිය සිට දක්ෂිණ අධිවේගී මාර්ගය ඔස්සේ ධාවනයට යොදවා ඇති බස් රථ කාලසටහන');
    const exFrom = sortEntriesByTime(exAll.filter(e => e.bus.direction === 'from_embilipitiya'));
    if (exFrom.length > 0) {
      out.push('ඇඹිලිපිටියෙන් පිටත්වීමේ වේලාවන්');
      exFrom.forEach(entry => out.push(formatExpresswayFromBus(entry, opts, showSessionTag)));
    }

    const exTo = sortEntriesByTime(exAll.filter(e => e.bus.direction === 'to_embilipitiya'));
    const exToGroups = [
      { key: 'colombo', header: 'කොළඹින් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්', match: o => o.startsWith('කොළඹ') },
      { key: 'makumbura', header: 'මාකුඹුරෙන් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්', match: o => o.startsWith('මාකුඹුර') },
      { key: 'kadawatha', header: 'කඩවතින් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්', match: o => o.startsWith('කඩවත') },
      { key: 'karapitiya', header: 'කරාපිටියෙන් ඇඹිලිපිටිය දක්වා පිටත්වීමේ වේලාවන්', match: o => o.startsWith('කරාපිටිය') }
    ];
    exToGroups.forEach(g => {
      const sub = exTo.filter(e => g.match(String(e.bus.origin || '').trim()));
      if (sub.length > 0) {
        out.push(g.header);
        sub.forEach(entry => out.push(formatExpresswayToBus(entry, opts, showSessionTag, g.key)));
      }
    });
    const exToOther = exTo.filter(e => !exToGroups.some(g => g.match(String(e.bus.origin || '').trim())));
    if (exToOther.length > 0) {
      out.push('වෙනත් නගරවලින් ඇඹිලිපිටිය දක්වා අධිවේගී මාර්ග පිටත්වීමේ වේලාවන්');
      exToOther.forEach(entry => out.push(formatExpresswayToBus(entry, opts, showSessionTag, 'other')));
    }

    if (opts.includeFares && (source === 'full' || (source === 'filtered' && (admState.busCategory === 'all' || admState.busCategory === 'expressway')))) {
      out.push(...buildFbFaresBlock(fares, true));
      out.push('දෛනිකව ධාවනය වන බස් රථ සංඛ්‍යාව අනුව මෙම කාලසටහනෙහි සුළු වෙනස්කම් සිදු විය හැක.');
      out.push('යම් බස් රථයක ආසන ධාරිතාව සම්පූර්ණ වූ පසු නියමිත වේලාවට කලින් වුවද ගමන් ආරම්භ කිරීම සිදු වේ.');
      out.push('ආසන ධාරිතාව කොළඹින්ම සම්පූර්ණ වුවහොත් එම කොළඹ-ඇඹිලිපිටිය අධිවේගී මාර්ග බස් රථය මාකුඹුර අධිවේගී බස් නැවතුම්පොළට නොපැමිණේ.');
      out.push('පවතින මාර්ග අවහිරතා හේතුවෙන් කොළඹ-ඇඹිලිපිටිය අධිවේගී මාර්ග බස් රථ හයිලෙවල් මාර්ගය ඔස්සේ ධාවනය නොවේ. පෑලියගොඩින් අධිවේගී මාර්ගයට පිවිස මාකුඹුර අධිවේගී බස් නැවතුම්පොළට පැමිණේ.');
      out.push('සඳුදා දිනවල සහ දීර්ඝ සතිඅන්තයකට පසු එළඹෙන වැඩ කරන දිනයෙහි ඇඹිලිපිටිය සිට අලුයම ගමන් වාර සඳහා අධික මගී තදබදයක් පවතින බැවින් ඇතිවන අපහසුතා අවම කරගැනීමට පෙර දින උදෑසන අදාළ බස් රථයේ දුරකථන අංකයට අමතා ආසනයක් වෙන්කරවා ගැනීම උචිත වේ. ඒ සඳහා අමතර ගාස්තුවක් අය නොකෙරේ.');
      out.push('ලංගම බස් රථවල ආසන sltb.eseat.lk හරහා වෙන්කරවා ගැනීමේදී රු. 110ක අමතර ගාස්තුවක් අය වේ.');
    }
  }

  const r69All = sortEntriesByTime(entries.filter(e => e.bus.category === 'route69'));
  if (r69All.length > 0) {
    out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් මාර්ග අංක 69 ඔස්සේ ගමන්ගන්නා කෑගල්ල/මහනුවර/මාතලේ/අනුරාධපුර/වව්නියා/යාපනය/ත්‍රිකුණාමලය දුර ගමන් සේවා බස් රථ කාලසටහන');
    r69All.forEach(entry => out.push(formatRegionalBus(entry, opts, showSessionTag)));
    if (source === 'full' || (source === 'filtered' && (admState.busCategory === 'all' || admState.busCategory === 'route69'))) {
      out.push('ඉහත දක්වා ඇති සාමාන්‍ය ගාස්තු බස් රථ අතරින් සබරගමුව පළාත් මාර්ගස්ථ මගී ප්‍රවාහන අධිකාරිය යටතේ ධාවනය වන ඇඹිලිපිටිය 69 කෑගල්ල පෞද්ගලික බස් රථවල ගාස්තු අවස්ථා ප්‍රමාණය වැඩි නිසා ගමන් ගාස්තුව අනෙකුත් සාමාන්‍ය ගාස්තු බස් රථවලට සාපේක්ෂව ඉහළ අගයකි.');
    }
  }

  const southAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'southern'));
  if (southAll.length > 0) {
    out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් දක්ෂිණ පුරවරයට ගමන්ගන්නා දුර ගමන් සේවා බස් රථ කාලසටහන');
    southAll.forEach(entry => out.push(formatRegionalBus(entry, opts, showSessionTag)));
  }

  const uvaAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'uvawellassa'));
  if (uvaAll.length > 0) {
    out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් ඌව වෙල්ලස්සට ගමන්ගන්නා දුර ගමන් සේවා බස් රථ කාලසටහන');
    uvaAll.forEach(entry => out.push(formatRegionalBus(entry, opts, showSessionTag)));
  }

  const otherAll = sortEntriesByTime(entries.filter(e => e.bus.category === 'other'));
  if (otherAll.length > 0) {
    out.push('ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළින් ගමන්ගන්නා අනෙක් දුර ගමන් සේවා බස් රථ කාලසටහන');
    otherAll.forEach(entry => out.push(formatRegionalBus(entry, opts, showSessionTag)));
  }

  if (opts.includeFares && fares.length > 0 && (source === 'full' || (source === 'filtered' && admState.busCategory === 'all'))) {
    out.push(...buildFbFaresBlock(fares, false));
  }

  textarea.value = out.join('\n').trim();
  updateFbCharCount();
};

window.updateFbCharCount = function() {
  const textarea = document.getElementById('fbCaptionTextarea');
  const metaEl = document.getElementById('fbCaptionMetaCount');
  if (!textarea || !metaEl) return;
  const itemsCount = (admState.fbLoadedItems || []).length;
  metaEl.textContent = `${itemsCount} bus${itemsCount === 1 ? '' : 'es'} • ${textarea.value.length.toLocaleString()} chars`;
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
    const destination = activeModal || document.body;
    if (toggleEl.parentElement !== destination) destination.appendChild(toggleEl);
    toggleEl.classList.toggle('admin-modal-typing-helper', Boolean(activeModal));
    toggleEl.hidden = !activeModal;
  }

  syncAdminSinglish();
  const modalObserver = new MutationObserver(placeAdminTypingHelper);
  document.querySelectorAll('.modal-overlay').forEach(modal => modalObserver.observe(modal, { attributes: true, attributeFilter: ['class'] }));
  const helperObserver = new MutationObserver(placeAdminTypingHelper);
  helperObserver.observe(document.body, { childList: true });
  placeAdminTypingHelper();
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { syncAdminSinglish(); placeAdminTypingHelper(); }, 150);
  });
}
