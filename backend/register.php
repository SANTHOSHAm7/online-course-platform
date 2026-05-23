<?php
include 'db.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	http_response_code(405);
	echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
	exit;
}

$name = isset($_POST['name']) ? trim($_POST['name']) : '';
$email = isset($_POST['email']) ? trim($_POST['email']) : '';
$passwordRaw = isset($_POST['password']) ? (string)$_POST['password'] : '';

if ($name === '' || $email === '' || $passwordRaw === '') {
	http_response_code(400);
	echo json_encode(['ok' => false, 'message' => 'Name, email, and password are required']);
	exit;
}

$password = password_hash($passwordRaw, PASSWORD_DEFAULT);

try {
	$stmt = $conn->prepare('INSERT INTO users(name, email, password) VALUES(?, ?, ?)');
	$stmt->bind_param('sss', $name, $email, $password);
	$stmt->execute();

	echo json_encode(['ok' => true, 'message' => 'Registered']);
} catch (mysqli_sql_exception $e) {
	// Duplicate email
	if ((int)$e->getCode() === 1062) {
		http_response_code(409);
		echo json_encode(['ok' => false, 'message' => 'Email already registered']);
	} else {
		http_response_code(500);
		echo json_encode(['ok' => false, 'message' => 'Registration failed']);
	}
}
?>