<?php
// Bus Schedules REST API (Public Read/Search/Pagination, Authenticated Staff CRUD)

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/time_search.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!isSqliteAvailable()) {
    if ($method === 'GET') {
        require_once dirname(__DIR__) . '/includes/seed_fallback.php';
        fallbackHandleBusesGet();
    }
    jsonResponse(['success' => false, 'error' => 'SQLite PDO driver (pdo_sqlite) is not enabled in PHP. Start the server using start_server.bat.'], 503);
}
$pdo = getDb();

function formatBusRow(array $row): array
{
    return [
        'id' => (int)$row['id'],
        'uid' => $row['uid'],
        'time' => $row['time'],
        'route' => $row['route'],
        'routeName' => $row['route_name'],
        'category' => $row['category'],
        'direction' => $row['direction'],
        'origin' => $row['origin'],
        'destination' => $row['destination'],
        'busName' => $row['bus_name'],
        'busNumber' => $row['bus_number'],
        'operator' => $row['operator'],
        'serviceType' => $row['service_type'],
        'via' => $row['via'],
        'notes' => $row['notes'],
        'bookingPhone' => $row['booking_phone'],
        'bookingLink' => $row['booking_link'],
        'updatedAt' => $row['updated_at'] ?? '',
        'updatedBy' => $row['updated_by'] ?? '',
        'searchEn' => $row['search_en'] ?? '',
    ];
}

function buildBusWhereClause(array $filters, array &$params): string
{
    $clauses = [];

    $tab = $filters['tab'] ?? 'all';
    if ($tab === 'booking') {
        $clauses[] = "(TRIM(booking_phone) != '' OR TRIM(booking_link) != '')";
    } elseif ($tab !== 'all' && $tab !== '') {
        $clauses[] = 'category = :tab';
        $params[':tab'] = $tab;
    }

    $routeExact = trim((string)($filters['routeExact'] ?? ''));
    if ($routeExact !== '') {
        $clauses[] = 'route = :route_exact';
        $params[':route_exact'] = $routeExact;
    }

    $direction = $filters['direction'] ?? 'all';
    if ($direction !== 'all' && $direction !== '') {
        $clauses[] = 'direction = :direction';
        $params[':direction'] = $direction;
    }

    $service = $filters['service'] ?? 'all';
    if ($service !== 'all' && $service !== '') {
        $clauses[] = 'service_type = :service';
        $params[':service'] = $service;
    }

    $operator = $filters['operator'] ?? 'all';
    if ($operator !== 'all' && $operator !== '') {
        $clauses[] = 'operator = :operator';
        $params[':operator'] = $operator;
    }

    $search = trim((string)($filters['search'] ?? ''));
    if ($search !== '') {
        $searchClause = buildSmartBusSearchClause($search, $params);
        if ($searchClause !== '') {
            $clauses[] = $searchClause;
        }
    }

    return count($clauses) > 0 ? ('WHERE ' . implode(' AND ', $clauses)) : '';
}

function resolveBusOrderBy(string $sort): string
{
    switch ($sort) {
        case 'upcoming':
            return "CASE WHEN time >= '" . date('H:i') . "' THEN 0 ELSE 1 END ASC, time ASC, id ASC";
        case 'destination':
            return 'destination ASC, time ASC, id ASC';
        case 'route':
            return 'route ASC, time ASC, id ASC';
        case 'recent':
            return 'updated_at DESC, id DESC';
        case 'time':
        default:
            return 'time ASC, id ASC';
    }
}

function queryPaginatedBuses(PDO $pdo, array $filters, string $orderBy, int $page, int $limit): array
{
    $params = [];
    $where = buildBusWhereClause($filters, $params);

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM buses $where");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $totalPages = max(1, (int)ceil($total / $limit));
    $safePage = max(1, min($page, $totalPages));
    $offset = ($safePage - 1) * $limit;

    $sql = "SELECT * FROM buses $where ORDER BY $orderBy LIMIT :limit OFFSET :offset";
    $stmt = $pdo->prepare($sql);
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();

    $items = array_map('formatBusRow', $stmt->fetchAll());

    return [
        'items' => $items,
        'pagination' => [
            'page' => $safePage,
            'limit' => $limit,
            'total' => $total,
            'totalPages' => $totalPages,
        ],
    ];
}

