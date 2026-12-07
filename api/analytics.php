<?php
// Public Visit Tracker (POST) & Staff/Admin Web Users Analytics (GET)

require_once dirname(__DIR__) . '/includes/auth.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo = getDb();

function detectDeviceType(string $ua): string
{
    $lower = strtolower($ua);
    if ($lower === '') {
        return 'Desktop';
    }
    if (preg_match('/ipad|tablet|playbook|silk|(android(?!.*mobile))/i', $ua)) {
        return 'Tablet';
    }
    if (preg_match('/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i', $ua)) {
        return 'Mobile';
    }
    return 'Desktop';
}

function resolveVisitorHash(): string
{
    $cookieName = 'emb_vid';
    $token = $_COOKIE[$cookieName] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{24,64}$/', $token)) {
        try {
            $token = bin2hex(random_bytes(16));
        } catch (Throwable $e) {
            $token = sha1(uniqid('emb', true));
        }
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['SERVER_PORT'] ?? 80) == 443);
        @setcookie($cookieName, $token, [
            'expires' => time() + (86400 * 365),
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure' => $isHttps,
        ]);
    }
    $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? ($_SERVER['REMOTE_ADDR'] ?? '');
    if (strpos($ip, ',') !== false) {
        $ip = trim(explode(',', $ip)[0]);
    }
    $ua = substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200);
    return substr(hash('sha256', $token . '|' . $ip . '|' . $ua), 0, 32);
}

if ($method === 'POST') {
    $body = getJsonInput();
    $ua = substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 250);
    // Ignore obvious automated crawlers
    if (preg_match('/bot|crawl|spider|slurp|curl|wget|headless/i', $ua) && empty($body['forceTrack'])) {
        jsonResponse(['success' => true, 'ignored' => true]);
    }

    $tab = preg_replace('/[^a-z0-9_-]/i', '', (string)($body['tab'] ?? 'all'));
    if ($tab === '') {
        $tab = 'all';
    }
    $lang = ($body['lang'] ?? 'si') === 'en' ? 'en' : 'si';
    $isTouchHint = !empty($body['isMobile']);
    $device = detectDeviceType($ua);
    if ($device === 'Desktop' && $isTouchHint) {
        $device = 'Mobile';
    }

    $visitorHash = resolveVisitorHash();
    $visitDate = date('Y-m-d');
    $nowColombo = date('Y-m-d H:i:s');
    $isPing = !empty($body['isTabChange']);

    $stmt = $pdo->prepare("
        INSERT INTO site_visits (visitor_hash, visit_date, first_seen, last_seen, page_views, last_tab, device_type, lang, user_agent)
        VALUES (:vh, :vd, :fs, :ls, 1, :tab, :dev, :lang, :ua)
        ON CONFLICT(visitor_hash, visit_date) DO UPDATE SET
            last_seen = excluded.last_seen,
            page_views = site_visits.page_views + :inc,
            last_tab = excluded.last_tab,
            device_type = excluded.device_type,
            lang = excluded.lang
    ");
    $stmt->execute([
        ':vh' => $visitorHash,
        ':vd' => $visitDate,
        ':fs' => $nowColombo,
        ':ls' => $nowColombo,
        ':tab' => $tab,
        ':dev' => $device,
        ':lang' => $lang,
        ':ua' => $ua,
        ':inc' => $isPing ? 0 : 1,
    ]);

    jsonResponse(['success' => true]);
}

