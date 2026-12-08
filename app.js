// Embilipitiya Bus Timetable & Dashboard - Passenger Portal Engine (PHP + SQLite + Pagination)

const state = {
  activeTab: 'all',
  routeExact: '',
  searchQuery: '',
  directionFilter: 'all',
  serviceFilter: 'all',
  operatorFilter: 'all',
  sortBy: 'time',
  viewMode: localStorage.getItem('embilipitiya_view_mode') || 'side-by-side',
  theme: localStorage.getItem('theme') === 'dark' ? 'dark' : 'light',
  accent: 'purple',
  lang: localStorage.getItem('embilipitiya_lang') || 'si',
  apiOnline: null,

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

const filterDraft = { direction: 'all', service: 'all', operator: 'all', sort: 'time', search: '', routeExact: '' };

function syncFilterDraft() {
  filterDraft.direction = document.getElementById('directionFilterSelect')?.value ?? state.directionFilter;
  filterDraft.service = document.getElementById('serviceFilterSelect')?.value ?? state.serviceFilter;
  filterDraft.operator = document.getElementById('operatorFilterSelect')?.value ?? state.operatorFilter;
  filterDraft.sort = document.getElementById('sortSelect')?.value ?? state.sortBy;
  filterDraft.search = document.getElementById('searchInput')?.value ?? state.searchQuery;
  filterDraft.routeExact = document.getElementById('filterRouteExact')?.value ?? state.routeExact;
  const changed = filterDraft.direction !== state.directionFilter || filterDraft.service !== state.serviceFilter || filterDraft.operator !== state.operatorFilter || filterDraft.sort !== state.sortBy || filterDraft.search !== state.searchQuery || filterDraft.routeExact !== state.routeExact;
  const apply = document.getElementById('applyFiltersBtn');
  if (apply) {
    apply.disabled = !changed;
    apply.setAttribute('aria-disabled', String(!changed));
  }
}

function applyFilterDraft() {
  state.directionFilter = filterDraft.direction;
  state.serviceFilter = filterDraft.service;
  state.operatorFilter = filterDraft.operator;
  state.sortBy = filterDraft.sort;
  state.searchQuery = filterDraft.search;
  state.routeExact = filterDraft.routeExact;
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = filterDraft.search;
  state.gridPage = state.depPage = state.arrPage = 1;
  updateActiveFilterBadge();
  fetchBuses(false);
  closeFilterModal();
}

const publicFilters = [
  ['direction', 'directionFilter', 'directionFilterSelect'],
  ['service', 'serviceFilter', 'serviceFilterSelect'],
  ['operator', 'operatorFilter', 'operatorFilterSelect'],
  ['sort', 'sortBy', 'sortSelect'],
];

const offlineDb = new Promise((resolve, reject) => {
  if (!('indexedDB' in window)) return reject(new Error('Offline storage unavailable'));
  const request = indexedDB.open('emb-buses-data', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('snapshot');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function snapshotRequest(mode, operation) {
  const db = await offlineDb;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('snapshot', mode);
    const request = operation(tx.objectStore('snapshot'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function refreshOfflineSnapshot() {
  try {
    const response = await fetch('api/buses.php?snapshot=1', { cache: 'no-store' });
    state.apiOnline = response.ok && response.headers.get('X-Offline-Cache') !== 'true';
    const snapshot = await response.json();
    if (!response.ok || !snapshot.success || snapshot.version !== 1 || !Array.isArray(snapshot.buses) || !Array.isArray(snapshot.fares)) return;
    if (!state.apiOnline) {
      updateNetworkStatus();
      return;
    }
    snapshot.savedAt = new Date().toISOString();
    await snapshotRequest('readwrite', store => store.put(snapshot, 'current'));
    updateNetworkStatus();
  } catch (error) {
    state.apiOnline = false;
    updateNetworkStatus();
    console.info('Offline timetable snapshot is unchanged.', error);
  }
}

async function readOfflineSnapshot() {
  return snapshotRequest('readonly', store => store.get('current'));
}

function offlineTimeMatch(time, input) {
  const query = input.trim().toLocaleLowerCase().replace(/a\.m\.?/g, 'am').replace(/p\.m\.?/g, 'pm');
  const ranges = {morning:['04:00','12:00'], ude:['04:00','12:00'], 'උදේ':['04:00','12:00'], 'උදෑසන':['04:00','12:00'], afternoon:['12:00','16:00'], noon:['12:00','16:00'], dawal:['12:00','16:00'], 'දවල්':['12:00','16:00'], evening:['16:00','20:00'], hawasa:['16:00','20:00'], 'හවස':['16:00','20:00'], 'සවස':['16:00','20:00'], night:['20:00','04:00'], midnight:['20:00','04:00'], rae:['20:00','04:00'], 'රෑ':['20:00','04:00'], 'රාත්‍රී':['20:00','04:00']};
  if (ranges[query]) { const [start,end] = ranges[query]; return start < end ? time >= start && time < end : time >= start || time < end; }
  const ampm = query.match(/^(\d{1,2})(?:[:.](\d{0,2}))?\s*(am|pm)$/);
  if (ampm) { let hour = Number(ampm[1]); if (hour < 1 || hour > 12) return null; hour = hour % 12 + (ampm[3] === 'pm' ? 12 : 0); return time.startsWith(`${String(hour).padStart(2,'0')}:${ampm[2] || ''}`); }
  const clock = query.match(/^(\d{1,2})[:.](\d{0,2})$/);
  if (!clock) return null;
  const hour = Number(clock[1]), minute = clock[2]; if (hour > 23 || (minute.length === 2 && Number(minute) > 59)) return null;
  const hours = [hour]; if (hour > 0 && hour <= 12 && !(clock[1].length === 2 && clock[1][0] === '0')) hours.push(hour === 12 ? 0 : hour + 12);
  return hours.some(h => time.startsWith(`${String(h).padStart(2,'0')}:${minute}`));
}

function offlineTextMatches(bus, rawQuery) {
  const fields = [bus.time, bus.route, bus.destination, bus.busName, bus.busNumber, bus.operator, bus.serviceType, bus.via, bus.bookingPhone, bus.searchEn];
  if (bus.direction === 'to_embilipitiya' && bus.origin) fields.push(bus.origin);
  const text = fields.join(' ').toLocaleLowerCase();
  const normBound = ' ' + text.replace(/[,()\-/.|]/g, ' ');
  const tokens = String(rawQuery || '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return tokens.every(tok => (/^[a-z]+$/.test(tok) ? normBound.includes(' ' + tok) : text.includes(tok)));
}

function offlineBusSearchMatch(bus, query) {
  if (!query) return true;
  const boundary = (value, end) => {
    const match = value.trim().replace(/a\.m\.?/g,'am').replace(/p\.m\.?/g,'pm').match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
    if (!match) return null;
    let hour = Number(match[1]); const minute = match[2] == null ? (end ? 59 : 0) : Number(match[2]);
    if (match[3]) { if (hour < 1 || hour > 12) return null; hour = hour % 12 + (match[3] === 'pm' ? 12 : 0); }
    if (hour > 23 || minute > 59) return null;
    return `${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`;
  };
  const range = query.match(/^([0-9:.]+\s*(?:[ap]\.?m\.?)?)\s*(?:-|to|–)\s*([0-9:.]+\s*(?:[ap]\.?m\.?)?)$/i);
  if (range) { const start = boundary(range[1],false), end = boundary(range[2],true); if (start && end) return start <= end ? bus.time >= start && bus.time <= end : bus.time >= start || bus.time <= end; }
  const time = offlineTimeMatch(bus.time, query); if (time !== null) return time;
  const compact = query.match(/^([01]\d|2[0-3])([0-5]\d)$/);
  if (compact) return bus.time.startsWith(`${compact[1]}:${compact[2]}`) || [bus.route,bus.busNumber,bus.bookingPhone].join(' ').toLocaleLowerCase().includes(query);
  if (/^\d{1,2}$/.test(query)) { const hour = Number(query); const prefix = String(hour).padStart(2,'0') + ':'; const alt = hour > 0 && hour <= 12 && query[0] !== '0' ? String(hour === 12 ? 0 : hour + 12).padStart(2,'0') + ':' : null; return (hour <= 23 && (bus.time.startsWith(prefix) || (alt && bus.time.startsWith(alt)))) || [bus.route,bus.busNumber].join(' ').toLocaleLowerCase().includes(query); }
  const token = '(?:\\d{1,2}(?:[:.]\\d{0,2})?\\s*(?:am|pm|a\\.m\\.|p\\.m\\.)|\\d{1,2}[:.]\\d{1,2}|morning|afternoon|evening|night|උදේ|දවල්|හවස|රෑ)';
  const trailing = query.match(new RegExp(`^(.*?)\\s+(${token})$`, 'iu'));
  const leading = query.match(new RegExp(`^(${token})\\s+(.*)$`, 'iu'));
  if (trailing || leading) { const timePart = trailing ? trailing[2] : leading[1], textPart = (trailing ? trailing[1] : leading[2]).trim(); const match = offlineTimeMatch(bus.time,timePart); if (match !== null && textPart) return match && offlineTextMatches(bus, textPart); }
  return offlineTextMatches(bus, query);
}

function matchOfflineBuses(snapshot, filters) {
  const query = (filters.search || '').trim().toLocaleLowerCase();
  return snapshot.buses.filter(bus => {
    if (filters.routeExact && bus.route !== filters.routeExact) return false;
    if (filters.tab === 'booking' && !(bus.bookingPhone || bus.bookingLink)) return false;
    if (filters.tab !== 'all' && filters.tab !== 'booking' && bus.category !== filters.tab) return false;
    if (filters.direction !== 'all' && bus.direction !== filters.direction) return false;
    if (filters.service !== 'all' && bus.serviceType !== filters.service) return false;
    if (filters.operator !== 'all' && bus.operator !== filters.operator) return false;
    return offlineBusSearchMatch(bus, query);
  });
}

function makeOfflineBusPayload(snapshot, params) {
  const matching = matchOfflineBuses(snapshot, Object.fromEntries(params));
  const sort = params.get('sort');
  const localTime = new Date().toLocaleTimeString('en-GB', {timeZone:'Asia/Colombo', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  matching.sort((a, b) => sort === 'destination' ? a.destination.localeCompare(b.destination) : sort === 'route' ? a.route.localeCompare(b.route) : sort === 'upcoming' ? Number(a.time < localTime) - Number(b.time < localTime) || a.time.localeCompare(b.time) : a.time.localeCompare(b.time));
  const pageData = (items, page, limit) => ({ items: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / limit)) } });
  const direction = params.get('direction');
  const mode = params.get('mode');
  const sideBySide = mode === 'side-by-side' && direction === 'all';
  const departures = matching.filter(bus => bus.direction === 'from_embilipitiya');
  const arrivals = matching.filter(bus => bus.direction === 'to_embilipitiya');
  const limit = Math.max(1, Number(params.get(sideBySide ? 'col_limit' : 'limit')) || 12);
  const depPage = Number(params.get('dep_page')) || 1;
  const arrPage = Number(params.get('arr_page')) || 1;
  const items = direction === 'from_embilipitiya' ? departures : direction === 'to_embilipitiya' ? arrivals : matching;
  const page = Number(params.get('page')) || 1;
  const summary = buses => ({ total: buses.length, expressway: buses.filter(bus => bus.category === 'expressway').length, route03: buses.filter(bus => bus.category === 'route03').length, route122: buses.filter(bus => bus.category === 'route122').length });
  const categories = ['all', 'route03', 'route122', 'expressway', 'route69', 'southern', 'uvawellassa', 'other'];
  const tabCounts = Object.fromEntries(categories.map(category => [category, snapshot.buses.filter(bus => category === 'all' || bus.category === category).length]));
  tabCounts.booking = snapshot.buses.filter(bus => String(bus.bookingPhone || '').trim() || String(bus.bookingLink || '').trim()).length;
  tabCounts.fares = snapshot.fares.length;
  const nearest = buses => {
    const sorted = buses.slice().sort((a,b) => a.time.localeCompare(b.time));
    const now = new Date().toLocaleTimeString('en-GB', {timeZone:'Asia/Colombo', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
    const today = sorted.find(bus => bus.time >= now);
    return today ? {bus:today, isTomorrow:false} : sorted.length ? {bus:sorted[0], isTomorrow:true} : null;
  };
  const next = nearest(snapshot.buses.filter(bus => bus.direction === 'from_embilipitiya'));
  return {
    success: true, mode: sideBySide ? mode : 'grid', stats: summary(snapshot.buses), tabCounts,
    nextBus: next,
    upcomingByRoute: Object.fromEntries(['route03','route122','expressway','route69'].map(category => [category, nearest(snapshot.buses.filter(row => row.category === category && row.direction === 'from_embilipitiya'))])),
    totalMatched: matching.length,
    ...(sideBySide ? {departures: pageData(departures, depPage, limit), arrivals: pageData(arrivals, arrPage, limit)} : {items:pageData(items,page,limit).items,pagination:pageData(items,page,limit).pagination})
  };
}

async function restoreSnapshotStatus() {
  try {
    const snapshot = await readOfflineSnapshot();
    const text = document.getElementById('networkStatusText');
    if (text && (snapshot?.savedAt || snapshot?.updatedAt)) {
      const timestamp = snapshot.savedAt || snapshot.updatedAt.replace(' ', 'T') + '+05:30';
      const label = state.lang === 'en'
        ? (state.apiOnline === false ? (navigator.onLine ? 'Server unavailable · Saved data' : 'Offline · Saved data') : (navigator.onLine ? 'Online' : 'Offline · Data saved'))
        : (state.apiOnline === false ? (navigator.onLine ? 'සේවාදායකය නොමැත · සුරැකි දත්ත' : 'මාර්ගයෙන් බැහැර · සුරැකි දත්ත') : (navigator.onLine ? 'මාර්ගගත' : 'මාර්ගයෙන් බැහැර · දත්ත සුරැකි'));
      text.textContent = label;
    }
  } catch {}
}

function syncPublicUrl() {
  const url = new URL(location.href);
  for (const [key, value, initial] of [
    ['tab', state.activeTab, 'all'], ['q', state.searchQuery.trim(), ''], ['routeExact', state.routeExact, ''],
    ...publicFilters.map(([key, field]) => [key, state[field], key === 'sort' ? 'time' : 'all']),
  ]) {
    if (value === initial) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

let busSearchTimer = null;
let latestBusRequest = 0;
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
    const validTab = [...document.querySelectorAll('[data-tab], [data-sidebar-tab]')]
      .some(button => button.dataset.tab === initialTab || button.dataset.sidebarTab === initialTab);
    if (validTab) {
      state.activeTab = initialTab;
      syncTabButtonsActive();
    }
  }
  syncTabButtonsActive();

  // Keep the Colombo comparison details visible on its dedicated section.
  const compBanner = document.getElementById('routeComparisonBanner');
  const compBody = document.getElementById('comparisonBody');
  if (compBanner && compBody) {
    compBody.hidden = compBanner.classList.contains('is-collapsed');
  }

  // Sync per-page select
  const perPageSel = document.getElementById('perPageSelect');
  if (perPageSel) {
    perPageSel.value = String(state.perPage);
  }

  setLanguage(state.lang, false);
  state.searchQuery = urlParams.get('q') || '';
  state.routeExact = (urlParams.get('routeExact') || '').slice(0, 100);
  document.getElementById('searchInput').value = state.searchQuery;
  for (const [key, field, id] of publicFilters) {
    const select = document.getElementById(id);
    const value = urlParams.get(key);
    if ([...select.options].some(option => option.value === value)) {
      state[field] = value;
      select.value = value;
    }
  }
  syncMobileNavActive();
  updateActiveFilterBadge();
  updateNetworkStatus();
  window.addEventListener('online', () => {
    refreshOfflineSnapshot();
    fetchBuses(false);
  });
  window.addEventListener('offline', () => {
    state.apiOnline = false;
    updateNetworkStatus();
  });
  loadCalculatorFares();
  if (navigator.onLine) refreshOfflineSnapshot();
  restoreSnapshotStatus();
  fetchBuses();
  if (state.activeTab === 'fares') {
    fetchFares();
  }
  initDesktopSinglishKeyboard();
  initPWA();

  // Refresh Next Bus countdown every 60 seconds
  setInterval(() => {
    if (state.activeTab !== 'fares') {
      fetchBuses(false);
    }
  }, 60000);
});

// Give expanded trip details a page-level stacking priority and let the card
// surface open them as a touch-friendly shortcut without trapping other controls.
const mobileDetailsPortals = new WeakMap();
let activeMobileDetailsPortal = null;

function restoreMobileDetailsPanel(details) {
  const portal = mobileDetailsPortals.get(details);
  if (!portal) return;
  portal.placeholder.replaceWith(portal.panel);
  portal.panel.classList.remove('mobile-trip-details-overlay');
  portal.panel.removeAttribute('style');
  mobileDetailsPortals.delete(details);
  if (activeMobileDetailsPortal === details) activeMobileDetailsPortal = null;
}

function placeMobileDetailsPanel(details) {
  const portal = mobileDetailsPortals.get(details);
  if (!portal) return;
  const panel = portal.panel;
  const summary = details.querySelector('summary');
  if (!summary) return;
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.visualViewport?.height || window.innerHeight;
  const edge = 12;
  const width = Math.min(440, viewportWidth - edge * 2);
  const trigger = summary.getBoundingClientRect();
  const left = Math.max(edge, Math.min(trigger.right - width, viewportWidth - width - edge));
  panel.style.left = `${left}px`;
  panel.style.width = `${width}px`;
  const below = Math.max(0, viewportHeight - trigger.bottom - edge);
  const above = Math.max(0, trigger.top - edge);
  const available = Math.max(below, above);
  const maxHeight = Math.min(viewportHeight - edge * 2, viewportHeight * .72, Math.max(80, available));
  panel.style.maxHeight = `${maxHeight}px`;
  const panelHeight = panel.getBoundingClientRect().height;
  const openBelow = panelHeight <= below || below >= above;
  const top = openBelow ? trigger.bottom + 8 : trigger.top - panelHeight - 8;
  panel.style.top = `${Math.max(edge, Math.min(top, viewportHeight - panelHeight - edge))}px`;
}

function positionActiveMobileDetails() {
  if (!activeMobileDetailsPortal) return;
  if (window.innerWidth > 768) {
    restoreMobileDetailsPanel(activeMobileDetailsPortal);
    return;
  }
  placeMobileDetailsPanel(activeMobileDetailsPortal);
}

window.addEventListener('resize', positionActiveMobileDetails);
window.addEventListener('scroll', positionActiveMobileDetails, true);
window.visualViewport?.addEventListener('resize', positionActiveMobileDetails);
window.visualViewport?.addEventListener('scroll', positionActiveMobileDetails);

document.addEventListener('toggle', event => {
  const details = event.target;
  if (!(details instanceof HTMLDetailsElement) || !details.matches('.bus-card-details')) return;
  const card = details.closest('.bus-card');
  if (details.open) {
    document.querySelectorAll('.bus-card-details[open]').forEach(other => {
      if (other !== details) other.open = false;
    });
  }
  card?.classList.toggle('details-open', details.open);
  details.classList.remove('opens-up');
  if (details.open) {
    if (window.matchMedia('(max-width: 768px)').matches) {
      if (activeMobileDetailsPortal && activeMobileDetailsPortal !== details) restoreMobileDetailsPanel(activeMobileDetailsPortal);
      const panel = details.querySelector('.bus-details-panel');
      if (panel) {
        const placeholder = document.createComment('trip-details-panel');
        panel.before(placeholder);
        document.body.append(panel);
        panel.classList.add('mobile-trip-details-overlay');
        mobileDetailsPortals.set(details, { panel, placeholder });
        activeMobileDetailsPortal = details;
        requestAnimationFrame(() => placeMobileDetailsPanel(details));
      }
    }
    requestAnimationFrame(() => {
      const panel = details.querySelector('.bus-details-panel');
      if (panel && window.innerWidth > 768 && panel.getBoundingClientRect().bottom > window.innerHeight - 16) details.classList.add('opens-up');
    });
  } else restoreMobileDetailsPanel(details);
  document.querySelectorAll('.direction-column').forEach(column => {
    column.classList.toggle('details-open', Boolean(column.querySelector('.bus-card-details[open]')));
  });
}, true);

document.addEventListener('click', event => {
  if (event.target.closest('a, button, summary, input, select, textarea, .bus-details-panel')) return;
  const card = event.target.closest('.bus-card.bus-strip');
  if (!card) return;
  const details = card.querySelector('.bus-card-details');
  if (details) details.open = !details.open;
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

async function parseJsonResponse(res) {
  const raw = await res.text();
  try {
    return JSON.parse(raw);
  } catch (_) {
    throw new Error(res.ok ? 'Server returned an invalid response.' : `Server error (${res.status})`);
  }
}

// Fetch Buses & Summary from PHP/SQLite API
async function fetchBuses(showLoader = true) {
  const requestId = ++latestBusRequest;
  syncPublicUrl();
  document.body.classList.toggle('fares-mode', state.activeTab === 'fares');
  document.body.dataset.publicTab = state.activeTab;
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
    routeExact: state.routeExact,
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
    state.apiOnline = res.headers.get('X-Offline-Cache') !== 'true';
    const data = await parseJsonResponse(res);
    if (requestId !== latestBusRequest) return;
    if (!data.success) {
      throw new Error(data.error || 'Failed to load bus schedules');
    }

    state.lastBusPayload = data;
    renderUpcomingRoutes(data.upcomingByRoute);
    renderTabCounts(data.tabCounts);
    renderNextBus(data.nextBus);
    renderBusContent(data);
    updateNetworkStatus();
  } catch (err) {
    if (requestId !== latestBusRequest) return;
    state.apiOnline = false;
    updateNetworkStatus();
    console.error(err);
    try {
      const snapshot = await readOfflineSnapshot();
      if (requestId !== latestBusRequest) return;
      if (snapshot) {
        const offlineData = makeOfflineBusPayload(snapshot, params);
        state.lastBusPayload = offlineData;
        renderUpcomingRoutes(offlineData.upcomingByRoute);
        renderTabCounts(offlineData.tabCounts);
        renderNextBus(offlineData.nextBus);
        renderBusContent(offlineData);
        updateNetworkStatus();
        return;
      }
    } catch (storageError) { console.warn('Offline snapshot unavailable.', storageError); }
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

// Render Upcoming Bus Cards per Main Route
function renderUpcomingRoutes(upcomingByRoute) {
  const t = UI_TRANSLATIONS[state.lang];
  const slots = [
    { key: 'route03', timeId: 'upRoute03Time', busId: 'upRoute03Bus', descId: 'upRoute03Desc' },
    { key: 'route122', timeId: 'upRoute122Time', busId: 'upRoute122Bus', descId: 'upRoute122Desc' },
    { key: 'expressway', timeId: 'upExTime', busId: 'upExBus', descId: 'upExDesc' },
    { key: 'route69', timeId: 'upR69Time', busId: 'upR69Bus', descId: 'upR69Desc' }
  ];

  slots.forEach(({ key, timeId, busId, descId }) => {
    const entry = upcomingByRoute ? upcomingByRoute[key] : null;
    const busEl = document.getElementById(busId);
    const descEl = document.getElementById(descId);
    if (!entry || !entry.bus) {
      setText(timeId, '--:--');
      if (busEl) {
        busEl.textContent = '—';
        busEl.removeAttribute('title');
      }
      if (descEl) {
        descEl.textContent = t.noBusScheduled;
        descEl.removeAttribute('title');
      }
      return;
    }
    const bus = entry.bus;
    const busName = translateDynamicText(bus.busName || bus.operator || '', state.lang);
    const busNo = bus.busNumber && bus.busNumber !== '-' ? String(bus.busNumber).trim() : '';
    const busLabel = busNo ? `${busName} • ${busNo}` : (busName || '—');
    const dest = translateDynamicText(bus.destination || '', state.lang);
    const svc = translateDynamicText(bus.serviceType || bus.operator || '', state.lang);
    const descLabel = `${dest}${svc ? ` • ${svc}` : ''}`;
    const tomorrowSuffix = entry.isTomorrow ? ` ${t.nextBusTomorrow}` : '';
    setText(timeId, `${bus.time}${tomorrowSuffix}`);
    if (busEl) {
      busEl.textContent = busLabel;
      busEl.title = busLabel;
    }
    if (descEl) {
      descEl.textContent = descLabel;
      descEl.title = descLabel;
    }
  });
}

// Update Badges on Category Tabs
function renderTabCounts(counts) {
  if (!counts) return;
  for (const [key, count] of Object.entries(counts)) {
    document.querySelectorAll(`[data-tab-count="${key}"]`).forEach(badge => { badge.textContent = count; });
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
  const rawBusNo = String(bus.busNumber || '').trim();
  const busNo = (rawBusNo && rawBusNo !== '-') ? ` • ${rawBusNo}` : '';
  const routeBadge = bus.route ? ` (${bus.route})` : '';
  nextBusTimeEl.textContent = `${bus.time} ${nextBusData.isTomorrow ? t.nextBusTomorrow : ''}`.trim();
  nextBusDetailsEl.innerHTML = `<strong>${escapeHtml(dest)}</strong> - ${escapeHtml(busName)}${escapeHtml(busNo)}${escapeHtml(routeBadge)}`;
}

// Render Paginated Bus Content
function renderBusContent(data) {
  const container = document.getElementById('timetableContainer');
  const resultsCountEl = document.getElementById('resultsCount');
  const t = UI_TRANSLATIONS[state.lang];

  if (!container || !data) return;
  if (activeMobileDetailsPortal) restoreMobileDetailsPanel(activeMobileDetailsPortal);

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
              <div class="col-header-text">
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
              <div class="col-header-text">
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
              <div class="col-header-text">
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
              <div class="col-header-text">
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
    const phones = (Array.isArray(bus.bookingPhone) ? bus.bookingPhone : String(bus.bookingPhone).split('|'))
      .map(p => String(p).trim()).filter(Boolean);
    phones.forEach(phone => {
      const dialNumber = phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
      if (!dialNumber) return;
      bookingHtml += `
        <a href="tel:${escapeHtml(dialNumber)}" class="glass-btn glass-btn-success glass-btn-sm" title="${escapeHtml(t.callBtn)}">
          <i class="fas fa-phone-alt"></i> ${escapeHtml(phone)}
        </a>
      `;
    });
  }
  if (bus.bookingLink) {
    let safeHref = '';
    try {
      const rawUrl = String(bus.bookingLink).trim();
      const parsedUrl = new URL(/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
      if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
        safeHref = parsedUrl.href;
      }
    } catch (_) {
      safeHref = '';
    }
    if (safeHref) {
      bookingHtml += `
        <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="glass-btn glass-btn-primary glass-btn-sm" title="Online Seat Booking">
          <i class="fas fa-ticket-alt"></i> ${escapeHtml(t.bookEseatBtn)}
        </a>
      `;
    }
  }

  const directionIcon = bus.direction === 'from_embilipitiya'
    ? `<span title="${escapeHtml(t.dirFrom)}" style="color: #34d399;"><i class="fas fa-arrow-up"></i> ${escapeHtml(t.departureTag)}</span>`
    : `<span title="${escapeHtml(t.dirTo)}" style="color: var(--theme-primary);"><i class="fas fa-arrow-down"></i> ${escapeHtml(t.arrivalTag)}</span>`;

  const destination = translateDynamicText(bus.destination, state.lang);
  const busName = translateDynamicText(bus.busName || 'Service', state.lang);
  const via = translateDynamicText(bus.via, state.lang);
  const notes = translateDynamicText(bus.notes, state.lang);

  const routeText = bus.route || (isEn ? 'Route' : 'මාර්ගය');

  return `
    <article class="bus-card bus-strip" id="card-${bus.id}">
      <div class="strip-time-col">
        <span class="strip-time-caption">${isEn ? 'TIME' : 'වේලාව'}</span>
        <span class="dep-time">${escapeHtml(bus.time)}</span>
        <span class="route-pill" title="${escapeHtml(routeText)}"><i class="fas fa-route" aria-hidden="true"></i><span class="route-pill-text">${escapeHtml(routeText)}</span></span>
      </div>

      <div class="strip-main-col">
        <div class="strip-top-line">
          <span class="bus-destination" title="${escapeHtml(destination)}">${escapeHtml(destination)}</span>
          <span class="strip-dir-tag">${directionIcon}</span>
        </div>
        <div class="strip-meta-line"><i class="fas fa-bus strip-bus-icon" aria-hidden="true"></i><span class="strip-bus-name" title="${escapeHtml(busName)}"><strong>${escapeHtml(busName)}</strong></span></div>
      </div>

      <div class="strip-right-col">
        <div class="badge-group">
          ${operatorBadge}
          ${serviceBadge}
        </div>
        <details class="bus-card-details">
          <summary aria-label="${isEn ? 'Show trip details' : 'ගමන් විස්තර පෙන්වන්න'}"><i class="fas fa-circle-info" aria-hidden="true"></i><span>${isEn ? 'Details' : 'විස්තර'}</span></summary>
          <div class="bus-details-panel">
            <div class="bus-details-heading">
              <span class="bus-details-title"><i class="fas fa-bus" aria-hidden="true"></i>${isEn ? 'Trip details' : 'ගමන් විස්තර'}</span>
              <span class="bus-details-time"><i class="far fa-clock" aria-hidden="true"></i>${escapeHtml(bus.time)} · ${escapeHtml(bus.route || '')}</span>
            </div>
            <div class="bus-details-grid">
              ${bus.busNumber && bus.busNumber !== '-' ? `<span><strong>${isEn ? 'Bus' : 'බස් රථය'}</strong>${escapeHtml(bus.busNumber)}</span>` : ''}
              <span><strong>${isEn ? 'Operator' : 'ධාවකයා'}</strong>${escapeHtml(bus.operator || (isEn ? 'Not listed' : 'සඳහන් නැත'))}</span>
              <span><strong>${isEn ? 'Service' : 'සේවාව'}</strong>${escapeHtml(bus.serviceType || (isEn ? 'Not listed' : 'සඳහන් නැත'))}</span>
              <span><strong>${isEn ? 'Direction' : 'දිශාව'}</strong>${directionIcon}</span>
              ${via ? `<span><strong>${isEn ? 'Via' : 'හරහා'}</strong>${escapeHtml(via)}</span>` : ''}
              ${notes ? `<span class="bus-detail-note"><strong>${isEn ? 'Note' : 'සටහන'}</strong>${escapeHtml(notes)}</span>` : ''}
            </div>
            ${bookingHtml ? `<div class="bus-detail-actions">${bookingHtml}</div>` : ''}
          </div>
        </details>
      </div>
    </article>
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
    state.apiOnline = res.headers.get('X-Offline-Cache') !== 'true';
    const data = await parseJsonResponse(res);
    if (!data.success) throw new Error(data.error || 'Failed to load fares');

    state.lastFaresPayload = data;
    if (!state.faresSearch && state.faresRoute === 'all') renderTabCounts({fares: data.pagination?.total ?? 0});
    populateFaresRouteFilter(data.routes || []);
    renderFaresTable(data);
    updateNetworkStatus();
  } catch (err) {
    state.apiOnline = false;
    updateNetworkStatus();
    console.error(err);
    try {
      const snapshot = await readOfflineSnapshot();
      if (!snapshot) throw err;
      const rows = snapshot.fares.filter(fare => (state.faresRoute === 'all' || fare.route === state.faresRoute) && (!state.faresSearch.trim() || `${fare.route} ${fare.segment} ${fare.type} ${fare.searchEn || ""}`.toLocaleLowerCase().includes(state.faresSearch.trim().toLocaleLowerCase())));
      const page = Math.min(state.faresPage, Math.max(1, Math.ceil(rows.length / state.faresPerPage)));
      const items = rows.slice((page - 1) * state.faresPerPage, page * state.faresPerPage);
      state.lastFaresPayload = { items, pagination: { page, limit: state.faresPerPage, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / state.faresPerPage)) } };
      renderTabCounts({fares: snapshot.fares.length});
      populateFaresRouteFilter([...new Set(snapshot.fares.map(fare => fare.route))]);
      renderFaresTable(state.lastFaresPayload);
      state.calculatorFares = snapshot.fares;
      initFareCalculator();
      restoreSnapshotStatus();
    } catch (storageError) {
      tableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2rem; color:#f87171;">${escapeHtml(err.message)}</td></tr>`;
      if (pagEl) pagEl.innerHTML = '';
    }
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
    state.apiOnline = res.headers.get('X-Offline-Cache') !== 'true';
    const data = await parseJsonResponse(res);
    if (data.success && Array.isArray(data.items)) {
      state.calculatorFares = data.items;
      initFareCalculator();
    }
    updateNetworkStatus();
  } catch (err) {
    state.apiOnline = false;
    updateNetworkStatus();
    console.warn('Could not load calculator fares:', err);
    try { const snapshot = await readOfflineSnapshot(); if (snapshot?.fares) { state.calculatorFares = snapshot.fares; initFareCalculator(); } } catch {}
  }
}

function renderComparisonFares() {
  const fares = state.calculatorFares;
  const fare = (route, segment, type) => fares.find(row => row.route === route && row.segment === segment && row.type === type);
  const colombo = 'කොළඹ - ඇඹිලිපිටිය';
  const values = {
    route03NormalVal: fare('3-1', colombo, 'Normal'), route03SemiVal: fare('3-1', colombo, 'Semi-Luxury'),
    route122NormalVal: fare('122/210', colombo, 'Normal'), route122SemiVal: fare('122/210', colombo, 'Semi-Luxury'),
    expresswayMakumburaVal: fare('EX', 'ඇඹිලිපිටිය - මාකුඹුර (අධිවේගී)', 'Expressway'),
    expresswayColomboVal: fare('EX', 'ඇඹිලිපිටිය - කොළඹ (අධිවේගී)', 'Expressway')
  };
  const format = row => row && Number.isFinite(Number(row.fare)) ? `Rs. ${Number(row.fare).toLocaleString('en-LK', {maximumFractionDigits:2})}` : '—';
  Object.entries(values).forEach(([id,row]) => setText(id,format(row)));
  setText('compareMini03',format(values.route03NormalVal));
  setText('compareMini122',format(values.route122NormalVal));
  setText('compareMiniEX',format(values.expresswayColomboVal));
}

function initFareCalculator() {
  renderComparisonFares();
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
    if (normalFareEl) normalFareEl.textContent = '—';
    if (semiFareEl) semiFareEl.textContent = '—';
    if (acFareEl) acFareEl.textContent = '—';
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
window.toggleLanguage = function() {
  setLanguage(state.lang === 'si' ? 'en' : 'si', true);
};

window.setLanguage = function(lang, showNotification = true) {
  state.lang = lang;
  localStorage.setItem('embilipitiya_lang', lang);
  document.documentElement.setAttribute('lang', lang);

  const sbCode = document.getElementById('sidebarLangCode');
  const sbLabel = document.getElementById('sbLangLabel');
  if (sbCode) sbCode.textContent = lang === 'si' ? 'EN' : 'සිං';
  if (sbLabel) sbLabel.textContent = lang === 'si' ? 'English' : 'සිංහල';
  const themeBtn = document.getElementById('themeToggleBtn');
  themeBtn?.setAttribute('aria-label', lang === 'en'
    ? `Switch to ${state.theme === 'light' ? 'dark' : 'light'} theme`
    : `${state.theme === 'light' ? 'අඳුරු' : 'ආලෝක'} තේමාවට මාරු කරන්න`);

  applyLanguageUI();

  if (state.lastBusPayload) {
    renderUpcomingRoutes(state.lastBusPayload.upcomingByRoute);
    renderNextBus(state.lastBusPayload.nextBus);
    renderBusContent(state.lastBusPayload);
  }
  if (state.lastFaresPayload) {
    populateFaresRouteFilter(state.lastFaresPayload.routes || []);
    renderFaresTable(state.lastFaresPayload);
  }
  initFareCalculator();
  updateActiveFilterBadge();
  updateNetworkStatus();

  if (showNotification) {
    showToast(lang === 'si' ? 'භාෂාව සිංහලට මාරු කරන ලදී' : 'Language switched to English', 'success');
  }
};

function applyLanguageUI() {
  const t = UI_TRANSLATIONS[state.lang];

  setText('brandTitle', t.appTitle);
  setText('brandSubtitleFull', t.appSubtitle);
  setText('brandSubtitleMobile', state.lang === 'si' ? 'ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ' : 'Embilipitiya Central Bus Station');
  setText('sidebarBrandTitle', t.appTitle);
  setText('sidebarBrandSubtitleText', state.lang === 'si' ? 'ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ' : 'Embilipitiya Central Bus Station');
  setText('installAppBtnText', t.installAppBtn);
  setText('staffLoginBtnText', t.staffLoginBtn);
  setText('adminPanelBtnText', t.adminPanelBtn);
  setText('logoutBtnText', t.logoutBtn);
  setText('sbAllLabel', t.tabAll);
  setText('sbFaresLabel', t.tabFares);
  setText('sbBookingLabel', t.tabBooking);
  setText('sbDarkModeLabel', state.lang === 'si' ? 'ආලෝක/අඳුරු' : 'Dark/Light');
  setText('sbPrintLabel', t.printBtn);
  setText('passengerViewBadgeText', t.passengerViewNotice);
  setText('perPageLabelText', t.perPageLabel);

  // Reserved Side Ad Slots
  setText('adLeftTitle', t.adSpaceTitle);
  setText('adLeftSub', `${t.adSpaceSub} (160×600)`);
  setText('adRightTitle', t.adSpaceTitle);
  setText('adRightSub', `${t.adSpaceSub} (160×600)`);

  // Upcoming Main Route Cards
  setText('upRoute03Title', t.upRoute03);
  setText('upRoute122Title', t.upRoute122);
  setText('upExTitle', t.upEx);
  setText('upRoute69Title', t.upRoute69);
  setText('upNextTag1', t.upNextTag);
  setText('upNextTag2', t.upNextTag);
  setText('upNextTag3', t.upNextTag);
  setText('upNextTag4', t.upNextTag);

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

  setText('expresswayDistLabel', t.distLabel);
  setText('expresswayDistVal', t.approxDistExpressway);
  setText('expresswayAccessLabel', t.accessLabel);
  setText('expresswayTimeLabel', t.timeLabel);
  setText('expresswayAccessVal', t.accessExpressway);
  setText('expresswayTimeVal', t.approxTimeExpressway);
  setText('expresswayMakumburaLabel', t.makumburaFareLabel);
  setText('expresswayColomboLabel', t.colomboFareLabel);

  setText('noticeText', t.noticeText, true);
  setText('nextBusLabelText', t.nextBusLabel);

  // Route Type Tabs
  setText('tabRoute03Text', t.tabRoute03);
  setText('tabRoute122Text', t.tabRoute122);
  setText('tabExpresswayText', t.tabExpressway);
  setText('tabRoute69Text', t.tabRoute69);
  setText('tabSouthernText', t.tabSouthern);
  setText('tabUvaText', t.tabUva);
  setText('tabOtherText', t.tabOther);

  // Search & Filter
  const sInput = document.getElementById('searchInput');
  if (sInput) sInput.placeholder = t.searchPlaceholder;
  setText('filtersBtnText', t.filtersBtnText);
  setText('filterModalTitle', `<i class="fas fa-sliders-h"></i> ${escapeHtml(t.filterModalTitle)}`, true);
  setText('applyFiltersBtnText', t.applyFiltersBtn);
  setText('quickTimeLabel', `<i class="far fa-clock"></i> ${escapeHtml(t.quickTimeLabel)}`, true);
  setText('chipMorningText', t.chipMorning);
  setText('chipAfternoonText', t.chipAfternoon);
  setText('chipEveningText', t.chipEvening);
  setText('chipNightText', t.chipNight);

  setText('mobAllText', state.lang === 'en' ? 'Buses' : 'බස් රථ');
  setText('mob03Text', t.mob03);
  setText('mob122Text', t.mob122);
  setText('mobExText', t.mobEx);
  setText('mobFaresText', t.mobFares);
  setText('mobSearchText', t.mobSearch);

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
    { value: 'upcoming', label: state.lang === 'en' ? 'Next scheduled first' : 'මීළඟ නියමිත ගමන් පළමුව' },
    { value: 'destination', label: t.sortByDestination },
    { value: 'route', label: t.sortByRoute }
  ]);

  // Fares Section
  setText('faresSectionTitleText', t.faresTitle);
  const fInput = document.getElementById('faresSearchInput');
  if (fInput) fInput.placeholder = t.faresSearchPlaceholder;
  setText('faresPerPageLabel', state.lang === 'en' ? 'Rows per page' : 'පිටුවකට පේළි');
  document.getElementById('faresPerPageSelect')?.setAttribute('aria-label', state.lang === 'en' ? 'Fare rows per page' : 'පිටුවකට ගාස්තු පේළි');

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

// Fixed Solid Purple Theme (Light & Dark Mode Only)
function applyAccentColor() {
  state.accent = 'purple';
  document.documentElement.setAttribute('data-accent', 'purple');
}

// Dark / Light Theme Switching
function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  state.theme = normalized;
  document.documentElement.setAttribute('data-theme', normalized);
  localStorage.setItem('theme', normalized);

  const meta = document.getElementById('themeColorMeta');
  if (meta) {
    meta.setAttribute('content', normalized === 'light' ? '#7c3aed' : '#4c1d95');
  }

  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) {
    themeBtn.setAttribute('aria-label', state.lang === 'en'
      ? `Switch to ${normalized === 'light' ? 'dark' : 'light'} theme`
      : `${normalized === 'light' ? 'අඳුරු' : 'ආලෝක'} තේමාවට මාරු කරන්න`);
    const icon = themeBtn.querySelector('i');
    if (icon) {
      icon.className = normalized === 'light' ? 'fas fa-moon' : 'fas fa-sun';
    }
  }
}

window.toggleTheme = function() {
  const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  const msg = state.lang === 'si'
    ? (nextTheme === 'light' ? 'දම් ආලෝක තේමාව (Light Mode)' : 'දම් අඳුරු තේමාව (Dark Mode)')
    : (nextTheme === 'light' ? 'Purple Light Mode enabled' : 'Purple Dark Mode enabled');
  showToast(msg, 'info');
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
  if (document.getElementById('applyFiltersBtn') && document.getElementById('filterModal')?.classList.contains('active')) {
    document.getElementById('searchInput').value = '';
    document.getElementById('filterRouteExact').value = '';
    document.querySelectorAll('.time-chip-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('directionFilterSelect').value = 'all';
    document.getElementById('serviceFilterSelect').value = 'all';
    document.getElementById('operatorFilterSelect').value = 'all';
    document.getElementById('sortSelect').value = 'time';
    syncFilterDraft();
    return;
  }
  state.searchQuery = '';
  state.routeExact = '';
  state.directionFilter = 'all';
  state.serviceFilter = 'all';
  state.operatorFilter = 'all';
  state.sortBy = 'time';
  state.gridPage = 1;
  state.depPage = 1;
  state.arrPage = 1;

  const sInput = document.getElementById('searchInput');
  if (sInput) sInput.value = '';
  document.querySelectorAll('.time-chip-btn').forEach(btn => btn.classList.remove('active'));
  const dSelect = document.getElementById('directionFilterSelect');
  if (dSelect) dSelect.value = 'all';
  const sSelect = document.getElementById('serviceFilterSelect');
  if (sSelect) sSelect.value = 'all';
  const oSelect = document.getElementById('operatorFilterSelect');
  if (oSelect) oSelect.value = 'all';
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) sortSelect.value = 'time';

  updateActiveFilterBadge();
  fetchBuses(false);
  showToast(t.toastFiltersReset, 'info');
};

// Small-Buttoned Sidebar Toggle (Mobile Drawer)
window.toggleSidebar = function(force) {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (!sidebar) return;
  const open = typeof force === 'boolean' ? force : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  if (backdrop) backdrop.classList.toggle('active', open);
};

// Filter Popup Modal Controls
window.openFilterModal = function() {
  document.getElementById('filterRouteExact').value = state.routeExact;
  syncFilterDraft();
  document.getElementById('filterModal')?.classList.add('active');
  const initial = document.querySelector('#filterModal .themed-select-trigger[data-dialog-initial-focus]');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (document.getElementById('filterModal')?.classList.contains('active')) initial?.focus({ preventScroll: true });
  }));
};

window.closeFilterModal = function() {
  document.getElementById('filterModal')?.classList.remove('active');
};

function updateActiveFilterBadge() {
  const quickDirection = document.getElementById('quickDirection');
  if (quickDirection) quickDirection.value = state.directionFilter;
  let count = 0;
  if (state.routeExact) count++;
  const routeChip = document.getElementById('selectedRouteFilter');
  if (routeChip) {
    routeChip.hidden = !state.routeExact;
    document.getElementById('selectedRouteText').textContent = `${state.lang === 'en' ? 'Route' : 'මාර්ගය'} ${state.routeExact}`;
    document.getElementById('clearSelectedRoute').setAttribute('aria-label', state.lang === 'en' ? 'Clear selected route' : 'තෝරාගත් මාර්ගය ඉවත් කරන්න');
  }
  if (state.directionFilter !== 'all') count++;
  if (state.serviceFilter !== 'all') count++;
  if (state.operatorFilter !== 'all') count++;
  if (state.sortBy !== 'time') count++;
  const q = state.searchQuery.trim().toLowerCase();
  if (['morning', 'afternoon', 'evening', 'night'].includes(q)) count++;

  const badge = document.getElementById('activeFilterCount');
  if (badge) {
    badge.textContent = String(count);
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  }

  const quickClearBtn = document.getElementById('quickClearBtn');
  if (quickClearBtn) {
    quickClearBtn.style.display = (count > 0 || state.searchQuery.trim() !== '') ? 'inline-flex' : 'none';
  }
}

// Expand or collapse the Colombo route comparison details.
window.toggleComparisonBanner = function(event) {
  event?.stopPropagation?.();
  const banner = document.getElementById('routeComparisonBanner');
  const body = document.getElementById('comparisonBody');
  const button = document.getElementById('compToggleBtn');
  const label = document.getElementById('compToggleText');
  const icon = document.getElementById('compToggleIcon');
  if (!banner || !body) return;

  const collapsed = banner.classList.toggle('is-collapsed');
  body.hidden = collapsed;
  button?.setAttribute('aria-expanded', String(!collapsed));
  if (label) {
    label.dataset.copy = collapsed ? 'compare' : 'hideComparison';
    label.textContent = state.lang === 'en'
      ? (collapsed ? 'Compare' : 'Hide')
      : (collapsed ? 'සසඳන්න' : 'හකුළන්න');
  }
  if (icon) icon.className = collapsed ? 'fas fa-chevron-down' : 'fas fa-chevron-up';
};

function syncTabButtonsActive() {
  document.querySelectorAll('.glass-tab-btn[data-tab]').forEach(btn => {
    const selected = btn.getAttribute('data-tab') === state.activeTab;
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-pressed', String(selected));
  });
  document.querySelectorAll('.sidebar-btn[data-sidebar-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-sidebar-tab') === state.activeTab);
  });
}

// Logo Home Action: Restore clean Home Page in web & mobile view
window.goHome = function() {
  document.body.classList.remove('desktop-compare', 'mobile-buses', 'mobile-compare');
  const compBanner = document.getElementById('routeComparisonBanner');
  if (compBanner && !compBanner.classList.contains('is-collapsed') && typeof window.toggleComparisonBanner === 'function') {
    window.toggleComparisonBanner();
  }

  state.searchQuery = '';
  state.routeExact = '';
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
  document.querySelectorAll('.time-chip-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('[data-direction]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.direction === 'all'));
  });

  if (window.innerWidth <= 768 && typeof window.setMobileHome === 'function') {
    window.setMobileHome(true);
  }

  quickSelectTab('all');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// Quick Select Category Tab (from sidebar, upcoming route cards, or mobile bottom bar)
