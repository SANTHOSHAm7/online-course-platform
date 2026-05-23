-- Create Database
CREATE DATABASE IF NOT EXISTS course_db;
USE course_db;

-- =========================
-- USERS TABLE
-- =========================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(100) UNIQUE,
    password VARCHAR(255)
);

-- =========================
-- COURSES TABLE
-- =========================
CREATE TABLE courses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(100),
    description TEXT,
    video_url TEXT
);

-- =========================
-- PROGRESS TABLE
-- =========================
CREATE TABLE progress (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    course_id INT,
    completed INT DEFAULT 0
);

-- =========================
-- COMMENTS TABLE
-- =========================
CREATE TABLE comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user VARCHAR(100),
    course_id INT,
    text TEXT
);

-- =========================
-- REVIEWS TABLE
-- =========================
CREATE TABLE reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user VARCHAR(100),
    course_id INT,
    rating INT,
    review TEXT
);

-- =========================
-- LEARNING LOG TABLE (daily seconds per user)
-- =========================
CREATE TABLE IF NOT EXISTS learning_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    day_date DATE NOT NULL,
    seconds INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_user_day (user_id, day_date),
    INDEX idx_user_day (user_id, day_date)
);

-- =========================
-- SAMPLE DATA
-- =========================
INSERT INTO courses (title, description, video_url) VALUES
('HTML Basics', 'Learn HTML from scratch', 'https://www.youtube.com/watch?v=pQN-pnXPaVg'),
('CSS Design', 'Master CSS styling', 'https://www.youtube.com/watch?v=1Rs2ND1ryYc'),
('JavaScript', 'Complete JS course', 'https://www.youtube.com/watch?v=PkZNo7MFNFg'),
('Python Basics', 'Learn Python programming from scratch', 'https://www.youtube.com/watch?v=rfscVS0vtbw'),
('PHP Basics', 'Learn PHP for backend development', 'https://www.youtube.com/watch?v=OK_JCtrrv-c'),
('MySQL Database', 'Learn SQL and MySQL fundamentals', 'https://www.youtube.com/watch?v=7S_tz1z_5bA'),
('Git & GitHub', 'Version control and GitHub workflow', 'https://www.youtube.com/watch?v=RGOj5yH7evk'),
('React Basics', 'Build modern UIs with React', 'https://www.youtube.com/watch?v=bMknfKXIFA8');