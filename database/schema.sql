CREATE DATABASE IF NOT EXISTS ogrenai
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE ogrenai;

CREATE TABLE IF NOT EXISTS students (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE courses (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(60) NOT NULL,
    color VARCHAR(30) NOT NULL,
    icon VARCHAR(20) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lessons (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    course_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 10,
    sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    CONSTRAINT fk_lessons_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_questions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    course_id BIGINT UNSIGNED NOT NULL,
    prompt TEXT NOT NULL,
    option_a VARCHAR(255) NOT NULL,
    option_b VARCHAR(255) NOT NULL,
    option_c VARCHAR(255) NOT NULL,
    option_d VARCHAR(255) NOT NULL,
    correct_option TINYINT UNSIGNED NOT NULL,
    CONSTRAINT chk_question_correct_option CHECK (correct_option BETWEEN 0 AND 3),
    CONSTRAINT fk_questions_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT UNSIGNED NOT NULL,
    course_id BIGINT UNSIGNED NOT NULL,
    score TINYINT UNSIGNED NOT NULL,
    total_questions SMALLINT UNSIGNED NOT NULL,
    attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_attempts_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_attempts_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lesson_progress (
    student_id BIGINT UNSIGNED NOT NULL,
    lesson_id BIGINT UNSIGNED NOT NULL,
    video_seconds INT UNSIGNED NOT NULL DEFAULT 0,
    questions_solved INT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id, lesson_id),
    CONSTRAINT fk_lesson_progress_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_lesson_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_xp_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT UNSIGNED NOT NULL,
    lesson_id BIGINT UNSIGNED NULL,
    event_key VARCHAR(100) NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    points SMALLINT UNSIGNED NOT NULL,
    metadata JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_xp_event (student_id, event_key),
    KEY idx_student_xp_recent (student_id, created_at),
    KEY idx_student_xp_activity (student_id, lesson_id, event_type, created_at),
    CONSTRAINT fk_student_xp_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_xp_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO courses (id, title, description, category, color, icon) VALUES
    (1, 'Matematik', 'Fonksiyonları ve problem çözme becerilerini adım adım geliştir.', 'SAYISAL', 'purple', '∑'),
    (2, 'Fizik', 'Hareket, kuvvet ve doğa yasalarını merakla keşfet.', 'SAYISAL', 'orange', '⚛'),
    (3, 'Biyoloji', 'Canlıların büyüleyici dünyasını bilimle keşfet.', 'FEN BİLİMLERİ', 'green', '✿'),
    (4, 'İngilizce', 'Günlük İngilizceni pratik yaparak güçlendir.', 'YABANCI DİL', 'blue', 'Aa')
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO lessons (course_id, title, content, duration_minutes, sort_order)
SELECT 1, 'Fonksiyonlara giriş', 'Fonksiyon, her bir girdiyi tam olarak bir çıktıya eşleyen bir kuraldır. Örneğin f(x) = 2x + 3 ise x yerine 4 yazdığımızda f(4) = 2 × 4 + 3 = 11 olur. Burada x girdi, f(x) ise çıktıdır. Bir eşlemenin fonksiyon olması için aynı girdinin iki farklı çıktısı olmamalıdır.', 12, 1
WHERE NOT EXISTS (SELECT 1 FROM lessons WHERE course_id = 1 AND title = 'Fonksiyonlara giriş');
INSERT INTO lessons (course_id, title, content, duration_minutes, sort_order)
SELECT 1, 'Fonksiyonlarda bileşke', 'Bileşke fonksiyonda önce içteki fonksiyon uygulanır, ardından dıştaki fonksiyonun sonucu hesaplanır. (f ∘ g)(x) = f(g(x)) şeklinde yazılır. f(x) = x + 2 ve g(x) = 3x ise (f ∘ g)(x) = 3x + 2 olur.', 15, 2
WHERE NOT EXISTS (SELECT 1 FROM lessons WHERE course_id = 1 AND title = 'Fonksiyonlarda bileşke');
INSERT INTO lessons (course_id, title, content, duration_minutes, sort_order)
SELECT 2, 'Hareket ve hız', 'Hız, alınan yolun geçen zamana bölünmesiyle bulunur: hız = yol / zaman. Bir araç 2 saatte 120 kilometre giderse ortalama hızı 120 / 2 = 60 km/sa olur. Yönü de hesaba kattığımızda hız vektörel bir büyüklük haline gelir.', 10, 1
WHERE NOT EXISTS (SELECT 1 FROM lessons WHERE course_id = 2 AND title = 'Hareket ve hız');
INSERT INTO lessons (course_id, title, content, duration_minutes, sort_order)
SELECT 3, 'Hücrenin temel yapısı', 'Hücre, canlıların temel yapı ve görev birimidir. Hücre zarı madde alışverişini düzenler, sitoplazma hücre içindeki tepkimelerin gerçekleştiği ortamdır. Ökaryot hücrelerde DNA çoğunlukla çekirdek içinde bulunur.', 11, 1
WHERE NOT EXISTS (SELECT 1 FROM lessons WHERE course_id = 3 AND title = 'Hücrenin temel yapısı');
INSERT INTO lessons (course_id, title, content, duration_minutes, sort_order)
SELECT 4, 'Simple present tense', 'Simple present, alışkanlıklardan ve genel doğrulardan söz ederken kullanılır. I/you/we/they ile fiilin yalın hali, he/she/it ile fiile genellikle -s eklenir. Örnek: I study every day. She studies every day.', 10, 1
WHERE NOT EXISTS (SELECT 1 FROM lessons WHERE course_id = 4 AND title = 'Simple present tense');

INSERT INTO quiz_questions (course_id, prompt, option_a, option_b, option_c, option_d, correct_option)
SELECT 1, 'f(x) = 2x + 3 ise f(4) kaçtır?', '8', '11', '10', '7', 1
WHERE NOT EXISTS (SELECT 1 FROM quiz_questions WHERE course_id = 1 AND prompt = 'f(x) = 2x + 3 ise f(4) kaçtır?');
INSERT INTO quiz_questions (course_id, prompt, option_a, option_b, option_c, option_d, correct_option)
SELECT 1, 'Bir eşlemenin fonksiyon olması için hangisi gereklidir?', 'Her çıktının aynı olması', 'Bir girdinin tek bir çıktısı olması', 'Girdi sayısının bir olması', 'Çıktıların sıfır olması', 1
WHERE NOT EXISTS (SELECT 1 FROM quiz_questions WHERE course_id = 1 AND prompt = 'Bir eşlemenin fonksiyon olması için hangisi gereklidir?');
INSERT INTO quiz_questions (course_id, prompt, option_a, option_b, option_c, option_d, correct_option)
SELECT 2, 'Bir araç 2 saatte 120 km giderse ortalama hızı nedir?', '40 km/sa', '50 km/sa', '60 km/sa', '120 km/sa', 2
WHERE NOT EXISTS (SELECT 1 FROM quiz_questions WHERE course_id = 2 AND prompt = 'Bir araç 2 saatte 120 km giderse ortalama hızı nedir?');
INSERT INTO quiz_questions (course_id, prompt, option_a, option_b, option_c, option_d, correct_option)
SELECT 3, 'Hücrede madde alışverişini hangi yapı düzenler?', 'Çekirdek', 'Sitoplazma', 'Hücre zarı', 'DNA', 2
WHERE NOT EXISTS (SELECT 1 FROM quiz_questions WHERE course_id = 3 AND prompt = 'Hücrede madde alışverişini hangi yapı düzenler?');
INSERT INTO quiz_questions (course_id, prompt, option_a, option_b, option_c, option_d, correct_option)
SELECT 4, 'She ___ every day.', 'study', 'studies', 'studying', 'are study', 1
WHERE NOT EXISTS (SELECT 1 FROM quiz_questions WHERE course_id = 4 AND prompt = 'She ___ every day.');