window.quickSelectTab = function(tabName, routeExact = '') {
  document.body.classList.remove('desktop-compare');
  state.activeTab = tabName || 'all';
  document.body.dataset.publicTab = state.activeTab;
  state.routeExact = routeExact;
  updateActiveFilterBadge();
  state.gridPage = 1;
  state.depPage = 1;
  state.arrPage = 1;

  syncTabButtonsActive();
  syncMobileNavActive();
  window.syncPublicSinglishPlacement?.();

  if (window.innerWidth <= 768) {
    toggleSidebar(false);
  }

  fetchBuses(true);
};

window.mobileNavSelect = function(tabName) {
  document.body.classList.remove('mobile-buses', 'mobile-compare');
  quickSelectTab(tabName);
  const target = tabName === 'fares'
    ? document.getElementById('faresSection')
    : document.getElementById('timetableHeaderBar');
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.focusMobileSearch = function() {
  if (state.activeTab === 'fares') {
    const fInput = document.getElementById('faresSearchInput');
    const fareList = document.getElementById('fareListDisclosure');
    if (fareList) fareList.open = true;
    if (fInput) {
      fInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => fInput.focus(), 300);
    }
    return;
  }
  const sInput = document.getElementById('searchInput');
  if (sInput) {
    sInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => sInput.focus(), 300);
  }
};

