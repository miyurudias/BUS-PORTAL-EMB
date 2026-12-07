<?php
// Employee & Admin Account Management API

require_once dirname(__DIR__) . '/includes/auth.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo = getDb();

if ($method === 'GET') {
    $user = requireAdminApi(false);
    $rows = $pdo->query('SELECT id, username, full_name, role, is_active, created_at, last_login FROM users ORDER BY id ASC')->fetchAll();
    jsonResponse([
        'success' => true,
        'users' => array_map(static function ($r) {
            return [
                'id' => (int)$r['id'],
                'username' => $r['username'],
                'fullName' => $r['full_name'],
                'role' => $r['role'],
                'isActive' => (int)$r['is_active'] === 1,
                'createdAt' => $r['created_at'],
                'lastLogin' => $r['last_login'] ?? '-',
            ];
        }, $rows),
    ]);
}

if ($method === 'POST') {
    $body = getJsonInput();
    $action = $body['action'] ?? '';

    // Any authenticated user can change their own password
    if ($action === 'change_password') {
        $user = requireAuthApi(true);
        $currentPwd = (string)($body['currentPassword'] ?? '');
        $newPwd = (string)($body['newPassword'] ?? '');

        if (strlen($newPwd) < 6) {
            jsonResponse(['success' => false, 'error' => 'New password must be at least 6 characters long.'], 422);
        }

        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id');
        $stmt->execute([':id' => $user['id']]);
        $hash = $stmt->fetchColumn();

        if (!$hash || !password_verify($currentPwd, $hash)) {
            jsonResponse(['success' => false, 'error' => 'Current password is incorrect.'], 422);
        }

        $upd = $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id');
        $upd->execute([
            ':h' => password_hash($newPwd, PASSWORD_DEFAULT),
            ':id' => $user['id'],
        ]);

        jsonResponse(['success' => true, 'message' => 'Your password has been updated successfully.']);
    }

    // Any authenticated user can change their own username
    if ($action === 'change_username') {
        $user = requireAuthApi(true);
        $newUsername = trim((string)($body['newUsername'] ?? ''));
        $currentPwd = (string)($body['currentPassword'] ?? '');

        if (!preg_match('/^[A-Za-z0-9_.-]{3,32}$/', $newUsername)) {
            jsonResponse(['success' => false, 'error' => 'Username must be 3-32 characters (letters, numbers, _, ., -).'], 422);
        }

        $stmt = $pdo->prepare('SELECT username, password_hash FROM users WHERE id = :id');
        $stmt->execute([':id' => $user['id']]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($currentPwd, $row['password_hash'])) {
            jsonResponse(['success' => false, 'error' => 'Current password is incorrect.'], 422);
        }

        $oldUsername = (string)$row['username'];
        if ($newUsername === $oldUsername) {
            jsonResponse(['success' => false, 'error' => 'New username is the same as your current username.'], 422);
        }

        $exists = $pdo->prepare('SELECT id FROM users WHERE username = :u AND id != :id');
        $exists->execute([':u' => $newUsername, ':id' => $user['id']]);
        if ($exists->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Username is already taken by another account.'], 409);
        }

        $pdo->beginTransaction();
        try {
            $upd = $pdo->prepare('UPDATE users SET username = :u WHERE id = :id');
            $upd->execute([':u' => $newUsername, ':id' => $user['id']]);

            $updBuses = $pdo->prepare('UPDATE buses SET updated_by = :newU WHERE updated_by = :oldU');
            $updBuses->execute([':newU' => $newUsername, ':oldU' => $oldUsername]);

            $updFares = $pdo->prepare('UPDATE fares SET updated_by = :newU WHERE updated_by = :oldU');
            $updFares->execute([':newU' => $newUsername, ':oldU' => $oldUsername]);

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'error' => 'Failed to update username.'], 500);
        }

        jsonResponse([
            'success' => true,
            'username' => $newUsername,
            'message' => "Username updated to '$newUsername'.",
        ]);
    }

    // All remaining user management actions require Admin role
    $adminUser = requireAdminApi(true);

    if ($action === 'create') {
        $username = trim((string)($body['username'] ?? ''));
        $fullName = trim((string)($body['fullName'] ?? ''));
        $role = trim((string)($body['role'] ?? 'employee'));
        $password = (string)($body['password'] ?? '');

        if (!preg_match('/^[A-Za-z0-9_.-]{3,32}$/', $username)) {
            jsonResponse(['success' => false, 'error' => 'Username must be 3-32 characters (letters, numbers, _, ., -).'], 422);
        }
        if ($fullName === '' || strlen($password) < 6) {
            jsonResponse(['success' => false, 'error' => 'Full name and a password of at least 6 characters are required.'], 422);
        }
        if (!in_array($role, ['admin', 'employee'], true)) {
            $role = 'employee';
        }

        $exists = $pdo->prepare('SELECT id FROM users WHERE username = :u');
        $exists->execute([':u' => $username]);
        if ($exists->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Username already exists.'], 409);
        }

        $stmt = $pdo->prepare('INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (:u, :p, :n, :r, 1)');
        $stmt->execute([
            ':u' => $username,
            ':p' => password_hash($password, PASSWORD_DEFAULT),
            ':n' => $fullName,
            ':r' => $role,
        ]);

        jsonResponse(['success' => true, 'message' => "Account '$username' created successfully."], 201);
    }

    if ($action === 'toggle_active') {
        $targetId = (int)($body['id'] ?? 0);
        if ($targetId <= 0 || $targetId === (int)$adminUser['id']) {
            jsonResponse(['success' => false, 'error' => 'Cannot deactivate your own active session account.'], 422);
        }

        $stmt = $pdo->prepare('UPDATE users SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = :id');
        $stmt->execute([':id' => $targetId]);
        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'User not found.'], 404);
        }
        jsonResponse(['success' => true, 'message' => 'Account status updated.']);
    }

    if ($action === 'reset_password') {
        $targetId = (int)($body['id'] ?? 0);
        $newPwd = (string)($body['newPassword'] ?? '');
        if ($targetId <= 0 || strlen($newPwd) < 6) {
            jsonResponse(['success' => false, 'error' => 'Valid user ID and password (min 6 chars) are required.'], 422);
        }

        $stmt = $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id');
        $stmt->execute([
            ':h' => password_hash($newPwd, PASSWORD_DEFAULT),
            ':id' => $targetId,
        ]);
        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'User not found.'], 404);
        }
        jsonResponse(['success' => true, 'message' => 'Employee password reset successfully.']);
    }

    if ($action === 'update_user') {
        $targetId = (int)($body['id'] ?? 0);
        $newUsername = trim((string)($body['username'] ?? ''));
        $newFullName = trim((string)($body['fullName'] ?? ''));

        if ($targetId <= 0 || !preg_match('/^[A-Za-z0-9_.-]{3,32}$/', $newUsername) || $newFullName === '') {
            jsonResponse(['success' => false, 'error' => 'Valid username (3-32 chars: letters, numbers, _, ., -) and full name are required.'], 422);
        }

        $curStmt = $pdo->prepare('SELECT username FROM users WHERE id = :id');
        $curStmt->execute([':id' => $targetId]);
        $oldUsername = $curStmt->fetchColumn();
        if ($oldUsername === false) {
            jsonResponse(['success' => false, 'error' => 'User not found.'], 404);
        }

        $exists = $pdo->prepare('SELECT id FROM users WHERE username = :u AND id != :id');
        $exists->execute([':u' => $newUsername, ':id' => $targetId]);
        if ($exists->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Username already exists.'], 409);
        }

        $pdo->beginTransaction();
        try {
            $upd = $pdo->prepare('UPDATE users SET username = :u, full_name = :n WHERE id = :id');
            $upd->execute([':u' => $newUsername, ':n' => $newFullName, ':id' => $targetId]);

            if ($newUsername !== $oldUsername) {
                $updBuses = $pdo->prepare('UPDATE buses SET updated_by = :newU WHERE updated_by = :oldU');
                $updBuses->execute([':newU' => $newUsername, ':oldU' => $oldUsername]);

                $updFares = $pdo->prepare('UPDATE fares SET updated_by = :newU WHERE updated_by = :oldU');
                $updFares->execute([':newU' => $newUsername, ':oldU' => $oldUsername]);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'error' => 'Failed to update account details.'], 500);
        }

        jsonResponse([
            'success' => true,
            'user' => [
                'id' => $targetId,
                'username' => $newUsername,
                'fullName' => $newFullName,
            ],
            'message' => "Account updated to '$newUsername'.",
        ]);
    }

    if ($action === 'delete') {
        $targetId = (int)($body['id'] ?? 0);
        if ($targetId <= 0 || $targetId === (int)$adminUser['id']) {
            jsonResponse(['success' => false, 'error' => 'Cannot delete your own logged-in account.'], 422);
        }

        $stmt = $pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute([':id' => $targetId]);
        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'error' => 'User not found.'], 404);
        }
        jsonResponse(['success' => true, 'message' => 'User account deleted.']);
    }

    jsonResponse(['success' => false, 'error' => 'Invalid user action.'], 400);
}

jsonResponse(['success' => false, 'error' => 'Method not allowed.'], 405);
