<?php
include 'db.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
  exit;
}

$email = isset($_POST['email']) ? trim($_POST['email']) : '';
$password = isset($_POST['password']) ? (string)$_POST['password'] : '';

if ($email === '' || $password === '') {
  http_response_code(400);
  echo json_encode(['ok' => false, 'message' => 'Email and password are required']);
  exit;
}

$stmt = $conn->prepare('SELECT id, name, email, password FROM users WHERE email = ?');
$stmt->bind_param('s', $email);
$stmt->execute();
$result = $stmt->get_result();
$user = $result->fetch_assoc();

if ($user && password_verify($password, $user['password'])) {
  echo json_encode([
    'ok' => true,
    'message' => 'Login success',
    'user' => [
      'id' => (int)$user['id'],
      'name' => $user['name'],
      'email' => $user['email']
    ]
  ]);
  exit;
}

http_response_code(401);
echo json_encode(['ok' => false, 'message' => 'Invalid login']);
?>