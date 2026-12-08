<?php
require_once __DIR__ . '/includes/auth.php';
$loggedUser = currentUser();
?>
<!DOCTYPE html>
<html lang="si" data-theme="light" data-accent="purple">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <meta name="description" content="Find scheduled departures, bus fares and booking options for Embilipitiya Central Bus Station in Sinhala and English.">
  <meta property="og:title" content="EMB Buses — Embilipitiya timetable and fares">
  <meta property="og:description" content="Search Embilipitiya bus departures, compare routes, check fares and find booking options in Sinhala and English.">
  <meta property="og:type" content="website">
  <meta property="og:image" content="icons/icon-512.png">
  <meta property="og:image:alt" content="EMB Buses app icon">
  <meta name="twitter:card" content="summary">
  <title>EMB BUSES | ඇඹිලිපිටිය බස් සේවා ද්වාරය</title>

  <!-- Local AFSandarenu Sinhala font paired with Noto Sans Latin -->
  <script>try { if (localStorage.getItem("theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch {}</script>

  <!-- Font Awesome 6 Icons (Local Bundle for Instant Offline/Online Rendering) -->
  <link rel="stylesheet" href="assets/fontawesome/css/all.min.css">

  <!-- Pinned locally so search remains available offline and on slow connections -->
  <link rel="stylesheet" href="assets/vendor/singlish-to-sinhala-1.3.5/sinhala-toggle.css">

  <!-- Custom Solid Purple Light/Dark Styles -->
  <link rel="stylesheet" href="styles.css?v=ui68">

  <link rel="stylesheet" href="revamp.css?v=27">

  <!-- PWA & Mobile Web App Meta -->
  <link rel="manifest" href="manifest.json">
  <meta name="theme-color" id="themeColorMeta" content="#6630bc">
  <script>document.getElementById('themeColorMeta')?.setAttribute('content', document.documentElement.dataset.theme === 'dark' ? '#4c1d95' : '#6630bc');</script>
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="EMB BUSES">
  <link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">
  <link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="icons/favicon-16.png">
  <link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
</head>
<body class="passenger-portal">

  <!-- Background Ambient Glowing Orbs -->
  <div class="ambient-glow ambient-1"></div>
  <div class="ambient-glow ambient-2"></div>
  <div class="ambient-glow ambient-3"></div>

  <!-- Mobile Sidebar Backdrop -->
  <div class="sidebar-backdrop" id="sidebarBackdrop" onclick="toggleSidebar(false)"></div>

  <!-- Small-Buttoned Utility Sidebar -->
  <aside class="mini-sidebar" id="appSidebar" aria-label="Quick Actions Sidebar">
    <div class="sidebar-brand-header">
      <button type="button" class="sidebar-top-logo" id="sidebarHomeBtn" onclick="goHome()" title="මුල් පිටුව / Home (EMB BUSES)">
        <img src="icons/icon-192.png" alt="EMB BUSES" class="brand-svg-logo">
      </button>
      <div class="sidebar-brand-copy">
        <strong id="sidebarBrandTitle">EMB BUSES</strong>
        <span class="sidebar-brand-location" id="sidebarBrandSubtitle"><span id="sidebarBrandSubtitleText">ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ</span></span>
      </div>
    </div>

    <button type="button" class="sidebar-collapse" id="sidebarCollapse" aria-controls="appSidebar" aria-label="Collapse navigation" aria-expanded="true"><i class="fas fa-bars" aria-hidden="true"></i></button>
    <!-- Main View Buttons (Moved from Route Tabs Bar) -->
    <button type="button" class="sidebar-btn active" id="sbAllBtn" data-sidebar-tab="all" onclick="quickSelectTab('all')" title="සියලුම බස් රථ / All Buses">
      <i class="fas fa-layer-group"></i>
      <span class="sidebar-btn-label" id="sbAllLabel">සියල්ල</span>
      <span class="sidebar-count-pill" data-tab-count="all">—</span>
    </button>

    <button type="button" class="sidebar-btn" id="sbFaresBtn" data-sidebar-tab="fares" onclick="quickSelectTab('fares')" title="බස් ගාස්තු / Bus Fares">
      <i class="fas fa-money-bill-wave"></i>
      <span class="sidebar-btn-label" id="sbFaresLabel">බස් ගාස්තු</span>
      <span class="sidebar-count-pill" data-tab-count="fares">—</span>
    </button>

    <button type="button" class="sidebar-btn" id="sbBookingBtn" data-sidebar-tab="booking" onclick="quickSelectTab('booking')" title="ආසන වෙන්කිරීම් / Seat Booking">
      <i class="fas fa-phone-alt"></i>
      <span class="sidebar-btn-label" id="sbBookingLabel">වෙන්කිරීම්</span>
      <span class="sidebar-count-pill" data-tab-count="booking">—</span>
    </button>

    <button type="button" class="sidebar-btn" data-discover="compare"><i class="fas fa-scale-balanced" aria-hidden="true"></i><span class="sidebar-btn-label" data-copy="compare">සසඳන්න</span></button>
    <div class="sidebar-divider"></div>

    <!-- Language Toggle Button -->
    <section class="saved-journeys" id="savedJourneys" hidden tabindex="-1" aria-live="polite"></section>
    <button type="button" class="sidebar-btn" id="sidebarLangBtn" onclick="toggleLanguage()" title="භාෂාව වෙනස් කරන්න / Change Language">
      <span class="sidebar-lang-code" id="sidebarLangCode">EN</span>
      <span class="sidebar-btn-label" id="sbLangLabel">English</span>
    </button>

    <!-- Dark / Light Mode Toggle (Solid Purple Theme Only) -->
    <button type="button" class="sidebar-btn" id="themeToggleBtn" onclick="toggleTheme()" title="තේමාව මාරු කරන්න (Dark/Light)">
      <i class="fas fa-sun"></i>
      <span class="sidebar-btn-label" id="sbDarkModeLabel">ආලෝක/අඳුරු</span>
    </button>

    <button type="button" class="sidebar-btn" id="helpBtn"><i class="fas fa-circle-question" aria-hidden="true"></i><span class="sidebar-btn-label" id="helpLabel">Help</span></button>

    <!-- Print Button -->
    <button type="button" class="sidebar-btn" onclick="printTimetable()" title="කාලසටහන මුද්‍රණය කරන්න (Print)">
      <i class="fas fa-print"></i>
      <span class="sidebar-btn-label" id="sbPrintLabel">මුද්‍රණය</span>
    </button>

    <!-- Install Mobile App Button -->
    <button type="button" class="sidebar-btn sidebar-btn-install" id="installAppBtn" style="display: none;" onclick="triggerAppInstall()" title="ඇප් එක දුරකථනයට ස්ථාපනය කරන්න / Install App">
      <i class="fas fa-download"></i>
      <span class="sidebar-btn-label" id="installAppBtnText">Install App</span>
    </button>

    <div class="sidebar-divider"></div>

    <section class="install-promo" id="installPromo" hidden>
      <img src="icons/icon-192.png" alt="" width="52" height="52">
      <div><strong data-copy="installTitle">EMB BUSES ඇප් එක</strong><p data-copy="installDescription">ඔබේ ගමන් තොරතුරු පහසුවෙන් ලබාගන්න.</p></div>
      <button type="button" class="glass-btn glass-btn-primary" onclick="triggerAppInstall()" data-copy="install">ස්ථාපනය කරන්න</button>
    </section>
    <!-- Staff Login / Admin Panel / Logout -->
    <?php if ($loggedUser !== null): ?>
      <a href="admin.php" class="sidebar-btn sidebar-btn-accent" title="පාලන පුවරුව / Admin Panel">
        <i class="fas fa-user-shield"></i>
        <span class="sidebar-btn-label" id="adminPanelBtnText">Admin Panel</span>
      </a>
      <a href="logout.php" class="sidebar-btn sidebar-btn-danger" title="පිටවීම / Logout">
        <i class="fas fa-sign-out-alt"></i>
        <span class="sidebar-btn-label" id="logoutBtnText">Logout</span>
      </a>
    <?php else: ?>
      <a href="login.php" class="sidebar-btn sidebar-btn-accent" title="සේවක පිවිසුම / Staff Login">
        <i class="fas fa-user-lock"></i>
        <span class="sidebar-btn-label" id="staffLoginBtnText">Staff Login</span>
      </a>
    <?php endif; ?>
  </aside>

  <!-- Page Shell with Reserved Left & Right Side Ad Rails -->
  <div class="page-ad-shell">

    <div class="app-container has-sidebar">

      <!-- Clean Compact Top Header -->
      <header class="glass-header glass-header-compact">
        <div class="brand-wrapper">
          <button type="button" class="brand-icon-box" id="headerHomeBtn" onclick="goHome()" title="මුල් පිටුව / Home (EMB BUSES)" aria-label="Go to home page">
            <img src="icons/icon-192.png" alt="EMB BUSES Logo" class="brand-svg-logo">
          </button>
          <div>
            <h1 class="brand-title" id="brandTitle">EMB BUSES</h1>
            <div class="brand-subtitle" id="brandSubtitle">
              <span class="brand-subtitle-full" id="brandSubtitleFull">ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ • නියමිත කාලසටහන සහ ගාස්තු</span>
              <span class="brand-subtitle-mobile" id="brandSubtitleMobile">ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ</span>
            </div>
          </div>
        </div>

        <div class="header-actions">
          <!-- Live Clock -->
          <div class="clock-widget" id="clockWidget" title="ශ්‍රී ලංකා වේලාව">
            <i class="far fa-clock"></i>
            <span class="clock-time" id="liveClock">00:00:00</span>
            <span class="clock-badge">SLT</span>
          </div>

          <!-- Mobile Sidebar Trigger -->
          <button type="button" class="glass-btn glass-btn-icon sidebar-mobile-trigger" id="sidebarToggleBtn" aria-controls="appSidebar" aria-expanded="false" onclick="toggleSidebar()" title="මෙනුව සහ සැකසුම් / Menu & Settings" aria-label="Open Navigation & Settings Menu">
            <i class="fas fa-bars"></i>
          </button>
        </div>
      </header>

    <div class="offline-banner" id="offlineBanner" role="status" hidden><i class="fas fa-wifi" aria-hidden="true"></i><span id="offlineBannerText"></span></div>
    <section class="journey-hero" aria-labelledby="journeyHeroTitle">
      <div class="journey-hero-copy">
        <span class="journey-eyebrow" data-copy="heroEyebrow">EMB BUSES · ඇඹිලිපිටිය</span>
        <h2 id="journeyHeroTitle" data-copy="heroTitle">ඔබේ ගමන සැලසුම් කරන්න</h2>
        <p data-copy="heroDescription">ඇඹිලිපිටියෙන් බස් කාලසටහන්, ගාස්තු සහ ගමන් විස්තර එකම තැනකින්.</p>
      </div>
    </section>
    <div class="advertisement-slot" data-ad-slot="home_top"></div>
    <section class="filter-search-panel filter-search-compact">
      <div class="search-row">
        <div class="search-input-wrapper" id="searchInputWrapper">
          <i class="fas fa-search search-icon"></i>
          <input type="text" id="searchInput" aria-label="Search timetable" class="glass-input" placeholder="වේලාව (06:45, 2 PM), ගමනාන්තය, මාර්ගය හෝ බස් අංකය සොයන්න...">
          <div class="singlish-search-embed" id="singlishSearchEmbed" aria-label="Singlish to Sinhala Toggle"></div>
        </div>
        <button type="button" class="glass-btn glass-btn-primary" id="openFiltersBtn" aria-haspopup="dialog" aria-controls="filterModal" onclick="openFilterModal()">
          <i class="fas fa-sliders-h"></i>
          <span id="filtersBtnText">පෙරහන් (Filters)</span>
          <span class="filter-count-badge" id="activeFilterCount" style="display: none;">0</span>
        </button>
        <button type="button" class="glass-btn glass-btn-icon" id="quickClearBtn" onclick="resetFilters()" style="display: none;" title="පෙරහන් ඉවත් කරන්න / Reset">
          <i class="fas fa-times"></i>
        </button>
      </div>
      <div class="selected-route-filter" id="selectedRouteFilter" hidden><span id="selectedRouteText"></span><button type="button" id="clearSelectedRoute" aria-label="Clear selected route">×</button></div>
    </section>

      <section class="discovery-actions" aria-label="Quick actions">
        <h2 data-copy="quickActions">ඉක්මන් සේවා</h2>
        <div class="discovery-action-grid">
          <button type="button" data-discover="buses"><i class="far fa-calendar-alt" aria-hidden="true"></i><span data-copy="buses">බස් රථ</span></button>
          <button type="button" data-discover="fares"><i class="fas fa-coins" aria-hidden="true"></i><span data-copy="fares">ගාස්තු</span></button>
          <button type="button" data-discover="compare"><i class="fas fa-scale-balanced" aria-hidden="true"></i><span data-copy="compare">සසඳන්න</span></button>
          <button type="button" data-discover="booking"><i class="fas fa-ticket" aria-hidden="true"></i><span data-copy="booking">වෙන්කිරීම්</span></button>
        </div>
      </section>

      <aside class="help-invitation" id="helpInvitation" hidden>
        <span class="help-invitation-icon" aria-hidden="true"><i class="fas fa-route"></i></span>
        <span class="help-invitation-copy"><strong id="helpInvitationText"></strong><small id="helpInvitationHint"></small></span>
        <button type="button" class="glass-btn glass-btn-primary" id="startHelp"></button>
        <button type="button" class="glass-btn help-dismiss" id="skipHelp" aria-label="Dismiss guide invitation">×</button>
      </aside>

      <!-- Next Bus Real-time Tracker Strip (Immediately visible on open) -->
      <div class="next-bus-widget next-bus-compact">
        <div class="next-bus-info">
          <div class="next-bus-pulse"></div>
          <div class="next-bus-text-wrap">
            <span class="next-bus-kicker" id="nextBusLabelText">මීළඟට පිටත්වන බස් රථය (Next Bus Upcoming)</span>
            <div id="nextBusDetails" class="next-bus-details-text">ගණනය කරමින් පවතී...</div>
          </div>
        </div>
        <div class="next-bus-route-art" aria-hidden="true">
          <span class="next-bus-route-stop"><i class="fas fa-location-dot"></i><b>EMB</b></span>
          <span class="next-bus-route-track"><i class="fas fa-bus"></i></span>
          <span class="next-bus-route-stop"><i class="fas fa-location-dot"></i><b>DEST</b></span>
        </div>
        <div class="next-bus-right-meta">
          <span class="offline-status-pill" id="networkStatusPill" role="status" aria-live="polite"><i class="fas fa-circle" aria-hidden="true"></i> <span id="networkStatusText">Online</span></span>
          <div class="next-bus-time-badge" id="nextBusTime">--:--</div>
        </div>
      </div>

      <!-- Upcoming Bus by Main Route Cards -->
      <section class="upcoming-routes-grid" id="upcomingRoutesGrid" aria-label="Upcoming Bus by Main Route">
        <button type="button" class="upcoming-route-card up-card-blue" onclick="quickSelectTab('route03')">
          <span class="up-route-emblem" aria-hidden="true"><i class="fas fa-route"></i></span>
          <div class="up-card-top">
            <span class="up-route-name" id="upRoute03Title">03 පරණ පාර</span>
            <span class="up-next-pill" id="upNextTag1">මීළඟ බස්</span>
          </div>
          <div class="up-route-time" id="upRoute03Time">--:--</div>
          <div class="up-route-path" aria-hidden="true"><span>EMB</span><span class="up-route-path-line"><i class="fas fa-bus"></i></span><i class="fas fa-location-dot"></i></div>
          <div class="up-route-bus" id="upRoute03Bus">...</div>
          <div class="up-route-dest" id="upRoute03Desc">...</div>
        </button>

        <button type="button" class="upcoming-route-card up-card-amber" onclick="quickSelectTab('route122')">
          <span class="up-route-emblem" aria-hidden="true"><i class="fas fa-road"></i></span>
          <div class="up-card-top">
            <span class="up-route-name" id="upRoute122Title">122 අලුත් පාර</span>
            <span class="up-next-pill" id="upNextTag2">මීළඟ බස්</span>
          </div>
          <div class="up-route-time" id="upRoute122Time">--:--</div>
          <div class="up-route-path" aria-hidden="true"><span>EMB</span><span class="up-route-path-line"><i class="fas fa-bus"></i></span><i class="fas fa-location-dot"></i></div>
          <div class="up-route-bus" id="upRoute122Bus">...</div>
          <div class="up-route-dest" id="upRoute122Desc">...</div>
        </button>

        <button type="button" class="upcoming-route-card up-card-green" onclick="quickSelectTab('expressway')">
          <span class="up-route-emblem" aria-hidden="true"><i class="fas fa-bolt"></i></span>
          <div class="up-card-top">
            <span class="up-route-name" id="upExTitle">දක්ෂිණ අධිවේගී</span>
            <span class="up-next-pill" id="upNextTag3">මීළඟ බස්</span>
          </div>
          <div class="up-route-time" id="upExTime">--:--</div>
          <div class="up-route-path" aria-hidden="true"><span>EMB</span><span class="up-route-path-line"><i class="fas fa-bus"></i></span><i class="fas fa-location-dot"></i></div>
          <div class="up-route-bus" id="upExBus">...</div>
          <div class="up-route-dest" id="upExDesc">...</div>
        </button>

        <button type="button" class="upcoming-route-card up-card-purple" onclick="quickSelectTab('route69')">
          <span class="up-route-emblem" aria-hidden="true"><i class="fas fa-mountain"></i></span>
          <div class="up-card-top">
            <span class="up-route-name" id="upRoute69Title">69 කෑගල්ල / මහනුවර</span>
            <span class="up-next-pill" id="upNextTag4">මීළඟ බස්</span>
          </div>
          <div class="up-route-time" id="upR69Time">--:--</div>
          <div class="up-route-path" aria-hidden="true"><span>EMB</span><span class="up-route-path-line"><i class="fas fa-bus"></i></span><i class="fas fa-location-dot"></i></div>
          <div class="up-route-bus" id="upR69Bus">...</div>
          <div class="up-route-dest" id="upR69Desc">...</div>
        </button>
      </section>

      <!-- Route Type Glass Tabs Navigation (All / Fares / Booking moved to Sidebar) -->
      <div class="glass-tabs-container">
        <div class="glass-tabs" role="group" aria-label="Bus route filters / බස් මාර්ග පෙරහන්">
          <button class="glass-tab-btn" data-tab="route03">
            <i class="fas fa-route"></i> <span id="tabRoute03Text">03 පරණ පාර</span>
            <span class="tab-badge" data-tab-count="route03">—</span>
          </button>

          <button class="glass-tab-btn" data-tab="route122">
            <i class="fas fa-road"></i> <span id="tabRoute122Text">122 අලුත් පාර</span>
            <span class="tab-badge" data-tab-count="route122">—</span>
          </button>

          <button class="glass-tab-btn" data-tab="expressway">
            <i class="fas fa-bolt"></i> <span id="tabExpresswayText">දක්ෂිණ අධිවේගී</span>
            <span class="tab-badge" data-tab-count="expressway">—</span>
          </button>

          <button class="glass-tab-btn" data-tab="route69">
            <i class="fas fa-mountain"></i> <span id="tabRoute69Text">69 කෑගල්ල/මහනුවර/උතුර</span>
            <span class="tab-badge" data-tab-count="route69">—</span>
          </button>

          <button class="glass-tab-btn" data-tab="southern">
            <i class="fas fa-water"></i> <span id="tabSouthernText">දක්ෂිණ පුරවරය</span>
            <span class="tab-badge" data-tab-count="southern">—</span>
          </button>

          <button class="glass-tab-btn" data-tab="uvawellassa">
            <i class="fas fa-sun"></i> <span id="tabUvaText">ඌව වෙල්ලස්ස</span>
            <span class="tab-badge" data-tab-count="uvawellassa">—</span>
          </button>

          <button class="glass-tab-btn" data-tab="other">
            <i class="fas fa-compass"></i> <span id="tabOtherText">අනෙක් දුර ගමන්</span>
            <span class="tab-badge" data-tab-count="other">—</span>
          </button>
        </div>
      </div>

    <!-- Compact Single-Row Search Bar + Filter Popup Trigger -->


    <div class="direction-shortcut" id="directionShortcut">
      <label for="quickDirection" id="quickDirectionLabel"></label>
      <select id="quickDirection" class="glass-select"></select>
      <div class="direction-segments" role="group" aria-label="Direction">
        <button type="button" data-direction="all" data-copy="allDirections">සියල්ල</button>
        <button type="button" data-direction="from_embilipitiya" data-copy="departures">පිටත්වීම්</button>
        <button type="button" data-direction="to_embilipitiya" data-copy="towards">ඇඹිලිපිටියට</button>
      </div>
    </div>

    <!-- Results Header with View Mode Switcher & Per-Page Selector -->
    <div class="results-header-bar" id="timetableHeaderBar">
      <div class="results-left-group">
        <div class="results-count" id="resultsCount" role="status">ප්‍රතිඵල ගණනය කරමින්...</div>
        <span class="read-only-pill" id="passengerViewBadge">
          <i class="fas fa-eye"></i> <span id="passengerViewBadgeText">මගී දර්ශනය • බැලීමට සහ සෙවීමට පමණි</span>
        </span>
      </div>

      <div class="results-right-group">
        <!-- Items per page -->
        <div class="per-page-control">
          <span class="filter-label" id="perPageLabelText">පිටුවකට:</span>
          <select id="perPageSelect" class="glass-select glass-select-sm" data-menu-min-width="136">
            <option value="8">8</option>
            <option value="12" selected>12</option>
            <option value="20">20</option>
            <option value="36">36</option>
          </select>
        </div>

        <!-- View Layout Toggle (Side-by-Side vs Unified Grid) -->
        <div class="view-mode-toggle" title="දර්ශන ක්‍රමය / View Layout">
          <button class="view-toggle-btn active" id="viewBtnSide" onclick="setViewMode('side-by-side')">
            <i class="fas fa-columns"></i>
            <span id="viewSideText">දෙපස සැසඳීම (Side-by-Side)</span>
          </button>
          <button class="view-toggle-btn" id="viewBtnGrid" onclick="setViewMode('grid')">
            <i class="fas fa-table-cells-large"></i>
            <span id="viewGridText">තනි ජාලකය (Unified Grid)</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Timetable Cards Container -->
    <main id="timetableContainer">
      <!-- Paginated bus cards injected here via app.js -->
    </main>

    <!-- Fares Explorer Section (Shown when Fares Tab is active) -->
    <div class="advertisement-slot fares-ad-slot" data-ad-slot="fares_top"></div>
    <section id="faresSection" class="fares-panel" style="display: none;">
      <div class="fares-header">
        <h2 class="fares-title" id="faresSectionTitle">
          <i class="fas fa-coins" style="color: #fbbf24;"></i>
          <span id="faresSectionTitleText">2026 ජූලි 06 වාර්ෂික බස් ගාස්තු සංශෝධනය (Official Fares Hub)</span>
        </h2>

      </div>

      <!-- Quick Fare Calculator -->
      <div class="fare-calculator-card">
        <div style="font-size: 0.95rem; font-weight: 700; color: var(--theme-primary);" id="calcTitleText">
          <i class="fas fa-calculator"></i> ක්ෂණික බස් ගාස්තු කැල්කියුලේටරය (Quick Fare Finder)
        </div>
        <div class="calc-row">
          <div class="calc-field">
            <label id="calcSelectLabel">ගමනාන්තය හෝ ගමන් කොටස තෝරන්න:</label>
            <select id="calcDestinationSelect" class="glass-select" style="width: 100%;">
              <!-- Injected by app.js -->
            </select>
          </div>
        </div>

        <div class="calc-result-box">
          <div class="calc-result-item">
            <div class="label" id="calcNormalLabel">සාමාන්‍ය සේවා (Normal)</div>
            <div class="amount" id="calcNormalFare" style="color: var(--theme-primary);">—</div>
          </div>
          <div class="calc-result-item">
            <div class="label" id="calcSemiLabel">අර්ධ සුඛෝපභෝගී (Semi-Luxury)</div>
            <div class="amount" id="calcSemiFare" style="color: #fbbf24;">—</div>
          </div>
          <div class="calc-result-item">
            <div class="label" id="calcAcLabel">සුඛෝපභෝගී / අධිවේගී (A/C &amp; EX)</div>
            <div class="amount" id="calcAcFare" style="color: #34d399;">—</div>
          </div>
        </div>
      </div>

      <!-- Complete Paginated Fares Table (Read-only for Passengers) -->
      <details class="fare-list-disclosure" id="fareListDisclosure" open>
        <summary data-copy="fareList">සම්පූර්ණ ගාස්තු ලැයිස්තුව</summary>
        <div class="fares-toolbar fares-explorer-toolbar">
          <select id="faresRouteFilter" class="glass-select">
            <option value="all">සියලුම මාර්ග (All Routes)</option>
          </select>
          <div class="search-input-wrapper fares-search-wrapper">
            <i class="fas fa-search search-icon"></i>
            <input type="text" id="faresSearchInput" class="glass-input" placeholder="ගාස්තු ලැයිස්තුව සොයන්න (Search fares)...">
            <div class="singlish-search-embed" id="faresSinglishSearchEmbed" aria-label="Singlish to Sinhala typing toggle"></div>
          </div>
        </div>
      <div class="table-responsive">
        <table class="glass-table">
          <thead>
            <tr>
              <th id="thRouteText">මාර්ග අංකය (Route)</th>
              <th id="thSegmentText">ගමන් මාර්ගය / අවස්ථාව (Segment)</th>
              <th id="thServiceText">සේවා වර්ගය (Service)</th>
              <th id="thFareText">ගමන් ගාස්තුව (Fare)</th>
            </tr>
          </thead>
          <tbody id="faresTableBody">
            <!-- Injected by app.js -->
          </tbody>
        </table>
      </div>

      <!-- Fares Pagination Bar -->
      <div class="fares-pagination-footer">
        <label class="fare-page-size-control" for="faresPerPageSelect">
          <span id="faresPerPageLabel">Rows per page</span>
          <select id="faresPerPageSelect" class="glass-select glass-select-sm" aria-label="Fare rows per page">
            <option value="15" selected>15</option>
            <option value="25">25</option>
            <option value="50">50</option>
          </select>
        </label>
        <div id="faresPagination" class="pagination-container"></div>
      </div>
      </details>
    </section>

      <!-- Colombo Route Comparison -->
      <section class="route-comparison-banner is-collapsed" id="routeComparisonBanner">
        <div class="comparison-header comparison-toggle-bar">
          <div class="comparison-title-group">
            <div class="comparison-title" id="compTitle">
              <i class="fas fa-balance-scale"></i>
              <span id="compTitleText">කොළඹ දක්වා ගමන් මාර්ග සංසන්දනය</span>
            </div>
            <div class="comp-mini-summary">
              <span class="mini-pill"><strong>03:</strong> <span id="compareMini03">—</span> (4h45m)</span>
              <span class="mini-pill"><strong>122:</strong> <span id="compareMini122">—</span> (5h15m)</span>
              <span class="mini-pill mini-pill-ex"><strong>EX:</strong> <span id="compareMiniEX">—</span> (2h15m • 215 km)</span>
            </div>
          </div>
          <div class="comparison-actions">
            <span class="tip-badge comp-hide-sm">
              <i class="fas fa-piggy-bank"></i>
              <span id="compTipBadgeText">කාලය සහ මුදල් ඉතිරි කර ගැනීමේ උපදෙස්</span>
            </span>
            <button type="button" class="glass-btn glass-btn-sm" id="compToggleBtn" aria-expanded="false" aria-controls="comparisonBody" onclick="toggleComparisonBanner(event)">
              <span id="compToggleText" data-copy="compare">සසඳන්න</span> <i class="fas fa-chevron-down" id="compToggleIcon" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div class="comparison-collapsible-body" id="comparisonBody" hidden>
          <div class="comparison-grid">
            <!-- Route 03 Low-Level Road Card -->
            <div class="compare-card highlight compare-card-budget">
              <div class="compare-card-title">
                <span style="color: var(--theme-primary);" id="route03TitleText">03 පරණ පාර (Low-Level Road)</span>
                <span class="badge badge-normal" id="route03BadgeText" style="background: rgba(var(--theme-primary-rgb), 0.2); color: var(--theme-primary);">පරණ පාර</span>
              </div>
              <div class="compare-stats-row">
                <div class="compare-stat-item">
                  <span class="compare-stat-label"><i class="fas fa-route" aria-hidden="true"></i><span id="route03DistLabel">දුර ප්‍රමාණය</span></span>
                  <strong id="route03DistVal">165 km</strong>
                </div>
                <div class="compare-stat-item">
                  <span class="compare-stat-label"><i class="far fa-clock" aria-hidden="true"></i><span id="route03TimeLabel">සාමාන්‍ය ධාවන කාලය</span></span>
                  <strong id="route03TimeVal">පැය 4 විනාඩි 45</strong>
                </div>
              </div>
              <div class="compare-fare-row">
                <span class="compare-fare-option"><span id="route03NormalLabel">සාමාන්‍ය:</span> <strong class="fare-chip" id="route03NormalVal">—</strong></span>
                <span class="compare-fare-option"><span id="route03SemiLabel">අර්ධ සුඛෝපභෝගී:</span> <strong class="fare-chip" id="route03SemiVal" style="color: #fbbf24;">—</strong></span>
              </div>
            </div>

            <!-- Route 122 High-Level Road Card -->
            <div class="compare-card compare-card-highlevel">
              <div class="compare-card-title">
                <span style="color: #cbd5e1;" id="route122TitleText">122 අලුත් පාර (High-Level Road)</span>
                <span class="badge badge-normal" id="route122BadgeText">හයිලෙවල් හරහා</span>
              </div>
              <div class="compare-stats-row">
                <div class="compare-stat-item">
                  <span class="compare-stat-label"><i class="fas fa-route" aria-hidden="true"></i><span id="route122DistLabel">දුර ප්‍රමාණය</span></span>
                  <strong id="route122DistVal">175 km</strong>
                </div>
                <div class="compare-stat-item">
                  <span class="compare-stat-label"><i class="far fa-clock" aria-hidden="true"></i><span id="route122TimeLabel">සාමාන්‍ය ධාවන කාලය</span></span>
                  <strong id="route122TimeVal">පැය 5 විනාඩි 15</strong>
                </div>
              </div>
              <div class="compare-fare-row">
                <span class="compare-fare-option"><span id="route122NormalLabel">සාමාන්‍ය:</span> <strong class="fare-chip" id="route122NormalVal">—</strong></span>
                <span class="compare-fare-option"><span id="route122SemiLabel">අර්ධ සුඛෝපභෝගී:</span> <strong class="fare-chip" id="route122SemiVal" style="color: #fbbf24;">—</strong></span>
              </div>
            </div>

            <!-- Expressway Card -->
            <div class="compare-card compare-card-expressway">
              <div class="compare-card-title">
                <span style="color: #34d399;" id="expresswayTitleText">දක්ෂිණ අධිවේගී (Expressway)</span>
                <span class="badge badge-expressway" id="expresswayBadgeText">අධිවේගී</span>
              </div>
              <div class="compare-access-route"><i class="fas fa-location-dot" aria-hidden="true"></i><span id="expresswayAccessLabel">ප්‍රවේශය</span><strong id="expresswayAccessVal">බරවකුඹුක හරහා</strong></div>
              <div class="compare-stats-row">
                <div class="compare-stat-item">
                  <span class="compare-stat-label"><i class="fas fa-route" aria-hidden="true"></i><span id="expresswayDistLabel">දුර ප්‍රමාණය</span></span>
                  <strong id="expresswayDistVal">215 km</strong>
                </div>
                <div class="compare-stat-item">
                  <span class="compare-stat-label"><i class="far fa-clock" aria-hidden="true"></i><span id="expresswayTimeLabel">සාමාන්‍ය ධාවන කාලය</span></span>
                  <strong id="expresswayTimeVal">පැය 2 විනාඩි 15 - 30</strong>
                </div>
              </div>
              <div class="compare-fare-row">
                <span class="compare-fare-option"><span id="expresswayMakumburaLabel">මාකුඹුර:</span> <strong class="fare-chip" id="expresswayMakumburaVal" style="color: #34d399;">—</strong></span>
                <span class="compare-fare-option"><span id="expresswayColomboLabel">කොළඹ:</span> <strong class="fare-chip" id="expresswayColomboVal" style="color: #34d399;">—</strong></span>
              </div>
            </div>
          </div>

          <!-- Critical Advice Ribbon -->
          <div class="notice-box">
            <i class="fas fa-exclamation-triangle"></i>
            <div id="noticeText"><strong>ගමන් සැලසුම් කිරීමේදී</strong><span>ගාස්තු සුරැකි ගාස්තු වාර්තාවලින් පෙන්වයි. ගමන් කාලය සහ දුර ආසන්න අගයන් වේ.</span></div>
          </div>
        </div>
      </section>

    <div class="advertisement-slot" data-ad-slot="footer"></div>
    <!-- Footer -->
    <footer class="app-footer">
      <p id="footerLine1">ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ · නියමිත බස් කාලසටහන් සහ ගාස්තු</p>
      <p style="margin-top: 0.35rem; font-size: 0.78rem;">Developed By <a href="https://csbd.lk" target="_blank" rel="noopener">CSB DEVELOPMENTS</a></p>
    </footer>

    </div><!-- /.app-container -->

  </div><!-- /.page-ad-shell -->

  <!-- Search Filters Popup Modal -->
  <div class="modal-overlay" id="filterModal">
    <input type="hidden" id="filterRouteExact">
    <div class="glass-modal filter-popup-modal">
      <div class="modal-header">
        <h3 class="modal-title" id="filterModalTitle">
          <i class="fas fa-sliders-h"></i> සෙවුම් පෙරහන් (Search Filters)
        </h3>
        <button type="button" class="modal-close-btn" onclick="closeFilterModal()" title="Close" aria-label="Close search filters">
          <i class="fas fa-times"></i>
        </button>
      </div>

      <div class="modal-form">
        <!-- Quick Time Period Chips -->
        <div class="form-group">
          <label id="quickTimeLabel"><i class="far fa-clock"></i> වේලාව අනුව (By Time Period):</label>
          <div class="quick-time-chips" id="quickTimeChips" style="margin-top: 0.25rem;">
            <button type="button" class="time-chip-btn" onclick="applyQuickSearch('morning')"><i class="fas fa-sun"></i> <span id="chipMorningText">උදේ (Morning)</span></button>
            <button type="button" class="time-chip-btn" onclick="applyQuickSearch('afternoon')"><i class="fas fa-cloud-sun"></i> <span id="chipAfternoonText">දවල් (12–4 PM)</span></button>
            <button type="button" class="time-chip-btn" onclick="applyQuickSearch('evening')"><i class="fas fa-moon"></i> <span id="chipEveningText">හවස (4–8 PM)</span></button>
            <button type="button" class="time-chip-btn" onclick="applyQuickSearch('night')"><i class="fas fa-star"></i> <span id="chipNightText">රෑ (Night)</span></button>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label for="directionFilterSelect" id="filterDirectionLabel"><i class="fas fa-arrows-split-up-and-left"></i> දිශාව:</label>
            <select id="directionFilterSelect" class="glass-select" data-dialog-initial-focus>
              <option value="all">සියලුම දිශාවන් (All Directions)</option>
              <option value="from_embilipitiya">ඇඹිලිපිටියෙන් පිටත්වීම් (From Embilipitiya)</option>
              <option value="to_embilipitiya">ඇඹිලිපිටිය දෙසට (To Embilipitiya)</option>
            </select>
          </div>

          <div class="form-group">
            <label for="serviceFilterSelect" id="filterServiceLabel"><i class="fas fa-shield-alt"></i> සේවා වර්ගය:</label>
            <select id="serviceFilterSelect" class="glass-select">
              <option value="all">සියලු සේවා (All Services)</option>
              <option value="Normal">සාමාන්‍ය සේවා (Normal)</option>
              <option value="Semi-Luxury">අර්ධ සුඛෝපභෝගී (Semi-Luxury)</option>
              <option value="Luxury">සුඛෝපභෝගී (Luxury / AC)</option>
              <option value="Expressway">අධිවේගී (Expressway)</option>
            </select>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label for="operatorFilterSelect" id="filterOperatorLabel"><i class="fas fa-building"></i> ක්‍රියාකරු:</label>
            <select id="operatorFilterSelect" class="glass-select">
              <option value="all">සියලුම (SLTB &amp; Private)</option>
              <option value="SLTB">ලංගම (SLTB)</option>
              <option value="Private">පෞද්ගලික (Private)</option>
            </select>
          </div>

          <div class="form-group">
            <label for="sortSelect" id="filterSortLabel"><i class="fas fa-sort"></i> පෙළගැස්ම:</label>
            <select id="sortSelect" class="glass-select">
              <option value="time">පිටත්වීමේ වේලාව අනුව (By Time)</option>
              <option value="destination">ගමනාන්තය අනුව (By Destination)</option>
              <option value="route">මාර්ග අංකය අනුව (By Route)</option>
            </select>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="glass-btn" onclick="resetFilters()">
            <i class="fas fa-filter-circle-xmark"></i> <span id="resetFiltersBtnText">පෙරහන් ඉවත් කරන්න</span>
          </button>
          <button type="button" class="glass-btn glass-btn-primary" id="applyFiltersBtn" onclick="applyFilterDraft()" disabled aria-disabled="true">
            <i class="fas fa-check"></i> <span id="applyFiltersBtnText">යොදන්න (Apply)</span>
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Mobile PWA Sticky Bottom Navigation -->
  <nav class="mobile-bottom-nav" aria-label="Mobile Quick Navigation">
    <button type="button" class="mob-nav-btn active" data-home-nav onclick="goHome()"><i class="fas fa-house" aria-hidden="true"></i><span data-copy="home">මුල් පිටුව</span></button>
    <button type="button" class="mob-nav-btn" data-mob-tab="buses" onclick="mobileNavSelect('buses')">
      <i class="fas fa-layer-group"></i>
      <span id="mobAllText" data-copy="buses">බස් රථ</span>
    </button>
    <button type="button" class="mob-nav-btn" data-mob-tab="fares" onclick="mobileNavSelect('fares')">
      <i class="fas fa-coins"></i>
      <span id="mobFaresText">ගාස්තු</span>
    </button>
    <button type="button" class="mob-nav-btn" data-mob-tab="booking" onclick="mobileNavSelect('booking')"><i class="fas fa-ticket" aria-hidden="true"></i><span id="mobileBooking"></span></button>
    <button type="button" class="mob-nav-btn" onclick="toggleSidebar()" aria-controls="appSidebar" aria-expanded="false"><i class="fas fa-bars" aria-hidden="true"></i><span id="mobileMore"></span></button>
  </nav>

  <dialog class="help-dialog" id="passengerHelp" aria-labelledby="helpTitle">
    <button type="button" class="help-close" id="helpClose" aria-label="Close guide"></button>
    <div class="help-dialog-heading"><span class="help-kicker" id="helpKicker"></span><h2 id="helpTitle"></h2><p id="helpIntro"></p></div>
    <div class="journey-map" aria-hidden="true">
      <div class="journey-stop"><span class="journey-stop-dot"><i class="fas fa-magnifying-glass"></i></span><span id="journeyStop1"></span></div>
      <div class="journey-track"><span class="journey-track-fill" id="journeyTrackFill"></span><i class="journey-bus fas fa-bus" id="journeyBus"></i></div>
      <div class="journey-stop"><span class="journey-stop-dot"><i class="fas fa-location-dot"></i></span><span id="journeyStop2"></span></div>
      <div class="journey-track"><span class="journey-track-fill" id="journeyTrackFill2"></span><i class="journey-bus fas fa-bus" id="journeyBus2"></i></div>
      <div class="journey-stop"><span class="journey-stop-dot"><i class="fas fa-ticket"></i></span><span id="journeyStop3"></span></div>
    </div>
    <section class="journey-step" aria-live="polite" aria-atomic="true">
      <span class="journey-step-count" id="journeyStepCount"></span>
      <h3 id="journeyStepTitle"></h3><p id="journeyStepBody"></p>
      <div class="journey-example" id="journeyExample"></div>
    </section>
    <div class="journey-footer"><div class="journey-dots" id="journeyDots" role="group" aria-label="Guide steps"></div>
      <div class="journey-actions"><button type="button" class="glass-btn" id="helpBack"></button><button type="button" class="glass-btn glass-btn-primary" id="helpNext"></button></div>
    </div>
  </dialog>
  <aside class="app-update-prompt" id="appUpdatePrompt" role="status" hidden>
    <span id="appUpdateText">A new version is ready.</span>
    <button class="glass-btn glass-btn-primary" type="button" data-update-apply>Update now</button>
    <button class="glass-btn" type="button" data-update-dismiss aria-label="Dismiss app update">×</button>
  </aside>
  <dialog id="tripDialog" class="trip-dialog" aria-labelledby="tripDialogTitle">
    <div class="trip-dialog-header"><div><span data-copy="scheduledTrip">නියමිත ගමන</span><h2 id="tripDialogTitle" data-copy="tripDetails">ගමන් විස්තර</h2></div><button type="button" class="trip-dialog-close" aria-label="Close">×</button></div>
    <div id="tripDialogContent"></div>
    <div class="trip-dialog-actions"><button type="button" class="glass-btn" id="tripFavourite"><i class="far fa-star" aria-hidden="true"></i><span></span></button><button type="button" class="glass-btn" id="routeFavourite"><i class="far fa-bookmark" aria-hidden="true"></i><span></span></button><button type="button" class="glass-btn glass-btn-primary" id="tripShare"><i class="fas fa-share-nodes" aria-hidden="true"></i><span data-copy="share">බෙදාගන්න</span></button></div>
  </dialog>
  <!-- Toast Notification Container -->
  <div class="toast-container" id="toastContainer" role="status" aria-live="polite" aria-atomic="true"></div>

  <!-- Scripts -->
  <script>window.SINGLISH_NO_AUTO_INIT = true;</script>
  <script src="assets/vendor/singlish-to-sinhala-1.3.5/singlish-to-sinhala.min.js"></script>
  <script src="translations.js?v=ui66"></script>
  <script src="dropdowns.js?v=ui66"></script>
  <script src="app.js?v=ui73"></script>
  <script src="interface.js?v=ui66"></script>
  <script src="revamp.js?v=20"></script>
  <script src="platform-public.js?v=2"></script>
</body>
</html>
