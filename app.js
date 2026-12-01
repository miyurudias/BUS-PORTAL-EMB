// Embilipitiya Bus Timetable & Dashboard - Passenger Portal Engine (PHP + SQLite + Pagination)

const state = {
  activeTab: 'all',
  searchQuery: '',
  directionFilter: 'all',
  serviceFilter: 'all',
  operatorFilter: 'all',
  sortBy: 'time',
  viewMode: localStorage.getItem('embilipitiya_view_mode') || 'side-by-side',
  theme: localStorage.getItem('theme') || 'dark',
  accent: localStorage.getItem('embilipitiya_accent_color') || 'jade',
  lang: localStorage.getItem('embilipitiya_lang') || 'si',

  // Bus pagination state
  gridPage: 1,
  depPage: 1,
  arrPage: 1,
  perPage: parseInt(localStorage.getItem('embilipitiya_per_page') || '12', 10),
  lastBusPayload: null,

  // Fares pagination & calculator state
  faresSearch: '',
  faresRoute: 'all',
  faresPage: 1,
  faresPerPage: 15,
  lastFaresPayload: null,
  calculatorFares: []
};

let busSearchTimer = null;
let fareSearchTimer = null;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);
  applyAccentColor(state.accent);
  initClock();
  setupEventListeners();
  updateViewModeButtons();

  // Support PWA shortcut ?tab=...
  const urlParams = new URLSearchParams(window.location.search);
  const initialTab = urlParams.get('tab');
  if (initialTab) {
    const tabBtn = document.querySelector(`.glass-tab-btn[data-tab="${initialTab}"]`);
    if (tabBtn) {
      document.querySelectorAll('.glass-tab-btn').forEach(b => b.classList.remove('active'));
      tabBtn.classList.add('active');
      state.activeTab = initialTab;
    }
  }

  // Sync per-page select
  const perPageSel = document.getElementById('perPageSelect');
  if (perPageSel) {
    perPageSel.value = String(state.perPage);
  }

  setLanguage(state.lang, false);
  loadCalculatorFares();
  fetchBuses();
  if (state.activeTab === 'fares') {
    fetchFares();
  }
  initPWA();

  // Refresh Next Bus countdown every 60 seconds
  setInterval(() => {
    if (state.activeTab !== 'fares') {
      fetchBuses(false);
    }
  }, 60000);
});

// Digital Clock
function initClock() {
  const clockEl = document.getElementById('liveClock');
  function update() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    if (clockEl) {
      clockEl.textContent = `${hours}:${minutes}:${seconds}`;
    }
  }
  update();
  setInterval(update, 1000);
}

