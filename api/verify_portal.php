<?php
// Portal & Data Integrity Verification API (Authenticated Staff & Admin)

require_once dirname(__DIR__) . '/includes/auth.php';

$user = requireAuthApi(false);
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    jsonResponse(['success' => false, 'error' => 'Method not allowed'], 405);
}

$pdo = getDb();
$root = dirname(__DIR__);

// 1. SQLite integrity check
$integrityRow = $pdo->query('PRAGMA integrity_check')->fetchColumn();
$sqliteOk = strtolower((string)$integrityRow) === 'ok';

// 2. Load core tables
$buses = $pdo->query('SELECT * FROM buses ORDER BY time ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
$fares = $pdo->query('SELECT * FROM fares ORDER BY route ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);

$adsExists = (bool)$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='advertisements'")->fetchColumn();
$ads = $adsExists ? $pdo->query('SELECT * FROM advertisements ORDER BY id DESC')->fetchAll(PDO::FETCH_ASSOC) : [];

$usersCount = (int)$pdo->query('SELECT COUNT(*) FROM users WHERE is_active = 1')->fetchColumn();

// 3. Validate bus schedules & route coverage
$validCats = ['route03', 'route122', 'expressway', 'route69', 'southern', 'uvawellassa', 'other'];
$validDirs = ['from_embilipitiya', 'to_embilipitiya'];
$categoryCoverage = [];
foreach ($validCats as $c) {
    $categoryCoverage[$c] = ['from_embilipitiya' => 0, 'to_embilipitiya' => 0, 'total' => 0];
}

$busIssues = [];
$dupeMap = [];
$missingPlateCount = 0;

foreach ($buses as $b) {
    $id = (int)$b['id'];
    $time = trim((string)($b['time'] ?? ''));
    $route = trim((string)($b['route'] ?? ''));
    $cat = trim((string)($b['category'] ?? ''));
    $dir = trim((string)($b['direction'] ?? ''));
    $dest = trim((string)($b['destination'] ?? ''));
    $busName = trim((string)($b['bus_name'] ?? ''));
    $plate = trim((string)($b['bus_number'] ?? ''));
    $phone = trim((string)($b['booking_phone'] ?? ''));
    $searchEn = trim((string)($b['search_en'] ?? ''));

    if (isset($categoryCoverage[$cat])) {
        $categoryCoverage[$cat]['total']++;
        if (isset($categoryCoverage[$cat][$dir])) {
            $categoryCoverage[$cat][$dir]++;
        }
    }

    if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)) {
        $busIssues[] = [
            'severity' => 'error',
            'type' => 'bus',
            'id' => $id,
            'code' => 'INVALID_TIME',
            'title' => "Invalid departure time \"$time\"",
            'detail' => "{$dest} • {$busName}",
            'time' => $time,
            'route' => $route,
            'category' => $cat,
        ];
    }

    if ($dest === '' || $busName === '' || $route === '') {
        $busIssues[] = [
            'severity' => 'error',
            'type' => 'bus',
            'id' => $id,
            'code' => 'MISSING_REQUIRED_FIELD',
            'title' => 'Missing route, destination, or bus name',
            'detail' => "Time {$time} • Route \"{$route}\" • Dest \"{$dest}\"",
            'time' => $time,
            'route' => $route,
            'category' => $cat,
        ];
    }

    if (!in_array($cat, $validCats, true) || !in_array($dir, $validDirs, true)) {
        $busIssues[] = [
            'severity' => 'error',
            'type' => 'bus',
            'id' => $id,
            'code' => 'INVALID_CATEGORY_OR_DIRECTION',
            'title' => "Unrecognized category ($cat) or direction ($dir)",
            'detail' => "{$time} • {$dest}",
            'time' => $time,
            'route' => $route,
            'category' => $cat,
        ];
    }

    if ($plate === '' || $plate === '-') {
        $missingPlateCount++;
    } else {
        $normPlate = strtoupper(preg_replace('/\s+/', '', $plate));
        $dupeKey = "{$cat}|{$dir}|{$time}|{$normPlate}";
        if (isset($dupeMap[$dupeKey])) {
            $busIssues[] = [
                'severity' => 'warning',
                'type' => 'bus',
                'id' => $id,
                'code' => 'DUPLICATE_BUS_SLOT',
                'title' => "Duplicate time & plate ($time / $plate)",
                'detail' => "{$dest} (matches bus #{$dupeMap[$dupeKey]})",
                'time' => $time,
                'route' => $route,
                'category' => $cat,
            ];
        } else {
            $dupeMap[$dupeKey] = $id;
        }
    }

    if ($cat === 'expressway' && $dir === 'from_embilipitiya' && $phone === '') {
        $busIssues[] = [
            'severity' => 'info',
            'type' => 'bus',
            'id' => $id,
            'code' => 'EXPRESSWAY_NO_PHONE',
            'title' => 'Expressway departure has no booking phone',
            'detail' => "{$time} • {$dest} • {$busName}",
            'time' => $time,
            'route' => $route,
            'category' => $cat,
        ];
    }

    if ($searchEn === '') {
        $busIssues[] = [
            'severity' => 'warning',
            'type' => 'bus',
            'id' => $id,
            'code' => 'MISSING_SEARCH_INDEX',
            'title' => 'Missing English search index',
            'detail' => "{$time} • {$dest}",
            'time' => $time,
            'route' => $route,
            'category' => $cat,
        ];
    }
}

