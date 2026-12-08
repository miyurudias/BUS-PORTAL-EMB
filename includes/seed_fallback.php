<?php
// Pure-PHP Seed Data Fallback for Public Read Endpoints when pdo_sqlite is unavailable in host PHP

require_once __DIR__ . '/db.php';

function getFallbackBuses(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $raw = getInitialBusSeedData();
    $rows = [];
    foreach ($raw as $idx => $b) {
        $searchEn = buildBusSearchEn($b);
        $rows[] = [
            'id' => $idx + 1,
            'uid' => $b['uid'] ?? ('seed-' . ($idx + 1)),
            'time' => $b['time'] ?? '00:00',
            'route' => $b['route'] ?? '',
            'routeName' => $b['routeName'] ?? '',
            'category' => $b['category'] ?? 'other',
            'direction' => $b['direction'] ?? 'from_embilipitiya',
            'origin' => $b['origin'] ?? '',
            'destination' => $b['destination'] ?? '',
            'busName' => $b['busName'] ?? '',
            'busNumber' => $b['busNumber'] ?? '',
            'operator' => $b['operator'] ?? 'Private',
            'serviceType' => $b['serviceType'] ?? 'Normal',
            'via' => $b['via'] ?? '',
            'notes' => $b['notes'] ?? '',
            'bookingPhone' => $b['bookingPhone'] ?? '',
            'bookingLink' => $b['bookingLink'] ?? '',
            'updatedAt' => '',
            'updatedBy' => 'system',
            'searchEn' => $searchEn,
        ];
    }
    $cached = $rows;
    return $cached;
}

function getFallbackFares(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $raw = getInitialFareSeedData();
    $rows = [];
    foreach ($raw as $idx => $f) {
        $rows[] = [
            'id' => $idx + 1,
            'route' => $f['route'] ?? '',
            'segment' => $f['segment'] ?? '',
            'type' => $f['type'] ?? 'Normal',
            'typeCode' => $f['typeCode'] ?? 'N',
            'fare' => (float)($f['fare'] ?? 0),
            'updatedAt' => '',
            'updatedBy' => 'system',
            'searchEn' => translateToEnglishSearch($f['segment'] ?? ''),
        ];
    }
    $cached = $rows;
    return $cached;
}

function fallbackMatchesSearch(array $b, string $search): bool
{
    if ($search === '') {
        return true;
    }
    $tokens = preg_split('/\s+/', trim($search), -1, PREG_SPLIT_NO_EMPTY);
    $fields = [
        $b['time'], $b['route'], $b['destination'],
        $b['busName'], $b['busNumber'], $b['operator'], $b['serviceType'],
        $b['via'], $b['bookingPhone'], $b['searchEn']
    ];
    if (($b['direction'] ?? '') === 'to_embilipitiya') {
        $fields[] = $b['origin'] ?? '';
    }
    $haystack = mb_strtolower(implode(' ', $fields), 'UTF-8');
    $normalizedBound = ' ' . str_replace([',', '(', ')', '-', '/', '.', '|'], ' ', $haystack);

    foreach ($tokens as $tok) {
        $tLow = mb_strtolower(trim($tok), 'UTF-8');
        if ($tLow === '') continue;
        // Support simple morning/afternoon/evening/night or HH:MM time token
        if (in_array($tLow, ['morning', 'ude', 'උදේ', 'උදෑසන'], true)) {
            if ($b['time'] >= '04:00' && $b['time'] < '12:00') continue;
            return false;
        }
        if (in_array($tLow, ['afternoon', 'noon', 'dawal', 'දවල්'], true)) {
            if ($b['time'] >= '12:00' && $b['time'] < '16:00') continue;
            return false;
        }
        if (in_array($tLow, ['evening', 'hawasa', 'හවස', 'සවස'], true)) {
            if ($b['time'] >= '16:00' && $b['time'] < '20:00') continue;
            return false;
        }
        if (in_array($tLow, ['night', 'midnight', 'rae', 'රෑ', 'රාත්‍රී'], true)) {
            if ($b['time'] >= '20:00' || $b['time'] < '04:00') continue;
            return false;
        }
        if (preg_match('/^(\d{1,2})(?::(\d{0,2}))?\s*(am|pm)$/', str_replace('.', ':', $tLow), $m)) {
            $h = (int)$m[1];
            $min = $m[2] ?? '';
            $h24 = ($m[3] === 'am') ? ($h === 12 ? 0 : $h) : ($h === 12 ? 12 : $h + 12);
            $prefix = str_pad((string)$h24, 2, '0', STR_PAD_LEFT) . ':' . $min;
            if (str_starts_with($b['time'], $prefix)) continue;
            return false;
        }
        if (preg_match('/^[a-z]+$/', $tLow)) {
            if (!str_contains($normalizedBound, ' ' . $tLow)) {
                return false;
            }
        } elseif (!str_contains($haystack, $tLow)) {
            return false;
        }
    }
    return true;
}