// Fetch Buses & Summary from PHP/SQLite API
async function fetchBuses(showLoader = true) {
  const container = document.getElementById('timetableContainer');
  const faresSection = document.getElementById('faresSection');
  const headerBar = document.getElementById('timetableHeaderBar');
  const t = UI_TRANSLATIONS[state.lang];

  if (state.activeTab === 'fares') {
    if (container) container.style.display = 'none';
    if (headerBar) headerBar.style.display = 'none';
    if (faresSection) faresSection.style.display = 'block';
    fetchFares();
    return;
  }

  if (faresSection) faresSection.style.display = 'none';
  if (headerBar) headerBar.style.display = 'flex';
  if (container) {
    container.style.display = 'block';
    if (showLoader && !state.lastBusPayload) {
      container.innerHTML = `<div class="loading-glass"><i class="fas fa-spinner fa-spin"></i> <span>${escapeHtml(t.loadingData)}</span></div>`;
    }
  }

  const params = new URLSearchParams({
    mode: state.viewMode,
    tab: state.activeTab,
    direction: state.directionFilter,
    service: state.serviceFilter,
    operator: state.operatorFilter,
    search: state.searchQuery.trim(),
    sort: state.sortBy,
    page: String(state.gridPage),
    limit: String(state.perPage),
    dep_page: String(state.depPage),
    arr_page: String(state.arrPage),
    col_limit: String(Math.max(4, Math.round(state.perPage * 0.75)))
  });

  try {
    const res = await fetch(`api/buses.php?${params.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to load bus schedules');
    }

    state.lastBusPayload = data;
    renderDashboard(data.stats);
    renderTabCounts(data.tabCounts);
    renderNextBus(data.nextBus);
    renderBusContent(data);
  } catch (err) {
    console.error(err);
    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-exclamation-triangle"></i>
          <h3>Connection Error</h3>
          <p>${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }
}

// Render Dashboard Stat Counters
function renderDashboard(stats) {
  if (!stats) return;
  setText('statTotalBuses', String(stats.total ?? 0));
  setText('statExpressway', String(stats.expressway ?? 0));
  setText('statRoute03', String(stats.route03 ?? 0));
  setText('statRoute122', String(stats.route122 ?? 0));
  setText('statLongDistance', String(stats.longDistance ?? 0));
}

// Update Badges on Category Tabs
function renderTabCounts(counts) {
  if (!counts) return;
  for (const [key, count] of Object.entries(counts)) {
    const badge = document.querySelector(`[data-tab-count="${key}"]`);
    if (badge) {
      badge.textContent = count;
    }
  }
}

// Render Next Upcoming Bus
function renderNextBus(nextBusData) {
  const nextBusTimeEl = document.getElementById('nextBusTime');
  const nextBusDetailsEl = document.getElementById('nextBusDetails');
  if (!nextBusTimeEl || !nextBusDetailsEl) return;

  const t = UI_TRANSLATIONS[state.lang];
  if (!nextBusData || !nextBusData.bus) {
    nextBusTimeEl.textContent = '--:--';
    nextBusDetailsEl.textContent = t.nextBusEmpty;
    return;
  }

  const bus = nextBusData.bus;
  const dest = translateDynamicText(bus.destination, state.lang);
  const busName = translateDynamicText(bus.busName || bus.operator, state.lang);
  nextBusTimeEl.textContent = `${bus.time} ${nextBusData.isTomorrow ? t.nextBusTomorrow : ''}`.trim();
  nextBusDetailsEl.innerHTML = `<strong>${escapeHtml(dest)}</strong> - ${escapeHtml(busName)} (${escapeHtml(bus.route || '')})`;
}

// Render Paginated Bus Content
function renderBusContent(data) {
  const container = document.getElementById('timetableContainer');
  const resultsCountEl = document.getElementById('resultsCount');
  const t = UI_TRANSLATIONS[state.lang];

  if (!container || !data) return;

  const totalMatched = data.totalMatched ?? 0;
  if (resultsCountEl) {
    resultsCountEl.innerHTML = t.resultsFound.replace('{count}', totalMatched);
  }

  if (totalMatched === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-bus-slash"></i>
        <h3>${escapeHtml(t.noBusesTitle)}</h3>
        <p>${escapeHtml(t.noBusesMsg)}</p>
        <button class="glass-btn glass-btn-primary" style="margin-top: 1rem;" onclick="resetFilters()">
          <i class="fas fa-undo"></i> ${escapeHtml(t.resetFiltersBtn)}
        </button>
      </div>
    `;
    return;
  }

  if (data.mode === 'side-by-side' && data.departures && data.arrivals) {
    const depItems = data.departures.items || [];
    const depPag = data.departures.pagination;
    const arrItems = data.arrivals.items || [];
    const arrPag = data.arrivals.pagination;

    container.innerHTML = `
      <div class="side-by-side-layout">
        <!-- Left Column: Departures from Embilipitiya -->
        <div class="direction-column dep-column">
          <div class="direction-column-header dep-col-header">
            <div class="col-header-left">
              <div class="col-header-icon dep-icon">
                <i class="fas fa-arrow-up"></i>
              </div>
              <div>
                <h3 class="col-header-title">${escapeHtml(t.departuresColTitle)}</h3>
                <p class="col-header-desc">${escapeHtml(t.departuresColSub)}</p>
              </div>
            </div>
            <div class="col-header-badge dep-badge">${depPag.total} ${escapeHtml(t.busesCountTag)}</div>
          </div>
          <div class="bus-subgrid">
            ${depItems.length > 0
              ? depItems.map(bus => renderBusCard(bus)).join('')
              : `<div class="empty-column-box"><i class="fas fa-bus"></i><span>${escapeHtml(t.noDeparturesInTab)}</span></div>`}
          </div>
          ${renderPaginationHtml(depPag, 'setDepPage', true)}
        </div>

        <!-- Right Column: To Embilipitiya / Returning Trips -->
        <div class="direction-column arr-column">
          <div class="direction-column-header arr-col-header">
            <div class="col-header-left">
              <div class="col-header-icon arr-icon">
                <i class="fas fa-arrow-down"></i>
              </div>
              <div>
                <h3 class="col-header-title">${escapeHtml(t.arrivalsColTitle)}</h3>
                <p class="col-header-desc">${escapeHtml(t.arrivalsColSub)}</p>
              </div>
            </div>
            <div class="col-header-badge arr-badge">${arrPag.total} ${escapeHtml(t.busesCountTag)}</div>
          </div>
          <div class="bus-subgrid">
            ${arrItems.length > 0
              ? arrItems.map(bus => renderBusCard(bus)).join('')
              : `<div class="empty-column-box"><i class="fas fa-bus"></i><span>${escapeHtml(t.noArrivalsInTab)}</span></div>`}
          </div>
          ${renderPaginationHtml(arrPag, 'setArrPage', true)}
        </div>
      </div>
    `;
    return;
  }

  // Single-direction or Unified Grid
  const items = data.items || [];
  const pag = data.pagination;

  if (state.viewMode === 'side-by-side' && state.directionFilter === 'from_embilipitiya') {
    container.innerHTML = `
      <div class="single-direction-layout">
        <div class="direction-column dep-column">
          <div class="direction-column-header dep-col-header">
            <div class="col-header-left">
              <div class="col-header-icon dep-icon"><i class="fas fa-arrow-up"></i></div>
              <div>
                <h3 class="col-header-title">${escapeHtml(t.departuresColTitle)}</h3>
                <p class="col-header-desc">${escapeHtml(t.departuresColSub)}</p>
              </div>
            </div>
            <div class="col-header-badge dep-badge">${pag.total} ${escapeHtml(t.busesCountTag)}</div>
          </div>
          <div class="bus-grid">
            ${items.map(bus => renderBusCard(bus)).join('')}
          </div>
          ${renderPaginationHtml(pag, 'setGridPage', false)}
        </div>
      </div>
    `;
    return;
  }

  if (state.viewMode === 'side-by-side' && state.directionFilter === 'to_embilipitiya') {
    container.innerHTML = `
      <div class="single-direction-layout">
        <div class="direction-column arr-column">
          <div class="direction-column-header arr-col-header">
            <div class="col-header-left">
              <div class="col-header-icon arr-icon"><i class="fas fa-arrow-down"></i></div>
              <div>
                <h3 class="col-header-title">${escapeHtml(t.arrivalsColTitle)}</h3>
                <p class="col-header-desc">${escapeHtml(t.arrivalsColSub)}</p>
              </div>
            </div>
            <div class="col-header-badge arr-badge">${pag.total} ${escapeHtml(t.busesCountTag)}</div>
          </div>
          <div class="bus-grid">
            ${items.map(bus => renderBusCard(bus)).join('')}
          </div>
          ${renderPaginationHtml(pag, 'setGridPage', false)}
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="bus-grid">
      ${items.map(bus => renderBusCard(bus)).join('')}
    </div>
    ${renderPaginationHtml(pag, 'setGridPage', false)}
  `;
}

// Render Single Read-Only Bus Card for Passengers
function renderBusCard(bus) {
  const t = UI_TRANSLATIONS[state.lang];
  const isEn = state.lang === 'en';

  let serviceBadge = '';
  if (bus.serviceType === 'Expressway') {
    serviceBadge = `<span class="badge badge-expressway"><i class="fas fa-bolt"></i> ${isEn ? 'Expressway' : 'අධිවේගී'}</span>`;
  } else if (bus.serviceType === 'Semi-Luxury') {
    serviceBadge = `<span class="badge badge-semilux"><i class="fas fa-star-half-alt"></i> ${isEn ? 'Semi-Luxury' : 'අර්ධ සුඛෝපභෝගී'}</span>`;
  } else if (bus.serviceType === 'Luxury') {
    serviceBadge = `<span class="badge badge-luxury"><i class="fas fa-gem"></i> ${isEn ? 'Luxury / AC' : 'සුඛෝපභෝගී'}</span>`;
  } else {
    serviceBadge = `<span class="badge badge-normal"><i class="fas fa-check-circle"></i> ${isEn ? 'Normal' : 'සාමාන්‍ය'}</span>`;
  }

  const operatorBadge = bus.operator === 'SLTB'
    ? `<span class="badge badge-sltb"><i class="fas fa-bus"></i> ${isEn ? 'SLTB' : 'ලංගම'}</span>`
    : `<span class="badge badge-private"><i class="fas fa-user-tie"></i> ${isEn ? 'Private' : 'පෞද්ගලික'}</span>`;

  let bookingHtml = '';
  if (bus.bookingPhone) {
    const phones = bus.bookingPhone.split('|').map(p => p.trim()).filter(Boolean);
    phones.forEach(phone => {
      bookingHtml += `
        <a href="tel:${escapeHtml(phone.replace(/\s+/g, ''))}" class="glass-btn glass-btn-success glass-btn-sm" title="${escapeHtml(t.callBtn)}">
          <i class="fas fa-phone-alt"></i> ${escapeHtml(phone)}
        </a>
      `;
    });
  }
  if (bus.bookingLink) {
    bookingHtml += `
      <a href="${escapeHtml(bus.bookingLink)}" target="_blank" rel="noopener" class="glass-btn glass-btn-primary glass-btn-sm" title="Online Seat Booking">
        <i class="fas fa-ticket-alt"></i> ${escapeHtml(t.bookEseatBtn)}
      </a>
    `;
  }

  const directionIcon = bus.direction === 'from_embilipitiya'
    ? `<span title="${escapeHtml(t.dirFrom)}" style="color: #34d399;"><i class="fas fa-arrow-up"></i> ${escapeHtml(t.departureTag)}</span>`
    : `<span title="${escapeHtml(t.dirTo)}" style="color: var(--theme-primary);"><i class="fas fa-arrow-down"></i> ${escapeHtml(t.arrivalTag)}</span>`;

  const destination = translateDynamicText(bus.destination, state.lang);
  const busName = translateDynamicText(bus.busName || 'Service', state.lang);
  const via = translateDynamicText(bus.via, state.lang);
  const notes = translateDynamicText(bus.notes, state.lang);

  return `
    <div class="bus-card" id="card-${bus.id}">
      <div>
        <div class="bus-card-top">
          <div class="time-wrapper">
            <span class="dep-time">${escapeHtml(bus.time)}</span>
            <span class="route-pill">${escapeHtml(bus.route || (isEn ? 'Route' : 'මාර්ගය'))}</span>
          </div>
          <div class="badge-group">
            ${operatorBadge}
            ${serviceBadge}
          </div>
        </div>

        <div class="bus-card-body">
          <div class="bus-destination">${escapeHtml(destination)}</div>
          <div class="bus-meta-row">
            ${directionIcon}
            <span>•</span>
            <span><strong>${escapeHtml(busName)}</strong></span>
            ${bus.busNumber && bus.busNumber !== '-' ? `<span class="bus-plate">${escapeHtml(bus.busNumber)}</span>` : ''}
          </div>

          ${via ? `
            <div class="bus-via-box">
              <i class="fas fa-route" style="color: var(--theme-primary); margin-right: 0.35rem;"></i>
              <strong>${escapeHtml(t.viaPrefix)}</strong> ${escapeHtml(via)}
            </div>
          ` : ''}

          ${notes ? `
            <div class="bus-notes">
              <i class="fas fa-info-circle" style="color: #94a3b8; margin-right: 0.25rem;"></i>
              ${escapeHtml(notes)}
            </div>
          ` : ''}
        </div>
      </div>

      ${bookingHtml ? `
        <div class="bus-card-footer">
          <div class="booking-actions">
            ${bookingHtml}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// Reusable Glassmorphic Pagination Bar Generator
function renderPaginationHtml(pag, fnName, compact = false) {
  if (!pag || pag.total <= 0) return '';
  const t = UI_TRANSLATIONS[state.lang];
  const { page, limit, total, totalPages } = pag;

  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const infoText = t.showingRange
    .replace('{from}', from)
    .replace('{to}', to)
    .replace('{total}', total);

  if (totalPages <= 1) {
    return `<div class="pagination-bar ${compact ? 'pagination-compact' : ''}"><span class="pagination-info">${escapeHtml(infoText)}</span></div>`;
  }

  const pages = buildPageWindow(page, totalPages, compact ? 1 : 2);
  const pageButtons = pages.map(p => {
    if (p === '...') {
      return `<span class="page-ellipsis">…</span>`;
    }
    return `<button class="page-btn ${p === page ? 'active' : ''}" onclick="${fnName}(${p})">${p}</button>`;
  }).join('');

  return `
    <div class="pagination-bar ${compact ? 'pagination-compact' : ''}">
      <div class="pagination-info">${escapeHtml(infoText)}</div>
      <div class="pagination-controls">
        <button class="page-btn page-nav-btn" ${page <= 1 ? 'disabled' : ''} onclick="${fnName}(${page - 1})">
          <i class="fas fa-chevron-left"></i> <span>${escapeHtml(t.prevPage)}</span>
        </button>
        ${pageButtons}
        <button class="page-btn page-nav-btn" ${page >= totalPages ? 'disabled' : ''} onclick="${fnName}(${page + 1})">
          <span>${escapeHtml(t.nextPage)}</span> <i class="fas fa-chevron-right"></i>
        </button>
      </div>
    </div>
  `;
}

function buildPageWindow(current, total, radius = 2) {
  const result = [];
  let lastAdded = 0;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - radius && i <= current + radius)) {
      if (lastAdded && i - lastAdded > 1) {
        result.push('...');
      }
      result.push(i);
      lastAdded = i;
    }
  }
  return result;
}