if ($method === 'GET') {
    requireAuthApi(false);

    $today = date('Y-m-d');
    $activeCutoff = date('Y-m-d H:i:s', time() - 300); // last 5 minutes
    $sevenDaysAgo = date('Y-m-d', strtotime('-6 days'));

    $activeStmt = $pdo->prepare('SELECT COUNT(*) FROM site_visits WHERE last_seen >= :cutoff');
    $activeStmt->execute([':cutoff' => $activeCutoff]);
    $activeNow = (int)$activeStmt->fetchColumn();

    $todayStmt = $pdo->prepare('SELECT COUNT(*) AS users, COALESCE(SUM(page_views), 0) AS views FROM site_visits WHERE visit_date = :today');
    $todayStmt->execute([':today' => $today]);
    $todayRow = $todayStmt->fetch() ?: ['users' => 0, 'views' => 0];

    $weekStmt = $pdo->prepare('SELECT COUNT(DISTINCT visitor_hash) AS users, COALESCE(SUM(page_views), 0) AS views FROM site_visits WHERE visit_date >= :since');
    $weekStmt->execute([':since' => $sevenDaysAgo]);
    $weekRow = $weekStmt->fetch() ?: ['users' => 0, 'views' => 0];

    $allRow = $pdo->query('SELECT COUNT(DISTINCT visitor_hash) AS users, COALESCE(SUM(page_views), 0) AS views FROM site_visits')->fetch()
        ?: ['users' => 0, 'views' => 0];

    $deviceRows = $pdo->query('SELECT device_type, COUNT(DISTINCT visitor_hash) AS cnt FROM site_visits GROUP BY device_type')->fetchAll();
    $devices = ['Mobile' => 0, 'Desktop' => 0, 'Tablet' => 0];
    foreach ($deviceRows as $r) {
        $k = $r['device_type'] ?? 'Desktop';
        $devices[$k] = (int)$r['cnt'];
    }

    $langRows = $pdo->query('SELECT lang, COUNT(DISTINCT visitor_hash) AS cnt FROM site_visits GROUP BY lang')->fetchAll();
    $languages = ['si' => 0, 'en' => 0];
    foreach ($langRows as $r) {
        $k = ($r['lang'] ?? 'si') === 'en' ? 'en' : 'si';
        $languages[$k] = (int)$r['cnt'];
    }

    $dailyStmt = $pdo->prepare('
        SELECT visit_date, COUNT(*) AS users, COALESCE(SUM(page_views), 0) AS views
        FROM site_visits
        WHERE visit_date >= :since
        GROUP BY visit_date
        ORDER BY visit_date DESC
    ');
    $dailyStmt->execute([':since' => date('Y-m-d', strtotime('-13 days'))]);
    $daily = array_map(static fn(array $r): array => [
        'date' => $r['visit_date'],
        'users' => (int)$r['users'],
        'views' => (int)$r['views'],
    ], $dailyStmt->fetchAll());

    $recentRows = $pdo->query('
        SELECT visitor_hash, visit_date, first_seen, last_seen, page_views, last_tab, device_type, lang
        FROM site_visits
        ORDER BY last_seen DESC, id DESC
        LIMIT 30
    ')->fetchAll();
    $recent = array_map(static fn(array $r): array => [
        'visitorCode' => strtoupper(substr((string)$r['visitor_hash'], 0, 8)),
        'visitDate' => $r['visit_date'],
        'firstSeen' => $r['first_seen'],
        'lastSeen' => $r['last_seen'],
        'pageViews' => (int)$r['page_views'],
        'lastTab' => $r['last_tab'],
        'deviceType' => $r['device_type'],
        'lang' => $r['lang'],
    ], $recentRows);

    jsonResponse([
        'success' => true,
        'summary' => [
            'activeNow' => $activeNow,
            'todayUsers' => (int)$todayRow['users'],
            'todayViews' => (int)$todayRow['views'],
            'weekUsers' => (int)$weekRow['users'],
            'weekViews' => (int)$weekRow['views'],
            'totalUsers' => (int)$allRow['users'],
            'totalViews' => (int)$allRow['views'],
        ],
        'devices' => $devices,
        'languages' => $languages,
        'daily' => $daily,
        'recent' => $recent,
    ]);
}

jsonResponse(['success' => false, 'error' => 'Method not allowed'], 405);
