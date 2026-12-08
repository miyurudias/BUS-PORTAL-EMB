<?php
// Core Application Configuration & Helpers

date_default_timezone_set('Asia/Colombo');

if (!function_exists('mb_strtolower')) {
    function mb_strtolower(string $string, ?string $encoding = null): string
    {
        return strtolower($string);
    }
}

define('APP_ROOT', dirname(__DIR__));

/**
 * Resolve SQLite database file path.
 * On cPanel, moving bus_portal.sqlite into ../emb_private/ (outside public_html) is automatically detected.
 */
function resolveDatabasePath(): string
{
    $envPath = trim((string)getenv('EMB_DB_PATH'));
    if ($envPath !== '') {
        return $envPath;
    }

    $externalDir = dirname(APP_ROOT) . DIRECTORY_SEPARATOR . 'emb_private';
    $externalFile = $externalDir . DIRECTORY_SEPARATOR . 'bus_portal.sqlite';
    if (is_file($externalFile) || is_dir($externalDir)) {
        return $externalFile;
    }

    return APP_ROOT . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'bus_portal.sqlite';
}

define('DB_PATH', resolveDatabasePath());
define('DB_DIR', dirname(DB_PATH));
define('APP_NAME', 'EMB BUSES | ඇඹිලිපිටිය බස් සේවා ද්වාරය');

function isLocalEnvironment(): bool
{
    $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? 'localhost'));
    $bareHost = explode(':', $host)[0];
    return in_array($bareHost, ['localhost', '127.0.0.1', '::1'], true)
        || str_starts_with($bareHost, '192.168.')
        || str_starts_with($bareHost, '10.');
}

function isApiRequest(): bool
{
    $script = str_replace('\\', '/', (string)($_SERVER['SCRIPT_FILENAME'] ?? $_SERVER['SCRIPT_NAME'] ?? ''));
    return str_contains($script, '/api/');
}

/**
 * Validate external booking/destination URLs to allow only safe http/https targets.
 */
function sanitizePublicUrl(?string $raw): string
{
    $val = trim((string)($raw ?? ''));
    if ($val === '') {
        return '';
    }
    if (!preg_match('~^[a-zA-Z][a-zA-Z0-9+.-]*:~', $val)) {
        // Bare domain such as "sltb.eseat.lk"
        if (preg_match('~^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(/.*)?$~', $val)) {
            $val = 'https://' . $val;
        } else {
            return '';
        }
    }
    if (!filter_var($val, FILTER_VALIDATE_URL)) {
        return '';
    }
    $scheme = strtolower((string)parse_url($val, PHP_URL_SCHEME));
    return in_array($scheme, ['http', 'https'], true) ? $val : '';
}

if (PHP_SAPI !== 'cli' && !headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
}

if (PHP_SAPI !== 'cli' && isApiRequest()) {
    ini_set('display_errors', '0');
    set_exception_handler(static function (Throwable $e): void {
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        }
        error_log('[EMB API Error] ' . $e->getMessage());
        echo json_encode([
            'success' => false,
            'error' => isLocalEnvironment() ? $e->getMessage() : 'Internal server error.',
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    });
}

/**
 * Send a JSON response and terminate execution.
 */
function jsonResponse(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Safely parse JSON request body.
 */
function getJsonInput(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        $cached = [];
        return $cached;
    }
    $decoded = json_decode($raw, true);
    $cached = is_array($decoded) ? $decoded : [];
    return $cached;
}

/**
 * Escape output for safe HTML rendering.
 */
function h(?string $value): string
{
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
