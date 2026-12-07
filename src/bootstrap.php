<?php
declare(strict_types=1);

function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_set_cookie_params([
        'httponly' => true,
        'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
    ]);
    session_start();
}

function database(): PDO
{
    static $connection;
    if ($connection instanceof PDO) {
        return $connection;
    }

    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $port = getenv('DB_PORT') ?: '3306';
    $name = getenv('DB_NAME') ?: 'ogrenai';
    $user = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD');

    $connection = new PDO(
        "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4",
        $user,
        $password === false ? '' : $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );

    return $connection;
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function require_student(): int
{
    start_app_session();
    if (!isset($_SESSION['student_id'])) {
        throw new RuntimeException('Bu işlem için önce hesabına giriş yapmalısın.', 401);
    }

    return (int) $_SESSION['student_id'];
}

function api_input(): array
{
    $raw = file_get_contents('php://input');
    $input = json_decode($raw === false ? '' : $raw, true);
    if (!is_array($input)) {
        throw new InvalidArgumentException('İstek verisi geçerli bir JSON olmalı.');
    }

    return $input;
}

function public_user(): ?array
{
    start_app_session();
    if (!isset($_SESSION['student_id'], $_SESSION['student_name'])) {
        return null;
    }

    return [
        'id' => (int) $_SESSION['student_id'],
        'name' => (string) $_SESSION['student_name'],
        'email' => isset($_SESSION['student_email']) ? (string) $_SESSION['student_email'] : '',
    ];
}

function lesson_question_bank(PDO $db, int $lessonId): array
{
    $statement = $db->prepare(
        'SELECT l.id, l.course_id, l.title, c.title AS course_title
         FROM lessons l
         INNER JOIN courses c ON c.id = l.course_id
         WHERE l.id = ?'
    );
    $statement->execute([$lessonId]);
    $lesson = $statement->fetch();
    if (!$lesson) {
        throw new RuntimeException('Konu bulunamadı.', 404);
    }

    $slug = mb_strtolower($lesson['title'], 'UTF-8');
    $slug = strtr($slug, ['ç' => 'c', 'ğ' => 'g', 'ı' => 'i', 'ö' => 'o', 'ş' => 's', 'ü' => 'u']);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug);
    if (!is_string($slug) || trim($slug, '-') === '') {
        throw new RuntimeException('Konu soru havuzu belirlenemedi.', 500);
    }

    $path = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR
        . 'question-pools' . DIRECTORY_SEPARATOR
        . (int) $lesson['course_id'] . '-' . trim($slug, '-') . '.json';
    if (!is_file($path) || !is_readable($path)) {
        throw new RuntimeException('Bu konu için soru havuzu henüz oluşturulmamış.', 404);
    }
    $contents = file_get_contents($path);
    if ($contents === false) {
        throw new RuntimeException('Bu konu için soru havuzu henüz oluşturulmamış.', 404);
    }
    $bank = json_decode($contents, true);
    if (!is_array($bank) || !isset($bank['questions']) || !is_array($bank['questions'])) {
        throw new RuntimeException('Konu soru havuzu geçerli JSON biçiminde değil.', 500);
    }

    foreach ($bank['questions'] as $index => $question) {
        if (
            !is_array($question)
            || !isset($question['prompt'], $question['options'], $question['correct_option'])
            || !is_string($question['prompt'])
            || !is_array($question['options'])
            || count($question['options']) !== 4
            || !is_int($question['correct_option'])
            || $question['correct_option'] < 0
            || $question['correct_option'] > 3
        ) {
            throw new RuntimeException('Konu soru havuzunda geçersiz bir soru var.', 500);
        }
        foreach ($question['options'] as $option) {
            if (!is_string($option) || $option === '') {
                throw new RuntimeException('Konu soru havuzunda geçersiz bir seçenek var.', 500);
            }
        }
        $bank['questions'][$index]['id'] = $index + 1;
    }

    if (count($bank['questions']) < 20) {
        throw new RuntimeException('Soru havuzunda en az 20 soru bulunmalı.', 500);
    }

    return ['lesson' => $lesson, 'questions' => $bank['questions']];
}

