<?php
require_once __DIR__ . '/../includes/auth.php';
$action = $_GET['action'] ?? '';
if (!isSqliteAvailable()) {
    if ($action === 'public') {
        jsonResponse(['success' => true, 'ads' => []]);
    }
    if ($action === 'visit' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        jsonResponse(['success' => true]);
    }
    jsonResponse(['success' => false, 'error' => 'SQLite PDO driver (pdo_sqlite) is not enabled in PHP.'], 503);
}
$pdo = getDb();
$pdo->exec("CREATE TABLE IF NOT EXISTS platform_visitors (visitor_id TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS advertisements (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, image_url TEXT NOT NULL, mobile_image_url TEXT NOT NULL DEFAULT '', link_url TEXT NOT NULL DEFAULT '', placement TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, expires_at TEXT NOT NULL DEFAULT '')");
$adColumns = $pdo->query("PRAGMA table_info(advertisements)")->fetchAll(PDO::FETCH_COLUMN, 1);
if (!in_array('mobile_image_url', $adColumns, true)) {
    $pdo->exec("ALTER TABLE advertisements ADD COLUMN mobile_image_url TEXT NOT NULL DEFAULT ''");
}
// Keep the most recently added active banner in each placement when upgrading
// an existing database, then enforce the rule for every future writer.
$index = $pdo->query("SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_one_active_ad_per_placement'")->fetchColumn();
if (!$index) {
    $pdo->exec('BEGIN IMMEDIATE');
    try {
        $pdo->exec("UPDATE advertisements SET active=0 WHERE active=1 AND id NOT IN (SELECT MAX(id) FROM advertisements WHERE active=1 GROUP BY placement)");
        $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_ad_per_placement ON advertisements(placement) WHERE active=1');
        $pdo->exec('COMMIT');
    } catch (Throwable $e) {
        $pdo->exec('ROLLBACK');
        throw $e;
    }
}
$action = $_GET['action'] ?? '';
if ($action === 'visit' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $id = $_COOKIE['emb_visitor'] ?? '';
    if (!preg_match('/^[a-f0-9]{64}$/', $id)) { $id = bin2hex(random_bytes(32)); setcookie('emb_visitor', $id, ['expires'=>time()+31536000, 'path'=>'/', 'httponly'=>true, 'samesite'=>'Lax', 'secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off']); }
    $now = time(); $stmt = $pdo->prepare('INSERT INTO platform_visitors VALUES (?, ?, ?) ON CONFLICT(visitor_id) DO UPDATE SET last_seen=excluded.last_seen'); $stmt->execute([$id,$now,$now]);
    jsonResponse(['success'=>true]);
}
if ($action === 'public') {
    $stmt = $pdo->query("SELECT title,image_url,mobile_image_url,link_url,placement FROM advertisements WHERE active=1 AND (expires_at='' OR expires_at >= date('now','+5 hours','+30 minutes')) ORDER BY id DESC");
    jsonResponse(['success'=>true,'ads'=>$stmt->fetchAll()]);
}
if ($action === 'stats') {
    requireAdminApi(false); $now=time();
    $stmt=$pdo->prepare('SELECT COUNT(*) AS total, SUM(CASE WHEN last_seen >= ? THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN last_seen < ? THEN 1 ELSE 0 END) AS past FROM platform_visitors'); $stmt->execute([$now-300,$now-300]);
    jsonResponse(['success'=>true,'stats'=>$stmt->fetch()]);
}
if ($action === 'ads') {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') { requireAdminApi(false); jsonResponse(['success'=>true,'ads'=>$pdo->query('SELECT * FROM advertisements ORDER BY id DESC')->fetchAll()]); }
    requireAdminApi(); $data=getJsonInput();
    if (($data['operation'] ?? '') === 'delete') { $stmt=$pdo->prepare('DELETE FROM advertisements WHERE id=?'); $stmt->execute([(int)($data['id']??0)]); jsonResponse(['success'=>true]); }
    $title=trim((string)($data['title']??'')); $image=trim((string)($data['image_url']??'')); $mobileImage=trim((string)($data['mobile_image_url']??'')); $link=trim((string)($data['link_url']??'')); $placement=$data['placement']??''; $expiry=$data['expires_at']??'';
    $validUrl=static fn($url) => filter_var($url,FILTER_VALIDATE_URL) && in_array(strtolower((string)parse_url($url,PHP_URL_SCHEME)),['http','https'],true);
    $isValidImage=static fn($url) => $validUrl($url) || (preg_match('~^assets/images/[a-zA-Z0-9_-]+\.(svg|png|jpg|jpeg|webp)$~', $url) && is_file(__DIR__ . '/../' . $url));
    if (!$title || strlen($title)>480 || !$isValidImage($image) || ($mobileImage !== '' && !$isValidImage($mobileImage)) || ($link && !$validUrl($link)) || !in_array($placement,['home_top','fares_top','footer'],true) || ($expiry && (!preg_match('/^\d{4}-\d{2}-\d{2}$/',$expiry) || !checkdate((int)substr($expiry,5,2),(int)substr($expiry,8,2),(int)substr($expiry,0,4))))) jsonResponse(['success'=>false,'error'=>'Please provide a title, valid image URL, placement and expiry date.'],422);
    $values=[$title,$image,$mobileImage,$link,$placement,!empty($data['active'])?1:0,$expiry]; $id=(int)($data['id']??0);
    if ($id) { $values[]=$id; $stmt=$pdo->prepare('UPDATE advertisements SET title=?,image_url=?,mobile_image_url=?,link_url=?,placement=?,active=?,expires_at=? WHERE id=?'); } else $stmt=$pdo->prepare('INSERT INTO advertisements(title,image_url,mobile_image_url,link_url,placement,active,expires_at) VALUES(?,?,?,?,?,?,?)');
    try {
        $stmt->execute($values);
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? null) === 19 && str_contains($e->getMessage(), 'advertisements.placement')) {
            jsonResponse(['success'=>false,'code'=>'placement_conflict','error'=>'An active banner already exists for this placement. Deactivate it before activating another.'],409);
        }
        throw $e;
    }
    jsonResponse(['success'=>true]);
}
jsonResponse(['success'=>false,'error'=>'Unknown action'],404);
