<?php
require_once __DIR__ . '/includes/auth.php';

$currentUser = requireAuthPage('login.php');
$csrfToken = getCsrfToken();
$isAdmin = ($currentUser['role'] === 'admin');
?>
<!DOCTYPE html>
<html lang="si" data-theme="light" data-accent="purple">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex">
  <title>පාලන පුවරුව | Admin &amp; Staff Panel - EMB BUSES</title>
  <script>try { if (localStorage.getItem("theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch {}</script>
  <link rel="stylesheet" href="assets/fontawesome/css/all.min.css">
  <link rel="stylesheet" href="assets/vendor/singlish-to-sinhala-1.3.5/sinhala-toggle.css">
  <link rel="stylesheet" href="styles.css?v=ui23">
  <link rel="icon" type="image/svg+xml" href="icons/logo.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
</head>
<body class="admin-portal">
  <div class="ambient-glow ambient-1"></div>
  <div class="ambient-glow ambient-2"></div>
  <div class="ambient-glow ambient-3"></div>

  <div class="app-container">

    <!-- Admin Header -->
    <header class="glass-header">
      <div class="brand-wrapper">
        <div class="brand-icon-box">
          <img src="icons/logo.svg" alt="EMB BUSES Logo" class="brand-svg-logo">
        </div>
        <div>
          <h1 class="brand-title" id="adminBrandTitle">පාලන පුවරුව (Admin &amp; Staff Panel)</h1>
          <div class="brand-subtitle">
            <span class="staff-user-pill" id="headerStaffPill">
              <i class="fas fa-id-badge"></i>
              <span class="staff-user-text">
                <strong><?php echo h($currentUser['full_name']); ?></strong>
                (<span id="headerUsernameText"><?php echo h($currentUser['username']); ?></span> • <?php echo $isAdmin ? 'Admin' : 'Employee'; ?>)
              </span>
            </span>
          </div>
        </div>
      </div>

      <div class="header-actions">
        <!-- Language Switcher -->
        <div class="lang-switcher-glass">
          <button class="lang-btn active" id="langBtnSi" onclick="setAdminLanguage('si')">සිංහල</button>
          <button class="lang-btn" id="langBtnEn" onclick="setAdminLanguage('en')">English</button>
        </div>

        <!-- Admin-only theme switch -->
        <button type="button" class="admin-theme-switch" id="themeToggleBtn" role="switch" aria-checked="false" onclick="toggleTheme()">
          <span class="admin-theme-label" id="adminThemeLabel">Light</span>
          <span class="admin-theme-track" aria-hidden="true"><span class="admin-theme-thumb"><i class="fas fa-sun"></i></span></span>
        </button>

        <!-- Back to Passenger Portal -->
        <a href="index.php" class="glass-btn">
          <i class="fas fa-eye"></i>
          <span id="viewPublicBtnText">මගී ද්වාරය බලන්න</span>
        </a>

        <!-- Logout -->
        <a href="logout.php" class="glass-btn glass-btn-danger">
          <i class="fas fa-sign-out-alt"></i>
          <span id="adminLogoutText">පිටවීම</span>
        </a>
      </div>
    </header>

    <!-- Summary Metrics -->
    <section class="dashboard-grid">
      <div class="stat-card stat-card-blue">
        <div class="stat-icon stat-icon-blue"><i class="fas fa-bus"></i></div>
        <div class="stat-info">
          <div class="stat-value" id="admStatTotal">0</div>
          <div class="stat-label" id="admLblTotal">සමස්ත බස් වාර</div>
        </div>
      </div>
      <div class="stat-card stat-card-green">
        <div class="stat-icon stat-icon-green"><i class="fas fa-bolt"></i></div>
        <div class="stat-info">
          <div class="stat-value" id="admStatExpressway">0</div>
          <div class="stat-label" id="admLblExpressway">දක්ෂිණ අධිවේගී</div>
        </div>
      </div>
      <div class="stat-card stat-card-purple">
        <div class="stat-icon stat-icon-purple"><i class="fas fa-route"></i></div>
        <div class="stat-info">
          <div class="stat-value" id="admStatRoute03">0</div>
          <div class="stat-label" id="admLblRoute03">03 පරණ පාර</div>
        </div>
      </div>
      <div class="stat-card stat-card-amber">
        <div class="stat-icon stat-icon-amber"><i class="fas fa-road"></i></div>
        <div class="stat-info">
          <div class="stat-value" id="admStatRoute122">0</div>
          <div class="stat-label" id="admLblRoute122">122 අලුත් පාර</div>
        </div>
      </div>
      <div class="stat-card stat-card-indigo">
        <div class="stat-icon stat-icon-indigo"><i class="fas fa-coins"></i></div>
        <div class="stat-info">
          <div class="stat-value" id="admStatFares">0</div>
          <div class="stat-label" id="admLblFares">ගාස්තු සටහන්</div>
        </div>
      </div>
    </section>

    <!-- Admin Section Navigation Tabs -->
    <div class="glass-tabs-container">
      <div class="glass-tabs" role="tablist">
        <button type="button" class="glass-tab-btn active" id="adminTabBuses" role="tab" aria-selected="true" aria-controls="panel-buses" data-admin-tab="buses" onclick="switchAdminTab('buses')">
          <i class="fas fa-bus-alt"></i>
          <span id="admTabBusesText">බස් කාලසටහන් කළමනාකරණය</span>
        </button>
        <button type="button" class="glass-tab-btn" id="adminTabFares" role="tab" aria-selected="false" aria-controls="panel-fares" tabindex="-1" data-admin-tab="fares" onclick="switchAdminTab('fares')">
          <i class="fas fa-money-bill-wave"></i>
          <span id="admTabFaresText">2026 බස් ගාස්තු කළමනාකරණය</span>
        </button>
        <button type="button" class="glass-tab-btn" id="adminTabVisitors" role="tab" aria-selected="false" aria-controls="panel-visitors" tabindex="-1" data-admin-tab="visitors" onclick="switchAdminTab('visitors')">
          <i class="fas fa-chart-line"></i>
          <span id="admTabVisitorsText">වෙබ් පරිශීලකයින් (Web Users)</span>
        </button>
        <button type="button" class="glass-tab-btn" id="adminTabTools" role="tab" aria-selected="false" aria-controls="panel-tools" tabindex="-1" data-admin-tab="tools" onclick="switchAdminTab('tools')">
          <i class="fas fa-database"></i>
          <span id="admTabToolsText">Backup / Import / Reset</span>
        </button>
        <button type="button" class="glass-tab-btn" id="adminTabAccount" role="tab" aria-selected="false" aria-controls="panel-account" tabindex="-1" data-admin-tab="account" onclick="switchAdminTab('account')">
          <i class="fas fa-users-cog"></i>
          <span id="admTabAccountText"><?php echo $isAdmin ? 'ගිණුම් සහ සේවක කළමනාකරණය' : 'මුරපදය වෙනස් කිරීම'; ?></span>
        </button>
      </div>
    </div>

    <!-- PANEL 1: Bus Schedules Management -->
    <section id="panel-buses" class="admin-panel-section" role="tabpanel" aria-labelledby="adminTabBuses" tabindex="0">
      <div class="filter-search-panel">
        <div class="search-row">
          <div class="search-input-wrapper">
            <i class="fas fa-search search-icon"></i>
            <input type="text" id="admBusSearch" class="glass-input" aria-label="Search bus schedules" placeholder="ගමනාන්තය, බස් අංකය, මාර්ගය, නම සොයන්න...">
            <div class="singlish-search-embed" id="adminSinglishSearchEmbed" aria-label="Sinhala typing assistance"></div>
          </div>
          <button type="button" class="glass-btn fb-btn-facebook" id="admFbCaptionBtn" onclick="openFbCaptionModal('auto')" title="Facebook Post Caption සාරාංශය (FB Post Caption Summary)">
            <i class="fab fa-facebook-f"></i>
            <span id="admFbCaptionBtnText">FB Post Caption</span>
            <span class="filter-count-badge" id="fbSessionChangeCount" style="display: none;">0</span>
          </button>
          <button class="glass-btn glass-btn-primary" onclick="openBusModal()">
            <i class="fas fa-plus-circle"></i>
            <span id="admAddBusBtnText">නව බස් රථයක් එක්කරන්න</span>
          </button>
        </div>

        <div class="filter-chips-row">
          <select id="admBusCategory" class="glass-select" aria-label="Filter bus schedules by route">
            <option value="all">සියලු කාණ්ඩ (All Categories)</option>
            <option value="route03">03 පරණ පාර (Route 03)</option>
            <option value="route122">122 අලුත් පාර (Route 122)</option>
            <option value="expressway">දක්ෂිණ අධිවේගී (Expressway)</option>
            <option value="route69">69 කෑගල්ල/මහනුවර/උතුර</option>
            <option value="southern">දක්ෂිණ පුරවරය</option>
            <option value="uvawellassa">ඌව වෙල්ලස්ස</option>
            <option value="other">අනෙක් දුර ගමන්</option>
          </select>

          <select id="admBusDirection" class="glass-select" aria-label="Filter bus schedules by direction">
            <option value="all">සියලු දිශාවන් (All Directions)</option>
            <option value="from_embilipitiya">පිටත්වීම් (From Embilipitiya)</option>
            <option value="to_embilipitiya">ඇඹිලිපිටියට (To Embilipitiya)</option>
          </select>

          <select id="admBusService" class="glass-select" aria-label="Filter bus schedules by service type">
            <option value="all">සියලු සේවා (All Services)</option>
            <option value="Normal">Normal</option>
            <option value="Semi-Luxury">Semi-Luxury</option>
            <option value="Luxury">Luxury</option>
            <option value="Expressway">Expressway</option>
          </select>

          <select id="admBusSort" class="glass-select" aria-label="Sort bus schedules">
            <option value="time">වේලාව අනුව (By Time)</option>
            <option value="recent">මෑතදී යාවත්කාලීන කළ (Recently Updated)</option>
            <option value="destination">ගමනාන්තය අනුව (By Destination)</option>
          </select>

          <select id="admBusPerPage" class="glass-select glass-select-sm" aria-label="Bus schedules per page">
            <option value="10">10 / page</option>
            <option value="15" selected>15 / page</option>
            <option value="25">25 / page</option>
            <option value="50">50 / page</option>
          </select>
        </div>
      </div>

      <div class="fares-panel">
        <div class="table-responsive adm-bus-table-wrap" tabindex="0" role="region" aria-label="Bus schedule table, scroll horizontally to view all columns" data-scroll-hint-en="Swipe horizontally to view all columns" data-scroll-hint-si="සියලු තීරු බැලීමට පැත්තට අනුචලනය කරන්න">
          <table class="glass-table admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Route</th>
                <th>Direction</th>
                <th>Destination &amp; Via</th>
                <th>Bus / Plate</th>
                <th>Type</th>
                <th>Updated By</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody id="admBusTableBody"></tbody>
          </table>
        </div>
        <div id="admBusCardsList" class="adm-bus-cards-list bus-grid"></div>
        <div id="admBusPagination" class="pagination-container"></div>
      </div>
    </section>

    <!-- PANEL 2: Fares Management -->
    <section id="panel-fares" class="admin-panel-section" role="tabpanel" aria-labelledby="adminTabFares" tabindex="0" style="display: none;">
      <div class="fares-panel">
        <div class="fares-header">
          <h2 class="fares-title">
            <i class="fas fa-coins" style="color: #fbbf24;"></i>
            <span id="admFaresTitleText">2026 බස් ගාස්තු සංස්කරණය</span>
          </h2>
          <div class="fares-toolbar">
            <select id="admFareRouteFilter" class="glass-select" aria-label="Filter fares by route">
              <option value="all">All Routes</option>
            </select>
            <select id="admFarePerPage" class="glass-select glass-select-sm" aria-label="Fare records per page">
              <option value="15" selected>15 / page</option>
              <option value="25">25 / page</option>
              <option value="50">50 / page</option>
            </select>
            <div class="search-input-wrapper" style="min-width: 220px;">
              <i class="fas fa-search search-icon"></i>
              <input type="text" id="admFareSearch" class="glass-input" aria-label="Search fares" placeholder="Search fares...">
            </div>
            <button type="button" class="glass-btn fb-btn-facebook" onclick="openFbCaptionModal('full')" title="Facebook Post Caption සාරාංශය (FB Post Caption Summary)">
              <i class="fab fa-facebook-f"></i>
              <span id="admFaresFbBtnText">FB Post Caption</span>
            </button>
            <button class="glass-btn glass-btn-primary" onclick="openFareModal()">
              <i class="fas fa-plus-circle"></i>
              <span id="admAddFareBtnText">නව ගාස්තුවක් එක්කරන්න</span>
            </button>
          </div>
        </div>

        <div class="table-responsive" tabindex="0" role="region" aria-label="Fare table, scroll horizontally to view all columns" data-scroll-hint-en="Swipe horizontally to view all columns" data-scroll-hint-si="සියලු තීරු බැලීමට පැත්තට අනුචලනය කරන්න">
          <table class="glass-table admin-table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Segment / Destination</th>
                <th>Service Type</th>
                <th>Fare (LKR)</th>
                <th>Updated By</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody id="admFareTableBody"></tbody>
          </table>
        </div>
        <div id="admFarePagination" class="pagination-container"></div>
      </div>
    </section>

    <!-- PANEL 3: Web Users & Visitor Analytics -->
    <section id="panel-visitors" class="admin-panel-section" role="tabpanel" aria-labelledby="adminTabVisitors" tabindex="0" style="display: none;">
      <div class="fares-panel">
        <div class="fares-header">
          <h2 class="fares-title">
            <i class="fas fa-users" style="color: #34d399;"></i>
            <span id="admVisitorsTitleText">වෙබ් පරිශීලකයින් සහ පැමිණීම් (Web Users Analytics)</span>
          </h2>
          <button type="button" class="glass-btn glass-btn-primary glass-btn-sm" onclick="loadAdminVisitors()">
            <i class="fas fa-sync-alt"></i>
            <span id="admRefreshVisitorsText">යාවත්කාලීන කරන්න (Refresh)</span>
          </button>
        </div>

        <div class="dashboard-grid visitor-kpi-grid">
          <div class="stat-card stat-card-green">
            <div class="stat-icon stat-icon-green"><i class="fas fa-signal"></i></div>
            <div class="stat-info">
              <div class="stat-value" id="visActiveNow">0</div>
              <div class="stat-label" id="visLblActive">සක්‍රිය (Last 5 min)</div>
            </div>
          </div>
          <div class="stat-card stat-card-blue">
            <div class="stat-icon stat-icon-blue"><i class="fas fa-user-clock"></i></div>
            <div class="stat-info">
              <div class="stat-value" id="visTodayUsers">0</div>
              <div class="stat-label" id="visLblToday">අද පරිශීලකයින්</div>
            </div>
          </div>
          <div class="stat-card stat-card-amber">
            <div class="stat-icon stat-icon-amber"><i class="fas fa-calendar-week"></i></div>
            <div class="stat-info">
              <div class="stat-value" id="visWeekUsers">0</div>
              <div class="stat-label" id="visLblWeek">දින 7 පරිශීලකයින්</div>
            </div>
          </div>
          <div class="stat-card stat-card-purple">
            <div class="stat-icon stat-icon-purple"><i class="fas fa-globe"></i></div>
            <div class="stat-info">
              <div class="stat-value" id="visTotalUsers">0</div>
              <div class="stat-label" id="visLblTotal">මුළු පරිශීලකයින්</div>
            </div>
          </div>
        </div>

        <div class="visitor-breakdown-bar" id="visBreakdownBar">
          <span class="mini-pill" id="visTodayViewsPill">Today Views: 0</span>
          <span class="mini-pill" id="visTotalViewsPill">Total Views: 0</span>
          <span class="mini-pill" id="visDevicePill">Mobile: 0 • Desktop: 0</span>
          <span class="mini-pill" id="visLangPill">Sinhala: 0 • English: 0</span>
        </div>

        <div class="visitor-tables-grid">
          <div class="visitor-subpanel">
            <h3 class="visitor-subtitle" id="visDailyTitle">දෛනික සාරාංශය (Daily Breakdown)</h3>
            <div class="table-responsive" tabindex="0">
              <table class="glass-table">
                <thead>
                  <tr>
                    <th id="visThDate">දිනය (Date)</th>
                    <th id="visThUsers">පරිශීලකයින් (Users)</th>
                    <th id="visThViews">නැරඹුම් (Views)</th>
                  </tr>
                </thead>
                <tbody id="admVisitorsDailyBody"></tbody>
              </table>
            </div>
          </div>

          <div class="visitor-subpanel">
            <h3 class="visitor-subtitle" id="visRecentTitle">මෑත පැමිණි පරිශීලකයින් (Recent Web Users)</h3>
            <div class="table-responsive" tabindex="0">
              <table class="glass-table">
                <thead>
                  <tr>
                    <th id="visThVisitor">ID</th>
                    <th id="visThDevice">උපාංගය (Device)</th>
                    <th id="visThLang">භාෂාව</th>
                    <th id="visThTab">කොටස</th>
                    <th id="visThCount">Views</th>
                    <th id="visThLastSeen">අවසන් වරට</th>
                  </tr>
                </thead>
                <tbody id="admVisitorsRecentBody"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- PANEL 4: Backup / Import / Reset -->
    <section id="panel-tools" class="admin-panel-section" role="tabpanel" aria-labelledby="adminTabTools" tabindex="0" style="display: none;">
      <div class="tools-grid">
        <div class="tool-card">
          <div class="tool-icon stat-icon-blue"><i class="fas fa-file-export"></i></div>
          <h3 id="toolExportTitle">SQLite දත්ත Backup (JSON Export)</h3>
          <p id="toolExportDesc">සියලුම බස් කාලසටහන් සහ ගාස්තු දත්ත JSON ගොනුවක් ලෙස පරිගණකයට බාගත කරන්න.</p>
          <a href="api/admin_tools.php?action=export" class="glass-btn glass-btn-primary">
            <i class="fas fa-download"></i> <span>Export JSON Backup</span>
          </a>
        </div>

        <div class="tool-card">
          <div class="tool-icon stat-icon-green"><i class="fas fa-file-import"></i></div>
          <h3 id="toolImportTitle">දත්ත ගොනුවක් ආයාත කිරීම (JSON Import)</h3>
          <p id="toolImportDesc">කලින් සුරකින ලද JSON Backup ගොනුවක් මගින් SQLite දත්ත සමුදාය යාවත්කාලීන කරන්න.</p>
          <input type="file" id="admImportFile" accept=".json" style="display: none;">
          <button class="glass-btn glass-btn-success" onclick="document.getElementById('admImportFile').click()">
            <i class="fas fa-upload"></i> <span>Import JSON File</span>
          </button>
        </div>

        <?php if ($isAdmin): ?>
        <div class="tool-card">
          <div class="tool-icon stat-icon-amber"><i class="fas fa-history"></i></div>
          <h3 id="toolResetTitle">මුල් නිල දත්ත වලට යළි සකසන්න (Factory Reset)</h3>
          <p id="toolResetDesc">සියලුම සංස්කරණ ඉවත් කර මුල් නිල කාලසටහන (253 බස් රථ) සහ 2026 ගාස්තු (136) යළි පිහිටුවන්න.</p>
          <button class="glass-btn glass-btn-danger" onclick="resetFactoryDatabase()">
            <i class="fas fa-exclamation-triangle"></i> <span>Reset Factory Defaults</span>
          </button>
        </div>
        <?php endif; ?>
      </div>
    </section>

    <!-- PANEL 4: Account & Employee Management -->
    <section id="panel-account" class="admin-panel-section" role="tabpanel" aria-labelledby="adminTabAccount" tabindex="0" style="display: none;">
      <div class="account-grid">
        <div class="account-self-col" style="display: flex; flex-direction: column; gap: 1.25rem;">
          <!-- Change Own Username -->
          <div class="fares-panel" style="margin-bottom: 0;">
            <h2 class="fares-title" style="margin-bottom: 1rem;">
              <i class="fas fa-user-edit" style="color: var(--theme-primary);"></i>
              <span id="chgUserTitle">පරිශීලක නාමය වෙනස් කිරීම (Change Username)</span>
            </h2>
            <form id="changeUsernameForm" class="modal-form">
              <div class="form-group">
                <label for="newUsernameInput" id="lblNewUsername">නව පරිශීලක නාමය (New Username)* :</label>
                <input type="text" id="newUsernameInput" pattern="[A-Za-z0-9_.-]{3,32}" value="<?php echo h($currentUser['username']); ?>" required>
              </div>
              <div class="form-group">
                <label for="usernameCurPwd" id="lblUsernamePwd">වත්මන් මුරපදය (Current Password)* :</label>
                <input type="password" id="usernameCurPwd" required>
              </div>
              <button type="submit" class="glass-btn glass-btn-primary">
                <i class="fas fa-user-check"></i> <span id="btnSaveUsernameText">Update Username</span>
              </button>
            </form>
          </div>

          <!-- Change Own Password -->
          <div class="fares-panel" style="margin-bottom: 0;">
            <h2 class="fares-title" style="margin-bottom: 1rem;">
              <i class="fas fa-key" style="color: var(--theme-primary);"></i>
              <span id="chgPwdTitle">මගේ මුරපදය වෙනස් කිරීම (Change My Password)</span>
            </h2>
            <form id="changePasswordForm" class="modal-form">
              <div class="form-group">
                <label for="curPwd">වත්මන් මුරපදය (Current Password)</label>
                <input type="password" id="curPwd" required>
              </div>
              <div class="form-group">
                <label for="newPwd">නව මුරපදය (New Password - min 6 chars)</label>
                <input type="password" id="newPwd" minlength="6" required>
              </div>
              <div class="form-group">
                <label for="confirmPwd">නව මුරපදය තහවුරු කරන්න (Confirm New Password)</label>
                <input type="password" id="confirmPwd" minlength="6" required>
              </div>
              <button type="submit" class="glass-btn glass-btn-primary">
                <i class="fas fa-save"></i> <span>Update Password</span>
              </button>
            </form>
          </div>
        </div>

        <?php if ($isAdmin): ?>
        <!-- Employee Accounts Management (Admin Only) -->
        <div class="fares-panel">
          <div class="fares-header">
            <h2 class="fares-title">
              <i class="fas fa-users" style="color: #34d399;"></i>
              <span id="empMgmtTitle">සේවක ගිණුම් කළමනාකරණය (Staff Accounts)</span>
            </h2>
            <button class="glass-btn glass-btn-primary glass-btn-sm" onclick="openUserModal()">
              <i class="fas fa-user-plus"></i> <span>Add Staff</span>
            </button>
          </div>
          <div class="table-responsive" tabindex="0" role="region" aria-label="Staff accounts table, scroll horizontally to view all columns" data-scroll-hint-en="Swipe horizontally to view all columns" data-scroll-hint-si="සියලු තීරු බැලීමට පැත්තට අනුචලනය කරන්න">
            <table class="glass-table admin-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th style="text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody id="admUsersTableBody"></tbody>
            </table>
          </div>
        </div>
        <?php endif; ?>
      </div>
    </section>

  </div>

  <!-- Modal: Add / Edit Bus -->
  <div class="modal-overlay" id="busModal">
    <div class="glass-modal">
      <div class="modal-header">
        <h3 class="modal-title" id="busModalTitle"><i class="fas fa-bus"></i> බස් කාලසටහන</h3>
        <button type="button" class="modal-close-btn" onclick="closeBusModal()" aria-label="Close dialog"><i class="fas fa-times" aria-hidden="true"></i></button>
      </div>
      <form id="busForm" class="modal-form">
        <input type="hidden" id="formBusId">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formTime">පිටත්වීමේ වේලාව (Time)* :</label>
            <input type="text" id="formTime" placeholder="06:45" data-dialog-initial-focus required>
          </div>
          <div class="form-group">
            <label for="formRoute">මාර්ග අංකය (Route No)* :</label>
            <input type="text" id="formRoute" placeholder="03, 122, EX, 69" required>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formCategory">කාණ්ඩය (Category)* :</label>
            <select id="formCategory" required>
              <option value="route03">03 පරණ පාර (Route 03 Low-Level Road)</option>
              <option value="route122">122 අලුත් පාර (Route 122 High-Level Road)</option>
              <option value="expressway">දක්ෂිණ අධිවේගී (Expressway)</option>
              <option value="route69">69 මහනුවර/කෑගල්ල/උතුර</option>
              <option value="southern">දක්ෂිණ පුරවරය (Southern)</option>
              <option value="uvawellassa">ඌව වෙල්ලස්ස (Uva Wellassa)</option>
              <option value="other">අනෙක් දුර ගමන් (Other)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="formDirection">දිශාව (Direction)* :</label>
            <select id="formDirection" required>
              <option value="from_embilipitiya">ඇඹිලිපිටියෙන් පිටත්වීම (From Embilipitiya)</option>
              <option value="to_embilipitiya">ඇඹිලිපිටිය දෙසට (To Embilipitiya)</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formOrigin">ආරම්භක ස්ථානය (Origin):</label>
            <input type="text" id="formOrigin" placeholder="ඇඹිලිපිටිය">
          </div>
          <div class="form-group">
            <label for="formDestination">ගමනාන්තය (Destination)* :</label>
            <input type="text" id="formDestination" placeholder="කොළඹ (පිටකොටුව)" required>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formBusName">බස් රථයේ නම (Bus Name):</label>
            <input type="text" id="formBusName" placeholder="Singhegiri Transport">
          </div>
          <div class="form-group">
            <label for="formBusNumber">ලියාපදිංචි අංකය (Plate No):</label>
            <input type="text" id="formBusNumber" placeholder="NB-8042">
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formOperator">ක්‍රියාකරු (Operator)* :</label>
            <select id="formOperator" required>
              <option value="Private">Private</option>
              <option value="SLTB">SLTB</option>
            </select>
          </div>
          <div class="form-group">
            <label for="formServiceType">සේවා වර්ගය (Service Type)* :</label>
            <select id="formServiceType" required>
              <option value="Normal">Normal</option>
              <option value="Semi-Luxury">Semi-Luxury</option>
              <option value="Luxury">Luxury</option>
              <option value="Expressway">Expressway</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="formRouteName">සම්පූර්ණ මාර්ග නාමය (Full Route Title):</label>
          <input type="text" id="formRouteName">
        </div>
        <div class="form-group">
          <label for="formVia">හරහා ගමන් ගන්නා නගර (Via Towns):</label>
          <input type="text" id="formVia">
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formBookingPhone">දුරකථන අංක (Booking Phone):</label>
            <input type="text" id="formBookingPhone" placeholder="0764253700 | 0772274165">
          </div>
          <div class="form-group">
            <label for="formBookingLink">වෙබ් සබැඳිය (Booking Link):</label>
            <input type="url" id="formBookingLink" placeholder="http://sltb.eseat.lk">
          </div>
        </div>
        <div class="form-group">
          <label for="formNotes">විශේෂ සටහන් (Special Notes):</label>
          <textarea id="formNotes" rows="2"></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="glass-btn" onclick="closeBusModal()">Cancel</button>
          <button type="submit" class="glass-btn glass-btn-primary"><i class="fas fa-save"></i> Save Schedule</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Facebook Post Caption Summary Generator -->
  <div class="modal-overlay" id="fbCaptionModal">
    <div class="glass-modal fb-caption-modal">
      <div class="modal-header">
        <h3 class="modal-title" id="fbModalTitle">
          <i class="fab fa-facebook-square" style="color: #60a5fa;"></i>
          <span id="fbModalTitleText">Facebook Post Caption සාරාංශය</span>
        </h3>
        <button type="button" class="modal-close-btn" onclick="closeFbCaptionModal()" title="Close" aria-label="Close dialog"><i class="fas fa-times" aria-hidden="true"></i></button>
      </div>

      <div class="modal-form">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="fbSourceSelect" id="fbSourceLabel">ඇතුළත් කළ යුතු කාලසටහන් (Source):</label>
            <select id="fbSourceSelect" data-dialog-initial-focus onchange="loadAndBuildFbCaption()">
              <option value="full" selected>සම්පූර්ණ කාලසටහන සහ 2026 ගාස්තු (Full Timetable &amp; Fares Post)</option>
              <option value="filtered">දැනට පෙරහන් කළ කාණ්ඩය / ලැයිස්තුව (Current Route / Filtered View)</option>
              <option value="session">මෙම සැසියේ වෙනස් කළ බස් රථ (Session Changes Only)</option>
              <option value="today">අද යාවත්කාලීන කළ බස් රථ (Updated Today)</option>
              <option value="recent">මෑතදී යාවත්කාලීන කළ 15 (Recent 15 Updates)</option>
              <option value="single" id="fbSingleOption" style="display: none;">තෝරාගත් බස් රථය (Selected Bus)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="fbLangSelect" id="fbLangLabel">Caption භාෂාව (Post Language):</label>
            <select id="fbLangSelect" onchange="buildFbCaption()">
              <option value="si" selected>සිංහල නිල ආකෘතිය (Official FB Format)</option>
              <option value="en">English Format</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label for="fbCustomNote" id="fbNoteLabel">විශේෂ නිවේදනය / සටහන (Optional Header Note):</label>
          <input type="text" id="fbCustomNote" oninput="buildFbCaption()" placeholder="උදා: අද සිට ක්‍රියාත්මක වන නව වේලාවන් / Updated schedule effective today...">
        </div>

        <div class="fb-options-row">
          <label class="fb-check-pill">
            <input type="checkbox" id="fbOptShowVia" checked onchange="buildFbCaption()">
            <span id="fbOptViaText">හරහා (Via Route)</span>
          </label>
          <label class="fb-check-pill">
            <input type="checkbox" id="fbOptShowDetails" checked onchange="buildFbCaption()">
            <span id="fbOptDetailsText">බස් නම / අංකය / සටහන් (Bus Details)</span>
          </label>
          <label class="fb-check-pill">
            <input type="checkbox" id="fbOptShowBooking" checked onchange="buildFbCaption()">
            <span id="fbOptBookingText">දුරකථන / ආසන වෙන්කිරීම් (Booking)</span>
          </label>
          <label class="fb-check-pill">
            <input type="checkbox" id="fbOptIncludeFares" checked onchange="buildFbCaption()">
            <span id="fbOptFaresText">2026 බස් ගාස්තු (Include Fares)</span>
          </label>
        </div>

        <div class="form-group">
          <div class="fb-caption-meta" style="margin-bottom: 0.35rem;">
            <label for="fbCaptionTextarea" style="margin-bottom: 0;" id="fbPreviewLabel">Facebook Post Caption (සෘජුවම Copy කර Paste කරන්න):</label>
            <span id="fbCaptionMetaCount">0 items • 0 chars</span>
          </div>
          <textarea id="fbCaptionTextarea" class="fb-caption-textarea" rows="16" oninput="updateFbCharCount()"></textarea>
        </div>

        <div class="modal-footer" style="justify-content: space-between;">
          <button type="button" class="glass-btn glass-btn-danger glass-btn-sm" id="fbClearSessionBtn" onclick="clearFbSessionChanges()" style="display: none;">
            <i class="fas fa-eraser"></i> <span id="fbClearBtnText">Clear Session Changes</span>
          </button>
          <div style="display: flex; gap: 0.6rem; margin-left: auto; flex-wrap: wrap;">
            <button type="button" class="glass-btn" onclick="loadAndBuildFbCaption()">
              <i class="fas fa-sync-alt"></i> <span id="fbRefreshBtnText">Refresh</span>
            </button>
            <button type="button" class="glass-btn fb-btn-facebook" onclick="copyFbCaption()">
              <i class="fas fa-copy"></i> <span id="fbCopyBtnText">Copy Caption</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal: Add / Edit Fare -->
  <div class="modal-overlay" id="fareModal">
    <div class="glass-modal" style="max-width: 520px;">
      <div class="modal-header">
        <h3 class="modal-title" id="fareModalTitle"><i class="fas fa-coins"></i> ගාස්තු සංස්කරණය</h3>
        <button type="button" class="modal-close-btn" onclick="closeFareModal()" aria-label="Close dialog"><i class="fas fa-times" aria-hidden="true"></i></button>
      </div>
      <form id="fareForm" class="modal-form">
        <input type="hidden" id="formFareId">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formFareRoute">Route No* :</label>
            <input type="text" id="formFareRoute" placeholder="3-1, 122, EX" data-dialog-initial-focus required>
          </div>
          <div class="form-group">
            <label for="formFareType">Service Type* :</label>
            <select id="formFareType" required>
              <option value="Normal">Normal (N)</option>
              <option value="Semi-Luxury">Semi-Luxury (S)</option>
              <option value="Luxury">Luxury (A/C)</option>
              <option value="Expressway">Expressway (EX)</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="formFareSegment">Segment / Destination* :</label>
          <input type="text" id="formFareSegment" placeholder="කොළඹ - ඇඹිලිපිටිය" required>
        </div>
        <div class="form-group">
          <label for="formFareAmount">Fare Amount (LKR)* :</label>
          <input type="number" id="formFareAmount" step="0.01" min="0" required>
        </div>
        <div class="modal-footer">
          <button type="button" class="glass-btn" onclick="closeFareModal()">Cancel</button>
          <button type="submit" class="glass-btn glass-btn-primary"><i class="fas fa-save"></i> Save Fare</button>
        </div>
      </form>
    </div>
  </div>

  <?php if ($isAdmin): ?>
  <!-- Modal: Add Employee User -->
  <div class="modal-overlay" id="userModal">
    <div class="glass-modal" style="max-width: 480px;">
      <div class="modal-header">
        <h3 class="modal-title" id="userModalTitle"><i class="fas fa-user-plus"></i> නව සේවක ගිණුමක් (Create Staff User)</h3>
        <button type="button" class="modal-close-btn" onclick="closeUserModal()" aria-label="Close dialog"><i class="fas fa-times" aria-hidden="true"></i></button>
      </div>
      <form id="userForm" class="modal-form">
        <div class="form-group">
          <label for="uUsername">Username* :</label>
          <input type="text" id="uUsername" pattern="[A-Za-z0-9_.-]{3,32}" placeholder="staff01" data-dialog-initial-focus required>
        </div>
        <div class="form-group">
          <label for="uFullName">Full Name* :</label>
          <input type="text" id="uFullName" placeholder="Kamal Perera" required>
        </div>
        <div class="form-group">
          <label for="uRole">Role* :</label>
          <select id="uRole">
            <option value="employee">Employee (Can Add / Edit / Delete Bus &amp; Fares)</option>
            <option value="admin">Admin (Full Control + Staff Accounts)</option>
          </select>
        </div>
        <div class="form-group">
          <label for="uPassword">Password (min 6 chars)* :</label>
          <input type="password" id="uPassword" minlength="6" required>
        </div>
        <div class="modal-footer">
          <button type="button" class="glass-btn" onclick="closeUserModal()">Cancel</button>
          <button type="submit" class="glass-btn glass-btn-primary"><i class="fas fa-user-check"></i> Create Account</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Edit User Username & Full Name -->
  <div class="modal-overlay" id="editUserModal">
    <div class="glass-modal" style="max-width: 460px;">
      <div class="modal-header">
        <h3 class="modal-title" id="editUserTitle"><i class="fas fa-user-edit"></i> <span id="editUserModalTitle">ගිණුම සංස්කරණය (Change Username / Name)</span></h3>
        <button type="button" class="modal-close-btn" onclick="closeEditUserModal()" aria-label="Close dialog"><i class="fas fa-times" aria-hidden="true"></i></button>
      </div>
      <form id="editUserForm" class="modal-form">
        <input type="hidden" id="editUserId">
        <div class="form-group">
          <label for="editUUsername">Username (3-32 chars)* :</label>
          <input type="text" id="editUUsername" pattern="[A-Za-z0-9_.-]{3,32}" data-dialog-initial-focus required>
        </div>
        <div class="form-group">
          <label for="editUFullName">Full Name* :</label>
          <input type="text" id="editUFullName" required>
        </div>
        <div class="modal-footer">
          <button type="button" class="glass-btn" onclick="closeEditUserModal()">Cancel</button>
          <button type="submit" class="glass-btn glass-btn-primary"><i class="fas fa-save"></i> Save Changes</button>
        </div>
      </form>
    </div>
  </div>
  <?php endif; ?>

  <dialog class="admin-action-dialog" id="adminConfirmDialog" aria-labelledby="adminConfirmTitle" aria-describedby="adminConfirmDescription">
    <h2 id="adminConfirmTitle"></h2>
    <p id="adminConfirmDescription"></p>
    <form method="dialog" class="modal-footer">
      <button class="glass-btn" value="cancel" formnovalidate id="adminConfirmCancel">Cancel</button>
      <button class="glass-btn glass-btn-danger" value="confirm" id="adminConfirmAccept">Confirm</button>
    </form>
  </dialog>

  <dialog class="admin-action-dialog" id="adminPasswordDialog" aria-labelledby="adminPasswordTitle" aria-describedby="adminPasswordDescription">
    <h2 id="adminPasswordTitle"></h2>
    <p id="adminPasswordDescription"></p>
    <form id="adminPasswordForm">
      <label for="adminPasswordInput" id="adminPasswordLabel"></label>
      <input id="adminPasswordInput" type="password" minlength="6" autocomplete="new-password" required>
      <div class="modal-footer">
        <button type="button" class="glass-btn" id="adminPasswordCancel">Cancel</button>
        <button type="submit" class="glass-btn glass-btn-primary" id="adminPasswordAccept">Save password</button>
      </div>
    </form>
  </dialog>

  <div class="toast-container" id="toastContainer" role="status" aria-live="polite" aria-atomic="true"></div>

  <script>
    window.ADMIN_BOOT = <?php echo json_encode([
      'csrfToken' => $csrfToken,
      'user' => [
        'id' => (int)$currentUser['id'],
        'username' => $currentUser['username'],
        'fullName' => $currentUser['full_name'],
        'role' => $currentUser['role'],
      ],
    ], JSON_UNESCAPED_UNICODE); ?>;
  </script>
  <script>window.SINGLISH_NO_AUTO_INIT = true;</script>
  <script src="assets/vendor/singlish-to-sinhala-1.3.5/singlish-to-sinhala.min.js"></script>
  <script src="translations.js?v=ui23"></script>
  <script src="admin.js?v=ui23"></script>
  <script src="interface.js?v=ui23"></script>
</body>
</html>