function fallbackFilterBuses(array $buses, array $filters): array
{
    $tab = $filters['tab'] ?? 'all';
    $routeExact = trim((string)($filters['routeExact'] ?? ''));
    $direction = $filters['direction'] ?? 'all';
    $service = $filters['service'] ?? 'all';
    $operator = $filters['operator'] ?? 'all';
    $search = trim((string)($filters['search'] ?? ''));

    return array_values(array_filter($buses, static function (array $b) use ($tab, $routeExact, $direction, $service, $operator, $search): bool {
        if ($tab === 'booking') {
            if (trim($b['bookingPhone']) === '' && trim($b['bookingLink']) === '') return false;
        } elseif ($tab !== 'all' && $tab !== '' && $b['category'] !== $tab) {
            return false;
        }
        if ($routeExact !== '' && $b['route'] !== $routeExact) return false;
        if ($direction !== 'all' && $direction !== '' && $b['direction'] !== $direction) return false;
        if ($service !== 'all' && $service !== '' && $b['serviceType'] !== $service) return false;
        if ($operator !== 'all' && $operator !== '' && $b['operator'] !== $operator) return false;
        return fallbackMatchesSearch($b, $search);
    }));
}

function fallbackPaginate(array $items, int $page, int $limit): array
{
    $total = count($items);
    $totalPages = max(1, (int)ceil($total / $limit));
    $safePage = max(1, min($page, $totalPages));
    $offset = ($safePage - 1) * $limit;
    return [
        'items' => array_slice($items, $offset, $limit),
        'pagination' => [
            'page' => $safePage,
            'limit' => $limit,
            'total' => $total,
            'totalPages' => $totalPages,
        ],
    ];
}