// 4. Validate fares
$fareIssues = [];
$fareDupe = [];
foreach ($fares as $f) {
    $id = (int)$f['id'];
    $route = trim((string)($f['route'] ?? ''));
    $segment = trim((string)($f['segment'] ?? ''));
    $type = trim((string)($f['type'] ?? ''));
    $typeCode = trim((string)($f['type_code'] ?? ''));
    $fareAmt = (float)($f['fare'] ?? 0);

    if ($fareAmt <= 0) {
        $fareIssues[] = [
            'severity' => 'error',
            'type' => 'fare',
            'id' => $id,
            'code' => 'INVALID_FARE_AMOUNT',
            'title' => "Invalid fare amount (LKR {$fareAmt})",
            'detail' => "Route {$route} • {$segment}",
            'record' => ['id' => $id, 'route' => $route, 'segment' => $segment, 'type' => $type, 'typeCode' => $typeCode, 'fare' => $fareAmt],
        ];
    }

    if ($route === '' || $segment === '') {
        $fareIssues[] = [
            'severity' => 'error',
            'type' => 'fare',
            'id' => $id,
            'code' => 'MISSING_FARE_FIELDS',
            'title' => 'Fare stage missing route or segment',
            'detail' => "ID #{$id} • LKR {$fareAmt}",
            'record' => ['id' => $id, 'route' => $route, 'segment' => $segment, 'type' => $type, 'typeCode' => $typeCode, 'fare' => $fareAmt],
        ];
    }

    $fKey = mb_strtolower("{$route}|{$segment}|{$typeCode}", 'UTF-8');
    if (isset($fareDupe[$fKey])) {
        $fareIssues[] = [
            'severity' => 'warning',
            'type' => 'fare',
            'id' => $id,
            'code' => 'DUPLICATE_FARE_STAGE',
            'title' => "Duplicate fare stage ({$route}: {$segment})",
            'detail' => "Matches fare #{$fareDupe[$fKey]} (LKR {$fareAmt})",
            'record' => ['id' => $id, 'route' => $route, 'segment' => $segment, 'type' => $type, 'typeCode' => $typeCode, 'fare' => $fareAmt],
        ];
    } else {
        $fareDupe[$fKey] = $id;
    }
}

// 5. Validate active ads against Colombo current date
$adIssues = [];
$todaySl = date('Y-m-d');
foreach ($ads as $ad) {
    $isActive = (int)($ad['active'] ?? 0) === 1;
    $exp = trim((string)($ad['expires_at'] ?? ''));
    if ($isActive && $exp !== '' && $exp < $todaySl) {
        $adIssues[] = [
            'severity' => 'warning',
            'type' => 'ad',
            'id' => (int)$ad['id'],
            'code' => 'EXPIRED_ACTIVE_AD',
            'title' => "Ad \"{$ad['title']}\" is marked active but expired ({$exp})",
            'detail' => "Placement: {$ad['placement']}",
        ];
    }
}

// 6. Verify required web files & assets exist on disk
$requiredAssets = [
    'index.php',
    'login.php',
    'admin.php',
    'api/buses.php',
    'api/fares.php',
    'styles.css',
    'revamp.css',
    'app.js',
    'revamp.js',
    'translations.js',
    'manifest.json',
    'sw.js',
    'icons/logo.svg',
    'assets/images/station-hero.jpg',
    'fonts/AFSandarenu-Regular.ttf',
];
$assetChecks = [];
foreach ($requiredAssets as $rel) {
    $full = $root . '/' . $rel;
    $size = is_file($full) ? (int)@filesize($full) : 0;
    $exists = is_file($full) && $size > 0;
    $assetChecks[] = [
        'file' => $rel,
        'ok' => $exists,
        'bytes' => $size,
    ];
}

// 7. Booking count check
$bookingBusesCount = 0;
foreach ($buses as $b) {
    if (trim((string)($b['booking_phone'] ?? '')) !== '' || trim((string)($b['booking_link'] ?? '')) !== '') {
        $bookingBusesCount++;
    }
}

$allIssues = array_merge($busIssues, $fareIssues, $adIssues);
$errorCount = count(array_filter($allIssues, static fn(array $i): bool => $i['severity'] === 'error'));
$warningCount = count(array_filter($allIssues, static fn(array $i): bool => $i['severity'] === 'warning'));
$infoCount = count(array_filter($allIssues, static fn(array $i): bool => $i['severity'] === 'info'));

jsonResponse([
    'success' => true,
    'checkedAt' => date('Y-m-d H:i:s'),
    'checkedBy' => $user['username'],
    'sqliteOk' => $sqliteOk,
    'sqliteIntegrity' => (string)$integrityRow,
    'counts' => [
        'buses' => count($buses),
        'fares' => count($fares),
        'bookingBuses' => $bookingBusesCount,
        'missingPlateCount' => $missingPlateCount,
        'activeUsers' => $usersCount,
        'ads' => count($ads),
        'errors' => $errorCount,
        'warnings' => $warningCount,
        'info' => $infoCount,
    ],
    'categoryCoverage' => $categoryCoverage,
    'assetChecks' => $assetChecks,
    'issues' => $allIssues,
]);
