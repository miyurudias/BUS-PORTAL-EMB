<?php
require_once __DIR__ . '/includes/auth.php';

$currentUser = requireAuthPage('login.php');
$csrfToken = getCsrfToken();
$isAdmin = ($currentUser['role'] === 'admin');
?>
<!DOCTYPE html>
<html lang="si" data-theme="dark" data-accent="jade">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>පාලන පුවරුව | Admin &amp; Staff Panel - Embilipitiya Bus Portal</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Sinhala:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <link rel="stylesheet" href="styles.css">
  <link rel="icon" type="image/svg+xml" href="icons/icon.svg">
</head>
<body>
  <div class="ambient-glow ambient-1"></div>
  <div class="ambient-glow ambient-2"></div>
  <div class="ambient-glow ambient-3"></div>

  <div class="app-container">

    <!-- Admin Header -->
    <header class="glass-header">
      <div class="brand-wrapper">
        <div class="brand-icon-box">
          <i class="fas fa-user-shield"></i>
        </div>
        <div>
          <h1 class="brand-title" id="adminBrandTitle">පාලන පුවරුව (Admin &amp; Staff Panel)</h1>
          <div class="brand-subtitle">
            <span class="staff-user-pill">
              <i class="fas fa-id-badge"></i>
              <strong><?php echo h($currentUser['full_name']); ?></strong>
              (<?php echo h($currentUser['username']); ?> • <?php echo $isAdmin ? 'Admin' : 'Employee'; ?>)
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

        <!-- Color Theme Picker Dropdown -->
        <div class="color-picker-dropdown">
          <button class="glass-btn glass-btn-icon" id="colorPickerToggle" onclick="toggleColorPicker(event)" title="Theme Colour">
            <i class="fas fa-palette"></i>
          </button>
          <div class="color-picker-menu" id="colorPickerMenu">
            <div class="color-picker-header">
              <i class="fas fa-palette"></i>
              <span>Theme Colour</span>
            </div>
            <div class="color-option-item" data-color="jade" onclick="setAccentColor('jade')"><span class="color-dot dot-jade"></span><span class="color-name">Jade (ජේඩ් කොළ)</span></div>
            <div class="color-option-item" data-color="blue" onclick="setAccentColor('blue')"><span class="color-dot dot-blue"></span><span class="color-name">Ocean Blue</span></div>
            <div class="color-option-item" data-color="purple" onclick="setAccentColor('purple')"><span class="color-dot dot-purple"></span><span class="color-name">Amethyst</span></div>
            <div class="color-option-item" data-color="ruby" onclick="setAccentColor('ruby')"><span class="color-dot dot-ruby"></span><span class="color-name">Ruby</span></div>
            <div class="color-option-item" data-color="amber" onclick="setAccentColor('amber')"><span class="color-dot dot-amber"></span><span class="color-name">Amber</span></div>
            <div class="color-option-item" data-color="cyan" onclick="setAccentColor('cyan')"><span class="color-dot dot-cyan"></span><span class="color-name">Cyber Cyan</span></div>
          </div>
        </div>

        <!-- Theme Toggle -->
        <button class="glass-btn glass-btn-icon" id="themeToggleBtn" onclick="toggleTheme()" title="Light/Dark">
          <i class="fas fa-sun"></i>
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
        <button class="glass-tab-btn active" data-admin-tab="buses" onclick="switchAdminTab('buses')">
          <i class="fas fa-bus-alt"></i>
          <span id="admTabBusesText">බස් කාලසටහන් කළමනාකරණය</span>
        </button>
        <button class="glass-tab-btn" data-admin-tab="fares" onclick="switchAdminTab('fares')">
          <i class="fas fa-money-bill-wave"></i>
          <span id="admTabFaresText">2026 බස් ගාස්තු කළමනාකරණය</span>
        </button>
        <button class="glass-tab-btn" data-admin-tab="tools" onclick="switchAdminTab('tools')">
          <i class="fas fa-database"></i>
          <span id="admTabToolsText">Backup / Import / Reset</span>
        </button>
        <button class="glass-tab-btn" data-admin-tab="account" onclick="switchAdminTab('account')">
          <i class="fas fa-users-cog"></i>
          <span id="admTabAccountText"><?php echo $isAdmin ? 'ගිණුම් සහ සේවක කළමනාකරණය' : 'මුරපදය වෙනස් කිරීම'; ?></span>
        </button>
      </div>
    </div>

    <!-- PANEL 1: Bus Schedules Management -->
    <section id="panel-buses" class="admin-panel-section">
      <div class="filter-search-panel">
        <div class="search-row">
          <div class="search-input-wrapper">
            <i class="fas fa-search search-icon"></i>
            <input type="text" id="admBusSearch" class="glass-input" placeholder="ගමනාන්තය, බස් අංකය, මාර්ගය, නම සොයන්න...">
          </div>
          <button class="glass-btn glass-btn-primary" onclick="openBusModal()">
            <i class="fas fa-plus-circle"></i>
            <span id="admAddBusBtnText">නව බස් රථයක් එක්කරන්න</span>
          </button>
        </div>

        <div class="filter-chips-row">
          <select id="admBusCategory" class="glass-select">
            <option value="all">සියලු කාණ්ඩ (All Categories)</option>
            <option value="route03">03 පරණ පාර (Route 03)</option>
            <option value="route122">122 අලුත් පාර (Route 122)</option>
            <option value="expressway">දක්ෂිණ අධිවේගී (Expressway)</option>
            <option value="route69">69 කෑගල්ල/මහනුවර/උතුර</option>
            <option value="southern">දක්ෂිණ පුරවරය</option>
            <option value="uvawellassa">ඌව වෙල්ලස්ස</option>
            <option value="other">අනෙක් දුර ගමන්</option>
          </select>

          <select id="admBusDirection" class="glass-select">
            <option value="all">සියලු දිශාවන් (All Directions)</option>
            <option value="from_embilipitiya">පිටත්වීම් (From Embilipitiya)</option>
            <option value="to_embilipitiya">ඇඹිලිපිටියට (To Embilipitiya)</option>
          </select>

          <select id="admBusService" class="glass-select">
            <option value="all">සියලු සේවා (All Services)</option>
            <option value="Normal">Normal</option>
            <option value="Semi-Luxury">Semi-Luxury</option>
            <option value="Luxury">Luxury</option>
            <option value="Expressway">Expressway</option>
          </select>

          <select id="admBusSort" class="glass-select">
            <option value="time">වේලාව අනුව (By Time)</option>
            <option value="recent">මෑතදී යාවත්කාලීන කළ (Recently Updated)</option>
            <option value="destination">ගමනාන්තය අනුව (By Destination)</option>
          </select>

          <select id="admBusPerPage" class="glass-select glass-select-sm">
            <option value="10">10 / page</option>
            <option value="15" selected>15 / page</option>
            <option value="25">25 / page</option>
            <option value="50">50 / page</option>
          </select>
        </div>
      </div>

      <div class="fares-panel">
        <div class="table-responsive">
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
        <div id="admBusPagination" class="pagination-container"></div>
      </div>
    </section>

    <!-- PANEL 2: Fares Management -->
    <section id="panel-fares" class="admin-panel-section" style="display: none;">
      <div class="fares-panel">
        <div class="fares-header">
          <h2 class="fares-title">
            <i class="fas fa-coins" style="color: #fbbf24;"></i>
            <span id="admFaresTitleText">2026 බස් ගාස්තු සංස්කරණය</span>
          </h2>
          <div class="fares-toolbar">
            <select id="admFareRouteFilter" class="glass-select">
              <option value="all">All Routes</option>
            </select>
            <select id="admFarePerPage" class="glass-select glass-select-sm">
              <option value="15" selected>15 / page</option>
              <option value="25">25 / page</option>
              <option value="50">50 / page</option>
            </select>
            <div class="search-input-wrapper" style="min-width: 220px;">
              <i class="fas fa-search search-icon"></i>
              <input type="text" id="admFareSearch" class="glass-input" placeholder="Search fares...">
            </div>
            <button class="glass-btn glass-btn-primary" onclick="openFareModal()">
              <i class="fas fa-plus-circle"></i>
              <span id="admAddFareBtnText">නව ගාස්තුවක් එක්කරන්න</span>
            </button>
          </div>
        </div>

        <div class="table-responsive">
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

    <!-- PANEL 3: Backup / Import / Reset -->
    <section id="panel-tools" class="admin-panel-section" style="display: none;">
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
    <section id="panel-account" class="admin-panel-section" style="display: none;">
      <div class="account-grid">
        <!-- Change Own Password -->
        <div class="fares-panel">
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
          <div class="table-responsive">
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
        <button class="modal-close-btn" onclick="closeBusModal()"><i class="fas fa-times"></i></button>
      </div>
      <form id="busForm" class="modal-form">
        <input type="hidden" id="formBusId">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formTime">පිටත්වීමේ වේලාව (Time)* :</label>
            <input type="text" id="formTime" placeholder="06:45" required>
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
              <option value="route03">03 පරණ පාර (Route 03 Old Road)</option>
              <option value="route122">122 අලුත් පාර (Route 122 New Road)</option>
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

  <!-- Modal: Add / Edit Fare -->
  <div class="modal-overlay" id="fareModal">
    <div class="glass-modal" style="max-width: 520px;">
      <div class="modal-header">
        <h3 class="modal-title" id="fareModalTitle"><i class="fas fa-coins"></i> ගාස්තු සංස්කරණය</h3>
        <button class="modal-close-btn" onclick="closeFareModal()"><i class="fas fa-times"></i></button>
      </div>
      <form id="fareForm" class="modal-form">
        <input type="hidden" id="formFareId">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="formFareRoute">Route No* :</label>
            <input type="text" id="formFareRoute" placeholder="3-1, 122, EX" required>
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
        <h3 class="modal-title"><i class="fas fa-user-plus"></i> නව සේවක ගිණුමක් (Create Staff User)</h3>
        <button class="modal-close-btn" onclick="closeUserModal()"><i class="fas fa-times"></i></button>
      </div>
      <form id="userForm" class="modal-form">
        <div class="form-group">
          <label for="uUsername">Username* :</label>
          <input type="text" id="uUsername" pattern="[A-Za-z0-9_.-]{3,32}" placeholder="staff01" required>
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
  <?php endif; ?>

  <div class="toast-container" id="toastContainer"></div>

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
  <script src="translations.js"></script>
  <script src="admin.js"></script>
</body>
</html>