function syncMobileNavActive() {
  document.querySelectorAll('.mob-nav-btn[data-mob-tab]').forEach(btn => {
    const tab = btn.getAttribute('data-mob-tab');
    const isDashboardTab = tab === 'buses' || tab === 'compare';
    const activeDashboardTab = document.body.classList.contains(`mobile-${tab}`);
    btn.classList.toggle('active', isDashboardTab ? activeDashboardTab : tab === state.activeTab);
  });
}

// Quick Time Search Chip Toggle
window.applyQuickSearch = function(term) {
  if (document.getElementById('filterModal')?.classList.contains('active')) {
    const input = document.getElementById('searchInput');
    const current = input?.value.trim().toLowerCase() || '';
    if (input) input.value = current === term.toLowerCase() ? '' : term;
    syncTimeChipButtons();
    syncFilterDraft();
    return;
  }
  const sInput = document.getElementById('searchInput');
  const isSame = state.searchQuery.trim().toLowerCase() === term.toLowerCase();
  const nextVal = isSame ? '' : term;

  if (state.activeTab === 'fares') {
    quickSelectTab('all');
  }

  state.searchQuery = nextVal;
  state.gridPage = 1;
  state.depPage = 1;
  state.arrPage = 1;
  if (sInput) sInput.value = nextVal;

  syncTimeChipButtons();
  updateActiveFilterBadge();
  fetchBuses(false);
};

