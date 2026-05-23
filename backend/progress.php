<?php
include 'db.php';

// Set JSON response header
header("Content-Type: application/json; charset=utf-8");

// ==============================
// SAVE / UPDATE PROGRESS (POST)
// ==============================
if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    $userIdRaw = isset($_POST['user_id']) ? trim($_POST['user_id']) : '';
    $courseIdRaw = isset($_POST['course_id']) ? trim($_POST['course_id']) : '';
    $completedRaw = isset($_POST['completed']) ? trim($_POST['completed']) : '';

    if ($userIdRaw === '' || $courseIdRaw === '' || $completedRaw === '' || !ctype_digit($userIdRaw) || !ctype_digit($courseIdRaw) || !ctype_digit($completedRaw)) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => 'user_id, course_id, and completed are required']);
        exit;
    }

    $userId = (int)$userIdRaw;
    $courseId = (int)$courseIdRaw;
    $completed = (int)$completedRaw;
    $completed = $completed ? 1 : 0;

    // Check if record already exists
    $stmt = $conn->prepare('SELECT id FROM progress WHERE user_id = ? AND course_id = ?');
    $stmt->bind_param('ii', $userId, $courseId);
    $stmt->execute();
    $existing = $stmt->get_result()->fetch_assoc();

    if ($existing) {
        $stmt = $conn->prepare('UPDATE progress SET completed = ? WHERE user_id = ? AND course_id = ?');
        $stmt->bind_param('iii', $completed, $userId, $courseId);
        $stmt->execute();
        echo json_encode(['ok' => true, 'message' => 'Progress updated']);
    } else {
        $stmt = $conn->prepare('INSERT INTO progress(user_id, course_id, completed) VALUES(?, ?, ?)');
        $stmt->bind_param('iii', $userId, $courseId, $completed);
        $stmt->execute();
        echo json_encode(['ok' => true, 'message' => 'Progress saved']);
    }

    exit;
}


// ==============================
// GET PROGRESS (GET)
// ==============================
if ($_SERVER['REQUEST_METHOD'] === 'GET') {

    $userIdRaw = isset($_GET['user_id']) ? trim($_GET['user_id']) : '';
    $courseIdRaw = isset($_GET['course_id']) ? trim($_GET['course_id']) : '';

    if ($userIdRaw === '' || $courseIdRaw === '' || !ctype_digit($userIdRaw) || !ctype_digit($courseIdRaw)) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => 'user_id and course_id are required']);
        exit;
    }

    $userId = (int)$userIdRaw;
    $courseId = (int)$courseIdRaw;

    $stmt = $conn->prepare('SELECT id, user_id, course_id, completed FROM progress WHERE user_id = ? AND course_id = ?');
    $stmt->bind_param('ii', $userId, $courseId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $row = $result->fetch_assoc();
        $row['id'] = (int)$row['id'];
        $row['user_id'] = (int)$row['user_id'];
        $row['course_id'] = (int)$row['course_id'];
        $row['completed'] = (int)$row['completed'];
        echo json_encode(['ok' => true, 'progress' => $row]);
    } else {
        echo json_encode(['ok' => true, 'progress' => ['completed' => 0]]);
    }

    exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
?>