function handle_api_request(): void
{
    try {
        $action = (string) $_GET['action'];
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        $db = database();

        if ($action === 'bootstrap' && $method === 'GET') {
            $courses = $db->query(
                'SELECT c.id, c.title, c.description, c.category, c.color, c.icon,
                    COUNT(DISTINCT l.id) AS lesson_count
                 FROM courses c
                 LEFT JOIN lessons l ON l.course_id = c.id
                 GROUP BY c.id
                 ORDER BY c.id'
            )->fetchAll();
            json_response(['user' => public_user(), 'courses' => $courses]);
            return;
        }

        if ($action === 'course' && $method === 'GET') {
            $courseId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$courseId) {
                throw new InvalidArgumentException('Geçerli bir ders seçmelisin.');
            }
            $statement = $db->prepare('SELECT id, title, description, category, color, icon FROM courses WHERE id = ?');
            $statement->execute([$courseId]);
            $course = $statement->fetch();
            if (!$course) {
                throw new RuntimeException('Ders bulunamadı.', 404);
            }
            $statement = $db->prepare('SELECT id, title, content, duration_minutes FROM lessons WHERE course_id = ? ORDER BY sort_order, id');
            $statement->execute([$courseId]);
            $course['lessons'] = $statement->fetchAll();
            json_response(['course' => $course]);
            return;
        }

        if ($action === 'account' && $method === 'GET') {
            $studentId = require_student();
            $statement = $db->prepare('SELECT id, name, email, created_at FROM students WHERE id = ?');
            $statement->execute([$studentId]);
            $student = $statement->fetch();
            if (!$student) {
                throw new RuntimeException('Hesap bulunamadı.', 404);
            }

            $statement = $db->prepare(
                'SELECT c.title AS course_title, qa.score, qa.total_questions, qa.attempted_at
                 FROM quiz_attempts qa
                 INNER JOIN courses c ON c.id = qa.course_id
                 WHERE qa.student_id = ?
                 ORDER BY qa.attempted_at DESC, qa.id DESC
                 LIMIT 10'
            );
            $statement->execute([$studentId]);
            json_response(['account' => $student, 'attempts' => $statement->fetchAll()]);
            return;
        }

        if ($action === 'progress' && $method === 'GET') {
            $studentId = require_student();
            $statement = $db->prepare(
                'SELECT c.id AS course_id, c.title AS course_title, c.category, c.color AS course_color, c.icon AS course_icon,
                    l.id AS lesson_id, l.title AS lesson_title,
                    COALESCE(lp.video_seconds, 0) AS video_seconds,
                    COALESCE(lp.questions_solved, 0) AS questions_solved
                 FROM lessons l
                 INNER JOIN courses c ON c.id = l.course_id
                 LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.student_id = ?
                 ORDER BY c.id, l.sort_order, l.id'
            );
            $statement->execute([$studentId]);
            json_response(['lessons' => $statement->fetchAll()]);
            return;
        }

        $input = $method === 'POST' ? api_input() : [];

        if ($action === 'track-video' && $method === 'POST') {
            $studentId = require_student();
            $lessonId = filter_var($input['lessonId'] ?? null, FILTER_VALIDATE_INT);
            $seconds = filter_var($input['seconds'] ?? null, FILTER_VALIDATE_INT);
            if (!$lessonId || !$seconds || $seconds > 120) {
                throw new InvalidArgumentException('Video izleme bilgisi geçerli değil.');
            }

            $statement = $db->prepare(
                'INSERT INTO lesson_progress (student_id, lesson_id, video_seconds)
                 SELECT ?, id, ? FROM lessons WHERE id = ?
                 ON DUPLICATE KEY UPDATE video_seconds = video_seconds + VALUES(video_seconds)'
            );
            $statement->execute([$studentId, $seconds, $lessonId]);
            if ($statement->rowCount() === 0) {
                $statement = $db->prepare('SELECT id FROM lessons WHERE id = ?');
                $statement->execute([$lessonId]);
                if (!$statement->fetch()) {
                    throw new RuntimeException('Konu bulunamadı.', 404);
                }
            }
            json_response(['trackedSeconds' => $seconds]);
            return;
        }

        if ($action === 'update-account' && $method === 'POST') {
            $studentId = require_student();
            $name = trim((string) ($input['name'] ?? ''));
            $email = filter_var(trim((string) ($input['email'] ?? '')), FILTER_VALIDATE_EMAIL);
            if (mb_strlen($name) < 2 || mb_strlen($name) > 100 || !$email || strlen((string) $email) > 190) {
                throw new InvalidArgumentException('Ad soyadını ve geçerli bir e-posta adresini kontrol et.');
            }

            try {
                $statement = $db->prepare('UPDATE students SET name = ?, email = ? WHERE id = ?');
                $statement->execute([$name, $email, $studentId]);
            } catch (PDOException $error) {
                if ($error->getCode() === '23000') {
                    throw new RuntimeException('Bu e-posta adresi başka bir hesapta kullanılıyor.', 409);
                }
                throw $error;
            }

            $_SESSION['student_name'] = $name;
            $_SESSION['student_email'] = (string) $email;
            json_response(['user' => public_user()]);
            return;
        }

        if ($action === 'change-password' && $method === 'POST') {
            $studentId = require_student();
            $currentPassword = (string) ($input['currentPassword'] ?? '');
            $newPassword = (string) ($input['newPassword'] ?? '');
            if ($currentPassword === '' || strlen($newPassword) < 8) {
                throw new InvalidArgumentException('Mevcut şifreni gir ve en az 8 karakterli yeni bir şifre belirle.');
            }

            $statement = $db->prepare('SELECT password_hash FROM students WHERE id = ?');
            $statement->execute([$studentId]);
            $passwordHash = $statement->fetchColumn();
            if (!is_string($passwordHash) || !password_verify($currentPassword, $passwordHash)) {
                throw new RuntimeException('Mevcut şifre doğru değil.', 403);
            }

            $statement = $db->prepare('UPDATE students SET password_hash = ? WHERE id = ?');
            $statement->execute([password_hash($newPassword, PASSWORD_DEFAULT), $studentId]);
            json_response(['message' => 'Şifren güncellendi.']);
            return;
        }

        if ($action === 'register' && $method === 'POST') {
            $name = trim((string) ($input['name'] ?? ''));
            $email = filter_var(trim((string) ($input['email'] ?? '')), FILTER_VALIDATE_EMAIL);
            $password = (string) ($input['password'] ?? '');
            if (mb_strlen($name) < 2 || mb_strlen($name) > 100 || !$email || strlen($password) < 8) {
                throw new InvalidArgumentException('Adını, geçerli bir e-posta adresini ve en az 8 karakterli bir şifreyi kontrol et.');
            }

            try {
                $statement = $db->prepare('INSERT INTO students (name, email, password_hash) VALUES (?, ?, ?)');
                $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
            } catch (PDOException $error) {
                if ($error->getCode() === '23000') {
                    throw new RuntimeException('Bu e-posta adresiyle zaten bir hesap bulunuyor.', 409);
                }
                throw $error;
            }

            start_app_session();
            session_regenerate_id(true);
            $_SESSION['student_id'] = (int) $db->lastInsertId();
            $_SESSION['student_name'] = $name;
            $_SESSION['student_email'] = (string) $email;
            json_response(['user' => public_user()], 201);
            return;
        }

        if ($action === 'login' && $method === 'POST') {
            $email = filter_var(trim((string) ($input['email'] ?? '')), FILTER_VALIDATE_EMAIL);
            $password = (string) ($input['password'] ?? '');
            if (!$email || $password === '') {
                throw new InvalidArgumentException('E-posta adresini ve şifreni kontrol et.');
            }
            $statement = $db->prepare('SELECT id, name, email, password_hash FROM students WHERE email = ?');
            $statement->execute([$email]);
            $student = $statement->fetch();
            if (!$student || !password_verify($password, $student['password_hash'])) {
                throw new RuntimeException('E-posta adresi veya şifre hatalı.', 401);
            }
            start_app_session();
            session_regenerate_id(true);
            $_SESSION['student_id'] = (int) $student['id'];
            $_SESSION['student_name'] = $student['name'];
            $_SESSION['student_email'] = $student['email'];
            json_response(['user' => public_user()]);
            return;
        }

        if ($action === 'logout' && $method === 'POST') {
            start_app_session();
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
            }
            session_destroy();
            json_response(['user' => null]);
            return;
        }

        if ($action === 'quiz' && $method === 'GET') {
            require_student();
            $lessonId = filter_var($_GET['lessonId'] ?? null, FILTER_VALIDATE_INT);
            if (!$lessonId) {
                throw new InvalidArgumentException('Geçerli bir konu seçmelisin.');
            }
            $bank = lesson_question_bank($db, $lessonId);
            $questions = $bank['questions'];
            shuffle($questions);
            $questions = array_slice($questions, 0, 20);
            $attemptId = bin2hex(random_bytes(16));
            $correctOptions = [];
            foreach ($questions as $question) {
                $correctOptions[(string) $question['id']] = $question['correct_option'];
            }

            start_app_session();
            if (!isset($_SESSION['active_quizzes']) || !is_array($_SESSION['active_quizzes'])) {
                $_SESSION['active_quizzes'] = [];
            }
            foreach ($_SESSION['active_quizzes'] as $id => $attempt) {
                if (!is_array($attempt) || ($attempt['created_at'] ?? 0) < time() - 3600) {
                    unset($_SESSION['active_quizzes'][$id]);
                }
            }
            while (count($_SESSION['active_quizzes']) >= 10) {
                array_shift($_SESSION['active_quizzes']);
            }
            $_SESSION['active_quizzes'][$attemptId] = [
                'course_id' => (int) $bank['lesson']['course_id'],
                'lesson_id' => (int) $bank['lesson']['id'],
                'correct_options' => $correctOptions,
                'created_at' => time(),
            ];

            $publicQuestions = array_map(static function (array $question): array {
                return [
                    'id' => (int) $question['id'],
                    'prompt' => $question['prompt'],
                    'options' => $question['options'],
                ];
            }, $questions);
            json_response(['attemptId' => $attemptId, 'questions' => $publicQuestions]);
            return;
        }

        if ($action === 'submit-quiz' && $method === 'POST') {
            $studentId = require_student();
            $attemptId = $input['attemptId'] ?? null;
            $answers = $input['answers'] ?? null;
            if (!is_string($attemptId) || !preg_match('/\A[a-f0-9]{32}\z/', $attemptId) || !is_array($answers)) {
                throw new InvalidArgumentException('Sınav yanıtları geçerli değil.');
            }
            $attempt = $_SESSION['active_quizzes'][$attemptId] ?? null;
            if (
                !is_array($attempt)
                || !isset($attempt['course_id'], $attempt['lesson_id'], $attempt['correct_options'], $attempt['created_at'])
                || $attempt['created_at'] < time() - 3600
            ) {
                unset($_SESSION['active_quizzes'][$attemptId]);
                throw new RuntimeException('Bu sınav oturumu süresi dolmuş. Lütfen yeni bir sınav başlat.', 410);
            }
            $correctOptions = $attempt['correct_options'];
            if (count($answers) !== count($correctOptions)) {
                throw new InvalidArgumentException('Lütfen tüm soruları yanıtla.');
            }

            $correct = 0;
            $results = [];
            foreach ($correctOptions as $questionId => $correctOption) {
                $answer = $answers[$questionId] ?? null;
                if (!is_int($answer) || $answer < 0 || $answer > 3) {
                    throw new InvalidArgumentException('Bir veya daha fazla yanıt geçersiz.');
                }
                $isCorrect = $answer === $correctOption;
                if ($isCorrect) {
                    $correct++;
                }
                $results[] = ['questionId' => (int) $questionId, 'correct' => $isCorrect];
            }
            $score = (int) round(($correct / count($correctOptions)) * 100);
            $db->beginTransaction();
            try {
                $statement = $db->prepare('INSERT INTO quiz_attempts (student_id, course_id, score, total_questions) VALUES (?, ?, ?, ?)');
                $statement->execute([$studentId, $attempt['course_id'], $score, count($correctOptions)]);
                $statement = $db->prepare(
                    'INSERT INTO lesson_progress (student_id, lesson_id, questions_solved)
                     VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE questions_solved = questions_solved + VALUES(questions_solved)'
                );
                $statement->execute([$studentId, $attempt['lesson_id'], count($correctOptions)]);
                $db->commit();
            } catch (Throwable $error) {
                $db->rollBack();
                throw $error;
            }
            unset($_SESSION['active_quizzes'][$attemptId]);
            json_response(['score' => $score, 'correct' => $correct, 'total' => count($correctOptions), 'results' => $results]);
            return;
        }

        if ($action === 'explain' && $method === 'POST') {
            require_student();
            $topic = trim((string) ($input['topic'] ?? ''));
            if ($topic === '' || mb_strlen($topic) > 1000) {
                throw new InvalidArgumentException('Konu 1 ile 1000 karakter arasında olmalı.');
            }
            json_response(['answer' => request_ai_explanation($topic)]);
            return;
        }

        json_response(['error' => 'İstenen işlem bulunamadı.'], 404);
    } catch (InvalidArgumentException $error) {
        json_response(['error' => $error->getMessage()], 422);
    } catch (PDOException $error) {
        error_log((string) $error);
        json_response(['error' => 'Veritabanı işlemi tamamlanamadı. Bağlantı ayarlarını ve veritabanı şemasını kontrol et.'], 500);
    } catch (RuntimeException $error) {
        $status = $error->getCode();
        json_response(['error' => $error->getMessage()], $status >= 400 && $status <= 599 ? $status : 400);
    } catch (Throwable $error) {
        error_log((string) $error);
        json_response(['error' => 'Sunucu işlemi tamamlayamadı. Veritabanı bağlantısını ve sunucu günlüklerini kontrol et.'], 500);
    }
}