function syncTimeChipButtons() {
  const q = (document.getElementById('filterModal')?.classList.contains('active')
    ? document.getElementById('searchInput')?.value
    : state.searchQuery || '').trim().toLowerCase();
  document.querySelectorAll('.time-chip-btn').forEach(btn => {
    const onClickAttr = btn.getAttribute('onclick') || '';
    const m = onClickAttr.match(/applyQuickSearch\('([^']+)'\)/);
    btn.classList.toggle('active', Boolean(m && m[1] === q));
  });
}

function updateNetworkStatus() {
  const pill = document.getElementById('networkStatusPill');
  const txt = document.getElementById('networkStatusText');
  if (!pill || !txt) return;
  const online = navigator.onLine !== false && state.apiOnline !== false;
  pill.classList.toggle('is-offline', !online);
  txt.textContent = online ? (state.lang === 'en' ? 'Online' : 'මාර්ගගත') : (navigator.onLine && state.lang === 'en' ? 'Using saved data' : navigator.onLine ? 'සුරැකි දත්ත භාවිතය' : state.lang === 'en' ? 'Offline' : 'මාර්ගයෙන් බැහැර');
  restoreSnapshotStatus();
}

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
      quickSelectTab(tab.getAttribute('data-tab'));
    });
  });

  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.gridPage = 1;
      state.depPage = 1;
      state.arrPage = 1;
      syncTimeChipButtons();
      updateActiveFilterBadge();
      clearTimeout(busSearchTimer);
      busSearchTimer = setTimeout(() => fetchBuses(false), 250);
    });
  }

  const filterModal = document.getElementById('filterModal');
  if (filterModal) {
    filterModal.addEventListener('click', (e) => {
      if (e.target === filterModal) closeFilterModal();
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
      syncFilterDraft();
    });
  }

  const srvSelect = document.getElementById('serviceFilterSelect');
  if (srvSelect) {
    srvSelect.addEventListener('change', (e) => {
      syncFilterDraft();
    });
  }

  const oprSelect = document.getElementById('operatorFilterSelect');
  if (oprSelect) {
    oprSelect.addEventListener('change', (e) => {
      syncFilterDraft();
    });
  }

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      syncFilterDraft();
    });
  }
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