function fallbackBusSummary(array $buses, array $fares): array
{
    $catCounts = [];
    $bookingCount = 0;
    $depRows = [];
    foreach ($buses as $b) {
        $cat = $b['category'];
        $catCounts[$cat] = ($catCounts[$cat] ?? 0) + 1;
        if (trim($b['bookingPhone']) !== '' || trim($b['bookingLink']) !== '') {
            $bookingCount++;
        }
        if ($b['direction'] === 'from_embilipitiya') {
            $depRows[] = $b;
        }
    }
    usort($depRows, static fn(array $a, array $b): int => strcmp($a['time'], $b['time']) ?: ($a['id'] <=> $b['id']));

    $nowMinutes = ((int)date('G')) * 60 + (int)date('i');
    $mainCats = ['route03', 'route122', 'expressway', 'route69'];
    $nextBus = null;
    $isTomorrow = false;
    $upcomingByRoute = [];
    $firstByRoute = [];

    foreach ($depRows as $b) {
        $parts = explode(':', $b['time']);
        $mins = ((int)($parts[0] ?? 0)) * 60 + (int)($parts[1] ?? 0);
        $cat = $b['category'];
        if (in_array($cat, $mainCats, true)) {
            $firstByRoute[$cat] ??= $b;
            if ($mins > $nowMinutes && !isset($upcomingByRoute[$cat])) {
                $upcomingByRoute[$cat] = ['bus' => $b, 'isTomorrow' => false];
            }
        }
        if ($mins > $nowMinutes && $nextBus === null) {
            $nextBus = $b;
        }
    }
    if ($nextBus === null && count($depRows) > 0) {
        $nextBus = $depRows[0];
        $isTomorrow = true;
    }
    foreach ($mainCats as $cat) {
        if (!isset($upcomingByRoute[$cat]) && isset($firstByRoute[$cat])) {
            $upcomingByRoute[$cat] = ['bus' => $firstByRoute[$cat], 'isTomorrow' => true];
        }
    }

    $longDist = ($catCounts['route69'] ?? 0) + ($catCounts['southern'] ?? 0) + ($catCounts['uvawellassa'] ?? 0) + ($catCounts['other'] ?? 0);
    return [
        'stats' => [
            'total' => count($buses),
            'expressway' => $catCounts['expressway'] ?? 0,
            'route03' => $catCounts['route03'] ?? 0,
            'route122' => $catCounts['route122'] ?? 0,
            'longDistance' => $longDist,
        ],
        'tabCounts' => [
            'all' => count($buses),
            'route03' => $catCounts['route03'] ?? 0,
            'route122' => $catCounts['route122'] ?? 0,
            'expressway' => $catCounts['expressway'] ?? 0,
            'route69' => $catCounts['route69'] ?? 0,
            'southern' => $catCounts['southern'] ?? 0,
            'uvawellassa' => $catCounts['uvawellassa'] ?? 0,
            'other' => $catCounts['other'] ?? 0,
            'fares' => count($fares),
            'booking' => $bookingCount,
        ],
        'nextBus' => $nextBus ? ['bus' => $nextBus, 'isTomorrow' => $isTomorrow] : null,
        'upcomingByRoute' => $upcomingByRoute,
    ];
}

