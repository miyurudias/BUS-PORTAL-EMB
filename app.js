// Embilipitiya Bus Timetable & Dashboard - Core Application Engine with Multi-Accent & Bilingual Support

// Global State
let state = {
  buses: [],
  fares: [],
  activeTab: 'all',
  searchQuery: '',
  directionFilter: 'all',
  serviceFilter: 'all',
  operatorFilter: 'all',
  sortBy: 'time',
  editingBusId: null,
  theme: localStorage.getItem('theme') || 'dark',
  accent: localStorage.getItem('embilipitiya_accent_color') || 'jade',
  lang: localStorage.getItem('embilipitiya_lang') || 'si',
  viewMode: localStorage.getItem('embilipitiya_view_mode') || 'side-by-side'
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  applyTheme(state.theme);
  applyAccentColor(state.accent);
  setLanguage(state.lang, false); // initial load without toast
  initClock();
  setupEventListeners();
  updateViewModeButtons();
  renderDashboard();
  renderTabCounts();
  renderNextBus();
  renderContent();
  initFareCalculator();
  initPWA();
});

// Load Data from LocalStorage or Fallback to Initial Data
function loadData() {
  const savedBuses = localStorage.getItem('embilipitiya_bus_data');
  const savedFares = localStorage.getItem('embilipitiya_fare_data');

  if (savedBuses) {
    try {
      state.buses = JSON.parse(savedBuses);
    } catch (e) {
      state.buses = [...INITIAL_BUS_DATA];
    }
  } else {
    state.buses = [...INITIAL_BUS_DATA];
    saveBuses();
  }

  if (savedFares) {
    try {
      state.fares = JSON.parse(savedFares);
    } catch (e) {
      state.fares = [...INITIAL_FARE_DATA];
    }
  } else {
    state.fares = [...INITIAL_FARE_DATA];
    saveFares();
  }
}

function saveBuses() {
  localStorage.setItem('embilipitiya_bus_data', JSON.stringify(state.buses));
}

function saveFares() {
  localStorage.setItem('embilipitiya_fare_data', JSON.stringify(state.fares));
}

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

// Next Bus Finder
function renderNextBus() {
  const nextBusTimeEl = document.getElementById('nextBusTime');
  const nextBusDetailsEl = document.getElementById('nextBusDetails');
  if (!nextBusTimeEl || !nextBusDetailsEl) return;

  const t = UI_TRANSLATIONS[state.lang];
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // Filter only departures from Embilipitiya
  const departures = state.buses.filter(b => b.direction === 'from_embilipitiya');
  if (departures.length === 0) {
    nextBusTimeEl.textContent = '--:--';
    nextBusDetailsEl.textContent = t.nextBusEmpty;
    return;
  }

  // Convert time HH:mm to minutes
  function toMinutes(timeStr) {
    if (!timeStr) return 0;
    const parts = timeStr.trim().split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || '0', 10);
  }

  // Find upcoming departures today
  const sorted = [...departures].sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  let nextBus = sorted.find(b => toMinutes(b.time) > currentMinutes);

  // If none left today, next bus is the first one tomorrow
  let isTomorrow = false;
  if (!nextBus) {
    nextBus = sorted[0];
    isTomorrow = true;
  }

  if (nextBus) {
    const dest = translateDynamicText(nextBus.destination, state.lang);
    const busName = translateDynamicText(nextBus.busName || nextBus.operator, state.lang);
    nextBusTimeEl.textContent = `${nextBus.time} ${isTomorrow ? t.nextBusTomorrow : ''}`;
    nextBusDetailsEl.innerHTML = `<strong>${escapeHtml(dest)}</strong> - ${escapeHtml(busName)} (${escapeHtml(nextBus.route || '')})`;
  }
}

// Render Dashboard Stat Counters
function renderDashboard() {
  const totalBuses = state.buses.length;
  const expresswayCount = state.buses.filter(b => b.category === 'expressway').length;
  const route03Count = state.buses.filter(b => b.category === 'route03').length;
  const route122Count = state.buses.filter(b => b.category === 'route122').length;
  const longDistCount = state.buses.filter(b => ['route69', 'southern', 'uvawellassa', 'other'].includes(b.category)).length;

  animateValue('statTotalBuses', totalBuses);
  animateValue('statExpressway', expresswayCount);
  animateValue('statRoute03', route03Count);
  animateValue('statRoute122', route122Count);
  animateValue('statLongDistance', longDistCount);
}

