// Admin & Employee Panel Controller (SQLite REST + Pagination + Auth CRUD)

const admState = {
  lang: localStorage.getItem('embilipitiya_lang') || 'si',
  theme: localStorage.getItem('theme') || 'dark',
  accent: localStorage.getItem('embilipitiya_accent_color') || 'jade',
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
  fareItems: []
};

let admBusSearchTimer = null;
let admFareSearchTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  applyTheme(admState.theme);
  applyAccentColor(admState.accent);
  setAdminLanguage(admState.lang, false);
  setupAdminListeners();
  loadAdminBuses();
  loadAdminFares();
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

// Theme & Language
function applyTheme(theme) {
  admState.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.innerHTML = theme === 'light' ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
}

window.toggleTheme = function() {
  applyTheme(admState.theme === 'dark' ? 'light' : 'dark');
};

function applyAccentColor(accent) {
  admState.accent = accent;
  document.documentElement.setAttribute('data-accent', accent);
  localStorage.setItem('embilipitiya_accent_color', accent);
  document.querySelectorAll('.color-option-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-color') === accent);
  });
}

window.setAccentColor = function(color) {
  applyAccentColor(color);
  toggleColorPicker(false);
  showToast(`Theme colour set to ${color.toUpperCase()}`, 'info');
};

window.toggleColorPicker = function(arg) {
  if (arg && arg.stopPropagation) arg.stopPropagation();
  const menu = document.getElementById('colorPickerMenu');
  if (!menu) return;
  if (typeof arg === 'boolean') menu.classList.toggle('active', arg);
  else menu.classList.toggle('active');
};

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
    admTabToolsText: isEn ? 'Backup / Import / Reset' : 'Backup / Import / Reset',
    admTabAccountText: isAdm
      ? (isEn ? 'Accounts & Staff' : 'ගිණුම් සහ සේවක කළමනාකරණය')
      : (isEn ? 'Change Password' : 'මුරපදය වෙනස් කිරීම'),
    admAddBusBtnText: isEn ? 'Add New Bus' : 'නව බස් රථයක් එක්කරන්න',
    admAddFareBtnText: isEn ? 'Add Fare Stage' : 'නව ගාස්තුවක් එක්කරන්න',
    admFaresTitleText: isEn ? '2026 Bus Fares Editor' : '2026 බස් ගාස්තු සංස්කරණය',
    chgPwdTitle: isEn ? 'Change My Password' : 'මගේ මුරපදය වෙනස් කිරීම',
    empMgmtTitle: isEn ? 'Staff Accounts' : 'සේවක ගිණුම් කළමනාකරණය',
    toolExportTitle: isEn ? 'SQLite Backup (JSON Export)' : 'SQLite දත්ත Backup (JSON Export)',
    toolImportTitle: isEn ? 'Restore from JSON File' : 'දත්ත ගොනුවක් ආයාත කිරීම (JSON Import)',
    toolResetTitle: isEn ? 'Reset Factory Defaults' : 'මුල් නිල දත්ත වලට යළි සකසන්න (Factory Reset)'
  };
  for (const [id, text] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  renderAdminBusTable();
  renderAdminFareTable();
  if (notify) {
    showToast(isEn ? 'Switched to English' : 'භාෂාව සිංහලට මාරු කරන ලදී', 'success');
  }
};

window.switchAdminTab = function(tab) {
  admState.activeTab = tab;
  document.querySelectorAll('[data-admin-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-admin-tab') === tab);
  });
  document.querySelectorAll('.admin-panel-section').forEach(sec => {
    sec.style.display = sec.id === `panel-${tab}` ? 'block' : 'none';
  });
};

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
          <button class="glass-btn glass-btn-sm" onclick="openBusModal(${b.id})" title="Edit">
            <i class="fas fa-pen"></i>
          </button>
          <button class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteBusRecord(${b.id})" title="Delete">
            <i class="fas fa-trash-alt"></i>
          </button>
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
};

window.closeBusModal = function() {
  document.getElementById('busModal').classList.remove('active');
};

async function handleBusSubmit(e) {
  e.preventDefault();
  const idVal = document.getElementById('formBusId').value;
  const payload = {
    id: idVal ? parseInt(idVal, 10) : null,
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
  if (!confirm(`Delete bus schedule (${label})?`)) return;

  try {
    const res = await fetch(`api/buses.php?id=${id}`, {
      method: 'DELETE',
      headers: csrfHeaders()
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to delete bus');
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
          <button class="glass-btn glass-btn-sm" onclick="openFareModal(${f.id})" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteFareRecord(${f.id})" title="Delete">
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
  if (!confirm('Delete this fare record?')) return;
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
  if (!confirm('Restore factory default timetables and fares? Current SQLite data will be replaced.')) return;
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
            <button class="glass-btn glass-btn-sm" onclick="resetStaffPassword(${u.id}, '${escapeHtml(u.username)}')" title="Reset Password">
              <i class="fas fa-key"></i>
            </button>
            ${!isSelf ? `
              <button class="glass-btn glass-btn-sm" onclick="toggleStaffActive(${u.id})" title="Enable/Disable">
                <i class="fas fa-power-off"></i>
              </button>
              <button class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteStaffUser(${u.id}, '${escapeHtml(u.username)}')" title="Delete">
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
};

window.closeUserModal = function() {
  document.getElementById('userModal')?.classList.remove('active');
};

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
  const newPassword = prompt(`Enter new password (min 6 chars) for "${username}":`);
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
  if (!confirm(`Delete account "${username}"?`)) return;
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
  document.getElementById('changePasswordForm')?.addEventListener('submit', handlePasswordChange);
  document.getElementById('userForm')?.addEventListener('submit', handleCreateUser);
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

  document.addEventListener('click', (e) => {
    const dropdown = document.querySelector('.color-picker-dropdown');
    if (dropdown && !dropdown.contains(e.target)) {
      toggleColorPicker(false);
    }
  });
}