function request_ai_explanation(string $topic): string
{
    $apiKey = getenv('AI_API_KEY');
    if ($apiKey === false || $apiKey === '') {
        throw new RuntimeException('AI öğretmenini etkinleştirmek için AI_API_KEY ayarlanmalı.', 503);
    }
    if (!function_exists('curl_init')) {
        throw new RuntimeException('AI açıklamaları için PHP cURL eklentisi gerekli.', 503);
    }

    $endpoint = getenv('AI_API_URL') ?: 'https://api.openai.com/v1/chat/completions';
    $model = getenv('AI_MODEL') ?: 'gpt-4o-mini';
    $curl = curl_init($endpoint);
    if ($curl === false) {
        throw new RuntimeException('AI servisine bağlantı başlatılamadı.', 503);
    }
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 45,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'model' => $model,
            'messages' => [
                ['role' => 'system', 'content' => 'Türkçe konuşan sabırlı bir eğitim asistanısın. Konuları yaşa uygun, açık ve adım adım anlat; kısa bir örnek ver ve öğrenciyi soru sormaya teşvik et.'],
                ['role' => 'user', 'content' => $topic],
            ],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ]);
    $body = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $curlError = curl_error($curl);
    curl_close($curl);
    if ($body === false) {
        error_log('AI request failed: ' . $curlError);
        throw new RuntimeException('AI servisine şu anda ulaşılamıyor. Biraz sonra tekrar dene.', 503);
    }
    $response = json_decode($body, true);
    if ($status < 200 || $status >= 300 || !is_array($response)) {
        error_log('AI service returned HTTP ' . $status);
        throw new RuntimeException('AI açıklaması alınamadı. API ayarlarını kontrol edip tekrar dene.', 502);
    }
    $answer = $response['choices'][0]['message']['content'] ?? null;
    if (!is_string($answer) || trim($answer) === '') {
        throw new RuntimeException('AI servisi boş bir açıklama döndürdü. Tekrar deneyebilirsin.', 502);
    }

    return $answer;
}