function animateValue(id, endValue) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = endValue;
}

// Update Badges on Category Tabs
function renderTabCounts() {
  const counts = {
    all: state.buses.length,
    route03: state.buses.filter(b => b.category === 'route03').length,
    route122: state.buses.filter(b => b.category === 'route122').length,
    expressway: state.buses.filter(b => b.category === 'expressway').length,
    route69: state.buses.filter(b => b.category === 'route69').length,
    southern: state.buses.filter(b => b.category === 'southern').length,
    uvawellassa: state.buses.filter(b => b.category === 'uvawellassa').length,
    other: state.buses.filter(b => b.category === 'other').length,
    fares: state.fares.length,
    booking: state.buses.filter(b => b.bookingPhone || b.bookingLink).length
  };

  for (const [key, count] of Object.entries(counts)) {
    const badge = document.querySelector(`[data-tab-count="${key}"]`);
    if (badge) {
      badge.textContent = count;
    }
  }
}

// Filter and Sort Logic
function getFilteredBuses() {
  return state.buses.filter(bus => {
    // Category Tab Filter
    if (state.activeTab === 'booking') {
      if (!bus.bookingPhone && !bus.bookingLink) return false;
    } else if (state.activeTab !== 'all') {
      if (bus.category !== state.activeTab) return false;
    }

    // Direction Filter
    if (state.directionFilter !== 'all') {
      if (bus.direction !== state.directionFilter) return false;
    }

    // Service Type Filter
    if (state.serviceFilter !== 'all') {
      if (bus.serviceType !== state.serviceFilter) return false;
    }

    // Operator Filter
    if (state.operatorFilter !== 'all') {
      if (bus.operator !== state.operatorFilter) return false;
    }

    // Search Query (Sinhala & English multi-field fuzzy search)
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase().trim();
      const searchable = [
        bus.time,
        bus.route,
        bus.routeName,
        bus.origin,
        bus.destination,
        translateDynamicText(bus.destination, 'en'),
        bus.busName,
        bus.busNumber,
        bus.operator,
        bus.serviceType,
        bus.via,
        translateDynamicText(bus.via, 'en'),
        bus.notes,
        bus.bookingPhone
      ].join(' ').toLowerCase();

      if (!searchable.includes(q)) return false;
    }

    return true;
  }).sort((a, b) => {
    if (state.sortBy === 'time') {
      return (a.time || '').localeCompare(b.time || '');
    } else if (state.sortBy === 'destination') {
      const destA = translateDynamicText(a.destination || '', state.lang);
      const destB = translateDynamicText(b.destination || '', state.lang);
      return destA.localeCompare(destB);
    } else if (state.sortBy === 'route') {
      return (a.route || '').localeCompare(b.route || '');
    }
    return 0;
  });
}

