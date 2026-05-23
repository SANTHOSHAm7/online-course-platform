<?php
include 'db.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
	$courseId = isset($_GET['course_id']) ? trim($_GET['course_id']) : '';
	if ($courseId === '' || !ctype_digit($courseId)) {
		http_response_code(400);
		echo json_encode(['ok' => false, 'message' => 'Valid course_id is required']);
		exit;
	}

	$stmt = $conn->prepare('SELECT id, user, course_id, text FROM comments WHERE course_id = ? ORDER BY id DESC');
	$cid = (int)$courseId;
	$stmt->bind_param('i', $cid);
	$stmt->execute();
	$result = $stmt->get_result();

	$comments = [];
	while ($row = $result->fetch_assoc()) {
		$row['id'] = (int)$row['id'];
		$row['course_id'] = (int)$row['course_id'];
		$comments[] = $row;
	}

	echo json_encode(['ok' => true, 'comments' => $comments]);
	exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	http_response_code(405);
	echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
	exit;
}

$user = isset($_POST['user']) ? trim($_POST['user']) : '';
$courseId = isset($_POST['course_id']) ? trim($_POST['course_id']) : '';
$text = isset($_POST['text']) ? trim($_POST['text']) : '';

if ($user === '' || $text === '' || $courseId === '' || !ctype_digit($courseId)) {
	http_response_code(400);
	echo json_encode(['ok' => false, 'message' => 'user, text, and valid course_id are required']);
	exit;
}

$stmt = $conn->prepare('INSERT INTO comments(user, course_id, text) VALUES(?, ?, ?)');
$cid = (int)$courseId;
$stmt->bind_param('sis', $user, $cid, $text);
$stmt->execute();

echo json_encode(['ok' => true, 'message' => 'Comment added']);
?>