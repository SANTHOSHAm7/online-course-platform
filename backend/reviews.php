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

	$stmt = $conn->prepare('SELECT id, user, course_id, rating, review FROM reviews WHERE course_id = ? ORDER BY id DESC');
	$cid = (int)$courseId;
	$stmt->bind_param('i', $cid);
	$stmt->execute();
	$result = $stmt->get_result();

	$reviews = [];
	while ($row = $result->fetch_assoc()) {
		$row['id'] = (int)$row['id'];
		$row['course_id'] = (int)$row['course_id'];
		$row['rating'] = (int)$row['rating'];
		$reviews[] = $row;
	}

	echo json_encode(['ok' => true, 'reviews' => $reviews]);
	exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	http_response_code(405);
	echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
	exit;
}

$user = isset($_POST['user']) ? trim($_POST['user']) : '';
$courseId = isset($_POST['course_id']) ? trim($_POST['course_id']) : '';
$ratingRaw = isset($_POST['rating']) ? trim($_POST['rating']) : '';
$review = isset($_POST['review']) ? trim($_POST['review']) : '';

if ($user === '' || $review === '' || $courseId === '' || !ctype_digit($courseId) || $ratingRaw === '' || !ctype_digit($ratingRaw)) {
	http_response_code(400);
	echo json_encode(['ok' => false, 'message' => 'user, review, valid course_id and rating are required']);
	exit;
}

$rating = (int)$ratingRaw;
if ($rating < 1 || $rating > 5) {
	http_response_code(400);
	echo json_encode(['ok' => false, 'message' => 'rating must be between 1 and 5']);
	exit;
}

$stmt = $conn->prepare('INSERT INTO reviews(user, course_id, rating, review) VALUES(?, ?, ?, ?)');
$cid = (int)$courseId;
$stmt->bind_param('siis', $user, $cid, $rating, $review);
$stmt->execute();

echo json_encode(['ok' => true, 'message' => 'Review added']);
?>