// Render Main Content (Supports Side-by-Side Departures vs Arrivals or Unified Grid)
function renderContent() {
  const container = document.getElementById('timetableContainer');
  const faresSection = document.getElementById('faresSection');
  const resultsCountEl = document.getElementById('resultsCount');
  const t = UI_TRANSLATIONS[state.lang];

  if (state.activeTab === 'fares') {
    if (container) container.style.display = 'none';
    if (faresSection) faresSection.style.display = 'block';
    renderFaresTable();
    return;
  }

  if (faresSection) faresSection.style.display = 'none';
  if (container) container.style.display = 'block';

  const filtered = getFilteredBuses();
  if (resultsCountEl) {
    resultsCountEl.innerHTML = t.resultsFound.replace('{count}', filtered.length);
  }

  if (filtered.length === 0) {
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

  // Partition by Direction: Departures from Embilipitiya vs Arrivals / Returning to Embilipitiya
  const departures = filtered.filter(b => b.direction === 'from_embilipitiya');
  const arrivals = filtered.filter(b => b.direction === 'to_embilipitiya');

  // Side-by-Side Layout View
  if (state.viewMode === 'side-by-side') {
    if (state.directionFilter === 'from_embilipitiya') {
      // Filtered to Departures only
      container.innerHTML = `
        <div class="single-direction-layout">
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
              <div class="col-header-badge dep-badge">${departures.length} ${escapeHtml(t.busesCountTag)}</div>
            </div>
            <div class="bus-grid">
              ${departures.map(bus => renderBusCard(bus)).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (state.directionFilter === 'to_embilipitiya') {
      // Filtered to To Embilipitiya only
      container.innerHTML = `
        <div class="single-direction-layout">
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
              <div class="col-header-badge arr-badge">${arrivals.length} ${escapeHtml(t.busesCountTag)}</div>
            </div>
            <div class="bus-grid">
              ${arrivals.map(bus => renderBusCard(bus)).join('')}
            </div>
          </div>
        </div>
      `;
    } else {
      // Side-by-Side: Departures on Left, To Embilipitiya on Right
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
              <div class="col-header-badge dep-badge">${departures.length} ${escapeHtml(t.busesCountTag)}</div>
            </div>
            <div class="bus-subgrid">
              ${departures.length > 0 
                ? departures.map(bus => renderBusCard(bus)).join('') 
                : `<div class="empty-column-box"><i class="fas fa-bus"></i><span>${escapeHtml(t.noDeparturesInTab)}</span></div>`}
            </div>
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
              <div class="col-header-badge arr-badge">${arrivals.length} ${escapeHtml(t.busesCountTag)}</div>
            </div>
            <div class="bus-subgrid">
              ${arrivals.length > 0 
                ? arrivals.map(bus => renderBusCard(bus)).join('') 
                : `<div class="empty-column-box"><i class="fas fa-bus"></i><span>${escapeHtml(t.noArrivalsInTab)}</span></div>`}
            </div>
          </div>
        </div>
      `;
    }
  } else {
    // Unified Grid Layout
    container.innerHTML = `
      <div class="bus-grid">
        ${filtered.map(bus => renderBusCard(bus)).join('')}
      </div>
    `;
  }
}

// Render Single Bus Card with Language Translation
function renderBusCard(bus) {
  const t = UI_TRANSLATIONS[state.lang];
  const isEn = state.lang === 'en';

  // Service Type Badge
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

  // Operator Badge
  const operatorBadge = bus.operator === 'SLTB'
    ? `<span class="badge badge-sltb"><i class="fas fa-bus"></i> ${isEn ? 'SLTB' : 'ලංගම'}</span>`
    : `<span class="badge badge-private"><i class="fas fa-user-tie"></i> ${isEn ? 'Private' : 'පෞද්ගලික'}</span>`;

  // Booking buttons
  let bookingHtml = '';
  if (bus.bookingPhone) {
    const phones = bus.bookingPhone.split('|').map(p => p.trim());
    phones.forEach(phone => {
      bookingHtml += `
        <a href="tel:${phone.replace(/\s+/g, '')}" class="glass-btn glass-btn-success glass-btn-sm" title="${t.callBtn} / Call">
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

  // Direction Label
  const directionIcon = bus.direction === 'from_embilipitiya'
    ? `<span title="${t.dirFrom}" style="color: #34d399;"><i class="fas fa-arrow-up"></i> ${escapeHtml(t.departureTag)}</span>`
    : `<span title="${t.dirTo}" style="color: var(--theme-primary);"><i class="fas fa-arrow-down"></i> ${escapeHtml(t.arrivalTag)}</span>`;

  // Dynamic Translations for card body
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

      <div class="bus-card-footer">
        <div class="booking-actions">
          ${bookingHtml}
        </div>
        <div class="card-control-btns">
          <button class="glass-btn glass-btn-sm" onclick="openEditModal('${bus.id}')" title="${t.editBtn}">
            <i class="fas fa-pen"></i> ${escapeHtml(t.editBtn)}
          </button>
          <button class="glass-btn glass-btn-danger glass-btn-sm" onclick="deleteBus('${bus.id}')" title="${t.deleteBtn}">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </div>
    </div>
  `;
}

// Render Fares Table Section with Language Translation
function renderFaresTable() {
  const tableBody = document.getElementById('faresTableBody');
  const faresSearchInput = document.getElementById('faresSearchInput');
  const t = UI_TRANSLATIONS[state.lang];
  const isEn = state.lang === 'en';
  if (!tableBody) return;

  let query = (faresSearchInput ? faresSearchInput.value : '').toLowerCase().trim();

  const filteredFares = state.fares.filter(f => {
    if (!query) return true;
    const segmentTr = translateDynamicText(f.segment, state.lang);
    return (
      (f.route || '').toLowerCase().includes(query) ||
      (f.segment || '').toLowerCase().includes(query) ||
      segmentTr.toLowerCase().includes(query) ||
      (f.type || '').toLowerCase().includes(query)
    );
  });

  if (filteredFares.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center; padding: 2rem; color: var(--text-muted);">
          ${isEn ? 'No fare stages found matching your search.' : 'ගැලපෙන ගාස්තු සටහන් හමු නොවීය.'}
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = filteredFares.map((f, index) => {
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
        <td style="text-align: right;">
          <button class="glass-btn glass-btn-sm" onclick="editFare(${index})" title="${t.editBtn}">
            <i class="fas fa-edit"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// Fare Calculator Setup with Language Translation
function initFareCalculator() {
  const calcSelect = document.getElementById('calcDestinationSelect');
  const t = UI_TRANSLATIONS[state.lang];
  if (!calcSelect) return;

  // Extract unique destinations
  const uniqueDestinations = [...new Set(state.fares.map(f => f.segment))].sort();

  calcSelect.innerHTML = `
    <option value="">${escapeHtml(t.calcSelectDefault)}</option>
    ${uniqueDestinations.map(d => {
      const display = translateDynamicText(d, state.lang);
      return `<option value="${escapeHtml(d)}">${escapeHtml(display)}</option>`;
    }).join('')}
  `;

  calcSelect.addEventListener('change', () => {
    const selected = calcSelect.value;
    const normalFareEl = document.getElementById('calcNormalFare');
    const semiFareEl = document.getElementById('calcSemiFare');
    const acFareEl = document.getElementById('calcAcFare');

    if (!selected) {
      if (normalFareEl) normalFareEl.textContent = 'Rs. 0.00';
      if (semiFareEl) semiFareEl.textContent = 'Rs. 0.00';
      if (acFareEl) acFareEl.textContent = 'Rs. 0.00';
      return;
    }

    const matches = state.fares.filter(f => f.segment === selected);
    const normal = matches.find(f => f.typeCode === 'N' || f.type === 'Normal');
    const semi = matches.find(f => f.typeCode === 'S' || f.type === 'Semi-Luxury');
    const ac = matches.find(f => f.typeCode === 'A/C' || f.typeCode === 'EX' || f.type === 'Luxury' || f.type === 'Expressway');

    if (normalFareEl) normalFareEl.textContent = normal ? `Rs. ${Number(normal.fare).toFixed(2)}` : t.naText;
    if (semiFareEl) semiFareEl.textContent = semi ? `Rs. ${Number(semi.fare).toFixed(2)}` : t.naText;
    if (acFareEl) acFareEl.textContent = ac ? `Rs. ${Number(ac.fare).toFixed(2)}` : t.naText;
  });
}

// Edit Single Fare Stage
window.editFare = function(index) {
  const fareItem = state.fares[index];
  const t = UI_TRANSLATIONS[state.lang];
  if (!fareItem) return;

  const segmentDisplay = translateDynamicText(fareItem.segment, state.lang);
  const promptMsg = t.promptFareChange.replace('{segment}', segmentDisplay);
  const newAmount = prompt(promptMsg, fareItem.fare);

  if (newAmount !== null && !isNaN(parseFloat(newAmount))) {
    fareItem.fare = parseFloat(newAmount);
    saveFares();
    renderFaresTable();
    initFareCalculator();
    showToast(t.toastFareUpdated, 'success');
  }
};

// Language Switching Function
window.setLanguage = function(lang, showNotification = true) {
  state.lang = lang;
  localStorage.setItem('embilipitiya_lang', lang);
  document.documentElement.setAttribute('lang', lang);

  // Update Language Switcher UI Buttons
  const btnSi = document.getElementById('langBtnSi');
  const btnEn = document.getElementById('langBtnEn');
  if (btnSi && btnEn) {
    if (lang === 'si') {
      btnSi.classList.add('active');
      btnEn.classList.remove('active');
    } else {
      btnEn.classList.add('active');
      btnSi.classList.remove('active');
    }
  }

  // Update Static UI Texts
  applyLanguageUI();

  // Re-render Components
  renderDashboard();
  renderTabCounts();
  renderNextBus();
  renderContent();
  initFareCalculator();

  if (showNotification) {
    showToast(lang === 'si' ? 'භාෂාව සිංහලට මාරු කරන ලදී' : 'Language switched to English', 'success');
  }
};

// Apply Translations to All Static DOM Elements
function applyLanguageUI() {
  const t = UI_TRANSLATIONS[state.lang];

  // Header & Brand
  setText('brandTitle', t.appTitle);
  setText('brandSubtitle', `<i class="fas fa-map-marker-alt" style="color: #f87171;"></i> <span>${escapeHtml(t.appSubtitle)}</span>`, true);
  setText('colorPickerMenuTitle', t.colorPickerTitle);
  setText('installAppBtnText', t.installAppBtn);
  setText('addBusBtnText', t.addBusBtn);
  setText('exportBtnText', t.exportBtn);
  setText('importBtnText', t.importBtn);
  setText('resetBtnText', t.resetBtn);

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

  // Next Bus Label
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

  // View Mode Switcher
  setText('viewSideText', t.viewModeSide);
  setText('viewGridText', t.viewModeGrid);

  setText('filterDirectionLabel', `<i class="fas fa-arrows-split-up-and-left"></i> ${t.filterDirectionLabel}`, true);
  setText('filterServiceLabel', `<i class="fas fa-shield-alt"></i> ${t.filterServiceLabel}`, true);
  setText('filterOperatorLabel', `<i class="fas fa-building"></i> ${t.filterOperatorLabel}`, true);
  setText('filterSortLabel', `<i class="fas fa-sort"></i> ${t.filterSortLabel}`, true);

  // Select Options Translation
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
  setText('thActionsText', t.thActions);

  // Modal Labels
  setText('modalTitle', `<i class="fas fa-bus"></i> ${state.editingBusId ? t.modalEditTitle : t.modalAddTitle}`, true);
  setText('lblFormTime', `<i class="far fa-clock"></i> ${t.lblTime}`, true);
  setText('lblFormRoute', `<i class="fas fa-route"></i> ${t.lblRouteNo}`, true);
  setText('lblFormCategory', t.lblCategory);
  setText('lblFormDirection', t.lblDirection);
  setText('lblFormOrigin', t.lblOrigin);
  setText('lblFormDestination', t.lblDestination);
  setText('lblFormBusName', t.lblBusName);
  setText('lblFormBusNumber', t.lblBusNumber);
  setText('lblFormOperator', t.lblOperator);
  setText('lblFormServiceType', t.lblServiceType);
  setText('lblFormFullRoute', t.lblFullRoute);
  setText('lblFormVia', t.lblVia);
  setText('lblFormBookingPhone', `<i class="fas fa-phone"></i> ${t.lblBookingPhone}`, true);
  setText('lblFormBookingLink', `<i class="fas fa-link"></i> ${t.lblBookingLink}`, true);
  setText('lblFormNotes', `<i class="fas fa-sticky-note"></i> ${t.lblNotes}`, true);
  setText('btnCancelText', t.btnCancel);
  setText('btnSaveText', t.btnSave);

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

  // Update active status in color menu
  document.querySelectorAll('.color-option-item').forEach(item => {
    if (item.getAttribute('data-color') === accent) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
}

window.setAccentColor = function(color) {
  applyAccentColor(color);
  toggleColorPicker(false); // close menu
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
    if (arg) {
      menu.classList.add('active');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
    } else {
      menu.classList.remove('active');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    }
  } else {
    const isNowActive = menu.classList.toggle('active');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', isNowActive ? 'true' : 'false');
  }
};

// Theme Switching (Dark / Light)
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

// View Mode Switching (Side-by-Side vs Unified Grid)
function updateViewModeButtons() {
  const btnSide = document.getElementById('viewBtnSide');
  const btnGrid = document.getElementById('viewBtnGrid');
  if (btnSide && btnGrid) {
    if (state.viewMode === 'side-by-side') {
      btnSide.classList.add('active');
      btnGrid.classList.remove('active');
    } else {
      btnGrid.classList.add('active');
      btnSide.classList.remove('active');
    }
  }
}

window.setViewMode = function(mode) {
  state.viewMode = mode;
  localStorage.setItem('embilipitiya_view_mode', mode);
  updateViewModeButtons();
  renderContent();
  const msg = mode === 'side-by-side'
    ? (state.lang === 'si' ? 'දෙපස සැසඳීමේ පෙනුම සක්‍රියයි (Side-by-Side)' : 'Side-by-Side view enabled')
    : (state.lang === 'si' ? 'තනි ජාලක පෙනුම සක්‍රියයි (Unified Grid)' : 'Unified Grid view enabled');
  showToast(msg, 'info');
};

// CRUD: Open Add/Edit Modal
window.openAddModal = function() {
  const t = UI_TRANSLATIONS[state.lang];
  state.editingBusId = null;
  document.getElementById('modalTitle').innerHTML = `<i class="fas fa-plus-circle"></i> ${escapeHtml(t.modalAddTitle)}`;
  document.getElementById('busForm').reset();
  document.getElementById('formBusId').value = '';
  document.getElementById('busModal').classList.add('active');
};

window.openEditModal = function(id) {
  const bus = state.buses.find(b => b.id === id);
  const t = UI_TRANSLATIONS[state.lang];
  if (!bus) return;

  state.editingBusId = id;
  document.getElementById('modalTitle').innerHTML = `<i class="fas fa-edit"></i> ${escapeHtml(t.modalEditTitle)}`;
  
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

  document.getElementById('busModal').classList.add('active');
};

window.closeModal = function() {
  document.getElementById('busModal').classList.remove('active');
  state.editingBusId = null;
};

// Save Bus Form (Insert or Update)
function handleBusFormSubmit(e) {
  e.preventDefault();
  const t = UI_TRANSLATIONS[state.lang];

  const id = state.editingBusId || 'bus-' + Date.now();
  const newBus = {
    id,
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

  if (!newBus.time || !newBus.destination) {
    showToast(state.lang === 'si' ? 'කරුණාකර වේලාව සහ ගමනාන්තය ඇතුළත් කරන්න' : 'Please provide departure time and destination', 'warning');
    return;
  }

  if (state.editingBusId) {
    const idx = state.buses.findIndex(b => b.id === state.editingBusId);
    if (idx !== -1) {
      state.buses[idx] = newBus;
      showToast(t.toastBusUpdated, 'success');
    }
  } else {
    state.buses.push(newBus);
    showToast(t.toastBusAdded, 'success');
  }

  saveBuses();
  closeModal();
  renderDashboard();
  renderTabCounts();
  renderNextBus();
  renderContent();
}

// Delete Bus
window.deleteBus = function(id) {
  const bus = state.buses.find(b => b.id === id);
  const t = UI_TRANSLATIONS[state.lang];
  if (!bus) return;

  const dest = translateDynamicText(bus.destination, state.lang);
  const confirmMsg = t.confirmDelete.replace('{time}', bus.time).replace('{destination}', dest);

  if (confirm(confirmMsg)) {
    state.buses = state.buses.filter(b => b.id !== id);
    saveBuses();
    renderDashboard();
    renderTabCounts();
    renderNextBus();
    renderContent();
    showToast(t.toastBusDeleted, 'info');
  }
};

// Reset to Default Factory Data
window.resetToDefault = function() {
  const t = UI_TRANSLATIONS[state.lang];
  if (confirm(t.confirmReset)) {
    localStorage.removeItem('embilipitiya_bus_data');
    localStorage.removeItem('embilipitiya_fare_data');
    state.buses = [...INITIAL_BUS_DATA];
    state.fares = [...INITIAL_FARE_DATA];
    saveBuses();
    saveFares();
    renderDashboard();
    renderTabCounts();
    renderNextBus();
    renderContent();
    initFareCalculator();
    showToast(t.toastResetSuccess, 'success');
  }
};

// Reset Filters
window.resetFilters = function() {
  const t = UI_TRANSLATIONS[state.lang];
  state.searchQuery = '';
  state.directionFilter = 'all';
  state.serviceFilter = 'all';
  state.operatorFilter = 'all';
  state.sortBy = 'time';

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

  renderContent();
  showToast(t.toastFiltersReset, 'info');
};

// Export to JSON Backup File
window.exportData = function() {
  const t = UI_TRANSLATIONS[state.lang];
  const backup = {
    exportedAt: new Date().toISOString(),
    buses: state.buses,
    fares: state.fares
  };
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `embilipitiya_bus_timetable_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  showToast(t.toastExportSuccess, 'success');
};

// Import from JSON Backup File
window.importData = function() {
  const fileInput = document.getElementById('jsonFileInput');
  if (fileInput) fileInput.click();
};

function handleFileImport(e) {
  const t = UI_TRANSLATIONS[state.lang];
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(event) {
    try {
      const data = JSON.parse(event.target.result);
      if (data && Array.isArray(data.buses)) {
        state.buses = data.buses;
        if (Array.isArray(data.fares)) {
          state.fares = data.fares;
        }
        saveBuses();
        saveFares();
        renderDashboard();
        renderTabCounts();
        renderNextBus();
        renderContent();
        initFareCalculator();
        showToast(t.toastImportSuccess, 'success');
      } else if (Array.isArray(data)) {
        state.buses = data;
        saveBuses();
        renderDashboard();
        renderTabCounts();
        renderNextBus();
        renderContent();
        showToast(t.toastImportSuccess, 'success');
      } else {
        throw new Error(state.lang === 'si' ? 'අවලංගු JSON ආකෘතියකි' : 'Invalid JSON file structure');
      }
    } catch (err) {
      alert('Import failed: ' + err.message);
    }
  };
  reader.readAsText(file);
}

// Print Timetable
window.printTimetable = function() {
  window.print();
};

// Toast Notifications System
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

// Setup Event Listeners
function setupEventListeners() {
  // Category Tab Clicks
  const tabs = document.querySelectorAll('.glass-tab-btn');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.activeTab = tab.getAttribute('data-tab');
      renderContent();
    });
  });

  // Search Input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderContent();
    });
  }

  // Fares Search Input
  const faresSearch = document.getElementById('faresSearchInput');
  if (faresSearch) {
    faresSearch.addEventListener('input', () => {
      renderFaresTable();
    });
  }

  // Filter Selects
  const dirSelect = document.getElementById('directionFilterSelect');
  if (dirSelect) {
    dirSelect.addEventListener('change', (e) => {
      state.directionFilter = e.target.value;
      renderContent();
    });
  }

  const srvSelect = document.getElementById('serviceFilterSelect');
  if (srvSelect) {
    srvSelect.addEventListener('change', (e) => {
      state.serviceFilter = e.target.value;
      renderContent();
    });
  }

  const oprSelect = document.getElementById('operatorFilterSelect');
  if (oprSelect) {
    oprSelect.addEventListener('change', (e) => {
      state.operatorFilter = e.target.value;
      renderContent();
    });
  }

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderContent();
    });
  }

  // Bus Form Submit
  const busForm = document.getElementById('busForm');
  if (busForm) {
    busForm.addEventListener('submit', handleBusFormSubmit);
  }

  // File Import Change
  const fileInput = document.getElementById('jsonFileInput');
  if (fileInput) {
    fileInput.addEventListener('change', handleFileImport);
  }

  // Modal Backdrop Click to close
  const modalOverlay = document.getElementById('busModal');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  // Close color picker menu when clicking outside
  document.addEventListener('click', (e) => {
    const dropdown = document.querySelector('.color-picker-dropdown');
    if (dropdown && !dropdown.contains(e.target)) {
      toggleColorPicker(false);
    }
  });
}

// Security Helper to Prevent XSS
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
// Progressive Web App (PWA) & Mobile Installation Engine
// ==========================================================================

let deferredInstallPrompt = null;

function initPWA() {
  // Register Service Worker for offline capability
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => {
          console.log('[PWA] Service Worker registered successfully:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] Service Worker registration failed:', err);
        });
    });
  }

  // Intercept beforeinstallprompt for custom install UX
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;

    const installBtn = document.getElementById('installAppBtn');
    if (installBtn) {
      installBtn.style.display = 'inline-flex';
    }
  });

  // App Installed Event
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const installBtn = document.getElementById('installAppBtn');
    if (installBtn) {
      installBtn.style.display = 'none';
    }
    const t = UI_TRANSLATIONS[state.lang];
    showToast(t.toastAppInstalled, 'success');
  });
}

// User Action to trigger Install Prompt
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
    // If browser doesn't support beforeinstallprompt or is iOS
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) {
      const msg = state.lang === 'si'
        ? "iPhone / iPad වලදී:\n1. Safari බ්‍රවුසරයේ 'Share' බොත්තම ඔබන්න.\n2. ඉන්පසු 'Add to Home Screen' තෝරා Install කරගන්න."
        : "On iPhone / iPad:\n1. Tap the 'Share' icon in Safari.\n2. Tap 'Add to Home Screen' to install.";
      alert(msg);
    } else {
      const msg = state.lang === 'si'
        ? "ඇප් එක ස්ථාපනය කිරීමට බ්‍රවුසර මෙනුවෙන් (⋮) 'Install App' හෝ 'Add to Home Screen' තෝරන්න."
        : "To install, tap the browser menu (⋮) and select 'Install App' or 'Add to Home Screen'.";
      showToast(msg, 'info');
    }
  }
};
