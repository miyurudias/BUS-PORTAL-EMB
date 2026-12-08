<?php
require_once __DIR__ . '/includes/auth.php';

startSecureSession();
if (isLoggedIn()) {
    header('Location: admin.php');
    exit;
}

$error = '';
$loggedOut = isset($_GET['logged_out']);
$usernameValue = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $token = $_POST['csrf_token'] ?? '';
    $username = trim((string)($_POST['username'] ?? ''));
    $password = (string)($_POST['password'] ?? '');
    $usernameValue = $username;

    if (!verifyCsrfToken($token)) {
        $error = 'ආරක්ෂක සැසිය කල් ඉකුත් වී ඇත. කරුණාකර නැවත උත්සාහ කරන්න. (Session expired, please try again.)';
    } elseif ($username === '' || $password === '') {
        $error = 'කරුණාකර පරිශීලක නාමය සහ මුරපදය ඇතුළත් කරන්න. (Username and password are required.)';
    } elseif (($waitSecs = getLoginLockoutRemaining($username)) > 0) {
        $waitMins = max(1, (int)ceil($waitSecs / 60));
        $error = "පිවිසුම් උත්සාහයන් වැඩි බැවින් මිනිත්තු {$waitMins}ක් රැඳී සිට නැවත උත්සාහ කරන්න. (Too many failed attempts. Please wait {$waitMins} min.)";
    } else {
        $user = loginUser($username, $password);
        if ($user !== null) {
            header('Location: admin.php');
            exit;
        }
        $error = 'වැරදි පරිශීලක නාමයක් හෝ මුරපදයකි, නැතහොත් ගිණුම අක්‍රිය කර ඇත. (Invalid credentials or disabled account.)';
    }
}