function getBusDashboardSummary(PDO $pdo): array
{
    $catCounts = [];
    $rows = $pdo->query("SELECT category, COUNT(*) AS cnt FROM buses GROUP BY category")->fetchAll();
    $totalBuses = 0;
    foreach ($rows as $r) {
        $catCounts[$r['category']] = (int)$r['cnt'];
        $totalBuses += (int)$r['cnt'];
    }

    $bookingCount = (int)$pdo->query(
        "SELECT COUNT(*) FROM buses WHERE TRIM(booking_phone) != '' OR TRIM(booking_link) != ''"
    )->fetchColumn();
    $faresCount = (int)$pdo->query("SELECT COUNT(*) FROM fares")->fetchColumn();

    $longDist = ($catCounts['route69'] ?? 0)
        + ($catCounts['southern'] ?? 0)
        + ($catCounts['uvawellassa'] ?? 0)
        + ($catCounts['other'] ?? 0);

    // Next upcoming bus from Embilipitiya (Sri Lanka time)
    $nowMinutes = ((int)date('G')) * 60 + (int)date('i');
    $depRows = $pdo->query(
        "SELECT * FROM buses WHERE direction = 'from_embilipitiya' ORDER BY time ASC, id ASC"
    )->fetchAll();

    $nextBus = null;
    $isTomorrow = false;
    $mainCategories = ['route03', 'route122', 'expressway', 'route69'];
    $upcomingByRoute = [];
    $firstFallbackByRoute = [];

    if (count($depRows) > 0) {
        foreach ($depRows as $r) {
            $parts = explode(':', trim((string)$r['time']));
            $mins = ((int)($parts[0] ?? 0)) * 60 + (int)($parts[1] ?? 0);
            $cat = $r['category'] ?? '';

            if (in_array($cat, $mainCategories, true)) {
                if (!isset($firstFallbackByRoute[$cat])) {
                    $firstFallbackByRoute[$cat] = $r;
                }
                if ($mins > $nowMinutes && !isset($upcomingByRoute[$cat])) {
                    $upcomingByRoute[$cat] = [
                        'bus' => formatBusRow($r),
                        'isTomorrow' => false,
                    ];
                }
            }

            if ($mins > $nowMinutes && $nextBus === null) {
                $nextBus = formatBusRow($r);
            }
        }

        if ($nextBus === null) {
            $nextBus = formatBusRow($depRows[0]);
            $isTomorrow = true;
        }

        foreach ($mainCategories as $cat) {
            if (!isset($upcomingByRoute[$cat]) && isset($firstFallbackByRoute[$cat])) {
                $upcomingByRoute[$cat] = [
                    'bus' => formatBusRow($firstFallbackByRoute[$cat]),
                    'isTomorrow' => true,
                ];
            }
        }
    }

    return [
        'stats' => [
            'total' => $totalBuses,
            'expressway' => $catCounts['expressway'] ?? 0,
            'route03' => $catCounts['route03'] ?? 0,
            'route122' => $catCounts['route122'] ?? 0,
            'longDistance' => $longDist,
        ],
        'tabCounts' => [
            'all' => $totalBuses,
            'route03' => $catCounts['route03'] ?? 0,
            'route122' => $catCounts['route122'] ?? 0,
            'expressway' => $catCounts['expressway'] ?? 0,
            'route69' => $catCounts['route69'] ?? 0,
            'southern' => $catCounts['southern'] ?? 0,
            'uvawellassa' => $catCounts['uvawellassa'] ?? 0,
            'other' => $catCounts['other'] ?? 0,
            'fares' => $faresCount,
            'booking' => $bookingCount,
        ],
        'nextBus' => $nextBus ? [
            'bus' => $nextBus,
            'isTomorrow' => $isTomorrow,
        ] : null,
        'upcomingByRoute' => $upcomingByRoute,
    ];
}

