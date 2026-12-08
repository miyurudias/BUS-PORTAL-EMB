<?php
// Official 2026 Bus Fares REST API (Public Read/Search/Pagination, Authenticated Staff CRUD)

require_once dirname(__DIR__) . '/includes/auth.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!isSqliteAvailable()) {
    if ($method === 'GET') {
        require_once dirname(__DIR__) . '/includes/seed_fallback.php';
        fallbackHandleFaresGet();
    }
    jsonResponse(['success' => false, 'error' => 'SQLite PDO driver (pdo_sqlite) is not enabled in PHP. Start the server using start_server.bat.'], 503);
}
$pdo = getDb();

function formatFareRow(array $row): array
{
    return [
        'id' => (int)$row['id'],
        'route' => $row['route'],
        'segment' => $row['segment'],
        'type' => $row['type'],
        'typeCode' => $row['type_code'],
        'fare' => (float)$row['fare'],
        'updatedAt' => $row['updated_at'] ?? '',
        'updatedBy' => $row['updated_by'] ?? '',
    ];
}

function resolveFareTypeCode(string $type, string $providedCode = ''): string
{
    if ($providedCode !== '') {
        return $providedCode;
    }
    switch ($type) {
        case 'Expressway':
            return 'EX';
        case 'Semi-Luxury':
            return 'S';
        case 'Luxury':
            return 'A/C';
        case 'Normal':
        default:
            return 'N';
    }
}

if ($method === 'GET') {
    $action = $_GET['action'] ?? '';
    if ($action === 'calculator') {
        $rows = $pdo->query('SELECT id, route, segment, type, type_code, fare FROM fares ORDER BY segment ASC, id ASC')->fetchAll();
        jsonResponse([
            'success' => true,
            'items' => array_map('formatFareRow', $rows),
        ]);
    }

    $search = trim((string)($_GET['search'] ?? ''));
    $routeFilter = trim((string)($_GET['route'] ?? 'all'));
    $typeFilter = trim((string)($_GET['type'] ?? 'all'));
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = max(1, min(100, (int)($_GET['limit'] ?? 15)));

    $clauses = [];
    $params = [];

    if ($routeFilter !== '' && $routeFilter !== 'all') {
        $clauses[] = 'route = :route';
        $params[':route'] = $routeFilter;
    }

    if ($typeFilter !== '' && $typeFilter !== 'all') {
        $clauses[] = 'type = :type';
        $params[':type'] = $typeFilter;
    }

    if ($search !== '') {
        $like = '%' . $search . '%';
        $clauses[] = '(route LIKE :q1 OR segment LIKE :q2 OR type LIKE :q3 OR type_code LIKE :q4 OR search_en LIKE :q5)';
        for ($i = 1; $i <= 5; $i++) {
            $params[':q' . $i] = $like;
        }
    }

    $where = count($clauses) > 0 ? ('WHERE ' . implode(' AND ', $clauses)) : '';

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM fares $where");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $totalPages = max(1, (int)ceil($total / $limit));
    $safePage = max(1, min($page, $totalPages));
    $offset = ($safePage - 1) * $limit;

    $stmt = $pdo->prepare("SELECT * FROM fares $where ORDER BY id ASC LIMIT :limit OFFSET :offset");
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();

    $routes = $pdo->query("SELECT DISTINCT route FROM fares WHERE TRIM(route) != '' ORDER BY route ASC")->fetchAll(PDO::FETCH_COLUMN);

    jsonResponse([
        'success' => true,
        'items' => array_map('formatFareRow', $stmt->fetchAll()),
        'routes' => $routes,
        'pagination' => [
            'page' => $safePage,
            'limit' => $limit,
            'total' => $total,
            'totalPages' => $totalPages,
        ],
    ]);
}

// Write operations require Employee or Admin + CSRF
$user = requireAuthApi(true);
$body = getJsonInput();
if (empty($body) && !empty($_POST)) {
    $body = $_POST;
}

if ($method === 'POST' || $method === 'PUT') {
    $id = isset($body['id']) && $body['id'] !== '' ? (int)$body['id'] : 0;
    $route = trim((string)($body['route'] ?? ''));
    $segment = trim((string)($body['segment'] ?? ''));
    $type = trim((string)($body['type'] ?? 'Normal'));
    $typeCode = resolveFareTypeCode($type, trim((string)($body['typeCode'] ?? '')));
    $fare = isset($body['fare']) ? (float)$body['fare'] : -1;

    $validTypes = ['Normal', 'Semi-Luxury', 'Luxury', 'Expressway'];
    if (!in_array($type, $validTypes, true)) {
        $type = 'Normal';
        $typeCode = 'N';
    }

    if ($segment === '' || $fare < 0) {
        jsonResponse(['success' => false, 'error' => 'Valid route segment and non-negative fare amount are required.'], 422);
    }

    $searchEn = buildFareSearchEn(['segment' => $segment]);

    if ($id > 0) {
        $stmt = $pdo->prepare("
            UPDATE fares SET
                route = :route,
                segment = :segment,
                type = :type,
                type_code = :type_code,
                fare = :fare,
                search_en = :search_en,
                updated_at = datetime('now', '+5 hours', '+30 minutes'),
                updated_by = :updated_by
            WHERE id = :id
        ");
        $stmt->execute([
            ':route' => $route,
            ':segment' => $segment,
            ':type' => $type,
            ':type_code' => $typeCode,
            ':fare' => $fare,
            ':search_en' => $searchEn,
            ':updated_by' => $user['username'],
            ':id' => $id,
        ]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'Fare record not found.'], 404);
        }

        $row = $pdo->prepare('SELECT * FROM fares WHERE id = :id');
        $row->execute([':id' => $id]);
        jsonResponse([
            'success' => true,
            'message' => 'Bus fare updated successfully.',
            'fareItem' => formatFareRow($row->fetch()),
        ]);
    } else {
        $stmt = $pdo->prepare("
            INSERT INTO fares (route, segment, type, type_code, fare, search_en, updated_by)
            VALUES (:route, :segment, :type, :type_code, :fare, :search_en, :updated_by)
        ");
        $stmt->execute([
            ':route' => $route,
            ':segment' => $segment,
            ':type' => $type,
            ':type_code' => $typeCode,
            ':fare' => $fare,
            ':search_en' => $searchEn,
            ':updated_by' => $user['username'],
        ]);

        $newId = (int)$pdo->lastInsertId();
        $row = $pdo->prepare('SELECT * FROM fares WHERE id = :id');
        $row->execute([':id' => $newId]);
        jsonResponse([
            'success' => true,
            'message' => 'Bus fare added successfully.',
            'fareItem' => formatFareRow($row->fetch()),
        ], 201);
    }
}

if ($method === 'DELETE') {
    $id = (int)($_GET['id'] ?? ($body['id'] ?? 0));
    if ($id <= 0) {
        jsonResponse(['success' => false, 'error' => 'Invalid fare ID.'], 422);
    }
    $stmt = $pdo->prepare('DELETE FROM fares WHERE id = :id');
    $stmt->execute([':id' => $id]);
    if ($stmt->rowCount() === 0) {
        jsonResponse(['success' => false, 'error' => 'Fare record not found.'], 404);
    }
    jsonResponse(['success' => true, 'message' => 'Fare record deleted successfully.']);
}

jsonResponse(['success' => false, 'error' => 'Method not allowed.'], 405);