$csrfToken = getCsrfToken();
?>
<!DOCTYPE html>
<html lang="si" data-theme="light" data-accent="purple">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <meta name="robots" content="noindex">
  <title>සේවක පිවිසුම | Staff Login - EMB BUSES</title>
  <script>try { if (localStorage.getItem("theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch {}</script>
  <link rel="stylesheet" href="assets/fontawesome/css/all.min.css">
  <link rel="stylesheet" href="styles.css?v=ui68">
  <link rel="stylesheet" href="revamp.css?v=26">
  <link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">
  <link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="icons/favicon-16.png">
</head>
<body class="auth-body">
  <div class="ambient-glow ambient-1"></div>
  <div class="ambient-glow ambient-2"></div>
  <div class="ambient-glow ambient-3"></div>

  <div class="auth-container">
    <div class="auth-card">
      <div class="auth-top-bar">
        <a href="index.php" class="glass-btn glass-btn-sm">
          <i class="fas fa-arrow-left"></i>
          <span id="backToPortalText">මගී ද්වාරයට (Back)</span>
        </a>
        <div class="lang-switcher-glass">
          <button type="button" class="lang-btn active" id="authLangSi" onclick="setAuthLang('si')">සිංහල</button>
          <button type="button" class="lang-btn" id="authLangEn" onclick="setAuthLang('en')">English</button>
        </div>
      </div>

      <div class="auth-brand">
        <div class="brand-icon-box auth-logo">
          <img src="icons/icon-192.png" alt="EMB BUSES Logo" class="brand-svg-logo">
        </div>
        <h1 class="auth-title" id="authTitle">කාර්ය මණ්ඩල පිවිසුම</h1>
        <p class="auth-subtitle" id="authSubtitle">බස් කාලසටහන් සහ ගාස්තු යාවත්කාලීන කිරීමේ පාලන පුවරුව</p>
      </div>

      <?php if ($loggedOut): ?>
        <div class="auth-alert auth-alert-success">
          <i class="fas fa-check-circle"></i>
          <span id="loggedOutMsg">ඔබ සාර්ථකව පද්ධතියෙන් පිටවී ඇත. (Successfully logged out.)</span>
        </div>
      <?php endif; ?>

      <?php if ($error !== ''): ?>
        <div class="auth-alert auth-alert-danger">
          <i class="fas fa-exclamation-circle"></i>
          <span><?php echo h($error); ?></span>
        </div>
      <?php endif; ?>

      <form method="POST" action="login.php" class="auth-form" autocomplete="on">
        <input type="hidden" name="csrf_token" value="<?php echo h($csrfToken); ?>">

        <div class="form-group">
          <label for="username" id="lblUsername"><i class="fas fa-user"></i> පරිශීලක නාමය (Username)</label>
          <input type="text" id="username" name="username" autocomplete="username" value="<?php echo h($usernameValue); ?>" placeholder="username" required autofocus>
        </div>

        <div class="form-group">
          <label for="password" id="lblPassword"><i class="fas fa-lock"></i> මුරපදය (Password)</label>
          <div class="password-input-wrap">
            <input type="password" id="password" name="password" autocomplete="current-password" placeholder="••••••••" required>
            <button type="button" class="pwd-eye-btn" id="passwordToggle" onclick="togglePwdVisibility()" title="Show/Hide Password" aria-label="Show password" aria-pressed="false">
              <i class="far fa-eye" id="pwdEyeIcon" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <button type="submit" class="glass-btn glass-btn-primary auth-submit-btn">
          <i class="fas fa-sign-in-alt"></i>
          <span id="loginBtnText">පිවිසෙන්න (Sign In)</span>
        </button>
      </form>

      <div class="auth-footer-note" id="authNote">
        <i class="fas fa-shield-alt"></i>
        <span>මගීන්ට මෙම පද්ධතියේ දත්ත නැරඹීමට පිවිසීමක් අවශ්‍ය නොවේ.</span>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const theme = localStorage.getItem('theme') || 'light';
      const lang = localStorage.getItem('embilipitiya_lang') || 'si';
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-accent', 'purple');
      setAuthLang(lang);
    })();

    function setAuthLang(lang) {
      localStorage.setItem('embilipitiya_lang', lang);
      document.documentElement.setAttribute('lang', lang);
      document.getElementById('authLangSi').classList.toggle('active', lang === 'si');
      document.getElementById('authLangEn').classList.toggle('active', lang === 'en');

      const isEn = lang === 'en';
      document.getElementById('backToPortalText').textContent = isEn ? 'Public Portal' : 'මගී ද්වාරයට';
      document.getElementById('authTitle').textContent = isEn ? 'Staff & Admin Login' : 'කාර්ය මණ්ඩල පිවිසුම';
      document.getElementById('authSubtitle').textContent = isEn
        ? 'Sign in to update bus timetables, routes & 2026 fares'
        : 'බස් කාලසටහන් සහ ගාස්තු යාවත්කාලීන කිරීමේ පාලන පුවරුව';
      document.getElementById('lblUsername').innerHTML = isEn
        ? '<i class="fas fa-user"></i> Username'
        : '<i class="fas fa-user"></i> පරිශීලක නාමය (Username)';
      document.getElementById('lblPassword').innerHTML = isEn
        ? '<i class="fas fa-lock"></i> Password'
        : '<i class="fas fa-lock"></i> මුරපදය (Password)';
      document.getElementById('loginBtnText').textContent = isEn ? 'Sign In to Admin Panel' : 'පිවිසෙන්න (Sign In)';
      document.getElementById('authNote').innerHTML = isEn
        ? '<i class="fas fa-shield-alt"></i> <span>Passengers can view and search schedules freely without signing in.</span>'
        : '<i class="fas fa-shield-alt"></i> <span>මගීන්ට මෙම පද්ධතියේ දත්ත නැරඹීමට පිවිසීමක් අවශ්‍ය නොවේ.</span>';
      const visible = document.getElementById('password').type === 'text';
      document.getElementById('passwordToggle').setAttribute('aria-label', visible
        ? (isEn ? 'Hide password' : 'මුරපදය සඟවන්න')
        : (isEn ? 'Show password' : 'මුරපදය පෙන්වන්න'));
    }

    function togglePwdVisibility() {
      const pwd = document.getElementById('password');
      const icon = document.getElementById('pwdEyeIcon');
      if (pwd.type === 'password') {
        pwd.type = 'text';
        icon.className = 'far fa-eye-slash';
      } else {
        pwd.type = 'password';
        icon.className = 'far fa-eye';
      }
      const visible = pwd.type === 'text';
      const english = document.documentElement.lang === 'en';
      document.getElementById('passwordToggle').setAttribute('aria-pressed', String(visible));
      document.getElementById('passwordToggle').setAttribute('aria-label', visible
        ? (english ? 'Hide password' : 'මුරපදය සඟවන්න')
        : (english ? 'Show password' : 'මුරපදය පෙන්වන්න'));
    }
  </script>
  <script src="interface.js?v=ui66"></script>
</body>
</html>