function setInstallAvailable(available) {
  const button = document.getElementById('installAppBtn');
  const promo = document.getElementById('installPromo');
  if (button) button.style.display = available ? 'inline-flex' : 'none';
  if (promo) promo.hidden = !available;
}

function initPWA() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((registration) => {
        const promptUpdate = () => {
          const prompt = document.getElementById('appUpdatePrompt');
          if (!prompt) return;
          prompt.hidden = false;
          prompt.querySelector('[data-update-apply]')?.addEventListener('click', () => registration.waiting?.postMessage({ type: 'SKIP_WAITING' }), { once: true });
          prompt.querySelector('[data-update-dismiss]')?.addEventListener('click', () => { prompt.hidden = true; }, { once: true });
        };
        if (registration.waiting && navigator.serviceWorker.controller) promptUpdate();
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) promptUpdate();
          });
        });
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });
      }).catch((err) => {
        console.warn('[PWA] Service Worker registration failed:', err);
      });
    });
  }

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (isIOS && !standalone) setInstallAvailable(true);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    setInstallAvailable(true);
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    setInstallAvailable(false);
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
      setInstallAvailable(false);
    });
  } else {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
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

// ==========================================================================
// Desktop-Only Singlish-to-Sinhala Keyboard (Embedded Right-Aligned in Search Bar)
// ==========================================================================
function bindSinglishSearchInputSync(inputEl) {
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

  function syncDesktopSinglish() {
    const mainWrapper = document.getElementById('searchInputWrapper');
    const faresWrapper = document.getElementById('faresSearchInput')?.closest('.search-input-wrapper');

    if (!isDesktop()) {
      mainWrapper?.classList.remove('has-singlish-toggle');
      faresWrapper?.classList.remove('has-singlish-toggle');
      if (window.singlishToSinhala && typeof window.singlishToSinhala.disable === 'function' && window.singlishToSinhala.isEnabled()) {
        window.singlishToSinhala.disable();
      }
      return;
    }

    if (!window.singlishToSinhala && typeof window.SinglishToSinhala === 'function') {
      window.singlishToSinhala = window.SinglishToSinhala({
        autoAddToggle: true,
        togglePosition: 'bottom-right',
        startEnabled: localStorage.getItem('sinhalaInputEnabled') === 'true'
      });
    }

    const toggleEl = document.getElementById('sinhala-toggle-container');
    const isFaresSearch = state.activeTab === 'fares';
    const wrapper = isFaresSearch ? faresWrapper : mainWrapper;
    const embedSlot = document.getElementById(isFaresSearch ? 'faresSinglishSearchEmbed' : 'singlishSearchEmbed');
    if (toggleEl && embedSlot && wrapper) {
      if (toggleEl.parentElement !== embedSlot) {
        embedSlot.appendChild(toggleEl);
      }
      mainWrapper?.classList.toggle('has-singlish-toggle', !isFaresSearch);
      faresWrapper?.classList.toggle('has-singlish-toggle', isFaresSearch);
    }

    bindSinglishSearchInputSync(document.getElementById('searchInput'));
    bindSinglishSearchInputSync(document.getElementById('faresSearchInput'));
  }

  window.syncPublicSinglishPlacement = syncDesktopSinglish;
  syncDesktopSinglish();
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(syncDesktopSinglish, 150);
  });
}
