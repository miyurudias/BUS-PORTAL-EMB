/* Passenger discovery and trip tools. Existing APIs remain the source of timetable data. */
(() => {
  if (!document.body.classList.contains('passenger-portal')) return;
  const copy = {
    en: {heroEyebrow:'EMB BUSES · EMBILIPITIYA', heroTitle:'PLAN YOUR JOURNEY WITH EMB BUSES', heroDescription:'Bus schedules, fares and journey information from Embilipitiya Central Bus Station.', quickActions:'Quick actions', fareList:'Full fare list', installTitle:'EMB BUSES app', installDescription:'Keep journey information close at hand.', install:'Install app', allDirections:'All', departures:'Departures', towards:'To Embilipitiya', buses:'Buses', fares:'Fares', compare:'Compare', hideComparison:'Hide', booking:'Booking', home:'Home', scheduledTrip:'SCHEDULED TRIP', tripDetails:'Trip details', share:'Share trip', recent:'Recent searches', clearRecent:'Clear recent searches', removeSaved:'Remove saved item', favourites:'Saved trips', savedRoutes:'Saved routes', saveRoute:'Save route', routeSaved:'Route saved', save:'Save trip', saved:'Saved', removed:'Removed from saved trips', copied:'Trip link copied', unavailable:'Sharing is unavailable on this device', noLonger:'This trip is no longer available.'},
    si: {heroEyebrow:'EMB BUSES · ඇඹිලිපිටිය', heroTitle:'EMB BUSES සමඟ ඔබේ ගමන සැලසුම් කරන්න', heroDescription:'ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළේ කාලසටහන්, ගාස්තු සහ ගමන් විස්තර.', quickActions:'ඉක්මන් සේවා', fareList:'සම්පූර්ණ ගාස්තු ලැයිස්තුව', installTitle:'EMB BUSES ඇප් එක', installDescription:'ඔබේ ගමන් තොරතුරු පහසුවෙන් ලබාගන්න.', install:'ස්ථාපනය කරන්න', allDirections:'සියල්ල', departures:'පිටත්වීම්', towards:'ඇඹිලිපිටියට', buses:'බස් රථ', fares:'ගාස්තු', compare:'සසඳන්න', hideComparison:'හකුළන්න', booking:'වෙන්කිරීම්', home:'මුල් පිටුව', scheduledTrip:'නියමිත ගමන', tripDetails:'ගමන් විස්තර', share:'බෙදාගන්න', recent:'මෑත සෙවීම්', clearRecent:'මෑත සෙවීම් ඉවත් කරන්න', removeSaved:'සුරැකි අයිතමය ඉවත් කරන්න', favourites:'සුරැකි ගමන්', savedRoutes:'සුරැකි මාර්ග', saveRoute:'මාර්ගය සුරකින්න', routeSaved:'මාර්ගය සුරකින ලදී', save:'ගමන සුරකින්න', saved:'සුරකින ලදී', removed:'සුරැකි ගමන ඉවත් කරන ලදී', copied:'ගමන් සබැඳිය පිටපත් කළා', unavailable:'මෙම උපාංගයේ බෙදාගැනීම කළ නොහැක', noLonger:'මෙම ගමන තවදුරටත් නොමැත.'}
  };
  const tr = () => copy[document.documentElement.lang === 'en' ? 'en' : 'si'];
  const read = key => { try { const data = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(data) ? data : []; } catch { return []; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const recentKey = 'emb_recent_searches_v1', favouriteKey = 'emb_saved_trips_v1', routeKey = 'emb_saved_routes_v1';
  let selectedTrip = null, opener = null, pendingTrip = new URLSearchParams(location.search).get('trip');
  const dialog = document.getElementById('tripDialog');
  const mobileLayout = window.matchMedia('(max-width:768px)');
  const fareListDisclosure = document.getElementById('fareListDisclosure');
  fareListDisclosure.open = !mobileLayout.matches;
  mobileLayout.addEventListener('change', event => { fareListDisclosure.open = !event.matches; });
  const search = document.getElementById('searchInput');
  let fareListBeforePrint;
  window.addEventListener('beforeprint', () => { const list = document.getElementById('fareListDisclosure'); fareListBeforePrint = list.open; list.open = true; });
  window.addEventListener('afterprint', () => { if (fareListBeforePrint !== undefined) document.getElementById('fareListDisclosure').open = fareListBeforePrint; });
  const networkPill = document.getElementById('networkStatusPill');
  const offlineBanner = document.getElementById('offlineBanner');
  const syncOfflineBanner = () => {
    offlineBanner.hidden = !networkPill.classList.contains('is-offline');
    document.getElementById('offlineBannerText').textContent = document.getElementById('networkStatusText').textContent;
  };
  new MutationObserver(syncOfflineBanner).observe(networkPill,{attributes:true,attributeFilter:['class'],childList:true,subtree:true,characterData:true});
  syncOfflineBanner();

  function translate() {
    document.querySelectorAll('[data-copy]').forEach(el => { const value = tr()[el.dataset.copy]; if (value) el.textContent = value; });
    document.querySelector('#tripDialog .trip-dialog-close').setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Close trip details' : 'ගමන් විස්තර වසන්න');
    document.getElementById('nextBusLabelText').textContent = document.documentElement.lang === 'en' ? 'Next scheduled departure' : 'මීළඟ නියමිත පිටත්වීම';
    renderSaved(); updateFavourite(); syncDirectionButtons(); updateCollapseLabel();
  }
  function mobileHome(on) {
    document.body.classList.toggle('mobile-home', on);
    if (on) document.body.classList.remove('mobile-buses', 'mobile-compare');
    document.querySelector('[data-home-nav]')?.classList.toggle('active', on);
    if (on) document.querySelectorAll('.mob-nav-btn[data-mob-tab]').forEach(button => button.classList.remove('active'));
  }
  window.setMobileHome = mobileHome;
  const defaultMobileNavSelect = window.mobileNavSelect;
  window.mobileNavSelect = function(tabName) {
    if (tabName === 'buses' || tabName === 'compare') {
      mobileHome(false);
      quickSelectTab('all');
      document.querySelectorAll('.mobile-bottom-nav [data-mob-tab]').forEach(button => button.classList.toggle('active', button.dataset.mobTab === 'buses'));
      document.querySelector('[data-home-nav]')?.classList.remove('active');
      if (tabName === 'compare') { document.body.classList.add('mobile-compare'); document.getElementById('routeComparisonBanner').scrollIntoView({behavior:'smooth',block:'start'}); }
      else window.scrollTo({top:0,behavior:'smooth'});
      return;
    }
    mobileHome(false);
    defaultMobileNavSelect(tabName);
  };
  function syncDirectionButtons() {
    document.querySelectorAll('[data-direction]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.direction === state.directionFilter)));
  }
  document.querySelectorAll('[data-direction]').forEach(button => button.addEventListener('click',() => {
    state.directionFilter = button.dataset.direction;
    document.getElementById('directionFilterSelect').value = state.directionFilter;
    state.gridPage = state.depPage = state.arrPage = 1;
    updateActiveFilterBadge(); syncDirectionButtons(); fetchBuses(false);
  }));
  document.getElementById('clearSelectedRoute').addEventListener('click', () => { state.routeExact = ''; state.gridPage = state.depPage = state.arrPage = 1; updateActiveFilterBadge(); fetchBuses(false); });
  document.getElementById('applyFiltersBtn').addEventListener('click', () => queueMicrotask(syncDirectionButtons));
  document.querySelectorAll('[onclick="resetFilters()"], #quickClearBtn').forEach(button => button.addEventListener('click',() => queueMicrotask(syncDirectionButtons)));
  function showSearch(term) {
    if (mobileLayout.matches) toggleSidebar(false);
    mobileHome(false);
    if (state.activeTab !== 'all') quickSelectTab('all');
    search.value = term; search.dispatchEvent(new Event('input', {bubbles:true}));
    document.getElementById('timetableHeaderBar').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function remember() {
    const term = search.value.trim();
    if (term.length < 2) return;
    write(recentKey, [term, ...read(recentKey).filter(v => typeof v === 'string' && v.toLocaleLowerCase() !== term.toLocaleLowerCase())].slice(0,5));
    renderSaved();
  }
  function renderSaved() {
    const target = document.getElementById('savedJourneys');
    const recent = read(recentKey).filter(x => typeof x === 'string');
    const favourites = read(favouriteKey).filter(x => x && x.id && x.label);
    const routes = read(routeKey).filter(x => x && x.route && x.label);
    const openGroups = new Set([...target.querySelectorAll('details[open]')].map(el => el.dataset.group));
    target.replaceChildren(); target.hidden = !recent.length && !favourites.length && !routes.length;
    const group = (key, title, items, handler, remove) => {
      if (!items.length) return;
      const block = document.createElement('details'), heading = document.createElement('summary'), list = document.createElement('div');
      block.dataset.group = key; block.open = openGroups.has(key); heading.textContent = title;
      const count = document.createElement('span'); count.className = 'saved-count'; count.textContent = items.length; heading.append(count);
      list.className = 'saved-journey-list';
      items.forEach(item => {
        const entry = document.createElement('div'); entry.className = 'saved-journey-item';
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = typeof item === 'string' ? item : item.id && item.destination ? `${item.time} · ${translateDynamicText(item.destination, state.lang)} · ${item.route}` : item.route ? `${state.lang === 'en' ? 'Route' : 'මාර්ගය'} ${item.route}` : item.label;
        button.title = button.textContent; button.addEventListener('click', () => handler(item)); entry.append(button);
        if (remove) {
          const removeButton = document.createElement('button'); removeButton.type = 'button'; removeButton.className = 'saved-remove'; removeButton.textContent = '×';
          removeButton.setAttribute('aria-label', `${tr().removeSaved}: ${button.textContent}`);
          removeButton.addEventListener('click', () => { remove(item); renderSaved(); document.getElementById('savedJourneys')?.focus(); });
          entry.append(removeButton);
        }
        list.append(entry);
      });
      block.append(heading,list); target.append(block);
    };
    group('recent',tr().recent,recent,showSearch);
    if (recent.length) {
      const clear = document.createElement('button'); clear.type = 'button'; clear.className = 'clear-recent'; clear.textContent = tr().clearRecent;
      clear.addEventListener('click', () => { write(recentKey,[]); renderSaved(); });
      target.firstElementChild.append(clear);
    }
    group('trips',tr().favourites,favourites,item => { if (mobileLayout.matches) toggleSidebar(false); mobileHome(false); openTripById(item.id); }, item => write(favouriteKey, read(favouriteKey).filter(x => String(x.id) !== String(item.id))));
    group('routes',tr().savedRoutes,routes,item => {
      if (mobileLayout.matches) toggleSidebar(false);
      mobileHome(false);
      state.searchQuery = ''; search.value = '';
      state.directionFilter = state.serviceFilter = state.operatorFilter = 'all'; state.sortBy = 'time';
      for (const id of ['directionFilterSelect','serviceFilterSelect','operatorFilterSelect']) document.getElementById(id).value = 'all';
      document.getElementById('sortSelect').value = 'time'; syncDirectionButtons();
      quickSelectTab('all', item.route);
      document.getElementById('timetableHeaderBar').scrollIntoView({behavior:'smooth',block:'start'});
    }, item => write(routeKey, read(routeKey).filter(x => x.route !== item.route)));
  }
  function payloadBuses() {
    const p = state.lastBusPayload || {};
    return [...(p.items || []), ...(p.departures?.items || []), ...(p.arrivals?.items || [])];
  }
  function openTrip(bus, card) {
    const details = card.querySelector('.bus-details-panel');
    if (!details) return;
    selectedTrip = bus; opener = document.activeElement;
    const content = document.getElementById('tripDialogContent');
    content.replaceChildren();
    const destination = document.createElement('h3'); destination.textContent = translateDynamicText(bus.destination, state.lang);
    const info = details.cloneNode(true); info.removeAttribute('style');
    content.append(destination,info); updateFavourite();
    if (!dialog.open) dialog.showModal();
  }
  async function openTripById(id) {
    let bus;
    try {
      let response = await fetch(`api/buses.php?uid=${encodeURIComponent(id)}`, {cache:'no-store'});
      if (!response.ok && /^\d+$/.test(String(id))) response = await fetch(`api/buses.php?id=${encodeURIComponent(id)}`, {cache:'no-store'});
      if (response.status === 404) { showToast(tr().noLonger,'info'); return; }
      if (!response.ok) throw new Error('Trip unavailable');
      const result = await response.json(); bus = result.bus;
    } catch {
      try { bus = (await readOfflineSnapshot())?.buses.find(item => String(item.uid) === String(id) || String(item.id) === String(id)); } catch {}
    }
    if (!bus) { showToast(tr().noLonger,'info'); return; }
    const wrapper = document.createElement('div'); wrapper.innerHTML = renderBusCard(bus);
    openTrip(bus, wrapper.firstElementChild);
  }
  function updateFavourite() {
    const button = document.getElementById('tripFavourite');
    const saved = selectedTrip && read(favouriteKey).some(x => String(x.id) === String(selectedTrip.uid || selectedTrip.id));
    button.querySelector('span').textContent = saved ? tr().saved : tr().save;
    button.setAttribute('aria-pressed', String(Boolean(saved)));
    button.querySelector('i').className = `${saved ? 'fas' : 'far'} fa-star`;
    const routeButton = document.getElementById('routeFavourite');
    const routeSaved = selectedTrip && read(routeKey).some(x => x.route === selectedTrip.route);
    routeButton.querySelector('span').textContent = routeSaved ? tr().routeSaved : tr().saveRoute;
    routeButton.setAttribute('aria-pressed',String(Boolean(routeSaved)));
    routeButton.querySelector('i').className = `${routeSaved ? 'fas' : 'far'} fa-bookmark`;
  }
  document.addEventListener('click', event => {
    const target = event.target.closest('.bus-card.bus-strip');
    if (!target || event.target.closest('a, button, input, select, textarea, .bus-details-panel')) return;
    const bus = payloadBuses().find(item => `card-${item.id}` === target.id);
    if (!bus) return;
    event.preventDefault(); event.stopImmediatePropagation(); openTrip(bus,target);
  }, true);
  document.querySelector('.trip-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    const url = new URL(location.href);
    if (url.searchParams.has('trip')) { url.searchParams.delete('trip'); history.replaceState(history.state, '', url); }
    opener?.focus?.(); selectedTrip = null;
  });
  document.getElementById('tripFavourite').addEventListener('click', () => {
    if (!selectedTrip) return;
    const items = read(favouriteKey), id = String(selectedTrip.uid || selectedTrip.id), exists = items.some(x => String(x.id) === id);
    const label = `${selectedTrip.time} · ${translateDynamicText(selectedTrip.destination, state.lang)} · ${selectedTrip.route}`;
    write(favouriteKey, exists ? items.filter(x => String(x.id) !== id) : [{id,label,time:selectedTrip.time,destination:selectedTrip.destination,route:selectedTrip.route,query:selectedTrip.busNumber && selectedTrip.busNumber !== '-' ? selectedTrip.busNumber : selectedTrip.route}, ...items].slice(0,20));
    updateFavourite(); renderSaved();
  });
  document.getElementById('routeFavourite').addEventListener('click', () => {
    if (!selectedTrip?.route) return;
    const items = read(routeKey), route = selectedTrip.route, exists = items.some(x => x.route === route);
    const label = `${state.lang === 'en' ? 'Route' : 'මාර්ගය'} ${route}`;
    write(routeKey, exists ? items.filter(x => x.route !== route) : [{route,label}, ...items]);
    updateFavourite(); renderSaved();
  });
  document.getElementById('tripShare').addEventListener('click', async () => {
    if (!selectedTrip) return;
    const url = new URL('index.php',location.href);
    url.searchParams.set('q', selectedTrip.busNumber && selectedTrip.busNumber !== '-' ? selectedTrip.busNumber : selectedTrip.route);
    url.searchParams.set('trip',selectedTrip.uid || selectedTrip.id);
    const text = `${selectedTrip.time} · ${translateDynamicText(selectedTrip.destination,state.lang)} · ${selectedTrip.route}`;
    try { if (navigator.share) await navigator.share({title:'EMB BUSES',text,url:url.href}); else if (navigator.clipboard) { await navigator.clipboard.writeText(url.href); showToast(tr().copied,'info'); } else showToast(tr().unavailable,'info'); } catch (error) { if (error.name !== 'AbortError') showToast(tr().unavailable,'info'); }
  });
  search.addEventListener('change',remember);
  search.addEventListener('keydown',e => { if (e.key === 'Enter') { remember(); mobileHome(false); document.getElementById('timetableHeaderBar').scrollIntoView({behavior:'smooth'}); } });
  search.addEventListener('input',() => { if (search.value.trim()) mobileHome(false); });
  document.querySelectorAll('[data-mob-tab]').forEach(el => el.addEventListener('click',() => mobileHome(false)));
  document.querySelectorAll('[data-sidebar-tab], .glass-tab-btn[data-tab]').forEach(el => el.addEventListener('click',() => {
    mobileHome(false);
    document.body.classList.remove('mobile-buses', 'mobile-compare');
  }));
  document.querySelector('[data-home-nav]').addEventListener('click',() => {
    mobileHome(true);
  });
  const collapse = document.getElementById('sidebarCollapse');
  function updateCollapseLabel() {
    if (!collapse) return;
    const collapsed = document.body.classList.contains('sidebar-collapsed');
    collapse.setAttribute('aria-label', state.lang === 'en' ? (collapsed ? 'Expand navigation' : 'Collapse navigation') : (collapsed ? 'මෙනුව විහිදුවන්න' : 'මෙනුව හකුළන්න'));
  }
  const setCollapsed = collapsed => {
    document.body.classList.toggle('sidebar-collapsed',collapsed);
    collapse.setAttribute('aria-expanded',String(!collapsed));
    updateCollapseLabel();
    collapse.querySelector('i').className = 'fas fa-bars';
    try { localStorage.setItem('emb_sidebar_collapsed',String(collapsed)); } catch {}
  };
  let collapsed = false; try { collapsed = localStorage.getItem('emb_sidebar_collapsed') === 'true'; } catch {}
  setCollapsed(collapsed);
  collapse.addEventListener('click',() => setCollapsed(!document.body.classList.contains('sidebar-collapsed')));
  document.querySelectorAll('[data-discover]').forEach(button => button.addEventListener('click',() => {
    mobileHome(false);
    const action = button.dataset.discover;
    if (window.innerWidth <= 768) toggleSidebar(false);
    if (action === 'compare' && window.innerWidth > 768) {
      if (state.activeTab === 'fares') quickSelectTab('all');
      document.body.classList.add('desktop-compare');
      const banner = document.getElementById('routeComparisonBanner');
      if (banner.classList.contains('is-collapsed')) window.toggleComparisonBanner();
      banner.scrollIntoView({behavior:'smooth'});
      return;
    }
    mobileNavSelect(action === 'buses' ? 'buses' : action);
  }));
  if (pendingTrip && pendingTrip.length <= 200) { mobileHome(false); openTripById(pendingTrip); pendingTrip = null; }
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const startAtHome = !new URLSearchParams(location.search).has('q') && !new URLSearchParams(location.search).has('tab') && !new URLSearchParams(location.search).has('trip') && !new URLSearchParams(location.search).has('routeExact');
  mobileHome(startAtHome);
  document.addEventListener('DOMContentLoaded', () => { if (startAtHome) mobileHome(true); });
  translate();
})();
