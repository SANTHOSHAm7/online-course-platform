<?php
include 'db.php';

header('Content-Type: application/json; charset=utf-8');

function ensureLearningTable(mysqli $conn): void {
  // Per-user daily totals (seconds)
  $conn->query(
    "CREATE TABLE IF NOT EXISTS learning_log (\n"
    . "  id INT AUTO_INCREMENT PRIMARY KEY,\n"
    . "  user_id INT NOT NULL,\n"
    . "  day_date DATE NOT NULL,\n"
    . "  seconds INT NOT NULL DEFAULT 0,\n"
    . "  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,\n"
    . "  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\n"
    . "  UNIQUE KEY uniq_user_day (user_id, day_date),\n"
    . "  INDEX idx_user_day (user_id, day_date)\n"
    . ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
  );
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
  ensureLearningTable($conn);

  $userIdRaw = isset($_GET['user_id']) ? trim($_GET['user_id']) : '';
  if ($userIdRaw === '' || !ctype_digit($userIdRaw)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'user_id is required']);
    exit;
  }
  $userId = (int)$userIdRaw;

  // Last 21 days (including today)
  $stmt = $conn->prepare(
    'SELECT day_date, seconds FROM learning_log WHERE user_id = ? AND day_date >= DATE_SUB(CURDATE(), INTERVAL 20 DAY) ORDER BY day_date ASC'
  );
  $stmt->bind_param('i', $userId);
  $stmt->execute();
  $res = $stmt->get_result();

  $days = [];
  while ($row = $res->fetch_assoc()) {
    $days[] = [
      'day' => $row['day_date'],
      'seconds' => (int)$row['seconds']
    ];
  }

  $stmt = $conn->prepare('SELECT COALESCE(SUM(seconds),0) AS total_seconds FROM learning_log WHERE user_id = ?');
  $stmt->bind_param('i', $userId);
  $stmt->execute();
  $total = (int)($stmt->get_result()->fetch_assoc()['total_seconds'] ?? 0);

  echo json_encode([
    'ok' => true,
    'days' => $days,
    'total_seconds' => $total
  ]);
  exit;
}

if ($method === 'POST') {
  ensureLearningTable($conn);

  $userIdRaw = isset($_POST['user_id']) ? trim($_POST['user_id']) : '';
  $secondsRaw = isset($_POST['seconds']) ? trim($_POST['seconds']) : '';

  if ($userIdRaw === '' || $secondsRaw === '' || !ctype_digit($userIdRaw) || !ctype_digit($secondsRaw)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'user_id and seconds are required']);
    exit;
  }

  $userId = (int)$userIdRaw;
  $seconds = (int)$secondsRaw;

  // Avoid absurd values from the client
  if ($seconds <= 0) {
    echo json_encode(['ok' => true, 'message' => 'No time added']);
    exit;
  }
  if ($seconds > 3600) $seconds = 3600;

  $today = date('Y-m-d');

  $stmt = $conn->prepare(
    'INSERT INTO learning_log (user_id, day_date, seconds) VALUES (?, ?, ?) '
    . 'ON DUPLICATE KEY UPDATE seconds = seconds + VALUES(seconds)'
  );
  $stmt->bind_param('isi', $userId, $today, $seconds);
  $stmt->execute();

  echo json_encode(['ok' => true, 'message' => 'Learning time saved']);
  exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
