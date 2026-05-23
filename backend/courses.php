<?php
include 'db.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
  http_response_code(405);
  echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
  exit;
}

$id = isset($_GET['id']) ? trim($_GET['id']) : '';

if ($id !== '') {
  if (!ctype_digit($id)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Invalid course id']);
    exit;
  }

  $stmt = $conn->prepare('SELECT * FROM courses WHERE id = ?');
  $courseId = (int)$id;
  $stmt->bind_param('i', $courseId);
  $stmt->execute();
  $result = $stmt->get_result();
  $course = $result->fetch_assoc();

  if (!$course) {
    http_response_code(404);
    echo json_encode(['ok' => false, 'message' => 'Course not found']);
    exit;
  }

  echo json_encode(['ok' => true, 'course' => $course]);
  exit;
}

$result = $conn->query('SELECT * FROM courses ORDER BY id DESC');
$data = [];
while ($row = $result->fetch_assoc()) {
  $data[] = $row;
}

echo json_encode(['ok' => true, 'courses' => $data]);
?>