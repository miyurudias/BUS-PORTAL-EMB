<?php
// Session Authentication, Role Checks & CSRF Protection Helpers

require_once __DIR__ . '/db.php';

function startSecureSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['SERVER_PORT'] ?? 80) == 443);

    session_name('EMB_BUS_SESSION');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => $isHttps,
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();
}

function getCsrfToken(): string
{
    startSecureSession();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verifyCsrfToken(?string $token = null): bool
{
    startSecureSession();
    if (empty($_SESSION['csrf_token'])) {
        return false;
    }
    if ($token === null) {
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf_token'] ?? '');
    }
    return is_string($token) && $token !== '' && hash_equals($_SESSION['csrf_token'], $token);
}

function currentUser(): ?array
{
    startSecureSession();
    if (empty($_SESSION['user_id'])) {
        return null;
    }

    $pdo = getDb();
    $stmt = $pdo->prepare('SELECT id, username, full_name, role, is_active FROM users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => (int)$_SESSION['user_id']]);
    $user = $stmt->fetch();

    if (!$user || (int)$user['is_active'] !== 1) {
        // Account disabled or removed while logged in
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
        return null;
    }

    return $user;
}

function isLoggedIn(): bool
{
    return currentUser() !== null;
}

function isAdmin(): bool
{
    $user = currentUser();
    return $user !== null && $user['role'] === 'admin';
}

function requireAuthPage(string $redirectTo = 'login.php'): array
{
    $user = currentUser();
    if ($user === null) {
        header('Location: ' . $redirectTo);
        exit;
    }
    return $user;
}

function requireAuthApi(bool $checkCsrf = true): array
{
    $user = currentUser();
    if ($user === null) {
        jsonResponse(['success' => false, 'error' => 'Unauthorized. Please sign in first.'], 401);
    }
    if ($checkCsrf) {
        $body = getJsonInput();
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($body['csrf_token'] ?? ($_POST['csrf_token'] ?? ''));
        if (!verifyCsrfToken($token)) {
            jsonResponse(['success' => false, 'error' => 'Invalid or expired security token (CSRF). Please refresh the page.'], 403);
        }
    }
    return $user;
}

function requireAdminApi(bool $checkCsrf = true): array
{
    $user = requireAuthApi($checkCsrf);
    if ($user['role'] !== 'admin') {
        jsonResponse(['success' => false, 'error' => 'Forbidden. Administrator privileges required.'], 403);
    }
    return $user;
}

function loginUser(string $username, string $password): ?array
{
    startSecureSession();
    $pdo = getDb();
    $stmt = $pdo->prepare('SELECT id, username, password_hash, full_name, role, is_active FROM users WHERE username = :u LIMIT 1');
    $stmt->execute([':u' => trim($username)]);
    $user = $stmt->fetch();

    if (!$user || (int)$user['is_active'] !== 1) {
        return null;
    }
    if (!password_verify($password, $user['password_hash'])) {
        return null;
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$user['id'];
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    $upd = $pdo->prepare("UPDATE users SET last_login = datetime('now', '+5 hours', '+30 minutes') WHERE id = :id");
    $upd->execute([':id' => (int)$user['id']]);

    unset($user['password_hash']);
    return $user;
}

function logoutUser(): void
{
    startSecureSession();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'] ?? '',
            (bool)$params['secure'],
            (bool)$params['httponly']
        );
    }
    session_destroy();
}