// Pagination Handlers
window.setGridPage = function(p) {
  state.gridPage = Math.max(1, p);
  fetchBuses(false);
  document.getElementById('timetableHeaderBar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.setDepPage = function(p) {
  state.depPage = Math.max(1, p);
  fetchBuses(false);
};

window.setArrPage = function(p) {
  state.arrPage = Math.max(1, p);
  fetchBuses(false);
};

window.setFaresPage = function(p) {
  state.faresPage = Math.max(1, p);
  fetchFares();
  document.getElementById('faresSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// Fetch & Render Paginated Fares
async function fetchFares() {
  const tableBody = document.getElementById('faresTableBody');
  const pagEl = document.getElementById('faresPagination');
  const isEn = state.lang === 'en';
  if (!tableBody) return;

  const params = new URLSearchParams({
    search: state.faresSearch.trim(),
    route: state.faresRoute,
    page: String(state.faresPage),
    limit: String(state.faresPerPage)
  });

  try {
    const res = await fetch(`api/fares.php?${params.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load fares');

    state.lastFaresPayload = data;
    populateFaresRouteFilter(data.routes || []);
    renderFaresTable(data);
  } catch (err) {
    console.error(err);
    tableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2rem; color:#f87171;">${escapeHtml(err.message)}</td></tr>`;
    if (pagEl) pagEl.innerHTML = '';
  }
}

function populateFaresRouteFilter(routes) {
  const sel = document.getElementById('faresRouteFilter');
  const t = UI_TRANSLATIONS[state.lang];
  if (!sel) return;
  const current = state.faresRoute;
  sel.innerHTML = `<option value="all">${escapeHtml(t.faresAllRoutes)}</option>`
    + routes.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
  sel.value = routes.includes(current) ? current : 'all';
}

function renderFaresTable(data) {
  const tableBody = document.getElementById('faresTableBody');
  const pagEl = document.getElementById('faresPagination');
  const isEn = state.lang === 'en';
  if (!tableBody || !data) return;

  const items = data.items || [];
  if (items.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align:center; padding: 2rem; color: var(--text-muted);">
          ${isEn ? 'No fare stages found matching your search.' : 'ගැලපෙන ගාස්තු සටහන් හමු නොවීය.'}
        </td>
      </tr>
    `;
    if (pagEl) pagEl.innerHTML = '';
    return;
  }

  tableBody.innerHTML = items.map(f => {
    let typeBadge = '';
    if (f.typeCode === 'EX' || f.type === 'Expressway') {
      typeBadge = `<span class="badge badge-expressway">${isEn ? 'Expressway (EX)' : 'අධිවේගී (EX)'}</span>`;
    } else if (f.typeCode === 'S' || f.type === 'Semi-Luxury') {
      typeBadge = `<span class="badge badge-semilux">${isEn ? 'Semi-Luxury (S)' : 'අර්ධ සුඛෝපභෝගී (S)'}</span>`;
    } else if (f.typeCode === 'A/C' || f.type === 'Luxury') {
      typeBadge = `<span class="badge badge-luxury">${isEn ? 'Luxury (A/C)' : 'සුඛෝපභෝගී (A/C)'}</span>`;
    } else {
      typeBadge = `<span class="badge badge-normal">${isEn ? 'Normal (N)' : 'සාමාන්‍ය (N)'}</span>`;
    }

    const segmentTr = translateDynamicText(f.segment, state.lang);
    return `
      <tr>
        <td style="font-weight: 700; color: var(--theme-primary);">${escapeHtml(f.route)}</td>
        <td style="font-weight: 600;">${escapeHtml(segmentTr)}</td>
        <td>${typeBadge}</td>
        <td class="fare-amount">Rs. ${Number(f.fare).toFixed(2)}</td>
      </tr>
    `;
  }).join('');

  if (pagEl) {
    pagEl.innerHTML = renderPaginationHtml(data.pagination, 'setFaresPage', false);
  }
}

// Fare Calculator Data & Setup
async function loadCalculatorFares() {
  try {
    const res = await fetch('api/fares.php?action=calculator', { cache: 'no-store' });
    const data = await res.json();
    if (data.success && Array.isArray(data.items)) {
      state.calculatorFares = data.items;
      initFareCalculator();
    }
  } catch (err) {
    console.warn('Could not load calculator fares:', err);
  }
}

function initFareCalculator() {
  const calcSelect = document.getElementById('calcDestinationSelect');
  const t = UI_TRANSLATIONS[state.lang];
  if (!calcSelect) return;

  const prevValue = calcSelect.value;
  const uniqueDestinations = [...new Set(state.calculatorFares.map(f => f.segment))].sort();

  calcSelect.innerHTML = `
    <option value="">${escapeHtml(t.calcSelectDefault)}</option>
    ${uniqueDestinations.map(d => {
      const display = translateDynamicText(d, state.lang);
      return `<option value="${escapeHtml(d)}">${escapeHtml(display)}</option>`;
    }).join('')}
  `;

  if (prevValue && uniqueDestinations.includes(prevValue)) {
    calcSelect.value = prevValue;
    updateCalculatorDisplay(prevValue);
  }

  calcSelect.onchange = () => updateCalculatorDisplay(calcSelect.value);
}

function updateCalculatorDisplay(selected) {
  const t = UI_TRANSLATIONS[state.lang];
  const normalFareEl = document.getElementById('calcNormalFare');
  const semiFareEl = document.getElementById('calcSemiFare');
  const acFareEl = document.getElementById('calcAcFare');

  if (!selected) {
    if (normalFareEl) normalFareEl.textContent = 'Rs. 0.00';
    if (semiFareEl) semiFareEl.textContent = 'Rs. 0.00';
    if (acFareEl) acFareEl.textContent = 'Rs. 0.00';
    return;
  }

  const matches = state.calculatorFares.filter(f => f.segment === selected);
  const normal = matches.find(f => f.typeCode === 'N' || f.type === 'Normal');
  const semi = matches.find(f => f.typeCode === 'S' || f.type === 'Semi-Luxury');
  const ac = matches.find(f => f.typeCode === 'A/C' || f.typeCode === 'EX' || f.type === 'Luxury' || f.type === 'Expressway');

  if (normalFareEl) normalFareEl.textContent = normal ? `Rs. ${Number(normal.fare).toFixed(2)}` : t.naText;
  if (semiFareEl) semiFareEl.textContent = semi ? `Rs. ${Number(semi.fare).toFixed(2)}` : t.naText;
  if (acFareEl) acFareEl.textContent = ac ? `Rs. ${Number(ac.fare).toFixed(2)}` : t.naText;
}

// Language Switching Function
window.setLanguage = function(lang, showNotification = true) {
  state.lang = lang;
  localStorage.setItem('embilipitiya_lang', lang);
  document.documentElement.setAttribute('lang', lang);

  const btnSi = document.getElementById('langBtnSi');
  const btnEn = document.getElementById('langBtnEn');
  if (btnSi && btnEn) {
    btnSi.classList.toggle('active', lang === 'si');
    btnEn.classList.toggle('active', lang === 'en');
  }

  applyLanguageUI();

  if (state.lastBusPayload) {
    renderNextBus(state.lastBusPayload.nextBus);
    renderBusContent(state.lastBusPayload);
  }
  if (state.lastFaresPayload) {
    populateFaresRouteFilter(state.lastFaresPayload.routes || []);
    renderFaresTable(state.lastFaresPayload);
  }
  initFareCalculator();

  if (showNotification) {
    showToast(lang === 'si' ? 'භාෂාව සිංහලට මාරු කරන ලදී' : 'Language switched to English', 'success');
  }
};

function applyLanguageUI() {
  const t = UI_TRANSLATIONS[state.lang];

  setText('brandTitle', t.appTitle);
  setText('brandSubtitle', `<i class="fas fa-map-marker-alt" style="color: #f87171;"></i> <span>${escapeHtml(t.appSubtitle)}</span>`, true);
  setText('colorPickerMenuTitle', t.colorPickerTitle);
  setText('installAppBtnText', t.installAppBtn);
  setText('staffLoginBtnText', t.staffLoginBtn);
  setText('adminPanelBtnText', t.adminPanelBtn);
  setText('logoutBtnText', t.logoutBtn);
  setText('passengerViewBadgeText', t.passengerViewNotice);
  setText('perPageLabelText', t.perPageLabel);

  // Dashboard Stat Labels
  setText('statTotalLabel', t.statTotalBuses);
  setText('statExpresswayLabel', t.statExpressway);
  setText('statRoute03Label', t.statRoute03);
  setText('statRoute122Label', t.statRoute122);
  setText('statLongDistLabel', t.statLongDistance);

  // Route Comparison Banner
  setText('compTitleText', t.compTitle);
  setText('compTipBadgeText', t.compTipBadge);
  setText('route03TitleText', t.route03Title);
  setText('route03BadgeText', t.route03Badge);
  setText('route122TitleText', t.route122Title);
  setText('route122BadgeText', t.route122Badge);
  setText('expresswayTitleText', t.expresswayTitle);
  setText('expresswayBadgeText', t.expresswayBadge);

  setText('route03DistLabel', t.distLabel);
  setText('route03TimeLabel', t.timeLabel);
  setText('route03DistVal', t.approxDist03);
  setText('route03TimeVal', t.approxTime03);
  setText('route03NormalLabel', t.normalFareLabel);
  setText('route03SemiLabel', t.semiFareLabel);

  setText('route122DistLabel', t.distLabel);
  setText('route122TimeLabel', t.timeLabel);
  setText('route122DistVal', t.approxDist122);
  setText('route122TimeVal', t.approxTime122);
  setText('route122NormalLabel', t.normalFareLabel);
  setText('route122SemiLabel', t.semiFareLabel);

  setText('expresswayAccessLabel', t.accessLabel);
  setText('expresswayTimeLabel', t.timeLabel);
  setText('expresswayAccessVal', t.accessExpressway);
  setText('expresswayTimeVal', t.approxTimeExpressway);
  setText('expresswayMakumburaLabel', t.makumburaFareLabel);
  setText('expresswayColomboLabel', t.colomboFareLabel);

  setText('noticeText', t.noticeText, true);
  setText('nextBusLabelText', t.nextBusLabel);

  // Tabs
  setText('tabAllText', t.tabAll);
  setText('tabRoute03Text', t.tabRoute03);
  setText('tabRoute122Text', t.tabRoute122);
  setText('tabExpresswayText', t.tabExpressway);
  setText('tabRoute69Text', t.tabRoute69);
  setText('tabSouthernText', t.tabSouthern);
  setText('tabUvaText', t.tabUva);
  setText('tabOtherText', t.tabOther);
  setText('tabFaresText', t.tabFares);
  setText('tabBookingText', t.tabBooking);

  // Search & Filter
  const sInput = document.getElementById('searchInput');
  if (sInput) sInput.placeholder = t.searchPlaceholder;
  setText('resetFiltersBtnText', t.resetFiltersBtn);
  setText('viewSideText', t.viewModeSide);
  setText('viewGridText', t.viewModeGrid);

  setText('filterDirectionLabel', `<i class="fas fa-arrows-split-up-and-left"></i> ${t.filterDirectionLabel}`, true);
  setText('filterServiceLabel', `<i class="fas fa-shield-alt"></i> ${t.filterServiceLabel}`, true);
  setText('filterOperatorLabel', `<i class="fas fa-building"></i> ${t.filterOperatorLabel}`, true);
  setText('filterSortLabel', `<i class="fas fa-sort"></i> ${t.filterSortLabel}`, true);

  updateSelectOptions('directionFilterSelect', [
    { value: 'all', label: t.dirAll },
    { value: 'from_embilipitiya', label: t.dirFrom },
    { value: 'to_embilipitiya', label: t.dirTo }
  ]);
  updateSelectOptions('serviceFilterSelect', [
    { value: 'all', label: t.srvAll },
    { value: 'Normal', label: t.srvNormal },
    { value: 'Semi-Luxury', label: t.srvSemi },
    { value: 'Luxury', label: t.srvLuxury },
    { value: 'Expressway', label: t.srvExpressway }
  ]);
  updateSelectOptions('operatorFilterSelect', [
    { value: 'all', label: t.oprAll },
    { value: 'SLTB', label: t.oprSLTB },
    { value: 'Private', label: t.oprPrivate }
  ]);
  updateSelectOptions('sortSelect', [
    { value: 'time', label: t.sortByTime },
    { value: 'destination', label: t.sortByDestination },
    { value: 'route', label: t.sortByRoute }
  ]);

  // Fares Section
  setText('faresSectionTitleText', t.faresTitle);
  const fInput = document.getElementById('faresSearchInput');
  if (fInput) fInput.placeholder = t.faresSearchPlaceholder;

  setText('calcTitleText', `<i class="fas fa-calculator"></i> ${t.calcTitle}`, true);
  setText('calcSelectLabel', t.calcSelectLabel);
  setText('calcNormalLabel', t.calcNormal);
  setText('calcSemiLabel', t.calcSemi);
  setText('calcAcLabel', t.calcAc);

  setText('thRouteText', t.thRoute);
  setText('thSegmentText', t.thSegment);
  setText('thServiceText', t.thService);
  setText('thFareText', t.thFare);

  // Footer
  setText('footerLine1', t.footerLine1);
  setText('footerLine2', t.footerLine2);
}

function setText(id, text, isHtml = false) {
  const el = document.getElementById(id);
  if (!el || text === undefined) return;
  if (isHtml) el.innerHTML = text;
  else el.textContent = text;
}

function updateSelectOptions(selectId, options) {
  const select = document.getElementById(selectId);
  if (!select) return;
  const currentVal = select.value;
  select.innerHTML = options.map(o => `<option value="${o.value}">${escapeHtml(o.label)}</option>`).join('');
  select.value = currentVal;
}

// Accent Color Theme Management
function applyAccentColor(accent) {
  state.accent = accent;
  document.documentElement.setAttribute('data-accent', accent);
  localStorage.setItem('embilipitiya_accent_color', accent);

  document.querySelectorAll('.color-option-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-color') === accent);
  });
}

window.setAccentColor = function(color) {
  applyAccentColor(color);
  toggleColorPicker(false);
  const msg = state.lang === 'si'
    ? `තේමා වර්ණය (${color.toUpperCase()}) සාර්ථකව වෙනස් කරන ලදී`
    : `Theme color updated to ${color.toUpperCase()}`;
  showToast(msg, 'info');
};

window.toggleColorPicker = function(arg) {
  if (arg && arg.stopPropagation) {
    arg.stopPropagation();
  }
  const menu = document.getElementById('colorPickerMenu');
  const toggleBtn = document.getElementById('colorPickerToggle');
  if (!menu) return;

  if (typeof arg === 'boolean') {
    menu.classList.toggle('active', arg);
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', arg ? 'true' : 'false');
  } else {
    const isNowActive = menu.classList.toggle('active');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', isNowActive ? 'true' : 'false');
  }
};

// Dark / Light Theme Switching
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) {
    themeBtn.innerHTML = theme === 'light' ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
  }
}

window.toggleTheme = function() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
};

// View Mode Switching
function updateViewModeButtons() {
  const btnSide = document.getElementById('viewBtnSide');
  const btnGrid = document.getElementById('viewBtnGrid');
  if (btnSide && btnGrid) {
    btnSide.classList.toggle('active', state.viewMode === 'side-by-side');
    btnGrid.classList.toggle('active', state.viewMode !== 'side-by-side');
  }
}

window.setViewMode = function(mode) {
  state.viewMode = mode;
  state.gridPage = 1;
  state.depPage = 1;
  state.arrPage = 1;
  localStorage.setItem('embilipitiya_view_mode', mode);
  updateViewModeButtons();
  fetchBuses(false);
  const msg = mode === 'side-by-side'
    ? (state.lang === 'si' ? 'දෙපස සැසඳීමේ පෙනුම සක්‍රියයි (Side-by-Side)' : 'Side-by-Side view enabled')
    : (state.lang === 'si' ? 'තනි ජාලක පෙනුම සක්‍රියයි (Unified Grid)' : 'Unified Grid view enabled');
  showToast(msg, 'info');
};

// Reset Filters
window.resetFilters = function() {
  const t = UI_TRANSLATIONS[state.lang];
  state.searchQuery = '';
  state.directionFilter = 'all';
  state.serviceFilter = 'all';
  state.operatorFilter = 'all';
  state.sortBy = 'time';
  state.gridPage = 1;
  state.depPage = 1;
  state.arrPage = 1;

  const sInput = document.getElementById('searchInput');
  if (sInput) sInput.value = '';
  const dSelect = document.getElementById('directionFilterSelect');
  if (dSelect) dSelect.value = 'all';
  const sSelect = document.getElementById('serviceFilterSelect');
  if (sSelect) sSelect.value = 'all';
  const oSelect = document.getElementById('operatorFilterSelect');
  if (oSelect) oSelect.value = 'all';
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) sortSelect.value = 'time';

  fetchBuses(false);
  showToast(t.toastFiltersReset, 'info');
};

window.printTimetable = function() {
  window.print();
};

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

function setupEventListeners() {
  const tabs = document.querySelectorAll('.glass-tab-btn');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.activeTab = tab.getAttribute('data-tab');
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      fetchBuses(true);
    });
  });

  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      clearTimeout(busSearchTimer);
      busSearchTimer = setTimeout(() => fetchBuses(false), 250);
    });
  }

  const perPageSelect = document.getElementById('perPageSelect');
  if (perPageSelect) {
    perPageSelect.addEventListener('change', (e) => {
      state.perPage = parseInt(e.target.value, 10) || 12;
      localStorage.setItem('embilipitiya_per_page', String(state.perPage));
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      fetchBuses(false);
    });
  }

  const faresSearch = document.getElementById('faresSearchInput');
  if (faresSearch) {
    faresSearch.addEventListener('input', (e) => {
      state.faresSearch = e.target.value;
      state.faresPage = 1;
      clearTimeout(fareSearchTimer);
      fareSearchTimer = setTimeout(() => fetchFares(), 250);
    });
  }

  const faresRouteFilter = document.getElementById('faresRouteFilter');
  if (faresRouteFilter) {
    faresRouteFilter.addEventListener('change', (e) => {
      state.faresRoute = e.target.value;
      state.faresPage = 1;
      fetchFares();
    });
  }

  const faresPerPageSelect = document.getElementById('faresPerPageSelect');
  if (faresPerPageSelect) {
    faresPerPageSelect.addEventListener('change', (e) => {
      state.faresPerPage = parseInt(e.target.value, 10) || 15;
      state.faresPage = 1;
      fetchFares();
    });
  }

  const dirSelect = document.getElementById('directionFilterSelect');
  if (dirSelect) {
    dirSelect.addEventListener('change', (e) => {
      state.directionFilter = e.target.value;
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      fetchBuses(false);
    });
  }

  const srvSelect = document.getElementById('serviceFilterSelect');
  if (srvSelect) {
    srvSelect.addEventListener('change', (e) => {
      state.serviceFilter = e.target.value;
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      fetchBuses(false);
    });
  }

  const oprSelect = document.getElementById('operatorFilterSelect');
  if (oprSelect) {
    oprSelect.addEventListener('change', (e) => {
      state.operatorFilter = e.target.value;
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      fetchBuses(false);
    });
  }

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      fetchBuses(false);
    });
  }

  document.addEventListener('click', (e) => {
    const dropdown = document.querySelector('.color-picker-dropdown');
    if (dropdown && !dropdown.contains(e.target)) {
      toggleColorPicker(false);
    }
  });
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

// ==========================================================================
// Progressive Web App (PWA)
// ==========================================================================
let deferredInstallPrompt = null;

function initPWA() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('[PWA] Service Worker registration failed:', err);
      });
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const installBtn = document.getElementById('installAppBtn');
    if (installBtn) installBtn.style.display = 'inline-flex';
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const installBtn = document.getElementById('installAppBtn');
    if (installBtn) installBtn.style.display = 'none';
    const t = UI_TRANSLATIONS[state.lang];
    showToast(t.toastAppInstalled, 'success');
  });
}

window.triggerAppInstall = function() {
  const t = UI_TRANSLATIONS[state.lang];
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        showToast(t.toastAppInstalled, 'success');
      }
      deferredInstallPrompt = null;
      const installBtn = document.getElementById('installAppBtn');
      if (installBtn) installBtn.style.display = 'none';
    });
  } else {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) {
      alert(state.lang === 'si'
        ? "iPhone / iPad වලදී:\n1. Safari බ්‍රවුසරයේ 'Share' බොත්තම ඔබන්න.\n2. ඉන්පසු 'Add to Home Screen' තෝරා Install කරගන්න."
        : "On iPhone / iPad:\n1. Tap 'Share' in Safari.\n2. Tap 'Add to Home Screen'.");
    } else {
      showToast(state.lang === 'si'
        ? "ඇප් එක ස්ථාපනය කිරීමට බ්‍රවුසර මෙනුවෙන් (⋮) 'Install App' තෝරන්න."
        : "Tap the browser menu (⋮) and select 'Install App'.", 'info');
    }
  }
};
