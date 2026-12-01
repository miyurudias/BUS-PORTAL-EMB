<?php
// Core Application Configuration & Helpers

date_default_timezone_set('Asia/Colombo');

define('APP_ROOT', dirname(__DIR__));
define('DB_DIR', APP_ROOT . DIRECTORY_SEPARATOR . 'database');
define('DB_PATH', DB_DIR . DIRECTORY_SEPARATOR . 'bus_portal.sqlite');
define('APP_NAME', 'ඇඹිලිපිටිය බස් සේවා ද්වාරය | Embilipitiya Bus Portal');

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
