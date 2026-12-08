<?php
// Authenticated Staff Data Tools: JSON Export, JSON Import, Factory Defaults Reset

require_once dirname(__DIR__) . '/includes/auth.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo = getDb();

if ($method === 'GET') {
    $action = $_GET['action'] ?? '';
    if ($action === 'export') {
        requireAuthApi(false);

        $busRows = $pdo->query('SELECT * FROM buses ORDER BY time ASC, id ASC')->fetchAll();
        $fareRows = $pdo->query('SELECT * FROM fares ORDER BY id ASC')->fetchAll();

        $buses = array_map(static function ($r) {
            return [
                'id' => $r['uid'],
                'time' => $r['time'],
                'route' => $r['route'],
                'routeName' => $r['route_name'],
                'category' => $r['category'],
                'direction' => $r['direction'],
                'origin' => $r['origin'],
                'destination' => $r['destination'],
                'busName' => $r['bus_name'],
                'busNumber' => $r['bus_number'],
                'operator' => $r['operator'],
                'serviceType' => $r['service_type'],
                'via' => $r['via'],
                'notes' => $r['notes'],
                'bookingPhone' => $r['booking_phone'],
                'bookingLink' => $r['booking_link'],
            ];
        }, $busRows);

        $fares = array_map(static function ($r) {
            return [
                'route' => $r['route'],
                'segment' => $r['segment'],
                'type' => $r['type'],
                'typeCode' => $r['type_code'],
                'fare' => (float)$r['fare'],
            ];
        }, $fareRows);

        $filename = 'embilipitiya_bus_backup_' . date('Y-m-d') . '.json';
        header('Content-Type: application/json; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        echo json_encode([
            'exportedAt' => date('c'),
            'buses' => $buses,
            'fares' => $fares,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    jsonResponse(['success' => false, 'error' => 'Invalid action.'], 400);
}

if ($method === 'POST') {
    $user = requireAuthApi(true);
    $body = getJsonInput();
    $action = $body['action'] ?? '';

    if ($action === 'reset') {
        if ($user['role'] !== 'admin') {
            jsonResponse(['success' => false, 'error' => 'Only administrators can reset factory default data.'], 403);
        }

        $pdo->beginTransaction();
        try {
            $pdo->exec('DELETE FROM buses');
            $pdo->exec('DELETE FROM fares');
            seedFactoryBuses($pdo, $user['username']);
            seedFactoryFares($pdo, $user['username']);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            error_log('[EMB Reset Error] ' . $e->getMessage());
            jsonResponse(['success' => false, 'error' => isLocalEnvironment() ? ('Reset failed: ' . $e->getMessage()) : 'Reset failed.'], 500);
        }

        jsonResponse(['success' => true, 'message' => 'Official timetable and fares restored successfully.']);
    }

    if ($action === 'import') {
        if ($user['role'] !== 'admin') {
            jsonResponse(['success' => false, 'error' => 'Only administrators can import full database backups.'], 403);
        }
        $payload = $body['data'] ?? null;
        if (!is_array($payload)) {
            jsonResponse(['success' => false, 'error' => 'Invalid JSON backup payload.'], 422);
        }

        $busesInput = isset($payload['buses']) && is_array($payload['buses'])
            ? $payload['buses']
            : (array_is_list($payload) ? $payload : null);
        $faresInput = isset($payload['fares']) && is_array($payload['fares']) ? $payload['fares'] : null;

        if ($busesInput === null) {
            jsonResponse(['success' => false, 'error' => 'Invalid JSON structure: buses array missing.'], 422);
        }

        $pdo->beginTransaction();
        try {
            $pdo->exec('DELETE FROM buses');
            $busStmt = $pdo->prepare("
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

            $usedUids = [];
            foreach ($busesInput as $idx => $b) {
                if (!is_array($b)) continue;
                $uid = trim((string)($b['uid'] ?? $b['id'] ?? ('imp-' . $idx . '-' . bin2hex(random_bytes(2)))));
                if (isset($usedUids[$uid])) {
                    $uid .= '-' . $idx;
                }
                $usedUids[$uid] = true;

                $busStmt->execute([
                    ':uid' => $uid,
                    ':time' => trim((string)($b['time'] ?? '00:00')),
                    ':route' => trim((string)($b['route'] ?? '')),
                    ':route_name' => trim((string)($b['routeName'] ?? '')),
                    ':category' => trim((string)($b['category'] ?? 'other')),
                    ':direction' => trim((string)($b['direction'] ?? 'from_embilipitiya')),
                    ':origin' => trim((string)($b['origin'] ?? '')),
                    ':destination' => trim((string)($b['destination'] ?? '')),
                    ':bus_name' => trim((string)($b['busName'] ?? '')),
                    ':bus_number' => trim((string)($b['busNumber'] ?? '')),
                    ':operator' => trim((string)($b['operator'] ?? 'Private')),
                    ':service_type' => trim((string)($b['serviceType'] ?? 'Normal')),
                    ':via' => trim((string)($b['via'] ?? '')),
                    ':notes' => trim((string)($b['notes'] ?? '')),
                    ':booking_phone' => trim((string)($b['bookingPhone'] ?? '')),
                    ':booking_link' => sanitizePublicUrl($b['bookingLink'] ?? ''),
                    ':search_en' => buildBusSearchEn($b),
                    ':updated_by' => $user['username'],
                ]);
            }

            if ($faresInput !== null) {
                $pdo->exec('DELETE FROM fares');
                $fareStmt = $pdo->prepare("
                    INSERT INTO fares (route, segment, type, type_code, fare, search_en, updated_by)
                    VALUES (:route, :segment, :type, :type_code, :fare, :search_en, :updated_by)
                ");
                foreach ($faresInput as $f) {
                    if (!is_array($f)) continue;
                    $fareStmt->execute([
                        ':route' => trim((string)($f['route'] ?? '')),
                        ':segment' => trim((string)($f['segment'] ?? '')),
                        ':type' => trim((string)($f['type'] ?? 'Normal')),
                        ':type_code' => trim((string)($f['typeCode'] ?? 'N')),
                        ':fare' => (float)($f['fare'] ?? 0),
                        ':search_en' => buildFareSearchEn($f),
                        ':updated_by' => $user['username'],
                    ]);
                }
            }

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            error_log('[EMB Import Error] ' . $e->getMessage());
            jsonResponse(['success' => false, 'error' => isLocalEnvironment() ? ('Import failed: ' . $e->getMessage()) : 'Import failed.'], 500);
        }

        jsonResponse(['success' => true, 'message' => 'Backup data imported into SQLite successfully.']);
    }

    jsonResponse(['success' => false, 'error' => 'Invalid action.'], 400);
}

jsonResponse(['success' => false, 'error' => 'Method not allowed.'], 405);