if ($method === 'GET') {
    if (isset($_GET['uid'])) {
        $uid = trim((string)$_GET['uid']);
        if ($uid === '' || strlen($uid) > 200) jsonResponse(['success' => false, 'error' => 'Invalid trip identifier'], 400);
        $stmt = $pdo->prepare('SELECT * FROM buses WHERE uid = :uid');
        $stmt->execute([':uid' => $uid]);
        $row = $stmt->fetch();
        if (!$row) jsonResponse(['success' => false, 'error' => 'Trip not found'], 404);
        jsonResponse(['success' => true, 'bus' => formatBusRow($row)]);
    }
    if (isset($_GET['id'])) {
        $id = filter_var($_GET['id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false) jsonResponse(['success' => false, 'error' => 'Invalid trip identifier'], 400);
        $stmt = $pdo->prepare('SELECT * FROM buses WHERE id = :id');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) jsonResponse(['success' => false, 'error' => 'Trip not found'], 404);
        jsonResponse(['success' => true, 'bus' => formatBusRow($row)]);
    }
    if (($_GET['snapshot'] ?? '') === '1') {
        $buses = $pdo->query('SELECT * FROM buses ORDER BY time ASC, id ASC')->fetchAll();
        $fares = $pdo->query('SELECT * FROM fares ORDER BY segment ASC, id ASC')->fetchAll();
        jsonResponse([
            'success' => true,
            'version' => 1,
            'updatedAt' => $pdo->query('SELECT MAX(updated_at) FROM buses')->fetchColumn() ?: null,
            'buses' => array_map('formatBusRow', $buses),
            'fares' => array_map(static fn(array $row): array => [
                'id' => (int)$row['id'], 'route' => $row['route'], 'segment' => $row['segment'],
                'type' => $row['type'], 'typeCode' => $row['type_code'], 'fare' => (float)$row['fare'], 'searchEn' => $row['search_en'] ?? '',
            ], $fares),
        ]);
    }
    $mode = $_GET['mode'] ?? 'grid';
    $filters = [
        'tab' => $_GET['tab'] ?? 'all',
        'routeExact' => $_GET['routeExact'] ?? '',
        'direction' => $_GET['direction'] ?? 'all',
        'service' => $_GET['service'] ?? 'all',
        'operator' => $_GET['operator'] ?? 'all',
        'search' => $_GET['search'] ?? '',
    ];
    $orderBy = resolveBusOrderBy($_GET['sort'] ?? 'time');
    $summary = getBusDashboardSummary($pdo);

    if ($mode === 'side-by-side' && ($filters['direction'] === 'all' || $filters['direction'] === '')) {
        $colLimit = max(1, min(100, (int)($_GET['col_limit'] ?? 8)));
        $depPage = max(1, (int)($_GET['dep_page'] ?? 1));
        $arrPage = max(1, (int)($_GET['arr_page'] ?? 1));

        $depFilters = $filters;
        $depFilters['direction'] = 'from_embilipitiya';
        $depResult = queryPaginatedBuses($pdo, $depFilters, $orderBy, $depPage, $colLimit);

        $arrFilters = $filters;
        $arrFilters['direction'] = 'to_embilipitiya';
        $arrResult = queryPaginatedBuses($pdo, $arrFilters, $orderBy, $arrPage, $colLimit);

        jsonResponse([
            'success' => true,
            'mode' => 'side-by-side',
            'departures' => $depResult,
            'arrivals' => $arrResult,
            'totalMatched' => $depResult['pagination']['total'] + $arrResult['pagination']['total'],
            'stats' => $summary['stats'],
            'tabCounts' => $summary['tabCounts'],
            'nextBus' => $summary['nextBus'],
            'upcomingByRoute' => $summary['upcomingByRoute'],
        ]);
    }

    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = max(1, min(100, (int)($_GET['limit'] ?? 12)));
    $result = queryPaginatedBuses($pdo, $filters, $orderBy, $page, $limit);

    jsonResponse([
        'success' => true,
        'mode' => $mode,
        'items' => $result['items'],
        'pagination' => $result['pagination'],
        'totalMatched' => $result['pagination']['total'],
        'stats' => $summary['stats'],
        'tabCounts' => $summary['tabCounts'],
        'nextBus' => $summary['nextBus'],
        'upcomingByRoute' => $summary['upcomingByRoute'],
    ]);
}

// Write operations require authenticated Employee or Admin + CSRF token
$user = requireAuthApi(true);
$body = getJsonInput();
if (empty($body) && !empty($_POST)) {
    $body = $_POST;
}

if ($method === 'POST' || $method === 'PUT') {
    $id = isset($body['id']) && $body['id'] !== '' ? (int)$body['id'] : 0;
    $time = trim((string)($body['time'] ?? ''));
    $route = trim((string)($body['route'] ?? ''));
    $routeName = trim((string)($body['routeName'] ?? ''));
    $category = trim((string)($body['category'] ?? 'route03'));
    $direction = trim((string)($body['direction'] ?? 'from_embilipitiya'));
    $origin = trim((string)($body['origin'] ?? ''));
    $destination = trim((string)($body['destination'] ?? ''));
    $busName = trim((string)($body['busName'] ?? ''));
    $busNumber = trim((string)($body['busNumber'] ?? ''));
    $operator = trim((string)($body['operator'] ?? 'Private'));
    $serviceType = trim((string)($body['serviceType'] ?? 'Normal'));
    $via = trim((string)($body['via'] ?? ''));
    $notes = trim((string)($body['notes'] ?? ''));
    $bookingPhone = trim((string)($body['bookingPhone'] ?? ''));
    $rawBookingLink = trim((string)($body['bookingLink'] ?? ''));
    $bookingLink = sanitizePublicUrl($rawBookingLink);
    if ($rawBookingLink !== '' && $bookingLink === '') {
        jsonResponse(['success' => false, 'error' => 'Booking link must be a valid http(s) URL.'], 422);
    }

    $validCategories = ['route03', 'route122', 'expressway', 'route69', 'southern', 'uvawellassa', 'other'];
    $validDirections = ['from_embilipitiya', 'to_embilipitiya'];
    $validOperators = ['Private', 'SLTB'];
    $validServices = ['Normal', 'Semi-Luxury', 'Luxury', 'Expressway'];

    if ($time === '' || $destination === '') {
        jsonResponse(['success' => false, 'error' => 'Departure time and destination are required.'], 422);
    }
    if (!in_array($category, $validCategories, true)) {
        $category = 'other';
    }
    if (!in_array($direction, $validDirections, true)) {
        $direction = 'from_embilipitiya';
    }
    if (!in_array($operator, $validOperators, true)) {
        $operator = 'Private';
    }
    if (!in_array($serviceType, $validServices, true)) {
        $serviceType = 'Normal';
    }

    $searchEn = buildBusSearchEn([
        'routeName' => $routeName,
        'origin' => $origin,
        'destination' => $destination,
        'busName' => $busName,
        'via' => $via,
        'notes' => $notes,
    ]);

    if ($id > 0) {
        $stmt = $pdo->prepare("
            UPDATE buses SET
                time = :time,
                route = :route,
                route_name = :route_name,
                category = :category,
                direction = :direction,
                origin = :origin,
                destination = :destination,
                bus_name = :bus_name,
                bus_number = :bus_number,
                operator = :operator,
                service_type = :service_type,
                via = :via,
                notes = :notes,
                booking_phone = :booking_phone,
                booking_link = :booking_link,
                search_en = :search_en,
                updated_at = datetime('now', '+5 hours', '+30 minutes'),
                updated_by = :updated_by
            WHERE id = :id
        ");
        $stmt->execute([
            ':time' => $time,
            ':route' => $route,
            ':route_name' => $routeName,
            ':category' => $category,
            ':direction' => $direction,
            ':origin' => $origin,
            ':destination' => $destination,
            ':bus_name' => $busName,
            ':bus_number' => $busNumber,
            ':operator' => $operator,
            ':service_type' => $serviceType,
            ':via' => $via,
            ':notes' => $notes,
            ':booking_phone' => $bookingPhone,
            ':booking_link' => $bookingLink,
            ':search_en' => $searchEn,
            ':updated_by' => $user['username'],
            ':id' => $id,
        ]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'Bus schedule not found.'], 404);
        }

        $row = $pdo->prepare('SELECT * FROM buses WHERE id = :id');
        $row->execute([':id' => $id]);
        jsonResponse([
            'success' => true,
            'message' => 'Bus schedule updated successfully.',
            'bus' => formatBusRow($row->fetch()),
        ]);
    } else {
        $uid = 'bus-' . time() . '-' . bin2hex(random_bytes(3));
        $stmt = $pdo->prepare("
            INSERT INTO buses (
                uid, time, route, route_name, category, direction, origin, destination,
                bus_name, bus_number, operator, service_type, via, notes,
                booking_phone, booking_link, search_en, updated_by
            ) VALUES (
                :uid, :time, :route, :route_name, :category, :direction, :origin, :destination,
                :bus_name, :bus_number, :operator, :service_type, :via, :notes,
                :booking_phone, :booking_link, :search_en, :updated_by
            )
        ");
        $stmt->execute([
            ':uid' => $uid,
            ':time' => $time,
            ':route' => $route,
            ':route_name' => $routeName,
            ':category' => $category,
            ':direction' => $direction,
            ':origin' => $origin,
            ':destination' => $destination,
            ':bus_name' => $busName,
            ':bus_number' => $busNumber,
            ':operator' => $operator,
            ':service_type' => $serviceType,
            ':via' => $via,
            ':notes' => $notes,
            ':booking_phone' => $bookingPhone,
            ':booking_link' => $bookingLink,
            ':search_en' => $searchEn,
            ':updated_by' => $user['username'],
        ]);

        $newId = (int)$pdo->lastInsertId();
        $row = $pdo->prepare('SELECT * FROM buses WHERE id = :id');
        $row->execute([':id' => $newId]);
        jsonResponse([
            'success' => true,
            'message' => 'Bus schedule added successfully.',
            'bus' => formatBusRow($row->fetch()),
        ], 201);
    }
}

if ($method === 'DELETE') {
    $id = (int)($_GET['id'] ?? ($body['id'] ?? 0));
    if ($id <= 0) {
        jsonResponse(['success' => false, 'error' => 'Invalid bus schedule ID.'], 422);
    }
    $stmt = $pdo->prepare('DELETE FROM buses WHERE id = :id');
    $stmt->execute([':id' => $id]);
    if ($stmt->rowCount() === 0) {
        jsonResponse(['success' => false, 'error' => 'Bus schedule not found.'], 404);
    }
    jsonResponse(['success' => true, 'message' => 'Bus schedule deleted successfully.']);
}

jsonResponse(['success' => false, 'error' => 'Method not allowed.'], 405);
