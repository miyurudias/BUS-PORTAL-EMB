<?php
require_once __DIR__ . '/includes/auth.php';
$loggedUser = currentUser();
?>
<!DOCTYPE html>
<html lang="si" data-theme="dark" data-accent="jade">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ඇඹිලිපිටිය බස් සේවා ද්වාරය | Embilipitiya Bus Timetable &amp; Dashboard</title>

  <!-- Google Fonts: Inter & Noto Sans Sinhala -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Sinhala:wght@400;500;600;700;800&display=swap" rel="stylesheet">

  <!-- Font Awesome 6 Icons -->
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

  <!-- Custom Glassmorphic Styles -->
  <link rel="stylesheet" href="styles.css">

  <!-- PWA & Mobile Web App Meta -->
  <link rel="manifest" href="manifest.json">
  <meta name="theme-color" content="#10b981">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="ඇඹිලිපිටිය බස්">
  <link rel="apple-touch-icon" href="icons/icon-192.png">
  <link rel="icon" type="image/svg+xml" href="icons/icon.svg">
  <link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
</head>
<body>

  <!-- Background Ambient Glowing Orbs -->
  <div class="ambient-glow ambient-1"></div>
  <div class="ambient-glow ambient-2"></div>
  <div class="ambient-glow ambient-3"></div>

  <div class="app-container">

    <!-- Top Navigation & Glass Header -->
    <header class="glass-header">
      <div class="brand-wrapper">
        <div class="brand-icon-box">
          <i class="fas fa-bus-alt"></i>
        </div>
        <div>
          <h1 class="brand-title" id="brandTitle">ඇඹිලිපිටිය බස් සේවා ද්වාරය</h1>
          <div class="brand-subtitle" id="brandSubtitle">
            <i class="fas fa-map-marker-alt" style="color: #f87171;"></i>
            <span>ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ • සජීවී කාලසටහන සහ ගාස්තු</span>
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

        <!-- Language Switcher Pill -->
        <div class="lang-switcher-glass" title="භාෂාව වෙනස් කරන්න / Change Language">
          <button class="lang-btn active" id="langBtnSi" onclick="setLanguage('si')">සිංහල</button>
          <button class="lang-btn" id="langBtnEn" onclick="setLanguage('en')">English</button>
        </div>

        <!-- Color Theme Picker Dropdown -->
        <div class="color-picker-dropdown">
          <button class="glass-btn glass-btn-icon" id="colorPickerToggle" onclick="toggleColorPicker(event)" title="තේමා වර්ණය (Theme Colour)" aria-haspopup="true" aria-expanded="false">
            <i class="fas fa-palette"></i>
          </button>
          <div class="color-picker-menu" id="colorPickerMenu">
            <div class="color-picker-header">
              <i class="fas fa-palette"></i>
              <span id="colorPickerMenuTitle">තේමා වර්ණය / Theme Colour</span>
            </div>
            <div class="color-option-item" data-color="jade" onclick="setAccentColor('jade')">
              <span class="color-dot dot-jade"></span>
              <span class="color-name">Jade (ජේඩ් කොළ)</span>
            </div>
            <div class="color-option-item" data-color="blue" onclick="setAccentColor('blue')">
              <span class="color-dot dot-blue"></span>
              <span class="color-name">Ocean Blue (සාගර නිල්)</span>
            </div>
            <div class="color-option-item" data-color="purple" onclick="setAccentColor('purple')">
              <span class="color-dot dot-purple"></span>
              <span class="color-name">Amethyst (දම්)</span>
            </div>
            <div class="color-option-item" data-color="ruby" onclick="setAccentColor('ruby')">
              <span class="color-dot dot-ruby"></span>
              <span class="color-name">Ruby (රූබි රතු)</span>
            </div>
            <div class="color-option-item" data-color="amber" onclick="setAccentColor('amber')">
              <span class="color-dot dot-amber"></span>
              <span class="color-name">Amber (ඇම්බර්)</span>
            </div>
            <div class="color-option-item" data-color="cyan" onclick="setAccentColor('cyan')">
              <span class="color-dot dot-cyan"></span>
              <span class="color-name">Cyber Cyan (සයන්)</span>
            </div>
          </div>
        </div>

        <!-- Install Mobile App Button -->
        <button class="glass-btn glass-btn-install" id="installAppBtn" style="display: none;" onclick="triggerAppInstall()" title="ඇප් එක දුරකථනයට ස්ථාපනය කරන්න / Install Mobile App">
          <i class="fas fa-download"></i>
          <span id="installAppBtnText">App එක ගන්න (Install)</span>
        </button>

        <!-- Print -->
        <button class="glass-btn" onclick="printTimetable()" title="කාලසටහන මුද්‍රණය කරන්න (Print)">
          <i class="fas fa-print"></i>
        </button>

        <!-- Light/Dark Theme Toggle -->
        <button class="glass-btn glass-btn-icon" id="themeToggleBtn" onclick="toggleTheme()" title="තේමාව මාරු කරන්න">
          <i class="fas fa-sun"></i>
        </button>

        <!-- Staff Auth Navigation -->
        <?php if ($loggedUser !== null): ?>
          <a href="admin.php" class="glass-btn glass-btn-primary" title="පාලන පුවරුව / Admin Panel">
            <i class="fas fa-user-shield"></i>
            <span id="adminPanelBtnText">පාලන පුවරුව (Admin)</span>
          </a>
          <a href="logout.php" class="glass-btn glass-btn-danger" title="පිටවීම / Logout">
            <i class="fas fa-sign-out-alt"></i>
            <span id="logoutBtnText">පිටවීම</span>
          </a>
        <?php else: ?>
          <a href="login.php" class="glass-btn glass-btn-primary" title="සේවක පිවිසුම / Employee Login">
            <i class="fas fa-user-lock"></i>
            <span id="staffLoginBtnText">සේවක පිවිසුම</span>
          </a>
        <?php endif; ?>
      </div>
    </header>

    <!-- Key Metrics Dashboard Grid -->
    <section class="dashboard-grid">
      <div class="stat-card stat-card-blue">
        <div class="stat-icon stat-icon-blue">
          <i class="fas fa-bus"></i>
        </div>
        <div class="stat-info">
          <div class="stat-value" id="statTotalBuses">0</div>
          <div class="stat-label" id="statTotalLabel">සමස්ත බස් වාර</div>
        </div>
      </div>

      <div class="stat-card stat-card-green">
        <div class="stat-icon stat-icon-green">
          <i class="fas fa-bolt"></i>
        </div>
        <div class="stat-info">
          <div class="stat-value" id="statExpressway">0</div>
          <div class="stat-label" id="statExpresswayLabel">දක්ෂිණ අධිවේගී වාර</div>
        </div>
      </div>

      <div class="stat-card stat-card-purple">
        <div class="stat-icon stat-icon-purple">
          <i class="fas fa-route"></i>
        </div>
        <div class="stat-info">
          <div class="stat-value" id="statRoute03">0</div>
          <div class="stat-label" id="statRoute03Label">මාර්ග අංක 03 (පරණ පාර)</div>
        </div>
      </div>

      <div class="stat-card stat-card-amber">
        <div class="stat-icon stat-icon-amber">
          <i class="fas fa-road"></i>
        </div>
        <div class="stat-info">
          <div class="stat-value" id="statRoute122">0</div>
          <div class="stat-label" id="statRoute122Label">මාර්ග අංක 122 (අලුත් පාර)</div>
        </div>
      </div>

      <div class="stat-card stat-card-indigo">
        <div class="stat-icon stat-icon-indigo">
          <i class="fas fa-globe-asia"></i>
        </div>
        <div class="stat-info">
          <div class="stat-value" id="statLongDistance">0</div>
          <div class="stat-label" id="statLongDistLabel">අනෙකුත් දුර ගමන් සේවා</div>
        </div>
      </div>
    </section>

    <!-- Route 03 vs 122 vs Expressway Comparison Banner -->
    <section class="route-comparison-banner">
      <div class="comparison-header">
        <div class="comparison-title" id="compTitle">
          <i class="fas fa-balance-scale"></i>
          <span id="compTitleText">කොළඹ දක්වා ගමන් මාර්ග සංසන්දනය (Colombo Route Comparison)</span>
        </div>
        <div class="tip-badge">
          <i class="fas fa-piggy-bank"></i>
          <span id="compTipBadgeText">කාලය සහ මුදල් ඉතිරි කර ගැනීමේ උපදෙස්</span>
        </div>
      </div>

      <div class="comparison-grid">
        <!-- Route 03 Old Road Card -->
        <div class="compare-card highlight">
          <div class="compare-card-title">
            <span style="color: var(--theme-primary);" id="route03TitleText">03 පරණ පාර (Old Road)</span>
            <span class="badge badge-normal" id="route03BadgeText" style="background: rgba(var(--theme-primary-rgb), 0.2); color: var(--theme-primary);">වඩාත් ලාභදායී</span>
          </div>
          <div class="compare-stats-row">
            <div class="compare-stat-item">
              <span id="route03DistLabel">දුර ප්‍රමාණය</span>
              <strong id="route03DistVal">~165 km</strong>
            </div>
            <div class="compare-stat-item">
              <span id="route03TimeLabel">සාමාන්‍ය ධාවන කාලය</span>
              <strong id="route03TimeVal">පැය 4 විනාඩි 45</strong>
            </div>
          </div>
          <div class="compare-fare-row">
            <span><span id="route03NormalLabel">සාමාන්‍ය:</span> <strong class="fare-chip" id="route03NormalVal">රු. 724.00</strong></span>
            <span><span id="route03SemiLabel">අර්ධ සුඛෝපභෝගී:</span> <strong class="fare-chip" id="route03SemiVal" style="color: #fbbf24;">රු. 1086.00</strong></span>
          </div>
        </div>

        <!-- Route 122 New Road Card -->
        <div class="compare-card">
          <div class="compare-card-title">
            <span style="color: #cbd5e1;" id="route122TitleText">122 අලුත් පාර (New Road)</span>
            <span class="badge badge-normal" id="route122BadgeText">හයිලෙවල් හරහා</span>
          </div>
          <div class="compare-stats-row">
            <div class="compare-stat-item">
              <span id="route122DistLabel">දුර ප්‍රමාණය</span>
              <strong id="route122DistVal">~175 km</strong>
            </div>
            <div class="compare-stat-item">
              <span id="route122TimeLabel">සාමාන්‍ය ධාවන කාලය</span>
              <strong id="route122TimeVal">පැය 5 විනාඩි 15</strong>
            </div>
          </div>
          <div class="compare-fare-row">
            <span><span id="route122NormalLabel">සාමාන්‍ය:</span> <strong class="fare-chip" id="route122NormalVal">රු. 793.00</strong></span>
            <span><span id="route122SemiLabel">අර්ධ සුඛෝපභෝගී:</span> <strong class="fare-chip" id="route122SemiVal" style="color: #fbbf24;">රු. 1190.00</strong></span>
          </div>
        </div>

        <!-- Expressway Card -->
        <div class="compare-card">
          <div class="compare-card-title">
            <span style="color: #34d399;" id="expresswayTitleText">දක්ෂිණ අධිවේගී (Expressway)</span>
            <span class="badge badge-expressway" id="expresswayBadgeText">වේගවත්ම</span>
          </div>
          <div class="compare-stats-row">
            <div class="compare-stat-item">
              <span id="expresswayAccessLabel">ප්‍රවේශය</span>
              <strong id="expresswayAccessVal">බරවකුඹුක හරහා</strong>
            </div>
            <div class="compare-stat-item">
              <span id="expresswayTimeLabel">සාමාන්‍ය ධාවන කාලය</span>
              <strong id="expresswayTimeVal">පැය 2 විනාඩි 15 - 30</strong>
            </div>
          </div>
          <div class="compare-fare-row">
            <span><span id="expresswayMakumburaLabel">මාකුඹුර:</span> <strong class="fare-chip" id="expresswayMakumburaVal" style="color: #34d399;">රු. 1670</strong></span>
            <span><span id="expresswayColomboLabel">කොළඹ:</span> <strong class="fare-chip" id="expresswayColomboVal" style="color: #34d399;">රු. 1850</strong></span>
          </div>
        </div>
      </div>

      <!-- Critical Advice Ribbon -->
      <div class="notice-box">
        <i class="fas fa-exclamation-triangle"></i>
        <div id="noticeText">
          <strong>වැදගත් මගී උපදෙස:</strong> සාමාන්‍ය මාර්ගය ඔස්සේ පිටකොටුව දක්වාම ගමන්ගන්නා මගියෙක්ට සහ පිටකොටුවෙන් බස් රථයට ගොඩවෙන මගියෙක්ට <strong>මාර්ග අංක 03 පරණ පාර</strong> ඔස්සේ ධාවනය වන බස් රථයක් තෝරාගැනීමෙන් <strong>කාලයත් (පැය භාගයකට වඩා) මුදලත් (රු. 69.00)</strong> දෙකම ඉතිරි කර ගත හැකි වේ.
        </div>
      </div>
    </section>

    <!-- Next Bus Real-time Tracker Widget -->
    <div class="next-bus-widget">
      <div class="next-bus-info">
        <div class="next-bus-pulse"></div>
        <div>
          <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.05em; font-weight: 700;" id="nextBusLabelText">මීළඟට පිටත්වන බස් රථය (Next Bus Upcoming)</span>
          <div id="nextBusDetails" style="font-size: 1rem; color: #ffffff;">ගණනය කරමින් පවතී...</div>
        </div>
      </div>
      <div class="next-bus-time-badge" id="nextBusTime">--:--</div>
    </div>

    <!-- Category Glass Tabs Navigation -->
    <div class="glass-tabs-container">
      <div class="glass-tabs" role="tablist">
        <button class="glass-tab-btn active" data-tab="all">
          <i class="fas fa-layer-group"></i> <span id="tabAllText">සියල්ල</span>
          <span class="tab-badge" data-tab-count="all">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="route03">
          <i class="fas fa-route"></i> <span id="tabRoute03Text">03 පරණ පාර</span>
          <span class="tab-badge" data-tab-count="route03">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="route122">
          <i class="fas fa-road"></i> <span id="tabRoute122Text">122 අලුත් පාර</span>
          <span class="tab-badge" data-tab-count="route122">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="expressway">
          <i class="fas fa-bolt"></i> <span id="tabExpresswayText">දක්ෂිණ අධිවේගී</span>
          <span class="tab-badge" data-tab-count="expressway">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="route69">
          <i class="fas fa-mountain"></i> <span id="tabRoute69Text">69 කෑගල්ල/මහනුවර/උතුර</span>
          <span class="tab-badge" data-tab-count="route69">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="southern">
          <i class="fas fa-water"></i> <span id="tabSouthernText">දක්ෂිණ පුරවරය</span>
          <span class="tab-badge" data-tab-count="southern">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="uvawellassa">
          <i class="fas fa-sun"></i> <span id="tabUvaText">ඌව වෙල්ලස්ස</span>
          <span class="tab-badge" data-tab-count="uvawellassa">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="other">
          <i class="fas fa-compass"></i> <span id="tabOtherText">අනෙක් දුර ගමන්</span>
          <span class="tab-badge" data-tab-count="other">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="fares">
          <i class="fas fa-money-bill-wave"></i> <span id="tabFaresText">2026 බස් ගාස්තු</span>
          <span class="tab-badge" data-tab-count="fares">0</span>
        </button>

        <button class="glass-tab-btn" data-tab="booking">
          <i class="fas fa-phone-alt"></i> <span id="tabBookingText">ආසන වෙන්කිරීම්</span>
          <span class="tab-badge" data-tab-count="booking">0</span>
        </button>
      </div>
    </div>

    <!-- Filter & Search Glass Panel -->
    <section class="filter-search-panel">
      <div class="search-row">
        <div class="search-input-wrapper">
          <i class="fas fa-search search-icon"></i>
          <input type="text" id="searchInput" class="glass-input" placeholder="ගමනාන්තය, බස් අංකය, මාර්ගය, හරහා ගමන් ගන්නා නගර සොයන්න...">
        </div>
        <button class="glass-btn" onclick="resetFilters()">
          <i class="fas fa-filter-circle-xmark"></i> <span id="resetFiltersBtnText">පෙරහන් ඉවත් කරන්න</span>
        </button>
      </div>

      <div class="filter-chips-row">
        <!-- Direction Filter -->
        <span class="filter-label" id="filterDirectionLabel"><i class="fas fa-arrows-split-up-and-left"></i> දිශාව:</span>
        <select id="directionFilterSelect" class="glass-select">
          <option value="all">සියලුම දිශාවන් (All Directions)</option>
          <option value="from_embilipitiya">ඇඹිලිපිටියෙන් පිටත්වීම් (From Embilipitiya)</option>
          <option value="to_embilipitiya">ඇඹිලිපිටිය දෙසට / පැමිණීම් (To Embilipitiya)</option>
        </select>

        <!-- Service Type Filter -->
        <span class="filter-label" id="filterServiceLabel"><i class="fas fa-shield-alt"></i> සේවා වර්ගය:</span>
        <select id="serviceFilterSelect" class="glass-select">
          <option value="all">සියලු සේවා (All Services)</option>
          <option value="Normal">සාමාන්‍ය සේවා (Normal)</option>
          <option value="Semi-Luxury">අර්ධ සුඛෝපභෝගී (Semi-Luxury)</option>
          <option value="Luxury">සුඛෝපභෝගී (Luxury / AC)</option>
          <option value="Expressway">අධිවේගී (Expressway)</option>
        </select>

        <!-- Operator Filter -->
        <span class="filter-label" id="filterOperatorLabel"><i class="fas fa-building"></i> ක්‍රියාකරු:</span>
        <select id="operatorFilterSelect" class="glass-select">
          <option value="all">සියලුම (SLTB &amp; Private)</option>
          <option value="SLTB">ලංගම (SLTB)</option>
          <option value="Private">පෞද්ගලික (Private)</option>
        </select>

        <!-- Sort By -->
        <span class="filter-label" id="filterSortLabel"><i class="fas fa-sort"></i> පෙළගැස්ම:</span>
        <select id="sortSelect" class="glass-select">
          <option value="time">පිටත්වීමේ වේලාව අනුව (By Time)</option>
          <option value="destination">ගමනාන්තය අනුව (By Destination)</option>
          <option value="route">මාර්ග අංකය අනුව (By Route)</option>
        </select>
      </div>
    </section>

    <!-- Results Header with View Mode Switcher & Per-Page Selector -->
    <div class="results-header-bar" id="timetableHeaderBar">
      <div class="results-left-group">
        <div class="results-count" id="resultsCount">ප්‍රතිඵල ගණනය කරමින්...</div>
        <span class="read-only-pill" id="passengerViewBadge">
          <i class="fas fa-eye"></i> <span id="passengerViewBadgeText">මගී දර්ශනය • බැලීමට සහ සෙවීමට පමණි</span>
        </span>
      </div>

      <div class="results-right-group">
        <!-- Items per page -->
        <div class="per-page-control">
          <span class="filter-label" id="perPageLabelText">පිටුවකට:</span>
          <select id="perPageSelect" class="glass-select glass-select-sm">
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
    <section id="faresSection" class="fares-panel" style="display: none;">
      <div class="fares-header">
        <h2 class="fares-title" id="faresSectionTitle">
          <i class="fas fa-coins" style="color: #fbbf24;"></i>
          <span id="faresSectionTitleText">2026 ජූලි 06 වාර්ෂික බස් ගාස්තු සංශෝධනය (Official Fares Hub)</span>
        </h2>
        <div class="fares-toolbar">
          <select id="faresRouteFilter" class="glass-select">
            <option value="all">සියලුම මාර්ග (All Routes)</option>
          </select>
          <select id="faresPerPageSelect" class="glass-select glass-select-sm" title="Per page">
            <option value="15" selected>15 / page</option>
            <option value="25">25 / page</option>
            <option value="50">50 / page</option>
          </select>
          <div class="search-input-wrapper" style="min-width: 240px;">
            <i class="fas fa-search search-icon"></i>
            <input type="text" id="faresSearchInput" class="glass-input" placeholder="ගාස්තු ලැයිස්තුව සොයන්න (Search fares)...">
          </div>
        </div>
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
            <div class="amount" id="calcNormalFare" style="color: var(--theme-primary);">රු. 0.00</div>
          </div>
          <div class="calc-result-item">
            <div class="label" id="calcSemiLabel">අර්ධ සුඛෝපභෝගී (Semi-Luxury)</div>
            <div class="amount" id="calcSemiFare" style="color: #fbbf24;">රු. 0.00</div>
          </div>
          <div class="calc-result-item">
            <div class="label" id="calcAcLabel">සුඛෝපභෝගී / අධිවේගී (A/C &amp; EX)</div>
            <div class="amount" id="calcAcFare" style="color: #34d399;">රු. 0.00</div>
          </div>
        </div>
      </div>

      <!-- Complete Paginated Fares Table (Read-only for Passengers) -->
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
      <div id="faresPagination" class="pagination-container"></div>
    </section>

    <!-- Footer -->
    <footer class="app-footer">
      <p id="footerLine1">ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ නිල බස් රථ කාලසටහන සහ ගාස්තු පද්ධතිය • SLTB &amp; NTC Synchronized</p>
      <p style="margin-top: 0.35rem; font-size: 0.78rem;" id="footerLine2">ලංගම ආසන වෙන්කිරීම සඳහා: <a href="http://sltb.eseat.lk" target="_blank" rel="noopener">sltb.eseat.lk</a> (අමතර ගාස්තුව රු. 110.00) • ජයමිණි ආසන වෙන්කිරීම: <a href="http://jayamini.com" target="_blank" rel="noopener">jayamini.com</a></p>
    </footer>

  </div>

  <!-- Toast Notification Container -->
  <div class="toast-container" id="toastContainer"></div>

  <!-- Scripts -->
  <script src="translations.js"></script>
  <script src="app.js"></script>
</body>
</html>