function fallbackHandleBusesGet(): void
{
    $buses = getFallbackBuses();
    $fares = getFallbackFares();

    if (isset($_GET['uid'])) {
        $uid = trim((string)$_GET['uid']);
        foreach ($buses as $b) {
            if ($b['uid'] === $uid) jsonResponse(['success' => true, 'bus' => $b]);
        }
        jsonResponse(['success' => false, 'error' => 'Trip not found'], 404);
    }
    if (isset($_GET['id'])) {
        $id = (int)$_GET['id'];
        foreach ($buses as $b) {
            if ($b['id'] === $id) jsonResponse(['success' => true, 'bus' => $b]);
        }
        jsonResponse(['success' => false, 'error' => 'Trip not found'], 404);
    }
    if (($_GET['snapshot'] ?? '') === '1') {
        $sortedBuses = $buses;
        usort($sortedBuses, static fn($a, $b) => strcmp($a['time'], $b['time']) ?: ($a['id'] <=> $b['id']));
        $sortedFares = $fares;
        usort($sortedFares, static fn($a, $b) => strcmp($a['segment'], $b['segment']) ?: ($a['id'] <=> $b['id']));
        jsonResponse([
            'success' => true,
            'version' => 1,
            'updatedAt' => null,
            'buses' => $sortedBuses,
            'fares' => array_map(static fn($r) => [
                'id' => $r['id'], 'route' => $r['route'], 'segment' => $r['segment'],
                'type' => $r['type'], 'typeCode' => $r['typeCode'], 'fare' => $r['fare'], 'searchEn' => $r['searchEn'],
            ], $sortedFares),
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
    $sort = $_GET['sort'] ?? 'time';
    $sorted = $buses;
    usort($sorted, static function ($a, $b) use ($sort): int {
        if ($sort === 'destination') return strcmp($a['destination'], $b['destination']) ?: strcmp($a['time'], $b['time']);
        if ($sort === 'route') return strcmp($a['route'], $b['route']) ?: strcmp($a['time'], $b['time']);
        return strcmp($a['time'], $b['time']) ?: ($a['id'] <=> $b['id']);
    });

    $summary = fallbackBusSummary($buses, $fares);
    if ($mode === 'side-by-side' && ($filters['direction'] === 'all' || $filters['direction'] === '')) {
        $colLimit = max(1, min(100, (int)($_GET['col_limit'] ?? 8)));
        $depPage = max(1, (int)($_GET['dep_page'] ?? 1));
        $arrPage = max(1, (int)($_GET['arr_page'] ?? 1));
        $depRes = fallbackPaginate(fallbackFilterBuses($sorted, array_merge($filters, ['direction' => 'from_embilipitiya'])), $depPage, $colLimit);
        $arrRes = fallbackPaginate(fallbackFilterBuses($sorted, array_merge($filters, ['direction' => 'to_embilipitiya'])), $arrPage, $colLimit);
        jsonResponse([
            'success' => true,
            'mode' => 'side-by-side',
            'departures' => $depRes,
            'arrivals' => $arrRes,
            'totalMatched' => $depRes['pagination']['total'] + $arrRes['pagination']['total'],
            'stats' => $summary['stats'],
            'tabCounts' => $summary['tabCounts'],
            'nextBus' => $summary['nextBus'],
            'upcomingByRoute' => $summary['upcomingByRoute'],
        ]);
    }

    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = max(1, min(100, (int)($_GET['limit'] ?? 12)));
    $res = fallbackPaginate(fallbackFilterBuses($sorted, $filters), $page, $limit);
    jsonResponse([
        'success' => true,
        'mode' => $mode,
        'items' => $res['items'],
        'pagination' => $res['pagination'],
        'totalMatched' => $res['pagination']['total'],
        'stats' => $summary['stats'],
        'tabCounts' => $summary['tabCounts'],
        'nextBus' => $summary['nextBus'],
        'upcomingByRoute' => $summary['upcomingByRoute'],
    ]);
}

function fallbackHandleFaresGet(): void
{
    $fares = getFallbackFares();
    if (($_GET['action'] ?? '') === 'calculator') {
        $sorted = $fares;
        usort($sorted, static fn($a, $b) => strcmp($a['segment'], $b['segment']) ?: ($a['id'] <=> $b['id']));
        jsonResponse(['success' => true, 'items' => $sorted]);
    }
    $search = trim((string)($_GET['search'] ?? ''));
    $routeFilter = trim((string)($_GET['route'] ?? 'all'));
    $typeFilter = trim((string)($_GET['type'] ?? 'all'));
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = max(1, min(100, (int)($_GET['limit'] ?? 15)));

    $routes = array_values(array_unique(array_filter(array_column($fares, 'route'))));
    sort($routes);

    $filtered = array_values(array_filter($fares, static function ($f) use ($routeFilter, $typeFilter, $search): bool {
        if ($routeFilter !== '' && $routeFilter !== 'all' && $f['route'] !== $routeFilter) return false;
        if ($typeFilter !== '' && $typeFilter !== 'all' && $f['type'] !== $typeFilter) return false;
        if ($search !== '') {
            $q = mb_strtolower($search, 'UTF-8');
            $hay = mb_strtolower("{$f['route']} {$f['segment']} {$f['type']} {$f['typeCode']} {$f['searchEn']}", 'UTF-8');
            if (!str_contains($hay, $q)) return false;
        }
        return true;
    }));
    $res = fallbackPaginate($filtered, $page, $limit);
    jsonResponse([
        'success' => true,
        'items' => $res['items'],
        'routes' => $routes,
        'pagination' => $res['pagination'],
    ]);
}
