<?php
// SQLite PDO Connection, Schema Initialization & Safe Automatic Seeding

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/translator.php';
require_once __DIR__ . '/seed_data.php';

/**
 * Whether PDO SQLite driver is available in the current PHP runtime.
 */
function isSqliteAvailable(): bool
{
    return class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true);
}

/**
 * Returns singleton PDO connection to the SQLite database.
 */
function getDb(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    if (!isSqliteAvailable()) {
        throw new RuntimeException('SQLite PDO driver (pdo_sqlite) is not enabled in PHP. Start the server using start_server.bat or enable pdo_sqlite.');
    }

    if (!is_dir(DB_DIR)) {
        mkdir(DB_DIR, 0755, true);
    }

    $pdo = new PDO('sqlite:' . DB_PATH, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $pdo->exec('PRAGMA busy_timeout = 5000;');
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA foreign_keys = ON;');

    ensureDatabaseSchema($pdo);
    ensureInitialSeed($pdo);

    return $pdo;
}

/**
 * Create tables & indexes if missing.
 */
function ensureDatabaseSchema(PDO $pdo): void
{
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'employee' CHECK(role IN ('admin', 'employee')),
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
            last_login TEXT
        );

        CREATE TABLE IF NOT EXISTS buses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT NOT NULL UNIQUE,
            time TEXT NOT NULL,
            route TEXT NOT NULL DEFAULT '',
            route_name TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT 'route03',
            direction TEXT NOT NULL DEFAULT 'from_embilipitiya',
            origin TEXT NOT NULL DEFAULT '',
            destination TEXT NOT NULL DEFAULT '',
            bus_name TEXT NOT NULL DEFAULT '',
            bus_number TEXT NOT NULL DEFAULT '',
            operator TEXT NOT NULL DEFAULT 'Private',
            service_type TEXT NOT NULL DEFAULT 'Normal',
            via TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            booking_phone TEXT NOT NULL DEFAULT '',
            booking_link TEXT NOT NULL DEFAULT '',
            search_en TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
            updated_by TEXT NOT NULL DEFAULT 'system'
        );

        CREATE INDEX IF NOT EXISTS idx_buses_category ON buses(category);
        CREATE INDEX IF NOT EXISTS idx_buses_direction ON buses(direction);
        CREATE INDEX IF NOT EXISTS idx_buses_time ON buses(time);

        CREATE TABLE IF NOT EXISTS fares (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            route TEXT NOT NULL DEFAULT '',
            segment TEXT NOT NULL,
            type TEXT NOT NULL DEFAULT 'Normal',
            type_code TEXT NOT NULL DEFAULT 'N',
            fare REAL NOT NULL DEFAULT 0.0,
            search_en TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT (datetime('now', '+5 hours', '+30 minutes')),
            updated_by TEXT NOT NULL DEFAULT 'system'
        );

        CREATE INDEX IF NOT EXISTS idx_fares_route ON fares(route);
        CREATE INDEX IF NOT EXISTS idx_fares_segment ON fares(segment);

        CREATE TABLE IF NOT EXISTS login_attempts (
            attempt_key TEXT PRIMARY KEY,
            failures INTEGER NOT NULL DEFAULT 0,
            first_failure_at INTEGER NOT NULL DEFAULT 0,
            locked_until INTEGER NOT NULL DEFAULT 0
        );
    ");
}

/**
 * Seed users, buses, and fares if any table is empty.
 */
function ensureInitialSeed(PDO $pdo): void
{
    $userCount = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($userCount === 0) {
        $adminPwd = trim((string)getenv('EMB_ADMIN_INIT_PASSWORD')) ?: bin2hex(random_bytes(8));
        $empPwd = trim((string)getenv('EMB_EMP_INIT_PASSWORD')) ?: bin2hex(random_bytes(8));
        $stmt = $pdo->prepare(
            'INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (:u, :p, :n, :r, 1)'
        );
        $stmt->execute([
            ':u' => 'admin',
            ':p' => password_hash($adminPwd, PASSWORD_DEFAULT),
            ':n' => 'System Administrator',
            ':r' => 'admin',
        ]);
        $stmt->execute([
            ':u' => 'kasurikaomesh',
            ':p' => password_hash($empPwd, PASSWORD_DEFAULT),
            ':n' => 'Bus Stand Staff',
            ':r' => 'employee',
        ]);
        error_log('[EMB BUSES] Initial accounts seeded on empty database. Change bootstrap passwords via Admin Panel or set EMB_ADMIN_INIT_PASSWORD / EMB_EMP_INIT_PASSWORD.');
    }

    $busCount = (int)$pdo->query('SELECT COUNT(*) FROM buses')->fetchColumn();
    if ($busCount === 0) {
        seedFactoryBuses($pdo, 'system');
    }

    $fareCount = (int)$pdo->query('SELECT COUNT(*) FROM fares')->fetchColumn();
    if ($fareCount === 0) {
        seedFactoryFares($pdo, 'system');
    }
}

/**
 * Insert or replace factory default bus schedule records inside current transaction or standalone.
 */
function seedFactoryBuses(PDO $pdo, string $actor = 'system'): void
{
    $buses = getInitialBusSeedData();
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

    foreach ($buses as $b) {
        $stmt->execute([
            ':uid' => $b['uid'],
            ':time' => $b['time'],
            ':route' => $b['route'],
            ':route_name' => $b['routeName'],
            ':category' => $b['category'],
            ':direction' => $b['direction'],
            ':origin' => $b['origin'],
            ':destination' => $b['destination'],
            ':bus_name' => $b['busName'],
            ':bus_number' => $b['busNumber'],
            ':operator' => $b['operator'],
            ':service_type' => $b['serviceType'],
            ':via' => $b['via'],
            ':notes' => $b['notes'],
            ':booking_phone' => $b['bookingPhone'],
            ':booking_link' => $b['bookingLink'],
            ':search_en' => buildBusSearchEn($b),
            ':updated_by' => $actor,
        ]);
    }
}

/**
 * Insert factory default fare revision records.
 */
function seedFactoryFares(PDO $pdo, string $actor = 'system'): void
{
    $fares = getInitialFareSeedData();
    $stmt = $pdo->prepare("
        INSERT INTO fares (route, segment, type, type_code, fare, search_en, updated_by)
        VALUES (:route, :segment, :type, :type_code, :fare, :search_en, :updated_by)
    ");

    foreach ($fares as $f) {
        $stmt->execute([
            ':route' => $f['route'],
            ':segment' => $f['segment'],
            ':type' => $f['type'],
            ':type_code' => $f['typeCode'],
            ':fare' => (float)$f['fare'],
            ':search_en' => buildFareSearchEn($f),
            ':updated_by' => $actor,
        ]);
    }
}
